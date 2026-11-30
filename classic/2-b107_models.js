/* ============================================================
   Shinobi Legacy: Remastered - up107 models: bosses, XP enemies, the frost beast, two weapons.
   Every design is original (style refs only): procedural three.js on the game's own character rig
   (buildCharacter, blocky NPC style) plus shared, cached geometry and per-design toon materials.
   The two weapons are written once as triangle builders (the eqm.js kit shape) and used both
   in enemy hands (THREE meshes here) and as player gear (handed to eqm.js through its ext API).
   Visual code only: never reads or writes saves.
   ============================================================ */
const TAU = Math.PI * 2;

/* ---------------------------------------------------------------- mini eqm kit (same shape as eqm.js GB) */
export class GB { constructor() { this.m = {}; } t(sw, a, b, c) { const L = this.m[sw] || (this.m[sw] = []); L.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); } q(sw, a, b, c, d) { this.t(sw, a, b, c); this.t(sw, a, c, d); } tris() { let n = 0; for (const k in this.m) n += this.m[k].length / 9; return n; } }
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
const cen = (R) => { const c = [0, 0, 0]; for (const p of R) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; } return V.mul(c, 1 / R.length); };
export function loft(b, sw, rings, capA = true, capB = true) {
  const n = rings[0].length;
  for (let i = 0; i + 1 < rings.length; i++) { const A = rings[i], B = rings[i + 1]; for (let j = 0; j < n; j++) { const k = (j + 1) % n; b.q(sw, A[j], A[k], B[k], B[j]); } }
  if (capA) { const R = rings[0], c = cen(R); for (let j = 0; j < n; j++) b.t(sw, c, R[(j + 1) % n], R[j]); }
  if (capB) { const R = rings[rings.length - 1], c = cen(R); for (let j = 0; j < n; j++) b.t(sw, c, R[j], R[(j + 1) % n]); }
}
export const ell = (rx, rz, n, rot = 0) => { const P = []; for (let i = 0; i < n; i++) { const a = rot + i / n * TAU; P.push([Math.cos(a) * rx, Math.sin(a) * rz]); } return P; };
export function lathe(b, sw, prof, seg, c = [0, 0, 0], kz = 1) { const rings = prof.map(([r, y]) => ell(r, r * kz, seg).map(([x, z]) => [x + c[0], y + c[1], z + c[2]])); loft(b, sw, rings, prof[0][0] > 0, prof[prof.length - 1][0] > 0); }
export function box(b, sw, c, s) { const [hx, hy, hz] = [s[0] / 2, s[1] / 2, s[2] / 2]; const P = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]]; loft(b, sw, [-hy, hy].map((y) => P.map(([x, z]) => [x + c[0], y + c[1], z + c[2]]))); }
function earcut(P) {
  const idx = P.map((_, i) => i), out = []; let area = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const s = area > 0 ? 1 : -1, cr = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * s;
  const inside = (p, a, b, c) => cr(a, b, p) > 0 && cr(b, c, p) > 0 && cr(c, a, p) > 0; let guard = 0;
  while (idx.length > 3 && guard++ < 800) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
      if (cr(P[ia], P[ib], P[ic]) <= 0) continue;
      if (idx.some((j) => j !== ia && j !== ib && j !== ic && inside(P[j], P[ia], P[ib], P[ic]))) continue;
      out.push(s > 0 ? [ia, ib, ic] : [ia, ic, ib]); idx.splice(i, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) out.push(s > 0 ? [idx[0], idx[1], idx[2]] : [idx[0], idx[2], idx[1]]);
  return out;
}
/* flat plate in the blade plane: outline points are [y, z]; thickness along x from x0 to x1 */
export function plateYZ(b, sw, P, x0, x1) {
  const A = P.map(([y, z]) => [x0, y, z]), B = P.map(([y, z]) => [x1, y, z]), n = P.length;
  for (let j = 0; j < n; j++) { const k = (j + 1) % n; b.q(sw, A[j], A[k], B[k], B[j]); }
  for (const [i, j, l] of earcut(P)) { b.t(sw, A[i], A[l], A[j]); b.t(sw, B[i], B[j], B[l]); }
}
export function sweep(b, sw, path, w, h) {
  const rings = path.map((p, i) => {
    const d = V.norm(V.sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]));
    let s = V.cross(d, [1, 0, 0]); if (Math.hypot(...s) < 1e-4) s = V.cross(d, [0, 0, 1]); s = V.norm(s); const u = V.norm(V.cross(s, d));
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => V.add(p, V.add(V.mul(s, a * w / 2), V.mul(u, c * h / 2))));
  });
  loft(b, sw, rings, true, true);
}
export function gem(b, sw, c, rx, rz, h0, h1, n = 4) { const R = ell(rx, rz, n, Math.PI / 4).map(([x, z]) => [c[0] + x, c[1], c[2] + z]), A = [c[0], c[1] + h1, c[2]], B = [c[0], c[1] - h0, c[2]]; for (let j = 0; j < n; j++) { const k = (j + 1) % n; b.t(sw, A, R[k], R[j]); b.t(sw, B, R[j], R[k]); } }
/* a spike from base point c along direction d (blade-plane friendly): square base r, length len */
export function spikeT(b, sw, c, d, r, len) { d = V.norm(d); let s = V.cross(d, [1, 0, 0]); if (Math.hypot(...s) < 1e-4) s = V.cross(d, [0, 0, 1]); s = V.norm(s); const u = V.norm(V.cross(s, d)); const P = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, k]) => V.add(c, V.add(V.mul(s, a * r), V.mul(u, k * r)))), tip = V.add(c, V.mul(d, len)); for (let j = 0; j < 4; j++) { const k = (j + 1) % 4; b.t(sw, tip, P[j], P[k]); b.t(sw, c, P[k], P[j]); } }
const arc = (cy, cz, r, a0, a1, n) => { const P = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; P.push([cy + Math.sin(a) * r, cz + Math.cos(a) * r]); } return P; };

