// eqm.js - Shinobi Legacy equipment model registry + sword sheath/draw system (remodel batch 1).
// Loaded lazily by g3d.js (same ?v= as g3d) only when a model needs an item listed here.
// Everything is authored procedurally: raw BufferGeometry, flat toon, shared palette materials.
// Visual code only: never reads or writes saves, inventories or equipment.
let T = null, C = null;          // THREE, context from g3d (matFor, toon, dims)
export const VERSION = "eq1.1";
export const IDS = ["g3_katana", "g3_short", "venuzdor", "heavenspear", "tj_wyrm", "sw_kurogane", "sw_shinkai", "sw_ashreed", "sw_tidecut", "sw_emberfang", "sw_moonveil", "sw_stormwake", "sw_hollowcrown", "sy_nightknell", "sy_duskknell", "sw_cinderrift", "dw_gravehook"];

/* ------------------------------------------------------------------ palette */
// One shared swatch table: g3d.matFor() caches by colour, so every item that uses a swatch shares one material.
const PAL = {
  dusk:    [.50, .53, .66, .85],  // dusk steel (blue-violet sheen)
  gold:    [.86, .63, .24, .85],
  duskLac: [.17, .11, .24, 0],    // deep violet-black lacquer
  steel:   [.74, .76, .80, .85],
  crimson: [.64, .09, .12, 0],
  leather: [.25, .16, .11, 0],
  obsid:   [.11, .10, .13, .7],   // black steel
  bone:    [.60, .57, .55, .65],  // pale tarnished silver
  tjSteel: [.08, .07, .08, .7],   // Inverted Spear: blackened steel, black grip wrap
  tjShaft: [.50, .04, .08, 0],    // Inverted Spear / Hoard Wyrm: crimson lacquer
};
const FXPAL = { vcore: [.78, .06, .12], tjedge: [.42, .02, .05], tjflare: [1, .16, .2] }; // emissive accent (one material per swatch, pulses slowly)
const fxMats = new Map();
function mat(sw){
  if(FXPAL[sw]){
    let m = fxMats.get(sw);
    if(!m){
      const c = FXPAL[sw];
      m = C.toon(16777215, { unique: true });
      m.color.setRGB(c[0], c[1], c[2]); m.emissive && m.emissive.setRGB(c[0] * .9, c[1] * .9, c[2] * .9);
      m.emissiveIntensity = FXI99[sw] ? FXI99[sw] : sw === "tjflare" ? 2.2 : sw === "tjedge" ? .4 : .55; (sw === "tjflare" || FXI99[sw]) && (m.userData.noPulse = 1); m.flatShading = true; m.side = T.DoubleSide; m.userData.eqfx = 1;
      fxMats.set(sw, m); stats.mats++;
    }
    return m;
  }
  const p = PAL[sw]; return C.matFor([p[0], p[1], p[2]], p[3], false);
}

/* -------------------------------------------------------------- geometry kit */
// A builder collects triangles per swatch: b.t(sw, a, b, c). Points are [x,y,z].
class GB {
  constructor(){ this.m = {}; }
  t(sw, a, b, c){ const L = this.m[sw] || (this.m[sw] = []); L.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); }
  q(sw, a, b, c, d){ this.t(sw, a, b, c); this.t(sw, a, c, d); }
  tris(){ let n = 0; for(const k in this.m) n += this.m[k].length / 9; return n; }
}
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
const cen = R => { const c = [0, 0, 0]; for(const p of R){ c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; } return V.mul(c, 1 / R.length); };
// connect rings of equal length; caps fan to the centroid
function loft(b, sw, rings, capA = true, capB = true, closed = true){
  const n = rings[0].length, segs = closed ? n : n - 1;
  for(let i = 0; i + 1 < rings.length; i++){
    const A = rings[i], B = rings[i + 1];
    for(let j = 0; j < segs; j++){ const k = (j + 1) % n; b.q(sw, A[j], A[k], B[k], B[j]); }
  }
  if(capA){ const R = rings[0], c = cen(R); for(let j = 0; j < n; j++) b.t(sw, c, R[(j + 1) % n], R[j]); }
  if(capB){ const R = rings[rings.length - 1], c = cen(R); for(let j = 0; j < n; j++) b.t(sw, c, R[j], R[(j + 1) % n]); }
}
const ell = (rx, rz, n, rot = 0) => { const P = []; for(let i = 0; i < n; i++){ const a = rot + i / n * Math.PI * 2; P.push([Math.cos(a) * rx, Math.sin(a) * rz]); } return P; };
// ring from a 2D section (x,z) placed at y, optionally offset in z and tilted about Z
const ringY = (sec, y, dz = 0, tilt = 0, sx = 1, sz = 1) => sec.map(([x, z]) => [x * sx, y + Math.sin(tilt) * x * sx, z * sz + dz]);
// box with optional chamfer, axis-aligned, centred at c with full size s
function box(b, sw, c, s, bv = 0){
  const [hx, hy, hz] = [s[0] / 2, s[1] / 2, s[2] / 2];
  if(!bv){
    const P = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => [x, z]);
    loft(b, sw, [ringY(P, -hy), ringY(P, hy)].map(R => R.map(p => V.add(p, c))));
    return;
  }
  const o = [], i = [];
  for(const [x, z] of [[hx, hz - bv], [hx - bv, hz], [-hx + bv, hz], [-hx, hz - bv], [-hx, -hz + bv], [-hx + bv, -hz], [hx - bv, -hz], [hx, -hz + bv]]){
    o.push([x, z]); i.push([x - Math.sign(x) * bv * .7, z - Math.sign(z) * bv * .7]);
  }
  loft(b, sw, [ringY(i, -hy), ringY(o, -hy + bv), ringY(o, hy - bv), ringY(i, hy)].map(R => R.map(p => V.add(p, c))));
}
// lathe around Y from profile [[r, y]], seg sides; scale z by kz for ovals
function lathe(b, sw, prof, seg, c = [0, 0, 0], kz = 1, rot = 0){
  const rings = prof.map(([r, y]) => ell(r, r * kz, seg, rot).map(([x, z]) => [x + c[0], y + c[1], z + c[2]]));
  loft(b, sw, rings, prof[0][0] > 0, prof[prof.length - 1][0] > 0);
}
// plate in the XZ plane (thin along Y) from a 2D outline, simple ear-clip caps, optional edge bevel
function earcut(P){
  const idx = P.map((_, i) => i), out = []; let area = 0;
  for(let i = 0; i < P.length; i++){ const a = P[i], b = P[(i + 1) % P.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const s = area > 0 ? 1 : -1, cr = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * s;
  const inside = (p, a, b, c) => cr(a, b, p) > 0 && cr(b, c, p) > 0 && cr(c, a, p) > 0;
  let guard = 0;
  while(idx.length > 3 && guard++ < 500){
    let cut = false;
    for(let i = 0; i < idx.length; i++){
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
      if(cr(P[ia], P[ib], P[ic]) <= 0) continue;
      if(idx.some(j => j !== ia && j !== ib && j !== ic && inside(P[j], P[ia], P[ib], P[ic]))) continue;
      out.push(s > 0 ? [ia, ib, ic] : [ia, ic, ib]); idx.splice(i, 1); cut = true; break;
    }
    if(!cut) break;
  }
  if(idx.length === 3) out.push(s > 0 ? [idx[0], idx[1], idx[2]] : [idx[0], idx[2], idx[1]]);
  return out;
}
function plate(b, sw, P, y0, y1, bv = 0, xf = p => p){
  const c = cen(P.map(([x, z]) => [x, 0, z])), sh = k => P.map(([x, z]) => [c[0] + (x - c[0]) * k, c[2] + (z - c[2]) * k]);
  const r = Math.max(...P.map(([x, z]) => Math.hypot(x - c[0], z - c[2]))) || 1, k = bv ? 1 - bv / r : 1;
  const L = bv ? [[sh(k), y0], [P, y0 + bv], [P, y1 - bv], [sh(k), y1]] : [[P, y0], [P, y1]];
  const rings = L.map(([Q, y]) => Q.map(([x, z]) => xf([x, y, z])));
  loft(b, sw, rings, false, false);
  const tri = earcut(P), A = rings[0], B = rings[rings.length - 1];
  for(const [i, j, l] of tri){ b.t(sw, A[i], A[l], A[j]); b.t(sw, B[i], B[j], B[l]); }
}
// sweep a small square/diamond section along a polyline path
function sweep(b, sw, path, w, h, capA = true, capB = true, up = [0, 1, 0]){
  const rings = path.map((p, i) => {
    const d = V.norm(V.sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]));
    let s = V.cross(d, up); if(Math.hypot(...s) < 1e-4) s = V.cross(d, [1, 0, 0]); s = V.norm(s);
    const u = V.norm(V.cross(s, d));
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => V.add(p, V.add(V.mul(s, a * w / 2), V.mul(u, c * h / 2))));
  });
  loft(b, sw, rings, capA, capB);
}
// pyramid stud / gem: base ring at y0, apex at y1 (two apexes for a bipyramid)
function gem(b, sw, c, rx, rz, h0, h1, n = 4, rot = Math.PI / 4){
  const R = ell(rx, rz, n, rot).map(([x, z]) => [c[0] + x, c[1], c[2] + z]), A = [c[0], c[1] + h1, c[2]], B = [c[0], c[1] - h0, c[2]];
  for(let j = 0; j < n; j++){ const k = (j + 1) % n; b.t(sw, A, R[k], R[j]); if(h0 > 0) b.t(sw, B, R[j], R[k]); else b.t(sw, c, R[j], R[k]); }
}

// 4-sided stud on a face: base centred at c spanned by u (half ru) and v = n x u (half rv), apex along n
function stud(b, sw, c, n, u, ru, rv, h){
  const v = V.cross(n, u), P = [V.add(c, V.mul(u, ru)), V.add(c, V.mul(v, rv)), V.add(c, V.mul(u, -ru)), V.add(c, V.mul(v, -rv))], A = V.add(c, V.mul(n, h));
  for(let j = 0; j < 4; j++) b.t(sw, A, P[j], P[(j + 1) % 4]);
}
/* --------------------------------------------------------------- blade kit */
// Blade along +Y from y=0 (guard) to y=L, edge toward +z, spine toward -z, thickness along x.
// sec(s) -> {ze, zs, t, dz} edge z, spine z, thickness, centre-line offset (curve)
function blade(b, sw, L, N, sec, pts = 6){
  const rings = [];
  for(let i = 0; i <= N; i++){
    const s = i / N, q = sec(s), y = s * L, d = q.dz || 0, ze = q.ze + d, zs = q.zs + d, t = q.t, m = zs + (ze - zs) * (q.sh || .55);
    let R;
    if(pts === 4) R = [[0, y, zs], [t / 2, y, m], [0, y, ze], [-t / 2, y, m]];
    else if(pts === 8){ // fuller groove (depth q.fl 0..1 so the ring layout never changes): spine, shoulder, groove, shinogi, edge
      const f0 = zs + (ze - zs) * .14, f1 = zs + (ze - zs) * .3, f2 = zs + (ze - zs) * .46, gd = .45 - .23 * (q.fl || 0);
      R = [[0, y, zs], [t * .42, y, f0], [t * gd, y, f1], [t * .45, y, f2], [t * .5, y, m], [0, y, ze], [-t * .5, y, m], [-t * .45, y, f2], [-t * gd, y, f1], [-t * .42, y, f0]];
    } else R = [[0, y, zs], [t * .38, y, zs + t * .25], [t / 2, y, m], [0, y, ze], [-t / 2, y, m], [-t * .38, y, zs + t * .25]];
    rings.push(R);
  }
  // collapse the last ring to its centroid-ish tip so the point is sharp
  loft(b, sw, rings, true, true);
  return rings;
}

/* ------------------------------------------------------------ item builders */
// Each builder returns { blade: GB, sheath: GB, core?: GB, meta } for a LOD level (0 full, 1 reduced, 2 silhouette).
// Shared metadata: grip length g (hand sits at -g*hand), blade length L.
const B = {};

// Dusk Katana (epic): curved dusk-steel blade with a gold "last light" inlay, setting-sun guard,
// violet-black wrap over pale ray skin, gold fittings; matching curved lacquer saya.
B.g3_katana = lod => {
  const L = .78, g = .27, bl = new GB(), sh = new GB(), N = lod ? 9 : 18, sori = .045;
  const curve = s => -sori * s * s;                      // tip bends toward the spine
  const sec = s => {
    const w = .052 - .012 * s, t = .016 - .004 * s;
    let ze = w / 2, zs = -w / 2;
    if(s > .86){ const u = (s - .86) / .14; ze = w / 2 - (w * .98) * Math.pow(u, 1.7); zs = -w / 2 + w * .02 * u; }
    return { ze: s >= 1 ? zs + .0005 : ze, zs, t: s >= 1 ? .0008 : t, dz: curve(s), sh: .6 };
  };
  if(lod === 2){
    blade(bl, "dusk", L, 3, s => ({ ze: .022 * (1 - s), zs: -.024, t: .012, dz: curve(s) }), 4);
    box(bl, "gold", [0, 0, 0], [.07, .012, .09]); box(bl, "duskLac", [0, -g / 2, 0], [.04, g, .05]);
    blade(sh, "duskLac", L + .03, 3, s => ({ ze: .035, zs: -.035, t: .03, dz: curve(s) }), 4);
    return { blade: bl, sheath: sh, L, g };
  }
  blade(bl, "dusk", L, N, sec, 6);
  if(!lod){ // epic inlay: thin gold line along both faces near the edge (the "last light" of dusk)
    for(const sd of [-1, 1]){
      for(let i = 1; i < 13; i++){
        const s0 = .05 + (i - 1) / 12 * .76, s1 = .05 + i / 12 * .76, P = s => { const q = sec(s); const z = q.zs + (q.ze - q.zs) * .78 + q.dz; return [sd * (q.t * .22 + .0016), s * L, z]; };
        const a = P(s0), c = P(s1), o = [0, 0, .0035];
        sd > 0 ? bl.q("gold", a, c, V.add(c, o), V.add(a, o)) : bl.q("gold", a, V.add(a, o), V.add(c, o), c);
      }
    }
  }
  // habaki (gold collar) and seppa
  lathe(bl, "gold", [[.0, .002], [.019, .002], [.019, .036], [.0, .036]], 6, [0, 0, 0], 1.75, Math.PI / 6);
  // tsuba: rounded plate, dark inset faces, gold rays fanning from the spine side (asymmetric silhouette)
  const tb = ell(.06, .074, lod ? 10 : 16);
  plate(bl, "gold", tb, -.009, .009, lod ? 0 : .003);
  if(!lod){
    plate(bl, "duskLac", ell(.046, .058, 12), .009, .0115);
    plate(bl, "duskLac", ell(.046, .058, 12), -.0115, -.009);
    for(let k = 0; k < 5; k++){
      const a = Math.PI * (1.2 + k * .15), ca = Math.cos(a), sa = Math.sin(a), r0 = .054, r1 = .088 - Math.abs(k - 2) * .008, w = .009;
      const P = [[ca * r0 - sa * w, sa * .074 / .06 * r0 + ca * w], [ca * r1, sa * r1 * 1.12], [ca * r0 + sa * w, sa * .074 / .06 * r0 - ca * w]].map(([x, z]) => [x, z * .85 - .006]);
      plate(bl, "gold", P, -.006, .006);
    }
  } else for(let k = 0; k < 3; k++){ const a = Math.PI * (1.35 + k * .15), r1 = .082; plate(bl, "gold", [[Math.cos(a - .1) * .05, Math.sin(a - .1) * .06], [Math.cos(a) * r1, Math.sin(a) * r1], [Math.cos(a + .1) * .05, Math.sin(a + .1) * .06]], -.005, .005); }
  // grip: pale ray-skin core (dusk steel swatch), gold fuchi + kashira, violet wrap bands crossing in diamonds
  const gs = ell(.0185, .025, 8, Math.PI / 8);
  loft(bl, "dusk", [ringY(gs, -.012), ringY(gs, -g + .02, 0, 0, .96, .96)], false, false);
  lathe(bl, "gold", [[.0, -.01], [.021, -.01], [.022, -.03], [.0, -.03]], 8, [0, 0, 0], 1.3, Math.PI / 8);
  lathe(bl, "gold", [[.022, -g + .03], [.023, -g + .012], [.017, -g], [0, -g - .006]], 8, [0, 0, 0], 1.25, Math.PI / 8);
  if(!lod){
    const n = 9;
    for(let i = 0; i < n; i++){
      const y = -.042 - i * (g - .08) / (n - 1), tl = (i % 2 ? 1 : -1) * .42, ws = ell(.0205, .0275, 8, Math.PI / 8);
      const A = ringY(ws, y - .007, 0, tl), Bb = ringY(ws, y + .007, 0, tl);
      loft(bl, "duskLac", [ringY(gs, y - .007, 0, tl), A, Bb, ringY(gs, y + .007, 0, tl)], false, false);
    }
    for(const sd of [-1, 1]){ stud(bl, "gold", [sd * .0195, -g * .52, 0], [sd, 0, 0], [0, 1, 0], .02, .008, .006); b2side(bl, sd, g); }
    // cord ring through the kashira
    const ringP = []; for(let i = 0; i <= 8; i++){ const a = i / 8 * Math.PI * 2; ringP.push([0, -g - .016 + Math.sin(a) * .009, Math.cos(a) * .009]); }
    sweep(bl, "gold", ringP, .0035, .0035, false, false, [1, 0, 0]);
  } else {
    for(let i = 0; i < 4; i++){ const y = -.05 - i * .055; loft(bl, "duskLac", [ringY(ell(.021, .028, 6), y - .008, 0, i % 2 ? .4 : -.4), ringY(ell(.021, .028, 6), y + .008, 0, i % 2 ? .4 : -.4)], true, true); }
  }
  // saya: follows the blade curve with a lens section, gold koiguchi, bands, kurikata and kojiri
  const NS = lod ? 8 : 16, Ls = L + .035;
  const ssec = s => { const q = sec(Math.min(s * Ls / L, .985)); const w2 = .036 - .006 * s; return { c: q.dz + (q.ze + q.zs) / 2 * .3, w: w2, t: .0175 - .002 * s }; };
  const sring = (s, k = 1) => { const q = ssec(s); return ell(q.t * k, q.w * k, lod ? 6 : 8).map(([x, z]) => [x, s * Ls + .02, z + q.c]); };
  const R = []; for(let i = 0; i <= NS; i++) R.push(sring(i / NS));
  loft(sh, "duskLac", R, true, false);
  const tipC = cen(R[NS]); for(let j = 0; j < R[NS].length; j++) sh.t("gold", V.add(tipC, [0, .012, 0]), R[NS][j], R[NS][(j + 1) % R[NS].length]);
  const band = (s, h, k = 1.12) => { const a = sring(s, k), c = sring(Math.min(1, s + h / Ls), k); loft(sh, "gold", [a, c], false, false); };
  band(0, .028); band(.94, .05, 1.08);
  if(!lod){ band(.36, .014, 1.1); band(.62, .014, 1.1);
    const q = ssec(.16), ky = .16 * Ls + .02; box(sh, "gold", [q.t + .006, ky, q.c - .004], [.012, .026, .016], .003);
    sweep(sh, "duskLac", [[q.t + .01, ky - .01, q.c - .01], [q.t + .022, ky - .05, q.c - .03], [q.t + .016, ky - .11, q.c - .02], [q.t + .006, ky - .16, q.c]], .007, .004, true, true, [0, 0, 1]);
  }
  return { blade: bl, sheath: sh, L, g };
};
function b2side(bl, sd, g){ // small gold cross motif under the menuki (epic detail)
  const y = -g * .52; bl.q("gold", [sd * .0205, y - .012, -.002], [sd * .0205, y - .012, .002], [sd * .0205, y + .012, .002], [sd * .0205, y + .012, -.002]);
}

