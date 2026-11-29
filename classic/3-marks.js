/* ============================================================
   Shinobi Legacy: Remastered - MYSTIC MARKS (up12)
   Rare permanent marks. One equipped at a time; activate it for
   a temporary, capped set of modifiers, a mark on the body, an
   aura and a sound. Deactivation removes every modifier at once.

   AUTHORITY: this module is the single source of truth for mark
   ownership, unlocks, equip state and buff math. The game has no
   server (saves are localStorage), so:
   - modifiers are never written into the profile or base stats;
     the game's stat function (Oo) asks statMod() every time it
     recomputes, so turning a mark off is just a recompute and
     restores the exact base values,
   - discovery goes only through discover(), which is idempotent
     and signs each entry (cheap integrity hash, see sig()); an
     entry whose signature doesn't match is ignored,
   - toggles are rate limited and state machined here, so key
     spam or UI spam can never stack anything.
   A modified client can still cheat locally; without a server
   that can't be prevented.
   Every tunable is in CFG / REGISTRY. Unlock encounters live in
   mkx.js, lazy loaded with this module's ?v=.
   ============================================================ */
const W = (typeof window !== "undefined") ? window : globalThis;
const now = () => (W.performance && performance.now) ? performance.now() : Date.now();
const wall = () => Date.now();

/* ---------- configuration ---------- */
export const CFG = {
  toggleLockMs: 900,       // minimum gap between two accepted toggles
  animInMs: 650,           // activation animation; buffs apply when it ends
  animOutMs: 550,          // deactivation fade
  // hard caps on what a mark may ever add (fractions unless noted). No stacking: one mark at a time,
  // and every value is clamped here before it touches a stat.
  caps: {
    maxChakra: .35, chakraRegen: .6, chakraEff: .25, maxHp: .30, maxStamina: .4, staminaRegen: .6,
    speed: .08, jutsuDmg: .25, cdr: .15, control: .15, pressure: .3, pressureRes: .4, disruptRes: .5,
    defense: .08, recovery: .006, oocRecovery: .03, jutsuCost: .5
  },
  floor: -.5,               // no negative modifier below -50%
  armorCeil: .6,            // marks never push armor past this (game's own buff ceiling)
  pvpScale: .5,             // buffs are halved in a duel
  lowChakraFrac: .2,        // "depleted" threshold for lowChakraScale
  oocDelayMs: 6000,         // out of combat after this long without losing HP
  remote: { refreshMs: 10000, lifeMs: 26000, max: 12 },
  saveVer: 1,
  ui: { whispers: true }
};

/* ---------- registry (future ready: stages, evolution, abilities, hooks) ---------- */
// buffs: applied while active (scaled by effect scale). malus: applied while active (not scaled).
// dr: drawbacks. Any field may be absent. Keys: see CFG.caps.
export const REGISTRY = [
  { id: "crimson", code: 1, listed: true, name: "Crimson Mark", glyph: "\u611b", title: "Chakra Reservoir",
    color: 0xff2a4a, color2: 0xffb3a6, css: "#ff3b55", part: "armL",
    desc: "A heart-red seal that turns the body into a deep well of chakra.",
    whisper: "A heart of stillness, far from any road, opens at dusk.",
    unlock: { method: "location" },
    buffs: { maxChakra: .30, chakraRegen: .45, chakraEff: .12 },
    dr: { cost: { flat: 25 }, maxSec: 90, cooldownSec: 35, exhaust: { sec: 20, mods: { chakraRegen: -.25 } } },
    fx: { ring: 0xff2a4a, particle: 0xff4d6a, particle2: 0xffd0c8, blend: "add" },
    stages: [{ n: 1, name: "Awakened" }], evolve: null, abilities: [], hooks: {} },
  { id: "void", code: 2, listed: true, name: "Void Mark", glyph: "\u7121", title: "Power Surge",
    color: 0x6a2bd8, color2: 0x120720, css: "#8a4dff", part: "torso",
    desc: "A hole in the chest's light. Jutsu hit far harder and press down on foes, at a steep chakra price.",
    whisper: "Some nights, the sky forgets to close.",
    unlock: { method: "event" },
    buffs: { jutsuDmg: .22, pressure: .3 },
    malus: { jutsuCost: .30 },
    dr: { cost: { maxFrac: .12 }, drainFrac: .012, maxSec: 45, lowChakraScale: .5, strainSec: 45,
          overuse: { hpFrac: .10, cooldownSec: 90 }, cooldownSec: 40, exhaust: { sec: 25, mods: { speed: -.12, chakraRegen: -.3 } } },
    fx: { ring: 0x2a0a4a, particle: 0x5a1fb0, particle2: 0x05010a, blend: "normal" },
    stages: [{ n: 1, name: "Awakened" }], evolve: null, abilities: [], hooks: {} },
  { id: "verdant", code: 3, listed: true, name: "Verdant Mark", glyph: "\u7da0", title: "Vitality",
    color: 0x3fd46a, color2: 0xc8ffd0, css: "#47d872", part: "back",
    desc: "Living vines of chakra across the back. More health, faster stamina, and wounds close between fights.",
    whisper: "One who tends the wounded walks only at first light.",
    unlock: { method: "npc" },
    buffs: { maxHp: .25, maxStamina: .2, staminaRegen: .5, defense: .04, recovery: .004, oocRecovery: .02 },
    malus: { jutsuDmg: -.06 },
    dr: { cost: { flat: 20 }, maxSec: 120, cooldownSec: 60 },
    fx: { ring: 0x3fd46a, particle: 0x6dff8e, particle2: 0xe0ffd8, blend: "add" },
    stages: [{ n: 1, name: "Awakened" }], evolve: null, abilities: [], hooks: {} },
  { id: "binding", code: 4, listed: true, name: "Binding Mark", glyph: "\u7e1b", title: "Focus",
    color: 0xe8c36a, color2: 0xfff4cf, css: "#f0c868", part: "armR",
    desc: "Seal script that locks the chakra network tight: finer control, quicker recovery between jutsu, and a steady flow nothing can shake.",
    whisper: "Only the proven may stand inside the ring of nine.",
    unlock: { method: "trial" },
    buffs: { control: .15, cdr: .10, disruptRes: .5, pressureRes: .3 },
    dr: { cost: { flat: 30 }, drainFrac: .004, endBelowFrac: .05, cooldownSec: 20, exhaust: { sec: 10, mods: { cdr: -.05 } } },
    fx: { ring: 0xe8c36a, particle: 0xffe08a, particle2: 0xffffff, blend: "add" },
    stages: [{ n: 1, name: "Awakened" }], evolve: null, abilities: [], hooks: {} }
];
const REG = Object.fromEntries(REGISTRY.map(m => [m.id, m]));
export const LABELS = {
  maxChakra: "max chakra", chakraRegen: "chakra regen", chakraEff: "jutsu chakra cost", maxHp: "max health",
  maxStamina: "max stamina", staminaRegen: "stamina recovery", speed: "movement", jutsuDmg: "jutsu damage",
  cdr: "cooldowns", control: "chakra control", pressure: "chakra pressure", pressureRes: "pressure resistance",
  disruptRes: "disruption resistance", defense: "damage taken", recovery: "health regen", oocRecovery: "recovery between fights",
  jutsuCost: "jutsu chakra cost"
};

