/* title133.js (up133): turns the up132 title screen into a live 3D scene built with the game's own three.js and the
   game's real character builder. Loaded after title132.js; it never opens, closes or clicks the main menu itself:
   up132 still owns the overlay, logo, prompt, input rules, skip options and the fade. This file only lays a WebGL
   canvas over up132's 2D background while the title is up, and falls back to the 2D scene on any failure.
   Scene (original designs only): the player's own ninja (save appearance, idle breathing, wind in hair/cloak,
   the main-menu idle actions) on a rooftop at the village edge at dusk, hip-roof houses, trees, a mountain with
   carved stone guardians, flickering lanterns, ninjas leaping across rooftops and walking the street, birds and petals.
   Camera: short fly-in, then a slow orbit/drift; on dismiss a push-in while up132 fades to the menu.
   Needs the game.js hook window.__SLt133 (added by m174/reapply.py, marked t133). Without it -> 2D scene.
   Opt out of 3D (keep the title, 2D art): ?title3d=0 or localStorage "sl_title133_2d" = "1". ?title3d=1 forces 3D.
   window.__slTitle133 = { covers, state, mode, reason, tier, _debug, _start, _stop }. */
(function (W) {
  "use strict";
  if (!W || W.__slTitle133) return;
  var D = W.document;
  var SET_KEY = "shinobi_legacy_settings_v1", OPT_KEY = "sl_title133_2d";
  var TIERS = {
    low:    { name: "low",    pr: 0.95, shadow: 0,    npc: 1, petals: 40,  birds: 3,  houses: 14, trees: 10, lights: 0, aa: false, cap: 30 },
    medium: { name: "medium", pr: 1.1,  shadow: 1024, npc: 2, petals: 110, birds: 6,  houses: 24, trees: 18, lights: 2, aa: true,  cap: 0 },
    high:   { name: "high",   pr: 1.35, shadow: 1024, npc: 3, petals: 200, birds: 8,  houses: 32, trees: 26, lights: 4, aa: true,  cap: 0 },
    ultra:  { name: "ultra",  pr: 2,    shadow: 2048, npc: 4, petals: 300, birds: 10, houses: 40, trees: 34, lights: 6, aa: true,  cap: 0 }
  };
  var FLY = 3.2, PUSH = 0.7;
  var st = fresh();
  function fresh() {
    return { state: "idle", mode: "", reason: "", tier: null, root: null, bg: null, cv: null, R: null, scene: null, cam: null,
      raf: 0, listeners: [], owned: [], models: [], npcs: [], birds: [], lamps: [], petals: null, player: null, rig: null,
      t: 0, last: 0, lastDraw: 0, frames: 0, leaving: 0, calm: false, cap: 0, disposed: 0, geoDisposed: 0, err: null,
      w: 0, h: 0, deckY: 3, clip: null, clipT: 0, gap: 1.2, deck: [], sh: null };
  }

  // ---------- helpers ----------
  function ls(k) { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function jparse(s) { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function settings() { var s = null; try { s = W.SL && W.SL.settings; } catch (e) {} return s || jparse(ls(SET_KEY)) || {}; }
  function qparam(n) { try { return new URLSearchParams(W.location.search).get(n); } catch (e) { return null; } }
  function on(t, ev, fn, opt) { t.addEventListener(ev, fn, opt); st.listeners.push([t, ev, fn, opt]); }
  function coarse() { try { return !!(W.matchMedia && W.matchMedia("(pointer: coarse)").matches); } catch (e) { return false; } }
  function reduced() {
    try { if (settings().reduceMotion) return true; } catch (e) {}
    try { return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; }
  }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function lerp(a, b, k) { return a + (b - a) * k; }

  function want3d() {
    var q = qparam("title3d");
    if (q === "1") return true;
    if (q === "0") return false;
    if (W.__slTitle133Off) return false;
    return ls(OPT_KEY) !== "1";
  }

  // Graphics preset (perf127) -> tier. Ultra in perf127 reports id "high", so we go by the preset key.
  function pickTier() {
    if (W.__slTitle133Tier && TIERS[W.__slTitle133Tier]) return TIERS[W.__slTitle133Tier];
    var P = W.__slPerf127, cfg = null, s = settings();
    try { cfg = P && P.cfg ? P.cfg() : null; } catch (e) { cfg = null; }
    var preset = cfg && cfg.preset ? String(cfg.preset) : (s.p127Preset ? String(s.p127Preset) : "");
    if (!preset) { var q = String(s.quality || "auto"); preset = TIERS[q] ? q : "auto"; }
    if (preset === "custom") { try { preset = (P && P.lastBase) ? String(P.lastBase) : "medium"; } catch (e) { preset = "medium"; } }
    if (preset === "auto") { try { preset = P && P.recommended ? String(P.recommended()) : ""; } catch (e) { preset = ""; } if (!TIERS[preset]) preset = coarse() ? "low" : "medium"; }
    return TIERS[preset] || TIERS.medium;
  }
  function pickCap(tier) {
    var cap = 0, P = W.__slPerf127;
    try { var c = P && P.cfg ? P.cfg() : null; cap = c && c.cap != null ? +c.cap : +(settings().p127Fps || 0); } catch (e) { cap = 0; }
    if (!(cap > 0)) cap = 0;
    if (tier.cap) cap = cap ? Math.min(cap, tier.cap) : tier.cap;
    return cap;
  }

  // ---------- resources ----------
  function own(x) { if (x) st.owned.push(x); return x; }
  function disposeAll() {
    var i;
    for (i = 0; i < st.models.length; i++) {
      var r = st.models[i];
      try { if (r.parent && r.parent.remove) r.parent.remove(r); } catch (e) {}
      // Character models: free geometries only. Their materials and toon gradient come from the game's shared caches.
      try { r.traverse(function (o) { if (o.geometry && o.geometry.dispose) { o.geometry.dispose(); st.geoDisposed++; } }); } catch (e) {}
    }
    for (i = 0; i < st.owned.length; i++) { try { st.owned[i].dispose(); st.disposed++; } catch (e) {} }
    st.owned = []; st.models = []; st.npcs = []; st.birds = []; st.lamps = []; st.petals = null; st.player = null;
    if (st.R) {
      try { st.R.dispose(); } catch (e) {}
      try { st.R.forceContextLoss && st.R.forceContextLoss(); } catch (e) {}
      st.disposed++;
    }
    st.R = null; st.scene = null; st.cam = null;
  }
  function unlisten() {
    for (var i = 0; i < st.listeners.length; i++) { var l = st.listeners[i]; try { l[0].removeEventListener(l[1], l[2], l[3]); } catch (e) {} }
    st.listeners = [];
  }
  function stopRaf() { if (st.raf) { try { W.cancelAnimationFrame(st.raf); } catch (e) {} st.raf = 0; } }
  function teardown() {
    stopRaf(); unlisten(); disposeAll();
    if (st.cv) { try { st.cv.width = 0; st.cv.height = 0; } catch (e) {} try { if (st.cv.remove) st.cv.remove(); else if (st.cv.parentNode) st.cv.parentNode.removeChild(st.cv); } catch (e) {} }
    st.cv = null;
  }
  function fallback(reason) {
    if (st.mode === "2d" && st.state !== "running") return;
    st.reason = reason || "error"; st.mode = "2d";
    teardown();
    if (st.bg && st.bg.style) st.bg.style.visibility = "";
    st.state = st.root && st.root.parentNode ? "fallback" : "done";
    try { W.dispatchEvent && W.CustomEvent && W.dispatchEvent(new W.CustomEvent("sl:title133", { detail: { state: "fallback", reason: st.reason } })); } catch (e) {}
  }

  // ---------- scene ----------
  function build(api, tier) {
    var X = api.ext, T = tier, rand = rng(1733);
    var need = ["WebGLRenderer", "Scene", "PerspectiveCamera", "Mesh", "Group", "BoxGeometry", "ConeGeometry", "MeshLambertMaterial", "MeshBasicMaterial", "HemisphereLight", "DirectionalLight"];
    for (var n = 0; n < need.length; n++) if (typeof X[need[n]] !== "function") throw new Error("three:" + need[n]);
    var R = new X.WebGLRenderer({ canvas: st.cv, antialias: T.aa && !coarse(), alpha: false, powerPreference: "low-power" });
    st.R = R;
    R.setPixelRatio(Math.min(W.devicePixelRatio || 1, T.pr, coarse() ? 1.25 : 9));
    R.setClearColor && R.setClearColor(0x1a2350, 1);
    if (R.shadowMap) R.shadowMap.enabled = !!T.shadow;
    var S = new X.Scene(); st.scene = S;
    if (X.Fog) S.fog = new X.Fog(0x8a6476, 28, 175);
    var cam = new X.PerspectiveCamera(42, 16 / 9, 0.1, 420); st.cam = cam;

    var box = own(new X.BoxGeometry(1, 1, 1)), roofG = own(new X.ConeGeometry(0.75, 1, 4)),
        treeG = own(new X.ConeGeometry(1, 1, 6)), trunkG = own(X.CylinderGeometry ? new X.CylinderGeometry(0.12, 0.18, 1, 5) : new X.BoxGeometry(0.25, 1, 0.25));
    var L = function (c) { return own(new X.MeshLambertMaterial({ color: c })); };
    var B = function (o) { return own(new X.MeshBasicMaterial(o)); };
    var walls = [L(0xcdb89a), L(0xb59d80), L(0xd8c7ab)], roofs = [L(0x5b3a3a), L(0x3e4a5e), L(0x6a4632)],
        wood = L(0x4a3426), leaf = [L(0x2f4a3a), L(0x3a5a42), L(0x27402f)], stone = L(0x7d7a86), ground = L(0x34402f), street = L(0x6c6052);
    function mesh(g, m, x, y, z, sx, sy, sz, par) {
      var o = new X.Mesh(g, m); o.position.set(x, y, z); if (sx != null) o.scale.set(sx, sy, sz); (par || S).add(o); return o;
    }

    // sky dome (vertex-coloured dusk gradient) + low sun glow
    if (X.SphereGeometry && X.BufferAttribute) {
      var sg = own(new X.SphereGeometry(300, 24, 12)), pos = sg.attributes && sg.attributes.position;
      if (pos && pos.count) {
        var col = new Float32Array(pos.count * 3), top = [0.10, 0.14, 0.32], mid = [0.42, 0.30, 0.48], hor = [0.95, 0.60, 0.42];
        for (var i = 0; i < pos.count; i++) {
          var y = pos.getY ? pos.getY(i) / 300 : 0, a, b, k;
          if (y > 0.18) { a = mid; b = top; k = Math.min(1, (y - 0.18) / 0.6); } else { a = hor; b = mid; k = Math.max(0, (y + 0.05) / 0.23); }
          col[i * 3] = lerp(a[0], b[0], k); col[i * 3 + 1] = lerp(a[1], b[1], k); col[i * 3 + 2] = lerp(a[2], b[2], k);
        }
        sg.setAttribute("color", new X.BufferAttribute(col, 3));
      }
      mesh(sg, B({ vertexColors: true, side: 1, fog: false, depthWrite: false }), 0, 0, 0);
    }
    if (X.Sprite && X.SpriteMaterial && X.CanvasTexture) {
      var gc = D.createElement("canvas"); gc.width = gc.height = 128;
      var g2 = gc.getContext && gc.getContext("2d");
      if (g2 && g2.createRadialGradient) {
        var gr = g2.createRadialGradient(64, 64, 2, 64, 64, 62);
        gr.addColorStop(0, "rgba(255,236,200,1)"); gr.addColorStop(0.25, "rgba(255,170,110,.75)"); gr.addColorStop(1, "rgba(255,120,90,0)");
        g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
      }
      var sun = new X.Sprite(own(new X.SpriteMaterial({ map: own(new X.CanvasTexture(gc)), transparent: true, depthWrite: false, fog: false })));
      sun.position.set(-38, 16, -190); sun.scale.set(60, 60, 1); S.add(sun);
    }

    // lights
    S.add(new X.HemisphereLight(0xffc9a8, 0x2a2440, 1.05));
    var sunL = new X.DirectionalLight(0xffb07a, 1.7); sunL.position.set(-20, 18, -40); S.add(sunL);
    if (T.shadow && sunL.shadow) {
      sunL.castShadow = true;
      try { sunL.shadow.mapSize.set(T.shadow, T.shadow); var sc = sunL.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 90; } catch (e) {}
      st.sh = sunL;
    }
    var fill = new X.DirectionalLight(0x8fa8ff, 0.65); fill.position.set(6, 5, 10); S.add(fill);

    // ground, street, mountain with carved stone guardians
    var plane = X.PlaneGeometry ? own(new X.PlaneGeometry(1, 1)) : box;
    var gr0 = mesh(plane, ground, 0, 0, -40, 420, 420, 1); gr0.rotation.x = -Math.PI / 2; gr0.receiveShadow = true;
    var stG = mesh(plane, street, 0, 0.02, -6.5, 80, 3.2, 1); stG.rotation.x = -Math.PI / 2;
    var mtn = L(0x5e5a72), mtn2 = L(0x4b4860);
    mesh(roofG, mtn, 4, 22, -112, 95, 46, 70).rotation.y = 0.4;
    mesh(roofG, mtn2, -60, 15, -128, 70, 32, 55).rotation.y = 1.1;
    mesh(roofG, mtn2, 62, 13, -122, 64, 28, 50).rotation.y = 0.2;
    mesh(box, stone, 4, 9, -78, 46, 18, 8);
    for (var f = 0; f < 3; f++) {   // three stone guardian heads cut into the cliff (original design)
      var fx = -13 + f * 13, hd = new X.Group(); hd.position.set(fx, 10, -73.5); S.add(hd);
      mesh(box, stone, 0, 0, 0, 7, 8, 2, hd);
      mesh(box, mtn2, -1.6, 1.2, 1.05, 1.6, 0.6, 0.3, hd); mesh(box, mtn2, 1.6, 1.2, 1.05, 1.6, 0.6, 0.3, hd);
      mesh(box, mtn2, 0, -1.8, 1.05, 2.6, 0.5, 0.3, hd); mesh(box, stone, 0, 4.4, 0, 7.4, 1.0, 2.4, hd);
    }

    // village: hip-roof houses on rows below the player's rooftop
    var rows = [-11, -17, -24, -32, -41], leapRoofs = [];
    for (var h = 0; h < T.houses; h++) {
      var row = rows[h % rows.length], x = -34 + (Math.floor(h / rows.length) * 9.5 + (h % 2) * 4.2) % 68 + rand() * 2;
      if (Math.abs(x) < 4 && row > -12) x += 8;
      var w = 4 + rand() * 2.5, d = 4 + rand() * 2, hh = 2.4 + rand() * 2.2, rh = 1.6 + rand() * 0.8;
      var hb = mesh(box, walls[h % 3], x, hh / 2, row, w, hh, d); hb.castShadow = !!T.shadow; hb.receiveShadow = !!T.shadow;
      var rf = mesh(roofG, roofs[(h >> 1) % 3], x, hh + rh / 2, row, w * 1.05, rh, d * 1.05); rf.rotation.y = Math.PI / 4;
      if (row === -11) leapRoofs.push([x, hh + rh * 0.78, row]);
    }
    leapRoofs.sort(function (a, b) { return a[0] - b[0]; });
    st.leap = leapRoofs.length >= 2 ? leapRoofs : [[-24, 4, -11], [-12, 4.3, -11], [0, 4, -11], [12, 4.4, -11], [24, 4, -11]];

    // trees
    for (var tr = 0; tr < T.trees; tr++) {
      var side = tr % 2 ? 1 : -1, tx = side * (8 + rand() * 34), tz = -4 - rand() * 46, ts = 1.6 + rand() * 1.6;
      if (Math.abs(tx) < 7 && tz > -9) tx += side * 8;
      mesh(trunkG, wood, tx, ts * 0.45, tz, 1, ts * 0.9, 1);
      var crown = mesh(treeG, leaf[tr % 3], tx, ts * 0.9 + ts * 0.9, tz, ts * 0.85, ts * 1.9, ts * 0.85); crown.castShadow = !!T.shadow;
    }

    // the player's rooftop: a flat watch deck with railing at the village edge
    var Y0 = st.deckY;
    var hs = mesh(box, walls[1], 0, Y0 / 2 - 0.1, 0.5, 7, Y0 - 0.2, 7); hs.receiveShadow = !!T.shadow;
    var deck = mesh(box, wood, 0, Y0 - 0.1, 0.5, 7.4, 0.2, 7.4); deck.receiveShadow = !!T.shadow;
    mesh(box, wood, 0, Y0 + 0.55, -2.9, 7.4, 0.08, 0.1);
    for (var p = -3; p <= 3; p++) mesh(box, wood, p * 1.2, Y0 + 0.3, -2.9, 0.12, 0.6, 0.12);
    var pole = mesh(box, wood, 2.9, Y0 + 1.2, -2.6, 0.12, 2.4, 0.12);

    // lanterns: emissive paper boxes everywhere, a few real flickering lights on higher tiers
    var paper = B({ color: 0xffa65a }), spots = [[2.9, Y0 + 2.2, -2.2], [-8, 2.6, -8.6], [9, 2.8, -8.6], [-3, 3, -14.2], [16, 3.1, -14.2], [-18, 2.8, -8.6], [4, 3.2, -20.5], [-12, 3.2, -20.5]];
    for (var s = 0; s < spots.length; s++) {
      var sp = spots[s]; mesh(box, paper, sp[0], sp[1], sp[2], 0.32, 0.42, 0.32);
      if (s < T.lights && X.PointLight) { var pl = new X.PointLight(0xff9a4a, 6, 9, 2); pl.position.set(sp[0], sp[1] - 0.1, sp[2]); S.add(pl); st.lamps.push({ l: pl, base: 6, ph: rand() * 9 }); }
    }

    // birds: two-wing silhouettes in small flocks
    var wingG = own(new X.BoxGeometry(0.9, 0.04, 0.3)), birdM = B({ color: 0x1c1a26, fog: false });
    for (var bi = 0; bi < T.birds; bi++) {
      var bg = new X.Group(), wl = new X.Mesh(wingG, birdM), wr = new X.Mesh(wingG, birdM);
      wl.position.x = -0.42; wr.position.x = 0.42; bg.add(wl); bg.add(wr);
      bg.position.set(-70 + rand() * 140, 18 + rand() * 9, -40 - rand() * 30); S.add(bg);
      st.birds.push({ g: bg, l: wl, r: wr, v: 3 + rand() * 2.5, ph: rand() * 6 });
    }

    // petals / leaves
    if (T.petals && X.Points && X.PointsMaterial && X.BufferGeometry && X.BufferAttribute) {
      var np = T.petals, pa = new Float32Array(np * 3), vel = [];
      for (var q = 0; q < np; q++) { pa[q * 3] = -14 + rand() * 28; pa[q * 3 + 1] = rand() * 11; pa[q * 3 + 2] = -16 + rand() * 22; vel.push([0.7 + rand() * 0.9, 0.35 + rand() * 0.4, rand() * 6]); }
      var pg = own(new X.BufferGeometry()); pg.setAttribute("position", new X.BufferAttribute(pa, 3));
      var dot = null;
      if (X.CanvasTexture) {
        var dc = D.createElement("canvas"); dc.width = dc.height = 32; var d2 = dc.getContext && dc.getContext("2d");
        if (d2 && d2.createRadialGradient) { var dg = d2.createRadialGradient(16, 16, 1, 16, 16, 15); dg.addColorStop(0, "rgba(255,255,255,1)"); dg.addColorStop(1, "rgba(255,255,255,0)"); d2.fillStyle = dg; d2.fillRect(0, 0, 32, 32); }
        dot = own(new X.CanvasTexture(dc));
      }
      var pts = new X.Points(pg, own(new X.PointsMaterial({ color: 0xffb6c8, size: 0.16, map: dot, transparent: true, depthWrite: false })));
      S.add(pts); st.petals = { g: pg, a: pa, v: vel, n: np };
    }

    // characters: the player (save appearance) and a few NPC ninjas, all from the game's own builder
    var rig = null; try { rig = api.rig ? api.rig() : null; } catch (e) { rig = null; }
    st.rig = rig && typeof rig.I4 === "function" && typeof rig.P4 === "function" && typeof rig.Xb === "function" && rig.ad && rig.ad.length ? rig : null;
    var prof = null; try { prof = api.prof ? api.prof() : null; } catch (e) { prof = null; }
    var clans = (rig && rig.clans) || {}, look;
    if (prof && prof.appearance) { look = {}; for (var kk in prof.appearance) look[kk] = prof.appearance[kk]; look.village = prof.village; look.rogue = prof.rogue ? 1 : 0; look.clanCol = (clans[prof.clan] || {}).color; }
    else { look = {}; var NT = (rig && rig.NT) || {}; for (var k2 in NT) look[k2] = NT[k2]; }
    var pc;
    try { pc = api.Rn(look, { outline: T.name !== "low" }); } catch (e) { pc = api.Rn((rig && rig.NT) || {}, { outline: false }); }
    if (!pc || !pc.root || !pc.parts) throw new Error("model");
    tidy(pc, T); pc.root.position.set(0, Y0, 0); pc.root.rotation.y = Math.PI + 0.12; S.add(pc.root); st.models.push(pc.root);
    st.player = pc;
    try { st.shoulders = [pc.parts.armL.sh.position.clone(), pc.parts.armR.sh.position.clone()]; } catch (e) { st.shoulders = null; }

    var HS = ["spiky", "short", "swept", "long", "ponytail"], HC = ["#1b1b22", "#5a3a26", "#e9e9f0", "#c23b3b", "#3a3a50"], OUT = ["#2e3340", "#3b3044", "#2f3b35", "#413328"];
    var roles = ["leap", "walk", "leap", "walk"];
    for (var ni = 0; ni < T.npc; ni++) {
      var role = st.calm && roles[ni] === "leap" ? "walk" : roles[ni], m;
      try {
        m = api.Rn({ body: ni === 1 ? "female" : "male", hairstyle: HS[(ni * 2 + 1) % 5], hair: HC[(ni * 3 + 1) % 5], eyes: "#2b2b33", outfit: OUT[ni % 4], headband: "forehead" }, { outline: false, npc: true, mask: ni % 2 === 0 });
      } catch (e) { m = null; }
      if (!m || !m.root) continue;
      tidy(m, T); S.add(m.root); st.models.push(m.root);
      var npc = { m: m, role: role, t: ni * 1.7, seg: ni % Math.max(1, st.leap.length - 1), dir: ni % 4 === 3 ? -1 : 1, x: -20 + ni * 13 };
      if (role === "walk") { npc.z = ni % 4 === 3 ? -5.7 : -7.2; m.root.position.set(npc.x, 0.02, npc.z); }
      st.npcs.push(npc);
    }
  }
  function tidy(c, T) {
    try { if (c.parts.blob) c.parts.blob.visible = false; if (c.parts.kunai) c.parts.kunai.visible = false; } catch (e) {}
    if (T.shadow) { try { c.root.traverse(function (o) { if (o.isMesh || o.geometry) o.castShadow = true; }); } catch (e) {} }
  }

  // ---------- per-frame ----------
  function nextClip() {
    var ad = st.rig.ad, prefer = ["look", "stretch", "shoulders", "knuckles", "scratch"];
    st.clipN = (st.clipN || 0) + 1;
    var id = prefer[st.clipN % prefer.length], c = null;
    for (var i = 0; i < ad.length; i++) if (ad[i] && ad[i].id === id) { c = ad[i]; break; }
    return c || ad[Math.floor(Math.random() * ad.length)];
  }
  function animPlayer(dt) {
    var pc = st.player, t = st.t; if (!pc) return;
    var wind = 0.5 + 0.5 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1);
    if (st.rig && st.shoulders) {
      var base = st.rig.I4(t), pose = base;
      if (st.clip) { st.clipT += dt; pose = st.rig.P4(st.clip, st.clipT, base); if (st.clipT >= st.clip.dur) { st.clip = null; st.gap = 1.6 + Math.random() * 2.6; } }
      else if (!st.calm) { st.gap -= dt; if (st.gap <= 0) { st.clip = nextClip(); st.clipT = 0; } }
      st.rig.Xb(pc, pose, st.shoulders, dt);
    } else if (pc.animate) {
      pc.animate(dt, { state: "idle", t: t, speed: 0, grounded: true });
    }
    var P = pc.parts, k = Math.min(1, dt * 8);
    if (P.hairPhys) { P.hairPhys.rotation.z = lerp(P.hairPhys.rotation.z, 0.05 + wind * 0.07 + Math.sin(t * 3.1) * 0.02 * wind, k); P.hairPhys.rotation.x = lerp(P.hairPhys.rotation.x, -0.03 - wind * 0.05, k); }
    if (P.hairTail) { P.hairTail.rotation.z = lerp(P.hairTail.rotation.z, 0.12 + wind * 0.25 + Math.sin(t * 4.3) * 0.08 * wind, k); P.hairTail.rotation.x = lerp(P.hairTail.rotation.x, 0.15 + wind * 0.2, k); }
    if (P.cloak) P.cloak.rotation.z = lerp(P.cloak.rotation.z, Math.sin(t * 2.4) * 0.05 * wind + 0.03 * wind, k);
  }
  function animNpcs(dt) {
    var L = st.leap;
    for (var i = 0; i < st.npcs.length; i++) {
      var n = st.npcs[i], r = n.m.root, H;
      try {
        if (n.role === "walk") {
          var sp = 1.5;
          n.x += sp * n.dir * dt; if (n.x > 30) n.x = -30; if (n.x < -30) n.x = 30;
          r.position.set(n.x, 0.02, n.z); r.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          H = { state: "idle", t: st.t, speed: sp, grounded: true };
        } else {
          n.t += dt;
          var HOP = 0.95, REST = 0.45, cyc = HOP + REST, a = L[n.seg], b = L[n.seg + 1];
          if (!b) { n.seg = 0; a = L[0]; b = L[1]; }
          var u = n.t % cyc, k = Math.min(1, u / HOP), air = u < HOP;
          r.position.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k) + (air ? Math.sin(k * Math.PI) * 2.6 : 0), lerp(a[2], b[2], k));
          r.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
          if (n.t >= cyc) { n.t -= cyc; n.seg++; if (n.seg >= L.length - 1) n.seg = 0; }
          H = { state: "idle", t: st.t, speed: air ? 8 : 0, grounded: !air };
        }
        if (n.m.animate) n.m.animate(dt, H);
      } catch (e) { /* one NPC misbehaving never stops the scene */ }
    }
  }
  function animWorld(dt) {
    var t = st.t, i;
    for (i = 0; i < st.lamps.length; i++) { var lp = st.lamps[i]; lp.l.intensity = lp.base * (0.82 + 0.12 * Math.sin(t * 9 + lp.ph) + 0.06 * Math.sin(t * 23 + lp.ph * 2)); }
    for (i = 0; i < st.birds.length; i++) {
      var b = st.birds[i], f = Math.sin(t * 7 + b.ph) * 0.55;
      b.g.position.x += b.v * dt; if (b.g.position.x > 75) b.g.position.x = -75;
      b.g.position.y += Math.sin(t * 0.8 + b.ph) * 0.01; b.l.rotation.z = f; b.r.rotation.z = -f; b.g.rotation.y = -Math.PI / 2;
    }
    var p = st.petals;
    if (p) {
      var a = p.a, sl = st.calm ? 0.4 : 1;
      for (i = 0; i < p.n; i++) {
        var v = p.v[i], j = i * 3;
        a[j] += (v[0] + Math.sin(t * 1.3 + v[2]) * 0.4) * dt * sl; a[j + 1] -= v[1] * dt * sl; a[j + 2] += Math.cos(t * 0.9 + v[2]) * 0.2 * dt * sl;
        if (a[j] > 14 || a[j + 1] < 0) { a[j] = -14 + Math.random() * 6; a[j + 1] = 4 + Math.random() * 8; a[j + 2] = -16 + Math.random() * 22; }
      }
      var at = p.g.attributes && p.g.attributes.position; if (at) at.needsUpdate = true;
    }
  }
  function cameraAt(t, push) {
    var Y0 = st.deckY, portrait = st.h > st.w;
    var ang = 0.62 + (st.calm ? 0.04 : 0.24) * Math.sin(t * 0.07), R = (portrait ? 6.6 : 5.4) + 0.3 * Math.sin(t * 0.11);
    var cx = Math.sin(ang) * R, cy = Y0 + 2.0 + 0.15 * Math.sin(t * 0.13), cz = Math.cos(ang) * R;
    var lx = portrait ? 0.2 : 2.4, ly = Y0 + (portrait ? 2.6 : 1.9), lz = -7;
    if (!st.calm && t < FLY) {   // fly-in: from high over the far village back to the rooftop
      var k = ease(t / FLY);
      cx = lerp(-16, cx, k); cy = lerp(17, cy, k); cz = lerp(-30, cz, k) + Math.sin(k * Math.PI) * 14;
      lx = lerp(0, lx, k); ly = lerp(Y0 + 1, ly, k); lz = lerp(2, lz, k);
    }
    if (push > 0) { var e = ease(push); cx = lerp(cx, lx, e * 0.45); cy = lerp(cy, ly, e * 0.45); cz = lerp(cz, lz, e * 0.45); }
    return [cx, cy, cz, lx, ly, lz];
  }
  function size() {
    if (!st.R || !st.cam) return;
    var w = Math.max(1, Math.round(W.innerWidth || 800)), h = Math.max(1, Math.round(W.innerHeight || 450));
    if (w === st.w && h === st.h) return;
    st.w = w; st.h = h;
    st.R.setSize(w, h, false);
    st.cam.aspect = w / h; st.cam.fov = h > w ? 58 : 42; st.cam.updateProjectionMatrix && st.cam.updateProjectionMatrix();
  }
  function frame(now) {
    st.raf = 0;
    if (st.state !== "running") return;
    if (!st.root || !st.root.parentNode) { stop("gone"); return; }   // up132 removed its overlay
    st.raf = W.requestAnimationFrame(frame);
    if (D.hidden) { st.last = now; return; }
    if (st.cap && st.lastDraw && now - st.lastDraw < 1000 / st.cap - 1.5) return;
    var dt = st.last ? Math.min(0.05, (now - st.last) / 1000) : 1 / 60; st.last = now; st.lastDraw = now;
    if (!st.leaving && st.root.classList && st.root.classList.contains("t132Out")) st.leaving = st.t;
    st.t += dt; st.frames++;
    try {
      animPlayer(dt); animNpcs(dt); animWorld(dt);
      var push = st.leaving ? Math.min(1, (st.t - st.leaving) / PUSH) : 0, c = cameraAt(st.t, push);
      st.cam.position.set(c[0], c[1], c[2]); st.cam.lookAt(c[3], c[4], c[5]);
      if (push && st.cam.updateProjectionMatrix) { st.cam.fov = (st.h > st.w ? 58 : 42) - push * 8; st.cam.updateProjectionMatrix(); }
      if (st.sh) { st.sh.position.set(-20 + c[0] * 0.2, 18, -40); }
      st.R.render(st.scene, st.cam);
    } catch (e) { st.err = String(e && e.message || e); fallback("render"); }
  }

  // ---------- lifecycle ----------
  function start(opts) {
    opts = opts || {};
    if (st.state === "running") return false;
    var root = D.getElementById ? D.getElementById("slTitle132") : null;
    if (!root) return false;
    var keep = { disposed: st.disposed, geoDisposed: st.geoDisposed };
    st = fresh(); st.disposed = keep.disposed; st.geoDisposed = keep.geoDisposed;
    st.root = root; st.bg = root.querySelector ? root.querySelector(".t132Bg") : null;
    if (!want3d() && !opts.force) { st.mode = "2d"; st.reason = "off"; st.state = "fallback"; return false; }
    try { if (W.SL && (W.SL.playing || (W.SL.game && (W.SL.game.introActive || W.SL.game.cineActive)))) { st.mode = "2d"; st.reason = "playing"; st.state = "fallback"; return false; } } catch (e) {}
    var api = W.__SLt133;
    if (!api || !api.ext || typeof api.Rn !== "function") { st.state = "running"; fallback("nohook"); return false; }
    st.tier = pickTier(); st.cap = pickCap(st.tier); st.calm = reduced() || root.classList && root.classList.contains("t132Calm");
    var cv = D.createElement("canvas"); cv.className = "t132Bg t133Gl"; cv.setAttribute("aria-hidden", "true");
    st.cv = cv;
    try { if (st.bg && st.bg.nextSibling !== undefined && root.insertBefore) root.insertBefore(cv, st.bg.nextSibling || null); else root.insertBefore ? root.insertBefore(cv, root.firstChild || null) : root.appendChild(cv); } catch (e) { root.appendChild(cv); }
    st.state = "running"; st.mode = "3d";
    var ext;
    try { ext = api.ext; build({ ext: ext, Rn: api.Rn, rig: api.rig, prof: api.prof }, st.tier); }
    catch (e) { st.err = String(e && e.message || e); fallback(/model/.test(st.err) ? "model" : "webgl"); return false; }
    on(cv, "webglcontextlost", function (e) { try { e.preventDefault && e.preventDefault(); } catch (x) {} fallback("contextlost"); }, false);
    on(W, "resize", size, false);
    on(W, "orientationchange", function () { st.w = 0; size(); }, false);
    size();
    try { var c = cameraAt(0, 0); st.cam.position.set(c[0], c[1], c[2]); st.cam.lookAt(c[3], c[4], c[5]); st.R.render(st.scene, st.cam); }
    catch (e) { st.err = String(e && e.message || e); fallback("render"); return false; }
    if (st.bg && st.bg.style) st.bg.style.visibility = "hidden";   // the 3D scene now covers up132's 2D art
    st.raf = W.requestAnimationFrame(frame);
    try { W.dispatchEvent && W.CustomEvent && W.dispatchEvent(new W.CustomEvent("sl:title133", { detail: { state: "running", tier: st.tier.name } })); } catch (e) {}
    return true;
  }
  function stop(how) {
    if (st.state !== "running" && st.state !== "fallback") return false;
    teardown();
    if (st.bg && st.bg.style) st.bg.style.visibility = "";
    st.state = "done"; st.reason = st.reason || how || "";
    st.root = null; st.bg = null;
    return true;
  }
  function onTitle(e) {
    var s = e && e.detail && e.detail.state;
    if (s === "shown") start({});
    else if (s === "done") stop("done");
  }
  W.addEventListener && W.addEventListener("sl:title132", onTitle, false);
  // title132 may already be up if this file loaded late
  try { if (W.__slTitle132 && W.__slTitle132.state && W.__slTitle132.state() === "shown") start({}); } catch (e) {}

  W.__slTitle133 = {
    covers: function () { return st.state === "running" && st.mode === "3d"; },
    state: function () { return st.state; },
    mode: function () { return st.mode; },
    reason: function () { return st.reason; },
    tier: function () { return st.tier ? st.tier.name : ""; },
    _debug: function () {
      return { raf: st.raf, listeners: st.listeners.length, owned: st.owned.length, models: st.models.length, npcs: st.npcs.length,
        birds: st.birds.length, petals: st.petals ? st.petals.n : 0, lights: st.lamps.length, shadows: !!(st.R && st.R.shadowMap && st.R.shadowMap.enabled),
        cap: st.cap, frames: st.frames, disposed: st.disposed, geoDisposed: st.geoDisposed, renderer: !!st.R, canvas: !!st.cv, err: st.err,
        leaving: !!st.leaving, calm: st.calm, clip: st.clip ? st.clip.id : "", t: st.t };
    },
    _start: function (o) { return start(o || { force: true }); },
    _stop: function () { return stop("api"); },
    _camera: cameraAt
  };
})(typeof window !== "undefined" ? window : undefined);
