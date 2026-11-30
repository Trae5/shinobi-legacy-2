/* colossus_crew.js (up52): the TETSUGAMI crew LIVE on the decks. Pure logic on top of colossus_lay.js / colossus_nav.js /
   colossus_core.js / colossus_decks.js: no THREE, no DOM, no game imports. colossus.js calls step() after C.stepCrew().

   Who:   the station crew (M.crew, up to 7: one per station), the deck hands Daichi and Sora (M.hands) and up to three
          deck staff with no station (M.staff): Nami the medic, Botan the cook, Isamu the quartermaster.
   What:  every crew member has a role and a schedule over the five decks (cook in the kitchen, eat in the mess hall,
          sleep in the bunks, train in the training room, tend the reactor and boiler gauges, man radar, comms and
          navigation, treat in the medical bay, stock cargo and equipment, repair in the workshop...). They walk the deck
          route graph (doors, the Dorsal Lift, service platforms) like everyone else; doors open for them.
   When:  ROUTINE once the frame has been calm for a while; BATTLE (hostiles close, damage, an engage order, a badly hurt
          section, or "battle stations" on the command bar): routine tasks drop, the station crew go back to their seats,
          the deck hands do their repairs and rounds (colossus_core.js, unchanged), the staff go to their battle posts.
          When it is calm again they go back to routine. A small watch stays seated in routine when it matters (the pilot
          and commander while the frame follows you or walks on autopilot, the reactor operator when it runs hot, an arm
          operator while that arm is off the frame).
   Locks: a lockdown or a jammed door re-plans every trip that crossed it; with no way round they wait where they are and
          carry on when it lifts. One engineer runs to the sealed deck and works the seal (it lifts sooner).
   Help:  crew working in a room make it work better for you (bonus()): medbay heals faster, the galley cooks faster,
          the radar scans farther, the boiler cools the frame, the drill gets a sparring partner, repair jobs go faster.
   Cost:  crew outside the rooms you can see tick their walk every third frame and think three times less often; the
          renderer skips them. Counts are capped (CREW.maxStaff, 12 people in all). */
import * as L from "./colossus_lay.js?v=up59";
import * as NV from "./colossus_nav.js?v=up59";
import * as C from "./colossus_core.js?v=up59";
import * as D from "./colossus_decks.js?v=up59";

export const CREW = { calmFirst: 45, calmNeed: 20, foeR: 220, maxStaff: 3, liteStaff: 2, maxTotal: 12, think: 0.5, farThink: 1.5, farEvery: 3,
  chatGap: 4, chatEach: 30, sealHelp: 0.75, boilerCool: 0.8, orderT: 90, waitRetry: 2 };
export const STAFF = [
  { id: "st0", name: "Nami", role: "medic", home: "dk_med", col: 0xf0f0f0 },
  { id: "st1", name: "Botan", role: "cook", home: "dk_kitchen", col: 0xffe08a },
  { id: "st2", name: "Isamu", role: "quartermaster", home: "dk_cargo", col: 0x8fb0ff }
];
export const ROLE_NAME = { pilot: "navigator", commander: "officer", weapons: "gunner", reactor: "engineer", defense: "ops officer", larm: "arm tech", rarm: "arm tech",
  hand: "mechanic", crew: "deck crew", medic: "medic", cook: "cook", quartermaster: "quartermaster" };

/* ------------------------------------------------------------------ activities: where crew work, and how it looks
   anim: type | gauge | wrench | stir | treat | stock | carry | sleep | eat | sitchat | spar | wash
   help: counts as "working" for the room bonus. pose: where the avatar lies (bunks), per slot. shuttle: walks between its slots. */
