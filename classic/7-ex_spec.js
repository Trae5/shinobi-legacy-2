/* ============================================================
   Shinobi Legacy: Remastered - Exams 2, Phase 3 (up44): Special Jonin "The Specialist Trials".
   Pick a track; each track is three trials. Passing gives the rank once and the track's credential;
   later sittings earn more credentials (titles only, no rank, no pay).
   Sealing: seal sequences · contain a raging summon · hold the shrine seal
   Weapons: moving target gauntlet · weapons-only arena · parry duel with a blade master
   Sensor:  chakra in the fog · the target in the crowd · sense the ambush
   Medical: battlefield triage · keep the wounded alive · the right antidote
   Intel:   catch the liar · break the cipher · the double agent
   Built on ex_kit.js. Lazy-loaded by exams2.js.
   ============================================================ */
import * as K from "./ex_kit.js?v=k3";
const { clamp, c100, shuffle, first, dist } = K;
let api = null, ar = null;
const C = () => K.ctx;

const LOOK = {
  ibuki: { body: "female", hairstyle: "long", hair: "#1c1c24", eyes: "#2b2b33", outfit: "#5a2a4a", headband: "forehead", armor: "flak" },
  master: { body: "male", hairstyle: "short", hair: "#7a7a7a", eyes: "#2b2b33", outfit: "#2e3a3a", headband: "forehead", armor: "flak" },
  grunt: { body: "male", hairstyle: "messy", hair: "#2a2a2a", eyes: "#2b2b33", outfit: "#4a3a3a", mask: "cloth" },
  beast: { body: "male", hairstyle: "spiky", hair: "#c84a2a", eyes: "#ff3a3a", outfit: "#6a2a1a", build: "sturdy" },
  ally: { body: "male", hairstyle: "short", hair: "#3a2a1a", eyes: "#2b2b33", outfit: "#33452e", headband: "forehead", armor: "flak" },
  civ: [["male", "short", "#3a2a1a", "#8a7a5a"], ["female", "bun", "#5a3a2a", "#7a5a6a"], ["male", "messy", "#1a1a1a", "#5a6a7a"], ["female", "ponytail", "#8a6a3a", "#6a7a5a"]]
};
export const SEALS = ["🐀", "🐂", "🐅", "🐇", "🐉", "🐍", "🐎", "🐏"];
export const MASTER = { sealing: "Master Ibuki", weapons: "Master Kazane", sensor: "Master Shion", medical: "Master Tsuru", intel: "Master Noh" };

/* ---------- pure scoring ---------- */
export const ratio = (n, d) => c100(100 * (n || 0) / (d || 1));
export function scoreCards(right, total, bonus){ return c100(100 * right / (total || 1) * .9 + (bonus || 0)); }
export function scoreAction(o){ // { ok, hpPct, time, limit, pen }
  if(!o.ok) return c100(Math.min(55, o.part ? 55 * o.part : 30));
  return c100(66 + 18 * clamp(o.hpPct === undefined ? 1 : o.hpPct, 0, 1) + 16 * clamp(1 - (o.time || 0) / (o.limit || 90), 0, 1) - (o.pen || 0));
}
export function caesar(str, k){ return str.replace(/[A-Z]/g, c => String.fromCharCode((c.charCodeAt(0) - 65 + k + 26) % 26 + 65)); }

