/* ux99.js (up99) - Shinobi Legacy: Remastered, the up99 gear pass. Original designs only.
   Weapons (models live in eqm.js, stats here): Nightknell / Duskknell reaper scythes, Cinderrift rune blade, the
   Gravehook twin blades. Outfits (on the up75 cloak kit, through the PATX / XTRA hooks in ux_models): the Ember Hood
   robe (hood down / hood up), the Bound Coat (white / grey / black), the Stormcollar cloak. Plus the Ironmaw battle
   half-mask, the Moonguard kunai skin and the Seal Scroll accessory.
   ux_main.cosBuild hands every shop item to cosBuild() below first; null means "not mine".
   Looks only: nothing here changes stats except the four weapons' item bonuses (same scheme as the up75 swords). */
import { V, piece, hexN, mix, shade, loft, ring, lathe, tube, box, ell, sheet, xform, lowFx } from "./ux_geo.js?v=up75";
import * as M from "./ux_models.js?v=up99";
import { SWORDS } from "./ux_items.js?v=up75";

const W = typeof window !== "undefined" ? window : globalThis;
export const VERSION = "up99";
const PI = Math.PI, frac = (x) => x - Math.floor(x), lowK = () => (lowFx() ? 1 : 0);

/* ================================================================ weapons: game stats + shop entries */
export const SWORDS99 = {
  sy_nightknell: { name: "Nightknell Scythe", rarity: "legendary", price: 46500, icon: "🌙", bonus: { str: 7, agi: 2 }, crit: 0.05, desc: "A long reaper scythe: violet lacquered pole, a jagged sweeping blade and a brass head with a toll-star emblem and hanging chains. Worn on the back. +7 STR, +2 AGI, +5% crit." },
  sy_duskknell:  { name: "Duskknell Scythe",  rarity: "legendary", price: 45000, icon: "🌙", bonus: { str: 7, agi: 2 }, crit: 0.05, desc: "The Nightknell's dusk-rose twin: rose-steel blade, rose-gold head and chains, a rose glow along the edge. Worn on the back. +7 STR, +2 AGI, +5% crit." },
  sw_cinderrift: { name: "Cinderrift",        rarity: "epic",      price: 26500, icon: "⚔", bonus: { str: 7, agi: 2 }, crit: 0.04, desc: "A long dark-steel blade cracked with glowing red veins, red gems set in a jagged guard. +7 STR, +2 AGI, +4% crit." },
  dw_gravehook:  { name: "Gravehook Twin Blades", rarity: "legendary", price: 43000, icon: "⚔", bonus: { str: 6, agi: 4 }, crit: 0.04, desc: "A pair of hooked blades with a glowing red core, one in each hand, crossed on the back when stowed. +6 STR, +4 AGI, +4% crit." },
};
const swordEntry = (id, rot) => { const s = SWORDS99[id]; return { id, name: s.name, cat: "weapons", type: "sword", rarity: s.rarity, price: s.price, desc: s.desc + " Goes to your inventory as a weapon.", look: { sword: id }, rot, grant: { inv: id, n: 1 } }; };

/* ================================================================ outfit looks (up75 cloak kit) */
const ROBE = { c1: 0x9c1a24, c2: 0x3c0a10, c3: 0xc8ccd4, lining: 0x5c0e16, pat: "x99robe", robe: 1, len: 1.12, sleeves: 1, flare: 0.12, x99: "robe" };
const COAT = (c1, c2, strap) => ({ c1, c2, c3: 0xb8bcc6, strap, buckle: 0xb4b8c0, lining: shade(c1, 0.62), pat: "x99strap", robe: 1, len: 1.1, sleeves: 1, flare: 0.1, collar: "high", x99: "strap" });
export const LOOKS = {
  robeDown: { ...ROBE, collar: "hood" },
  robeUp: { ...ROBE, collar: "high", hoodUp: 1, x99: "robeUp" },
  coatW: COAT(0xe6e3dc, 0x34261c, 0x3a2a1e), coatG: COAT(0x76787e, 0x24242a, 0x2a2a30), coatB: COAT(0x1c1c21, 0x3a3a42, 0x2c2a2e),
  storm: { c1: 0x141418, c2: 0xb3182a, c3: 0xf4f2ee, lining: 0xefebe3, trimCol: 0xb3182a, pat: "x99storm", robe: 1, len: 1.18, sleeves: 1, collar: "high", collarH: 1, x99: "storm" },
};
export const ITEMS99 = [
  swordEntry("sy_nightknell", "featured"), swordEntry("sy_duskknell", "daily"), swordEntry("sw_cinderrift", "daily"), swordEntry("dw_gravehook", "featured"),
  { id: "mk_ironmaw", name: "Ironmaw Half-Mask", cat: "cosmetics", type: "mask", rarity: "epic", price: 18500, desc: "A riveted steel jaw guard with an engraved grin line, two breather canisters and a round lens plate over one eye.", look: { shape: "ironmaw", c1: "#4c5058", c2: "#1c1e22", c3: "#ff3a32", metal: "#b89a5a" }, rot: "daily" },
  { id: "cl_emberhood", name: "Ember Hood Robe", cat: "cosmetics", type: "cloak", rarity: "rare", price: 11800, desc: "A long crimson robe with silver toggle bars and drawstrings, its hood folded down on the back.", look: LOOKS.robeDown, rot: "daily" },
  { id: "cl_emberhood_up", name: "Ember Hood Robe (Hood Up)", cat: "cosmetics", type: "cloak", rarity: "rare", price: 12400, desc: "The Ember Hood robe with the hood raised over your head.", look: LOOKS.robeUp, rot: "daily" },
  { id: "cl_boundcoat_w", name: "Bound Coat (White)", cat: "cosmetics", type: "cloak", rarity: "epic", price: 17500, desc: "A long white coat held with leather straps and steel buckles at the chest, shoulders, skirt and sleeves.", look: LOOKS.coatW, rot: "daily" },
  { id: "cl_boundcoat_g", name: "Bound Coat (Grey)", cat: "cosmetics", type: "cloak", rarity: "epic", price: 17000, desc: "The Bound Coat in storm grey with dark straps.", look: LOOKS.coatG, rot: "daily" },
  { id: "cl_boundcoat_b", name: "Bound Coat (Black)", cat: "cosmetics", type: "cloak", rarity: "epic", price: 18000, desc: "The Bound Coat in black with dark straps and steel buckles.", look: LOOKS.coatB, rot: "daily" },
  { id: "cl_stormcollar", name: "Stormcollar Cloak", cat: "cosmetics", type: "cloak", rarity: "legendary", price: 38000, desc: "A long black high-collared cloak with a crimson centre seam, a white lining and crimson storm-flame crescents outlined in white.", look: LOOKS.storm, rot: "featured" },
  { id: "ws_moonguard", name: "Moonguard Kunai", cat: "weapons", type: "wskin", rarity: "rare", price: 9600, desc: "A long diamond-section steel spike behind a wide crescent guard, a cord-wrapped wooden handle with a carved emblem and a ring pommel.", look: { shape: "moonguard", c1: "#cdd2da", metal: "#9aa0aa", wood: "#6c4428", wrap: "#2a1e1a", inlay: "#1a1210" }, rot: "daily" },
  { id: "ac_sealscroll", name: "Seal Scroll", cat: "cosmetics", type: "acc", rarity: "uncommon", price: 3400, desc: "A sealing scroll worn across the lower back: red end caps, green bands trimmed in gold, a white label and dark end knobs. Rides on the upper back over a cloak.", look: { kind: "sealscroll", c1: "#2d6a44", c2: "#d8b04a" }, rot: "daily" },
];

