/* gates125_data.js (up125) - Shinobi Legacy: Remastered, THE EIGHT SINEW LOCKS: data + pure rules.
   Shared by the client (gates125.js) and the server (up125/srv/apply_srv.py pastes this file into the worker with the
   "export " keywords removed, inside its own block, so both sides run the SAME eligibility / exhaustion / unlock maths).
   No DOM, no globals, no imports, no Date.now(): every rule takes `now` (ms) from the caller (fake clock in tests).
   Original names and designs only. */

export const G125_VERSION = "g125.1";
export const G125_SAVE_V = 1;

/* ---------- names (original) ---------- */
export const G125_SYSTEM = { name: "The Eight Sinew Locks", short: "Sinew Locks", quest: "The Body's Limit",
  master: "Garan Tetsuo", masterTitle: "the Iron Hermit", spot: "Hollow Cedar Clearing" };

/* Per lock. dmg = Taijutsu (melee) damage multiplier. aspd = melee animation/attack speed. spd = run speed.
   stam = stamina regen multiplier. armor = damage taken multiplier (<1 is less). drain = % max HP per second while open.
   rate = exhaustion meter per second while open (meter 0..100, 100 = collapse). min = minimum exhaustion charged by one
   opening (closing early never charges less). start = the meter must be <= this to open it.
   lock = seconds the body refuses ANY lock after closing this one (recovery); collapse = seconds after a collapse.
   weak = seconds of "spent body" after closing (melee x weakMul, run x weakMul). lvl = level floor. taiSP = Taijutsu SP floor.
   pvp = share of the damage bonus that applies against players. color/eye/trail: unique per lock (no shared palette). */