/* ---------- state ---------- */
const S = {
  attached: false, timer: 0, frame: 0, lastT: 0,
  prof: null, player: null, game: null, scene: null,
  phase: "idle",           // idle | in | on | out
  phaseT: 0, activeId: null, onSince: 0, lastToggle: -1e9,
  scale: 1, strain: 0, lastHp: 0, lastHurt: 0, needRefresh: false, drainAcc: 0,
  vis: null, remote: new Map(), mpWrapped: null, mpLast: "", mpT: 0,
  hudT: 0, menuSig: "", ext: null, extLoading: false, extT: 0, cssDone: false,
  keyBound: false, perf: { tickMs: 0, frames: 0 }
};

/* ---------- helpers ---------- */
function ctx(){ try{ return W.__SL2cctx ? W.__SL2cctx() : null; }catch(e){ return null; } }
let _c = null, _cT = -1e9;
function ctxC(){ const t = now(); if(!_c || t - _cT > 2000){ _c = ctx(); _cT = t; } return _c; }
function toast(text, kind){ try{ const c = ctxC(); if(c && c.bus) c.bus.emit("toast", { text: String(text), kind: kind || "" }); else (W.__mkToasts ||= []).push(String(text)); }catch(e){} }
function bleachOn(){ try{ return !!(W.document && document.body && document.body.classList.contains("bwOn")); }catch(e){ return false; } }
function openWorldOn(){ try{ const c = ctxC(), T = c && c.TER; return !!(T && T.OW && T.OW.on); }catch(e){ return false; } }
function isMobile(){ try{ return !!(W.SL && W.SL.isTouch); }catch(e){ return false; } }
function profile(){ return W.SL && W.SL.profile || null; }
function game(){ return W.SL && W.SL.game || null; }
function clampV(k, v){ const c = CFG.caps[k]; if(!isFinite(v)) return 0; if(c != null && v > c) v = c; if(v < CFG.floor) v = CFG.floor; return v; }
function inDuel(){ try{ const g = game(); return !!(g && g.mp && g.mp.duel); }catch(e){ return false; } }
function save(){ try{ W.__SL2saveProfile && W.__SL2saveProfile(); }catch(e){} }

