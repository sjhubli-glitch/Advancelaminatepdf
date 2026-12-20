import json,glob,html,re,sys,collections
W='/tmp/claude-0/s/513849281797/scratchpad/web/'
cats={c['id']:c['slug'] for c in json.load(open(W+'cats.json'))}
P=[]
for f in sorted(glob.glob(W+'wp/product*.json')): P+=json.load(open(f))
ALIAS={'TRI':'TTR','BFL':'SFT','PVC':'','HEXA':'HEX'}
def parse_code(s):
    s=s.replace('–','-').replace('—','-')
    m=re.search(r'\b(AR|LR|PU|SPF|TTR|SFT|HEX|HEXA|TRI|BFL|PVC|FL)\s*-?\s*(\d{3,5})\b',s.upper())
    if m and m.group(1) not in ('MM','INCH'):
        p=ALIAS.get(m.group(1),m.group(1)); return p,m.group(2)
    nums=re.findall(r'(?<![\d.])(\d{3,5})(?![\d.])',s)
    if nums: return '',nums[0]
    return None
out=[]
for p in P:
    t=html.unescape(p['title']['rendered']).strip()
    img=((p.get('yoast_head_json') or {}).get('og_image') or [{}])[0].get('url')
    c=parse_code(t); src='title'
    if not c and img:
        fn=img.rsplit('/',1)[1]; c=parse_code(re.sub(r'-(scaled|\d)\b','',fn.split('.')[0]).replace('-',' ')); src='img'
    if not c: continue
    name=re.sub(r'\(.*?\)','',t); name=re.sub(r'\b(AR|LR|PU|BFL|TRI|PVC|SPF)\s*[-–]?\s*\d+','',name,flags=re.I)
    name=re.sub(r'\b\d{3,5}\b','',name); name=re.sub(r'\s+',' ',name).strip(' -–,').title()
    size=re.search(r'\((\d+ ?inch)\)',t)
    out.append(dict(fm=p.get('featured_media'),pre=c[0],num=c[1],name=name,title=t,cats=[cats.get(i,'?') for i in p['product_cat']],img=img,link=p['link'],src=src))
json.dump(out,open(W+'web.json','w'),indent=0)
print(len(out),'with code of',len(P))
print(collections.Counter(o['src'] for o in out))
