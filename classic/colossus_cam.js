/* colossus_cam.js (up61): the walking camera aboard the TETSUGAMI.
   Up to up60 the walking view aboard was first-person with the eye in the middle of the body, so walking up to a wall, a
   lift door or a console (you stand 0.34 m from a wall and can stand on top of a console's footprint) filled the screen
   with one flat, unlit surface, and you never saw yourself. Now it is a third-person view behind and above your shoulders
   that is never on the far side of a wall:
   - the boom runs from your head back along the view direction (raised a little); it is walked through the layout's air
     volumes (the room you are in, an open door, the room beyond it, a lift car whose door is open, the service-lift column
     you ride), so it stops at walls, ceilings, lift shafts and room solids even where no mesh is drawn;
   - then it is cast against the visible interior meshes (consoles, lift frames, pipes, art panels, door leaves, the car
     cage) with five rays (a thin cone, so the near plane stays clear) and pulled in short of the first hit;
   - when that leaves less than FP_MIN, it tries a steeper boom over your head; if even that is too short it is first
     person (as before), so a lift car or a tight corner never puts the camera in a wall;
   - the mouse wheel (pinch on touch: the game's zoom input) sets the distance from first person (0) to MAX; remembered.
   Pure except for meshHit(), which reads the three.js meshes it is given (no Raycaster needed: the live game's T3 has none).
   Everything is in the interior group's local frame (the layout's coordinates). */
import * as L from "./colossus_lay.js?v=up61";

export const VERSION = "up61";
export const LS_KEY = "slColossusCam_v1";
export const CAM = { dist: 2.4, max: 4.0, head: 1.6, raise: 0.3, margin: 0.14, ray: 0.12, coneR: 0.13, fpMin: 0.8, step: 0.05, floor: 0.3 };

/* the camera distance the player chose (0 = first person) */
export function loadDist(){ try{ const v = typeof localStorage !== "undefined" && localStorage.getItem(LS_KEY); const n = v == null || v === false ? NaN : parseFloat(v); return Number.isFinite(n) ? Math.max(0, Math.min(CAM.max, n)) : CAM.dist; }catch(e){ return CAM.dist; } }
export function saveDist(d){ try{ typeof localStorage !== "undefined" && localStorage.setItem(LS_KEY, String(Math.round(d * 100) / 100)); }catch(e){} }
/* one wheel notch is 0.8 in the game's input; in first person a notch out goes straight to a usable distance */
export function zoomDist(d, zoom){ if(!zoom) return d; let n = d + zoom * 0.5; if(zoom > 0 && d < CAM.fpMin) n = Math.max(n, 1.6); if(n < CAM.fpMin) n = 0; return Math.max(0, Math.min(CAM.max, n)); }

