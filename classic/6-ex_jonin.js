/* ============================================================
   Shinobi Legacy: Remastered - Exams 2, Phase 3 (up44): Jonin "The Field Evaluation".
   Commander Rokuro & Strategist Yae. 4 stages: Command (lead 3 genin escorting a caravan, live orders),
   Infiltration (a hill fort with patrol vision cones, lanterns and alarm bells), the Crisis Board
   (branching decisions defended to Yae), and a tag-team fight against both evaluators.
   Built on ex_kit.js. Lazy-loaded by exams2.js.
   ============================================================ */
import * as K from "./ex_kit.js?v=k1";
const { clamp, c100, shuffle, first, dist } = K;
let api = null, ar = null;
const C = () => K.ctx;

export const NAME = { rokuro: "Commander Rokuro", yae: "Strategist Yae" };
const LOOK = {
  rokuro: { body: "male", hairstyle: "spiky", hair: "#2a2a2a", eyes: "#2b2b33", outfit: "#33452e", headband: "forehead", build: "sturdy", armor: "flak" },
  yae: { body: "female", hairstyle: "bun", hair: "#4a2a5a", eyes: "#2b2b33", outfit: "#2e3348", headband: "forehead", armor: "flak" },
  merchant: { body: "male", hairstyle: "short", hair: "#7a5a3a", eyes: "#2b2b33", outfit: "#8a6a3a" },
  guard: { body: "male", hairstyle: "short", hair: "#1c1c1c", eyes: "#2b2b33", outfit: "#5a2e2e", armor: "samurai" },
  bandit: { body: "male", hairstyle: "messy", hair: "#3a2a1a", eyes: "#2b2b33", outfit: "#4a3a2a", mask: "cloth" }
};
export const GENIN = [
  { name: "Kenta", ap: { body: "male", hairstyle: "spiky", hair: "#d8a23a", eyes: "#2b2b33", outfit: "#e07a2a", headband: "forehead" } },
  { name: "Mio", ap: { body: "female", hairstyle: "ponytail", hair: "#2a3a6a", eyes: "#2b2b33", outfit: "#5a7aa0", headband: "forehead" } },
  { name: "Daichi", ap: { body: "male", hairstyle: "short", hair: "#3a2a1c", eyes: "#2b2b33", outfit: "#3a6a3a", headband: "forehead", build: "sturdy" } }
];

/* ---------- pure scoring ---------- */
export function scoreCommand(o){ // { arrived, cargo 0..1, lost 0..3, time, par, orders(distinct) }
  if(!o.arrived) return c100(Math.min(55, 30 * (o.cargo || 0) + 10 * (3 - (o.lost | 0)) / 3));
  return c100(60 + 40 * (.4 * clamp(o.cargo, 0, 1) + .3 * (1 - (o.lost | 0) / 3) + .15 * clamp(1.4 - (o.time || 0) / (o.par || 120), 0, 1) + .15 * Math.min(3, o.orders | 0) / 3));
}
export function scoreInfil(o){ // { got, out, alarms, near, time }
  if(!o.got || !o.out) return c100(o.got ? 45 : 25);
  if(o.alarms > 0) return c100(70 - 6 * (o.alarms - 1) - Math.min(10, o.near | 0));
  return c100(100 - 3 * Math.min(6, o.near | 0) - clamp(((o.time || 0) - 60) / 6, 0, 10));
}
export function scoreBoard(picks){ // [{v, why}] v: option value, why: 1 if the defence matched
  const s = picks.reduce((a, p) => a + p.v * .8 + (p.why ? 20 : 0), 0) / (picks.length || 1); return c100(s);
}
export function scoreTag(o){ // { won, hpPct, foePct, binds, broke }
  if(!o.won) return c100(Math.min(55, 55 * (1 - o.foePct)));
  return c100(64 + 22 * clamp(o.hpPct, 0, 1) + 8 * Math.min(1, (o.broke | 0) / 2) + 6 * (1 - Math.min(3, o.binds | 0) / 3));
}

