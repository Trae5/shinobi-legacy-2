/* colossus_core.js (up41, up49: chakra power from the pilot, autopilot, deck hands, crew that visibly works): the TETSUGAMI Colossus simulation. Pure logic: no THREE, no DOM, no game imports.
   One Mech object holds everything the machine is: where it stands, its seven damage sections, reactor energy and
   heat, the two detachable arms (unique entities with ids "<owner>:L" / "<owner>:R"), the seven crew stations,
   the AI crew, abilities and cooldowns, the interior (doors and lifts) and an event list the renderer, the audio
   and the network read. colossus.js drives it with a world adapter W:
     W.ground(x, z) -> terrain height      W.foes() -> [{id, pos:{x,y,z}, hp, dead, radius}]
     W.hit(foe, dmg, o) -> deal damage      W.bounds -> map half size
   Every number is metres / seconds. Rest pose: soles at y 0, facing +z, left side +x (see colossus_lay.js). */
import * as L from "./colossus_lay.js?v=up52";
import * as NV from "./colossus_nav.js?v=up52";

export const VERSION = 1;
export const SEC = L.SEC;
export const SEC_MAX = { head: 900, chest: 1600, reactor: 1000, larm: 900, rarm: 900, lleg: 1100, rleg: 1100 };
export const SPEC = {
  height: 70, walk: 7, run: 13, acc: 3.2, dec: 5.5, turn: 0.62, tacc: 1.1, stride: 10.5,
  eMax: 100, eRegen: 7, heatCool: 6, runCost: 3, runHeat: 3.2, hopCost: 18, dodgeCost: 14,
  armSpeed: 92, armRange: 165, armReturn: 75, armRemote: 30, armDrain: 2.5, armMoveDrain: 4, armRetrieve: 34
};
export const ABIL = {
  rocket:    { name: "Rocket Punch", key: "1", cost: 25, cd: 8, st: "arm", heat: 8 },
  slam:      { name: "Ground Slam", key: "2", cost: 30, cd: 10, st: "pilot", heat: 10 },
  cannon:    { name: "Energy Cannon", key: "3", cost: 40, cd: 12, st: "weapons", heat: 24 },
  shield:    { name: "Defensive Shield", key: "4", cost: 30, cd: 18, st: "defense", heat: 6 },
  burst:     { name: "Reactor Burst", key: "5", cost: 50, cd: 25, st: "reactor", heat: 35 },
  launch:    { name: "Arm Launch", key: "6", cost: 15, cd: 4, st: "arm", heat: 4 },
  guard:     { name: "Heavy Guard", key: "7", cost: 0, cd: 1, st: "defense", heat: 0 },
  overdrive: { name: "Overdrive", key: "8", cost: 20, cd: 45, st: "reactor", heat: 15 }
};
export const ABIL_IDS = Object.keys(ABIL);
export const STATES = ["dormant", "boot", "stand", "walk", "run", "kneel", "guard", "fallen", "recover", "shutdown", "hop", "dodge"];
export const POWER_MODES = { balanced: { spd: 1, dmg: 1, def: 1, regen: 1 }, mobility: { spd: 1.25, dmg: 0.9, def: 1, regen: 0.9 },
  weapons: { spd: 0.9, dmg: 1.25, def: 1, regen: 0.9 }, defense: { spd: 0.85, dmg: 0.9, def: 0.75, regen: 1.1 } };
const CREW_NAMES = ["Kaito", "Rin", "Juro", "Asami", "Tetsu", "Mei", "Goro", "Hana"];
const HAND_NAMES = ["Daichi", "Sora"];

/* ------------------------------------------------------------------ chakra power (up49)
   The pilot's chakra powers the frame. M.ck = {cur, max} mirrors the pilot (colossus.js copies it in and out each frame;
   no M.ck = old behaviour, multiplier 1). The pilot's max chakra sets the strength on a curve with a cap; abilities cost
   chakra; under 25% the frame weakens; at 0 it drops to LOW POWER (weaker, no chakra abilities) but it always walks,
   guards, vents and lets you out: nobody is ever trapped. */
export const CK = { base: 0.7, gain: 0.8, scale: 900, cap: 1.5, costK: 0.5, lowAt: 0.25, lowMul: 0.55 };
export function chakraCurve(max){ const m = Math.max(0, num(max, 0)); return Math.min(CK.cap, CK.base + CK.gain * (1 - Math.exp(-m / CK.scale))); }
export function chakraCost(id){ const a = ABIL[id]; return !a || id === "guard" ? 0 : Math.round(a.cost * CK.costK); }
export function chakraState(M){
  const c = M && M.ck; if(!c || !(c.max > 0)) return { on: false, mul: 1, frac: 1, low: false, zero: false, curve: 1 };
  const frac = clamp(num(c.cur, 0) / c.max, 0, 1), curve = chakraCurve(c.max), zero = frac <= 0.0001;
  const k = zero ? CK.lowMul : frac < CK.lowAt ? 0.75 + 0.25 * frac / CK.lowAt : 1;
  return { on: true, mul: curve * k, frac, low: frac < CK.lowAt, zero, curve };
}
/* the power mode combined with the chakra multiplier: what every damage, speed, armour and regen number uses */
export function PM(M){
  const P = POWER_MODES[M.power] || POWER_MODES.balanced; if(!M.ck) return P;
  const c = chakraState(M), m = c.mul;
  return { spd: P.spd * (0.85 + 0.15 * m), dmg: P.dmg * m, def: P.def / (0.8 + 0.2 * m), regen: P.regen * (0.8 + 0.2 * m) * (c.zero ? 0.6 : 1) };
}
export const ORDERS = ["hold", "follow", "engage"];

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const num = (v, d) => Number.isFinite(+v) ? +v : d;

/* ------------------------------------------------------------------ creation */
function mkArm(owner, side){
  return { side, id: owner + ":" + side, state: "docked", x: 0, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0, energy: 100, t: 0,
    mode: "", drive: { mx: 0, my: 0, up: 0 }, grab: null, hitSet: [], auto: false, punchT: 0, ctrl: "" };
}
export function makeMech(o = {}){
  const owner = String(o.owner || "solo");
  const M = {
    v: VERSION, owner, x: num(o.x, 0), z: num(o.z, 0), y: num(o.y, 0), yaw: num(o.yaw, 0), vel: 0, turnV: 0, side: 0,
    state: o.state || "dormant", stateT: 0, gait: 0, footN: 0, bob: 0, lift: 0, hopY: 0, hopV: 0, dodge: null,
    hp: Object.fromEntries(SEC.map(s => [s, SEC_MAX[s]])),
    energy: SPEC.eMax, heat: 0, odT: 0, vulnT: 0, shieldT: 0, guard: false, guardHeld: false, overheatT: 0, reactorOn: false, restartT: 0,
    power: "balanced", cd: Object.fromEntries(ABIL_IDS.map(a => [a, 0])), ventCd: 0,
    arms: { L: mkArm(owner, "L"), R: mkArm(owner, "R") },
    st: Object.fromEntries(L.ST_IDS.map(s => [s, { who: null, req: null }])),
    crew: [], aiOn: o.aiOn !== false, order: "hold", target: null, targetT: 0,
    drive: { mx: 0, my: 0, run: false }, atk: null, beam: null, slam: null,
    ev: [], evN: 0, alerts: [], recentDmg: 0, dmgLog: [], I: L.makeInterior(), t: 0, resetCd: 0, boot: null, seq: 0, lastNear: 0,
    stats: { dmgDealt: 0, dmgTaken: 0, kills: 0 }
  };
  return M;
}
export function ratio(M, s){ return clamp(M.hp[s] / SEC_MAX[s], 0, 1); }
export function ratios(M){ return Object.fromEntries(SEC.map(s => [s, ratio(M, s)])); }
export function integrity(M){ let a = 0, b = 0; for(const s of SEC){ a += M.hp[s]; b += SEC_MAX[s]; } return a / b; }
function ev(M, e){ e.n = ++M.evN; e.t = M.t; M.ev.push(e); if(M.ev.length > 64) M.ev.splice(0, M.ev.length - 64); return e; }
export function eventsSince(M, n){ return M.ev.filter(e => e.n > n); }
function alert(M, key, text, lvl = 1){
  const a = M.alerts.find(x => x.key === key);
  if(a){ a.t = M.t; a.text = text; a.lvl = lvl; return; }
  M.alerts.push({ key, text, lvl, t: M.t, at: M.t }); ev(M, { k: "alert", key, text, lvl });
}
function say(M, who, text){ ev(M, { k: "say", who, text }); }

/* ------------------------------------------------------------------ geometry helpers (rest pose, no animation) */
export function toWorld(M, p){
  const c = Math.cos(M.yaw), s = Math.sin(M.yaw);
  return [M.x + p[0] * c + p[2] * s, M.y + M.lift + M.hopY + p[1], M.z - p[0] * s + p[2] * c];
}
export function toLocal(M, w){
  const c = Math.cos(M.yaw), s = Math.sin(M.yaw), dx = w[0] - M.x, dz = w[2] - M.z;
  return [dx * c - dz * s, w[1] - M.y - M.lift - M.hopY, dx * s + dz * c];
}
export const SHOULDER = { L: L.PARTS.lsh.pivot, R: L.PARTS.rsh.pivot };
export const FIST = { L: [15, 27, 1], R: [-15, 27, 1] };
export const HATCH_OUT = { L: [7, 0, -8.2], R: [-7, 0, -8.2] };     // where a person stands outside each heel hatch
export function fwd(M){ return [Math.sin(M.yaw), Math.cos(M.yaw)]; }
export function armsDocked(M){ return { L: M.arms.L.state === "docked", R: M.arms.R.state === "docked" }; }
export function armAlive(M, side){ return ratio(M, side === "L" ? "larm" : "rarm") > 0; }
export function armUsable(M, side){ return M.arms[side].state === "docked" && armAlive(M, side); }

