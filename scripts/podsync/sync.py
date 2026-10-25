#!/usr/bin/env python3
"""Mirror @cwaudiohub (messages) and @cwmusiclibrary (music) audio + art into Cloudflare R2 and episode metadata into KV.

Idempotent and resumable:
  * <ns>:sync ->   (ns = pod for @cwaudiohub, mus for @cwmusiclibrary) {"last": <highest message id fully processed>}; each run continues from there (oldest -> newest).
  * an episode already in KV with "r2" set and present in R2 is skipped.
  * uploads go to podcasts/<id>.<ext> + flyers/<id>.jpg (audio) or music/<id>.<ext> + music-art/<id>.jpg (music); a re-run overwrites nothing that is complete.
Flyer pairing is identical to api/_podcasts.js: a photo posted up to 2 h before an audio post is its flyer
(consumed once); a photo posted after an audio (within 2 h) is attached to that episode if it has none.

Env: TELEGRAM_API_ID, TELEGRAM_API_HASH, TELEGRAM_SESSION, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY,
     R2_BUCKET, KV_REST_API_URL, KV_REST_API_TOKEN.  Optional: SYNC_MAX_MINUTES (default 330), SYNC_LIMIT, DRY_RUN=1.
"""
import os, sys, json, time, asyncio, tempfile, mimetypes
from datetime import timezone
from common import CHANNELS, MON, env, clean, series_of, KV
HOUR2 = 2 * 3600 * 1000

