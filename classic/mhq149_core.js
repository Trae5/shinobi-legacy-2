// up149 client copy
// -- core149 begin --
// Mission HQ core (up149). Pure, deterministic, no DOM, no storage, no imports.
// The SAME text is embedded in srv199/worker.js (server, authoritative for runs, grades and HQ rewards) and in
// mhq149_core.js (client: cards, tracker, offline preview). up149/test/run.mjs checks that both copies are identical.
// Mission chains are called "mission chains" everywhere. Every HQ mission id starts with "m149_".
const M149_VERSION = "m149.1";
const M149_RANKS = ["D", "C", "B", "A", "S"];
const M149_CATS = ["D", "C", "B", "A", "S", "special", "village", "daily", "world"];
const M149_VILLAGES = ["leaf", "sand", "mist", "cloud", "stone"];
// objective kinds: kill/train/jutsu/talk/read count game progress events (the game's own tc() calls), collect reads the
// inventory, time is "finish inside s seconds", noko is "never get knocked out". opt:1 = optional (bonus only).
// fail kinds: time (run out of time), ko (knocked out). squad = [min, max] party size (1 = solo allowed).
const M149_MISSIONS = [
  // ---- village missions (one pair per village, given by that village's Mission Commander)
  { id: "m149_leaf_watch", cat: "village", vil: "leaf", rank: "D", title: "Lantern Watch", desc: "Rogues test the lantern line at dusk. Thin them out, then report to the Commander.", obj: [{ k: "kill", t: "rogue", n: 4 }, { k: "talk", t: "cmd", n: 1 }, { k: "time", n: 420, opt: 1 }], fail: [], squad: [1, 4], loc: "Leaf training fields", xp: 260, ryo: 120 },
  { id: "m149_leaf_roots", cat: "village", vil: "leaf", rank: "C", title: "Roots of the Old Forest", desc: "The healers need moonleaf before the storm. Gather it and keep your guard up.", obj: [{ k: "collect", t: "herb", n: 4 }, { k: "kill", t: "rogue", n: 3 }, { k: "noko", n: 1, opt: 1 }], fail: [{ k: "time", n: 900 }], squad: [1, 4], loc: "Leaf forest edge", xp: 700, ryo: 300, minLevel: 3 },
  { id: "m149_sand_caravan", cat: "village", vil: "sand", rank: "D", title: "Dune Caravan Escort", desc: "A spice caravan crosses at noon. Clear the raiders that shadow it.", obj: [{ k: "kill", t: "rogue", n: 5 }, { k: "time", n: 480, opt: 1 }], fail: [], squad: [1, 4], loc: "Sand dune road", xp: 300, ryo: 140 },
  { id: "m149_sand_glass", cat: "village", vil: "sand", rank: "B", title: "Glassfield Sentinels", desc: "Raiders hide among the glass dunes. Drill, then strike as a squad.", obj: [{ k: "train", t: "dummy", n: 20 }, { k: "kill", t: "rogue", n: 12 }, { k: "noko", n: 1, opt: 1 }], fail: [{ k: "ko" }], squad: [2, 4], loc: "Sand glassfields", xp: 2300, ryo: 900, minLevel: 6 },
  { id: "m149_mist_fog", cat: "village", vil: "mist", rank: "C", title: "Fog Lantern Relay", desc: "Relight the harbor fog lanterns with chakra while rogues prowl the docks.", obj: [{ k: "jutsu", t: "any", n: 8 }, { k: "kill", t: "rogue", n: 4 }, { k: "time", n: 600, opt: 1 }], fail: [], squad: [1, 4], loc: "Mist harbor", xp: 720, ryo: 310, minLevel: 3 },
  { id: "m149_mist_tide", cat: "village", vil: "mist", rank: "A", title: "Riptide Ambush", desc: "A rogue cell lands at low tide. Break them before the tide turns.", obj: [{ k: "kill", t: "rogue", n: 25 }, { k: "kill", t: "boss", n: 1 }, { k: "noko", n: 1, opt: 1 }], fail: [{ k: "time", n: 1500 }, { k: "ko" }], squad: [2, 4], loc: "Mist tidal flats", xp: 6800, ryo: 2200, minLevel: 10 },
  { id: "m149_cloud_spire", cat: "village", vil: "cloud", rank: "C", title: "Spire Wind Drills", desc: "The Commander wants your form sharp before the storm season.", obj: [{ k: "train", t: "dummy", n: 30 }, { k: "jutsu", t: "any", n: 6 }, { k: "time", n: 540, opt: 1 }], fail: [], squad: [1, 4], loc: "Cloud spire terrace", xp: 650, ryo: 260, minLevel: 3 },
  { id: "m149_cloud_bolt", cat: "village", vil: "cloud", rank: "B", title: "Thunderpass Patrol", desc: "Raiders use the storm to cross the pass. Hold the line.", obj: [{ k: "kill", t: "rogue", n: 15 }, { k: "talk", t: "cmd", n: 1 }, { k: "noko", n: 1, opt: 1 }], fail: [{ k: "time", n: 1200 }], squad: [1, 4], loc: "Cloud thunderpass", xp: 2200, ryo: 850, minLevel: 6 },
  { id: "m149_stone_quarry", cat: "village", vil: "stone", rank: "D", title: "Quarry Shake-Down", desc: "Thieves raid the quarry carts. Chase them off and bring back the supplies.", obj: [{ k: "kill", t: "rogue", n: 4 }, { k: "collect", t: "herb", n: 2 }], fail: [], squad: [1, 4], loc: "Stone quarry", xp: 280, ryo: 130 },
  { id: "m149_stone_wall", cat: "village", vil: "stone", rank: "S", title: "The Granite Wall", desc: "A war band marches on the cliff wall. Only a full squad can hold it.", obj: [{ k: "kill", t: "rogue", n: 60 }, { k: "kill", t: "boss", n: 3 }, { k: "noko", n: 1, opt: 1 }], fail: [{ k: "time", n: 2700 }, { k: "ko" }], squad: [3, 4], loc: "Stone cliff wall", xp: 22000, ryo: 7000, minLevel: 14 },
  // ---- mission chains (step by step; each step unlocks the next)
  { id: "m149_ch_ember1", cat: "special", rank: "C", chain: "ember", step: 1, title: "Ember Trail I: Ashes", desc: "Burned camps dot the forest. Find out who lit them.", obj: [{ k: "kill", t: "rogue", n: 6 }, { k: "talk", t: "cmd", n: 1 }], fail: [], squad: [1, 4], loc: "Any village outskirts", xp: 600, ryo: 250, minLevel: 3 },
  { id: "m149_ch_ember2", cat: "special", rank: "B", chain: "ember", step: 2, req: "m149_ch_ember1", title: "Ember Trail II: Smoke Signals", desc: "The arsonists signal with chakra flares. Answer them in kind and follow.", obj: [{ k: "jutsu", t: "any", n: 12 }, { k: "kill", t: "rogue", n: 12 }, { k: "time", n: 900, opt: 1 }], fail: [], squad: [1, 4], loc: "Any village outskirts", xp: 2000, ryo: 800, minLevel: 6 },
  { id: "m149_ch_ember3", cat: "special", rank: "A", chain: "ember", step: 3, req: "m149_ch_ember2", title: "Ember Trail III: The Kindler", desc: "Their leader waits at the old camp. End this.", obj: [{ k: "kill", t: "boss", n: 2 }, { k: "kill", t: "rogue", n: 20 }, { k: "noko", n: 1, opt: 1 }], fail: [{ k: "ko" }], squad: [1, 4], loc: "Old rogue camp", xp: 7200, ryo: 2400, minLevel: 10 },
  { id: "m149_ch_tide1", cat: "special", rank: "D", chain: "tide", step: 1, title: "Paper Tide I: Lost Letters", desc: "Messenger scrolls went missing. Ask the Commander, then search the fields.", obj: [{ k: "talk", t: "cmd", n: 1 }, { k: "collect", t: "herb", n: 2 }], fail: [], squad: [1, 4], loc: "Your home village", xp: 220, ryo: 100 },
  { id: "m149_ch_tide2", cat: "special", rank: "C", chain: "tide", step: 2, req: "m149_ch_tide1", title: "Paper Tide II: Couriers", desc: "The thieves were couriers turned rogue. Catch them on the road.", obj: [{ k: "kill", t: "rogue", n: 8 }, { k: "time", n: 600, opt: 1 }], fail: [], squad: [1, 4], loc: "Village roads", xp: 680, ryo: 280, minLevel: 3 },
  // ---- legend intel (up148): completing it counts as a finished mission, which is what feeds legend intel clues
  { id: "m149_intel", cat: "special", rank: "B", intel: 1, repeat: 1, title: "Whispers of a Legend", desc: "Old scouts speak of lost techniques. Clear their route and listen to what they found.", obj: [{ k: "kill", t: "rogue", n: 10 }, { k: "jutsu", t: "any", n: 6 }, { k: "time", n: 900, opt: 1 }], fail: [], squad: [1, 4], loc: "Wilds beyond the gate", xp: 1600, ryo: 500, minLevel: 6, daily: 1 },
  // ---- daily HQ missions (one run per day each, next to the game's own dailies)
  { id: "m149_d_rounds", cat: "daily", rank: "D", repeat: 1, daily: 1, title: "Morning Rounds", desc: "Walk the line, check on the Commander, and clear a few troublemakers.", obj: [{ k: "kill", t: "rogue", n: 3 }, { k: "talk", t: "cmd", n: 1 }], fail: [], squad: [1, 4], loc: "Your village", xp: 220, ryo: 110 },
  { id: "m149_d_focus", cat: "daily", rank: "C", repeat: 1, daily: 1, title: "Focus Discipline", desc: "Drills and chakra control, done fast and clean.", obj: [{ k: "train", t: "dummy", n: 20 }, { k: "jutsu", t: "any", n: 5 }, { k: "time", n: 420, opt: 1 }], fail: [], squad: [1, 4], loc: "Training grounds", xp: 520, ryo: 180, minLevel: 3 },
  // ---- emergency missions (one per village per day, picked by M149_emergency; timed)
  { id: "m149_e_raid", cat: "village", emerg: 1, rank: "C", repeat: 1, daily: 1, title: "Emergency: Gate Raid", desc: "Raiders hit the gate. Drop everything and hold it.", obj: [{ k: "kill", t: "rogue", n: 8 }, { k: "noko", n: 1, opt: 1 }], fail: [{ k: "time", n: 480 }], squad: [1, 4], loc: "Village gate", xp: 900, ryo: 400, minLevel: 2 },
  { id: "m149_e_medic", cat: "village", emerg: 1, rank: "D", repeat: 1, daily: 1, title: "Emergency: Medic Shortage", desc: "The infirmary is out of herbs. Bring what you can, fast.", obj: [{ k: "collect", t: "herb", n: 3 }, { k: "time", n: 240, opt: 1 }], fail: [{ k: "time", n: 600 }], squad: [1, 4], loc: "Village infirmary", xp: 420, ryo: 220 },
  { id: "m149_e_beast", cat: "village", emerg: 1, rank: "B", repeat: 1, daily: 1, title: "Emergency: Rampaging Leader", desc: "A rogue captain breaks through. Bring him down before he reaches the market.", obj: [{ k: "kill", t: "boss", n: 1 }, { k: "kill", t: "rogue", n: 6 }], fail: [{ k: "time", n: 900 }, { k: "ko" }], squad: [1, 4], loc: "Village market road", xp: 2400, ryo: 900, minLevel: 6 },
  // ---- world events (one active per week, picked by M149_worldEvent)
  { id: "m149_w_eclipse", cat: "world", rank: "A", repeat: 1, daily: 1, world: 1, title: "World Event: Crimson Eclipse", desc: "Rogues swarm under the red moon. Every village fights; every squad counts.", obj: [{ k: "kill", t: "rogue", n: 30 }, { k: "kill", t: "boss", n: 1 }, { k: "noko", n: 1, opt: 1 }], fail: [], squad: [1, 4], loc: "All villages", xp: 5200, ryo: 1800, minLevel: 8 },
  { id: "m149_w_bloom", cat: "world", rank: "C", repeat: 1, daily: 1, world: 1, title: "World Event: Spirit Bloom", desc: "Spirit herbs bloom for one week. Harvest and guard the fields.", obj: [{ k: "collect", t: "herb", n: 5 }, { k: "kill", t: "rogue", n: 5 }, { k: "time", n: 720, opt: 1 }], fail: [], squad: [1, 4], loc: "All villages", xp: 900, ryo: 420, minLevel: 2 },
];
const M149_BY_ID = Object.fromEntries(M149_MISSIONS.map((m) => [m.id, m]));
// the game's own missions (m206 Lo) by id: [rank, xp, ryo]. HQ runs on them only add a performance bonus on top of the
// reward the game already pays; the server needs the base to size that bonus.
const M149_LEGACY = { errand: ["D", 120, 60], herbs: ["D", 180, 90], sweep: ["C", 480, 220], jonin: ["C", 1400, 500], sealedbeast: ["S", 7500, 5000],
  ren_race: ["D", 130, 60], mika_supplies: ["D", 130, 60], gen_lesson: ["D", 150, 70], drills: ["D", 150, 50], first_jutsu: ["D", 180, 60], herbs2: ["D", 230, 110],
  thin_ranks: ["C", 780, 320], drills2: ["C", 540, 140], jutsu_drill: ["C", 660, 180], pill_run: ["C", 600, 260], shuriken_run: ["C", 600, 240],
  forest_purge: ["B", 2100, 800], kurogane2: ["B", 3200, 1000], jutsu_master: ["B", 1950, 600], elder_mori: ["B", 1200, 300],
  rogue_war: ["A", 6300, 2000], severed_blade: ["A", 8800, 2400], sage_training: ["A", 4900, 900], kage_trial: ["S", 20000, 6000], kage_trial2: ["S", 24000, 7000],
  daily_patrol: ["D", 300, 150], daily_herbs: ["D", 200, 110], daily_drills: ["D", 180, 60] };