// Crimson Shortblade (rare): straight single-edge blade with a fuller groove and clipped point,
// compact steel guard with two short lugs, crimson spiral cord, faceted crimson pommel; leather sheath.
B.g3_short = lod => {
  const L = .45, g = .16, bl = new GB(), sh = new GB();
  const sec = s => {
    const w = .05 + .006 * Math.sin(s * Math.PI * .9), t = .013 - .003 * s;
    let ze = w / 2, zs = -w / 2;
    if(s > .8){ const u = (s - .8) / .2; zs = -w / 2 + w * .62 * Math.pow(u, 1.2); ze = w / 2 - w * .36 * u * u; }
    return { ze: s >= 1 ? zs + .0006 : ze, zs, t: s >= 1 ? .0008 : t, sh: .62, fl: lod ? 0 : Math.max(0, Math.min(1, (s - .05) / .05, (.74 - s) / .08)) };
  };
  if(lod === 2){
    blade(bl, "steel", L, 2, s => ({ ze: .025 * (1 - s * .6), zs: -.025 * (1 - s), t: .012 }), 4);
    box(bl, "steel", [0, 0, 0], [.04, .012, .1]); box(bl, "crimson", [0, -g / 2, 0], [.034, g, .04]);
    box(sh, "leather", [0, (L + .03) / 2 + .01, 0], [.03, L + .03, .066]);
    return { blade: bl, sheath: sh, L, g };
  }
  blade(bl, "steel", L, lod ? 5 : 12, sec, lod ? 6 : 8);
  // guard: oval plate + lugs curling toward the blade
  plate(bl, "steel", ell(.026, .05, lod ? 8 : 12), -.008, .008, lod ? 0 : .0025);
  for(const sd of [-1, 1]){
    if(lod) { box(bl, "steel", [0, .01, sd * .056], [.016, .02, .016]); continue; }
    sweep(bl, "steel", [[0, 0, sd * .046], [0, .006, sd * .062], [0, .022, sd * .069], [0, .036, sd * .064]], .015, .013, true, true, [1, 0, 0]);
    gem(bl, "crimson", [0, .036, sd * .064], .007, .007, .004, .008, 4);
  }
  // ricasso collar
  box(bl, "steel", [0, .016, 0], [.019, .016, .056], lod ? 0 : .003);
  // grip: leather core + crimson spiral cord
  const gs = ell(.0165, .021, lod ? 6 : 8, Math.PI / 8);
  loft(bl, "leather", [ringY(gs, -.008), ringY(gs, -g + .02, 0, 0, 1.06, 1.06)], false, false);
  const nb = lod ? 3 : 7;
  for(let i = 0; i < nb; i++){
    const y = -.022 - i * (g - .05) / (nb - 1), ws = ell(.0185, .0235, lod ? 6 : 8, Math.PI / 8);
    loft(bl, "crimson", [ringY(gs, y - .005, 0, .38), ringY(ws, y - .005, 0, .38), ringY(ws, y + .005, 0, .38), ringY(gs, y + .005, 0, .38)], false, false);
  }
  // pommel: faceted crimson bulb with steel neck
  lathe(bl, "steel", [[.0, -g + .024], [.019, -g + .024], [.017, -g + .008], [.0, -g + .008]], lod ? 6 : 8, [0, 0, 0], 1.2, Math.PI / 8);
  lathe(bl, "crimson", [[.0, -g + .01], [.018, -g + .002], [.024, -g - .016], [.012, -g - .036], [.0, -g - .042]], 6, [0, 0, 0], 1, 0);
  // sheath: straight leather with steel throat/chape, crimson cord loop (frog)
  const Ls = L + .03, NS = lod ? 3 : 6;
  const sr = (s, k = 1) => { const w = (.034 - .008 * s) * k, t = (.016 - .002 * s) * k; return ell(t, w, lod ? 6 : 8).map(([x, z]) => [x, s * Ls + .015, z + .003 * s]); };
  const R = []; for(let i = 0; i <= NS; i++) R.push(sr(i / NS));
  loft(sh, "leather", R, true, false);
  const tc = cen(R[NS]); for(let j = 0; j < R[NS].length; j++) sh.t("steel", V.add(tc, [0, .016, 0]), R[NS][j], R[NS][(j + 1) % R[NS].length]);
  loft(sh, "steel", [sr(0, 1.12), sr(.07, 1.12)], false, false);
  loft(sh, "steel", [sr(.88, 1.1), sr(1, 1.1)], false, false);
  if(!lod){
    loft(sh, "crimson", [sr(.2, 1.1), sr(.24, 1.1)], false, false);
    loft(sh, "crimson", [sr(.44, 1.09), sr(.48, 1.09)], false, false);
    sweep(sh, "crimson", [[-.017, .2 * Ls, .01], [-.03, .22 * Ls, .0], [-.03, .46 * Ls, .0], [-.017, .48 * Ls, .01]], .008, .008, true, true, [0, 0, 1]);
    for(let i = 0; i < 4; i++) stud(sh, "steel", [.0155, .3 * Ls + i * .05, 0], [1, 0, 0], [0, 1, 0], .005, .005, .004);
  }
  return { blade: bl, sheath: sh, L, g };
};

// Venuzdor, the Reason-Breaker (mythical): long double-edged black blade split by an open slot that
// rejoins at the tip, a floating crimson shard turning inside the slot, broken-ring guard,
// caged crimson pommel gem; black scabbard with pale silver fittings and a crimson seam.
B.venuzdor = lod => {
  const L = .92, g = .3, bl = new GB(), sh = new GB(), core = new GB(), N = lod ? 6 : 12;
  const W = .1, t0 = .02, s0 = .14, s1 = .78;
  const half = s => (W / 2) * (1 - .25 * s) * (s > .86 ? Math.max(.02, 1 - Math.pow((s - .86) / .14, 1.15)) : 1);
  const gap = s => s <= s0 || s >= s1 ? 0 : .017 * Math.pow(Math.sin(Math.PI * (s - s0) / (s1 - s0)), .6);
  const th = s => (t0 - .006 * s) * (s >= 1 ? .05 : 1);
  if(lod === 2){
    blade(bl, "obsid", L, 2, s => ({ ze: half(s), zs: -half(s), t: .02 }), 4);
    box(bl, "bone", [0, 0, 0], [.04, .02, .16]); box(bl, "obsid", [0, -g / 2, 0], [.035, g, .04]);
    box(sh, "obsid", [0, (L + .04) / 2 + .015, 0], [.04, L + .04, .13]);
    return { blade: bl, sheath: sh, L, g };
  }
  // tines: for each side, a lens section from the slot edge (gap) to the outer edge
  for(const sd of [-1, 1]){
    const rings = [];
    for(let i = 0; i <= N; i++){
      const s = s0 + (s1 - s0) * i / N, y = s * L, a = gap(s), e = half(s), t = th(s), m = a + (e - a) * .45;
      const R = [[0, y, sd * a], [t * .5, y, sd * (a + .004)], [t * .5, y, sd * m], [0, y, sd * e], [-t * .5, y, sd * m], [-t * .5, y, sd * (a + .004)]];
      rings.push(sd > 0 ? R : R.slice().reverse());
    }
    loft(bl, "obsid", rings, false, false);
  }
  // solid root and tip
  const solid = (sa, sb, n) => { const rings = []; for(let i = 0; i <= n; i++){ const s = sa + (sb - sa) * i / n, y = s * L, e = half(s), t = th(s); rings.push([[0, y, -e], [t * .5, y, -e * .45], [t * .5, y, e * .45], [0, y, e], [-t * .5, y, e * .45], [-t * .5, y, -e * .45]]); } return rings; };
  loft(bl, "obsid", solid(0, s0, 2), true, false);
  loft(bl, "obsid", solid(s1, 1, lod ? 3 : 5), false, true);
  // crimson seam along both edges (thin emissive line), runic notches at the root
  if(!lod){
    for(const sd of [-1, 1]) for(let i = 0; i < 14; i++){
      const sa = .04 + i * .06, sb = sa + .055, ya = sa * L, yb = sb * L;
      bl.q("vcore", [.0012 * sd, ya, sd * (half(sa) - .0015)], [.0012 * sd, yb, sd * (half(sb) - .0015)], [.0012 * sd, yb, sd * (half(sb) - .009)], [.0012 * sd, ya, sd * (half(sa) - .009)]);
      bl.q("vcore", [-.0012 * sd, ya, sd * (half(sa) - .009)], [-.0012 * sd, yb, sd * (half(sb) - .009)], [-.0012 * sd, yb, sd * (half(sb) - .0015)], [-.0012 * sd, ya, sd * (half(sa) - .0015)]);
    }
    for(const fx of [-1, 1]) for(let k = 0; k < 3; k++) stud(bl, "vcore", [fx * t0 * .5, .035 + k * .03, 0], [fx, 0, 0], [0, 1, 0], .011, .006, .003);
  }
  // floating shard (separate mesh so it can turn): elongated crimson bipyramid
  gem(core, "vcore", [0, 0, 0], .007, .011, .09, .09, lod ? 4 : 6, 0);
  // guard: central bone block + two hooked arcs (a ring broken at both flats)
  box(bl, "bone", [0, 0, 0], [.036, .022, .11], lod ? 0 : .004);
  for(const fx of [-1, 1]) plate(bl, "vcore", ell(.009, .009, 6), -.006, .006, 0, ([x, y, z]) => [fx * (.024 + y), x, z]);
  for(const sd of [-1, 1]){
    const P = [], n = lod ? 5 : 10;
    for(let i = 0; i <= n; i++){ const a = (-.95 + 1.9 * i / n), r = .088; P.push([Math.sin(a) * r * .55, .006 + (1 - Math.cos(a * 1.25)) * .03, sd * Math.cos(a) * r]); }
    P.unshift([P[0][0] * .6, 0, sd * .06]); P.push([P[P.length - 1][0] * .6, 0, sd * .06]);
    sweep(bl, "obsid", P, .015, .013, true, true, [0, 0, 1]);
    if(!lod){ gem(bl, "bone", P[1], .006, .006, .004, .01, 4); gem(bl, "bone", P[P.length - 2], .006, .006, .004, .01, 4); }
  }
  // grip: black octagonal core, bone ferrules, crimson spiral bands
  const gs = ell(.019, .023, 8, Math.PI / 8);
  loft(bl, "obsid", [ringY(gs, -.012), ringY(gs, -g + .025, 0, 0, .93, .93)], false, false);
  lathe(bl, "bone", [[.0, -.011], [.022, -.011], [.023, -.03], [.0, -.03]], 8, [0, 0, 0], 1.2, Math.PI / 8);
  const nb = lod ? 3 : 6;
  for(let i = 0; i < nb; i++){
    const y = -.05 - i * (g - .09) / (nb - 1), ws = ell(.0208, .0248, 8, Math.PI / 8);
    loft(bl, "vcore", [ringY(gs, y - .004, 0, .5), ringY(ws, y - .004, 0, .5), ringY(ws, y + .004, 0, .5), ringY(gs, y + .004, 0, .5)], false, false);
  }
  // pommel: bone collar, black cage of 4 bars around a crimson teardrop gem
  lathe(bl, "bone", [[.0, -g + .03], [.023, -g + .03], [.02, -g + .012], [.0, -g + .012]], 8, [0, 0, 0], 1.15, Math.PI / 8);
  gem(bl, "vcore", [0, -g - .02, 0], .017, .017, .032, .028, lod ? 4 : 6, 0);
  for(let k = 0; k < (lod ? 2 : 4); k++){
    const a = k / (lod ? 2 : 4) * Math.PI * 2 + Math.PI / 4, cx = Math.cos(a), cz = Math.sin(a);
    sweep(bl, "obsid", [[cx * .014, -g + .014, cz * .014], [cx * .024, -g - .012, cz * .024], [cx * .02, -g - .036, cz * .02], [cx * .004, -g - .058, cz * .004]], .006, .006, true, true, [0, 0, 1]);
  }
  // scabbard: wide flat black case following the blade, bone throat/chape, crimson seam, two strap mounts
  const Ls = L + .045, NS = lod ? 4 : 8;
  const sr = (s, k = 1) => { const w = (half(Math.min(s, .84)) + .013) * k, t = (.02 + .012 * (1 - s)) * k; return [[0, s * Ls + .02, -w], [t * .5, s * Ls + .02, -w * .55], [t * .5, s * Ls + .02, w * .55], [0, s * Ls + .02, w], [-t * .5, s * Ls + .02, w * .55], [-t * .5, s * Ls + .02, -w * .55]]; };
  const R = []; for(let i = 0; i <= NS; i++) R.push(sr(i / NS));
  loft(sh, "obsid", R, true, false);
  const tc = cen(R[NS]); for(let j = 0; j < 6; j++) sh.t("bone", V.add(tc, [0, .03, 0]), R[NS][j], R[NS][(j + 1) % 6]);
  loft(sh, "bone", [sr(0, 1.08), sr(.06, 1.08)], false, false);
  loft(sh, "bone", [sr(.9, 1.06), sr(1, 1.06)], false, false);
  if(!lod){
    for(const sd of [-1, 1]) for(let i = 0; i < 7; i++){
      const a = sr(.08 + i * .115, 1.004), c = sr(.08 + i * .115 + .1, 1.004);
      const P = (R, f) => R[sd > 0 ? 3 : 0].map((v, k) => k === 2 ? v * .97 : k === 0 ? f * .004 : v);
      sh.q("vcore", P(a, 1), P(c, 1), P(c, -1), P(a, -1));
    }
    for(const s of [.22, .58]){ loft(sh, "bone", [sr(s, 1.07), sr(s + .025, 1.07)], false, false); box(sh, "bone", [-.022, s * Ls + .035, 0], [.012, .02, .03], .003); }
  }
  return { blade: bl, sheath: sh, core, L, g };
};


/* ------------------------------------------- Inverted Spear of Heaven (up60) */
// Tapered sweep: a 4-point diamond section along a polyline; w(u) is the width along `up`, h(u) the thickness.
function taper(b, sw, path, wf, hf, up = [1, 0, 0]){
  const n = path.length, rings = path.map((p, i) => {
    const d = V.norm(V.sub(path[Math.min(i + 1, n - 1)], path[Math.max(i - 1, 0)]));
    let s = V.cross(d, up); if(Math.hypot(...s) < 1e-4) s = V.cross(d, [0, 0, 1]); s = V.norm(s);
    const u = V.norm(V.cross(s, d)), k = i / (n - 1), w = wf(k), h = hf(k);
    return [V.add(p, V.mul(s, w)), V.add(p, V.mul(u, h)), V.add(p, V.mul(s, -w)), V.add(p, V.mul(u, -h))];
  });
  loft(b, sw, rings, true, true);
}
// closed loop of a small square section (chain links, pommel ring): centre c, radii ra (along A) and rb (along Bv), section s
function loop(b, sw, c, A, Bv, ra, rb, s, n = 8){
  const P = []; for(let i = 0; i <= n; i++){ const a = i / n * Math.PI * 2; P.push(V.add(c, V.add(V.mul(A, Math.cos(a) * ra), V.mul(Bv, Math.sin(a) * rb)))); }
  sweep(b, sw, P, s, s, false, false, V.cross(A, Bv));
}
const sstep = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
// Inverted Spear of Heaven (legendary): short crimson-black spear. Jagged leaf head with a forked side tine and a
// hooked guard, crimson lacquer shaft with a black cross-wrap grip, ringed pommel and a short hanging chain.
// A thin dark-red emissive seam runs along the cutting edges (flares when a hit nullifies a technique).
// Axis: +Y toward the tip; the head plane is YZ (edges at +-z), thickness along x. Guard at y=0, pommel at y=-g.
B.heavenspear = lod => {
  const L = .36, g = .56, y0 = .035, HL = L - y0, bl = new GB(), sh = new GB();
  const wid = s => s < .28 ? .024 + .026 * sstep(s / .28) : Math.max(.0008, .05 * (1 - Math.pow((s - .28) / .72, 1.35)));
  const saw = s => { if(s < .12 || s > .7) return 0; const u = (s - .12) / .58 * 3 % 1; return u < .72 ? u / .72 : (1 - u) / .28; };
  const thk = s => Math.max(.001, .014 * (1 - .62 * s));
  const head = (N, pts) => {
    const rings = [];
    for(let i = 0; i <= N; i++){
      const s = i / N, y = y0 + s * HL, w = wid(s), ze = w, zs = -w * (1 - .36 * saw(s)), t = thk(s);
      rings.push(pts === 4 ? [[0, y, zs], [t / 2, y, 0], [0, y, ze], [-t / 2, y, 0]]
        : [[0, y, zs], [t / 2, y, zs * .45], [t / 2, y, ze * .45], [0, y, ze], [-t / 2, y, ze * .45], [-t / 2, y, zs * .45]]);
    }
    loft(bl, "tjSteel", rings, true, true);
  };
  if(lod === 2){
    head(3, 4);
    box(bl, "tjSteel", [0, y0 - .01, 0], [.03, .03, .1]);
    box(bl, "tjShaft", [0, -g / 2 - .02, 0], [.032, g - .02, .032]);
    return { blade: bl, sheath: sh, L, g };
  }
  head(lod ? 7 : 16, lod ? 4 : 6);
  // forked side tine: branches off the +z edge, sweeps out and turns back toward the tip
  const ty = s => y0 + s * HL;
  const tine = [[0, ty(.2), .028], [0, ty(.27), .052], [0, ty(.36), .07], [0, ty(.5), .078], [0, ty(.66), .07]];
  taper(bl, "tjSteel", lod ? [tine[0], tine[2], tine[4]] : tine, k => .012 * (1 - k) + .0008, k => .006 * (1 - .8 * k) + .0006);
  // hooked guard: a crescent hook curling down toward the shaft on the spine side, a short wing on the edge side
  const hook = [[0, y0 + .004, -.02], [0, y0 + .008, -.052], [0, y0 - .01, -.082], [0, y0 - .042, -.092], [0, y0 - .07, -.078], [0, y0 - .082, -.058]];
  taper(bl, "tjSteel", lod ? [hook[0], hook[2], hook[3], hook[5]] : hook, k => .013 * (1 - .85 * k) + .0008, k => .008 * (1 - .7 * k) + .0008);
  taper(bl, "tjSteel", [[0, y0, .02], [0, y0 + .006, .046], [0, y0 - .006, .066]], k => .01 * (1 - k) + .0008, k => .007 * (1 - .7 * k) + .0008);
  // socket collar
  lathe(bl, "tjSteel", [[.0, -.075], [.02, -.075], [.023, -.045], [.026, y0 - .006], [.017, y0 + .014], [.0, y0 + .02]], lod ? 6 : 8, [0, 0, 0], 1, Math.PI / 8);
  if(!lod){
    // emissive seam along both faces of the +z edge and the outer edge of the tine
    const N = 14;
    for(const sd of [-1, 1]) for(let i = 0; i < N; i++){
      const sa = .06 + i / N * .86, sb = .06 + (i + 1) / N * .86;
      const P = (s, f) => { const w = wid(s), t = thk(s), z = w - f, x = t / 2 * Math.min(1, f / (w * .55)) + .0007; return [sd * x, ty(s), z]; };
      const q = [P(sa, .0016), P(sb, .0016), P(sb, .0075), P(sa, .0075)];
      sd > 0 ? bl.q("tjedge", q[0], q[1], q[2], q[3]) : bl.q("tjedge", q[0], q[3], q[2], q[1]);
    }
    for(const sd of [-1, 1]) for(let i = 0; i + 1 < tine.length; i++){
      const a = tine[i], c = tine[i + 1], k0 = i / (tine.length - 1), k1 = (i + 1) / (tine.length - 1);
      const x0 = sd * (.006 * (1 - .8 * k0) + .0012), x1 = sd * (.006 * (1 - .8 * k1) + .0012);
      bl.q("tjedge", [x0, a[1], a[2] + .002], [x1, c[1], c[2] + .002], [x1, c[1] - .004, c[2] - .002], [x0, a[1] - .004, a[2] - .002]);
    }
  }
  // shaft
  const ss = ell(.0185, .0185, lod ? 6 : 8, Math.PI / 8);
  loft(bl, "tjShaft", [ringY(ss, -g + .03, 0, 0, .94, .94), ringY(ss, -.07)], false, false);
  // black cross-wrapped grip between two collars
  const gA = -g * .86, gB = -g * .42, nb = lod ? 4 : 8;
  for(let i = 0; i < nb; i++){
    const y = gA + (i + .5) * (gB - gA) / nb, tl = (i % 2 ? 1 : -1) * .42, ws = ell(.021, .021, lod ? 6 : 8, Math.PI / 8), h = (gB - gA) / nb * .36;
    loft(bl, "tjSteel", [ringY(ss, y - h, 0, tl), ringY(ws, y - h, 0, tl), ringY(ws, y + h, 0, tl), ringY(ss, y + h, 0, tl)], false, false);
  }
  for(const y of [gA - .008, gB + .008]) lathe(bl, "tjSteel", [[.019, y - .009], [.0225, y - .006], [.0225, y + .006], [.019, y + .009]], lod ? 6 : 8, [0, 0, 0], 1, Math.PI / 8);
  if(!lod) lathe(bl, "tjedge", [[.0186, -g * .3 - .003], [.0196, -g * .3 - .002], [.0196, -g * .3 + .002], [.0186, -g * .3 + .003]], 8, [0, 0, 0], 1, Math.PI / 8);
  // pommel cap, ring and a short drooping chain
  lathe(bl, "tjSteel", [[.0, -g + .035], [.021, -g + .035], [.025, -g + .01], [.02, -g - .008], [.0, -g - .016]], lod ? 6 : 8, [0, 0, 0], 1, Math.PI / 8);
  loop(bl, "tjSteel", [0, -g - .027, 0], [0, 1, 0], [0, 0, 1], .011, .009, .0055, lod ? 6 : 8);
  const nl = lod ? 3 : 5;
  for(let i = 0; i < nl; i++){
    const c = [0, -g - .052 - i * .028, .004 * i * i], A = [0, 1, 0], Bv = i % 2 ? [1, 0, 0] : [0, 0, 1];
    loop(bl, "tjSteel", c, A, Bv, .016, .008, .0042, lod ? 4 : 8);
  }
  // back-mount clasps (stay on the back strap when the spear is drawn)
  if(!lod) for(const y of [-.33, -.06]) loop(sh, "tjSteel", [0, y, 0], [1, 0, 0], [0, 0, 1], .027, .027, .008, 8);
  else for(const y of [-.33, -.06]) loop(sh, "tjSteel", [0, y, 0], [1, 0, 0], [0, 0, 1], .027, .027, .008, 6);
  return { blade: bl, sheath: sh, L, g, chain: .052 + (nl - 1) * .028 + .016 };
};

