/* colossus_lifts.js (up56): how the TETSUGAMI's lifts look. Visual only: no collider, stop, speed, door timing, crew route or
   multiplayer field is read or written here except the lift and platform positions colossus.js already sets each frame.
   - the lift cars: a caged car on a treadplate floor (hazard band at the door), chamfered corner pillars, mid and top rails, bar
     panels on the three closed sides, a ceiling frame with a light panel, a cross-braced hoist yoke with its cables, a control
     panel with one button per deck and a small screen showing the deck, and a status strip that turns amber while it moves
   - the shafts: guide rails on the two side walls (brackets, shaft lights and a counterweight on the full model), and at every
     stop a door frame, a hazard sill, a call panel, the floor indicator over the door and the deck number beside it
   - the service platforms: guide posts, a hazard frame round the opening, an enclosure between the floors, and a deck with a
     hazard edge on the open sides, railings on the closed ones and a short guide mast with a lamp
   One mesh per car, per shaft and per deck as before (the car and shaft carry extra draw groups for the status strip and the
   label atlas), shared materials, and a lite model with fewer parts. The moving bits (cables, counterweight, indicators, strip)
   are updated from the car's own onBeforeRender, only when the car is drawn and only when something changed: no per-frame
   allocation, and no change to colossus.js.
   z-fighting (up56 fix): the car floor and the platform decks used to have their top face exactly at the stop level, the same
   plane as the landing floor / catwalk under them, so they flickered. Their tops now sit CAR_FLOOR / DECK_FLOOR above it, the
   catwalk is cut round every shaft and column, and room floors get a real opening for each column. */
import * as L from "./colossus_lay.js?v=up59";
import * as ART from "./colossus_deckart.js?v=up59";

export const LIFT_VERSION = "up56";
export const CAR_FLOOR = 0.02, DECK_FLOOR = 0.02;
const K = { frame: 0x4b525c, frameD: 0x353a42, steel: 0x7a828d, tread: 0x5c636d, treadL: 0x77808b, haz: 0xe0b23a, black: 0x16181c,
  rail: 0x8f97a1, cable: 0x15171a, glow: 0x2ee8c8, panel: 0x1f2329, light: 0xeef6ff, cw: 0x41464e, shaft: 0x3a4048, shaftIn: 0x262a30,
  brass: 0xb08a3a, post: 0x8a6a2a, red: 0xc83a32 };
export const STRIP = { idle: 0x2ee8c8, move: 0xffa526, off: 0x3a1210 };
const MOVE_HOLD = 220;   // ms the strip stays amber after the car last moved

/* ------------------------------------------------------------------ the label atlas (deck numbers, arrows): one small canvas */
let ATL = null;
export const deckLabel = y => String(Math.round(y));
function atlas(){
  if(ATL !== null) return ATL;
  ATL = false;
  try{
    if(typeof document === "undefined") return ATL;
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 256; const c = cv.getContext && cv.getContext("2d"); if(!c || !c.fillText) return ATL;
    const labels = new Set(["--"]); for(const e of L.ELEVS) for(const s of e.stops) labels.add(deckLabel(s.y));
    const CW = 64, CH = 32, uv = {}; let i = 0;
    for(const t of labels){ const x = (i % 8) * CW, y = Math.floor(i / 8) * CH; i++;
      c.fillStyle = "#06100e"; c.fillRect(x, y, CW, CH); c.strokeStyle = "#2ee8c8"; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, CW - 2, CH - 2);
      c.fillStyle = "#ffcf5a"; c.font = "bold 22px system-ui,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, x + CW / 2, y + CH / 2 + 1);
      uv[t] = [x / 512, 1 - (y + CH) / 256, (x + CW) / 512, 1 - y / 256]; }
    ATL = { cv, uv };
  }catch(e){ ATL = false; }
  return ATL;
}

