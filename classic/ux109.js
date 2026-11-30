/* ux109.js (up109) - Shinobi Legacy: Remastered, cosmetics round 2 (Shinobi world only).
   8 swords, 6 kunai skins (+ the older kunai rebuilt in detail), 8 masks (6 shop, 2 creator), 8 accessories, 8 hairstyles
   (4 creator, 4 shop) and 10 chakra colours, plus a stronger Chakra Unleash (flame tongues in two colours, a ground
   crack, a second shockwave and eye glow). Every design and name is original.
   Wiring (all through ux_main.js, which imports this file):
   - cosBuild(it, L, K, A): shop items with an `x9` look (and the older kunai skins) are built here first.
   - charWrap(inner): creator hairstyles / masks with an x9 id are stripped before the base character and added after.
   - auraPlus(H): wraps the up75/up84 aura handle (local and remote) with the extra layers.
   - boot(): game items + eqm builders + g3d slots for the swords, owned swords into the inventory, the glow on the
     sword hamon lines, and the thrown-kunai skin (game.js Rp calls globalThis.__ux109proj).
   Saves: profile.ux109 = { sw: { <swordId>: 1 } } only (which bought swords were already put in the inventory). */
import { V, GB, piece, hexN, mix, shade, loft, ring, lathe, tube, box, ell, sheet, prism, xform, lowFx, material, ctxOf } from "./ux_geo.js?v=up75";
import * as FIT from "./ux_fit.js?v=up99c";
import * as EK from "./b107_models.js?v=up107";

const W = typeof window !== "undefined" ? window : globalThis;
export const VERSION = "up109";
const PI = Math.PI, TAU = PI * 2, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, frac = (x) => x - Math.floor(x);
const lowK = () => (lowFx() ? 1 : 0);
const hash = (s) => { let h = 5381; s = String(s); for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
const otherWorldOn = () => { try { return !!(W.document && W.document.body && W.document.body.classList.contains("bwOn")); } catch (e) { return false; } };

/* ================================================================ swords: stats (one source for the client, catalog, server) */
const HIP = { sheath: "hipL", reach: [-0.55, 0.95, -1.25], hand: 0.42 };
export const SWORDS109 = {
  sw_reedwhisper: { name: "Reedwhisper", rarity: "common", price: 2200, icon: "🗡", bonus: { str: 3, agi: 1 }, reg: HIP,
    desc: "A straight, slim field blade with a square iron guard, a black cord wrap and a plain black saya. Quick in the hand. +3 STR, +1 AGI." },
  sw_ironbloom: { name: "Ironbloom Wakizashi", rarity: "uncommon", price: 4800, icon: "🗡", bonus: { str: 4, agi: 2 }, reg: HIP,
    desc: "A short curved blade with a five-lobed iron guard, a moss-green wrap and a dark green saya with copper bands. +4 STR, +2 AGI." },
  sw_saltwind: { name: "Saltwind Tachi", rarity: "rare", price: 9400, icon: "⚔", bonus: { str: 5, agi: 2 }, crit: 0.02, reg: HIP,
    desc: "A long, deeply curved blade with a rolling wave line along the edge, a round brass guard and a sea-blue wrap. +5 STR, +2 AGI, +2% crit." },
  sw_mistfang: { name: "Mistfang", rarity: "rare", price: 11800, icon: "⚔", bonus: { str: 5, agi: 3 }, reg: HIP,
    desc: "A narrow straight blade with a misty grey edge line, an open ring guard and a white wrap over a pale grey saya. +5 STR, +3 AGI." },
  sw_thunderspine: { name: "Thunderspine", rarity: "epic", price: 22500, icon: "⚔", bonus: { str: 7, agi: 2 }, crit: 0.04, reg: HIP,
    desc: "A broad blade with a jagged glowing lightning line, a notched spine, a black and gold guard and a yellow cord wrap. +7 STR, +2 AGI, +4% crit." },
  sw_frostvein: { name: "Frostvein Odachi", rarity: "epic", price: 27500, icon: "⚔", bonus: { str: 7, agi: 3 }, crit: 0.03, reg: HIP,
    desc: "A very long odachi with an ice-blue glowing edge, a six-sided steel guard and a frost-white saya. +7 STR, +3 AGI, +3% crit." },
  sw_dawnpetal: { name: "Dawnpetal", rarity: "legendary", price: 41000, icon: "⚔", bonus: { str: 8, agi: 3 }, crit: 0.05, reg: HIP,
    desc: "A pale rose-gold blade with a glowing petal line, a gold five-petal guard and an ivory saya with gold bands. +8 STR, +3 AGI, +5% crit." },
  sw_abyssmark: { name: "Abyssmark", rarity: "legendary", price: 47500, icon: "⚔", bonus: { str: 8, agi: 2 }, crit: 0.06, reg: HIP,
    desc: "A black blade with a violet glowing edge and rune notches, a horned crescent guard and a black saya bound in violet cord. +8 STR, +2 AGI, +6% crit." },
};
export const SWORD_IDS = Object.keys(SWORDS109);

/* swatches (eqm PAL format [r,g,b,metal]); every glow swatch has a unique colour so its shared material can be found */
export const WPAL109 = {
  x9steel: [0.76, 0.79, 0.84, 0.85], x9dark: [0.13, 0.13, 0.15, 0.7], x9iron: [0.36, 0.36, 0.38, 0.7], x9black: [0.07, 0.07, 0.08, 0.3],
  x9cordK: [0.09, 0.09, 0.1, 0], x9same: [0.86, 0.84, 0.78, 0], x9brass: [0.78, 0.6, 0.28, 0.8], x9gold: [0.88, 0.7, 0.26, 0.85], x9copper: [0.72, 0.42, 0.24, 0.8],
  x9moss: [0.24, 0.36, 0.2, 0], x9mossS: [0.14, 0.24, 0.14, 0.3], x9sea: [0.12, 0.34, 0.56, 0], x9seaS: [0.08, 0.16, 0.3, 0.3],
  x9white: [0.9, 0.9, 0.88, 0], x9grey: [0.6, 0.62, 0.66, 0.3], x9yel: [0.9, 0.72, 0.12, 0], x9frostS: [0.86, 0.92, 0.96, 0.3], x9iceB: [0.6, 0.78, 0.92, 0.8],
  x9rose: [0.9, 0.72, 0.66, 0.85], x9ivory: [0.92, 0.88, 0.78, 0.2], x9violet: [0.32, 0.12, 0.52, 0], x9vS: [0.08, 0.06, 0.1, 0.4],
  // edge lines (glow)
  x9gWave: [0.62, 0.86, 0.96, 0.5], x9gMist: [0.81, 0.85, 0.9, 0.5], x9gBolt: [1.0, 0.86, 0.3, 0.5], x9gIce: [0.55, 0.85, 1.0, 0.5],
  x9gPetal: [1.0, 0.62, 0.74, 0.5], x9gVoid: [0.7, 0.36, 1.0, 0.5], x9gLine: [0.83, 0.83, 0.86, 0.5], x9gLine2: [0.82, 0.86, 0.8, 0.5],
};
export const GLOW109 = { x9gWave: 0.9, x9gBolt: 1.6, x9gIce: 1.4, x9gPetal: 1.3, x9gVoid: 1.7, x9gMist: 0.5 };
const SPEC = {
  sw_reedwhisper: { L: 0.86, g: 0.24, w0: 0.026, w1: 0.022, sori: 0.0, tip: "kissaki", blade: "x9steel", edge: "x9gLine", hamon: "straight", tsuba: "square", tr: 0.055, ts: "x9iron", wrap: "x9cordK", core: "x9same", cap: "x9iron", saya: "x9black", band: "x9iron" },
  sw_ironbloom: { L: 0.62, g: 0.2, w0: 0.03, w1: 0.025, sori: 0.035, tip: "kissaki", blade: "x9steel", edge: "x9gLine2", hamon: "straight", tsuba: "flower", tr: 0.058, ts: "x9iron", wrap: "x9moss", core: "x9same", cap: "x9copper", saya: "x9mossS", band: "x9copper" },
  sw_saltwind: { L: 1.02, g: 0.28, w0: 0.03, w1: 0.022, sori: 0.075, tip: "kissaki", blade: "x9steel", edge: "x9gWave", hamon: "wave", tsuba: "round", tr: 0.066, ts: "x9brass", wrap: "x9sea", core: "x9same", cap: "x9brass", saya: "x9seaS", band: "x9brass" },
  sw_mistfang: { L: 0.96, g: 0.26, w0: 0.024, w1: 0.018, sori: 0.012, tip: "needle", blade: "x9steel", edge: "x9gMist", hamon: "mist", tsuba: "ring", tr: 0.06, ts: "x9grey", wrap: "x9white", core: "x9grey", cap: "x9grey", saya: "x9grey", band: "x9white" },
  sw_thunderspine: { L: 1.0, g: 0.28, w0: 0.038, w1: 0.03, sori: 0.04, tip: "clip", blade: "x9dark", edge: "x9gBolt", hamon: "bolt", tsuba: "square", tr: 0.07, ts: "x9gold", wrap: "x9yel", core: "x9black", cap: "x9gold", saya: "x9black", band: "x9gold", spine: 1 },
  sw_frostvein: { L: 1.2, g: 0.34, w0: 0.032, w1: 0.024, sori: 0.06, tip: "kissaki", blade: "x9iceB", edge: "x9gIce", hamon: "wave2", tsuba: "hex", tr: 0.07, ts: "x9steel", wrap: "x9white", core: "x9iceB", cap: "x9steel", saya: "x9frostS", band: "x9steel" },
  sw_dawnpetal: { L: 1.02, g: 0.28, w0: 0.03, w1: 0.023, sori: 0.05, tip: "kissaki", blade: "x9rose", edge: "x9gPetal", hamon: "petal", tsuba: "flower", tr: 0.072, ts: "x9gold", wrap: "x9ivory", core: "x9gold", cap: "x9gold", saya: "x9ivory", band: "x9gold", petals: 1 },
  sw_abyssmark: { L: 1.04, g: 0.28, w0: 0.032, w1: 0.024, sori: 0.05, tip: "kissaki", blade: "x9black", edge: "x9gVoid", hamon: "rune", tsuba: "crescent", tr: 0.07, ts: "x9dark", wrap: "x9violet", core: "x9black", cap: "x9dark", saya: "x9vS", band: "x9violet", runes: 1 },
};
// xz-plane plate (a guard), star-shaped outline [[x,z]], fan from the centre, from y0 to y1
function plateXZ(b, sw, P, y0, y1, hole = 0) {
  const n = P.length;
  for (let j = 0; j < n; j++) { const k = (j + 1) % n, a = P[j], c = P[k]; b.q(sw, [a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]]); }
  if (hole) { const H = P.map(([x, z]) => { const l = Math.hypot(x, z) || 1; return [x / l * hole[0], z / l * hole[1]]; });
    for (let j = 0; j < n; j++) { const k = (j + 1) % n; for (const y of [y0, y1]) { const up = y === y1; up ? b.q(sw, [P[j][0], y, P[j][1]], [H[j][0], y, H[j][1]], [H[k][0], y, H[k][1]], [P[k][0], y, P[k][1]]) : b.q(sw, [P[j][0], y, P[j][1]], [P[k][0], y, P[k][1]], [H[k][0], y, H[k][1]], [H[j][0], y, H[j][1]]); }
      b.q(sw, [H[k][0], y0, H[k][1]], [H[j][0], y0, H[j][1]], [H[j][0], y1, H[j][1]], [H[k][0], y1, H[k][1]]); }
    return; }
  for (const y of [y0, y1]) for (let j = 0; j < n; j++) { const k = (j + 1) % n; y === y1 ? b.t(sw, [0, y, 0], [P[k][0], y, P[k][1]], [P[j][0], y, P[j][1]]) : b.t(sw, [0, y, 0], [P[j][0], y, P[j][1]], [P[k][0], y, P[k][1]]); }
}
function guardOutline(kind, r, n) {
  const P = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a); let k = 1;
    if (kind === "square") k = 1 / Math.max(Math.abs(c) * 1.05, Math.abs(s) * 1.2, 0.72) * 0.78;
    else if (kind === "flower") k = 0.84 + 0.16 * Math.cos(a * 5);
    else if (kind === "hex") k = Math.cos(PI / 6) / Math.cos(((a % (PI / 3)) + PI / 3) % (PI / 3) - PI / 6);
    else if (kind === "round") k = 1 - 0.07 * Math.pow(Math.max(0, Math.cos(a * 8)), 8);
    else if (kind === "crescent") k = 0.82 + 0.34 * Math.pow(Math.max(0, Math.cos(a)), 6) + 0.34 * Math.pow(Math.max(0, -Math.cos(a)), 6);
    P.push([c * r * k, s * r * k * 1.15]); }   // x = across the blade, z = edge side (a little longer)
  return P;
}
// eqm builder in the B(lod) shape: { blade, sheath, L, g }. Blade along +y (0 = guard), edge towards +z, grip down to -g.
export function buildSword(id, lod = 0) {
  const S = SPEC[id]; if (!S) return null; const bl = new EK.GB(), sh = new EK.GB(), L = S.L, g = S.g;
  const rare = { common: 0, uncommon: 0, rare: 1, epic: 2, legendary: 3 }[SWORDS109[id].rarity] || 0;
  const lo = rare === 0 && SWORDS109[id].rarity === "common" ? 2 : rare === 0 ? 1 : 0;   // cheaper builds for the low rarities (eqm budgets)
  const n = lod >= 2 ? 4 : lod ? (lo ? 4 : 6) : 10 + rare * 2 - lo * 2, N = lod >= 2 ? 4 : lod ? (lo ? 5 : 6) : 8 - (lo > 1 ? 2 : 0), t = 0.0075;
  const dz = (s) => -S.sori * s * s, w = (s) => lerp(S.w0, S.w1, s), sk = S.tip === "needle" ? 0.55 : S.tip === "clip" ? 0.8 : 0.88;
  const back = (s) => dz(s) - w(s) + (S.tip === "clip" && s > sk ? (s - sk) / (1 - sk) * w(s) * 1.3 : 0);
  const edge = (s) => { const e = dz(s) + w(s); if (s <= sk) return e; const u = (s - sk) / (1 - sk); return lerp(e, back(1), S.tip === "needle" ? u : Math.pow(u, 1.8)); };
  // diamond section: back, ridge+, edge, ridge- (the ridge is a third of the way from the back)
  const rings = [];
  for (let i = 0; i < n; i++) { const s = i / n, zb = back(s), ze = edge(s), zr = lerp(zb, ze, 0.38), y = 0.03 + s * (L - 0.03);
    rings.push([[0, y, zb], [t * (1 - s * 0.35), y, zr], [0, y, ze], [-t * (1 - s * 0.35), y, zr]]); }
  const tipP = [0, L, back(1)]; rings.push([tipP, tipP, tipP, tipP]);
  EK.loft(bl, S.blade, rings, true, false);
  // the edge line (hamon) on both faces, between the ridge-to-edge face and the edge
  const lo1 = lod === 1 && lo > 1;   // common lod1: no edge line or rayskin (fits its 250 budget)
  if (lod < 2 && !lo1) { const hm = (s) => { const k = S.hamon;
      if (k === "wave") return 0.5 + 0.16 * Math.sin(s * 26); if (k === "wave2") return 0.52 + 0.12 * Math.sin(s * 18) + 0.06 * Math.sin(s * 47);
      if (k === "bolt") return 0.42 + 0.22 * (frac(s * 9) < 0.5 ? frac(s * 9) * 2 : 2 - frac(s * 9) * 2); if (k === "petal") return 0.5 + 0.18 * Math.abs(Math.sin(s * 22));
      if (k === "mist") return 0.6 + 0.08 * Math.sin(s * 11); if (k === "rune") return 0.55; return 0.62; };
    const m = lod ? (lo ? 4 : 6) : n; for (let i = 0; i < m; i++) for (const sd of [-1, 1]) { const s0 = i / m * sk * 0.99, s1 = (i + 1) / m * sk * 0.99;
      const P = (s, u) => { const zb = back(s), ze = edge(s), zr = lerp(zb, ze, 0.38), tt = t * (1 - s * 0.35); return [sd * (tt * (1 - u) + 0.0007), 0.03 + s * (L - 0.03), lerp(zr, ze, u)]; };
      const a = P(s0, hm(s0)), c = P(s1, hm(s1)), d = P(s1, 0.96), e = P(s0, 0.96);
      sd > 0 ? bl.q(S.edge, a, c, d, e) : bl.q(S.edge, a, e, d, c); } }
  if (S.spine && lod < 2) for (let i = 1; i < (lod ? 4 : 7); i++) { const s = 0.15 + i * 0.1, y = 0.03 + s * (L - 0.03); EK.spikeT(bl, S.blade, [0, y, back(s) + 0.004], [0, 0.55, -1], 0.006, 0.026); }
  if (S.runes && !lod) for (let i = 0; i < 4; i++) { const s = 0.12 + i * 0.05, y = 0.03 + s * (L - 0.03); for (const sd of [-1, 1]) { const zr = lerp(back(s), edge(s), 0.2), x = sd * (t * 0.9 + 0.0008);
      sd > 0 ? bl.q("x9gVoid", [x, y - 0.008, zr - 0.004], [x, y - 0.008, zr + 0.004], [x, y + 0.008, zr + 0.004], [x, y + 0.008, zr - 0.004]) : bl.q("x9gVoid", [x, y - 0.008, zr - 0.004], [x, y + 0.008, zr - 0.004], [x, y + 0.008, zr + 0.004], [x, y - 0.008, zr + 0.004]); } }
  // habaki (collar), guard, seppa
  EK.lathe(bl, S.cap, [[0.0, 0.0], [0.016, 0.0], [0.014, 0.032], [0.0, 0.032]], 4, [0, 0, dz(0)], 2.4);
  const gp = guardOutline(S.tsuba, S.tr, lod >= 2 ? 8 : lod ? (lo1 ? 6 : lo ? 8 : 12) : 20 + rare * 4 - lo * 3);
  plateXZ(bl, S.ts, gp, -0.012, 0.0, S.tsuba === "ring" ? [S.tr * 0.62, S.tr * 0.7] : 0);
  if (S.tsuba === "ring") plateXZ(bl, S.ts, guardOutline("round", 0.026, lod ? 8 : 12), -0.011, -0.001);
  if (S.petals && !lod) for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; EK.gem(bl, "x9gPetal", [Math.cos(a) * S.tr * 0.6, 0.002, Math.sin(a) * S.tr * 0.68], 0.008, 0.008, 0.0, 0.004); }
  if (S.tsuba === "crescent" && lod < 2) for (const sd of [-1, 1]) EK.spikeT(bl, S.ts, [0, -0.006, sd * S.tr * 1.1], [0, 0.9, sd * 0.45], 0.008, 0.06);
  // grip: oval core in the wrap colour, rayskin diamonds showing on both faces, a pommel cap
  EK.lathe(bl, S.wrap, [[0.019, -0.012], [0.02, -g * 0.5], [0.019, -g + 0.022]], N, [0, 0, 0], 1.3);
  if (lod < 2 && !lo1) { const nd = lod ? (lo ? 2 : 3) : Math.max(4 - lo, Math.round(g / 0.045)); for (let i = 0; i < nd; i++) { const y = -0.03 - (i + 0.5) * ((g - 0.06) / nd); for (const sd of [-1, 1]) { const x = sd * 0.0205, hy = (g - 0.06) / nd * 0.42, hz = 0.013;
      const A = [x, y - hy, 0], B = [x, y, hz], C = [x, y + hy, 0], D = [x, y, -hz], O = [x + sd * 0.0025, y, 0];
      if (sd > 0) { bl.t(S.core, O, A, B); bl.t(S.core, O, B, C); bl.t(S.core, O, C, D); bl.t(S.core, O, D, A); } else { bl.t(S.core, O, B, A); bl.t(S.core, O, C, B); bl.t(S.core, O, D, C); bl.t(S.core, O, A, D); } } } }
  EK.lathe(bl, S.cap, [[0.021, -g + 0.024], [0.022, -g + 0.004], [0.0, -g - 0.006]], N, [0, 0, 0], 1.3);
  // saya: oval tube following the curve, a mouth band, an end cap, a cord knot near the mouth
  const NS = lod >= 2 ? 3 : lod ? (lo ? 4 : 5) : 8 + rare - lo, Ls = L + 0.04, sr = [];
  for (let i = 0; i <= NS; i++) { const s = i / NS, y = 0.02 + s * Ls, hw = (S.w0 + 0.012) * (1 - 0.25 * s), z = dz(Math.min(1, s * Ls / L)); sr.push(EK.ell(0.015 - 0.003 * s, hw, lod ? (lo1 ? 5 : 6) : 8 - (lo > 1 ? 2 : 0)).map(([x, zz]) => [x, y, zz + z])); }
  EK.loft(sh, S.saya, sr, true, true);
  if (lod < 2) { EK.lathe(sh, S.band, [[0.017, 0.02], [0.017, 0.055]], lod ? 6 : 8, [0, 0, 0], (S.w0 + 0.013) / 0.017);
    const ye = 0.02 + Ls; EK.lathe(sh, S.band, [[0.0135, ye - 0.04], [0.0135, ye + 0.004]], lod ? 6 : 8, [0, 0, dz(1)], (S.w0 + 0.01) / 0.0135 * 0.75); }
  if (!lod) { const cy = 0.12, cz = -(S.w0 + 0.012); const P = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * TAU; P.push([0.0, cy + Math.sin(a) * 0.022, cz - 0.012 + Math.cos(a) * 0.012]); } EK.sweep(sh, S.band, P, 0.008, 0.006);
    EK.sweep(sh, S.band, [[0, cy - 0.02, cz - 0.02], [0, cy - 0.09, cz - 0.03], [0, cy - 0.15, cz - 0.022]], 0.007, 0.005); }
  return { blade: bl, sheath: sh, L, g };
}
const SELL = { common: 450, uncommon: 1000, rare: 2000, epic: 4000, legendary: 6500 };
export function swordGameItem(ITEMS, id) {
  const base = ITEMS && (ITEMS.g3_katana || ITEMS.g3_short), s = SWORDS109[id]; if (!base || !s) return null;
  const o = { ...base, id, name: s.name, rarity: s.rarity, price: 0, sell: SELL[s.rarity] || 1000, icon: s.icon, desc: s.desc, bonus: { ...s.bonus }, ux109: 1 };
  if (s.crit) o.crit = s.crit; else delete o.crit; delete o.g3; return o;
}
export function eqmRegister(E) { if (!E || typeof E.ext !== "function") return 0; let n = 0; for (const id of SWORD_IDS) { const s = SWORDS109[id]; if (E.ext(id, (lod) => buildSword(id, lod), { rarity: s.rarity, ...s.reg }, WPAL109)) n++; } return n; }
export function syncSwords(p, eco) {
  if (!p || !eco || !eco.owned) return 0; p.inventory = p.inventory || {}; const ux = (p.ux109 = p.ux109 && typeof p.ux109 === "object" ? p.ux109 : {}); ux.sw = ux.sw && typeof ux.sw === "object" ? ux.sw : {}; let n = 0;
  for (const id of SWORD_IDS) if (eco.owned(id) && !ux.sw[id]) { if (!(p.inventory[id] > 0) && (p.equipment || {}).weapon !== id) p.inventory[id] = 1; ux.sw[id] = 1; n++; }
  return n;
}