/* ---------- the Crisis Board ---------- */
export const BOARD = [
  { id: "mill", text: "A rogue cell is camped at the old mill, two hours out, with three hostages. Your squad: four. The Kage is away for two days.",
    o: [{ t: "Send a sensor ahead to confirm numbers, then strike at night from two sides", v: 100, why: 0 }, { t: "Hit them now with everyone before they move", v: 55, why: 1 }, { t: "Wait two days for the Kage's orders", v: 20, why: 2 }],
    y: "Why that choice?", w: ["Bad intel gets hostages killed. Confirm, then use the dark.", "Speed beats planning when hostages are involved.", "Without orders it isn't my call."] },
  { id: "bait", need: { mill: 0 }, text: "Your sensor reports: the hostages are bait. A second cell is moving on the village while you watch the mill.",
    o: [{ t: "Split: two free the hostages, two shadow the second cell and send a hawk home", v: 100, why: 0 }, { t: "Everyone back to the village", v: 60, why: 1 }, { t: "Ignore it and finish the mill", v: 25, why: 2 }],
    y: "Defend it.", w: ["Both threats are real. A hawk warns the village while we keep eyes on them.", "The village matters more than three people.", "Finish one job properly before starting another."] },
  { id: "lost", need: { mill: 1 }, text: "The rush scattered the cell. Two hostages ran into the forest; one of your genin is hurt.",
    o: [{ t: "Medic stays with the genin, the rest track the hostages before dark", v: 100, why: 0 }, { t: "Everyone carries the genin home", v: 50, why: 1 }, { t: "Leave the genin and all search", v: 30, why: 2 }],
    y: "Defend it.", w: ["No one gets left alone: the wounded get care and the lost get found.", "My squad comes first, always.", "Civilians come first, whatever it costs."] },
  { id: "wait", need: { mill: 2 }, text: "Two days later the mill is empty. One hostage was found in the river. The village is asking why you waited.",
    o: [{ t: "Own the call publicly and hunt the cell down now", v: 90, why: 0 }, { t: "Blame the missing orders", v: 15, why: 1 }, { t: "Say nothing and move on", v: 30, why: 2 }],
    y: "Defend it.", w: ["A leader owns the result and fixes what's still fixable.", "The rules said wait.", "Talking won't change it."] },
  { id: "genin", text: "Back home: a genin under you broke formation and saved a civilian, but the mission target escaped.",
    o: [{ t: "Report it honestly: praise the courage, correct the method", v: 100, why: 0 }, { t: "Take them off your squad", v: 55, why: 1 }, { t: "Leave it out of the report", v: 20, why: 2 }],
    y: "Defend it.", w: ["They did a right thing the wrong way. Both halves need saying.", "Discipline keeps squads alive.", "Protecting my people is my job."] }
];
export function boardRound(i, picks){ if(i === 0) return BOARD[0]; if(i === 1){ const m = picks[0] ? picks[0].k : 0; return BOARD.find(b => b.need && b.need.mill === m); } return BOARD[4]; }

/* ---------- module ---------- */
export function run(apiIn, arIn, opts){
  api = apiIn; ar = arIn;
  return K.runExam(DEF, api, ar, opts);
}
const cine = (s, lines, last) => K.cineAt(s, lines, last);
async function intro(){
  const s = K.site("site", 22);
  const a = K.newArena(s.x, s.z, s.R, { ring: false });
  K.tagged(a.model(LOOK.rokuro, s.x - 1.2, s.z, Math.PI), "🎯 " + NAME.rokuro, "#ffe27a");
  K.tagged(a.model(LOOK.yae, s.x + 1.2, s.z, Math.PI), "♟ " + NAME.yae, "#ffe27a");
  const pl = K.player(); K.place(pl, s.x - s.ux * 5, s.z - s.uz * 5, Math.atan2(s.ux, s.uz));
  await cine(s, [
    { who: NAME.rokuro, text: "A Chunin follows a plan. A Jonin makes one, and owns what happens.", shot: 0, card: { kick: "THE FIELD EVALUATION", name: NAME.rokuro + " & " + NAME.yae, sub: "Jonin promotion" } },
    { who: NAME.yae, text: "Four evaluations. You'll lead, you'll go unseen, you'll decide, and then you'll fight the two of us.", shot: 1 },
    { who: NAME.rokuro, text: "First: three genin and a merchant caravan. Bring them all home.", shot: 1 }], "Begin ▸");
}