/* ------------------------------------------------------------------ a multi-part mesh: base (vertex colours), strip, labels */
class Lab { constructor(){ this.p = []; this.u = []; } }
// a label quad facing n ([nx, nz]), centre c, width w, height h; returns its first vertex (for indicators whose uv changes)
function lquad(lb, c, n, w, h, uv){
  const r = [n[1], 0, -n[0]], hw = w / 2, hh = h / 2, at = lb.p.length / 3;
  const P = (a, b) => [c[0] + r[0] * a, c[1] + b, c[2] + r[2] * a];
  const BL = P(-hw, -hh), BR = P(hw, -hh), TR = P(hw, hh), TL = P(-hw, hh), [u0, v0, u1, v1] = uv || [0, 0, 0, 0];
  for(const [v, t] of [[BL, [u0, v0]], [BR, [u1, v0]], [TR, [u1, v1]], [BL, [u0, v0]], [TR, [u1, v1]], [TL, [u0, v1]]]){ lb.p.push(v[0], v[1], v[2]); lb.u.push(t[0], t[1]); }
  return at;
}
export function setQuadUV(arr, at, uv){ const [u0, v0, u1, v1] = uv, s = [u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1]; for(let i = 0; i < 12; i++) arr[at * 2 + i] = s[i]; }
function multiMesh(T, base, strip, lab, mats){
  const nb = base.p.length / 3, ns = strip ? strip.p.length / 3 : 0, nl = lab ? lab.p.length / 3 : 0, n = nb + ns + nl;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  pos.set(base.p, 0); col.set(base.c, 0);
  if(ns){ pos.set(strip.p, nb * 3); col.fill(1, nb * 3, (nb + ns) * 3); }
  if(nl){ pos.set(lab.p, (nb + ns) * 3); col.fill(1, (nb + ns) * 3, n * 3); uv.set(lab.u, (nb + ns) * 2); }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("color", new T.BufferAttribute(col, 3)); g.setAttribute("uv", new T.BufferAttribute(uv, 2));
  const ms = [mats.base]; g.addGroup(0, nb, 0);
  if(ns){ g.addGroup(nb, ns, ms.length); ms.push(mats.strip); }
  if(nl){ g.addGroup(nb + ns, nl, ms.length); ms.push(mats.label); }
  g.computeBoundingSphere && g.computeBoundingSphere();
  const m = new T.Mesh(g, ms.length > 1 ? ms : ms[0]); m.userData.nBase = nb; m.userData.nStrip = ns; m.userData.nLab = nl; m.userData.uvAt = nb + ns; return m;
}

/* ------------------------------------------------------------------ frame coordinates of a lift: a = along the door normal, u = along the door wall */
function frameOf(e){
  const f = e.face, ax = f.endsWith("x"), sg = f[0] === "+" ? 1 : -1, hw = (ax ? e.w : e.d) / 2, hu = (ax ? e.d : e.w) / 2;
  const xz = (a, u) => ax ? [e.x + sg * a, e.z + sg * u] : [e.x - sg * u, e.z + sg * a];
  const B = (a0, a1, u0, u1, y0, y1) => { const p = xz(a0, u0), q = xz(a1, u1); return [Math.min(p[0], q[0]), y0, Math.min(p[1], q[1]), Math.max(p[0], q[0]), y1, Math.max(p[1], q[1])]; };
  // which box face points along +a, -a, +u, -u
  const fa = ax ? (sg > 0 ? "px" : "nx") : (sg > 0 ? "pz" : "nz"), fna = { px: "nx", nx: "px", pz: "nz", nz: "pz" }[fa];
  const fu = ax ? (sg > 0 ? "pz" : "nz") : (sg > 0 ? "nx" : "px"), fnu = { px: "nx", nx: "px", pz: "nz", nz: "pz" }[fu];
  const N = { a: ax ? [sg, 0] : [0, sg], u: ax ? [0, sg] : [-sg, 0] };
  const only = (...keep) => { const s = { px: true, nx: true, py: true, ny: true, pz: true, nz: true }; for(const k of keep) delete s[{ a: fa, na: fna, u: fu, nu: fnu, up: "py", down: "ny" }[k] || k]; return s; };
  return { hw, hu, xz, B, only, N, fa, fna, fu, fnu };
}
const shaftRange = e => [e.stops[0].y - 0.4, e.stops[e.stops.length - 1].y + 2.95];