/* ================================================================ the shop catalog entries (catalog.js + the server's ECO_CAT) */
const sword = (id, rot) => { const s = SWORDS109[id]; return { id, name: s.name, cat: "weapons", type: "sword", rarity: s.rarity, price: s.price, desc: s.desc + " Goes to your inventory as a weapon.", look: { sword: id }, rot, grant: { inv: id, n: 1 } }; };
const K = (id, name, rarity, price, desc, look, rot = "daily") => ({ id, name, cat: "weapons", type: "wskin", rarity, price, desc, look: { x9: 1, ...look }, rot });
const MK = (id, name, rarity, price, desc, look, rot = "daily") => ({ id, name, cat: "cosmetics", type: "mask", rarity, price, desc, look, rot });
const AC = (id, name, rarity, price, desc, look, rot = "daily") => ({ id, name, cat: "cosmetics", type: "acc", rarity, price, desc, look, rot });
const HR = (id, name, rarity, price, desc, style, rot = "daily") => ({ id, name, cat: "appearance", type: "hair", rarity, price, desc: desc + " Uses your hair colour.", look: { style }, rot });
const CKI = (id, name, rarity, price, c1, c2, desc, rot = "daily") => ({ id, name, cat: "cosmetics", type: "chakra", rarity, price, desc: desc + " Also colours your Chakra Unleash.", look: { c1, c2 }, rot });
export const ITEMS109 = [
  // swords
  sword("sw_reedwhisper", "daily"), sword("sw_ironbloom", "daily"), sword("sw_saltwind", "daily"), sword("sw_mistfang", "daily"),
  sword("sw_thunderspine", "daily"), sword("sw_frostvein", "daily"), sword("sw_dawnpetal", "daily"), sword("sw_abyssmark", "featured"),
  // kunai skins (held and thrown)
  K("ws_tidebite", "Tidebite Kunai", "common", 1600, "A broad leaf-blade kunai with a teal cord wrap and a brass ring. Your thrown kunai use it too.", { shape: "x9tide", c1: "#cfd6dc", c2: "#2a8a8a", wrap: "#1f6a6e", metal: "#c09a4a" }),
  K("ws_ashthorn", "Ashthorn Kunai", "uncommon", 3900, "A blackened kunai with thorn barbs down its spine and a red wrap. Your thrown kunai use it too.", { shape: "x9thorn", c1: "#3a3a40", c2: "#a8202a", wrap: "#8a1a22", metal: "#5a5a60" }),
  K("ws_glasswing", "Glasswing Kunai", "rare", 8800, "A slim needle kunai with two swept glass wings at the guard and faintly glowing blue edges. Your thrown kunai use it too.", { shape: "x9wing", c1: "#d8e6f0", c2: "#7ad8ff", glow: 1, wrap: "#20324a", metal: "#a8b4c4" }),
  K("ws_emberhook", "Emberhook", "rare", 10400, "A dark iron kunai with a hooked tip and a glowing ember edge. Your thrown kunai use it too.", { shape: "x9hook", c1: "#4a4440", c2: "#ff7a2a", glow: 1, wrap: "#3a1a10", metal: "#6a5a4a" }),
  K("ws_stormspire", "Stormspire", "epic", 22800, "A three-edged kunai with glowing lightning seams, a gold collar and a yellow tassel. Your thrown kunai use it too.", { shape: "x9spire", c1: "#c8ccd8", c2: "#ffe04a", glow: 1, wrap: "#1a1a24", metal: "#d8b04a", tassel: "#e8c23a" }),
  K("ws_voidfang", "Voidfang", "legendary", 43500, "A long black kunai with a violet glowing core, two reversed side fangs, a bone ring and a violet gem. Your thrown kunai use it too.", { shape: "x9void", c1: "#1a1820", c2: "#b05aff", glow: 1, wrap: "#2a1a3a", metal: "#e6dcc8" }, "featured"),
  // masks
  MK("mk_duskveil", "Duskveil Half-Mask", "rare", 7600, "A plum cloth half mask with a stitched centre seam, a silver nose clip and two breathing slits.", { shape: "half", x9: "duskveil", c1: "#4a2a48", c2: "#2a1a2a", c3: "#c8ccd4" }),
  MK("mk_lamellar", "Lamellar Faceguard", "epic", 17800, "A lower face guard of overlapping red lacquer plates laced in gold, on an iron jaw frame.", { shape: "ironjaw", x9: "lamellar", c1: "#3a3a40", c2: "#1a1a1e", c3: "#d8a83a", c4: "#9a1e24" }),
  MK("mk_ashoni", "Ashen Oni Mask", "epic", 24500, "A charcoal demon face with bone horns and fangs, gold-rimmed eyes, a crimson brow jewel and a snarling mouth line.", { shape: "oni", x9: "ashoni", c1: "#3a3634", c2: "#e0d4b8", c3: "#d8a83a", c4: "#b01a2a" }),
  MK("mk_emberfox", "Emberfox Visage", "rare", 12600, "A white fox-like face with a long muzzle, swept-back ears and ember markings that curl from the eyes.", { shape: "x109", x9: "emberfox", c1: "#f2eee6", c2: "#e8562a", c3: "#1a1618" }),
  MK("mk_mourner", "Porcelain Mourner", "legendary", 38500, "A smooth porcelain face mended with gold seams, with painted blue tear streaks and thin dark brows.", { shape: "x109", x9: "mourner", c1: "#f4f1ea", c2: "#e0b040", c3: "#3a6ad8", c4: "#b02a3a" }, "featured"),
  MK("mk_nightshroud", "Nightshroud Wrap", "uncommon", 4400, "An indigo cloth wrap over the whole head with an eye slit, a steel brow plate and cross straps.", { shape: "wrap", x9: "shroud", c1: "#22243a", c2: "#14141e", c3: "#9aa2b0" }),
  // accessories
  AC("ac_fangdrops", "Fang Drop Earrings", "common", 1700, "Small gold hoops, each with a white fang charm hanging from it.", { kind: "x9fang", c1: "#d8b04a", c2: "#efe8d8" }),
  AC("ac_pouchbelt", "Wayfarer Pouch Belt", "uncommon", 3600, "A double leather belt with a brass buckle, four pouches and a small scroll case at the back.", { kind: "x9belt", c1: "#4a3222", c2: "#c09a4a", c3: "#d8ccb0" }),
  AC("ac_emberscarf", "Emberwind Scarf", "uncommon", 4200, "A thick wrapped scarf with two long tails that stream behind you when you run.", { kind: "x9scarf", c1: "#b8402a", c2: "#f0d8a8" }),
  AC("ac_bindbracers", "Bindwrap Bracers", "rare", 7800, "Cloth-wrapped forearms with a riveted steel plate on each.", { kind: "x9bracer", c1: "#e8e0cc", c2: "#8a9098", c3: "#3a3a40" }),
  AC("ac_lotuspin", "Lotus Hairpin", "rare", 8400, "Two crossed lacquer pins with a lotus flower and a short string of hanging beads.", { kind: "x9pin", c1: "#2a1a1a", c2: "#f08aa8", c3: "#d8b04a" }),
  AC("ac_cranebow", "Crane Back Knot", "rare", 11200, "A big knotted cloth bow at the small of the back with two long tails.", { kind: "x9bow", c1: "#e8e6e0", c2: "#b02a30" }),
  AC("ac_ironpauldron", "Ironclad Shoulder Guard", "epic", 17500, "A heavy layered steel guard over the left shoulder with gold trim and rivets.", { kind: "x9pauldron", c1: "#4a4e58", c2: "#d8a83a", c3: "#2a2a30" }),
  AC("ac_gravechain", "Grave Link Chain", "epic", 19800, "A heavy steel chain worn across the chest and back, with a large ring on the chest.", { kind: "x9chain", c1: "#9aa0aa", c2: "#5a6068" }),
  // hair (shop; four more are free in the creator)
  HR("hr_x9messy", "Stormtossed Mess", "rare", 7800, "Wild, messy tufts going every way.", "x9messy"),
  HR("hr_x9flow", "Riverflow Locks", "epic", 18800, "Long flowing hair down the back with locks framing the face.", "x9flow"),
  HR("hr_x9veil", "Veil Fringe", "uncommon", 4400, "A long fringe swept across one side of the face, with the back cut to the nape.", "x9veil"),
  HR("hr_x9crown", "Crown Braid", "rare", 9600, "A braid wrapped all round the head like a crown.", "x9crown"),
  // chakra colours (the four two-colour flows burn one colour at the base and another at the tips)
  CKI("ck_x9ember", "Ember Chakra", "rare", 7600, "#ff5a1a", "#ffd04a", "Orange-red chakra with golden tips."),
  CKI("ck_x9jade", "Glade Chakra", "rare", 7800, "#2fd88a", "#c8ffe0", "Bright green chakra."),
  CKI("ck_x9rose", "Rose Chakra", "rare", 8000, "#ff5aa8", "#ffd0ea", "Pink chakra."),
  CKI("ck_x9verdant", "Verdant Chakra", "rare", 8400, "#7aff2a", "#f0ffb0", "Lime chakra with pale tips."),
  CKI("ck_x9storm", "Storm Chakra", "rare", 8800, "#4a6aff", "#e8f0ff", "Deep blue chakra with white crackling tips."),
  CKI("ck_x9inferno", "Inferno Twin Chakra", "epic", 18500, "#d01a2a", "#ffc840", "Two-colour flow: crimson at the base, gold at the tips."),
  CKI("ck_x9tide", "Tidefire Chakra", "epic", 19500, "#1a8aff", "#ff7a2a", "Two-colour flow: blue at the base, orange fire at the tips."),
  CKI("ck_x9aurora", "Aurora Flow Chakra", "epic", 21000, "#18e0c8", "#b05aff", "Two-colour flow: teal at the base, violet at the tips."),
  CKI("ck_x9eclipse", "Eclipse Chakra", "legendary", 39000, "#6a1aff", "#ffe9a0", "Two-colour flow: deep violet at the base, pale gold at the tips."),
  CKI("ck_x9bloodmoon", "Bloodmoon Chakra", "legendary", 44000, "#ff1a3a", "#8a2aff", "Two-colour flow: blood red at the base, violet at the tips.", "featured"),
];
export const CREATOR109 = {
  hair: [["x9spikes", "Thunder Spikes"], ["x9hightail", "High Tail"], ["x9twinbraid", "Twin Braids"], ["x9undercut", "Undercut Sweep"]],
  mask: [["x9scout", "Scout grille mask"], ["x9crane", "Crane mask"]],
};
const CR_MASKS = { x9scout: { shape: "half", x9: "scout", c1: 0x4a4e54, c2: 0x2a2c30, c3: 0x9aa0a8 }, x9crane: { shape: "x109", x9: "crane", c1: 0xf2f0ea, c2: 0xc02a30, c3: 0x1a1a1e, c4: 0xd8a83a } };
export const HAIR109 = new Set(["x9spikes", "x9hightail", "x9twinbraid", "x9undercut", "x9messy", "x9flow", "x9veil", "x9crown"]);
export const KUNAI109 = new Set(["x9tide", "x9thorn", "x9wing", "x9hook", "x9spire", "x9void"]);
const OLD_KUNAI = new Set(["classic", "leaf", "bone", "crescent", "serpent", "splitfang"]);
const MASK_X9 = new Set(["duskveil", "lamellar", "ashoni", "emberfox", "mourner", "shroud", "scout", "crane"]);
const ACC_X9 = new Set(["x9fang", "x9belt", "x9scarf", "x9bracer", "x9pin", "x9bow", "x9pauldron", "x9chain"]);

