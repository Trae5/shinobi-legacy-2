/* colossus_nav.js (up41, up49: service platforms instead of ladders): how a crew member walks through the Colossus on their own (AI crew, tests, "auto-walk").
   Pure logic on top of colossus_lay.js: a room-to-room route (doors, service platforms, lifts), then a small grid search
   inside each room so the walker goes round the reactor column, lift shafts and consoles. No THREE, no DOM. */
import * as L from "./colossus_lay.js?v=up61";

const CELL = 0.35;

/* the point just outside a lift door at a stop, on the room side */
export function liftCallPoint(e, stopIdx){
  const st = e.stops[stopIdx], f = e.face, r = L.ROOM[st.room].box, m = L.BODY.r + 0.08, o = 1.15;
  let p = f === "+x" ? [e.x + e.w / 2 + o, st.y, e.z] : f === "-x" ? [e.x - e.w / 2 - o, st.y, e.z] : f === "+z" ? [e.x, st.y, e.z + e.d / 2 + o] : [e.x, st.y, e.z - e.d / 2 - o];
  p[0] = Math.max(r[0] + m, Math.min(r[3] - m, p[0])); p[2] = Math.max(r[2] + m, Math.min(r[5] - m, p[2]));
  return p;
}
export function carCentre(e, y){ return [e.x, y, e.z]; }
/* where to stand to get on a service platform at its bottom (top = false) or top */
export function platPoint(Ld, top){ return L.platAccess(Ld, top); }
function doorSidePoint(d, room){
  const b = d.box, r = L.ROOM[room].box, cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2;
  const rx = (r[0] + r[3]) / 2, rz = (r[2] + r[5]) / 2;
  // step 1 m from the door centre toward the room it opens into
  const wide = d.wall === "z" ? false : d.wall === "x" ? true : (b[3] - b[0]) < (b[5] - b[2]);   // up51: deck doors say which wall they sit in   // the passage runs along x when it is narrow in x
  if(wide) return [cx + Math.sign(rx - cx) * ((b[3] - b[0]) / 2 + 0.8), b[1], cz];
  return [cx, b[1], cz + Math.sign(rz - cz) * ((b[5] - b[2]) / 2 + 0.8)];
}

/* ------------------------------------------------------------------ the plan: a list of steps */
export function plan(I, fromRoom, toRoom, toPoint, opts = {}){
  const blocked = e => {
    if(e.via.startsWith("door:")){ const d = L.DOOR[e.via.slice(5)]; if(d.kind === "hatch") return true; const s = I.doors[d.id]; return !!(s.lock || (s.jam && s.open < 0.5)); }
    if(e.via.startsWith("elev:")) return !!I.elevs[e.via.slice(5)].off && !opts.ignoreLifts;
    return false;
  };
  const r = L.route(fromRoom, toRoom, { blocked: e => (opts.noLifts && e.via.startsWith("elev:")) || ((opts.noPlats || opts.noLadders) && e.via.startsWith("plat:")) || blocked(e) });
  if(!r) return null;
  const steps = [];
  for(const h of r){
    const [kind, id] = h.via.split(":"); const ref = h.via.slice(kind.length + 1);
    if(kind === "door"){ const d = L.DOOR[ref]; steps.push({ t: "go", p: doorSidePoint(d, h.from) }, { t: "go", p: doorSidePoint(d, h.to) }); }
    else if(kind === "plat"){ const Ld = L.PLAT[ref], up = Ld.a === h.from; steps.push({ t: "go", p: platPoint(Ld, !up) }, { t: "plat", id: ref, up }); }
    else if(kind === "elev"){
      const e = L.ELEV[ref], fi = e.stops.findIndex(s => s.room === h.from), ti = e.stops.findIndex(s => s.room === h.to);
      // consecutive hops on the same lift merge into one ride
      const last = steps[steps.length - 1];
      if(last && last.t === "ride" && last.id === ref){ last.to = ti; steps.pop(); steps.push(last, { t: "go", p: liftCallPoint(e, ti) }); continue; }
      steps.push({ t: "go", p: liftCallPoint(e, fi) }, { t: "call", id: ref, stop: fi }, { t: "board", id: ref, stop: fi }, { t: "ride", id: ref, from: fi, to: ti }, { t: "go", p: liftCallPoint(e, ti) });
    }
    void id;
  }
  // merge "ride then go then ride" on the same lift was handled above; drop a go that was superseded
  const out = [];
  for(let i = 0; i < steps.length; i++){
    const s = steps[i], n = steps[i + 1];
    if(s.t === "go" && n && n.t === "ride" && out.length && out[out.length - 1].t === "ride") continue;
    out.push(s);
  }
  if(toPoint) out.push({ t: "go", p: toPoint, last: true });
  return out;
}