/* ------------------------------------------------------------------ stations & authority */
export function stationStatus(M, id){
  const st = L.STATION[id], s = M.st[id], r = ratio(M, st.sec);
  if(r <= 0) return "disabled";
  if(s.who && s.who.k !== "ai") return "player";
  if(s.who && s.who.k === "ai") return r < 0.5 ? "ai-damaged" : "ai";
  return r < 0.5 ? "damaged" : "vacant";
}
export function stationOf(M, pid){ for(const id of L.ST_IDS){ const w = M.st[id].who; if(w && w.k !== "ai" && w.id === pid) return id; } return null; }
/* a person takes a station. One station per person, one person per station; an AI gives the seat up. */
export function takeStation(M, id, who){
  const st = M.st[id]; if(!st) return { ok: false, why: "no such station" };
  if(ratio(M, L.STATION[id].sec) <= 0) return { ok: false, why: "station disabled" };
  if(st.who && st.who.k !== "ai" && st.who.id !== who.id) return { ok: false, why: "occupied by " + (st.who.name || "a player") };
  const prev = stationOf(M, who.id); if(prev && prev !== id) leaveStation(M, who.id);
  if(st.who && st.who.k === "ai"){ const c = M.crew.find(c => c.id === st.who.id); if(c){ c.station = null; c.task = "idle"; c.W.mode === "seat" && L.stand(c.W); c.cool = 4; say(M, c.name, "Station " + L.STATION[id].short + " is yours."); } }
  st.who = { k: who.k || "pl", id: who.id, name: who.name || "Player", at: M.t, seen: M.t };
  ev(M, { k: "station", id, who: st.who.name, kind: st.who.k });
  return { ok: true };
}
export function leaveStation(M, pid){
  const id = stationOf(M, pid); if(!id) return false;
  M.st[id].who = null; ev(M, { k: "station", id, who: "", kind: "" });
  if(id === "pilot"){ M.drive = { mx: 0, my: 0, run: false }; M.guardHeld = false; }
  return true;
}
/* may this person run an ability that belongs to station `owner`? Solo rule: the pilot may run any system whose
   station is not held by another real player (vacant or AI-run). */
export function mayRun(M, pid, stOwner){
  const mine = stationOf(M, pid); if(!mine) return false;
  if(mine === stOwner) return true;
  const holder = M.st[stOwner] && M.st[stOwner].who;
  const heldByPlayer = holder && holder.k !== "ai" && holder.id !== pid;
  if(mine === "pilot" || mine === "commander") return !heldByPlayer;
  return false;
}
export function abilityStation(id, side){ const a = ABIL[id]; return a.st === "arm" ? (side === "L" ? "larm" : "rarm") : a.st; }

/* ------------------------------------------------------------------ boot / activation */
export function startBoot(M){
  if(M.state !== "dormant" && M.state !== "shutdown") return false;
  if(ratio(M, "reactor") < 0.1){ alert(M, "boot", "Reactor too damaged to start", 2); return false; }
  M.boot = { t: 0, len: 7.5, stage: 0 }; M.state = "boot"; M.stateT = 0; ev(M, { k: "boot", stage: 0 });
  return true;
}
const BOOT_STAGES = [[0, "Reactor ignition"], [1.6, "Core temperature rising"], [3.0, "Power to frame and joints"], [4.4, "Cockpit systems online"], [5.6, "Sensors and targeting calibrated"], [6.8, "TETSUGAMI ready"]];
export function bootLines(M){ return M.boot ? BOOT_STAGES.filter(s => s[0] <= M.boot.t).map(s => s[1]) : []; }
/* autopilot: M.auto = {x, z, r, why}. The pilot's own stick (or the AI pilot's) wins whenever it is pushed. */
export function setAuto(M, x, z, o = {}){ if(!Number.isFinite(x) || !Number.isFinite(z)){ M.auto = null; return false; } M.auto = { x, z, r: o.r || 18, why: o.why || "", t: 0 }; return true; }
function stepAuto(M, dt){
  const A = M.auto; if(!A) return;
  A.t += dt; const dr = M.drive || { mx: 0, my: 0 };
  if(A.manual && Math.abs(dr.mx) + Math.abs(dr.my) > 0.25){ M.auto = null; say(M, "TETSUGAMI", "Manual control. Autopilot off."); return; }
  const dx = A.x - M.x, dz = A.z - M.z, d = Math.hypot(dx, dz);
  if(d < A.r){ M.auto = null; M.drive = { mx: 0, my: 0, run: false }; ev(M, { k: "arrive", why: A.why }); say(M, "TETSUGAMI", A.why === "hangar" ? "Docked at the hangar." : "Arrived."); return; }
  if(A.t > 240){ M.auto = null; say(M, "TETSUGAMI", "Autopilot timed out."); return; }
  const want = Math.atan2(dx, dz), da = wrap(want - M.yaw);
  M.drive = { mx: clamp(-da * 1.8, -1, 1), my: Math.abs(da) < 0.7 ? (d > 60 ? 1 : 0.55) : 0.15, run: d > 160 && M.energy > 40 };
  A.manual = true;
}
function stepBoot(M, dt){
  const B = M.boot; B.t += dt;
  const st = BOOT_STAGES.filter(s => s[0] <= B.t).length - 1;
  if(st > B.stage){ B.stage = st; ev(M, { k: "boot", stage: st, text: BOOT_STAGES[st][1] }); }
  M.energy = Math.min(SPEC.eMax, 15 + B.t / B.len * 85);
  if(B.t >= B.len){ M.boot = null; M.reactorOn = true; M.state = "stand"; M.stateT = 0; ev(M, { k: "online" }); }
}
export function shutdown(M, why){
  if(M.state === "dormant") return;
  M.reactorOn = false; M.state = "shutdown"; M.stateT = 0; M.vel = 0; M.turnV = 0; M.odT = 0; M.shieldT = 0; M.guard = false;
  ev(M, { k: "shutdown", why: why || "" }); alert(M, "reactor", "REACTOR OFFLINE" + (why ? " · " + why : ""), 3);
}
export function restart(M){
  if(M.reactorOn || M.boot) return false;
  if(ratio(M, "reactor") < 0.15){ alert(M, "reactor", "Repair the reactor above 15% to restart", 3); return false; }
  M.state = "dormant"; return startBoot(M);
}

/* ------------------------------------------------------------------ damage */
/* which section a hit at world point w lands in */
export function sectionAt(M, w){
  const p = toLocal(M, w), x = p[0], y = p[1];
  if(y > 60) return "head";
  if(y > 38){
    if(x > 11 && M.arms.L.state === "docked") return "larm";
    if(x < -11 && M.arms.R.state === "docked") return "rarm";
    return Math.abs(x) < 4 && Math.abs(p[2]) < 5 ? "reactor" : "chest";
  }
  if(y > 22 && Math.abs(x) > 11){ if(x > 0 && M.arms.L.state === "docked") return "larm"; if(x < 0 && M.arms.R.state === "docked") return "rarm"; }
  return x >= 0 ? "lleg" : "rleg";
}
export function damage(M, sec, amt, o = {}){
  if(!(amt > 0) || !M.hp[sec] && M.hp[sec] !== 0) return 0;
  let m = PM(M).def;
  if(M.shieldT > 0) m *= 0.2;
  if(M.guard){ const f = fwd(M); const from = o.from; let front = true; if(from){ const dx = from.x - M.x, dz = from.z - M.z; front = dx * f[0] + dz * f[1] >= 0; } if(front || !from) m *= 0.35; }
  if(M.vulnT > 0) m *= 1.4;
  if(sec !== "chest" && sec !== "reactor" && ratio(M, "chest") > 0.5) m *= 0.9;       // armour plating
  let d = amt * m;
  // a chest hit shares some of itself with the reactor behind it
  if(sec === "chest" && !o.noSplit){ const r = d * 0.3; d -= r; applySec(M, "reactor", r, o); }
  applySec(M, sec, d, o);
  M.recentDmg += amt * m; M.stats.dmgTaken += amt * m;
  if(o.knock && o.knock > 10 && !M.guard && M.state !== "fallen" && M.reactorOn){
    const legs = (ratio(M, "lleg") + ratio(M, "rleg")) / 2;
    if(legs < 0.35 || o.knock > 28) fall(M, "knocked down");
    else { M.vel *= 0.4; ev(M, { k: "stagger" }); }
  }
  return amt * m;
}
function applySec(M, sec, d, o){
  const before = M.hp[sec]; M.hp[sec] = Math.max(0, M.hp[sec] - d);
  if(before > 0) ev(M, { k: "hit", sec, d: Math.round(d), x: o.at ? o.at[0] : null, y: o.at ? o.at[1] : null, z: o.at ? o.at[2] : null });
  const r0 = before / SEC_MAX[sec], r1 = M.hp[sec] / SEC_MAX[sec];
  if(r0 > 0.5 && r1 <= 0.5) alert(M, "sec:" + sec, L.SEC_NAME[sec] + " damaged", 1);
  if(r0 > 0.25 && r1 <= 0.25) alert(M, "sec:" + sec, L.SEC_NAME[sec] + " critical", 2);
  if(r0 > 0 && r1 <= 0){ alert(M, "sec:" + sec, L.SEC_NAME[sec] + " DESTROYED", 3); ev(M, { k: "secDown", sec }); onSecDown(M, sec); }
}
function onSecDown(M, sec){
  if(sec === "reactor") shutdown(M, "core breach");
  if(sec === "lleg" || sec === "rleg"){ if(ratio(M, "lleg") <= 0 && ratio(M, "rleg") <= 0) fall(M, "both legs down"); else if(M.vel > SPEC.walk) fall(M, "leg failure at speed"); }
  if(sec === "larm" || sec === "rarm"){ const side = sec === "larm" ? "L" : "R", A = M.arms[side]; if(A.state !== "docked" && A.state !== "wreck") { A.state = "wreck"; A.energy = 0; A.vx = A.vz = 0; ev(M, { k: "armWreck", side }); } }
  if(sec === "head" && M.target){ M.target = null; }
}
export function repair(M, sec, amount){
  if(!M.hp.hasOwnProperty(sec)) return 0;
  const before = M.hp[sec], max = SEC_MAX[sec];
  M.hp[sec] = Math.min(max, M.hp[sec] + (amount == null ? max * 0.35 : amount));
  if(before <= 0 && M.hp[sec] > 0){
    ev(M, { k: "secUp", sec });
    if(sec === "lleg" || sec === "rleg"){ if(M.state === "fallen") M.fallT = Math.min(M.fallT || 0, 0.5); }
    if(sec === "larm" || sec === "rarm"){ const A = M.arms[sec === "larm" ? "L" : "R"]; if(A.state === "wreck") A.state = "parked"; }
  }
  if(M.hp[sec] / max > 0.5) M.alerts = M.alerts.filter(a => a.key !== "sec:" + sec);
  return M.hp[sec] - before;
}
function fall(M, why){
  if(M.state === "fallen") return;
  M.state = "fallen"; M.stateT = 0; M.fallT = 3; M.vel = 0; M.turnV = 0; M.atk = null; M.beam = null;
  ev(M, { k: "fall", why }); alert(M, "fall", "FALLEN · " + why, 2);
  // the fall hurts the hull and everyone inside feels it
  applySec(M, "chest", 40, {}); ev(M, { k: "shake", amp: 1.4 });
}