/* ================================================================ small helpers */
const C3 = (c) => hexN(c);
const G3 = (c) => "g:" + (hexN(c) & 0xffffff).toString(16).padStart(6, "0");
const rnd = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
// a painted stroke on a surface S(x, y) -> z
function strokeS(b, col, S, pts, w, lift = 0.003) {
  const Wd = (i) => (Array.isArray(w) ? w[i] : w), Lp = [], Rp = [];
  for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * Wd(i) / 2, ny = (dx / l) * Wd(i) / 2, p = pts[i];
    Lp.push([p[0] + nx, p[1] + ny]); Rp.push([p[0] - nx, p[1] - ny]); }
  const P = (q) => { const z = S(q[0], q[1]); return [q[0], q[1], (isFinite(z) ? z : 0) + lift]; };
  for (let i = 0; i < pts.length - 1; i++) b.q(col, P(Rp[i]), P(Rp[i + 1]), P(Lp[i + 1]), P(Lp[i]));
}
const crv = (n, f) => { const P = []; for (let i = 0; i <= n; i++) P.push(f(i / n)); return P; };
const tap = (n, a, c) => crv(n, (t) => a + (c - a) * t);
// a tapering spike (hair lock, horn): base point, direction, length, base radius
function spike(b, col, p, d, len, r, n = 4, bendV = null) {
  d = V.norm(d); const m = bendV ? V.add(V.add(p, V.mul(d, len * 0.55)), bendV) : V.add(p, V.mul(d, len * 0.55)), e = bendV ? V.add(V.add(p, V.mul(d, len)), V.mul(bendV, 2.2)) : V.add(p, V.mul(d, len));
  tube(b, col, [p, m, e], [r, r * 0.62, 0.002], n, false, true);
}
function capHair(b, col, o = {}) {   // the skull cap the base hair styles use (head frame, front = +z)
  const nu = o.nu || 18, nv = o.nv || 7, r = o.r || 0.27, c = o.c || [0, 0.09, -0.01], bump = o.bump || ((a, t) => 0);
  const thMax = (a) => { const f = Math.cos(a); return PI * (0.56 - 0.18 * Math.max(0, f) + 0.14 * Math.max(0, -f)) + (o.low || 0); };
  const rings = []; for (let i = 0; i <= nv; i++) { const R = []; for (let j = 0; j < nu; j++) { const a = (j / nu) * TAU, t = thMax(a) * (i / nv), k = 1 + bump(a, i / nv);
    R.push([c[0] + Math.sin(t) * Math.sin(a) * r * k, c[1] + Math.cos(t) * r * 1.02 * k, c[2] + Math.sin(t) * Math.cos(a) * r * k]); } rings.push(R); }
  loft(b, col, rings, false, false);
}
const onCap = (th, a, r = 0.27, c = [0, 0.09, -0.01]) => [c[0] + Math.sin(th) * Math.sin(a) * r, c[1] + Math.cos(th) * r * 1.02, c[2] + Math.sin(th) * Math.cos(a) * r];
const capN = (th, a) => V.norm([Math.sin(th) * Math.sin(a), Math.cos(th), Math.sin(th) * Math.cos(a)]);

