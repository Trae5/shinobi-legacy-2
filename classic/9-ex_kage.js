/* ============================================================
   Shinobi Legacy: Remastered - Exams 2, Phase 3 (up44): Kage "The Ascension Rite".
   Opens only after the Council of seven votes (exams2.councilVotes, 4 yes needed).
   3 stages: Hold the Walls (gate + village defenders against five waves), the Five-Kage Summit
   (diplomacy rounds, then stop an assassin), the Founder's Shade (a five-phase boss), then the inauguration.
   Built on ex_kit.js. Lazy-loaded by exams2.js.
   ============================================================ */
import * as K from "./ex_kit.js?v=k1";
const { clamp, c100, shuffle, first, dist } = K;
let api = null, ar = null;
const C = () => K.ctx;

export const NAME = { mori: "Elder Mori", shade: "The Founder's Shade", assassin: "The Hollow Moon" };
const LOOK = {
  mori: { body: "male", hairstyle: "long", hair: "#e9e9f0", eyes: "#2b2b33", outfit: "#4a3a2a", build: "lean" },
  defender: [{ body: "male", hairstyle: "short", hair: "#2a2a2a", eyes: "#2b2b33", outfit: "#33452e", headband: "forehead", armor: "flak" }, { body: "female", hairstyle: "ponytail", hair: "#6a2a2a", eyes: "#2b2b33", outfit: "#33452e", headband: "forehead", armor: "flak" }],
  raider: { body: "male", hairstyle: "messy", hair: "#1a1a1a", eyes: "#6a2a2a", outfit: "#2a2a3a", mask: "cloth", armor: "samurai" },
  shade: { body: "male", hairstyle: "long", hair: "#e9e9f0", eyes: "#ff3a3a", outfit: "#1a1a28", cloak: "kage", build: "sturdy" },
  assassin: { body: "female", hairstyle: "long", hair: "#1c1c24", eyes: "#2b2b33", outfit: "#101018", mask: "fox", cloak: "akatsuki" }
};
export const KAGES = [
  { name: "Mizukage Rinne", ap: { body: "female", hairstyle: "long", hair: "#3a6a8a", eyes: "#2b2b33", outfit: "#2a4a6a", cloak: "kage" } },
  { name: "Kazekage Sabur", ap: { body: "male", hairstyle: "spiky", hair: "#a8483a", eyes: "#2b2b33", outfit: "#8a6a3a", cloak: "kage", acc: "gourd" } },
  { name: "Raikage Doan", ap: { body: "male", hairstyle: "short", hair: "#e9d9a0", eyes: "#2b2b33", outfit: "#4a4a5a", cloak: "kage", build: "sturdy" } },
  { name: "Tsuchikage Oru", ap: { body: "male", hairstyle: "bun", hair: "#7a7a7a", eyes: "#2b2b33", outfit: "#5a4a2a", cloak: "kage" } }
];
export const SUMMIT = [
  { t: "The Kazekage accuses your village of hiding a missing-nin. You know it's true.", o: [{ t: "Admit it and offer to hand him over to a joint court", v: 100 }, { t: "Deny everything", v: 30 }, { t: "Accuse the Sand of worse", v: 15 }] },
  { t: "The Mizukage proposes a shared border patrol, paid mostly by your village.", o: [{ t: "Agree, if the cost is split by trade along the border", v: 100 }, { t: "Agree to everything to keep the peace", v: 60 }, { t: "Refuse outright", v: 25 }] },
  { t: "The Raikage slams the table: one strong village should lead the five.", o: [{ t: "Propose a rotating chair instead", v: 100 }, { t: "Agree, if it's yours", v: 40 }, { t: "Walk out", v: 10 }] }
];
export const SPEECH = [
  { t: "\"I will be the wall nobody gets past.\"", title: "The Iron Kage" },
  { t: "\"I will make sure no child here has to fight like I did.\"", title: "The Gentle Kage" },
  { t: "\"We stop waiting for storms. We become one.\"", title: "The Storm Kage" }
];
export const PHASES = [{ at: 1, k: "fire", n: "🔥 Fire" }, { at: .8, k: "water", n: "🌊 Water" }, { at: .6, k: "wind", n: "🌪 Wind" }, { at: .4, k: "lightning", n: "⚡ Lightning" }, { at: .2, k: "will", n: "🕯 The Will" }];
export const phaseOf = frac => { let p = PHASES[0]; for(const x of PHASES) if(frac <= x.at) p = x; return p; };

