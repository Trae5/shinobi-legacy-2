/* ux107.js (up107) - Shinobi Legacy: Remastered, the boss gear you can wear. Original designs and names only.
   Seven outfits, each a rare boss drop (never sold), built on the up83 fitted cloak (ux_fit.fitCloak) the same way as
   the up99c outfits, so they are measured on every body and build, follow the pose and hide in transformations:
     Hollowgate Coat        Varek:   long open black coat, hood folded on the back, steel seams, and the shadow
                                     pauldron on the left shoulder with blue-edged claws
     Ashen Warlord Armor    Shuraen: crimson chest plate over dark navy lacquer, high collar, layered shoulder lames,
                                     cord knots and tassets; hair-free (your own hair stays as it is)
     Vermilion Regent Suit  Regent:  white suit jacket, black lapels, the shirt V and a dark tie, a red pocket square
     Vermilion Demon Coat   Regent:  open crimson long coat, gold trim, a gold horned crest on the back, gold shoulder spikes
     Pale Archon Plate      Seryth:  black breastplate with a gold V and collar, gold-banded pauldrons, gold waist band
     Azure Sovereign Coat   Azure Sovereign (up100): high-collared black long coat, crimson lining, gold filigree, a teal sash
     Thornknight Plate      Crimson Thornknight (elite, very rare): spiked crimson plate, bone bands, spiked pauldrons
   ux_main.cosBuild hands shop items here; null means "not mine" (looks keyed "b7:"). Looks only, no stats. */
import { V, hexN, mix, shade, tube, box, ell, xform, lowFx } from "./ux_geo.js?v=up75";
import * as M from "./ux_models.js?v=up99";
import { LOOKS, ITEMS107 } from "./b107_gear.js?v=up107";

const W = typeof window !== "undefined" ? window : globalThis;
export const VERSION = "up107";
const PI = Math.PI, TAU = PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
const wrapA = (a) => { a = ((a + PI) % TAU + TAU) % TAU - PI; return a <= -PI + 1e-9 ? PI : a; };
void mix; void xform; void tube;

/* looks and items: b107_gear.js (shared with the catalog and the server) */
export { LOOKS, ITEMS107 };