/* ================================================================ kunai (held in the kunai holder: blade down -y, ring up) */
export function buildKunai109(L = {}) {
  const lo = lowK(), shp = L.shape || "classic"; if (!(KUNAI109.has(shp) || OLD_KUNAI.has(shp))) return null;
  const c1 = C3(L.c1 != null ? L.c1 : 0xc9ccd4), c2 = C3(L.c2 != null ? L.c2 : 0x2a2a30), glow = !!L.glow, gl = glow ? G3(c2) : null;
  const wrap = C3(L.wrap != null ? L.wrap : (L.c2 != null && !glow ? L.c2 : 0x2c2a32)), metal = C3(L.metal != null ? L.metal : 0x8c9098);
  const key = "k109|" + shp + "|" + [c1, c2, wrap, metal, glow ? 1 : 0, L.tassel || 0].join(".") + lo;
  const g = piece(key, (b) => {
    const N = lo ? 6 : 11, len = { serpent: 0.3, crescent: 0.27, x9void: 0.31, x9wing: 0.27, x9hook: 0.27, x9spire: 0.27, x9tide: 0.25 }[shp] || 0.25, th = shp === "x9spire" ? 0.016 : 0.009;
    const W0 = { classic: (s) => 0.035 * Math.sin(Math.min(1, s * 1.6) * PI * 0.5) * (1 - Math.pow(Math.max(0, s - 0.35) / 0.65, 1.4)),
      leaf: (s) => 0.042 * Math.sin(Math.min(1, s * 1.15) * PI) * (1 - s * 0.25) + 0.004, crescent: (s) => 0.03 * (1 - s * 0.85), serpent: (s) => 0.024 * (1 - s * 0.9), splitfang: (s) => 0.04 * (1 - s * 0.6) * (1 - Math.pow(s, 4)),
      bone: (s) => 0.032 * (1 - s * 0.8), x9tide: (s) => 0.046 * Math.sin(Math.min(1, s * 1.3 + 0.12) * PI * 0.92) * (1 - s * 0.2) + 0.002, x9thorn: (s) => 0.03 * (1 - s * 0.82),
      x9wing: (s) => 0.017 * (1 - s * 0.9), x9hook: (s) => 0.032 * (1 - s * 0.7) * (1 - Math.pow(s, 5)), x9spire: (s) => 0.028 * (1 - s * 0.92), x9void: (s) => 0.03 * (1 - s * 0.88) }[shp];
    const bend = (s) => shp === "crescent" ? Math.sin(s * PI * 0.9) * 0.05 : shp === "serpent" ? Math.sin(s * PI * 3) * 0.018 : shp === "x9hook" ? 0.07 * Math.pow(Math.max(0, s - 0.62) / 0.38, 2.2) : 0;
    const steel = (j) => (j === 1 || j === 2 || j === 5 || j === 6 ? (j % 2 ? c1 : shade(c1, 0.84)) : glow ? gl : shade(c1, 1.18));
    // blade: an 8-point section (edge bevels catch the light / glow), one per shape outline
    const rings = []; const tri = shp === "x9spire";
    for (let i = 0; i <= N; i++) { const s = i / N, w = Math.max(0.0012, W0(s)), ox = bend(s), y = -0.035 - s * len, t = th * (1 - s * 0.7);
      if (s >= 1) { const tp = [ox, y - 0.006, 0]; rings.push(tri ? [tp, tp, tp, tp, tp, tp] : [tp, tp, tp, tp, tp, tp, tp, tp]); continue; }
      if (tri) { const R = []; for (let k = 0; k < 3; k++) { const a = k * TAU / 3, a2 = a + PI / 3; R.push([ox + Math.sin(a) * w, y, Math.cos(a) * w]); R.push([ox + Math.sin(a2) * w * 0.32, y, Math.cos(a2) * w * 0.32]); } rings.push(R); }
      else rings.push([[ox - w, y, 0], [ox - w * 0.74, y, t * 0.4], [ox, y, t], [ox + w * 0.74, y, t * 0.4], [ox + w, y, 0], [ox + w * 0.74, y, -t * 0.4], [ox, y, -t], [ox - w * 0.74, y, -t * 0.4]]); }
    loft(b, tri ? (i, j) => (j % 2 ? (glow ? gl : shade(c1, 0.6)) : (j % 4 ? c1 : shade(c1, 0.86))) : (i, j) => steel(j), rings, true, false);
    // a fuller groove down both faces
    if (!lo && !tri && shp !== "x9wing") for (const sd of [-1, 1]) { const P = []; for (let i = 0; i <= 5; i++) { const s = 0.08 + i * 0.1; P.push([bend(s), -0.035 - s * len, sd * (th * (1 - s * 0.7) + 0.0004)]); }
      for (let i = 0; i < P.length - 1; i++) { const a = P[i], c = P[i + 1], w = 0.0035; sd > 0 ? b.q(shp === "x9void" ? gl : shade(c1, 0.55), [a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], [c[0] + w, c[1], c[2]], [c[0] - w, c[1], c[2]]) : b.q(shp === "x9void" ? gl : shade(c1, 0.55), [a[0] - w, a[1], a[2]], [c[0] - w, c[1], c[2]], [c[0] + w, c[1], c[2]], [a[0] + w, a[1], a[2]]); } }
    // shape extras
    if (shp === "splitfang") for (const s of [-1, 1]) tube(b, c1, [[s * 0.03, -0.05, 0], [s * 0.058, -0.1, 0], [s * 0.05, -0.16, 0]], [0.009, 0.006, 0.001], 4, true, false, 0.4);
    if (shp === "bone") for (let i = 0; i < 4; i++) ell(b, shade(c1, 0.78), [0.022 - i * 0.002, -0.07 - i * 0.045, 0], [0.009, 0.011, 0.007], 5, 3);
    if (shp === "x9thorn") for (let i = 0; i < (lo ? 3 : 5); i++) for (const sd of [-1, 1]) { const s = 0.15 + i * 0.14, w = W0(s), y = -0.035 - s * len; spike(b, shade(c1, 0.8), [sd * w * 0.9, y, 0], [sd * 0.8, 0.75, 0], 0.03, 0.006, 3); }
    if (shp === "x9wing") for (const sd of [-1, 1]) { prism(b, glow ? gl : c2, [[0.012, -0.03], [0.07, -0.005], [0.09, 0.03], [0.03, -0.012]], (x, y, z) => [sd * x, y - 0.025, z], -0.003, 0.003); prism(b, metal, [[0.012, -0.034], [0.03, -0.016], [0.012, -0.012]], (x, y, z) => [sd * x, y - 0.025, z], -0.005, 0.005); }
    if (shp === "x9hook") { tube(b, c1, [[0.012, -0.035 - len * 0.55, 0], [-0.03, -0.035 - len * 0.62, 0], [-0.04, -0.035 - len * 0.52, 0]], [0.009, 0.006, 0.001], 4, true, false, 0.4); }
    if (shp === "x9void") for (const sd of [-1, 1]) tube(b, c1, [[sd * 0.025, -0.11, 0], [sd * 0.05, -0.075, 0], [sd * 0.055, -0.035, 0]], [0.008, 0.005, 0.001], 4, true, false, 0.4);
    if (shp === "x9tide" && !lo) for (const sd of [-1, 1]) strokeS(b, shade(c2, 1.1), () => sd * (th * 0.7 + 0.001), crv(6, (t) => [Math.sin(t * PI * 2) * 0.012, -0.06 - t * 0.12]), 0.004, 0);
    // guard collar (a flared lathe), wrapped grip (crossed wraps), ring pommel
    const collar = shp === "x9spire" || shp === "x9void" ? metal : shade(metal, 0.95);
    lathe(b, collar, [[0.004, -0.04], [0.024, -0.036], [0.026, -0.026], [0.02, -0.018], [0.016, -0.012]], N, [0, 0, 0], 1, shp === "x9spire" ? 1 : 0.6, false, false);
    const nW = lo ? 4 : 7, gw = (i) => 0.0155 + 0.0018 * Math.sin((i / nW) * PI);
    const gr = []; for (let i = 0; i <= nW; i++) gr.push(ring(0, -0.012 + i * (0.122 / nW), 0, gw(i), gw(i), 8, i * PI / 8));
    loft(b, (i, j) => ((i + j) % 2 ? wrap : shade(wrap, 0.66)), gr, false, false);
    lathe(b, metal, [[0.017, 0.108], [0.018, 0.118], [0.008, 0.124]], N, [0, 0, 0], 1, 1, false, false);
    const nR = lo ? 9 : 14, RP = []; for (let i = 0; i <= nR; i++) { const a = (i / nR) * TAU; RP.push([Math.sin(a) * 0.026, 0.124 + 0.027 + Math.cos(a) * 0.027 * -1, 0]); }
    tube(b, shp === "bone" || shp === "x9void" ? C3(shp === "x9void" ? metal : 0xe6dcc8) : (glow && shp !== "classic" && shp !== "x9wing" ? gl : metal), RP, 0.0066, lo ? 4 : 6, false, false);
    if (shp === "x9void") ell(b, gl, [0, 0.151, 0], [0.011, 0.011, 0.006], 6, 4);
    const tas = L.tassel != null ? C3(L.tassel) : null; if (tas) { tube(b, tas, [[0, 0.176, 0], [0.012, 0.13, 0.03], [0.02, 0.06, 0.04]], [0.006, 0.006, 0.0025], 4); ell(b, shade(tas, 0.8), [0, 0.176, 0], [0.01, 0.01, 0.01], 5, 3); }
  });
  if (g) g.userData.ux109k = { ...L };
  return g;
}

/* ---------------------------------------------------------------- thrown kunai: the player's skin flies instead of the star */
export function projMesh(from, team, dir) {
  try { if (team !== "player" || !from || !from.model || !from.model.parts) return null; const k = from.model.parts.kunai; if (!k) return null;
    let src = null; for (const c of k.children) if (c.name === "uxKunai" && c.visible !== false && ((c.userData.ux109k && Object.keys(c.userData.ux109k).length) || /^x99kunai/.test(String(c.userData.ux75 || "")))) src = c;   // any shop skin (up99 ones too)
    if (!src) return null; const ctx = ctxOf(), T = ctx && ctx.T3; if (!T) return null;
    const outer = new T.Group(), roll = new T.Group(), body = src.clone(); body.scale.setScalar(1.7); body.rotation.x = -PI / 2; body.position.z = 0.15;
    roll.add(body); outer.add(roll); outer.userData.jfx = 1; outer.userData.ux109 = 1; outer.rotation.y = Math.atan2(dir.x, dir.z);
    outer.onBeforeRender = () => {}; body.traverse((o) => { if (o.isMesh) { o.onBeforeRender = () => { roll.rotation.z += 0.35; }; } });
    return { mesh: outer, spin: 0 };
  } catch (e) { return null; }
}

/* ================================================================ hair (head frame like the base styles: cap centre [0,.09,-.01], front +z) */
export const HAIR_DEF = {
  x9spikes: { name: "Thunder Spikes", creator: 1 }, x9hightail: { name: "High Tail", creator: 1 }, x9twinbraid: { name: "Twin Braids", creator: 1 }, x9undercut: { name: "Undercut Sweep", creator: 1 },
  x9messy: { name: "Stormtossed Mess" }, x9flow: { name: "Riverflow Locks" }, x9veil: { name: "Veil Fringe" }, x9crown: { name: "Crown Braid" },
};
// blocky heads are rounded boxes: push the (sphere-built) hair out radially onto a rounded box round the same centre
function boxify(b, c = [0, 0.09, -0.01]) {
  for (const L of b.m.values()) for (let i = 0; i < L.length; i += 3) { const x = L[i] - c[0], y = L[i + 1] - c[1], z = L[i + 2] - c[2], r = Math.hypot(x, y, z); if (r < 1e-6) continue;
    const ux = x / r, uy = y / r, uz = z / r, n6 = Math.pow(ux ** 6 + uy ** 6 + uz ** 6, 1 / 6), k = (1 / n6) * (1 + 0.04 * (1 - smooth(0.4, 0.8, uy)));
    L[i] = c[0] + x * k; L[i + 1] = c[1] + y * k; L[i + 2] = c[2] + z * k; } }