/* integrity: FNV-1a over the entry and the profile's creation time. Cheap tamper check for hand-edited saves. */
const SALT = "mk\u00b7sl\u00b7up12";
export function sig(prof, id, e){
  const s = [id, e && e.at, e && e.via, (prof && prof.created) || 0, SALT].join("|");
  let h = 0x811c9dc5;
  for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

/* ---------- save data + migration ---------- */
export function migrate(prof){
  if(!prof || typeof prof !== "object") return null;
  let m = prof.mm;
  if(!m || typeof m !== "object" || Array.isArray(m)) m = prof.mm = {};
  if(typeof m.v !== "number") m.v = 0;
  if(!m.d || typeof m.d !== "object" || Array.isArray(m.d)) m.d = {};
  for(const k of Object.keys(m.d)){ const e = m.d[k]; if(!REG[k] || !e || typeof e !== "object") delete m.d[k]; }
  if(m.eq != null && (typeof m.eq !== "string" || !REG[m.eq])) m.eq = null;
  if(m.eq === undefined) m.eq = null;
  if(!m.cd || typeof m.cd !== "object") m.cd = {};
  if(!m.ex || typeof m.ex !== "object") m.ex = null;
  if(!m.u || typeof m.u !== "object") m.u = {};          // unlock progress per mark (owned by mkx.js)
  if(!m.seen || typeof m.seen !== "object") m.seen = {};
  if(!Array.isArray(m.seen.v)) m.seen.v = [];
  for(const id of Object.keys(m.d)){ const e = m.d[id]; if(!Array.isArray(e.stages)) e.stages = [1]; if(typeof e.stage !== "number") e.stage = 1; if(!e.sd || typeof e.sd !== "object") e.sd = {}; }
  if(m.v < CFG.saveVer){ m.v = CFG.saveVer; }
  delete m.act;   // active state is never persisted
  return m;
}
function mm(prof){ prof = prof || profile(); return prof ? (prof.mm && prof.mm.v >= CFG.saveVer ? prof.mm : migrate(prof)) : null; }
export function isDiscovered(id, prof){
  prof = prof || profile(); const m = mm(prof); if(!m) return false;
  const e = m.d[id]; return !!(e && e.h && e.h === sig(prof, id, e));
}
export function discovered(prof){ return REGISTRY.filter(r => isDiscovered(r.id, prof)).map(r => r.id); }

/* the only way to own a mark. Idempotent: a second call does nothing (no farming). */
export function discover(id, via){
  const prof = profile(); const r = REG[id];
  if(!prof || !r) return false;
  if(via !== r.unlock.method) return false;
  const m = mm(prof);
  if(isDiscovered(id, prof)) return false;
  const e = { at: wall(), via, stage: 1, stages: [1], sd: {} };
  e.h = sig(prof, id, e);
  m.d[id] = e;
  if(!m.eq) m.eq = id;
  save();
  try{ revealFx(r); }catch(err){}
  toast(r.glyph + " " + r.name + " discovered \u00b7 " + r.title, "good");
  return true;
}

/* ---------- modifier math (pure) ---------- */
function rawMods(r, scale){
  const out = {};
  for(const [k, v] of Object.entries(r.buffs || {})) out[k] = (out[k] || 0) + v * scale;
  for(const [k, v] of Object.entries(r.malus || {})) out[k] = (out[k] || 0) + v;
  for(const k of Object.keys(out)) out[k] = clampV(k, out[k]);
  return out;
}
export function modsFor(id, scale = 1){ const r = REG[id]; return r ? rawMods(r, scale) : {}; }
/* everything currently in force: the active mark, or its exhaustion after it ended */
export function currentMods(){
  const prof = profile(); if(!prof || prof !== S.prof) return null;
  if(S.phase === "on" && S.activeId) return rawMods(REG[S.activeId], S.scale);
  const m = prof.mm;
  if(m && m.ex && m.ex.until > wall() && REG[m.ex.id]){
    const ex = REG[m.ex.id].dr && REG[m.ex.id].dr.exhaust;
    if(ex){ const o = {}; for(const [k, v] of Object.entries(ex.mods || {})) o[k] = clampV(k, v); return o; }
  }
  return null;
}
/* modifier API other systems can query (control, pressure, pressureRes, disruptRes, ...) */
export function mod(key){ try{ const m = currentMods(); return m && m[key] ? m[key] : 0; }catch(e){ return 0; } }

/* called by the game's stat function on every recompute. Never touches the profile. */
export function statMod(r, prof){
  try{
    if(!r || !prof || prof !== profile() || bleachOn()) return r;
    const m = currentMods(); if(!m) return r;
    const over = prof.over || {};
    const mul = (k, rk, round) => { if(!m[k] || over[rk] != null || !isFinite(r[rk])) return; const v = r[rk] * (1 + m[k]); r[rk] = round ? Math.round(v) : v; };
    mul("maxChakra", "maxChakra", true);
    mul("chakraRegen", "chakraRegen");
    mul("maxHp", "maxHp", true);
    mul("maxStamina", "maxStamina", true);
    mul("staminaRegen", "staminaRegen");
    mul("speed", "speed");
    if(m.jutsuDmg && isFinite(r.jutsuMul)) r.jutsuMul *= (1 + m.jutsuDmg);
    if(m.defense && isFinite(r.armor)){ if(m.defense > 0){ if(r.armor < CFG.armorCeil) r.armor = Math.min(CFG.armorCeil, r.armor + m.defense); } else r.armor = Math.max(0, r.armor + m.defense); }
    if(m.recovery && over.hpRegen == null && isFinite(r.maxHp)) r.hpRegen = (r.hpRegen || 0) + r.maxHp * m.recovery;
  }catch(e){}
  return r;
}
/* called by the game's jutsu cost/cooldown function */
export function jmod(prof, jid, base){
  try{
    if(!prof || prof !== profile() || bleachOn()) return base;
    const m = currentMods(); if(!m) return base;
    const cm = 1 - (m.chakraEff || 0) + (m.jutsuCost || 0), dm = 1 - (m.cdr || 0);
    if(cm === 1 && dm === 1) return base;
    const b = base || { cost: 1, cd: 1 };
    return { cost: (b.cost == null ? 1 : b.cost) * Math.max(.4, cm), cd: (b.cd == null ? 1 : b.cd) * Math.max(.6, dm) };
  }catch(e){ return base; }
}
export function activationCost(id, pl){
  const r = REG[id], c = r && r.dr && r.dr.cost; if(!c) return 0;
  const mx = (pl && (pl.maxChakra || (pl.d && pl.d.maxChakra))) || 0;
  return Math.round(((c.flat || 0) + (c.maxFrac || 0) * mx) * 10) / 10;
}

/* ---------- activation state machine ---------- */
function refresh(){
  const pl = S.player;
  if(!pl || typeof pl.refreshStats !== "function") return;
  if(pl.dead){ S.needRefresh = true; return; }
  S.needRefresh = false;
  try{ pl.refreshStats(false); }catch(e){ console.warn("mark refresh", e); }
}
export function equipped(prof){ const m = mm(prof); return m && m.eq && isDiscovered(m.eq, prof) ? m.eq : null; }
export function cooldownLeft(id, prof){ const m = mm(prof); return m && m.cd[id] ? Math.max(0, m.cd[id] - wall()) : 0; }
export function exhaustLeft(prof){ const m = mm(prof); return m && m.ex ? Math.max(0, m.ex.until - wall()) : 0; }
function canEnv(){
  const g = game(), pl = g && g.player;
  if(!g || !pl || !(W.SL && W.SL.playing)) return "env";
  if(pl.dead) return "dead";
  if(bleachOn()) return "world";
  if(W.SL.realmOpen) return "realm";
  return "";
}
export function equip(id){
  const prof = profile(); const m = mm(prof); if(!m) return false;
  if(id != null && !isDiscovered(id, prof)) return false;
  if(m.eq === id) return true;
  if(S.phase !== "idle") deactivate("switch");     // the old mark's drawbacks still apply
  m.eq = id || null; save(); S.menuSig = "";
  return true;
}
export function toggle(src){
  const t = now();
  if(t - S.lastToggle < CFG.toggleLockMs) return msg("steady");
  if(S.phase === "in" || S.phase === "out") return msg("busy");
  if(S.phase === "on"){ S.lastToggle = t; deactivate("manual"); return true; }
  return activate(src);
}
function msg(code){ W.__SL2markMsg = code; return false; }
export function activate(){
  const t = now(), prof = profile(); attachState();
  const env = canEnv(); if(env){ if(env === "world") toast("Your mark is silent in this world"); return msg(env); }
  const id = equipped(prof);
  if(!id){ if(discovered(prof).length) toast("No Mystic Mark equipped"); return msg("none"); }
  const r = REG[id], pl = S.player;
  const cd = cooldownLeft(id, prof); if(cd > 0){ toast(r.name + " is settling (" + Math.ceil(cd/1000) + "s)"); return msg("cooldown"); }
  const ex = exhaustLeft(prof); if(ex > 0){ toast("Too exhausted to wake a mark (" + Math.ceil(ex/1000) + "s)"); return msg("exhausted"); }
  const cost = activationCost(id, pl);
  if((pl.chakra || 0) < cost){ toast("Not enough chakra to wake the " + r.name); return msg("chakra"); }
  pl.chakra = Math.max(0, pl.chakra - cost);
  S.lastToggle = t; S.phase = "in"; S.phaseT = t; S.activeId = id; S.strain = 0; S.drainAcc = 0;
  S.scale = 1;
  try{ visOn(r); sound(id, true); }catch(e){}
  mpSend(true);
  return true;
}
function goOn(){
  if(S.phase !== "in") return;
  S.phase = "on"; S.onSince = now(); S.scale = effScale();
  refresh();
  const r = REG[S.activeId];
  toast(r.glyph + " " + r.name + " active \u00b7 " + r.title, "good");
}
/* reason: manual | timeout | overuse | drained | switch  (drawbacks apply)
           death | world | reset | menu | unload | realm  (forced: cleanup only, cooldown still applies) */
const FORCED = new Set(["death", "world", "reset", "menu", "unload", "realm"]);
export function deactivate(reason){
  if(S.phase === "idle") return false;
  const id = S.activeId, r = REG[id], prof = S.prof || profile(), m = mm(prof), pl = S.player;
  const wasOn = S.phase === "on";
  S.phase = FORCED.has(reason) ? "idle" : "out"; S.phaseT = now();
  S.activeId = S.phase === "out" ? id : null;
  const dr = (r && r.dr) || {};
  if(m && r){
    let cdSec = dr.cooldownSec || 0;
    if(reason === "overuse" && dr.overuse){ cdSec = Math.max(cdSec, dr.overuse.cooldownSec || 0); if(pl && !pl.dead && dr.overuse.hpFrac) pl.hp = Math.max(1, (pl.hp || 0) - (pl.maxHp || 0) * dr.overuse.hpFrac); }
    if(cdSec) m.cd[id] = wall() + cdSec * 1000;
    if(dr.exhaust && wasOn && !FORCED.has(reason)) m.ex = { id, until: wall() + dr.exhaust.sec * 1000 };
  }
  refresh();
  try{ if(S.phase === "idle") visOff(true); else { visFade(); sound(id, false); } }catch(e){}
  if(reason === "timeout") toast(r.name + " fades: its time ran out");
  else if(reason === "overuse") toast(r.name + " burns out: your body pays for it", "warn");
  else if(reason === "drained") toast(r.name + " fades: your chakra ran dry");
  mpSend(false);
  return true;
}
function effScale(){
  const r = REG[S.activeId], pl = S.player; if(!r || !pl) return 1;
  let s = 1;
  const dr = r.dr || {};
  if(dr.lowChakraScale && (pl.chakra || 0) < (pl.maxChakra || 1) * CFG.lowChakraFrac) s *= dr.lowChakraScale;
  if(inDuel()) s *= CFG.pvpScale;
  return s;
}
function runActive(dt, t){
  const pl = S.player, r = REG[S.activeId]; if(!pl || !r) return;
  if(S.phase === "in"){ if(t - S.phaseT >= CFG.animInMs) goOn(); return; }
  if(S.phase === "out"){ if(t - S.phaseT >= CFG.animOutMs){ visOff(false); S.phase = "idle"; S.activeId = null; } return; }
  if(S.phase !== "on") return;
  const dr = r.dr || {};
  const mx = pl.maxChakra || 1;
  if(dr.drainFrac){
    const d = dr.drainFrac * mx * dt;
    if((pl.chakra || 0) <= d){ pl.chakra = 0; deactivate("drained"); return; }
    pl.chakra = Math.max(0, pl.chakra - d);
  }
  if(dr.endBelowFrac && (pl.chakra || 0) < mx * dr.endBelowFrac){ deactivate("drained"); return; }
  const on = (t - S.onSince) / 1000;
  if(dr.strainSec){ const low = (pl.chakra || 0) < mx * CFG.lowChakraFrac; S.strain = Math.min(100, S.strain + dt / dr.strainSec * 100 * (low ? 1.5 : 1)); if(S.strain >= 100){ deactivate("overuse"); return; } }
  else if(dr.maxSec && on >= dr.maxSec){ deactivate("timeout"); return; }
  const sc = effScale();
  if(sc !== S.scale){ S.scale = sc; refresh(); }
  // recovery between encounters (current HP only; never a stat)
  const b = rawMods(r, S.scale);
  if(b.oocRecovery && !pl.dead && t - S.lastHurt > CFG.oocDelayMs && pl.hp < pl.maxHp) pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * b.oocRecovery * dt);
}

