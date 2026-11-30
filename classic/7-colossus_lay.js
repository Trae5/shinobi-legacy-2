/* colossus_lay.js (up41, up49: service platform lifts replace the ladders; up51: the five decks of colossus_decks.js merged in): the TETSUGAMI Colossus interior, as data + a walker. Pure logic, no THREE, no DOM.
   Coordinates are the mech's rest pose, root-local, in metres: y up from the soles, +z forward. The model faces +z, so
   its LEFT side is +x and its right side is -x (seen from behind, as the chase camera sees it, left is on the left).
   Every room belongs to one body part ("part"), so the renderer parents it to that part and it moves with the limb.
   Rooms are boxes you can stand in. Doors are passage boxes that join two rooms (blocked while closed).
   Elevators and service platform lifts join rooms vertically (up49: no ladders left). Nothing is decorative: every room is reachable (see graph()). */

import * as D from "./colossus_decks.js?v=up61";

export const PARTS = {
  // pivot = the part's joint in the rest pose (root-local); parent = the part it hangs from
  root:   { pivot: [0, 0, 0], parent: null },
  pelvis: { pivot: [0, 36, 0], parent: "root" },
  torso:  { pivot: [0, 41, 0], parent: "pelvis" },
  head:   { pivot: [0, 61, 0], parent: "torso" },
  rsh:    { pivot: [-15, 57, 0], parent: "torso" },  rfore: { pivot: [-15, 43, 0], parent: "rsh" },
  lsh:    { pivot: [15, 57, 0], parent: "torso" },   lfore: { pivot: [15, 43, 0], parent: "lsh" },
  rthigh: { pivot: [-7, 35, 0], parent: "pelvis" },  rshin: { pivot: [-7, 20, 0], parent: "rthigh" }, rfoot: { pivot: [-7, 3, 0], parent: "rshin" },
  lthigh: { pivot: [7, 35, 0], parent: "pelvis" },   lshin: { pivot: [7, 20, 0], parent: "lthigh" },  lfoot: { pivot: [7, 3, 0], parent: "lshin" }
};
export const LEG = { thigh: 15, shin: 17, ankle: 3 };           // hip (35) -> knee (20) -> ankle (3) -> sole (0)
export const ARMSEG = { upper: 14, fore: 16 };                  // shoulder (57) -> elbow (43) -> fist centre (27)

/* sections = damage zones; every room sits in one */
export const SEC = ["head", "chest", "reactor", "rarm", "larm", "rleg", "lleg"];
export const SEC_NAME = { head: "Head · Command Deck", chest: "Chest · Central Systems", reactor: "Reactor Core", rarm: "Right Arm", larm: "Left Arm", rleg: "Right Leg", lleg: "Left Leg" };

const R = (id, sec, part, box, o = {}) => ({ id, sec, part, box, noFloor: !!o.noFloor, name: o.name || id, slabs: o.slabs || [], solids: o.solids || [], spawn: o.spawn || [(box[0] + box[3]) / 2, box[1], (box[2] + box[5]) / 2], win: o.win || [], sign: o.sign || "" });

/* ------------------------------------------------------------------ rooms */
export const ROOMS = [];
for(const s of [-1, 1]){
  const L = s < 0 ? "r" : "l", X = 7 * s, side = s < 0 ? "Right" : "Left";
  ROOMS.push(R(L + "foot", L + "leg", L + "foot", [X - 3.4, 0.6, -4.6, X + 3.4, 3.7, 7.4],
    { name: side + " Foot · Stabilizers", solids: [[X - 3.4, 0.6, 5.6, X - 1.6, 2.2, 7.4], [X + 1.6, 0.6, 5.6, X + 3.4, 2.2, 7.4]], spawn: [X, 0.6, -3.2], sign: "STABILIZERS" }));
  ROOMS.push(R(L + "knee", L + "leg", L + "shin", [X - 3.1, 16, -3.1, X + 3.1, 19.6, 3.1],
    { name: side + " Knee · Hydraulics", spawn: [X + 2.4 * s, 16, -2.3], sign: "HYDRAULICS" }));
}
ROOMS.push(R("hip", "chest", "pelvis", [-10.4, 35, -5.2, 10.4, 40.2, 5.2],
  { name: "Hip Deck · Mobility Systems", spawn: [0, 35, 4.3], sign: "MOBILITY",
    solids: [[-3.2, 35, 1.6, 3.2, 36.2, 3.2]] }));               // gyro stabilizer housing
ROOMS.push(R("chestLo", "reactor", "torso", [-11, 42, -6.6, 11, 59.5, 6.6],
  { name: "Main Reactor Chamber", spawn: [-5, 42, -4.5], sign: "REACTOR", win: [{ axis: "z", at: -6.6, u0: -3, u1: 3, v0: 49.2, v1: 51.6 }],
    solids: [[-3.1, 42, -1.2, 3.1, 59.5, 4.4]] }));             // the reactor column itself
// upper deck catwalks of the reactor hall (same air volume, floor 54): back, both sides, front
ROOMS.push(R("chestUp", "chest", "torso", [-11, 54, -6.6, 11, 59.5, 6.6],
  { name: "Reactor Catwalks", spawn: [-5, 54, -5], sign: "CENTRAL SYSTEMS", noFloor: true,
    slabs: [[-11, -6.6, 11, -3.2, 54], [-11, -6.6, -6.6, 6.6, 54], [6.6, -6.6, 11, 6.6, 54], [-11, 4.8, 11, 6.6, 54], [1.2, -3.2, 4.4, -1.4, 54]],
    solids: [[-3.1, 54, -1.2, 3.1, 59.5, 4.4]] }));
