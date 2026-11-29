/* colossus_int.js (up51): what the decks DO. Pure logic on top of colossus_lay.js / colossus_core.js, no three.js, no DOM.
   - every deck terminal (colossus_decks.js XPANELS) has a real function: heal, rest, repair, scan, plot a course, vent,
     balance pressure, change frame mode, run a drill, read your gear, load supplies...
   - timed jobs (a repair bench takes a few seconds, AI crew nearby make it faster), interrupted if you walk away
   - lockdowns: a heavy hit to a section seals that deck's room doors; every sealed door is also an override point
     (a 4 s job) and the seal lifts by itself after LOCK.max seconds: nobody is ever trapped
   - damage-coupled interior effects (which rooms flicker, steam, spark, which deck sounds the alarm)
   - the deck map data (decks, rooms, where you are, lifts, damage, lockdown) and walking directions between rooms
   - per-room visibility (only the rooms around you are drawn) */
import * as L from "./colossus_lay.js?v=up52";
import * as C from "./colossus_core.js?v=up52";
import * as D from "./colossus_decks.js?v=up52";

export const LOCK = { at: 0.35, max: 40, cd: 120, override: 4 };
export const SEC_DECK = { head: "cmd", reactor: "eng", chest: "ops", lleg: "lower", rleg: "lower", larm: null, rarm: null };
/* frame modes ("transformation controls"): built from the existing power modes + kneel + guard, so the core needs nothing new */
export const STANCES = {
  balanced: { name: "Balanced", power: "balanced", kneel: false, guard: false, desc: "standard frame" },
  assault: { name: "Assault", power: "weapons", kneel: false, guard: false, desc: "+25% damage, a little slower" },
  siege: { name: "Siege", power: "weapons", kneel: true, guard: false, desc: "kneels and braces: +25% damage, no walking" },
  bulwark: { name: "Bulwark", power: "defense", kneel: false, guard: true, desc: "guard up: -25% damage taken" },
  sprint: { name: "Sprint", power: "mobility", kneel: false, guard: false, desc: "+25% speed" }
};
export const STANCE_IDS = Object.keys(STANCES);
export const JOB_T = { actuator: 5, workshop: 6, armbay: 5, rest: 5, sleep: 8, galley: 3, aux: 4, lockdown: LOCK.override };
export const DRILL = { len: 30, pads: 6 };

export function deckRooms(deck){ const d = D.DECKS.find(x => x.id === deck); return d ? d.rooms : []; }
export function deckOf(room){ return D.ROOM_DECK[room] || null; }
export function infoOf(room){ return D.INFO[room] || null; }

