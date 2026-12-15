// Image features for "find similar design". Used both to build the design index
// and in the browser for the customer's photo, so both sides compute identically.
(function (root) {
  const N = 64;                       // images are reduced to 64x64 before measuring

  function srgbToLab(r, g, b) {
    const f = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const R = f(r), G = f(g), B = f(b);
    let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
    let y = (R * 0.2126 + G * 0.7152 + B * 0.0722);
    let z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
    const h = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    x = h(x); y = h(y); z = h(z);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }

  // pixels: RGBA Uint8ClampedArray of an N x N image
  function compute(pixels) {
    const L = new Float32Array(N * N), A = new Float32Array(N * N), B = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const [l, a, b] = srgbToLab(pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]);
      L[i] = l; A[i] = a; B[i] = b;
    }
    const mean = arr => arr.reduce((s, v) => s + v, 0) / arr.length;
    const std = (arr, m) => Math.sqrt(arr.reduce((s, v) => s + (v - m) * (v - m), 0) / arr.length);
    const mL = mean(L), mA = mean(A), mB = mean(B);

    // Colour histogram: 4 lightness x 4 x 4 chroma bins = 64, soft-normalised
    const hist = new Float32Array(64);
    for (let i = 0; i < N * N; i++) {
      const li = Math.min(3, Math.max(0, Math.floor(L[i] / 25)));
      const ai = Math.min(3, Math.max(0, Math.floor((A[i] + 30) / 15)));
      const bi = Math.min(3, Math.max(0, Math.floor((B[i] + 20) / 20)));
      hist[li * 16 + ai * 4 + bi] += 1 / (N * N);
    }

    // Texture: gradient strength + 8-bin orientation histogram on lightness
    const ori = new Float32Array(8); let edge = 0;
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x;
      const gx = L[i + 1] - L[i - 1], gy = L[i + N] - L[i - N];
      const m = Math.hypot(gx, gy); edge += m;
      let ang = Math.atan2(gy, gx); if (ang < 0) ang += Math.PI;
      ori[Math.min(7, Math.floor(ang / Math.PI * 8))] += m;
    }
    const os = ori.reduce((s, v) => s + v, 0) || 1;
    for (let k = 0; k < 8; k++) ori[k] /= os;
    edge /= (N - 2) * (N - 2);

    // Lightness detail at a coarser scale (pattern contrast)
    return {
      lab: [mL, mA, mB],
      sd: [std(L, mL), std(A, mA), std(B, mB)],
      hist: Array.from(hist), ori: Array.from(ori), edge
    };
  }

  // Lower = more similar
  function distance(p, q) {
    const dL = (p.lab[0] - q.lab[0]) * 0.6;            // lighting changes lightness most
    const dA = p.lab[1] - q.lab[1], dB = p.lab[2] - q.lab[2];
    const colour = Math.sqrt(dL * dL + dA * dA + dB * dB);   // ~ Delta E
    let h = 0; for (let k = 0; k < 64; k++) h += Math.sqrt(p.hist[k] * q.hist[k]);
    const histD = 1 - h;                                       // Hellinger-ish, 0..1
    let o = 0; for (let k = 0; k < 8; k++) o += Math.abs(p.ori[k] - q.ori[k]);
    const pattern = Math.abs(p.sd[0] - q.sd[0]) / 10 + Math.abs(Math.log((p.edge + 0.5) / (q.edge + 0.5))) + o;
    return colour / 10 + histD * 3 + pattern * 1.2;
  }

  // Draws an image/canvas source into an N x N canvas (centre square crop) and returns features
  function fromSource(src, sw, sh, crop) {
    const c = document.createElement("canvas"); c.width = c.height = N;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    let sx = 0, sy = 0, s = Math.min(sw, sh);
    if (crop) { s = Math.min(sw, sh) * crop; }
    sx = (sw - s) / 2; sy = (sh - s) / 2;
    ctx.drawImage(src, sx, sy, s, s, 0, 0, N, N);
    return compute(ctx.getImageData(0, 0, N, N).data);
  }

  root.SwatchFeatures = { N, compute, distance, fromSource };
})(typeof window !== "undefined" ? window : globalThis);