for(const s of [-1, 1]){
  const L = s < 0 ? "r" : "l", X = 15 * s, side = s < 0 ? "Right" : "Left";
  ROOMS.push(R(L + "shoulder", L + "arm", L + "sh", [X - 3.6, 54, -4, X + 3.6, 60.2, 4],
    { name: side + " Shoulder · Joint Room", spawn: [X - 2.4 * s, 54, 2.6], sign: side.toUpperCase() + " ARM" }));
  ROOMS.push(R(L + "fore", L + "arm", L + "fore", [X - 2.9, 33, -2.9, X + 2.9, 39.6, 2.9],
    { name: side + " Forearm · Weapon Station", spawn: [X - 1.8 * s, 33, 1.0], sign: "ARM WEAPONS",
      solids: [[X - 1, 33, 2.35, X + 1, 34.0, 2.9]],
      win: [{ axis: "z", at: 2.9, u0: X - 1.4, u1: X + 1.4, v0: 34.8, v1: 37.4 }] }));
}
ROOMS.push(R("head", "head", "head", [-5.8, 62, -5.3, 5.8, 69.6, 6.3],
  { name: "Main Cockpit", spawn: [-3, 62, -3.6], sign: "COMMAND",
    slabs: [[-2.2, -0.9, 2.2, 2.4, 62.8], [-2.2, 2.4, 2.2, 2.9, 62.4]],
    solids: [[-1.2, 62, 4.9, 1.2, 63.0, 5.9], [1.6, 62, -1.5, 1.9, 65.3, -1.2], [5.5, 62, -1.5, 5.8, 65.3, -1.2]],   // pilot console; up56: the neck access bay portal (two pillars)
    win: [{ axis: "z", at: 6.3, u0: -5.0, u1: 5.0, v0: 62.7, v1: 68.4 }, { axis: "x", at: -5.8, u0: -3.5, u1: 5.5, v0: 64.0, v1: 68.4 }, { axis: "x", at: 5.8, u0: -3.5, u1: 5.5, v0: 64.0, v1: 68.4 }] }));
ROOMS.push(...D.XROOMS);   // up51: the deck rooms
export const ROOM = Object.fromEntries(ROOMS.map(r => [r.id, r]));

/* ------------------------------------------------------------------ elevators: shaft box, car size, stops (room + floor y) */
export const ELEVS = [
  { id: "spine", name: "Spine Lift", sec: "chest", part: "torso", x: 0, z: -3.0, w: 3.2, d: 3.0, face: "+x", speed: 6,
    home: 1, stops: [{ room: "dk_cargo", y: 29, name: "Cargo Bay" }, { room: "hip", y: 35, name: "Hip Deck" }, { room: "chestLo", y: 42, name: "Reactor Hall" }, { room: "chestUp", y: 54, name: "Upper Deck" }, { room: "head", y: 62, name: "Main Cockpit" }] },
  { id: "rleg", name: "Right Leg Lift", sec: "rleg", part: "rthigh", x: -7, z: 0.4, w: 2.8, d: 2.8, face: "+z", speed: 7,
    stops: [{ room: "rfoot", y: 0.6, name: "Right Foot" }, { room: "rknee", y: 16, name: "Right Knee" }, { room: "hip", y: 35, name: "Hip Deck" }] },
  { id: "lleg", name: "Left Leg Lift", sec: "lleg", part: "lthigh", x: 7, z: 0.4, w: 2.8, d: 2.8, face: "+z", speed: 7,
    stops: [{ room: "lfoot", y: 0.6, name: "Left Foot" }, { room: "lknee", y: 16, name: "Left Knee" }, { room: "hip", y: 35, name: "Hip Deck" }] },
  { id: "rarm", name: "Right Arm Lift", sec: "rarm", part: "rsh", x: -15, z: -1.4, w: 2.4, d: 2.4, face: "+z", speed: 5,
    stops: [{ room: "rfore", y: 33, name: "Right Forearm" }, { room: "rshoulder", y: 54, name: "Right Shoulder" }] },
  { id: "larm", name: "Left Arm Lift", sec: "larm", part: "lsh", x: 15, z: -1.4, w: 2.4, d: 2.4, face: "+z", speed: 5,
    stops: [{ room: "lfore", y: 33, name: "Left Forearm" }, { room: "lshoulder", y: 54, name: "Left Shoulder" }] }
  , ...D.XELEVS
];
export const ELEV = Object.fromEntries(ELEVS.map(e => [e.id, e]));
/* the elevator door at a stop: a passage box on the car's open face, between car and the stop's room */
export function elevDoorBox(e){
  const hw = e.w / 2, hd = e.d / 2, f = e.face;
  if(f === "+x") return [e.x + hw - 0.9, e.z - 1.0, e.x + hw + 0.9, e.z + 1.0];
  if(f === "-x") return [e.x - hw - 0.9, e.z - 1.0, e.x - hw + 0.9, e.z + 1.0];
  if(f === "+z") return [e.x - 1.0, e.z + hd - 0.9, e.x + 1.0, e.z + hd + 0.9];
  return [e.x - 1.0, e.z - hd - 0.9, e.x + 1.0, e.z - hd + 0.9];
}
export function carBox(e, y){ return [e.x - e.w / 2, y, e.z - e.d / 2, e.x + e.w / 2, y + 2.7, e.z + e.d / 2]; }

/* ------------------------------------------------------------------ service platform lifts (up49: they replace the old ladders)
   An open platform in a short shaft between two floors. Step up to it and press E (mobile: USE): it carries you smoothly
   to the other floor and you step off. They run on their own hydraulics, so they keep working (slowly) when a section is
   wrecked or the reactor is down: the backup to every main lift, so nobody is ever stuck. hs = half size of the deck. */
export const PLATS = [
  { id: "spineLo", sec: "chest", part: "torso", x: 4.2, z: -4.3, y0: 35, y1: 42, a: "hip", b: "chestLo", yaw: Math.PI },
  { id: "spineMid", sec: "chest", part: "torso", x: -9.8, z: -5.8, y0: 42, y1: 54, a: "chestLo", b: "chestUp", yaw: Math.PI },
  { id: "spineMidR", sec: "chest", part: "torso", x: 9.8, z: -5.8, y0: 42, y1: 54, a: "chestLo", b: "chestUp", yaw: Math.PI },
  { id: "spineHi", sec: "head", part: "torso", x: 3.6, z: -4.2, y0: 54, y1: 62, a: "chestUp", b: "head", yaw: Math.PI },
  { id: "rshin", sec: "rleg", part: "rshin", x: -7, z: -1.9, y0: 0.6, y1: 16, a: "rfoot", b: "rknee", yaw: Math.PI },
  { id: "rthigh", sec: "rleg", part: "rthigh", x: -7.2, z: -1.9, y0: 16, y1: 35, a: "rknee", b: "hip", yaw: Math.PI },
  { id: "lshin", sec: "lleg", part: "lshin", x: 7, z: -1.9, y0: 0.6, y1: 16, a: "lfoot", b: "lknee", yaw: Math.PI },
  { id: "lthigh", sec: "lleg", part: "lthigh", x: 7.2, z: -1.9, y0: 16, y1: 35, a: "lknee", b: "hip", yaw: Math.PI },
  { id: "rarm", sec: "rarm", part: "rsh", x: -12.85, z: -2.15, y0: 33, y1: 54, a: "rfore", b: "rshoulder", yaw: Math.PI },
  { id: "larm", sec: "larm", part: "lsh", x: 12.85, z: -2.15, y0: 33, y1: 54, a: "lfore", b: "lshoulder", yaw: Math.PI }
];
const PLAT_NAME = { spineLo: "Hip service lift", spineMid: "Reactor west service lift", spineMidR: "Reactor east service lift", spineHi: "Command service lift",
  rshin: "Right shin service lift", rthigh: "Right thigh service lift", lshin: "Left shin service lift", lthigh: "Left thigh service lift", rarm: "Right arm service lift", larm: "Left arm service lift" };
