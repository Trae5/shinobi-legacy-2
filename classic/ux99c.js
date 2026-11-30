/* ux99c.js (up99c) - Shinobi Legacy: Remastered, the up99c outfit pass. Original designs and names only.
   Nine fitted outfits (13 shop entries with the colourways), all built on the up83 fitted cloak (ux_fit.fitCloak):
     Tetherbib Harness (Canvas / Slate)   a strapped bib over a fitted undershirt, straps crossed on the back
     Bastion Cuirass (Steel / Onyx)       buckled chest plates, high collar, riveted pauldrons, side straps
     Tidewalker Garb                      navy high-collar top, white arm wraps, white shorts and leg wraps
     Tidewalker Zip Jacket                the dark navy sleeved jacket variant with a front zip
     Thornline Flak Vest                  olive flak vest, rolled-scroll pouches, padded shoulders, high collar
     Grovewarden Flak Vest                forest flak vest with pouches and our own gold leaf-arrow back sigil
     Sashguard Wrap                       dark wrap top with a white diagonal guard sash and a sash belt
     Saddlehide Vest (Tan / Ink)          leather vest, layered stitched shoulder pads, buckled front straps
     Plumward Plate                       dark plum armour vest, gold-rimmed shoulder guards, ridged chest
     Emberveil Mantle                     short white mantle, a crimson ember hem in an uneven rhythm, a small
                                          ember-diamond seal on the back
   A vest is a fitted cloak with look.vest (the hem height below the waist line): ux_fit measures the body (every body
   and build), wraps the arms outside it, follows the shoulders and pushes the hem out of the legs every frame. The
   pieces on it (plates, straps, pouches, pads, sigils) are baked into the same meshes through the XTRA.fit hook, so
   they fit and move with it. Limb pieces (wraps, shorts) are fitted on the limb bones from the measured limbs.
   Everything is registered with ux_fit.tagCloak, so it hides in every transformation, and under a mode / sage coat.
   ux_main.cosBuild hands shop items here first; null means "not mine". Looks only, no stats. */
import { V, hexN, mix, shade, tube, box, ell, xform, lowFx } from "./ux_geo.js?v=up75";
import * as M from "./ux_models.js?v=up99";

const W = typeof window !== "undefined" ? window : globalThis;
export const VERSION = "up99c";
const PI = Math.PI, TAU = PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
const wrapA = (a) => { a = ((a + PI) % TAU + TAU) % TAU - PI; return a <= -PI + 1e-9 ? PI : a; };