/* ------------------------------------------------------------------ state (per runtime: never saved, never sent) */
export function makeSys(){
  return { job: null, lock: null, lockCd: 0, lastH: null, wp: null, scan: null, drill: null, med: 0, rest: 0, fed: 0,
    rations: 0, parts: 2, kits: 0, cargo: 6, stance: "balanced", startup: null, music: false, say: [], t: 0, ann: {} };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function say(S, who, text){ S.say.push({ who, text }); if(S.say.length > 8) S.say.shift(); }

/* ------------------------------------------------------------------ frame modes */
export function setStance(M, S, id){
  const st = STANCES[id]; if(!st || !M) return "no such mode";
  if(st.kneel && (!M.reactorOn || ["fallen", "recover", "boot", "dormant", "shutdown"].includes(M.state))) return "the frame must be standing with the reactor on";
  C.setPower(M, st.power); M._powerLock = true;
  if(st.kneel && M.state !== "kneel") C.kneel(M);
  if(!st.kneel && M.state === "kneel") C.kneel(M);
  M.guard = !!st.guard; M.guardHeld = !!st.guard;
  S.stance = id; return "";
}
export function nextStance(S){ return STANCE_IDS[(STANCE_IDS.indexOf(S.stance) + 1) % STANCE_IDS.length]; }

/* ------------------------------------------------------------------ lockdowns */
export function deckDoors(deck){
  const rooms = new Set((D.DECKS.find(d => d.id === deck) || { rooms: [] }).rooms);
  return L.DOORS.filter(d => d.kind === "door" && d.id.startsWith("dkd_") && (rooms.has(d.a) && rooms.has(d.b))).map(d => d.id);
}
export function startLock(S, I, deck, why){
  if(!deck || S.lock || S.lockCd > 0) return false;
  const doors = deckDoors(deck); if(!doors.length) return false;
  for(const id of doors){ const s = I.doors[id]; if(s && !s.lock){ s.lock = "LOCKDOWN"; s._lk = 1; } }
  S.lock = { deck, doors, t: 0, why: why || "hull breach" }; S.lockCd = LOCK.cd;
  say(S, "TETSUGAMI", "LOCKDOWN · " + D.LEVEL[deck].name + " sealed (" + S.lock.why + "). Override at any sealed door, or wait " + LOCK.max + " s.");
  return true;
}
export function endLock(S, I, how){
  if(!S.lock) return false;
  for(const id of S.lock.doors){ const s = I.doors[id]; if(s && s._lk){ if(s.lock === "LOCKDOWN") s.lock = ""; delete s._lk; } }
  say(S, "TETSUGAMI", "Lockdown lifted · " + D.LEVEL[S.lock.deck].name + (how ? " (" + how + ")" : "")); S.lock = null; return true;
}

/* ------------------------------------------------------------------ the frame tick: lockdown triggers, timers, jobs */
/* ctx: { P (player), W (your walker), aboard, room, crewNear (count of crew working in your room), atHangar,
        boost (up52, colossus_crew.js bonus(): jobMul, healMul, scanMul, drillAdd from crew working in your room) } */
export function step(S, M, dt, ctx = {}){
  S.t += dt; if(S.lockCd > 0) S.lockCd -= dt;
  const P = ctx.P, I = M ? M.I : ctx.I;
  // a section that drops below LOCK.at (from above) while you are aboard seals its deck
  if(M){
    const h = C.ratios(M);
    if(S.lastH && ctx.aboard){ for(const s of C.SEC){ if(S.lastH[s] >= LOCK.at && h[s] < LOCK.at && h[s] > 0){ if(startLock(S, M.I, SEC_DECK[s], L.SEC_NAME[s].split(" ·")[0] + " breach")) break; } } }
    S.lastH = h;
    // announcements (once per drop below a band, again after it recovers)
    for(const s of C.SEC){ const band = h[s] <= 0 ? 3 : h[s] < 0.25 ? 2 : h[s] < 0.5 ? 1 : 0, k = "s:" + s, was = S.ann[k] || 0;
      if(band > was && ctx.aboard){ const nm = L.SEC_NAME[s].split(" ·")[0], dk = SEC_DECK[s] ? D.LEVEL[SEC_DECK[s]].name : nm;
        say(S, "TETSUGAMI", band === 3 ? nm + " DESTROYED · " + dk + " systems down" : band === 2 ? nm + " critical · damage control to " + dk : nm + " damaged · " + dk + " on emergency lighting"); }
      S.ann[k] = band; }
    // the auxiliary generator keeps the lifts up while the reactor is down
    if(M.I) M.I.aux = !!S.aux;
  }
  if(S.lock && I){ S.lock.t += dt; if(S.lock.t >= LOCK.max) endLock(S, I, "timed release"); }
  // timed jobs: walk more than 2.2 m away from where you started and the job stops
  const J = S.job;
  if(J){
    if(ctx.W && J.at && Math.hypot(ctx.W.p[0] - J.at[0], ctx.W.p[2] - J.at[2]) > 2.2){ S.job = null; say(S, "TETSUGAMI", J.name + " interrupted."); }
    else { J.t += dt * (1 + 0.5 * Math.min(2, ctx.crewNear || 0)) * ((ctx.boost && ctx.boost.jobMul) || 1); if(J.t >= J.len){ S.job = null; finish(S, M, J, ctx); } }
  }
  // healing over time: medbay, a ration
  if(P && Number.isFinite(P.hp) && Number.isFinite(P.maxHp) && P.maxHp > 0){
    if(S.med > 0){ if(ctx.room !== "dk_med"){ S.med = 0; } else { S.med -= dt; P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.08 * ((ctx.boost && ctx.boost.healMul) || 1) * dt); if(P.hp >= P.maxHp && S.med > 0.5){ S.med = 0; say(S, "Medbay", "Fully healed."); } } }
    if(S.fed > 0){ S.fed -= dt; P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.035 * dt); }
    if(S.rest > 0){ S.rest -= dt; P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.01 * dt); if(Number.isFinite(P.chakra) && Number.isFinite(P.maxChakra)) P.chakra = Math.min(P.maxChakra, P.chakra + P.maxChakra * 0.01 * dt); }
  }
  if(S.scan){ S.scan.t -= dt; if(S.scan.t <= 0) S.scan = null; }
  // the drill: reach the lit pad before the clock runs out
  const R = S.drill;
  if(R){ R.t -= dt; if(ctx.W && ctx.room === "dk_train"){ const p = R.pads[R.cur]; if(Math.hypot(ctx.W.p[0] - p[0], ctx.W.p[2] - p[2]) < 0.75){ R.score++; R.cur = (R.cur + 1 + Math.floor(R.rnd() * (R.pads.length - 1))) % R.pads.length; } }
    if(R.t <= 0 || ctx.room !== "dk_train"){ const best = Math.max(R.best || 0, R.score); say(S, "Drill", "Time! " + R.score + " pads" + (R.score > (R.best || 0) ? " · new best" : " · best " + best)); S.drillBest = best; S.drill = null; } }
  if(S.startup){ S.startup.t += dt; if(S.startup.t > 6) S.startup = null; }
  return S;
}
function hasHp(P){ return P && Number.isFinite(P.hp) && Number.isFinite(P.maxHp) && P.maxHp > 0; }
function worstSec(M, list){ let w = null, wv = 2; for(const s of list || C.SEC){ const v = C.ratio(M, s); if(v < wv){ wv = v; w = s; } } return [w, wv]; }
function finish(S, M, J, ctx){
  const P = ctx.P;
  if(J.kind === "workshop" && M){ const [s, v] = worstSec(M); if(v >= 1){ say(S, "Workshop", "Nothing to fix: every section is at full strength."); return; }
    const k = S.parts > 0 ? 0.3 : 0.15; if(S.parts > 0) S.parts--; const got = C.repair(M, s, C.SEC_MAX[s] * k + (S.kits > 0 ? C.SEC_MAX[s] * 0.1 : 0)); if(S.kits > 0) S.kits--;
    say(S, "Workshop", "Rebuilt " + L.SEC_NAME[s].split(" ·")[0] + " +" + Math.round(got / C.SEC_MAX[s] * 100) + "% · spare parts left " + S.parts); }
  else if(J.kind === "actuator" && M){ let tot = 0; for(const s of ["lleg", "rleg"]) tot += C.repair(M, s, C.SEC_MAX[s] * 0.15); if(M.state === "fallen") M.fallT = Math.min(M.fallT || 0, 0.3);
    say(S, "Heavy Machinery", tot > 0 ? "Leg actuators serviced: both legs +15%." : "Leg actuators are in perfect shape."); }
  else if(J.kind === "armbay" && M){ let tot = 0; for(const s of ["larm", "rarm"]) tot += C.repair(M, s, C.SEC_MAX[s] * 0.25); say(S, "Repair Station", tot > 0 ? "Arm bays repaired: both arms +25%." : "Both arms are at full strength."); }
  else if(J.kind === "rest" || J.kind === "sleep"){ const k = J.kind === "sleep" ? 1 : 0.35;
    if(hasHp(P)) P.hp = Math.min(P.maxHp, P.hp + P.maxHp * k);
    if(P && Number.isFinite(P.chakra) && Number.isFinite(P.maxChakra)) P.chakra = Math.min(P.maxChakra, P.chakra + P.maxChakra * k);
    if(P && Number.isFinite(P.stamina) && Number.isFinite(P.maxStamina)) P.stamina = P.maxStamina;
    S.rest = 90; say(S, "Quarters", J.kind === "sleep" ? "You sleep a few minutes: fully rested (slow regen for 90 s)." : "A short rest: +35% health and chakra (slow regen for 90 s)."); }
  else if(J.kind === "galley"){ S.rations = Math.min(3, S.rations + 1); say(S, "Galley", "Ration ready (" + S.rations + "/3). Eat it in the mess hall."); }
  else if(J.kind === "aux" && M){ S.aux = true; if(!M.reactorOn && C.ratio(M, "reactor") > 0.15 && C.restart(M)) say(S, "Aux Power", "Generator online · reactor jump-started."); else say(S, "Aux Power", "Generator online · lifts on backup power."); }
  else if(J.kind === "lockdown"){ if(endLock(S, M ? M.I : ctx.I, "manual override")) J.ok = true; }
}
export function startJob(S, kind, name, W){ return job(S, kind, name, W); }
function job(S, kind, name, W){ if(S.job) return "busy with " + S.job.name; S.job = { kind, name, t: 0, len: JOB_T[kind] || 4, at: W ? [...W.p] : null }; return ""; }

