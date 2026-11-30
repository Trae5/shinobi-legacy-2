/* ux98.js (up98) - Shinobi Legacy: Remastered. Soul Society bone fragments + the Fierce Visage face.
   Soul Society world only (Bleach world, body.bwOn):
   - Soul Society: Bone Jaw Fragment   a full lower jaw of hollow bone, cheek to cheek, a row of 12 sharp teeth and a
                                        pointed chin. Passive: +5% melee damage, +3% damage reduction.
   - Soul Society: Bone Cheek Fragment  one cheek and jaw (left or right) with jagged teeth at the mouth corner.
                                        Passive: +4% move speed, +3% melee damage.
   - Soul Society: Fierce Visage        a face option: fierce eyes, markings in a colour of your choice (teal by
                                        default) and a wide grin. Cosmetic only.
   One fragment at a time (one slot, so no stacking). The bonus stays while the fragment is only hidden by a
   transformation (Bankai); a full mask worn over it makes it count as unequipped (no bonus, not drawn).
   Fitting: the head is measured (front depth map of the skin, hair left out) in the head's own frame, so the bone
   sits flush on every head (box / classic / mesh body, every build and face) and follows the head as it turns.
   Storage: profile.ux98 { own, frag, side, face, col } (additive) + profile.appearance.ux98 = "<frag>.<face>.<col>"
   so other players see it. Unlock: there is no Soul Society cosmetic shop, so they are granted from the owner panel
   (Items tab, "Soul Society cosmetics"); no prices. Nothing is added to the Shinobi item list, shop or creator. */
import { ctxOf, piece, hexN, mix, shade } from "./ux_geo.js?v=up75";

const W = typeof window !== "undefined" ? window : globalThis;
export const VERSION = "up98";
export const CAP = { melee: 0.05, dr: 0.03, speed: 0.04 };       // hard caps on what any fragment can give
export const DEF_COL = "#2ad4c4";
export const COLS = ["#2ad4c4", "#e0313a", "#e8b53a", "#9a5cf0", "#f2f2f2", "#3a8cff"];
const PFX = "Soul Society: ";
export const ITEMS = {
  ss_bonejaw: { id: "ss_bonejaw", slot: "frag", name: PFX + "Bone Jaw Fragment", desc: "A full lower jaw of hollow bone, cheek to cheek, with a row of sharp teeth.", buff: { melee: 0.05, dr: 0.03 }, code: "j" },
  ss_bonecheek: { id: "ss_bonecheek", slot: "frag", sides: 1, name: PFX + "Bone Cheek Fragment", desc: "A shard of hollow bone over one cheek and jaw, with jagged teeth.", buff: { speed: 0.04, melee: 0.03 }, code: "c" },
  ss_fierce: { id: "ss_fierce", slot: "face", name: PFX + "Fierce Visage", desc: "Fierce eyes with markings and a wide grin. Pick the marking colour.", buff: null, code: "f" },
};
export const isOurs = (id) => Object.prototype.hasOwnProperty.call(ITEMS, id);
const ZERO = Object.freeze({ melee: 0, dr: 0, speed: 0 });

/* ---------------------------------------------------------------- state */
const colOk = (c) => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c);
export function stateOf(p) {
  const u = p && p.ux98 && typeof p.ux98 === "object" ? p.ux98 : {}, own = {};
  if (u.own && typeof u.own === "object") for (const k of Object.keys(u.own)) if (isOurs(k) && u.own[k]) own[k] = 1;
  const frag = typeof u.frag === "string" && ITEMS[u.frag] && ITEMS[u.frag].slot === "frag" ? u.frag : "";
  const face = typeof u.face === "string" && ITEMS[u.face] && ITEMS[u.face].slot === "face" ? u.face : "";
  return { own, frag, side: u.side === "R" ? "R" : "L", face, col: colOk(u.col) ? u.col.toLowerCase() : DEF_COL };
}
function write(p, st) { p.ux98 = { own: { ...st.own }, frag: st.frag, side: st.side, face: st.face, col: st.col }; const c = codeOf(st);
  if (p.appearance && typeof p.appearance === "object") { if (c) p.appearance.ux98 = c; else delete p.appearance.ux98; } return c; }
// "<frag>.<face>.<col>" frag: j | cL | cR | "" ; face: f | ""
export function codeOf(st) {
  if (!st) return ""; const fr = st.frag && st.own[st.frag] ? (st.frag === "ss_bonejaw" ? "j" : "c" + (st.side === "R" ? "R" : "L")) : "";
  const fc = st.face && st.own[st.face] ? "f" : ""; if (!fr && !fc) return ""; return fr + "." + fc + "." + (colOk(st.col) ? st.col : DEF_COL).slice(1).toLowerCase();
}
export function parseCode(c) {
  const m = typeof c === "string" && /^(j|cL|cR|)\.(f|)\.([0-9a-f]{6})$/.exec(c); if (!m || (!m[1] && !m[2])) return null;
  return { frag: m[1] === "j" ? "jaw" : m[1] ? "cheek" : "", side: m[1] === "cR" ? "R" : "L", face: !!m[2], col: parseInt(m[3], 16) };
}
// the passive: Soul Society only, one fragment, nothing under a full mask, capped
export function buffOf(st, env = {}) {
  if (!st || !env.bw || env.fullMask) return ZERO; const it = ITEMS[st.frag]; if (!it || it.slot !== "frag" || !st.own[st.frag] || !it.buff) return ZERO;
  const c = (k) => Math.max(0, Math.min(CAP[k], +it.buff[k] || 0)); return { melee: c("melee"), dr: c("dr"), speed: c("speed") };
}
const pc = (x) => Math.round(x * 100) + "%";
export function bonusText(id) {
  const it = ITEMS[id]; if (!it) return ""; if (!it.buff) return "Cosmetic only (no bonus).";
  const b = it.buff, L = []; if (b.melee) L.push("+" + pc(b.melee) + " melee damage"); if (b.speed) L.push("+" + pc(b.speed) + " move speed"); if (b.dr) L.push("+" + pc(b.dr) + " damage reduction");
  return "Bonus (Soul Society only): " + L.join(", ") + ". One fragment at a time. A full mask over it counts as unequipped (no bonus).";
}
export const tipOf = (id) => { const it = ITEMS[id]; return it ? it.name + "\n" + it.desc + "\n" + bonusText(id) : ""; };