/* ---------------------------------------------------------- Hoard Wyrm (up60) */
// A low-poly crimson worm draped over the shoulders, only on a Toji who keeps the spear inside it.
// The path is fitted per body at attach time (torso space) and pushed clear of the torso, head and hips boxes.
function crPath(P, per){
  const out = [], n = P.length;
  for(let i = 0; i < n - 1; i++){
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)];
    for(let j = 0; j < per; j++){
      const t = j / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map(k => .5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  out.push(P[n - 1].slice()); return out;
}
export const WYRM_R = .046;
const wyrmR = u => u > .9 ? WYRM_R * 1.12 * (.86 + .14 * Math.cos((u - .9) / .1 * Math.PI * .5)) : WYRM_R * (.14 + .86 * sstep(u / .3)) * (u > .3 ? 1 : 1);
function wyrmGeo(lod, path){
  const b = new GB(), C = crPath(path, lod ? 3 : 6), n = C.length, sides = lod ? 5 : 7, ridge = lod ? 0 : .1;
  let nrm = null; const rings = [], tan = [];
  for(let i = 0; i < n; i++){
    const t = V.norm(V.sub(C[Math.min(i + 1, n - 1)], C[Math.max(i - 1, 0)])); tan.push(t);
    if(!nrm){ nrm = V.norm(V.cross(t, Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); }
    else { nrm = V.norm(V.sub(nrm, V.mul(t, V.dot(nrm, t)))); }
    const bn = V.cross(nrm, t), u = i / (n - 1), r = wyrmR(u) * (1 + ridge * Math.abs(Math.sin(u * Math.PI * 13)));
    const R = []; for(let j = 0; j < sides; j++){ const a = j / sides * Math.PI * 2; R.push(V.add(C[i], V.add(V.mul(nrm, Math.cos(a) * r), V.mul(bn, Math.sin(a) * r)))); }
    rings.push(R);
  }
  for(let i = 0; i + 1 < n; i++){
    const sw = !lod && Math.floor(i / (n - 1) * 13 * 2) % 2 && i < n - 3 ? "tjSteel" : "tjShaft";
    loft(b, sw, [rings[i], rings[i + 1]], i === 0, false);
  }
  // mouth: dark inner lip ring and recessed throat at the head end (last ring)
  const R = rings[n - 1], c = C[n - 1], tl = tan[n - 1], inner = R.map(p => V.add(c, V.add(V.mul(V.sub(p, c), .58), V.mul(tl, -.012))));
  loft(b, "tjSteel", [R, inner], false, false);
  const th = V.add(c, V.mul(tl, -.03)); for(let j = 0; j < sides; j++) b.t("tjSteel", th, inner[j], inner[(j + 1) % sides]);
  // two small emissive eyes behind the mouth, on the up-facing side
  if(lod < 2){
    const k = n - 1 - (lod ? 1 : 3), p = C[k], t = tan[k]; let up = V.norm(V.sub([0, 1, 0], V.mul(t, t[1]))); const sd = V.norm(V.cross(t, up)), r = wyrmR(k / (n - 1));
    for(const s of [-1, 1]){ const e = V.add(p, V.add(V.mul(up, r * .72), V.mul(sd, s * r * .5))); gem(b, "tjedge", e, .009, .009, .004, .009, 4); }
  }
  return b;
}

B.tj_wyrm = lod => { const r = B.heavenspear(lod); r.sheath = null; return r; }; // the spear as carried inside the wyrm (no back clasps)

/* ------------------------------------------- up72: Mythic swords (Kurogane, Shinkai) */
// Two original katana-class swords with their own silhouettes. Emissive seams use their own FX swatches so the
// Resonance passives (cosmetic) can brighten one player's blade without touching anyone else's.
Object.assign(PAL, {
  krObs:   [.06, .05, .07, .75],  // Kurogane: obsidian black steel
  krGuard: [.10, .07, .08, .55],  // twisted black guard
  krWrap:  [.30, .03, .06, 0],    // dark crimson cord wrap
  krSaya:  [.05, .04, .05, .35],  // black lacquer saya
  skSteel: [.80, .82, .88, .9],   // Shinkai: pale silver steel
  skDark:  [.08, .08, .11, .6],   // silver-black fittings
  skWrap:  [.10, .09, .14, 0],    // dark violet-black wrap
});
Object.assign(FXPAL, { krEdge: [.92, .08, .1], krCrack: [1, .3, .16], skEdge: [.58, .32, 1], skFrag: [.72, .52, 1] });

// Kurogane, Blade of the Fallen (mythical): broad straight-backed obsidian blade with a chisel tip and a notched,
// broken-looking spine; a burning crimson edge seam on both faces and branching red fractures; a guard of twisted
// black prongs; crimson cord wrap; a heavy black saya with a cracked crimson seam at the mouth.
B.sw_kurogane = lod => {
  const L = .86, g = .29, bl = new GB(), sh = new GB(), N = lod ? 10 : 22, sori = .028;
  const curve = s => -sori * s * s;
  const notch = s => (lod ? 0 : ((s > .22 && s < .3) || (s > .5 && s < .55) ? .006 : 0));    // two bites out of the spine
  const sec = s => {
    const w = .064 - .01 * s, t = .019 - .005 * s; let ze = w / 2, zs = -w / 2 + notch(s);
    if(s > .82){ const u = (s - .82) / .18; ze = w / 2 - w * .96 * u; zs = -w / 2 + w * .04 * u * u; }   // chisel tip: straight cut
    return { ze: s >= 1 ? zs + .0006 : ze, zs, t: s >= 1 ? .001 : t, dz: curve(s), sh: .58 };
  };
  if(lod === 2){
    blade(bl, "krObs", L, 3, s => ({ ze: .03 * (1 - s), zs: -.03, t: .014, dz: curve(s) }), 4);
    box(bl, "krGuard", [0, 0, 0], [.09, .014, .11]); box(bl, "krWrap", [0, -g / 2, 0], [.042, g, .05]);
    blade(sh, "krSaya", L + .03, 3, s => ({ ze: .04, zs: -.04, t: .032, dz: curve(s) }), 4);
    return { blade: bl, sheath: sh, L, g };
  }
  blade(bl, "krObs", L, N, sec, 6);
  // crimson edge seam on both faces (thin emissive strip just inside the cutting edge, follows the chisel tip)
  const seg = lod ? 8 : 20;
  for(const sd of [-1, 1]) for(let i = 0; i < seg; i++){
    const P = (s, f) => { const q = sec(s); const z = q.zs + (q.ze - q.zs) * f + q.dz; return [sd * (q.t * .24 + .0014), s * L, z]; };
    const s0 = .04 + i / seg * .94, s1 = .04 + (i + 1) / seg * .94, a = P(s0, .8), c = P(s1, .8), a2 = P(s0, .93), c2 = P(s1, .93);
    sd > 0 ? bl.q("krEdge", a, c, c2, a2) : bl.q("krEdge", a, a2, c2, c);
  }
  if(!lod){ // fractures: branching zig-zags across both faces, toward the spine
    const cracks = [[.12, [[.78, 0], [.6, .03], [.48, .01], [.36, .045]]], [.34, [[.8, 0], [.62, .04], [.5, .02], [.4, .06], [.3, .05]]], [.58, [[.79, 0], [.6, -.02], [.47, .02]]], [.7, [[.78, 0], [.66, .03], [.52, .02]]]];
    for(const sd of [-1, 1]) for(const [s, pts] of cracks){
      const P = pts.map(([f, ds]) => { const q = sec(s + ds); return [sd * (q.t * .25 + .0018), (s + ds) * L, q.zs + (q.ze - q.zs) * f + q.dz]; });
      for(let i = 0; i + 1 < P.length; i++){ const a = P[i], c = P[i + 1], w = [0, .0028, 0]; sd > 0 ? bl.q("krCrack", a, c, V.add(c, w), V.add(a, w)) : bl.q("krCrack", a, V.add(a, w), V.add(c, w), c); }
    }
  }
  // habaki
  lathe(bl, "krGuard", [[0, .002], [.022, .002], [.022, .04], [0, .04]], 6, [0, 0, 0], 1.8, Math.PI / 6);
  // twisted guard: a small dark plate plus four prongs that spiral back toward the grip
  plate(bl, "krGuard", ell(.04, .05, lod ? 6 : 10, Math.PI / 4), -.008, .008, lod ? 0 : .002);
  const nP = lod ? 2 : 4;
  for(let k = 0; k < nP; k++){
    const a0 = (k / nP) * Math.PI * 2 + Math.PI / 4, path = [];
    for(let i = 0; i <= (lod ? 3 : 7); i++){ const u = i / (lod ? 3 : 7), a = a0 + u * 1.5, r = .03 + .075 * Math.sin(u * Math.PI * .85); path.push([Math.cos(a) * r, -.004 - u * .05 + Math.sin(u * 3.1) * .01, Math.sin(a) * r * 1.2]); }
    taper(bl, "krGuard", path, u => .007 * (1 - u * .7), u => .005 * (1 - u * .6), [0, 1, 0]);
  }
  // grip: obsidian core, crimson cord wrap (crossed bands), black pommel with a crimson cap
  const gs = ell(.02, .026, 8, Math.PI / 8);
  loft(bl, "krObs", [ringY(gs, -.012), ringY(gs, -g + .022, 0, 0, .94, .94)], false, false);
  lathe(bl, "krGuard", [[0, -.012], [.024, -.012], [.024, -.03], [0, -.03]], 8, [0, 0, 0], 1.3, Math.PI / 8);
  lathe(bl, "krGuard", [[.024, -g + .034], [.026, -g + .014], [.02, -g], [0, -g - .01]], 8, [0, 0, 0], 1.25, Math.PI / 8);
  const nb = lod ? 4 : 10;
  for(let i = 0; i < nb; i++){ const y = -.044 - i * (g - .085) / (nb - 1), tl = (i % 2 ? 1 : -1) * .5, ws = ell(.0225, .0285, 8, Math.PI / 8); loft(bl, "krWrap", [ringY(gs, y - .008, 0, tl), ringY(ws, y - .008, 0, tl), ringY(ws, y + .008, 0, tl), ringY(gs, y + .008, 0, tl)], false, false); }
  if(!lod) gem(bl, "krEdge", [0, -g - .01, 0], .009, .009, 0, -.012, 4);
  // saya: broad lens section, black lacquer, a crimson crack seam near the mouth and two dark bands
  const NS = lod ? 8 : 16, Ls = L + .04;
  const ssec = s => { const q = sec(Math.min(s * Ls / L, .985)); return { c: q.dz + (q.ze + q.zs) / 2 * .3, w: .043 - .008 * s, t: .02 - .002 * s }; };
  const sring = (s, k = 1) => { const q = ssec(s); return ell(q.t * k, q.w * k, lod ? 6 : 8).map(([x, z]) => [x, s * Ls + .02, z + q.c]); };
  const R = []; for(let i = 0; i <= NS; i++) R.push(sring(i / NS)); loft(sh, "krSaya", R, true, false);
  const tipC = cen(R[NS]); for(let j = 0; j < R[NS].length; j++) sh.t("krGuard", V.add(tipC, [0, .016, 0]), R[NS][j], R[NS][(j + 1) % R[NS].length]);
  const band = (s, h, sw, k = 1.1) => { const a = sring(s, k), c = sring(Math.min(1, s + h / Ls), k); loft(sh, sw, [a, c], false, false); };
  band(0, .03, "krGuard"); band(.92, .06, "krGuard", 1.08);
  if(!lod){ band(.4, .016, "krGuard"); band(.66, .016, "krGuard");
    for(const sd of [-1, 1]){ const P = [[.03, 0], [.09, .008], [.14, -.006], [.2, .01], [.26, 0]].map(([s, dz]) => { const q = ssec(s); return [sd * (q.t * 1.02), s * Ls + .02, q.c + dz]; }); for(let i = 0; i + 1 < P.length; i++){ const a = P[i], c = P[i + 1], w = [0, 0, .004]; sd > 0 ? sh.q("krCrack", a, c, V.add(c, w), V.add(a, w)) : sh.q("krCrack", a, V.add(a, w), V.add(c, w), c); } }
  }
  return { blade: bl, sheath: sh, L, g };
};

// Shinkai, The Hollow Edge (mythical): slim silver-black katana whose blade is two rails, spine and edge, with an open
// window between them (the "hollow"), bridged three times; violet fractures inside the window; a broken ring guard of
// three arcs; dark wrap; slim silver-black saya with a violet seam. Floating violet fragments orbit the drawn blade (core).
B.sw_shinkai = lod => {
  const L = .82, g = .26, bl = new GB(), sh = new GB(), co = new GB(), N = lod ? 10 : 22, sori = .02;
  const curve = s => -sori * s * s, W = s => .046 - .012 * s;
  const tipK = s => (s > .88 ? 1 - Math.pow((s - .88) / .12, 1.5) * .98 : 1);
  if(lod === 2){
    blade(bl, "skSteel", L, 3, s => ({ ze: .022 * (1 - s), zs: -.022, t: .01, dz: curve(s) }), 4);
    box(bl, "skDark", [0, 0, 0], [.012, .012, .1]); box(bl, "skWrap", [0, -g / 2, 0], [.036, g, .044]);
    blade(sh, "skDark", L + .03, 3, s => ({ ze: .032, zs: -.032, t: .026, dz: curve(s) }), 4);
    return { blade: bl, sheath: sh, L, g };
  }
  const win = s => s > .14 && s < .84;   // the hollow
  const spine = s => { const w = W(s) * tipK(s), zs = -W(s) / 2, ze = win(s) ? zs + W(s) * .3 : zs + w; return { zs, ze: s >= 1 ? zs + .0005 : ze, t: (s >= 1 ? .0008 : .013 - .003 * s), dz: curve(s), sh: .5 }; };
  const edge = s => { const zs0 = -W(s) / 2, ze = zs0 + W(s) * tipK(s), zs = win(s) ? ze - W(s) * .32 : zs0; return { zs, ze: s >= 1 ? zs + .0005 : ze, t: (s >= 1 ? .0008 : .011 - .003 * s), dz: curve(s), sh: .6 }; };
  blade(bl, "skSteel", L, N, spine, 6); blade(bl, "skSteel", L, N, edge, 6);
  // bridges across the window
  for(const s of [.32, .52, .7]){ const a = spine(s), b = edge(s); box(bl, "skDark", [0, s * L, (a.ze + b.zs) / 2 + a.dz], [a.t * .8, .012, Math.max(.004, b.zs - a.ze + .004)]); }
  // violet fractures along the inner edge of the edge rail (both faces) and a seam along the spine rail
  const seg = lod ? 8 : 18;
  for(const sd of [-1, 1]) for(let i = 0; i < seg; i++){
    const s0 = .16 + i / seg * .66, s1 = .16 + (i + 1) / seg * .66, jit = !lod && i % 3 === 1 ? .0035 : 0;
    const P = (s, f, j = 0) => { const q = edge(s); return [sd * (q.t * .3 + .0012), s * L, q.zs + (q.ze - q.zs) * f + q.dz + j]; };
    const a = P(s0, .12), c = P(s1, .12, jit), a2 = P(s0, .36), c2 = P(s1, .36, jit);
    sd > 0 ? bl.q("skEdge", a, c, c2, a2) : bl.q("skEdge", a, a2, c2, c);
  }
  // habaki + broken ring guard (three arcs, gaps between them)
  lathe(bl, "skDark", [[0, .002], [.018, .002], [.018, .034], [0, .034]], 6, [0, 0, 0], 1.7, Math.PI / 6);
  plate(bl, "skDark", ell(.03, .036, lod ? 6 : 10), -.006, .006);
  const arcs = lod ? [[.2, 1.9], [2.4, 4.0], [4.5, 5.9]] : [[.15, 1.75], [2.2, 3.85], [4.35, 5.95]];
  for(const [a0, a1] of arcs){ const P = []; const n = lod ? 4 : 8; for(let i = 0; i <= n; i++){ const a = a0 + (a1 - a0) * i / n; P.push([Math.cos(a) * .066, (i % 2 && !lod ? .002 : 0), Math.sin(a) * .074]); } sweep(bl, "skDark", P, .011, .012, true, true, [0, 1, 0]); }
  for(const a of [.9, 3.0, 5.15]) box(bl, "skDark", [Math.cos(a) * .045, 0, Math.sin(a) * .05], [.026, .008, .008]);
  // grip: dark wrap, silver fittings
  const gs = ell(.0175, .023, 8, Math.PI / 8);
  loft(bl, "skDark", [ringY(gs, -.012), ringY(gs, -g + .02, 0, 0, .95, .95)], false, false);
  lathe(bl, "skSteel", [[0, -.01], [.02, -.01], [.02, -.026], [0, -.026]], 8, [0, 0, 0], 1.3, Math.PI / 8);
  lathe(bl, "skSteel", [[.02, -g + .028], [.021, -g + .01], [.015, -g], [0, -g - .006]], 8, [0, 0, 0], 1.25, Math.PI / 8);
  const nb = lod ? 4 : 9;
  for(let i = 0; i < nb; i++){ const y = -.04 - i * (g - .075) / (nb - 1), tl = (i % 2 ? 1 : -1) * .38, ws = ell(.0195, .0255, 8, Math.PI / 8); loft(bl, "skWrap", [ringY(gs, y - .007, 0, tl), ringY(ws, y - .007, 0, tl), ringY(ws, y + .007, 0, tl), ringY(gs, y + .007, 0, tl)], false, false); }
  // floating fragments (core group, orbits the blade while drawn; hidden in the sheath and on far players)
  if(!lod) for(let i = 0; i < 6; i++){ const a = i * 1.05, r = .075 + (i % 2) * .02, y = (i - 2.5) * .11; gem(co, "skFrag", [Math.cos(a) * r, y, Math.sin(a) * r], .007, .007, .01, .014, 3, a); }
  // saya: slim, silver-black, violet seam along the back
  const NS = lod ? 8 : 16, Ls = L + .035;
  const ssec = s => { const q = edge(Math.min(s * Ls / L, .985)); return { c: q.dz, w: .031 - .005 * s, t: .016 - .002 * s }; };
  const sring = (s, k = 1) => { const q = ssec(s); return ell(q.t * k, q.w * k, lod ? 6 : 8).map(([x, z]) => [x, s * Ls + .02, z + q.c]); };
  const R = []; for(let i = 0; i <= NS; i++) R.push(sring(i / NS)); loft(sh, "skDark", R, true, false);
  const tipC = cen(R[NS]); for(let j = 0; j < R[NS].length; j++) sh.t("skSteel", V.add(tipC, [0, .012, 0]), R[NS][j], R[NS][(j + 1) % R[NS].length]);
  const band = (s, h, k = 1.1) => { const a = sring(s, k), c = sring(Math.min(1, s + h / Ls), k); loft(sh, "skSteel", [a, c], false, false); };
  band(0, .024); band(.95, .04, 1.06);
  if(!lod){ band(.5, .01); for(let i = 0; i < 12; i++){ const s0 = .06 + i * .07, s1 = s0 + .05, q0 = ssec(s0), q1 = ssec(s1), a = [0, s0 * Ls + .02, q0.c - q0.w * 1.01], c = [0, s1 * Ls + .02, q1.c - q1.w * 1.01], w = [.004, 0, 0]; sh.q("skEdge", V.sub(a, w), V.sub(c, w), V.add(c, w), V.add(a, w)); } }
  return { blade: bl, sheath: sh, core: lod ? null : co, L, g };
};

/* ---------------------------------------------------------- up75: shop swords */
// Six original shop swords from one parametric builder: blade (curve, width, fuller, edge inlay), habaki, tsuba
// (round / square / flower / crescent / crown), wrapped grip with fuchi + kashira (+ ring), lacquered saya with bands.
Object.assign(PAL, {
  uxAsh: [.66, .67, .70, .85], uxBlk: [.07, .07, .08, 0], uxTeal: [.10, .36, .40, 0], uxSilv: [.84, .86, .90, .9], uxPale: [.80, .76, .68, 0],
  uxEmber: [.86, .34, .08, .3], uxBrass: [.72, .54, .26, .8], uxStorm: [.34, .36, .44, .85], uxNavy: [.07, .09, .20, 0], uxIvory: [.88, .84, .74, .3],
  uxCrim: [.42, .06, .06, 0], uxGrey: [.30, .30, .33, 0], uxBlkSt: [.10, .10, .12, .75], uxGold: [.90, .70, .30, .9],
});
const UX75 = {
  sw_ashreed:   { q: .25, L: .70, g: .25, sori: 0,    w: .046, t: .015, bl: "uxAsh",   fit: "steel",  wrap: "uxBlk",  ray: "uxGrey",  saya: "uxBlk",   tsuba: "square", bands: 1 },
  sw_tidecut:   { q: .5, L: .74, g: .26, sori: .035, w: .05,  t: .016, bl: "steel",   fit: "uxBrass", wrap: "uxTeal", ray: "uxPale", saya: "uxNavy",  tsuba: "wave", bands: 2 },
  sw_emberfang: { q: .8, L: .74, g: .26, sori: .05,  w: .062, t: .017, bl: "uxStorm", fit: "uxBrass", wrap: "uxCrim", ray: "uxBlk", saya: "uxCrim", tsuba: "flower", bands: 2, inlay: "uxEmber" },
  sw_moonveil:  { q: .8, L: .84, g: .28, sori: .055, w: .044, t: .014, bl: "uxSilv",  fit: "uxSilv", wrap: "uxPale", ray: "uxSilv", saya: "uxNavy", tsuba: "crescent", bands: 3, fuller: 1 },
  sw_stormwake: { L: .86, g: .29, sori: .045, w: .052, t: .016, bl: "uxStorm", fit: "uxGold", wrap: "uxNavy", ray: "uxSilv", saya: "uxNavy", tsuba: "round", bands: 3, inlay: "uxGold", fuller: 1 },
  sw_hollowcrown: { L: .82, g: .29, sori: .04, w: .056, t: .017, bl: "uxBlkSt", fit: "uxGold", wrap: "uxBlk", ray: "uxIvory", saya: "uxIvory", tsuba: "crown", bands: 4, inlay: "uxGold", ring: 1 },
};
function uxTsuba(kind, n){
  const P = [];
  for(let i = 0; i < n; i++){
    const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    let r = 1;
    if(kind === "square"){ r = 1 / Math.max(Math.abs(c), Math.abs(s)) * .86; r = Math.min(r, 1.18); }
    else if(kind === "flower") r = .9 + .14 * Math.cos(a * 5);
    else if(kind === "wave") r = .95 + .06 * Math.sin(a * 8);
    else if(kind === "crescent") r = .95 + (s < 0 ? .22 * -s : 0);
    else if(kind === "crown") r = .92 + .16 * Math.pow(Math.max(0, Math.cos(a * 4)), 3);
    P.push([c * .06 * r, s * .072 * r]);
  }
  return P;
}
function uxSword(lod, S){
  const L = S.L, g = S.g, bl = new GB(), sh = new GB(), q = S.q || 1, sori = S.sori;
  const N = lod ? (q < 1 ? 4 : 6) : Math.round(8 + 8 * q), TS = lod ? (q < 1 ? 8 : 10) : Math.round(12 + 12 * q), GS = lod || q < 1 ? 6 : 8;
  const curve = s => -sori * s * s;
  const sec = s => {
    const w = S.w - S.w * .22 * s, t = S.t - S.t * .25 * s; let ze = w / 2, zs = -w / 2;
    if(s > .86){ const u = (s - .86) / .14; ze = w / 2 - (w * .98) * Math.pow(u, 1.7); zs = -w / 2 + w * .02 * u; }
    return { ze: s >= 1 ? zs + .0005 : ze, zs, t: s >= 1 ? .0008 : t, dz: curve(s), sh: .6, fl: S.fuller ? 1 : 0 };
  };
  if(lod === 2){
    blade(bl, S.bl, L, 3, s => ({ ze: S.w * .45 * (1 - s), zs: -S.w * .47, t: .012, dz: curve(s) }), 4);
    box(bl, S.fit, [0, 0, 0], [.07, .012, .09]); box(bl, S.wrap, [0, -g / 2, 0], [.04, g, .05]);
    blade(sh, S.saya, L + .03, 3, s => ({ ze: .035, zs: -.035, t: .03, dz: curve(s) }), 4);
    return { blade: bl, sheath: sh, L, g };
  }
  blade(bl, S.bl, L, N, sec, S.fuller && !lod ? 8 : (lod && q < 1 ? 4 : 6));
  if(S.inlay && !lod){
    for(const sd of [-1, 1]) for(let i = 1; i < 11; i++){
      const s0 = .06 + (i - 1) / 10 * .74, s1 = .06 + i / 10 * .74, P = s => { const q = sec(s); const z = q.zs + (q.ze - q.zs) * .8 + q.dz; return [sd * (q.t * .22 + .0016), s * L, z]; };
      const a = P(s0), c = P(s1), o = [0, 0, .0032];
      sd > 0 ? bl.q(S.inlay, a, c, V.add(c, o), V.add(a, o)) : bl.q(S.inlay, a, V.add(a, o), V.add(c, o), c);
    }
  }
  lathe(bl, S.fit, [[0, .002], [.019, .002], [.019, .034], [0, .034]], lod ? 4 : 6, [0, 0, 0], 1.75, Math.PI / 6);
  plate(bl, S.fit, uxTsuba(S.tsuba, TS), -.009, .009, lod || q < 1 ? 0 : .003);
  if(!lod && q >= 1) for(const y of [[.009, .0115], [-.0115, -.009]]) plate(bl, S.wrap, uxTsuba(S.tsuba, 16).map(([x, z]) => [x * .74, z * .74]), y[0], y[1]);
  const gs = ell(.0185, .025, GS, Math.PI / 8);
  loft(bl, S.ray, [ringY(gs, -.012), ringY(gs, -g + .02, 0, 0, .96, .96)], false, false);
  const lite = lod && q < .6;   // common / uncommon far LOD: boxes for the fittings, no wrap bands
  if(lite){ box(bl, S.fit, [0, -.02, 0], [.044, .02, .056]); box(bl, S.fit, [0, -g + .01, 0], [.044, .022, .056]); }
  else {
    lathe(bl, S.fit, [[0, -.01], [.021, -.01], [.022, -.03], [0, -.03]], GS, [0, 0, 0], 1.3, Math.PI / 8);
    lathe(bl, S.fit, [[.022, -g + .03], [.023, -g + .012], [.017, -g], [0, -g - .006]], GS, [0, 0, 0], 1.25, Math.PI / 8);
  }
  const n = lite ? 0 : lod ? (q < 1 ? 2 : 3) : Math.round(5 + 4 * q);
  for(let i = 0; i < n; i++){
    const y = -.042 - i * (g - .08) / (n - 1), tl = (i % 2 ? 1 : -1) * .42, ws = ell(.0205, .0275, GS, Math.PI / 8);
    loft(bl, S.wrap, lod || q < 1 ? [ringY(ws, y - .008, 0, tl), ringY(ws, y + .008, 0, tl)] : [ringY(gs, y - .007, 0, tl), ringY(ws, y - .007, 0, tl), ringY(ws, y + .007, 0, tl), ringY(gs, y + .007, 0, tl)], !!lod || q < 1, !!lod || q < 1);
  }
  if(S.ring && !lod){ const rp = []; for(let i = 0; i <= 10; i++){ const a = i / 10 * Math.PI * 2; rp.push([0, -g - .02 + Math.sin(a) * .013, Math.cos(a) * .013]); } sweep(bl, S.fit, rp, .004, .004, false, false, [1, 0, 0]); }
  const NS = lod ? (q < 1 ? 4 : 6) : Math.round(6 + 8 * q), Ls = L + .035;
  const ssec = s => { const qq = sec(Math.min(s * Ls / L, .985)); const w2 = S.w * .7 - .006 * s; return { c: qq.dz + (qq.ze + qq.zs) / 2 * .3, w: w2, t: .0175 - .002 * s }; };
  const sring = (s, k = 1) => { const qs = ssec(s); return ell(qs.t * k, qs.w * k, lod || q < 1 ? 6 : 8).map(([x, z]) => [x, s * Ls + .02, z + qs.c]); };
  const R = []; for(let i = 0; i <= NS; i++) R.push(sring(i / NS));
  loft(sh, S.saya, R, true, false);
  const tipC = cen(R[NS]); for(let j = 0; j < R[NS].length; j++) sh.t(S.fit, V.add(tipC, [0, .012, 0]), R[NS][j], R[NS][(j + 1) % R[NS].length]);
  const band = (s, h, k = 1.12) => loft(sh, S.fit, [sring(s, k), sring(Math.min(1, s + h / Ls), k)], false, false);
  band(0, .028); band(.94, .05, 1.08);
  if(!lod && q >= 1) for(let i = 0; i < S.bands; i++) band(.22 + i * .18, .012, 1.1);
  return { blade: bl, sheath: sh, L, g };
}
for(const id of Object.keys(UX75)) B[id] = lod => uxSword(lod, UX75[id]);


/* ------------------------------------------------------------ up99: reaper scythes, Cinderrift, Gravehook pair */
// Original designs (no borrowed silhouettes, numerals or emblems). Same kit and palette rules as everything above:
// raw triangles per swatch, shared materials (matFor caches by colour; FX swatches are one material each).
//   sy_nightknell / sy_duskknell: reaper scythe on the spear path (back mount, own motion set). Long lacquered pole,
//     jagged sweeping blade (+X from the head, curving down toward the butt, edge on the concave side), brass head cap
//     with a ringed finial and two short hanging chains, our emblem (an eight-ray toll star cradled by a crescent) on
//     both faces, a faint glowing seam along the edge. Axis: +Y up the pole, head cap at y=0, butt at y=-g.
//   sw_cinderrift: long dark-steel blade (katana path, left hip) with red glowing gem sockets in a jagged guard and
//     glowing red crack veins along both faces. Emissive swatches are bright and static (bloom-friendly).
//   dw_gravehook: twin hooked blades with a glowing red core and veins, one per hand (sword path + R.twin), crossed
//     on the back when stowed. Blade along +Y, edge +z, the hook curls back toward the spine at the tip.
Object.assign(PAL, {
  // readability pass: solid mid-tone colours that hold up against dark scenes (no near-black blades)
  s9Pole: [.34, .18, .50, 0], s9PoleR: [.56, .24, .32, 0], s9Wrap: [.12, .08, .16, 0], s9WrapR: [.26, .09, .12, 0],
  s9Brass: [.94, .72, .32, .85], s9RoseG: [.95, .66, .54, .85], s9Blade: [.50, .36, .80, .5], s9BladeR: [.90, .58, .66, .5],
  cfSteel: [.31, .30, .35, .85], cfIron: [.30, .25, .26, .7], cfSaya: [.10, .04, .05, 0], cfBand: [.55, .09, .10, .3], cfWrap: [.42, .06, .07, 0],
  cfEdge: [.90, .90, .95, .95],
  ghSteel: [.38, .36, .41, .85], ghGrip: [.12, .09, .09, 0], ghFit: [.52, .44, .42, .8], ghStrap: [.26, .16, .11, 0],
});
Object.assign(FXPAL, { s9GlowV: [.70, .40, 1], s9GlowR: [1, .45, .62], cfGem: [1, .12, .10], cfVein: [1, .24, .08], ghCore: [1, .10, .10] });
const FXI99 = { cfGem: 2.6, cfVein: 2.4, ghCore: 2.6, s9GlowV: 1.4, s9GlowR: 1.4 };   // static bright glow (no pulse); the scythe seams keep the slow pulse
// point on the face of a diamond / 6-point blade section: u in [-1, 1] from the centre ridge toward the spine (<0) or
// the edge (>0), sd = which face (+-x of the section frame), raised a hair above the surface
function face99(q, u, sd, lift = .0012){
  const M = V.add(q.sp, V.mul(V.sub(q.ed, q.sp), q.mk || .4)), tgt = u >= 0 ? q.ed : q.sp, k = Math.abs(u);
  const p = V.add(M, V.mul(V.sub(tgt, M), k));
  let x = q.t / 2 * (1 - k);
  if(u < 0 && q.xk){ const K = q.xk; for(let i = 1; i < K.length; i++) if(k <= K[i][0]){ const a = K[i - 1], c = K[i], f = (k - a[0]) / Math.max(1e-6, c[0] - a[0]); x = (a[1] + (c[1] - a[1]) * f) * q.t; break; } }
  return V.add(p, V.mul(q.x, sd * (x + lift)));
}
// a glowing strip on a blade face between two (s, u) points, width ww along the blade normal
function vein99(b, sw, S, a, c, ww, sd, n = 4){
  const P = [];
  for(let i = 0; i <= n; i++){ const k = i / n; P.push([a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k]); }
  for(let i = 0; i < n; i++){
    const [s0, u0] = P[i], [s1, u1] = P[i + 1], q0 = S(s0), q1 = S(s1), h0 = ww / Math.max(.004, q0.w), h1 = ww / Math.max(.004, q1.w);
    const A = face99(q0, u0 - h0, sd), Bp = face99(q1, u1 - h1, sd), Cp = face99(q1, u1 + h1, sd), D = face99(q0, u0 + h0, sd);
    sd > 0 ? b.q(sw, A, Bp, Cp, D) : b.q(sw, A, D, Cp, Bp);
  }
}
// section ring for a centre-line blade: q = { c, n (toward the edge), x (thickness axis), w, t }
function sec99(c, n, x, w, t, sk = .38){
  const sp = V.add(c, V.mul(n, -w * sk)), ed = V.add(c, V.mul(n, w * (1 - sk)));
  return { c, n, x, w, t, sp, ed, mk: .4, xk: [[0, .5], [.7, .35], [1, 0]] };
}
function ring99(q, pts){
  const M = V.add(q.sp, V.mul(V.sub(q.ed, q.sp), q.mk)), X = V.mul(q.x, q.t / 2);
  if(pts === 4) return [q.sp, V.add(M, X), q.ed, V.sub(M, X)];
  const S2 = V.add(q.sp, V.mul(V.sub(M, q.sp), .3));
  return [q.sp, V.add(S2, V.mul(X, .7)), V.add(M, X), q.ed, V.sub(M, X), V.sub(S2, V.mul(X, .7))];
}

/* ---- reaper scythes */
const SCY99 = {
  sy_nightknell: { pole: "s9Pole", wrap: "s9Wrap", brass: "s9Brass", blade: "s9Blade", glow: "s9GlowV" },
  sy_duskknell:  { pole: "s9PoleR", wrap: "s9WrapR", brass: "s9RoseG", blade: "s9BladeR", glow: "s9GlowR" },
};
const SCY_G = 1.55, SCY_BL = .80;   // ~1.8 m overall with the head: as tall as the character
// blade centre line in the XY plane (thickness along z): leaves the head at +X and sweeps down toward the butt
function scyPath(s){ return [.045 + SCY_BL * s, .07 - .40 * Math.pow(s, 1.75) + .07 * Math.sin(s * Math.PI) * (1 - s)]; }
function scySec(s){
  const e = 1e-3, a = scyPath(Math.max(0, s - e)), c = scyPath(Math.min(1, s + e)), t = V.norm([c[0] - a[0], c[1] - a[1], 0]);
  const n = [t[1], -t[0], 0];   // concave side (toward the pole / down): the cutting edge
  const p = scyPath(s), w = .016 + .15 * Math.pow(1 - s, .8) * (s < .06 ? .55 + .45 * s / .06 : 1);
  const teeth = s > .1 && s < .78 ? (frac99(s * 5.2) < .7 ? frac99(s * 5.2) / .7 : (1 - frac99(s * 5.2)) / .3) : 0;   // jagged spine
  const q = sec99([p[0], p[1], 0], n, [0, 0, 1], w, Math.max(.003, .024 * (1 - .7 * s)), .36);
  q.sp = V.add(q.sp, V.mul(n, -.028 * teeth * (1 - s)));
  q.w = w + .028 * teeth * (1 - s); return q;
}
const frac99 = x => x - Math.floor(x);
function scythe99(lod, P){
  const bl = new GB(), sh = new GB(), g = SCY_G, lo = lod > 0, N = lod === 2 ? 4 : lo ? 6 : 8, K = 1.3;   // K: head / pole fittings scale
  const H = pts => pts.map(([r, y]) => [r * K, y * K]), PR = .024;
  // pole + butt
  const ps = ell(PR, PR, N, Math.PI / 8);
  loft(bl, P.pole, [ringY(ps, -g + .06, 0, 0, .9, .9), ringY(ps, -.09)], false, false);
  lathe(bl, P.brass, [[0, -g - .11], [.01, -g - .06], [.027, -g + .01], [.03, -g + .06], [.025, -g + .08]], N, [0, 0, 0], 1, Math.PI / 8);
  if(lod === 2){
    lathe(bl, P.brass, H([[.024, -.07], [.03, .0], [.03, .05], [0, .1]]), 4);
    const R = []; for(let i = 0; i <= 3; i++) R.push(ring99(scySec(i / 3 * .97), 4)); loft(bl, P.blade, R, true, true);
    return { blade: bl, sheath: sh, L: .13, g, tip: [[.045 + SCY_BL * .97, scyPath(.97)[1], 0], [.25, scyPath(.27)[1], 0]] };
  }
  // two grip wraps (lower = the right hand, upper = the left hand) between brass collars
  const WR = PR + .004;
  for(const [a, c, nb] of [[-g * .8, -g * .62, lo ? 1 : 5], [-g * .5, -g * .32, lo ? 1 : 5]]){
    for(let i = 0; i < nb; i++){
      const y = a + (i + .5) * (c - a) / nb, h = (c - a) / nb * .36, tl = (i % 2 ? 1 : -1) * .38, ws = ell(WR, WR, N, Math.PI / 8);
      loft(bl, P.wrap, [ringY(ps, y - h, 0, tl), ringY(ws, y - h, 0, tl), ringY(ws, y + h, 0, tl), ringY(ps, y + h, 0, tl)], false, false);
    }
    for(const y of [a - .01, c + .01]) lathe(bl, P.brass, [[PR, y - .01], [PR + .006, y - .006], [PR + .006, y + .006], [PR, y + .01]], N, [0, 0, 0], 1, Math.PI / 8);
  }
  // brass head: socket, cap, ringed finial
  lathe(bl, P.brass, H([[.019, -.13], [.024, -.12], [.026, -.06], [.034, -.03], [.036, .0], [.032, .03], [.022, .06], [.014, .075], [.0, .085]]), lo ? 6 : 10, [0, 0, 0], 1, Math.PI / 10);
  lathe(bl, P.brass, H([[.0, .09], [.009, .1], [.006, .135], [.0, .15]]), lo ? 4 : 6);
  loop(bl, P.brass, [0, .118 * K, 0], [0, 1, 0], [1, 0, 0], .016 * K, .009 * K, .0045 * K, lo ? 6 : 8);
  // back spike (counterweight) on the -X side
  taper(bl, P.brass, [[-.03 * K, .0, 0], [-.07 * K, -.01 * K, 0], [-.11 * K, -.035 * K, 0]], k => (.013 * (1 - k) + .001) * K, k => (.008 * (1 - .8 * k) + .0008) * K, [0, 0, 1]);
  // two short chains hanging from the cap rim
  const nl = lo ? 1 : 4;
  for(const zc of [.04, -.04]){
    loop(bl, P.brass, [-.034, -.045, zc], [0, 1, 0], [0, 0, 1], .01, .008, .0045, lo ? 4 : 6);
    for(let i = 0; i < nl; i++){ const c = [-.036 - i * .002, -.072 - i * .027, zc * (1 + i * .12)]; loop(bl, P.brass, c, [0, 1, 0], i % 2 ? [0, 0, 1] : [1, 0, 0], .014, .008, .004, lo ? 4 : 6); }
  }
  // blade (solid, thick enough to read edge-on)
  const NB = lo ? 6 : 20, R = [];
  for(let i = 0; i <= NB; i++) R.push(ring99(scySec(i / NB * .985), lo ? 4 : 6));
  loft(bl, P.blade, R, true, true);
  // a brass clamp where the blade meets the head
  box(bl, P.brass, [.055, .06, 0], [.055, .08, .046], lo ? 0 : .007);
  // the emblem on both faces of the head: an eight-ray toll star cradled by a crescent
  const star = []; for(let i = 0; i < 16; i++){ const a = i / 16 * Math.PI * 2, r = (i % 2 ? .012 : .027) * K; star.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const cres = []; const nc = lo ? 6 : 10;
  for(let i = 0; i <= nc; i++){ const a = Math.PI * (1.15 + .7 * i / nc); cres.push([Math.cos(a) * .036 * K, Math.sin(a) * .036 * K]); }
  for(let i = nc; i >= 0; i--){ const a = Math.PI * (1.2 + .6 * i / nc); cres.push([Math.cos(a) * .029 * K, (Math.sin(a) * .029 - .004) * K]); }
  for(const sd of [-1, 1]){
    const xf = ([x, y, z]) => [x, z + .013, sd * (.036 * K + y)];   // plate in the XY plane, thin along z, on the cap's side
    plate(bl, P.brass, star, -.002, .002, 0, xf);
    if(!lo) plate(bl, P.glow, cres.map(([x, y]) => [x, y + .004]), -.0015, .0015, 0, ([x, y, z]) => [x, z + .008, sd * (.0395 * K + y)]);
  }
  // glowing seam just inside the cutting edge, both faces
  for(const sd of [-1, 1]) vein99(bl, P.glow, scySec, [.05, .78], [.95, .7], .006, sd, lo ? 2 : 6);
  // back strap clasps (stay on the back when drawn)
  for(const y of [-1.05, -.45]) loop(sh, P.wrap, [0, y, 0], [1, 0, 0], [0, 0, 1], .033, .033, .01, lo ? 6 : 8);
  return { blade: bl, sheath: sh, L: .13, g, tip: [[.045 + SCY_BL * .97, scyPath(.97)[1], 0], [.25, scyPath(.27)[1], 0]] };
}
for(const id of Object.keys(SCY99)) B[id] = lod => scythe99(lod, SCY99[id]);
// back mount for the scythe: head behind the right shoulder (blade out to the right, flat on the back), pole down to
// the left thigh, clear of the head and the hips; measured on this body like spearMount
function scyMount(model, f){
  const k2 = f.k2, tb = f.box.torso, hb = boxIn(model, "head", f.box.head), pb = boxIn(model, "hips", f.box.hips);
  const dir = V.norm([.3, .954, 0]), top = tb ? tb.max.y : f.torsoTop;   // +Y of the scythe = head end: up and to the right
  const yH = Math.min(top - .1, hb ? hb.min.y - .17 : top - .16);
  const back = Math.min(tb ? tb.min.z : f.torsoZ0, pb ? pb.min.z : f.hipZ0, f.hipZ0) - .04;
  const pos = [.17, yH, back];
  return { kind: "back", bone: "torso", pos, q: basis(dir, [0, 0, 1]), hidden: false, grab: V.add(pos, V.mul(dir, -SCY_G * .7 * k2)) };
}
const SK = (t, a, b, c, d, x = {}) => ({ t, a, b, c, d, ...x });
// scythe basics: two-handed reaping sweeps. Each key names where the RIGHT hand goes (h: across the torso width, height,
// ahead of the chest) and where the pole points (d); the right arm is solved for that hand point once per body (cached
// on the fit), so the hands stay in front of the body on every build and the left hand can keep hold of the pole
const SKH = (t, h, d, x = {}) => ({ t, h, d: V.norm(d), ...x });
const SREC = t => SKH(t, [.22, .14, .14], [.22, .93, .3]);
export const SCY_MOVES = {
  light1: { dur: .34, tr: [[.03, .18]], keys: [SKH(0, [.6, .4, .12], [.8, .5, .3], { tw: .45 }), SKH(.1, [-.05, .28, .3], [-.5, .25, .83], { tw: -.35, hit: 1 }), SKH(.2, [-.1, .26, .28], [-.6, .25, .76], { tw: -.4 }), { ...SREC(.34), tw: 0 }] },
  light2: { dur: .34, tr: [[.02, .17]], keys: [SKH(0, [-.05, .4, .22], [-.45, .72, .52], { tw: -.3 }), SKH(.1, [.55, .3, .26], [.82, .25, .5], { tw: .35, hit: 1 }), SKH(.2, [.6, .28, .24], [.85, .2, .48], { tw: .38 }), { ...SREC(.34), tw: 0 }] },
  light3: { dur: .4, tr: [[.04, .22]], keys: [SKH(0, [.35, .6, .14], [.25, .9, -.35]), SKH(.12, [.2, .2, .32], [.15, -.35, .92], { hit: 1 }), SKH(.24, [.2, .16, .3], [.15, -.4, .9]), SREC(.4)] },
  heavy: { dur: .6, tr: [[.26, .46]], keys: [SKH(0, [.62, .45, .1], [.9, .38, -.2], { tw: .6 }), SKH(.28, [.66, .5, .08], [.92, .34, -.18], { tw: .75 }), SKH(.36, [-.05, .26, .3], [-.4, .15, .9], { tw: -.6, hit: 1 }), SKH(.48, [-.1, .24, .28], [-.5, .15, .85], { tw: -.65 }), { ...SREC(.6), tw: 0 }] },
  windup: { dur: 9, keys: [SKH(0, [.6, .42, .1], [.9, .3, -.3], { tw: .4 }), SKH(.3, [.64, .46, .08], [.92, .3, -.24], { tw: .6 })] },
};
// right-arm angles that put the hand at a torso-space point (coarse grid + refine), per body
function armFor(model, f, h){
  const P = model.parts, a = P.armR, tb = f.box.torso, w = tb ? tb.max.x : .24, zf = tb ? tb.max.z : .17, y0 = tb ? tb.min.y : 0, y1 = tb ? tb.max.y : .6;
  const tgt = new T.Vector3(h[0] * w, y0 + h[1] * (y1 - y0), zf + h[2]), p = new T.Vector3(), s0 = [a.sh.rotation.x, a.sh.rotation.y, a.sh.rotation.z, a.el.rotation.x];
  const tw = P.torso.rotation.y; P.torso.rotation.y = 0; P.torso.updateWorldMatrix(true, false); P.torso.localToWorld(tgt);
  const ev = q => { a.sh.rotation.set(q[0], 0, q[1]); a.el.rotation.x = q[2]; a.sh.updateWorldMatrix(true, true); p.set(0, f.handY, 0); a.el.localToWorld(p); return p.distanceToSquared(tgt); };
  let best = [-.8, 0, -1], bd = 1e9;
  for(let x = -3; x <= .4; x += .3) for(let z = -1.2; z <= 1.2; z += .3) for(let e = -2.3; e <= 0; e += .3){ const d = ev([x, z, e]); if(d < bd){ bd = d; best = [x, z, e]; } }
  for(const dv of [.1, .04]) for(let it = 0; it < 4; it++){ let mv = false; for(let j = 0; j < 3; j++) for(const sg of [-1, 1]){ const q = best.slice(); q[j] += sg * dv; const d = ev(q); if(d < bd){ bd = d; best = q; mv = true; } } if(!mv) break; }
  a.sh.rotation.set(s0[0], s0[1], s0[2]); a.el.rotation.x = s0[3]; P.torso.rotation.y = tw; P.torso.updateWorldMatrix(true, true);
  return { a: best[0], b: best[1], c: best[2] };
}
function scyMoves(st){
  const f = st.fit; if(f.scy && f.scy.m === st.model) return f.scy.v;
  const v = {}; for(const k in SCY_MOVES){ const M0 = SCY_MOVES[k]; v[k] = { ...M0, keys: M0.keys.map(K => ({ ...armFor(st.model, f, K.h), ...K })) }; }
  v.hold = armFor(st.model, f, [.22, .14, .14]);
  f.scy = { m: st.model, v }; return v;
}
const scyHold = st => scyMoves(st).hold;
const SCY_HOLD = V.norm([.22, .93, .3]);   // held upright in front of the right side, the head above the right shoulder
// the blade's plane faces out to the side (readable from the front), easing toward the usual hint on forward sweeps
const scyZ = d => V.norm([0, Math.abs(d[2]), 1 - .9 * Math.abs(d[2])]);
// two-handed: the left hand grips the upper wrap. Warm-started coordinate descent on the left arm (a few FK
// evaluations a frame), only for the local / near player; far players keep the rig pose
const SCY_TWO = .17;   // left grip sits this fraction of the pole above the right hand
const _tw = { h: null, t: null };
function twoHand(st, s){
  const P = st.model.parts, a = P.armL, f = st.fit; if(!a || !a.sh || !a.el || st.lod > 1 || s === "cast" || s === "throw" || !st.bladeG.visible) { st.lp = null; return -1; }
  if(!_tw.h){ _tw.h = new T.Vector3(); _tw.t = new T.Vector3(); }
  const tgt = _tw.t.set(0, -st.e.g * (st.R.hand - st.R.two), 0); st.bladeG.updateWorldMatrix(true, false); st.bladeG.localToWorld(tgt);
  const h = _tw.h, p = st.lp || [a.sh.rotation.x, a.sh.rotation.z, a.el.rotation.x];
  const LIM = [[-3.1, .6], [-1.3, 1.3], [-2.4, 0]];
  const err = q => { a.sh.rotation.x = q[0]; a.sh.rotation.z = q[1]; a.el.rotation.x = q[2]; a.sh.updateWorldMatrix(false, true); h.set(0, f.handY, 0); a.el.localToWorld(h); return h.distanceToSquared(tgt); };
  a.sh.parent.updateWorldMatrix(true, false);
  let best = err(p), steps = st.lp ? [.3, .12, .04] : [.4, .2, .1, .04];
  for(const dv of steps) for(let it = 0; it < 3; it++){ let moved = false;
    for(let j = 0; j < 3; j++) for(const sg of [-1, 1]){ const q = p.slice(); q[j] = Math.max(LIM[j][0], Math.min(LIM[j][1], q[j] + sg * dv)); const e2 = err(q); if(e2 < best){ best = e2; p[j] = q[j]; moved = true; } }
    if(!moved) break; }
  err(p); st.lp = p; st.lErr = Math.sqrt(best); return st.lErr;
}

/* ---- Cinderrift (long rune blade, katana path) */
function riftTsuba(n){ const P = []; for(let i = 0; i < n; i++){ const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = (i % 2 ? .84 : 1) * (.93 + .13 * Math.pow(Math.abs(Math.cos(2 * a)), 2)); P.push([c * .062 * r, s * .074 * r]); } return P; }
function cinderrift99(lod){
  const S = { L: 1.0, g: .30, sori: .028, w: .068, t: .021, bl: "cfSteel", fit: "cfIron", wrap: "cfWrap", ray: "uxBlk", saya: "cfSaya", band: "cfBand" };
  const L = S.L, g = S.g, bl = new GB(), sh = new GB(), sori = S.sori, lo = lod > 0;
  const curve = s => -sori * s * s;
  const sec = s => { const w = S.w - S.w * .24 * s, t = S.t - S.t * .3 * s; let ze = w / 2, zs = -w / 2;
    if(s > .84){ const u = (s - .84) / .16; ze = w / 2 - (w * .98) * Math.pow(u, 1.6); zs = -w / 2 + w * .03 * u; }
    return { ze: s >= 1 ? zs + .0005 : ze, zs, t: s >= 1 ? .0008 : t, dz: curve(s), sh: .6 }; };
  const N = lod === 2 ? 3 : lo ? 6 : 16;
  blade(bl, S.bl, L, N, sec, lod === 2 ? 4 : 6);
  if(lod === 2){ box(bl, S.fit, [0, 0, 0], [.08, .014, .1]); box(bl, S.wrap, [0, -g / 2, 0], [.04, g, .05]);
    blade(sh, S.saya, L + .03, 3, s => ({ ze: .036, zs: -.036, t: .03, dz: curve(s) }), 4); return { blade: bl, sheath: sh, L, g }; }
  // the section frame of blade() at s, for veins: spine/edge points and the thickness axis (x)
  const VS = s => { const q = sec(s), y = s * L, d = q.dz || 0; const m = (q.ze - q.zs) * q.sh, k1 = Math.max(.05, Math.min(.95, (m - q.t * .25) / Math.max(1e-6, m))); return { sp: [0, y, q.zs + d], ed: [0, y, q.ze + d], mk: q.sh, x: [1, 0, 0], t: q.t, w: q.ze - q.zs, xk: [[0, .5], [k1, .38], [1, 0]] }; };
  if(!lo){
    const cracks = [[[.06, -.1], [.17, .25]], [[.17, .25], [.3, -.15]], [[.3, -.15], [.44, .3]], [[.44, .3], [.58, -.05]], [[.58, -.05], [.7, .28]], [[.7, .28], [.8, .0]],
      [[.25, .1], [.29, .62]], [[.5, .12], [.55, .6]], [[.36, .05], [.4, -.45]], [[.66, .15], [.69, .58]]];
    for(const sd of [-1, 1]) for(const [a, c] of cracks) vein99(bl, "cfVein", VS, a, c, .0042, sd, 3);
  }
  // a bright steel highlight along the cutting edge, both faces (all near LODs)
  if(lod !== 2) for(const sd of [-1, 1]) vein99(bl, "cfEdge", VS, [.02, .9], [.84, .9], .005, sd, lo ? 3 : 6);
  lathe(bl, S.fit, [[0, .002], [.02, .002], [.02, .036], [0, .036]], lo ? 4 : 6, [0, 0, 0], 1.7, Math.PI / 6);
  const TS = lo ? 12 : 24; plate(bl, S.fit, riftTsuba(TS), -.01, .01, lo ? 0 : .003);
  // four gem sockets on each face of the guard
  const GP = [[.038, 0], [-.038, 0], [.02, .052], [-.02, -.052]];
  for(const [x, z] of GP) for(const sd of [-1, 1]){
    const y = sd * .01, r = .011;
    if(!lo) lathe(bl, S.fit, sd > 0 ? [[r * 1.45, y], [r * 1.45, y + .003], [r * 1.05, y + .004]] : [[r * 1.05, y - .004], [r * 1.45, y - .003], [r * 1.45, y]], 6, [x, 0, z], 1, 0);
    sd > 0 ? gem(bl, "cfGem", [x, y + .002, z], r, r, 0, .008, lo ? 4 : 6, 0) : gem(bl, "cfGem", [x, y - .002, z], r, r, .008, 0, lo ? 4 : 6, 0);
  }
  // grip: ray skin, crimson wrap, iron fittings, a gem in the pommel
  const GS = lo ? 6 : 8, gs = ell(.019, .026, GS, Math.PI / 8);
  loft(bl, S.ray, [ringY(gs, -.012), ringY(gs, -g + .02, 0, 0, .96, .96)], false, false);
  lathe(bl, S.fit, [[0, -.01], [.022, -.01], [.023, -.03], [0, -.03]], GS, [0, 0, 0], 1.3, Math.PI / 8);
  lathe(bl, S.fit, [[.023, -g + .032], [.024, -g + .012], [.018, -g], [0, -g - .008]], GS, [0, 0, 0], 1.25, Math.PI / 8);
  gem(bl, "cfGem", [0, -g - .006, 0], .008, .008, .009, 0, lo ? 4 : 6, 0);
  const nw = lo ? 3 : 7;
  for(let i = 0; i < nw; i++){
    const y = -.042 - i * (g - .08) / (nw - 1), tl = (i % 2 ? 1 : -1) * .42, ws = ell(.021, .028, GS, Math.PI / 8);
    loft(bl, S.wrap, lo ? [ringY(ws, y - .008, 0, tl), ringY(ws, y + .008, 0, tl)] : [ringY(gs, y - .007, 0, tl), ringY(ws, y - .007, 0, tl), ringY(ws, y + .007, 0, tl), ringY(gs, y + .007, 0, tl)], !!lo, !!lo);
  }
  // saya: black-red lacquer with crimson bands
  const NS = lo ? 6 : 14, Ls = L + .035;
  const ssec = s => { const qq = sec(Math.min(s * Ls / L, .985)); return { c: qq.dz + (qq.ze + qq.zs) / 2 * .3, w: S.w * .7 - .006 * s, t: .0185 - .002 * s }; };
  const sring = (s, k = 1) => { const qs = ssec(s); return ell(qs.t * k, qs.w * k, lo ? 6 : 8).map(([x, z]) => [x, s * Ls + .02, z + qs.c]); };
  const R = []; for(let i = 0; i <= NS; i++) R.push(sring(i / NS));
  loft(sh, S.saya, R, true, false);
  const tipC = cen(R[NS]); for(let j = 0; j < R[NS].length; j++) sh.t(S.fit, V.add(tipC, [0, .012, 0]), R[NS][j], R[NS][(j + 1) % R[NS].length]);
  const band = (s, h, sw, k = 1.1) => loft(sh, sw, [sring(s, k), sring(Math.min(1, s + h / Ls), k)], false, false);
  band(0, .03, S.fit, 1.12); band(.94, .05, S.fit, 1.08);
  if(!lo) for(let i = 0; i < 3; i++) band(.24 + i * .2, .014, S.band);
  return { blade: bl, sheath: sh, L, g };
}
B.sw_cinderrift = cinderrift99;

/* ---- Gravehook twin blades */
const GH = { L: .76, g: .22, hR: .07 };
function ghPath(s){   // s in [0, 1]: the straight-ish body up to .8, then the hook arc curling back toward -z
  const s0 = .8, yE = GH.L * .86, zE = .02 * 1;
  if(s <= s0){ const k = s / s0; return { p: [0, yE * k, .02 * k * k], t: V.norm([0, yE, .04 * k]) }; }
  const th = (s - s0) / (1 - s0) * Math.PI * 1.08, R = GH.hR, c = [0, yE, zE - R];
  return { p: [0, c[1] + R * Math.sin(th), c[2] + R * Math.cos(th)], t: [0, Math.cos(th), -Math.sin(th)] };
}
function ghSec(s){
  const { p, t } = ghPath(s), n = [0, -t[2], t[1]], w = s < .8 ? .074 - .022 * s / .8 : .05 * Math.pow(1 - (s - .8) / .2, .9) + .005;
  const q = sec99(p, n, [1, 0, 0], w, Math.max(.0025, .018 * (1 - .55 * s)), .4); return q;
}
function gravehook99(lod){
  const bl = new GB(), sh = new GB(), lo = lod > 0, g = GH.g;
  const NB = lod === 2 ? 4 : lo ? 8 : 20, R = [];
  for(let i = 0; i <= NB; i++) R.push(ring99(ghSec(i / NB * .99), lo ? 4 : 6));
  loft(bl, "ghSteel", R, true, true);
  if(lod !== 2){
    // glowing core along the middle of both faces, with veins branching to the edge and the spine
    for(const sd of [-1, 1]){
      vein99(bl, "ghCore", ghSec, [.03, .02], [.94, .0], .0075, sd, lo ? 4 : 8);
      vein99(bl, "cfEdge", ghSec, [.04, .9], [.78, .9], .0045, sd, lo ? 2 : 5);
      if(!lo) for(const [a, c] of [[[.14, .02], [.2, .6]], [[.3, .02], [.36, -.55]], [[.44, .02], [.52, .62]], [[.6, .02], [.66, -.5]], [[.72, .02], [.79, .55]]]) vein99(bl, "ghCore", ghSec, a, c, .0035, sd);
    }
  }
  // crescent knuckle guard: an arc in front of the grip (edge side), joined to the guard plate
  const gp = []; const ng = lo ? 4 : 8; for(let i = 0; i <= ng; i++){ const a = -.15 + i / ng * 1.25; gp.push([0, .01 - Math.sin(a * 2.2) * .02 - (a > .9 ? (a - .9) * .3 : 0), .03 + Math.cos(a) * .05]); }
  box(bl, "ghFit", [0, .004, .004], [.03, .014, .085], lo ? 0 : .003);
  if(lod !== 2) taper(bl, "ghFit", [[0, .004, .045], [0, -.03, .085], [0, -.09, .082], [0, -.15, .05]], k => .007 * (1 - .5 * k) + .002, k => .004 + .001 * (1 - k), [1, 0, 0]);
  // grip + pommel spike + ring
  const gs = ell(.016, .02, lo ? 5 : 8, Math.PI / 8);
  loft(bl, "ghGrip", [ringY(gs, -.004), ringY(gs, -g + .016)], false, false);
  if(!lo) for(let i = 0; i < 4; i++){ const y = -.03 - i * .045; lathe(bl, "ghFit", [[.017, y - .006], [.0185, y - .003], [.0185, y + .003], [.017, y + .006]], 8, [0, 0, 0], 1.25, Math.PI / 8); }
  lathe(bl, "ghFit", [[.018, -g + .02], [.02, -g + .005], [.012, -g - .01], [0, -g - .05]], lo ? 5 : 8, [0, 0, 0], 1.2, Math.PI / 8);
  if(!lo) loop(bl, "ghFit", [0, -g - .02, -.028], [0, 1, 0], [0, 0, 1], .013, .013, .004, 8);
  // back clip (stays on the back when drawn)
  box(sh, "ghStrap", [0, -.03, -.004], [.034, .07, .07]); box(sh, "ghFit", [0, -.03, .03], [.036, .02, .012]);
  return { blade: bl, sheath: sh, L: GH.L, g };
}
B.dw_gravehook = gravehook99;
// twin: the left-hand copy of the blade (same geometry), its own back pose, and hand/back moves
function twinPose(f, left){
  const s = left ? -1 : 1, top = f.torsoTop, back = Math.min(f.torsoZ0, f.hipZ0) - .03;
  const hb = f.mdl ? boxIn(f.mdl, "head", f.box.head) : null, up = (GH.g + .07) * f.k2 * .89;   // the grip rises above the guard: keep it under the head
  const dir = V.norm([-s * .46, -.89, 0]), zh = V.norm([s * .89, -.46, 0]);   // hilt up at the shoulder, blade down across the back
  return { bone: "torso", pos: [s * .13, Math.min(.42, top - .14, hb ? hb.min.y - .03 - up : .42), back], q: basis(dir, zh) };
}
function twinLod(st, e, lod){
  if(!st.bladeL){
    const P = st.model.parts, sp = twinPose(st.fit, 1), sl = new T.Group(); sl.name = "g3:" + st.id + ":sheathL"; sl.userData.g3small = false;
    sl.position.set(...sp.pos); sl.quaternion.copy(sp.q); sl.scale.setScalar(st.fit.k2); P[sp.bone].add(sl);
    const b = new T.Group(); b.name = "g3:" + st.id + ":L"; sl.add(b); st.sheathL = sl; st.bladeL = b;
  }
  for(const G of [st.sheathL, st.bladeL]) for(let i = G.children.length - 1; i >= 0; i--) if(G.children[i].userData.eqp !== undefined) G.remove(G.children[i]);
  meshes(st.sheathL, e, "sheath", lod); meshes(st.bladeL, e, "blade", lod);
}
function twinStow(st){ const b = st.bladeL; if(!b) return; b.parent !== st.sheathL && st.sheathL.add(b); b.position.set(0, 0, 0); b.quaternion.identity(); b.scale.setScalar(1); }
function twinHold(st){
  const b = st.bladeL, el = st.model.parts.armL && st.model.parts.armL.el; if(!b || !el) return;
  b.parent !== el && el.add(b); const q = HOLD_Q(), off = new T.Vector3(0, st.e.g * st.R.hand, 0).applyQuaternion(q);
  b.quaternion.copy(q); b.position.set(off.x, st.fit.handY + off.y, off.z); b.scale.setScalar(st.bladeG.scale.x);
}
function twinDrop(st){ for(const G of [st.bladeL, st.sheathL]) G && G.parent && G.parent.remove(G); st.bladeL = st.sheathL = null; }

/* --------------------------------------------------------------- registry */
// rarity: design tier; sheath: where the scabbard sits (anchor + placement); hold: grip in the right hand
export const REG = {
  g3_katana: { rarity: "epic", sheath: "hipL", reach: [-.55, .95, -1.25], hand: .42 },
  g3_short:  { rarity: "rare", sheath: "lowBack", reach: [.55, .35, -1.1], hand: .45 },
  venuzdor:  { rarity: "mythical", sheath: "back", reach: [-2.6, .55, -1.2], hand: .38, fx: 1 },
  // up60: Toji. heavenspear = equipped (basics + techniques); tj_wyrm = stored in the Hoard Wyrm (techniques only)
  heavenspear: { rarity: "legendary", spear: 1, hand: .72 },
  tj_wyrm:     { rarity: "legendary", spear: 1, hand: .72, moveOnly: 1 },
  // up72: Mythic Collection swords (katana sheath on the left hip, own motion set, cosmetic Resonance)
  sw_kurogane: { rarity: "mythical", sheath: "hipL", reach: [-.55, .95, -1.25], hand: .42, myth: "ruin" },
  sw_shinkai:  { rarity: "mythical", sheath: "hipL", reach: [-.55, .95, -1.25], hand: .44, myth: "void" },
  // up75: shop swords
  sw_ashreed: { rarity: "common", sheath: "hipL", reach: [-.55, .95, -1.25], hand: .42 },
  sw_tidecut: { rarity: "uncommon", sheath: "hipL", reach: [-.55, .95, -1.25], hand: .42 },
  sw_emberfang: { rarity: "rare", sheath: "hipL", reach: [-.55, .95, -1.25], hand: .42 },
  sw_moonveil: { rarity: "rare", sheath: "hipL", reach: [-.55, .95, -1.25], hand: .42 },
  sw_stormwake: { rarity: "epic", sheath: "hipL", reach: [-.55, .95, -1.25], hand: .42 },
  sw_hollowcrown: { rarity: "legendary", sheath: "hipL", reach: [-.55, .95, -1.25], hand: .42 },
  // up99: reaper scythes (spear path, own moves and back mount), a rune blade, a twin pair
  sy_nightknell: { rarity: "legendary", spear: 1, own: 1, hand: .72, hold: SCY_HOLD, mountFn: scyMount, trail: 0x7a3cff, two: SCY_TWO, zh: scyZ, holdFor: scyHold, movesFor: scyMoves },
  sy_duskknell: { rarity: "legendary", spear: 1, own: 1, hand: .72, hold: SCY_HOLD, mountFn: scyMount, trail: 0xff5a8a, two: SCY_TWO, zh: scyZ, holdFor: scyHold, movesFor: scyMoves },
  sw_cinderrift: { rarity: "epic", sheath: "hipL", reach: [-.55, .95, -1.25], hand: .42 },
  dw_gravehook: { rarity: "legendary", sheath: "twinX", reach: [-2.6, .55, -1.2], hand: .5, twin: 1 },
};
export const has = id => !!REG[id];
// up107: runtime weapons from other modules (builder in the B(lod) shape, its REG entry, extra swatches)
export function ext(id, build, reg, pal){ if(B[id] && !(REG[id] && REG[id].ext)) return false; B[id] = build; REG[id] = Object.assign({ ext: 1 }, reg); if(pal) for(const k in pal) if(!PAL[k]) PAL[k] = pal[k]; if(!IDS.includes(id)) IDS.push(id); return true; }
export const BUDGET = { common: [600, 250, 2], uncommon: [900, 350, 2], rare: [1200, 500, 3], epic: [1800, 700, 3], legendary: [2600, 1000, 4], mythical: [3500, 1300, 4], secret: [3500, 1300, 4] };

/* ------------------------------------------------------------ cache + GC */
export const stats = { built: 0, geos: 0, disposed: 0, mats: 0, loads: 0 };
const cache = new Map();   // id|lod -> {parts:{blade:[{geo,mat}],sheath:[...],core:[...]}, meta, refs, idle}
function toGeo(arr){
  const g = new T.BufferGeometry(), n = arr.length / 3;
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(arr), 3));
  const idx = n < 65536 ? new Uint16Array(n) : new Uint32Array(n); for(let i = 0; i < n; i++) idx[i] = i;
  g.setIndex(new T.BufferAttribute(idx, 1)); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
  stats.geos++; return g;
}
export function get(id, lod = 0){
  const k = id + "|" + lod; let e = cache.get(k);
  if(e) return e;
  const r = B[id](lod), parts = {};
  for(const role of ["blade", "sheath", "core"]){
    const b = r[role]; if(!b) continue;
    parts[role] = Object.keys(b.m).map(sw => ({ sw, geo: toGeo(b.m[sw]), mat: mat(sw), tris: b.m[sw].length / 9 }));
  }
  e = { parts, L: r.L, g: r.g, chain: r.chain || 0, tip: r.tip, refs: 0, idle: 0, tris: Object.values(parts).flat().reduce((a, p) => a + p.tris, 0) };
  stats.built++; cache.set(k, e); return e;
}
export function getWorm(lod, w){
  const k = "wyrm:" + wyrmKey(w) + "|" + lod; let e = cache.get(k); if(e) return e;
  const b = wyrmGeo(lod, w.pts), parts = { body: Object.keys(b.m).map(sw => ({ sw, geo: toGeo(b.m[sw]), mat: mat(sw), tris: b.m[sw].length / 9 })) };
  e = { parts, refs: 0, idle: 0, tris: parts.body.reduce((a, p) => a + p.tris, 0) }; stats.built++; cache.set(k, e); return e;
}
function releaseKey(k){ const e = cache.get(k); if(e && --e.refs <= 0){ e.refs = 0; e.idle = now(); } }
function release(id, lod){ const e = cache.get(id + "|" + lod); if(e && --e.refs <= 0){ e.refs = 0; e.idle = now(); } }
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1e3;
export function gc(maxIdle = 60){ // drop LOD1/LOD2 geometry nobody has used for maxIdle seconds; LOD0 stays
  let n = 0;
  for(const [k, e] of cache) if(!k.endsWith("|0") && e.refs <= 0 && now() - e.idle > maxIdle){
    for(const p of Object.values(e.parts).flat()) p.geo.dispose(), stats.disposed++;
    cache.delete(k); n++;
  }
  return n;
}
export const cacheInfo = () => ({ entries: cache.size, keys: [...cache.keys()] });

/* -------------------------------------------------------------- body fit */
// Measures the rig at attach time (works for blocky, classic and the GLB mesh body): extent of the
// direct mesh children of a bone within a height band, in that bone's local space.
const _v = () => new T.Vector3();
function extent(bone, y0, y1){
  const r = { x: 0, z0: 0, z1: 0, y1: -9, n: 0 }, v = _v();
  for(const m of bone.children){
    if(!m.isMesh || m.userData.eqp !== undefined || !m.geometry || !m.geometry.attributes.position) continue;
    m.updateMatrix(); const P = m.geometry.attributes.position;
    const st = Math.max(1, Math.floor(P.count / 1500));
    for(let i = 0; i < P.count; i += st){
      v.fromBufferAttribute(P, i).applyMatrix4(m.matrix);
      if(v.y < y0 || v.y > y1) continue;
      r.n++; r.x = Math.max(r.x, Math.abs(v.x)); r.z0 = Math.min(r.z0, v.z); r.z1 = Math.max(r.z1, v.z); r.y1 = Math.max(r.y1, v.y);
    }
  }
  return r;
}
function fitOf(model){
  const u = model.root.userData, P = model.parts, nm = b => b.children.filter(c => c.isMesh).length, key = (u.g3bodyOn ? "m" : "r") + nm(P.hips) + ":" + nm(P.torso) + ":" + (P.head ? nm(P.head) : 0) + ":" + (u.g3ap && u.g3ap.build) + (u.g3ap && u.g3ap.body);
  if(u.eqfit && u.eqfit.k === key) return u.eqfit;
  const d = C.dims(u.g3ap), hp = extent(P.hips, -.3, .14), tr = extent(P.torso, -.2, .75);
  const f = {
    k: key, d,
    hipX: Math.min(.34, Math.max(.15, hp.x || .2)), hipZ0: Math.max(-.34, Math.min(-.08, hp.z0 || -.13)), hipZ1: Math.min(.34, Math.max(.08, hp.z1 || .13)),
    torsoZ0: Math.max(-.32, Math.min(-.1, tr.z0 || -.17)), torsoTop: tr.n ? tr.y1 : .61,
    handY: d.handY, k2: d.mesh ? 1 : d.blk ? 1.08 : 1,
  };
  f.box = { hips: boxOf(P.hips, .045), torso: boxOf(P.torso, .02), head: boxOf(P.head, .03) };
  f.mdl = model; u.eqfit = f; return f;
}
// bone-local box of a bone's own body meshes (no gear, no outline shells), padded
function boxOf(bone, pad){
  const b = new T.Box3(), t = new T.Box3();
  for(const c of bone.children){
    if(!c.isMesh || c.userData.eqp !== undefined || !c.geometry || (c.material && c.material.side === T.BackSide) || /^g3:/.test(c.name || "")) continue;
    c.updateMatrix(); if(!c.geometry.boundingBox) c.geometry.computeBoundingBox(); b.union(t.copy(c.geometry.boundingBox).applyMatrix4(c.matrix));
  }
  return b.isEmpty() ? null : b.expandByScalar(pad);
}
// orthonormal rotation whose +Y is dir and +Z is as close as possible to zHint
function basis(dir, zHint){
  const y = V.norm(dir); let x = V.norm(V.cross(y, zHint)); const z = V.cross(x, y);
  const m = new T.Matrix4().makeBasis(new T.Vector3(...x), new T.Vector3(...y), new T.Vector3(...z));
  return new T.Quaternion().setFromRotationMatrix(m);
}
// sheath placement in anchor space, per sheath style, from the measured fit
function sheathPose(kind, f){
  if(kind === "twinX") return twinPose(f, false);
  if(kind === "hipL"){ // cross-draw katana on the left hip (armL side = -X), edge up, hilt forward
    return { bone: "hips", pos: [-(f.hipX + .06), -.015, f.hipZ1 * .55 + .02], q: basis([-.16, -.36, -.92], [0, 1, -.35]) };
  }
  if(kind === "lowBack"){ // horizontal across the lower back, hilt out on the right-hand side (+X), edge down
    return { bone: "hips", pos: [.11, .05, f.hipZ0 - .03], q: basis([-.96, -.24, 0], [0, -1, 0]) };
  }
  // back: diagonal, hilt over the right shoulder (+X), blade down to the left, flat against the back
  return { bone: "torso", pos: [.1, Math.min(.3, f.torsoTop - .33), Math.min(f.torsoZ0, f.hipZ0) - .045], q: basis([-.5, -.866, 0], [.866, -.5, 0]) };
}
let HQ = null; const HOLD_Q = () => HQ || (HQ = basis([0, -.25, .97], [0, -.97, -.25]));  // blade forward, edge down, in el space
const GUARD_DIR = [.78, .5, .38], GUARD_EDGE = [-.3, .05, .95]; // block: blade out to the right side, away from the head

/* ------------------------------------------------------------ instances */
function meshes(group, e, role, lodTag){
  const L = e.parts[role] || [];
  for(const p of L){ const m = new T.Mesh(p.geo, p.mat); m.castShadow = true; m.userData.bake = false; m.userData.eqp = lodTag; m.userData.eqsw = p.sw; m.matrixAutoUpdate = true; group.add(m); }
}
function setLod(st, lod){
  if(st.lod === lod) return;
  const e = get(st.id, lod);
  if(st.R.spear){ setLodSpear(st, lod, e); return; }
  for(const G of [st.sheathG, st.bladeG]) for(let i = G.children.length - 1; i >= 0; i--) if(G.children[i].userData.eqp !== undefined) G.remove(G.children[i]);
  st.core = null;
  meshes(st.sheathG, e, "sheath", lod); meshes(st.bladeG, e, "blade", lod);
  st.R.twin && twinLod(st, e, lod);
  if(e.parts.core){
    const cg = new T.Group(); cg.userData.eqp = lod; meshes(cg, e, "core", lod);
    cg.position.set(0, e.L * .45, 0); st.bladeG.add(cg); st.core = cg;
  }
  e.refs++; if(st.lod !== undefined && st.lod >= 0) release(st.id, st.lod);
  st.lod = lod; st.e = e; st.tris = e.tris; st.fxOn !== undefined && fxVis(st);
}
function fxVis(st){ if(st.core) st.core.visible = st.mode !== "sheathed" && st.fxOn !== false; }

// attach item `id` to `model`; returns the groups to hand back to g3d (it removes them on unequip)
export function attach(model, item, id){
  id = id || item.id;
  const R = REG[id]; if(!R || !model || !model.parts) return [];
  if(!model.parts.hips || !model.parts.armR || !model.parts.torso) throw new Error("rig without sword anchors");
  if(R.spear) return attachSpear(model, id, R, fitOf(model));
  const u = model.root.userData, W = u.eqw || (u.eqw = {});
  if(W[id]) detach(model, id);
  const f = fitOf(model), sp = sheathPose(R.sheath, f), bone = model.parts[sp.bone];
  const sheathG = new T.Group(); sheathG.name = "g3:" + id + ":sheath"; sheathG.userData.g3small = false;
  sheathG.position.set(...sp.pos); sheathG.quaternion.copy(sp.q); sheathG.scale.setScalar(f.k2);
  const bladeG = new T.Group(); bladeG.name = "g3:" + id;
  const st = { id, R, sheathG, bladeG, mode: "sheathed", t: 0, idle: 99, lod: -1, model, fit: f, sp };
  bone.add(sheathG); sheathG.add(bladeG);
  setLod(st, 0); W[id] = st; wrap(model); stowNow(st);
  return st.R.twin ? [sheathG, bladeG, st.sheathL, st.bladeL] : [sheathG, bladeG];
}
export function detach(model, id){
  const u = model && model.root && model.root.userData, W = u && u.eqw; if(!W || !W[id]) return;
  const st = W[id]; st.sheathG.parent && st.sheathG.parent.remove(st.sheathG); st.bladeG.parent && st.bladeG.parent.remove(st.bladeG);
  if(st.lod >= 0) release(id, st.lod);
  if(st.mode !== "sheathed" && st.armHint) st.armHint = 0;
  if(st.R.spear){ st.wormG && st.wormG.parent && st.wormG.parent.remove(st.wormG); st.wormK && releaseKey(st.wormK); kunaiHide(st, false); dropTrail(st); }
  if(st.R.myth) mythDetach(st);
  if(st.R.twin) twinDrop(st);
  delete W[id];
  // the spear leaves the wyrm when the wyrm goes: re-mount the equipped spear on the back
  if(id === "tj_wyrm" && W.heavenspear && W.heavenspear.mount.kind === "wyrm") attachSpear(model, "heavenspear", REG.heavenspear, fitOf(model));
}
export const state = (model, id) => { const W = model && model.root.userData.eqw; return W && W[id] ? W[id].mode : null; };

/* ----------------------------------------------- sheath / draw state machine */
export const TIMING = { autoSheath: 6, sheath: .34, draw: .12 };
const COMBAT = /^(light|heavy|attack|windup)/;
function stowNow(st){
  st.bladeG.parent !== st.sheathG && st.sheathG.add(st.bladeG); st.bladeG.position.set(0, 0, 0); st.bladeG.quaternion.identity(); st.bladeG.scale.setScalar(1);
  st.mode = "sheathed"; st.t = 0; fxVis(st); st.R.twin && twinStow(st);
}
function holdNow(st){
  const P = st.model.parts, el = P.armR.el, f = st.fit, q = HOLD_Q(), R = st.R, e = st.e;
  st.bladeG.parent !== el && el.add(st.bladeG);
  const off = new T.Vector3(0, e.g * R.hand, 0).applyQuaternion(q);   // grip point at the hand
  st.bladeG.quaternion.copy(q); st.bladeG.position.set(off.x, f.handY + off.y, off.z);
  st.bladeG.scale.setScalar(f.k2 * (f.d.hand > 1 ? 1.04 : 1)); fxVis(st); R.twin && twinHold(st);
}
const _q1 = () => new T.Quaternion(), GQ = { q: null };
function guardPose(st){ // during block: orient the blade in torso space, away from the head
  const P = st.model.parts, el = P.armR.el; holdNow(st);
  GQ.q = GQ.q || basis(GUARD_DIR, GUARD_EDGE);
  const tq = _q1(), eq = _q1(); P.torso.getWorldQuaternion(tq); el.getWorldQuaternion(eq);
  const want = tq.multiply(GQ.q), local = eq.invert().multiply(want);
  const e = st.e, off = new T.Vector3(0, e.g * st.R.hand, 0).applyQuaternion(local);
  st.bladeG.quaternion.copy(local); st.bladeG.position.set(off.x, st.fit.handY + off.y, off.z);
}
function reach(st, w){ // pull the right arm toward the hilt (draw/sheath gesture), blended by w
  const a = st.model.parts.armR, r = st.R.reach, L = (x, y) => x + (y - x) * w;
  a.sh.rotation.x = L(a.sh.rotation.x, r[0]); a.sh.rotation.z = L(a.sh.rotation.z, r[1]); a.el.rotation.x = L(a.el.rotation.x, r[2]);
}
// keep a drawn blade out of its owner's body: if sample points along the sword fall inside the hips,
// torso or head box, swing it outward around the grip (about the torso's up axis), then downward.
const AV = { m: null, q: null, v: null, w: null, h: null, ax: null };
const SWINGS = [[.4, 0], [.8, 0], [1.2, 0], [.6, .5], [1.2, .5], [1.6, .3], [.4, -.5], [2, 0], [.8, -.6], [1.6, .8], [2.4, .2]];
function avoid(st){
  const P = st.model.parts, f = st.fit, B = f.box, e = st.e, el = P.armR.el; if(!B || st.lod > 0) return 0; // far players: not worth the matrix work
  if(!AV.m){ AV.m = new T.Matrix4(); AV.q = new T.Quaternion(); AV.v = new T.Vector3(); AV.w = new T.Vector3(); AV.h = new T.Vector3(); AV.ax = new T.Vector3(); AV.ax2 = new T.Vector3(); AV.r = new T.Quaternion(); AV.r2 = new T.Quaternion(); AV.inv = {}; }
  st.model.root.updateWorldMatrix(true, true);
  // a follow-through that swings the hand into the hips/torso (the base rig allows it bare-handed):
  // open the right shoulder outward a little until the guard is clear
  for(let i = 0; i < 5 && B.hips; i++){
    AV.v.set(0, 0, 0).applyQuaternion(st.bladeG.quaternion).add(st.bladeG.position); el.localToWorld(AV.v);
    const a = P.hips.worldToLocal(AV.w.copy(AV.v)), b = B.torso ? P.torso.worldToLocal(AV.v.clone()) : null;
    if(!B.hips.containsPoint(a) && !(b && B.torso.containsPoint(b))) break;
    P.armR.sh.rotation.z += .14; P.armR.sh.updateWorldMatrix(false, true);
  }
  const bones = []; for(const k of ["hips", "torso", "head"]) if(B[k]) bones.push([B[k], AV.inv[k] = (AV.inv[k] || new T.Matrix4()).copy(P[k].matrixWorld).invert().multiply(el.matrixWorld), k]);
  const ys = [-e.g, -e.g * .5, 0, e.L * .08, e.L * .12, e.L * .2, e.L * .3, e.L * .4, e.L * .6, e.L * .8, e.L], sc = st.bladeG.scale.x;
  // the hilt sits in the hand wherever the animation puts it, so only the head is checked against it
  const hits = (q, p) => { let n = 0; for(const y of ys){ AV.v.set(0, y * sc, 0).applyQuaternion(q).add(p); for(let i = 0; i < bones.length; i++){ if(y < e.L * .07 && bones[i][2] !== "head") continue; if(bones[i][0].containsPoint(AV.w.copy(AV.v).applyMatrix4(bones[i][1]))) n++; } } return n; };
  const q0 = st.bladeG.quaternion.clone(), p0 = st.bladeG.position.clone(); let best = hits(q0, p0); if(!best) return 0;
  // torso up and right axes in el space
  const eq = new T.Quaternion(); el.getWorldQuaternion(eq); eq.invert(); const tq = new T.Quaternion(); P.torso.getWorldQuaternion(tq);
  const up = AV.ax.set(0, 1, 0).applyQuaternion(tq).applyQuaternion(eq).normalize(), rt = AV.ax2.set(1, 0, 0).applyQuaternion(tq).applyQuaternion(eq).normalize();
  const H = AV.h.set(0, f.handY, 0); let bq = q0, bp = p0;
  for(const [yaw, pitch] of SWINGS){
    AV.r.setFromAxisAngle(up, yaw); AV.r2.setFromAxisAngle(rt, pitch); const R = AV.r2.clone().multiply(AV.r);
    const q = R.clone().multiply(q0), p = p0.clone().sub(H).applyQuaternion(R).add(H), n = hits(q, p);
    if(n < best){ best = n; bq = q; bp = p; if(!n) break; }
  }
  st.bladeG.quaternion.copy(bq); st.bladeG.position.copy(bp); return best;
}
function guardArm(st){ // block with a sword: hold the guard at chest height, out to the right, clear of the face
  const a = st.model.parts.armR; a.sh.rotation.x = -1.05; a.sh.rotation.z = .55; a.el.rotation.x = -1.15;
}
function blocked(model){ const s = model.userData_sr; return !!(s && s.holder && s.holder.visible); } // Bleach soul reaper holds a zanpakuto
export function step(st, dt, H){
  if(st.R.myth) return stepMyth(st, dt, H);
  if(st.R.spear){ if(st.inner) stepSpear(st, dt, H); else flareTick(st, dt); return; }
  const s = (H && H.state) || "idle", m = st.model;
  if(st.until !== undefined){ st.until -= dt; if(st.until <= 0 && st.mode === "drawn"){ st.mode = "sheathing"; st.t = 0; st.swap = false; } }
  const summoned = st.until !== undefined && st.until > 0;
  if(blocked(m)){ if(st.mode !== "sheathed") stowNow(st); return; }
  if(s === "cast" || s === "throw"){ if(st.mode !== "sheathed") stowNow(st); st.idle = summoned ? 0 : st.idle; return; }   // hands free for signs/throws
  const expired = st.temp && !summoned, fight = !expired && (COMBAT.test(s) || s === "block" || summoned);
  if(fight){
    st.idle = 0;
    if(st.mode === "sheathed" || st.mode === "sheathing"){ holdNow(st); reach(st, 1); st.mode = "drawn"; st.t = 0; }
  } else st.idle += dt;
  if(st.mode === "drawn"){
    st.t += dt;
    if(s === "block"){ guardArm(st); guardPose(st); } else holdNow(st);
    avoid(st);
    if(!fight && st.idle > TIMING.autoSheath && s !== "dodge" && s !== "dead" && s !== "stunned"){ st.mode = "sheathing"; st.t = 0; st.swap = false; }
  } else if(st.mode === "sheathing"){
    st.t += dt; const k = Math.min(1, st.t / TIMING.sheath);
    reach(st, k < .5 ? k * 2 : (1 - k) * 2);
    if(k >= .55 && !st.swap){ st.swap = true; stowNow(st); st.mode = "sheathing"; st.t = k * TIMING.sheath; }
    if(k >= 1){ st.mode = "sheathed"; st.t = 0; if(st.temp) st.done = true; }
  }
  if(st.core && st.fxOn !== false && st.mode !== "sheathed") st.core.rotation.y += dt * .9;
}
function wrap(model){
  if(model.__eqw || typeof model.animate !== "function") return;
  const orig = model.animate;
  model.animate = function(dt, H){
    const r = orig.apply(this, arguments);
    const W = model.root.userData.eqw;
    if(W) for(const id in W){
      const st = W[id];
      try{ step(st, dt || 0, H); }catch(err){ /* never break the frame */ }
      if(st.done) detach(model, id);
    }
    return r;
  };
  model.__eqw = orig;
}

/* -------------------------------------------------------- LOD, FX, summon */
// called by g3d every 0.5 s with the models it tracks
let pulseT = 0;
export function scan(models, game, localModel, low){
  const cam = game && game.camera && game.camera.position, v = _v();
  for(const m of models){
    const W = m.root && m.root.userData.eqw; if(!W) continue;
    let d = 0;
    if(cam && m !== localModel){ m.root.getWorldPosition(v); d = v.distanceTo(cam); }
    const lod = m === localModel ? 0 : d < 12 ? 0 : d < 30 ? 1 : 2;
    for(const id in W){ const st = W[id]; setLod(st, lod); st.fxOn = !low && d < 15; fxVis(st); }
    LOW = !!low;
  }
  gc();
}
export function pulse(dt){ // slow emissive breathing on FX swatches (shared, so one update for everyone)
  pulseT += dt; for(const m of fxMats.values()) if(!m.userData.noPulse) m.emissiveIntensity = .45 + .25 * (.5 + .5 * Math.sin(pulseT * 1.6));
}
// Temporary sword for a technique (Venuzdor): drawn now, sheathed and removed after `secs`.
export function summon(model, id, secs = 15){
  if(!REG[id] || !model || !model.parts) return false;
  const u = model.root.userData, W = u.eqw;
  if(W && W[id] && W[id].temp){ W[id].until = secs; return true; }
  attach(model, { id }, id);
  const st = model.root.userData.eqw[id]; st.temp = true; st.until = secs;
  holdNow(st); reach(st, 1); st.mode = "drawn";
  return true;
}
export function unsummon(model, id){ const W = model && model.root.userData.eqw; if(W && W[id] && W[id].temp){ W[id].until = 0; return true; } return false; }
// standalone model for previews / technique code: a Group with the sheathed sword (LOD0)
export function model(id, lod = 0){
  if(!REG[id]) return null;
  const e = get(id, lod), g = new T.Group(), sg = new T.Group(); g.name = "eq:" + id;
  meshes(sg, e, "sheath", lod); meshes(sg, e, "blade", lod); if(e.parts.core){ const c = new T.Group(); meshes(c, e, "core", lod); c.position.y = e.L * .45; sg.add(c); }
  g.add(sg); return g;
}
export function init(ctx){ C = ctx; T = ctx.THREE; stats.loads++; }

/* ------------------------------------------- spear: mounts, draw/stow, moves (up60) */
// Toji techniques and spear basics. Directions are in torso space (+Z forward, +X the right-hand side, +Y up);
// a, b, c are right shoulder pitch, shoulder roll and elbow pitch. hit marks the strike frame, tr the trail window.
const K = (t, a, b, c, d, x = {}) => ({ t, a, b, c, d, ...x });
const REC = t => K(t, -.55, .2, -1.05, [.2, .25, .95]);
const THRUST = o => [K(o, -.35, .22, -1.5, [.06, .1, 1]), K(o + .14, -.22, .26, -1.75, [.06, .12, 1]), K(o + .24, -1.45, .1, -.15, [0, 0, 1], { hit: 1 }), K(o + .32, -1.4, .1, -.2, [0, 0, 1])];
const SMASH = o => [K(o, -.8, .6, -.8, [.45, .6, .65]), K(o + .2, -2.0, 1.0, -.5, [.6, .75, .28]), K(o + .32, -.7, .25, -.25, [.08, -.6, .8], { hit: 1 }), K(o + .44, -.55, .25, -.3, [.05, -.65, .76])];
export const SPEAR_MOVES = {
  thrust: { dur: .5, tr: [[.18, .36]], keys: [...THRUST(0), REC(.5)] },
  smash: { dur: .62, tr: [[.22, .4]], keys: [...SMASH(0), REC(.62)] },
  sweep: { dur: .66, tr: [[.18, .48]], keys: [K(0, -1.0, .8, -.5, [.8, .05, .6], { tw: .45 }), K(.2, -1.15, 1.05, -.35, [.95, .05, .3], { tw: .6 }), K(.36, -1.35, -.3, -.25, [-.7, 0, .72], { tw: -.5, hit: 1 }), K(.48, -1.3, -.4, -.3, [-.8, 0, .6], { tw: -.55 }), { ...REC(.66), tw: 0 }] },
  triple: { dur: 1.2, tr: [[.16, .34], [.5, .68], [.88, 1.06]], keys: [...THRUST(0), ...THRUST(.34).map(k => ({ ...k, d: [k.d[0] - .12, k.d[1], k.d[2]] })), ...SMASH(.68), REC(1.2)] },
  lunge: { dur: .76, tr: [[.34, .56]], keys: [K(0, -.45, .15, -1.35, [.05, -.05, 1]), K(.3, -.42, .15, -1.4, [.05, -.05, 1]), K(.42, -1.5, .08, -.1, [0, 0, 1], { hit: 1 }), K(.55, -1.45, .08, -.12, [0, 0, 1]), REC(.76)] },
  swap: { dur: .56, tr: [[.14, .34]], keys: [K(0, -1.6, .75, -.7, [.6, .55, .58]), K(.15, -1.9, .9, -.5, [.6, .65, .45]), K(.3, -.75, -.25, -.3, [-.35, -.45, .82], { hit: 1 }), K(.4, -.7, -.3, -.3, [-.4, -.5, .76]), REC(.56)] },
  // spear basics while equipped (keyed to the game's own state timers: light hits at 0.1 s, heavy at 0.32 s)
  light1: { dur: .34, tr: [[.03, .16]], keys: [K(0, -.4, .22, -1.55, [.06, .1, 1]), K(.09, -1.4, .1, -.2, [0, 0, 1], { hit: 1 }), K(.18, -1.35, .1, -.25, [0, 0, 1]), REC(.34)] },
  light2: { dur: .34, tr: [[.02, .18]], keys: [K(0, -1.1, .85, -.4, [.85, .05, .5], { tw: .35 }), K(.1, -1.3, -.3, -.25, [-.7, 0, .7], { tw: -.4, hit: 1 }), K(.2, -1.25, -.35, -.3, [-.75, 0, .65], { tw: -.4 }), { ...REC(.34), tw: 0 }] },
  light3: { dur: .4, tr: [[.04, .2]], keys: [K(0, -.3, .25, -1.8, [.06, .12, 1]), K(.11, -1.55, .06, -.05, [0, .04, 1], { hit: 1 }), K(.24, -1.5, .06, -.1, [0, .04, 1]), REC(.4)] },
  heavy: { dur: .6, tr: [[.26, .42]], keys: [K(0, -.8, .6, -.8, [.45, .6, .65]), K(.28, -2.0, 1.0, -.5, [.6, .75, .28]), K(.34, -.7, .25, -.25, [.08, -.6, .8], { hit: 1 }), K(.46, -.55, .25, -.3, [.05, -.65, .76]), REC(.6)] },
  windup: { dur: 9, keys: [K(0, -.9, .7, -.7, [.5, .5, .7]), K(.3, -1.6, .95, -.55, [.6, .68, .4])] },
};
// Toji techniques that are weapon/melee moves -> spear motion. Buffs (instinct, zero presence, monster's instinct) are not.
export const TOJI_SPEAR = { tj_strike: "smash", tj_arsenal: "swap", tj_exec: "triple", tj_pursuit: "lunge", tj_annihil: "sweep" };
const MOVE_STATES = /^(light[123]|heavy|windup)$/;
function samplePose(keys, t){
  let i = 0; while(i + 1 < keys.length && keys[i + 1].t <= t) i++;
  const A = keys[i], Bk = keys[Math.min(i + 1, keys.length - 1)], k = Bk === A ? 0 : sstep((t - A.t) / (Bk.t - A.t)), L = (x, y) => x + (y - x) * k;
  return { a: L(A.a, Bk.a), b: L(A.b, Bk.b), c: L(A.c, Bk.c), d: V.norm([L(A.d[0], Bk.d[0]), L(A.d[1], Bk.d[1]), L(A.d[2], Bk.d[2])]), tw: A.tw === undefined && Bk.tw === undefined ? undefined : L(A.tw || 0, Bk.tw || 0), hit: !!(Bk.hit && k > .85) || !!A.hit };
}
const inWin = (W, t) => !!W && W.some(([a, b]) => t >= a && t <= b);
// orient the spear (in the right hand) so it points along torso-space dir d, grip at the hand
function aimSpear(st, d){
  const P = st.model.parts, el = P.armR.el, e = st.e;
  if(st.bladeG.parent !== el) el.add(st.bladeG);
  const q = basis(d, st.R.zh ? st.R.zh(d) : Math.abs(d[1]) > .8 ? [0, 0, 1] : [0, 1, 0]);
  const tq = _q1(), eq = _q1(); P.torso.getWorldQuaternion(tq); el.getWorldQuaternion(eq);
  const local = eq.invert().multiply(tq.multiply(q)), off = new T.Vector3(0, e.g * st.R.hand, 0).applyQuaternion(local);
  st.bladeG.quaternion.copy(local); st.bladeG.position.set(off.x, st.fit.handY + off.y, off.z);
  st.bladeG.scale.setScalar(st.fit.k2 * (st.fit.d.hand > 1 ? 1.04 : 1) * (.35 + .65 * (st.grow === undefined ? 1 : st.grow)));
  st.bladeG.visible = true;
}
function armTo(st, p){
  const a = st.model.parts.armR, l = st.model.parts.armL;
  if(st.castNow && l){ l.sh.rotation.x = -.55; l.sh.rotation.z = -.28; l.el.rotation.x = -.85; }  // free the left hand from the sign pose a.sh.rotation.x = p.a; a.sh.rotation.z = p.b; a.el.rotation.x = p.c;
  if(p.tw !== undefined) st.model.parts.torso.rotation.y = p.tw * .6;
  a.sh.updateWorldMatrix(true, true);
}
// solve the right-arm pose (shoulder pitch/roll, elbow pitch) that brings the hand nearest a torso-space point
function solveReach(model, f, pt){
  const P = model.parts, a = P.armR, s0 = [a.sh.rotation.x, a.sh.rotation.z, a.el.rotation.x], h = new T.Vector3(), tgt = new T.Vector3(...pt);
  P.torso.updateWorldMatrix(true, false); P.torso.localToWorld(tgt);
  let best = [-1.2, .2, -1.2], bd = 1e9;
  for(let x = -3; x <= .4; x += .2) for(let z = -.5; z <= 1.1; z += .2) for(let e = -2.2; e <= 0; e += .2){
    a.sh.rotation.x = x; a.sh.rotation.z = z; a.el.rotation.x = e; a.sh.updateWorldMatrix(true, true);
    h.set(0, f.handY, 0); a.el.localToWorld(h); const dd = h.distanceToSquared(tgt); if(dd < bd){ bd = dd; best = [x, z, e]; }
  }
  a.sh.rotation.x = s0[0]; a.sh.rotation.z = s0[1]; a.el.rotation.x = s0[2]; a.sh.updateWorldMatrix(true, true);
  return { pose: best, err: Math.sqrt(bd) };
}
// the box of another bone, expressed in torso space (head is a child of the torso, hips its parent)
function boxIn(model, k, box){
  if(!box) return null; const P = model.parts, m = new T.Matrix4();
  P.torso.updateWorldMatrix(true, false); P[k].updateWorldMatrix(true, false);
  m.copy(P.torso.matrixWorld).invert().multiply(P[k].matrixWorld);
  return box.clone().applyMatrix4(m);
}
function pushOut(p, boxes, r){
  for(let it = 0; it < 4; it++){
    let moved = false;
    for(const B0 of boxes){
      if(!B0) continue; const mn = B0.min, mx = B0.max;
      if(p[0] > mn.x - r && p[0] < mx.x + r && p[1] > mn.y - r && p[1] < mx.y + r && p[2] > mn.z - r && p[2] < mx.z + r){
        const c = [[mx.x + r - p[0], 0, 1], [p[0] - (mn.x - r), 0, -1], [mx.z + r - p[2], 2, 1], [p[2] - (mn.z - r), 2, -1]].sort((u, v) => u[0] - v[0])[0];
        p[c[1]] += c[2] * (c[0] + .002); moved = true;
      }
    }
    if(!moved) break;
  }
  return p;
}
// wyrm path in torso space: tail low on the left chest, over the left shoulder, across the upper back,
// over the right shoulder, head rearing up on the right chest (mouth = last point)
function wyrmPath(model, f){
  const P = model.parts, tb = f.box.torso, hb = boxIn(model, "head", f.box.head), pb = boxIn(model, "hips", f.box.hips);
  const hx = tb ? Math.max(.14, tb.max.x - .02) : .24, top = tb ? tb.max.y - .02 : f.torsoTop, z0 = tb ? tb.min.z + .02 : f.torsoZ0, z1 = tb ? tb.max.z - .02 : .16;
  const hbot = hb ? hb.min.y : top + .1, sy = Math.min(top + .02, hbot - WYRM_R * 1.3 - .012);
  const C = [[-hx * .55, top - .4, z1 + .02], [-hx * .78, top - .16, z1 * .75], [-hx - .01, sy, 0], [-hx * .6, top - .17, z0 - .02], [0, top - .2, z0 - .03],
    [hx * .6, top - .17, z0 - .02], [hx + .01, sy, 0], [hx * .82, top - .14, z1 * .75], [hx * .66, top - .3, z1 + .02], [hx * .5, top - .2, z1 + .06]];
  const boxes = [tb, hb, pb], out = crPath(C, 6);
  out.forEach((p, i) => pushOut(p, boxes, wyrmR(i / (out.length - 1)) * 1.12 + .016));
  // resample the pushed curve back to control points (every 6th sample) so the tube follows the cleared path
  const Q = []; for(let i = 0; i < out.length; i += 6) Q.push(out[i]); if(Q[Q.length - 1] !== out[out.length - 1]) Q.push(out[out.length - 1]);
  return { pts: Q, boxes, mouth: Q[Q.length - 1], dir: V.norm(V.sub(Q[Q.length - 1], Q[Q.length - 2])) };
}
function wyrmKey(w){ return w.pts.map(p => p.map(v => Math.round(v * 200)).join(",")).join(";"); }

const SPEAR_T = { draw: .12, stow: .3, idle: 4, idleMove: 1.6, grow: .12 };
export { SPEAR_T };
function kunaiHide(st, on){
  const k = st.model.parts.kunai; if(!k) return;
  if(on && !st.kh){ st.kh = k.children.map(c => c.visible); for(const c of k.children) c.visible = false; }
  else if(!on && st.kh){ k.children.forEach((c, i) => { c.visible = st.kh[i] !== undefined ? st.kh[i] : c.visible; }); st.kh = null; }
}
function spearStow(st){
  st.sheathG.add(st.bladeG); const m = st.mount;
  st.bladeG.position.set(0, 0, 0); st.bladeG.quaternion.identity(); st.bladeG.scale.setScalar(1);
  st.bladeG.visible = !m.hidden; st.mode = "sheathed"; st.t = 0; st.grow = 1; if(st.inner) kunaiHide(st, false);
}
function spearHand(st){
  st.swap = true; st.grow = st.mount.hidden ? 0 : 1; if(st.inner) kunaiHide(st, true);
  hook("burst", st);
}
function startMove(st, kind, from){
  const k = SPEAR_MOVES[kind]; if(!k) return false;
  st.mv = { kind, k, t: 0, from: from || kind, hits: 0 }; st.idle = 0;
  if(st.mode === "sheathed" || st.mode === "sheathing"){ st.mode = "drawing"; st.t = 0; st.swap = false; }
  return true;
}
function stepSpear(st, dt, H){
  const s = (H && H.state) || "idle", m = st.model, ent = H && H.ent; st.castNow = s === "cast";
  // local player: a Toji technique that is a weapon move starts the spear motion as its cast begins
  if(ent && !st.R.own){ const pj = s === "cast" ? ent.pendingJutsu : null; if(pj && TOJI_SPEAR[pj] && (pj !== st.pj || (H.t || 0) < st.pjT)) startMove(st, TOJI_SPEAR[pj], pj); st.pj = pj; st.pjT = H.t || 0; }
  if(blocked(m)){ if(st.mode !== "sheathed") spearStow(st); st.mv = null; return; }
  if(st.mv && (s === "dead" || s === "stunned" || s === "block")) st.mv = null;
  // basic attacks with the equipped spear follow the spear's own motions (keyed to the game's state timer)
  if(!st.R.moveOnly && MOVE_STATES.test(s) && !(st.mv && !st.mv.basic)) st.mv = { kind: s, k: (st.R.movesFor ? st.R.movesFor(st) : st.R.moves || SPEAR_MOVES)[s], t: H.t || 0, basic: true };
  else if(st.mv && st.mv.basic && !MOVE_STATES.test(s)) st.mv = null;
  if((s === "cast" || s === "throw") && !st.mv){ if(st.mode !== "sheathed") spearStow(st); st.idle = 0; return; }   // hands free for signs / throws
  const fight = !!st.mv || (!st.R.moveOnly && (s === "block" || COMBAT.test(s)));
  if(fight){ st.idle = 0; if(st.mode === "sheathed" || st.mode === "sheathing"){ st.mode = "drawing"; st.t = 0; st.swap = false; } }
  else st.idle += dt;
  const mv = st.mv; let pose = null;
  if(mv){ if(!mv.basic) mv.t += dt; if(mv.t >= mv.k.dur && !mv.basic) st.mv = null; else pose = samplePose(mv.k.keys, Math.min(mv.t, mv.k.dur)); }
  if(st.grow < 1 && st.swap) st.grow = Math.min(1, st.grow + dt / SPEAR_T.grow);
  const inHand = () => { if(pose){ (st.R.own ? armToM : armTo)(st, pose); aimSpear(st, pose.d); clearHead(st, pose.d); } else if(s === "block"){ guardArm(st); st.model.parts.armR.sh.updateWorldMatrix(true, true); aimSpear(st, SPEAR_GUARD); clearHead(st, SPEAR_GUARD); } else { st.model.parts.armR.sh.updateWorldMatrix(true, true); st.R.holdFor && armToM(st, st.R.holdFor(st)); aimSpear(st, st.R.hold || SPEAR_HOLD); clearHead(st, st.R.hold || SPEAR_HOLD); } };
  if(st.mode === "drawing"){
    st.t += dt; const k = Math.min(1, st.t / SPEAR_T.draw);
    if(k >= .5 && !st.swap) spearHand(st);
    if(st.swap){ inHand(); reachW(st, (1 - k) * 2 * .7); avoid(st); st.R.two && twoHand(st, s); } else reachW(st, k * 2);
    if(k >= 1){ st.mode = "drawn"; st.t = 0; }
  } else if(st.mode === "drawn"){
    st.t += dt; inHand(); avoid(st); st.R.two && twoHand(st, s);
    const lim = st.R.moveOnly ? SPEAR_T.idleMove : SPEAR_T.idle;
    if(!fight && st.idle > lim && s !== "dodge" && s !== "dead" && s !== "stunned"){ st.mode = "sheathing"; st.t = 0; st.swap = false; }
  } else if(st.mode === "sheathing"){
    st.t += dt; const k = Math.min(1, st.t / SPEAR_T.stow);
    if(k < .55){ inHand(); reachW(st, k * 2); }
    if(k >= .55 && !st.swap2){ const t = st.t; st.swap2 = true; spearStow(st); st.mode = "sheathing"; st.t = t; }
    if(k >= .55) reachW(st, (1 - k) * 2);
    if(k >= 1){ st.mode = "sheathed"; st.t = 0; st.swap2 = false; }
  }
  if(st.mode === "sheathed") st.swap2 = false;
  if(st.mode === "drawn" || (st.mode === "drawing" && st.swap)) hook("frame", st, dt, pose, mv && inWin(mv.k.tr, mv.t));
  else hook("frame", st, dt, null, false);
}
// blend the right arm toward the mount (draw / stow gesture); pose solved per body at attach time
function reachW(st, w){
  if(w <= 0) return; const a = st.model.parts.armR, r = st.reachPose, L = (x, y) => x + (y - x) * Math.min(1, w);
  a.sh.rotation.x = L(a.sh.rotation.x, r[0]); a.sh.rotation.z = L(a.sh.rotation.z, r[1]); a.el.rotation.x = L(a.el.rotation.x, r[2]);
}
const SPEAR_HOLD = V.norm([.12, -.18, 1]), SPEAR_GUARD = V.norm([.6, .72, .34]);
// visual hooks: trails on thrusts, a small burst where the spear leaves its mount. Never required.
function hook(k, ...a){ try{ (HOOK[k] || (() => 0))(...a); }catch(e){ /* visual only */ } }
const HOOK = {
  frame(st, dt, pose, on){ trail(st, dt, on && !LOW && st.lod === 0); flareTick(st, dt); },
  burst(st){
    const g = CONN.game; if(!g || !g.fx || LOW || st.lod > 0) return;
    const p = new T.Vector3(...st.mount.grab); st.model.parts.torso.localToWorld(p);
    g.fx.emit(p, { n: st.mount.kind === "wyrm" ? 10 : 5, color: 0x8a0c18, color2: 0x151515, speed: 1.6, life: .3, size: .25 });
  },
};
let LOW = false;
// ribbon trail behind the spear tip (world space, additive dark crimson, a dozen samples)
const TRN = 12;
function trail(st, dt, on){
  let tr = st.trail;
  if(!tr){
    if(!on) return; const scene = st.model.root.parent; if(!scene) return;
    const g = new T.BufferGeometry(), pos = new Float32Array(TRN * 2 * 3), idx = [];
    for(let i = 0; i + 1 < TRN; i++){ const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = C.toon(st.R.trail || 0x9a0f1e, { unique: true }); m.transparent = true; m.opacity = .55; m.depthWrite = false; m.side = T.DoubleSide; m.blending = 2;
    m.emissive && (st.R.trail ? m.emissive.setHex(st.R.trail).multiplyScalar(.7) : m.emissive.setRGB(.7, .04, .08));
    const mesh = new T.Mesh(g, m); mesh.name = "g3:tj_trail"; mesh.frustumCulled = false; mesh.userData.bake = false; mesh.renderOrder = 3;
    tr = st.trail = { mesh, pos, pts: [], scene, a: new T.Vector3(), b: new T.Vector3() }; scene.add(mesh); stats.trails = (stats.trails || 0) + 1;
  }
  if(on){ st.bladeG.updateWorldMatrix(true, false); tipOf(st, tr.a, tr.b); tr.pts.unshift([tr.a.x, tr.a.y, tr.a.z, tr.b.x, tr.b.y, tr.b.z]); if(tr.pts.length > TRN) tr.pts.length = TRN; }
  else { tr.pts.pop(); tr.pts.length && tr.pts.pop(); }
  if(!tr.pts.length){ tr.mesh.parent && tr.mesh.parent.remove(tr.mesh); tr.mesh.geometry.dispose(); tr.mesh.material.dispose(); st.trail = null; return; }
  const P = tr.pos, last = tr.pts[tr.pts.length - 1];
  for(let i = 0; i < TRN; i++){ const q = tr.pts[i] || last, k = i / (TRN - 1), mx = (q[0] + q[3]) / 2, my = (q[1] + q[4]) / 2, mz = (q[2] + q[5]) / 2, w = 1 - k * .85;
    P.set([mx + (q[0] - mx) * w, my + (q[1] - my) * w, mz + (q[2] - mz) * w, mx + (q[3] - mx) * w, my + (q[4] - my) * w, mz + (q[5] - mz) * w], i * 6); }
  tr.mesh.geometry.attributes.position.needsUpdate = true; tr.mesh.geometry.computeBoundingSphere();
}
function dropTrail(st){ if(st.trail){ st.trail.pts.length = 0; trail(st, 0, false); } }
// game wiring (called by g3d's tick): nullify -> flare on the local spear; remote casts -> spear motion;
// remote duel nullify -> flare on that player's spear. Everything is optional and wrapped.
const NUL = /^(Barrier shattered|Technique broken|Form cut|Nullified)$/;
export const CONN = { game: null, bus: null, juice: null, ck: null, flares: 0, moves: 0 };
export function connect(game){
  if(!game) return CONN; CONN.game = game;
  const lm = () => game.player && game.player.model;
  try{
    const rt = game.ck && game.ck.rt, bus = rt && rt.K && rt.K.D && rt.K.D.bus;
    if(bus && bus !== CONN.bus && typeof bus.on === "function"){
      CONN.bus = bus;
      bus.on("dmg", d => { if(d && typeof d.text === "string" && NUL.test(d.text) && lm() && flare(lm())) CONN.flares++; });
      bus.on("ckev", d => { if(d && d.k === "nul" && lm() && flare(lm())) CONN.flares++; });
    }
  }catch(e){}
  try{
    const j = game.juice;
    if(j && j !== CONN.juice && typeof j.rcast === "function"){
      CONN.juice = j; const o = j.rcast;
      j.rcast = function(p, id){ const r = o.apply(this, arguments); try{ if(p && p.model && move(p.model, id)) CONN.moves++; }catch(e){} return r; };
    }
  }catch(e){}
  try{
    const ck = game.ck;
    if(ck && ck !== CONN.ck && typeof ck.remoteEv === "function"){
      CONN.ck = ck; const o = ck.remoteEv;
      ck.remoteEv = function(p, ev){ try{ if(ev && ev.k === "nul" && p && p.model && flare(p.model)) CONN.flares++; }catch(e){} return o.apply(this, arguments); };
    }
  }catch(e){}
  return CONN;
}
// play a Toji technique's spear motion on a model (remote players: called from the juice rcast replay)
export function move(model, id){
  const st = spearOf(model); if(!st) return false;
  const kind = TOJI_SPEAR[id] || (SPEAR_MOVES[id] && !MOVE_STATES.test(id) ? id : null); if(!kind) return false;
  return startMove(st, kind, id);
}
export function spearOf(model){
  const W = model && model.root && model.root.userData.eqw; if(!W) return null;
  if(W.heavenspear) return W.heavenspear; if(W.tj_wyrm && W.tj_wyrm.inner) return W.tj_wyrm; return null;
}
export function spearState(model){ const st = spearOf(model); return st ? { id: st.id, mode: st.mode, move: st.mv ? st.mv.kind : null, mount: st.mount.kind, inHand: st.bladeG.parent === model.parts.armR.el } : null; }
// emissive edge flare for `secs` (swaps the edge seam to the bright flare swatch on this instance only)
export function flare(model, secs = .35){
  const st = spearOf(model); if(!st) return false; st.flareT = secs;
  for(const c of st.bladeG.children) if(c.isMesh && c.userData.eqsw === "tjedge") c.material = mat("tjflare");
  return true;
}
function flareTick(st, dt){
  if(!(st.flareT > 0)) return; st.flareT -= dt;
  if(st.flareT <= 0) for(const c of st.bladeG.children) if(c.isMesh && c.userData.eqsw === "tjedge") c.material = mat("tjedge");
}
// spear tip and a point along the blade, world space (trails)
export function tipOf(st, out0, out1){
  const e = st.e; e.tip ? (out0.set(...e.tip[0]), out1.set(...e.tip[1])) : (out0.set(0, e.L, 0), out1.set(0, e.L * .25, 0)); st.bladeG.localToWorld(out0); st.bladeG.localToWorld(out1); return out0;
}

/* ------------------------------------------------------------- spear attach */
// mounts: "back" (across the lower back, tip up on the left, grip by the right hip, flat against the body) or
// "wyrm" (hidden inside the Hoard Wyrm's mouth on the right chest). Both are measured from this body.
function spearMount(model, f, useW){
  const k2 = f.k2, tb = f.box.torso;
  if(useW){
    const w = f.wyrm || (f.wyrm = wyrmPath(model, f));
    const pos = V.add(w.mouth, V.mul(w.dir, -.02));
    return { kind: "wyrm", bone: "torso", pos, q: basis(w.dir, Math.abs(w.dir[1]) > .8 ? [0, 0, 1] : [0, 1, 0]), hidden: true, grab: w.mouth, w };
  }
  const hb = boxIn(model, "head", f.box.head), dir = V.norm([-.94, .34, 0]), zh = V.norm([.34, .94, 0]);
  const top = tb ? tb.max.y : f.torsoTop, back = Math.min(tb ? tb.min.z : f.torsoZ0, f.hipZ0) - .036;
  const tipY = Math.min(top - .17, (hb ? hb.min.y : top) - .07), L = .36 * k2;
  const pos = [-.04, tipY - L * dir[1], back];
  const grab = V.add(pos, V.mul(dir, -.56 * .72 * k2));
  return { kind: "back", bone: "torso", pos, q: basis(dir, zh), hidden: false, grab };
}
function attachSpear(model, id, R, f){
  const u = model.root.userData, W = u.eqw || (u.eqw = {}), want = (u.g3 && u.g3.want) || [];
  if(W[id]) detach(model, id);
  const isW = id === "tj_wyrm", inner = !isW || !want.includes("heavenspear"), useW = isW || (!R.own && (want.includes("tj_wyrm") || !!W.tj_wyrm));
  // the equipped spear moves into the wyrm if the wyrm arrives second
  if(isW && W.heavenspear && W.heavenspear.mount.kind !== "wyrm"){ const o = W.heavenspear; detach(model, "heavenspear"); attachSpear(model, "heavenspear", REG.heavenspear, f); if(o.groups) o.reattach = 1; }
  const mount = R.mountFn && !useW ? R.mountFn(model, f) : spearMount(model, f, useW), bone = model.parts[mount.bone];
  const sheathG = new T.Group(); sheathG.name = "g3:" + id + ":sheath"; sheathG.userData.g3small = false;
  sheathG.position.set(...mount.pos); sheathG.quaternion.copy(mount.q); sheathG.scale.setScalar(f.k2);
  const bladeG = new T.Group(); bladeG.name = "g3:" + id;
  const st = { id, R, sheathG, bladeG, mode: "sheathed", t: 0, idle: 99, lod: -1, model, fit: f, mount, inner, grow: 1, ys: null };
  if(isW){ st.wormG = new T.Group(); st.wormG.name = "g3:tj_wyrm:body"; st.wormG.userData.g3small = false; bone.add(st.wormG); }
  st.reachPose = solveReach(model, f, mount.grab).pose;
  bone.add(sheathG); sheathG.add(bladeG);
  setLod(st, 0); W[id] = st; wrap(model); spearStow(st);
  return st.wormG ? [st.wormG, sheathG, bladeG] : [sheathG, bladeG];
}

// the spear is long behind the grip (shaft, pommel, chain): if any point along it would pass through the head
// box, open the right shoulder outward and straighten the elbow a little, re-aim, and try again
const HV = { a: null, b: null, m: null };
function headHit(st){
  const P = st.model.parts, B = st.fit.box.head, e = st.e; if(!B) return false;
  if(!HV.a){ HV.a = new T.Vector3(); HV.m = new T.Matrix4(); }
  st.bladeG.updateWorldMatrix(true, false); P.head.updateWorldMatrix(true, false);
  HV.m.copy(P.head.matrixWorld).invert().multiply(st.bladeG.matrixWorld);
  const y0 = -(e.g + (e.chain || 0)), n = 14;
  for(let i = 0; i <= n; i++){ HV.a.set(0, y0 + (e.L - y0) * i / n, 0).applyMatrix4(HV.m); if(B.distanceToPoint(HV.a) < .045) return true; }
  return false;
}
function clearHead(st, d){
  if(st.lod > 0 || !headHit(st)) return 0;
  const a = st.model.parts.armR; let i = 0;
  for(; i < 10 && headHit(st); i++){ a.sh.rotation.z += .14; a.el.rotation.x *= .9; a.sh.rotation.x = Math.max(a.sh.rotation.x, -2.2) * (i > 5 ? .92 : 1); a.sh.updateWorldMatrix(true, true); aimSpear(st, d); }
  return i;
}

function setLodSpear(st, lod, e){
  for(const G of [st.sheathG, st.bladeG, st.wormG]) if(G) for(let i = G.children.length - 1; i >= 0; i--) if(G.children[i].userData.eqp !== undefined) G.remove(G.children[i]);
  if(st.mount.kind === "back") meshes(st.sheathG, e, "sheath", lod);
  if(st.inner) meshes(st.bladeG, e, "blade", lod);
  let wt = 0;
  if(st.wormG){
    const k = "wyrm:" + wyrmKey(st.mount.w) + "|" + lod, w = getWorm(lod, st.mount.w); w.refs++;
    meshes(st.wormG, { parts: { body: w.parts.body } }, "body", lod); if(st.wormK) releaseKey(st.wormK); st.wormK = k; wt = w.tris;
  }
  e.refs++; if(st.lod !== undefined && st.lod >= 0) release(st.id, st.lod);
  st.lod = lod; st.e = e; st.tris = (st.inner ? e.parts.blade.reduce((a, p) => a + p.tris, 0) : 0) + (st.mount.kind === "back" && e.parts.sheath ? e.parts.sheath.reduce((a, p) => a + p.tris, 0) : 0) + wt;
  if(st.flareT > 0) for(const c of st.bladeG.children) if(c.isMesh && c.userData.eqsw === "tjedge") c.material = mat("tjflare");
}

/* ------------------------------------------- up72: Mythic sword motion + Resonance (cosmetic) */
// Kurogane / Shinkai ride the katana sheath (left hip, cross draw) and the game's own attack timers: light hits at
// ~0.1 s, heavy at ~0.32 s, exactly as with any sword, so damage, speed, reach, stagger and combos stay the game's.
// Only the arm and blade pose, trails, glow and particles differ. Outside hooks (all optional, visual only):
//   globalThis.__SLmythSword(ev, st, worldPoint)  ev: swing | impact | pulse | ripple | draw | ember | inspect
export const MYTH = "my72";
const MK = (t, a, b, c, d, x = {}) => ({ t, a, b, c, d, ...x });
const MREC = (t) => MK(t, -.6, .25, -1.0, [.25, -.3, .92]);
export const MYTH_MOVES = {
  // diagonal cut from high right to low left
  light1: { dur: .34, tr: [[.02, .15]], keys: [MK(0, -1.95, .95, -.55, [.55, .78, .3]), MK(.1, -.65, -.25, -.3, [-.35, -.55, .76], { hit: 1 }), MK(.2, -.58, -.3, -.34, [-.4, -.6, .7]), MREC(.34)] },
  // flat cut right to left with a torso turn
  light2: { dur: .34, tr: [[.02, .16]], keys: [MK(0, -1.15, .95, -.4, [.92, .1, .38], { tw: .4 }), MK(.1, -1.3, -.42, -.24, [-.82, .02, .58], { tw: -.45, hit: 1 }), MK(.2, -1.24, -.46, -.3, [-.86, 0, .52], { tw: -.45 }), { ...MREC(.34), tw: 0 }] },
  // rising cut (combo finisher)
  light3: { dur: .4, tr: [[.03, .19]], keys: [MK(0, -.38, .32, -.6, [.3, -.72, .62]), MK(.11, -2.25, .4, -.28, [.08, .92, .38], { hit: 1 }), MK(.24, -2.2, .38, -.3, [.06, .94, .34]), MREC(.4)] },
  // two-handed overhead
  heavy: { dur: .6, tr: [[.25, .42]], keys: [MK(0, -.85, .6, -.8, [.42, .6, .68]), MK(.26, -2.7, .3, -.38, [0, .96, -.25]), MK(.34, -.95, .1, -.2, [0, -.72, .7], { hit: 1 }), MK(.46, -.72, .1, -.24, [0, -.76, .64]), MREC(.6)] },
  windup: { dur: 9, keys: [MK(0, -.9, .7, -.7, [.5, .6, .62]), MK(.3, -2.2, .5, -.45, [.1, .95, .2])] },
  // inspection: lift the blade upright before the face, lay it flat to show the side, turn the edge, then lower
  inspect: { dur: 2.4, tr: [], keys: [MREC(0), MK(.35, -1.5, .15, -1.55, [0, .98, .2], { tw: .15 }), MK(.85, -1.4, .1, -1.6, [0, .98, .2], { tw: .15, spin: 1 }), MK(1.25, -1.2, -.25, -1.5, [-.95, .1, .3], { tw: .1 }), MK(1.75, -1.2, -.25, -1.5, [-.95, .1, .3], { tw: .1, turn: 1 }), MK(2.1, -.9, .1, -1.2, [.2, -.4, .9]), MREC(2.4)] },
  // idle stance while drawn: low guard, tip forward
  stance: { dur: 1, keys: [MK(0, -.7, .3, -1.1, [.28, -.32, .9])] },
};
const MSW = { sw_kurogane: ["krEdge", "krCrack"], sw_shinkai: ["skEdge", "skFrag"] };
const MATTACK = /^(light[123]|heavy)$/;
const msig = (ev, st, p) => { try{ const f = globalThis.__SLmythSword; f && f(ev, st, p); }catch(e){} };
function mythMats(st){
  const z = st.rz, want = MSW[st.id] || [];
  const fix = G => { for(const c of G.children){ if(c.isMesh && want.includes(c.userData.eqsw) && !c.userData.myInst){ const k = c.userData.eqsw; z.mats[k] = z.mats[k] || mat(k).clone(); z.mats[k].userData.noPulse = 1; c.material = z.mats[k]; c.userData.myInst = 1; } if(c.isGroup) fix(c); } };
  fix(st.bladeG); fix(st.sheathG);
}
function mythGlow(st, dt){
  const z = st.rz, k = st.id === "sw_kurogane" ? 1 : .8; z.pulse = Math.max(0, (z.pulse || 0) - dt * 2.5);
  const base = st.mode === "sheathed" ? .35 : .55, v = base + z.lvl * 1.5 * k + z.pulse * 2.2;
  for(const m of Object.values(z.mats)) if(m.emissiveIntensity !== undefined) m.emissiveIntensity = v;
}
const MTRN = 12;
function mythTrail(st, dt, on){
  let tr = st.mtr; const ruin = st.id === "sw_kurogane", z = st.rz;
  if(!tr){
    if(!on) return; const scene = st.model.root.parent; if(!scene) return;
    const g = new T.BufferGeometry(), pos = new Float32Array(MTRN * 2 * 3), idx = [];
    for(let i = 0; i + 1 < MTRN; i++){ const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = C.toon(ruin ? 0xa0101e : 0x7a4ae0, { unique: true }); m.transparent = true; m.depthWrite = false; m.side = T.DoubleSide; m.blending = 2;
    m.emissive && (ruin ? m.emissive.setRGB(.75, .05, .08) : m.emissive.setRGB(.45, .28, .95));
    const mesh = new T.Mesh(g, m); mesh.name = "g3:myth_trail"; mesh.frustumCulled = false; mesh.userData.bake = false; mesh.renderOrder = 3;
    tr = st.mtr = { mesh, pos, pts: [], scene, a: new T.Vector3(), b: new T.Vector3() }; scene.add(mesh); stats.trails = (stats.trails || 0) + 1;
  }
  tr.mesh.material.opacity = .45 + z.lvl * .4;   // Resonance: a heavier trail as the combo builds
  if(on){ st.bladeG.updateWorldMatrix(true, false); tipOf(st, tr.a, tr.b); tr.pts.unshift([tr.a.x, tr.a.y, tr.a.z, tr.b.x, tr.b.y, tr.b.z]); if(tr.pts.length > MTRN) tr.pts.length = MTRN; }
  else { tr.pts.pop(); tr.pts.length && tr.pts.pop(); }
  if(!tr.pts.length){ tr.mesh.parent && tr.mesh.parent.remove(tr.mesh); tr.mesh.geometry.dispose(); tr.mesh.material.dispose(); st.mtr = null; return; }
  const P = tr.pos, last = tr.pts[tr.pts.length - 1], wk = .8 + z.lvl * .2;
  for(let i = 0; i < MTRN; i++){ const q = tr.pts[i] || last, k = i / (MTRN - 1), mx = (q[0] + q[3]) / 2, my = (q[1] + q[4]) / 2, mz = (q[2] + q[5]) / 2, w = (1 - k * .85) * wk;
    P.set([mx + (q[0] - mx) * w, my + (q[1] - my) * w, mz + (q[2] - mz) * w, mx + (q[3] - mx) * w, my + (q[4] - my) * w, mz + (q[5] - mz) * w], i * 6); }
  tr.mesh.geometry.attributes.position.needsUpdate = true; tr.mesh.geometry.computeBoundingSphere();
}
export function mythDetach(st){
  if(st.mtr){ st.mtr.pts.length = 0; mythTrail(st, 0, false); }
  if(st.rz) for(const m of Object.values(st.rz.mats)) m.dispose();
}
// world tip point of a drawn mythic blade
function mtip(st){ const a = new T.Vector3(), b = new T.Vector3(); st.bladeG.updateWorldMatrix(true, false); tipOf(st, a, b); return a.lerp(b, .35); }
function stepMyth(st, dt, H){
  const s = (H && H.state) || "idle", m = st.model;
  const z = st.rz || (st.rz = { lvl: 0, combo: 0, last: -9, prev: "", insp: -1, clock: 0, mats: {}, emb: 0, pulse: 0, fired: "" });
  z.clock += dt; mythMats(st);
  if(blocked(m)){ if(st.mode !== "sheathed") stowNow(st); z.insp = -1; return; }
  if(s === "cast" || s === "throw"){ if(st.mode !== "sheathed") stowNow(st); z.insp = -1; mythTrail(st, dt, false); mythGlow(st, dt); return; }   // hands free for signs / throws
  // Resonance: count swings in one combo (the game's combo window is short; 1.2 s between swings keeps it going)
  if(MATTACK.test(s) && s !== z.prev){ z.combo = z.clock - z.last < 1.2 ? z.combo + 1 : 1; z.last = z.clock; z.fired = ""; }
  z.prev = s; if(z.clock - z.last > 1.6) z.combo = 0;
  const target = Math.min(1, z.combo / 4); z.lvl += (target - z.lvl) * Math.min(1, dt * (target > z.lvl ? 10 : 1.2));
  const fight = COMBAT.test(s) || s === "block";
  if(z.req){ z.req = 0; if(!fight && s !== "dead" && s !== "stunned" && s !== "dodge"){ z.insp = 0; msig("inspect", st, null); } }
  if(fight){ st.idle = 0; z.insp = -1; if(st.mode === "sheathed" || st.mode === "sheathing"){ holdNow(st); reach(st, 1); st.mode = "drawn"; st.t = 0; msig("draw", st, mtip(st)); } }
  else st.idle += dt;
  if(z.insp >= 0 && (st.mode === "sheathed" || st.mode === "sheathing")){ holdNow(st); st.mode = "drawn"; st.t = 0; z.flour = 0; msig("draw", st, mtip(st)); }
  let on = false;
  if(st.mode === "drawn"){
    st.t += dt; let pose = null, mv = null;
    if(MATTACK.test(s) || s === "windup"){ mv = MYTH_MOVES[s]; pose = samplePose(mv.keys, Math.min(H.t || 0, mv.dur)); on = inWin(mv.tr, H.t || 0); }
    else if(z.insp >= 0){ mv = MYTH_MOVES.inspect; z.insp += dt; pose = samplePose(mv.keys, Math.min(z.insp, mv.dur)); if(z.insp >= mv.dur){ z.insp = -1; st.idle = TIMING.autoSheath * .7; } }
    else if(s === "idle" && st.t > .2){ const k = MYTH_MOVES.stance.keys[0], br = Math.sin(z.clock * 1.6) * .03; pose = { a: k.a + br, b: k.b, c: k.c - br, d: k.d, tw: undefined }; }
    if(pose){ armToM(st, pose); aimSpear(st, pose.d); }
    else if(s === "block"){ guardArm(st); guardPose(st); }
    else holdNow(st);
    // inspect flourishes: a slow turn about the blade's own axis (spin) or a quarter roll showing the edge (turn)
    if(z.insp >= 0 && pose){ const kk = mv.keys; let roll = 0; for(let i = 0; i + 1 < kk.length; i++){ if(z.insp >= kk[i].t && z.insp < kk[i + 1].t){ const u = (z.insp - kk[i].t) / (kk[i + 1].t - kk[i].t); if(kk[i + 1].spin) roll = u * Math.PI * 2; if(kk[i + 1].turn) roll = Math.sin(u * Math.PI) * Math.PI / 2; } } if(roll) st.bladeG.rotateY(roll); }
    if(z.flour >= 0){ z.flour += dt; if(z.flour < .3) st.bladeG.rotateY((1 - z.flour / .3) * Math.PI * 2 * .6); else z.flour = -1; }   // draw flourish
    avoid(st);
    if(pose && pose.hit && mv && z.fired !== s && MATTACK.test(s)){
      z.fired = s; const p = mtip(st); msig("swing", st, p);
      if(z.combo >= 4){ z.pulse = 1; msig("pulse", st, p); }
      if(st.id === "sw_shinkai" && (s === "light3" || s === "heavy")) msig("ripple", st, p);
    }
    if(!fight && z.insp < 0 && st.idle > TIMING.autoSheath && s !== "dodge" && s !== "dead" && s !== "stunned"){ st.mode = "sheathing"; st.t = 0; st.swap = false; }
  } else if(st.mode === "sheathing"){
    st.t += dt; const k = Math.min(1, st.t / TIMING.sheath);
    reach(st, k < .5 ? k * 2 : (1 - k) * 2);
    if(k >= .55 && !st.swap){ st.swap = true; stowNow(st); st.mode = "sheathing"; st.t = k * TIMING.sheath; }
    if(k >= 1){ st.mode = "sheathed"; st.t = 0; }
  }
  mythTrail(st, dt, on && !LOW && st.lod === 0);
  mythGlow(st, dt);
  if(st.core && st.fxOn !== false && st.mode !== "sheathed"){ st.core.rotation.y += dt * 1.4; st.core.position.x = Math.sin(z.clock * 2) * .004; }
  // Kurogane's sheath breathes faint embers (near players only)
  if(st.id === "sw_kurogane" && !LOW && st.lod === 0){ z.emb += dt; if(z.emb > .32){ z.emb = 0; const p = new T.Vector3(0, .06, 0); st.sheathG.localToWorld(p); msig("ember", st, p); } }
}
function armToM(st, p){ // like armTo, but always applies the right-arm pose
  const a = st.model.parts.armR; a.sh.rotation.x = p.a; a.sh.rotation.z = p.b; a.el.rotation.x = p.c;
  if(p.tw !== undefined) st.model.parts.torso.rotation.y = p.tw * .6;
  a.sh.updateWorldMatrix(true, true);
}
// start the inspection on a model that carries a mythic sword (local key / remote event); false if none
export function inspect(model){
  const W = model && model.root && model.root.userData.eqw; if(!W) return false;
  for(const id of ["sw_kurogane", "sw_shinkai"]) if(W[id]){ const st = W[id]; st.rz = st.rz || { lvl: 0, combo: 0, last: -9, prev: "", insp: -1, clock: 0, mats: {}, emb: 0, pulse: 0, fired: "" }; st.rz.req = 1; return id; }
  return false;
}
export function mythState(model){
  const W = model && model.root && model.root.userData.eqw; if(!W) return null;
  for(const id of ["sw_kurogane", "sw_shinkai"]) if(W[id]){ const st = W[id], z = st.rz || {}; return { id, mode: st.mode, lvl: z.lvl || 0, combo: z.combo || 0, insp: z.insp ?? -1, trail: !!st.mtr, inHand: st.bladeG.parent === model.parts.armR.el, glow: Object.values(z.mats || {}).map(m => m.emissiveIntensity) }; }
  return null;
}
