/* ============================================================
   Shinobi Legacy: Remastered - Mystic Marks unlock encounters (up12)
   Lazy loaded by marks.js (same ?v=) the first time the open world
   is on. Owns the four unlock paths; marks.js owns ownership.
   Every unlock goes through A.discover(id, method), which refuses
   a second unlock of the same mark (no farming).
     crimson : hidden location  (a still pond, only at dusk)
     void    : rare world event (a night sky tear, rolled with pity)
     verdant : secret NPC       (a dawn wanderer who tests the wounded)
     binding : trial + achievement combination (the ring of nine stones)
   Locations are packed so they don't sit in plain text.
   ============================================================ */
const W = (typeof window !== "undefined") ? window : globalThis;
let A = null;

/* base36(x+4000).base36(z+4000) */
const unpack = s => { const [a, b] = s.split("."); return { x: parseInt(a, 36) - 4000, z: parseInt(b, 36) - 4000 }; };
export const XCFG = {
  buildR: 150, dropR: 190,
  dusk: [.70, .80], dawn: [.20, .30],
  crimson: { at: "4z6.qe", talkR: 2.8, sitSec: 10, moveR: 1.6, minLevel: 15, minMaxChakra: 600, retrySec: 20 },
  void: { minLevel: 40, rollEverySec: 90, chance: .04, pityStep: .02, pityMax: .5, gapMin: 20, lifeSec: 150, nearMin: 45, nearMax: 85,
          talkR: 3.2, holdSec: 15, ringR: 6, drainFrac: .03, pulseEvery: 3, pulseHpFrac: .03, floorFrac: .15, pityAfterFail: .2 },
  verdant: { at: "354.4f2", talkR: 2.6, minLevel: 30, minBoss: 12, minMissions: 20, hpFrac: .4, staySec: 12, stayR: 4, healFrac: .06 },
  binding: { at: "12w.3pc", humR: 40, talkR: 2.5, minLevel: 50, minBoss: 30, minMissions: 40,
             villages: ["leaf", "sand", "mist", "cloud", "stone"], ringR: 7, limitSec: 45, needSec: 20, band: [.4, .6], retrySec: 60 }
};
export const st = { sites: {}, trial: null, tear: null, inVillage: false, rollAcc: 0, humShown: false, prof: null, off: null, ui: null, retry: {} };

/* ---------- helpers ---------- */
const now = () => A.now(), wall = () => A.wall();
function prof(){ return A.profile(); }
function game(){ return A.game(); }
function U(p, id){ const m = A.mm(p); if(!m) return {}; return m.u[id] || (m.u[id] = {}); }
function tod(){ const g = game(); const t = g && isFinite(g.time) ? g.time : (prof() && prof().time) || .32; return ((t % 1) + 1) % 1; }
const inWin = (t, w) => t >= w[0] && t < w[1];
function isNight(){ const g = game(); if(g && isFinite(g.night) && g.night > 0) return g.night > .6; const t = tod(); return t < .2 || t > .82; }
function groundY(x, z){ try{ if(W.__SL2groundFn) return W.__SL2groundFn(x, z); const c = A.ctx(); return c && c.groundAt ? c.groundAt(x, z) : 0; }catch(e){ return 0; } }
function wet(x, z){ try{ const c = A.ctx(), T = c && c.TER; return !!(T && ((T.inRiver && T.inRiver(x, z)) || (isFinite(T.WATER_Y) && groundY(x, z) < T.WATER_Y + .3))); }catch(e){ return false; } }
function T3(){ const c = A.ctx(); return c && c.T3 || null; }
function say(text){ A.toast(text); }
function dist(pl, c){ return Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z); }
function missions(p){ return (p && p.missions && Array.isArray(p.missions.done)) ? p.missions.done.length : 0; }
function seenVillages(p){ const m = A.mm(p); return m ? m.seen.v : []; }
function addVillage(v){ const p = prof(); if(!p || !v) return; const s = seenVillages(p); if(!s.includes(v)){ s.push(String(v)); A.save(); } }