/* ================================================================ looks */
// base for a vest: wraps all the way round (robe), arms outside (vest), hem `vest` m below the waist line
const VEST = (o) => ({ robe: 1, vest: 0.05, flare: 0.015, folds: 5, collar: "none", collarH0: 0.085, trim: true, ...o });
export const LOOKS = {
  bibT: VEST({ x99: "c:bib", c1: 0x2c2e34, c2: 0x3a2a1e, c3: 0xb89b6c, trimCol: 0x23252a, bib: 0xb89b6c, strap: 0x3a2a1e, buckle: 0xc9a24a, vest: 0.07 }),
  bibS: VEST({ x99: "c:bib", c1: 0x30343a, c2: 0x1e2126, c3: 0x5d6670, trimCol: 0x25282d, bib: 0x5d6670, strap: 0x1e2126, buckle: 0xb9bec6, vest: 0.07 }),
  bastS: VEST({ x99: "c:bastion", c1: 0x34363c, c2: 0x6e7380, c3: 0xa9aeb8, trimCol: 0x2a2b30, plate: 0xa9aeb8, rim: 0x6e7380, strap: 0x3b2c22, buckle: 0xc9a24a, collar: "high", vest: 0.04 }),
  bastO: VEST({ x99: "c:bastion", c1: 0x24252a, c2: 0x8a6d3a, c3: 0x2e2f35, trimCol: 0x1a1b1f, plate: 0x2e2f35, rim: 0x8a6d3a, strap: 0x1d1b1d, buckle: 0x8a6d3a, collar: "high", vest: 0.04 }),
  tide: VEST({ x99: "c:tide", c1: 0x1f2c4c, c2: 0x15203a, c3: 0x15203a, trimCol: 0x15203a, wrap: 0xecebe6, belt: 0xecebe6, collar: "high", vest: 0.06, limbs: "tide" }),
  tideZip: VEST({ x99: "c:tidezip", c1: 0x161d33, c2: 0x0e1424, c3: 0xdfe2ea, trimCol: 0xdfe2ea, zip: 0xb8bcc6, sleeves: 1, len: 1, collar: "high", vest: 0.08, limbs: "tideLegs", wrap: 0xecebe6 }),
  thorn: VEST({ x99: "c:flak", c1: 0x5d6634, c2: 0x474e28, c3: 0x474e28, trimCol: 0x3c4222, pouch: 0x6a733c, scroll: 0xd9cfae, cap: 0x7a2a22, pad: 0x535b2e, collar: "high", vest: 0.06 }),
  grove: VEST({ x99: "c:grove", c1: 0x3b6a3a, c2: 0x2b4f2a, c3: 0x2b4f2a, trimCol: 0x24421f, pouch: 0x447a42, pad: 0x345f33, sigil: 0xd8b04a, sigilEdge: 0xf2ecd8, collar: "high", vest: 0.06 }),
  sash: VEST({ x99: "c:sash", c1: 0x1f1e25, c2: 0x15141a, c3: 0xecebe6, trimCol: 0x15141a, sash: 0xecebe6, stitch: 0x9a9aa4, belt: 0x4a2f48, collar: "high", vest: 0.08 }),
  hideT: VEST({ x99: "c:hide", c1: 0x6b4426, c2: 0x3e2614, c3: 0xd9c49a, trimCol: 0x3e2614, pad: 0x5a361d, stitch: 0xd9c49a, strap: 0x2e1c10, buckle: 0xc9a24a, vest: 0.06 }),
  hideK: VEST({ x99: "c:hide", c1: 0x2a2522, c2: 0x161311, c3: 0xa89880, trimCol: 0x161311, pad: 0x221d1a, stitch: 0xa89880, strap: 0x121010, buckle: 0xb9bec6, vest: 0.06 }),
  plum: VEST({ x99: "c:plum", c1: 0x3a1f3a, c2: 0x261426, c3: 0x51294f, trimCol: 0xb08d4a, plate: 0x51294f, rim: 0xb08d4a, strap: 0x1e121e, collar: "high", vest: 0.05 }),
  ember: { x99: "c:ember", c1: 0xf1eee8, c2: 0xb3142a, c3: 0x6e0a18, trimCol: 0xb3142a, len: 0.42, open: 0.82, flare: 0.08, folds: 7, collar: "none", hemCol: 0xb3142a, hemDeep: 0x6e0a18, seal: 0xb3142a },
};
const E = (id, name, rarity, price, look, desc, rot = "daily") => ({ id, name, cat: "cosmetics", type: "cloak", rarity, price, desc, look, rot });
export const ITEMS99C = [
  E("cl_tetherbib_t", "Tetherbib Harness (Canvas)", "uncommon", 4200, LOOKS.bibT, "A tan canvas bib with a chest pocket over a fitted charcoal undershirt, held up by leather straps that cross on the back. Brass buckles."),
  E("cl_tetherbib_s", "Tetherbib Harness (Slate)", "uncommon", 4400, LOOKS.bibS, "The Tetherbib in slate canvas with black straps and steel buckles."),
  E("cl_bastion_s", "Bastion Cuirass (Steel)", "epic", 19500, LOOKS.bastS, "Buckled steel chest plates and belly lames over a dark gambeson, a high collar, riveted shoulder plates and leather side straps.", "featured"),
  E("cl_bastion_o", "Bastion Cuirass (Onyx)", "epic", 20500, LOOKS.bastO, "The Bastion Cuirass in blackened onyx plate with bronze rims and buckles."),
  E("cl_tidewalker", "Tidewalker Garb", "rare", 10800, LOOKS.tide, "A navy high-collar shinobi top with a white sash belt, white wraps on the forearms, white shorts and white leg wraps."),
  E("cl_tidewalker_zip", "Tidewalker Zip Jacket", "rare", 11600, LOOKS.tideZip, "The Tidewalker in a dark navy zip jacket: high zipped collar, white piping, full sleeves, with the white leg wraps."),
  E("cl_thornflak", "Thornline Flak Vest", "rare", 12200, LOOKS.thorn, "An olive flak vest with a high collar, padded shoulders and rows of pouches that each hold a rolled scroll."),
  E("cl_grovewarden", "Grovewarden Flak Vest", "epic", 18200, LOOKS.grove, "A forest-green flak vest with deep pouches, padded shoulders and a gold leaf-arrow sigil on the back."),
  E("cl_sashguard", "Sashguard Wrap", "rare", 11200, LOOKS.sash, "A dark wrapped top crossed by a white stitched guard sash from shoulder to hip, tied with a plum sash belt."),
  E("cl_saddlehide_t", "Saddlehide Vest (Tan)", "rare", 9800, LOOKS.hideT, "A brown leather vest with layered stitched shoulder pads and three buckled straps across the front."),
  E("cl_saddlehide_k", "Saddlehide Vest (Ink)", "rare", 10200, LOOKS.hideK, "The Saddlehide Vest in ink-black leather with steel buckles."),
  E("cl_plumward", "Plumward Plate", "epic", 21500, LOOKS.plum, "A dark plum armour vest with a ridged chest plate, belly lames and big gold-rimmed shoulder guards.", "featured"),
  E("cl_emberveil", "Emberveil Mantle", "legendary", 36500, LOOKS.ember, "A short white mantle over the shoulders, its hem licked by crimson embers in an uneven rhythm, with a small ember-diamond seal on the back.", "featured"),
];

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
function pads(S, X, L, o, { col, rim, rows = 3, e0 = 0.018, wide = 0.62, lo }) {   // layered shoulder plates over each shoulder, on the yoke
  const nvY = S.nvY;
  for (const s of [-1, 1]) for (let k = 0; k < rows; k++) { const T0 = nvY * (0.18 + k * 0.22), T1 = Math.min(nvY, T0 + nvY * 0.42), e = e0 + k * 0.007, w = wide * (1 - k * 0.08);
    patch(S, X, k === rows - 1 && rim != null ? rim : shade(col, 1 - k * 0.06), s * SHOULDER - w, s * SHOULDER + w, T0, T1, (a, T) => e + 0.012 * Math.sin(clamp((T - T0) / (T1 - T0), 0, 1) * PI) + 0.01 * ((T - T0) / (T1 - T0)), lo ? 4 : 7, lo ? 2 : 3, "y");
    if (rim != null && !lo) band(S, X, rim, [[s * SHOULDER - w, T1], [s * SHOULDER + w, T1]], 0.012, e + 0.012, 4, "y"); }
}
function rivets(S, X, col, list, e, lo) { if (lo) return; for (const [a, T] of list) { const F = frameAt(S, a, T, e); ell(X.gb(), col, F.p, [0.009, 0.009, 0.009], 5, 3); } }
function buckle(S, X, col, strap, a, T, e, w = 0.042, h = 0.036) { plateBox(S, X, col, a, T, [w, h, 0.008], e); plateBox(S, X, strap, a, T, [w * 0.5, h * 0.62, 0.006], e + 0.007); }
function pouch(S, X, L, a, T, w, h, d, e, scroll) {   // a box pouch with a flap (and a rolled scroll peeking out)
  const F = plateBox(S, X, L.pouch, a, T, [w, h, d], e); const m = onFrame(F), G = X.gb();
  box({ t: (c, p, q, r) => G.t(c, m(p), m(q), m(r)), q: (c, p, q, r, s) => G.q(c, m(p), m(q), m(r), m(s)) }, shade(L.pouch, 0.82), [0, h * 0.32, d / 2 + 0.002], [w * 1.04, h * 0.42, 0.006]);
  if (scroll) { const top = [0, h / 2 + 0.006, 0], r = Math.min(w, d) * 0.34; tube(G_(G, m), L.scroll, [[top[0], top[1] - 0.01, 0], [top[0], top[1] + 0.03, 0]], r, 6, true, true); tube(G_(G, m), L.cap, [[0, top[1] + 0.03, 0], [0, top[1] + 0.04, 0]], r * 1.08, 6, true, true); }
}
const G_ = (G, m) => ({ t: (c, p, q, r) => G.t(c, m(p), m(q), m(r)), q: (c, p, q, r, s) => G.q(c, m(p), m(q), m(r), m(s)) });
// shapes (2D, metres, y up) for the sigils: all our own
const LEAF_ARROW = (() => { const P = []; for (let i = 0; i <= 10; i++) { const t = i / 10, y = lerp(-0.055, 0.075, t), x = 0.032 * Math.sin(t * PI) * (1 - 0.35 * t); P.push([x, y]); } for (let i = 9; i >= 1; i--) { const t = i / 10, y = lerp(-0.055, 0.075, t), x = 0.032 * Math.sin(t * PI) * (1 - 0.35 * t); P.push([-x, y]); } return P; })();
const CHEVRON = (s) => [[0, -0.062], [s * 0.07, -0.02], [s * 0.07, -0.004], [0, -0.046]];
const DIAMOND = (r) => [[0, r], [r * 0.72, 0], [0, -r], [-r * 0.72, 0]];
const EMBER3 = [[[-0.012, -0.018], [0.0, 0.024], [0.01, -0.018]], [[-0.022, -0.018], [-0.018, 0.006], [-0.006, -0.018]], [[0.008, -0.018], [0.02, 0.01], [0.022, -0.018]]];

