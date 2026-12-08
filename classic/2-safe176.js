// up176f: freeze-proofing + automatic safe mode for Shinobi Legacy: Remastered (classic script, loads before beast173/perf163/blood164/sl2m1).
//  1. Main-loop guard: game.js catches an error thrown by the game update, the HUD update or a cutscene update and still draws the frame,
//     so one bad hook can no longer leave the picture stuck while the music plays (window.__slErr176). A cutscene that throws for 120
//     frames in a row (or a cutscene flag left on with no cutscene) is ended and play goes on.
//  2. Player position guard: a NaN/Infinity position (which freezes the camera on a blank or stuck picture) is put back to the last good spot.
//  3. World memory trim: while Low-End Boost or safe mode is on, the desktop overworld keeps chunks within 1100 instead of 1750
//     (about 40% of the GPU geometry). Chunks beyond view+150 were never drawn, so nothing visible changes (window.__slSR176).
//  4. Graphics lost and not back after 12 s: a small "Reload" button (saves first). Never reloads on its own.
//  5. Safe mode on the next boot when the last session did not close cleanly (no pagehide), the loop watchdog had to restart the
//     main loop, or the graphics were lost: Low-End Boost on, 3D cutscene models off (2D cutscenes), blood effects off, SL2 module 1
//     3D layer off. One quiet toast. Lasts this session only; a clean close returns to normal next time.
// Kill switches: localStorage.slSafe176 = "0" (nothing here runs; game.js behaves exactly like m232). localStorage.slSafe176 = "1" forces
// safe mode every boot. localStorage.slSafeAuto176 = "0" keeps the guards but never turns safe mode on automatically.
(function () {
  var W = typeof window !== "undefined" ? window : globalThis;
  if (W.__slSafe176) return;
  var LS = null; try { LS = W.localStorage || null; } catch (e) {}
  var get = function (k) { try { return LS ? LS.getItem(k) : null; } catch (e) { return null; } };
  var put = function (k, v) { try { LS && LS.setItem(k, v); } catch (e) {} };
  if (/^(0|off)$/i.test(get("slSafe176") || "")) { W.__slSafe176 = { v: "up176f", off: true }; return; }
  var now = function () { return W.performance && W.performance.now ? W.performance.now() : Date.now(); };
  var F = W.__slSafe176 = { v: "up176f", off: false, on: false, why: "", errs: 0, errU: 0, errH: 0, errC: 0, cineRun: 0, cineEnded: 0, lastErr: "", nanFix: 0, sr: 0, glLost: 0 };
  var DK = "slDirty176", NX = "slSafeNext176";
  var forced = get("slSafe176") === "1", auto = get("slSafeAuto176") !== "0";
  var dirty = get(DK), next = get(NX);
  if (forced) { F.on = true; F.why = "forced"; }
  else if (auto && next === "1") { F.on = true; F.why = "freeze or graphics loss last session"; }
  else if (auto && dirty && dirty !== "0") { F.on = true; F.why = "last session did not close cleanly"; }
  W.__slSafe176On = F.on;
  try { LS && LS.removeItem(NX); } catch (e) {}
  var markDirty = function () { put(DK, String(Date.now())); }, markClean = function () { put(DK, "0"); };
  markDirty();
  F.markBad = function (why) { F.bad = why; put(NX, "1"); };
  try {
    W.addEventListener && W.addEventListener("pagehide", markClean);
    W.addEventListener && W.addEventListener("beforeunload", markClean);
    var D = W.document; D && D.addEventListener && D.addEventListener("visibilitychange", function () { if (D.visibilityState === "hidden") markClean(); else markDirty(); });
  } catch (e) {}

  // ---------------------------------------------------------------- 1. main-loop guard (called from game.js R())
  var lastLog = -1e9;
  W.__slErr176 = function (e, where) {
    F.errs++; if (where === "update") F.errU++; else if (where === "hud") F.errH++; else F.errC++;
    F.lastErr = where + ": " + String(e && (e.stack || e.message) || e).slice(0, 300);
    var t = now(); if (t - lastLog > 10000) { lastLog = t; try { console.warn("[up176] frame error kept the picture going (" + where + ")", e); } catch (x) {} }
    if (where === "cine") { F.cineRun++; if (F.cineRun >= 120) endCine("cutscene errors"); }
  };
  W.__slOk176 = function () { F.cineRun = 0; };
  function endCine(why) {
    var s = W.SL; if (!s) return; F.cineRun = 0; F.cineEnded++; F.cineWhy = why;
    try { console.warn("[up176] ending a stuck cutscene: " + why); } catch (x) {}
    try { s.cine && typeof s.cine.end === "function" && s.cine.end(); } catch (x) {}
    if (s.cineActive) { s.cineActive = false; s.cine = null; }
    try { var inp = s.input; if (inp && s.playing && !s.menuOpen) inp.enabled = true; } catch (x) {}
  }
  // a cutscene flag left on with no cutscene object: game.js would throw every frame at s.cine.update
  var noCine = 0;
  setInterval(function () { var s = W.SL; if (s && s.playing && s.cineActive && !s.cine) { if (++noCine >= 2) { noCine = 0; endCine("flag left on"); } } else noCine = 0; }, 1000);

  // ---------------------------------------------------------------- 2. player position guard
  var good = null;
  setInterval(function () {
    try {
      var s = W.SL, g = s && s.game, p = g && g.player, q = p && p.pos; if (!q) return;
      if (isFinite(q.x) && isFinite(q.y) && isFinite(q.z)) { good = good || {}; good.x = q.x; good.y = q.y; good.z = q.z; good.g = g; return; }
      if (!good || good.g !== g) return;
      q.x = good.x; q.y = good.y + 0.5; q.z = good.z; F.nanFix++;
      try { p.vel && p.vel.set && p.vel.set(0, 0, 0); } catch (x) {}
      try { console.warn("[up176] player position was not a number; moved back to the last good spot"); } catch (x) {}
    } catch (e) {}
  }, 500);

  // ---------------------------------------------------------------- 3. world memory trim
  setInterval(function () { var v = (F.on || W.__slLite163) ? 1100 : 0; if (v !== F.sr) { F.sr = v; W.__slSR176 = v; } }, 1000);
  if (F.on) W.__slSR176 = F.sr = 1100;

  // ---------------------------------------------------------------- 4/5. watchdog + graphics loss feed the next boot
  var kicks0 = -1, lost0 = -1, btn = null, lostAt = 0;
  setInterval(function () {
    var P = W.__slFix163; if (!P) return;
    if (kicks0 < 0) { kicks0 = P.kicks || 0; lost0 = P.lost || 0; }
    if ((P.kicks || 0) > kicks0) { kicks0 = P.kicks; F.markBad("loop restarted"); }
    if (!F.bad) { var L = W.__slLong163 || [], n = 0; for (var i = 0; i < L.length; i++) if (L[i] && L[i].playing && !L[i].menu && L[i].ms > 1500) n++; if (n >= 3) F.markBad("long frames while playing"); }
    if (F.errs >= 60 && !F.bad) F.markBad("frame errors");
    if ((P.lost || 0) > lost0) { lost0 = P.lost; F.glLost++; F.markBad("graphics lost"); lostAt = now(); }
    var r = W.SL && W.SL.renderer, gl = null; try { gl = r && r.getContext && r.getContext(); } catch (e) {}
    var dead = !!(gl && gl.isContextLost && gl.isContextLost());
    if (dead && lostAt && now() - lostAt > 12000 && !btn) showReload();
    if (!dead && btn) { try { btn.remove(); } catch (e) {} btn = null; lostAt = 0; }
  }, 1000);
  function showReload() {
    var D = W.document; if (!D || !D.body || !D.createElement) return;
    btn = D.createElement("button"); btn.className = "sl176Reload"; btn.textContent = "Graphics stopped. Tap to save and reload";
    btn.style.cssText = "position:fixed;left:50%;top:40%;transform:translateX(-50%);z-index:100000;font:700 16px/1.3 system-ui,sans-serif;padding:14px 20px;border-radius:12px;border:1px solid #f0c060;background:#1a1410;color:#ffe2a0;cursor:pointer";
    btn.addEventListener("click", function () { try { W.SL && typeof W.SL.saveNow === "function" && W.SL.saveNow(); } catch (e) {} setTimeout(function () { try { W.location.reload(); } catch (e) {} }, 800); });
    D.body.appendChild(btn);
  }

  // ---------------------------------------------------------------- 5. safe mode extras: Low-End Boost on, one toast
  if (F.on) {
    var tries = 0, t = setInterval(function () {
      var P = W.__slFix163; tries++;
      if (P && typeof P.liteOn === "function" && W.SL && W.SL.playing) {
        clearInterval(t); try { P.liteOn("safe mode"); } catch (e) {}
        var day = new Date().toISOString().slice(0, 10);
        if (get("slSafeToast176") !== day) { put("slSafeToast176", day); try { P.toast && P.toast("Safe mode: the last session froze or closed suddenly, so effects are lighter this time. Back to normal next time.", "good"); } catch (e) {} }
      } else if (tries > 2400) clearInterval(t);
    }, 250);
  }
})();