/* ---------- card content ---------- */
export const TRIAGE = [
  { p: "Not breathing, no pulse after a crushing blow.", a: 3 }, { p: "Arterial bleeding from the thigh, conscious.", a: 0 },
  { p: "Broken wrist, walking and talking.", a: 2 }, { p: "Chakra exhaustion, can't stand, breathing steady.", a: 1 },
  { p: "Deep burn on the chest, struggling to breathe.", a: 0 }, { p: "Shallow cuts on both arms.", a: 2 }
];
export const TAGS = ["🔴 Immediate", "🟡 Delayed", "🟢 Minor", "⚫ Expectant"];
export const ANTIDOTES = [
  { s: "Purple lips, cold hands, slow heartbeat after a dart.", o: ["Moonpetal + ginger root + charcoal", "Nightshade + mint + honey", "Firemoss + salt + ash"], a: 0 },
  { s: "High fever, sweating, green veins near a snake bite.", o: ["Firemoss + salt + ash", "Silverleaf + willow bark + snake fern", "Moonpetal + ginger root + charcoal"], a: 1 },
  { s: "Numb legs spreading upward after a jellyfish-chakra sting.", o: ["Silverleaf + willow bark + snake fern", "Sea lettuce + vinegar + bitter kelp", "Nightshade + mint + honey"], a: 1 }
];
export const LIARS = [
  { t: "The supply room was robbed at noon.", s: ["Aki: \"I was at the gate all day. Mon can vouch for me.\"", "Mon: \"I never saw Aki at the gate today.\"", "Rei: \"I was asleep, I saw nothing.\""], a: 0 },
  { t: "A scroll went missing from the archive.", s: ["Hoshi: \"The archive was locked when I left at dusk.\"", "Juni: \"I left after Hoshi and it was open.\"", "Taro: \"I came back for my bag and it was locked, after Juni left.\""], a: 1 },
  { t: "Someone opened the east gate at night.", s: ["Kei: \"I had the night watch, I never left the tower.\"", "Sora: \"The tower lamp was out all night.\"", "Nami: \"I saw Kei's lamp burning at midnight.\""], a: 1 }
];
export const CIPHERS = [{ w: "SCROLL", k: 3 }, { w: "BRIDGE", k: 5 }, { w: "MIDNIGHT", k: 2 }];
export const AGENT = { brief: "Code phrase: \"The crane flies at dusk.\" Answer to theirs: \"Only when the river is low.\" Your cover: a salt trader from the coast.",
  q: [{ t: "Stranger: \"Nice evening. Birds about?\"", o: ["The crane flies at dusk.", "The hawk flies at dawn.", "I don't watch birds."], a: 0 },
      { t: "Stranger: \"Is the river high this season?\"", o: ["Only when the river is low.", "Higher than ever.", "Only when the rain comes."], a: 0 },
      { t: "Stranger: \"What do you trade?\"", o: ["Salt, from the coast.", "Scrolls, from the village.", "Nothing, I'm passing through."], a: 0 },
      { t: "Stranger: \"Your village sent you, didn't it?\"", o: ["What village? I follow the salt.", "Yes, but keep it quiet.", "Who told you that?"], a: 0 }] };

/* ---------- tracks ---------- */
const TR = {
  sealing: [{ key: "s1", name: "Seal Sequences", icon: "🤲", rules: "Watch a chain of hand seals, then repeat it in order. Three rounds, longer each time.", run: () => sealSeq() },
            { key: "s2", name: "Contain the Summon", icon: "🐉", rules: "A summoned beast is loose. Stand on each glowing sigil until it locks (the next one lights up). Lock all four before it wears you down. Two downs allowed.", run: () => sigils() },
            { key: "s3", name: "The Shrine Seal", icon: "⛩", rules: "Hold SPACE (or HOLD) to keep the seal's power inside the green band for 10 seconds while shades attack. Hits knock the power down.", run: () => shrine() }],
  weapons: [{ key: "s1", name: "Target Gauntlet", icon: "🎯", rules: "Twelve targets pop up around the yard and slide sideways. Face one and attack it (throw or strike) within range to hit it. Hit 8 to pass.", run: () => targets() },
            { key: "s2", name: "Weapons-Only Arena", icon: "⚔", rules: "Three waves. Weapons only: every jutsu you cast costs points. Clear all waves within 120 s.", run: () => weaponsArena() },
            { key: "s3", name: "The Blade Master", icon: "🗡", rules: "Duel Master Kazane. When steel flashes, block within the moment to parry: a parry opens him up for heavy damage. One down allowed.", run: () => parryDuel() }],
  sensor: [{ key: "s1", name: "Chakra in the Fog", icon: "🌫", rules: "Five chakra points are hidden in the fog. The meter shows how close the nearest one is. Find all five in 120 s.", run: () => fog() },
           { key: "s2", name: "The Face in the Crowd", icon: "👥", rules: "Your target hides in the crowd. Every few seconds their chakra flickers. Get next to them and press SPACE (or TAG). Wrong tags cost points.", run: () => crowd() },
           { key: "s3", name: "Sense the Ambush", icon: "📡", rules: "Walk the road to the marker. Ambushers hide along it. Press SPACE (or SENSE) when one is within 7 m to reveal it before it springs.", run: () => ambush() }],
  medical: [{ key: "s1", name: "Battlefield Triage", icon: "🏷", rules: "Six patients, one tag each: Immediate, Delayed, Minor or Expectant.", run: () => triage() },
            { key: "s2", name: "Keep Them Alive", icon: "🩹", rules: "A wounded shinobi is losing blood while raiders close in. Stand next to him and hold SPACE (or HEAL) to keep him up; drive off the raiders. Survive 60 s.", run: () => keepAlive() },
            { key: "s3", name: "The Antidote", icon: "🧪", rules: "Three poisoned patients. Pick the right three-herb mix for each.", run: () => antidote() }],
  intel: [{ key: "s1", name: "Catch the Liar", icon: "🕵", rules: "Three cases, three statements each. Exactly one person is lying. Who?", run: () => liar() },
          { key: "s2", name: "Break the Cipher", icon: "🔐", rules: "Three intercepted words, each shifted by a known number of letters. Decode them.", run: () => cipher() },
          { key: "s3", name: "The Double Agent", icon: "🎭", rules: "Read your briefing, then meet the contact. Two slips and it's a fight.", run: () => agent() }]
};
const track = () => C().cur.data.track || "sealing";
export const trackStages = t => TR[t].map(s => ({ key: s.key, name: s.name, icon: s.icon }));
globalThis.__SL2ex2spec = trackStages;
const st = i => ({ key: "s" + (i + 1), get name(){ return TR[track()][i].name; }, get icon(){ return TR[track()][i].icon; }, get rules(){ return TR[track()][i].rules; }, run: () => TR[track()][i].run() });

