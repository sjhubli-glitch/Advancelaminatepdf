import json, os, re, cv2, numpy as np, collections
D = os.path.dirname(os.path.abspath(__file__))
OUT = '/home/user/Advancelaminatepdf/match/thumbs'; os.makedirs(OUT, exist_ok=True)
d = json.load(open(os.path.join(D,'scan2.json')))
NUM = re.compile(r'(?:\b([A-Z]{2,3})\s*[-–]\s*)?(?<![\d.])(\d{3,5})(?![\d.,])')
STOP = set('WIDTH LENGTH ADVANCE LAMINATE LAMINATES DESIGNS ARE AVAILABLE IN EDGE BAND MATCHED WITH PAGE SERIES THICKNESS THE NEW FINISH SIZE ISO PG'.split())
after = collections.Counter()
for r in d:
    for m in NUM.finditer(r['label']):
        t = re.match(r'\s*[-–]?\s*([A-Z]{1,3})\b', r['label'][m.end():])
        if t: after[t.group(1)] += 1
FIN = {k for k, v in after.items() if v >= 6}
def parse(label):
    for m in NUM.finditer(label):
        pre, num = m.group(1), m.group(2)
        if num in ('9001','14001','45001') or (not pre and num.endswith('000')): continue
        rest = label[m.end():]; suf = ''
        t = re.match(r'\s*[-–]?\s*([A-Z]{1,3})\b', rest)
        if t and t.group(1) in FIN: suf = t.group(1); rest = rest[t.end():]
        code = (pre, num, suf)
        name = []
        for w in re.findall(r"[A-Za-z][A-Za-z']*", rest):
            ok = len(w) >= 3 and w[0].isupper() and (w.isupper() or w[1:].islower()) and w.upper() not in STOP
            if ok: name.append(w)
            elif name: break
            if len(name) == 4: break
        return code, name
    return None, None
wordfreq = collections.Counter()
for r in d:
    for lab in (r['label'], r.get('label2','')):
        wordfreq.update(set(re.findall(r"[A-Za-z]{3,}", lab.upper())))
def cleanname(ws):
    ws = [w for w in ws if re.search('[AEIOUY]', w.upper()) and not re.search(r'(.)\1\1', w.upper()) and (wordfreq[w.upper()] >= (8 if len(w) <= 4 else 3) or len(w) >= 7)]
    return ' '.join(ws).title()
def combine(r):
    a, na = parse(r['label']); b, nb = parse(r.get('label2', ''))
    if not a and not b: return None, None
    if a and b and a[1] == b[1]:
        pre = a[0] or b[0]; suf = a[2] or b[2]; num = a[1]
        name = na if len(cleanname(na)) >= len(cleanname(nb)) else nb
    elif a: pre, num, suf = a; name = na
    else: pre, num, suf = b; name = nb
    return (f"{pre}-{num}" if pre else num) + (f" {suf}" if suf else ''), cleanname(name)
def nonuniform(crop):
    lab = cv2.cvtColor(crop, cv2.COLOR_BGR2LAB).astype(np.float32)
    h, w = lab.shape[:2]; qs = [lab[:h//2,:w//2], lab[:h//2,w//2:], lab[h//2:,:w//2], lab[h//2:,w//2:]]
    ms = np.array([q.reshape(-1,3).mean(0) for q in qs])
    return float(np.abs(ms - ms.mean(0)).sum(1).max())
cache = {}; groups = collections.defaultdict(list)
for r in d:
    code, name = combine(r)
    if not code: continue
    p = r['page']
    if p not in cache: cache = {p: cv2.imread(p)}
    im = cache[p]; x, y, w, h = r['rect']
    if w < 60 or h < 60: continue
    mx, my = int(w*.08), int(h*.08)
    crop = im[y+my:y+h-my, x+mx:x+w-mx]
    nu = nonuniform(crop)
    cat = os.path.basename(p).rsplit('-',1)[0]; pg = int(os.path.basename(p).rsplit('-',1)[1][:-4])
    groups[(cat, code)].append(dict(cat=cat, page=pg, code=code, name=name, nu=nu, crop=crop, area=w*h, rect=r['rect']))
lens = collections.defaultdict(collections.Counter)
for (cat, code) in groups: lens[cat][len(re.sub(r'\D','',code))] += 1
def lenok(cat, code):
    c = lens[cat]; mode, n = c.most_common(1)[0]
    return n / sum(c.values()) < 0.85 or len(re.sub(r'\D','',code)) == mode
items = []; dropped = 0
for (cat, code), gs in groups.items():
    if not lenok(cat, code): dropped += 1; continue
    best = min(gs, key=lambda g: g['nu'])
    if best['nu'] > 25: dropped += 1; continue
    names = [g['name'] for g in gs if g['name']]
    best['name'] = max(names, key=lambda n: (names.count(n), len(n))) if names else ''
    items.append(best)
items.sort(key=lambda g: (g['cat'], g['code']))
meta = []
for i, g in enumerate(items):
    c = g['crop']; s = 200 / max(c.shape[:2])
    t = cv2.resize(c, (max(1,int(c.shape[1]*s)), max(1,int(c.shape[0]*s))), interpolation=cv2.INTER_AREA)
    fn = f"{i:04d}.jpg"; cv2.imwrite(os.path.join(OUT, fn), t, [cv2.IMWRITE_JPEG_QUALITY, 82])
    meta.append(dict(id=i, code=g['code'], name=g['name'], cat=g['cat'], page=g['page'], img=fn, nu=round(g['nu'],1)))
json.dump(meta, open(os.path.join(D,'meta.json'),'w'), indent=0)
print(len(groups), 'codes;', len(items), 'kept;', dropped, 'dropped (not uniform)')
print(collections.Counter(m['cat'] for m in meta))