export const G125_GATES = [
  null,
  { n: 1, id: "kindling",   name: "Kindling Lock",    title: "First Lock",   dmg: 1.08, aspd: 1.06, spd: 1.06, stam: 1.10, armor: 1.00, drain: 0,   rate: 0.55, min: 3,  start: 95, lock: 0,   collapse: 20,  weak: 0,   lvl: 60,  taiSP: 520, pvp: .6,
    color: "#ffd88a", eye: "#fff1c9", trail: "#ffe7b0", aura: "shimmer", desc: "The body's first restraint loosens. Movement and Taijutsu flow a step faster; a faint warm shimmer." },
  { n: 2, id: "tidebreath", name: "Tidebreath Lock",  title: "Second Lock",  dmg: 1.13, aspd: 1.09, spd: 1.08, stam: 1.45, armor: 1.00, drain: 0,   rate: 0.8,  min: 5,  start: 92, lock: 0,   collapse: 25,  weak: 0,   lvl: 70,  taiSP: 530, pvp: .6,
    color: "#7fe0c4", eye: "#d6fff3", trail: "#a8f0dc", aura: "breath", desc: "Breath runs deep. Stamina returns much faster so combos keep going. Not a heal." },
  { n: 3, id: "ironpulse",  name: "Ironpulse Lock",   title: "Third Lock",   dmg: 1.19, aspd: 1.13, spd: 1.12, stam: 1.50, armor: .97,  drain: .15, rate: 1.15, min: 8,  start: 88, lock: 4,   collapse: 35,  weak: 0,   lvl: 80,  taiSP: 545, pvp: .55,
    color: "#d9a35b", eye: "#ffd9a0", trail: "#e8b878", aura: "pulse", desc: "The pulse hardens. Taijutsu speed and reaction jump; the body starts to pay a little." },
  { n: 4, id: "crimsonvein",name: "Crimson Vein Lock",title: "Fourth Lock",  dmg: 1.28, aspd: 1.17, spd: 1.16, stam: 1.55, armor: .94,  drain: .35, rate: 1.65, min: 12, start: 82, lock: 10,  collapse: 50,  weak: 15,  lvl: 95,  taiSP: 560, pvp: .5,
    color: "#e0302a", eye: "#ff6b5e", trail: "#ff4a3a", aura: "veins", desc: "Red energy pours out, the skin flushes and the veins rise. Strikes become dangerous." },
  { n: 5, id: "thunderbone",name: "Thunderbone Lock", title: "Fifth Lock",   dmg: 1.39, aspd: 1.21, spd: 1.20, stam: 1.60, armor: .92,  drain: .55, rate: 2.2,  min: 16, start: 76, lock: 20,  collapse: 70,  weak: 30,  lvl: 110, taiSP: 575, pvp: .45,
    color: "#ffe14a", eye: "#fff7a8", trail: "#fff07a", aura: "arcs", desc: "Bones crack like thunder. Heavy impacts and finishers; small arcs snap off the body." },
  { n: 6, id: "stormheart", name: "Stormheart Lock",  title: "Sixth Lock",   dmg: 1.51, aspd: 1.25, spd: 1.25, stam: 1.65, armor: .90,  drain: .8,  rate: 2.9,  min: 22, start: 70, lock: 35,  collapse: 95,  weak: 50,  lvl: 130, taiSP: 590, pvp: .42,
    color: "#3fcf8e", eye: "#b9ffd9", trail: "#5af0a8", aura: "vortex", desc: "The heart becomes a storm: a green vortex, launchers and air pressure on every swing." },
  { n: 7, id: "azureascent",name: "Azure Ascent Lock",title: "Seventh Lock", dmg: 1.66, aspd: 1.29, spd: 1.30, stam: 1.70, armor: .88,  drain: 1.15,rate: 3.9,  min: 30, start: 60, lock: 60,  collapse: 140, weak: 90,  lvl: 150, taiSP: 590, pvp: .4,
    color: "#2f8cff", eye: "#9fd0ff", trail: "#5aa8ff", aura: "azure", desc: "A towering blue aura. The ground cracks and dust lifts around you. The ultimate opens." },
  { n: 8, id: "lastdawn",   name: "Last Dawn Lock",   title: "Eighth Lock",  dmg: 1.90, aspd: 1.36, spd: 1.38, stam: 1.80, armor: .85,  drain: 2.0, rate: 7.5,  min: 60, start: 40, lock: 1800,collapse: 2400,weak: 600, lvl: 170, taiSP: 610, pvp: .35,
    color: "#ff7a1a", eye: "#ffffff", trail: "#ffb347", aura: "dawn", desc: "The final lock. Everything burns at once: dawn-coloured flames, a ruined body after. Opened only at true need." },
];
export const G125_MAX = 8;
export const G125_WEAK_MUL = 0.85;      // spent body: melee and run speed multiplier while weak
export const G125_REC_RATE = 1.6;       // meter recovered per second while closed and not locked out
export const G125_STACK_CAP = 1.12;     // total melee multiplier from everything else may add at most +12% on top of the lock
export const G125_HB_MS = 5000;         // client heartbeat while a lock is open
export const G125_HB_LOST_MS = 20000;   // no heartbeat for this long = closed by the server, charged up to here
export const G125_STEP_MS = 1500;       // minimum gap between two openings (no spam)
export const G125_DIRECT_MAX = 3;       // from closed you may open straight to lock 1..3; above that, one step at a time
export const G125_G8_ARM_MS = 15000;    // the Eighth Lock needs a second confirm within 15 s
export const G125_MASTERY_UNLOCK = 50;  // mastery of lock k needed before the trial for lock k+1
export const G125_MASTERY_PER_HB = 3;   // max mastery per heartbeat (only with real hits since the last heartbeat)

/* ---------- full Taijutsu build ----------
   Read only from the SAVED skill tree (profile.skills, v2: the permanent allocation the server already validates on cloud
   save), the equipped weapon and the level. Temporary buffs, pills, items, codes, transformations and clan bonuses are
   never read, so none of them can make a player eligible. */
