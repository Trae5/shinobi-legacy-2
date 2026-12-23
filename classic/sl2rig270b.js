/* sl2rig270b.js - SL2 m270b: every boss and enemy rebuilt on the PLAYER'S OWN character rig.
   Classic script, loaded after sl2boss269.js (which it plugs into). Gate and kill switches: see bottom.

   Rig: the player's character (game.js buildCharacter, blocky style, the one every player uses) is a hierarchy of
   pivots: root > body > hips > torso > head, arms (shoulder > elbow > hand) and legs (hip > knee), driven by the
   player's own animate(dt, {state, t, speed, grounded}) with the game's pose names (idle, run, light1-3, heavy,
   block, dodge, hurt, cast, throw, stunned, dead).
   - In the game: the model is made by the game itself (window.__SL2buildChar = the player builder), so the pivots and
     the animation ARE the player's (also the anim.js driver when it is on). Its own rounded-box meshes are hidden and
     the boss's detailed body, outfit, gear and weapon are hung on the same pivots.
   - In Node and the preview page (no game): the same pivots are rebuilt from the game's numbers (vE in game.js) and
     the player's animate function is ported line by line (blocky branch).
   Look: nothing is a box. Bodies, cloth and armour are generated surfaces (lathes, ellipsoids, bevelled plates, tubes,
   cloth panels with thickness), hands have fingers, heads have faces (eyes, brows, nose, ears) or masks. One toon
   material per design with a 4-step gradient, colours baked as vertex colours with a soft top-to-bottom shade, a rim
   light, and inverted-hull outlines. Geometry is built once per design and quality and shared by every copy.
   Gear: outfit pieces are modelled after the game's own gear catalog (g3d.js: Crimson Scale Cuirass, Crimson
   Pauldrons, Steelwrap Bracers, Ironstep Greaves, Sovereign Hat, Wanderer's Widebrim, Shadow Cowl, Jade Knot
   Headband, Sentinel Half-Mask, Dune Wrap, Shadowguard masks / cloaks / mantle / chestplates, Dusk Katana, Crimson
   Shortblade, Field and Twin-Edge Kunai, Wayfarer Staff); all shapes are original and none copies an anime design.
   Effects kept from m269: aura shell, orbiting motes, ability pulse rings, health phases (66 % / 33 %) that light up
   extra parts and brighten the glow, and each boss's signature effect. */