const PA = id => L.PANEL[id] ? [...L.PANEL[id].at] : null;
export const ACTS = [];
const A = (id, room, anim, tgt, n, say, o = {}) => ACTS.push({ id, room, anim, tgt, n, say: say || [], help: !!o.help, pose: o.pose || null, shuttle: !!o.shuttle, dur: o.dur || [8, 16] });
A("cock_diag", "head", "type", PA("dt_diag"), 1, ["Diagnostics green across the board."]);
A("rct_gauge", "chestLo", "gauge", PA("dt_rmon"), 1, ["Core temperature steady."], { help: true });
A("rct_maint", "chestLo", "wrench", PA("mt_reactor"), 1, ["Tightening the coolant couplings."], { help: true });
A("cat_check", "chestUp", "gauge", PA("mt_chest"), 1, ["Central systems nominal."]);
A("hip_stab", "hip", "gauge", PA("st_hip"), 1, ["Gyros balanced."]);
A("cmd_plan", "dk_cmd", "type", PA("dt_mission"), 2, ["Marking patrol routes on the table."]);
A("comms", "dk_comms", "type", PA("dt_comms"), 1, ["All channels clear.", "Hangar, this is TETSUGAMI. Radio check."]);
A("radar", "dk_radar", "type", PA("dt_radar"), 1, ["Scope's quiet. Sweeping long range."], { help: true });
A("nav", "dk_nav", "type", PA("dt_nav"), 1, ["Course charts updated."]);
A("med_treat", "dk_med", "treat", PA("dt_med"), 1, ["Restocking bandages.", "Medbay ready."], { help: true });
A("med_check", "dk_med", "sitchat", [-6.6, 48, -15.2], 1, ["Just a checkup, doc."]);
A("armory", "dk_armory", "wrench", PA("dt_armory"), 2, ["Cleaning the launch tubes."]);
A("spar", "dk_train", "spar", [0.9, 48, -13.0], 2, ["Again! Keep your guard up.", "Faster!"], { help: true });
A("equip", "dk_equip", "stock", PA("dt_equip"), 1, ["Counting repair kits."]);
A("armbay", "dk_repair", "wrench", PA("dt_armbay"), 2, ["Re-torquing the arm couplings."], { help: true });
A("boiler", "dk_boiler", "gauge", PA("dt_press"), 1, ["Pressure's in the green."], { help: true });
A("boiler_vent", "dk_boiler", "wrench", PA("dt_boiler"), 1, ["Bleeding the steam valves."], { help: true });
A("engine", "dk_engine", "wrench", [-1.9, 42, -13.6], 2, ["Greasing the drive train."]);
A("power", "dk_power", "type", PA("dt_power"), 1, ["Rebalancing the power grid."]);
A("shop", "dk_shop", "wrench", PA("dt_shop"), 2, ["Machining spare parts."], { help: true });
A("locker", "dk_quarters", "stock", PA("dt_locker"), 1, ["Where did I put my other boot?"]);
A("quarters", "dk_quarters", "sleep", [-6.85, 38.6, -13.4], 1, ["Five more minutes..."], { pose: [[-6.85, 39.32, -14.3, 0]], dur: [20, 40] });
A("sleep", "dk_sleep", "sleep", [-1.8, 38.6, -13.3], 2, ["Zzz..."], { pose: [[-3.05, 39.32, -14.3, 0], [-0.55, 39.32, -14.3, 0]], dur: [25, 45] });
A("cook", "dk_kitchen", "stir", PA("dt_galley"), 2, ["Miso's almost ready!", "Who ate the last rice ball?"], { help: true });
A("eat", "dk_mess", "eat", [4.5, 38.6, -12.9], 3, ["Pass the rice.", "Botan outdid himself."]);
A("lounge", "dk_lounge", "sitchat", [8.0, 38.6, -13.8], 2, ["Heard the one about the Kage?", "Turn the music up."]);
A("bath", "dk_bath", "wash", PA("dt_bath"), 1, ["Hot water's back."]);
A("heavy", "dk_heavy", "wrench", [-8.5, 35, -14.4], 2, ["Leg actuators look good."], { help: true });
A("aux", "dk_aux", "gauge", PA("dt_aux"), 1, ["Backup generator on standby."], { help: true });
A("fuel", "dk_fuel", "gauge", PA("dt_fuel"), 1, ["Coolant lines holding."]);
A("escape", "dk_escape", "type", PA("dt_escape"), 1, ["Escape pod checks out."]);
A("cargo", "dk_cargo", "carry", [-0.6, 29, -2.0], 2, ["Stacking supply crates."], { shuttle: true, help: true });
export const ACT = Object.fromEntries(ACTS.map(a => [a.id, a]));
export const ROOMS_WORKED = [...new Set(ACTS.map(a => a.room))];

/* schedules: [activity, seconds]; "watch" = sit at your own station. Each person starts at their own point of the loop. */
export const SCHED = {
  pilot: [["watch", 60], ["nav", 45], ["radar", 35], ["cock_diag", 20], ["eat", 30], ["sleep", 70], ["lounge", 30], ["bath", 20]],
  commander: [["watch", 60], ["cmd_plan", 50], ["comms", 40], ["eat", 30], ["spar", 30], ["quarters", 60], ["lounge", 30]],
  weapons: [["watch", 50], ["armory", 50], ["spar", 40], ["eat", 30], ["sleep", 70], ["armbay", 30], ["locker", 15]],
  reactor: [["watch", 50], ["rct_gauge", 40], ["boiler", 40], ["engine", 40], ["power", 30], ["eat", 30], ["sleep", 60], ["rct_maint", 25]],
  defense: [["watch", 50], ["radar", 40], ["cat_check", 30], ["power", 30], ["eat", 30], ["lounge", 30], ["sleep", 60], ["med_check", 15], ["bath", 20]],
  larm: [["watch", 50], ["armbay", 50], ["equip", 30], ["shop", 40], ["eat", 30], ["sleep", 70]],
  rarm: [["watch", 50], ["shop", 40], ["armbay", 50], ["eat", 30], ["equip", 30], ["sleep", 70]],
  hand: [["shop", 50], ["heavy", 40], ["aux", 30], ["fuel", 25], ["cargo", 40], ["eat", 30], ["engine", 30], ["hip_stab", 20], ["boiler_vent", 20], ["sleep", 50], ["bath", 15]],
  crew: [["shop", 40], ["cargo", 40], ["eat", 30], ["engine", 30], ["sleep", 50], ["lounge", 30]],
  medic: [["med_treat", 90], ["eat", 30], ["lounge", 30], ["med_treat", 60], ["sleep", 60]],
  cook: [["cook", 80], ["eat", 40], ["cargo", 30], ["cook", 50], ["sleep", 60]],
  quartermaster: [["cargo", 60], ["equip", 50], ["armory", 30], ["eat", 30], ["escape", 20], ["sleep", 60]]
};
const SCHED_LEN = Object.fromEntries(Object.entries(SCHED).map(([k, v]) => [k, v.reduce((a, s) => a + s[1], 0)]));
/* where the staff go in battle */
export const BATTLE_POST = { medic: "med_treat", cook: "shop", quartermaster: "equip" };