/* ------------------------------------------------------------------ abilities */
export function canUse(M, id, side){
  const a = ABIL[id]; if(!a) return "unknown";
  if(!M.reactorOn) return "reactor offline";
  if(M.overheatT > 0 && id !== "guard") return "overheated";
  if(M.cd[id] > 0) return "cooling down";
  if(M.energy < a.cost) return "not enough energy";
  if(M.ck && chakraCost(id) > 0){ const c = chakraState(M); if(c.zero) return "low power · no chakra"; if(num(M.ck.cur, 0) < chakraCost(id)) return "not enough chakra"; }
  if(M.state === "fallen" || M.state === "recover") return "mech is down";
  if(id === "rocket" || id === "launch"){ const s = side || pickArm(M); if(!s) return "no arm ready"; if(!armUsable(M, s)) return M.arms[s].state === "docked" ? "arm destroyed" : "arm detached"; }
  if(id === "cannon" && ratio(M, "head") <= 0) return "targeting offline";
  if(id === "shield" && ratio(M, "chest") <= 0) return "emitters destroyed";
  if(id === "burst" && ratio(M, "reactor") < 0.15) return "reactor too weak";
  if(id === "overdrive" && (ratio(M, "reactor") < 0.25 || M.vulnT > 0)) return M.vulnT > 0 ? "frame still recovering" : "reactor too weak";
  return "";
}
export function pickArm(M){ if(armUsable(M, "R")) return "R"; if(armUsable(M, "L")) return "L"; return null; }
export function use(M, id, o = {}){
  const why = canUse(M, id, o.side); if(why){ ev(M, { k: "deny", id, why }); return why; }
  const a = ABIL[id], P = PM(M);
  if(id !== "guard"){ M.energy -= a.cost; M.cd[id] = a.cd * (M.power === "weapons" ? 0.85 : 1); M.heat += a.heat; }
  if(M.ck){ const cc = chakraCost(id); if(cc){ M.ck.cur = Math.max(0, num(M.ck.cur, 0) - cc); M.ck.spent = (M.ck.spent || 0) + cc; } }
  ev(M, { k: "abil", id, side: o.side || "" });
  if(id === "rocket") launchArm(M, o.side || pickArm(M), "rocket");
  else if(id === "launch") launchArm(M, o.side || pickArm(M), "remote");
  else if(id === "slam"){ M.slam = { t: 0, hitAt: 0.9, done: false, stomp: !pickArm(M) }; M.state = "stand"; }
  else if(id === "cannon"){ M.beam = { t: 0, charge: 1.0, len: 1.6, tick: 0, hits: 0 }; }
  else if(id === "shield"){ M.shieldT = 6; }
  else if(id === "burst"){ aoe(M, null, 45, 220 * P.dmg, { knock: 22, kind: "burst" }); applySec(M, "reactor", SEC_MAX.reactor * 0.04, {}); ev(M, { k: "shake", amp: 2 }); }
  else if(id === "guard"){ M.guard = !M.guard; ev(M, { k: "guard", on: M.guard }); }
  else if(id === "overdrive"){ M.odT = 10; say(M, "TETSUGAMI", "Overdrive engaged. Watch the heat."); }
  return "";
}
export function vent(M){
  if(M.ventCd > 0) return "cooling down"; if(M.energy < 10) return "not enough energy";
  M.energy -= 10; M.heat = Math.max(0, M.heat - 45); M.ventCd = 10; ev(M, { k: "vent" }); return "";
}
export function setPower(M, mode){ if(!POWER_MODES[mode]) return false; M.power = mode; ev(M, { k: "power", mode }); return true; }

/* ------------------------------------------------------------------ melee */
const ATK = { light: { wind: 0.35, rec: 0.45, dmg: 90, range: 27, arc: 1.25, knock: 6 }, heavy: { wind: 0.8, rec: 0.6, dmg: 190, range: 29, arc: 1.4, knock: 16 },
  kick: { wind: 0.5, rec: 0.5, dmg: 120, range: 24, arc: 1.2, knock: 12 } };
export function attack(M, kind){
  if(!M.reactorOn || M.atk || M.state === "fallen" || M.state === "recover" || M.state === "kneel" || M.overheatT > 0) return false;
  let k = kind, arm = null;
  if(k === "light" || k === "heavy"){
    const order = M.lastArm === "R" ? ["L", "R"] : ["R", "L"];
    arm = order.find(s => armUsable(M, s)) || null;
    if(!arm) k = "kick";                              // no arm left: it fights with its legs
  }
  if(k === "kick" && ratio(M, "lleg") <= 0 && ratio(M, "rleg") <= 0) return false;
  M.lastArm = arm || M.lastArm;
  M.atk = { kind: k, arm, t: 0, hit: false, ...ATK[k] };
  if(M.guard){ M.guard = false; }
  ev(M, { k: "atk", kind: k, arm: arm || "" });
  return true;
}
function stepAttack(M, dt, W){
  const A = M.atk; if(!A) return; A.t += dt;
  if(!A.hit && A.t >= A.wind){
    A.hit = true; const P = PM(M), od = M.odT > 0 ? 1.5 : 1;
    const n = arc(M, W, A.range, A.arc, A.dmg * P.dmg * od, { knock: A.knock, kind: "melee" });
    ev(M, { k: "impact", kind: A.kind, arm: A.arm || "", n });
    if(A.kind === "heavy") ev(M, { k: "shake", amp: 0.9 });
  }
  if(A.t >= A.wind + A.rec) M.atk = null;
}
function arc(M, W, range, half, dmg, o){
  const f = fwd(M); let n = 0;
  for(const e of W.foes()){
    if(!e || e.dead) continue;
    const dx = e.pos.x - M.x, dz = e.pos.z - M.z, d = Math.hypot(dx, dz);
    if(d > range + (e.radius || 1)) continue;
    const a = Math.acos(clamp((dx * f[0] + dz * f[1]) / (d || 1), -1, 1)); if(a > half && d > 6) continue;
    W.hit(e, dmg, { ...o, from: { x: M.x, z: M.z } }); n++; M.stats.dmgDealt += dmg;
  }
  return n;
}
function aoe(M, W, r, dmg, o, at){
  const c = at || [M.x, M.y, M.z]; let n = 0;
  ev(M, { k: "aoe", r, x: c[0], y: c[1], z: c[2], kind: o.kind || "" });
  if(!W) { M._pendingAoe = (M._pendingAoe || []).concat([{ r, dmg, o, c }]); return 0; }
  for(const e of W.foes()){ if(!e || e.dead) continue; const d = Math.hypot(e.pos.x - c[0], e.pos.z - c[2]); if(d <= r + (e.radius || 1)){ W.hit(e, dmg * (1 - 0.4 * d / r), { ...o, from: { x: c[0], z: c[2] } }); n++; M.stats.dmgDealt += dmg; } }
  return n;
}

