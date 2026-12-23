/* sl2gfx269.js - SL2 m269: performance pass + one graphics setting (Auto / Low / Medium / High).
   Classic script, loaded after perf127_core.js and perf163.js (it drives them, it does not replace them).
   Does NOTHING unless the SL2 switch is open:
     open = server flag sl2Open === true (window.__slServer, filled from /api/status), or the owner preview
     localStorage.slM269 = "1" together with an owner pass (window.__slOwnerPass / SLOwnerAuth / slSL2m2Owner).
   Kill switch: localStorage.slM269 = "0" or window.__slM269 = false (also turns sl2boss269.js off).

   What it adds while open:
   1. Graphics setting "Graphics (SL2)": Auto / Low / Medium / High in Settings > Video. It merges the older modes:
      perf127 presets (auto/low/medium/high/ultra/custom), the dk auto tier and perf163's Low-End Boost.
      Low/Medium/High pick the matching perf127 preset; Auto starts at the device recommendation and steps one tier
      down after 5 s under 80 % of the target FPS, and back up after 25 s at 95 %+ (12 s cooldown between steps).
      Low also turns on perf163's Low-End Boost and puts the old simple boss meshes back.
      Old saves: p127Preset ultra/custom -> High, auto -> Auto, others keep their tier. Stored as settings.sl2Gfx.
   2. Instancing: repeated static props (same geometry + material, 6 or more, not moving for 3 samples over 2 s) are
      redrawn as one InstancedMesh per (geometry, material, 64 m cell, parent chunk). Originals stay in the scene,
      hidden, so colliders and game logic are untouched. A batch dissolves at once if any of its objects moves, is
      removed, or the game shows it again; objects that ever do that are never batched again. Built in small time
      slices (<= 2 ms a frame) so it never causes a hitch.
   3. Distance LOD for batches (Low 220 m, Medium 380 m, High 600 m) and frustum culling per batch (cells keep the
      bounding spheres small). Small props stop casting shadows on Low and Medium.
   4. Texture work: anisotropy capped per tier (1 / 4 / 8), a cached lazy texture loader for new SL2 content
      (SL2Gfx269.tex(url)), and a list of oversized textures (> 2048 px) for the report.
   5. Object pools (SL2Gfx269.pool) for projectiles and effects in new SL2 code; the boss models use one Points object
      per boss with positions updated in place (no per-frame allocation).
   6. Leak watchdog every 2 s: draw calls, triangles, geometries, textures, scene objects, enemies, boss hazards and
      window/document listeners; warns on steady growth. Owner overlay toggled with F8 (keyboard only).
   7. SL2Gfx269.bench(seconds) measures draw calls / triangles / FPS with instancing off, then on, in the live game.
   Never touches saves, the server, multiplayer, or the root index.html. */