export function run(apiIn, arIn, opts){ api = apiIn; ar = arIn; return K.runExam(DEF, api, ar, opts); }
const cine = (s, lines, last) => K.cineAt(s, lines, last);
const M = () => MASTER[track()];

async function intro(){
  const s = K.site("site", 22), a = K.newArena(s.x, s.z, s.R, { ring: false });
  K.tagged(a.model(LOOK.ibuki, s.x, s.z, Math.PI), "🔏 Master Ibuki", "#ffe27a");
  K.place(K.player(), s.x - s.ux * 4, s.z - s.uz * 4, Math.atan2(s.ux, s.uz));
  const o = C().opts || {}, v = C().v, T = api.SPEC_TRACKS;
  let pick = o.track && o.track !== "pick" && TR[o.track] ? o.track : null;
  if(!pick){
    await cine(s, [{ who: "Master Ibuki", text: o.track === "pick" ? "Back for another craft? Choose." : "A Jonin who does everything masters nothing. Pick your craft. You can earn the others later.", shot: 0, card: { kick: "THE SPECIALIST TRIALS", name: "Master Ibuki", sub: "Special Jonin" } }], "Choose ▸");
    const creds = Array.isArray(v.creds) ? v.creds : []; const keys = Object.keys(TR).filter(k => !(o.track === "pick" && creds.includes(k)));
    C().probe.best = 0;
    const k = await K.choose("Choose your track", "The Specialist Trials", ["Each track is three trials."], keys.map(k2 => ({ label: T[k2].icon + " " + T[k2].name + " · " + T[k2].blurb })));
    delete C().probe.best; pick = keys[k];
  }
  C().cur.data.track = pick; api.save();
  await cine(s, [{ who: MASTER[pick], text: "So, " + T[pick].name + ". Three trials. I don't hand out " + T[pick].title + " for trying.", shot: 1 }], "Begin ▸");
}

/* ===== card trials ===== */
async function quiz(kick, title, items){ // items: [{ body, opts[], a }]
  let right = 0; const R = C().R;
  for(let i = 0; i < items.length; i++){ const it = items[i], ord = shuffle(it.opts.map((x, j) => j), R); C().probe.best = ord.indexOf(it.a);
    const k = ord[await K.choose(kick + " · " + (i + 1) + "/" + items.length, title, [it.body], ord.map(j => ({ label: it.opts[j] })))];
    if(k === it.a){ right++; api.sfx("pickup"); } else api.sfx("hit"); }
  delete C().probe.best; return right;
}
async function sealSeq(){
  const R = C().R; let right = 0, perfect = 0;
  for(let r = 0; r < 3; r++){ const n = 4 + r, seq = Array.from({ length: n }, () => Math.floor(R() * 8));
    await K.okCard("Round " + (r + 1) + " of 3", "Memorise", [api.el("div", { style: { fontSize: "2rem", textAlign: "center", letterSpacing: ".3em" } }, seq.map(i => SEALS[i]).join(""))], "Ready ▸", "sealReady");
    let ok = 0; for(let i = 0; i < n; i++){ C().probe.best = seq[i]; const k = await K.choose("Seal " + (i + 1) + " of " + n, "Repeat the chain", [], SEALS.map(x => ({ label: x })), "hud"); if(k === seq[i]) ok++; else break; }
    right += ok / n; if(ok === n) perfect++; }
  delete C().probe.best;
  return { score: scoreCards(right, 3, perfect === 3 ? 10 : 0), note: perfect + "/3 chains perfect" };
}
async function triage(){ const r = await quiz("Patient", "Battlefield Triage", TRIAGE.map(t => ({ body: t.p, opts: TAGS, a: t.a }))); return { score: scoreCards(r, 6, r === 6 ? 10 : 0), note: r + "/6 tagged right" }; }
async function antidote(){ const r = await quiz("Patient", "The Antidote", ANTIDOTES.map(t => ({ body: t.s, opts: t.o, a: t.a }))); return { score: scoreCards(r, 3, r === 3 ? 10 : 0), note: r + "/3 cured" }; }
async function liar(){ const r = await quiz("Case", "Who is lying?", LIARS.map(t => ({ body: t.t + " " + t.s.join(" "), opts: t.s.map(x => x.split(":")[0]), a: t.a }))); return { score: scoreCards(r, 3, r === 3 ? 10 : 0), note: r + "/3 liars caught" }; }
async function cipher(){ const R = C().R;
  const r = await quiz("Intercept", "Break the Cipher", CIPHERS.map(c => { const enc = caesar(c.w, c.k), fakes = [caesar(c.w, 1), caesar(c.w, -1)]; return { body: "\"" + enc + "\" · shift each letter back by " + c.k + ".", opts: [c.w, ...fakes], a: 0 }; }));
  return { score: scoreCards(r, 3, r === 3 ? 10 : 0), note: r + "/3 decoded" }; }