/* ------------------------------------------------------------------ arms */
export function launchArm(M, side, mode){
  const A = M.arms[side]; if(!A || A.state !== "docked") return false;
  const sp = toWorld(M, SHOULDER[side]), f = fwd(M), spd = mode === "rocket" ? SPEC.armSpeed : 55;
  A.state = "flying"; A.mode = mode; A.t = 0; A.x = sp[0]; A.y = sp[1] - 12; A.z = sp[2]; A.yaw = M.yaw; A.hitSet = [];
  A.vx = f[0] * spd; A.vz = f[1] * spd; A.vy = mode === "rocket" ? 0 : 6; A.sx = A.x; A.sz = A.z; A.grab = null;
  // aim at the locked target if there is one
  // no lock: a rocket dives so it meets the ground ~90 m out (it never sails over the heads of ground-level foes)
  if(!M._tpos && mode === "rocket"){ const drop = Math.max(0, A.y - M.y - 3); A.vy = -drop / (SPEC.armRange * 0.55 / spd); }
  if(M._tpos){ const dx = M._tpos[0] - A.x, dy = M._tpos[1] + 2 - A.y, dz = M._tpos[2] - A.z, d = Math.hypot(dx, dy, dz) || 1; if(d < SPEC.armRange * 1.1){ A.vx = dx / d * spd; A.vy = dy / d * spd; A.vz = dz / d * spd; A.yaw = Math.atan2(dx, dz); } }
  ev(M, { k: "armLaunch", side, mode });
  return true;
}
/* drop an arm to the ground beside the mech, powered (it can be flown from there) */
export function detachArm(M, side){
  const A = M.arms[side]; if(!A || A.state !== "docked") return false;
  const off = side === "L" ? [24, 0, 4] : [-24, 0, 4], p = toWorld(M, off);
  A.state = "parked"; A.mode = ""; A.x = p[0]; A.z = p[2]; A.y = M.y; A.yaw = M.yaw; A.vx = A.vy = A.vz = 0; A.t = 0;
  ev(M, { k: "armDetach", side }); return true;
}
export function recallArm(M, side){
  const A = M.arms[side]; if(!A) return "no arm";
  if(A.state === "docked") return "already docked";
  if(A.state === "returning") return "";
  if(A.state === "wreck") return "arm wrecked: retrieve it by hand";
  if(A.energy <= 0) return "arm has no power: walk the mech to it to retrieve";
  A.state = "returning"; A.grab = null; ev(M, { k: "armRecall", side }); return "";
}
/* the mech reaches down and takes a powered-down / wrecked arm back */
export function retrieveArm(M, side){
  const A = M.arms[side]; if(!A || A.state === "docked") return "already docked";
  if(!M.reactorOn) return "reactor offline";
  const d = Math.hypot(A.x - M.x, A.z - M.z); if(d > SPEC.armRetrieve) return "too far: walk within " + SPEC.armRetrieve + " m";
  A.state = "returning"; A.energy = Math.max(A.energy, 5); A.grab = null; A.retrieved = true; M.energy = Math.max(0, M.energy - 10);
  ev(M, { k: "armRetrieve", side }); return "";
}
function dockArm(M, A){
  A.state = "docked"; A.mode = ""; A.vx = A.vy = A.vz = 0; A.grab = null; A.retrieved = false;
  ev(M, { k: "armDock", side: A.side }); say(M, "TETSUGAMI", (A.side === "L" ? "Left" : "Right") + " arm locked in.");
}
export function armDrive(M, side, d){ const A = M.arms[side]; if(A) A.drive = { mx: clamp(num(d.mx, 0), -1, 1), my: clamp(num(d.my, 0), -1, 1), up: clamp(num(d.up, 0), -1, 1) }; }
export function armPunch(M, side){
  const A = M.arms[side]; if(!A || A.state !== "remote" || A.energy < 6 || A.punchT > 0) return false;
  A.energy -= 6; A.punchT = 0.55; A.hitSet = []; ev(M, { k: "armPunch", side }); return true;
}
export function armGrab(M, side, W){
  const A = M.arms[side]; if(!A || A.state !== "remote") return false;
  if(A.grab){ // throw what it holds
    const f = [Math.sin(A.yaw), Math.cos(A.yaw)], g = A.grab; A.grab = null;
    const e = W && W.foes().find(x => x.id === g); if(e){ W.hit(e, 80, { knock: 25, kind: "throw", from: { x: A.x, z: A.z } }); W.push && W.push(e, f[0] * 30, 12, f[1] * 30); }
    ev(M, { k: "armThrow", side }); return true;
  }
  if(!W) return false;
  let best = null, bd = 12; for(const e of W.foes()){ if(e.dead) continue; const d = Math.hypot(e.pos.x - A.x, e.pos.y - A.y, e.pos.z - A.z); if(d < bd){ bd = d; best = e; } }
  if(!best) return false; A.grab = best.id; A.energy -= 4; ev(M, { k: "armGrab", side }); return true;
}
function stepArm(M, A, dt, W){
  const ground = (x, z) => W ? W.ground(x, z) : 0;
  if(A.state === "docked"){ A.energy = Math.min(100, A.energy + 12 * dt * (M.reactorOn ? 1 : 0)); const p = toWorld(M, FIST[A.side]); A.x = p[0]; A.y = p[1]; A.z = p[2]; A.yaw = M.yaw; return; }
  A.t += dt; A.punchT = Math.max(0, A.punchT - dt);
  const foes = W ? W.foes() : [];
  const contact = (dmg, r, kind) => { let n = 0; for(const e of foes){ if(e.dead || A.hitSet.includes(e.id)) continue; if(Math.hypot(e.pos.x - A.x, e.pos.y + 1 - A.y, e.pos.z - A.z) < r + (e.radius || 1)){ A.hitSet.push(e.id); W.hit(e, dmg, { knock: 18, kind, from: { x: A.x - A.vx, z: A.z - A.vz } }); n++; M.stats.dmgDealt += dmg; } } if(n) ev(M, { k: "impact", kind, arm: A.side, n, x: A.x, y: A.y, z: A.z }); return n; };
  if(A.state === "flying"){
    A.x += A.vx * dt; A.y += A.vy * dt; A.z += A.vz * dt;
    const g = ground(A.x, A.z);
    if(A.mode === "rocket"){
      const P = PM(M), od = M.odT > 0 ? 1.5 : 1;
      const hit = contact(180 * P.dmg * od, 7, "rocket");
      const far = Math.hypot(A.x - A.sx, A.z - A.sz) > SPEC.armRange;
      let ground = false;
      if(A.y < g + 2){ A.y = g + 2; ground = true; ev(M, { k: "aoe", r: 12, x: A.x, y: g, z: A.z, kind: "armGround" }); contact(130 * P.dmg * od, 12, "rocket"); ev(M, { k: "impact", kind: "rocket", x: A.x, y: g, z: A.z }); }
      if(hit || far || ground || A.t > 3){ A.state = "returning"; ev(M, { k: "armTurn", side: A.side }); }
    } else {
      A.vx *= Math.pow(0.2, dt); A.vz *= Math.pow(0.2, dt); A.vy += (g + 26 - A.y) * dt;
      if(A.t > 0.9){ A.state = "remote"; ev(M, { k: "armRemote", side: A.side }); }
    }
    A.energy -= SPEC.armDrain * dt;
  } else if(A.state === "remote"){
    const d = A.drive || {}, mv = Math.hypot(d.mx || 0, d.my || 0);
    A.yaw -= (d.mx || 0) * 1.6 * dt;
    const f = [Math.sin(A.yaw), Math.cos(A.yaw)], sp = SPEC.armRemote * (A.punchT > 0 ? 2.6 : 1);
    const want = A.punchT > 0 ? 1 : (d.my || 0);
    A.vx += (f[0] * want * sp - A.vx) * Math.min(1, dt * 3); A.vz += (f[1] * want * sp - A.vz) * Math.min(1, dt * 3);
    const g = ground(A.x, A.z); A.vy += ((g + 26 + (d.up || 0) * 20) - A.y) * dt * 1.5 - A.vy * dt * 1.2;
    A.x += A.vx * dt; A.y = Math.max(g + 3, A.y + A.vy * dt); A.z += A.vz * dt;
    if(A.punchT > 0) contact(120 * PM(M).dmg, 6, "armPunch");
    if(A.grab && W){ const e = foes.find(x => x.id === A.grab); if(!e || e.dead) A.grab = null; else { e.pos.x = A.x; e.pos.y = A.y - 4; e.pos.z = A.z; W.hold && W.hold(e); } }
    A.energy -= (SPEC.armDrain + (mv > 0.1 ? SPEC.armMoveDrain : 0)) * dt;
    const far = Math.hypot(A.x - M.x, A.z - M.z); if(far > 420){ A.energy -= 6 * dt; alert(M, "armRange:" + A.side, (A.side === "L" ? "Left" : "Right") + " arm losing link (range)", 1); }
    if(A.energy <= 0){ A.energy = 0; A.state = "falling"; A.grab = null; ev(M, { k: "armPowerOut", side: A.side }); alert(M, "armPow:" + A.side, (A.side === "L" ? "Left" : "Right") + " arm out of power · retrieve it", 2); }
  } else if(A.state === "falling" || A.state === "wreck" || A.state === "parked"){
    const g = ground(A.x, A.z);
    if(A.y > g + 1.5){ A.vy -= 30 * dt; A.y += A.vy * dt; A.x += A.vx * dt; A.z += A.vz * dt; A.vx *= Math.pow(0.4, dt); A.vz *= Math.pow(0.4, dt); }
    if(A.y <= g + 1.5){ if(A.vy < -12) ev(M, { k: "aoe", r: 8, x: A.x, y: g, z: A.z, kind: "armLand" }); A.y = g + 1.5; A.vy = 0; A.vx = A.vz = 0; if(A.state === "falling") A.state = A.energy > 0 ? "parked" : "dead"; }
    if(A.state === "parked" && A.drive && Math.hypot(A.drive.mx, A.drive.my, A.drive.up) > 0.3 && A.energy > 5){ A.state = "remote"; A.y += 3; ev(M, { k: "armRemote", side: A.side }); }
  } else if(A.state === "dead"){
    A.y = ground(A.x, A.z) + 1.5;
  } else if(A.state === "returning"){
    const sp = toWorld(M, FIST[A.side]); const dx = sp[0] - A.x, dy = sp[1] - A.y, dz = sp[2] - A.z, d = Math.hypot(dx, dy, dz);
    const v = A.retrieved ? 20 : SPEC.armReturn;
    if(d < Math.max(2.5, v * dt * 1.2)){ dockArm(M, A); return; }
    A.x += dx / d * v * dt; A.y += dy / d * v * dt; A.z += dz / d * v * dt; A.yaw = Math.atan2(-dx, -dz);
    if(!A.retrieved) A.energy = Math.max(0.5, A.energy - SPEC.armDrain * dt);
  }
}
/* limbs are unique: there is exactly one entity per side, and a docked arm has no world entity */
export function worldLimbs(M){ return ["L", "R"].filter(s => M.arms[s].state !== "docked").map(s => ({ id: M.arms[s].id, side: s, state: M.arms[s].state, x: M.arms[s].x, y: M.arms[s].y, z: M.arms[s].z, yaw: M.arms[s].yaw })); }

/* ------------------------------------------------------------------ targeting */
export function pickTarget(M, W, next){
  if(ratio(M, "head") <= 0){ M.target = null; return null; }
  const f = fwd(M), list = W.foes().filter(e => !e.dead).map(e => { const dx = e.pos.x - M.x, dz = e.pos.z - M.z, d = Math.hypot(dx, dz); return { e, d, dot: (dx * f[0] + dz * f[1]) / (d || 1) }; })
    .filter(o => o.d < 240).sort((a, b) => (a.d * (1.5 - a.dot)) - (b.d * (1.5 - b.dot)));
  if(!list.length){ M.target = null; return null; }
  if(next && M.target){ const i = list.findIndex(o => o.e.id === M.target); M.target = list[(i + 1) % list.length].e.id; }
  else M.target = list[0].e.id;
  const te = list.find(o => o.e.id === M.target).e; M._tpos = [te.pos.x, te.pos.y, te.pos.z];
  ev(M, { k: "target", id: M.target }); return M.target;
}
function targetFoe(M, W){ if(!M.target || !W) return null; const e = W.foes().find(x => x.id === M.target); if(!e || e.dead){ M.target = null; return null; } return e; }