/* ------------------------------------------------------------------ room bonuses (shown, small) */
export const BONUS = {
  dk_med: { healMul: 1.5, text: "healing +50%" },
  dk_kitchen: { jobMul: 2, text: "cooking twice as fast" },
  dk_radar: { scanMul: 1.5, text: "scan range +50%" },
  dk_train: { drillAdd: 5, text: "sparring partner: drill +5 s" },
  dk_boiler: { cool: 1, text: "the frame cools faster" },
  dk_shop: { text: "repairs faster" }, dk_repair: { text: "repairs faster" }, dk_heavy: { text: "repairs faster" }, dk_aux: { text: "generator starts faster" },
  chestLo: { text: "reactor watched" }, dk_cargo: { text: "loading faster" }
};

/* ------------------------------------------------------------------ spots: free floor points in a room, near a target, reachable from the door */
const _flood = {}, _spot = {};
function flood(room){
  if(_flood[room]) return _flood[room];
  const r = L.ROOM[room], I = L.makeInterior(), V = L.volumes(I), b = r.box, st = 0.3, out = [];
  const y0 = r.spawn[1], key = (x, z) => Math.round(x / st) + "," + Math.round(z / st), seen = new Set(), q = [[r.spawn[0], y0, r.spawn[2]]];
  seen.add(key(r.spawn[0], r.spawn[2]));
  const near = [];   // keep doorways, lift doors and platform decks clear
  for(const d of L.DOORS) if(d.a === room || d.b === room){ near.push([(d.box[0] + d.box[3]) / 2, (d.box[2] + d.box[5]) / 2, 1.1]); }
  for(const P of L.PLATS) if(P.a === room || P.b === room) near.push([P.x, P.z, 1.5]);
  while(q.length && out.length < 4000){
    const [x, y, z] = q.shift(); out.push([x, y, z]);
    for(const [dx, dz] of [[st, 0], [-st, 0], [0, st], [0, -st]]){
      const nx = x + dx, nz = z + dz, k = key(nx, nz); if(seen.has(k)) continue; seen.add(k);
      if(nx < b[0] || nx > b[3] || nz < b[2] || nz > b[5]) continue;
      const fl = L.probe(I, V, y, nx, nz); if(!fl || fl.room !== room) continue;
      q.push([nx, fl.f, nz]);
    }
  }
  const set = new Set(out.map(p => key(p[0], p[2])));
  const free = out.filter(p => [[st, 0], [-st, 0], [0, st], [0, -st]].every(([dx, dz]) => set.has(key(p[0] + dx, p[2] + dz))) && !near.some(n => Math.hypot(p[0] - n[0], p[2] - n[1]) < n[2]));
  return (_flood[room] = free.length ? free : out);
}
/* slot i of an activity: [x, y, z, yaw facing the target] */
export function spot(a, i = 0){
  const k = a.id + ":" + i; if(_spot[k]) return _spot[k];
  const cells = flood(a.room), t = a.tgt || L.ROOM[a.room].spawn, taken = [];
  for(let j = 0; j < i; j++) taken.push(spot(a, j));
  let best = null, bd = 1e9;
  for(const p of cells){ const d = Math.hypot(p[0] - t[0], p[2] - t[2]); if(d < 0.55) continue; if(taken.some(s => Math.hypot(s[0] - p[0], s[2] - p[2]) < (a.anim === "spar" ? 1.2 : 0.8))) continue; if(d < bd){ bd = d; best = p; } }
  if(!best) best = cells[i % cells.length] || L.ROOM[a.room].spawn;
  return (_spot[k] = [best[0], best[1], best[2], Math.atan2(t[0] - best[0], t[2] - best[2])]);
}

/* ------------------------------------------------------------------ people */
export const everyone = M => [...(M.crew || []), ...(M.hands || []), ...(M.staff || [])];
export function staffFill(M, o = {}){
  M.staff = M.staff || [];
  if(!M.aiOn || M.state === "dormant") return M.staff;
  const cap = Math.min(o.lite ? CREW.liteStaff : CREW.maxStaff, Math.max(0, CREW.maxTotal - (M.crew || []).length - (M.hands || []).length));
  while(M.staff.length < cap){ const s = STAFF[M.staff.length]; M.staff.push({ id: s.id, name: s.name, role: s.role, W: L.makeWalker(s.home), station: null, task: "idle", think: 0, cool: 0, col: s.col }); }
  return M.staff;
}
export function roleOf(c){
  if(c.role && c.role !== "hand" && SCHED[c.role]) return c.role;
  if(c.role === "hand") return "hand";
  if(c.station) return (c.role0 = c.station);
  return c.role0 || "crew";
}
function rt(M){ return M.rt || (M.rt = { calmT: 0, cond: "battle", first: true, manual: null, lockSig: "", sigT: 0, chatT: 0, occ: {}, frame: 0, lastTrig: "" }); }
function ev(M, e){ e.n = ++M.evN; e.t = M.t; M.ev.push(e); if(M.ev.length > 64) M.ev.splice(0, M.ev.length - 64); return e; }
function chat(M, c, text, force){
  const R = rt(M); if(!text) return false;
  if(!force && (M.t - R.chatT < CREW.chatGap || M.t - (c.chatT || -1e9) < CREW.chatEach)) return false;
  R.chatT = M.t; c.chatT = M.t; ev(M, { k: "chat", who: c.name, text }); return true;
}
const MY = new Set(["toJob", "job", "waitLock", "seal", "toSeal"]);
const isMine = c => MY.has(c.task);
const pick = a => a[Math.floor(Math.random() * a.length)];