/* ================================================================ surface of a fitted cloak (XTRA.fit) */
// (a, T): a = angle around the body (0 = back, +-PI = front), T = row: 0 = neck .. nvY = yoke edge .. nvY + nvS = hem.
// at() returns the point in the torso frame, pushed out by e along the body radius
function surface(o) {
  const { plan, nu, nvY, nvS, yokeG, skG, pivY } = o, A = plan.A, NT = nvY + nvS;
  const bil = (G, nI, u, fi) => { const fj = clamp(u, 0, 1) * nu, j0 = Math.min(nu - 1, Math.floor(fj)), kj = fj - j0; fi = clamp(fi, 0, nI); const i0 = Math.min(nI - 1, Math.floor(fi)), ki = fi - i0;
    const a = G[j0][i0], b = G[j0 + 1][i0], c = G[j0][i0 + 1], d = G[j0 + 1][i0 + 1]; return [0, 1, 2].map((k) => lerp(lerp(a[k], b[k], kj), lerp(c[k], d[k], kj), ki)); };
  const uOf = (a) => { a = wrapA(a); return clamp(a / (2 * A) + 0.5, 0, 1); };
  const raw = (a, T) => { const u = uOf(a); if (T <= nvY) return bil(yokeG, nvY, u, T); const p = bil(skG, nvS, u, T - nvY); return [p[0], p[1] + pivY, p[2]]; };
  // the surface normal (finite differences across both directions), pointing away from the body
  const nrm = (a, T) => { const p = raw(a, T), r = Math.hypot(p[0], p[2]) || 1, rad = [p[0] / r, 0, p[2] / r];
    const lo = T <= nvY ? 0 : nvY + 1e-3, hi = T <= nvY ? nvY : NT, T0 = clamp(T - 0.3, lo, hi), T1 = clamp(T + 0.3, lo, hi), da = V.sub(raw(a + 0.03, T), raw(a - 0.03, T)), dt = V.sub(raw(a, T1), raw(a, T0));   // never across the yoke / skirt seam
    let n = V.cross(da, dt); const l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-9) return rad; n = V.mul(n, 1 / l); if (n[0] * rad[0] + n[2] * rad[2] + n[1] * 0.2 < 0) n = V.mul(n, -1);
    // a fold or the yoke/skirt seam can tip it: keep it within ~60 degrees of the horizontal outward direction
    if (n[0] * rad[0] + n[2] * rad[2] < 0.3) { n = V.norm(V.add(n, V.mul(rad, 0.6))); } return n; };
  const at = (a, T, e = 0) => { const p = raw(a, T); if (!e) return p; return V.add(p, V.mul(nrm(a, T), e)); };
  return { at, nrm, NT, nvY, nvS, pivY, A };
}
// emitter: geometry in the torso frame, each triangle sent to the yoke (above the split) or the skirt (pivot frame)
function emitter(o, S) {
  const { by, bs } = o, split = S.at(0, S.nvY, 0)[1] - 0.005, piv = S.pivY;
  const toS = (p) => [p[0], p[1] - piv, p[2]];
  const tri = (c, a, b, d, force) => { const y = (a[1] + b[1] + d[1]) / 3, sk = force ? force === "s" : y < split; if (sk) bs.t(c, toS(a), toS(b), toS(d)); else by.t(c, a, b, d); };
  const q = (c, a, b, d, e, force) => { tri(c, a, b, d, force); tri(c, a, d, e, force); };
  // a GB-like target for the ux_geo builders (box, tube, ell): every triangle routed by height (or forced)
  const gb = (force) => ({ t: (c, a, b, d) => tri(c, a, b, d, force), q: (c, a, b, d, e) => q(c, a, b, d, e, force), with: (xf, fn) => { const P = gbx(force, xf); fn(P); } });
  const gbx = (force, xf) => ({ t: (c, a, b, d) => tri(c, xf(a), xf(b), xf(d), force), q: (c, a, b, d, e) => q(c, xf(a), xf(b), xf(d), xf(e), force) });
  return { tri, q, gb, split };
}
// a patch on the surface: angles a0..a1 (unwrapped), rows T0..T1, pushed out by e(a, T) metres; split at the front seam
function patch(S, X, col, a0, a1, T0, T1, e, na = 6, nt = 6, force) {
  const ef = typeof e === "function" ? e : () => e, cf = typeof col === "function" ? col : () => col;
  const seg = (b0, b1, n) => { const G = []; for (let i = 0; i <= nt; i++) { const T = lerp(T0, T1, i / nt), R = []; for (let j = 0; j <= n; j++) { const a = lerp(b0, b1, j / n); R.push(S.at(a, T, ef(a, T))); } G.push(R); }
    for (let i = 0; i < nt; i++) for (let j = 0; j < n; j++) X.q(cf((j + 0.5) / n, (i + 0.5) / nt), G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j], force); return G; };
  // the cloak's columns stop at +-A: a patch that crosses the front (a = PI) is two patches meeting there
  const w0 = a0, w1 = a1; if (w0 < PI && w1 > PI) { const k = Math.max(1, Math.round(na * (PI - w0) / (w1 - w0))); return [seg(w0, PI - 1e-4, k), seg(-PI + 1e-4, w1 - TAU, Math.max(1, na - k))]; }
  if (w0 < -PI && w1 > -PI) { const k = Math.max(1, Math.round(na * (-PI - w0) / (w1 - w0))); return [seg(w0 + TAU, PI - 1e-4, k), seg(-PI + 1e-4, w1, Math.max(1, na - k))]; }
  return [seg(w0, w1, na)];
}
// a band of width w (metres) along a path of [a, T] points on the surface, raised e
function band(S, X, col, path, w, e, n = 3, force) {
  const P = []; for (let k = 0; k < path.length - 1; k++) for (let s = 0; s < n; s++) { const t = s / n; P.push([lerp(path[k][0], path[k + 1][0], t), lerp(path[k][1], path[k + 1][1], t)]); } P.push(path[path.length - 1]);
  const pts = P.map(([a, T]) => S.at(a, T, e)), L = [], R = [];
  for (let k = 0; k < pts.length; k++) { const p = pts[k], t = V.norm(V.sub(pts[Math.min(pts.length - 1, k + 1)], pts[Math.max(0, k - 1)])), nrm = S.nrm(P[k][0], P[k][1]), sd = V.norm(V.cross(t, nrm));
    L.push(V.add(p, V.mul(sd, w / 2))); R.push(V.sub(p, V.mul(sd, w / 2))); }
  for (let k = 0; k < pts.length - 1; k++) X.q(typeof col === "function" ? col(k / (pts.length - 1)) : col, L[k], L[k + 1], R[k + 1], R[k], force);
  return pts;
}
// local frame on the surface at (a, T): o = origin pushed out e, x = around (a grows), y = up, n = out
function frameAt(S, a, T, e) {
  const p = S.at(a, T, e), q = S.at(a + 0.02, T, e), n = S.nrm(a, T);
  let x = V.norm(V.sub(q, p)); const y = V.norm(V.cross(x, n)); x = V.norm(V.cross(n, y)); return { p, x, y, n };   // right-handed: x around, y up, n out
}
const onFrame = (F) => (q) => V.add(F.p, V.add(V.mul(F.x, q[0]), V.add(V.mul(F.y, q[1]), V.mul(F.n, q[2]))));
// a box standing on the surface (centre at (a, T), raised so its back face sits e out)
function plateBox(S, X, col, a, T, s, e, force) { const F = frameAt(S, a, T, e + s[2] / 2); X.gb(force).with(onFrame(F), (G) => box(G, col, [0, 0, 0], s)); return F; }
// a flat polygon on the surface frame (both faces)
function decal(S, X, col, a, T, pts, e, sc = 1, force) { const F = frameAt(S, a, T, e), m = onFrame(F), c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
  for (let j = 0; j < pts.length; j++) { const A0 = m([pts[j][0] * sc, pts[j][1] * sc, 0]), B0 = m([pts[(j + 1) % pts.length][0] * sc, pts[(j + 1) % pts.length][1] * sc, 0]), O = m([c[0] * sc, c[1] * sc, 0]); X.tri(col, O, A0, B0, force); } }

