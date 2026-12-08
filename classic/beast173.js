/* up173 beast173.js: the one source of truth for "this character's tailed beast is gone" (Final Sacrifice, up157).
 A character is a former vessel when any of these says so:
   - the save: profile.s157 = { designation: "Former Jinchuriki", former, at } (written by sac157 applySacrifice / reconcile)
   - the server: SLSac157.S.me.vessel (srv205 S157_view) with no restore waiting
   - this browser: localStorage slBeast173_lost[<character key>] (survives a reload and a "Use cloud" overwrite)
 While a character is a former vessel, nothing may seal a beast into it again. game.js, sac157, realm2 and mpx call
 BEAST173.guard / block / isLost before every beast write. Exactly two ways bring a beast back, both through restore():
   1. "quest": Project: Second Dawn finished on the server (srv205 restore record by "up158"), applied by sac157.
   2. "owner": the owner's own command (/unlockall Nine-Tails re-grant, /givebeast <beast>, sealBeast) run through the
      owner code / owner panel (SLOwnerAuth unlocked or __slOwnerPass), the owner's remote edit (_4, owner-signed on the
      server), or srv205's owner sacrifice_rollback (restore record by "owner").
 Kill switch: localStorage.slBeast173 = "0" (or window.__slBeast173 = false before load) = the m231 behaviour.
 It also draws the two loss cinematics with the real models (cine3d): the player (Rn) and the beast (Rb / sr), light
 three.js on top of the existing 2D canvas, never on Low quality or Low-End Boost, 2D only on any error. */
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : globalThis;
  if (W.BEAST173 && W.BEAST173.VER) return;
  var VER = "up173.1", KEY = "slBeast173_lost", DESIG = "Former Jinchuriki";
  var stats = { checks: 0, lost: 0, stripped: 0, blocked: {}, restores: {}, refused: {}, saves: 0, cleaned: 0, cine3d: 0, cine3dFail: 0, cine2d: 0, errors: 0, lastErr: "" };
  var ownerDepth = 0, cache = { pr: null, t: 0, v: false }, dirty = false, inGuard = false, toastT = 0;
  function err(e) { stats.errors++; try { stats.lastErr = String(e && e.message || e).slice(0, 200); } catch (x) {} }
  function ls(k) { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { W.localStorage && W.localStorage.setItem(k, v); } catch (e) {} }
  function killed() { if (W.__slBeast173 === false) return true; var v = ls("slBeast173"); return v === "0" || v === "off"; }
  function now() { return Date.now(); }
  function prof() { try { return (W.SL && W.SL.profile) || null; } catch (e) { return null; } }
  function keyOf(pr) { if (!pr) return ""; return pr.created ? "c" + pr.created : "n" + String(pr.name || "?"); }
  function rec() { try { var o = JSON.parse(ls(KEY) || "null"); if (o && typeof o === "object") { o.lost = o.lost || {}; o.ok = o.ok || {}; return o; } } catch (e) {} return { v: 1, lost: {}, ok: {} }; }
  function wrec(o) { lsSet(KEY, JSON.stringify(o)); }
  function sacMe() { try { var s = W.SLSac157; return (s && s.S && s.S.me) || null; } catch (e) { return null; } }
  function invalidate() { cache.pr = null; cache.t = 0; }
  function mark(pr, beast, at) {
    var k = keyOf(pr); if (!k) return; var R = rec(), L = R.lost[k];
    if (L && L.at === (at || 0) && L.beast === (beast || L.beast)) return;
    R.lost[k] = { beast: beast || (L && L.beast) || null, at: at || (L && L.at) || 0, t: now() };
    if (R.ok[k] && R.ok[k].at !== R.lost[k].at) delete R.ok[k];
    wrec(R);
  }
  function calc(pr) {
    var k = keyOf(pr), R = rec(), ok = R.ok[k] || null, s = pr.s157;
    if (s && typeof s === "object" && s.designation && s.former) { if (!(ok && ok.at === (s.at || 0))) { mark(pr, s.former, s.at || 0); return true; } }
    var me = sacMe();
    if (me && me.vessel && !me.restore) { var fat = (me.former && me.former.at) || 0; if (!(ok && ok.at === fat)) { mark(pr, me.former && me.former.beast, fat); return true; } }
    var L = R.lost[k]; if (L) return !(ok && ok.at === L.at);
    return false;
  }
  function isLost(pr) {
    if (killed()) return false; pr = pr || prof(); if (!pr || typeof pr !== "object") return false;
    var t = now(); if (cache.pr === pr && t - cache.t < 300 && t >= cache.t) return cache.v;
    stats.checks++; var v = false; try { v = calc(pr); } catch (e) { err(e); }
    cache.pr = pr; cache.t = t; cache.v = v; if (v) stats.lost++; return v;
  }
  function former(pr) { pr = pr || prof(); if (!pr) return null; var s = pr.s157, L = rec().lost[keyOf(pr)], me = sacMe();
    return (s && s.former) || (L && L.beast) || (me && me.former && me.former.beast) || null; }
  function endCloak() { try { var g = W.SL && W.SL.game, P = g && g.powers; if (!P) return; P.cloak = !1; if (P.form && typeof P.endForm === "function") P.endForm(!1); } catch (e) { err(e); } }
  function save() { try { if (typeof W.__SL2saveProfile === "function") W.__SL2saveProfile(); else if (W.SL && typeof W.SL.saveNow === "function") W.SL.saveNow(!1); stats.saves++; } catch (e) { err(e); } }
  // strips a beast that came back by any unsanctioned way; returns true when the character is a former vessel
  function guard(pr) {
    pr = pr || prof(); if (!pr || !isLost(pr)) return false; if (inGuard) return true; inGuard = true;
    try {
      var p = pr.powers;
      if (p && p.beast) { p.beast = null; p.sync = 0; stats.stripped++; dirty = true; endCloak(); }
      if (!(pr.s157 && typeof pr.s157 === "object" && pr.s157.designation)) { var L = rec().lost[keyOf(pr)] || {}; pr.s157 = { designation: DESIG, former: (pr.s157 && pr.s157.former) || L.beast || former(pr), at: L.at || (pr.s157 && pr.s157.at) || 0, v: "up173" }; dirty = true; }
    } catch (e) { err(e); } finally { inGuard = false; }
    return true;
  }
  function toast(text) { try { var t = now(); if (t - toastT < 2500) return; toastT = t; var c = W.__SL2cctx && W.__SL2cctx(); if (c && c.bus && c.bus.emit) c.bus.emit("toast", { text: text, kind: "warn" }); } catch (e) {} }
  // true = this beast write is refused (the character is a former vessel)
  function block(what, pr) {
    if (!isLost(pr)) return false; stats.blocked[what] = (stats.blocked[what] | 0) + 1;
    toast("Your vessel is empty. Only Project: Second Dawn (or the owner) can bring your partner back."); guard(pr); return true;
  }
  function isOwner() {
    if (ownerDepth > 0) return true;
    try { if (W.SLOwnerAuth && typeof W.SLOwnerAuth.unlocked === "function" && W.SLOwnerAuth.unlocked()) return true; } catch (e) {}
    return W.__slOwnerPass === 1;
  }
  function withOwner(fn) { ownerDepth++; try { return fn(); } finally { ownerDepth--; } }
  // the only way back. reason "quest" (Second Dawn) or "owner"; o.server = the server already decided (restore record)
  function restore(reason, pr, o) {
    if (killed()) return null; o = o || {};
    if (reason !== "quest" && reason !== "owner") { stats.refused[reason] = (stats.refused[reason] | 0) + 1; return null; }
    if (reason === "owner" && !o.server && !isOwner()) { stats.refused.nonowner = (stats.refused.nonowner | 0) + 1; return null; }
    pr = pr || prof(); if (!pr) return null;
    var k = keyOf(pr), R = rec(), L = R.lost[k], s = pr.s157, me = sacMe();
    var b = former(pr), at = (s && s.designation && s.at) || (L && L.at) || (me && me.former && me.former.at) || 0;
    if (me && me.former && me.vessel && !me.restore) at = me.former.at || at;   // the server record stays "sacrificed" after a local owner restore
    R.ok[k] = { at: at, by: reason, t: now(), srv: o.server ? 1 : 0 }; delete R.lost[k]; wrec(R);
    if (s && typeof s === "object") s.designation = "";
    stats.restores[reason] = (stats.restores[reason] | 0) + 1; invalidate(); dirty = true;
    return b || "ninetails";
  }
  function okFor(me) { if (killed() || !me) return false; var pr = prof(); if (!pr) return false; var ok = rec().ok[keyOf(pr)]; return !!(ok && me.former && ok.at === (me.former.at || 0)); }
  // a cloud save about to overwrite a slot: keep the beast out of it when that character is a former vessel here
  function cleanJson(str) {
    if (killed()) return str;
    try { var d = JSON.parse(str); if (!d || typeof d !== "object") return str; var k = keyOf(d), R = rec(), L = R.lost[k], ok = R.ok[k], cur = prof();
      var lost = (L && !(ok && ok.at === L.at)) || (cur && keyOf(cur) === k && isLost(cur)) || !!(d.s157 && d.s157.designation && d.s157.former && !(ok && ok.at === (d.s157.at || 0)));
      if (!lost) return str; d.powers = d.powers || {}; if (d.powers.beast) { d.powers.beast = null; d.powers.sync = 0; }
      if (!(d.s157 && d.s157.designation)) d.s157 = { designation: DESIG, former: (L && L.beast) || (cur && former(cur)) || null, at: (L && L.at) || 0, v: "up173" };
      stats.cleaned++; return JSON.stringify(d); } catch (e) { err(e); return str; }
  }
  function tick() { if (killed()) return; try { var pr = prof(); if (pr) guard(pr); if (dirty) { dirty = false; save(); } } catch (e) { err(e); } }

  /* ---------------- the loss cinematics with the real models (three.js on top of the 2D canvas) */
  function liteNow() {
    try { if (W.__slLite163 || W.__slSafe176On) return true; var s = W.SL; if (s && s.game && s.game.quality === "low") return true; if (s && s.settings && (s.settings.quality === "low" || s.settings.p163Lite === true)) return true; } catch (e) {}
    return ls("slCine173") === "2d";
  }
  var ease = function (x) { return x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x); };
  var POSE0 = { bY: 0, bX: 0, bZ: 0, tX: 0, tY: 0, tZ: 0, hX: 0, hY: 0, hZ: 0, lA: 0, lAz: 0, lE: 0, lEz: 0, rA: 0, rAz: 0, rE: 0, rEz: 0, lL: 0, rL: 0, lK: 0, rK: 0, shZ: 0, shY: 0, sway: 0, sq: 1 };
  function kit() { try { return typeof W.__SL173kit === "function" ? W.__SL173kit() : null; } catch (e) { return null; } }
  function fitH(T, root, want, fallback) {
    var h = fallback; try { if (T.Box3) { var b = new T.Box3().setFromObject(root); var hh = b.max.y - b.min.y; if (hh > 0.01 && isFinite(hh)) h = hh; } } catch (e) {}
    return want / Math.max(0.01, h);
  }
  function disposeTree(o) { try { o.traverse(function (m) { if (m.geometry && m.geometry.dispose) m.geometry.dispose(); var mt = m.material; if (mt) (Array.isArray(mt) ? mt : [mt]).forEach(function (x) { if (x.map && x.map.dispose) x.map.dispose(); x.dispose && x.dispose(); }); }); } catch (e) {} }
  // host: the 2D cinematic canvas. Returns null (stay 2D) when off, lite or anything fails.
  function cine3d(host, beast, kind) {
    if (killed() || !host || liteNow()) { stats.cine2d++; return null; }
    var K = kit(); if (!K || !K.T3 || !K.Rn) { stats.cine2d++; return null; }
    var T = K.T3, cv = null, R = null;
    try {
      var D = host.ownerDocument || W.document; cv = D.createElement("canvas"); cv.className = "b173cv"; cv.setAttribute("aria-hidden", "true");
      if (cv.style) { cv.style.pointerEvents = "none"; }
      if (host.after) host.after(cv); else host.parentNode.insertBefore(cv, host.nextSibling);
      var coarse = false; try { coarse = W.matchMedia && W.matchMedia("(pointer: coarse)").matches; } catch (e) {}
      R = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: false, powerPreference: "low-power", preserveDrawingBuffer: false });
      R.setPixelRatio(Math.min(W.devicePixelRatio || 1, coarse ? 1 : 1.25)); R.setClearColor(0, 0);
      var sc = new T.Scene(), cam = new T.OrthographicCamera(-500, 500, 281, -281, 1, 5000); cam.position.set(0, 0, 1000); cam.lookAt(0, 0, 0);
      var glow = kind && kind.glow ? kind.glow : 0xffb070;
      sc.add(new T.HemisphereLight ? new T.HemisphereLight(0xbfd0ff, 0x201820, 1.1) : new T.AmbientLight(0xffffff, 0.9));
      var key = new T.DirectionalLight(glow, 1.3); key.position.set(300, 500, 600); sc.add(key);
      if (T.AmbientLight) sc.add(new T.AmbientLight(0xffffff, 0.35));
      // the player: the real character model from the save
      var pr = prof() || {}, ap = Object.assign({}, K.NT || {}, pr.appearance || {}, { village: pr.village, rogue: pr.rogue ? 1 : 0 });
      var P = null; try { P = K.Rn(ap, { outline: false }); } catch (e) { P = K.Rn(Object.assign({}, K.NT || {}), { outline: false }); }
      var pp = P.parts || {}; if (pp.blob) pp.blob.visible = false; if (pp.kunai) pp.kunai.visible = false;
      var pG = new T.Group(); pG.add(P.root); sc.add(pG); var pS = fitH(T, P.root, 1, 1.8);
      var sh = null; try { sh = [pp.armL.sh.position.clone(), pp.armR.sh.position.clone()]; } catch (e) {}
      // the beast: the game's own beast model (bx when loaded, else the classic rig)
      var Bm = null; try { Bm = K.Rb ? K.Rb(beast, true) : K.sr(beast); } catch (e) { Bm = K.sr ? K.sr(beast) : null; }
      var bG = new T.Group(); if (Bm && Bm.root) { Bm.root.scale.setScalar(1); bG.add(Bm.root); } sc.add(bG);
      var bS = Bm && Bm.root ? fitH(T, Bm.root, 1, Bm.height || 16) : 1, mats = [];
      if (Bm && Bm.root) Bm.root.traverse(function (m) { if (m.isMesh && m.material && !Array.isArray(m.material)) { var c = m.material.clone(); c.transparent = true; m.material = c; mats.push([c, c.opacity == null ? 1 : c.opacity]); } });
      var lastPose = "", lastBp = "", bumped = false, lastT = -1, t0 = now(), dead = false, w0 = 0, h0 = 0;
      stats.cine3d++;
      var api = {
        cv: cv,
        // o: { w, h, cam:{x,y,z}, px, py, ps, pose, k, bx, by, bs, ba, bpose, bump, vis }  (2D scene units, y down)
        update: function (o) {
          if (dead) return false;
          try {
            var w = o.w | 0, h = o.h | 0; if (w < 2 || h < 2) return true;
            if (w !== w0 || h !== h0) { w0 = w; h0 = h; R.setSize(w / Math.max(1, W.devicePixelRatio || 1), h / Math.max(1, W.devicePixelRatio || 1), false); }
            var c = o.cam || { x: 500, y: 281, z: 1 }, s = Math.min(w / 1000, h / 562) * (c.z || 1), hw = w / 2 / s, hh = h / 2 / s;
            cam.left = c.x - hw; cam.right = c.x + hw; cam.top = -(c.y - hh); cam.bottom = -(c.y + hh); cam.updateProjectionMatrix();
            var dt = lastT < 0 ? 0.016 : Math.min(0.1, Math.max(0, (o.t || 0) - lastT)); lastT = o.t || 0;
            // player
            var ph = 130 * (o.ps || 1.15); pG.scale.setScalar(ph * pS); pG.position.set(o.px, -o.py, 0);
            var pose = o.pose || "stand"; pG.rotation.set(0, 0, 0); P.root.rotation.set(0, 0.95, 0); P.root.position.set(0, 0, 0);
            if (pose === "lie") { P.root.rotation.set(0, 0, Math.PI / 2); P.root.position.set(-0.25, 0.12, 0); }
            else if (pose === "faint") { var fk = Math.min(1, o.k || 0); P.root.rotation.set(0, 0.6, fk * Math.PI / 2 * 0.95); P.root.position.set(-0.25 * fk, 0.12 * fk, 0); }
            if (K.Xb && sh) {
              var base = {}; try { base = K.I4 ? K.I4(o.t || 0) : {}; } catch (e) {} var q = Object.assign({}, POSE0, base);
              if (pose === "kneel" || pose === "rise") { var kn = pose === "kneel" ? 1 : 1 - (o.k || 0) * 0.5; try { Object.assign(q, K.HT ? K.HT(kn) : {}); } catch (e) {} q.hX = 0.45 * kn; q.lA = -0.9; q.rA = -0.9; q.lE = -0.9; q.rE = -0.9; }
              else if (pose === "fist") { var fz = Math.min(1, o.k || 0); q.rA = -1.55 * fz; q.rE = -0.15 * fz; q.tY = 0.15 * fz; }
              else if (pose === "faint" || pose === "lie") { q.lA = 0.2; q.rA = 0.2; q.hX = 0.3; }
              K.Xb(P, q, sh, pose === lastPose ? dt : 1); lastPose = pose;
            }
            // beast
            var ba = Math.max(0, Math.min(1, o.ba || 0)); bG.visible = ba > 0.02 && !!(Bm && Bm.root);
            if (bG.visible) {
              bG.scale.setScalar(300 * (o.bs || 0.95) * bS); bG.position.set(o.bx || 640, -(o.by || 380), -40); Bm.root.rotation.set(0, -0.85, 0);
              for (var i = 0; i < mats.length; i++) mats[i][0].opacity = mats[i][1] * ba;
              var bp = o.bpose || "stand"; if (bp !== lastBp) { lastBp = bp; if (bp === "bump") { if (!bumped && Bm.bump) { bumped = true; Bm.bump(); } } else if (Bm.setPose) Bm.setPose(bp); }
              if (Bm.animate) Bm.animate(dt, (now() - t0) / 1000, {});
            }
            if (cv.style) cv.style.opacity = String(Math.max(0, Math.min(1, o.vis == null ? 1 : o.vis)));
            R.render(sc, cam); return true;
          } catch (e) { err(e); stats.cine3dFail++; api.dispose(); return false; }
        },
        dispose: function () {
          if (dead) return; dead = true;
          try { disposeTree(sc); } catch (e) {}
          try { R.dispose(); R.forceContextLoss && R.forceContextLoss(); } catch (e) {}
          try { cv.remove ? cv.remove() : cv.parentNode && cv.parentNode.removeChild(cv); } catch (e) {}
        },
        get dead() { return dead; }
      };
      return api;
    } catch (e) {
      err(e); stats.cine3dFail++; try { R && R.dispose(); R && R.forceContextLoss && R.forceContextLoss(); } catch (x) {} try { cv && (cv.remove ? cv.remove() : cv.parentNode && cv.parentNode.removeChild(cv)); } catch (x) {}
      return null;
    }
  }
  // sac157 farewell: 2D drawFrame result -> model placement (same scene units as the 2D figures)
  function farewellArgs(r, T, t, w, h) {
    var ph = r.ph, o = { w: w, h: h, t: t, cam: r.cam, vis: 1, ba: 0 };
    var s01 = function (a) { return ease((t - a[0]) / (a[1] - a[0])); };
    if (ph === "faint") { o.px = 500; o.py = 372; o.ps = 1.3; o.pose = "faint"; o.k = s01(T.faint); o.vis = 1 - ease((t - 3.5) / 2.5); return o; }
    if (ph === "after" || ph === "end") { var u = t - T.after[0]; o.px = 470; o.py = 380; o.ps = 1.4; o.pose = u > 7 ? "kneel" : u > 4 ? "rise" : "lie"; o.k = Math.min(1, Math.max(0, (u - 4) / 3)); o.vis = (1 - (r.lid || 0)) * (r.overlay == null ? 1 : r.overlay); return o; }
    var ar = s01(T.arrive); o.bx = ph === "arrive" ? 1000 - 360 * ar : 640; o.by = 380; o.bs = 0.95; o.ba = r.beastA;
    o.px = 340; o.py = 380; o.ps = 1.15; o.pose = r.playerPose || "stand"; o.k = ph === "bump" ? s01([T.bump[0], T.bump[0] + 3]) : ph === "fade" ? 1 : 0;
    o.bpose = ph === "bump" && t > T.bump[0] + 2 ? "bump" : ph === "fade" ? "sit" : "stand";
    var inK = 1 - s01([T.arrive[0], T.arrive[0] + 2]), outK = ph === "fade" ? s01([T.fade[1] - 2, T.fade[1]]) : 0; o.vis = 1 - Math.max(inK, outK);
    return o;
  }
  // dawn158 reunion: rdraw result -> model placement (fixed wide camera)
  function reunionArgs(r, T, t, w, h) {
    var ph = r.ph, s01 = function (a) { return ease((t - a[0]) / (a[1] - a[0])); };
    var bump = ph === "bump" ? s01([T.bump[0], T.bump[0] + 3]) : ph === "dawn" || ph === "back" ? 1 : 0;
    var fadeIn = 1 - s01([0, 2]), fadeOut = ph === "back" ? s01(T.back) : 0;
    return { w: w, h: h, t: t, cam: { x: 500, y: 281, z: 1 }, px: 340, py: 380, ps: 1.15, pose: ph === "bump" || ph === "dawn" ? "fist" : "stand", k: bump,
      bx: 640, by: 380, bs: 0.95, ba: r.beastA, bpose: ph === "gather" && r.beastA < 0.6 ? "lie" : ph === "bump" && t > T.bump[0] + 2 ? "bump" : ph === "dawn" || ph === "back" ? "sit" : "stand",
      vis: 1 - Math.max(fadeIn, fadeOut) };
  }

  W.BEAST173 = { VER: VER, KEY: KEY, stats: stats, killed: killed, on: function () { return !killed(); }, isLost: isLost, former: former, guard: guard, block: block,
    isOwner: isOwner, withOwner: withOwner, restore: restore, okFor: okFor, cleanJson: cleanJson, tick: tick, keyOf: keyOf,
    cine3d: cine3d, farewellArgs: farewellArgs, reunionArgs: reunionArgs, liteNow: liteNow, _rec: rec, _invalidate: invalidate };
  try { setInterval(tick, 1000); } catch (e) {}
})();