/* ---------- requirement checks (pure, testable; return "" when met) ---------- */
export function checkCrimson(p, pl){
  const C = XCFG.crimson;
  if(A.isDiscovered("crimson", p)) return "done";
  if(st.trial) return "busy";
  if(!pl || pl.dead) return "env";
  if(!inWin(tod(), XCFG.dusk)) return "time";
  if((p.level || 0) < C.minLevel) return "level";
  if((pl.maxChakra || 0) < C.minMaxChakra) return "maxChakra";
  if(st.retry.crimson && now() < st.retry.crimson) return "retry";
  return "";
}
export function checkVoidRoll(p, pl){
  const C = XCFG.void;
  if(A.isDiscovered("void", p)) return "done";
  if(st.tear) return "tear";
  if(!pl || pl.dead) return "env";
  if((p.level || 0) < C.minLevel) return "level";
  if(!isNight()) return "time";
  if(st.inVillage) return "village";
  const g = game(); if(g && g.boss) return "boss";
  const u = U(p, "void"); if(u.last && wall() - u.last < C.gapMin * 60000) return "gap";
  return "";
}
export function checkVerdant(p, pl){
  const C = XCFG.verdant;
  if(A.isDiscovered("verdant", p)) return "done";
  if(st.trial) return "busy";
  if(!pl || pl.dead) return "env";
  if((p.level || 0) < C.minLevel) return "level";
  if((p.bossKills || 0) < C.minBoss) return "boss";
  if(missions(p) < C.minMissions) return "missions";
  if((pl.hp || 0) > (pl.maxHp || 1) * C.hpFrac) return "hp";
  return "";
}
export function checkBinding(p, pl){
  const C = XCFG.binding;
  if(A.isDiscovered("binding", p)) return "done";
  if(st.trial) return "busy";
  if(!pl || pl.dead) return "env";
  const miss = bindingMissing(p);
  if(miss.length) return miss[0];
  if(st.retry.binding && now() < st.retry.binding) return "retry";
  return "";
}
export function bindingMissing(p){
  const C = XCFG.binding, out = [];
  if((p.level || 0) < C.minLevel) out.push("level");
  if((p.bossKills || 0) < C.minBoss) out.push("boss");
  if(missions(p) < C.minMissions) out.push("missions");
  const seen = seenVillages(p); if(!C.villages.every(v => seen.includes(v))) out.push("villages");
  return out;
}