(function (G) {
  "use strict";
  if (G.SL2Gfx269) return;
  var VERSION = "m269-gfx-1";
  var TIERS = ["low", "medium", "high"];
  var VIEW = { low: 220, medium: 380, high: 600 }, ANISO = { low: 1, medium: 4, high: 8 };
  function lsg(k) { try { return G.localStorage ? G.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function lss(k, v) { try { G.localStorage && G.localStorage.setItem(k, v); } catch (e) {} }
  function now() { return G.performance && G.performance.now ? G.performance.now() : Date.now(); }

  /* ------------------------------------------------------------------ gate */
  function killed() { return G.__slM269 === false || lsg("slM269") === "0"; }
  function owner() {
    if (lsg("slSL2m2Owner") === "1") return true;
    try { if (G.__slOwnerPass === 1 || G.__slOwnerPass === true) return true; } catch (e) {}
    try { var a = G.SLOwnerAuth; if (a && typeof a.unlocked === "function" && a.unlocked() === true) return true; } catch (e) {}
    return false;
  }
  function open() {
    if (killed()) return false;
    try { var s = G.__slServer; if (s && s.sl2Open === true) return true; } catch (e) {}
    return lsg("slM269") === "1" && owner();
  }

  /* ------------------------------------------------------------------ pure parts (tested in Node) */
  // migration of the older graphics modes into one value
  function migrate(s) {
    if (s && /^(auto|low|medium|high)$/.test(s.sl2Gfx)) return s.sl2Gfx;
    var p = s && s.p127Preset;
    if (p === "low" || p === "medium" || p === "high") return p;
    if (p === "ultra" || p === "custom") return "high";
    if (s && s.quality === "low") return "low";
    return "auto";
  }
  // Auto governor: feed it the measured FPS twice a second; it returns -1 / 0 / +1 (tier step)
  function makeGovernor(o) {
    o = o || {}; var downAfter = o.downAfter || 5, upAfter = o.upAfter || 25, cool = o.cooldown || 12;
    var S = { low: 0, good: 0, cd: o.warmup == null ? 4 : o.warmup, steps: 0 };
    S.feed = function (dt, fps, target, active) {
      if (!active || !(fps > 0) || dt > 1) { S.low = 0; S.good = 0; return 0; }
      if (S.cd > 0) { S.cd -= dt; return 0; }
      if (fps < target * .8) { S.low += dt; S.good = 0; } else if (fps >= target * .95) { S.good += dt; S.low = Math.max(0, S.low - dt); } else { S.good = 0; S.low = Math.max(0, S.low - dt * .5); }
      if (S.low >= downAfter) { S.low = 0; S.good = 0; S.cd = cool; S.steps++; return -1; }
      if (S.good >= upAfter) { S.low = 0; S.good = 0; S.cd = cool; S.steps++; return 1; }
      return 0;
    };
    return S;
  }
  function stepTier(t, d, cap) { var i = TIERS.indexOf(t); if (i < 0) i = 1; var c = TIERS.indexOf(cap || "high"); i = Math.max(0, Math.min(c < 0 ? 2 : c, i + d)); return TIERS[i]; }
  // generic pool: get() returns a pooled or new object, put(o) gives it back (reset runs on put)
  function pool(make, reset, max) {
    var free = [], P = { made: 0, reused: 0, live: 0, max: max || 64 };
    P.get = function () { var o = free.pop(); if (o) P.reused++; else { o = make(); P.made++; } P.live++; return o; };
    P.put = function (o) { if (!o) return; P.live = Math.max(0, P.live - 1); try { reset && reset(o); } catch (e) {} if (free.length < P.max) free.push(o); };
    P.size = function () { return free.length; };
    return P;
  }
  // grouping plan for instancing (works on any object with the fields below)
  function groupKey(o, cell) {
    var p = o.matrixWorld && o.matrixWorld.elements, x = p ? p[12] : 0, z = p ? p[14] : 0;
    var top = o.parent; while (top && top.parent && top.parent.parent) top = top.parent; // ancestor right under the scene
    return o.geometry.uuid + "|" + o.material.uuid + "|" + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + "|" + Math.floor(x / cell) + "," + Math.floor(z / cell) + "|" + (top ? top.uuid : "");
  }
  function candidate(o, maxVerts) {
    if (!o || !o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible || !o.geometry || !o.material) return false;
    if (Array.isArray(o.material) || o.material.transparent || o.morphTargetInfluences) return false;
    var u = o.userData || {}; if (u.sl2b269 || u.sl2inst || u.noInst269 || u.dyn) return false;
    var pos = o.geometry.attributes && o.geometry.attributes.position; if (pos && pos.count > (maxVerts || 6000)) return false;
    return true;
  }
  function effVisible(o) { var p = o.parent; while (p) { if (p.visible === false) return false; p = p.parent; } return true; }
  function sameMat(a, b) { if (!a || !b) return false; var x = a.elements, y = b.elements; for (var i = 0; i < 16; i++) if (Math.abs(x[i] - y[i]) > 1e-5) return false; return true; }

  /* ------------------------------------------------------------------ instancer (live) */
  function makeInstancer(T, scene, o) {
    o = o || {};
    var CELL = o.cell || 64, MIN = o.min || 6, BUDGET = o.budget || 2;
    var I = { batches: [], obs: new Map(), never: new WeakSet(), st: { built: 0, dissolved: 0, hidden: 0, scans: 0, merged: 0 }, phase: "collect", queue: [], enabled: true };
    // 1) collect candidates (sliced), 2) observe 3 samples, 3) build batches
    var stack = [], samples = 0, lastSample = 0;
    function collect(t0) {
      if (!stack.length) stack.push(scene);
      while (stack.length && now() - t0 < BUDGET) {
        var x = stack.pop(); if (!x) continue;
        if (x.userData && (x.userData.sl2b269 || x.userData.noInst269)) continue;
        if (x !== scene && candidate(x) && !I.never.has(x) && !x.userData.sl2inst) I.obs.set(x, { m: x.matrixWorld.clone(), ok: 1 });
        var ch = x.children; for (var i = 0; i < ch.length; i++) stack.push(ch[i]);
      }
      if (!stack.length) { I.phase = "observe"; samples = 0; lastSample = now(); }
    }
    function observe() {
      if (now() - lastSample < 700) return; lastSample = now(); samples++;
      I.obs.forEach(function (r, x) { if (!x.parent || !x.visible || !sameMat(r.m, x.matrixWorld)) { I.obs.delete(x); if (x.parent) I.never.add(x); } });
      if (samples >= 3) { I.phase = "build"; var groups = new Map(); I.obs.forEach(function (r, x) { var k = groupKey(x, CELL), L = groups.get(k); if (!L) groups.set(k, L = []); L.push(x); }); I.obs.clear(); I.queue = []; groups.forEach(function (L) { if (L.length >= MIN) I.queue.push(L); }); }
    }
    function build(t0) {
      while (I.queue.length && now() - t0 < BUDGET) {
        var L = I.queue.pop(), a = L[0];
        try {
          var im = new T.InstancedMesh(a.geometry, a.material, L.length);
          for (var i = 0; i < L.length; i++) { im.setMatrixAt(i, L[i].matrixWorld); }
          im.instanceMatrix.needsUpdate = true; im.castShadow = a.castShadow; im.receiveShadow = a.receiveShadow; im.userData.sl2inst = 1; im.userData.noInst269 = 1; im.name = "sl2inst269";
          if (typeof im.computeBoundingSphere === "function") { im.computeBoundingSphere(); im.frustumCulled = true; } else im.frustumCulled = false;
          var cx = 0, cz = 0; for (var j = 0; j < L.length; j++) { cx += L[j].matrixWorld.elements[12]; cz += L[j].matrixWorld.elements[14]; }
          var b = { im: im, items: L, mats: L.map(function (x) { return x.matrixWorld.clone(); }), cx: cx / L.length, cz: cz / L.length, anc: a.parent, far: false };
          scene.add(im);
          for (var k = 0; k < L.length; k++) { L[k].visible = false; L[k].userData.sl2inst = b; }
          I.batches.push(b); I.st.built++; I.st.merged += L.length;
        } catch (e) { for (var q = 0; q < L.length; q++) I.never.add(L[q]); }
      }
      if (!I.queue.length) I.phase = "idle";
    }
    function dissolve(b, why) {
      var i = I.batches.indexOf(b); if (i >= 0) I.batches.splice(i, 1);
      try { b.im.parent && b.im.parent.remove(b.im); b.im.dispose && b.im.dispose(); } catch (e) {}
      for (var k = 0; k < b.items.length; k++) { var x = b.items[k]; if (x.userData) delete x.userData.sl2inst; if (why === "moved" || why === "shown") I.never.add(x); if (x.parent && why !== "shown") x.visible = true; }
      I.st.dissolved++;
    }
    var checkI = 0, lastCheck = 0, idleT = 0;
    I.tick = function (camPos, view) {
      var t0 = now();
      if (!I.enabled) return;
      if (I.phase === "collect") collect(t0); else if (I.phase === "observe") observe(); else if (I.phase === "build") build(t0);
      else if (t0 - idleT > 15000) { idleT = t0; I.phase = "collect"; } // pick up newly streamed chunks
      // visibility: follow the parent chunk, distance LOD
      for (var i = 0; i < I.batches.length; i++) {
        var b = I.batches[i], vis = !b.anc || effVisible(b.items[0]) && b.anc.visible !== false;
        if (camPos) { var dx = b.cx - camPos.x, dz = b.cz - camPos.z; b.far = dx * dx + dz * dz > view * view; }
        b.im.visible = vis && !b.far; if (!b.im.visible) I.st.hidden++;
      }
      // integrity check, a few batches per call
      if (t0 - lastCheck > 250 && I.batches.length) {
        lastCheck = t0;
        for (var n = 0; n < 4 && I.batches.length; n++) {
          checkI = (checkI + 1) % I.batches.length; var c = I.batches[checkI], why = null;
          for (var m = 0; m < c.items.length; m++) { var x = c.items[m]; if (!x.parent) { why = "removed"; break; } if (x.visible) { why = "shown"; break; } if (!sameMat(c.mats[m], x.matrixWorld)) { why = "moved"; break; } }
          if (why) { dissolve(c, why); if (why === "removed") I.phase = "collect"; }
        }
      }
    };
    I.setShadows = function (small) { for (var i = 0; i < I.batches.length; i++) { var b = I.batches[i], g = b.im.geometry; if (!g.boundingSphere && g.computeBoundingSphere) g.computeBoundingSphere(); var r = g.boundingSphere ? g.boundingSphere.radius : 1; b.im.castShadow = r < .8 ? !small && b.items[0].castShadow : b.items[0].castShadow; } };
    I.clear = function () { while (I.batches.length) dissolve(I.batches[0], "off"); I.phase = "collect"; I.obs.clear(); I.queue = []; stack = []; };
    I.stats = function () { var inst = 0; for (var i = 0; i < I.batches.length; i++) inst += I.batches[i].items.length; return { batches: I.batches.length, objects: inst, phase: I.phase, built: I.st.built, dissolved: I.st.dissolved }; };
    return I;
  }

  /* ------------------------------------------------------------------ live state */
  var X = { tier: "high", mode: "auto", rec: "high", gov: makeGovernor(), inst: null, instScene: null, wd: { hist: [], warn: [] }, liteByUs: false, texSeen: new WeakSet(), bigTex: [], ov: null, errs: 0, lastErr: null, on: false };
  function SL() { return G.SL || null; }
  function S() { var s = SL(); return (s && s.settings) || {}; }
  function P127() { return G.__slPerf127 || null; }
  function T3() { try { var c = typeof G.__SL2cctx === "function" ? G.__SL2cctx() : null; if (c && c.T3) return c.T3; } catch (e) {} return G.THREE || null; }
  function persist() { try { var raw = lsg("shinobi_legacy_settings_v1"), o = raw ? JSON.parse(raw) : {}; o.sl2Gfx = S().sl2Gfx; var s = S(); for (var k in s) if (/^p127/.test(k)) o[k] = s[k]; lss("shinobi_legacy_settings_v1", JSON.stringify(o)); } catch (e) {} }
  function applyTier(t, why) {
    X.tier = t; var s = S(), P = P127();
    if (P) { s.p127Preset = t; try { P.apply("m269:" + (why || "")); } catch (e) {} }
    var F = G.__slFix163;
    if (F && F.liteOn) { if (t === "low" && !F.lite) { F.liteOn("m269 low"); X.liteByUs = true; } else if (t !== "low" && X.liteByUs) { F.liteOff(); X.liteByUs = false; } }
    if (X.inst) X.inst.setShadows(t !== "high");
    X.anisoNext = 0;
  }
  function setMode(m) { X.mode = m; var s = S(); s.sl2Gfx = m; if (m === "auto") { X.gov = makeGovernor(); applyTier(X.rec, "auto"); } else applyTier(m, "pick"); persist(); }
  function recommended() { try { var P = P127(); var r = P && P.recommended ? P.recommended() : "high"; return r === "ultra" ? "high" : r; } catch (e) { return "medium"; } }

  // settings row (Settings > Video). B.pick is the game's own row builder, mouse + keyboard.
  var rowsDone = false;
  function rows() {
    if (rowsDone) return true; var R = G.slSettingsRows; if (!R || typeof R.add !== "function") return false; rowsDone = true;
    R.add("video", function (B) {
      if (!open()) return [];
      var a = B.settings || S(); if (!/^(auto|low|medium|high)$/.test(a.sl2Gfx)) a.sl2Gfx = migrate(a);
      return [B.sec ? B.sec("Graphics (SL2)") : null, B.pick("sl2Gfx", "Graphics", "Auto lowers quality by itself when the frame rate drops and raises it again when things are smooth. Low also uses the simpler boss models. Recommended for this device: " + recommended().replace(/^./, function (c) { return c.toUpperCase(); }) + ".",
        [["auto", "Auto"], ["low", "Low"], ["medium", "Medium"], ["high", "High"]], function () { setMode(a.sl2Gfx); })].filter(Boolean);
    });
    return true;
  }

  // textures: anisotropy cap + oversized list
  function textures(scene, renderer) {
    var cap = ANISO[X.tier] || 4, max = 1; try { max = renderer.capabilities.getMaxAnisotropy(); } catch (e) {}
    var want = Math.max(1, Math.min(cap, max)), seen = 0;
    scene.traverse(function (o) {
      var m = o.material; if (!m) return; var L = Array.isArray(m) ? m : [m];
      for (var i = 0; i < L.length; i++) { var t = L[i].map; if (!t || !t.isTexture) continue; seen++;
        if (t.anisotropy !== want) { t.anisotropy = want; t.needsUpdate = true; }
        if (!X.texSeen.has(t)) { X.texSeen.add(t); var im = t.image; if (im && (im.width > 2048 || im.height > 2048)) X.bigTex.push((t.name || (im.src || "").split("/").pop() || "texture") + " " + im.width + "x" + im.height); } }
    });
    return seen;
  }
  // lazy, cached texture loader for new SL2 content
  var TEX = new Map();
  function tex(url) {
    var e = TEX.get(url); if (e) { e.n++; return e.p; }
    var T = T3(); if (!T) return Promise.reject(new Error("no THREE"));
    var p = new Promise(function (res, rej) { new T.TextureLoader().load(url, function (t) { t.anisotropy = ANISO[X.tier] || 4; res(t); }, undefined, rej); });
    TEX.set(url, { p: p, n: 1 }); return p;
  }

  // listener counting (only while open, only window/document)
  var LIS = { on: false, n: {} };
  function hookListeners() {
    if (LIS.on) return; LIS.on = true;
    [G, G.document].forEach(function (tgt) {
      if (!tgt || !tgt.addEventListener || tgt.__m269l) return; tgt.__m269l = 1;
      var add = tgt.addEventListener, rem = tgt.removeEventListener;
      tgt.addEventListener = function (type) { LIS.n[type] = (LIS.n[type] || 0) + 1; return add.apply(this, arguments); };
      tgt.removeEventListener = function (type) { LIS.n[type] = Math.max(0, (LIS.n[type] || 0) - 1); return rem.apply(this, arguments); };
    });
  }
  function watchdog() {
    var s = SL(), g = s && s.game, ri = s && s.renderer && s.renderer.info, b7 = s && s.b107 && s.b107.S;
    var snap = { t: now(), calls: ri ? ri.render.calls : 0, tris: ri ? ri.render.triangles : 0, geo: ri ? ri.memory.geometries : 0, tex: ri ? ri.memory.textures : 0,
      objs: 0, enemies: g && g.enemies ? g.enemies.length : 0, hz: b7 ? (b7.fx.length + b7.teles.length + b7.bolts.length + b7.waves.length) : 0, lis: 0 };
    if (g && g.scene) g.scene.traverse(function () { snap.objs++; });
    for (var k in LIS.n) snap.lis += LIS.n[k];
    var H = X.wd.hist; H.push(snap); if (H.length > 150) H.shift();
    var w = [], o = H.length > 60 ? H[H.length - 60] : null; // ~2 minutes back
    if (o) { if (snap.geo - o.geo > 300) w.push("geometries +" + (snap.geo - o.geo) + " in 2 min"); if (snap.objs - o.objs > 2000) w.push("scene objects +" + (snap.objs - o.objs)); if (snap.lis - o.lis > 50) w.push("listeners +" + (snap.lis - o.lis)); if (snap.hz > 200) w.push("boss hazards " + snap.hz); }
    X.wd.warn = w; X.wd.last = snap; return snap;
  }
  function overlay() {
    var d = G.document; if (!d || !d.body) return;
    if (!X.ov) { X.ov = d.createElement("pre"); X.ov.id = "sl2gfx269"; X.ov.style.cssText = "position:fixed;left:8px;top:64px;z-index:99999;pointer-events:none;margin:0;padding:6px 8px;font:11px/1.35 ui-monospace,Menlo,Consolas,monospace;color:#e6dcff;background:rgba(10,6,20,.78);border:1px solid rgba(200,160,255,.4);border-radius:6px;white-space:pre"; d.body.appendChild(X.ov); }
    var s = X.wd.last || {}, P = P127(), I = X.inst ? X.inst.stats() : {}, B = G.SL2Boss269 && G.SL2Boss269.rt;
    X.ov.textContent = ["SL2 m269  " + X.mode + " -> " + X.tier + (P ? "  " + Math.round(P.fps()) + " fps" : ""), "calls " + s.calls + "  tris " + s.tris, "geo " + s.geo + "  tex " + s.tex + "  objs " + s.objs,
      "inst " + (I.batches || 0) + " batches / " + (I.objects || 0) + " objs (" + (I.phase || "-") + ")", "bosses new " + (B ? B.live.length : 0) + "  enemies " + s.enemies + "  hazards " + s.hz, "listeners " + s.lis].concat(X.wd.warn.map(function (x) { return "! " + x; })).join("\n");
  }
  function ovAllowed() { return owner() || lsg("slM269Dev") === "1"; }

  /* ------------------------------------------------------------------ the loop (rAF piggyback: runs inside perf127's frame hook) */
  var lastGov = 0, lastWd = 0, ovOn = false;
  function frame() {
    if (!open()) { if (X.on) off(); return; }
    try {
      if (!X.on) on();
      var t = now(), s = SL(), g = s && s.game, P = P127();
      if (X.mode === "auto" && t - lastGov > 500) {
        var dt = lastGov ? (t - lastGov) / 1000 : .5; lastGov = t;
        var fps = P && P.fps ? P.fps() : 0, cap = (P && P.lim && (P.lim.effective() || P.lim.hz)) || 60, target = Math.min(cap, 60);
        var act = !!(s && s.playing && !s.menuOpen && !(G.document && G.document.hidden));
        var d = X.gov.feed(dt, fps, target, act); if (d) { var nt = stepTier(X.tier, d, X.rec === "low" ? "medium" : "high"); if (nt !== X.tier) applyTier(nt, d < 0 ? "fps-down" : "fps-up"); }
      }
      if (g && g.scene) {
        var T = T3();
        if (T && T.InstancedMesh && lsg("slM269Inst") !== "0") { if (!X.inst || X.instScene !== g.scene) { if (X.inst) X.inst.clear(); X.inst = makeInstancer(T, g.scene); X.instScene = g.scene; } var cam = g.camera && g.camera.position; X.inst.tick(cam, VIEW[X.tier] || 380); }
        if (!(t < X.anisoNext)) { X.anisoNext = t + 10000; if (s.renderer) textures(g.scene, s.renderer); }
      }
      if (t - lastWd > 2000) { lastWd = t; watchdog(); if (ovOn) overlay(); }
    } catch (e) { X.errs++; X.lastErr = String(e && e.message || e).slice(0, 160); if (X.errs >= 3) { G.__slM269 = false; off(); try { console.warn("[m269 gfx] 3 errors, switched off", X.lastErr); } catch (x) {} } }
  }
  function on() {
    X.on = true; var s = S(); X.rec = recommended(); X.mode = migrate(s); s.sl2Gfx = X.mode;
    applyTier(X.mode === "auto" ? X.rec : X.mode, "boot"); hookListeners(); rows();
  }
  function off() { X.on = false; if (X.inst) { X.inst.clear(); X.inst = null; } if (X.liteByUs && G.__slFix163) { try { G.__slFix163.liteOff(); } catch (e) {} X.liteByUs = false; } if (X.ov) { try { X.ov.remove(); } catch (e) {} X.ov = null; } ovOn = false; }
  function wrapFrame() {
    var f = G.__slFrame127; if (!f || f.__m269) return !!f;
    var w = function () { var r = f.apply(this, arguments); frame(); return r; }; w.__m269 = 1; w.__w163 = f.__w163; G.__slFrame127 = w; return true;
  }
  function keys(e) { if (e && e.code === "F8" && open() && ovAllowed()) { ovOn = !ovOn; if (!ovOn && X.ov) { try { X.ov.remove(); } catch (x) {} X.ov = null; } else overlay(); } }

  // live measurement helper: instancing off for N s, then on for N s
  function bench(sec) {
    sec = sec || 5;
    return new Promise(function (res) {
      var s = SL(), ri = s && s.renderer && s.renderer.info, P = P127(); if (!ri) return res({ error: "no renderer" });
      function sample(cb) { var a = [], t0 = now(); var iv = setInterval(function () { a.push({ c: ri.render.calls, t: ri.render.triangles, f: P ? P.fps() : 0 }); if (now() - t0 > sec * 1000) { clearInterval(iv); var n = a.length || 1, r = { calls: 0, tris: 0, fps: 0 }; a.forEach(function (x) { r.calls += x.c / n; r.tris += x.t / n; r.fps += x.f / n; }); r.calls = Math.round(r.calls); r.tris = Math.round(r.tris); r.fps = Math.round(r.fps); cb(r); } }, 200); }
      var keep = lsg("slM269Inst"); lss("slM269Inst", "0"); if (X.inst) { X.inst.clear(); X.inst = null; }
      sample(function (before) { if (keep === null) { try { G.localStorage.removeItem("slM269Inst"); } catch (e) {} } else lss("slM269Inst", keep); setTimeout(function () { sample(function (after) { res({ before: before, after: after, inst: X.inst ? X.inst.stats() : null }); }); }, 6000); });
    });
  }

  G.SL2Gfx269 = {
    VERSION: VERSION, open: open, tier: function () { return open() ? X.tier : "off"; }, mode: function () { return X.mode; }, setMode: setMode, state: X,
    tex: tex, pool: pool, bench: bench, watchdog: watchdog,
    _pure: { migrate: migrate, makeGovernor: makeGovernor, stepTier: stepTier, pool: pool, groupKey: groupKey, candidate: candidate, makeInstancer: makeInstancer, sameMat: sameMat }
  };
  if (G.__slM269Test) return;
  // run inside perf127's frame hook when it exists; if it is not there after 10 s, use our own rAF loop
  var tries = 0, own = false, wrapped = false, rowed = false;
  function ownLoop() { if (G.__slFrame127 && G.__slFrame127.__m269) { own = false; return; } frame(); G.requestAnimationFrame(ownLoop); }
  var iv = setInterval(function () { wrapped = wrapped || wrapFrame(); rowed = rowed || rows(); tries++;
    if (!wrapped && !own && tries > 40 && G.requestAnimationFrame) { own = true; G.requestAnimationFrame(ownLoop); }
    if ((wrapped && rowed) || tries > 1200) clearInterval(iv); }, 250);
  try { G.addEventListener && G.addEventListener("keydown", keys); } catch (e) {}
})(typeof window !== "undefined" ? window : globalThis);