export function buildHair109(style, mat, d) {
  if (!HAIR109.has(style)) return null; d = d || {}; const lo = lowK(), key = "h109|" + style + "|" + (d.blocky ? "b" : "c") + (d.fem ? "f" : "m") + lo;
  const C = 0xffffff, D = 0xd2d2d2, E = 0xb8b8b8, H = { main: null, tail: null }, n4 = lo ? 3 : 4;
  H.main = piece(key, (b) => {
    if (style === "x9spikes") { capHair(b, (i, j) => (j % 2 ? C : D), { r: 0.276, bump: (a, t) => 0.03 * Math.max(0, Math.sin(a * 8)) * t, nu: lo ? 12 : 18 });
      const R = rnd(7), n = lo ? 10 : 16;
      for (let i = 0; i < n; i++) { const a = PI * 0.18 + (i / (n - 1)) * PI * 1.64, th = 0.35 + (i % 3) * 0.32, p = onCap(th * 0.95, a, 0.255), nn = capN(th, a);
        spike(b, i % 2 ? C : D, p, V.add(nn, [0, 0.55, -0.45]), 0.2 + R() * 0.12, 0.062, n4); }
      for (let i = 0; i < 3; i++) spike(b, C, onCap(0.25 + i * 0.12, PI + (i - 1) * 0.5, 0.25), [(i - 1) * 0.3, 1, -0.5], 0.24, 0.07, n4);
      for (let i = 0; i < (lo ? 3 : 5); i++) { const x = -0.13 + i * 0.065; spike(b, i % 2 ? D : C, [x, 0.3, 0.16], [x * 1.4, -0.55, 0.65], 0.17, 0.045, n4); } }
    else if (style === "x9hightail") { capHair(b, (i, j) => (j % 2 ? C : D), { r: 0.27, bump: (a, t) => 0.012 * Math.sin(a * 12) * t, nu: lo ? 12 : 18 });
      for (let i = 0; i < (lo ? 4 : 7); i++) { const x = -0.15 + i * 0.05; tube(b, i % 2 ? C : D, [[x, 0.3, 0.17], [x * 1.02, 0.37, 0.0], [x * 0.6, 0.31, -0.18]], [0.022, 0.028, 0.012], n4, false, true); }
      for (const s of [-1, 1]) tube(b, D, [[s * 0.21, 0.24, 0.13], [s * 0.255, 0.1, 0.16], [s * 0.25, -0.06, 0.15]], [0.03, 0.026, 0.004], n4, false, true); }
    else if (style === "x9twinbraid") { capHair(b, (i, j) => (j === 0 || j === (lo ? 12 : 18) - 1 ? E : (j % 2 ? C : D)), { r: 0.272, nu: lo ? 12 : 18 });
      for (const s of [-1, 1]) { const P0 = [s * 0.22, 0.04, -0.07]; const n = lo ? 6 : 9;
        tube(b, D, [[s * 0.15, 0.27, 0.03], [s * 0.23, 0.17, -0.02], P0], [0.04, 0.045, 0.045], n4, false, false);
        for (let i = 0; i < n; i++) { const t = i / n, y = 0.02 - t * 0.5, sc = 1 - t * 0.35, o = (i % 2 ? 1 : -1) * 0.014;
          ell(b, i % 2 ? C : D, [s * (0.22 - t * 0.03) + o * 0.6, y, -0.07 + t * 0.06 + o * 0.4], [0.042 * sc, 0.042, 0.04 * sc], lo ? 5 : 6, 3); }
        lathe(b, E, [[0.026, -0.49], [0.026, -0.46]], 6, [s * 0.19, 0, -0.01]); spike(b, C, [s * 0.19, -0.49, -0.01], [0, -1, 0.1], 0.07, 0.024, n4); } }
    else if (style === "x9undercut") { capHair(b, (i, j) => (i < 3 ? D : E), { r: 0.268, low: -0.06, nu: lo ? 12 : 18 });
      const n = lo ? 5 : 8; for (let k = 0; k < n; k++) { const z = 0.17 - k * (0.36 / (n - 1)), h = 1 - Math.abs(k - 2) * 0.08;
        tube(b, k % 2 ? C : D, [[0.17, 0.3, z], [0.04, 0.4 * h + 0.02, z + 0.01], [-0.16, 0.37, z - 0.01], [-0.27, 0.22, z - 0.04]], [0.04, 0.062, 0.05, 0.006], lo ? 4 : 5, false, true); }
      for (let i = 0; i < 3; i++) spike(b, C, [0.05 - i * 0.07, 0.36, 0.18], [-0.6, -0.3, 0.7], 0.14, 0.04, n4); }
    else if (style === "x9messy") { capHair(b, (i, j) => (j % 2 ? C : D), { r: 0.276, bump: (a, t) => 0.04 * Math.abs(Math.sin(a * 5 + t * 3)) * t, nu: lo ? 12 : 18 });
      const R = rnd(31), n = lo ? 14 : 26;
      for (let i = 0; i < n; i++) { const a = R() * TAU, th = 0.15 + R() * 1.25; if (Math.cos(a) > 0.55 && th > 0.95) continue; const p = onCap(th, a, 0.255), nn = capN(th, a);
        spike(b, i % 3 ? C : D, p, V.add(nn, [(R() - 0.5) * 1.2, (R() - 0.3) * 0.8, (R() - 0.5) * 1.2]), 0.1 + R() * 0.09, 0.05, n4); }
      for (let i = 0; i < (lo ? 3 : 5); i++) { const x = -0.12 + i * 0.06; spike(b, i % 2 ? C : D, [x, 0.3, 0.17], [x * 2 + (i % 2 ? 0.3 : -0.3), -0.6, 0.6], 0.15, 0.04, n4); } }
    else if (style === "x9flow") { capHair(b, (i, j) => (j % 2 ? C : D), { r: 0.276, bump: (a, t) => 0.012 * Math.sin(a * 10) * t, nu: lo ? 12 : 18 });
      for (const s of [-1, 1]) { tube(b, C, [[s * 0.14, 0.3, 0.17], [s * 0.24, 0.16, 0.19], [s * 0.26, -0.06, 0.15], [s * 0.24, -0.26, 0.1]], [0.035, 0.045, 0.04, 0.006], lo ? 4 : 5, false, true);
        tube(b, D, [[s * 0.23, 0.22, 0.06], [s * 0.29, 0.05, 0.05], [s * 0.28, -0.16, 0.02]], [0.04, 0.045, 0.006], n4, false, true); }
      for (let i = 0; i < (lo ? 3 : 5); i++) { const x = -0.09 + i * 0.045; tube(b, i % 2 ? D : C, [[x, 0.33, 0.12], [x * 1.3, 0.28, 0.22], [x * 1.6, 0.17, 0.25]], [0.03, 0.026, 0.004], n4, false, true); } }
    else if (style === "x9veil") { capHair(b, (i, j) => (j % 2 ? C : D), { r: 0.274, bump: (a, t) => 0.014 * Math.sin(a * 11) * t, nu: lo ? 12 : 18 });
      const n = lo ? 5 : 8; for (let i = 0; i < n; i++) { const t = i / (n - 1), x0 = 0.12 - t * 0.05, z0 = 0.16 - t * 0.02;   // the long fringe, parted on the right and swept across to the left cheek
        tube(b, i % 2 ? C : D, [[x0, 0.35 - t * 0.02, z0 - 0.04], [x0 - 0.12, 0.33 - t * 0.03, z0 + 0.07], [x0 - 0.24, 0.22 - t * 0.04, z0 + 0.1], [x0 - 0.3, 0.06 - t * 0.05, z0 + 0.06]], [0.03, 0.04, 0.032, 0.004], lo ? 4 : 5, false, true); }
      for (let i = 0; i < (lo ? 6 : 10); i++) { const a = PI * 0.3 + (i / ((lo ? 6 : 10) - 1)) * PI * 1.4, x = Math.sin(a) * 0.27, z = Math.cos(a) * 0.27 - 0.01;   // the back, to the nape
        tube(b, i % 2 ? C : D, [[x, 0.08, z], [x * 1.1, -0.06, z * 1.1], [x * 1.02, -0.18 - (i % 3) * 0.02, z * 1.05]], [0.05, 0.04, 0.004], n4, false, true); }
      for (const s of [-1]) tube(b, D, [[s * -0.2, 0.25, 0.12], [s * -0.255, 0.1, 0.12], [s * -0.25, -0.04, 0.1]], [0.03, 0.026, 0.004], n4, false, true); }
    else if (style === "x9crown") { capHair(b, (i, j) => (j % 2 ? C : D), { r: 0.272, bump: (a, t) => 0.012 * Math.sin(a * 16) * t, nu: lo ? 12 : 18 });
      const n = lo ? 12 : 20; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, y = 0.2 + 0.05 * (1 - Math.cos(a)) * 0.5 + (i % 2 ? 0.012 : -0.012), r = 0.272 + 0.012;
        ell(b, i % 2 ? C : D, [Math.sin(a) * r, y + 0.02 * Math.cos(a) * -1, Math.cos(a) * r - 0.01], [0.048, 0.04, 0.048], lo ? 5 : 6, 3); }
      ell(b, E, [0.06, 0.29, -0.27], [0.03, 0.03, 0.03], 5, 3); }
    if (d.blocky) boxify(b);
  }, { mat });
  if (style === "x9hightail") H.tail = piece(key + "|t", (b) => {   // tail on the pivot (0,.12,-.05): root at the crown
    tube(b, C, [[0, 0.13, -0.17], [0, 0.2, -0.27], [0, 0.1, -0.35], [0, -0.12, -0.36], [0, -0.36, -0.3], [0, -0.5, -0.24]], [0.05, 0.075, 0.07, 0.055, 0.03, 0.004], lo ? 5 : 7, true, true);
    for (const s of [-1, 1]) tube(b, D, [[s * 0.02, 0.17, -0.25], [s * 0.05, 0.05, -0.33], [s * 0.06, -0.2, -0.32], [s * 0.05, -0.38, -0.26]], [0.04, 0.045, 0.03, 0.003], n4, false, true);
    lathe(b, E, [[0.06, -0.03], [0.062, 0.0], [0.058, 0.025]], 8, [0, 0.16, -0.21]);
  }, { mat });
  if (style === "x9flow") H.tail = piece(key + "|t", (b) => {   // the long fall down the back
    sheet(b, (u, v) => (Math.floor(u * 9) % 2 ? C : D), lo ? 7 : 12, lo ? 4 : 7, (u, v) => { const a = PI * 0.62 + u * PI * 0.76, r = 0.27 + v * 0.03 + 0.012 * Math.sin(u * 30) * v; return [Math.sin(a) * r * (1 - v * 0.15), 0.06 - v * 0.72 - 0.06 * Math.sin(u * PI * 9) * v * v, Math.cos(a) * r * (1 - v * 0.2) - 0.06 - v * 0.03]; }, D);
  }, { mat });
  return H;
}