PLATS.push(...D.XPLATS);
for(const P of PLATS){ P.hs = 0.75; P.speed = 4.2; P.slowSpeed = 1.2; P.name = PLAT_NAME[P.id] || P.name || "Service lift"; }
export const PLAT = Object.fromEntries(PLATS.map(l => [l.id, l]));
export const PLAT_ACC = 3.5;
/* up56: the service platform structure, shared by the renderer and the walker so what you see is what stops you.
   - platPosts(P): the four corner guide posts (centre x, z; half size PP), kept inside the rooms the column serves and clear of lift shafts.
   - platOpen(P): the sides you board from (where platAccess puts you, top and bottom) and the sides opposite (the deck is a walk-through); the other sides get railings.
   - the deck carries railings on the closed sides; nobody can step into the opening in the upper floor while the deck is away
     (it is a hole in the floor, marked by a hazard frame). */
export const PP = 0.06, PLAT_RAIL_IN = 0.04, PLAT_RAIL_OUT = 0.1, PLAT_HOLE = 0.04;
/* platforms that fill a corridor or a narrow strip (the deck corridor lifts pk*, the leg columns in the knee strip) are part of the
   walkway: their guide rails run up the wall behind them (inside the wall, so the wall's own collider stands for them) and the deck
   stays open all round. */
export const platInCorridor = P => /^pk|shin$|thigh$/.test(P.id);
/* no opening is cut (and nobody is kept off the spot) where the column's top is a walkway: the leg columns stand end to end in
   the knee strip, and the deck corridor lifts sit in the corridor in front of room doors (as before up56) */
export const platNoHole = P => platInCorridor(P);
const _posts = {};
export function platPosts(P){
  if(_posts[P.id]) return _posts[P.id];
  if(platInCorridor(P)) return (_posts[P.id] = []);
  const A = ROOM[P.a].box, B = ROOM[P.b].box, h = P.hs + 0.2, m = PP + 0.02;
  const bx0 = Math.max(A[0], B[0]) + m, bx1 = Math.min(A[3], B[3]) - m, bz0 = Math.max(A[2], B[2]) + m, bz1 = Math.min(A[5], B[5]) - m;
  const out = [];
  for(const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]){
    let x = Math.max(bx0, Math.min(bx1, P.x + sx * h)), z = Math.max(bz0, Math.min(bz1, P.z + sz * h));
    // keep clear of lift shafts: step toward the deck centre on the axis that frees it
    for(const e of ELEVS){ const lo = e.stops[0].y - 0.5, hi = e.stops[e.stops.length - 1].y + 2.95; if(P.y1 + 2.4 < lo || P.y0 > hi) continue;
      const ex0 = e.x - e.w / 2 - PP - 0.01, ex1 = e.x + e.w / 2 + PP + 0.01, ez0 = e.z - e.d / 2 - PP - 0.01, ez1 = e.z + e.d / 2 + PP + 0.01;
      if(x > ex0 && x < ex1 && z > ez0 && z < ez1){ const dx = sx > 0 ? x - ex0 : ex1 - x, dz = sz > 0 ? z - ez0 : ez1 - z; if(dx < dz) x -= sx * dx; else z -= sz * dz; } }
    out.push([x, z]);
  }
  return (_posts[P.id] = out);
}
const _open = {};
export function platOpen(P){
  if(_open[P.id]) return _open[P.id];
  const o = {};
  for(const top of [false, true]){ const a = platAccess(P, top), dx = a[0] - P.x, dz = a[2] - P.z;
    // the deck is a walk-through: open on the side you board from and the side opposite, railed on the other two
    if(Math.abs(dx) >= Math.abs(dz)){ o["+x"] = o["-x"] = true; } else { o["+z"] = o["-z"] = true; } }
  return (_open[P.id] = o);
}
/* the railing strips of a platform's closed sides at distance d from its centre: [x0, z0, x1, z1] each */
export function platRails(P, d){
  if(platInCorridor(P)) return [];
  const op = platOpen(P), hs = P.hs, t = 0.025, out = [];
  if(!op["+x"]) out.push([P.x + d - t, P.z - hs, P.x + d + t, P.z + hs]);
  if(!op["-x"]) out.push([P.x - d - t, P.z - hs, P.x - d + t, P.z + hs]);
  if(!op["+z"]) out.push([P.x - hs, P.z + d - t, P.x + hs, P.z + d + t]);
  if(!op["-z"]) out.push([P.x - hs, P.z - d - t, P.x + hs, P.z - d + t]);
  return out;
}

/* ------------------------------------------------------------------ doors: passage boxes [x0,y0,z0,x1,y1,z1] between rooms */
export const DOORS = [
  { id: "rhatch", kind: "hatch", sec: "rleg", part: "rfoot", a: "OUT", b: "rfoot", box: [-8.2, 0.6, -6.1, -5.8, 3.0, -4.2], name: "Right Heel Hatch" },
  { id: "lhatch", kind: "hatch", sec: "lleg", part: "lfoot", a: "OUT", b: "lfoot", box: [5.8, 0.6, -6.1, 8.2, 3.0, -4.2], name: "Left Heel Hatch" },
  { id: "rblast", kind: "blast", sec: "rarm", part: "torso", a: "chestUp", b: "rshoulder", box: [-12.4, 54, -1.1, -10.2, 57, 1.1], name: "Right Shoulder Blast Door" },
  { id: "lblast", kind: "blast", sec: "larm", part: "torso", a: "chestUp", b: "lshoulder", box: [10.2, 54, -1.1, 12.4, 57, 1.1], name: "Left Shoulder Blast Door" }
  , ...D.XDOORS
];
// one sliding door per elevator stop
for(const e of ELEVS) for(const st of e.stops){
  const b = elevDoorBox(e);
  DOORS.push({ id: "e:" + e.id + ":" + st.room, kind: "elev", elev: e.id, sec: ROOM[st.room].sec, part: ROOM[st.room].part, a: "car:" + e.id, b: st.room, stopY: st.y, box: [b[0], st.y, b[1], b[2], st.y + 2.5, b[3]], name: e.name + " door" });
}
export const DOOR = Object.fromEntries(DOORS.map(d => [d.id, d]));

