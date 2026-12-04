// up148 legend148_core.js: the core148 text below is byte-identical to the block in srv198/worker.js.
// -- core148 begin --
// Legendary Jutsu core (up148). Pure, deterministic, no DOM, no storage, no imports, no display names.
// The SAME text is embedded in srv198/worker.js (server, authoritative) and in legend148_core.js (client: panel,
// minigame timing, offline preview). up148/test/run.mjs checks that both copies are identical.
// Technique display names, banners, instructor names and every line of dialogue live only in legend148_cfg.js.
const L148_VERSION = "l148.1";
const L148_TECHS = ["sphere", "blade"];
// three tiers per questline: tier 1 is learned by training, tiers 2 and 3 are evolutions
const L148_TIERS = { sphere: ["sphere1", "sphere2", "sphere3"], blade: ["blade1", "blade2", "blade3"] };
const L148_IDS = ["sphere1", "sphere2", "sphere3", "blade1", "blade2", "blade3"];
const L148_TECH_OF = (id) => (String(id).startsWith("sphere") ? "sphere" : String(id).startsWith("blade") ? "blade" : null);
const L148_TIER_OF = (id) => { const t = L148_TECH_OF(id); return t ? L148_TIERS[t].indexOf(id) + 1 : 0; };
// combat definitions (ids only). power = base damage before chakra scaling; role is the combat job of the tier.
const L148_DEFS = {
  sphere1: { power: 62, cost: 32, cooldown: 9, range: 3.2, radius: 0, knock: 7, stun: 0.35, role: "melee burst", color: "#6fd3ff" },
  sphere2: { power: 96, cost: 48, cooldown: 13, range: 3.6, radius: 4.5, knock: 10, stun: 0.5, role: "close area blast", color: "#8fe6ff" },
  sphere3: { power: 150, cost: 75, cooldown: 22, range: 14, radius: 7, knock: 14, stun: 0.8, role: "thrown siege sphere", color: "#c4f4ff" },
  blade1: { power: 70, cost: 30, cooldown: 8, range: 7, radius: 0, knock: 3, stun: 0.6, role: "piercing dash", color: "#9ec8ff" },
  blade2: { power: 88, cost: 44, cooldown: 12, range: 8, radius: 6, knock: 3, stun: 0.8, role: "chain current (arcs to nearby foes)", color: "#b9dcff" },
  blade3: { power: 132, cost: 64, cooldown: 18, range: 18, radius: 0, knock: 6, stun: 1.0, role: "ranged spear (pierces a line)", color: "#e2f0ff" },
};
// base instability (chance a cast sputters for reduced damage); mastery lowers it, never below the floor
const L148_INSTAB = { 1: 0.22, 2: 0.28, 3: 0.34 };
const L148_INSTAB_FLOOR = 0.02;
// training stages: kind decides the minigame; n targets, win = +- ms window, gap = ms between targets, pass = % hits
const L148_STAGES = {
  sphere: [
    { id: "focus", kind: "ring", n: 6, win: 280, gap: [900, 1500], pass: 67, keys: ["x"] },
    { id: "spin", kind: "dir", n: 8, win: 320, gap: [750, 1150], pass: 70, keys: ["l", "r", "u", "d"] },
    { id: "burst", kind: "rapid", n: 14, win: 210, gap: [280, 430], pass: 70, keys: ["x"] },
    { id: "shape", kind: "balance", n: 8, win: 290, gap: [650, 1050], pass: 75, keys: ["l", "r"] },
  ],
  blade: [
    { id: "affinity", kind: "ring", n: 6, win: 260, gap: [850, 1400], pass: 67, keys: ["x"] },
    { id: "aura", kind: "hold", n: 6, win: 300, gap: [1100, 1700], pass: 70, keys: ["x", "o"] },
    { id: "compress", kind: "ring", n: 8, win: 190, gap: [700, 1100], pass: 72, keys: ["x"] },
    { id: "duel", kind: "duel", n: 10, win: 270, gap: [600, 950], pass: 75, keys: ["s", "b"] },
  ],
};
// evolution challenges (needed for the next tier) and daily mastery exams
const L148_TRIALS = {
  sphere2: { id: "sphere2", kind: "balance", n: 10, win: 240, gap: [600, 950], pass: 78, keys: ["l", "r"] },
  sphere3: { id: "sphere3", kind: "rapid", n: 22, win: 175, gap: [240, 380], pass: 80, keys: ["x"] },
  blade2: { id: "blade2", kind: "duel", n: 12, win: 240, gap: [560, 900], pass: 78, keys: ["s", "b"] },
  blade3: { id: "blade3", kind: "ring", n: 10, win: 165, gap: [650, 1000], pass: 80, keys: ["x"] },
  exam_sphere: { id: "exam_sphere", kind: "dir", n: 10, win: 260, gap: [650, 1000], pass: 75, keys: ["l", "r", "u", "d"] },
  exam_blade: { id: "exam_blade", kind: "duel", n: 10, win: 250, gap: [600, 950], pass: 75, keys: ["s", "b"] },
};
// requirements, mapped to real profile stats (see REPORT.md): level = profile.level, chk/agi/str/vit = profile.attrs,
// missions = profile.missions.done.length, kills = profile.kills, bossKills = profile.bossKills,
// mastery = this module's own mastery %, trial = the tier's evolution challenge passed on the server.
const L148_REQ = {
  accept_sphere: { level: 10, chk: 8 },
  accept_blade: { level: 10, agi: 8 },
  sphere2: { level: 20, chk: 14, missions: 15, mastery: { sphere1: 40 }, trial: "sphere2" },
  sphere3: { level: 30, chk: 22, bossKills: 5, mastery: { sphere2: 60 }, trial: "sphere3" },
  blade2: { level: 20, agi: 14, kills: 150, mastery: { blade1: 40 }, trial: "blade2" },
  blade3: { level: 30, agi: 22, bossKills: 5, mastery: { blade2: 60 }, trial: "blade3" },
  trial_sphere2: { level: 18, mastery: { sphere1: 40 } },
  trial_sphere3: { level: 28, mastery: { sphere2: 60 } },
  trial_blade2: { level: 18, mastery: { blade1: 40 } },
  trial_blade3: { level: 28, mastery: { blade2: 60 } },
};
const L148_STATKEYS = ["level", "chk", "agi", "str", "vit", "missions", "kills", "bossKills"];
// discovery: clues per route event, chance per event, pity (guaranteed clue after pityMax empty events), reveal at need
const L148_DISC = {
  need: 6, pityMax: 6, shareMax: 2, shareGiveDay: 1,
  routes: { scroll: { clue: 2, chance: 35, day: 3 }, wander: { clue: 3, chance: 22, day: 2 }, intel: { clue: 2, chance: 40, day: 3 }, special: { clue: 6, chance: 12, day: 1 } },
};
const L148_ROUTES = ["scroll", "wander", "intel", "special"];
// one rumor id per world day; only some days have one (pct)
const L148_RUMOR = { pct: 40, n: 6 };
// mastery (percent). use: per landed cast, capped per day; exam/mission: fixed amounts; evo trial gives a little too
const L148_MAST = { use: 0.6, useDay: 8, exam: 8, examDay: 1, mission: 1.5, missionDay: 6, trial: 5 };
const L148_PERKS = [
  { at: 25, k: "visual", d: "refined visuals" },
  { at: 50, k: "steady", d: "half the instability" },
  { at: 75, k: "variant", d: "variant unlocked" },
  { at: 100, k: "perfect", d: "perfected" },
];
const L148_TITLES = { sphere3: "Master of the Spiraling Chakra", blade3: "Lightning Prodigy", both: "Legendary Technique Practitioner" };
// a new character starts with Substitution only; the rest of the old starter kit unlocks with level (9a)
const L148_STARTER = { keep: "substitution", unlock: [["chakrablast", 2], ["palmstrike", 3], ["element", 4], ["signature", 6]] };