/* ------------------------------------------------------------------ air volumes: where a camera may be */
const inB = (b, p, m, top) => p[0] > b[0] + m && p[0] < b[3] - m && p[2] > b[2] + m && p[2] < b[5] - m && p[1] < b[4] - top && p[1] > b[1] - 0.05;
function shaftAt(p, m){
  for(const e of L.ELEVS){ const lo = e.stops[0].y - 0.5, hi = e.stops[e.stops.length - 1].y + 2.9; if(p[1] < lo || p[1] > hi) continue;
    if(p[0] > e.x - e.w / 2 - m && p[0] < e.x + e.w / 2 + m && p[2] > e.z - e.d / 2 - m && p[2] < e.z + e.d / 2 + m) return e; }
  return null;
}
/* the volumes the boom may pass through, and which touch which */
export function airVolumes(I, W){
  const V = [], byRoom = {};
  for(const r of L.ROOMS){ const v = { k: "room", id: r.id, box: r.box, r }; V.push(v); byRoom[r.id] = v; }
  for(const d of L.DOORS){ if(d.kind === "hatch" || !L.doorPassable(I, d.id)) continue; V.push({ k: "door", id: d.id, box: d.box, d }); }
  for(const e of L.ELEVS){ const s = I.elevs[e.id]; V.push({ k: "car", id: e.id, box: L.carBox(e, s.y), e }); }
  if(W && W.mode === "ride" && L.PLAT[W.plat]){ const P = L.PLAT[W.plat], g = P.hs + 0.05; V.push({ k: "col", id: P.id, box: [P.x - g, P.y0, P.z - g, P.x + g, P.y1 + 2.4, P.z + g], P }); }
  return { V, byRoom };
}
function linked(a, b){
  if(a === b) return true;
  const pair = (x, y) => (a.k === x && b.k === y) || (a.k === y && b.k === x);
  if(pair("room", "room")) return (a.id === "chestLo" && b.id === "chestUp") || (a.id === "chestUp" && b.id === "chestLo");   // one tall hall
  if(pair("room", "door")){ const r = a.k === "room" ? a : b, d = a.k === "door" ? a : b; return d.d.a === r.id || d.d.b === r.id; }
  if(pair("car", "door")){ const c = a.k === "car" ? a : b, d = a.k === "door" ? a : b; return d.d.kind === "elev" && d.d.elev === c.id; }
  if(pair("col", "room")){ const c = a.k === "col" ? a : b, r = a.k === "room" ? a : b; return c.P.a === r.id || c.P.b === r.id; }
  if(pair("door", "door")) return false;
  return false;
}
/* is p inside volume v, with the camera's margin (walls, ceiling, solids, lift shafts outside a car or a lift door) */
export function inVol(v, p, m = CAM.margin){
  if(v.k === "room"){
    if(!inB(v.box, p, m, m)) return false;
    for(const s of v.r.solids) if(p[0] > s[0] - m && p[0] < s[3] + m && p[2] > s[2] - m && p[2] < s[5] + m && p[1] > s[1] - m && p[1] < s[4] + m) return false;
    if(shaftAt(p, m)) return false;
    return true;
  }
  if(v.k === "door") return inB(v.box, p, 0, m);
  if(v.k === "car") return inB(v.box, p, m, m);
  if(v.k === "col") return inB(v.box, p, 0.02, m);
  return false;
}
/* the volume the head is in (the walker's own room first) */
export function startVol(A, W, I, p){
  const car = L.carOf(W, I); if(car){ const v = A.V.find(o => o.k === "car" && o.id === car.id); if(v && inVol(v, p)) return v; }
  if(W.mode === "ride"){ const v = A.V.find(o => o.k === "col"); if(v && inVol(v, p)) return v; }
  const own = A.byRoom[W.room]; if(own && inVol(own, p)) return own;
  for(const v of A.V) if(inVol(v, p)) return v;
  // a head pressed into a corner can sit inside the margin: accept the walker's room with no margin
  for(const v of A.V) if(inVol(v, p, 0.01)) return v;
  return null;
}
/* how far along the boom (from p, unit direction u, up to len) the camera may go without leaving the connected air */
export function airReach(A, start, p, u, len, minY = -1e9){
  if(!start) return 0;
  let cur = start, last = 0;
  for(let t = CAM.step; t <= len + 1e-6; t += CAM.step){
    const q = [p[0] + u[0] * t, p[1] + u[1] * t, p[2] + u[2] * t];
    if(q[1] < minY) return last;
    if(!inVol(cur, q)){ let nx = null; for(const v of A.V){ if(v !== cur && linked(cur, v) && inVol(v, q)){ nx = v; break; } } if(!nx) return last; cur = nx; }
    last = t;
  }
  return Math.min(len, last);
}
/* is q reachable from the head by a straight line through connected air (the probe's "same room" test) */
export function airLine(A, start, p, q){
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], len = Math.hypot(d[0], d[1], d[2]); if(len < 1e-6) return true;
  return airReach(A, start, p, d.map(x => x / len), len) >= len - CAM.step;
}

