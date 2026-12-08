// up163: freeze guard + low-end boost for Shinobi Legacy: Remastered.
//  1. Main-loop watchdog. game.js's main loop R() now runs one generation at a time (a newer start retires the older
//     loop), and perf127's limiter no longer kills the loop on a repeated rAF timestamp. If the loop still stops
//     (no rAF tick for 1.5 s while the tab is visible) this logs why and restarts it through window.__slLoopKick163.
//  2. Long-frame log: frames over 700 ms are logged once per 10 s with what was going on (scene, tier, dash, rain),
//     kept in window.__slLong163 (last 20). Three long frames in 20 s turn the low-end boost on.
//  3. WebGL context loss: keeps the context restorable, tells the player, asks for a restore after 4 s, and on
//     restore re-flags materials and restarts the loop.
//  4. Low-end boost (Settings > Video > "Low-End Boost", default ON): when the automatic quality has fallen to its
//     lowest tier, or the game holds under 22 FPS for 6 s while playing, it also trims rain (1400 to 450 drops),
//     redraws the minimap 4x/s instead of 10x/s, re-lays the HUD every 1.5 s instead of 0.5 s and lowers the
//     world-build budget per frame. Never touches text size, HUD, or anything that makes the game hard to read.
//     One toast the first time it turns on. It turns off again after 20 s above 40 FPS on a higher tier.
// Kill switches: localStorage.slFix163 = "0" (everything here), window.__slLoopFix163 = false (old loop behaviour).
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  if (W.__slFix163) return;
  let off = false; try { off = W.localStorage && /^(0|off)$/i.test(W.localStorage.getItem("slFix163") || ""); } catch (e) {}
  if (off) { W.__slLoopFix163 = false; return; }
  const doc = W.document, now = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());
  const F = W.__slFix163 = { v: "up163", kicks: 0, stalls: [], long: 0, lite: 0, liteWhy: "", lost: 0, restored: 0 };
  W.__slLong163 = [];
  W.__slTx163 = W.__slTx163 || ((e, v) => { if (!e) return; v = String(v); if (e.textContent !== v) e.textContent = v; });
  const SL = () => W.SL;
  const hidden = () => !!(doc && (doc.hidden || doc.visibilityState === "hidden"));
  const set = () => (SL() && SL().settings) || {};
  const liteAllowed = () => set().p163Lite !== false;
  const F173 = (function () { try { return W.__slFreeze173 !== false && !(W.localStorage && W.localStorage.getItem("slFreeze173") === "0"); } catch (e) { return true; } })(); F.f173 = F173; F.autoN173 = 0; F.re173 = -1e9; // up173f: one automatic Lite toggle per session

  // ---------------------------------------------------------------- toast (game bus first, own box as fallback)
  function toast(text, kind) {
    try { const c = typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; if (c && c.bus && c.bus.emit) { c.bus.emit("toast", { text, kind: kind || "good" }); return; } } catch (e) {}
    try { if (!doc || !doc.body) return; const b = doc.createElement("div"); b.className = "sl163Toast"; b.textContent = text;
      b.style.cssText = "position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:99999;background:rgba(10,12,20,.92);color:#fff;font:600 14px/1.3 system-ui,sans-serif;padding:10px 16px;border-radius:10px;border:1px solid rgba(255,200,90,.6);max-width:86vw;text-align:center;pointer-events:none";
      doc.body.append(b); setTimeout(() => b.remove(), 5000); } catch (e) {}
  }
  F.toast = toast;

  // ---------------------------------------------------------------- 1. loop watchdog
  let lastTick = 0, ticks = 0, lastWallFrame = 0;
  const wrapGate = () => {
    const g = W.__slGate127; if (!g || g.__w163) return !!g;
    const w = function (ts) { lastTick = now(); ticks++; return g(ts); }; w.__w163 = 1; W.__slGate127 = w; return true;
  };
  const wrapFrame = () => {
    const f = W.__slFrame127; if (!f || f.__w163) return !!f;
    const w = function (dt) { const t = now(); if (lastWallFrame && t - lastWallFrame > 700 && !hidden()) longFrame(t - lastWallFrame); lastWallFrame = t; lite(t); return f(dt); };
    w.__w163 = 1; W.__slFrame127 = w; return true;
  };
  let wrapTries = 0; const wrapT = setInterval(() => { const a = wrapGate(), b = wrapFrame(); if ((a && b) || ++wrapTries > 600) clearInterval(wrapT); }, 250);
  wrapGate(); wrapFrame();
  const snap = () => { const s = SL(), g = s && s.game, p = s && s.perf; return { playing: !!(s && s.playing), menu: !!(s && s.menuOpen), scene: g && g.scene && g.scene.name || "", tier: p ? p.tier : null, mode: p ? p.mode : "", dash: !!(g && g.player && (g.player.dashT > 0 || g.player.dashing)), rain: !!(g && g.weather && g.weather.raining), lite: F.lite, rainN: W.__slRainN163 || 0 }; };
  setInterval(() => {
    if (!ticks || hidden() || W.__slLoopFix163 === false) return;
    const gap = now() - lastTick; if (gap < 1500) return;
    const why = { gap: Math.round(gap), at: Date.now(), dup: (W.__slPerf127 && W.__slPerf127.lim) ? W.__slPerf127.lim.dup : null, ...snap() };
    F.stalls.push(why); if (F.stalls.length > 20) F.stalls.shift();
    try { console.warn("[up163] main loop stalled " + why.gap + " ms; restarting", why); } catch (e) {}
    if (typeof W.__slLoopKick163 === "function") { F.kicks++; lastTick = now(); try { W.__slLoopKick163(); } catch (e) {} }
  }, 1000);
  if (doc && doc.addEventListener) doc.addEventListener("visibilitychange", () => { if (!hidden()) { lastTick = now(); lastWallFrame = 0; } });

  // ---------------------------------------------------------------- 2. long frames
  let longLog = 0; const longs = [];
  function longFrame(ms) {
    F.long++; const t = now(); longs.push(t); while (longs.length && t - longs[0] > 20000) longs.shift();
    const e = { ms: Math.round(ms), at: Date.now(), ...snap() }; W.__slLong163.push(e); if (W.__slLong163.length > 20) W.__slLong163.shift();
    if (t - longLog > 10000) { longLog = t; try { console.warn("[up163] long frame " + e.ms + " ms", e); } catch (er) {} }
    if (longs.length >= 3 && !F.lite) liteOn("long frames");
  }

  // ---------------------------------------------------------------- 4. low-end boost
  let slowSince = 0, fastSince = 0, liteNext = 0;
  function apply() {
    const on = F.lite && liteAllowed();
    W.__slLite163 = on ? 1 : 0;
    W.__slRainN163 = on ? 450 : 0;
  }
  function liteOn(why, man) {
    if (F.lite || !liteAllowed()) return; if (F173 && !man) { if (F.autoN173 >= 1) return; F.autoN173++; } F.lite = 1; F.liteWhy = why; apply();
    let shown = false; try { shown = W.localStorage && W.localStorage.getItem("sl163LiteToast") === "1"; } catch (e) {}
    if (!shown) { toast("Low-End Boost is on: lighter rain and effects to keep the game smooth. You can turn it off in Settings > Video.", "good"); try { W.localStorage && W.localStorage.setItem("sl163LiteToast", "1"); } catch (e) {} }
  }
  function liteOff() { if (!F.lite) return; F.lite = 0; F.liteWhy = ""; apply(); }
  F.liteOn = (w) => liteOn(w, 1); F.liteOff = liteOff;
  function lite(t) {
    if (t < liteNext) return; liteNext = t + 500;
    if (!liteAllowed()) { if (F.lite) liteOff(); return; }
    const s = SL(), p = s && s.perf, P = W.__slPerf127, fps = P && P.fps ? P.fps() : 0, playing = !!(s && s.playing && !s.menuOpen);
    const lowTier = !!(p && p.mode === "auto" && p.tier === 0);
    if (!F.lite) {
      if (lowTier) return liteOn("lowest auto tier");
      if (playing && fps && fps < 22) { slowSince = slowSince || t; if (t - slowSince > 6000) liteOn("fps " + Math.round(fps)); } else slowSince = 0;
    } else {
      if (F173) fastSince = 0; else if (!lowTier && fps > 40) { fastSince = fastSince || t; if (t - fastSince > 20000) { fastSince = 0; liteOff(); } } else fastSince = 0;
    }
  }
  // Settings > Video row (beside perf127's Graphics rows)
  let rowsDone = false;
  const rows = () => {
    if (rowsDone) return true; const R = W.slSettingsRows; if (!R || typeof R.add !== "function") return false; rowsDone = true;
    R.add("video", (B) => { const a = B.settings || set(); if (a.p163Lite === void 0) a.p163Lite = !0;
      const r = B.onoff ? B.onoff("p163Lite", "Low-End Boost", "When the game runs slow it lightens rain, the minimap and background work. Never lowers text or HUD readability.") : null;
      return r; });
    return true;
  };
  let rowTries = 0; const rowT = setInterval(() => { if (rows() || ++rowTries > 1200) clearInterval(rowT); }, 250); rows();
  setInterval(() => { if (F.lite && !liteAllowed()) liteOff(); }, 1000);

  // ---------------------------------------------------------------- 3. WebGL context loss / restore
  let glBound = null, restoreT = 0;
  const bindGL = () => {
    const r = SL() && SL().renderer, cv = r && r.domElement; if (!cv || cv === glBound || !cv.addEventListener) return !!cv; glBound = cv;
    cv.addEventListener("webglcontextlost", (e) => {
      try { e.preventDefault && e.preventDefault(); } catch (er) {}
      F.lost++; try { console.warn("[up163] WebGL context lost", snap()); } catch (er) {}
      toast("Graphics were reset by the browser. Recovering…", "warn");
      clearTimeout(restoreT); restoreT = setTimeout(() => { try { const rr = SL() && SL().renderer; rr && rr.forceContextRestore && rr.getContext && rr.getContext().isContextLost && rr.getContext().isContextLost() && rr.forceContextRestore(); } catch (er) {} }, 4000);
    }, false);
    cv.addEventListener("webglcontextrestored", () => {
      clearTimeout(restoreT); F.restored++;
      try { if (F173 && now() - F.re173 < 30000) throw 0; F.re173 = now(); const s = SL(), g = s && s.game, sc = g && g.scene; sc && sc.traverse && sc.traverse((o) => { const m = o.material; if (!m) return; for (const x of [].concat(m)) if (x) x.needsUpdate = true; }); } catch (er) {}
      try { console.warn("[up163] WebGL context restored"); } catch (er) {}
      lastTick = now(); try { typeof W.__slLoopKick163 === "function" && W.__slLoopKick163(); } catch (er) {}
      toast("Graphics recovered.", "good");
    }, false);
    return true;
  };
  let glTries = 0; const glT = setInterval(() => { if (bindGL() || ++glTries > 1200) clearInterval(glT); }, 250);
  setInterval(bindGL, 5000);
  apply();
})();