function L148_hash(s) { s = String(s); let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 15; return h >>> 0; }
function L148_roll() { return L148_hash(Array.prototype.join.call(arguments, "|")) / 4294967296; }
function L148_num(v, lo, hi) { v = +v; if (!Number.isFinite(v)) return lo; return v < lo ? lo : v > hi ? hi : v; }
function L148_dayKey(now) { return new Date(now).toISOString().slice(0, 10); }
function L148_spec(tech, sid) {
  if (L148_TRIALS[sid]) return L148_TRIALS[sid];
  const L = L148_STAGES[tech]; return (L && L.find((s) => s.id === sid)) || null;
}
// the targets of one minigame run, fully decided by the server seed: [{ t (ms after start), k (key) }]
function L148_targets(seed, spec) {
  const out = []; let t = 1400;
  for (let i = 0; i < spec.n; i++) {
    const g = spec.gap[0] + Math.floor(L148_roll(seed, "g", i) * (spec.gap[1] - spec.gap[0] + 1));
    if (i) t += g; const k = spec.keys[Math.floor(L148_roll(seed, "k", i) * spec.keys.length)];
    out.push({ t, k });
  }
  return out;
}
function L148_durMs(spec, targets) { const T = targets && targets.length ? targets[targets.length - 1].t : 0; return T + spec.win + 900; }
// score player input against the targets. events: [[t, k], ...] (ms after start). each target takes the closest unused
// matching event inside +-win; unmatched events count as extras and cost half a hit each (mashing never passes)
function L148_score(targets, events, win) {
  const ev = (Array.isArray(events) ? events : []).slice(0, 400).filter((e) => Array.isArray(e) && Number.isFinite(+e[0]) && typeof e[1] === "string").map((e) => ({ t: +e[0], k: e[1], used: false }));
  let hits = 0, err = 0;
  for (const tg of targets) {
    let best = null, bd = win + 1;
    for (const e of ev) { if (e.used || e.k !== tg.k) continue; const d = Math.abs(e.t - tg.t); if (d < bd) { bd = d; best = e; } }
    if (best && bd <= win) { best.used = true; hits++; err += bd; }
  }
  const extra = ev.filter((e) => !e.used).length, n = targets.length || 1;
  const pct = Math.max(0, Math.round(((hits - extra * 0.5) / n) * 100));
  return { hits, miss: targets.length - hits, extra, pct, avgErr: hits ? Math.round(err / hits) : null };
}
// requirement check. st: player stats (L148_STATKEYS). T: training state map { [tech]: { m: { id: % }, trial: { id: 1 } } }
function L148_reqCheck(key, st, T) {
  const R = L148_REQ[key]; if (!R) return { ok: false, miss: [{ k: "unknown", need: 1, have: 0 }] };
  const miss = []; st = st || {}; T = T || {};
  for (const k of L148_STATKEYS) if (R[k] != null && (+st[k] || 0) < R[k]) miss.push({ k, need: R[k], have: +st[k] || 0 });
  if (R.mastery) for (const id of Object.keys(R.mastery)) { const tr = T[L148_TECH_OF(id)] || {}; const h = (tr.m && +tr.m[id]) || 0; if (h < R.mastery[id]) miss.push({ k: "mastery", id, need: R.mastery[id], have: Math.floor(h) }); }
  if (R.trial) { const tr = T[L148_TECH_OF(R.trial)] || {}; if (!(tr.trial && tr.trial[R.trial])) miss.push({ k: "trial", id: R.trial, need: 1, have: 0 }); }
  return { ok: !miss.length, miss };
}
// clean stats the client reports (the save is local); clamped to sane ranges
function L148_stats(x) {
  x = x && typeof x === "object" ? x : {}; const o = {};
  const cap = { level: 200, chk: 999, agi: 999, str: 999, vit: 999, missions: 100000, kills: 10000000, bossKills: 100000 };
  for (const k of L148_STATKEYS) o[k] = Math.floor(L148_num(x[k], 0, cap[k]));
  return o;
}
// one discovery event on a route: the clue roll with pity. D = { c, p }; returns { gain, pity, guaranteed }
function L148_clueRoll(D, route, seed) {
  const R = L148_DISC.routes[route]; if (!R) return { gain: 0, pity: D.p | 0, guaranteed: false };
  const pity = D.p | 0, guaranteed = pity >= L148_DISC.pityMax;
  const hit = guaranteed || L148_roll(seed, "clue", route) * 100 < R.chance;
  return { gain: hit ? R.clue : 0, pity: hit ? 0 : pity + 1, guaranteed };
}
function L148_found(D) { return !!D && ((D.f | 0) === 1 || (D.c | 0) >= L148_DISC.need); }
function L148_rumor(day, seed) { return L148_roll(seed || "base", "rumor", day) * 100 < L148_RUMOR.pct ? Math.floor(L148_roll(seed || "base", "rid", day) * L148_RUMOR.n) : -1; }
function L148_perks(m) { m = +m || 0; return L148_PERKS.filter((p) => m >= p.at).map((p) => p.k); }
function L148_instab(id, m) {
  const base = L148_INSTAB[L148_TIER_OF(id)] || 0.25, mm = L148_num(m, 0, 100);
  let v = base * (1 - mm / 125); if (mm >= 50) v *= 0.5; return Math.max(L148_INSTAB_FLOOR, Math.round(v * 1000) / 1000);
}
// damage of one cast: base power, chakra attribute scaling, small mastery bonus (mastery is never only damage)
function L148_power(id, m, chk) { const d = L148_DEFS[id]; if (!d) return 0; return Math.round(d.power * (1 + Math.min(60, +chk || 0) * 0.012) * (1 + L148_num(m, 0, 100) * 0.0015)); }
// next training stage (index into L148_STAGES[tech]) or -1 when all four are done
function L148_nextStage(tr, tech) { const L = L148_STAGES[tech], st = (tr && tr.st) || {}; for (let i = 0; i < L.length; i++) if (!st[L[i].id]) return i; return -1; }
function L148_newTrain() { return { acc: 0, met: 0, last: 0, st: {}, tries: {}, tier: 0, m: {}, trial: {} }; }
function L148_newDisc() { return { c: 0, p: 0, f: 0, src: {}, rx: 0 }; }
function L148_newP() { return { v: 1, disc: { sphere: L148_newDisc(), blade: L148_newDisc() }, tr: { sphere: L148_newTrain(), blade: L148_newTrain() }, grants: [], tx: {}, txo: [], day: { k: "", u: {}, x: {}, mi: {}, sh: 0, src: {} }, titles: [], seen: { missions: -1, level: 0 }, runs: {} }; }
// the titles a training state earns
function L148_titlesFor(T) {
  const o = []; const s = (T.sphere && T.sphere.tier) | 0, b = (T.blade && T.blade.tier) | 0;
  if (s >= 3) o.push(L148_TITLES.sphere3); if (b >= 3) o.push(L148_TITLES.blade3); if (s >= 1 && b >= 1) o.push(L148_TITLES.both);
  return o;
}
// -- core148 end --
export { L148_VERSION, L148_TECHS, L148_TIERS, L148_IDS, L148_TECH_OF, L148_TIER_OF, L148_DEFS, L148_INSTAB, L148_INSTAB_FLOOR, L148_STAGES, L148_TRIALS, L148_REQ, L148_STATKEYS, L148_DISC, L148_ROUTES, L148_RUMOR, L148_MAST, L148_PERKS, L148_TITLES, L148_STARTER, L148_hash, L148_roll, L148_num, L148_dayKey, L148_spec, L148_targets, L148_durMs, L148_score, L148_reqCheck, L148_stats, L148_clueRoll, L148_found, L148_rumor, L148_perks, L148_instab, L148_power, L148_nextStage, L148_newTrain, L148_newDisc, L148_newP, L148_titlesFor };