/* ================================================================ masks: extra sculpt / colour / features on the up83 fitted masks */
const MASKF = {
  hole(L) { const k = L && L.x9; return k === "mourner" ? [0.05, 0.018] : k === "emberfox" ? [0.05, 0.02] : k === "crane" ? [0.044, 0.026] : null; },
  sculpt(L, x, y, c) { const k = L && L.x9, u = (x - c.xc) / c.hw, ey = c.eyeY; let s = 0;
    if (k === "emberfox") s += 0.085 * Math.exp(-(((x - c.xc) / 0.052) ** 2)) * smooth(ey + 0.02, ey - 0.09, y) * (1 - 0.75 * smooth(ey - 0.17, c.y0, y)) + 0.01 * Math.exp(-(((y - (ey + 0.05)) / 0.025) ** 2));
    else if (k === "mourner") s += 0.022 * Math.exp(-(((x - c.xc) / 0.03) ** 2)) * smooth(ey + 0.03, ey - 0.05, y) * (1 - smooth(ey - 0.1, ey - 0.13, y)) + 0.009 * Math.exp(-(((y - (ey + 0.045)) / 0.02) ** 2)) * (1 - u * u) + 0.006 * Math.exp(-((((Math.abs(x - c.xc) - c.eyeX) / 0.05) ** 2) + (((y - (ey - 0.08)) / 0.04) ** 2)));
    else if (k === "crane") s += 0.016 * Math.exp(-(((y - (ey + 0.05)) / 0.03) ** 2)) * (1 - u * u);
    else if (k === "ashoni") s += 0.018 * Math.exp(-((((Math.abs(x - c.xc) - c.eyeX - 0.05) / 0.05) ** 2) + (((y - (ey - 0.07)) / 0.035) ** 2))) + 0.02 * Math.exp(-(((x - c.xc) / 0.04) ** 2)) * smooth(ey, ey - 0.06, y) * (1 - smooth(ey - 0.1, ey - 0.12, y));
    else if (c.shp === "full" && !k) s += 0.012 * Math.exp(-(((y - (ey + 0.05)) / 0.022) ** 2)) * (Math.abs(u) < 0.85 ? 1 : 0) + 0.02 * Math.exp(-(((x - c.xc) / 0.032) ** 2)) * smooth(ey + 0.03, ey - 0.06, y) * (1 - smooth(ey - 0.09, ey - 0.12, y));
    return s; },
  base(L, x, y, c) { const k = L && L.x9; if (!k) return null; const c1 = C3(L.c1), c2 = C3(L.c2);
    if (k === "emberfox") { const dx = Math.abs(x - c.xc); if (y > c.eyeY + 0.02 && dx < 0.02) return c2; return c1; }
    if (k === "crane") { if (y > c.y1 - 0.06 && Math.abs(x - c.xc) < 0.06) return c2; return c1; }
    if (k === "mourner") return c1;
    return null; },
  // the full shell's own features (head frame)
  full(b, L, c) { const k = L && L.x9, S = c.Sf, ey = c.eyeY, ex = c.eyeX, xc = c.xc, hw = c.hw, y0 = c.y0, y1 = c.y1, c1 = C3(L.c1 != null ? L.c1 : 0xeeeeee), c2 = C3(L.c2 != null ? L.c2 : 0x222228), c3 = C3(L.c3 != null ? L.c3 : 0x1a1a20), c4 = C3(L.c4 != null ? L.c4 : 0xb02a3a), hr = c.holeR;
    if (c.shp === "full" && !k) { // the old plain mask: a brow line over each eye, a seam down the nose, two cheek marks
      for (const s of [-1, 1]) { strokeS(b, c2, S, crv(6, (t) => [xc + s * (ex - hr[0] + t * hr[0] * 2), ey + hr[1] + 0.018 + 0.012 * Math.sin(t * PI)]), tap(6, 0.006, 0.01));
        strokeS(b, c2, S, crv(4, (t) => [xc + s * (ex + 0.01 - 0.02 * t), ey - hr[1] - 0.03 - 0.05 * t]), tap(4, 0.01, 0.003)); }
      return; }
    if (k === "emberfox") {
      for (const s of [-1, 1]) { strokeS(b, c2, S, crv(10, (t) => [xc + s * (ex - 0.05 + 0.17 * t), ey + 0.02 + 0.03 * Math.sin(t * PI) + 0.05 * t * t]), tap(10, 0.014, 0.003));
        strokeS(b, c2, S, crv(10, (t) => [xc + s * (ex + 0.02 + 0.06 * Math.sin(t * PI * 1.3)), ey - 0.03 - 0.1 * t]), tap(10, 0.011, 0.002));
        strokeS(b, c2, S, crv(6, (t) => [xc + s * (0.05 + 0.11 * t), ey - 0.11 - 0.01 * t]), tap(6, 0.008, 0.002));
        // ears: swept back and up from the top corners, with a dark inner
        const ex2 = xc + s * (hw - 0.05), eyy = y1 - 0.015, ez = S(ex2, y1 - 0.03) - 0.02;
        prism(b, c1, [[-0.05, 0], [0.045, 0], [s * 0.05, 0.15]], (x, y, z) => [ex2 + x, eyy + y, ez + z - y * 0.45], -0.012, 0.012);
        prism(b, c2, [[-0.026, 0.02], [0.022, 0.02], [s * 0.04, 0.11]], (x, y, z) => [ex2 + x, eyy + y, ez + z - y * 0.45], 0.013, 0.016); }
      ell(b, c3, [xc, ey - 0.088, S(xc, ey - 0.088) + 0.004], [0.022, 0.014, 0.014], 6, 4);
      strokeS(b, c3, S, crv(6, (t) => [xc + (t - 0.5) * 0.07, ey - 0.15 - 0.012 * Math.sin(t * PI)]), 0.006); return; }
    if (k === "mourner") {
      const seam = (pts) => strokeS(b, c2, S, pts, 0.006, 0.0035);
      seam([[xc - hw * 0.8, y1 - 0.05], [xc - 0.11, y1 - 0.08], [xc - 0.08, ey + 0.06], [xc - 0.12, ey + 0.035]]);
      seam([[xc + hw * 0.85, ey - 0.02], [xc + 0.15, ey - 0.06], [xc + 0.09, ey - 0.09], [xc + 0.1, ey - 0.14], [xc + 0.05, y0 + 0.03]]);
      seam([[xc - 0.03, y1 - 0.01], [xc - 0.01, y1 - 0.06], [xc - 0.04, y1 - 0.1]]);
      for (const s of [-1, 1]) { strokeS(b, c3, S, crv(8, (t) => [xc + s * (ex - 0.005 + 0.008 * Math.sin(t * 9)), ey - hr[1] - 0.006 - t * 0.12]), tap(8, 0.01, 0.003));
        strokeS(b, 0x1a1418, S, crv(6, (t) => [xc + s * (ex - 0.045 + 0.09 * t), ey + hr[1] + 0.025 + 0.012 * Math.sin(t * PI) - (s * (t - 0.5)) * 0.0]), tap(6, 0.004, 0.006)); }
      strokeS(b, c4, S, crv(6, (t) => [xc + (t - 0.5) * 0.05, ey - 0.165 + 0.006 * Math.sin(t * PI)]), 0.008);
      return; }
    if (k === "crane") { const by = ey - 0.02, bz = S(xc, by);
      prism(b, c4, [[-0.03, 0.018], [0.03, 0.018], [0.018, -0.03], [-0.018, -0.03]], (x, y, z) => [xc + x * (1 - z * 3.3), by + y - z * 0.55, bz + z], 0, 0.26);
      strokeS(b, shade(c4, 0.6), (x, y) => S(x, y) + 0.001, crv(4, (t) => [xc, by + 0.016 - t * 0.04]), 0.004);
      for (const s of [-1, 1]) strokeS(b, c3, S, crv(8, (t) => [xc + s * (ex - 0.06 + 0.17 * t), ey + 0.012 - 0.03 * t * t]), tap(8, 0.012, 0.003));
      return; }
    if (k === "ashoni") {
      for (const s of [-1, 1]) { strokeS(b, c3, S, crv(14, (t) => [xc + s * ex + Math.cos(t * TAU) * (hr[0] + 0.01), ey + Math.sin(t * TAU) * (hr[1] + 0.01)]), 0.008);
        strokeS(b, 0x1a0808, S, crv(5, (t) => [xc + s * (ex + 0.05 + 0.04 * t), ey - 0.06 - 0.05 * t]), tap(5, 0.01, 0.003)); }
      ell(b, c4, [xc, ey + 0.075, S(xc, ey + 0.075) + 0.006], [0.017, 0.022, 0.012], 6, 4); ell(b, c3, [xc, ey + 0.075, S(xc, ey + 0.075) + 0.001], [0.026, 0.03, 0.008], 6, 3);
      strokeS(b, 0x120606, S, crv(8, (t) => [xc + (t - 0.5) * 0.2, ey - 0.12 - 0.02 * Math.cos((t - 0.5) * PI) + 0.012]), tap(8, 0.008, 0.008));
      return; }
  },
  lowerCol(L, y, a, i, nR, c) { const k = L && L.x9; if (!k) return null; const c1 = C3(L.c1), c2 = C3(L.c2), c3 = C3(L.c3 != null ? L.c3 : 0x9aa0a8), f = Math.abs(wrapA(a - PI)), back = Math.abs(wrapA(a)) < 0.07;
    if (k === "duskveil") { if (f < 0.03) return c2; if (Math.abs(y - (c.eyeY - 0.12)) < 0.006 && f > 0.25 && f < 0.45) return 0x0c0a0e; return back ? shade(c1, 0.7) : (i % 2 ? c1 : shade(c1, 0.88)); }
    if (k === "lamellar") { const c4 = C3(L.c4), row = (y - c.yb) / 0.032; if (i >= nR - 2) return c1; if (frac(row) < 0.2) return c2; if (Math.round(a / 0.26) % 3 === 0 && frac(row) > 0.6) return c3; return back ? shade(c4, 0.7) : shade(c4, 1 - frac(row) * 0.25); }
    if (k === "shroud") { const d1 = frac((a * 0.12 + y * 2.4) / 0.08), d2 = frac((-a * 0.12 + y * 2.4) / 0.08); if (d1 < 0.12 || d2 < 0.12) return c2; return back ? shade(c1, 0.75) : (i % 2 ? c1 : shade(c1, 0.9)); }
    if (k === "scout") { if (i >= nR - 2) return c3; if (f < 0.55 && y < c.eyeY - 0.08 && y > c.yb + 0.03 && (Math.floor(a / 0.07) % 2)) return c2; return back ? shade(c1, 0.7) : c1; }
    return null; },
  lower(b, L, c) { const k = L && L.x9; if (!k) return; const c2 = C3(L.c2), c3 = C3(L.c3 != null ? L.c3 : 0x9aa0a8), P3 = c.P3, outer = c.outer, off = c.off;
    if (k === "duskveil") { const y = c.ytF - 0.02, p = P3(PI, outer(PI, y) + off + 0.02, y); box(b, c3, p, [0.03, 0.012, 0.012]); }
    if (k === "lamellar") for (const s of [-1, 1]) for (let q = 0; q < 3; q++) { const a = PI + s * (0.35 + q * 0.35), y = c.yb + 0.05 + q * 0.01, p = P3(a, outer(a, y) + off + 0.008, y); ell(b, C3(L.c3), p, [0.01, 0.01, 0.01], 5, 3); }
    if (k === "shroud" && c.top != null) { const y = c.eyeY + 0.06, n = 12, P = []; for (let j = 0; j <= n; j++) { const a = PI - 0.9 + (j / n) * 1.8; P.push(P3(a, outer(a, y) + off + 0.012, y)); } tube(b, c3, P, 0.02, 4, true, true, 0.45);
      for (const s of [-1, 1]) { const a = PI + s * 0.5, p = P3(a, outer(a, y) + off + 0.03, y); ell(b, shade(c3, 0.7), p, [0.008, 0.008, 0.008], 4, 3); } }
    if (k === "scout") for (const s of [-1, 1]) { const a = PI + s * 1.1, y = c.eyeY - 0.12, p = P3(a, outer(a, y) + off + 0.012, y); ell(b, c3, p, [0.018, 0.018, 0.014], 6, 4); }
  },
};
function smooth(a, c, x) { const t = clamp((x - a) / (c - a), 0, 1); return t * t * (3 - 2 * t); }
function wrapA(a) { a = ((a + PI) % TAU + TAU) % TAU - PI; return a; }