/* ---------- per-frame ---------- */
function attachState(){
  const g = game(); const prof = profile(); const pl = g && g.player;
  if(prof !== S.prof){
    if(S.phase !== "idle") deactivate("reset");
    visOff(true); S.prof = prof; S.menuSig = ""; if(prof) migrate(prof);
  }
  if(g !== S.game || (g && g.scene !== S.scene)){
    if(S.phase !== "idle") deactivate("world");
    visOff(true); clearRemote(); extOff(true); S.game = g; S.scene = g && g.scene;
  }
  if(pl !== S.player){ if(S.phase !== "idle") deactivate("reset"); visOff(true); S.player = pl; S.lastHp = pl ? pl.hp : 0; }
}
function tick(t){
  try{ tickBody(t); }catch(e){ if(!S.err){ S.err = 1; console.warn("marks tick", e); } }
  if(S.attached && W.requestAnimationFrame) requestAnimationFrame(tick);
}
export function tickBody(t){
  const t0 = now();
  const dt = Math.min(.05, (t - S.lastT) / 1000 || .016); S.lastT = t; S.frame++;
  const g = game();
  const off = !g || !(W.SL && W.SL.playing) || !g.scene || !profile();
  if(off){ if(S.phase !== "idle") deactivate("menu"); visOff(true); clearRemote(); extOff(true); hud(t, true); return; }
  if(bleachOn() || W.SL.realmOpen){ if(S.phase !== "idle") deactivate(bleachOn() ? "world" : "realm"); visOff(true); clearRemote(); extOff(bleachOn()); hud(t, true); return; }
  attachState();
  const pl = S.player;
  if(!pl){ hud(t, true); return; }
  if(pl.dead){ if(S.phase !== "idle") deactivate("death"); extOff(false); hud(t); return; }
  if(S.needRefresh) refresh();
  if(pl.hp < S.lastHp - .01) S.lastHurt = t; S.lastHp = pl.hp;
  const m = mm(S.prof);
  if(m && m.ex && m.ex.until <= wall()){ m.ex = null; refresh(); }
  runActive(dt, t);
  visTick(dt, t);
  mpTick(t); remoteTick(dt, t);
  extTick(dt, t);
  hud(t); menu(t);
  const ms = now() - t0; S.perf.tickMs = S.perf.tickMs * .95 + ms * .05; S.perf.frames++;
}

