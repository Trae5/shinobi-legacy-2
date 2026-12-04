// up154 client copy
// -- core154 begin --
// up154 Shinobi Mastery: the shared rules. Pure (no DOM, no storage, no imports): the client (m212/mastery154_core.js)
// and the server block (srv200 worker) run this same text, so both sides always agree on curves, milestones and caps.
// Every number a player could abuse is decided again on the server with these functions; the client only previews.
const M154_VERSION = "m154.1";
const M154_MAXL = 1000;
const M154_CATS = ["el", "bl", "wp", "tai", "sum", "bst", "ck"]; // 6 tabs + the Chakra track (shown in the Elements tab, see REPORT)
const M154_ELEMENTS = ["fire", "water", "wind", "earth", "lightning", "yin"];
// dual natures (spec s9): each needs both elements at M154_DUAL_REQ, a discovery quest and a combination trial
const M154_DUALS = { inferno: ["fire", "wind"], storm: ["water", "lightning"], crystal: ["earth", "water"], tempest: ["wind", "lightning"], magma: ["fire", "earth"] };
const M154_DUAL_REQ = 150;
const M154_DUAL_STEPS = ["study", "fuse", "trial"]; // quest: study (both at level), fuse (training score), trial (combination trial)
// weapon classes (spec s3) over the wm.js categories; Fist is the unarmed class
const M154_WCLASS = { kenjutsu: ["katana"], dual: ["dual"], tanto: ["dagger", "proj"], scythe: ["scythe"], staff: ["staff", "spear"], heavy: ["great"], fist: [] };
const M154_SUMMONS = ["toads", "wolves", "snakes", "hawks", "slugs", "foxes", "komainu", "raiju", "dragons"];
const M154_MAX_BL = 6, M154_MAX_BST = 10; // distinct bloodline / beast tracks one player may hold (anti-spam)

function M154_num(v, lo, hi) { v = +v; if (!isFinite(v)) v = lo; return v < lo ? lo : v > hi ? hi : v; }
function M154_dayKey(now) { return Math.floor((now || 0) / 86400000); }
// track ids: el:<element> dual:<dual> bl:<clan> wp:<class> tai sum:<contract> bst:<beast> ck
function M154_cat(t) {
  t = String(t || "");
  if (t === "tai") return "tai"; if (t === "ck") return "ck";
  const m = /^(el|dual|bl|wp|sum|bst):([a-z0-9_]{2,20})$/.exec(t); if (!m) return null;
  const k = m[1], v = m[2];
  if (k === "el") return M154_ELEMENTS.includes(v) ? "el" : null;
  if (k === "dual") return Object.hasOwn(M154_DUALS, v) ? "el" : null;
  if (k === "wp") return Object.hasOwn(M154_WCLASS, v) ? "wp" : null;
  if (k === "sum") return M154_SUMMONS.includes(v) ? "sum" : null;
  return k; // bl / bst: any clean id (the game owns those lists; the server caps how many one player holds)
}
function M154_isDual(t) { return /^dual:/.test(String(t)); }
function M154_wclassOf(wmCat) { if (!wmCat) return "fist"; for (const k of Object.keys(M154_WCLASS)) if (M154_WCLASS[k].includes(wmCat)) return k; return null; }

/* ---------------- the curve (spec s7): rising, every level costs more than the last */
function M154_need(L) { L = Math.floor(M154_num(L, 1, M154_MAXL)); return L >= M154_MAXL ? 0 : Math.floor(30 + 4 * Math.pow(L, 1.2)); }
const M154_TOT = (() => { const a = new Array(M154_MAXL + 1); a[0] = 0; a[1] = 0; for (let L = 1; L < M154_MAXL; L++) a[L + 1] = a[L] + M154_need(L); return a; })();
function M154_totalFor(L) { return M154_TOT[Math.floor(M154_num(L, 1, M154_MAXL))]; }
function M154_levelOf(tot) { tot = Math.max(0, +tot || 0); let lo = 1, hi = M154_MAXL; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (M154_TOT[m] <= tot) lo = m; else hi = m - 1; } return lo; }
// source EXP grows with the track level so every stage stays worth playing
function M154_mult(L) { return 1 + M154_num(L, 1, M154_MAXL) / 50; }

/* ---------------- milestones (spec s1-s6). No milestone is ever granted by level alone: a claim needs the level AND
   (where set) a training tier, a challenge and special requirements. chal:true also holds the level at L until done. */