/* ================================================================ XTRA.fit: the details of each up99c look */
function detail(o) {
  const { L, lo } = o, S = surface(o), X = emitter(o, S), NT = S.NT, nvY = S.nvY, nvS = S.nvS, Tw = (v) => nvY + v * nvS;   // Tw(v): a row in the skirt part (v 0 top .. 1 hem)
  const k = L.x99;
  if (k === "c:bib") {   // canvas bib on the front with a pocket, straps over the shoulders crossing on the back
    patch(S, X, (u, v) => (v > 0.93 ? shade(L.bib, 0.82) : shade(L.bib, u > 0.48 && u < 0.52 ? 0.86 : 1)), PI - 0.62, PI + 0.62, nvY * 0.62, Tw(0.98), 0.012, lo ? 6 : 10, lo ? 6 : 10);
    patch(S, X, shade(L.bib, 0.9), PI - 0.3, PI + 0.3, Tw(0.12), Tw(0.42), 0.02, lo ? 3 : 6, lo ? 2 : 3);   // chest pocket
    band(S, X, shade(L.bib, 0.75), [[PI - 0.3, Tw(0.12)], [PI + 0.3, Tw(0.12)]], 0.01, 0.024, 4);
    for (const s of [-1, 1]) {
      const path = [[s * (PI - 0.5), nvY * 0.7], [s * (PI - 0.62), nvY * 0.3], [s * (PI - 0.95), nvY * 0.12], [s * SHOULDER * 1.02, nvY * 0.1], [s * 0.85, nvY * 0.16], [s * 0.42, nvY * 0.6], [s * 0.05, Tw(0.25)], [-s * 0.42, Tw(0.85)]];
      band(S, X, L.strap, path, 0.034, 0.016, lo ? 2 : 4); buckle(S, X, L.buckle, L.strap, s * (PI - 0.5), nvY * 0.78, 0.02, 0.046, 0.04);
    }
    band(S, X, shade(L.strap, 1.1), [[-1.7, Tw(0.98)], [-0.9, Tw(1)], [0, Tw(1)], [0.9, Tw(1)], [1.7, Tw(0.98)]], 0.02, 0.012, 3);   // waist tie at the back
    return;
  }
  if (k === "c:bastion" || k === "c:plum") {   // chest plates, belly lames, pauldrons, side straps
    const plum = k === "c:plum", pl = L.plate, rim = L.rim;
    for (const s of [-1, 1]) { const a0 = s > 0 ? PI - 0.95 : PI + 0.05, a1 = s > 0 ? PI - 0.05 : PI + 0.95;
      patch(S, X, (u, v) => (v < 0.12 ? rim : shade(pl, 1.04 - v * 0.12)), a0, a1, nvY * 0.55, Tw(0.42), (a, T) => 0.016 + 0.012 * Math.sin(clamp((a - a0) / (a1 - a0), 0, 1) * PI), lo ? 5 : 8, lo ? 4 : 7);
      band(S, X, rim, [[a0, Tw(0.42)], [a1, Tw(0.42)]], 0.012, 0.022, 3); }
    if (plum) band(S, X, shade(pl, 1.25), [[PI, nvY * 0.6], [PI, Tw(0.4)]], 0.016, 0.032, 4);   // the ridge down the middle
    for (let i = 0; i < 3; i++) { const v0 = 0.48 + i * 0.17, v1 = v0 + 0.15; patch(S, X, i % 2 ? shade(pl, 0.9) : pl, PI - 1.15, PI + 1.15, Tw(v0), Tw(v1), 0.018 + i * 0.002, lo ? 6 : 12, 1); band(S, X, rim, [[PI - 1.15, Tw(v1)], [PI + 1.15, Tw(v1)]], 0.008, 0.022 + i * 0.002, 6); }
    // back plate
    patch(S, X, shade(pl, 0.92), -0.9, 0.9, nvY * 0.5, Tw(0.62), 0.014, lo ? 6 : 10, lo ? 4 : 7);
    pads(S, X, L, o, { col: pl, rim, rows: plum ? 3 : 3, e0: plum ? 0.024 : 0.018, wide: plum ? 0.72 : 0.6, lo });
    if (!plum) { rivets(S, X, rim, [-1, 1].flatMap((s) => [0.3, 0.5, 0.7].map((t) => [s * (SHOULDER + (t - 0.5) * 0.9), nvY * 0.62])), 0.05, lo);
      for (const s of [-1, 1]) for (const v of [0.12, 0.38]) { band(S, X, L.strap, [[s * (SHOULDER + 0.15), Tw(v)], [s * (SHOULDER + 0.95), Tw(v)]], 0.03, 0.022, 3); buckle(S, X, L.buckle, L.strap, s * (SHOULDER + 0.55), Tw(v), 0.026); }
      for (const s of [-1, 1]) { buckle(S, X, L.buckle, L.strap, s * (PI - 0.12), nvY * 0.6, 0.03, 0.036, 0.03); } }
    else { rivets(S, X, rim, [-1, 1].flatMap((s) => [[s * (PI - 0.55), nvY * 0.75], [s * (PI - 0.55), Tw(0.3)]]), 0.032, lo);
      for (const s of [-1, 1]) band(S, X, L.strap, [[s * (SHOULDER + 0.1), Tw(0.25)], [s * (SHOULDER + 0.7), Tw(0.25)]], 0.026, 0.02, 3); }
    return;
  }
  if (k === "c:tide" || k === "c:tidezip") {
    if (k === "c:tide") { band(S, X, L.belt, [-PI + 0.01, -2.2, -1.4, -0.6, 0, 0.6, 1.4, 2.2, PI - 0.01].map((a) => [a, Tw(0.84)]), 0.055, 0.012, 2);   // white sash belt, tied at the front left
      const F = frameAt(S, PI - 0.5, Tw(0.84), 0.02), m = onFrame(F), G = X.gb("s"); box(G_(G, m), shade(L.belt, 0.92), [0, 0, 0], [0.05, 0.05, 0.02]);
      for (const s of [-1, 1]) tube(G_(G, m), L.belt, [[s * 0.01, -0.01, 0.006], [s * 0.025, -0.06, 0.012], [s * 0.032, -0.11, 0.01]], 0.011, 4, false, true);
      band(S, X, shade(L.c1, 0.75), [[PI - 0.04, nvY * 0.05], [PI - 0.35, Tw(0.8)]], 0.008, 0.008, 4); }   // the wrap seam
    else { band(S, X, L.zip, [[PI - 0.012, 0], [PI - 0.012, NT]], 0.012, 0.01, lo ? 4 : 8);   // the zip, its pull, white piping
      plateBox(S, X, shade(L.zip, 1.1), PI - 0.012, nvY * 0.4, [0.016, 0.03, 0.008], 0.016);
      for (const s of [-1, 1]) band(S, X, L.c3, [[s * (PI - 0.75), nvY * 0.35], [s * (SHOULDER + 0.1), nvY * 0.95]], 0.008, 0.008, 3);
      band(S, X, L.c3, [-PI + 0.02, -1.6, 0, 1.6, PI - 0.02].map((a) => [a, NT - 0.7]), 0.012, 0.01, 3); }
    return;
  }
  if (k === "c:flak" || k === "c:grove") {   // padded shoulders, pouches, a zip; the grove one carries the back sigil
    const grove = k === "c:grove";
    pads(S, X, L, o, { col: L.pad, rows: 2, e0: 0.02, wide: 0.56, lo });
    band(S, X, shade(L.c1, 0.7), [[PI - 0.01, nvY * 0.1], [PI - 0.01, NT]], 0.01, 0.008, lo ? 4 : 8);
    for (const s of [-1, 1]) { const cols = grove ? [0.42, 0.88] : [0.3, 0.62, 0.94], w = grove ? 0.085 : 0.06;
      for (const c of cols) pouch(S, X, L, s * (PI - c * 0.62 - 0.12), Tw(grove ? 0.6 : 0.56), w, grove ? 0.11 : 0.1, 0.034, 0.008, !grove);
      if (!grove) pouch(S, X, L, s * (PI - 0.45), Tw(0.08), 0.06, 0.075, 0.026, 0.01, true); }
    for (const T of [nvY * 0.95, Tw(0.4)]) band(S, X, shade(L.c1, 0.82), [-0.95, -0.4, 0, 0.4, 0.95].map((a) => [a, T]), 0.01, 0.007, 3);   // quilt lines on the back
    if (grove) { decal(S, X, L.sigilEdge, 0, Tw(0.25), LEAF_ARROW, 0.012, 1.22); decal(S, X, L.sigil, 0, Tw(0.25), LEAF_ARROW, 0.016, 1.0);
      for (const s of [-1, 1]) { decal(S, X, L.sigilEdge, 0, Tw(0.25), CHEVRON(s), 0.013, 1.12); decal(S, X, L.sigil, 0, Tw(0.25), CHEVRON(s), 0.017, 1.0); } }
    return;
  }
  if (k === "c:sash") {   // a white guard sash from the right shoulder to the left hip, stitched, and a plum belt
    const path = [[-(SHOULDER + 0.3), nvY * 0.42], [-(PI - 0.75), nvY * 0.85], [-(PI - 0.2), Tw(0.3)], [PI - 0.55, Tw(0.62)], [PI - 1.2, Tw(0.85)]];
    const unwrap = path.map(([a, T]) => [a < 0 ? a + TAU : a, T]);   // continuous through the front
    band(S, X, L.sash, unwrap, 0.105, 0.012, lo ? 2 : 4);
    if (!lo) for (const off of [-0.042, 0.042]) { const pts = unwrap.map(([a, T], i) => [a + off * 2.2 * (i < 2 ? 0.6 : 1), T]); band(S, X, L.stitch, pts, 0.005, 0.016, 4); }
    band(S, X, shade(L.sash, 0.92), [[SHOULDER + 0.3, nvY * 0.42], [0.6, nvY * 0.9], [-0.4, Tw(0.65)], [-(SHOULDER + 0.2), Tw(0.85)]].map(([a, T]) => [-a, T]), 0.09, 0.011, lo ? 2 : 4);   // across the back
    band(S, X, L.belt, [-PI + 0.01, -2.2, -1.4, -0.6, 0, 0.6, 1.4, 2.2, PI - 0.01].map((a) => [a, Tw(0.9)]), 0.06, 0.016, 2);
    band(S, X, shade(L.c1, 1.35), [[PI - 0.02, nvY * 0.1], [PI - 0.6, Tw(0.85)]], 0.006, 0.008, 4);   // the wrap edge
    return;
  }
  if (k === "c:hide") {   // leather: stitched shoulder pads, three buckled straps across the open front
    pads(S, X, L, o, { col: L.pad, rim: L.stitch, rows: 2, e0: 0.016, wide: 0.5, lo });
    for (const v of [0.1, 0.4, 0.7]) for (const s of [-1, 1]) { band(S, X, L.strap, [[s * (PI - 0.42), Tw(v)], [s * (PI - 0.02), Tw(v)]], 0.026, 0.014, 2); }
    for (const v of [0.1, 0.4, 0.7]) buckle(S, X, L.buckle, L.strap, PI - 0.06, Tw(v), 0.018, 0.034, 0.03);
    if (!lo) for (const s of [-1, 1]) band(S, X, L.stitch, [[s * (PI - 0.07), nvY * 0.2], [s * (PI - 0.07), NT - 0.3]], 0.004, 0.009, 6);
    patch(S, X, shade(L.c1, 0.86), -0.7, 0.7, nvY * 0.4, nvY * 0.9, 0.006, lo ? 4 : 8, 1);   // back yoke panel
    return;
  }
  if (k === "c:ember") {   // the crimson ember hem (uneven rhythm, leaning tongues) and the small seal on the back
    const A = S.A, hem = NT, rows = nvS, rh = [0.62, 0.28, 0.85, 0.4, 0.18, 0.7, 0.34, 0.95, 0.5, 0.24], lean = [0.3, -0.2, 0.15, 0.4, -0.3, 0.1, -0.15, 0.35, -0.05, 0.2];
    band(S, X, L.hemCol, [-A + 0.02, -A * 0.6, -A * 0.2, A * 0.2, A * 0.6, A - 0.02].map((a) => [a, hem - 0.18]), 0.03, 0.007, lo ? 4 : 8, "s");
    const n = lo ? 18 : 30; for (let i = 0; i < n; i++) { const a0 = lerp(-A + 0.02, A - 0.02, i / n), a1 = lerp(-A + 0.02, A - 0.02, (i + 1) / n), h = rh[i % rh.length], ln = lean[(i * 3) % lean.length];
      const am = lerp(a0, a1, 0.5 + ln), T = hem - 0.15 - h * rows * 0.42, e = 0.008;
      const B0 = S.at(a0, hem - 0.15, e), B1 = S.at(a1, hem - 0.15, e), Tp = S.at(am, T, e), Mid = S.at(lerp(a0, a1, 0.5 + ln * 0.5), lerp(hem - 0.15, T, 0.55), e + 0.001);
      X.tri(L.hemCol, B0, B1, Tp, "s"); if (h > 0.45 && !lo) { const I0 = S.at(lerp(a0, a1, 0.3), hem - 0.15, e + 0.002), I1 = S.at(lerp(a0, a1, 0.7), hem - 0.15, e + 0.002); X.tri(L.hemDeep, I0, I1, Mid, "s"); } }
    const T0 = Tw(0.3); decal(S, X, L.seal, 0, T0, DIAMOND(0.05), 0.01, 1, "s"); decal(S, X, L.c1, 0, T0, DIAMOND(0.05), 0.012, 0.74, "s");
    for (const tri of EMBER3) decal(S, X, L.seal, 0, T0, tri, 0.014, 1, "s");
    return;
  }
}
// chain into the up99 hook (ux99 owns M.XTRA.fit; its keys never start with "c:")
const prevFit = M.XTRA.fit; M.XTRA.fit = (o) => { if (o && o.L && typeof o.L.x99 === "string" && o.L.x99.startsWith("c:")) return detail(o); return prevFit ? prevFit(o) : undefined; };