/* ------------------------------------------------------------------ stations, panels, signs */
export const STATIONS = [
  { id: "pilot", name: "Main Pilot", room: "head", seat: [0, 62, 3.9], yaw: 0, sec: "head", short: "PILOT", col: "#2ee8c8" },
  { id: "commander", name: "Commander", room: "head", seat: [0, 62.8, 0.6], yaw: 0, sec: "head", short: "CMD", col: "#ffd36a" },
  { id: "weapons", name: "Weapons Operator", room: "head", seat: [-3.7, 62, 3.4], yaw: 0.35, sec: "head", short: "WPN", col: "#ff6a5a" },
  { id: "reactor", name: "Reactor Operator", room: "chestLo", seat: [-6.4, 42, 4.6], yaw: 0, sec: "reactor", short: "RCT", col: "#7fd4ff" },
  { id: "defense", name: "Defense Operator", room: "chestUp", seat: [8.6, 54, 5.6], yaw: 0, sec: "chest", short: "DEF", col: "#b38bff" },
  { id: "rarm", name: "Right Arm Operator", room: "rfore", seat: [-15, 33, 1.8], yaw: 0, sec: "rarm", short: "R-ARM", col: "#8fffb0" },
  { id: "larm", name: "Left Arm Operator", room: "lfore", seat: [15, 33, 1.8], yaw: 0, sec: "larm", short: "L-ARM", col: "#8fffb0" }
];
export const STATION = Object.fromEntries(STATIONS.map(s => [s.id, s]));
export const ST_IDS = STATIONS.map(s => s.id);

// maintenance / control panels (interact): repair a section, plus the special controls
export const PANELS = [
  { id: "mt_head", kind: "repair", sec: "head", room: "head", at: [4.9, 62, -3.8], name: "Command Center maintenance" },
  { id: "em_head", kind: "emergency", sec: "head", room: "head", at: [2.2, 62, 4.6], name: "Emergency controls" },
  { id: "ov_head", kind: "override", sec: "head", room: "head", at: [-2.2, 62, 4.6], name: "Manual override" },
  { id: "mt_chest", kind: "repair", sec: "chest", room: "chestUp", at: [-8.6, 54, -5.6], name: "Central systems maintenance" },
  { id: "mt_reactor", kind: "repair", sec: "reactor", room: "chestLo", at: [6.2, 42, -5.4], name: "Reactor maintenance access" },
  { id: "pw_reactor", kind: "power", sec: "reactor", room: "chestLo", at: [7.6, 42, 4.6], name: "Power distribution" },
  { id: "sd_reactor", kind: "shutdown", sec: "reactor", room: "chestLo", at: [0, 42, 6.0], name: "Emergency shutdown / restart" },
  { id: "mt_hip", kind: "repair", sec: "chest", room: "hip", at: [-4.6, 35, 4.2], name: "Leg control systems" },
  { id: "st_hip", kind: "stabilizer", sec: "chest", room: "hip", at: [4.6, 35, 4.2], name: "Stabilizer reset" },
  { id: "mt_rleg", kind: "repair", sec: "rleg", room: "rknee", at: [-9.2, 16, 1.5], name: "Right leg hydraulics" },
  { id: "mt_rfoot", kind: "repair", sec: "rleg", room: "rfoot", at: [-9.6, 0.6, 3.6], name: "Right foot stabilizers" },
  { id: "mt_lleg", kind: "repair", sec: "lleg", room: "lknee", at: [9.2, 16, 1.5], name: "Left leg hydraulics" },
  { id: "mt_lfoot", kind: "repair", sec: "lleg", room: "lfoot", at: [9.6, 0.6, 3.6], name: "Left foot stabilizers" },
  { id: "mt_rarm", kind: "repair", sec: "rarm", room: "rshoulder", at: [-17.6, 54, 2.6], name: "Right shoulder joint maintenance" },
  { id: "mt_larm", kind: "repair", sec: "larm", room: "lshoulder", at: [17.6, 54, 2.6], name: "Left shoulder joint maintenance" },
  { id: "ej_rarm", kind: "eject", sec: "rarm", room: "rfore", at: [-17.3, 33, 1.0], name: "Right arm emergency hatch" },
  { id: "ej_larm", kind: "eject", sec: "larm", room: "lfore", at: [17.3, 33, 1.0], name: "Left arm emergency hatch" }
  , ...D.XPANELS
];
export const PANEL = Object.fromEntries(PANELS.map(p => [p.id, p]));

/* ------------------------------------------------------------------ connection graph (doors, lifts, service platforms) */
export function graph(){
  const g = {}; const add = (a, b, via) => { (g[a] = g[a] || []).push({ to: b, via }); (g[b] = g[b] || []).push({ to: a, via }); };
  for(const r of ROOMS) g[r.id] = g[r.id] || [];
  for(const d of DOORS) if(d.kind !== "elev") add(d.a, d.b, "door:" + d.id);
  for(const l of PLATS) add(l.a, l.b, "plat:" + l.id);
  for(const e of ELEVS) for(let i = 1; i < e.stops.length; i++) add(e.stops[i - 1].room, e.stops[i].room, "elev:" + e.id);
  return g;
}
export function reachable(from, opts = {}){
  const g = graph(), seen = new Set([from]), q = [from];
  const blocked = opts.blocked || (() => false);
  while(q.length){ const a = q.shift(); for(const e of g[a] || []) if(!seen.has(e.to) && !blocked(e)){ seen.add(e.to); q.push(e.to); } }
  return seen;
}
export function route(from, to, opts = {}){
  if(from === to) return [];
  const g = graph(), prev = { [from]: null }, q = [from], blocked = opts.blocked || (() => false);
  while(q.length){ const a = q.shift(); if(a === to) break; for(const e of g[a] || []) if(!(e.to in prev) && !blocked(e)){ prev[e.to] = { from: a, via: e.via }; q.push(e.to); } }
  if(!(to in prev)) return null;
  const path = []; for(let n = to; prev[n]; n = prev[n].from) path.unshift({ from: prev[n].from, to: n, via: prev[n].via });
  return path;
}