const M154_MS = {
  el: [{ L: 1, k: "tech" }, { L: 25, k: "tech", tier: 2 }, { L: 75, k: "passive", tier: 3, fx: { elemDmg: 1 } }, { L: 150, k: "tech", chal: true, tier: 4 },
    { L: 250, k: "passive", tier: 5, fx: { elemDmg: 1, chakraCost: 1 } }, { L: 400, k: "var", tier: 6 }, { L: 600, k: "tech", chal: true, tier: 7, fx: { elemDmg: 1 } },
    { L: 800, k: "eff", tier: 8 }, { L: 1000, k: "prestige", chal: true, tier: 10 }],
  bl: [{ L: 1, k: "tech" }, { L: 50, k: "tech", tier: 2 }, { L: 125, k: "passive", tier: 3, fx: { maxHp: 1 } }, { L: 250, k: "tech", chal: true, tier: 4, req: ["boss"] },
    { L: 400, k: "tech", tier: 6, req: ["quest"] }, { L: 600, k: "transform", chal: true, tier: 7, req: ["loc"] }, { L: 800, k: "passive", tier: 8, fx: { maxHp: 1, elemDmg: 1 } },
    { L: 1000, k: "prestige", chal: true, tier: 10 }],
  wp: [{ L: 1, k: "tech" }, { L: 50, k: "tech", tier: 2 }, { L: 100, k: "passive", tier: 3, fx: { melee: 1 } }, { L: 200, k: "tech", tier: 4 },
    { L: 350, k: "spec", chal: true, tier: 5 }, { L: 500, k: "passive", tier: 6, fx: { melee: 1 } }, { L: 700, k: "tech", tier: 7 },
    { L: 850, k: "anim", chal: true, tier: 8 }, { L: 1000, k: "prestige", chal: true, tier: 10 }],
  tai: [{ L: 1, k: "tech" }, { L: 50, k: "passive", tier: 2, fx: { stamina: 1 } }, { L: 150, k: "tech", tier: 3 }, { L: 300, k: "style", chal: true, tier: 5 },
    { L: 500, k: "move", tier: 6, fx: { speed: 1 } }, { L: 750, k: "sig", chal: true, tier: 8 }, { L: 1000, k: "prestige", chal: true, tier: 10 }],
  sum: [{ L: 1, k: "coop" }, { L: 50, k: "tech", tier: 2 }, { L: 150, k: "var", tier: 3 }, { L: 300, k: "coop", chal: true, tier: 5 },
    { L: 500, k: "tech", tier: 6 }, { L: 700, k: "cos", tier: 7 }, { L: 850, k: "eff", chal: true, tier: 8 }, { L: 1000, k: "prestige", chal: true, tier: 10 }],
  bst: [{ L: 1, k: "stage" }, { L: 50, k: "tech", tier: 2 }, { L: 150, k: "stage", chal: true, tier: 3 }, { L: 300, k: "eff", tier: 5, fx: { maxHp: 1 } },
    { L: 450, k: "realm", chal: true, tier: 6 }, { L: 600, k: "stage", tier: 7 }, { L: 800, k: "cos", tier: 8 }, { L: 1000, k: "prestige", chal: true, tier: 10 }],
  // Chakra (for up155 Manual Chakra Charging): charging efficiency, control, a capped max-chakra bonus, alt charge animations
  ck: [{ L: 1, k: "ctrl" }, { L: 50, k: "charge", tier: 2, fx: { chargeEff: 1 } }, { L: 100, k: "anim", tier: 3 }, { L: 150, k: "ctrl", tier: 3, fx: { control: 1 } },
    { L: 250, k: "passive", chal: true, tier: 4, fx: { maxChakra: 1 } }, { L: 400, k: "anim", tier: 5 }, { L: 500, k: "charge", tier: 6, fx: { chargeEff: 1, control: 1 } },
    { L: 700, k: "anim", chal: true, tier: 7 }, { L: 750, k: "passive", tier: 8, fx: { maxChakra: 1 } }, { L: 1000, k: "prestige", chal: true, tier: 10, fx: { chargeEff: 1 } }]
};
// the Advanced Gates (gates125 locks 6..8) need this Taijutsu level AND the matching Taijutsu gate trial (never level alone)
const M154_GATE_REQ = { 6: 300, 7: 500, 8: 750 };
// one "fx" point = these amounts, and the whole of mastery can never add more than the cap (prestige over power)
const M154_FX = { elemDmg: 0.01, chakraCost: 0.01, maxHp: 0.01, melee: 0.01, stamina: 0.015, speed: 0.005, maxChakra: 0.02, chargeEff: 0.05, control: 0.05 };
const M154_FX_CAP = { elemDmg: 0.04, chakraCost: 0.03, maxHp: 0.04, melee: 0.03, stamina: 0.03, speed: 0.01, maxChakra: 0.06, chargeEff: 0.2, control: 0.15 };
function M154_msOf(t) { const c = M154_cat(t); return c ? M154_MS[c] : []; }
function M154_ms(t, L) { return M154_msOf(t).find((m) => m.L === L) || null; }
function M154_chalId(t, L) { return t + "@" + L; }
// the level a track can reach right now: held at the first challenge milestone not yet cleared
function M154_cap(t, T) { const ch = (T && T.ch) || {}; for (const m of M154_msOf(t)) if (m.chal && !ch[m.L]) return m.L; return M154_MAXL; }