/* ================================================================ limb pieces (Tidewalker): fitted on the limb bones */
function limbTris(F, n) { const L = (F.gather && F.gather.parts && F.gather.parts[n]) || [], list = L.filter((r) => !r.outline).map((r) => r.tris); let k = 0; for (const t of list) k += t.length; const a = new Float32Array(k); let o = 0; for (const t of list) { a.set(t, o); o += t.length; } return a; }
// rings around a limb (its own frame), r = measured envelope + off; y0 -> y1 rows, tilt for the wrap look
function wrapRings(FIT, b, col, E, y0, y1, nRows, off, n, tilt, colB) {
  const cf = 1 / Math.cos(PI / n), at = (a, y) => Math.max(FIT.cylAt(E, a, clamp(y, E.y0, E.y1)), FIT.cylAt(E, a - PI / n, clamp(y, E.y0, E.y1)), FIT.cylAt(E, a + PI / n, clamp(y, E.y0, E.y1))) * cf;
  const P = (a, r, y) => [E.cx + Math.sin(a) * r, y, E.cz - Math.cos(a) * r];
  for (let k = 0; k < nRows; k++) { const ya = lerp(y0, y1, k / nRows), yb = lerp(y0, y1, (k + 0.92) / nRows), R0 = [], R1 = [];
    for (let j = 0; j < n; j++) { const a = (j / n) * TAU, t = tilt * Math.sin(a + k); R0.push(P(a, at(a, ya + t) + off + (k % 2) * 0.002, ya + t)); R1.push(P(a, at(a, yb + t) + off + (k % 2) * 0.002, yb + t)); }
    for (let j = 0; j < n; j++) { const j2 = (j + 1) % n; b.q(k % 2 && colB != null ? colB : col, R0[j], R0[j2], R1[j2], R1[j]); } }
}
function limbPieces(model, L, FIT, A) {
  const ctx = (typeof W.__SL2cctx === "function" && W.__SL2cctx()) || null, T = ctx && ctx.T3, P = model.parts || {}; if (!T || !FIT || !FIT.measure || !FIT.cylEnv) return [];
  const F = FIT.measure(model, A.app || {}), lo = lowFx(), n = lo ? 8 : 14, out = [], wrapC = hexN(L.wrap), shadeC = shade(wrapC, 0.86);
  const meshFrom = (parent, make, name) => { if (!parent) return; const pos = [], col = [], b = { t(c, p, q, r) { for (const v of [p, q, r]) { pos.push(v[0], v[1], v[2]); const h = hexN(c), lin = (x) => { x /= 255; return x < 0.04045 ? x * 0.0773993808 : Math.pow(x * 0.9478672986 + 0.0521327014, 2.4); }; col.push(lin((h >> 16) & 255), lin((h >> 8) & 255), lin(h & 255)); } }, q(c, p, q, r, s) { this.t(c, p, q, r); this.t(c, p, r, s); } };
    make(b); if (!pos.length) return; const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const mat = (limbPieces.mat || (limbPieces.mat = (() => { const base = ctx.toon ? ctx.toon(0xffffff) : new T.MeshToonMaterial({ color: 0xffffff }), m = base.clone(); m.color.setHex(0xffffff); m.vertexColors = true; m.side = T.DoubleSide; m.userData.ux75 = 1; return m; })()));
    const m = new T.Mesh(g, mat); m.userData.cos = 1; m.userData.bake = false; m.castShadow = true; m.frustumCulled = false; const grp = new T.Group(); grp.name = "x99c:" + name; grp.userData.cos = 1; grp.userData.x99c = 1; grp.add(m); parent.add(grp); out.push(grp); };
  const env = (nm) => { const t = limbTris(F, nm), Lm = F.limb[nm]; if (!t.length || !Lm) return null; const b = Lm.bb; return { E: FIT.cylEnv(t, (b[0] + b[3]) / 2, (b[2] + b[5]) / 2, b[1], b[4], 12, 24, 0), bb: b }; };
  for (const s of ["L", "R"]) {
    const arm = P["arm" + s], leg = P["leg" + s];
    if (L.limbs === "tide" && arm && arm.el) { const e = env("arm" + s + ".el"); if (e) meshFrom(arm.el, (b) => wrapRings(FIT, b, wrapC, e.E, lerp(e.bb[1], e.bb[4], 0.12), lerp(e.bb[1], e.bb[4], 0.78), lo ? 4 : 7, 0.007, n, 0.008, shadeC), "armwrap" + s); }
    if (leg && leg.kn) { const e = env("leg" + s + ".kn"); if (e) meshFrom(leg.kn, (b) => wrapRings(FIT, b, wrapC, e.E, lerp(e.bb[1], e.bb[4], 0.3), lerp(e.bb[1], e.bb[4], 0.9), lo ? 4 : 7, 0.008, n, 0.009, shadeC), "legwrap" + s); }
    if (L.limbs === "tide" && leg && leg.hp) { const e = env("leg" + s + ".hp"); if (e) meshFrom(leg.hp, (b) => wrapRings(FIT, b, wrapC, e.E, lerp(e.bb[1], e.bb[4], 0.5), e.bb[4], 2, 0.011, n, 0, wrapC), "shorts" + s); }
  }
  if (L.limbs === "tide" && P.hips) { const t = limbTris(F, "hips"), b = F.limb.hips ? F.limb.hips.bb : null; let bb = b; if (!bb && t.length) { bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < t.length; i += 3) for (let k = 0; k < 3; k++) { bb[k] = Math.min(bb[k], t[i + k]); bb[k + 3] = Math.max(bb[k + 3], t[i + k]); } }
    if (t.length && bb) { const E2 = FIT.cylEnv(t, (bb[0] + bb[3]) / 2, (bb[2] + bb[5]) / 2, bb[1], bb[4], 16, 36, 1); meshFrom(P.hips, (q) => wrapRings(FIT, q, wrapC, E2, bb[1], lerp(bb[1], bb[4], 0.85), 2, 0.026, lo ? 12 : 20, 0, wrapC), "shortsHips"); } }
  return out;
}

