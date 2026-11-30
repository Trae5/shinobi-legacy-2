/* colossus_deckart.js (up53): the art pass for the TETSUGAMI interior. Visual only: no room, door, lift, collider, terminal
   or route is touched. Original designs.
   - dress(g, r, lite): static mecha structure merged into the room's own mesh (so the room's damage tint, lockdown strobe and
     start-up lighting still apply): curved hull ribs and frames, a ceiling spine beam with layered accent strips per deck
     zone, colour-coded pipe runs (coolant blue, steam grey, power orange) built as real tubes with bends, flanges, brackets
     and bulkhead collars, routed as continuous runs from room to room and deck to deck, cable trays, valves, hanging cables
     and cladding for the furniture you bump into. Every piece is mounted on a wall, floor or ceiling.
   - build(T, IN, dk, lite): per room, one textured skin mesh (armoured wall panels with bevels and bolts, vents, hazard
     stripes round the doors, diamond-plate and grated floors, ceiling panels, stencils; one canvas atlas) and one
     energy-conduit mesh (glowing lines that pulse out from the reactor; one small canvas, scrolled). Both join the room in
     dk.byRoom, so the up51 per-room culling switches them with the room.
   - animate(IN, t, dt, ctx): flows the conduits with the reactor and keeps the art's tint in step with the room lighting.
   - prune(IN): takes out the old back-wall posts (full mode) that stood across a doorway. */
import * as L from "./colossus_lay.js?v=up61";
import * as D from "./colossus_decks.js?v=up61";

export const ART_VERSION = "up53";
const STATS = { pipes: 0, elbows: 0, flanges: 0, collars: 0, ribs: 0, rooms: 0 };

/* ------------------------------------------------------------------ palette: one lighting zone per deck */
const ZONE = {
  cmd:   { light: 0xc8f8ff, light2: 0x38d8ff, wall: 0x46525e, wall2: 0x33404b, floor: 0x48505a, ceil: 0x262d35, trim: 0x2a313a, metal: 0x6c7a88, glow: 0x46e8ff },
  eng:   { light: 0xffc27a, light2: 0xff8a2a, wall: 0x52493f, wall2: 0x3e362f, floor: 0x4a443d, ceil: 0x2a2420, trim: 0x2e2824, metal: 0x857058, glow: 0xffa040 },
  crew:  { light: 0xffe4bc, light2: 0xffb46a, wall: 0x564e47, wall2: 0x433c36, floor: 0x524a42, ceil: 0x302a26, trim: 0x352e29, metal: 0x8a7660, glow: 0xffc890 },
  ops:   { light: 0xdcffe4, light2: 0x5cf08c, wall: 0x48524c, wall2: 0x36403b, floor: 0x46504a, ceil: 0x252c28, trim: 0x2a312d, metal: 0x6e8276, glow: 0x7dffa8 },
  lower: { light: 0xff9a5c, light2: 0xe0401e, wall: 0x453c37, wall2: 0x342d29, floor: 0x403731, ceil: 0x1e1917, trim: 0x261f1c, metal: 0x7a5a42, glow: 0xff6a30 }
};
export const PIPE = { coolant: 0x2f7fd0, steam: 0xb4bcc6, power: 0xd8741e, dark: 0x3a4048, brass: 0xb08a3a, hazard: 0xe0b23a, black: 0x16181c, red: 0xc83a32 };
export function zoneId(id){ const d = D.ROOM_DECK[id]; if(id === "head") return "cmd"; if(id === "chestLo" || id === "chestUp") return "eng"; if(!d || d === "limbs") return "lower"; return d; }
export const zoneOf = id => ZONE[zoneId(id)];

/* ------------------------------------------------------------------ small vector + colour helpers */
const V = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; } };
const LDIR = V.norm([0.35, 0.9, 0.45]);
export function mulc(c, k){ const r = Math.min(255, (c >> 16 & 255) * k), g = Math.min(255, (c >> 8 & 255) * k), b = Math.min(255, (c & 255) * k); return (r << 16) | (g << 8) | b; }
export function mix(a, b, k){ const f = s => (a >> s & 255) * (1 - k) + (b >> s & 255) * k; return (Math.round(f(16)) << 16) | (Math.round(f(8)) << 8) | Math.round(f(0)); }
/* fake lighting baked into vertex colours (the interior is unlit): soft key light from above, a little rim, a top sheen */
function lit(col, n){ const d = V.dot(n, LDIR), k = 0.5 + 0.42 * Math.max(0, d) + 0.1 * Math.max(0, -d) + 0.22 * Math.pow(Math.max(0, n[1]), 6); return mulc(col, k); }
const rgb = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];

/* ------------------------------------------------------------------ raw triangle writers (into a colossus_gfx Geo: p, c) */
function tri(g, a, b, c, ca, cb, cc){ g.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); const A = rgb(ca), B = rgb(cb == null ? ca : cb), C = rgb(cc == null ? ca : cc); g.c.push(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2]); }
function quad(g, a, b, c, d, ca, cb, cc, cd){ tri(g, a, b, c, ca, cb, cc); tri(g, a, c, d, ca, cc, cd == null ? ca : cd); }
/* an axis-aligned box with baked light; skip = faces to leave out */
export function box(g, b, col, skip = {}, flat){
  const [x0, y0, z0, x1, y1, z1] = b, C = n => flat ? col : lit(col, n);
  if(!skip.px) quad(g, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], C([1, 0, 0]));
  if(!skip.nx) quad(g, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], C([-1, 0, 0]));
  if(!skip.py) quad(g, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], C([0, 1, 0]));
  if(!skip.ny) quad(g, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], C([0, -1, 0]));
  if(!skip.pz) quad(g, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], C([0, 0, 1]));
  if(!skip.nz) quad(g, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], C([0, 0, -1]));
}
const glowBox = (g, b, col, skip) => box(g, b, col, skip, true);
/* an oriented box: centre c, half axes u v w (w = the face you see) */
function obox(g, c, u, v, w, col, skip = {}){
  if(V.dot(V.cross(u, v), w) < 0) u = V.mul(u, -1);   // keep the axes right-handed so every face winds outward
  const P = (a, b, k) => V.add(c, V.add(V.mul(u, a), V.add(V.mul(v, b), V.mul(w, k))));
  const F = (n, a, b, cc, d) => quad(g, a, b, cc, d, lit(col, V.norm(n)));
  if(!skip.w) F(w, P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1));
  if(!skip.nw) F(V.mul(w, -1), P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1));
  if(!skip.u) F(u, P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1));
  if(!skip.nu) F(V.mul(u, -1), P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1));
  if(!skip.v) F(v, P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1));
  if(!skip.nv) F(V.mul(v, -1), P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1));
}