export const G125_ELIG = {
  taiSP: 520,            // SP in the Taijutsu tree (attribute ladders not counted); the whole tree is 614
  req: [["t_master", 1], ["t_cap", 1], ["t_fort", 1], ["tk_combatant", 1]],
  str: 150,              // STR from the Body Conditioning ladders (t_cond1..3)
  offCap: 60,            // SP allowed in Ninjutsu + Genjutsu + Kenjutsu + Bukijutsu together
  weapon: "fist",        // no sword or kunai equipped
  lvl: 60,
  perGate: { 7: [["tk_spirit", 1]], 8: [["tk_spirit", 1], ["tk_legend", 1]] },
};
export function g125Cat(id) {
  id = String(id || ""); const p = id.split("_")[0];
  if (/^t_cond\d$/.test(id)) return "str";
  if (p === "t" || p === "tk") return "tai";
  if (/^n_res\d$/.test(id)) return "chk";
  if (p === "n" || p === "nk" || p === "j") return "nin";
  if (p === "g") return "gen";
  if (p === "k") return "ken";
  if (p === "b") return "buki";
  return "other";
}
/* costOf(id, rank) -> SP paid for that rank (1-based). Client passes the NODES costs, the server SK_T costs. */
export function g125Summary(nodes, costOf) {
  const out = { tai: 0, str: 0, off: 0, owned: {} };
  if (!nodes || typeof nodes !== "object") return out;
  for (const id of Object.keys(nodes)) {
    const r = Math.max(0, Math.min(999, Math.floor(+nodes[id] || 0))); if (!r) continue;
    const c = g125Cat(id); out.owned[id] = r;
    if (c === "str") { out.str += r; continue; }
    let sp = 0; for (let k = 1; k <= r; k++) { const v = +costOf(id, k); sp += isFinite(v) && v > 0 ? v : 0; }
    if (c === "tai") out.tai += sp; else if (c === "nin" || c === "gen" || c === "ken" || c === "buki") out.off += sp;
  }
  return out;
}
/* -> { ok, gate (highest lock the BUILD allows, 0..8), why: [reasons for the first missing lock] } */
export function g125Eligible(sum, ctx) {
  const E = G125_ELIG, why = [], lvl = Math.floor(+ctx.level || 0), weapon = String(ctx.weapon || "fist");
  if (sum.tai < E.taiSP) why.push("Taijutsu tree: " + sum.tai + "/" + E.taiSP + " SP");
  for (const [id, r] of E.req) if ((sum.owned[id] || 0) < r) why.push("Missing Taijutsu skill: " + id);
  if (sum.str < E.str) why.push("Body Conditioning STR: " + sum.str + "/" + E.str);
  if (sum.off > E.offCap) why.push("Too much Ninjutsu/Genjutsu/weapon training: " + sum.off + " SP (max " + E.offCap + ")");
  if (weapon !== E.weapon) why.push("Fight bare-handed (unequip your " + weapon + ")");
  if (lvl < E.lvl) why.push("Level " + lvl + "/" + E.lvl);
  if (ctx.issues && ctx.issues.length) why.push("Skill tree failed the server check");
  if (why.length) return { ok: false, gate: 0, why };
  let gate = 0; const wn = [];
  for (let k = 1; k <= G125_MAX; k++) {
    const G = G125_GATES[k], miss = [];
    if (lvl < G.lvl) miss.push("Level " + lvl + "/" + G.lvl);
    if (sum.tai < G.taiSP) miss.push("Taijutsu tree " + sum.tai + "/" + G.taiSP + " SP");
    for (const [id, r] of (E.perGate[k] || [])) if ((sum.owned[id] || 0) < r) miss.push("Missing Taijutsu skill: " + id);
    if (miss.length) { wn.push(...miss); break; }
    gate = k;
  }
  return { ok: true, gate, why: wn };
}
/* stable hash of what eligibility was computed from (build switch detection) */
export function g125Hash(sum, ctx) {
  const s = [sum.tai, sum.str, sum.off, Object.keys(sum.owned).sort().map((k) => k + ":" + sum.owned[k]).join(","), String(ctx.weapon || "fist")].join("|");
  let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36);
}

/* ---------- quest "The Body's Limit" (stages 0..8) ---------- */
export const G125_QUEST = [
  { s: 1, id: "rumors",   name: "Rumors of the Iron Hermit", obj: "Find 3 clues about a hermit who trains the body past its limits (scrawled notes, cracked training posts, a broken weight).", clues: 3 },
  { s: 2, id: "discover", name: "The Hollow Cedar",         obj: "Follow the clues to the hidden clearing and find the hermit." },
  { s: 3, id: "speak",    name: "An Old Man and a Boulder", obj: "Speak to Garan Tetsuo." },
  { s: 4, id: "prove",    name: "Nothing but Fists",        obj: "Show Garan a full Taijutsu build (Taijutsu tree, Body Conditioning, bare hands, no Ninjutsu/Genjutsu/weapon training)." },
  { s: 5, id: "intro",    name: "The Body Is the Weapon",   obj: "Hear the first lesson: what the locks are and what they cost." },
  { s: 6, id: "trial",    name: "Cedar Run",                obj: "Endurance and movement: run the cedar ring course and keep going until Garan says stop." },
  { s: 7, id: "return",   name: "Back to the Hermit",       obj: "Return to Garan Tetsuo." },
  { s: 8, id: "begin",    name: "The First Lock",           obj: "Begin your training: Garan loosens the Kindling Lock." },
];
/* ---------- trials. gate = the lock this trial unlocks. prev = lock that must be OPEN on the server during the trial
   for at least `open` seconds (the server checks its own activation log). Client metrics are capped by plausibility. ---------- */