/* ------------------------------------------------------------------ the meshes: segment casts against what is drawn */
const _grid = new WeakMap();
const CELL = 0.75;
function gridOf(geo){
  let G = _grid.get(geo); if(G) return G;
  const pos = geo.attributes && geo.attributes.position; if(!pos) return null;
  const idx = geo.index, n = idx ? idx.count / 3 : pos.count / 3, P = pos.array, I = idx ? idx.array : null, st = pos.itemSize || 3;
  const tri = new Float32Array(n * 9);
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for(let i = 0; i < n; i++) for(let k = 0; k < 3; k++){ const vi = I ? I[i * 3 + k] : i * 3 + k; for(let c = 0; c < 3; c++){ const v = pos.isInterleavedBufferAttribute ? pos.getComponent ? pos.getComponent(vi, c) : [pos.getX, pos.getY, pos.getZ][c].call(pos, vi) : P[vi * st + c]; tri[i * 9 + k * 3 + c] = v; if(v < mn[c]) mn[c] = v; if(v > mx[c]) mx[c] = v; } }
  const dim = [0, 1, 2].map(c => Math.max(1, Math.min(96, Math.ceil((mx[c] - mn[c]) / CELL) + 1)));
  const cells = new Map();
  const ci = (v, c) => Math.max(0, Math.min(dim[c] - 1, Math.floor((v - mn[c]) / CELL)));
  for(let i = 0; i < n; i++){
    const o = i * 9; const a = [0, 1, 2].map(c => Math.min(tri[o + c], tri[o + 3 + c], tri[o + 6 + c])), b = [0, 1, 2].map(c => Math.max(tri[o + c], tri[o + 3 + c], tri[o + 6 + c]));
    const i0 = a.map(ci), i1 = b.map(ci);
    for(let x = i0[0]; x <= i1[0]; x++) for(let y = i0[1]; y <= i1[1]; y++) for(let z = i0[2]; z <= i1[2]; z++){ const key = (x * dim[1] + y) * dim[2] + z; let l = cells.get(key); if(!l){ l = []; cells.set(key, l); } l.push(i); }
  }
  G = { tri, n, mn, mx, dim, cells, stamp: new Uint32Array(n), seq: 0, ci };
  _grid.set(geo, G); return G;
}
// 4x4 column-major helpers (three.js Matrix4.elements layout)
const mul = (a, b) => { const o = new Array(16); for(let i = 0; i < 4; i++) for(let j = 0; j < 4; j++){ let s = 0; for(let k = 0; k < 4; k++) s += a[k * 4 + i] * b[j * 4 + k]; o[j * 4 + i] = s; } return o; };
function inv(m){
  const a = m, o = new Array(16);
  const a00 = a[0], a01 = a[1], a02 = a[2], a10 = a[4], a11 = a[5], a12 = a[6], a20 = a[8], a21 = a[9], a22 = a[10], tx = a[12], ty = a[13], tz = a[14];
  const b01 = a22 * a11 - a12 * a21, b11 = -a22 * a10 + a12 * a20, b21 = a21 * a10 - a11 * a20; let det = a00 * b01 + a01 * b11 + a02 * b21; if(!det) return null; det = 1 / det;
  o[0] = b01 * det; o[1] = (-a22 * a01 + a02 * a21) * det; o[2] = (a12 * a01 - a02 * a11) * det; o[3] = 0;
  o[4] = b11 * det; o[5] = (a22 * a00 - a02 * a20) * det; o[6] = (-a12 * a00 + a02 * a10) * det; o[7] = 0;
  o[8] = b21 * det; o[9] = (-a21 * a00 + a01 * a20) * det; o[10] = (a11 * a00 - a01 * a10) * det; o[11] = 0;
  o[12] = -(o[0] * tx + o[4] * ty + o[8] * tz); o[13] = -(o[1] * tx + o[5] * ty + o[9] * tz); o[14] = -(o[2] * tx + o[6] * ty + o[10] * tz); o[15] = 1;
  return o;
}
const xf = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
/* the meshes drawn now under root (the interior group the walker is in), with their matrix to root's frame. skip(o) true
   leaves o and everything under it out (people). Glass, glow and labels never stop the camera. */