/* ------------------------------------------------------------------ condition: routine or battle */
export function threat(M, W){
  if(M.order === "engage") return "engage order";
  if(M.recentDmg > 1) return "under fire";
  for(const s of C.SEC){ const r = C.ratio(M, s); if(r > 0 && r < 0.35) return L.SEC_NAME[s].split(" ·")[0] + " damaged"; }
  try{ if(W && W.foes && W.foes().some(e => !e.dead && Math.hypot(e.pos.x - M.x, e.pos.z - M.z) < CREW.foeR)) return "hostiles close"; }catch(e){}
  return "";
}
export function condition(M){ return rt(M).cond; }

/* ------------------------------------------------------------------ the tick */
/* ctx: { W (combat world), S (the deck system of the player aboard, or null), vis (Set of rooms the player sees, or null), ownerOutside, lite } */
export function step(M, dt, W, ctx = {}){
  if(!M) return;
  const R = rt(M); R.frame++; R.ownerOutside = !!ctx.ownerOutside;
  staffFill(M, ctx);
  const all = everyone(M);
  if(!M.aiOn){ for(const c of M.staff){ if(isMine(c)){ c.task = "idle"; c.W.nav = null; } } for(const c of all) if(isMine(c)){ c.task = "idle"; c.W.nav = null; } return; }
  // routine or battle (with a calm hold)
  const why = R.manual === "battle" ? "battle stations" : threat(M, W);
  if(why){ R.calmT = 0; R.lastTrig = why; } else R.calmT += dt;
  const want = why ? "battle" : R.calmT >= (R.first ? CREW.calmFirst : CREW.calmNeed) ? "routine" : R.cond;
  if(want !== R.cond){ R.cond = want; if(want === "battle") toBattle(M, R, why); else { R.first = false; toRoutine(M, R); } }
  // doors that changed (lockdown, jams): re-plan trips, wait or carry on
  if((R.sigT -= dt) <= 0){ R.sigT = 0.25; const sig = lockSig(M.I); if(sig !== R.lockSig){ R.lockSig = sig; replanAll(M, R, ctx); } }
  stepSeal(M, R, dt, ctx);
  const vis = ctx.vis;
  for(const c of all){
    fixRoom(c.W);
    const far = !!vis && !vis.has(c.W.room);
    c.cool = Math.max(0, (c.cool || 0) - dt);
    if(c.order && M.t > c.order.until) c.order = null;
    // walking (far: every third frame with the time saved up)
    if(c.task === "toJob" || c.task === "toSeal"){
      c.navAcc = (c.navAcc || 0) + dt;
      if(!far || (R.frame + hashN(c.id)) % CREW.farEvery === 0 || c.W.mode === "ride"){ const d = Math.min(c.navAcc, 0.1); c.navAcc = 0;
        const r = NV.navTick(c.W, M.I, d, { teleportOnStuck: !lockActive(M.I), stuckT: 8, maxTrip: 60 });
        if(r === "done") arrive(M, R, c, ctx); else if(r === "fail"){ c.task = "waitLock"; c.waitT = CREW.waitRetry; } }
    } else if(c.task === "job"){
      c.jobT -= dt;
      const a = ACT[c.act];
      if(a && a.shuttle && c.jobT > 2 && (c.shT = (c.shT || 6) - dt) <= 0){ c.shT = 6; c.slot2 = c.slot2 ? 0 : 1; const s = spot(a, c.slot2 % a.n); if(NV.startNav(c.W, M.I, a.room, [s[0], s[1], s[2]], {})){ c.task = "toJob"; c.shuttling = true; } }
      if(a && a.room === "dk_boiler" && M.heat > 30) M.heat = Math.max(0, M.heat - CREW.boilerCool * dt);   // bonus: an engineer on the boiler gauges
      if(a && a.id === "cook" && ctx.S && c.role === "cook" && !c.cooked && c.jobT < 3){ c.cooked = true; if(ctx.S.rations < 3){ ctx.S.rations++; chat(M, c, "Fresh rations on the shelf.", true); } }
    } else if(c.task === "waitLock"){ c.waitT = (c.waitT || 0) - dt; }
    // thinking
    c.rthink = (c.rthink || 0) - dt; if(c.rthink > 0) continue; c.rthink = far ? CREW.farThink : CREW.think;
    think(M, R, c, ctx);
  }
  for(const c of M.crew){ const w = c.station && M.st[c.station] && M.st[c.station].who; if(w && w.k === "ai" && w.id === c.id){ if(c.task === "seated" || c.task === "toStation") delete w.off; else if(isMine(c)) { const rr = L.ROOM[ACT[c.act] ? ACT[c.act].room : c.W.room]; w.off = rr && c.act !== "watch" ? rr.name : "off watch"; } } }
}
/* a walker standing in a doorway reports the door as its room: plans need the room on one side of it */
export function fixRoom(W){
  if(!W || typeof W.room !== "string" || !W.room.startsWith("door:")) return W;
  const d = L.DOOR[W.room.slice(5)], inXZ = (b, x, z) => x > b[0] && x < b[3] && z > b[2] && z < b[5];
  if(!d){ L.rescue(W, null); return W; }
  const side = [d.a, d.b].filter(r => L.ROOM[r]); W.room = side.find(r => inXZ(L.ROOM[r].box, W.p[0], W.p[2])) || side.sort((a, b) => dist2(L.ROOM[a], W) - dist2(L.ROOM[b], W))[0] || "head";
  return W;
}
const dist2 = (r, W) => { const b = r.box, x = (b[0] + b[3]) / 2, z = (b[2] + b[5]) / 2; return (x - W.p[0]) ** 2 + (z - W.p[2]) ** 2 + ((b[1] - W.p[1]) * 3) ** 2; };
function hashN(s){ let h = 0; for(let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
function lockSig(I){ let s = ""; for(const d of L.DOORS){ const st = I.doors[d.id]; if(st && (st.lock || (st.jam && st.open < 0.5))) s += d.id + ","; } return s; }
function lockActive(I){ for(const d of L.DOORS){ const st = I.doors[d.id]; if(st && st.lock === "LOCKDOWN") return true; } return false; }
function release(R, c){ if(c.occ){ if(R.occ[c.occ] === c.id) delete R.occ[c.occ]; c.occ = null; } }

/* what one person should be doing now */
function think(M, R, c, ctx){
  const t = c.task;
  if(t === "toRepair" || t === "repair" || t === "toStation" || t === "seal" || t === "toSeal") return;
  if(t === "waitLock"){ if(c.waitT > 0) return; resumeWait(M, R, c); return; }
  if(c.order){ if(t === "job" || t === "toJob") return; return goAct(M, R, c, c.order.act, true, ctx); }
  const isHand = c.role === "hand", isStaff = !!M.staff && M.staff.includes(c);
  if(R.cond === "battle"){
    if(isStaff){ const post = BATTLE_POST[c.role]; if(c.act !== post || (t !== "job" && t !== "toJob")) goAct(M, R, c, post, false, ctx); return; }
    return;   // station crew: core sends them to their seats; hands: core rounds + repairs
  }
  // routine
  if(t === "seated"){ if(mustWatch(M, c)) return; const s = slotNow(M, c); if(s === "watch") return; L.stand(c.W); c.task = "idle"; return goAct(M, R, c, s, false, ctx); }
  if(isHand && (t === "toPanel" || t === "panel" || t === "wander")){ c.W.nav = null; c.task = "idle"; }
  if(!isHand && t === "wander"){ c.W.nav = null; c.task = "idle"; }
  const s = (c.station && mustWatch(M, c)) ? "watch" : slotNow(M, c);
  if(s === "watch"){ if(c.station && t !== "seated" && t !== "toStation"){ release(R, c); c.act = null; goStation(M, c); } return; }
  if((t === "job" || t === "toJob") && c.act === s) { if(t === "job" && c.jobT <= 0) nextInSame(M, R, c); return; }
  if(t === "job" && c.jobT > 0 && c.act && ACT[c.act].room === (ACT[s] || {}).room) return;
  goAct(M, R, c, s, false, ctx);
}
function mustWatch(M, c){
  const id = c.station; if(!id) return false;
  if(id === "pilot" || id === "commander") return !!(M.auto || M.order === "follow" || (M.rt && M.rt.ownerOutside));
  if(id === "reactor") return M.heat > 60 || (!M.reactorOn && M.state !== "dormant");
  if(id === "larm" || id === "rarm"){ const A = M.arms[id === "larm" ? "L" : "R"]; return A.state !== "docked"; }
  return false;
}
export function slotNow(M, c){
  const role = roleOf(c), S = SCHED[role] || SCHED.crew, len = SCHED_LEN[role] || SCHED_LEN.crew;
  const ph = c.phase != null ? c.phase : (c.phase = (hashN(c.name || c.id) * 7) % len);
  let u = (M.t + ph) % len; for(const [a, d] of S){ if(u < d) return a; u -= d; } return S[0][0];
}
function goStation(M, c){
  if(c.W.mode === "seat") return;
  const id = c.station; c.W.nav = null;
  if(NV.startNav(c.W, M.I, L.STATION[id].room, C.standPoint(id), {})){ c.task = "toJob"; c.act = "watch"; }
}
/* send someone to an activity (picks a free slot, else another activity in the same room, else waits) */
function goAct(M, R, c, actId, ordered, ctx){
  const a = ACT[actId]; if(!a) return false;
  release(R, c);
  let slot = -1; for(let i = 0; i < a.n; i++){ const k = a.id + ":" + i; if(!R.occ[k] || R.occ[k] === c.id){ slot = i; break; } }
  if(slot < 0){ const alt = ACTS.filter(x => x.room === a.room && x.id !== a.id); for(const x of alt) for(let i = 0; i < x.n; i++){ if(!R.occ[x.id + ":" + i]) return goAct(M, R, c, x.id, ordered, ctx); } slot = Math.floor(Math.random() * a.n); }
  if(c.W.mode === "seat") L.stand(c.W);
  const s = spot(a, slot); c.W.nav = null;
  if(c.W.room === a.room && Math.hypot(c.W.p[0] - s[0], c.W.p[2] - s[2]) < 0.3){ c.act = a.id; c.slot = slot; c.occ = a.id + ":" + slot; R.occ[c.occ] = c.id; startJob(M, c, a, s, ordered); return true; }
  if(!NV.startNav(c.W, M.I, a.room, [s[0], s[1], s[2]], {})){ c.task = "waitLock"; c.waitT = CREW.waitRetry; c.want = { act: a.id, ordered }; c.act = null; return false; }
  c.task = "toJob"; c.act = a.id; c.slot = slot; c.occ = a.id + ":" + slot; R.occ[c.occ] = c.id; c.shuttling = false; c.want = null;
  return true;
}
function startJob(M, c, a, s, ordered){
  c.task = "job"; c.W.yaw = s[3]; c.jobT = ordered ? CREW.orderT : a.dur[0] + Math.random() * (a.dur[1] - a.dur[0]); c.cooked = false; c.shT = 6;
  if(!ordered && Math.random() < 0.45) chat(M, c, pick(a.say));
}
function arrive(M, R, c, ctx){
  if(c.act === "watch" && c.station){ if(M.st[c.station].who && M.st[c.station].who.id === c.id){ L.sit(c.W, c.station); c.task = "seated"; } else c.task = "idle"; c.act = null; return; }
  if(c.task === "toSeal"){ c.task = "seal"; return; }
  const a = ACT[c.act]; if(!a){ c.task = "idle"; return; }
  if(c.shuttling){ c.task = "job"; c.shuttling = false; c.W.yaw = spot(a, (c.slot2 || 0) % a.n)[3]; return; }
  startJob(M, c, a, spot(a, c.slot || 0), !!c.order);
}
function nextInSame(M, R, c){ const a = ACT[c.act]; if(!a) return; c.jobT = a.dur[0] + Math.random() * (a.dur[1] - a.dur[0]); c.cooked = false; }

function toBattle(M, R, why){
  for(const c of everyone(M)){
    c.order = null;
    if(!isMine(c) || c.task === "seal" || c.task === "toSeal") continue;
    release(R, c); c.act = null; c.W.nav = null; c.task = "idle"; c.shuttling = false;
    if(c.station && M.st[c.station].who && M.st[c.station].who.id === c.id){ if(NV.startNav(c.W, M.I, L.STATION[c.station].room, C.standPoint(c.station), {})) c.task = "toStation"; else { c.task = "waitLock"; c.waitT = CREW.waitRetry; c.want = { station: c.station }; } }
  }
  const cm = M.crew.find(c => c.station === "commander") || M.crew[0];
  if(cm) chat(M, cm, why === "battle stations" ? "Battle stations! All hands to your posts!" : "Battle stations! " + why[0].toUpperCase() + why.slice(1) + ".", true);
  ev(M, { k: "say", who: "TETSUGAMI", text: "BATTLE STATIONS · " + why });
}
function toRoutine(M){
  const cm = M.crew.find(c => c.station === "commander") || M.crew[0];
  if(cm) chat(M, cm, "All clear. Crew, back to routine.", true);
}

/* ------------------------------------------------------------------ lockdowns: re-plan, wait, resume; an engineer works the seal */
function replanAll(M, R, ctx){
  for(const c of everyone(M)){
    const N = c.W.nav; if(!N || c.W.mode === "ride" || c.W.mode === "seat") { if(c.task === "waitLock" && !N) c.waitT = 0; continue; }
    const steps = NV.plan(M.I, c.W.room, N.toRoom, N.toPoint, N.opts || {});
    if(steps){ NV.startNav(c.W, M.I, N.toRoom, N.toPoint, N.opts || {}); continue; }
    // no way round: wait here, carry on when it lifts
    c.wait = { task: c.task, room: N.toRoom, point: N.toPoint, repairSec: c.repairSec };
    c.W.nav = null; c.task = "waitLock"; c.waitT = CREW.waitRetry;
    if(L.ROOM[N.toRoom]) chat(M, c, "Door's sealed. Waiting it out.");
  }
}
function resumeWait(M, R, c){
  const w = c.wait, want = c.want;
  if(w){ if(NV.startNav(c.W, M.I, w.room, w.point, {})){ c.task = w.task === "waitLock" ? "toJob" : w.task; c.repairSec = w.repairSec; c.wait = null; return; } c.waitT = CREW.waitRetry; return; }
  if(want && want.station){ if(NV.startNav(c.W, M.I, L.STATION[want.station].room, C.standPoint(want.station), {})){ c.task = "toStation"; c.want = null; } else c.waitT = CREW.waitRetry; return; }
  if(want && want.act){ if(!goAct(M, R, c, want.act, want.ordered)) c.waitT = CREW.waitRetry; return; }
  c.task = "idle"; c.waitT = 0;
}
function stepSeal(M, R, dt, ctx){
  const S = ctx.S, lk = S && S.lock;
  if(!lk){ for(const c of everyone(M)) if(c.task === "seal" || c.task === "toSeal"){ c.task = "idle"; c.W.nav = null; c.sealDoor = null; chat(M, c, "Seal's open. Back to it.", true); } R.sealFor = null; return; }
  if(R.sealFor !== lk){ R.sealFor = lk;
    const corr = "dk_" + lk.deck + "C", door = lk.doors.map(id => L.DOOR[id]).find(d => d.a === corr && d.b.startsWith("dk_"));
    const pool = [...(M.hands || []), ...M.crew.filter(c => c.station === "reactor" && c.task !== "seated")].filter(c => c.task !== "toRepair" && c.task !== "repair");
    for(const c of pool){ if(!door) break; if(c.W.mode === "seat") L.stand(c.W);
      const b = door.box, p = [(b[0] + b[3]) / 2, b[1], b[5] + 0.9];   // on the corridor side of the room door
      release(R, c); c.W.nav = null;
      if(c.W.room === corr || NV.startNav(c.W, M.I, corr, p, {})){ c.task = c.W.nav ? "toSeal" : "seal"; c.sealDoor = door.id; chat(M, c, "Lockdown on the " + D.LEVEL[lk.deck].name + "! I'll work the seal.", true); break; }
    }
  }
  for(const c of everyone(M)) if(c.task === "seal"){ lk.t += CREW.sealHelp * dt; lk.help = c.name; }
}

/* ------------------------------------------------------------------ for the renderer */
export function anim(c){
  if(c.braceT > 0) return "brace";
  if(c.task === "seal") return "wrench";
  if(c.task === "job" && c.act && ACT[c.act]) return ACT[c.act].anim;
  if(c.task === "toJob" && c.shuttling) return "carry";
  if(c.task === "waitLock") return "idle";
  return C.crewAnim(c);
}
/* where to draw the avatar (a bunk for the sleepers), or null for the walker's own spot */
export function posePoint(c){
  if(c.task !== "job" || !c.act) return null; const a = ACT[c.act]; if(!a || !a.pose) return null;
  return a.pose[(c.slot || 0) % a.pose.length];
}

/* ------------------------------------------------------------------ for the player: who is here, what it is worth */
export function helpers(M, room){
  if(!M || !room) return [];
  return everyone(M).filter(c => c.W && c.W.room === room && ((c.task === "job" && c.act && ACT[c.act].help) || c.task === "seated" || c.task === "repair" || c.task === "seal" || c.task === "panel" || (c.task === "job" && c.order)));
}
export function present(M, room){ return M && room ? everyone(M).filter(c => c.W && c.W.room === room && c.W.mode !== "ride") : []; }
/* bonus for the room you are in: { n, names, jobMul, healMul, scanMul, drillAdd, text } */
export function bonus(M, room){
  const h = helpers(M, room), b = BONUS[room] || {}, n = h.length, o = { n, names: h.map(c => c.name), jobMul: 1, healMul: 1, scanMul: 1, drillAdd: 0, text: "" };
  if(!n) return o;
  const medic = h.some(c => c.role === "medic");
  if(b.healMul) o.healMul = Math.min(2, b.healMul + (medic ? 0.25 : 0) + 0.25 * (n - 1));
  if(b.jobMul) o.jobMul = b.jobMul;
  if(b.scanMul) o.scanMul = b.scanMul;
  if(b.drillAdd) o.drillAdd = b.drillAdd;
  o.text = b.healMul ? "healing +" + Math.round((o.healMul - 1) * 100) + "%" : b.text || "";
  return o;
}
/* the comms roll call */
export function where(c){
  if(!c) return "";
  const r = L.ROOM[c.W.room], room = r ? r.name.replace(/^.*Deck · /, "") : c.W.room, dk = D.ROOM_DECK[c.W.room];
  const doing = c.task === "seated" ? "at the " + L.STATION[c.W.seat || c.station].short + " station" : c.task === "job" && c.act ? ({ type: "on the console", gauge: "watching the gauges", wrench: "on repairs", stir: "cooking", treat: "on duty", stock: "stocking shelves", carry: "hauling crates", sleep: "asleep", eat: "eating", sitchat: "taking a break", spar: "sparring", wash: "washing up" })[ACT[c.act].anim] || "working"
    : c.task === "toJob" || c.task === "toStation" || c.task === "toRepair" || c.task === "toSeal" ? "on the way" + (c.W.nav && L.ROOM[c.W.nav.toRoom] ? " to the " + L.ROOM[c.W.nav.toRoom].name.replace(/^.*Deck · /, "") : "")
    : c.task === "repair" ? "repairing" : c.task === "seal" ? "working the lockdown seal" : c.task === "waitLock" ? "waiting at a sealed door" : "standing by";
  return room + (dk && dk !== "limbs" && D.LEVEL[dk] ? " (" + D.LEVEL[dk].name + ")" : "") + ", " + doing;
}
export function rollCall(M){ return M ? everyone(M).map(c => c.name + " · " + where(c).split(",")[0]) : []; }
export function find(M, name){
  const n = String(name || "").toLowerCase().trim(); if(!n || !M) return null; const all = everyone(M);
  return all.find(c => c.name.toLowerCase() === n) || all.find(c => c.name.toLowerCase().startsWith(n)) || all.find(c => (ROLE_NAME[roleOf(c)] || "").toLowerCase() === n || roleOf(c) === n) || null;
}
/* room words for the command bar */
const ROOM_WORDS = [["dk_kitchen", "kitchen galley cook food"], ["dk_mess", "mess hall canteen dining eat"], ["dk_med", "medical med medbay sickbay infirmary doctor"], ["dk_radar", "radar scope"],
  ["dk_comms", "comms communications radio"], ["dk_nav", "navigation nav"], ["dk_cmd", "command center mission table"], ["head", "cockpit bridge"], ["chestLo", "reactor core"], ["chestUp", "catwalk catwalks"],
  ["dk_boiler", "boiler steam"], ["dk_engine", "engine drive"], ["dk_power", "power control"], ["dk_shop", "workshop shop"], ["dk_armory", "armory weapons rack"], ["dk_train", "training gym dojo train spar"],
  ["dk_equip", "equipment storage kits"], ["dk_repair", "repair station arm bay"], ["dk_quarters", "quarters locker"], ["dk_sleep", "sleeping bunks bed sleep"], ["dk_lounge", "lounge rec"], ["dk_bath", "bathroom bath wash showers toilet"],
  ["hip", "hip deck stabilizers"], ["dk_heavy", "heavy machinery actuators"], ["dk_aux", "auxiliary aux generator"], ["dk_fuel", "fuel coolant"], ["dk_escape", "escape pod"], ["dk_cargo", "cargo bay supplies"]];
export function roomFromText(text){
  const t = " " + String(text || "").toLowerCase().replace(/[^a-z ]/g, " ") + " ";
  let best = null, bs = 0;
  for(const [id, words] of ROOM_WORDS){ for(const w of words.split(" ")){ if(t.includes(" " + w + " ") || (w.length >= 4 && t.includes(" " + w))){ const s = w.length + (t.includes(" " + w + " ") ? 2 : 0); if(s > bs){ bs = s; best = id; } } } }
  if(!best){ for(const r of L.ROOMS){ const nm = r.name.toLowerCase(); if(nm.split(/[^a-z]+/).some(w => w.length > 3 && t.includes(" " + w))){ best = r.id; break; } } }
  return best;
}

/* ------------------------------------------------------------------ orders from the command bar (all return { ok, text }) */
export function cmdWhere(M, name){
  const c = find(M, name); if(!c) return { ok: false, text: name ? "Nobody called " + name + " aboard. Crew: " + everyone(M).map(x => x.name).join(", ") + "." : "Who? Try: where is Rin." };
  return { ok: true, text: c.name + " (" + ROLE_NAME[roleOf(c)] + ") is in the " + where(c) + ".", who: c.name };
}
export function cmdSend(M, name, roomText, ctx = {}){
  const c = find(M, name); if(!c) return { ok: false, text: name ? "Nobody called " + name + " aboard." : "Send who? Try: send Botan to the kitchen." };
  const room = roomFromText(roomText); if(!room) return { ok: false, text: "Where to? Try a room: kitchen, medbay, radar, workshop, cargo bay..." };
  const R = rt(M); const acts = ACTS.filter(a => a.room === room);
  if(c.W.mode === "seat") L.stand(c.W);
  if(c.task === "toRepair" || c.task === "repair"){ c.repairSec = null; }
  release(R, c); c.W.nav = null;
  const nm = L.ROOM[room].name.replace(/^.*Deck · /, "");
  if(!acts.length){ if(!NV.startNav(c.W, M.I, room, L.roomPoint(room), {})) return { ok: false, text: c.name + " can't reach the " + nm + " right now." }; c.task = "toJob"; c.act = null; c.order = { act: null, until: M.t + CREW.orderT }; return { ok: true, text: c.name + ": heading to the " + nm + "." }; }
  const a = acts.find(x => x.help) || acts[0];
  c.order = { act: a.id, until: M.t + CREW.orderT + 60 };
  if(!goAct(M, R, c, a.id, true, ctx)){ c.order = null; c.task = "idle"; return { ok: false, text: c.name + " can't reach the " + nm + " right now (sealed)." }; }
  chat(M, c, "On my way to the " + nm + ".", true);
  return { ok: true, text: c.name + ": on my way to the " + nm + "." + (BONUS[room] && BONUS[room].text ? " (" + BONUS[room].text + " while I'm there)" : ""), who: c.name };
}
export function cmdBattle(M){ const R = rt(M); R.manual = "battle"; if(R.cond !== "battle"){ R.cond = "battle"; R.calmT = 0; toBattle(M, R, "battle stations"); } return { ok: true, text: "Battle stations! All hands to your posts." }; }
export function cmdRest(M, W){
  const R = rt(M); R.manual = null; const why = threat(M, W);
  if(why) return { ok: false, text: "Not now: " + why + ". The crew stays at battle stations." };
  R.calmT = 1e3; for(const c of everyone(M)) c.order = null;
  if(R.cond !== "routine"){ R.cond = "routine"; R.first = false; toRoutine(M, R); }
  return { ok: true, text: "Standing down. Crew, back to routine." };
}
export function cmdStatus(M){
  const all = everyone(M), R = rt(M); if(!all.length) return { ok: true, text: "No crew aboard (AI crew is off)." };
  const seated = M.crew.filter(c => c.task === "seated").length;
  return { ok: true, text: all.length + " aboard · " + (R.cond === "battle" ? "BATTLE STATIONS" : "routine") + " · " + seated + " at stations · " + all.map(c => c.name + ": " + where(c).split(" (")[0].split(",")[0]).join(" · ") };
}