const M149_SRV = { runsMax: 6, histMax: 40, txMax: 80, runTtl: 6 * 3600000, dayRuns: 60, dayXp: 90000, dayRyo: 30000, legacyBonusMax: 0.35 };
// grade thresholds and the bonus each grade adds to the base reward
const M149_GRADES = [["S", 90, 0.5], ["A", 75, 0.3], ["B", 55, 0.15], ["C", 0, 0]];
function M149_hash(s) { s = String(s); let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
function M149_dayKey(now) { const d = new Date(+now || 0); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); }
function M149_weekKey(now) { return Math.floor((+now || 0) / (7 * 86400000)); }
function M149_num(v, lo, hi) { v = +v; if (!isFinite(v)) v = lo; return Math.max(lo, Math.min(hi, v)); }
function M149_isHq(id) { return typeof id === "string" && Object.prototype.hasOwnProperty.call(M149_BY_ID, id); }
function M149_isLegacy(id) { return typeof id === "string" && Object.prototype.hasOwnProperty.call(M149_LEGACY, id); }
function M149_rankOf(id) { return M149_isHq(id) ? M149_BY_ID[id].rank : M149_isLegacy(id) ? M149_LEGACY[id][0] : ""; }
function M149_primary(m) { return (m && m.obj ? m.obj : []).filter((o) => !o.opt && o.k !== "time" && o.k !== "noko"); }
function M149_optional(m) { return (m && m.obj ? m.obj : []).filter((o) => o.opt); }
function M149_timeLimit(m) { const f = (m && m.fail ? m.fail : []).find((x) => x.k === "time"); return f ? f.n : 0; }
// the fastest a real player could finish: a few seconds per kill, collect, talk, drill
function M149_minSecs(m) {
  const per = { kill: 3, collect: 2.5, talk: 2, train: 0.5, jutsu: 1, read: 2 }; let s = 0;
  for (const o of M149_primary(m)) s += (per[o.k] || 1) * (o.t === "boss" ? 6 : 1) * (o.n | 0);
  return Math.max(8, Math.round(s * 0.6));
}
// one emergency per village per day; one world event per week
function M149_emergency(day, vid) { const E = M149_MISSIONS.filter((m) => m.emerg); return E[M149_hash("emerg|" + day + "|" + vid) % E.length].id; }
function M149_worldEvent(now) { const W = M149_MISSIONS.filter((m) => m.world); return W[M149_hash("world|" + M149_weekKey(now)) % W.length].id; }
// is this HQ mission offered right now (emergency and world event rotation)?
function M149_offered(id, now, vid) {
  const m = M149_BY_ID[id]; if (!m) return M149_isLegacy(id);
  if (m.emerg) return M149_VILLAGES.some((v) => (!vid || v === vid) && M149_emergency(M149_dayKey(now), v) === id);
  if (m.world) return M149_worldEvent(now) === id;
  return true;
}
// performance score 0..100 from what the run reports (clamped; the server re-clamps with its own clock)
// perf = { secs, opt (optional objectives met), ko (knock-outs), share (0..1 of the squad's work done by this player), squad }
function M149_score(m, perf) {
  perf = perf || {}; const optN = M149_optional(m).length, opt = M149_num(perf.opt, 0, optN), ko = M149_num(perf.ko, 0, 9);
  const secs = M149_num(perf.secs, 0, 86400), lim = M149_timeLimit(m) || Math.max(300, M149_minSecs(m) * 6);
  const speed = Math.max(0, Math.min(1, 1 - (secs - M149_minSecs(m)) / Math.max(1, lim))); // 1 = as fast as possible
  const squad = M149_num(perf.squad, 1, 4), share = squad > 1 ? M149_num(perf.share, 0, 1) : 1;
  let s = 45 + speed * 25 + (optN ? (opt / optN) * 25 : 15) - ko * 12 + Math.min(1, share * squad) * 5;
  return Math.round(M149_num(s, 0, 100));
}
function M149_grade(score) { for (const g of M149_GRADES) if (score >= g[1]) return g[0]; return "C"; }
function M149_bonusPct(grade) { const g = M149_GRADES.find((x) => x[0] === grade); return g ? g[2] : 0; }
// what a finished run pays. HQ missions: base + grade bonus (squad bonus +5% per extra member, max +15%).
// game missions: only the grade bonus (the game already paid the base), capped at legacyBonusMax of the base.
function M149_reward(id, grade, squad) {
  const pct = M149_bonusPct(grade) + Math.min(0.15, Math.max(0, (M149_num(squad, 1, 4) - 1) * 0.05));
  if (M149_isHq(id)) { const m = M149_BY_ID[id]; return { xp: Math.round(m.xp * (1 + pct)), ryo: Math.round(m.ryo * (1 + pct)), base: { xp: m.xp, ryo: m.ryo }, pct }; }
  if (M149_isLegacy(id)) { const L = M149_LEGACY[id], p = Math.min(M149_SRV.legacyBonusMax, pct); return { xp: Math.round(L[1] * p), ryo: Math.round(L[2] * p), base: { xp: 0, ryo: 0 }, pct: p }; }
  return { xp: 0, ryo: 0, base: { xp: 0, ryo: 0 }, pct: 0 };
}
// can this player start this mission? st = { level, rank (0..), squad }, P = server or client record (done{}, day{})
function M149_canStart(id, st, P, now) {
  st = st || {}; P = P || {}; const m = M149_BY_ID[id];
  if (!m && !M149_isLegacy(id)) return "Unknown mission";
  if (!m) { const dl = /^daily_/.test(id); if (!dl && P.done && P.done[id]) return "Already completed"; if (dl && P.day && P.day.k === M149_dayKey(now) && P.day.ran && P.day.ran[id]) return "Already done today"; return ""; }
  if (m.minLevel && (st.level | 0) < m.minLevel) return "Needs level " + m.minLevel;
  if (m.req && !(P.done && P.done[m.req])) return "Finish the previous step of this mission chain first";
  if (!m.repeat && P.done && P.done[id]) return "Already completed";
  if (m.daily && P.day && P.day.k === M149_dayKey(now) && P.day.ran && P.day.ran[id]) return "Already done today";
  if (!M149_offered(id, now)) return "Not offered right now";
  const sq = M149_num(st.squad, 1, 4); if (sq < m.squad[0]) return "Needs a squad of " + m.squad[0]; if (sq > m.squad[1]) return "Squad too large";
  return "";
}
function M149_newP() { return { v: 1, runs: {}, hist: [], done: {}, tx: {}, txo: [], day: { k: 0, xp: 0, ryo: 0, n: 0, ran: {} }, tot: { runs: 0, xp: 0, ryo: 0, best: {} } }; }
// -- core149 end --
export { M149_VERSION, M149_RANKS, M149_CATS, M149_VILLAGES, M149_MISSIONS, M149_BY_ID, M149_LEGACY, M149_SRV, M149_GRADES, M149_hash, M149_dayKey, M149_weekKey, M149_num, M149_isHq, M149_isLegacy, M149_rankOf, M149_primary, M149_optional, M149_timeLimit, M149_minSecs, M149_emergency, M149_worldEvent, M149_offered, M149_score, M149_grade, M149_bonusPct, M149_reward, M149_canStart, M149_newP };
