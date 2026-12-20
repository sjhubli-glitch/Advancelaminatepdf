import json,re,collections,bisect
W='/tmp/claude-0/s/513849281797/scratchpad/web/'
R='/home/user/Advancelaminatepdf/'
web=json.load(open(W+'web.json')); med={int(k):v for k,v in json.load(open(W+'media.json')).items()}
d=json.load(open(R+'match/designs.json'))
db=collections.defaultdict(list)
for x in d:
    m=re.match(r'([A-Z]*)-?(\d+)',x['code'].split()[0]); db[m.group(2)].append((m.group(1),x))
CMAP={'8mm':'omega-series-0.8mm','decorative-laminates-mica-8mm':'omega-series-0.8mm','1-mm-new-design':'one-mm-laminate-1mm','1mm':'one-mm-laminate-1mm',
 'decorative-laminates-mica1mm':'one-mm-laminate-1mm','acrylic':'acrylic-pu-laminate','spf-catalogue':'spf-laminate','advance-x':'xclusive-designs',
 'nexa':'nexa-laminate','liner':'nexa-laminate','ewc':'ewc-exterior-wall-cladding','hexa-panels':'hexa-panel','tri-panels':'tetra-ceiling-panel',
 'xdpc-panels':'xdpc','usa':'usa-collection','pvc-laminates':'spc-laminate','pvc-3-mm':'spc-laminate','1-25-mm':'spc-laminate','1-25-mm-laminate':'spc-laminate'}
PRE_CAT={'SFT':'soffit-ceiling-panel','TTR':'tetra-ceiling-panel','HEX':'hexa-panel','AR':'acrylic-pu-laminate','LR':'acrylic-pu-laminate','PU':'acrylic-pu-laminate'}
# numeric neighbours for fallback
nums=sorted((int(n),x['cat']) for n,l in db.items() for p,x in l if not p)
def nearest(n,pool=None):
    n=int(n); c=[(abs(a-n),cat) for a,cat in nums if pool is None or cat.startswith(pool)]
    c.sort(); return c[0][1] if c else None
def mapcat(o):
    if o['pre'] in PRE_CAT: return PRE_CAT[o['pre']]
    if 'louvers' in o['cats']: return nearest(o['num'],'flawless-flutes')
    if 'soffit' in o['cats']: return 'soffit-ceiling-panel'
    for c in o['cats']:
        if c in CMAP: return CMAP[c]
    if 'decorative-laminates-mica' in o['cats'] or 'advancelam' in o['cats'] or 'celebrity' in o['cats'] or '?' in o['cats'] or not o['cats']:
        return nearest(o['num'])
    return nearest(o['num'])
def small(o):
    u=None
    if o.get('fm') in med: u=med[o['fm']]['full']
    elif o.get('img'): u=o['img']
    if not u: return None
    u=re.sub(r'-scaled(\.\w+)$',r'\1',u); u=re.sub(r'-\d+x\d+(\.\w+)$',r'\1',u)
    return re.sub(r'(\.\w+)$',r'-300x300\1',u)
new={}; fixes=[]
for o in web:
    cat=mapcat(o)
    hits=[x for q,x in db.get(o['num'],[]) if (not o['pre'] or not q or o['pre']==q or {o['pre'],q}=={'SPF',''})]
    if hits:
        for x in hits:
            if o['name'] and (x['cat']==cat): fixes.append((x['code'],x['cat'],o['name']))
        continue
    k=(o['pre'],o['num'])
    if k in new: continue
    pre=o['pre'] or ('SPF' if cat=='spf-laminate' else '')
    code=f"{pre}-{o['num']}" if pre else o['num']
    new[k]=dict(code=code,name=o['name'],cat=cat,url=o['link'],src=small(o))
json.dump(dict(new=list(new.values()),fixes=fixes),open(W+'plan.json','w'),indent=0)
print('new',len(new),'noimg',sum(1 for v in new.values() if not v['src']),'fixes',len(fixes))
print(collections.Counter(v['cat'] for v in new.values()))