/* ---------------- talents (spec s10): each trades one strength for a weakness, so none is best for everyone */
const M154_TALENTS = {
  prodigy: { cats: { ck: 0.12, el: 0.08, tai: -0.06 }, fx: { maxChakra: 1 } },
  genius: { train: 0.1, cats: { el: -0.03, wp: -0.03, tai: -0.03 } },
  resolve: { cats: { tai: 0.12, wp: 0.08, el: -0.06 }, fx: { maxHp: 1 } },
  spirit: { cats: { sum: 0.12, bst: 0.12, wp: -0.06 } },
  tactical: { kinds: { boss: 0.15, chal: 0.15, mission: 0.1, kill: -0.05 } },
  affinity: { el1: 0.15, cats: { el: -0.05 } } // +15% on the chosen element (and its duals), -5% on the other elements
};
const M154_TALENT_MIN = 50;           // total of all track levels before a talent can be picked
const M154_TALENT_CD = 7 * 86400000;  // a change after the first pick waits 7 days; the first pick and the first change are free
function M154_talentMul(tal, t, kind) {
  if (!tal || !tal.a || !M154_TALENTS[tal.a]) return 1;
  const D = M154_TALENTS[tal.a], c = M154_cat(t); let m = 1;
  if (D.cats && D.cats[c] != null) m += D.cats[c];
  if (D.kinds && D.kinds[kind] != null) m += D.kinds[kind];
  if (D.train && kind === "train") m += D.train;
  if (D.el1 && c === "el") { const el = tal.el, on = t === "el:" + el || (M154_isDual(t) && M154_DUALS[t.slice(5)].includes(el)); if (on) m += D.el1 - (D.cats.el || 0); }
  return Math.max(0.5, Math.min(1.5, m));
}

/* ---------------- EXP sources (spec s7), anti-spam, AFK and diminishing returns */
// base: EXP per unit at level 1 (times M154_mult); max: most units one batch (>= 4 s) may carry; share: by category
const M154_SRC = {
  kill: { base: 14, max: 12 }, boss: { base: 420, max: 1 }, hit: { base: 1.6, max: 80 }, cast: { base: 9, max: 24 },
  sync: { base: 2.2, max: 90 }, coop: { base: 12, max: 20 }, mission: { base: 160, max: 2 }, charge: { base: 1.5, max: 60 }, tech: { base: 10, max: 12 }
};
const M154_SHARE = {
  el: { cast: 1, kill: 0.3, boss: 0.5, mission: 0.5 }, bl: { cast: 0.6, kill: 0.35, boss: 0.6, mission: 0.5 }, wp: { hit: 1, kill: 0.6, boss: 0.6, tech: 1 },
  tai: { hit: 0.8, kill: 0.5, boss: 0.6, tech: 1 }, sum: { coop: 1, kill: 0.4, boss: 0.6, mission: 0.5 }, bst: { sync: 1, kill: 0.4, boss: 0.6, mission: 0.5 },
  ck: { cast: 0.5, charge: 1, sync: 0.3 }
};
// weak enemies give less (gap = player level - enemy level); harder ones give a little more
function M154_gapMul(plv, elv) { plv = M154_num(plv, 1, 999); elv = M154_num(elv, 1, 999); const g = plv - elv; if (g <= 5) return g < -5 ? 1.25 : 1; return Math.max(0.1, 1 - (g - 5) * 0.06); }
// repeats of the same kind on one track in one day: full, then half after soft, quarter after 2x soft
const M154_SOFT = { kill: 250, hit: 4000, cast: 400, sync: 3600, coop: 300, charge: 2400, tech: 300, boss: 20, mission: 12 };
function M154_repMul(done, kind) { const s = M154_SOFT[kind] || 999999; return done < s ? 1 : done < 2 * s ? 0.5 : 0.25; }
// caps: per track per day (about 8 levels), and per minute (impossible-jump guard)
function M154_dayCap(L) { return Math.max(3000, M154_need(L) * 8); }
function M154_minuteCap(L) { return Math.max(600, Math.floor(M154_need(L) * 1.2)); }
const M154_RESTED = 2000; // the first 2000 EXP per category per day count 1.5x (daily bonus)
const M154_SRV = { batchMinMs: 4000, batchMaxEv: 40, txMax: 80, histMax: 40, strikeMax: 6, strikeBan: 3600000, trainDay: 40, trainTrackDay: 10, trainTtl: 900000 };

