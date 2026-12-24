/* sl2world280.js: m280 "SL2 only" mode for Shinobi Legacy 2 (build 1266).
   When the owner has unlocked (window.__slOwnerPass === 1 or localStorage.slSL2m2Owner === "1") the game runs the
   new SL2 map instead of the SL1 world:
     - game.js buildScene() hands the scene to window.__SL280build (anchored patch): the SL1 terrain, villages, NPCs,
       dummies, rogues, boss, herbs and SL1 sites are never built; this file builds the 4x SL2 map instead.
     - ground / height / zone name / spawn / player clamp read this file's terrain (anchored patches, see NOTES.md).
     - SL1 overworld, village content, SL1 respawn hospitals, bounty / duel spawns and SL1 sites' interactions are
       switched off on the game object (own properties, removed again by SL280.off()).
     - Saves: profile.pos keeps the SL1 position untouched; the SL2 position lives in profile.sl2pos (+ localStorage
       backup slM280pos:<char>). Nothing is ever reset or wiped.
   Map: 12.8 x 9 km (1 svg unit of the 4x plan = 16 m, x = 16*sx - 7688, z = 16*sy - 5162). Ten raised plateaus
   joined by 17 stone bridges, sea channels, carved rivers, waterfalls, cliffs, the north cliff wall, region ground
   colours, region trees (instanced), grass near the player, 12 Waygates, landmarks at low detail. Firstlight,
   Cindervale (Kindlehollow, Lumen Fountain) and the Proving Grounds isle are full detail (sl2map280.js).
   Perf: 256 m terrain tiles streamed around the player from a pooled mesh set (no per-frame allocations), fog and
   view distance capped at 170 / 210 / 250 / 280 m by graphics tier (SL2Gfx269 Low / Medium / High, Ultra only with
   perf127 fx 3). Trees are 5 InstancedMesh draws refilled only when the player changes tile.
   Kill switch: localStorage.slM280 = "0" -> nothing below runs and every game.js patch is a no-op (build 1265).
   Errors: each feature (stream, trees, grass, map, sweep, tick) switches itself off after 3 errors. */
