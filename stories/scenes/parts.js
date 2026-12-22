/* Picture parts for the Stories tab. Everything is drawn in code on a canvas: no image files, no sound.
   Rules built in: no prophet, angel or honoured woman is ever drawn, and Satan is never drawn. People and
   animals are simple shapes with no eyes, nose or mouth. The statues are plain stones.
   A scene draws in a world 380 wide by 300 high; tall screens show more sky and more ground. */
(function () {
  "use strict";
  const TAU = Math.PI * 2, R = Math.PI / 180;
  const cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const lerp = (a, b, f) => a + (b - a) * f;
  const ease = f => f * f * (3 - 2 * f);
  const lin = (t, a, b) => cl((t - a) / (b - a));
  const ph = (t, a, b) => ease(lin(t, a, b));
  const out = f => 1 - Math.pow(1 - f, 3);
  const pop = f => f <= 0 ? 0 : f >= 1 ? 1 : 1 + 2.2 * Math.pow(f - 1, 3) + 1.2 * Math.pow(f - 1, 2);
  const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  const memo = {};
  function hx(c) {
    if (typeof c !== "string") return c;
    let v = memo[c];
    if (!v) { const n = parseInt(c.slice(1), 16); v = memo[c] = [n >> 16, (n >> 8) & 255, n & 255]; }
    return v;
  }
  function rng(seed) { let s = (seed * 7919 + 17) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const wob = (t, k) => Math.sin(t + k) * 0.6 + Math.sin(t * 1.73 + k * 2.1) * 0.3 + Math.sin(t * 3.1 + k * 1.3) * 0.1;

  /* Light of the day: [red, green, blue strength], haze colour of the distance */
  const LIGHT = {
    dawn: [[1.0, 0.84, 0.80], [252, 208, 176]],
    day: [[1, 1, 1], [186, 218, 240]],
    noon: [[1.06, 1.04, 0.96], [214, 232, 240]],
    gold: [[1.08, 0.88, 0.64], [252, 204, 142]],
    dusk: [[0.72, 0.54, 0.62], [206, 122, 116]],
    red: [[0.60, 0.36, 0.38], [150, 62, 62]],
    eve: [[0.50, 0.52, 0.72], [96, 104, 156]],
    night: [[0.30, 0.38, 0.62], [38, 56, 104]],
    moon: [[0.44, 0.54, 0.80], [70, 94, 150]],
    grey: [[0.74, 0.79, 0.84], [164, 176, 186]],
    storm: [[0.46, 0.53, 0.62], [98, 114, 130]],
    dark: [[0.38, 0.48, 0.57], [58, 78, 94]],
    dry: [[1.10, 0.97, 0.76], [248, 224, 172]],
    hall: [[0.84, 0.70, 0.58], [150, 112, 84]],
    fresh: [[1.03, 1.05, 0.92], [214, 236, 226]]
  };
  /* Sky colours from the top of the picture to the horizon */
  const SKY = {
    dawn: ["#4A5C98", "#A98BB0", "#F5B796", "#FFE2B0"],
    day: ["#3E8ACB", "#74B4E2", "#ACD8F0", "#E2F2F6"],
    noon: ["#3B93D8", "#6FBCEB", "#A9DDF4", "#EAF7F4"],
    gold: ["#5B86B4", "#C7B391", "#F8C474", "#FFE7A8"],
    dusk: ["#2F2F62", "#7C4A7C", "#D9705F", "#FBB764"],
    red: ["#170F26", "#48203A", "#93383A", "#D8653A"],
    eve: ["#141C46", "#2F3C78", "#6A619C", "#D3909A"],
    night: ["#070C22", "#0F1A40", "#1D2F62", "#37508A"],
    moon: ["#0C1536", "#1B2C60", "#34508C", "#6C8CBE"],
    grey: ["#7D8C9C", "#9CABB8", "#BAC6CE", "#D6DCDC"],
    storm: ["#1E2833", "#36444F", "#566773", "#8797A0"],
    dark: ["#0C131C", "#1A2632", "#2C3C4A", "#4B6070"],
    dry: ["#C99B52", "#E3BC72", "#F4D898", "#FDEFC4"],
    fresh: ["#4A9AD0", "#86C6E4", "#C6E6E4", "#FBF1CC"]
  };

  const X0 = -140, XW = 660, YB = 480; /* how far the land is painted */
  const paths = {};
  const P = d => paths[d] || (paths[d] = new Path2D(d));
  let makeCanvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

  function Kit() {
    const K = { g: null, t: 0, px: 3, side: -1, cache: new Map(), view: [0, 0, 380, 300] };
    let A = "day", B = "day", F = 0, mul = LIGHT.day[0], haze = LIGHT.day[1];
    K.light = (a, b, f) => { A = a; B = b || a; F = b ? cl(f) : 0; if (F > 0.996) { A = B; F = 0; } mul = F ? mix(LIGHT[A][0], LIGHT[B][0], F) : LIGHT[A][0]; haze = F ? mix(LIGHT[A][1], LIGHT[B][1], F) : LIGHT[A][1]; };
    /* Colour under the present light; dep 0 near to 1 lost in the haze; lum lightens or darkens */
    K.c = (col, dep, al, lum) => {
      const c = hx(col), d = dep || 0, u = lum || 1;
      const v = i => { const x = Math.min(255, c[i] * mul[i] * u); return (x + (haze[i] - x) * d) | 0; };
      return al === undefined || al >= 1 ? "rgb(" + v(0) + "," + v(1) + "," + v(2) + ")" : "rgba(" + v(0) + "," + v(1) + "," + v(2) + "," + Math.max(0, al).toFixed(3) + ")";
    };
    /* Colour that gives its own light (fire, lamps, foam in moonlight) */
    K.raw = (col, al) => { const c = hx(col); return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + (al === undefined ? 1 : Math.max(0, Math.min(1, al))).toFixed(3) + ")"; };
    K.lg = (x0, y0, x1, y1, st) => { const q = K.g.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of st) q.addColorStop(o, c); return q; };
    K.rg = (x, y, r, st, r0) => { const q = K.g.createRadialGradient(x, y, r0 || 0, x, y, r); for (const [o, c] of st) q.addColorStop(o, c); return q; };
    K.fill = (d, c) => { K.g.fillStyle = c; K.g.fill(typeof d === "string" ? P(d) : d); };
    K.line = (d, c, w) => { const g = K.g; g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; g.stroke(typeof d === "string" ? P(d) : d); };
    K.rect = (x, y, w, h, c) => { K.g.fillStyle = c; K.g.fillRect(x, y, w, h); };
    K.disc = (x, y, r, c, ry, rot) => { const g = K.g; g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry === undefined ? r : ry, rot || 0, 0, TAU); g.fill(); };
    K.at = (x, y, sx, sy, rot, fn) => { const g = K.g; g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (sx !== 1 || sy !== 1) g.scale(sx, sy); fn(g); g.restore(); };
    K.alpha = (a, fn) => { if (a <= 0.004) return; const g = K.g, o = g.globalAlpha; g.globalAlpha = o * Math.min(1, a); fn(); g.globalAlpha = o; };
    K.blend = (m, fn) => { const g = K.g, o = g.globalCompositeOperation; g.globalCompositeOperation = m; fn(); g.globalCompositeOperation = o; };
    /* A tapered limb */
    K.limb = (x1, y1, w1, x2, y2, w2, c) => {
      const g = K.g, a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a), ny = Math.cos(a), r1 = w1 / 2, r2 = w2 / 2;
      g.fillStyle = c; g.beginPath(); g.arc(x1, y1, r1, a + Math.PI / 2, a - Math.PI / 2); g.lineTo(x2 - nx * r2, y2 - ny * r2); g.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2); g.closePath(); g.fill();
    };
    /* A picture part painted once and kept, so that rich detail costs almost nothing while it moves */
    K.zq = 1; K.budget = Infinity; K.bytes = 0; let tick = 0;
    K.spr = (key, x, y, w, h, paint, soft) => {
      const g = K.g, m = g.getTransform(), sc = Math.hypot(m.a, m.b);
      const get = name => {
        const id = key + "|" + name; let e = K.cache.get(id);
        if (e) e.u = tick;
        if (!e || e.s < sc * 0.62) {
          let s = Math.min(sc * (soft ? 0.82 : 1.06 * K.zq), (soft ? 1900 : 1800) / Math.max(w, h));
          if (e && s <= e.s * 1.05) return e;
          if (K.budget <= 0) return e; K.budget--;
          const c = makeCanvas(Math.max(2, Math.ceil(w * s)), Math.max(2, Math.ceil(h * s))), q = c.getContext("2d");
          const og = K.g, sv = [A, B, F, mul, haze];
          A = B = name; F = 0; mul = LIGHT[name][0]; haze = LIGHT[name][1]; K.g = q;
          q.setTransform(c.width / w, 0, 0, c.height / h, -x * c.width / w, -y * c.height / h); paint(q);
          K.g = og; [A, B, F, mul, haze] = sv; if (e) { K.bytes -= e.b; e.c.width = 0; } e = { c, s, b: c.width * c.height * 4, u: tick }; K.bytes += e.b; K.cache.set(id, e);
        }
        return e;
      };
      const p = get(A); if (p) g.drawImage(p.c, x, y, w, h);
      if (F > 0.004) { const q = get(B), o = g.globalAlpha; if (q) { g.globalAlpha = o * F; g.drawImage(q.c, x, y, w, h); g.globalAlpha = o; } }
    };
    /* Keeps the painted parts within the memory of a phone: the ones not used for longest go first */
    K.tidy = max => { tick++; if (K.bytes <= max || tick % 30) return; [...K.cache].filter(e => e[1].u < tick - 45).sort((a, b) => a[1].u - b[1].u).some(([id, e]) => { K.bytes -= e.b; e.c.width = 0; e.c.height = 0; K.cache.delete(id); return K.bytes <= max * 0.8; }); };
    K.free = () => { K.cache.forEach(e => { e.c.width = 0; e.c.height = 0; }); K.cache.clear(); K.bytes = 0; };
    K.speck = (x0, y0, x1, y1, n, seed, c, len, w, slope) => { const g = K.g, r = rng(seed); g.beginPath(); for (let i = 0; i < n; i++) { const x = lerp(x0, x1, r()), y = lerp(y0, y1, r()), l = len * (0.4 + r()); g.moveTo(x, y); g.lineTo(x + l, y + l * (slope || 0) * (r() - 0.5) * 2); } g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.stroke(); };

    /* ---------- sky ---------- */
    K.sky = (a, b, f, hor) => {
      const s1 = SKY[a], s2 = SKY[b || a], k = b ? cl(f) : 0, y1 = hor || 230, q = K.g.createLinearGradient(0, y1 - 330, 0, y1);
      [0, 0.45, 0.78, 1].forEach((o, i) => { const c = mix(hx(s1[i]), hx(s2[i]), k); q.addColorStop(o, "rgb(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + ")"); });
      K.g.fillStyle = q; K.g.fillRect(-300, -400, 1000, 1000);
    };
    K.glow = (x, y, r, c, a, mode) => { if (a <= 0.004) return; const g = K.g, o = g.globalCompositeOperation; g.globalCompositeOperation = mode || "screen"; g.fillStyle = K.rg(x, y, r, [[0, K.raw(c, a)], [0.35, K.raw(c, a * 0.42)], [0.7, K.raw(c, a * 0.1)], [1, K.raw(c, 0)]]); g.fillRect(x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = o; };
    K.sun = (x, y, r, c, a) => { const k = a === undefined ? 1 : a; if (k <= 0.004) return; const col = c || "#FFE9A8"; K.glow(x, y, r * 11, col, 0.55 * k); K.glow(x, y, r * 4.2, col, 0.75 * k); K.alpha(k, () => K.disc(x, y, r, K.rg(x - r * 0.2, y - r * 0.2, r, [[0, "#FFFDF2"], [0.65, K.raw(mix(hx(col), [255, 255, 245], 0.45))], [1, K.raw(col)]]))); };
    K.moon = (x, y, r, a) => { const k = a === undefined ? 1 : a; if (k <= 0.004) return; K.glow(x, y, r * 8, "#A9C4F2", 0.42 * k); K.glow(x, y, r * 3, "#DCE8FF", 0.5 * k); K.alpha(k, () => { K.disc(x, y, r, K.rg(x - r * 0.3, y - r * 0.3, r * 1.4, [[0, "#FFFFF6"], [0.6, "#EDF1F6"], [1, "#B9C8DE"]])); [[-0.3, 0.1, 0.24], [0.28, -0.28, 0.17], [0.22, 0.38, 0.2], [-0.1, -0.48, 0.11]].forEach(([dx, dy, q]) => K.disc(x + dx * r, y + dy * r, q * r, "rgba(150,168,196,0.28)")); }); };
    K.stars = (n, seed, a, bot) => {
      if (a <= 0.01) return; const g = K.g, y1 = bot || 200; n = Math.round(n * 1.9);
      if (!K["st" + seed]) { const r = rng(seed), L = [[], [], [], [], []]; for (let i = 0; i < n; i++) L[i % 5].push([r() * 700 - 160, -230 + (y1 + 230) * Math.pow(r(), 0.85), 0.42 + r() * r() * r() * 1.5]); K["st" + seed] = L; }
      K["st" + seed].forEach((L, i) => { g.fillStyle = K.raw(i % 2 ? "#FFFDF0" : "#D8E6FF", a * (0.55 + 0.45 * Math.sin(K.t * (0.9 + i * 0.43) + i * 2))); g.beginPath(); for (const [x, y, s] of L) { g.moveTo(x + s, y); g.arc(x, y, s, 0, TAU); } g.fill(); });
    };
    K.milky = a => K.alpha(a, () => K.spr("milky", -160, -240, 700, 420, g => { const r = rng(77); for (let i = 0; i < 90; i++) { const f = r(), x = -120 + f * 640, y = 130 - f * 330 + (r() - 0.5) * 60, q = 26 + r() * 46; g.fillStyle = K.rg(x, y, q, [[0, K.raw(i % 3 ? "#8FA6E0" : "#C9A7D8", 0.055)], [1, K.raw("#8FA6E0", 0)]]); g.fillRect(x - q, y - q, q * 2, q * 2); } g.fillStyle = "rgba(235,240,255,0.75)"; for (let i = 0; i < 700; i++) { const f = r(), x = -120 + f * 640, y = 130 - f * 330 + (r() + r() + r() - 1.5) * 62, s = 0.18 + r() * 0.4; g.fillRect(x, y, s, s); } }));
    /* Cloud: kind 0 heap, 1 long bank. col [light, middle, shade] */
    K.cloud = (x, y, s, seed, col, a, flat) => {
      const c = col || ["#FFFFFF", "#EAF0F6", "#B9C9DA"];
      K.alpha(a === undefined ? 1 : a, () => K.at(x, y, s, s, 0, () => K.spr("cl" + seed + c[0] + c[2] + (flat || 0), -108, -62, 216, 100, g => {
        const r = rng(seed), n = 34, L = [], li = K.side;
        for (let i = 0; i < n; i++) { const f = (i + r()) / n * 2 - 1, e = Math.pow(1 - f * f, 0.8), b = 0.62 + 0.38 * Math.sin(f * 5 + seed); L.push([f * 80, 12 - e * (flat ? 13 : 38) * b * Math.pow(r(), 0.7), (flat ? 7 : 8) + e * (flat ? 7 : 12) * (0.5 + r() * 0.6)]); }
        for (const [px, py, pr] of L) { g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fillStyle = K.lg(0, -40, 0, 26, [[0, K.c(c[1])], [0.55, K.c(mix(hx(c[1]), hx(c[2]), 0.5))], [1, K.c(c[2])]]); g.fill(); }
        g.globalCompositeOperation = "source-atop"; L.sort((p, q) => q[1] - p[1]);
        for (const [px, py, pr] of L) { const q = pr * 1.25; g.fillStyle = K.rg(px + li * pr * 0.4, py - pr * 0.55, q, [[0, K.c(c[0], 0, 0.92)], [0.5, K.c(c[0], 0, 0.5)], [1, K.c(c[0], 0, 0)]]); g.fillRect(px - q * 2, py - q * 2, q * 4, q * 4); const z = pr * 0.9; g.fillStyle = K.rg(px - li * pr * 0.5, py + pr * 0.62, z, [[0, K.c(c[2], 0, 0.34)], [1, K.c(c[2], 0, 0)]]); g.fillRect(px - z * 2, py - z * 2, z * 4, z * 4); }
        g.globalCompositeOperation = "destination-out"; g.fillStyle = K.lg(0, 4, 0, 32, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,1)"]]); g.fillRect(-120, 4, 240, 60); g.globalCompositeOperation = "source-over";
      })));
    };
    K.clouds = (list, col, a, sp) => { for (const [x, y, s, seed, v] of list) { const w = 760; const px = ((x + K.t * (v || 3) * (sp || 1) + 220) % w + w) % w - 220; K.cloud(px, y, s, seed, col, a); } };
    /* Low mist or smoke: soft and slow */
    K.mist = (x, y, w, h, c, a) => { if (a <= 0.004) return; const g = K.g; g.save(); g.translate(x, y); g.scale(1, h / w); g.fillStyle = K.rg(0, 0, w, [[0, K.raw(c, a)], [0.5, K.raw(c, a * 0.5)], [1, K.raw(c, 0)]]); g.fillRect(-w, -w, w * 2, w * 2); g.restore(); };
    /* Shafts of light. Light only, never a figure. */
    K.shafts = (x, y, len, list, c, a) => { if (a <= 0.004) return; const g = K.g; K.blend("screen", () => { list.forEach(([an, wd], i) => { const k = a * (0.6 + 0.4 * Math.sin(K.t * 0.6 + i * 1.7)); g.save(); g.translate(x, y); g.rotate(an * R); g.fillStyle = K.lg(0, 0, 0, len, [[0, K.raw(c, k)], [0.5, K.raw(c, k * 0.45)], [1, K.raw(c, 0)]]); for (const q of [1, 0.55]) { g.beginPath(); g.moveTo(-wd * 0.12 * q, 0); g.lineTo(wd * 0.12 * q, 0); g.lineTo(wd * q, len); g.lineTo(-wd * q, len); g.closePath(); g.globalAlpha = 0.55; g.fill(); } g.restore(); }); }); };

    /* ---------- land ---------- */
    function edge(x0, y0, x1, y1, r, rough) { const p = [[x0, y0], [x1, y1]]; for (let k = 0, a = rough; k < 4; k++, a *= 0.55) for (let i = p.length - 1; i > 0; i--) p.splice(i, 0, [(p[i][0] + p[i - 1][0]) / 2 + (r() - 0.5) * a * 0.5, (p[i][1] + p[i - 1][1]) / 2 + (r() - 0.5) * a]); return p; }
    /* Mountains: list of [x, height, left width, right width], standing on y */
    K.peaks = (key, y, list, col, dep, snow, seed) => K.spr("pk" + key, X0, y - 200, XW, 240, g => {
      const r = rng(seed || 5), li = K.side;
      const all = []; for (const [x, h, wl, wr] of list) { all.push([x, h, wl, wr, 1]); } for (const [x, h, wl, wr] of list) { all.push([x - wl * (0.42 + r() * 0.16), h * (0.42 + r() * 0.14), wl * 0.62, wl * 0.52, 0], [x + wr * (0.44 + r() * 0.16), h * (0.36 + r() * 0.14), wr * 0.5, wr * 0.6, 0]); }
      for (const [x, h, wl, wr, big] of all) {
        const L = edge(x - wl, y + 30, x, y - h, r, h * 0.34), Q = edge(x, y - h, x + wr, y + 30, r, h * 0.34), Z = edge(x, y - h, x + (wr - wl) * 0.25 + (li < 0 ? 1 : -1) * wl * 0.12, y + 30, r, h * 0.42);
        const face = (pts, lum) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = K.lg(0, y - h, 0, y + 20, [[0, K.c(col, dep, 1, lum)], [1, K.c(col, Math.min(1, dep + 0.34), 1, lum * 0.98)]]); g.fill(); };
        face(L.concat(Q.slice(1)), li < 0 ? 1.12 : 0.74);
        face(li < 0 ? Z.concat(Q.slice().reverse()) : L.concat(Z.slice(1)), li < 0 ? 0.74 : 1.12);
        if (li > 0) face(Z.concat(Q.slice().reverse()), 1.12), face(L.concat(Z.slice(1)), 0.74);
        g.save(); g.beginPath(); L.concat(Q.slice(1)).forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.clip();
        for (let i = 0; i < 16; i++) { const f = 0.15 + r() * 0.8, sx = x + (r() - 0.5) * (wl + wr) * f * 0.9, sy = y - h + (h + 20) * f; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (sx - x) * 0.12 + (r() - 0.5) * 8, sy + 8 + r() * 16); g.strokeStyle = K.c(col, dep, 0.35, r() > 0.5 ? 0.62 : 1.3); g.lineWidth = 0.7 + r(); g.stroke(); }
        if (snow && big) { g.beginPath(); const s0 = y - h * (1 - snow); g.moveTo(x, y - h - 6); g.lineTo(x + wr, y - h); let n = 9; for (let i = 0; i <= n; i++) g.lineTo(x + wr * (snow + 0.14) * (1 - 2 * i / n), s0 + (i % 2 ? -h * 0.09 : h * 0.05) * (0.6 + r())); g.lineTo(x - wl, y - h); g.closePath(); g.fillStyle = K.c("#F4F8FC", dep * 0.5, 0.92); g.fill(); g.beginPath(); (li < 0 ? Z.concat(Q.slice().reverse()) : L.concat(Z.slice(1))).forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.clip(); g.fillStyle = K.c("#5F79A6", dep, 0.30); g.fillRect(x - wl, y - h - 6, wl + wr, h * snow * 1.3); }
        g.restore();
      }
    }, true);
    const hillY = (H, x) => { let y = H.y; for (const [cx, h, w] of H.b) { const d = (x - cx) / w; y -= h * Math.exp(-d * d); } return y; };
    K.hillY = hillY;
    /* Hill: H = {y, b:[[centre, height, width]...]}; tex 0 plain, 1 grass, 2 dry earth, 3 fields */
    K.hill = (key, H, col, dep, tex, low) => {
      const top = H.y - H.b.reduce((m, q) => Math.max(m, q[1] * 1.5), 0) - 12, hh = YB - top;
      K.spr("hl" + key, X0, top, XW, hh, g => {
        const r = rng(H.y + H.b.length * 13 + (H.b[0] ? H.b[0][0] : 0)); const path = new Path2D(); path.moveTo(X0, YB);
        for (let x = X0; x <= X0 + XW; x += 4) path.lineTo(x, hillY(H, x)); path.lineTo(X0 + XW, YB); path.closePath();
        g.fillStyle = K.lg(0, top + 8, 0, H.y + 110, [[0, K.c(col, dep, 1, 1.14)], [0.4, K.c(col, dep * 0.8, 1, 0.98)], [1, K.c(low || col, dep * 0.5, 1, low ? 0.9 : 0.74)]]); g.fill(path);
        g.save(); g.clip(path);
        for (const [cx, h, w] of H.b) { const li = K.side; g.fillStyle = K.rg(cx + li * w * 0.5, H.y - h * 0.5, w * 1.1, [[0, K.c("#FFF6C8", dep, 0.20)], [1, K.c("#FFF6C8", dep, 0)]]); g.fillRect(cx - w * 2, H.y - h * 2, w * 4, h * 3 + 60); }
        if (tex === 1 || tex === 3) for (let i = 0; i < 760; i++) { const x = X0 + r() * XW, f = r() * r(), y = hillY(H, x) + 2 + f * 300, l = 1.6 + f * 9; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 0.5, y - l * 0.6, x + (r() - 0.5) * l, y - l); g.strokeStyle = K.c(col, dep, 0.42, r() > 0.5 ? 1.32 : 0.62); g.lineWidth = 0.6 + f * 1.4; g.stroke(); }
        if (tex === 2) { for (let i = 0; i < 520; i++) { const x = X0 + r() * XW, f = r() * r(), y = hillY(H, x) + 3 + f * 300, l = 3 + f * 26; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + (r() - 0.5) * 3, x + l, y + (r() - 0.5) * 2); g.strokeStyle = K.c(col, dep, 0.36, r() > 0.5 ? 1.22 : 0.68); g.lineWidth = 0.5 + f * 1.8; g.stroke(); } }
        if (tex === 3) for (const [cx, h, w] of H.b) for (let j = 0; j < 7; j++) { g.beginPath(); for (let x = cx - w * 1.7; x <= cx + w * 1.7; x += 6) { const y = hillY(H, x) + 6 + j * (5 + j); x === cx - w * 1.7 ? g.moveTo(x, y) : g.lineTo(x, y); } g.strokeStyle = K.c(j % 2 ? "#D7C36A" : "#5E8C3C", dep, 0.55); g.lineWidth = 1.6 + j * 0.5; g.stroke(); }
        g.restore();
        g.beginPath(); for (let x = X0; x <= X0 + XW; x += 4) g.lineTo(x, hillY(H, x) + 0.6); g.strokeStyle = K.c(col, dep, 0.75, 1.4); g.lineWidth = 1.3; g.stroke();
      }, true);
    };
    /* Blades of grass, reeds or wheat that lean in the wind; one brush stroke per row, so it is light to draw */
    K.blades = (key, x0, x1, yf, n, h, cols, wind, dep, seed) => {
      const id = "bl" + key; if (!K[id]) { const r = rng(seed || 9), L = cols.map(() => []); for (let i = 0; i < n; i++) { const x = lerp(x0, x1, r()); L[i % cols.length].push([x, typeof yf === "function" ? yf(x, r()) : yf + r() * 4, h * (0.6 + r() * 0.7), r() * 6]); } K[id] = L; }
      const g = K.g, w = wind || 0; K[id].forEach((L, i) => { g.beginPath(); for (const [x, y, q, p] of L) { const s = q * (0.12 * Math.sin(K.t * 1.7 + p + x * 0.03) * (1 + w * 2) + w * 0.55); g.moveTo(x, y); g.quadraticCurveTo(x + s * 0.2, y - q * 0.6, x + s, y - q); } g.strokeStyle = K.c(cols[i], dep); g.lineWidth = Math.max(0.7, h * 0.09); g.lineCap = "round"; g.stroke(); });
    };
    K.wheat = (key, x0, x1, y, rows, n, h, grow, dry, wind, dep) => {
      const g = K.g; if (grow <= 0.01) return; const a = mix(hx("#8DB04A"), hx("#E2B94C"), cl(dry * 2)), b = mix(hx("#E8CF6A"), hx("#A98A54"), cl(dry * 2 - 1));
      for (let j = 0; j < rows; j++) { const yy = y + j * h * 0.28, r = rng(j + 31), top = []; g.beginPath(); for (let i = 0; i < n; i++) { const x = lerp(x0, x1, (i + r() * 0.8) / n), q = h * (0.75 + r() * 0.4) * grow, s = q * (Math.sin(K.t * 1.5 - x * 0.045 + j * 0.5) * 0.10 * (1 + wind * 2) + wind * 0.35 + cl(dry * 2 - 1) * (r() - 0.3) * 0.9); g.moveTo(x, yy); g.quadraticCurveTo(x, yy - q * 0.6, x + s, yy - q); top.push([x + s, yy - q, s]); } g.strokeStyle = K.c(a, dep, 1, 0.8 + j * 0.05); g.lineWidth = h * 0.05; g.stroke(); if (grow > 0.55) { g.beginPath(); for (const [x, yy2, s] of top) { g.moveTo(x, yy2); g.lineTo(x + s * 0.22 + 0.3, yy2 - h * 0.2 * grow); } g.strokeStyle = K.c(mix(hx("#9DBB55"), b, cl(grow * 2 - 1)), dep, 1, 0.92 + j * 0.05); g.lineWidth = h * 0.12; g.lineCap = "round"; g.stroke(); } }
    };
    K.flowers = (key, x0, x1, y0, y1, n, s, f) => { const id = "fw" + key; if (!K[id]) { const r = rng(n + 3); K[id] = Array.from({ length: n }, (_, i) => [lerp(x0, x1, r()), lerp(y0, y1, r()), 0.7 + r() * 0.6, ["#F6E27A", "#F08A7A", "#FFFFFF", "#B79BE0"][i % 4], r()]); } const g = K.g; for (const [x, y, q, c, d] of K[id]) { const k = pop(lin(f, d * 0.6, d * 0.6 + 0.4)) * s * q; if (k <= 0) continue; const sw = Math.sin(K.t * 1.6 + x) * k * 0.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + sw, y - k * 3); g.strokeStyle = K.c("#5E8C3C"); g.lineWidth = k * 0.35; g.stroke(); g.fillStyle = K.c(c); g.beginPath(); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; g.moveTo(x + sw, y - k * 3); g.arc(x + sw + Math.cos(a) * k * 0.75, y - k * 3 + Math.sin(a) * k * 0.75, k * 0.62, 0, TAU); } g.fill(); K.disc(x + sw, y - k * 3, k * 0.5, K.c("#F2B33C")); } };
    K.rock = (x, y, w, h, seed, c, dep) => K.at(x, y, 1, 1, 0, () => K.spr("rk" + seed + "_" + w + "_" + h + (c || ""), -w * 0.62, -h * 1.12, w * 1.24, h * 1.24, g => { const r = rng(seed), n = 9, pt = []; for (let i = 0; i < n; i++) { const a = Math.PI + i / (n - 1) * Math.PI; pt.push([Math.cos(a) * w * 0.5 * (0.86 + r() * 0.2), Math.sin(a) * h * (0.8 + r() * 0.25)]); } const pa = new Path2D(); pt.forEach((p, i) => i ? pa.lineTo(p[0], p[1]) : pa.moveTo(p[0], p[1])); pa.quadraticCurveTo(0, h * 0.12, pt[0][0], pt[0][1]); const co = c || "#8E8A80"; g.fillStyle = K.lg(K.side * w * 0.5, -h, -K.side * w * 0.5, 0, [[0, K.c(co, dep, 1, 1.25)], [0.55, K.c(co, dep, 1, 0.9)], [1, K.c(co, dep, 1, 0.6)]]); g.fill(pa); g.save(); g.clip(pa); const m = pt[3 + (seed % 3)]; g.beginPath(); g.moveTo(m[0], m[1]); g.lineTo(m[0] * 0.4 + w * 0.06, -h * 0.42); g.lineTo(-K.side * w * 0.12, 0); g.lineTo(-K.side * w * 0.6, 0); g.lineTo(-K.side * w * 0.6, -h); g.closePath(); g.fillStyle = K.c(co, dep, 0.45, 0.55); g.fill(); K.speck(-w * 0.5, -h, w * 0.5, 0, 14, seed, K.c(co, dep, 0.5, 1.4), w * 0.08, 0.5); g.restore(); }));
    /* Flat faces that make rock look broken: used inside a clipped shape */
    K.facets = (x0, y0, x1, y1, n, seed, c, sz) => { const g = K.g, r = rng(seed); for (let i = 0; i < n; i++) { const x = lerp(x0, x1, r()), y = lerp(y0, y1, r()), w = sz * (0.5 + r()), h = sz * (0.7 + r() * 1.1), k = (r() - 0.5) * w * 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.9, y + h * 0.16 * (r() - 0.3)); g.lineTo(x + w * 0.7 + k, y + h); g.lineTo(x - w * 0.2 + k, y + h * 0.82); g.closePath(); g.fillStyle = K.c(c, 0, 0.16 + r() * 0.16, r() > 0.5 ? 1.42 : 0.52); g.fill(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.9, y + 1); g.strokeStyle = K.c(c, 0, 0.3, 1.6); g.lineWidth = 0.7; g.stroke(); } };
    K.shadow = (x, y, w, a) => K.disc(x, y, w, "rgba(20,18,30," + (a === undefined ? 0.2 : a) + ")", Math.min(w * 0.2, 4 + w * 0.055));

    /* ---------- trees ---------- */
    function crown(g, seed, cols, W, H, n) { const r = rng(seed), li = K.side; g.fillStyle = K.lg(0, -H * 1.6, 0, -H * 0.4, [[0, K.c(cols[0], 0, 1, 1.1)], [1, K.c(cols[0], 0, 1, 0.74)]]); g.beginPath(); g.ellipse(0, -H, W * 0.76, H * 0.52, 0, 0, TAU); g.fill(); for (let pass = 0; pass < 3; pass++) for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()), k = [1, 0.86, 0.7][pass], x = Math.cos(a) * d * W * k + li * pass * W * 0.13, y = -H + Math.sin(a) * d * H * 0.72 * k - pass * H * 0.11, q = W * (0.2 + r() * 0.13) * (1 - pass * 0.16); g.fillStyle = K.lg(x, y - q, x, y + q, [[0, K.c(cols[pass], 0, 1, 1.14)], [1, K.c(cols[pass], 0, 1, 0.84)]]); g.beginPath(); for (let j = 0; j < 7; j++) { const b = j * TAU / 7 + r(); g.moveTo(x, y); g.arc(x + Math.cos(b) * q * 0.55, y + Math.sin(b) * q * 0.5, q * 0.52, 0, TAU); } g.fill(); } for (let i = 0; i < n * 5; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.95, x = Math.cos(a) * d * W, y = -H + Math.sin(a) * d * H * 0.74; g.fillStyle = K.c(cols[r() > 0.4 ? 2 : 0], 0, 0.6, 1.16); g.beginPath(); g.ellipse(x, y, W * 0.045, W * 0.02, r() * 3, 0, TAU); g.fill(); } }
    /* Leafy tree, about 100 high at size 1. wind bends it. dry 0 green to 1 brown */
    K.tree = (x, y, s, seed, wind, dry, kind) => {
      const w = wind || 0, sway = (Math.sin(K.t * 1.1 + x) * 0.012 + w * (0.10 + 0.05 * wob(K.t * 3.2, x))), g = K.g, pal = kind === "olive" ? ["#5B6E48", "#7C9060", "#A9B886"] : kind === "fruit" ? ["#3E6B2E", "#5C9440", "#8CBF5A"] : ["#2F6136", "#4B8A42", "#83B955"];
      const pd = ["#6E5A34", "#93783F", "#BFA058"];
      K.at(x, y, s, s, 0, () => {
        g.transform(1, 0, -sway * 1.2, 1, 0, 0);
        K.spr("trunk" + (seed % 3), -34, -72, 68, 76, q => { const c = "#6B4A2E"; const tr = new Path2D("M-7 2 C-4 -10 -5 -24 -4 -36 C-8 -44 -16 -50 -22 -58 L-19 -60 C-12 -54 -5 -50 -2 -46 C-1 -54 0 -62 2 -70 L6 -69 C5 -60 4 -52 4 -45 C8 -50 16 -54 22 -60 L25 -57 C17 -50 8 -44 5 -36 C5 -22 5 -10 9 2 Q0 5 -7 2 Z"); q.fillStyle = K.lg(K.side * 9, 0, -K.side * 9, 0, [[0, K.c(c, 0, 1, 1.3)], [1, K.c(c, 0, 1, 0.55)]]); q.fill(tr); q.save(); q.clip(tr); K.speck(-6, -60, 8, 0, 26, 4, K.c(c, 0, 0.5, 0.5), 1, 0.7, 6); q.restore(); });
        const put = (cols, key, a) => K.alpha(a, () => { g.save(); g.transform(1, 0, -sway * 0.7, 1, 0, 0); K.spr("cr" + key + seed + (kind || ""), -72, -158, 144, 150, q => crown(q, seed, cols, 42, 74, 24)); g.restore(); g.save(); g.translate(0, -78); g.transform(1, 0, -sway * 2 - Math.sin(K.t * 1.6 + x) * 0.01, 1, 0, 0); g.translate(0, 78); K.spr("cs" + key + seed + (kind || ""), -66, -166, 132, 150, q => { q.translate(-4, -14); q.scale(0.72, 0.82); crown(q, seed + 7, [cols[1], cols[2], cols[2]], 40, 82, 9); }); g.restore(); });
        const d = dry || 0; if (d < 1) put(pal, "g", 1); if (d > 0) put(pd, "d", d);
        if (kind === "fruit" && d < 0.5) { const r = rng(seed + 2); for (let i = 0; i < 12; i++) { const a = r() * TAU, e = Math.sqrt(r()) * 0.8; K.disc(Math.cos(a) * e * 40, -76 + Math.sin(a) * e * 46, 2.6, K.c("#D8582E")); } }
      });
    };
    K.cypress = (x, y, s, wind) => K.at(x, y, s, s, 0, g => { g.transform(1, 0, -(Math.sin(K.t * 1.2 + x) * 0.012 + (wind || 0) * 0.12), 1, 0, 0); K.spr("cyp", -16, -100, 32, 104, q => { K.rect(-1.6, -14, 3.2, 16, K.c("#5E432C")); const r = rng(8); for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 26; i++) { const f = i / 25, w = 11 * Math.sin(Math.pow(f, 0.62) * Math.PI) * (1 - pass * 0.22) + 1; const yy = -96 + f * 88; K.disc(K.side * pass * 2 + (r() - 0.5) * w * 0.8, yy, w * 0.72, K.c(["#24503A", "#3A7048", "#64995A"][pass], 0, pass ? 0.8 : 1), 7); } }); });
    K.palm = (x, y, s, wind, seed, dry) => K.at(x, y, s, s, 0, g => {
      const w = wind || 0, b = 8 + Math.sin(K.t * 0.9 + x) * 1.5 + w * (16 + 5 * wob(K.t * 3, x)); const tx = b, ty = -86;
      g.beginPath(); g.moveTo(-3.6, 1); g.quadraticCurveTo(-2, -44, tx - 1.8, ty); g.lineTo(tx + 1.8, ty); g.quadraticCurveTo(4.5, -44, 4.4, 1); g.closePath(); g.fillStyle = K.lg(K.side * 5, 0, -K.side * 5 + b * 0.4, 0, [[0, K.c("#A98357")], [1, K.c("#5F442C")]]); g.fill();
      g.beginPath(); for (let i = 1; i < 15; i++) { const f = i / 15, cx = 2 * f * (1 - f) * 1 + f * f * tx, cy = -86 * f; g.moveTo(cx - 3.4 + f * 1.4, cy + 1); g.quadraticCurveTo(cx, cy + 2.6, cx + 3.6 - f * 1.4, cy); } g.strokeStyle = K.c("#4A3422", 0, 0.6); g.lineWidth = 0.8; g.stroke();
      const n = 11, c1 = dry ? "#9B8448" : "#3F7A3A", c2 = dry ? "#C2A75F" : "#7DB24E";
      for (let i = 0; i < n; i++) { const back = i < 4, a0 = (back ? -160 + i * 47 : -188 + (i - 4) * 33) * R, a = a0 + Math.sin(K.t * 1.3 + i * 1.7 + x) * 0.05 + w * 0.32 * (0.6 + 0.4 * Math.sin(K.t * 4 + i)), L = 36 + (i % 3) * 4, dx = Math.cos(a) * L, dy = Math.sin(a) * L * 0.72, ex = dx * 1.06 + w * 7, ey = dy + 19 + Math.abs(dx) * 0.18; const mxx = tx + dx * 0.55, myy = ty + dy * 0.9 - 9;
        g.beginPath(); for (let k = 1; k < 13; k++) { const f = k / 13, u = 1 - f, px = u * u * tx + 2 * u * f * mxx + f * f * (tx + ex), py = u * u * ty + 2 * u * f * myy + f * f * (ty + ey), q = 11 * Math.sin(Math.PI * (0.16 + f * 0.8)); const vx = 2 * u * (mxx - tx) + 2 * f * (tx + ex - mxx), vy = 2 * u * (myy - ty) + 2 * f * (ty + ey - myy), m = Math.hypot(vx, vy) || 1; g.moveTo(px, py); g.lineTo(px + (vx / m) * q * 0.62 - (vy / m) * q * 0.55, py + (vy / m) * q * 0.62 + (vx / m) * q * 0.55 + 2); g.moveTo(px, py); g.lineTo(px + (vx / m) * q * 0.62 + (vy / m) * q * 0.55, py + (vy / m) * q * 0.62 - (vx / m) * q * 0.55 + 2); }
        g.strokeStyle = K.c(back ? c1 : i % 2 ? c2 : c1, 0, 1, back ? 0.72 : 1); g.lineWidth = 1.7; g.stroke(); g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(mxx, myy, tx + ex, ty + ey); g.lineWidth = 1.3; g.strokeStyle = K.c(c2, 0, 1, 1.1); g.stroke(); }
      if (!dry) [[-3, 4], [3, 5], [0, 7]].forEach(([dx, dy]) => K.disc(tx + dx, ty + dy, 2.6, K.c("#A2562A"), 3.4));
    });
    K.deadTree = (x, y, s, seed, wind) => K.at(x, y, s, s, 0, g => { g.transform(1, 0, -(Math.sin(K.t + x) * 0.008 + (wind || 0) * 0.06), 1, 0, 0); K.spr("dead" + seed, -60, -108, 120, 112, () => { const r = rng(seed); (function br(px, py, a, L, w) { if (L < 5) return; const ex = px + Math.sin(a) * L, ey = py - Math.cos(a) * L; K.limb(px, py, w, ex, ey, w * 0.66, K.c("#6E5238", 0, 1, 0.8 + r() * 0.3)); const n = w > 4 ? 2 : 2; for (let i = 0; i < n; i++) br(ex, ey, a + (i ? 1 : -1) * (0.28 + r() * 0.42), L * (0.66 + r() * 0.16), w * 0.64); if (r() > 0.5) br(lerp(px, ex, 0.6), lerp(py, ey, 0.6), a + (r() > 0.5 ? 1 : -1) * 0.9, L * 0.45, w * 0.4); })(0, 2, 0.05, 32, 9); }); });
    K.bush = (x, y, s, seed, dry) => K.at(x, y, s, s, 0, () => K.spr("bush" + seed + (dry ? "d" : ""), -34, -40, 68, 52, g => { g.translate(0, 10); crown(g, seed, dry ? ["#7E6A3E", "#A38C50", "#C9B06C"] : ["#35683A", "#55934A", "#8EC05E"], 20, 18, 8); }));

    /* ---------- homes and things ---------- */
    /* Mud brick house w by h with its side wall; o: dome, awn (awning colour), col, seed, door, steps, open 0..1, lamp 0..1 */
    K.house = (x, y, w, h, o) => {
      const q = o || {}, c = q.col || "#D2AC80", sd = q.flip ? -1 : 1, d = w * 0.34, dep = q.dep || 0, key = "hs" + [w, h, q.seed || 1, c, sd, dep, q.dome ? 1 : 0, q.awn || "", q.noDoor ? 1 : 0].join("_");
      K.at(x, y, sd, 1, 0, g => {
        K.spr(key, -4, -h * 1.62 - 6, w + d + 10, h * 1.62 + 12, g2 => {
          const r = rng(q.seed || 1), lit = K.side * sd < 0;
          if (q.dome) { g2.fillStyle = K.lg(w * 0.2, 0, w * 0.95, 0, [[0, K.c(c, dep, 1, lit ? 1.18 : 0.72)], [1, K.c(c, dep, 1, lit ? 0.72 : 1.1)]]); g2.beginPath(); g2.ellipse(w * 0.56, -h, w * 0.34, h * 0.46, 0, Math.PI, TAU); g2.fill(); }
          const sideP = new Path2D(); sideP.moveTo(w, 0); sideP.lineTo(w + d, -h * 0.10); sideP.lineTo(w + d, -h * 0.98); sideP.lineTo(w, -h); sideP.closePath();
          g2.fillStyle = K.lg(0, -h, 0, 0, [[0, K.c(c, dep, 1, lit ? 0.68 : 1.1)], [1, K.c(c, dep, 1, lit ? 0.56 : 0.98)]]); g2.fill(sideP);
          g2.fillStyle = K.lg(0, -h, w * 0.3, 0, [[0, K.c(c, dep, 1, lit ? 1.16 : 0.8)], [0.7, K.c(c, dep, 1, lit ? 1.0 : 0.7)], [1, K.c(c, dep, 1, lit ? 0.86 : 0.62)]]); g2.fillRect(0, -h, w, h);
          g2.save(); g2.beginPath(); g2.rect(0, -h, w, h); g2.clip(); K.speck(0, -h, w, 0, Math.round(w * h / 26), q.seed || 1, K.c(c, dep, 0.5, 0.74), 3, 0.6); K.speck(0, -h, w, 0, Math.round(w * h / 34), (q.seed || 1) + 5, K.c(c, dep, 0.5, 1.28), 3, 0.6); for (let i = 0; i < 3; i++) { const bx = r() * w * 0.8, by = -h * (0.25 + r() * 0.6); for (let k = 0; k < 4; k++) K.rect(bx + (k % 2) * 3 + ((k >> 1) * 1.6), by + (k >> 1) * 2.6, 2.6, 2.1, K.c("#B07F55", dep, 0.6)); } g2.restore();
          K.rect(-1.6, -h - h * 0.09, w + 2.6, h * 0.11, K.c(c, dep, 1, lit ? 1.26 : 0.86)); g2.beginPath(); g2.moveTo(w + 1, -h - h * 0.09); g2.lineTo(w + d + 1.4, -h * 1.06); g2.lineTo(w + d + 1.4, -h * 0.95); g2.lineTo(w + 1, -h * 0.98); g2.closePath(); g2.fillStyle = K.c(c, dep, 1, lit ? 0.74 : 1.18); g2.fill();
          for (let i = 0; i < Math.max(3, w / 9); i++) { const bx = 2.5 + i * (w - 5) / Math.max(2, w / 9 - 1); K.disc(bx, -h * 0.86, h * 0.026, K.c("#5B3E28", dep)); K.rect(bx - h * 0.02, -h * 0.85, h * 0.05, h * 0.055, "rgba(30,20,20,0.18)"); }
          if (!q.noDoor) { const dw = w * 0.26, dx = w * 0.40, dh = h * 0.58; g2.beginPath(); g2.moveTo(dx - 1.4, 0); g2.lineTo(dx - 1.4, -dh * 0.7); g2.quadraticCurveTo(dx + dw / 2, -dh * 1.36, dx + dw + 1.4, -dh * 0.7); g2.lineTo(dx + dw + 1.4, 0); g2.closePath(); g2.fillStyle = K.c(c, dep, 1, 0.62); g2.fill(); g2.beginPath(); g2.moveTo(dx, 0); g2.lineTo(dx, -dh * 0.68); g2.quadraticCurveTo(dx + dw / 2, -dh * 1.25, dx + dw, -dh * 0.68); g2.lineTo(dx + dw, 0); g2.closePath(); g2.fillStyle = K.c("#2E1E16", dep); g2.fill(); }
          [[0.10, 0.66], [0.76, 0.66]].forEach(([fx, fy]) => { K.rect(w * fx - 1, -h * fy - 1, w * 0.13 + 2, h * 0.2 + 2, K.c("#8A6040", dep)); K.rect(w * fx, -h * fy, w * 0.13, h * 0.2, K.c("#2A1C18", dep)); });
          if (q.awn) { g2.beginPath(); g2.moveTo(w * 0.30, -h * 0.72); g2.lineTo(w * 0.76, -h * 0.72); g2.lineTo(w * 0.84, -h * 0.55); g2.lineTo(w * 0.22, -h * 0.55); g2.closePath(); g2.fillStyle = K.c(q.awn, dep); g2.fill(); for (let i = 0; i < 4; i++) { const a = w * (0.30 + i * 0.115), b = w * (0.22 + i * 0.155); g2.beginPath(); g2.moveTo(a, -h * 0.72); g2.lineTo(a + w * 0.05, -h * 0.72); g2.lineTo(b + w * 0.075, -h * 0.55); g2.lineTo(b, -h * 0.55); g2.closePath(); g2.fillStyle = K.c("#F3E6CC", dep, 0.75); g2.fill(); } }
        });
        const L = q.lamp || 0; if (L > 0.01) { const fl = L * (0.88 + 0.12 * wob(K.t * 5, x)); [[0.10, 0.66], [0.76, 0.66]].forEach(([fx, fy]) => { K.rect(w * fx, -h * fy, w * 0.13, h * 0.2, K.raw("#FFCF70", fl)); K.rect(w * (fx + 0.057), -h * fy, w * 0.014, h * 0.2, K.raw("#7A4A24", fl * 0.8)); K.glow(w * (fx + 0.065), -h * (fy - 0.1), h * 0.62, "#FFB04A", 0.42 * fl); }); if (q.door) { const dw = w * 0.26, dx = w * 0.40, dh = h * 0.58, k = q.door; g.save(); g.beginPath(); g.moveTo(dx, 0); g.lineTo(dx, -dh * 0.68); g.quadraticCurveTo(dx + dw / 2, -dh * 1.25, dx + dw, -dh * 0.68); g.lineTo(dx + dw, 0); g.closePath(); g.clip(); K.rect(dx, -dh * 1.1, dw * k, dh * 1.1, K.lg(0, -dh, 0, 0, [[0, K.raw("#FFE3A0", fl)], [1, K.raw("#FF9E3E", fl)]])); g.restore(); K.glow(dx + dw / 2, -dh * 0.4, h * 1.3, "#FFB04A", 0.55 * fl * k); } }
      });
    };
    K.pot = (x, y, s, c) => K.at(x, y, s, s, 0, () => { const q = c || "#B4683E"; K.fill("M-3.4 -11 C-8 -8 -7.4 -1.4 -3.6 0 L3.6 0 C7.4 -1.4 8 -8 3.4 -11 L3.4 -13.4 L-3.4 -13.4 Z", K.lg(K.side * 7, 0, -K.side * 7, 0, [[0, K.c(q, 0, 1, 1.28)], [0.6, K.c(q, 0, 1, 0.92)], [1, K.c(q, 0, 1, 0.6)]])); K.rect(-4.3, -14.6, 8.6, 1.9, K.c(q, 0, 1, 1.1)); K.line("M-6.2 -6.6 Q0 -4.8 6.2 -6.6", K.c("#F0D9A8", 0, 0.7), 0.8); });
    K.basket = (x, y, s, c, n) => K.at(x, y, s, s, 0, () => { const r = rng(n || 3); for (let i = 0; i < 14; i++) K.disc(-8 + r() * 16, -8 - r() * 3.6, 2.5, K.lg(0, -13, 0, -5, [[0, K.c(c, 0, 1, 1.25)], [1, K.c(c, 0, 1, 0.76)]])); K.fill("M-10.5 -8 L10.5 -8 L7.6 0 L-7.6 0 Z", K.lg(0, -8, 0, 0, [[0, K.c("#C79A5C")], [1, K.c("#8C6334")]])); K.line("M-10 -5.6 L10 -5.6 M-9 -2.8 L9 -2.8", K.c("#7A5228", 0, 0.7), 0.7); K.line("M-10.8 -8 L10.8 -8", K.c("#E0B878"), 1.6); });
    K.well = (x, y, s) => K.at(x, y, s, s, 0, () => { K.shadow(0, 0, 20, 0.2); K.spr("well", -20, -20, 40, 26, g => { K.disc(0, -13, 16, K.c("#6E675C"), 5); K.disc(0, -13, 12, K.c("#1E1A1C"), 3.4); g.beginPath(); g.moveTo(-16, -13); g.ellipse(0, -13, 16, 5, 0, Math.PI, 0, true); g.lineTo(15, 0); g.ellipse(0, 0, 15, 4.4, 0, 0, Math.PI); g.closePath(); g.fillStyle = K.lg(K.side * 16, 0, -K.side * 16, 0, [[0, K.c("#B9AE9A")], [1, K.c("#655C50")]]); g.fill(); for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const a = -14 + i * 5 + (j % 2) * 2.4; K.line(new Path2D("M" + a + " " + (-7 + j * 4.2) + " l3.6 0.6"), K.c("#4F473C", 0, 0.6), 0.7); } }); K.line("M-15 -10 L-13 -38 M15 -10 L13 -38 M-16 -36 L16 -36", K.c("#6B4A2C"), 2.4); });
    /* Plain standing stone (the statues and idols of the text). Never a face, never a shape of a person. */
    K.stone = (x, y, s, seed, moss) => K.at(x, y, s, s, 0, () => K.spr("idol" + seed, -19, -72, 38, 78, g => {
      const sh = ["M-9 -8 L-7.4 -60 Q0 -70 7.4 -60 L9 -8 Z", "M-10.5 -8 L-8.6 -54 L-5 -60 L5 -60 L8.6 -54 L10.5 -8 Z", "M-8 -8 C-11 -30 -10 -52 0 -67 C10 -52 11 -30 8 -8 Z", "M-10 -8 L-8 -48 Q-7 -57 0 -57 Q7 -57 8 -48 L10 -8 Z", "M-8.6 -8 L-6 -62 L6 -64 L8.6 -8 Z"][seed % 5], c = ["#A39C90", "#94907F", "#ABA08E", "#8E8E8E", "#9E948A"][seed % 5], pa = new Path2D(sh);
      K.fill("M-16 0 L-14 -8 L14 -8 L16 0 Q0 5 -16 0 Z", K.lg(K.side * 16, 0, -K.side * 16, 0, [[0, K.c(c, 0, 1, 1.02)], [1, K.c(c, 0, 1, 0.5)]])); K.fill("M-14 -8 L14 -8 L12 -10.5 L-12 -10.5 Z", K.c(c, 0, 1, 1.24));
      g.fillStyle = K.lg(K.side * 9, 0, -K.side * 9, 0, [[0, K.c(c, 0, 1, 1.24)], [0.5, K.c(c, 0, 1, 0.92)], [1, K.c(c, 0, 1, 0.52)]]); g.fill(pa); g.save(); g.clip(pa); K.speck(-10, -66, 9, -8, 46, seed + 3, K.c(c, 0, 0.32, 0.6), 1.6, 0.6, 1.2); K.speck(-10, -66, 9, -8, 30, seed + 9, K.c(c, 0, 0.32, 1.35), 1.6, 0.6, 1.2); K.line("M-9 -24 Q0 -21 9 -24 M-9 -26.5 Q0 -23.5 9 -26.5", K.c(c, 0, 0.75, 0.55), 0.9); if (moss) for (let i = 0; i < 9; i++) K.disc(-9 + i * 2.2, -9 - (i * 7 % 6), 2.4, K.c("#6E8A4C", 0, 0.7)); g.restore();
    }));
    K.fire = (x, y, s, a) => { const k = a === undefined ? 1 : a; if (k <= 0.01) return; const t = K.t, g = K.g; K.glow(x, y - 8 * s, 74 * s, "#FF8A2E", 0.42 * k * (0.86 + 0.14 * wob(t * 6, x))); K.at(x, y, s, s * k, 0, () => { [["#F0532A", 1, 0], ["#FF9A34", 0.72, 1.4], ["#FFE27A", 0.42, 2.6]].forEach(([c, q, p]) => { const h = 23 * q * (1 + 0.16 * wob(t * 7, p + x)), w = 7.4 * q, b = 3.6 * wob(t * 4.4, p + x); g.beginPath(); g.moveTo(-w, 0); g.bezierCurveTo(-w * 1.25, -h * 0.45, -w * 0.15 + b * 0.4, -h * 0.55, b, -h); g.bezierCurveTo(w * 0.42 + b * 0.5, -h * 0.62, w * 1.35, -h * 0.4, w, 0); g.quadraticCurveTo(0, 3.4 * q, -w, 0); g.fillStyle = K.raw(c, 0.92); g.fill(); }); }); };
    K.embers = (x, y, w, h, n, seed, c) => { const g = K.g, r = rng(seed || 4); g.beginPath(); for (let i = 0; i < n; i++) { const p = r(), v = 0.16 + r() * 0.22, f = (K.t * v + p) % 1, px = x + (r() - 0.5) * w + Math.sin(K.t * 2 + i) * 6 * f, py = y - f * h, q = (1 - f) * (0.7 + r() * 0.8); g.moveTo(px + q, py); g.arc(px, py, q, 0, TAU); } g.fillStyle = K.raw(c || "#FFB648", 0.9); g.fill(); };
    /* Specks that drift: dust in sunlight, petals, dry leaves, chips of wood */
    K.drift = (n, seed, box, vx, vy, sz, c, a, spin) => { if (a <= 0.01) return; const g = K.g, r = rng(seed), [x, y, w, h] = box; g.fillStyle = K.raw(c, a); g.beginPath(); for (let i = 0; i < n; i++) { const p = r(), q = r(), k = 0.6 + r() * 0.8, px = x + (((p * w + K.t * vx * k + Math.sin(K.t * 0.9 + i) * 5) % w) + w) % w, py = y + (((q * h + K.t * vy * k + Math.cos(K.t * 0.7 + i * 2) * 4) % h) + h) % h, s = sz * k; if (spin) { const an = K.t * 2 * k + i, cx = Math.cos(an) * s, sy = Math.sin(an) * s; g.moveTo(px - cx, py - sy); g.quadraticCurveTo(px + sy * 0.7, py - cx * 0.7, px + cx, py + sy); g.quadraticCurveTo(px - sy * 0.35, py + cx * 0.35, px - cx, py - sy); } else { g.moveTo(px + s, py); g.arc(px, py, s, 0, TAU); } } g.fill(); };
    /* One puff of chips or drops that flies out from a point: f 0..1 */
    K.burst = (x, y, n, seed, f, pw, c, sz, fall) => { if (f <= 0 || f >= 1) return; const g = K.g, r = rng(seed); g.fillStyle = K.raw(c, 1 - f * f); g.beginPath(); for (let i = 0; i < n; i++) { const a = -Math.PI * (0.08 + r() * 0.84), v = pw * (0.4 + r() * 0.8), px = x + Math.cos(a) * v * f, py = y + Math.sin(a) * v * f + (fall === undefined ? pw * 1.1 : fall) * f * f, s = sz * (0.6 + r() * 0.8); g.moveTo(px + s, py); g.arc(px, py, s, 0, TAU); } g.fill(); };

    /* Puff of dust that spreads and fades: f 0..1 */
    K.dust = (x, y, s, f, c, a) => { if (f <= 0 || f >= 1) return; for (let i = 0; i < 9; i++) { const d = (i / 8 - 0.5) * 2, q = 0.6 + 0.4 * Math.sin(i * 2.7); K.mist(x + d * 34 * s * ease(Math.min(1, f * 1.4)), y - (6 + 16 * q * f) * s * (1 - Math.abs(d) * 0.4), (7 + 15 * f) * s, (5 + 11 * f) * s, c || "#F0DDB8", (a || 0.6) * (1 - f) * Math.min(1, f * 8)); } };

    /* ---------- water, rain, storm ---------- */
    const wy = (x, L, t) => { const a = (x * L.k + t * L.v + L.p), b = x * L.k * 2.3 - t * L.v * 0.7 + L.p * 2; const s = Math.pow((Math.sin(a) + 1) / 2, 1.7); return L.y - L.a * (s * 1.6 - 0.6) - L.a * 0.16 * Math.sin(b) - L.a * 0.05 * Math.sin(x * 0.4 + t * 3); };
    K.waveY = wy;
    /* One layer of sea: L = {y, a height, k length, v speed, p shift, c colour, c2 deep, foam 0..1, lum light through the crest} */
    K.wave = (L, x0, x1) => {
      const g = K.g, t = K.t, a = x0 === undefined ? K.view[0] - 10 : x0, b = x1 === undefined ? K.view[2] + 10 : x1, st = 5, pts = [];
      for (let x = a; x <= b + st; x += st) pts.push([x, wy(x, L, t)]);
      g.beginPath(); g.moveTo(a, 700); for (const p of pts) g.lineTo(p[0], p[1]); g.lineTo(b + st, 700); g.closePath();
      g.fillStyle = K.lg(0, L.y - L.a * 1.2, 0, L.y + Math.max(46, L.a * 3.4), [[0, K.c(mix(hx(L.c), [150, 214, 208], 0.34), 0, 1, L.lum || 1.4)], [0.16, K.c(L.c, 0, 1, 1.1)], [0.4, K.c(mix(hx(L.c), hx(L.c2), 0.5))], [1, K.c(L.c2)]]); g.fill();
      if (L.foam > 0.02) {
        const up = [], dn = [];
        for (const [x, y] of pts) { const h = cl((L.y - y) / (L.a * 1.05 + 0.01)), q = L.foam * (0.5 + L.a * 0.2) * (0.12 + 1.5 * Math.pow(h, 2.2)) * (0.85 + 0.24 * Math.sin(x * 0.19 + L.p * 3 + t * 1.2) + 0.16 * Math.sin(x * 0.31 - t * 0.9)); up.push([x, y - 0.4]); dn.push([x, y + q]); } const soft = (P, g2) => { for (let i = 1; i < P.length - 1; i++) g2.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); };
        g.beginPath(); up.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); dn.reverse(); g.lineTo(dn[0][0], dn[0][1]); soft(dn, g); g.closePath(); g.fillStyle = K.c("#F4FAFC", 0, 0.94, 1.6); g.fill();
        g.beginPath(); for (let i = 2; i < pts.length - 2; i += 3) { const [x, y] = pts[i], h = cl((L.y - y) / (L.a + 0.01)); if (h < 0.05) continue; const o = 3 + L.a * 0.34 * h + (i % 4) * 1.5; g.moveTo(x - 7, y + o + 2); g.quadraticCurveTo(x, y + o - 1, x + 7, y + o + 2.4); } g.strokeStyle = K.c("#DCEFF4", 0, 0.32 * L.foam, 1.1); g.lineWidth = 0.7 + L.a * 0.03; g.lineCap = "round"; g.stroke();
      }
    };
    /* Splash of spray where a wave breaks, s 0..1 over its life */
    K.spray = (x, y, w, f, seed) => { K.burst(x, y, 26, seed, f, w, "#EAF5F8", Math.max(0.6, w * 0.022), w * 1.3); };
    K.rain = (a, wind, k) => { if (a <= 0.01) return; const g = K.g, w = wind === undefined ? 0.3 : wind, V = K.view; g.lineCap = "round"; [[70, 0.55, 8, 0.6, 330], [50, 0.8, 13, 0.9, 470], [22, 1, 22, 1.4, 640]].forEach(([n, o, l, lw, v], j) => { const r = rng(j + 41), hh = V[3] - V[1] + 60, ww = V[2] - V[0] + 160, m = Math.round(n * Math.min(1.5, hh / 330) * (k || 1)); g.beginPath(); for (let i = 0; i < m; i++) { const q = r() * hh, p = r() * ww, vv = v * (0.85 + r() * 0.3), y = (q + K.t * vv) % hh, x = (((p - y * w - (Math.floor((q + K.t * vv) / hh) * 97)) % ww) + ww) % ww; g.moveTo(V[0] - 60 + x, V[1] - 30 + y); g.lineTo(V[0] - 60 + x - l * w, V[1] - 30 + y + l); } g.strokeStyle = K.raw("#DCE8F2", a * o * 0.62); g.lineWidth = lw; g.stroke(); }); };
    K.rings = (n, seed, box, a, c) => { if (a <= 0.01) return; const g = K.g, r = rng(seed), [x, y, w, h] = box; for (let j = 0; j < 3; j++) { g.beginPath(); for (let i = j; i < n; i += 3) { const p = r(), v = 1.1 + r() * 0.8, f = (K.t * v + p) % 1, k = Math.floor(K.t * v + p), px = x + ((Math.sin(k * 12.9 + i * 78.2) * 43758.5) % 1 + 1) % 1 * w, py = y + ((Math.sin(k * 39.3 + i * 11.1) * 24634.6) % 1 + 1) % 1 * h; const q = 0.6 + f * 4.6; if ((f * 3 | 0) !== j) continue; g.moveTo(px + q, py); g.ellipse(px, py, q, q * 0.3, 0, 0, TAU); } g.strokeStyle = K.raw(c || "#E4F0F6", a * (0.75 - j * 0.25)); g.lineWidth = 0.6; g.stroke(); } };
    /* Lightning: bolt from (x, y0) to y1 that shows for a moment at each time */
    K.bolt = (times, list) => { let fl = 0; const g = K.g; times.forEach((s, i) => { const d = K.t - s; if (d < 0 || d > 0.62) return; const o = d < 0.12 ? ease(d / 0.12) : 1 - ease((d - 0.12) / 0.5); /* one soft flash, never a flicker */ fl = Math.max(fl, o); const L = list[i % list.length], r = rng(i + L[0]); const go = (x, y, y1, w, dx) => { const p = [[x, y]]; while (y < y1) { y += 5 + r() * 10; x += (r() - 0.5) * 17 + dx; p.push([x, y]); if (w > 1.4 && r() > 0.72) go(x, y, Math.min(y1, y + 26 + r() * 40), w * 0.5, (r() > 0.5 ? 1 : -1) * 6); } g.lineJoin = "round"; g.lineCap = "round"; [[w * 5, 0.14, "#9EC2FF"], [w * 2, 0.34, "#C8DEFF"], [w * 0.72, 1, "#FFFFFF"]].forEach(([lw, al, c]) => { g.beginPath(); p.forEach((q, k) => k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.strokeStyle = K.raw(c, al * o); g.lineWidth = lw; g.stroke(); }); }; go(L[0], L[1], L[2], 2, L[3] || 0); }); return fl; };
    K.flash = a => { if (a > 0.01) { const V = K.view; K.blend("screen", () => K.rect(V[0] - 5, V[1] - 5, V[2] - V[0] + 10, V[3] - V[1] + 10, K.raw("#A8C4EA", a))); } };
    /* Light on calm water below the sun or moon */
    K.glint = (x, y0, y1, w, c, a) => { if (a <= 0.01) return; const g = K.g; K.blend("screen", () => { g.fillStyle = K.raw(c, a); g.beginPath(); for (let y = y0, i = 0; y < y1; i++) { const f = (y - y0) / (y1 - y0), ww = w * (0.25 + f * 0.9), k = 0.35 + 0.65 * Math.abs(Math.sin(K.t * 1.4 + i * 1.9)), xx = x + Math.sin(K.t * 0.9 + i * 2.3) * ww * 0.35, h = 0.5 + f * 1.8; g.moveTo(xx + ww * k * 0.5, y); g.ellipse(xx, y, ww * k * 0.5, h, 0, 0, TAU); y += 2 + f * 5; } g.fill(); }); };
    /* Water rising out of the ground */
    K.spring = (x, y, s, k) => { if (k <= 0.02) return; const g = K.g, t = K.t; K.disc(x, y + 1, 24 * k * s, K.c("#8FC4DC", 0, 0.7), 5.4 * k * s); K.disc(x, y + 1, 15 * k * s, K.c("#E8F6FA", 0, 0.8), 3.2 * k * s); K.at(x, y, s, s, 0, () => { g.lineCap = "round"; for (let j = 0; j < 2; j++) for (let i = -4; i <= 4; i++) { const h = (46 - Math.abs(i) * 5.4) * k * (0.86 + 0.16 * wob(t * 5 + j * 2, i * 1.7 + x)), dx = i * (3.2 + j) * k; g.beginPath(); g.moveTo(i * 0.7, 1); g.bezierCurveTo(i * 0.9, -h * 0.7, dx * 0.7, -h * 1.12, dx * 1.5, -h * 0.98); g.bezierCurveTo(dx * 2.2, -h * 0.86, dx * 2.5, -h * 0.5, dx * 2.7, -h * 0.22); g.strokeStyle = K.c(j ? "#F6FCFD" : "#8CC3DC", 0, j ? 0.75 : 0.9, j ? 1.5 : 1.15); g.lineWidth = j ? 1.5 : 4.6 - Math.abs(i) * 0.5; g.stroke(); } }); K.mist(x, y - 40 * s * k, 26 * s * k, 16 * s * k, "#E8F5F9", 0.32); for (let i = 0; i < 3; i++) K.burst(x, y - 40 * s * k, 9, i + 3, (t * 1.1 + i / 3 + x * 0.01) % 1, 34 * s, "#E8F5F9", 0.9 * s, 60 * s); };

    /* ---------- people: simple shapes, no face ---------- */
    K.man = (x, y, s, o) => {
      const q = o || {}, g = K.g, dir = q.dir || 1, dep = q.dep || 0, t = K.t, kid = q.child, rb = q.robe || "#8A6E52", cloth = q.cloth || "#EBDDC2", skin = q.skin || "#C08F68", tr = q.trim || null, w = q.wind || 0;
      const lit = K.side * dir, sh = (c, l) => K.c(c, dep, 1, l);
      const side3 = (c, a, b) => K.lg(lit * 7, 0, -lit * 7, 0, [[0, sh(c, 1.2 * (a || 1))], [0.5, sh(c, 0.96 * (a || 1))], [1, sh(c, 0.62 * (b || 1))]]);
      g.save(); g.translate(x, y); if (!q.noShadow) K.disc(0, 0.6, 9.5 * s, "rgba(18,16,30," + (0.2 * (1 - dep)) + ")", 2.1 * s); g.scale(s * dir, s); if (q.tilt) g.rotate(q.tilt * R);
      const wk = q.walk, p = wk === undefined ? 0 : wk / 25 * TAU, W = wk === undefined ? 0 : (q.gait === undefined ? 1 : q.gait), bob = W * Math.abs(Math.cos(p)) * 0.9; let hx0 = 0, hy0 = -17.5;
      if (q.kneel) {
        K.fill("M-9 0 C-11 -5 -9 -10 -4 -11.5 C2 -12 6 -9 8.5 -3 L9 0 Z", side3(rb)); K.disc(-9, -0.8, 2.6, sh("#5A4030"), 1.4); hx0 = -3; hy0 = -9.5;
      } else if (q.sit) {
        K.fill("M-11 0 C-12 -4 -8 -8.5 -4 -10 L5 -10 C9 -8 12 -4 11.5 0 Q0 2 -11 0 Z", side3(rb)); K.line("M-7 -1.6 Q0 -4.6 8 -1.8", sh(rb, 0.56), 0.9); hx0 = 0; hy0 = -8.5;
      } else {
        const f1 = 6 * Math.sin(p) * W, f2 = -f1, l1 = 2.4 * Math.max(0, Math.cos(p)) * W, l2 = 2.4 * Math.max(0, -Math.cos(p)) * W, leg = q.short ? "#A08A6C" : rb;
        const foot = (fx, l, k) => { if (q.short) K.limb(fx * 0.25, -15, 4.6, fx, -2 - l, 3, sh(leg, k)); else K.limb(fx * 0.4, -9, 3.4, fx, -2 - l, 2.6, sh(skin, k * 0.9)); K.disc(fx + 1.2, -1 - l, 2.7, sh("#5A4030", k), 1.25); };
        foot(f2 - 1.1 * (1 - W), l2, 0.62); foot(f1 + 1.1 * (1 - W), l1, 0.95);
        const hem = q.short ? -11.5 : -3.4, a = Math.min(f1, f2) * 0.62, b = Math.max(f1, f2) * 0.62, ww = w * 3.4 * (0.7 + 0.3 * Math.sin(t * 5 + x));
        g.beginPath(); g.moveTo(-4.6, -19.5 - bob); g.bezierCurveTo(-6.4, -14, -6.6 + a * 0.5 - ww * 0.4, -9, -6.4 + a - ww, hem); g.quadraticCurveTo(-ww * 0.5, hem + 1.8 + Math.sin(p * 2) * 0.4 * W, 6.2 + b - ww * 0.5, hem); g.bezierCurveTo(6.2 + b * 0.5, -9, 5.8, -14, 4.6, -19.5 - bob); g.closePath(); g.fillStyle = side3(rb); g.fill();
        g.beginPath(); g.moveTo(-1.6, -17 - bob); g.quadraticCurveTo(-2.4 + a * 0.3, -10, -2.4 + a * 0.6 - ww * 0.8, hem + 0.8); g.moveTo(2, -17 - bob); g.quadraticCurveTo(2.6 + b * 0.3, -10, 2.8 + b * 0.6 - ww * 0.6, hem + 0.8); g.strokeStyle = sh(rb, 0.6); g.globalAlpha *= 0.6; g.lineWidth = 0.8; g.stroke(); g.globalAlpha /= 0.6;
        if (tr) { g.beginPath(); g.moveTo(-6.3 + a - ww, hem - 0.8); g.quadraticCurveTo(-ww * 0.5, hem + 1, 6.1 + b - ww * 0.5, hem - 0.8); g.strokeStyle = sh(tr); g.lineWidth = 1.5; g.stroke(); }
        hy0 -= bob;
      }
      /* upper body turns at the waist */
      g.translate(hx0, hy0); g.rotate(((q.bend || 0) + (q.lean || 0)) * R);
      const def = W ? [[-24 * Math.sin(p) * W, 14], [24 * Math.sin(p) * W, 14]] : [[-6, 12], [7, 12]], A1 = q.arm1 || def[0], A2 = q.arm2 || def[1];
      const arm = (sx, A, k) => { const a = A[0] * R, b = (A[0] + A[1]) * R, ex = sx + Math.sin(a) * 7.4, ey = -12 + Math.cos(a) * 7.4, hx1 = ex + Math.sin(b) * 6.8, hy1 = ey + Math.cos(b) * 6.8, slv = q.short ? 0.25 : 0.82; if (q.short) K.limb(ex, ey, 2.8, hx1, hy1, 2.2, sh(skin, k)); K.limb(sx, -12, 4.8, ex, ey, 4.2, sh(rb, k)); K.limb(ex, ey, 4.2, lerp(ex, hx1, slv), lerp(ey, hy1, slv), q.short ? 3.4 : 4.8, sh(rb, k * 1.02)); if (tr && !q.short) K.limb(lerp(ex, hx1, slv - 0.14), lerp(ey, hy1, slv - 0.14), 5, lerp(ex, hx1, slv + 0.04), lerp(ey, hy1, slv + 0.04), 5, sh(tr, k)); K.disc(lerp(ex, hx1, 1.14), lerp(ey, hy1, 1.14), 1.9, sh(skin, k * 1.04)); return [hx1, hy1]; };
      if (q.cape) { const ww = 5 + w * 13 + W * 3, z = Math.sin(t * 4 + x) * (1 + w * 2); g.beginPath(); g.moveTo(-1, -14.6); g.bezierCurveTo(-7, -10, -7 - ww * 0.4, 2 + z, -6 - ww, 13 + z); g.quadraticCurveTo(-2, 15.6 - z * 0.4, 1, 12); g.lineTo(2, -14); g.closePath(); g.fillStyle = sh(q.cape, 0.82); g.fill(); }
      const h2 = arm(2.6, A2, 0.66); if (q.hold2) { g.save(); g.translate(h2[0], h2[1]); q.hold2(g); g.restore(); }
      K.fill("M-4.9 2.4 C-5.6 -4 -5.6 -10 -4.4 -13.4 Q0 -16 4.2 -13.4 C5.4 -10 5.2 -4 4.7 2.4 Q0 4 -4.9 2.4 Z", side3(rb)); K.line("M0.6 -13.6 Q1.4 -7 0.8 0", sh(rb, 0.66), 0.7);
      if (tr) K.line("M-0.6 -14 Q1 -7 0.4 1", sh(tr), 1.5);
      const sa = q.sash || (tr ? tr : "#5B4632"); K.line("M-4.9 0.8 Q0 2.6 4.8 0.8", sh(sa), 2);
      /* head */
      g.save(); g.translate(0.3, -14.4); g.rotate((q.nod || 0) * R); g.translate(q.shake || 0, 0); const hs = kid ? 1.32 : 1; g.scale(hs, hs); const kind = q.head || "turban";
      K.rect(-1.4, -3, 2.8, 4, sh(skin, 0.74)); K.disc(0, 0.6, 2.8, sh(rb, 0.8), 1.2);
      if (kind === "ghutra" || kind === "hood" || kind === "scarf") K.fill("M-5 -7 C-6.6 -2 -6.4 2.4 -5 5 L4 4.4 C2.4 0 3.4 -4 3.6 -8 Z", sh(cloth, 0.72));
      K.disc(0.5, -6.4, 4.1, K.rg(0.5 + lit * 1.8, -8, 6.4, [[0, sh(skin, 1.18)], [0.6, sh(skin, 1)], [1, sh(skin, 0.7)]]), 4.7);
      const cg = K.lg(lit * 5, -12, -lit * 5, -4, [[0, sh(cloth, 1.12)], [0.6, sh(cloth, 0.94)], [1, sh(cloth, 0.64)]]);
      if (kind === "turban") { K.fill("M-4.6 -7.4 C-6.4 -12.4 -2 -15 1 -14.6 C5 -14.6 7 -11 5.2 -7.8 Q0.4 -10.2 -4.6 -7.4 Z", cg); K.line("M-4.4 -8.6 Q0 -12.8 5.4 -10.4 M-3.6 -11.2 Q1 -14.6 4.8 -12.6", sh(cloth, 0.66), 0.7); K.fill("M-4.4 -8 C-6.6 -4 -6.4 0 -5.2 2.4 L-3 1.6 C-3.8 -2 -3.6 -5 -3.2 -8 Z", sh(cloth, 0.8)); if (q.gem) K.disc(3.4, -11.2, 1.1, sh(q.gem)); }
      else if (kind === "ghutra") { K.fill("M-5 -4 C-6.6 -10 -2.6 -12.8 0.8 -12.4 C4.6 -12.2 5.8 -9.4 4.6 -6.6 C2.6 -8.6 0.2 -8.6 -1.4 -7 C-2.6 -4 -2.4 0 -3 4.6 L-6 5 C-6.6 1 -5.6 -2 -5 -4 Z", cg); K.line("M-5.2 -8.4 Q0 -11 5.2 -8.4", sh(q.band || "#3E2E24"), 1.4); }
      else if (kind === "scarf" || kind === "hood") K.fill("M-5 5.4 C-7.4 -2 -6.6 -12.6 0.6 -12.8 C6.4 -12.6 6.6 -6 5.4 -3 C5.4 -8.6 3.4 -10 1.2 -10 C-2 -9.8 -3 -5.4 -1.6 -2.4 C-0.4 0 2 0 3.6 -1.4 L5.4 5 Q0 7 -5 5.4 Z", cg);
      else if (kind === "cap") { K.fill("M-3.8 -7.6 C-4 -12 5 -12 4.8 -7.6 Q0.4 -9.4 -3.8 -7.6 Z", cg); }
      else if (kind === "hair") K.fill("M-3.8 -4 C-5.6 -11 -1 -12.4 1 -12 C5.2 -11.8 5.4 -8 4.6 -6.8 C3 -9 0 -9.2 -1.6 -8 C-2.4 -6.4 -2.4 -5 -2.6 -3.4 Z", sh("#3A2A20"));
      g.restore();
      const h1 = arm(-2.2, A1, 0.98); if (q.hold1) { g.save(); g.translate(h1[0], h1[1]); q.hold1(g); g.restore(); }
      g.restore();
    };
    /* Person seen from behind; bow 0 upright to 1 bowed to the ground */
    K.behind = (x, y, s, o) => { const q = o || {}, b = q.bow || 0, dep = q.dep || 0, rb = q.robe || "#7C6A5A", cl2 = q.cloth || "#D9CBB2", rim = q.rim, g = K.g; K.at(x, y, s, s, 0, () => {
      K.disc(0, 0.6, 12, "rgba(18,16,30,0.22)", 2.6); const H = q.stand ? 32 : 22, sy = -lerp(H, 9.5, b), wd = lerp(6.2, 9, b), base = q.stand ? 6.4 : 9.6, hy = sy - lerp(4.8, -2.2, b); const sh = (c, l) => K.c(c, dep, 1, l);
      if (b > 0.45) K.disc(0, hy, 4.8, sh(cl2, 0.8), 3.8);
      g.beginPath(); g.moveTo(-base, 0); g.bezierCurveTo(-base - 1, sy * 0.4, -wd - 1.6, sy * 0.86, -wd * 0.62, sy); g.quadraticCurveTo(0, sy - 2.4, wd * 0.62, sy); g.bezierCurveTo(wd + 1.6, sy * 0.86, base + 1, sy * 0.4, base, 0); g.quadraticCurveTo(0, 2.4, -base, 0); g.closePath(); g.fillStyle = K.lg(0, sy, 0, 1, [[0, sh(rb, 1.12)], [1, sh(rb, 0.6)]]); g.fill(); if (rim) { g.strokeStyle = K.raw(rim, 0.55); g.lineWidth = 0.9; g.stroke(); }
      g.beginPath(); g.moveTo(0, sy + 3); g.lineTo(0, 0); g.moveTo(-3.4, sy * 0.5); g.lineTo(-4.6, 0); g.moveTo(3.4, sy * 0.5); g.lineTo(4.6, 0); g.strokeStyle = sh(rb, 0.52); g.lineWidth = 0.7; g.globalAlpha *= 0.6; g.stroke(); g.globalAlpha /= 0.6;
      if (b <= 0.45) { if (q.stand) { [-1, 1].forEach(k => K.limb(k * 5.4, sy + 3, 4.4, k * (6.6 + (q.up || 0) * 3), sy + 15 - (q.up || 0) * 22, 3.6, sh(rb, 0.86))); } K.rect(-1.6, hy + 2, 3.2, 4, sh("#A87B58", 0.7)); K.disc(0, hy + 1, 4, sh("#B4845E", 0.82), 4.2); const tg = K.rg(K.side * 2, hy - 3, 8, [[0, sh(cl2, 1.14)], [1, sh(cl2, 0.66)]]); K.disc(0, hy - 1.8, 5.2, tg, 4); K.line(new Path2D("M-5 " + (hy - 1.6) + " Q0 " + (hy - 5.4) + " 5 " + (hy - 2.8) + " M-4.6 " + (hy - 0.2) + " Q0 " + (hy - 3) + " 5 " + (hy - 1)), sh(cl2, 0.6), 0.7); K.fill(new Path2D("M-0.6 " + (hy - 0.4) + " L2.4 " + (hy - 0.6) + " L3.4 " + (hy + 6) + " L0.8 " + (hy + 6.6) + " Z"), sh(cl2, 0.84)); if (rim) { g.beginPath(); g.ellipse(0, hy - 1.8, 5.3, 4.1, 0, Math.PI * 1.05, TAU * 0.98); g.strokeStyle = K.raw(rim, 0.6); g.lineWidth = 0.9; g.stroke(); } }
    }); };

    /* ---------- animals: simple shapes, no face ---------- */
    const GAIT = [0, 0.5, 0.25, 0.75];
    function legs(B, far, p, W, dep) { B.legs.forEach((L, i) => { if ((i % 2 === 1) !== far) return; const f = p + GAIT[i] * TAU, a = (B.amp || 20) * Math.sin(f) * W * R, kn = (B.knee || 34) * Math.max(0, Math.cos(f)) * W * R, [x, y, l1, l2, w1, w2] = L, kx = x + Math.sin(a) * l1, ky = y + Math.cos(a) * l1, sg = i < 2 ? 0.72 : 1, fx = kx + Math.sin(a - kn * sg) * l2, fy = Math.min(-0.8, ky + Math.cos(a - kn * sg) * l2), c = B.legc || B.c, k = far ? 0.6 : 0.92; K.limb(kx, ky, w2 * 1.08, fx, fy, w2 * 0.86, K.c(B.sock || c, dep, 1, k)); K.limb(x, y, w1, kx, ky, w2 * 1.12, K.c(c, dep, 1, k)); K.limb(fx - w2 * 0.1, fy, w2 * 0.95, fx + w2 * 0.42, fy + 0.2, w2 * 0.8, K.c(B.hoof || "#4A3B30", dep, 1, k)); }); }
    const body = (d, c, y0, y1, dep, belly) => K.fill(d, K.lg(0, y0, 0, y1, [[0, K.c(c, dep, 1, 1.2)], [0.5, K.c(c, dep, 1, 0.98)], [1, K.c(belly || c, dep, 1, belly ? 0.92 : 0.66)]]));
    const tail = (x, y, l, w, c, tip, t, dep) => { const a = Math.sin(t * 2.6 + x) * 0.24; K.at(x, y, 1, 1, a, g => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-l * 0.5, l * 0.25, -l * 0.42, l); g.strokeStyle = K.c(c, dep, 1, 0.8); g.lineWidth = w; g.lineCap = "round"; g.stroke(); if (tip) K.disc(-l * 0.42, l, w * 1.3, K.c(tip, dep), w * 2.1); }); };
    const clipIn = (d, fn) => { const g = K.g; g.save(); g.clip(P(d)); fn(g); g.restore(); };
    const BEAST = {
      elephant: { st: 74, c: "#8D97A3", hoof: "#808A96", amp: 15, knee: 26, legs: [[-29, -32, 16, 16, 15, 11], [-20, -32, 16, 16, 14, 10.5], [20, -33, 17, 16, 14, 10.5], [12, -33, 17, 16, 13, 10]], draw(t, n, m, dep) { const b = "M-42 -40 C-46 -64 -22 -72 0 -69 C20 -69 36 -64 38 -46 C38 -32 30 -25 16 -23 C0 -19 -18 -20 -30 -23 C-40 -27 -41 -34 -42 -40 Z"; body(b, this.c, -72, -20, dep); clipIn(b, () => { K.line("M-26 -30 Q-10 -26 6 -30 M-34 -48 Q-30 -40 -32 -32 M18 -36 Q24 -44 22 -54", K.c(this.c, dep, 0.5, 0.62), 1.2); }); return g => { g.translate(34, -54); g.rotate(n * 0.5); const s = [[13, 4], [21, 14 + Math.sin(t * 1.2) * 2], [23 + Math.sin(t * 1.2) * 3, 28], [20 + Math.sin(t * 1.2 - 0.6) * 6, 40], [25 + Math.sin(t * 1.2 - 1) * 8, 47]], wd = [12, 9.4, 7.2, 5.6, 4.6];  for (let i = 0; i < 4; i++) K.limb(s[i][0], s[i][1], wd[i], s[i + 1][0], s[i + 1][1], wd[i + 1], K.c(this.c, dep, 1, 0.98 - i * 0.05)); body("M-8 -10 C-2 -21 14 -20 19 -7 C22 2 18 11 10 13 C0 15 -10 10 -10 0 Z", this.c, -20, 14, dep); K.fill(m ? "M8 6 C12 14 18 20 28 21 C20 25 9 20 4 9 Z" : "M8 7 C11 12 14 15 20 16 C14 19 8 16 4 10 Z", K.c("#F4ECD8", dep)); const e = 1 + Math.sin(t * 1.7) * 0.12; K.at(-1, -8, e, 1, 0.05, () => { K.fill("M2 -4 C-12 -12 -22 0 -18 14 C-15 25 -5 24 0 13 C4 6 5 0 2 -4 Z", K.lg(-18, 0, 4, 0, [[0, K.c("#7D8794", dep)], [1, K.c("#99A3AE", dep)]])); K.fill("M0 1 C-9 -4 -15 3 -12.6 12 C-10.6 19 -4.6 18 -1.6 10 Z", K.c("#C2A3A0", dep, 0.55)); }); }; }, tail: [-41, -48, 24, 2.2, "#4A4A50"] },
      giraffe: { st: 92, c: "#EDC36A", hoof: "#5B4028", sock: "#F2DDB0", amp: 17, legs: [[-15, -54, 27, 27, 8, 4.8], [-10, -54, 27, 27, 7.4, 4.6], [14, -56, 28, 27, 7.4, 4.6], [9, -56, 28, 27, 7, 4.4]], draw(t, n, m, dep) { const b = "M-21 -58 C-24 -70 -8 -76 6 -76 C20 -80 24 -68 20 -57 C14 -49 -10 -47 -18 -50 C-21 -52 -20 -55 -21 -58 Z", sp = "#B06A2C"; body(b, this.c, -78, -48, dep, "#F6E4BE"); clipIn(b, () => { [[-17, -66, 4], [-9, -70, 4.4], [0, -72, 4.4], [9, -72, 4], [16, -68, 3.6], [-13, -58, 4], [-4, -62, 4.6], [5, -62, 4.6], [13, -60, 3.8], [0, -54, 3], [-8, -53, 2.6]].forEach(([x, y, r], i) => K.disc(x, y, r, K.c(sp, dep), r * 0.78, i)); }); return g => { g.translate(13, -66); g.rotate(n * 0.7); const nk = "M-7 6 C0 -10 8 -28 15 -44 L25 -40 C20 -22 13 -8 9 8 Z"; K.fill(nk, K.c(this.c, dep, 1, 1.06)); clipIn(nk, () => [[-1, 2, 3.4], [5, -2, 3], [3, -9, 3], [9, -9, 2.8], [8, -17, 2.9], [13, -18, 2.4], [12, -25, 2.6], [16, -27, 2.2], [16, -34, 2.3], [20, -37, 2], [18, -42, 2]].forEach(([x, y, r], i) => K.disc(x, y, r, K.c(sp, dep), r * 0.8, i))); K.line("M-5 0 C1 -14 9 -30 15 -45", K.c("#8A4E22", dep), 2.4); g.translate(20, -45); K.line("M-1 -5 L-3 -14 M4 -6 L4 -14", K.c("#8A4E22", dep), 2); K.disc(-3, -14.6, m ? 2 : 1.4, K.c("#4A2E18", dep)); K.disc(4, -14.6, m ? 2 : 1.4, K.c("#4A2E18", dep)); K.fill("M-6 -4 Q-14 -6 -15 -2 Q-10 1 -5 0 Z", K.c(this.c, dep, 1, 0.86)); K.fill("M-6 -3 C-5 -9 4 -9 9 -4 C15 0 19 3 18 6 C16 9 10 7 5 5 C0 5 -6 3 -6 -3 Z", K.lg(0, -8, 0, 8, [[0, K.c(this.c, dep, 1, 1.12)], [1, K.c("#F0DCB2", dep, 1, 0.9)]])); }; }, tail: [-20, -62, 22, 1.7, "#4A2E18"] },
      camel: { st: 70, c: "#D3A565", hoof: "#7A5A36", amp: 19, legs: [[-18, -38, 19, 19, 9, 5], [-13, -38, 19, 19, 8, 4.8], [17, -39, 19, 19, 8, 4.8], [12, -39, 19, 19, 7.6, 4.6]], draw(t, n, m, dep) { const b = "M-24 -42 C-27 -52 -18 -57 -11 -58 C-9 -70 4 -74 9 -60 C18 -58 24 -52 23 -42 C22 -34 10 -30 -2 -31 C-14 -31 -22 -34 -24 -42 Z"; body(b, this.c, -72, -30, dep); clipIn(b, () => { K.speck(-22, -70, 20, -34, 30, 6, K.c(this.c, dep, 0.5, 0.72), 3, 0.8, 1.4); K.disc(0, -66, 9, K.c("#9A6E3A", dep, 0.55), 5); }); return g => { g.translate(20, -46); g.rotate(n * 0.6); K.fill("M-7 6 C2 14 14 10 18 -4 C20 -12 20 -18 23 -23 L15 -27 C10 -20 9 -12 6 -6 C2 -1 -3 -4 -8 -8 Z", K.lg(0, -26, 0, 14, [[0, K.c(this.c, dep, 1, 1.12)], [0.6, K.c(this.c, dep, 1, 1.0)], [1, K.c(this.c, dep, 1, 0.84)]])); K.fill("M13 -23 C12 -31 20 -33 26 -29 C32 -27 37 -24 35 -20 C32 -17 26 -19 22 -20 C18 -18 13 -18 13 -23 Z", K.lg(0, -32, 0, -18, [[0, K.c(this.c, dep, 1, 1.18)], [1, K.c(this.c, dep, 1, 0.84)]])); K.disc(16, -31, 1.7, K.c("#9A6E3A", dep), 2.8, -0.3); }; }, tail: [-24, -46, 18, 1.7, "#7A5226"] },
      lion: { st: 52, c: "#DDA64C", hoof: "#C88F3C", amp: 22, legs: [[-17, -20, 11, 10, 8.4, 5.2], [-12, -20, 11, 10, 7.6, 5], [15, -20, 11, 10, 7.6, 5.2], [10, -20, 11, 10, 7, 5]], draw(t, n, m, dep) { body("M-22 -25 C-24 -33 -14 -36 -4 -34 C6 -36 18 -36 20 -27 C21 -19 12 -15 2 -16 C-8 -14 -20 -16 -22 -25 Z", this.c, -36, -14, dep, "#EFCB8C"); return g => { g.translate(20, -31); g.rotate(n * 0.6); if (m) { const mc = ["#8A4B1E", "#A8622A", "#C67F38"]; mc.forEach((c, j) => { const r = 14 - j * 2.7; g.fillStyle = K.c(c, dep); g.beginPath(); for (let i = 0; i < 13; i++) { const a = i * TAU / 13 + j * 0.24, rr = r * (1 + 0.05 * Math.sin(t * 1.6 + i)); g.moveTo(1, 0); g.arc(1 + Math.cos(a) * rr * 0.72, Math.sin(a) * rr * 0.74, r * 0.34, 0, TAU); } g.fill(); }); } K.disc(-1, -7.4, 2.4, K.c(this.c, dep, 1, 0.86)); K.disc(8, -7.6, 2.4, K.c(this.c, dep, 1, 0.96)); K.disc(4, 0, 7, K.rg(4 + K.side * 2, -3, 10, [[0, K.c(this.c, dep, 1, 1.16)], [1, K.c(this.c, dep, 1, 0.82)]]), 6.8); K.disc(8.4, 2.4, 4, K.c("#F1D5A0", dep), 3.2); }; }, tail: [-21, -28, 20, 2.4, "#7A3F18"] },
      zebra: { st: 60, c: "#F4F2EC", legc: "#EDEAE2", hoof: "#2A2A2E", amp: 21, legs: [[-17, -30, 15, 15, 8.4, 4.2], [-12, -30, 15, 15, 7.6, 4], [16, -31, 15, 16, 7.6, 4], [11, -31, 15, 16, 7, 3.8]], draw(t, n, m, dep) { const b = "M-22 -36 C-24 -45 -14 -48 -4 -46 C6 -48 18 -49 20 -38 C20 -30 12 -26 0 -27 C-10 -26 -21 -28 -22 -36 Z", k = K.c("#26262C", dep); body(b, this.c, -48, -26, dep); clipIn(b, () => { for (let i = 0; i < 9; i++) { const x = -20 + i * 4.7; K.fill(new Path2D("M" + x + " -50 Q" + (x + 3.2) + " -38 " + (x + (i < 4 ? -4 : 1)) + " -24 L" + (x + (i < 4 ? -1.6 : 2.8)) + " -24 Q" + (x + 5.4) + " -38 " + (x + 2.4) + " -50 Z"), k); } }); return g => { g.translate(17, -41); g.rotate(n * 0.7); const nk = "M-7 6 C-2 -4 4 -14 9 -21 L17 -17 C15 -6 10 4 4 9 Z"; body(nk, this.c, -22, 8, dep); clipIn(nk, () => { for (let i = 0; i < 6; i++) K.line(new Path2D("M" + (-8 + i * 3) + " " + (2 - i * 4.4) + " L" + (8 + i * 2.6) + " " + (6 - i * 4.4)), k, 1.8); }); K.line("M-6 0 C-1 -10 5 -18 9 -23", k, 3.4); K.fill("M8 -26 L9.5 -20 L6 -21 Z M12 -26 L13 -20 L10 -21 Z", K.c("#E8E4DA", dep)); const hd = "M7 -20 C10 -25 17 -21 22 -15 C26 -11 27 -8 24 -6.6 C20 -6 14 -10 9 -12 C6 -14 5 -17 7 -20 Z"; body(hd, this.c, -24, -6, dep); clipIn(hd, () => { K.line("M11 -24 L10 -10 M15 -23 L13.6 -9", k, 1.6); K.disc(25, -8, 4.6, k); }); }; }, tail: [-21, -40, 19, 1.8, "#26262C"] },
      deer: { st: 56, c: "#B9773F", hoof: "#3E2C20", amp: 23, legs: [[-14, -28, 14, 14, 6.6, 3], [-10, -28, 14, 14, 6, 2.8], [13, -29, 14, 15, 5.8, 2.8], [9, -29, 14, 15, 5.4, 2.6]], draw(t, n, m, dep) { const b = "M-18 -34 C-20 -42 -10 -44 -2 -42 C6 -44 15 -44 17 -35 C16 -28 8 -25 0 -26 C-8 -25 -17 -27 -18 -34 Z"; body(b, this.c, -44, -25, dep, "#EAD3B0"); clipIn(b, () => [[-12, -39], [-6, -40], [0, -39], [6, -40], [-9, -35], [-2, -35], [4, -36]].forEach(([x, y]) => K.disc(x, y, 1, K.c("#F6E6CC", dep)))); K.disc(-18, -37, 3, K.c("#F7EFE2", dep), 4); return g => { g.translate(14, -38); g.rotate(n * 0.7); body("M-5 5 C-1 -4 2 -12 5 -18 L12 -16 C11 -6 7 2 3 7 Z", this.c, -18, 7, dep); if (m) K.line("M6 -21 C2 -28 3 -34 0 -39 M3.4 -29 L-3 -32 M2.6 -34 L7 -38 M9 -21 C11 -28 15 -31 15 -38 M11.6 -27 L18 -28 M14 -32 L20 -35", K.c("#8A6844", dep), 1.7); K.fill("M4 -20 Q-3 -24 -5 -20 Q-1 -16 4 -17 Z", K.c(this.c, dep, 1, 0.84)); body("M4 -20 C6 -25 13 -22 17 -17 C20 -14 21 -12 18 -11 C14 -10 9 -12 6 -14 C3 -16 3 -18 4 -20 Z", this.c, -24, -10, dep); }; }, tail: null },
      sheep: { st: 40, c: "#F3EEE2", legc: "#6A5A50", hoof: "#3A302A", amp: 20, legs: [[-9, -12, 6, 6.4, 4, 2.8], [-5, -12, 6, 6.4, 3.8, 2.6], [9, -12, 6, 6.4, 3.8, 2.6], [5, -12, 6, 6.4, 3.6, 2.6]], draw(t, n, m, dep) { const g0 = K.g, L = [[-11, -17, 6.4], [-6, -22, 7], [1, -23, 7.2], [8, -21, 6.6], [12, -16, 5.8], [-8, -13, 5.8], [0, -13, 6.6], [7, -13, 5.8]]; L.forEach(([x, y, r]) => K.disc(x, y, r, K.lg(0, y - r, 0, y + r, [[0, K.c(this.c, dep, 1, 1.08)], [1, K.c(this.c, dep, 1, 0.76)]]))); void g0; return g => { g.translate(13, -19); g.rotate(n * 0.7); const c = "#6A5A50"; K.disc(-1.6, -2.6, 3.6, K.c(c, dep, 1, 0.8), 1.7, -0.5); K.disc(4, 0, 5.2, K.c(c, dep, 1, 1.05), 4.2, 0.4); K.disc(1, -4.6, 3.8, K.c(this.c, dep), 2.8); if (m) { g.beginPath(); g.arc(0.4, -0.6, 3.8, -2, 2.6); g.strokeStyle = K.c("#C7A878", dep); g.lineWidth = 2.2; g.stroke(); } }; }, tail: null },
      cow: { st: 56, c: "#A6623C", hoof: "#3A2A22", amp: 18, legs: [[-19, -25, 13, 12.6, 9.6, 5.4], [-14, -25, 13, 12.6, 8.8, 5.2], [18, -25, 13, 12.6, 8.8, 5.2], [13, -25, 13, 12.6, 8.4, 5]], draw(t, n, m, dep) { const b = "M-26 -32 C-28 -43 -16 -45 -4 -43 C8 -46 22 -46 25 -35 C25 -24 14 -19 0 -20 C-12 -18 -25 -20 -26 -32 Z"; body(b, this.c, -46, -18, dep); clipIn(b, () => { K.disc(-10, -38, 9, K.c("#F1E4CE", dep), 7, 0.3); K.disc(11, -28, 8, K.c("#F1E4CE", dep), 6, -0.4); }); return g => { g.translate(23, -38); g.rotate(n * 0.6); K.fill("M-6 -5 C2 -10 10 -8 12 -2 L6 10 C0 10 -6 6 -8 2 Z", K.c(this.c, dep, 1, 0.9)); K.line(m ? "M8 -9 C4 -14 6 -19 11 -20 M13 -9 C17 -13 21 -14 23 -19" : "M8 -9 C6 -12 7 -14 9 -15 M13 -9 C15 -11 17 -12 18 -14", K.c("#EADCC0", dep), 2.2); K.fill("M6 -6 Q-2 -9 -3 -5 Q1 -2 6 -3 Z", K.c(this.c, dep, 1, 0.74)); K.fill("M5 -7 C8 -11 15 -10 18 -5 C22 0 24 5 21 7 C17 9 12 6 8 3 C4 1 3 -3 5 -7 Z", K.lg(0, -10, 0, 8, [[0, K.c(this.c, dep, 1, 1.16)], [1, K.c(this.c, dep, 1, 0.82)]])); K.disc(19.6, 4.6, 3.6, K.c("#E9CDB4", dep), 3); }; }, tail: [-26, -37, 22, 1.9, "#5B331E"] },
      goat: { st: 42, c: "#D9CDB8", hoof: "#3A302A", amp: 22, legs: [[-10, -17, 9, 8.6, 5, 2.8], [-6, -17, 9, 8.6, 4.6, 2.6], [10, -17, 9, 8.6, 4.6, 2.6], [6, -17, 9, 8.6, 4.4, 2.6]], draw(t, n, m, dep) { body("M-14 -21 C-15 -28 -8 -29 -2 -28 C5 -29 12 -29 13 -22 C13 -16 6 -13 0 -14 C-7 -13 -13 -14 -14 -21 Z", this.c, -29, -13, dep); K.fill("M-3 -28.4 C-2 -20 -1 -16 -3 -13.6 L-10 -14 C-13 -18 -13 -25 -9 -28 Z", K.c("#7A5A40", dep, 0.8)); return g => { g.translate(12, -24); g.rotate(n * 0.7); body("M-4 4 C-1 -3 1 -7 3 -10 L9 -8 C8 -2 5 3 2 6 Z", this.c, -10, 6, dep); K.line(m ? "M4 -12 C1 -18 -3 -20 -8 -18 M6 -12 C4 -19 0 -22 -5 -21" : "M4 -12 C3 -15 1 -17 -2 -17 M6 -12 C5 -16 3 -18 1 -18", K.c("#8A7458", dep), 1.8); K.fill("M3 -11 Q-3 -11 -4 -7 Q0 -6 4 -8 Z", K.c(this.c, dep, 1, 0.8)); body("M3 -11 C6 -14 11 -11 14 -7 C16 -4 15 -2 13 -2 C9 -2 5 -5 3 -7 Z", this.c, -13, -2, dep); }; }, tail: null },
      rabbit: { st: 22, hop: 1, c: "#B49A7E", hoof: "#B49A7E", amp: 26, legs: [[-4, -3.4, 1.6, 1.6, 3.6, 2.2], [-3, -3.4, 1.6, 1.6, 3.4, 2], [4, -4, 2, 2, 2.2, 1.6], [3, -4, 2, 2, 2.2, 1.6]], draw(t, n, m, dep) { K.disc(-7, -5, 2, K.c("#F6F0E6", dep)); body("M-8 -4 C-8 -10 0 -11 4 -8 C7 -6 6 -2 3 -1.6 C-1 -1 -8 0 -8 -4 Z", this.c, -11, -1, dep); return g => { g.translate(5, -8); g.rotate(n); K.fill("M-1 -2 C-5 -9 -5 -13 -3 -13 C-1 -12 1 -6 1.4 -2 Z", K.c(this.c, dep, 1, 0.8)); K.fill("M1 -2 C-1 -10 0 -14 2 -13.6 C4 -12 3.6 -6 3 -2 Z", K.c(this.c, dep, 1, 1.06)); K.disc(2, -0.6, 3.6, K.c(this.c, dep, 1, 1.08), 3.1); }; }, tail: null },
      tortoise: { st: 13, c: "#8FA05C", hoof: "#7C8C50", amp: 26, knee: 10, legs: [[-6, -3.4, 1.8, 1.4, 3.4, 2.8], [-4.6, -3.4, 1.8, 1.4, 3.2, 2.6], [6, -3.4, 1.8, 1.4, 3.4, 2.8], [4.6, -3.4, 1.8, 1.4, 3.2, 2.6]], draw(t, n, m, dep) { return g => { g.save(); g.translate(9, -4 + n * 3); K.limb(-3, 1, 3.4, 2.4, -1.4, 3, K.c(this.c, dep)); K.disc(3.4, -1.8, 2.5, K.c(this.c, dep, 1, 1.1), 2.1); g.restore(); const s = "M-10 -3 C-10 -11 10 -11 10 -3 Q0 -1 -10 -3 Z"; body(s, "#7A5E34", -11, -1, dep); clipIn(s, () => { [[-5, -6], [0, -7.4], [5, -6]].forEach(([x, y]) => K.disc(x, y, 2.5, K.c("#C79E52", dep), 2)); }); K.line("M-10.4 -3 Q0 -0.8 10.4 -3", K.c("#C9AE72", dep), 1.4); }; }, tail: null },
      hen: { st: 14, two: 1, c: "#C9793E", hoof: "#D99A2E", amp: 26, legs: [[0, -5, 2.4, 2.6, 1.6, 1.1], [1, -5, 2.4, 2.6, 1.6, 1.1]], draw(t, n, m, dep) { if (m) ["#1F5A50", "#2E7A5E", "#C0502A"].forEach((c, i) => K.fill(new Path2D("M-5 -9 C-11 " + (-19 + i * 2.6) + " -16 " + (-15 + i * 3) + " -15 " + (-7 + i * 2) + " C-12 " + (-11 + i * 2) + " -9 -8 -5 -5 Z"), K.c(c, dep))); else K.fill("M-5 -10 L-11 -14 L-8 -6 Z", K.c("#8A4E28", dep)); body("M-7 -9 C-6 -4 0 -3 4 -5 C8 -8 7 -13 5 -14 C2 -11 -3 -12 -7 -9 Z", this.c, -14, -3, dep); K.fill("M-4 -9 Q0 -11 3 -8 Q-1 -4 -4 -9 Z", K.c("#8A4E28", dep)); return g => { g.translate(5, -13); g.rotate(n); K.disc(0.6, -2.2, 2.4, K.c(this.c, dep, 1, 1.15)); K.fill(m ? "M-1.6 -4 Q-1 -7.6 0.4 -5.4 Q1.4 -7.6 2.6 -4 Z" : "M-0.8 -4 Q0.6 -6 1.8 -4 Z", K.c("#C8322A", dep)); K.fill("M2.8 -2.8 L5 -2 L2.8 -1.2 Z", K.c("#E3A83A", dep)); }; }, tail: null }
    };
    BEAST.horse = { ...BEAST.zebra, c: "#8E5A38", legc: "#7C4C2E", draw(t, n, m, dep) { const b = "M-22 -36 C-24 -45 -14 -48 -4 -46 C6 -48 18 -49 20 -38 C20 -30 12 -26 0 -27 C-10 -26 -21 -28 -22 -36 Z"; body(b, this.c, -48, -26, dep); return g => { g.translate(17, -41); g.rotate(n * 0.7); body("M-7 6 C-2 -4 4 -14 9 -21 L17 -17 C15 -6 10 4 4 9 Z", this.c, -22, 8, dep); K.line("M-7 2 C-3 -9 4 -17 9 -23", K.c("#3E2618", dep), 4.4); K.fill("M8 -26 L9.5 -20 L6 -21 Z M12 -26 L13 -20 L10 -21 Z", K.c(this.c, dep, 1, 0.9)); body("M7 -20 C10 -25 17 -21 22 -15 C26 -11 27 -8 24 -6.6 C20 -6 14 -10 9 -12 C6 -14 5 -17 7 -20 Z", this.c, -24, -6, dep); }; }, tail: [-21, -41, 24, 4, "#3E2618"] };
    /* walk = distance walked in the animal's own size, so that the feet do not slide */
    K.beast = (kind, x, y, s, o) => {
      const q = o || {}, B = BEAST[kind], dep = q.dep || 0, t = K.t + (q.k || 0) * 1.7, W = q.walk === undefined ? 0 : 1, p = W ? q.walk / B.st * TAU : 0, g = K.g; let up = W ? Math.abs(Math.sin(p * 2)) * B.st * 0.008 : 0, rot = 0;
      if (B.hop && W) { const h = Math.max(0, Math.sin(p)); up = h * 6; rot = -Math.cos(p) * 0.22 * (h > 0 ? 1 : 0); }
      g.save(); g.translate(x, y); if (!q.noShadow) K.disc(0, 0.4, B.st * 0.42 * s, "rgba(18,16,30,0.2)", B.st * 0.055 * s); g.scale(s * (q.dir || 1), s); g.translate(0, -up); if (rot) g.rotate(rot);
      if (B.tail) tail(B.tail[0], B.tail[1], B.tail[2], B.tail[3], B.c, B.tail[4], t, dep);
      legs(B, true, p, W, dep); const n = (q.nod || 0) * R + (W ? Math.sin(p * 2) * 0.045 : Math.sin(t * 0.8) * 0.05); if (!B.two && kind !== "tortoise") legs(B, false, p, W, dep); const hd = B.draw(t, n, q.male, dep); if (B.two) legs(B, false, p, W, dep); if (kind === "tortoise") legs(B, false, p, W, dep); if (hd) { g.save(); hd(g); g.restore(); } g.restore();
    };
    /* Flying bird; two wings that beat, then glide */
    K.bird = (x, y, s, k, c, dir) => { const t = K.t * 6.5 + k * 2.1, gl = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(K.t * 0.7 + k * 1.3)), f = 0.55 + Math.sin(t) * 0.72 * gl, col = c || "#4A4A56"; K.at(x, y - f * s, s * (dir || 1), s, 0, g => { const wing = (m, l) => { const tx = -5 + m * 2, ty = -13 * f; g.beginPath(); g.moveTo(3 + m, -0.4); g.bezierCurveTo(2 + m, -5 * f - 2, -1 + m, -11 * f - 1.6, tx, ty - 0.6); g.bezierCurveTo(-4 + m, -6 * f + 0.6, -3 + m, -1, -2.6 + m, 0.6); g.closePath(); g.fillStyle = K.c(col, 0, 1, l); g.fill(); }; wing(1.4, 0.7); g.fillStyle = K.c(col); g.beginPath(); g.moveTo(7, -0.6); g.quadraticCurveTo(4, -2.2, 0, -1.4); g.quadraticCurveTo(-4, -0.8, -8.4, -1.6); g.lineTo(-7.8, 1); g.quadraticCurveTo(0, 2.8, 5, 0.6); g.closePath(); g.fill(); wing(0, 1.25); }); };

    /* ---------- the Ark: planks and nails (Quran 54:13), about 250 long at size 1, standing on y = 0 ---------- */
    const aL = v => lerp(124, 66, Math.pow(v, 1.5)), aT = u => -56 - 30 * Math.pow(Math.abs(u), 3.2) * (u > 0 ? 1.1 : 0.9), aB = u => -9 * Math.pow(Math.abs(u), 4);
    const aP = (u, v) => [u * aL(v), lerp(aT(u), aB(u), Math.pow(v, 0.9))];
    const strip = (g, v0, v1, u0, u1) => { g.beginPath(); const n = 22; for (let i = 0; i <= n; i++) { const p = aP(lerp(u0, u1, i / n), v0); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } for (let i = n; i >= 0; i--) { const p = aP(lerp(u0, u1, i / n), v1); g.lineTo(p[0], p[1]); } g.closePath(); };
    const WOOD = ["#A56B38", "#96602F", "#B0743E", "#8E5A2C", "#A2683A", "#97602E", "#AB7040", "#8A562A", "#9C6433"];
    const NP = 9, RIB = [-0.92, -0.74, -0.56, -0.38, -0.2, 0, 0.2, 0.38, 0.56, 0.74, 0.92];
    const door = { u0: -0.47, u1: -0.23, v0: 0.12, v1: 0.8 };
    K.arkPoint = aP;
    K.throughDoor = (x, y, s, fn) => { const g = K.g, q = (u, v) => { const p = aP(u, v); return [x + p[0] * s, y + p[1] * s]; }, a = q(door.u0, door.v0), b = q(door.u1, door.v0), c = q(door.u1, door.v1); g.save(); g.beginPath(); g.moveTo(-400, -400); g.lineTo(a[0], -400); g.lineTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(c[0], c[1] + 5 * s); g.lineTo(c[0] - 6 * s, 700); g.lineTo(-400, 700); g.closePath(); g.clip(); fn(); g.restore(); };
    K.arkDoor = () => { const a = aP(door.u0, door.v1), b = aP(door.u1, door.v1); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    function hullPaint(g, from, to, part) {
      for (let i = from; i < to; i++) { const v0 = i / NP, v1 = (i + 1) / NP, u1 = i === to - 1 && part !== undefined ? lerp(-1, 1, part) : 1; strip(g, v0, v1 + 0.004, -1, u1); const c = WOOD[i % 9]; g.fillStyle = K.lg(-124, 0, 124, 0, K.side < 0 ? [[0, K.c(c, 0, 1, 1.16)], [0.45, K.c(c, 0, 1, 1.02)], [1, K.c(c, 0, 1, 0.62)]] : [[0, K.c(c, 0, 1, 0.62)], [0.55, K.c(c, 0, 1, 1.02)], [1, K.c(c, 0, 1, 1.16)]]); g.fill();
        g.save(); strip(g, v0, v1, -1, u1); g.clip(); const r = rng(i + 3); g.beginPath(); for (let k = 0; k < 26; k++) { const u = -1 + r() * 2, v = lerp(v0, v1, 0.15 + r() * 0.7), a = aP(u, v), b = aP(Math.min(1, u + 0.08 + r() * 0.12), v); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.strokeStyle = K.c("#5E3818", 0, 0.32); g.lineWidth = 0.5; g.stroke(); g.fillStyle = "rgba(40,20,8,0.10)"; g.restore();
        g.beginPath(); for (let k = 0; k <= 22; k++) { const p = aP(lerp(-1, u1, k / 22), v1); k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.strokeStyle = K.c("#4A2A12", 0, 0.75); g.lineWidth = 0.9; g.stroke(); g.beginPath(); for (let k = 0; k <= 22; k++) { const p = aP(lerp(-1, u1, k / 22), v0 + 0.012); k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.strokeStyle = K.c("#E0AC70", 0, 0.45); g.lineWidth = 0.6; g.stroke();
        g.fillStyle = K.c("#33211A"); for (const u of RIB) { if (u > u1) continue; const p = aP(u, (v0 + v1) / 2); g.beginPath(); g.arc(p[0], p[1], 0.95, 0, TAU); g.fill(); }
        if (i % 2) { const p = aP(-0.62 + i * 0.13, v0), q = aP(-0.62 + i * 0.13, v1); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.strokeStyle = K.c("#4A2A12", 0, 0.7); g.lineWidth = 0.7; g.stroke(); } }
    }
    const HX0 = -80, HX1 = 78, HT = -96;
    function cabinPaint(g, f) {
      const n = 5, k = f === undefined ? n : f * n; for (let i = 0; i < Math.ceil(k); i++) { const y1 = -52 - i * 9, y0 = y1 - 9, w = i === Math.ceil(k) - 1 ? k - i : 1; K.rect(HX0, y0, (HX1 - HX0) * w, 9.2, K.lg(HX0, 0, HX1, 0, K.side < 0 ? [[0, K.c(WOOD[(i + 2) % 9], 0, 1, 1.26)], [1, K.c(WOOD[(i + 2) % 9], 0, 1, 0.78)]] : [[0, K.c(WOOD[(i + 2) % 9], 0, 1, 0.78)], [1, K.c(WOOD[(i + 2) % 9], 0, 1, 1.26)]])); K.rect(HX0, y1 - 0.5, (HX1 - HX0) * w, 0.8, K.c("#4A2A12", 0, 0.6)); }
      if (k >= n) { K.speck(HX0, -96, HX1 - 12, -54, 60, 12, K.c("#5E3818", 0, 0.4), 9, 0.5); for (let i = 0; i <= 6; i++) { const x = lerp(HX0, HX1, i / 6); K.rect(x - 1.5, -97, 3, 46, K.c("#6E4522")); K.disc(x, -92, 0.8, K.c("#33211A")); K.disc(x, -60, 0.8, K.c("#33211A")); } for (let i = 0; i < 6; i++) { const x = lerp(HX0, HX1, (i + 0.5) / 6); K.rect(x - 6.4, -87.4, 12.8, 14.8, K.c("#5A3617")); K.rect(x - 5, -86, 10, 12, K.c("#20140E")); K.rect(x - 11.4, -86.6, 4.6, 13.2, K.c("#A8743E")); K.rect(x + 6.8, -86.6, 4.6, 13.2, K.c("#8A5A2C")); } g.fillStyle = "rgba(20,10,6,0.28)"; g.fillRect(HX0, -97, HX1 - HX0, 5); }
    }
    function roofPaint(g) { const c = "#7A4A24"; K.fill("M-92 -94 C-60 -112 -30 -119 0 -119 C30 -119 60 -112 90 -94 L86 -91 C56 -97 -58 -97 -88 -91 Z", K.lg(0, -120, 0, -92, [[0, K.c(c, 0, 1, 1.36)], [0.6, K.c(c)], [1, K.c(c, 0, 1, 0.6)]])); g.save(); g.clip(P("M-92 -94 C-60 -112 -30 -119 0 -119 C30 -119 60 -112 90 -94 L86 -91 C56 -97 -58 -97 -88 -91 Z")); for (let i = -11; i <= 11; i++) K.line(new Path2D("M" + i * 7.6 + " -122 L" + i * 8.6 + " -90"), K.c("#4A2A12", 0, 0.55), 0.8); K.speck(-88, -118, 80, -94, 40, 3, K.c("#E0AC70", 0, 0.35), 5, 0.6); g.restore(); K.line("M-92 -94 C-58 -99 56 -99 90 -94", K.c("#4A2A12"), 1.8); K.rect(-17, -128, 34, 12, K.lg(-17, 0, 17, 0, [[0, K.c("#A8743E", 0, 1, 1.1)], [1, K.c("#7E5028")]])); K.rect(-12, -125, 7, 7, K.c("#20140E")); K.rect(5, -125, 7, 7, K.c("#20140E")); K.fill("M-22 -127 Q0 -138 22 -127 L20 -125 Q0 -131 -20 -125 Z", K.c(c, 0, 1, 1.15)); }
    /* o: p progress 0..1 (1 finished), ramp 0 shut to 1 down, lamp 0..1, rot degrees */
    K.ark = (x, y, s, o) => {
      const q = o || {}, p = q.p === undefined ? 1 : q.p, L = q.lamp || 0, rd = q.ramp || 0; K.at(x, y, s, s, 0, g => {
        if (q.rot) { g.translate(0, -26); g.rotate(q.rot * R); g.translate(0, 26); }
        const keel = lin(p, 0, 0.07), ribs = lin(p, 0.05, 0.24), planks = lin(p, 0.22, 0.68) * NP, cab = lin(p, 0.66, 0.86), rf = lin(p, 0.86, 0.97);
        if (p < 1) { K.line("M-60 0 Q0 2 60 0", K.c("#5E3A1C"), 5 * keel); if (keel > 0) { const n = RIB.length; RIB.forEach((u, i) => { const k = pop(lin(ribs * n, i, i + 1.4)); if (k <= 0) return; g.beginPath(); for (let j = 0; j <= 10; j++) { const v = 1 - j / 10 * k, a = aP(u, v); j ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1]); } g.strokeStyle = K.c("#8A5A30", 0, 1, u * K.side > 0 ? 1.1 : 0.8); g.lineWidth = 4; g.lineCap = "round"; g.stroke(); }); [-1, 1].forEach(u => { const k = pop(lin(p, 0.04, 0.12)); if (k <= 0) return; g.beginPath(); for (let j = 0; j <= 12; j++) { const a = aP(u, 1 - j / 12 * k); j ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1]); } g.strokeStyle = K.c("#6E4522"); g.lineWidth = 5; g.stroke(); }); }
          if (cab > 0) cabinPaint(g, cab >= 1 ? undefined : cab * 0.999); if (rf > 0) { g.save(); g.beginPath(); g.rect(-100, -150, 200 * rf, 70); g.clip(); roofPaint(g); g.restore(); }
          if (planks > 0) { /* planks go on from the keel upwards */ g.save(); for (let i = 0; i < Math.ceil(planks); i++) { const row = NP - 1 - i, part = i === Math.ceil(planks) - 1 ? out(planks - i) : 1; hullPaint(g, row, row + 1, part); } g.restore(); }
        } else K.spr("ark", -130, -142, 260, 150, g2 => { cabinPaint(g2); roofPaint(g2); hullPaint(g2, 0, NP); g2.beginPath(); for (let k = 0; k <= 30; k++) { const a = aP(-1 + k / 15, 0); k ? g2.lineTo(a[0], a[1] + 0.6) : g2.moveTo(a[0], a[1] + 0.6); } g2.strokeStyle = K.c("#6E4522"); g2.lineWidth = 4; g2.stroke(); g2.strokeStyle = K.c("#C28A50", 0, 0.8); g2.lineWidth = 1; g2.stroke(); [-1, 1].forEach(u => { g2.beginPath(); for (let j = 0; j <= 12; j++) { const a = aP(u, j / 12); j ? g2.lineTo(a[0], a[1]) : g2.moveTo(a[0], a[1]); } g2.strokeStyle = K.c("#5A3617"); g2.lineWidth = 4.6; g2.lineCap = "round"; g2.stroke(); }); const pr = aP(1, 0), st = aP(-1, 0); K.disc(pr[0] + 1, pr[1] - 2, 4.2, K.c("#8A5A30")); K.disc(pr[0] + 1, pr[1] - 2, 2, K.c("#5A3617")); K.disc(st[0] - 1, st[1] - 1, 3.6, K.c("#8A5A30")); K.disc(st[0] - 1, st[1] - 1, 1.7, K.c("#5A3617")); g2.save(); strip(g2, 0, 1, -1, 1); g2.clip(); g2.fillStyle = K.lg(0, -44, 0, 0, [[0, "rgba(20,12,16,0)"], [1, "rgba(20,12,16,0.42)"]]); g2.fillRect(-130, -60, 260, 66); g2.restore(); });
        if (p >= 0.62) { /* the door in the side */ const dk = p < 1 ? lin(p, 0.62, 0.68) : 1; K.alpha(dk, () => { strip(g, door.v0 - 0.03, door.v1 + 0.03, door.u0 - 0.015, door.u1 + 0.015); g.fillStyle = K.c("#4A2A12"); g.fill(); strip(g, door.v0, door.v1, door.u0, door.u1); if (rd > 0.02) { const a = aP(door.u0, door.v0), b = aP(door.u0, door.v1); g.fillStyle = K.c("#1C110B"); g.fill(); g.fillStyle = K.lg(0, a[1], 0, b[1], [[0, K.raw("#5A3010", 0.4 + 0.4 * L)], [1, K.raw("#FFB454", 0.35 + 0.5 * L)]]); g.fill(); } else { g.fillStyle = K.c("#8A5A30"); g.fill(); const a = aP(door.u0, door.v0), b = aP(door.u1, door.v1); K.line(new Path2D("M" + a[0] + " " + a[1] + " L" + b[0] + " " + b[1]), K.c("#5A3617"), 1.6); } }); }
        if (L > 0.01) { const fl = L * (0.9 + 0.1 * wob(K.t * 4, 2)); for (let i = 0; i < 6; i++) { const wx = lerp(HX0, HX1, (i + 0.5) / 6); if (cab < 1 && p < 1) break; K.rect(wx - 5, -86, 10, 12, K.lg(0, -86, 0, -74, [[0, K.raw("#FFE7A6", fl)], [1, K.raw("#FFAE48", fl)]])); K.rect(wx - 0.5, -86, 1, 12, K.raw("#5A3617", fl)); K.glow(wx, -80, 34, "#FFB04A", 0.4 * fl); } if (p >= 1) { [-8.5, 8.5].forEach(d => K.rect(d - 3.5, -125, 7, 7, K.raw("#FFD27A", fl))); K.glow(0, -121, 26, "#FFB04A", 0.4 * fl); } }
      });
    };
    /* Gangway from the door to the ground: k 0 lifted to 1 down. Drawn apart so that animals can stand on it. Returns its two ends. */
    K.ramp = (x, y, s, k, gy) => { const d = K.arkDoor(), x1 = x + d[0] * s, y1 = y + d[1] * s, x0 = x1 - 92 * s, y0 = gy === undefined ? y : gy; if (k <= 0.01) return [x0, y0, x1, y1]; const a0 = Math.atan2(y0 - y1, x0 - x1), a = lerp(-Math.PI * 0.5 - 0.1, a0 < 0 ? a0 + TAU - TAU : a0 - TAU, k), len = Math.hypot(x0 - x1, y0 - y1), g = K.g; g.save(); g.translate(x1, y1); g.rotate(a); g.fillStyle = K.lg(0, -4 * s, 0, 5 * s, [[0, K.c("#7A4E28")], [1, K.c("#B98248")]]); g.beginPath(); g.moveTo(0, -7 * s); g.lineTo(len, -8 * s); g.lineTo(len, 7 * s); g.lineTo(0, 6 * s); g.closePath(); g.fill(); g.beginPath(); for (let i = 1; i < 12; i++) { g.moveTo(len * i / 12, -7.4 * s); g.lineTo(len * i / 12, 6.6 * s); } g.strokeStyle = K.c("#5A3617", 0, 0.8); g.lineWidth = 1.3 * s; g.stroke(); g.restore(); return [x0, y0, x1, y1]; };
    /* Tools that move by themselves while the Ark is built: nobody is drawn */
    K.hammer = (x, y, s, on, k) => { const c = (K.t * 1.7 + (k || 0)) % 1, a = on ? (c < 0.62 ? lerp(8, -62, ease(c / 0.62)) : lerp(-62, 8, Math.pow((c - 0.62) / 0.38, 2.2))) : -18; K.at(x, y, s, s, 0, g => { g.save(); g.translate(16, 2); g.rotate(a * R); K.limb(0, 0, 2.6, -16, -1, 2, K.c("#9A6A3A")); K.fill("M-19 -6 L-13.4 -6 L-13.4 5 L-19 5 Z", K.lg(-19, 0, -13, 0, [[0, K.c("#8C929A")], [1, K.c("#4C525A")]])); g.restore(); }); if (on) K.burst(x - 1 * s, y + 4 * s, 7, 5 + (k || 0) * 10 | 0, cl(c * 1.7), 14 * s, "#F0D49A", 0.7 * s, 14 * s); };
    K.saw = (x, y, s, on) => K.at(x + (on ? Math.sin(K.t * 6) * 7 * s : 0), y, s, s, -0.16, () => { K.fill("M0 0 L34 1 L34 5 L0 9 Z", K.lg(0, 0, 0, 9, [[0, K.c("#D3D9DE")], [1, K.c("#8A929A")]])); let d = "M0 9"; for (let i = 0; i < 12; i++) d += " l1.4 1.3 l1.4 -1.7"; K.line(d, K.c("#6E767E"), 0.7); K.fill("M1 -2 C-4 -4 -10 -2 -10 4 C-10 10 -4 12 1 10 Z M-2 2 C-5 1 -7 2 -7 4.4 C-7 7 -4 8 -2 7 Z", K.c("#8A5A30")); });
    K.logs = (x, y, s, n) => K.at(x, y, s, s, 0, () => { let i = 0; for (let j = 0; j < 4 && i < n; j++) for (let k = 0; k < 4 - j && i < n; k++, i++) { const px = k * 9 + j * 4.5, py = -4.4 - j * 7.6; K.fill(new Path2D("M" + px + " " + (py - 4.4) + " l46 -3 l0 8.8 l-46 3 Z"), K.lg(0, py - 7, 0, py + 5, [[0, K.c("#A8764A")], [1, K.c("#5F3E24")]])); K.disc(px, py, 4.4, K.c("#DDB37C")); K.disc(px, py, 2.6, K.c("#C08F58")); K.disc(px, py, 1.1, K.c("#8E6236")); } });
    K.boards = (x, y, s, n) => K.at(x, y, s, s, 0, () => { for (let i = 0; i < n; i++) K.rect((i * 5) % 7, -3.2 - i * 3.3, 52, 3, K.lg(0, 0, 60, 0, [[0, K.c(WOOD[i % 9], 0, 1, 1.25)], [1, K.c(WOOD[i % 9], 0, 1, 0.8)]])); });

    /* ---------- finish: soft dark edges and a little paper grain ---------- */
    K.finish = (v, c) => { const V = K.view, w = V[2] - V[0], h = V[3] - V[1], g = K.g; g.fillStyle = (() => { const q = g.createRadialGradient(V[0] + w / 2, V[1] + h / 2, Math.min(w, h) * 0.38, V[0] + w / 2, V[1] + h / 2, Math.hypot(w, h) * 0.56); q.addColorStop(0, K.raw(c || "#0A1024", 0)); q.addColorStop(1, K.raw(c || "#0A1024", v === undefined ? 0.34 : v)); return q; })(); g.fillRect(V[0] - 2, V[1] - 2, w + 4, h + 4); };
    return K;
  }
  window.SP = { Kit, X0, XW, YB, LIGHT, SKY, TAU, R, cl, lerp, ease, lin, ph, out, pop, mix, hx, rng, wob, setCanvasMaker(f) { makeCanvas = f; } };
})();