/* ------------------------------------------------------------------ grid search inside the current space */
function gridPath(I, W, target){
  const V = L.volumes(I), y = W.p[1];
  const x0 = Math.min(W.p[0], target[0]) - 9, x1 = Math.max(W.p[0], target[0]) + 9;
  const z0 = Math.min(W.p[2], target[2]) - 9, z1 = Math.max(W.p[2], target[2]) + 9;
  const nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL);
  if(nx * nz > 40000) return null;
  const key = (i, k) => i * nz + k, fy = new Float32Array(nx * nz).fill(NaN);
  const cx = i => x0 + (i + 0.5) * CELL, cz = k => z0 + (k + 0.5) * CELL;
  const si = Math.floor((W.p[0] - x0) / CELL), sk = Math.floor((W.p[2] - z0) / CELL);
  const ti = Math.floor((target[0] - x0) / CELL), tk = Math.floor((target[2] - z0) / CELL);
  const prev = new Int32Array(nx * nz).fill(-2), q = [key(si, sk)];
  prev[key(si, sk)] = -1; fy[key(si, sk)] = y;
  let found = -1, best = -1, bd = 1e9;
  while(q.length){
    const c = q.shift(), i = Math.floor(c / nz), k = c % nz, cy = fy[c];
    const dd = Math.hypot(cx(i) - target[0], cz(k) - target[2]) + Math.abs(cy - target[1]) * 2;
    if(dd < bd){ bd = dd; best = c; }
    if(((i === ti && k === tk) || (Math.hypot(cx(i) - target[0], cz(k) - target[2]) < CELL * 1.05 && L.probe(I, V, cy, target[0], target[2]))) && Math.abs(cy - target[1]) < 0.7){ found = c; break; }   // up51: a target whose own cell centre is off the floor still counts
    for(const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]){
      const a = i + di, b = k + dk; if(a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const n = key(a, b); if(prev[n] !== -2) continue;
      const fl = L.probe(I, V, cy, cx(a), cz(b)); if(!fl) continue;
      if(di && dk){ if(!L.probe(I, V, cy, cx(a), cz(k)) || !L.probe(I, V, cy, cx(i), cz(b))) continue; }
      prev[n] = c; fy[n] = fl.f; q.push(n);
    }
  }
  const end = found >= 0 ? found : best;
  const pts = []; for(let c = end; c >= 0 && prev[c] !== -1; c = prev[c]){ const i = Math.floor(c / nz), k = c % nz; pts.unshift([cx(i), fy[c], cz(k)]); }
  if(found >= 0) pts.push([target[0], target[1], target[2]]);
  // thin the path: keep corners only
  const thin = []; for(let j = 0; j < pts.length; j++){ if(j === 0 || j === pts.length - 1 || j % 3 === 0) thin.push(pts[j]); }
  return { pts: thin, ok: found >= 0 };
}