/* ================================================================ pieces */
const SHOULDER = PI / 2;
function pads(S, X, L, o, { col, rim, rows = 3, e0 = 0.018, wide = 0.62, lo, only }) {   // layered shoulder plates over each shoulder, on the yoke
  const nvY = S.nvY;
  for (const s of only ? [only] : [-1, 1]) for (let k = 0; k < rows; k++) { const T0 = nvY * (0.18 + k * 0.22), T1 = Math.min(nvY, T0 + nvY * 0.42), e = e0 + k * 0.007, w = wide * (1 - k * 0.08);
    patch(S, X, k === rows - 1 && rim != null ? rim : shade(col, 1 - k * 0.06), s * SHOULDER - w, s * SHOULDER + w, T0, T1, (a, T) => e + 0.012 * Math.sin(clamp((T - T0) / (T1 - T0), 0, 1) * PI) + 0.01 * ((T - T0) / (T1 - T0)), lo ? 4 : 7, lo ? 2 : 3, "y");
    if (rim != null && !lo) band(S, X, rim, [[s * SHOULDER - w, T1], [s * SHOULDER + w, T1]], 0.012, e + 0.012, 4, "y"); }
}
function rivets(S, X, col, list, e, lo) { if (lo) return; for (const [a, T] of list) { const F = frameAt(S, a, T, e); ell(X.gb(), col, F.p, [0.009, 0.009, 0.009], 5, 3); } }
function buckle(S, X, col, strap, a, T, e, w = 0.042, h = 0.036) { plateBox(S, X, col, a, T, [w, h, 0.008], e); plateBox(S, X, strap, a, T, [w * 0.5, h * 0.62, 0.006], e + 0.007); }
const G_ = (G, m) => ({ t: (c, p, q, r) => G.t(c, m(p), m(q), m(r)), q: (c, p, q, r, s) => G.q(c, m(p), m(q), m(r), m(s)) });
const DIAMOND = (r) => [[0, r], [r * 0.72, 0], [0, -r], [-r * 0.72, 0]];