/* ---------------------------------------------------------------- weapons */
// swatches (eqm PAL format [r,g,b,metal]); names are prefixed so they never clash with eqm's own
export const WPAL = {
  s7gold: [.86, .66, .2, .85], s7steel: [.78, .84, .9, .85], s7wrap: [.14, .2, .62, 0], s7dark: [.2, .16, .1, .4],
  h7ice: [.32, .56, .9, .6], h7frost: [.86, .93, .98, .7], h7bone: [.8, .66, .5, .2], h7rune: [.42, .1, .1, 0], h7strap: [.25, .17, .11, 0],
  f7steel: [.08, .09, .12, .8], f7edge: [.32, .48, 1, .5], f7dark: [.05, .05, .07, .3], f7wrap: [.1, .1, .16, 0],
  a7blade: [.09, .09, .11, .8], a7edge: [.86, .26, .2, .6], a7crim: [.48, .09, .12, .2], a7cord: [.29, .05, .08, 0], a7saya: [.06, .06, .08, .3],
};
// Hollowfang (legendary twin daggers, Varek's): short blackened blades with a slight hook and a blue edge line, a swept
// guard with two down-claws, a dark wrapped grip and a small pommel stone. One per hand (eqm twin path), crossed on the back.
export function buildHollowfang(lod = 0) {
  const bl = new GB(), sh = new GB(), L = .62, g = .15, N = lod ? 5 : 8;
  plateYZ(bl, "f7steel", [[.02, -.028], [.46, -.026], [L, .012], [.5, .036], [.08, .04], [.02, .03]], -.008, .008);
  if (lod < 2) plateYZ(bl, "f7edge", [[.08, .032], [.5, .03], [L - .025, .013], [.5, .038], [.08, .044]], -.0095, .0095);
  box(bl, "f7dark", [0, .006, .005], [.04, .026, .11]);
  for (const s of [-1, 1]) spikeT(bl, "f7dark", [0, 0, s * .05], [0, -.55, s * .5], .012, .07);
  const R = []; for (let i = 0; i <= (lod ? 2 : 5); i++) { const y = -.01 - i / (lod ? 2 : 5) * (g - .02), r = .017 + (i % 2) * .003; R.push(ell(r, r, N, i * .4).map(([x, z]) => [x, y, z])); } loft(bl, "f7wrap", R, true, true);
  gem(bl, "f7edge", [0, -g - .02, 0], .02, .02, .0, .03);
  box(sh, "f7dark", [0, -.02, -.004], [.03, .06, .06]); box(sh, "f7steel", [0, -.02, .028], [.032, .018, .01]);
  return { blade: bl, sheath: sh, L, g };
}
// Ashenbrand (legendary katana, Shuraen's): a long black curved blade with a red edge line, a square crimson guard, a crimson
// cord grip with dark bands, and a black lacquer saya with a crimson band at the mouth. Worn at the left hip.
export function buildAshenbrand(lod = 0) {
  const bl = new GB(), sh = new GB(), L = 1.0, g = .29, N = lod ? 5 : 10, sori = .05, n = lod ? 6 : 14;
  const dz = (s) => -sori * s * s, back = [], edge = [];
  for (let i = 0; i <= n; i++) { const s = i / n, w = .032 - .008 * s; back.push([s * L, dz(s) - w]); edge.push([s * L, dz(s) + (s > .9 ? w * (1 - (s - .9) / .1 * .98) : w)]); }
  plateYZ(bl, "a7blade", back.concat(edge.slice().reverse()), -.008, .008);
  if (lod < 2) plateYZ(bl, "a7edge", edge.slice(1, n).map(([y, z]) => [y, z - .006]).concat(edge.slice(1, n).reverse().map(([y, z]) => [y, z + .001])), -.0088, .0088);
  lathe(bl, "a7crim", [[0, -.006], [.07, -.006], [.07, .008], [0, .008]], 4, [0, 0, 0], 1.15);
  lathe(bl, "a7cord", [[.021, -.012], [.021, -g + .02]], N, [0, 0, 0], 1.3);
  if (!lod) for (let i = 0; i < 5; i++) { const y = -.05 - i * .045; lathe(bl, "a7saya", [[.0225, y - .006], [.0225, y + .006]], N, [0, 0, 0], 1.3); }
  lathe(bl, "a7crim", [[.023, -g + .02], [.02, -g], [0, -g - .008]], N, [0, 0, 0], 1.25);
  const Ls = L + .04, NS = lod ? 4 : 10, rings = []; for (let i = 0; i <= NS; i++) { const s = i / NS; rings.push(ell(.019 - .003 * s, .04 - .006 * s, lod ? 6 : 8).map(([x, z]) => [x, .02 + s * Ls, z + dz(Math.min(1, s * Ls / L))])); }
  loft(sh, "a7saya", rings, true, true);
  lathe(sh, "a7crim", [[.021, .02], [.021, .06]], lod ? 6 : 8, [0, 0, 0], 2.05);
  return { blade: bl, sheath: sh, L, g };
}
// Solmourn Crescent (legendary halberd-axe): gold haft, D-ring guard with three studs, blue wrap; a sun medallion head with a
// steel crescent on gold sun-rays, a leaf spear on top and a back spike. Hand near the foot of the haft.
export function buildSolmourn(lod = 0) {
  const bl = new GB(), sh = new GB(), L = 1.62, g = .26, N = lod ? 6 : 10, hy = 1.17;
  lathe(bl, "s7wrap", [[.024, -g], [.024, -.02]], N);
  lathe(bl, "s7gold", [[0, -g - .05], [.034, -g - .04], [.03, -g], [.028, -g + .01]], N);
  lathe(bl, "s7gold", [[.03, -.03], [.03, .03]], N);
  lathe(bl, "s7gold", [[.019, .03], [.017, hy - .08]], N);
  for (const y of [.42, .8]) lathe(bl, "s7gold", [[.026, y - .015], [.026, y + .015]], N);
  if (lod < 2) { const ring = []; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * Math.PI; ring.push([0, -g / 2 + Math.sin(a) * (g / 2 + .02), .02 + Math.cos(a) * .11]); } sweep(bl, "s7gold", ring, .016, .016); for (const k of [3, 5, 7]) spikeT(bl, "s7gold", ring[k], [0, ring[k][1] + g / 2, ring[k][2] - .02], .012, .05); }
  // medallion (sun disc) and its star inlay
  plateYZ(bl, "s7gold", ell(.075, .075, lod ? 10 : 16).map(([a, c]) => [hy + a, c]), -.026, .026);
  if (!lod) plateYZ(bl, "s7dark", ell(.04, .04, 5, Math.PI / 2).map(([a, c]) => [hy + a, c]), .026, .031);
  // gold sun-ray fan behind the crescent
  plateYZ(bl, "s7gold", [[hy - .07, .06], [hy - .28, .2], [hy - .22, .3], [hy - .05, .24], [hy + .05, .24], [hy + .22, .3], [hy + .28, .2], [hy + .07, .06]], -.014, .014);
  // steel crescent (outer arc minus inner arc)
  const o = arc(hy, .08, .4, -1.2, 1.2, lod ? 8 : 14), i = arc(hy, .16, .29, 1.12, -1.12, lod ? 8 : 14);
  plateYZ(bl, "s7steel", o.concat(i), -.009, .009);
  if (!lod) plateYZ(bl, "s7gold", arc(hy, .1, .33, -1.15, 1.15, 12).concat(arc(hy, .15, .29, 1.1, -1.1, 12)), -.013, .013);
  // top leaf spear and back spike
  lathe(bl, "s7gold", [[.022, hy + .07], [.012, hy + .2]], N);
  plateYZ(bl, "s7steel", [[hy + .16, 0], [hy + .3, .045], [L, 0], [hy + .3, -.045]], -.008, .008);
  plateYZ(bl, "s7steel", [[hy, -.06], [hy + .045, -.14], [hy, -.36], [hy - .045, -.14]], -.008, .008);
  box(sh, "s7dark", [0, .35, -.01], [.05, .08, .05]); box(sh, "s7dark", [0, .95, -.01], [.05, .08, .05]);
  return { blade: bl, sheath: sh, L, g };
}
// Hollowhorn Edge (epic): a broad ice-blue blade with frosted edges; a horned bone guard with two rune swirls and a long fang
// running down the blade; a twisted bone grip and an arrowhead pommel.
export function buildHollowhorn(lod = 0) {
  const bl = new GB(), sh = new GB(), L = 1.08, g = .22, N = lod ? 6 : 8;
  plateYZ(bl, "h7frost", [[.02, -.066], [.12, -.07], [.95, -.05], [L, 0], [.95, .05], [.12, .07], [.02, .066]], -.011, .011);
  plateYZ(bl, "h7ice", [[.04, -.048], [.9, -.034], [1.0, 0], [.9, .034], [.04, .048]], -.016, .016);
  // horned guard: centre block, four horns, the fang
  box(bl, "h7bone", [0, .005, 0], [.06, .07, .11]);
  for (const s of [-1, 1]) { spikeT(bl, "h7bone", [0, .0, s * .05], [0, .25, s], .022, .16); spikeT(bl, "h7bone", [0, .02, s * .04], [0, .9, s * .55], .016, .12); if (!lod) spikeT(bl, "h7bone", [0, -.02, s * .05], [0, -.35, s], .014, .09); }
  plateYZ(bl, "h7bone", [[.03, -.03], [.32, 0], [.03, .03]], -.02, .02);
  if (!lod) for (const s of [-1, 1]) for (const x of [-.032, .032]) plateYZ(bl, "h7rune", ell(.016, .016, 8).map(([a, c]) => [.012 + a, s * .03 + c]), x - .002 * Math.sign(x), x + .002 * Math.sign(x) * 0 + (x > 0 ? .003 : -.003));
  // twisted grip, ring, arrowhead pommel
  const R = []; for (let i = 0; i <= (lod ? 4 : 8); i++) { const y = -.02 - i / (lod ? 4 : 8) * (g - .02), r = .02 + (i % 2) * .004; R.push(ell(r, r, N, i * .5).map(([x, z]) => [x, y, z])); } loft(bl, "h7bone", R, true, true);
  lathe(bl, "h7bone", [[.03, -g - .005], [.03, -g + .015]], N);
  gem(bl, "h7bone", [0, -g - .06, 0], .045, .02, .0, .05); lathe(bl, "h7bone", [[.012, -g - .06], [.012, -g]], N);
  plateYZ(sh, "h7strap", [[.05, -.08], [.05, .08], [.85, .07], [.85, -.07]], -.03, -.022);
  return { blade: bl, sheath: sh, L, g };
}
export const WEAPONS = {
  sw_solmourn: { name: "Solmourn Crescent", rarity: "legendary", icon: "\ud83e\ude93", bonus: { str: 10, agi: 2 }, crit: .04, build: buildSolmourn,
    reg: { rarity: "legendary", sheath: "back", reach: [-2.6, .55, -1.2], hand: .55 },
    desc: "A gold sun-halberd with a steel crescent, a leaf spear and a back spike. Wielded by Seryth, the Pale Archon. +10 STR, +2 AGI, +4% crit." },
  sw_hollowhorn: { name: "Hollowhorn Edge", rarity: "epic", icon: "\ud83d\udde1", bonus: { str: 6, agi: 4 }, crit: .02, build: buildHollowhorn,
    reg: { rarity: "epic", sheath: "back", reach: [-2.6, .55, -1.2], hand: .45 },
    desc: "An ice-blue broad blade under a horned bone guard. Carried by Crimson Band captains and Thornknights. +6 STR, +4 AGI, +2% crit." },
  dw_hollowfang: { name: "Hollowfang Twin Daggers", rarity: "legendary", icon: "\u2694", bonus: { str: 5, agi: 6 }, crit: .05, build: buildHollowfang,
    reg: { rarity: "legendary", sheath: "twinX", reach: [-2.6, .55, -1.2], hand: .5, twin: 1 },
    desc: "A pair of blackened hooked daggers with a blue edge line, one in each hand, crossed on the back when stowed. Dropped by Varek, Lord of the Hollow Gate. +5 STR, +6 AGI, +5% crit." },
  sw_ashenbrand: { name: "Ashenbrand", rarity: "legendary", icon: "\u2694", bonus: { str: 9, agi: 3 }, crit: .04, build: buildAshenbrand,
    reg: { rarity: "legendary", sheath: "hipL", reach: [-.55, .95, -1.25], hand: .42 },
    desc: "A long black curved blade with a red edge line, a square crimson guard and a crimson cord grip, in a black lacquer saya. Dropped by Shuraen, the Ancestral Warlord. +9 STR, +3 AGI, +4% crit." },
};
/* GB -> THREE meshes (one per swatch) for enemy hands; cached per weapon and THREE instance */
const WCACHE = new Map();
export function weaponMesh(T, id, lod = 0) {
  const k = id + "|" + lod; let e = WCACHE.get(k); const W = WEAPONS[id];
  if (!e || e.T !== T) {
    const r = W.build(lod), parts = [];
    for (const sw in r.blade.m) {
      const arr = r.blade.m[sw], g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(arr), 3)); g.computeVertexNormals();
      const p = WPAL[sw], m = new T.MeshToonMaterial({ color: new T.Color(p[0], p[1], p[2]), side: T.DoubleSide }); m.userData.b107 = 1;
      if (sw === "h7ice") { m.emissive = new T.Color(.05, .12, .3); }
      parts.push({ g, m, tris: arr.length / 9 });
    }
    e = { T, parts, L: r.L, g: r.g }; WCACHE.set(k, e);
  }
  const G = new T.Group(); for (const p of e.parts) { const o = new T.Mesh(p.g, p.m); o.castShadow = true; o.userData.b107w = 1; G.add(o); } G.userData.L = e.L; G.userData.g = e.g; return G;
}