/* ================================================================ cloak kit hooks */
// motif for the Stormcollar: a crescent cradling a three-tongue storm flame, crimson with a white outline
function stormSd(px, py) {   // metric coords around the motif centre (y up)
  const c1 = Math.hypot(px, py) - 0.075, c2 = Math.hypot(px - 0.028, py + 0.018) - 0.062, cres = Math.max(c1, -c2);
  let fl = 1;
  for (const [ox, h, w] of [[-0.022, 0.1, 0.017], [0.004, 0.13, 0.02], [0.03, 0.085, 0.015]]) {   // tongues rise from the crescent's inner curve
    const y = py + 0.03, t = y / h; if (t < 0 || t > 1) continue;
    const cx = ox + 0.018 * Math.sin(t * 5.5 + ox * 60), hw = w * Math.pow(1 - t, 0.8) * Math.min(1, t * 6 + 0.25);
    fl = Math.min(fl, Math.abs(px - cx) - hw);
  }
  return Math.min(cres, fl);
}
const STORM_AT = [[0, 0.36], [-0.27, 0.6], [0.25, 0.74], [-0.02, 0.88], [0.5, 0.44], [-0.52, 0.47]];
M.PATX.x99storm = (L, s, v, u, base, c1, c2, c3) => {
  const len = 0.98 * (L.len || 1);
  for (const [cs, cv] of STORM_AT) { const sd = stormSd(s - cs, -(v - cv) * len); if (sd < 0) return sd > -0.009 ? c3 : c2; }
  return base;
};
M.PATX.x99strap = (L, s, v, u, base, c1) => (frac(u * 8 + 0.5) < 0.035 ? shade(c1, 0.8) : base);
M.PATX.x99robe = (L, s, v, u, base, c1) => (v > 0.88 && v < 0.91 ? shade(hexN(L.c3), 0.9) : base);
// skirt surface: same formula as ux_models buildCloak, pushed out by e
const skirtP = (G, u, v, e) => { const k = 1 + 0.035 * Math.sin(u * PI * 2 * G.folds) * (0.3 + v), rx = (G.rx0 + G.flare * v * v * 0.9 + G.flare * v * 0.3) * k * (1 + e) + e, rz = (G.rz0 + G.flare * 0.75 * v) * k * (1 + e) + e, a = (u - 0.5) * 2 * G.A;
  return [Math.sin(a) * rx, -v * G.len, Math.cos(a) * -rz, a]; };
const yokeP = (G, u, v, e) => { const rx = 0.15 + (G.rx0 + 0.015 - 0.15) * Math.sin(v * PI / 2) + e, rz = 0.13 + (G.rz0 + 0.012 - 0.13) * Math.sin(v * PI / 2) + e, a = (u - 0.5) * 2 * G.A;
  return [Math.sin(a) * rx, G.top + 0.08 - v * 0.2, Math.cos(a) * -rz, a]; };
