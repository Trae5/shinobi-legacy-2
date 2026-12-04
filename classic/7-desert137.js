/* up137 Desert Village Revamp: the desert village (id "sand") revamped in place as the Hidden Sunveil Village.
   Loaded as one module script from index.html. Builds only its own objects (merged geometry, own materials), adds
   walkable dunes / overlook pads and colliders through the game's own terrain helpers, and removes every one of them
   when the player leaves (or the scene is rebuilt). Keeps the village id, spawn, travel, NPC/mission/shop hooks and
   level band; never touches combat, HUD layout, models, inventory, stats, saves or the server.
   Pure parts live on globalThis.__slDesert137Core so up137/test can run them in node. See up137/REPORT.md. */
(function () {
  "use strict";
  var G = typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this);
  if (G.__slDesert137Core) return;

  var VERSION = "up137";
  var NAME_OPTIONS = [
    { short: "Hidden Sunveil", full: "Hidden Sunveil Village", note: "default: the village sits under a veil of sun-haze" },
    { short: "Hidden Dunewind", full: "Hidden Dunewind Village", note: "the wind that shapes its dunes" },
    { short: "Hidden Mirage", full: "Hidden Mirage Village", note: "seen from far away before it is reached" }
  ];
  var NAME = NAME_OPTIONS[0];
  var SITE = { id: "sand", c: [-1620, 1460], r: 285 };
  // Particle / NPC / prop budgets per quality tier (0 low, 1 medium, 2 high, 3 ultra).
  var CAPS = {
    sand: [140, 280, 560, 860],
    haze: [5, 8, 12, 16],
    npc: [4, 7, 10, 12],
    dunes: [14, 20, 26, 30],
    rocks: [40, 70, 110, 150],
    plants: [24, 40, 64, 90],
    swayEvery: [3, 2, 1, 1],
    duneSeg: [14, 18, 24, 28],
    shadows: [0, 0, 1, 1]
  };
  var LOD = { props: 260, detail: 430 };            // metres from the camera to a cluster
  var RANGE = { load: 950, unload: 1150, silLoad: 1900, silUnload: 2100, grade: [420, 900] };

  /* ---------------- small math ---------------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function rng(seed) { var s = (seed >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function rgb(hex, k) { k = k == null ? 1 : k; return [lin((hex >> 16) & 255) * k, lin((hex >> 8) & 255) * k, lin(hex & 255) * k]; }
  function segDist(px, pz, ax, az, bx, bz) {
    var dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1) : 0;
    return Math.hypot(px - ax - t * dx, pz - az - t * dz);
  }
  function roadDist(x, z, roads) {
    var best = 1e9;
    for (var i = 0; i < roads.length; i++) { var p = roads[i]; for (var j = 1; j < p.length; j++) { var d = segDist(x, z, p[j - 1][0], p[j - 1][1], p[j][0], p[j][1]); if (d < best) best = d; } }
    return best;
  }

  /* ---------------- quality tier ---------------- */
  var TIER = { low: 0, medium: 1, high: 2, ultra: 3 };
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
  function capsFor(tier) {
    var t = clamp(tier | 0, 0, 3), o = {};
    for (var k in CAPS) o[k] = CAPS[k][t];
    o.tier = t;
    return o;
  }
  // 0 = full detail with props, 1 = buildings without small props, 2 = impostor only.
  function lodLevel(dist) { return dist < LOD.props ? 0 : dist < LOD.detail ? 1 : 2; }

  /* ---------------- grading ---------------- */
  // golden: 0 high sun .. 1 sun on the horizon; night: 0..1 (the game's night value).
  function gradeTargets(golden, night) {
    golden = clamp(golden || 0, 0, 1); night = clamp(night || 0, 0, 1);
    var day = 1 - night;
    return {
      fog: golden > 0.5 ? 0xe2a06a : 0xe6bd8c,    // orange haze, warmer at sunrise/sunset
      sun: golden > 0.5 ? 0xffc48a : 0xfff0d6,
      sky: 0xffe0b4, ground: 0xb47a4c,
      night: 0x4a3a46,
      amount: (0.5 + 0.25 * golden) * day + 0.25 * night,   // never a full replacement: no heavy saturation
      sunMul: 1 + 0.08 * day,
      fogNear: 0.75, fogFar: 0.86
    };
  }

  /* ---------------- mesh builder (pure arrays, flat shaded, vertex colours) ---------------- */
  function MB(sway) { this.p = []; this.c = []; this.w = sway ? [] : null; this.x = 0; this.y = 0; this.z = 0; this.cs = 1; this.sn = 0; this.wt = 0; }
  MB.prototype.at = function (x, y, z, rot) { rot = rot || 0; this.x = x; this.y = y; this.z = z; this.cs = Math.cos(rot); this.sn = Math.sin(rot); return this; };
  MB.prototype.P = function (lx, ly, lz) { return [this.x + lx * this.cs + lz * this.sn, this.y + ly, this.z - lx * this.sn + lz * this.cs]; };
  MB.prototype.tri = function (a, b, c, col, wa, wb, wc) {
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (var i = 0; i < 3; i++) this.c.push(col[0], col[1], col[2]);
    if (this.w) this.w.push(wa == null ? this.wt : wa, wb == null ? this.wt : wb, wc == null ? this.wt : wc);
  };
  MB.prototype.quad = function (a, b, c, d, col, two) { this.tri(a, b, c, col); this.tri(a, c, d, col); if (two) { this.tri(a, c, b, col); this.tri(a, d, c, col); } };
  // Box with its base at local y0, optional taper (top scale) and top colour.
  MB.prototype.box = function (lx, y0, lz, w, h, d, col, top, taper) {
    var t = taper == null ? 1 : taper, hw = w / 2, hd = d / 2, tw = hw * t, td = hd * t, s = this;
    var b = [s.P(lx - hw, y0, lz - hd), s.P(lx + hw, y0, lz - hd), s.P(lx + hw, y0, lz + hd), s.P(lx - hw, y0, lz + hd)];
    var u = [s.P(lx - tw, y0 + h, lz - td), s.P(lx + tw, y0 + h, lz - td), s.P(lx + tw, y0 + h, lz + td), s.P(lx - tw, y0 + h, lz + td)];
    var C = rgb(col), T = top != null ? rgb(top) : C, D = rgb(col, 0.82);
    s.quad(b[0], u[0], u[1], b[1], D); s.quad(b[1], u[1], u[2], b[2], C); s.quad(b[2], u[2], u[3], b[3], D); s.quad(b[3], u[3], u[0], b[0], C);
    s.quad(u[0], u[3], u[2], u[1], T);
  };
  MB.prototype.cyl = function (lx, y0, lz, rb, rt, h, seg, col, top) {
    var C = rgb(col), T = top != null ? rgb(top) : C, D = rgb(col, 0.84);
    for (var i = 0; i < seg; i++) {
      var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      var b0 = this.P(lx + Math.cos(a0) * rb, y0, lz + Math.sin(a0) * rb), b1 = this.P(lx + Math.cos(a1) * rb, y0, lz + Math.sin(a1) * rb);
      var u0 = this.P(lx + Math.cos(a0) * rt, y0 + h, lz + Math.sin(a0) * rt), u1 = this.P(lx + Math.cos(a1) * rt, y0 + h, lz + Math.sin(a1) * rt);
      this.quad(b0, u0, u1, b1, i & 1 ? C : D);
      if (rt > 0) this.tri(this.P(lx, y0 + h, lz), u1, u0, T);
    }
  };
  MB.prototype.dome = function (lx, y0, lz, r, seg, rings, col, sy) {
    sy = sy || 1;
    for (var k = 0; k < rings; k++) {
      var p0 = k / rings * Math.PI / 2, p1 = (k + 1) / rings * Math.PI / 2, C = rgb(col, 0.86 + 0.14 * (k / rings));
      for (var i = 0; i < seg; i++) {
        var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
        var A = this.P(lx + Math.cos(a0) * Math.cos(p0) * r, y0 + Math.sin(p0) * r * sy, lz + Math.sin(a0) * Math.cos(p0) * r);
        var B = this.P(lx + Math.cos(a1) * Math.cos(p0) * r, y0 + Math.sin(p0) * r * sy, lz + Math.sin(a1) * Math.cos(p0) * r);
        var Cc = this.P(lx + Math.cos(a1) * Math.cos(p1) * r, y0 + Math.sin(p1) * r * sy, lz + Math.sin(a1) * Math.cos(p1) * r);
        var D = this.P(lx + Math.cos(a0) * Math.cos(p1) * r, y0 + Math.sin(p1) * r * sy, lz + Math.sin(a0) * Math.cos(p1) * r);
        this.tri(A, D, Cc, C); if (k < rings - 1) this.tri(A, Cc, B, C);
      }
    }
  };
  // Flat ring (annulus) standing upright in the local XY plane, thickness along z.
  MB.prototype.ringV = function (lx, ly, lz, ro, ri, th, seg, col) {
    var C = rgb(col), D = rgb(col, 0.8), hz = th / 2;
    for (var i = 0; i < seg; i++) {
      var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      var o0 = [Math.cos(a0) * ro, Math.sin(a0) * ro], o1 = [Math.cos(a1) * ro, Math.sin(a1) * ro], i0 = [Math.cos(a0) * ri, Math.sin(a0) * ri], i1 = [Math.cos(a1) * ri, Math.sin(a1) * ri];
      var s = this, f = function (q, z) { return s.P(lx + q[0], ly + q[1], lz + z); };
      this.quad(f(i0, hz), f(o0, hz), f(o1, hz), f(i1, hz), C);
      this.quad(f(i1, -hz), f(o1, -hz), f(o0, -hz), f(i0, -hz), C);
      this.quad(f(o0, hz), f(o0, -hz), f(o1, -hz), f(o1, hz), D);
    }
  };
  // Hanging cloth (two-sided) from local (lx,ly,lz) down by h, width w; sway weight grows toward the free end.
  MB.prototype.cloth = function (lx, ly, lz, w, h, col, rows) {
    rows = rows || 3; var C = rgb(col), hw = w / 2;
    for (var r = 0; r < rows; r++) {
      var y0 = ly - h * r / rows, y1 = ly - h * (r + 1) / rows, w0 = r / rows, w1 = (r + 1) / rows;
      var a = this.P(lx - hw, y0, lz), b = this.P(lx + hw, y0, lz), c = this.P(lx + hw, y1, lz), d = this.P(lx - hw, y1, lz);
      this.tri(a, b, c, C, w0, w0, w1); this.tri(a, c, d, C, w0, w1, w1);
      this.tri(a, c, b, C, w0, w1, w0); this.tri(a, d, c, C, w0, w1, w1);
    }
  };
  // Low-poly boulder: a jittered octahedron.
  MB.prototype.rock = function (lx, y0, lz, r, col, rnd) {
    var j = function () { return 0.75 + rnd() * 0.5; };
    var top = this.P(lx, y0 + r * 1.1 * j(), lz), bot = this.P(lx, y0 - r * 0.3, lz), ring = [];
    for (var i = 0; i < 5; i++) { var a = i / 5 * Math.PI * 2 + rnd() * 0.4; ring.push(this.P(lx + Math.cos(a) * r * j(), y0 + r * 0.35 * rnd(), lz + Math.sin(a) * r * j())); }
    for (var k = 0; k < 5; k++) { var A = ring[k], B = ring[(k + 1) % 5]; this.tri(top, B, A, rgb(col, 0.9 + 0.2 * rnd())); this.tri(bot, A, B, rgb(col, 0.7)); }
  };
  MB.prototype.tris = function () { return this.p.length / 9; };

  /* ---------------- terrain: walkable dunes ---------------- */
  // Same surface as the game's addMound (Bv): y = cy + ry*sqrt(1 - u^2 - v^2) in the mound's rotated frame.
  function moundTop(m, x, z) {
    var dx = x - m.x, dz = z - m.z, u = (dx * m.cs - dz * m.sn) / m.rx, v = (dx * m.sn + dz * m.cs) / m.rz, d = 1 - u * u - v * v;
    return d > 0 ? m.cy + m.ry * Math.sqrt(d) : -Infinity;
  }
  function makeMound(x, z, ground, H, rx, rz, rot) {
    var ry = H / 0.45;  // top sits H above the ground at the centre; the ellipsoid meets the ground at ~0.83 of its radius
    return { x: x, z: z, rx: rx, rz: rz, ry: ry, cy: ground - ry * 0.55, H: H, rot: rot, cs: Math.cos(rot), sn: Math.sin(rot) };
  }
  // Plans dunes in WORLD coordinates around centre c. roads: polylines (world). excl: [{x,z,r}] world.
  function planDunes(c, tier, roads, excl, ground, seed) {
    var n = CAPS.dunes[clamp(tier | 0, 0, 3)], rnd = rng(seed || 137), out = [], tries = 0;
    while (out.length < n && tries++ < n * 40) {
      var a = rnd() * Math.PI * 2, rx = 60 + rnd() * 50, rz = 40 + rnd() * 35, maxR = Math.max(rx, rz);
      var R = SITE.r + 8 + 0.85 * maxR + rnd() * 230, x = c[0] + Math.cos(a) * R, z = c[1] + Math.sin(a) * R;
      if (roadDist(x, z, roads) < maxR * 0.9 + 12) continue;
      var bad = false;
      for (var i = 0; i < excl.length; i++) if (Math.hypot(x - excl[i].x, z - excl[i].z) < excl[i].r + maxR * 0.9) { bad = true; break; }
      for (var k = 0; !bad && k < out.length; k++) if (Math.hypot(x - out[k].x, z - out[k].z) < 0.6 * (maxR + Math.max(out[k].rx, out[k].rz))) bad = true;
      if (bad) continue;
      var H = 9 + rnd() * 9 + (R - SITE.r) / 260 * 8;
      out.push(makeMound(x, z, ground(x, z), H, rx, rz, rnd() * Math.PI));
    }
    return out;
  }
  function duneMesh(mb, m, seg, cx, cz) {
    var rings = Math.max(5, Math.round(seg / 3)), lo = rgb(0xc99a60), hi = rgb(0xe9c891);
    var pt = function (rho, th) {
      var u = rho * Math.cos(th) * m.rx, v = rho * Math.sin(th) * m.rz, dx = u * m.cs + v * m.sn, dz = -u * m.sn + v * m.cs;
      var y = m.cy + m.ry * Math.sqrt(Math.max(0, 1 - rho * rho));
      return [m.x + dx - cx, y, m.z + dz - cz];
    };
    for (var k = 0; k < rings; k++) {
      var r0 = k / rings, r1 = (k + 1) / rings;
      for (var i = 0; i < seg; i++) {
        var t0 = i / seg * Math.PI * 2, t1 = (i + 1) / seg * Math.PI * 2;
        var A = pt(r0, t0), B = pt(r0, t1), C = pt(r1, t1), D = pt(r1, t0);
        // wind ripples: light and shade bands across the dune, lit side toward the sun
        var band = 0.5 + 0.5 * Math.sin((A[0] + A[2]) * 0.35), lit = 0.5 + 0.5 * Math.cos(t0 - 0.8), f = clamp(0.25 + 0.45 * lit + 0.2 * band - 0.25 * r0, 0, 1);
        var col = [lo[0] + (hi[0] - lo[0]) * f, lo[1] + (hi[1] - lo[1]) * f, lo[2] + (hi[2] - lo[2]) * f];
        if (k === 0) mb.tri(A, D, C, col); else { mb.tri(A, D, C, col); mb.tri(A, C, B, col); }
      }
    }
  }

  /* ---------------- layout (local coordinates around the village centre) ---------------- */
  var PAL = { stone: 0xd9b98a, tan: 0xc9a36b, brown: 0x8a5f3c, orange: 0xc7804a, wood: 0x5a3b24, cream: 0xeadbb8, dark: 0x3a2618,
    teal: 0x3f7f86, crimson: 0x9c3f2f, indigo: 0x3d4a7a, saffron: 0xd99a3a, lantern: 0xffc46a, lantern2: 0xff9a4a, plant: 0x6f7f3a, palm: 0x5f7a34,
    strata: [0xb9784a, 0xa8653e, 0xc98d5a, 0x9a5a38, 0xd0a070] };
  function planLayout(opts) {
    opts = opts || {};
    var roadsLocal = opts.roadsLocal || [], free = opts.free || function () { return true; }, rnd = rng(opts.seed || 1370);
    // Gate directions from the two roads that end at the village: Sunscar Road (SE) and Caravan Road (S).
    var gA = [235, -161], gB = [-30, -283];
    if (roadsLocal.length) {
      var ends = [];
      for (var i = 0; i < roadsLocal.length; i++) { var p = roadsLocal[i], e = Math.hypot(p[0][0], p[0][1]) < Math.hypot(p[p.length - 1][0], p[p.length - 1][1]) ? p[0] : p[p.length - 1]; if (Math.hypot(e[0], e[1]) < SITE.r + 80) ends.push(e); }
      if (ends[0]) gA = ends[0]; if (ends[1]) gB = ends[1];
    }
    var dir = function (v) { var l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
    var uA = dir(gA), uB = dir(gB);
    var L = { gates: [], bazaar: null, homes: [], bridges: [], spires: [], yard: null, bounty: null, overlook: null, cliffs: [], mesas: [], signs: [], npcs: [], patrols: [] };
    L.gates.push({ name: "SUNVEIL GATE", x: uA[0] * 300, z: uA[1] * 300, rot: Math.atan2(uA[0], uA[1]), big: true });
    L.gates.push({ name: "WINDBREAK ARCH", x: uB[0] * 298, z: uB[1] * 298, rot: Math.atan2(uB[0], uB[1]), big: false });
    // Districts are placed on free ground (no existing collider) and away from the original village core (|x|,|z| < 48).
    var core = function (x, z, r) { return Math.abs(x) < 48 + r && Math.abs(z) < 48 + r; };
    var place = function (x, z, r) { return !core(x, z, r) && Math.hypot(x, z) < SITE.r - r - 6 && free(x, z, r); };
    var mid = dir([uA[0] + uB[0], uA[1] + uB[1]]);
    // Lantern Bazaar: a covered street between the gates and the centre.
    var bz = [mid[0] * 120, mid[1] * 120], brot = Math.atan2(mid[0], mid[1]);
    L.bazaar = { x: bz[0], z: bz[1], rot: brot, stalls: [] };
    for (var s = 0; s < 10; s++) { var side = s & 1 ? 1 : -1, along = (s >> 1) * 9 - 18; L.bazaar.stalls.push({ lx: side * 7, lz: along, side: side, col: [PAL.teal, PAL.crimson, PAL.saffron, PAL.indigo, PAL.orange][s % 5] }); }
    // Terrace Quarter: homes on the far side of the village from the gates.
    var hq = [-mid[0] * 150, -mid[1] * 150];
    for (var h = 0; h < 16 && L.homes.length < 14; h++) {
      var hx = hq[0] + (rnd() - 0.5) * 120, hz = hq[1] + (rnd() - 0.5) * 120, w = 7 + rnd() * 5, d = 7 + rnd() * 4, hh = 5 + rnd() * 9;
      if (!place(hx, hz, Math.max(w, d))) continue;
      var ok = true; for (var q = 0; q < L.homes.length; q++) if (Math.hypot(hx - L.homes[q].x, hz - L.homes[q].z) < 14) ok = false;
      if (ok) L.homes.push({ x: hx, z: hz, w: w, d: d, h: hh, swap: rnd() < 0.5, roof: ["flat", "dome", "terrace"][Math.floor(rnd() * 3)], balc: rnd() < 0.6, cloth: [PAL.teal, PAL.crimson, PAL.indigo, PAL.saffron][Math.floor(rnd() * 4)] });
    }
    var tall = L.homes.slice().sort(function (a, b) { return b.h - a.h; });
    for (var bI = 0; bI + 1 < tall.length && L.bridges.length < 3; bI += 2) { var A = tall[bI], B = tall[bI + 1]; if (Math.hypot(A.x - B.x, A.z - B.z) < 45) L.bridges.push({ a: A, b: B, y: Math.min(A.h, B.h) - 0.6 }); }
    // Windcatcher Spires: tall towers seen from far away.
    for (var t = 0; t < 8 && L.spires.length < 5; t++) {
      var ang = Math.atan2(mid[1], mid[0]) + Math.PI * (0.35 + t * 0.33), R = 150 + rnd() * 50, sx = Math.cos(ang) * R, sz = Math.sin(ang) * R;
      if (roadDist(sx, sz, roadsLocal) < 30 || !place(sx, sz, 8)) continue;
      L.spires.push({ x: sx, z: sz, h: 28 + rnd() * 16, w: 7 + rnd() * 2, flag: [PAL.crimson, PAL.teal, PAL.saffron][t % 3] });
    }
    // Dune Ring Yard (training) and the Bounty Wall (missions) just inside the Sunveil Gate.
    var yd = [(-mid[1]) * 110, mid[0] * 110]; L.yard = { x: yd[0], z: yd[1], r: 16 };
    L.bounty = { x: uA[0] * 230, z: uA[1] * 230, rot: Math.atan2(uA[0], uA[1]) };
    // Sunwatch Overlook: a stepped stone platform outside the wall, opposite the gates, with a view over the dunes.
    L.overlook = { x: -mid[0] * 318, z: -mid[1] * 318, r: 15, top: 9, rot: Math.atan2(-mid[0], -mid[1]) };
    // Canyon walls (near ring) and mesas (far ring), kept off the roads.
    for (var c = 0; c < 44; c++) {
      var ca = c / 44 * Math.PI * 2, cr = 470 + (rnd() - 0.5) * 60, cx = Math.cos(ca) * cr, cz = Math.sin(ca) * cr;
      if (roadDist(cx, cz, roadsLocal) < 55) continue;
      L.cliffs.push({ x: cx, z: cz, rot: -ca + Math.PI / 2, w: 26 + rnd() * 16, d: 10 + rnd() * 6, h: 16 + rnd() * 24 });
    }
    var farR = opts.farR || 820;
    for (var m = 0; m < 16; m++) {
      var ma = m / 16 * Math.PI * 2 + rnd() * 0.3, mr = 600 + rnd() * (farR - 600), mx = Math.cos(ma) * mr, mz = Math.sin(ma) * mr;
      if (roadDist(mx, mz, roadsLocal) < 90) continue;
      L.mesas.push({ x: mx, z: mz, r: 30 + rnd() * 40, h: 40 + rnd() * 70 });
    }
    L.signs = [
      { t: NAME.full.toUpperCase(), x: L.gates[0].x, z: L.gates[0].z, y: 26, big: 1 },
      { t: "LANTERN BAZAAR", x: bz[0] - mid[0] * 26, z: bz[1] - mid[1] * 26, y: 5 },
      { t: "TERRACE QUARTER", x: hq[0] + mid[0] * 50, z: hq[1] + mid[1] * 50, y: 4 },
      { t: "DUNE RING YARD", x: yd[0] + 18, z: yd[1], y: 4 },
      { t: "BOUNTY WALL", x: L.bounty.x, z: L.bounty.z, y: 5.4 },
      { t: "SUNWATCH OVERLOOK", x: L.overlook.x + mid[0] * 22, z: L.overlook.z + mid[1] * 22, y: 4 }
    ];
    // People. Roles: "shop" opens the normal item shop, "missions" opens the normal mission board, others talk.
    var desert = function (o, hair, style, body) { return { body: body || "male", hairstyle: style || "short", hair: hair || "#2a1c14", eyes: "#2b2b33", outfit: o, headband: "forehead" }; };
    var gL = L.gates[0], px = Math.cos(gL.rot), pz = -Math.sin(gL.rot);
    L.npcs = [
      { id: "d137_guard1", name: "Gate Warden Saiko", role: "villager137", at: [gL.x + px * 6 - uA[0] * 8, gL.z + pz * 6 - uA[1] * 8], ap: desert("#8a5f3c", "#1d1410", "ponytail", "female"),
        lines: ["Welcome to the " + NAME.full + ". Keep your water close and your blade closer.", "The Sun-Disc above the gate catches the first light. Caravans steer by it."] },
      { id: "d137_vendor", name: "Spice Trader Odaku", role: "shop", at: [bz[0] + mid[0] * 4, bz[1] + mid[1] * 4], ap: desert("#c7804a", "#3a2618", "short"),
        lines: ["Dates, salt, smoke bombs. Everything a shinobi needs out here."] },
      { id: "d137_bounty", name: "Bounty Clerk Ishara", role: "missions", at: [L.bounty.x - uA[0] * 3, L.bounty.z - uA[1] * 3], ap: desert("#3d4a7a", "#2a1c14", "bun", "female"),
        lines: ["Fresh notices on the Bounty Wall. Sand bandits on the Caravan Road again."] },
      { id: "d137_guard2", name: "Gate Warden Tarum", role: "villager137", at: [gL.x - px * 6 - uA[0] * 8, gL.z - pz * 6 - uA[1] * 8], ap: desert("#8a5f3c", "#1d1410", "spiky"),
        lines: ["No one passes the Sunveil Gate during a storm. Not even you."] },
      { id: "d137_trainer", name: "Sandstep Master Kehra", role: "villager137", at: [yd[0], yd[1] + 10], ap: desert("#9c3f2f", "#d8d2c4", "ponytail", "female"),
        lines: ["Footwork first. Sand steals your balance before your enemy does.", "Spar on the ring, then rest in the shade. That is the whole lesson."] },
      { id: "d137_patrol1", name: "Dune Patrol Riku", role: "villager137", at: [uA[0] * 200, uA[1] * 200], ap: desert("#6a4a30", "#1d1410", "short"), lines: ["Quiet on the walls today. Too quiet."], patrol: true },
      { id: "d137_student1", name: "Academy Student Mio", role: "villager137", at: [yd[0] - 6, yd[1]], ap: desert("#c9a36b", "#4a2a1a", "bun", "female"), lines: ["I'll beat my sparring partner today. Probably."], drill: true },
      { id: "d137_lantern", name: "Lantern Maker Fen", role: "villager137", at: [bz[0] - mid[0] * 14, bz[1] - mid[1] * 14], ap: desert("#d99a3a", "#2a1c14", "short"), lines: ["Each lantern holds a little sunset for the night."] },
      { id: "d137_patrol2", name: "Dune Patrol Asel", role: "villager137", at: [hq[0], hq[1]], ap: desert("#6a4a30", "#2a1c14", "ponytail", "female"), lines: ["The terraces are safe. I walk them twice a night."], patrol: true },
      { id: "d137_student2", name: "Academy Student Daru", role: "villager137", at: [yd[0] + 6, yd[1]], ap: desert("#c9a36b", "#1d1410", "spiky"), lines: ["Master Kehra says my stance is a sandcastle."], drill: true },
      { id: "d137_elder", name: "Terrace Elder Mabun", role: "villager137", at: [hq[0] + 6, hq[1] + 6], ap: desert("#eadbb8", "#d8d2c4", "short"), lines: ["From the Sunwatch Overlook you can see the storms long before they come."] },
      { id: "d137_porter", name: "Caravan Porter Juno", role: "villager137", at: [L.gates[1].x * 0.85, L.gates[1].z * 0.85], ap: desert("#8a5f3c", "#3a2618", "short"), lines: ["Three days from the Leaf with forty crates. My back remembers every dune."] }
    ];
    L.patrols = [
      [[uA[0] * 200, uA[1] * 200], [mid[0] * 150 + 20, mid[1] * 150], [uB[0] * 200, uB[1] * 200], [mid[0] * 90, mid[1] * 90]],
      [[hq[0], hq[1]], [hq[0] + 40, hq[1] - 30], [hq[0] - 10, hq[1] + 45], [hq[0] - 45, hq[1] - 10]]
    ];
    return L;
  }

  /* ---------------- builders: layout -> pure geometry ---------------- */
  function buildGeometry(L, tier, ground, rnd) {
    // ground(lx, lz) -> local terrain height
    var out = { clusters: [], props: new MB(), sway: new MB(true), glow: new MB(), cliffs: new MB(), mesas: new MB(), imp: new MB(), impMesa: new MB(), colliders: [], pads: [] };
    var cap = capsFor(tier);
    var addCol = function (x, z, hw, hd, rot) { out.colliders.push({ x: x, z: z, hw: hw, hd: hd, rot: rot || 0 }); };
    var addCirc = function (x, z, r) { out.colliders.push({ x: x, z: z, r: r }); };
    var drift = function (mb, x, z, len, rot) { var g = ground(x, z); mb.at(x, g - 0.1, z, rot); mb.box(0, 0, 0, len, 0.7, 2.2, 0xe2bf86, 0xe9c891, 0.35); };
    // Gates
    L.gates.forEach(function (g) {
      var mb = new MB(), H = g.big ? 22 : 13, half = g.big ? 10 : 7, y = ground(g.x, g.z);
      for (var s = -1; s <= 1; s += 2) {
        mb.at(g.x, y, g.z, g.rot);
        mb.box(s * half, 0, 0, 4.2, H * 0.55, 4.2, PAL.stone, PAL.tan, 0.86);
        mb.box(s * half, H * 0.55, 0, 3.6, 0.8, 3.6, PAL.orange);
        mb.box(s * half, H * 0.55 + 0.8, 0, 3.2, H * 0.4, 3.2, PAL.tan, PAL.stone, 0.7);
        mb.cyl(s * half, H * 0.95 + 0.8, 0, 1.2, 0, 2.4, 6, PAL.orange);
        var wx = g.x + Math.cos(g.rot) * s * half, wz = g.z - Math.sin(g.rot) * s * half;
        addCol(wx, wz, 2.2, 2.2, g.rot);
        drift(out.props, wx + 2.6, wz + 1.5, 5, g.rot + 0.3 * s);
        out.sway.at(g.x, y, g.z, g.rot); out.sway.cloth(s * half, H * 0.52, 2.2, 2.4, 6.5, s < 0 ? PAL.crimson : PAL.teal, 4);
      }
      mb.at(g.x, y, g.z, g.rot);
      mb.box(0, H * 0.78, 0, half * 2 + 4, 1.4, 3, PAL.brown, PAL.orange);
      if (g.big) {
        // The Sun-Disc: an open ring with spokes above the lintel, original to this village.
        mb.ringV(0, H * 0.78 + 5.2, 0, 4.6, 3.4, 0.9, 20, PAL.saffron);
        for (var k = 0; k < 8; k++) { var a = k / 8 * Math.PI * 2; mb.at(g.x, y, g.z, g.rot); mb.box(Math.cos(a) * 2.2, H * 0.78 + 5.2 + Math.sin(a) * 2.2 - 0.3, 0, 0.5, 0.6, 0.6, PAL.orange); }
        mb.at(g.x, y, g.z, g.rot); mb.box(0, H * 0.78 + 1.4, 0, 1.2, 0.8, 1.2, PAL.brown);
        out.glow.at(g.x, y, g.z, g.rot); out.glow.box(0, H * 0.78 + 4.9, 0, 0.9, 0.9, 0.9, PAL.lantern);
        var imp = out.imp; imp.at(g.x, y, g.z, g.rot); imp.box(-half, 0, 0, 4, H, 4, 0x9a6a44); imp.box(half, 0, 0, 4, H, 4, 0x9a6a44); imp.box(0, H * 0.78, 0, half * 2 + 4, 1.4, 3, 0x8a5a3a);
      }
      out.clusters.push({ name: g.name, x: g.x, z: g.z, mb: mb, r: half + 4, impostor: g.big });
    });
    // Bazaar
    (function () {
      var B = L.bazaar, mb = new MB(), y = ground(B.x, B.z);
      B.stalls.forEach(function (s) {
        mb.at(B.x, y, B.z, B.rot);
        mb.box(s.lx, 0, s.lz, 5, 1.1, 3.2, PAL.wood, PAL.brown);           // counter
        for (var px = -1; px <= 1; px += 2) mb.cyl(s.lx + px * 2.3, 0, s.lz - s.side * 1.4, 0.12, 0.12, 3.4, 5, PAL.wood);
        mb.box(s.lx, 3.4, s.lz, 5.6, 0.15, 3.8, s.col, s.col);            // awning
        out.props.at(B.x, y, B.z, B.rot); out.props.box(s.lx + 1.6, 1.1, s.lz, 0.9, 0.7, 0.9, PAL.tan); out.props.cyl(s.lx - 1.4, 1.1, s.lz, 0.35, 0.25, 0.7, 6, PAL.orange);
        var wx = B.x + Math.cos(B.rot) * s.lx + Math.sin(B.rot) * s.lz, wz = B.z - Math.sin(B.rot) * s.lx + Math.cos(B.rot) * s.lz;
        addCol(wx, wz, 2.5, 1.6, B.rot);
      });
      // lantern strings across the street
      for (var r = 0; r < 5; r++) {
        var lz = r * 9 - 18;
        for (var k = 0; k < 4; k++) { out.glow.at(B.x, y, B.z, B.rot); out.glow.box(-4.5 + k * 3, 4.3 - (k === 1 || k === 2 ? 0.5 : 0), lz + 4.5, 0.5, 0.7, 0.5, k & 1 ? PAL.lantern : PAL.lantern2); }
        out.sway.at(B.x, y, B.z, B.rot); out.sway.cloth(0, 5.2, lz + 4.5, 10, 0.6, [PAL.teal, PAL.crimson, PAL.saffron][r % 3], 1);
      }
      out.clusters.push({ name: "bazaar", x: B.x, z: B.z, mb: mb, r: 26 });
    })();
    // Homes and bridges (Terrace Quarter)
    (function () {
      var mb = new MB(), cx = 0, cz = 0;
      L.homes.forEach(function (h) {
        var y = ground(h.x, h.z), rot = h.swap ? Math.PI / 2 : 0; cx += h.x; cz += h.z;
        mb.at(h.x, y, h.z, rot);
        mb.box(0, 0, 0, h.w, h.h, h.d, [PAL.stone, PAL.tan, PAL.cream, PAL.orange][Math.floor(rnd() * 4)], PAL.tan, 0.97);
        mb.box(0, h.h, 0, h.w + 0.4, 0.5, h.d + 0.4, PAL.brown);           // parapet band
        if (h.roof === "dome") mb.dome(0, h.h + 0.5, 0, Math.min(h.w, h.d) * 0.38, 10, 4, PAL.orange, 0.8);
        else if (h.roof === "terrace") { mb.box(-h.w * 0.2, h.h + 0.5, -h.d * 0.15, h.w * 0.5, 2.6, h.d * 0.5, PAL.cream, PAL.tan); out.sway.at(h.x, y, h.z, rot); out.sway.cloth(h.w * 0.15, h.h + 2.8, h.d * 0.2, 2.4, 1.6, h.cloth, 2); }
        else { for (var k = 0; k < 2; k++) mb.cyl(h.w * 0.3 - k * h.w * 0.6, h.h + 0.5, h.d * 0.3, 0.2, 0.2, 1.6, 4, PAL.wood); out.sway.at(h.x, y, h.z, rot); out.sway.cloth(0, h.h + 2.1, h.d * 0.3, h.w * 0.6, 1.3, h.cloth, 2); }
        // dark window slits and a door
        for (var wv = 0; wv < 2; wv++) mb.box(-h.w * 0.25 + wv * h.w * 0.5, h.h * 0.55, h.d / 2 + 0.02, 0.9, 1.2, 0.08, PAL.dark);
        mb.box(0, 0, h.d / 2 + 0.02, 1.4, 2.3, 0.1, PAL.wood);
        if (h.balc) { mb.box(0, h.h * 0.5, -h.d / 2 - 0.8, h.w * 0.6, 0.25, 1.6, PAL.wood); mb.box(0, h.h * 0.5 + 0.25, -h.d / 2 - 1.55, h.w * 0.6, 0.8, 0.12, PAL.wood); }
        out.glow.at(h.x, y, h.z, rot); out.glow.box(h.w * 0.32, 2.4, h.d / 2 + 0.4, 0.45, 0.6, 0.45, PAL.lantern);
        addCol(h.x, h.z, (h.swap ? h.d : h.w) / 2, (h.swap ? h.w : h.d) / 2, 0);
        drift(out.props, h.x + h.w * 0.4, h.z - h.d * 0.55, h.w * 0.6, 0.2);
      });
      L.bridges.forEach(function (b) {
        var ya = ground(b.a.x, b.a.z) + b.y, yb = ground(b.b.x, b.b.z) + b.y, dx = b.b.x - b.a.x, dz = b.b.z - b.a.z, len = Math.hypot(dx, dz), rot = Math.atan2(dx, dz);
        mb.at((b.a.x + b.b.x) / 2, (ya + yb) / 2, (b.a.z + b.b.z) / 2, rot);
        mb.box(0, 0, 0, 1.8, 0.3, len, PAL.wood, PAL.brown);
        for (var s = -1; s <= 1; s += 2) mb.box(s * 0.9, 0.3, 0, 0.12, 0.9, len, PAL.wood);
      });
      var n = Math.max(1, L.homes.length);
      out.clusters.push({ name: "terraces", x: cx / n, z: cz / n, mb: mb, r: 70 });
    })();
    // Windcatcher Spires
    L.spires.forEach(function (s) {
      var mb = new MB(), y = ground(s.x, s.z);
      mb.at(s.x, y, s.z, 0.3);
      mb.box(0, 0, 0, s.w + 2, 4, s.w + 2, PAL.brown, PAL.orange);
      mb.box(0, 4, 0, s.w, s.h - 9, s.w, PAL.stone, PAL.tan, 0.82);
      for (var b = 1; b < 4; b++) mb.box(0, 4 + (s.h - 9) * b / 4, 0, s.w * (1 - b * 0.045) + 0.3, 0.5, s.w * (1 - b * 0.045) + 0.3, PAL.orange);
      var top = 4 + s.h - 9, tw = s.w * 0.82;
      mb.box(0, top, 0, tw, 3.2, tw, PAL.cream, PAL.tan);
      for (var f = 0; f < 4; f++) { mb.at(s.x, y, s.z, 0.3 + f * Math.PI / 2); mb.box(0, top + 0.8, tw / 2 + 0.03, tw * 0.6, 1.6, 0.1, PAL.dark); }   // windcatcher vents
      mb.at(s.x, y, s.z, 0.3); mb.box(0, top + 3.2, 0, tw + 0.6, 0.5, tw + 0.6, PAL.brown); mb.dome(0, top + 3.7, 0, tw * 0.45, 8, 3, PAL.orange, 1.2);
      mb.cyl(0, top + 3.7 + tw * 0.5, 0, 0.12, 0.12, 4, 4, PAL.wood);
      out.sway.at(s.x, y, s.z, 0.3); out.sway.wt = 0; out.sway.cloth(0.9, top + 3.7 + tw * 0.5 + 3.8, 0, 1.8, 1.0, s.flag, 1);
      out.glow.at(s.x, y, s.z, 0.3); out.glow.box(0, top + 1.0, tw / 2 + 0.2, 0.6, 0.7, 0.3, PAL.lantern);
      out.imp.at(s.x, y, s.z, 0.3); out.imp.box(0, 0, 0, s.w, top + 3.2, s.w, 0x9a6a44, 0xb07a4c, 0.85); out.imp.box(0, top + 3.2, 0, tw * 0.7, 2.4, tw * 0.7, 0xb07a4c, null, 0.5);
      addCol(s.x, s.z, s.w / 2 + 1, s.w / 2 + 1, 0.3);
      drift(out.props, s.x + s.w * 0.8, s.z, s.w, 1.2);
      out.clusters.push({ name: "spire", x: s.x, z: s.z, mb: mb, r: 10, impostor: true });
    });
    // Dune Ring Yard
    (function () {
      var Y = L.yard, mb = new MB(), y = ground(Y.x, Y.z);
      mb.at(Y.x, y, Y.z, 0); mb.cyl(0, -0.15, 0, Y.r, Y.r, 0.3, 24, 0xd6a974, 0xdcb27e);
      for (var i = 0; i < 12; i++) { var a = i / 12 * Math.PI * 2; mb.cyl(Math.cos(a) * (Y.r + 0.6), 0, Math.sin(a) * (Y.r + 0.6), 0.18, 0.18, 1.2, 5, PAL.wood); }
      for (var p = 0; p < 4; p++) { var px = Y.x + 22 + (p % 2) * 4, pz = Y.z - 6 + Math.floor(p / 2) * 8; mb.at(px, ground(px, pz), pz, p); mb.cyl(0, 0, 0, 0.35, 0.3, 2.2, 6, PAL.brown); mb.box(0, 1.3, 0.36, 0.9, 0.9, 0.12, PAL.cream); addCirc(px, pz, 0.5); }
      out.clusters.push({ name: "yard", x: Y.x, z: Y.z, mb: mb, r: 26 });
    })();
    // Bounty Wall
    (function () {
      var B = L.bounty, mb = new MB(), y = ground(B.x, B.z);
      mb.at(B.x, y, B.z, B.rot);
      mb.box(0, 0, 0, 7, 3.6, 0.8, PAL.stone, PAL.tan); mb.box(0, 3.6, 0, 7.6, 0.4, 1.2, PAL.brown);
      for (var i = 0; i < 6; i++) mb.box(-2.4 + (i % 3) * 2.4, 1.2 + Math.floor(i / 3) * 1.2, 0.42, 1.1, 0.9, 0.04, i === 4 ? 0xf3e3c0 : PAL.cream);
      out.glow.at(B.x, y, B.z, B.rot); out.glow.box(3.2, 3.0, 0.7, 0.5, 0.7, 0.5, PAL.lantern2);
      addCol(B.x, B.z, 3.5, 0.5, B.rot);
      out.clusters.push({ name: "bounty", x: B.x, z: B.z, mb: mb, r: 8 });
    })();
    // Sunwatch Overlook: walkable platform with stair pads.
    (function () {
      var O = L.overlook, mb = new MB(), y = ground(O.x, O.z), top = y + O.top;
      mb.at(O.x, y - 1, O.z, O.rot);
      mb.cyl(0, 0, 0, O.r + 1.5, O.r, O.top + 1, 14, PAL.strata[1], PAL.tan);
      for (var i = 0; i < 12; i++) { var a = i / 12 * Math.PI * 2; if (Math.abs(Math.sin(a / 2)) < 0.2) continue; mb.box(Math.cos(a) * (O.r - 0.4), O.top + 1, Math.sin(a) * (O.r - 0.4), 0.6, 1.0, 3.6, PAL.stone); }
      out.pads.push({ x: O.x, z: O.z, r: O.r, top: top });
      // steps lead up from the village side
      for (var s = 1; s <= 6; s++) {
        var d = O.r + s * 2.6, sx = O.x + Math.sin(O.rot) * -d, sz = O.z + Math.cos(O.rot) * -d, st = top - s * (O.top / 7);
        mb.at(sx, st - 1.5 - ground(sx, sz) + ground(sx, sz), sz, O.rot); mb.box(0, 0, 0, 4.4, 1.5 + (st - ground(sx, sz)) * 0 + 0.0, 2.8, PAL.tan, PAL.stone);
        mb.at(sx, ground(sx, sz) - 0.5, sz, O.rot); mb.box(0, 0, 0, 4.2, st - ground(sx, sz) + 0.5, 2.6, PAL.strata[2], PAL.stone);
        out.pads.push({ x: sx, z: sz, r: 1.6, top: st });
      }
      out.glow.at(O.x, top, O.z, 0); out.glow.box(0, 0, 0, 0.7, 1.0, 0.7, PAL.lantern);
      out.clusters.push({ name: "overlook", x: O.x, z: O.z, mb: mb, r: 32 });
    })();
    // Canyon walls (layered strata) with colliders
    L.cliffs.forEach(function (c) {
      var y = ground(c.x, c.z) - 2, mb = out.cliffs;
      mb.at(c.x, y, c.z, c.rot);
      var h0 = c.h * 0.45, h1 = c.h * 0.35, h2 = c.h * 0.2;
      mb.box(0, 0, 0, c.w, h0, c.d, PAL.strata[0], PAL.strata[2], 0.92);
      mb.box(0.8, h0, -0.4, c.w * 0.9, h1, c.d * 0.88, PAL.strata[1], PAL.strata[4], 0.92);
      mb.box(-1, h0 + h1, 0.3, c.w * 0.78, h2, c.d * 0.75, PAL.strata[3], PAL.strata[2], 0.85);
      addCol(c.x, c.z, c.w / 2, c.d / 2, c.rot);
      drift(out.props, c.x + Math.sin(c.rot) * -c.d * 0.7, c.z + Math.cos(c.rot) * -c.d * 0.7, c.w * 0.7, c.rot);
    });
    // Mesas (far ring) + their impostor version
    L.mesas.forEach(function (m) {
      var y = ground(m.x, m.z) - 3;
      out.mesas.at(m.x, y, m.z, m.r);
      out.mesas.cyl(0, 0, 0, m.r * 1.25, m.r * 1.05, m.h * 0.35, 9, PAL.strata[0]);
      out.mesas.cyl(0, m.h * 0.35, 0, m.r * 1.05, m.r * 0.95, m.h * 0.4, 9, PAL.strata[2]);
      out.mesas.cyl(0, m.h * 0.75, 0, m.r * 0.95, m.r * 0.88, m.h * 0.25, 9, PAL.strata[3], PAL.strata[4]);
      out.impMesa.at(m.x, y, m.z, m.r); out.impMesa.cyl(0, 0, 0, m.r * 1.2, m.r * 0.9, m.h, 6, 0xa06a46, 0xb07a4c);
      addCirc(m.x, m.z, m.r * 1.1);
    });
    // Rocks, plants and palms scattered on free ground inside the village and by the dunes.
    var put = L._free || function () { return true; };
    for (var r = 0; r < cap.rocks; r++) {
      var a = rnd() * Math.PI * 2, R = 60 + rnd() * 380, x = Math.cos(a) * R, z = Math.sin(a) * R, s = 0.5 + rnd() * (R > 290 ? 2.6 : 1.2);
      if (!put(x, z, s)) continue;
      out.props.at(x, ground(x, z), z, rnd() * 6); out.props.rock(0, 0, 0, s, PAL.strata[Math.floor(rnd() * 5)], rnd);
      if (s > 1.4) addCirc(x, z, s * 0.8);
    }
    for (var p = 0; p < cap.plants; p++) {
      var pa = rnd() * Math.PI * 2, pr = 50 + rnd() * 230, plx = Math.cos(pa) * pr, plz = Math.sin(pa) * pr, g = ground(plx, plz);
      if (!put(plx, plz, 1)) continue;
      if (p % 5 === 0) { // palm
        var ph = 5 + rnd() * 3; out.props.at(plx, g, plz, rnd() * 6); out.props.cyl(0, 0, 0, 0.3, 0.2, ph, 5, PAL.brown);
        for (var f = 0; f < 6; f++) { var fa = f / 6 * Math.PI * 2; out.sway.at(plx, g, plz, fa); out.sway.wt = 0;
          out.sway.tri(out.sway.P(0, ph, 0), out.sway.P(-0.5, ph + 0.3, 1.6), out.sway.P(0, ph - 1.2, 3.4), rgb(PAL.palm), 0, 0.6, 1);
          out.sway.tri(out.sway.P(0, ph, 0), out.sway.P(0, ph - 1.2, 3.4), out.sway.P(0.5, ph + 0.3, 1.6), rgb(PAL.palm, 0.85), 0, 1, 0.6); }
        addCirc(plx, plz, 0.4);
      } else { // shrub: crossed fronds that bend in the wind
        for (var q = 0; q < 3; q++) { var qa = q / 3 * Math.PI; out.sway.at(plx, g, plz, qa); out.sway.wt = 0;
          out.sway.tri(out.sway.P(-0.6, 0, 0), out.sway.P(0.6, 0, 0), out.sway.P(0, 0.9 + rnd() * 0.5, 0), rgb(PAL.plant, 0.8 + rnd() * 0.3), 0, 0, 0.8);
          out.sway.tri(out.sway.P(-0.6, 0, 0), out.sway.P(0, 0.9, 0), out.sway.P(0.6, 0, 0), rgb(PAL.plant, 0.7), 0, 0.8, 0); }
      }
    }
    return out;
  }

  /* ---------------- three.js glue (works with the game's classes or real three) ---------------- */
  function classes(T) {
    var BG = T.BufferGeometry || (T.BoxGeometry && Object.getPrototypeOf(T.BoxGeometry));
    var BA = T.Float32BufferAttribute || T.BufferAttribute;
    if (!BA && T.BoxGeometry) { var tmp = new T.BoxGeometry(1, 1, 1); BA = tmp.attributes.position.constructor; tmp.dispose && tmp.dispose(); }
    return { BG: BG, BA: BA };
  }
  function toGeo(T, K, mb, withNormals) {
    if (!mb || !mb.p.length) return null;
    var g = new K.BG(), pos = new Float32Array(mb.p);
    g.setAttribute("position", new K.BA(pos, 3));
    g.setAttribute("color", new K.BA(new Float32Array(mb.c), 3));
    if (withNormals !== false) { if (g.computeVertexNormals) g.computeVertexNormals(); }
    if (g.computeBoundingSphere) g.computeBoundingSphere();
    return g;
  }

  /* ---------------- Region: owns every object of the revamp ---------------- */
  function Region(env) {
    this.env = env; this.T = env.T; this.K = classes(env.T); this.tier = clamp(env.tier | 0, 0, 3); this.cap = capsFor(this.tier);
    this.c = env.center; this.full = null; this.sil = null; this.res = []; this.silRes = []; this.time = 0; this.frame = 0;
    this.wind = { a: 0.6, s: 1, gust: 0 }; this.stats = { tris: 0, draws: 0, particles: 0, npcs: 0, colliders: 0, pads: 0, haze: 0 };
  }
  Region.prototype.track = function (o, list) { (list || this.res).push(o); return o; };
  Region.prototype.mat = function (kind, list) {
    var T = this.T, e = this.env, m;
    if (kind === "toon") {
      var base = e.toonBase && e.toonBase();
      if (base && base.clone) { m = base.clone(); m.color && m.color.setHex && m.color.setHex(0xffffff); }
      else m = new (T.MeshToonMaterial || T.MeshLambertMaterial || T.MeshBasicMaterial)({ color: 0xffffff });
      m.vertexColors = true;
    } else if (kind === "glow") m = new T.MeshBasicMaterial({ vertexColors: true });
    else if (kind === "imp") { m = new T.MeshBasicMaterial({ vertexColors: true }); }
    m.needsUpdate = true;
    return this.track(m, list);
  };
  Region.prototype.mesh = function (mb, mat, parent, list, opts) {
    var g = toGeo(this.T, this.K, mb); if (!g) return null;
    this.track(g, list);
    var me = new this.T.Mesh(g, mat); me.matrixAutoUpdate = true;
    if (opts && opts.shadow && this.cap.shadows) me.castShadow = true;
    parent.add(me);
    this.stats.tris += mb.tris(); this.stats.draws++;
    return me;
  };
  Region.prototype.localGround = function () { var e = this.env, c = this.c; return function (lx, lz) { return e.ground(c[0] + lx, c[1] + lz); }; };
  Region.prototype.layout = function () {
    if (this.L) return this.L;
    var e = this.env, c = this.c, self = this;
    var roadsLocal = (e.roads || []).map(function (p) { return p.map(function (q) { return [q[0] - c[0], q[1] - c[1]]; }); })
      .filter(function (p) { return roadDist(0, 0, [p]) < 1400; });
    var free = function (x, z, r) { return e.free ? e.free(c[0] + x, c[1] + z, r) : true; };
    this.roadsLocal = roadsLocal;
    this.L = planLayout({ roadsLocal: roadsLocal, free: free, farR: clamp((e.viewFar || 1000) * 0.85, 640, 880) });
    // props avoid buildings, roads and the original village core
    var L = this.L;
    L._free = function (x, z, r) {
      if (Math.abs(x) < 50 && Math.abs(z) < 50) return false;
      if (roadDist(x, z, roadsLocal) < r + 5) return false;
      var cl = [L.bazaar].concat(L.homes, L.spires, [L.yard, L.bounty, L.overlook], L.gates);
      for (var i = 0; i < cl.length; i++) if (cl[i] && Math.hypot(x - cl[i].x, z - cl[i].z) < (cl[i].r || 12) + r + 4) return false;
      for (var k = 0; k < (self.dunes || []).length; k++) { /* fine: rocks may sit on dunes */ }
      return free(x, z, r);
    };
    return L;
  };
  Region.prototype.loadSil = function () {
    if (this.sil) return;
    var T = this.T, e = this.env, L = this.layout(), rnd = rng(9), g = this.localGround();
    this.sil = new T.Group(); this.sil.name = "desert137_sil"; this.sil.position.set(this.c[0], 0, this.c[1]);
    var geo = buildGeometry(L, 0, g, rnd), mat = this.mat("imp", this.silRes);
    this.impMesh = this.mesh(geo.imp, mat, this.sil, this.silRes);
    this.impMesaMesh = this.mesh(geo.impMesa, mat, this.sil, this.silRes);
    e.scene.add(this.sil);
  };
  Region.prototype.unloadSil = function () {
    if (!this.sil) return;
    if (this.sil.parent) this.sil.parent.remove(this.sil);
    this.silRes.forEach(function (r) { try { r.dispose(); } catch (x) {} });
    this.silRes = []; this.sil = null; this.impMesh = this.impMesaMesh = null;
  };
  Region.prototype.load = function () {
    if (this.full) return;
    var T = this.T, e = this.env, c = this.c, self = this, L = this.layout(), g = this.localGround(), rnd = rng(1371);
    var t0 = (typeof performance !== "undefined" ? performance.now() : Date.now());
    this.stats.tris = 0; this.stats.draws = 0;
    this.full = new T.Group(); this.full.name = "desert137"; this.full.position.set(c[0], 0, c[1]);
    var geo = buildGeometry(L, this.tier, g, rnd), toon = this.mat("toon"), glow = this.mat("glow");
    this.glowMat = glow;
    // Walkable dunes (atmosphere-only mode skips everything walkable)
    var walk = e.mode !== "classic";
    var dmb = new MB();
    if (walk) {
      var excl = [{ x: c[0] + L.overlook.x, z: c[1] + L.overlook.z, r: 40 }];
      L.gates.forEach(function (gt) { excl.push({ x: c[0] + gt.x, z: c[1] + gt.z, r: 35 }); });
      L.cliffs.forEach(function (cl) { excl.push({ x: c[0] + cl.x, z: c[1] + cl.z, r: 20 }); });
      this.dunes = planDunes(c, this.tier, e.roads || [], excl, e.ground, 137);
      this.dunes.forEach(function (m) { duneMesh(dmb, m, self.cap.duneSeg, c[0], c[1]); });
    } else this.dunes = [];
    this.duneMesh = this.mesh(dmb, toon, this.full);
    this.clusters = geo.clusters.map(function (cl) {
      var m = self.mesh(cl.mb, toon, self.full, null, { shadow: true });
      return { name: cl.name, x: cl.x, z: cl.z, mesh: m, impostor: !!cl.impostor };
    });
    this.cliffMesh = this.mesh(geo.cliffs, toon, this.full, null, { shadow: true });
    this.mesaMesh = this.mesh(geo.mesas, toon, this.full);
    this.propMesh = this.mesh(geo.props, toon, this.full);
    this.glowMesh = this.mesh(geo.glow, glow, this.full);
    // Sway mesh: banners, cloth, palms and shrubs (CPU vertex sway, tiny vertex count)
    this.swayMB = geo.sway; this.swayMesh = this.mesh(geo.sway, this.mat("toon"), this.full);
    if (this.swayMesh) {
      var pa = this.swayMesh.geometry.attributes.position; this.swayBase = new Float32Array(pa.array); this.swayIdx = [];
      for (var i = 0; i < geo.sway.w.length; i++) if (geo.sway.w[i] > 0) this.swayIdx.push(i);
      this.swayMesh.material.side = T.DoubleSide;
    }
    // Colliders and walkable pads through the game's own terrain helpers; remembered so unload removes exactly them.
    this.addedCol = []; this.addedPads = [];
    if (walk) {
      var cols = e.colliders, n0 = cols ? cols.length : 0;
      geo.colliders.forEach(function (k) {
        if (k.hw != null && e.addBoxCollider) e.addBoxCollider(c[0] + k.x, c[1] + k.z, k.hw, k.hd, k.rot); else if (e.addCollider) e.addCollider(c[0] + k.x, c[1] + k.z, k.r || Math.max(k.hw, k.hd));
      });
      if (cols) this.addedCol = cols.slice(n0);
      var pads = e.pads, p0 = pads ? pads.length : 0;
      geo.pads.forEach(function (p) { if (e.addPad) e.addPad(c[0] + p.x, c[1] + p.z, p.r, p.top); });
      this.dunes.forEach(function (m) { if (e.addMound) e.addMound(m.x, m.z, m.cy, m.rx, m.ry, m.rz, m.rot); });
      if (pads) this.addedPads = pads.slice(p0);
    }
    this.stats.colliders = this.addedCol.length; this.stats.pads = this.addedPads.length;
    this.buildParticles(); this.buildHaze(); this.buildSigns(); this.spawnNpcs();
    e.scene.add(this.full);
    this.lodT = 0; this.applyLod(e.camPos ? e.camPos() : null, true);
    this.stats.buildMs = Math.round(((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0) * 10) / 10;
  };
  Region.prototype.buildParticles = function () {
    var T = this.T, n = this.cap.sand, pos = new Float32Array(n * 3), rnd = rng(77);
    this.pBox = { hx: 38, hy: 9, hz: 38 };
    for (var i = 0; i < n; i++) { pos[i * 3] = (rnd() * 2 - 1) * 38; pos[i * 3 + 1] = rnd() * 9; pos[i * 3 + 2] = (rnd() * 2 - 1) * 38; }
    var g = this.track(new this.K.BG()); g.setAttribute("position", new this.K.BA(pos, 3));
    var opt = { color: 0xe6c28c, size: this.tier >= 2 ? 0.22 : 0.3, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false };
    var map = this.env.dotTexture && this.env.dotTexture(); if (map) opt.map = this.track(map);
    var m = this.track(new T.PointsMaterial(opt));
    this.points = new T.Points(g, m); this.points.frustumCulled = false; this.points.name = "desert137_sand";
    this.pSpeed = new Float32Array(n); for (var k = 0; k < n; k++) this.pSpeed[k] = 0.6 + rnd() * 0.8;
    this.pOrigin = [0, 0, 0];
    this.full.add(this.points); this.stats.particles = n; this.stats.draws++;
  };
  Region.prototype.buildHaze = function () {
    var T = this.T, n = this.cap.haze, tex = this.env.hazeTexture ? this.env.hazeTexture() : null;
    if (tex) this.track(tex);
    var geo = this.track(new T.PlaneGeometry(1, 1));
    var mat = this.track(new T.MeshBasicMaterial({ color: 0xe8b27a, transparent: true, opacity: 0.32, depthWrite: false, fog: false, side: T.DoubleSide, map: tex || null }));
    this.hazeMat = mat; this.haze = [];
    var g = this.localGround();
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2 + 0.2, R = 700 + (i % 3) * 60, x = Math.cos(a) * R, z = Math.sin(a) * R, me = new T.Mesh(geo, mat);
      var w = 320 + (i % 2) * 140, h = 70 + (i % 3) * 25;
      me.position.set(x, g(x * 0.5, z * 0.5) + h * 0.42, z); me.scale.set(w, h, 1); me.rotation.y = Math.atan2(-x, -z) + Math.PI;
      me.renderOrder = -1; this.full.add(me); this.haze.push(me);
    }
    this.stats.haze = n; this.stats.draws += n;
  };
  Region.prototype.buildSigns = function () {
    var e = this.env, g = this.localGround(), self = this; this.signs = [];
    if (!e.textSprite) return;
    this.L.signs.forEach(function (s) {
      try {
        var sp = e.textSprite(s.t, { color: "#ffe9c2", size: s.big ? 44 : 34, bg: "rgba(74,42,20,0.78)" });
        if (!sp) return;
        sp.position.set(s.x, g(s.x, s.z) + s.y, s.z); if (s.big && sp.scale) sp.scale.multiplyScalar(1.8);
        self.full.add(sp); self.signs.push(sp);
        if (sp.material) { self.track(sp.material); if (sp.material.map) self.track(sp.material.map); }
      } catch (x) {}
    });
  };
  Region.prototype.spawnNpcs = function () {
    var e = this.env, c = this.c, self = this; this.npcs = []; this.patrolState = [];
    if (!e.NPC || !e.game || e.mode === "classic") { this.stats.npcs = 0; return; }
    var defs = this.L.npcs.slice(0, this.cap.npc), pIdx = 0;
    defs.forEach(function (d) {
      try {
        var def = { id: d.id, name: d.name, role: d.role, at: [c[0] + d.at[0], c[1] + d.at[1]], ap: d.ap, lines: d.lines.slice(), tagText: d.name, tagColor: "#f3e3c0" };
        var npc = new e.NPC(e.game, def, e.hiOutline);
        if (d.role === "villager137" && d.id === "d137_trainer") npc.vxExtra = function () { return e.trainerExtra ? e.trainerExtra() : undefined; };
        if (e.game.npcs) e.game.npcs.push(npc);
        self.npcs.push(npc);
        if (d.patrol && self.L.patrols[pIdx]) { self.patrolState.push({ npc: npc, route: self.L.patrols[pIdx++], i: 0 }); }
        if (d.drill) self.patrolState.push({ npc: npc, route: [d.at, [d.at[0] * 0.98 + (self.L.yard.x - d.at[0]) * 0.5, d.at[1] + (self.L.yard.z - d.at[1]) * 0.5]], i: 0, drill: true });
      } catch (x) { if (e.warn) e.warn("desert137 npc", d.id, x); }
    });
    this.stats.npcs = this.npcs.length;
  };
  Region.prototype.removeNpcs = function () {
    var e = this.env, list = (e.game && e.game.npcs) || [];
    (this.npcs || []).forEach(function (n) {
      var i = list.indexOf(n); if (i >= 0) list.splice(i, 1);
      try { if (n.remove) n.remove(); else if (n.model && n.model.root && n.model.root.parent) n.model.root.parent.remove(n.model.root); } catch (x) {}
      try { if (n.model && n.model.root && e.disposeTree) e.disposeTree(n.model.root); } catch (x) {}
    });
    this.npcs = []; this.patrolState = [];
  };
  Region.prototype.unload = function () {
    if (!this.full) return;
    var e = this.env, cols = e.colliders, pads = e.pads;
    this.removeNpcs();
    (this.addedCol || []).forEach(function (o) { var i = cols ? cols.indexOf(o) : -1; if (i >= 0) cols.splice(i, 1); });
    (this.addedPads || []).forEach(function (o) { if (e.removePad) e.removePad(o); else if (pads) { var i = pads.indexOf(o); if (i >= 0) pads.splice(i, 1); } });
    this.addedCol = []; this.addedPads = [];
    if (this.full.parent) this.full.parent.remove(this.full);
    this.res.forEach(function (r) { try { r.dispose(); } catch (x) {} });
    this.res = []; this.full = null; this.points = null; this.haze = []; this.signs = []; this.clusters = []; this.swayMesh = null; this.swayBase = null; this.dunes = [];
    this.stats.tris = 0; this.stats.draws = 0; this.stats.particles = 0; this.stats.npcs = 0; this.stats.colliders = 0; this.stats.pads = 0; this.stats.haze = 0;
  };
  Region.prototype.disposeAll = function () { this.unload(); this.unloadSil(); };
  Region.prototype.applyLod = function (cam, force) {
    if (!cam) return;
    var c = this.c, lx = cam.x - c[0], lz = cam.z - c[1], dc = Math.hypot(lx, lz);
    var loaded = !!this.full;
    (this.clusters || []).forEach(function (k) { if (k.mesh) k.mesh.visible = lodLevel(Math.hypot(lx - k.x, lz - k.z)) < 2; });
    if (this.propMesh) this.propMesh.visible = dc < SITE.r + LOD.props;
    if (this.glowMesh) this.glowMesh.visible = dc < SITE.r + LOD.detail;
    if (this.swayMesh) this.swayMesh.visible = dc < SITE.r + LOD.props;
    if (this.impMesh) this.impMesh.visible = !loaded || dc > SITE.r + LOD.detail - 120;   // spires/gate stand-ins while far
    if (this.impMesaMesh) this.impMesaMesh.visible = !loaded;
    if (this.points) this.points.visible = dc < SITE.r + 140;
  };
  Region.prototype.update = function (dt, cam, night) {
    if (!this.full) return;
    dt = clamp(dt || 0, 0, 0.1); this.time += dt; this.frame++;
    var w = this.wind; w.a += dt * 0.02;
    // gusts: occasional stronger wind, shared with the audio
    if (w.gust > 0) w.gust = Math.max(0, w.gust - dt * 0.35); else if (Math.random() < dt * 0.08) w.gust = 1;
    var str = 1 + 1.6 * w.gust, wx = Math.cos(w.a) * str, wz = Math.sin(w.a) * str;
    if ((this.lodT -= dt) <= 0) { this.lodT = 0.25; this.applyLod(cam); }
    // sand particles drift with the wind inside a box that follows the camera
    if (this.points && this.points.visible && cam) {
      var a = this.points.geometry.attributes.position, p = a.array, n = p.length / 3, B = this.pBox, ox = cam.x - this.c[0], oz = cam.z - this.c[1], oy = cam.y - 2;
      for (var i = 0; i < n; i++) {
        var s = this.pSpeed[i], j = i * 3;
        p[j] += wx * 6 * s * dt; p[j + 2] += wz * 6 * s * dt; p[j + 1] += Math.sin(this.time * 2 + i) * 0.3 * dt;
        var rx = p[j] - ox, rz = p[j + 2] - oz;
        if (rx > B.hx) p[j] -= 2 * B.hx; else if (rx < -B.hx) p[j] += 2 * B.hx;
        if (rz > B.hz) p[j + 2] -= 2 * B.hz; else if (rz < -B.hz) p[j + 2] += 2 * B.hz;
        var ry = p[j + 1] - oy; if (ry > B.hy || ry < -1) p[j + 1] = oy + (i % 9);
      }
      a.needsUpdate = true;
      this.points.material.opacity = 0.35 + 0.3 * w.gust;
    }
    // banners, cloth and plants sway
    if (this.swayMesh && this.swayMesh.visible && this.frame % this.cap.swayEvery === 0) {
      var sa = this.swayMesh.geometry.attributes.position, sp = sa.array, base = this.swayBase, idx = this.swayIdx, t = this.time;
      for (var q = 0; q < idx.length; q++) {
        var v = idx[q], k = v * 3, wt = this.swayMB.w[v], ph = base[k] * 0.21 + base[k + 2] * 0.17;
        var amp = wt * (0.35 + 0.45 * w.gust) * (0.6 + 0.4 * Math.sin(t * 3.1 + ph));
        sp[k] = base[k] + wx * amp; sp[k + 2] = base[k + 2] + wz * amp; sp[k + 1] = base[k + 1] - wt * amp * 0.15;
      }
      sa.needsUpdate = true;
    }
    // haze breathes; lanterns flicker and glow brighter at night
    if (this.hazeMat) this.hazeMat.opacity = 0.22 + 0.1 * Math.sin(this.time * 0.13) + 0.12 * w.gust;
    if (this.glowMat && this.glowMat.color) { var fl = (0.72 + 0.28 * clamp(night || 0, 0, 1)) * (0.94 + 0.06 * Math.sin(this.time * 17.3) * Math.sin(this.time * 7.1)); this.glowMat.color.setRGB(fl, fl, fl); }
    // patrols and sparring students walk between points by moving their home target
    for (var r = 0; r < (this.patrolState || []).length; r++) {
      var ps = this.patrolState[r], npc = ps.npc; if (!npc || !npc.pos || !npc.home) continue;
      var tgt = ps.route[ps.i], tx = this.c[0] + tgt[0], tz = this.c[1] + tgt[1];
      if (Math.hypot(npc.pos.x - tx, npc.pos.z - tz) < (ps.drill ? 1.2 : 2.5)) { ps.i = (ps.i + 1) % ps.route.length; tgt = ps.route[ps.i]; tx = this.c[0] + tgt[0]; tz = this.c[1] + tgt[1]; }
      if (npc.home.x !== tx || npc.home.z !== tz) { npc.home.x = tx; npc.home.z = tz; if (npc.target && npc.target.copy) npc.target.copy(npc.home); }
    }
  };

  /* ---------------- WebAudio wind (synthesised, no assets) ---------------- */
  function Wind(W) { this.W = W; this.ac = null; this.level = 0; }
  Wind.prototype.start = function () {
    if (this.ac) return true;
    var AC = this.W.AudioContext || this.W.webkitAudioContext; if (!AC) return false;
    try {
      var ac = new AC(), len = ac.sampleRate * 3, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0), last = 0;
      for (var i = 0; i < len; i++) { var white = Math.random() * 2 - 1; last = (last + 0.02 * white) / 1.02; d[i] = last * 3.2; }   // brown-ish noise
      var src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
      var bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 420; bp.Q.value = 0.6;
      var lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1500;
      var g = ac.createGain(); g.gain.value = 0;
      var lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 140; lfo.connect(lg); lg.connect(bp.frequency);
      // sand hiss layer
      var src2 = ac.createBufferSource(); src2.buffer = buf; src2.loop = true; src2.playbackRate.value = 2.7;
      var hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 2600; var g2 = ac.createGain(); g2.gain.value = 0;
      src.connect(bp); bp.connect(lp); lp.connect(g); g.connect(ac.destination);
      src2.connect(hp); hp.connect(g2); g2.connect(ac.destination);
      src.start(); src2.start(); lfo.start();
      this.ac = ac; this.nodes = { src: src, src2: src2, lfo: lfo, g: g, g2: g2, bp: bp };
      return true;
    } catch (e) { this.ac = null; return false; }
  };
  Wind.prototype.set = function (level, gust) {
    if (!this.ac) return;
    var t = this.ac.currentTime, n = this.nodes, v = clamp(level, 0, 1);
    try {
      n.g.gain.setTargetAtTime(v * (0.22 + 0.3 * gust), t, 0.6);
      n.g2.gain.setTargetAtTime(v * 0.035 * (0.4 + gust), t, 0.4);
      n.bp.Q.setTargetAtTime(0.6 + 0.6 * gust, t, 0.8);
      if (this.ac.state === "suspended" && v > 0 && !(this.W.document && this.W.document.hidden)) this.ac.resume();
    } catch (e) {}
  };
  Wind.prototype.stop = function () {
    if (!this.ac) return;
    try { this.nodes.src.stop(); this.nodes.src2.stop(); this.nodes.lfo.stop(); } catch (e) {}
    try { this.ac.close(); } catch (e) {}
    this.ac = null; this.nodes = null;
  };

  var Core = {
    VERSION: VERSION, NAME: NAME, NAME_OPTIONS: NAME_OPTIONS, SITE: SITE, CAPS: CAPS, LOD: LOD, RANGE: RANGE, PAL: PAL,
    clamp: clamp, sstep: sstep, rng: rng, roadDist: roadDist, tierOf: tierOf, capsFor: capsFor, lodLevel: lodLevel, gradeTargets: gradeTargets,
    MB: MB, moundTop: moundTop, makeMound: makeMound, planDunes: planDunes, planLayout: planLayout, buildGeometry: buildGeometry, Region: Region, Wind: Wind
  };
  G.__slDesert137Core = Core;

  /* ================= in-game runtime ================= */
  if (typeof window === "undefined" || !window.document || window.__slDesert137NoAuto) return;
  var W = window;
  if (W.__slDesert137) return;
  var R = W.__slDesert137 = { core: Core, region: null, wind: new Wind(W), weight: 0, on: true, err: null };
  var gestured = false;
  ["pointerdown", "keydown", "touchstart"].forEach(function (ev) { W.addEventListener(ev, function () { gestured = true; }, { capture: true, passive: true }); });
  W.document.addEventListener("visibilitychange", function () { try { if (R.wind.ac) W.document.hidden ? R.wind.ac.suspend() : R.wind.ac.resume(); } catch (e) {} });
  function vx() { try { return W.__slVxCtx137 ? W.__slVxCtx137() : null; } catch (e) { return null; } }
  function cctx() { try { return W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { return null; } }
  var renamed = false;
  function rename(V) {
    // Display name only: the id stays "sand"; saves, quests, travel and the server keep working unchanged.
    if (renamed) return; var off = false; try { off = W.localStorage.getItem("sl137name") === "off"; } catch (e) {}
    if (off) { renamed = true; return; }
    try {
      if (V && V.VILLAGES && V.VILLAGES.sand) { V.VILLAGES.sand.name = NAME.short; V.VILLAGES.sand.full = NAME.full; }
      if (V && V.REG && V.REG.VSITES && V.REG.VSITES.sand) V.REG.VSITES.sand.name = NAME.full;
      var bus = V && V.bus;
      if (bus && bus.emit && !bus.__d137) {
        var oe = bus.emit; bus.__d137 = 1;
        bus.emit = function (ev, p) {
          if (ev === "toast" && p && typeof p.text === "string" && p.text.indexOf("Hidden Sand") >= 0) { var a = Array.prototype.slice.call(arguments); a[1] = Object.assign({}, p, { text: p.text.replace(/Hidden Sand/g, NAME.short) }); return oe.apply(this, a); }
          return oe.apply(this, arguments);
        };
      }
      renamed = true;
    } catch (e) {}
  }
  function renameLines(game) {
    try { (game.npcs || []).forEach(function (n) { var l = n && n.def && n.def.lines; if (l && !n.__d137) { n.__d137 = 1; for (var i = 0; i < l.length; i++) if (typeof l[i] === "string") l[i] = l[i].replace(/Hidden Sand/g, NAME.short); } }); } catch (e) {}
  }
  function tex(kind) {
    try {
      var cv = W.document.createElement("canvas"), C = cctx(), T = C && C.T3; if (!T || !T.CanvasTexture) return null;
      cv.width = kind === "dot" ? 32 : 16; cv.height = kind === "dot" ? 32 : 128; var x = cv.getContext("2d"); if (!x) return null;
      var gr;
      if (kind === "dot") { gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); }
      else { gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.55, "rgba(255,255,255,0.75)"); gr.addColorStop(1, "rgba(255,255,255,0.95)"); x.fillStyle = gr; x.fillRect(0, 0, 16, 128); }
      var t = new T.CanvasTexture(cv); return t;
    } catch (e) { return null; }
  }
  function where(game) {
    var ow = game.ow, v = game.vx;
    if (ow && ow.on && v && v.vid === "leaf") { var V = vx(), s = V && V.REG && V.REG.VSITES && V.REG.VSITES.sand; return { mode: "ow", c: s ? s.c.slice() : SITE.c.slice() }; }
    if (v && v.vid === "sand" && !(ow && ow.on)) return { mode: "classic", c: [0, 0] };
    return null;
  }
  function makeEnv(game, w) {
    var C = cctx() || {}, V = vx() || {}, TER = C.TER || {}, T = Object.assign({}, V.T3 || {}, C.T3 || {});
    var npcProto = V.NPC || null;
    if (!npcProto) { try { var any = (game.npcs || []).find(function (n) { return n && n.def && n.home; }); npcProto = any ? any.constructor : null; } catch (e) {} }
    var REGr = V.REG && V.REG.ROADS ? V.REG.ROADS.map(function (r) { return r.pts; }) : [[[-1385, 1299], [-1320, 1230], [-1140, 1060]], [[-1650, 1177], [-1700, 1000]]];
    return {
      T: T, scene: game.scene, game: game, mode: w.mode, center: w.c, tier: tierOf(W.SL, W.__slPerf127),
      ground: TER.height || C.height || V.height || function () { return 3.5; },
      colliders: TER.colliders || V.colliders, addBoxCollider: TER.addBoxCollider || V.addBoxCollider, addCollider: TER.addCollider || V.addCollider,
      pads: TER.pads, addPad: TER.addPad, removePad: TER.removePad, addMound: TER.addMound || V.addMound,
      free: function (x, z, r) { var cs = TER.colliders || V.colliders || []; for (var i = 0; i < cs.length; i++) { var o = cs[i]; if (o && !o.off && Math.hypot(x - o.x, z - o.z) < (o.r || 1) + r) return false; } return true; },
      roads: REGr, NPC: npcProto, hiOutline: game.quality === "high", textSprite: C.textSprite || V.textSprite,
      toonBase: function () { try { return (C.toon || V.toon)(0xffffff); } catch (e) { return null; } },
      dotTexture: function () { return tex("dot"); }, hazeTexture: function () { return tex("haze"); },
      disposeTree: W.__slDispose127 || null, viewFar: game.camera && game.camera.far,
      camPos: function () { return game.camera && game.camera.position; },
      trainerExtra: null, warn: function () { try { console.warn.apply(console, arguments); } catch (e) {} }
    };
  }
  function lights(scene) {
    var d = null, h = null;
    try { scene.traverse(function (o) { if (!d && o.isDirectionalLight) d = o; if (!h && o.isHemisphereLight) h = o; }); } catch (e) {}
    return { d: d, h: h };
  }
  function tick() {
    try {
      var SL = W.SL, game = SL && SL.game;
      if (!game || !game.scene || !game.player || !R.on) { if (R.region) { R.region.disposeAll(); R.region = null; R.wind.stop(); } return; }
      var w = where(game), reg = R.region;
      if (reg && (!w || w.mode !== reg.env.mode || w.c[0] !== reg.c[0] || w.c[1] !== reg.c[1] || reg.env.scene !== game.scene ||
          (reg.full && !reg.full.parent) || (reg.sil && !reg.sil.parent))) { reg.disposeAll(); R.region = reg = null; R.wind.stop(); }
      if (!w) return;
      var p = game.player.pos, d = Math.hypot(p.x - w.c[0], p.z - w.c[1]);
      if (w.mode === "classic") d = Math.min(d, 1);
      if (!reg) { if (d > RANGE.silLoad) return; reg = R.region = new Region(makeEnv(game, w)); }
      rename(vx()); if (d < SITE.r + 100) renameLines(game);
      if (d < RANGE.silLoad) reg.loadSil(); else if (d > RANGE.silUnload) reg.unloadSil();
      if (d < RANGE.load && !reg.full) reg.load(); else if (d > RANGE.unload && reg.full) { reg.unload(); R.wind.stop(); }
      if (!reg.full && !reg.sil) { R.region = null; }
      R.lightRef = lights(game.scene);
    } catch (e) { R.err = String(e && e.stack || e); }
  }
  var tmpC = null, saved = {};
  function grade(game, on) {
    var sc = game.scene, L = R.lightRef || {}, C = cctx(), T = C && C.T3; if (!T || !T.Color) return;
    if (!tmpC) tmpC = new T.Color();
    if (on) {
      var dl = L.d, golden = 0;
      if (dl && dl.position) { var tg = dl.target && dl.target.position || { x: 0, y: 0, z: 0 }, dx = dl.position.x - tg.x, dy = dl.position.y - tg.y, dz = dl.position.z - tg.z, l = Math.hypot(dx, dy, dz) || 1; golden = clamp(1 - (dy / l) / 0.45, 0, 1); }
      var g = gradeTargets(golden, game.night), a = clamp(g.amount * R.weight, 0, 1);
      saved = { a: a };
      if (a <= 0.001) return;
      var night = clamp(game.night || 0, 0, 1);
      if (sc.fog && sc.fog.color) { saved.fog = sc.fog.color.clone(); saved.near = sc.fog.near; saved.far = sc.fog.far;
        tmpC.setHex(g.fog); if (night > 0) tmpC.lerp(new T.Color(g.night), night * 0.7); sc.fog.color.lerp(tmpC, a);
        if (sc.fog.near != null) { sc.fog.near = sc.fog.near * (1 - a * (1 - g.fogNear)); sc.fog.far = sc.fog.far * (1 - a * (1 - g.fogFar)); } }
      if (sc.background && sc.background.isColor) { saved.bg = sc.background.clone(); tmpC.setHex(g.fog); if (night > 0) tmpC.lerp(new T.Color(g.night), night * 0.7); sc.background.lerp(tmpC, a * 0.85); }
      if (dl) { saved.dc = dl.color.clone(); saved.di = dl.intensity; dl.color.lerp(tmpC.setHex(g.sun), a); dl.intensity *= 1 + (g.sunMul - 1) * a; }
      if (L.h) { saved.hc = L.h.color.clone(); saved.hg = L.h.groundColor.clone(); L.h.color.lerp(tmpC.setHex(g.sky), a * 0.6); L.h.groundColor.lerp(tmpC.setHex(g.ground), a * 0.6); }
    } else {
      if (!saved.a || saved.a <= 0.001) return;
      if (saved.fog && sc.fog) { sc.fog.color.copy(saved.fog); sc.fog.near = saved.near; sc.fog.far = saved.far; }
      if (saved.bg && sc.background && sc.background.isColor) sc.background.copy(saved.bg);
      if (saved.dc && L.d) { L.d.color.copy(saved.dc); L.d.intensity = saved.di; }
      if (saved.hc && L.h) { L.h.color.copy(saved.hc); L.h.groundColor.copy(saved.hg); }
      saved = {};
    }
  }
  var last = 0;
  function frame(game) {
    var reg = R.region, now = (W.performance ? W.performance.now() : Date.now()), dt = last ? (now - last) / 1000 : 0.016; last = now;
    if (!reg || !game.player) { R.weight = 0; return; }
    var p = game.player.pos, d = reg.env.mode === "classic" ? 0 : Math.hypot(p.x - reg.c[0], p.z - reg.c[1]);
    R.weight = 1 - sstep(RANGE.grade[0], RANGE.grade[1], d);
    reg.update(dt, game.camera && game.camera.position, game.night);
    // wind audio: louder in the open dunes, quieter in the village core, follows the game's master/sfx volume
    var S = W.SL && W.SL.settings || {}, vol = S.muted ? 0 : (S.master == null ? 0.8 : S.master) * (S.sfx == null ? 0.8 : S.sfx);
    var level = R.weight * vol * (0.55 + 0.45 * sstep(120, 420, d));
    if (level > 0.01 && gestured && reg.full) R.wind.start();
    R.wind.set(level, reg.wind.gust);
  }
  /*hg153{ up153 hook guard: copy the other modules' "__" marks onto a new wrapper, skip when our own wrapper is already in the chain, depth cap 32 */function hg153on(k){try{var v=W.localStorage&&W.localStorage.getItem(k);return v!=="0"&&v!=="off";}catch(e){return true;}}function hg153has(f,t){for(var i=0;f&&i<64;i++,f=f._sl153in)if(f._sl153===t||f["__"+t])return true;return false;}function hg153cap(f,dk,t){if(f&&(f[dk]|0)>=32){if(!hg153cap[t]){hg153cap[t]=1;try{console.warn("up153: "+t+" hook chain at the depth cap, not wrapping again");}catch(e){}}return true;}return false;}function hg153mark(w,f,dk,t){if(f)for(var k of Object.keys(f))if(k.startsWith("__"))w[k]=f[k];w[dk]=(f?(f[dk]|0):0)+1;w._sl153=t;w._sl153in=f||null;return w;}function hg153dd(a){if(!Array.isArray(a))return a;var s=new Set();return a.filter(function(x){if(!x)return false;var k=x.id!=null?"i"+x.id:"n"+x.name+"@"+x.at;if(s.has(k))return false;s.add(k);return true;});}/*}hg153*/
  function wrap() {
    var SL = W.SL, game = SL && SL.game; if (!game || typeof game.render !== "function" || game.render.__d137) return;
    var HG = hg153on("slWrapGuard"); if (HG && (hg153has(game.render, "d137") || hg153cap(game.render, "__slDepth", "render"))) return;
    var orig = game.render;
    var wrapped = function () {
      var on = !!R.region && R.on;
      if (on) { try { frame(game); grade(game, true); } catch (e) { R.err = String(e && e.stack || e); } }
      try { return orig.apply(this, arguments); }
      finally { if (on) { try { grade(game, false); } catch (e) {} } }
    };
    if (HG) hg153mark(wrapped, orig, "__slDepth", "d137"); wrapped.__d137 = 1; game.render = wrapped;
  }
  // Toggle for testing on device: __slDesert137.off() / .onAgain()
  R.off = function () { R.on = false; tick(); };
  R.onAgain = function () { R.on = true; tick(); };
  R.stats = function () { return R.region ? Object.assign({ loaded: !!R.region.full, sil: !!R.region.sil, tier: R.region.tier }, R.region.stats) : null; };
  setInterval(function () { try { wrap(); tick(); } catch (e) { R.err = String(e); } }, 1000);
})();