/* ------------------------------------------------------------------ the main step */
export function step(M, dt, W){
  dt = Math.min(dt, 0.1); M.t += dt; M.stateT += dt;
  if(!Number.isFinite(M.x) || !Number.isFinite(M.z) || !Number.isFinite(M.yaw)){ M.x = M._safe ? M._safe[0] : 0; M.z = M._safe ? M._safe[1] : 0; M.yaw = 0; M.vel = 0; ev(M, { k: "recover", why: "position" }); }
  for(const a of ABIL_IDS) M.cd[a] = Math.max(0, M.cd[a] - dt);
  M.ventCd = Math.max(0, M.ventCd - dt); M.resetCd = Math.max(0, M.resetCd - dt);
  M.recentDmg *= Math.pow(0.35, dt);
  if(M._pendingAoe && W){ for(const p of M._pendingAoe) for(const e of W.foes()){ if(e.dead) continue; const d = Math.hypot(e.pos.x - p.c[0], e.pos.z - p.c[2]); if(d <= p.r + (e.radius || 1)){ W.hit(e, p.dmg * (1 - 0.4 * d / p.r), { ...p.o, from: { x: p.c[0], z: p.c[2] } }); M.stats.dmgDealt += p.dmg; } } M._pendingAoe = null; }
  const R = ratios(M), P = PM(M);
  if(M.boot) stepBoot(M, dt);
  // ---- chakra: low-power mode (never traps anyone: walking, guard, vent and the hatch keep working)
  if(M.ck){ const c = chakraState(M);
    if(c.zero && !M.lowPower){ M.lowPower = true; alert(M, "chakra", "LOW POWER · pilot chakra empty · frame weakened", 2); say(M, "TETSUGAMI", "Chakra depleted. Low-power mode: I can still walk and guard."); }
    else if(!c.zero && M.lowPower && c.frac > 0.08){ M.lowPower = false; M.alerts = M.alerts.filter(a => a.key !== "chakra"); say(M, "TETSUGAMI", "Chakra flowing again. Full systems."); }
    if(M.odT > 0 && c.zero){ M.odT = 0.01; } }
  // ---- autopilot ("go to hangar" and friends): steers until it arrives; any manual stick input takes over
  stepAuto(M, dt);
  // ---- reactor, energy and heat
  if(M.reactorOn){
    let regen = SPEC.eRegen * (0.25 + 0.75 * R.reactor) * P.regen * (M.odT > 0 ? 2 : 1);
    if(M.guard) regen -= 6;
    M.energy = clamp(M.energy + regen * dt, 0, SPEC.eMax);
    if(R.reactor < 0.4 && Math.random() < dt * (0.4 - R.reactor) * 1.5){ M.energy = Math.max(0, M.energy - 6 - Math.random() * 8); ev(M, { k: "flicker" }); alert(M, "unstable", "Reactor unstable · power fluctuating", 2); }
    if(M.guard && M.energy <= 0){ M.guard = false; ev(M, { k: "guard", on: false }); }
  }
  if(M.odT > 0){ M.odT -= dt; M.heat += 9 * dt; if(M.odT <= 0){ M.odT = 0; M.vulnT = 6; M.heat += 25; ev(M, { k: "odEnd" }); alert(M, "vuln", "Overdrive spent · frame vulnerable", 2); } }
  if(M.vulnT > 0){ M.vulnT = Math.max(0, M.vulnT - dt); if(!M.vulnT) M.alerts = M.alerts.filter(a => a.key !== "vuln"); }
  if(M.shieldT > 0) M.shieldT = Math.max(0, M.shieldT - dt);
  M.heat = Math.max(0, M.heat - SPEC.heatCool * (M.overheatT > 0 ? 2.2 : 1) * dt);
  if(M.heat >= 100 && M.overheatT <= 0){ M.overheatT = 4; M.odT = 0; M.guard = false; ev(M, { k: "overheat" }); alert(M, "heat", "OVERHEAT · systems venting", 3); }
  if(M.overheatT > 0){ M.overheatT = Math.max(0, M.overheatT - dt); if(!M.overheatT){ M.heat = Math.min(M.heat, 40); M.alerts = M.alerts.filter(a => a.key !== "heat"); } }
  M.heat = Math.min(M.heat, 120);
  if(M.restartT > 0) M.restartT -= dt;
  // ---- movement
  stepMove(M, dt, W, R, P);
  // ---- combat timers
  stepAttack(M, dt, W);
  if(M.slam){ const S = M.slam; S.t += dt; if(!S.done && S.t >= S.hitAt){ S.done = true; const f = fwd(M), c = [M.x + f[0] * 14, M.y, M.z + f[1] * 14]; aoe(M, W, S.stomp ? 20 : 32, (S.stomp ? 90 : 160) * P.dmg * (M.odT > 0 ? 1.5 : 1), { knock: 20, kind: S.stomp ? "stomp" : "slam" }, c); ev(M, { k: "shake", amp: 1.6 }); } if(S.t > 1.6) M.slam = null; }
  if(M.beam){
    const B = M.beam; B.t += dt;
    if(ratio(M, "head") <= 0 || !M.reactorOn){ M.beam = null; }
    else if(B.t > B.charge){
      B.tick -= dt;
      if(B.tick <= 0){ B.tick = 0.2; const h = beamHits(M, W, 230, 7, 55 * P.dmg * (M.odT > 0 ? 1.5 : 1)); B.hits += h; }
      if(B.t > B.charge + B.len) M.beam = null;
    }
  }
  // ---- target
  const tf = targetFoe(M, W); M._tpos = tf ? [tf.pos.x, tf.pos.y, tf.pos.z] : null;
  if(R.head < 0.3 && M.target && Math.random() < dt * 0.25){ M.target = null; alert(M, "lock", "Targeting glitch · lock lost", 1); }
  // ---- arms
  for(const s of ["L", "R"]) stepArm(M, M.arms[s], dt, W);
  // ---- interior follows the damage
  L.applyDamage(M.I, R, armsDocked(M));
  // ---- crew stations: drop players that went silent, keep AI seats
  for(const id of L.ST_IDS){ const w = M.st[id].who; if(w && w.k === "pl" && M.t - (w.seen || 0) > 12){ say(M, "TETSUGAMI", (w.name || "A crew member") + " lost contact. " + L.STATION[id].short + " released."); M.st[id].who = null; ev(M, { k: "station", id, who: "", kind: "" }); } }
  // ---- emergencies, once a second
  M._emT = (M._emT || 0) - dt; if(M._emT <= 0){ M._emT = 1; for(const s of SEC){ if(R[s] <= 0) ev(M, { k: "emerg", sec: s, lvl: 3 }); else if(R[s] < 0.25) ev(M, { k: "emerg", sec: s, lvl: 2 }); else if(R[s] < 0.5) ev(M, { k: "emerg", sec: s, lvl: 1 }); } M.alerts = M.alerts.filter(a => M.t - a.t < 12 || a.lvl >= 3 && M.t - a.t < 30); }
  if(M.dodge){ M.dodge.t += dt; if(M.dodge.t > 0.6) M.dodge = null; }
  return M;
}
function beamHits(M, W, len, w, dmg){
  if(!W) return 0;
  const o = toWorld(M, [0, 64, 6]); let dir;
  if(M._tpos){ const dx = M._tpos[0] - o[0], dy = M._tpos[1] + 1 - o[1], dz = M._tpos[2] - o[2], d = Math.hypot(dx, dy, dz) || 1; dir = [dx / d, dy / d, dz / d]; }
  else { const f = fwd(M); dir = [f[0] * 0.96, -0.28, f[1] * 0.96]; }
  M.beamDir = dir; M.beamFrom = o; let n = 0;
  for(const e of W.foes()){
    if(e.dead) continue; const px = e.pos.x - o[0], py = e.pos.y + 1 - o[1], pz = e.pos.z - o[2];
    const t = px * dir[0] + py * dir[1] + pz * dir[2]; if(t < 0 || t > len) continue;
    const d = Math.hypot(px - dir[0] * t, py - dir[1] * t, pz - dir[2] * t); if(d < w + (e.radius || 1)){ W.hit(e, dmg, { kind: "beam", knock: 4, from: { x: o[0], z: o[2] } }); n++; M.stats.dmgDealt += dmg; }
  }
  return n;
}
export function legFactor(M){
  const l = ratio(M, "lleg"), r = ratio(M, "rleg");
  if(l <= 0 && r <= 0) return 0;
  if(l <= 0 || r <= 0) return 0.3;
  return 0.35 + 0.65 * Math.min(1, (l + r) / 2) * (Math.min(l, r) < 0.3 ? 0.75 : 1);
}
function stepMove(M, dt, W, R, P){
  const g = W ? W.ground(M.x, M.z) : 0;
  const busy = M.state === "dormant" || M.state === "boot" || M.state === "shutdown" || M.state === "fallen" || M.state === "recover";
  const dr = M.drive || { mx: 0, my: 0 };
  if(M.state === "fallen"){ M.fallT -= dt; const legsOk = ratio(M, "lleg") > 0 || ratio(M, "rleg") > 0; if(M.fallT <= 0 && legsOk && M.reactorOn){ M.state = "recover"; M.stateT = 0; ev(M, { k: "recover" }); } }
  else if(M.state === "recover"){ if(M.stateT > 2.2){ M.state = "stand"; M.stateT = 0; M.alerts = M.alerts.filter(a => a.key !== "fall"); } }
  let target = 0, turnT = 0;
  const kneel = M.state === "kneel", stopped = busy || kneel || M.guard || (M.slam && !M.slam.done) || (M.beam && M.beam.t < M.beam.charge);
  if(!stopped){
    const lf = legFactor(M), od = M.odT > 0 ? 1.4 : 1, heat = M.overheatT > 0 ? 0.5 : 1;
    let running = !!dr.run && dr.my > 0.2 && M.energy > 2 && M.overheatT <= 0 && lf > 0.5;
    const top = (running ? SPEC.run : SPEC.walk) * lf * od * heat * P.spd;
    target = clamp(dr.my, -0.5, 1) * top;
    if(running){ M.energy -= SPEC.runCost * dt; M.heat += SPEC.runHeat * dt; }
    turnT = -clamp(dr.mx, -1, 1) * SPEC.turn * (Math.abs(M.vel) > 9 ? 0.65 : 1) * (lf > 0 ? 0.6 + 0.4 * lf : 0.3);
    // a destroyed leg makes the walk drag to that side
    if(lf < 0.99 && Math.abs(M.vel) > 0.5){ const pull = (ratio(M, "lleg") - ratio(M, "rleg")) * 0.08; turnT += pull; }
    M._running = running;
  } else M._running = false;
  const a = Math.abs(target) > Math.abs(M.vel) && Math.sign(target || 1) === Math.sign(M.vel || target || 1) ? SPEC.acc : SPEC.dec;
  M.vel += clamp(target - M.vel, -a * dt, a * dt);
  M.turnV += clamp(turnT - M.turnV, -SPEC.tacc * dt, SPEC.tacc * dt);
  if(stopped && !(M.state === "fallen")) M.turnV *= Math.pow(0.05, dt);
  if(M.state === "fallen") { M.vel = 0; M.turnV = 0; }
  M.yaw = wrap(M.yaw + M.turnV * dt);
  const f = fwd(M);
  let nx = M.x + f[0] * M.vel * dt, nz = M.z + f[1] * M.vel * dt;
  if(M.dodge){ const k = Math.sin(Math.PI * M.dodge.t / 0.6) * 20 * dt * 1.0; nx += M.dodge.dx * k; nz += M.dodge.dz * k; }
  const lim = (W && W.bounds || 3200) - 120;
  nx = clamp(nx, -lim, lim); nz = clamp(nz, -lim, lim);
  M.x = nx; M.z = nz;
  const g2 = W ? W.ground(M.x, M.z) : 0;
  if(!Number.isFinite(g2)) { M.y = g; } else {
    if(M.y < g2 - 6 || !Number.isFinite(M.y)){ M.y = g2; ev(M, { k: "recover", why: "terrain" }); }
    else M.y += (g2 - M.y) * Math.min(1, dt * 5);
  }
  // hop (thrusters)
  if(M.hopV || M.hopY > 0){ M.hopV -= 22 * dt; M.hopY += M.hopV * dt; if(M.hopY <= 0){ M.hopY = 0; if(M.hopV < -6){ ev(M, { k: "land" }); aoe(M, W, 18, 70, { knock: 14, kind: "land" }); ev(M, { k: "shake", amp: 1.2 }); } M.hopV = 0; if(M.state === "hop") M.state = "stand"; } }
  // gait + footsteps
  const sp = Math.abs(M.vel);
  if(sp > 0.3){ const before = M.gait; M.gait += sp * dt / SPEC.stride; if(Math.floor(before * 2) !== Math.floor(M.gait * 2)){ M.footN++; const foot = M.footN % 2 ? "L" : "R"; const pf = toWorld(M, [foot === "L" ? 7 : -7, 0, 0]); ev(M, { k: "step", foot, x: pf[0], y: M.y, z: pf[2], pw: Math.min(1, sp / SPEC.run) }); if(sp > 9) aoe(M, W, 9, 25, { knock: 6, kind: "step" }, pf); } }
  if(!busy && !kneel && M.state !== "hop"){
    M.state = M.guard ? "guard" : sp > SPEC.walk * 1.05 ? "run" : sp > 0.4 ? "walk" : "stand";
  }
  M._safe = [M.x, M.z];
}
export function hop(M){
  if(!M.reactorOn || M.state !== "stand" && M.state !== "walk" && M.state !== "run") return "can't jump now";
  if(M.energy < SPEC.hopCost) return "not enough energy"; if(legFactor(M) < 0.5) return "legs too damaged";
  M.energy -= SPEC.hopCost; M.heat += 8; M.hopV = 13; M.state = "hop"; ev(M, { k: "hop" }); return "";
}
export function dodge(M, dir){
  if(!M.reactorOn || M.dodge || M.state === "fallen" || M.state === "kneel" || M.state === "recover") return "can't evade now";
  if(M.energy < SPEC.dodgeCost) return "not enough energy"; if(legFactor(M) < 0.4) return "legs too damaged";
  M.energy -= SPEC.dodgeCost; M.heat += 5;
  const r = [Math.cos(M.yaw), -Math.sin(M.yaw)], s = dir >= 0 ? -1 : 1;   // +dir = to the mech's right (screen right)
  M.dodge = { t: 0, dx: r[0] * s, dz: r[1] * s }; ev(M, { k: "dodge", dir }); return "";
}
export function kneel(M){
  if(M.state === "kneel"){ M.state = "stand"; M.stateT = 0; ev(M, { k: "kneel", on: false }); return ""; }
  if(!M.reactorOn || ["fallen", "recover", "boot", "dormant", "shutdown"].includes(M.state)) return "can't kneel now";
  M.state = "kneel"; M.stateT = 0; M.vel = 0; M.guard = false; ev(M, { k: "kneel", on: true }); return "";
}

