import os, re, json, requests
CH = 'cwaudiohub'
# ns = KV key prefix (<ns>:eps, <ns>:sync, <ns>:flyer, <ns>:lastep); audio/art = R2 prefixes. Keep in sync with api/_podcasts.js NS.
CHANNELS = [
    {'ch': 'cwaudiohub', 'ns': 'pod', 'kind': 'audio', 'audio': 'podcasts', 'art': 'flyers'},
    {'ch': 'cwmusiclibrary', 'ns': 'mus', 'kind': 'music', 'audio': 'music', 'art': 'music-art'},
]
MON = ['January','February','March','April','May','June','July','August','September','October','November','December']
def env(k, req=True):
    v = os.environ.get(k, '').strip()
    if req and not v: raise SystemExit(f'missing env {k}')
    return v
CTRL = re.compile(r'[\u0000-\u0008\u000b\u000c\u000e-\u001f\u200b-\u200f\u202a-\u202e]')
def clean(s): return CTRL.sub('', str(s or '')).strip()
# same rule as api/_podcasts.js seriesOf()
def series_of(t):
    s = re.split(r'\s[|–—-]\s|\s*\|\|\s*|:\s', t)[0]
    s = re.sub(r'\b(part|pt|day|session|episode|ep)\.?\s*\d+.*$', '', s, flags=re.I)
    s = re.sub(r'\s*\d+\s*$', '', s).strip()
    return s if 3 <= len(s) <= 60 and s != t else ''
class KV:
    """Upstash/Vercel KV REST client (same store the app reads)."""
    def __init__(self, url=None, token=None):
        self.url = (url or env('KV_REST_API_URL')).rstrip('/'); self.h = {'Authorization': 'Bearer ' + (token or env('KV_REST_API_TOKEN'))}
    def cmd(self, *a):
        r = requests.post(self.url, headers=self.h, json=[str(x) for x in a], timeout=30); r.raise_for_status(); j = r.json()
        if 'error' in j: raise RuntimeError(j['error'])
        return j.get('result')
    def get_json(self, *a):
        v = self.cmd(*a)
        try: return json.loads(v) if v else None
        except Exception: return None
class MemKV(KV):
    """In-memory KV for local tests (never touches production)."""
    def __init__(self): self.d = {}
    def cmd(self, op, *a):
        op = op.upper()
        if op == 'GET': return self.d.get(a[0])
        if op == 'SET': self.d[a[0]] = a[1]; return 'OK'
        if op == 'DEL': self.d.pop(a[0], None); return 1
        if op == 'HGET': return self.d.get(a[0], {}).get(a[1])
        if op == 'HSET': self.d.setdefault(a[0], {})[a[1]] = a[2]; return 1
        if op == 'HLEN': return len(self.d.get(a[0], {}))
        raise NotImplementedError(op)