export const G125_TRIALS = {
  1: { id: "cedar",     kind: "movement+endurance", name: "Cedar Run",          minSec: 40, maxSec: 240, prev: 0, open: 0,  need: { rings: 8, hits: 0 },  desc: "Eight cedar rings in order, then keep moving for the rest of the run without stopping for more than 3 s." },
  2: { id: "longbreath",kind: "endurance",          name: "Long Breath",        minSec: 60, maxSec: 300, prev: 1, open: 45, need: { hits: 30 },          desc: "Hold the Kindling Lock and keep fighting Garan's training posts for a full minute." },
  3: { id: "stepping",  kind: "movement",           name: "Stepping Stones",    minSec: 35, maxSec: 240, prev: 2, open: 25, need: { rings: 10 },         desc: "Ten stepping-stone rings across the stream, dashing, in under four minutes with the Tidebreath Lock open." },
  4: { id: "chain",     kind: "combo",              name: "Unbroken Chain",     minSec: 30, maxSec: 240, prev: 3, open: 20, need: { hits: 40, combo: 12 },desc: "A 12-hit combo without being hit, and 40 hits in all, under the Ironpulse Lock." },
  5: { id: "drum",      kind: "timing",             name: "War Drum",           minSec: 40, maxSec: 240, prev: 4, open: 25, need: { perfect: 10 },      desc: "Strike on Garan's drum beat. Ten perfect strikes with the Crimson Vein Lock open." },
  6: { id: "shadow",    kind: "spar",               name: "Shadow Spar",        minSec: 45, maxSec: 360, prev: 5, open: 30, need: { hits: 50, win: 1 },  desc: "Spar Garan's Iron Shadow (a hard training duel) and win under the Thunderbone Lock." },
  7: { id: "gauntlet",  kind: "spar+endurance",     name: "Cedar Gauntlet",     minSec: 70, maxSec: 420, prev: 6, open: 25, need: { hits: 80, win: 1 },  desc: "Three waves of Garan's sparring partners, then his Iron Shadow, under the Stormheart Lock." },
  8: { id: "lastdawn",  kind: "final event",        name: "The Hermit's Dawn",  minSec: 90, maxSec: 600, prev: 7, open: 15, need: { hits: 120, win: 1 }, desc: "Garan opens his own locks. Survive and defeat him under the Azure Ascent Lock." },
};
export const G125_TRIAL_HIT_RATE = 4;   // at most 4 hits per second can count
export const G125_TRIAL_PERF_RATE = 0.5;// at most one perfect beat every 2 s

/* ---------- techniques (one per lock, used through the trainer's panel / quick button; Taijutsu only).
   seq = combat119 moves (via the game's own melee states) with lunges; mul = damage of the technique's own strike
   (times the lock multiplier, melee only). cd seconds, stam stamina, ex = extra exhaustion. ---------- */
export const G125_TECH = [
  { id: "t125_kindle",  gate: 1, tier: "early",    name: "Kindling Rush",        cd: 6,   stam: 18, ex: 1,  mul: 1.4, reach: 2.4, lunge: 3,  seq: ["light1", "light2", "light3"], hits: 1, launch: 0, desc: "Three quick strikes stepping forward." },
  { id: "t125_tide",    gate: 2, tier: "early",    name: "Tide-Step Strike",     cd: 7,   stam: 20, ex: 1,  mul: 1.8, reach: 2.6, lunge: 6,  seq: ["light1", "heavy"], hits: 1, launch: 0,           desc: "A gliding dash that ends in a heavy strike." },
  { id: "t125_iron",    gate: 3, tier: "early",    name: "Iron Ascent",          cd: 9,   stam: 24, ex: 2,  mul: 2.0, reach: 2.4, lunge: 2,  seq: ["light3", "heavy"], hits: 1, launch: 7,           desc: "An aerial launcher: knock the target up and follow." },
  { id: "t125_crimson", gate: 4, tier: "middle",   name: "Crimson Hundred",      cd: 12,  stam: 30, ex: 3,  mul: 0.8, reach: 2.6, lunge: 4,  seq: ["light1", "light2", "light1", "light2", "light3"], hits: 5, launch: 0, desc: "A red-blurred rush of strikes." },
  { id: "t125_thunder", gate: 5, tier: "middle",   name: "Thunderbone Impact",   cd: 14,  stam: 34, ex: 4,  mul: 3.4, reach: 2.8, lunge: 5,  seq: ["light2", "heavy"], hits: 1, launch: 3,           desc: "One crushing impact finisher with a shockwave." },
  { id: "t125_storm",   gate: 6, tier: "advanced", name: "Stormheart Shatter",   cd: 16,  stam: 38, ex: 5,  mul: 1.3, reach: 3.2, lunge: 7,  seq: ["light1", "light3", "light2", "heavy"], hits: 3, launch: 9, desc: "Launch, chase through the air, slam down." },
  { id: "t125_azure",   gate: 7, tier: "ultimate", name: "Azure Comet Barrage",  cd: 60,  stam: 60, ex: 12, mul: 1.6, reach: 3.6, lunge: 9,  seq: ["light1", "light2", "light3", "light1", "light2", "heavy"], hits: 6, launch: 4, desc: "Ultimate. A blue comet of strikes from every angle, ending in a ground-cracking blow." },
  { id: "t125_dawn",    gate: 8, tier: "final",    name: "Last Dawn Severance",  cd: 300, stam: 90, ex: 20, mul: 9.0, reach: 4.0, lunge: 12, seq: ["light3", "heavy"], hits: 1, launch: 10,         desc: "Final signature. Everything in one kick that splits the air. Once per opening of the Eighth Lock." },
];
export const G125_TECH_PVP = 0.55;       // technique damage share against players (on top of the lock's own pvp share)