/* ---------- Stage 1: Command ---------- */
function cart(a, x, z){
  const T = ar.T(), g = new T.Group(), wood = ar.mat(0x8a5a2a), cloth = ar.mat(0xd8c89a);
  ar.mesh(ar.box(1.6, .6, 2.6), wood, 0, .7, 0, g); ar.mesh(ar.box(1.5, .7, 2.2), cloth, 0, 1.3, 0, g);
  for(const [wx, wz] of [[-.85, -.8], [.85, -.8], [-.85, .8], [.85, .8]]){ const w = ar.mesh(ar.cyl(.4, .4, .15, 10), wood, wx, .4, wz, g); w.rotation.z = Math.PI / 2; }
  g.position.set(x, ar.gy(x, z), z); a.add(g); return g;
}
async function stCommand(){
  const s = K.site("site", 22), a = K.newArena(s.x, s.z, s.R, { ring: false }), R = C().R;
  const len = s.R * 1.6, ax = s.x - s.ux * len / 2, az = s.z - s.uz * len / 2, bx = s.x + s.ux * len / 2, bz = s.z + s.uz * len / 2;
  const cg = cart(a, ax, az); const mer = K.tagged(a.model(LOOK.merchant, ax, az - 1.6, 0), "🛒 Merchant Ganzo", "#9fe0a0");
  const allies = K.mkAllies(GENIN, ax, az - 2);
  K.place(K.player(), ax - s.uz * 2, az + s.ux * 2, Math.atan2(s.ux, s.uz));
  K.tagged(a.model(LOOK.rokuro, bx + s.uz * 3, bz - s.ux * 3, 0), "🎯 " + NAME.rokuro, "#ffe27a");
  await cine({ x: ax, z: az, ux: s.ux, uz: s.uz }, [{ who: NAME.rokuro, text: "Bandits work this road. Orders: HOLD keeps the genin on the cart, FOLLOW keeps them on you, FOCUS sends them at the bandit nearest the cart.", shot: 0 }], "Move out ▸");
  let mode = "follow", used = new Set(["follow"]), prog = 0, cargo = 1, t = 0, wave = 0, over = false;
  const foes = [], waves = [.18, .48, .78], sizes = [3, 4, 5], lv = K.lvl(10) - 2;
  const bar = K.vsBar("🛒 Cargo", true), pb = K.meter("Road to the waystation");
  const ord = api.el("div", { class: "ex2kOrders" }); const btn = {};
  for(const [m, l] of [["hold", "🛡 HOLD"], ["follow", "🏃 FOLLOW"], ["focus", "🎯 FOCUS"]]){ btn[m] = api.el("button", { class: "ex2Btn" + (m === mode ? " on" : ""), "data-ex2": "ord_" + m, onclick: () => setMode(m) }, l); ord.append(btn[m]); }
  document.body.append(ord);
  function setMode(m){ mode = m; used.add(m); for(const k in btn) btn[k].classList.toggle("on", k === m); api.sfx("ui"); K.say(first(GENIN[0].name), m === "hold" ? "Holding the cart!" : m === "follow" ? "Right behind you!" : "On it, Captain!"); }
  const live = () => foes.filter(f => !K.down(f));
  C().probe.command = { get mode(){ return mode; }, setMode, foes: live, get prog(){ return prog; }, get cargo(){ return cargo; } };
  C().probe.foes = live;
  return new Promise(done => {
    const off = ar.addTick(dt => {
      if(over || dt === 0) return; t += dt;
      const L = live(); const cx = ax + (bx - ax) * prog, cz = az + (bz - az) * prog;
      if(wave < 3 && prog >= waves[wave]){ const n = sizes[wave]; wave++; api.banner("⚔ Ambush " + wave + "/3", n + " bandits", 1600);
        for(let i = 0; i < n; i++){ const ang = (i / n - .5) * 1.6 + (R() < .5 ? 0 : Math.PI), d = 9 + R() * 3; const f = K.grunt(cx + Math.cos(ang) * d * s.uz + s.ux * 5, cz - Math.sin(ang) * d * s.ux + s.uz * 5, lv, "🗡 Bandit", LOOK.bandit); if(f) foes.push(f); } }
      // the cart rolls while the road is clear
      if(!L.length && prog < 1){ prog = Math.min(1, prog + dt / (len / 1.7)); }
      cg.position.set(cx, ar.gy(cx, cz), cz); cg.rotation.y = Math.atan2(s.ux, s.uz);
      if(mer){ mer.root.position.set(cx - s.ux * 1.8, ar.gy(cx, cz), cz - s.uz * 1.8); mer.ex2State = L.length ? "idle" : "run"; mer.ex2Speed = L.length ? 0 : 2; }
      // focus marks the bandit nearest the cart
      let near = null, nd = 1e9; for(const f of L){ f.ex2focus = false; const d = Math.hypot(f.pos.x - cx, f.pos.z - cz); if(d < nd){ nd = d; near = f; } } if(near && mode === "focus") near.ex2focus = true;
      for(const al of allies) al.holdAt = { x: cx + (al.i - 1) * 1.6 * s.uz, z: cz - (al.i - 1) * 1.6 * s.ux };
      K.allyTick(allies, dt, live, null, mode);
      // bandits hurt the cart; the genin hurt when they fight in the open
      const hurt = K.foeSeek(L, dt, { x: cx, z: cz }, mode === "hold" ? 1.5 : 3.2, 2);
      cargo = Math.max(0, cargo - hurt / 100);
      for(const al of allies){ if(al.down) continue; let h = 0; for(const f of L) if(dist(f.pos, al.m.root.position) < 2.2) h += (mode === "focus" ? 5 : mode === "hold" ? 3 : 4.5) * dt; al.hp -= h;
        if(al.hp <= 0){ al.down = true; al.m.root.visible = false; ar.smoke(al.m.root.position.x, 1, al.m.root.position.z, 12); api.toast("🩹 " + al.s.name + " is down and pulled back.", "warn"); } }
      bar.set(cargo, "🛒 Cargo · " + Math.round(cargo * 100) + "% · genin " + allies.filter(x => !x.down).length + "/3");
      pb.set(prog, "Road to the waystation · " + Math.round(prog * 100) + "%" + (L.length ? " · cart stopped" : ""));
      if(prog >= 1 && !L.length) fin(true); else if(cargo <= 0) fin(false, "The cart was looted."); else if(t > 240) fin(false, "Night fell on the road.");
    });
    let fd = false; const clean = () => { if(fd) return; fd = true; off(); bar.remove(); pb.remove(); ord.remove(); for(const f of foes) if(!f.removed) a.dropFoe(f); };
    C().cleanups.push(clean);
    async function fin(ok, why){
      over = true; clean(); const lost = allies.filter(x => x.down).length;
      const score = scoreCommand({ arrived: ok, cargo, lost, time: t, par: len / 1.7 + 60, orders: used.size });
      C().cur.data.command = { lost, cargo: Math.round(cargo * 100), orders: [...used] };
      if(ok) await cine({ x: bx, z: bz, ux: s.ux, uz: s.uz }, [{ who: NAME.rokuro, text: lost ? "You lost " + lost + ". Every one of them is on you. Remember that." : "All three home, and the cargo too. That's command.", shot: 0 }], "Continue ▸");
      done({ score, pass: ok && K.api.passes(score), note: ok ? "Cargo " + Math.round(cargo * 100) + "% · genin down " + lost + " · orders used " + used.size + "/3" : why });
    }
  });
}