/* ---------------------------------------------------------------- design kit */
const GEO = new Map();
function geo(T, k, mk) { let e = GEO.get(k); if (!e || e.T !== T) { e = { g: mk(T), T }; GEO.set(k, e); } return e.g; }
function kit(T, pal) {
  const M = {};
  for (const k in pal) { const v = pal[k]; const o = typeof v === "number" ? { c: v } : v;
    const m = o.glow ? new T.MeshBasicMaterial({ color: o.c, transparent: true, opacity: o.op == null ? .85 : o.op, blending: T.AdditiveBlending, depthWrite: false, side: o.ds ? T.DoubleSide : T.FrontSide })
      : new T.MeshToonMaterial({ color: o.c, side: o.ds ? T.DoubleSide : T.FrontSide }); if (o.em) m.emissive = new T.Color(o.em); m.userData.b107 = 1; M[k] = m; }
  const put = (p, g, m, x, y, z, rx, ry, rz) => { const o = new T.Mesh(g, M[m] || m); o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0); o.castShadow = true; o.userData.b107 = 1; p && p.add(o); return o; };
  const r3 = (v) => Math.round(v * 1000);
  return {
    M,
    box: (p, w, h, d, m, x, y, z, rx, ry, rz) => put(p, geo(T, `b${r3(w)}_${r3(h)}_${r3(d)}`, (T) => new T.BoxGeometry(w, h, d)), m, x, y, z, rx, ry, rz),
    sph: (p, r, m, x, y, z, sx, sy, sz) => { const o = put(p, geo(T, `s${r3(r)}`, (T) => new T.SphereGeometry(r, 10, 8)), m, x, y, z); if (sx) o.scale.set(sx, sy || sx, sz || sx); return o; },
    cone: (p, r, h, m, x, y, z, rx, ry, rz, seg) => put(p, geo(T, `c${r3(r)}_${r3(h)}_${seg || 5}`, (T) => new T.ConeGeometry(r, h, seg || 5)), m, x, y, z, rx, ry, rz),
    cyl: (p, r0, r1, h, m, x, y, z, rx, ry, rz, seg, open, t0, tl) => put(p, geo(T, `y${r3(r0)}_${r3(r1)}_${r3(h)}_${seg || 10}_${open ? 1 : 0}_${r3(t0 || 0)}_${r3(tl || TAU)}`, (T) => new T.CylinderGeometry(r0, r1, h, seg || 10, 1, !!open, t0 || 0, tl || TAU)), m, x, y, z, rx, ry, rz),
    tor: (p, r, t, m, x, y, z, rx, ry, rz, arcA) => put(p, geo(T, `t${r3(r)}_${r3(t)}_${r3(arcA || TAU)}`, (T) => new T.TorusGeometry(r, t, 4, 16, arcA || TAU)), m, x, y, z, rx, ry, rz),
    ext: (p, key, shapeFn, depth, m, x, y, z, rx, ry, rz) => put(p, geo(T, "e" + key, (T) => { const s = new T.Shape(); shapeFn(s); return new T.ExtrudeGeometry(s, { depth, bevelEnabled: false }); }), m, x, y, z, rx, ry, rz),
    grp: (p, x, y, z) => { const g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); p && p.add(g); return g; },
  };
}
// a long open coat skirt on the hips: front gap (theta 0 is +z), lining inside
function skirt(K, hips, o) {
  const len = o.len || .86, r0 = o.r0 || .31, r1 = o.r1 || .5, gap = o.gap == null ? .3 : o.gap;
  const sk = K.cyl(hips, r0, r1, len, o.m, 0, -len / 2 + .03, o.z || 0, 0, 0, 0, 16, true, Math.PI * gap, Math.PI * (2 - 2 * gap));
  if (o.lin) { const l = K.cyl(sk, r0, r1, len, o.lin, 0, 0, 0, 0, 0, 0, 16, true, Math.PI * gap, Math.PI * (2 - 2 * gap)); l.scale.set(.97, 1, .97); l.material.side = 1; }
  if (o.hem) K.cyl(sk, r1 + .004, r1 + .006, .045, o.hem, 0, -len / 2 + .02, 0, 0, 0, 0, 16, true, Math.PI * gap, Math.PI * (2 - 2 * gap));
  return sk;
}
const TORSO_W = (fem) => (fem ? .4 : .48);

