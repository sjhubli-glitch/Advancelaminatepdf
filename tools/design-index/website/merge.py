import json,re,shutil,os
W='/tmp/claude-0/s/513849281797/scratchpad/web/'; R='/home/user/Advancelaminatepdf/'
p=json.load(open(W+'plan.json'))
d=json.load(open(R+'match/designs.json'))
d=[x for x in d if 'url' not in x]  # drop earlier website entries if re-run
FIN={'MG','SF','SH','DG','EM','HG','VR','NK','MT','UL','SG','LL','HL','MO','TM','FT','EZ','BE','RSK','MF','T'}
def clean(n):
    n=n.split('|')[0]; n=re.sub(r'(?i)^\s*(1 ?mm new design|0\.?8 ?mm|pvc)\s+','',n)
    toks=n.split()
    while toks and toks[-1].upper() in FIN: toks.pop()
    return ' '.join(toks).strip(' -,')
fx={(c,cat):clean(n) for c,cat,n in p['fixes']}
nfix=0
for x in d:
    n=fx.get((x['code'],x['cat']))
    if n and len(n)>=3 and n.lower()!=x['name'].lower(): x['name']=n; nfix+=1
for f in os.listdir(R+'match/thumbs'):
    if f.startswith('w'): os.remove(R+'match/thumbs/'+f)
new=[]
for v in p['new']:
    e=dict(code=v['code'],name=clean(v['name']),cat=v['cat'],page=None,url=v['url'],img=v['img'])
    if v['img']: shutil.copy(W+'thumbs/'+v['img'],R+'match/thumbs/'+v['img'])
    new.append(e)
json.dump(new,open(W+'newmeta.json','w'))
json.dump(d,open(R+'match/designs.json','w'),separators=(',',':'))
print('names fixed',nfix,'new',len(new))