/* ---------- site meshes ---------- */
function disposeRoot(root){
  try{ root.traverse(o => { if(o.isMesh || o.isSprite){ o.geometry && o.geometry.dispose(); const m = o.material; if(m){ m.map && m.map.dispose && m.map.dispose(); m.dispose && m.dispose(); } } }); root.parent && root.parent.remove(root); }catch(e){}
}
function buildCrimson(g, c){
  const T = T3(); if(!T) return null;
  const root = new T.Group(); root.name = "mkCrimson";
  const pond = new T.Mesh(new T.CircleGeometry(2.3, 28), new T.MeshBasicMaterial({ color: 0x3a0a12, transparent: true, opacity: .85 }));
  pond.rotation.x = -Math.PI / 2; pond.position.y = .04; root.add(pond);
  const rim = new T.Mesh(new T.RingGeometry(2.25, 2.6, 28), new T.MeshToonMaterial ? new T.MeshToonMaterial({ color: 0x6b6258 }) : new T.MeshBasicMaterial({ color: 0x6b6258 }));
  rim.rotation.x = -Math.PI / 2; rim.position.y = .03; root.add(rim);
  const petals = new T.Group(); petals.position.y = .12; root.add(petals);
  const pm = new T.MeshBasicMaterial({ color: 0xff4d6a, transparent: true, opacity: .9, side: T.DoubleSide });
  for(let i = 0; i < 6; i++){ const p = new T.Mesh(new T.PlaneGeometry(.3, .55), pm); const piv = new T.Group(); piv.rotation.y = i / 6 * Math.PI * 2; p.position.set(0, .25, .08); piv.add(p); petals.add(piv); }
  const glow = new T.Mesh(new T.SphereGeometry(.18, 10, 8), new T.MeshBasicMaterial({ color: 0xffb3a6, transparent: true, opacity: 0, blending: T.AdditiveBlending }));
  glow.position.y = .3; root.add(glow);
  root.position.set(c.x, groundY(c.x, c.z), c.z);
  g.scene.add(root);
  return { root, petals, glow, c, open: 0 };
}
function tickCrimson(S, dt){
  const want = inWin(tod(), XCFG.dusk) && !A.isDiscovered("crimson", prof()) ? 1 : 0;
  S.open += (want - S.open) * Math.min(1, dt * 1.5);
  S.petals.children.forEach(piv => { piv.children[0].rotation.x = -.15 - S.open * 1.05; });
  S.glow.material.opacity = S.open * (.55 + .25 * Math.sin(now() / 400));
}
function buildVerdant(g, c){
  const T = T3(); if(!T) return null;
  let model = null;
  try{ if(W.__SL2buildChar) model = W.__SL2buildChar({ body: "male", hairstyle: "long", hair: "#dcdcd2", outfit: "#3e5a3a", skin: "#d6b08a", headband: "none", eyes: "#4a3a22" }, { npc: true }); }catch(e){ model = null; }
  const root = model && model.root ? model.root : (() => { const r = new T.Group(); const b = new T.Mesh(new T.CylinderGeometry(.3, .35, 1.6, 10), new T.MeshBasicMaterial({ color: 0x3e5a3a })); b.position.y = .8; r.add(b); return r; })();
  root.name = "mkVerdant";
  const staff = new T.Mesh(new T.CylinderGeometry(.035, .04, 1.9, 6), new T.MeshBasicMaterial({ color: 0x6a4a2a })); staff.position.set(.45, .95, .1); root.add(staff);
  const leaf = new T.Mesh(new T.SphereGeometry(.1, 8, 6), new T.MeshBasicMaterial({ color: 0x6dff8e, transparent: true, opacity: .8, blending: T.AdditiveBlending })); leaf.position.set(.45, 1.95, .1); root.add(leaf);
  root.position.set(c.x, groundY(c.x, c.z), c.z); root.rotation.y = Math.PI * .8;
  g.scene.add(root);
  return { root, model, leaf, c, vis: 0 };
}
function verdantPresent(){ return inWin(tod(), XCFG.dawn) || (st.trial && st.trial.kind === "verdant"); }
function tickVerdant(S, dt){
  const on = verdantPresent() && !A.isDiscovered("verdant", prof());
  S.root.visible = on;
  if(on){ S.leaf.material.opacity = .55 + .35 * Math.sin(now() / 300); try{ S.model && S.model.animate && S.model.animate(dt, { state: "idle", t: now() / 1000 }); }catch(e){} }
}
function buildBinding(g, c){
  const T = T3(); if(!T) return null;
  const root = new T.Group(); root.name = "mkBinding";
  const stoneM = new T.MeshBasicMaterial({ color: 0x77736a });
  const stones = [];
  for(let i = 0; i < 9; i++){
    const a = i / 9 * Math.PI * 2, s = new T.Mesh(new T.BoxGeometry(.6, 1.6 + (i % 3) * .3, .5), stoneM);
    s.position.set(Math.cos(a) * XCFG.binding.ringR, .8, Math.sin(a) * XCFG.binding.ringR); s.rotation.y = -a; root.add(s); stones.push(s);
  }
  const seal = new T.Mesh(new T.RingGeometry(1.2, 1.5, 36), new T.MeshBasicMaterial({ color: 0xe8c36a, transparent: true, opacity: 0, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false }));
  seal.rotation.x = -Math.PI / 2; seal.position.y = .06; root.add(seal);
  const ring = new T.Mesh(new T.RingGeometry(XCFG.binding.ringR - .25, XCFG.binding.ringR, 64), new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .05; root.add(ring);
  root.position.set(c.x, groundY(c.x, c.z), c.z);
  g.scene.add(root);
  return { root, seal, ring, stones, c };
}
function tickBinding(S, dt){
  const p = prof(); const ready = !A.isDiscovered("binding", p) && bindingMissing(p).length === 0;
  S.seal.material.opacity = ready ? .5 + .3 * Math.sin(now() / 500) : 0; S.seal.rotation.z += dt * .4;
  S.ring.material.opacity = st.trial && st.trial.kind === "binding" ? .55 : 0;
}
const SITES = {
  crimson: { c: () => unpack(XCFG.crimson.at), build: buildCrimson, tick: tickCrimson },
  verdant: { c: () => unpack(XCFG.verdant.at), build: buildVerdant, tick: tickVerdant },
  binding: { c: () => unpack(XCFG.binding.at), build: buildBinding, tick: tickBinding }
};
function unbuildAll(){ for(const k of Object.keys(st.sites)){ disposeRoot(st.sites[k].root); delete st.sites[k]; } if(st.tear){ disposeRoot(st.tear.root); st.tear = null; } }
function siteTick(dt, g, pl){
  for(const [id, D] of Object.entries(SITES)){
    const c = D.c(), d = dist(pl, c), S = st.sites[id];
    if(S && (d > XCFG.dropR || S.scene !== g.scene || A.isDiscovered(id, prof()))){ disposeRoot(S.root); delete st.sites[id]; continue; }
    if(!S && d < XCFG.buildR && !A.isDiscovered(id, prof())){ const n = D.build(g, c); if(n){ n.scene = g.scene; st.sites[id] = n; D.tick(n, 0); } continue; }
    if(S) D.tick(S, dt);
  }
}

/* ---------- interaction ---------- */
const TG = {
  crimson: { type: "npc", amb: 1, label: "Sit beside the still pond", touchLabel: "Sit", npc: { onTalk: () => safe(talkCrimson) } },
  verdant: { type: "npc", amb: 1, label: "Speak with the old wanderer", touchLabel: "Speak", npc: { onTalk: () => safe(talkVerdant) } },
  binding: { type: "npc", amb: 1, label: "Lay a hand on the ninth stone", touchLabel: "Touch", npc: { onTalk: () => safe(talkBinding) } },
  void: { type: "npc", amb: 1, label: "Reach into the tear", touchLabel: "Reach", npc: { onTalk: () => safe(talkVoid) } }
};
function safe(f){ try{ return f(); }catch(e){ console.warn("mkx", e); } }
export function interactTarget(pl){
  if(!pl || pl.dead || st.trial) return null;
  const p = prof(); if(!p) return null;
  const S1 = st.sites.crimson; if(S1 && dist(pl, S1.c) < XCFG.crimson.talkR && !A.isDiscovered("crimson", p)) return TG.crimson;
  const S2 = st.sites.verdant; if(S2 && S2.root.visible && dist(pl, S2.c) < XCFG.verdant.talkR) return TG.verdant;
  const S3 = st.sites.binding; if(S3 && dist(pl, S3.c) < XCFG.binding.talkR && !A.isDiscovered("binding", p) && bindingMissing(p).length === 0) return TG.binding;
  if(st.tear && dist(pl, st.tear.c) < XCFG.void.talkR) return TG.void;
  return null;
}
export function talkCrimson(){
  const p = prof(), pl = game() && game().player, why = checkCrimson(p, pl);
  const lines = { done: "The pond is only water now.", time: "Dark water, perfectly still. Nothing moves in it.", level: "The water shows your reflection, nothing more.",
    maxChakra: "Something below the surface stirs, then sinks. Your chakra is too shallow to reach it.", retry: "The ripples haven't settled yet." };
  if(lines[why]){ say(lines[why]); return why; }
  if(why) return why;
  st.trial = { kind: "crimson", t: 0, x: pl.pos.x, z: pl.pos.z, hp: pl.hp };
  say("You sit. The lotus opens. Be still and let your chakra pour into the water.");
  return "";
}
export function talkVerdant(){
  const p = prof(), pl = game() && game().player, why = checkVerdant(p, pl);
  const lines = { done: "", level: "\u201cYou are young yet. Walk further, child.\u201d", boss: "\u201cYou have not faced enough that could end you.\u201d",
    missions: "\u201cHelp more people first. Then come back.\u201d", hp: "\u201cYou are whole. I only tend the wounded.\u201d" };
  if(lines[why]){ say(lines[why]); return why; }
  if(why) return why;
  st.trial = { kind: "verdant", t: 0, c: st.sites.verdant.c, hp: pl.hp };
  say("\u201cStay by me. Don't let anything strike you, and let it close.\u201d");
  return "";
}
export function talkBinding(){
  const p = prof(), pl = game() && game().player, why = checkBinding(p, pl);
  if(why === "retry"){ say("The seal still hums from your last attempt."); return why; }
  if(why){ return why; }
  st.trial = { kind: "binding", t: 0, held: 0, c: st.sites.binding.c };
  say("The nine stones wake. Hold your chakra inside the band, and stay in the ring.");
  return "";
}
export function talkVoid(){
  const p = prof(), pl = game() && game().player;
  if(!st.tear || A.isDiscovered("void", p) || !pl || pl.dead || st.trial) return "env";
  st.trial = { kind: "void", t: 0, c: st.tear.c, pulse: XCFG.void.pulseEvery };
  say("The tear pulls at you. Hold on.");
  return "";
}

/* ---------- trials ---------- */
function endTrial(ok, text){
  const T = st.trial; if(!T) return; st.trial = null; ui(null);
  if(text) say(text);
  if(!ok){
    if(T.kind === "crimson") st.retry.crimson = now() + XCFG.crimson.retrySec * 1000;
    if(T.kind === "binding") st.retry.binding = now() + XCFG.binding.retrySec * 1000;
    if(T.kind === "void"){ const p = prof(); if(p){ const u = U(p, "void"); u.p = Math.min(XCFG.void.pityMax, Math.max(u.p || 0, XCFG.void.pityAfterFail)); A.save(); } }
    return;
  }
  A.discover(T.kind, A.REG[T.kind].unlock.method);
  if(T.kind === "void" && st.tear){ disposeRoot(st.tear.root); st.tear = null; }
}
export function tickTrial(dt){
  const T = st.trial; if(!T) return;
  const g = game(), pl = g && g.player;
  if(!pl || pl.dead) return endTrial(false, "Your focus broke.");
  T.t += dt;
  if(T.kind === "crimson"){
    const C = XCFG.crimson;
    if(Math.hypot(pl.pos.x - T.x, pl.pos.z - T.z) > C.moveR) return endTrial(false, "You moved. The lotus closes.");
    if(pl.hp < T.hp - .01) return endTrial(false, "Pain breaks your stillness.");
    ui("Stillness " + Math.min(C.sitSec, T.t).toFixed(1) + " / " + C.sitSec + "s", T.t / C.sitSec, "#ff3b55");
    if(T.t >= C.sitSec) endTrial(true, "The water turns red and rises into your arm.");
  } else if(T.kind === "verdant"){
    const C = XCFG.verdant;
    if(dist(pl, T.c) > C.stayR) return endTrial(false, "\u201cYou left. Come back when you're ready to stay.\u201d");
    if(pl.hp < T.hp - .01) return endTrial(false, "\u201cYou let it strike you. Again, another dawn.\u201d");
    pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * C.healFrac * dt); T.hp = pl.hp;
    ui("Mending " + Math.min(C.staySec, T.t).toFixed(1) + " / " + C.staySec + "s", T.t / C.staySec, "#47d872");
    if(T.t >= C.staySec) endTrial(true, "\u201cIt grows in you now. Tend others with it.\u201d The wanderer is gone.");
  } else if(T.kind === "binding"){
    const C = XCFG.binding, mx = pl.maxChakra || 1, f = (pl.chakra || 0) / mx;
    if(dist(pl, T.c) > C.ringR) return endTrial(false, "You left the ring. The stones fall quiet.");
    if(f >= C.band[0] && f <= C.band[1]) T.held += dt;
    ui("Hold chakra at " + Math.round(C.band[0] * 100) + " to " + Math.round(C.band[1] * 100) + "% \u00b7 now " + Math.round(f * 100) + "% \u00b7 " + T.held.toFixed(1) + " / " + C.needSec + "s \u00b7 " + Math.max(0, Math.ceil(C.limitSec - T.t)) + "s left", T.held / C.needSec, "#f0c868");
    if(T.held >= C.needSec) return endTrial(true, "The ninth stone locks. The seal script crawls up your arm.");
    if(T.t >= C.limitSec) return endTrial(false, "The stones grow cold. Your flow wasn't steady enough.");
  } else if(T.kind === "void"){
    const C = XCFG.void, mx = pl.maxChakra || 1;
    if(dist(pl, T.c) > C.ringR) return endTrial(false, "You let go. The tear starts to close.");
    pl.chakra = Math.max(0, (pl.chakra || 0) - mx * C.drainFrac * dt);
    if(pl.chakra < mx * C.floorFrac) return endTrial(false, "The void drank you dry. You fall back.");
    T.pulse -= dt;
    if(T.pulse <= 0){ T.pulse = C.pulseEvery; pl.hp = Math.max(1, pl.hp - pl.maxHp * C.pulseHpFrac); try{ g.shake && g.shake(.2); }catch(e){} }
    ui("Hold on " + Math.min(C.holdSec, T.t).toFixed(1) + " / " + C.holdSec + "s", T.t / C.holdSec, "#8a4dff");
    if(T.t >= C.holdSec) endTrial(true, "The tear folds into your chest.");
  }
}