/* ------------------------------------------------------------------ AI crew */
export function crewFill(M){
  // one AI per vacant, working station, if AI crew is on (up49: plus the two deck hands)
  if(!M.aiOn) return;
  handsFill(M);
  for(const id of L.ST_IDS){
    const s = M.st[id]; if(s.who) continue; if(ratio(M, L.STATION[id].sec) <= 0) continue;
    let c = M.crew.find(c => !c.station && c.task !== "repair" && !(c.cool > 0));
    if(!c){ if(M.crew.length >= 7) continue; c = newCrew(M); }
    c.station = id; c.task = "toStation"; s.who = { k: "ai", id: c.id, name: c.name, at: M.t, seen: M.t };
    NV.startNav(c.W, M.I, L.STATION[id].room, standPoint(id), {});
  }
}
function newCrew(M){
  const n = M.crew.length, side = n % 2 ? "lfoot" : "rfoot";
  const c = { id: "ai" + n, name: CREW_NAMES[n % CREW_NAMES.length], W: L.makeWalker(side), station: null, task: "idle", think: 0, cool: 0, repairT: 0 };
  M.crew.push(c); return c;
}
export function standPoint(id){ const s = L.STATION[id]; const W = L.makeWalker(s.room); L.sit(W, id); L.stand(W); return W.p; }
/* deck hands (up49): two engineers with no station. They do maintenance rounds between panels and stations, run to
   whatever section takes damage, and brace when the frame is hit. Kept apart from M.crew (the station crew). */
export function handsFill(M){
  M.hands = M.hands || [];
  if(!M.aiOn || M.state === "dormant") return M.hands;
  while(M.hands.length < HAND_NAMES.length){ const n = M.hands.length; M.hands.push({ id: "hand" + n, name: HAND_NAMES[n], W: L.makeWalker(n ? "chestLo" : "hip"), station: null, task: "idle", think: 0, cool: 0, repairT: 0, role: "hand", busyT: 0 }); }
  return M.hands;
}
/* send the nearest free crew member (deck hand first, else an AI from a station) to repair a section. Returns them or null. */
export function dispatchRepair(M, sec, o = {}){
  const pn = L.PANELS.find(p => p.kind === "repair" && p.sec === sec); if(!pn) return null;
  const arm = L.armOfRoom(pn.room); if(arm && M.arms[arm].state !== "docked") return null;
  if([...(M.hands || []), ...M.crew].some(c => c.repairSec === sec && (c.task === "toRepair" || c.task === "repair"))) return [...(M.hands || []), ...M.crew].find(c => c.repairSec === sec && (c.task === "toRepair" || c.task === "repair"));
  const pool = [...(M.hands || []).filter(c => c.task !== "toRepair" && c.task !== "repair"), ...(o.crew ? M.crew.filter(c => c.task !== "toRepair" && c.task !== "repair") : [])];
  for(const c of pool){
    if(c.W.mode === "seat") L.stand(c.W);
    c.repairSec = sec; c.W.nav = null;
    if(NV.startNav(c.W, M.I, pn.room, pn.at, {})){ c.task = "toRepair"; c.busyT = 0; say(M, c.name, o.order ? "On it, heading to the " + L.SEC_NAME[sec] + "." : "Damage in the " + L.SEC_NAME[sec] + ", I'm on it!"); return c; }
    if(c.station){ L.sit(c.W, c.station); }
  }
  return null;
}
export function crewOff(M){
  for(const id of L.ST_IDS){ const w = M.st[id].who; if(w && w.k === "ai") M.st[id].who = null; }
  for(const c of M.crew){ c.station = null; c.task = "idle"; if(c.W.mode === "seat") L.stand(c.W); c.W.nav = null; }
  for(const c of M.hands || []){ c.task = "idle"; c.W.nav = null; }
}
/* AI brains: what each station does on its own; the crew also leave a broken station to repair it */
export function stepCrew(M, dt, W, ctx = {}){
  // combat reactions everyone shares: a big hit makes the whole crew brace for a moment (seen as a crouch)
  const hard = M.recentDmg > 70 || (M.ev.length && M.ev[M.ev.length - 1].k === "fall");
  for(const c of [...M.crew, ...(M.hands || [])]){ if(hard && !(c.braceT > 0) && c.task !== "repair") c.braceT = 1.1; c.braceT = Math.max(0, (c.braceT || 0) - dt); c.panelT = Math.max(0, (c.panelT || 0) - dt); }
  stepHands(M, dt, W, ctx);
  for(const c of M.crew){
    c.cool = Math.max(0, (c.cool || 0) - dt);
    if(c.task === "toStation" || c.task === "toRepair" || c.task === "wander"){
      const r = NV.navTick(c.W, M.I, dt, { teleportOnStuck: true, stuckT: 8 });
      if(r === "done" || r === "fail"){
        if(c.task === "toStation" && c.station){ L.sit(c.W, c.station); c.task = "seated"; say(M, c.name, L.STATION[c.station].short + " station manned."); }
        else if(c.task === "toRepair"){ c.task = "repair"; c.repairT = 3; }
        else c.task = "idle";
        if(r === "fail" && c.task !== "seated" && c.task !== "repair"){ L.rescue(c.W, M.I); c.task = "idle"; }
      }
    } else if(c.task === "repair"){
      c.repairT -= dt; if(c.repairT <= 0){ const got = repair(M, c.repairSec, SEC_MAX[c.repairSec] * 0.3); say(M, c.name, "Patched the " + L.SEC_NAME[c.repairSec] + " (+" + Math.round(got / SEC_MAX[c.repairSec] * 100) + "%)."); ev(M, { k: "repair", sec: c.repairSec, by: c.name });
        c.task = c.station ? "toStation" : "idle"; if(c.station) NV.startNav(c.W, M.I, L.STATION[c.station].room, standPoint(c.station), {}); }
    }
    // a station that lost its AI (player took it, AI switched off) frees the crew member
    if(c.station && (!M.st[c.station].who || M.st[c.station].who.id !== c.id)){ c.station = null; if(c.task === "seated" || c.task === "toStation"){ if(c.W.mode === "seat") L.stand(c.W); c.task = "idle"; c.W.nav = null; } }
    if(c.task === "idle" && !c.W.nav && Math.random() < dt * 0.05){ const rooms = ["hip", "chestLo", "chestUp"]; const r = rooms[Math.floor(Math.random() * rooms.length)]; if(NV.startNav(c.W, M.I, r, L.roomPoint(r), {})) c.task = "wander"; }
    c.think -= dt; if(c.think > 0) continue; c.think = 0.5;
    if(!c.station || c.task !== "seated") continue;
    const id = c.station, st = L.STATION[id], r = ratio(M, st.sec);
    // emergency: our own section is badly hurt and nobody is fixing it
    if(r > 0 && r < 0.35 && !M.crew.some(o => o !== c && o.task !== "seated" && o.repairSec === st.sec && (o.task === "toRepair" || o.task === "repair"))){
      const pn = L.PANELS.find(p => p.kind === "repair" && p.sec === st.sec);
      if(pn && (!L.armOfRoom(pn.room) || M.arms[L.armOfRoom(pn.room)].state === "docked")){
        L.stand(c.W); c.repairSec = st.sec; if(NV.startNav(c.W, M.I, pn.room, pn.at, {})){ c.task = "toRepair"; say(M, c.name, "Leaving " + st.short + " to fix the " + L.SEC_NAME[st.sec] + "!"); continue; } else { L.sit(c.W, id); }
      }
    }
    aiStation(M, id, c, W, ctx);
  }
}
/* deck hands: maintenance rounds (walk to a panel or a console, work it a few seconds), damage response, idling */
const ROUND_PANELS = () => L.PANELS.filter(p => p.kind !== "eject" && p.kind !== "shutdown" && !L.armOfRoom(p.room));
function stepHands(M, dt, W, ctx){
  if(!M.hands || !M.hands.length) return;
  for(const c of M.hands){
    c.cool = Math.max(0, (c.cool || 0) - dt); c.busyT = (c.busyT || 0) + dt;
    if(!M.aiOn){ if(c.W.nav){ NV.navTick(c.W, M.I, dt, { teleportOnStuck: true, stuckT: 8 }); } continue; }
    if(c.task === "toRepair" || c.task === "toPanel" || c.task === "wander"){
      const r = NV.navTick(c.W, M.I, dt, { teleportOnStuck: true, stuckT: 8 });
      if(r === "done" || r === "fail"){
        if(c.task === "toRepair"){ c.task = "repair"; c.repairT = 3; }
        else if(c.task === "toPanel"){ c.task = "panel"; c.panelT = 2.5 + Math.random() * 2.5; c.W.yaw = c.faceYaw != null ? c.faceYaw : c.W.yaw; }
        else c.task = "idle";
        if(r === "fail" && c.task === "idle") L.rescue(c.W, M.I);
      }
    } else if(c.task === "repair"){
      c.repairT -= dt; if(c.repairT <= 0){ const got = repair(M, c.repairSec, SEC_MAX[c.repairSec] * 0.3); say(M, c.name, "Patched the " + L.SEC_NAME[c.repairSec] + " (+" + Math.round(got / SEC_MAX[c.repairSec] * 100) + "%)."); ev(M, { k: "repair", sec: c.repairSec, by: c.name });
        if(ratio(M, c.repairSec) < 0.6){ c.repairT = 3; } else { c.repairSec = null; c.task = "idle"; c.cool = 2; } }
    } else if(c.task === "panel"){ if(!(c.panelT > 0)){ c.task = "idle"; c.cool = 1 + Math.random() * 3; } }
    c.think -= dt; if(c.think > 0) continue; c.think = 0.6;
    if(c.task === "toRepair" || c.task === "repair") continue;
    // damage first: the worst hurt section nobody is fixing
    let worst = null, wr = 0.6; for(const s of SEC){ const r = ratio(M, s); if(r > 0 && r < wr && !L.PANELS.every(p => p.kind !== "repair" || p.sec !== s)){ const taken = [...M.crew, ...M.hands].some(o => o !== c && o.repairSec === s && (o.task === "toRepair" || o.task === "repair")); if(!taken){ wr = r; worst = s; } } }
    if(worst && dispatchOne(M, c, worst)) continue;
    // otherwise rounds: walk to a panel and work it, now and then
    if(c.task === "idle" && !(c.cool > 0) && !c.W.nav){
      const list = ROUND_PANELS(), pn = list[Math.floor(Math.random() * list.length)];
      if(pn && NV.startNav(c.W, M.I, pn.room, standNear(pn), {})){ c.task = "toPanel"; c.faceYaw = faceYaw(pn); c.panel = pn.id; }
    }
  }
}
function dispatchOne(M, c, sec){
  const pn = L.PANELS.find(p => p.kind === "repair" && p.sec === sec); if(!pn) return false;
  const arm = L.armOfRoom(pn.room); if(arm && M.arms[arm].state !== "docked") return false;
  c.W.nav = null; c.repairSec = sec;
  if(NV.startNav(c.W, M.I, pn.room, pn.at, {})){ c.task = "toRepair"; say(M, c.name, "Damage in the " + L.SEC_NAME[sec] + ", I'm on it!"); return true; }
  c.repairSec = null; return false;
}
/* a spot in front of a panel (panels hang on walls) and the yaw that faces it */
function standNear(pn){ const r = L.ROOM[pn.room].box, [x, y, z] = pn.at; const dx = Math.min(x - r[0], r[3] - x), dz = Math.min(z - r[2], r[5] - z);
  if(dx < dz) return [x - r[0] < r[3] - x ? r[0] + 0.8 : r[3] - 0.8, y, z]; return [x, y, z - r[2] < r[5] - z ? r[2] + 0.8 : r[5] - 0.8]; }