/* ---------- pure scoring ---------- */
export function scoreWalls(o){ // { held, gate 0..1, alive 0..4, time, par }
  if(!o.held) return c100(Math.min(50, 40 * (o.waves || 0) / 5 + 10 * (o.gate || 0)));
  return c100(60 + 40 * (.45 * clamp(o.gate, 0, 1) + .3 * (o.alive | 0) / 4 + .25 * clamp(1.5 - (o.time || 0) / (o.par || 150), 0, 1)));
}
export function scoreSummit(o){ // { talk 0..100, won, hpPct, kage 0..1 }
  if(!o.won || o.kage <= 0) return c100(Math.min(55, o.talk * .4));
  return c100(60 + 40 * (.5 * o.talk / 100 + .3 * clamp(o.kage, 0, 1) + .2 * clamp(o.hpPct, 0, 1)));
}
export function scoreShade(o){ // { won, hpPct, foePct, hits }
  if(!o.won) return c100(Math.min(55, 55 * (1 - o.foePct)));
  return c100(62 + 24 * clamp(o.hpPct, 0, 1) + 14 * (1 - Math.min(8, o.hits | 0) / 8));
}

export function run(apiIn, arIn, opts){ api = apiIn; ar = arIn; return K.runExam(DEF, api, ar, opts); }
const cine = (s, lines, last) => K.cineAt(s, lines, last);

async function intro(){
  const s = K.site("site", 24), a = K.newArena(s.x, s.z, s.R, { ring: false });
  K.tagged(a.model(LOOK.mori, s.x, s.z, Math.PI), "👑 " + NAME.mori, "#ffe27a");
  const cv = api.councilVotes(C().p);
  K.place(K.player(), s.x - s.ux * 4, s.z - s.uz * 4, Math.atan2(s.ux, s.uz));
  await cine(s, [
    { who: NAME.mori, text: cv.yes + " of the seven stood for you. " + (cv.yes >= 6 ? "That hasn't happened in a generation." : "Enough. Barely enough is still enough."), shot: 0, card: { kick: "THE ASCENSION RITE", name: "The Council of Elders", sub: "Kage succession" } },
    { who: NAME.mori, text: "A Kage is a wall, a voice and an heir. Three trials. The last one is not a person.", shot: 1 }], "Rise ▸");
}