/* ---------------------------------------------------------------- environment */
const profile = () => (W.SL && (W.SL.profile || (W.SL.game && W.SL.game.profile))) || null;
export const isBW = () => { try { if (W.document && W.document.body && W.document.body.classList && W.document.body.classList.contains("bwOn")) return true; } catch (e) {} return !!(W.SL && W.SL.bw && W.SL.bw.active); };
const save = () => { try { W.SL && W.SL.saveNow ? W.SL.saveNow(false) : W.__SL2saveProfile && W.__SL2saveProfile(); } catch (e) {} };
export const say = (text) => toast(text);
const toast = (text) => { if (!isBW()) return; try { const c = ctxOf(), b = (c && c.bus) || (W.SL && W.SL.bus); b && b.emit && b.emit("toast", { text }); } catch (e) {} };
const localModel = () => { try { const g = W.SL && W.SL.game; return (g && g.player && g.player.model) || (W.__sr && W.__sr.sr && W.__sr.sr.A && W.__sr.sr.A.model) || null; } catch (e) { return null; } };
const localTf = () => { try { return !!(W.__sr && W.__sr.sr && W.__sr.sr.bk); } catch (e) { return false; } };

/* ---------------------------------------------------------------- head measurement */
const LIN = (x) => x < 0.04045 ? x * 0.0773993808 : Math.pow(x * 0.9478672986 + 0.0521327014, 2.4);
const linOf = (c) => { let h; if (typeof c === "number") h = c; else { const s = String(c == null ? "" : c).replace("#", ""); h = /^[0-9a-fA-F]{6}$/.test(s) ? parseInt(s, 16) : -1; } if (h < 0) return null; return [LIN(((h >> 16) & 255) / 255), LIN(((h >> 8) & 255) / 255), LIN((h & 255) / 255)]; };
const cdist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
const visChain = (o, stop) => { for (let p = o; p && p !== stop; p = p.parent) if (p.visible === false) return false; return true; };
// local matrix chain o -> head, applied to a point (no Matrix4 needed: works on the game's THREE subset)
function chainOf(o, H) { const L = []; for (let p = o; p && p !== H; p = p.parent) { p.updateMatrix && p.updateMatrix(); L.push(p.matrix.elements); } return L; }
function apply(L, x, y, z) { for (const e of L) { const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; x = X; y = Y; z = Z; } return [x, y, z]; }
const mine = (o, H) => { for (let p = o; p && p !== H; p = p.parent) if (p.userData && (p.userData.cos || p.userData.ux98)) return true; return false; };
const FCACHE = new Map();
export const C = 0.01;
export function measure(model, app = {}) {
  const H = model && model.parts && model.parts.head; if (!H) return null;
  const meshes = []; H.traverse((o) => { if (!o.isMesh || mine(o, H) || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
    const mt = o.material; if (mt && mt.side === 1 /* BackSide: outline shells */) return; if (o.name && /hair/i.test(o.name)) return; meshes.push(o); });
  if (!meshes.length) return null;
  const style = model.root && model.root.userData.g3bodyOn ? "mesh" : (app.style || "classic");
  const hair = linOf(app.hair != null ? app.hair : "#222222"), skin = linOf(app.skin != null ? app.skin : "#e8c3a0"), split = hair && skin && cdist(hair, skin) > 0.12;
  let key = "h" + meshes.map((o) => o.geometry.uuid + ":" + o.geometry.attributes.position.count + ":" + chainOf(o, H).map((e) => Array.from(e, (v) => v.toFixed(3)).join(" ")).join("/")).join(",") + "|" + style + "|" + (split ? hair.map((v) => v.toFixed(3)).join(",") : "-");
  const TPk = model.parts.torso ? model.parts.torso.children.filter((o) => o.isMesh && o.geometry).map((o) => o.geometry.uuid + Array.from((o.updateMatrix(), o.matrix.elements), (v) => v.toFixed(3)).join(" ")).join(",") + Array.from((H.updateMatrix(), H.matrix.elements), (v) => v.toFixed(3)).join(" ") : "";
  key += "|" + TPk; let F = FCACHE.get(key); if (F) return F;
  const grid = new Map(), K = (ix, iy) => (ix + 200) * 1000 + (iy + 200), pts = [];
  // hair is only left out away from the face core (mouth, brows and pupils are dark too): the fringe, the sides, the top
  let by0 = 9, by1 = -9; for (const o of meshes) { const L = chainOf(o, H), P = o.geometry.attributes.position; for (let i = 0; i < P.count; i += 7) { const y = apply(L, P.getX(i), P.getY(i), P.getZ(i))[1]; if (y < by0) by0 = y; if (y > by1) by1 = y; } }
  const eyeG = style === "blocky" ? 0.065 : style === "classic" ? 0.072 : by0 + 0.47 * (by1 - by0), core = (x, y) => y < eyeG + 0.07 && Math.abs(x) < 0.17;
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9, z0 = 9, z1 = -9;
  for (const o of meshes) {
    const L = chainOf(o, H), P = o.geometry.attributes.position, CA = o.geometry.attributes.color, I = o.geometry.index, n = I ? I.count : P.count;
    const mc = o.material && o.material.color ? [o.material.color.r, o.material.color.g, o.material.color.b] : null;
    if (!CA && split && mc && cdist(mc, hair) < 0.06) continue;                     // a plain hair mesh (box heads)
    const V = (i) => apply(L, P.getX(i), P.getY(i), P.getZ(i));
    for (let t = 0; t + 2 < n; t += 3) {
      const ia = I ? I.getX(t) : t, ib = I ? I.getX(t + 1) : t + 1, ic = I ? I.getX(t + 2) : t + 2;
      const A = V(ia), B = V(ib), Cc = V(ic);
      if (CA && split && !core((A[0] + B[0] + Cc[0]) / 3, (A[1] + B[1] + Cc[1]) / 3)) { const cc = [(CA.getX(ia) + CA.getX(ib) + CA.getX(ic)) / 3, (CA.getY(ia) + CA.getY(ib) + CA.getY(ic)) / 3, (CA.getZ(ia) + CA.getZ(ib) + CA.getZ(ic)) / 3];
        const s = (cc[0] + cc[1] + cc[2]) / 3, hs = (hair[0] + hair[1] + hair[2]) / 3 || 1e-3;             // tinted hair keeps the hue
        if (cdist(cc, hair) < 0.05 || (s > 1e-3 && cdist(cc.map((v) => v / s), hair.map((v) => v / hs)) < 0.12 && cdist(cc.map((v) => v / s), skin.map((v) => v / ((skin[0] + skin[1] + skin[2]) / 3))) > 0.25)) continue; }
      const e1 = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), e2 = Math.hypot(B[0] - Cc[0], B[1] - Cc[1], B[2] - Cc[2]), e3 = Math.hypot(A[0] - Cc[0], A[1] - Cc[1], A[2] - Cc[2]);
      const ns = Math.max(2, Math.min(64, Math.ceil(Math.max(e1, e2, e3) / (C * 0.6))));            // dense enough for every 1 cm cell
      for (let u = 0; u <= ns; u++) for (let v = 0; u + v <= ns; v++) { const a = u / ns, b = v / ns, c = 1 - a - b, x = A[0] * a + B[0] * b + Cc[0] * c, y = A[1] * a + B[1] * b + Cc[1] * c, z = A[2] * a + B[2] * b + Cc[2] * c;
        const k = K(Math.floor(x / C), Math.floor(y / C)), g = grid.get(k); if (g === undefined || z > g) grid.set(k, z); pts.push(x, y, z);
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    }
  }
  if (!pts.length) return null;
  const zc = (z0 + z1) / 2, rz = (z1 - z0) / 2, hw = (x1 - x0) / 2, cx = (x0 + x1) / 2;
  // the neck / collar under the head (torso meshes, in the head's frame): the bone never reaches down into it
  // per 1 cm column and 1 cm depth slice: the highest torso point (only what is in front of the head's centre)
  const tTop = new Map(), TP = model.parts.torso; let tkey = ""; const addT = (x, y, z) => { const k = Math.floor(x / C) * 1000 + Math.floor(z / C) + 500, t = tTop.get(k); if (t === undefined || y > t) tTop.set(k, y); };
  if (TP) for (const o of TP.children) { if (!o.isMesh || o === H || !o.geometry || !o.geometry.attributes.position || (o.material && o.material.side === 1)) continue;
    const L = [], P = o.geometry.attributes.position; o.updateMatrix(); L.push(o.matrix.elements); H.updateMatrix(); const hi = invAff(H.matrix.elements); tkey += o.geometry.uuid;
    for (let i = 0; i < P.count; i++) { let q = apply(L, P.getX(i), P.getY(i), P.getZ(i)); q = apply([hi], q[0], q[1], q[2]); if (q[1] < y0 - 0.25 || q[2] < zc) continue; addT(q[0], q[1], q[2]); }
    // the triangles' tops between vertices (big flat collars): sample edges too
    const I = o.geometry.index, n = I ? I.count : P.count;
    for (let t = 0; t + 2 < n; t += 3) { const ids = [I ? I.getX(t) : t, I ? I.getX(t + 1) : t + 1, I ? I.getX(t + 2) : t + 2], Q = ids.map((k) => apply([hi], ...apply(L, P.getX(k), P.getY(k), P.getZ(k))));
      if (Math.max(Q[0][1], Q[1][1], Q[2][1]) < y0 - 0.25) continue;
      for (let u = 0; u <= 8; u++) for (let v = 0; u + v <= 8; v++) { const a = u / 8, bb = v / 8, c = 1 - a - bb, x = Q[0][0] * a + Q[1][0] * bb + Q[2][0] * c, y = Q[0][1] * a + Q[1][1] * bb + Q[2][1] * c, z = Q[0][2] * a + Q[1][2] * bb + Q[2][2] * c;
        if (z < zc) continue; addT(x, y, z); } } }
  const rows = new Map(); for (let i = 0; i < pts.length; i += 3) if (pts[i + 2] > zc + 0.15 * rz) { const iy = Math.floor(pts[i + 1] / C), r = rows.get(iy) || 0, ax = Math.abs(pts[i] - cx); if (ax > r) rows.set(iy, ax); }
  const raw = (x, y) => { const ix = Math.floor(x / C), iy = Math.floor(y / C); let g = grid.get(K(ix, iy)); if (g !== undefined) return g;
    let best; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = grid.get(K(ix + dx, iy + dy)); if (q !== undefined && (best === undefined || q > best)) best = q; } return best; };
  // front depth, filled: below the chin the plate drops straight down from the chin front; past the side, from the side
  // dilated a hair (1.5 mm), so a vertex on a cell edge at a step (a square chin, the nose) takes the higher side and never sinks in
  const rawD = (x, y) => { let m; for (const dx of [-0.0015, 0, 0.0015]) for (const dy of [-0.0015, 0, 0.0015]) { const v = raw(x + dx, y + dy); if (v !== undefined && (m === undefined || v > m)) m = v; } return m; };
  const front = (x, y) => { let d = rawD(x, y); if (d !== undefined) return d; for (let k = 1; k <= 14; k++) { d = raw(x, y + k * C); if (d !== undefined) return d; }
    for (let k = 1; k <= 12; k++) { d = raw(x - Math.sign(x - cx) * k * C, y); if (d !== undefined) return d; } return zc; };
  let eyeX, eyeY, mouthY;
  if (style === "blocky") { eyeX = 0.1; eyeY = 0.065; mouthY = -0.075; } else if (style === "classic") { eyeX = 0.095; eyeY = 0.072; mouthY = -0.07; }
  else { const h = y1 - y0; eyeX = hw * 0.42; eyeY = y0 + 0.47 * h; mouthY = y0 + 0.2 * h; }
  const frontish = (x, y) => { const d = raw(x, y); return d !== undefined && d > zc + 0.3 * rz; };
  // highest torso point near column x that is not well behind depth z (the bone's back there)
  const neckTop = (x, z) => { let t = -9; const ix = Math.floor(x / C), iz = Math.floor((z - 0.012) / C); for (const d of [-2, -1, 0, 1, 2]) for (let k = iz; k < iz + 40; k++) { const v = tTop.get((ix + d) * 1000 + k + 500); if (v !== undefined && v > t) t = v; } return t; };
  const chinY = (x) => { let y = mouthY, last = mouthY; for (let k = 0; k < 40; k++) { y -= C; if (!frontish(x, y)) break; last = y; } return last; };
  const halfW = (y) => { const r = rows.get(Math.floor(y / C)); return r || hw * 0.9; };
  F = { key: FCACHE.size + ":" + key.length + ":" + style, style, cx, eyeX, eyeY, mouthY, zc, rz, hw, box: [x0, y0, z0, x1, y1, z1], raw, front, chinY, halfW, neckTop, z: (x, y, off) => front(x, y) + off };
  F.key = "f" + hashS(key); if (FCACHE.size > 48) FCACHE.delete(FCACHE.keys().next().value); FCACHE.set(key, F); return F;
}
// inverse of an affine 4x4 (column-major, three.js order)
function invAff(e) { const a = e[0], b = e[1], c = e[2], d = e[4], f = e[5], g = e[6], h = e[8], i = e[9], j = e[10], det = a * (f * j - g * i) - d * (b * j - c * i) + h * (b * g - c * f) || 1e-9;
  const m = [(f * j - g * i) / det, (c * i - b * j) / det, (b * g - c * f) / det, 0, (g * h - d * j) / det, (a * j - c * h) / det, (c * d - a * g) / det, 0, (d * i - f * h) / det, (b * h - a * i) / det, (a * f - b * d) / det, 0, 0, 0, 0, 1];
  const tx = e[12], ty = e[13], tz = e[14]; m[12] = -(m[0] * tx + m[4] * ty + m[8] * tz); m[13] = -(m[1] * tx + m[5] * ty + m[9] * tz); m[14] = -(m[2] * tx + m[6] * ty + m[10] * tz); return m; }