// a band around the skirt at v0 (height h metres) and its buckle at u = ub
function skirtBelt(b, G, L, v0, h, ub) {
  const dv = h / G.len / 2, col = hexN(L.strap), n = G.lo ? 16 : 34;
  sheet(b, col, n, 1, (u, t) => skirtP(G, u, v0 + (t - 0.5) * 2 * dv, 0.018).slice(0, 3));
  const [x, y, z, a] = skirtP(G, ub, v0, 0.026);
  b.with(xform([x, y, z], [0, PI - a, 0]), () => { box(b, hexN(L.buckle), [0, 0, 0], [0.05, h + 0.016, 0.01]); box(b, col, [0, 0, 0.004], [0.026, h * 0.7, 0.008]); box(b, shade(hexN(L.buckle), 1.15), [0.008, 0, 0.007], [0.006, h * 0.8, 0.006]); });
  // the strap tail below the buckle (moves with the skirt)
  sheet(b, col, 1, G.lo ? 2 : 4, (u, t) => { const p = skirtP(G, ub + (u - 0.5) * 0.012 - t * 0.004, v0 + t * 0.09, 0.02); return p.slice(0, 3); });
}
M.XTRA.skirt = (b, L, d, G) => {
  if (L.x99 === "robe" || L.x99 === "robeUp") {   // silver toggle bars down the front, each between two cord loops
    const sv = hexN(L.c3);
    for (const v of [0.03, 0.13, 0.23]) {
      const p0 = skirtP(G, 0, v, 0.03), p1 = skirtP(G, 1, v, 0.03), z = Math.max(p0[2], p1[2]) + 0.01, y = p0[1];
      box(b, sv, [0, y, z], [0.075, 0.014, 0.012]); for (const s of [-1, 1]) { ell(b, shade(sv, 1.1), [s * 0.042, y, z], [0.011, 0.011, 0.011], 6, 4); for (const dy of [-1, 1]) tube(b, hexN(L.c2), [[s * 0.03, y + dy * 0.004, z + 0.004], [s * 0.05, y + dy * 0.013, z + 0.003], [s * 0.066, y + dy * 0.004, z - 0.001]], 0.0035, 4, false, false); }
    }
  }
  if (L.x99 === "strap") for (const [v, h] of [[0.06, 0.04], [0.2, 0.034], [0.36, 0.034]]) skirtBelt(b, G, L, v, h, 0.9);
};
M.XTRA.yoke = (b, L, d, G) => {
  if (L.x99 === "robe" || L.x99 === "robeUp") {   // drawstrings from the collar with silver tips
    for (const s of [-1, 1]) {
      const P = [], n = G.lo ? 4 : 7; for (let i = 0; i <= n; i++) { const t = i / n, p = yokeP(G, s > 0 ? 0.985 : 0.015, 0.12 + t * 0.88, 0.014); P.push([s * (0.03 + t * 0.008), p[1] - t * 0.04, p[2]]); }
      const end = P[P.length - 1]; P.push([end[0], end[1] - 0.07, end[2] + 0.012]);
      tube(b, hexN(L.c3), P, 0.0055, 4, false, false); tube(b, shade(hexN(L.c3), 1.12), [[end[0], end[1] - 0.07, end[2] + 0.012], [end[0], end[1] - 0.1, end[2] + 0.013]], 0.008, 5);
    }
  }
  if (L.x99 === "strap") {   // shoulder straps with buckles, a belt across the chest
    const col = hexN(L.strap), du = 0.022 / (2 * G.A * G.rx0);
    for (const s of [-1, 1]) { const uc = 0.5 + s * (PI / 2) / (2 * G.A);
      sheet(b, col, 1, G.lo ? 3 : 6, (u, t) => yokeP(G, uc + (u - 0.5) * 2 * du, 0.08 + t * 0.92, 0.012).slice(0, 3));
      const [x, y, z, a] = yokeP(G, uc, 0.62, 0.02); b.with(xform([x, y, z], [0, PI - a, 0]), () => box(b, hexN(L.buckle), [0, 0, 0], [0.04, 0.034, 0.008])); }
    sheet(b, col, G.lo ? 14 : 30, 1, (u, t) => yokeP(G, u, 0.78 + t * 0.14, 0.014).slice(0, 3));
    const [x, y, z, a] = yokeP(G, 0.06, 0.85, 0.02); b.with(xform([x, y, z], [0, PI - a, 0]), () => box(b, hexN(L.buckle), [0, 0, 0], [0.046, 0.04, 0.009]));
  }
};
// the same details on an up83 fitted cloak (m101+): measured yoke (torso frame) and skirt (pivot frame) grids
M.XTRA.fit = (o) => {
  const { by, bs, L, plan, nu, nvY, nvS, yokeG, skG, lo } = o, A = plan.A;
  const out = (p, k) => { const r = Math.hypot(p[0], p[2]) || 1, f = (r + k) / r; return [p[0] * f, p[1], p[2] * f]; };
  const colAt = (a) => Math.max(0, Math.min(nu, Math.round((a / (2 * A) + 0.5) * nu)));
  if (L.x99 === "strap") {
    const col = hexN(L.strap), bk = hexN(L.buckle);
    for (const s of [-1, 1]) { const j = colAt(s * PI / 2), P = yokeG[j].map((p) => out(p, 0.012)); tube(by, col, P, 0.011, 4, false, false); box(by, bk, out(yokeG[j][Math.round(nvY * 0.6)], 0.02), [0.04, 0.034, 0.03]); }
    const jf = colAt(PI * 0.55), jb = colAt(PI * 1.0) > nu ? nu : colAt(PI * 1.0); void jb;
    const row = Math.max(1, nvY - 1); tube(by, col, yokeG.map((c) => out(c[row], 0.013)).filter((_, j) => Math.abs((j / nu - 0.5) * 2 * A) > PI * 0.45), 0.012, 4, false, false);
    box(by, bk, out(yokeG[jf][row], 0.022), [0.046, 0.04, 0.03]);
    for (const v of [0.08, 0.26, 0.46]) { const i = Math.round(v * nvS), R = skG.map((c) => out(c[i], 0.01)); tube(bs, col, R, 0.014, 4, false, false); box(bs, bk, out(skG[colAt(PI * 0.8)][i], 0.018), [0.044, 0.04, 0.03]); }
  }
  if (L.x99 === "robe" || L.x99 === "robeUp") {
    const sv = hexN(L.c3), cd = hexN(L.c2);
    for (const v of [0.03, 0.13, 0.23]) { const i = Math.max(0, Math.round(v * nvS)), a = out(skG[0][i], 0.012), b2 = out(skG[nu][i], 0.012), m = [(a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2, Math.max(a[2], b2[2]) + 0.008];
      box(bs, sv, m, [0.075, 0.016, 0.016]); for (const p of [a, b2]) ell(bs, shade(sv, 1.1), p, [0.012, 0.012, 0.012], 6, 4); }
    for (const j of [0, nu]) { const P = yokeG[j].map((p) => out(p, 0.012)); const e = P[P.length - 1]; P.push([e[0], e[1] - 0.08, e[2] + 0.01]); tube(by, cd, P, 0.0055, 4, false, false); ell(by, sv, [e[0], e[1] - 0.09, e[2] + 0.012], [0.01, 0.018, 0.01], 6, 4); }
  }
  void lo;
};
M.XTRA.sleeve = (b, L, prof, n) => {
  if (L.x99 !== "strap") return;
  const R = (y) => { for (let i = 1; i < prof.length; i++) if (y >= prof[i][1]) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return prof[prof.length - 1][0]; };
  for (const y of [-0.08, -0.26]) { const r = R(y) * 1.06 + 0.006; loft(b, hexN(L.strap), [ring(0, y - 0.017, 0, r, r * 1.05, n), ring(0, y + 0.017, 0, r, r * 1.05, n)], false, false); box(b, hexN(L.buckle), [0, y, r * 1.05 + 0.004], [0.036, 0.036, 0.008]); }
};

/* ================================================================ hood (raised): on the head, so it turns with it */
function buildHood(L, d) {
  const lo = lowK(), c1 = hexN(L.c1), c2 = hexN(L.c2), inner = hexN(L.lining != null ? L.lining : shade(c1, 0.5));
  const B = d.blocky, rx = B ? 0.375 : 0.33, ry = B ? 0.36 : 0.36, rz = B ? 0.37 : 0.335, cy = B ? 0.1 : 0.1, cz = -0.025, A = PI * 0.8;
  return piece("x99hood|" + [c1, c2, inner].join(".") + "|" + (B ? "b" : "c") + lo, (b) => {
    // a shell over the head with an opening at the face, ending at the jaw; the brim stands proud of the face
    const nu = lo ? 12 : 22, nv = lo ? 6 : 12;
    sheet(b, (u, v) => (u < 0.06 || u > 0.94) ? c2 : shade(c1, 0.95 + 0.06 * Math.sin(u * PI * 7)), nu, nv, (u, v) => {
      const a = (u - 0.5) * 2 * A, ph = 0.06 + v * (PI * 0.74), s = Math.sin(ph), y = cy + Math.cos(ph) * ry - (v > 0.8 ? (v - 0.8) * 0.12 : 0);
      const brim = Math.pow(Math.abs(u - 0.5) * 2, 6) * 0.03, q = B ? Math.min(1.3, 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)))) : 1;   // blocky: a squared shell clears the head's corners
      const hs = B ? Math.max(s, 0.78) * q : s;
      return [Math.sin(a) * rx * hs * (1 + brim), y, cz + Math.cos(a) * -rz * hs * (1 + brim)]; }, inner);
    // a soft point at the back of the crown
    tube(b, c1, [[0, cy + ry * 0.86, cz - rz * 0.42], [0, cy + ry * 0.7, cz - rz * 0.95], [0, cy + ry * 0.36, cz - rz * 1.07]], [0.06, 0.05, 0.02], lo ? 5 : 7, false, true);
  }, { cloth: true });
}