/* ------------------------------------------------------------------ executor: one walker following a plan */
export function startNav(W, I, toRoom, toPoint, opts = {}){
  const steps = plan(I, W.room, toRoom, toPoint, opts);
  W.nav = steps ? { steps, i: 0, sub: null, t: 0, stuck: 0, last: [...W.p], toRoom, toPoint, opts } : null;
  return !!steps;
}
export function navDone(W){ return !W.nav || W.nav.i >= W.nav.steps.length; }
/* returns "walk" | "wait" | "done" | "fail". teleportOnStuck: an AI that cannot make progress for 6 s is put at the goal */
export function navTick(W, I, dt, o = {}){
  const N = W.nav; if(!N) return "done";
  if(N.i >= N.steps.length){ W.nav = null; return "done"; }
  const s = N.steps[N.i]; N.t += dt;
  const moved = Math.hypot(W.p[0] - N.last[0], W.p[1] - N.last[1], W.p[2] - N.last[2]); N.last = [...W.p];
  if(moved < 0.01 && s.t === "go") N.stuck += dt;
  else if(s.t === "plat" && W.mode !== "ride") N.stuck += dt * 0.4;     // queueing for a busy service platform: give up much later
  else N.stuck = 0;
  N.age = (N.age || 0) + dt;   // up49: a crew trip that drags on (slow backup platforms, queues) is cut short too
  if(N.stuck > (o.stuckT || 6) || (o.teleportOnStuck && N.age > (o.maxTrip || 26))){
    if(o.teleportOnStuck){ const g = N.toPoint || L.roomPoint(N.toRoom); W.mode = "walk"; W.plat = null; W.p = [...g]; W.room = N.toRoom; W.nav = null; W.navTeleports = (W.navTeleports || 0) + 1; return "done"; }
    W.nav = null; return "fail";
  }
  const next = () => { N.i++; N.sub = null; N.t = 0; N.stuck = 0; };
  if(s.t === "go"){
    if(W.mode === "ride"){ L.walk(W, I, dt, {}); return "wait"; }
    const d = Math.hypot(s.p[0] - W.p[0], s.p[2] - W.p[2]);
    if(d < 0.3 && Math.abs(s.p[1] - W.p[1]) < 0.7){ next(); return "walk"; }
    if(!N.sub || N.sub.k >= N.sub.pts.length || N.t > 12){ const g = gridPath(I, W, s.p); N.sub = g ? { pts: g.pts, k: 0 } : { pts: [s.p], k: 0 }; N.t = 0; if(!N.sub.pts.length) N.sub.pts = [s.p]; }
    let wp = N.sub.pts[N.sub.k];
    while(wp && Math.hypot(wp[0] - W.p[0], wp[2] - W.p[2]) < 0.22 && N.sub.k < N.sub.pts.length - 1){ N.sub.k++; wp = N.sub.pts[N.sub.k]; }
    if(Math.hypot(wp[0] - W.p[0], wp[2] - W.p[2]) < 0.22){ N.sub.k++; return "walk"; }
    const yaw = Math.atan2(wp[0] - W.p[0], wp[2] - W.p[2]);
    const dist = Math.hypot(wp[0] - W.p[0], wp[2] - W.p[2]), sp = Math.min(1, dist / (L.BODY.speed * dt) );
    W.yaw = yaw; L.walk(W, I, dt, { my: sp, mx: 0, yaw });
    return "walk";
  }
  if(s.t === "plat"){
    // step on (calling the platform first if it is at the other floor), ride, step off at the far end
    if(W.mode !== "ride"){
      if(N.sub === "riding"){ next(); return "walk"; }
      const r = L.boardPlat(W, I, s.id); if(r !== "ride") return "wait";
      N.sub = "riding"; N.stuck = 0; return "wait";
    }
    L.walk(W, I, dt, {});
    if(W.mode === "walk"){ next(); return "walk"; }
    return "wait";
  }
  if(s.t === "call"){ if(L.callElev(I, s.id, s.stop)) next(); else return "wait"; return "wait"; }
  if(s.t === "board"){
    const e = L.ELEV[s.id], es = I.elevs[s.id], st = e.stops[s.stop];
    if(es.off) { W.nav = null; return "fail"; }
    if(Math.abs(es.y - st.y) > 0.01 || es.moving){ L.callElev(I, s.id, s.stop); return "wait"; }
    if(!L.doorPassable(I, "e:" + e.id + ":" + st.room)) return "wait";
    const c = carCentre(e, st.y), d = Math.hypot(c[0] - W.p[0], c[2] - W.p[2]);
    if(d < 0.35){ next(); return "walk"; }
    const yaw = Math.atan2(c[0] - W.p[0], c[2] - W.p[2]); W.yaw = yaw; L.walk(W, I, dt, { my: Math.min(1, d), yaw });
    return "walk";
  }
  if(s.t === "ride"){
    const e = L.ELEV[s.id], es = I.elevs[s.id];
    if(!L.carOf(W, I)){ N.i--; return "wait"; }          // fell out of the car: board again
    if(es.to !== s.to) L.callElev(I, s.id, s.to);
    L.walk(W, I, dt, {});
    if(Math.abs(es.y - e.stops[s.to].y) < 0.01 && !es.moving && L.doorPassable(I, "e:" + e.id + ":" + e.stops[s.to].room)){ next(); }
    return "wait";
  }
  next(); return "walk";
}
