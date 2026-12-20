import json,subprocess,re,os,hashlib,concurrent.futures as cf
from PIL import Image
W='/tmp/claude-0/s/513849281797/scratchpad/web/'
p=json.load(open(W+'plan.json'))
def look(v):
    num=re.sub(r'\D','',v['code']); pre=v['code'].split('-')[0] if '-' in v['code'] else ''
    r=subprocess.run(['curl','-sS','-m','60',f"https://advancelam.com/wp-json/wp/v2/media?search={num}&per_page=20&_fields=source_url"],capture_output=True,text=True)
    try: L=json.loads(r.stdout)
    except: return None
    c=[]
    for m in L:
        u=m['source_url']; fn=u.rsplit('/',1)[1].rsplit('.',1)[0]; toks=re.split(r'[-_ .]+',fn)
        if num in toks and not re.search(r'(?i)room|banner|view|mockup|850px|kitchen|bed|frame',fn):
            if pre in ('SFT','TTR','HEX') and not fn.upper().startswith(pre): continue
            c.append((len(fn),u))
    if not c: return None
    u=sorted(c)[0][1]; u=re.sub(r'-scaled(\.\w+)$',r'\1',u); return re.sub(r'(\.\w+)$',r'-300x300\1',u)
todo=[v for v in p['new'] if not v['src']]
with cf.ThreadPoolExecutor(8) as ex:
    for v,s in zip(todo,ex.map(look,todo)): v['src']=s
os.makedirs(W+'cache',exist_ok=True)
def dl(v):
    if not v['src']: return
    f=W+'cache/'+hashlib.md5(v['src'].encode()).hexdigest()
    if not os.path.exists(f): subprocess.run(['curl','-sS','-f','-m','60','-o',f,v['src']])
    v['file']=f if os.path.exists(f) else None
with cf.ThreadPoolExecutor(8) as ex: list(ex.map(dl,p['new']))
os.makedirs(W+'thumbs',exist_ok=True)
for f in os.listdir(W+'thumbs'): os.remove(W+'thumbs/'+f)
ok=0
for v in p['new']:
    v['img']=None
    if not v.get('file'): continue
    try: im=Image.open(v['file']).convert('RGB')
    except Exception as e: print('bad',v['code'],v['src']); continue
    w,h=im.size; s=min(w,h); im=im.crop(((w-s)//2,(h-s)//2,(w-s)//2+s,(h-s)//2+s)).resize((200,200),Image.LANCZOS)
    n=f'w{ok:04d}.jpg'; im.save(W+'thumbs/'+n,quality=82); v['img']=n; ok+=1
print('new',len(p['new']),'with photo',ok)
json.dump(p,open(W+'plan.json','w'),indent=0)