function hashS(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

/* ---------------------------------------------------------------- geometry */
const BONE = 0xe8e2d2, HATCH = 0xbfb6a3, HATCH2 = 0xa59c88, INK = 0x26221e, CRACK = 0x4a4238, TOOTH = 0xf4f0e6, BACK = 0x8a8272, SHADE = 0xcfc7b4;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// a triangle whose face points along hint (front = [0,0,1], back = [0,0,-1], or any outward direction)
function ot(b, c, p, q, r, hint) { const n = crs(sub(q, p), sub(r, p)); if (n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0) b.t(c, p, r, q); else b.t(c, p, q, r); }
function oq(b, c, p, q, r, s, hint) { ot(b, c, p, q, r, hint); ot(b, c, p, r, s, hint); }
const FR = [0, 0, 1], BK = [0, 0, -1];
// a band surface over the face: N columns x nv rows, XY(j, i) -> [x, y] (x ascending with j); front, back, rims
function band(b, F, N, nv, XY, o) {
  const P = (q, off) => [q[0], q[1], F.z(q[0], q[1], off)];
  for (let j = 0; j < N; j++) for (let i = 0; i < nv; i++) {
    const a = XY(j, i), c = XY(j + 1, i), d = XY(j + 1, i + 1), e = XY(j, i + 1), col = o.col(j, i, N, nv);
    oq(b, col, P(a, o.f), P(c, o.f), P(d, o.f), P(e, o.f), FR); oq(b, BACK, P(a, o.k), P(c, o.k), P(d, o.k), P(e, o.k), BK); }
  for (let j = 0; j < N; j++) for (const [i, up] of [[0, -1], [nv, 1]]) { const a = XY(j, i), c = XY(j + 1, i);   // top and bottom rims (the ink edge)
    oq(b, INK, P(a, o.f), P(c, o.f), P(c, o.k), P(a, o.k), [0, up, 0.3]); }
  for (const [j, sd] of [[0, -1], [N, 1]]) for (let i = 0; i < nv; i++) { const a = XY(j, i), c = XY(j, i + 1);   // side rims
    oq(b, INK, P(a, o.f), P(c, o.f), P(c, o.k), P(a, o.k), [sd, 0, 0.2]); }
  // ink outline on the front along the bottom and both ends (the top edge is outlined by the teeth)
  const line = []; for (let i = nv; i > 0; i--) line.push(XY(0, i)); for (let j = 0; j <= N; j++) line.push(XY(j, 0)); for (let i = 1; i <= nv; i++) line.push(XY(N, i));
  ribbon(b, F, line, 0.0055, o.f + 0.0012, INK);
}
// procedural hatching: regular diagonal strokes, a cross-hatch near the bottom edge, a shaded lower rim (an inked bone look;
// the browser adds a fine canvas hatch texture on top)
function hatch(seed) { return (j, i, N, nv) => {
  if (i === 0) return SHADE;
  if ((j + i + seed) % 4 === 0 && i < nv - 1) return HATCH; if (i <= nv / 3 && (j - i + 40 + seed) % 4 === 0) return HATCH2; return BONE; }; }
function ribbon(b, F, pts, w, off, col) {
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], c = pts[i + 1], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
    const P = (x, y) => [x, y, F.z(x, y, off)]; oq(b, col, P(a[0] - nx, a[1] - ny), P(c[0] - nx, c[1] - ny), P(c[0] + nx, c[1] + ny), P(a[0] + nx, a[1] + ny), FR); }
}
// one tooth: base p..q on the edge, tip t; front off f, back off k, ink sides
function tooth(b, F, p, q, t, f, k) {
  const P = (v, off) => [v[0], v[1], F.z(v[0], v[1], off)];
  ot(b, TOOTH, P(p, f), P(q, f), P(t, f + 0.003), FR); ot(b, BACK, P(p, k), P(q, k), P(t, k), BK);
  const mx = (p[0] + q[0] + t[0]) / 3, my = (p[1] + q[1] + t[1]) / 3;
  for (const [a, c] of [[p, t], [t, q]]) { const ox = (a[0] + c[0]) / 2 - mx, oy = (a[1] + c[1]) / 2 - my; oq(b, INK, P(a, a === t ? f + 0.003 : f), P(c, c === t ? f + 0.003 : f), P(c, k), P(a, k), [ox, oy, 0.2]); }
}
export const OFF = { front: 0.021, back: 0.007, tooth: 0.023 };
export function jawGeo(b, F) {
  const y1 = F.mouthY - 0.014, xw = Math.max(F.halfW(y1), F.halfW((y1 + F.chinY(F.cx)) / 2)) * 0.96, N = 26, nv = 7;
  const top = (x) => y1 + 0.045 * Math.pow(Math.abs(x - F.cx) / xw, 2.2);
  const c0 = F.chinY(F.cx), bot = (x) => Math.max(c0 - 0.034, F.neckTop(x, F.front(x, c0 - 0.03)) + 0.008, Math.min(top(x) - 0.035, F.chinY(x) - 0.008 - 0.028 * Math.pow(Math.max(0, 1 - Math.abs(x - F.cx) / 0.11), 1.3)));
  // each column hangs from its top-edge x; lower down it narrows with the face (never past the side of the head)
  const XY = (j, i) => { const u = (2 * j) / N - 1, xt = F.cx + u * xw, y = bot(xt) + (top(xt) - bot(xt)) * (i / nv); return [F.cx + u * Math.min(xw, F.halfW(y) * 0.96), y]; };
  band(b, F, N, nv, XY, { f: OFF.front, k: OFF.back, col: hatch(0) });
  // 12 teeth across the middle of the top edge (taller at the centre)
  const X = xw * 0.62, KT = 12;
  for (let k = 0; k < KT; k++) { const xa = F.cx - X + (2 * X * k) / KT, xb = F.cx - X + (2 * X * (k + 1)) / KT, xm = (xa + xb) / 2, h = 0.036 * (1 - 0.4 * ((xm - F.cx) / X) ** 2);
    tooth(b, F, [xa, top(xa) - 0.002], [xb, top(xb) - 0.002], [xm, top(xm) + h], OFF.tooth, OFF.back + 0.002); }
  // cracks
  const cx = F.cx, yb = bot(cx + xw * 0.4);
  ribbon(b, F, [[cx + xw * 0.42, top(cx + xw * 0.42)], [cx + xw * 0.36, (top(cx) + yb) / 2 + 0.01], [cx + xw * 0.44, (top(cx) + yb) / 2 - 0.012], [cx + xw * 0.38, yb + 0.01]], 0.005, OFF.front + 0.0015, CRACK);
  ribbon(b, F, [[cx - xw * 0.2, bot(cx - xw * 0.2) + 0.002], [cx - xw * 0.25, bot(cx - xw * 0.2) + 0.022], [cx - xw * 0.19, bot(cx - xw * 0.2) + 0.036]], 0.004, OFF.front + 0.0015, CRACK);
  return { xw, y1 };
}
export function cheekGeo(b, F, side) {
  const s = side === "R" ? -1 : 1, x0 = 0.05, xw = F.halfW(F.mouthY) * 0.96, N = 12, nv = 6;       // L = the character's left = +x
  const uOf = (x) => Math.max(0, Math.min(1, (Math.abs(x - F.cx) - x0) / (xw - x0)));
  const top = (x) => F.mouthY + 0.02 + (F.eyeY - 0.06 - F.mouthY - 0.02) * Math.pow(uOf(x), 0.6);
  const bot = (x) => Math.max(F.neckTop(x, F.front(x, F.chinY(x) - 0.012)) + 0.008, Math.min(top(x) - 0.035, F.chinY(x) - 0.012));
  const XY = (j, i) => { const u = s > 0 ? j / N : 1 - j / N, xt = F.cx + s * (x0 + (xw - x0) * u), y = bot(xt) + (top(xt) - bot(xt)) * (i / nv), w = Math.min(xw, F.halfW(y) * 0.96);
    return [F.cx + s * (x0 + Math.max(0, w - x0) * u), y]; };
  band(b, F, N, nv, XY, { f: OFF.front, k: OFF.back, col: hatch(2) });
  // jagged teeth on the mouth side (pointing in) and broken spikes along the top edge
  const xi = F.cx + s * x0, ya = bot(xi), yb = top(xi), KT = 4;
  for (let k = 0; k < KT; k++) { const p = ya + ((yb - ya) * k) / KT, q = ya + ((yb - ya) * (k + 1)) / KT, h = 0.026 * (k % 2 ? 0.8 : 1);
    tooth(b, F, [xi, p], [xi, q], [xi - s * h, (p + q) / 2], OFF.tooth, OFF.back + 0.002); }
  for (const u of [0.3, 0.55, 0.78]) { const xa = F.cx + s * (x0 + (xw - x0) * (u - 0.07)), xb = F.cx + s * (x0 + (xw - x0) * (u + 0.07)), xm = (xa + xb) / 2;
    tooth(b, F, [xa, top(xa) - 0.002], [xb, top(xb) - 0.002], [xm + s * 0.006, top(xm) + 0.022], OFF.tooth, OFF.back + 0.002); }
  ribbon(b, F, [[F.cx + s * (x0 + (xw - x0) * 0.45), top(F.cx + s * (x0 + (xw - x0) * 0.45))], [F.cx + s * (x0 + (xw - x0) * 0.5), F.mouthY], [F.cx + s * (x0 + (xw - x0) * 0.42), bot(F.cx + s * (x0 + (xw - x0) * 0.42)) + 0.012]], 0.004, OFF.front + 0.0015, CRACK);
  return { xw };
}
// polygon fan at an offset over the face
function fan(b, F, pts, off, col) { let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= pts.length; cy /= pts.length;
  const P = (x, y) => [x, y, F.z(x, y, off)]; for (let i = 0; i < pts.length; i++) { const a = pts[i], c = pts[(i + 1) % pts.length]; ot(b, col, P(cx, cy), P(a[0], a[1]), P(c[0], c[1]), FR); } }
