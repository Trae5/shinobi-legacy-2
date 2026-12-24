/* sl2map280.js: m280 "SL2 only" mode, full-detail slice of the SL2 map (port of the never-shipped m264 map264.js).
   Pure builders + data, no side effects on load: no DOM, no timers, no hooks. sl2world280.js drives it.
   Areas (world coordinates of the m280 SL2 map, 1 svg unit of the 4x plan = 16 m):
     Firstlight (3000,-650) on the east plateau, Cindervale / Kindlehollow (-1928,-1450) on the forested centre island,
     Proving Grounds isle (-1768,1942) on the centre-south island. Each area is self-contained; the m264 Brightwater
     stream, its west bridge and the cross paths were dropped (the areas now sit kilometres apart and are joined by the
     low-detail Pilgrim Road bridges built by sl2world280.js).
   Kill switch: localStorage.slM280 = "0" defines nothing (build 1265 exactly). */
(function () {
  "use strict";
  var W = window;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  if (ls("slM280") === "0" || W.__slMap280Core) return;
  var R = { stats: { spotFeeds: 0, npcSpawns: 0, npcErr: null } };

  /* ------------------------------------------------ constants */
  var F = [3000, -650], CV = [-1928, -1450], PG = [-1768, 1942];
  var RANGE = { load: 950, unload: 1150 };
  var CENTER = [3000, -650], AREAS = [F, CV, PG];
  // per tier 0 low, 1 medium, 2 high, 3 ultra
  var CAPS = { draws: [80, 120, 250, 400], tris: [80000, 150000, 400000, 800000], npc: [4, 7, 10, 12], signs: [5, 8, 12, 16],
    autumn: [46, 80, 130, 180], cypress: [34, 56, 84, 110], bush: [30, 60, 110, 160], seg: [7, 9, 12, 14], houses: [6, 8, 10, 10] };
  var TIER = { low: 0, medium: 1, high: 2, ultra: 3 };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function tierOf(SL, P127) {
    try {
      var fx = P127 && P127.eff && P127.eff.fx;
      if (typeof fx === "number" && isFinite(fx)) return clamp(Math.round(fx), 0, 3);
      var lv = SL && (SL.perfLevel || (SL.perf && SL.perf.level));
      if (typeof lv === "string" && lv in TIER) return TIER[lv];
      var q = SL && SL.settings && SL.settings.quality;
      if (typeof q === "string" && q in TIER) return TIER[q];
      return SL && SL.isTouch ? 0 : 2;
    } catch (e) { return 1; }
  }
  function capsFor(t) { t = clamp(t | 0, 0, 3); var o = { tier: t }; for (var k in CAPS) o[k] = CAPS[k][t]; return o; }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function rgb(hex, k) { k = k == null ? 1 : k; return [lin(((hex >> 16) & 255) / 255) * k, lin(((hex >> 8) & 255) / 255) * k, lin((hex & 255) / 255) * k]; }

  var PAL = {
    stone: 0xe9eef3, stone2: 0xd6dde3, plaza: 0xdfe3e2, roof: 0x7fb6e0, roof2: 0x5f9fd0, sage: 0x7cbf86, trim: 0xbfa56a,
    wood: 0x8a6a45, wood2: 0x5a3a24, path: 0xcdbf9b, rock: 0x8f9aa3, rock2: 0x6d757c, dark: 0x16181d,
    forest: 0x3e7a39, moss: 0x4f9a48, leafR: 0xc0532b, leafG: 0xe0a03a, leafD: 0x7a2f1e, cyp: 0x2f5e3a, bark: 0x4a3322,
    sand: 0xd8c9a0, banner: 0xc0532b, paper: 0xf3ead2, glowW: 0xbfe8ff, glowF: 0xffe3a0, ember: 0xff9a4a, water: 0x5fa8c8
  };

  /* ------------------------------------------------ mesh builder (positions + colors, triangles) */
  function MB() { this.p = []; this.c = []; }
  MB.prototype.v = function (x, y, z, col) { this.p.push(x, y, z); this.c.push(col[0], col[1], col[2]); };
  MB.prototype.tri = function (a, b, c, col) { this.v(a[0], a[1], a[2], col); this.v(b[0], b[1], b[2], col); this.v(c[0], c[1], c[2], col); };
  MB.prototype.quad = function (a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); };
  MB.prototype.tris = function () { return this.p.length / 9; };
  // box on the ground: center x,z, base y, size w (x) h d (z), yaw ry
  MB.prototype.box = function (x, y, z, w, h, d, ry, col, noTop) {
    var cs = Math.cos(ry || 0), sn = Math.sin(ry || 0), hw = w / 2, hd = d / 2, P = [];
    var L = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
    for (var i = 0; i < 4; i++) { var lx = L[i][0], lz = L[i][1]; P.push([x + lx * cs + lz * sn, z - lx * sn + lz * cs]); }
    var y1 = y + h, sh = [col[0] * 0.82, col[1] * 0.82, col[2] * 0.82];
    for (var j = 0; j < 4; j++) {
      var a = P[j], b = P[(j + 1) & 3];
      this.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], (j & 1) ? sh : col);
    }
    if (!noTop) this.quad([P[0][0], y1, P[0][1]], [P[3][0], y1, P[3][1]], [P[2][0], y1, P[2][1]], [P[1][0], y1, P[1][1]], col);
  };
  // cylinder / cone / frustum; cap top when r1 > 0
  MB.prototype.cyl = function (x, y, z, r0, r1, h, seg, col, cap) {
    var y1 = y + h, sh = [col[0] * 0.86, col[1] * 0.86, col[2] * 0.86];
    for (var i = 0; i < seg; i++) {
      var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      var cc = (i & 1) ? sh : col;
      if (r1 > 0) this.quad([x + c0 * r0, y, z + s0 * r0], [x + c1 * r0, y, z + s1 * r0], [x + c1 * r1, y1, z + s1 * r1], [x + c0 * r1, y1, z + s0 * r1], cc);
      else this.tri([x + c0 * r0, y, z + s0 * r0], [x + c1 * r0, y, z + s1 * r0], [x, y1, z], cc);
      if (cap !== false && r1 > 0) this.tri([x, y1, z], [x + c1 * r1, y1, z + s1 * r1], [x + c0 * r1, y1, z + s0 * r1], col);
    }
  };
  // ellipsoid; half=true gives the upper dome only
  MB.prototype.ell = function (x, y, z, rx, ry, rz, seg, rings, col, half, col2) {
    var p0 = half ? 0 : -Math.PI / 2, p1 = Math.PI / 2;
    for (var r = 0; r < rings; r++) {
      var ta = p0 + (p1 - p0) * r / rings, tb = p0 + (p1 - p0) * (r + 1) / rings;
      var ca = Math.cos(ta), sa = Math.sin(ta), cb = Math.cos(tb), sb = Math.sin(tb);
      var cc = col2 && r < rings / 2 ? col2 : col;
      for (var i = 0; i < seg; i++) {
        var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        var A = [x + c0 * ca * rx, y + sa * ry, z + s0 * ca * rz], B = [x + c1 * ca * rx, y + sa * ry, z + s1 * ca * rz];
        var Cc = [x + c1 * cb * rx, y + sb * ry, z + s1 * cb * rz], Dd = [x + c0 * cb * rx, y + sb * ry, z + s0 * cb * rz];
        if (r === rings - 1) this.tri(A, B, Cc, cc); else this.quad(A, B, Cc, Dd, cc);
      }
    }
  };
  // terrain-hugging disc / ring / strip (g = ground sampler)
  MB.prototype.gdisc = function (g, cx, cz, r0, r1, seg, rings, col, dy) {
    for (var r = 0; r < rings; r++) {
      var ra = r0 + (r1 - r0) * r / rings, rb = r0 + (r1 - r0) * (r + 1) / rings;
      for (var i = 0; i < seg; i++) {
        var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
        var P = [[ra, a0], [ra, a1], [rb, a1], [rb, a0]].map(function (q) { var x = cx + Math.cos(q[1]) * q[0], z = cz + Math.sin(q[1]) * q[0]; return [x, g(x, z) + dy, z]; });
        if (ra === 0) this.tri(P[0], P[3], P[2], col); else this.quad(P[0], P[3], P[2], P[1], col);
      }
    }
  };
  MB.prototype.gstrip = function (g, ax, az, bx, bz, w, col, dy, stepLen) {
    var dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / (stepLen || 6))), nx = -dz / L * w / 2, nz = dx / L * w / 2;
    for (var i = 0; i < n; i++) {
      var t0 = i / n, t1 = (i + 1) / n, x0 = ax + dx * t0, z0 = az + dz * t0, x1 = ax + dx * t1, z1 = az + dz * t1;
      this.quad([x0 - nx, g(x0 - nx, z0 - nz) + dy, z0 - nz], [x0 + nx, g(x0 + nx, z0 + nz) + dy, z0 + nz],
        [x1 + nx, g(x1 + nx, z1 + nz) + dy, z1 + nz], [x1 - nx, g(x1 - nx, z1 - nz) + dy, z1 - nz], col);
    }
  };

  /* ------------------------------------------------ layout (world coordinates, pure data + builders) */
  function V2(o, dx, dz) { return [o[0] + dx, o[1] + dz]; }
  var SPOTS = {   // qj248 SPOT keys pointed at the slice while loaded, plus the woods edge (feed only)
    exam: { at: V2(PG, 0, 0), r: 22, label: "Proving Grounds" },
    tourney: { at: V2(PG, 0, -22), r: 8, label: "Tournament Ring records" },
    yami: { at: V2(CV, 44, 18), r: 9, label: "Night Crow Roost" },
    lm_hollowpine: { at: V2(CV, 16, -36), r: 12, label: "Hollow Pine Camp" },
    leaf_fields: { at: V2(CV, 92, -14), r: 16, label: "red-gold woods edge", feedOnly: true }
  };
  var SPOT_KEYS = ["exam", "tourney", "yami", "lm_hollowpine"];
  // proxy NPCs: the original qj248 talk targets, stood where the acts happen. pri 0 = quest, 1 = flavor
  var NPCS = [
    { id: "aiko", at: V2(F, -12, 26), pri: 0 },
    { id: "elder", at: V2(F, 4, -34), pri: 0 },
    { id: "kushiro", at: V2(F, 34, 14), pri: 0 },
    { id: "hoshi", at: V2(F, -30, 28), pri: 0 },
    { id: "gen", at: V2(F, -92, 34), pri: 0 },
    { id: "tetsu", at: V2(CV, 10, 10), pri: 0 },
    { id: "yuna", at: V2(CV, 28, 38), pri: 0 },
    { id: "m264_tadashi", at: V2(CV, -30, -20), pri: 1, name: "Tadashi Embervane", role: "npc",
      ap: { body: "male", hairstyle: "short", hair: "#d8d4cc", eyes: "#2b2b33", outfit: "#7a2f1e", headband: "forehead" },
      lines: ["I am Tadashi Embervane. They call me the Hearthlord, though the hearth mostly keeps me.", "The Lumen Fountain has never dimmed in my lifetime. Until this season.", "Walk softly under Kindlehollow. Its roots remember more than we do."] },
    { id: "m264_shop", at: V2(F, -38, 12), pri: 1, name: "Shopkeeper Rinto", role: "shop",
      ap: { body: "male", hairstyle: "spiky", hair: "#3a2a1e", eyes: "#2b2b33", outfit: "#7cbf86", headband: "forehead" },
      lines: ["Kunai, scrolls, rations. Everything a new class needs.", "Fresh stock came over the bridge this morning."] },
    { id: "m264_warden", at: V2(CV, 70, -8), pri: 1, name: "Woodwarden Sefa", role: "npc",
      ap: { body: "female", hairstyle: "ponytail", hair: "#7a2f1e", eyes: "#2b2b33", outfit: "#3e7a39", headband: "forehead" },
      lines: ["Outsiders keep to the paths. The red-gold woods do not forgive careless feet.", "Ashfang Den lies to the southwest. Do not wake what sleeps there."] },
    { id: "m264_keeper", at: V2(PG, 6, -16), pri: 1, name: "Ringkeeper Tomo", role: "npc",
      ap: { body: "male", hairstyle: "short", hair: "#2b2b33", eyes: "#2b2b33", outfit: "#5f9fd0", headband: "forehead" },
      lines: ["Every graduate of Firstlight walks the Proving Grounds once.", "The records stone keeps every tournament result since the first bell."] }
  ];
  var FALLBACK = {   // used only when the game's own def is missing
    aiko: { name: "Chunin Aiko", role: "missions", lines: ["New class? The Mission Board is right behind me.", "Firstlight sends its graduates across every bridge."] },
    elder: { name: "Elder Mori", role: "npc", lines: ["The Academy has stood since the Last Binding cracked the world.", "Learn here first. The bridges will wait."] },
    kushiro: { name: "Sealing Master Kushiro", role: "npc", lines: ["Seals are patience written in ink.", "The Hall of Echoes keeps what the old world forgot."] },
    hoshi: { name: "Granny Hoshi", role: "npc", lines: ["Eat something before you cross the bridges, child.", "Firstlight was a fishing village once. Now look at it."] },
    gen: { name: "Sensei Gen", role: "npc", lines: ["Practice Cave is east of the Academy. Use it.", "A good ninja trains before the sun is up."] },
    tetsu: { name: "Old Man Tetsu", role: "shop", lines: ["Cindervale wood, Firstlight steel. Best of both.", "Kindlehollow's roots run under the whole island."] },
    yuna: { name: "Yuna", role: "npc", lines: ["Have you seen the Lumen Fountain at night?", "The Proving Grounds are south, across the water."] }
  };
  var SIGNS = [   // priority order (tier cap keeps the first N)
    { t: "Firstlight", at: V2(F, 0, 52), y: 9, big: true }, { t: "Cindervale", at: V2(CV, 62, -2), y: 9, big: true },
    { t: "Proving Grounds", at: V2(PG, 0, 0), y: 10, big: true }, { t: "Firstlight Academy", at: V2(F, 0, -36), y: 13 },
    { t: "Kindlehollow", at: V2(CV, 0, 2), y: 8 }, { t: "Lumen Fountain", at: V2(CV, 20, 30), y: 6 },
    { t: "Hall of Echoes", at: V2(F, 46, 8), y: 23 }, { t: "Mission Board", at: V2(F, -12, 30), y: 5 },
    { t: "Item Shop", at: V2(F, -38, 18), y: 9 }, { t: "Night Crow Roost", at: V2(CV, 44, 18), y: 17 },
    { t: "Hollow Pine Camp", at: V2(CV, 16, -36), y: 5 }, { t: "Waygate", at: V2(F, 0, 72), y: 13 },
    { t: "Practice Cave", at: V2(F, 66, -50), y: 8 }, { t: "Ember Shrine", at: V2(CV, -40, 40), y: 7 },
    { t: "Ashfang Den", at: V2(CV, -78, 72), y: 9 }, { t: "Hearthlord's Lodge", at: V2(CV, -30, -30), y: 10 }
  ];
  // bridges over the Brightwater stream (x ~2820) and the isle moat; [ax,az,bx,bz,hw]
  var STREAM = { x: 1e9, z0: 0, z1: 0, w: 0 };   // m280: the Brightwater stream is gone (areas are apart)
  var BRIDGE_W = { a: [2804, -556], b: [2840, -556], hw: 3.2 };
  var ISLE_DIR = (function () { var dx = F[0] - PG[0], dz = F[1] - PG[1], L = Math.hypot(dx, dz); return [dx / L, dz / L]; })();
  var ISLE = { r: 34, moat0: 35, moat1: 47, top: 0.9 };
  var PATHS = [   // [ax,az,bx,bz,w]
    [F[0], F[1] + 26, F[0], F[1] + 80, 6], [F[0], F[1] - 26, F[0], F[1] - 40, 6], [F[0] - 26, F[1] + 6, F[0] - 70, F[1] + 40, 5],
    [CV[0] + 34, CV[1] - 4, CV[0] + 96, CV[1] - 10, 5], [PG[0] + ISLE_DIR[0] * 52, PG[1] + ISLE_DIR[1] * 52, PG[0] + ISLE_DIR[0] * 90, PG[1] + ISLE_DIR[1] * 90, 4.5],
    [CV[0] + 34, CV[1] - 4, CV[0] + 20, CV[1] + 24, 4], [CV[0], CV[1] + 10, CV[0] - 72, CV[1] + 66, 3.5]
  ];
  // solid footprints (also keeps foliage out): circles {x,z,r} or boxes {x,z,hw,hd,rot}
  function solids() {
    return [
      { x: F[0], z: F[1] - 48, hw: 17, hd: 8, rot: 0, k: "academy" }, { x: F[0] + 46, z: F[1] + 8, r: 9.5, k: "hall" },
      { x: F[0] + 46 + 11, z: F[1] + 8 - 6, r: 2.6, k: "hallTower" }, { x: F[0] - 38, z: F[1] + 18, hw: 6, hd: 4.5, rot: 0, k: "shop" },
      { x: F[0] - 12, z: F[1] + 31, hw: 3.3, hd: 0.6, rot: 0, k: "board" }, { x: F[0] - 7, z: F[1] + 72, r: 1.3, k: "gateL" },
      { x: F[0] + 7, z: F[1] + 72, r: 1.3, k: "gateR" }, { x: F[0] + 76, z: F[1] - 62, r: 9.5, k: "cave" },
      { x: CV[0], z: CV[1] - 10, r: 6.6, k: "kindle" }, { x: CV[0] + 20, z: CV[1] + 30, r: 6.2, k: "fountain" },
      { x: CV[0] + 44, z: CV[1] + 18, r: 2.8, k: "roost" }, { x: CV[0] - 40, z: CV[1] + 44, hw: 3, hd: 2.4, rot: 0, k: "shrine" },
      { x: CV[0] - 30, z: CV[1] - 30, hw: 8, hd: 5, rot: 0.2, k: "lodge" }, { x: CV[0] - 82, z: CV[1] + 78, r: 9, k: "den" },
      { x: PG[0] + 0, z: PG[1] - 25, hw: 1.6, hd: 0.5, rot: 0, k: "stele" }
    ];
  }
  function houses(n) {
    var out = [], A = [[F, 64, 2.6], [F, 70, 3.3], [F, 66, 3.9], [F, 72, 0.7], [F, 62, 1.25], [F, 80, 2.25], [F, 82, 4.25], [F, 78, 0.25], [F, 86, 1.85], [F, 84, 3.6]];
    for (var i = 0; i < n && i < A.length; i++) out.push({ x: A[i][0][0] + Math.cos(A[i][2]) * A[i][1], z: A[i][0][1] + Math.sin(A[i][2]) * A[i][1], r: 3.8, k: "house" });
    var H = [[CV, 48, 1.4], [CV, 52, 4.6], [CV, 46, 3.3], [CV, 50, 5.6]];
    for (var j = 0; j < H.length; j++) out.push({ x: H[j][0][0] + Math.cos(H[j][2]) * H[j][1], z: H[j][0][1] + Math.sin(H[j][2]) * H[j][1], r: 3.4, k: "hut" });
    return out;
  }
  function blockedBy(list, x, z, pad) {
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      if (o.r != null) { if (Math.hypot(x - o.x, z - o.z) < o.r + pad) return true; }
      else if (Math.abs(x - o.x) < o.hw + pad && Math.abs(z - o.z) < o.hd + pad) return true;
    }
    return false;
  }
  function nearPath(x, z, pad) {
    for (var i = 0; i < PATHS.length; i++) {
      var p = PATHS[i], dx = p[2] - p[0], dz = p[3] - p[1], L2 = dx * dx + dz * dz, t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / L2, 0, 1);
      if (Math.hypot(x - (p[0] + dx * t), z - (p[1] + dz * t)) < p[4] / 2 + pad) return true;
    }
    if (Math.abs(x - STREAM.x) < STREAM.w / 2 + pad && z > STREAM.z0 && z < STREAM.z1) return true;
    if (Math.hypot(x - PG[0], z - PG[1]) < ISLE.moat1 + pad) return true;
    return false;
  }

  /* build: pure geometry plan for one tier. g = ground sampler. Returns mesh builders, instance lists, colliders, pads. */
  function plan(g, tier) {
    var cap = capsFor(tier), seg = cap.seg, rnd = rng(264);
    var mF = new MB(), mC = new MB(), mP = new MB(), glow = new MB(), water = new MB();
    var C = function (h, k) { return rgb(h, k); };
    var gy = function (x, z) { return g(x, z); };
    var sol = solids(), hs = houses(cap.houses), all = sol.concat(hs);
    var cols = [], pads = [], decks = [];
    sol.forEach(function (o) { if (o.r != null) cols.push({ x: o.x, z: o.z, r: o.r }); else cols.push({ x: o.x, z: o.z, hw: o.hw, hd: o.hd, rot: o.rot || 0 }); });
    hs.forEach(function (o) { cols.push({ x: o.x, z: o.z, r: o.r }); });

    /* ---- ground: plazas, paths, stream, forest floor */
    mF.gdisc(g, F[0], F[1], 0, 26, seg * 2, 3, C(PAL.plaza), 0.07);
    mF.gdisc(g, F[0], F[1], 26, 28.5, seg * 2, 1, C(PAL.sage), 0.075);
    mF.gdisc(g, F[0], F[1], 0, 5, seg, 1, C(PAL.stone2), 0.1);
    mC.gdisc(g, CV[0], CV[1], 0, 122, seg * 2, 4, C(PAL.forest), 0.04);
    mC.gdisc(g, CV[0] + 6, CV[1] + 6, 0, 32, seg * 2, 2, C(PAL.moss), 0.06);
    PATHS.forEach(function (p, i) { (i < 3 || i === 4 ? mF : mC).gstrip(g, p[0], p[1], p[2], p[3], p[4], C(PAL.path), 0.085, 6); });
    for (var mi = 0; mi < 6; mi++) { var ma = rnd() * 6.283, mr = 60 + rnd() * 50; mC.gdisc(g, CV[0] + Math.cos(ma) * mr, CV[1] + Math.sin(ma) * mr, 0, 6 + rnd() * 6, 7, 1, C(PAL.moss, 0.9), 0.05); }

    /* ---- Firstlight */
    var ax = F[0], az = F[1] - 48, ag = gy(ax, az);
    mF.box(ax, ag - 1.5, az, 34, 11.5, 16, 0, C(PAL.stone));                 // Academy main hall
    mF.box(ax, ag + 10, az, 35, 0.8, 17, 0, C(PAL.roof));
    mF.ell(ax, ag + 10.8, az, 7, 6, 7, seg, 4, C(PAL.roof), true);           // central dome
    mF.cyl(ax, ag + 16.6, az, 0.4, 0, 3, 5, C(PAL.trim));
    [-15, 15].forEach(function (dx) { mF.cyl(ax + dx, ag - 1, az + 6, 3, 3, 17, seg, C(PAL.stone)); mF.cyl(ax + dx, ag + 16, az + 6, 3.6, 0, 5, seg, C(PAL.roof2)); });
    mF.box(ax, ag - 1, az + 9.5, 10, 1.4, 3, 0, C(PAL.stone2));             // steps
    mF.box(ax, ag, az + 8.05, 4, 6, 0.3, 0, C(PAL.wood));                    // door
    mF.box(ax, ag + 7, az + 8.1, 24, 0.6, 0.3, 0, C(PAL.sage));               // sage band
    var hx = F[0] + 46, hz = F[1] + 8, hg = gy(hx, hz);                        // Hall of Echoes
    mF.cyl(hx, hg - 1.5, hz, 9, 9, 13.5, seg + 2, C(PAL.stone));
    mF.ell(hx, hg + 12, hz, 9.4, 7.5, 9.4, seg + 2, 4, C(PAL.roof), true);
    mF.cyl(hx, hg + 19, hz, 1, 0, 4, 6, C(PAL.trim));
    mF.cyl(hx + 11, hg - 1, hz - 6, 2.4, 2, 23, seg, C(PAL.stone));
    mF.cyl(hx + 11, hg + 22, hz - 6, 2.8, 0, 5, seg, C(PAL.roof2));
    mF.box(hx - 9.2, hg, hz, 0.4, 6, 4, 0, C(PAL.wood));
    glow.box(hx - 9.5, hg + 6.6, hz, 0.2, 1.2, 3, 0, C(PAL.glowW));          // the glowing names
    var sx = F[0] - 38, sz = F[1] + 18, sg = gy(sx, sz);                      // Item Shop
    mF.box(sx, sg - 1.5, sz, 12, 7.5, 9, 0, C(PAL.stone));
    mF.cyl(sx, sg + 6, sz, 8.4, 0, 4, 4, C(PAL.roof));
    mF.box(sx + 6.4, sg + 3.2, sz, 1.6, 0.25, 7, 0, C(PAL.sage));
    mF.box(sx + 6.05, sg, sz, 0.3, 4, 2.6, 0, C(PAL.wood));
    var bx = F[0] - 12, bz = F[1] + 31, bg = gy(bx, bz);                      // Mission Board
    mF.box(bx - 3, bg - 0.5, bz, 0.4, 4.5, 0.4, 0, C(PAL.wood2)); mF.box(bx + 3, bg - 0.5, bz, 0.4, 4.5, 0.4, 0, C(PAL.wood2));
    mF.box(bx, bg + 1.2, bz, 6.4, 2.6, 0.35, 0, C(PAL.wood));
    mF.box(bx, bg + 4, bz, 7.2, 0.4, 1.4, 0, C(PAL.roof));
    for (var pi = 0; pi < 5; pi++) mF.box(bx - 2.4 + pi * 1.2, bg + 1.6 + (pi & 1) * 0.6, bz - 0.2, 0.8, 1, 0.06, 0, C(PAL.paper));
    var wx = F[0], wz = F[1] + 72, wg = gy(wx, wz);                           // Waygate
    [-7, 7].forEach(function (dx) { mF.box(wx + dx, wg - 1, wz, 2.2, 10, 2.2, 0, C(PAL.stone)); });
    for (var ai = 0; ai < 9; ai++) {
      var t0 = ai / 9 * Math.PI, xa = Math.cos(t0) * 7, ya = Math.sin(t0) * 4;
      mF.box(wx + xa, wg + 8.6 + ya, wz, 2.3, 1.5, 2.2, 0, C(ai & 1 ? PAL.stone : PAL.stone2));
    }
    glow.box(wx, wg + 0.5, wz, 11.4, 8, 0.15, 0, C(PAL.glowW, 0.55));
    var cx = F[0] + 76, cz = F[1] - 62, cg = gy(cx, cz);                     // Practice Cave
    mF.ell(cx, cg - 1, cz, 12, 9, 11, seg, 4, C(PAL.rock), true, C(PAL.rock2));
    mF.ell(cx + 5, cg - 1, cz - 6, 7, 11, 6, 6, 3, C(PAL.rock2), true);
    glow.box(cx - 7.2, cg - 0.2, cz + 7.2, 4.4, 4.6, 0.3, -0.785, C(PAL.dark));
    hs.forEach(function (h) {
      var yy = gy(h.x, h.z);
      if (h.k === "house") { mF.cyl(h.x, yy - 1, h.z, 3.6, 3.6, 5, seg, C(PAL.stone, 0.96 + rnd() * 0.06)); mF.ell(h.x, yy + 4, h.z, 3.9, 3, 3.9, seg, 3, C(rnd() < 0.5 ? PAL.roof : PAL.sage), true); }
      else { mC.cyl(h.x, yy - 1, h.z, 3.2, 3, 4.5, 7, C(PAL.wood)); mC.cyl(h.x, yy + 3.5, h.z, 4.2, 0, 3.5, 7, C(rnd() < 0.5 ? PAL.leafR : PAL.leafD)); }
    });
    var lamps = [];
    for (var li = 0; li < 4; li++) { lamps.push([F[0] - 5, F[1] + 32 + li * 11]); lamps.push([F[0] + 5, F[1] + 32 + li * 11]); }
    lamps.forEach(function (l) { var y = gy(l[0], l[1]); mF.cyl(l[0], y - 0.3, l[1], 0.18, 0.14, 3.6, 5, C(PAL.wood2), false); glow.box(l[0], y + 3.3, l[1], 0.55, 0.7, 0.55, 0, C(PAL.glowF)); });

    /* ---- Cindervale */
    var kx = CV[0], kz = CV[1] - 10, kg = gy(kx, kz);                         // Kindlehollow
    mC.cyl(kx, kg - 1.5, kz, 6.6, 4.2, 24, seg + 2, C(PAL.bark));
    for (var ri = 0; ri < 6; ri++) { var ra = ri / 6 * 6.283 + 0.3; mC.box(kx + Math.cos(ra) * 6.5, kg - 0.6, kz + Math.sin(ra) * 6.5, 6, 1.8, 1.6, -ra, C(PAL.wood2)); }
    glow.box(kx, kg - 0.1, kz + 6.3, 2.8, 4.4, 0.3, 0, C(PAL.ember, 0.55));
    var kc = [[0, 25, 0, 13, PAL.leafR], [8, 22, 5, 9, PAL.leafG], [-8, 22, -4, 9, PAL.leafD], [-4, 28, 6, 8, PAL.leafG], [5, 29, -6, 8, PAL.leafR]];
    kc.forEach(function (b) { mC.ell(kx + b[0], kg + b[1], kz + b[2], b[3], b[3] * 0.62, b[3], seg, 4, C(b[4]), false, C(b[4], 0.75)); });
    var fx = CV[0] + 20, fz = CV[1] + 30, fg = gy(fx, fz);                    // Lumen Fountain
    mC.cyl(fx, fg - 1, fz, 6.2, 6, 2, seg + 2, C(PAL.stone2), false);
    mC.cyl(fx, fg - 1, fz, 5.4, 5.4, 1.9, seg + 2, C(PAL.moss), false);
    glow.gdisc(function () { return fg + 0.8; }, fx, fz, 0, 5.3, seg + 2, 1, C(PAL.glowF, 0.8), 0);
    mC.cyl(fx, fg + 0.8, fz, 0.8, 0.6, 3.5, 7, C(PAL.stone));
    glow.ell(fx, fg + 5, fz, 1.1, 1.1, 1.1, 7, 4, C(PAL.glowF));
    var rx = CV[0] + 44, rz = CV[1] + 18, rg = gy(rx, rz);                    // Night Crow Roost
    [[-1.8, -1.8], [1.8, -1.8], [1.8, 1.8], [-1.8, 1.8]].forEach(function (o) { mC.box(rx + o[0], rg - 0.5, rz + o[1], 0.5, 13, 0.5, 0, C(PAL.wood2)); });
    mC.box(rx, rg + 12, rz, 5.2, 0.6, 5.2, 0, C(PAL.wood));
    mC.cyl(rx, rg + 14.6, rz, 4.4, 0, 3, 4, C(PAL.leafD));
    mC.box(rx, rg + 12.6, rz - 2.5, 5, 1, 0.2, 0, C(PAL.wood2));
    var hx2 = CV[0] - 40, hz2 = CV[1] + 44, hg2 = gy(hx2, hz2);               // Ember Shrine
    mC.box(hx2, hg2 - 0.6, hz2, 6, 1, 4.8, 0, C(PAL.stone2));
    mC.box(hx2, hg2 + 0.4, hz2, 4, 3.4, 3.2, 0, C(PAL.wood));
    mC.cyl(hx2, hg2 + 3.8, hz2, 3.8, 0, 2.2, 4, C(PAL.leafR));
    [-4.5, 4.5].forEach(function (dx) { mC.box(hx2 + dx, hg2 - 0.3, hz2 + 4, 0.7, 2.2, 0.7, 0, C(PAL.stone)); glow.box(hx2 + dx, hg2 + 1.9, hz2 + 4, 0.5, 0.5, 0.5, 0, C(PAL.ember)); });
    var lx = CV[0] - 30, lz = CV[1] - 30, lg = gy(lx, lz);                    // Hearthlord's Lodge
    mC.box(lx, lg - 1.5, lz, 16, 7, 10, 0.2, C(PAL.wood));
    mC.box(lx, lg + 5.5, lz, 17, 0.6, 11, 0.2, C(PAL.leafD));
    mC.box(lx, lg + 6.1, lz, 12, 2.2, 7, 0.2, C(PAL.leafR));
    glow.box(lx + Math.sin(0.2) * 5.15, lg + 1, lz + Math.cos(0.2) * 5.15, 2.4, 3, 0.2, 0.2, C(PAL.glowF, 0.6));
    var cx2 = CV[0] + 16, cz2 = CV[1] - 36, cg2 = gy(cx2, cz2);               // Hollow Pine Camp
    mC.cyl(cx2 - 5, cg2 - 0.2, cz2, 2.6, 0, 3.4, 5, C(PAL.paper, 0.8)); mC.cyl(cx2 + 5, cg2 - 0.2, cz2 + 2, 2.6, 0, 3.4, 5, C(PAL.paper, 0.75));
    mC.cyl(cx2, cg2 - 0.2, cz2 + 3, 1.3, 1.3, 0.4, 7, C(PAL.rock2));
    glow.ell(cx2, cg2 + 0.4, cz2 + 3, 0.7, 0.9, 0.7, 6, 3, C(PAL.ember), true);
    var dx2 = CV[0] - 82, dz2 = CV[1] + 78, dg2 = gy(dx2, dz2);               // Ashfang Den (beast lair)
    mC.ell(dx2, dg2 - 1, dz2, 11, 8, 10, seg, 4, C(PAL.rock2), true, C(PAL.rock, 0.7));
    glow.box(dx2 + 6.4, dg2 - 0.3, dz2 - 6.4, 4.2, 4, 0.3, 0.785, C(PAL.dark));
    for (var bi = 0; bi < 5; bi++) mC.box(dx2 + 9 + rnd() * 5, dg2 - 0.1, dz2 - 10 + rnd() * 5, 1.2, 0.25, 0.25, rnd() * 3, C(PAL.paper, 0.9));

    /* ---- Proving Grounds isle + bridges */
    var ix = PG[0], iz = PG[1], ig = gy(ix, iz), top = ig + ISLE.top;
    water.gdisc(g, ix, iz, ISLE.moat0, ISLE.moat1, seg * 3, 1, C(PAL.water), 0.1);
    mP.cyl(ix, ig - 2, iz, ISLE.r + 0.6, ISLE.r, 2 + ISLE.top, seg * 3, C(PAL.stone2), false);
    mP.gdisc(function () { return top; }, ix, iz, 0, ISLE.r, seg * 3, 2, C(PAL.sand), 0.02);
    mP.gdisc(function () { return top; }, ix, iz, 17, 18.2, seg * 3, 1, C(PAL.stone), 0.04);
    for (var pp = 0; pp < 8; pp++) { var pa = pp / 8 * 6.283 + 0.39; mP.cyl(ix + Math.cos(pa) * 30, top - 0.2, iz + Math.sin(pa) * 30, 1, 0.8, 6, 6, C(PAL.stone)); mP.box(ix + Math.cos(pa) * 30, top + 3, iz + Math.sin(pa) * 30, 0.15, 2.6, 1.4, -pa, C(pp & 1 ? PAL.roof : PAL.banner)); cols.push({ x: ix + Math.cos(pa) * 30, z: iz + Math.sin(pa) * 30, r: 1.1 }); }
    mP.box(ix, top - 0.2, iz - 25, 3.2, 4, 1, 0, C(PAL.rock));                // records stone
    glow.box(ix, top + 1.6, iz - 24.45, 2.2, 1.6, 0.1, 0, C(PAL.glowW, 0.7));
    pads.push({ x: ix, z: iz, r: ISLE.r, top: top });
    function bridge(m, ax0, az0, bx0, bz0, hw, y0, y1, arch) {
      var dx = bx0 - ax0, dz = bz0 - az0, L = Math.hypot(dx, dz), rot = Math.atan2(dx, dz), n = 8, ux = dx / L, uz = dz / L, px = uz, pz = -ux;
      for (var i = 0; i < n; i++) {
        var t0 = i / n, t1 = (i + 1) / n, h0 = y0 + (y1 - y0) * t0 + arch * Math.sin(t0 * Math.PI), h1 = y0 + (y1 - y0) * t1 + arch * Math.sin(t1 * Math.PI);
        var x0 = ax0 + dx * t0, z0 = az0 + dz * t0, x1 = ax0 + dx * t1, z1 = az0 + dz * t1;
        m.quad([x0 - px * hw, h0, z0 - pz * hw], [x1 - px * hw, h1, z1 - pz * hw], [x1 + px * hw, h1, z1 + pz * hw], [x0 + px * hw, h0, z0 + pz * hw], C(PAL.wood));
        m.quad([x0 - px * hw, h0 - 0.5, z0 - pz * hw], [x1 - px * hw, h1 - 0.5, z1 - pz * hw], [x1 - px * hw, h1, z1 - pz * hw], [x0 - px * hw, h0, z0 - pz * hw], C(PAL.wood2));
        m.quad([x0 + px * hw, h0, z0 + pz * hw], [x1 + px * hw, h1, z1 + pz * hw], [x1 + px * hw, h1 - 0.5, z1 + pz * hw], [x0 + px * hw, h0 - 0.5, z0 + pz * hw], C(PAL.wood2));
        if (i % 2 === 0) [-1, 1].forEach(function (s) { m.box(x0 + px * hw * s, h0, z0 + pz * hw * s, 0.25, 1.1, 0.25, 0, C(PAL.wood2)); });
      }
      [-1, 1].forEach(function (s) { m.gstrip(function (x, z) { var t = clamp(((x - ax0) * ux + (z - az0) * uz) / L, 0, 1); return y0 + (y1 - y0) * t + arch * Math.sin(t * Math.PI) + 1.05; }, ax0 + px * hw * s, az0 + pz * hw * s, bx0 + px * hw * s, bz0 + pz * hw * s, 0.22, C(PAL.wood), 0, L / n); });
      // deck: local y runs a -> b (y0 at a, y1 at b)
      decks.push({ x: (ax0 + bx0) / 2, z: (az0 + bz0) / 2, hw: hw, hd: L / 2, rot: rot, y0: y0, y1: y1, arch: arch });
    }
    var ia = [ix + ISLE_DIR[0] * (ISLE.r - 2), iz + ISLE_DIR[1] * (ISLE.r - 2)], ib = [ix + ISLE_DIR[0] * (ISLE.moat1 + 4), iz + ISLE_DIR[1] * (ISLE.moat1 + 4)];
    bridge(mP, ia[0], ia[1], ib[0], ib[1], 3, top, gy(ib[0], ib[1]) + 0.15, 0.9);
    // the stream: the isle path and the moat; the isle path crosses the stream? (no: the isle is west of it only if x < 2822)

    /* ---- foliage instances: [x, z, scale, yaw, tint] */
    var inst = { cypress: [], autumn: [], bush: [] }, tints = [PAL.leafR, PAL.leafG, PAL.leafD, PAL.leafR, PAL.moss];
    function place(list, n, cxx, czz, r0, r1, pad, tries, s0, s1, tint) {
      for (var k = 0, t = 0; k < n && t < tries; t++) {
        var a = rnd() * 6.283, r = r0 + Math.sqrt(rnd()) * (r1 - r0), x = cxx + Math.cos(a) * r, z = czz + Math.sin(a) * r;
        if (blockedBy(all, x, z, pad) || nearPath(x, z, pad * 0.6)) continue;
        if (Math.hypot(x - F[0], z - F[1]) < 30) continue;
        if (Math.hypot(x - CV[0] - 6, z - CV[1] - 6) < 34) continue;           // the central glade stays open
        if (Math.hypot(x - CV[0] + 50, z - CV[1] - 55) < 16 || Math.hypot(x - CV[0] - 70, z - CV[1] + 60) < 18) continue;   // two more glades
        list.push([x, z, s0 + rnd() * (s1 - s0), rnd() * 6.283, tint ? tint[(rnd() * tint.length) | 0] : 0]); k++;
      }
    }
    // cypress rows along the avenue and the academy approach, then a ring
    for (var ci = 0; ci < 7 && inst.cypress.length < cap.cypress; ci++) { inst.cypress.push([F[0] - 9, F[1] + 30 + ci * 6.5, 1, 0, 0]); inst.cypress.push([F[0] + 9, F[1] + 30 + ci * 6.5, 1.05, 1, 0]); }
    for (var cj = 0; cj < 4; cj++) { inst.cypress.push([F[0] - 26 - cj * 6, F[1] - 40, 0.95, 0, 0]); inst.cypress.push([F[0] + 26 + cj * 6, F[1] - 40, 1, 0, 0]); }
    place(inst.cypress, cap.cypress - inst.cypress.length, F[0], F[1], 92, 112, 3, 600, 0.85, 1.2, null);
    place(inst.autumn, cap.autumn, CV[0], CV[1], 36, 118, 4, 2500, 0.8, 1.35, tints);
    place(inst.bush, (cap.bush * 0.6) | 0, CV[0], CV[1], 30, 120, 2, 1500, 0.7, 1.3, tints);
    place(inst.bush, cap.bush - inst.bush.length, F[0], F[1], 34, 100, 2, 1200, 0.6, 1.1, [PAL.sage, PAL.moss]);
    inst.autumn.forEach(function (t) { if (t[2] > 1.15) cols.push({ x: t[0], z: t[1], r: 0.7 }); });

    // open ground share in Cindervale (r 122 disc minus building and canopy footprints), reported for the plan rule (>= 25%)
    var cvArea = Math.PI * 122 * 122, covered = 0;
    inst.autumn.forEach(function (t) { covered += Math.PI * Math.pow(3.6 * t[2], 2); });
    covered += Math.PI * (13 * 13 + 6.2 * 6.2 + 11 * 11 + 3 * 3) + 16 * 10 + 6 * 5 + 4 * Math.PI * 3.4 * 3.4;
    return { mF: mF, mC: mC, mP: mP, glow: glow, water: water, inst: inst, cols: cols, pads: pads, decks: decks, cap: cap, openShare: Math.max(0, 1 - covered / cvArea) };
  }

  /* foliage prototypes (unit size, origin at the base) */
  function protoCypress(seg) { var m = new MB(); m.cyl(0, -0.3, 0, 0.28, 0.22, 1.6, 5, rgb(PAL.bark)); m.ell(0, 1.2, 0, 1.4, 4.2, 1.4, Math.max(5, seg - 2), 4, rgb(PAL.cyp), false, rgb(PAL.cyp, 0.8)); return m; }
  function protoAutumn(seg) { var m = new MB(), w = rgb(0xffffff), wb = rgb(0xcccccc); m.cyl(0, -0.3, 0, 0.5, 0.35, 4.4, 5, rgb(PAL.bark)); m.ell(0, 5.2, 0, 3.4, 2.4, 3.4, Math.max(5, seg - 2), 3, w, false, wb); m.ell(1.2, 6.8, 0.6, 2.2, 1.7, 2.2, 6, 3, w, false, wb); return m; }
  function protoBush() { var m = new MB(); m.ell(0, 0, 0, 1.2, 0.9, 1.2, 6, 2, rgb(0xffffff), true); return m; }

  /* ------------------------------------------------ three glue */
  function classes(T) {
    var BG = T.BufferGeometry || (T.BoxGeometry && Object.getPrototypeOf(T.BoxGeometry));
    var BA = T.Float32BufferAttribute || T.BufferAttribute;
    if (!BA && T.BoxGeometry) { var tmp = new T.BoxGeometry(1, 1, 1); BA = tmp.attributes.position.constructor; tmp.dispose && tmp.dispose(); }
    return { BG: BG, BA: BA };
  }
  function toGeo(K, mb) {
    if (!mb || !mb.p.length) return null;
    var g = new K.BG();
    g.setAttribute("position", new K.BA(new Float32Array(mb.p), 3));
    g.setAttribute("color", new K.BA(new Float32Array(mb.c), 3));
    if (g.computeVertexNormals) g.computeVertexNormals();
    if (g.computeBoundingSphere) g.computeBoundingSphere();
    return g;
  }
  // bake instances into one builder (fallback when InstancedMesh is missing)
  function bake(proto, list, tintOf) {
    var m = new MB(), p = proto.p, c = proto.c;
    for (var i = 0; i < list.length; i++) {
      var it = list[i], cs = Math.cos(it[3]), sn = Math.sin(it[3]), s = it[2], tc = tintOf(it);
      for (var v = 0; v < p.length; v += 3) {
        var x = p[v] * s, y = p[v + 1] * s, z = p[v + 2] * s;
        m.p.push(it[0] + x * cs + z * sn, it[5] + y, it[1] - x * sn + z * cs);
        m.c.push(c[v] * tc[0], c[v + 1] * tc[1], c[v + 2] * tc[2]);
      }
    }
    return m;
  }

  /* Region: builds the plan into a three Group and owns every object it made */
  function Region(env) {
    this.env = env; this.T = env.T; this.K = classes(env.T); this.tier = clamp(env.tier | 0, 0, 3);
    this.res = []; this.group = null; this.signs = []; this.npcs = {}; this.addedCols = []; this.addedPads = [];
    this.chunks = []; this.foliage = []; this.inside = {}; this.qjSaved = null;
    this.stats = { tris: 0, draws: 0, staticDraws: 0, npcs: 0, signs: 0, colliders: 0, pads: 0, instances: 0, instanced: false, buildMs: 0, openShare: 0, tier: this.tier };
  }
  Region.prototype.track = function (o) { if (o) this.res.push(o); return o; };
  Region.prototype.mat = function (kind) {
    var T = this.T, e = this.env, m;
    if (kind === "toon") {
      var base = e.toonBase && e.toonBase();
      if (base && base.clone) { m = base.clone(); if (m.color && m.color.setHex) m.color.setHex(0xffffff); }
      else m = new (T.MeshToonMaterial || T.MeshLambertMaterial || T.MeshBasicMaterial)({ color: 0xffffff });
      m.vertexColors = true; if (T.DoubleSide != null) m.side = T.DoubleSide;
    } else if (kind === "water") m = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false });
    else m = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide != null ? T.DoubleSide : undefined });
    return this.track(m);
  };
  Region.prototype.build = function () {
    var t0 = (W.performance ? W.performance.now() : Date.now()), e = this.env, T = this.T, K = this.K, self = this;
    var P = plan(e.ground, this.tier); this.plan = P; this.cap = P.cap; this.stats.openShare = Math.round(P.openShare * 100) / 100;
    var grp = new T.Group(); grp.name = "map264"; this.group = grp;
    var toon = this.mat("toon"), glow = this.mat("glow"), water = this.mat("water"), tris = 0, draws = 0;
    [["Firstlight", P.mF, F], ["Cindervale", P.mC, CV], ["ProvingGrounds", P.mP, PG]].forEach(function (c) {
      var geo = self.track(toGeo(K, c[1])); if (!geo) return;
      var me = new T.Mesh(geo, toon); me.name = "map264_" + c[0]; grp.add(me); self.chunks.push({ mesh: me, c: c[2] }); tris += c[1].tris(); draws++;
    });
    [[P.glow, glow, "map264_glow"], [P.water, water, "map264_water"]].forEach(function (c) {
      var geo = self.track(toGeo(K, c[0])); if (!geo) return;
      var me = new T.Mesh(geo, c[1]); me.name = c[2]; if (c[2] === "map264_water") me.renderOrder = 1; grp.add(me); tris += c[0].tris(); draws++;
    });
    // foliage: InstancedMesh when the class exists, merged otherwise
    var seg = P.cap.seg, protos = { cypress: protoCypress(seg), autumn: protoAutumn(seg), bush: protoBush() };
    var tintOf = function (it) { return it[4] ? rgb(it[4]) : [1, 1, 1]; };
    var canInst = typeof T.InstancedMesh === "function" && typeof T.Matrix4 === "function" && typeof T.Quaternion === "function" && typeof T.Vector3 === "function";
    this.stats.instanced = canInst;
    ["cypress", "autumn", "bush"].forEach(function (k) {
      var list = P.inst[k]; if (!list.length) return;
      list.forEach(function (it) { it[5] = e.ground(it[0], it[1]); });
      var mesh, pt = protos[k].tris();
      if (canInst) {
        var geo = self.track(toGeo(K, protos[k])); mesh = new T.InstancedMesh(geo, toon, list.length);
        var m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), s = new T.Vector3(), up = new T.Vector3(0, 1, 0), col = T.Color ? new T.Color() : null;
        for (var i = 0; i < list.length; i++) {
          var it = list[i]; v.set(it[0], it[5], it[1]); q.setFromAxisAngle(up, it[3]); s.set(it[2], it[2], it[2]);
          m4.compose(v, q, s); mesh.setMatrixAt(i, m4);
          if (col && mesh.setColorAt) { var tc = tintOf(it); col.setRGB(tc[0], tc[1], tc[2]); mesh.setColorAt(i, col); }
        }
        if (mesh.instanceMatrix) mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        if (mesh.computeBoundingSphere) mesh.computeBoundingSphere();
      } else {
        var bg = self.track(toGeo(K, bake(protos[k], list, tintOf))); mesh = new T.Mesh(bg, toon);
      }
      mesh.name = "map264_" + k; grp.add(mesh); self.foliage.push(mesh); tris += pt * list.length; draws++; self.stats.instances += list.length;
    });
    this.stats.staticDraws = draws;
    // signs (tier cap, priority order)
    if (e.textSprite) SIGNS.slice(0, P.cap.signs).forEach(function (s) {
      try {
        var sp = e.textSprite(s.t, { color: "#ffe9c2", size: s.big ? 44 : 34, bg: "rgba(74,42,20,0.78)" }); if (!sp) return;
        sp.position.set(s.at[0], e.ground(s.at[0], s.at[1]) + s.y, s.at[1]); if (s.big && sp.scale) sp.scale.multiplyScalar(1.6);
        sp.name = "map264_sign"; grp.add(sp); self.signs.push({ sp: sp, x: s.at[0], z: s.at[1] });
        if (sp.material) { self.track(sp.material); if (sp.material.map) self.track(sp.material.map); }
      } catch (x) {}
    });
    this.stats.signs = this.signs.length;
    this.stats.tris = Math.round(tris); this.stats.draws = draws + this.signs.length;
    if (e.scene) e.scene.add(grp);
    // collision: colliders, isle pad, bridge decks (added after the ground was sampled)
    if (e.addWorldCollider) P.cols.forEach(function (c) { try { self.addedCols.push(e.addWorldCollider(Object.assign({}, c))); } catch (x) {} });
    if (e.addPad) P.pads.forEach(function (p) { try { self.addedPads.push(e.addPad(p.x, p.z, p.r, p.top)); } catch (x) {} });
    if (e.addDeck) P.decks.forEach(function (d) { try { self.addedPads.push(e.addDeck(d.x, d.z, d.hw, d.hd, d.rot, d.y0, d.y1, d.arch)); } catch (x) {} });
    this.stats.colliders = this.addedCols.length; this.stats.pads = this.addedPads.length;
    this.qjHook(true);
    this.stats.buildMs = Math.round(((W.performance ? W.performance.now() : Date.now()) - t0) * 10) / 10;
  };
  /* qj248: point talk / spot waypoints at the slice while loaded, restore after */
  Region.prototype.qjHook = function (load) {
    var Q = W.SL248; if (!Q || Q.killed || !Q.NPC || !Q.SPOT) return;
    if (load) {
      if (this.qjSaved || !(Q.on && Q.on())) return;
      var sv = { NPC: {}, SPOT: {} };
      NPCS.forEach(function (n) { if (n.pri === 0 && n.id in Q.NPC) { sv.NPC[n.id] = Q.NPC[n.id]; Q.NPC[n.id] = n.at.slice(); } });
      SPOT_KEYS.forEach(function (k) { if (k in Q.SPOT) { sv.SPOT[k] = Q.SPOT[k]; Q.SPOT[k] = SPOTS[k].at.slice(); } });
      this.qjSaved = sv; if (Q.refresh) try { Q.refresh(); } catch (x) {}
    } else if (this.qjSaved) {
      var s = this.qjSaved; this.qjSaved = null;
      for (var a in s.NPC) Q.NPC[a] = s.NPC[a];
      for (var b in s.SPOT) Q.SPOT[b] = s.SPOT[b];
      if (Q.refresh) try { Q.refresh(); } catch (x) {}
    }
  };
  /* 1 s step: sign / foliage culling, NPC proximity, spot zones. No allocations unless something changes. */
  Region.prototype.step = function (px, pz) {
    var i, e = this.env;
    for (i = 0; i < this.signs.length; i++) { var s = this.signs[i], vis = Math.abs(px - s.x) < 170 && Math.abs(pz - s.z) < 170; if (s.sp.visible !== vis) s.sp.visible = vis; }
    for (i = 0; i < this.chunks.length; i++) { var c = this.chunks[i], cv = Math.abs(px - c.c[0]) < 700 && Math.abs(pz - c.c[1]) < 700; if (c.mesh.visible !== cv) c.mesh.visible = cv; }
    var fv = false; for (var ai = 0; ai < AREAS.length; ai++) if (Math.abs(px - AREAS[ai][0]) < 600 && Math.abs(pz - AREAS[ai][1]) < 600) fv = true;
    for (i = 0; i < this.foliage.length; i++) if (this.foliage[i].visible !== fv) this.foliage[i].visible = fv;
    this.stepNpcs(px, pz);
    var p = W.SL && W.SL.profile, Q = W.SL248;
    for (var k in SPOTS) {
      var sp = SPOTS[k], inn = Math.hypot(px - sp.at[0], pz - sp.at[1]) < sp.r;
      if (inn && !this.inside[k] && p && Q && Q.feed && Q.on && Q.on()) { try { if (Q.feed(p, "spot", k, 1)) R.stats.spotFeeds++; } catch (x) {} }
      this.inside[k] = inn;
    }
    if (!this.qjSaved) this.qjHook(true);
  };
  Region.prototype.stepNpcs = function (px, pz) {
    var e = this.env; if (!e.NPC || !e.game) return;
    var cap = this.cap.npc, live = 0, id;
    for (id in this.npcs) live++;
    // despawn far ones
    for (var i = 0; i < NPCS.length; i++) {
      var d = NPCS[i], n = this.npcs[d.id]; if (!n) continue;
      if (Math.hypot(px - d.at[0], pz - d.at[1]) > 115) { this.killNpc(d.id); live--; }
    }
    if (live >= cap) return;
    // spawn near ones: quest proxies first, then flavor, nearest first within a priority (NPCS is short)
    for (var pri = 0; pri < 2 && live < cap; pri++) {
      for (var j = 0; j < NPCS.length && live < cap; j++) {
        var q = NPCS[j]; if (q.pri !== pri || this.npcs[q.id]) continue;
        if (Math.hypot(px - q.at[0], pz - q.at[1]) < 85 && this.spawnNpc(q)) live++;
      }
    }
    this.stats.npcs = live;
  };
  Region.prototype.spawnNpc = function (d) {
    var e = this.env, src = null;
    if (d.pri === 0 && e.defs) { for (var di = 0; di < e.defs.length; di++) if (e.defs[di] && e.defs[di].id === d.id) { src = { ap: e.defs[di].ap }; break; } }
    if (d.pri === 0 && !src) { var list = e.game.npcs || []; for (var i = 0; i < list.length; i++) { var o = list[i]; if (o && o.def && o.def.id === d.id && !o.__map264) { src = o.def; break; } } }
    var fb = FALLBACK[d.id] || {};
    var def = { id: d.id, name: d.name || (src && src.name) || fb.name || d.id, role: d.role || (src && src.role) || fb.role || "npc", at: d.at.slice(),
      ap: d.ap || (src && src.ap) || { body: "male", hairstyle: "short", hair: "#2b2b33", eyes: "#2b2b33", outfit: "#e9eef3", headband: "forehead" },
      lines: (d.lines || fb.lines || ["Welcome to Firstlight."]).slice(), tagText: d.name || (src && src.name) || fb.name || d.id, tagColor: "#f3e3c0" };
    if (def.role === "wander") def.role = "npc";
    try {
      var npc = new e.NPC(e.game, def, e.hiOutline); npc.__map264 = 1; npc.__sl280 = 1;
      if (e.game.npcs) e.game.npcs.push(npc);
      this.npcs[d.id] = npc; R.stats.npcSpawns++; return true;
    } catch (x) { R.stats.npcErr = String(x && x.message || x); return false; }
  };
  Region.prototype.killNpc = function (id) {
    var e = this.env, n = this.npcs[id], list = (e.game && e.game.npcs) || []; if (!n) return;
    delete this.npcs[id];
    var i = list.indexOf(n); if (i >= 0) list.splice(i, 1);
    try { if (n.remove) n.remove(); else if (n.model && n.model.root && n.model.root.parent) n.model.root.parent.remove(n.model.root); } catch (x) {}
    try { if (n.model && n.model.root && e.disposeTree) e.disposeTree(n.model.root); } catch (x) {}
  };
  Region.prototype.dispose = function () {
    var e = this.env, self = this;
    this.qjHook(false);
    Object.keys(this.npcs).forEach(function (id) { self.killNpc(id); });
    if (e.removeWorldCollider) this.addedCols.forEach(function (c) { try { e.removeWorldCollider(c); } catch (x) {} });
    if (e.removePad) this.addedPads.forEach(function (p) { try { e.removePad(p); } catch (x) {} });
    this.addedCols = []; this.addedPads = [];
    if (this.group && this.group.parent) this.group.parent.remove(this.group);
    this.res.forEach(function (r) { try { r.dispose(); } catch (x) {} });
    this.res = []; this.group = null; this.signs = []; this.chunks = []; this.foliage = []; this.inside = {};
    this.stats.tris = 0; this.stats.draws = 0; this.stats.npcs = 0; this.stats.signs = 0; this.stats.colliders = 0; this.stats.pads = 0;
  };

  /* ------------------------------------------------ core (also used by the standalone preview) */
  var core = { R: R, AREAS: AREAS, F: F, CV: CV, PG: PG, CENTER: CENTER, RANGE: RANGE, CAPS: CAPS, SPOTS: SPOTS, SPOT_KEYS: SPOT_KEYS, NPCS: NPCS, SIGNS: SIGNS,
    PAL: PAL, plan: plan, capsFor: capsFor, tierOf: tierOf, Region: Region, MB: MB, toGeo: toGeo, classes: classes, protoCypress: protoCypress,
    protoAutumn: protoAutumn, protoBush: protoBush, rgb: rgb };
  W.__slMap280Core = core;
})();