/* ================================================================ accessories, fitted to the measured body (every body type, style and build) */
export function buildAcc109(L, model, app) {
  if (!ACC_X9.has(L.kind)) return null; let F = null; try { F = FIT.measure(model, app || {}); } catch (e) { FIT.report && FIT.report(e); }
  if (!F || !F.torso || !F.head) return null;
  const lo = lowK(), kind = L.kind, c1 = C3(L.c1 != null ? L.c1 : 0x3a3a40), c2 = C3(L.c2 != null ? L.c2 : 0xb0a070), c3 = C3(L.c3 != null ? L.c3 : 0x2a2a30), key = "a109|" + kind + "|" + [c1, c2, c3].join(".") + "|" + hash(F.key) + lo + (app && app.style === "blocky" ? "b" : ""), out = [];
  const env = F.torso.noArms, tb = F.torso.tb, top = F.torso.top, P3t = (a, r, y) => [Math.sin(a) * r, y, -Math.cos(a) * r];
  const rMax = (a, y0, y1, n = 4) => { let m = 0; for (let k = 0; k <= n; k++) m = Math.max(m, FIT.cylAt(env, a, lerp(y0, y1, k / n))); return m; };
  const NA = lo ? 16 : 28;
  if (kind === "x9fang") { const H = F.head, hc = H.c, y = H.eyeY - 0.035; out.push({ part: "head", at: [0, 0, 0], group: piece(key, (b) => {
      for (const s of [-1, 1]) { const r = FIT.cylAt(H.cyl, s > 0 ? PI / 2 : PI * 1.5, y) || H.hw, cx = hc[0] + s * (r + 0.008), cy = y - 0.05, cz = hc[2];
        const P = []; for (let k = 0; k <= (lo ? 8 : 12); k++) { const a = (k / (lo ? 8 : 12)) * TAU; P.push([cx + s * 0.004 * Math.sin(a), cy + Math.cos(a) * 0.028, cz + Math.sin(a) * 0.028]); }
        tube(b, c1, P, 0.0055, 4, false, false); ell(b, c1, [cx, cy - 0.03, cz], [0.007, 0.007, 0.007], 4, 3);
        tube(b, c2, [[cx, cy - 0.035, cz], [cx, cy - 0.06, cz + 0.004], [cx, cy - 0.085, cz + 0.012]], [0.009, 0.007, 0.001], 5, true, true); } }) }); }
  else if (kind === "x9belt") { const y = tb[1] + 0.035; out.push({ part: "torso", at: [0, 0, 0], group: piece(key, (b) => {
      const R = []; for (let j = 0; j < NA; j++) { const a = (j / NA) * TAU; R.push(rMax(a, y - 0.05, y + 0.06) + 0.016); }
      const band = (dy, h, col, k) => loft(b, col, [0, 1].map((t) => R.map((r, j) => P3t((j / NA) * TAU, r + k, y + dy + (t - 0.5) * h))), false, false);
      band(0.02, 0.034, c1, 0); band(-0.022, 0.028, shade(c1, 0.8), 0.004);
      const fr = R[NA / 2]; box(b, c2, P3t(PI, fr + 0.008, y + 0.02), [0.06, 0.042, 0.012]); box(b, shade(c1, 0.6), P3t(PI, fr + 0.014, y + 0.02), [0.03, 0.02, 0.006]);
      for (const [a, w] of [[PI * 0.62, 0.075], [PI * 0.4, 0.065], [PI * 1.38, 0.075], [PI * 1.6, 0.065]]) { const j = Math.round(a / TAU * NA) % NA, r = R[j] + 0.03; b.with(xform(P3t(a, r, y - 0.035), [0, -a + PI, 0]), () => {
          box(b, shade(c1, 1.25), [0, 0, 0], [w, 0.075, 0.042]); box(b, shade(c1, 1.05), [0, 0.03, 0.006], [w * 1.04, 0.022, 0.046]); ell(b, c2, [0, 0.026, 0.026], [0.008, 0.008, 0.005], 4, 3); }); }
      const rb = R[0] + 0.03; b.with(xform(P3t(0, rb, y - 0.01), [0, 0, PI / 2 - 0.25]), () => { lathe(b, c3, [[0.022, -0.09], [0.022, 0.09]], 8, [0, 0, 0], 1, 1, true, true); lathe(b, c2, [[0.025, -0.1], [0.025, -0.08]], 8); lathe(b, c2, [[0.025, 0.08], [0.025, 0.1]], 8); }); }) }); }
  else if (kind === "x9scarf") { const nb = F.torso.neck, nx = nb ? (nb[0] + nb[3]) / 2 : 0, nz = nb ? (nb[2] + nb[5]) / 2 : 0, rx = (nb ? (nb[3] - nb[0]) / 2 : 0.08) + 0.06, rz = (nb ? (nb[5] - nb[2]) / 2 : 0.08) + 0.06, y = top + 0.035 + (app && app.style === "blocky" ? 0.03 : 0);   // blocky shoulders are flat: sit on them
    const shoulders = (a) => Math.max(rx, Math.min(FIT.cylAt(env, a, top - 0.012) * 0.0 + rx, rx));
    out.push({ part: "torso", at: [0, 0, 0], group: piece(key, (b) => { const n = lo ? 12 : 18, P = [], Q = [];
      for (let j = 0; j <= n; j++) { const a = (j / n) * TAU, r = shoulders(a); P.push([nx + Math.sin(a) * r, y + 0.012 * Math.sin(a * 2), nz - Math.cos(a) * rz]); Q.push([nx + Math.sin(a) * (r + 0.006), y - 0.045, nz - Math.cos(a) * (rz + 0.012)]); }
      tube(b, (i, j) => (i % 2 ? c1 : shade(c1, 0.86)), P, 0.052, lo ? 5 : 7, false, false); tube(b, shade(c1, 0.8), Q, 0.034, lo ? 4 : 6, false, false);
      ell(b, shade(c1, 0.9), [nx + 0.03, y - 0.01, nz - rz - 0.03], [0.05, 0.045, 0.04], 6, 4); }) });
    out.push({ part: "torso", sway: 1, at: [nx + 0.03, y - 0.02, nz - rz - 0.06], group: piece(key + "|t", (b) => { for (const [x, l] of [[-0.03, 0.62], [0.05, 0.5]]) sheet(b, (u, v) => (v > 0.86 ? c2 : shade(c1, u < 0.5 ? 1 : 0.86)), 2, lo ? 4 : 8, (u, v) => [x + (u - 0.5) * 0.1, -v * l, -Math.sin(v * PI) * 0.04 - v * 0.05], shade(c1, 0.6)); }, { cloth: true }) }); }
  else if (kind === "x9bracer") { for (const sd of ["L", "R"]) { const Lm = F.limb["arm" + sd + ".el"]; if (!Lm || !Lm.cyl) continue; const bb = Lm.bb, h = bb[4] - bb[1], y0 = bb[1] + h * 0.2, y1 = bb[1] + h * 0.66;
      const out1 = Math.sign((Lm.rest && Lm.rest[0]) || (sd === "L" ? 1 : -1)), oa = out1 > 0 ? PI / 2 : PI * 1.5, NB = lo ? 10 : 16;
      const R = []; for (let j = 0; j < NB; j++) { const a = (j / NB) * TAU; let m = 0; for (let k = 0; k <= 4; k++) m = Math.max(m, FIT.cylAt(Lm.cyl, a, lerp(y0 - 0.02, y1 + 0.02, k / 4))); R.push(m + 0.012); }
      const cx = (bb[0] + bb[3]) / 2 * 0, cz = 0;
      out.push({ part: "arm" + sd + "el", at: [0, 0, 0], group: piece(key + sd, (b) => { const nL = lo ? 4 : 7;
        for (let i = 0; i < nL; i++) { const ya = lerp(y0, y1, i / nL), yb = lerp(y0, y1, (i + 1) / nL) + 0.004; loft(b, i % 2 ? c1 : shade(c1, 0.85), [ya, yb].map((yy, t) => R.map((r, j) => { const a = (j / NB) * TAU + (i + t) * 0.25; return [cx + Math.sin(a) * (r + t * 0.002), yy, cz - Math.cos(a) * (r + t * 0.002)]; })), false, false); }
        const jo = Math.round(oa / TAU * NB) % NB, ro = R[jo] + 0.008;
        sheet(b, (u, v) => (u < 0.08 || u > 0.92 || v < 0.1 || v > 0.9 ? shade(c2, 0.75) : c2), lo ? 4 : 6, lo ? 2 : 3, (u, v) => { const a = oa + (u - 0.5) * 1.6, r = ro + 0.004 * Math.sin(u * PI); return [Math.sin(a) * r, lerp(y0 + 0.02, y1 - 0.02, v), -Math.cos(a) * r]; }, c3);
        for (const v of [0.18, 0.82]) for (const u of [0.2, 0.8]) { const a = oa + (u - 0.5) * 1.6, y = lerp(y0 + 0.02, y1 - 0.02, v); ell(b, shade(c2, 1.25), [Math.sin(a) * (ro + 0.008), y, -Math.cos(a) * (ro + 0.008)], [0.006, 0.006, 0.006], 4, 3); } }) }); } }
  else if (kind === "x9pin") { const H = F.head, hc = H.c, hb = H.bb, y = hb[4] - 0.1, hr = app && app.style === "blocky" ? 0.285 : Math.sqrt(Math.max(0, 0.305 * 0.305 - (y - 0.09) * (y - 0.09))),   // outside any hairstyle (the caps are ~0.27-0.3 round the skull)
      rr = Math.max(FIT.cylAt(H.cyl, 0, y), H.hair ? FIT.cylAt(H.hair.cyl, 0, y) : 0, hr) + 0.02, p = [hc[0], y, hc[2] - rr];
    out.push({ part: "head", at: [0, 0, 0], group: piece(key, (b) => {
      for (const s of [-1, 1]) tube(b, c1, [[p[0] - s * 0.05, p[1] - 0.06, p[2] + 0.05], [p[0] + s * 0.06, p[1] + 0.1, p[2] - 0.02], [p[0] + s * 0.09, p[1] + 0.15, p[2] - 0.035]], [0.006, 0.006, 0.002], 4, true, true);
      ell(b, shade(c2, 0.8), [p[0], p[1], p[2]], [0.02, 0.016, 0.016], 6, 4);
      for (let k = 0; k < (lo ? 5 : 8); k++) { const a = (k / (lo ? 5 : 8)) * TAU; ell(b, k % 2 ? c2 : shade(c2, 1.15), [p[0] + Math.cos(a) * 0.026, p[1] + Math.sin(a) * 0.026, p[2] - 0.006], [0.018, 0.012, 0.007], 5, 3); }
      ell(b, c3, [p[0], p[1], p[2] - 0.014], [0.01, 0.01, 0.008], 5, 3);
      const P = [[p[0] + 0.03, p[1] - 0.01, p[2] - 0.005]]; for (let k = 1; k <= (lo ? 3 : 5); k++) { const q = [p[0] + 0.035 + k * 0.004, p[1] - 0.01 - k * 0.026, p[2] - 0.008 - k * 0.004]; P.push(q); ell(b, k % 2 ? c3 : c2, q, [0.008, 0.008, 0.008], 4, 3); }
      tube(b, c3, P, 0.0018, 3, false, false); }) }); }
  else if (kind === "x9bow") { const y = tb[1] + 0.07, r0 = rMax(0, y - 0.06, y + 0.06) + 0.025, p = P3t(0, r0, y);
    out.push({ part: "torso", at: [0, 0, 0], group: piece(key, (b) => {
      const R = []; for (let j = 0; j < NA; j++) { const a = (j / NA) * TAU; R.push(rMax(a, y - 0.04, y + 0.04) + 0.012); }
      loft(b, c1, [0, 1].map((t) => R.map((r, j) => P3t((j / NA) * TAU, r, y + (t - 0.5) * 0.06))), false, false);
      loft(b, c2, [0, 1].map((t) => R.map((r, j) => P3t((j / NA) * TAU, r + 0.003, y + (t - 0.5) * 0.016))), false, false);
      for (const s of [-1, 1]) { const L1 = []; for (let k = 0; k <= (lo ? 8 : 12); k++) { const t = (k / (lo ? 8 : 12)) * TAU; L1.push([p[0] + s * (0.1 + Math.cos(t + PI) * 0.1) , p[1] + Math.sin(t) * 0.07 + s * 0.0, p[2] - 0.03 - Math.abs(Math.sin(t)) * 0.03]); }
        tube(b, (i) => (i % 2 ? c1 : shade(c1, 0.85)), L1, 0.026, lo ? 4 : 6, false, false, 0.45); }
      ell(b, shade(c1, 0.9), [p[0], p[1], p[2] - 0.02], [0.045, 0.05, 0.035], 6, 4); }) });
    out.push({ part: "torso", sway: 1, at: [p[0], p[1] - 0.03, p[2] - 0.03], group: piece(key + "|t", (b) => { for (const [x, l, k] of [[-0.05, 0.42, -1], [0.05, 0.36, 1]]) sheet(b, (u, v) => (v > 0.88 ? c2 : shade(c1, u < 0.5 ? 1 : 0.86)), 2, lo ? 4 : 7, (u, v) => [x + k * v * 0.05 + (u - 0.5) * 0.08, -v * l, -Math.sin(v * PI) * 0.03], shade(c1, 0.6)); }, { cloth: true }) }); }
  else if (kind === "x9pauldron") { const Lm = F.limb["armL.sh"]; if (Lm && Lm.cyl) { const bb = Lm.bb, side = Math.sign((Lm.rest && Lm.rest[0]) || 1), oa = side > 0 ? PI / 2 : PI * 1.5;
      const rAt = (y) => { let m = 0; for (let k = 0; k < 12; k++) m = Math.max(m, FIT.cylAt(Lm.cyl, (k / 12) * TAU, y)); return m; };
      const yT = bb[4], r0 = rAt(yT - 0.05) + 0.03;
      out.push({ part: "armL", at: [0, 0, 0], group: piece(key, (b) => { const nu = lo ? 6 : 12;
        // dome over the shoulder joint, then three layered plates going down the outside of the arm
        sheet(b, (u, v) => (v > 0.86 ? c2 : c1), nu, lo ? 3 : 5, (u, v) => { const a = oa + (u - 0.5) * PI * 1.25, e = (1 - v) * PI * 0.45, r = (r0 + 0.012) * Math.cos(e * 0.9); return [Math.sin(a) * r, yT - 0.02 + Math.sin(e) * (r0 * 0.75), -Math.cos(a) * r]; }, c3);
        for (let i = 0; i < 3; i++) { const y = yT - 0.05 - i * 0.065, r = Math.max(r0, rAt(y - 0.06) + 0.03) + i * 0.012;
          sheet(b, (u, v) => (v > 0.8 ? c2 : shade(c1, 1 - i * 0.08)), nu, 2, (u, v) => { const a = oa + (u - 0.5) * PI * (1.05 - i * 0.1); return [Math.sin(a) * (r + v * 0.012), y - v * 0.085, -Math.cos(a) * (r + v * 0.012)]; }, c3);
          if (!lo) for (const u of [0.2, 0.5, 0.8]) { const a = oa + (u - 0.5) * PI * (1.05 - i * 0.1); ell(b, shade(c2, 1.2), [Math.sin(a) * (r + 0.006), y - 0.02, -Math.cos(a) * (r + 0.006)], [0.007, 0.007, 0.007], 4, 3); } } }) }); } }
  else if (kind === "x9chain") { const bl = app && app.style === "blocky", yc = (top + tb[1]) / 2 + 0.02, tilt = (top - tb[1]) * 0.44, sh = FIT.cylAt(env, PI / 2, top - 0.04), rTop = sh * 0.55;
    const pt = (a) => { const y = yc + tilt * Math.sin(a), k = smooth(top - 0.08, top + 0.0, y), yy = Math.min(y, top + 0.02), rb = rMax(a, yy - 0.03, Math.min(yy + 0.03, top - 0.005), 3) + 0.026; return P3t(a, lerp(rb, rTop, k), yy + k * 0.01 + (bl ? smooth(top - 0.13, top - 0.03, y) * 0.05 : 0)); };
    out.push({ part: "torso", at: [0, 0, 0], group: piece(key, (b) => { const n = lo ? 16 : 28, P = []; for (let j = 0; j < n; j++) P.push(pt((j / n) * TAU));
      for (let j = 0; j < n; j++) { const A = P[j], Bp = P[(j + 1) % n], c = V.lerp(A, Bp, 0.5), d = V.norm(V.sub(Bp, A)), len = Math.hypot(...V.sub(Bp, A)) * 0.62;
        let nrm = V.norm([c[0], 0, c[2]]); if (j % 2) nrm = V.norm(V.cross(d, nrm)); const Q = [];
        for (let k = 0; k <= (lo ? 5 : 8); k++) { const t = (k / (lo ? 5 : 8)) * TAU; Q.push(V.add(c, V.add(V.mul(d, Math.cos(t) * len), V.mul(V.cross(d, nrm), Math.sin(t) * 0.018)))); }
        tube(b, j % 2 ? c1 : shade(c1, 0.85), Q, 0.0062, 3, false, false); }
      const pf = pt(PI); const RG = []; for (let k = 0; k <= (lo ? 10 : 16); k++) { const t = (k / (lo ? 10 : 16)) * TAU; RG.push([pf[0] + Math.cos(t) * 0.05, pf[1] + Math.sin(t) * 0.05, pf[2] + 0.012]); }
      tube(b, c2, RG, 0.01, lo ? 4 : 6, false, false); }) }); }
  return out;
}