/* ================================================================ Ironmaw half-mask */
function face(d) {   // the same face fit as ux_models (classic ellipsoid / blocky front plane)
  const k = d.face === "sharp" ? [0.95, 1.04, 1] : d.face === "strong" ? [1.05, 1, 1] : [1, 1, 1];
  if (d.blocky) return { blocky: 1, cy: 0.08, rx: 0.25 * k[0], ry: 0.24 * k[1], rz: 0.242, eyeX: 0.1, eyeY: 0.065, z: (x, y, off) => 0.242 + off - Math.max(0, Math.abs(x) - 0.2) * 0.9, hw: () => 0.25 };
  const rx = 0.25 * k[0], ry = 0.27 * k[1], rz = 0.25;
  return { cy: 0.08, rx, ry, rz, eyeX: 0.095, eyeY: 0.072,
    z: (x, y, off) => { const q = 1 - (x / (rx + off)) ** 2 - ((y - 0.08) / (ry + off)) ** 2; return (rz + off) * Math.sqrt(Math.max(0.0, q)) + 0.05 * Math.exp(-((x / 0.12) ** 2 + ((y + 0.06) / 0.09) ** 2)); },
    hw: (y) => rx * Math.sqrt(Math.max(0, 1 - ((y - 0.08) / ry) ** 2)) };
}
const onFace = (F, x, y, off) => [x, y, F.z(x, y, off)];
function stroke(b, col, F, pts, w, off) {
  for (let i = 0; i < pts.length - 1; i++) { const [a, c] = [pts[i], pts[i + 1]], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
    b.q(col, onFace(F, a[0] - nx, a[1] - ny, off), onFace(F, c[0] - nx, c[1] - ny, off), onFace(F, c[0] + nx, c[1] + ny, off), onFace(F, a[0] + nx, a[1] + ny, off)); }
}
export function buildIronmaw(L, d) {
  const F = face(d), lo = lowK(), c1 = hexN(L.c1 || 0x4c5058), c2 = hexN(L.c2 || 0x1c1e22), gl = "g:" + hexN(L.c3 || 0xff3a32).toString(16).padStart(6, "0"), mt = hexN(L.metal || 0xb89a5a);
  return piece("x99maw|" + [c1, c2, mt, gl].join(".") + "|" + (d.blocky ? "b" : "c") + d.face + lo, (b) => {
    const chin = F.cy - F.ry * 0.98, yTop = F.eyeY - 0.075, X = F.rx + 0.03, nu = lo ? 12 : 22, nv = lo ? 6 : 10;
    // three stepped steel lames (the top one sits proudest), dark inner face
    const lame = [[chin - 0.035, chin + 0.06, 0.022], [chin + 0.055, yTop - 0.06, 0.027], [yTop - 0.065, yTop, 0.032]];
    for (const [y0, y1, off] of lame) for (let i = 0; i < nv / 2; i++) for (let j = 0; j < nu; j++) {
      const xa = -X + 2 * X * j / nu, xb = -X + 2 * X * (j + 1) / nu, ya = y0 + (y1 - y0) * i / (nv / 2), yb = y0 + (y1 - y0) * (i + 1) / (nv / 2), cx = (xa + xb) / 2, cy = (ya + yb) / 2;
      if (!F.blocky && 1 - (cx / (F.rx + off)) ** 2 - ((cy - F.cy) / (F.ry + off)) ** 2 < 0.03) continue;
      if (F.blocky && Math.abs(cx) > 0.27) continue;
      const col = Math.abs(cx) < 0.01 ? shade(c1, 1.18) : (i === nv / 2 - 1 ? shade(c1, 1.08) : c1), th = 0.014;
      b.q(col, onFace(F, xa, ya, off + th), onFace(F, xb, ya, off + th), onFace(F, xb, yb, off + th), onFace(F, xa, yb, off + th));
      b.q(c2, onFace(F, xa, ya, off), onFace(F, xa, yb, off), onFace(F, xb, yb, off), onFace(F, xb, ya, off));
    }
    // engraved grin line across the middle lame, rising at the cheeks, with two short fang notches (no teeth row)
    const gy = (x) => chin + 0.09 + 1.15 * x * x, gp = []; for (let i = 0; i <= (lo ? 8 : 16); i++) { const x = -0.2 + 0.4 * i / (lo ? 8 : 16); gp.push([x, gy(x)]); }
    stroke(b, c2, F, gp, 0.009, 0.043);
    for (const s of [-1, 1]) { const x = s * 0.06, y = gy(x); b.t(c2, onFace(F, x - 0.012, y, 0.044), onFace(F, x, y - 0.034, 0.044), onFace(F, x + 0.012, y, 0.044)); }
    // rivets along the top lame
    for (let i = 0; i < (lo ? 4 : 8); i++) { const x = -0.18 + 0.36 * i / ((lo ? 4 : 8) - 1), y = yTop - 0.03; ell(b, mt, onFace(F, x, y, 0.05), [0.008, 0.008, 0.006], 5, 3); }
    // breather canisters on both cheeks, angled back and down, with ribs, a brass cap and a feed hose
    for (const s of [-1, 1]) {
      const y = F.eyeY - 0.17, hx = F.hw(y) + 0.04, c = [s * hx, y, F.blocky ? 0.12 : 0.06], dir = V.norm([s * 0.18, -0.32, -0.93]);
      const p0 = V.add(c, V.mul(dir, -0.05)), p1 = V.add(c, V.mul(dir, 0.05));
      tube(b, shade(c1, 0.85), [p0, p1], 0.026, lo ? 6 : 10);
      for (const k of [-0.025, 0, 0.025]) tube(b, c2, [V.add(c, V.mul(dir, k - 0.005)), V.add(c, V.mul(dir, k + 0.005))], 0.029, lo ? 6 : 10, false, false);
      tube(b, mt, [V.add(p0, V.mul(dir, -0.012)), p0], [0.018, 0.027], lo ? 6 : 10, true, false);
      if (!lo) ell(b, gl, V.add(p0, V.mul(dir, -0.014)), [0.009, 0.009, 0.009], 6, 3);
      const fx = s * (F.blocky ? 0.2 : 0.17), fy = F.eyeY - 0.16, f = onFace(F, fx, fy, 0.04);
      tube(b, c2, [V.add(p0, [0, 0.004, 0.004]), V.lerp(V.add(p0, [0, 0.004, 0.004]), f, 0.5).map((q, i) => q + (i === 2 ? 0.015 : 0)), f], 0.008, 5, false, false);
    }
    // a round riveted lens plate over the left eye, with a glowing sight slit; held by straps around the head
    const ex = -F.eyeX, ey = F.eyeY + 0.005, pc = onFace(F, ex, ey, 0.04), n = lo ? 6 : 8, rr = 0.058;
    const nrm = V.norm([-(F.z(ex + 0.01, ey, 0.04) - F.z(ex - 0.01, ey, 0.04)) / 0.02, -(F.z(ex, ey + 0.01, 0.04) - F.z(ex, ey - 0.01, 0.04)) / 0.02, 1]);
    const ux = V.norm(V.cross([0, 1, 0], nrm)), uy = V.cross(nrm, ux), at = (r, a, h) => V.add(pc, V.add(V.add(V.mul(ux, Math.cos(a) * r), V.mul(uy, Math.sin(a) * r)), V.mul(nrm, h)));
    const RA = [], RB = []; for (let j = 0; j < n; j++) { const a = (j + 0.5) / n * PI * 2; RA.push(at(rr, a, -0.008)); RB.push(at(rr, a, 0.006)); }
    loft(b, c1, [RA, RB], true, true);
    const LR = []; for (let j = 0; j < n; j++) LR.push(at(0.034, (j + 0.5) / n * PI * 2, 0.0075)); loft(b, c2, [LR, LR.map((p) => V.add(p, V.mul(nrm, 0.004)))], false, true);
    b.q(gl, at(0.028, PI, 0.0125).map((q, i) => q + uy[i] * 0.004), at(0.028, 0, 0.0125).map((q, i) => q + uy[i] * 0.004), at(0.028, 0, 0.0125).map((q, i) => q - uy[i] * 0.004), at(0.028, PI, 0.0125).map((q, i) => q - uy[i] * 0.004));
    for (let j = 0; j < n; j++) ell(b, mt, at(0.047, (j + 0.5) / n * PI * 2, 0.008), [0.006, 0.006, 0.006], 4, 3);
    const strapRing = (y, a0, a1, tilt) => { const P = [], m = lo ? 8 : 16; for (let i = 0; i <= m; i++) { const a = a0 + (a1 - a0) * i / m, f = F.blocky ? Math.min(1.42, 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)))) : 1;
      const yy = y + tilt * (1 - Math.cos(a)), r = F.blocky ? 0.27 : Math.max(0.1, F.hw(Math.min(yy, F.cy + F.ry * 0.8)) + 0.018);
      P.push([Math.sin(a) * r * f, yy, Math.cos(a) * (F.blocky ? (Math.cos(a) < 0 ? 0.3 : 0.26) : r * (F.rz / F.rx)) * f]); } return P; };
    tube(b, c2, strapRing(ey, -PI * 0.36, -PI * 1.64, 0), 0.014, 4, false, false, 0.35);   // eye level, behind the head
    tube(b, c2, strapRing(ey + 0.02, -PI * 0.36, -PI * 1.0, 0.07), 0.012, 4, false, false, 0.35);   // up over the crown to the back
  }, { cloth: true });
}