/* ---------- visuals: the mark on the body, aura, particles ---------- */
const PARTS = {
  armL: { p: ["armL", "sh"], pos: [-.075, -.16, 0], rot: [0, -Math.PI / 2, 0], size: .2 },
  armR: { p: ["armR", "el"], pos: [.07, -.16, 0], rot: [0, Math.PI / 2, 0], size: .18 },
  torso: { p: ["torso"], pos: [0, .34, .15], rot: [0, 0, 0], size: .26 },
  back: { p: ["torso"], pos: [0, .32, -.15], rot: [0, Math.PI, 0], size: .34 }
};
function T3(){ const c = ctxC(); return c && c.T3 || null; }
function drawMark(r, k){
  if(!W.document || !document.createElement) return null;
  const cv = document.createElement("canvas"); cv.width = cv.height = 128;
  const g = cv.getContext && cv.getContext("2d"); if(!g || !g.arc) return null;
  paintMark(g, r, k); return cv;
}
// k in 0..1: how far the mark has spread
function paintMark(g, r, k){
  const css = r.css, c2 = "#" + r.color2.toString(16).padStart(6, "0");
  g.clearRect(0, 0, 128, 128); g.save(); g.translate(64, 64);
  g.globalAlpha = Math.min(1, k * 1.4); g.lineCap = "round";
  if(r.id === "crimson"){
    g.strokeStyle = css; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 50 * k, 0, Math.PI * 2 * k); g.stroke();
    for(let i = 0; i < 6; i++){ const a = i / 6 * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * 30 * k, Math.sin(a) * 30 * k); g.quadraticCurveTo(Math.cos(a + .4) * 58 * k, Math.sin(a + .4) * 58 * k, Math.cos(a + .7) * 44 * k, Math.sin(a + .7) * 44 * k); g.stroke(); }
    g.fillStyle = css; g.font = "bold " + Math.round(46 * k + 1) + "px serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(r.glyph, 0, 2);
  } else if(r.id === "void"){
    const gr = g.createRadialGradient(0, 0, 2, 0, 0, 54 * k + 1); gr.addColorStop(0, "#000"); gr.addColorStop(.6, "#14052a"); gr.addColorStop(1, "rgba(138,77,255,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 54 * k + 1, 0, Math.PI * 2); g.fill();
    g.strokeStyle = css; g.lineWidth = 3;
    for(let i = 0; i < 3; i++){ g.beginPath(); for(let s = 0; s < 40 * k; s++){ const a = s * .18 + i * 2.09, rr = 6 + s * 1.2; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); }
  } else if(r.id === "verdant"){
    g.strokeStyle = css; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, 58 * k); g.lineTo(0, -58 * k); g.stroke();
    for(let i = 0; i < 5; i++){ const y = 44 - i * 22; if((44 - y) / 88 > k) break; for(const s of [-1, 1]){ g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(s * 26, y - 14, s * 40, y - 4); g.stroke(); g.fillStyle = c2; g.beginPath(); g.ellipse(s * 40, y - 4, 7, 4, s * .5, 0, Math.PI * 2); g.fill(); } }
  } else {
    g.strokeStyle = css; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 48, 0, Math.PI * 2 * k); g.stroke();
    g.beginPath(); g.arc(0, 0, 32, 0, Math.PI * 2 * k); g.stroke();
    for(let i = 0; i < 4; i++){ if(i / 4 > k) break; const a = i * Math.PI / 2 + Math.PI / 4; g.save(); g.rotate(a); g.fillStyle = css; g.fillRect(36, -5, 18, 10); g.restore(); }
    g.fillStyle = c2; g.font = "bold " + Math.round(30 * k + 1) + "px serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(r.glyph, 0, 1);
  }
  g.restore();
}
function partOf(model, key){
  const P = PARTS[key] || PARTS.torso, parts = model && model.parts;
  let o = parts && parts[P.p[0]]; if(o && P.p[1] && o[P.p[1]]) o = o[P.p[1]];
  if(o && o.add) return { o, P };
  if(parts && parts.torso && parts.torso.add) return { o: parts.torso, P: PARTS.torso };
  return model && model.root && model.root.add ? { o: model.root, P: { pos: [0, 1.25, .2], rot: [0, 0, 0], size: .3 } } : null;
}
/* build the body mark + aura for one model; used for you and for remote players */
function buildVis(r, model, scene, light){
  const T = T3(); if(!T || !model) return null;
  const at = partOf(model, r.part); if(!at) return null;
  const V = { r, model, k: 0, t: 0, fade: 0, light: !!light, objs: [], cv: null, tex: null, tk: -1 };
  try{
    V.cv = drawMark(r, .01);
    const matOpt = { transparent: true, depthWrite: false, opacity: 0, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 };
    if(V.cv && T.CanvasTexture){ V.tex = new T.CanvasTexture(V.cv); matOpt.map = V.tex; } else matOpt.color = r.color;
    const decal = new T.Mesh(new T.PlaneGeometry(at.P.size, at.P.size), new T.MeshBasicMaterial(matOpt));
    decal.position.set(at.P.pos[0], at.P.pos[1], at.P.pos[2]); decal.rotation.set(at.P.rot[0], at.P.rot[1], at.P.rot[2]);
    decal.renderOrder = 3; decal.name = "mkDecal";
    at.o.add(decal); V.decal = decal; V.objs.push(decal);
    const add = r.fx.blend === "add" && T.AdditiveBlending;
    const ring = new T.Mesh(new T.RingGeometry(.7, .95, 40), new T.MeshBasicMaterial({ color: r.fx.ring, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, blending: add || T.NormalBlending }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .05; ring.name = "mkRing";
    (model.root || at.o).add(ring); V.ring = ring; V.objs.push(ring);
    if(!light){
      const halo = new T.Mesh(new T.CylinderGeometry(.55, .75, 2.1, 20, 1, true), new T.MeshBasicMaterial({ color: r.fx.particle, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, blending: add || T.NormalBlending }));
      halo.position.y = 1.05; halo.name = "mkHalo"; (model.root || at.o).add(halo); V.halo = halo; V.objs.push(halo);
    }
  }catch(e){ console.warn("mark vis", e); disposeVis(V); return null; }
  return V;
}
function disposeVis(V){
  if(!V) return;
  for(const o of V.objs){ try{ o.parent && o.parent.remove(o); o.geometry && o.geometry.dispose(); o.material && o.material.dispose && o.material.dispose(); }catch(e){} }
  try{ V.tex && V.tex.dispose(); }catch(e){}
  V.objs.length = 0;
}
function visOn(r){
  visOff(true);
  const pl = S.player; if(!pl || !pl.model) return;
  S.vis = buildVis(r, pl.model, S.scene, false);
  const g = S.game;
  try{
    if(g && g.fx && g.fx.emit && pl.pos){ const p = pl.pos.clone ? pl.pos.clone() : { ...pl.pos }; p.y += 1.1; g.fx.emit(p, { n: isMobile() ? 18 : 34, color: r.fx.particle, color2: r.fx.particle2, speed: 6, up: 1.4, life: .8, size: .6 }); }
    g && g.shake && g.shake(.18);
  }catch(e){}
}
function visFade(){ if(S.vis) S.vis.fade = now(); }
function visOff(){ if(S.vis){ disposeVis(S.vis); S.vis = null; } }
function stepVis(V, dt, t, fadeStart, base){
  const r = V.r; V.t += dt;
  let k;
  if(fadeStart){ k = Math.max(0, 1 - (t - fadeStart) / CFG.animOutMs); }
  else k = Math.min(1, V.k + dt * 1000 / CFG.animInMs);
  V.k = fadeStart ? Math.min(V.k, k) : k;
  const pulse = .82 + .18 * Math.sin(V.t * 3.2);
  if(V.decal){
    V.decal.material.opacity = V.k * (r.id === "void" ? .95 : .9) * (fadeStart ? 1 : pulse);
    const s = .35 + .65 * V.k; V.decal.scale.set(s, s, 1);
    if(V.cv && V.tex){ const q = Math.round(V.k * 10) / 10; if(q !== V.tk){ V.tk = q; try{ paintMark(V.cv.getContext("2d"), r, Math.max(.01, q)); V.tex.needsUpdate = true; }catch(e){} } }
  }
  if(V.ring){ V.ring.material.opacity = (r.id === "void" ? .55 : .45) * V.k * base; const s = fadeStart ? .6 + .4 * V.k : 1 + .08 * Math.sin(V.t * 2); V.ring.scale.set(s, s, s); V.ring.rotation.z += dt * (r.id === "void" ? -1.4 : .9); }
  if(V.halo){ V.halo.material.opacity = (r.id === "void" ? .16 : .1) * V.k * pulse * base; V.halo.rotation.y += dt * .6; }
}
function visTick(dt, t){
  const V = S.vis; if(!V) return;
  if(!V.model || !V.model.root || (S.scene && V.model.root.parent && V.model.root.parent !== S.scene && !V.model.root.parent.parent)){ visOff(); return; }
  stepVis(V, dt, t, V.fade, S.phase === "on" ? 1 : .7);
  const pl = S.player, g = S.game;
  if(S.phase === "on" && g && g.fx && g.fx.emit && pl && pl.pos){
    V.pT = (V.pT || 0) - dt;
    if(V.pT <= 0){
      V.pT = isMobile() ? .45 : .28;
      try{ const p = pl.pos.clone ? pl.pos.clone() : { ...pl.pos }; p.y += .6 + Math.random() * 1.2; g.fx.emit(p, { n: isMobile() ? 2 : 4, color: V.r.fx.particle, color2: V.r.fx.particle2, speed: V.r.id === "void" ? -1.2 : 1.6, up: V.r.id === "void" ? .2 : 1.2, life: .7, size: .32 }); }catch(e){}
    }
  }
}
function revealFx(r){
  sound(r.id, true, true);
  const g = game(), pl = g && g.player;
  try{ if(g && g.fx && g.fx.emit && pl){ const p = pl.pos.clone(); p.y += 1.2; g.fx.emit(p, { n: 60, color: r.fx.particle, color2: r.fx.particle2, speed: 9, up: 2, life: 1.2, size: .8 }); } g && g.shake && g.shake(.35); }catch(e){}
}

/* ---------- sound (the game's own WebAudio synth) ---------- */
export function sound(id, on, big){
  try{
    const c = ctxC(), sy = c && c.synth; if(!sy || !sy.tone) return;
    const T = sy.tone, N = sy.noise || (() => {});
    if(!on){ T("sine", 520, 180, .45, .1); N(.35, 1800, 300, 1, .08, "lowpass"); return; }
    if(id === "crimson"){ [392, 494, 587].forEach((f, i) => T("sine", f, f * 1.5, .5, .1, i * .06)); N(.4, 600, 2400, 2, .1, "bandpass"); }
    else if(id === "void"){ T("sawtooth", 160, 45, .9, .14); T("sine", 90, 30, 1.1, .2); N(.9, 3000, 200, 3, .16, "lowpass"); }
    else if(id === "verdant"){ [330, 440, 554, 660].forEach((f, i) => T("triangle", f, f, .3, .1, i * .08)); N(.5, 900, 1600, 2, .07, "bandpass"); }
    else { T("square", 880, 880, .05, .09); T("square", 660, 660, .05, .09, .09); T("square", 1320, 990, .08, .09, .18); T("sine", 220, 220, .5, .12, .18); }
    if(big) [523, 659, 784, 1046].forEach((f, i) => T("triangle", f, f, .35, .1, .4 + i * .09));
  }catch(e){}
}

/* ---------- multiplayer: others see your active mark ---------- */
function mpSend(force){
  try{
    const code = S.phase === "in" || S.phase === "on" ? (REG[S.activeId].code + "a") : "0";
    const t = now();
    if(!force && code === S.mpLast) return;
    S.mpLast = code; S.mpT = t;
    const c = ctxC(); c && c.bus && c.bus.emit("ckev", { k: "ck", id: "mk:" + code });
  }catch(e){}
}
function mpTick(t){
  wrapRemote();
  if(S.mpLast && S.mpLast !== "0" && t - S.mpT > CFG.remote.refreshMs) mpSend(true);   // late joiners catch up
}
function wrapRemote(){
  try{
    const g = S.game, ck = g && g.ck;
    if(!ck || typeof ck.remoteEv !== "function" || (S.mpWrapped === ck && ck.remoteEv.__mk)) return;
    const orig = ck.remoteEv;
    const f = function(rp, e){
      try{ if(e && typeof e.id === "string" && /^mk:[0-9][a]?$/.test(e.id)){ remoteSet(rp, e.id.slice(3)); return; } }catch(err){}
      return orig.call(ck, rp, e);
    };
    f.__mk = 1; ck.remoteEv = f; S.mpWrapped = ck;
  }catch(e){}
}
export function remoteSet(rp, code){
  if(!rp || !rp.model || !rp.model.root) return;
  const n = parseInt(code, 10), active = /a$/.test(code);
  const r = REGISTRY.find(x => x.code === n);
  let R = S.remote.get(rp);
  if(!active || !r){ if(R){ disposeVis(R.V); S.remote.delete(rp); } return; }
  if(R && R.id === r.id){ R.t = now(); return; }
  if(R){ disposeVis(R.V); S.remote.delete(rp); }
  if(S.remote.size >= CFG.remote.max) return;
  const V = buildVis(r, rp.model, S.scene, true); if(!V) return;
  S.remote.set(rp, { id: r.id, V, t: now() });
}
function remoteTick(dt, t){
  for(const [rp, R] of S.remote){
    const gone = !rp.model || !rp.model.root || !rp.model.root.parent || t - R.t > CFG.remote.lifeMs;
    if(gone){ disposeVis(R.V); S.remote.delete(rp); continue; }
    stepVis(R.V, dt, t, 0, 1);
  }
}
function clearRemote(){ for(const R of S.remote.values()) disposeVis(R.V); S.remote.clear(); }

/* ---------- HUD ---------- */
function css(){
  if(S.cssDone || !W.document || !document.head) return; S.cssDone = true;
  const st = document.createElement("style"); st.id = "mkCss";
  st.textContent = "#mkHud{position:fixed;right:14px;bottom:calc(150px + env(safe-area-inset-bottom,0px));z-index:31;display:none;align-items:center;gap:8px;font:700 12px system-ui,sans-serif;color:#eef;pointer-events:none}"
    + "#mkBtn{pointer-events:auto;width:46px;height:46px;border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(10,12,20,.8);color:#fff;font:700 22px serif;display:flex;align-items:center;justify-content:center;cursor:pointer;position:relative;touch-action:manipulation}"
    + "#mkBtn .rg{position:absolute;inset:-4px;border-radius:50%;pointer-events:none}#mkBtn.on{box-shadow:0 0 14px var(--mk);border-color:var(--mk)}#mkBtn.cd{opacity:.6}#mkBtn .k{position:absolute;right:-2px;bottom:-4px;font:700 9px system-ui;background:rgba(0,0,0,.7);border-radius:4px;padding:0 3px}"
    + "#mkInfo{background:rgba(10,12,20,.74);border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:3px 8px;max-width:220px;white-space:normal;line-height:1.25}#mkInfo .b{font-weight:500;opacity:.85;font-size:11px}"
    + "body.touch #mkHud{bottom:auto;top:calc(118px + env(safe-area-inset-top,0px));right:10px}body.touch #mkBtn{width:52px;height:52px}body.touch #mkInfo{display:none}body.touch #mkHud.on #mkInfo{display:block;max-width:150px;font-size:11px}"
    + ".mkSec{margin:12px 0}.mkSec h3{margin:0 0 6px}.mkGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}.mkCard{border:1px solid rgba(255,255,255,.16);border-radius:10px;padding:8px;background:rgba(0,0,0,.25)}"
    + ".mkCard .g{display:inline-flex;width:34px;height:34px;border-radius:50%;align-items:center;justify-content:center;font:700 20px serif;margin-right:6px;vertical-align:middle}.mkCard.un .g{background:#111;color:#333;filter:blur(.6px);box-shadow:inset 0 0 8px #000}"
    + ".mkCard .d{font-size:12px;opacity:.85;margin:4px 0}.mkCard .bf{font-size:11px;opacity:.8}.mkCard .row{margin-top:6px;display:flex;gap:6px;flex-wrap:wrap}.mkCard.eq{border-color:var(--mk)}"
    + "#mkTrial{position:fixed;top:calc(64px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:32;pointer-events:none;background:rgba(10,10,20,.82);border:1px solid rgba(255,255,255,.3);border-radius:10px;padding:5px 12px;font:700 13px system-ui,sans-serif;color:#fff;display:none;text-align:center;min-width:200px}#mkTrial i{display:block;height:5px;border-radius:3px;margin-top:4px;background:#fff}";
  document.head.appendChild(st);
}
function keyLabel(){ try{ const v = markKey(W.SL && W.SL.settings && W.SL.settings.keys); return v ? String(v).replace(/^Key|^Digit/, "").replace("Period", ".").replace("Shift+", "\u21e7") : ""; }catch(e){ return "."; } }
export function buffLines(id, scale = 1){
  const m = modsFor(id, scale), out = [];
  for(const [k, v] of Object.entries(m)){
    if(!v) continue;
    const inv = k === "chakraEff" || k === "cdr" || k === "defense";
    const sign = inv ? (v > 0 ? "-" : "+") : (v > 0 ? "+" : "-");
    const val = k === "control" ? Math.round(Math.abs(v) * 100) + " pts" : (k === "recovery" || k === "oocRecovery") ? (Math.abs(v) * 100).toFixed(1) + "% HP/s" : Math.round(Math.abs(v) * 100) + "%";
    out.push(sign + val + " " + LABELS[k]);
  }
  return out;
}
export function drawbackLines(id){
  const r = REG[id], d = (r && r.dr) || {}, out = [];
  if(d.cost){ if(d.cost.flat) out.push(d.cost.flat + " chakra to wake"); if(d.cost.maxFrac) out.push(Math.round(d.cost.maxFrac * 100) + "% max chakra to wake"); }
  if(d.drainFrac) out.push("drains " + (d.drainFrac * 100).toFixed(1) + "% max chakra/s");
  if(d.maxSec) out.push("lasts " + d.maxSec + "s");
  if(d.strainSec) out.push("burns out after " + d.strainSec + "s (overuse: -" + Math.round(((d.overuse && d.overuse.hpFrac) || 0) * 100) + "% HP)");
  if(d.lowChakraScale) out.push("half strength below " + Math.round(CFG.lowChakraFrac * 100) + "% chakra");
  if(d.endBelowFrac) out.push("ends below " + Math.round(d.endBelowFrac * 100) + "% chakra");
  if(d.exhaust) out.push("exhaustion " + d.exhaust.sec + "s after: " + buffLinesRaw(d.exhaust.mods).join(", "));
  if(d.cooldownSec) out.push(d.cooldownSec + "s to settle");
  for(const [k, v] of Object.entries(r && r.malus || {})) out.push(buffLinesRaw({ [k]: v })[0]);
  return out;
}
function buffLinesRaw(mods){ const out = []; for(const [k, v] of Object.entries(mods || {})){ const inv = k === "chakraEff" || k === "cdr" || k === "defense"; out.push((inv ? (v > 0 ? "-" : "+") : (v > 0 ? "+" : "-")) + Math.round(Math.abs(v) * 100) + "% " + LABELS[k]); } return out; }
function el(tag, cls, txt){ const e = document.createElement(tag); if(cls) e.className = cls; if(txt != null) e.textContent = txt; return e; }
export function hud(t, off){
  if(!W.document || !document.body) return;
  if(t - S.hudT < (off ? 400 : 110)) return; S.hudT = t;
  try{
    css();
    let box = document.getElementById("mkHud");
    const prof = profile();
    const any = !off && prof && discovered(prof).length > 0;
    if(!box){
      if(!any) return;
      box = el("div"); box.id = "mkHud";
      const b = el("button"); b.id = "mkBtn"; b.type = "button"; b.setAttribute("aria-label", "Mystic Mark");
      b.innerHTML = '<span class="gl"></span><span class="rg"></span><span class="k"></span>';
      const fire = ev => { ev.preventDefault(); ev.stopPropagation(); toggle("hud"); };
      b.addEventListener("click", fire);
      b.addEventListener("touchstart", fire, { passive: false });
      const inf = el("div"); inf.id = "mkInfo";
      box.appendChild(inf); box.appendChild(b); document.body.appendChild(box);
    }
    if(!any){ box.style.display = "none"; return; }
    box.style.display = "flex";
    const id = equipped(prof), r = id && REG[id];
    const b = document.getElementById("mkBtn"), inf = document.getElementById("mkInfo");
    const gl = b.querySelector(".gl"), rg = b.querySelector(".rg"), kk = b.querySelector(".k");
    const on = S.phase === "on" || S.phase === "in";
    box.classList.toggle("on", on); b.classList.toggle("on", on);
    b.style.setProperty("--mk", r ? r.css : "#888");
    const glyph = r ? r.glyph : "\u25cc"; if(gl.textContent !== glyph) gl.textContent = glyph;
    if(!isMobile()){ const kl = keyLabel(); if(kk.textContent !== kl) kk.textContent = kl; } else kk.textContent = "";
    let frac = 0, line1 = "", line2 = "";
    const cd = id ? cooldownLeft(id, prof) : 0, ex = exhaustLeft(prof);
    if(!r){ line1 = "No mark equipped"; }
    else if(on){
      const d = r.dr || {}, sec = (now() - S.onSince) / 1000;
      if(S.phase === "in"){ frac = 1; line1 = r.name + " awakening"; }
      else if(d.strainSec){ frac = 1 - S.strain / 100; line1 = r.name + " \u00b7 strain " + Math.round(S.strain) + "%"; }
      else if(d.maxSec){ frac = Math.max(0, 1 - sec / d.maxSec); line1 = r.name + " \u00b7 " + Math.max(0, Math.ceil(d.maxSec - sec)) + "s"; }
      else { frac = 1; line1 = r.name + " \u00b7 active"; }
      line2 = buffLines(r.id, S.scale).join(" \u00b7 ") + (S.scale < 1 ? " (weakened)" : "");
    } else if(cd > 0){ frac = 0; line1 = r.name + " settling " + Math.ceil(cd / 1000) + "s"; }
    else { line1 = r.name + " \u00b7 ready"; }
    if(ex > 0 && !on) line2 = "Exhausted " + Math.ceil(ex / 1000) + "s";
    b.classList.toggle("cd", !on && cd > 0);
    const col = r ? r.css : "#888";
    rg.style.background = on ? "conic-gradient(" + col + " " + Math.round(frac * 360) + "deg, transparent 0)" : "none";
    rg.style.webkitMask = rg.style.mask = "radial-gradient(circle, transparent 60%, #000 62%)";
    b.title = r ? (r.name + " (" + keyLabel() + ")") : "Mystic Mark";
    const html = line1 + (line2 ? '<div class="b">' + line2 + "</div>" : "");
    if(inf.__h !== html){ inf.__h = html; inf.innerHTML = html; }
  }catch(e){}
}

/* ---------- character menu: Mystic Marks section ---------- */
function menu(t){
  if(!(W.SL && W.SL.menuOpen) || !W.document) return;
  if(S.frame % 12) return;
  try{
    const card = document.getElementById("chCard"); if(!card || !card.parentNode) return;
    const prof = profile(); if(!prof) return;
    const m = mm(prof);
    const sigS = JSON.stringify([discovered(prof), m.eq, S.phase, Math.ceil(cooldownLeft(m.eq || "", prof) / 1000), Math.ceil(exhaustLeft(prof) / 1000)]);
    let sec = document.getElementById("mkSec");
    if(sec && sec.previousSibling !== card){ sec.remove(); sec = null; }
    if(sec && sigS === S.menuSig) return;
    S.menuSig = sigS;
    const fresh = buildMenu(prof);
    if(sec) sec.replaceWith(fresh); else card.parentNode.insertBefore(fresh, card.nextSibling);
  }catch(e){}
}
export function menuModel(prof){
  prof = prof || profile(); const m = mm(prof);
  return REGISTRY.filter(r => r.listed).map(r => {
    const d = isDiscovered(r.id, prof);
    if(!d) return { id: null, known: false, name: "???", desc: "Undiscovered", whisper: CFG.ui.whispers ? r.whisper : "" };
    const e = m.d[r.id];
    return { id: r.id, known: true, name: r.name, glyph: r.glyph, title: r.title, desc: r.desc, buffs: buffLines(r.id), drawbacks: drawbackLines(r.id),
      equipped: m.eq === r.id, active: S.activeId === r.id && S.phase !== "idle" && S.phase !== "out", date: new Date(e.at).toLocaleDateString(), stage: e.stage };
  });
}
function buildMenu(prof){
  const sec = el("div", "mkSec"); sec.id = "mkSec";
  sec.appendChild(el("h3", "", "Mystic Marks"));
  const ds = discovered(prof).length;
  sec.appendChild(el("div", "muted", ds ? ("Only one mark can be worn at a time. Activate it with " + keyLabel() + " or the mark button.") : "No mark has answered you yet."));
  const grid = el("div", "mkGrid");
  for(const it of menuModel(prof)){
    const c = el("div", "mkCard" + (it.known ? "" : " un") + (it.equipped ? " eq" : ""));
    if(!it.known){
      const t = el("div", "t"); t.appendChild(el("span", "g", "?")); t.appendChild(el("b", "", "???")); c.appendChild(t);
      c.appendChild(el("div", "d", "Undiscovered"));
      if(it.whisper) c.appendChild(el("div", "bf", "\u201c" + it.whisper + "\u201d"));
      grid.appendChild(c); continue;
    }
    const r = REG[it.id]; c.style.setProperty("--mk", r.css);
    const t = el("div", "t"); const g = el("span", "g", r.glyph); g.style.color = r.css; g.style.background = "rgba(0,0,0,.4)"; t.appendChild(g); t.appendChild(el("b", "", r.name + " \u00b7 " + r.title)); c.appendChild(t);
    c.appendChild(el("div", "d", r.desc));
    c.appendChild(el("div", "bf", "While active: " + it.buffs.join(", ")));
    c.appendChild(el("div", "bf", "Cost: " + it.drawbacks.join(", ")));
    c.appendChild(el("div", "bf", "Discovered " + it.date + " \u00b7 " + (it.active ? "ACTIVE" : it.equipped ? "equipped" : "not equipped")));
    const row = el("div", "row");
    const btn = (label, fn) => { const b = el("button", "btn small", label); b.type = "button"; b.addEventListener("click", ev => { ev.stopPropagation(); fn(); S.menuSig = ""; }); row.appendChild(b); return b; };
    if(it.equipped){ btn("Unequip", () => equip(null)); btn(it.active ? "Deactivate" : "Activate", () => toggle("menu")); }
    else btn("Equip", () => equip(it.id));
    c.appendChild(row); grid.appendChild(c);
  }
  sec.appendChild(grid);
  return sec;
}

/* ---------- keyboard ---------- */
/* same rule as the game's extra keys: the default is dropped if another action already uses it */
export function markKey(keys){
  if(keys && keys.mark !== undefined) return keys.mark;
  return keys && Object.entries(keys).some(([k, v]) => k !== "mark" && v === "Period") ? "" : "Period";
}
export function keyMatch(ev, bind){
  if(!bind || !ev) return false;
  let b = String(bind), shift = false;
  if(b.startsWith("Shift+")){ shift = true; b = b.slice(6); }
  return ev.code === b && !!ev.shiftKey === shift;
}
export function onKey(ev){
  try{
    if(!ev || ev.repeat) return;
    const tg = ev.target; if(tg && (tg.tagName === "INPUT" || tg.tagName === "TEXTAREA" || tg.isContentEditable)) return;
    if(!(W.SL && W.SL.playing) || W.SL.menuOpen) return;
    const keys = W.SL.settings && W.SL.settings.keys;
    const bind = markKey(keys);
    if(!keyMatch(ev, bind)) return;
    if(!discovered().length) return;
    toggle("key");
  }catch(e){}
}

/* ---------- unlock encounters (mkx.js) load lazily in the open world ---------- */
function extOff(all){
  const X = S.ext; if(!X) return;
  try{ if(X.st && X.st.trial && X.endTrial) X.endTrial(false, "Your focus broke."); if(all && X.unbuildAll) X.unbuildAll(); }catch(e){}
}
function extTick(dt, t){
  if(S.ext && S.ext.tick){ try{ S.ext.tick(dt, t); }catch(e){ if(!S.extErr){ S.extErr = 1; console.warn("mkx", e); } } return; }
  if(S.extLoading || t < S.extT || !openWorldOn()) return;
  S.extLoading = true;
  let href = "./mkx.js";
  try{ href = new URL("./mkx.js" + new URL(import.meta.url).search, import.meta.url).href; }catch(e){}
  import(href).then(m => { try{ S.ext = m.init(api); }catch(e){ console.warn("mkx init", e); S.ext = { tick(){} }; } })
    .catch(() => { S.extLoading = false; S.extT = t + 30000; });
}
export const api = { CFG, REG, S, discover, isDiscovered, mm, toast, sound, now, wall, profile, game, ctx: ctxC, openWorldOn, bleachOn, isMobile, save };

/* ---------- attach / boot ---------- */
function attach(){
  const g = game();
  if(g && g.scene && W.SL.playing && !S.attached){
    S.attached = true; S.lastT = now();
    try{ W.SL.marks = api; }catch(e){}
    if(W.requestAnimationFrame) requestAnimationFrame(tick);
    return;
  }
  S.timer = setTimeout(attach, 1000);
}
export function boot(){
  try{
    W.__SL2statMod = statMod; W.__SL2jmod = jmod; W.__SL2markMod = mod;
    W.__SL2mkix = pl => { try{ return S.ext && S.ext.interactTarget ? S.ext.interactTarget(pl) : null; }catch(e){ return null; } };
    try{ if(W.SL) W.SL.marks = api; }catch(e){}
    if(!S.keyBound && W.addEventListener){ S.keyBound = true; W.addEventListener("keydown", onKey); W.addEventListener("pagehide", () => { try{ if(S.phase !== "idle") deactivate("unload"); visOff(true); clearRemote(); }catch(e){} }); }
    attach();
  }catch(e){ console.warn("marks boot", e); }
}
export const __test = { S, tick: tickBody, attachState, rawMods, effScale, mpSend, clearRemote, PARTS, menuModel, buildVis, set ext(v){ S.ext = v; } };