/* ---------- Stage 1: Hold the Walls ---------- */
async function stWalls(){
  const s = K.site("site", 24), a = K.newArena(s.x, s.z, s.R, { ring: false }), R = C().R;
  const gx = s.x - s.ux * 6, gz = s.z - s.uz * 6, rx = s.uz, rz = -s.ux;
  const T = ar.T(), g = a.add(new T.Group()), stone = ar.mat(0x8a8478), wood = ar.mat(0x6a4a2a);
  for(let i = -6; i <= 6; i++){ if(Math.abs(i) < 1) continue; const x = gx + rx * i * 1.6, z = gz + rz * i * 1.6; ar.mesh(ar.box(1.6, 3, 1.2), stone, x, ar.gy(x, z) + 1.5, z, g).rotation.y = Math.atan2(s.ux, s.uz); }
  const gm = ar.mesh(ar.box(2.6, 2.6, .5), wood, gx, ar.gy(gx, gz) + 1.3, gz, g); gm.rotation.y = Math.atan2(rx, rz) + Math.PI / 2;
  const defs = [0, 1, 2, 3].map(i => ({ name: ["Captain Juro", "Sana", "Big Hiro", "Tama"][i], ap: LOOK.defender[i % 2], hp: 120 }));
  const allies = K.mkAllies(defs, gx + s.ux * 2, gz + s.uz * 2);
  allies.forEach((al, i) => { al.holdAt = { x: gx + s.ux * 2.2 + rx * (i - 1.5) * 2.4, z: gz + s.uz * 2.2 + rz * (i - 1.5) * 2.4 }; });
  K.place(K.player(), gx + s.ux * 3, gz + s.uz * 3, Math.atan2(s.ux, s.uz));
  await cine({ x: gx, z: gz, ux: s.ux, uz: s.uz }, [{ who: "Captain Juro", text: "They're coming over the ridge, Lord candidate. Five waves. The gate is all that stands between them and the market.", shot: 0 }], "To the gate ▸");
  const sizes = [3, 4, 5, 5, 6], lv = K.lvl(25) - 1, foes = []; let wave = 0, next = 2, gate = 1, t = 0, over = false;
  const bar = K.vsBar("🏯 Gate", true), m = K.meter("Waves");
  const live = () => foes.filter(f => !K.down(f));
  C().probe.foes = live; C().probe.walls = { get gate(){ return gate; }, get wave(){ return wave; } };
  return new Promise(done => {
    const off = ar.addTick(dt => {
      if(over || dt === 0) return; t += dt; const L = live();
      if(wave < 5 && (!L.length || (next -= dt) <= 0) ){ next = 22; const n = sizes[wave]; wave++; api.banner("⚔ Wave " + wave + "/5", n + " raiders" + (wave === 5 ? " and their captain" : ""), 1500);
        for(let i = 0; i < n; i++){ const off2 = (i - (n - 1) / 2) * 2.2; const x = s.x + s.ux * (s.R * .7) + rx * off2, z = s.z + s.uz * (s.R * .7) + rz * off2;
          const f = K.grunt(x, z, lv + (wave === 5 && i === 0 ? 4 : 0), wave === 5 && i === 0 ? "⚔ Siege Captain" : "🗡 Raider", LOOK.raider); if(f){ if(wave === 5 && i === 0){ f.maxHp *= 3; f.hp = f.maxHp; } foes.push(f); } } }
      K.allyTick(allies, dt, live, null, "hold");
      const hurt = K.foeSeek(L, dt, { x: gx + s.ux * .8, z: gz + s.uz * .8 }, 1.4, 2.2); gate = Math.max(0, gate - hurt / 100);
      for(const al of allies){ if(al.down) continue; for(const f of L) if(dist(f.pos, al.m.root.position) < 2.2) al.hp -= 4 * dt; if(al.hp <= 0){ al.down = true; al.m.root.visible = false; api.toast("🩹 " + al.s.name + " is carried off the wall.", "warn"); } }
      bar.set(gate, "🏯 Gate · " + Math.round(gate * 100) + "% · defenders " + allies.filter(x => !x.down).length + "/4");
      m.set(wave / 5, "Wave " + wave + "/5 · raiders left " + L.length);
      if(wave >= 5 && !L.length) fin(true); else if(gate <= 0) fin(false, "The gate fell."); else if(t > 300) fin(false, "The siege dragged on too long.");
    });
    let fd = false; const clean = () => { if(fd) return; fd = true; off(); bar.remove(); m.remove(); for(const f of foes) if(!f.removed) a.dropFoe(f); };
    C().cleanups.push(clean);
    function fin(ok, why){ over = true; clean(); const alive = allies.filter(x => !x.down).length;
      const score = scoreWalls({ held: ok, gate, alive, time: t, par: 150, waves: wave });
      done({ score, pass: ok && K.api.passes(score), note: ok ? "Gate " + Math.round(gate * 100) + "% · defenders standing " + alive + "/4" : why }); }
  });
}

/* ---------- Stage 2: the Summit ---------- */
async function stSummit(){
  const s = K.site("b", 22), a = K.newArena(s.x, s.z, 10, { ring: false }), R = C().R;
  const T = ar.T(), g = a.add(new T.Group()); ar.mesh(ar.cyl(2.4, 2.4, .2, 16), ar.mat(0x5a3a22), s.x, ar.gy(s.x, s.z) + .9, s.z, g);
  const km = KAGES.map((k, i) => { const an = (i + .5) / 5 * Math.PI * 2; return K.tagged(a.model(k.ap, s.x + Math.sin(an) * 3.4, s.z + Math.cos(an) * 3.4, an + Math.PI), "👑 " + k.name, "#ffe27a"); });
  K.place(K.player(), s.x, s.z - 3.4, 0);
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: "Raikage Doan", text: "So this is the candidate. Talk, then. We've all got villages to run.", shot: 0 }], "Speak ▸");
  let talk = 0;
  for(let i = 0; i < SUMMIT.length; i++){ const S = SUMMIT[i], ord = shuffle([0, 1, 2], R); C().probe.best = ord.indexOf(0);
    const k = ord[await K.choose("The Summit · " + (i + 1) + "/3", "The Five Kage", [S.t], ord.map(j => ({ label: S.o[j].t })))]; talk += S.o[k].v / SUMMIT.length;
    K.say("", S.o[k].v >= 90 ? "Nods around the table." : S.o[k].v >= 50 ? "A few frowns, but they let it pass." : "The room goes cold.", S.o[k].v >= 50 ? "good" : "warn"); }
  delete C().probe.best;
  // the assassin
  const tgt = km[0] ? km[0].root.position : { x: s.x, z: s.z + 3 }; let kage = 1;
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: NAME.assassin, text: "The Mizukage dies tonight, and the Summit with her.", shot: 0 }], "Stop her ▸");
  const as = K.boss(LOOK.assassin, NAME.assassin, s.x + 6, s.z + 6, K.lvl(25) + 1, 1, "🌑 " + NAME.assassin, { speed: 1.25, dmg: 1 });
  const res = await K.fight({ foe: as, name: NAME.assassin, limit: 90, freeze: 1, downsAllowed: 1, onTick: (dt, t, foes, pl) => {
    if(dist(as.pos, pl.pos) > 5){ as.aggro = false; const dx = tgt.x - as.pos.x, dz = tgt.z - as.pos.z, d = Math.hypot(dx, dz); if(d > 1.6){ as.pos.x += dx / d * dt * 4; as.pos.z += dz / d * dt * 4; } else { kage = Math.max(0, kage - dt * .08); if(Math.random() < dt * 2) ar.sparks(tgt.x, 1.4, tgt.z, 0xff3a3a, 4); } }
    else as.aggro = true;
    if(kage <= 0) as.ex2v.hp = Math.max(as.ex2v.hp, 1); } });
  const won = res.won && kage > 0; const score = scoreSummit({ talk, won, hpPct: res.hpPct, kage });
  return { score, pass: won && K.api.passes(score), note: won ? "Diplomacy " + Math.round(talk) + " · Mizukage unhurt " + Math.round(kage * 100) + "%" : kage <= 0 ? "The Mizukage fell." : "The assassin got away." };
}