/* ================================================================ Moonguard kunai (kunai holder space: blade down -y) */
export function buildMoonguard(L) {
  const lo = lowK(), c1 = hexN(L.c1 || 0xcdd2da), mt = hexN(L.metal || 0x9aa0aa), wood = hexN(L.wood || 0x6c4428), wrap = hexN(L.wrap || 0x2a1e1a), inl = hexN(L.inlay || 0x1a1210);
  return piece("x99kunai|" + [c1, mt, wood, wrap, inl].join(".") + lo, (b) => {
    // long diamond-section spike
    const N = lo ? 4 : 8, len = 0.3, R = [];
    for (let i = 0; i <= N; i++) { const s = i / N, w = 0.0165 * Math.pow(1 - s, 0.85) + 0.0006, y = -0.05 - s * len;
      R.push(s >= 1 ? [[0, y - 0.006, 0], [0, y - 0.006, 0], [0, y - 0.006, 0], [0, y - 0.006, 0]] : [[-w, y, 0], [0, y, w * 0.78], [w, y, 0], [0, y, -w * 0.78]]); }
    loft(b, (i, j) => (j % 2 ? c1 : shade(c1, 0.8)), R, true, false);
    // wide crescent guard (horns up toward the hand), thin along z
    const nc = lo ? 8 : 16, O = [], I = [], t = 0.006;
    for (let i = 0; i <= nc; i++) { const a = -PI + 0.24 + (PI - 0.48) * i / nc, k = Math.sin(i / nc * PI);
      O.push([Math.cos(a) * 0.072, -0.012 + Math.sin(a) * 0.05]); I.push([Math.cos(a) * (0.072 - 0.004 - 0.02 * k), -0.012 + Math.sin(a) * (0.05 - 0.004 - 0.026 * k) + 0.002]); }
    for (let i = 0; i < nc; i++) { const P = (q, z) => [q[0], q[1], z];
      b.q(mt, P(O[i], t), P(O[i + 1], t), P(I[i + 1], t), P(I[i], t)); b.q(shade(mt, 0.85), P(O[i], -t), P(I[i], -t), P(I[i + 1], -t), P(O[i + 1], -t));
      b.q(shade(mt, 0.7), P(O[i], -t), P(O[i + 1], -t), P(O[i + 1], t), P(O[i], t)); b.q(shade(mt, 0.7), P(I[i], t), P(I[i + 1], t), P(I[i + 1], -t), P(I[i], -t)); }
    for (const [i, s] of [[0, -1], [nc, 1]]) b.q(shade(mt, 0.7), [O[i][0], O[i][1], t], [I[i][0], I[i][1], t], [I[i][0], I[i][1], -t], [O[i][0], O[i][1], -t]);
    // collar, wooden handle with a cord wrap, the carved emblem on both faces, ring pommel
    lathe(b, mt, [[0.012, -0.056], [0.018, -0.046], [0.018, -0.03], [0.014, -0.022]], lo ? 5 : 8, [0, 0, 0], 1, 0.7);
    loft(b, wood, [ring(0, -0.022, 0, 0.0135, 0.011, lo ? 5 : 8), ring(0, 0.112, 0, 0.0125, 0.0105, lo ? 5 : 8)], false, true);
    for (let i = 0; i < (lo ? 3 : 6); i++) { const y = -0.016 + i * 0.012; loft(b, i % 2 ? wrap : shade(wrap, 0.8), [ring(0, y, 0, 0.0152, 0.0125, 6, i * 0.5), ring(0, y + 0.012, 0, 0.0155, 0.0128, 6, i * 0.5 + 0.5)], false, false); }
    if (!lo) for (const s of [-1, 1]) {   // emblem: a split diamond with a dot, carved into the wood
      const z = s * 0.0112, cy = 0.086, P = (x, y) => [x, y, z], d = 0.012, w = 0.0022;
      for (const [a, c] of [[[0, d], [d * 0.7, 0]], [[d * 0.7, 0], [0, -d]], [[0, -d], [-d * 0.7, 0]], [[-d * 0.7, 0], [0, d]]]) { const nx = -(c[1] - a[1]), ny = c[0] - a[0], l = Math.hypot(nx, ny), ox = nx / l * w, oy = ny / l * w;
        s > 0 ? b.q(inl, P(a[0] - ox, cy + a[1] - oy), P(c[0] - ox, cy + c[1] - oy), P(c[0] + ox, cy + c[1] + oy), P(a[0] + ox, cy + a[1] + oy)) : b.q(inl, P(a[0] - ox, cy + a[1] - oy), P(a[0] + ox, cy + a[1] + oy), P(c[0] + ox, cy + c[1] + oy), P(c[0] - ox, cy + c[1] - oy)); }
      const q = 0.0025; s > 0 ? b.q(inl, P(-q, cy - q), P(q, cy - q), P(q, cy + q), P(-q, cy + q)) : b.q(inl, P(-q, cy - q), P(-q, cy + q), P(q, cy + q), P(q, cy - q));
      s > 0 ? b.q(inl, P(-0.0008, cy - d), P(0.0008, cy - d), P(0.0008, cy + d), P(-0.0008, cy + d)) : b.q(inl, P(-0.0008, cy - d), P(-0.0008, cy + d), P(0.0008, cy + d), P(0.0008, cy - d));
    }
    lathe(b, mt, [[0.0125, 0.11], [0.014, 0.116], [0.008, 0.122]], lo ? 5 : 8);
    const RP = [], m = lo ? 8 : 12; for (let i = 0; i <= m; i++) { const a = i / m * PI * 2; RP.push([Math.sin(a) * 0.024, 0.122 + 0.024 + Math.cos(a) * 0.024, 0]); }
    tube(b, mt, RP, 0.0058, 5, false, false);
  }, { cloth: true });
}