/* ---------------------------------------------------------------- designs */
// each design: look (the game's appearance keys), scale, and dress(K, m, P, fem) -> handles for animation
export const DESIGNS = {
  /* ---- BOSS · rimuru world: the Vermilion Regent (crimson demon lord in a white suit) */
  regent: {
    ref: "IMG_2733.JPG", look: { body: "male", build: "athletic", face: "sharp", hairstyle: "spiky", hair: "#c81a1e", eyes: "#ffcf3a", skin: "#f1d6c3", outfit: "#ecebe6", headband: "none" }, scale: 1.12,
    pal: { white: 0xecebe6, shirt: 0xf8f8f6, tie: 0x1c2233, red: 0xa8141c, redD: 0x5a0a10, gold: { c: 0xe0a83a, em: 0x3a2508 }, black: 0x121214, ember: { c: 0xff5a2a, glow: 1, op: .8 }, halo: { c: 0xffc24a, glow: 1, op: .85, ds: 1 }, aura: { c: 0xff3a1a, glow: 1, op: .12 } },
    dress(K, m, P) {
      const to = P.torso, hips = P.hips, H = {};
      // suit: lapels, waistcoat, tie, cuffs
      for (const s of [-1, 1]) { K.box(to, .12, .48, .03, "white", s * .16, .4, .155, 0, 0, s * -.2); K.box(to, .02, .5, .02, "black", s * .105, .38, .175, 0, 0, s * -.2); }
      K.box(to, .16, .42, .02, "shirt", 0, .42, .15); K.box(to, .04, .32, .015, "tie", 0, .44, .162); K.box(to, .07, .05, .02, "tie", 0, .6, .162);
      // the demon coat worn open over the shoulders: back panel, crest, mantles, long tails
      K.box(to, .66, .76, .05, "red", 0, .32, -.19); K.box(to, .68, .05, .06, "gold", 0, .69, -.19);
      const crest = K.grp(to, 0, .42, -.222); K.box(crest, .28, .06, .02, "gold", 0, .14, 0); K.cone(crest, .07, .34, "gold", 0, -.07, 0, Math.PI, 0, 0, 4); for (const s of [-1, 1]) { K.cone(crest, .05, .22, "gold", s * .1, .14, 0, 0, 0, s * -.9, 4); K.box(crest, .04, .1, .02, "redD", s * .05, .05, -.004); }
      for (const s of [-1, 1]) { const sh = K.box(to, .24, .1, .44, "red", s * .3, .68, 0); K.box(sh, .25, .025, .45, "gold", 0, .05, 0); for (let i = 0; i < 3; i++) K.cone(to, .035, .16, "gold", s * (.33 + i * .05), .76, -.08 + i * .08, 0, 0, s * -.5, 4); }
      skirt(K, hips, { m: "red", lin: "redD", hem: "gold", len: .9, r0: .32, r1: .52, gap: .38 });
      // gauntlets: black with gold claw spikes, both forearms
      for (const k of ["armL", "armR"]) { const a = P[k]; if (!a || !a.el) continue; K.box(a.el, .26, .22, .26, "black", 0, -.17, 0); K.box(a.el, .27, .03, .27, "gold", 0, -.06, 0); for (const z of [-.08, .08]) K.cone(a.el, .03, .14, "gold", .14 * (k === "armR" ? 1 : -1), -.15, z, 0, 0, (k === "armR" ? -1 : 1) * 1.3, 4); }
      for (const k of ["armL", "armR"]) { const a = P[k]; if (a && a.sh) { K.box(a.sh, .27, .3, .27, "white", 0, -.13, 0); K.box(a.sh, .28, .04, .28, "gold", 0, -.27, 0); } }
      // Ruinspine: a gold and black horn-blade rising behind the right shoulder (floats with the breath)
      const spine = K.grp(to, .26, .72, -.24); for (let i = 0; i < 6; i++) { const a = .3 + i * .23; const seg = K.box(spine, .05, .16, .04, i % 2 ? "black" : "gold", Math.sin(a) * .22 - .1, Math.cos(a) * .3 + .1, 0, 0, 0, -a + .4); K.cone(seg, .025, .1, "gold", .04, .02, 0, 0, 0, -1.4, 4); } H.spine = spine;
      // phase 2: a ring of gold spikes behind the head and an ember aura
      const halo = K.grp(P.head, 0, .12, -.18); for (let i = 0; i < 9; i++) { const a = -Math.PI * .45 + i / 8 * Math.PI * .9; K.cone(halo, .03, .22, "halo", Math.sin(a) * .3, Math.cos(a) * .3, 0, 0, 0, -a); } halo.visible = false; H.halo = halo;
      const aura = K.sph(m.root, 1, "aura", 0, 1.15, 0, 1.15, 1.5, 1.15); aura.visible = false; H.aura = aura;
      for (const s of [-1, 1]) H["eye" + s] = K.sph(P.head, .028, "ember", s * .09, .07, .245, 1.2, 1.3, .5);
      return H;
    },
  },
  /* ---- BOSS · jinwoo world: Varek, Lord of the Hollow Gate (dark coat, white shirt, spiked shadow pauldron) */
  varek: {
    ref: "IMG_2731.JPG", look: { body: "male", build: "athletic", face: "sharp", hairstyle: "messy", hair: "#121216", eyes: "#7a5cff", skin: "#d9b49a", outfit: "#eef2f5", headband: "none" }, scale: 1.1,
    pal: { coat: 0x15171c, coatL: 0x23262e, seam: 0x5a6270, shirt: 0xeef2f5, belt: 0x0c0d10, shadow: { c: 0x223450, em: 0x0a1428 }, edge: { c: 0x6a8cff, glow: 1, op: .7 }, eye: { c: 0x8a6cff, glow: 1, op: .95 }, aura: { c: 0x5a3cff, glow: 1, op: .12 }, mist: { c: 0x1a1030, op: .5 } },
    dress(K, m, P) {
      const to = P.torso, hips = P.hips, H = {};
      K.box(to, .64, .72, .05, "coat", 0, .34, -.18); for (const s of [-1, 1]) { K.box(to, .13, .72, .36, "coat", s * .265, .34, 0); K.box(to, .12, .52, .03, "coatL", s * .18, .42, .17, 0, 0, s * -.15); K.box(to, .012, .6, .012, "seam", s * .13, .36, .19); }
      K.box(to, .2, .44, .02, "shirt", 0, .42, .15); K.box(to, .5, .07, .3, "belt", 0, .04, 0);
      const hood = K.cyl(to, .2, .24, .2, "coat", 0, .74, -.06, -.4, 0, 0, 12, true, Math.PI * .65, Math.PI * .7); hood.material.side = 2;
      K.box(to, .2, .1, .4, "coat", .29, .67, 0); // right shoulder plain
      // left shoulder: the shadow pauldron, blackened steel with blue-edged claws
      const pd = K.grp(to, -.32, .7, 0); K.box(pd, .26, .14, .42, "shadow", 0, 0, 0); for (let i = 0; i < 5; i++) { const sp = K.cone(pd, .06, .46 + (i % 2) * .16, "shadow", -.12 - i * .02, .12, -.18 + i * .09, 0, 0, .9 - i * .08, 4); K.cone(sp, .02, .32, "edge", 0, .02, .03, 0, 0, 0, 3); }
      for (const z of [-.12, .12]) K.cone(pd, .03, .18, "shadow", -.1, -.08, z, 0, 0, 2.2, 4);
      skirt(K, hips, { m: "coat", lin: "coatL", len: .6, r0: .3, r1: .4, gap: .24 });
      for (const k of ["armL", "armR"]) { const a = P[k]; if (a && a.sh) K.box(a.sh, .28, .34, .28, "coat", 0, -.11, 0); if (a && a.el) K.box(a.el, .23, .1, .23, "coat", 0, -.02, 0); }
      for (const s of [-1, 1]) H["eye" + s] = K.sph(P.head, .03, "eye", s * .09, .07, .245, 1.2, 1.3, .5);
      // two shadow daggers (one per hand), blades along the forearm when idle
      for (const k of ["armR", "armL"]) { const a = P[k]; if (!a || !a.el) continue; const d = K.grp(a.el, 0, -.32, .03); d.rotation.x = -1.3; K.box(d, .025, .12, .03, "belt", 0, -.02, 0); K.box(d, .04, .03, .12, "shadow", 0, .05, 0); const b = K.box(d, .012, .42, .05, "shadow", 0, .27, 0); K.box(b, .004, .4, .055, "edge", .008, 0, 0); H[k === "armR" ? "sword" : "dagger2"] = d; }
      const aura = K.sph(m.root, 1, "aura", 0, 1.1, 0, 1.2, 1.5, 1.2); aura.visible = false; H.aura = aura;
      const veil = K.sph(m.root, 1, "edge", 0, 1.15, 0, 1.05, 1.35, 1.05); veil.material = veil.material.clone(); veil.material.opacity = .18; veil.visible = false; H.veil = veil;
      return H;
    },
  },
  /* ---- BOSS · anos world: Seryth, the Pale Archon (pale-blue haired elf in black and gold, wields the Solmourn Crescent) */
  seryth: {
    ref: "IMG_2726.jpeg", look: { body: "female", build: "athletic", face: "sharp", hairstyle: "short", hair: "#8fb8ec", eyes: "#bfe8ff", skin: "#f3e2d2", outfit: "#16161c", headband: "none" }, scale: 1.1,
    pal: { arm: 0x16161c, armL: 0x24242e, gold: { c: 0xd6aa3e, em: 0x30200a }, skin: 0xf3e2d2, hair: 0x8fb8ec, tassel: 0x3a3cb0, ice: { c: 0x9fd8ff, glow: 1, op: .8 }, halo: { c: 0xffd56a, glow: 1, op: .85, ds: 1 }, aura: { c: 0x7ac8ff, glow: 1, op: .1 } },
    dress(K, m, P) {
      const to = P.torso, hips = P.hips, H = {}, w = TORSO_W(true);
      // breastplate with a gold V and collar, gold banded pauldrons (big, blocky)
      K.box(to, w + .04, .5, .3, "arm", 0, .32, 0); for (const s of [-1, 1]) K.box(to, .02, .36, .02, "gold", s * .07, .42, .16, 0, 0, s * .45);
      K.cone(to, .05, .12, "gold", 0, .3, .165, Math.PI, 0, 0, 3); K.box(to, .3, .06, .3, "gold", 0, .66, -.02);
      const yoke = K.cyl(to, .2, .34, .18, "gold", 0, .62, -.04, 0, 0, 0, 12, true, Math.PI * .55, Math.PI * .9); yoke.material.side = 2;
      for (const s of [-1, 1]) { const pd = K.box(to, .27, .26, .36, "arm", s * .33, .58, 0); for (const y of [-.05, .06]) K.box(pd, .28, .02, .37, "gold", 0, y, 0); }
      // long black coattails at the back, gold tips and blue tassels
      for (const s of [-1, 1]) { const t = K.box(hips, .17, .62, .03, "arm", s * .12, -.34, -.16, .12, 0, s * .06); K.box(t, .18, .05, .035, "gold", 0, -.31, 0); K.cyl(t, .02, .035, .1, "tassel", 0, -.39, 0, 0, 0, 0, 6); }
      K.box(hips, .46, .07, .3, "gold", 0, -.02, 0);
      for (const k of ["legL", "legR"]) { const l = P[k]; if (l && l.kn) { K.box(l.kn, .19, .03, .2, "gold", 0, -.05, 0); K.box(l.kn, .19, .03, .2, "gold", 0, -.3, 0); } }
      for (const k of ["armL", "armR"]) { const a = P[k]; if (a && a.el) { K.box(a.el, .2, .26, .2, "arm", 0, -.13, 0); K.box(a.el, .21, .025, .21, "gold", 0, -.03, 0); } }
      // elf ears, two gold-beaded braids
      for (const s of [-1, 1]) { K.cone(P.head, .045, .26, "skin", s * .27, .1, -.02, 0, 0, s * -1.25, 4); const br = K.grp(P.head, s * .2, -.02, .08); for (let i = 0; i < 3; i++) K.sph(br, .04, "hair", 0, -i * .07, 0); K.sph(br, .025, "gold", 0, -.21, 0); }
      for (const s of [-1, 1]) H["eye" + s] = K.sph(P.head, .026, "ice", s * .09, .07, .245, 1.2, 1.3, .5);
      const halo = K.tor(P.head, .34, .02, "halo", 0, .16, -.22, 0, 0, 0); halo.visible = false; H.halo = halo;
      const aura = K.sph(m.root, 1, "aura", 0, 1.15, 0, 1.2, 1.5, 1.2); aura.visible = false; H.aura = aura;
      return H;
    },
    weapon: "sw_solmourn",
  },
  /* ---- BOSS · uchiha (eye clan): Shuraen, the Ancestral Warlord (wild black mane, dark lacquered armour with crimson plates) */
  shuraen: {
    ref: "IMG_2730.PNG", look: { body: "male", build: "broad", face: "strong", hairstyle: "spiky", hair: "#0b0b0d", eyes: "#e01818", skin: "#e8c2a0", outfit: "#2a2c3a", headband: "none" }, scale: 1.12,
    pal: { navy: 0x2a2c3a, navyD: 0x1b1c26, crim: 0x7a1820, crimL: 0x9a2a30, cord: 0x4a0e14, hair: 0x0b0b0d, wrap: 0xd8d8d8, eye: { c: 0xff2a2a, glow: 1, op: .95 }, fire: { c: 0xff4a1a, glow: 1, op: .75 }, ghost: { c: 0xd02a2a, glow: 1, op: .22, ds: 1 }, blade: 0x1a1a20, edge: { c: 0xff6a5a, glow: 1, op: .6 } },
    dress(K, m, P) {
      const to = P.torso, hips = P.hips, H = {};
      // crimson chest plate over dark navy, high collar, crimson shoulder lames with cords
      K.box(to, .4, .4, .05, "crim", 0, .34, .15); K.box(to, .36, .05, .055, "crimL", 0, .5, .155); K.box(to, .12, .34, .05, "crim", 0, .02, .17);
      K.cyl(to, .2, .22, .18, "navyD", 0, .75, 0, 0, 0, 0, 12, true, Math.PI * .35, Math.PI * 1.3);
      for (const s of [-1, 1]) { const pd = K.box(to, .32, .26, .42, "navy", s * .36, .58, 0); K.box(pd, .34, .05, .44, "crim", 0, .14, 0); K.box(pd, .34, .04, .44, "crimL", 0, .08, 0); }
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) K.box(hips, .05, .08, .05, "cord", s * .25, -.08 - i * .1, .08 - i * .03);
      // armoured skirt plates (kusazuri-like tassets, original cut)
      for (let i = 0; i < 6; i++) { const a = (i - 2.5) / 6 * TAU * .95; const pl = K.box(hips, .2, .34, .04, i % 2 ? "navy" : "navyD", Math.sin(a) * .26, -.2, Math.cos(a) * .2, .18 * Math.cos(a), a, 0); K.box(pl, .21, .03, .045, "crim", 0, -.15, 0); }
      for (const k of ["legL", "legR"]) { const l = P[k]; if (l && l.kn) for (const y of [-.12, -.2, -.28]) K.box(l.kn, .17, .035, .18, "wrap", 0, y, 0); }
      for (const k of ["armL", "armR"]) { const a = P[k]; if (a && a.el) { K.box(a.el, .21, .14, .21, "navyD", 0, -.2, 0); } }
      // the wild mane: a crown of spikes and a long back fall
      const mane = K.grp(P.head, 0, .1, 0); for (let i = 0; i < 11; i++) { const a = -Math.PI * .7 + i / 10 * Math.PI * 1.4; K.cone(mane, .07, .34, "hair", Math.sin(a) * .2, .2 + Math.cos(a) * .05, -.04 - Math.abs(Math.cos(a)) * .05, -.5, a * .2, -a * .55, 4); }
      for (let i = 0; i < 7; i++) { const x = (i - 3) * .07; K.cone(mane, .08, .62 + (i % 2) * .14, "hair", x, -.28, -.24, Math.PI + .18, 0, x * .6, 4); }
      for (const s of [-1, 1]) H["eye" + s] = K.sph(P.head, .03, "eye", s * .09, .07, .245, 1.2, 1.3, .5);
      // ancestral blade: long black katana, red edge
      const hand = P.armR && P.armR.el; if (hand) { const sw = K.grp(hand, 0, -.34, .03); sw.rotation.x = -1.25; K.cyl(sw, .022, .024, .26, "cord", 0, 0, 0, 0, 0, 0, 8); K.box(sw, .1, .02, .1, "crim", 0, .13, 0); const b = K.box(sw, .02, 1.1, .05, "blade", 0, .7, 0); K.box(b, .006, 1.06, .056, "edge", .012, 0, 0); H.sword = sw; }
      // phase 2: the Ancestral Mantle, a ghost-red ribbed half-shell and a burning aura
      const mantle = K.grp(m.root, 0, 1.15, 0); for (let i = 0; i < 5; i++) K.tor(mantle, .55 + i * .02, .025, "ghost", 0, -.3 + i * .16, -.05, Math.PI / 2, 0, 0, Math.PI * 1.1); K.cyl(mantle, .7, .95, 1.6, "ghost", 0, -.1, 0, 0, 0, 0, 14, true); mantle.visible = false; H.halo = mantle;
      const aura = K.sph(m.root, 1, "fire", 0, 1.1, 0, 1.15, 1.5, 1.15); aura.material = aura.material.clone(); aura.material.opacity = .1; aura.visible = false; H.aura = aura;
      return H;
    },
  },
  /* ---- XP · Crimson Band Ronin (red headband swordsman, black chest plate, red cloak) */
  ronin: {
    ref: "IMG_2721.jpeg", look: { body: "male", build: "athletic", face: "strong", hairstyle: "spiky", hair: "#7a3a22", eyes: "#3a2a20", skin: "#f0d2b8", outfit: "#e8e6e0", headband: "none" }, scale: 1,
    pal: { red: 0xa3201e, redD: 0x6a1212, plate: 0x24261e, rope: 0xc8b25a, band: 0xb01c1c, stripe: 0xe0b040, pants: 0xe8e6e0, sandal: 0x4a3626 },
    dress(K, m, P) {
      const to = P.torso, H = {};
      K.box(to, .44, .52, .3, "plate", 0, .3, 0); K.sph(to, .02, "pants", 0, .5, .16); for (const s of [-1, 1]) K.sph(to, .015, "pants", s * .03, .47, .16);
      for (let i = 0; i < 5; i++) K.sph(to, .045, "rope", -.2 + i * .1, .1, .16, 1.2, .8, .7);
      K.box(to, .5, .06, .32, "rope", 0, .1, 0);
      for (const s of [-1, 1]) K.box(to, .24, .14, .38, "red", s * .3, .62, 0);
      K.box(to, .2, .12, .3, "plate", -.33, .74, 0, 0, 0, .5);   // left pauldron
      K.box(to, .58, .7, .04, "red", 0, .25, -.18, .05, 0, 0); skirt(K, P.hips, { m: "red", lin: "redD", len: .5, r0: .3, r1: .42, gap: .3 });
      K.box(P.head, .52, .1, .52, "band", 0, .15, 0); for (const x of [-.06, -.02]) K.box(P.head, .02, .1, .02, "stripe", x, .15, .265, 0, 0, .4); for (const s of [-1, 1]) K.box(P.head, .03, .16, .02, "band", s * .05, .06, -.27, 0, 0, s * .3);
      for (const k of ["legL", "legR"]) { const l = P[k]; if (l && l.kn) K.box(l.kn, .17, .07, .19, "sandal", 0, -.34, .01); }
      return H;
    },
    weapon: "sw_hollowhorn",
  },
  /* ---- XP · Ember-Tail Skirmisher (pigtails, red and gold coat) */
  skirmisher: {
    ref: "IMG_2719.jpeg", look: { body: "female", build: "slim", face: "round", hairstyle: "short", hair: "#8a5a32", eyes: "#6a3a22", skin: "#f6dcc8", outfit: "#2a2c38", headband: "none" }, scale: .96,
    pal: { red: 0xb01c22, redD: 0x701016, gold: { c: 0xe0b04a, em: 0x2a1c06 }, white: 0xe8e8ee, hair: 0x8a5a32, ribbon: 0xd02a3a, leg: 0x20222e, steel: 0xc8ccd6 },
    dress(K, m, P) {
      const to = P.torso, H = {};
      K.box(to, .42, .5, .29, "red", 0, .32, 0); K.box(to, .3, .16, .02, "white", 0, .44, .15); K.box(to, .44, .06, .31, "leg", 0, .12, 0); K.box(to, .06, .05, .02, "steel", 0, .12, .16);
      for (const s of [-1, 1]) { K.box(to, .02, .5, .02, "gold", s * .16, .32, .155); const pd = K.box(to, .22, .12, .32, "red", s * .27, .6, 0); K.box(pd, .23, .025, .33, "gold", 0, -.05, 0); }
      skirt(K, P.hips, { m: "red", lin: "redD", hem: "gold", len: .52, r0: .26, r1: .4, gap: .2 });
      for (const s of [-1, 1]) { const pt = K.grp(P.head, s * .26, .2, -.02); K.sph(pt, .06, "ribbon", 0, 0, 0); K.cone(pt, .08, .3, "hair", s * .1, -.08, 0, 0, 0, s * -2.2, 6); K.sph(pt, .075, "hair", s * .06, -.02, 0); }
      for (const k of ["legL", "legR"]) { const l = P[k]; if (l && l.kn) { K.box(l.kn, .17, .03, .18, "gold", 0, -.08, 0); K.box(l.kn, .17, .03, .18, "gold", 0, -.3, 0); } }
      const hand = P.armR && P.armR.el; if (hand) { const d = K.grp(hand, 0, -.33, .03); d.rotation.x = -1.3; K.box(d, .025, .1, .03, "leg", 0, -.02, 0); K.box(d, .07, .02, .04, "gold", 0, .04, 0); K.cone(d, .03, .32, "steel", 0, .21, 0, 0, 0, 0, 4); H.sword = d; }
      return H;
    },
  },
  /* ---- XP · Blackcoat Duelist (long black coat with white piping, a hex-cluster strap) */
  duelist: {
    ref: "IMG_2722.PNG", look: { body: "male", build: "slim", face: "sharp", hairstyle: "messy", hair: "#1a1f2e", eyes: "#2a2e3a", skin: "#f2ddd0", outfit: "#151821", headband: "none" }, scale: 1,
    pal: { coat: 0x151821, pipe: 0xd8dde6, hex: 0x5a6070, strap: 0x2a2e38, blade: 0x1a1c22, edge: { c: 0xbfd0ff, glow: 1, op: .5 } },
    dress(K, m, P) {
      const to = P.torso, H = {};
      K.box(to, .62, .7, .05, "coat", 0, .32, -.17); for (const s of [-1, 1]) { K.box(to, .12, .7, .34, "coat", s * .25, .32, 0); K.box(to, .015, .66, .015, "pipe", s * .12, .32, .155); K.box(to, .22, .015, .3, "pipe", s * .3, .52, 0); }
      K.box(to, .55, .02, .02, "strap", 0, .32, .16, 0, 0, -.6); for (let i = 0; i < 3; i++) K.cyl(to, .05, .05, .03, "hex", .1 + (i % 2) * .07, .48 - (i > 1 ? .07 : 0), .17, Math.PI / 2, 0, 0, 6);
      K.box(to, .46, .05, .3, "strap", 0, .06, 0); K.box(to, .07, .05, .02, "hex", 0, .06, .16);
      skirt(K, P.hips, { m: "coat", hem: "pipe", len: .72, r0: .28, r1: .46, gap: .16 });
      for (const k of ["armL", "armR"]) { const a = P[k]; if (a && a.el) K.box(a.el, .22, .03, .22, "pipe", 0, -.22, 0); }
      const hand = P.armR && P.armR.el; if (hand) { const sw = K.grp(hand, 0, -.34, .03); sw.rotation.x = -1.25; K.cyl(sw, .02, .022, .22, "strap", 0, 0, 0, 0, 0, 0, 6); K.box(sw, .02, .03, .12, "hex", 0, .12, 0); const b = K.box(sw, .018, .9, .05, "blade", 0, .58, 0); K.box(b, .004, .86, .056, "edge", .01, 0, 0); H.sword = sw; }
      return H;
    },
  },
  /* ---- XP · Galehilt Drifter (blond, black vest over a white shirt, a green-hilted sword across the back) */
  drifter: {
    ref: "IMG_2724.jpeg", look: { body: "male", build: "slim", face: "round", hairstyle: "swept", hair: "#f0d040", eyes: "#3a6a3a", skin: "#f6dcc8", outfit: "#f2f2f2", headband: "none" }, scale: .95,
    pal: { vest: 0x1c1e26, shirt: 0xf2f2f2, tie: 0xa02020, strap: 0x6a4626, hilt: 0x3aa83a, hair: 0xf0d040, boot: 0x22242a, bootG: 0x3a8a4a, blade: 0xb8c0cc },
    dress(K, m, P) {
      const to = P.torso, H = {};
      K.box(to, .46, .46, .29, "vest", 0, .3, 0); K.box(to, .14, .3, .02, "shirt", 0, .44, .148, 0, 0, 0); K.box(to, .03, .2, .01, "tie", 0, .46, .16);
      K.box(to, .65, .05, .02, "strap", 0, .32, .16, 0, 0, .75); K.box(to, .65, .05, .02, "strap", 0, .32, -.16, 0, 0, -.75);
      const bk = K.grp(to, .05, .35, -.18); bk.rotation.z = .75; K.box(bk, .06, .7, .05, "strap", 0, 0, 0); const h = K.cyl(bk, .025, .025, .2, "hilt", 0, .45, 0, 0, 0, 0, 6); K.cyl(h, .02, .02, .14, "hilt", .05, .1, 0, 0, 0, -1, 6); K.box(bk, .1, .02, .07, "hilt", 0, .35, 0);
      K.cone(P.head, .03, .2, "hair", 0, .38, .04, -.6, 0, 0, 4);
      for (const k of ["legL", "legR"]) { const l = P[k]; if (l && l.kn) { K.box(l.kn, .17, .12, .19, "boot", 0, -.32, .01); K.box(l.kn, .1, .1, .02, "bootG", 0, -.3, .105, 0, 0, Math.PI / 4); } }
      const hand = P.armR && P.armR.el; if (hand) { const sw = K.grp(hand, 0, -.34, .03); sw.rotation.x = -1.25; K.cyl(sw, .02, .02, .18, "strap", 0, 0, 0, 0, 0, 0, 6); K.box(sw, .02, .02, .1, "hilt", 0, .1, 0); K.box(sw, .02, .46, .05, "blade", 0, .33, 0); H.sword = sw; }
      return H;
    },
  },
  /* ---- XP · Nightveil Sentinel (navy-haired dark elf in black and gold armour, a spellblade) */
  sentinel: {
    ref: "IMG_2727.PNG", look: { body: "female", build: "athletic", face: "sharp", hairstyle: "long", hair: "#1e2a6a", eyes: "#d8b84a", skin: "#f4e6d6", outfit: "#1a1b24", headband: "none" }, scale: 1.02,
    pal: { arm: 0x1a1b24, gold: { c: 0xd2a640, em: 0x2a1c06 }, skin: 0xf4e6d6, hair: 0x1e2a6a, mesh: 0x3a3c48, rune: { c: 0x9a7aff, glow: 1, op: .75 }, blade: 0x24263a },
    dress(K, m, P) {
      const to = P.torso, H = {};
      K.box(to, .44, .5, .3, "arm", 0, .32, 0); K.box(to, .14, .12, .02, "mesh", 0, .55, .15); K.cone(to, .04, .1, "gold", 0, .6, .16, Math.PI, 0, 0, 4); K.cone(to, .05, .1, "gold", 0, .28, .16, Math.PI, 0, 0, 3);
      for (const s of [-1, 1]) { K.box(to, .02, .4, .02, "gold", s * .09, .38, .16, 0, 0, s * .2); const pd = K.box(to, .27, .32, .36, "arm", s * .33, .54, 0); for (const y of [-.1, .02, .12]) K.box(pd, .28, .018, .37, "gold", 0, y, 0); }
      K.box(P.hips, .46, .07, .3, "gold", 0, -.06, 0); for (const s of [-1, 1]) K.box(P.hips, .14, .5, .03, "arm", s * .2, -.28, .02, 0, 0, s * .12);
      for (const s of [-1, 1]) K.cone(P.head, .045, .26, "skin", s * .27, .1, -.02, 0, 0, s * -1.25, 4);
      for (const k of ["legL", "legR"]) { const l = P[k]; if (l && l.kn) { K.box(l.kn, .19, .025, .2, "gold", 0, -.06, 0); K.box(l.kn, .19, .025, .2, "gold", 0, -.3, 0); } }
      const hand = P.armR && P.armR.el; if (hand) { const sw = K.grp(hand, 0, -.34, .03); sw.rotation.x = -1.25; K.cyl(sw, .02, .02, .2, "gold", 0, 0, 0, 0, 0, 0, 6); K.box(sw, .02, .03, .14, "gold", 0, .11, 0); const b = K.box(sw, .02, .8, .045, "blade", 0, .52, 0); K.box(b, .004, .76, .02, "rune", .012, 0, 0); H.sword = sw; }
      return H;
    },
  },
  /* ---- ELITE · Hellhorn Brute (red-skinned horned demon) */
  hellhorn: {
    ref: "IMG_2729.jpeg", look: { body: "male", build: "heavy", face: "strong", hairstyle: "short", hair: "#2a2226", eyes: "#ffd040", skin: "#c42a22", outfit: "#c42a22", headband: "none" }, scale: 1.38,
    pal: { skin: 0xc42a22, dark: 0x3a1214, horn: 0x2a2226, claw: 0xd8c07a, loin: 0x2a2428, eye: { c: 0xffd040, glow: 1, op: .95 }, mark: 0x5a0c10 },
    dress(K, m, P) {
      const to = P.torso, H = {};
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) K.box(to, .1, .06, .02, "mark", s * .1, .5 - i * .14, .145, 0, 0, s * .4);
      const crown = K.grp(P.head, 0, .22, 0); K.cyl(crown, .18, .24, .12, "dark", 0, 0, 0, 0, 0, 0, 8); for (const s of [-1, 1]) { const h = K.grp(crown, s * .2, .02, 0); for (let i = 0; i < 4; i++) K.cone(h, .07 - i * .012, .16, "horn", s * (.05 + i * .09), .03 + i * .07 - (i > 2 ? .06 : 0), 0, 0, 0, s * (-1.2 + i * .45), 5); }
      for (let i = 0; i < 3; i++) K.cone(crown, .03, .12, "horn", (i - 1) * .08, .1, .1, .2, 0, 0, 4);
      K.box(P.hips, .5, .16, .32, "loin", 0, -.02, 0); for (let i = 0; i < 6; i++) K.cone(P.hips, .03, .2, "claw", -.22 + i * .088, -.14, .17, Math.PI - .3, 0, (i - 2.5) * .15, 4);
      for (const k of ["armL", "armR"]) { const a = P[k]; if (a && a.sh) K.cone(a.sh, .05, .22, "horn", (k === "armR" ? 1 : -1) * .14, -.05, 0, 0, 0, (k === "armR" ? -1 : 1) * 1.2, 4); }
      for (const s of [-1, 1]) H["eye" + s] = K.sph(P.head, .032, "eye", s * .09, .07, .245, 1.2, 1, .5);
      return H;
    },
  },
  /* ---- ELITE · Graveseam Hulk (stitched green brute in a torn coat) */
  graveseam: {
    ref: "IMG_2725.jpeg", look: { body: "male", build: "heavy", face: "strong", hairstyle: "short", hair: "#141416", eyes: "#d8e0a0", skin: "#9ab87a", outfit: "#3a2c22", headband: "none" }, scale: 1.32,
    pal: { coat: 0x46504a, coatD: 0x2c3430, vest: 0x3a2c22, bolt: 0xb8bcc4, stitch: 0x2a2a2a, pants: 0x4a3a2a, skin: 0x9ab87a },
    dress(K, m, P) {
      const to = P.torso, H = {};
      K.box(to, .66, .74, .06, "coat", 0, .3, -.18); for (const s of [-1, 1]) { K.box(to, .14, .74, .36, "coat", s * .28, .3, 0); K.box(to, .26, .12, .42, "coat", s * .32, .66, 0); }
      K.box(to, .22, .5, .02, "vest", 0, .3, .15); for (let i = 0; i < 4; i++) K.sph(to, .015, "bolt", 0, .46 - i * .1, .165);
      for (let i = 0; i < 7; i++) K.cone(to, .06, .2, "coatD", -.3 + i * .1, -.12, -.17 + (i % 2) * .02, Math.PI, 0, 0, 3);
      for (const s of [-1, 1]) { K.cyl(P.head, .04, .04, .1, "bolt", s * .26, -.16, 0, 0, 0, Math.PI / 2, 6); K.box(P.head, .02, .004, .08, "stitch", s * .12, .2, .24); }
      K.box(P.head, .3, .006, .02, "stitch", 0, .12, .25);
      for (const k of ["legL", "legR"]) { const l = P[k]; if (l && l.hp) K.box(l.hp, .2, .44, .2, "pants", 0, -.2, 0); }
      for (const k of ["armL", "armR"]) { const a = P[k]; if (a && a.sh) { K.box(a.sh, .3, .3, .3, "coat", 0, -.1, 0); for (let i = 0; i < 3; i++) K.cone(a.sh, .05, .12, "coatD", -.1 + i * .1, -.28, 0, Math.PI, 0, 0, 3); } }
      return H;
    },
  },
  /* ---- ELITE / event commander · Crimson Thornknight (spiked red plate, long red plume, torn cape) */
  thornknight: {
    ref: "IMG_2732.JPG", look: { body: "male", build: "broad", face: "strong", hairstyle: "short", hair: "#8a2a14", eyes: "#3aa8ff", skin: "#c83a3a", outfit: "#b8323a", headband: "none" }, scale: 1.2,
    pal: { plate: 0xb8323a, plateD: 0x7a1a20, bone: 0xf0d0c0, cape: 0x8a2a14, plume: 0xa83a18, visor: { c: 0x3aa8ff, glow: 1, op: .95 }, steel: 0x9aa0aa },
    dress(K, m, P) {
      const to = P.torso, H = {};
      K.box(to, .52, .54, .32, "plate", 0, .3, 0); for (let i = 0; i < 3; i++) { K.box(to, .54, .03, .33, "bone", 0, .1 + i * .1, 0); }
      K.cone(to, .05, .12, "steel", 0, .2, .17, Math.PI / 2, 0, 0, 4); for (const s of [-1, 1]) K.cone(to, .03, .08, "steel", s * .14, .5, .17, Math.PI / 2, 0, 0, 4);
      // helm with a visor slit and long side horns, a red plume
      const helm = K.box(P.head, .52, .52, .52, "plate", 0, .08, 0); K.box(helm, .3, .04, .02, "visor", 0, .02, .262); for (const s of [-1, 1]) K.cone(P.head, .04, .42, "plate", s * .2, .44, .05, -.1, 0, s * -.15, 4); K.cone(P.head, .05, .3, "plateD", 0, .4, .2, .3, 0, 0, 4);
      const pl = K.grp(P.head, 0, .32, -.1); for (let i = 0; i < 5; i++) K.box(pl, .1 - i * .01, .2, .08, "plume", 0, -i * .17, -.06 - i * .03, .3 + i * .1, 0, 0); H.braid = pl;
      // spiked pauldrons (layered, bone-edged)
      for (const s of [-1, 1]) { const pd = K.grp(to, s * .36, .62, 0); K.box(pd, .3, .22, .44, "plate", 0, 0, 0); K.box(pd, .32, .03, .46, "bone", 0, .1, 0); for (let i = 0; i < 4; i++) K.cone(pd, .035, .3, i % 2 ? "bone" : "plate", s * .12, .05 + (i % 2) * .08, -.15 + i * .1, 0, 0, s * (-1 + i * .12), 4); K.cone(pd, .03, .32, "plate", s * .2, -.05, 0, 0, 0, s * -1.57, 4); }
      for (const k of ["armL", "armR"]) { const a = P[k]; if (a && a.el) { K.box(a.el, .24, .26, .24, "plate", 0, -.14, 0); K.cone(a.el, .03, .18, "bone", (k === "armR" ? 1 : -1) * .13, -.12, 0, 0, 0, (k === "armR" ? -1 : 1) * 1.57, 4); } }
      for (let i = 0; i < 4; i++) K.box(P.hips, .5, .04, .32, i % 2 ? "bone" : "plate", 0, -.06 - i * .06, 0);
      // the cape: torn red, behind
      const cape = K.grp(to, 0, .66, -.2); K.box(cape, .7, 1.2, .03, "cape", 0, -.6, 0, .08, 0, 0); for (let i = 0; i < 6; i++) K.cone(cape, .06, .22, "cape", -.3 + i * .12, -1.28, -.05, Math.PI, 0, 0, 3);
      return H;
    },
    weapon: "sw_hollowhorn",
  },
};

