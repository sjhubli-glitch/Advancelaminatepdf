// "Find a design from a photo": compares the customer's photo with every design swatch
// taken from the catalogues (match/designs.json) and lists the closest codes.
(function () {
  const $ = id => document.getElementById(id);
  const section = $("photo"), status = $("photoStatus"), results = $("photoResults");
  const canvas = $("photoCanvas"), ctx = canvas.getContext("2d"), zoom = $("photoZoom");
  let designs = null, img = null, cx = 0.5, cy = 0.5, timer = null;
  const PER_TIER = 6, COLOUR_T = 8, GRAIN_T = 2.5;

  const catInfo = file => (typeof all !== "undefined" && all.find(c => c.file === file)) || { title:file, href:"catalogue/" + file };
  const escH = s => String(s).replace(/[&<>"]/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[ch]));

  let designsP = null;
  function loadDesigns() {
    if (!designsP) designsP = fetch("match/designs.json?v=10").then(r => r.json()).then(d => (designs = d))
                                    .catch(e => { designsP = null; throw e; });
    return designsP;
  }
  window.loadDesignLib = loadDesigns;
  const scoped = list => window.inScope ? window.inScope(list) : list;
  const scopeName = () => window.scopeTitle ? window.scopeTitle() : "all catalogues";
  document.addEventListener("scopechange", () => {
    if (img) schedule();
    else if (designs && !section.hidden) status.textContent = scoped(designs).filter(x => x.f).length + " designs ready to compare in " + scopeName() + ".";
  });          // shared with the code search box
  // Distance -> similarity %: exactly 50% at the match threshold of that aspect
  const aspectPct = (d, t) => Math.round(100 / (1 + (d / t) * (d / t)));

  $("photoBtn").onclick = () => {
    section.hidden = false;
    section.scrollIntoView({ behavior:"smooth", block:"start" });
    loadDesigns().then(d => { if (!img) status.textContent = scoped(d).filter(x => x.f).length + " designs ready to compare in " + scopeName() + "."; })
                 .catch(() => status.textContent = "Could not load the design library. Check internet and refresh.");
  };

  $("photoFile").onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const im = new Image();
    im.onload = () => { img = im; cx = cy = 0.5; $("photoWork").hidden = false; draw(); schedule(); };
    im.onerror = () => status.textContent = "This file could not be opened as a photo.";
    im.src = URL.createObjectURL(f);
  };

  function cropBox() {
    const W = img.naturalWidth, H = img.naturalHeight, s = Math.min(W, H) * zoom.value / 100;
    let x = cx * W - s / 2, y = cy * H - s / 2;
    x = Math.max(0, Math.min(W - s, x)); y = Math.max(0, Math.min(H - s, y));
    return { x, y, s };
  }

  function draw() {
    const W = img.naturalWidth, H = img.naturalHeight, k = Math.min(1, 900 / Math.max(W, H));
    canvas.width = Math.round(W * k); canvas.height = Math.round(H * k);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const b = cropBox();
    ctx.fillStyle = "rgba(0,0,0,.35)";
    ctx.beginPath(); ctx.rect(0, 0, canvas.width, canvas.height);
    ctx.rect(b.x * k, b.y * k, b.s * k, b.s * k); ctx.fill("evenodd");
    ctx.setLineDash([10, 6]); ctx.lineWidth = 3; ctx.strokeStyle = "#fff";
    ctx.strokeRect(b.x * k, b.y * k, b.s * k, b.s * k);
    $("zoomVal").textContent = zoom.value + "%";
  }

  function schedule() { clearTimeout(timer); timer = setTimeout(match, 150); }
  zoom.oninput = () => { if (img) { draw(); schedule(); } };
  canvas.addEventListener("pointerdown", e => {
    const r = canvas.getBoundingClientRect();
    cx = (e.clientX - r.left) / r.width; cy = (e.clientY - r.top) / r.height; draw(); schedule();
  });

  async function match() {
    status.textContent = designs ? "" : "Loading design library…";
    const list = await loadDesigns().catch(() => null);
    if (!list) { status.textContent = "Could not load the design library."; return; }
    const N = SwatchFeatures.N, c = document.createElement("canvas"); c.width = c.height = N;
    const cc = c.getContext("2d", { willReadFrequently:true }), b = cropBox();
    cc.drawImage(img, b.x, b.y, b.s, b.s, 0, 0, N, N);
    const q = SwatchFeatures.compute(cc.getImageData(0, 0, N, N).data);
    const pool = scoped(list).filter(d => d.f);
    if (!pool.length) { results.innerHTML = ""; status.textContent = "No designs from " + scopeName() + " are in the photo library yet."; return; }
    // Colour and grain are judged separately. A design "matches" on an aspect when it scores 50% or more:
    // the thresholds come from advancelam.com product photos compared with the catalogue swatch of the same code.
    const ranked = pool.map(d => {
      const f = d.f, dL = (q.lab[0] - f.lab[0]) * 0.5, dA = q.lab[1] - f.lab[1], dB = q.lab[2] - f.lab[2];
      const cd = Math.sqrt(dL * dL + dA * dA + dB * dB);
      let h = 0; for (let k = 0; k < 64; k++) h += Math.sqrt(q.hist[k] * f.hist[k]);
      let o = 0; for (let k = 0; k < 8; k++) o += Math.abs(q.ori[k] - f.ori[k]);
      const gd = (1 - h) * 4 + o * 3 + Math.abs(Math.log((q.sd[0] + 2) / (f.sd[0] + 2))) * 0.8;
      const cp = aspectPct(cd, COLOUR_T), gp = aspectPct(gd, GRAIN_T);
      return { d, cp, gp, tier:cp >= 50 && gp >= 50 ? 1 : cp >= 50 ? 2 : gp >= 50 ? 3 : 4, score:cd / COLOUR_T + gd / GRAIN_T };
    }).sort((a, b) => a.tier - b.tier || b.cp + b.gp - a.cp - a.gp);
    // One card per design number; the letters after it (SH, SF, MG…) are finishes
    const key = code => code.replace(/\s+[A-Z]{1,3}$/, "");
    const finishes = {};
    for (const d of list) {
      const k = key(d.code), m = d.code.match(/\s+([A-Z]{1,3})$/);
      (finishes[k] = finishes[k] || new Set()); if (m) finishes[k].add(m[1]);
    }
    const seen = new Set(), tiers = { 1:[], 2:[], 3:[], 4:[] };
    for (const r of ranked) {
      const k = key(r.d.code); if (seen.has(k)) continue;
      seen.add(k); r.key = k;
      const t = tiers[r.tier]; if (t.length < (r.tier === 4 ? 4 : PER_TIER)) t.push(r);
    }
    const found = tiers[1].length + tiers[2].length + tiers[3].length;
    status.textContent = (found
      ? "Results in " + scopeName() + " (" + pool.length + " designs compared): first colour + grain, then colour only, then grain only."
      : "No design in " + scopeName() + " matches this photo in colour or grain (" + pool.length + " compared). The nearest ones are shown below only for reference.")
      + " Light changes photos, so confirm on the catalogue page before ordering.";
    const HEAD = { 1:"✅ Colour + grain match", 2:"🎨 Colour match (grain different)", 3:"🪵 Grain match (colour different)", 4:"❌ No match – nearest designs" };
    const badge = (label, p) => `<span class="pct ${p >= 75 ? "hi" : p >= 50 ? "mid" : "lo"}">${label} ${p}%</span>`;
    const card = r => {
      const cat = catInfo(r.d.cat + ".pdf");
      return `<div class="card match"><img src="match/thumbs/${r.d.img}" alt="" loading="lazy">
        <div class="badges">${badge("Colour", r.cp)}${badge("Grain", r.gp)}</div>
        <div class="code">${escH(r.key)}</div>
        ${finishes[r.key].size ? `<div class="meta">Finish: ${escH([...finishes[r.key]].join(", "))}</div>` : ""}
        <div>${escH(r.d.name || "")}</div>
        <div class="meta">${escH(cat.title)} · ${r.d.page ? "page " + r.d.page : "from advancelam.com"}</div>
        <div class="actions">${r.d.page
          ? `<a class="btn view" href="${cat.href}#page=${r.d.page}" target="_blank" rel="noopener">View in catalogue</a>`
          : `<a class="btn view" href="${escH(r.d.url)}" target="_blank" rel="noopener">View on website</a><a class="btn dl" href="${cat.href}" target="_blank" rel="noopener">Catalogue</a>`}</div></div>`;
    };
    results.innerHTML = [1, 2, 3, 4].filter(t => t < 4 ? tiers[t].length : !found)
      .map(t => `<h3 class="tier t${t}">${HEAD[t]} (${tiers[t].length})</h3>` + tiers[t].map(card).join("")).join("");
  }
})();