/* ------------------------------------------------------------------ using a deck terminal
   ctx: { P, W, prof, atHangar, foes:[{x,z,boss}], pose:{x,z,yaw}, site:[x,z], crewNear, setPaint, leave, crew:[names] }
   returns { ok, text, act } (act: "map" | "paint" | "leave" | "diag" | "gear" | "record" | "") */
export function use(S, M, p, ctx = {}){
  const W = ctx.W, P = ctx.P, r = (ok, text, act) => ({ ok, text, act: act || "" });
  const need = () => r(false, "Only the owner's crew can use this from your side.");
  switch(p.kind){
    case "deckmap": return r(true, D.LEVEL[deckOf(p.room)] ? D.LEVEL[deckOf(p.room)].name + " · deck map" : "Deck map", "map");
    case "actuator": if(!M) return need(); { const why = job(S, "actuator", "Leg actuator service", W); return r(!why, why || "Servicing leg actuators… (" + JOB_T.actuator + " s)"); }
    case "aux": if(!M) return need(); if(S.aux){ S.aux = false; return r(true, "Auxiliary generator off."); } { const why = job(S, "aux", "Generator start", W); return r(!why, why || "Spinning up the auxiliary generator… (" + JOB_T.aux + " s)"); }
    case "coolant": if(!M) return need(); if((S.coolCd || 0) > S.t) return r(false, "Coolant lines refilling (" + Math.ceil(S.coolCd - S.t) + " s)");
      if(M.energy < 20) return r(false, "Not enough energy for a purge (20)."); M.energy -= 20; M.heat = 0; S.coolCd = S.t + 45; return r(true, "Coolant purged · heat 0 · energy -20");
    case "escape": return r(true, "Escape pod away!", "leave");
    case "wash": if(hasHp(P)) P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.1); for(const k of ["burn", "burnT", "poison", "poisonT", "bleed", "bleedT"]) if(P && P[k]) P[k] = 0; return r(true, "Washed up: burns, poison and bleeding cleared, +10% health.");
    case "locker": return r(true, "Your locker · paint schemes", "paint");
    case "rest": case "sleep": { const why = job(S, p.kind, p.kind === "sleep" ? "Sleep" : "Rest", W); return r(!why, why || (p.kind === "sleep" ? "You lie down… (" + JOB_T.sleep + " s)" : "Resting… (" + JOB_T.rest + " s)")); }
    case "galley": if(S.rations >= 3) return r(false, "The ration shelf is full (3/3)."); { const why = job(S, "galley", "Cooking", W); return r(!why, why || "Cooking a ration… (" + Math.round(JOB_T.galley / ((ctx.boost && ctx.boost.jobMul) || 1) * 10) / 10 + " s)" + crewTag(ctx)); }
    case "mess": if(S.rations <= 0) return r(false, "No rations: cook one in the kitchen first."); S.rations--; S.fed = 12; return r(true, "You eat: +40% health over 12 s (" + S.rations + " rations left).");
    case "lounge": S.music = !S.music; return r(true, "Service record" + (S.music ? " · music on" : " · music off"), "record");
    case "boiler": if(!M) return need(); { const why = C.vent(M); return r(!why, why ? "Steam vent: " + why : "Steam vented · heat -45"); }
    case "pressure": if(!M) return need(); if(M.heat > 55){ M.heat = Math.max(0, M.heat - 15); M.energy = Math.min(C.SPEC.eMax, M.energy + 5); return r(true, "Pressure balanced · heat -15, energy +5"); }
      return r(true, "Pressure nominal · heat " + Math.round(M.heat) + "% · energy " + Math.round(M.energy));
    case "engine": if(!M) return need(); { const id = S.stance === "sprint" ? "balanced" : "sprint", why = setStance(M, S, id); return r(!why, why || "Drive train: " + STANCES[id].name.toUpperCase()); }
    case "powerctl": if(!M) return need(); { const modes = Object.keys(C.POWER_MODES), nx = modes[(modes.indexOf(M.power) + 1) % modes.length]; C.setPower(M, nx); M._powerLock = true; return r(true, "Power routed: " + nx.toUpperCase()); }
    case "workshop": if(!M) return need(); { const why = job(S, "workshop", "Workshop repair", W); return r(!why, why || "Rebuilding the most damaged section… (" + JOB_T.workshop + " s" + (ctx.crewNear ? ", crew helping" : "") + ")"); }
    case "medbed": if(!hasHp(P)) return r(false, "The bed hums, but there is nothing to treat."); if(P.hp >= P.maxHp) return r(true, "Treatment bed: you are already at full health."); S.med = 12; return r(true, "On the treatment bed: healing while you stay in the medbay." + crewTag(ctx));
    case "armory": if(M){ for(const k of ["rocket", "cannon", "burst"]) if(M.cd[k] != null) M.cd[k] = Math.min(M.cd[k], 1); } return r(true, "Armory · your gear" + (M ? " · launchers reloaded" : ""), "gear");
    case "drill": if(S.drill) return r(false, "Drill running: " + Math.ceil(S.drill.t) + " s left");
      { let seed = Math.floor((S.t * 1000) % 2147483647) || 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; S.drill = { t: DRILL.len + ((ctx.boost && ctx.boost.drillAdd) || 0), score: 0, cur: 0, pads: drillPads(), rnd, best: S.drillBest || 0 }; }
      return r(true, "Combat drill: run to each lit pad · " + Math.round(S.drill.t) + " s" + crewTag(ctx));
    case "equip": if(S.kits >= 3) return r(false, "You carry 3 repair kits already."); S.kits++; return r(true, "Repair kit taken (" + S.kits + "/3): the next workshop or arm bay job repairs more.");
    case "armbay": if(!M) return need(); { const why = job(S, "armbay", "Arm bay repair", W); return r(!why, why || "Repairing both arm bays… (" + JOB_T.armbay + " s)"); }
    case "mission": return r(true, setWaypoint(S, ctx));
    case "comms": return r(true, "Comms · " + (ctx.crew && ctx.crew.length ? ctx.crew.join(" · ") : "no crew aboard") + (ctx.allies ? " · " + ctx.allies + " allies in range" : ""));
    case "radar": { const f = scan(S, ctx), rng = scanRange(ctx); return r(true, "Long-range scan: " + (f.length ? f.length + " contacts · nearest " + f[0].d + " m " + f[0].dir : "no contacts within " + rng + " m") + crewTag(ctx)); }
    case "nav": if(!M) return need(); if(!S.wp) S.wp = { x: ctx.site ? ctx.site[0] : 0, z: ctx.site ? ctx.site[1] : 0, name: "the hangar" };
      if(!M.reactorOn) return r(false, "Course plotted to " + S.wp.name + " · start the reactor to engage the autopilot");
      C.setAuto(M, S.wp.x, S.wp.z, { why: S.wp.name === "the hangar" ? "hangar" : "nav", r: 24 }); if(M.auto) M.auto.manual = true; return r(true, "Autopilot engaged → " + S.wp.name + " · take the controls to cancel");
    case "cargo": if(ctx.atHangar){ S.cargo = 6; } if(S.parts >= 5) return r(false, "You carry 5 spare parts already."); if(S.cargo <= 0) return r(false, "Cargo bay empty: it restocks at the hangar.");
      { const n = Math.min(2, S.cargo, 5 - S.parts); S.cargo -= n; S.parts += n; return r(true, "Loaded " + n + " spare parts (" + S.parts + "/5) · cargo left " + S.cargo); }
    case "transform": if(!M) return need(); { const id = nextStance(S), why = setStance(M, S, id); return r(!why, why ? "Frame mode: " + why : "Frame mode: " + STANCES[id].name.toUpperCase() + " · " + STANCES[id].desc); }
    case "diag": return r(true, M ? diagText(M) : "Diagnostics need the owner's frame", "diag");
    case "reactorMon": if(!M) return need(); return r(true, "Reactor " + (M.reactorOn ? "ONLINE" : "OFFLINE") + " · heat " + Math.round(M.heat) + "% · energy " + Math.round(M.energy) + " · " + M.power.toUpperCase());
  }
  return null;
}
export function drillPads(){ const b = L.ROOM.dk_train.box, y = b[1], out = [];
  for(const [u, v] of [[0.18, 0.2], [0.5, 0.15], [0.82, 0.2], [0.2, 0.62], [0.55, 0.55], [0.84, 0.66]]) out.push([b[0] + (b[3] - b[0]) * u, y, b[2] + (b[5] - b[2]) * v]);
  return out.slice(0, DRILL.pads); }