function faceYaw(pn){ const r = L.ROOM[pn.room].box, [x, , z] = pn.at; const dx = Math.min(x - r[0], r[3] - x), dz = Math.min(z - r[2], r[5] - z);
  if(dx < dz) return x - r[0] < r[3] - x ? -Math.PI / 2 : Math.PI / 2; return z - r[2] < r[5] - z ? Math.PI : 0; }
/* what a crew member is doing, for the renderer: walk | seat | repair | panel | brace | idle */
export function crewAnim(c){
  if(c.braceT > 0) return "brace";
  if(c.task === "repair") return "repair";
  if(c.task === "panel") return "panel";
  if(c.W.mode === "seat") return "seat";
  if(c.W.mode === "ride") return "idle";
  if(c.W.nav) return "walk";
  return "idle";
}
function aiStation(M, id, c, W, ctx){
  const tf = targetFoe(M, W), tpos = tf ? tf.pos : null, dist = tpos ? Math.hypot(tpos.x - M.x, tpos.z - M.z) : 1e9;
  const engage = M.order === "engage";
  if(id === "commander"){
    if((!M.target || !tf) && W && W.foes().some(e => !e.dead && Math.hypot(e.pos.x - M.x, e.pos.z - M.z) < 200)) pickTarget(M, W, false);
    const foesNear = W ? W.foes().filter(e => !e.dead && Math.hypot(e.pos.x - M.x, e.pos.z - M.z) < 160).length : 0;
    const want = integrity(M) < 0.3 ? "hold" : foesNear ? "engage" : (ctx.ownerOutside ? "follow" : "hold");
    if(want !== M.order && !M._orderLock){ M.order = want; say(M, c.name, "Orders: " + want.toUpperCase() + "."); ev(M, { k: "order", order: want }); }
  } else if(id === "weapons"){
    if(tf && dist < 200 && M.energy > 55 && !canUse(M, "cannon")) use(M, "cannon");
  } else if(id === "reactor"){
    if(!M.reactorOn && !M.boot && ratio(M, "reactor") >= 0.15 && M.state !== "dormant"){ restart(M); say(M, c.name, "Restarting the reactor!"); }
    if(M.heat > 72 && !vent(M)) say(M, c.name, "Venting heat.");
    const mode = ratio(M, "chest") < 0.4 ? "defense" : tf && dist < 160 ? "weapons" : "balanced";
    if(mode !== M.power && !M._powerLock) setPower(M, mode);
  } else if(id === "defense"){
    if(M.recentDmg > 90 && M.energy > 35 && !canUse(M, "shield")){ use(M, "shield"); say(M, c.name, "Shield up!"); }
  } else if(id === "larm" || id === "rarm"){
    const side = id === "larm" ? "L" : "R", A = M.arms[side];
    if(A.state === "docked"){ if(engage && tf && dist < 150 && dist > 30 && M.energy > 60 && !canUse(M, "rocket", side)) use(M, "rocket", { side }); }
    else if((A.state === "dead" || A.state === "wreck") && Math.hypot(A.x - M.x, A.z - M.z) < SPEC.armRetrieve) retrieveArm(M, side);
    else if((A.state === "remote" || A.state === "parked") && !A.ctrl){
      if(engage && tf && A.state === "remote"){ const dx = tpos.x - A.x, dz = tpos.z - A.z, want = Math.atan2(dx, dz), da = wrap(want - A.yaw); A.drive = { mx: clamp(-da * 2, -1, 1), my: Math.hypot(dx, dz) > 10 ? 1 : 0, up: 0 }; if(Math.hypot(dx, dz) < 18) armPunch(M, side); if(A.energy < 30) recallArm(M, side); }
      else recallArm(M, side);
    }
  } else if(id === "pilot"){
    if(ctx.pilotOverride) return;
    // AI pilot: hold, follow the owner, or engage the target
    let mx = 0, my = 0;
    if(engage && tf && M.reactorOn){
      const want = Math.atan2(tpos.x - M.x, tpos.z - M.z), da = wrap(want - M.yaw);
      mx = clamp(-da * 1.8, -1, 1); my = dist > 24 ? (Math.abs(da) < 0.6 ? 1 : 0.2) : 0;
      if(dist < 26 && Math.abs(da) < 0.5 && !M.atk){ attack(M, Math.random() < 0.35 ? "heavy" : "light"); }
    } else if(M.order === "follow" && ctx.ownerPos){
      const dx = ctx.ownerPos[0] - M.x, dz = ctx.ownerPos[2] - M.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), da = wrap(want - M.yaw);
      if(d > 40){ mx = clamp(-da * 1.8, -1, 1); my = Math.abs(da) < 0.8 ? 1 : 0.15; }
    }
    M.drive = { mx, my, run: false };
  }
}

/* ------------------------------------------------------------------ safe reset / recovery */
export function safeReset(M, at, opts = {}){
  if(M.resetCd > 0 && !opts.force) return "reset is cooling down";
  if(at){ M.x = at[0]; M.z = at[1]; M.yaw = at[2] || 0; }
  M.vel = 0; M.turnV = 0; M.hopY = 0; M.hopV = 0; M.dodge = null; M.atk = null; M.beam = null; M.slam = null; M.guard = false; M.odT = 0; M.vulnT = 0; M.overheatT = 0; M.heat = 0;
  for(const s of SEC) M.hp[s] = Math.max(M.hp[s], SEC_MAX[s] * 0.4);
  for(const s of ["L", "R"]){ const A = M.arms[s]; const id = A.id; Object.assign(A, mkArm(M.owner, s)); A.id = id; }
  M.I = L.makeInterior();
  if(M.state !== "dormant"){ M.state = "stand"; M.reactorOn = true; M.boot = null; }
  for(const c of M.crew){ c.W.nav = null; if(c.station){ L.sit(c.W, c.station); c.task = "seated"; } else { c.W = L.makeWalker("hip"); c.task = "idle"; } }
  M.alerts = []; M.resetCd = 20; ev(M, { k: "reset" });
  return "";
}
/* duplicate / ghost limb guard: rebuild arm ids and remove any stale world entity ids not in this mech */
export function auditLimbs(M, worldIds){
  M.arms.L.id = M.owner + ":L"; M.arms.R.id = M.owner + ":R";
  const live = new Set(worldLimbs(M).map(l => l.id)), drop = [];
  const seen = new Set();
  for(const id of worldIds || []){ if(!live.has(id) || seen.has(id)) drop.push(id); seen.add(id); }
  return drop;
}