/* ---------- Stage 3: the Founder's Shade ---------- */
async function stShade(){
  const s = K.site("site", 24), a = K.newArena(s.x, s.z, 13, { ring: true });
  const sh = K.boss(LOOK.shade, NAME.shade, s.x, s.z + 6, K.lvl(25) + 4, 2.6, "👻 " + NAME.shade, { speed: 1.05, dmg: 1.2 });
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: NAME.shade, text: "Every Kage of this village has stood here. Most of them knelt. Show me the will of the one who comes after me.", shot: 0 }], "Face him ▸");
  let ph = null, hz = 3, hits = 0, marks = [];
  const T = ar.T(), mk = ar.mat(0xff3a3a, { basic: 1, transparent: true, opacity: .4 });
  const res = await K.fight({ foe: sh, name: NAME.shade, limit: 210, downsAllowed: 2, sx: s.x, sz: s.z - 6, fx: s.x, fz: s.z + 6,
    onTick: (dt, t, foes, pl) => {
      const p = phaseOf(sh.ex2v.hp / sh.ex2v.max); if(p !== ph){ ph = p; api.banner(p.n, p.k === "will" ? "The Shade weakens. Finish it." : "The Shade changes", 1400); hz = 2; }
      for(const m2 of marks.slice()){ m2.t -= dt; if(m2.t <= 0){ marks.splice(marks.indexOf(m2), 1); try{ m2.o.parent && m2.o.parent.remove(m2.o); }catch(e){} ar.sparks(m2.x, 1, m2.z, m2.c, 10);
        if(Math.hypot(pl.pos.x - m2.x, pl.pos.z - m2.z) < m2.r && !/dodge/.test(pl.state || "")){ hits++; pl.hp = Math.max(1, pl.hp - pl.maxHp * m2.d); } } }
      hz -= dt; if(hz > 0 || p.k === "will") return; hz = 4;
      const mark = (x, z, r, d, c, tt) => { let o = null; if(T.RingGeometry){ o = ar.mesh(new T.RingGeometry(r * .8, r, 18), mk, x, ar.gy(x, z) + .05, z); o.rotation.x = -Math.PI / 2; a.add(o); } marks.push({ x, z, r, d, c, t: tt, o }); };
      if(p.k === "fire") mark(pl.pos.x, pl.pos.z, 2.2, .12, 0xff6a2a, 1.2);
      else if(p.k === "water"){ api.toast("🌊 A wave rises!", "warn"); setTimeout(() => { const p2 = K.player(); if(!p2 || K.ctx.ended || /dodge/.test(p2.state || "")) return; const dx = p2.pos.x - sh.pos.x, dz = p2.pos.z - sh.pos.z, d = Math.hypot(dx, dz) || 1; const nx = clamp(p2.pos.x + dx / d * 5, s.x - 11, s.x + 11), nz = clamp(p2.pos.z + dz / d * 5, s.z - 11, s.z + 11); p2.pos.x = nx; p2.pos.z = nz; hits++; p2.hp = Math.max(1, p2.hp - p2.maxHp * .06); }, 1000); }
      else if(p.k === "wind"){ const dx = sh.pos.x - pl.pos.x, dz = sh.pos.z - pl.pos.z, d = Math.hypot(dx, dz) || 1; if(d > 3){ pl.pos.x += dx / d * 3; pl.pos.z += dz / d * 3; } mark(sh.pos.x, sh.pos.z, 2.6, .08, 0x9fe0ff, 1.4); }
      else if(p.k === "lightning"){ for(let i = 0; i < 4; i++){ const an = C().R() * Math.PI * 2, r = i ? 2.5 : 0; mark(pl.pos.x + Math.sin(an) * r, pl.pos.z + Math.cos(an) * r, 1.8, .1, 0xfff27a, 1); } }
    } });
  for(const m2 of marks) try{ m2.o && m2.o.parent && m2.o.parent.remove(m2.o); }catch(e){}
  let heir = null;
  if(res.won){ C().probe.best = 1; const k = await K.choose(NAME.shade, "The Founder offers you his power", ["The Shade kneels and holds out a hand made of old chakra. \"Take it, and you will never lose.\""], [{ label: "Take the Founder's power" }, { label: "Lay him to rest" }]); delete C().probe.best;
    heir = k === 0 ? "power" : "rest"; C().cur.data.heir = heir;
    await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: NAME.shade, text: heir === "power" ? "Then carry it. And pray it never carries you." : "...Good. The village was never meant to be one person's strength.", shot: 0 }], "Continue ▸"); }
  const score = scoreShade(Object.assign({ hits }, res));
  return { score, pass: res.won && K.api.passes(score), note: res.won ? "Hazards taken " + hits + (heir === "rest" ? " · laid the Founder to rest" : " · took the Founder's power") : "The Shade still stands." };
}

