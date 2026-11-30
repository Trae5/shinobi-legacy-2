/* ============================================================
   Shinobi Legacy: Remastered - Exams 2 (up42): the Academy "Headband Trials" (-> Genin).
   Proctors: Instructor Hayate + Assistant Mirei. Classmate rival: your first rival.
   1 Classroom Test   - 8 of 40 questions, answers shuffled, timer, 3 erasers, one trick question
   2 Tree Walk        - 3D chakra climb up a trunk, drifting band, live race against the rival
   3 The Three Basics - Clone shell game (3D), Transformation builder, Substitution timing (3D)
   4 Academy Yard Run - real run through gates, hurdles, tripwire lane, kunai targets, rival ghost
   5 Graduation Spar  - first to 3 clean hits vs the rival in a roped ring, crowd watching
   Nature Awakening after stage 2 (never re-rolls), results card, headband ceremony.
   Checkpoint per stage in profile.exams.v2.cur; reward paid once (exams.log r1).
   ============================================================ */
const W = globalThis;
const SLg = () => W.SL || null;

/* ---------- seeded helpers (pure) ---------- */
export function rng(seed){ let a = seed >>> 0; return function(){ a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function shuffle(a, r){ a = a.slice(); r = r || Math.random; for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const c100 = x => clamp(Math.round(+x || 0), 0, 100);

/* ---------- 1. the question pool: 40 questions, the right answer is written first and shuffled at display ---------- */
export const QUESTIONS = [
  ["Chakra is formed by mixing...", "The body's energy with the spirit's energy", "Water and air", "Blood and steel", "Sunlight and shadow"],
  ["A kunai is...", "A throwing dagger with a ring pommel", "A healing salve", "A kind of cloak", "A storage scroll"],
  ["The three basics every graduate must show are...", "Clone, Transformation and Substitution", "Flight, Invisibility and Teleport", "Sword, Bow and Axe", "Fireball, Mist and Thunder"],
  ["The Substitution Technique swaps you with...", "A nearby object, like a log", "Your sensei", "Your headband", "The nearest enemy"],
  ["Hand signs are used to...", "Shape and focus chakra into a technique", "Count time in a spar", "Clean your weapons", "Order food quietly"],
  ["New Genin usually work in...", "Squads of three led by a sensei", "Solo patrols only", "Groups of twenty", "Pairs with the village leader"],
  ["Your headband shows...", "Your loyalty to your hidden village", "Your favourite colour", "Your shoe size", "Your clan's wealth"],
  ["Mission ranks run from...", "D at the bottom to S at the top", "A to Z", "1 to 100", "Bronze to gold"],
  ["You spot rogues on patrol. As a Genin squad your first move is...", "Signal your squad and keep your distance", "Charge in alone", "Shout to scare them", "Go home and nap"],
  ["Shuriken are...", "Star-shaped throwing blades", "Silent sandals", "Medicine bottles", "Folded maps"],
  ["A Clone Technique clone is mostly...", "An illusion with no real body", "Your twin sibling", "A wooden puppet", "A summoned animal"],
  ["The Transformation Technique lets you...", "Take on another person's or object's look", "Grow taller for good", "Read minds", "Turn invisible forever"],
  ["Chakra control means...", "Using exactly as much chakra as a technique needs", "Holding your breath", "Running as fast as possible", "Never using chakra"],
  ["Walking up a tree with chakra trains...", "Steady chakra flow to the feet", "Arm strength only", "Your singing voice", "Your sense of smell"],
  ["Too much chakra in your feet on a tree will...", "Blast you off the bark", "Make you float", "Freeze the tree", "Do nothing"],
  ["The five basic chakra natures are...", "Fire, Water, Earth, Wind and Lightning", "Red, Blue, Green, Gold and Black", "Sun, Moon, Star, Cloud and Rain", "Iron, Wood, Glass, Silk and Bone"],
  ["A shinobi's most important tool is...", "Their judgement", "The most expensive sword", "A loud voice", "A big backpack"],
  ["Before a mission you should first...", "Read the briefing and check your gear", "Celebrate", "Tell everyone the plan", "Skip the briefing"],
  ["A taijutsu technique uses...", "Hand-to-hand combat skill", "Only hand signs", "Only illusions", "Only scrolls"],
  ["A genjutsu technique works on...", "The target's senses and mind", "Stone walls", "Rivers", "Weapons only"],
  ["A ninjutsu technique uses...", "Chakra shaped into an effect", "No chakra at all", "Only a sword", "Only your fists"],
  ["When a squadmate is hurt mid-mission you...", "Protect them and tell the leader", "Leave them behind", "Finish the mission alone first", "Panic"],
  ["Smoke bombs are best used to...", "Cover a retreat or a reposition", "Cook food", "Light a room", "Mark a map"],
  ["Explosive tags are...", "Paper seals that detonate", "Bandages", "Name tags", "Money"],
  ["A sensei's main job is...", "Guiding and protecting their squad", "Doing the squad's homework", "Carrying the bags", "Collecting ryo"],
  ["Stamina in a fight is spent on...", "Dashing, dodging and heavy moves", "Talking", "Standing still", "Reading scrolls"],
  ["The best time to dodge is...", "Just before the hit lands", "Long after the hit", "Before the enemy even moves", "Never"],
  ["A ring-out in an academy spar counts as...", "A point for the other student", "A draw", "Nothing", "A win for you"],
  ["Ryo is...", "The money used in the villages", "A type of jutsu", "A rank", "A sword style"],
  ["After graduation the next rank up is...", "Chunin", "Kage", "ANBU", "Academy Student"],
  ["A scroll seal is used to...", "Store items or lock away power", "Wrap lunch", "Write love letters", "Light fires"],
  ["Training dummies are for...", "Practising strikes safely", "Guarding the gate", "Scaring crows", "Selling at the shop"],
  ["If you get lost outside the village you should...", "Head for a landmark and signal", "Wander until dark", "Fight the first animal you see", "Sleep in a river"],
  ["Medical techniques are used to...", "Heal wounds with chakra", "Make weapons sharper", "Run faster", "Read the future"],
  ["A shinobi keeps a mission secret because...", "Leaks put the squad and village at risk", "It's more fun", "Secrets cost ryo", "The rule is just tradition"],
  ["A feint is...", "A fake attack to open a real one", "A fainting spell", "A healing pose", "A kind of scroll"],
  ["Rain makes which nature's techniques easier to fuel?", "Water", "Fire", "Earth", "None of them"],
  ["Who leads the hidden village?", "The village leader, the Kage", "The richest merchant", "The oldest student", "Nobody"],
  ["During a written exam, looking at a classmate's paper is...", "Not allowed here, and Hayate is watching", "Encouraged", "Required", "Extra credit"],
  { trick: 1, q: "Trick question: which of these is NOT taught at the academy?", o: ["Flying on a giant kite to the moon", "The Clone Technique", "Throwing kunai", "Chakra control"],
    line: "Hayate: \"Ha. Someone always picks chakra control. Not you, apparently.\"" }
].map(x => Array.isArray(x) ? { q: x[0], o: x.slice(1), trick: 0 } : x);

/* 8 questions: 7 normal + the trick question, each with shuffled options; correct index tracked */
export function pickQuestions(r){
  r = r || Math.random;
  const normal = shuffle(QUESTIONS.filter(q => !q.trick), r).slice(0, 7), trick = QUESTIONS.find(q => q.trick);
  const pos = 2 + Math.floor(r() * 5), list = normal.slice(); list.splice(pos, 0, trick);
  return list.map(q => { const idx = shuffle([0, 1, 2, 3], r); return { q: q.q, o: idx.map(i => q.o[i]), a: idx.indexOf(0), trick: q.trick, line: q.line || null }; });
}
/* right answers out of 8, plus a small speed bonus (seconds left), erasers spent */
export function scoreClassroom(right, total, timeLeftSum, perQ){ total = total || 8; const base = right / total * 96; const fast = total && perQ ? (timeLeftSum / (total * perQ)) * 4 : 0; return c100(base + fast); }
export function scoreTree(o){ if(!o.done) return c100(o.height / o.goal * 55); return c100(100 - Math.max(0, o.time - 13) * 2.4 - o.blasts * 6 - o.slips * 2 + (o.beatRival ? 4 : 0)); }
export function scoreShell(rounds){ return c100(rounds.filter(Boolean).length / 3 * 100); }
export function scoreTransform(match){ return c100(match / 3 * 100); }
export function scoreSub(res){ return c100(res.reduce((s, x) => s + (x === "perfect" ? 20 : x === "good" ? 15 : 0), 0)); }
export function scoreBasics(a, b, c){ return c100((a + b + c) / 3); }
export function scoreYard(o){ if(!o.done) return c100(o.gates / o.total * 50); return c100(100 - Math.max(0, o.time - o.par) * 1.6 - o.pen * 1.5 + o.targets * 1.5 - 9); }
export function scoreSpar(o){ if(o.won) return c100(70 + 10 * (3 - o.them) + Math.max(0, 10 - Math.max(0, o.time - 25) / 6)); return c100(28 + 10 * o.me); }

/* ---------- nature awakening: weighted by how the first two trials went; never re-rolls ---------- */
export const NATURES = ["fire", "water", "earth", "wind", "lightning"];
export function natureWeights(d){
  d = d || {}; const w = { fire: 1, water: 1, earth: 1, wind: 1, lightning: 1 };
  w.lightning += clamp((d.quick || 0) / 8, 0, 1) * 1.2;          // fast answers
  w.earth += clamp((d.right || 0) / 8, 0, 1) * .9;                 // patient, correct answers
  w.wind += clamp(d.band || 0, 0, 1) * 1.3;                        // time inside the band
  w.fire += clamp((d.blasts || 0) / 3, 0, 1) * 1.2;                // overpowering the bark
  w.water += clamp(1 - (d.slips || 0) / 6, 0, 1) * .9;            // smooth climb, no slips
  return w;
}
export function rollNature(d, r){
  r = r || Math.random; const w = natureWeights(d); const tot = NATURES.reduce((s, k) => s + w[k], 0);
  let x = r() * tot, primary = "fire"; for(const k of NATURES){ if((x -= w[k]) <= 0){ primary = k; break; } }
  let secondary = null; if((d && d.treeScore || 0) >= 85 && r() < .4){ const rest = NATURES.filter(k => k !== primary); secondary = rest[Math.floor(r() * rest.length) % rest.length]; }
  return { primary, secondary };
}
/* write the nature into the academy save, only if none exists yet. Returns true when it was new. */
export function awaken(acd, d, r){
  if(!acd) return false; acd.natures = acd.natures || { primary: null, secondary: null, discoveredAt: 0, source: "" };
  if(acd.natures.primary) return false;
  const n = rollNature(d, r); acd.natures.primary = n.primary; acd.natures.secondary = n.secondary || null; acd.natures.discoveredAt = Date.now(); acd.natures.source = "exam";
  return true;
}

/* ---------- the run ---------- */
let api, ar, ctx;
const NAME = { hayate: "Instructor Hayate", mirei: "Assistant Mirei" };
const LOOK = {
  hayate: { body: "male", hairstyle: "short", hair: "#3a2a1c", eyes: "#2b2b33", outfit: "#2b3a55", headband: "forehead", vest: 1 },
  mirei: { body: "female", hairstyle: "ponytail", hair: "#7a1e2a", eyes: "#2b2b33", outfit: "#3a5544", headband: "forehead" }
};
function inputOff(){ api.lockInput ? api.lockInput(ctx) : null; }
function inputOn(){ api.unlockInput ? api.unlockInput(ctx) : null; }
const player = () => { const s = SLg(); return s && s.game && s.game.player; };
const wait = ms => new Promise(r => { const t0 = performance.now(); let acc = 0; const off = ar.addTick(dt => { acc += dt * 1000; if(acc >= ms || performance.now() - t0 > ms * 6){ off(); r(); } }); });
const say = (who, text) => api.toast((who ? who + ": " : "") + text, "good");
function hidePlayer(h){ const pl = player(); if(pl && pl.model && pl.model.root) pl.model.root.visible = !h; if(api.LOCK) api.LOCK.hid = !!h; }
function hold(pl){ if(!pl) return; pl.vel && pl.vel.set && pl.vel.set(0, 0, 0); pl.vy = 0; if(pl.knock && pl.knock.set) pl.knock.set(0, 0, 0); }

export function run(apiIn, arIn, opts){
  api = apiIn; ar = arIn; opts = opts || {};
  const p = api.profile(); const v = api.ensureV2(p); const acd = api.acdOf(p);
  const replay = !!opts.replay;
  let cur = replay ? null : (v.cur && v.cur.id === "academy" ? v.cur : null);
  if(!cur){ cur = { id: "academy", stage: 0, scores: {}, grades: {}, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, startedAt: Date.now(), drills: {} }; if(!replay){ v.cur = cur; api.save(); } }
  cur.scores = cur.scores || {}; cur.grades = cur.grades || {}; cur.drills = cur.drills || {};
  const rv = v.rivals[0];
  ctx = { p, v, acd, cur, rv, replay, R: rng(cur.seed + (cur.stage * 101)), inputPrev: undefined, ended: false, cleanups: [], probe: {} };
  const site = ar.academySite(); const pl = player();
  let cx, cz, ux = 0, uz = 1;
  if(site){ ux = site.L.ux; uz = site.L.uz; const f = ar.findClear(site.door.x, site.door.z, ux, uz, 7, 10, 34); cx = f.x; cz = f.z; ux = Math.sin(f.a); uz = Math.cos(f.a); }
  else { cx = pl.pos.x + Math.sin(pl.yaw || 0) * 8; cz = pl.pos.z + Math.cos(pl.yaw || 0) * 8; }
  ctx.cx = cx; ctx.cz = cz; ctx.ux = ux; ctx.uz = uz; ctx.rx = uz; ctx.rz = -ux;     // r = the yard's right-hand side
  ar.travel(api);
  const arena = ctx.arena = new ar.Arena(api, { x: cx, z: cz, r: 8, wall: false });
  arena.abortCb = why => abort(why);
  ctx.hayate = arena.model(LOOK.hayate, cx - ux * 9.2, cz - uz * 9.2, Math.atan2(ux, uz));
  ctx.mirei = arena.model(LOOK.mirei, cx - ux * 9.2 + ctx.rx * 2, cz - uz * 9.2 + ctx.rz * 2, Math.atan2(ux, uz));
  ctx.rival = arena.model(rv.ap, cx - ux * 6 + ctx.rx * 3.5, cz - uz * 6 + ctx.rz * 3.5, Math.atan2(ux, uz));
  for(const [m, n, col] of [[ctx.hayate, NAME.hayate + " · Proctor", "#ffe27a"], [ctx.mirei, NAME.mirei + " · Proctor", "#ffe27a"], [ctx.rival, "⚔ " + rv.name, "#ffd34a"]]){ const t = m && ar.label(n, col, 28); if(t){ t.position.y = 2.3; m.root.add(t); } }
  ctx.crowd = arena.crowd(11.5, 28, { a0: Math.atan2(-ux, -uz) + .6, span: .82 });
  const pp = player(); if(pp){ pp.pos.set(cx - ux * 4, ar.gy(cx - ux * 4, cz - uz * 4) + .1, cz - uz * 4); pp.yaw = Math.atan2(-ux, -uz); hold(pp); arena.heal(); try{ ar.faceCam && ar.faceCam(pp); }catch(e){} }
  flow().catch(e => { console.warn("[exams2] trials", e); abort("error"); });
}

async function flow(){
  const { cur, rv } = ctx;
  if(cur.stage === 0 && !ctx.replay || ctx.replay) await intro();
  else await cineLines([{ who: NAME.hayate, text: "Welcome back. You cleared " + cur.stage + " of 5. We pick up at " + api.TRIALS.stages[cur.stage].name + ".", shot: 0 }], "Continue ▸");
  if(ctx.ended) return;
  const STAGES = [stClassroom, stTree, stBasics, stYard, stSpar];
  while(cur.stage < 5 && !ctx.ended){
    const i = cur.stage, S = api.TRIALS.stages[i];
    await stageCard(i);
    if(ctx.ended) return;
    api.banner(S.icon + " " + S.name, "Stage " + (i + 1) + " of 5", 2200);
    ctx.probe = {};
    const res = await STAGES[i]();
    if(ctx.ended) return;
    const score = c100(res.score), g = api.gradeOf(score);
    if(!api.passes(score)){ await failCard(i, score, res); return; }
    cur.scores[S.key] = score; cur.grades[S.key] = g; cur.stage = i + 1;
    if(!ctx.replay) syncAcademy();
    api.save();
    if(i === 1) await natureAwakening(res);
    if(ctx.ended) return;
    if(cur.stage < 5){ const goOn = await clearedCard(i, score, g, res); if(!goOn){ rest(); return; } }
  }
  if(!ctx.ended) await graduate();
  void rv;
}

/* ---------- cinematics ---------- */
function shots(){
  const { cx, cz, ux, uz, rx, rz } = ctx, y = ar.gy(cx, cz);
  const hx = cx - ux * 9.2, hz = cz - uz * 9.2;
  return [
    { pos: [hx + ux * 4 + rx * 2.4, y + 2.2, hz + uz * 4 + rz * 2.4], look: [hx, y + 1.6, hz], to: [hx + ux * 3 + rx * 1.2, y + 1.9, hz + uz * 3 + rz * 1.2], dur: 5 },
    { orbit: { c: [cx, y + 1, cz], r: 15, h: 6, a0: Math.atan2(ux, uz) - .9, a1: Math.atan2(ux, uz) + .9, dur: 9 } },
    { pos: [cx - ux * 3 + rx * 5.5, y + 2, cz - uz * 3 + rz * 5.5], look: [cx - ux * 6 + rx * 3.5, y + 1.5, cz - uz * 6 + rz * 3.5] },
    { pos: [hx + ux * 3 - rx * 1, y + 1.9, hz + uz * 3 - rz * 1], look: [hx + rx * 2, y + 1.6, hz + rz * 2] }
  ];
}
function cineLines(lines, last){ return ar.cine(api, { shots: shots(), lines, lastLabel: last }); }
async function intro(){
  const { p, rv } = ctx; const yrs = ctx.replay ? "Again? Fine. Show me you still have it." : "Five trials. Fail one and you're out for this sitting, but whatever you clear stays cleared.";
  await cineLines([
    { who: NAME.hayate, text: "Settle down! The bell means the Headband Trials have begun.", shot: 1, card: { kick: "THE HEADBAND TRIALS", name: "Ninja Academy Courtyard", sub: "Five trials. One headband." } },
    { who: NAME.hayate, text: yrs, shot: 0, card: { kick: "PROCTOR", name: NAME.hayate, sub: "Academy instructor · strict, fair, allergic to excuses" } },
    { who: NAME.mirei, text: "I keep the scores. Every stage gets a grade from S down to F. Below C and you go home.", shot: 3, card: { kick: "PROCTOR", name: NAME.mirei, sub: "Assistant instructor · sees everything" } },
    { who: rv.name, text: api.rivalLine(rv, "intro"), shot: 2, card: { kick: "CLASSMATE · RIVAL", name: rv.name, sub: (api.VILLAGE_NAME[rv.village] || "") + " · " + api.STYLES[rv.style].name } },
    { who: NAME.hayate, text: (p.name || "Recruit") + ", " + rv.name.split(" ")[0] + ": eyes front. First up, the Classroom Test.", shot: 0, card: null }
  ], "Begin the Trials ▸");
  if(!ctx.replay && !rv.met){ rv.met = rv.met || 0; }
}
function stageCard(i){
  const S = api.TRIALS.stages[i];
  const RULES = [
    "8 questions, 15 seconds each. Answers are shuffled. You have 3 erasers: each wrong answer or timeout costs one, and the test ends when they run out. Keys 1 to 4 pick an answer. Watch out for the trick question.",
    "Climb the tree with chakra. Hold SPACE (or the FOCUS button) to feed chakra: the yellow needle rises. Keep it inside the blue band, which drifts. Too low and you slide, too high and the bark throws you off. Reach the kunai mark before " + ctx.rv.name.split(" ")[0] + ".",
    "Three practicals. Clone: watch the real you, then find it after the shuffle (3 rounds). Transformation: memorise a classmate, then rebuild the disguise. Substitution: press SPACE just before each shuriken lands to swap with the log (5 volleys).",
    "Run the yard: go through every glowing gate in order. Jump the hurdles and the tripwire lane (clipping one costs time). JUMP at the wall to run along it over the pit, and jump to catch the rope over the stream. Attack or throw near a straw target to hit it. Beat " + ctx.rv.name.split(" ")[0] + "'s ghost.",
    "First to 3 clean hits wins. Leaving the ring gives your rival the point. Hayate stops the fight after every point. Nobody gets badly hurt in his ring."
  ];
  return new Promise(res => api.card("Stage " + (i + 1) + " of 5", S.icon + " " + S.name, [RULES[i]], [{ label: "Begin ▸", id: "stageGo", fn: () => res(true) }], "hud"));
}
function clearedCard(i, score, g, res){
  const S = api.TRIALS.stages[i], N = api.TRIALS.stages[i + 1];
  const LINES = { S: "Hayate: \"...Don't let it go to your head.\"", A: "Hayate: \"Clean work.\"", B: "Hayate: \"Solid. Keep going.\"", C: "Hayate: \"Scraped through. A pass is a pass.\"" };
  return new Promise(r => api.card("Stage cleared", S.name, [api.el("div", { style: { display: "flex", gap: "14px", alignItems: "center" } }, api.gradeChip(g, true), api.el("div", {}, api.el("p", { class: "ex2P" }, "Score " + score + "/100"), api.el("p", { class: "ex2P" }, LINES[g] || ""), res && res.note ? api.el("p", { class: "ex2P mut" }, res.note) : null))],
    [{ label: "Next: " + N.name + " ▸", id: "stageNext", fn: () => r(true) }, { label: "Rest for now", ghost: 1, id: "stageRest", fn: () => r(false) }], "hud"));
}
function failCard(i, score, res){
  const S = api.TRIALS.stages[i]; const { p, cur } = ctx;
  if(!ctx.replay){ api.setCd(p, "academy", api.COOLDOWN_MS.academy); try{ if(ctx.acd && ctx.acd.exam){ ctx.acd.exam.attempts = (ctx.acd.exam.attempts | 0) + 1; api.acdSave(); } }catch(e){} api.save(); }
  return new Promise(r => api.card("Out for this sitting", S.name + " · " + score + "/100", [api.el("div", { style: { display: "flex", gap: "14px", alignItems: "center" } }, api.gradeChip("F", true), api.el("div", {},
      api.el("p", { class: "ex2P" }, "Hayate: \"Not today. You need " + api.PASS + ". Go train, and come back when the bell rings again.\""),
      res && res.note ? api.el("p", { class: "ex2P mut" }, res.note) : null,
      api.el("p", { class: "ex2P mut" }, ctx.replay ? "This was a replay: nothing changes." : (cur.stage > 0 ? "Your " + cur.stage + " cleared stage" + (cur.stage > 1 ? "s are" : " is") + " kept. " : "") + "Retake in " + api.fmtCd(api.COOLDOWN_MS.academy) + ".")))],
    [{ label: "Leave the courtyard", id: "failOk", fn: () => { end(); r(); } }], "hud"));
}
function rest(){ api.toast("🎓 Trials paused. Your progress is saved: talk to Instructor Hayate or open Menu → Exams to resume.", "good"); end(); }
function syncAcademy(){
  const a = ctx.acd; if(!a || !a.exam) return;
  const map = { classroom: "written", tree: "chakra", basics: "clone", yard: "course", spar: "instructor" };
  a.exam.scores = a.exam.scores || {}; for(const [k, o] of Object.entries(map)) if(ctx.cur.scores[k]) a.exam.scores[o] = Math.max(a.exam.scores[o] | 0, ctx.cur.scores[k]);
  if(!a.exam.passed) a.exam.stage = Math.max(a.exam.stage | 0, Math.min(4, ctx.cur.stage));
  api.acdSave();
}

/* ---------- camera helpers ---------- */
function camOn(fn){ const stop = ar.holdCam(fn); ctx.cleanups.push(stop); return () => { stop(); const i = ctx.cleanups.indexOf(stop); if(i >= 0) ctx.cleanups.splice(i, 1); }; }
function yardCam(){ const { cx, cz, ux, uz } = ctx, y = ar.gy(cx, cz); return camOn(() => [[cx - ux * 1 + ctx.rx * 3, y + 3.2, cz - uz * 1 + ctx.rz * 3], [cx - ux * 9, y + 1.5, cz - uz * 9]]); }

/* ---------- STAGE 1: Classroom Test ---------- */
function stClassroom(){
  return new Promise(done => {
    const qs = pickQuestions(ctx.R), PER = 15; let i = 0, right = 0, erasers = 3, left = PER, timeSum = 0, quick = 0, locked = false;
    const stopCam = yardCam(); inputOff(); ar.grabKeys(true);
    const { o, c } = api.overlay("hud"); const head = api.el("div", { class: "ex2Kick" }), qEl = api.el("div", { class: "ex2H" }), opts = api.el("div", { class: "ex2Opts" }), bar = api.el("div", { style: { height: "6px", borderRadius: "4px", background: "#e9c06a", transition: "width .2s linear", width: "100%" } }), note = api.el("p", { class: "ex2P mut" });
    c.append(head, qEl, bar, opts, note);
    ctx.probe.quiz = { qs, get i(){ return i; }, get locked(){ return locked; } };
    const offK = ar.onKey(k => { const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[k]; if(n !== undefined) pick(n); });
    const paint = () => { const q = qs[i]; locked = false; left = PER;
      head.textContent = "Question " + (i + 1) + " of " + qs.length + " · erasers " + "✏".repeat(erasers) + " · " + right + " right";
      qEl.textContent = q.q; opts.textContent = ""; note.textContent = "";
      q.o.forEach((t, k) => opts.append(api.el("button", { class: "ex2Opt", "data-ex2-opt": String(k), onclick: () => pick(k) }, (k + 1) + ". " + t))); };
    const pick = k => {
      if(locked) return; locked = true; const q = qs[i]; const btn = opts.children; api.sfx("ui");
      if(btn[q.a]) btn[q.a].classList.add("good");
      if(k === q.a){ right++; timeSum += left; if(PER - left < 5) quick++; if(q.trick) note.textContent = q.line; }
      else { erasers--; if(k >= 0 && btn[k]) btn[k].classList.add("bad"); note.textContent = k < 0 ? "Time! That costs an eraser." : (q.trick ? "Hayate: \"Read the question twice. It said NOT.\"" : "That costs an eraser."); }
      setTimeout(() => { i++; if(i < qs.length && erasers > 0) paint(); else finish(); }, q.trick ? 1500 : 850);
    };
    const offT = ar.addTick(dt => { if(locked || i >= qs.length) return; left -= dt; bar.style.width = clamp(left / PER * 100, 0, 100) + "%"; if(left <= 0){ left = 0; pick(-1); } });
    const finish = () => { offK(); offT(); o.remove(); ar.grabKeys(false); stopCam(); inputOn();
      ctx.cur.drills.right = right; ctx.cur.drills.quick = quick;
      const score = scoreClassroom(right, qs.length, timeSum, PER);
      done({ score, note: right + " of " + qs.length + " right" + (erasers <= 0 && i < qs.length ? " (out of erasers)" : "") }); };
    ctx.cleanups.push(() => { offK(); offT(); o.remove(); });
    paint();
  });
}

/* ---------- STAGE 2: Tree Walk (3D race) ---------- */
function stTree(){
  return new Promise(done => {
    const T = ar.T(), { cx, cz, ux, uz, rx, rz } = ctx, arena = ctx.arena, rv = ctx.rv, st = api.STYLES[rv.style];
    const GOAL = 11, tA = { x: cx + ux * 2 - rx * 2.2, z: cz + uz * 2 - rz * 2.2 }, tB = { x: cx + ux * 2 + rx * 2.2, z: cz + uz * 2 + rz * 2.2 };
    const bark = ar.mat(0x5a3a22), leaf = ar.mat(0x2f6a34), mark = ar.mat(0xd8d8e0);
    const trees = [tA, tB].map(t => { const g = new T.Group(), y = ar.gy(t.x, t.z); ar.mesh(ar.cyl(.55, .75, GOAL + 3, 10), bark, 0, (GOAL + 3) / 2, 0, g); ar.mesh(ar.sph(2.6, 10), leaf, 0, GOAL + 3.6, 0, g);
      const k = ar.mesh(ar.box(.5, .08, .08), mark, 0, GOAL, -.62, g); k.rotation.z = .4; g.position.set(t.x, y, t.z); g.rotation.y = Math.atan2(-ux, -uz); arena.add(g); return { g, y }; });
    const me = arena.model(ar.playerLook(ctx.p), tA.x - ux * .8, tA.z - uz * .8, Math.atan2(ux, uz));
    const riv = ctx.rival; if(riv){ riv.root.position.set(tB.x - ux * .8, trees[1].y, tB.z - uz * .8); riv.root.rotation.y = Math.atan2(ux, uz); }
    hidePlayer(true); inputOff(); ar.grabKeys(true);
    const pl = player(); if(pl){ pl.pos.set(cx - ux * 3, ar.gy(cx - ux * 3, cz - uz * 3) + .1, cz - uz * 3); hold(pl); }
    let h = 0, rh = 0, t = 0, needle = .3, band = .5, blasts = 0, slips = 0, inBand = 0, over = false, rDone = 0, lastSlip = 0, fallT = 0;
    const rivPace = GOAL / (11 + (1.2 - (st.speed || 1)) * 8 + ctx.R() * 3);
    const meter = api.el("div", { class: "ex2Meter" }), bandEl = api.el("div", { class: "band" }), nd = api.el("div", { class: "ndl" }); meter.append(bandEl, nd); document.body.append(meter);
    const btn = ar.holdButton("FOCUS\n(Space)", "Space"); const hud = ar.hud(api);
    const y0 = trees[0].y;
    const stopCam = camOn(() => { const yy = y0 + Math.max(1.6, h * .9 + 1.2); return [[cx - ux * 7 + rx * 0, yy + 1.6, cz - uz * 7 + rz * 0], [cx + ux * 2, yy, cz + uz * 2]]; });
    const BW = .2;
    ctx.probe.tree = { get needle(){ return needle; }, get band(){ return band; }, get h(){ return h; } };
    const off = ar.addTick(dt => {
      if(over || dt === 0) return; t += dt;
      band = .5 + Math.sin(t * .9) * .22 + Math.sin(t * 2.3 + 1) * .08;
      const feed = ar.isDown("Space"); needle += (feed ? .62 : -.48) * dt; needle = clamp(needle, 0, 1.08);
      const lo = band - BW / 2, hi = band + BW / 2;
      if(fallT > 0){ fallT -= dt; h = Math.max(0, h - dt * 3.5); }
      else if(needle > 1 || needle > hi + .14){ blasts++; fallT = .6; needle = band; ar.shake(.25); ar.sparks(tA.x, y0 + h, tA.z, 0x88ccff, 18); api.sfx("hit"); }
      else if(needle >= lo && needle <= hi){ h += dt * 1.15; inBand += dt; }
      else if(needle < lo){ h = Math.max(0, h - dt * .7); if(t - lastSlip > 1.2 && h > .3){ slips++; lastSlip = t; } }
      else h += dt * .45;
      if(!rDone){ rh += rivPace * dt * (.85 + Math.sin(t * 1.7) * .25); if(rh >= GOAL){ rh = GOAL; rDone = t; api.toast("⚔ " + rv.name + " reached the mark!", "warn"); } }
      // place climbers on the trunk (on the side facing the camera)
      if(me){ me.root.position.set(tA.x - ux * .7, y0 + h, tA.z - uz * .7); me.root.rotation.x = -Math.PI / 2 * Math.min(1, h / .6) * .98; me.ex2State = h > .2 ? "run" : "idle"; me.ex2Speed = 3; }
      if(riv){ riv.root.position.set(tB.x - ux * .7, trees[1].y + rh, tB.z - uz * .7); riv.root.rotation.x = -Math.PI / 2 * Math.min(1, rh / .6) * .98; riv.ex2State = "run"; riv.ex2Speed = 3; }
      bandEl.style.bottom = (lo * 100) + "%"; bandEl.style.height = (BW * 100) + "%"; nd.style.bottom = clamp(needle * 100, 0, 100) + "%";
      hud.set("Tree Walk", "You " + h.toFixed(1) + "/" + GOAL + " m · " + rv.name.split(" ")[0] + " " + rh.toFixed(1) + " m · " + Math.max(0, 45 - t).toFixed(0) + "s");
      if(h >= GOAL || t >= 45) finish(h >= GOAL);
    });
    const cleanup = () => { off(); meter.remove(); btn.remove(); hud.remove(); stopCam(); ar.grabKeys(false); hidePlayer(false); inputOn();
      if(me){ const mi = ctx.arena.models.indexOf(me); if(mi >= 0) ctx.arena.models.splice(mi, 1); ar.disposeTree(me.root); }
      for(const tr of trees) ar.disposeTree(tr.g);
      if(riv){ riv.root.rotation.x = 0; riv.root.position.set(cx - ux * 6 + rx * 3.5, ar.gy(cx - ux * 6 + rx * 3.5, cz - uz * 6 + rz * 3.5), cz - uz * 6 + rz * 3.5); riv.ex2State = "idle"; riv.ex2Speed = 0; } };
    let cleaned = false; const cl = () => { if(!cleaned){ cleaned = true; cleanup(); } }; ctx.cleanups.push(cl);
    function finish(ok){
      over = true; const beat = ok && (!rDone || t <= rDone);
      if(ok){ api.sfx("pickup"); ar.sparks(tA.x, y0 + GOAL, tA.z, 0xffe27a, 30); }
      if(!ctx.replay){ api.recordResult(rv, beat); }
      ctx.cur.drills.band = t > 0 ? inBand / t : 0; ctx.cur.drills.blasts = blasts; ctx.cur.drills.slips = slips;
      const score = scoreTree({ done: ok, time: t, blasts, slips, height: h, goal: GOAL, beatRival: beat });
      ctx.cur.drills.treeScore = score;
      setTimeout(() => { cl(); say(rv.name, api.rivalLine(rv, beat ? "lose" : "win"));
        done({ score, beat, note: (ok ? "Reached the mark in " + t.toFixed(1) + "s" : "Reached " + h.toFixed(1) + " of " + GOAL + " m") + " · " + blasts + " blast" + (blasts === 1 ? "" : "s") + " · " + (beat ? "beat " : "lost to ") + rv.name.split(" ")[0] }); }, 1200);
    }
  });
}

/* ---------- Nature Awakening ---------- */
async function natureAwakening(){
  const a = ctx.acd; if(!a) return;
  const was = !!(a.natures && a.natures.primary);
  const isNew = ctx.replay ? false : awaken(a, ctx.cur.drills, ctx.R);
  if(isNew) api.acdSave();
  const n = (a.natures && a.natures.primary) || (ctx.replay ? rollNature(ctx.cur.drills, ctx.R).primary : null); if(!n) return;
  const NAME_ = { fire: "Fire", water: "Water", earth: "Earth", wind: "Wind", lightning: "Lightning" }, VERB = { fire: "burns to ash", water: "soaks through", earth: "crumbles to dust", wind: "splits clean in two", lightning: "crinkles with sparks" };
  const stopCam = camOn(() => { const s = shots()[3]; return [s.pos, s.look]; });
  inputOff();
  await new Promise(r => {
    const paper = api.el("div", { class: "ex2Paper" });
    api.card("Nature Awakening", "Assistant Mirei hands you a slip of affinity paper", [NAME.mirei + ": \"Hold it and push a little chakra into it. Don't think. Just push.\"", paper,
      api.el("p", { class: "ex2P mut", id: "ex2NatTxt" }, "...")], [{ label: "Continue ▸", id: "natureOk", fn: r }], "hud");
    setTimeout(() => { paper.classList.add(n); api.sfx("levelup"); const tx = document.getElementById("ex2NatTxt"); if(tx) tx.textContent = "The paper " + VERB[n] + ". " + (was ? "Your " + NAME_[n] + " nature, just as recorded." : "Your nature is " + NAME_[n] + "!") + (a.natures && a.natures.secondary && !was && isNew ? " And a second one stirs: " + NAME_[a.natures.secondary] + "." : ""); }, 900);
  });
  stopCam(); inputOn();
}

/* ---------- STAGE 3: The Three Basics ---------- */
async function stBasics(){
  const a = await drillShell(); if(ctx.ended) return { score: 0 };
  const b = await drillTransform(); if(ctx.ended) return { score: 0 };
  const c = await drillSub(); if(ctx.ended) return { score: 0 };
  return { score: scoreBasics(a, b, c), note: "Clone " + a + " · Transformation " + b + " · Substitution " + c };
}
function drillShell(){
  return new Promise(done => {
    const { cx, cz, ux, uz, rx, rz } = ctx, arena = ctx.arena, look = ar.playerLook(ctx.p);
    hidePlayer(true); inputOff(); ar.grabKeys(true);
    const slots = [-2.4, 0, 2.4].map(o => ({ x: cx + rx * o, z: cz + rz * o }));
    const ms = slots.map(s => arena.model(look, s.x, s.z, Math.atan2(-ux, -uz)));
    const y = ar.gy(cx, cz);
    const stopCam = camOn(() => [[cx - ux * 6.5, y + 2.4, cz - uz * 6.5], [cx, y + 1.1, cz]]);
    const hud = ar.hud(api); let round = 0; const results = []; let order = [0, 1, 2], real = 0;
    const pickRow = api.el("div", { class: "ex2Pick" });
    ctx.probe.shell = { picking: false, get ans(){ return order.indexOf(real); } };
    const place = () => ms.forEach((m, i) => { if(m){ const s = slots[order.indexOf(i)]; m.root.position.set(s.x, ar.gy(s.x, s.z), s.z); } });
    const next = async () => {
      if(ctx.ended) return;
      if(round >= 3){ cleanup(); done(scoreShell(results)); return; }
      hud.set("Clone · round " + (round + 1) + "/3", "Watch the real you");
      real = Math.floor(ctx.R() * 3); order = [0, 1, 2]; place();
      ms.forEach((m, i) => { if(m) m.root.visible = i === real; });
      await wait(700); const s0 = slots[order.indexOf(real)]; ar.sparks(s0.x, y + 1.2, s0.z, 0xffe27a, 26); api.sfx("ui"); await wait(900);
      ms.forEach((m, i) => { if(m){ m.root.visible = true; if(i !== real){ const s = slots[order.indexOf(i)]; ar.smoke(s.x, y + 1, s.z, 10); } } });
      await wait(600);
      const swaps = 4 + round * 2, dur = .62 - round * .14;
      for(let k = 0; k < swaps && !ctx.ended; k++){
        const aI = Math.floor(ctx.R() * 3), bI = (aI + 1 + Math.floor(ctx.R() * 2)) % 3;
        await swapAnim(ms, order, aI, bI, dur, slots); [order[aI], order[bI]] = [order[bI], order[aI]];
      }
      // the tell: the real one blinks (nods) a beat late
      await wait(250); const rm = ms[real]; if(rm){ let tt = 0; const off = ar.addTick(dt => { tt += dt; rm.root.position.y = ar.gy(rm.root.position.x, rm.root.position.z) + Math.max(0, Math.sin(tt * 10)) * .06 * (tt < .32 ? 1 : 0); if(tt > .4) off(); }); }
      hud.set("Clone · round " + (round + 1) + "/3", "Which one is real? (1, 2, 3)");
      ctx.probe.shell.picking = true;
      const ans = await new Promise(r => {
        pickRow.textContent = ""; [0, 1, 2].forEach(k => pickRow.append(api.el("button", { class: "ex2Btn", "data-ex2-pick": String(k), onclick: () => r(k) }, String(k + 1))));
        document.body.append(pickRow); const offK = ar.onKey(c => { const n = { Digit1: 0, Digit2: 1, Digit3: 2 }[c]; if(n !== undefined){ offK(); r(n); } }); ctx._offK = offK;
      });
      try{ ctx._offK && ctx._offK(); }catch(e){} pickRow.remove(); ctx.probe.shell.picking = false;
      const ok = order[ans] === real; results.push(ok);
      ms.forEach((m, i) => { if(m && i !== real){ const s = slots[order.indexOf(i)]; ar.smoke(s.x, y + 1, s.z, 14); m.root.visible = false; } });
      api.sfx(ok ? "pickup" : "hit"); hud.set("Clone · round " + (round + 1) + "/3", ok ? "Correct!" : "Wrong one. The real you was #" + (order.indexOf(real) + 1));
      await wait(1100); round++; next();
    };
    const cleanup = () => { pickRow.remove(); hud.remove(); stopCam(); ar.grabKeys(false); for(const m of ms) if(m){ const i = arena.models.indexOf(m); if(i >= 0) arena.models.splice(i, 1); ar.disposeTree(m.root); } hidePlayer(false); inputOn(); };
    let cleaned = false; ctx.cleanups.push(() => { if(!cleaned){ cleaned = true; cleanup(); } });
    const doneOnce = done; done = x => { if(!cleaned){ cleaned = true; } doneOnce(x); };
    next();
  });
}
function swapAnim(ms, order, aI, bI, dur, slots){
  return new Promise(r => {
    const A = ms.find((m, i) => order.indexOf(i) === aI), B = ms.find((m, i) => order.indexOf(i) === bI);
    const sa = slots[aI], sb = slots[bI]; let t = 0; const { ux, uz } = ctx;
    const off = ar.addTick(dt => { t += dt; const k = Math.min(1, t / dur), e = k * k * (3 - 2 * k), arc = Math.sin(k * Math.PI) * 1.3;
      if(A){ const x = sa.x + (sb.x - sa.x) * e + ux * arc, z = sa.z + (sb.z - sa.z) * e + uz * arc; A.root.position.set(x, ar.gy(x, z), z); }
      if(B){ const x = sb.x + (sa.x - sb.x) * e - ux * arc, z = sb.z + (sa.z - sb.z) * e - uz * arc; B.root.position.set(x, ar.gy(x, z), z); }
      if(k >= 1){ off(); r(); } });
  });
}
export const DISGUISE = { hair: ["#1c1c24", "#7a1e2a", "#e9d7a0", "#2a3f6a"], outfit: ["#2e5540", "#6a2a2a", "#4a2e55", "#55502e"], hairstyle: ["spiky", "ponytail", "bun"] };
export function makeTarget(r){ return { hair: Math.floor(r() * 4), outfit: Math.floor(r() * 4), hairstyle: Math.floor(r() * 3) }; }
export function matchDisguise(t, g){ return ["hair", "outfit", "hairstyle"].reduce((s, k) => s + (t[k] === g[k] ? 1 : 0), 0); }
function drillTransform(){
  return new Promise(done => {
    const { cx, cz, ux, uz } = ctx, arena = ctx.arena, y = ar.gy(cx, cz);
    const tg = makeTarget(ctx.R); ctx.probe.tg = tg; const ap = { body: tg.hairstyle === 0 ? "male" : "female", hairstyle: DISGUISE.hairstyle[tg.hairstyle], hair: DISGUISE.hair[tg.hair], outfit: DISGUISE.outfit[tg.outfit], eyes: "#2b2b33", headband: "none" };
    const m = arena.model(ap, cx, cz, Math.atan2(-ux, -uz)); const tag = ar.label("Classmate Kenta", "#ffffff", 28); if(m && tag){ tag.position.y = 2.2; m.root.add(tag); }
    inputOff(); const stopCam = camOn(() => [[cx - ux * 3.2, y + 1.7, cz - uz * 3.2], [cx, y + 1.2, cz]]);
    const hud = ar.hud(api); let left = 3; hud.set("Transformation", "Memorise him: 3");
    const off = ar.addTick(dt => { left -= dt; hud.set("Transformation", "Memorise him: " + Math.max(0, Math.ceil(left))); if(left <= 0){ off(); build(); } });
    function build(){
      if(m){ ar.smoke(cx, y + 1, cz, 16); m.root.visible = false; } hud.remove();
      const g = { hair: -1, outfit: -1, hairstyle: -1 };
      const row = (k, labels) => { const r = api.el("div", { class: "ex2Row", style: { justifyContent: "flex-start" } }); labels.forEach((L, i) => r.append(api.el("button", { class: "ex2Btn ghost", "data-ex2-dg": k + i, style: L.c ? { background: L.c, minWidth: "38px" } : null, onclick: ev => { g[k] = i; [...r.children].forEach(b => b.style.outline = ""); ev.currentTarget.style.outline = "3px solid #fff"; } }, L.t || ""))); return r; };
      api.card("Transformation", "Build the disguise", [api.el("p", { class: "ex2P" }, "Hair colour"), row("hair", DISGUISE.hair.map(c => ({ c, t: " " }))),
        api.el("p", { class: "ex2P" }, "Outfit colour"), row("outfit", DISGUISE.outfit.map(c => ({ c, t: " " }))),
        api.el("p", { class: "ex2P" }, "Hairstyle"), row("hairstyle", DISGUISE.hairstyle.map(t => ({ t })))],
        [{ label: "Transform! ▸", id: "dgGo", fn: () => { const n = matchDisguise(tg, g); ar.smoke(cx, y + 1, cz, 20); api.sfx(n === 3 ? "pickup" : "ui");
          api.toast(n === 3 ? "🌀 Perfect disguise. Mirei can't tell you apart." : "🌀 Disguise " + n + "/3 right.", n >= 2 ? "good" : "warn"); fin(scoreTransform(n)); } }], "hud");
    }
    let fd = false; const fin = s => { if(fd) return; fd = true; off(); hud.remove(); stopCam(); inputOn(); if(m){ const i = arena.models.indexOf(m); if(i >= 0) arena.models.splice(i, 1); ar.disposeTree(m.root); } done(s); };
    ctx.cleanups.push(() => { if(!fd){ fd = true; off(); hud.remove(); stopCam(); if(m) ar.disposeTree(m.root); } });
  });
}
function drillSub(){
  return new Promise(done => {
    const T = ar.T(), { cx, cz, ux, uz, rx, rz } = ctx, arena = ctx.arena, y = ar.gy(cx, cz);
    const me = arena.model(ar.playerLook(ctx.p), cx, cz, Math.atan2(rx, rz)); hidePlayer(true); inputOff(); ar.grabKeys(true);
    const log = new T.Group(); ar.mesh(ar.cyl(.28, .3, 1.5, 8), ar.mat(0x7a5232), 0, .75, 0, log); arena.add(log);
    const thrower = { x: cx + rx * 9, z: cz + rz * 9 };
    const stopCam = camOn(() => [[cx - ux * 6 - rx * 2, y + 2.6, cz - uz * 6 - rz * 2], [cx + rx * 2, y + 1, cz + rz * 2]]);
    const btn = ar.holdButton("SWAP\n(Space)", "Space"); const hud = ar.hud(api);
    const res = []; let vol = 0, t = 0, flight = 1.25, star = null, pressed = false, phase = "wait", wt = .9, swapped = false;
    const offK = ar.onKey(c => { if(c !== "Space" || pressed || phase !== "fly") return; pressed = true; const dtI = flight - t;
      if(dtI <= .38 && dtI >= 0){ const q = dtI <= .14 ? "perfect" : "good"; res.push(q); swap(); hud.set("Substitution " + (vol + 1) + "/5", q === "perfect" ? "PERFECT swap!" : "Swapped!"); api.sfx("pickup"); }
      else { hud.set("Substitution " + (vol + 1) + "/5", "Too early!"); } });
    const setPos = () => { const side = swapped ? -1 : 1; if(me) me.root.position.set(cx, y, cz); log.position.set(cx - ux * 1.8 * side * 0 + ux * -1.8, y, cz - uz * 1.8); if(swapped && me){ me.root.position.set(cx - ux * 1.8, y, cz - uz * 1.8); log.position.set(cx, y, cz); } };
    ctx.probe.sub = { get phase(){ return phase; }, get left(){ return flight - t; }, get pressed(){ return pressed; } };
    const swap = () => { ar.smoke(cx, y + 1, cz, 14); swapped = true; setPos(); };
    setPos();
    const off = ar.addTick(dt => {
      if(dt === 0) return;
      if(phase === "wait"){ wt -= dt; hud.set("Substitution " + (vol + 1) + "/5", "Get ready..."); if(wt <= 0){ phase = "fly"; t = 0; pressed = false; swapped = false; setPos(); flight = 1.25 - vol * .12 - ctx.R() * .1;
          star = new T.Group(); const sm = ar.mat(0xc8c8d4); ar.mesh(ar.box(.5, .03, .1), sm, 0, 0, 0, star); ar.mesh(ar.box(.1, .03, .5), sm, 0, 0, 0, star); arena.add(star); api.sfx("swing"); } }
      else if(phase === "fly"){ t += dt; const k = Math.min(1, t / flight); star.position.set(thrower.x + (cx - thrower.x) * k, y + 1.2 + Math.sin(k * Math.PI) * .6, thrower.z + (cz - thrower.z) * k); star.rotation.y += dt * 25;
        if(k >= 1){ if(!swapped){ res.push("miss"); ar.shake(.2); api.sfx("hit"); hud.set("Substitution " + (vol + 1) + "/5", "Hit! (no damage, but no points)"); } else ar.sparks(cx, y + 1, cz, 0xffe27a, 12);
          ar.disposeTree(star); star = null; vol++; phase = vol >= 5 ? "done" : "wait"; wt = .9; if(phase === "done") setTimeout(() => fin(scoreSub(res)), 800); } }
    });
    let fd = false; const clean = () => { off(); offK(); btn.remove(); hud.remove(); stopCam(); ar.grabKeys(false); if(star) ar.disposeTree(star); if(me){ const i = arena.models.indexOf(me); if(i >= 0) arena.models.splice(i, 1); ar.disposeTree(me.root); } ar.disposeTree(log); hidePlayer(false); inputOn(); };
    const fin = s => { if(fd) return; fd = true; clean(); done(s); };
    ctx.cleanups.push(() => { if(!fd){ fd = true; clean(); } });
  });
}

/* ---------- STAGE 4: Academy Yard Run (real movement) ---------- */
export function courseGates(cx, cz, ux, uz, n){
  n = n || 10; const out = [];
  for(let i = 0; i < n; i++){ const a = Math.atan2(ux, uz) + Math.PI + (i + 1) / (n + 1) * Math.PI * 2 * .96, r = 9 + (i % 3) * 2.6; out.push({ x: cx + Math.sin(a) * r, z: cz + Math.cos(a) * r, kind: i === 2 || i === 9 ? "hurdle" : i === 4 ? "trip" : i === 6 ? "wall" : i === 8 ? "rope" : "gate" }); }
  return out;
}
function stYard(){
  return new Promise(done => {
    const T = ar.T(), { cx, cz, ux, uz } = ctx, arena = ctx.arena, rv = ctx.rv, st = api.STYLES[rv.style];
    const gates = courseGates(cx, cz, ux, uz, 10).map(g => { if(!ar.clearSpot(g.x, g.z, 1.4)){ g.x = cx + (g.x - cx) * .7; g.z = cz + (g.z - cz) * .7; } return g; });
    const glow = ar.mat(0xffd34a, { basic: 1, transparent: true, opacity: .8 }), dim = ar.mat(0x6a5a3a, { basic: 1, transparent: true, opacity: .35 }), wood = ar.mat(0x7a5232), straw = ar.mat(0xd9c27a), red = ar.mat(0xc8323c), dark = ar.mat(0x1a1410), river = ar.mat(0x3a7ac8, { basic: 1, transparent: true, opacity: .6 });
    const objs = gates.map((g, i) => { const grp = new T.Group(), y = ar.gy(g.x, g.z); const nx = gates[(i + 1) % gates.length]; const yaw = Math.atan2(nx.x - g.x, nx.z - g.z);
      if(T.TorusGeometry){ const ring = ar.mesh(new T.TorusGeometry(1.5, .09, 6, 24), i === 0 ? glow : dim, 0, 1.6, 0, grp); grp.userData.ring = ring; }
      if(g.kind === "hurdle"){ ar.mesh(ar.box(2.4, .12, .12), wood, 0, .55, 0, grp); ar.mesh(ar.cyl(.06, .06, .6, 5), wood, -1.1, .3, 0, grp); ar.mesh(ar.cyl(.06, .06, .6, 5), wood, 1.1, .3, 0, grp); }
      if(g.kind === "wall"){ ar.mesh(ar.box(.3, 2.8, 4.2), wood, -1.5, 1.4, 0, grp); ar.mesh(ar.box(2.4, .04, 3.2), dark, 0, .03, 0, grp); grp.userData.mark = ar.mesh(ar.box(.06, .06, 3.6), glow, -1.32, 1.6, 0, grp); }
      if(g.kind === "rope"){ ar.mesh(ar.cyl(.08, .1, 4.6, 6), wood, -1.6, 2.3, -1.4, grp); ar.mesh(ar.cyl(.08, .1, 4.6, 6), wood, 1.6, 2.3, -1.4, grp); const bar = ar.mesh(ar.cyl(.06, .06, 3.4, 6), wood, 0, 4.5, -1.4, grp); bar.rotation.z = Math.PI / 2; const rp = new T.Group(); rp.position.set(0, 4.5, -1.4); ar.mesh(ar.cyl(.03, .03, 3.3, 5), straw, 0, -1.65, 0, rp); grp.add(rp); grp.userData.rope = rp; ar.mesh(ar.box(3.2, .03, 3), river, 0, .03, 0, grp); }
      if(g.kind === "trip"){ ar.mesh(ar.box(2.8, .03, .03), red, 0, .22, -.3, grp); ar.mesh(ar.box(2.8, .03, .03), red, 0, .22, .3, grp); }
      grp.position.set(g.x, y, g.z); grp.rotation.y = yaw; arena.add(grp); return grp; });
    const targets = []; for(let i = 0; i < 6; i++){ const g = gates[(i * 5 + 1) % gates.length], h = gates[(i * 5 + 2) % gates.length]; const x = (g.x + h.x) / 2 + (cx - (g.x + h.x) / 2) * .35, z = (g.z + h.z) / 2 + (cz - (g.z + h.z) / 2) * .35;
      const grp = new T.Group(); ar.mesh(ar.cyl(.05, .05, 1.4, 5), wood, 0, .7, 0, grp); const disc = ar.mesh(ar.cyl(.45, .45, .1, 12), straw, 0, 1.5, 0, grp); disc.rotation.x = Math.PI / 2; ar.mesh(ar.cyl(.15, .15, .12, 10), red, 0, 1.5, 0, grp).rotation.x = Math.PI / 2;
      grp.position.set(x, ar.gy(x, z), z); arena.add(grp); targets.push({ x, z, grp, hit: false }); }
    const ghost = ctx.rival; const par = 32 + (st.speed < 1 ? 3 : 0);
    const path = gates.slice(); const legs = path.map((g, i) => { const pr = i ? path[i - 1] : { x: cx - ux * 4, z: cz - uz * 4 }; return Math.hypot(g.x - pr.x, g.z - pr.z); }); const total = legs.reduce((a, b) => a + b, 0);
    const ghostT = par * (.92 + ctx.R() * .14);
    const pl = player(); arena.free = true; arena.heal();
    if(pl){ pl.pos.set(cx - ux * 4, ar.gy(cx - ux * 4, cz - uz * 4) + .1, cz - uz * 4); pl.yaw = Math.atan2(gates[0].x - pl.pos.x, gates[0].z - pl.pos.z); hold(pl); try{ if(!(ar.faceCam && ar.faceCam(pl))){ const g = SLg().game; g.cam.yaw = pl.yaw + Math.PI; } }catch(e){} }
    if(ghost){ ghost.root.traverse && ghost.root.traverse(o => { if(o.material && !Array.isArray(o.material)){ o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .45; } }); }
    const hud = ar.hud(api); let t = -3, next = 0, pen = 0, hits = 0, over = false, carry = null, lastAtk = "", lastSafe = { x: pl.pos.x, z: pl.pos.z }, crossed = {};
    inputOn();
    ctx.probe.yard = { gates, get next(){ return next; }, get t(){ return t; } };
    const off = ar.addTick(dt => {
      if(over) return; const p2 = player(); if(!p2) return;
      if(t < 0){ t += dt; hud.set("Yard Run", t < -2 ? "3" : t < -1 ? "2" : t < 0 ? "1" : "GO!"); if(t >= 0){ api.sfx("ui"); } hold(p2); p2.pos.set(cx - ux * 4, p2.pos.y, cz - uz * 4); return; }
      t += dt;
      // ghost rival
      if(ghost){ let d = Math.min(1, t / ghostT) * total, i = 0; while(i < legs.length - 1 && d > legs[i]){ d -= legs[i]; i++; } const a = i ? path[i - 1] : { x: cx - ux * 4, z: cz - uz * 4 }, b = path[i], k = clamp(d / (legs[i] || 1), 0, 1);
        const x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k; ghost.root.position.set(x, ar.gy(x, z), z); ghost.root.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); ghost.ex2State = t < ghostT ? "run" : "idle"; ghost.ex2Speed = t < ghostT ? 7 : 0; }
      // wall-run / rope-swing carry in progress
      if(carry){ carry.t += dt; const k = Math.min(1, carry.t / carry.dur), e = k * k * (3 - 2 * k); const x = carry.ax + (carry.bx - carry.ax) * e, z = carry.az + (carry.bz - carry.az) * e;
        p2.pos.set(x, ar.gy(x, z) + Math.sin(k * Math.PI) * carry.h, z); p2.yaw = carry.yaw; hold(p2); if(carry.rope) carry.rope.rotation.x = -Math.sin(k * Math.PI) * 1.1;
        if(k >= 1){ const gi = carry.gi; carry = null; objs[gi].userData.ring && (objs[gi].userData.ring.material = dim); next = gi + 1; api.sfx("pickup"); lastSafe = { x, z }; if(next < gates.length && objs[next].userData.ring) objs[next].userData.ring.material = glow; if(next >= gates.length){ finish(true); return; } }
        hud.set("Yard Run", "\u23f1 " + t.toFixed(1) + "s (+" + pen + ") \u00b7 gate " + Math.min(next + 1, gates.length) + "/" + gates.length + " \u00b7 \ud83c\udfaf " + hits + "/6"); return; }
      // gates in order
      const g = gates[next]; const d = Math.hypot(p2.pos.x - g.x, p2.pos.z - g.z);
      if((g.kind === "wall" || g.kind === "rope") && d < 2.2){ const nx = gates[(next + 1) % gates.length], pv = next ? gates[next - 1] : { x: cx - ux * 4, z: cz - uz * 4 };
        const fx = g.x - pv.x, fz = g.z - pv.z, fl = Math.hypot(fx, fz) || 1; void nx;
        const air = p2.grounded === false || (p2.pos.y - ar.gy(p2.pos.x, p2.pos.z)) > .35;
        if(air){ const L = g.kind === "wall" ? 3 : 3.4; carry = { gi: next, t: 0, dur: g.kind === "wall" ? .55 : .85, h: g.kind === "wall" ? .9 : 1.6, ax: p2.pos.x, az: p2.pos.z, bx: g.x + fx / fl * L, bz: g.z + fz / fl * L, yaw: Math.atan2(fx, fz), rope: objs[next].userData.rope || null };
          api.toast(g.kind === "wall" ? "\ud83e\uddf1 Wall run!" : "\ud83e\udea2 Rope swing!", "good"); api.sfx("ui"); return; }
        pen += 3; ar.smoke(g.x, ar.gy(g.x, g.z) + .4, g.z, 10); api.sfx("hit"); api.toast(g.kind === "wall" ? "\ud83d\udd73 Into the pit! Jump at the wall to run along it. +3s" : "\ud83d\udca6 Splash! Jump to catch the rope. +3s", "warn");
        const bx = g.x - fx / fl * 4, bz = g.z - fz / fl * 4; p2.pos.set(bx, ar.gy(bx, bz) + .1, bz); hold(p2); return; }
      if((g.kind === "hurdle" || g.kind === "trip") && d < 1.6 && !crossed[next]){ crossed[next] = 1; if(p2.grounded !== false && (p2.pos.y - ar.gy(p2.pos.x, p2.pos.z)) < .35){ pen += g.kind === "trip" ? 3 : 2; ar.smoke(g.x, ar.gy(g.x, g.z) + .4, g.z, 8); api.sfx("hit"); api.toast(g.kind === "trip" ? "🪤 Tripwire! +3s" : "🚧 Clipped the hurdle! +2s", "warn"); } }
      if(d < 1.7){ objs[next].userData.ring && (objs[next].userData.ring.material = dim); next++; api.sfx("pickup"); lastSafe = { x: g.x, z: g.z }; if(next < gates.length && objs[next].userData.ring) objs[next].userData.ring.material = glow; if(next >= gates.length){ finish(true); return; } }
      // kunai targets: attack / throw while close and facing one
      const stt = String(p2.state || ""); const atk = /^(throw|light|light1|heavy|attack|cast)/.test(stt);
      if(atk && stt !== lastAtk){ for(const tg of targets){ if(tg.hit) continue; const dx = tg.x - p2.pos.x, dz = tg.z - p2.pos.z, dd = Math.hypot(dx, dz); if(dd < 9){ const fx = Math.sin(p2.yaw || 0), fz = Math.cos(p2.yaw || 0); if((dx * fx + dz * fz) / (dd || 1) > .35 || dd < 2.2){ tg.hit = true; hits++; tg.grp.rotation.x = -1.2; ar.sparks(tg.x, ar.gy(tg.x, tg.z) + 1.5, tg.z, 0xffe27a, 14); api.sfx("hit"); break; } } } }
      lastAtk = atk ? stt : "";
      // off course
      if(Math.hypot(p2.pos.x - cx, p2.pos.z - cz) > 24){ pen += 3; p2.pos.set(lastSafe.x, ar.gy(lastSafe.x, lastSafe.z) + .2, lastSafe.z); hold(p2); api.toast("Off the course! +3s", "warn"); }
      hud.set("Yard Run", "⏱ " + t.toFixed(1) + "s (+" + pen + ") · gate " + Math.min(next + 1, gates.length) + "/" + gates.length + " · 🎯 " + hits + "/6");
      if(t > 75) finish(false);
    });
    let fd = false; const clean = () => { off(); hud.remove(); arena.free = false; for(const o of objs) ar.disposeTree(o); for(const tg of targets) ar.disposeTree(tg.grp);
      if(ghost){ ghost.root.traverse && ghost.root.traverse(o => { if(o.material && o.material.transparent && o.material.opacity === .45){ o.material.opacity = 1; o.material.transparent = false; } }); const x = cx - ux * 6 + ctx.rx * 3.5, z = cz - uz * 6 + ctx.rz * 3.5; ghost.root.position.set(x, ar.gy(x, z), z); ghost.ex2State = "idle"; ghost.ex2Speed = 0; } };
    ctx.cleanups.push(() => { if(!fd){ fd = true; clean(); } });
    function finish(ok){
      over = true; const time = t + pen, beat = ok && time <= ghostT;
      if(!ctx.replay) api.recordResult(rv, beat);
      const score = scoreYard({ done: ok, time, par, pen, targets: hits, gates: next, total: gates.length });
      setTimeout(() => { if(!fd){ fd = true; clean(); } say(rv.name, api.rivalLine(rv, beat ? "lose" : "win"));
        done({ score, note: (ok ? "Finished in " + time.toFixed(1) + "s (par " + par + "s)" : "Gate " + next + " of " + gates.length) + " · " + hits + "/6 targets · " + (beat ? "beat " : "lost to ") + rv.name.split(" ")[0] + "'s ghost" }); }, 900);
    }
  });
}

/* ---------- STAGE 5: Graduation Spar (real combat) ---------- */
function stSpar(){
  return new Promise(done => {
    const { cx, cz, ux, uz } = ctx, arena = ctx.arena, rv = ctx.rv, st = api.STYLES[rv.style];
    const pl = player(); const lv = Math.max(2, Math.min(4, (ctx.p.level || 1) + 1));
    arena.r = 8; arena.wall = true;
    if(ctx.rival) ctx.rival.root.visible = false;
    const sx = cx - ux * 4, sz = cz - uz * 4, fx = cx + ux * 4, fz = cz + uz * 4;
    const foe = arena.fighter(rv, fx, fz, lv, st);
    if(!foe){ done({ score: 60, note: "The ring wasn't ready, so Hayate passed you on form." }); return; }
    const dmgBase = foe.dmg; foe.dmg = Math.max(1, Math.round((dmgBase || 8) * (st.dmg || 1) * .7));
    let me = 0, them = 0, t = 0, over = false, freeze = 1.6, lastHp = pl ? pl.hp : 0, hitCd = 0, rivCd = 0;
    const hud = ar.hud(api); ctx.probe.spar = { foe, get score(){ return [me, them]; } };
    const reset = () => { const p2 = player(); arena.heal(); if(p2){ p2.pos.set(sx, ar.gy(sx, sz) + .1, sz); p2.yaw = Math.atan2(ux, uz); hold(p2); lastHp = p2.hp; try{ ar.faceCam && ar.faceCam(p2); }catch(e){} }
      foe.pos.set(fx, ar.gy(fx, fz), fz); foe.hp = foe.maxHp; foe.aggro = true; if(foe.knock && foe.knock.set) foe.knock.set(0, 0, 0); if(foe.setState) foe.setState("idle"); freeze = 1.4; inputOff(); };
    const point = (who, why) => {
      if(over) return; if(who === "me") me++; else them++;
      arena.cheer(1.4); if(who !== "me") arena.gasp();
      api.banner(who === "me" ? "Point!" : "Point to " + rv.name.split(" ")[0], me + " : " + them + (why ? " · " + why : ""), 1500); api.sfx(who === "me" ? "pickup" : "hit");
      const L = who === "me" ? ["Hayate: \"Clean! Point.\"", "Hayate: \"That one landed. Point.\"", "Hayate: \"Good read. Point.\""] : ["Hayate: \"Point against. Guard up!\"", "Hayate: \"Sloppy. Point to your rival.\"", "Hayate: \"Reset. You saw that coming.\""];
      api.toast(L[Math.floor(ctx.R() * L.length)], who === "me" ? "good" : "warn");
      if(me >= 3 || them >= 3){ finish(me >= 3); return; }
      reset();
    };
    arena.lethalCb = () => point("them", "knocked down");
    arena.ringOut = p2 => { point("them", "ring-out"); return !over; };
    reset(); arena.heal(); arena.cheer(1);
    const off = ar.addTick(dt => {
      if(over || dt === 0) return; const p2 = player(); if(!p2) return;
      if(freeze > 0){ freeze -= dt; hold(p2); foe.aggro = false; if(freeze <= 0){ inputOn(); foe.aggro = true; api.sfx("ui"); } hud.set("Graduation Spar", me + " : " + them + " · " + (freeze > .2 ? "Ready..." : "FIGHT!")); return; }
      t += dt; hitCd -= dt; rivCd -= dt;
      // player lands a clean hit
      if(foe.hp < foe.maxHp - .5){ foe.hp = foe.maxHp; if(hitCd <= 0){ hitCd = .5; point("me"); return; } }
      // rival lands a clean hit (a real chunk of damage)
      if(p2.hp < lastHp - Math.max(1, Math.min(p2.maxHp * .04, foe.dmg * .5)) && rivCd <= 0){ rivCd = .6; point("them"); return; }
      lastHp = p2.hp;
      // rival ring-out
      if(Math.hypot(foe.pos.x - cx, foe.pos.z - cz) > arena.r + .3){ point("me", "ring-out"); return; }
      if(foe.dead){ foe.dead = false; foe.hp = foe.maxHp; point("me"); return; }
      hud.set("Graduation Spar", "You " + me + " : " + them + " " + rv.name.split(" ")[0] + " · " + Math.max(0, 120 - t).toFixed(0) + "s");
      if(t >= 120){ if(me !== them) finish(me > them); else if(t >= 150) finish(false); }
    });
    let fd = false; const clean = () => { off(); hud.remove(); arena.lethalCb = null; arena.ringOut = null; arena.wall = false; arena.dropFoe(foe); if(ctx.rival) ctx.rival.root.visible = true; inputOn(); arena.heal(); };
    ctx.cleanups.push(() => { if(!fd){ fd = true; clean(); } });
    function finish(won){
      over = true; if(!ctx.replay) api.recordResult(rv, won);
      arena.cheer(2.4); try{ foe.aggro = false; foe.setState && foe.setState("idle"); }catch(e){}
      const score = scoreSpar({ won, me, them, time: t });
      setTimeout(() => { if(!fd){ fd = true; clean(); } say(rv.name, api.rivalLine(rv, won ? "lose" : "win"));
        done({ score, note: (won ? "Won " : "Lost ") + me + " : " + them + " against " + rv.name + " in " + t.toFixed(0) + "s" }); }, 1300);
    }
  });
}

/* ---------- results, rewards, ceremony ---------- */
async function graduate(){
  const { p, v, cur, rv, acd, replay } = ctx;
  const keys = api.TRIAL_KEYS, overall = api.overall(cur.scores, keys), grade = api.gradeOf(overall), mult = api.MULT[grade] || 1;
  const stages = {}; for(const k of keys) stages[k] = { s: cur.scores[k] | 0, g: cur.grades[k] || api.gradeOf(cur.scores[k]) };
  const sTitle = grade === "S" ? ["Top of the Class"] : [];
  const r = api.grant(p, 1, { mult, grade, src: replay ? "exam2:replay" : "exam2:academy", cosmeticTitles: sTitle });
  const prev = v.rec.genin;
  if(!replay || !prev || !prev.grade || "SABCF".indexOf(grade) < "SABCF".indexOf(prev.grade)) v.rec.genin = { grade, score: overall, stages, at: Date.now(), replay: replay ? 1 : 0, honorary: 0 };
  if(!replay){ v.cur = null; if(acd && acd.exam){ acd.exam.passed = true; acd.exam.graduatedAt = acd.exam.graduatedAt || Date.now(); acd.exam.stage = 5; syncAcademy(); delete acd.exam.honorary; api.acdSave(); } }
  const firstHb = !v.cos.includes("genin_headband"); if(firstHb) v.cos.push("genin_headband");
  api.save();
  // results card
  await new Promise(res => {
    const rows = api.el("div", { class: "ex2Tbl" });
    api.TRIALS.stages.forEach(s => rows.append(api.el("div", {}, s.icon + " " + s.name + " · " + stages[s.key].s), api.el("b", {}, api.gradeChip(stages[s.key].g))));
    rows.append(api.el("div", {}, "⚔ vs " + rv.name), api.el("b", {}, rv.record.w + "W " + rv.record.l + "L"));
    const rew = r.paid ? "💰 " + r.ryo + " ryo · ✨ " + r.xp + " XP" + (mult > 1 ? " (grade " + grade + " ×" + mult + ")" : "") : "Replay: rank and rewards stay as they were.";
    api.card(replay ? "Replay results" : "Results", "The Headband Trials", [api.el("div", { style: { display: "flex", gap: "16px", alignItems: "center" } }, api.gradeChip(grade, true), api.el("div", {}, api.el("p", { class: "ex2P" }, "Overall " + overall + "/100"), api.el("p", { class: "ex2P" }, rew),
      r.titles && r.titles.length ? api.el("p", { class: "ex2P" }, "🏷 New title: " + r.titles.join(", ")) : null, firstHb ? api.el("p", { class: "ex2P" }, "🎗 Genin headband (rank cosmetic)") : null)), rows],
      [{ label: "To the ceremony ▸", id: "toCeremony", fn: res }], "");
  });
  // ceremony
  const pl = player(); const { cx, cz, ux, uz } = ctx, y = ar.gy(cx, cz), hx = cx - ux * 9.2, hz = cz - uz * 9.2;
  if(pl){ pl.pos.set(hx + ux * 1.4, ar.gy(hx + ux * 1.4, hz + uz * 1.4) + .05, hz + uz * 1.4); pl.yaw = Math.atan2(-ux, -uz); hold(pl); try{ ar.faceCam && ar.faceCam(pl); }catch(e){} }/* up80: camera behind you after the ceremony, not in front */
  inputOff();
  await ar.cine(api, { shots: [
      { pos: [hx + ux * 3 + ctx.rx * 1.6, y + 1.8, hz + uz * 3 + ctx.rz * 1.6], look: [hx + ux * 1, y + 1.6, hz + uz * 1], to: [hx + ux * 2.2 + ctx.rx * .9, y + 1.75, hz + uz * 2.2 + ctx.rz * .9], dur: 5 },
      { orbit: { c: [hx + ux * 1, y + 1.2, hz + uz * 1], r: 9, h: 3.5, a0: Math.atan2(ux, uz) - .6, a1: Math.atan2(ux, uz) + .6, dur: 7 } }],
    lines: [
      { who: NAME.hayate, text: replay ? "You didn't need to do that again. ...But it was good to watch." : (p.name || "Recruit") + ". Step forward.", shot: 0, card: { kick: "GRADUATION", name: p.name || "Recruit", sub: "Grade " + grade + " · " + overall + "/100" } },
      { who: NAME.hayate, text: "This headband means the village trusts you with its name. Don't make me regret tying it.", shot: 0, fn: () => { if(!replay && firstHb && v.wear.headband !== 0) api.setHeadband(p, true); ar.sparks(hx + ux * 1.4, y + 1.8, hz + uz * 1.4, 0xffe27a, 26); api.sfx("rankup"); } },
      { who: NAME.mirei, text: "Everyone together! Class photo, on three... three!", shot: 1, card: null, fn: () => { ar.flash(api); ctx.arena.cheer(3); } },
      { who: rv.name, text: api.rivalLine(rv, "again"), shot: 1 },
      { who: NAME.hayate, text: replay ? "Dismissed." : "Congratulations, Genin. Your squad is waiting for you.", shot: 0 }
    ], lastLabel: "Finish ▸" });
  api.banner("🎓 Genin", replay ? "Replay complete" : "You passed the Headband Trials", 3000);
  const meet = !replay && acd && !(acd.squad && (acd.squad.met || acd.squad.members));
  end();
  if(meet) api.card("Graduation", "Your squad assignment is ready", ["Hayate already picked your squad. Want to meet them now?"],
    [{ label: "🤝 Meet your squad", id: "meetSquad", fn: () => import("./squad.js?v=q8").then(m => m.meetSquad && m.meetSquad()).catch(() => {}) }, { label: "Later", ghost: 1 }]);
}

/* ---------- exit paths ---------- */
function end(){
  if(ctx.ended) return; ctx.ended = true;
  for(const f of ctx.cleanups.splice(0).reverse()) try{ f(); }catch(e){}
  try{ ar.endCine(); }catch(e){}
  hidePlayer(false); inputOn();
  try{ ctx.arena && ctx.arena.dispose(); }catch(e){}
  try{ document.querySelectorAll(".ex2Meter,.ex2Touch,.ex2Pick,#ex2Hud").forEach(n => n.remove()); }catch(e){}
  try{ const g = SLg() && SLg().game; g && g.cam && (g.cam.first = true); }catch(e){}
  api.ST.busy = false; try{ api.afterExam && api.afterExam(ctx); }catch(e){} api.save();
}
function abort(why){
  if(ctx.ended) return;
  end(); api.closeOverlays();
  api.toast(why === "world" ? "🎓 You left the courtyard, so the Trials stopped. Cleared stages are saved." : "🎓 The Trials were interrupted. Cleared stages are saved.", "warn");
}
export const _test = { ctx: () => ctx, end, abort };