(function () {
  "use strict";
  var W = window;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  function lset(k, v) { try { W.localStorage.setItem(k, v); } catch (e) {} }
  if (ls("slM280") === "0") { W.SL280 = { VERSION: "m280", killed: true, on: function () { return false; } }; return; }
  if (W.SL280 && W.SL280.VERSION) return;
  /* auto-disable: 3 failed SL2 world builds in a row -> behave exactly like the kill switch (build 1265) */
  if ((+ls("slM280crash") | 0) >= 3) { W.SL280 = { VERSION: "m280", killed: true, auto: true, on: function () { return false; } }; return; }
  var VERSION = "m280";

  /* ------------------------------------------------ gate */
  function owner() {
    try { if (W.__slOwnerPass === 1 || W.__slOwnerPass === true) return true; } catch (e) {}
    return ls("slSL2m2Owner") === "1";
  }
  var S = { off: false, game: null, world: null, built: 0, errs: {}, lastErr: null, ov: [], tier: -1, guarded: [] };
  function active() { return !S.off && owner(); }
  try { Object.defineProperty(W, "__SL280on", { get: active, configurable: true }); } catch (e) {}
  if (active()) { try { W.__SL2live = true; } catch (e) {} }   // every SL2 system on for the owner
  function fail(k, e) {
    S.errs[k] = (S.errs[k] | 0) + 1; S.lastErr = k + ": " + String(e && (e.stack || e.message) || e).slice(0, 300);
    try { console.warn("[m280]", S.lastErr); } catch (x) {}
  }
  function ok(k) { return (S.errs[k] | 0) < 3; }

  /* ------------------------------------------------ math helpers */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sst(a, b, t) { var x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function rng(seed) { var s = (seed >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function hash2(x, z) { var h = (x * 374761393 + z * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  /* ------------------------------------------------ map layout (4x plan, svg units -> metres) */
  var U = 16, X0 = -7688, Z0 = -5162, MAPW = 800 * U, MAPH = 560 * U;
  function wx(s) { return s * U + X0; }
  function wz(s) { return s * U + Z0; }
  var SEA = -0.55, FLOOR = -9, CLIFF = 38, SHRINK = 5;
  var BOUND = { x0: X0 + 24, x1: X0 + MAPW - 24, z0: Z0 + 24, z1: Z0 + MAPH - 24 };
  /* id, name, village, bbox [sx0,sy0,sx1,sy1], plateau top (m), ground colour, relief kind, trees/bush/rock per 256 m tile, species, pin */
  var REG = [
    { id: "riftmouth", name: "The Riftmouth", vil: null, bb: [244, 37, 579, 161], top: 34, col: 0x7c8a6a, kind: "crater", dens: [160, 150, 120], sp: "cone", pin: [400, 112] },
    { id: "galecliff", name: "Galecliff Peaks", vil: "Skyforge", bb: [8, 51, 243, 192], top: 30, col: 0x7d9c7e, kind: "peaks", dens: [220, 90, 110], sp: "cone", pin: [125, 150] },
    { id: "duskdune", name: "Duskdune", vil: "Glasswind", bb: [562, 50, 796, 209], top: 22, col: 0xd5b278, kind: "mesa", dens: [25, 80, 60], sp: "dry", pin: [682, 135] },
    { id: "saltreach", name: "Saltreach", vil: "Wavecrest", bb: [5, 207, 182, 334], top: 20, col: 0x6aa687, kind: "hills", dens: [140, 160, 70], sp: "mist", pin: [98, 266] },
    { id: "cindervale", name: "Cindervale", vil: "Kindlehollow", bb: [257, 169, 534, 332], top: 12, col: 0x587f38, kind: "hills", dens: [450, 400, 40], sp: "autumn", pin: [360.5, 232] },
    { id: "firstlight", name: "Firstlight", vil: "Firstlight", bb: [561, 218, 783, 345], top: 14, col: 0x8cc46a, kind: "hills", dens: [60, 120, 15], sp: "town", pin: [668, 282] },
    { id: "ashmaw", name: "Ashmaw Citadel", vil: null, bb: [42, 342, 264, 499], top: 24, col: 0x4e3d37, kind: "volcano", dens: [80, 40, 140], sp: "dead", pin: [150, 436] },
    { id: "proving", name: "Proving Grounds", vil: null, bb: [288, 369, 444, 480], top: 10, col: 0x86b86a, kind: "hills", dens: [70, 80, 10], sp: "town", pin: [370.5, 444] },
    { id: "scrapgulch", name: "Scrapgulch", vil: "Scrapgulch", bb: [457, 423, 642, 540], top: 14, col: 0xa48a60, kind: "gulch", dens: [60, 110, 80], sp: "dead", pin: [552, 462] },
    { id: "redstone", name: "Redstone", vil: "Anvilrest", bb: [641, 349, 796, 513], top: 26, col: 0x8a4c38, kind: "hills", dens: [120, 90, 90], sp: "iron", pin: [722, 446] }
  ];
  var RI = {};
  REG.forEach(function (r, i) {
    r.i = i; RI[r.id] = r;
    r.cx = wx((r.bb[0] + r.bb[2]) / 2); r.cz = wz((r.bb[1] + r.bb[3]) / 2);
    r.hx = ((r.bb[2] - r.bb[0]) / 2 - SHRINK) * U; r.hz = ((r.bb[3] - r.bb[1]) / 2 - SHRINK) * U;
    r.rmin = Math.min(r.hx, r.hz);
    r.px = wx(r.pin[0]); r.pz = wz(r.pin[1]);
    r.x0 = r.cx - r.hx - 60; r.x1 = r.cx + r.hx + 60; r.z0 = r.cz - r.hz - 60; r.z1 = r.cz + r.hz + 60;
    r.colR = ((r.col >> 16) & 255) / 255; r.colG = ((r.col >> 8) & 255) / 255; r.colB = (r.col & 255) / 255;
  });
  /* full-detail areas (sl2map280.js): flattened to the plateau top */
  var AREAS = [
    { id: "F", name: "Firstlight", reg: "firstlight", x: 3000, z: -650, r0: 150, r1: 230 },
    { id: "CV", name: "Kindlehollow \u00b7 Cindervale", reg: "cindervale", x: -1928, z: -1450, r0: 165, r1: 245 },
    { id: "PG", name: "Proving Grounds", reg: "proving", x: -1768, z: 1942, r0: 125, r1: 190 }
  ];
  /* low-detail villages and landmarks: flattened pads */
  var PADS = [
    { reg: "galecliff", name: "Skyforge \u00b7 Galecliff", x: wx(125), z: wz(150), r0: 90, r1: 160 },
    { reg: "saltreach", name: "Wavecrest \u00b7 Saltreach", x: wx(98), z: wz(266), r0: 90, r1: 160 },
    { reg: "duskdune", name: "Glasswind \u00b7 Duskdune", x: wx(682), z: wz(135), r0: 90, r1: 160 },
    { reg: "redstone", name: "Anvilrest \u00b7 Redstone", x: wx(722), z: wz(446), r0: 90, r1: 160 },
    { reg: "scrapgulch", name: "Scrapgulch", x: wx(552), z: wz(462), r0: 80, r1: 140 },
    { reg: "riftmouth", name: "Founders' Rest", x: wx(430), z: wz(64), r0: 70, r1: 120 }
  ];
  var CRATER = { x: wx(400), z: wz(112) }, VOLC = { x: wx(150), z: wz(436) };
  /* rivers (svg polylines, carved below sea level, run off the plateau edge as waterfalls) */
  var RIVERS = [
    [[160, 62], [152, 104], [146, 130], [158, 178], [150, 205]],
    [[60, 214], [74, 246], [122, 290], [150, 318], [176, 345]],
    [[700, 357], [688, 400], [676, 470], [662, 525]],
    [[470, 178], [452, 222], [462, 280], [488, 342]],
    [[700, 60], [712, 110], [742, 160], [768, 215]]
  ].map(function (p) {
    var pts = p.map(function (q) { return [wx(q[0]), wz(q[1])]; }), x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    pts.forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); });
    return { pts: pts, x0: x0 - 40, x1: x1 + 40, z0: z0 - 40, z1: z1 + 40 };
  });
  function riverDist(x, z) {
    var best = 1e9;
    for (var r = 0; r < RIVERS.length; r++) {
      var R = RIVERS[r]; if (x < R.x0 || x > R.x1 || z < R.z0 || z > R.z1) continue;
      for (var i = 0; i + 1 < R.pts.length; i++) {
        var a = R.pts[i], b = R.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
        var t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0, 1), ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = ex * ex + ez * ez;
        if (d < best) best = d;
      }
    }
    return Math.sqrt(best);
  }

  /* ------------------------------------------------ terrain height (analytic, cached on an 8 m grid) */
  function regEdge(r, x, z) {   // metres inside the plateau edge (negative = sea)
    var a = Math.abs(x - r.cx) / r.hx, b = Math.abs(z - r.cz) / r.hz, a2 = a * a, b2 = b * b;
    var d = Math.sqrt(Math.sqrt(a2 * a2 + b2 * b2));
    d += 0.05 * (Math.sin(x * 0.0021 + r.i) * Math.cos(z * 0.0017 - r.i) + 0.5 * Math.sin(x * 0.0063 + z * 0.0049));
    return (1 - d) * r.rmin;
  }
  function relief(r, x, z, e) {
    var k = sst(40, 240, e), n = 1.4 * Math.sin(x * 0.011 + r.i) * Math.cos(z * 0.009) + 0.8 * Math.sin(x * 0.023 + z * 0.017);
    var h = n * sst(10, 80, e);
    if (r.kind === "peaks") { var p = Math.sin(x * 0.0037 + 1) * Math.cos(z * 0.0043 + 0.4); h += k * 46 * Math.pow(Math.abs(p), 1.6) + k * 8 * Math.sin(x * 0.009) * Math.sin(z * 0.011); }
    else if (r.kind === "mesa") { var v = Math.sin(x * 0.0041) * Math.cos(z * 0.0036 + 0.7); h += k * (v > 0.42 ? 18 : v > 0.25 ? (v - 0.25) / 0.17 * 18 : 0); }
    else if (r.kind === "volcano") { var dv = Math.hypot(x - VOLC.x, z - VOLC.z); h += 74 * (1 - sst(70, 560, dv)) - 36 * (1 - sst(30, 95, dv)); }
    else if (r.kind === "crater") {
      var dc = Math.hypot(x - CRATER.x, z - CRATER.z); h += -15 * (1 - sst(140, 330, dc)) + 6 * sst(260, 420, dc) * (1 - sst(420, 600, dc));
      h += 96 * sst(wz(50), wz(26), z) * (x > wx(222) && x < wx(588) ? 1 : 0);   // the north cliff wall
    } else if (r.kind === "gulch") { var gq = Math.abs(Math.sin(x * 0.0029 + 0.8)); h -= k * 10 * (1 - sst(0.05, 0.25, gq)); }
    else h += k * 4 * Math.sin(x * 0.0051 + r.i) * Math.cos(z * 0.0047);
    return h;
  }
  function hRaw(x, z) {
    var best = FLOOR, br = null, be = -1e9;
    for (var i = 0; i < REG.length; i++) {
      var r = REG[i]; if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue;
      var e = regEdge(r, x, z); if (e <= -12) continue;
      var s = sst(-10, CLIFF, e), h = FLOOR + (r.top + relief(r, x, z, e) - FLOOR) * s;
      if (h > best) { best = h; br = r; be = e; }
    }
    if (!br) return best;
    var top = br.top, w = 0, j;
    for (j = 0; j < AREAS.length; j++) { var A = AREAS[j], d = Math.hypot(x - A.x, z - A.z); if (d < A.r1) w = Math.max(w, 1 - sst(A.r0, A.r1, d)); }
    for (j = 0; j < PADS.length; j++) { var P = PADS[j], dp = Math.hypot(x - P.x, z - P.z); if (dp < P.r1) { w = Math.max(w, 1 - sst(P.r0, P.r1, dp)); if (P.reg !== br.id) top = RI[P.reg].top; } }
    if (w > 0 && be > 0) best = best + (top - best) * w * sst(0, CLIFF, be);
    if (best > SEA) { var rd = riverDist(x, z); if (rd < 40) best = best + (SEA - 1.4 - best) * (1 - sst(7, 34, rd)); }
    return best;
  }
  var GC = 8, GB = 32, GN = GB + 1, TILE = GC * GB, NTX = Math.ceil(MAPW / TILE), NTZ = Math.ceil(MAPH / TILE);
  var CACHE = new Map(), CACHE_MAX = 700;
  function block(bx, bz) {
    var key = bx * 1024 + bz, b = CACHE.get(key);
    if (b) return b;
    if (CACHE.size >= CACHE_MAX) CACHE.clear();
    b = new Float32Array(GN * GN);
    var ox = X0 + bx * TILE, oz = Z0 + bz * TILE;
    for (var j = 0; j < GN; j++) for (var i = 0; i < GN; i++) b[j * GN + i] = hRaw(ox + i * GC, oz + j * GC);
    CACHE.set(key, b); return b;
  }
  function hGrid(x, z) {   // terrain surface (sea floor included)
    var fx = (x - X0) / GC, fz = (z - Z0) / GC;
    if (fx < 0 || fz < 0 || fx >= NTX * GB || fz >= NTZ * GB) return FLOOR;
    var ix = Math.floor(fx), iz = Math.floor(fz), bx = (ix / GB) | 0, bz = (iz / GB) | 0, b = block(bx, bz);
    var lx = ix - bx * GB, lz = iz - bz * GB, tx = fx - ix, tz = fz - iz, k = lz * GN + lx;
    var a = b[k], c = b[k + 1], d = b[k + GN], e = b[k + GN + 1];
    return (a + (c - a) * tx) * (1 - tz) + (d + (e - d) * tx) * tz;
  }
  function ground(x, z) { var h = hGrid(x, z); return h < SEA - 0.35 ? SEA - 0.35 : h; }   // SL1 rule: shallow water is wadeable
  function regionAt(x, z) {
    var best = null, be = -1e9;
    for (var i = 0; i < REG.length; i++) { var r = REG[i]; if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue; var e = regEdge(r, x, z); if (e > be) { be = e; best = r; } }
    return be > -30 ? best : null;
  }
  function zone(x, z) {
    var j;
    for (j = 0; j < AREAS.length; j++) if (Math.abs(x - AREAS[j].x) < AREAS[j].r0 && Math.abs(z - AREAS[j].z) < AREAS[j].r0) return AREAS[j].name;
    for (j = 0; j < PADS.length; j++) if (Math.abs(x - PADS[j].x) < PADS[j].r1 && Math.abs(z - PADS[j].z) < PADS[j].r1) return PADS[j].name;
    if (Math.abs(x - CRATER.x) < 330 && Math.abs(z - CRATER.z) < 330) return "Pillar of Ending \u00b7 The Riftmouth";
    var r = regionAt(x, z);
    if (r) return r.name;
    return onBridge(x, z) ? "Pilgrim Road" : "The Sea";
  }
  function clampPos(n) {
    if (n.x < BOUND.x0) n.x = BOUND.x0; else if (n.x > BOUND.x1) n.x = BOUND.x1;
    if (n.z < BOUND.z0) n.z = BOUND.z0; else if (n.z > BOUND.z1) n.z = BOUND.z1;
  }

  /* ------------------------------------------------ layout: bridges, Waygates, waterfalls (computed once) */
  var LINKS = [["cindervale", "riftmouth"], ["cindervale", "galecliff"], ["cindervale", "saltreach"], ["cindervale", "firstlight"],
    ["cindervale", "proving"], ["cindervale", "duskdune"], ["cindervale", "ashmaw"], ["cindervale", "scrapgulch"],
    ["galecliff", "riftmouth"], ["riftmouth", "duskdune"], ["duskdune", "firstlight"], ["firstlight", "redstone"],
    ["redstone", "scrapgulch"], ["scrapgulch", "proving"], ["proving", "ashmaw"], ["ashmaw", "saltreach"], ["saltreach", "galecliff"]];
  var WG = [   // Waygates: id, name, region, world x/z (the first three sit in the full-detail areas)
    { id: "firstlight", name: "Firstlight", reg: "firstlight", x: 3000, z: -578 },
    { id: "kindlehollow", name: "Kindlehollow", reg: "cindervale", x: -1832, z: -1460 },
    { id: "proving", name: "Proving Grounds", reg: "proving", x: 0, z: 0, pg: 1 },
    { id: "skyforge", name: "Skyforge", reg: "galecliff", x: wx(125), z: wz(150) + 70 },
    { id: "wavecrest", name: "Wavecrest", reg: "saltreach", x: wx(98) + 70, z: wz(266) },
    { id: "glasswind", name: "Glasswind", reg: "duskdune", x: wx(682), z: wz(135) + 70 },
    { id: "anvilrest", name: "Anvilrest", reg: "redstone", x: wx(722) - 70, z: wz(446) },
    { id: "scrapgulch", name: "Scrapgulch", reg: "scrapgulch", x: wx(552), z: wz(462) - 60 },
    { id: "ashmaw", name: "Ashmaw Outskirts", reg: "ashmaw", x: wx(205), z: wz(395) },
    { id: "riftmouth", name: "Riftmouth Crater Rim", reg: "riftmouth", x: wx(400), z: wz(112) + 400 },
    { id: "founders", name: "Founders' Rest", reg: "riftmouth", x: wx(430), z: wz(64) + 60 },
    { id: "fountain", name: "Lumen Fountain Road", reg: "cindervale", x: wx(398), z: wz(268) }
  ];
  var L = { done: false, bridges: [], falls: [] };
  function isLand(x, z) { return hRaw(x, z) > SEA + 2; }
  function shoreFrom(ax, az, bx, bz) {   // walk from a toward b, return the last land point before the water
    var dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, lx = ax, lz = az;
    for (var t = 0; t < len; t += 8) { var x = ax + ux * t, z = az + uz * t; if (!isLand(x, z)) return [lx, lz, t]; lx = x; lz = z; }
    return [lx, lz, len];
  }
  function layout() {
    if (L.done) return L;
    L.done = true;
    var core = W.__slMap280Core, pg = WG[2];
    if (core && core.PG) { var ix = core.PG[0], iz = core.PG[1], dx = core.F[0] - ix, dz = core.F[1] - iz, dl = Math.hypot(dx, dz); pg.x = ix + dx / dl * 90; pg.z = iz + dz / dl * 90; }
    else { pg.x = -1768 + 75; pg.z = 1942 - 50; }
    LINKS.forEach(function (lk) {
      var A = RI[lk[0]], B = RI[lk[1]];
      var a = shoreFrom(A.px, A.pz, B.px, B.pz), b = shoreFrom(B.px, B.pz, A.px, A.pz);
      var dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 20) return;
      var ux = dx / len, uz = dz / len, ax = a[0] - ux * 14, az = a[1] - uz * 14, bx = b[0] + ux * 14, bz = b[1] + uz * 14;
      var y0 = ground(ax, az) + 0.15, y1 = ground(bx, bz) + 0.15;
      L.bridges.push({ a: lk[0], b: lk[1], ax: ax, az: az, bx: bx, bz: bz, y0: y0, y1: y1, len: Math.hypot(bx - ax, bz - az), hw: 3.2 });
    });
    L.bridges.slice().sort(function (p, q) { return q.len - p.len; }).slice(0, 3).forEach(function (b) { b.tower = true; });
    // waterfalls: where each river leaves its plateau, plus one cliff fall per region facing the sea
    RIVERS.forEach(function (R) {
      for (var i = R.pts.length - 2; i >= 0; i--) {
        var a = R.pts[i], b = R.pts[i + 1];
        for (var t = 0; t <= 1; t += 0.02) {
          var x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, r = regionAt(x, z);
          if (r && regEdge(r, x, z) < 6 && regEdge(r, x, z) > -4) { var nx = b[0] - a[0], nz = b[1] - a[1], nl = Math.hypot(nx, nz); L.falls.push({ x: x, z: z, ux: nx / nl, uz: nz / nl, top: r.top, w: 16 }); return; }
        }
      }
    });
    REG.forEach(function (r, i) {
      var ang = i * 2.4 + 0.6, ux = Math.cos(ang), uz = Math.sin(ang), s = shoreFrom(r.cx, r.cz, r.cx + ux * 6000, r.cz + uz * 6000);
      L.falls.push({ x: s[0], z: s[1], ux: ux, uz: uz, top: hRaw(s[0] - ux * 20, s[1] - uz * 20), w: 12 });
    });
    return L;
  }
  function onBridge(x, z) {
    if (!L.done) return false;
    for (var i = 0; i < L.bridges.length; i++) {
      var b = L.bridges[i], dx = b.bx - b.ax, dz = b.bz - b.az, l2 = dx * dx + dz * dz, t = clamp(((x - b.ax) * dx + (z - b.az) * dz) / l2, 0, 1);
      var ex = x - b.ax - dx * t, ez = z - b.az - dz * t; if (ex * ex + ez * ez < 36) return true;
    }
    return false;
  }
  function wgUnlocked(p) {
    var list = p && Array.isArray(p.sl2wg) ? p.sl2wg : null;
    if (!list) { try { list = JSON.parse(ls("slM280wg") || "[]"); } catch (e) { list = []; } }
    if (list.indexOf("firstlight") < 0) list = ["firstlight"].concat(list);
    return list;
  }
  function wgUnlock(p, id) {
    var list = wgUnlocked(p); if (list.indexOf(id) >= 0) return false;
    list.push(id); if (p) p.sl2wg = list.slice(); lset("slM280wg", JSON.stringify(list)); return true;
  }

  /* ------------------------------------------------ tiers */
  var TIERS = {
    fog: [170, 210, 250, 280], res: [12, 16, 24, 28], pool: [16, 20, 24, 28],
    treeR: [140, 180, 230, 270], caps: [[260, 200, 80, 200, 100], [520, 420, 160, 450, 200], [1000, 800, 300, 900, 380], [1600, 1300, 450, 1400, 600]],
    densK: [0.25, 0.45, 0.75, 0.85], grass: [0, 900, 1800, 3000], grassR: [0, 22, 28, 34], chunkR: [420, 520, 640, 760]
  };
  var TNAME = { low: 0, medium: 1, high: 2, ultra: 3 };
  function tierNow(q) {
    try {
      var G = W.SL2Gfx269, t = G && G.tier ? G.tier() : "off";
      if (t in TNAME) {
        var fx = W.__slPerf127 && W.__slPerf127.eff && W.__slPerf127.eff.fx;
        return t === "high" && fx === 3 ? 3 : TNAME[t];
      }
      if (typeof q === "string" && q in TNAME && !(W.__slPerf127 && W.__slPerf127.eff)) return TNAME[q];
      var core = W.__slMap280Core; if (core && core.tierOf) return clamp(core.tierOf(W.SL, W.__slPerf127), 0, 3);
    } catch (e) {}
    return 1;
  }

  /* ------------------------------------------------ three helpers */
  function lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function rgbL(hex, k) { k = k == null ? 1 : k; return [lin(((hex >> 16) & 255) / 255) * k, lin(((hex >> 8) & 255) / 255) * k, lin((hex & 255) / 255) * k]; }
  REG.forEach(function (r) { var c = rgbL(r.col); r.lR = c[0]; r.lG = c[1]; r.lB = c[2]; });
  var CS = { sand: rgbL(0xd8c9a0), deep: rgbL(0x2c4c58), rock: rgbL(0x8b857a), rock2: rgbL(0x6a645c), snow: rgbL(0xf1f4f6), leaf: rgbL(0xb0532b), lava: rgbL(0xff6a2a), path: rgbL(0xcdbf9b) };
  function classesOf(T) {
    var BG = T.BufferGeometry || (T.BoxGeometry && Object.getPrototypeOf(T.BoxGeometry.prototype).constructor);
    var BA = T.BufferAttribute || null, F32 = T.Float32BufferAttribute || null;
    if (!BA || !F32) {
      var tmp = new T.BoxGeometry(1, 1, 1), c = tmp.attributes.position.constructor;
      F32 = F32 || c; BA = BA || (Object.getPrototypeOf(c.prototype) && Object.getPrototypeOf(c.prototype).constructor !== Object ? Object.getPrototypeOf(c.prototype).constructor : c);
      if (tmp.dispose) tmp.dispose();
    }
    var M4 = T.Matrix4 || (T.Group ? new T.Group().matrix.constructor : null);
    return { BG: BG, BA: BA, F32: F32, M4: M4 };
  }
  function MBx() { this.p = []; this.c = []; }   // tiny mesh builder (same shape as sl2map280's MB)
  function mbOf() { var core = W.__slMap280Core; return core && core.MB ? new core.MB() : null; }
  function geoOf(K, mb) {
    if (!mb || !mb.p.length) return null;
    var g = new K.BG();
    g.setAttribute("position", new K.BA(new Float32Array(mb.p), 3));
    g.setAttribute("color", new K.BA(new Float32Array(mb.c), 3));
    if (g.computeVertexNormals) g.computeVertexNormals();
    if (g.computeBoundingSphere) g.computeBoundingSphere();
    return g;
  }

  /* ------------------------------------------------ the SL2 world (one per scene build) */
  function World(env) {
    this.env = env; this.T = env.T; this.K = classesOf(env.T); this.tier = clamp(env.tier | 0, 0, 3);
    this.res = []; this.tiles = new Map(); this.pool = []; this.empty = new Map(); this.queue = [];
    this.ptx = -999; this.ptz = -999; this.gx = 1e9; this.gz = 1e9; this.acc = 0; this.acc1 = 0; this.first = true;
    this.chunks = []; this.labels = []; this.region = null; this.decks = []; this.inst = []; this.instData = new Map();
    this.stats = { tier: this.tier, tiles: 0, tileTris: 0, tileBuilds: 0, trees: 0, treeTris: 0, grass: 0, grassTris: 0, chunkDraws: 0, chunkTris: 0,
      bridges: 0, waygates: WG.length, sliceDraws: 0, sliceTris: 0, staticTris: 0, buildMs: 0, unlocks: 0 };
    this.out = { night: 0 };
  }
  var WP = World.prototype;
  WP.track = function (o) { if (o) this.res.push(o); return o; };
  WP.toonMat = function () {
    var T = this.T, e = this.env, m = null;
    try { var b = e.toon ? e.toon(0xffffff) : null; if (b && b.clone) m = b.clone(); } catch (x) {}
    if (!m) m = new (T.MeshToonMaterial || T.MeshLambertMaterial || T.MeshBasicMaterial)({ color: 0xffffff });
    if (m.color && m.color.setHex) m.color.setHex(0xffffff);
    m.vertexColors = true; return this.track(m);
  };
  WP.build = function () {
    var t0 = Date.now(), T = this.T, e = this.env, self = this;
    layout();
    var root = new T.Group(); root.name = "sl2world280"; this.root = root; e.scene.add(root);
    this.vg = new T.Group(); this.vg.name = "sl2world280_vg"; root.add(this.vg);
    this.mToon = this.toonMat();
    this.mGlow = this.track(new T.MeshBasicMaterial({ vertexColors: true }));
    this.mFall = this.track(new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false, side: T.DoubleSide }));
    this.mSea = this.track(new (T.MeshToonMaterial || T.MeshBasicMaterial)({ color: 0x2f6fa8, transparent: true, opacity: 0.84, depthWrite: false }));
    this.buildSky();
    // sea: one plane that follows the player
    var sg = this.track(new T.PlaneGeometry(2600, 2600, 1, 1)); if (sg.rotateX) sg.rotateX(-Math.PI / 2);
    this.sea = new T.Mesh(sg, this.mSea); this.sea.position.y = SEA; this.sea.renderOrder = 1; this.sea.name = "sl2_sea"; root.add(this.sea);
    // terrain tile pool
    var res = TIERS.res[this.tier], n = res + 1, idx = [];
    for (var j = 0; j < res; j++) for (var i = 0; i < res; i++) { var a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    this.res_ = res; this.idx = idx; this.tileTris = res * res * 2;
    this.buildBridges(); this.buildChunks(); this.buildFoliage();
    try { this.buildSlice(); } catch (x) { fail("slice", x); }
    this.stats.buildMs = Date.now() - t0;
    return this;
  };
  WP.newTile = function () {
    var T = this.T, K = this.K, n = this.res_ + 1, g = this.track(new K.BG());
    var pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3);
    g.setAttribute("position", new K.BA(pos, 3)); g.setAttribute("color", new K.BA(col, 3)); g.setAttribute("normal", new K.BA(nor, 3));
    if (this.idxAttr) g.setIndex(this.idxAttr); else { g.setIndex(this.idx); this.idxAttr = g.index; }
    var m = new T.Mesh(g, this.mToon); m.name = "sl2_tile"; m.receiveShadow = !!this.env.hi; m.matrixAutoUpdate = false;
    return { mesh: m, geo: g, pos: g.attributes.position.array, col: g.attributes.color.array, nor: g.attributes.normal.array, key: -1 };
  };
  WP.fillTile = function (o, tx, tz) {
    var res = this.res_, n = res + 1, step = TILE / res, ox = X0 + tx * TILE, oz = Z0 + tz * TILE, P = o.pos, C = o.col, N = o.nor, d = step;
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var x = ox + i * step, z = oz + j * step, h = hGrid(x, z), k = (j * n + i) * 3;
      P[k] = x; P[k + 1] = h; P[k + 2] = z;
      var gx = hGrid(x - d, z) - hGrid(x + d, z), gz = hGrid(x, z - d) - hGrid(x, z + d), ny = 2 * d, il = 1 / Math.sqrt(gx * gx + ny * ny + gz * gz);
      N[k] = gx * il; N[k + 1] = ny * il; N[k + 2] = gz * il;
      var slope = Math.sqrt(gx * gx + gz * gz) / (2 * d), r = regionAt(x, z), cr, cg, cb;
      if (r) { cr = r.lR; cg = r.lG; cb = r.lB; } else { cr = CS.sand[0]; cg = CS.sand[1]; cb = CS.sand[2]; }
      var v = 0.9 + 0.1 * Math.sin(x * 0.07 + Math.cos(z * 0.05) * 2) * Math.cos(z * 0.06), t;
      cr *= v; cg *= v; cb *= v;
      if (r && r.id === "cindervale") { t = 0.35 * sst(0.4, 0.9, Math.sin(x * 0.021) * Math.sin(z * 0.017)); cr += (CS.leaf[0] - cr) * t; cg += (CS.leaf[1] - cg) * t; cb += (CS.leaf[2] - cb) * t; }
      if (r && r.id === "galecliff") { t = sst(44, 60, h); cr += (CS.snow[0] - cr) * t; cg += (CS.snow[1] - cg) * t; cb += (CS.snow[2] - cb) * t; }
      if (r && r.id === "ashmaw") { var dv = Math.hypot(x - VOLC.x, z - VOLC.z); t = 1 - sst(40, 90, dv); cr += (CS.lava[0] - cr) * t; cg += (CS.lava[1] - cg) * t; cb += (CS.lava[2] - cb) * t; }
      t = sst(0.55, 1.25, slope); cr += (CS.rock[0] - cr) * t; cg += (CS.rock[1] - cg) * t; cb += (CS.rock[2] - cb) * t;
      if (h < SEA + 1.2) { t = 1 - sst(SEA - 0.2, SEA + 1.2, h); cr += (CS.sand[0] - cr) * t; cg += (CS.sand[1] - cg) * t; cb += (CS.sand[2] - cb) * t; }
      if (h < SEA - 0.6) { t = sst(SEA - 0.6, FLOOR + 2, h); cr += (CS.deep[0] - cr) * t; cg += (CS.deep[1] - cg) * t; cb += (CS.deep[2] - cb) * t; }
      C[k] = cr; C[k + 1] = cg; C[k + 2] = cb;
    }
    var g = o.geo;
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.normal.needsUpdate = true;
    if (g.computeBoundingSphere) g.computeBoundingSphere();
    if (g.computeBoundingBox && g.boundingBox !== undefined && g.boundingBox !== null) g.computeBoundingBox();
    o.mesh.updateMatrix && o.mesh.updateMatrix();
  };
  function tileEmpty(tx, tz) {   // all sea: no mesh (the sea plane covers it)
    var b = block(tx, tz), mx = -1e9;
    for (var i = 0; i < b.length; i++) if (b[i] > mx) mx = b[i];
    return mx < SEA - 1.5;
  }
  /* ring order of tile offsets (radius 3 tiles), sorted once */
  var RING = (function () { var o = []; for (var dz = -3; dz <= 3; dz++) for (var dx = -3; dx <= 3; dx++) o.push([dx, dz, dx * dx + dz * dz]); o.sort(function (a, b) { return a[2] - b[2]; }); return o; })();
  function tileNear(tx, tz, px, pz) {   // distance from player to the tile rectangle
    var x0 = X0 + tx * TILE, z0 = Z0 + tz * TILE, dx = px < x0 ? x0 - px : px > x0 + TILE ? px - x0 - TILE : 0, dz = pz < z0 ? z0 - pz : pz > z0 + TILE ? pz - z0 - TILE : 0;
    return Math.sqrt(dx * dx + dz * dz);
  }
  WP.fogR = function () { var dd = this.dd || 200; return Math.min(TIERS.fog[this.tier], Math.max(120, dd + 50)); };
  WP.stream = function (px, pz, budget) {
    var ptx = Math.floor((px - X0) / TILE), ptz = Math.floor((pz - Z0) / TILE), R = this.fogR() + 20, i, o;
    var moved = ptx !== this.ptx || ptz !== this.ptz;
    if (moved || this.first) {
      this.ptx = ptx; this.ptz = ptz; this.queue.length = 0;
      this.tiles.forEach(function (t) { t.want = false; });
      for (i = 0; i < RING.length; i++) {
        var tx = ptx + RING[i][0], tz = ptz + RING[i][1]; if (tx < 0 || tz < 0 || tx >= NTX || tz >= NTZ) continue;
        if (tileNear(tx, tz, px, pz) > R) continue;
        var key = tx * 1024 + tz, have = this.tiles.get(key);
        if (have) { have.want = true; continue; }
        var em = this.empty.get(key); if (em === undefined) { em = tileEmpty(tx, tz); this.empty.set(key, em); }
        if (!em) this.queue.push(key);
      }
      var self = this, drop = [];
      this.tiles.forEach(function (t, k) { if (!t.want) drop.push(k); });
      for (i = 0; i < drop.length; i++) { o = this.tiles.get(drop[i]); this.tiles.delete(drop[i]); o.mesh.visible = false; if (o.mesh.parent) o.mesh.parent.remove(o.mesh); this.pool.push(o); }
      this.refillTrees(px, pz);
    }
    var nb = this.first ? 99 : budget;
    while (this.queue.length && nb-- > 0) {
      var k2 = this.queue.shift(), t2 = this.pool.pop() || this.newTile();
      this.fillTile(t2, (k2 / 1024) | 0, k2 % 1024); t2.key = k2; t2.want = true; t2.mesh.visible = true; this.root.add(t2.mesh);
      this.tiles.set(k2, t2); this.stats.tileBuilds++;
    }
    this.first = false;
    this.stats.tiles = this.tiles.size; this.stats.tileTris = this.tiles.size * this.tileTris;
  };

  /* ------------------------------------------------ foliage: 5 instanced species + grass */
  var SPECIES = {   // weights broad, cone, dead per region species; tints (hex)
    autumn: { w: [0.78, 0.08, 0.14], t: [0xc0532b, 0xe0a03a, 0xd8742c, 0x9a3a22, 0x7f9a3a] },
    cone: { w: [0.14, 0.72, 0.14], t: [0x2f5e3a, 0x3d6b45, 0x557a52, 0xc9d8cf] },
    dry: { w: [0.22, 0.28, 0.5], t: [0x8d8a4a, 0xa89a62, 0x6f7a3a] },
    mist: { w: [0.5, 0.5, 0], t: [0x3f7a62, 0x4f8a70, 0x6a9a7a] },
    town: { w: [0.62, 0.38, 0], t: [0x4f9a48, 0x5fae58, 0x2f5e3a] },
    dead: { w: [0.05, 0.15, 0.8], t: [0x3a302c, 0x5a4a40, 0x4a3a30] },
    iron: { w: [0.05, 0.6, 0.35], t: [0x2c3a30, 0x3a4a3c, 0x4a3a34] }
  };
  function protoBroad(mb) { mb.cyl(0, -0.3, 0, 0.34, 0.24, 2.6, 5, rgbL(0x6a6058)); mb.ell(0, 3.3, 0, 2.2, 1.8, 2.2, 6, 3, rgbL(0xffffff), false, rgbL(0xd8d8d8)); return mb; }
  function protoCone(mb) { mb.cyl(0, -0.3, 0, 0.3, 0.22, 1.5, 5, rgbL(0x6a6058)); mb.cyl(0, 1.1, 0, 2.1, 0, 3.6, 7, rgbL(0xe6e6e6)); mb.cyl(0, 3.3, 0, 1.5, 0, 3.0, 7, rgbL(0xffffff)); return mb; }
  function protoDead(mb) { var c = rgbL(0xd0c4b4); mb.cyl(0, -0.3, 0, 0.32, 0.14, 5.2, 5, c); mb.box(0.6, 2.6, 0, 1.6, 0.18, 0.18, 0.5, c); mb.box(-0.5, 3.3, 0.2, 1.3, 0.16, 0.16, 2.2, c); mb.box(0, 4.1, -0.4, 1.1, 0.14, 0.14, 1.2, c); return mb; }
  function protoBush(mb) { mb.ell(0, 0, 0, 1.2, 0.9, 1.2, 6, 2, rgbL(0xffffff), true); return mb; }
  function protoRock(mb) { mb.ell(0, -0.2, 0, 1.4, 0.95, 1.2, 5, 3, rgbL(0xd0d0d0), false, rgbL(0xa8a8a8)); return mb; }
  function protoGrass(mb) { var c = rgbL(0xffffff), c2 = rgbL(0x9a9a9a); for (var i = 0; i < 3; i++) { var a = i * 2.094, cx = Math.cos(a) * 0.08, sz = Math.sin(a) * 0.08, nx = -Math.sin(a) * 0.07, nz = Math.cos(a) * 0.07; mb.v(cx - nx, 0, sz - nz, c2); mb.v(cx + nx, 0, sz + nz, c2); mb.v(cx * 3, 0.62, sz * 3, c); } return mb; }
  var KINDS = 5;   // 0 broad, 1 cone, 2 dead, 3 bush, 4 rock
  function excluded(x, z, pad) {
    var j;
    for (j = 0; j < AREAS.length; j++) { var A = AREAS[j]; if (Math.abs(x - A.x) < A.r1 + pad && Math.abs(z - A.z) < A.r1 + pad && Math.hypot(x - A.x, z - A.z) < A.r1 + pad) return true; }
    for (j = 0; j < PADS.length; j++) { var P = PADS[j]; if (Math.abs(x - P.x) < P.r0 && Math.abs(z - P.z) < P.r0) return true; }
    for (j = 0; j < WG.length; j++) if (Math.abs(x - WG[j].x) < 18 && Math.abs(z - WG[j].z) < 18) return true;
    for (j = 0; j < L.bridges.length; j++) { var b = L.bridges[j]; if (Math.hypot(x - b.ax, z - b.az) < 26 || Math.hypot(x - b.bx, z - b.bz) < 26) return true; }
    if (Math.hypot(x - CRATER.x, z - CRATER.z) < 150) return true;
    return riverDist(x, z) < 14;
  }
  function tileInstances(tx, tz, tier) {   // [x, y, z, scale, yaw, kind, r, g, b] * n, deterministic
    var ox = X0 + tx * TILE, oz = Z0 + tz * TILE, rc = regionAt(ox + TILE / 2, oz + TILE / 2) || regionAt(ox, oz) || regionAt(ox + TILE, oz + TILE);
    if (!rc) return new Float32Array(0);
    var K = TIERS.densK[tier], rnd = rng(tx * 7919 + tz * 104729 + 17), nT = Math.round(rc.dens[0] * K), nB = Math.round(rc.dens[1] * K), nR = Math.round(rc.dens[2] * K);
    var out = new Float32Array((nT + nB + nR) * 9), n = 0;
    for (var q = 0; q < nT + nB + nR; q++) {
      var x = ox + rnd() * TILE, z = oz + rnd() * TILE, sc = rnd(), yaw = rnd() * 6.283, pick = rnd(), tp = rnd();
      var h = hGrid(x, z); if (h < SEA + 1.2) continue;
      var r = regionAt(x, z); if (!r) continue;
      var kind;
      if (q < nT) {
        var m = Math.sin(x * 0.012 + z * 0.004) + 0.8 * Math.sin(z * 0.0095 - x * 0.006) + 0.5 * Math.sin(x * 0.031) * Math.cos(z * 0.027);
        if (m < -0.45) continue;   // glades: keeps well over 25 % open ground
        var w = SPECIES[r.sp].w; kind = pick < w[0] ? 0 : pick < w[0] + w[1] ? 1 : 2;
      } else kind = q < nT + nB ? 3 : 4;
      if (kind !== 4 && Math.abs(hGrid(x + 4, z) - hGrid(x - 4, z)) + Math.abs(hGrid(x, z + 4) - hGrid(x, z - 4)) > 6) continue;
      if (excluded(x, z, kind === 4 ? 2 : 6)) continue;
      var tl = SPECIES[r.sp].t, hex = kind === 4 ? (r.id === "redstone" || r.id === "ashmaw" ? 0x8a5a4a : 0x9a958c) : kind === 3 ? r.col : tl[(tp * tl.length) | 0];
      if (r.id === "galecliff" && kind === 1 && h > 46) hex = 0xc9d8cf;
      var c = rgbL(hex), s = kind === 3 ? 0.7 + sc * 0.7 : kind === 4 ? 0.5 + sc * 1.4 : 0.8 + sc * 0.7, k = n * 9;
      out[k] = x; out[k + 1] = h; out[k + 2] = z; out[k + 3] = s; out[k + 4] = yaw; out[k + 5] = kind; out[k + 6] = c[0]; out[k + 7] = c[1]; out[k + 8] = c[2]; n++;
    }
    return out.subarray(0, n * 9);
  }
  WP.buildFoliage = function () {
    var T = this.T, K = this.K, e = this.env, IM = e.IM || T.InstancedMesh, core = W.__slMap280Core;
    this.instOk = !!(IM && core && core.MB && K.M4);
    if (!this.instOk) return;
    var caps = TIERS.caps[this.tier], protos = [protoBroad, protoCone, protoDead, protoBush, protoRock], col = new T.Color(1, 1, 1);
    this.instTris = [];
    for (var k = 0; k < KINDS; k++) {
      var mb = protos[k](new core.MB()), g = this.track(geoOf(K, mb)), im = new IM(g, this.mToon, caps[k]);
      if (im.setColorAt) im.setColorAt(0, col);
      im.count = 0; im.frustumCulled = false; im.name = "sl2_trees" + k; im.castShadow = !!e.hi && this.tier >= 2;
      this.root.add(im); this.inst.push(im); this.instTris.push(mb.tris());
    }
    var gc = TIERS.grass[this.tier];
    if (gc > 0) {
      var gmb = protoGrass(new core.MB()), gg = this.track(geoOf(K, gmb)), gm = this.track(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
      var gi = new IM(gg, gm, gc); if (gi.setColorAt) gi.setColorAt(0, col);
      gi.count = 0; gi.frustumCulled = false; gi.name = "sl2_grass"; this.root.add(gi); this.grass = gi; this.grassTris = gmb.tris();
    }
  };
  function writeInst(im, i, x, y, z, s, yaw, r, g, b) {
    var a = im.instanceMatrix.array, o = i * 16, c = Math.cos(yaw) * s, sn = Math.sin(yaw) * s;
    a[o] = c; a[o + 1] = 0; a[o + 2] = -sn; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = s; a[o + 6] = 0; a[o + 7] = 0;
    a[o + 8] = sn; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
    if (im.instanceColor) { var ca = im.instanceColor.array, p = i * 3; ca[p] = r; ca[p + 1] = g; ca[p + 2] = b; }
  }
  WP.refillTrees = function (px, pz) {
    if (!this.instOk || !ok("trees")) return;
    try {
      var caps = TIERS.caps[this.tier], R = Math.min(TIERS.treeR[this.tier], this.fogR()), R2 = R * R, cnt = this.cnt || (this.cnt = [0, 0, 0, 0, 0]), tris = 0, i, k;
      for (k = 0; k < KINDS; k++) cnt[k] = 0;
      var ptx = Math.floor((px - X0) / TILE), ptz = Math.floor((pz - Z0) / TILE);
      for (i = 0; i < RING.length; i++) {
        var tx = ptx + RING[i][0], tz = ptz + RING[i][1]; if (tx < 0 || tz < 0 || tx >= NTX || tz >= NTZ) continue;
        if (tileNear(tx, tz, px, pz) > R) continue;
        var key = tx * 1024 + tz, d = this.instData.get(key);
        if (!d) { if (this.instData.size > 260) this.instData.clear(); d = tileInstances(tx, tz, this.tier); this.instData.set(key, d); }
        for (var j = 0; j < d.length; j += 9) {
          var dx = d[j] - px, dz = d[j + 2] - pz; if (dx * dx + dz * dz > R2) continue;
          k = d[j + 5]; if (cnt[k] >= caps[k]) continue;
          writeInst(this.inst[k], cnt[k], d[j], d[j + 1], d[j + 2], d[j + 3], d[j + 4], d[j + 6], d[j + 7], d[j + 8]); cnt[k]++;
        }
      }
      var all = 0;
      for (k = 0; k < KINDS; k++) { var im = this.inst[k]; im.count = cnt[k]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; all += cnt[k]; tris += cnt[k] * this.instTris[k]; }
      this.stats.trees = all; this.stats.treeTris = Math.round(tris);
    } catch (x) { fail("trees", x); }
  };
  WP.refillGrass = function (px, pz) {
    var gi = this.grass; if (!gi || !ok("grass")) return;
    try {
      var N = TIERS.grass[this.tier], R = TIERS.grassR[this.tier], cs = Math.sqrt(Math.PI * R * R / N), n = 0, R2 = R * R;
      var ix0 = Math.floor((px - R) / cs), ix1 = Math.floor((px + R) / cs), iz0 = Math.floor((pz - R) / cs), iz1 = Math.floor((pz + R) / cs);
      for (var iz = iz0; iz <= iz1 && n < N; iz++) for (var ix = ix0; ix <= ix1 && n < N; ix++) {
        var hx = hash2(ix, iz), hz = hash2(iz + 7, ix - 3), x = (ix + hx) * cs, z = (iz + hz) * cs, dx = x - px, dz = z - pz;
        if (dx * dx + dz * dz > R2) continue;
        var h = hGrid(x, z); if (h < SEA + 0.5) continue;
        var r = regionAt(x, z); if (!r || r.id === "duskdune" || r.id === "ashmaw") continue;
        if (Math.hypot(x - 3000, z + 650) < 30) continue;   // Firstlight plaza stays paved
        if (onBridge(x, z) || riverDist(x, z) < 8) continue;
        var v = 0.75 + hx * 0.5;
        writeInst(gi, n, x, h, z, 0.8 + hz * 0.7, hx * 6.283, r.lR * v * 1.25, r.lG * v * 1.25, r.lB * v * 1.25); n++;
      }
      gi.count = n; gi.instanceMatrix.needsUpdate = true; if (gi.instanceColor) gi.instanceColor.needsUpdate = true;
      this.stats.grass = n; this.stats.grassTris = n * this.grassTris; this.gx = px; this.gz = pz;
    } catch (x) { fail("grass", x); }
  };

  /* ------------------------------------------------ bridges (Pilgrim Road) */
  WP.buildBridges = function () {
    var e = this.env, core = W.__slMap280Core; if (!core || !core.MB) return;
    var mb = new core.MB(), glow = new core.MB(), stone = rgbL(0xb9b2a4), dark = rgbL(0x8a8276), lamp = rgbL(0xffe3a0), TER = e.TER || {}, self = this;
    L.bridges.forEach(function (b) {
      var dx = b.bx - b.ax, dz = b.bz - b.az, len = b.len, ry = Math.atan2(dx, dz), n = Math.max(2, Math.ceil(len / 20)), arch = Math.min(7, len * 0.012), px = dz / len, pz = -dx / len;
      function yAt(t) { return b.y0 + (b.y1 - b.y0) * t + arch * Math.sin(t * Math.PI); }
      for (var i = 0; i < n; i++) {
        var t0 = i / n, t1 = (i + 1) / n, x0 = b.ax + dx * t0, z0 = b.az + dz * t0, x1 = b.ax + dx * t1, z1 = b.az + dz * t1, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        var y0 = yAt(t0), y1 = yAt(t1), ym = (y0 + y1) / 2, sl = len / n;
        mb.box(cx, ym - 1.2, cz, b.hw * 2, 1.2, sl + 0.3, ry, i & 1 ? stone : dark);
        mb.box(cx + px * (b.hw - 0.2), ym, cz + pz * (b.hw - 0.2), 0.4, 1.0, sl + 0.3, ry, stone, false);
        mb.box(cx - px * (b.hw - 0.2), ym, cz - pz * (b.hw - 0.2), 0.4, 1.0, sl + 0.3, ry, stone, false);
        if (i % 4 === 2 && hGrid(cx, cz) < SEA) mb.box(cx, FLOOR, cz, b.hw * 1.6, ym - 1.2 - FLOOR, 3.2, ry, dark, true);
        if (TER.addDeck) { try { self.decks.push(TER.addDeck(cx, cz, b.hw, sl / 2 + 0.15, ry, y0, y1, 0)); } catch (x) {} }
      }
      [[b.ax, b.az, b.y0], [b.bx, b.bz, b.y1]].forEach(function (q) {
        [-1, 1].forEach(function (s) { var lx = q[0] + px * (b.hw + 0.6) * s, lz = q[1] + pz * (b.hw + 0.6) * s; mb.cyl(lx, q[2] - 0.4, lz, 0.25, 0.2, 3.4, 5, dark); glow.box(lx, q[2] + 3, lz, 0.6, 0.6, 0.6, 0, lamp); });
      });
      if (b.tower) { var mx = (b.ax + b.bx) / 2, mz = (b.az + b.bz) / 2, my = yAt(0.5); mb.box(mx + px * (b.hw + 4), FLOOR, mz + pz * (b.hw + 4), 7, my - FLOOR + 12, 7, ry, stone); mb.cyl(mx + px * (b.hw + 4), my + 12, mz + pz * (b.hw + 4), 5.4, 0, 4, 4, rgbL(0x7fb6e0)); glow.box(mx + px * (b.hw + 4), my + 9, mz + pz * (b.hw + 4), 7.2, 1, 1, ry, lamp); }
    });
    var T = this.T, K = this.K, g1 = this.track(geoOf(K, mb)), g2 = this.track(geoOf(K, glow));
    if (g1) { var m1 = new T.Mesh(g1, this.mToon); m1.name = "sl2_bridges"; m1.frustumCulled = false; this.root.add(m1); this.bridgeMesh = m1; }
    if (g2) { var m2 = new T.Mesh(g2, this.mGlow); m2.name = "sl2_bridge_lamps"; m2.frustumCulled = false; this.root.add(m2); this.bridgeGlow = m2; }
    this.stats.bridges = L.bridges.length; this.stats.decks = this.decks.length;
    this.stats.bridgeTris = Math.round(mb.tris() + glow.tris());
  };

  /* ------------------------------------------------ region chunks: villages, landmarks, Waygates, waterfalls (low detail) */
  var VSTYLE = {
    galecliff: { wall: 0xcfd3d6, roof: 0xf1f4f6, tall: 0x7d8a96 }, saltreach: { wall: 0xe8e2d2, roof: 0x3f7fb0, tall: 0x6a8a9a, stilts: 1 },
    duskdune: { wall: 0xefe0bc, roof: 0xf6ecd2, tall: 0xc9a86a, dome: 1 }, redstone: { wall: 0x3a3634, roof: 0x8a2f22, tall: 0x2a2624, forge: 1 },
    scrapgulch: { wall: 0x8a6a45, roof: 0x9a5a3a, tall: 0x5a4a3a, shanty: 1 }, riftmouth: { wall: 0xd6dde3, roof: 0x7d8a96, tall: 0xb9b2a4 }
  };
  function village(mb, glow, P, st, rnd) {
    var y = RI[P.reg].top, wall = rgbL(st.wall), roof = rgbL(st.roof), tall = rgbL(st.tall), lamp = rgbL(0xffe3a0);
    for (var i = 0; i < 14; i++) {
      var a = i / 14 * 6.283 + rnd() * 0.2, r = 34 + rnd() * 40, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r, w = 6 + rnd() * 4, d = 5 + rnd() * 3, h = 4 + rnd() * 3, ry = -a;
      if (st.dome) { mb.cyl(x, y - 0.5, z, w * 0.55, w * 0.55, h * 0.6, 8, wall, false); mb.ell(x, y + h * 0.6 - 0.5, z, w * 0.55, w * 0.45, w * 0.55, 8, 3, roof, true); continue; }
      var by = y;
      if (st.stilts) { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { mb.box(x + q[0] * w * 0.4, y - 1, z + q[1] * d * 0.4, 0.4, 3.2, 0.4, 0, tall); }); by = y + 2.2; }
      mb.box(x, by - 0.5, z, w, h, d, ry, wall);
      if (st.shanty) mb.box(x, by + h - 0.5, z, w * 1.1, 0.4, d * 1.15, ry + 0.1, roof);
      else mb.cyl(x, by + h - 0.5, z, Math.max(w, d) * 0.72, 0, 3, 4, roof);
    }
    mb.cyl(P.x, y - 0.5, P.z, 4, 3.4, 18, 8, tall); mb.cyl(P.x, y + 17.5, P.z, 5, 0, 5, 8, roof);
    glow.box(P.x, y + 13, P.z, 1.2, 1.2, 1.2, 0, lamp);
    if (st.forge) for (var f = 0; f < 3; f++) { var fx = P.x + 50 * Math.cos(f * 2.1), fz = P.z + 50 * Math.sin(f * 2.1); mb.cyl(fx, y - 0.5, fz, 2.2, 1.6, 22, 6, tall); glow.cyl(fx, y + 21.5, fz, 1.7, 1.2, 1.2, 6, rgbL(0xff8a3a)); }
  }
  function waygate(mb, glow, g) {
    var y = ground(g.x, g.z), st = rgbL(0xd6dde3), cy = rgbL(0x7fe8ff);
    mb.box(g.x, y - 0.4, g.z, 6, 0.6, 6, 0, rgbL(0xb9b2a4));
    mb.cyl(g.x - 2.4, y, g.z, 0.55, 0.45, 6, 6, st); mb.cyl(g.x + 2.4, y, g.z, 0.55, 0.45, 6, 6, st); mb.box(g.x, y + 6, g.z, 6.2, 0.8, 1.2, 0, st);
    glow.ell(g.x, y + 3.6, g.z, 0.9, 1.4, 0.9, 4, 2, cy, false);
  }
  WP.buildChunks = function () {
    var T = this.T, K = this.K, core = W.__slMap280Core, self = this; if (!core || !core.MB) return;
    var tris = 0;
    REG.forEach(function (r) {
      var mb = new core.MB(), glow = new core.MB(), fall = new core.MB(), rnd = rng(r.i * 31 + 5), stone = rgbL(0xb9b2a4), dark = rgbL(0x6d757c);
      PADS.forEach(function (P) { if (P.reg === r.id && VSTYLE[r.id] && P.name.indexOf("Founders") < 0) village(mb, glow, P, VSTYLE[r.id], rnd); });
      if (r.id === "riftmouth") {
        var cy = hRaw(CRATER.x, CRATER.z);
        mb.cyl(CRATER.x, cy - 1, CRATER.z, 7, 5, 72, 10, rgbL(0x4a4e58)); glow.cyl(CRATER.x, cy + 70, CRATER.z, 5.2, 4.2, 1.5, 10, rgbL(0xbfe8ff));
        for (var bi = 0; bi < 12; bi++) { var ba = bi / 12 * 6.283, bh = 6 + rnd() * 14; mb.cyl(CRATER.x + Math.cos(ba) * 120, hRaw(CRATER.x + Math.cos(ba) * 120, CRATER.z + Math.sin(ba) * 120) - 1, CRATER.z + Math.sin(ba) * 120, 2.2, 1.8, bh, 6, stone); }
        for (var wi = 0; wi < 4; wi++) {   // the four hooded Warden statues under the cliff wall
          var sx = wx(300 + wi * 66), sz = wz(46), sy = hRaw(sx, sz + 30);
          mb.box(sx, sy - 1, sz + 30, 12, 4, 12, 0, dark); mb.cyl(sx, sy + 3, sz + 30, 6, 3.2, 24, 8, rgbL(0x8f9aa3)); mb.ell(sx, sy + 29, sz + 30, 4, 5, 4, 8, 3, rgbL(0x6d757c), false);
        }
        var gx = CRATER.x, gz = CRATER.z - 250, gy = hRaw(gx, gz);   // The Wellspring gate
        mb.box(gx - 9, gy - 1, gz, 3, 18, 3, 0, stone); mb.box(gx + 9, gy - 1, gz, 3, 18, 3, 0, stone); mb.box(gx, gy + 17, gz, 22, 3, 3.4, 0, stone); glow.box(gx, gy, gz, 14, 15, 0.4, 0, rgbL(0x7fe8ff));
        var fr = PADS[5]; for (var si = 0; si < 7; si++) mb.box(fr.x - 30 + si * 10, RI.riftmouth.top - 0.5, fr.z - 20, 2, 4 + (si % 3), 0.8, 0, stone);
      }
      if (r.id === "ashmaw") {
        var vy = hRaw(VOLC.x, VOLC.z);
        glow.gdisc(function () { return vy + 0.4; }, VOLC.x, VOLC.z, 0, 34, 12, 1, rgbL(0xff5a1a), 0);
        for (var ci = 0; ci < 16; ci++) { var ca = ci / 16 * 6.283, cx = VOLC.x + Math.cos(ca) * 240, cz = VOLC.z + Math.sin(ca) * 240, cyy = hRaw(cx, cz); mb.box(cx, cyy - 2, cz, 34, 12, 5, -ca + Math.PI / 2, rgbL(0x3a2624)); if (ci % 4 === 0) { mb.cyl(cx, cyy - 2, cz, 6, 5, 22, 6, rgbL(0x2c1e1c)); glow.box(cx, cyy + 18, cz, 3, 2, 3, 0, rgbL(0xff6a2a)); } }
      }
      if (r.id === "cindervale") { var fx = -1928 + 20, fz = -1450 + 30, fy = hRaw(fx, fz); glow.cyl(fx, fy + 3, fz, 1.1, 0.4, 90, 8, rgbL(0xffe3a0), false); }
      WG.forEach(function (g) { if (g.reg === r.id) waygate(mb, glow, g); });
      L.falls.forEach(function (f) {
        var fr2 = regionAt(f.x - f.ux * 30, f.z - f.uz * 30); if (fr2 !== r) return;
        var ox = f.x + f.ux * 5, oz = f.z + f.uz * 5, px = -f.uz * f.w / 2, pz = f.ux * f.w / 2, ty = Math.max(f.top, SEA + 4), wcol = rgbL(0xcfeaff), wb = rgbL(0x7fb6e0);
        fall.v(ox - px, ty, oz - pz, wcol); fall.v(ox + px, ty, oz + pz, wcol); fall.v(ox + px + f.ux * 4, SEA, oz + pz + f.uz * 4, wb);
        fall.v(ox - px, ty, oz - pz, wcol); fall.v(ox + px + f.ux * 4, SEA, oz + pz + f.uz * 4, wb); fall.v(ox - px + f.ux * 4, SEA, oz - pz + f.uz * 4, wb);
        glow.gdisc(function () { return SEA + 0.15; }, ox + f.ux * 6, oz + f.uz * 6, 0, f.w * 0.7, 8, 1, rgbL(0xeaf6ff), 0);
      });
      var ch = { r: r, meshes: [], tris: 0 };
      [[mb, self.mToon, "lm"], [glow, self.mGlow, "glow"], [fall, self.mFall, "falls"]].forEach(function (q) {
        var g = self.track(geoOf(K, q[0])); if (!g) return;
        var m = new T.Mesh(g, q[1]); m.name = "sl2_" + r.id + "_" + q[2]; m.visible = false; if (q[2] === "falls") m.renderOrder = 2;
        self.root.add(m); ch.meshes.push(m); ch.tris += q[0].tris();
      });
      tris += ch.tris; self.chunks.push(ch);
    });
    this.stats.staticTris = Math.round(tris);
    // labels: Waygates and villages (text sprites, shown near)
    var ts = this.env.textSprite; if (!ts) return;
    WG.concat(PADS.map(function (P) { return { name: P.name, x: P.x, z: P.z, big: true }; })).forEach(function (g) {
      try {
        var sp = ts(g.big ? g.name : "Waygate \u00b7 " + g.name, { color: "#e9fbff", size: g.big ? 40 : 30, bg: "rgba(20,48,74,0.72)" }); if (!sp) return;
        sp.position.set(g.x, ground(g.x, g.z) + (g.big ? 26 : 9), g.z); sp.visible = false; sp.name = "sl2_label"; self.root.add(sp);
        if (sp.material) { self.track(sp.material); if (sp.material.map) self.track(sp.material.map); }
        self.labels.push({ sp: sp, x: g.x, z: g.z });
      } catch (x) {}
    });
  };
  WP.cull = function (px, pz) {
    var R = TIERS.chunkR[this.tier], d = 0, t = 0, i, j;
    for (i = 0; i < this.chunks.length; i++) {
      var c = this.chunks[i], r = c.r, dx = px < r.x0 ? r.x0 - px : px > r.x1 ? px - r.x1 : 0, dz = pz < r.z0 ? r.z0 - pz : pz > r.z1 ? pz - r.z1 : 0, vis = dx * dx + dz * dz < R * R;
      for (j = 0; j < c.meshes.length; j++) { if (c.meshes[j].visible !== vis) c.meshes[j].visible = vis; if (vis) d++; }
      if (vis) t += c.tris;
    }
    var lv = 0;
    for (i = 0; i < this.labels.length; i++) { var l = this.labels[i], v = Math.abs(px - l.x) < 240 && Math.abs(pz - l.z) < 240; if (l.sp.visible !== v) l.sp.visible = v; if (v) lv++; }
    this.stats.chunkDraws = d + lv; this.stats.chunkTris = Math.round(t);
  };

  /* ------------------------------------------------ sky (same day cycle as the SL1 world, its own objects) */
  WP.buildSky = function () {
    var T = this.T, e = this.env, sc = e.scene, Hemi = e.Hemi || T.HemisphereLight, Dir = e.Dir || T.DirectionalLight;
    this.cSky = new T.Color(0x9fd3ff); this.cNight = new T.Color(0x0b1530); this.cDusk = new T.Color(0xff9a6a); this.cFog = new T.Color(0xc4def0); this.cTmp = new T.Color();
    sc.background = new T.Color(0x9fd3ff);
    var Fog = e.Fog || T.Fog; sc.fog = new Fog(0xc4def0, 60, TIERS.fog[this.tier]);
    if (Hemi) { this.hemi = new Hemi(0xdff2ff, 0x5a6a40, 1.1); sc.add(this.hemi); }
    if (Dir) {
      var s = new Dir(0xfff1d8, 2.2); this.sun = s; sc.add(s); if (s.target) sc.add(s.target);
      if (e.hi && s.shadow) { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); var c = s.shadow.camera; c.left = -40; c.right = 40; c.top = 40; c.bottom = -40; c.near = 1; c.far = 200; s.shadow.bias = -3e-4; s.shadow.normalBias = 0.045; }
    }
    this.skyG = new T.Group(); this.skyG.name = "sl2_sky"; sc.add(this.skyG);
    this.sunD = new T.Mesh(this.track(new T.CircleGeometry(9, 20)), this.track(new T.MeshBasicMaterial({ color: 0xfff6b0, fog: false }))); this.skyG.add(this.sunD);
    this.moonD = new T.Mesh(this.track(new T.CircleGeometry(6, 20)), this.track(new T.MeshBasicMaterial({ color: 0xe8eeff, fog: false }))); this.skyG.add(this.moonD);
    if (T.Points && T.PointsMaterial) {
      var K = this.K, pts = new Float32Array(600 * 3), rnd = rng(77);
      for (var i = 0; i < 600; i++) { var a = rnd() * 6.283, b = rnd() * 1.4; pts[i * 3] = Math.cos(a) * Math.sin(b) * 380; pts[i * 3 + 1] = Math.cos(b) * 380; pts[i * 3 + 2] = Math.sin(a) * Math.sin(b) * 380; }
      var g = this.track(new K.BG()); g.setAttribute("position", new K.BA(pts, 3));
      this.starM = this.track(new T.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
      this.stars = new T.Points(g, this.starM); this.skyG.add(this.stars);
    }
  };
  WP.sky = function (tod, fx, fy, fz, far) {
    var sc = this.env.scene, G = (tod - 0.25) * Math.PI * 2, q = Math.sin(G), Y = Math.cos(G), mt = sst(-0.15, 0.25, q), dusk = Math.max(0, 1 - Math.abs(q) * 4) * 0.7;
    var c = this.cTmp.copy(this.cNight).lerp(this.cSky, mt).lerp(this.cDusk, dusk * (q > -0.1 ? 1 : 0.3));
    if (sc.background && sc.background.copy) sc.background.copy(c);
    if (sc.fog) { sc.fog.color.copy(c).lerp(this.cFog, mt * 0.5); sc.fog.far = far; sc.fog.near = far * 0.3; }
    if (this.sun) {
      this.sun.intensity = mix(0.12, 2.3, mt); if (this.sun.color.setHSL) this.sun.color.setHSL(0.1, 0.6, mix(0.75, 0.9, mt));
      var dx = q > -0.05 ? Y : -Y, dy = q > -0.05 ? Math.max(q, 0.15) : Math.max(-q, 0.2), dz = q > -0.05 ? 0.35 : -0.3, il = 80 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (q <= -0.05) { this.sun.intensity = 0.55; this.sun.color.setHex && this.sun.color.setHex(0x9ab0ff); }
      this.sun.position.set(fx + dx * il, fy + dy * il, fz + dz * il); if (this.sun.target) { this.sun.target.position.set(fx, fy, fz); this.sun.target.updateMatrixWorld && this.sun.target.updateMatrixWorld(); }
    }
    if (this.hemi) this.hemi.intensity = mix(0.45, 1.15, mt);
    this.skyG.position.set(fx, fy, fz);
    this.sunD.position.set(Y * 300, q * 300, 60); this.sunD.lookAt && this.sunD.lookAt(fx, fy, fz); this.sunD.visible = q > -0.1;
    this.moonD.position.set(-Y * 300, -q * 300, -60); this.moonD.lookAt && this.moonD.lookAt(fx, fy, fz); this.moonD.visible = q < 0.1;
    if (this.starM) this.starM.opacity = 1 - sst(-0.25, 0.05, q);
    return 1 - mt;
  };

  /* ------------------------------------------------ the full-detail slice (sl2map280.js) */
  WP.buildSlice = function () {
    var core = W.__slMap280Core, e = this.env; if (!core || !core.Region) return;
    var T = this.T, K = this.K, TER = e.TER || {};
    var T2 = {}; for (var k in T) T2[k] = T[k];
    T2.BufferGeometry = K.BG; T2.Float32BufferAttribute = K.BA; T2.Matrix4 = K.M4; if (e.IM) T2.InstancedMesh = e.IM;
    var env = { T: T2, scene: this.root, game: e.game, tier: this.tier, ground: function (x, z) { return hGrid(x, z); },
      addWorldCollider: TER.addWorldCollider, removeWorldCollider: TER.removeWorldCollider, addPad: TER.addPad, addDeck: TER.addDeck, removePad: TER.removePad,
      NPC: e.NPC || null, defs: e.defs || null, hiOutline: !!e.hi, textSprite: e.textSprite || null,
      toonBase: function () { try { return e.toon ? e.toon(0xffffff) : null; } catch (x) { return null; } }, disposeTree: W.__slDispose127 || null };
    var reg = new core.Region(env); reg.build(); this.region = reg;
    this.stats.sliceDraws = reg.stats.draws; this.stats.sliceTris = reg.stats.tris; this.stats.slice = reg.stats;
  };

  /* ------------------------------------------------ per frame (rides game.world.update; no allocations) */
  WP.update = function (tod, focus, dt, dd) {
    this.dd = dd || this.dd || 160;
    var g = this.env.game, p = g && g.player && g.player.pos, px = p ? p.x : focus ? focus.x : 3000, pz = p ? p.z : focus ? focus.z : -650;
    var fy = focus ? focus.y : p ? p.y : 0, far = this.fogR();
    var night = this.sky(tod, focus ? focus.x : px, fy, focus ? focus.z : pz, far);
    this.sea.position.x = Math.round(px / 32) * 32; this.sea.position.z = Math.round(pz / 32) * 32;
    this.acc += dt || 0; this.acc1 += dt || 0;
    if (this.acc >= 0.25 || this.first) {
      this.acc = 0;
      if (ok("stream")) { try { this.stream(px, pz, this.tier >= 2 ? 2 : 1); } catch (x) { fail("stream", x); } }
      var gdx = px - this.gx, gdz = pz - this.gz; if (gdx * gdx + gdz * gdz > 30) this.refillGrass(px, pz);
    }
    if (this.acc1 >= 1) { this.acc1 = 0; this.tick1(px, pz); }
    if (typeof W.__slSky270 === "function") { try { return W.__slSky270(night, this.env.scene, this.sun); } catch (x) {} }
    this.out.night = night; return this.out;
  };
  WP.tick1 = function (px, pz) {
    if (!ok("tick")) return;
    try {
      this.cull(px, pz);
      if (this.region) { try { this.region.step(px, pz); } catch (x) { fail("slice", x); } }
      var g = this.env.game, prof = g && g.profile;
      if (prof) {
        guard(prof);
        for (var i = 0; i < WG.length; i++) {
          var w = WG[i]; if (Math.abs(px - w.x) > 14 || Math.abs(pz - w.z) > 14) continue;
          if (wgUnlock(prof, w.id)) { this.stats.unlocks++; toast("Waygate unlocked: " + w.name + ". Open the map to travel."); }
        }
      }
      if (g && g.player && g.player.profile && g.player.profile !== prof) guard(g.player.profile);
      if (g && ok("sweep")) sweepNpcs(g);
    } catch (x) { fail("tick", x); }
  };
  WP.draws = function () {   // estimate of this world's draw calls right now (tests + SL280.stats)
    var d = this.tiles.size + 1 + (this.bridgeMesh ? 1 : 0) + (this.bridgeGlow ? 1 : 0) + 2 + (this.stars ? 1 : 0), i;
    for (i = 0; i < this.inst.length; i++) if (this.inst[i].count > 0) d++;
    if (this.grass && this.grass.count > 0) d++;
    d += this.stats.chunkDraws;
    if (this.region) { var r = this.region; for (i = 0; i < r.chunks.length; i++) if (r.chunks[i].mesh.visible) d++; d += 2; for (i = 0; i < r.foliage.length; i++) if (r.foliage[i].visible) d++; for (i = 0; i < r.signs.length; i++) if (r.signs[i].sp.visible) d++; }
    return d;
  };
  WP.tris = function () {
    var t = this.stats.tileTris + this.stats.treeTris + this.stats.grassTris + this.stats.chunkTris + (this.stats.bridgeTris || 0) + 600;
    if (this.region) t += this.region.stats.tris;
    return Math.round(t);
  };
  WP.dispose = function () {
    var sc = this.env.scene;
    if (this.region) { try { this.region.dispose(); } catch (x) {} this.region = null; }
    [this.root, this.skyG, this.hemi, this.sun, this.sun && this.sun.target].forEach(function (o) { if (o && o.parent) o.parent.remove(o); });
    this.res.forEach(function (r) { try { r.dispose(); } catch (x) {} });
    this.res = []; this.tiles.clear(); this.pool = []; this.instData.clear(); this.chunks = []; this.labels = []; this.inst = [];
    if (S.world === this) S.world = null;
  };

  /* ------------------------------------------------ game glue */
  function cctx() { try { return W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { return null; } }
  function toast(text) { try { var c = cctx(); if (c && c.bus) c.bus.emit("toast", { text: text, kind: "good" }); } catch (e) {} }
  function spawnDefault() { return { x: 3000, z: -606, yaw: Math.PI }; }
  function validPos(p) { return p && isFinite(p.x) && isFinite(p.z) && p.x > BOUND.x0 && p.x < BOUND.x1 && p.z > BOUND.z0 && p.z < BOUND.z1 && hGrid(p.x, p.z) > SEA + 0.4; }
  function charKey(p) { return "slM280pos:" + String((p && (p.id || p.name)) || "p").slice(0, 40); }
  /* profile.pos stays the SL1 position (read and saved as it was); writes while in SL2 mode go to profile.sl2pos */
  var lastBk = 0;
  function guard(p) {
    if (!p || typeof p !== "object") return p;
    var d = Object.getOwnPropertyDescriptor(p, "pos");
    if (d && d.get && d.get.__sl280) return p;
    if (!active()) return p;
    var sl1 = p.pos === undefined ? undefined : p.pos;
    if (!p.sl2pos) { try { var bk = JSON.parse(ls(charKey(p)) || "null"); if (bk && isFinite(bk.x)) p.sl2pos = bk; } catch (e) {} }
    var get = function () { return sl1; }; get.__sl280 = 1;
    var set = function (v) {
      if (!v || !isFinite(v.x) || !isFinite(v.z)) return;
      p.sl2pos = { x: Math.round(v.x * 100) / 100, z: Math.round(v.z * 100) / 100, yaw: isFinite(v.yaw) ? Math.round(v.yaw * 1000) / 1000 : 0 };
      var t = Date.now(); if (t - lastBk > 4000) { lastBk = t; lset(charKey(p), JSON.stringify(p.sl2pos)); }
    };
    set.__sl280 = 1;
    try { Object.defineProperty(p, "pos", { get: get, set: set, enumerable: true, configurable: true }); S.guarded.push(p); } catch (e) {}
    return p;
  }
  function unguard(p) {
    var d = Object.getOwnPropertyDescriptor(p, "pos"); if (!d || !d.get || !d.get.__sl280) return;
    var v = d.get(); try { Object.defineProperty(p, "pos", { value: v, writable: true, enumerable: true, configurable: true }); } catch (e) {}
  }
  function spawnFor(profile, kind) {
    if (!active() || !S.world) return null;
    guard(profile);
    var p = profile && profile.sl2pos;
    if (validPos(p)) return { x: p.x, z: p.z, yaw: isFinite(p.yaw) ? p.yaw : Math.PI };
    return spawnDefault();
  }
  function respawnAt(profile, at) {   // nearest unlocked Waygate (death respawn)
    var list = wgUnlocked(profile), best = null, bd = 1e18;
    for (var i = 0; i < WG.length; i++) { var w = WG[i]; if (list.indexOf(w.id) < 0) continue; var d = at ? (at.x - w.x) * (at.x - w.x) + (at.z - w.z) * (at.z - w.z) : 0; if (d < bd) { bd = d; best = w; } }
    return best ? { x: best.x, z: best.z + 6, yaw: Math.PI } : spawnDefault();
  }
  function travel(id) {
    var g = S.game, w = null; for (var i = 0; i < WG.length; i++) if (WG[i].id === id) w = WG[i];
    if (!g || !g.player || !w) return false;
    var prof = g.profile; if (wgUnlocked(prof).indexOf(id) < 0) { toast("Visit that Waygate first to unlock it."); return false; }
    var a = (Date.now() % 6283) / 1000, x = w.x + Math.cos(a) * 4, z = w.z + 7 + Math.sin(a) * 2;   // arrivals spread in a ring
    g.player.pos.set(x, ground(x, z) + 0.2, z); if (g.player.vel && g.player.vel.set) g.player.vel.set(0, 0, 0);
    if (g.cam) { g.cam.first = true; }
    if (prof) prof.pos = { x: x, z: z, yaw: g.player.yaw };
    toast("Waygate: " + w.name); return true;
  }
  /* game.js calls this from buildScene() in SL2 mode (anchor A8) */
  function buildHook(game, quality, hk) {
    hk = hk || {}; S.game = game;
    var C = cctx() || {}, T = null, k;
    if (C.T3 || hk.T3) { T = {}; if (C.T3) for (k in C.T3) T[k] = C.T3[k]; if (hk.T3) for (k in hk.T3) if (hk.T3[k]) T[k] = hk.T3[k]; }
    if (!T || !T.Group || !T.Mesh) T = W.THREE || T;
    if (!T || !T.Group) throw new Error("SL2 map: 3D library not ready");
    var TER = C.TER || hk.TER || {};
    try { if (TER.clearColliders) TER.clearColliders(); if (TER.clearTrees) TER.clearTrees(); } catch (e) {}
    try { if (TER.WATER_Y != null && isFinite(TER.WATER_Y)) SEA = +TER.WATER_Y; } catch (e) {}
    var tier = tierNow(quality);
    var w = new World({ T: T, scene: game.scene, game: game, tier: tier, hi: !!hk.hi, IM: C.IM || hk.IM || null, TER: TER, toon: C.toon || hk.toon, textSprite: C.textSprite || hk.textSprite,
      NPC: hk.NPC || null, defs: hk.defs || null, Hemi: hk.Hemi || null, Dir: hk.Dir || null, Fog: (T && T.Fog) || null });
    S.world = w; S.tier = tier;
    try { w.build(); } catch (e) {
      fail("build", e); lset("slM280crash", String(((+ls("slM280crash")) | 0) + 1));
      try { w.dispose(); } catch (x) {}
      S.world = null; var eg = null; try { eg = new T.Group(); game.scene.add(eg); } catch (x) {}
      return { update: function () { return { night: 0 }; }, dispose: function () { if (eg && eg.parent) eg.parent.remove(eg); }, root: eg, landmarks: [], houses: [], vg: null };
    }
    S.built++; lset("slM280crash", "0");
    W.__SL280g = ground; W.__SL280clamp = clampPos; W.__SL280zone = zone;
    S.sl1Ids = {}; (hk.defs || []).forEach(function (d) { if (d && d.id) S.sl1Ids[d.id] = 1; });
    // training dummies by the Practice Cave
    try { if (hk.Enemy && hk.V3) [[3052, -686], [3058, -678], [3046, -676]].forEach(function (q) { game.enemies.push(new hk.Enemy(game, { kind: "dummy", home: new hk.V3(q[0], 0, q[1]) })); }); } catch (e) { fail("dummies", e); }
    W.__SL2live = true;
    return { update: function (a, b, c, d) { return w.update(a, b, c, d); }, dispose: function () { w.dispose(); }, root: w.root, landmarks: [], houses: [], vg: w.vg, sl2: w };
  }
  /* after buildScene in SL2 mode: switch SL1-only systems off on this game object (own properties; SL280.off() removes them) */
  function own(obj, k, fn) { if (!obj || obj[k] === undefined) return; var had = Object.prototype.hasOwnProperty.call(obj, k); if (had && obj[k] && obj[k].__sl280) return; S.ov.push([obj, k, had, obj[k]]); obj[k] = fn; fn.__sl280 = 1; }
  function nul() { return null; }
  function builtHook(game) {
    try {
      if (game.ow) {
        own(game.ow, "update", function (dt) { this.t = (this.t || 0) + (dt || 0); });
        own(game.ow, "sceneBuilt", function () {}); own(game.ow, "spotNpcs", function () {});
        own(game.ow, "travel", function () { toast("SL2: travel by Waygate (open the map)."); return false; });
        own(game.ow, "mini", function (c, fx, fz, s) { return mini(c, fx, fz, s); });
        own(game.ow, "drawMap", function (sys, box, h) { return drawMap(box); });
      }
      if (game.vx) { own(game.vx, "update", function () {}); own(game.vx, "onPlayer", function () {}); own(game.vx, "sceneBuilt", function () {}); own(game.vx, "interactTarget", nul); }
      if (game.bd) { own(game.bd, "respawnAt", function (p, at) { return respawnAt(p, at); }); own(game.bd, "sceneBuilt", function () {}); own(game.bd, "interactTarget", nul); }
      ["rin", "cel", "sbt"].forEach(function (k) { if (game[k]) own(game[k], "interactTarget", nul); });
      if (game.cel) game.cel.altarAt = null;
      if (game.sbt) game.sbt.stoneAt = null;
      if (game.bounties) own(game.bounties, "spawnTarget", function () {});
      if (game.exams) own(game.exams, "spawnDuel", function () {});
      own(W, "__SL2academyBoot", function () {});   // SL1-village academy intro: not in SL2 mode (the slice has its own Academy spots)
      own(W, "__SL2academyScene", function () {});
      W.__SL280g = ground; W.__SL280clamp = clampPos; W.__SL280zone = zone;
      armSweep();
    } catch (e) { fail("built", e); }
  }
  function sweepNpcs(g) {
    var list = g.npcs; if (!list || !S.sl1Ids) return;
    for (var i = list.length - 1; i >= 0; i--) {
      var n = list[i]; if (!n || n.__sl280 || n.__map264) continue;
      var id = n.def && n.def.id; if (!id || !S.sl1Ids[id]) continue;
      try { if (n.remove) n.remove(); } catch (e) {}
      list.splice(i, 1);
    }
  }
  /* SL1 menu entries: hidden while in SL2 mode (buttons only, never our own) */
  var SL1_TEXT = ["Soul Society", "Hidden Leaf", "Hidden Sand", "Hidden Mist", "Hidden Cloud", "Hidden Stone", "Overworld", "Leaf Village", "Return to Village", "Village Travel", "World Terminated"];
  var swT = null;
  function sweepDom() {
    if (!active() || !ok("sweep")) return;
    try {
      var root = W.document && (W.document.getElementById("ui") || W.document.body); if (!root || !root.querySelectorAll) return;
      var els = root.querySelectorAll("button,.btn,[role=button]");
      for (var i = 0; i < els.length; i++) {
        var el = els[i]; if (el.closest && el.closest(".sl280")) continue;
        var t = el.textContent || ""; if (t.length > 80) continue;
        for (var j = 0; j < SL1_TEXT.length; j++) if (t.indexOf(SL1_TEXT[j]) >= 0) { if (el.style.display !== "none") { el.style.display = "none"; el.setAttribute("data-sl280", "hid"); } break; }
      }
    } catch (e) { fail("sweep", e); }
  }
  function armSweep() { if (swT || !W.setInterval) return; swT = W.setInterval(sweepDom, 2000); }

  /* ------------------------------------------------ minimap + world map */
  var MAPC = null;
  function mapCanvas() {
    if (MAPC || !W.document || !W.document.createElement) return MAPC;
    var c = W.document.createElement("canvas"); c.width = 400; c.height = 280;
    var x = c.getContext && c.getContext("2d"); if (!x) return null;
    var img = x.createImageData(400, 280), d = img.data;
    for (var j = 0; j < 280; j++) for (var i = 0; i < 400; i++) {
      var X = X0 + (i + 0.5) * 32, Z = Z0 + (j + 0.5) * 32, h = hRaw(X, Z), k = (j * 400 + i) * 4, r, g, b;
      if (h < SEA) { var t = sst(FLOOR, SEA, h); r = 30 + 20 * t; g = 70 + 40 * t; b = 120 + 40 * t; }
      else { var R = regionAt(X, Z), col = R ? R.col : 0xd8c9a0, sh = 0.75 + 0.25 * sst(0, 60, h); r = ((col >> 16) & 255) * sh; g = ((col >> 8) & 255) * sh; b = (col & 255) * sh; if (h < SEA + 1.5) { r = 216; g = 201; b = 160; } }
      d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    x.strokeStyle = "rgba(230,222,205,0.95)"; x.lineWidth = 1.5;
    layout().bridges.forEach(function (b) { x.beginPath(); x.moveTo((b.ax - X0) / 32, (b.az - Z0) / 32); x.lineTo((b.bx - X0) / 32, (b.bz - Z0) / 32); x.stroke(); });
    MAPC = c; return c;
  }
  function mini(c, fx, fz, s) {
    if (!ok("map")) return false;
    try {
      var m = mapCanvas(); if (!m) return false;
      c.imageSmoothingEnabled = true; c.drawImage(m, fx(X0), fz(Z0), MAPW * s, MAPH * s);
      c.fillStyle = "#7fe8ff";
      var un = wgUnlocked(S.game && S.game.profile);
      for (var i = 0; i < WG.length; i++) { var w = WG[i], r = Math.max(2, 4 * s); c.globalAlpha = un.indexOf(w.id) >= 0 ? 1 : 0.45; c.fillRect(fx(w.x) - r, fz(w.z) - r, r * 2, r * 2); }
      c.globalAlpha = 1; return true;
    } catch (e) { fail("map", e); return false; }
  }
  function drawMap(box) {
    if (!ok("map") || !box || !W.document) return false;
    try {
      var D = W.document, wrap = D.createElement("div"); wrap.className = "sl280"; wrap.style.cssText = "display:flex;flex-direction:column;gap:8px;max-width:100%";
      var cv = D.createElement("canvas"); cv.width = 800; cv.height = 560; cv.setAttribute("aria-label", "SL2 world map"); cv.style.cssText = "width:100%;max-width:800px;height:auto;border-radius:10px;touch-action:none";
      var x = cv.getContext("2d"), m = mapCanvas(); if (m) x.drawImage(m, 0, 0, 800, 560);
      x.font = "bold 15px sans-serif"; x.textAlign = "center"; x.fillStyle = "#fff"; x.strokeStyle = "rgba(0,0,0,.6)"; x.lineWidth = 3;
      REG.forEach(function (r) { var lx = r.pin[0], ly = r.pin[1] - 18; x.strokeText(r.name, lx, ly); x.fillText(r.name, lx, ly); });
      var prof = S.game && S.game.profile, un = wgUnlocked(prof);
      WG.forEach(function (w) { var px = (w.x - X0) / 16, py = (w.z - Z0) / 16, on = un.indexOf(w.id) >= 0; x.fillStyle = on ? "#7fe8ff" : "rgba(127,232,255,.35)"; x.beginPath(); x.moveTo(px, py - 7); x.lineTo(px + 6, py); x.lineTo(px, py + 7); x.lineTo(px - 6, py); x.fill(); });
      var pl = S.game && S.game.player && S.game.player.pos; if (pl) { x.fillStyle = "#ff5a3a"; x.beginPath(); x.arc((pl.x - X0) / 16, (pl.z - Z0) / 16, 6, 0, 6.283); x.fill(); }
      wrap.appendChild(cv);
      var title = D.createElement("div"); title.textContent = "Waygates (" + un.length + " of " + WG.length + " unlocked). Visit a gate to unlock it."; title.style.cssText = "font-weight:700;opacity:.9"; wrap.appendChild(title);
      var list = D.createElement("div"); list.style.cssText = "display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px";
      WG.forEach(function (w) {
        var b = D.createElement("button"), on = un.indexOf(w.id) >= 0; b.type = "button"; b.className = "sl280wg"; b.textContent = (on ? "\u25c6 " : "\ud83d\udd12 ") + w.name; b.disabled = !on;
        b.style.cssText = "min-height:44px;padding:8px 10px;border-radius:10px;border:1px solid #7fe8ff55;background:" + (on ? "#123a52" : "#1b2430") + ";color:#e9fbff;font-size:15px;text-align:left";
        b.addEventListener("click", function () { if (travel(w.id)) { try { var mo = b.closest(".modal,.overlay,[role=dialog]"); var x2 = mo && mo.querySelector(".close,[aria-label=Close]"); if (x2) x2.click(); } catch (e) {} } });
        list.appendChild(b);
      });
      wrap.appendChild(list); box.appendChild(wrap); return true;
    } catch (e) { fail("map", e); return false; }
  }

  /* ------------------------------------------------ public */
  function off() {
    S.off = true;
    S.ov.forEach(function (q) { try { if (q[2]) q[0][q[1]] = q[3]; else delete q[0][q[1]]; } catch (e) {} }); S.ov = [];
    S.guarded.forEach(unguard); S.guarded = [];
    W.__SL280g = undefined; W.__SL280clamp = undefined; W.__SL280zone = undefined;
    if (swT && W.clearInterval) { W.clearInterval(swT); swT = null; }
    try { var hid = W.document && W.document.querySelectorAll && W.document.querySelectorAll("[data-sl280=hid]"); for (var i = 0; hid && i < hid.length; i++) { hid[i].style.display = ""; hid[i].removeAttribute("data-sl280"); } } catch (e) {}
  }
  W.__SL280build = buildHook; W.__SL280built = builtHook; W.__SL280spawn = spawnFor;
  var core = { VERSION: VERSION, U: U, X0: X0, Z0: Z0, MAPW: MAPW, MAPH: MAPH, SEA: function () { return SEA; }, REG: REG, AREAS: AREAS, PADS: PADS, WG: WG, LINKS: LINKS, RIVERS: RIVERS,
    TIERS: TIERS, hRaw: hRaw, hGrid: hGrid, ground: ground, zone: zone, regionAt: regionAt, layout: layout, World: World, tileInstances: tileInstances, clampPos: clampPos, BOUND: BOUND, guard: guard, spawnFor: spawnFor, respawnAt: respawnAt };
  W.SL280 = { VERSION: VERSION, on: active, owner: owner, core: core, off: off, travel: travel, unlocked: function () { return wgUnlocked(S.game && S.game.profile); },
    stats: function () { var w = S.world; return { on: active(), built: S.built, tier: S.tier, errs: S.errs, lastErr: S.lastErr, world: w ? Object.assign({ draws: w.draws(), tris: w.tris() }, w.stats) : null }; } };
})();