const scaleAbout = (pts, k) => { let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= pts.length; cy /= pts.length; return pts.map((p) => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]); };
export const DOFF = { ink: 0.0045, fill: 0.0055, top: 0.0065, pupil: 0.0075 };
export function faceGeo(b, F, col) {
  const k = F.eyeX / 0.1, E = [[-0.046, -0.01], [-0.022, 0.014], [0.026, 0.022], [0.052, 0.012], [0.03, -0.012], [-0.018, -0.016]];
  for (const e of [-1, 1]) {
    const cx = F.cx + e * F.eyeX, cy = F.eyeY, M = (u, v) => [cx + e * u * k, cy + v * k], eye = E.map(([u, v]) => M(u, v));
    fan(b, F, scaleAbout(eye, 1.3), DOFF.ink, INK); fan(b, F, eye, DOFF.fill, 0xf4f1e8);
    const ic = M(-0.004, 0.003), ir = 0.012 * k, iris = []; for (let a = 0; a < 6; a++) iris.push([ic[0] + Math.cos(a * Math.PI / 3) * ir, ic[1] + Math.sin(a * Math.PI / 3) * ir]);
    fan(b, F, iris, DOFF.top, col); fan(b, F, [[ic[0] - 0.002 * k, ic[1] - 0.01 * k], [ic[0] + 0.002 * k, ic[1] - 0.01 * k], [ic[0] + 0.002 * k, ic[1] + 0.01 * k], [ic[0] - 0.002 * k, ic[1] + 0.01 * k]], DOFF.pupil, 0x0c0a0c);
    ribbon(b, F, [M(-0.05, 0.032), M(0.0, 0.046), M(0.056, 0.06)], 0.013 * k, DOFF.ink, INK);                                // angled brow
    const a = M(0.004, -0.03), c = M(0.014, -0.105);                                                                        // marking down the cheek
    fan(b, F, [[a[0] - 0.007 * k, a[1]], [a[0] + 0.007 * k, a[1]], [c[0] + 0.002 * k, c[1]], [c[0] - 0.002 * k, c[1]]], DOFF.fill, col);
    const f0 = M(0.05, 0.012), f1 = M(0.088, 0.03); fan(b, F, [[f0[0], f0[1] - 0.004 * k], [f0[0], f0[1] + 0.004 * k], [f1[0], f1[1] + 0.001 * k], [f1[0], f1[1] - 0.001 * k]], DOFF.fill, col);
  }
}
export function grinGeo(b, F) {
  const k = F.eyeX / 0.1, gw = 0.085 * k, n = 12, my = F.mouthY, P = (x, y, off) => [x, y, F.z(x, y, off)];
  const yt = (x) => my + 0.006 + 0.026 * ((x - F.cx) / gw) ** 2, yb = (x) => yt(x) - 0.026 * (1 - ((x - F.cx) / gw) ** 2) - 0.003, ym = (x) => (yt(x) + yb(x)) / 2;
  const outline = []; for (let j = 0; j <= n; j++) { const x = F.cx - gw + (2 * gw * j) / n; outline.push([x, yt(x) + 0.005]); } for (let j = n; j >= 0; j--) { const x = F.cx - gw + (2 * gw * j) / n; outline.push([x, yb(x) - 0.005]); }
  outline[0][0] -= 0.006; outline[n][0] += 0.006;
  for (let j = 0; j < n; j++) { const a = outline[j], c = outline[j + 1], d = outline[2 * n + 1 - (j + 1)], e = outline[2 * n + 1 - j]; oq(b, INK, P(a[0], a[1], DOFF.ink), P(c[0], c[1], DOFF.ink), P(d[0], d[1], DOFF.ink), P(e[0], e[1], DOFF.ink), FR); }
  for (let j = 0; j < n; j++) { const xa = F.cx - gw + (2 * gw * j) / n, xb = F.cx - gw + (2 * gw * (j + 1)) / n;
    oq(b, TOOTH, P(xa, ym(xa) + 0.0015, DOFF.fill), P(xb, ym(xb) + 0.0015, DOFF.fill), P(xb, yt(xb), DOFF.fill), P(xa, yt(xa), DOFF.fill), FR);
    oq(b, mix(TOOTH, INK, 0.12), P(xa, yb(xa), DOFF.fill), P(xb, yb(xb), DOFF.fill), P(xb, ym(xb) - 0.0015, DOFF.fill), P(xa, ym(xa) - 0.0015, DOFF.fill), FR);
    if (j) ribbon(b, F, [[xa, yb(xa)], [xa, yt(xa)]], 0.0024, DOFF.top, INK); }
  ribbon(b, F, Array.from({ length: n + 1 }, (_, j) => { const x = F.cx - gw + (2 * gw * j) / n; return [x, ym(x)]; }), 0.003, DOFF.top, INK);
}