/* ------------------------------------------------------------------ tubes: a ring swept along a path (parallel transport) */
function frames(P){
  const n = P.length, T = [];
  for(let i = 0; i < n; i++){ const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; T.push(V.norm(V.sub(b, a))); }
  const up = Math.abs(T[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let N = V.norm(V.cross(V.cross(T[0], up), T[0])); const F = [];
  for(let i = 0; i < n; i++){ N = V.norm(V.sub(N, V.mul(T[i], V.dot(N, T[i])))); F.push([T[i], N, V.cross(T[i], N)]); }
  return F;
}
/* sweep(g, P, r, col, sides, o): o.capA / o.capB close the ends, o.flat = unlit colour, o.uv = write u along the length into o.uvOut */
export function sweep(g, P, r, col, sides = 6, o = {}){
  if(P.length < 2) return 0; const F = frames(P), rings = [], ns = [], n0 = g.p.length;
  for(let i = 0; i < P.length; i++){ const [, N, B] = F[i], R = [], RN = [];
    for(let j = 0; j < sides; j++){ const a = (j + 0.5) / sides * Math.PI * 2, nn = V.add(V.mul(N, Math.cos(a)), V.mul(B, Math.sin(a))); R.push(V.add(P[i], V.mul(nn, r))); RN.push(nn); }
    rings.push(R); ns.push(RN); }
  const C = nn => o.flat ? col : lit(col, nn);
  for(let i = 0; i < P.length - 1; i++) for(let j = 0; j < sides; j++){ const k = (j + 1) % sides;
    quad(g, rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j], C(ns[i][j]), C(ns[i][k]), C(ns[i + 1][k]), C(ns[i + 1][j])); }
  if(o.capA){ const c = P[0], cc = C(V.mul(F[0][0], -1)); for(let j = 0; j < sides; j++) tri(g, c, rings[0][(j + 1) % sides], rings[0][j], cc); }
  if(o.capB){ const m = P.length - 1, c = P[m], cc = C(F[m][0]); for(let j = 0; j < sides; j++) tri(g, c, rings[m][j], rings[m][(j + 1) % sides], cc); }
  return (g.p.length - n0) / 9;
}
/* round the corners of a polyline: quadratic bends of radius rb, k points per bend */
export function rounded(pts, rb, k = 3){
  if(pts.length < 3) return pts.slice(); const out = [pts[0]];
  for(let i = 1; i < pts.length - 1; i++){ const a = pts[i - 1], p = pts[i], b = pts[i + 1], d1 = V.sub(p, a), d2 = V.sub(b, p), l1 = V.len(d1), l2 = V.len(d2);
    const u1 = V.mul(d1, 1 / l1), u2 = V.mul(d2, 1 / l2); if(V.dot(u1, u2) > 0.999){ out.push(p); continue; }
    const rr = Math.min(rb, l1 * 0.45, l2 * 0.45), s = V.sub(p, V.mul(u1, rr)), e = V.add(p, V.mul(u2, rr)); STATS.elbows++;
    for(let j = 0; j <= k; j++){ const t = j / k, q = V.add(V.add(V.mul(s, (1 - t) * (1 - t)), V.mul(p, 2 * t * (1 - t))), V.mul(e, t * t)); out.push(q); } }
  out.push(pts[pts.length - 1]); return out;
}

/* ------------------------------------------------------------------ the walls of a room: holes (doors, windows, lift shafts) */
export function holesOf(r){
  const b = r.box, H = { px: [], nx: [], pz: [], nz: [], py: [], ny: [] };
  for(const d of L.DOORS){ if(d.kind === "elev") continue; if(d.a !== r.id && d.b !== r.id && !(r.id === "chestLo" && (d.a === "chestUp" || d.b === "chestUp"))) continue; const c = d.box;
    if(c[0] < b[0] && c[3] > b[0]) H.nx.push([c[2], c[5], c[1], c[4], "door"]); if(c[0] < b[3] && c[3] > b[3]) H.px.push([c[2], c[5], c[1], c[4], "door"]);
    if(c[2] < b[2] && c[5] > b[2]) H.nz.push([c[0], c[3], c[1], c[4], "door"]); if(c[2] < b[5] && c[5] > b[5]) H.pz.push([c[0], c[3], c[1], c[4], "door"]); }
  for(const w of r.win){ const f = w.axis === "x" ? (Math.abs(w.at - b[3]) < 0.01 ? "px" : "nx") : (Math.abs(w.at - b[5]) < 0.01 ? "pz" : "nz"); H[f].push([w.u0, w.u1, w.v0, w.v1, "win"]); }
  for(const e of L.ELEVS){ const lo = e.stops[0].y - 0.4, hi = e.stops[e.stops.length - 1].y + 2.95, ex0 = e.x - e.w / 2, ex1 = e.x + e.w / 2, ez0 = e.z - e.d / 2, ez1 = e.z + e.d / 2;
    if(ex1 <= b[0] || ex0 >= b[3] || ez1 <= b[2] || ez0 >= b[5]) continue;
    // the shaft itself stands in the room: keep the skin off its footprint on floor and ceiling
    if(lo < b[1] + 0.01 && hi > b[1] - 0.01) H.ny.push([ex0 - 0.08, ex1 + 0.08, ez0 - 0.08, ez1 + 0.08, "shaft"]);
    if(lo < b[4] + 0.01 && hi > b[4] - 0.01) H.py.push([ex0 - 0.08, ex1 + 0.08, ez0 - 0.08, ez1 + 0.08, "shaft"]);
    // a shaft against a wall: no panels behind it
    for(const [f, at, u0, u1] of [["nx", b[0], ez0, ez1], ["px", b[3], ez0, ez1], ["nz", b[2], ex0, ex1], ["pz", b[5], ex0, ex1]]){
      const near = f[1] === "x" ? (Math.abs((f === "nx" ? ex0 : ex1) - at) < 0.3) : (Math.abs((f === "nz" ? ez0 : ez1) - at) < 0.3); if(near) H[f].push([u0, u1, Math.max(lo, b[1]), Math.min(hi, b[4]), "shaft"]); } }
  // service platforms: the deck and its hazard frame stay clear on the floor above and below, and its rails on the walls
  for(const P of L.PLATS){ const h = P.hs + 0.32, f = [P.x - h, P.x + h, P.z - h, P.z + h, "plat"];
    if(P.x + h <= b[0] || P.x - h >= b[3] || P.z + h <= b[2] || P.z - h >= b[5]) continue;
    if(Math.abs(P.y0 - b[1]) < 0.05 || Math.abs(P.y1 - b[1]) < 0.05) H.ny.push(f);
    if(Math.abs(P.y0 - b[4]) < 0.05 || Math.abs(P.y1 - b[4]) < 0.05 || (P.y0 < b[4] && P.y1 > b[4])) H.py.push(f); }
  return H;
}
export function cutRects(rects, holes){
  let out = rects;
  for(const h of holes){ const nx = [];
    for(const r of out){ const [a0, a1, b0, b1] = r;
      if(h[0] >= a1 || h[1] <= a0 || h[2] >= b1 || h[3] <= b0){ nx.push(r); continue; }
      const c0 = Math.max(a0, h[0]), c1 = Math.min(a1, h[1]), d0 = Math.max(b0, h[2]), d1 = Math.min(b1, h[3]);
      if(b0 < d0) nx.push([a0, a1, b0, d0]); if(d1 < b1) nx.push([a0, a1, d1, b1]); if(a0 < c0) nx.push([a0, c0, d0, d1]); if(c1 < a1) nx.push([c1, a1, d0, d1]); }
    out = nx; }
  return out.filter(r => r[1] - r[0] > 0.02 && r[3] - r[2] > 0.02);
}
const hits = (rect, holes, m = 0) => holes.some(h => !(h[0] >= rect[1] + m || h[1] <= rect[0] - m || h[2] >= rect[3] + m || h[3] <= rect[2] - m));

/* ------------------------------------------------------------------ pipe network (world coords), clipped room by room */
const PR = { coolant: 0.1, power: 0.085, steam: 0.07, riser: 0.13 };
let NET = null;
function network(){
  if(NET) return NET; const runs = [];
  const run = (kind, pts, o = {}) => runs.push({ kind, pts, r: o.r || PR[kind], col: o.col || PIPE[kind === "riser" ? "coolant" : kind], full: !!o.full });
  const PK = D.PACK;
  for(const lv of D.LEVELS){ const top = lv.top, yP = top - 0.27, tall = top - lv.y > 4;
    // the back-wall mains: through every room's bulkheads, end to end of the dorsal pack
    run("coolant", [[PK.x0, yP, PK.rz0 + 0.28], [PK.x1, yP, PK.rz0 + 0.28]]);
    run("power", [[PK.x0, top - 0.55, PK.rz0 + 0.25], [PK.x1, top - 0.55, PK.rz0 + 0.25]]);
    if(tall) run("steam", [[PK.x0, top - 0.85, PK.rz0 + 0.24], [PK.x1, top - 0.85, PK.rz0 + 0.24]], { full: true });
    // the corridor tray: coolant (feeds the rooms) and power, from the hull riser to the Dorsal Lift shaft
    run("coolant", [[-9.75, yP, -9.25], [7.6, yP, -9.25]]);
    run("power", [[PK.x0, yP, -8.85], [7.6, yP, -8.85]]);
    if(tall) run("steam", [[PK.x0, top - 0.55, PK.cz0 + 0.2], [7.6, top - 0.55, PK.cz0 + 0.2]], { full: true });
    // a feeder into every room: tee off the tray, through the corridor wall, across the ceiling, into the back-wall main
    for(const r of D.XROOMS){ if(r.box[1] !== lv.y || r.id.endsWith("C")) continue; const xc = r.box[0] + 0.5; run("coolant", [[xc, yP, -9.25], [xc, yP, PK.rz0 + 0.28]]); } }
  // the hull riser: one coolant main up through all five corridors, floor to roof
  run("riser", [[-9.75, D.LEVELS[0].y, -9.25], [-9.75, D.LEVELS[4].top, -9.25]]);
  // the reactor hall: two coolant risers up the back wall, one main across under the catwalk level
  run("coolant", [[-7.6, 42, -5.95], [-7.6, 59.5, -5.95]]); run("coolant", [[8.4, 42, -5.95], [8.4, 59.5, -5.95]]);
  run("power", [[-11, 59.05, -6.3], [11, 59.05, -6.3]]); run("steam", [[-11, 58.3, 6.3], [11, 58.3, 6.3]], { full: true });
  // hip deck, cargo bay, cockpit, limbs: runs along their long walls
  run("coolant", [[-10.4, 39.7, -4.9], [10.4, 39.7, -4.9]]); run("power", [[-10.4, 39.45, -4.92], [10.4, 39.45, -4.92]]);
  run("power", [[-5.5, 33.6, 4.72], [4.4, 33.6, 4.72]]); run("coolant", [[-5.5, 33.6, -4.72], [4.4, 33.6, -4.72]]);
  run("coolant", [[-5.8, 69.1, -5.0], [5.8, 69.1, -5.0]]); run("power", [[-5.8, 68.85, -5.02], [5.8, 68.85, -5.02]], { full: true });
  for(const s of [-1, 1]){ const lim = (x0, x1, y, z) => run("power", [[x0, y, z], [x1, y, z]]);
    lim(s * 11.4, s * 18.6, 59.7, -3.72); lim(s * 12.1, s * 17.9, 39.2, -2.62);
    run("coolant", [[s * 3.9, 19.2, 2.82], [s * 10.1, 19.2, 2.82]].map(p => [s > 0 ? p[0] : p[0], p[1], p[2]])); run("coolant", [[s * 3.6, 3.35, 7.12], [s * 10.4, 3.35, 7.12]]); }
  NET = runs; return runs;
}
/* clip an axis-aligned polyline to a box: chains of points inside, with which ends were cut by a wall */
function clip(pts, b, e = 0.001){
  const inside = p => p[0] >= b[0] - e && p[0] <= b[3] + e && p[1] >= b[1] - e && p[1] <= b[4] + e && p[2] >= b[2] - e && p[2] <= b[5] + e;
  const chains = []; let cur = null;
  for(let i = 0; i < pts.length - 1; i++){ const a = pts[i], c = pts[i + 1]; let t0 = 0, t1 = 1;
    for(let k = 0; k < 3; k++){ const d = c[k] - a[k], lo = b[k], hi = b[k + 3]; if(Math.abs(d) < 1e-9){ if(a[k] < lo - e || a[k] > hi + e){ t0 = 1; t1 = 0; } continue; }
      let u0 = (lo - a[k]) / d, u1 = (hi - a[k]) / d; if(u0 > u1) [u0, u1] = [u1, u0]; t0 = Math.max(t0, u0); t1 = Math.min(t1, u1); }
    if(t0 >= t1 - 1e-6){ if(cur){ chains.push(cur); cur = null; } continue; }
    const p0 = V.add(a, V.mul(V.sub(c, a), t0)), p1 = V.add(a, V.mul(V.sub(c, a), t1));
    if(!cur){ cur = { pts: [p0], cutA: t0 > 1e-6 || !inside(a) ? wallAt(p0, b) : null, cutB: null }; }
    cur.pts.push(p1); if(t1 < 1 - 1e-6){ cur.cutB = wallAt(p1, b); chains.push(cur); cur = null; } }
  if(cur){ const last = cur.pts[cur.pts.length - 1]; cur.cutB = onWall(last, b) ? wallAt(last, b) : null; chains.push(cur); }
  for(const ch of chains){ if(!ch.cutA && onWall(ch.pts[0], b)) ch.cutA = wallAt(ch.pts[0], b); }
  return chains.filter(ch => V.len(V.sub(ch.pts[ch.pts.length - 1], ch.pts[0])) > 0.05);
}
const onWall = (p, b) => [0, 1, 2].some(k => Math.abs(p[k] - b[k]) < 0.002 || Math.abs(p[k] - b[k + 3]) < 0.002);
function wallAt(p, b){ let best = null, bd = 1e9; for(let k = 0; k < 3; k++) for(const [s, v] of [[-1, b[k]], [1, b[k + 3]]]){ const d = Math.abs(p[k] - v); if(d < bd){ bd = d; best = { k, s }; } } return best; }

/* one pipe chain: tube + bends + flanges every so often + a bulkhead collar where it passes a wall + wall brackets */
function pipeChain(g, ch, P, b, lite, st){
  const r = P.r, sides = 6, pts = rounded(ch.pts, r * 2.6, lite ? 2 : 3); sweep(g, pts, r, P.col, sides); st.pipes++;
  const corners = ch.pts.length - 2; st.elbows += Math.max(0, corners);
  const L0 = ch.pts, flange = (p, d) => { const a = V.sub(p, V.mul(d, 0.03)), c = V.add(p, V.mul(d, 0.03)); sweep(g, [a, c], r * 1.45, mulc(P.col, 0.8), sides, { capA: true, capB: true }); st.flanges++; };
  for(let i = 0; i < L0.length - 1; i++){ const a = L0[i], c = L0[i + 1], d = V.norm(V.sub(c, a)), len = V.len(V.sub(c, a)), step = lite ? 6.5 : 2.4;
    const n = Math.floor(len / step); for(let j = 1; j <= n; j++){ const t = j / (n + 1); flange(V.add(a, V.mul(V.sub(c, a), t)), d); }
    // brackets: a standoff from the nearest wall or ceiling to the pipe, every few metres
    if(len > (lite ? 3.0 : 1.2)){ const m = Math.max(1, Math.floor(len / (lite ? 5.0 : 2.4))); for(let j = 0; j < m; j++){ const p = V.add(a, V.mul(V.sub(c, a), (j + 0.5) / m + (n % 2 ? 0 : 0.5 / (n + 1)) * 0)); bracket(g, p, d, r, b, lite); } } }
  for(const [cut, p, d] of [[ch.cutA, L0[0], V.norm(V.sub(L0[1], L0[0]))], [ch.cutB, L0[L0.length - 1], V.norm(V.sub(L0[L0.length - 2], L0[L0.length - 1]))]]){
    if(!cut) continue; collar(g, p, cut, r); st.collars++; void d; }
}
/* a pipe run a room's props own (e.g. the boiler's steam line), clipped to the room, with collars where it meets a wall */
export function pipeRun(g, r, pts, kind, lite){ const P = { r: PR[kind] || 0.08, col: PIPE[kind] || PIPE.dark }; let n = 0; for(const ch of clip(pts, r.box)){ pipeChain(g, ch, P, r.box, lite, STATS); n++; } return n; }
function collar(g, p, cut, r){ const s = r * 1.75, t = 0.05, k = cut.k, sgn = cut.s, c = PIPE.dark;
  const bx = [p[0] - s, p[1] - s, p[2] - s, p[0] + s, p[1] + s, p[2] + s]; if(sgn < 0){ bx[k] = p[k]; bx[k + 3] = p[k] + t; } else { bx[k] = p[k] - t; bx[k + 3] = p[k]; }
  const skip = {}; skip[["nx", "ny", "nz"][k]] = sgn < 0; skip[["px", "py", "pz"][k]] = sgn > 0; box(g, bx, c, skip);
  // a ring of bolts reads as a ring of studs: four small studs round the collar
  void 0; }
function bracket(g, p, d, r, b, lite){
  // the nearest surface perpendicular to the pipe
  let best = null, bd = 1e9; for(let k = 0; k < 3; k++){ if(Math.abs(d[k]) > 0.5) continue; for(const [s, v] of [[-1, b[k]], [1, b[k + 3]]]){ const dist = Math.abs(p[k] - v); if(dist < bd){ bd = dist; best = { k, s, v }; } } }
  if(!best || bd > 0.9) return; const k = best.k, w = r * 0.9, bx = [p[0] - w, p[1] - w, p[2] - w, p[0] + w, p[1] + w, p[2] + w];
  const along = d.findIndex(v => Math.abs(v) > 0.5); bx[along] = p[along] - 0.05; bx[along + 3] = p[along] + 0.05;
  if(best.s < 0){ bx[k] = best.v; bx[k + 3] = p[k]; } else { bx[k] = p[k]; bx[k + 3] = best.v; }
  box(g, bx, PIPE.dark, best.s < 0 ? { ["n" + "xyz"[k]]: true } : { ["p" + "xyz"[k]]: true }); if(lite) return; // clamp band round the pipe
  const cb = [p[0] - r * 1.12, p[1] - r * 1.12, p[2] - r * 1.12, p[0] + r * 1.12, p[1] + r * 1.12, p[2] + r * 1.12]; cb[along] = p[along] - 0.035; cb[along + 3] = p[along] + 0.035; box(g, cb, 0x4a5058);
}
function valve(g, p, axis, r, col){
  // a gate valve: a body on the pipe, a stem and a handwheel (rim of eight segments, two spokes)
  const bd = [p[0] - r * 1.6, p[1] - r * 1.6, p[2] - r * 1.6, p[0] + r * 1.6, p[1] + r * 1.6, p[2] + r * 1.6]; box(g, bd, PIPE.dark);
  const up = axis === 1 ? [0, 0, 1] : [0, -1, 0], s0 = V.add(p, V.mul(up, r * 1.6)), s1 = V.add(p, V.mul(up, r * 1.6 + 0.22)); sweep(g, [s0, s1], 0.02, 0x8a8f96, 4, { capB: true });
  const R = 0.16, ring = []; const e1 = axis === 1 ? [1, 0, 0] : [1, 0, 0], e2 = V.cross(up, e1); for(let i = 0; i <= 8; i++){ const a = i / 8 * Math.PI * 2; ring.push(V.add(s1, V.add(V.mul(e1, Math.cos(a) * R), V.mul(e2, Math.sin(a) * R)))); }
  sweep(g, ring, 0.022, col, 4); sweep(g, [V.add(s1, V.mul(e1, -R)), V.add(s1, V.mul(e1, R))], 0.015, col, 3); sweep(g, [V.add(s1, V.mul(e2, -R)), V.add(s1, V.mul(e2, R))], 0.015, col, 3);
}

/* ------------------------------------------------------------------ hull ribs: wall legs, a two-step haunch, a ceiling beam */
function rib(g, b, axis, at, side, o){
  // axis "x": a rib in the y-z plane at x = at, legs on the z walls; "z": in the x-y plane at z = at, legs on the x walls
  const { th = 0.22, dep = 0.15, hn = 0.55, col, holes = {}, legs = [true, true], lite } = o, [x0, y0, z0, x1, y1, z1] = b, h2 = th / 2;
  const legFace = axis === "x" ? ["nz", "pz"] : ["nx", "px"], lo = axis === "x" ? z0 : x0, hi = axis === "x" ? z1 : x1, n = 0;
  const legBox = (s, v0, v1) => { const w0 = s < 0 ? lo : hi - dep, w1 = s < 0 ? lo + dep : hi;
    if(axis === "x") box(g, [at - h2, v0, w0, at + h2, v1, w1], col, s < 0 ? { nz: true } : { pz: true }); else box(g, [w0, v0, at - h2, w1, v1, at + h2], col, s < 0 ? { nx: true } : { px: true }); };
  for(const [i, s] of [[0, -1], [1, 1]]){ if(!legs[i]) continue; const H = (holes[legFace[i]] || []).filter(hh => hh[0] < at + h2 + 0.05 && hh[1] > at - h2 - 0.05);
    let ranges = [[y0, y1 - hn]]; for(const hh of H) ranges = ranges.flatMap(([a, c]) => hh[2] >= c || hh[3] <= a ? [[a, c]] : [[a, Math.max(a, hh[2] - 0.05)], [Math.min(c, hh[3] + 0.05), c]]).filter(([a, c]) => c - a > 0.3);
    for(const [a, c] of ranges) legBox(s, a, c);
    // the haunch: two angled plates from the wall into the ceiling
    if(!lite){ const pA = s < 0 ? [lo + dep / 2, y1 - hn] : [hi - dep / 2, y1 - hn], pM = s < 0 ? [lo + hn * 0.35, y1 - hn * 0.35] : [hi - hn * 0.35, y1 - hn * 0.35], pB = s < 0 ? [lo + hn, y1 - dep / 2] : [hi - hn, y1 - dep / 2];
      for(const [q0, q1] of [[pA, pM], [pM, pB]]){ const mid = [(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2], dw = q1[0] - q0[0], dv = q1[1] - q0[1], l = Math.hypot(dw, dv) / 2 + 0.04;
        const t = axis === "x" ? [0, dv, dw] : [dw, dv, 0], tl = V.norm(t), nrm = axis === "x" ? V.norm([0, dw * -s, dv * s]) : V.norm([dv * s, -dw * s, 0]);
        const c = axis === "x" ? [at, mid[1], mid[0]] : [mid[0], mid[1], at], u = axis === "x" ? [h2, 0, 0] : [0, 0, h2];
        obox(g, c, u, V.mul(tl, l), V.mul(nrm, dep / 2), col, {}); } }
    else { const w0 = s < 0 ? lo : hi - hn, w1 = s < 0 ? lo + hn : hi; if(axis === "x") box(g, [at - h2, y1 - hn, w0, at + h2, y1, w1], col, { py: true }); else box(g, [w0, y1 - hn, at - h2, w1, y1, at + h2], col, { py: true }); } }
  // ceiling beam between the haunches
  const c0 = lo + (legs[0] ? hn - 0.02 : 0), c1 = hi - (legs[1] ? hn - 0.02 : 0);
  if(c1 > c0){ if(axis === "x") box(g, [at - h2, y1 - dep, c0, at + h2, y1, c1], col, { py: true }); else box(g, [c0, y1 - dep, at - h2, c1, y1, at + h2], col, { py: true }); }
  // a lit edge on the beam's face, in the zone's light
  if(o.edge && c1 > c0){ const e = 0.025; if(axis === "x") glowBox(g, [at - e, y1 - dep - 0.012, c0 + 0.2, at + e, y1 - dep, c1 - 0.2], o.edge, { py: true }); else glowBox(g, [c0 + 0.2, y1 - dep - 0.012, at - e, c1 - 0.2, y1 - dep, at + e], o.edge, { py: true }); }
  return n;
}

/* ------------------------------------------------------------------ dress a room (static, merged into the room mesh) */
export function stats(){ return { ...STATS }; }
export function resetStats(){ for(const k in STATS) STATS[k] = 0; }
export function dress(g, r, lite){
  if(r.id === "chestUp") return 0; const n0 = g.p.length, b = r.box, [x0, y0, z0, x1, y1, z1] = b, Z = zoneOf(r.id), H = holesOf(r), kind = (D.INFO[r.id] || {}).kind;
  const W = x1 - x0, Dz = z1 - z0, Ht = y1 - y0, xc = (x0 + x1) / 2, zc = (z0 + z1) / 2; STATS.rooms++;
  // 1) ceiling spine: a beam over the old flat light strip, with an accent strip each side
  const along = W >= Dz ? "x" : "z";
  if(along === "x" && W > 2.2){ const a = x0 + 0.85, c = x1 - 0.85; box(g, [a, y1 - 0.2, zc - 0.25, c, y1, zc + 0.25], Z.trim, { py: true });
    glowBox(g, [a + 0.1, y1 - 0.2, zc - 0.29, c - 0.1, y1 - 0.12, zc - 0.25], Z.light2, { py: true, pz: true }); glowBox(g, [a + 0.1, y1 - 0.2, zc + 0.25, c - 0.1, y1 - 0.12, zc + 0.29], Z.light2, { py: true, nz: true });
    glowBox(g, [a + 0.3, y1 - 0.205, zc - 0.05, c - 0.3, y1 - 0.2, zc + 0.05], Z.light, { py: true }); }
  else if(W > 2.2){ box(g, [x0 + 0.85, y1 - 0.2, zc - 0.25, x1 - 0.85, y1, zc + 0.25], Z.trim, { py: true }); box(g, [xc - 0.25, y1 - 0.16, z0 + 0.6, xc + 0.25, y1, z1 - 0.6], Z.trim, { py: true });
    glowBox(g, [xc - 0.05, y1 - 0.165, z0 + 0.9, xc + 0.05, y1 - 0.16, z1 - 0.9], Z.light, { py: true }); }
  // 2) hull ribs / frames
  const ribCol = mix(Z.wall2, 0x1c2026, 0.35), isPack = D.ROOM_DECK[r.id] && r.id.startsWith("dk_") && r.id !== "dk_cargo";
  if(kind === "corridor"){
    const xs = []; const step = lite ? 6.2 : 2.6; for(let x = x0 + (lite ? 2.2 : 1.3); x < 7.4; x += step) xs.push(x);
    for(const x of xs){ const blocked = hh => hh[0] < x + 0.35 && hh[1] > x - 0.35 && hh[2] < y0 + 2.6; const back = !(H.nz || []).some(blocked), front = !(H.pz || []).some(blocked) && !L.PLATS.some(P => Math.abs(P.x - x) < P.hs + 0.5 && P.z > z0 && P.z < z1 + 0.2 && (Math.abs(P.y0 - y0) < 0.1 || Math.abs(P.y1 - y0) < 0.1));
      rib(g, b, "x", x, 0, { col: ribCol, holes: H, legs: [back, front], hn: Ht > 4 ? 0.7 : 0.45, dep: 0.14, lite, edge: Z.light2 }); STATS.ribs++; } }
  else if(isPack){ for(const x of [x0 + 0.15, x1 - 0.15]){ rib(g, b, "x", x, 0, { col: ribCol, holes: H, legs: [true, false], hn: Ht > 4 ? 0.8 : 0.5, dep: 0.15, lite, edge: !lite && Ht > 4 ? Z.light2 : 0 }); STATS.ribs++; }
    if(W > 5.2 && !lite){ rib(g, b, "x", xc, 0, { col: ribCol, holes: H, legs: [true, false], hn: Ht > 4 ? 0.8 : 0.5, dep: 0.12, lite }); STATS.ribs++; } }
  else if(r.id === "chestLo"){ for(const z of lite ? [-4.8, 4.8] : [-4.8, -2.4, 2.6, 4.8]){ rib(g, b, "z", z, 0, { col: ribCol, holes: H, hn: 1.6, dep: 0.3, th: 0.4, lite, edge: Z.light2 }); STATS.ribs++; } }
  else { // cockpit, hip, cargo, limbs: frames across the short span
    const spanX = W >= Dz, n = Math.max(2, Math.round((spanX ? W : Dz) / (lite ? 4.5 : 2.4)));
    for(let i = 0; i < n; i++){ const t = (i + 0.5) / n, at = spanX ? x0 + W * t : z0 + Dz * t; rib(g, b, spanX ? "x" : "z", at, 0, { col: ribCol, holes: H, hn: Math.min(0.7, Ht * 0.18), dep: 0.13, th: 0.2, lite, edge: r.id === "head" ? Z.light2 : 0 }); STATS.ribs++; } }
  // 3) pipe runs (clipped to this room) and the reactor's conduit housings
  for(const P of network()){ if(P.full && lite) continue; for(const ch of clip(P.pts, b)) pipeChain(g, ch, P, b, lite, STATS); }
  // tees where a room feeder meets a main: a hub block
  if(isPack && kind !== "corridor"){ const yP = y1 - 0.27, hx = x0 + 0.5; box(g, [hx - 0.15, yP - 0.15, z0 + 0.13, hx + 0.15, yP + 0.15, z0 + 0.43], PIPE.dark); }
  if(kind === "corridor"){ const yP = y1 - 0.27; for(const rr of D.XROOMS){ if(rr.box[1] !== y0 || rr.id.endsWith("C")) continue; const hx = rr.box[0] + 0.5; box(g, [hx - 0.14, yP - 0.14, -9.39, hx + 0.14, yP + 0.14, -9.11], PIPE.dark); }
    box(g, [-9.92, y1 - 0.45, -9.42, -9.58, y1 - 0.09, -9.08], PIPE.dark);   // riser manifold
    if(!lite){ valve(g, [-6.0 + (y0 % 3), y1 - 0.27, -8.85], 1, PR.power, PIPE.red); valve(g, [1.2, y1 - 0.27, -9.25], 1, PR.coolant, PIPE.red); } }
  if(isPack && kind !== "corridor" && !lite && W > 3.5) valve(g, [x1 - 0.9, y1 - 0.55, z0 + 0.25], 0, PR.power, PIPE.red);
  // 4) cable tray (corridors) and hanging cables
  if(kind === "corridor"){ const ty = y0 + 2.52; box(g, [x0 + 0.05, ty, z0, 7.55, ty + 0.035, z0 + 0.22], 0x30353c, { nz: true }); box(g, [x0 + 0.05, ty, z0 + 0.2, 7.55, ty + 0.12, z0 + 0.225], 0x3a4048, { nz: true });
    for(const [dz, c] of lite ? [[0.11, 0x24282e]] : [[0.06, 0x24282e], [0.11, 0x6a2a24], [0.16, 0x23384a]]) sweep(g, [[x0 + 0.05, ty + 0.07, z0 + dz], [7.55, ty + 0.07, z0 + dz]], lite ? 0.04 : 0.028, c, lite ? 4 : 5); }
  if(!lite && (kind === "corridor" || Ht > 4)){ const sag = (a, c) => { const pts = []; for(let i = 0; i <= 6; i++){ const t = i / 6; pts.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.35, a[2] + (c[2] - a[2]) * t]); } sweep(g, pts, 0.022, 0x1e2226, 3); };
    if(kind === "corridor") for(let x = x0 + 2.4; x < 6.5; x += 5.2) sag([x, y1 - 0.02, z1 - 0.5], [x + 2.2, y1 - 0.02, z1 - 0.45]); else sag([x0 + 0.9, y1 - 0.02, z1 - 0.7], [x1 - 0.9, y1 - 0.02, z1 - 0.9]); }
  // 5) floor: grated walkway edging and the energy channel rails (the glow itself is the conduit mesh)
  if(kind === "corridor"){ const zf = -9.62; box(g, [x0 + 0.05, y0, zf - 0.08, 7.5, y0 + 0.03, zf - 0.06], 0x23272d, { ny: true }); box(g, [x0 + 0.05, y0, zf + 0.06, 7.5, y0 + 0.03, zf + 0.08], 0x23272d, { ny: true }); }
  // 6) wall rail: a handrail at hand height on the long walls (over the old flat section stripe)
  if(isPack && kind !== "corridor" && !lite){ for(const x of [x0 + 0.01, x1 - 0.11]) { const zz0 = z0 + 0.4, zz1 = z1 - 1.4; if(zz1 > zz0 && !hits([zz0, zz1, y0 + 1.1, y0 + 1.45], x < xc ? H.nx : H.px)) box(g, [x, y0 + 1.22, zz0, x + 0.1, y0 + 1.38, zz1], 0x3a4048); } }
  // 7) floor-edge light: a thin glowing kick strip along the walls
  const kick = (a, c) => glowBox(g, a, c, { ny: true });
  if(Ht > 2.5){ const kc = mulc(Z.light2, 0.75);
    if(kind === "corridor") kick([x0 + 0.3, y0 + 0.13, z1 - 0.025, 7.4, y0 + 0.16, z1 - 0.005], kc);
    else if(isPack){ kick([x0 + 0.3, y0 + 0.13, z0 + 0.085, x1 - 0.3, y0 + 0.16, z0 + 0.1], kc); } }
  // 8) cladding for the furniture you bump into: a dark plinth and a top lip
  for(const s of r.solids){ if(s.prop === "drawn") continue; const e = 0.015; box(g, [s[0] - e, s[1], s[2] - e, s[3] + e, s[1] + 0.1, s[5] + e], 0x1f2328, { ny: true }); box(g, [s[0] - e, s[4] - 0.05, s[2] - e, s[3] + e, s[4] + 0.004, s[5] + e], mix(Z.metal, 0x22262c, 0.4), { ny: true }); }
  return (g.p.length - n0) / 9;
}