/* ---------- Stage 2: Infiltration ---------- */
async function stInfil(){
  const s = K.site("b", 24), a = K.newArena(s.x, s.z, s.R + 7, { ring: false }), R = C().R, Rr = s.R;
  // palisade ring + keep + two bell towers + lanterns
  const wood = ar.mat(0x6a4a2a), roof = ar.mat(0x7a2a22), lampOn = ar.mat(0xffd27a, { basic: 1 }), lampOff = ar.mat(0x3a3a3a);
  const T = ar.T(), g = a.add(new T.Group());
  for(let i = 0; i < 40; i++){ const an = i / 40 * Math.PI * 2; if(Math.abs(Math.sin(an / 2)) < .08) continue; const x = s.x + Math.sin(an) * Rr * .82, z = s.z + Math.cos(an) * Rr * .82; ar.mesh(ar.cyl(.22, .26, 2.6, 6), wood, x, ar.gy(x, z) + 1.3, z, g); }
  ar.mesh(ar.box(4, 3, 4), wood, s.x, ar.gy(s.x, s.z) + 1.5, s.z, g); ar.mesh(ar.cyl(0, 3.4, 1.6, 4), roof, s.x, ar.gy(s.x, s.z) + 3.8, s.z, g);
  const ledger = { x: s.x, z: s.z - 2.6 }; const lg = ar.mesh(ar.box(.4, .1, .3), ar.mat(0xe9d9a0, { basic: 1 }), ledger.x, ar.gy(ledger.x, ledger.z) + .9, ledger.z, g);
  const gate = { x: s.x, z: s.z - Rr * .82 - 1.5 }, start = { x: s.x, z: s.z - Rr * .82 - 5 };
  const lamps = [[.45, .3], [-.45, .3], [0, .62], [.55, -.4]].map(([fx, fz]) => { const x = s.x + fx * Rr, z = s.z + fz * Rr; ar.mesh(ar.cyl(.06, .06, 2, 5), wood, x, ar.gy(x, z) + 1, z, g); const m = ar.mesh(ar.box(.4, .5, .4), lampOn, x, ar.gy(x, z) + 2.2, z, g); return { x, z, m, on: true }; });
  const routes = [
    [[s.x - Rr * .55, s.z - Rr * .4], [s.x + Rr * .55, s.z - Rr * .4]],
    [[s.x + Rr * .5, s.z + Rr * .45], [s.x - Rr * .5, s.z + Rr * .45]],
    [[s.x - Rr * .6, s.z + Rr * .1], [s.x - Rr * .6, s.z - Rr * .1]],
    [[s.x + Rr * .35, s.z - Rr * .05]]];
  const G = K.guards(a, routes.map((r, i) => ({ route: r, look: LOOK.guard, name: "👁 Fort guard", range: i === 3 ? 5 : 6.5, half: .55, speed: 1.5, yaw: i === 3 ? Math.PI : 0 })));
  K.place(K.player(), start.x, start.z, 0);
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: NAME.yae, text: "The ledger is on the table inside the keep. Take it and walk out the gate. Guards see in their red cones; lanterns make them see farther. Strike a lantern to put it out.", shot: 0 },
    { who: NAME.yae, text: "If the bell rings, the whole fort chases you. A Jonin who rings the bell is a Jonin who got people killed.", shot: 1 }], "Go ▸");
  let det = 0, alarms = 0, near = 0, got = false, out = false, t = 0, over = false, chase = [], nearCd = 0;
  const m = K.meter("👁 Unseen"); const L = () => chase.filter(f => !K.down(f));
  C().probe.infil = { ledger, gate, lamps, G, get got(){ return got; }, get det(){ return det; }, get alarms(){ return alarms; } };
  C().probe.goto = () => got ? gate : ledger;
  C().probe.foes = L;
  return new Promise(done => {
    const off = ar.addTick(dt => {
      if(over || dt === 0) return; t += dt; const pl = K.player(); if(!pl) return;
      G.step(dt);
      for(const l of lamps) if(l.on && /^(light|heavy|attack)/.test(pl.state || "") && Math.hypot(pl.pos.x - l.x, pl.pos.z - l.z) < 2.2){ l.on = false; l.m.material = lampOff; ar.smoke(l.x, 2.2, l.z, 6); api.toast("🏮 Lantern out.", "good"); }
      const lit = lamps.some(l => l.on && Math.hypot(pl.pos.x - l.x, pl.pos.z - l.z) < 4.5);
      if(!alarms){ const who = G.seenBy(pl.pos.x, pl.pos.z, lit ? 1.45 : 1);
        if(who){ det = Math.min(1, det + dt * (lit ? 1.6 : 1.1)); who.yaw = Math.atan2(pl.pos.x - who.x, pl.pos.z - who.z); } else det = Math.max(0, det - dt * .45);
        nearCd -= dt; if(!who && G.near(pl.pos.x, pl.pos.z) && nearCd <= 0){ near++; nearCd = 2.5; }
        if(det >= 1){ alarms = 1; api.sfx("hit"); api.banner("🔔 ALARM", "The bell rings. Get out!", 1800); G.hide(false);
          for(const pt of G.list){ pt.m.root.visible = false; const f = K.grunt(pt.x, pt.z, K.lvl(10), "👁 Fort guard", LOOK.guard); if(f){ f.aggro = true; chase.push(f); } } } }
      if(!got && Math.hypot(pl.pos.x - ledger.x, pl.pos.z - ledger.z) < 1.6){ got = true; lg.visible = false; api.sfx("pickup"); api.toast("📜 Ledger taken. Now the gate.", "good"); }
      if(got && Math.hypot(pl.pos.x - gate.x, pl.pos.z - gate.z) < 2.4){ out = true; fin(); return; }
      m.set(alarms ? 1 : det, alarms ? "🔔 Alarm! Out through the gate" : det > .05 ? "👁 Being spotted..." : got ? "📜 Ledger taken · get to the gate" : "👁 Unseen · find the ledger", alarms || det > .5 ? "#ff6a3a" : "#8fc8ff");
      if(t > 240) fin();
    });
    let fd = false; const clean = () => { if(fd) return; fd = true; off(); m.remove(); for(const f of chase) if(!f.removed) a.dropFoe(f); };
    C().cleanups.push(clean);
    function fin(){ over = true; clean(); const score = scoreInfil({ got, out, alarms, near, time: t });
      C().cur.data.infil = { alarms, near };
      done({ score, pass: got && out && K.api.passes(score), note: !got ? "No ledger." : !out ? "You never made it out." : alarms ? "The bell rang: the fort knows the ledger is gone." : "In and out unseen" + (near ? " (" + near + " close calls)" : "") + "." }); }
  });
}

