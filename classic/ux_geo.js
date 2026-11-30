/* ux_geo.js (up75) - Shinobi Legacy: Remastered, a tiny triangle kit for the up75 cosmetics.
   Everything is built as triangles bucketed by colour, then merged into ONE vertex-coloured mesh per piece
   (plus one glow mesh when a piece has glowing bits). Flat normals, toon shaded: it matches the game's look and
   keeps draw calls low. Geometry is cached by key and shared between characters (never disposed on detach).
   Works with the game's trimmed THREE subset (no BufferGeometry export): the classes are taken from a BoxGeometry. */
const W = typeof window !== "undefined" ? window : globalThis;
export const ctxOf = () => { try { return W.__SL2cctx && W.__SL2cctx(); } catch (e) { return null; } };
export const hexN = (c) => typeof c === "number" ? c : parseInt(String(c == null ? "#ffffff" : c).replace("#", ""), 16) || 0;
export const lowFx = () => { try { return !!(W.SL && W.SL.isTouch) || (W.SL && W.SL.settings && W.SL.settings.quality === "low"); } catch (e) { return false; } };
export const mix = (a, b, k) => { a = hexN(a); b = hexN(b); const r = (x, s) => (x >> s) & 255; const f = (s) => Math.round(r(a, s) + (r(b, s) - r(a, s)) * k); return (f(16) << 16) | (f(8) << 8) | f(0); };
export const shade = (c, k) => k >= 1 ? mix(c, 0xffffff, Math.min(1, k - 1)) : mix(0, c, Math.max(0, k));

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k],
};

// colour key: a number (solid) or "g:<hex>" (glow)
export class GB {
  constructor() { this.m = new Map(); this.xf = null; this.n = 0; }
  _p(p) { return this.xf ? this.xf(p) : p; }
  t(c, a, b, d) { let L = this.m.get(c); if (!L) this.m.set(c, (L = [])); a = this._p(a); b = this._p(b); d = this._p(d); L.push(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2]); this.n++; }
  q(c, a, b, d, e) { this.t(c, a, b, d); this.t(c, a, d, e); }
  with(xf, fn) { const prev = this.xf; this.xf = prev ? (p) => prev(xf(p)) : xf; try { fn(); } finally { this.xf = prev; } }
  tris() { return this.n; }
}
// transform helpers: rotate (x,y,z euler, XYZ order), scale, then translate
export function xform(pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  const [ax, ay, az] = rot, cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
  return (p) => { let x = p[0] * scl[0], y = p[1] * scl[1], z = p[2] * scl[2];
    let y1 = y * cx - z * sx, z1 = y * sx + z * cx; y = y1; z = z1;
    let x1 = x * cy + z * sy; z1 = -x * sy + z * cy; x = x1; z = z1;
    x1 = x * cz - y * sz; y1 = x * sz + y * cz; x = x1; y = y1;
    return [x + pos[0], y + pos[1], z + pos[2]]; };
}