/* ---------------------------------------------------------------- canvas bone texture (browser only) */
let HTEX = null; const MATS = new Map();
function hatchTex(T) {
  if (HTEX !== null) return HTEX; HTEX = false;
  try { const D = W.document; if (!D || !D.createElement || !T.CanvasTexture) return HTEX; const cv = D.createElement("canvas"); cv.width = cv.height = 128; const g = cv.getContext && cv.getContext("2d"); if (!g) return HTEX;
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "rgba(60,52,44,.35)"; g.lineWidth = 1.2;
    for (let i = -128; i < 256; i += 9) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke(); }
    g.strokeStyle = "rgba(60,52,44,.18)"; for (let i = -128; i < 256; i += 13) { g.beginPath(); g.moveTo(i, 128); g.lineTo(i + 128, 0); g.stroke(); }
    g.strokeStyle = "rgba(30,26,22,.55)"; g.lineWidth = 1; let x = 20, y = 0; g.beginPath(); g.moveTo(x, y); while (y < 128) { x += (Math.sin(y * 1.7) * 6); y += 9; g.lineTo(x, y); } g.stroke();
    const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping || 1000; HTEX = t; } catch (e) { HTEX = false; }
  return HTEX;
}
function texture(T, grp) {
  const tex = hatchTex(T); if (!tex) return; grp.traverse((o) => { if (!o.isMesh || o.userData.uxGlow) return; const g = o.geometry, P = g.attributes.position;
    if (!g.attributes.uv && P && P.constructor) { const a = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { a[i * 2] = P.getX(i) * 5 + 0.5; a[i * 2 + 1] = P.getY(i) * 5 + 0.5; } g.setAttribute("uv", new P.constructor(a, 2)); }
    let m = MATS.get(o.material); if (!m) { m = o.material.clone(); m.map = tex; m.needsUpdate = true; MATS.set(o.material, m); } o.material = m; });
}