/* ---------- Stage 3: The Crisis Board ---------- */
async function stBoard(){
  const s = K.site("site", 22), a = K.newArena(s.x, s.z, 8, { ring: false });
  const T = ar.T(), g = a.add(new T.Group()); ar.mesh(ar.box(3.2, .2, 2.2), ar.mat(0x5a3a22), s.x, ar.gy(s.x, s.z) + .9, s.z, g);
  for(let i = 0; i < 6; i++) ar.mesh(ar.cyl(.1, .14, .3, 6), ar.mat(i % 2 ? 0xc84a3a : 0x3a6ac8), s.x - 1.2 + i * .45, ar.gy(s.x, s.z) + 1.15, s.z + (i % 3 - 1) * .5, g);
  K.tagged(a.model(LOOK.yae, s.x, s.z + 1.8, Math.PI), "♟ " + NAME.yae, "#ffe27a");
  K.place(K.player(), s.x, s.z - 1.9, 0);
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: NAME.yae, text: "Three situations. Each choice changes the next. Then you defend it to me: I care as much about why as what.", shot: 0 }], "Sit down ▸");
  const picks = [], R = C().R;
  for(let i = 0; i < 3; i++){
    const B = boardRound(i, picks); const order = shuffle(B.o.map((o, k) => k), R);
    C().probe.best = order.indexOf(B.o.reduce((bi, o, k) => o.v > B.o[bi].v ? k : bi, 0));
    const pick = order[await K.choose("Crisis " + (i + 1) + " of 3", "The Crisis Board", [B.text], order.map(k => ({ label: B.o[k].t })))];
    const word = shuffle([0, 1, 2], R); C().probe.best = word.indexOf(B.o[pick].why);
    const why = word[await K.choose(NAME.yae, B.y, ["You chose: " + B.o[pick].t], word.map(k => ({ label: B.w[k] })))];
    picks.push({ k: pick, v: B.o[pick].v, why: why === B.o[pick].why ? 1 : 0, id: B.id });
    K.say(first(NAME.yae), why === B.o[pick].why ? (B.o[pick].v >= 90 ? "Good call, and you know why." : "I disagree, but you're consistent. That counts.") : "Your reasons don't match your choice. That's how squads die.", why === B.o[pick].why ? "good" : "warn");
  }
  delete C().probe.best;
  const score = scoreBoard(picks); C().cur.data.board = picks.map(p => p.id + ":" + p.k);
  return { score, note: picks.filter(p => p.why).length + "/3 choices defended" };
}