/* ------------------------------------------------------------------ interior runtime state (doors, lifts) */
export function makeInterior(){
  const doors = {}; for(const d of DOORS) doors[d.id] = { open: 0, want: 0, lock: "", jam: 0, forced: 0 };
  const elevs = {}; for(const e of ELEVS) elevs[e.id] = { y: e.stops[e.home || 0].y, to: e.home || 0, at: e.home || 0, moving: false, off: false, wait: 0 };
  const plats = {}; for(const P of PLATS) plats[P.id] = { y: P.y0, to: 0, v: 0, moving: false, slow: 0, wait: 0, lock: 0 };
  return { doors, elevs, plats, t: 0 };
}
/* section health -> which doors jam and which lifts are offline (h = {sec: ratio 0..1}); arms detached -> blast doors locked */
export function applyDamage(I, h, armsDocked){
  for(const d of DOORS){
    const s = I.doors[d.id], r = h[d.sec] == null ? 1 : h[d.sec];
    s.jam = !s.forced && r <= 0.0001 && d.kind !== "hatch" ? 1 : 0;
    if(d.kind === "blast"){ const side = d.id[0] === "l" ? "L" : "R"; s.lock = armsDocked && armsDocked[side] === false ? "ARM DETACHED" : ""; }
  }
  for(const e of ELEVS){ const r = h[e.sec] == null ? 1 : h[e.sec], rc = h.reactor == null ? 1 : h.reactor; I.elevs[e.id].off = r < 0.3 || (rc <= 0.0001 && !I.aux) ? 1 : 0; }   // up51: the auxiliary generator keeps lifts up
  // service platforms never go offline: on their own hydraulics they only slow down
  if(I.plats) for(const P of PLATS){ const r = h[P.sec] == null ? 1 : h[P.sec], rc = h.reactor == null ? 1 : h.reactor; I.plats[P.id].slow = r < 0.3 || rc <= 0.0001 ? 1 : 0; }
}
export function doorPassable(I, id){ const s = I.doors[id]; return !!s && s.open > 0.85 && !s.lock; }
export function stepInterior(I, dt, near){
  I.t += dt;
  for(const d of DOORS){
    const s = I.doors[d.id];
    let want = 0;
    if(d.kind === "elev"){ const e = I.elevs[d.elev], ed = ELEV[d.elev]; want = !e.moving && Math.abs(e.y - d.stopY) < 0.05 && Math.abs(ed.stops[e.to].y - d.stopY) < 0.05 && (near && near(d)) ? 1 : 0; }
    else want = near && near(d) ? 1 : 0;
    if(s.lock) want = 0;
    if(s.jam && !s.forced) want = s.open > 0.5 ? 1 : 0;   // a jammed door stays where it is
    if(s.forced) want = 1;
    s.want = want;
    const sp = d.kind === "blast" ? 0.9 : 2.4;
    s.open += Math.sign(want - s.open) * Math.min(Math.abs(want - s.open), dt * sp);
  }
  for(const e of ELEVS){
    const s = I.elevs[e.id];
    if(s.wait > 0){ s.wait -= dt; continue; }
    const ty = e.stops[s.to].y;
    if(s.off){ s.moving = false; continue; }
    if(Math.abs(s.y - ty) > 0.001){
      // doors must be shut before the car moves
      const doorsShut = e.stops.every(st => I.doors["e:" + e.id + ":" + st.room].open < 0.05);
      if(!doorsShut){ s.moving = false; continue; }
      s.moving = true; const step = Math.min(Math.abs(ty - s.y), e.speed * dt); s.y += Math.sign(ty - s.y) * step;
      if(Math.abs(s.y - ty) < 0.001){ s.y = ty; s.at = s.to; s.moving = false; s.wait = 0.25; }
    } else { s.moving = false; s.at = s.to; }
  }
  stepPlats(I, dt);
}
/* the service platforms: smooth (accelerate, cruise, brake), hold 0.6 s at each end so riders step off */
export function stepPlats(I, dt){
  if(!I.plats) I.plats = makeInterior().plats;
  for(const P of PLATS){
    const s = I.plats[P.id]; if(!s) continue;
    if(s.wait > 0){ s.wait -= dt; s.v = 0; s.moving = false; continue; }
    const ty = s.to ? P.y1 : P.y0, d = ty - s.y, vmax = s.slow ? P.slowSpeed : P.speed;
    if(Math.abs(d) < 0.004 && Math.abs(s.v) < 0.3){ if(s.moving){ s.wait = 0.6; s.lock = 0; } s.y = ty; s.v = 0; s.moving = false; continue; }
    const want = Math.sign(d) * Math.min(vmax, Math.sqrt(2 * PLAT_ACC * Math.abs(d)));
    s.v += Math.sign(want - s.v) * Math.min(Math.abs(want - s.v), PLAT_ACC * 1.6 * dt);
    let step = s.v * dt; if(Math.abs(step) > Math.abs(d)) step = d;
    s.y += step; s.moving = true;
  }
}
/* call a platform to one end (0 = bottom, 1 = top). A platform carrying someone ignores calls until it arrives. */
export function callPlat(I, id, end){ const s = I.plats && I.plats[id]; if(!s || !PLAT[id]) return false; if(s.lock) return false; s.to = end ? 1 : 0; return true; }
export function platAt(I, id, end){ const P = PLAT[id], s = I.plats && I.plats[id]; return !!(P && s && !s.moving && Math.abs(s.y - (end ? P.y1 : P.y0)) < 0.02); }
export function callElev(I, id, stopIdx){ const e = ELEV[id], s = I.elevs[id]; if(!e || stopIdx < 0 || stopIdx >= e.stops.length) return false; if(s.off) return false; s.to = stopIdx; return true; }
export function elevStopAt(id, y){ const e = ELEV[id]; let b = -1, bd = 1e9; e.stops.forEach((s, i) => { const d = Math.abs(s.y - y); if(d < bd){ bd = d; b = i; } }); return bd < 0.05 ? b : -1; }