DESIGNS.shade = {
  ref: "IMG_2731.JPG", look: { body: "male", build: "athletic", face: "sharp", hairstyle: "spiky", hair: "#0a0a12", eyes: "#8a6cff", skin: "#14141e", outfit: "#0e0e16", headband: "none" }, scale: 1.02,
  pal: { dark: 0x0e0e16, edge: { c: 0x6a5cff, glow: 1, op: .7 }, eye: { c: 0xa48cff, glow: 1, op: 1 }, mist: { c: 0x2a1a5a, glow: 1, op: .18 } },
  dress(K, m, P) {
    const to = P.torso, H = {};
    K.box(to, .5, .5, .3, "dark", 0, .3, 0); for (const s of [-1, 1]) { K.cone(to, .05, .3, "dark", s * .3, .74, 0, 0, 0, s * -.7, 4); K.box(to, .01, .44, .01, "edge", s * .12, .32, .16); }
    for (let i = 0; i < 5; i++) K.cone(P.hips, .07, .36, "dark", -.2 + i * .1, -.2, -.1 + (i % 2) * .16, Math.PI, 0, 0, 3);
    for (const s of [-1, 1]) H["eye" + s] = K.sph(P.head, .035, "eye", s * .09, .07, .25, 1.4, .7, .5);
    const mist = K.sph(m.root, 1, "mist", 0, .9, 0, .8, 1.1, .8); H.aura = mist;
    const hand = P.armR && P.armR.el; if (hand) { const d = K.grp(hand, 0, -.33, .03); d.rotation.x = -1.3; K.cone(d, .035, .5, "edge", 0, .25, 0, 0, 0, 0, 3); H.sword = d; }
    return H;
  },
};

