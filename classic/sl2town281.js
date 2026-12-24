/* sl2town281.js: m281 villages for the Shinobi Legacy 2 map (build 1268).
   Pure planner + geometry builders, no side effects on load (no DOM, no timers, no hooks). sl2world281.js drives it.
   plan(v, ctx)  -> streets, buildings, props, walls, gates, colliders and a 4 m occupancy grid for one village
   build(P, tier, MB) -> merged mesh builders: full (near), lod (far boxes), props (near only), glow (lamps)
   Every region has its own architecture (forest timber, misty-coast stilts, snowy stone, iron / red stone, domed
   sandstone, Firstlight plaster town, outlaw shanty, basalt fortress, crater camp, arena) and palette. All names and
   shapes are original. Kill switch: localStorage.slM280 = "0" or slM281 = "0" defines nothing. */
(function () {
  "use strict";
  var W = window;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  if (ls("slM280") === "0" || ls("slM281") === "0" || W.__slTown281) return;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rng(seed) { var s = (seed >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  var CC = {};
  function C(hex, k) {   // linear rgb, cached (k = brightness)
    k = k == null ? 1 : k; var key = hex * 8 + Math.round(k * 7);
    var c = CC[key]; if (c) return c;
    c = [lin(((hex >> 16) & 255) / 255) * k, lin(((hex >> 8) & 255) / 255) * k, lin((hex & 255) / 255) * k]; CC[key] = c; return c;
  }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul ? Math.imul(h, 16777619) : (h * 16777619) | 0; } return h >>> 0; }

  /* ------------------------------------------------ region architecture: palettes + house sizes */
  var STY = {
    town: { label: "Firstlight", wall: [0xeef0ea, 0xe4e6df, 0xf3eee2], roof: [0x6f9fca, 0x5f8fbf, 0x7fb6e0], trim: 0xbfa56a, frame: 0x8a6a45, base: 0xd6dde3,
      door: 0x5a3a24, glass: 0x2c4a63, lamp: 0xffe3a0, pave: 0xdfe3e2, curb: 0xb9bfc4, size: [7, 11, 6, 9, 4.2, 7], plaza: "fountain", hall: "Lightwarden Hall" },
    timber: { label: "Kindlehollow", wall: [0x9a7048, 0x8a6440, 0xa87c52], roof: [0xa8442a, 0x8a3a24, 0x6f6a2e, 0xb8602a], trim: 0x5a3a24, frame: 0x4a3322, base: 0x7d7468,
      door: 0x3a2618, glass: 0x3a3a2c, lamp: 0xffc070, pave: 0xb8a684, curb: 0x7d7468, size: [6, 10, 5, 8, 3.6, 6], plaza: "well", hall: "Hearth Lodge" },
    stilt: { label: "Wavecrest", wall: [0xe8e2d2, 0xcfd8d4, 0xdcd6c4], roof: [0x3f7fb0, 0x2f6a9a, 0x5a8a9a], trim: 0x6a8a9a, frame: 0x6a5a48, base: 0x8a7458,
      door: 0x4a3a2c, glass: 0x2c4a63, lamp: 0xbfe8ff, pave: 0xc9c2ae, curb: 0x8a8478, size: [6, 9, 5, 8, 3.4, 5], plaza: "pillar", hall: "Tide Hall" },
    snow: { label: "Skyforge", wall: [0xb9bcc0, 0xa7abb0, 0xc4c6c8], roof: [0x56606b, 0x4a525c, 0x646e78], trim: 0xf1f4f6, frame: 0x5a5048, base: 0x7d8a96,
      door: 0x4a3322, glass: 0x24384c, lamp: 0xffd890, pave: 0xc9ccd0, curb: 0x8b8f94, size: [6, 10, 6, 9, 3.6, 6], snow: 1, plaza: "brazier", hall: "Forgehold Hall" },
    iron: { label: "Anvilrest", wall: [0x5a4038, 0x4a3e3a, 0x8a4c38], roof: [0x8a2f22, 0x6a2a20, 0x2a2624], trim: 0x2a2624, frame: 0x2a2624, base: 0x3a3634,
      door: 0x2a1c16, glass: 0x3a2018, lamp: 0xff8a3a, pave: 0x7a6a62, curb: 0x4a403c, size: [7, 11, 6, 9, 4, 7], plaza: "anvil", hall: "Anvil Hall" },
    dome: { label: "Glasswind", wall: [0xefe0bc, 0xe6cfa0, 0xf2e6c8], roof: [0xf6ecd2, 0x6fb6c8, 0xe9d6a8], trim: 0xc9a86a, frame: 0xa08050, base: 0xc9a86a,
      door: 0x6a4a2a, glass: 0x4f9ab0, lamp: 0xbfe8ff, pave: 0xe0cfa6, curb: 0xc0a878, size: [6, 10, 6, 10, 3.6, 6], plaza: "fountain", hall: "Glass Dome Hall" },
    shanty: { label: "Scrapgulch", wall: [0x8a6a45, 0x9a7a55, 0x6f7a6a, 0xa48a60, 0x7a5a40], roof: [0x9a5a3a, 0x7d8a8f, 0x8a7a6a], trim: 0x5a4a3a, frame: 0x4a3a2c, base: 0x6a5a48,
      door: 0x2a2018, glass: 0x2a2a24, lamp: 0xffb060, pave: 0xa48a60, curb: 0x6a5a48, size: [5, 8, 4, 7, 3, 5], plaza: "brazier", hall: "Boss's Saloon" },
    hamlet: { label: "Founders' Rest", wall: [0xcfc6b5, 0xbdb4a2, 0xd8d0be], roof: [0x4f5d6a, 0x5a6a52, 0x46525e], trim: 0x8a8070, frame: 0x5a4a3a, base: 0x9a958c,
      door: 0x4a3322, glass: 0x2c3a44, lamp: 0xffe3a0, pave: 0xbdb6a6, curb: 0x8a857c, size: [6, 9, 5, 8, 3.4, 5.5], plaza: "well", hall: "Founders' Hall" },
    fortress: { label: "Ashmaw Citadel", wall: [0x3a2c2a, 0x2c2220, 0x463634], roof: [0x2c1e1c, 0x5a2420, 0x3a2624], trim: 0x8a1f1a, frame: 0x1c1412, base: 0x2c1e1c,
      door: 0x140e0c, glass: 0x5a1a10, lamp: 0xff6a2a, pave: 0x4a3e3a, curb: 0x2c2220, size: [8, 12, 6, 9, 4.5, 7], plaza: "brazier", hall: "Ashmaw Keep" },
    camp: { label: "Riftmouth Camp", wall: [0xd8c9a0, 0xc9b88c, 0xb8a888, 0x8a9a7a], roof: [0xd8c9a0, 0x8a6a45, 0x6d7a5a], trim: 0x6a5034, frame: 0x6a5034, base: 0x8b857a,
      door: 0x3a2a1c, glass: 0x2a2a24, lamp: 0xffd080, pave: 0xb0a58a, curb: 0x7a7268, size: [5, 7, 4, 6, 2.8, 4], plaza: "fire", hall: "Expedition Lodge" },
    arena: { label: "Proving Grounds", wall: [0xeee6d6, 0xe0d8c4, 0xf0e8dc], roof: [0xc0532b, 0x3f7fb0, 0xe0a03a, 0x5f9a5a], trim: 0xd6dde3, frame: 0x8a6a45, base: 0xd6dde3,
      door: 0x5a3a24, glass: 0x2c4a63, lamp: 0xffe3a0, pave: 0xdcd6c6, curb: 0xb9b2a4, size: [5, 8, 5, 7, 3, 4.5], plaza: "none", hall: "Proving Hall" }
  };

  /* ------------------------------------------------ small geometry helpers on the sl2map280 MB builder */
  function Frame(b) { this.b = b; this.cs = Math.cos(b.ry); this.sn = Math.sin(b.ry); }
  Frame.prototype.X = function (lx, lz) { return this.b.x + lx * this.cs + lz * this.sn; };
  Frame.prototype.Z = function (lx, lz) { return this.b.z - lx * this.sn + lz * this.cs; };
  Frame.prototype.P = function (lx, y, lz) { return [this.X(lx, lz), y, this.Z(lx, lz)]; };
  function pbox(mb, f, lx, y, lz, w, h, d, col, noTop, dry) { mb.box(f.X(lx, lz), y, f.Z(lx, lz), w, h, d, f.b.ry + (dry || 0), col, noTop); }
  function pcyl(mb, f, lx, y, lz, r0, r1, h, seg, col, cap) { mb.cyl(f.X(lx, lz), y, f.Z(lx, lz), r0, r1, h, seg, col, cap); }
  // gable roof, ridge along local x; eaves at y, ridge at y + rh; o = overhang
  function gable(mb, f, lx, y, lz, w, d, rh, col, endCol, o) {
    var W2 = w / 2 + o, D2 = d / 2 + o, w2 = w / 2, d2 = d / 2, sh = [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8];
    mb.quad(f.P(lx - W2, y, lz + D2), f.P(lx + W2, y, lz + D2), f.P(lx + W2, y + rh, lz), f.P(lx - W2, y + rh, lz), col);
    mb.quad(f.P(lx + W2, y, lz - D2), f.P(lx - W2, y, lz - D2), f.P(lx - W2, y + rh, lz), f.P(lx + W2, y + rh, lz), sh);
    if (endCol) {
      mb.tri(f.P(lx - w2, y, lz - d2), f.P(lx - w2, y, lz + d2), f.P(lx - w2, y + rh * (d2 / D2), lz), endCol);
      mb.tri(f.P(lx + w2, y, lz + d2), f.P(lx + w2, y, lz - d2), f.P(lx + w2, y + rh * (d2 / D2), lz), endCol);
    }
  }
  // hip roof: ridge along local x of length w - d (pyramid when square)
  function hip(mb, f, lx, y, lz, w, d, rh, col, o) {
    var W2 = w / 2 + o, D2 = d / 2 + o, r = Math.max(0, W2 - D2), sh = [col[0] * 0.82, col[1] * 0.82, col[2] * 0.82];
    var a = f.P(lx - W2, y, lz + D2), b = f.P(lx + W2, y, lz + D2), c = f.P(lx + W2, y, lz - D2), e = f.P(lx - W2, y, lz - D2);
    var r0 = f.P(lx - r, y + rh, lz), r1 = f.P(lx + r, y + rh, lz);
    mb.quad(a, b, r1, r0, col); mb.quad(c, e, r0, r1, sh); mb.tri(b, c, r1, sh); mb.tri(e, a, r0, col);
  }
  // shed (lean-to) roof: high at back (-z), low at front (+z)
  function shed(mb, f, lx, y, lz, w, d, rh, col, o) {
    var W2 = w / 2 + o, D2 = d / 2 + o;
    mb.quad(f.P(lx - W2, y, lz + D2), f.P(lx + W2, y, lz + D2), f.P(lx + W2, y + rh, lz - D2), f.P(lx - W2, y + rh, lz - D2), col);
    mb.box(f.X(lx, lz - D2), y, f.Z(lx, lz - D2), w + o * 2, rh, 0.15, f.b.ry, col, true);
  }
  function door(mb, f, y, d, col, w, h, lx) { pbox(mb, f, lx || 0, y, d / 2 + 0.06, w || 1.2, h || 2.1, 0.14, col, true); }
  function winRow(mb, f, y, w, d, col, n, side) {   // windows on the front (+z) face, plus side faces when side
    var i, sp = w / (n + 1);
    for (i = 1; i <= n; i++) { var lx = -w / 2 + sp * i; if (Math.abs(lx) < 1.1) continue; pbox(mb, f, lx, y, d / 2 + 0.05, 0.9, 0.9, 0.1, col, true); }
    if (side) { pbox(mb, f, -w / 2 - 0.05, y, 0, 0.1, 0.9, 0.9, col, true); pbox(mb, f, w / 2 + 0.05, y, 0, 0.1, 0.9, 0.9, col, true); }
  }
  function lantern(mb, glow, f, lx, y, lz, frame, lampCol) {
    pbox(mb, f, lx, y, lz, 0.1, 0.5, 0.1, frame, true);
    glow.box(f.X(lx, lz), y - 0.45, f.Z(lx, lz), 0.32, 0.42, 0.32, 0, lampCol);
  }
  function crate(mb, x, y, z, s, ry, col) { mb.box(x, y, z, s, s, s, ry, col); }
  function barrel(mb, x, y, z, col, seg) { mb.cyl(x, y, z, 0.42, 0.46, 1.05, seg, col); }

  /* ------------------------------------------------ houses per style (b = {x,z,ry,w,d,h,v,c}), y = ground */
  function pick(a, c) { return a[(c * a.length) | 0]; }
  function HOUSE(mb, glow, b, y, st, tier, rnd) {
    var f = new Frame(b), w = b.w, d = b.d, h = b.h, wc = C(pick(st.wall, b.c)), rc = C(pick(st.roof, (b.c * 7.31) % 1)), tc = C(st.trim), fc = C(st.frame),
      dc = C(st.door), gc = C(st.glass), bc = C(st.base), lc = C(st.lamp), det = tier >= 1, seg = tier >= 2 ? 8 : 6, sty = b.sty, v = b.v;
    var y0 = y - 0.4;
    if (sty === "stilt") {   // misty coast: stilts, deck, plank walls, steep roof
      var sy = y + 2.2;
      [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1.25]].forEach(function (q) { pbox(mb, f, q[0] * (w / 2 - 0.3), y - 0.6, q[1] * (d / 2 - 0.3), 0.35, 2.9, 0.35, fc, true); });
      pbox(mb, f, 0, sy - 0.25, 0.9, w + 0.8, 0.25, d + 2.6, bc);
      pbox(mb, f, 0, y - 0.2, d / 2 + 2.6, 1.4, 0.2, 2.2, bc, false, 0);   // landing
      for (var s = 0; s < 3; s++) pbox(mb, f, 0, y - 0.2 + s * 0.6, d / 2 + 2.3 - s * 0.55, 1.2, 0.2, 0.5, bc);
      if (v === 2) { pcyl(mb, f, 0, sy, 0, w * 0.45, w * 0.45, h - 0.4, seg, wc, false); pcyl(mb, f, 0, sy + h - 0.4, 0, w * 0.62, 0, h * 0.6, seg, rc); door(mb, f, sy, w * 0.9, dc); return; }
      pbox(mb, f, 0, sy, 0, w, h, d, wc, true);
      gable(mb, f, 0, sy + h, 0, w, d, h * 0.75, rc, wc, 0.6);
      if (v === 3) { pbox(mb, f, 0, sy + h + h * 0.45, 0, w * 0.5, h * 0.5, d * 0.55, wc, true); gable(mb, f, 0, sy + h * 1.95, 0, w * 0.5, d * 0.55, h * 0.5, rc, wc, 0.5); }
      door(mb, f, sy, d, dc); if (det) winRow(mb, f, sy + 1.2, w, d, gc, 3, true);
      for (var rr = -1; rr <= 1; rr += 2) pbox(mb, f, rr * (w / 2 + 0.35), sy, d / 2 + 0.9, 0.12, 0.9, 1.8, fc, true);
      if (det) lantern(mb, glow, f, w / 2 - 0.3, sy + 2.6, d / 2 + 0.4, fc, lc);
      return;
    }
    if (sty === "dome") {   // domed sandstone
      if (v === 0 || v === 2) {
        var rad = Math.min(w, d) * 0.5;
        pcyl(mb, f, 0, y0, 0, rad, rad, h, seg + 2, wc, false);
        mb.ell(f.X(0, 0), y0 + h, f.Z(0, 0), rad * 1.02, rad * 0.8, rad * 1.02, seg + 2, tier >= 2 ? 3 : 2, rc, true);
        pcyl(mb, f, 0, y0 + h + rad * 0.78, 0, 0.18, 0.05, 1.2, 4, tc);
        pbox(mb, f, 0, y0, rad - 0.2, 1.5, 2.6, 1.0, wc); door(mb, f, y0, rad * 2 + 0.7, dc, 1.1, 2.2);
        if (det) { pbox(mb, f, rad + 0.02, y0 + 2, 0, 0.1, 0.8, 0.8, gc, true); pbox(mb, f, -rad - 0.02, y0 + 2, 0, 0.1, 0.8, 0.8, gc, true); }
        if (v === 2) { pbox(mb, f, -rad - 1.4, y0, -0.5, 2.6, h * 0.7, 3.2, wc); pbox(mb, f, -rad - 1.4, y0 + h * 0.7, -0.5, 2.9, 0.25, 3.5, tc); }
        return;
      }
      pbox(mb, f, 0, y0, 0, w, h, d, wc);
      pbox(mb, f, 0, y0 + h, 0, w + 0.3, 0.6, d + 0.3, tc, true);   // parapet
      if (v === 3) { pbox(mb, f, -w * 0.15, y0 + h, -d * 0.1, w * 0.6, h * 0.7, d * 0.6, wc); mb.ell(f.X(-w * 0.15, -d * 0.1), y0 + h * 1.7, f.Z(-w * 0.15, -d * 0.1), w * 0.25, w * 0.22, w * 0.25, seg, 2, rc, true); }
      door(mb, f, y0, d, dc, 1.2, 2.3); if (det) winRow(mb, f, y0 + 2.3, w, d, gc, 3, true);
      pbox(mb, f, 0, y0 + 2.8, d / 2 + 0.6, w * 0.6, 0.12, 1.2, C(pick(st.roof, b.c)), false);   // awning
      return;
    }
    if (sty === "camp") {   // crater camp: tents, lean-tos, huts
      if (v === 0 || v === 2) {
        var tw = w * 0.55, tcl = C(pick(st.wall, b.c));
        if (v === 0) { pcyl(mb, f, 0, y - 0.1, 0, tw, 0, h + 1.4, 6, tcl); pcyl(mb, f, 0, y + h + 1, 0, 0.07, 0.07, 0.9, 3, fc); }
        else { gable(mb, f, 0, y - 0.1, 0, w, d, h + 0.6, tcl, tcl, 0.1); pbox(mb, f, 0, y - 0.1, d / 2 + 0.05, 1.0, 1.5, 0.1, dc, true); }
        return;
      }
      if (v === 1) { pbox(mb, f, 0, y - 0.2, -d / 2 + 0.2, w, h * 0.9, 0.3, fc); shed(mb, f, 0, y + h * 0.3, 0, w, d, h * 0.6, C(pick(st.roof, b.c)), 0.2); pbox(mb, f, -w / 2 + 0.2, y - 0.2, d / 2 - 0.2, 0.2, h * 0.4, 0.2, fc, true); pbox(mb, f, w / 2 - 0.2, y - 0.2, d / 2 - 0.2, 0.2, h * 0.4, 0.2, fc, true); return; }
      pbox(mb, f, 0, y0, 0, w, h, d, C(0x8b857a)); gable(mb, f, 0, y0 + h, 0, w, d, h * 0.6, C(0x6a5a48), C(0x8b857a), 0.4); door(mb, f, y0, d, dc);
      return;
    }
    if (sty === "fortress") {   // basalt barracks with crenellations and banners
      pbox(mb, f, 0, y0, 0, w, h, d, wc);
      var nc = Math.max(2, Math.round(w / 1.8));
      for (var ci = 0; ci < nc; ci++) { var cx = -w / 2 + (ci + 0.5) * (w / nc); pbox(mb, f, cx, y0 + h, d / 2 - 0.3, 0.9, 0.8, 0.6, wc); pbox(mb, f, cx, y0 + h, -d / 2 + 0.3, 0.9, 0.8, 0.6, wc); }
      door(mb, f, y0, d, dc, 1.6, 2.6); if (det) winRow(mb, f, y0 + 3, w, d, C(0x1a0e0c), 3, false);
      pbox(mb, f, w / 2 - 0.6, y0 + h * 0.35, d / 2 + 0.1, 0.9, h * 0.55, 0.08, tc, true);   // banner
      if (det) glow.box(f.X(-w / 2 + 0.8, d / 2 + 0.3), y0 + 2.6, f.Z(-w / 2 + 0.8, d / 2 + 0.3), 0.35, 0.45, 0.35, 0, lc);
      return;
    }
    // ---- walled houses: town, timber, snow, iron, shanty, hamlet, arena
    pbox(mb, f, 0, y0, 0, w + 0.3, 0.7, d + 0.3, bc);   // footing
    var fl = h > 5.2 ? 2 : 1;
    if (sty === "shanty") {
      pbox(mb, f, 0, y0, 0, w, h, d, wc, true);
      pbox(mb, f, w * 0.18, y0 + h * 0.3, d / 2 + 0.04, w * 0.35, h * 0.45, 0.08, C(pick(st.wall, (b.c * 3.7) % 1)), true);   // patch
      if (v === 1) { pbox(mb, f, -w * 0.1, y0 + h, -d * 0.1, w * 0.6, h * 0.7, d * 0.65, C(pick(st.wall, (b.c * 5.3) % 1)), true); shed(mb, f, -w * 0.1, y0 + h * 1.7, -d * 0.1, w * 0.6, d * 0.65, 0.7, rc, 0.2); }
      shed(mb, f, 0, y0 + h, 0, w, d, 0.9, rc, 0.35);
      door(mb, f, y0, d, dc, 1.1, 2); if (det) winRow(mb, f, y0 + 1.6, w, d, gc, 2, false);
      pcyl(mb, f, w / 2 - 0.8, y0 + h, -d / 2 + 0.8, 0.16, 0.16, 1.8, 5, C(0x3a3634));   // stovepipe
      if (v === 2) { pbox(mb, f, 0, y0 + 2.3, d / 2 + 1, w, 0.12, 2, rc); pbox(mb, f, -w / 2 + 0.2, y0, d / 2 + 1.8, 0.16, 2.3, 0.16, fc, true); pbox(mb, f, w / 2 - 0.2, y0, d / 2 + 1.8, 0.16, 2.3, 0.16, fc, true); }
      if (det) lantern(mb, glow, f, 0.9, y0 + 2.5, d / 2 + 0.2, fc, lc);
      return;
    }
    if (sty === "timber" && v === 3) {   // round hut with thatch cone
      var rr2 = Math.min(w, d) * 0.48;
      pcyl(mb, f, 0, y0, 0, rr2, rr2, h * 0.75, seg, wc, false); pcyl(mb, f, 0, y0 + h * 0.75, 0, rr2 + 0.9, 0, h * 0.8, seg, rc);
      door(mb, f, y0, rr2 * 2, dc, 1.1, 1.9); if (det) lantern(mb, glow, f, 1.0, y0 + 2.4, rr2 + 0.15, fc, lc);
      return;
    }
    if (sty === "snow" && v === 2) {   // round stone tower
      var rt = Math.min(w, d) * 0.46;
      pcyl(mb, f, 0, y0, 0, rt, rt * 0.92, h * 1.5, seg, wc, false); pcyl(mb, f, 0, y0 + h * 1.5, 0, rt + 0.6, 0, h * 0.7, seg, rc);
      pcyl(mb, f, 0, y0 + h * 1.5 + h * 0.36, 0, rt * 0.55, 0, h * 0.34, seg, C(0xf1f4f6));
      door(mb, f, y0, rt * 2, dc); if (det) { pbox(mb, f, 0, y0 + h, rt - 0.05, 0.8, 0.9, 0.2, gc, true); }
      return;
    }
    pbox(mb, f, 0, y0 + 0.7, 0, w, h - 0.7, d, wc, true);
    if (sty === "timber" || sty === "hamlet") {   // corner posts + mid beam
      if (det) [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { pbox(mb, f, q[0] * (w / 2), y0 + 0.7, q[1] * (d / 2), 0.32, h - 0.7, 0.32, fc, true); });
      if (det && sty === "timber") pbox(mb, f, 0, y0 + h * 0.55, d / 2 + 0.04, w, 0.22, 0.1, fc, true);
    }
    if (sty === "town" && fl > 1) pbox(mb, f, 0, y0 + h * 0.52, 0, w + 0.12, 0.3, d + 0.12, tc, true);   // floor band
    if (sty === "iron") pbox(mb, f, 0, y0 + h - 0.6, 0, w + 0.14, 0.35, d + 0.14, tc, true);
    if (sty === "town" && v === 2) {   // L-shaped
      pbox(mb, f, w * 0.25, y0 + 0.7, d * 0.75, w * 0.5, h * 0.75 - 0.7, d * 0.5, wc, true);
      gable(mb, f, w * 0.25, y0 + h * 0.75, d * 0.75, d * 0.5, w * 0.5, 1.6, rc, wc, 0.35);
    }
    // roofs
    var rh = sty === "snow" ? h * 0.85 : sty === "iron" && v === 0 ? 0 : sty === "town" ? h * 0.45 : h * 0.6;
    if (sty === "town" && (v === 1 || v === 3)) hip(mb, f, 0, y0 + h, 0, w, d, rh, rc, 0.5);
    else if (sty === "iron" && v === 0) { pbox(mb, f, 0, y0 + h, 0, w + 0.4, 0.5, d + 0.4, rc); }
    else if (sty === "arena") hip(mb, f, 0, y0 + h, 0, w, d, rh, rc, 0.4);
    else {
      gable(mb, f, 0, y0 + h, 0, w, d, rh, rc, wc, sty === "timber" ? 0.7 : 0.45);
      if (st.snow) { var o2 = 0.45, D2 = d / 2 + o2; mb.quad(f.P(-w / 2 - o2, y0 + h + rh * 0.55 + 0.02, D2 * 0.45), f.P(w / 2 + o2, y0 + h + rh * 0.55 + 0.02, D2 * 0.45), f.P(w / 2 + o2, y0 + h + rh + 0.03, 0), f.P(-w / 2 - o2, y0 + h + rh + 0.03, 0), C(0xf1f4f6)); }
    }
    door(mb, f, y0 + 0.7, d, dc, 1.2, sty === "iron" ? 2.4 : 2.1);
    if (det) { winRow(mb, f, y0 + 2.0, w, d, gc, Math.max(2, Math.round(w / 2.6)), tier >= 2); if (fl > 1) winRow(mb, f, y0 + h * 0.52 + 1.0, w, d, gc, Math.max(2, Math.round(w / 2.6)), false); }
    if (sty === "town") pbox(mb, f, 0, y0 + 0.7 + 2.5, d / 2 + 0.35, 2.2, 0.12, 0.8, tc);   // door hood
    if (sty === "timber" && v === 0) { pbox(mb, f, 0, y0 + 2.6, d / 2 + 1.1, w * 0.8, 0.14, 2.1, rc); pbox(mb, f, -w * 0.38, y0 + 0.7, d / 2 + 2, 0.2, 1.9, 0.2, fc, true); pbox(mb, f, w * 0.38, y0 + 0.7, d / 2 + 2, 0.2, 1.9, 0.2, fc, true); }
    // chimney / forge stack
    if (sty !== "arena" && (v !== 1 || sty === "iron" || sty === "snow")) {
      var chx = w / 2 - 0.9, chz = -d / 4, chH = h + rh * 0.7 + 1.2;
      pbox(mb, f, chx, y0 + h * 0.5, chz, 0.9, chH - h * 0.5, 0.9, sty === "iron" ? C(0x2a2624) : C(0x8b857a));
      if (sty === "iron" && v === 2 && det) glow.box(f.X(chx, chz), y0 + chH, f.Z(chx, chz), 0.6, 0.25, 0.6, 0, C(0xff8a3a));
    }
    if (det && !b.role) lantern(mb, glow, f, 1.15, y0 + 2.9, d / 2 + 0.3, fc, lc);
  }
  function HOUSE_LOD(mb, b, y, st) {   // far: body + simple roof, about 12 to 18 tris
    var f = new Frame(b), wc = C(pick(st.wall, b.c)), rc = C(pick(st.roof, (b.c * 7.31) % 1));
    if (b.sty === "dome" && (b.v === 0 || b.v === 2)) { var r = Math.min(b.w, b.d) * 0.5; pcyl(mb, f, 0, y - 0.4, 0, r, r, b.h, 5, wc, false); pcyl(mb, f, 0, y - 0.4 + b.h, 0, r, 0, r * 0.8, 5, rc); return; }
    if (b.sty === "camp" && b.v !== 3) { pcyl(mb, f, 0, y - 0.1, 0, b.w * 0.55, 0, b.h + 1.2, 4, wc); return; }
    var sy = b.sty === "stilt" ? y + 2.2 : y - 0.4;
    pbox(mb, f, 0, b.sty === "stilt" ? y - 0.6 : sy, 0, b.w, b.sty === "stilt" ? b.h + 2.8 : b.h, b.d, wc, true);
    if (b.sty === "fortress" || b.sty === "dome" || (b.sty === "iron" && b.v === 0)) { pbox(mb, f, 0, sy + b.h, 0, b.w + 0.3, 0.5, b.d + 0.3, rc); return; }
    if (b.sty === "shanty") { shed(mb, f, 0, sy + b.h, 0, b.w, b.d, 0.9, rc, 0.3); return; }
    gable(mb, f, 0, sy + b.h, 0, b.w, b.d, b.sty === "snow" ? b.h * 0.85 : b.h * 0.55, rc, wc, 0.4);
  }

  /* ------------------------------------------------ big buildings: hall, shop, stall, keep, stands, towers */
  function HALL(mb, glow, b, y, st, tier) {
    var f = new Frame(b), w = b.w, d = b.d, h = b.h, s = b.sty, wc = C(st.wall[0]), rc = C(st.roof[0]), tc = C(st.trim), fc = C(st.frame), bc = C(st.base), dc = C(st.door), lc = C(st.lamp), gc = C(st.glass), seg = tier >= 2 ? 10 : 7, y0 = y - 0.4;
    pbox(mb, f, 0, y0, 0, w + 2, 1.1, d + 2, bc);   // plinth
    for (var k = 0; k < 3; k++) pbox(mb, f, 0, y0 + k * 0.36, d / 2 + 1.4 + (2 - k) * 0.6, 6, 0.36, 0.6, bc);   // front steps
    var yb = y0 + 1.1;
    if (s === "dome") {
      pcyl(mb, f, 0, yb, 0, w * 0.5, w * 0.5, h, seg + 4, wc, false);
      mb.ell(f.X(0, 0), yb + h, f.Z(0, 0), w * 0.52, w * 0.42, w * 0.52, seg + 4, tier >= 2 ? 4 : 3, C(0x6fb6c8), true, C(0x4f9ab0));
      pcyl(mb, f, 0, yb + h + w * 0.42, 0, 0.3, 0.1, 2.2, 5, tc);
      [-1, 1].forEach(function (q) { pcyl(mb, f, q * w * 0.62, yb - 0.2, -d * 0.1, 1.2, 1, h * 1.5, seg, wc); mb.ell(f.X(q * w * 0.62, -d * 0.1), yb - 0.2 + h * 1.5, f.Z(q * w * 0.62, -d * 0.1), 1.3, 1.5, 1.3, seg, 2, C(0xf6ecd2), true); });
      pbox(mb, f, 0, yb, w * 0.5 - 0.3, 3.6, 4.4, 1.6, wc); door(mb, f, yb, w + 2.6, dc, 1.8, 3.2);
    } else if (s === "fortress") {   // Ashmaw Keep: stacked basalt blocks, corner towers, ember braziers
      pbox(mb, f, 0, yb, 0, w, h, d, wc); pbox(mb, f, 0, yb + h, 0, w * 0.62, h * 0.7, d * 0.62, C(st.wall[2]));
      var nc = 7; for (var ci = 0; ci < nc; ci++) { var cx = -w * 0.31 + (ci + 0.5) * (w * 0.62 / nc); pbox(mb, f, cx, yb + h * 1.7, d * 0.31 - 0.3, 1, 1, 0.6, wc); pbox(mb, f, cx, yb + h * 1.7, -d * 0.31 + 0.3, 1, 1, 0.6, wc); }
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { pcyl(mb, f, q[0] * w / 2, yb - 0.5, q[1] * d / 2, 2.2, 1.9, h * 1.45, seg, C(st.wall[1])); pcyl(mb, f, q[0] * w / 2, yb - 0.5 + h * 1.45, q[1] * d / 2, 2.5, 0, 3.4, seg, C(0x5a2420)); });
      door(mb, f, yb, d, dc, 3, 4.4); pbox(mb, f, 0, yb + 5, d / 2 + 0.2, 2.2, h - 5.5, 0.1, tc, true);
      [-1, 1].forEach(function (q) { pcyl(mb, f, q * 3.4, yb, d / 2 + 1.4, 0.6, 0.9, 1.5, 6, C(0x2c1e1c)); glow.cyl(f.X(q * 3.4, d / 2 + 1.4), yb + 1.5, f.Z(q * 3.4, d / 2 + 1.4), 0.75, 0.4, 0.9, 6, C(0xff6a2a)); });
      return;
    } else if (s === "stilt") {
      [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]].forEach(function (q) { pbox(mb, f, q[0] * (w / 2 - 0.4), yb - 1, q[1] * (d / 2 - 0.4), 0.5, 3.4, 0.5, fc, true); });
      var sy = yb + 2.2; pbox(mb, f, 0, sy - 0.3, 1.2, w + 2, 0.3, d + 4, C(0x8a7458));
      pbox(mb, f, 0, sy, 0, w, h * 0.6, d, wc, true); hip(mb, f, 0, sy + h * 0.6, 0, w, d, h * 0.3, rc, 1.0);
      pbox(mb, f, 0, sy + h * 0.6 + h * 0.18, 0, w * 0.55, h * 0.3, d * 0.55, wc, true); hip(mb, f, 0, sy + h * 0.6 + h * 0.48, 0, w * 0.55, d * 0.55, h * 0.3, rc, 0.8);
      door(mb, f, sy, d, dc, 2, 2.6); winRow(mb, f, sy + 1.4, w, d, gc, 4, true);
      glow.box(f.X(0, d / 2 + 2.6), sy + 3.2, f.Z(0, d / 2 + 2.6), 0.5, 0.7, 0.5, 0, lc);
      return;
    } else {
      pbox(mb, f, 0, yb, 0, w, h, d, wc, true);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { pbox(mb, f, q[0] * (w / 2), yb, q[1] * (d / 2), 0.7, h, 0.7, s === "town" || s === "arena" ? tc : fc, true); });
      if (s === "town" || s === "arena") { hip(mb, f, 0, yb + h, 0, w, d, h * 0.42, rc, 1.0); pbox(mb, f, 0, yb + h * 0.55, 0, w + 0.2, 0.4, d + 0.2, tc, true);
        pbox(mb, f, w / 2 - 2.5, yb, -d / 2 + 2.5, 4.4, h * 1.9, 4.4, wc); hip(mb, f, w / 2 - 2.5, yb + h * 1.9, -d / 2 + 2.5, 4.4, 4.4, 3.4, C(st.roof[1]), 0.5);
        glow.box(f.X(w / 2 - 2.5, -d / 2 + 4.75), yb + h * 1.9 - 2.4, f.Z(w / 2 - 2.5, -d / 2 + 4.75), 1.4, 1.4, 0.12, b.ry, lc); }
      else if (s === "snow") { gable(mb, f, 0, yb + h, 0, w, d, h * 0.8, rc, wc, 0.8); mb.quad(f.P(-w / 2 - 0.8, yb + h + h * 0.44, (d / 2 + 0.8) * 0.45), f.P(w / 2 + 0.8, yb + h + h * 0.44, (d / 2 + 0.8) * 0.45), f.P(w / 2 + 0.8, yb + h * 1.8 + 0.03, 0), f.P(-w / 2 - 0.8, yb + h * 1.8 + 0.03, 0), C(0xf1f4f6));
        [-1, 1].forEach(function (q) { pbox(mb, f, q * (w / 2 - 1.2), yb + h * 0.6, -d / 4, 1.4, h * 1.5, 1.4, C(0x7d8a96)); glow.box(f.X(q * (w / 2 - 1.2), -d / 4), yb + h * 2.1, f.Z(q * (w / 2 - 1.2), -d / 4), 0.9, 0.3, 0.9, 0, C(0xffb060)); }); }
      else if (s === "iron") { gable(mb, f, 0, yb + h, 0, w, d, h * 0.5, rc, wc, 0.6); for (var fi = 0; fi < 3; fi++) { var fx = -w / 2 + 2 + fi * (w - 4) / 2; pcyl(mb, f, fx, yb + h * 0.5, -d / 2 + 1.5, 1.0, 0.8, h * 1.3, 6, C(0x2a2624)); glow.cyl(f.X(fx, -d / 2 + 1.5), yb + h * 1.8, f.Z(fx, -d / 2 + 1.5), 0.75, 0.55, 0.6, 6, C(0xff8a3a)); } }
      else if (s === "shanty") { shed(mb, f, 0, yb + h, 0, w, d, 1.6, rc, 0.6); pbox(mb, f, 0, yb + h, d / 2 - 0.1, w, 2.2, 0.25, C(st.wall[3])); pbox(mb, f, 0, yb + 2.8, d / 2 + 1.4, w, 0.15, 2.8, rc); }
      else if (s === "camp") { gable(mb, f, 0, yb + h, 0, w, d, h * 0.7, C(0x6a5a48), wc, 0.6); }
      else { gable(mb, f, 0, yb + h, 0, w, d, h * 0.7, rc, wc, 0.9); if (s === "timber") { pbox(mb, f, 0, yb + h * 0.5, d / 2 + 0.05, w, 0.3, 0.12, fc, true); pcyl(mb, f, -w / 2 + 1.5, yb + h, -d / 4, 0.7, 0.6, h * 0.9, 6, C(0x7d7468)); } }
      door(mb, f, yb, d, dc, 2.2, 3.0); winRow(mb, f, yb + 2.2, w, d, gc, Math.round(w / 2.4), true);
      if (h > 6) winRow(mb, f, yb + h * 0.55 + 1, w, d, gc, Math.round(w / 2.4), false);
    }
    [-1, 1].forEach(function (q) { pcyl(mb, f, q * 2.6, y0 + 1.1, d / 2 + 2.4, 0.15, 0.12, 3.4, 5, fc, false); glow.box(f.X(q * 2.6, d / 2 + 2.4), y0 + 4.4, f.Z(q * 2.6, d / 2 + 2.4), 0.5, 0.6, 0.5, 0, lc); });
    // banner poles with plain cloth (no symbols)
    [-1, 1].forEach(function (q) { pcyl(mb, f, q * (w / 2 + 1.6), y0, d / 2 + 0.5, 0.12, 0.1, h + 4, 5, fc, false); pbox(mb, f, q * (w / 2 + 1.6) + q * 0.5, y0 + h + 0.8, d / 2 + 0.5, 1.0, 2.6, 0.06, C(pick(st.roof, 0.5)), true); });
  }
  function SHOP(mb, glow, b, y, st, tier) {   // a house with a big front counter, awning and hanging sign board
    HOUSE(mb, glow, b, y, st, tier);
    var f = new Frame(b), d = b.d, w = b.w, y0 = y - 0.4, ac = C(pick(st.roof, 0.6)), fc = C(st.frame);
    pbox(mb, f, 0, y0, d / 2 + 1.1, w * 0.7, 1.0, 0.9, C(st.base));
    pbox(mb, f, 0, y0 + 2.7, d / 2 + 1.2, w * 0.86, 0.12, 2.4, ac);
    pbox(mb, f, w / 2 + 0.2, y0 + 2.4, d / 2 + 0.6, 0.08, 0.8, 1.3, C(0xf3ead2), true);
    for (var i = 0; i < 4; i++) crate(mb, f.X(-w * 0.3 + i * 0.7, d / 2 + 1.1), y0 + 1.0, f.Z(-w * 0.3 + i * 0.7, d / 2 + 1.1), 0.45, b.ry, C([0xc0532b, 0xe0a03a, 0x7cbf86, 0x7fb6e0][i]));
    pbox(mb, f, -w / 2 - 0.3, y0, d / 2 - 0.4, 0.2, 2.7, 0.2, fc, true);
  }
  function STALL(mb, glow, b, y, st, tier) {   // market stall: counter, 4 poles, cloth canopy, goods
    var f = new Frame(b), w = b.w, d = b.d, fc = C(st.frame), cl = C(pick(st.roof, b.c)), y0 = y - 0.2, i;
    pbox(mb, f, 0, y0, 0.4, w, 1.0, d * 0.45, C(0x8a6a45));
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { pbox(mb, f, q[0] * (w / 2 - 0.1), y0, q[1] * (d / 2 - 0.1), 0.14, 2.5 + (q[1] < 0 ? 0.3 : 0), 0.14, fc, true); });
    var a = f.P(-w / 2 - 0.2, y0 + 2.5, d / 2 + 0.3), c2 = f.P(w / 2 + 0.2, y0 + 2.5, d / 2 + 0.3), e = f.P(w / 2 + 0.2, y0 + 2.9, -d / 2 - 0.2), g = f.P(-w / 2 - 0.2, y0 + 2.9, -d / 2 - 0.2);
    mb.quad(a, c2, e, g, cl);
    if (tier >= 1) for (i = 0; i < 3; i++) crate(mb, f.X(-w / 3 + i * w / 3, 0.4), y0 + 1.0, f.Z(-w / 3 + i * w / 3, 0.4), 0.42, b.ry + i, C([0xe0a03a, 0xc0532b, 0x7cbf86, 0xf3ead2][(b.c * 4 + i) & 3]));
  }
  function TOWER(mb, glow, b, y, st, tier) {   // watchtower / wall tower
    var f = new Frame(b), r = b.w / 2, h = b.h, wc = C(st.wall[1]), seg = tier >= 2 ? 8 : 6;
    if (b.sq) { pbox(mb, f, 0, y - 0.6, 0, b.w, h, b.w, wc); for (var i = 0; i < 4; i++) { var a = i * 1.5708; pbox(mb, f, Math.cos(a) * (r - 0.4), y - 0.6 + h, Math.sin(a) * (r - 0.4), 0.9, 0.9, 0.9, wc); } }
    else { pcyl(mb, f, 0, y - 0.6, 0, r, r * 0.92, h, seg, wc, true); pcyl(mb, f, 0, y - 0.6 + h, 0, r + 0.5, 0, r * 1.1 + 1, seg, C(st.roof[0])); }
    glow.box(f.X(0, r + 0.05), y + h - 2.2, f.Z(0, r + 0.05), 0.5, 0.6, 0.1, b.ry, C(st.lamp));
  }
  function WOODTOWER(mb, glow, b, y, st) {   // camp / shanty lookout on legs
    var f = new Frame(b), fc = C(st.frame), h = b.h;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { pbox(mb, f, q[0] * 1.2, y - 0.4, q[1] * 1.2, 0.3, h, 0.3, fc, true); });
    pbox(mb, f, 0, y - 0.4 + h, 0, 3.4, 0.3, 3.4, fc); pbox(mb, f, 0, y + h - 0.1, 1.6, 3.4, 1.0, 0.12, fc, true); pbox(mb, f, 0, y + h - 0.1, -1.6, 3.4, 1.0, 0.12, fc, true);
    gable(mb, f, 0, y + h + 1.8, 0, 3.6, 3.6, 1.2, C(pick(st.roof, 0.4)), null, 0.2);
    for (var k = 0; k < 4; k++) pbox(mb, f, 0, y - 0.4 + k * h / 4, 1.35, 1.0, 0.12, 0.12, fc, true);
    glow.box(f.X(0, 0), y + h + 0.6, f.Z(0, 0), 0.4, 0.5, 0.4, 0, C(st.lamp));
  }
  function STAND(mb, glow, b, y, st, tier) {   // arena spectator stand: 4 tiers of benches, back wall, pennants
    var f = new Frame(b), w = b.w, wc = C(0xd6dde3), sc = C(0xb9b2a4), y0 = y - 0.3;
    for (var t = 0; t < 4; t++) pbox(mb, f, 0, y0, -t * 1.4 + 2.1, w, 0.6 + t * 0.75, 1.4, t & 1 ? wc : sc);
    pbox(mb, f, 0, y0, -3.7, w, 4.6, 0.6, wc);
    var n = Math.max(2, Math.round(w / 6));
    for (var i = 0; i <= n; i++) { var lx = -w / 2 + i * w / n; pbox(mb, f, lx, y0 + 4.6, -3.7, 0.16, 3.2, 0.16, C(0x8a6a45), true); pbox(mb, f, lx + 0.45, y0 + 6.6, -3.7, 0.8, 1.1, 0.06, C(pick(st.roof, (i * 0.27) % 1)), true); }
  }

  /* ------------------------------------------------ plaza features + props */
  /* ------------------------------------------------ m281c: town buildings (armory, smithy, store, inn, clinic, dojo, ...)
     Each is a regional house body (same walls, roofs and palette as the village) plus its own trade pieces and a name
     board over the door. All names are original. */
  var ROLES = ["armory", "smith", "store", "tools", "inn", "food", "clinic", "dojo", "missions", "library", "bath", "bank", "stables", "shrine", "barracks"];
  var RSZ = { armory: [1.15, 1.1, 1.0], smith: [1.05, 1.0, 0.9], store: [1.1, 1.0, 1.0], tools: [0.95, 0.95, 1.0], inn: [1.3, 1.15, 1.45], food: [1.0, 0.95, 0.85],
    clinic: [1.15, 1.05, 1.0], dojo: [1.45, 1.25, 1.0], missions: [1.05, 1.0, 1.0], library: [1.05, 1.05, 1.45], bath: [1.25, 1.1, 0.9], bank: [1.0, 0.95, 1.05],
    stables: [1.3, 1.05, 0.85], shrine: [0.8, 0.85, 0.95], barracks: [1.55, 1.0, 1.0] };
  var RLABEL = { armory: "Armory", smith: "Weapon & Tool Smith", store: "General Store", tools: "Ninja Tool Shop", inn: "Inn", food: "Ramen House", clinic: "Clinic",
    dojo: "Training Hall", missions: "Mission House", library: "Library", bath: "Bathhouse", bank: "Storehouse", stables: "Stables", shrine: "Shrine", barracks: "Guard Post",
    hall: "Leader's Hall", house: "House", shop: "Shop" };
  var RNAME = {   // per style, in ROLES order
    town: ["Lightwarden Armory", "Dawnsteel Smithy", "Firstlight General Store", "Bright Kunai Tool Shop", "The Morning Lantern Inn", "Sunrise Ramen House", "Firstlight Clinic", "Lightwarden Dojo", "Firstlight Mission House", "Hall of Early Scrolls", "Clearwater Bathhouse", "Firstlight Treasury", "Dawn Road Stables", "Shrine of the First Light", "Lightwarden Guard Post"],
    timber: ["Ember Oak Armory", "Kindle Forge", "Hollow Bough Goods", "Ashleaf Tool Shop", "The Hearthfire Inn", "Mossy Kettle Teahouse", "Fernroot Clinic", "Kindlehollow Dojo", "Timberline Mission Lodge", "Barkscroll Library", "Cedar Steam Bathhouse", "Oakvault Storehouse", "Kindlehollow Cart Depot", "Shrine of the Old Grove", "Hollow Watch Barracks"],
    stilt: ["Tidewall Armory", "Saltiron Smithy", "Wavecrest Trading Post", "Gullwing Tool Shop", "The Driftwood Inn", "Brine Noodle Bar", "Seafoam Clinic", "Wavecrest Dojo", "Harbor Mission House", "Shell Archive", "Tidepool Bathhouse", "Pearl Vault", "Wavecrest Cart Dock", "Shrine of the Calm Tide", "Wavecrest Guard Post"],
    snow: ["Frostguard Armory", "Skyforge Smithy", "Highpeak Provisions", "Icefang Tool Shop", "The Snowbound Inn", "Warm Ember Ramen", "Frostmend Clinic", "Skyforge Dojo", "Summit Mission Hall", "Glacier Archive", "Hot Spring Bathhouse", "Skyforge Vault", "Sledge & Cart Depot", "Shrine of the North Wind", "Frostguard Barracks"],
    iron: ["Anvilrest Armory", "Redhammer Forge", "Ironroad Supply", "Slag & Spark Tool Shop", "The Rusty Bellows Inn", "Cinder Bowl Ramen", "Ironmend Clinic", "Anvilrest Dojo", "Foundry Mission House", "Ledger Hall Archive", "Steamvent Bathhouse", "Anvilrest Strongroom", "Ore Cart Depot", "Shrine of the Banked Fire", "Redstone Barracks"],
    dome: ["Glasswind Armory", "Sunglass Smithy", "Dune Market Store", "Mirage Tool Shop", "The Oasis Rest Inn", "Date Palm Teahouse", "Cool Shade Clinic", "Glasswind Dojo", "Caravan Mission House", "Hall of Sand Scrolls", "Oasis Bathhouse", "Glasswind Treasury", "Caravan Stables", "Shrine of the Still Wind", "Dunewatch Barracks"],
    shanty: ["Scrapgulch Armory", "Junkfire Forge", "Odds & Ends Store", "Rusty Kunai Tool Shop", "The Last Nail Inn", "Tin Pot Noodle Shack", "Patch-Up Clinic", "Scrapgulch Dojo", "Bounty Board House", "Scrap Paper Archive", "Barrel Bathhouse", "Lockbox Storehouse", "Scrapgulch Cart Yard", "Shrine of Lucky Scraps", "Gulch Guard Shack"],
    hamlet: ["Founders' Armory", "Old Anvil Smithy", "Founders' General Store", "Waymark Tool Shop", "The Wayfarer's Rest Inn", "Kettle & Hearth Teahouse", "Founders' Clinic", "Founders' Dojo", "Founders' Mission House", "Founders' Archive", "Warm Stone Bathhouse", "Founders' Storehouse", "Founders' Stables", "Shrine of the Founders", "Founders' Watch Post"],
    fortress: ["Ashmaw Armory", "Blackfire Forge", "Citadel Supply", "Ember Fang Tool Shop", "The Ash Lantern Inn", "Coal Pot Ramen", "Citadel Infirmary", "Ashmaw Dojo", "Citadel Mission Hall", "Basalt Archive", "Ember Bathhouse", "Citadel Vault", "Citadel Stables", "Shrine of the Sleeping Mountain", "Ashmaw Barracks"],
    camp: ["Expedition Armory", "Camp Forge", "Riftmouth Supply", "Crater Tool Shop", "The Rift Edge Inn", "Crater Kettle Teahouse", "Camp Infirmary", "Riftmouth Dojo", "Expedition Mission House", "Survey Archive", "Crater Spring Bathhouse", "Expedition Storehouse", "Pack Mule Stables", "Shrine of the Rift", "Rift Watch Barracks"],
    arena: ["Proving Armory", "Champion's Smithy", "Proving Grounds Supply", "Challenger Tool Shop", "The Victor's Rest Inn", "Arena Ramen House", "Proving Clinic", "Proving Dojo", "Trial Mission House", "Hall of Champions Archive", "Arena Bathhouse", "Proving Treasury", "Proving Stables", "Shrine of Fair Fights", "Arena Guard Post"]
  };
  function civicName(v, role) {
    if (v.hamlet) return role === "inn" ? v.name + " Inn" : role === "food" ? v.name + " Teahouse" : role === "store" ? v.name + " General Store" : role === "shrine" ? v.name + " Shrine" : v.name + " " + RLABEL[role];
    var a = RNAME[v.sty] || RNAME.hamlet, i = ROLES.indexOf(role); return i >= 0 ? a[i] : RLABEL[role];
  }
  var CVAR = { stilt: 1, dome: 1, camp: 3, timber: 0, snow: 0, town: 1, iron: 1, shanty: 0, hamlet: 0, fortress: 0, arena: 0 };
  function civicDims(st, role, k) {   // w, d, h from the style's biggest house, scaled per trade
    var s = st.size, q = RSZ[role] || [1, 1, 1]; k = k || 1;
    return { w: q4(s[1] * q[0] * k), d: q4(Math.max(s[3] * q[1] * k, 5.5)), h: q4(Math.max(s[5] * q[2] * (k < 1 ? 0.95 : 1), 3.6)) };
  }
  function civicDoorY(b, y) { return b.sty === "stilt" ? y + 2.2 : b.sty === "dome" || b.sty === "camp" || b.sty === "fortress" ? y - 0.4 : y + 0.3; }
  function boardY(b) { return b.sty === "town" ? 2.75 : b.sty === "iron" ? 2.55 : b.sty === "dome" ? 3.0 : b.sty === "fortress" ? 2.8 : 2.35; }
  var CLINIC_ST = {};
  function CIVIC(mb, glow, b, y, st, tier) {
    var r = b.role, f = new Frame(b), w = b.w, d = b.d, h = b.h, fc = C(st.frame), tc = C(st.trim), lc = C(st.lamp), det = tier >= 1, seg = tier >= 2 ? 8 : 6, i, q;
    var dy = civicDoorY(b, y), fz = d / 2, y0 = y - 0.4, fy = b.sty === "stilt" ? y + 2.2 : y0, ox = b.sty === "stilt" ? 0.5 : 0, wood = C(0x8a6a45), dark = C(0x3a2a1c), metal = C(0x8a96a0), cloth = C(pick(st.roof, 0.5));
    if (r === "shrine") {   // small roofed shrine on a stone platform, a two-post gate in front, stone lanterns
      var sc = C(st.base), pc = C(0xb03a2a);
      pbox(mb, f, 0, y0, -0.4, w, 0.9, d - 0.8, sc);
      pbox(mb, f, 0, y0 + 0.9, -0.6, w - 1.2, h * 0.62, d - 2.4, C(pick(st.wall, 0.2)), true);
      gable(mb, f, 0, y0 + 0.9 + h * 0.62, -0.6, w - 1.2, d - 2.4, h * 0.5, C(st.roof[0]), C(pick(st.wall, 0.2)), 0.9);
      for (i = 0; i < 2; i++) pbox(mb, f, 0, y0 + i * 0.3, fz - 0.65 - (1 - i) * 0.45 + 0.2, 2.4, 0.3 + i * 0.3, 0.5, sc);   // steps
      door(mb, f, y0 + 0.9, d - 2.4 - 1.2, C(st.door), 1.3, 2.0);
      [-1, 1].forEach(function (s) { pbox(mb, f, s * 1.45, y0, fz + 0.55, 0.32, 3.4, 0.32, pc, true); });
      pbox(mb, f, 0, y0 + 2.75, fz + 0.55, 3.8, 0.25, 0.4, pc); pbox(mb, f, 0, y0 + 3.25, fz + 0.55, 4.3, 0.3, 0.5, C(0x2a1c16));
      [-1, 1].forEach(function (s) { pbox(mb, f, s * (w / 2 - 0.45), y0, fz - 1.0, 0.5, 0.9, 0.5, sc); pbox(mb, f, s * (w / 2 - 0.45), y0 + 0.9, fz - 1.0, 0.7, 0.5, 0.7, sc, true); glow.box(f.X(s * (w / 2 - 0.45), fz - 1.0), y0 + 1.0, f.Z(s * (w / 2 - 0.45), fz - 1.0), 0.36, 0.3, 0.36, 0, lc); pbox(mb, f, s * (w / 2 - 0.45), y0 + 1.4, fz - 1.0, 0.8, 0.2, 0.8, sc); });
      return;
    }
    var stB = st;
    if (r === "clinic") { stB = CLINIC_ST[b.sty]; if (!stB) { stB = {}; for (var k0 in st) stB[k0] = st[k0]; stB.wall = [0xf1f3ee, 0xeaeee6]; stB.trim = 0x5f9a8a; CLINIC_ST[b.sty] = stB; } }
    if (r === "bank") { stB = CLINIC_ST["bank" + b.sty]; if (!stB) { stB = {}; for (var k1 in st) stB[k1] = st[k1]; stB.wall = [st.base, st.curb]; CLINIC_ST["bank" + b.sty] = stB; } }
    HOUSE(mb, glow, b, y, stB, tier);
    // name board over the door (the text itself is a label MyCo's world shows when near)
    var bw = Math.min(w - 0.8, 3.4), by = dy + boardY(b);
    pbox(mb, f, 0, by, fz + 0.16, bw, 0.62, 0.1, dark, true);
    pbox(mb, f, 0, by + 0.07, fz + 0.22, bw - 0.24, 0.48, 0.04, C(0xe8dcbc), true);
    var sx = Math.min(w / 2 - 0.55, 2.4);   // side pieces sit clear of the door (|x| > 1.2)
    if (r === "armory") {
      [-1, 1].forEach(function (s) {
        pbox(mb, f, s * sx, fy + 0.4, fz + 0.42, 1.3, 0.12, 0.5, wood); pbox(mb, f, s * sx, fy + 0.4 + 1.5, fz + 0.42, 1.3, 0.1, 0.12, wood);
        for (var k2 = 0; k2 < 3; k2++) pbox(mb, f, s * sx - 0.45 + k2 * 0.45, fy + 0.4, fz + 0.42, 0.07, 2.1, 0.07, metal, true);
      });
      pbox(mb, f, 0, by + 0.75, fz + 0.18, 0.9, 0.9, 0.08, metal); pbox(mb, f, 0, by + 0.95, fz + 0.24, 0.5, 0.5, 0.06, C(0xb03a2a), true);
    } else if (r === "smith") {
      var lx = w / 2 + 1.35 + ox, ld = Math.min(d * 0.7, 4.2);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (p) { pbox(mb, f, lx + p[0] * 1.15, y0, p[1] * (ld / 2 - 0.15), 0.2, 2.9, 0.2, fc, true); });
      shed(mb, f, lx, y0 + 2.9, 0, 2.5, ld, 0.6, C(pick(st.roof, 0.3)), 0.1);
      pbox(mb, f, lx - 0.4, y0, -ld / 2 + 0.75, 1.2, 1.0, 1.0, C(0x4a4444)); glow.box(f.X(lx - 0.4, -ld / 2 + 0.75), y0 + 1.0, f.Z(lx - 0.4, -ld / 2 + 0.75), 0.8, 0.12, 0.6, b.ry, C(0xff8a3a));
      pbox(mb, f, lx + 0.4, y0, ld / 2 - 0.8, 0.45, 0.45, 0.45, C(0x2a2624)); pbox(mb, f, lx + 0.4, y0 + 0.45, ld / 2 - 0.8, 0.85, 0.3, 0.32, C(0x4a4a4e));
      pcyl(mb, f, -w / 2 + 1.0, y0 + h * 0.5, -d / 2 + 1.0, 0.55, 0.45, h * 0.5 + 3.2, 6, C(0x3a3634)); glow.box(f.X(-w / 2 + 1.0, -d / 2 + 1.0), y0 + h + 3.2, f.Z(-w / 2 + 1.0, -d / 2 + 1.0), 0.6, 0.2, 0.6, 0, C(0xff8a3a));
    } else if (r === "store" || r === "tools") {
      pbox(mb, f, 0, dy + 2.15, fz + 0.9, Math.min(w * 0.9, 5.2), 0.1, 1.6, r === "store" ? C(pick(st.roof, 0.65)) : C(0x3f5f8a));
      [-1, 1].forEach(function (s) {
        if (r === "store") { for (var k3 = 0; k3 < 2; k3++) crate(mb, f.X(s * (sx - k3 * 0.6), fz + 0.4), fy + 0.3, f.Z(s * (sx - k3 * 0.6), fz + 0.4), 0.5, b.ry, C([0xc0532b, 0x7cbf86, 0xe0a03a, 0x7fb6e0][(k3 + (s > 0 ? 2 : 0)) & 3])); }
        else { pbox(mb, f, s * sx, fy + 0.3, fz + 0.35, 1.1, 0.8, 0.5, wood); pbox(mb, f, s * sx, fy + 1.1, fz + 0.35, 0.9, 0.14, 0.3, C(0x8a96a0), false); pbox(mb, f, s * sx, dy + 0.9, fz + 0.12, 1.0, 1.2, 0.06, C(0xb03a2a), true); }
      });
    } else if (r === "inn") {
      var by2 = y0 + 0.7 + h * 0.52;
      if (b.sty !== "stilt" && b.sty !== "dome" && b.sty !== "camp" && b.sty !== "fortress") { pbox(mb, f, 0, by2, fz + 0.55, w * 0.86, 0.18, 1.1, wood); pbox(mb, f, 0, by2 + 0.18, fz + 1.05, w * 0.86, 0.7, 0.08, wood, true); }
      for (i = 0; i < 4; i++) { var lxx = -w * 0.36 + i * w * 0.24; if (Math.abs(lxx) < 0.9) continue; glow.box(f.X(lxx, fz + 0.3), dy + 2.05, f.Z(lxx, fz + 0.3), 0.32, 0.42, 0.32, 0, C(0xffb070)); }
      for (i = -1; i <= 1; i++) pbox(mb, f, i * 0.42, dy + 1.45, fz + 0.2, 0.38, 0.75, 0.03, C(0x3a4a7a), true);
    } else if (r === "food") {
      pbox(mb, f, 0, dy + 2.0, fz + 0.75, Math.min(w * 0.8, 4.6), 0.1, 1.4, C(0xc0532b));
      for (i = -1; i <= 1; i++) pbox(mb, f, i * 0.42, dy + 1.45, fz + 0.2, 0.38, 0.75, 0.03, C(0xf3ead2), true);
      [-1, 1].forEach(function (s) { pbox(mb, f, s * sx, fy + 0.3, fz + 0.45, 1.0, 0.75, 0.6, wood); pbox(mb, f, s * (sx - 0.25), fy + 0.3, fz + 1.05, 0.36, 0.45, 0.36, dark); pbox(mb, f, s * (sx + 0.25), fy + 0.3, fz + 1.05, 0.36, 0.45, 0.36, dark); glow.box(f.X(s * (sx + 0.5), fz + 0.25), dy + 1.9, f.Z(s * (sx + 0.5), fz + 0.25), 0.36, 0.5, 0.36, 0, C(0xff6a3a)); });
      pcyl(mb, f, w / 2 - 1.0, y0 + h, -d / 4, 0.22, 0.2, 2.2, 5, C(0x5a5048));
    } else if (r === "clinic") {
      [-1, 1].forEach(function (s) { pbox(mb, f, s * (w / 2 + 0.06), dy + 1.0, 0, 0.06, 1.6, 1.0, C(0x5f9a8a), true); });
      pbox(mb, f, 0, dy + 2.15, fz + 0.65, 2.6, 0.1, 1.2, C(0x5f9a8a));
      [-1, 1].forEach(function (s) { glow.box(f.X(s * 1.0, fz + 0.25), dy + 2.0, f.Z(s * 1.0, fz + 0.25), 0.3, 0.4, 0.3, 0, C(0xd8fff0)); });
    } else if (r === "dojo") {
      pbox(mb, f, 0, fy + 0.4, fz + 0.6, Math.min(w * 0.8, 9), 0.35, 1.2, wood);
      [-1, 1].forEach(function (s) { pcyl(mb, f, s * (w / 2 - 0.4), fy, fz + 0.8, 0.12, 0.1, h + 2.2, 5, fc, false); pbox(mb, f, s * (w / 2 - 0.4) - s * 0.5, fy + h - 0.2, fz + 0.8, 0.9, 2.4, 0.06, C(0x2a2a3a), true); glow.box(f.X(s * 1.6, fz + 0.9), dy + 2.1, f.Z(s * 1.6, fz + 0.9), 0.34, 0.44, 0.34, 0, lc); });
    } else if (r === "missions") {
      var mx = -sx;
      [-0.85, 0.85].forEach(function (o) { pbox(mb, f, mx + o, fy, fz + 0.55, 0.14, 2.6, 0.14, fc, true); });
      pbox(mb, f, mx, fy + 1.1, fz + 0.55, 2.0, 1.3, 0.1, wood); for (i = 0; i < 4; i++) pbox(mb, f, mx - 0.6 + (i % 2) * 1.2 + (i > 1 ? 0.15 : 0), fy + 1.25 + (i > 1 ? 0.55 : 0), fz + 0.62, 0.5, 0.4, 0.02, C(0xf3ead2), true);
      pbox(mb, f, mx, fy + 2.45, fz + 0.55, 2.3, 0.12, 0.4, C(pick(st.roof, 0.2)));
    } else if (r === "library") {
      pbox(mb, f, 0, y0 + h + 0.5, -d / 4, Math.min(w * 0.4, 3.2), 2.0, Math.min(d * 0.35, 3), stB === st ? C(pick(st.wall, 0.7)) : C(0xeeeee6), true);
      hip(mb, f, 0, y0 + h + 2.5, -d / 4, Math.min(w * 0.4, 3.2), Math.min(d * 0.35, 3), 1.2, C(st.roof[0]), 0.3);
      [-1, 1].forEach(function (s) { pbox(mb, f, s * sx, dy + 0.6, fz + 0.1, 0.9, 1.5, 0.06, C(0x2c4a63), true); });
    } else if (r === "bath") {
      pcyl(mb, f, -w / 2 + 1.0, y0, -d / 2 + 1.0, 0.45, 0.4, h + 3.4, 6, C(0x8b857a)); glow.box(f.X(-w / 2 + 1.0, -d / 2 + 1.0), y0 + h + 3.4, f.Z(-w / 2 + 1.0, -d / 2 + 1.0), 0.7, 0.5, 0.7, 0, C(0xeaf4ff));
      [-1, 1].forEach(function (s) { pcyl(mb, f, s * sx, fy + 0.3, fz + 0.6, 0.5, 0.55, 0.7, seg, wood); });
      for (i = -1; i <= 1; i++) pbox(mb, f, i * 0.42, dy + 1.45, fz + 0.2, 0.38, 0.75, 0.03, C(0x3f7fb0), true);
    } else if (r === "bank") {
      [-1, 1].forEach(function (s) { pbox(mb, f, s * 1.25, fy + 0.3, fz + 0.3, 0.55, 2.6, 0.55, C(st.curb)); });
      pbox(mb, f, 0, dy, fz + 0.15, 1.6, 2.3, 0.08, C(0x2a2624), true); for (i = 0; i < 3; i++) pbox(mb, f, 0, dy + 0.4 + i * 0.7, fz + 0.2, 1.62, 0.1, 0.04, metal, true);
    } else if (r === "stables") {
      var sl = -(w / 2 + 1.45 + ox), sd = Math.min(d * 0.8, 5);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (p) { pbox(mb, f, sl + p[0] * 1.25, y0, p[1] * (sd / 2 - 0.15), 0.2, 2.8, 0.2, fc, true); });
      shed(mb, f, sl, y0 + 2.8, 0, 2.7, sd, 0.6, C(pick(st.roof, 0.8)), 0.1);
      pcyl(mb, f, sl + 0.4, y0 + 0.3, -sd / 2 + 1.0, 0.7, 0.7, 0.9, 7, C(0xd8c070)); pbox(mb, f, sl - 0.5, y0 + 0.3, sd / 2 - 0.9, 0.6, 0.5, 1.4, wood);
      pbox(mb, f, sl + 0.4, y0 + 0.3, sd / 2 - 1.0, 0.6, 0.6, 0.6, C(0xd8c070));
    } else if (r === "barracks") {
      [-1, 1].forEach(function (s) { pcyl(mb, f, s * (w / 2 + 0.7), y0, fz - 0.3, 0.12, 0.1, h + 3, 5, fc, false); pbox(mb, f, s * (w / 2 + 0.7) + s * 0.5, y0 + h + 0.4, fz - 0.3, 1.0, 2.6, 0.06, cloth, true); });
      pbox(mb, f, sx, fy + 0.4, fz + 0.4, 1.4, 0.12, 0.5, wood); for (i = 0; i < 3; i++) pbox(mb, f, sx - 0.45 + i * 0.45, fy + 0.4, fz + 0.4, 0.07, 2.0, 0.07, metal, true);
      glow.box(f.X(-sx, fz + 0.3), dy + 2.0, f.Z(-sx, fz + 0.3), 0.34, 0.44, 0.34, 0, lc);
    }
  }

  /* ------------------------------------------------ m281c: interiors. One small room, built on demand from merged parts at a
     pocket (ox, oy, oz) away from the map, in the building's regional palette. Local frame: room centre at 0, floor at 0,
     the door in the middle of the front wall (+z). Furniture is axis-aligned and reserved box by box (never two in one
     spot, never in the door lane or on a counter's customer side); big pieces get colliders. */
  function Room(MBc, ox, oy, oz, W, D, H, tier) {
    this.full = new MBc(); this.glow = new MBc(); this.ox = ox; this.oy = oy; this.oz = oz; this.W = W; this.D = D; this.H = H; this.tier = tier;
    this.items = []; this.cols = []; this.spots = []; this.keep = []; this.drop = 0;
  }
  var RP = Room.prototype;
  RP.box = function (x, y, z, w, h, d, col, noTop) { this.full.box(this.ox + x, this.oy + y, this.oz + z, w, h, d, 0, col, noTop); };
  RP.cyl = function (x, y, z, r0, r1, h, seg, col, cap) { this.full.cyl(this.ox + x, this.oy + y, this.oz + z, r0, r1, h, seg, col, cap); };
  RP.ell = function (x, y, z, rx, ry, rz, seg, rings, col, half) { this.full.ell(this.ox + x, this.oy + y, this.oz + z, rx, ry, rz, seg, rings, col, half); };
  RP.gbox = function (x, y, z, w, h, d, col) { this.glow.box(this.ox + x, this.oy + y, this.oz + z, w, h, d, 0, col); };
  RP.down = function (x0, z0, x1, z1, y, col) {   // a quad facing down (ceilings)
    var o = this, a = [o.ox + x0, o.oy + y, o.oz + z0], b = [o.ox + x1, o.oy + y, o.oz + z0], c = [o.ox + x1, o.oy + y, o.oz + z1], d = [o.ox + x0, o.oy + y, o.oz + z1];
    this.full.quad(a, b, c, d, col);
  };
  RP.fits = function (x, z, hw, hd, y0, y1, floor) {
    if (Math.abs(x) + hw > this.W / 2 - 0.04 || Math.abs(z) + hd > this.D / 2 - 0.04) return false;
    if (floor) return true;
    var i, k;
    for (i = 0; i < this.keep.length; i++) { k = this.keep[i]; if (Math.abs(x - k.x) < hw + k.hw && Math.abs(z - k.z) < hd + k.hd) return false; }
    for (i = 0; i < this.items.length; i++) { k = this.items[i]; if (k.floor) continue; if (Math.abs(x - k.x) < hw + k.hw + 0.04 && Math.abs(z - k.z) < hd + k.hd + 0.04 && y0 < k.y1 - 0.01 && k.y0 < y1 - 0.01) return false; }
    return true;
  };
  /* reserve + draw one piece: draw(x, z) is called only when the box is free; col: give it a collider */
  RP.put = function (k, x, z, hw, hd, y0, y1, col, draw, floor) {
    if (!this.fits(x, z, hw, hd, y0, y1, floor)) { this.drop++; return false; }
    var it = { k: k, x: x, z: z, hw: hw, hd: hd, y0: y0, y1: y1, floor: floor ? 1 : 0, col: col ? 1 : 0 };
    this.items.push(it); if (col) this.cols.push({ x: x, z: z, hw: hw, hd: hd });
    draw.call(this, x, z); return true;
  };
  RP.keepClear = function (x, z, hw, hd) { this.keep.push({ x: x, z: z, hw: hw, hd: hd }); };
  /* the room shell: floor, walls (2 m thick, outside the room), ceiling, beams, windows, door, lamps; wall colliders */
  RP.shell = function (st, sty, ccol) {
    var W = this.W, D = this.D, H = this.H, T = 2, t = this.tier, stone = sty === "fortress" || sty === "iron" || sty === "snow" || sty === "dome";
    var wall = C(ccol || st.wall[0], sty === "fortress" ? 1.25 : 0.9), floor = stone ? C(st.pave, 0.75) : sty === "camp" ? C(0x8b7a5a) : C(0x9a7048, 0.9), beam = C(st.frame), trim = C(st.trim, 0.9);
    this.box(0, -0.6, 0, W + T * 2, 0.6, D + T * 2, floor);
    if (t >= 1) for (var px = -W / 2 + 0.9; px < W / 2 - 0.4; px += 0.9) this.box(px, 0, 0, 0.04, 0.012, D - 0.1, C(stone ? st.curb : 0x6a4a30, 0.8), false);
    this.box(0, -0.6, -D / 2 - T / 2, W + T * 2, H + 1.2, T, wall); this.box(0, -0.6, D / 2 + T / 2, W + T * 2, H + 1.2, T, wall);
    this.box(-W / 2 - T / 2, -0.6, 0, T, H + 1.2, D, wall); this.box(W / 2 + T / 2, -0.6, 0, T, H + 1.2, D, wall);
    this.down(-W / 2 - 0.01, -D / 2 - 0.01, W / 2 + 0.01, D / 2 + 0.01, H, C(sty === "camp" ? 0xd8c9a0 : st.frame, sty === "camp" ? 0.8 : 1.2));
    this.box(0, H + 0.6, 0, W + T * 2, 0.4, D + T * 2, wall);   // roof slab: the double-sided room is closed from every side
    // baseboards, corner posts, ceiling beams
    this.box(0, 0, -D / 2 + 0.03, W, 0.2, 0.06, beam, true); this.box(-W / 2 + 0.03, 0, 0, 0.06, 0.2, D, beam, true); this.box(W / 2 - 0.03, 0, 0, 0.06, 0.2, D, beam, true);
    this.box(-W / 4 - 0.4, 0, D / 2 - 0.03, W / 2 - 0.8, 0.2, 0.06, beam, true); this.box(W / 4 + 0.4, 0, D / 2 - 0.03, W / 2 - 0.8, 0.2, 0.06, beam, true);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { this.box(q[0] * (W / 2 - 0.12), 0, q[1] * (D / 2 - 0.12), 0.24, H, 0.24, beam, true); }, this);
    for (var bz = -D / 2 + 1.6; bz < D / 2 - 0.8; bz += 2.4) this.box(0, H - 0.28, bz, W, 0.28, 0.26, beam, true);
    if (sty !== "camp") this.box(0, H * 0.62, -D / 2 + 0.02, W - 0.4, 0.1, 0.04, trim, true);
    // windows (lit panes) on the side walls, a back window when the room is wide
    var gl = C(sty === "fortress" || sty === "iron" ? 0xffb070 : 0xcfe8ff, 0.85);
    for (var wz = -D / 2 + 1.6; wz < D / 2 - 1.4; wz += 2.6) { this.gbox(-W / 2 + 0.03, 1.3, wz, 0.04, 1.1, 0.9, gl); this.gbox(W / 2 - 0.03, 1.3, wz, 0.04, 1.1, 0.9, gl); this.box(-W / 2 + 0.06, 1.22, wz, 0.06, 0.08, 1.06, beam); this.box(W / 2 - 0.06, 1.22, wz, 0.06, 0.08, 1.06, beam); }
    // the door (front wall): frame, leaf, a mat inside, a lit gap under the leaf
    this.box(0, 0, D / 2 - 0.05, 1.5, 2.45, 0.08, beam, false); this.box(0, 0, D / 2 - 0.1, 1.2, 2.25, 0.08, C(st.door, 1.1), false);
    this.box(0.4, 1.0, D / 2 - 0.16, 0.08, 0.08, 0.06, C(0xd8c070)); this.gbox(0, 0.01, D / 2 - 0.12, 1.1, 0.04, 0.03, C(0xfff0c8));
    this.box(0, 0, D / 2 - 0.75, 1.4, 0.02, 0.9, C(pick(st.roof, 0.3), 0.8), false);
    // ceiling lamps
    var nl = Math.max(1, Math.round(W * D / 26)), lamp = C(st.lamp);
    for (var li = 0; li < nl; li++) { var lx = (li % 2 ? 1 : -1) * (nl > 1 ? W * 0.22 : 0), lz = -D / 2 + (Math.floor(li / 2) + 0.5) * D / Math.ceil(nl / 2) * 0.9; this.box(lx, H - 0.8, lz, 0.04, 0.8, 0.04, beam, true); this.gbox(lx, H - 1.25, lz, 0.42, 0.46, 0.42, lamp); }
    this.cols.push({ x: 0, z: -D / 2 - 1, hw: W / 2 + 2, hd: 1 }, { x: 0, z: D / 2 + 1, hw: W / 2 + 2, hd: 1 }, { x: -W / 2 - 1, z: 0, hw: 1, hd: D / 2 + 2 }, { x: W / 2 + 1, z: 0, hw: 1, hd: D / 2 + 2 });
    this.keepClear(0, D / 2 - 1.3, 0.95, 1.3);   // door lane
  };
  /* ---- furniture */
  var WOOD = 0x8a6440, DWOOD = 0x5a3a24, CLOTH = [0xc0532b, 0x3f7fb0, 0x5f9a5a, 0xe0a03a, 0x7a4a8a], GOODS = [0xc0532b, 0xe0a03a, 0x7cbf86, 0x7fb6e0, 0xf3ead2, 0xb07cff];
  RP.table = function (x, z, w, d, stools) {
    return this.put("table", x, z, w / 2, d / 2, 0, 0.78, true, function () {
      this.box(x, 0.7, z, w, 0.08, d, C(WOOD)); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { this.box(x + q[0] * (w / 2 - 0.1), 0, z + q[1] * (d / 2 - 0.1), 0.1, 0.7, 0.1, C(DWOOD), true); }, this);
      if (this.tier >= 1) { this.cyl(x - w * 0.2, 0.78, z, 0.12, 0.1, 0.12, 6, C(0xf3ead2)); this.cyl(x + w * 0.22, 0.78, z + 0.1, 0.07, 0.07, 0.22, 5, C(0x5f9a5a)); }
      if (stools) [[-1, 0], [1, 0]].forEach(function (q) { var sx = x + q[0] * (w / 2 + 0.38); if (this.fits(sx, z, 0.22, 0.22, 0, 0.5)) { this.items.push({ k: "stool", x: sx, z: z, hw: 0.22, hd: 0.22, y0: 0, y1: 0.5 }); this.cyl(sx, 0, z, 0.2, 0.2, 0.46, 6, C(DWOOD)); } }, this);
    });
  };
  RP.bed = function (x, z, alongX, sheet) {
    var hw = alongX ? 1.0 : 0.5, hd = alongX ? 0.5 : 1.0;
    return this.put("bed", x, z, hw, hd, 0, 0.62, true, function () {
      this.box(x, 0, z, hw * 2, 0.4, hd * 2, C(DWOOD)); this.box(x, 0.4, z, hw * 2 - 0.1, 0.16, hd * 2 - 0.1, C(sheet || 0xeee6d6));
      var px = alongX ? x - hw + 0.3 : x, pz = alongX ? z : z - hd + 0.3; this.box(px, 0.56, pz, alongX ? 0.4 : 0.8, 0.08, alongX ? 0.8 : 0.4, C(0xffffff));
      this.box(alongX ? x + 0.25 : x, 0.56, alongX ? z : z + 0.25, alongX ? hw * 2 - 0.7 : hw * 2 - 0.12, 0.05, alongX ? hd * 2 - 0.12 : hd * 2 - 0.7, C(pick(CLOTH, (x * 7.1 + z * 3.3) % 1 + (x * 7.1 + z * 3.3 < 0 ? 1 : 0)) || CLOTH[0]));
    });
  };
  RP.shelf = function (x, z, w, alongX, fill) {   // against a wall: alongX = runs along x (back / front wall)
    var hw = alongX ? w / 2 : 0.22, hd = alongX ? 0.22 : w / 2, H2 = Math.min(2.1, this.H - 1.4);
    return this.put("shelf", x, z, hw, hd, 0, H2, true, function () {
      this.box(x, 0, z, hw * 2, H2, hd * 2, C(DWOOD), false);
      if (this.tier >= 1) for (var r = 0; r < 3; r++) { var yy = 0.45 + r * (H2 - 0.5) / 3, n = Math.max(2, Math.round(w / 0.5)); for (var i = 0; i < n; i++) { var t = -w / 2 + (i + 0.5) * w / n; this.box(alongX ? x + t : x + (x > 0 ? -0.24 : 0.24), yy, alongX ? z + (z > 0 ? -0.24 : 0.24) : z + t, 0.26, 0.3, 0.12, C(fill ? fill[(i + r) % fill.length] : GOODS[(i + r * 2) % GOODS.length])); } }
    });
  };
  RP.counter = function (x, z, w, keeperCol) {   // a counter along x; the keeper stands behind it (-z side), customers in front
    var ok = this.put("counter", x, z, w / 2, 0.38, 0, 1.05, true, function () {
      this.box(x, 0, z, w, 0.98, 0.76, C(DWOOD)); this.box(x, 0.98, z, w + 0.12, 0.08, 0.86, C(WOOD));
      if (this.tier >= 1) for (var i = 0; i < 3; i++) this.box(x - w / 3 + i * w / 3, 1.06, z, 0.3, 0.22, 0.24, C(GOODS[i * 2]));
    });
    if (!ok) return null;
    this.keeper(x, z - 0.95, keeperCol);
    this.keepClear(x, z + 1.15, 0.8, 0.7);   // the customer's side stays open
    return { x: x, z: z + 1.0 };
  };
  RP.keeper = function (x, z, col) {   // a shopkeeper figure (no face, no symbols)
    if (!this.fits(x, z, 0.3, 0.3, 0, 1.8)) return false;
    this.items.push({ k: "keeper", x: x, z: z, hw: 0.3, hd: 0.3, y0: 0, y1: 1.85, col: 1 }); this.cols.push({ x: x, z: z, hw: 0.3, hd: 0.3 });
    this.cyl(x, 0, z, 0.3, 0.24, 1.3, 7, C(col || 0x3f5f8a)); this.ell(x, 1.52, z, 0.2, 0.24, 0.2, 7, 4, C(0xe8c4a0)); this.cyl(x, 1.62, z, 0.22, 0.12, 0.2, 7, C(0x2a2018));
    this.box(x, 0.9, z + 0.12, 0.62, 0.12, 0.2, C(col || 0x3f5f8a, 0.8));
    return true;
  };
  RP.rack = function (x, z, alongX) {   // weapon rack against a wall
    var hw = alongX ? 0.8 : 0.2, hd = alongX ? 0.2 : 0.8;
    return this.put("rack", x, z, hw, hd, 0, 2.0, true, function () {
      this.box(x, 0, z, hw * 2, 0.12, hd * 2, C(DWOOD)); this.box(x, 1.5, z, hw * 2, 0.1, hd * 2, C(DWOOD));
      for (var i = 0; i < 4; i++) { var t = -0.6 + i * 0.4; this.box(alongX ? x + t : x, 0.12, alongX ? z : z + t, 0.06, 1.85, 0.06, C(0x9aa4ac), true); this.box(alongX ? x + t : x, 1.86, alongX ? z : z + t, 0.12, 0.14, 0.04, C(0xd6dde3)); }
    });
  };
  RP.armor = function (x, z) {
    return this.put("armor", x, z, 0.32, 0.32, 0, 1.8, true, function () {
      this.box(x, 0, z, 0.6, 0.1, 0.6, C(DWOOD)); this.box(x, 0.1, z, 0.08, 1.2, 0.08, C(DWOOD), true); this.box(x, 0.95, z, 0.56, 0.6, 0.3, C(0x6a7480)); this.box(x, 1.55, z, 0.3, 0.26, 0.3, C(0x4a5460));
      this.box(x, 0.95, z, 0.7, 0.12, 0.34, C(0x8a96a0));
    });
  };
  RP.crate = function (x, z, s) { s = s || 0.6; return this.put("crate", x, z, s / 2, s / 2, 0, s, false, function () { this.box(x, 0, z, s, s, s, C(0x9a7a4e)); }); };
  RP.barrel = function (x, z) { return this.put("barrel", x, z, 0.4, 0.4, 0, 1.0, false, function () { this.cyl(x, 0, z, 0.38, 0.4, 1.0, 7, C(0x7a5a3a)); this.cyl(x, 0.5, z, 0.41, 0.41, 0.06, 7, C(0x4a4444), false); }); };
  RP.rug = function (x, z, w, d, col) { return this.put("rug", x, z, w / 2, d / 2, 0, 0.02, false, function () { this.box(x, 0, z, w, 0.018, d, C(col), false); this.box(x, 0.004, z, w - 0.3, 0.018, d - 0.3, C(col, 1.25), false); }, true); };
  RP.mat = function (x, z, w, d) { return this.put("mat", x, z, w / 2, d / 2, 0, 0.03, false, function () { var n = Math.max(1, Math.round(w / 1.8)); for (var i = 0; i < n; i++) this.box(x - w / 2 + (i + 0.5) * w / n, 0, z, w / n - 0.04, 0.03, d, C(i & 1 ? 0xc9c08a : 0xb8ae78), false); }, true); };
  RP.hearth = function (x, z, alongX, iron) {
    var hw = alongX ? 0.7 : 0.45, hd = alongX ? 0.45 : 0.7;
    return this.put("hearth", x, z, hw, hd, 0, this.H, true, function () {
      this.box(x, 0, z, hw * 2, 1.0, hd * 2, C(iron ? 0x2a2624 : 0x8b857a)); this.gbox(x + (alongX ? 0 : x > 0 ? -0.3 : 0.3), 0.25, z + (alongX ? z > 0 ? -0.3 : 0.3 : 0), alongX ? 0.8 : 0.3, 0.45, alongX ? 0.3 : 0.8, C(0xff8a3a));
      this.box(x, 1.0, z, hw * 1.4, this.H - 1.0, hd * 1.4, C(iron ? 0x3a3634 : 0x7d7468));
    });
  };
  RP.chest = function (x, z) { return this.put("chest", x, z, 0.45, 0.3, 0, 0.6, true, function () { this.box(x, 0, z, 0.9, 0.5, 0.6, C(DWOOD)); this.box(x, 0.5, z, 0.94, 0.1, 0.64, C(0x8a6a45)); this.box(x, 0.3, z + 0.31, 0.12, 0.14, 0.03, C(0xd8c070)); }); };
  RP.plant = function (x, z) { return this.put("plant", x, z, 0.3, 0.3, 0, 1.2, false, function () { this.cyl(x, 0, z, 0.26, 0.2, 0.42, 6, C(0xb0603a)); this.ell(x, 0.78, z, 0.34, 0.42, 0.34, 6, 3, C(0x5f9a5a)); }); };
  RP.bench = function (x, z, alongX, len) { len = len || 1.8; var hw = alongX ? len / 2 : 0.22, hd = alongX ? 0.22 : len / 2; return this.put("bench", x, z, hw, hd, 0, 0.48, true, function () { this.box(x, 0.36, z, hw * 2, 0.08, hd * 2, C(WOOD)); this.box(x - (alongX ? len / 2 - 0.15 : 0), 0, z - (alongX ? 0 : len / 2 - 0.15), 0.3, 0.36, 0.3, C(DWOOD)); this.box(x + (alongX ? len / 2 - 0.15 : 0), 0, z + (alongX ? 0 : len / 2 - 0.15), 0.3, 0.36, 0.3, C(DWOOD)); }); };
  RP.scroll = function (x, z, alongX, col) {   // hanging scroll on a wall (decor, no collider)
    this.box(x, 1.2, z, alongX ? 0.8 : 0.03, 1.4, alongX ? 0.03 : 0.8, C(0xf3ead2), true); this.box(x, 2.6, z, alongX ? 0.9 : 0.05, 0.06, alongX ? 0.05 : 0.9, C(col || DWOOD));
  };
  RP.spot = function (type, x, z, label, touch, act) { this.spots.push({ type: type, x: x, z: z, label: label, touch: touch, act: act || null }); this.keepClear(x, z, 0.45, 0.45); };

  var KCOL = { armory: 0x6a7480, smith: 0x4a3a2c, store: 0x3f7fb0, tools: 0x2a2a3a, inn: 0x7a4a8a, food: 0xc0532b, clinic: 0x5f9a8a, dojo: 0xeeeee6, missions: 0x3f5f8a,
    library: 0x5a4a8a, bath: 0x3f7fb0, bank: 0x8a6a2a, stables: 0x6a5034, shrine: 0xe8e2d2, barracks: 0x5a2420, hall: 0x8a2f22, shop: 0x5f9a5a };
  /* interior(b, sty-palette, tier, MB, ox, oy, oz) -> { full, glow, W, D, H, cols, items, spots, door, spawn, kind } */
  function interior(b, tier, MBc, ox, oy, oz) {
    var st = STY[b.sty] || STY.hamlet, role = b.t === "hall" ? "hall" : b.t === "shop" ? "shop" : b.t === "house" ? "home" : b.role || "home";
    var big = role === "hall" || role === "dojo" || role === "inn" || role === "barracks" || role === "bath" || role === "library";
    var W = q4(clamp(b.w - 0.6, big ? 9 : 6.2, role === "hall" ? 18 : 15)), D = q4(clamp(b.d - 0.6, big ? 8 : 5.8, 13)), H = q4(clamp(b.h * 0.85, 4.8, 6));
    if (b.sty === "stilt" || b.sty === "camp") { W = Math.max(W, 6.4); D = Math.max(D, 6); }
    var R = new Room(MBc, ox, oy, oz, W, D, H, tier), w2 = W / 2, d2 = D / 2, kc = KCOL[role] || 0x5a4a3a, sp, i;
    R.shell(st, b.sty, role === "clinic" ? 0xf1f3ee : null);
    var back = -d2 + 0.25, name = b.name || RLABEL[role] || "House";
    function sideRow(fn, step, from, to) { for (var z = from; z <= to; z += step) { fn(-w2 + 0.25, z, -1); fn(w2 - 0.25, z, 1); } }
    if (role === "home") {
      R.bed(-w2 + 0.6, -d2 + 1.05, false); R.chest(-w2 + 0.55, -d2 + 2.55 > d2 - 2.6 ? -d2 + 2.5 : -d2 + 2.5);
      R.shelf(w2 - 1.0, back, 1.4, true); R.hearth(-w2 + 0.5, Math.min(d2 - 2.9, 0.6), false, b.sty === "iron" || b.sty === "fortress");
      R.rug(0.6, -0.4, Math.min(3, W - 3), Math.min(2.2, D - 3), pick(CLOTH, 0.6)); R.table(0.8, -0.4, 1.3, 0.8, true);
      R.plant(w2 - 0.45, d2 - 0.5); R.plant(-w2 + 0.45, d2 - 0.5); R.scroll(0.2, -d2 + 0.03, true, kc);
      if (W >= 8) R.bed(w2 - 0.6, 0.4, false, 0xe0d8c4);
      R.spot("amb", 0, d2 - 2.0, "Rest a moment", "Rest", "home");
    } else if (role === "armory" || role === "smith" || role === "store" || role === "tools" || role === "shop") {
      sp = R.counter(0, -d2 + 1.7, Math.min(W * 0.5, 4.2), kc);
      if (role === "armory") { sideRow(function (x, z, s) { R.rack(x, z, false); }, 2.0, -d2 + 1.2, d2 - 2.4); R.armor(-w2 + 0.9, d2 - 1.2); R.armor(w2 - 0.9, d2 - 1.2); R.shelf(-w2 + 1.2, back, 1.6, true, [0x6a7480, 0x8a96a0, 0x4a5460]); R.shelf(w2 - 1.2, back, 1.6, true, [0x8a96a0, 0x6a7480]); }
      else if (role === "smith") { R.hearth(-w2 + 0.9, -d2 + 0.75, true, true); R.put("anvil", -w2 + 1.4, 0.3, 0.45, 0.25, 0, 0.95, true, function (x, z) { this.box(x, 0, z, 0.5, 0.5, 0.4, C(0x2a2624)); this.box(x, 0.5, z, 0.9, 0.35, 0.36, C(0x4a4a4e)); });
        R.put("trough", w2 - 0.6, 0.2, 0.35, 0.8, 0, 0.7, true, function (x, z) { this.box(x, 0, z, 0.7, 0.66, 1.6, C(DWOOD)); this.gbox(x, 0.6, z, 0.56, 0.04, 1.46, C(0x2f5f88)); });
        R.rack(w2 - 0.25, d2 - 2.6, false); R.barrel(-w2 + 0.6, d2 - 1.0); R.crate(w2 - 0.6, d2 - 0.8); R.shelf(w2 - 1.0, back, 1.2, true, [0x8a96a0, 0x4a4a4e]); }
      else { sideRow(function (x, z, s) { R.shelf(x, z, 1.6, false); }, 1.9, -d2 + 1.0, d2 - 2.2); R.shelf(w2 - 0.9, back, 1.2, true); R.shelf(-w2 + 0.9, back, 1.2, true); R.barrel(-w2 + 0.65, d2 - 0.75); R.crate(w2 - 0.6, d2 - 0.7); R.crate(w2 - 0.6, d2 - 1.45, 0.5);
        if (role === "tools") { R.put("case", -1.6, 0.2, 0.5, 0.35, 0, 1.0, true, function (x, z) { this.box(x, 0, z, 1.0, 0.85, 0.7, C(DWOOD)); this.gbox(x, 0.86, z, 0.9, 0.06, 0.6, C(0xcfe8ff)); }); R.put("case", 1.6, 0.2, 0.5, 0.35, 0, 1.0, true, function (x, z) { this.box(x, 0, z, 1.0, 0.85, 0.7, C(DWOOD)); this.gbox(x, 0.86, z, 0.9, 0.06, 0.6, C(0xcfe8ff)); }); } }
      if (sp) R.spot("shop", sp.x, sp.z, "Shop at " + name, "Shop", role);
    } else if (role === "inn" || role === "food") {
      sp = R.counter(-0.8, -d2 + 1.7, Math.min(W * 0.45, 4), kc);
      R.shelf(-0.8, back, Math.min(W * 0.4, 3.4), true, [0x5a8a5a, 0x8a3a2a, 0xe0a03a]);
      if (role === "inn") { R.put("stairs", w2 - 0.75, -d2 + 2.2, 0.7, 1.95, 0, H, true, function (x, z) { for (var k = 0; k < 9; k++) this.box(x, 0, z + 1.75 - k * 0.42, 1.3, (k + 1) * H / 9.5, 0.42, C(k & 1 ? WOOD : DWOOD)); this.box(x - 0.68, 0, z, 0.08, H, 3.9, C(DWOOD), true); });
        this.box && 0; R.down(w2 - 1.45, -d2 + 0.1, w2 - 0.05, -d2 + 1.5, H - 0.02, C(0x1a120c)); R.bench(-w2 + 0.4, d2 - 2.6, false, 1.6); }
      else { R.put("pot", -2.6 < -w2 + 1 ? -w2 + 0.8 : -2.6, -d2 + 0.55, 0.45, 0.35, 0, 1.4, true, function (x, z) { this.box(x, 0, z, 0.9, 0.8, 0.7, C(0x5a5048)); this.cyl(x, 0.8, z, 0.32, 0.36, 0.42, 8, C(0x3a3634)); this.gbox(x, 1.2, z, 0.5, 0.06, 0.5, C(0xffe0b0)); }); }
      for (i = 0; i < 3; i++) R.table(-w2 + 1.8 + i * Math.max(2.4, (W - 3.6) / 2), 0.8 + (i & 1) * 0.4, 1.0, 0.8, true);
      R.plant(-w2 + 0.45, d2 - 0.5); R.plant(w2 - 0.45, d2 - 0.5);
      if (sp) R.spot("amb", sp.x, sp.z, role === "inn" ? "Rest at " + name : "Order a bowl at " + name, role === "inn" ? "Rest" : "Eat", role);
    } else if (role === "clinic") {
      sideRow(function (x, z, s) { R.bed(x + (s < 0 ? 0.3 : -0.3), z, false, 0xffffff); }, 2.5, -d2 + 1.4, d2 - 2.6);
      R.shelf(w2 - 1.2, back, 1.8, true, [0xffffff, 0x5f9a8a, 0xd8fff0]); R.put("desk", -1.2, -d2 + 1.5, 0.7, 0.35, 0, 0.8, true, function (x, z) { this.box(x, 0, z, 1.4, 0.78, 0.7, C(WOOD)); this.box(x + 0.3, 0.78, z, 0.3, 0.2, 0.2, C(0xffffff)); });
      R.keeper(-1.2, -d2 + 0.65, kc); R.plant(-w2 + 0.45, d2 - 0.5);
      R.spot("amb", -1.2, -d2 + 2.5, "Get treated at " + name, "Heal", "clinic");
    } else if (role === "dojo") {
      R.mat(0, -0.3, W - 2.6, D - 3.4); sideRow(function (x, z, s) { R.rack(x, z, false); }, 2.6, -d2 + 1.5, d2 - 2.6);
      R.put("dais", 0, -d2 + 0.75, 1.6, 0.5, 0, 0.35, true, function (x, z) { this.box(x, 0, z, 3.2, 0.3, 1.0, C(WOOD)); }); R.scroll(-1.6, -d2 + 0.03, true, 0x2a2a3a); R.scroll(1.6, -d2 + 0.03, true, 0x2a2a3a);
      R.keeper(0, -d2 + 0.75 + 0.0, kc) || 0;
      R.spot("amb", 0, -d2 + 1.9, "Train with the master", "Train", "dojo");
      R.dummies = [[-1.8, 0.4], [1.8, 0.4]];
    } else if (role === "missions") {
      R.put("board", 0, -d2 + 0.15, Math.min(1.8, w2 - 0.6), 0.12, 0, 2.6, true, function (x, z) { var bw = Math.min(3.6, W - 1.2); this.box(x, 0.6, z, bw, 1.8, 0.2, C(DWOOD)); for (var k = 0; k < 8; k++) this.box(x - bw / 2 + 0.35 + (k % 4) * (bw - 0.7) / 3, 0.85 + Math.floor(k / 4) * 0.8, z + 0.11, 0.5, 0.6, 0.03, C(k % 3 ? 0xf3ead2 : 0xe8c48a), true); });
      R.put("desk", -w2 + 1.4, -0.6, 0.7, 0.35, 0, 0.8, true, function (x, z) { this.box(x, 0, z, 1.4, 0.78, 0.7, C(WOOD)); this.box(x, 0.78, z, 0.5, 0.06, 0.4, C(0xf3ead2)); }); R.keeper(-w2 + 1.4, -1.4, kc);
      R.bench(w2 - 0.5, 0.2, false, 2.0); R.shelf(w2 - 1.0, back, 1.2, true, [0xf3ead2, 0xe8c48a]); R.plant(-w2 + 0.45, d2 - 0.5);
      R.spot("missions", 0, -d2 + 1.2, "Read the Mission Board", "Missions");
    } else if (role === "library") {
      for (var lz = -d2 + 0.25; lz <= -d2 + 0.25; lz++) R.shelf(0, lz, Math.min(W - 1.4, 6), true, [0x7a4a2a, 0x5a4a8a, 0x8a3a2a, 0x3f5f8a]);
      sideRow(function (x, z, s) { R.shelf(x, z, 1.8, false, [0x7a4a2a, 0x5a4a8a, 0x3f5f8a]); }, 2.1, -d2 + 1.4, d2 - 2.4);
      R.table(-1.4, 0.4, 1.6, 0.9, true); R.table(1.6, 0.4, 1.6, 0.9, true); R.keeper(-w2 + 1.5, -d2 + 1.4, kc);
      R.spot("amb", 0, -d2 + 1.5, "Read a scroll at " + name, "Read", "library");
    } else if (role === "bath") {
      var pw = Math.min(W - 4.4, 6), pd = Math.min(D - 4.8, 4.2);
      R.put("pool", 0, -0.6, pw / 2, pd / 2, 0, 0.55, true, function (x, z) { this.box(x, 0, z, pw, 0.5, pd, C(0x8b857a)); this.gbox(x, 0.46, z, pw - 0.5, 0.05, pd - 0.5, C(0x6fb6c8)); if (this.tier >= 1) this.gbox(x, 1.2, z, pw * 0.4, 0.04, pd * 0.4, C(0xeef6ff, 0.6)); });
      R.bench(-w2 + 0.45, 0, false, 2.0); R.bench(w2 - 0.45, 0, false, 2.0); R.barrel(-w2 + 0.6, -d2 + 0.6); R.barrel(w2 - 0.6, -d2 + 0.6); R.shelf(0, back, 1.6, true, [0xffffff, 0xeef6ff]);
      R.spot("amb", 0, -0.6 + pd / 2 + 0.75, "Soak in the bath", "Soak", "bath");
    } else if (role === "bank") {
      sp = R.counter(0, -d2 + 1.8, Math.min(W * 0.6, 4.4), kc);
      if (sp) for (i = 0; i < 5; i++) R.box(-1.6 + i * 0.8, 1.06, -d2 + 1.8, 0.05, 1.1, 0.05, C(0x8a96a0), true);
      R.put("vault", 0, -d2 + 0.15, 0.9, 0.1, 0, 2.2, true, function (x, z) { this.box(x, 0, z, 1.8, 2.1, 0.2, C(0x4a4a4e)); this.cyl(x, 0.6, z + 0.1, 0.5, 0.5, 0.9, 10, C(0x8a96a0)); });
      R.chest(-w2 + 0.65, -d2 + 0.6); R.chest(w2 - 0.65, -d2 + 0.6); R.chest(-w2 + 0.65, d2 - 2.4); R.bench(w2 - 0.45, 0.6, false, 1.8);
      if (sp) R.spot("amb", sp.x, sp.z, "Talk to the vault keeper", "Talk", "bank");
    } else if (role === "stables") {
      sideRow(function (x, z, s) { R.put("stall", x - s * 0.95, z, 0.95, 0.06, 0, 1.3, true, function (xx, zz) { this.box(xx, 0, zz, 1.9, 1.2, 0.1, C(WOOD)); }); }, 2.4, -d2 + 1.0, d2 - 2.4);
      sideRow(function (x, z, s) { R.put("hay", x - s * 0.5, z + 1.2, 0.45, 0.45, 0, 0.9, false, function (xx, zz) { this.cyl(xx, 0, zz, 0.45, 0.45, 0.8, 7, C(0xd8c070)); }); }, 2.4, -d2 + 1.0, d2 - 3.6);
      R.put("trough", 0, -d2 + 0.5, 1.0, 0.3, 0, 0.6, true, function (x, z) { this.box(x, 0, z, 2.0, 0.55, 0.6, C(DWOOD)); this.gbox(x, 0.5, z, 1.8, 0.04, 0.45, C(0x2f5f88)); });
      R.keeper(1.8 < w2 - 1 ? 1.8 : 0.9, -d2 + 1.4, kc);
      R.spot("amb", 0, -d2 + 1.6, "Ask about carts", "Carts", "stables");
    } else if (role === "shrine") {
      R.put("altar", 0, -d2 + 0.55, 1.0, 0.4, 0, 1.2, true, function (x, z) { this.box(x, 0, z, 2.0, 0.9, 0.8, C(DWOOD)); this.box(x, 0.9, z, 2.1, 0.1, 0.9, C(0xb03a2a)); this.gbox(x - 0.6, 1.0, z, 0.08, 0.3, 0.08, C(0xffe0a0)); this.gbox(x + 0.6, 1.0, z, 0.08, 0.3, 0.08, C(0xffe0a0)); this.box(x, 1.0, z, 0.5, 0.35, 0.3, C(0xd8c070)); });
      R.put("lantern", -w2 + 0.6, -d2 + 0.6, 0.3, 0.3, 0, 1.5, true, function (x, z) { this.box(x, 0, z, 0.4, 1.0, 0.4, C(st.base)); this.gbox(x, 1.0, z, 0.34, 0.3, 0.34, C(0xffe0a0)); this.box(x, 1.3, z, 0.6, 0.15, 0.6, C(st.base)); });
      R.put("lantern", w2 - 0.6, -d2 + 0.6, 0.3, 0.3, 0, 1.5, true, function (x, z) { this.box(x, 0, z, 0.4, 1.0, 0.4, C(st.base)); this.gbox(x, 1.0, z, 0.34, 0.3, 0.34, C(0xffe0a0)); this.box(x, 1.3, z, 0.6, 0.15, 0.6, C(st.base)); });
      R.mat(0, 0.2, Math.min(W - 2.4, 3.6), Math.min(D - 3.4, 2.4)); R.scroll(-1.5, -d2 + 0.03, true, 0xb03a2a); R.scroll(1.5, -d2 + 0.03, true, 0xb03a2a);
      R.spot("amb", 0, -d2 + 1.5, "Pray at " + name, "Pray", "shrine");
    } else if (role === "barracks") {
      sideRow(function (x, z, s) { R.put("bunk", x + (s < 0 ? 0.3 : -0.3), z, 0.5, 1.0, 0, 2.0, true, function (xx, zz) { this.box(xx, 0, zz, 1.0, 0.4, 2.0, C(DWOOD)); this.box(xx, 0.4, zz, 0.9, 0.14, 1.9, C(0x8a8478)); this.box(xx, 1.3, zz, 1.0, 0.12, 2.0, C(DWOOD)); this.box(xx, 1.42, zz, 0.9, 0.14, 1.9, C(0x8a8478)); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { this.box(xx + q[0] * 0.45, 0, zz + q[1] * 0.95, 0.08, 1.9, 0.08, C(DWOOD), true); }, this); }); }, 2.4, -d2 + 1.5, d2 - 2.6);
      R.rack(0, back + 0.05, true); R.table(0, 0, 1.8, 1.0, true); R.keeper(1.6, -d2 + 1.2, kc);
      R.spot("amb", 0, -d2 + 1.5, "Talk to the guard captain", "Talk", "barracks");
    } else if (role === "hall") {
      R.put("dais", 0, -d2 + 1.0, Math.min(3, w2 - 1), 0.75, 0, 0.4, true, function (x, z) { this.box(x, 0, z, Math.min(6, W - 2), 0.35, 1.5, C(WOOD)); });
      R.keeper(0, -d2 + 1.0, kc); R.put("table", 0, 0.6, 0.6, Math.min(2.2, d2 - 2.6), 0, 0.8, true, function (x, z) { var L = Math.min(4.4, D - 5.2); this.box(x, 0.7, z, 1.2, 0.08, L, C(WOOD)); this.box(x, 0, z, 0.9, 0.7, L - 0.4, C(DWOOD), true); });
      sideRow(function (x, z, s) { R.bench(x + (s < 0 ? 0.25 : -0.25), z, false, 1.8); }, 2.6, -d2 + 2.0, d2 - 2.8);
      R.scroll(-2.2, -d2 + 0.03, true, kc); R.scroll(2.2, -d2 + 0.03, true, kc); R.plant(-w2 + 0.45, d2 - 0.5); R.plant(w2 - 0.45, d2 - 0.5);
      R.spot("amb", 0, -d2 + 2.3, "Speak with the village leader", "Talk", "hall");
    }
    R.spawn = { x: 0, z: d2 - 1.45 }; R.door = { x: 0, z: d2 - 0.2 };
    return { full: R.full, glow: R.glow, W: W, D: D, H: H, cols: R.cols, items: R.items, spots: R.spots, spawn: R.spawn, door: R.door, kind: role, name: name, dummies: R.dummies || null, drop: R.drop, keep: R.keep };
  }

  function PLAZA(mb, glow, kind, x, y, z, st, tier) {
    var seg = tier >= 2 ? 12 : 8, sc = C(st.curb), pc = C(st.base);
    if (kind === "fountain") { mb.cyl(x, y - 0.3, z, 4.6, 4.6, 1.1, seg, sc, false); mb.cyl(x, y - 0.3, z, 4.0, 4.0, 1.0, seg, C(0x5fa8c8)); mb.cyl(x, y + 0.6, z, 0.7, 0.5, 2.6, 7, pc); mb.cyl(x, y + 3.1, z, 1.6, 1.2, 0.4, 8, sc); glow.ell(x, y + 3.9, z, 0.6, 0.6, 0.6, 6, 2, C(0xbfe8ff)); }
    else if (kind === "well") { mb.cyl(x, y - 0.3, z, 1.6, 1.6, 1.2, seg, sc, false); mb.cyl(x, y - 0.3, z, 1.25, 1.25, 1.1, seg, C(0x24384c)); [-1, 1].forEach(function (q) { mb.box(x + q * 1.5, y - 0.3, z, 0.25, 3.1, 0.25, 0, C(st.frame)); }); mb.box(x, y + 2.8, z, 3.6, 0.2, 0.3, 0, C(st.frame)); mb.cyl(x, y + 2.9, z, 2.2, 0, 1.1, 4, C(st.roof[0])); }
    else if (kind === "brazier" || kind === "fire") { mb.cyl(x, y - 0.3, z, kind === "fire" ? 1.6 : 1.1, kind === "fire" ? 1.6 : 1.5, kind === "fire" ? 0.5 : 1.3, 8, kind === "fire" ? C(0x6d757c) : C(0x3a3634)); glow.ell(x, y + (kind === "fire" ? 0.3 : 1.0), z, 0.9, 1.1, 0.9, 6, 2, C(0xff9a4a), true); }
    else if (kind === "lightfount") {   // m281d: Firstlight's tiered Lightfount: low basin, raised bowl, a ring of four spouts, a dawn lantern on top
      var lc = C(0x6f9fca), gold = C(0xbfa56a);
      mb.cyl(x, y - 0.3, z, 5.0, 5.0, 0.8, seg + 4, sc, false); mb.cyl(x, y - 0.3, z, 4.4, 4.4, 0.72, seg + 4, C(0x5fa8c8));
      mb.cyl(x, y + 0.3, z, 1.2, 0.9, 1.4, 8, pc); mb.cyl(x, y + 1.6, z, 2.4, 1.4, 0.6, seg, sc, false); mb.cyl(x, y + 1.9, z, 2.0, 2.0, 0.32, seg, C(0x7cc4e0));
      for (var fq = 0; fq < 4; fq++) { var fa = fq * Math.PI / 2 + Math.PI / 4; mb.box(x + Math.cos(fa) * 3.2, y + 0.3, z + Math.sin(fa) * 3.2, 0.35, 0.9, 0.35, fa, gold); if (tier >= 1) glow.box(x + Math.cos(fa) * 2.6, y + 0.65, z + Math.sin(fa) * 2.6, 0.5, 0.18, 0.18, -fa, C(0xbfe8ff)); }
      mb.cyl(x, y + 2.2, z, 0.5, 0.4, 2.6, 7, pc); mb.cyl(x, y + 4.8, z, 1.1, 0.5, 0.5, 8, gold);
      glow.ell(x, y + 5.9, z, 0.75, 1.0, 0.75, 7, 3, C(0xffe3a0)); mb.cyl(x, y + 6.8, z, 0.9, 0, 0.9, 6, lc);
    }
    else if (kind === "pillar") { mb.cyl(x, y - 0.3, z, 1.4, 1.1, 5.5, 8, sc); glow.box(x, y + 5.2, z, 1.0, 1.0, 1.0, 0, C(0xbfe8ff)); }
    else if (kind === "anvil") { mb.box(x, y - 0.3, z, 3.2, 1.0, 3.2, 0.4, C(0x3a3634)); mb.box(x, y + 0.7, z, 1.0, 0.9, 0.8, 0.4, C(0x2a2624)); mb.box(x, y + 1.6, z, 2.4, 0.5, 0.9, 0.4, C(0x4a4444)); mb.cyl(x + 2.6, y - 0.3, z, 0.9, 1.2, 1.1, 7, C(0x2a2624)); glow.ell(x + 2.6, y + 0.8, z, 0.7, 0.5, 0.7, 6, 2, C(0xff8a3a), true); }
  }
  function PROP(mb, glow, p, y, st, tier) {
    var k = p.k, seg = tier >= 2 ? 7 : 5;
    if (k === "lamp") { mb.cyl(p.x, y - 0.3, p.z, 0.14, 0.11, 3.6, 5, C(st.frame), false); mb.box(p.x, y + 3.2, p.z, 0.6, 0.12, 0.6, 0, C(st.frame)); glow.box(p.x, y + 2.75, p.z, 0.42, 0.48, 0.42, 0, C(st.lamp)); return; }
    if (k === "crate") { crate(mb, p.x, y - 0.05, p.z, 0.9 * p.s, p.ry, C(0x9a7a4e)); if (p.s > 1.05) crate(mb, p.x, y - 0.05 + 0.9 * p.s, p.z, 0.7, p.ry + 0.4, C(0xa88a5a)); return; }
    if (k === "barrel") { barrel(mb, p.x, y - 0.05, p.z, C(0x7a5a3a), seg); return; }
    if (k === "bench") { mb.box(p.x, y + 0.35, p.z, 2.2, 0.12, 0.6, p.ry, C(st.frame)); mb.box(p.x, y - 0.1, p.z, 0.2, 0.45, 0.5, p.ry, C(st.frame)); return; }
    if (k === "cart") { mb.box(p.x, y + 0.5, p.z, 1.6, 0.6, 2.6, p.ry, C(0x8a6a45)); var cs = Math.cos(p.ry), sn = Math.sin(p.ry); [-1, 1].forEach(function (q) { var wx = p.x + q * 0.95 * cs, wz = p.z - q * 0.95 * sn; mb.box(wx, y, wz, 0.14, 1.1, 0.46, p.ry, C(0x4a3322)); mb.box(wx, y + 0.32, wz, 0.14, 0.46, 1.1, p.ry, C(0x4a3322)); }); return; }   // upright wheels on the ground
    if (k === "hay") { mb.cyl(p.x, y - 0.1, p.z, 0.8, 0.8, 1.0, 7, C(0xd8c070)); return; }
    if (k === "rack") { mb.box(p.x, y - 0.1, p.z, 2.6, 1.6, 0.2, p.ry, C(st.frame), true); mb.box(p.x, y + 1.4, p.z, 2.8, 0.15, 0.6, p.ry, C(0x8a8478)); return; }
    if (k === "pot") { mb.cyl(p.x, y - 0.1, p.z, 0.45, 0.3, 0.7, 6, C(0xb0603a)); return; }
    if (k === "net") { mb.box(p.x, y - 0.1, p.z, 0.12, 2.0, 0.12, 0, C(st.frame), true); mb.box(p.x + 1.4 * Math.cos(p.ry), y - 0.1, p.z - 1.4 * Math.sin(p.ry), 0.12, 2.0, 0.12, 0, C(st.frame), true); mb.box(p.x + 0.7 * Math.cos(p.ry), y + 0.6, p.z - 0.7 * Math.sin(p.ry), 1.4, 1.2, 0.04, p.ry, C(0x6a8a9a), true); return; }
    if (k === "boat") { mb.box(p.x, y - 0.2, p.z, 1.4, 0.6, 4.2, p.ry, C(0x6a5a48)); return; }
    if (k === "scrap") { mb.box(p.x, y - 0.1, p.z, 1.6, 0.7, 1.2, p.ry, C(0x7d8a8f)); mb.box(p.x + 0.4, y + 0.6, p.z, 1.0, 0.5, 0.8, p.ry + 0.6, C(0x9a5a3a)); return; }
    if (k === "ore") { mb.ell(p.x, y - 0.1, p.z, 0.9, 0.6, 0.8, 5, 2, C(0x5a4a44), true); glow.box(p.x, y + 0.35, p.z, 0.25, 0.2, 0.25, 0.5, C(0xff8a3a)); return; }
    if (k === "banner") { mb.cyl(p.x, y - 0.3, p.z, 0.12, 0.1, 6, 5, C(st.frame), false); mb.box(p.x + 0.5 * Math.cos(p.ry), y + 3.4, p.z - 0.5 * Math.sin(p.ry), 1.0, 2.4, 0.06, p.ry, C(pick(st.roof, p.s % 1)), true); return; }
    if (k === "garden") {   // crop rows inside a fenced plot (fence is separate)
      var f = new Frame(p), rows = Math.max(2, Math.round(p.d / 1.4)), soil = C(0x6a4a30), crop = C([0x7cbf86, 0x5f9a5a, 0xe0a03a, 0xc0532b][p.c & 3]);
      pbox(mb, f, 0, y - 0.25, 0, p.w, 0.3, p.d, soil);
      for (var r = 0; r < rows; r++) { var lz = -p.d / 2 + (r + 0.5) * p.d / rows; pbox(mb, f, 0, y + 0.05, lz, p.w - 0.6, tier >= 2 ? 0.45 : 0.3, 0.45, crop, false); }
      return;
    }
    if (k === "fence") {   // straight fence run from (x,z) to (x2,z2): posts + 2 rails
      var dx = p.x2 - p.x, dz = p.z2 - p.z, L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), n = Math.max(1, Math.round(L / 2.6)), fc = C(st.frame);
      for (var i = 0; i <= n; i++) { var t = i / n; mb.box(p.x + dx * t, y - 0.2, p.z + dz * t, 0.16, 1.3, 0.16, ry, fc, true); }
      mb.box(p.x + dx / 2, y + 0.45, p.z + dz / 2, 0.08, 0.1, L, ry, fc); mb.box(p.x + dx / 2, y + 0.9, p.z + dz / 2, 0.08, 0.1, L, ry, fc);
      return;
    }
    if (k === "yard") {   // training yard: sand pad, three posts with cross bars, a weapon rack at the back
      var fy2 = new Frame(p); pbox(mb, fy2, 0, y - 0.25, 0, p.w, 0.3, p.d, C(0xd8c9a0));
      for (var yi = 0; yi < 3; yi++) { var ypx = -p.w / 2 + 1.2 + yi * (p.w - 2.4) / 2; pbox(mb, fy2, ypx, y, 0.4, 0.3, 1.8, 0.3, C(0x8a6a45), true); pbox(mb, fy2, ypx, y + 1.2, 0.4, 0.9, 0.12, 0.14, C(0x5a3a24)); }
      pbox(mb, fy2, 0, y, -p.d / 2 + 0.45, Math.min(2.4, p.w - 1), 1.5, 0.2, C(st.frame), true);
      return;
    }
    if (k === "tree") {   // m281d street / plaza tree: trunk + two leaf blobs (tint by p.s)
      mb.cyl(p.x, y - 0.3, p.z, 0.28, 0.2, 3.0, 5, C(0x6a4a30)); var tc = C([0x6fae5f, 0x5f9a5a, 0x7cbf86, 0x8fbf5a][Math.round(p.s * 10) & 3]);
      mb.ell(p.x, y + 3.4, p.z, 2.0, 1.6, 2.0, seg, 3, tc, true); if (tier >= 1) mb.ell(p.x + 0.5, y + 4.6, p.z - 0.3, 1.3, 1.1, 1.3, seg, 2, tc, true); return;
    }
    if (k === "planter") { mb.box(p.x, y - 0.2, p.z, 1.3, 0.75, 1.3, p.ry, C(st.curb)); mb.ell(p.x, y + 0.65, p.z, 0.6, 0.45, 0.6, 5, 2, C([0xe0708a, 0xf0c040, 0xb080e0, 0xf09050][Math.round(p.s * 10) & 3]), true); return; }
    if (k === "flowerbed") {   // low stone curb around a strip of flowers
      var ff = new Frame(p); pbox(mb, ff, 0, y - 0.25, 0, 2.6, 0.55, 1.0, C(st.curb)); pbox(mb, ff, 0, y - 0.2, 0, 2.3, 0.6, 0.75, C(0x5a7a3a));
      for (var fi = 0; fi < 3; fi++) pbox(mb, ff, -0.8 + fi * 0.8, y + 0.4, 0, 0.55, 0.28, 0.5, C([0xe0708a, 0xf0c040, 0xffffff, 0xb080e0][(fi + Math.round(p.s * 10)) & 3]), true);
      return;
    }
    if (k === "notice") {   // town notice board: two posts, a roofed board, pinned papers
      var fn = new Frame(p); pbox(mb, fn, -1.3, y - 0.3, 0, 0.22, 2.9, 0.22, C(st.frame), true); pbox(mb, fn, 1.3, y - 0.3, 0, 0.22, 2.9, 0.22, C(st.frame), true);
      pbox(mb, fn, 0, y + 0.8, 0, 2.6, 1.5, 0.16, C(0x9a7a4e)); pbox(mb, fn, 0, y + 2.55, 0, 3.0, 0.22, 0.8, C(pick(st.roof, 0.2)));
      for (var ni = 0; ni < 4; ni++) pbox(mb, fn, -0.9 + ni * 0.6, y + 1.1 + (ni & 1) * 0.35, 0.1, 0.42, 0.55, 0.03, C(0xf4ecd8)); return;
    }
    if (k === "garland") {   // two poles across a street, a sagging line of lanterns and pennants above head height
      var fg = new Frame(p), L2 = p.L, hp = L2 / 2, pc2 = C(st.frame), nl = tier >= 2 ? 7 : 5;
      pbox(mb, fg, -hp, y - 0.3, 0, 0.2, 5.6, 0.2, pc2, true); pbox(mb, fg, hp, y - 0.3, 0, 0.2, 5.6, 0.2, pc2, true);
      for (var gi2 = 0; gi2 < nl; gi2++) {
        var tq = (gi2 + 0.5) / nl, lx = -hp + tq * L2, sag = 5.1 - Math.sin(tq * Math.PI) * 0.6;
        pbox(mb, fg, lx, y + sag, 0, L2 / nl + 0.02, 0.05, 0.05, pc2);
        if (gi2 & 1) glow.box(fg.X(lx, 0), y + sag - 0.45, fg.Z(lx, 0), 0.32, 0.4, 0.32, p.ry, C(st.lamp));
        else pbox(mb, fg, lx, y + sag - 0.55, 0, 0.5, 0.5, 0.04, C(gi2 % 4 ? 0xffffff : pick(st.roof, 0.4)), true);
      }
      return;
    }
    if (k === "windmill") {   // round stone mill, conical cap, four sails facing the town
      var fw = new Frame(p); mb.cyl(p.x, y - 0.4, p.z, 3.0, 2.3, 9.0, seg + 1, C(0xe9e4d6)); mb.cyl(p.x, y + 8.6, p.z, 2.7, 0, 2.6, seg + 1, C(pick(st.roof, 0.5)));
      pbox(mb, fw, 0, y - 0.3, 2.35, 1.2, 2.2, 0.2, C(st.frame)); pbox(mb, fw, 0, y + 7.6, 2.9, 0.5, 0.5, 0.9, C(st.frame));
      for (var wsq = 0; wsq < 4; wsq++) { var wa = wsq * Math.PI / 2 + 0.4, ca = Math.cos(wa), sa = Math.sin(wa); pbox(mb, fw, ca * 3.4, y + 7.85 + sa * 3.4, 3.35, 0.9 + Math.abs(sa) * 5.2, 0.9 + Math.abs(ca) * 5.2, 0.08, C(0xf4ecd8), true); }
      return;
    }
    if (k === "field") {   // crop field: soil and long rows
      var fq2 = new Frame(p), rows2 = Math.max(3, Math.round(p.d / 1.3)), cc = C([0xd8c070, 0x7cbf86, 0xe0a03a, 0x8fbf5a][p.c & 3]);
      pbox(mb, fq2, 0, y - 0.25, 0, p.w, 0.3, p.d, C(0x7a5a3a));
      for (var rr2 = 0; rr2 < rows2; rr2++) pbox(mb, fq2, 0, y + 0.05, -p.d / 2 + (rr2 + 0.5) * p.d / rows2, p.w - 0.6, tier >= 2 ? 0.5 : 0.35, 0.5, cc, false);
      return;
    }
    if (k === "barn") { var fb = new Frame(p); pbox(mb, fb, 0, y - 0.3, 0, p.w, 3.6, p.d, C(0xa0523a)); pbox(mb, fb, 0, y - 0.2, p.d / 2 + 0.02, 2.4, 2.8, 0.1, C(0x6a3a28)); mb.cyl(p.x, y + 3.3, p.z, Math.hypot(p.w, p.d) / 2 + 0.3, 0, 2.6, 4, C(0x6a6058)); return; }
    if (k === "statue") {   // abstract stone marker (no faces, no symbols)
      mb.box(p.x, y - 0.3, p.z, 2.2, 1.0, 2.2, p.ry, C(st.curb)); mb.cyl(p.x, y + 0.7, p.z, 0.6, 0.3, 4.2, 6, C(st.base)); mb.ell(p.x, y + 5.0, p.z, 0.7, 0.9, 0.7, 6, 2, C(st.base)); return;
    }
  }

  /* ------------------------------------------------ planner (m281 Phase B)
     Every object is reserved by its real footprint before the next one is tried: each shape is drawn once on its own,
     its triangles are boxed per height band (0-0.3, 0.3-2.1, 2.1-4.5, above) in its own frame, and the boxes go into a
     spatial hash (8 m cells). Streets, plazas and walkways are kept as centre lines with their drawn half width (curbs
     included). A building is only placed when its boxes are clear of every reserved box, every walking surface and the
     village edge, and when a walkway from its door to the street network fits; so the planner cannot produce overlaps. */
  var BND = [-1e9, 0.3, 2.1, 4.5, 1e9], HEAD = 2.1, SHP = {};
  function OBB(x, z, w, d, ry) { var cs = Math.cos(ry), sn = Math.sin(ry); return { x: x, z: z, hw: w / 2, hd: d / 2, ux: cs, uz: -sn, vx: sn, vz: cs, r: Math.sqrt(w * w + d * d) / 2, y0: -1, y1: 99 }; }
  function obbHit(a, b, m) { return partHit(a, b, m || 0); }
  function q4(v) { return Math.round(v * 4) / 4; }
  function clipY(poly, y, above) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length], ia = above ? a[1] >= y : a[1] <= y, ib = above ? b[1] >= y : b[1] <= y;
      if (ia) out.push(a);
      if (ia !== ib) { var t = (y - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t]); }
    }
    return out;
  }
  function partsLocal(p) {   // triangle soup drawn at the origin (ry 0, ground 0) -> boxes per height band
    var nb = BND.length - 1, acc = [], i, j, k;
    for (k = 0; k < nb; k++) acc.push({ n: 0, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, y0: 1e9, y1: -1e9, pts: [] });
    for (i = 0; i + 8 < p.length; i += 9) {
      var ymin = Math.min(p[i + 1], p[i + 4], p[i + 7]), ymax = Math.max(p[i + 1], p[i + 4], p[i + 7]), kin = -1;
      for (k = 0; k < nb; k++) if (ymin >= BND[k] && ymax <= BND[k + 1]) { kin = k; break; }
      if (kin >= 0) {   // fast path (m281c): the triangle sits inside one band, no clipping and no temp arrays
        var A0 = acc[kin];
        for (j = 0; j < 9; j += 3) { var qx0 = p[i + j], qy0 = p[i + j + 1], qz0 = p[i + j + 2]; A0.n++; if (qx0 < A0.x0) A0.x0 = qx0; if (qx0 > A0.x1) A0.x1 = qx0; if (qz0 < A0.z0) A0.z0 = qz0; if (qz0 > A0.z1) A0.z1 = qz0; if (qy0 < A0.y0) A0.y0 = qy0; if (qy0 > A0.y1) A0.y1 = qy0; A0.pts.push(qx0, qz0); }
        continue;
      }
      var tri = [[p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]]];
      for (k = 0; k < nb; k++) {
        var b0 = BND[k], b1 = BND[k + 1]; if (ymax < b0 || ymin > b1) continue;
        var poly = tri; if (ymin < b0) poly = clipY(poly, b0, true); if (poly.length && ymax > b1) poly = clipY(poly, b1, false);
        var A = acc[k];
        for (j = 0; j < poly.length; j++) { var q = poly[j]; A.n++; if (q[0] < A.x0) A.x0 = q[0]; if (q[0] > A.x1) A.x1 = q[0]; if (q[2] < A.z0) A.z0 = q[2]; if (q[2] > A.z1) A.z1 = q[2]; if (q[1] < A.y0) A.y0 = q[1]; if (q[1] > A.y1) A.y1 = q[1]; A.pts.push(q[0], q[2]); }
      }
    }
    var parts = [];
    for (k = 0; k < nb; k++) {
      var B = acc[k]; if (!B.n || B.y1 - B.y0 < 1e-4 && B.x1 - B.x0 < 1e-4) continue;
      var lcx = (B.x0 + B.x1) / 2, lcz = (B.z0 + B.z1) / 2, r2 = 0;
      for (j = 0; j < B.pts.length; j += 2) { var dx = B.pts[j] - lcx, dz = B.pts[j + 1] - lcz, d = dx * dx + dz * dz; if (d > r2) r2 = d; }
      parts.push({ cx: lcx, cz: lcz, hw: (B.x1 - B.x0) / 2 + 0.02, hd: (B.z1 - B.z0) / 2 + 0.02, r: Math.sqrt(r2) + 0.02, y0: B.y0, y1: B.y1 });
    }
    return parts;
  }
  /* a gate: its two posts and the arch are boxed apart (one box per band would close the road between the posts) */
  function splitX(p, cut) {
    var g = [[], [], []], i, q;
    for (i = 0; i + 8 < p.length; i += 9) { var mx = (p[i] + p[i + 3] + p[i + 6]) / 3, gi = mx < -cut ? 0 : mx > cut ? 2 : 1; for (q = 0; q < 9; q++) g[gi].push(p[i + q]); }
    return partsLocal(g[0]).concat(partsLocal(g[1]), partsLocal(g[2]));
  }
  /* the footprint of one object, drawn alone at the origin (cached per shape) */
  function shapeOf(kind, o, sty) {
    var key = kind + "|" + sty + "|" + (o.t || o.k || o.kind || "") + (o.role ? ":" + o.role : "") + "|" + [o.w, o.d, o.h, o.v, o.s, o.hw, o.L, o.sq ? 1 : 0].join(",");
    var S = SHP[key]; if (S) return S;
    var MBc = W.__slMap280Core && W.__slMap280Core.MB; if (!MBc) throw new Error("no MB");
    var Q = { v: { id: "shape", sty: sty, y: 0 }, bld: [], props: [], walls: [], gates: [], plaza: null }, c = {}, k2;
    for (k2 in o) c[k2] = o[k2];
    c.x = 0; c.z = 0; c.ry = 0;
    if (kind === "b") Q.bld.push(c);
    else if (kind === "p") { if (o.k === "fence") { c.z = -o.L / 2; c.x2 = 0; c.z2 = o.L / 2; } Q.props.push(c); }
    else if (kind === "g") Q.gates.push(c);
    else if (kind === "w") Q.walls.push({ x0: 0, z0: -o.L / 2, x1: 0, z1: o.L / 2, h: o.h });
    else if (kind === "z") Q.plaza = { kind: o.kind, x: 0, z: 0 };
    // round parts (cylinders, cones) are drawn world-aligned, so their box depends on the yaw: union the footprint drawn
    // at 12 yaws (7.5 degree steps), each turned back into the object's own frame
    var all = [], nr = kind === "b" || kind === "p" ? 12 : 1;
    for (var ri = 0; ri < nr; ri++) {
      var ry = ri * Math.PI / 24, cs = Math.cos(ry), sn = Math.sin(ry);
      if (Q.bld.length) Q.bld[0].ry = ry; else if (Q.props.length) Q.props[0].ry = ry; else break;
      if (Q.props.length && o.k === "fence") { Q.props[0].x = -sn * o.L / 2; Q.props[0].z = -cs * o.L / 2; Q.props[0].x2 = sn * o.L / 2; Q.props[0].z2 = cs * o.L / 2; }
      var Bm = build(Q, 3, MBc);
      [Bm.full, Bm.props, Bm.glow].forEach(function (m) { for (var i = 0; i + 2 < m.p.length; i += 3) { var x = m.p[i], z = m.p[i + 2]; all.push(x * cs - z * sn, m.p[i + 1], x * sn + z * cs); } });
    }
    if (!all.length) { var Bm0 = build(Q, 3, MBc); [Bm0.full, Bm0.props, Bm0.glow].forEach(function (m) { for (var i = 0; i < m.p.length; i++) all.push(m.p[i]); }); }
    var parts = kind === "g" ? splitX(all, (o.hw || 5.4) / 2) : o.k === "garland" ? splitX(all, o.L / 2 - 0.6) : partsLocal(all), F = -1e9, Bk = 1e9, Lx = 0, R0 = 0;
    parts.forEach(function (pp) { if (pp.y0 < HEAD) { F = Math.max(F, pp.cz + pp.hd); Lx = Math.max(Lx, Math.abs(pp.cx) + pp.hw); } Bk = Math.min(Bk, pp.cz - pp.hd); R0 = Math.max(R0, Math.hypot(pp.cx, pp.cz) + pp.r); });
    S = SHP[key] = { parts: parts, front: F, back: Bk, lat: Lx, rad: R0 };
    return S;
  }
  function place(S, x, z, ry) {   // shape boxes -> world parts
    var cs = Math.cos(ry), sn = Math.sin(ry), out = [];
    for (var i = 0; i < S.parts.length; i++) { var p = S.parts[i]; out.push({ x: x + p.cx * cs + p.cz * sn, z: z - p.cx * sn + p.cz * cs, ux: cs, uz: -sn, vx: sn, vz: cs, hw: p.hw, hd: p.hd, r: p.r, y0: p.y0, y1: p.y1 }); }
    return out;
  }
  function partHit(a, b, m) {
    if (a.y0 >= b.y1 - 0.02 || b.y0 >= a.y1 - 0.02) return false;
    var dx = b.x - a.x, dz = b.z - a.z, rr = a.r + b.r + m; if (dx * dx + dz * dz >= rr * rr) return false;
    var ax = [a.ux, a.uz, a.vx, a.vz, b.ux, b.uz, b.vx, b.vz];
    for (var i = 0; i < 8; i += 2) {
      var ux = ax[i], uz = ax[i + 1], d = Math.abs(dx * ux + dz * uz);
      var ra = a.hw * Math.abs(a.ux * ux + a.uz * uz) + a.hd * Math.abs(a.vx * ux + a.vz * uz);
      var rb = b.hw * Math.abs(b.ux * ux + b.uz * uz) + b.hd * Math.abs(b.vx * ux + b.vz * uz);
      if (d >= ra + rb + m) return false;
    }
    return true;
  }
  function segPt(px, pz, ax, az, bx, bz) { var dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 > 0 ? clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1) : 0, ex = px - ax - dx * t, ez = pz - az - dz * t; return Math.sqrt(ex * ex + ez * ez); }
  function segDist(px, pz, ax, az, bx, bz) { return segPt(px, pz, ax, az, bx, bz); }
  function segPartDist(ax, az, bx, bz, P) {   // 2D distance between a segment and a part box (0 when they cross)
    var cd = segPt(P.x, P.z, ax, az, bx, bz) - P.r; if (cd > 8) return cd;   // a lower bound: exact below 8 m
    var la0 = (ax - P.x) * P.ux + (az - P.z) * P.uz, la1 = (ax - P.x) * P.vx + (az - P.z) * P.vz, lb0 = (bx - P.x) * P.ux + (bz - P.z) * P.uz, lb1 = (bx - P.x) * P.vx + (bz - P.z) * P.vz;
    var hw = P.hw, hd = P.hd, t0 = 0, t1 = 1, dx = lb0 - la0, dz = lb1 - la1, pp = [-dx, dx, -dz, dz], qq = [la0 + hw, hw - la0, la1 + hd, hd - la1], inside = true;
    for (var i = 0; i < 4; i++) {
      if (pp[i] === 0) { if (qq[i] < 0) { inside = false; break; } }
      else { var t = qq[i] / pp[i]; if (pp[i] < 0) { if (t > t1) { inside = false; break; } if (t > t0) t0 = t; } else { if (t < t0) { inside = false; break; } if (t < t1) t1 = t; } }
    }
    if (inside) return 0;
    function pd(x, z) { var ex = Math.max(Math.abs(x) - hw, 0), ez = Math.max(Math.abs(z) - hd, 0); return Math.sqrt(ex * ex + ez * ez); }
    var d = Math.min(pd(la0, la1), pd(lb0, lb1)), cn = [-hw, -hd, hw, -hd, hw, hd, -hw, hd];
    for (i = 0; i < 8; i += 2) d = Math.min(d, segPt(cn[i], cn[i + 1], la0, la1, lb0, lb1));
    return Math.max(d, cd);
  }
  function boxGap(a, b) {   // separating gap between two boxes (negative when they overlap)
    var dx = b.x - a.x, dz = b.z - a.z, g = Math.sqrt(dx * dx + dz * dz) - a.r - b.r, ax = [a.ux, a.uz, a.vx, a.vz, b.ux, b.uz, b.vx, b.vz];
    for (var i = 0; i < 8; i += 2) {
      var ux = ax[i], uz = ax[i + 1], d = Math.abs(dx * ux + dz * uz);
      var ra = a.hw * Math.abs(a.ux * ux + a.uz * uz) + a.hd * Math.abs(a.vx * ux + a.vz * uz), rb = b.hw * Math.abs(b.ux * ux + b.uz * uz) + b.hd * Math.abs(b.vx * ux + b.vz * uz);
      if (d - ra - rb > g) g = d - ra - rb;
    }
    return g;
  }
  /* clearance between a part and a walking surface: a segment strip of half width ew, round where it joins the next
     segment of its line, flat (as drawn) at the line's two ends; or a disc */
  function surfD(s, p) {
    if (s.disc) return Math.max(0, Math.hypot(p.x - s.x, p.z - s.z) - p.r) - s.r;
    if (!s.fa && !s.fb) return segPartDist(s.ax, s.az, s.bx, s.bz, p) - s.ew;
    var L = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1e-6, ux = (s.bx - s.ax) / L, uz = (s.bz - s.az) / L, ca = s.fa ? Math.min(s.ew, L / 2) : 0, cb = s.fb ? Math.min(s.ew, L / 2) : 0;
    var dc = segPartDist(s.ax + ux * ca, s.az + uz * ca, s.bx - ux * cb, s.bz - uz * cb, p) - s.ew;
    var rect = { x: (s.ax + s.bx) / 2, z: (s.az + s.bz) / 2, ux: ux, uz: uz, vx: -uz, vz: ux, hw: L / 2, hd: s.ew, r: Math.hypot(L / 2, s.ew) };
    return Math.min(dc, boxGap(rect, p));
  }
  function segSeg(ax, az, bx, bz, cx2, cz2, dx2, dz2) {   // distance between two segments
    function cr(px, pz, qx, qz, rx, rz) { return (qx - px) * (rz - pz) - (qz - pz) * (rx - px); }
    var d1 = cr(ax, az, bx, bz, cx2, cz2), d2 = cr(ax, az, bx, bz, dx2, dz2), d3 = cr(cx2, cz2, dx2, dz2, ax, az), d4 = cr(cx2, cz2, dx2, dz2, bx, bz);
    if (d1 * d2 < 0 && d3 * d4 < 0) return 0;
    return Math.min(segPt(ax, az, cx2, cz2, dx2, dz2), segPt(bx, bz, cx2, cz2, dx2, dz2), segPt(cx2, cz2, ax, az, bx, bz), segPt(dx2, dz2, ax, az, bx, bz));
  }
  function Grid(G) { this.G = G; this.m = {}; }
  Grid.prototype.add = function (e, x, z, r) {
    var G = this.G, i0 = Math.floor((x - r) / G), i1 = Math.floor((x + r) / G), j0 = Math.floor((z - r) / G), j1 = Math.floor((z + r) / G);
    for (var i = i0; i <= i1; i++) for (var j = j0; j <= j1; j++) { var k = i * 100003 + j, l = this.m[k]; if (!l) l = this.m[k] = []; l.push(e); }
  };
  Grid.prototype.near = function (x, z, r, fn) {   // fn returns true to stop
    var G = this.G, i0 = Math.floor((x - r) / G), i1 = Math.floor((x + r) / G), j0 = Math.floor((z - r) / G), j1 = Math.floor((z + r) / G);
    for (var i = i0; i <= i1; i++) for (var j = j0; j <= j1; j++) { var l = this.m[i * 100003 + j]; if (l) for (var q = 0; q < l.length; q++) if (fn(l[q])) return true; }
    return false;
  };
  function lineDist(lines, x, z) {   // min (distance - half width) to any street / road (kept for callers)
    var best = 1e9;
    for (var i = 0; i < lines.length; i++) {
      var L = lines[i], p = L.pts;
      for (var j = 0; j + 3 < p.length; j += 2) { var d = segDist(x, z, p[j], p[j + 1], p[j + 2], p[j + 3]) - L.hw; if (d < best) best = d; }
    }
    return best;
  }
  function polyLen(p) { var s = 0; for (var j = 0; j + 3 < p.length; j += 2) s += Math.hypot(p[j + 2] - p[j], p[j + 3] - p[j + 1]); return s; }
  function at(p, s, out) {   // point + unit tangent at arc length s
    for (var j = 0; j + 3 < p.length; j += 2) {
      var dx = p[j + 2] - p[j], dz = p[j + 3] - p[j + 1], l = Math.hypot(dx, dz);
      if (s <= l || j + 4 >= p.length) { var t = l > 0 ? clamp(s / l, 0, 1) : 0; out[0] = p[j] + dx * t; out[1] = p[j + 1] + dz * t; out[2] = l > 0 ? dx / l : 1; out[3] = l > 0 ? dz / l : 0; return out; }
      s -= l;
    }
    return out;
  }
  function ringPts(cx, cz, r, n, a0) { var o = []; for (var i = 0; i <= n; i++) { var a = a0 + i / n * Math.PI * 2; o.push(cx + Math.cos(a) * r, cz + Math.sin(a) * r); } return o; }
  function angOf(x, z) { return Math.atan2(z, x); }
  function angDiff(a, b) { var d = Math.abs(a - b) % (Math.PI * 2); return d > Math.PI ? Math.PI * 2 - d : d; }

  /* v: { id, name, sty, x, z, y, r, rin, wall, excl: [[dx,dz,r]], paths: [[ax,az,bx,bz,w]] (offsets), hall, big }
     ctx: { roads: [{ pts, hw, e }] baked road pieces near the village, wg: [{ x, z }] Waygates inside its ring } */
  function plan(v, ctx) {
    ctx = ctx || {};
    var st = STY[v.sty], rnd = rng(hashStr(v.id) + 7), cx = v.x, cz = v.z, R = v.r, rin = v.rin || 0, area = rin > 0;
    var CORE = v.core || null, INNER = CORE ? -1 : rin, rinB = CORE ? CORE.inR : rin;   // m281d: a town core (Firstlight) is planned like any town, around the slice landmarks
    var P = { v: v, streets: [], bld: [], props: [], walls: [], cols: [], gates: [], signs: [], lines: [], walks: [], plazaR: 0, entries: [], pieces: [], doors: [], drop: { streets: 0, house: 0, garden: 0, prop: 0, lamp: 0 } };
    var lines = P.lines, i, j, k, uid = 0;
    var RS = new Grid(8), SFG = new Grid(16), SF = [];
    P.RS = RS; P.SFG = SFG; P.SF = SF;
    /* ---- walking surfaces */
    function addPiece(pts, hw, ew, kind, root) {
      var pc = { id: P.pieces.length, pts: pts, hw: hw, ew: ew, kind: kind, root: !!root, segs: [] };
      for (var q = 0; q + 3 < pts.length; q += 2) {
        var s = { ax: pts[q], az: pts[q + 1], bx: pts[q + 2], bz: pts[q + 3], ew: typeof ew === "function" ? ew(pts[q], pts[q + 1], pts[q + 2], pts[q + 3]) : ew, pc: pc.id, wid: null, fa: q === 0, fb: q + 4 >= pts.length };
        if (Math.hypot(s.bx - s.ax, s.bz - s.az) < 1e-6) continue;
        pc.segs.push(s); SF.push(s); SFG.add(s, (s.ax + s.bx) / 2, (s.az + s.bz) / 2, Math.hypot(s.bx - s.ax, s.bz - s.az) / 2 + s.ew);
      }
      P.pieces.push(pc); return pc;
    }
    function bakedEw(hw) { return function (ax, az, bx, bz) { var mx = (ax + bx) / 2, mz = (az + bz) / 2; return Math.hypot(mx - cx, mz - cz) < R - 2 ? hw + 0.4 : hw + 1.4; }; }
    (ctx.roads || []).forEach(function (r) { lines.push({ pts: r.pts, hw: r.hw, baked: 1 }); addPiece(r.pts, r.hw, bakedEw(r.hw), "road", 1); });
    (v.paths || []).forEach(function (p) { var pts = [cx + p[0], cz + p[1], cx + p[2], cz + p[3]]; lines.push({ pts: pts, hw: p[4] / 2, slice: 1 }); var spc = addPiece(pts, p[4] / 2, p[4] / 2, "slice", 1); if (p[5] && spc) spc.main = 1; });
    function sfNear(parts, skip) {   // min clearance of the parts below head height to every walking surface
      var best = 1e9;
      parts.forEach(function (p) {
        if (p.y0 >= HEAD) return;
        SFG.near(p.x, p.z, p.r + 4, function (s) {
          if (skip && skip(s)) return false;
          var d = surfD(s, p);
          if (d < best) best = d; return false;
        });
      });
      return best;
    }
    /* ---- reservation */
    function reserve(parts, kind, own, g) { parts.forEach(function (p) { RS.add({ p: p, k: kind, o: own, g: g }, p.x, p.z, p.r); }); }
    var BIG = { house: 1, shop: 1, hall: 1, stall: 1, tower: 1, lookout: 1, stand: 1, wall: 1, gate: 1, plaza: 1, waygate: 1, garden: 1, civic: 1 };
    function fits(parts, mBig, mSmall, own, okFn) {   // true when no reserved box is within the margin
      for (var q = 0; q < parts.length; q++) {
        var pa = parts[q];
        if (RS.near(pa.x, pa.z, pa.r + 4, function (e) {
          if (e.o === own || okFn && okFn(e)) return false;
          return partHit(pa, e.p, BIG[e.k] ? mBig : mSmall);
        })) return false;
      }
      return true;
    }
    function inBounds(parts, edge) {
      for (var q = 0; q < parts.length; q++) {
        var p = parts[q], dc = Math.hypot(p.x - cx, p.z - cz);
        if (dc + p.r > edge) return false;
        if (area && INNER >= 0 && dc - p.r < INNER + 1) return false;
        for (var e = 0; e < (v.excl || []).length; e++) { var E = v.excl[e]; if (Math.hypot(p.x - cx - E[0], p.z - cz - E[1]) < E[2] + p.r) return false; }
      }
      return true;
    }
    var EDGE = v.wall ? R - 2.6 : R + 2, EXTRA = [];
    /* ---- walkways: door -> nearest street, plaza or road */
    function stripPart(ax, az, bx, bz, hw) { var L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az), o = OBB((ax + bx) / 2, (az + bz) / 2, hw * 2, L, ry); o.y0 = 0; o.y1 = HEAD; return o; }
    function legFree(ax, az, bx, bz, hw, own, tpc) {
      if (Math.hypot(bx - ax, bz - az) < 0.05) return true;
      var sp = stripPart(ax, az, bx, bz, hw);
      if (!inBounds([sp], v.wall ? R - 2 : R + 4)) return false;
      if (RS.near(sp.x, sp.z, sp.r + 4, function (e) { return e.p.y0 < HEAD && partHit(sp, e.p, e.o === own ? 0 : 0.08); })) return false;
      for (var xq = 0; xq < EXTRA.length; xq++) if (EXTRA[xq].y0 < HEAD && partHit(sp, EXTRA[xq], 0)) return false;
      if (sfNear([sp], function (s) { return s.pc === tpc; }) < 0.03) return false;
      return true;
    }
    var NOSLICE = false;
    function route(dx, dz, nx, nz, own, hw) {
      var cands = [], seen = {};
      SFG.near(dx, dz, 30, function (s) {
        if (s.wid != null) return false;
        if (NOSLICE && !s.disc && s.pc >= 0 && P.pieces[s.pc] && P.pieces[s.pc].kind === "slice") return false;   // infill: real streets only
        var key = s.disc ? "d" : s.ax + "," + s.az + "," + s.bx; if (seen[key]) return false; seen[key] = 1;
        var qx, qz;
        if (s.disc) { var l = Math.hypot(dx - s.x, dz - s.z) || 1; qx = s.x + (dx - s.x) / l * 0.01; qz = s.z + (dz - s.z) / l * 0.01; }
        else { var ex = s.bx - s.ax, ez = s.bz - s.az, l2 = ex * ex + ez * ez, t = clamp(((dx - s.ax) * ex + (dz - s.az) * ez) / l2, 0, 1); qx = s.ax + ex * t; qz = s.az + ez * t; }
        cands.push({ s: s, d: Math.hypot(dx - qx, dz - qz) - (s.disc ? s.r : s.ew) });
        return false;
      });
      cands.sort(function (a, b) { return a.d - b.d; });
      var tries = [0, 1.6, 3.0, 4.6];
      for (var c = 0; c < cands.length && c < 10; c++) {
        var s = cands[c].s, ew = s.disc ? s.r : s.ew;
        if (cands[c].d > 26) break;
        for (var ti = 0; ti < tries.length; ti++) {
          var k2 = tries[ti], mx = dx + nx * k2, mz = dz + nz * k2, qx, qz;
          if (s.disc) { qx = s.x; qz = s.z; } else { var ex = s.bx - s.ax, ez = s.bz - s.az, l2 = ex * ex + ez * ez, t = clamp(((mx - s.ax) * ex + (mz - s.az) * ez) / l2, 0, 1); qx = s.ax + ex * t; qz = s.az + ez * t; }
          var wx = mx - qx, wz = mz - qz, wl = Math.hypot(wx, wz); if (wl < ew + 0.3) continue;
          wx /= wl; wz /= wl;
          var ux = -wx, uz = -wz, dot = ux * nx + uz * nz;
          if (k2 === 0 ? dot < 0.64 : dot < -0.1) continue;   // the door faces its walkway
          var fx = qx + wx * (ew + 0.1), fz = qz + wz * (ew + 0.1), enx = qx + wx * Math.max(0.2, ew - 0.5), enz = qz + wz * Math.max(0.2, ew - 0.5);
          if (k2 > 0 && !legFree(dx, dz, mx, mz, hw, own, s.pc)) continue;
          if (!legFree(mx, mz, fx, fz, hw, own, s.pc)) continue;
          var pts = k2 > 0 ? [dx, dz, mx, mz, enx, enz] : [dx, dz, enx, enz];
          return { pts: pts, pc: s.pc, disc: !!s.disc };
        }
      }
      return null;
    }
    function addWalk(r, hw, obj, kind) {
      var wid = v.id + ":w" + P.walks.length, pts = r.pts;
      P.walks.push({ pts: pts, hw: hw, wid: wid, kind: kind, to: r.pc });
      for (var q = 0; q + 3 < pts.length; q += 2) {
        var s = { ax: pts[q], az: pts[q + 1], bx: pts[q + 2], bz: pts[q + 3], ew: hw, pc: -1, wid: wid, fa: q === 0, fb: q + 4 >= pts.length };
        SF.push(s); SFG.add(s, (s.ax + s.bx) / 2, (s.az + s.bz) / 2, Math.hypot(s.bx - s.ax, s.bz - s.az) / 2 + hw);
      }
      if (obj) { obj.wid = wid; obj.door = [pts[0], pts[1]]; }
      P.doors.push({ kind: kind, wid: wid });
      return wid;
    }
    /* the rendered ground of every tier under the object's ground band stays level with the pad: nothing floats
       (ground more than 8 cm below its base) and nothing is half-buried (ground more than 40 cm above it) */
    function onPad(parts, yo) {   // yo: the object's own ground offset from the pad (m281d countryside pieces), else 0
      if (!ctx.ground) return true;
      yo = yo || 0;
      var ymin = 1e9, i, p; for (i = 0; i < parts.length; i++) if (parts[i].y0 - yo < ymin) ymin = parts[i].y0 - yo;
      for (i = 0; i < parts.length; i++) {
        p = parts[i]; if (p.y0 - yo > Math.max(ymin + 0.05, Math.min(0.25, ymin + 1.0))) continue;
        var hw = Math.min(p.hw, p.r), hd = Math.min(p.hd, p.r);
        for (var a = -1; a <= 1; a++) for (var b2 = -1; b2 <= 1; b2++) {
          var g = ctx.ground(p.x + a * hw * p.ux + b2 * hd * p.vx, p.z + a * hw * p.uz + b2 * hd * p.vz);
          if (g[0] - yo < p.y0 - yo - 0.06 || g[1] - yo > 0.4) return false;
        }
      }
      return true;
    }
    /* try one object: footprint clear, inside, off the streets, and a walkway from its door */
    function tryObj(kind, shapeKind, o, x, z, ry, opt) {
      var S = shapeOf(shapeKind, o, v.sty), parts = place(S, x, z, ry);
      if (!inBounds(parts, opt.edge || EDGE)) return null;
      if (sfNear(parts, opt.sfSkip) < (opt.sfm != null ? opt.sfm : 0.3)) return null;
      if (!onPad(parts)) return null;
      var own = "o" + (uid++);
      if (!fits(parts, opt.mb != null ? opt.mb : 0.8, opt.ms != null ? opt.ms : 0.15, own, opt.ok)) return null;
      var r = null;
      if (opt.walk) {
        var dz0 = opt.back ? S.back - 0.05 : S.front + 0.05, sgn = opt.back ? -1 : 1, cs = Math.cos(ry), sn = Math.sin(ry);
        var dx = x + dz0 * sn, dzz = z + dz0 * cs;
        EXTRA = parts; r = route(dx, dzz, sn * sgn, cs * sgn, own, opt.walk); EXTRA = [];
        if (!r && !opt.walkOptional) return null;
      }
      o.x = x; o.z = z; o.ry = ry; o.own = own;
      reserve(parts, kind, own, opt.g);
      if (r) addWalk(r, opt.walk, o, kind);
      return { o: o, S: S, parts: parts, own: own };
    }

    /* ---- entry angles: where each road crosses the village edge */
    var ent = [];
    (ctx.roads || []).forEach(function (r) {
      var p = r.pts;
      for (var q = 0; q + 3 < p.length; q += 2) {
        var d0 = Math.hypot(p[q] - cx, p[q + 1] - cz), d1 = Math.hypot(p[q + 2] - cx, p[q + 3] - cz);
        if ((d0 - R * 0.92) * (d1 - R * 0.92) <= 0) { var t = (R * 0.92 - d0) / ((d1 - d0) || 1); ent.push(angOf(p[q] + (p[q + 2] - p[q]) * t - cx, p[q + 1] + (p[q + 3] - p[q + 1]) * t - cz)); }
      }
    });
    P.entries = ent.slice();
    var plazaR = CORE ? CORE.plazaR : area || v.sty === "arena" ? 0 : v.sty === "camp" ? 9 : 12;
    P.plazaR = plazaR;
    var plazaPc = null;
    if (plazaR > 0) {
      plazaPc = { id: P.pieces.length, pts: [cx, cz], hw: plazaR, ew: plazaR + 1.2, kind: "plaza", root: false, segs: [] };
      var ds = { disc: 1, x: cx, z: cz, r: plazaR + 1.2, pc: plazaPc.id, wid: null }; plazaPc.segs.push(ds); SF.push(ds); SFG.add(ds, cx, cz, ds.r); P.pieces.push(plazaPc);
    }
    function exclHit(pts, m) { for (var q = 0; q + 3 < pts.length; q += 2) for (var e = 0; e < (v.excl || []).length; e++) { var E = v.excl[e]; if (segPt(cx + E[0], cz + E[1], pts[q], pts[q + 1], pts[q + 2], pts[q + 3]) < E[2] + m) return true; } return false; }
    if (CORE) coreStreets();
    function coreStreets() {   // m281d: radial streets from the plaza edge out past the inner ring, and two core rings (built below)
      var ms = [cx, cz + CORE.main[0], cx, cz + CORE.main[1]];   // the main street: on from the slice avenue through the Waygate arch to the south gate
      P.streets.push({ pts: ms, hw: 3.0, core: 1 }); lines.push({ pts: ms, hw: 3.0 }); addPiece(ms, 3.0, 3.4, "spoke", 0).main = 1;
      var angs = ent.slice().concat((CORE.radials || []).map(function (d) { return d * Math.PI / 180; }));
      CORE.ra = [];
      angs.forEach(function (a0) {
        for (var oq = 0; oq < 35; oq++) {
          var aa = a0 + (oq & 1 ? 1 : -1) * Math.ceil(oq / 2) * 0.035, sp = [];
          if (angDiff(aa, Math.PI / 2) < 0.3 || angDiff(aa, -Math.PI / 2) < 0.3) continue;   // the slice avenue is the main street there
          for (var kq = 0; kq <= 6; kq++) { var rr = plazaR + 0.6 + (CORE.radR - plazaR - 0.6) * kq / 6; sp.push(cx + Math.cos(aa) * rr, cz + Math.sin(aa) * rr); }
          if (exclHit(sp, 2.4)) continue;
          var bad = false; for (var qa = 0; qa < CORE.ra.length; qa++) if (angDiff(CORE.ra[qa], aa) < 0.3) bad = true; if (bad) continue;
          CORE.ra.push(aa); P.streets.push({ pts: sp, hw: 2.6, core: 1 }); lines.push({ pts: sp, hw: 2.6 }); addPiece(sp, 2.6, 3.0, "spoke", 0); break;
        }
      });
    }
    // spokes: fill the biggest gaps so there are 4 to 6 ways in
    var want = v.big ? 6 : R >= 70 ? 5 : 4, spokes = ent.slice();
    (v.paths || []).forEach(function (p) { spokes.push(angOf(p[2], p[3])); });
    if (CORE) CORE.ra.forEach(function (a) { spokes.push(a); });
    var guard = 0;
    while (spokes.length < want && guard++ < 12) {
      var cand = -1, best = -1;
      for (var a = 0; a < 48; a++) {
        var aa = a / 48 * Math.PI * 2 + 0.07, mind = 9;
        for (k = 0; k < spokes.length; k++) mind = Math.min(mind, angDiff(aa, spokes[k]));
        if (mind > best) { best = mind; cand = aa; }
      }
      if (best < 0.55) break;
      spokes.push(cand);
      var r0 = area ? rinB - 2 : Math.max(plazaR, 6), r1 = v.wall ? R - 1.5 : R + 4, sp = [];
      for (k = 0; k <= 4; k++) { var rr = r0 + (r1 - r0) * k / 4; sp.push(cx + Math.cos(cand) * rr, cz + Math.sin(cand) * rr); }
      while (sp.length > 4 && exclHit(sp, 3.2)) sp.length -= 2;   // stop short of a Waygate or landmark
      if (exclHit(sp, 3.2) || polyLen(sp) < 10) continue;
      P.streets.push({ pts: sp, hw: 2.4 }); lines.push({ pts: sp, hw: 2.4 }); addPiece(sp, 2.4, 2.8, "spoke", 0);
    }
    // rings
    var rings = CORE ? CORE.rings.concat([(rin + R) / 2]) : area ? [(rin + R) / 2] : R >= 72 ? [Math.max(plazaR + 13, R * 0.46), R * 0.8] : [Math.max(plazaR + 12, R * 0.55)];
    rings.forEach(function (rr, ri) {
      var n = Math.max(16, Math.round(rr * 2 * Math.PI / 9)), pts = ringPts(cx, cz, rr, n, rnd() * 0.3), cur = [], hw = ri === 0 ? 2.2 : 2.0;
      function flush() { if (cur.length >= 6) { P.streets.push({ pts: cur, hw: hw, ring: 1 }); lines.push({ pts: cur, hw: hw }); addPiece(cur, hw, hw + 0.4, "ring", 0); } cur = []; }
      for (k = 0; k < pts.length; k += 2) {
        var bad = false;
        for (j = 0; j < (v.excl || []).length; j++) { var e = v.excl[j]; if (Math.hypot(pts[k] - cx - e[0], pts[k + 1] - cz - e[1]) < e[2] + 4) bad = true; }
        if (bad) { flush(); continue; }
        if (cur.length >= 2 && exclHit([cur[cur.length - 2], cur[cur.length - 1], pts[k], pts[k + 1]], 3.0)) flush();
        cur.push(pts[k], pts[k + 1]);
      }
      flush();
    });
    /* ---- streets link every part of the village and join the main roads */
    function pieceTouch(A, B) {
      for (var a1 = 0; a1 < A.segs.length; a1++) for (var b1 = 0; b1 < B.segs.length; b1++) {
        var sa = A.segs[a1], sb = B.segs[b1], d;
        if (sa.disc && sb.disc) d = Math.hypot(sa.x - sb.x, sa.z - sb.z) - sa.r - sb.r;
        else if (sa.disc) d = segPt(sa.x, sa.z, sb.ax, sb.az, sb.bx, sb.bz) - sa.r - sb.ew * 0.5;
        else if (sb.disc) d = segPt(sb.x, sb.z, sa.ax, sa.az, sa.bx, sa.bz) - sb.r - sa.ew * 0.5;
        else d = segSeg(sa.ax, sa.az, sa.bx, sa.bz, sb.ax, sb.az, sb.bx, sb.bz) - Math.min(sa.ew, sb.ew);
        if (d < 0) return true;
      }
      return false;
    }
    function spread() { var ch = true; while (ch) { ch = false; P.pieces.forEach(function (A) { if (A.root || A.dead) return; for (var q = 0; q < P.pieces.length; q++) { var B = P.pieces[q]; if (B.root && !B.dead && pieceTouch(A, B)) { A.root = true; ch = true; return; } } }); } }
    function killPiece(A) {
      A.dead = true;
      for (var q = SF.length - 1; q >= 0; q--) if (SF[q].pc === A.id) SF.splice(q, 1);
      P.SFG = SFG = new Grid(16); SF.forEach(function (s) { if (s.disc) SFG.add(s, s.x, s.z, s.r); else SFG.add(s, (s.ax + s.bx) / 2, (s.az + s.bz) / 2, Math.hypot(s.bx - s.ax, s.bz - s.az) / 2 + s.ew); });
      for (var q2 = P.streets.length - 1; q2 >= 0; q2--) if (P.streets[q2].pts === A.pts) P.streets.splice(q2, 1);
      P.drop.streets++;
    }
    if (!(ctx.roads || []).length && !(v.paths || []).length) { if (plazaPc) plazaPc.root = true; else if (P.pieces.length) P.pieces[0].root = true; }
    spread();
    for (var pass = 0; pass < 4; pass++) {
      var orphan = P.pieces.filter(function (A) { return !A.root && !A.dead; });
      if (!orphan.length) break;
      orphan.forEach(function (A) {
        if (A.root) return;
        var bestC = null;
        var pts = A.kind === "plaza" ? [] : A.pts;
        if (A.kind === "plaza") for (var q = 0; q < 24; q++) { var aq = q / 24 * Math.PI * 2; pts.push(cx + Math.cos(aq) * (plazaR + 0.6), cz + Math.sin(aq) * (plazaR + 0.6)); }
        for (var q3 = 0; q3 < pts.length; q3 += 2) {
          var px = pts[q3], pz = pts[q3 + 1];
          P.pieces.forEach(function (B) {
            if (!B.root || B.dead) return;
            B.segs.forEach(function (s) {
              var qx, qz;
              if (s.disc) { var l = Math.hypot(px - s.x, pz - s.z) || 1; qx = s.x + (px - s.x) / l * (s.r - 0.6); qz = s.z + (pz - s.z) / l * (s.r - 0.6); }
              else { var ex = s.bx - s.ax, ez = s.bz - s.az, t = clamp(((px - s.ax) * ex + (pz - s.az) * ez) / (ex * ex + ez * ez), 0, 1); qx = s.ax + ex * t; qz = s.az + ez * t; }
              var d = Math.hypot(px - qx, pz - qz);
              if (d < 60 && (!bestC || d < bestC.d)) {
                var cpts = [px, pz, qx, qz];
                if (exclHit(cpts, 3.0) || Math.hypot((px + qx) / 2 - cx, (pz + qz) / 2 - cz) > (v.wall ? R - 2 : R + 4)) return;
                if (area && segPt(cx, cz, px, pz, qx, qz) < rinB + 2) return;
                bestC = { d: d, pts: cpts };
              }
            });
          });
        }
        if (bestC) { P.streets.push({ pts: bestC.pts, hw: 2.0, link: 1 }); lines.push({ pts: bestC.pts, hw: 2.0 }); var L2 = addPiece(bestC.pts, 2.0, 2.4, "link", 1); A.root = true; P.links = (P.links || 0) + 1; spread(); }
      });
    }
    P.pieces.forEach(function (A) { if (!A.root && !A.dead && A.kind !== "plaza") killPiece(A); });
    if (plazaPc && !plazaPc.root) plazaPc.root = true;   // a plaza with no street at all: it is the village's own centre
    /* ---- plaza feature */
    if (plazaR > 0) {
      var pk = CORE ? CORE.plaza : st.plaza;
      P.plaza = { kind: pk, x: cx, z: cz };
      if (pk !== "none") reserve(place(shapeOf("z", { kind: pk }, v.sty), cx, cz, 0), "plaza", "plaza");
    }
    /* ---- Waygates inside the ring: reserve their pad and pillars, walk to the street when no road reaches them */
    (ctx.wg || []).forEach(function (g) {
      var gp = [OBB(g.x, g.z, 6.2, 6.2, 0)]; gp[0].y0 = -1; gp[0].y1 = 7;
      reserve(gp, "waygate", "wg:" + g.id);
      var near = sfNear(gp);
      if (near < 1.2) { P.doors.push({ kind: "waygate", wid: "road" }); return; }
      var tx = cx - g.x, tz = cz - g.z, tl = Math.hypot(tx, tz) || 1, best2 = null;
      for (var q = 0; q < 8; q++) {
        var aq = Math.atan2(tx, tz) + (q & 1 ? 1 : -1) * Math.ceil(q / 2) * Math.PI / 4, nx = Math.sin(aq), nz = Math.cos(aq);
        var r = route(g.x + nx * 4.5, g.z + nz * 4.5, nx, nz, "wg:" + g.id, 1.0); if (r) { best2 = r; break; }
      }
      if (best2) addWalk(best2, 1.0, null, "waygate"); else P.doors.push({ kind: "waygate", wid: null });
    });
    /* ---- walls with gates where streets / roads cross, towers on the corners */
    if (v.wall) {
      var rw = R - 1.5, nseg = Math.max(18, Math.round(2 * Math.PI * rw / 11)), wh = v.sty === "fortress" ? 7 : v.sty === "timber" ? 3.2 : 4.2, isWall = [];
      for (k = 0; k < nseg; k++) {
        var a0 = k / nseg * Math.PI * 2, a1 = (k + 1) / nseg * Math.PI * 2;
        var x0 = cx + Math.cos(a0) * rw, z0 = cz + Math.sin(a0) * rw, x1 = cx + Math.cos(a1) * rw, z1 = cz + Math.sin(a1) * rw, L = Math.hypot(x1 - x0, z1 - z0);
        var wp = place(shapeOf("w", { k: "wall", L: q4(L), h: wh }, v.sty), (x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0));
        if (sfNear(wp) >= 0.1) { isWall[k] = { x0: x0, z0: z0, x1: x1, z1: z1, h: wh, parts: wp }; continue; }
        isWall[k] = null;
        // a street or road crosses this stretch: a gate centred on the crossing, posts clear of the road
        var placed = false;
        for (var gi = 0; gi < P.gates.length; gi++) if (angDiff(P.gates[gi].a, (a0 + a1) / 2) < 14 / rw) placed = true;
        if (placed) continue;
        var bestA = (a0 + a1) / 2, bestD = 1e9;
        for (var gq = -8; gq <= 8; gq++) { var ga = (a0 + a1) / 2 + gq / 8 * (a1 - a0) * 0.9, gx = cx + Math.cos(ga) * rw, gz = cz + Math.sin(ga) * rw, gd = sfNear([{ x: gx, z: gz, ux: 1, uz: 0, vx: 0, vz: 1, hw: 0.01, hd: 0.01, r: 0.01, y0: 0, y1: 1 }], function (s) { return s.wid != null; }); if (gd < bestD) { bestD = gd; bestA = ga; } }
        for (var ghw = 5.4; ghw <= 9.01 && !placed; ghw += 0.6) {
          for (var sh = 0; sh < 7 && !placed; sh++) {
            var ga2 = bestA + (sh & 1 ? 1 : -1) * Math.ceil(sh / 2) * 0.8 / rw, gx2 = cx + Math.cos(ga2) * rw, gz2 = cz + Math.sin(ga2) * rw;
            var G2 = { x: gx2, z: gz2, ry: -ga2 - Math.PI / 2, a: ga2, hw: ghw }, gp2 = place(shapeOf("g", { kind: "gate", hw: ghw }, v.sty), gx2, gz2, G2.ry);
            if (sfNear(gp2, function (s) { return s.wid != null; }) < 0.1) continue;
            if (!fits(gp2, 0.1, 0.1, "gate" + P.gates.length, function (e) { return e.k === "wall" || e.k === "tower" || e.k === "gate"; })) continue;
            reserve(gp2, "gate", "gate" + P.gates.length); P.gates.push(G2); placed = true;
          }
        }
        if (!placed) P.drop.gate = (P.drop.gate || 0) + 1;
      }
      // walls that would sit on a gate's road stay open; the rest are reserved
      for (k = 0; k < nseg; k++) {
        var w2 = isWall[k]; if (!w2) continue;
        if (!fits(w2.parts, 0.0, 0.0, "wall" + k, function (e) { return e.k === "wall" || e.k === "tower" || e.k === "gate"; })) { isWall[k] = null; continue; }
        reserve(w2.parts, "wall", "wall" + k); P.walls.push({ x0: w2.x0, z0: w2.z0, x1: w2.x1, z1: w2.z1, h: w2.h });
      }
      for (k = 0; k < nseg; k += 3) {
        if (!isWall[k] || !isWall[(k + nseg - 1) % nseg]) continue;
        var ta = k / nseg * Math.PI * 2, tb = { t: "tower", sty: v.sty, w: v.sty === "fortress" ? 5 : 3.6, d: 3.6, h: v.sty === "fortress" ? 11 : 7.5, v: 0, c: 0, sq: v.sty === "fortress" || v.sty === "iron" };
        var tr = tryObj("tower", "b", tb, cx + Math.cos(ta) * rw, cz + Math.sin(ta) * rw, ta, { edge: R + 4, sfm: 0.2, mb: 0.1, ms: 0.1, ok: function (e) { return e.k === "wall" || e.k === "gate"; } });
        if (tr) P.bld.push(tr.o);
      }
    }
    /* ---- leader's hall */
    var hallAng = 0, gapBest = -1;
    for (var ha = 0; ha < 24; ha++) { var hh = ha / 24 * Math.PI * 2 - Math.PI / 2, md = 9; for (k = 0; k < spokes.length; k++) md = Math.min(md, angDiff(hh, spokes[k])); if (md > gapBest) { gapBest = md; hallAng = hh; } }
    var hallW = v.sty === "fortress" ? 22 : v.big ? 20 : 16, hallD = v.sty === "fortress" ? 18 : v.big ? 14 : 12, hallH = v.sty === "fortress" ? 9 : v.big ? 8 : 6.5;
    if (v.sty === "camp") { hallW = 12; hallD = 9; hallH = 4.5; }
    if (v.hamlet) { hallW = 12; hallD = 9; hallH = 5.5; }
    function facing(x, z, tx, tz) { return Math.atan2(tx - x, tz - z); }
    function nearestSurf(x, z, maxD) {   // nearest point on a street / road / plaza (not a walkway)
      var best3 = null;
      SFG.near(x, z, maxD, function (s) {
        if (s.wid != null) return false;
        if (NOSLICE && !s.disc && s.pc >= 0 && P.pieces[s.pc] && P.pieces[s.pc].kind === "slice") return false;
        var qx, qz, d;
        if (s.disc) { var l = Math.hypot(x - s.x, z - s.z) || 1; qx = s.x + (x - s.x) / l * s.r; qz = s.z + (z - s.z) / l * s.r; d = l - s.r; }
        else { var ex = s.bx - s.ax, ez = s.bz - s.az, t = clamp(((x - s.ax) * ex + (z - s.az) * ez) / (ex * ex + ez * ez), 0, 1); qx = s.ax + ex * t; qz = s.az + ez * t; d = Math.hypot(x - qx, z - qz) - s.ew; }
        if (!best3 || d < best3.d) best3 = { d: d, x: qx, z: qz };
        return false;
      });
      return best3;
    }
    if (v.hall !== false) {
      var hb = { t: "hall", sty: v.sty, w: hallW, d: hallD, h: hallH, v: 0, c: 0, name: v.hallName || (v.hamlet ? v.name + " Elder's House" : st.hall), role: v.hamlet ? "elder" : "leader" }, hdone = null;
      for (var hr2 = (area ? rinB + hallD / 2 + 6 : plazaR + hallD / 2 + 4); hr2 < R - hallD / 2 - 2 && !hdone; hr2 += 2.5) {
        for (var hd = 0; hd < 24 && !hdone; hd++) {
          var hang = hallAng + (hd & 1 ? 1 : -1) * Math.ceil(hd / 2) * 0.14, hx = cx + Math.cos(hang) * hr2, hz = cz + Math.sin(hang) * hr2, hry = facing(hx, hz, cx, cz);
          if (area) { var ns = nearestSurf(hx, hz, 40); if (!ns) continue; hry = facing(hx, hz, ns.x, ns.z); }
          hdone = tryObj("hall", "b", hb, hx, hz, hry, { mb: 1.2, sfm: 0.6, walk: 1.2 });
          if (!hdone && !area) { var ns2 = nearestSurf(hx, hz, 40); if (ns2) hdone = tryObj("hall", "b", hb, hx, hz, facing(hx, hz, ns2.x, ns2.z), { mb: 1.2, sfm: 0.6, walk: 1.2 }); }
        }
      }
      if (hdone) P.bld.push(hdone.o); else P.drop.hall = 1;
    }
    /* ---- market stalls around the plaza (or along the ring in the big towns) */
    var stalls = CORE ? CORE.stalls : v.hamlet ? 2 : v.sty === "fortress" ? 3 : v.big ? 6 : v.sty === "camp" ? 3 : 5, sCount = 0;
    for (var sa = 0; sa < 40 && sCount < stalls; sa++) {
      var sAng = hallAng + Math.PI + (sa & 1 ? 1 : -1) * Math.ceil(sa / 2) * 0.26, sr = CORE ? plazaR + 5.8 : area ? rings[0] + 6.5 : plazaR + 4.6;
      if (CORE && (angDiff(sAng, Math.PI / 2) < 0.22 || angDiff(sAng, -Math.PI / 2) < 0.5)) continue;   // keep the main street and the Academy steps open
      var sx = cx + Math.cos(sAng) * sr, sz = cz + Math.sin(sAng) * sr, sry = facing(sx, sz, cx, cz);
      if (area && !CORE) sry += Math.PI;
      var so = tryObj("stall", "b", { t: "stall", sty: v.sty, w: 3.4, d: 2.4, h: 3, v: 0, c: rnd() }, sx, sz, sry, { mb: 0.6, sfm: 0.3, walk: 0.8 });
      if (so) { P.bld.push(so.o); sCount++; }
    }
    /* ---- town buildings (m281c): the full trade set in every village, a small set in hamlets. Each one sits on a
       street front near the centre (closest free spot first), faces the street and gets its own walkway; the same
       overlap-proof tryObj as every other building. A smaller size is tried when the full one fits nowhere. */
    P.civic = []; P.drop.civic = [];
    var civRoles = v.hamlet ? [(hashStr(v.id) & 1) ? "inn" : "food", "store", "shrine"] : ROLES.slice();
    if (!v.hamlet && v.sty === "camp") civRoles = ["armory", "smith", "store", "tools", "inn", "food", "clinic", "dojo", "missions", "library", "bath", "bank", "stables", "shrine", "barracks"];
    var cands = [];
    P.pieces.filter(function (A) { return !A.dead && A.kind !== "plaza" && A.kind !== "slice"; }).forEach(function (A) {
      var len = polyLen(A.pts), t4 = [0, 0, 0, 0];
      for (var s4 = 3; s4 < len - 3; s4 += 2.5) {
        at(A.pts, s4, t4); var dc4 = Math.hypot(t4[0] - cx, t4[1] - cz); if (dc4 > R + 2) continue;
        var ew4 = A.kind === "road" ? (dc4 < R - 2 ? A.hw + 0.4 : A.hw + 1.4) : A.ew;
        for (var sd4 = -1; sd4 <= 1; sd4 += 2) cands.push({ x: t4[0], z: t4[1], nx: -t4[3] * sd4, nz: t4[2] * sd4, ew: ew4, d: dc4 + (A.kind === "road" ? 6 : 0) });
      }
    });
    cands.sort(function (a, b) { return a.d - b.d; });
    civRoles.forEach(function (role, ri) {
      var done = null;
      for (var sz = 0; sz < 3 && !done; sz++) {
        var D4 = civicDims(st, role, [1, 0.85, 0.72][sz]);
        var co = { t: "civic", role: role, sty: v.sty, w: D4.w, d: D4.d, h: D4.h, v: CVAR[v.sty] || 0, c: 0.3, name: civicName(v, role) };
        var S4 = shapeOf("b", co, v.sty), tries = 0;
        for (var ci = 0; ci < cands.length && !done && tries < 260; ci++) {
          var cd = cands[ci]; if (cd.used) continue; tries++;
          var off4 = cd.ew + 1.4 + S4.front, bx4 = cd.x + cd.nx * off4, bz4 = cd.z + cd.nz * off4, ry4 = Math.atan2(-cd.nx, -cd.nz);
          done = tryObj("civic", "b", co, bx4, bz4, ry4, { mb: 1.0, sfm: 0.4, walk: 0.9 });
          if (done) { for (var cj = 0; cj < cands.length; cj++) if (Math.hypot(cands[cj].x - cd.x, cands[cj].z - cd.z) < S4.lat + 1.5) cands[cj].used = 1; }
        }
      }
      if (done) {
        P.bld.push(done.o); P.civic.push(done.o);
        if (role === "dojo") {   // training yard beside the hall: sand, posts, a rack
          var dS = shapeOf("b", done.o, v.sty), bcs4 = Math.cos(done.o.ry), bsn4 = Math.sin(done.o.ry);
          for (var ys = 0; ys < 4; ys++) {
            var yw = ys < 2 ? 8 : 6, yd = ys < 2 ? 6 : 5, sgy = ys & 1 ? -1 : 1, ylx = sgy * (dS.lat + 1.2 + yw / 2), ylz = dS.front - 0.8 - yd / 2;
            var yo = { k: "yard", w: yw, d: yd, s: 1 }, yx = done.o.x + ylx * bcs4 + ylz * bsn4, yz = done.o.z - ylx * bsn4 + ylz * bcs4;
            if (tryObj("yard", "p", yo, yx, yz, done.o.ry, { mb: 0.5, ms: 0.15, sfm: 0.3, walk: 0.7, walkOptional: 0 })) { P.props.push(yo); P.yard = 1; break; }
          }
        }
      } else P.drop.civic.push(role);
    });
    /* ---- houses along every street (both sides), shops first */
    var tmp = [0, 0, 0, 0], shops = CORE ? CORE.shops : v.big ? 3 : v.sty === "camp" ? 1 : 2, nHouse = 0, maxHouse = v.maxHouses || 60;
    var order = P.pieces.filter(function (A) { return !A.dead && A.kind !== "plaza" && (A.kind !== "slice" || CORE && A.main); });
    if (CORE) order.sort(function (A, B) { return (B.main ? 1 : 0) - (A.main ? 1 : 0); });   // m281d: the main street is lined first, so the spawn view is a street of fronts
    function q2(x) { return Math.round(x * 2) / 2; }   // m281c: half-metre sizes so the shape cache is shared by more houses
    function dims() { var s2 = st.size; return { w: q2(s2[0] + rnd() * (s2[1] - s2[0])), d: q2(s2[2] + rnd() * (s2[3] - s2[2])), h: q2(s2[4] + rnd() * (s2[5] - s2[4])) }; }
    var shopNm = 0;
    function houseObj(isShop, D) {
      var vv = (rnd() * 4) | 0;
      if (v.sty === "camp" && rnd() < 0.15) return { t: "lookout", sty: v.sty, w: 3.4, d: 3.4, h: 6, v: 0, c: q4(rnd()) };
      return { t: isShop ? "shop" : "house", name: isShop ? v.name + [" Trading Post", " Sundries", " Goods Shop"][(shopNm++) % 3] : undefined, sty: v.sty, w: D.w, d: D.d, h: q4(v.sty === "town" && vv !== 0 ? D.h * 1.35 : v.sty === "snow" && vv === 1 ? D.h * 1.4 : D.h), v: vv, c: rnd() };
    }
    order.forEach(function (A) {
      var pts = A.pts, len = polyLen(pts), s = 3;
      while (s < len - 3 && nHouse < maxHouse) {
        at(pts, s, tmp);
        var px = tmp[0], pz = tmp[1], nx = -tmp[3], nz = tmp[2], adv = 3, dc = Math.hypot(px - cx, pz - cz);
        if (dc > R + 2) { s += 6; continue; }
        var segEw = A.kind === "road" ? (dc < R - 2 ? A.hw + 0.4 : A.hw + 1.4) : A.ew;
        for (var side = -1; side <= 1; side += 2) {
          var isShop = shops > 0 && dc < (area ? rinB + (R - rinB) * 0.6 : R * 0.6) && v.sty !== "fortress";
          var D = dims(); if (A.main) { D.w = q2(Math.min(D.w, 5.5 + rnd() * 1.5)); D.d = q2(Math.min(D.d, 6 + rnd())); }   // m281d: narrow fronts pack the main street like a real high street
          var o = houseObj(isShop, D), S = shapeOf("b", o, v.sty), gap = A.main ? 1.0 + rnd() * 0.5 : 1.6 + rnd() * 0.8;
          var off = segEw + gap + S.front, hx2 = px + nx * side * off, hz2 = pz + nz * side * off, ry = Math.atan2(-nx * side, -nz * side);
          var res = tryObj(o.t, "b", o, hx2, hz2, ry, { mb: 1.0, sfm: 0.4, walk: 0.7 });
          if (res) { P.bld.push(o); if (o.t === "shop") shops--; if (o.t !== "lookout") nHouse++; adv = Math.max(adv, S.lat * 2 + 1.6 + rnd() * 2.2); }
        }
        s += A.main && adv === 3 ? 1.5 : adv;   // m281d: probe the main street finely so every free frontage gets a front
      }
    });
    /* ---- second pass: back-row houses on open ground, facing the nearest street */
    for (var bt = 0; bt < 220 && nHouse < maxHouse; bt++) {
      var ba = rnd() * Math.PI * 2, rmin = area ? rinB + 6 : plazaR + 12, br = rmin + rnd() * (R - rmin), bx = cx + Math.cos(ba) * br, bz = cz + Math.sin(ba) * br;
      var ns3 = nearestSurf(bx, bz, 30); if (!ns3 || ns3.d < 5 || ns3.d > 20) continue;
      var bo = houseObj(false, dims());
      var bres = tryObj(bo.t, "b", bo, bx, bz, facing(bx, bz, ns3.x, ns3.z), { mb: 1.4, sfm: 0.5, walk: 0.7 });
      if (bres) { P.bld.push(bo); nHouse++; }
    }
    /* ---- infill (m281c): find the biggest open patches left inside the footprint and put a house there (smaller
       sizes for smaller gaps), facing the nearest street with its own walkway; repeat until no patch fits one */
    var fillMax = CORE ? CORE.fill : v.hamlet ? 14 : 60, nFill = 0, edgeF = v.wall ? R - 4 : R - 2;
    function clearAt(x, z, lim) {
      var r = lim;
      RS.near(x, z, lim + 4, function (e) { var d = Math.hypot(e.p.x - x, e.p.z - z) - e.p.r; if (d < r) r = d; return r <= 0; });
      if (r > 0) SFG.near(x, z, lim + 4, function (s) { var d = s.disc ? Math.hypot(s.x - x, s.z - z) - s.r : segPt(x, z, s.ax, s.az, s.bx, s.bz) - s.ew; if (d < r) r = d; return r <= 0; });
      return r;
    }
    NOSLICE = true;
    var spotsF = [];
    for (var fx = cx - R; fx <= cx + R; fx += 3) for (var fz2 = cz - R; fz2 <= cz + R; fz2 += 3) {
      var dcF = Math.hypot(fx - cx, fz2 - cz); if (dcF > edgeF - 3 || dcF < (area ? rinB + 5 : plazaR + 4)) continue;
      if (exclHit([fx, fz2, fx, fz2], 4)) continue;
      spotsF.push({ x: fx, z: fz2, c: 0 });
    }
    for (var pass = 0; pass < 3 && nFill < fillMax; pass++) {
      spotsF.forEach(function (sp2) { sp2.c = clearAt(sp2.x, sp2.z, 16); });
      spotsF = spotsF.filter(function (sp2) { return sp2.c >= 3.4; });   // closed spots never open again
      var openF = spotsF.slice().sort(function (a, b) { return b.c - a.c; });
      var placedF = 0;
      for (var oi2 = 0; oi2 < openF.length && nFill < fillMax; oi2++) {
        var sp3 = openF[oi2]; if (clearAt(sp3.x, sp3.z, sp3.c) < 3.4) continue;
        var nsF = nearestSurf(sp3.x, sp3.z, 60); if (!nsF) continue;
        var Df = dims(), kf = Math.min(1, (sp3.c * 2 - 1.2) / Math.max(Df.w, Df.d));
        if (kf < 1) { Df.w = q2(Math.max(st.size[0] * 0.8, Df.w * kf)); Df.d = q2(Math.max(st.size[2] * 0.8, Df.d * kf)); }
        var fo = houseObj(false, Df), okF = null;
        for (var jit = 0; jit < 3 && !okF; jit++) {
          var jx = sp3.x + (jit ? (rnd() - 0.5) * 2 : 0), jz = sp3.z + (jit ? (rnd() - 0.5) * 2 : 0);
          okF = tryObj(fo.t, "b", fo, jx, jz, facing(jx, jz, nsF.x, nsF.z), { mb: 1.0, sfm: 0.4, walk: 0.7 });
        }
        if (okF) { P.bld.push(fo); nFill++; placedF++; }
      }
      if (!placedF) break;
    }
    NOSLICE = false;
    P.infill = nFill;
    /* ---- special pieces */
    if (v.sty === "arena") {   // spectator stands ring around the isle moat, open toward the Waygate path
      var gapA = v.gateDir ? Math.atan2(v.gateDir[1], v.gateDir[0]) : null;
      for (var si = 0; si < 14; si++) {
        var aS = si / 14 * Math.PI * 2; if (gapA != null && angDiff(aS, gapA) < 0.42) continue;
        var stx = cx + Math.cos(aS) * 58, stz = cz + Math.sin(aS) * 58;
        var sres = tryObj("stand", "b", { t: "stand", sty: v.sty, w: 22, d: 8, h: 5, v: 0, c: 0 }, stx, stz, facing(stx, stz, cx, cz), { mb: 0.6, sfm: 0.2, walk: 1.0, back: 1, walkOptional: 1, edge: R + 6 });
        if (sres) P.bld.push(sres.o);
      }
    }
    if (v.sty === "camp" || v.sty === "shanty") {
      for (var wt = 0; wt < 12 && P.bld.filter(function (b) { return b.t === "lookout"; }).length < 3; wt++) {
        var wa = rnd() * 6.283, wr = R * (0.7 + rnd() * 0.16), wx2 = cx + Math.cos(wa) * wr, wz2 = cz + Math.sin(wa) * wr, ns4 = nearestSurf(wx2, wz2, 30); if (!ns4) continue;
        var lres = tryObj("lookout", "b", { t: "lookout", sty: v.sty, w: 3.4, d: 3.4, h: 7, v: 0, c: 0 }, wx2, wz2, facing(wx2, wz2, ns4.x, ns4.z), { mb: 1.0, sfm: 0.4, walk: 0.7 });
        if (lres) P.bld.push(lres.o);
      }
    }
    /* ---- gardens beside houses, gate in the front fence, a path to the street */
    var gardenStyles = { town: 1, timber: 1, hamlet: 1, stilt: 1, snow: 1 };
    if (gardenStyles[v.sty]) {
      var nb = P.bld.length, gid = 0;
      for (i = 0; i < nb; i++) {
        var b = P.bld[i]; if (b.t !== "house" || rnd() > 0.5) continue;
        var bS = shapeOf("b", b, v.sty), gw = q4(4 + rnd() * 3), gd = q4(3 + rnd() * 2), sideG = rnd() < 0.5 ? -1 : 1, okG = false;
        for (var tryS = 0; tryS < 2 && !okG; tryS++, sideG = -sideG) {
          var lx = sideG * (bS.lat + 1.0 + gw / 2 + 0.3), lz = bS.front - 1.0 - gd / 2 - 0.3, bcs = Math.cos(b.ry), bsn = Math.sin(b.ry);
          var gx = b.x + lx * bcs + lz * bsn, gz = b.z - lx * bsn + lz * bcs;
          var gobj = { k: "garden", w: gw, d: gd, c: (rnd() * 4) | 0 }, fr = new Frame({ x: gx, z: gz, ry: b.ry });
          var W2 = gw / 2 + 0.3, D2 = gd / 2 + 0.3;
          var runs = [[-W2, -D2, W2, -D2], [W2, -D2, W2, D2], [-W2, D2, -W2, -D2], [W2, D2, 0.8, D2], [-0.8, D2, -W2, D2]];
          var gparts = place(shapeOf("p", gobj, v.sty), gx, gz, b.ry), fences = [];
          runs.forEach(function (rn) { var x1 = fr.X(rn[0], rn[1]), z1 = fr.Z(rn[0], rn[1]), x2 = fr.X(rn[2], rn[3]), z2 = fr.Z(rn[2], rn[3]), L = Math.hypot(x2 - x1, z2 - z1); fences.push({ k: "fence", x: x1, z: z1, x2: x2, z2: z2, L: q4(L), parts: place(shapeOf("p", { k: "fence", L: q4(L) }, v.sty), (x1 + x2) / 2, (z1 + z2) / 2, Math.atan2(x2 - x1, z2 - z1)) }); });
          var all = gparts.slice(); fences.forEach(function (f) { all = all.concat(f.parts); });
          if (!inBounds(all, EDGE) || sfNear(all) < 0.25) continue;
          var gown = "gd" + gid;
          if (!fits(all, 0.5, 0.15, gown)) continue;
          var dx3 = fr.X(0, D2 + 0.05), dz3 = fr.Z(0, D2 + 0.05), rG = (EXTRA = all, route(dx3, dz3, bsn, bcs, gown, 0.6)); EXTRA = [];
          if (!rG) continue;
          reserve(gparts, "garden", gown, gid); fences.forEach(function (f) { reserve(f.parts, "fence", gown, gid); });
          gobj.x = gx; gobj.z = gz; gobj.ry = b.ry; gobj.g = gid; P.props.push(gobj); addWalk(rG, 0.6, gobj, "garden");
          fences.forEach(function (f) { P.props.push({ k: "fence", x: f.x, z: f.z, x2: f.x2, z2: f.z2, g: gid }); });
          P.gardens = (P.gardens || 0) + 1; gid++; okG = true;
        }
        if (!okG) P.drop.garden++;
      }
    }
    /* ---- props against building sides: crates, barrels, carts, style extras */
    var extra = { stilt: ["net", "boat", "barrel"], iron: ["ore", "rack", "crate"], shanty: ["scrap", "barrel", "crate"], dome: ["pot", "pot", "crate"], timber: ["hay", "crate", "barrel"],
      town: ["crate", "barrel", "cart"], snow: ["crate", "rack", "barrel"], hamlet: ["hay", "barrel", "crate"], fortress: ["rack", "barrel", "crate"], camp: ["crate", "barrel", "rack"], arena: ["rack", "barrel", "crate"] }[v.sty];
    var nb2 = P.bld.length;
    for (i = 0; i < nb2; i++) {
      var bb = P.bld[i]; if (bb.t === "stand" || bb.t === "stall" || bb.t === "tower") continue;
      var bS2 = shapeOf("b", bb, v.sty), nProps = bb.t === "hall" ? 4 : rnd() < 0.55 ? 1 + ((rnd() * 2) | 0) : 0, bc2 = Math.cos(bb.ry), bs2 = Math.sin(bb.ry);
      for (k = 0; k < nProps; k++) {
        var kk = extra[(rnd() * extra.length) | 0], po = { k: kk, s: Math.round((0.8 + rnd() * 0.5) * 20) / 20 }, pS = shapeOf("p", po, v.sty);
        var sd = rnd() < 0.5 ? -1 : 1, lx2 = sd * (bS2.lat + 0.35 + pS.rad), lz2 = bS2.back + 0.6 + rnd() * Math.max(0.1, bS2.front - bS2.back - 2.4), pry = bb.ry + (rnd() - 0.5);
        var qx = bb.x + lx2 * bc2 + lz2 * bs2, qz = bb.z - lx2 * bs2 + lz2 * bc2;
        var pr2 = tryObj(kk, "p", po, qx, qz, pry, { mb: 0.15, ms: 0.15, sfm: 0.25 });
        if (pr2) P.props.push(po); else P.drop.prop++;
      }
    }
    /* ---- lamps along streets (on the verge, clear of doors and walkways), benches + banners at the plaza */
    var lampStep = CORE && CORE.lampStep ? CORE.lampStep : v.sty === "camp" ? 26 : 17;
    order.forEach(function (A) {
      var len = polyLen(A.pts), side = 1;
      for (var s2 = 6; s2 < len; s2 += lampStep) {
        at(A.pts, s2, tmp); var dcl = Math.hypot(tmp[0] - cx, tmp[1] - cz); if (dcl > R - 3 || dcl < (area ? rinB + 2 : plazaR + 2)) continue;
        var segEw2 = A.kind === "road" ? A.hw + 0.4 : A.ew, placedL = false;
        for (var ls2 = 0; ls2 < 2 && !placedL; ls2++, side = -side) {
          for (var sl = 0; sl < 3 && !placedL; sl++) {
            at(A.pts, s2 + sl * 2.2, tmp);
            var lx3 = tmp[0] - tmp[3] * side * (segEw2 + 0.4), lz3 = tmp[1] + tmp[2] * side * (segEw2 + 0.4), lo = { k: "lamp", s: 1 };
            if (tryObj("lamp", "p", lo, lx3, lz3, 0, { mb: 0.25, ms: 0.15, sfm: 0.08 })) { P.props.push(lo); placedL = true; }
          }
        }
        side = -side;
        if (!placedL) P.drop.lamp++;
      }
    });
    if (CORE) coreDecor();
    if (plazaR > 0 && !CORE) {
      for (k = 0; k < 4; k++) {
        var ba2 = hallAng + Math.PI / 4 + k * Math.PI / 2, bx2 = cx + Math.cos(ba2) * (plazaR - 2.2), bz2 = cz + Math.sin(ba2) * (plazaR - 2.2), bo2 = { k: "bench", s: 1 };
        if (tryObj("bench", "p", bo2, bx2, bz2, facing(bx2, bz2, cx, cz) + Math.PI / 2, { mb: 0.3, ms: 0.15, sfm: 0.1, edge: R, sfSkip: function (s) { return s.disc; } })) P.props.push(bo2);
      }
    }
    ent.forEach(function (a, q) {
      for (var t3 = 0; t3 < 5; t3++) {
        var aa2 = a + (t3 & 1 ? 1 : -1) * (0.1 + Math.ceil(t3 / 2) * 0.05), gx4 = cx + Math.cos(aa2) * (R - 7), gz4 = cz + Math.sin(aa2) * (R - 7), bo3 = { k: "banner", s: Math.round(q * 0.37 * 100) / 100 };
        if (tryObj("banner", "p", bo3, gx4, gz4, aa2, { mb: 0.3, ms: 0.15, sfm: 0.2 })) { P.props.push(bo3); break; }
      }
    });
    /* ---- m281d: the Firstlight core: plaza furniture, street trees and planters, lantern garlands across the streets,
       market extras by the stalls, and the farms outside the south gate (fields, a barn, the windmill) */
    function coreDecor() {
      var keep = INNER, own0 = function (s) { return s.disc; }, nP = 0;
      function put(o, x, z, ry, opt) { o.keep = 1; var r = tryObj(o.k, "p", o, x, z, ry, opt); if (r) { P.props.push(o); nP++; } return r; }
      function polar(a, r) { return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; }
      var sp = CORE.spawn, spA = Math.atan2(sp[1], sp[0]);
      function open(a, r) {   // the spawn spot, the street mouths and the slice paths stay clear
        if (angDiff(a, Math.PI / 2) < Math.atan2(4.2, r) || angDiff(a, -Math.PI / 2) < Math.atan2(4.2, r)) return false;
        if (r < 20) return true;   // inside the plaza only the main axis is kept open; at the rim the street mouths too
        for (var q = 0; q < (CORE.ra || []).length; q++) if (angDiff(a, CORE.ra[q]) < Math.atan2(3.6, r)) return false;
        if (angDiff(a, Math.atan2(6, -26)) < Math.atan2(3.8, r)) return false;   // the west path to the Item Shop
        return true;
      }
      INNER = -1;
      reserve([(function () { var o = OBB(cx + sp[0], cz + sp[1], 4.6, 4.6, 0); o.y0 = -1; o.y1 = 3; return o; })()], "plaza", "spawn");
      var pOpt = { mb: 0.25, ms: 0.2, sfm: 0.1, edge: R, sfSkip: own0 };
      for (k = 0; k < 8; k++) { var a1 = k * Math.PI / 4 + Math.PI / 8, q1 = polar(a1, 7.3); put({ k: "flowerbed", s: k / 10 }, q1[0], q1[1], Math.atan2(-Math.cos(a1), -Math.sin(a1)), pOpt); }
      for (k = 0; k < 12; k++) { var a2 = k * Math.PI / 6 + Math.PI / 12; if (!open(a2, 12)) continue; var q2b = polar(a2, 12); put({ k: "bench", s: 1 }, q2b[0], q2b[1], Math.atan2(cx - q2b[0], cz - q2b[1]) + Math.PI / 2, pOpt); }
      [Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4, -Math.PI / 4, Math.PI * 0.08, Math.PI * 0.92].forEach(function (a3, i3) { if (!open(a3, 18.5)) return; var q3 = polar(a3, 18.5); put({ k: "tree", s: i3 / 10 }, q3[0], q3[1], 0, pOpt); });
      for (k = 0; k < 16; k++) { var a4 = k * Math.PI / 8; if (!open(a4, 23.6)) continue; var q4b = polar(a4, 23.6); put(k & 1 ? { k: "banner", s: 0.15 + (k & 2) * 0.2 } : { k: "lamp", s: 1 }, q4b[0], q4b[1], a4, pOpt); }
      for (k = 0; k < 8; k++) { var a5 = k * Math.PI / 4; if (!open(a5, 15.5)) continue; var q5 = polar(a5, 15.5); put({ k: "planter", s: k / 10 }, q5[0], q5[1], a5, pOpt); }
      var nb = polar(Math.atan2(sp[1], sp[0] + 7.5), Math.hypot(sp[0] + 7.5, sp[1]));
      put({ k: "notice", s: 1 }, nb[0], nb[1], Math.atan2(cx + sp[0] - nb[0], cz + sp[1] + 6 - nb[1]), pOpt);
      INNER = keep;
      // streets of the core: trees / planters on the verges, lantern garlands across (every third step)
      var tmp2 = [0, 0, 0, 0];
      P.pieces.filter(function (A) { return !A.dead && (A.kind === "spoke" || A.kind === "ring" || A.main); }).forEach(function (A) {
        var len = polyLen(A.pts), sd = 1, n = 0;
        for (var s3 = 5; s3 < len - 4; s3 += 9, n++) {
          at(A.pts, s3, tmp2); var dc = Math.hypot(tmp2[0] - cx, tmp2[1] - cz); if (dc > CORE.decoR || dc < plazaR + 3) continue;
          var ew = A.kind === "road" ? A.hw + 0.4 : A.ew, tx = tmp2[2], tz = tmp2[3];
          if (n % 3 === 1) { var Lg = Math.round((ew + 0.7) * 4) / 2; if (put({ k: "garland", L: Lg, s: 1 }, tmp2[0], tmp2[1], Math.atan2(-tx, -tz), { mb: 0.15, ms: 0.1, sfm: 0.25 })) continue; }
          for (var t2 = 0; t2 < 2; t2++, sd = -sd) {
            var ox = -tz * sd * (ew + 1.2), oz = tx * sd * (ew + 1.2);
            if (put({ k: n & 1 ? "planter" : "tree", s: (n % 7) / 10 }, tmp2[0] + ox, tmp2[1] + oz, 0, { mb: 0.3, ms: 0.15, sfm: 0.2 })) break;
          }
          sd = -sd;
        }
      });
      // market extras beside the stalls
      P.bld.filter(function (b) { return b.t === "stall"; }).forEach(function (b, i) {
        var bc = Math.cos(b.ry), bs = Math.sin(b.ry);
        [[-2.6, 0.2], [2.6, 0.2], [0, -2.2]].forEach(function (o, j) { var x = b.x + o[0] * bc + o[1] * bs, z = b.z - o[0] * bs + o[1] * bc; put({ k: ["crate", "barrel", "cart"][(i + j) % 3], s: 1.1 }, x, z, b.ry + 0.3, { mb: 0.15, ms: 0.15, sfm: 0.2 }); });
      });
      if (CORE.farm) farms();
      P.coreProps = nP;
    }
    function farms() {   // outside the south gate: a lane to the road, fields both sides, a barn and the windmill (each on its own ground)
      var F2 = CORE.farm, la = F2.lane.map(function (c, i) { return i & 1 ? cz + c : cx + c; });
      P.streets.push({ pts: la, hw: 2.0, farm: 1 }); lines.push({ pts: la, hw: 2.0 }); addPiece(la, 2.0, 2.4, "lane", 1);
      var EDGEo = EDGE; EDGE = R + 80; var keep = INNER; INNER = R + 2;   // only outside the wall
      function onGround(o, x, z, ry, opt) {
        var g = ctx.ground ? ctx.ground(x, z) : [0, 0], yo = Math.round((g[0] + g[1]) / 2 * 20) / 20; o.yo = yo; o.keep = 1;
        var S = shapeOf(o.t ? "b" : "p", o, v.sty), parts = place(S, x, z, ry).map(function (p) { p.y0 += yo; p.y1 += yo; return p; });
        if (!inBounds(parts, EDGE) || sfNear(parts) < (opt.sfm || 0.5) || !onPad(parts, yo)) return null;
        var own = "o" + (uid++); if (!fits(parts, 0.8, 0.3, own)) return null;
        o.x = x; o.z = z; o.ry = ry; o.own = own; reserve(parts, o.t || "garden", own); (o.t ? P.bld : P.props).push(o); return o;
      }
      var nf = 0;
      F2.fields.forEach(function (f, i) { for (var j = 0; j < 4; j++) if (onGround({ k: "field", w: f[2] - j, d: f[3] - j * 0.6, c: i }, cx + f[0], cz + f[1], f[4] || 0, { sfm: 1.0 })) { nf++; break; } });
      var mill = null; for (var mj = 0; mj < 9 && !mill; mj++) mill = onGround({ k: "windmill", s: 1 }, cx + F2.mill[0] + (mj % 3 - 1) * 4, cz + F2.mill[1] + ((mj / 3) | 0) * 4, F2.mill[2], { sfm: 1.5 });
      var barn = null; for (var bj = 0; bj < 9 && !barn; bj++) barn = onGround({ k: "barn", w: 8, d: 6, s: 1 }, cx + F2.barn[0] + (bj % 3 - 1) * 4, cz + F2.barn[1] + ((bj / 3) | 0) * 4, F2.barn[2], { sfm: 1.0 });
      F2.hay.forEach(function (h) { onGround({ k: "hay", s: 1 }, cx + h[0], cz + h[1], 0, { sfm: 0.6 }); });
      P.farm = { fields: nf, mill: !!mill, barn: !!barn };
      EDGE = EDGEo; INNER = keep;
    }
    /* ---- colliders: buildings, stalls, stands, towers, walls, wells */
    P.bld.forEach(function (b) {
      if (b.t === "tower") { P.cols.push({ x: b.x, z: b.z, r: b.w / 2 + 0.2 }); return; }
      if (b.t === "lookout") { P.cols.push({ x: b.x, z: b.z, r: 1.6 }); return; }
      var cw = b.w, cd = b.d, ox = 0, oz = 0;
      if (b.t === "hall") { cw = b.w + 2; cd = b.d + 2; }
      if (b.t === "stand") { cd = 8; oz = -1.2; }
      if (b.t === "stall") { cd = 1.2; oz = 0.4; }
      var cs2 = Math.cos(b.ry), sn2 = Math.sin(b.ry);
      P.cols.push({ x: b.x + ox * cs2 + oz * sn2, z: b.z - ox * sn2 + oz * cs2, hw: cw / 2, hd: cd / 2, rot: b.ry });
    });
    P.walls.forEach(function (w) { P.cols.push({ x: (w.x0 + w.x1) / 2, z: (w.z0 + w.z1) / 2, hw: 0.8, hd: Math.hypot(w.x1 - w.x0, w.z1 - w.z0) / 2 + 0.3, rot: Math.atan2(w.x1 - w.x0, w.z1 - w.z0) }); });
    P.gates.forEach(function (g) { var cs3 = Math.cos(g.ry), sn3 = Math.sin(g.ry), gh = g.hw || 5.4; [-1, 1].forEach(function (q) { P.cols.push({ x: g.x + q * gh * cs3, z: g.z - q * gh * sn3, r: 1.3 }); }); });
    P.props.forEach(function (p) { if (p.k === "windmill") P.cols.push({ x: p.x, z: p.z, r: 3.1 }); else if (p.k === "barn") P.cols.push({ x: p.x, z: p.z, hw: p.w / 2, hd: p.d / 2, rot: p.ry }); else if (p.k === "tree") P.cols.push({ x: p.x, z: p.z, r: 0.4 }); });
    if (P.plaza && (P.plaza.kind === "lightfount" || P.plaza.kind === "well" || P.plaza.kind === "pillar" || P.plaza.kind === "anvil")) P.cols.push({ x: cx, z: cz, r: P.plaza.kind === "fountain" ? 4.8 : P.plaza.kind === "lightfount" ? 5.2 : 1.8 });
    /* ---- occupancy grid (4 m): every reserved box and every walking surface -> no grass there */
    var G = 4, N = Math.ceil((R + (P.farm ? 84 : 12)) * 2 / G), occ = new Uint8Array(N * N), ox0 = cx - N * G / 2, oz0 = cz - N * G / 2;
    function mark(x, z, r) { var i0 = Math.floor((x - r - ox0) / G), i1 = Math.floor((x + r - ox0) / G), j0 = Math.floor((z - r - oz0) / G), j1 = Math.floor((z + r - oz0) / G); for (var jj = Math.max(0, j0); jj <= Math.min(N - 1, j1); jj++) for (var ii = Math.max(0, i0); ii <= Math.min(N - 1, i1); ii++) occ[jj * N + ii] = 1; }
    for (var key in RS.m) RS.m[key].forEach(function (e) { mark(e.p.x, e.p.z, e.p.r + 0.5); });
    SF.forEach(function (s) { if (s.disc) { mark(s.x, s.z, s.r); return; } var l = Math.hypot(s.bx - s.ax, s.bz - s.az), n = Math.max(1, Math.ceil(l / 2)); for (var t = 0; t <= n; t++) mark(s.ax + (s.bx - s.ax) * t / n, s.az + (s.bz - s.az) * t / n, s.ew + 0.5); });
    P.occ = { G: G, N: N, x0: ox0, z0: oz0, a: occ };
    // counts
    P.count = { civic: (P.civic || []).length, houses: 0, shops: 0, stalls: 0, halls: 0, towers: 0, stands: 0, lookouts: 0, walls: P.walls.length, gates: P.gates.length, lamps: 0, gardens: P.gardens || 0, props: 0, walkways: P.walks.length, links: P.links || 0 };
    P.bld.forEach(function (b) { var key2 = { house: "houses", shop: "shops", stall: "stalls", hall: "halls", tower: "towers", stand: "stands", lookout: "lookouts" }[b.t]; if (key2) P.count[key2]++; });
    P.props.forEach(function (p) { if (p.k === "lamp") P.count.lamps++; else if (p.k !== "fence" && p.k !== "garden") P.count.props++; });
    return P;
  }
  function occupied(P, x, z) {
    var o = P.occ; if (!o) return false;
    var i = Math.floor((x - o.x0) / o.G), j = Math.floor((z - o.z0) / o.G);
    if (i < 0 || j < 0 || i >= o.N || j >= o.N) return false;
    return o.a[j * o.N + i] === 1;
  }
  /* exact check for scattered nature: is a circle (x, z, r) between heights y0..y1 (relative to the village ground) clear? */
  function free(P, x, z, r, y0, y1) {
    if (!P || !P.RS) return true;
    var c = { x: x, z: z, ux: 1, uz: 0, vx: 0, vz: 1, hw: r, hd: r, r: r, y0: y0, y1: y1 };
    if (P.RS.near(x, z, r + 4, function (e) { return partHit(c, e.p, 0.05); })) return false;
    if (y0 < HEAD && P.SFG.near(x, z, r + 4, function (s) { return surfD(s, c) < 0.05; })) return false;
    return true;
  }
  /* ------------------------------------------------ build merged geometry for one village (tier aware) */
  function build(P, tier, MBc) {
    var v = P.v, st = STY[v.sty], y = v.y, full = new MBc(), lod = new MBc(), props = new MBc(), glow = new MBc(), rnd = rng(hashStr(v.id) + 99);
    P.bld.forEach(function (b) {
      if (b.t === "hall") { HALL(full, glow, b, y, st, tier); HOUSE_LOD(lod, { x: b.x, z: b.z, ry: b.ry, w: b.w, d: b.d, h: b.h + 1, v: 1, c: 0, sty: b.sty === "dome" ? "fortress" : b.sty }, y, st); }
      else if (b.t === "shop") { SHOP(full, glow, b, y, st, tier); HOUSE_LOD(lod, b, y, st); }
      else if (b.t === "civic") { CIVIC(full, glow, b, y, st, tier); HOUSE_LOD(lod, b.role === "shrine" ? { x: b.x, z: b.z, ry: b.ry, w: b.w - 1.2, d: b.d - 2.4, h: b.h, v: 1, c: 0.2, sty: b.sty } : b, y, st); }
      else if (b.t === "house") { HOUSE(full, glow, b, y + (b.yo || 0), st, tier, rnd); HOUSE_LOD(lod, b, y + (b.yo || 0), st); }
      else if (b.t === "stall") STALL(props, glow, b, y, st, tier);
      else if (b.t === "tower") { TOWER(full, glow, b, y, st, tier); lod.cyl(b.x, y - 0.6, b.z, b.w / 2, b.w / 2, b.h, 4, C(st.wall[1]), true); }
      else if (b.t === "lookout") { WOODTOWER(full, glow, b, y, st); lod.box(b.x, y - 0.4, b.z, 3, b.h + 2.5, 3, b.ry, C(st.frame), false); }
      else if (b.t === "stand") { STAND(full, glow, b, y, st, tier); var f = new Frame(b); pbox(lod, f, 0, y - 0.3, -0.6, b.w, 4.2, 6, C(0xd6dde3)); }
    });
    if (P.plaza) PLAZA(full, glow, P.plaza.kind, P.plaza.x, y, P.plaza.z, st, tier);
    P.walls.forEach(function (w) {
      var dx = w.x1 - w.x0, dz = w.z1 - w.z0, L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), mx = (w.x0 + w.x1) / 2, mz = (w.z0 + w.z1) / 2, wc = C(v.sty === "timber" ? st.frame : st.wall[1]);
      if (v.sty === "timber") {   // log palisade
        var n = Math.max(3, Math.round(L / 0.9));
        if (tier >= 2) { for (var i = 0; i <= n; i++) { var t = i / n; full.cyl(w.x0 + dx * t, y - 0.5, w.z0 + dz * t, 0.32, 0.26, w.h + (i & 1) * 0.4, 5, wc); } }
        else full.box(mx, y - 0.5, mz, 0.6, w.h, L + 0.2, ry, wc);
      } else {
        full.box(mx, y - 0.5, mz, 1.2, w.h, L + 0.25, ry, wc);
        if (tier >= 1) for (var cq = 0; cq < 3; cq++) { var t2 = (cq + 0.5) / 3; full.box(w.x0 + dx * t2, y - 0.5 + w.h, w.z0 + dz * t2, 1.3, 0.8, 1.0, ry, wc); }
      }
      lod.box(mx, y - 0.5, mz, 1.0, w.h, L + 0.25, ry, wc, false);
    });
    P.gates.forEach(function (g) {
      var f = new Frame({ x: g.x, z: g.z, ry: g.ry }), sc = C(v.sty === "timber" ? st.frame : st.wall[0]), h = v.sty === "fortress" ? 10 : 7;
      var gh = g.hw || 5.4;
      [-1, 1].forEach(function (q) { pbox(full, f, q * gh, y - 0.5, 0, 2.2, h, 2.2, sc); pbox(lod, f, q * gh, y - 0.5, 0, 2.2, h, 2.2, sc); glow.box(f.X(q * gh, 1.2), y + h - 2.4, f.Z(q * gh, 1.2), 0.45, 0.55, 0.45, 0, C(st.lamp)); glow.box(f.X(q * gh, -1.2), y + h - 2.4, f.Z(q * gh, -1.2), 0.45, 0.55, 0.45, 0, C(st.lamp)); });
      pbox(full, f, 0, y - 0.5 + h, 0, gh * 2 + 2.2, 1.2, 2.4, sc);
      if (v.sty !== "timber" && v.sty !== "shanty") pbox(full, f, 0, y + 0.7 + h, 0, gh * 2 - 1.8, 0.8, 1.8, C(st.roof[0]));
    });
    var tierProps = tier === 0 ? 0.5 : 1, pr = rng(hashStr(v.id) + 3);
    P.props.forEach(function (p) {
      if (p.k !== "lamp" && p.k !== "garden" && p.k !== "fence" && p.k !== "yard" && !p.keep && tierProps < 1 && pr() > tierProps) return;
      PROP(p.k === "lamp" || p.k === "windmill" || p.k === "barn" || p.k === "tree" ? full : props, glow, p, y + (p.yo || 0), st, tier);
    });
    return { full: full, lod: lod, props: props, glow: glow };
  }

  W.__slTown281 = { VERSION: "m281d", STY: STY, ROLES: ROLES, RLABEL: RLABEL, interior: interior, civicDoorY: civicDoorY, plan: plan, build: build, occupied: occupied, free: free, obbHit: obbHit, OBB: OBB, lineDist: lineDist, partHit: partHit, partsLocal: partsLocal, surfD: surfD, segPartDist: segPartDist, boxGap: boxGap, HEAD: HEAD, shapeOf: shapeOf, place: place };
})();