export function diagText(M){
  const h = C.ratios(M), bad = C.SEC.filter(s => h[s] < 1).sort((a, b) => h[a] - h[b]);
  if(!bad.length) return "All sections at 100% · no damage";
  const s = bad[0], where = { head: "Command Deck", chest: "Workshop (Engineering)", reactor: "Workshop / Reactor Hall", larm: "Repair Station (Operations)", rarm: "Repair Station (Operations)", lleg: "Heavy Machinery (Lower)", rleg: "Heavy Machinery (Lower)" }[s];
  return bad.slice(0, 3).map(x => L.SEC_NAME[x].split(" ·")[0] + " " + Math.round(h[x] * 100) + "%").join(" · ") + " → repair at " + where;
}
const DIRS = ["ahead", "ahead-right", "right", "behind-right", "behind", "behind-left", "left", "ahead-left"];
export function bearing(pose, x, z){ const a = Math.atan2(x - pose.x, z - pose.z) - pose.yaw; const k = ((Math.round(-a / (Math.PI / 4)) % 8) + 8) % 8; return DIRS[k]; }
/* up52: crew working in the room you are in (ctx.boost from colossus_crew.js) */
export const SCAN_R = 900;
export function scanRange(ctx){ return Math.round(SCAN_R * ((ctx && ctx.boost && ctx.boost.scanMul) || 1)); }
function crewTag(ctx){ const b = ctx && ctx.boost; return b && b.n && b.text ? " · " + b.names.slice(0, 2).join(" & ") + " helping: " + b.text : ""; }
export function scan(S, ctx){
  const pose = ctx.pose; if(!pose){ S.scan = { t: 20, foes: [] }; return []; }
  const rng = scanRange(ctx), k = (ctx.boost && ctx.boost.scanMul) || 1;
  const f = (ctx.foes || []).map(e => ({ x: e.x, z: e.z, boss: !!e.boss, d: Math.round(Math.hypot(e.x - pose.x, e.z - pose.z)) })).filter(e => e.d < rng).sort((a, b) => a.d - b.d);
  for(const e of f) e.dir = bearing(pose, e.x, e.z);
  S.scan = { t: 20 * k, foes: f.slice(0, 12), range: rng }; return S.scan.foes;
}
export function setWaypoint(S, ctx){
  // cycle: nearest contact → the world boss (if any) → the hangar → clear
  const pose = ctx.pose, foes = (ctx.foes || []).slice();
  const opts = [];
  if(pose && foes.length){ const n = foes.map(e => ({ ...e, d: Math.hypot(e.x - pose.x, e.z - pose.z) })).sort((a, b) => a.d - b.d)[0]; opts.push({ x: n.x, z: n.z, name: "nearest contact" }); }
  const boss = foes.find(e => e.boss); if(boss) opts.push({ x: boss.x, z: boss.z, name: "the world boss" });
  if(ctx.site) opts.push({ x: ctx.site[0], z: ctx.site[1], name: "the hangar" });
  opts.push(null);
  const i = S.wp ? opts.findIndex(o => o && o.name === S.wp.name) : -1;
  S.wp = opts[(i + 1) % opts.length];
  return S.wp ? "Waypoint set: " + S.wp.name + (pose ? " · " + Math.round(Math.hypot(S.wp.x - pose.x, S.wp.z - pose.z)) + " m " + bearing(pose, S.wp.x, S.wp.z) : "") : "Waypoint cleared";
}