(function (G) {
  "use strict";
  if (G.SL2Rig270b) return;
  var VERSION = "m270b-rig-1", TAU = Math.PI * 2, PI = Math.PI;

  /* ================================================================== geometry kit (pure, no THREE needed) */
  function rgb(c) { return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]; }
  function mixc(a, b, k) { var A = rgb(a), B = rgb(b); return (Math.round((A[0] + (B[0] - A[0]) * k) * 255) << 16) | (Math.round((A[1] + (B[1] - A[1]) * k) * 255) << 8) | Math.round((A[2] + (B[2] - A[2]) * k) * 255); }
  function shade(c, k) { return k >= 1 ? mixc(c, 0xffffff, Math.min(1, k - 1)) : mixc(0, c, Math.max(0, k)); }
  function nrm(v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  // XYZ euler (three.js default order): R = Rx * Ry * Rz
  function rotM(r) {
    var a = Math.cos(r[0]), b = Math.sin(r[0]), c = Math.cos(r[1]), d = Math.sin(r[1]), e = Math.cos(r[2]), f = Math.sin(r[2]);
    var ae = a * e, af = a * f, be = b * e, bf = b * f;
    return [c * e, -c * f, d, af + be * d, ae - bf * d, -b * c, bf - ae * d, be + af * d, a * c];
  }
  function mv(M, v) { return [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]]; }

  // Kit: triangles go into buckets ("s" solid, "g" glow, "p2"/"p3" glow parts shown from that health phase on)
  function Kit(q, mul) { this.q = q; this.qf = (q === "high" ? 1 : q === "medium" ? .62 : .38) * (mul || 1); this.B = {}; this.st = []; this.tris = 0; this.gradK = .16; }
  Kit.prototype.seg = function (n, min) { return Math.max(min || 4, Math.round(n * this.qf)); };
  Kit.prototype.push = function (p, r, s) { this.st.push({ p: p || [0, 0, 0], R: rotM(r || [0, 0, 0]), s: s || [1, 1, 1] }); return this; };
  Kit.prototype.pop = function () { this.st.pop(); return this; };
  Kit.prototype.at = function (p, r, s, fn) { this.push(p, r, s); try { fn(); } finally { this.pop(); } return this; };
  Kit.prototype.xp = function (v) { for (var i = this.st.length - 1; i >= 0; i--) { var t = this.st[i]; v = mv(t.R, [v[0] * t.s[0], v[1] * t.s[1], v[2] * t.s[2]]); v = [v[0] + t.p[0], v[1] + t.p[1], v[2] + t.p[2]]; } return v; };
  Kit.prototype.xn = function (n) { for (var i = this.st.length - 1; i >= 0; i--) { var t = this.st[i]; n = nrm(mv(t.R, [n[0] / t.s[0], n[1] / t.s[1], n[2] / t.s[2]])); } return n; };
  Kit.prototype.bk = function (k) { return this.B[k] || (this.B[k] = { p: [], n: [], c: [] }); };
  // one triangle: points a,b,c with normals and colours (arrays); winding fixed from the normals
  Kit.prototype.tri = function (k, a, b, c, na, nb, nc, ca, cb, cc) {
    var A = this.xp(a), Bp = this.xp(b), C = this.xp(c), NA = this.xn(na), NB = this.xn(nb), NC = this.xn(nc);
    var f = cross([Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]], [C[0] - A[0], C[1] - A[1], C[2] - A[2]]);
    var s = NA[0] + NB[0] + NC[0], t = NA[1] + NB[1] + NC[1], u = NA[2] + NB[2] + NC[2];
    var K = this.bk(k);
    if (f[0] * s + f[1] * t + f[2] * u < 0) { var x = Bp; Bp = C; C = x; x = NB; NB = NC; NC = x; x = cb; cb = cc; cc = x; }
    K.p.push(A[0], A[1], A[2], Bp[0], Bp[1], Bp[2], C[0], C[1], C[2]);
    K.n.push(NA[0], NA[1], NA[2], NB[0], NB[1], NB[2], NC[0], NC[1], NC[2]);
    K.c.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
    this.tris++;
  };
  // parametric grid: f(u, v) -> [x, y, z, nx, ny, nz]; colour is shaded from top (v=0) to bottom (v=1)
  Kit.prototype.grid = function (o, nu, nv, f) {
    var k = o.k || (o.glow ? (o.phase ? "p" + o.phase : "g") : "s"), col = rgb(o.c), g = o.grad == null ? this.gradK : o.grad, P = [], C = [], i, j;
    for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++) {
      var u = i / nu, v = j / nv, r = f(u, v); P.push(r);
      var sh = o.glow ? 1 : (1 + g * .35) - g * (o.gv ? o.gv(u, v) : v), cc = o.cf ? rgb(o.cf(u, v)) : col;
      C.push([Math.min(1, cc[0] * sh), Math.min(1, cc[1] * sh), Math.min(1, cc[2] * sh)]);
    }
    var W = nu + 1;
    for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) {
      var a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      if (!o.skip || !o.skip(i, j)) {
        if (!degen(P[a], P[b], P[d])) this.tri(k, P[a].slice(0, 3), P[b].slice(0, 3), P[d].slice(0, 3), P[a].slice(3), P[b].slice(3), P[d].slice(3), C[a], C[b], C[d]);
        if (!degen(P[a], P[d], P[c])) this.tri(k, P[a].slice(0, 3), P[d].slice(0, 3), P[c].slice(0, 3), P[a].slice(3), P[d].slice(3), P[c].slice(3), C[a], C[d], C[c]);
      }
    }
  };
  function degen(a, b, c) { var f = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]); return f[0] * f[0] + f[1] * f[1] + f[2] * f[2] < 1e-14; }

  // ellipsoid (smooth). o: {c, glow, phase, grad, cut: fraction of the bottom to leave open (0..1)}
  Kit.prototype.ell = function (o, rx, ry, rz, seg) {
    var nu = this.seg(seg || 14, 6), nv = Math.max(3, Math.round(nu / 2)), top = o.top || 0, bot = o.bot || 1;
    this.grid(o, nu, nv, function (u, v) {
      var th = (top + (bot - top) * v) * PI, ph = u * TAU, st = Math.sin(th), x = rx * st * Math.cos(ph), y = ry * Math.cos(th), z = rz * st * Math.sin(ph);
      var n = nrm([x / (rx * rx), y / (ry * ry), z / (rz * rz)]); return [x, y, z, n[0], n[1], n[2]];
    });
  };
  // lathe around Y: prof = [[r, y], ...] from top to bottom; sx/sz squash; a0..a1 partial arc (radians, 0 = +x)
  Kit.prototype.lathe = function (o, prof, seg, sx, sz, a0, a1) {
    sx = sx || 1; sz = sz || 1; a0 = a0 == null ? 0 : a0; a1 = a1 == null ? TAU : a1;
    var nu = this.seg(Math.max(6, Math.round((seg || 16) * (a1 - a0) / TAU)), 4), n = prof.length - 1, Nn = [];
    for (var i = 0; i <= n; i++) {
      var p0 = prof[Math.max(0, i - 1)], p1 = prof[Math.min(n, i + 1)], dr = p1[0] - p0[0], dy = p1[1] - p0[1];
      var l = Math.sqrt(dr * dr + dy * dy) || 1; Nn.push([-dy / l, dr / l]);
    }
    if (o.flip) for (var q = 0; q < Nn.length; q++) Nn[q] = [-Nn[q][0], -Nn[q][1]];
    this.grid(o, nu, n, function (u, v) {
      var j = Math.round(v * n), pr = prof[j], ph = a0 + (a1 - a0) * u, c = Math.cos(ph), s = Math.sin(ph), nn = Nn[j];
      var N = nrm([nn[0] * c / sx, nn[1], nn[0] * s / sz]); return [pr[0] * c * sx, pr[1], pr[0] * s * sz, N[0], N[1], N[2]];
    });
  };
  // shell: a partial lathe with thickness t (armour plates, masks, hoods, hat brims), closed edges
  Kit.prototype.shell = function (o, prof, seg, sx, sz, a0, a1, t) {
    this.lathe(o, prof, seg, sx, sz, a0, a1);
    var inner = prof.map(function (p) { return [Math.max(0, p[0] - t), p[1]]; });
    var oi = {}; for (var k in o) oi[k] = o[k]; oi.flip = !o.flip; this.lathe(oi, inner, seg, sx, sz, a0, a1);
    var full = a1 - a0 >= TAU - 1e-6, me = this;
    function rim(pa, pb, ph) { // edge strip along the profile at angle ph
      var c = Math.cos(ph), s = Math.sin(ph);
      me.grid(o, 1, prof.length - 1, function (u, v) { var j = Math.round(v * (prof.length - 1)), r = (u ? pb : pa)[j][0]; var n = nrm([-s * (ph === a0 ? 1 : -1) / sx, 0, c * (ph === a0 ? 1 : -1) / sz]); return [r * c * sx, pa[j][1], r * s * sz, n[0], n[1], n[2]]; });
    }
    if (!full) { rim(inner, prof, a0); rim(inner, prof, a1); }
    var nu = this.seg(Math.max(6, Math.round((seg || 16) * (a1 - a0) / TAU)), 4);
    [0, prof.length - 1].forEach(function (j) { // top and bottom lips
      var up = j === 0 ? 1 : -1;
      me.grid(o, nu, 1, function (u, v) { var ph = a0 + (a1 - a0) * u, r = (v ? prof : inner)[j][0]; return [r * Math.cos(ph) * sx, prof[j][1], r * Math.sin(ph) * sz, 0, up, 0]; });
    });
  };
  // limb: tapered capsule hanging down from the pivot (y = 0) to -len; sx / sz flatten it
  Kit.prototype.limb = function (o, len, r1, r2, seg, sx, sz, y0) {
    y0 = y0 || 0; var P = [], cap = 4, i;
    for (i = 0; i <= cap; i++) { var a = (i / cap) * PI / 2; P.push([r1 * Math.sin(a), y0 + r1 * .6 * Math.cos(a)]); }
    var mid = 3; for (i = 1; i < mid; i++) { var k = i / mid; P.push([r1 + (r2 - r1) * k + Math.sin(k * PI) * (r1 + r2) * .06, y0 - len * k]); }
    for (i = 0; i <= cap; i++) { var b = (i / cap) * PI / 2; P.push([r2 * Math.cos(b), y0 - len - r2 * .6 * Math.sin(b)]); }
    this.lathe(o, P, seg || 12, sx, sz);
  };
  // tube through points with radii (horns, tails, scarf ends, fingers, staffs, blades with sx)
  Kit.prototype.tube = function (o, pts, rad, seg, flat) {
    var n = pts.length - 1, nu = this.seg(seg || 8, 4), T = [], Nr = [], Bi = [], i;
    for (i = 0; i <= n; i++) { var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)]; T.push(nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]])); }
    var up = Math.abs(T[0][1]) > .9 ? [1, 0, 0] : [0, 1, 0], N0 = nrm(cross(up, T[0]));
    for (i = 0; i <= n; i++) { var Bv = nrm(cross(T[i], N0)); N0 = nrm(cross(Bv, T[i])); Nr.push(N0); Bi.push(Bv); }
    flat = flat || 1;
    this.grid(o, nu, n, function (u, v) {
      var j = Math.round(v * n), ph = u * TAU, c = Math.cos(ph), s = Math.sin(ph), r = typeof rad === "number" ? rad : rad[j], p = pts[j], N = Nr[j], Bv = Bi[j];
      var d = [N[0] * c + Bv[0] * s * flat, N[1] * c + Bv[1] * s * flat, N[2] * c + Bv[2] * s * flat], dn = nrm([N[0] * c + Bv[0] * s / flat, N[1] * c + Bv[1] * s / flat, N[2] * c + Bv[2] * s / flat]);
      return [p[0] + d[0] * r, p[1] + d[1] * r, p[2] + d[2] * r, dn[0], dn[1], dn[2]];
    });
  };
  // torus (rings, belts, halos); arc < 2pi for partial rings; rs / ts tube and ring segments
  Kit.prototype.torus = function (o, R, r, ts, rs, arc, sy) {
    arc = arc || TAU; sy = sy || 1; var nu = this.seg(ts || 24, 8), nv = this.seg(rs || 8, 4);
    this.grid(o, nu, nv, function (u, v) {
      var a = u * arc, b = v * TAU, x = (R + r * Math.cos(b)) * Math.cos(a), z = (R + r * Math.cos(b)) * Math.sin(a), y = r * Math.sin(b) * sy;
      var n = nrm([Math.cos(b) * Math.cos(a), Math.sin(b) / sy, Math.cos(b) * Math.sin(a)]); return [x, y, z, n[0], n[1], n[2]];
    });
  };
  // bevelled plate (rounded box): half sizes e, bevel radius r; used for soles, buckles, plates. Rounded on every edge.
  Kit.prototype.plate = function (o, w, h, d, r, bs) {
    var e = [w / 2, h / 2, d / 2], me = this; r = Math.min(r, e[0] * .95, e[1] * .95, e[2] * .95); bs = this.q === "low" ? 1 : (bs || 2);
    function coords(ex) { var L = [], k; for (k = bs; k >= 1; k--) L.push(-(ex - r) - r * Math.tan(k / bs * PI / 4)); L.push(-(ex - r)); L.push(ex - r); for (k = 1; k <= bs; k++) L.push(ex - r + r * Math.tan(k / bs * PI / 4)); return L; }
    var C = [coords(e[0]), coords(e[1]), coords(e[2])];
    for (var ax = 0; ax < 3; ax++) for (var sg = -1; sg <= 1; sg += 2) {
      var a1 = (ax + 1) % 3, a2 = (ax + 2) % 3, L1 = C[a1], L2 = C[a2];
      me.grid(o, L1.length - 1, L2.length - 1, function (u, v) {
        var vv = [0, 0, 0]; vv[ax] = sg * e[ax]; vv[a1] = L1[Math.round(u * (L1.length - 1))]; vv[a2] = L2[Math.round(v * (L2.length - 1))];
        var qv = [Math.max(-(e[0] - r), Math.min(e[0] - r, vv[0])), Math.max(-(e[1] - r), Math.min(e[1] - r, vv[1])), Math.max(-(e[2] - r), Math.min(e[2] - r, vv[2]))];
        var n = nrm([vv[0] - qv[0], vv[1] - qv[1], vv[2] - qv[2]]); return [qv[0] + n[0] * r, qv[1] + n[1] * r, qv[2] + n[2] * r, n[0], n[1], n[2]];
      });
    }
  };
  // cloth panel with thickness: hangs from y=0 to -h, width w (flares to w*(1+flare) at the hem), bent around the body
  // (bend = depth of the curve), hem wave, optional pointed tip. Front faces +z.
  Kit.prototype.panel = function (o, w, h, t, bend, flare, wave, tip) {
    var nu = this.seg(8, 3), nv = this.seg(6, 2), me = this;
    function P(u, v, side) {
      var x = (u - .5) * w * (1 + (flare || 0) * v), y = -h * v - (tip ? tip * h * (1 - Math.abs(u - .5) * 2) * v * v : 0);
      var z = -(bend || 0) * Math.pow((u - .5) * 2, 2) + (wave ? Math.sin(u * PI * 3) * wave * v : 0);
      var dz = -(bend || 0) * 2 * (u - .5) * 4 / (w || 1), n = nrm([-dz * side * .5, .05, side]);
      return [x, y, z + side * t / 2, n[0], n[1], n[2]];
    }
    this.grid(o, nu, nv, function (u, v) { return P(u, v, 1); });
    this.grid(o, nu, nv, function (u, v) { return P(u, v, -1); });
    this.grid(o, 1, nv, function (u, v) { var a = P(0, v, u ? 1 : -1); return [a[0], a[1], a[2], -1, 0, 0]; });
    this.grid(o, 1, nv, function (u, v) { var a = P(1, v, u ? 1 : -1); return [a[0], a[1], a[2], 1, 0, 0]; });
    this.grid(o, nu, 1, function (u, v) { var a = P(u, 1, v ? 1 : -1); return [a[0], a[1], a[2], 0, -1, 0]; });
  };
  // cone / spike from base (y=0) to tip (y=h)
  Kit.prototype.spike = function (o, r, h, seg, sx, sz) { this.lathe(o, [[0, h], [r * .35, h * .55], [r, 0], [0, 0]], seg || 8, sx, sz); };
  Kit.prototype.out = function () { return this.B; };

  /* ================================================================== the player's rig (numbers from game.js vE) */
  var BUILDS = { slim: [.86, .9, .86], broad: [1.14, 1.08, 1.12], heavy: [1.22, 1.3, 1.2] };
  function rigDims(build, fem) {
    var B = BUILDS[build] || [1, 1, 1], L = B[2];
    var M = (fem ? .5 : .58) * B[0], b = (fem ? .27 : .3) * B[1], aw = (fem ? .19 : .22) * L;
    return { B: B, M: M, b: b, aw: aw, lw: M * .43, ld: b * .88, fem: !!fem,
      shX: M / 2 + aw / 2 + .015, shY: .49, el: -.29, hand: -.29, hipX: M * .255, hipY: -.06, kn: -.41, foot: -.36,
      hipsY: .92, torsoY: .1, headY: .79, headC: .08, headW: .5, headH: .48, headD: .484, eyeX: .085, eyeY: .065 };
  }
  // a stand-in object tree with the same pivots as the player's character (used when the game's builder is absent)
  function portRig(T, dims) {
    function g(x, y, z, parent) { var o = new T.Group(); o.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(o); return o; }
    var root = g(), body = g(0, 0, 0, root), hips = g(0, dims.hipsY, 0, body), torso = g(0, dims.torsoY, 0, hips), head = g(0, dims.headY, 0, torso);
    function arm(s) { var sh = g(s * dims.shX, dims.shY, 0, torso), el = g(0, dims.el, 0, sh); return { sh: sh, el: el, hand: null }; }
    function leg(s) { var hp = g(s * dims.hipX, dims.hipY, 0, hips), kn = g(0, dims.kn, 0, hp); return { hp: hp, kn: kn }; }
    var parts = { hips: hips, torso: torso, head: head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1) };
    var k = g(0, -.36, .05, parts.armR.el); k.visible = false; parts.kunai = k;
    return { root: root, body: body, parts: parts, real: false };
  }
  // the player's animate() (game.js PE, blocky branch), ported line by line. QI / eP / IE are the game's tables.
  var QI = { light1: 1, light2: 1, light3: 1, heavy: 1, block: 1, dodge: 1, hurt: 1, cast: 1, "throw": 1, stunned: 1, dead: 1 };
  var EP = [[[-1.252, .381, -.102, 1.132], [-1.256, .381, -.094, 1.131]], [[-1.957, .381, .006, 1.054], [-1.95, .381, -.008, 1.053]], [[-1.237, .381, .286, 1.05], [-1.571, .381, -.001, 1.189]]], IE = .1;
  function makeAnimate(rig, npc) {
    var A = { phase: 0, clock: 0, land: -1, air: 0, wp: 0 }, F = rig.parts, f = rig.body;
    return function (P, H) {
      H = H || {}; var W = H.state || "idle", U = H.t || 0, spd = H.speed || 0, gr = H.grounded !== false;
      A.clock += P; A.phase += P * (3 + spd * 1.5);
      var N = A.phase, L = Math.min(1, spd / 6), O = 0, j = 0, $ = 0, I = 0, K = 0, Q = 0, Z = 0, ee = 0, ve = 0, Se = 0, ue = 0, oe = 0, ne = 0, Gz = 0, se = 0, ce, be, re, Ie, He, Fe;
      if (spd > .3 && gr) { ce = Math.sin(N); K = ce * .9 * L; Q = -ce * .9 * L; Z = Math.max(0, -Math.cos(N)) * 1.1 * L; ee = Math.max(0, Math.cos(N)) * 1.1 * L; ue = Math.abs(Math.sin(N)) * .07 * L; ve = .35 * L; if (spd > 6.5) { O = 1.3; j = 1.3; $ = -.2; I = -.2; ve = .55; } else { O = -ce * .7; j = ce * .7; $ = -.4; I = -.4; } }
      else { ce = Math.sin(A.clock * 1000 / 600) * .03; ue = ce * .5; O = .05 + ce; j = .05 - ce; $ = -.25; I = -.25; ne = .08; Gz = -.08; }
      if (!gr) { K = -.5; Q = .3; Z = .9; ee = .4; O = -.6; j = -.6; ne = .6; Gz = -.6; }
      if (F.kunai) F.kunai.visible = false;
      if (W === "light1" || W === "light2" || W === "light3") {
        ce = Math.min(1, U / .12); be = 1 - ce;
        if (W === "light1") { j = -1.6 * ce + .5 * be; I = -.2; Se = -.5 * ce + .3 * be; }
        if (W === "light2") { O = -1.6 * ce + .5 * be; $ = -.2; Se = .5 * ce - .3 * be; }
        if (W === "light3") { Q = -1.4 * ce; ee = .2; ve = -.3 * ce; Se = -.8 * ce; O = -.5; j = .4; }
      } else if (W === "heavy") { ce = Math.min(1, U / .3); be = U > .3 ? Math.min(1, (U - .3) / .08) : 0; j = -2.6 * ce + 3.8 * be; O = -2.6 * ce + 3.8 * be; I = -.3; $ = -.3; ve = -.3 * ce + .7 * be; ne = .3; Gz = -.3; }
      else if (W === "block") { O = -1.5; j = -1.5; $ = -1.9; I = -1.9; ne = -.5; Gz = .5; ve = .15; K = .3; Q = -.3; Z = .4; ee = .4; ue = -.06; }
      else if (W === "dodge") { ce = Math.min(1, U / .35); se = ce * TAU; ve = .6; Z = 1.5; ee = 1.5; K = -1; Q = -1; ue = -.25 * Math.sin(ce * PI); }
      else if (W === "hurt") { ve = -.4 * Math.max(0, 1 - U / .3); oe = -.3; O = -.4; j = -.4; }
      else if (W === "cast") { var hs = Math.floor(U / .12) % 3; O = -1.2 - (hs === 1 ? .35 : 0); j = -1.2 - (hs === 2 ? .35 : 0); $ = -1.4 + (hs === 0 ? .2 : 0); I = -1.4 + (hs === 0 ? .2 : 0); ne = -.55 - (hs === 1 ? .1 : 0); Gz = .55 + (hs === 2 ? .1 : 0); Se = Math.sin(U * 40) * .06; ue = -.04; }
      else if (W === "throw") { ce = Math.min(1, U / .12); j = -2.2 + 2.6 * ce; Gz = -.3; Se = -.4 + .6 * ce; }
      else if (W === "stunned") { oe = .3 + Math.sin(U * 6) * .05; O = .2; j = .2; ve = .1; }
      else if (W === "dead") { f.rotation.x = -Math.min(PI / 2, U * 4); f.position.y = Math.min(.2, U); }
      var te = 0, ge = 0, ae = 0, Le = 1, Be = 0, q = 0, z = 0;
      ce = A.clock; be = !QI[W];
      if (gr) { if ((A.air || 0) > .12) A.land = 0; A.air = 0; if (A.land >= 0) { A.land += P; if (A.land > .24) A.land = -1; } } else { A.air = (A.air || 0) + P; A.land = -1; }
      if (be && !gr) {
        re = A.air;
        if (re < .1) { Ie = re / .1; Le = .88 + .2 * Ie; Z = ee = .9 * (1 - Ie) + .1; K = Q = -.45 * (1 - Ie); O = j = -2.3 * Ie; $ = I = -.25; ne = .15; Gz = -.15; ve = 0; }
        else { Ie = Math.min(1, (re - .1) / .15); He = Math.min(1, Math.max(0, (re - .55) / .3)); K = Q = -1.25 * Ie * (1 - He) - .35 * He; Z = ee = 1.8 * Ie * (1 - He) + .45 * He; O = j = -.75 + .35 * He; $ = I = -1.2 + .7 * He; ne = .3; Gz = -.3; ve = .3 * (1 - He); Le = 1.06 - .06 * Ie; }
      } else if (be && A.land >= 0) { re = 1 - A.land / .24; Le = 1 - .2 * re; Z = ee = 1.05 * re; K = Q = -.55 * re; ue = -.13 * re; O = j = .3 * re; ne = .55 * re; Gz = -.55 * re; ve = .25 * re; }
      else if (be && npc && spd > .3 && spd < 3.5) { A.wp = (A.wp || 0) + P * (2.2 + spd * 1.9); re = Math.sin(A.wp); Ie = Math.min(1, spd / 1.6); K = re * .5 * Ie; Q = -re * .5 * Ie; Z = Math.max(0, -Math.cos(A.wp)) * .55 * Ie; ee = Math.max(0, Math.cos(A.wp)) * .55 * Ie; ue = Math.abs(re) * .025 * Ie; ae = -re * .04 * Ie; O = -re * .38 * Ie + .04; j = re * .38 * Ie + .04; $ = I = -.3; ne = .09; Gz = -.09; ve = .06 * Ie; Se = re * .07 * Ie; }
      else if (be && spd > .3) { re = Math.sin(N); K = re * L; Q = -re * L; Z = Math.max(0, -Math.cos(N)) * 1.25 * L; ee = Math.max(0, Math.cos(N)) * 1.25 * L; ue = Math.abs(Math.sin(N)) * .08 * L; ae = -re * .08 * L; if (spd > 6.5) { O = j = 1.25; $ = I = -.3; ve = .62; ne = -.12; Gz = .12; Se = re * .08; } else { O = -re * .85 * L; j = re * .85 * L; $ = -.5 - Math.max(0, re) * .6; I = -.5 - Math.max(0, -re) * .6; ne = .1; Gz = -.1; ve = .32 * L; Se = re * .16 * L; } }
      else if (be) { re = Math.sin(ce * 2.2); Ie = Math.sin(ce * .55); He = ce % 8; Fe = Math.floor(ce / 8) % 2 ? 1 : -1; ue = re * .012; Le = 1 + re * .012; O = .06 + re * .03; j = .06 - re * .03; $ = I = -.22; ne = .1; Gz = -.1; Be = Ie * .025; q = Ie * .03; Z = Math.max(0, Ie) * .2; ee = Math.max(0, -Ie) * .2; K = -Z * .45; Q = -ee * .45; if (He > 5.2 && He < 7.4) { var ft = (He - 5.2) / 2.2; ae = Math.sin(ft * PI) * .55 * Fe; oe = Math.sin(ft * PI) * -.06; } }
      if (W === "cast") { re = EP[Math.min(2, Math.floor(U / .13))]; O = re[0][0]; ne = re[0][1]; $ = re[0][2]; te = re[0][3]; j = re[1][0]; Gz = -re[1][1]; I = re[1][2]; ge = -re[1][3]; Se = 0; ue = -.03; oe = .12; ve = .05; K = .12; Q = -.12; Z = ee = .2; z = IE; }
      else { if (ne > 0) ne = 0; if (Gz < 0) Gz = 0; }
      var J = function (c, b2, r2) { return c + (b2 - c) * Math.min(1, P * (r2 || 14)); };
      var aL = F.armL, aR = F.armR;
      aL.sh.rotation.x = J(aL.sh.rotation.x, O); aR.sh.rotation.x = J(aR.sh.rotation.x, j); aL.sh.rotation.z = J(aL.sh.rotation.z, ne); aR.sh.rotation.z = J(aR.sh.rotation.z, Gz);
      aL.el.rotation.x = J(aL.el.rotation.x, $); aR.el.rotation.x = J(aR.el.rotation.x, I);
      F.legL.hp.rotation.x = J(F.legL.hp.rotation.x, K, 18); F.legR.hp.rotation.x = J(F.legR.hp.rotation.x, Q, 18); F.legL.kn.rotation.x = J(F.legL.kn.rotation.x, Z, 18); F.legR.kn.rotation.x = J(F.legR.kn.rotation.x, ee, 18);
      F.torso.rotation.y = J(F.torso.rotation.y, Se, 20); F.head.rotation.x = J(F.head.rotation.x, oe);
      if (W !== "dead") { f.rotation.x = J(f.rotation.x, ve * .6, 10); f.position.y = J(f.position.y, ue, 20); f.rotation.y = W === "dodge" ? se : J(f.rotation.y, 0, 20); }
      aL.sh.position.z = aR.sh.position.z = J(aL.sh.position.z, z, 30);
      if (W === "cast") { aL.sh.rotation.x = J(aL.sh.rotation.x, O); aR.sh.rotation.x = J(aR.sh.rotation.x, j); aL.sh.rotation.z = J(aL.sh.rotation.z, ne); aR.sh.rotation.z = J(aR.sh.rotation.z, Gz); aL.el.rotation.x = J(aL.el.rotation.x, $); aR.el.rotation.x = J(aR.el.rotation.x, I); }
      aL.el.rotation.z = J(aL.el.rotation.z, te, 16); aR.el.rotation.z = J(aR.el.rotation.z, ge, 16);
      var ck = aL.sh.position.z / IE, arms = [[aL, 1], [aR, -1]];
      for (var a = 0; a < 2; a++) { var bb = arms[a][0], rs = arms[a][1], ii = -bb.sh.rotation.x, h1 = Math.min(1, Math.max(0, (ii - .8) / .4), ck), f1 = Math.min(1, Math.max(0, (ii - 1) / .2), ck); if (bb.sh.rotation.z * rs > .4 * h1) bb.sh.rotation.z = rs * .4 * h1; if (bb.el.rotation.z * rs > 1.2 * f1) bb.el.rotation.z = rs * 1.2 * f1; }
      F.head.rotation.y = J(F.head.rotation.y, ae, W === "idle" ? 4 : 10); f.scale.y = J(f.scale.y, Le, 22); f.scale.x = f.scale.z = 1 + (1 - f.scale.y) * .5;
      F.hips.position.x = J(F.hips.position.x, Be, 4); if (W !== "dodge" && W !== "dead") f.rotation.z = J(f.rotation.z, q, 4);
      if (F.cloak) F.cloak.rotation.x = J(F.cloak.rotation.x, .15 + L * .6, 6);
    };
  }
  // the game's own player builder, when it is there (in the game): same pivots, same animate, its meshes hidden
  function lookOf(D) {
    var hex = function (c) { return "#" + ("000000" + c.toString(16)).slice(-6); };
    return { body: D.fem ? "female" : "male", build: D.build || "normal", style: "blocky", outfit: hex(D.col[0]), skin: hex(D.skin || 0xe8b896), hair: hex(D.hairC || D.col[2]),
      hairstyle: "short", eyes: hex(D.eyeC || D.col[3]), face: "default", mask: "none", headband: "none", cloak: "none", height: 1 };
  }
  function realRig(D) {
    var mk = G.__SL2buildChar; if (typeof mk !== "function" || G.__slM270bPortRig) return null;
    var m = mk(lookOf(D), { npc: true, outline: false });
    if (!m || !m.root || !m.parts || !m.parts.armL || !m.parts.legL || typeof m.animate !== "function") return null;
    var hid = []; m.root.traverse(function (o) { if ((o.isMesh || o.isPoints || o.isLine) && o.visible) { o.visible = false; hid.push(o); } });
    return { root: m.root, body: m.body || m.root.children[0], parts: m.parts, real: true, model: m, hidden: hid };
  }

  /* ================================================================== designs: who wears what (all original) */
  // col = [main, accent, dark, glow] (the boss's own colours from boss100 / boss107 / sl2m2). scale: bosses 1.3x to 2x.
  // gear names are the game's catalog items (g3d.js) the piece is modelled after; ids starting "sl2:" are SL2 originals.
  var D270B = {
    azure:      { scale: 1.4, build: "normal", skin: 0xe6c2a0, hair: "long", hairC: 0x10302e, eyeG: 1,
                  wear: ["robe", "sash", "pauldrons", "bracers", "gloves"], head: "sovhat", mask: null, back: "longcloak", weapon: "staff", sig: "pools",
                  gear: ["g3_sovhat Sovereign Hat", "g3_sglong Shadowguard Long Cloak", "g3_pauld Crimson Pauldrons", "g3_brace Steelwrap Bracers", "g3_staff Wayfarer Staff"] },
    regent:     { scale: 1.45, build: "broad", skin: 0xe2b48e, hair: "swept", hairC: 0x2a0c0a, eyeG: 1,
                  wear: ["cuirass", "pauldrons", "tunic", "bracers", "greaves", "gloves"], head: "crown", mask: null, back: "travelcloak", weapon: "katana", sig: "crownring",
                  gear: ["g3_scale Crimson Scale Cuirass", "g3_pauld Crimson Pauldrons", "g3_brace Steelwrap Bracers", "g3_greave Ironstep Greaves", "g3_sgcloak Crimson Travel Cloak", "g3_katana Dusk Katana"] },
    varek:      { scale: 1.4, build: "slim", skin: 0xb9b2c8, hair: "none", eyeG: 1,
                  wear: ["coat", "plate", "bracers", "greaves", "gloves"], head: null, mask: "raven", back: "hoodcloak", weapon: "gatestaff", sig: "gate",
                  gear: ["g3_sghood Shadowguard Hooded Cloak", "g3_sgraven Shadowguard Raven Mask", "g3_sgplate Shadowguard Chestplate", "g3_greave Ironstep Greaves", "g3_staff Wayfarer Staff (gate head)"] },
    seryth:     { scale: 1.4, build: "slim", fem: 1, skin: 0xf0dccc, hair: "long", hairC: 0xe8eef8, eyeG: 1,
                  wear: ["robe", "sash", "mantle", "bracers", "gloves"], head: "circlet", mask: "half", back: null, weapon: "crescent", sig: "arcs",
                  gear: ["g3_sent Sentinel Half-Mask", "g3_sgmantle Shadowguard Mantle", "g3_brace Steelwrap Bracers", "sl2:Solmourn Crescent"] },
    shuraen:    { scale: 1.5, build: "broad", skin: 0xd8a27c, hair: "topknot", hairC: 0x1e1c24, eyeG: 1,
                  wear: ["heavyplate", "pauldrons", "tunic", "bracers", "greaves", "gloves"], head: "warhelm", mask: null, back: "banners", weapon: "cleaver", sig: "gaze",
                  gear: ["g3_sgplate2 Reinforced Shadowguard Plate", "g3_pauld Crimson Pauldrons", "g3_brace Steelwrap Bracers", "g3_greave Ironstep Greaves", "sl2:Ancestral cleaver"] },
    origin:     { scale: 1.9, build: "slim", skin: 0xece0f4, hair: "long", hairC: 0xf4ecff, eyeG: 1, float: 1,
                  wear: ["robe", "longrobe", "sash", "mantle"], head: "circlet", mask: null, back: "longcloak", weapon: null, sig: "sun",
                  gear: ["g3_sglong Shadowguard Long Cloak", "g3_sgmantle Shadowguard Mantle"] },
    construct:  { scale: 1.6, build: "heavy", skin: 0x6a6070, hair: "none", eyeG: 1,
                  wear: ["plate", "pauldrons", "bracers", "greaves", "gloves", "limbplates"], head: "visorhelm", mask: null, back: null, weapon: "armblades", sig: "core",
                  gear: ["g3_sgplate Shadowguard Chestplate", "g3_pauld Crimson Pauldrons", "g3_brace Steelwrap Bracers", "g3_greave Ironstep Greaves"] },
    rimefang:   { scale: 1.3, build: "slim", skin: 0xd8e0ea, hair: "spiky", hairC: 0xe8eef4, eyeG: 1,
                  wear: ["tunic", "furmantle", "bracers", "wraps"], head: null, mask: "wolf", back: null, weapon: "claws", sig: "frost", tail: 1,
                  gear: ["g3_sgwolf Shadowguard Wolf Mask", "g3_sgmantle Shadowguard Mantle (fur)", "g3_dkunai Twin-Edge Kunai (ice claws)"] },
    rimefang_elder: { scale: 1.8, build: "heavy", skin: 0xc8d4e4, hair: "spiky", hairC: 0xd8e4f0, eyeG: 1,
                  wear: ["tunic", "furmantle", "pauldrons", "bracers", "greaves", "wraps"], head: "icecrown", mask: "wolf", back: "travelcloak", weapon: "claws", sig: "mist", tail: 1,
                  gear: ["g3_sgwolf Shadowguard Wolf Mask", "g3_sgmantle Shadowguard Mantle (fur)", "g3_pauld Crimson Pauldrons", "g3_greave Ironstep Greaves"] },
    hellhorn:   { scale: 1.75, build: "heavy", skin: 0xa86048, hair: "none", eyeG: 1,
                  wear: ["cuirass", "tunic", "bracers", "greaves", "gloves", "wraps"], head: "horns", mask: "wrap", back: null, weapon: "greatclub", sig: "embers",
                  gear: ["g3_scale Crimson Scale Cuirass", "g3_dune Dune Wrap", "g3_brace Steelwrap Bracers", "g3_greave Ironstep Greaves"] },
    thornknight:{ scale: 1.5, build: "broad", skin: 0xe0b896, hair: "none", eyeG: 1,
                  wear: ["plate", "pauldrons", "tunic", "bracers", "greaves", "gloves"], head: "knighthelm", mask: null, back: "travelcloak", weapon: "lance", sig: "thorns",
                  gear: ["g3_sgplate Shadowguard Chestplate", "g3_pauld Crimson Pauldrons", "g3_brace Steelwrap Bracers", "g3_greave Ironstep Greaves", "g3_sgcloak Crimson Travel Cloak"] },
    ronin:      { scale: 1, enemy: 1, build: "normal", skin: 0xdcae86, hair: "topknot", hairC: 0x1a1210,
                  wear: ["coat", "sash", "bracers", "wraps"], head: "widebrim", mask: null, back: null, weapon: "katana", sig: null,
                  gear: ["g3_brim Wanderer's Widebrim", "g3_brace Steelwrap Bracers", "g3_katana Dusk Katana"] },
    skirmisher: { scale: 1, enemy: 1, build: "slim", fem: 1, skin: 0xe8c0a0, hair: "none",
                  wear: ["tunic", "sash", "bracers", "wraps", "scarf"], head: "cowl", mask: "wrap", back: null, weapon: "kunai2", sig: null,
                  gear: ["g3_cowl Shadow Cowl", "g3_dune Dune Wrap", "g3_dkunai Twin-Edge Kunai"] },
    duelist:    { scale: 1, enemy: 1, build: "slim", skin: 0xe4c0a2, hair: "swept", hairC: 0x14161e,
                  wear: ["coat", "longcoat", "bracers", "gloves"], head: null, mask: "half", back: null, weapon: "shortblade", sig: null,
                  gear: ["g3_sent Sentinel Half-Mask", "g3_short Crimson Shortblade"] },
    drifter:    { scale: 1, enemy: 1, build: "normal", skin: 0xd6a880, hair: "spiky", hairC: 0x2c3a1e,
                  wear: ["tunic", "sash", "wraps", "scarf"], head: "jade", mask: null, back: "shortcloak", weapon: "windsword", sig: "airring",
                  gear: ["g3_jade Jade Knot Headband", "g3_sgshort Shadowguard Short Cloak", "g3_katana (wind-wrapped)"] },
    sentinel:   { scale: 1, enemy: 1, build: "broad", skin: 0xc8b4a0, hair: "none",
                  wear: ["plate", "mantle", "tunic", "bracers", "greaves", "gloves"], head: "cowl", mask: "half", back: null, weapon: "orbstaff", sig: "orb",
                  gear: ["g3_cowl Shadow Cowl", "g3_sent Sentinel Half-Mask", "g3_sgmantle Shadowguard Mantle", "g3_staff Wayfarer Staff"] },
    graveseam:  { scale: 1, enemy: 1, build: "heavy", skin: 0x9aa88a, hair: "none",
                  wear: ["heavyplate", "tunic", "wraps", "bracers"], head: null, mask: "wrap", back: null, weapon: "hook", sig: "corecore",
                  gear: ["g3_dune Dune Wrap", "g3_sgplate2 Reinforced Shadowguard Plate (patched)", "dw_gravehook (hook-chain)"] }
  };
  // fallback copy of the 17 names / colours, used when sl2boss269.js is not loaded (the boss file stays the source)
  var NAMES = { azure: ["The Azure Sovereign", [0x1fb8b0, 0xe6b84a, 0x14161c, 0x6ff7ee]], regent: ["The Vermilion Regent", [0xff4a1a, 0xffc24a, 0x2a0c0a, 0xff8a3a]],
    varek: ["Varek, Lord of the Hollow Gate", [0x6a5cff, 0x9fb4ff, 0x101020, 0x8f7bff]], seryth: ["Seryth, the Pale Archon", [0x7ac8ff, 0xffd56a, 0x1c1e26, 0xbfe8ff]],
    shuraen: ["Shuraen, the Ancestral Warlord", [0xff3a1a, 0xff8a5a, 0x1e1c24, 0xff5a2a]], origin: ["THE ORIGIN", [0xc9a0ff, 0xffe3a8, 0x120a1c, 0xe2c8ff]],
    construct: ["Origin Construct", [0xc9a0ff, 0x8a6cff, 0x2a2430, 0xd8b8ff]], rimefang: ["Rimefang", [0xe8eef4, 0x8ad8ff, 0x5a78a8, 0xff2a2a]],
    rimefang_elder: ["Elder Rimefang, the Frozen Maw", [0xd8e4f0, 0x6ac8ff, 0x3a5a90, 0xff1010]], hellhorn: ["Hellhorn Brute", [0xc42a22, 0xffd040, 0x2a1214, 0xff7a2a]],
    thornknight: ["Crimson Thornknight", [0xb8323a, 0xf0d0c0, 0x3a1418, 0x3aa8ff]], ronin: ["Crimson Band Ronin", [0xb01c1c, 0xe0b040, 0x2a1210, 0xffb0a0]],
    skirmisher: ["Ember-Tail Skirmisher", [0xd02a3a, 0xe0b04a, 0x2a1418, 0xffb8a8]], duelist: ["Blackcoat Duelist", [0x2c3040, 0xbfd0ff, 0x5a6070, 0xc8d4ff]],
    drifter: ["Galehilt Drifter", [0x3aa83a, 0xe8ffe0, 0x1c3a1e, 0xb8f0b0]], sentinel: ["Nightveil Sentinel", [0x9a7aff, 0xd2a640, 0x1e1630, 0xd0c0ff]],
    graveseam: ["Graveseam Hulk", [0x9ab87a, 0xd8e0a0, 0x34402a, 0xd8f0b0]] };
  var IDS = Object.keys(D270B);
  function design(id) {
    var d = D270B[id]; if (!d) return null; if (d._full) return d;
    var B = G.SL2Boss269, src = B && B.DESIGNS && B.DESIGNS[id], nm = NAMES[id];
    d.id = id; d.name = src ? src.name : nm[0]; d.col = (src && src.col) || nm[1]; d.lore = src ? src.lore : ""; d.from = src ? src.from : "boss107.js";
    d.boss = !d.enemy; d.dims = rigDims(d.build, d.fem); d._full = 1; return d;
  }

  /* ================================================================== dressing: build every piece on the rig's pivots */
  // bone keys: hips torso head shL elL handL shR elR handR hpL knL hpR knR | sway pivots: cloak skirtF skirtB tail scarf banner | weapon weaponL | sig
  function dress(D, q) {
    var K = {}, d = D.dims, c = D.col, main = c[0], acc = c[1], dark = c[2], glow = c[3];
    var metal = mixc(acc, 0xd8d8e0, .35), leather = mixc(dark, 0x5a3a22, .45), cloth2 = mixc(main, dark, .45), under = mixc(dark, 0x2a2a30, .3);
    var hi = q === "high", lo = q === "low", has = function (w) { return D.wear.indexOf(w) >= 0; };
    function k(b) { return K[b] || (K[b] = new Kit(q, D.enemy ? .72 : 1)); }
    var sk = { c: D.skin }, M = d.M, bd = d.b;
    var chestSZ = bd / M;

    /* ---------- body (always, under the clothes) ---------- */
    // torso: chest + waist as one smooth lathe (front/back depth from the player's rig: depth b, width M)
    var chest = [[0, .7], [.07, .695], [.11, .66], [M * .38, .62], [M * .5, .54], [M * .53, .42], [M * .49, .27], [M * .44, .13], [M * .45, .03], [M * .46, -.02], [0, -.04]];
    var topCol = has("plate") || has("heavyplate") || has("cuirass") ? under : main;
    k("torso").lathe({ c: topCol }, chest, 18, 1, chestSZ);
    k("torso").at([0, .7, 0], null, null, function () { k("torso").limb(sk, .09, .062, .068, 10); });            // neck
    // pelvis
    k("hips").lathe({ c: lo ? cloth2 : under }, [[0, .13], [M * .4, .12], [M * .47, .02], [M * .44, -.09], [M * .28, -.15], [0, -.16]], 16, 1, chestSZ);
    // head: skull, jaw, ears, nose, brows, eyes, mouth (the player's head sits at y .08 in the head pivot)
    var H = k("head"), eyeCol = D.eyeG ? glow : 0x3a2a20;
    H.at([0, .09, 0], null, null, function () { H.lathe(sk, [[0, .26], [.12, .245], [.2, .19], [.235, .1], [.235, .0], [.22, -.08], [.17, -.15], [.09, -.19], [0, -.2]], 18); });
    if (!D.mask || D.mask === "half" || D.mask === "wrap" || D.mask === "wolf") {
      for (var s = -1; s <= 1; s += 2) {
        H.at([s * .233, .08, -.01], null, null, function () { H.ell(sk, .03, .055, .04, 8); });                                       // ears
        H.at([s * d.eyeX, d.eyeY + .02, .214], [0, s * .25, 0], null, function () { H.ell({ c: 0xf4f0ea, grad: 0 }, .045, .032, .016, 10); }); // eye white
        H.at([s * d.eyeX, d.eyeY + .02, .226], [0, s * .25, 0], null, function () { H.ell({ c: eyeCol, glow: D.eyeG, grad: 0 }, .024, .027, .01, 10); }); // iris
        if (!lo) H.at([s * d.eyeX, d.eyeY + .02, .233], [0, s * .25, 0], null, function () { H.ell({ c: 0x101014, grad: 0 }, .011, .014, .005, 6); }); // pupil
        H.tube({ c: D.hairC || dark }, [[s * .035, .145, .222], [s * .085, .155, .222], [s * .135, .14, .2]], [.009, .014, .008], 6);     // brow
      }
      if (D.mask !== "half" && D.mask !== "wrap" && D.mask !== "wolf") {
        H.at([0, .03, .232], null, null, function () { H.ell(sk, .022, .04, .03, 8); });                                           // nose
        H.tube({ c: mixc(D.skin, 0x6a2a2a, .45), grad: 0 }, [[-.04, -.055, .215], [0, -.062, .224], [.04, -.055, .215]], .009, 6);  // mouth
      }
    }
    // hair
    hair(D, H, q);
    // arms: shoulder (deltoid), upper arm, elbow, forearm, hand with fingers
    for (var sd = -1; sd <= 1; sd += 2) arm(sd);
    function arm(s) {
      var S = k(s < 0 ? "shL" : "shR"), E = k(s < 0 ? "elL" : "elR"), Hn = k(s < 0 ? "handL" : "handR"), aw = d.aw / .22;
      var sleeve = has("robe") || has("coat") ? main : (has("plate") || has("heavyplate") ? under : main);
      S.at([0, -.01, 0], null, null, function () { S.ell({ c: sleeve }, .1 * aw, .09, .095 * aw, 12); });
      S.limb({ c: sleeve }, .25, .085 * aw, .072 * aw, 12);
      if (has("robe") || has("coat")) S.lathe({ c: main }, [[.09 * aw, -.05], [.1 * aw, -.15], [.12 * aw, -.27], [.08 * aw, -.28]], 12);   // loose sleeve
      E.at([0, 0, 0], null, null, function () { E.ell({ c: sleeve }, .07 * aw, .07, .07 * aw, 10); });
      var fore = has("gloves") ? leather : has("wraps") ? mixc(acc, 0xe8e0d0, .5) : D.skin;
      E.limb({ c: fore }, .23, .068 * aw, .054 * aw, 12);
      if (has("robe")) E.lathe({ c: main }, [[.075 * aw, 0], [.1 * aw, -.12], [.13 * aw, -.2], [.1 * aw, -.215]], 12);                    // robe cuff
      hand(Hn, s, has("gloves") ? leather : D.skin, D.weapon && (s > 0 || D.weapon === "kunai2" || D.weapon === "claws" || D.weapon === "armblades"));
    }
    function hand(Hn, s, col, grip) {
      var o = { c: col };
      Hn.at([0, -.055, 0], null, null, function () { Hn.ell(o, .03, .058, .048, 10); });                                             // palm
      if (lo) { Hn.at([-s * .006, -.11, .0], null, null, function () { Hn.ell(o, .03, .04, .046, 8); }); }                         // mitten on Low
      else for (var f = 0; f < 4; f++) {                                                                                                // four fingers, two joints
        var z = -.03 + f * .02, ln = f === 0 || f === 3 ? .8 : 1, cu = grip ? 1 : .35;
        var p0 = [0, -.1, z], p1 = [-s * .012 * cu, -.1 - .032 * ln, z], p2 = [-s * .03 * cu, -.1 - .05 * ln + .012 * cu, z];
        Hn.tube(o, [p0, p1, p2], [.0125, .011, .009], 6);
      }
      Hn.tube(o, [[-s * .012, -.05, .04], [-s * .022, -.08, .055], [-s * (grip ? .03 : .02), -.1, .06]], [.013, .012, .009], 6);       // thumb
    }
    // legs: thigh, knee, shin, boot with toe and sole
    for (var sl = -1; sl <= 1; sl += 2) leg(sl);
    function leg(s) {
      var Hp = k(s < 0 ? "hpL" : "hpR"), Kn = k(s < 0 ? "knL" : "knR"), lw = d.lw / .2494, pants = has("plate") || has("heavyplate") ? under : cloth2;
      Hp.limb({ c: pants }, .38, .1 * lw, .08 * lw, 12, 1, .95);
      Kn.at([0, 0, .01], null, null, function () { Kn.ell({ c: pants }, .078 * lw, .07, .08 * lw, 10); });
      var wrap = has("wraps") ? mixc(acc, 0xe8e0d0, .5) : pants;
      Kn.limb({ c: wrap }, .29, .074 * lw, .06 * lw, 12, 1, .95);
      var boot = leather;
      Kn.lathe({ c: boot }, [[.068 * lw, -.16], [.074 * lw, -.25], [.072 * lw, -.36], [.066 * lw, -.4]], 12);                        // boot shaft
      Kn.at([0, -.395, .045], null, null, function () { Kn.ell({ c: boot }, .066 * lw, .052, .125, 12); });                         // foot
      Kn.at([0, -.435, .04], null, null, function () { Kn.plate({ c: mixc(dark, 0, .4) }, .14 * lw, .026, .27, .012); });          // sole
      if (has("wraps") && !lo) for (var b = 0; b < 3; b++) Kn.at([0, -.08 - b * .055, 0], [.25 - b * .1, 0, 0], null, function () { Kn.torus({ c: shade(wrap, .85) }, .068 * lw, .007, 14, 4); });
    }

    /* ---------- clothing ---------- */
    var skirtLen = has("longrobe") ? .82 : has("robe") ? .62 : has("longcoat") ? .7 : has("coat") ? .5 : has("tunic") ? .34 : 0;
    if (skirtLen) {
      var sc = has("robe") ? main : has("coat") ? main : cloth2, wv = hi ? .012 : 0;
      k("skirtF").panel({ c: sc }, M * .62, skirtLen, .018, .03, .35, wv, has("robe") ? 0 : .08);
      k("skirtB").panel({ c: sc }, M * .8, skirtLen * 1.04, .018, .06, .4, wv, 0);
      ["hpL", "hpR"].forEach(function (b, i) { var s = i ? 1 : -1; k(b).at([s * .05, .02, 0], [0, s * PI / 2, 0], null, function () { k(b).panel({ c: shade(sc, .92) }, .26, skirtLen * .92, .016, .05, .3, wv, 0); }); });
      if (!lo && (has("robe") || has("coat"))) k("skirtF").at([0, -skirtLen + .03, .012], null, null, function () { k("skirtF").tube({ c: acc, grad: 0 }, [[-M * .3, 0, 0], [0, -.02, .006], [M * .3, 0, 0]], .01, 6); }); // hem trim
    }
    if (has("robe") || has("coat")) {                                                                                                   // coat body + collar
      k("torso").lathe({ c: main }, chest.slice(2, 10).map(function (p) { return [p[0] * 1.06 + .01, p[1]]; }), 18, 1, chestSZ * 1.04);
      k("torso").shell({ c: has("robe") ? acc : cloth2 }, [[.13, .78], [.14, .71], [.13, .64]], 16, 1, 1.05, PI * .62, PI * 2.38, .02);
      if (!lo) k("torso").tube({ c: acc, grad: 0 }, [[-M * .12, .62, bd * .5 + .03], [-M * .06, .35, bd * .55 + .03], [0, .06, bd * .55 + .02]], .012, 6);  // lapel trim
    }
    if (has("sash") || has("tunic") || has("coat")) {
      k("torso").at([0, .04, 0], null, [1, 1, chestSZ * 1.08], function () { k("torso").torus({ c: has("sash") ? acc : leather }, M * .49, .035, 22, 6, TAU, 1.3); });
      if (has("sash")) { k("torso").at([M * .3, .04, bd * .48], null, null, function () { k("torso").ell({ c: acc }, .05, .045, .03, 10); });
        if (!lo) k("tail").tube({ c: acc }, [[0, 0, 0], [.02, -.15, -.02], [.0, -.3, -.04], [.03, -.42, -.03]], [.03, .028, .025, .018], 8, 2.2); }
      else if (!lo) k("torso").at([0, .04, bd * .52 + .02], null, null, function () { k("torso").plate({ c: metal }, .07, .055, .02, .008); }); // buckle
    }
    if (has("scarf")) {
      k("torso").at([0, .64, 0], null, [1, 1, 1.05], function () { k("torso").torus({ c: acc }, .14, .045, 18, 8, TAU, 1.2); });
      if (!lo) k("scarf").tube({ c: acc }, [[0, 0, 0], [-.04, -.12, -.06], [-.02, -.28, -.1], [-.06, -.42, -.12]], [.05, .045, .04, .03], 8, 2.5);
    }
    // cloaks (gear: travel / long / hooded / short), mantle, fur mantle, banners
    if (D.back === "travelcloak" || D.back === "longcloak" || D.back === "hoodcloak" || D.back === "shortcloak") {
      var cl = D.back === "longcloak" ? 1.25 : D.back === "shortcloak" ? .55 : 1.0, ccol = D.back === "longcloak" ? cloth2 : main;
      k("cloak").panel({ c: ccol }, M + .3, cl, .022, .16, .45, hi ? .02 : 0, 0);
      k("torso").shell({ c: ccol }, [[.12, .7], [M * .45, .63], [M * .62, .5]], 18, 1, chestSZ * 1.15, PI * 1.02, PI * 1.98, .02);   // shoulder drape (back)
      if (!lo) k("cloak").at([0, -cl + .02, -.02], null, null, function () { k("cloak").tube({ c: acc, grad: 0 }, [[-(M + .3) * .7, 0, -.1], [0, -.02, .0], [(M + .3) * .7, 0, -.1]], .012, 6); });
      if (D.back === "hoodcloak") k("head").at([0, .1, -.04], null, null, function () { k("head").shell({ c: ccol }, [[0, .33], [.17, .3], [.27, .16], [.29, 0], [.26, -.16], [.2, -.26]], 18, 1, 1.05, PI * .82, PI * 2.18, .025); });
    }
    if (has("mantle") || has("furmantle")) {
      var mc = has("furmantle") ? mixc(main, 0xffffff, .3) : cloth2;
      k("torso").shell({ c: mc }, [[.15, .72], [M * .5, .64], [M * .72, .48], [M * .74, .4]], 20, 1, chestSZ * 1.4, 0, TAU, .025);
      if (has("furmantle") && !lo) for (var fi = 0; fi < (hi ? 14 : 8); fi++) { var fa = fi / (hi ? 14 : 8) * TAU;
        k("torso").at([Math.cos(fa) * M * .7, .42, Math.sin(fa) * M * .7 * chestSZ * 1.4], [PI, 0, (Math.cos(fa)) * .4], null, function () { k("torso").spike({ c: mc }, .05, .12, 6); }); }
    }
    if (D.back === "banners") for (var bi = -1; bi <= 1; bi += 2) {
      var BN = k(bi < 0 ? "bannerL" : "bannerR");
      BN.tube({ c: dark }, [[0, -.3, 0], [0, .9, 0]], .015, 6);
      BN.at([0, .86, .0], [0, PI / 2, 0], null, function () { BN.panel({ c: main }, .24, .56, .012, 0, .05, hi ? .015 : 0, 0); });
      if (!lo) BN.at([0, .7, .02], [0, PI / 2, 0], null, function () { BN.ell({ c: glow, glow: 1, phase: 2 }, .04, .04, .02, 8); });
    }

    /* ---------- armour (gear catalog) ---------- */
    function chestShell(col, k2, front, t) { // a plate that follows the chest
      var p = chest.slice(2, 9).map(function (x) { return [x[0] * k2 + .012, x[1]]; });
      k("torso").shell({ c: col }, p, 18, 1, chestSZ * 1.08, front ? PI * .02 : 0, front ? PI * .98 : TAU, t || .025);
    }
    if (has("cuirass")) {
      chestShell(main, 1.02, false, .03);
      if (!lo) { var rows = hi ? 6 : 4, per = hi ? 9 : 6;                                                                              // scale rows
        for (var r = 0; r < rows; r++) for (var cI = 0; cI < per; cI++) {
          var yy = .48 - r * .07, ang = PI * (.18 + .64 * (cI + (r % 2) * .5) / per), rx = M * .52 * 1.02 + .03, rz = rx * chestSZ * 1.08;
          k("torso").at([Math.cos(ang) * rx, yy, Math.sin(ang) * rz], [-.25, PI / 2 - ang, 0], null, function () { k("torso").ell({ c: shade(main, 1.08) }, .032, .03, .008, 6, 1); });
        } }
      k("torso").at([0, .58, 0], null, [1, 1, chestSZ * 1.1], function () { k("torso").torus({ c: acc }, M * .4, .014, 22, 5); });       // gold trim
    }
    if (has("plate") || has("heavyplate")) {
      var hv = has("heavyplate"); chestShell(hv ? dark : metal, hv ? 1.08 : 1.03, false, hv ? .05 : .03);
      k("torso").tube({ c: acc, grad: 0 }, [[0, .62, bd * .55 + .045], [0, .4, bd * .62 + .05], [0, .2, bd * .58 + .04]], .014, 6);     // centre ridge
      for (var lm = 0; lm < 3; lm++) k("torso").at([0, .2 - lm * .06, 0], null, [1, 1, chestSZ * 1.12], function () { k("torso").torus({ c: hv ? metal : shade(metal, .8) }, M * .47 + lm * .005, .018, 20, 5, PI, 1.4); });
      if (!lo) k("torso").at([0, .4, bd * .55 + .05], null, null, function () { k("torso").ell({ c: glow, glow: 1, phase: 2 }, .05, .05, .015, 10); });   // phase rune
      if (hi) k("torso").at([0, .4, bd * .55 + .06], null, null, function () { k("torso").torus({ c: glow, glow: 1, phase: 3 }, .085, .008, 18, 4); });
    }
    if (has("pauldrons")) for (var sp = -1; sp <= 1; sp += 2) {
      var PD = k(sp < 0 ? "shL" : "shR"), a0 = sp > 0 ? -PI * .55 : PI * .45, a1 = a0 + PI * 1.1;
      for (var l = 0; l < (lo ? 1 : 3); l++) PD.at([sp * .02, .09 - l * .065, 0], null, null, function () {
        PD.shell({ c: l === 0 ? main : shade(main, .9 - l * .05) }, [[.0, .07], [.1, .06], [.16 + l * .015, -.01], [.17 + l * .02, -.05]], 14, 1.05, 1.05, a0, a1, .02); });
      if (!lo) PD.at([sp * .05, .14, 0], null, null, function () { PD.ell({ c: acc }, .03, .03, .03, 8); });
    }
    if (has("bracers")) for (var sb = -1; sb <= 1; sb += 2) {
      var BR = k(sb < 0 ? "elL" : "elR"), aw2 = d.aw / .22;
      BR.lathe({ c: metal }, [[.075 * aw2, -.06], [.08 * aw2, -.12], [.072 * aw2, -.2], [.066 * aw2, -.235]], 12);
      if (!lo) [-.07, -.22].forEach(function (yb) { BR.at([0, yb, 0], null, null, function () { BR.torus({ c: acc }, .078 * aw2, .008, 14, 4); }); });
    }
    if (has("greaves")) for (var sg2 = -1; sg2 <= 1; sg2 += 2) {
      var GR = k(sg2 < 0 ? "knL" : "knR"), lw2 = d.lw / .2494;
      GR.shell({ c: metal }, [[.08 * lw2, -.04], [.088 * lw2, -.15], [.078 * lw2, -.28], [.075 * lw2, -.32]], 12, 1, 1.05, PI * .08, PI * .92, .018);
      GR.at([0, .01, .06], null, null, function () { GR.ell({ c: shade(metal, 1.06) }, .065 * lw2, .06, .035, 10); });               // knee cop
    }
    if (has("limbplates")) ["hpL", "hpR"].forEach(function (b) { k(b).shell({ c: metal }, [[.11, -.04], [.115, -.2], [.095, -.36]], 12, 1, 1, PI * .05, PI * .95, .02); });

    /* ---------- headgear and masks ---------- */
    var HG = k("head");
    if (D.head === "sovhat") {
      HG.lathe({ c: main }, [[0, .62], [.03, .61], [.13, .56], [.17, .44], [.19, .36], [.42, .3], [.46, .285], [.44, .27], [.17, .27], [0, .26]], 22);
      HG.at([0, .64, 0], null, null, function () { HG.ell({ c: glow, glow: 1 }, .04, .05, .04, 10); });
      HG.at([0, .37, 0], null, null, function () { HG.torus({ c: acc }, .185, .014, 22, 5); });
    } else if (D.head === "widebrim") {
      HG.lathe({ c: mixc(acc, 0xc8a870, .5) }, [[0, .44], [.08, .43], [.16, .38], [.42, .25], [.47, .225], [.45, .215], [.16, .32], [0, .3]], 22);
      HG.at([0, .31, 0], null, null, function () { HG.torus({ c: main }, .17, .012, 20, 4); });
    } else if (D.head === "cowl") {
      HG.at([0, .1, -.015], null, null, function () { HG.shell({ c: cloth2 }, [[0, .36], [.17, .33], [.28, .17], [.3, 0], [.27, -.16], [.2, -.27]], 18, 1, 1.05, PI * .78, PI * 2.22, .025); });
    } else if (D.head === "jade") {
      HG.at([0, .2, 0], null, [1, 1, 1], function () { HG.torus({ c: dark }, .245, .022, 22, 6, TAU, 1.6); });
      HG.at([0, .2, .25], null, null, function () { HG.plate({ c: metal }, .14, .06, .015, .008); });
      HG.at([0, .2, .262], null, null, function () { HG.ell({ c: 0x2fb878 }, .02, .02, .01, 8); });
      if (!lo) for (var jt = -1; jt <= 1; jt += 2) HG.tube({ c: dark }, [[jt * .03, .2, -.25], [jt * .06, .08, -.31], [jt * .05, -.06, -.34]], [.022, .018, .01], 6, 2.5);
    } else if (D.head === "crown" || D.head === "icecrown" || D.head === "circlet") {
      var n = D.head === "circlet" ? 1 : hi ? 9 : 6, cc2 = D.head === "icecrown" ? mixc(acc, 0xffffff, .4) : acc;
      HG.at([0, .27, 0], null, null, function () { HG.torus({ c: cc2 }, .235, .018, 22, 5); });
      if (D.head !== "circlet") for (var ci = 0; ci < n; ci++) { var ca = ci / n * TAU; HG.at([Math.cos(ca) * .23, .27, Math.sin(ca) * .23], [Math.sin(ca) * .15, 0, -Math.cos(ca) * .15], null, function () { HG.spike({ c: cc2 }, .035, .12 + (ci % 2) * .06, 6); }); }
      HG.at([0, .27, .245], null, null, function () { HG.ell({ c: glow, glow: 1 }, .026, .032, .014, 8); });
    } else if (D.head === "horns") {
      for (var hs = -1; hs <= 1; hs += 2) HG.tube({ c: mixc(acc, 0xf0e8d0, .5) }, [[hs * .17, .25, .02], [hs * .3, .36, 0], [hs * .36, .52, -.06], [hs * .32, .64, -.14]], [.055, .045, .03, .008], 10);
    } else if (D.head === "warhelm" || D.head === "knighthelm" || D.head === "visorhelm") {
      HG.at([0, .09, 0], null, null, function () { HG.shell({ c: D.head === "warhelm" ? dark : metal }, [[0, .31], [.14, .29], [.235, .2], [.255, .06], [.25, -.06]], 20, 1.04, 1.04, 0, TAU, .025); });
      if (D.head === "visorhelm") HG.at([0, .09, .25], null, null, function () { HG.plate({ c: glow, glow: 1 }, .3, .035, .02, .012); });
      if (D.head === "knighthelm") { HG.tube({ c: main }, [[0, .42, -.02], [0, .46, -.16], [0, .38, -.32], [0, .24, -.38]], [.03, .045, .035, .012], 8, .5); HG.at([0, .1, .245], null, null, function () { HG.plate({ c: dark }, .3, .03, .03, .012); }); }
      if (D.head === "warhelm") { HG.at([0, .4, .02], [-.2, 0, 0], null, function () { HG.spike({ c: acc }, .05, .22, 6, 2.4, .5); }); for (var ws = -1; ws <= 1; ws += 2) HG.at([ws * .24, .0, .02], [0, 0, ws * .2], null, function () { HG.shell({ c: dark }, [[.02, .1], [.08, .0], [.1, -.14]], 10, 1, 1, ws > 0 ? -PI * .4 : PI * .6, ws > 0 ? PI * .4 : PI * 1.4, .015); }); }
    }
    if (D.mask === "half") HG.at([0, .09, 0], null, null, function () { HG.shell({ c: metal }, [[.225, -.02], [.238, -.06], [.22, -.13], [.15, -.19], [.05, -.21]], 16, 1.04, 1.06, PI * .1, PI * .9, .015); });
    if (D.mask === "wrap") for (var wb = 0; wb < (lo ? 1 : 3); wb++) HG.at([0, .03 - wb * .045, .0], null, null, function () { HG.torus({ c: mixc(acc, 0xd8c8a0, .5) }, .222 - wb * .018, .026, 20, 6, TAU, 1.2); });
    if (D.mask === "raven") { HG.at([0, .09, 0], null, null, function () { HG.shell({ c: 0xe8e4ec }, [[.2, .17], [.245, .06], [.24, -.06], [.18, -.16], [.06, -.2]], 16, 1.05, 1.08, PI * .08, PI * .92, .018); });
      HG.at([0, .06, .25], [PI / 2 - .25, 0, 0], null, function () { HG.spike({ c: 0x2a2630 }, .05, .2, 8, 1, .7); });
      for (var re2 = -1; re2 <= 1; re2 += 2) HG.at([re2 * .085, .12, .255], null, null, function () { HG.ell({ c: glow, glow: 1 }, .028, .016, .008, 8); }); }
    if (D.mask === "wolf") { HG.at([0, .09, 0], null, null, function () { HG.shell({ c: mixc(main, 0xffffff, .2) }, [[.17, .26], [.23, .16], [.25, .06], [.24, -.0]], 16, 1.05, 1.08, PI * .05, PI * .95, .02); });
      HG.at([0, .08, .24], [PI / 2, 0, 0], null, function () { HG.lathe({ c: mixc(main, 0xffffff, .2) }, [[0, .13], [.035, .1], [.06, .04], [.075, 0]], 10, 1, .8); });
      for (var we = -1; we <= 1; we += 2) HG.at([we * .14, .33, .0], [0, 0, -we * .3], null, function () { HG.spike({ c: mixc(main, 0xffffff, .2) }, .06, .13, 6, 1, .5); }); }

    /* ---------- weapons ---------- */
    var Wp = k("weapon"), WL = k("weaponL"), steel = 0xc8ccd8, edge = mixc(glow, 0xffffff, .3);
    function blade(K2, len, wdt, curve, col) { var P = [], R = [], n = lo ? 4 : 8; for (var i = 0; i <= n; i++) { var t = i / n; P.push([0, t * len, curve * t * t * len]); R.push(wdt * (1 - .65 * Math.pow(t, 3)) + .002); } K2.tube({ c: col || steel, grad: .05 }, P, R, 6, .18); }
    function hilt(K2, len, col) { K2.tube({ c: col || leather }, [[0, -len, 0], [0, 0, 0]], .02, 8); K2.at([0, 0, 0], [PI / 2, 0, 0], null, function () { K2.torus({ c: acc }, .045, .012, 14, 4); }); K2.at([0, -len, 0], null, null, function () { K2.ell({ c: acc }, .024, .02, .024, 8); }); }
    if (D.weapon === "katana" || D.weapon === "shortblade" || D.weapon === "windsword") {
      var L2 = D.weapon === "shortblade" ? .62 : .95; hilt(Wp, .2); Wp.at([0, .02, 0], null, null, function () { blade(Wp, L2, .03, .06, D.weapon === "katana" && D.boss ? mixc(steel, glow, .25) : steel); });
      if (D.weapon === "windsword" && !lo) Wp.at([0, .5, 0], null, null, function () { Wp.torus({ c: glow, glow: 1 }, .07, .006, 18, 3); });
    } else if (D.weapon === "kunai2" || D.weapon === "claws") {
      [Wp, WL].forEach(function (K2) {
        if (D.weapon === "kunai2") { K2.tube({ c: leather }, [[0, -.1, 0], [0, 0, 0]], .014, 6); K2.at([0, -.1, 0], [PI / 2, 0, 0], null, function () { K2.torus({ c: acc }, .025, .007, 10, 4); }); K2.lathe({ c: steel }, [[0, .2], [.012, .15], [.035, .06], [.03, .0], [0, -.01]], 8, 1, .3); }
        else for (var cl2 = -1; cl2 <= 1; cl2++) K2.at([0, .0, cl2 * .02], [.2, 0, 0], null, function () { K2.spike({ c: mixc(acc, 0xffffff, .45), glow: 0 }, .015, .2, 6); });
      });
    } else if (D.weapon === "staff" || D.weapon === "gatestaff" || D.weapon === "orbstaff") {
      Wp.tube({ c: mixc(dark, 0x6a4a2a, .4) }, [[0, -.75, 0], [0, .9, 0]], .022, 8);
      [-.2, .2, .7].forEach(function (y) { Wp.at([0, y, 0], [PI / 2, 0, 0], null, function () { Wp.torus({ c: acc }, .026, .008, 12, 4); }); });
      if (D.weapon === "gatestaff") Wp.at([0, 1.02, 0], null, null, function () { Wp.torus({ c: metal }, .13, .018, 22, 6); Wp.torus({ c: glow, glow: 1, phase: 2 }, .1, .008, 20, 4); });
      else Wp.at([0, .97, 0], null, null, function () { Wp.ell({ c: glow, glow: 1 }, .065, .065, .065, 12); if (!lo) Wp.torus({ c: acc }, .085, .01, 18, 4, TAU, 1); });
    } else if (D.weapon === "crescent") {
      Wp.tube({ c: metal }, [[0, -.7, 0], [0, .85, 0]], .02, 8);
      Wp.at([0, 1.0, 0], [0, PI / 2, PI / 2], null, function () { Wp.torus({ c: mixc(steel, acc, .3) }, .22, .03, 22, 6, PI * 1.25, .3); });
      Wp.at([0, .9, 0], null, null, function () { Wp.ell({ c: glow, glow: 1 }, .045, .045, .045, 10); });
    } else if (D.weapon === "cleaver" || D.weapon === "greatclub") {
      hilt(Wp, .3);
      if (D.weapon === "cleaver") Wp.at([0, .55, .07], null, null, function () { Wp.plate({ c: mixc(steel, dark, .3) }, .05, .95, .24, .022); if (!lo) Wp.at([0, 0, .1], null, null, function () { Wp.plate({ c: glow, glow: 1, phase: 2 }, .056, .8, .02, .006); }); });
      else { Wp.lathe({ c: mixc(dark, 0x4a2a1a, .5) }, [[0, .95], [.09, .9], [.13, .6], [.1, .25], [.04, .0], [0, -.01]], 12); if (!lo) for (var st2 = 0; st2 < 8; st2++) { var sa = st2 / 8 * TAU; Wp.at([Math.cos(sa) * .12, .62 + (st2 % 2) * .15, Math.sin(sa) * .12], [0, -sa, PI / 2], null, function () { Wp.spike({ c: metal }, .025, .08, 5); }); } }
    } else if (D.weapon === "lance") {
      Wp.tube({ c: mixc(main, dark, .4) }, [[0, -.6, 0], [0, 1.4, 0]], .025, 8);
      Wp.at([0, 1.4, 0], null, null, function () { Wp.spike({ c: steel }, .05, .32, 8, 1, .5); });
      if (!lo) for (var th = 0; th < 6; th++) Wp.at([0, .3 + th * .17, 0], [0, th * 2.1, PI / 2.6], null, function () { Wp.spike({ c: main }, .012, .08, 5); });
    } else if (D.weapon === "hook") {
      Wp.tube({ c: mixc(dark, 0x5a4a3a, .4) }, [[0, -.25, 0], [0, .5, 0]], .025, 8);
      Wp.at([0, .62, .1], [0, PI / 2, 0], null, function () { Wp.torus({ c: steel }, .14, .028, 18, 6, PI * 1.35, .5); });
      if (!lo) for (var ch = 0; ch < 5; ch++) Wp.at([0, -.3 - ch * .06, 0], [ch % 2 ? PI / 2 : 0, 0, 0], null, function () { Wp.torus({ c: metal }, .025, .007, 10, 4); });
    } else if (D.weapon === "armblades") {
      [Wp, WL].forEach(function (K2) { K2.at([0, .2, -.06], [-.2, 0, 0], null, function () { blade(K2, .45, .035, -.04, mixc(steel, glow, .2)); }); });
    }

    /* ---------- tail (beast themed), signature parts ---------- */
    if (D.tail) k("tail").tube({ c: mixc(main, 0xffffff, .25) }, [[0, 0, 0], [0, -.1, -.15], [0, -.2, -.35], [0, -.22, -.55], [0, -.16, -.72]], [.07, .085, .075, .05, .015], 10, 1.1);
    sigParts(D, K, k, q);
    return K;
  }

  function hair(D, H, q) {
    var hc = { c: D.hairC || 0x1a1a20 }, lo = q === "low";
    if (!D.hair || D.hair === "none" || D.head === "cowl" || D.head === "sovhat" || D.head === "warhelm" || D.head === "knighthelm" || D.head === "visorhelm" || D.back === "hoodcloak") return;
    // cap of hair over the skull (open at the face)
    H.at([0, .09, -.005], null, null, function () { H.shell(hc, [[0, .275], [.13, .262], [.215, .2], [.252, .08], [.25, -.02], [.21, -.1]], 18, 1.02, 1.03, PI * .62, PI * 2.38, .02); });
    var n = lo ? 5 : q === "high" ? 11 : 8;
    if (D.hair === "spiky") for (var i = 0; i < n; i++) { var a = PI * .6 + i / (n - 1) * PI * 1.8, r = .2; H.at([Math.cos(a) * r, .3 - (i % 2) * .04, Math.sin(a) * r], [Math.sin(a) * -.9 + (Math.sin(a) > 0 ? .5 : 0), 0, -Math.cos(a) * .9], null, function () { H.spike(hc, .06, .16 + (i % 3) * .04, 6); }); }
    if (D.hair === "swept") H.tube(hc, [[-.18, .3, .12], [-.02, .36, .1], [.16, .34, .02], [.26, .22, -.06]], [.05, .07, .06, .02], 8, .55);
    if (D.hair === "topknot") { H.at([0, .4, -.05], null, null, function () { H.ell(hc, .07, .06, .07, 10); }); H.at([0, .4, -.05], [PI / 2, 0, 0], null, function () { H.torus({ c: 0xb02020 }, .07, .01, 12, 4); }); }
    if (D.hair === "long") for (var s = 0; s < (lo ? 3 : 5); s++) { var x = (s / ((lo ? 3 : 5) - 1) - .5) * .32; H.tube(hc, [[x, .25, -.17], [x * 1.1, .05, -.26], [x * 1.15, -.2, -.28], [x * 1.1, -.42, -.24]], [.05, .05, .042, .015], 8, .6); }
  }

  // signature effects (glow) and their phase parts: m269's ideas, on the player rig
  function sigParts(D, K, k, q) {
    var glow = D.col[3], acc = D.col[1], lo = q === "low", hi = q === "high", g = { c: glow, glow: 1 }, S = k("sig"), Hs = k("sigHead");
    if (lo && D.enemy) return;
    var V = [PI / 2, 0, 0];   // rings stand upright, facing forward
    D._sigAt = null; D._sigHeadAt = null;
    switch (D.sig) {
      case "pools": D._sigHeadAt = [0, .1, -.32];
        for (var i = 0; i < 7; i++) { var a = i / 7 * TAU; Hs.at([Math.cos(a) * .42, Math.sin(a) * .42, 0], null, null, function () { Hs.ell({ c: glow, glow: 1, phase: i < 3 ? 0 : i < 5 ? 2 : 3 }, .05, .05, .05, 10); }); }
        Hs.at([0, 0, 0], V, null, function () { Hs.torus(g, .42, .008, 40, 4); }); break;
      case "crownring": D._sigHeadAt = [0, .5, 0];
        Hs.torus(g, .3, .012, 30, 4); for (var j = 0; j < 6; j++) { var b = j / 6 * TAU; Hs.at([Math.cos(b) * .3, 0, Math.sin(b) * .3], null, null, function () { Hs.ell({ c: glow, glow: 1, phase: j % 2 ? 2 : 0 }, .03, .05, .03, 8); }); } break;
      case "gate": D._sigAt = [0, 1.7, -.55];
        S.at([0, 0, 0], V, null, function () { S.torus({ c: D.col[2] }, .55, .05, 36, 8); S.torus(g, .48, .012, 36, 4); if (!lo) S.torus({ c: glow, glow: 1, phase: 3 }, .4, .01, 36, 4); }); break;
      case "arcs": D._sigHeadAt = [0, .1, -.1];
        for (var r = 0; r < 3; r++) Hs.at([0, 0, -r * .02], [PI / 2, 0, r * 2.1], null, function () { Hs.torus({ c: r === 0 ? acc : glow, glow: 1, phase: r === 2 ? 2 : 0 }, .34 + r * .07, .01, 30, 4, PI * 1.2); }); break;
      case "gaze": Hs.at([0, .14, .3], V, null, function () { Hs.torus({ c: glow, glow: 1, k: "gz" }, .12, .012, 24, 4); Hs.torus({ c: glow, glow: 1, k: "gz" }, .07, .008, 20, 4); }); break;
      case "sun": D._sigAt = [0, 1.75, -.45];
        S.at([0, 0, 0], V, null, function () { S.torus(g, .6, .02, 40, 4); }); S.ell({ c: mixc(glow, acc, .5), glow: 1 }, .3, .3, .02, 24);
        if (!lo) for (var sr = 0; sr < 12; sr++) { var c = sr / 12 * TAU; S.at([Math.cos(c) * .72, Math.sin(c) * .72, 0], [0, 0, c - PI / 2], null, function () { S.spike({ c: glow, glow: 1, phase: sr % 3 ? 0 : 2 }, .04, .16, 5); }); } break;
      case "core": k("torso").at([0, .38, D.dims.b * .6 + .05], null, null, function () { k("torso").ell(g, .07, .07, .04, 12); k("torso").at([0, 0, 0], V, null, function () { k("torso").torus({ c: acc }, .1, .016, 18, 5); }); }); break;
      case "frost": case "mist": for (var f = 0; f < (hi ? 8 : 5); f++) { var e = f / (hi ? 8 : 5) * TAU; S.at([Math.cos(e) * .5, .05, Math.sin(e) * .5], [Math.cos(e) * .2, 0, Math.sin(e) * .2], null, function () { S.spike({ c: mixc(acc, 0xffffff, .5), glow: 1, phase: f % 2 ? 2 : 0 }, .05, .22 + (f % 3) * .08, 6); }); } break;
      case "embers": ["handL", "handR"].forEach(function (bn) { k(bn).at([0, -.08, 0], null, null, function () { k(bn).torus({ c: glow, glow: 1 }, .09, .01, 18, 4); k(bn).torus({ c: glow, glow: 1, phase: 2 }, .12, .008, 18, 4); }); }); break;
      case "thorns": D._sigHeadAt = [0, .1, -.12];
        Hs.at([0, 0, 0], V, null, function () { Hs.torus({ c: D.col[0] }, .38, .02, 30, 5); });
        for (var t = 0; t < 10; t++) { var h = t / 10 * TAU; Hs.at([Math.cos(h) * .38, Math.sin(h) * .38, 0], [0, 0, h - PI / 2], null, function () { Hs.spike({ c: t % 2 ? D.col[0] : glow, glow: t % 2 ? 0 : 1, phase: t % 4 === 0 ? 2 : 0 }, .025, .1, 5); }); } break;
      case "airring": S.at([0, .9, 0], null, null, function () { S.torus({ c: glow, glow: 1, k: "spin" }, .55, .008, 36, 3, PI * 1.5); }); break;
      case "orb": k("weapon").at([0, .97, 0], null, null, function () { k("weapon").torus({ c: glow, glow: 1, phase: 2 }, .11, .006, 18, 3); }); break;
      case "corecore": k("torso").at([0, .32, D.dims.b * .62 + .06], null, null, function () { k("torso").ell({ c: glow, glow: 1, phase: 2 }, .045, .06, .02, 10); }); break;
    }
  }

  /* ================================================================== THREE resolution (the game hands over trimmed subsets) */
  function T3full(T) {
    if (T && T.BufferGeometry && T.BufferAttribute && T.Group && T.Mesh) return T;
    var out = {}, add = function (o) { if (o) for (var key in o) if (out[key] === undefined) out[key] = o[key]; };
    add(T);
    try { var c = typeof G.__SL2cctx === "function" ? G.__SL2cctx() : null; if (c) add(c.T3); } catch (e) {}
    try { var k2 = typeof G.__SL173kit === "function" ? G.__SL173kit() : null; if (k2) add(k2.T3); } catch (e) {}
    add(G.__SLT3x165); add(G.THREE);
    if (!out.BufferGeometry && out.BoxGeometry) { try { out.BufferGeometry = Object.getPrototypeOf(out.BoxGeometry.prototype).constructor; } catch (e) {} }
    return out.BufferGeometry && out.BufferAttribute && out.Group && out.Mesh ? out : null;
  }

  /* ================================================================== shared resources (per design + quality) */
  var CACHE = {}, GRAD = null;
  function gradMap(T) {
    if (GRAD !== null) return GRAD || null;
    try {
      if (T.DataTexture) { var d = new Uint8Array([70, 70, 70, 255, 140, 140, 140, 255, 205, 205, 205, 255, 255, 255, 255, 255]); GRAD = new T.DataTexture(d, 4, 1, T.RGBAFormat); if (T.NearestFilter != null) { GRAD.minFilter = GRAD.magFilter = T.NearestFilter; } GRAD.needsUpdate = true; }
      else if (T.CanvasTexture && G.document && G.document.createElement) { var cv = G.document.createElement("canvas"); cv.width = 4; cv.height = 1; var x = cv.getContext("2d"); [70, 140, 205, 255].forEach(function (v, i) { x.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; x.fillRect(i, 0, 1, 1); }); GRAD = new T.CanvasTexture(cv); if (T.NearestFilter != null) GRAD.minFilter = GRAD.magFilter = T.NearestFilter; }
      else GRAD = 0;
    } catch (e) { GRAD = 0; }
    return GRAD || null;
  }
  function geoOf(T, b) {
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(b.p), 3));
    g.setAttribute("normal", new T.BufferAttribute(new Float32Array(b.n), 3));
    g.setAttribute("color", new T.BufferAttribute(new Float32Array(b.c), 3));
    try { g.computeBoundingSphere(); } catch (e) {}
    g.userData.shared270b = 1; return g;
  }
  function shared(T, D, q) {
    var key = D.id + "|" + q, S = CACHE[key]; if (S) return S;
    var K = dress(D, q), geos = {}, tris = 0;
    for (var bone in K) { geos[bone] = {}; var B = K[bone].out(); for (var bk in B) if (B[bk].p.length) { geos[bone][bk] = geoOf(T, B[bk]); tris += B[bk].p.length / 9; } }
    var gm = gradMap(T), body = new T.MeshToonMaterial(gm ? { color: 0xffffff, vertexColors: true, gradientMap: gm } : { color: 0xffffff, vertexColors: true });
    if (q !== "low") rimPatch(body, D.col[3], q === "high" ? .38 : .26);
    var ol = new T.MeshBasicMaterial({ color: mixc(D.col[2], 0, .55), side: T.BackSide });
    outlinePatch(ol, D.boss ? .016 : .013);
    // aura shell (bosses): one smooth capsule around the body
    var aura = null;
    if (D.boss && q !== "low") { var ak = new Kit(q); ak.lathe({ c: 0xffffff, grad: 0, glow: 1 }, [[0, 2.25], [.3, 2.15], [.48, 1.8], [.55, 1.2], [.5, .5], [.36, .05], [0, -.02]], 18, 1, .75); aura = geoOf(T, ak.out().g); }
    var rk = new Kit("medium"); rk.torus({ c: 0xffffff, glow: 1, grad: 0 }, 1, .035, 40, 3, TAU, 1); var ring = geoOf(T, rk.out().g);
    S = CACHE[key] = { geos: geos, tris: tris, body: body, outline: ol, aura: aura, ring: ring, users: 0 };
    return S;
  }
  function rimPatch(m, col, k) {
    var c = rgb(col);
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uRim270b = { value: { r: c[0], g: c[1], b: c[2], isColor: true } };
      sh.uniforms.uRimK270b = { value: k };
      sh.fragmentShader = "uniform vec3 uRim270b; uniform float uRimK270b;\n" + sh.fragmentShader.replace("#include <dithering_fragment>",
        "{ vec3 rv = normalize(vViewPosition); float rf = 1.0 - clamp(abs(dot(normalize(normal), rv)), 0.0, 1.0); gl_FragColor.rgb += uRim270b * smoothstep(0.6, 0.95, rf) * uRimK270b; }\n#include <dithering_fragment>");
    };
    m.customProgramCacheKey = function () { return "sl2rim270b"; };
  }
  function outlinePatch(m, w) {
    m.onBeforeCompile = function (sh) { sh.uniforms.uOW270b = { value: w }; sh.vertexShader = "uniform float uOW270b;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += normalize(normal) * uOW270b;"); };
    m.customProgramCacheKey = function () { return "sl2ol270b"; };
  }

  /* ================================================================== one model */
  var OLMED = { hips: 1, torso: 1, head: 1, shL: 1, shR: 1, elL: 1, elR: 1, hpL: 1, hpR: 1, knL: 1, knR: 1, cloak: 1 };
  function build(T, id, opts) {
    opts = opts || {}; T = T3full(T); var D = design(id); if (!D || !T) return null;
    var q = opts.quality === "low" ? "low" : opts.quality === "medium" ? "medium" : "high";
    var S = shared(T, D, q); S.users++;
    var rig = (opts.useGameRig !== false && realRig(D)) || portRig(T, D.dims), P = rig.parts, d = D.dims, own = [];
    var animate = rig.real ? function (dt, st) { rig.model.animate.call(rig.model, dt, st); } : makeAnimate(rig, true);
    var root = new T.Group(); root.userData.sl2b269 = 1; root.userData.sl2rig270b = 1; root.add(rig.root);
    rig.root.scale.set(D.scale, D.scale, D.scale);
    function grp(parent, x, y, z) { var o = new T.Group(); o.position.set(x || 0, y || 0, z || 0); parent.add(o); return o; }
    var piv = { hips: P.hips, torso: P.torso, head: P.head, shL: P.armL.sh, elL: P.armL.el, shR: P.armR.sh, elR: P.armR.el, hpL: P.legL.hp, knL: P.legL.kn, hpR: P.legR.hp, knR: P.legR.kn };
    piv.handL = grp(P.armL.el, 0, d.hand, 0); piv.handR = grp(P.armR.el, 0, d.hand, 0);
    piv.cloak = grp(P.torso, 0, .62, -(d.b / 2 + .05)); piv.cloak.rotation.x = .15;
    piv.skirtF = grp(P.hips, 0, -.05, d.b / 2 + .015); piv.skirtB = grp(P.hips, 0, -.05, -(d.b / 2 + .02)); piv.skirtB.rotation.y = PI;
    piv.tail = D.tail ? grp(P.hips, 0, .02, -(d.b / 2)) : grp(P.hips, d.M * .3, .14, d.b * .5 + .02);
    piv.scarf = grp(P.torso, 0, .62, -(d.b / 2 + .02));
    piv.bannerL = grp(P.torso, -d.M * .3, .35, -(d.b / 2 + .07)); piv.bannerR = grp(P.torso, d.M * .3, .35, -(d.b / 2 + .07));
    var wr = /staff/.test(D.weapon || "") || D.weapon === "crescent" ? [.12, 0, 0] : D.weapon === "claws" ? [2.5, 0, 0] : D.weapon === "armblades" ? [2.9, 0, 0] : D.weapon === "lance" ? [1.7, 0, 0] : [1.88, 0, 0];
    piv.weapon = grp(piv.handR, 0, -.1, /staff|crescent/.test(D.weapon || "") ? .03 : 0); piv.weapon.rotation.set(wr[0], wr[1], wr[2]);
    piv.weaponL = grp(piv.handL, 0, -.1, 0); piv.weaponL.rotation.set(wr[0], wr[1], wr[2]);
    var sa = D._sigAt || [0, 0, 0], sh2 = D._sigHeadAt || [0, 0, 0];
    piv.sig = grp(rig.body, sa[0], sa[1], sa[2]); piv.sigHead = grp(P.head, sh2[0], sh2[1], sh2[2]);
    var glowM = new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff }); own.push(glowM);
    var phaseMeshes = { 2: [], 3: [] }, special = { gz: [], spin: [] }, meshes = 0, tris = 0, outl = q !== "low";
    for (var bone in S.geos) {
      var gs = S.geos[bone], par = piv[bone]; if (!par) continue;
      for (var bk in gs) {
        var g = gs[bk], mat = bk === "s" ? S.body : glowM, m = new T.Mesh(g, mat); m.userData.sl2b269 = 1; m.castShadow = bk === "s";
        par.add(m); meshes++; tris += g.attributes.position.count / 3;
        if (bk === "p2" || bk === "p3") phaseMeshes[bk[1]].push(m);
        if (bk === "gz" || bk === "spin") special[bk].push(m);
        if (bk === "s" && outl && (q === "high" || OLMED[bone])) { var o2 = new T.Mesh(g, S.outline); o2.userData.sl2b269 = 1; o2.userData.outline = 1; par.add(o2); meshes++; tris += g.attributes.position.count / 3; }
      }
    }
    // effects kept from m269: aura, motes, pulse ring
    var fx = { aura: null, motes: null, ring: null, ringT: 0, n: 0 };
    var addB = T.AdditiveBlending;
    if (S.aura) { var am = new T.MeshBasicMaterial({ color: D.col[3], transparent: true, opacity: .05, blending: addB, depthWrite: false }); own.push(am);
      fx.aura = new T.Mesh(S.aura, am); fx.aura.userData.sl2b269 = 1; rig.body.add(fx.aura); meshes++; tris += S.aura.attributes.position.count / 3; }
    var nM = q === "low" ? 0 : D.boss ? (q === "high" ? 36 : 18) : (q === "high" ? 8 : 4);
    if (nM && T.Points && T.PointsMaterial) {
      var pg = new T.BufferGeometry(), arr = new Float32Array(nM * 3), seed = new Float32Array(nM * 3);
      for (var i = 0; i < nM; i++) { seed[i * 3] = Math.random() * TAU; seed[i * 3 + 1] = Math.random(); seed[i * 3 + 2] = .6 + Math.random() * .8; }
      pg.setAttribute("position", new T.BufferAttribute(arr, 3)); own.push(pg);
      var pm = new T.PointsMaterial({ color: D.col[3], size: D.boss ? .07 : .05, transparent: true, opacity: .85, blending: addB, depthWrite: false }); own.push(pm);
      fx.motes = new T.Points(pg, pm); fx.motes.frustumCulled = false; fx.motes.userData.sl2b269 = 1; rig.root.add(fx.motes); fx.mp = arr; fx.ms = seed; fx.n = nM; fx.pg = pg; meshes++;
    }
    var rm = new T.MeshBasicMaterial({ color: D.col[3], transparent: true, opacity: .85, blending: addB, depthWrite: false }); own.push(rm);
    fx.ring = new T.Mesh(S.ring, rm); fx.ring.visible = false; fx.ring.rotation.x = PI / 2; fx.ring.position.y = .06; fx.ring.userData.sl2b269 = 1; rig.root.add(fx.ring);

    var A = { time: 0, act: null, actT: 0, actDur: 0, atkN: 0, stT: 0, lastSt: null, deadT: -1, hp: 1, phase: 1, speed: 0, gaze: 0, sway: 0 };
    var ACT = { light1: .32, light2: .32, light3: .36, heavy: .5, cast: .9, hurt: .3, "throw": .3 };
    function setPhaseVis() { for (var n = 2; n <= 3; n++) for (var j = 0; j < phaseMeshes[n].length; j++) phaseMeshes[n][j].visible = A.phase >= n; }
    var api = {
      id: id, name: D.name, root: root, rig: rig, bones: piv, design: D, quality: q, anim: A, fx: fx, realRig: !!rig.real,
      update: function (dt, st) {
        if (!(dt > 0)) dt = 0; if (dt > .1) dt = .1; A.time += dt;
        var gsn = st && st.state;
        if (gsn && gsn !== A.lastSt) { A.lastSt = gsn; A.stT = 0; if (/light|heavy|melee|throw|attack/.test(gsn)) api.pulse("attack"); else if (/cast/.test(gsn)) { api.pulse("cast"); if (D.sig === "gaze") A.gaze = 1.6; } } else A.stT += dt;
        if (A.act) { A.actT += dt; if (A.actT >= A.actDur) A.act = null; }
        if (A.gaze > 0) A.gaze = Math.max(0, A.gaze - dt);
        var free = !gsn || gsn === "idle" || gsn === "run" || gsn === "walk" || gsn === "chase" || gsn === "move";
        var state, t;
        if (A.deadT >= 0) { A.deadT += dt; state = "dead"; t = A.deadT; }
        else if (A.act && free) { state = A.act; t = A.actT; }
        else { state = gsn && gsn !== "run" && gsn !== "walk" ? gsn : "idle"; t = A.stT; }
        A.speed = D.float ? 0 : (st && st.speed) || 0;
        animate(dt, { state: state, t: t, speed: A.speed, grounded: !(st && st.grounded === false) });
        sway(dt); extras(dt); motes(dt);
        var pulse = .5 + .5 * Math.sin(A.time * 3), Pp = A.phase, k = A.deadT >= 0 ? Math.max(.2, 1 - A.deadT) : .75 + .12 * Pp + .1 * pulse;
        if (glowM.color && glowM.color.setRGB) glowM.color.setRGB(k, k, k);
        if (fx.aura) { fx.aura.material.opacity = A.deadT >= 0 ? Math.max(0, .06 - A.deadT * .05) : (Pp === 1 ? .035 : Pp === 2 ? .07 : .11) + pulse * .025 * Pp + (state === "cast" ? .05 : 0); var as = 1 + .03 * Math.sin(A.time * 2); fx.aura.scale.set(as, 1, as); }
        if (fx.ring.visible) { fx.ringT += dt / .55; var rk = Math.min(1, fx.ringT), rs = .3 + rk * 1.8; fx.ring.scale.set(rs, rs, rs); fx.ring.material.opacity = .9 * (1 - rk); if (rk >= 1) fx.ring.visible = false; }
        if (A.deadT > 1.6) { var f = Math.max(0, 1 - (A.deadT - 1.6) / 1.2) * D.scale; rig.root.scale.set(f, f, f); }
      },
      play: function (clip) {
        if (A.deadT >= 0 && clip !== "idle") return;
        if (clip === "attack") { var seq = D.boss ? ["light1", "light2", "heavy"] : ["light1", "light2", "light3"], a = seq[A.atkN++ % seq.length]; A.act = a; A.actT = 0; A.actDur = ACT[a]; api.pulse("attack"); }
        else if (clip === "cast") { A.act = "cast"; A.actT = 0; A.actDur = ACT.cast; api.pulse("cast"); if (D.sig === "gaze") A.gaze = 1.6; }
        else if (clip === "hit") api.hit(); else if (clip === "death") api.die();
        else if (ACT[clip]) { A.act = clip; A.actT = 0; A.actDur = ACT[clip]; }
        else if (clip === "idle") { A.act = null; A.deadT = -1; A.gaze = 0; rig.root.scale.set(D.scale, D.scale, D.scale); rig.body.rotation.x = 0; rig.body.position.y = 0; }
      },
      hit: function () { if (A.deadT < 0 && A.act !== "heavy" && A.act !== "cast") { A.act = "hurt"; A.actT = 0; A.actDur = ACT.hurt; } },
      die: function () { if (A.deadT < 0) { A.deadT = 0; A.act = null; api.pulse("death"); } },
      setHp: function (f) { f = +f; if (!(f >= 0)) return; A.hp = f; var Pn = f > .66 ? 1 : f > .33 ? 2 : 3; if (Pn !== A.phase) { var up = Pn > A.phase; A.phase = Pn; if (up) api.pulse("phase"); } setPhaseVis(); },
      pulse: function () { fx.ring.visible = true; fx.ringT = 0; fx.ring.scale.set(.3, .3, .3); fx.ring.material.opacity = .9; },
      setQuality: function () {},
      dispose: function () {
        try { root.parent && root.parent.remove(root); } catch (e) {}
        for (var j = 0; j < own.length; j++) { try { own[j].dispose(); } catch (e) {} }
        S.users = Math.max(0, S.users - 1);   // shared geometry stays cached for the next copy (clearCache() frees it)
      },
      stats: { meshes: meshes, tris: Math.round(tris), sharedTris: Math.round(S.tris), bones: Object.keys(piv).length, rig: rig.real ? "game" : "port" }
    };
    function sway(dt) {
      var sp = Math.min(1, A.speed / 6), t = A.time, kL = P.legL.hp.rotation.x, kR = P.legR.hp.rotation.x, J = function (c, b) { return c + (b - c) * Math.min(1, dt * 8); };
      piv.cloak.rotation.x = J(piv.cloak.rotation.x, .15 + sp * .6 + Math.sin(t * 2.2) * .03 * (1 + sp));
      piv.cloak.rotation.z = Math.sin(t * 1.3) * .03;
      piv.skirtF.rotation.x = J(piv.skirtF.rotation.x, Math.min(0, Math.min(kL, kR)) * .7 - .02);
      piv.skirtB.rotation.x = J(piv.skirtB.rotation.x, Math.max(0, Math.max(kL, kR)) * .6 + .06 + sp * .25);
      piv.tail.rotation.x = D.tail ? .1 + Math.sin(t * 2.4) * .08 + sp * .3 : .1 + sp * .5 + Math.sin(t * 4) * .06 * (1 + sp);
      piv.tail.rotation.y = D.tail ? Math.sin(t * 1.8) * .35 : 0; piv.tail.rotation.z = D.tail ? 0 : Math.sin(t * 3) * .1;
      piv.scarf.rotation.x = .2 + sp * .6 + Math.sin(t * 3.4) * .08; piv.scarf.rotation.y = Math.sin(t * 1.7) * .15;
      piv.bannerL.rotation.z = Math.sin(t * 2) * .04; piv.bannerR.rotation.z = Math.sin(t * 2 + 1) * .04;
    }
    function extras(dt) {
      var t = A.time, Pp = A.phase;
      if (D.float) { rig.root.position.y = .35 * D.scale + Math.sin(t * 1.4) * .06 * D.scale; }
      if (D.sig === "pools" || D.sig === "arcs" || D.sig === "thorns") piv.sigHead.rotation.z = t * (.3 + Pp * .25) * (D.sig === "arcs" ? -1 : 1);
      if (D.sig === "crownring") piv.sigHead.rotation.y = t * (.6 + Pp * .4);
      if (D.sig === "gate" || D.sig === "sun") piv.sig.rotation.z = t * (D.sig === "sun" ? .25 : .3) * Pp;
      if (D.sig === "frost" || D.sig === "mist") piv.sig.rotation.y = t * (.2 + Pp * .15);
      for (var i = 0; i < special.spin.length; i++) special.spin[i].rotation.y = t * 2.2;
      for (var j = 0; j < special.gz.length; j++) { special.gz[j].visible = A.gaze > 0; special.gz[j].rotation.z = t * 2; }
    }
    function motes() {
      if (!fx.motes) return; var arr = fx.mp, sd = fx.ms, n = fx.n, t = A.time, Pp = A.phase, sp = (A.act === "cast" ? 3 : 1) * (.5 + Pp * .25), lim = Math.round(n * (Pp === 1 ? .45 : Pp === 2 ? .75 : 1));
      for (var i = 0; i < n; i++) { var j = i * 3; if (i >= lim || A.deadT > 1.2) { arr[j + 1] = -999; continue; }
        var a = sd[j] + t * sp * sd[j + 2], u = (sd[j + 1] + t * .12 * sp) % 1, r = (.4 + .2 * Math.sin(a * 2)); arr[j] = Math.cos(a) * r; arr[j + 1] = u * 2.3; arr[j + 2] = Math.sin(a) * r; }
      fx.pg.attributes.position.needsUpdate = true;
    }
    api.setHp(1);
    return api;
  }
  function clearCache() { for (var k in CACHE) { var S = CACHE[k]; for (var b in S.geos) for (var g in S.geos[b]) try { S.geos[b][g].dispose(); } catch (e) {} try { S.body.dispose(); S.outline.dispose(); S.ring.dispose(); S.aura && S.aura.dispose(); } catch (e) {} } CACHE = {}; }

  /* ================================================================== switches, safety and registration
     Whole feature off:   localStorage.slM270b = "0"   or   window.__slM270b = false   (bosses fall back to the m270 models)
     One part off:        localStorage["slM270bR_<part>"] = "0"   parts: outline, aura, motes, sig, cloth, gamerig
     Safety: 3 errors (build or per-frame) turn the rig models off for the session and the m270 models come back.
     Everything here also sits behind the SL2 switch through sl2boss269.js (nothing attaches while sl2Open is false). */
  var RS = { errs: 0, disabled: false, lastErr: null, built: 0 };
  function lsg(k) { try { return G.localStorage ? G.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function partOff(n) { return lsg("slM270bR_" + n) === "0" || (G.__slM270bOff && G.__slM270bOff[n]); }
  function active() { return !RS.disabled && G.__slM270b !== false && lsg("slM270b") !== "0"; }
  function fail(x) {
    RS.errs++; RS.lastErr = String(x && x.message || x).slice(0, 160);
    if (RS.errs >= 3 && !RS.disabled) { RS.disabled = true; try { console.warn("[m270b rig] 3 errors, back to the m270 models", RS.lastErr); } catch (y) {} }
  }
  function safeBuild(T, id, opts) {
    if (!active()) return null;
    try {
      opts = opts || {}; if (partOff("gamerig")) opts.useGameRig = false;
      var m = build(T, id, opts); if (!m) return null;
      // per-part switches applied after build (shared geometry untouched)
      m.root.traverse(function (o) {
        if (partOff("outline") && o.userData.outline) o.visible = false;
      });
      if (partOff("aura") && m.fx.aura) m.fx.aura.visible = false;
      if (partOff("motes") && m.fx.motes) m.fx.motes.visible = false;
      if (partOff("sig")) { m.bones.sig.visible = false; m.bones.sigHead.visible = false; }
      if (partOff("cloth")) ["cloak", "skirtF", "skirtB", "tail", "scarf", "bannerL", "bannerR"].forEach(function (n) { m.bones[n].visible = false; });
      var up = m.update; m.update = function (dt, st) { try { up(dt, st); } catch (x) { fail(x); throw x; } };
      m.__rig = 1; RS.built++; return m;
    } catch (x) { fail(x); return null; }
  }
  function triCount(id, q) { var D = design(id); if (!D) return 0; var K = dress(D, q || "high"), t = 0; for (var b in K) { var B = K[b].out(); for (var k in B) t += B[k].p.length / 9; } return Math.round(t); }

  G.SL2Rig270b = { VERSION: VERSION, IDS: IDS, DESIGNS: D270B, design: design, build: safeBuild, buildRaw: build, active: active, fail: fail, rs: RS,
    triCount: triCount, rigDims: rigDims, clearCache: clearCache, _cache: function () { return CACHE; }, _dress: dress };
})(typeof window !== "undefined" ? window : globalThis);