/* ------------------------------------------------------------------ one lift: shaft (static) + car (moves) */
function buildLift(T, e, mats, lite, atl){
  const F = frameOf(e), { hw, hu, B, only, N } = F, [lo, hi] = shaftRange(e);
  const x0 = e.x - e.w / 2, x1 = e.x + e.w / 2, z0 = e.z - e.d / 2, z1 = e.z + e.d / 2;
  // ---- shaft
  const g = { p: [], c: [] }, lb = new Lab(), ind = [];
  const holes = e.stops.map(st => face2(e, st.y)), fh = f => holes.filter(h => h.f === f).map(h => h.r);
  wall(g, "x", x1, z0, z1, lo, hi, fh("px"), K.shaft, false); wall(g, "x", x0, z0, z1, lo, hi, fh("nx"), mul(K.shaft, 0.9), true);
  wall(g, "z", z1, x0, x1, lo, hi, fh("pz"), mul(K.shaft, 0.95), false); wall(g, "z", z0, x0, x1, lo, hi, fh("nz"), mul(K.shaft, 0.85), true);
  const ix0 = x0 + 0.05, ix1 = x1 - 0.05, iz0 = z0 + 0.05, iz1 = z1 - 0.05;
  wall(g, "x", ix1, iz0, iz1, lo, hi, fh("px"), K.shaftIn, true); wall(g, "x", ix0, iz0, iz1, lo, hi, fh("nx"), K.shaftIn, false);
  wall(g, "z", iz1, ix0, ix1, lo, hi, fh("pz"), mul(K.shaftIn, 0.94), true); wall(g, "z", iz0, ix0, ix1, lo, hi, fh("nz"), mul(K.shaftIn, 0.94), false);
  // guide rails on the two side walls (T profile on the full model), brackets every 3 m
  for(const s of [-1, 1]){ const uw = s * (hu - 0.05);
    ART.box(g, B(-0.05, 0.05, Math.min(uw, uw - s * 0.04), Math.max(uw, uw - s * 0.04), lo, hi), K.rail, only("a", "na", s > 0 ? "nu" : "u"));
    if(!lite){ ART.box(g, B(-0.1, 0.1, Math.min(uw - s * 0.04, uw - s * 0.055), Math.max(uw - s * 0.04, uw - s * 0.055), lo, hi), K.steel, only("a", "na", s > 0 ? "nu" : "u"));
      for(let y = lo + 1.5; y < hi - 0.5; y += 3) ART.box(g, B(-0.16, 0.16, Math.min(uw, uw - s * 0.035), Math.max(uw, uw - s * 0.035), y, y + 0.14), K.frameD); } }
  // shaft lights on the back wall, and the counterweight rails beside them (full model)
  if(!lite){ for(let y = lo + 2; y < hi - 1; y += 4) ART.box(g, B(-hw + 0.05, -hw + 0.07, -0.2, 0.2, y, y + 0.08), K.light, only("a"), true);
    for(const s of [-1, 1]) ART.box(g, B(-hw - 0.05, -hw, s * 0.45 - 0.03, s * 0.45 + 0.03, lo, hi), K.frameD, only("na", "u", "nu")); }
  // every stop: door frame, hazard sill, call panel, floor indicator, deck number
  for(const st of e.stops){ const y = st.y, a = hw;
    ART.box(g, B(a, a + 0.06, -1.16, -1.0, y, y + 2.62), K.frame, only("a", "u", "nu")); ART.box(g, B(a, a + 0.06, 1.0, 1.16, y, y + 2.62), K.frame, only("a", "u", "nu"));
    ART.box(g, B(a, a + 0.07, -1.16, 1.16, y + 2.5, y + 2.66), K.frameD, only("a", "down", "up"));
    const nS = lite ? 4 : 8; for(let i = 0; i < nS; i++){ const u0 = -1 + i * 2 / nS; ART.box(g, B(a + 0.02, a + 0.32, u0, u0 + 2 / nS, y, y + 0.012), i % 2 ? K.black : K.haz, only("up"), true); }
    ART.box(g, B(a, a + 0.04, 1.26, 1.46, y + 1.0, y + 1.45), K.panel, only("a")); ART.box(g, B(a + 0.04, a + 0.045, 1.31, 1.41, y + 1.17, y + 1.27), K.glow, only("a"), true);
    if(!lite) ART.box(g, B(a + 0.04, a + 0.045, 1.31, 1.41, y + 1.3, y + 1.36), K.haz, only("a"), true);
    if(atl){ const c = F.xz(a + 0.075, 0); ind.push(lquad(lb, [c[0], y + 2.82, c[1]], N.a, 0.46, 0.23, atl.uv[deckLabel(y)]));
      const c2 = F.xz(a + 0.02, -1.46); lquad(lb, [c2[0], y + 1.75, c2[1]], N.a, 0.4, 0.2, atl.uv[deckLabel(y)]); }
    else ART.box(g, B(a + 0.06, a + 0.07, -0.25, 0.25, y + 2.7, y + 2.94), K.glow, only("a"), true); }
  const shaft = multiMesh(T, g, null, atl ? lb : null, mats);
  // ---- car (world x, z; y local to the car floor)
  const c = { p: [], c: [] }, sp = { p: [], c: [] }, cl = new Lab(), ci = 0.1, ca0 = -hw + ci, ca1 = hw - ci, cu0 = -hu + 0.16, cu1 = hu - 0.16, H = 2.65, CF = CAR_FLOOR;
  ART.box(c, B(ca0, ca1, cu0, cu1, -0.1, CF), K.tread, only("up", "a", "na", "u", "nu"));
  if(!lite) for(let a = ca0 + 0.2; a < ca1 - 0.35; a += 0.3) ART.box(c, B(a, a + 0.05, cu0 + 0.15, cu1 - 0.15, CF, CF + 0.004), K.treadL, only("up"), true);
  { const nS = lite ? 4 : 8, w = (cu1 - cu0) / nS; for(let i = 0; i < nS; i++) ART.box(c, B(ca1 - 0.24, ca1 - 0.02, cu0 + i * w, cu0 + (i + 1) * w, CF, CF + 0.006), i % 2 ? K.black : K.haz, only("up"), true); }
  // chamfered corner pillars
  for(const [a, u] of [[ca0 + 0.08, cu0 + 0.08], [ca0 + 0.08, cu1 - 0.08], [ca1 - 0.08, cu0 + 0.08], [ca1 - 0.08, cu1 - 0.08]]){ const p = F.xz(a, u); ART.sweep(c, [[p[0], CF, p[1]], [p[0], H, p[1]]], 0.075, K.frame, lite ? 4 : 6); }
  // the three closed sides: kick plate, bars, mid + top rails, frieze
  const sides = [["na", ca0, cu0, cu1, "a"], ["nu", cu0, ca0, ca1, "u"], ["u", cu1, ca0, ca1, "u"]];
  for(const [side, at, s0, s1, axis] of sides){ const bxs = (t0, t1, y0, y1, col, keep) => { const b = axis === "a" ? B(at - t0, at + t1, s0 + 0.12, s1 - 0.12, y0, y1) : B(s0 + 0.12, s1 - 0.12, at - t0, at + t1, y0, y1); ART.box(c, b, col, keep); };
    const ends = axis === "a" ? ["u", "nu"] : ["a", "na"], faces = axis === "a" ? ["a", "na"] : ["u", "nu"];
    bxs(0.02, 0.02, CF, 0.38, K.frameD, only(...faces, "up"));
    bxs(0.03, 0.03, 1.0, 1.06, K.rail, only(...faces, "up", "down")); bxs(0.03, 0.03, 2.02, 2.08, K.rail, only(...faces, "up", "down"));
    bxs(0.02, 0.02, 2.08, H, K.frame, only(...faces));
    const step = lite ? 0.7 : 0.26; for(let s = s0 + 0.12 + step / 2; s < s1 - 0.12; s += step){ const b = axis === "a" ? B(at - 0.015, at + 0.015, s - 0.012, s + 0.012, 0.38, 2.02) : B(s - 0.012, s + 0.012, at - 0.015, at + 0.015, 0.38, 2.02); ART.box(c, b, K.steel, only(...faces, ...ends)); }
    void side; }
  // door header with the status strip inside and out
  ART.box(c, B(ca1 - 0.08, ca1, cu0, cu1, 2.45, H), K.frameD, only("a", "na", "down"));
  ART.box(sp, B(ca1 - 0.085, ca1 - 0.08, cu0 + 0.2, cu1 - 0.2, 2.5, 2.58), 0xffffff, only("na"), true); ART.box(sp, B(ca1, ca1 + 0.005, cu0 + 0.2, cu1 - 0.2, 2.5, 2.58), 0xffffff, only("a"), true);
  // ceiling, ceiling frame, light panel
  { const q = B(ca0, ca1, cu0, cu1, H, H); wall(c, "y", H, q[0], q[3], q[2], q[5], [], 0x6a737e, true); }
  if(!lite){ for(const [a0, a1, u0, u1] of [[ca0, ca1, cu0, cu0 + 0.1], [ca0, ca1, cu1 - 0.1, cu1], [ca0, ca0 + 0.1, cu0, cu1], [ca1 - 0.1, ca1, cu0, cu1]]) ART.box(c, B(a0, a1, u0, u1, H - 0.08, H), K.frameD, only("down", "a", "na", "u", "nu")); }
  ART.box(c, B(-0.5, 0.5, -0.32, 0.32, H - 0.05, H - 0.01), K.light, only("down"), true);
  // hoist yoke: crosshead over the roof, braced to the corners (full), and the cables (their tops follow the car)
  ART.box(c, B(-0.1, 0.1, cu0, cu1, H, H + 0.2), K.frame, only("up", "a", "na", "u", "nu"));
  if(!lite) for(const s of [-1, 1]) for(const t of [-1, 1]){ const p = F.xz(0, s * (cu1 - 0.1)), q = F.xz(t * (ca1 - 0.25), s * (cu1 - 0.25)); ART.sweep(c, [[p[0], H + 0.18, p[1]], [q[0], H + 0.01, q[1]]], 0.025, K.steel, 4); }
  const cab0 = c.p.length / 3; for(const u of lite ? [-0.22, 0.22] : [-0.25, 0, 0.25]) ART.box(c, B(-0.02, 0.02, u - 0.02, u + 0.02, H + 0.2, H + 0.9), K.cable, only("a", "na", "u", "nu"));
  const cab1 = c.p.length / 3;
  // control panel beside the door: one button per deck, a screen with the deck number
  ART.box(c, B(ca1 - 0.72, ca1 - 0.28, cu0 + 0.03, cu0 + 0.09, 0.95, 1.65), K.panel, only("u", "up", "a", "na"));
  let scr = -1;
  e.stops.forEach((st, i) => { const a = ca1 - 0.62 + (i % 2) * 0.2, y = 1.05 + Math.floor(i / 2) * 0.13; ART.box(c, B(a, a + 0.06, cu0 + 0.09, cu0 + 0.095, y, y + 0.06), K.glow, only("u"), true);
    if(atl){ const p = F.xz(a + 0.12, cu0 + 0.096); lquad(cl, [p[0], y + 0.03, p[1]], N.u, 0.11, 0.055, atl.uv[deckLabel(st.y)]); } });
  if(atl){ const p = F.xz(ca1 - 0.5, cu0 + 0.096); scr = lquad(cl, [p[0], 1.52, p[1]], N.u, 0.3, 0.15, atl.uv[deckLabel(e.stops[0].y)]); }
  else ART.box(c, B(ca1 - 0.65, ca1 - 0.35, cu0 + 0.09, cu0 + 0.095, 1.45, 1.6), K.glow, only("u"), true);
  // guide shoes on the rails (full)
  if(!lite) for(const s of [-1, 1]) for(const y of [0.05, H - 0.1]) ART.box(c, B(-0.08, 0.08, s > 0 ? hu - 0.14 : -hu + 0.11, s > 0 ? hu - 0.11 : -hu + 0.14, y, y + 0.14), K.frameD);
  // counterweight on the back of the shaft (full): runs the other way to the car, on its own rails
  let cw0 = -1, cw1 = -1;
  if(!lite){ cw0 = c.p.length / 3; ART.box(c, B(-hw - 0.06, -hw, -0.42, 0.42, 0, 1.3), K.cw, only("na", "up", "u", "nu")); for(let k = 0; k < 4; k++) ART.box(c, B(-hw - 0.065, -hw - 0.06, -0.4, 0.4, 0.15 + k * 0.3, 0.2 + k * 0.3), K.haz, only("na"), true); cw1 = c.p.length / 3; }
  const strip = new mats.T.MeshBasicMaterial({ color: STRIP.idle });
  const car = multiMesh(T, c, sp, atl ? cl : null, { base: mats.base, strip, label: mats.label });
  // what moves: record the base heights once
  const cpos = car.geometry.attributes.position.array, cabTop = [], cwV = [], cwY = [];
  for(let i = cab0; i < cab1; i++) if(cpos[i * 3 + 1] > H + 0.5) cabTop.push(i);
  if(cw0 >= 0) for(let i = cw0; i < cw1; i++){ cwV.push(i); cwY.push(cpos[i * 3 + 1]); }
  const st = { e, lo, hi, car, shaft, strip, cabTop, cwV, cwY: new Float32Array(cwY), scr, ind, lastY: NaN, lastStop: -2, movedAt: -1e9, lit: -1 };
  car.userData.lift = st; car.onBeforeRender = () => tickOne(st, car.position.y, nowMs());
  return { car, mesh: shaft, st };
}
const nowMs = () => (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();

/* the moving bits of one lift, for car height y (world). Cheap: returns at once when nothing changed. */
export function tickOne(st, y, now, off){
  if(y !== st.lastY){
    if(Number.isFinite(st.lastY)) st.movedAt = now;
    const a = st.car.geometry.attributes.position, p = a.array, top = st.hi - y;
    for(const i of st.cabTop) p[i * 3 + 1] = top;
    if(st.cwV.length){ const off2 = st.lo + st.hi - 1.3 - 2 * y; for(let k = 0; k < st.cwV.length; k++) p[st.cwV[k] * 3 + 1] = st.cwY[k] + off2; }
    a.needsUpdate = true; st.lastY = y;
    // the deck shown: the nearest stop
    let b = 0, bd = 1e9; st.e.stops.forEach((s, i) => { const d = Math.abs(s.y - y); if(d < bd){ bd = d; b = i; } });
    if(b !== st.lastStop){ st.lastStop = b; const atl = atlas(), uv = atl && atl.uv[deckLabel(st.e.stops[b].y)];
      if(uv){ if(st.scr >= 0){ const u = st.car.geometry.attributes.uv; setQuadUV(u.array, st.car.userData.uvAt + st.scr, uv); u.needsUpdate = true; }
        if(st.ind.length){ const u = st.shaft.geometry.attributes.uv; for(const at of st.ind) setQuadUV(u.array, st.shaft.userData.uvAt + at, uv); u.needsUpdate = true; } } }
  }
  const want = off ? 2 : (now - st.movedAt < MOVE_HOLD ? 1 : 0);
  if(want !== st.lit){ st.lit = want; st.strip.color.setHex(want === 2 ? STRIP.off : want === 1 ? STRIP.move : STRIP.idle); }
}
/* for tests and for anyone holding the interior state: update every lift from I.elevs */
export function tickLifts(IN, I, now = nowMs()){
  if(!IN || !IN.lifts || !I || !I.elevs) return;
  for(const id in IN.lifts){ const o = IN.lifts[id], s = I.elevs[id]; if(!o.st || !s) continue; o.car.position.y = s.y; tickOne(o.st, s.y, now, !!s.off); }
}

/* ------------------------------------------------------------------ all lifts */
export function buildLifts(T, lite, addTo){
  const atl = atlas();
  const mats = { T, base: new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff }), label: null };
  if(atl){ const tex = new T.CanvasTexture(atl.cv); mats.label = new T.MeshBasicMaterial({ map: tex, color: 0xffffff }); }
  const lifts = {};
  for(const e of L.ELEVS){ const o = buildLift(T, e, mats, lite, atl); addTo(e, o.car, o.mesh); lifts[e.id] = o; }
  return lifts;
}