/* ================================================================ Chakra Unleash, stronger: flame tongues in two colours, a ground crack, a second shockwave, eye glow */
let tongueTex = null, crackTex = null;
function canvas(w, h) { const D = W.document; if (!D || !D.createElement) return null; const c = D.createElement("canvas"); if (!c || !c.getContext) return null; c.width = w; c.height = h; const g = c.getContext("2d"); return g ? { c, g } : null; }
function tongueTexture(T) {
  if (tongueTex) return tongueTex; const k = canvas(32, 64); if (!k) return null; const { c, g } = k; g.clearRect(0, 0, 32, 64);
  const gr = g.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, "rgba(255,255,255,0.0)"); gr.addColorStop(0.12, "rgba(255,255,255,0.95)"); gr.addColorStop(0.6, "rgba(255,255,255,0.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.beginPath(); g.moveTo(3, 64); g.bezierCurveTo(0, 36, 14, 26, 16, 0); g.bezierCurveTo(19, 24, 32, 36, 29, 64); g.closePath(); g.fill();
  tongueTex = new T.CanvasTexture(c); return tongueTex;
}
function crackTexture(T) {
  if (crackTex) return crackTex; const k = canvas(128, 128); if (!k) return null; const { c, g } = k; g.clearRect(0, 0, 128, 128); const R = rnd(109);
  const rg = g.createRadialGradient(64, 64, 4, 64, 64, 62); rg.addColorStop(0, "rgba(255,255,255,0.55)"); rg.addColorStop(0.35, "rgba(255,255,255,0.12)"); rg.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineCap = "round";
  for (let i = 0; i < 11; i++) { let a = (i / 11) * TAU + R() * 0.4, x = 64 + Math.cos(a) * 8, y = 64 + Math.sin(a) * 8, w = 3.2; g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 6; s++) { a += (R() - 0.5) * 0.7; const l = 6 + R() * 6; x += Math.cos(a) * l; y += Math.sin(a) * l; g.lineWidth = w; g.lineTo(x, y); w *= 0.8; if (R() < 0.35) { g.moveTo(x, y); g.lineTo(x + Math.cos(a + 1) * 7, y + Math.sin(a + 1) * 7); g.moveTo(x, y); } }
    g.stroke(); }
  crackTex = new T.CanvasTexture(c); return crackTex;
}
function eyePoints(model) {
  try { const F = FIT.measure(model, {}), H = F.head, hc = H.c, y = H.eyeY; let a = PI - 0.4, r = H.hd;
    for (let k = 0; k < 3; k++) { r = FIT.cylAt(H.cyl, a, y) || H.hd; a = PI - Math.asin(clamp(H.eyeX / Math.max(0.01, r), -0.95, 0.95)); }
    const z = hc[2] - Math.cos(a) * (r + 0.012), x = Math.sin(a) * (r + 0.012); return [[hc[0] + x, y, z], [hc[0] - x, y, z]];
  } catch (e) { return [[0.1, 0.065, 0.26], [-0.1, 0.065, 0.26]]; }
}
export function auraPlus(H, A) {
  if (!H || H.ux109) return H; const T = A && A.T, G = A && A.G, model = A && A.model; if (!T || !G) return H; const low = !!(A.low || lowFx()); H.ux109 = 1;
  const add = (o) => { G.add(o); return o; }, parts = [];
  // flame tongues: one shared geometry (colour runs c1 at the base to c2 at the tips), one material
  const NT = low ? 6 : 12, tg = new T.PlaneGeometry(0.36, 1.15, 1, 4); tg.translate(0, 0.575, 0);
  const cols = new Float32Array(tg.attributes.position.count * 3); tg.setAttribute("color", new T.BufferAttribute(cols, 3));
  const tm = new T.MeshBasicMaterial({ color: 0xffffff, map: tongueTexture(T), vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const ring = add(new T.Group()); ring.name = "ux109Tongues"; const tongues = [];
  for (let i = 0; i < NT; i++) { const m = new T.Mesh(tg, tm), a = (i / NT) * TAU; m.position.set(Math.sin(a) * 0.36, 0.02, Math.cos(a) * 0.36); m.rotation.y = a; m.userData.ph = i * 1.7; m.userData.f = 5 + (i % 3) * 1.3; ring.add(m); tongues.push(m); }
  // ground crack + a second (later, wider) shockwave in the tip colour
  const cm = new T.MeshBasicMaterial({ color: 0xffffff, map: crackTexture(T), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const crack = add(new T.Mesh(new T.PlaneGeometry(2.0, 2.0), cm)); crack.rotation.x = -PI / 2; crack.position.y = 0.035;
  const w2m = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const wave2 = add(new T.Mesh(new T.RingGeometry(0.9, 1.0, low ? 24 : 40), w2m)); wave2.rotation.x = -PI / 2; wave2.position.y = 0.1;
  // eye glow on the head (two small sprites in the tip colour)
  const ctx = ctxOf(), head = model && model.parts && model.parts.head, eyes = [];
  if (head) for (const p of eyePoints(model)) { const s = new T.Sprite(new T.SpriteMaterial({ map: ctx && ctx.softDot ? ctx.softDot() : null, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    s.position.set(p[0], p[1], p[2]); s.scale.set(0.12, 0.06, 1); s.userData.cos = 1; s.name = "ux109Eye"; head.add(s); eyes.push(s); }
  parts.push(crack, wave2);
  let c1 = 0x3fa4ff, c2 = 0xbfe4ff, bt = -1;
  const paint = () => { const P = tg.attributes.position, A1 = [((c1 >> 16) & 255) / 255, ((c1 >> 8) & 255) / 255, (c1 & 255) / 255], B1 = [((c2 >> 16) & 255) / 255, ((c2 >> 8) & 255) / 255, (c2 & 255) / 255];
    for (let i = 0; i < P.count; i++) { const k = clamp(P.getY(i) / 1.15, 0, 1), e = k * k * (3 - 2 * k); for (let q = 0; q < 3; q++) cols[i * 3 + q] = lerp(A1[q], B1[q], e); } tg.attributes.color.needsUpdate = true;
    cm.color.setHex(c1); w2m.color.setHex(c2); for (const s of eyes) s.material.color.setHex(mix(c2, 0xffffff, 0.25)); };
  const rc = H.recolour; H.recolour = (c) => { rc(c); try { c1 = hexN(c.c1); c2 = hexN(c.c2 != null ? c.c2 : mix(c.c1, 0xffffff, 0.55)); paint(); } catch (e) {} };
  try { const c = H.col; if (c) { c1 = hexN(c.c1); c2 = hexN(c.c2); } } catch (e) {} paint();
  const bu = H.burst; H.burst = () => { bu(); bt = 0; };
  const tk = H.tick; H.tick = (dt) => { tk(dt); dt = Math.min(0.1, dt || 0.016); const t = H.t, f = H.fade, pct = H.pct == null ? 1 : H.pct;
    if (bt >= 0) bt += dt; const bb = bt >= 0 ? Math.max(0, 1 - bt / 0.5) : 0;   // burst boost
    ring.rotation.y = t * 0.7; const hk = (0.55 + 0.75 * pct) * (1 + bb * 0.8);
    for (const m of tongues) { const u = m.userData, w = Math.sin(t * u.f + u.ph); m.scale.set(0.85 + 0.25 * Math.sin(t * 3.1 + u.ph), hk * (0.75 + 0.35 * w), 1); m.rotation.z = 0.12 * Math.sin(t * 2.3 + u.ph); }
    tm.opacity = (0.5 + 0.18 * pct) * f * (1 + bb * 0.4);
    // the crack flashes on the burst, then glows faintly while the chakra stays out
    const cr = bt >= 0 && bt < 1.4 ? Math.max(0, 1 - bt / 1.4) : 0; cm.opacity = (cr * 0.95 + 0.18 * pct) * f; crack.scale.setScalar(0.7 + (bt >= 0 ? Math.min(1, bt * 5) * 0.4 : 0.4)); crack.rotation.z = t * 0.05;
    if (bt >= 0.1 && bt < 0.9) { const b2 = bt - 0.1; w2m.opacity = Math.max(0, 0.85 * (1 - b2 / 0.8)); wave2.scale.setScalar(0.4 + b2 * 10); } else w2m.opacity = 0;
    for (const s of eyes) { s.material.opacity = f * (0.55 + 0.35 * pct + bb * 0.4) * (0.85 + 0.15 * Math.sin(t * 9)); s.visible = f > 0.02; }
    if (bt > 2) bt = -1; };
  const dp = H.dispose; H.dispose = () => { for (const s of eyes) { s.parent && s.parent.remove(s); s.material.dispose && s.material.dispose(); } try { tg.dispose(); tm.dispose(); cm.dispose(); w2m.dispose(); crack.geometry.dispose(); wave2.geometry.dispose(); } catch (e) {} dp(); };
  H.ux109parts = { tongues, crack, wave2, eyes, NT };
  return H;
}

/* ================================================================ shop items: cos.js -> ux_main cosBuild -> here first */
export function cosBuild(it, L, K, A) {
  if (!it || !L) return null; const model = K.model, P = model.parts || {};
  if (it.type === "hair" && HAIR109.has(L.style)) { const toon = K.ctx && K.ctx.toon, app = A.app || K.app || {}, hairM = app.hair != null && toon ? toon(app.hair) : null;
    if (P.head) P.head.traverse((o) => { if (o.isMesh && !o.userData.cos && hairM && o.material === hairM) A.hide(o); }); A.hide(P.hairTail); A.hide(P.hairPhys); if (A.U && A.U.hair) for (const o of A.U.hair.objs) A.hide(o);
    const h = A.wearHair(model, L.style, hairM || (toon ? toon(0x2a2a30) : null), A.d); if (!h) return false; A.own(h.objs); return true; }
  if (it.type === "acc" && ACC_X9.has(L.kind)) { const list = buildAcc109(L, model, A.app || K.app); if (!list || !list.length) return false; const h = A.wearAcc(model, list); A.own(h.objs); return true; }
  return null;
}
// creator: new hairstyles and masks join the up75 creator sets (ux_main calls this once at load)
export function creatorInit(Mm, CR_MASK, CR_HAIR) {
  try { for (const k in HAIR_DEF) if (!Mm.HAIR[k]) Mm.HAIR[k] = { ...HAIR_DEF[k] }; for (const [k] of CREATOR109.hair) CR_HAIR && CR_HAIR.add(k);
    for (const [k, name] of CREATOR109.mask) { if (!Mm.MASKS[k]) Mm.MASKS[k] = { name, ...CR_MASKS[k], creator: 1 }; CR_MASK && CR_MASK.add(k); } } catch (e) {}
}

/* ================================================================ boot: swords in game + eqm, glow, inventory sync */
let BOOT = null;
function glowMats(E) {
  let done = 0; for (const id of SWORD_IDS) for (let lod = 0; lod < 3; lod++) { let g = null; try { g = E.get(id, lod); } catch (e) { return false; } if (!g || !g.parts) continue;
    for (const role in g.parts) for (const p of g.parts[role]) { const k = GLOW109[p.sw] != null ? GLOW109[p.sw] : /^x9g/.test(p.sw) ? 0.3 : 0; if (!k || !p.mat || (p.mat.userData && p.mat.userData.ux109)) continue;
      const c = WPAL109[p.sw]; if (p.mat.emissive) { p.mat.emissive.setRGB(c[0] * 0.9, c[1] * 0.9, c[2] * 0.9); p.mat.emissiveIntensity = k; } p.mat.userData = p.mat.userData || {}; p.mat.userData.ux109 = 1; done++; } }
  return true;
}
export function boot(o = {}) {
  if (BOOT) return BOOT; BOOT = { t: 0, gear: false, glow: false, tries: 0 }; W.__ux109 = Object.assign(W.__ux109 || {}, HOOKS, { VERSION, boot: BOOT });
  const slow = () => { try {
      const c = ctxOf(), I = c && c.ITEMS; if (I && (I.g3_katana || I.g3_short)) for (const id of SWORD_IDS) if (!I[id] || !I[id].ux109) { const it = swordGameItem(I, id); if (it) I[id] = it; }
      if (!BOOT.gear && BOOT.tries++ < 40) { try { if (W.__SLg3dExt) for (const id of SWORD_IDS) W.__SLg3dExt(id); } catch (e) {}
        try { const G = W.SLgear; if (G && G.eqm) G.eqm().then((E) => { if (E && E.ext) { eqmRegister(E); BOOT.gear = !!W.__SLg3dExt; BOOT.E = E; } }).catch(() => {}); } catch (e) {} }
      if (BOOT.E && !BOOT.glow) BOOT.glow = glowMats(BOOT.E);
      const p = o.profile && o.profile(); if (p && syncSwords(p, W.SLEco)) { o.save && o.save(); try { c && c.bus && c.bus.emit("inventory"); } catch (e) {} }
    } catch (e) {} };
  slow(); if (W.setInterval) W.setInterval(slow, 1500);
  return BOOT;
}
// global hooks read by ux_models (hair, kunai), ux_fit (masks) and game.js Rp (thrown kunai)
export const HOOKS = { hair: buildHair109, kunai: buildKunai109, mask: MASKF, proj: projMesh };
W.__ux109 = Object.assign(W.__ux109 || {}, HOOKS, { VERSION });