/* ------------------------------------------------------------------ the deck map */
export function mapData(S, I, h, W){
  const cur = W ? W.room : null, curDeck = deckOf(cur);
  return D.DECKS.map(d => ({ id: d.id, name: d.name, col: d.col, here: d.id === curDeck, lock: !!(S.lock && S.lock.deck === d.id),
    rooms: d.rooms.map(id => { const r = L.ROOM[id], inf = infoOf(id) || {}; const v = h && r && h[r.sec] != null ? h[r.sec] : 1;
      return { id, name: r ? r.name.replace(/^.*Deck · /, "") : id, icon: inf.icon || "·", func: inf.func || "", here: id === cur, hp: v, sealed: !!(S.lock && S.lock.deck === d.id && id.startsWith("dk_") && !id.endsWith("C")) }; }) }));
}
/* walking directions from one room to another: a few short steps */
export function directions(from, to){
  if(!from || !to || from === to) return [];
  const hops = L.route(from, to); if(!hops) return ["no way through right now"];
  const out = [];
  for(const hh of hops){ const [k, ...rest] = hh.via.split(":"), ref = rest.join(":");
    if(k === "door"){ const d = L.DOOR[ref]; out.push("door → " + (L.ROOM[hh.to] ? L.ROOM[hh.to].name : hh.to)); void d; }
    else if(k === "elev"){ const e = L.ELEV[ref], last = out[out.length - 1]; const txt = e.name + " → " + (e.stops.find(s => s.room === hh.to) || {}).name; if(last && last.startsWith(e.name)) out[out.length - 1] = txt; else out.push(txt); }
    else if(k === "plat"){ out.push((L.PLAT[ref].name || "service lift") + " → " + (L.ROOM[hh.to] ? L.ROOM[hh.to].name : hh.to)); }
    else out.push("→ " + (L.ROOM[hh.to] ? L.ROOM[hh.to].name : hh.to)); }
  return out;
}

/* ------------------------------------------------------------------ what to draw: the rooms around you */
const PAD_H = 4.5, PAD_UP = 2.4, PAD_DN = 0.15;   // a room above shows once you are within 2.4 m of its floor (riding up to it)
export function visibleRooms(W){
  const out = new Set(); if(!W) return out;
  const [x, y, z] = W.p;
  for(const r of L.ROOMS){ const b = r.box;
    if(x > b[0] - PAD_H && x < b[3] + PAD_H && z > b[2] - PAD_H && z < b[5] + PAD_H && y > b[1] - PAD_UP && y < b[4] + PAD_DN) out.add(r.id); }
  out.add(W.room);
  // the reactor hall is one tall space: its catwalks and floor go together, and you see it through the ops window
  if(out.has("chestLo") || out.has("chestUp")){ out.add("chestLo"); out.add("chestUp"); }
  if(W.room === "dk_opsC") out.add("chestLo");
  // the cockpit's big window shows the outside: nothing extra. A room seen through an open door counts (doors are part of the box pad).
  return out;
}
export function doorRooms(id){
  const d = L.DOOR[id]; if(!d) return [];
  if(d.kind === "elev") return [id.split(":")[2]];
  return [d.a, d.b].filter(Boolean);
}
