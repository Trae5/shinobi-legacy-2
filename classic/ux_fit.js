/* ux_fit.js (up83) - Shinobi Legacy: Remastered, fit pass for cloaks, coats, masks, hair and headbands.
   The up75 pieces were built for one guessed body (a fixed torso width, an ellipsoid head at y .08). The game has
   24+ bodies (blocky / classic / mesh x 4 builds x 2 bodies, plus outline and armour layers) and none of them matched
   that guess: on the blocky body the yoke floated off the shoulders, the arms poked through the yoke and sleeves, the
   masks sat inside the face (the eyes showed through) and the hair caps floated above the box head.
   This module MEASURES the character it dresses and builds every piece from those measurements:
     - per bone, the triangles of the body that bone carries (skin, clothes, outlines, armour, sheathed gear), read
       straight from the model's meshes in the bone's own frame (pose independent);
     - envelopes from them by ray casting: a cylindrical envelope of the torso (with or without the arms), of each arm
       segment, of the head and of the hair, a front depth map of the face and a spherical envelope of the skull;
     - the eyes, the mouth and the headband found by colour group on the head.
   Pieces: cloaks and coats (yoke on the torso, shoulder caps and sleeves on the arm bones, a skirt that hangs from
   the yoke, sways and is pushed out of the legs and arms every frame), wrap-around cloth masks, full-face masks
   (the face decals are hidden while worn and the fringe is tucked behind), up75 hair warped onto the real skull,
   and headbands that wrap the head over the hair with the knot at the back.
   Works with the game's trimmed THREE kit (no Box3 / Matrix4 / Raycaster): all maths is done here on plain arrays.
   Everything is visual; nothing here touches saves, stats or the network. */
import { GB, piece, hexN, mix, shade, loft, ring, tube, box, ell, sheet, poly, prism, lowFx, ctxOf, material } from "./ux_geo.js?v=up75";
import * as M from "./ux_models.js?v=up99";

const W = typeof window !== "undefined" ? window : globalThis;
export const VERSION = "up83";
const PI = Math.PI, TAU = PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k, frac = (x) => x - Math.floor(x);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const q3 = (x) => Math.round(x * 1000);
export const stats = { measures: 0, fields: 0, hits: 0, refits: 0, pushes: 0, errors: 0, lastErr: "" };
export const report = (e) => err(e);
const err = (e) => { stats.errors++; stats.lastErr = String(e && e.stack || e).slice(0, 300); (stats.all || (stats.all = new Set())).add(String(e && e.stack || e).split("\n").slice(0, 3).join(" | ").slice(0, 260)); if (W.SL_DEBUG) console.warn("ux83", e); };

/* ================================================================ 4x4 maths (column major, like three) */
const mInv = (m) => { const a = m, o = new Array(16);
  const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = a;
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!det) return mId(); det = 1 / det;
  o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det; o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det; o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det; o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det; o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return o; };
const mId = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mMul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const mAp = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
const mDir = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z];
const wm = (o) => o.matrixWorld.elements.slice();
export const MATH = { mInv, mMul, mAp, mDir, mId };

/* ================================================================ gathering the body */
// the bones a piece can sit on: name -> object
export function bonesOf(model) {
  const P = model.parts || {}, B = {};
  for (const k of ["hips", "torso", "head", "kunai"]) if (P[k]) B[k] = P[k];
  for (const s of ["L", "R"]) { const a = P["arm" + s], l = P["leg" + s];
    if (a) { if (a.sh) B["arm" + s + ".sh"] = a.sh; if (a.el) B["arm" + s + ".el"] = a.el; if (a.hand) B["arm" + s + ".hand"] = a.hand; }
    if (l) { if (l.hp) B["leg" + s + ".hp"] = l.hp; if (l.kn) B["leg" + s + ".kn"] = l.kn; } }
  return B;
}
const ours = (o) => { const u = o.userData; if (!u) return false; const v75 = u.ux75, v83 = u.ux83; return !!(u.cos || u.uxGlow || (v75 && typeof v75 !== "object") || (v83 && typeof v83 !== "object")); };
// colour key of a vertex / material colour (linear floats) -> int
const ckey = (r, g, b) => (Math.round(clamp(r, 0, 1) * 63) << 12) | (Math.round(clamp(g, 0, 1) * 63) << 6) | Math.round(clamp(b, 0, 1) * 63);
// triangles of the body, per bone, in that bone's frame: { [bone]: [{ mesh, tris: Float32Array(9n), keys: Int32Array(n), vi: Int32Array(3n), hair, outline, gear }] }
export function gather(model, opt = {}) {
  model.root.updateMatrixWorld(true);
  const B = bonesOf(model), byObj = new Map(), out = {}; for (const k in B) { byObj.set(B[k], k); out[k] = []; }
  const hairRoot = model.parts && model.parts.hairPhys;
  const visit = (o, owner, flags) => {
    if (o.visible === false || ours(o)) return;
    if (byObj.has(o)) owner = byObj.get(o);
    if (o === hairRoot) flags = { ...flags, hair: 1 };
    if (o.name && /^(eqw|eq:|g3:eq|eqm)/.test(o.name)) flags = { ...flags, gear: 1 };
    if (o.userData && o.userData.eqp !== undefined) flags = { ...flags, gear: 1 };
    if (o.isMesh && owner && owner !== "kunai" && !/\.hand$/.test(owner) && o.geometry && o.geometry.attributes && o.geometry.attributes.position) {
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      const outline = !!(mat && mat.side === 1), transparent = !!(mat && mat.transparent && (mat.opacity == null || mat.opacity < 0.9));
      const g3 = o.userData && o.userData.g3body;
      if (!transparent && !(opt.noOutline && outline)) {
        const rec = { mesh: o, outline, hair: !!flags.hair || (g3 && /^(hair_cap|side_hair|back_hair|hair_tie)/.test(g3)), gear: !!flags.gear, g3: g3 || null };
        const Mx = mMul(mInv(wm(B[owner])), wm(o)), P = o.geometry.attributes.position, I = o.geometry.index, C = o.geometry.attributes.color;
        const mc = mat && mat.color ? [mat.color.r, mat.color.g, mat.color.b] : [1, 1, 1];
        const n = I ? I.count : P.count, tris = new Float32Array(n * 3), keys = new Int32Array(n / 3 | 0), vi = new Int32Array(n);
        for (let t = 0; t < n; t++) { const i = I ? I.getX(t) : t; vi[t] = i; const p = mAp(Mx, P.getX(i), P.getY(i), P.getZ(i)); tris[t * 3] = p[0]; tris[t * 3 + 1] = p[1]; tris[t * 3 + 2] = p[2];
          if (t % 3 === 0) keys[t / 3] = C ? ckey(C.getX(i) * mc[0], C.getY(i) * mc[1], C.getZ(i) * mc[2]) : ckey(mc[0], mc[1], mc[2]); }
        rec.tris = tris; rec.keys = keys; rec.vi = vi; rec.M = Mx; rec.idx = out[owner].length; out[owner].push(rec);
      }
    }
    for (const c of o.children) visit(c, owner, flags);
  };
  visit(model.root, null, {});
  return { B, parts: out };
}
// rest offset of a bone in the torso frame (the chain's positions; the rig's rest pose has no rotations)
function restOf(B, name) {
  const T = B.torso; let o = B[name], x = 0, y = 0, z = 0; if (!o || !T) return [0, 0, 0];
  if (name === "hips") return [-T.position.x, -T.position.y, -T.position.z];
  const chain = []; for (let p = o; p && p !== T; p = p.parent) chain.push(p);
  if (chain[chain.length - 1] && chain[chain.length - 1].parent !== T) { // under the hips (legs)
    for (const p of chain) { if (p === B.hips) break; x += p.position.x; y += p.position.y; z += p.position.z; }
    return [x - T.position.x, y - T.position.y, z - T.position.z]; }
  for (const p of chain) { x += p.position.x; y += p.position.y; z += p.position.z; } return [x, y, z];
}

/* ================================================================ ray casting */
// a triangle soup (Float32Array, 9 per tri) with y buckets for horizontal rays
function soup(list) { let n = 0; for (const t of list) n += t.length; const a = new Float32Array(n); let o = 0; for (const t of list) { a.set(t, o); o += t.length; } return a; }
function offsetSoup(t, d) { const a = new Float32Array(t.length); for (let i = 0; i < t.length; i += 3) { a[i] = t[i] + d[0]; a[i + 1] = t[i + 1] + d[1]; a[i + 2] = t[i + 2] + d[2]; } return a; }
function bboxOf(t) { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = 0; i < t.length; i += 3) for (let k = 0; k < 3; k++) { const v = t[i + k]; if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v; } return b; }
// Moller-Trumbore, both faces; returns t or -1
function rayTri(o, d, t, i) {
  const ax = t[i], ay = t[i + 1], az = t[i + 2], e1x = t[i + 3] - ax, e1y = t[i + 4] - ay, e1z = t[i + 5] - az, e2x = t[i + 6] - ax, e2y = t[i + 7] - ay, e2z = t[i + 8] - az;
  const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-12) return -1; const inv = 1 / det, sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * px + sy * py + sz * pz) * inv; if (u < -1e-6 || u > 1 + 1e-6) return -1;
  const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv; if (v < -1e-6 || u + v > 1 + 1e-6) return -1;
  return (e2x * qx + e2y * qy + e2z * qz) * inv;
}
// cylindrical envelope around the vertical axis through (cx, cz): R[iy][ia] = farthest hit (0 = none)
// a = 0 points to the BACK (-z), increasing towards +x (the up75 convention: x = sin a * r, z = -cos a * r)
export function cylEnv(t, cx, cz, y0, y1, ny, na, dil = 1) {
  const R = [], bk = [], nT = t.length / 9, dy = (y1 - y0) / Math.max(1, ny - 1);
  for (let i = 0; i < ny; i++) bk.push([]);
  for (let k = 0; k < nT; k++) { const i = k * 9, lo = Math.min(t[i + 1], t[i + 4], t[i + 7]), hi = Math.max(t[i + 1], t[i + 4], t[i + 7]);
    const a = Math.max(0, Math.ceil((lo - y0) / dy - 1e-6)), b = Math.min(ny - 1, Math.floor((hi - y0) / dy + 1e-6)); for (let j = a; j <= b; j++) bk[j].push(i); }
  for (let j = 0; j < ny; j++) { const y = y0 + j * dy, row = new Float32Array(na);
    for (let ia = 0; ia < na; ia++) { const a = (ia / na) * TAU, d = [Math.sin(a), 0, -Math.cos(a)], o = [cx, y, cz]; let best = 0;
      for (const i of bk[j]) { const h = rayTri(o, d, t, i); if (h > best) best = h; } row[ia] = best; }
    // angular bridging: a gap of up to `dil` (fraction of a turn) between two hits (between the legs, between an arm
    // and the torso) is closed with the straight chord between them, like cloth stretched across it
    const r2 = row.slice(); if (dil > 0) { const maxGap = Math.round(dil * na);
      for (let ia = 0; ia < na; ia++) { if (row[ia] > 0 || row[(ia - 1 + na) % na] <= 0) continue; let k = 0; while (k < na && row[(ia + k) % na] <= 0) k++;
        if (k >= na || k > maxGap) continue; const i1 = (ia - 1 + na) % na, i2 = (ia + k) % na, a1 = (i1 / na) * TAU, a2 = (i2 / na) * TAU;
        const p1 = [Math.sin(a1) * row[i1], -Math.cos(a1) * row[i1]], p2 = [Math.sin(a2) * row[i2], -Math.cos(a2) * row[i2]];
        for (let q = 0; q < k; q++) { const a = (((ia + q) % na) / na) * TAU, d = [Math.sin(a), -Math.cos(a)], ex = p2[0] - p1[0], ez = p2[1] - p1[1], den = d[0] * ez - d[1] * ex;
          r2[(ia + q) % na] = Math.abs(den) > 1e-9 ? Math.max(0, (p1[0] * ez - p1[1] * ex) / den) : Math.max(row[i1], row[i2]); } } }
    R.push(r2); }
  stats.fields++;
  return { R, cx, cz, y0, y1, ny, na, dy };
}
// bilinear sample of a cylindrical envelope at angle a (radians, 0 = back), height y; outside the y range -> 0
export function cylAt(E, a, y) {
  if (!E || !isFinite(a) || !isFinite(y) || y < E.y0 - 1e-6 || y > E.y1 + 1e-6) return 0;
  const fy = clamp((y - E.y0) / E.dy, 0, E.ny - 1), j0 = Math.floor(fy), j1 = Math.min(E.ny - 1, j0 + 1), ky = fy - j0;
  const fa = frac(a / TAU) * E.na, i0 = Math.floor(fa) % E.na, i1 = (i0 + 1) % E.na, ka = fa - Math.floor(fa);
  const r = (j, i) => E.R[j][i]; return lerp(lerp(r(j0, i0), r(j0, i1), ka), lerp(r(j1, i0), r(j1, i1), ka), ky);
}
// max of the envelope over a height window (the cloth hangs from the widest point above)
const cylMax = (E, a, ya, yb, n = 5) => { let m = 0; for (let i = 0; i <= n; i++) m = Math.max(m, cylAt(E, a, lerp(ya, yb, i / n))); return m; };
// front depth map: Z[iy][ix] = largest z of the surface at (x, y) (NaN = no hit)
function depthMap(t, x0, x1, y0, y1, nx, ny) {
  const Z = [], dx = (x1 - x0) / (nx - 1), dy = (y1 - y0) / (ny - 1), nT = t.length / 9;
  for (let j = 0; j < ny; j++) { const y = y0 + j * dy, row = new Float32Array(nx).fill(NaN);
    for (let i = 0; i < nx; i++) { const x = x0 + i * dx, o = [x, y, 5], d = [0, 0, -1]; let best = Infinity;
      for (let k = 0; k < nT; k++) { const b = k * 9; if (Math.max(t[b], t[b + 3], t[b + 6]) < x - 1e-4 || Math.min(t[b], t[b + 3], t[b + 6]) > x + 1e-4 || Math.max(t[b + 1], t[b + 4], t[b + 7]) < y - 1e-4 || Math.min(t[b + 1], t[b + 4], t[b + 7]) > y + 1e-4) continue;
        const h = rayTri(o, d, t, b); if (h > 0 && h < best) best = h; }
      if (best < Infinity) row[i] = 5 - best; }
    Z.push(row); }
  stats.fields++;
  return { Z, x0, x1, y0, y1, nx, ny, dx, dy };
}
function depthAt(D, x, y) {
  if (!D || !D.Z || !D.Z.length || !isFinite(x) || !isFinite(y) || !isFinite(D.dx) || !isFinite(D.dy) || !(D.dx > 0) || !(D.dy > 0)) return NaN;
  const fx = clamp((x - D.x0) / D.dx, 0, D.nx - 1), fy = clamp((y - D.y0) / D.dy, 0, D.ny - 1), i0 = Math.floor(fx), j0 = Math.floor(fy), i1 = Math.min(D.nx - 1, i0 + 1), j1 = Math.min(D.ny - 1, j0 + 1), kx = fx - i0, ky = fy - j0;
  const g = (j, i) => D.Z[j][i]; const v = [g(j0, i0), g(j0, i1), g(j1, i0), g(j1, i1)], w = [(1 - kx) * (1 - ky), kx * (1 - ky), (1 - kx) * ky, kx * ky];
  let s = 0, ws = 0; for (let k = 0; k < 4; k++) if (!isNaN(v[k])) { s += v[k] * w[k]; ws += w[k]; }
  return ws > 0.05 ? s / ws : NaN;
}
// spherical envelope from centre c: S[it][ip] (theta from +y down, phi = up75 angle around y, 0 = back)
function sphEnv(t, c, nt, np) {
  const S = [], nT = t.length / 9;
  for (let it = 0; it < nt; it++) { const th = (it / (nt - 1)) * PI, row = new Float32Array(np);
    for (let ip = 0; ip < np; ip++) { const ph = (ip / np) * TAU, d = [Math.sin(th) * Math.sin(ph), Math.cos(th), -Math.sin(th) * Math.cos(ph)]; let best = 0;
      for (let k = 0; k < nT; k++) { const h = rayTri(c, d, t, k * 9); if (h > best) best = h; } row[ip] = best; }
    S.push(row); }
  stats.fields++;
  return { S, c, nt, np };
}
function sphAt(E, d) { const l = Math.hypot(d[0], d[1], d[2]) || 1, th = Math.acos(clamp(d[1] / l, -1, 1)), ph = Math.atan2(d[0], -d[2]);
  const ft = (th / PI) * (E.nt - 1), j0 = Math.floor(ft), j1 = Math.min(E.nt - 1, j0 + 1), kt = ft - j0, fp = frac(ph / TAU) * E.np, i0 = Math.floor(fp) % E.np, i1 = (i0 + 1) % E.np, kp = fp - Math.floor(fp);
  const r = (j, i) => E.S[j][i]; return lerp(lerp(r(j0, i0), r(j0, i1), kp), lerp(r(j1, i0), r(j1, i1), kp), kt); }