/* ------------------------------------------------------------------ service platforms */
/* the opening each column leaves in a floor or ceiling (an [x0, x1, z0, z1] rect), or null where none is cut */
export function platHoleRect(P){ if(L.platNoHole(P)) return null; const h = P.hs + L.PLAT_HOLE; return [P.x - h, P.x + h, P.z - h, P.z + h]; }
// the wall a corridor platform backs onto: "+x" | "-x" | "+z" | "-z" (the nearest wall of its lower room)
function backWall(P){ const b = L.ROOM[P.a].box, d = { "-x": P.x - b[0], "+x": b[3] - P.x, "-z": P.z - b[2], "+z": b[5] - P.z }; return Object.keys(d).sort((a, c) => d[a] - d[c])[0]; }
export function buildPlatStatic(gg, P, lite){
  const x = P.x, z = P.z, hs = P.hs, y0 = P.y0, y1 = P.y1, A = L.ROOM[P.a].box;
  const posts = L.platPosts(P);
  for(const [px, pz] of posts) ART.box(gg, [px - L.PP, y0, pz - L.PP, px + L.PP, y1 + 2.4, pz + L.PP], K.post, { py: true, ny: true });
  if(!posts.length){ // corridor / knee columns: two guide rails up the wall behind
    const w = backWall(P), b = A, t = 0.04;
    for(const s of [-1, 1]){ let bb; if(w === "+z") bb = [x + s * (hs + 0.1) - 0.05, y0, b[5] - t, x + s * (hs + 0.1) + 0.05, y1 + 2.4, b[5]];
      else if(w === "-z") bb = [x + s * (hs + 0.1) - 0.05, y0, b[2], x + s * (hs + 0.1) + 0.05, y1 + 2.4, b[2] + t];
      else if(w === "+x") bb = [b[3] - t, y0, z + s * (hs + 0.1) - 0.05, b[3], y1 + 2.4, z + s * (hs + 0.1) + 0.05];
      else bb = [b[0], y0, z + s * (hs + 0.1) - 0.05, b[0] + t, y1 + 2.4, z + s * (hs + 0.1) + 0.05];
      ART.box(gg, bb, K.post, { py: true, ny: true }); } }
  // hazard frame round the opening (upper floor), and round the pit on the lower floor (full)
  const ring = (y, r0, r1, n) => { const L2 = 2 * r1, w = L2 / n;
    for(let i = 0; i < n; i++){ const col = i % 2 ? K.black : K.haz, u = -r1 + i * w;
      ART.box(gg, [x + u, y, z - r1, x + u + w, y + 0.012, z - r0], col, { px: true, nx: true, ny: true, pz: true, nz: true }, true);
      ART.box(gg, [x + u, y, z + r0, x + u + w, y + 0.012, z + r1], col, { px: true, nx: true, ny: true, pz: true, nz: true }, true);
      ART.box(gg, [x - r1, y, z + u, x - r0, y + 0.012, z + u + w], col, { px: true, nx: true, ny: true, pz: true, nz: true }, true);
      ART.box(gg, [x + r0, y, z + u, x + r1, y + 0.012, z + u + w], col, { px: true, nx: true, ny: true, pz: true, nz: true }, true); } };
  ring(y1, hs + 0.05, hs + 0.17, lite ? 2 : 4); if(!lite) ring(y0, hs + 0.03, hs + 0.13, 4);
  // the enclosure between the floors (from the lower room's ceiling up to the upper floor), seen from the deck
  const t0 = Math.min(A[4], y1) - 0.05, h = hs + 0.06;
  if(t0 < y1 - 0.1){ wall(gg, "x", x + h, z - h, z + h, t0, y1, [], 0x23272d, true); wall(gg, "x", x - h, z - h, z + h, t0, y1, [], 0x23272d, false);
    wall(gg, "z", z + h, x - h, x + h, t0, y1, [], 0x202429, true); wall(gg, "z", z - h, x - h, x + h, t0, y1, [], 0x202429, false); }
  // call buttons on a post at both floors
  const cp = posts[0] || [x + hs + 0.1, z + hs + 0.1];
  for(const y of [y0, y1]) ART.box(gg, [cp[0] - 0.07, y + 1.1, cp[1] - 0.07, cp[0] + 0.07, y + 1.28, cp[1] + 0.07], K.glow, { py: true, ny: true }, true);
}
export function buildPlatDeck(dg, P, lite){
  const hs = P.hs, DF = DECK_FLOOR, op = L.platOpen(P), corr = L.platInCorridor(P);
  ART.box(dg, [-hs, -0.12, -hs, hs, DF, hs], 0x5d646e, { ny: true });
  if(!lite) for(let a = -hs + 0.15; a < hs - 0.1; a += 0.25) ART.box(dg, [a, DF, -hs + 0.12, a + 0.04, DF + 0.004, hs - 0.12], K.treadL, { px: true, nx: true, ny: true, pz: true, nz: true }, true);
  const sides = [["+x", [hs - 0.1, hs, -hs, hs]], ["-x", [-hs, -hs + 0.1, -hs, hs]], ["+z", [-hs, hs, hs - 0.1, hs]], ["-z", [-hs, hs, -hs, -hs + 0.1]]];
  for(const [s, r] of sides){ const open = corr || op[s];
    if(open){ const n = lite ? 2 : 4, along = s.endsWith("x") ? "z" : "x"; for(let i = 0; i < n; i++){ const t0 = -hs + i * 2 * hs / n, t1 = t0 + 2 * hs / n;
        const b = along === "z" ? [r[0], DF, t0, r[1], DF + 0.006, t1] : [t0, DF, r[2], t1, DF + 0.006, r[3]]; ART.box(dg, b, i % 2 ? K.black : K.haz, { px: true, nx: true, ny: true, pz: true, nz: true }, true); } continue; }
    // railing: two posts, a top rail (and a mid rail on the full model), at PLAT_RAIL_IN from the edge (the walker's collider)
    const d = hs - L.PLAT_RAIL_IN, t = 0.025, ax = s.endsWith("x"), sg = s[0] === "+" ? 1 : -1;
    const rail = (y, yy) => ART.box(dg, ax ? [sg * d - t, y, -hs + 0.04, sg * d + t, yy, hs - 0.04] : [-hs + 0.04, y, sg * d - t, hs - 0.04, yy, sg * d + t], 0xc9a24a, ax ? { pz: true, nz: true } : { px: true, nx: true });
    rail(0.96, 1.02); if(!lite) rail(0.5, 0.54);
    for(const k of [-1, 1]){ const c = k * (hs - 0.07); ART.box(dg, ax ? [sg * d - t, DF, c - t, sg * d + t, 1.02, c + t] : [c - t, DF, sg * d - t, c + t, 1.02, sg * d + t], 0xc9a24a, { py: true, ny: true }); } }
  // the guide mast with its lamp, on a closed corner (corridor columns: the back corner)
  const cs = Object.keys(op).length < 4 ? ["+x", "-x", "+z", "-z"].find(s => !op[s]) : null;
  const mx = cs === "+x" ? hs - 0.1 : cs === "-x" ? -hs + 0.1 : hs - 0.1, mz = cs === "+z" ? hs - 0.1 : cs === "-z" ? -hs + 0.1 : -hs + 0.1;
  ART.sweep(dg, [[mx, DF, mz], [mx, 1.5, mz]], 0.035, K.frame, 4);
  ART.box(dg, [mx - 0.06, 1.5, mz - 0.06, mx + 0.06, 1.62, mz + 0.06], K.glow, {}, true);
}