// EXP for one event on one track (server-authoritative). ctx: { L, plv, done (repeats today), tal, rested (EXP left in bonus), afk }
function M154_exp(t, ev, ctx) {
  const c = M154_cat(t), S = M154_SRC[ev.k]; if (!c || !S) return 0;
  const sh = (M154_SHARE[c] || {})[ev.k]; if (!sh) return 0;
  const n = Math.floor(M154_num(ev.n, 0, S.max)); if (!n) return 0;
  if (ctx.afk && ev.k !== "boss" && ev.k !== "mission") return 0;
  let x = S.base * n * sh * M154_mult(ctx.L);
  if (ev.k === "kill" || ev.k === "boss") x *= M154_gapMul(ctx.plv, ev.lv);
  if (ev.k === "boss" && ev.first) x *= 2;
  x *= M154_repMul(ctx.done || 0, ev.k) * M154_talentMul(ctx.tal, t, ev.k);
  return Math.max(0, Math.floor(x));
}

/* ---------------- training (spec s8): interactive, each tier is harder (faster marker, smaller zone, longer sequence) */
const M154_TRAIN = { // kinds per category; the client shows each as its own drill
  el: ["control", "accuracy", "execution"], bl: ["proficiency", "transform"], wp: ["combo", "accuracy", "form"], tai: ["physical", "movement", "style"],
  sum: ["coop", "contract"], bst: ["sync", "realm", "coop"], ck: ["control", "flow"]
};
const M154_DRILL = { control: "hold", accuracy: "timing", execution: "seq", proficiency: "seq", transform: "hold", combo: "seq", form: "timing", physical: "timing",
  movement: "seq", style: "timing", coop: "seq", contract: "timing", sync: "hold", realm: "hold", flow: "hold", fusion: "seq", trial: "timing" };
function M154_tierSpec(tier) { tier = Math.floor(M154_num(tier, 1, 10)); return { tier, rounds: 4 + tier, speed: 0.45 + tier * 0.12, zone: Math.max(0.06, 0.24 - tier * 0.017), seq: 3 + Math.ceil(tier / 2), minSec: 6 + tier * 1.5, pass: Math.min(0.9, 0.6 + tier * 0.025) }; }
// a run's EXP from its score; challenges/trials use the tier's pass mark plus 0.1
function M154_trainExp(L, tier, score, tal, t) { score = M154_num(score, 0, 1); return Math.floor(M154_need(Math.min(L, M154_MAXL - 1)) * (0.12 + 0.025 * tier) * score * M154_talentMul(tal, t, "train")); }
function M154_chalPass(tier) { return Math.min(0.95, M154_tierSpec(tier).pass + 0.1); }

/* ---------------- grandfathering: existing progress sets a one-time starting level (never lowers anything) */
const M154_SEED_MAX = 100;
function M154_seed(c, old) { old = M154_num(old, 0, 1000); const per = { el: 10, bl: 10, wp: 4, tai: 12, sum: 6, bst: 10, ck: 0 }[c] || 0; return Math.floor(Math.min(M154_SEED_MAX, old * per)); }

