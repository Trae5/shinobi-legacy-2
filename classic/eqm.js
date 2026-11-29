// eqm.js - Shinobi Legacy equipment model registry + sword sheath/draw system (remodel batch 1).
// Loaded lazily by g3d.js (same ?v= as g3d) only when a model needs an item listed here.
// Everything is authored procedurally: raw BufferGeometry, flat toon, shared palette materials.
// Visual code only: never reads or writes saves, inventories or equipment.
let T = null, C = null;          // THREE, context from g3d (matFor, toon, dims)
export const VERSION = "eq1.0";
export const IDS = ["g3_katana", "g3_short", "venuzdor"];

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
};
const FXPAL = { vcore: [.78, .06, .12] }; // emissive accent (one material per swatch, pulses slowly)
const fxMats = new Map();
function mat(sw){
  if(FXPAL[sw]){
    let m = fxMats.get(sw);
    if(!m){
      const c = FXPAL[sw];
      m = C.toon(16777215, { unique: true });
      m.color.setRGB(c[0], c[1], c[2]); m.emissive && m.emissive.setRGB(c[0] * .9, c[1] * .9, c[2] * .9);
      m.emissiveIntensity = .55; m.flatShading = true; m.side = T.DoubleSide; m.userData.eqfx = 1;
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

/* --------------------------------------------------------------- registry */
// rarity: design tier; sheath: where the scabbard sits (anchor + placement); hold: grip in the right hand
export const REG = {
  g3_katana: { rarity: "epic", sheath: "hipL", reach: [-.55, .95, -1.25], hand: .42 },
  g3_short:  { rarity: "rare", sheath: "lowBack", reach: [.55, .35, -1.1], hand: .45 },
  venuzdor:  { rarity: "mythical", sheath: "back", reach: [-2.6, .55, -1.2], hand: .38, fx: 1 },
};
export const has = id => !!REG[id];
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
  e = { parts, L: r.L, g: r.g, refs: 0, idle: 0, tris: Object.values(parts).flat().reduce((a, p) => a + p.tris, 0) };
  stats.built++; cache.set(k, e); return e;
}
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
  const u = model.root.userData, P = model.parts, nm = b => b.children.filter(c => c.isMesh).length, key = (u.g3bodyOn ? "m" : "r") + nm(P.hips) + ":" + nm(P.torso) + ":" + (u.g3ap && u.g3ap.build) + (u.g3ap && u.g3ap.body);
  if(u.eqfit && u.eqfit.k === key) return u.eqfit;
  const d = C.dims(u.g3ap), hp = extent(P.hips, -.3, .14), tr = extent(P.torso, -.2, .75);
  const f = {
    k: key, d,
    hipX: Math.min(.34, Math.max(.15, hp.x || .2)), hipZ0: Math.max(-.34, Math.min(-.08, hp.z0 || -.13)), hipZ1: Math.min(.34, Math.max(.08, hp.z1 || .13)),
    torsoZ0: Math.max(-.32, Math.min(-.1, tr.z0 || -.17)), torsoTop: tr.n ? tr.y1 : .61,
    handY: d.handY, k2: d.mesh ? 1 : d.blk ? 1.08 : 1,
  };
  f.box = { hips: boxOf(P.hips, .045), torso: boxOf(P.torso, .02), head: boxOf(P.head, .03) };
  u.eqfit = f; return f;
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
  for(const p of L){ const m = new T.Mesh(p.geo, p.mat); m.castShadow = true; m.userData.bake = false; m.userData.eqp = lodTag; m.matrixAutoUpdate = true; group.add(m); }
}
function setLod(st, lod){
  if(st.lod === lod) return;
  const e = get(st.id, lod);
  for(const G of [st.sheathG, st.bladeG]) for(let i = G.children.length - 1; i >= 0; i--) if(G.children[i].userData.eqp !== undefined) G.remove(G.children[i]);
  st.core = null;
  meshes(st.sheathG, e, "sheath", lod); meshes(st.bladeG, e, "blade", lod);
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
  const u = model.root.userData, W = u.eqw || (u.eqw = {});
  if(W[id]) detach(model, id);
  const f = fitOf(model), sp = sheathPose(R.sheath, f), bone = model.parts[sp.bone];
  const sheathG = new T.Group(); sheathG.name = "g3:" + id + ":sheath"; sheathG.userData.g3small = false;
  sheathG.position.set(...sp.pos); sheathG.quaternion.copy(sp.q); sheathG.scale.setScalar(f.k2);
  const bladeG = new T.Group(); bladeG.name = "g3:" + id;
  const st = { id, R, sheathG, bladeG, mode: "sheathed", t: 0, idle: 99, lod: -1, model, fit: f, sp };
  bone.add(sheathG); sheathG.add(bladeG);
  setLod(st, 0); W[id] = st; wrap(model); stowNow(st);
  return [sheathG, bladeG];
}
export function detach(model, id){
  const u = model && model.root && model.root.userData, W = u && u.eqw; if(!W || !W[id]) return;
  const st = W[id]; st.sheathG.parent && st.sheathG.parent.remove(st.sheathG); st.bladeG.parent && st.bladeG.parent.remove(st.bladeG);
  if(st.lod >= 0) release(id, st.lod);
  if(st.mode !== "sheathed" && st.armHint) st.armHint = 0;
  delete W[id];
}
export const state = (model, id) => { const W = model && model.root.userData.eqw; return W && W[id] ? W[id].mode : null; };

/* ----------------------------------------------- sheath / draw state machine */
export const TIMING = { autoSheath: 6, sheath: .34, draw: .12 };
const COMBAT = /^(light|heavy|attack|windup)/;
function stowNow(st){
  st.bladeG.parent !== st.sheathG && st.sheathG.add(st.bladeG); st.bladeG.position.set(0, 0, 0); st.bladeG.quaternion.identity(); st.bladeG.scale.setScalar(1);
  st.mode = "sheathed"; st.t = 0; fxVis(st);
}
function holdNow(st){
  const P = st.model.parts, el = P.armR.el, f = st.fit, q = HOLD_Q(), R = st.R, e = st.e;
  st.bladeG.parent !== el && el.add(st.bladeG);
  const off = new T.Vector3(0, e.g * R.hand, 0).applyQuaternion(q);   // grip point at the hand
  st.bladeG.quaternion.copy(q); st.bladeG.position.set(off.x, f.handY + off.y, off.z);
  st.bladeG.scale.setScalar(f.k2 * (f.d.hand > 1 ? 1.04 : 1)); fxVis(st);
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
  }
  gc();
}
export function pulse(dt){ // slow emissive breathing on FX swatches (shared, so one update for everyone)
  pulseT += dt; for(const m of fxMats.values()) m.emissiveIntensity = .45 + .25 * (.5 + .5 * Math.sin(pulseT * 1.6));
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