/* ================================================================ measuring a character */
const FCACHE = new Map();
const modeKey = (recs) => { const n = new Map(); for (const r of recs) for (let i = 0; i < r.keys.length; i++) n.set(r.keys[i], (n.get(r.keys[i]) || 0) + 1); let best = -1, bk = 0; for (const [k, v] of n) if (v > bk) { bk = v; best = k; } return best; };
const trisWhere = (recs, f) => { const L = []; for (const r of recs) { const keep = []; for (let k = 0; k < r.keys.length; k++) if (f(r, k)) keep.push(k); if (!keep.length) continue; const a = new Float32Array(keep.length * 9); keep.forEach((k, i) => a.set(r.tris.subarray(k * 9, k * 9 + 9), i * 9)); L.push(a); } return soup(L); };
// colour groups on the head (not skin, not the hair group): eyes, brows, mouth, paint, the headband and its plate
function headGroups(recs, skin, env, cx, cz) {
  const G = new Map();
  for (const r of recs) { if (r.hair || r.outline) continue; for (let k = 0; k < r.keys.length; k++) { const key = r.keys[k]; if (key === skin) continue;
    const id = r.mesh.uuid + ":" + key; let g = G.get(id); if (!g) G.set(id, (g = { rec: r, key, tri: [], amin: Infinity, amax: -Infinity, y0: Infinity, y1: -Infinity, off: 0, angles: new Set(), sx: 0, sy: 0, sz: 0, n: 0 }));
    g.tri.push(k); const T9 = r.tris, b9 = k * 9;
    for (const [w0, w1] of [[0.33, 0.33], [0.8, 0.1], [0.1, 0.8], [0.1, 0.1], [0.5, 0.5], [0.5, 0], [0, 0.5]]) { const w2 = 1 - w0 - w1, x = T9[b9] * w0 + T9[b9 + 3] * w1 + T9[b9 + 6] * w2, z = T9[b9 + 2] * w0 + T9[b9 + 5] * w1 + T9[b9 + 8] * w2; g.angles.add(Math.floor(frac(Math.atan2(x - cx, -(z - cz)) / TAU) * 24)); }
    for (let v = 0; v < 3; v++) { const i = k * 9 + v * 3, x = r.tris[i], y = r.tris[i + 1], z = r.tris[i + 2], a = Math.atan2(x - cx, -(z - cz));
      g.y0 = Math.min(g.y0, y); g.y1 = Math.max(g.y1, y); g.sx += x; g.sy += y; g.sz += z; g.n++; const rr = Math.hypot(x - cx, z - cz), e = cylAt(env, a, clamp(y, env.y0, env.y1)); if (e > 0) g.off = Math.max(g.off, rr - e); } } }
  const list = [...G.values()]; for (const g of list) { g.cx = g.sx / g.n; g.cy = g.sy / g.n; g.cz = g.sz / g.n; g.span = g.angles.size / 24; }
  // a band goes all the way round and is narrow at the front (its ring height = its vertices on the front half; the tails
  // hang at the back). Something that goes round but is tall (a hair cap that shares the brows' colour) is not a band.
  for (const g of list) { g.fy0 = Infinity; g.fy1 = -Infinity; if (g.span < 0.6) continue; const r = g.rec; for (const k of g.tri) for (let v = 0; v < 3; v++) { const i = k * 9 + v * 3; if (r.tris[i + 2] > cz + 0.05) { g.fy0 = Math.min(g.fy0, r.tris[i + 1]); g.fy1 = Math.max(g.fy1, r.tris[i + 1]); } } }
  const bands = list.filter((g) => g.span >= 0.6 && isFinite(g.fy0) && g.fy1 - g.fy0 > 0.012 && g.fy1 - g.fy0 < 0.14); let by0 = Infinity, by1 = -Infinity;
  for (const g of bands) { by0 = Math.min(by0, g.fy0); by1 = Math.max(by1, g.fy1); }
  for (const g of bands) { g.ry0 = by0; g.ry1 = by1; }
  for (const g of list) g.kind = bands.includes(g) ? "band" : g.span >= 0.6 ? "other" : (bands.length && g.y1 > by0 - 0.005 && g.y0 < by1 + 0.005 && g.cy > by0 - 0.01) ? "plate" : (g.cz > cz && g.off < 0.045) ? "decal" : "other";
  return list;
}
export function measure(model, app = {}) {
  stats.measures++;
  const Gt = gather(model), B = Gt.B, P = Gt.parts, rest = {}; for (const k in B) rest[k] = restOf(B, k);
  const head = (P.head || []), ap = { ...(model.root.userData.g3ap || {}), ...app };
  let skin = modeKey(head.filter((r) => !r.hair && !r.outline));
  if (ap.skin != null) { const h = hexN(ap.skin), lin = (x) => { x /= 255; return x < 0.04045 ? x * 0.0773993808 : Math.pow(x * 0.9478672986 + 0.0521327014, 2.4); };
    const want = [lin((h >> 16) & 255), lin((h >> 8) & 255), lin(h & 255)].map((v) => Math.round(clamp(v, 0, 1) * 63)); let best = Infinity;
    const seen = new Set(); for (const r of head) if (!r.hair && !r.outline) for (const k of r.keys) seen.add(k);
    for (const k of seen) { const d = Math.abs((k >> 12) - want[0]) + Math.abs(((k >> 6) & 63) - want[1]) + Math.abs((k & 63) - want[2]); if (d < best) { best = d; skin = k; } } }
  const style = model.root.userData.g3bodyOn ? "mesh" : (ap.style || "classic");
  // ---- key: what the fit depends on
  const kb = [style]; for (const k of Object.keys(P).sort()) { if (k === "kunai") continue; let n = 0; const all = []; for (const r of P[k]) { n += r.keys.length; all.push(r.tris); } const bb = all.length ? bboxOf(soup(all)) : [0, 0, 0, 0, 0, 0]; kb.push(k + ":" + n + ":" + bb.map(q3).join(",") + ":" + rest[k].map(q3).join(",")); }
  const key = kb.join("|"); let F = FCACHE.get(key);
  if (F) { stats.hits++; return { ...F, model, gather: Gt }; }
  F = { key, style, rest, skinKey: skin };
  // ---- head (head frame)
  const hs = trisWhere(head.filter((r) => !r.hair && !r.outline && !r.gear), (r, k) => r.keys[k] === skin || !!r.g3);
  const hb = bboxOf(hs.length ? hs : soup(head.map((r) => r.tris)));
  const hc = [(hb[0] + hb[3]) / 2, (hb[1] + hb[4]) / 2, (hb[2] + hb[5]) / 2];
  F.head = { bb: hb, c: hc, hw: (hb[3] - hb[0]) / 2, hh: (hb[4] - hb[1]) / 2, hd: (hb[5] - hb[2]) / 2 };
  F.head.cyl = cylEnv(hs, hc[0], hc[2], hb[1], hb[4], 28, 48, 0);
  F.head.depth = depthMap(hs, hb[0] - 0.01, hb[3] + 0.01, hb[1], hb[4], 29, 29);
  F.head.sph = sphEnv(hs, hc, 17, 36);
  const groups = headGroups(head, skin, F.head.cyl, hc[0], hc[2]);
  const hairT = soup(head.filter((r) => r.hair && !r.outline).map((r) => r.tris));
  F.head.hair = hairT.length ? { bb: bboxOf(hairT), cyl: cylEnv(hairT, hc[0], hc[2], hb[1] - 0.6, hb[4] + 0.25, 34, 48, 0.15) } : null;
  // eyes: the white decal groups (or anything decal-like above the mouth); mouth: the lowest decal near the centre
  const dec = groups.filter((g) => g.kind === "decal"), eyesG = dec.filter((g) => Math.abs(g.cx - hc[0]) > 0.04 && g.cy > hc[1] - 0.12);
  let eyeY = eyesG.length ? eyesG.reduce((s, g) => s + g.cy, 0) / eyesG.length : hc[1] - F.head.hh * 0.05, eyeX = eyesG.length ? eyesG.reduce((s, g) => s + Math.abs(g.cx - hc[0]), 0) / eyesG.length : F.head.hw * 0.38;
  const whites = eyesG.filter((g) => { const k = g.key; return (k >> 12) > 55 && ((k >> 6) & 63) > 55 && (k & 63) > 55; });
  if (whites.length) { eyeY = whites.reduce((s, g) => s + g.cy, 0) / whites.length; eyeX = whites.reduce((s, g) => s + Math.abs(g.cx - hc[0]), 0) / whites.length; }
  const mouthG = dec.filter((g) => Math.abs(g.cx - hc[0]) < 0.05 && g.cy < eyeY - 0.06).sort((a, b) => a.cy - b.cy)[0];
  F.head.eyeX = eyeX; F.head.eyeY = eyeY; F.head.mouthY = mouthG ? mouthG.cy : eyeY - F.head.hh * 0.6;
  const band = groups.filter((g) => g.kind === "band" && isFinite(g.ry0) && isFinite(g.ry1) && g.ry0 > eyeY + 0.025 && g.ry1 - g.ry0 > 0.02 && g.ry1 - g.ry0 < 0.14 && g.key !== skin); // a real headband: a narrow wrap above the eyes
  F.head.band = band.length ? { y0: band[0].ry0, y1: band[0].ry1 } : null;
  F.head.groups = groups.map((g) => ({ id: "r" + g.rec.idx + ":" + g.key, // by position, not uuid: a cached fit is shared by every model with the same body
    kind: g.kind, y0: g.y0, y1: g.y1, cx: g.cx, cy: g.cy, cz: g.cz, off: g.off }));
  // ---- torso frame: body without arms (torso, hips, legs, sheathed gear) and the arms at rest
  const tf = (name, f) => (P[name] || []).filter(f).map((r) => offsetSoup(r.tris, name === "torso" ? [0, 0, 0] : rest[name]));
  const nb = ["torso", "hips", "legL.hp", "legR.hp", "legL.kn", "legR.kn"].flatMap((n) => tf(n, () => true));
  const headT = tf("head", (r) => !r.outline);
  const armT = ["armL.sh", "armR.sh", "armL.el", "armR.el"].flatMap((n) => tf(n, () => true));
  const body = soup(nb), arms = soup(armT), headS = soup(headT), bb = bboxOf(soup([body, arms]));
  // the torso box without the neck (skin) or the collar: the shoulder line is its top
  const tb = bboxOf(trisWhere((P.torso || []).filter((r) => !r.gear && !r.outline && !(r.g3 && /^(neck|collar)$/.test(r.g3))), (r, k) => r.keys[k] !== skin));
  const neck = trisWhere((P.torso || []).filter((r) => !r.gear && !r.outline), (r, k) => r.keys[k] === skin || (r.g3 === "neck"));
  F.torso = { bb, tb, neck: neck.length ? bboxOf(neck) : null };
  const yTopHead = bboxOf(headS)[4] || bb[4];
  F.torso.noArms = cylEnv(body, 0, 0, bb[1], Math.max(bb[4], tb[4]) + 0.01, 72, 64, 0.3);
  F.torso.arms = cylEnv(soup([body, arms]), 0, 0, bb[1], Math.max(bb[4], tb[4]) + 0.01, 72, 64, 0.3);
  F.torso.headE = cylEnv(headS, 0, 0, rest.head[1] + hb[1] - 0.005, rest.head[1] + Math.min(hb[4], hb[1] + 0.3), 16, 48, 0);
  F.torso.top = tb[4]; F.torso.yHead = rest.head[1] + hb[1]; F.torso.yTopHead = yTopHead;
  // ---- arm and leg segments (their own frames): bbox + cylindrical envelope around the bone axis
  F.limb = {};
  for (const n of ["armL.sh", "armR.sh", "armL.el", "armR.el", "legL.hp", "legR.hp", "legL.kn", "legR.kn"]) {
    const t = soup((P[n] || []).map((r) => r.tris)); if (!t.length) continue; const b = bboxOf(t);
    F.limb[n] = { bb: b, rest: rest[n], cyl: n.startsWith("arm") ? cylEnv(t, 0, 0, b[1], b[4], 14, 24, 0) : null };
  }
  // shoulders: the joint and the arm's top
  F.sh = {}; for (const s of ["L", "R"]) { const L = F.limb["arm" + s + ".sh"]; if (!L) continue; F.sh[s] = { x: L.rest[0], y: L.rest[1], z: L.rest[2], top: L.rest[1] + L.bb[4], hw: (L.bb[3] - L.bb[0]) / 2, hd: (L.bb[5] - L.bb[2]) / 2, inner: Math.abs(L.rest[0]) - (L.bb[3] - L.bb[0]) / 2 }; }
  F.foot = Math.min(bb[1], ...["legL.kn", "legR.kn"].map((n) => F.limb[n] ? F.limb[n].rest[1] + F.limb[n].bb[1] : 0));
  if (FCACHE.size > 48) FCACHE.delete(FCACHE.keys().next().value);
  FCACHE.set(key, F);
  return { ...F, model, gather: Gt };
}
export const cacheClear = () => FCACHE.clear();