/* ================================================================ wearing */
const COAT_NAMES = /^(sageCoat|formCoat)$/;
function watch(model, ent) {   // a mode / sage coat hides the outfit (the coat goes over the body), it comes back after
  const u = model.root.userData, L = u.x99cw || (u.x99cw = []); L.push(ent);
  if (u.x99canim || typeof model.animate !== "function") return; u.x99canim = 1; const orig = model.animate;
  model.animate = function () { const r = orig.apply(this, arguments); try { tick(model); } catch (e) {} return r; };
}
export function tick(model) {
  const u = model.root.userData, L = u.x99cw, T = model.parts && model.parts.torso; if (!L || !T) return;
  const coat = T.children.some((c) => COAT_NAMES.test(c.name) && c.visible !== false);
  for (let i = L.length - 1; i >= 0; i--) { const e = L[i]; if (e.dead()) { L.splice(i, 1); continue; }
    if (coat !== !!e.coatHid) { e.coatHid = coat; for (const o of e.objs) o.visible = !coat; } }
}
// keeps a vest under the chin: on a head that sits low and square (blocky) the neck line could rise into the jaw
function underChin(model, root) {
  const ctx = (typeof W.__SL2cctx === "function" && W.__SL2cctx()) || null, T = ctx && ctx.T3, hd = model.parts && model.parts.head; if (!T || !hd || !root) return 0;
  let RT = hd; while (RT.parent) RT = RT.parent; RT.updateWorldMatrix(true, true);
  const bb = new T.Box3(); for (const ch of hd.children) if (ch.isMesh && !ch.userData.cos && ch.geometry) { ch.geometry.computeBoundingBox(); bb.union(ch.geometry.boundingBox.clone().applyMatrix4(ch.matrix)); }
  if (bb.isEmpty()) return 0; const inv = hd.matrixWorld.clone().invert(), v = new T.Vector3(), y0 = bb.min.y - 0.016; let n = 0;   // room for the idle nod
  root.traverse((o) => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; const P = o.geometry.attributes.position, M = inv.clone().multiply(o.matrixWorld), Mi = M.clone().invert(); let hit = 0;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); if (v.y <= y0 || v.y > bb.min.y + 0.05 || v.x < bb.min.x - 0.004 || v.x > bb.max.x + 0.004 || v.z < bb.min.z - 0.004 || v.z > bb.max.z + 0.004) continue;
      v.y = y0; v.applyMatrix4(Mi); P.setXYZ(i, v.x, v.y, v.z); hit++; }
    if (hit) { P.needsUpdate = true; o.geometry.computeBoundingSphere(); n += hit; } });
  return n;
}
// A = { d, hide, own, U, wearCloak, wearAcc, FIT, app }; true / false when handled, null when not an up99c item
export function cosBuild(it, L, K, A) {
  const { model, H } = K, P = model.parts || {}; if (!L || it.type !== "cloak" || typeof L.x99 !== "string" || !L.x99.startsWith("c:")) return null;
  A.hide(P.cloak); if (A.U && A.U.cloak) for (const o of A.U.cloak.objs) A.hide(o);
  const h = A.wearCloak(model, L, A.d, { app: A.app }); if (!h) return false; h.root.userData.x99 = L.x99; h.root.userData.x99c = 1;
  const piv = h.root.getObjectByName("uxSkirt"), sw = model.root.userData.uxSway; if (piv && sw) for (const e of sw) if (e.piv === piv) { e.base = 0.02; e.amp = 0.12; e.w = 0.02; e.side = 0.02; }
  if (A.app && A.app.style === "blocky") try { underChin(model, h.root); } catch (x) { A.FIT && A.FIT.report && A.FIT.report(x); }
  if (L.limbs) { try { for (const g of limbPieces(model, L, A.FIT, A)) h.objs.push(g); } catch (x) { A.FIT && A.FIT.report && A.FIT.report(x); } }
  const hh = A.FIT && A.FIT.tagCloak ? A.FIT.tagCloak(model, h) : h;
  H.undo.push(() => (hh.remove ? hh.remove() : null)); A.own(h.objs); watch(model, { objs: h.objs.slice(), dead: () => !h.root.parent });
  return true;
}