/* ---------------------------------------------------------------- attach / visibility */
export function build(model, code, app = {}) {
  const c = parseCode(code), H = model && model.parts && model.parts.head, ctx = ctxOf(), T = ctx && ctx.T3; if (!c || !H || !T) return null;
  const F = measure(model, app); if (!F) return null;
  const root = new T.Group(); root.name = "g3:ux98"; root.userData.ux98 = 1; root.userData.cos = 1;
  const parts = {};
  if (c.frag === "jaw") parts.frag = piece("ux98|jaw|" + F.key, (b) => jawGeo(b, F));
  else if (c.frag === "cheek") parts.frag = piece("ux98|cheek" + c.side + "|" + F.key, (b) => cheekGeo(b, F, c.side));
  if (c.face) { parts.face = piece("ux98|face|" + F.key + "|" + c.col, (b) => faceGeo(b, F, c.col)); parts.grin = piece("ux98|grin|" + F.key, (b) => grinGeo(b, F)); }
  for (const [k, g] of Object.entries(parts)) { if (!g) continue; g.name = "ux98" + k[0].toUpperCase() + k.slice(1); g.userData.ux98 = 1; root.add(g); if (k === "frag") texture(T, g); }
  H.add(root); return { root, parts, F, code, frag: c.frag, side: c.side };
}
// masks on this head: "full" (eyes and mouth covered), "lower" (jaw/mouth only) or "none"
export function maskCover(model, F) {
  const H = model && model.parts && model.parts.head; if (!H || !F) return "none"; let out = "none";
  H.traverse((o) => { if (out === "full" || o === H) return; const u = o.userData || {}; if (u.ux98) return;
    const isMask = (typeof u.ux75 === "string" && u.ux75.startsWith("mask|")) || (o.name && /^uxMask$/.test(o.name)); if (!isMask || !visChain(o, H)) return;
    let bb = u.ux98bb; if (!bb) { bb = [9, -9]; o.traverse((m) => { if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return; const L = chainOf(m, H), P = m.geometry.attributes.position;
        for (let i = 0; i < P.count; i++) { const y = apply(L, P.getX(i), P.getY(i), P.getZ(i))[1]; if (y < bb[0]) bb[0] = y; if (y > bb[1]) bb[1] = y; } }); u.ux98bb = bb; }
    if (bb[1] > F.eyeY + 0.01 && bb[0] < F.mouthY) out = "full"; else if (bb[0] < F.mouthY + 0.01 && out === "none") out = "lower"; });
  return out;
}
export function update(model, code, app, opt = {}) {
  if (!model || !model.root) return null; const R = model.root.userData, body = !!R.g3bodyOn; let U = R.ux98m;
  const H = model.parts && model.parts.head;
  if (!U || U.code !== code || U.body !== body || (U.h && U.h.root.parent !== H)) {
    if (U && U.h && U.h.root.parent) U.h.root.parent.remove(U.h.root);
    U = R.ux98m = { code, body, h: code ? build(model, code, app) : null, app };
  }
  const h = U.h; if (!h) return U;
  const bw = opt.bw != null ? opt.bw : isBW(), cover = maskCover(model, h.F), tf = !!(opt.tf || R.ux98tf || (R.ux83s && R.ux83s.tf));
  h.root.visible = bw; U.cover = cover; U.tf = tf;
  if (h.parts.frag) h.parts.frag.visible = cover === "none" && !tf;
  if (h.parts.face) h.parts.face.visible = cover !== "full";
  if (h.parts.grin) h.parts.grin.visible = cover === "none";
  return U;
}