/* ---------- Stage 4: Tag-team evaluation ---------- */
async function stTag(){
  const s = K.site("site", 22), a = K.newArena(s.x, s.z, 12, { ring: true });
  const lv = K.lvl(10) + 1;
  const rok = K.boss(LOOK.rokuro, NAME.rokuro, s.x - 1.5, s.z + 5, lv, 1.0, "🎯 " + NAME.rokuro, { speed: .95, dmg: 1.25 });
  const yae = K.boss(LOOK.yae, NAME.yae, s.x + 1.5, s.z + 5, lv, .8, "♟ " + NAME.yae, { speed: 1.1, dmg: .8 });
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: NAME.rokuro, text: "Last one. Both of us, together. Don't let us fight side by side.", shot: 0 },
    { who: NAME.yae, text: "When I weave a binding seal, get out of my reach or roll. Standing still is how you lose.", shot: 1 }], "Fight ▸");
  let bindT = 8, warn = 0, binds = 0, bound = 0, broke = 0, pairT = 0;
  const res = await K.fight({ foes: [rok, yae], name: "Rokuro & Yae", limit: 150, sx: s.x, sz: s.z - 6, fx: s.x, fz: s.z + 5, downsAllowed: 1,
    dmgMul: f => { const o = f === rok ? yae : rok; return o.ex2v.hp > 0 && dist(rok.pos, yae.pos) < 5 ? .5 : 1; },
    onTick: (dt, t, foes, pl) => {
      const together = rok.ex2v.hp > 0 && yae.ex2v.hp > 0 && dist(rok.pos, yae.pos) < 5; if(!together && pairT > 1.5){ broke++; api.toast("✂ You split them up.", "good"); } pairT = together ? pairT + dt : 0;
      if(bound > 0){ bound -= dt; K.hold(pl); if(bound <= 0) K.inputOn(); return; }
      if(yae.ex2v.hp <= 0) return; bindT -= dt;
      if(bindT <= 1.2 && !warn){ warn = 1; api.toast("🔗 Yae weaves a binding seal!", "warn"); ar.sparks(yae.pos.x, yae.pos.y + 1.5, yae.pos.z, 0x8fc8ff, 12); }
      if(bindT <= 0){ bindT = 8 + C().R() * 3; warn = 0;
        if(dist(pl.pos, yae.pos) < 7 && !/dodge/.test(pl.state || "")){ binds++; bound = 1.4; K.inputOff(); pl.hp = Math.max(1, pl.hp - pl.maxHp * .1); api.toast("🔗 Bound! Rokuro strikes.", "warn"); ar.shake && ar.shake(.3); }
        else api.toast("💨 You slipped the binding.", "good"); }
    } });
  const score = scoreTag(Object.assign({ binds, broke }, res));
  return { score, pass: res.won && K.api.passes(score), note: res.won ? "Binds taken " + binds + " · split them " + broke + "×" : "They beat you as a pair." };
}