/* ---------------- records */
function M154_newT() { return { tot: 0, ch: {}, un: [], tier: 1, best: 0, seed: 0, d: { k: 0, x: 0, n: {} }, sp: "" }; }
function M154_newP() { return { v: 1, seeded: 0, mn: { k: 0, x: {} }, bossSeen: {}, t: {}, tal: { a: "", el: "", at: 0, n: 0 }, dq: {}, req: {}, run: null, day: { k: 0, train: 0, cat: {}, boss: {} }, tx: {}, txo: [], hist: [], strikes: 0, banTo: 0, last: 0, show: { emb: [], title: "" }, gate: {} }; }
function M154_view(t, T) {
  T = T || M154_newT(); const cap = M154_cap(t, T), L = Math.min(M154_levelOf(T.tot), cap), base = M154_totalFor(L);
  const ms = M154_msOf(t), next = ms.find((m) => !T.un.includes(m.L)) || null;
  return { t, L, x: Math.max(0, T.tot - base), need: M154_need(L), tot: T.tot, cap, held: L >= cap && cap < M154_MAXL && M154_levelOf(T.tot) >= cap,
    un: T.un.slice(), rem: ms.filter((m) => !T.un.includes(m.L)).map((m) => m.L), ch: Object.keys(T.ch).map(Number), tier: T.tier, next: next ? next.L : 0, sp: T.sp };
}
// why a milestone can't be claimed yet ("" = it can)
function M154_canClaim(t, L, T, P) {
  const m = M154_ms(t, L); if (!m) return "No such milestone";
  if (T.un.includes(L)) return "Already claimed";
  const v = M154_view(t, T); if (v.L < L) return "Reach level " + L + " first";
  if (m.tier && (T.best || 0) < m.tier) return "Pass tier " + m.tier + " training first";
  if (m.chal && !T.ch[L]) return "Clear the level " + L + " challenge first";
  if (m.req) { const c = String(t).split(":")[1] || "", R = (P && P.req && P.req[c]) || {}; for (const r of m.req) if (!R[r]) return { boss: "Defeat a boss with this bloodline", quest: "Finish the bloodline's hidden quest", loc: "Find the bloodline's sacred place" }[r]; }
  return "";
}
// the stat effects of every claimed milestone + talent, capped (applied only outside PvP duels)
function M154_effects(P) {
  const o = {}; for (const k of Object.keys(M154_FX)) o[k] = 0;
  for (const t of Object.keys((P && P.t) || {})) for (const L of P.t[t].un || []) { const m = M154_ms(t, L); if (m && m.fx) for (const k of Object.keys(m.fx)) o[k] += m.fx[k] * M154_FX[k]; }
  const tl = P && P.tal && M154_TALENTS[P.tal.a]; if (tl && tl.fx) for (const k of Object.keys(tl.fx)) o[k] += tl.fx[k] * M154_FX[k];
  for (const k of Object.keys(o)) o[k] = Math.min(M154_FX_CAP[k], Math.round(o[k] * 10000) / 10000);
  return o;
}
function M154_totalLevel(P) { let s = 0; for (const t of Object.keys((P && P.t) || {})) s += M154_view(t, P.t[t]).L; return s; }
// the chakra-mastery API values up155 reads (charging efficiency, control, capped max-chakra bonus, unlocked animations)
const M154_CK_ANIMS = { 100: "ember", 400: "tide", 700: "storm", 1000: "crown" };
function M154_chakra(P) {
  const T = (P && P.t && P.t.ck) || M154_newT(), v = M154_view("ck", T), fx = M154_effects(P);
  return { L: v.L, chargeEff: fx.chargeEff, control: fx.control, maxChakraPct: fx.maxChakra, anims: ["base"].concat(T.un.filter((L) => M154_CK_ANIMS[L]).map((L) => M154_CK_ANIMS[L])) };
}
function M154_prestige(P) { const out = []; for (const t of Object.keys((P && P.t) || {})) if ((P.t[t].un || []).includes(1000)) out.push(t); return out; }
// -- core154 end --
export { M154_VERSION, M154_MAXL, M154_CATS, M154_ELEMENTS, M154_DUALS, M154_DUAL_REQ, M154_DUAL_STEPS, M154_WCLASS, M154_SUMMONS, M154_MAX_BL, M154_num, M154_dayKey, M154_cat, M154_isDual, M154_wclassOf, M154_need, M154_TOT, M154_totalFor, M154_levelOf, M154_mult, M154_MS, M154_GATE_REQ, M154_FX, M154_FX_CAP, M154_msOf, M154_ms, M154_chalId, M154_cap, M154_TALENTS, M154_TALENT_MIN, M154_TALENT_CD, M154_talentMul, M154_SRC, M154_SHARE, M154_gapMul, M154_SOFT, M154_repMul, M154_dayCap, M154_minuteCap, M154_RESTED, M154_SRV, M154_exp, M154_TRAIN, M154_DRILL, M154_tierSpec, M154_trainExp, M154_chalPass, M154_SEED_MAX, M154_seed, M154_newT, M154_newP, M154_view, M154_canClaim, M154_effects, M154_totalLevel, M154_CK_ANIMS, M154_chakra, M154_prestige, M154_MAX_BST };