/* ------------------------------------------------------------------ small helpers (same conventions as colossus_gfx.js Geo) */
function mul(c, k){ const r = Math.min(255, (c >> 16 & 255) * k), g = Math.min(255, (c >> 8 & 255) * k), b = Math.min(255, (c & 255) * k); return (r << 16) | (g << 8) | b; }
function quad(g, a, b, c, d, col){ const r = (col >> 16 & 255) / 255, gg = (col >> 8 & 255) / 255, bl = (col & 255) / 255; for(const v of [a, b, c, a, c, d]){ g.p.push(v[0], v[1], v[2]); g.c.push(r, gg, bl); } }
function cut(rects, holes){ let out = rects; for(const h of holes){ const nx = []; for(const r of out){ const [a0, a1, b0, b1] = r; if(h[0] >= a1 || h[1] <= a0 || h[2] >= b1 || h[3] <= b0){ nx.push(r); continue; }
  const c0 = Math.max(a0, h[0]), c1 = Math.min(a1, h[1]), d0 = Math.max(b0, h[2]), d1 = Math.min(b1, h[3]);
  if(b0 < d0) nx.push([a0, a1, b0, d0]); if(d1 < b1) nx.push([a0, a1, d1, b1]); if(a0 < c0) nx.push([a0, c0, d0, d1]); if(c1 < a1) nx.push([c1, a1, d0, d1]); } out = nx; } return out; }
export function wall(g, axis, at, u0, u1, v0, v1, holes, col, inward){
  for(const [a0, a1, b0, b1] of cut([[u0, u1, v0, v1]], holes || [])){ let A, B, C, D;
    if(axis === "x"){ A = [at, b0, a0]; B = [at, b1, a0]; C = [at, b1, a1]; D = [at, b0, a1]; }
    else if(axis === "z"){ A = [a0, b0, at]; B = [a1, b0, at]; C = [a1, b1, at]; D = [a0, b1, at]; }
    else { A = [a0, at, b1]; B = [a1, at, b1]; C = [a1, at, b0]; D = [a0, at, b0]; }
    if(inward) quad(g, D, C, B, A, col); else quad(g, A, B, C, D, col); }
}
export function face2(e, y){
  const f = e.face, r = f === "+x" || f === "-x" ? [e.z - 1, e.z + 1, y, y + 2.5] : [e.x - 1, e.x + 1, y, y + 2.5];
  return { f: f === "+x" ? "px" : f === "-x" ? "nx" : f === "+z" ? "pz" : "nz", r };
}
