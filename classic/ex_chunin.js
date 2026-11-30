/* ============================================================
   Shinobi Legacy: Remastered - Exams 2, Phase 2 (up43): THE CHUNIN SELECTION.
   Genin -> Chunin. Lazy-loaded by exams2.js (window.__SL2ex2) only when window.__slExams2 !== false.
   Stages (checkpointed in profile.exams.v2.cur = { id:"chunin", stage, scores, grades, seed, startedAt, data, sub }):
     0 The Silent Hall        stealth intel written test, detection cones, 3 strikes, the tenth-question bluff
     1 Thornwood Survival     sealed forest: Sun/Moon scrolls, 3 rival squads, traps, poison mist, a beast, nightfall,
                              the temptation event; resumable mid-forest (cur.sub)
     2 Tower Preliminaries    name board, one sudden-death fight (a rival or a wildcard with a gimmick)
     3 One Month of Training  pick a mentor, 3 short challenges -> one finals boost (optional)
     4 The Finals Stadium     bracket of 8 with all 3 rivals, crowd, Kage box; promotion is JUDGED (B or better passes)
   Rank, rewards and cooldowns go through exams2.js (grant() pays once via exams.log r2; ranks never drop).
   ============================================================ */
const W = globalThis;
const SLg = () => W.SL || null;