// rings of equal length; col may be a function (i, j) -> colour for per-quad patterns
export function loft(b, col, rings, capA = true, capB = true, closed = true) {
  const n = rings[0].length, cf = typeof col === "function" ? col : () => col;
  for (let i = 0; i < rings.length - 1; i++) { const A = rings[i], B = rings[i + 1];
    for (let j = 0; j < (closed ? n : n - 1); j++) { const k = (j + 1) % n; b.q(cf(i, j), A[j], A[k], B[k], B[j]); } }
  const cen = (R) => V.mul(R.reduce((s, p) => V.add(s, p), [0, 0, 0]), 1 / R.length);
  if (capA) { const R = rings[0], c = cen(R), cc = cf(-1, 0); for (let j = 0; j < n; j++) b.t(cc, c, R[(j + 1) % n], R[j]); }
  if (capB) { const R = rings[rings.length - 1], c = cen(R), cc = cf(rings.length, 0); for (let j = 0; j < n; j++) b.t(cc, c, R[j], R[(j + 1) % n]); }
}
export const ring = (cx, cy, cz, rx, rz, n, rot = 0, k = (a) => 1) => { const R = []; for (let j = 0; j < n; j++) { const a = rot + (j / n) * Math.PI * 2, f = k(a); R.push([cx + Math.sin(a) * rx * f, cy, cz + Math.cos(a) * rz * f]); } return R; };
// lathe around Y: prof = [[r, y], ...]
export function lathe(b, col, prof, n, c = [0, 0, 0], kx = 1, kz = 1, capA = false, capB = false) {
  loft(b, col, prof.map(([r, y]) => ring(c[0], c[1] + y, c[2], r * kx, r * kz, n)), capA, capB);
}
// a tube along a path with per-point radius (a number or array); n sides
export function tube(b, col, path, rad, n = 6, capA = true, capB = true, flat = 1) {
  const rings = [];
  for (let i = 0; i < path.length; i++) {
    const p = path[i], a = path[Math.max(0, i - 1)], c = path[Math.min(path.length - 1, i + 1)];
    const t = V.norm(V.sub(c, a)); let up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u = V.norm(V.cross(t, up)), v = V.cross(u, t), r = Array.isArray(rad) ? rad[i] : rad, R = [];
    for (let j = 0; j < n; j++) { const q = (j / n) * Math.PI * 2; R.push(V.add(p, V.add(V.mul(u, Math.cos(q) * r), V.mul(v, Math.sin(q) * r * flat)))); }
    rings.push(R);
  }
  loft(b, col, rings, capA, capB);
}
export function box(b, col, c, s) {
  const [x, y, z] = c, [w, h, d] = s.map((v) => v / 2);
  const P = [[x - w, y - h, z - d], [x + w, y - h, z - d], [x + w, y + h, z - d], [x - w, y + h, z - d], [x - w, y - h, z + d], [x + w, y - h, z + d], [x + w, y + h, z + d], [x - w, y + h, z + d]];
  const F = [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]];
  for (const f of F) b.q(col, P[f[0]], P[f[1]], P[f[2]], P[f[3]]);
}
export function ell(b, col, c, r, nu = 10, nv = 7, v0 = 0, v1 = Math.PI) {
  const rings = []; for (let i = 0; i <= nv; i++) { const v = v0 + (v1 - v0) * (i / nv), s = Math.sin(v), y = Math.cos(v);
    rings.push(ring(c[0], c[1] + y * r[1], c[2], Math.max(1e-4, s * r[0]), Math.max(1e-4, s * r[2]), nu)); }
  loft(b, col, rings, false, false);
}
// a parametric sheet: f(u, v) -> [x,y,z] on a nu x nv grid; col(u, v) at the quad centre
export function sheet(b, col, nu, nv, f, back = null) {
  const cf = typeof col === "function" ? col : () => col;
  const G = []; for (let i = 0; i <= nv; i++) { const r = []; for (let j = 0; j <= nu; j++) r.push(f(j / nu, i / nv)); G.push(r); }
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) {
    // one colour per triangle (sampled at its centroid): pattern edges read twice as fine as per-quad colours
    b.t(cf((j + 0.67) / nu, (i + 0.33) / nv), G[i][j], G[i][j + 1], G[i + 1][j + 1]); b.t(cf((j + 0.33) / nu, (i + 0.67) / nv), G[i][j], G[i + 1][j + 1], G[i + 1][j]);
    if (back != null) { const k = (p) => { const r = Math.hypot(p[0], p[2]); const f = r > 0.02 ? 1 - Math.min(0.4, 0.011 / r) : 1; return [p[0] * f, p[1], p[2] * f]; };
      b.q(typeof back === "function" ? back((j + 0.5) / nu, (i + 0.5) / nv) : back, k(G[i][j]), k(G[i + 1][j]), k(G[i + 1][j + 1]), k(G[i][j + 1])); }
  }
}
// flat polygon (fan) in a plane: pts [[x,y],...] mapped by m(x,y)->[x,y,z]; both faces when two
export function poly(b, col, pts, m, two = true) {
  const c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
  for (let j = 0; j < pts.length; j++) { const a = m(pts[j][0], pts[j][1]), d = m(pts[(j + 1) % pts.length][0], pts[(j + 1) % pts.length][1]), o = m(c[0], c[1]);
    b.t(col, o, a, d); two && b.t(col, o, d, a); }
}
// extruded polygon (prism) between two depth values along the plane normal
export function prism(b, col, pts, m, d0, d1) {
  const A = pts.map(([x, y]) => m(x, y, d0)), B = pts.map(([x, y]) => m(x, y, d1));
  loft(b, col, [A, B], true, true);
}