/* ------------------------------------------------------------------ the walker (one person inside: the player, a remote crew member, an AI) */
export const BODY = { r: 0.34, h: 1.75, eye: 1.6, speed: 4.2, step: 0.62, drop: 1.05, climb: 3.2 };
const inBox = (b, x, y, z, m = 0) => x > b[0] + m && x < b[3] - m && z > b[2] + m && z < b[5] - m && y >= b[1] - 0.25 && y < b[4] - 0.2;
const inXZ = (b, x, z, m = 0) => x > b[0] + m && x < b[3] - m && z > b[2] + m && z < b[5] - m;

/* the walkable volumes at the current interior state, as {box, floor, room} entries */
export function volumes(I){
  const v = [];
  for(const r of ROOMS) v.push({ box: r.box, room: r.id, r });
  for(const d of DOORS) if(d.kind !== "hatch" && doorPassable(I, d.id)) v.push({ box: d.box, room: "door:" + d.id, door: d });
  for(const e of ELEVS){ const s = I.elevs[e.id]; v.push({ box: carBox(e, s.y), room: "car:" + e.id, car: e }); }
  return v;
}
function floorAt(I, V, x, y, z){
  // highest floor at or below the feet (+step) among volumes containing (x,z)
  let f = -1e9, room = null;
  for(const o of V){
    const b = o.box; if(!inXZ(b, x, z, BODY.r * 0.5)) continue;
    if(y < b[1] - BODY.step - 0.01 || y > b[4] - 0.3) continue;
    if(o.r){
      // a room whose floor is covered by slabs only (the upper catwalks) has no floor of its own
      const own = o.r.noFloor ? -1e9 : b[1];
      if(own > f && own <= y + BODY.step){ f = own; room = o.room; }
      for(const s of o.r.slabs) if(x > s[0] && x < s[2] && z > s[1] && z < s[3] && s[4] <= y + BODY.step && s[4] > f){ f = s[4]; room = o.room; }
    } else if(b[1] <= y + BODY.step && b[1] > f){ f = b[1]; room = o.room; }
  }
  return { f, room };
}
function blockedBySolid(x, y, z, I){
  for(const r of ROOMS) for(const s of r.solids)
    if(y + BODY.h > s[1] && y < s[4] - 0.05 && x > s[0] - BODY.r && x < s[3] + BODY.r && z > s[2] - BODY.r && z < s[5] + BODY.r) return true;
  // up56: service platform guide posts (always) and the deck's own railings where the deck is
  const r = BODY.r;
  for(const P of PLATS){
    if(y + BODY.h < P.y0 || y > P.y1 + 2.4) continue;
    if(Math.abs(x - P.x) > P.hs + 1.0 || Math.abs(z - P.z) > P.hs + 1.0) continue;
    for(const [px, pz] of platPosts(P)) if(x > px - PP - r && x < px + PP + r && z > pz - PP - r && z < pz + PP + r) return true;
    const hit = s => x > s[0] - r && x < s[2] + r && z > s[1] - r && z < s[3] + r;
    if(I && I.plats && I.plats[P.id]){ const dy = I.plats[P.id].y; if(y + BODY.h > dy && y < dy + 1.05) for(const s of platRails(P, P.hs - PLAT_RAIL_IN)) if(hit(s)) return true; }
  }
  // lift shafts are solid from outside; you get in and out only through an open lift door
  for(const e of ELEVS){
    const lo = e.stops[0].y - 0.5, hi = e.stops[e.stops.length - 1].y + 2.9;
    if(y + BODY.h < lo || y > hi) continue;
    if(!(x > e.x - e.w / 2 - BODY.r && x < e.x + e.w / 2 + BODY.r && z > e.z - e.d / 2 - BODY.r && z < e.z + e.d / 2 + BODY.r)) continue;
    if(I){ const s = I.elevs[e.id], cb = carBox(e, s.y); if(inXZ(cb, x, z, BODY.r * 0.98) && Math.abs(y - s.y) < 0.7) continue;
      let viaDoor = false; for(const st of e.stops){ const d = DOOR["e:" + e.id + ":" + st.room]; if(doorPassable(I, d.id) && inXZ([d.box[0], 0, d.box[2], d.box[3], 0, d.box[5]], x, z) && Math.abs(y - st.y) < 0.7){ viaDoor = true; break; } }
      if(viaDoor) continue; }
    return true;
  }
  return false;
}
export function inside(V, x, y, z){
  for(const o of V){ if(inBox(o.box, x, y, z, BODY.r) && o.box[4] - Math.max(o.box[1], y) >= BODY.h * 0.6) return true; }
  return false;
}
/* can a walker standing at height y stand at (x,z)? -> {f: floor y, room} or null. Same rules as walk(). */
/* up56: the opening a service platform leaves in its upper floor while the deck is away: you can't step into it.
   from = where the walker stands now: someone already over it (the deck just left under them) may walk out. */