/* ---------- small pure helpers (exported for the harness) ---------- */
export function rng(seed){ let a = seed >>> 0; return function(){ a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function shuffle(a, r){ a = a.slice(); r = r || Math.random; for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const c100 = x => clamp(Math.round(+x || 0), 0, 100);
export const KEYS4 = ["hall", "forest", "prelim", "finals"];          // graded stages (training is optional, ungraded)

/* ---------- Stage 1 content: questions nobody can know ---------- */
export const HALL_QS = [
  { q: "A kunai thrown at 31 m/s from a 9 m branch in a 4 m/s crosswind: how far left of the target does it land?", o: ["0.9 m", "1.3 m", "1.7 m", "2.2 m"] },
  { q: "Decode the cipher \"KOI-RAN-7\" from the third Border War ledger.", o: ["Retreat at dusk", "Bridge is mined", "Supply train late", "Spy in camp"] },
  { q: "How many hand seals did the First Kage's water dragon use, in order?", o: ["22", "44", "36", "18"] },
  { q: "A sentry walks a 120 m loop in 96 s. When is the gap at the east gate longest?", o: ["At 12 s", "At 40 s", "At 61 s", "At 88 s"] },
  { q: "Which of these four tea-house codes means \"the target has a twin\"?", o: ["Plum blossom, no sugar", "Two cups, one cold", "Green tea, served twice", "Empty pot, lid up"] },
  { q: "Rank these poisons by onset time: nightshade, mist lily, blue cap, ash root.", o: ["Blue cap first", "Mist lily first", "Ash root first", "Nightshade first"] },
  { q: "Chakra paper test: what does a sheet that curls, then splits, then dampens mean?", o: ["Wind over water", "Lightning, then earth", "Fire with a water echo", "No single nature"] },
  { q: "A three-man cell holds a ridge. Enemy has 7. Optimal trap count on the north slope?", o: ["3", "5", "6", "9"] },
  { q: "The proctor's own birth village, per the sealed archive?", o: ["Hidden Mist", "Hidden Stone", "Hidden Sand", "Hidden Cloud"] },
  { q: "Translate the summoning clause \"ro-ka-ten-no-hi\" exactly.", o: ["Fire under heaven", "The road's last day", "Heaven's furnace", "Day of falling ash"] },
  { q: "How long does a paper bomb fuse burn in rain at 60% humidity?", o: ["2.1 s", "3.4 s", "4.0 s", "5.6 s"] },
  { q: "Which of the four gate guards on the map is the impostor?", o: ["The tall one", "The left-handed one", "The one with a scar", "The quiet one"] },
  { q: "Minimum chakra to hold a 40 kg boulder on a wall for ten minutes?", o: ["12 units", "19 units", "27 units", "33 units"] },
  { q: "On the route map, which path does a messenger hawk take in a north gale?", o: ["River path", "Ridge path", "Valley path", "It waits"] }
];
/* 9 questions, shuffled options; the right answer is a different slot every sitting (it can only be learned by intel) */
export function pickHall(r){ return shuffle(HALL_QS, r).slice(0, 9).map(x => ({ q: x.q, o: shuffle(x.o, r), a: Math.floor(r() * 4) })); }
export function scoreHall(o){ if(!o.took || o.strikes >= 3) return c100(Math.min(40, o.right * 4)); return c100(Math.max(60, 62 + o.right * 4 - o.strikes * 5)); }
/* is point (x,z) inside a proctor's vision cone? */
export function inCone(px, pz, yaw, x, z, range, half){ const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz); if(d > range) return false; if(d < .4) return true; let a = Math.atan2(dx, dz) - yaw; while(a > Math.PI) a -= Math.PI * 2; while(a < -Math.PI) a += Math.PI * 2; return Math.abs(a) <= half; }
export function hasEyes(p){ try{ if(!p) return false; if(p.eyesOn === true) return true; const e = p.powers && p.powers.eyes; return !!(e && typeof e === "object" && Object.values(e).some(v => v && v !== "none")); }catch(e){ return false; } }

/* ---------- Stage 2: scrolls ---------- */
export function assignScrolls(r){ const k = shuffle(["moon", "sun", "moon"], r); if(!k.includes("moon")) k[0] = "moon"; return k; }
export const canEnterTower = have => !!(have && have.sun > 0 && have.moon > 0);
export function scoreForest(o){ if(!o.ok) return c100(Math.min(45, 15 + o.beaten * 8)); return c100(Math.max(60, 58 + 20 * clamp(o.left / o.limit, 0, 1) + 5 * o.beaten + (o.beast ? 6 : 0) + (o.refused ? 4 : 0) - 6 * o.downs - o.traps)); }

/* ---------- Stage 3 / finals: wildcard examinees ---------- */
export const WILD = [
  { name: "Kagero Mizuchi", style: "mirage", g: "mirror", blurb: "Fights behind mirror clones" },
  { name: "Doro Takamine", style: "thread", g: "drain", blurb: "Drains chakra up close" },
  { name: "Gonta Ishiwata", style: "stone", g: "weights", blurb: "Trains in weights... until he doesn't" },
  { name: "Hisame Ubu", style: "hive", g: "mirror", blurb: "Clones and thrown steel" },
  { name: "Raiko Senba", style: "ember", g: "weights", blurb: "Slow start, fast finish" },
  { name: "Mokuren Aso", style: "gale", g: "drain", blurb: "Wind guard and chakra leech" }
];
const WAP = [["male", "spiky", "#1c1c24", "#4a2e55"], ["female", "bun", "#7a1e2a", "#2e4f55"], ["male", "short", "#3a2a1c", "#553a2e"], ["female", "ponytail", "#2a3f6a", "#6a5a2a"], ["male", "swept", "#e9d7a0", "#2e5540"], ["female", "long", "#1c1c24", "#553040"]];
export function wildcards(r){ return shuffle(WILD.map((w, i) => Object.assign({}, w, { id: "W" + i, ap: { body: WAP[i][0], hairstyle: WAP[i][1], hair: WAP[i][2], eyes: "#2b2b33", outfit: WAP[i][3], headband: "forehead" } })), r); }
export function pickPrelim(rivals, wild, r){ return r() < .5 ? { kind: "rival", ri: 1 + Math.floor(r() * 2) } : { kind: "wild", wi: Math.floor(r() * wild.length) }; }
export function scorePrelim(o){ return o.won ? c100(64 + 26 * clamp(o.hpPct, 0, 1) + Math.max(0, 10 - o.time / 10)) : c100(28 + 25 * (1 - clamp(o.foePct, 0, 1))); }

/* ---------- Stage 4: bracket of 8 ---------- */
/* slots: 0 you, 1 W0, 2 R0, 3 W1, 4 R1, 5 W2, 6 R2, 7 W3. You meet a wildcard, then the R0/W1 winner, then the best of the other half. */
export function makeBracket(rivals, wild, seed){
  const ent = [{ id: "P", name: "You", pw: 0 }];
  const w = wild.slice(0, 4), R = rivals.slice(0, 3);
  for(let i = 0; i < 4; i++){ ent.push({ id: w[i].id, name: w[i].name, style: w[i].style, g: w[i].g, ap: w[i].ap, pw: 1 }); if(i < 3) ent.push({ id: "R" + i, ri: i, name: R[i].name, style: R[i].style, ap: R[i].ap, pw: 1.65 }); }
  return { seed: seed >>> 0, ent, qf: [null, null, null, null], sf: [null, null], f: null, mine: [] };
}
function sim(b, a, c, salt){ const r = rng(b.seed + salt * 977); return r() < a.pw / (a.pw + c.pw) ? a : c; }
export function bracketOpp(b, round){
  const E = b.ent;
  if(round === 0) return E[1];
  if(b.qf[1] === null) b.qf[1] = sim(b, E[2], E[3], 1).id;
  if(round === 1) return E.find(e => e.id === b.qf[1]);
  if(b.qf[2] === null) b.qf[2] = sim(b, E[4], E[5], 2).id;
  if(b.qf[3] === null) b.qf[3] = sim(b, E[6], E[7], 3).id;
  if(b.sf[1] === null) b.sf[1] = sim(b, E.find(e => e.id === b.qf[2]), E.find(e => e.id === b.qf[3]), 4).id;
  return E.find(e => e.id === b.sf[1]);
}
export function bracketRecord(b, round, won){ const opp = bracketOpp(b, round); b.mine[round] = won ? 1 : 0; const w = won ? "P" : opp.id; if(round === 0) b.qf[0] = w; else if(round === 1) b.sf[0] = w; else b.f = w; return w; }
export function bracketDone(b){ for(let r = 0; r < 3; r++) bracketOpp(b, r); const E = b.ent; if(b.qf[0] && b.qf[0] !== "P"){ b.sf[0] = sim(b, E.find(e => e.id === b.qf[0]), E.find(e => e.id === b.qf[1]), 5).id; } if(b.sf[0] && b.sf[0] !== "P" && !b.f){ b.f = sim(b, E.find(e => e.id === b.sf[0]), E.find(e => e.id === b.sf[1]), 6).id; } return b; }
/* judged promotion: Arbiter Seiren grades judgment, adaptability and courage. B (72) or better passes, a champion always passes. */
export function freshM(){ return { dealt: 0, taken: 0, fights: 0, wins: 0, downs: 0, timeouts: 0, lowHpDealt: 0, dodges: 0, blocks: 0, types: {}, boost: 0 }; }
export function judge(M, champion){
  const tot = M.dealt + M.taken + 1, nT = Object.keys(M.types || {}).length;
  const courage = c100(38 + 34 * (M.dealt / tot) + 16 * Math.min(1, M.lowHpDealt / Math.max(1, M.dealt) * 4) + (M.downs ? 0 : 6) + 6 * Math.min(1, M.fights / 3));
  const judgment = c100(40 + 40 * (1 - M.taken / tot) + 12 * Math.min(1, (M.dodges + M.blocks) / (3 * Math.max(1, M.fights))) + (M.timeouts ? 0 : 8));
  const adaptability = c100(36 + 11 * Math.min(5, nT) + (M.boost ? 9 : 0));
  const score = c100((courage + judgment + adaptability) / 3 * .88 + M.wins * 4 + (champion ? 4 : 0));
  return { courage, judgment, adaptability, score, pass: !!champion || score >= 72 };
}

/* ---------- Interlude: mentors ---------- */
export const MENTORS = [
  { id: "iron", name: "Gendo of the Falls", pers: "Stern. Says ten words a day and means all of them.", boost: "Iron Skin", desc: "take less damage in the finals", look: { body: "male", hairstyle: "long", hair: "#9a9a9a", eyes: "#2b2b33", outfit: "#3a4a55", headband: "forehead", build: "sturdy" } },
  { id: "fang", name: "Ryuka the Laughing Blade", pers: "Cheerful, reckless, never sits still.", boost: "Twin Fang", desc: "hit harder in the finals", look: { body: "female", hairstyle: "ponytail", hair: "#c8323c", eyes: "#2b2b33", outfit: "#55302e", headband: "forehead" } },
  { id: "well", name: "Old Sen the Puppet Keeper", pers: "Cryptic. Answers questions with other questions.", boost: "Deep Well", desc: "chakra and health trickle back in the finals", look: { body: "male", hairstyle: "short", hair: "#e9e9f0", eyes: "#2b2b33", outfit: "#4a2e55", headband: "forehead" } }
];
export const boostPower = passes => clamp(.4 + .2 * (passes | 0), .4, 1);

/* ============================================================ runtime ============================================================ */
let api, ar, ctx;
const NAME = { kanna: "Kanna of the Ash Veil", daigo: "Daigo \"Thornwood\" Hara", seiren: "Arbiter Seiren", kage: "The Kage" };
const LOOK = {
  kanna: { body: "female", hairstyle: "long", hair: "#d9d9e0", eyes: "#6a2a2a", outfit: "#2a2a33", headband: "forehead" },
  daigo: { body: "male", hairstyle: "spiky", hair: "#3a5a2a", eyes: "#2b2b33", outfit: "#3a4a2a", headband: "forehead", build: "sturdy", armor: "flak" },
  seiren: { body: "male", hairstyle: "long", hair: "#1c1c24", eyes: "#2b2b33", outfit: "#d8d2c4", headband: "forehead", build: "lean" },
  proctor: { body: "male", hairstyle: "short", hair: "#2a2a2a", eyes: "#2b2b33", outfit: "#2b3a55", headband: "forehead", armor: "flak" },
  kage: { body: "male", hairstyle: "swept", hair: "#e9e9f0", eyes: "#2b2b33", outfit: "#e9e4d8", headband: "forehead" }
};
const EXAMINEE = [["male", "spiky", "#1c1c24", "#2e3a55"], ["female", "bun", "#5a3a26", "#553a2e"], ["male", "short", "#3a2a1c", "#2e5540"], ["female", "ponytail", "#7a1e2a", "#4a2e55"], ["male", "swept", "#e9d7a0", "#6a5a2a"], ["female", "long", "#2a3f6a", "#2e4f55"]];
function inputOff(){ api.lockInput ? api.lockInput(ctx) : null; }
function inputOn(){ api.unlockInput ? api.unlockInput(ctx) : null; }
const player = () => { const s = SLg(); return s && s.game && s.game.player; };
const game = () => { const s = SLg(); return s && s.game; };
const say = (who, text, kind) => api.toast((who ? who + ": " : "") + text, kind || "good");
function hold(pl){ if(!pl) return; pl.vel && pl.vel.set && pl.vel.set(0, 0, 0); pl.vy = 0; if(pl.knock && pl.knock.set) pl.knock.set(0, 0, 0); }
function place(pl, x, z, yaw){ if(!pl) return; pl.pos.set(x, 0, z); try{ const k = W.__SL2ex2k; k && k.push && k.push(pl.pos, .45); }catch(e){} pl.pos.y = ar.gy(pl.pos.x, pl.pos.z) + .1; if(yaw !== undefined) pl.yaw = yaw; hold(pl); try{ ar.faceCam && ar.faceCam(pl); }catch(e){} }
const first = n => String(n || "").split(" ")[0];
function lvl(){ return Math.max(6, (ctx.p.level || 6) | 0); }
function css(){
  if(typeof document === "undefined" || document.getElementById("ex2cCss")) return;
  const s = document.createElement("style"); s.id = "ex2cCss";
  s.textContent = ".ex2cSheet{position:fixed;left:50%;bottom:3vh;transform:translateX(-50%);z-index:9633;width:min(620px,94vw);border:1px solid rgba(233,192,106,.5);border-radius:12px;background:rgba(14,10,6,.92);padding:10px 14px;font-family:'Segoe UI',system-ui,sans-serif;color:#f4ecdc}"
    + ".ex2cSheet .q{font-size:.92rem;line-height:1.45;margin:4px 0 8px}.ex2cSheet .st{display:flex;gap:10px;font-size:.78rem;color:#cbb994;flex-wrap:wrap}.ex2cSheet .st b{color:#fff}.ex2cSheet .ex2Opt.known{border-color:#3ad17a;box-shadow:0 0 10px rgba(58,209,122,.5)}"
    + ".ex2cSheet .tools{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}.ex2cEye{font-weight:900}.ex2cEye.on{color:#ff6a5a}.ex2cEye.off{color:#3ad17a}"
    + ".ex2cVs{position:fixed;left:50%;top:52px;transform:translateX(-50%);z-index:9630;width:min(420px,80vw);font:700 .78rem 'Segoe UI',system-ui,sans-serif;color:#f4ecdc;text-align:center;text-shadow:0 1px 4px #000}"
    + ".ex2cVs .bar{height:9px;border-radius:6px;background:rgba(0,0,0,.6);border:1px solid rgba(233,192,106,.5);overflow:hidden;margin-top:3px}.ex2cVs .fill{height:100%;background:linear-gradient(90deg,#ff6a3a,#ffd23a);width:100%}"
    + ".ex2cNight{position:fixed;inset:0;z-index:9620;pointer-events:none;background:radial-gradient(60% 55% at 50% 55%,rgba(4,8,24,.05),rgba(4,8,24,.78));opacity:0;transition:opacity 4s ease}.ex2cNight.on{opacity:1}"
    + ".ex2cBoard{font-family:monospace;font-size:1.25rem;letter-spacing:.08em;text-align:center;padding:16px 10px;border-radius:10px;background:#050a08;color:#5aff9a;border:2px solid #1d5a3a;text-shadow:0 0 8px #3aff8a;margin:8px 0}"
    + ".ex2cMent{display:grid;gap:8px}.ex2cMent .ex2Opt b{display:block;color:#fff}.ex2cMent .ex2Opt i{display:block;font-style:normal;color:#cbb994;font-size:.8rem}"
    + ".ex2cBr{display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:.74rem;margin:8px 0}.ex2cBr div{padding:5px 7px;border-radius:7px;background:rgba(30,22,12,.8);border:1px solid rgba(233,192,106,.25)}.ex2cBr .me{border-color:#e9c06a;color:#fff}.ex2cBr .out{opacity:.45;text-decoration:line-through}"
    + ".ex2cJudge .row{display:grid;grid-template-columns:110px 1fr 36px;gap:8px;align-items:center;font-size:.8rem;margin:5px 0}.ex2cJudge .bar{height:10px;border-radius:6px;background:rgba(0,0,0,.6);overflow:hidden}.ex2cJudge .fill{height:100%;background:linear-gradient(90deg,#8fc8ff,#e9c06a)}";
  (document.head || document.body).append(s);
}

/* ---------- entry ---------- */
export function run(apiIn, arIn, opts){
  api = apiIn; ar = arIn; opts = opts || {}; css();
  const p = api.profile(); const v = api.ensureV2(p); const acd = api.acdOf(p);
  const replay = !!opts.replay;
  let cur = replay ? null : (v.cur && v.cur.id === "chunin" ? v.cur : null);
  if(!cur){ cur = { id: "chunin", stage: 0, scores: {}, grades: {}, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, startedAt: Date.now(), data: {}, sub: null }; if(!replay){ v.cur = cur; api.save(); } }
  cur.scores = cur.scores || {}; cur.grades = cur.grades || {}; cur.data = cur.data || {};
  const R0 = rng(cur.seed);
  ctx = { p, v, acd, cur, replay, rivals: v.rivals, R: rng(cur.seed + cur.stage * 131 + 7), inputPrev: undefined, ended: false, cleanups: [], probe: {}, wild: wildcards(R0), M: freshM(), boost: null };
  ctx.squad = squadMates(acd, R0);
  if(cur.data.boost && cur.data.boost.id) ctx.boost = cur.data.boost;
  ar.travel(api);
  flow().catch(e => { console.warn("[exams2] chunin", e); abort("error"); });
}
function squadMates(acd, r){
  const m = acd && acd.squad && Array.isArray(acd.squad.members) ? acd.squad.members.filter(x => x && x.name).slice(0, 2) : [];
  const out = m.map(x => ({ name: x.name, ap: x.ap || null, archetype: x.archetype || "" }));
  const NAMES = ["Sora Inuzumi", "Hana Kiriga"];
  while(out.length < 2){ const i = out.length, e = EXAMINEE[(i * 3 + Math.floor(r() * 3)) % EXAMINEE.length]; out.push({ name: NAMES[i], ap: { body: e[0], hairstyle: e[1], hair: e[2], eyes: "#2b2b33", outfit: e[3], headband: "forehead" }, archetype: "" }); }
  for(const x of out) if(!x.ap){ x.ap = { body: "male", hairstyle: "short", hair: "#3a2a1c", eyes: "#2b2b33", outfit: "#2e3a55", headband: "forehead" }; }
  return out;
}

/* ---------- sites ---------- */
function hallSite(){
  const site = ar.academySite(), pl = player(); let cx, cz, ux = 0, uz = 1;
  if(site){ ux = site.L.ux; uz = site.L.uz; const f = ar.findClear(site.door.x, site.door.z, ux, uz, 7, 10, 34); cx = f.x; cz = f.z; ux = Math.sin(f.a); uz = Math.cos(f.a); }
  else { cx = pl.pos.x + Math.sin(pl.yaw || 0) * 8; cz = pl.pos.z + Math.cos(pl.yaw || 0) * 8; }
  return { x: cx, z: cz, ux, uz };
}
/* a big clear field for the forest, the tower, the training grounds and the stadium (same spot every sitting) */
function bigSite(){
  const g = game(), cur = ctx.cur, pl = player();
  const s = cur.data.site; if(s && s.vid === (g && g.villageId)) return s;
  const area = (x, z, R) => ar.clearSpot(x, z, 1.5) && ar.clearSpot(x, z, R * .35) && ar.clearSpot(x, z, R * .7) && ar.clearSpot(x, z, R);
  const a0 = ar.academySite(); const ox = a0 ? a0.door.x : pl.pos.x, oz = a0 ? a0.door.z : pl.pos.z;
  let best = null;
  for(const R of [24, 20, 16]){ for(let d = 34; d <= 170 && !best; d += 14) for(let k = 0; k < 12 && !best; k++){ const a = k / 12 * Math.PI * 2 + d * .07, x = ox + Math.sin(a) * d, z = oz + Math.cos(a) * d; if(area(x, z, R)) best = { x, z, R }; } if(best) break; }
  if(!best) best = { x: pl.pos.x + Math.sin(pl.yaw || 0) * 26, z: pl.pos.z + Math.cos(pl.yaw || 0) * 26, R: 16, blocked: 1 };
  const ux = best.x - ox, uz = best.z - oz, ul = Math.hypot(ux, uz) || 1;
  const out = { x: best.x, z: best.z, R: best.R, ux: ux / ul, uz: uz / ul, vid: g && g.villageId };
  cur.data.site = out; return out;
}

/* ---------- flow ---------- */
const STAGE_NAMES = ["The Silent Hall", "Thornwood Survival", "Tower Preliminaries", "One Month of Training", "The Finals Stadium"];
async function flow(){
  const { cur } = ctx;
  if(cur.stage === 0 || ctx.replay) await intro();
  else await cineAt(hallSite(), [{ who: NAME.seiren, text: "Welcome back. You cleared " + Math.min(cur.stage, 4) + " part" + (cur.stage === 1 ? "" : "s") + " of the Selection. We pick up at " + STAGE_NAMES[cur.stage] + (cur.sub && cur.sub.k === "forest" ? ", right where you left the forest" : "") + ".", shot: 0 }], "Continue ▸");
  if(ctx.ended) return;
  const RUN = [stHall, stForest, stPrelim, stTraining, stFinals];
  while(cur.stage < 5 && !ctx.ended){
    const i = cur.stage;
    await stageCard(i); if(ctx.ended) return;
    api.banner(api.CHUNIN.stages[i].icon + " " + STAGE_NAMES[i], i === 3 ? "Interlude" : "Stage " + (i < 3 ? i + 1 : 4) + " of 4", 2200);
    ctx.probe = {}; ctx.R = rng(cur.seed + i * 131 + 7);
    const res = await RUN[i](); if(ctx.ended) return;
    if(i === 3){ cur.stage = 4; api.save(); continue; }
    const key = KEYS4[i < 3 ? i : 3], score = c100(res.score), g = api.gradeOf(score), passed = res.pass !== undefined ? !!res.pass : api.passes(score);
    if(!passed){ await failCard(i, score, res); return; }
    cur.scores[key] = score; cur.grades[key] = g; cur.stage = i + 1; cur.sub = null;
    api.save();
    if(cur.stage < 5){ const goOn = await clearedCard(i, score, g, res); if(!goOn){ rest(); return; } }
  }
  if(!ctx.ended) await promote();
}
function shotsAt(s){
  const y = ar.gy(s.x, s.z), rx = s.uz, rz = -s.ux;
  return [{ pos: [s.x - s.ux * 7 + rx * 3, y + 3, s.z - s.uz * 7 + rz * 3], look: [s.x, y + 1.4, s.z], to: [s.x - s.ux * 5 + rx * 1.5, y + 2.4, s.z - s.uz * 5 + rz * 1.5], dur: 6 },
    { orbit: { c: [s.x, y + 1.2, s.z], r: 14, h: 6, a0: Math.atan2(s.ux, s.uz) - .9, a1: Math.atan2(s.ux, s.uz) + .9, dur: 10 } }];
}
function cineAt(s, lines, last){ return ar.cine(api, { shots: shotsAt(s), lines, lastLabel: last }); }
async function intro(){
  const s = hallSite(), rv = ctx.rivals;
  await cineAt(s, [
    { who: NAME.seiren, text: "Genin of every village. The Chunin Selection begins. Four trials. Your squad enters with you, and so do your rivals.", shot: 1, card: { kick: "THE CHUNIN SELECTION", name: "Four trials. One vest.", sub: "Silent Hall · Thornwood · Preliminaries · Finals" } },
    { who: NAME.seiren, text: "I judge the preliminaries and the finals. Promotion is judged, not just won. Losing a fight does not end you. Losing your head does.", shot: 0, card: { kick: "PROCTOR", name: NAME.seiren, sub: "Calm judge of the finals" } },
    { who: first(ctx.squad[0].name), text: "We're in this together. I've got your back in the forest.", shot: 0, card: { kick: "YOUR SQUAD", name: ctx.squad.map(x => x.name).join(" & "), sub: "3D allies for the whole Selection" } },
    { who: rv[1].name, text: api.rivalLine(rv[1], "intro"), shot: 1, card: { kick: "RIVAL", name: rv[1].name, sub: (api.VILLAGE_NAME[rv[1].village] || "") + " · " + api.STYLES[rv[1].style].name } },
    { who: rv[2].name, text: api.rivalLine(rv[2], "intro"), shot: 1, card: { kick: "RIVAL", name: rv[2].name, sub: (api.VILLAGE_NAME[rv[2].village] || "") + " · " + api.STYLES[rv[2].style].name } },
    { who: NAME.kanna, text: "Inside. Sit where I tell you. Pencils down until the bell.", shot: 0, card: { kick: "PROCTOR", name: NAME.kanna, sub: "The written test · cold and theatrical" } }
  ], "Enter the hall ▸");
}
function stageCard(i){
  const RULES = [
    "Nine questions nobody can answer. 45 exam minutes, squeezed into about 4. The real test: get the answers without being caught. Hold SPACE (or PEEK) to read the sheet of the chunin beside you while no proctor's cone covers your desk. Kanna looks up from her desk now and then, too. 3 strikes and your whole squad is expelled." + (hasEyes(ctx.p) ? " Your eyes can read a sheet from across the room (3 uses)." : "") + " Your squadmate can pass an answer down the info thread (2 uses). Keys 1 to 4 answer.",
    "Your squad starts with a Sun Scroll. You need a Moon Scroll too. Rival squads carry them, and one squad hunts you. Beat a squad leader and their scroll drops: walk over it. Reach the tower door in the middle with both before time runs out. Watch for kunai traps and the poison mist. Night falls halfway. Go down 3 times and your squad is carried out. Never open the scrolls.",
    "Too many squads made it. One sudden-death fight, drawn by the board. Bring them down before they bring you down. If time runs out, the judge decides on health left.",
    "One month until the finals. Pick a mentor. Three short challenges unlock one signature boost for the finals: the more you clear, the stronger it is. You can skip this.",
    "A bracket of 8, all three rivals in it. Up to 3 fights in front of the whole village. Arbiter Seiren grades judgment, adaptability and courage: a B or better makes you Chunin even if you lose. Win the bracket for an extra title and reward."
  ];
  const S = api.CHUNIN.stages[i];
  return new Promise(res => api.card(i === 3 ? "Interlude" : "Stage " + (i < 3 ? i + 1 : 4) + " of 4", S.icon + " " + S.name, [RULES[i]], [{ label: "Begin ▸", id: "stageGo", fn: () => res(true) }], "hud"));
}
function clearedCard(i, score, g, res){
  const LINES = { S: "Seiren: \"Remarkable. Keep that head.\"", A: "Seiren: \"Clean work.\"", B: "Seiren: \"Solid. Go on.\"", C: "Seiren: \"Through. Barely is still through.\"" };
  return new Promise(r => api.card("Stage cleared", STAGE_NAMES[i], [api.el("div", { style: { display: "flex", gap: "14px", alignItems: "center" } }, api.gradeChip(g, true), api.el("div", {}, api.el("p", { class: "ex2P" }, "Score " + score + "/100"), api.el("p", { class: "ex2P" }, LINES[g] || ""), res && res.note ? api.el("p", { class: "ex2P mut" }, res.note) : null))],
    [{ label: "Next: " + STAGE_NAMES[i + 1] + " ▸", id: "stageNext", fn: () => r(true) }, { label: "Rest for now", ghost: 1, id: "stageRest", fn: () => r(false) }], "hud"));
}
function failCard(i, score, res){
  const { p, cur } = ctx;
  if(!ctx.replay){ api.setCd(p, "chunin", api.COOLDOWN_MS.chunin); cur.sub = null; api.save(); }
  const kept = i > 0 ? "Your cleared stages are kept: you restart at " + STAGE_NAMES[i] + ". " : "";
  return new Promise(r => api.card("Out for this sitting", STAGE_NAMES[i] + " · " + score + "/100", [api.el("div", { style: { display: "flex", gap: "14px", alignItems: "center" } }, api.gradeChip("F", true), api.el("div", {},
      api.el("p", { class: "ex2P" }, i === 4 ? "Seiren: \"Not this year. Promotion needs a B from me, or the bracket. Train, and come back.\"" : "Seiren: \"That's the end of this sitting for you. Come back stronger.\""),
      res && res.note ? api.el("p", { class: "ex2P mut" }, res.note) : null,
      api.el("p", { class: "ex2P mut" }, ctx.replay ? "This was a replay: nothing changes." : kept + "Retake in " + api.fmtCd(api.COOLDOWN_MS.chunin) + ".")))],
    [{ label: "Leave", id: "failOk", fn: () => { end(); r(); } }], "hud"));
}
function rest(){ api.toast("🏆 Selection paused. Your progress is saved: open Menu → Exams to resume.", "good"); end(); }

/* ---------- shared: arena per stage, squad allies, virtual-health fighters ---------- */
function newArena(x, z, r, o){
  try{ ctx.arena && ctx.arena.dispose(); }catch(e){}
  const a = ctx.arena = new ar.Arena(api, Object.assign({ x, z, r }, o || {})); a.abortCb = why => abort(why); return a;
}
function tagged(m, text, col){ const t = m && ar.label(text, col || "#ffe27a", 28); if(t){ t.position.y = 2.35; m.root.add(t); } return m; }
function mkAllies(x, z){ return ctx.squad.map((s, i) => { const m = ctx.arena.model(s.ap, x + (i ? 1.4 : -1.4), z - 1.4, 0); tagged(m, "🤝 " + s.name, "#9fe0a0"); return m ? { m, s, cd: 1 + i, i } : null; }).filter(Boolean); }
function followAllies(allies, dt, foes){
  const pl = player(); if(!pl) return;
  const fx = Math.sin(pl.yaw || 0), fz = Math.cos(pl.yaw || 0);
  for(const a of allies){ const side = a.i ? 1 : -1, tx = pl.pos.x - fx * 1.8 + fz * 1.5 * side, tz = pl.pos.z - fz * 1.8 - fx * 1.5 * side;
    const r = a.m.root.position, dx = tx - r.x, dz = tz - r.z, d = Math.hypot(dx, dz);
    if(d > 14){ r.x = tx; r.z = tz; } else if(d > .4){ const st = Math.min(d, dt * (d > 4 ? 8 : 5)); r.x += dx / d * st; r.z += dz / d * st; a.m.root.rotation.y = Math.atan2(dx, dz); }
    r.y = ar.gy(r.x, r.z); a.m.ex2State = d > .4 ? "run" : "idle"; a.m.ex2Speed = d > .4 ? 6 : 0;
    a.cd -= dt; if(a.cd > 0 || !foes) continue;
    let best = null, bd = 6.5; for(const f of foes()){ if(!f || f.dead || f.removed) continue; const e = Math.hypot(f.pos.x - r.x, f.pos.z - r.z); if(e < bd){ bd = e; best = f; } }
    if(best){ a.cd = 2.4; a.m.root.rotation.y = Math.atan2(best.pos.x - r.x, best.pos.z - r.z); a.m.ex2State = "light"; ar.sparks(best.pos.x, best.pos.y + 1.2, best.pos.z, 0x9fe0a0, 10);
      if(best.ex2v) best.ex2v.hp -= best.ex2v.max * .03; else best.hp = Math.max(1, best.hp - 14); best.aggro = true; }
    else a.cd = .5; }
}
function vset(f, max){ f.ex2v = { hp: max, max }; f.maxHp = f.hp = 1e6; return f; }
function vtake(f){ if(!f || !f.ex2v) return 0; const d = Math.max(0, 1e6 - (+f.hp || 0)); f.hp = 1e6; if(f.dead) f.dead = false; return d; }
function grunt(x, z, lv, text, ap){
  const k = W.__SL2ex2k, g = game(); if(!k || !k.foe || !g) return null;
  const f = k.foe(g, { kind: "rogue", home: ar.v3(x, 0, z), level: Math.max(1, lv | 0), outline: g.quality === "high" });
  f.ex2 = 1; f.adminSpawn = !0; f.name = text;
  try{ if(ap){ const m = ar.model(ap); if(m){ g.scene.remove(f.model.root); if(f.hpBar && f.hpBar.bg){ f.hpBar.bg.parent && f.hpBar.bg.parent.remove(f.hpBar.bg); m.root.add(f.hpBar.bg); } f.model = m; g.scene.add(m.root); } } }catch(e){}
  try{ f.tag && f.tag.parent && f.tag.parent.remove(f.tag); const t = ar.label(text, "#ff9a7a", 26); if(t){ t.position.y = 2.3; f.model.root.add(t); f.tag = t; } }catch(e){}
  g.enemies.push(f); ctx.arena.foes.push(f); return f;
}
function rivalFoe(rv, x, z, lv, mul, label){
  const st = api.STYLES[rv.style] || {}; const f = ctx.arena.fighter(rv, x, z, lv, st); if(!f) return null;
  vset(f, Math.round((70 + 14 * lv) * mul)); f.dmg = Math.max(1, Math.round((8 + lv * 1.5) * (st.dmg || 1) * .85));
  if(label){ try{ f.tag && f.tag.parent && f.tag.parent.remove(f.tag); const t = ar.label(label, "#ffd34a", 30); if(t){ t.position.y = 2.45; f.model.root.add(t); f.tag = t; } }catch(e){} }
  return f;
}
function vsBar(name){
  const nm = api.el("div", {}, name), fill = api.el("div", { class: "fill" });
  const el = api.el("div", { class: "ex2cVs", id: "ex2cVs" }, nm, api.el("div", { class: "bar" }, fill));
  document.body.append(el);
  return { set(pct, txt){ fill.style.width = Math.round(clamp(pct, 0, 1) * 100) + "%"; if(txt !== undefined) nm.textContent = txt; }, remove(){ el.remove(); } };
}
const ATK = /^(light|heavy|throw|cast|jutsu|attack|dodge|block|guard)/;
function kindOf(st){ const m = ATK.exec(String(st || "")); if(!m) return null; const k = m[1]; return k === "attack" ? "light" : k === "guard" ? "block" : k === "jutsu" ? "cast" : k; }
/* one real 1-v-1 fight on virtual health. resolves { won, why, hpPct, foePct, time } */
function fight(o){
  return new Promise(done => {
    const arena = ctx.arena, foe = o.foe, M = o.metrics || null; const boost = o.boosted ? ctx.boost : null;
    let t = 0, over = false, freeze = 1.4, down = false, lastHp = 0, lastK = null; const bar = vsBar(o.name);
    const reset = () => { const p2 = player(); arena.heal(); place(p2, o.sx, o.sz, Math.atan2(o.fx - o.sx, o.fz - o.sz)); lastHp = p2 ? p2.hp : 0; foe.pos.set(o.fx, ar.gy(o.fx, o.fz), o.fz); foe.aggro = false; inputOff(); };
    arena.lethalCb = () => { down = true; };
    reset(); if(M) M.fights++;
    ctx.probe.fight = { foe, get t(){ return t; }, get over(){ return over; } };
    const off = ar.addTick(dt => {
      if(over || dt === 0) return; const p2 = player(); if(!p2) return;
      if(freeze > 0){ freeze -= dt; hold(p2); foe.aggro = false; vtake(foe); if(freeze <= 0){ inputOn(); foe.aggro = true; api.sfx("ui"); } bar.set(foe.ex2v.hp / foe.ex2v.max, o.name + " · " + (freeze > .2 ? "Ready..." : "FIGHT!")); return; }
      t += dt;
      let d = vtake(foe); if(boost && boost.id === "fang") d *= 1 + .3 * boost.m;
      if(d > 0){ foe.ex2v.hp -= d; if(M){ M.dealt += d; if(p2.hp < p2.maxHp * .35) M.lowHpDealt += d; } }
      if(p2.hp < lastHp){ let lost = lastHp - p2.hp; if(boost && boost.id === "iron"){ const back = lost * .3 * boost.m; p2.hp = Math.min(p2.maxHp, p2.hp + back); lost -= back; } if(M) M.taken += lost; }
      if(boost && boost.id === "well"){ p2.hp = Math.min(p2.maxHp, p2.hp + p2.maxHp * .012 * boost.m * dt); if(p2.maxChakra) p2.chakra = Math.min(p2.maxChakra, (p2.chakra || 0) + 5 * boost.m * dt); }
      lastHp = p2.hp;
      const k = kindOf(p2.state); if(M && k){ M.types[k] = 1; if(k !== lastK){ if(k === "dodge") M.dodges++; if(k === "block") M.blocks++; } } lastK = k;
      if(Math.hypot(foe.pos.x - arena.cx, foe.pos.z - arena.cz) > arena.r - .3){ const a = Math.atan2(foe.pos.x - arena.cx, foe.pos.z - arena.cz); foe.pos.x = arena.cx + Math.sin(a) * (arena.r - .6); foe.pos.z = arena.cz + Math.cos(a) * (arena.r - .6); }
      try{ o.onTick && o.onTick(dt, t, foe, p2); }catch(e){ console.warn("[exams2] fight tick", e); }
      const fp = foe.ex2v.hp / foe.ex2v.max, hp = p2.hp / p2.maxHp;
      bar.set(fp, o.name + " · " + Math.max(0, o.limit - t).toFixed(0) + "s");
      if(foe.ex2v.hp <= 0) finish(true, "ko");
      else if(down) finish(false, "down");
      else if(t >= o.limit){ if(M) M.timeouts++; finish(hp > fp, "time"); }
    });
    let fd = false; const clean = () => { off(); bar.remove(); arena.lethalCb = null; try{ foe.aggro = false; foe.setState && foe.setState("idle"); }catch(e){} inputOn(); };
    ctx.cleanups.push(() => { if(!fd){ fd = true; clean(); } });
    function finish(won, why){
      over = true; const p2 = player(); const hpPct = p2 ? p2.hp / p2.maxHp : 0, foePct = Math.max(0, foe.ex2v.hp / foe.ex2v.max);
      if(M){ if(won) M.wins++; if(why === "down") M.downs++; }
      arena.cheer(2.2); if(!won) arena.gasp();
      api.sfx(won ? "pickup" : "hit"); api.banner(won ? "Victory" : "Defeat", why === "time" ? "Time: decided on health" : why === "down" ? "You went down" : o.name + " is down", 1600);
      setTimeout(() => { if(!fd){ fd = true; clean(); } ar.smoke(foe.pos.x, foe.pos.y + 1, foe.pos.z, 16); arena.dropFoe(foe); done({ won, why, hpPct, foePct, time: t }); }, 1100);
    }
  });
}

/* ============================================================ STAGE 1: THE SILENT HALL ============================================================ */
function stHall(){
  return new Promise(done => {
    const s = hallSite(), T = ar.T(); const { x: cx, z: cz, ux, uz } = s, rx = uz, rz = -ux; const y0 = ar.gy(cx, cz);
    ctx.hall = s;
    const arena = newArena(cx, cz, 9, { wall: false, ring: false });
    const P = (r, u) => [cx + rx * r + ux * u, cz + rz * r + uz * u];
    const wood = ar.mat(0x6a4a2a), floorM = ar.mat(0x8a7a5a), paper = ar.mat(0xf3ead2), pillar = ar.mat(0x5a2a1e);
    const grp = new T.Group();
    const fl = ar.mesh(ar.box(13, .12, 11), floorM, cx, y0 + .06, cz, grp); fl.rotation.y = Math.atan2(ux, uz);
    for(const [r, u] of [[-6, -5], [6, -5], [-6, 5], [6, 5], [-6, 0], [6, 0]]){ const [x, z] = P(r, u); ar.mesh(ar.cyl(.2, .24, 3.2, 8), pillar, x, ar.gy(x, z) + 1.6, z, grp); }
    const desks = []; for(let j = 0; j < 4; j++) for(let i = 0; i < 5; i++){ const [x, z] = P((i - 2) * 2.2, 3 - j * 2); const d = new T.Group(); ar.mesh(ar.box(1.4, .08, .7), wood, 0, .75, 0, d); ar.mesh(ar.box(.06, .75, .06), wood, -.6, .37, 0, d); ar.mesh(ar.box(.06, .75, .06), wood, .6, .37, 0, d); ar.mesh(ar.box(.5, .02, .36), paper, 0, .8, 0, d);
      d.position.set(x, ar.gy(x, z), z); d.rotation.y = Math.atan2(ux, uz); grp.add(d); desks.push({ i, j, x, z }); }
    arena.add(grp);
    const deskAt = (i, j) => desks.find(d => d.i === i && d.j === j);
    const me = deskAt(2, 2), plant = deskAt(3, 2);
    const facing = Math.atan2(ux, uz);           // examinees face the front (+u), where Kanna sits
    const kpos = P(0, 5.2); const kanna = tagged(arena.model(LOOK.kanna, kpos[0], kpos[1], facing + Math.PI), "🎴 " + NAME.kanna, "#ffe27a");
    const plantM = arena.model(LOOK.proctor, plant.x - ux * .5, plant.z - uz * .5, facing);
    const mates = [deskAt(1, 3), deskAt(3, 1)].map((d, i) => tagged(arena.model(ctx.squad[i].ap, d.x - ux * .5, d.z - uz * .5, facing), "🤝 " + first(ctx.squad[i].name), "#9fe0a0"));
    const rv = ctx.rivals; [deskAt(0, 1), deskAt(4, 3), deskAt(0, 3)].forEach((d, i) => tagged(arena.model(rv[i].ap, d.x - ux * .5, d.z - uz * .5, facing), "⚔ " + first(rv[i].name), "#ffd34a"));
    let ei = 0; for(const d of desks){ if(d === me || d === plant || (d.i === 1 && d.j === 3) || (d.i === 3 && d.j === 1) || (d.i === 0 && (d.j === 1 || d.j === 3)) || (d.i === 4 && d.j === 3)) continue; if(ei >= 10) break; const e = EXAMINEE[ei % EXAMINEE.length]; arena.model({ body: e[0], hairstyle: e[1], hair: e[2], eyes: "#2b2b33", outfit: e[3], headband: "forehead" }, d.x - ux * .5, d.z - uz * .5, facing); ei++; }
    // patrolling proctors with vision cones
    const HALF = .5, RANGE = 5.2;
    const routes = [[[-3.3, 4], [-3.3, -4], [-1.1, -4], [-1.1, 4]], [[3.3, -4], [3.3, 4], [1.1, 4], [1.1, -4]]];
    const coneM = ar.mat(0xff5a3a, { basic: 1, transparent: true, opacity: .22, double: 1, depthWrite: false });
    const pats = routes.map((rt, k) => { const [x, z] = P(rt[0][0], rt[0][1]); const m = tagged(arena.model(LOOK.proctor, x, z, 0), "👁 Proctor", "#ff9a7a") || { root: arena.add(new T.Group()) }; const cg = new T.Group();
      if(T.RingGeometry){ const c = ar.mesh(new T.RingGeometry(.3, RANGE, 16, 1, -Math.PI / 2 - HALF, HALF * 2), coneM, 0, .05, 0, cg); c.rotation.x = -Math.PI / 2; }
      arena.add(cg); return { m, cg, rt, w: 1, x, z, yaw: 0, baseYaw: 0, pause: k * 1.2, sweep: 0 }; });
    const pl = player(); place(pl, me.x - ux * .55, me.z - uz * .55, facing); inputOff();
    const R = ctx.R, qs = pickHall(R); let qi = 0, right = 0, strikes = 0, t = 0, over = false, strikeCd = 0, eyes = hasEyes(ctx.p) ? 3 : 0, threads = 2, thread = null;
    let kLook = 0, kNext = 7 + R() * 4, kWarn = 0;
    const peek = qs.map(() => 0), known = qs.map(() => false), LIMIT = 240;
    ar.grabKeys(true);
    const holdB = ar.holdButton("PEEK", "Space");
    const sheet = api.el("div", { class: "ex2cSheet", id: "ex2cSheet" }); document.body.append(sheet);
    const stopCam = ar.holdCam(() => { const peeking = ar.isDown("Space"), y = ar.gy(me.x, me.z);
      return peeking ? [[me.x - ux * 1.6 + rx * .3, y + 2.1, me.z - uz * 1.6 + rz * .3], [plant.x, y + .8, plant.z]] : [[me.x - ux * 2.6 - rx * .8, y + 2.6, me.z - uz * 2.6 - rz * .8], [cx + ux * 3, y + 1, cz + uz * 3]]; });
    const offK = ar.onKey(c => { const m = /^Digit([1-4])$/.exec(c); if(m) answer(+m[1] - 1); });
    function render(){
      sheet.textContent = ""; if(qi >= qs.length) return; const q = qs[qi];
      const opts = api.el("div", { class: "ex2Opts" }); q.o.forEach((o, k) => opts.append(api.el("button", { class: "ex2Opt" + (known[qi] && k === q.a ? " known" : ""), "data-ex2-opt": String(k), onclick: () => answer(k) }, (k + 1) + ". " + o)));
      const tools = api.el("div", { class: "tools" });
      if(eyes > 0) tools.append(api.el("button", { class: "ex2Btn ghost", "data-ex2": "eyeTech", onclick: () => { if(eyes <= 0 || known[qi]) return; eyes--; known[qi] = true; api.sfx("pickup"); api.toast("👁 Your eyes read the chunin's sheet from across the room.", "good"); render(); } }, "👁 Eye technique (" + eyes + ")"));
      if(threads > 0) tools.append(api.el("button", { class: "ex2Btn ghost", "data-ex2": "thread", onclick: () => { if(threads <= 0 || thread || known[qi]) return; threads--; thread = { q: qi, t: 4 }; api.toast("🧵 " + first(ctx.squad[0].name) + " tugs the info thread...", "good"); render(); } }, "🧵 Info thread (" + threads + ")"));
      sheet.append(api.el("div", { class: "st" }, api.el("span", {}, "Question ", api.el("b", {}, (qi + 1) + "/9")), api.el("span", { class: "ex2cEye", id: "ex2cEye" }, ""), api.el("span", { id: "ex2cClock" }, ""), api.el("span", {}, "Strikes ", api.el("b", {}, "✗".repeat(strikes) + "·".repeat(3 - strikes))), api.el("span", {}, "Peek ", api.el("b", { id: "ex2cPeek" }, Math.round(peek[qi] * 100) + "%"))),
        api.el("div", { class: "q" }, q.q), opts, tools);
    }
    function answer(k){ if(over || qi >= qs.length) return; if(k === qs[qi].a) right++; api.sfx("ui"); qi++; if(qi >= qs.length) finishQs(); else render(); }
    function watched(){
      if(kLook > 0) return "Kanna";
      for(const pt of pats) if(inCone(pt.x, pt.z, pt.yaw, me.x, me.z, RANGE, HALF)) return "proctor";
      return null;
    }
    ctx.probe.hall = { get i(){ return qi; }, get ans(){ return qs[qi] && qs[qi].a; }, get known(){ return !!known[qi]; }, get watched(){ return !!watched() || kWarn > 0; }, get strikes(){ return strikes; }, get danger(){ return kLook > 0 || kWarn > 0 || pats.some(pt => inCone(pt.x, pt.z, pt.yaw, me.x, me.z, RANGE + 1.6, HALF + .5)); }, qs };
    render();
    const off = ar.addTick(dt => {
      if(over || dt === 0) return; const p2 = player(); if(p2) hold(p2);
      t += dt; strikeCd -= dt;
      // patrols
      for(const pt of pats){ const tgt = pt.rt[pt.w], [tx, tz] = P(tgt[0], tgt[1]), dx = tx - pt.x, dz = tz - pt.z, d = Math.hypot(dx, dz);
        if(pt.pause > 0){ pt.pause -= dt; pt.sweep += dt; pt.yaw = pt.baseYaw + Math.sin(pt.sweep * 1.6) * .9; pt.m.ex2State = "idle"; pt.m.ex2Speed = 0; }
        else if(d < .1){ pt.w = (pt.w + 1) % pt.rt.length; pt.pause = 1.4 + R() * 1.2; pt.sweep = 0; pt.baseYaw = pt.yaw; }
        else { const st = Math.min(d, dt * 1.35); pt.x += dx / d * st; pt.z += dz / d * st; pt.yaw = Math.atan2(dx, dz); pt.m.ex2State = "run"; pt.m.ex2Speed = 1.8; }
        pt.m.root.position.set(pt.x, ar.gy(pt.x, pt.z), pt.z); pt.m.root.rotation.y = pt.yaw; pt.cg.position.set(pt.x, ar.gy(pt.x, pt.z), pt.z); pt.cg.rotation.y = pt.yaw; }
      // Kanna looks up now and then (warned first)
      if(kLook > 0){ kLook -= dt; if(kLook <= 0) kNext = 6 + R() * 6; }
      else if(kWarn > 0){ kWarn -= dt; if(kWarn <= 0){ kLook = 2.2; if(kanna) kanna.ex2State = "idle"; } }
      else { kNext -= dt; if(kNext <= 0){ kWarn = .9; api.toast("🎴 Kanna's pen stops...", "warn"); } }
      const w = watched(), peeking = ar.isDown("Space");
      if(qi < qs.length){
        if(peeking && !known[qi]){
          if(w && strikeCd <= 0){ strikes++; strikeCd = 1.8; peek[qi] = 0; api.sfx("hit"); ar.shake(.2); api.toast(strikes >= 3 ? "🚫 Third strike. " + NAME.kanna + ": \"Your squad is finished. Out.\"" : "⚠ Caught looking! Strike " + strikes + "/3 (" + (w === "Kanna" ? "Kanna saw you" : "a proctor saw you") + ")", "warn"); if(strikes >= 3){ expel(); return; } render(); }
          else if(!w){ peek[qi] = Math.min(1, peek[qi] + dt / 2); if(peek[qi] >= 1){ known[qi] = true; api.sfx("pickup"); render(); } }
        }
        if(thread){ thread.t -= dt; if(thread.t <= 0){ known[thread.q] = true; thread = null; api.toast("🧵 The answer slides down the thread.", "good"); render(); } }
        const e = document.getElementById("ex2cEye"); if(e){ e.textContent = w ? "👁 WATCHED" : kWarn > 0 ? "👁 careful" : "👁 clear"; e.className = "ex2cEye " + (w || kWarn > 0 ? "on" : "off"); }
        const c = document.getElementById("ex2cClock"); if(c){ const left = Math.max(0, LIMIT - t) / LIMIT * 45 * 60; c.textContent = "⏱ " + Math.floor(left / 60) + ":" + String(Math.floor(left % 60)).padStart(2, "0"); }
        const pk = document.getElementById("ex2cPeek"); if(pk) pk.textContent = Math.round(peek[qi] * 100) + "%";
      }
      if(t >= LIMIT && qi < qs.length){ api.toast("🔔 Pencils down!", "warn"); finishQs(); }
    });
    let fd = false; const clean = () => { if(fd) return; fd = true; off(); offK(); stopCam(); ar.grabKeys(false); holdB.remove(); sheet.remove(); inputOn(); };
    ctx.cleanups.push(clean);
    function expel(){ over = true; clean(); done({ score: scoreHall({ took: false, right, strikes: 3 }), note: "Caught three times: Kanna expelled your whole squad." }); }
    async function finishQs(){
      if(over) return; over = true; clean(); inputOff();
      await ar.cine(api, { shots: [{ pos: [cx - ux * 1, y0 + 2.2, cz - uz * 1], look: [kpos[0], y0 + 1.6, kpos[1]], to: [cx + ux * 1.5, y0 + 2, cz + uz * 1.5], dur: 6 }], lines: [
        { who: NAME.kanna, text: "Pencils down. Now, the tenth question.", shot: 0 },
        { who: NAME.kanna, text: "Before I read it: you may refuse it. Refuse, and you and your squad leave now, with a zero.", shot: 0 },
        { who: NAME.kanna, text: "Take it and answer wrong... and you will never sit the Chunin Selection again. Ever. Choose.", shot: 0 }], lastLabel: "Decide ▸" });
      if(ctx.ended) return;
      const took = await new Promise(r => api.card("The tenth question", "Take it, or walk out?", [NAME.kanna + " waits. A few examinees stand up and leave. " + first(ctx.squad[1].name) + " is looking at you."],
        [{ label: "Take the tenth question", id: "q10take", fn: () => r(true) }, { label: "Walk out", ghost: 1, id: "q10walk", fn: () => r(false) }], "hud"));
      if(ctx.ended) return;
      if(!took){ inputOn(); done({ score: 0, note: "You walked out at the tenth question. Your squad went with you." }); return; }
      await ar.cine(api, { shots: [{ pos: [cx + ux * 2 + rx * 2, y0 + 2.2, cz + uz * 2 + rz * 2], look: [kpos[0], y0 + 1.6, kpos[1]] }], lines: [
        { who: NAME.kanna, text: "...There is no tenth question. Choosing to take it WAS the answer.", shot: 0, fn: () => { arena.cheer(1); api.sfx("rankup"); } },
        { who: NAME.kanna, text: "A chunin walks into missions with no answers, every day. You pass. And the first nine? They were about how well you gather intel.", shot: 0 }], lastLabel: "Continue ▸" });
      inputOn();
      done({ score: scoreHall({ took: true, right, strikes }), note: right + "/9 right · " + strikes + " strike" + (strikes === 1 ? "" : "s") + " · took the tenth question" });
    }
  });
}

/* ============================================================ STAGE 2: THORNWOOD SURVIVAL ============================================================ */
function stForest(){
  return new Promise(done => {
    const S = bigSite(), T = ar.T(), cur = ctx.cur; const { x: cx, z: cz } = S, Rr = S.R, ux = S.ux, uz = S.uz, rx = uz, rz = -ux;
    const arena = newArena(cx, cz, Rr - .3, { wall: true, ring: false });
    const R = rng(cur.seed + 2027), sub = cur.sub && cur.sub.k === "forest" ? cur.sub : null;
    const LIMIT = 600, lv = lvl(); const sa = Math.atan2(ux, uz);
    const at = (a, d) => [cx + Math.sin(sa + a) * d, cz + Math.cos(sa + a) * d];
    const start = at(Math.PI, Rr - 3), door = at(Math.PI, 3.9);
    const homes = [at(-1.15, Rr * .66), at(0, Rr * .72), at(1.15, Rr * .66)], beastHome = at(1.95, Rr * .5), ruins = at(-1.9, Rr * .62), mist = at(2.45, Rr * .7);
    // colliders (trees, ruins, tower) through the game's own circle grid when available
    const C = W.__SL2ex2c, cols = []; const col = (x, z, r) => { if(C && C.add){ try{ C.add(x, z, r); cols.push([x, z]); }catch(e){} } };
    const uncol = () => { if(C && C.del && cols.length) try{ C.del((x, z) => cols.some(c => c[0] === x && c[1] === z)); }catch(e){} cols.length = 0; }; ctx.cleanups.push(uncol);   // up45: also removed when the forest stage ends (no invisible trees/tower in the later stages)
    // ---- build the forest
    const trunk = ar.mat(0x4a3220), leaf = ar.mat(0x2e5a2a), leaf2 = ar.mat(0x3e6a30), stone = ar.mat(0x7a7a72), dark = ar.mat(0x2a2a2a), water = ar.mat(0x3a7ac8, { basic: 1, transparent: true, opacity: .55 }), thorn = ar.mat(0x1e3a1e), mistM = ar.mat(0x7aff6a, { basic: 1, transparent: true, opacity: .2, depthWrite: false }), roof = ar.mat(0x6a2a1e);
    const grp = new T.Group();
    for(let i = 0; i < 44; i++){ const a = i / 44 * Math.PI * 2, x = cx + Math.sin(a) * Rr, z = cz + Math.cos(a) * Rr; ar.mesh(ar.cyl(0, 1, 3.4, 6), thorn, x, ar.gy(x, z) + 1.7, z, grp); }
    const ty = ar.gy(cx, cz); ar.mesh(ar.cyl(2.6, 3, 12, 12), stone, cx, ty + 6, cz, grp); ar.mesh(ar.cyl(0, 3.8, 3, 12), roof, cx, ty + 13.5, cz, grp);
    const dm = ar.mesh(ar.box(1.6, 2.6, .3), dark, door[0] + (cx - door[0]) * .2, ty + 1.3, door[1] + (cz - door[1]) * .2, grp); dm.rotation.y = sa;
    col(cx, cz, 3.1);
    const tl = ar.label("🗼 THE TOWER", "#ffe27a", 40); if(tl){ tl.position.set(cx, ty + 16, cz); grp.add(tl); }
    // river: a chord across the far half
    const rv0 = at(0, Rr * .38); const riv = ar.mesh(T.PlaneGeometry ? new T.PlaneGeometry(Rr * 2, 3) : ar.box(Rr * 2, .02, 3), water, rv0[0], ar.gy(rv0[0], rv0[1]) + .06, rv0[1], grp); if(T.PlaneGeometry) riv.rotation.x = -Math.PI / 2; riv.rotation.z = sa + Math.PI / 2;
    // ruins
    for(let i = 0; i < 6; i++){ const a = R() * Math.PI * 2, x = ruins[0] + Math.sin(a) * (1.5 + R() * 2.5), z = ruins[1] + Math.cos(a) * (1.5 + R() * 2.5), h = .8 + R() * 2.4; ar.mesh(ar.cyl(.45, .55, h, 8), stone, x, ar.gy(x, z) + h / 2, z, grp); col(x, z, .6); }
    // poison mist
    const mistMesh = ar.mesh(ar.sph(4.6, 14), mistM, mist[0], ar.gy(mist[0], mist[1]) + .4, mist[1], grp);
    // trees, kept off the paths and the key spots
    const keep = [start, door, ...homes, beastHome, ruins, mist, [cx, cz]];
    const segD = (x, z, a, b) => { const vx = b[0] - a[0], vz = b[1] - a[1], l = vx * vx + vz * vz || 1, k = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / l, 0, 1); return Math.hypot(x - a[0] - vx * k, z - a[1] - vz * k); };
    let nt = 0; const nTree = (game() && game().quality === "low") ? 34 : 56;
    for(let k = 0; k < 400 && nt < nTree; k++){ const a = R() * Math.PI * 2, d = 7.5 + R() * (Rr - 9.5), x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d;
      if(keep.some(p => Math.hypot(p[0] - x, p[1] - z) < 3.6) || segD(x, z, start, door) < 2.4 || Math.hypot(mist[0] - x, mist[1] - z) < 5.5) continue;
      const y = ar.gy(x, z), s = .8 + R() * .6; ar.mesh(ar.cyl(.22 * s, .34 * s, 3.2 * s, 7), trunk, x, y + 1.6 * s, z, grp); ar.mesh(ar.sph(1.5 * s, 8), leaf, x, y + 3.6 * s, z, grp); ar.mesh(ar.sph(1.05 * s, 8), leaf2, x + .3, y + 4.6 * s, z - .2, grp); col(x, z, .45 * s); nt++; }
    // kunai traps
    const traps = []; for(let i = 0; i < 6; i++){ const a = R() * Math.PI * 2, d = 8 + R() * (Rr - 12), x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d; const m = ar.mesh(ar.box(.9, .03, .9), dark, x, ar.gy(x, z) + .03, z, grp); traps.push({ x, z, m, armed: !(sub && sub.traps && sub.traps[i] === 0) }); if(!traps[i].armed) m.visible = false; }
    arena.add(grp);
    // ---- people
    const allies = mkAllies(start[0], start[1]);
    const daigo = tagged(arena.model(LOOK.daigo, start[0] + rx * 3, start[1] + rz * 3, sa), "🌲 " + NAME.daigo, "#ffe27a");
    const kinds = assignScrolls(R); const hunter = Math.floor(R() * 3);
    const squads = ctx.rivals.map((rv, k) => ({ k, rv, home: homes[k], carry: [kinds[k]], beaten: false, foe: null, grunts: [] }));
    const drops = [];
    let have = { sun: 1, moon: 0 }, beaten = 0, downs = 0, t = 0, over = false, opened = false, tempted = false, refused = false, trapsHit = 0, beastDown = false, night = false, day = 1, hintCd = 0, saveCd = 15, inMist = false, cardOpen = false;
    if(sub){ have = { sun: sub.have.sun | 0, moon: sub.have.moon | 0 }; downs = sub.downs | 0; t = +sub.t || 0; opened = !!sub.opened; tempted = !!sub.tempted; refused = !!sub.refused; trapsHit = sub.traps ? sub.traps.filter(x => x === 0).length : 0; beastDown = !!sub.beast;
      (sub.beaten || []).forEach(k => { if(squads[k]){ squads[k].beaten = true; beaten++; } }); (sub.carry || []).forEach((c, k) => { if(squads[k] && Array.isArray(c)) squads[k].carry = c.slice(); }); }
    const spawnSquad = q => { const [hx, hz] = q.home; q.foe = rivalFoe(q.rv, hx, hz, lv, 1.5, "⚔ " + q.rv.name + "'s squad" + (q.k === hunter ? " · hunting you" : "")); if(q.foe){ q.foe.home && q.foe.home.set && q.foe.home.set(hx, 0, hz); }
      for(let i = 0; i < 2; i++){ const gx = hx + (i ? 1.6 : -1.6), gz = hz + 1.2; const gf = grunt(gx, gz, lv - 1, "🗡 " + first(q.rv.name) + "'s squadmate"); if(gf) q.grunts.push(gf); } };
    for(const q of squads) if(!q.beaten) spawnSquad(q);
    if(sub && Array.isArray(sub.drops)) for(const d of sub.drops) drop(d.kind, d.x, d.z);
    let beast = null;
    if(!beastDown){ const k = W.__SL2ex2k, g = game(); beast = rivalFoe({ name: "Thornback", ap: { body: "male", hairstyle: "spiky", hair: "#3a2a1a", eyes: "#c03030", outfit: "#4a3a2a", headband: "none", build: "sturdy" }, style: "stone" }, beastHome[0], beastHome[1], lv + 2, 2.6, "🐗 Thornback, the forest beast");
      if(beast){ beast.dmg = Math.round(beast.dmg * 1.5); beast.speed *= .95; try{ const r0 = beast.model.root; r0.scale && r0.scale.set && r0.scale.set(1.9, 1.9, 1.9); const fur = ar.mat(0x4a3420), horn = ar.mat(0xe9e0c8); ar.mesh(ar.sph(.55, 8), fur, 0, 1.35, -.25, r0).scale.set(1.3, 1, 1.5); const h1 = ar.mesh(ar.cyl(0, .08, .5, 5), horn, -.18, 1.95, .12, r0), h2 = ar.mesh(ar.cyl(0, .08, .5, 5), horn, .18, 1.95, .12, r0); h1.rotation.x = h2.rotation.x = .5; }catch(e){} }
      void k; void g; }
    const pl = player(); if(sub){ place(pl, start[0], start[1], sa); } else place(pl, start[0], start[1], sa);
    try{ game().cam.yaw = pl.yaw + Math.PI; }catch(e){}
    arena.heal();
    // night overlay + lantern
    const nightEl = api.el("div", { class: "ex2cNight", id: "ex2cNight" }); document.body.append(nightEl);
    let lamp = null; try{ if(T.PointLight){ lamp = new T.PointLight(0xffd8a0, 1.4, 14); arena.add(lamp); } }catch(e){ lamp = null; }
    ctx.cleanups.push(() => { nightEl.remove(); });
    const hud = ar.hud(api);
    const foes = () => { const L = []; for(const q of squads){ if(q.foe && !q.beaten) L.push(q.foe); for(const g of q.grunts) if(!g.dead) L.push(g); } if(beast && !beastDown) L.push(beast); for(const g of extra) if(!g.dead) L.push(g); return L; };
    const extra = [];
    function drop(kind, x, z){ const g = new T.Group(); const sc = ar.mesh(ar.cyl(.12, .12, .7, 8), ar.mat(kind === "moon" ? 0x9ab8ff : 0xffd34a), 0, .5, 0, g); sc.rotation.z = Math.PI / 2;
      if(T.RingGeometry){ const ring = ar.mesh(new T.RingGeometry(.6, .8, 20), ar.mat(kind === "moon" ? 0x9ab8ff : 0xffd34a, { basic: 1, transparent: true, opacity: .6, double: 1 }), 0, .05, 0, g); ring.rotation.x = -Math.PI / 2; }
      const lb = ar.label(kind === "moon" ? "🌙 Moon Scroll" : "☀ Sun Scroll", kind === "moon" ? "#9ab8ff" : "#ffd34a", 26); if(lb){ lb.position.y = 1.3; g.add(lb); }
      g.position.set(x, ar.gy(x, z), z); arena.add(g); drops.push({ kind, x, z, g }); }
    function saveSub(){ if(ctx.replay || over) return; cur.sub = { k: "forest", t: Math.round(t), have: Object.assign({}, have), downs, opened, tempted, refused, beast: beastDown ? 1 : 0, beaten: squads.filter(q => q.beaten).map(q => q.k), carry: squads.map(q => q.carry.slice()), traps: traps.map(x => x.armed ? 1 : 0), drops: drops.map(d => ({ kind: d.kind, x: d.x, z: d.z })) }; api.save(); }
    ctx.probe.forest = { squads, drops, door, get have(){ return have; }, get t(){ return t; }, get beast(){ return beast; }, get beaten(){ return beaten; }, get cardOpen(){ return cardOpen; }, saveSub };
    function beatSquad(q){
      q.beaten = true; beaten++; const f = q.foe, x = f ? f.pos.x : q.home[0], z = f ? f.pos.z : q.home[1];
      ar.smoke(x, ar.gy(x, z) + 1, z, 22); if(f) arena.dropFoe(f); for(const g of q.grunts){ if(!g.dead){ ar.smoke(g.pos.x, g.pos.y + 1, g.pos.z, 10); arena.dropFoe(g); } }
      q.carry.forEach((kind, i) => drop(kind, x + (i ? 1 : 0), z + (i ? .8 : 0))); q.carry = [];
      if(!ctx.replay) api.recordResult(q.rv, true);
      say(q.rv.name, api.rivalLine(q.rv, "lose"), "good"); api.sfx("rankup"); saveSub();
    }
    function tempt(){
      cardOpen = true; tempted = true; const m = ctx.squad[1];
      api.card("Thornwood", first(m.name) + " has an idea", [first(m.name) + ": \"Nobody's watching. What if we just... peek inside the Sun Scroll? It might show us the way to the tower.\"", api.el("p", { class: "ex2P mut" }, "Daigo said it at the gate: never open the scrolls before the tower.")],
        [{ label: "No. We keep it sealed.", id: "tempRefuse", fn: () => { cardOpen = false; refused = true; say(first(m.name), "...Yeah. You're right. Sorry.", "good"); saveSub(); } },
         { label: "Open it", ghost: 1, id: "tempOpen", fn: () => { cardOpen = false; opened = true; const p2 = player(); ar.smoke(p2.pos.x, p2.pos.y + 1, p2.pos.z, 30); ar.shake(.4); api.toast("💥 The seal bursts: summoned guardians pour out!", "warn");
           for(let i = 0; i < 2; i++){ const a = (p2.yaw || 0) + (i ? .8 : -.8); const g = grunt(p2.pos.x + Math.sin(a) * 4, p2.pos.z + Math.cos(a) * 4, lv + 1, "📜 Scroll guardian"); if(g){ g.aggro = true; extra.push(g); } } saveSub(); } }], "hud");
    }
    arena.lethalCb = () => {
      downs++; api.sfx("hit");
      if(downs >= 3){ api.toast("🩹 Down a third time. Daigo pulls your squad out of Thornwood.", "warn"); finish(false, "downs"); return; }
      const p2 = player(); let thief = null; for(const q of squads) if(!q.beaten && q.foe && Math.hypot(q.foe.pos.x - p2.pos.x, q.foe.pos.z - p2.pos.z) < 14){ thief = q; break; }
      if(thief && have.sun > 0){ have.sun--; thief.carry.push("sun"); api.toast("📜 " + first(thief.rv.name) + "'s squad grabbed your Sun Scroll while you were down! Take it back.", "warn"); }
      else api.toast("🩹 You went down (" + downs + "/3). Your squad drags you clear.", "warn");
      place(p2, start[0], start[1], sa); saveSub();
    };
    inputOn();
    api.toast("🌲 " + NAME.daigo + ": \"Ten minutes. Sun and Moon to the tower. And DON'T open them.\"", "good");
    const off = ar.addTick(dt => {
      if(over || dt === 0) return; const p2 = player(); if(!p2) return;
      if(cardOpen){ for(const f of foes()) f.aggro = false; return; }
      t += dt; hintCd -= dt; saveCd -= dt;
      // day ticks + nightfall
      const d2 = Math.min(5, 1 + Math.floor(t / (LIMIT / 5))); if(d2 !== day){ day = d2; api.toast((day >= 3 ? "🌙" : "☀") + " Day " + day + " in Thornwood", "good"); }
      if(!night && t >= LIMIT * .55){ night = true; nightEl.classList.add("on"); api.toast("🌙 Night falls over Thornwood. The rival squads hunt by sound now.", "warn"); }
      if(lamp){ lamp.position.set(p2.pos.x, p2.pos.y + 2.5, p2.pos.z); lamp.intensity = night ? 1.6 : 0; }
      // rival squads: aggro by distance, the hunters close in
      for(const q of squads){ if(q.beaten) continue; const f = q.foe; if(!f) continue;
        if(q.k === hunter && t > 90){ const h = q.home, dx = p2.pos.x - h[0], dz = p2.pos.z - h[1], d = Math.hypot(dx, dz); if(d > 5){ h[0] += dx / d * dt * (night ? 1.4 : 1); h[1] += dz / d * dt * (night ? 1.4 : 1); f.home && f.home.set && f.home.set(h[0], 0, h[1]); } }
        const rad = night ? 18 : 13, near = Math.hypot(f.pos.x - p2.pos.x, f.pos.z - p2.pos.z) < rad;
        const dmg = vtake(f); if(dmg > 0){ f.ex2v.hp -= dmg; f.ex2hit = 1; }
        f.aggro = near || !!f.ex2hit; for(const g of q.grunts) if(!g.dead) g.aggro = near || g.hp < g.maxHp;
        if(f.ex2v.hp <= 0) beatSquad(q); }
      if(beast && !beastDown){ const dmg = vtake(beast); if(dmg > 0){ beast.ex2v.hp -= dmg; beast.ex2hit = 1; } beast.aggro = Math.hypot(beast.pos.x - p2.pos.x, beast.pos.z - p2.pos.z) < 9 || !!beast.ex2hit;
        if(beast.ex2v.hp <= 0){ beastDown = true; ar.smoke(beast.pos.x, beast.pos.y + 1, beast.pos.z, 30); arena.dropFoe(beast); api.toast("🐗 Thornback crashes down. The forest goes quiet for a moment.", "good"); arena.cheer(1); saveSub(); } }
      followAllies(allies, dt, foes);
      if(daigo){ daigo.root.visible = t < 20; }
      // scrolls on the ground
      for(let i = drops.length - 1; i >= 0; i--){ const d = drops[i]; if(Math.hypot(p2.pos.x - d.x, p2.pos.z - d.z) < 1.7){ have[d.kind]++; ar.disposeTree(d.g); drops.splice(i, 1); api.sfx("pickup"); api.toast(d.kind === "moon" ? "🌙 Moon Scroll! " + (have.sun ? "Head for the tower." : "Now get your Sun Scroll back.") : "☀ Sun Scroll" + (have.sun > 1 ? " (a spare)" : "") + "!", "good"); saveSub(); } }
      // traps + mist
      for(const tr of traps){ if(tr.armed && Math.hypot(p2.pos.x - tr.x, p2.pos.z - tr.z) < 1){ tr.armed = false; tr.m.visible = false; trapsHit++; p2.hp = Math.max(1, p2.hp - p2.maxHp * .07); ar.sparks(tr.x, ar.gy(tr.x, tr.z) + 1, tr.z, 0xcfd8e0, 18); api.sfx("hit"); api.toast("🪤 Kunai trap!", "warn"); } }
      const im = Math.hypot(p2.pos.x - mist[0], p2.pos.z - mist[1]) < 4.6; if(im){ p2.hp = Math.max(1, p2.hp - p2.maxHp * .025 * dt); if(!inMist) api.toast("☠ Poison mist! Get out of it.", "warn"); } inMist = im; mistMesh.scale && mistMesh.scale.set && mistMesh.scale.set(1 + Math.sin(t) * .04, 1, 1 + Math.cos(t) * .04);
      // the temptation
      if(!tempted && t >= 150){ tempt(); return; }
      // the tower door
      if(Math.hypot(p2.pos.x - door[0], p2.pos.z - door[1]) < 4.2){ if(canEnterTower(have)){ finish(true, "tower"); return; } if(hintCd <= 0){ hintCd = 8; api.toast("🗼 The door won't open: you need a Sun AND a Moon Scroll.", "warn"); } }
      if(saveCd <= 0){ saveCd = 15; saveSub(); }
      const left = Math.max(0, LIMIT - t); hud.set("Thornwood · Day " + day, "⏱ " + Math.floor(left / 60) + ":" + String(Math.floor(left % 60)).padStart(2, "0") + " · ☀ " + (have.sun ? "✓" : "✗") + " · 🌙 " + (have.moon ? "✓" : "✗") + " · squads beaten " + beaten + "/3 · downs " + downs + "/3");
      if(t >= LIMIT){ api.toast("🔔 Time's up in Thornwood.", "warn"); finish(false, "time"); }
    });
    let fd = false; const clean = () => { if(fd) return; fd = true; off(); hud.remove(); arena.lethalCb = null; if(!over) saveSub(); nightEl.remove(); uncol(); };
    ctx.cleanups.push(clean);
    function finish(ok, why){
      over = true; const left = Math.max(0, LIMIT - t);
      const score = scoreForest({ ok, left, limit: LIMIT, beaten, beast: beastDown, refused, downs, traps: trapsHit });
      if(ok){ arena.cheer(1); api.sfx("rankup"); }
      setTimeout(() => { clean(); done({ score, note: ok ? "Reached the tower with " + Math.floor(left / 60) + ":" + String(Math.floor(left % 60)).padStart(2, "0") + " left · " + beaten + "/3 squads beaten" + (beastDown ? " · felled Thornback" : "") + (opened ? " · opened the scroll" : refused ? " · kept the scroll sealed" : "") : why === "time" ? "Time ran out in Thornwood" : "Carried out of Thornwood after 3 downs" }); }, 900);
    }
  });
}

/* ============================================================ STAGE 3: TOWER PRELIMINARIES ============================================================ */
async function stPrelim(){
  const S = bigSite(); const { x: cx, z: cz } = S, ux = S.ux, uz = S.uz, rx = uz, rz = -ux;
  const arena = newArena(cx, cz, 9, { wall: true });
  const T = ar.T(), grp = new T.Group(), y0 = ar.gy(cx, cz);
  const floor = ar.mesh(ar.cyl(9.4, 9.4, .12, 32), ar.mat(0x6a6a66), cx, y0 + .06, cz, grp); void floor;
  const bx = cx + ux * 11.5, bz = cz + uz * 11.5; const board = ar.mesh(ar.box(7, 3.4, .3), ar.mat(0x0a1a12), bx, ar.gy(bx, bz) + 3.4, bz, grp); board.rotation.y = Math.atan2(ux, uz);
  const bl = ar.label("PRELIMINARIES", "#5aff9a", 40); if(bl){ bl.position.set(bx, ar.gy(bx, bz) + 3.6, bz); grp.add(bl); }
  arena.add(grp);
  tagged(arena.model(LOOK.seiren, cx + ux * 9.6, cz + uz * 9.6, Math.atan2(-ux, -uz)), "⚖ " + NAME.seiren, "#ffe27a");
  ctx.squad.forEach((s, i) => tagged(arena.model(s.ap, cx - rx * 10.5 + ux * (i * 1.6 - .8), cz - rz * 10.5 + uz * (i * 1.6 - .8), Math.atan2(rx, rz)), "🤝 " + first(s.name), "#9fe0a0"));
  const R = ctx.R, pick = pickPrelim(ctx.rivals, ctx.wild, R);
  const opp = pick.kind === "rival" ? Object.assign({}, ctx.rivals[pick.ri], { gim: null }) : Object.assign({}, ctx.wild[pick.wi], { gim: ctx.wild[pick.wi].g });
  ctx.rivals.forEach((rv, i) => { if(pick.kind === "rival" && pick.ri === i) return; tagged(arena.model(rv.ap, cx + rx * 10.5 + ux * (i - 1) * 1.6, cz + rz * 10.5 + uz * (i - 1) * 1.6, Math.atan2(-rx, -rz)), "⚔ " + first(rv.name), "#ffd34a"); });
  arena.crowd(13, 34, { a0: Math.atan2(-ux, -uz) - 1.2, span: .38 });
  place(player(), cx - ux * 5, cz - uz * 5, sa(ux, uz)); arena.heal(); inputOff();
  // the electronic board spins names
  await new Promise(res => {
    const names = ["You", ...ctx.rivals.map(r => r.name), ...ctx.wild.map(w => w.name), ...ctx.squad.map(s => s.name)];
    const scr = api.el("div", { class: "ex2cBoard", id: "ex2cBoard" }, "...");
    let n = 0; const iv = setInterval(() => { scr.textContent = names[n % names.length] + "  vs  " + names[(n * 3 + 1) % names.length]; n++; }, 70);
    const stop = () => { clearInterval(iv); scr.textContent = "YOU  vs  " + opp.name.toUpperCase(); api.sfx("quest"); };
    setTimeout(stop, 2200); ctx.cleanups.push(() => clearInterval(iv));
    api.card("Tower Preliminaries", "The board picks your fight", [scr, api.el("p", { class: "ex2P" }, NAME.seiren + ": \"Too many of you made it through the forest. One fight each. No second chances.\""),
      api.el("p", { class: "ex2P mut" }, opp.gim ? "Wildcard: " + opp.blurb + "." : "Rival: " + api.STYLES[opp.style].name + ". " + api.STYLES[opp.style].desc)],
      [{ label: "Step into the ring ▸", id: "prelimGo", fn: () => { stop(); res(); } }], "hud");
  });
  if(ctx.ended) return { score: 0 };
  const lv = lvl(); const foe = rivalFoe(opp, cx + ux * 5, cz + uz * 5, lv, 2.0, (opp.gim ? "🎴 " : "⚔ ") + opp.name);
  if(!foe) return { score: 64, note: "The ring wasn't ready, so Seiren passed you on your forest record." };
  if(opp.gim === "weights") foe.speed *= .75;
  let dropped = false, cloneT = 8, drainMsg = false; const clones = [];
  const res = await fight({ foe, name: opp.name, limit: 100, sx: cx - ux * 5, sz: cz - uz * 5, fx: cx + ux * 5, fz: cz + uz * 5,
    onTick: (dt, t, f, p2) => {
      if(opp.gim === "weights" && !dropped && f.ex2v.hp < f.ex2v.max * .5){ dropped = true; f.speed *= 2.1; f.dmg = Math.round(f.dmg * 1.15); ar.smoke(f.pos.x, f.pos.y + .5, f.pos.z, 26); ar.shake(.35); api.toast("🏋 " + first(opp.name) + " drops the training weights. Thud. Now he's FAST.", "warn"); }
      if(opp.gim === "drain" && Math.hypot(f.pos.x - p2.pos.x, f.pos.z - p2.pos.z) < 6){ p2.chakra = Math.max(0, (p2.chakra || 0) - 6 * dt); if(!drainMsg){ drainMsg = true; api.toast("🌀 " + first(opp.name) + " is draining your chakra. Keep your distance!", "warn"); } }
      if(opp.gim === "mirror"){ cloneT -= dt; if(cloneT <= 0){ cloneT = 18; for(let i = 0; i < 2; i++){ const a = Math.random() * 6.28; const c = grunt(f.pos.x + Math.sin(a) * 2.5, f.pos.z + Math.cos(a) * 2.5, Math.max(1, lv - 3), "🪞 Mirror clone", opp.ap); if(c){ c.maxHp = c.hp = 1; c.aggro = true; c.ex2life = 12; clones.push(c); } } ar.smoke(f.pos.x, f.pos.y + 1, f.pos.z, 20); api.toast("🪞 Mirror clones! One hit breaks each.", "warn"); }
        for(let i = clones.length - 1; i >= 0; i--){ const c = clones[i]; c.ex2life -= dt; if(c.dead || c.ex2life <= 0){ if(!c.dead) ar.smoke(c.pos.x, c.pos.y + 1, c.pos.z, 8); arena.dropFoe(c); clones.splice(i, 1); } } }
    } });
  for(const c of clones) arena.dropFoe(c);
  if(ctx.ended) return { score: 0 };
  if(pick.kind === "rival" && !ctx.replay) api.recordResult(ctx.rivals[pick.ri], res.won);
  if(pick.kind === "rival") say(opp.name, api.rivalLine(ctx.rivals[pick.ri], res.won ? "lose" : "win"), res.won ? "good" : "warn");
  // the squadmates' prelims on the board
  const lines = ctx.squad.map((s, i) => { const w = ctx.wild[(i + 3) % ctx.wild.length], won = R() < .6; return s.name + (won ? " beat " : " lost to ") + w.name; });
  await new Promise(r => api.card("Preliminaries · results", res.won ? "You're through to the finals" : "Eliminated", [api.el("div", { class: "ex2cBoard" }, (res.won ? "YOU  WIN" : "YOU  LOSE") + "  ·  " + opp.name), ...lines.map(l => api.el("p", { class: "ex2P" }, "🖥 " + l))],
    [{ label: "Continue ▸", id: "prelimOk", fn: r }], "hud"));
  return { score: scorePrelim(res), note: (res.won ? "Beat " : "Lost to ") + opp.name + (res.why === "time" ? " on the judge's call" : "") + " in " + res.time.toFixed(0) + "s" };
}
const sa = (ux, uz) => Math.atan2(ux, uz);

/* ============================================================ INTERLUDE: ONE MONTH OF TRAINING ============================================================ */
async function stTraining(){
  const S = bigSite(); const { x: cx, z: cz } = S, ux = S.ux, uz = S.uz;
  const arena = newArena(cx, cz, 12, { wall: false, ring: false });
  api.banner("One month later...", "Training for the finals", 2400);
  const pick = await new Promise(res => {
    const box = api.el("div", { class: "ex2cMent" });
    MENTORS.forEach((m, i) => box.append(api.el("button", { class: "ex2Opt", "data-ex2-mentor": String(i), onclick: () => { api.closeOverlays(); res(i); } }, api.el("b", {}, m.name), api.el("i", {}, m.pers), api.el("i", {}, "Boost: " + m.boost + " (" + m.desc + ")"))));
    api.card("Interlude", "Pick a mentor", [box], [{ label: "Skip training", ghost: 1, id: "trainSkip", fn: () => res(-1) }], "hud");
  });
  if(ctx.ended) return {};
  if(pick < 0){ ctx.boost = null; ctx.cur.data.boost = null; api.save(); return { note: "Skipped training" }; }
  const M = MENTORS[pick]; const mm = tagged(arena.model(M.look, cx + ux * 3, cz + uz * 3, Math.atan2(-ux, -uz)), "🧭 " + M.name, "#ffe27a"); void mm;
  place(player(), cx - ux * 1, cz - uz * 1, sa(ux, uz));
  say(M.name, pick === 0 ? "Three tests. Do not waste my time." : pick === 1 ? "Ooh, a new student! Let's make this fun!" : "Three tests... or is it one test, three times?");
  let passes = 0;
  passes += await chWater(M) ? 1 : 0; if(ctx.ended) return {};
  passes += await chTargets(M) ? 1 : 0; if(ctx.ended) return {};
  passes += await chCharge(M) ? 1 : 0; if(ctx.ended) return {};
  const m = boostPower(passes); ctx.boost = { id: M.id, m, mentor: M.name, name: M.boost }; ctx.cur.data.boost = ctx.boost; api.save();
  await new Promise(r => api.card("One month later", M.boost + " learned", [api.el("p", { class: "ex2P" }, M.name + " taught you " + M.boost + ": " + M.desc + "."), api.el("p", { class: "ex2P" }, "Challenges cleared: " + passes + "/3 · boost strength " + Math.round(m * 100) + "%")],
    [{ label: "To the finals ▸", id: "trainOk", fn: r }], "hud"));
  return { note: M.boost + " at " + Math.round(m * 100) + "%" };
}
function chWater(M){
  return new Promise(done => api.card("Challenge 1 of 3", "Waterfall endurance", ["Stand under the falls. Hold SPACE (or HOLD) to push chakra against the water: keep the needle in the blue band for 12 seconds. 65% of the time in the band passes."], [{ label: "Begin ▸", id: "chGo", fn: () => {
    const meter = api.el("div", { class: "ex2Meter" }), band = api.el("div", { class: "band" }), ndl = api.el("div", { class: "ndl" }); meter.append(band, ndl); document.body.append(meter);
    ar.grabKeys(true); const hb = ar.holdButton("HOLD", "Space"); const hud = ar.hud(api);
    let t = 0, n = .3, vel = 0, inB = 0, bc = .5, over = false;
    ctx.probe.train = { phase: "water", get needle(){ return n; }, get band(){ return bc; } };
    const off = ar.addTick(dt => { if(over || dt === 0) return; t += dt; bc = .5 + Math.sin(t * .9) * .22 + Math.sin(t * 2.3) * .06; const w = .2;
      vel += (ar.isDown("Space") ? 1.5 : -1.7) * dt; vel *= .9; n = clamp(n + vel * dt * 2.2, 0, 1); if(Math.abs(n - bc) < w / 2) inB += dt;
      band.style.bottom = ((bc - w / 2) * 100) + "%"; band.style.height = (w * 100) + "%"; ndl.style.bottom = (n * 100) + "%";
      hud.set("Waterfall", (12 - t).toFixed(1) + "s · in band " + Math.round(inB / Math.max(.01, t) * 100) + "%");
      if(t >= 12){ over = true; fin(inB / 12 >= .65); } });
    let fd = false; const clean = () => { if(fd) return; fd = true; off(); meter.remove(); hb.remove(); hud.remove(); ar.grabKeys(false); };
    ctx.cleanups.push(clean);
    function fin(ok){ clean(); say(M.name, ok ? "Hm. Acceptable." : "The water won. Again, next month.", ok ? "good" : "warn"); done(ok); }
  } }], "hud"));
}
function chTargets(M){
  return new Promise(done => api.card("Challenge 2 of 3", "Target barrage", ["Targets pop up around you for a moment each. Attack or throw while facing one (or right next to it) to hit it. Hit 5 of 8."], [{ label: "Begin ▸", id: "chGo", fn: () => {
    inputOn(); const T = ar.T(); const hud = ar.hud(api); const p0 = player(); const ox = p0.pos.x, oz = p0.pos.z;
    let i = 0, hits = 0, life = 0, cur = null, lastAtk = "", over = false; const R = ctx.R;
    const spawn = () => { if(cur){ ar.disposeTree(cur.g); cur = null; } if(i >= 8){ over = true; fin(); return; } const a = R() * Math.PI * 2, d = 3 + R() * 3, x = ox + Math.sin(a) * d, z = oz + Math.cos(a) * d; const g = new T.Group(); const disc = ar.mesh(ar.cyl(.45, .45, .1, 12), ar.mat(0xd9c27a), 0, 1.4, 0, g); disc.rotation.x = Math.PI / 2; ar.mesh(ar.cyl(.05, .05, 1.4, 5), ar.mat(0x7a5232), 0, .7, 0, g); g.position.set(x, ar.gy(x, z), z); ctx.arena.add(g); cur = { x, z, g }; life = 2.2; i++; };
    ctx.probe.train = { phase: "targets", get target(){ return cur; } };
    spawn();
    const off = ar.addTick(dt => { if(over || dt === 0) return; const p2 = player(); if(!p2) return; life -= dt;
      const st = String(p2.state || ""), atk = /^(throw|light|heavy|attack|cast)/.test(st);
      if(atk && st !== lastAtk && cur){ const dx = cur.x - p2.pos.x, dz = cur.z - p2.pos.z, dd = Math.hypot(dx, dz), fx = Math.sin(p2.yaw || 0), fz = Math.cos(p2.yaw || 0); if((dx * fx + dz * fz) / (dd || 1) > .5 || dd < 2.2){ hits++; ar.sparks(cur.x, ar.gy(cur.x, cur.z) + 1.4, cur.z, 0xffe27a, 14); api.sfx("hit"); spawn(); } }
      lastAtk = atk ? st : "";
      if(!over && life <= 0) spawn();
      hud.set("Target barrage", "🎯 " + hits + "/8 · target " + Math.min(i, 8) + "/8"); });
    let fd = false; const clean = () => { if(fd) return; fd = true; off(); hud.remove(); if(cur) ar.disposeTree(cur.g); };
    ctx.cleanups.push(clean);
    function fin(){ clean(); const ok = hits >= 5; say(M.name, ok ? "Sharp eyes. Good." : "Too slow. The targets laughed at you.", ok ? "good" : "warn"); done(ok); }
  } }], "hud"));
}
function chCharge(M){
  return new Promise(done => api.card("Challenge 3 of 3", "Chakra reservoir", ["Hold SPACE (or CHARGE) to fill the reservoir, and let go while the needle is in the gold zone. Go past the top and it spills. 3 tries, 2 good ones pass."], [{ label: "Begin ▸", id: "chGo", fn: () => {
    const meter = api.el("div", { class: "ex2Meter" }), band = api.el("div", { class: "band" }), ndl = api.el("div", { class: "ndl" }); band.style.background = "rgba(255,200,60,.35)"; band.style.borderColor = "#ffc83a"; band.style.bottom = "78%"; band.style.height = "14%"; meter.append(band, ndl); document.body.append(meter);
    ar.grabKeys(true); const hb = ar.holdButton("CHARGE", "Space"); const hud = ar.hud(api);
    let tries = 0, good = 0, g = 0, was = false, over = false, cool = 0;
    ctx.probe.train = { phase: "charge", get gauge(){ return g; } };
    const off = ar.addTick(dt => { if(over || dt === 0) return; cool -= dt; const dn = ar.isDown("Space");
      if(cool > 0){ g = Math.max(0, g - dt * 2); }
      else if(dn){ g += dt / 1.4; if(g > 1){ tries++; g = 0; cool = .8; api.toast("💦 It spilled!", "warn"); } }
      else if(was && g > 0){ tries++; const ok = g >= .78 && g <= .92; if(ok){ good++; api.sfx("pickup"); api.toast("✨ Perfect fill!", "good"); } else api.toast(g < .78 ? "Not enough chakra." : "Too much!", "warn"); g = 0; cool = .8; }
      was = dn && cool <= 0; ndl.style.bottom = (g * 100) + "%";
      hud.set("Chakra reservoir", "try " + Math.min(tries + 1, 3) + "/3 · good " + good);
      if(tries >= 3){ over = true; fin(good >= 2); } });
    let fd = false; const clean = () => { if(fd) return; fd = true; off(); meter.remove(); hb.remove(); hud.remove(); ar.grabKeys(false); };
    ctx.cleanups.push(clean);
    function fin(ok){ clean(); say(M.name, ok ? "Your well runs deep." : "A leaky bucket. We'll fix it.", ok ? "good" : "warn"); done(ok); }
  } }], "hud"));
}

/* ============================================================ STAGE 4: THE FINALS STADIUM ============================================================ */
function bracketCard(b){
  const E = id => b.ent.find(e => e.id === id), nm = id => !id ? "?" : id === "P" ? "You" : (E(id) || {}).name || "?";
  const grid = api.el("div", { class: "ex2cBr" });
  const cell = (a, c, w, lbl) => api.el("div", { class: a === "P" || c === "P" ? "me" : "" }, (lbl ? lbl + ": " : "") + nm(a) + " vs " + nm(c) + (w ? " \u2192 " + nm(w) : ""));
  for(let i = 0; i < 4; i++){ grid.append(cell(b.ent[i * 2].id, b.ent[i * 2 + 1].id, b.qf[i], "QF")); if(i === 1) grid.append(cell(b.qf[0], b.qf[1], b.sf[0], "SF"), cell(b.sf[0], b.sf[1], b.f, "FINAL")); if(i === 3) grid.append(cell(b.qf[2], b.qf[3], b.sf[1], "SF"), api.el("div", {}, "")); }
  return grid;
}
async function stFinals(){
  const S = bigSite(); const { x: cx, z: cz } = S, ux = S.ux, uz = S.uz, rx = uz, rz = -ux, cur = ctx.cur;
  const arena = newArena(cx, cz, 12, { wall: true });
  const T = ar.T(), grp = new T.Group(), y0 = ar.gy(cx, cz);
  ar.mesh(ar.cyl(12.4, 12.4, .1, 40), ar.mat(0xc8b48a), cx, y0 + .05, cz, grp);
  const kx = cx + ux * 17, kz = cz + uz * 17, ky = ar.gy(kx, kz);
  const kb = ar.mesh(ar.box(6, 3, 3.4), ar.mat(0x5a2a1e), kx, ky + 1.5, kz, grp); kb.rotation.y = sa(ux, uz);
  const kr = ar.mesh(ar.box(6.6, .3, 4), ar.mat(0x8a2a1e), kx, ky + 5.4, kz, grp); kr.rotation.y = sa(ux, uz);
  for(const s of [-1, 1]){ ar.mesh(ar.cyl(.15, .15, 2.4, 6), ar.mat(0x3a2a1a), kx + rx * 2.8 * s, ky + 4.2, kz + rz * 2.8 * s, grp); }
  const kl = ar.label("👑 KAGE BOX", "#ffe27a", 34); if(kl){ kl.position.set(kx, ky + 6.4, kz); grp.add(kl); }
  arena.add(grp);
  const kage = arena.model(LOOK.kage, kx, kz, Math.atan2(-ux, -uz)); if(kage){ kage.root.position.y = ky + 3; kage.static = false; tagged(kage, "👑 " + NAME.kage, "#ffe27a"); }
  const seiren = tagged(arena.model(LOOK.seiren, cx, cz, Math.atan2(-ux, -uz)), "⚖ " + NAME.seiren, "#ffe27a");
  const a0 = Math.atan2(-ux, -uz) - Math.PI * .8; for(const [r, n] of [[14.5, 46], [16.5, 50], [18.5, 54]]) arena.crowd(r, n, { a0: a0 + .25, span: .82 });
  ctx.squad.forEach((s, i) => { const m = arena.model(s.ap, kx - rx * (4.5 + i * 1.3), kz - rz * (4.5 + i * 1.3), Math.atan2(-ux, -uz)); tagged(m, "🤝 " + first(s.name), "#9fe0a0"); });
  place(player(), cx - ux * 5, cz - uz * 5, sa(ux, uz)); arena.heal(); inputOff();
  const b = cur.data.bracket && cur.data.bracket.ent ? cur.data.bracket : makeBracket(ctx.rivals, ctx.wild, cur.seed + 99);
  b.qf = [null, null, null, null]; b.sf = [null, null]; b.f = null; b.mine = []; cur.data.bracket = b;
  ctx.M = freshM(); ctx.M.boost = ctx.boost ? 1 : 0;
  await ar.cine(api, { shots: [{ orbit: { c: [cx, y0 + 2, cz], r: 22, h: 9, a0: sa(ux, uz) + 2.4, a1: sa(ux, uz) + 4, dur: 12 } }, { pos: [kx - ux * 5, ky + 4, kz - uz * 5], look: [kx, ky + 4, kz] }], lines: [
    { who: NAME.seiren, text: "People of the village! Eight genin. One bracket. Watch closely: I am not only watching who wins.", shot: 0, card: { kick: "THE FINALS", name: "The Village Stadium", sub: "A bracket of 8 · judged promotion" }, fn: () => arena.cheer(3) },
    { who: NAME.kage, text: "Show us what our future looks like.", shot: 1, card: { kick: "IN THE KAGE BOX", name: NAME.kage, sub: "Watching every match" } },
    { who: NAME.seiren, text: "First match. To your marks.", shot: 0, card: null }], lastLabel: "To the bracket ▸" });
  if(ctx.ended) return { score: 0 };
  let wins = 0, lost = false; const lv = lvl();
  for(let round = 0; round < 3 && !lost && !ctx.ended; round++){
    const opp = bracketOpp(b, round), RN = ["Quarter-final", "Semi-final", "Final"][round];
    await new Promise(r => api.card("The bracket", RN + ": you vs " + opp.name, [bracketCard(b), api.el("p", { class: "ex2P mut" }, (opp.ri !== undefined ? "Rival · " : "Wildcard · ") + (api.STYLES[opp.style] ? api.STYLES[opp.style].name + ": " + api.STYLES[opp.style].desc : "") + (ctx.boost ? " · Your boost: " + ctx.boost.name : ""))],
      [{ label: "Fight ▸", id: "brGo", fn: r }], "hud"));
    if(ctx.ended) return { score: 0 };
    if(seiren){ seiren.root.position.set(cx + rx * 11, ar.gy(cx + rx * 11, cz + rz * 11), cz + rz * 11); }
    const rv = opp.ri !== undefined ? ctx.rivals[opp.ri] : opp;
    const foe = rivalFoe(rv, cx + ux * 5, cz + uz * 5, lv, 2.2 + round * .35, (opp.ri !== undefined ? "⚔ " : "🎴 ") + opp.name + " · " + RN);
    if(!foe){ bracketRecord(b, round, true); wins++; continue; }
    if(opp.ri !== undefined) say(opp.name, api.rivalLine(rv, "again"), "good");
    arena.cheer(1.6);
    const res = await fight({ foe, name: opp.name, limit: 120, sx: cx - ux * 5, sz: cz - uz * 5, fx: cx + ux * 5, fz: cz + uz * 5, metrics: ctx.M, boosted: true });
    if(ctx.ended) return { score: 0 };
    bracketRecord(b, round, res.won); if(res.won){ wins++; arena.wave(3.5); } else lost = true;
    if(opp.ri !== undefined && !ctx.replay) api.recordResult(rv, res.won);
    if(opp.ri !== undefined) say(opp.name, api.rivalLine(rv, res.won ? "lose" : "win"), res.won ? "good" : "warn");
    api.toast(res.won ? "🏟 The crowd is on its feet!" : "🏟 A groan rolls around the stands... but Seiren is still writing.", res.won ? "good" : "warn");
    if(seiren){ seiren.root.position.set(cx, y0, cz); }
    api.save();
  }
  bracketDone(b); api.save();
  const champion = wins === 3, J = judge(ctx.M, champion);
  await new Promise(r => {
    const rows = api.el("div", { class: "ex2cJudge" });
    for(const [k, v] of [["Judgment", J.judgment], ["Adaptability", J.adaptability], ["Courage", J.courage]]) rows.append(api.el("div", { class: "row" }, api.el("span", {}, k), api.el("div", { class: "bar" }, api.el("div", { class: "fill", style: { width: v + "%" } })), api.el("b", {}, String(v))));
    api.card("Arbiter Seiren's verdict", champion ? "Champion of the Selection" : (J.pass ? "Promoted, without the trophy" : "Not promoted"), [bracketCard(b), rows,
      api.el("div", { style: { display: "flex", gap: "12px", alignItems: "center" } }, api.gradeChip(api.gradeOf(J.score), true), api.el("p", { class: "ex2P" }, NAME.seiren + ": \"" + (champion ? "You won it all, and you won it well." : J.pass ? "You lost a match. You did not lose your judgment. That is what a chunin is." : "Winning was never the test. Today, you weren't ready.") + "\""))],
      [{ label: "Continue ▸", id: "verdictOk", fn: r }], "hud");
  });
  return { score: J.score, pass: J.pass, champion, wins, judge: J, note: (champion ? "Won the bracket" : "Reached the " + ["quarter-final", "semi-final", "final"][Math.min(2, wins)]) + " · judgment " + J.judgment + ", adaptability " + J.adaptability + ", courage " + J.courage };
}

/* ============================================================ PROMOTION + CEREMONY ============================================================ */
async function promote(){
  const { p, v, cur, acd, replay } = ctx;
  const keys = KEYS4, overall = api.overall(cur.scores, keys), grade = api.gradeOf(overall), mult = api.MULT[grade] || 1;
  const champion = !!(cur.data.bracket && cur.data.bracket.mine && cur.data.bracket.mine.length === 3 && cur.data.bracket.mine.every(Boolean));
  const stages = {}; for(const k of keys) stages[k] = { s: cur.scores[k] | 0, g: cur.grades[k] || api.gradeOf(cur.scores[k]) };
  const titles = champion ? ["Selection Champion"] : [];
  const r = api.grant(p, 2, { mult, grade, src: replay ? "exam2:replay" : "exam2:chunin", cosmeticTitles: titles });
  let bonus = 0; if(r.paid && champion){ bonus = Math.round(api.baseReward(2).ryo * .25); p.ryo = (p.ryo | 0) + bonus; }
  const prev = v.rec.chunin;
  if(!replay || !prev || !prev.grade || "SABCF".indexOf(grade) < "SABCF".indexOf(prev.grade)) v.rec.chunin = { grade, score: overall, stages, champion: champion ? 1 : (prev && prev.champion ? 1 : 0), boost: cur.data.boost ? cur.data.boost.id : null, at: Date.now(), replay: replay ? 1 : 0 };
  if(!replay){ v.cur = null; try{ if(acd){ acd.chunin = acd.chunin && typeof acd.chunin === "object" ? acd.chunin : {}; acd.chunin.passed = true; api.acdSave(); } }catch(e){} }
  const firstVest = !v.cos.includes("chunin_vest"); if(firstVest) v.cos.push("chunin_vest");
  api.save();
  await new Promise(res => {
    const rows = api.el("div", { class: "ex2Tbl" });
    api.CHUNIN.stages.filter(s => !s.optional).forEach(s => rows.append(api.el("div", {}, s.icon + " " + s.name + " · " + stages[s.key].s), api.el("b", {}, api.gradeChip(stages[s.key].g))));
    if(cur.data.boost) rows.append(api.el("div", {}, "🏋 Training boost"), api.el("b", {}, cur.data.boost.name || cur.data.boost.id));
    const rew = r.paid ? "💰 " + (r.ryo + bonus) + " ryo · ✨ " + r.xp + " XP" + (mult > 1 ? " (grade " + grade + " ×" + mult + ")" : "") + (bonus ? " · champion bonus +" + bonus : "") : "Replay: rank and rewards stay as they were.";
    api.card(replay ? "Replay results" : "Results", "The Chunin Selection", [api.el("div", { style: { display: "flex", gap: "16px", alignItems: "center" } }, api.gradeChip(grade, true), api.el("div", {}, api.el("p", { class: "ex2P" }, "Overall " + overall + "/100"), api.el("p", { class: "ex2P" }, rew),
      r.titles && r.titles.length ? api.el("p", { class: "ex2P" }, "🏷 New title: " + r.titles.join(", ")) : null, firstVest ? api.el("p", { class: "ex2P" }, "🦺 Chunin vest (rank cosmetic)") : null)), rows],
      [{ label: "To the rooftop ▸", id: "toCeremony", fn: res }], "");
  });
  // rooftop vest handover above the Kage box
  const S = bigSite(), kx = S.x + S.ux * 17, kz = S.z + S.uz * 17, ky = ar.gy(kx, kz);
  const arena = newArena(kx, kz, 6, { wall: false, ring: false });
  const kage = arena.model(LOOK.kage, kx + S.ux * .8, kz + S.uz * .8, Math.atan2(-S.ux, -S.uz)), sei = arena.model(LOOK.seiren, kx + S.uz * 1.6, kz - S.ux * 1.6, Math.atan2(-S.ux, -S.uz));
  ctx.rivals.forEach((rv, i) => arena.model(rv.ap, kx - S.ux * 3 + S.uz * (i - 1) * 1.5, kz - S.uz * 3 - S.ux * (i - 1) * 1.5, Math.atan2(S.ux, S.uz)));
  const pl = player(); place(pl, kx - S.ux * .6, kz - S.uz * .6, Math.atan2(S.ux, S.uz)); inputOff();
  const y = ky + .2, rvL = ctx.rivals.map(rv => ({ who: rv.name, text: api.rivalLine(rv, rv.record && rv.record.w > rv.record.l ? "lose" : "again"), shot: 1 }));
  await ar.cine(api, { shots: [{ pos: [kx - S.ux * 3 + S.uz * 2, y + 2.4, kz - S.uz * 3 - S.ux * 2], look: [kx, y + 1.5, kz], to: [kx - S.ux * 2.2 + S.uz * 1.2, y + 2, kz - S.uz * 2.2 - S.ux * 1.2], dur: 6 },
      { orbit: { c: [kx, y + 1.2, kz], r: 8, h: 3, a0: Math.atan2(S.ux, S.uz) + 2.4, a1: Math.atan2(S.ux, S.uz) + 3.6, dur: 8 } }],
    lines: [
      { who: NAME.kage, text: replay ? "You came back to prove it again? Good." : (p.name || "Genin") + ". Step forward.", shot: 0, card: { kick: "ON THE ROOFTOP", name: p.name || "Genin", sub: "Grade " + grade + " · " + overall + "/100" + (champion ? " · Champion" : "") } },
      { who: NAME.seiren, text: champion ? "Champion of the bracket, and judged worthy. A rare pair." : "You didn't need the trophy. You showed judgment when it mattered.", shot: 0 },
      { who: NAME.kage, text: "This vest says the village trusts you to lead others home. Wear it well, Chunin.", shot: 0, fn: () => { if(!replay && firstVest) api.setVest(p, true); ar.sparks(kx, y + 1.6, kz, 0xffe27a, 30); api.sfx("rankup"); } },
      ...rvL,
      { who: first(ctx.squad[0].name), text: "Chunin! I knew it. Drinks are on you!", shot: 1, card: null, fn: () => ar.flash(api) }
    ], lastLabel: "Finish ▸" });
  void kage; void sei;
  api.banner("🦺 Chunin", replay ? "Replay complete" : "You passed the Chunin Selection", 3000);
  end();
}

/* ---------- exit paths ---------- */
function end(){
  if(ctx.ended) return; ctx.ended = true;
  for(const f of ctx.cleanups.splice(0).reverse()) try{ f(); }catch(e){}
  try{ ar.endCine(); }catch(e){}
  inputOn();
  try{ ctx.arena && ctx.arena.dispose(); }catch(e){}
  try{ document.querySelectorAll(".ex2Meter,.ex2Touch,.ex2Pick,#ex2Hud,#ex2cSheet,#ex2cVs,#ex2cNight").forEach(n => n.remove()); }catch(e){}
  try{ const g = game(); g && g.cam && (g.cam.first = true); }catch(e){}
  api.ST.busy = false; try{ api.afterExam && api.afterExam(ctx); }catch(e){} api.save();
}
function abort(why){
  if(ctx.ended) return;
  end(); api.closeOverlays();
  api.toast(why === "world" ? "🏆 You left the exam grounds, so the Selection stopped. Cleared stages are saved." : "🏆 The Selection was interrupted. Cleared stages are saved.", "warn");
}
export const _test = { ctx: () => ctx, end, abort };