/* ---------------------------------------------------------------- the passive in play */
let BUF = { t: -1, v: ZERO };
export function fullMaskNow() {
  const m = localModel(), U = m && m.root && m.root.userData.ux98m; if (U && U.h) return U.cover === "full";
  const p = profile(), a = p && p.appearance; return !!(a && ["anbu", "fox", "owl", "wrap"].includes(a.mask));
}
export function buffNow(force) {
  const now = Date.now(); if (!force && now - BUF.t < 200) return BUF.v;
  const p = profile(); BUF = { t: now, v: p ? buffOf(stateOf(p), { bw: isBW(), fullMask: fullMaskNow() }) : ZERO }; return BUF.v;
}
// game.js Oo (stats): Soul Society move speed (the Shinobi world never gets it: isBW() is false there)
export function statMod(r, n) { if (!r || !n || n !== profile()) return; const b = buffNow(); if (b.speed && isFinite(r.speed)) r.speed *= 1 + b.speed; }
// bw_sr3 combat: melee damage dealt by the player and damage the player takes
export function hitMod(t, e) {
  if (!e || !(e.dmg > 0)) return e; const b = buffNow(); if (!b.melee && !b.dr) return e;
  if (b.melee && e.kind === "melee" && e.from && e.from.isPlayer && !(t && t.isPlayer)) e = { ...e, dmg: e.dmg * (1 + b.melee) };
  if (b.dr && t && t.isPlayer && !(e.from && e.from.isPlayer)) e = { ...e, dmg: e.dmg * (1 - b.dr) };
  return e;
}
export function wrapHit(cb) {
  const pr = cb && Object.getPrototypeOf(cb); if (!pr || typeof pr.hit !== "function" || pr.hit.__ux98) return false;
  const o = pr.hit, f = function (t, e) { try { e = hitMod(t, e); } catch (x) {} return o.call(this, t, e); }; f.__ux98 = 1; f.__orig = o; pr.hit = f; return true;
}

/* ---------------------------------------------------------------- actions */
export function equip(p, ch = {}) {
  if (!p) return { ok: false, why: "No character" }; const st = stateOf(p);
  if ("frag" in ch) { const id = ch.frag || ""; if (id && (!ITEMS[id] || ITEMS[id].slot !== "frag")) return { ok: false, why: "Not a fragment" }; if (id && !st.own[id]) return { ok: false, why: "Locked" }; st.frag = id; }
  if ("side" in ch) st.side = ch.side === "R" ? "R" : "L";
  if ("face" in ch) { const id = ch.face || ""; if (id && (!ITEMS[id] || ITEMS[id].slot !== "face")) return { ok: false, why: "Not a face" }; if (id && !st.own[id]) return { ok: false, why: "Locked" }; st.face = id; }
  if ("col" in ch) { if (!colOk(ch.col)) return { ok: false, why: "Bad colour" }; st.col = ch.col.toLowerCase(); }
  const code = write(p, st); BUF.t = -1; return { ok: true, code, st };
}
export function grant(p, id, on = true) {
  if (!p || !isOurs(id)) return { ok: false, why: "Unknown item" }; const st = stateOf(p);
  if (on) st.own[id] = 1; else { delete st.own[id]; if (st.frag === id) st.frag = ""; if (st.face === id) st.face = ""; }
  const code = write(p, st); BUF.t = -1; return { ok: true, code, st };
}
const refresh = () => { try { const pl = W.SL && W.SL.game && W.SL.game.player; pl && pl.refreshStats && pl.refreshStats(false); } catch (e) {} };
function after(msg) { save(); BUF.t = -1; refresh(); tick(true); if (msg) toast(msg); }

/* ---------------------------------------------------------------- models registry */
const MODELS = new Map();   // model -> { app, at }
export function charWrap(prev) {
  const f = function (n, e, inner) { const m = prev.apply(this, arguments); try { if (m && m.root && !(e && e.npc)) { const code = n && typeof n.ux98 === "string" ? n.ux98 : "";
        MODELS.set(m, { app: { ...(n || {}) }, at: Date.now() }); if (MODELS.size > 80) MODELS.delete(MODELS.keys().next().value); if (code) update(m, code, n || {}); } } catch (x) { if (W.SL_DEBUG) console.warn("ux98", x); } return m; };
  for (const k of Object.keys(prev)) if (k.startsWith("__")) f[k] = prev[k]; f.__ux98 = 1; return f;
}
let lastSig = "";
export function tick(force) {
  const bw = isBW(), lm = localModel(), p = profile(), lcode = p ? codeOf(stateOf(p)) : "", now = Date.now();
  if (lm && lm.root) { if (!MODELS.has(lm)) MODELS.set(lm, { app: (p && p.appearance) || {}, at: now }); update(lm, lcode, (p && p.appearance) || {}, { bw, tf: localTf() }); }
  for (const [m, r] of MODELS) { if (m === lm) continue; if (!m.root || (!m.root.parent && now - r.at > 10000)) { MODELS.delete(m); continue; }
    const U = m.root.userData.ux98m; if (U || (r.app && r.app.ux98)) update(m, U ? U.code : r.app.ux98, r.app, { bw }); }
  const b = buffNow(true), sig = [bw, b.melee, b.dr, b.speed].join(","); if (sig !== lastSig || force) { if (lastSig && sig !== lastSig) refresh(); lastSig = sig; }
  try { const sr = W.__sr && W.__sr.sr; if (sr) { wrapHit(sr.cb); wrapHit(sr.cbW); wrapHit(sr.cbR); } } catch (e) {}
}

/* ---------------------------------------------------------------- Soul Society panel (bw only) + owner card */
let BTN = null, PANEL = null;
function css() { const D = W.document; if (!D || D.getElementById("ux98Css")) return; const s = D.createElement("style"); s.id = "ux98Css";
  s.textContent = "#ux98Btn{position:fixed;right:14px;bottom:calc(206px + env(safe-area-inset-bottom));z-index:40;width:46px;height:46px;border-radius:50%;border:2px solid #7ab8ff;background:rgba(14,18,30,.78);color:#e8e2d2;font:700 18px system-ui;display:none;align-items:center;justify-content:center;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent}body.touch #ux98Btn{bottom:auto;top:calc(178px + env(safe-area-inset-top));right:10px}" +
    "#ux98Pan{position:fixed;right:70px;bottom:calc(120px + env(safe-area-inset-bottom));z-index:41;background:rgba(10,16,30,.95);border:1px solid #3d6fb8;box-shadow:0 0 12px rgba(80,150,255,.35);clip-path:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px);padding:12px;color:#dde6f4;font:12px system-ui;width:260px;max-height:70vh;overflow:auto}body.touch #ux98Pan{bottom:auto;top:calc(110px + env(safe-area-inset-top))}" +
    "#ux98Pan b{display:block;margin:6px 0 4px;color:#e8c46a}#ux98Pan .it{border:1px solid #2a4066;padding:6px;margin:4px 0;cursor:pointer}#ux98Pan .it.on{border-color:#7ab8ff;background:rgba(60,110,200,.18)}#ux98Pan .it.lk{opacity:.45;cursor:default}#ux98Pan .it small{display:block;opacity:.8;margin-top:2px}" +
    "#ux98Pan .sw{display:inline-flex;width:24px;height:24px;margin:3px;border-radius:50%;border:2px solid transparent;cursor:pointer}#ux98Pan .sw.sel{border-color:#fff}#ux98Pan button{margin:4px 4px 0 0;background:#1a2a48;color:#dde6f4;border:1px solid #3d6fb8;padding:3px 8px;cursor:pointer}#ux98Pan button.on{background:#2d5296}";
  D.head.appendChild(s); }