/* ================================================================ Seal Scroll (local x = along the scroll) */
const rX = (x, r, n, a0 = 0) => { const R = []; for (let j = 0; j < n; j++) { const a = a0 + j / n * PI * 2; R.push([x, Math.cos(a) * r, Math.sin(a) * r]); } return R; };
export function buildScroll(L) {
  const lo = lowK(), g = hexN(L.c1 || 0x2d6a44), au = hexN(L.c2 || 0xd8b04a), red = 0xb0242a, paper = 0xe2d6b6, white = 0xf3f0e8, dark = 0x1a1a1e, n = lo ? 8 : 14;
  return piece("x99scroll|" + g + "." + au + lo, (b) => {
    const r = 0.042, seg = [[-0.16, paper], [-0.15, au], [-0.142, g], [-0.078, au], [-0.07, paper], [0.07, au], [0.078, g], [0.142, au], [0.15, paper], [0.16, null]];
    for (let i = 0; i < seg.length - 1; i++) { const [x0, c] = seg[i], x1 = seg[i + 1][0], k = c === paper ? 1 : 1.04;
      loft(b, c, [rX(x0, r * k, n), rX(x1, r * k, n)], false, false); if (k > 1) { loft(b, c, [rX(x0, r, n), rX(x0, r * k, n)], false, false); loft(b, c, [rX(x1, r * k, n), rX(x1, r, n)], false, false); } }
    // white label panel on the outward side (-z), with three abstract marks (no writing)
    const lab = (x, a, e) => [x, Math.cos(a) * (r + e), Math.sin(a) * (r + e)], a0 = -PI / 2 - 0.55, a1 = -PI / 2 + 0.55;
    sheet(b, white, lo ? 2 : 4, lo ? 2 : 4, (u, v) => lab(-0.05 + 0.1 * u, a0 + (a1 - a0) * v, 0.003));
    if (!lo) for (const [x, w, h] of [[-0.026, 0.006, 0.42], [0, 0.006, 0.6], [0.026, 0.006, 0.3]]) sheet(b, 0x2a2420, 1, 2, (u, v) => lab(x + (u - 0.5) * w, -PI / 2 + (v - 0.5) * h, 0.0045));
    // red end caps and dark end knobs
    for (const s of [-1, 1]) {
      b.with(xform([s * 0.16, 0, 0], [0, 0, -s * PI / 2]), () => { lathe(b, red, [[0, -0.002], [0.05, -0.002]], n); lathe(b, red, [[0.05, 0], [0.052, 0.006], [0.052, 0.016], [0.046, 0.022], [0.022, 0.024]], n);
        lathe(b, dark, [[0.022, 0.024], [0.02, 0.03], [0.021, 0.04], [0.014, 0.05], [0, 0.053]], n); });
    }
    // two cords tying it on
    for (const x of [-0.11, 0.11]) loft(b, 0x3a2a20, [rX(x - 0.004, r * 1.06, n), rX(x + 0.004, r * 1.06, n)], false, false);
  }, { cloth: true });
}

