/* Scene player. It draws a scene on a canvas while its screen is open: the sequence plays once, then the
   picture keeps moving gently. Play again starts it from the beginning. It fits any box: a tall one shows more
   sky and more ground. No sound anywhere. With the phone's Reduce Motion on it shows one still picture,
   chosen so that it still tells the scene. It rests when the picture is out of sight and stops when the screen is left. */
(function () {
  "use strict";
  const BASE = 380 / 300, MAXPX = 1500000;
  const reduce = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  /* Draws one moment of a scene on a context of W by H pixels */
  function paint(K, scene, g, W, H, t) {
    const SP = window.SP, A = W / H, c = scene.cam ? scene.cam(t) : [190, 150, 380];
    let w = Math.min(c[2], 400), h = w / BASE, cy = c[1];
    if (A >= BASE) w = h * A; else { const k = SP.cl((BASE - A) / 0.66); w *= SP.lerp(1, 0.84, k); const h2 = w / A; cy += (h2 - h) * (c[3] === undefined ? -0.08 : c[3]); h = h2; }
    if (h > 700) { h = 700; w = h * A; }
    const cx = Math.max(SP.X0 + 6 + w / 2, Math.min(SP.X0 + SP.XW - 6 - w / 2, c[0])); cy = Math.min(cy, SP.YB - 4 - h / 2);
    const s = W / w; K.g = g; K.t = t; K.view = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; K.zq = Math.max(1, Math.min(2, c[2] / (scene.near || 380)));
    g.setTransform(s, 0, 0, s, -K.view[0] * s, -K.view[1] * s); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    scene.draw(t); K.finish(scene.edge === undefined ? 0.16 : scene.edge, scene.edgeColor);
  }
  function prepare(K, def) {
    const sc = def.build(K); let near = 999; const n = def.dur || 12;
    if (sc.cam) for (let i = 0; i <= 24; i++) near = Math.min(near, sc.cam(n * i / 24)[2]);
    sc.near = near === 999 ? 380 : near; return sc;
  }
  function mount(host, def) {
    const K = window.SP.Kit(), scene = prepare(K, def);
    host.innerHTML = ""; host.style.position = "relative";
    const cv = document.createElement("canvas");
    cv.setAttribute("role", "img"); cv.setAttribute("aria-label", def.alt || "Illustration");
    cv.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;display:block";
    host.appendChild(cv);
    const g = cv.getContext("2d", { alpha: false }) || cv.getContext("2d");
    let raf = 0, last = 0, t = 0, alive = true, seen = true, q = 1, slow = 0, cnt = 0, still = false, ro = null, io = null;
    function size() {
      const w = host.clientWidth || 343, h = host.clientHeight || w / BASE, d = Math.min(window.devicePixelRatio || 1, 3) * q;
      const k = Math.min(d, Math.sqrt(MAXPX / (w * h))), W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k));
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; return true; }
      return false;
    }
    const draw = () => paint(K, scene, g, cv.width, cv.height, t);
    /* Paints the parts of the coming moments ahead of time, one a frame, so that nothing jerks when they appear */
    const tiny = document.createElement("canvas"); tiny.width = tiny.height = 4; const tg = tiny.getContext("2d"); let quiet = 0;
    function ahead() { if (quiet > 0) { quiet--; return; } K.budget = 1; paint(K, scene, tg, cv.width, cv.height, t + 1.8); if (K.budget > 0) quiet = 5; K.budget = Infinity; K.tidy(95e6); }
    function frame(ts) {
      raf = 0; if (!alive) return;
      if (!cv.isConnected) { stop(); return; }
      const dt = last ? ts - last : 16; last = ts; t += Math.min(dt, 60) / 1000;
      /* if the phone struggles, draw a little smaller rather than jerk */
      if (++cnt > 30 && q > 0.6) { slow = slow * 0.95 + (dt > 40 ? 0.05 : 0); if (slow > 0.4) { q *= 0.8; slow = 0; cnt = 0; size(); } }
      ahead(); draw(); next();
    }
    const next = () => { if (alive && seen && !still && !raf) raf = requestAnimationFrame(frame); };
    function play() {
      cancelAnimationFrame(raf); raf = 0; last = 0; alive = true; still = reduce(); t = still ? (def.still === undefined ? def.dur || 6 : def.still) : 0;
      size(); draw(); next();
    }
    function stop() {
      alive = false; cancelAnimationFrame(raf); raf = 0; if (ro) ro.disconnect(); if (io) io.disconnect(); ro = io = null; K.free();
      setTimeout(() => { if (!alive && !cv.isConnected) { cv.width = 0; cv.height = 0; } }, 0);
    }
    function watch() {
      if (!ro && typeof ResizeObserver === "function") { ro = new ResizeObserver(() => { if (alive && size()) draw(); }); ro.observe(host); }
      if (!io && typeof IntersectionObserver === "function") { io = new IntersectionObserver(e => { const v = e[e.length - 1].isIntersecting; if (v && !seen) { seen = true; last = 0; next(); } else if (!v) seen = false; }); io.observe(cv); }
    }
    play(); watch();
    return { play() { play(); watch(); }, stop, canvas: cv };
  }
  window.ScenePlayer = { mount, paint, prepare };
})();