async function agent(){
  await K.okCard("Briefing", "Memorise this", [AGENT.brief], "Go to the meeting ▸", "briefOk");
  const r = await quiz("The meeting", "The contact", AGENT.q.map(q => ({ body: q.t, opts: q.o, a: q.a })));
  if(4 - r >= 2){ const s = K.site("site", 22); K.newArena(s.x, s.z, 10, { ring: true }); const f = K.boss(LOOK.grunt, "The Contact", s.x, s.z + 4, K.lvl(14), .8, "🗡 The Contact");
    api.toast("🗡 Your cover is blown!", "warn"); const res = await K.fight({ foe: f, name: "The Contact", limit: 90, sx: s.x, sz: s.z - 4, fx: s.x, fz: s.z + 4 });
    return { score: res.won ? 62 : 35, note: "Cover blown" + (res.won ? ", but you fought your way out." : ".") }; }
  return { score: scoreCards(r, 4, r === 4 ? 10 : 0), note: r + "/4 answers in cover" };
}

/* ===== 3D trials ===== */
function arenaHere(key, r){ const s = K.site(key || "site", 22); const a = K.newArena(s.x, s.z, r || 12, { ring: true }); K.place(K.player(), s.x, s.z - (r || 12) * .6, 0); return { s, a }; }
function loop(o){ // generic timed 3D trial: o.tick(dt,t,pl) returns undefined | {ok, ...}
  return new Promise(done => {
    let t = 0, over = false; const m = o.meter ? K.meter(o.meter) : null;
    const off = ar.addTick(dt => { if(over || dt === 0) return; t += dt; const pl = K.player(); if(!pl) return; let r; try{ r = o.tick(dt, t, pl, m); }catch(e){ console.warn("[exams2] spec", e); r = { ok: false }; } if(r){ over = true; clean(); done(Object.assign({ t }, r)); } });
    let fd = false; const clean = () => { if(fd) return; fd = true; off(); m && m.remove(); try{ o.clean && o.clean(); }catch(e){} };
    C().cleanups.push(clean);
  });
}
async function sigils(){
  const { s, a } = arenaHere("site", 12); const T = ar.T(), g = a.add(new T.Group()); const on = ar.mat(0x8fc8ff, { basic: 1 }), off = ar.mat(0x2a2a3a), done = ar.mat(0x3ad17a, { basic: 1 });
  const sg = [0, 1, 2, 3].map(i => { const an = i / 4 * Math.PI * 2 + .4, x = s.x + Math.sin(an) * 7, z = s.z + Math.cos(an) * 7; return { x, z, m: ar.mesh(ar.cyl(1.2, 1.2, .08, 16), i ? off : on, x, ar.gy(x, z) + .05, z, g), h: 0 }; });
  const b = K.boss(LOOK.beast, "Raging Summon", s.x, s.z, K.lvl(14) + 2, 2, "🐉 Raging Summon", { speed: 1.2, dmg: 1 });
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: M(), text: "It broke its contract. Lock the four sigils and the seal does the rest.", shot: 0 }], "Seal it ▸");
  let i = 0, downs = 0; const pl0 = K.player(); const lastHp = { v: pl0.hp };
  b.aggro = true; ctxLethal(() => downs++);
  C().probe.goto = () => i < 4 ? sg[i] : null;
  const r = await loop({ meter: "🔏 Sigils", tick: (dt, t, pl, m) => {
    K.vtake(b); if(b.ex2v) b.ex2v.hp = b.ex2v.max;
    const c = sg[i]; if(Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z) < 1.3){ c.h += dt; if(c.h >= 1.5){ c.m.material = done; i++; api.sfx("pickup"); if(i < 4) sg[i].m.material = on; } } else c.h = Math.max(0, c.h - dt);
    m.set((i + (i < 4 ? sg[i].h / 1.5 : 0)) / 4, "🔏 Sigils " + i + "/4 · downs " + downs + "/3");
    if(i >= 4) return { ok: true }; if(downs >= 3) return { ok: false }; if(t > 120) return { ok: false }; } });
  a.dropFoe(b); ctxLethal(null);
  if(r.ok) ar.smoke(s.x, 1, s.z, 30);
  return { score: scoreAction({ ok: r.ok, hpPct: 1 - downs / 3, time: r.t, limit: 120, part: i / 4 }), pass: r.ok ? undefined : false, note: r.ok ? "Sealed in " + r.t.toFixed(0) + "s" : "It tore free." };
}
function ctxLethal(f){ if(C().arena) C().arena.lethalCb = f; }
async function shrine(){
  const { s, a } = arenaHere("site", 10); const lv = K.lvl(14) - 1; const shades = []; let spawnT = 2, hurt = 0;
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: M(), text: "Too little power and the seal fails; too much and it cracks. Keep it in the band. They will try to stop you.", shot: 0 }], "Hold ▸");
  const pl = K.player(); let last = pl.hp;
  C().probe.foes = () => shades.filter(f => !K.down(f));
  const r = await K.holdBar({ label: "⛩ Seal power", zone: [.55, .8], rate: .45, decay: .3, need: 10, limit: 60, onTick: (dt, v) => {
    spawnT -= dt; if(spawnT <= 0 && shades.filter(f => !K.down(f)).length < 3){ spawnT = 5; const an = C().R() * Math.PI * 2, f = K.grunt(s.x + Math.sin(an) * 8, s.z + Math.cos(an) * 8, lv, "👻 Shade", LOOK.grunt); if(f){ f.aggro = true; shades.push(f); } }
    const p2 = K.player(); if(p2.hp < last){ hurt++; } last = p2.hp; } });
  for(const f of shades) if(!f.removed) a.dropFoe(f);
  return { score: scoreAction({ ok: r.ok, hpPct: 1 - Math.min(10, hurt) / 10, time: r.t, limit: 60 }), pass: r.ok ? undefined : false, note: r.ok ? "Seal held" : "The seal failed." };
}
async function targets(){
  const { s, a } = arenaHere("site", 13); const T = ar.T(), g = a.add(new T.Group()), red = ar.mat(0xd83a3a, { basic: 1 }), R = C().R;
  let n = 0, hits = 0, cur = null, life = 0;
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: M(), text: "Twelve targets. They don't wait for you.", shot: 0 }], "Start ▸");
  const spawn = () => { const an = R() * Math.PI * 2, d = 5 + R() * 5; const x = s.x + Math.sin(an) * d, z = s.z + Math.cos(an) * d; const m2 = ar.mesh(ar.cyl(.5, .5, .1, 12), red, x, ar.gy(x, z) + 1.4, z, g); m2.rotation.x = Math.PI / 2; cur = { x, z, m: m2, vx: Math.cos(an) * 1.4, vz: -Math.sin(an) * 1.4 }; n++; life = 3.2; };
  C().probe.target = () => cur;
  const r = await loop({ meter: "🎯 Targets", tick: (dt, t, pl, m) => {
    if(!cur){ if(n >= 12) return { ok: hits >= 8 }; spawn(); }
    cur.x += cur.vx * dt; cur.z += cur.vz * dt; cur.m.position.x = cur.x; cur.m.position.z = cur.z; life -= dt;
    const d = Math.hypot(cur.x - pl.pos.x, cur.z - pl.pos.z), facing = K.inCone(pl.pos.x, pl.pos.z, pl.yaw || 0, cur.x, cur.z, /throw/.test(pl.state || "") ? 16 : 3.2, .45);
    if(/^(light|heavy|throw|attack)/.test(pl.state || "") && facing){ hits++; ar.sparks(cur.x, 1.4, cur.z, 0xffd23a, 8); cur.m.parent && cur.m.parent.remove(cur.m); cur = null; }
    else if(life <= 0){ cur.m.parent && cur.m.parent.remove(cur.m); cur = null; }
    m.set(hits / 12, "🎯 Hits " + hits + "/12 (need 8) · target " + n + "/12"); } });
  return { score: c100(hits >= 8 ? 60 + (hits - 8) * 10 : hits * 6), pass: hits >= 8, note: hits + "/12 hit" };
}
async function weaponsArena(){
  const { s, a } = arenaHere("site", 12); const lv = K.lvl(14), foes = []; let wave = 0, pen = 0, lastCast = false;
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: M(), text: "Steel only. Every jutsu you cast, I take points.", shot: 0 }], "Fight ▸");
  const live = () => foes.filter(f => !K.down(f)); C().probe.foes = live;
  const r = await loop({ meter: "⚔ Waves", tick: (dt, t, pl, m) => {
    if(!live().length){ if(wave >= 3) return { ok: true }; wave++; for(let i = 0; i < 2 + wave; i++){ const an = i / (2 + wave) * Math.PI * 2, f = K.grunt(s.x + Math.sin(an) * 7, s.z + Math.cos(an) * 7, lv, "🗡 Duelist", LOOK.grunt); if(f){ f.aggro = true; foes.push(f); } } }
    const cast = /^(cast|jutsu)/.test(pl.state || ""); if(cast && !lastCast){ pen += 8; api.toast("✋ No jutsu! −8", "warn"); } lastCast = cast;
    m.set(t / 120, "⚔ Wave " + wave + "/3 · left " + live().length + (pen ? " · penalty −" + pen : ""));
    if(t > 120) return { ok: false }; },
    clean: () => { for(const f of foes) if(!f.removed) a.dropFoe(f); } });
  const hp = K.player() ? K.player().hp / K.player().maxHp : 1;
  return { score: scoreAction({ ok: r.ok, hpPct: hp, time: r.t, limit: 120, pen, part: wave / 4 }), pass: r.ok ? undefined : false, note: r.ok ? "Cleared · jutsu penalty " + pen : "Out of time." };
}
async function parryDuel(){
  const { s, a } = arenaHere("site", 11);
  const mk = K.boss(LOOK.master, MASTER.weapons, s.x, s.z + 4, K.lvl(14) + 2, 1.1, "🗡 " + MASTER.weapons, { speed: 1.1, dmg: 1 });
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: MASTER.weapons, text: "Watch the flash. Block in the moment and I'm open.", shot: 0 }], "Draw ▸");
  let flash = 4, win = 0, parries = 0, open = 0, misses = 0;
  C().probe.parry = { get window(){ return win > 0; } };
  const res = await K.fight({ foe: mk, name: MASTER.weapons, limit: 120, sx: s.x, sz: s.z - 4, fx: s.x, fz: s.z + 4, downsAllowed: 1,
    dmgMul: () => open > 0 ? 2 : .7,
    onTick: (dt, t, foes, pl) => { open = Math.max(0, open - dt);
      if(win > 0){ win -= dt; if(/block|guard/.test(pl.state || "")){ win = 0; parries++; open = 3; api.toast("✨ Parry! He's open.", "good"); ar.sparks(mk.pos.x, 1.4, mk.pos.z, 0xffffff, 14); }
        else if(win <= 0){ misses++; pl.hp = Math.max(1, pl.hp - pl.maxHp * .08); } }
      else { flash -= dt; if(flash <= 0){ flash = 4 + C().R() * 2; win = .7; api.toast("⚡ Steel flashes!", "warn"); ar.sparks(mk.pos.x, 1.6, mk.pos.z, 0xfff27a, 8); } } } });
  const score = res.won ? c100(62 + 20 * res.hpPct + 18 * Math.min(1, parries / 5)) : c100(55 * (1 - res.foePct));
  return { score, pass: res.won && K.api.passes(score), note: "Parries " + parries + " · missed " + misses };
}
async function fog(){
  const { s, a } = arenaHere("c", 14); K.nightOn(); const R = C().R, pts = [];
  for(let i = 0; i < 5; i++){ const an = R() * Math.PI * 2, d = 3 + R() * 9; pts.push({ x: s.x + Math.sin(an) * d, z: s.z + Math.cos(an) * d, got: false }); }
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: MASTER.sensor, text: "Close your eyes if it helps. The meter is your chakra sense.", shot: 0 }], "Search ▸");
  C().probe.goto = () => pts.find(p => !p.got) || null;
  const r = await loop({ meter: "📡 Chakra", tick: (dt, t, pl, m) => {
    let best = 1e9; for(const p of pts){ if(p.got) continue; const d = Math.hypot(p.x - pl.pos.x, p.z - pl.pos.z); if(d < 1.6){ p.got = true; api.sfx("pickup"); ar.sparks(p.x, 1, p.z, 0x8fc8ff, 12); } else best = Math.min(best, d); }
    const got = pts.filter(p => p.got).length; m.set(got === 5 ? 1 : clamp(1 - best / 14, 0, 1), "📡 Found " + got + "/5 · " + (got === 5 ? "" : best < 4 ? "very close" : best < 8 ? "warm" : "cold") + " · " + Math.max(0, 120 - t).toFixed(0) + "s");
    if(got === 5) return { ok: true }; if(t > 120) return { ok: false, part: got / 5 }; } });
  K.nightOff();
  return { score: scoreAction({ ok: r.ok, time: r.t, limit: 120, part: r.part }), pass: r.ok ? undefined : false, note: r.ok ? "All five in " + r.t.toFixed(0) + "s" : "The fog kept some." };
}
async function crowd(){
  const { s, a } = arenaHere("b", 13); const R = C().R, people = [];
  for(let i = 0; i < 14; i++){ const c = LOOK.civ[i % 4], an = R() * Math.PI * 2, d = 2 + R() * 9; const m2 = a.model({ body: c[0], hairstyle: c[1], hair: c[2], eyes: "#2b2b33", outfit: c[3] }, s.x + Math.sin(an) * d, s.z + Math.cos(an) * d, an); if(m2) people.push({ m: m2, a: an, sp: .6 + R() * .6 }); }
  const target = people[Math.floor(R() * people.length)]; let flick = 2, tags = 0, wrong = 0, found = false;
  ar.grabKeys(true, []); const tb = ar.holdButton("TAG", "Space"); let was = false;
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: MASTER.sensor, text: "One of them is a shinobi hiding their chakra. When it flickers, you'll see it.", shot: 0 }], "Find them ▸");
  C().probe.goto = () => target ? { x: target.m.root.position.x + .1, z: target.m.root.position.z } : null; C().probe.space = () => true;
  const r = await loop({ meter: "👥 Crowd", tick: (dt, t, pl, m) => {
    for(const p of people){ p.a += (R() - .5) * dt; const q = p.m.root.position; q.x += Math.sin(p.a) * p.sp * dt; q.z += Math.cos(p.a) * p.sp * dt; if(Math.hypot(q.x - s.x, q.z - s.z) > 11) p.a += Math.PI; p.m.root.rotation.y = p.a; p.m.ex2State = "run"; p.m.ex2Speed = 1.2; }
    flick -= dt; if(flick <= 0){ flick = 5; const q = target.m.root.position; ar.sparks(q.x, 1.6, q.z, 0x8fc8ff, 16); }
    const dn = ar.isDown("Space"); if(dn && !was){ tags++; let near = null, nd = 1.9; for(const p of people){ const d = Math.hypot(p.m.root.position.x - pl.pos.x, p.m.root.position.z - pl.pos.z); if(d < nd){ nd = d; near = p; } }
      if(near === target) found = true; else { wrong++; api.toast("✖ Not them.", "warn"); } } was = dn;
    m.set(t / 90, "👥 Wrong tags " + wrong + " · " + Math.max(0, 90 - t).toFixed(0) + "s");
    if(found) return { ok: true }; if(t > 90) return { ok: false }; }, clean: () => { tb.remove(); ar.grabKeys(false); } });
  return { score: scoreAction({ ok: r.ok, time: r.t, limit: 90, pen: wrong * 8 }), pass: r.ok ? undefined : false, note: r.ok ? "Found in " + r.t.toFixed(0) + "s · wrong tags " + wrong : "They slipped away." };
}
async function ambush(){
  const { s, a } = arenaHere("b", 16); const R = C().R; const sx = s.x, sz = s.z - 13, ex = s.x, ez = s.z + 13;
  const amb = [0, 1, 2, 3].map(i => { const f = (i + 1) / 5, side = i % 2 ? 1 : -1; return { x: sx + side * (2.5 + R() * 1.5), z: sz + (ez - sz) * f, state: "hidden" }; });
  const T = ar.T(), g = a.add(new T.Group()); ar.mesh(ar.cyl(.8, .8, 2.5, 8), ar.mat(0x3ad17a, { basic: 1, transparent: true, opacity: .5 }), ex, ar.gy(ex, ez) + 1.25, ez, g);
  K.place(K.player(), sx, sz, 0); ar.grabKeys(true, []); const sb = ar.holdButton("SENSE", "Space"); let was = false, sensed = 0, sprung = 0; const foes = [];
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: MASTER.sensor, text: "Four of my students are hiding along this road. Sense them before they jump you.", shot: 0 }], "Walk ▸");
  C().probe.goto = () => { const h = amb.find(x => x.state === "hidden"); return h ? { x: sx, z: h.z - 5 } : { x: ex, z: ez }; }; C().probe.space = () => amb.some(x => x.state === "hidden" && Math.hypot(x.x - K.player().pos.x, x.z - K.player().pos.z) < 7);
  C().probe.foes = () => foes.filter(f => !K.down(f));
  const r = await loop({ meter: "📡 Senses", tick: (dt, t, pl, m) => {
    const dn = ar.isDown("Space"); let near = 1e9;
    for(const x of amb){ if(x.state !== "hidden") continue; const d = Math.hypot(x.x - pl.pos.x, x.z - pl.pos.z); near = Math.min(near, d);
      if(dn && !was && d < 7){ x.state = "sensed"; sensed++; ar.smoke(x.x, 1, x.z, 10); api.toast("📡 Found one!", "good"); const f = K.grunt(x.x, x.z, K.lvl(14) - 3, "🥷 Student", LOOK.grunt); if(f){ f.aggro = true; foes.push(f); } }
      else if(d < 2.6){ x.state = "sprung"; sprung++; pl.hp = Math.max(1, pl.hp - pl.maxHp * .15); api.toast("💥 Ambushed!", "warn"); const f = K.grunt(x.x, x.z, K.lvl(14), "🥷 Student", LOOK.grunt); if(f){ f.aggro = true; foes.push(f); } } }
    was = dn; const L = foes.filter(f => !K.down(f));
    m.set(near < 1e9 ? clamp(1 - near / 12, 0, 1) : 0, "📡 Sensed " + sensed + " · sprung " + sprung + (L.length ? " · beat them first" : ""));
    if(!L.length && amb.every(x => x.state !== "hidden") && Math.hypot(ex - pl.pos.x, ez - pl.pos.z) < 2.5) return { ok: sprung < 3 };
    if(t > 150) return { ok: false }; }, clean: () => { sb.remove(); ar.grabKeys(false); for(const f of foes) if(!f.removed) a.dropFoe(f); } });
  return { score: r.ok ? c100(64 + 9 * sensed - 6 * sprung) : 40, pass: r.ok ? undefined : false, note: "Sensed " + sensed + "/4 · sprung " + sprung };
}
async function keepAlive(){
  const { s, a } = arenaHere("site", 12); const wm = K.tagged(a.model(LOOK.ally, s.x, s.z, 0), "🩸 Wounded shinobi", "#ff9a9a"); let hp = 70; const foes = [], lv = K.lvl(14) - 2;
  ar.grabKeys(true, []); const hb = ar.holdButton("HEAL", "Space");
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: MASTER.medical, text: "He's bleeding out and they're coming to finish him. Keep him alive for one minute.", shot: 0 }], "Go ▸");
  let spawnT = 3; const live = () => foes.filter(f => !K.down(f));
  C().probe.foes = live; C().probe.goto = () => ({ x: s.x + 1, z: s.z }); C().probe.space = () => hp < 90;
  const bar = K.vsBar("🩸 Wounded", true);
  const r = await loop({ tick: (dt, t, pl) => {
    spawnT -= dt; if(spawnT <= 0){ spawnT = 9; for(let i = 0; i < 2; i++){ const an = C().R() * Math.PI * 2, f = K.grunt(s.x + Math.sin(an) * 10, s.z + Math.cos(an) * 10, lv, "🗡 Raider", LOOK.grunt); if(f) foes.push(f); } }
    hp -= dt * 1.6; hp -= K.foeSeek(live(), dt, { x: s.x, z: s.z }, 6, 1.8);
    if(ar.isDown("Space") && Math.hypot(pl.pos.x - s.x, pl.pos.z - s.z) < 2.6){ hp = Math.min(100, hp + dt * 9); if(pl.chakra !== undefined) pl.chakra = Math.max(0, pl.chakra - dt * 2); }
    bar.set(hp / 100, "🩸 Wounded · " + Math.round(hp) + "% · " + Math.max(0, 60 - t).toFixed(0) + "s");
    if(hp <= 0) return { ok: false }; if(t >= 60) return { ok: true }; }, clean: () => { bar.remove(); hb.remove(); ar.grabKeys(false); for(const f of foes) if(!f.removed) a.dropFoe(f); } });
  return { score: r.ok ? c100(62 + 38 * hp / 100) : 40, pass: r.ok ? undefined : false, note: r.ok ? "He made it (" + Math.round(hp) + "%)" : "You lost him." };
}