export function solidMeshes(root, skip){
  const out = [];
  const walk = (o, m) => {
    if(!o.visible || (skip && skip(o))) return;
    const lm = o === root ? null : (o.matrix && o.matrix.elements);
    const mm = lm ? (m ? mul(m, lm) : lm.slice()) : m;
    if(o.isMesh && o.geometry){ const mt = Array.isArray(o.material) ? o.material[0] : o.material; const glass = mt && (mt.transparent && (mt.opacity == null || mt.opacity < 0.6) || mt.visible === false); if(!glass){ const im = mm ? inv(mm) : null; if(!mm || im) out.push({ o, m: mm, im }); } }
    if(o.children) for(const c of o.children) walk(c, mm);
  };
  walk(root, null);
  return out;
}
/* nearest hit of the segment p -> q (root frame) on any of the meshes: the distance from p, or Infinity */
export function meshHit(list, p, q, out){
  const D = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], len = Math.hypot(D[0], D[1], D[2]); if(len < 1e-6) return Infinity;
  let best = Infinity;
  for(const it of list){
    const G = gridOf(it.o.geometry); if(!G || !G.n) continue;
    const a = it.im ? xf(it.im, p) : p, b = it.im ? xf(it.im, q) : q;
    // segment box vs the geometry's box
    let skip = false; for(let c = 0; c < 3; c++) if(Math.max(a[c], b[c]) < G.mn[c] - 1e-4 || Math.min(a[c], b[c]) > G.mx[c] + 1e-4){ skip = true; break; } if(skip) continue;
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ll = Math.hypot(d[0], d[1], d[2]), sc = len / ll;
    const i0 = [0, 1, 2].map(c => G.ci(Math.min(a[c], b[c]), c)), i1 = [0, 1, 2].map(c => G.ci(Math.max(a[c], b[c]), c));
    G.seq = (G.seq + 1) >>> 0 || 1;
    for(let x = i0[0]; x <= i1[0]; x++) for(let y = i0[1]; y <= i1[1]; y++) for(let z = i0[2]; z <= i1[2]; z++){
      const l = G.cells.get((x * G.dim[1] + y) * G.dim[2] + z); if(!l) continue;
      for(const i of l){ if(G.stamp[i] === G.seq) continue; G.stamp[i] = G.seq;
        const o = i * 9, T = G.tri;
        const e1 = [T[o + 3] - T[o], T[o + 4] - T[o + 1], T[o + 5] - T[o + 2]], e2 = [T[o + 6] - T[o], T[o + 7] - T[o + 1], T[o + 8] - T[o + 2]];
        const h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2];
        if(Math.abs(det) < 1e-12) continue; const f = 1 / det, s = [a[0] - T[o], a[1] - T[o + 1], a[2] - T[o + 2]];
        const u = f * (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]); if(u < 0 || u > 1) continue;
        const qq = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], v = f * (d[0] * qq[0] + d[1] * qq[1] + d[2] * qq[2]); if(v < 0 || u + v > 1) continue;
        const t = f * (e2[0] * qq[0] + e2[1] * qq[1] + e2[2] * qq[2]); if(t < 0 || t > 1) continue;
        const dist = t * ll * sc; if(dist < best){ best = dist; if(out){ const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0]; out.exit = nx * d[0] + ny * d[1] + nz * d[2] > 0; out.o = it.o; } } }
    }
  }
  return best;
}