/* ================================================================ fitting helpers */
// half-extents of a body part's own meshes, in that part's space
function partBox(model, k) {
  const P = model.parts || {}, g = P[k]; if (!g) return null; let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], n = 0;
  for (const c of g.children) { if (!c.isMesh || c.userData.cos || !c.geometry) continue; c.geometry.computeBoundingBox && !c.geometry.boundingBox && c.geometry.computeBoundingBox(); const bb = c.geometry.boundingBox; if (!bb) continue;
    c.updateMatrix(); for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) { const v = { x, y, z }, e = c.matrix.elements, X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
      mn = [Math.min(mn[0], X), Math.min(mn[1], Y), Math.min(mn[2], Z)]; mx = [Math.max(mx[0], X), Math.max(mx[1], Y), Math.max(mx[2], Z)]; n++; } }
  return n ? { min: mn, max: mx } : null;
}
const COAT_NAMES = /^(sageCoat|formCoat)$/, CLOAK_NAMES = /^(uxCloak|sageCoat|formCoat|g3:ux83:uxCloak)$/;
const visibleCloak = (torso, own) => torso.children.find((c) => CLOAK_NAMES.test(c.name) && c.visible !== false && c !== own) || null;
// per-frame: hide up99 outfits while a mode / sage coat is on; move the scroll onto the back of a cloak
function watch(model, ent) {
  const u = model.root.userData, L = u.x99w || (u.x99w = []); L.push(ent);
  if (u.x99anim || typeof model.animate !== "function") return; u.x99anim = 1; const orig = model.animate;
  model.animate = function () { const r = orig.apply(this, arguments); try { tick(model); } catch (e) {} return r; };
}
export function tick(model) {
  const u = model.root.userData, L = u.x99w, T = model.parts && model.parts.torso; if (!L || !T) return;
  const coat = T.children.some((c) => COAT_NAMES.test(c.name) && c.visible !== false);
  for (let i = L.length - 1; i >= 0; i--) { const e = L[i];
    if (e.dead()) { L.splice(i, 1); continue; }
    if (e.outfit) { if (coat !== !!e.coatHid) { e.coatHid = coat; for (const o of e.objs) o.visible = !coat; } }
    if (e.scroll) e.place(visibleCloak(T, null));
  }
}