// a four-sided spike standing on the surface at (a, T): r base half-width, len, leaning `out` (0 straight out, 1 up)
function spike(S, X, col, a, T, e, r, len, up, side, force) {
  const F = frameAt(S, a, T, e), d = V.norm(V.add(V.mul(F.n, 1 - Math.abs(up)), V.add(V.mul(F.y, up), V.mul(F.x, side || 0))));
  let s = V.cross(d, F.y); if (Math.hypot(s[0], s[1], s[2]) < 1e-4) s = F.x; s = V.norm(s); const u = V.norm(V.cross(s, d));
  const P = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([p, q]) => V.add(F.p, V.add(V.mul(s, p * r), V.mul(u, q * r)))), tip = V.add(F.p, V.mul(d, len));
  for (let j = 0; j < 4; j++) { const k = (j + 1) % 4; X.tri(j % 2 ? shade(col, 0.82) : col, tip, P[j], P[k], force); X.tri(shade(col, 0.6), F.p, P[k], P[j], force); }
}
const CREST = [[0, -0.07], [0.03, -0.02], [0.07, 0.05], [0.035, 0.03], [0, 0.07], [-0.035, 0.03], [-0.07, 0.05], [-0.03, -0.02]];   // a horned crown, point down (our own)
const GATE = [[-0.045, -0.05], [-0.025, -0.05], [-0.025, 0.02], [0, 0.045], [0.025, 0.02], [0.025, -0.05], [0.045, -0.05], [0.045, 0.03], [0, 0.07], [-0.045, 0.03]];   // an arched gate (our own)
function detail(o) {
  const { L, lo } = o, S = surface(o), X = emitter(o, S), NT = S.NT, nvY = S.nvY, nvS = S.nvS, A = S.A, Tw = (v) => nvY + v * nvS, k = L.x99;
  if (k === "b7:gate") {   // seams down the front edges, the shadow pauldron on the left shoulder, a gate sigil on the back
    for (const s of [-1, 1]) band(S, X, L.seam, [[s * (A - 0.06), nvY * 0.1], [s * (A - 0.06), NT - 0.2]], 0.008, 0.006, lo ? 4 : 8);
    band(S, X, shade(L.c1, 0.7), [-1.7, -0.9, 0, 0.9, 1.7].map((a) => [a, Tw(0.05)]), 0.03, 0.008, 3);   // the belt line on the back
    const sh = -SHOULDER; pads(S, X, L, o, { col: L.shadow, rim: L.edge, rows: 3, e0: 0.02, wide: 0.6, lo, only: -1 });
    const n = lo ? 3 : 5; for (let i = 0; i < n; i++) { const a = sh + (i - (n - 1) / 2) * 0.24; spike(S, X, L.shadow, a, nvY * 0.42, 0.04, 0.022, 0.1 + (i % 2) * 0.05, 0.25, -0.75, "y"); if (!lo) spike(S, X, L.edge, a, nvY * 0.42, 0.044, 0.008, 0.08 + (i % 2) * 0.045, 0.25, -0.75, "y"); }
    decal(S, X, L.seam, 0, nvY * 0.95, GATE, 0.008, 1.15); decal(S, X, L.edge, 0, nvY * 0.95, GATE, 0.01, 0.9);
    return;
  }
  if (k === "b7:warlord") {   // crimson chest plate, belly lames, shoulder lames with crimson edges, cords, tassets
    patch(S, X, (u, v) => (v < 0.1 ? L.crimL : shade(L.crim, 1.04 - v * 0.14)), PI - 0.95, PI + 0.95, nvY * 0.5, Tw(0.18), (a, T) => 0.016 + 0.01 * Math.cos(clamp((a - PI) / 0.95, -1, 1) * PI / 2), lo ? 6 : 10, lo ? 4 : 7);
    band(S, X, L.crimL, [[PI - 0.95, Tw(0.18)], [PI + 0.95, Tw(0.18)]], 0.014, 0.024, 4);
    for (let i = 0; i < 2; i++) { const v0 = 0.22 + i * 0.12, v1 = v0 + 0.1; patch(S, X, i % 2 ? L.c2 : shade(L.c1, 1.08), PI - 1.1, PI + 1.1, Tw(v0), Tw(v1), 0.016 + i * 0.002, lo ? 6 : 10, 1); band(S, X, L.crim, [[PI - 1.1, Tw(v1)], [PI + 1.1, Tw(v1)]], 0.008, 0.02 + i * 0.002, 6); }
    patch(S, X, shade(L.c1, 0.92), -0.95, 0.95, nvY * 0.5, Tw(0.4), 0.012, lo ? 6 : 10, lo ? 3 : 6);   // back plate
    pads(S, X, L, o, { col: L.c1, rim: L.crim, rows: 3, e0: 0.022, wide: 0.66, lo });
    for (const s of [-1, 1]) for (let i = 0; i < (lo ? 2 : 4); i++) plateBox(S, X, L.cord, s * (SHOULDER + 0.22), Tw(0.08 + i * 0.1), [0.026, 0.03, 0.016], 0.016);
    const nt = lo ? 6 : 8; for (let i = 0; i < nt; i++) { const a0 = -PI + 0.04 + (i / nt) * TAU, a1 = a0 + TAU / nt - 0.08;   // tassets: plates around the skirt with gaps
      patch(S, X, (u, v) => (v > 0.84 ? L.crim : i % 2 ? L.c2 : L.c1), a0, a1, Tw(0.5), Tw(0.99), (a, T) => 0.012 + 0.012 * ((T - Tw(0.5)) / (Tw(0.99) - Tw(0.5))), lo ? 2 : 3, lo ? 2 : 4, "s"); }
    return;
  }
  if (k === "b7:suit") {   // the shirt V, the tie, black lapel edges, buttons, the pocket square
    patch(S, X, L.shirt, PI - 0.26, PI + 0.26, 0, nvY * 1.15, (a, T) => 0.006 + 0.002 * (1 - T / (nvY * 1.15)), lo ? 3 : 5, lo ? 3 : 5);
    band(S, X, L.tie, [[PI - 0.0001, nvY * 0.12], [PI - 0.0001, nvY * 1.1], [PI - 0.0001, Tw(0.35)]], 0.03, 0.012, lo ? 2 : 4);
    plateBox(S, X, shade(L.tie, 1.25), PI - 0.0001, nvY * 0.14, [0.04, 0.032, 0.012], 0.012);
    for (const s of [-1, 1]) { band(S, X, L.lapel, [[s * (PI - 0.3), nvY * 0.02], [s * (PI - 0.3), nvY * 0.6], [s * (PI - 0.16), nvY * 1.2]], 0.02, 0.01, lo ? 2 : 4); }
    rivets(S, X, L.lapel, [[PI - 0.12, Tw(0.05)], [PI - 0.12, Tw(0.3)]], 0.012, lo);
    plateBox(S, X, L.square, PI - 0.62, nvY * 0.8, [0.05, 0.03, 0.008], 0.012);
    band(S, X, shade(L.c1, 0.86), [[PI - 0.85, Tw(0.4)], [PI - 0.45, Tw(0.4)]], 0.012, 0.01, 2);   // a pocket flap
    return;
  }
  if (k === "b7:demon") {   // gold edges, a gold crest on the back, gold spikes on the shoulders
    for (const s of [-1, 1]) band(S, X, L.gold, [[s * (A - 0.04), 0], [s * (A - 0.04), NT - 0.05]], 0.018, 0.007, lo ? 4 : 8);
    band(S, X, L.gold, [-A + 0.02, -A * 0.6, -A * 0.2, A * 0.2, A * 0.6, A - 0.02].map((a) => [a, NT - 0.25]), 0.03, 0.008, lo ? 4 : 8, "s");
    band(S, X, L.gold, [-1.8, -0.9, 0, 0.9, 1.8].map((a) => [a, nvY * 0.06]), 0.028, 0.008, 3);
    decal(S, X, L.deep, 0, nvY * 1.0, CREST, 0.008, 1.25); decal(S, X, L.gold, 0, nvY * 1.0, CREST, 0.011, 1.0);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) spike(S, X, L.gold, s * (SHOULDER + (i - 1) * 0.22), nvY * 0.48, 0.02, 0.016, 0.09 + (i === 1 ? 0.03 : 0), 0.3, s * 0.6, "y");
    return;
  }
  if (k === "b7:archon") {   // gold V, gold collar band, banded pauldrons, gold waist band, a small gold point at the chest
    for (const s of [-1, 1]) band(S, X, L.gold, [[s * (PI - 0.55), nvY * 0.55], [s * (PI - 0.03), Tw(0.35)]], 0.02, 0.018, lo ? 3 : 5);
    patch(S, X, (u, v) => shade(L.c1, 1.1 - v * 0.15), PI - 0.85, PI + 0.85, nvY * 0.5, Tw(0.5), 0.012, lo ? 6 : 10, lo ? 3 : 6);
    decal(S, X, L.gold, PI - 0.0001, Tw(0.42), [[0, -0.04], [0.03, 0.01], [-0.03, 0.01]], 0.02, 1);
    band(S, X, L.gold, [-PI + 0.01, -2.2, -1.4, -0.6, 0, 0.6, 1.4, 2.2, PI - 0.01].map((a) => [a, nvY * 0.1]), 0.026, 0.012, 2);
    band(S, X, L.gold, [-PI + 0.01, -2.2, -1.4, -0.6, 0, 0.6, 1.4, 2.2, PI - 0.01].map((a) => [a, Tw(0.9)]), 0.04, 0.014, 2);
    pads(S, X, L, o, { col: L.c1, rim: L.gold, rows: 3, e0: 0.022, wide: 0.66, lo });
    patch(S, X, shade(L.c1, 0.9), -0.9, 0.9, nvY * 0.5, Tw(0.6), 0.012, lo ? 6 : 10, lo ? 3 : 6);
    return;
  }
  if (k === "b7:sovereign") {   // gold filigree on the edges and the hem, gold shoulder lines, a teal sash at the waist
    for (const s of [-1, 1]) { band(S, X, L.gold, [[s * (A - 0.04), 0], [s * (A - 0.04), NT - 0.05]], 0.014, 0.007, lo ? 4 : 8);
      if (!lo) for (let i = 0; i < 6; i++) decal(S, X, L.gold, s * (A - 0.13), Tw(0.1 + i * 0.15), DIAMOND(0.016), 0.008, 1); }
    band(S, X, L.gold, [-A + 0.02, -A * 0.6, -A * 0.2, A * 0.2, A * 0.6, A - 0.02].map((a) => [a, NT - 0.22]), 0.02, 0.008, lo ? 4 : 8, "s");
    for (const s of [-1, 1]) band(S, X, L.gold, [[s * (SHOULDER - 0.7), nvY * 0.5], [s * SHOULDER, nvY * 0.5], [s * (SHOULDER + 0.7), nvY * 0.5]], 0.012, 0.01, 4, "y");
    band(S, X, L.sash, [-A + 0.05, -1.8, -0.9, 0, 0.9, 1.8, A - 0.05].map((a) => [a, Tw(0.02)]), 0.05, 0.012, 3);
    decal(S, X, L.gold, 0, nvY * 0.9, DIAMOND(0.045), 0.008, 1); decal(S, X, L.c1, 0, nvY * 0.9, DIAMOND(0.045), 0.01, 0.6);
    return;
  }
  if (k === "b7:thorn") {   // bone bands, a steel chest spike, spiked pauldrons
    for (let i = 0; i < 3; i++) band(S, X, L.bone, [-PI + 0.01, -2.2, -1.4, -0.6, 0, 0.6, 1.4, 2.2, PI - 0.01].map((a) => [a, Tw(0.15 + i * 0.25)]), 0.022, 0.014, 2);
    patch(S, X, (u, v) => shade(L.plate, 1.06 - v * 0.15), PI - 0.9, PI + 0.9, nvY * 0.5, Tw(0.12), 0.014, lo ? 6 : 10, lo ? 3 : 5);
    spike(S, X, L.steel, PI - 0.0001, Tw(0.32), 0.018, 0.018, 0.05, 0, 0);
    pads(S, X, L, o, { col: L.plate, rim: L.bone, rows: 3, e0: 0.022, wide: 0.66, lo });
    for (const s of [-1, 1]) for (let i = 0; i < (lo ? 2 : 4); i++) spike(S, X, i % 2 ? L.bone : L.plate, s * (SHOULDER + (i - 1.5) * 0.2), nvY * 0.45, 0.045, 0.018, 0.1 + (i % 2) * 0.04, 0.2, s * 0.7, "y");
    return;
  }
}
// chain into the earlier hooks (up99 / up99c own the other keys; ours always start with "b7:")
const prevFit = M.XTRA.fit; M.XTRA.fit = (o) => { if (o && o.L && typeof o.L.x99 === "string" && o.L.x99.startsWith("b7:")) return detail(o); return prevFit ? prevFit(o) : undefined; };