async function ceremony(res){
  const s = K.site("site", 22), a = K.newArena(s.x, s.z, 8, { ring: false });
  K.tagged(a.model(LOOK.rokuro, s.x - 1.2, s.z + 1.5, Math.PI), "🎯 " + NAME.rokuro); K.tagged(a.model(LOOK.yae, s.x + 1.2, s.z + 1.5, Math.PI), "♟ " + NAME.yae);
  K.place(K.player(), s.x, s.z - 1.5, 0);
  if(!res.replay){ const v = C().v; if(v.cos.includes("jonin_flak") && v.wear.jonin_flak === undefined) api.setCos(C().p, "jonin_flak", true); }
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [
    { who: NAME.rokuro, text: res.replay ? "Still sharp. Good." : "The council reviewed it. You lead now. Wear this and earn it every day.", shot: 0, card: res.replay ? null : { kick: "PROMOTED", name: "Jonin", sub: "Grade " + res.grade } },
    { who: NAME.yae, text: res.grade === "S" ? "Field Commander. I don't say that often." : "Next time, defend your choices before anyone asks.", shot: 1 }], "Finish ▸");
}

export const DEF = {
  id: "jonin", to: 3, name: "The Field Evaluation", proctor: NAME.rokuro, cdKey: "jonin", failLine: "A Jonin brings everyone home. Today you didn't. Come back.",
  bannerTitle: "🎯 Jonin", cos: ["jonin_flak"],
  stages: [
    { key: "command", name: "Command: The Caravan", icon: "🛒", rules: "Lead three genin escorting a caravan through three ambushes. Use HOLD / FOLLOW / FOCUS. The cart stops while bandits are near. Pass: the cart arrives. Score: cargo, genin lost, time, orders used.", run: stCommand },
    { key: "infil", name: "Infiltration: The Hill Fort", icon: "🏯", rules: "Take the ledger from the keep and leave by the gate. Stay out of the red vision cones; lanterns make guards see farther (strike one to put it out). If the bell rings you can still escape, but cap at C.", run: stInfil },
    { key: "board", name: "The Crisis Board", icon: "♟", rules: "Three branching situations. Pick a course, then defend it to Yae. Matching reasons count as much as the call.", run: stBoard },
    { key: "tag", name: "Tag-Team Evaluation", icon: "⚔", rules: "Fight Rokuro and Yae together. Together they take half damage: split them. Dodge or step away when Yae weaves a binding seal. One down allowed.", run: stTag }
  ],
  intro, ceremony,
  titles: g => g === "S" ? ["Field Commander"] : []
};
export const _test = K._test;