// a group's box in a bone's space; the cloak's back surface (min z) across a height band, near the spine
function boxLocal(g, bone) { const T = g.position.constructor, inv = new (bone.matrixWorld.constructor)(), v = new T(), mn = new T(1e9, 1e9, 1e9), mx = new T(-1e9, -1e9, -1e9);
  bone.updateWorldMatrix(true, true); inv.copy(bone.matrixWorld).invert();
  g.traverse((o) => { if (!o.isMesh || !o.geometry) return; const P = o.geometry.attributes.position, M = inv.clone().multiply(o.matrixWorld); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); mn.min(v); mx.max(v); } });
  return { min: mn, max: mx }; }
function backAt(cloak, bone, y0, y1) { const T = cloak.position.constructor, inv = new (bone.matrixWorld.constructor)(), v = new T(); let z = null;
  bone.updateWorldMatrix(true, true); inv.copy(bone.matrixWorld).invert();
  cloak.traverse((o) => { if (!o.isMesh || !o.geometry || o.name === "x99scroll") return; for (let p = o; p && p !== cloak; p = p.parent) if (p.visible === false || p.name === "x99scroll") return; const P = o.geometry.attributes.position, M = inv.clone().multiply(o.matrixWorld);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); if (v.y > y0 && v.y < y1 && Math.abs(v.x) < 0.16 && v.z < 0 && (z === null || v.z < z)) z = v.z; } });
  return z; }

/* ================================================================ shop / wardrobe entry (from ux_main.cosBuild) */
// A = { d, hide, own, U, wearCloak, wearAcc }; returns true / false when handled, null when not an up99 item
export function cosBuild(it, L, K, A) {
  const { model, H, app } = K, P = model.parts || {}; if (!L) return null;
  if (it.type === "cloak" && L.x99) {
    A.hide(P.cloak); if (A.U.cloak) for (const o of A.U.cloak.objs) A.hide(o);
    const h = A.wearCloak(model, L, A.d); if (!h) return false; const objs = h.objs.slice(); h.root.userData.x99 = L.x99;
    // a robe wraps all the way round: its front would swing into the body with the up75 cloak flare, so it hangs and only sways a little
    const piv = h.root.getObjectByName("uxSkirt"), sw = model.root.userData.uxSway; if (L.robe && piv && sw) for (const e of sw) if (e.piv === piv) { e.base = 0.02; e.amp = 0.1; e.w = 0.02; e.side = 0.02; }
    if (L.hoodUp && P.head) {
      const toon = K.ctx && K.ctx.toon, hairM = app && app.hair != null && toon ? toon(app.hair) : null;
      P.head.traverse((o) => { if (o.isMesh && !o.userData.cos && hairM && o.material === hairM) A.hide(o); }); A.hide(P.hairTail); A.hide(P.hairPhys); if (A.U.hair) for (const o of A.U.hair.objs) A.hide(o);
      const g = buildHood(L, A.d); if (g) { g.name = "x99hood"; P.head.add(g); objs.push(g); h.objs.push(g); }
    }
    A.own(objs); H.undo.push(() => (h.remove ? h.remove() : null)); watch(model, { outfit: 1, objs, dead: () => !h.root.parent });
    return true;
  }
  if (it.type === "mask" && L.shape === "ironmaw") { if (!P.head) return false; A.hide(A.U.mask); const g = buildIronmaw(L, A.d); if (!g) return false; g.name = "x99mask"; P.head.add(g); A.own([g]); return true; }
  if (it.type === "wskin" && L.shape === "moonguard") {
    const k = P.kunai; if (!k) return false; const g = buildMoonguard(L); if (!g) return false;
    const hid = []; for (const c of k.children) if (c.visible !== false) { c.visible = false; hid.push(c); }
    g.name = "uxKunai"; k.add(g); H.undo.push(() => { k.remove(g); for (const c of hid) c.visible = true; }); return true;
  }
  if (it.type === "acc" && L.kind === "sealscroll") {
    const g = buildScroll(L); if (!g || !P.hips || !P.torso) return false; g.name = "x99scroll";
    const hb = partBox(model, "hips"), d = A.d, hz = hb ? hb.min[2] : -(d.td / 2), top = d.top, rz0 = d.td / 2 + 0.065;
    const st = { on: undefined };
    const place = (cloak) => { if (st.on === cloak) return; st.on = cloak;
      if (cloak) { P.torso.add(g); g.rotation.set(0, 0, 0.12); g.position.set(0, top - 0.17, 0); const y = top - 0.17, sb = boxLocal(g, P.torso), back = backAt(cloak, P.torso, sb.min.y - 0.02, sb.max.y + 0.02);
        const fallback = -((rz0 + 0.16 * 0.75 * 0.07) * 1.04 + 0.059); g.position.z = (back != null ? back - 0.012 : fallback) - sb.max.z; }
      else { P.hips.add(g); g.position.set(0, 0.035, hz - 0.046); g.rotation.set(0, 0, 0.06); } };
    place(visibleCloak(P.torso, null)); A.own([g]); watch(model, { scroll: 1, place, dead: () => !g.parent });
    return true;
  }
  return null;
}
// every shop weapon id (the up75 six + these four), for ux_main's game items and inventory sync
export const allSwords = () => ({ ...SWORDS, ...SWORDS99 });