async function ceremony(res){
  const s = K.site("site", 24), a = K.newArena(s.x, s.z, 12, { ring: false });
  a.crowd && a.crowd(9, 26, 1);
  K.tagged(a.model(LOOK.mori, s.x + 1.6, s.z + 1.2, Math.PI), "👑 " + NAME.mori);
  K.place(K.player(), s.x, s.z, 0);
  C().probe.best = 1;
  const k = res.replay ? 1 : await K.choose("The Inauguration", "Your first words as Kage", ["The whole village is below the balcony. They are waiting for you."], SPEECH.map(x => ({ label: x.t })));
  delete C().probe.best;
  const v = C().v, vn = (api.VILLAGE_NAME && api.VILLAGE_NAME[K.game() && K.game().villageId]) || "the Village";
  if(!res.replay){ v.kageTitle = SPEECH[k].title; api.toast("🏷 " + SPEECH[k].title, "good"); const p = C().p; p.titlesOwned = Array.isArray(p.titlesOwned) ? p.titlesOwned : []; for(const t of [SPEECH[k].title, "Kage of " + vn]) if(!p.titlesOwned.includes(t)) p.titlesOwned.push(t);
    if(v.cos.includes("kage_robe") && v.wear.kage_robe === undefined) api.setCos(p, "kage_robe", true); api.save(); }
  a.cheer && a.cheer(4);
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: NAME.mori, text: res.replay ? "The hat still fits." : "People of " + vn + ": your Kage.", shot: 1, card: res.replay ? null : { kick: "INAUGURATION", name: SPEECH[k].title, sub: "Kage of " + vn } }], "Finish ▸");
}

export const DEF = {
  id: "kage", to: 6, name: "The Ascension Rite", proctor: NAME.mori, cdKey: "kage", failLine: "The village is not ready to lose you. Train, and the Council will meet again.",
  bannerTitle: "👑 Kage", cos: ["kage_robe"],
  stages: [
    { key: "walls", name: "Hold the Walls", icon: "🏯", rules: "Five waves of raiders want the gate. Four defenders hold the wall with you. Pass: the gate stands after the last wave. Score: gate, defenders standing, time.", run: stWalls },
    { key: "summit", name: "The Summit", icon: "🤝", rules: "Three hard questions from the other four Kage, then an assassin goes for the Mizukage. Intercept her: when you're close, she has to fight you.", run: stSummit },
    { key: "shade", name: "The Founder's Shade", icon: "👻", rules: "Fire, water, wind, lightning, then the Will. Red rings explode: move or roll. Two downs allowed.", run: stShade }
  ],
  intro, ceremony,
  titles: (g, ctx) => { const t = []; if(g === "S") t.push("Founder's Heir"); if(ctx.cur.data.heir === "rest") t.push("The Unbowed"); return t; },
  recExtra: (rec, prev, ctx) => { rec.heir = ctx.cur.data.heir || null; }
};
export const _test = K._test;