/* ------------------------------------------------------------------ save (own profile key, nothing else touched) */
export function saveData(M, extra = {}){
  return { v: VERSION, x: Math.round(M.x * 10) / 10, z: Math.round(M.z * 10) / 10, yaw: Math.round(M.yaw * 1000) / 1000,
    hp: Object.fromEntries(SEC.map(s => [s, Math.round(ratio(M, s) * 1000) / 1000])), aiOn: !!M.aiOn, power: M.power, ...extra };
}
export function sanitizeSave(d){
  const o = d && typeof d === "object" ? d : {};
  const hp = {}; for(const s of SEC){ const r = o.hp && Number.isFinite(+o.hp[s]) ? clamp(+o.hp[s], 0, 1) : 1; hp[s] = r; }
  return { v: VERSION, unlocked: !!o.unlocked, seals: Array.isArray(o.seals) ? o.seals.filter(x => typeof x === "string").slice(0, 8) : [], deployed: !!o.deployed,
    x: num(o.x, NaN), z: num(o.z, NaN), yaw: num(o.yaw, 0), hp, aiOn: o.aiOn !== false, power: POWER_MODES[o.power] ? o.power : "balanced", ever: !!o.ever, view: o.view === "ext" ? "ext" : "cock" };
}
export function applySave(M, d){
  const s = sanitizeSave(d);
  if(Number.isFinite(s.x) && Number.isFinite(s.z)){ M.x = s.x; M.z = s.z; M.yaw = s.yaw; }
  for(const k of SEC) M.hp[k] = Math.max(SEC_MAX[k] * 0.15, s.hp[k] * SEC_MAX[k]);
  M.aiOn = s.aiOn; M.power = s.power; return s;
}

/* ------------------------------------------------------------------ network: compact state (owner -> everyone) */
const SC = Object.fromEntries(STATES.map((s, i) => [s, i]));
const AS = ["docked", "flying", "remote", "returning", "falling", "parked", "dead", "wreck"];
const r1 = v => Math.round(v * 10) / 10;
export function encode(M){
  const o = { v: 1, p: [r1(M.x), r1(M.y + M.hopY), r1(M.z), Math.round(M.yaw * 1000) / 1000], s: SC[M.state] | 0, g: Math.round((M.gait % 1) * 100), vl: r1(M.vel),
    h: SEC.map(s => Math.round(ratio(M, s) * 100)), e: Math.round(M.energy), ht: Math.round(M.heat),
    f: (M.shieldT > 0 ? 1 : 0) | (M.odT > 0 ? 2 : 0) | (M.vulnT > 0 ? 4 : 0) | (M.guard ? 8 : 0) | (M.reactorOn ? 16 : 0) | (M.overheatT > 0 ? 32 : 0) | (M.beam && M.beam.t > M.beam.charge ? 64 : 0) | (M.beam ? 128 : 0),
    a: ["L", "R"].map(s => { const A = M.arms[s]; return A.state === "docked" ? [0] : [AS.indexOf(A.state), r1(A.x), r1(A.y), r1(A.z), Math.round(A.yaw * 100) / 100, Math.round(A.energy)]; }),
    st: L.ST_IDS.map(id => { const w = M.st[id].who; return w ? (w.k === "ai" ? "@" + w.name : w.id) : ""; }),
    el: L.ELEVS.map(e => r1(M.I.elevs[e.id].y)), at: M.atk ? M.atk.kind[0] + (M.atk.arm || "") : "", ev: M.ev.filter(e => /^(abil|impact|aoe|armLaunch|armDock|fall|step|hit|shake)$/.test(e.k)).slice(-6).map(e => ({ n: e.n, k: e.k, id: e.id || e.kind || e.sec || "", s: e.side || e.foot || e.arm || "", x: e.x != null ? r1(e.x) : undefined, z: e.z != null ? r1(e.z) : undefined, r: e.r })) };
  return o;
}
export function decode(o){
  if(!o || typeof o !== "object" || o.v !== 1 || !Array.isArray(o.p) || o.p.length < 4 || !o.p.every(Number.isFinite)) return null;
  const st = {}; L.ST_IDS.forEach((id, i) => { const v = Array.isArray(o.st) ? String(o.st[i] || "").slice(0, 80) : ""; st[id] = v; });
  const arms = {}; ["L", "R"].forEach((s, i) => { const a = Array.isArray(o.a) && Array.isArray(o.a[i]) ? o.a[i] : [0]; arms[s] = a[0] ? { state: AS[a[0] | 0] || "parked", x: +a[1] || 0, y: +a[2] || 0, z: +a[3] || 0, yaw: +a[4] || 0, energy: +a[5] || 0 } : { state: "docked" }; });
  const h = {}; SEC.forEach((s, i) => { h[s] = clamp((Array.isArray(o.h) ? +o.h[i] : 100) / 100, 0, 1) || 0; });
  return { x: o.p[0], y: o.p[1], z: o.p[2], yaw: o.p[3], state: STATES[o.s | 0] || "stand", gait: (+o.g || 0) / 100, vel: +o.vl || 0, h, energy: +o.e || 0, heat: +o.ht || 0,
    shield: !!(o.f & 1), od: !!(o.f & 2), vuln: !!(o.f & 4), guard: !!(o.f & 8), on: !!(o.f & 16), hot: !!(o.f & 32), beam: !!(o.f & 64), charge: !!(o.f & 128), arms, st,
    el: Array.isArray(o.el) ? o.el.map(Number) : [], atk: String(o.at || ""), ev: Array.isArray(o.ev) ? o.ev.slice(0, 8) : [] };
}
/* crew -> owner: a remote crew member's position inside and what they ask for */
export function encodeCrew(c){ return { m: String(c.m || ""), st: String(c.st || ""), w: (c.w || []).map(r1), rm: String(c.rm || ""), d: c.d ? [r1(c.d.mx || 0), r1(c.d.my || 0), c.d.run ? 1 : 0, r1(c.d.up || 0)] : [0, 0, 0, 0], q: Array.isArray(c.q) ? c.q.slice(-4) : [], call: c.call || null }; }
export function decodeCrew(o){
  if(!o || typeof o !== "object" || typeof o.m !== "string") return null;
  const d = Array.isArray(o.d) ? o.d : [];
  return { m: o.m.slice(0, 80), st: L.STATION[o.st] ? o.st : "", w: Array.isArray(o.w) ? o.w.slice(0, 4).map(Number) : null, rm: L.ROOM[o.rm] ? o.rm : "",
    d: { mx: clamp(+d[0] || 0, -1, 1), my: clamp(+d[1] || 0, -1, 1), run: !!d[2], up: clamp(+d[3] || 0, -1, 1) },
    q: Array.isArray(o.q) ? o.q.filter(x => Array.isArray(x) && Number.isFinite(+x[0])).slice(-4).map(x => [+x[0], String(x[1] || "").slice(0, 16), String(x[2] || "").slice(0, 16)]) : [],
    call: Array.isArray(o.call) && L.ELEV[o.call[0]] ? [o.call[0], o.call[1] | 0, +o.call[2] || 0] : null };
}
/* owner side: apply one remote crew member's message (station claim, controls, commands). seen[pid] dedupes commands. */
export function applyCrew(M, pid, name, c, seen, W){
  if(!c || c.m !== M.owner) { leaveStation(M, pid); return; }
  const mine = stationOf(M, pid);
  if(c.st && c.st !== mine){ takeStation(M, c.st, { k: "pl", id: pid, name }); }
  else if(!c.st && mine) leaveStation(M, pid);
  const now = stationOf(M, pid); if(now) M.st[now].who.seen = M.t;
  if(c.call){ const k = "call:" + pid; if((seen[k] || 0) < c.call[2]){ seen[k] = c.call[2]; L.callElev(M.I, c.call[0], c.call[1]); } }
  if(now === "pilot") M.drive = { mx: c.d.mx, my: c.d.my, run: c.d.run };
  if(now === "larm" || now === "rarm"){ const side = now === "larm" ? "L" : "R"; armDrive(M, side, c.d); M.arms[side].ctrl = pid; }
  for(const q of c.q){ const k = "q:" + pid; if((seen[k] || 0) >= q[0]) continue; seen[k] = q[0]; runCommand(M, pid, q[1], q[2], W); }
}
/* one named command from any station holder (local player, remote crew, tests) */
export function runCommand(M, pid, cmd, arg, W){
  const mine = stationOf(M, pid); if(!mine) return "not at a station";
  if(ABIL[cmd]){ const side = arg === "L" || arg === "R" ? arg : (mine === "larm" ? "L" : mine === "rarm" ? "R" : ABIL[cmd].st === "arm" ? pickArm(M) : null); const owner = abilityStation(cmd, side || "R"); if(!mayRun(M, pid, owner)) return "that station is crewed by another player"; return use(M, cmd, { side }); }
  const armSt = s => s === "L" ? "larm" : "rarm";
  const side = arg === "L" || arg === "R" ? arg : (mine === "larm" ? "L" : mine === "rarm" ? "R" : null);
  switch(cmd){
    case "light": case "heavy": case "kick": return mayRun(M, pid, "pilot") ? (attack(M, cmd) ? "" : "busy") : "not the pilot";
    case "hop": return mayRun(M, pid, "pilot") ? hop(M) : "not the pilot";
    case "dodge": return mayRun(M, pid, "pilot") ? dodge(M, +arg || 1) : "not the pilot";
    case "kneel": return mayRun(M, pid, "pilot") ? kneel(M) : "not the pilot";
    case "vent": return mayRun(M, pid, "reactor") ? vent(M) : "reactor is crewed";
    case "restart": return mayRun(M, pid, "reactor") ? (restart(M) ? "" : "can't restart") : "reactor is crewed";
    case "power": return mayRun(M, pid, "reactor") ? (setPower(M, arg) ? "" : "unknown mode") : "reactor is crewed";
    case "target": if(!mayRun(M, pid, "commander") && mine !== "weapons" && mine !== "pilot") return "no targeting here"; return W ? (pickTarget(M, W, arg === "next") ? "" : "no target") : "";
    case "order": if(!mayRun(M, pid, "commander")) return "commander only"; M.order = ORDERS.includes(arg) ? arg : ORDERS[(ORDERS.indexOf(M.order) + 1) % 3]; M._orderLock = true; ev(M, { k: "order", order: M.order }); return "";
    case "ai": if(!mayRun(M, pid, "commander")) return "commander only"; M.aiOn = arg === "on" ? true : arg === "off" ? false : !M.aiOn; if(!M.aiOn) crewOff(M); ev(M, { k: "aiToggle", on: M.aiOn }); return "";
    case "recall": if(!side) return "which arm?"; if(!mayRun(M, pid, armSt(side))) return "that arm is crewed"; return recallArm(M, side);
    case "retrieve": if(!side) return "which arm?"; if(!mayRun(M, pid, armSt(side))) return "that arm is crewed"; return retrieveArm(M, side);
    case "detach": if(!side) return "which arm?"; if(!mayRun(M, pid, armSt(side))) return "that arm is crewed"; return detachArm(M, side) ? "" : "arm not docked";
    case "punch": if(!side || !mayRun(M, pid, armSt(side))) return "no arm control"; return armPunch(M, side) ? "" : "can't punch";
    case "grab": if(!side || !mayRun(M, pid, armSt(side))) return "no arm control"; return armGrab(M, side, W) ? "" : "nothing to grab";
  }
  return "unknown command";
}