def ext_for(mime, name):
    if name and '.' in name:
        e = name.rsplit('.', 1)[1].lower()
        if e.isalnum() and len(e) <= 5: return e
    return {'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/ogg': 'ogg', 'audio/aac': 'aac', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/flac': 'flac'}.get(mime, 'mp3')

def audio_info(msg):
    """Return (doc, attrs dict) if the message carries audio, else None."""
    from telethon.tl.types import DocumentAttributeAudio, DocumentAttributeFilename
    d = getattr(msg, 'document', None)
    if not d or not (d.mime_type or '').startswith('audio/'): return None
    a = {'mime': d.mime_type, 'size': d.size, 'dur': 0, 'title': '', 'performer': '', 'name': '', 'voice': False}
    for at in d.attributes:
        if isinstance(at, DocumentAttributeAudio):
            a.update(dur=at.duration or 0, title=at.title or '', performer=at.performer or '', voice=bool(at.voice))
        elif isinstance(at, DocumentAttributeFilename): a['name'] = at.file_name or ''
    return d, a

def build_episode(mid, date_ms, caption, a, flyer_key, prev, cfg=None):
    cfg = cfg or CHANNELS[0]
    first = next((l.strip() for l in caption.split('\n') if l.strip()), '')
    import re
    title = clean(a['title'] or first or re.sub(r'_+', ' ', re.sub(r'\.[a-z0-9]+$', '', a['name'], flags=re.I)) or f'Audio message {mid}')[:140]
    from datetime import datetime
    d = datetime.fromtimestamp(date_ms / 1000, tz=timezone.utc)
    return {'id': str(mid), 'title': title, 'performer': clean(a['performer'])[:80], 'dur': int(a['dur'] or 0), 'size': int(a['size'] or 0),
            'mime': (a['mime'] or 'audio/mpeg')[:40], 'caption': caption[:1000], 'date': date_ms, 'series': series_of(title),
            'month': f'{MON[d.month - 1]} {d.year}', 'big': False, 'src': 'r2', 'kind': cfg['kind'],
            'r2': f"{cfg['audio']}/{mid}.{ext_for(a['mime'], a['name'])}", 'fk': flyer_key or (prev or {}).get('fk'), 'f': (prev or {}).get('f')}

class Sync:
    def __init__(self, client, kv, s3, bucket, dry=False, cfg=None):
        self.c, self.kv, self.s3, self.b, self.dry = client, kv, s3, bucket, dry
        self.cfg = cfg or CHANNELS[0]; self.ns = self.cfg['ns']
        self.stats = {'audio': 0, 'skipped': 0, 'flyers': 0, 'bytes': 0}

    def exists(self, key):
        try: self.s3.head_object(Bucket=self.b, Key=key); return True
        except Exception: return False

    def put(self, path, key, ctype):
        if self.dry: return
        self.s3.upload_file(path, self.b, key, ExtraArgs={'ContentType': ctype, 'CacheControl': 'public, max-age=31536000, immutable'})

    async def download(self, msg, suffix):
        fd, p = tempfile.mkstemp(suffix=suffix); os.close(fd)
        await self.c.download_media(msg, file=p)
        return p

    async def flyer(self, msg):
        key = f"{self.cfg['art']}/{msg.id}.jpg"
        if not self.exists(key):
            p = await self.download(msg, '.jpg')
            try: self.put(p, key, 'image/jpeg'); self.stats['flyers'] += 1
            finally: os.unlink(p)
        return key

    async def cover(self, msg):
        """Embedded album art (audio thumbnail) for songs without a separate flyer post."""
        key = f"{self.cfg['art']}/{msg.id}.jpg"
        if self.exists(key): return key
        fd, p = tempfile.mkstemp(suffix='.jpg'); os.close(fd)
        try:
            r = await self.c.download_media(msg, file=p, thumb=-1)
            if not r or not os.path.getsize(p): return None
            self.put(p, key, 'image/jpeg'); self.stats['flyers'] += 1; return key
        except Exception: return None
        finally:
            if os.path.exists(p): os.unlink(p)

    async def handle(self, msg):
        mid = msg.id; date_ms = int(msg.date.replace(tzinfo=timezone.utc).timestamp() * 1000); cap = clean(msg.message or '')[:1000]
        if getattr(msg, 'photo', None):
            key = await self.flyer(msg)
            self.kv.cmd('SET', self.ns + ':flyer', json.dumps({'k': key, 'date': date_ms, 'cap': cap, 'id': str(mid)}), 'EX', 6 * 3600) if self.live else None
            last = self.kv.get_json('GET', self.ns + ':lastep')
            if last and not last.get('fk') and 0 <= date_ms - last['date'] < HOUR2:
                e = self.kv.get_json('HGET', self.ns + ':eps', last['id'])
                if e and not e.get('fk'):
                    e['fk'] = key; self.kv.cmd('HSET', self.ns + ':eps', e['id'], json.dumps(e))
                    last['fk'] = key; self.kv.cmd('SET', self.ns + ':lastep', json.dumps(last))
            return
        ai = audio_info(msg)
        if not ai: return
        doc, a = ai
        prev = self.kv.get_json('HGET', self.ns + ':eps', str(mid))
        fl = self.kv.get_json('GET', self.ns + ':flyer')
        fk = fl['k'] if fl and fl.get('k') and -60000 <= date_ms - fl['date'] < HOUR2 else None
        e = build_episode(mid, date_ms, cap, a, fk, prev, self.cfg)
        if not e.get('fk') and self.cfg['kind'] == 'music' and getattr(doc, 'thumbs', None):
            e['fk'] = await self.cover(msg)
        if prev and prev.get('r2') == e['r2'] and self.exists(e['r2']):
            self.stats['skipped'] += 1
        else:
            p = await self.download(msg, '.' + e['r2'].rsplit('.', 1)[1])
            try:
                self.stats['bytes'] += os.path.getsize(p); self.put(p, e['r2'], e['mime'] if e['mime'].startswith('audio/') else 'audio/mpeg')
            finally: os.unlink(p)
            self.stats['audio'] += 1
        if prev and prev.get('fk') and not e.get('fk'): e['fk'] = prev['fk']
        if not self.dry:
            if fk: self.kv.cmd('DEL', self.ns + ':flyer')
            self.kv.cmd('HSET', self.ns + ':eps', str(mid), json.dumps(e))
            self.kv.cmd('SET', self.ns + ':lastep', json.dumps({'id': str(mid), 'date': date_ms, 'fk': e.get('fk')}))
        print(f"  #{mid} {e['title'][:60]!r} {a['size']/1e6:.1f}MB flyer={'y' if e.get('fk') else 'n'}", flush=True)

    @property
    def live(self): return not self.dry

    async def run(self, deadline, limit=None):
        state = self.kv.get_json('GET', self.ns + ':sync') or {'last': 0}
        last = int(state.get('last') or 0); n = 0
        print(f"[{self.cfg['ch']}] resuming after message #{last}", flush=True)
        async for msg in self.c.iter_messages(self.cfg['ch'], reverse=True, min_id=last):
            if time.time() > deadline: print('time budget reached; will resume next run'); break
            for attempt in range(4):
                try: await self.handle(msg); break
                except Exception as ex:
                    from telethon.errors import FloodWaitError
                    if isinstance(ex, FloodWaitError): print(f'flood wait {ex.seconds}s'); await asyncio.sleep(ex.seconds + 1); continue
                    if attempt == 3: raise
                    print(f'  retry #{msg.id}: {ex!r}'); await asyncio.sleep(5 * (attempt + 1))
            last = msg.id
            if not self.dry: self.kv.cmd('SET', self.ns + ':sync', json.dumps({'last': last, 'at': int(time.time())}))
            n += 1
            if limit and n >= limit: break
        print('done', self.stats, 'last', last, 'episodes in KV', self.kv.cmd('HLEN', self.ns + ':eps'), flush=True)

async def main():
    import boto3
    from telethon import TelegramClient
    from telethon.sessions import StringSession
    from botocore.config import Config
    s3 = boto3.client('s3', endpoint_url=f"https://{env('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com", aws_access_key_id=env('R2_ACCESS_KEY_ID'),
                      aws_secret_access_key=env('R2_SECRET_ACCESS_KEY'), region_name='auto', config=Config(retries={'max_attempts': 5}))
    kv = KV()
    deadline = time.time() + 60 * float(os.environ.get('SYNC_MAX_MINUTES') or 330)
    async with TelegramClient(StringSession(env('TELEGRAM_SESSION')), int(env('TELEGRAM_API_ID')), env('TELEGRAM_API_HASH')) as c:
        if not await c.is_user_authorized(): raise SystemExit('TELEGRAM_SESSION is not authorised; regenerate it with scripts/podsync/session.py')
        want = [x.strip() for x in (os.environ.get('SYNC_CHANNELS') or '').split(',') if x.strip()]
        chans = [c_ for c_ in CHANNELS if not want or c_['ch'] in want or c_['kind'] in want]
        for i, cfg in enumerate(chans):
            # fair share of the remaining time per channel so a long back-catalogue can't starve the others
            share = time.time() + (deadline - time.time()) / (len(chans) - i)
            await Sync(c, kv, s3, env('R2_BUCKET'), dry=os.environ.get('DRY_RUN') == '1', cfg=cfg).run(share, int(os.environ.get('SYNC_LIMIT') or 0) or None)

if __name__ == '__main__':
    asyncio.run(main())
