import cv2, numpy as np, sys, glob, os, json, re, subprocess, tempfile
from multiprocessing import Pool
D = os.path.dirname(os.path.abspath(__file__))
def find_rects(im):
    H, W = im.shape[:2]; g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    cands = []
    e = cv2.dilate(cv2.Canny(g, 20, 60), np.ones((3,3),np.uint8))
    for src in (e,):
        cs,_ = cv2.findContours(src, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
        for c in cs:
            x,y,w,h = cv2.boundingRect(c)
            if w < W*0.05 or h < H*0.07 or w > W*0.97 or h > H*0.97: continue
            if cv2.contourArea(cv2.convexHull(c)) < 0.85*w*h: continue
            cands.append((x,y,w,h))
    # straight-line based rectangles: strong long horizontal & vertical lines via morphology
    cands.sort(key=lambda r:-r[2]*r[3]); keep=[]
    for r in cands:
        if any(abs(r[0]-k[0])<12 and abs(r[1]-k[1])<12 and abs(r[0]+r[2]-k[0]-k[2])<12 and abs(r[1]+r[3]-k[1]-k[3])<12 for k in keep): continue
        keep.append(r)
    return keep
def ocr(img):
    with tempfile.NamedTemporaryFile(suffix='.png') as t:
        cv2.imwrite(t.name, img)
        return subprocess.run(['tesseract', t.name, '-', '--psm', '6'], capture_output=True, text=True).stdout
CODE = re.compile(r'\b(\d{3,5})\s*[-–]?\s*([A-Z]{1,3})?\b')
def page(path):
    im = cv2.imread(path); H, W = im.shape[:2]; res=[]
    for (x,y,w,h) in find_rects(im):
        y0 = y+h+2; y1 = min(H, y+h+int(H*0.075)); x0 = max(0,x-5); x1 = min(W, x+w+int(W*0.02))
        if y1-y0 < 10: lab = ''
        else:
            strip = cv2.resize(im[y0:y1, x0:x1], None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
            lab = ocr(strip)
        m = CODE.search(lab)
        res.append(dict(page=path, rect=[x,y,w,h], label=' '.join(lab.split())[:80], code=(m.group(0) if m else None)))
    return res
if __name__ == '__main__':
    cats = os.environ.get('CATS','').split()
    files = sorted(f for f in glob.glob(os.path.join(D,'pages','*.png')) if not cats or os.path.basename(f).rsplit('-',1)[0] in cats)
    print('pages', len(files), flush=True)
    out=[]
    with Pool(4) as p:
        for i,rs in enumerate(p.imap(page, files)):
            out += rs
            if i%25==0: print(i, len(out), flush=True)
    json.dump(out, open(os.path.join(D,'scan.json'),'w'))
    print(len(out), 'rects', sum(1 for r in out if r['code']), 'with code')