export function platHole(I, x, y, z){
  if(!I || !I.plats) return null;
  for(const P of PLATS){ if(platNoHole(P) || Math.abs(y - P.y1) > 0.3) continue; const s = I.plats[P.id]; if(!s || Math.abs(s.y - P.y1) < 0.03) continue;
    const g = P.hs + PLAT_HOLE + 0.1; if(!(Math.abs(x - P.x) < g && Math.abs(z - P.z) < g)) continue;
    // another column's deck standing here at this floor fills the opening (the shin column's top is the thigh column's bottom)
    let filled = false; for(const Q of PLATS){ if(Q === P) continue; const q = I.plats[Q.id]; if(q && Math.abs(q.y - y) < 0.3 && Math.abs(x - Q.x) < Q.hs + 0.15 && Math.abs(z - Q.z) < Q.hs + 0.15){ filled = true; break; } }
    if(!filled) return P; }
  return null;
}
export function probe(I, V, y, x, z, from){
  if(!inside(V, x, y + 0.05, z)) return null;
  if(blockedBySolid(x, y, z, I)) return null;
  { const hP = platHole(I, x, y, z); if(hP && !(from && platHole(I, from[0], y, from[1]) === hP)) return null; }
  const fl = floorAt(I, V, x, y, z); if(fl.f < -1e8) return null;
  if(fl.f < y - BODY.drop) return null;            // railings: never walk off an edge
  if(fl.f > y + BODY.step) return null;
  return fl;
}
/* which detachable arm a room / platform / lift belongs to ("L", "R" or null) */
export function armOf(part){ return part === "lsh" || part === "lfore" ? "L" : part === "rsh" || part === "rfore" ? "R" : null; }
export function armOfRoom(id){ const r = ROOM[id]; return r ? armOf(r.part) : null; }
export function makeWalker(room, o = {}){
  const r = ROOM[room] || ROOM.head;
  return { p: [...r.spawn], yaw: o.yaw || 0, pitch: 0, mode: "walk", room: r.id, plat: null, seat: null, car: null, vy: 0, t: 0, moved: 0 };
}
/* move one step. inp = {mx, my (stick, my = forward), yaw (view yaw)} */
export function walk(W, I, dt, inp){
  W.t += dt;
  if(W.mode === "seat") return W;
  const V = volumes(I);
  if(W.mode === "ride"){
    // on a service platform: you ride it (no walking off the edge, no falling), and step off when it stops at the far end
    const P = PLAT[W.plat], s = P && I.plats && I.plats[W.plat];
    if(!P || !s){ W.mode = "walk"; W.plat = null; return W; }
    W.p[0] = P.x; W.p[1] = s.y; W.p[2] = P.z;
    const end = W.rideTo ? P.y1 : P.y0;
    if(!s.moving && Math.abs(s.y - end) < 0.02) exitPlat(W, P, !!W.rideTo);
    return W;
  }
  // in an elevator car: ride it
  const car = carOf(W, I); if(car){ const s = I.elevs[car.id]; W.p[1] = s.y; W.car = car.id; } else W.car = null;
  const sp = BODY.speed * (inp.run ? 1.45 : 1), yaw = inp.yaw == null ? W.yaw : inp.yaw;
  const mx = inp.mx || 0, my = inp.my || 0, n = Math.min(1, Math.hypot(mx, my));
  if(n > 0.05){
    // +z forward at yaw 0; yaw turns toward +x. Right (D / stick right, mx > 0) is forward x up = (-cos, +sin):
    // at yaw 0 that is -x, which is screen-right for a camera looking down +z (up50: was +x, so strafing was mirrored)
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -Math.cos(yaw), rz = Math.sin(yaw);
    let dx = (fx * my + rx * mx) / Math.max(1, Math.hypot(mx, my)) * sp * dt, dz = (fz * my + rz * mx) / Math.max(1, Math.hypot(mx, my)) * sp * dt;
    const try1 = (x, z) => {
      const fl = probe(I, V, W.p[1], x, z, [W.p[0], W.p[2]]); if(!fl) return false;
      W.p[0] = x; W.p[2] = z; W.p[1] = fl.f; W.room = fl.room; return true;
    };
    const x0 = W.p[0], z0 = W.p[2];
    if(!try1(x0 + dx, z0 + dz)){ if(!try1(x0 + dx, z0)) try1(x0, z0 + dz); }
    W.moved += Math.hypot(W.p[0] - x0, W.p[2] - z0);
  }
  // settle on the floor (lift cars carry you)
  const car2 = carOf(W, I); if(car2){ W.p[1] = I.elevs[car2.id].y; W.car = car2.id; return W; }
  const fl = floorAt(I, V, W.p[0], W.p[1] + 0.05, W.p[2]);
  if(fl.f > -1e8){ W.p[1] = fl.f; if(fl.room && !String(fl.room).startsWith("door:")) W.room = fl.room.startsWith("car:") ? W.room : fl.room; }
  return W;
}
export function carOf(W, I){
  for(const e of ELEVS){ const s = I.elevs[e.id], b = carBox(e, s.y); if(inXZ(b, W.p[0], W.p[2]) && Math.abs(W.p[1] - s.y) < 0.7) return e; }
  return null;
}
/* a free spot next to a platform end (top = the upper room): out of the lift shafts and consoles, on a floor */
const _acc = {};
export function platAccess(L, top){
  const k = L.id + (top ? "^" : "v"); if(_acc[k]) return _acc[k];
  const room = ROOM[top ? L.b : L.a], y = top ? L.y1 : L.y0;
  const cx = (room.box[0] + room.box[3]) / 2, cz = (room.box[2] + room.box[5]) / 2, a0 = Math.atan2(cx - L.x, cz - L.z);
  const free = (x, z) => {
    if(!inXZ(room.box, x, z, BODY.r + 0.05)) return false;
    for(const s of room.solids) if(x > s[0] - BODY.r && x < s[3] + BODY.r && z > s[2] - BODY.r && z < s[5] + BODY.r && y + BODY.h > s[1] && y < s[4]) return false;
    for(const e of ELEVS){ const lo = e.stops[0].y - 0.5, hi = e.stops[e.stops.length - 1].y + 2.9; if(y + BODY.h > lo && y < hi && x > e.x - e.w / 2 - BODY.r - 0.05 && x < e.x + e.w / 2 + BODY.r + 0.05 && z > e.z - e.d / 2 - BODY.r - 0.05 && z < e.z + e.d / 2 + BODY.r + 0.05) return false; }
    if(room.noFloor && !room.slabs.some(sl => x > sl[0] && x < sl[2] && z > sl[1] && z < sl[3] && Math.abs(sl[4] - y) < 0.05)) return false;
    // not on the platform deck itself
    if(Math.abs(x - L.x) < L.hs + BODY.r && Math.abs(z - L.z) < L.hs + BODY.r) return false;
    // up56: not against a guide post of any platform
    for(const Q of PLATS){ if(y + BODY.h < Q.y0 || y > Q.y1 + 2.4) continue; for(const [px, pz] of platPosts(Q)) if(Math.abs(x - px) < PP + BODY.r + 0.05 && Math.abs(z - pz) < PP + BODY.r + 0.05) return false; }
    return true;
  };
  for(const rad of [1.25, 1.5, 1.1, 1.9]) for(let i = 0; i < 16; i++){
    const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8, x = L.x + Math.sin(a) * rad, z = L.z + Math.cos(a) * rad;
    if(free(x, z)) return (_acc[k] = [x, y, z]);
  }
  return (_acc[k] = [...room.spawn]);
}
function exitPlat(W, L, top){
  W.mode = "walk"; W.plat = null; W.rideTo = null;
  const room = ROOM[top ? L.b : L.a];
  W.p = [...platAccess(L, top)]; W.room = room.id;
}
/* step onto a service platform. Returns "ride" (aboard, it now carries you to the other floor), "called" (it is on its
   way to your floor: press again / wait) or "" (no such platform). */