/* ---------- pure state helpers (save record) ---------- */
export function g125Blank() {
  return { v: G125_SAVE_V, q: 0, clues: [], u: 0, hi: 0, m: [0, 0, 0, 0, 0, 0, 0, 0, 0], ex: 0, exAt: 0, lock: 0, weak: 0,
    act: null, tr: null, uses: 0, g8: 0, col: 0, techAt: {}, log: [] };
}
export function g125Fix(r) {
  if (!r || typeof r !== "object" || r.v !== G125_SAVE_V) r = Object.assign(g125Blank(), r && typeof r === "object" ? r : {}, { v: G125_SAVE_V });
  const b = g125Blank();
  for (const k of Object.keys(b)) if (r[k] === undefined) r[k] = b[k];
  r.q = Math.max(0, Math.min(8, r.q | 0)); r.u = Math.max(0, Math.min(8, r.u | 0)); r.hi = Math.max(r.u, Math.max(0, Math.min(8, r.hi | 0)));
  if (!Array.isArray(r.m) || r.m.length !== 9) r.m = b.m.slice();
  r.m = r.m.map((x) => Math.max(0, Math.min(100, +x || 0)));
  r.ex = Math.max(0, Math.min(100, +r.ex || 0)); r.exAt = +r.exAt || 0; r.lock = +r.lock || 0; r.weak = +r.weak || 0;
  if (!Array.isArray(r.clues)) r.clues = []; r.clues = r.clues.filter((x) => typeof x === "string").slice(0, 8);
  if (!r.techAt || typeof r.techAt !== "object") r.techAt = {};
  if (!Array.isArray(r.log)) r.log = []; if (r.log.length > 20) r.log = r.log.slice(-20);
  if (r.act && (typeof r.act !== "object" || !(r.act.g >= 1 && r.act.g <= 8))) r.act = null;
  return r;
}
/* bring the meter to `now`. While open: rises at rate; reaching 100 = collapse (closed, long lockout, weak body). */
export function g125Advance(r, now) {
  now = +now || 0; const from = Math.max(r.exAt || now, 0), dt = Math.max(0, (now - from) / 1000);
  if (r.act) {
    const G = G125_GATES[r.act.g], end = Math.min(now, (r.act.hb || r.act.at) + G125_HB_LOST_MS);
    const live = Math.max(0, (end - from) / 1000);
    const ex0 = r.ex, grow = G.rate * live;
    if (ex0 + grow >= 100) { r.ex = 100; g125Close(r, from + ((100 - ex0) / G.rate) * 1000, "collapse"); }
    else { r.ex = ex0 + grow; if (now > end) g125Close(r, end, "lost"); else { r.exAt = now; return r; } }
    return g125Advance(r, now);
  }
  if (now > (r.lock || 0)) { const since = Math.max(from, r.lock || 0); r.ex = Math.max(0, r.ex - G125_REC_RATE * Math.max(0, (now - since) / 1000)); }
  r.exAt = now; return r;
}
/* close: charge the minimum, start recovery lockout and weakness. reason: off | collapse | lost | build | maint | trans | admin */
export function g125Close(r, now, reason) {
  if (!r.act) return r; const G = G125_GATES[r.act.g];
  const paid = r.act.ex0 !== undefined ? r.ex - r.act.ex0 : 0;
  if (paid < G.min) r.ex = Math.min(100, r.ex + (G.min - paid));
  const col = reason === "collapse" || r.ex >= 100;
  r.lock = Math.max(r.lock || 0, now + (col ? G.collapse : G.lock) * 1000);
  r.weak = Math.max(r.weak || 0, now + (col ? Math.max(G.weak, 20) : G.weak) * 1000);
  if (col) r.col = (r.col | 0) + 1;
  if (r.act.g === 8) r.g8 = now;
  r.log.push({ t: now, g: r.act.g, d: Math.round((now - r.act.at) / 100) / 10, why: reason || "off" }); if (r.log.length > 20) r.log.shift();
  r.act = null; r.oAt = now; r.exAt = now; return r;
}
/* can lock k be opened right now? -> { ok, why } (r must be advanced to now first) */
export function g125CanOpen(r, k, now, elig) {
  k = k | 0; if (k < 1 || k > 8) return { ok: false, why: "No such lock" };
  if (!elig || !elig.ok) return { ok: false, why: "Your build is not a full Taijutsu build" };
  if (k > r.u) return { ok: false, why: "You have not been taught that lock yet" };
  if (k > elig.gate) return { ok: false, why: "Your build is not strong enough for that lock" };
  if (now < (r.lock || 0)) return { ok: false, why: "Your body is still recovering (" + Math.ceil((r.lock - now) / 1000) + " s)" };
  const G = G125_GATES[k];
  if (r.ex > G.start) return { ok: false, why: "Too exhausted for the " + G.name };
  if (r.ex + G.min > 100) return { ok: false, why: "Too exhausted" };
  const cur = r.act ? r.act.g : 0;
  if (cur && k <= cur) return { ok: false, why: "That lock is already open" };
  if (!cur && now - (r.oAt || 0) < G125_STEP_MS) return { ok: false, why: "Too fast" };
  if (!cur && k > G125_DIRECT_MAX) return { ok: false, why: "Open the locks one by one (up to the third at once)" };
  if (cur && k !== cur + 1) return { ok: false, why: "Open the next lock first" };
  if (r.act && now - (r.act.step || r.act.at) < G125_STEP_MS) return { ok: false, why: "Too fast" };
  return { ok: true };
}
export function g125Open(r, k, now, hash) {
  const step = now;
  if (r.act) { r.act.g = k; r.act.step = step; r.act.hb = now; r.act.hash = hash; if (k > (r.act.top || 0)) r.act.top = k; }
  else r.act = { g: k, at: now, step, hb: now, ex0: r.ex, hash, top: k, hits: 0, tech: {} };
  r.oAt = now; r.uses = (r.uses | 0) + 1; r.exAt = now; return r;
}
/* the unlock rule: trial for lock k may start only when lock k-1 is taught and mastered, quest done, build allows k */
export function g125CanTrial(r, k, elig) {
  k = k | 0; if (k < 1 || k > 8) return { ok: false, why: "No such trial" };
  if (k === 1) { if (r.q < 5) return { ok: false, why: "Garan has not shown you the way yet" }; if (r.u >= 1) return { ok: false, why: "Already done" }; }
  else {
    if (r.u !== k - 1) return { ok: false, why: r.u >= k ? "Already done" : "Earlier locks first. No skipping." };
    if ((r.m[k - 1] || 0) < G125_MASTERY_UNLOCK) return { ok: false, why: "Master the " + G125_GATES[k - 1].name + " first (" + Math.floor(r.m[k - 1] || 0) + "/" + G125_MASTERY_UNLOCK + ")" };
  }
  if (!elig || !elig.ok) return { ok: false, why: "Your build is not a full Taijutsu build" };
  if (elig.gate < k) return { ok: false, why: (elig.why && elig.why[0]) || "Your build is not strong enough yet" };
  return { ok: true };
}
/* stacking: final melee multiplier while a lock is open. other = product of every other multiplier the game applied. */
export function g125Stack(gateDmg, other, pvp, pvpShare) {
  let g = gateDmg; if (pvp) g = 1 + (gateDmg - 1) * pvpShare;
  const o = Math.max(0, +other || 1);
  return g * Math.min(o, G125_STACK_CAP);
}
