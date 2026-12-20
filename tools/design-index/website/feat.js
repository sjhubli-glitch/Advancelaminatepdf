const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const meta = JSON.parse(fs.readFileSync('/tmp/claude-0/s/513849281797/scratchpad/web/newmeta.json'));
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('http://localhost:8765/index.html');
  const out = await p.evaluate(async meta => {
    const r2 = v => Math.round(v * 1000) / 1000, res = [];
    for (const m of meta) {
      const e = { code:m.code, name:m.name, cat:m.cat, url:m.url };
      if (m.img) {
        const im = new Image(); im.src = 'match/thumbs/' + m.img; await im.decode();
        const f = SwatchFeatures.fromSource(im, im.naturalWidth, im.naturalHeight);
        e.img = m.img;
        e.f = { lab:f.lab.map(v=>Math.round(v*10)/10), sd:f.sd.map(v=>Math.round(v*10)/10), hist:f.hist.map(r2), ori:f.ori.map(r2), edge:r2(f.edge) };
      }
      res.push(e);
    }
    return res;
  }, meta);
  const path = '/home/user/Advancelaminatepdf/match/designs.json';
  const all = JSON.parse(fs.readFileSync(path)).concat(out);
  fs.writeFileSync(path, JSON.stringify(all));
  console.log('added', out.length, 'total', all.length); await b.close();
})();