/* ================================================================ per-model geometry (not cached: deformed every frame) */
let BG = null, BA = null;
function geoClasses(T) { if (BG) return; const p = new T.BoxGeometry(1, 1, 1); BG = Object.getPrototypeOf(T.BoxGeometry.prototype).constructor; BA = p.getAttribute("position").constructor; p.dispose && p.dispose(); }
const linC = (x) => (x < 0.04045 ? x * 0.0773993808 : Math.pow(x * 0.9478672986 + 0.0521327014, 2.4));
// a GB -> { pos, col, glowPos, glowCol } (plain arrays, one entry per vertex)
function bake(b) {
  const out = { s: [[], []], g: [[], []] };
  for (const [c, L] of b.m) { const glow = typeof c === "string", h = glow ? hexN(c.slice(2)) : c, o = glow ? out.g : out.s;
    const R = linC(((h >> 16) & 255) / 255), G = linC(((h >> 8) & 255) / 255), Bv = linC((h & 255) / 255);
    for (let i = 0; i < L.length; i += 3) { o[0].push(L[i], L[i + 1], L[i + 2]); o[1].push(R, G, Bv); } }
  return { pos: new Float32Array(out.s[0]), col: new Float32Array(out.s[1]), gpos: new Float32Array(out.g[0]), gcol: new Float32Array(out.g[1]) };
}
function meshOf(T, pos, col, kind, name) {
  geoClasses(T); if (!pos.length) return null; const ctx = ctxOf(), g = new BG();
  g.setAttribute("position", new BA(pos, 3)); g.setAttribute("color", new BA(col, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
  const m = new T.Mesh(g, matOf(T, ctx, kind)); m.userData.cos = 1; m.userData.ux83 = 1; m.userData.bake = false; m.castShadow = kind !== "glow"; m.name = name || "";
  if (kind === "glow") m.userData.uxGlow = 1; m.frustumCulled = false; return m;
}
const MATS = new Map();
function matOf(T, ctx, kind) {
  let m = MATS.get(kind); if (m) return m;
  if (kind === "mask") { m = material(T, ctx, "solid").clone(); m.vertexColors = true; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; m.userData.ux75 = 1; }
  else m = material(T, ctx, kind);
  MATS.set(kind, m); return m;
}
function groupOf(T, parent, name) { const g = new T.Group(); g.name = "g3:ux83:" + name; g.userData.cos = 1; g.userData.ux83 = 1; if (parent) parent.add(g); return g; }
function stateOf(model) { const u = model.root.userData; if (!u.ux83s) u.ux83s = { list: [], t: 0 }; return u.ux83s; }
// per-frame updates (cloth): wraps model.animate once
function addTick(model, h) {
  const S = stateOf(model); S.list.push(h);
  if (!S.wrapped && typeof model.animate === "function") { S.wrapped = 1; wrapOuter(model, S); }
}
// The cloth must follow the FINAL pose: anim.js's post pass and block.js's guard layer wrap animate after us and
// keep themselves outermost, so we do the same (block.js's trick): our wrapper sits outside everything, hands the
// inner chain the animate slot while it runs (their own "am I outermost" checks stay true), then deforms the cloth.
// If someone wraps over us later, the next call re-wraps on the outside and the old wrapper only passes through.
function wrapOuter(model, S) {
  let f = model.animate;
  const W = function (dt, st) {
    if (S.outerW !== W || S.inOuter) return f.apply(this, arguments);                       // an older wrapper: pass through
    if (model.animate !== W) { wrapOuter(model, S); return model.animate.apply(this, arguments); }   // wrapped over: go outside again
    S.inOuter = 1; model.animate = f; let r;
    try { r = f.apply(this, arguments); }
    finally { S.inOuter = 0; if (model.animate !== f && model.animate !== W) f = model.animate;   // anim.js / block.js wrapped the inner slot: keep their chain inside us
      model.animate = W; }
    try { tickModel(model, dt, st); } catch (e) { err(e); }
    return r; };
  W.__a2post = 1; W.__slBlkW = 1; W.__ux83 = 1; S.outerW = W; model.animate = W; stats.wraps = (stats.wraps || 0) + 1;
}
export function tickModel(model, dt, st) {
  const S = model.root.userData.ux83s; if (!S || !S.list.length) return; dt = Math.min(0.1, dt || 0.016); S.t += dt;
  let upd = false; for (let i = S.list.length - 1; i >= 0; i--) { const h = S.list[i]; if (h.dead || (h.root && !h.root.parent)) { if (!h.dead && h.remove) try { h.remove(); } catch (e) { err(e); } S.list.splice(i, 1); continue; }   // taken off: the lower sleeves go too
    if (!upd) { model.root.updateMatrixWorld(true); upd = true; } h.tick(dt, st, S.t); }
}

/* ================================================================ cloaks and coats */
const elOf = (m) => m.matrixWorld.elements;
// exit distance of point q along direction d from the box b (expanded by m); 0 when q is outside
function boxExit(b, m, q, d) {
  if (q[0] < b[0] - m || q[0] > b[3] + m || q[1] < b[1] - m || q[1] > b[4] + m || q[2] < b[2] - m || q[2] > b[5] + m) return 0;
  let t = Infinity; for (let k = 0; k < 3; k++) { if (d[k] > 1e-6) t = Math.min(t, (b[k + 3] + m - q[k]) / d[k]); else if (d[k] < -1e-6) t = Math.min(t, (b[k] - m - q[k]) / d[k]); }
  return isFinite(t) ? t : 0;
}
// the section of the body at angle a as an offset profile Roff(y) on a y grid
function profile(E, a, y0, y1, off, cut, dy = 0.004) {
  const n = Math.max(2, Math.ceil((y1 - y0) / dy) + 1), R = new Float32Array(n), raw = new Float32Array(n);
  for (let i = 0; i < n; i++) { const y = y0 + i * dy; raw[i] = y > cut ? 0 : cylAt(E, a, y); }
  const k = Math.ceil(off / dy);
  for (let i = 0; i < n; i++) { let m = 0; for (let j = -k; j <= k; j++) { const ii = i + j; if (ii < 0 || ii >= n || raw[ii] <= 0) continue; const ddy = j * dy; if (Math.abs(ddy) > off) continue; m = Math.max(m, raw[ii] + Math.sqrt(off * off - ddy * ddy)); } R[i] = m; }
  return { R, y0, dy, n, at: (y) => { const f = (y - y0) / dy; if (f < 0 || f > n - 1) return 0; const i = Math.floor(f), j = Math.min(n - 1, i + 1); return lerp(R[i], R[j], f - i); } };
}
// the yoke's section at angle a: points [r, y] from the neck hole down to ySplit (traced from O by rays)
function yokeSection(Pf, yO, ySplit, neckR, nv) {
  const pts = [];
  for (let s = 0; s <= 40; s++) { const ph = (86 - s * 4.2) * PI / 180, c = Math.cos(ph), sn = Math.sin(ph); let t = 0.9, hit = -1;
    for (; t > 0; t -= 0.0025) { const r = t * c, y = yO + t * sn; if (r <= Pf.at(y)) { hit = t; break; } }
    if (hit < 0) continue; const p = [hit * c, yO + hit * sn]; pts.push(p); if (p[1] < ySplit) break; }
  // from the neck hole: drop the points inside the neck, clip at ySplit
  let i0 = 0; while (i0 < pts.length - 1 && pts[i0][0] < neckR) i0++;
  let P = pts.slice(i0); if (i0 > 0) { const a = pts[i0 - 1], b = pts[i0], k = clamp((neckR - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1); P.unshift([lerp(a[0], b[0], k), lerp(a[1], b[1], k)]); }
  const L = P.length; if (L >= 2 && P[L - 1][1] < ySplit) { const a = P[L - 2], b = P[L - 1], k = clamp((a[1] - ySplit) / Math.max(1e-6, a[1] - b[1]), 0, 1); P[L - 1] = [lerp(a[0], b[0], k), ySplit]; }
  if (P.length < 2) P = [[neckR, ySplit + 0.1], [neckR + 0.05, ySplit]];
  // resample by arc length into nv + 1 points
  const acc = [0]; for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const tot = acc[acc.length - 1] || 1, out = [];
  for (let k = 0; k <= nv; k++) { const s = (k / nv) * tot; let i = 1; while (i < acc.length - 1 && acc[i] < s) i++; const f = clamp((s - acc[i - 1]) / Math.max(1e-9, acc[i] - acc[i - 1]), 0, 1); out.push([lerp(P[i - 1][0], P[i][0], f), lerp(P[i - 1][1], P[i][1], f)]); }
  return out;
}
const YOKE_OUT = 0.007;
export const CLOAK_OPT = { off: 0.016, offSkirt: 0.022, margin: 0.02 };
// rest shape of a cloak for one measured body: { yoke, skirt, sleeves, info } (arrays in torso / pivot / arm frames)
// up99c: a vest's neck line stays under a square (blocky) head with room for the idle nod; the runtime yoke starts from these rest points
function vestChin(F, pos) { const hb = F.head.bb, r = F.rest.head, y0 = r[1] + hb[1] - 0.016, y1 = r[1] + hb[1] + 0.05; let n = 0;
  for (let i = 0; i < pos.length; i += 3) { const x = pos[i] - r[0], y = pos[i + 1], z = pos[i + 2] - r[2]; if (y > y0 && y < y1 && x > hb[0] - 0.004 && x < hb[3] + 0.004 && z > hb[2] - 0.004 && z < hb[5] + 0.004) { pos[i + 1] = y0; n++; } } return n; }
// up99c: a vest's hem, L.vest below the waist line, raised while the body below the waist flares out (a skirted
// outfit, wide hips): the hem never turns into a brim
function vestHem(F, L, ySplit) { const E = F.torso.noArms, m = (y) => { let s = 0; for (let k = 0; k < 16; k++) s += cylAt(E, (k / 16) * TAU, y); return s / 16; }, w = F.torso.tb[1] + 0.03, r0 = m(w);
  const want = F.torso.tb[1] - L.vest; let rmin = Infinity, y = ySplit - 0.12; void w; void r0;
  for (; y > want; y -= 0.005) { const r = m(y); if (r < rmin) rmin = r; else if (r > rmin * 1.06 + 0.006) { y += 0.012; break; } }
  return Math.max(F.foot + 0.14, Math.min(ySplit - 0.1, y)); }
export function planCloak(F, L, lo) {
  const sleeved = !!L.sleeves || L.vest != null, robe = !!L.robe, nu = lo ? 18 : 30, nvY = lo ? 4 : 8, nvS = lo ? 7 : 13, off = CLOAK_OPT.off;
  const A = robe ? PI * 1.035 : PI * (L.open != null ? L.open : 0.8), E = sleeved ? F.torso.noArms : F.torso.arms;
  const top = F.torso.top, shTop = Math.max(F.sh.L ? F.sh.L.top : top, F.sh.R ? F.sh.R.top : top), yHead = F.torso.yHead;
  const ySplit = Math.min(top, shTop) - 0.13, yO = ySplit + 0.02, nk = F.torso.neck, nx = nk ? Math.max(0.05, (nk[3] - nk[0]) / 2) : 0.08, nz = nk ? Math.max(0.05, (nk[5] - nk[2]) / 2) : 0.075;
  const bodyH = Math.max(1.0, top - F.foot), hemY = L.vest != null ? vestHem(F, L, ySplit) : Math.max(F.foot + 0.14, ySplit - 0.98 * (L.len || 1) * (bodyH / 1.6) * 1.02), flare = L.flare != null ? L.flare : (robe ? 0.1 : 0.14);
  const cols = []; let rMean = 0;
  for (let j = 0; j <= nu; j++) { const u = j / nu, a = (u - 0.5) * 2 * A, aa = a;
    const neckR = 1 / Math.sqrt((Math.sin(aa) / (nx + 0.016)) ** 2 + (Math.cos(aa) / (nz + 0.016)) ** 2) + 0.004;
    const Pf = profile(E, aa, ySplit - 0.08, yHead + 0.08, off, yHead - 0.008);
    const sec = yokeSection(Pf, yO, ySplit, neckR, nvY).map(([r, y]) => { // slide under the head, never into it
      const he = cylAt(F.torso.headE, aa, Math.min(F.torso.headE.y1, yHead + 0.01)); if (y > yHead - 0.006 && r < he + 0.012) y = yHead - 0.006; return [r, y]; });
    // skirt: hangs from the yoke, never closer than the body, pulled in at most 35% of the drop, flaring to the hem
    const sk = []; let rp = 0; const y0s = ySplit + 0.03;
    for (let i = 0; i <= nvS; i++) { const v = i / nvS, y = lerp(y0s, hemY, v), oS = lerp(0.008, CLOAK_OPT.offSkirt, smooth(0, 0.15, v));
      const body = Math.max(cylMax(E, aa, y - 0.03, y + 0.03), cylMax(F.torso.noArms, aa, y - 0.04, y + 0.04)) + oS; let r = i ? Math.max(body, rp - 0.35 * (lerp(y0s, hemY, (i - 1) / nvS) - y)) : body;
      if (i === 0) r = Math.max(body, Pf.at(y) - 0.006 || body); rp = r;
      const fl = flare * (v * v * 0.9 + v * 0.3) * (robe ? 1 : 1 - 0.35 * smooth(PI * 0.55, PI * 0.8, Math.abs(aa)));
      sk.push([r + fl, y]); }
    // robe front: the left panel laps over the right one
    const lap = robe && aa > PI ? 0.007 : robe && aa < -PI ? -0.003 : 0;
    cols.push({ a: aa, u, sec: sec.map(([r, y]) => [r + Math.max(0, lap) * 0.6, y]), sk: sk.map(([r, y]) => [r + lap, y]) }); rMean += sec[sec.length - 1][0];
  }
  rMean /= cols.length;
  const sleeves = []; if (L.sleeves) for (const s of ["L", "R"]) { const U = F.limb["arm" + s + ".sh"], D = F.limb["arm" + s + ".el"]; if (!U || !D) continue; sleeves.push({ s, U, D }); }
  return { cols, nu, nvY, nvS, A, ySplit, hemY, top, shTop, yHead, rMean, sleeves, robe, sleeved, lo, flare, vest: L.vest != null && !L.sleeves, waist: L.vest != null };
}
// build the cloak meshes for one character from a plan
function cloakMeshes(T, F, L, plan) {
  const off = CLOAK_OPT.off;
  const { cols, nu, nvY, nvS, lo } = plan, c1 = hexN(L.c1), c2 = hexN(L.c2), c3 = hexN(L.c3 != null ? L.c3 : mix(L.c2, 0xffffff, 0.35)), trim = L.trimCol != null ? hexN(L.trimCol) : c2;
  const glowT = L.glowTrim != null ? "g:" + hexN(L.glowTrim).toString(16).padStart(6, "0") : null, P3 = (a, r, y) => [Math.sin(a) * r, y, -Math.cos(a) * r];
  const pat = (u, v, a) => M.patCol ? M.patCol(L, a * plan.rMean, v, u) : c1;
  const inP = (p, k = 0.003) => { const r = Math.hypot(p[0], p[2]) || 1, f = Math.max(0, r - k) / r; return [p[0] * f, p[1], p[2] * f]; };
  const lq = (g, col, A, B, C, D) => g.q(col, inP(A), inP(B), inP(C), inP(D));
  // ---- yoke (torso frame): sections joined across the columns, a lining underneath
  const by = new GB(), yokeG = cols.map((c) => c.sec.map(([r, y], i) => P3(c.a, r + YOKE_OUT * (i / Math.max(1, c.sec.length - 1)) ** 0.5, y))); // the yoke sits just over the skirt top
  for (let i = 0; i < nvY; i++) for (let j = 0; j < nu; j++) { const u = (j + 0.5) / nu, edge = (u < 0.03 || u > 0.97) && L.trim !== false;
    const col = edge ? trim : shade(c1, 0.98 - (i / nvY) * 0.05);
    by.q(col, yokeG[j][i], yokeG[j][i + 1], yokeG[j + 1][i + 1], yokeG[j + 1][i]); }
  const lin = (p, a, k) => [p[0] - Math.sin(a) * k, p[1] - 0.002, p[2] + Math.cos(a) * k];
  for (let i = 0; i < nvY; i++) for (let j = 0; j < nu; j++) { const k = 0.004, A0 = cols[j].a, A1 = cols[j + 1].a;
    by.q(shade(c1, 0.55), lin(yokeG[j][i], A0, k), lin(yokeG[j + 1][i], A1, k), lin(yokeG[j + 1][i + 1], A1, k), lin(yokeG[j][i + 1], A0, k)); }
  // collars and the extra layer
  const neckRing = cols.map((c) => c.sec[0]), collar = L.collar || "none", yN = Math.max(...neckRing.map((p) => p[1]));
  const headAt = (a, y) => cylAt(F.torso.headE, a, clamp(y, F.torso.headE.y0, F.torso.headE.y1));
  if (collar === "high" || collar === "wide") { const h = L.collarH0 != null ? L.collarH0 : collar === "wide" ? 0.075 : 0.13, rows = lo ? 3 : 5, G = [];
    for (let k = 0; k <= rows; k++) { const v = k / rows, R = []; for (const c of cols) { const y = Math.min(c.sec[0][1] - 0.004 + v * h, L.collarH0 != null ? (c.sec[0][0] + 0.016 < headAt(c.a, plan.yHead + 0.01) ? plan.yHead - 0.006 : Math.max(c.sec[0][1] + 0.03, plan.yHead + 0.012)) : 1e9), base = Math.max(c.sec[0][0] + 0.004, y > plan.yHead - 0.01 ? headAt(c.a, y) + 0.014 : 0);
      R.push(P3(c.a * (collar === "high" ? 0.86 : 0.9), base + v * (collar === "wide" ? 0.05 : 0.012), y)); } G.push(R); }
    for (let k = 0; k < rows; k++) for (let j = 0; j < nu; j++) { const col = k >= rows - 1 ? (L.c3 != null ? c3 : c2) : (collar === "high" ? c1 : c2); by.q(col, G[k][j], G[k + 1][j], G[k + 1][j + 1], G[k][j + 1]); lq(by, shade(c1, 0.5), G[k][j], G[k][j + 1], G[k + 1][j + 1], G[k + 1][j]); } }
  if (collar === "hood") { const rows = lo ? 4 : 6, G = [];
    for (let k = 0; k <= rows; k++) { const v = k / rows, R = []; for (const c of cols) { const t = c.a / (PI * 0.62); if (Math.abs(t) > 1) { R.push(null); continue; }
      const sec = c.sec, idx = Math.min(sec.length - 1, Math.round(v * (sec.length - 1) * 0.9)), [r, y] = sec[idx], bul = Math.sin(v * PI) * 0.05 * Math.cos(t * PI / 2) + 0.012;
      R.push(P3(c.a, r + bul, y + 0.03 * (1 - v) * Math.cos(t * PI / 2))); } G.push(R); }
    for (let k = 0; k < rows; k++) for (let j = 0; j < nu; j++) { const a = G[k][j], b = G[k][j + 1], c = G[k + 1][j + 1], d = G[k + 1][j]; if (!a || !b || !c || !d) continue;
      by.q(k === rows - 1 ? c2 : shade(c1, 0.86), a, d, c, b); lq(by, shade(c1, 0.5), a, b, c, d); } }
  if (collar === "fur") { const n = lo ? 9 : 15; for (let i = 0; i < n; i++) { const j = Math.round((i / (n - 1)) * nu * 0.92 + nu * 0.04), c = cols[j], [r, y] = c.sec[0]; ell(by, i % 2 ? c3 : shade(c3, 0.85), P3(c.a, r + 0.035, y + 0.02), [0.055, 0.045, 0.05], 6, 4); } }
  if (L.layer) { const rows = lo ? 3 : 5, G = []; // a capelet over the shoulders: the yoke section pushed out, a little longer
    for (let k = 0; k <= rows; k++) { const v = k / rows, R = []; for (const c of cols) { const sec = c.sec, f = v * (sec.length - 1), i = Math.min(sec.length - 2, Math.floor(f)), [r0, y0] = sec[i], [r1, y1] = sec[i + 1], kk = f - i;
      let r = lerp(r0, r1, kk) + 0.02 + v * 0.02, y = lerp(y0, y1, kk) + 0.004; if (k === rows) { r += 0.02; y -= 0.08; } if (y > plan.yHead - 0.004 && r < headAt(c.a, y) + 0.01) y = plan.yHead - 0.004; R.push(P3(c.a * 0.985, r, y)); } G.push(R); }
    for (let k = 0; k < rows; k++) for (let j = 0; j < nu; j++) { const col = k >= rows - 1 ? c2 : shade(c1, 0.92); by.q(col, G[k][j], G[k + 1][j], G[k + 1][j + 1], G[k][j + 1]); lq(by, shade(c1, 0.5), G[k][j], G[k][j + 1], G[k + 1][j + 1], G[k + 1][j]); } }
  if (L.clasp != null) { const cl = hexN(L.clasp), jL = Math.round(nu * 0.08), jR = Math.round(nu * 0.92); const pL = P3(cols[jL].a, cols[jL].sec[1][0] + 0.01, cols[jL].sec[1][1]), pR = P3(cols[jR].a, cols[jR].sec[1][0] + 0.01, cols[jR].sec[1][1]);
    ell(by, cl, pL, [0.022, 0.022, 0.014], 6, 4); ell(by, cl, pR, [0.022, 0.022, 0.014], 6, 4); tube(by, cl, [pL, [(pL[0] + pR[0]) / 2, Math.min(pL[1], pR[1]) - 0.03, Math.max(pL[2], pR[2]) + 0.03], pR], 0.007, 4); }
  if (L.collarRing != null) tube(by, hexN(L.collarRing), cols.map((c) => P3(c.a, c.sec[0][0] + 0.012, c.sec[0][1] + 0.012)), 0.024, 5, false, false);
  if (collar === "lapel") for (const j0 of [0, nu]) { const c = cols[j0], s = j0 ? -1 : 1, G = []; for (let k = 0; k <= 6; k++) { const v = k / 6, i = Math.min(c.sec.length - 1, Math.round(v * (c.sec.length - 1))), [r, y] = c.sec[i]; G.push([P3(c.a + s * 0.02, r + 0.006, y), P3(c.a + s * 0.2, r + 0.006, y)]); }
    const sk = c.sk; for (let k = 0; k <= 4; k++) { const [r, y] = sk[Math.round((k / 4) * sk.length * 0.45)]; G.push([P3(c.a + s * 0.02, r + 0.006, y), P3(c.a + s * 0.16, r + 0.006, y)]); }
    for (let k = 0; k < G.length - 1; k++) { by.q(c2, G[k][0], G[k][1], G[k + 1][1], G[k + 1][0]); lq(by, shade(c2, 0.7), G[k][0], G[k + 1][0], G[k + 1][1], G[k][1]); } }
  // ---- skirt (pivot frame: the pivot sits at the yoke's lower edge, centre of the torso)
  const pivY = plan.ySplit + 0.03, bs = new GB(), skG = cols.map((c, j) => c.sk.map(([r, y], i) => { const v = i / nvS, fold = 1 + 0.03 * (0.5 + 0.5 * Math.sin(c.u * PI * 2 * (L.folds || 9))) * (0.3 + v);
    const hem = i === nvS ? 0.012 * Math.sin(c.u * PI * 2 * (L.folds || 9) * 0.5) : 0; return P3(c.a, r * fold, y - pivY + hem); }));
  const skL = []; // lining (an inner copy), deformed with the same pushes
  for (let i = 0; i < nvS; i++) for (let j = 0; j < nu; j++) { const u = (j + 0.5) / nu, v = (i + 0.5) / nvS, a = (cols[j].a + cols[j + 1].a) / 2;
    bs.t(pat((j + 0.67) / nu, (i + 0.33) / nvS, a), skG[j][i], skG[j + 1][i], skG[j + 1][i + 1]); bs.t(pat((j + 0.33) / nu, (i + 0.67) / nvS, a), skG[j][i], skG[j + 1][i + 1], skG[j][i + 1]); void u; void v; }
  const bsL = new GB(); // the lining, baked on its own so it can be told apart after baking (bake groups by colour)
  for (let i = 0; i < nvS; i++) for (let j = 0; j < nu; j++) bsL.q(shade(c1, 0.5), skG[j][i], skG[j][i + 1], skG[j + 1][i + 1], skG[j + 1][i]);
  if (glowT) { const H = skG.map((col) => col[nvS]); tube(bs, glowT, H, 0.011, 4, false, false); for (const j0 of plan.robe ? [] : [0, nu]) tube(bs, glowT, skG[j0], 0.009, 4, false, false); }
  // ---- sleeves (arm frames): an upper sleeve with a shoulder cap and a lower sleeve that flares to the cuff
  const sl = []; for (const S of plan.sleeves) {
    const U = S.U, D = S.D, nA = lo ? 10 : 16, elY = F.limb["arm" + S.s + ".el"].rest[1] - F.limb["arm" + S.s + ".sh"].rest[1];
    // a ring around one or more arm envelopes ({ E, dy }: dy maps this frame's y into that envelope's frame); the
    // radius covers the envelope across the whole facet (the chord between two samples must not cut a box corner)
    const cf = 1 / Math.cos(PI / nA), env = (Es, a, y) => { let r = 0; for (const { E, dy, own } of Es) { const yy = y + dy; if (!own && (yy < E.y0 - 0.02 || yy > E.y1 + 0.02)) continue; const yc = clamp(yy, E.y0, E.y1);   // its own envelope always counts (clamped); another arm part only where it reaches
        r = Math.max(r, cylAt(E, a, yc), cylAt(E, a - PI / nA, yc), cylAt(E, a + PI / nA, yc)); } return r; };
    const ring2 = (E, y, add, more) => { const Es = [{ E, dy: 0, own: 1 }].concat(more || []), R = []; for (let k = 0; k < nA; k++) { const a = (k / nA) * TAU; R.push(P3(a, env(Es, a, y) * cf + add, y)); } return R; };
    const inner = (R, d) => R.map((p) => { const l = Math.hypot(p[0], p[2]) || 1, k = Math.max(0.9, (l - d) / l); return [p[0] * k, p[1], p[2] * k]; });
    const bu = new GB(), up = [], y0 = U.bb[4] + off, y1 = elY - 0.035, rowsU = lo ? 4 : 7;
    for (let k = 0; k <= rowsU; k++) { const y = lerp(U.bb[4] - 0.004, y1, k / rowsU); up.push(ring2(U.cyl, y, off + 0.006 + 0.008 * (k / rowsU))); }
    up.unshift(up[0].map((p) => [p[0] * 0.92, y0, p[2] * 0.92])); // the cap over the arm top
    loft(bu, (i, j) => i < 1 ? shade(c1, 0.96) : shade(c1, j % 2 ? 1 : 0.93), up, true, false); loft(bu, shade(c1, 0.5), up.map((R) => inner(R, 0.003)).reverse(), false, false);
    const bl = new GB(), dn = [], short = (L.len || 1) < 0.8, yc = short ? lerp(D.bb[4], D.bb[1], 0.45) : D.bb[1] + 0.07, rowsD = lo ? 4 : 7, wide = L.robe && L.vest == null ? 0.06 : 0.025;
    for (let k = 0; k <= rowsD; k++) { const v = k / rowsD, y = lerp(D.bb[4] + 0.03, yc, v); dn.push(ring2(D.cyl, y, off + 0.012 + wide * v * v, [{ E: U.cyl, dy: elY }])); }   // near the elbow it must clear the upper arm too
    loft(bl, (i, j) => i >= rowsD - 1 ? c2 : shade(c1, j % 2 ? 1 : 0.93), dn, false, false); loft(bl, shade(c1, 0.5), dn.map((R) => inner(R, 0.003)).reverse(), false, false);
    if (glowT) tube(bl, glowT, dn[rowsD].concat([dn[rowsD][0]]), 0.009, 4, false, false);
    sl.push({ s: S.s, up: bake(bu), dn: bake(bl) }); }
  if (L.x99 && M.XTRA && M.XTRA.fit) { try { M.XTRA.fit({ by, bs, L, plan, cols, nu, nvY, nvS, yokeG, skG, P3, lo, pivY }); } catch (x) { err(x); } }
  const sF = bake(bs), sL = bake(bsL), cat = (a, b2) => { const o = new Float32Array(a.length + b2.length); o.set(a); o.set(b2, a.length); return o; };
  const skirt = { pos: cat(sF.pos, sL.pos), col: cat(sF.col, sL.col), gpos: sF.gpos, gcol: sF.gcol };
  return { yoke: bake(by), skirt, nFront: sF.pos.length / 3, pivY, sleeves: sl };
}
const PLANS = new Map();
function lookKey(L) { return JSON.stringify([typeof L.x99 === "string" && L.x99.startsWith("c:") ? JSON.stringify(L) : 0, L.vest, L.x99, L.strap, L.c1, L.c2, L.c3, L.pat, L.len, L.collar, L.robe, L.layer, L.trimCol, L.glowTrim, L.collarRing, L.trim, L.sleeves, L.clasp, L.flare, L.folds, L.open]); }
// put a fitted cloak on a model: returns { root, objs, remove() }
export function fitCloak(model, look, opt = {}) {
  const ctx = ctxOf(), T = ctx && ctx.T3, P = model.parts || {}; if (!T || !P.torso) return null;
  const L = typeof look === "string" ? (M.CLOAKS[look] || M.COATS[look]) : look; if (!L) return null;
  const F = measure(model, opt.app || {}); if (!F.sh.L || !F.sh.R) return null; const lo = lowFx() ? 1 : 0;
  const pk = F.key + "|" + lookKey(L) + lo; let built = PLANS.get(pk);
  if (!built) { const plan = planCloak(F, L, lo); built = { plan, mesh: cloakMeshes(T, F, L, plan) }; if (L.vest != null && (opt.app || {}).style === "blocky") vestChin(F, built.mesh.yoke.pos); if (PLANS.size > 40) PLANS.delete(PLANS.keys().next().value); PLANS.set(pk, built); }
  // a named coat (sageCoat / formCoat: the name the game and up75 look for) is a plain group with the g3:ux83 group inside
  let top = null; if (opt.name) { top = new T.Group(); top.name = opt.name; top.userData.cos = 1; top.userData.ux83 = 1; P.torso.add(top); }
  const { plan, mesh } = built, root = groupOf(T, top || P.torso, "uxCloak"); top = top || root; const objs = [top];
  const yk = meshOf(T, mesh.yoke.pos.slice(), mesh.yoke.col, "cloth", "uxYoke"); if (yk) root.add(yk);
  const piv = groupOf(T, root, "uxSkirt"); piv.name = "uxSkirt"; piv.position.set(0, mesh.pivY, 0);   // the up75 name (its tests and hooks look it up); the g3:ux83 root above keeps it through applyBody
  { const u = model.root.userData; (u.uxSway || (u.uxSway = [])).push({ piv: { rotation: { x: 0, z: 0 } }, owner: root, ux83: 1, base: 0, amp: 0, f: 3, w: 0, side: 0, ph: 0 }); }   // marks the cloak as swaying; ux83 drives the real pivot
  const sk = meshOf(T, mesh.skirt.pos.slice(), mesh.skirt.col, "cloth", "uxSkirtMesh"); if (sk) piv.add(sk);
  let skG = null; if (mesh.skirt.gpos.length) { const g = meshOf(T, mesh.skirt.gpos.slice(), mesh.skirt.gcol, "glow"); if (g) { piv.add(g); skG = g; } }
  const ret = [top]; // what the game gets for a coat: the root and the upper sleeves (it removes each one when the form ends)
  const follow = []; const lowS = []; // lower sleeves: the top rows are pushed out of the upper arm when the elbow bends (block, attack)
  for (const s of mesh.sleeves) { const arm = P["arm" + s.s]; if (!arm) continue;
    const gu = groupOf(T, arm.sh, "uxSleeve"), mu = meshOf(T, s.up.pos, s.up.col, "cloth"); mu && gu.add(mu); objs.push(gu); ret.push(gu);
    // the lower sleeve hangs inside the upper one and copies the elbow joint each frame, so taking the upper sleeve
    // off (the game removes what coatHook returns) takes the whole sleeve with it at once
    const nest = arm.el && arm.el.parent === arm.sh, gd = groupOf(T, nest ? gu : arm.el, "uxSleeve"); if (nest) { follow.push({ g: gd, b: arm.el }); gd.position.copy(arm.el.position); gd.quaternion.copy(arm.el.quaternion); gd.scale.copy(arm.el.scale); }
    const  md = meshOf(T, s.dn.pos.slice(), s.dn.col, "cloth"); md && gd.add(md);
    if (md && F.limb["arm" + s.s + ".sh"]) { const R = s.dn.pos, yTop = F.limb["arm" + s.s + ".el"].bb[4], ids = []; for (let i = 0; i < R.length / 3; i++) if (R[i * 3 + 1] > yTop - 0.14) ids.push(i);
      lowS.push({ md, R, ids: Int32Array.from(ids), sh: arm.sh, bb: F.limb["arm" + s.s + ".sh"].bb }); } if (s.dn.gpos.length) { const g = meshOf(T, s.dn.gpos, s.dn.gcol, "glow"); g && gd.add(g); } objs.push(gd); }
  // ---- runtime: yoke vertices over the arms follow the arms (blended), the skirt sways and is pushed out of the body
  const yRest = mesh.yoke.pos, sRest = mesh.skirt.pos, nY = yRest.length / 3, nS = sRest.length / 3, wY = new Float32Array(nY * 2), dirS = new Float32Array(nS * 2), inset = new Float32Array(nS);
  const tbx = F.torso.tb, hx = (tbx[3] - tbx[0]) / 2;
  for (let i = 0; i < nY; i++) { const x = yRest[i * 3], y = yRest[i * 3 + 1];
    for (const [k, S] of [[0, F.sh.L], [1, F.sh.R]]) { if (Math.sign(x) !== Math.sign(S.x)) continue; const d = Math.abs(x) - hx; wY[i * 2 + k] = smooth(-0.03, 0.05, d) * smooth(S.y - 0.25, S.y - 0.05, y) * (plan.sleeved ? 0.85 : 1); } }
  for (let i = 0; i < nS; i++) { const x = sRest[i * 3], z = sRest[i * 3 + 2], l = Math.hypot(x, z) || 1; dirS[i * 2] = x / l; dirS[i * 2 + 1] = z / l; }
  // the lining copy is baked on the outer surface: pushes are computed there, then it is drawn 5 mm inside
  for (let i = mesh.nFront; i < nS; i++) inset[i] = 0.005;
  const sCur = sk ? sk.geometry.attributes.position : null, yCur = yk ? yk.geometry.attributes.position : null;
  // the glow trim on the skirt rides on its nearest skirt vertex (it used to stay rigid and cut into the legs on the swing)
  let gMap = null, gOff = null, gCur = null;
  if (skG && sCur) { const G = mesh.skirt.gpos, nG = G.length / 3, nF = mesh.nFront || nS; gMap = new Int32Array(nG); gOff = new Float32Array(nG * 3); gCur = skG.geometry.attributes.position;
    for (let g = 0; g < nG; g++) { let best = 1e9, bi = 0; const gx = G[g * 3], gy = G[g * 3 + 1], gz = G[g * 3 + 2];
      for (let i = 0; i < nF; i++) { const dx = sRest[i * 3] - gx, dy = sRest[i * 3 + 1] - gy, dz = sRest[i * 3 + 2] - gz, d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; bi = i; } }
      gMap[g] = bi; gOff[g * 3] = gx - sRest[bi * 3]; gOff[g * 3 + 1] = gy - sRest[bi * 3 + 1]; gOff[g * 3 + 2] = gz - sRest[bi * 3 + 2]; } }
  const lim = []; for (const n of ["legL.hp", "legR.hp", "legL.kn", "legR.kn"].concat(plan.waist ? [] : ["hips"])) { const B = bonesOf(model)[n]; if (!B) continue; const g = F.gather.parts[n] || []; const t = soup(g.filter((r) => !r.outline).map((r) => r.tris)); if (!t.length) continue; lim.push({ B, bb: bboxOf(t), inward: false, leg: n !== "hips" }); }
  for (const n of ["armL.sh", "armR.sh", "armL.el", "armR.el"]) { const B = bonesOf(model)[n], Lm = F.limb[n]; if (B && Lm) lim.push({ B, bb: Lm.bb, inward: plan.sleeved, arm: 1 }); }
  const torsoB = P.torso, armL = P.armL && P.armL.sh, armR = P.armR && P.armR.sh, restL = F.sh.L, restR = F.sh.R;
  const sway = { x: 0.04, z: 0 }; let ph = Math.random() * 6;
  const h = { root: top, inner: root, objs, ret, plan, F, piv, yoke: yk, skirt: sk, L, model, pushes: 0, lim,
    remove() { this.dead = true; for (const o of objs) o.parent && o.parent.remove(o); for (const m of [yk, sk]) m && m.geometry && m.geometry.dispose && m.geometry.dispose(); },
    tick(dt, st, t) {
      const sp = Math.min(1, ((st && st.speed) || 0) / 8), air = st && st.grounded === false ? 1 : 0;
      const want = 0.035 + sp * 0.42 + air * 0.25 + Math.sin(t * 3 + ph) * 0.025 * (1 + sp); sway.x += (want - sway.x) * Math.min(1, dt * 8); sway.z = Math.sin(t * 2.1 + ph) * 0.025 * (0.5 + sp);
      piv.rotation.x = sway.x; piv.rotation.z = sway.z; piv.updateMatrixWorld(true);
      for (const f of follow) { f.g.position.copy(f.b.position); f.g.quaternion.copy(f.b.quaternion); f.g.scale.copy(f.b.scale); f.g.updateMatrixWorld(true); }
      // yoke: blend towards each arm's motion (relative to the torso)
      if (yCur && (armL || armR)) { const Ti = mInv(elOf(torsoB).slice()), arr = yCur.array; yk.updateMatrixWorld(true); const Ym = elOf(yk).slice(), YX = [];
        for (const l of lim) if (l.arm) { const Bi = mInv(elOf(l.B).slice()); YX.push({ l, Mx: mMul(Bi, Ym) }); }
        const AL = armL ? mMul(Ti, elOf(armL).slice()) : null, AR = armR ? mMul(Ti, elOf(armR).slice()) : null;
        for (let i = 0; i < nY; i++) { const x = yRest[i * 3], y = yRest[i * 3 + 1], z = yRest[i * 3 + 2]; let ox = x, oy = y, oz = z;
          for (const [k, Am, R] of [[0, AL, restL], [1, AR, restR]]) { const w = wY[i * 2 + k]; if (!w || !Am) continue; const p = mAp(Am, x - R.x, y - R.y, z - R.z); ox += (p[0] - x) * w; oy += (p[1] - y) * w; oz += (p[2] - z) * w; }
          if (YX.length && !plan.vest) { const l0 = Math.hypot(ox, oz) || 1, ddx = ox / l0, ddz = oz / l0;
            for (const { l, Mx } of YX) { const q = mAp(Mx, ox, oy, oz); if (q[0] < l.bb[0] - 0.01 || q[0] > l.bb[3] + 0.01 || q[1] < l.bb[1] - 0.01 || q[1] > l.bb[4] + 0.01 || q[2] < l.bb[2] - 0.01 || q[2] > l.bb[5] + 0.01) continue;
              const d = mDir(Mx, ddx, 0, ddz), dl = Math.hypot(d[0], d[1], d[2]) || 1, te = boxExit(l.bb, 0.008, q, [d[0] / dl, d[1] / dl, d[2] / dl]); if (te > 0) { ox += ddx * te / dl; oz += ddz * te / dl; } } }
          arr[i * 3] = ox; arr[i * 3 + 1] = oy; arr[i * 3 + 2] = oz; }
        yCur.needsUpdate = true; }
      for (const ls of lowS) { const A = ls.md.geometry.attributes.position, arr = A.array, R = ls.R; ls.md.updateMatrixWorld(true);
        const Mx = mMul(mInv(elOf(ls.sh).slice()), elOf(ls.md).slice()), bb = ls.bb; let ch = false;
        for (const i of ls.ids) { let x = R[i * 3], y = R[i * 3 + 1], z = R[i * 3 + 2]; const q = mAp(Mx, x, y, z);
          if (!(q[0] < bb[0] - 0.012 || q[0] > bb[3] + 0.012 || q[1] < bb[1] - 0.012 || q[1] > bb[4] + 0.012 || q[2] < bb[2] - 0.012 || q[2] > bb[5] + 0.012)) {
            const l0 = Math.hypot(x, z) || 1, d = mDir(Mx, x / l0, 0, z / l0), dl = Math.hypot(d[0], d[1], d[2]) || 1, te = boxExit(bb, 0.012, q, [d[0] / dl, d[1] / dl, d[2] / dl]) / dl;
            if (te > 0 && te < 0.2) { x += x / l0 * te; z += z / l0 * te; } }
          if (arr[i * 3] !== x || arr[i * 3 + 2] !== z) { arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z; ch = true; } }
        if (ch) A.needsUpdate = true; }
      // skirt: push out of (or, for sleeved coats, in under) the limbs
      if (sCur && sk) { sk.updateMatrixWorld(true); const Sm = elOf(sk).slice(), arr = sCur.array, X = [];
        for (const l of lim) { const Bi = mInv(elOf(l.B).slice()), Mx = mMul(Bi, Sm); X.push({ l, Mx, Mi: mInv(Mx) }); }
        let n = 0; const Mt = mMul(mInv(elOf(torsoB).slice()), Sm), Mti = mInv(Mt), NA = F.torso.noArms;
        for (let i = 0; i < nS; i++) { const dx = dirS[i * 2], dz = dirS[i * 2 + 1], ins = inset[i]; let px = sRest[i * 3], py = sRest[i * 3 + 1], pz = sRest[i * 3 + 2];
          { const Q = mAp(Mt, px, py, pz), r = Math.hypot(Q[0], Q[2]), need = cylAt(NA, Math.atan2(Q[0], -Q[2]), Q[1]); if (need > 0.02 && r < need + 0.01 && r > 1e-4) { const k = (need + 0.01) / r, B2 = mAp(Mti, Q[0] * k, Q[1], Q[2] * k); px = B2[0]; py = B2[1]; pz = B2[2]; n++; } }
          for (let pass = 0, moved = 1; pass < 3 && moved; pass++) { moved = 0;   // a push out of one leg can land in the other: go again
          for (const { l, Mx } of X) { const q = mAp(Mx, px, py, pz); if (q[0] < l.bb[0] - 0.03 || q[0] > l.bb[3] + 0.03 || q[1] < l.bb[1] - 0.03 || q[1] > l.bb[4] + 0.03 || q[2] < l.bb[2] - 0.03 || q[2] > l.bb[5] + 0.03) continue;
            const sg = l.inward ? -1 : 1, d = mDir(Mx, dx * sg, 0, dz * sg), dl = Math.hypot(d[0], d[1], d[2]) || 1, du = [d[0] / dl, d[1] / dl, d[2] / dl];
            const te = boxExit(l.bb, l.arm ? 0.008 : 0.012, q, du); if (te <= 0) continue; let tt = te / dl;
            if (l.inward) { const r = Math.hypot(px, pz), rmin = cylAt(F.torso.noArms, Math.atan2(px, -pz), py + piv.position.y) + 0.003;
              if (r - rmin >= tt) { px -= dx * tt; pz -= dz * tt; }
              else if (plan.vest) { const k2 = rmin / Math.max(1e-4, r); px *= k2; pz *= k2; } else { const d2 = mDir(Mx, dx, 0, dz), l2 = Math.hypot(d2[0], d2[1], d2[2]) || 1, to = boxExit(l.bb, 0.012, q, [d2[0] / l2, d2[1] / l2, d2[2] / l2]) / l2; px += dx * to; pz += dz * to; } }   // no room under the arm (it is raised over the body): over it
            else { px += dx * tt; pz += dz * tt; } n++; moved = 1; } }
          // still inside a leg (a lifted thigh turns the skirt's outward direction into the leg's length):
          // leave by the side of that limb nearest to the point, measured across the limb itself
          for (const { l, Mx, Mi } of X) { if (l.arm || l.inward || !l.leg) continue; const q = mAp(Mx, px, py, pz), b0 = l.bb, mg = 0.012;
            if (q[0] <= b0[0] - mg || q[0] >= b0[3] + mg || q[1] <= b0[1] - mg || q[1] >= b0[4] + mg || q[2] <= b0[2] - mg || q[2] >= b0[5] + mg) continue;
            const ex = [b0[0] - mg - q[0], b0[3] + mg - q[0], b0[2] - mg - q[2], b0[5] + mg - q[2]]; let k = 0; for (let e = 1; e < 4; e++) if (Math.abs(ex[e]) < Math.abs(ex[k])) k = e;
            const t2 = [k < 2 ? ex[k] : 0, 0, k >= 2 ? ex[k] : 0], w = mDir(Mi, t2[0], 0, t2[2]); px += w[0]; py += w[1]; pz += w[2]; n++; }
          arr[i * 3] = px - dx * ins; arr[i * 3 + 1] = py; arr[i * 3 + 2] = pz - dz * ins; }
        sCur.needsUpdate = true; h.pushes = n; stats.pushes += n;
        if (gMap) { const ga = gCur.array; for (let g = 0; g < gMap.length; g++) { const i = gMap[g]; ga[g * 3] = arr[i * 3] + gOff[g * 3]; ga[g * 3 + 1] = arr[i * 3 + 1] + gOff[g * 3 + 1]; ga[g * 3 + 2] = arr[i * 3 + 2] + gOff[g * 3 + 2]; } gCur.needsUpdate = true; } }
    } };
  addTick(model, h);
  // first frame now, so a model that is never animated (menus, previews) is still fitted
  try { model.root.updateMatrixWorld(true); h.tick(0.016, {}, 0); } catch (e) { err(e); }
  return h;
}

/* ================================================================ head pieces: helpers */
const wrapA = (a) => { a = frac((a + PI) / TAU) * TAU - PI; return a; }; // -> (-pi, pi]
function headKit(F, extraHair) {
  const H = F.head, hb = H.bb, hc = H.c;
  const headR = (a, y) => cylAt(H.cyl, a, clamp(y, hb[1] + 0.002, hb[4] - 0.002));
  const hairR = (a, y) => Math.max(H.hair ? cylAt(H.hair.cyl, a, y) : 0, extraHair ? cylAt(extraHair, a, y) : 0);
  const outer = (a, y) => Math.max(headR(a, y), hairR(a, y));
  const P3 = (a, r, y) => [hc[0] + Math.sin(a) * r, y, hc[2] - Math.cos(a) * r];
  const dep = (x, y) => depthAt(H.depth, x, y);
  const blocky = (() => { const z0 = dep(hc[0], hc[1]), z1 = dep(hc[0] + H.hw * 0.85, hc[1]); return isFinite(z0) && isFinite(z1) && Math.abs(z0 - z1) < 0.012; })();
  return { H, hb, hc, headR, hairR, outer, P3, dep, blocky };
}
// a closed band of rings around the head: rows [[y, r(a)]...]; colour col(i, j)
function bandRings(K, na, rows) { return rows.map(({ y, r, dy }) => { const R = []; for (let j = 0; j < na; j++) { const a = (j / na) * TAU; R.push(K.P3(a, r(a), y + (dy ? dy(a) : 0))); } return R; }); }
// painted stroke on a surface S(x, y) -> z : pts [[x,y]], width (number or per point)
function stroke(b, col, S, pts, w, lift = 0.003) {
  const Wd = (i) => (Array.isArray(w) ? w[i] : w), L = [], R = [];
  for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * Wd(i) / 2, ny = (dx / l) * Wd(i) / 2, p = pts[i];
    L.push([p[0] + nx, p[1] + ny]); R.push([p[0] - nx, p[1] - ny]); }
  const P = (q) => { const z = S(q[0], q[1]); return [q[0], q[1], (isFinite(z) ? z : 0) + lift]; };
  for (let i = 0; i < pts.length - 1; i++) b.q(col, P(R[i]), P(R[i + 1]), P(L[i + 1]), P(L[i]));
}
const crv = (n, f) => { const P = []; for (let i = 0; i <= n; i++) P.push(f(i / n)); return P; };
const tap = (n, a, b) => crv(n, (t) => a + (b - a) * t);

/* ================================================================ masks */
const LOWER = new Set(["cloth", "half", "wrap", "ironjaw"]);
export function maskKind(L) { const s = (L && L.shape) || "full"; return LOWER.has(s) ? "lower" : "full"; }
// geometry of one mask for one measured head (head frame); returns { b, info }
export function planMask(F, L, extraHair, lo) {
  const K = headKit(F, extraHair), { H, hb, hc, outer, headR, P3, dep } = K, shp = (L && L.shape) || "full", b = new GB();
  const c1 = hexN(L.c1 != null ? L.c1 : 0xeeeeee), c2 = hexN(L.c2 != null ? L.c2 : 0x222228), c3 = hexN(L.c3 != null ? L.c3 : 0x1a1a20), eyeY = H.eyeY, eyeX = H.eyeX, na = lo ? 24 : 36;
  const info = { shape: shp, kind: LOWER.has(shp) ? "lower" : "full" };
  if (info.kind === "lower") {
    const off = shp === "ironjaw" ? 0.02 : shp === "wrap" ? 0.018 : 0.014, ytF = eyeY - (shp === "ironjaw" ? 0.06 : 0.042), ytB = eyeY + 0.005, yb = hb[1] - 0.004;
    const ytop = (a) => lerp(ytF, ytB, (1 + Math.cos(a)) / 2);
    const nose = (a, y) => (shp === "ironjaw" ? 0.006 : 0.016) * Math.exp(-((wrapA(a - PI) / 0.22) ** 2)) * smooth(ytF - 0.1, ytF - 0.01, y);
    const top = shp === "wrap" ? Math.max(hb[4], H.hair ? H.hair.bb[4] : hb[4], extraHair ? extraHair.y1 - 0.02 : hb[4]) + off : null;
    const rows = []; const nv = lo ? 6 : 8;
    rows.push({ y: yb - 0.014, r: (a) => (outer(a, yb + 0.01) + off) * 0.88 });
    const yEnd = (a) => (top != null ? hb[4] - 0.02 : ytop(a));
    for (let i = 0; i <= nv; i++) { const v = i / nv; rows.push({ y: 0, dy: (a) => lerp(yb, yEnd(a), v), r: (a) => { const y = lerp(yb, yEnd(a), v); return outer(a, y) + off + nose(a, y); } }); }
    if (top != null) { const yT = hb[4] - 0.02; for (const d of [0.35, 0.7, 0.92]) rows.push({ y: lerp(yT, top, Math.sin((d * PI) / 2)), r: (a) => { const y = lerp(yT, top, Math.sin((d * PI) / 2)); return Math.max((outer(a, yT) + off) * Math.cos((d * PI) / 2) + 0.02, K.hairR(a, y) > 0 ? K.hairR(a, y) + off : 0); } }); }
    const G = bandRings(K, na, rows), nR = G.length;
    const slit = (j, i) => shp === "wrap" && Math.abs(wrapA((j / na) * TAU - PI)) < 0.95 && Math.abs(G[i][j][1] - eyeY) < 0.034 && Math.abs(G[i + 1][j][1] - eyeY) < 0.05;
    const colAt = (i, j) => { const a = ((j + 0.5) / na) * TAU, back = Math.abs(wrapA(a)) < 0.07;
      { const XL = globalThis.__ux109 && globalThis.__ux109.mask; if (XL) { const q = XL.lowerCol(L, G[i][j][1], a, i, nR, { eyeY, yb, ytF }); if (q != null) return q; } }   // up109
      if (shp === "ironjaw") { const y = G[i][j][1]; if (Math.abs(y - (eyeY - 0.16)) < 0.012 && Math.abs(wrapA(a - PI)) < 0.4 && (j % 2)) return c2; return back ? shade(c1, 0.7) : (Math.abs(wrapA(a - PI)) < 0.05 ? shade(c1, 1.15) : c1); }
      if (L.rogue && Math.abs(wrapA(a - PI) * 0.2 + (G[i][j][1] - ytF + 0.05) * 0.8) < 0.01) return 0x0c0c0e;
      return back ? shade(c1, 0.72) : (i % 2 ? c1 : shade(c1, 0.86)); };
    for (let i = 0; i < nR - 1; i++) for (let j = 0; j < na; j++) { if (slit(j, i)) continue; const k = (j + 1) % na; b.q(colAt(i, j), G[i][j], G[i][k], G[i + 1][k], G[i + 1][j]); }
    // lining (inside), so the open top edge and the slit read as cloth with a thickness
    for (let i = 0; i < nR - 1; i++) for (let j = 0; j < na; j++) { if (slit(j, i)) continue; const k = (j + 1) % na, s = (p) => [hc[0] + (p[0] - hc[0]) * 0.985, p[1], hc[2] + (p[2] - hc[2]) * 0.985]; b.q(shade(c1, 0.45), s(G[i][j]), s(G[i + 1][j]), s(G[i + 1][k]), s(G[i][k])); }
    if (top != null) { const R = G[nR - 1], c = R.reduce((s, p) => [s[0] + p[0] / R.length, s[1] + p[1] / R.length, s[2] + p[2] / R.length], [0, 0, 0]); c[1] += 0.01; for (let j = 0; j < na; j++) b.t(c1, c, R[(j + 1) % na], R[j]); }
    // the knot and two short tails at the back (cloth / wrap), rivets and hinges (iron jaw)
    const yk = top != null ? eyeY + 0.06 : ytB - 0.035, rk = outer(0, yk) + off + 0.012, pk = P3(0, rk, yk);
    if (shp !== "ironjaw") { ell(b, c2, pk, [0.034, 0.028, 0.022], 6, 4); for (const s of [-1, 1]) tube(b, c2, [[pk[0] + s * 0.012, yk - 0.005, pk[2] - 0.01], [pk[0] + s * 0.035, yk - 0.08, pk[2] - 0.035], [pk[0] + s * 0.045, yk - (top != null ? 0.24 : 0.15), pk[2] - 0.045]], [0.016, 0.014, 0.007], 4, false, true, 0.5); }
    else { for (const s of [-1, 1]) for (const yy of [eyeY - 0.1, hb[1] + 0.03]) { const a = PI - s * 0.55, p = P3(a, outer(a, yy) + off + 0.008, yy); ell(b, c3, p, [0.014, 0.014, 0.012], 5, 3); }
      for (const s of [-1, 1]) { const a = PI / 2 * s + (s > 0 ? 0 : TAU), y = eyeY - 0.08, p = P3(a, outer(a, y) + off + 0.01, y); box(b, c2, p, [0.03, 0.05, 0.05]); } }
    { const XL = globalThis.__ux109 && globalThis.__ux109.mask; if (XL) try { XL.lower(b, L, { P3, outer, off, ytF, ytB, yb, eyeY, top, hb }); } catch (e) { err(e); } }   // up109
    info.yTop = ytF; info.yTopBack = ytB; info.yBot = yb; info.off = off; info.top = top;
    return { b, info, K };
  }
  // ---- full-face shell over the front of the head
  const band = H.band, x0 = hb[0] + 0.006, x1 = hb[3] - 0.006, guard = shp === "guard", moth = shp === "moth";
  const y0 = moth ? eyeY - 0.075 : hb[1] + 0.006, y1 = band ? band.y0 - 0.006 : Math.min(hb[4] - 0.035, eyeY + 0.2), hw = (x1 - x0) / 2, xc = (x0 + x1) / 2, off = shp === "guardian" ? 0.016 : 0.012, th = shp === "guardian" ? 0.018 : 0.01;
  const XM = (globalThis.__ux109 && globalThis.__ux109.mask) || null;   // up109
  const holeR = (XM && XM.hole(L)) || (shp === "fox" ? [0.05, 0.022] : shp === "owl" ? [0.046, 0.038] : shp === "guardian" ? [0.046, 0.018] : [0.046, 0.024]);
  const MC = { xc, hw, eyeX, eyeY, y0, y1, shp, holeR };
  const sculpt = (x, y) => { const u = (x - xc) / hw; let s = (K.blocky ? 0.02 : 0.008) * (1 - u * u);
    if (guard) { s += 0.016 * Math.exp(-(((y - (eyeY + 0.052)) / 0.02) ** 2)) * (Math.abs(u) < 0.85 ? 1 : 0) * (1 - 0.4 * Math.abs(u)); // brow ridge
      s += 0.05 * Math.exp(-(((x - xc) / 0.068) ** 2)) * smooth(eyeY + 0.02, eyeY - 0.06, y) * (1 - 0.55 * smooth(eyeY - 0.12, y0, y)); // muzzle
      s += 0.008 * Math.exp(-((((Math.abs(x - xc) - eyeX - 0.03) / 0.05) ** 2) + (((y - (eyeY - 0.07)) / 0.04) ** 2))); } // cheekbones
    if (shp === "fox") s += 0.07 * Math.exp(-(((x - xc) / 0.06) ** 2)) * smooth(eyeY + 0.01, eyeY - 0.08, y) * (1 - 0.7 * smooth(eyeY - 0.16, y0, y));
    if (shp === "crow") s += 0.012 * Math.exp(-(((x - xc) / 0.08) ** 2));
    if (shp === "oni" || shp === "guardian") s += 0.014 * Math.exp(-(((y - (eyeY + 0.05)) / 0.025) ** 2));
    if (XM) s += XM.sculpt(L, x, y, MC);
    return s; };
  const depR = (x, y) => dep(clamp(x, hb[0] + 0.004, hb[3] - 0.004), clamp(y, hb[1] + 0.004, hb[4] - 0.004));
  const depF = (x, y) => { let d = depR(x, y); if (isFinite(d)) return d; for (let k = 1; k <= 10; k++) { const t = k / 10; d = depR(lerp(x, xc, t), y); if (isFinite(d)) return d; d = depR(lerp(x, xc, t), lerp(y, eyeY, t)); if (isFinite(d)) return d; } d = depR(xc, eyeY); return isFinite(d) ? d : hb[5]; };
  const S0raw = (x, y) => { const d = depR(x, y); return isFinite(d) ? d + off : NaN; };
  // the inside follows the face (flush); the sculpting (curve, muzzle, brow ridge) is built up on the outside
  const S0 = (x, y) => depF(x, y) + off;
  const Sf = (x, y) => S0(x, y) + th + sculpt(x, y);
  const hole = (x, y) => (((Math.abs(x - xc) - eyeX) / holeR[0]) ** 2 + ((y - eyeY) / holeR[1]) ** 2) < 1;
  const nu = lo ? 14 : 22, nv = lo ? 12 : 20, xs = [], ys = [];
  for (let j = 0; j <= nu; j++) xs.push(lerp(x0, x1, j / nu)); for (let i = 0; i <= nv; i++) ys.push(lerp(y0, y1, i / nv));
  const keep = []; for (let i = 0; i < nv; i++) { keep.push([]); for (let j = 0; j < nu; j++) { const cx = (xs[j] + xs[j + 1]) / 2, cy = (ys[i] + ys[i + 1]) / 2; keep[i].push(isFinite(S0raw(cx, cy)) && !hole(cx, cy) && !(moth && cy > eyeY + 0.12 && Math.abs(cx - xc) < 0.03)); } }
  const isHole = (i, j) => i >= 0 && i < nv && j >= 0 && j < nu && hole((xs[j] + xs[j + 1]) / 2, (ys[i] + ys[i + 1]) / 2);
  const base = (x, y) => { if (XM) { const q = XM.base(L, x, y, MC); if (q != null) return q; } if (shp === "oni") { if (y < eyeY - 0.13 && y > eyeY - 0.17 && Math.abs(x - xc) < 0.12) return frac(x / 0.04) < 0.5 ? 0xf0ece0 : 0x1a0808; return c1; }
    if (shp === "owl") return frac((y - (x - xc) * (x - xc) * 3) / 0.045) < 0.5 ? c1 : shade(c1, 0.82);
    if (shp === "crow") return frac(y / 0.06) < 0.5 ? c1 : shade(c1, 0.86);
    if (shp === "guardian") return frac((y + 0.3) / 0.07) < 0.15 ? shade(c1, 0.75) : c1;
    if (L.rogue && Math.abs((x - xc + 0.02) + (y - eyeY) * 0.8) < 0.012 && Math.abs(x - xc) < 0.14) return 0x111114; return c1; };
  const P = (x, y, f) => [x, y, f(x, y)];
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { if (!keep[i][j]) continue; const xa = xs[j], xb = xs[j + 1], ya = ys[i], yb = ys[i + 1], cx = (xa + xb) / 2, cy = (ya + yb) / 2;
    b.q(base(cx, cy), P(xa, ya, Sf), P(xb, ya, Sf), P(xb, yb, Sf), P(xa, yb, Sf)); b.q(0x141418, P(xa, ya, S0), P(xa, yb, S0), P(xb, yb, S0), P(xb, ya, S0));
    // walls where the shell ends (rim) or a hole starts (dark eye walls)
    const wall = (ii, jj, pa, pb) => { const inside = ii >= 0 && ii < nv && jj >= 0 && jj < nu && keep[ii][jj]; if (inside) return; const col = isHole(ii, jj) ? 0x060608 : shade(c1, 0.8);
      b.q(col, [pa[0], pa[1], Sf(pa[0], pa[1])], [pb[0], pb[1], Sf(pb[0], pb[1])], [pb[0], pb[1], S0(pb[0], pb[1]) - 0.002], [pa[0], pa[1], S0(pa[0], pa[1]) - 0.002]); };
    wall(i - 1, j, [xb, ya], [xa, ya]); wall(i + 1, j, [xa, yb], [xb, yb]); wall(i, j - 1, [xa, ya], [xa, yb]); wall(i, j + 1, [xb, yb], [xb, ya]); }
  // box heads: the shell's sides fold back round the corners of the face
  if (K.blocky) for (const s of [-1, 1]) { const xe = s > 0 ? x1 : x0, xo = s > 0 ? hb[3] + off : hb[0] - off;
    for (let i = 0; i < nv; i++) { const ya = ys[i], yb = ys[i + 1], jE = s > 0 ? nu - 1 : 0; if (!keep[i][jE]) continue; const za = Sf(xe, ya), zb = Sf(xe, yb);
      const A = [xe, ya, za], B = [xe, yb, zb], C = [xo + s * th, yb, zb - 0.028], D = [xo + s * th, ya, za - 0.028], E = [xo + s * th, yb, zb - 0.05], G2 = [xo + s * th, ya, za - 0.05];
      if (s > 0) { b.q(base(xe, ya), A, D, C, B); b.q(shade(c1, 0.9), D, G2, E, C); } else { b.q(base(xe, ya), A, B, C, D); b.q(shade(c1, 0.9), D, C, E, G2); }
      const Ai = [xe - s * 0.003, ya, S0(xe, ya)], Bi = [xe - s * 0.003, yb, S0(xe, yb)], Ei = [xo, yb, zb - 0.05 - th], Gi = [xo, ya, za - 0.05 - th];
      if (s > 0) b.q(0x141418, Ai, Bi, Ei, Gi); else b.q(0x141418, Ai, Gi, Ei, Bi); } }
  // dark cavities behind the eye holes
  for (const s of [-1, 1]) { const ex = xc + s * eyeX, ez = depF(ex, eyeY); const n = 12, R = [];
    for (let k = 0; k < n; k++) { const a = (k / n) * TAU; R.push([ex + Math.cos(a) * holeR[0] * 1.15, eyeY + Math.sin(a) * holeR[1] * 1.3, ez + 0.004]); }
    for (let k = 0; k < n; k++) b.t(0x050506, [ex, eyeY, ez + 0.004], R[k], R[(k + 1) % n]); }
  // features per mask
  const Sl = (x, y) => Sf(x, y);
  if (guard) { // original porcelain "hawk-wolf": red cheek sweeps under the eyes, a forehead chevron, a muzzle line, grey brow lines
    for (const s of [-1, 1]) { stroke(b, c2, Sl, crv(10, (t) => [xc + s * (eyeX - 0.02 + 0.12 * t), eyeY - 0.045 - 0.11 * t * t - 0.02 * t]), tap(10, 0.024, 0.005));
      stroke(b, c2, Sl, crv(6, (t) => [xc + s * (eyeX + 0.03 + 0.07 * t), eyeY - 0.085 - 0.07 * t * t]), tap(6, 0.012, 0.003));
      stroke(b, shade(c1, 0.7), Sl, crv(6, (t) => [xc + s * (eyeX - holeR[0] + 0.004 + (holeR[0] * 2 - 0.008) * t), eyeY + holeR[1] + 0.012 + 0.008 * Math.sin(t * PI)]), 0.007); }
    stroke(b, c2, Sl, [[xc - 0.06, y1 - 0.02], [xc, y1 - 0.065], [xc + 0.06, y1 - 0.02]], [0.012, 0.016, 0.012]);
    stroke(b, c2, Sl, crv(5, (t) => [xc, eyeY + 0.02 - 0.09 * t]), tap(5, 0.006, 0.011));
    ell(b, 0x1a1a1e, [xc, eyeY - 0.1, Sf(xc, eyeY - 0.1) - 0.004], [0.014, 0.008, 0.008], 6, 4); }
  else if (shp === "full") stroke(b, c2, Sl, crv(6, (t) => [xc, lerp(y0 + 0.03, y1 - 0.03, t)]), 0.012);
  else if (shp === "fox") { for (const s of [-1, 1]) { stroke(b, c2, Sl, crv(8, (t) => [xc + s * (eyeX - 0.06 + 0.14 * t), eyeY + 0.025 + 0.03 * Math.sin(t * PI) + 0.025 * t]), tap(8, 0.012, 0.004));
      for (const k of [0, 1, 2]) stroke(b, c2, Sl, crv(4, (t) => [xc + s * (0.07 + 0.1 * t), eyeY - 0.075 - k * 0.025 - t * 0.01]), tap(4, 0.009, 0.003)); }
    stroke(b, c2, Sl, crv(6, (t) => [xc + 0.01 * Math.sin(t * PI * 2), eyeY + 0.06 + (y1 - eyeY - 0.08) * t]), tap(6, 0.026, 0.004));
    ell(b, c3, [xc, eyeY - 0.075, Sf(xc, eyeY - 0.075) + 0.004], [0.02, 0.014, 0.012], 6, 4);
    for (const s of [-1, 1]) { const ex = xc + s * (hw - 0.06), ey = y1 - 0.01, ez = Sf(ex, y1 - 0.03) - 0.012; prism(b, c1, [[-0.045, 0], [0.045, 0], [s * 0.02, 0.13]], (x, y, z) => [ex + x, ey + y, ez + z], -0.012, 0.012);
      prism(b, c2, [[-0.024, 0.018], [0.024, 0.018], [s * 0.014, 0.095]], (x, y, z) => [ex + x, ey + y, ez + z], 0.013, 0.016); } }
  else if (shp === "owl") { for (const s of [-1, 1]) stroke(b, c3, Sl, crv(16, (t) => [xc + s * eyeX + Math.cos(t * TAU) * 0.066, eyeY + Math.sin(t * TAU) * 0.052]), 0.014);
    const by = eyeY - 0.06, bz = Sf(xc, by); prism(b, c3, [[-0.028, 0.02], [0.028, 0.02], [0, -0.06]], (x, y, z) => [xc + x, by + y, bz + z], 0, 0.05); }
  else if (shp === "crow") { const by = eyeY - 0.03, bz = Sf(xc, by); prism(b, shade(c1, 0.7), [[-0.045, 0.02], [0.045, 0.02], [0, -0.075]], (x, y, z) => [xc + x * (1 - z * 3.5), by + y - z * 0.5, bz + z], 0, 0.22);
    for (const s of [-1, 1]) stroke(b, c2, Sl, crv(4, (t) => [xc + s * (eyeX - 0.05 + 0.1 * t), eyeY + 0.03]), 0.008); }
  else if (shp === "oni") { for (const s of [-1, 1]) { const hx = xc + s * (hw - 0.08), hy = y1 - 0.012, hz = Sf(hx, y1 - 0.03) - 0.01;
      tube(b, c2, [[hx, hy, hz], [hx + s * 0.04, hy + 0.08, hz - 0.01], [hx + s * 0.03, hy + 0.15, hz - 0.04]], [0.03, 0.02, 0.003], 6, true, false); }
    for (const s of [-1, 1]) { const fx = xc + s * 0.07, fy = eyeY - 0.17; if (fy > y0 + 0.01) prism(b, 0xf0ece0, [[-0.014, 0], [0.014, 0], [0, -0.045]], (x, y, z) => [fx + x, fy + y, Sf(fx, fy) + z], 0, 0.01); }
    for (const s of [-1, 1]) stroke(b, 0x1a0808, Sl, crv(5, (t) => [xc + s * (0.02 + 0.13 * t), eyeY + 0.055 + 0.06 * t]), 0.012); }
  else if (shp === "moth") { for (const s of [-1, 1]) { const wx = xc + s * (hw - 0.01), wy = eyeY + 0.03, wz = Sf(xc + s * (hw - 0.04), wy) - 0.01;
      poly(b, shade(c1, 0.9), [[0, -0.06], [0.13, 0.02], [0.18, 0.15], [0.05, 0.09]], (x, y) => [wx + s * x * 0.5, wy + y, wz - x * 0.8]);
      poly(b, c2, [[0.05, 0.0], [0.11, 0.05], [0.1, 0.1]], (x, y) => [wx + s * x * 0.5, wy + y, wz - x * 0.8 + 0.003]);
      stroke(b, c2, Sl, crv(10, (t) => [xc + s * 0.13 + Math.cos(t * TAU) * 0.03, eyeY + 0.08 + Math.sin(t * TAU) * 0.03]), 0.01); } }
  else if (shp === "guardian") { stroke(b, shade(c1, 0.5), Sl, crv(8, (t) => [xc + 0.06 + Math.sin(t * 9) * 0.015, lerp(y1 - 0.01, eyeY + 0.02, t)]), 0.006);
    for (const s of [-1, 1]) prism(b, c2, [[-0.075, 0], [0.075, 0], [0.04, 0.026], [-0.04, 0.026]], (x, y, z) => [xc + s * 0.1 + x, eyeY + holeR[1] + 0.008 + y, Sf(xc + s * 0.1, eyeY + 0.05) + z], 0, 0.02);
    const cg = "g:" + (c3 & 0xffffff).toString(16).padStart(6, "0"); for (const s of [-1, 1]) ell(b, cg, [xc + s * eyeX, eyeY, depF(xc + s * eyeX, eyeY) + 0.01], [0.028, 0.011, 0.004], 6, 3); }
  if (XM) { MC.Sf = Sf; MC.S0 = S0; MC.depF = depF; try { XM.full(b, L, MC); } catch (e) { err(e); } }   // up109
  // a thin cord round the back of the head, from one side of the mask to the other
  const yc = clamp(eyeY + 0.035, y0 + 0.02, y1 - 0.02), aE = PI - Math.atan2(hw * 0.95, Math.max(0.05, Sf(xc + hw * 0.95, yc) - hc[2])) , pts = [];
  for (let k = 0; k <= 24; k++) { const a = lerp(aE, -aE, k / 24); pts.push(P3(a, outer(a, yc) + 0.007, yc)); }
  tube(b, guard || shp === "full" ? c3 : 0x202024, pts, 0.0065, 4, false, false);
  Object.assign(info, { x0, x1, y0, y1, xc, hw, off, th, S0, Sf, holeR, cordY: yc });
  return { b, info, K };
}
// face decals / band pieces of the base head: move groups of triangles in or out (cloned geometry, restorable)
function editHead(model, F, pick, move) {
  const recs = (F.gather.parts.head || []), edits = [];
  const sel = new Map(); for (const g of F.head.groups) if (pick(g)) sel.set(g.id, g);
  if (!sel.size) return () => {};
  for (const r of recs) { const ids = []; for (let k = 0; k < r.keys.length; k++) if (sel.has("r" + r.idx + ":" + r.keys[k])) ids.push(k); if (!ids.length) continue;
    const m = r.mesh; if (ids.length === r.keys.length) { if (m.visible) { m.visible = false; edits.push(() => { m.visible = true; }); } continue; }
    const g0 = m.geometry, g1 = g0.clone(), pa = g1.attributes.position, Mi = mInv(r.M), done = new Set();
    for (const k of ids) { const grp = sel.get("r" + r.idx + ":" + r.keys[k]);
      for (let v = 0; v < 3; v++) { const vi = r.vi[k * 3 + v]; if (done.has(vi)) continue; done.add(vi); const p = [r.tris[k * 9 + v * 3], r.tris[k * 9 + v * 3 + 1], r.tris[k * 9 + v * 3 + 2]], q = move(p, grp); if (!q) continue; const g = mAp(Mi, q[0], q[1], q[2]); pa.setXYZ(vi, g[0], g[1], g[2]); } }
    pa.needsUpdate = true; g1.computeBoundingSphere(); m.geometry = g1; edits.push(() => { if (m.geometry === g1) { m.geometry = g0; g1.dispose && g1.dispose(); } }); }
  return () => { for (const e of edits.reverse()) e(); };
}
// hair vertices in front of the mask go behind it (cloned geometry, restorable)
function trimHair(model, F, info, extraObjs) {
  const P = model.parts || {}, head = P.head; if (!head) return () => {}; head.updateMatrixWorld(true);
  const Hi = mInv(elOf(head).slice()), meshes = [], edits = [];
  const add = (o) => o && o.traverse && o.traverse((m) => { if (m.isMesh && m.geometry && m.geometry.attributes.position && m.visible !== false && !m.userData.uxGlow) meshes.push(m); });
  add(P.hairPhys); for (const o of extraObjs || []) add(o);
  const hc = F.head.c, dep = (x, y) => depthAt(F.head.depth, x, y);
  for (const m of meshes) { const Mx = mMul(Hi, elOf(m).slice()), Mi = mInv(Mx), pa0 = m.geometry.attributes.position; let g1 = null;
    for (let i = 0; i < pa0.count; i++) { const p = mAp(Mx, pa0.getX(i), pa0.getY(i), pa0.getZ(i)); if (p[2] < hc[2] + 0.02) continue;
      if (info.kind === "full") { if (p[0] < info.x0 - 0.02 || p[0] > info.x1 + 0.02 || p[1] < info.y0 - 0.02 || p[1] > info.y1 + 0.004) continue; const s = info.S0(clamp(p[0], info.x0, info.x1), p[1]); if (!isFinite(s) || p[2] < s - 0.03) continue; }
      else { if (p[1] > info.yTop + 0.004 || p[1] < info.yBot - 0.05) continue; }
      const d = dep(clamp(p[0], F.head.bb[0] + 0.01, F.head.bb[3] - 0.01), clamp(p[1], F.head.bb[1] + 0.01, F.head.bb[4] - 0.01)); const z = (isFinite(d) ? d : hc[2]) - 0.012;
      if (!g1) g1 = m.geometry.clone(); const q = mAp(Mi, p[0], p[1], z); g1.attributes.position.setXYZ(i, q[0], q[1], q[2]); }
    if (g1) { g1.attributes.position.needsUpdate = true; g1.computeBoundingSphere(); const g0 = m.geometry; m.geometry = g1; edits.push(() => { if (m.geometry === g1) { m.geometry = g0; g1.dispose && g1.dispose(); } }); } }
  return () => { for (const e of edits.reverse()) e(); };
}
// envelope of our own hair pieces on the head (they are not part of the measured body)
function ourHairEnv(model, F) {
  const S = stateOf(model), objs = (S.hairObjs || []).filter((o) => o.parent && o.visible !== false); if (!objs.length) return null;
  const head = model.parts.head; head.updateMatrixWorld(true); const Hi = mInv(elOf(head).slice()), L = [];
  for (const o of objs) o.traverse((m) => { if (!m.isMesh || m.userData.uxGlow) return; const Mx = mMul(Hi, elOf(m).slice()), pa = m.geometry.attributes.position, t = new Float32Array(pa.count * 3);
    for (let i = 0; i < pa.count; i++) { const p = mAp(Mx, pa.getX(i), pa.getY(i), pa.getZ(i)); t[i * 3] = p[0]; t[i * 3 + 1] = p[1]; t[i * 3 + 2] = p[2]; } L.push(t); });
  const t = soup(L); if (!t.length) return null; const bb = bboxOf(t), hc = F.head.c;
  return cylEnv(t, hc[0], hc[2], bb[1], bb[4], 30, 48, 0.1);
}
export function fitMask(model, look, opt = {}) {
  const ctx = ctxOf(), T = ctx && ctx.T3, P = model.parts || {}; if (!T || !P.head) return null;
  const L = typeof look === "string" ? M.MASKS[look] : look; if (!L) return null;
  const S = stateOf(model); let cur = null;
  const h = { kind: "mask", L, model, root: null, on: false, undo: [],
    wear() { if (h.on) return; const F = measure(model, opt.app || {}), lo = lowFx() ? 1 : 0, eh = ourHairEnv(model, F);
      const { b, info } = planMask(F, L, eh, lo); h.info = info; const bk = bake(b), root = groupOf(T, P.head, "uxMask");
      const m = meshOf(T, bk.pos, bk.col, "mask", "uxMaskMesh"); if (m) { m.renderOrder = 2; root.add(m); } if (bk.gpos.length) { const g = meshOf(T, bk.gpos, bk.gcol, "glow"); if (g) { g.renderOrder = 3; root.add(g); } }
      h.root = root; h.on = true;
      // the face under the mask: decals pushed into the head, fringe tucked behind, band lifted over the mask
      const hc = F.head.c;
      if (info.kind === "full") h.undo.push(editHead(model, F, (g) => g.kind === "decal" || (g.kind === "other" && g.cz > hc[2] + 0.1 && g.y1 < info.y1 + 0.01), (p) => [p[0], p[1], p[2] - 0.03]));
      else h.undo.push(editHead(model, F, (g) => (g.kind === "decal" || g.kind === "other") && g.cz > hc[2] + 0.05 && g.y1 < info.yTop + 0.012 && g.y0 > info.yBot - 0.03, (p) => [p[0], p[1], p[2] - 0.03]));
      h.undo.push(trimHair(model, F, info, S.hairObjs));
      if (info.kind === "lower" && info.top != null) h.undo.push(editHead(model, F, (g) => g.kind === "band" || g.kind === "plate", (p) => [hc[0] + (p[0] - hc[0]) * 0.8, p[1], hc[2] + (p[2] - hc[2]) * 0.8])); // the wrap covers the band
      cur = root; },
    unwear() { if (!h.on) return; h.on = false; for (const u of h.undo.reverse()) try { u(); } catch (e) { err(e); } h.undo = []; if (cur) { cur.parent && cur.parent.remove(cur); cur.traverse((o) => o.isMesh && o.geometry && o.geometry.dispose && o.geometry.dispose()); } cur = null; h.root = null; },
    hide() { h.unwear(); }, show() { h.wear(); },
    remove() { h.dead = true; h.unwear(); unreg(model, h); refitBands(model); } };
  // one mask at a time: a new one suspends the one before it
  const prev = (S.eq || []).filter((e) => e.kind === "mask" && !e.dead && !e.suspended);
  for (const p of prev) { p.hide(); p.suspended = h; }
  reg(model, h, opt.eq !== false);
  if (!S.tf) h.wear();
  refitBands(model);
  const rm = h.remove; h.remove = () => { rm(); for (const p of prev) if (p.suspended === h) { p.suspended = null; if (!p.dead && !S.tf) p.show(); } refitBands(model); };
  return h;
}

/* ================================================================ headbands */
// a band all the way round the head over the hair (and over a mask's top), plate in front, knot and tails at the back
export function planBand(F, L, extraHair, maskInfo, lo) {
  const K = headKit(F, extraHair), { H, hb, outer, P3 } = K, b = new GB(), na = lo ? 24 : 44;
  const c1 = hexN(L.c1 != null ? L.c1 : 0x24324a), c2 = hexN(L.c2 != null ? L.c2 : 0xa8b0bc), by = H.band ? (H.band.y0 + H.band.y1) / 2 : H.eyeY + 0.11, hh = 0.034;
  const R = (a, y) => { let r = Math.max(outer(a, y), outer(a, by)) + 0.008; if (maskInfo && maskInfo.kind === "full" && Math.abs(wrapA(a - PI)) < 1.2) { const x = Math.sin(a) * r; const z = maskInfo.Sf(clamp(x + H.c[0], maskInfo.x0, maskInfo.x1), Math.min(y, maskInfo.y1)); if (isFinite(z)) r = Math.max(r, (z - H.c[2]) / Math.max(0.3, -Math.cos(a)) + 0.004); } return r; };
  const rows = [-hh, -hh * 0.4, hh * 0.4, hh].map((dy) => ({ y: by + dy, r: (a) => R(a, by + dy) + (Math.abs(dy) < hh ? 0.003 : 0) }));
  const G = bandRings(K, na, rows);
  for (let i = 0; i < G.length - 1; i++) for (let j = 0; j < na; j++) { const k = (j + 1) % na; b.q(i === 1 ? c1 : shade(c1, 0.9), G[i][j], G[i][k], G[i + 1][k], G[i + 1][j]);
    const s = (p) => [H.c[0] + (p[0] - H.c[0]) * 0.97, p[1], H.c[2] + (p[2] - H.c[2]) * 0.97]; b.q(shade(c1, 0.5), s(G[i][j]), s(G[i + 1][j]), s(G[i + 1][k]), s(G[i][k])); }
  // plate: follows the band's front
  const pw = L.kind === "hachi" ? 0.62 : 0.4, np = lo ? 6 : 12, PL = [];
  for (let i = 0; i <= 3; i++) { const y = by + lerp(-hh - 0.006, hh + 0.006, i / 3), Rr = []; for (let j = 0; j <= np; j++) { const a = PI + lerp(-pw, pw, j / np); Rr.push(P3(a, R(a, by) + 0.012, y)); } PL.push(Rr); }
  const plateCol = (i, j) => { const u = j / np, v = i / 3; if (u < 0.08 || u > 0.92 || v < 0.1 || v > 0.9) return shade(c2, 0.8); if (L.kind === "tidal" && Math.abs(v - (0.5 + 0.25 * Math.sin(u * PI * 4))) < 0.14) return shade(c2, 0.6); return c2; };
  for (let i = 0; i < 3; i++) for (let j = 0; j < np; j++) b.q(plateCol(i, j), PL[i][j], PL[i][j + 1], PL[i + 1][j + 1], PL[i + 1][j]);
  for (const [r0, r1] of [[0, 0], [3, 3]]) for (let j = 0; j < np; j++) { const A = PL[r0][j], B = PL[r0][j + 1], s = (p) => [H.c[0] + (p[0] - H.c[0]) * 0.965, p[1], H.c[2] + (p[2] - H.c[2]) * 0.965]; b.q(shade(c2, 0.7), A, B, s(B), s(A)); void r1; }
  if (L.kind === "hachi") for (const s of [-1, 1]) { const a = PI + s * pw * 0.8, p = P3(a, R(a, by) + 0.02, by); ell(b, shade(c2, 0.6), p, [0.012, 0.012, 0.01], 5, 3); }
  else for (const s of [-1, 1]) { const a = PI + s * pw * 0.78, p = P3(a, R(a, by) + 0.016, by); ell(b, shade(c2, 0.55), p, [0.007, 0.007, 0.006], 4, 3); }
  // the knot at the back
  const rk = R(0, by) + 0.014, pk = P3(0, rk, by); ell(b, shade(c1, 0.85), pk, [0.03, 0.026, 0.02], 6, 4);
  return { b, by, pk, c1, K };
}
const BANDS = new WeakMap();
// refit every headband on a model (after hair or mask changes): the base band is lifted over the hair, ours rebuilt
export function refitBands(model) {
  try { const S = stateOf(model); for (const e of S.eq || []) if (e.kind === "band" && !e.dead && e.on) { e.unwear(); e.wear(); }
    if (S.baseBandUndo) { S.baseBandUndo(); S.baseBandUndo = null; }
    const shop = (S.eq || []).some((e) => e.kind === "band" && !e.dead && e.on); if (!model.parts || !model.parts.head) return;
    const F = measure(model, {}); if (!F.head.band) return; const hc = F.head.c, eh = ourHairEnv(model, F), K = headKit(F, eh), mk = (S.eq || []).find((e) => e.kind === "mask" && e.on && e.info);
    if (shop) { S.baseBandUndo = editHead(model, F, (g) => g.kind === "band" || g.kind === "plate", (p) => [hc[0] + (p[0] - hc[0]) * 0.8, p[1], hc[2] + (p[2] - hc[2]) * 0.8]); return; }
    if (!eh && !(mk && mk.info.kind === "full")) return;
    S.baseBandUndo = editHead(model, F, (g) => g.kind === "band" || g.kind === "plate", (p, g) => { const a = Math.atan2(p[0] - hc[0], -(p[2] - hc[2])), r = Math.hypot(p[0] - hc[0], p[2] - hc[2]);
      let need = Math.max(K.hairR(a, p[1]), K.headR(a, p[1])) + 0.008; if (mk && mk.info.kind === "full" && Math.abs(wrapA(a - PI)) < 1.1) need = Math.max(need, K.headR(a, p[1]) + mk.info.off + mk.info.th + 0.03);
      const add = g.kind === "plate" ? Math.max(0, need + 0.012 - r) : Math.max(0, need - r); if (add <= 0) return null; const k = (r + add) / Math.max(1e-6, r); return [hc[0] + (p[0] - hc[0]) * k, p[1], hc[2] + (p[2] - hc[2]) * k]; });
  } catch (e) { err(e); }
}
export function fitHeadband(model, L, opt = {}) {
  const ctx = ctxOf(), T = ctx && ctx.T3, P = model.parts || {}; if (!T || !P.head) return null; const S = stateOf(model);
  const h = { kind: "band", L, model, on: false, root: null,
    wear() { if (h.on) return; const F = measure(model, {}), eh = ourHairEnv(model, F), mk = (S.eq || []).find((e) => e.kind === "mask" && e.on && e.info), lo = lowFx() ? 1 : 0;
      const pb = planBand(F, L, eh, mk && mk.info, lo), bk = bake(pb.b), root = groupOf(T, P.head, "uxBand"), m = meshOf(T, bk.pos, bk.col, "cloth"); if (m) { m.renderOrder = 3; root.add(m); }
      if (L.tails !== false) { const piv = groupOf(T, root, "uxBandTails"); piv.position.set(pb.pk[0], pb.pk[1], pb.pk[2]); const tb = new GB();
        for (const [x, l] of [[-0.03, 0.4], [0.03, 0.34]]) sheet(tb, (u, v) => (v > 0.9 ? hexN(L.c2 != null ? L.c2 : 0xa8b0bc) : pb.c1), 1, lo ? 4 : 7, (u, v) => [x + (u - 0.5) * 0.05, -v * l, -0.01 - Math.sin(v * PI) * 0.02], shade(pb.c1, 0.6));
        const tk = bake(tb), tm = meshOf(T, tk.pos, tk.col, "cloth"); tm && piv.add(tm); h.tails = piv; }
      h.root = root; h.on = true; },
    unwear() { if (!h.on) return; h.on = false; if (h.root) { h.root.parent && h.root.parent.remove(h.root); h.root.traverse((o) => o.isMesh && o.geometry && o.geometry.dispose && o.geometry.dispose()); } h.root = null; h.tails = null; },
    hide() { h.unwear(); }, show() { h.wear(); },
    tick(dt, st, t) { if (!h.tails) return; const sp = Math.min(1, ((st && st.speed) || 0) / 8); h.tails.rotation.x += ((0.25 + sp * 0.9 + Math.sin(t * 6) * 0.08) - h.tails.rotation.x) * Math.min(1, dt * 8); h.tails.rotation.z = Math.sin(t * 5) * 0.08; },
    remove() { h.dead = true; h.unwear(); unreg(model, h); refitBands(model); } };
  for (const p of (S.eq || []).filter((e) => e.kind === "band" && !e.dead)) { p.unwear(); p.suspended = h; }
  reg(model, h, false); h.wear(); refitBands(model); addTick(model, h);
  const rm = h.remove; h.remove = () => { rm(); for (const p of (S.eq || [])) if (p.kind === "band" && p.suspended === h) { p.suspended = null; if (!p.dead) p.wear(); } refitBands(model); };
  return h;
}

/* ================================================================ up75 hair on the real skull */
// classic skull the up75 hair was modelled on: ellipsoid (.25, .27, .25) about (0, .08, 0)
const r0Of = (u) => 1 / Math.sqrt((u[0] / 0.25) ** 2 + (u[1] / 0.27) ** 2 + (u[2] / 0.25) ** 2);
export function warpHair(model, objs, opt = {}) {
  const P = model.parts || {}; if (!P.head) return () => {}; const F = measure(model, opt.app || {}), hc = F.head.c, S = stateOf(model), edits = [];
  P.head.updateMatrixWorld(true); const Hi = mInv(elOf(P.head).slice());
  for (const o of objs || []) { if (!o) continue; (S.hairObjs || (S.hairObjs = [])).push(o);
    o.traverse((m) => { if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return; const Mx = mMul(Hi, elOf(m).slice()), Mi = mInv(Mx), g0 = m.geometry, g1 = g0.clone(), pa = g1.attributes.position;
      for (let i = 0; i < pa.count; i++) { const p = mAp(Mx, pa.getX(i), pa.getY(i), pa.getZ(i)), d = [p[0] - hc[0], p[1] - hc[1], p[2] - hc[2]], s = Math.hypot(d[0], d[1], d[2]) || 1, u = [d[0] / s, d[1] / s, d[2] / s];
        const e = sphAt(F.head.sph, u); if (!(e > 0.05)) continue; const r0 = r0Of(u), k = clamp(e / r0, 0.75, 1.6), extra = s - r0, ns = Math.max(e + 0.008, r0 * k + extra * (extra > 0 ? 1 : 0.5) + 0.004);
        const q = mAp(Mi, hc[0] + u[0] * ns, hc[1] + u[1] * ns, hc[2] + u[2] * ns); pa.setXYZ(i, q[0], q[1], q[2]); }
      pa.needsUpdate = true; g1.computeVertexNormals(); g1.computeBoundingSphere(); m.geometry = g1; edits.push(() => { if (m.geometry === g1) { m.geometry = g0; g1.dispose && g1.dispose(); } }); }); }
  return () => { for (const e of edits) e(); if (S.hairObjs) S.hairObjs = S.hairObjs.filter((x) => !(objs || []).includes(x)); };
}
// the base game's hair caps: close the gap between the hair shell and the head on every side
export function snugBaseHair(model, opt = {}) {
  const P = model.parts || {}; if (!P.head || !P.hairPhys) return () => {}; const F = measure(model, opt.app || {}), H = F.head, hc = H.c, edits = [];
  P.head.updateMatrixWorld(true); const Hi = mInv(elOf(P.head).slice());
  P.hairPhys.traverse((m) => { if (!m.isMesh || !m.geometry || !m.geometry.attributes.position || (m.material && m.material.side === 1)) return; const Mx = mMul(Hi, elOf(m).slice()), Mi = mInv(Mx), pa0 = m.geometry.attributes.position; let g1 = null;
    for (let i = 0; i < pa0.count; i++) { const p = mAp(Mx, pa0.getX(i), pa0.getY(i), pa0.getZ(i)); if (p[1] < H.bb[1] + 0.02 || p[1] > H.bb[4] - 0.01) continue; const a = Math.atan2(p[0] - hc[0], -(p[2] - hc[2])), r = Math.hypot(p[0] - hc[0], p[2] - hc[2]), e = cylAt(H.cyl, a, p[1]);
      if (!(e > 0.05)) continue; const d = r - e; if (d <= 0.014 || d > 0.07) continue; const nr = e + 0.012 + (d - 0.014) * 0.3, k = nr / r;
      if (!g1) g1 = m.geometry.clone(); const q = mAp(Mi, hc[0] + (p[0] - hc[0]) * k, p[1], hc[2] + (p[2] - hc[2]) * k); g1.attributes.position.setXYZ(i, q[0], q[1], q[2]); }
    if (g1) { g1.attributes.position.needsUpdate = true; g1.computeVertexNormals(); g1.computeBoundingSphere(); const g0 = m.geometry; m.geometry = g1; edits.push(() => { if (m.geometry === g1) { m.geometry = g0; g1.dispose && g1.dispose(); } }); } });
  return () => { for (const e of edits) e(); };
}

/* ================================================================ equipment registry + transformations */
// eq entries: { kind: "cloak" | "mask" | "band", hide(), show() } of what the player has EQUIPPED (not the modes' own coats)
function reg(model, h, eq = true) { const S = stateOf(model); (S.eq || (S.eq = [])).push(h); h.equip = eq; }
function unreg(model, h) { const S = stateOf(model); if (S.eq) S.eq = S.eq.filter((e) => e !== h); }
export function tagCloak(model, h) {
  if (!h || !h.objs) return h; const S = stateOf(model), objs = h.objs, P = model.parts || {};
  const e = { kind: "cloak", equip: true, h, on: true, hide() { if (!e.on) return; e.on = false; for (const o of objs) { o.userData.ux83vis = o.visible; o.visible = false; } if (P.cloak && P.cloak.visible) { P.cloak.visible = false; e.base = true; } },
    show() { if (e.on) return; e.on = true; for (const o of objs) o.visible = o.userData.ux83vis !== false; if (e.base && P.cloak) { P.cloak.visible = true; e.base = false; } }, dead: false };
  const rm = h.remove; h.remove = function () { e.dead = true; unreg(model, e); return rm.apply(h, arguments); };
  reg(model, e); if (S.tf) e.hide(); return h;
}
// is this Powers (local) or synced copy (remote) in a transformation?
export function tfOf(pw) {
  if (!pw) return false; try { if (pw.cloak || pw.form || pw.sageT > 0 || pw.gate > 0) return true; } catch (e) {} return false;
}
function localExtra() { try { const g = W.SL && W.SL.game; if (!g) return false; if (g.fb && typeof g.fb.on === "function" && g.fb.on()) return true; const c = g.cel; if (c && c.godT > 0) return true; } catch (e) {} return false; }
// hide (true) / show (false) the equipped cloak, coat and mask of a model; saved equipment is never touched
export function setTransformed(model, on, why) {
  if (!model || !model.root) return; const S = stateOf(model); on = !!on; if (!!S.tf === on) return; S.tf = on; S.tfWhy = why || "";
  for (const e of S.eq || []) { if (!e.equip || e.dead || e.suspended) continue; try { on ? e.hide() : e.show(); } catch (x) { err(x); } }
  if (!on) refitBands(model);
}
export const TF = { installed: false, proto: null, calls: 0 };
export function installTransform(proto) {
  if (!proto || proto.__ux83tf || typeof proto.updateVisuals !== "function") return !!(proto && proto.__ux83tf);
  const ov = proto.updateVisuals; Object.defineProperty(proto, "__ux83tf", { value: { ov }, configurable: true });
  proto.updateVisuals = function (e) { const r = ov.apply(this, arguments); try { TF.calls++; const m = this.pl && this.pl.model; if (m && m.root) { checkBody(m); const g = W.SL && W.SL.game, local = !!(g && g.powers === this);
      const on = tfOf(this) || (local ? localExtra() : !!(m.root.userData.ux83tfx)); setTransformed(m, on, local ? "local" : "remote"); } } catch (x) { err(x); } return r; };
  TF.installed = true; TF.proto = proto; return true;
}
// remote players: their celestial god form / full beast arrive on the synced state, not on the Powers copy
export function remoteState(ent, t) { try { if (!ent || !ent.model || !ent.model.root) return; ent.model.root.userData.ux83tfx = !!(t && (t.gd || t.fb)); } catch (e) {} }
export function bootTransform() {
  let n = 0; const go = () => { n++; try { const g = W.SL && W.SL.game, pw = g && g.powers; if (pw && installTransform(Object.getPrototypeOf(pw))) return hookRemote(); } catch (e) { err(e); } if (n < 600 && W.setTimeout) W.setTimeout(go, 500); };
  const hookRemote = () => { let k = 0; const h = () => { k++; try { const g = W.SL && W.SL.game, ck = g && g.ck; if (ck && typeof ck.remote === "function") { if (!ck.remote.__ux83) { const o = ck.remote, f = function (e, t) { remoteState(e, t); return o.apply(this, arguments); }; for (const q of Object.keys(o)) if (q.startsWith("__")) f[q] = o[q]; f.__ux83 = 1; ck.remote = f; } } } catch (e) {} if (k < 400 && W.setTimeout) W.setTimeout(h, 1500); }; h(); };
  go();
}
// rebuild a model's creator pieces when its body changes under them (the mesh body arrives after the first build)
export function setRedo(model, fn) { const S = stateOf(model); S.redo = fn; S.bodyOn = !!model.root.userData.g3bodyOn; if (!S.redoHook) { S.redoHook = 1; addTick(model, { tick() { checkBody(model); } }); } }
export function checkBody(model) { const S = model.root.userData.ux83s; if (!S || !S.redo || S.inRedo) return; const on = !!model.root.userData.g3bodyOn; if (S.bodyOn === on) return; S.bodyOn = on; const f = S.redo; S.redo = null; stats.refits++;
  const keepTf = S.tf; S.tf = false; for (const e of [...(S.eq || [])]) if (e.kind === "band" && e.remove) {} try { f(); } catch (e) { err(e); } if (keepTf) { S.tf = false; setTransformed(model, true, S.tfWhy); } }