/* ---------------------------------------------------------------- mesh out */
let BG = null, BA = null;
function classes(T) {
  if (BG) return; const probe = new T.BoxGeometry(1, 1, 1);
  BG = Object.getPrototypeOf(T.BoxGeometry.prototype).constructor; // BufferGeometry
  BA = probe.getAttribute("position").constructor; probe.dispose && probe.dispose();
}
const geoCache = new Map(), matCache = new Map();
export const stats = { geos: 0, hits: 0, tris: 0 };
function toGeo(T, b, glow) {
  classes(T); let n = 0; for (const [c, L] of b.m) if ((typeof c === "string") === glow) n += L.length;
  if (!n) return null;
  const pos = new Float32Array(n), col = new Float32Array(n); let o = 0;
  for (const [c, L] of b.m) { if ((typeof c === "string") !== glow) continue; const h = typeof c === "string" ? hexN(c.slice(2)) : c;
    const r = ((h >> 16) & 255) / 255, g = ((h >> 8) & 255) / 255, bl = (h & 255) / 255;
    // vertex colours are linear in three; the game's toon colours are sRGB hex: convert like Color.setHex does
    const lin = (x) => x < 0.04045 ? x * 0.0773993808 : Math.pow(x * 0.9478672986 + 0.0521327014, 2.4);
    const R = lin(r), G = lin(g), Bv = lin(bl);
    for (let i = 0; i < L.length; i += 3) { pos[o] = L[i]; pos[o + 1] = L[i + 1]; pos[o + 2] = L[i + 2]; col[o] = R; col[o + 1] = G; col[o + 2] = Bv; o += 3; } }
  const g = new BG(); g.setAttribute("position", new BA(pos, 3)); g.setAttribute("color", new BA(col, 3));
  g.computeVertexNormals(); g.computeBoundingSphere(); stats.geos++; stats.tris += n / 9; return g;
}
export function material(T, ctx, kind) {
  let m = matCache.get(kind); if (m) return m;
  if (kind === "glow") m = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  else { const base = ctx && ctx.toon ? ctx.toon(0xffffff) : new T.MeshToonMaterial({ color: 0xffffff });
    m = base.clone(); m.color.setHex(0xffffff); m.vertexColors = true; m.side = kind === "cloth" ? T.DoubleSide : T.FrontSide; }
  m.userData.ux75 = 1; matCache.set(kind, m); return m;
}
// build (or reuse) the piece's geometry and return a Group with its solid mesh (+ glow mesh)
export function piece(key, make, opts = {}) {
  const ctx = opts.ctx || ctxOf(), T = (ctx && ctx.T3) || opts.T; if (!T) return null;
  let e = geoCache.get(key);
  if (!e) { const b = new GB(); make(b); e = { solid: toGeo(T, b, false), glow: toGeo(T, b, true), tris: b.tris() }; geoCache.set(key, e); } else stats.hits++;
  const g = new T.Group(); g.userData.cos = 1; g.userData.ux75 = key;
  if (e.solid) { const m = new T.Mesh(e.solid, opts.mat || material(T, ctx, opts.cloth ? "cloth" : "solid")); m.userData.cos = 1; m.userData.bake = false; m.castShadow = !opts.noShadow; g.add(m); }
  if (e.glow) { const m = new T.Mesh(e.glow, material(T, ctx, "glow")); m.userData.cos = 1; m.userData.bake = false; m.userData.uxGlow = 1; g.add(m); }
  g.userData.tris = e.tris; return g;
}
export const cacheSize = () => geoCache.size;
