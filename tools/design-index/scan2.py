import json, os, cv2, numpy as np, subprocess, tempfile, collections
from multiprocessing import Pool
D = os.path.dirname(os.path.abspath(__file__)); CAT = '/home/user/Advancelaminatepdf/catalogue'
d = json.load(open(os.path.join(D,'scan.json')))
def nonuniform(crop):
    lab = cv2.cvtColor(crop, cv2.COLOR_BGR2LAB).astype(np.float32)
    h, w = lab.shape[:2]; qs = [lab[:h//2,:w//2], lab[:h//2,w//2:], lab[h//2:,:w//2], lab[h//2:,w//2:]]
    ms = np.array([q.reshape(-1,3).mean(0) for q in qs]); return float(np.abs(ms - ms.mean(0)).sum(1).max())
bypage = collections.defaultdict(list)
for r in d: bypage[r['page']].append(r)
def work(page):
    rs = bypage[page]; im = cv2.imread(page); H, W = im.shape[:2]; keep = []
    for r in rs:
        x,y,w,h = r['rect']; mx,my = int(w*.08),int(h*.08)
        if w < 60 or h < 60: continue
        r['nu'] = nonuniform(im[y+my:y+h-my, x+mx:x+w-mx])
        if r['nu'] < 25: keep.append(r)
    if not keep: return []
    base = os.path.basename(page)[:-4]; cat, pg = base.rsplit('-',1)
    with tempfile.TemporaryDirectory() as t:
        subprocess.run(['pdftoppm','-r','300','-png','-f',str(int(pg)),'-l',str(int(pg)),f'{CAT}/{cat}.pdf',f'{t}/p'], capture_output=True)
        fs = os.listdir(t); big = cv2.imread(os.path.join(t, fs[0])); s = big.shape[1] / W
        for r in keep:
            x,y,w,h = r['rect']
            y0 = int((y+h+2)*s); y1 = int(min(H, y+h+H*0.075)*s); x0 = int(max(0,x-5)*s); x1 = int(min(W, x+w+W*0.02)*s)
            if y1 - y0 < 20: r['label2'] = ''; continue
            cv2.imwrite(f'{t}/s.png', big[y0:y1, x0:x1])
            r['label2'] = ' '.join(subprocess.run(['tesseract', f'{t}/s.png','-','--psm','6'], capture_output=True, text=True).stdout.split())[:100]
    return keep
if __name__ == '__main__':
    out = []
    with Pool(4) as p:
        for i, rs in enumerate(p.imap(work, sorted(bypage))):
            out += rs
            if i % 100 == 0: print(i, len(out), flush=True)
    json.dump(out, open(os.path.join(D,'scan2.json'),'w')); print('done', len(out), flush=True)