export function boardPlat(W, I, id){
  const P = PLAT[id]; if(!P) return "";
  if(!I.plats) I.plats = makeInterior().plats;
  const s = I.plats[id], atTop = Math.abs(W.p[1] - P.y1) < Math.abs(W.p[1] - P.y0), here = atTop ? 1 : 0;
  // a platform already loading the other way at this floor takes more riders until it leaves
  const boarding = s.lock && s.to === 1 - here && !s.moving;
  if(!platAt(I, id, here) || (s.lock && !boarding)){ callPlat(I, id, here); return "called"; }
  W.mode = "ride"; W.plat = id; W.seat = null; W.rideTo = 1 - here; W.p = [P.x, s.y, P.z];
  s.to = 1 - here; s.lock = 1; s.wait = Math.min(s.wait, 0.25);
  return "ride";
}
export function sit(W, stId){ const s = STATION[stId]; if(!s) return false; W.mode = "seat"; W.seat = stId; W.p = [...s.seat]; W.room = s.room; W.yaw = s.yaw; return true; }
export function stand(W){
  if(W.mode !== "seat") return;
  const s = STATION[W.seat]; W.mode = "walk"; W.seat = null;
  const r = ROOM[s.room], cands = [[0, -1.3], [1.2, 0], [-1.2, 0], [0, 1.2], [1, -1], [-1, -1]];
  for(const [dx, dz] of cands){ const x = s.seat[0] + dx, z = s.seat[2] + dz; const yy = r.slabs.reduce((m, sl) => x > sl[0] && x < sl[2] && z > sl[1] && z < sl[3] ? Math.max(m, sl[4]) : m, r.noFloor ? -1e9 : r.box[1]);
    if(yy > -1e8 && inXZ(r.box, x, z, BODY.r) && !blockedBySolid(x, yy, z, null)){ W.p = [x, yy, z]; W.room = r.id; return; } }
  W.p = [...r.spawn]; W.room = r.id;
}
/* recovery: a walker outside every volume (or NaN) goes back to the spawn of its room, or of the nearest room */
export function rescue(W, I){
  const ok = W.p.every(Number.isFinite) && (W.mode === "ride" ? !!PLAT[W.plat] : W.mode !== "walk" || inside(volumes(I), W.p[0], W.p[1] + 0.05, W.p[2]));
  if(ok) return false;
  let best = ROOM[W.room] || null;
  if(!best || !W.p.every(Number.isFinite)) best = ROOM.head;
  else { let bd = 1e9; for(const r of ROOMS){ const c = [(r.box[0] + r.box[3]) / 2, r.box[1], (r.box[2] + r.box[5]) / 2], d = Math.hypot(c[0] - W.p[0], c[1] - W.p[1], c[2] - W.p[2]); if(d < bd){ bd = d; best = r; } } }
  W.mode = "walk"; W.plat = null; W.seat = null; W.p = [...best.spawn]; W.room = best.id; return true;
}
/* what can be used from here: nearest interactable within reach */
export function nearby(W, I, opts = {}){
  const out = [], p = W.p, reach = opts.reach || 1.7;
  const d3 = (x, y, z) => Math.hypot(x - p[0], (y - p[1]) * 1.5, z - p[2]);
  if(W.mode === "ride") return out;
  for(const s of STATIONS){ const d = d3(s.seat[0], s.seat[1], s.seat[2]); if(d < reach + 0.6) out.push({ kind: "station", id: s.id, d }); }
  for(const pn of PANELS){ const d = d3(pn.at[0], pn.at[1], pn.at[2]); if(d < reach) out.push({ kind: "panel", id: pn.id, d }); }
  for(const L of PLATS){
    const db = d3(L.x, L.y0, L.z), dt = d3(L.x, L.y1, L.z), top = dt < db;
    if(Math.min(db, dt) < reach) out.push({ kind: "plat", id: L.id, end: top ? 1 : 0, here: platAt(I, L.id, top ? 1 : 0), d: Math.min(db, dt) });
  }
  for(const d of DOORS){
    const b = d.box, cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2, dd = d3(cx, b[1], cz);
    if(d.kind === "hatch" && dd < reach + 1) out.push({ kind: "hatch", id: d.id, d: dd });
    else if(dd < reach + 0.6 && I.doors[d.id] && (I.doors[d.id].jam || I.doors[d.id].lock) && d.kind !== "elev") out.push({ kind: "door", id: d.id, d: dd });
  }
  const car = carOf(W, I); if(car) out.push({ kind: "car", id: car.id, d: 0 });
  for(const e of ELEVS) for(let i = 0; i < e.stops.length; i++){
    const st = e.stops[i], b = elevDoorBox(e), cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2, dd = d3(cx, st.y, cz);
    if(dd < reach + 0.8 && !car) out.push({ kind: "call", id: e.id, stop: i, d: dd });
  }
  // what you face wins over what is merely closest (the arm seats sit right in front of their lift doors)
  const yaw = opts.yaw != null ? opts.yaw : W.yaw;
  if(Number.isFinite(yaw)) for(const o of out){ const t = o.kind === "station" ? STATION[o.id].seat : o.kind === "panel" ? PANEL[o.id].at : o.kind === "plat" ? [PLAT[o.id].x, 0, PLAT[o.id].z] : o.kind === "call" ? (() => { const b = elevDoorBox(ELEV[o.id]); return [(b[0] + b[2]) / 2, 0, (b[1] + b[3]) / 2]; })() : null;
    if(!t) continue; const dx = t[0] - p[0], dz = t[2] - p[2], l = Math.hypot(dx, dz); if(l < 0.05) continue; o.s = o.d - 0.7 * (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / l; }
  out.sort((a, b) => (a.s ?? a.d) - (b.s ?? b.d));
  return out;
}
/* doors open for anyone standing near them (a walker list) */
export function nearDoorFn(walkers){
  return d => { const b = d.box, cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2;
    for(const w of walkers){ if(!w || w.mode === "seat") continue; if(Math.hypot(w.p[0] - cx, w.p[2] - cz) < 3.0 && w.p[1] > b[1] - 1.5 && w.p[1] < b[4]) return true; } return false; };
}
/* the room centre waypoint (AI crews walk room to room) */
export function roomPoint(id){ const r = ROOM[id]; return r ? [...r.spawn] : null; }