async function ceremony(res){
  const s = K.site("site", 22), a = K.newArena(s.x, s.z, 8, { ring: false }), t = track(), T = api.SPEC_TRACKS[t];
  K.tagged(a.model(LOOK.ibuki, s.x - 1.2, s.z + 1.5, Math.PI), "🔏 Master Ibuki"); K.tagged(a.model(LOOK.master, s.x + 1.2, s.z + 1.5, Math.PI), "🎓 " + MASTER[t]);
  K.place(K.player(), s.x, s.z - 1.5, 0);
  const v = C().v; if(!res.replay && v.cos.includes("special_sash") && v.wear.special_sash === undefined) api.setCos(C().p, "special_sash", true);
  await cine({ x: s.x, z: s.z, ux: 0, uz: 1 }, [{ who: MASTER[t], text: (res.replay ? "Another craft mastered. " : "Special Jonin. ") + T.title + ": you earned it.", shot: 0, card: { kick: res.replay ? "CREDENTIAL" : "PROMOTED", name: T.icon + " " + T.title, sub: "Grade " + res.grade } }], "Finish ▸");
}

export const DEF = {
  id: "special", to: 4, name: "The Specialist Trials", proctor: "Master Ibuki", cdKey: "special", failLine: "Craft takes time. Come back when your hands remember.",
  bannerTitle: "🔏 Special Jonin", cos: ["special_sash"],
  stages: [st(0), st(1), st(2)],
  intro, ceremony,
  titles: (g, ctx) => { const T = api.SPEC_TRACKS[ctx.cur.data.track]; return T ? [T.title] : []; },
  preGrant: ctx => { const v = ctx.v, t = ctx.cur.data.track; v.creds = Array.isArray(v.creds) ? v.creds : []; if(t && !v.creds.includes(t)) v.creds.push(t); if(!v.spec) v.spec = t; },
  afterPromote: ctx => { const v = ctx.v, t = ctx.cur.data.track; v.creds = Array.isArray(v.creds) ? v.creds : []; if(t && !v.creds.includes(t)) v.creds.push(t); if(!v.spec) v.spec = t; try{ api.refreshStats && api.refreshStats(); }catch(e){} },
  recExtra: (rec, prev, ctx) => { rec.track = ctx.cur.data.track; }
};
export const _test = K._test;
