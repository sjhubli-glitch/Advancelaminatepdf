// Computes features for every thumbnail in the browser, so they match the website exactly.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const meta = JSON.parse(fs.readFileSync('/tmp/claude-0/s/513849281797/scratchpad/vs/meta.json'));
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('http://localhost:8765/index.html');
  const out = await p.evaluate(async meta => {
    const res = [];
    for (const m of meta) {
      const im = new Image(); im.src = 'match/thumbs/' + m.img; await im.decode();
      const f = SwatchFeatures.fromSource(im, im.naturalWidth, im.naturalHeight);
      const r2 = v => Math.round(v * 1000) / 1000;
      res.push({ code:m.code, name:m.name, cat:m.cat, page:m.page, img:m.img,
        f:{ lab:f.lab.map(v=>Math.round(v*10)/10), sd:f.sd.map(v=>Math.round(v*10)/10), hist:f.hist.map(r2), ori:f.ori.map(r2), edge:r2(f.edge) } });
    }
    return res;
  }, meta);
  fs.writeFileSync('/home/user/Advancelaminatepdf/match/designs.json', JSON.stringify(out));
  console.log('designs', out.length); await b.close();
})();
