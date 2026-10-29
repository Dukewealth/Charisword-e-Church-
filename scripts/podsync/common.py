import os, re, json, requests
CH = 'cwaudiohub'
# ns = KV key prefix (<ns>:eps, <ns>:sync, <ns>:flyer, <ns>:lastep); audio/art = R2 prefixes. Keep in sync with api/_podcasts.js NS.
CHANNELS = [
    {'ch': 'cwaudiohub', 'ns': 'pod', 'kind': 'audio', 'audio': 'podcasts', 'art': 'flyers'},
    {'ch': 'cwmusiclibrary', 'ns': 'mus', 'kind': 'music', 'audio': 'music', 'art': 'music-art'},
    # books (PDF/EPUB): files -> books/<id>.<pdf|epub>, covers -> book-covers/<id>.jpg
    {'ch': 'cwdigilibraryofficial', 'ns': 'lib', 'kind': 'book', 'audio': 'books', 'art': 'book-covers'},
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

# --- books: title / author / category from caption or filename (same rules as api/_podcasts.js bookMeta)
BOOK_EXT = {'pdf': 'application/pdf', 'epub': 'application/epub+zip'}
def book_format(mime, name):
    e = (name or '').rsplit('.', 1)[-1].lower() if '.' in (name or '') else ''
    if e in BOOK_EXT: return e
    m = (mime or '').lower()
    return 'pdf' if m == 'application/pdf' else 'epub' if m == 'application/epub+zip' else None
BAD_META = re.compile(r'microsoft|untitled|\.(docx?|pdf|epub|indd)\b|^document\d*$|^\d+$|^user$|^admin', re.I)
def _tidy(s): return re.sub(r'\s{2,}', ' ', re.sub(r'[_]+', ' ', clean(s))).strip(' -–—|:·*"\'')
def book_meta(caption, filename, meta=None):
    """-> (title, author, category). caption wins, then filename, then embedded PDF/EPUB metadata."""
    meta = meta or {}; cap = clean(caption); lines = [l.strip() for l in cap.split('\n') if l.strip()]
    title = author = cat = ''
    for l in lines:
        m = re.match(r'^(title|book)\s*[:\-]\s*(.+)$', l, re.I)
        if m and not title: title = m.group(2)
        m = re.match(r'^(author|by|written by)\s*[:\-]?\s*(.+)$', l, re.I)
        if m and not author: author = m.group(2)
        m = re.match(r'^(category|genre|topic|series)\s*[:\-]\s*(.+)$', l, re.I)
        if m and not cat: cat = m.group(2)
    tags = re.findall(r'#([A-Za-z][\w]{2,30})', cap)
    if not cat and tags: cat = re.sub(r'(?<=[a-z])(?=[A-Z])', ' ', tags[0]).replace('_', ' ')
    if not title:
        first = next((l for l in lines if not l.startswith('#') and not re.match(r'^(author|by|category|genre)\b', l, re.I)), '')
        if first:
            m = re.match(r'^(.+?)\s+(?:by|BY|By)\s+(.+)$', first)
            if m: title, author = m.group(1), author or m.group(2)
            else: title = first
    stem = re.sub(r'\.(pdf|epub)$', '', filename or '', flags=re.I)
    stem = re.sub(r'\s*[\[(][^\])]*(?:z-lib|pdfdrive|libgen|www\.|\.com|\.org|\.net)[^\])]*[\])]', '', stem, flags=re.I)
    mt = (meta.get('title') or '').strip()
    if not title and mt and len(mt) >= 3 and not BAD_META.search(mt) and (not re.search(r'[\s_-]', stem) or stem.islower()):
        title = mt  # a one-word / lowercase filename is worse than the book's own metadata
    if not title and stem:
        st = _tidy(stem)
        m = re.match(r'^(.+?)\s+by\s+(.+)$', st, re.I) or re.match(r'^(.+?)\s+[-–—]\s+(.+)$', st)
        if m: title, author = m.group(1), author or m.group(2)
        else: title = st
    if not title and mt and not BAD_META.search(mt): title = mt
    ma = (meta.get('author') or '').strip()
    author = author or (ma if ma and not BAD_META.search(ma) else '')
    title = re.sub(r'\s*#\w+', '', title)
    return _tidy(title)[:140], _tidy(author)[:80], _tidy(cat)[:40]