/* ================================================================ wearing */
const COAT_NAMES = /^(sageCoat|formCoat)$/;
function watch(model, ent) {   // a mode / sage coat hides the outfit (the coat goes over the body), it comes back after
  const u = model.root.userData, L = u.x107w || (u.x107w = []); L.push(ent);
  if (u.x107anim || typeof model.animate !== "function") return; u.x107anim = 1; const orig = model.animate;
  model.animate = function () { const r = orig.apply(this, arguments); try { tick(model); } catch (e) {} return r; };
}
export function tick(model) {
  const u = model.root.userData, L = u.x107w, T = model.parts && model.parts.torso; if (!L || !T) return;
  const coat = T.children.some((c) => COAT_NAMES.test(c.name) && c.visible !== false);
  for (let i = L.length - 1; i >= 0; i--) { const e = L[i]; if (e.dead()) { L.splice(i, 1); continue; }
    if (coat !== !!e.coatHid) { e.coatHid = coat; for (const o of e.objs) o.visible = !coat; }
    reChin(e.chin); }
}
function reChin(chin) {
  for (const c of chin || []) { const P = c.o.geometry && c.o.geometry.attributes.position; if (!P) continue; const a = P.array;
    for (let j = 0; j < c.ids.length; j++) { const k = c.ids[j] * 3; a[k] = c.pos[j * 3]; a[k + 1] = c.pos[j * 3 + 1]; a[k + 2] = c.pos[j * 3 + 2]; } P.needsUpdate = true; }
}
// keeps a vest under the chin: on a head that sits low and square (blocky) the neck line could rise into the jaw
function underChin(model, root, hb, keep = []) {
  const ctx = (typeof W.__SL2cctx === "function" && W.__SL2cctx()) || null, T = ctx && ctx.T3, hd = model.parts && model.parts.head; if (!T || !hd || !root) return 0;
  let RT = hd; while (RT.parent) RT = RT.parent; RT.updateWorldMatrix(true, true);
  const bb = new T.Box3(); if (hb && hb.length === 6) bb.set(new T.Vector3(hb[0], hb[1], hb[2]), new T.Vector3(hb[3], hb[4], hb[5]));   // the fitter's own head box
  else for (const ch of hd.children) if (ch.isMesh && !ch.userData.cos && ch.geometry) { ch.geometry.computeBoundingBox(); bb.union(ch.geometry.boundingBox.clone().applyMatrix4(ch.matrix)); }
  if (bb.isEmpty()) return 0; const inv = hd.matrixWorld.clone().invert(), v = new T.Vector3(), y0 = bb.min.y - 0.016; let n = 0;   // room for the idle nod
  root.traverse((o) => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; const P = o.geometry.attributes.position, M = inv.clone().multiply(o.matrixWorld), Mi = M.clone().invert(); let hit = 0;
    const ids = [];
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); if (v.y <= y0 || v.y > bb.min.y + 0.12 || v.x < bb.min.x - 0.004 || v.x > bb.max.x + 0.004 || v.z < bb.min.z - 0.004 || v.z > bb.max.z + 0.004) continue;
      v.y = y0; v.applyMatrix4(Mi); P.setXYZ(i, v.x, v.y, v.z); ids.push(i); hit++; }
    if (hit) { P.needsUpdate = true; o.geometry.computeBoundingSphere(); n += hit;
      // the fitter rebuilds the yoke from its rest shape every frame (arm follow): keep these vertices where they are now
      const pos = new Float32Array(ids.length * 3); ids.forEach((k, j) => { pos[j * 3] = P.getX(k); pos[j * 3 + 1] = P.getY(k); pos[j * 3 + 2] = P.getZ(k); }); keep.push({ o, ids: Int32Array.from(ids), pos }); } });
  return n;
}
// A = { d, hide, own, U, wearCloak, wearAcc, FIT, app }; true / false when handled, null when not an up107 item
export function cosBuild(it, L, K, A) {
  const { model, H } = K, P = model.parts || {}; if (!L || it.type !== "cloak" || typeof L.x99 !== "string" || !L.x99.startsWith("b7:")) return null;
  A.hide(P.cloak); if (A.U && A.U.cloak) for (const o of A.U.cloak.objs) A.hide(o);
  // a blocky head is a square box sitting low: a hood or a tall coat collar would cut its corners, so there the collar
  // is the short stand collar the vests use (the rest of the coat is the same)
  if (A.app && A.app.style === "blocky" && (L.collar === "hood" || (L.collar === "high" && L.collarH0 == null))) L = { ...L, collar: "high", collarH0: 0.085 };
  const h = A.wearCloak(model, L, A.d, { app: A.app }); if (!h) return false; h.root.userData.x99 = L.x99; h.root.userData.x99c = 1; h.root.userData.x107 = 1;
  const piv = h.root.getObjectByName("uxSkirt"), sw = model.root.userData.uxSway; if (piv && sw) for (const e of sw) if (e.piv === piv) { e.base = 0.02; e.amp = 0.12; e.w = 0.02; e.side = 0.02; }
  const chin = [];
  if (A.app && A.app.style === "blocky") try { let hb = null; try { const Fm = A.FIT && A.FIT.measure && A.FIT.measure(model, A.app); hb = Fm && Fm.head && Fm.head.bb; } catch (x) {} underChin(model, h.root, hb, chin); } catch (x) { A.FIT && A.FIT.report && A.FIT.report(x); }
  const hh = A.FIT && A.FIT.tagCloak ? A.FIT.tagCloak(model, h) : h;
  H.undo.push(() => (hh.remove ? hh.remove() : null)); A.own(h.objs); watch(model, { objs: h.objs.slice(), dead: () => !h.root.parent, chin });
  if (chin.length && typeof h.tick === "function") { const t0 = h.tick; h.tick = function () { const r = t0.apply(this, arguments); try { reChin(chin); } catch (x) {} return r; }; }
  return true;
}