/* ---------------------------------------------------------------- the frost beast (own quadruped on a hidden rig) */
export const BEAST = {
  rimefang: { ref: "IMG_2728.jpeg", scale: 1, pal: { fur: 0xe8eef4, furD: 0x8aa4c8, ice: { c: 0x8ad8ff, em: 0x0a2a40 }, scar: 0x7a3a34, eye: { c: 0xff2020, glow: 1, op: .95 }, claw: 0xc8d8f0, nose: 0x1a1a22 } },
  rimefang_elder: { ref: "IMG_2728.jpeg", scale: 1.9, pal: { fur: 0xd8e4f0, furD: 0x5a78a8, ice: { c: 0x6ac8ff, em: 0x1a5a90 }, scar: 0x6a2a2a, eye: { c: 0xff1010, glow: 1, op: 1 }, claw: 0xa8c8f0, nose: 0x10101a, aura: { c: 0x9ae0ff, glow: 1, op: .14 } } },
};
export function buildBeast(T, base, id) {
  const D = BEAST[id] || BEAST.rimefang, K = kit(T, D.pal), H = {};
  if (base && base.root) base.root.traverse((o) => { if (o.isMesh && !o.userData.b107) o.visible = false; });
  const root = base && base.root ? base.root : new T.Group();
  const B = K.grp(root, 0, 0, 0); B.scale.setScalar(D.scale); H.body = B;
  const torso = K.grp(B, 0, .95, 0); H.torso = torso;
  K.sph(torso, .5, "fur", 0, 0, -.1, 1.05, .92, 1.5); K.sph(torso, .44, "fur", 0, .08, .45, 1.08, 1, 1); K.sph(torso, .36, "furD", 0, -.22, -.1, 1.2, .7, 1.4);
  K.box(torso, .16, .1, .9, "scar", .2, .32, .2, 0, 0, .5); K.box(torso, .9, .08, .08, "scar", 0, .2, .55, 0, 0, .2);
  for (let i = 0; i < 9; i++) { const z = .55 - i * .17, h = .25 + (i === 3 ? .45 : (i % 3) * .08); K.cone(torso, .07, h, i % 2 ? "ice" : "furD", (i % 2 - .5) * .12, .42 + h / 2 - .05, z, -.35, 0, (i % 2 - .5) * .4, 4); }
  const head = K.grp(torso, 0, .1, .9); H.head = head;
  K.sph(head, .3, "fur", 0, 0, 0, 1.05, .95, 1.1); K.box(head, .26, .2, .3, "fur", 0, -.08, .24); K.sph(head, .05, "nose", 0, -.02, .4); K.box(head, .22, .06, .22, "furD", 0, -.2, .2);
  for (const s of [-1, 1]) { H["eye" + s] = K.sph(head, .055, "eye", s * .13, .08, .27, 1.3, .8, .6); K.cone(head, .08, .16, "furD", s * .18, .26, -.05, 0, 0, s * -.4, 4); for (let i = 0; i < 3; i++) K.cone(head, .05, .3, i % 2 ? "ice" : "furD", s * (.15 + i * .04), .22, -.18 - i * .05, -.9, 0, s * -.5, 4); K.cone(head, .015, .08, "claw", s * .07, -.2, .36, Math.PI, 0, 0, 3); }
  const legs = []; for (const [x, z] of [[-.32, .45], [.32, .45], [-.3, -.6], [.3, -.6]]) { const hip = K.grp(torso, x, -.1, z); const up = K.box(hip, .24, .5, .26, "fur", 0, -.25, 0); const kn = K.grp(hip, 0, -.48, 0); K.box(kn, .2, .4, .22, "furD", 0, -.18, 0); K.box(kn, .26, .1, .3, "fur", 0, -.38, .04); for (let i = 0; i < 3; i++) K.cone(kn, .025, .1, "claw", -.08 + i * .08, -.42, .2, Math.PI / 2, 0, 0, 3); legs.push({ hip, kn, up }); } H.legs = legs;
  const tail = K.cone(torso, .1, .4, "furD", 0, .1, -.9, -2, 0, 0, 5); H.tail = tail;
  if (D.pal.aura) { const a = K.sph(B, 1, "aura", 0, 1, 0, 1.3, .9, 1.8); a.visible = true; H.aura = a; }
  H.beast = true; H.mats = K.M;
  return H;
}
export function animBeast(H, dt, st) {
  if (!H || !H.legs) return; const t = (H.t = (H.t || 0) + dt), sp = Math.min(1.5, (st && st.speed || 0) / 5), s = st && st.state;
  const ph = t * (4 + sp * 5);
  H.legs.forEach((L, i) => { const k = (i === 0 || i === 3) ? 0 : Math.PI; L.hip.rotation.x = Math.sin(ph + k) * .55 * sp; L.kn.rotation.x = Math.max(0, -Math.sin(ph + k)) * .6 * sp; });
  H.torso.position.y = .95 + Math.abs(Math.sin(ph)) * .04 * sp; H.torso.rotation.x = 0;
  if (s === "heavy") { H.torso.rotation.x = -.45; H.torso.position.y = 1.15; H.legs[0].hip.rotation.x = -1.1; H.legs[1].hip.rotation.x = -1.1; }
  else if (s === "cast") { H.head.rotation.x = -.5 + Math.sin(t * 18) * .05; }
  else H.head.rotation.x = Math.sin(t * 1.3) * .06;
  if (H.tail) H.tail.rotation.y = Math.sin(t * 3) * .3;
}

/* ---------------------------------------------------------------- build entry */
export function dressModel(T, m, id) {
  const D = DESIGNS[id]; if (!D || !m || !m.root) return null;
  const K = kit(T, D.pal), P = m.parts || {}, H = D.dress(K, m, P) || {};
  if (D.weapon && P.armR && P.armR.el) { const w = weaponMesh(T, D.weapon, 0); w.position.set(0, -.34, .03); w.rotation.x = -1.25; P.armR.el.add(w); H.sword = w; }
  H.mats = K.M; H.id = id; return H;
}
export function triCount(root) { let n = 0; root.traverse((o) => { if (o.isMesh && o.visible !== false) { const g = o.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); return Math.round(n); }