function ui() { const D = W.document; if (!D || !D.body || BTN) return; css(); BTN = D.createElement("div"); BTN.id = "ux98Btn"; BTN.title = "Soul Society: Bone Fragments"; BTN.textContent = "骨"; BTN.onclick = () => openPanel(); D.body.appendChild(BTN); }
export function openPanel() {
  const D = W.document; if (!D || !D.body) return; if (PANEL) { PANEL.remove(); PANEL = null; return; } if (!isBW()) return; css();
  const p = profile(); if (!p) return; const st = stateOf(p); PANEL = D.createElement("div"); PANEL.id = "ux98Pan";
  const h = (t, c) => { const e = D.createElement(t); if (c) e.className = c; return e; }, redraw = () => { PANEL.remove(); PANEL = null; openPanel(); };
  const head = h("b"); head.textContent = "Soul Society: Bone Fragments"; PANEL.appendChild(head);
  const item = (id, on, pick) => { const it = ITEMS[id], d = h("div", "it" + (on ? " on" : "") + (st.own[id] ? "" : " lk")); d.title = tipOf(id) + (st.own[id] ? "" : "\nLocked: granted by the game owner.");
    d.textContent = it.name.replace(PFX, "") + (on ? " (equipped)" : ""); const sm = h("small"); sm.textContent = bonusText(id) + (st.own[id] ? "" : " Locked: granted by the game owner."); d.appendChild(sm);
    if (st.own[id]) d.onclick = pick; PANEL.appendChild(d); };
  const t1 = h("b"); t1.textContent = "Fragment (one at a time)"; PANEL.appendChild(t1);
  for (const id of ["ss_bonejaw", "ss_bonecheek"]) item(id, st.frag === id, () => { const r = equip(p, { frag: st.frag === id ? "" : id }); if (r.ok) { after(st.frag === id ? ITEMS[id].name + " removed" : ITEMS[id].name + " equipped"); redraw(); } });
  if (st.own.ss_bonecheek) { const row = h("div"); for (const [s, l] of [["L", "Left cheek"], ["R", "Right cheek"]]) { const b = h("button", st.side === s ? "on" : ""); b.textContent = l; b.onclick = () => { if (equip(p, { side: s }).ok) { after(""); redraw(); } }; row.appendChild(b); } PANEL.appendChild(row); }
  const t2 = h("b"); t2.textContent = "Face"; PANEL.appendChild(t2);
  item("ss_fierce", st.face === "ss_fierce", () => { const r = equip(p, { face: st.face === "ss_fierce" ? "" : "ss_fierce" }); if (r.ok) { after(st.face ? ITEMS.ss_fierce.name + " removed" : ITEMS.ss_fierce.name + " on"); redraw(); } });
  if (st.own.ss_fierce) { const row = h("div"); for (const c of COLS) { const s = h("span", "sw" + (st.col === c ? " sel" : "")); s.style.background = c; s.title = "Marking colour " + c; s.onclick = () => { if (equip(p, { col: c }).ok) { after(""); redraw(); } }; row.appendChild(s); }
    const inp = h("input"); inp.type = "color"; inp.value = st.col; inp.title = "Any marking colour"; inp.onchange = () => { if (equip(p, { col: inp.value }).ok) { after(""); redraw(); } }; row.appendChild(inp); PANEL.appendChild(row); }
  const x = h("button"); x.textContent = "Close"; x.onclick = () => { PANEL.remove(); PANEL = null; }; PANEL.appendChild(x); D.body.appendChild(PANEL);
}
// owner panel (owner.js Items tab): grant / remove on your own profile; text results only (no Shinobi log lines)
export function ownerCard(k) {
  const { card, btn, row, muted, el } = k, p = profile(); const st = stateOf(p);
  const rows = Object.values(ITEMS).map((it) => row(el("span", { title: tipOf(it.id) }, it.name + (st.own[it.id] ? " ✓" : "")),
    btn(st.own[it.id] ? "Remove" : "Grant", () => { const r = grant(profile(), it.id, !st.own[it.id]); if (!r.ok) return r.why; save(); BUF.t = -1; refresh(); tick(true); return (st.own[it.id] ? "Removed " : "Granted ") + it.name; }, st.own[it.id] ? "danger" : "primary")));
  return card("Soul Society cosmetics", muted("Soul Society world only. Equip them there with the 骨 button. No shop price: granting is the unlock."), ...rows);
}

/* ---------------------------------------------------------------- boot */
let booted = false;
export function boot() {
  if (booted) return; booted = true;
  W.__ux98 = { VERSION, ITEMS, CAP, stateOf, codeOf, buffOf, buffNow, equip, grant, openPanel, ownerCard, tick, update, measure, bonusText, tipOf };
  W.__ux98stat = statMod;
  const hookChar = () => { const c = W.__ux75char; if (typeof c === "function" && !c.__ux98) W.__ux75char = charWrap(c); };
  const hookVx = () => { if (W.__slInjVx && W.__slInjVx.__ux98) return; const prev = W.__slInjVx; if (!prev) return;
    const f = function (s) { try { prev(s); } catch (e) {} try { if (s) { if (isBW() && localTf()) s.u98t = 1; else delete s.u98t; } } catch (e) {} }; for (const k of Object.keys(prev)) if (k.startsWith("__")) f[k] = prev[k]; f.__ux98 = 1; W.__slInjVx = f; };
  const hookNet = () => { const g = W.SL && W.SL.game, ck = g && g.ck; if (!ck || typeof ck.remote !== "function" || ck.remote.__ux98) return;
    const o = ck.remote, f = function (e, t) { try { if (e && e.model && e.model.root) e.model.root.userData.ux98tf = !!(t && t.u98t); } catch (x) {} return o.apply(this, arguments); }; for (const k of Object.keys(o)) if (k.startsWith("__")) f[k] = o[k]; f.__ux98 = 1; ck.remote = f; };
  const slow = () => { try { hookChar(); hookVx(); hookNet(); ui(); tick(); if (BTN) BTN.style.display = W.SL && W.SL.playing && isBW() ? "flex" : "none"; if (PANEL && !isBW()) { PANEL.remove(); PANEL = null; } } catch (e) {} };
  hookChar(); if (W.setInterval) { W.setInterval(slow, 250); } slow();
}
if (typeof window !== "undefined" && !W.__UX98_NOBOOT) boot();
