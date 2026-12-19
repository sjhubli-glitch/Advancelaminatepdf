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

    // Pattern histogram, independent of overall brightness/colour cast:
    // 4 bins of lightness relative to the image's own mean/contrast x 4 x 4 bins of
    // colour relative to the image's mean colour = 64
    const sL = std(L, mL) + 3, sA = std(A, mA) + 2, sB = std(B, mB) + 2;
    const bin = v => Math.min(3, Math.max(0, Math.floor(v + 2)));      // z-score -> 0..3
    const hist = new Float32Array(64);
    for (let i = 0; i < N * N; i++) {
      hist[bin((L[i] - mL) / sL) * 16 + bin((A[i] - mA) / sA) * 4 + bin((B[i] - mB) / sB)] += 1 / (N * N);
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
    edge /= (N - 2) * (N - 2) * (std(L, mL) + 3);     // contrast-independent sharpness

    // Lightness detail at a coarser scale (pattern contrast)
    return {
      lab: [mL, mA, mB],
      sd: [std(L, mL), std(A, mA), std(B, mB)],
      hist: Array.from(hist), ori: Array.from(ori), edge
    };
  }

  // Lower = more similar
  // Lighting in a photo shifts brightness a lot and colour a little, so lightness counts
  // least, colour hue more, and the pattern (grain, veins, texture) most.
  const W = { L:0.25, AB:0.5, colour:0.05, hist:6, sd:0.08, edge:0, ori:3 };
  function distance(p, q) {
    const dL = (p.lab[0] - q.lab[0]) * W.L;
    const dA = p.lab[1] - q.lab[1], dB = p.lab[2] - q.lab[2];
    const colour = Math.sqrt(dL * dL + W.AB * (dA * dA + dB * dB));
    let h = 0; for (let k = 0; k < 64; k++) h += Math.sqrt(p.hist[k] * q.hist[k]);
    let o = 0; for (let k = 0; k < 8; k++) o += Math.abs(p.ori[k] - q.ori[k]);
    const sdR = Math.abs(Math.log((p.sd[0] + 2) / (q.sd[0] + 2)));
    const edgeR = Math.abs(Math.log((p.edge + 0.01) / (q.edge + 0.01)));
    return colour * W.colour + (1 - h) * W.hist + sdR * W.sd * 10 + edgeR * W.edge + o * W.ori;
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

  root.SwatchFeatures = { N, compute, distance, fromSource, W };
})(typeof window !== "undefined" ? window : globalThis);