/* ------------------------------------------------------------------ the boom */
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/* free length along unit u from p: the air walk, then the mesh cone (centre ray plus four rays fanned coneR at the far end) */
function reach(A, start, p, u, len, meshes, minY){
  let d = airReach(A, start, p, u, len, minY);
  if(meshes && d > 0.05){
    const q = [p[0] + u[0] * d, p[1] + u[1] * d, p[2] + u[2] * d];
    let h = meshHit(meshes, p, q);
    const s = norm(cross(u, Math.abs(u[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), w = norm(cross(s, u));
    for(const [k1, k2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){ const r = CAM.coneR; const e = [q[0] + (s[0] * k1 + w[0] * k2) * r, q[1] + (s[1] * k1 + w[1] * k2) * r, q[2] + (s[2] * k1 + w[2] * k2) * r];
      const hh = meshHit(meshes, p, e); if(hh < Infinity){ const el = Math.hypot(e[0] - p[0], e[1] - p[1], e[2] - p[2]); h = Math.min(h, hh * d / el); } }
    if(h < Infinity) d = Math.min(d, h - CAM.ray);
  }
  return Math.max(0, d);
}
/* the walking camera. W: the walker; I: interior state; yaw, pitch: the view; want: the chosen distance (0 = first person);
   meshes: solidMeshes() of the walker's interior group (or null for the layout only).
   Returns { eye, look, d, fp, head, boom } in the interior frame. eye looks along the view direction (so the crosshair, the
   "what you face" prompt and the camera agree). */
export function solve(W, I, yaw, pitch, want, meshes, A){
  const head = [W.p[0], W.p[1] + CAM.head, W.p[2]];
  const f = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  const fp = () => ({ eye: [W.p[0], W.p[1] + L.BODY.eye, W.p[2]], look: [W.p[0] + f[0] * 10, W.p[1] + L.BODY.eye + f[1] * 10, W.p[2] + f[2] * 10], d: 0, fp: true, head, f });
  if(!(want >= CAM.fpMin) || W.mode === "seat") return fp();
  A = A || airVolumes(I, W);
  const start = startVol(A, W, I, head); if(!start) return fp();
  const minY = W.p[1] + CAM.floor;
  // the normal boom (behind, raised), then steeper ones over the head when that is too short
  // (0) behind, raised; (1, 2) over the left / right shoulder; (3) steeper over the head; (4) almost straight up
  const side = a => [Math.sin(yaw + a), Math.cos(yaw + a)];
  const bk = (a, k, up) => { const s = side(a); return norm([-s[0] * Math.cos(pitch) * k, -f[1] * k + up, -s[1] * Math.cos(pitch) * k]); };
  const booms = [bk(0, 1, CAM.raise), bk(0.7, 1, CAM.raise + 0.1), bk(-0.7, 1, CAM.raise + 0.1), bk(0, 0.75, 0.9), bk(0, 0.3, 1.2)];
  // a boom wins by its free length; one whose view of the space just ahead of you is blocked (a post, a pipe) loses
  const ahead = [3, 2.6, 2.6, 1.7, 1.0];
  const free = meshes ? Math.max(0, Math.min(1.0, meshHit(meshes, head, [head[0] + f[0] * 1.2, head[1] + f[1] * 1.2, head[2] + f[2] * 1.2]) - 0.15)) : 1;
  const seen = (u, d, i) => { if(!meshes) return true; const e = [head[0] + u[0] * d, head[1] + u[1] * d, head[2] + u[2] * d], k = Math.min(free, ahead[i] * 0.5);
    return meshHit(meshes, e, [head[0] + f[0] * k, head[1] + f[1] * k - 0.1, head[2] + f[2] * k]) === Infinity; };
  let best = null;
  for(let i = 0; i < booms.length; i++){
    const u = booms[i], len = i < 3 ? want : Math.min(want, 2.2), d = reach(A, start, head, u, len, meshes, minY);
    if(d < CAM.fpMin) continue;
    const sc = Math.min(d, 1.8) - (seen(u, d, i) ? 0 : 10) - i * 0.05;
    if(!best || sc > best.sc) best = { d, u, i, sc };
    if(i === 0 && d >= Math.min(want, 1.8) - 0.02 && best.sc > 0) break;
  }
  if(!best || best.d < CAM.fpMin) return fp();
  const eye = [head[0] + best.u[0] * best.d, head[1] + best.u[1] * best.d, head[2] + best.u[2] * best.d];
  // look at a point ahead of your head (nearer for the steep booms), so you stay on screen whichever boom it took
  const a = ahead[best.i], look = [head[0] + f[0] * a, head[1] + f[1] * a - 0.15, head[2] + f[2] * a];
  return { eye, look, d: best.d, fp: false, head, f, boom: best.i };
}
/* frame to frame: the boom pulls in at once (never into a wall) and lets out at OUT_RATE m/s; first person when solve() says so.
   st: a little state object kept by the caller. Returns { eye, look, fp, d }. */
export const OUT_RATE = 3.5;
export function follow(st, c, dt){
  if(c.fp){ st.d = 0; return c; }
  const prev = st.d > 0 ? st.d : CAM.fpMin;
  st.d = Math.min(c.d, prev + OUT_RATE * Math.max(0, Math.min(0.1, dt)));
  if(st.d >= c.d - 1e-6) return c;
  const k = st.d / c.d, h = c.head;
  return { ...c, eye: [h[0] + (c.eye[0] - h[0]) * k, h[1] + (c.eye[1] - h[1]) * k, h[2] + (c.eye[2] - h[2]) * k], d: st.d };
}