/* ---------- the rare event: a tear in the night sky ---------- */
export function rollVoid(dt, pl){
  const p = prof(), C = XCFG.void;
  if(checkVoidRoll(p, pl)){ return false; }
  st.rollAcc += dt;
  if(st.rollAcc < C.rollEverySec) return false;
  st.rollAcc = 0;
  const u = U(p, "void"), chance = C.chance + (u.p || 0);
  const hit = (W.__mkRand || Math.random)() < chance;
  if(!hit){ u.p = Math.min(C.pityMax, (u.p || 0) + C.pityStep); A.save(); return false; }
  return spawnTear(pl);
}
export function spawnTear(pl){
  const C = XCFG.void, g = game(); if(!g || !g.scene || !pl) return false;
  let c = null;
  for(let i = 0; i < 10 && !c; i++){
    const a = Math.random() * Math.PI * 2, r = C.nearMin + Math.random() * (C.nearMax - C.nearMin);
    const x = pl.pos.x + Math.cos(a) * r, z = pl.pos.z + Math.sin(a) * r;
    if(!wet(x, z)) c = { x, z };
  }
  if(!c) return false;
  const p = prof(), u = U(p, "void"); u.last = wall(); u.p = 0; u.n = (u.n || 0) + 1; A.save();
  const T = T3(); if(!T) return false;
  const root = new T.Group(); root.name = "mkTear";
  const y = groundY(c.x, c.z);
  const beam = new T.Mesh(new T.CylinderGeometry(.25, .6, 80, 10, 1, true), new T.MeshBasicMaterial({ color: 0x6a2bd8, transparent: true, opacity: .35, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  beam.position.y = 40; root.add(beam);
  const hole = new T.Mesh(new T.CircleGeometry(1.4, 32), new T.MeshBasicMaterial({ color: 0x05010a, transparent: true, opacity: .95, side: T.DoubleSide }));
  hole.position.y = 1.6; root.add(hole);
  const rim = new T.Mesh(new T.TorusGeometry(1.45, .08, 8, 40), new T.MeshBasicMaterial({ color: 0x8a4dff, transparent: true, opacity: .9, blending: T.AdditiveBlending }));
  rim.position.y = 1.6; root.add(rim);
  root.position.set(c.x, y, c.z); g.scene.add(root);
  st.tear = { root, hole, rim, beam, c, until: now() + C.lifeSec * 1000, scene: g.scene };
  say("The night sky tears open nearby. A violet light falls to the ground.");
  try{ A.sound("void", true); }catch(e){}
  return true;
}
function tickTear(dt, g, pl){
  const R = st.tear; if(!R) return;
  const busy = st.trial && st.trial.kind === "void";
  if(R.scene !== g.scene || (!busy && (now() > R.until || !isNight()))){ disposeRoot(R.root); st.tear = null; return; }
  R.rim.rotation.z += dt * 2; R.hole.lookAt && pl && R.hole.lookAt(pl.pos.x, R.root.position.y + 1.6, pl.pos.z); R.rim.quaternion && R.rim.quaternion.copy(R.hole.quaternion);
  R.beam.material.opacity = .25 + .12 * Math.sin(now() / 250);
}

/* ---------- trial UI ---------- */
function ui(text, frac, col){
  if(!W.document || !document.body) return;
  let e = document.getElementById("mkTrial");
  if(text == null){ if(e) e.style.display = "none"; return; }
  if(!e){ e = document.createElement("div"); e.id = "mkTrial"; e.innerHTML = '<span></span><i></i>'; document.body.appendChild(e); }
  e.style.display = "block";
  e.firstChild.textContent = text;
  e.lastChild.style.width = Math.round(Math.max(0, Math.min(1, frac || 0)) * 100) + "%";
  e.lastChild.style.background = col || "#fff";
}

/* ---------- per frame (called by marks.js only in the Shinobi open world) ---------- */
export function tick(dt){
  const g = game(), pl = g && g.player, p = prof();
  if(p !== st.prof){ if(st.trial) endTrial(false); unbuildAll(); st.prof = p; st.rollAcc = 0; st.humShown = false; if(p && p.at) addVillage(p.at); }
  if(!g || !g.scene || !pl || !p || !A.openWorldOn() || A.bleachOn()){ if(st.trial) endTrial(false); if(Object.keys(st.sites).length || st.tear) unbuildAll(); return; }
  if(g.villageId) addVillage(g.villageId);
  siteTick(dt, g, pl);
  tickTear(dt, g, pl);
  tickTrial(dt);
  if(!st.trial) rollVoid(dt, pl);
  const B = st.sites.binding;
  if(B && !A.isDiscovered("binding", p)){
    const d = dist(pl, B.c), miss = bindingMissing(p);
    if(d < XCFG.binding.humR && miss.length === 1 && st.humShown !== miss[0]){ st.humShown = miss[0]; say("The nine stones hum faintly, as if they're waiting for more of you."); }
    if(d > XCFG.binding.humR * 2) st.humShown = false;
  }
}
export function init(api){
  A = api;
  try{ const c = A.ctx(); if(c && c.bus && c.bus.on) st.off = c.bus.on("owRegion", e => { st.inVillage = !!(e && e.village); if(e && e.village) addVillage(e.village); }); }catch(e){}
  return { tick, interactTarget, st, XCFG, talkCrimson, talkVerdant, talkBinding, talkVoid, spawnTear, rollVoid, checkCrimson, checkVoidRoll, checkVerdant, checkBinding, bindingMissing, unbuildAll, endTrial };
}