/* ------------------------------------------------------------------ the texture atlas (wall skins, floors, decals) */
const CELL = { armorA: 0, armorB: 1, vent: 2, hazard: 3, diamond: 4, grate: 5, ceil: 6, rib: 7, tags: 8, volt: 9, clear: 10, tech: 11, mark: 12, white: 13, chevron: 14, lift: 15 };
function drawAtlas(c, S){
  const C = S / 4; const at = i => [(i % 4) * C, Math.floor(i / 4) * C];
  const rr = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
  const bolt = (x, y, s) => { rr(x - s, y - s, s * 2, s * 2, "#9aa3ad"); rr(x - s * 0.4, y - s * 0.4, s * 0.8, s * 0.8, "#4a5058"); };
  const plate = (i, base, hi, lo, opt = {}) => { const [x, y] = at(i), m = C * 0.04, bv = C * 0.05;
    rr(x, y, C, C, lo); rr(x + m, y + m, C - 2 * m, C - 2 * m, base);
    rr(x + m, y + m, C - 2 * m, bv, hi); rr(x + m, y + m, bv, C - 2 * m, hi); rr(x + m, y + C - m - bv, C - 2 * m, bv, lo); rr(x + C - m - bv, y + m, bv, C - 2 * m, lo);
    if(opt.inset){ const k = C * 0.22; rr(x + k, y + k, C - 2 * k, C - 2 * k, opt.inset); rr(x + k, y + k, C - 2 * k, C * 0.02, lo); rr(x + k, y + C - k, C - 2 * k, C * 0.02, hi); }
    if(opt.ribs) for(let j = 0; j < 5; j++){ const yy = y + C * (0.22 + j * 0.13); rr(x + C * 0.12, yy, C * 0.76, C * 0.05, lo); rr(x + C * 0.12, yy + C * 0.05, C * 0.76, C * 0.015, hi); }
    for(const [u, v] of [[0.11, 0.11], [0.89, 0.11], [0.11, 0.89], [0.89, 0.89], [0.5, 0.11], [0.5, 0.89]]) bolt(x + C * u, y + C * v, C * 0.022);
    // wear: a few scuffs
    c.fillStyle = "rgba(0,0,0,0.18)"; for(let j = 0; j < 6; j++) c.fillRect(x + C * (0.15 + ((j * 37) % 70) / 100), y + C * (0.2 + ((j * 53) % 60) / 100), C * 0.08, C * 0.012); };
  plate(CELL.armorA, "#7c838c", "#a7aeb6", "#3c4148", { inset: "#6e757e" });
  plate(CELL.armorB, "#8c939b", "#b4bbc2", "#454a52", { ribs: true });
  { const [x, y] = at(CELL.vent); rr(x, y, C, C, "#3a3f46"); rr(x + C * 0.08, y + C * 0.08, C * 0.84, C * 0.84, "#15181c"); for(let j = 0; j < 9; j++){ const yy = y + C * (0.12 + j * 0.088); rr(x + C * 0.1, yy, C * 0.8, C * 0.04, "#6a7078"); rr(x + C * 0.1, yy + C * 0.04, C * 0.8, C * 0.012, "#9aa1a8"); } bolt(x + C * 0.05, y + C * 0.05, C * 0.02); bolt(x + C * 0.95, y + C * 0.95, C * 0.02); }
  { const [x, y] = at(CELL.hazard); rr(x, y, C, C, "#e0b23a"); c.fillStyle = "#16181c"; for(let j = -4; j < 8; j++){ c.beginPath(); c.moveTo(x + j * C * 0.25, y + C); c.lineTo(x + j * C * 0.25 + C * 0.125, y + C); c.lineTo(x + j * C * 0.25 + C * 0.125 + C, y); c.lineTo(x + j * C * 0.25 + C, y); c.closePath(); c.fill(); } }
  { const [x, y] = at(CELL.diamond); rr(x, y, C, C, "#8a9098"); for(let i = 0; i < 8; i++) for(let j = 0; j < 8; j++){ const cx = x + (i + 0.5) * C / 8, cy = y + (j + 0.5) * C / 8, s = C / 26; c.fillStyle = "#c2c8ce"; c.save(); c.translate(cx, cy); c.rotate((i + j) % 2 ? 0.7 : -0.7); c.fillRect(-s * 1.6, -s * 0.35, s * 3.2, s * 0.7); c.restore(); }
    rr(x, y, C, C * 0.02, "#5a6068"); rr(x, y, C * 0.02, C, "#5a6068"); }
  { const [x, y] = at(CELL.grate); rr(x, y, C, C, "#ffffff"); for(let j = 0; j <= 10; j++){ rr(x + j * C / 10 - C * 0.018, y, C * 0.036, C, "#2a2e33"); rr(x, y + j * C / 10 - C * 0.018, C, C * 0.036, "#3a3f45"); } rr(x, y, C, C * 0.05, "#55595f"); rr(x, y + C * 0.95, C, C * 0.05, "#55595f"); }
  plate(CELL.ceil, "#5a6067", "#70767d", "#2a2e33", { inset: "#4a4f56" });
  { const [x, y] = at(CELL.rib); const gr = c.createLinearGradient(x, y, x + C, y); gr.addColorStop(0, "#5a6068"); gr.addColorStop(0.5, "#a0a7ae"); gr.addColorStop(1, "#4a5058"); c.fillStyle = gr; c.fillRect(x, y, C, C); for(let j = 0; j < 6; j++) bolt(x + C * 0.5, y + C * (0.1 + j * 0.16), C * 0.025); }
  { const [x, y] = at(CELL.tags); const T = [["COOLANT", "#2f7fd0"], ["STEAM", "#8a929c"], ["POWER", "#d8741e"], ["REACTOR FEED", "#2ee8c8"]];
    for(let j = 0; j < 4; j++){ const yy = y + j * C / 4; rr(x, yy, C, C / 4, "#1a1d21"); rr(x + C * 0.03, yy + C * 0.03, C * 0.94, C / 4 - C * 0.06, T[j][1]); c.fillStyle = "#0e1013"; c.font = "bold " + Math.round(C * 0.11) + "px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(T[j][0] + " ▶", x + C / 2, yy + C / 8 + 1); } }
  { const [x, y] = at(CELL.volt); rr(x, y, C, C, "#e0b23a"); rr(x + C * 0.05, y + C * 0.05, C * 0.9, C * 0.9, "#f2c84a"); c.fillStyle = "#16181c"; c.beginPath(); c.moveTo(x + C * 0.5, y + C * 0.12); c.lineTo(x + C * 0.86, y + C * 0.66); c.lineTo(x + C * 0.14, y + C * 0.66); c.closePath(); c.fill();
    c.fillStyle = "#f2c84a"; c.beginPath(); c.moveTo(x + C * 0.53, y + C * 0.24); c.lineTo(x + C * 0.42, y + C * 0.44); c.lineTo(x + C * 0.52, y + C * 0.44); c.lineTo(x + C * 0.46, y + C * 0.6); c.lineTo(x + C * 0.6, y + C * 0.38); c.lineTo(x + C * 0.5, y + C * 0.38); c.closePath(); c.fill();
    c.fillStyle = "#16181c"; c.font = "bold " + Math.round(C * 0.1) + "px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("HIGH VOLTAGE", x + C / 2, y + C * 0.8); }
  { const [x, y] = at(CELL.clear); rr(x, y, C, C, "#8a9098"); c.strokeStyle = "#e0b23a"; c.lineWidth = C * 0.05; c.strokeRect(x + C * 0.08, y + C * 0.08, C * 0.84, C * 0.84); c.fillStyle = "#e0b23a"; c.font = "bold " + Math.round(C * 0.15) + "px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("KEEP", x + C / 2, y + C * 0.38); c.fillText("CLEAR", x + C / 2, y + C * 0.62); }
  { const [x, y] = at(CELL.tech); plate(CELL.tech, "#6e757e", "#9aa1a8", "#33383e"); rr(x + C * 0.18, y + C * 0.18, C * 0.64, C * 0.34, "#14181c"); for(let j = 0; j < 6; j++) rr(x + C * (0.22 + j * 0.1), y + C * (0.46 - (j % 3) * 0.08), C * 0.06, C * (0.04 + (j % 3) * 0.08), j % 2 ? "#3fe0c8" : "#ffb44a");
    for(let j = 0; j < 4; j++){ rr(x + C * (0.2 + j * 0.16), y + C * 0.62, C * 0.1, C * 0.14, "#1e2226"); rr(x + C * (0.22 + j * 0.16), y + C * (0.64 + (j % 2) * 0.05), C * 0.06, C * 0.05, "#c8ccd0"); } }
  { const [x, y] = at(CELL.mark); rr(x, y, C, C, "#7c838c"); c.fillStyle = "#2a2e33"; c.font = "bold " + Math.round(C * 0.34) + "px serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("鉄神", x + C / 2, y + C * 0.42); c.font = "bold " + Math.round(C * 0.1) + "px monospace"; c.fillText("TETSUGAMI", x + C / 2, y + C * 0.8); }
  { const [x, y] = at(CELL.white); rr(x, y, C, C, "#ffffff"); }
  { const [x, y] = at(CELL.chevron); rr(x, y, C, C, "#26292e"); c.fillStyle = "#e0b23a"; for(let j = 0; j < 3; j++){ const xx = x + C * (0.12 + j * 0.28); c.beginPath(); c.moveTo(xx, y + C * 0.2); c.lineTo(xx + C * 0.14, y + C * 0.2); c.lineTo(xx + C * 0.3, y + C * 0.5); c.lineTo(xx + C * 0.14, y + C * 0.8); c.lineTo(xx, y + C * 0.8); c.lineTo(xx + C * 0.16, y + C * 0.5); c.closePath(); c.fill(); } }
  { const [x, y] = at(CELL.lift); rr(x, y, C, C, "#1a1d21"); c.fillStyle = "#3fe0c8"; c.beginPath(); c.moveTo(x + C * 0.3, y + C * 0.42); c.lineTo(x + C * 0.5, y + C * 0.18); c.lineTo(x + C * 0.7, y + C * 0.42); c.closePath(); c.fill(); c.beginPath(); c.moveTo(x + C * 0.3, y + C * 0.58); c.lineTo(x + C * 0.5, y + C * 0.82); c.lineTo(x + C * 0.7, y + C * 0.58); c.closePath(); c.fill(); }
}
const cellUV = (i, u0 = 0, v0 = 0, u1 = 1, v1 = 1) => { const cx = i % 4, cy = Math.floor(i / 4), pad = 0.004; const U = t => (cx + pad + t * (1 - 2 * pad)) / 4, Vv = t => 1 - (cy + pad + (1 - t) * (1 - 2 * pad)) / 4; return [U(u0), Vv(v0), U(u1), Vv(v1)]; };

/* skin builder: textured quads with vertex tint */
class Skin { constructor(){ this.p = []; this.u = []; this.c = []; }
  quad(A, B, C, Dd, uv, cols){ const [u0, v0, u1, v1] = uv, U = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], P = [A, B, C, Dd], cs = Array.isArray(cols) ? cols : [cols, cols, cols, cols];
    for(const i of [0, 1, 2, 0, 2, 3]){ this.p.push(P[i][0], P[i][1], P[i][2]); this.u.push(U[i][0], U[i][1]); const k = rgb(cs[i]); this.c.push(k[0], k[1], k[2]); } }
  get tris(){ return this.p.length / 9; } }
/* one face of the room: f = px nx py ny pz nz; rect in (u, v) of that face (u, v as in colossus_gfx wall()) */
function faceQuad(S, b, f, rect, uv, cols, off = 0.008){
  const [x0, y0, z0, x1, y1, z1] = b, [a0, a1, c0, c1] = rect; let P;
  if(f === "px"){ const x = x1 - off; P = [[x, c0, a0], [x, c0, a1], [x, c1, a1], [x, c1, a0]]; }
  else if(f === "nx"){ const x = x0 + off; P = [[x, c0, a1], [x, c0, a0], [x, c1, a0], [x, c1, a1]]; }
  else if(f === "pz"){ const z = z1 - off; P = [[a1, c0, z], [a0, c0, z], [a0, c1, z], [a1, c1, z]]; }
  else if(f === "nz"){ const z = z0 + off; P = [[a0, c0, z], [a1, c0, z], [a1, c1, z], [a0, c1, z]]; }
  else if(f === "ny"){ const y = y0 + off; P = [[a0, y, c1], [a1, y, c1], [a1, y, c0], [a0, y, c0]]; }
  else { const y = y1 - off; P = [[a0, y, c0], [a1, y, c0], [a1, y, c1], [a0, y, c1]]; }
  const cs = Array.isArray(cols) ? cols : [cols, cols, cols, cols];
  // the u axis of the texture runs left to right as you face the wall
  S.quad(P[0], P[1], P[2], P[3], uv, cs);
}
/* tile a rect of a face with cells, cutting holes; band(v) picks the cell + tint */
function tile(S, b, f, u0, u1, v0, v1, step, bands, holes, flipU){
  const nU = Math.max(1, Math.round((u1 - u0) / step)), du = (u1 - u0) / nU;
  for(let i = 0; i < nU; i++){ const a0 = u0 + i * du, a1 = a0 + du;
    for(let j = 0; j < bands.length; j++){ const B = bands[j], c0 = B.v0, c1 = B.v1; if(c1 <= v0 || c0 >= v1) continue; const cell = typeof B.cell === "function" ? B.cell(i) : B.cell;
      for(const rc of cutRects([[a0, a1, Math.max(v0, c0), Math.min(v1, c1)]], holes)){
        let s0 = (rc[0] - a0) / du, s1 = (rc[1] - a0) / du; if(flipU){ const t = 1 - s1; s1 = 1 - s0; s0 = t; } const t0 = (rc[2] - c0) / (c1 - c0), t1 = (rc[3] - c0) / (c1 - c0);
        const cols = B.grad ? (() => { const lo = mix(B.tint, B.grad, t0), hi = mix(B.tint, B.grad, t1); return f === "ny" || f === "py" ? [B.tint, B.tint, B.tint, B.tint] : [lo, lo, hi, hi]; })() : B.tint;
        faceQuad(S, b, f, rc, cellUV(cell, s0, t0, s1, t1), cols); } } }
}
export function skin(r, lite){
  const S = new Skin(); if(r.id === "chestUp") return S; const b = r.box, [x0, y0, z0, x1, y1, z1] = b, Z = zoneOf(r.id), H = holesOf(r), Ht = y1 - y0, kind = (D.INFO[r.id] || {}).kind;
  const step = lite ? 2.3 : 1.5, wallT = mix(Z.wall, 0xffffff, 0.05), wall2 = Z.wall2, top = mulc(Z.wall, 1.12);
  const bands = Ht > 2.7 ? [{ v0: y0, v1: y0 + 1.15, cell: CELL.armorA, tint: mulc(wall2, 0.85), grad: wall2 },
    { v0: y0 + 1.15, v1: Ht > 4 ? y1 - 1.0 : y1 - 0.6, cell: i => (i % 4 === 2 && !lite) ? CELL.tech : CELL.armorB, tint: wallT, grad: top },
    { v0: Ht > 4 ? y1 - 1.0 : y1 - 0.6, v1: y1, cell: i => i % 3 === 1 ? CELL.vent : CELL.rib, tint: mulc(wall2, 0.9) }]
    : [{ v0: y0, v1: y0 + 1.0, cell: CELL.armorA, tint: mulc(wall2, 0.85), grad: wall2 }, { v0: y0 + 1.0, v1: y1, cell: CELL.armorB, tint: wallT, grad: top }];
  if(lite && bands.length === 3){ bands[1].v1 = y1; bands.pop(); }
  const hz = f => H[f].filter(h => h[4] !== "shaft" || true);
  tile(S, b, "nz", x0, x1, y0, y1, step, bands, hz("nz")); tile(S, b, "pz", x0, x1, y0, y1, step, bands, hz("pz"), true);
  tile(S, b, "nx", z0, z1, y0, y1, step, bands, hz("nx"), true); tile(S, b, "px", z0, z1, y0, y1, step, bands, hz("px"));
  // floor: diamond plate, with a grated walkway (under-floor glow shows through the grate in the zone colour)
  const gl = mulc(Z.glow, 0.85), fl = Z.floor;
  if(kind === "corridor"){ tile(S, b, "ny", x0, x1, z0, z1, lite ? 2.5 : 1.6, [{ v0: z0, v1: -9.2, cell: CELL.diamond, tint: fl }, { v0: -9.2, v1: -8.1, cell: CELL.grate, tint: gl }, { v0: -8.1, v1: z1, cell: CELL.diamond, tint: fl }], H.ny); }
  else if(D.ROOM_DECK[r.id] && r.id.startsWith("dk_") && r.id !== "dk_cargo"){ const dr = L.DOORS.find(d => d.b === r.id && d.id.startsWith("dkd_")), dx0 = dr ? dr.box[0] + 0.1 : x0, dx1 = dr ? dr.box[3] - 0.1 : x0;
    const solids = r.solids.map(s => [s[0], s[3], s[2], s[5]]);
    for(const rc of cutRects([[x0, x1, z0, z1]], [[dx0, dx1, -12.6, z1, 0]].concat(H.ny))) tile(S, b, "ny", rc[0], rc[1], rc[2], rc[3], lite ? 2.5 : 1.6, [{ v0: z0, v1: z1, cell: CELL.diamond, tint: fl }], []);
    tile(S, b, "ny", dx0, dx1, -12.6, z1, 1.1, [{ v0: -12.6, v1: z1, cell: CELL.grate, tint: gl }], H.ny.concat(solids)); }
  else tile(S, b, "ny", x0, x1, z0, z1, lite ? 2.5 : 1.6, [{ v0: z0, v1: z1, cell: (i) => i % 5 === 2 ? CELL.grate : CELL.diamond, tint: fl }], H.ny);
  // ceiling panels
  tile(S, b, "py", x0, x1, z0, z1, lite ? 2.6 : 1.7, [{ v0: z0, v1: z1, cell: CELL.ceil, tint: Z.ceil }], H.py);
  // hazard frames round every door (room side), on top of the panels
  for(const f of ["nx", "px", "nz", "pz"]) for(const h of H[f]){ if(h[4] !== "door") continue; const w = 0.16, [a0, a1, c0, c1] = h, hc = 0xe8e0d0;
    faceQuad(S, b, f, [a0 - w, a0, c0, c1 + w], cellUV(CELL.hazard, 0, 0, 0.3, 1), hc, 0.014); faceQuad(S, b, f, [a1, a1 + w, c0, c1 + w], cellUV(CELL.hazard, 0.7, 0, 1, 1), hc, 0.014);
    faceQuad(S, b, f, [a0, a1, c1, c1 + w], cellUV(CELL.hazard, 0, 0.4, 1, 0.6), hc, 0.014); }
  // stencils: pipe tags in the corridors, a high-voltage plate in the power rooms, the maker's mark, KEEP CLEAR at the lift
  const tag = (f, u, v, row, w = 0.9) => faceQuad(S, b, f, [u, u + w, v, v + w / 4], cellUV(CELL.tags, 0, (3 - row) / 4, 1, (4 - row) / 4), 0xffffff, 0.016);
  if(kind === "corridor"){ tag("nz", -8.6, y1 - 0.75, 0); tag("nz", 0.4, y1 - 0.75, 2); tag("pz", 4.5, y0 + 2.0, 3); faceQuad(S, b, "ny", [6.2, 7.5, -9.0, -7.6], cellUV(CELL.clear), 0xffffff, 0.012);
    faceQuad(S, b, "pz", [-1.2, 0.2, y0 + 1.3, y0 + 2.7], cellUV(CELL.mark), mulc(Z.wall, 1.4), 0.016); faceQuad(S, b, "ny", [x0 + 0.1, x0 + 0.9, -9.4, -8.0], cellUV(CELL.chevron), 0xffffff, 0.012); }
  if(kind === "power" || kind === "aux" || kind === "reactor") faceQuad(S, b, "nz", [x1 - 1.0, x1 - 0.4, y0 + 1.5, y0 + 2.1], cellUV(CELL.volt), 0xffffff, 0.016);
  if(kind === "boiler" || kind === "fuel") tag("nz", x0 + 0.4, y1 - 1.2, 1, 0.8);
  if(r.id === "head") faceQuad(S, b, "nz", [-0.7, 0.7, 67.4, 68.8], cellUV(CELL.mark), mulc(Z.wall, 1.4), 0.016);
  return S;
}

/* ------------------------------------------------------------------ energy conduits (pulse mesh): glowing lines from the reactor */
class Glow { constructor(){ this.p = []; this.u = []; } get tris(){ return this.p.length / 9; } }
function glowTube(G, pts, r, sides = 5, flat){
  // u runs along the length (metres / 1.4), so the scrolling texture flows along the conduit
  let acc = 0; const us = [0]; for(let i = 1; i < pts.length; i++){ acc += V.len(V.sub(pts[i], pts[i - 1])); us.push(acc / 1.4); }
  if(flat){ // a flat strip on a floor: [p0, p1], width 2r
    for(let i = 0; i < pts.length - 1; i++){ const a = pts[i], c = pts[i + 1], d = V.norm(V.sub(c, a)), s = V.mul(V.norm(V.cross(d, [0, 1, 0])), r), y = 0.012;
      const A = [a[0] - s[0], a[1] + y, a[2] - s[2]], B = [a[0] + s[0], a[1] + y, a[2] + s[2]], C = [c[0] + s[0], c[1] + y, c[2] + s[2]], Dd = [c[0] - s[0], c[1] + y, c[2] - s[2]];
      const P = [A, C, Dd, A, B, C], U = [[us[i], 0], [us[i + 1], 1], [us[i + 1], 0], [us[i], 0], [us[i], 1], [us[i + 1], 1]];
      for(let k = 0; k < 6; k++){ G.p.push(P[k][0], P[k][1], P[k][2]); G.u.push(U[k][0], U[k][1]); } } return; }
  const F = frames(pts), R = pts.map((p, i) => { const [, N, B] = F[i], ring = []; for(let j = 0; j < sides; j++){ const a = (j + 0.5) / sides * Math.PI * 2; ring.push(V.add(p, V.add(V.mul(N, Math.cos(a) * r), V.mul(B, Math.sin(a) * r)))); } return ring; });
  for(let i = 0; i < pts.length - 1; i++) for(let j = 0; j < sides; j++){ const k = (j + 1) % sides, a = R[i][j], bq = R[i][k], c = R[i + 1][k], d = R[i + 1][j];
    for(const [P, U] of [[a, [us[i], j / sides]], [bq, [us[i], (j + 1) / sides]], [c, [us[i + 1], (j + 1) / sides]], [a, [us[i], j / sides]], [c, [us[i + 1], (j + 1) / sides]], [d, [us[i + 1], j / sides]]]){ G.p.push(P[0], P[1], P[2]); G.u.push(U[0], U[1]); } }
}
/* conduits per room, plus their static housings (bracket rings) into the room mesh g when given */
export function conduits(r, lite, g){
  const G = new Glow(), b = r.box, [x0, y0, z0, x1, y1, z1] = b, kind = (D.INFO[r.id] || {}).kind, Z = zoneOf(r.id);
  const tube = (pts, rad = 0.045) => { const P = rounded(pts, 0.25, lite ? 2 : 3); glowTube(G, P, rad, lite ? 4 : 6);
    if(g && !lite){ for(let i = 0; i < pts.length - 1; i++){ const a = pts[i], c = pts[i + 1], len = V.len(V.sub(c, a)), d = V.norm(V.sub(c, a)), n = Math.max(1, Math.floor(len / 2.0));
      for(let j = 0; j <= n; j++){ const p = V.add(a, V.mul(V.sub(c, a), j / n)); sweep(g, [V.sub(p, V.mul(d, 0.025)), V.add(p, V.mul(d, 0.025))], rad * 1.7, 0x2a2f36, lite ? 4 : 6, { capA: true, capB: true }); } } } };
  const strip = (pts, w = 0.035) => glowTube(G, pts, w, 0, true);
  if(kind === "corridor"){ const y = y0, zf = -9.62; strip([[7.5, y, zf], [x0 + 0.1, y, zf]]);
    if(y0 >= 42 && y0 < 59){ strip([[6.4, y, z1 - 0.05], [6.4, y, zf]]); } }
  else if(r.id === "chestLo"){ for(const s of [-1, 1]){ const x = s < 0 ? -5.0 : 5.0; tube([[s * 2.3, 42.12, 0.4], [x, 42.12, 0.4], [x, 42.12, -6.3], [x, 58.5, -6.3]], 0.07); tube([[s * 3.0, 59.3, 1.6], [s * 10.6, 59.3, 1.6], [s * 10.6, 43.0, 1.6]], 0.06); } }
  else if(r.id === "head"){ for(const s of [-1, 1]){ strip([[s * 5.5, y0, -4.8], [s * 5.5, y0, 4.6], [s * 2.4, y0, 4.6]], 0.03); tube([[s * 5.62, y1 - 0.3, -4.8], [s * 5.62, y1 - 0.3, 3.2]], 0.03); } }
  else if(kind === "power"){ for(let i = 0; i < 4; i++){ const x = 1.4 + i * 1.0; tube([[x, 44.62, z0 + 0.5], [x, y1, z0 + 0.5]], 0.04); } }
  else if(kind === "engine" || kind === "boiler" || kind === "shop" || kind === "aux"){ const y = y1 - (y1 - y0 > 4 ? 1.15 : 0.85); tube([[x0, y, z0 + 0.2], [x1, y, z0 + 0.2]], 0.04); }
  else if(kind === "hip"){ tube([[x0 + 0.3, 39.95, -4.98], [x1 - 0.3, 39.95, -4.98]], 0.04); }
  else if(kind === "limb"){ const along = (x1 - x0) >= (z1 - z0); if(along) tube([[x0, y1 - 0.25, z0 + 0.25], [x1, y1 - 0.25, z0 + 0.25]], 0.035); else tube([[x0 + 0.25, y1 - 0.25, z0], [x0 + 0.25, y1 - 0.25, z1]], 0.035); }
  else if(kind === "cmd" || kind === "radar" || kind === "nav" || kind === "comms"){ tube([[x0 + 0.3, y1 - 0.85, z0 + 0.2], [x1 - 0.3, y1 - 0.85, z0 + 0.2]], 0.03); }
  else if(kind === "med" || kind === "train" || kind === "repair"){ strip([[x0 + 0.2, y0, z0 + 0.3], [x1 - 0.2, y0, z0 + 0.3]], 0.03); }
  void Z; return G;
}

/* ------------------------------------------------------------------ build the per-room skin + conduit meshes */
export function build(T, IN, dk, lite){
  const art = { byRoom: {}, pulse: [], skins: [], mats: {}, stats: stats(), tris: 0, tex: null, flow: null, flowOff: 0 };
  let atlas = null, flow = null;
  if(typeof document !== "undefined"){
    try{ const S = lite ? 512 : 1024, cv = document.createElement("canvas"); cv.width = S; cv.height = S; const c = cv.getContext && cv.getContext("2d"); if(c){ drawAtlas(c, S); atlas = new T.CanvasTexture(cv); } }catch(e){ atlas = null; }
    try{ const cv = document.createElement("canvas"); cv.width = 64; cv.height = 8; const c = cv.getContext && cv.getContext("2d");
      if(c){ const gr = c.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, "#202020"); gr.addColorStop(0.55, "#606060"); gr.addColorStop(0.8, "#ffffff"); gr.addColorStop(0.88, "#ffffff"); gr.addColorStop(1, "#202020"); c.fillStyle = gr; c.fillRect(0, 0, 64, 8);
        flow = new T.CanvasTexture(cv); if(T.RepeatWrapping != null){ flow.wrapS = T.RepeatWrapping; } else flow.wrapS = 1000; } }catch(e){ flow = null; } }
  art.tex = atlas; art.flow = flow;
  const parentOf = id => { const a = L.armOfRoom(id); return a && IN.arms && IN.arms[a] ? IN.arms[a] : IN.body; };
  const reg = (id, m) => { m.userData.room = id; parentOf(id).add(m); (art.byRoom[id] = art.byRoom[id] || []).push(m); (dk.byRoom[id] = dk.byRoom[id] || []).push(m); };
  // one mesh per room (keeps the interior under its mesh cap): group 0 = the textured skin, group 1 = the glowing conduits
  for(const r of L.ROOMS){ if(!IN.roomMesh[r.id]) continue;
    const S = skin(r, lite), G = conduits(r, lite, null); if(!S.tris && !G.tris) continue;
    const nS = S.tris * 3, nG = G.tris * 3, P = new Float32Array((nS + nG) * 3), U = new Float32Array((nS + nG) * 2), C = new Float32Array((nS + nG) * 3);
    P.set(S.p, 0); U.set(S.u, 0); C.set(S.c, 0); P.set(G.p, nS * 3); U.set(G.u, nS * 2); C.fill(1, nS * 3);
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(P, 3)); geo.setAttribute("uv", new T.BufferAttribute(U, 2)); geo.setAttribute("color", new T.BufferAttribute(C, 3));
    const mats = []; if(nS){ geo.addGroup(0, nS, mats.length); const mat = new T.MeshBasicMaterial(atlas ? { map: atlas, vertexColors: true, color: 0xffffff } : { vertexColors: true, color: 0xffffff }); mats.push(mat); art.skins.push({ room: r.id, mat }); }
    if(nG){ geo.addGroup(nS, nG, mats.length); const gc = r.id === "chestLo" || r.id === "head" ? 0x46f0ff : zoneOf(r.id).glow; const mat = new T.MeshBasicMaterial(flow ? { map: flow, color: gc } : { color: gc });
      mat.userData = { base: rgb(gc), room: r.id, ph: (r.box[1] - 35) * 0.12 }; mats.push(mat); art.pulse.push(mat); }
    geo.computeBoundingSphere && geo.computeBoundingSphere(); const m = new T.Mesh(geo, mats.length > 1 ? mats : mats[0]); m.name = "cz_art_" + r.id; reg(r.id, m); art.tris += S.tris + G.tris; }
  art.stats = stats(); resetStats(); dk.art = art; return art;
}
/* the conduits flow with the reactor (faster when hot, a trickle when off); the art follows the room lighting */
export function animate(IN, t, dt, ctx = {}){
  const art = IN && IN.dk && IN.dk.art; if(!art) return; const on = !!ctx.on, heat = (ctx.heat || 0) / 100;
  if(art.flow && art.flow.offset){ art.flowOff = (art.flowOff - dt * (on ? 0.9 + heat * 1.6 : 0.08)) % 1; art.flow.offset.x = art.flowOff; }
  const boot = ctx.boot == null ? 1 : Math.max(0.15, Math.min(1, ctx.boot * 1.4));
  for(const m of art.pulse){ const rm = IN.roomMats && IN.roomMats[m.userData.room], rc = rm ? rm.color : null;
    const k = (on ? 0.75 + 0.25 * Math.sin(t * 3.1 + m.userData.ph) : 0.22) * boot, B = m.userData.base;
    const tr = rc ? Math.min(1, rc.r) : 1, tg = rc ? Math.min(1, rc.g) : 1, tb = rc ? Math.min(1, rc.b) : 1; m.color.setRGB(B[0] * k * tr, B[1] * k * tg, B[2] * k * tb); }
  for(const s of art.skins){ const rm = IN.roomMats && IN.roomMats[s.room]; if(!rm) continue; const o = art.byRoom[s.room]; if(o && o[0] && !o[0].visible) continue; s.mat.color.copy(rm.color); }
}

/* ------------------------------------------------------------------ declutter (full mode): the old back-wall posts that cross a doorway */
export function prune(IN){
  let removed = 0; const shade = [0.86, 0.86, 1, 0.62, 0.95, 0.78].map(k => rgb(mulc(0x4a505a, k)));
  for(const r of L.ROOMS){ const m = IN.roomMesh && IN.roomMesh[r.id]; if(!m || !m.geometry || !m.geometry.attributes) continue; const b = r.box, H = holesOf(r).nz.filter(h => h[4] === "door"); if(!H.length) continue;
    const n = Math.max(2, Math.floor((b[3] - b[0]) / 3)), posts = [];
    for(let i = 0; i < n; i++){ const x = b[0] + (i + 0.5) * (b[3] - b[0]) / n; if(H.some(h => h[0] < x + 0.12 && h[1] > x - 0.12)) posts.push([x - 0.12, b[1], b[2] + 0.05, x + 0.12, b[4], b[2] + 0.3]); }
    if(!posts.length) continue; const pa = m.geometry.attributes.position, ca = m.geometry.attributes.color; if(!pa || !ca) continue;
    const P = pa.array, Cc = ca.array, keepP = [], keepC = []; let cut = 0;
    for(let t = 0; t < P.length; t += 9){ let inPost = false;
      for(const q of posts){ let all = true; for(let v = 0; v < 3; v++){ const x = P[t + v * 3], y = P[t + v * 3 + 1], z = P[t + v * 3 + 2]; if(x < q[0] - 1e-3 || x > q[3] + 1e-3 || y < q[1] - 1e-3 || y > q[4] + 1e-3 || z < q[2] - 1e-3 || z > q[5] + 1e-3){ all = false; break; } }
        if(all){ const cr = Cc[t], cg = Cc[t + 1], cb = Cc[t + 2]; if(shade.some(s => Math.abs(s[0] - cr) < 0.004 && Math.abs(s[1] - cg) < 0.004 && Math.abs(s[2] - cb) < 0.004)){ inPost = true; break; } } }
      if(inPost){ cut++; continue; } for(let k = 0; k < 9; k++){ keepP.push(P[t + k]); keepC.push(Cc[t + k]); } }
    if(!cut) continue; const BA = pa.constructor; m.geometry.setAttribute("position", new BA(new Float32Array(keepP), 3)); m.geometry.setAttribute("color", new BA(new Float32Array(keepC), 3));
    if(m.geometry.attributes.normal) m.geometry.deleteAttribute && m.geometry.deleteAttribute("normal"); m.geometry.computeVertexNormals && m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere && m.geometry.computeBoundingSphere(); removed += cut; }
  return removed;
}
