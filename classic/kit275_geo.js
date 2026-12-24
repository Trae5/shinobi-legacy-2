/* kit275_geo.js - SL2 m275: original procedural geometry for the path kits (masks, bone armour, aura shells, bow,
   arrows, beams, rings). UMD: window.SL2Kit275Geo / module.exports. Needs THREE passed in (no globals).
   Style: same as sl2rig270b.js - one merged BufferGeometry per attach point and look (vertex colours), MeshToonMaterial
   (gradient map from SL2Rig270b when present) + an inverted-hull outline (BackSide, pushed along normals) + an additive
   glow bucket. Materials are made ONCE per THREE instance (mats()) and shared by every model and effect, so equipping
   gear or firing an ability never creates a material (no shader compile during a fight; kit275.js also pre-compiles).
   Head pieces are built around the head pivot of the game's character (head centre ~0.08 up, face front z ~ +0.25). */
(function (root, f) { var d = f(); if (typeof module === "object" && module.exports) module.exports = d; else root.SL2Kit275Geo = d; })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var PI = Math.PI, TAU = PI * 2;
  function rgb(c) { return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]; }

  /* ---------------------------------------------------------------- merged builder (flat-shaded triangles) */
  function Build() { this.b = { solid: { p: [], n: [], c: [] }, glow: { p: [], n: [], c: [] } }; }
  Build.prototype.tri = function (bk, c, a, b, d, two) {
    var B = this.b[bk], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= l; ny /= l; nz /= l; var C = rgb(c);
    B.p.push(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2]); B.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz); B.c.push(C[0], C[1], C[2], C[0], C[1], C[2], C[0], C[1], C[2]);
    if (two) this.tri(bk, c, a, d, b, false);
  };
  Build.prototype.quad = function (bk, c, a, b, d, e, two) { this.tri(bk, c, a, b, d, two); this.tri(bk, c, a, d, e, two); };
  Build.prototype.box = function (bk, c, x, y, z, sx, sy, sz) {
    var X = sx / 2, Y = sy / 2, Z = sz / 2, P = function (i, j, k) { return [x + i * X, y + j * Y, z + k * Z]; };
    this.quad(bk, c, P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)); this.quad(bk, c, P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1));
    this.quad(bk, c, P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1)); this.quad(bk, c, P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1));
    this.quad(bk, c, P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1)); this.quad(bk, c, P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1));
  };
  // surface of revolution around +y; prof = [[r, y], ...] top to bottom; arc a0..a1 (PI/2 = +z front); o = offset, s = scale
  Build.prototype.lathe = function (bk, c, prof, segs, a0, a1, o, s, two) {
    o = o || [0, 0, 0]; s = s || [1, 1, 1];
    var P = function (r, y, a) { return [o[0] + Math.cos(a) * r * s[0], o[1] + y * s[1], o[2] + Math.sin(a) * r * s[2]]; };
    for (var i = 0; i < segs; i++) {
      var aa = a0 + (a1 - a0) * i / segs, ab = a0 + (a1 - a0) * (i + 1) / segs;
      for (var j = 0; j < prof.length - 1; j++) {
        var p = prof[j], q = prof[j + 1];
        this.quad(bk, c, P(p[0], p[1], ab), P(p[0], p[1], aa), P(q[0], q[1], aa), P(q[0], q[1], ab), two);
      }
    }
  };
  // tapered tube through points (square-ish cross-section with `sides` sides)
  Build.prototype.tube = function (bk, c, pts, r0, r1, sides, cap) {
    sides = sides || 4; var n = pts.length, rings = [];
    for (var i = 0; i < n; i++) {
      var p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
      var tx = q[0] - o[0], ty = q[1] - o[1], tz = q[2] - o[2], tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      var ax = Math.abs(ty) < 0.9 ? 0 : 1, ay = Math.abs(ty) < 0.9 ? 1 : 0;          // helper axis
      var ux = ty * 0 - tz * ay, uy = tz * ax - tx * 0, uz = tx * ay - ty * ax, ul = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      var vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
      var r = r0 + (r1 - r0) * (n > 1 ? i / (n - 1) : 0), ring = [];
      for (var k = 0; k < sides; k++) { var a = TAU * k / sides + PI / sides, cc = Math.cos(a) * r, ss = Math.sin(a) * r; ring.push([p[0] + ux * cc + vx * ss, p[1] + uy * cc + vy * ss, p[2] + uz * cc + vz * ss]); }
      rings.push(ring);
    }
    for (i = 0; i < n - 1; i++) for (k = 0; k < sides; k++) { var k2 = (k + 1) % sides; this.quad(bk, c, rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]); }
    if (cap !== false && r1 > 0) { var e = rings[n - 1]; for (k = 1; k < sides - 1; k++) this.tri(bk, c, e[0], e[k], e[k + 1]); }
  };
  Build.prototype.spike = function (bk, c, base, tip, r, sides) { this.tube(bk, c, [base, tip], r, 0, sides || 4, false); };
  // flat torus in a plane: axis "y" (ring lies in XZ) or "z" (ring in XY)
  Build.prototype.torus = function (bk, c, R, r, segs, sides, o, axis) {
    var pts = []; for (var i = 0; i <= segs; i++) { var a = TAU * i / segs, x = Math.cos(a) * R, y = Math.sin(a) * R; pts.push(axis === "z" ? [o[0] + x, o[1] + y, o[2]] : [o[0] + x, o[1], o[2] + y]); }
    this.tube(bk, c, pts, r, r, sides || 4, false);
  };
  Build.prototype.tris = function () { var t = 0; for (var k in this.b) t += this.b[k].p.length / 9; return t; };

  /* ---------------------------------------------------------------- materials (once per THREE) */
  var MATS = typeof WeakMap === "function" ? new WeakMap() : null, MATS1 = null;
  function mats(T) {
    var M = MATS ? MATS.get(T) : MATS1 && MATS1.T === T ? MATS1.m : null; if (M) return M;
    var grad = null; try { var R = (typeof window !== "undefined" ? window : globalThis).SL2Rig270b; if (R && typeof R.gradMap === "function") grad = R.gradMap(T); } catch (e) {}
    var o = { vertexColors: true }; if (grad) o.gradientMap = grad;
    M = { toon: new T.MeshToonMaterial(o),
      line: new T.MeshBasicMaterial({ color: 0x07070c, side: T.BackSide }),
      glow: new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false }),
      fx: {}, aura: {} };
    var tint = { visored: 0xff4058, hollow: 0x7fe8ff, quincy: 0x9ad0ff };
    for (var k in tint) {
      M.fx[k] = new T.MeshBasicMaterial({ color: tint[k], vertexColors: true, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
      M.aura[k] = new T.MeshBasicMaterial({ color: tint[k], transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    }
    if (MATS) MATS.set(T, M); else MATS1 = { T: T, m: M };
    return M;
  }
  function geo(T, B) { var g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(B.p), 3)); g.setAttribute("normal", new T.BufferAttribute(new Float32Array(B.n), 3)); g.setAttribute("color", new T.BufferAttribute(new Float32Array(B.c), 3)); if (g.computeBoundingSphere) g.computeBoundingSphere(); return g; }
  function outlineGeo(T, B, w) { var p = B.p.slice(); for (var i = 0; i < p.length; i++) p[i] += B.n[i] * w; return geo(T, { p: p, n: B.n, c: B.c }); }
  // Build -> Group of up to 3 meshes (solid, outline, glow). lo = no outline (low tier / far remotes)
  function mesh(T, B, lo) {
    var M = mats(T), g = new T.Group(), s = B.b.solid, gl = B.b.glow;
    if (s.p.length) { var m = new T.Mesh(geo(T, s), M.toon); g.add(m); if (!lo) { var o = new T.Mesh(outlineGeo(T, s, 0.012), M.line); g.add(o); } }
    if (gl.p.length) { var q = new T.Mesh(geo(T, gl), M.glow); q.renderOrder = 2; g.add(q); }
    g.userData.k275 = 1; g.userData.tris = B.tris();
    return g;
  }

  /* ---------------------------------------------------------------- pieces */
  var BONE = 0xf2efe6, BONE2 = 0xd9d2c0, DARK = 0x16121a, RED = 0xc81e32, SILVER = 0xdfe6f2;
  var FACE = [[0.29, 0.22], [0.33, 0.1], [0.33, -0.04], [0.28, -0.16], [0.17, -0.24], [0.04, -0.27]];
  var FO = [0, 0.08, -0.06];
  function eyes(B, c, y, slant) {
    for (var s = -1; s <= 1; s += 2) B.tri("solid", c, [s * 0.04, y, 0.285], [s * 0.15, y + slant, 0.27], [s * 0.13, y - 0.05, 0.275], true);
  }
  // Veil Mask (visored): stage 1 half, 2 full + stripes, 3 + teeth + crest, 4 + horns + glowing marks
  function veilMask(stage) {
    var B = new Build();
    if (stage <= 1) {
      B.lathe("solid", BONE, FACE, 6, PI * 0.5, PI * 0.8, FO, [1, 1, 1]);
      B.tube("solid", DARK, [[0.0, 0.2, 0.29], [-0.04, 0.08, 0.3], [0.01, -0.02, 0.3], [-0.03, -0.15, 0.27]], 0.008, 0.004, 3);
      B.tri("solid", DARK, [-0.04, 0.07, 0.29], [-0.15, 0.1, 0.27], [-0.13, 0.02, 0.28], true);
      return B;
    }
    B.lathe("solid", BONE, FACE, 10, PI * 0.2, PI * 0.8, FO, [1, 1, 1]);
    eyes(B, DARK, 0.07, 0.04);
    for (var s = -1; s <= 1; s += 2) B.tube(stage >= 4 ? "glow" : "solid", RED, [[s * 0.1, 0.22, 0.285], [s * 0.11, 0.12, 0.3], [s * 0.1, -0.03, 0.3], [s * 0.08, -0.2, 0.26]], 0.014, 0.01, 3);
    if (stage >= 3) {
      for (var i = 0; i < 7; i++) { var x = -0.15 + i * 0.05; B.spike("solid", BONE2, [x, -0.17 + Math.abs(x) * 0.25, 0.275 - Math.abs(x) * 0.25], [x, -0.24 + Math.abs(x) * 0.25, 0.28 - Math.abs(x) * 0.25], 0.016, 3); }
      B.tube("solid", BONE2, [[0, 0.3, 0.2], [0, 0.32, 0.12], [0, 0.26, 0.29]], 0.02, 0.01, 4);
    }
    if (stage >= 4) for (s = -1; s <= 1; s += 2) {
      B.tube("solid", BONE, [[s * 0.2, 0.2, 0.12], [s * 0.3, 0.3, 0.06], [s * 0.36, 0.44, -0.04], [s * 0.34, 0.56, -0.16]], 0.05, 0.005, 5);
      B.tube("glow", RED, [[s * 0.2, 0.12, 0.25], [s * 0.26, 0.0, 0.22]], 0.01, 0.004, 3);
    }
    return B;
  }
  // Paleborn: stage 1 jaw guard, 2+ skull mask, 4 sovereign horns; mantle = bone plates; sovereign = wings + tail
  function paleMask(stage) {
    var B = new Build();
    if (stage <= 1) {
      B.lathe("solid", BONE, [[0.33, -0.02], [0.28, -0.16], [0.17, -0.24], [0.04, -0.27]], 8, PI * 0.18, PI * 0.82, FO);
      for (var i = 0; i < 6; i++) { var x = -0.125 + i * 0.05; B.spike("solid", BONE2, [x, -0.03, 0.29 - Math.abs(x) * 0.3], [x, -0.1, 0.3 - Math.abs(x) * 0.3], 0.018, 3); }
      return B;
    }
    B.lathe("solid", BONE, FACE, 10, PI * 0.15, PI * 0.85, FO, [1.03, 1.02, 1.03]);
    eyes(B, DARK, 0.08, -0.02);
    B.tri("solid", DARK, [-0.02, -0.03, 0.31], [0.02, -0.03, 0.31], [0, 0.03, 0.31], true);
    for (i = 0; i < 8; i++) { x = -0.14 + i * 0.04; B.spike("solid", BONE2, [x, -0.1, 0.305 - Math.abs(x) * 0.3], [x, -0.17, 0.3 - Math.abs(x) * 0.3], 0.014, 3); }
    var hl = stage >= 4 ? 0.5 : stage >= 3 ? 0.2 : 0.1;
    for (var s = -1; s <= 1; s += 2) B.tube("solid", BONE2, [[s * 0.18, 0.24, 0.12], [s * 0.22, 0.24 + hl * 0.5, 0.02], [s * (0.2 + hl * 0.3), 0.24 + hl, -0.1]], 0.04, 0.004, 5);
    return B;
  }
  function paleTorso(stage, form) {   // shoulder thorns (3+), chest ring (3+), sovereign wings + tail (form at 4)
    var B = new Build();
    if (stage >= 3) {
      B.torus("solid", DARK, 0.09, 0.02, 10, 4, [0, 0.28, 0.16], "z");
      for (var s = -1; s <= 1; s += 2) for (var i = 0; i < 3; i++) B.spike("solid", BONE2, [s * (0.28 + i * 0.04), 0.5, -0.02 + i * 0.04], [s * (0.36 + i * 0.05), 0.66 - i * 0.03, -0.06 + i * 0.04], 0.035, 4);
    }
    if (form) {
      B.box("solid", BONE, 0, 0.3, 0.15, 0.42, 0.34, 0.06);
      for (s = -1; s <= 1; s += 2) B.box("solid", BONE2, s * 0.34, 0.5, 0, 0.2, 0.1, 0.28);
      if (stage >= 4) {
        for (s = -1; s <= 1; s += 2) for (i = 0; i < 4; i++) {
          var a = 0.35 + i * 0.28;
          B.tube("solid", BONE, [[s * 0.12, 0.46, -0.16], [s * (0.4 + i * 0.05), 0.6 + Math.sin(a) * 0.35, -0.3], [s * (0.7 + i * 0.1), 0.35 + Math.sin(a) * 0.7, -0.4]], 0.035, 0.006, 4);
          B.tube("glow", 0x7fe8ff, [[s * 0.4, 0.62 + i * 0.1, -0.31], [s * (0.68 + i * 0.1), 0.38 + Math.sin(a) * 0.68, -0.41]], 0.008, 0.003, 3);
        }
        B.tube("solid", BONE2, [[0, -0.1, -0.18], [0, -0.3, -0.45], [0, -0.55, -0.75], [0, -0.75, -1.05]], 0.07, 0.008, 5);
      }
    }
    return B;
  }
  function paleArm() { var B = new Build(); B.box("solid", BONE, 0, -0.14, 0.02, 0.17, 0.22, 0.17); B.spike("solid", BONE2, [0, -0.1, -0.06], [0, -0.02, -0.2], 0.03, 3); return B; }
  // Silverbow: bow held in the left hand (vertical arc in front), stage-shaped; crown halo + light wings (form)
  function bow(stage) {
    var B = new Build(), R = 0.62, pts = [], n = 12, span = stage >= 3 ? 0.7 : 0.6;
    for (var i = 0; i <= n; i++) { var a = -span + 2 * span * i / n; pts.push([0, Math.sin(a) * R, 0.12 + Math.cos(a) * R * 0.5 - R * 0.5 + 0.18]); }
    B.tube("glow", 0xbfe4ff, pts, 0.028, 0.028, 4, false);
    B.box("solid", SILVER, 0, 0, 0.13, 0.05, 0.16, 0.05);
    var t = pts[0], b = pts[n];
    B.tube("glow", 0xffffff, [t, [0, 0, 0.06], b], 0.005, 0.005, 3, false);
    if (stage >= 2) [t, b].forEach(function (p, k) { var sg = k ? -1 : 1; B.spike("glow", 0x9ad0ff, p, [0, p[1] + sg * 0.16, p[2] + 0.1], 0.025, 3); B.spike("glow", 0x9ad0ff, p, [0, p[1] + sg * 0.08, p[2] + 0.18], 0.02, 3); });
    if (stage >= 3) for (i = 0; i < 4; i++) { var aa = PI / 4 + i * PI / 2; B.spike("glow", 0xdff1ff, [0, 0, 0.13], [0, Math.sin(aa) * 0.2, 0.13 + Math.cos(aa) * 0.2], 0.02, 3); }
    return B;
  }
  function crown() {
    var B = new Build();
    B.torus("glow", 0xfff4d0, 0.26, 0.018, 16, 3, [0, 0.42, -0.02], "y");
    for (var i = 0; i < 6; i++) { var a = TAU * i / 6; B.spike("glow", 0xfff4d0, [Math.cos(a) * 0.26, 0.42, -0.02 + Math.sin(a) * 0.26], [Math.cos(a) * 0.3, 0.56, -0.02 + Math.sin(a) * 0.3], 0.02, 3); }
    return B;
  }
  function lightWings() {
    var B = new Build();
    for (var s = -1; s <= 1; s += 2) for (var i = 0; i < 3; i++) {
      var r = 0.75 + i * 0.12, a = 0.5 + i * 0.35;
      B.quad("glow", 0x9ad0ff, [s * 0.12, 0.5, -0.18], [s * 0.18, 0.4, -0.2], [s * r * Math.cos(a - 0.6), 0.4 + r * Math.sin(a - 0.6), -0.4], [s * r * Math.cos(a), 0.4 + r * Math.sin(a), -0.38], true);
    }
    return B;
  }
  // aura shell around the whole body (open lathe, aura material); fx: beam (unit length along +z), ring (unit XZ), arrow
  function auraGeo(T) { var B = new Build(); B.lathe("solid", 0xffffff, [[0.42, 2.1], [0.6, 1.5], [0.62, 0.9], [0.55, 0.2], [0.4, 0]], 10, 0, TAU, [0, 0, 0], [1, 1, 1], true); return geo(T, B.b.solid); }
  function beamGeo(T) { var B = new Build(), pts = [[0, 0, 0], [0, 0, 0.5], [0, 0, 1]]; B.tube("solid", 0xffffff, pts, 1, 0.7, 6, false); B.tube("solid", 0xffffff, [[0, 0, 0], [0, 0, 1]], 0.45, 0.45, 6, false); return geo(T, B.b.solid); }
  function ringGeo(T) { var B = new Build(); B.torus("solid", 0xffffff, 1, 0.08, 24, 3, [0, 0, 0], "y"); return geo(T, B.b.solid); }
  function arrowGeo(T) { var B = new Build(); B.tube("solid", 0xffffff, [[0, 0, -0.9], [0, 0, 0.3]], 0.025, 0.025, 3, false); B.spike("solid", 0xffffff, [0, 0, 0.3], [0, 0, 0.6], 0.07, 4); B.quad("solid", 0x9ad0ff, [0, 0, -0.9], [0, 0.08, -0.75], [0, 0, -0.55], [0, -0.08, -0.75], true); return geo(T, B.b.solid); }

  // full gear set for a look: { head, torso, armL, armR, handL } (each a Group or null) + tri count
  function gear(T, race, stage, form, lo) {
    var out = { head: null, torso: null, armL: null, armR: null, handL: null, tris: 0 };
    function put(k, B) { if (!B || !B.tris()) return; out[k] = mesh(T, B, lo); out.tris += B.tris(); }
    if (race === "visored") { if (form) put("head", veilMask(stage)); }
    else if (race === "hollow") { put("head", paleMask(stage)); put("torso", paleTorso(stage, form)); if (form) { put("armL", paleArm()); put("armR", paleArm()); } }
    else if (race === "quincy") { put("handL", bow(stage)); if (form && stage >= 4) { put("head", crown()); put("torso", lightWings()); } }
    return out;
  }
  return { Build: Build, mats: mats, mesh: mesh, gear: gear, veilMask: veilMask, paleMask: paleMask, paleTorso: paleTorso, paleArm: paleArm, bow: bow, crown: crown, lightWings: lightWings,
    auraGeo: auraGeo, beamGeo: beamGeo, ringGeo: ringGeo, arrowGeo: arrowGeo };
});
