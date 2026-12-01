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
   up18: Kurogami (owner-exclusive secret mark, head seal, Black
   Divine Authority passive, Kurogami Resonance). It is never saved
   as owned: it exists only while the owner session is unlocked
   (the same SL.admin.unlocked check the custom eye uses).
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
  ui: { whispers: true },
  armorMax: .9,             // the game's own armor ceiling (Ai.armor); only Kurogami's damage reduction may reach past armorCeil
  // Kurogami (owner mark). Every value is bounded; nothing here grows with session length.
  kuro: {
    resMax: 100, resCast: 12, resHit: 3, resHitGapMs: 400, resCombatPerSec: 1.5, resDecayPerSec: 3, combatMs: 8000,
    armedMs: 30000, armedLapseTo: 50, empowerMs: 1500, empowerDmg: .25, empowerRefundMax: 150, lockMs: 5000,
    flowAboveFrac: .5, flowRefund: .2, flowRefundMax: 40,
    guardBelowFrac: .25, guardHealTo: .35, guardMs: 3000, guardDr: .5, guardRechargeSec: 180,
    rayGrid: [12, 6], theta: [.12, 1.62], phi: [.1, .78], lsKey: "slKgCd",
    auraEvery: .35, auraEveryLite: .6, waveMs: 700, flashMs: 260
  }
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
    stages: [{ n: 1, name: "Awakened" }], evolve: null, abilities: [], hooks: {} },
  // Owner-exclusive. listed:false: never in the regular catalogue, never a ??? card, no unlock method that discover() accepts.
  { id: "kurogami", code: 5, listed: false, owner: true, rarity: "Secret", name: "Kurogami", fullName: "Kurogami \u9ed2\u795e \u262f",
    glyph: "\u9ed2", title: "Supreme State",
    color: 0x050507, color2: 0xc4102e, css: "#c4102e", part: "head",
    desc: "A black seal at the corner of the brow, a celestial crescent bound inside a demon's horns. Dormant it is only ink; awakened it spreads to the temple and the body answers like a god's.",
    unlock: { method: "owner" },
    buffs: { maxChakraFlat: 150, chakraRegen: 1, jutsuDmg: .5, maxHp: .4, maxStamina: .5, dmgRed: .2, cdr: .25, speed: .3, chakraEff: .35, crit: .15, control: .9 },
    passive: { disruptRes: 1, pressureRes: 1 },
    // Kurogami's own caps (other marks keep CFG.caps). jutsuDmg leaves room for the empowered cast, dmgRed for the Black Veil.
    caps: { maxChakraFlat: 150, chakraRegen: 1, jutsuDmg: .75, maxHp: .4, maxStamina: .5, dmgRed: .6, cdr: .25, speed: .3, chakraEff: .35, crit: .15, control: .9, disruptRes: 1, pressureRes: 1 },
    animInMs: 1100, animOutMs: 800,
    dr: { cost: { flat: 50 }, cooldownSec: 300, cdFromStart: true },   // no maxSec / drain: it lasts until you turn it off
    fx: { ring: 0x5a0010, particle: 0x0a0a10, particle2: 0xc4102e, blend: "normal" },
    stages: [{ n: 1, name: "Awakened" }], evolve: null, abilities: [], hooks: {} }
];
const REG = Object.fromEntries(REGISTRY.map(m => [m.id, m]));
export const LABELS = {
  maxChakra: "max chakra", chakraRegen: "chakra regen", chakraEff: "jutsu chakra cost", maxHp: "max health",
  maxStamina: "max stamina", staminaRegen: "stamina recovery", speed: "movement", jutsuDmg: "jutsu damage",
  cdr: "cooldowns", control: "chakra control", pressure: "chakra pressure", pressureRes: "pressure resistance",
  disruptRes: "disruption resistance", defense: "damage taken", recovery: "health regen", oocRecovery: "recovery between fights",
  jutsuCost: "jutsu chakra cost", maxChakraFlat: "max chakra", dmgRed: "damage reduction", crit: "crit chance"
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
function clampV(k, v, r){ const c = (r && r.caps && r.caps[k] != null) ? r.caps[k] : CFG.caps[k]; if(!isFinite(v)) return 0; if(c != null && v > c) v = c; if(v < CFG.floor) v = CFG.floor; return v; }
/* the owner session: the exact check eyecat.js uses for the owner-only custom eye */
export function isOwner(){ try{ return !!(W.SL && W.SL.admin && W.SL.admin.unlocked); }catch(e){ return false; } }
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
  for(const k of Object.keys(m.d)){ const e = m.d[k]; if(!REG[k] || REG[k].owner || !e || typeof e !== "object") delete m.d[k]; }
  if(m.kg != null && (typeof m.kg !== "object" || Array.isArray(m.kg) || !isFinite(m.kg.cd))) m.kg = null;   // Kurogami cooldown (signed)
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
  if(REG[id] && REG[id].owner) return isOwner();   // never owned through the save: only the owner session has it
  const e = m.d[id]; return !!(e && e.h && e.h === sig(prof, id, e));
}
export function discovered(prof){ return REGISTRY.filter(r => isDiscovered(r.id, prof)).map(r => r.id); }

/* the only way to own a mark. Idempotent: a second call does nothing (no farming). */
export function discover(id, via){
  const prof = profile(); const r = REG[id];
  if(!prof || !r) return false;
  if(r.owner || via !== r.unlock.method) return false;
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
  for(const [k, v] of Object.entries(r.passive || {})) out[k] = (out[k] || 0) + v * scale;
  for(const k of Object.keys(out)) out[k] = clampV(k, out[k], r);
  return out;
}
export function modsFor(id, scale = 1){ const r = REG[id]; return r ? rawMods(r, scale) : {}; }
/* everything currently in force: the active mark, or its exhaustion after it ended */
export function currentMods(){
  const prof = profile(); if(!prof || prof !== S.prof) return null;
  if(S.phase === "on" && S.activeId){ const r = REG[S.activeId]; if(r.owner) return kgMods(r); return rawMods(r, S.scale); }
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
    if(m.maxChakraFlat && over.maxChakra == null && isFinite(r.maxChakra)) r.maxChakra = Math.round(r.maxChakra + m.maxChakraFlat);
    mul("chakraRegen", "chakraRegen");
    mul("maxHp", "maxHp", true);
    mul("maxStamina", "maxStamina", true);
    mul("staminaRegen", "staminaRegen");
    mul("speed", "speed");
    if(m.jutsuDmg && isFinite(r.jutsuMul)) r.jutsuMul *= (1 + m.jutsuDmg);
    if(m.defense && isFinite(r.armor)){ if(m.defense > 0){ if(r.armor < CFG.armorCeil) r.armor = Math.min(CFG.armorCeil, r.armor + m.defense); } else r.armor = Math.max(0, r.armor + m.defense); }
    if(m.dmgRed && isFinite(r.armor)) r.armor = Math.min(CFG.armorMax, Math.max(r.armor, 1 - (1 - Math.max(0, r.armor)) * (1 - m.dmgRed)));   // exact: damage taken x (1 - dmgRed)
    if(m.crit && isFinite(r.crit)) r.crit += m.crit;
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
export function cooldownLeft(id, prof){
  const m = mm(prof); if(!m) return 0;
  const r = REG[id]; let end = m.cd[id] || 0;
  if(r && r.owner){ end = Math.max(end, kgCdEnd(prof || profile(), m)); const lim = wall() + r.dr.cooldownSec * 1000; if(end > lim) end = lim; }   // a clock set back can't lock it for longer than one cooldown
  return end ? Math.max(0, end - wall()) : 0;
}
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
/* up26: equip into a given save profile (main-menu Mark Catalog). Same rule as equip(): only a discovered mark; Kurogami only in the owner session. Does not save: the caller saves. */ export function equipIn(prof, id){ try{ if(!prof || typeof prof !== "object") return false; if(prof === profile()) return equip(id == null ? null : id); if(id != null && !REG[id]) return false; const m = mm(prof); if(!m) return false; if(id != null && !isDiscovered(id, prof)) return false; m.eq = id == null ? null : id; return true; }catch(e){ return false; } } export function toggle(src){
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
  const cd = cooldownLeft(id, prof); if(cd > 0){ toast(r.name + " is settling (" + (r.owner ? fmtT(cd) : Math.ceil(cd/1000) + "s") + ")"); return msg("cooldown"); }
  const ex = exhaustLeft(prof); if(ex > 0){ toast("Too exhausted to wake a mark (" + Math.ceil(ex/1000) + "s)"); return msg("exhausted"); }
  const cost = activationCost(id, pl);
  if((pl.chakra || 0) < cost){ toast("Not enough chakra to wake the " + r.name); return msg("chakra"); }
  pl.chakra = Math.max(0, pl.chakra - cost);
  S.lastToggle = t; S.phase = "in"; S.phaseT = t; S.activeId = id; S.strain = 0; S.drainAcc = 0;
  S.scale = 1;
  if(r.dr && r.dr.cdFromStart) kgSetCd(prof, wall() + r.dr.cooldownSec * 1000);
  try{ if(r.owner) kgOn(); else visOn(r); sound(id, true); }catch(e){}
  mpSend(true);
  return true;
}
function goOn(){
  if(S.phase !== "in") return;
  S.phase = "on"; S.onSince = now(); S.scale = effScale();
  const r = REG[S.activeId];
  if(r.owner) kgGoOn();
  refresh();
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
    if(cdSec && !dr.cdFromStart) m.cd[id] = wall() + cdSec * 1000;   // Kurogami's cooldown was set when it woke
    if(dr.exhaust && wasOn && !FORCED.has(reason)) m.ex = { id, until: wall() + dr.exhaust.sec * 1000 };
  }
  if(r && r.owner) kgReset();
  refresh();
  try{ if(r && r.owner){ kgOff(S.phase === "idle"); if(S.phase !== "idle") sound(id, false); } else if(S.phase === "idle") visOff(true); else { visFade(); sound(id, false); } }catch(e){}
  if(r && r.owner && reason === "manual"){ const cl = cooldownLeft(id, prof); toast(r.name + " sleeps" + (cl > 0 ? " \u00b7 wakes again in " + fmtT(cl) : "")); }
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
  if(S.phase === "in"){ if(t - S.phaseT >= (r.animInMs || CFG.animInMs)) goOn(); return; }
  if(S.phase === "out"){ if(t - S.phaseT >= (r.animOutMs || CFG.animOutMs)){ visOff(false); S.phase = "idle"; S.activeId = null; } return; }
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
  if(r.owner) kgRun(dt, t, pl);
}

/* ---------- per-frame ---------- */
function attachState(){
  const g = game(); const prof = profile(); const pl = g && g.player;
  if(prof !== S.prof){
    if(S.phase !== "idle") deactivate("reset");
    visOff(true); kgDispose(); S.prof = prof; S.menuSig = ""; if(prof) migrate(prof);
  }
  if(g !== S.game || (g && g.scene !== S.scene)){
    if(S.phase !== "idle") deactivate("world");
    visOff(true); kgDispose(); clearRemote(); extOff(true); S.game = g; S.scene = g && g.scene;
  }
  if(pl !== S.player){ if(S.phase !== "idle") deactivate("reset"); visOff(true); kgDispose(); S.player = pl; S.lastHp = pl ? pl.hp : 0; }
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
  if(off){ if(S.phase !== "idle") deactivate("menu"); visOff(true); kgDispose(); clearRemote(); extOff(true); hud(t, true); return; }
  if(bleachOn() || W.SL.realmOpen){ if(S.phase !== "idle") deactivate(bleachOn() ? "world" : "realm"); visOff(true); kgDispose(); clearRemote(); extOff(bleachOn()); hud(t, true); return; }
  attachState();
  const pl = S.player;
  if(!pl){ hud(t, true); return; }
  if(pl.dead){ if(S.phase !== "idle") deactivate("death"); kgDispose(); extOff(false); hud(t); return; }
  kgBind();
  if(S.phase !== "idle" && REG[S.activeId] && REG[S.activeId].owner && !isOwner()) deactivate("reset");   // owner session ended
  if(S.needRefresh) refresh();
  if(pl.hp < S.lastHp - .01) S.lastHurt = t; S.lastHp = pl.hp;
  const m = mm(S.prof);
  if(m && m.ex && m.ex.until <= wall()){ m.ex = null; refresh(); }
  runActive(dt, t);
  visTick(dt, t);
  kgTick(dt, t);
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
function T3(){ const c = ctxC(), t = c && c.T3 || null; try{ return t && W.__SL2mkit ? (W.__SL2mkit(t) || t) : t; }catch(e){ return t; } }   // up74: marks_body.js fills in the classes the game kit lacks (Box3, Matrix4, BufferGeometry, Raycaster)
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
  if(r && r.owner) return kgBuild(model, light, 1);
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
  for(const x of V.texs || []){ try{ x.dispose(); }catch(e){} }
  V.objs.length = 0; if(V.texs) V.texs.length = 0;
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
  if(V.kg) return kgStep(V, dt, t, fadeStart, base);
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
    if(!on){ if(id === "kurogami"){ T("sine", 330, 82, .8, .12); T("triangle", 622, 311, .6, .05, .1); N(.6, 2400, 150, 2, .07, "lowpass"); return; } T("sine", 520, 180, .45, .1); N(.35, 1800, 300, 1, .08, "lowpass"); return; }
    if(id === "crimson"){ [392, 494, 587].forEach((f, i) => T("sine", f, f * 1.5, .5, .1, i * .06)); N(.4, 600, 2400, 2, .1, "bandpass"); }
    else if(id === "void"){ T("sawtooth", 160, 45, .9, .14); T("sine", 90, 30, 1.1, .2); N(.9, 3000, 200, 3, .16, "lowpass"); }
    else if(id === "kurogami"){ T("sine", 55, 110, 1.1, .2); T("sawtooth", 110, 73, .9, .07, .05); T("triangle", 659, 622, .7, .06, .35); T("sine", 1318, 1244, .5, .03, .5); N(1, 200, 2600, 3, .09, "lowpass"); }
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
    + "#mkBtn .rs{position:absolute;left:4px;right:4px;bottom:-8px;height:4px;border-radius:2px;background:rgba(0,0,0,.6);display:none;overflow:hidden;pointer-events:none}#mkBtn .rs i{display:block;height:100%;width:0;background:#c4102e}#mkBtn.kg .rs{display:block}#mkBtn.kg.armed{box-shadow:0 0 18px #ff2040}"
    + "#mkKgFlash{position:fixed;inset:0;z-index:30;pointer-events:none;display:none;background:radial-gradient(circle,rgba(0,0,0,0) 45%,rgba(196,16,46,.32) 100%)}.mkCard.kgc{border-color:#c4102e;background:linear-gradient(135deg,rgba(10,0,4,.7),rgba(40,0,10,.45))}.mkCard .kgp{display:block;width:128px;height:64px;margin:4px 0;border-radius:6px;background:#d9b49a}.mkCard .sec{font:700 10px system-ui;letter-spacing:.08em;color:#ff5a72;text-transform:uppercase}"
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
  const m = modsFor(id, scale), out = [], rr = REG[id], hide = (rr && rr.passive) || {};
  for(const [k, v] of Object.entries(m)){
    if(!v || k in hide) continue;
    if(k === "maxChakraFlat"){ out.push("+" + Math.round(v) + " " + LABELS[k]); continue; }
    if(k === "control" && rr && rr.owner){ out.push("perfected chakra control (" + Math.round(v * 100) + " pts, to the cap)"); continue; }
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
  if(d.cdFromStart) out.push("lasts until you turn it off"), out.push(fmtT(d.cooldownSec * 1000) + " cooldown, counted from activation");
  else if(d.cooldownSec) out.push(d.cooldownSec + "s to settle");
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
    const kgOnH = !!(r && r.owner && on);
    b.classList.toggle("kg", kgOnH); b.classList.toggle("armed", kgOnH && S.kg.armed);
    try{ let rs = b.querySelector(".rs"); if(!rs && kgOnH){ rs = el("span", "rs"); rs.appendChild(el("i")); b.appendChild(rs); } const ri = rs && rs.firstChild; if(ri){ const w = kgOnH ? Math.round(S.kg.res) + "%" : "0%"; if(ri.style.width !== w) ri.style.width = w; } }catch(e){}
    if(!r){ line1 = "No mark equipped"; }
    else if(r.owner){ const k = kgHudLines(r, on, cd); frac = k.frac; line1 = k.line1; line2 = k.line2; }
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
    rg.style.background = on ? "conic-gradient(" + col + " " + Math.round(frac * 360) + "deg, transparent 0)" : (r && r.owner && cd > 0) ? "conic-gradient(rgba(160,160,170,.8) " + Math.round(frac * 360) + "deg, transparent 0)" : "none";
    rg.style.webkitMask = rg.style.mask = "radial-gradient(circle, transparent 60%, #000 62%)";
    b.title = r ? ((r.fullName || r.name) + " (" + keyLabel() + ")") : "Mystic Mark";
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
    const sigS = JSON.stringify([discovered(prof), m.eq, S.phase, Math.ceil(cooldownLeft(m.eq || "", prof) / 1000), Math.ceil(exhaustLeft(prof) / 1000), isOwner() ? kgMenuSig(prof) : 0]);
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
  const owner = isOwner();
  return REGISTRY.filter(r => r.listed || (r.owner && owner)).map(r => {
    if(r.owner) return kgModel(r, prof, m);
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
  /* up24: the Mark Catalog now opens from the main menu */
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
    if(it.owner){ grid.appendChild(kgCard(it)); continue; }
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
    if(!(W.SL && W.SL.playing) || W.SL.menuOpen || bleachOn()) return;
    const keys = W.SL.settings && W.SL.settings.keys;
    const bind = markKey(keys);
    if(!keyMatch(ev, bind)) return;
    if(!discovered().length) return;
    toggle("key");
  }catch(e){}
}

/* ============================================================
   KUROGAMI 黒神 ☯ (owner-exclusive secret mark, up18)
   - Exists only while the owner session is unlocked (isOwner()).
   - Supreme State buffs come from REGISTRY.kurogami through the same
     statMod / jmod / mod hooks as every mark (nothing is saved).
   - No duration: it lasts until you turn it off. 50 chakra to wake,
     5 min cooldown counted from activation, persisted (signed) in the
     save and mirrored in localStorage so switching marks, respawning,
     menus, reloading or switching character can't reset it.
   - Black Divine Authority (passive) + Kurogami Resonance (meter),
     both bounded and cleared on every deactivation.
   - The seal is a canvas texture on a patch that is ray-projected
     onto the rendered head, parented to parts.head (all body styles).
   ============================================================ */
const KG = { res: 0, armed: false, armedAt: 0, empT: 0, lockT: 0, lastCast: -1e9, lastHit: -1e9, guardReady: 0, guardT: 0, lastCh: 0, lastRefund: 0, auraT: 0 };
S.kg = KG; S.kv = null; S.kgBus = null; S.kgUnsub = null; S.kgFlashT = -1e9; S.kgFlashOn = false;

export function fmtT(ms, floor){
  const s = Math.max(0, floor ? Math.floor(ms / 1000) : Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : String(m)) + ":" + String(x).padStart(2, "0");
}
function lite(){
  try{ const st = W.SL && W.SL.settings, g = game(); return isMobile() || !!(st && (st.quality === "low" || st.lowGfx)) || !!(g && g.quality === "low"); }catch(e){ return false; }
}
const kgOnNow = () => S.phase === "on" && S.activeId === "kurogami";
function kgReset(){
  KG.res = 0; KG.armed = false; KG.armedAt = 0; KG.empT = 0; KG.lockT = 0; KG.lastCast = -1e9; KG.lastHit = -1e9;
  KG.guardReady = 0; KG.guardT = 0; KG.lastRefund = 0; KG.auraT = 0;
}
/* temporary parts of the passive, added on top of the registry buffs (still clamped by Kurogami's caps) */
function kgExtra(o, r){
  const K = CFG.kuro, t = now(), sc = S.scale;
  if(KG.empT && t < KG.empT) o.jutsuDmg = clampV("jutsuDmg", (o.jutsuDmg || 0) + K.empowerDmg * sc, r);
  if(KG.guardT && t < KG.guardT) o.dmgRed = clampV("dmgRed", 1 - (1 - (o.dmgRed || 0)) * (1 - K.guardDr * sc), r);
}

/* Kurogami's modifiers, cached: they only change with the duel scale, the empowered window and the veil (read-only for callers) */
const KGM = { key: -1, o: null };
function kgMods(r){
  const t = now(), key = S.scale * 4 + (KG.empT && t < KG.empT ? 2 : 0) + (KG.guardT && t < KG.guardT ? 1 : 0);
  if(key === KGM.key && KGM.o) return KGM.o;
  const o = rawMods(r, S.scale); kgExtra(o, r); KGM.key = key; KGM.o = o; return o;
}
/* ---------- cooldown persistence (counted from activation) ---------- */
function kgSigCd(prof, end, via){ return sig(prof, "kurogami", { at: end, via }); }
function kgSetCd(prof, end){
  try{
    const m = mm(prof); if(!m) return;
    m.cd.kurogami = end;
    m.kg = { cd: end, h: kgSigCd(prof, end, "cd") };
    try{ W.localStorage && localStorage.setItem(CFG.kuro.lsKey, end + "." + kgSigCd(null, end, "ls")); }catch(e){}
    save();
  }catch(e){}
}
function kgCdEnd(prof, m){
  let e = 0;
  try{ if(m && m.kg && isFinite(m.kg.cd) && m.kg.h === kgSigCd(prof, m.kg.cd, "cd")) e = m.kg.cd; }catch(x){}
  try{
    const v = W.localStorage && localStorage.getItem(CFG.kuro.lsKey);
    if(v){ const i = v.indexOf("."), end = Number(v.slice(0, i)); if(isFinite(end) && v.slice(i + 1) === kgSigCd(null, end, "ls")) e = Math.max(e, end); }
  }catch(x){}
  return e;
}

/* ---------- Black Divine Authority + Kurogami Resonance ---------- */
function kgBind(){
  try{
    const c = ctxC(), bus = c && c.bus;
    if(!bus || typeof bus.on !== "function" || bus === S.kgBus) return;
    if(typeof S.kgUnsub === "function"){ try{ S.kgUnsub(); }catch(e){} }
    S.kgUnsub = bus.on("jutsu", kgOnJutsu); S.kgBus = bus;
  }catch(e){}
}
function kgGain(v){
  const K = CFG.kuro;
  if(KG.armed || !(v > 0)) return;
  KG.res = Math.min(K.resMax, KG.res + v);
  if(KG.res >= K.resMax){ KG.res = K.resMax; KG.armed = true; KG.armedAt = now(); toast("\u9ed2 Kurogami Resonance full \u00b7 your next jutsu is empowered", "good"); try{ const sy = ctxC().synth; sy && sy.tone && sy.tone("triangle", 988, 932, .4, .05); }catch(e){} }
}
/* the game emits "jutsu" right after it took the cast's chakra */
export function kgOnJutsu(){
  try{
    if(!kgOnNow()) return;
    const pl = S.player, K = CFG.kuro, t = now(); if(!pl || pl.dead) return;
    const before = KG.lastCh, spent = Math.max(0, before - (pl.chakra || 0));
    KG.lastCast = t;
    let refund = 0;
    if(KG.armed){
      // Resonance release: this cast is free and hits harder for a moment, then the meter resets and rests
      refund = Math.min(K.empowerRefundMax, spent);
      KG.armed = false; KG.res = 0; KG.empT = t + K.empowerMs; KG.lockT = t + K.lockMs;
      refresh();
      try{ const g = S.game; if(g && g.fx && g.fx.emit && pl.pos){ const p = pl.pos.clone ? pl.pos.clone() : { ...pl.pos }; p.y += 1.5; g.fx.emit(p, { n: lite() ? 6 : 14, color: 0xc4102e, color2: 0x050507, speed: 7, up: .6, life: .5, size: .4 }); } }catch(e){}
    } else {
      // Sovereign Flow: cast from a full well and part of the cost comes back
      if(before >= (pl.maxChakra || 0) * K.flowAboveFrac) refund = Math.min(K.flowRefundMax, spent * K.flowRefund) * S.scale;
      if(t >= KG.lockT) kgGain(K.resCast);
    }
    if(refund > 0) pl.chakra = Math.min(pl.maxChakra || 0, (pl.chakra || 0) + refund);
    KG.lastRefund = refund; KG.lastCh = pl.chakra || 0;
  }catch(e){}
}
function kgRun(dt, t, pl){
  const K = CFG.kuro;
  if(S.lastHurt === t && t - KG.lastHit >= K.resHitGapMs){ KG.lastHit = t; if(t >= KG.lockT) kgGain(K.resHit); }
  const combat = t - Math.max(KG.lastCast, S.lastHurt) < K.combatMs;
  if(!KG.armed && t >= KG.lockT){ if(combat) kgGain(K.resCombatPerSec * dt); else KG.res = Math.max(0, KG.res - K.resDecayPerSec * dt); }
  if(KG.armed && t - KG.armedAt > K.armedMs){ KG.armed = false; KG.res = K.armedLapseTo; }
  if(KG.empT && t >= KG.empT){ KG.empT = 0; refresh(); }
  // Black Veil: an emergency guard that recharges (never revives a dead player)
  if(!pl.dead && pl.hp > 0 && pl.maxHp > 0 && !KG.guardT && t >= KG.guardReady && pl.hp <= pl.maxHp * K.guardBelowFrac){
    pl.hp = Math.min(pl.maxHp, Math.max(pl.hp, pl.maxHp * K.guardHealTo)); S.lastHp = pl.hp;
    KG.guardT = t + K.guardMs; KG.guardReady = t + K.guardRechargeSec * 1000;
    refresh();
    toast("\u9ed2 Black Divine Authority \u00b7 the veil holds", "good");
    try{ const g = S.game; g && g.shake && g.shake(.1); if(S.kv) S.kv.waveT0 = t, S.kv.waveDir = 1; }catch(e){}
  }
  if(KG.guardT && t >= KG.guardT){ KG.guardT = 0; refresh(); }
  if(!isFinite(KG.res)) KG.res = 0;
}

/* ---------- activation / deactivation effects ---------- */
function kgOn(){
  const pl = S.player; if(!pl) return;
  if(!S.kv && pl.model) S.kv = kgBuild(pl.model, false, 0);
  const V = S.kv; if(V){ V.target = 1; V.pulseT0 = now(); }
  try{ const g = S.game; g && g.shake && g.shake(.08); }catch(e){}
}
function kgGoOn(){
  kgReset();
  const pl = S.player, t = now(), g = S.game;
  KG.lastCh = (pl && pl.chakra) || 0;
  S.kgFlashT = t;
  if(S.kv){ S.kv.waveT0 = t; S.kv.waveDir = 1; }
  try{
    if(g && g.fx && g.fx.emit && pl && pl.pos){ const p = pl.pos.clone ? pl.pos.clone() : { ...pl.pos }; p.y += 1.2; g.fx.emit(p, { n: lite() ? 8 : 18, color: 0x050507, color2: 0xc4102e, speed: 5, up: 1, life: .7, size: .5 }); }
    g && g.shake && g.shake(.14);
  }catch(e){}
}
function kgOff(forced){
  if(forced) return;     // the forced paths dispose or re-dormant the seal themselves
  const V = S.kv, pl = S.player, g = S.game, t = now();
  if(V){ V.target = 0; V.waveT0 = t; V.waveDir = -1; V.pulseT0 = 0; }
  try{ if(g && g.fx && g.fx.emit && pl && pl.pos){ const p = pl.pos.clone ? pl.pos.clone() : { ...pl.pos }; p.y += 1.3; g.fx.emit(p, { n: lite() ? 5 : 10, color: 0xc4102e, color2: 0x050507, speed: -2.2, up: .2, life: .6, size: .35 }); } }catch(e){}
}

/* ---------- the seal on the head ---------- */
/* the skull: the largest visible mesh directly on the head node (blocky/classic heads, or a g3d mesh body's head).
   Hair, hats, gear, headband extras and our own meshes are groups or smaller, so they are skipped. */
export function kgHeadMeshes(head){
  if(!head || !head.children) return [];
  let best = null, bv = 0;
  const visUp = o => { for(let p = o; p && p !== head; p = p.parent) if(p.visible === false) return false; return true; };
  const consider = c => {
    if(!c.isMesh || !c.geometry || /^mk/.test(c.name || "") || !visUp(c)) return;
    if(!c.geometry.boundingBox) c.geometry.computeBoundingBox();
    const b = c.geometry.boundingBox; if(!b) return;
    const s = c.scale || { x: 1, y: 1, z: 1 };
    const v = Math.abs((b.max.x - b.min.x) * s.x * (b.max.y - b.min.y) * s.y * (b.max.z - b.min.z) * s.z);
    if(v > bv){ bv = v; best = c; }
  };
  for(const c of head.children) consider(c);
  return best ? [best] : [];
}
function kgHeadSig(head){
  const ms = kgHeadMeshes(head);
  return ms.length ? ms[0].geometry.uuid + ":" + ms[0].position.x.toFixed(3) + "," + ms[0].position.y.toFixed(3) + "," + ms[0].position.z.toFixed(3) + ":" + ms[0].scale.x.toFixed(3) + "," + ms[0].scale.y.toFixed(3) : "none";
}
/* project a grid from the brow's corner to the temple onto the head surface, in head-local space */
export function kgProject(V){
  const T = T3(), K = CFG.kuro, [nu, nv] = K.rayGrid, head = V.head;
  const meshes = head ? kgHeadMeshes(head) : [];
  let c, rad;
  if(meshes.length){
    head.updateWorldMatrix(true, true);
    const inv = new T.Matrix4().copy(head.matrixWorld).invert(), b = new T.Box3(), mt = new T.Matrix4();
    mt.multiplyMatrices(inv, meshes[0].matrixWorld); b.copy(meshes[0].geometry.boundingBox).applyMatrix4(mt);
    c = b.getCenter(new T.Vector3()); const sz = b.getSize(new T.Vector3()); rad = [sz.x / 2, sz.y / 2, sz.z / 2];
  } else if(head){ c = new T.Vector3(0, .1, 0); rad = [.24, .27, .27]; }
  else { c = new T.Vector3(0, 1.55, 0); rad = [.2, .22, .22]; }
  const R = Math.max(rad[0], rad[1], rad[2]), eps = Math.max(.003, .024 * R), eps2 = eps * 1.8;
  const pos = new Float32Array(nu * nv * 3), pos2 = new Float32Array(nu * nv * 3), uv = new Float32Array(nu * nv * 2);
  const index = new Uint16Array((nu - 1) * (nv - 1) * 6);
  const rc = meshes.length && T.Raycaster ? new T.Raycaster() : null;
  const d = new T.Vector3(), o = new T.Vector3(), dw = new T.Vector3(), p = new T.Vector3();
  let hits = 0;
  for(let i = 0; i < nu; i++) for(let j = 0; j < nv; j++){
    const th = K.theta[0] + (K.theta[1] - K.theta[0]) * i / (nu - 1), ph = K.phi[0] + (K.phi[1] - K.phi[0]) * j / (nv - 1);
    d.set(-Math.sin(th) * Math.cos(ph), Math.sin(ph), Math.cos(th) * Math.cos(ph));   // face is +z; toward the character's right temple (-x)
    let got = false;
    if(rc){
      o.copy(d).multiplyScalar(R * 3 + .5).add(c); head.localToWorld(o);
      dw.copy(d).negate().transformDirection(head.matrixWorld);
      rc.set(o, dw); rc.far = (R * 3 + .5) * 8;
      const h = rc.intersectObjects(meshes, false);
      if(h.length){ p.copy(h[0].point); head.worldToLocal(p); got = true; hits++; }
    }
    if(!got){ const k = 1 / Math.sqrt((d.x / rad[0]) ** 2 + (d.y / rad[1]) ** 2 + (d.z / rad[2]) ** 2); p.copy(d).multiplyScalar(k).add(c); }
    const q = (i * nv + j) * 3;
    pos[q] = p.x + d.x * eps; pos[q + 1] = p.y + d.y * eps; pos[q + 2] = p.z + d.z * eps;
    pos2[q] = p.x + d.x * eps2; pos2[q + 1] = p.y + d.y * eps2; pos2[q + 2] = p.z + d.z * eps2;
    uv[(i * nv + j) * 2] = i / (nu - 1); uv[(i * nv + j) * 2 + 1] = j / (nv - 1);
  }
  let n = 0;
  for(let i = 0; i < nu - 1; i++) for(let j = 0; j < nv - 1; j++){
    const a = i * nv + j, b2 = (i + 1) * nv + j, c2 = b2 + 1, d2 = a + 1;
    index[n++] = a; index[n++] = b2; index[n++] = d2; index[n++] = b2; index[n++] = c2; index[n++] = d2;
  }
  // the sigil's centre (texture u .29, v .45): where the activation pulse starts
  const si = Math.round(.29 * (nu - 1)), sj = Math.round(.45 * (nv - 1)), sq = (si * nv + sj) * 3;
  const seal = [pos[sq], pos[sq + 1], pos[sq + 2]];
  return { pos, pos2, uv, index, seal, hits, rays: nu * nv, center: [c.x, c.y, c.z], rad, eps, sig: head ? kgHeadSig(head) : "root" };
}
function kgCanvas(w, h){
  try{
    if(!W.document || !document.createElement) return null;
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const g = cv.getContext && cv.getContext("2d"); if(!g || !g.arc) return null;
    return cv;
  }catch(e){ return null; }
}
function kgBuild(model, light, target){
  const T = T3(); if(!T || !model) return null;
  const head = model.parts && model.parts.head && model.parts.head.add ? model.parts.head : null;
  const host = head || (model.root && model.root.add ? model.root : null); if(!host) return null;
  const V = { kg: true, r: REG.kurogami, model, host, head, light: !!light, lite: lite(), objs: [], texs: [], k: 0, kq: -1, target: target || 0, t: 0, vis: 1, fitT: 1, sig: "" };
  try{
    const pr = kgProject(V); V.sig = pr.sig; V.seal = pr.seal; V.hits = pr.hits; V.rays = pr.rays;
    V.cv = kgCanvas(256, 128); V.gcv = kgCanvas(256, 128);
    const geo = arr => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(arr, 3)); g.setAttribute("uv", new T.BufferAttribute(pr.uv.slice(), 2)); g.setIndex(new T.BufferAttribute(pr.index.slice(), 1)); g.computeBoundingSphere(); return g; };
    const mo = { transparent: true, depthWrite: false, opacity: 0, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 };
    if(V.cv && T.CanvasTexture){ V.tex = null; const tx = new T.CanvasTexture(V.cv); V.texs.push(tx); mo.map = tx; } else mo.color = 0x07070a;
    const decal = new T.Mesh(geo(pr.pos), new T.MeshBasicMaterial(mo)); decal.name = "mkKgSeal"; decal.renderOrder = 3; decal.frustumCulled = false;
    host.add(decal); V.decal = decal; V.objs.push(decal);
    const go = { transparent: true, depthWrite: false, opacity: 0, side: T.DoubleSide, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 };
    if(V.gcv && T.CanvasTexture){ const tx = new T.CanvasTexture(V.gcv); V.texs.push(tx); go.map = tx; } else go.color = 0xc4102e;
    const glow = new T.Mesh(geo(pr.pos2), new T.MeshBasicMaterial(go)); glow.name = "mkKgGlow"; glow.renderOrder = 4; glow.frustumCulled = false;
    host.add(glow); V.glow = glow; V.objs.push(glow);
    kgPaint(V, 0);
  }catch(e){ console.warn("kurogami vis", e); disposeVis(V); return null; }
  return V;
}
function kgPaint(V, q){
  V.kq = q;
  try{ if(V.cv){ paintKurogami(V.cv.getContext("2d"), q, false, 256, 128); V.texs[0] && (V.texs[0].needsUpdate = true); } }catch(e){}
  try{ if(V.gcv){ paintKurogami(V.gcv.getContext("2d"), q, true, 256, 128); const tx = V.texs[V.cv ? 1 : 0]; tx && (tx.needsUpdate = true); } }catch(e){}
}
/* gear or a g3d body loading after the seal was built changes the head: re-project in place (same buffers) */
function kgRefit(V){
  if(!V.head) return false;
  const s = kgHeadSig(V.head); if(s === V.sig) return false;
  const pr = kgProject(V); V.sig = pr.sig; V.seal = pr.seal; V.hits = pr.hits;
  for(const [m, arr] of [[V.decal, pr.pos], [V.glow, pr.pos2]]){ if(!m) continue; const a = m.geometry.attributes.position; a.array.set(arr); a.needsUpdate = true; m.geometry.computeBoundingSphere(); }
  if(V.decal && V.decal.parent !== V.head){ V.head.add(V.decal); V.glow && V.head.add(V.glow); }
  return true;
}
function kgDrop(V, key){ const o = V[key]; if(!o) return; const i = V.objs.indexOf(o); if(i >= 0) V.objs.splice(i, 1); try{ o.parent && o.parent.remove(o); o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }catch(e){} V[key] = null; }
function kgStep(V, dt, t, fadeStart, base){
  const T = T3(), r = REG.kurogami, K = CFG.kuro;
  V.t += dt; if(V.t > 1e4) V.t -= 1e4;   // bounded phase for very long sessions
  V.vis = fadeStart ? Math.max(0, 1 - (t - fadeStart) / r.animOutMs) : 1;
  if(V.k !== V.target){ const ms = V.target > V.k ? r.animInMs : r.animOutMs, d = dt * 1000 / ms; V.k = V.target > V.k ? Math.min(V.target, V.k + d) : Math.max(V.target, V.k - d); }
  const q = Math.round(V.k * 10) / 10; if(q !== V.kq) kgPaint(V, q);
  const pulse = .8 + .2 * Math.sin(V.t * 2.4);
  if(V.decal) V.decal.material.opacity = (.86 + .14 * V.k) * V.vis;
  if(V.glow) V.glow.material.opacity = V.k * (V.lite ? .3 : .45) * pulse * V.vis * (base == null ? 1 : base);
  // black chakra aura (ring at the feet; a faint halo only on your own body)
  const root = V.model && V.model.root;
  if(T && root && root.add){
    if(V.k > .02 && !V.ring){
      const ring = new T.Mesh(new T.RingGeometry(.65, .9, V.lite ? 24 : 40), new T.MeshBasicMaterial({ color: r.fx.ring, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = .05; ring.name = "mkRing"; root.add(ring); V.ring = ring; V.objs.push(ring);
      if(!V.light){ const halo = new T.Mesh(new T.CylinderGeometry(.5, .7, 2.1, V.lite ? 10 : 16, 1, true), new T.MeshBasicMaterial({ color: 0x0a0006, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
        halo.position.y = 1.05; halo.name = "mkHalo"; root.add(halo); V.halo = halo; V.objs.push(halo); }
    }
    if(V.k <= .005 && V.target === 0){ kgDrop(V, "ring"); kgDrop(V, "halo"); }
    if(V.ring){ V.ring.material.opacity = .4 * V.k * V.vis; V.ring.rotation.z -= dt * .7; const s = 1 + .06 * Math.sin(V.t * 1.7); V.ring.scale.set(s, s, s); }
    if(V.halo){ V.halo.material.opacity = .13 * V.k * pulse * V.vis; V.halo.rotation.y += dt * .5; }
    if(!V.pulseT0 && V.pulse) kgDrop(V, "pulse");
    if(!V.waveT0 && V.wave) kgDrop(V, "wave");
    // activation pulses from the brow
    if(V.pulseT0){
      const e = (t - V.pulseT0) / r.animInMs;
      if(e >= 1 || V.light){ kgDrop(V, "pulse"); V.pulseT0 = 0; }
      else {
        if(!V.pulse && V.host){ const m = new T.Mesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: 0x2a0008, transparent: true, opacity: 0, depthWrite: false })); m.name = "mkKgPulse"; if(V.seal) m.position.set(V.seal[0], V.seal[1], V.seal[2]); V.host.add(m); V.pulse = m; V.objs.push(m); }
        const f = (e * 3) % 1, s = .03 + .11 * f; V.pulse.scale.set(s, s, s); V.pulse.material.opacity = .55 * (1 - f) * (1 - e * .3);
      }
    }
    // the distortion wave: out on waking, back in on sleeping
    if(V.waveT0){
      const e = (t - V.waveT0) / K.waveMs;
      if(e >= 1){ kgDrop(V, "wave"); V.waveT0 = 0; }
      else {
        if(!V.wave){ const w = new T.Mesh(new T.RingGeometry(.4, .52, V.lite ? 24 : 48), new T.MeshBasicMaterial({ color: 0x8a0018, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); w.rotation.x = -Math.PI / 2; w.position.y = .08; w.name = "mkKgWave"; root.add(w); V.wave = w; V.objs.push(w); }
        const s = V.waveDir > 0 ? 1 + 3 * e : 3.5 - 3 * e; V.wave.scale.set(s, s, s); V.wave.material.opacity = .32 * (1 - e);
      }
    }
  }
}
function kgWant(){
  const prof = S.prof, pl = S.player;
  if(!prof || !pl || pl.dead || !pl.model || !isOwner()) return false;
  return equipped(prof) === "kurogami" || (S.activeId === "kurogami" && S.phase !== "idle");
}
function kgTick(dt, t){
  const pl = S.player;
  if(!kgWant()){ kgDispose(); kgFlash(t); return; }
  if(S.kv && S.kv.model !== pl.model) kgDispose();
  if(!S.kv){ S.kv = kgBuild(pl.model, false, 0); if(!S.kv){ kgFlash(t); return; } }
  const V = S.kv;
  V.target = (S.activeId === "kurogami" && (S.phase === "in" || S.phase === "on")) ? 1 : 0;
  V.fitT -= dt; if(V.fitT <= 0){ V.fitT = 1; try{ kgRefit(V); }catch(e){} }
  kgStep(V, dt, t, 0, 1);
  if(kgOnNow()){
    const g = S.game;
    KG.auraT -= dt;
    if(KG.auraT <= 0 && g && g.fx && g.fx.emit && pl.pos){
      const L = lite(); KG.auraT = L ? CFG.kuro.auraEveryLite : CFG.kuro.auraEvery;
      try{ const p = pl.pos.clone ? pl.pos.clone() : { ...pl.pos }; p.y += .6 + Math.random() * 1.2; g.fx.emit(p, { n: L ? 1 : 3, color: 0x050507, color2: 0xc4102e, speed: 1.1, up: 1, life: .7, size: .3 }); }catch(e){}
    }
  }
  kgFlash(t);
  KG.lastCh = pl.chakra || 0;
}
function kgDispose(){ if(S.kv){ disposeVis(S.kv); S.kv = null; } }
function kgFlash(t){
  try{
    if(!W.document || !document.body) return;
    const e = (t - S.kgFlashT) / CFG.kuro.flashMs, on = e >= 0 && e < 1;
    if(!on && !S.kgFlashOn) return;
    let f = document.getElementById("mkKgFlash");
    if(!f){ if(!on) return; css(); f = el("div"); f.id = "mkKgFlash"; document.body.appendChild(f); }
    S.kgFlashOn = on;
    f.style.display = on ? "block" : "none"; f.style.opacity = on ? String(Math.round((1 - e) * 100) / 100) : "0";
  }catch(err){}
}

/* ---------- the art (original): canvas 256x128, u: brow corner -> temple, v: up ---------- */
function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const KB = [   // primary branches: x, y, angle, length, width, curve, start (0..1 reach order)
  [96, 58, -.38, 116, 6, .75, 0], [97, 72, .1, 136, 5, -.5, .05], [88, 88, .72, 62, 4.5, -.6, .15], [52, 60, -2.8, 42, 4.5, -.5, .1], [68, 42, -1.75, 26, 4, .6, .2]
];
function blade(g, x0, y0, a, len, w, cu, f, glow, crimson){
  if(f <= 0) return null;
  const dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
  const cx = x0 + dx * len * .5 + nx * len * cu * .5, cy = y0 + dy * len * .5 + ny * len * cu * .5, ex = x0 + dx * len, ey = y0 + dy * len;
  const pt = s => { const u = 1 - s; return [u * u * x0 + 2 * u * s * cx + s * s * ex, u * u * y0 + 2 * u * s * cy + s * s * ey]; };
  const N = 10, L = [], R = [];
  for(let i = 0; i <= N; i++){
    const s = f * i / N, p = pt(s), p2 = pt(Math.min(1, s + .01)), tx = p2[0] - p[0], ty = p2[1] - p[1], tl = Math.hypot(tx, ty) || 1;
    const hw = w * .5 * Math.pow(1 - s, .8) * (i === N ? 0 : 1);
    L.push([p[0] - ty / tl * hw, p[1] + tx / tl * hw]); R.push([p[0] + ty / tl * hw, p[1] - tx / tl * hw]);
  }
  const tip = pt(f);
  if(glow){
    g.beginPath(); g.moveTo(x0, y0); for(let i = 1; i <= N; i++){ const p = pt(f * i / N); g.lineTo(p[0], p[1]); } g.stroke();
  } else {
    g.beginPath(); g.moveTo(L[0][0], L[0][1]); for(const p of L) g.lineTo(p[0], p[1]); g.lineTo(tip[0], tip[1]); for(let i = R.length - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath(); g.fill();
    if(crimson && f > .2 && w >= 3){ const sv = g.strokeStyle, lw = g.lineWidth; g.strokeStyle = crimson; g.lineWidth = Math.max(.6, w * .13); g.beginPath(); const a0 = pt(.12); g.moveTo(a0[0], a0[1]); for(let i = 2; i <= 8; i++){ const p = pt(f * .7 * i / 8); g.lineTo(p[0], p[1]); } g.stroke(); g.strokeStyle = sv; g.lineWidth = lw; }
  }
  return { pt, tip };
}
function branch(g, b, reach, depth, glow, crimson, rnd){
  const [x, y, a, len, w, cu, s0] = b, span = len / 160, f = Math.max(0, Math.min(1, (reach - s0) / span));
  const B = blade(g, x, y, a, len, w, cu, f, glow, crimson); if(!B) return;
  if(depth < 2){
    for(const [at, side] of [[.42, 1], [.68, -1]]){
      if(f < at) continue;
      const p = B.pt(at), p2 = B.pt(at + .02), ang = Math.atan2(p2[1] - p[1], p2[0] - p[0]) + side * (.55 + rnd() * .25);
      branch(g, [p[0], p[1], ang, len * (.38 - depth * .1), w * .55, cu * -.8 * side, s0 + at * span], reach, depth + 1, glow, crimson, rnd);
    }
  }
  if(depth === 0 && f >= 1 && !glow){ // a hooked barb at each primary tip
    const t2 = B.pt(.97), ang = Math.atan2(B.tip[1] - t2[1], B.tip[0] - t2[0]);
    blade(g, B.tip[0], B.tip[1], ang + 2.4, w * 2.2, w * .7, .4, 1, false, null);
  }
}
/* k: 0 = dormant ink, 1 = awakened (spread across the temple). glow = the crimson light layer */
export function paintKurogami(g, k, glow, w, h){
  if(!g) return;
  w = w || 256; h = h || 128;
  g.clearRect(0, 0, w, h); g.save(); g.scale(w / 256, h / 128);
  g.lineCap = "round"; g.lineJoin = "round";
  const rnd = rng(0x6b6b17), reach = .45 + .55 * k, crimson = k > .5 ? "#c4102e" : "#6a0614";
  if(glow){
    g.globalAlpha = Math.min(1, .25 + k); g.strokeStyle = "#ff1a3c"; g.lineWidth = 2.2; g.shadowColor = "#ff1a3c"; g.shadowBlur = 8;
  } else { g.fillStyle = "#060607"; g.strokeStyle = "#060607"; g.globalAlpha = 1; }
  for(const b of KB) branch(g, b, reach, 0, glow, glow ? null : crimson, rnd);
  // the central symbol
  const cx = 74, cy = 66;
  g.save(); g.translate(cx, cy);
  if(!glow){
    g.lineWidth = 3.2; g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.stroke();                 // the seal ring
    for(let i = 0; i < 8; i++){ const a = i / 8 * Math.PI * 2 + .2; g.beginPath(); g.moveTo(Math.cos(a - .09) * 23, Math.sin(a - .09) * 23); g.lineTo(Math.cos(a) * (28 + (i % 2) * 4), Math.sin(a) * (28 + (i % 2) * 4)); g.lineTo(Math.cos(a + .09) * 23, Math.sin(a + .09) * 23); g.closePath(); g.fill(); }   // celestial rays
    blade(g, -9, -20, -2.05, 24, 6, .7, 1, false, null); blade(g, 9, -20, -1.09, 24, 6, -.7, 1, false, null);   // demon horns
    g.beginPath(); g.arc(0, 0, 17, 0, Math.PI * 2); g.fill();                                       // crescent
    g.save(); g.globalCompositeOperation = "destination-out"; g.beginPath(); g.arc(5, -4, 14, 0, Math.PI * 2); g.fill(); g.restore();
    g.strokeStyle = crimson; g.lineWidth = 1.6; g.beginPath();                                      // three-hooked sigil
    for(let i = 0; i < 3; i++){ const a = Math.PI / 2 + i * 2.094, b2 = a + 2.094; g.moveTo(Math.cos(a) * 11, Math.sin(a) * 11); g.lineTo(Math.cos(b2) * 11, Math.sin(b2) * 11); g.moveTo(Math.cos(a) * 11, Math.sin(a) * 11); g.quadraticCurveTo(Math.cos(a + .5) * 15, Math.sin(a + .5) * 15, Math.cos(a + .8) * 12, Math.sin(a + .8) * 12); }
    g.stroke();
    // ☯ heart: a black and a crimson tomoe
    g.fillStyle = crimson; g.beginPath(); g.arc(0, 0, 5.5, -Math.PI / 2, Math.PI / 2); g.arc(0, 2.75, 2.75, Math.PI / 2, -Math.PI / 2, true); g.arc(0, -2.75, 2.75, Math.PI / 2, -Math.PI / 2); g.fill();
    g.fillStyle = "#060607"; g.beginPath(); g.arc(0, 0, 5.5, Math.PI / 2, Math.PI * 1.5); g.arc(0, -2.75, 2.75, -Math.PI / 2, Math.PI / 2, true); g.arc(0, 2.75, 2.75, -Math.PI / 2, Math.PI / 2); g.fill();
    g.fillStyle = crimson; g.beginPath(); g.arc(0, -2.75, 1, 0, Math.PI * 2); g.fill(); g.fillStyle = "#060607"; g.beginPath(); g.arc(0, 2.75, 1, 0, Math.PI * 2); g.fill();
  } else {
    g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.stroke();
  }
  g.restore();
  // ink speckles along the strokes (only where the mark has reached)
  if(!glow){ g.fillStyle = "#060607"; g.globalAlpha = .7; for(let i = 0; i < 18; i++){ const b = KB[i % KB.length], s = rnd(), x = b[0] + Math.cos(b[2]) * b[3] * s + (rnd() - .5) * 10, y = b[1] + Math.sin(b[2]) * b[3] * s + (rnd() - .5) * 10; if(b[6] + s * b[3] / 160 > reach) continue; g.beginPath(); g.arc(x, y, .6 + rnd() * 1.2, 0, Math.PI * 2); g.fill(); } }
  // soft edges: strokes that reach the patch border fade out instead of ending in a cut
  try{
    if(g.createLinearGradient){
      g.globalAlpha = 1; g.shadowBlur = 0; g.globalCompositeOperation = "destination-out";
      for(const [x0, y0, x1, y1, rx, ry, rw, rh] of [[0, 0, 0, 10, 0, 0, 256, 10], [0, 128, 0, 118, 0, 118, 256, 10], [256, 0, 240, 0, 240, 0, 16, 128], [0, 0, 6, 0, 0, 0, 6, 128]]){
        const gr = g.createLinearGradient(x0, y0, x1, y1); if(!gr || !gr.addColorStop) break;
        gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(rx, ry, rw, rh);
      }
      g.globalCompositeOperation = "source-over";
    }
  }catch(e){}
  g.restore();
}

/* ---------- HUD + menu ---------- */
function kgHudLines(r, on, cd){
  const t = now();
  if(on){
    if(S.phase === "in") return { frac: 1, line1: r.fullName + " awakening", line2: r.title };
    const veil = KG.guardT && t < KG.guardT ? "holding" : t >= KG.guardReady ? "ready" : fmtT(KG.guardReady - t);
    return { frac: KG.res / CFG.kuro.resMax,
      line1: r.fullName + " \u00b7 Active, until you turn it off \u00b7 " + fmtT(t - S.onSince, true),
      line2: r.title + (S.scale < 1 ? " (halved)" : "") + " \u00b7 Resonance " + (KG.armed ? "FULL, next jutsu empowered" : Math.round(KG.res) + "%") + (KG.empT && t < KG.empT ? " \u00b7 EMPOWERED" : "") + " \u00b7 Black Veil " + veil };
  }
  if(cd > 0) return { frac: cd / (r.dr.cooldownSec * 1000), line1: r.fullName + " \u00b7 cooldown " + fmtT(cd), line2: "Dormant" };
  return { frac: 0, line1: r.fullName + " \u00b7 ready", line2: "Dormant" };
}
function kgMenuSig(prof){
  const on = S.activeId === "kurogami" && S.phase !== "idle";
  return [Math.ceil(cooldownLeft("kurogami", prof) / 1000), on ? Math.floor((now() - S.onSince) / 1000) : -1, Math.round(KG.res), KG.armed, KG.guardT > 0, KG.empT > 0];
}
export const KG_PASSIVE = [
  "Black Divine Authority: your jutsu can't be broken by enemy chakra pressure or disruption.",
  "Sovereign Flow: cast while above 50% chakra and 20% of the cost flows back (up to 40).",
  "Black Veil: when health falls to 25%, the veil lifts you to 35% and cuts damage taken by a further 50% for 3 s. Recharges in 3 min.",
  "Kurogami Resonance: builds +12 per jutsu, +3 per hit taken, +1.5/s in combat; fades 3/s out of combat. When full, your next jutsu is free and +25% jutsu damage for 1.5 s, then it resets. Full resonance unused for 30 s settles back to 50%."
];
try{ globalThis.__slJN && globalThis.__slJN.mod("marks", { REGISTRY, KG_PASSIVE }); }catch(e){} function kgModel(r, prof, m){
  const t = now(), on = S.activeId === r.id && S.phase !== "idle" && S.phase !== "out";
  return { id: r.id, owner: true, known: true, name: r.fullName, glyph: r.glyph, title: r.title, rarity: r.rarity, desc: r.desc,
    buffs: buffLines(r.id), passive: KG_PASSIVE.slice(), drawbacks: drawbackLines(r.id), equipped: m.eq === r.id, active: on,
    activeMs: on && S.phase === "on" ? t - S.onSince : 0, cooldownMs: cooldownLeft(r.id, prof), resonance: on ? Math.round(KG.res) : 0, armed: on && KG.armed,
    veil: !on ? "" : KG.guardT && t < KG.guardT ? "holding" : t >= KG.guardReady ? "ready" : "recharging " + fmtT(KG.guardReady - t) };
}
function kgCard(it){
  const r = REG.kurogami, c = el("div", "mkCard kgc" + (it.equipped ? " eq" : "")); c.style.setProperty("--mk", r.css);
  const t = el("div", "t"); const g = el("span", "g", r.glyph); g.style.color = r.css; g.style.background = "#000"; t.appendChild(g); t.appendChild(el("b", "", it.name + " \u00b7 " + it.title)); c.appendChild(t);
  c.appendChild(el("div", "sec", it.rarity + " \u00b7 Owner-exclusive"));
  const pv = el("canvas", "kgp"); pv.width = 256; pv.height = 128;
  try{ const x = pv.getContext && pv.getContext("2d"); if(x && x.arc){ paintKurogami(x, it.active ? 1 : 0, false, 256, 128); if(it.active){ x.globalCompositeOperation = "lighter"; paintKurogami(x, 1, true, 256, 128); x.globalCompositeOperation = "source-over"; } } }catch(e){}
  c.appendChild(pv);
  c.appendChild(el("div", "d", it.desc));
  c.appendChild(el("div", "bf", "Status: " + (it.active ? "ACTIVE \u00b7 Active, until you turn it off \u00b7 active " + fmtT(it.activeMs, true) : "Inactive (dormant mark)") + (it.equipped ? " \u00b7 equipped" : " \u00b7 not equipped")));
  c.appendChild(el("div", "bf", "While active: " + it.buffs.join(", ")));
  for(const p of it.passive) c.appendChild(el("div", "bf", p));
  c.appendChild(el("div", "bf", "Resonance: " + (it.active ? (it.armed ? "FULL, next jutsu empowered" : it.resonance + "%") + " \u00b7 Black Veil " + it.veil : "dormant")));
  c.appendChild(el("div", "bf", "Cooldown: " + (it.cooldownMs > 0 ? fmtT(it.cooldownMs) + " left" : "ready") + " (" + fmtT(r.dr.cooldownSec * 1000) + " from each activation)"));
  c.appendChild(el("div", "bf", "Cost: " + it.drawbacks.join(", ")));
  const row = el("div", "row");
  const btn = (label, fn) => { const b = el("button", "btn small", label); b.type = "button"; b.addEventListener("click", ev => { ev.stopPropagation(); fn(); S.menuSig = ""; }); row.appendChild(b); return b; };
  if(it.equipped){ btn("Unequip", () => equip(null)); btn(it.active ? "Deactivate" : "Activate", () => toggle("menu")); }
  else btn("Equip", () => equip(it.id));
  c.appendChild(row);
  return c;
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
/* ---------- read-only catalog view (up22 Mark Catalog) ----------
   Fresh copies of the live config and the player's mark state. Never writes the profile,
   never calls migrate() or save(), never grants anything. Kurogami's details are only
   included for the owner session (isOwner()); everyone else gets its name and rarity only. */
const cpy = o => { try{ return o == null ? o : JSON.parse(JSON.stringify(o)); }catch(e){ return null; } };
export function markArt(g, id, k){ const r = REG[id]; if(!g || !r || r.owner) return false; paintMark(g, r, k == null ? 1 : k); return true; }
export function catalogView(prof){
  prof = prof || profile();
  const owner = isOwner(), m = prof && prof.mm && typeof prof.mm === "object" && !Array.isArray(prof.mm) ? prof.mm : null, t = wall();
  const keys = W.SL && W.SL.settings && W.SL.settings.keys;
  const has = id => { try{ const e = m && m.d && m.d[id]; return !!(e && e.h && e.h === sig(prof, id, e)); }catch(x){ return false; } };
  const exOn = !!(m && m.ex && isFinite(m.ex.until) && m.ex.until > t);
  const out = { owner, key: markKey(keys), pvpScale: CFG.pvpScale, lowChakraFrac: CFG.lowChakraFrac, armorCeil: CFG.armorCeil,
    exhaust: exOn ? { id: String(m.ex.id), ms: m.ex.until - t } : null, marks: [] };
  for(const r of REGISTRY){
    if(r.owner && !owner){ out.marks.push({ id: r.id, code: r.code, owner: true, locked: true, known: false, name: r.fullName || r.name, rarity: r.rarity || "Secret" }); continue; }
    const known = r.owner ? owner : has(r.id);
    if(!known){ out.marks.push({ id: r.id, code: r.code, known: false, rarity: r.rarity || null, whisper: r.whisper || "" }); continue; }
    const e = m && m.d && m.d[r.id];
    const active = S.activeId === r.id && (S.phase === "in" || S.phase === "on");
    let cd = m && m.cd && isFinite(m.cd[r.id]) ? m.cd[r.id] : 0;
    if(r.owner){ cd = Math.max(cd, kgCdEnd(prof, m)); const lim = t + r.dr.cooldownSec * 1000; if(cd > lim) cd = lim; }
    const o = { id: r.id, code: r.code, known: true, owner: !!r.owner, name: r.name, fullName: r.fullName || r.name, glyph: r.glyph, title: r.title,
      css: r.css, css2: "#" + (r.color2 >>> 0).toString(16).padStart(6, "0"), part: r.part, rarity: r.rarity || null, desc: r.desc, whisper: r.whisper || "",
      method: r.unlock && r.unlock.method, buffsRaw: cpy(r.buffs) || {}, malus: cpy(r.malus) || {}, passiveRaw: cpy(r.passive) || {}, caps: cpy(r.caps || CFG.caps),
      dr: cpy(r.dr) || {}, buffLines: buffLines(r.id), drawbackLines: drawbackLines(r.id),
      equipped: !!(m && m.eq === r.id), active, phase: active ? S.phase : "idle", cooldownMs: cd ? Math.max(0, cd - t) : 0,
      exhaustMs: exOn && m.ex.id === r.id ? m.ex.until - t : 0,
      at: e && isFinite(e.at) ? e.at : 0, via: e && e.via ? String(e.via) : (r.owner ? "owner" : "") };
    if(r.owner){ o.kuro = cpy(CFG.kuro); o.passive = KG_PASSIVE.slice(); o.resonance = active ? Math.round(KG.res) : 0; o.armed = active && KG.armed;
      o.activeMs = active && S.phase === "on" ? now() - S.onSince : 0; }
    out.marks.push(o);
  }
  return out;
}
export const api = { CFG, REG, S, isOwner, discover, isDiscovered, mm, toast, sound, now, wall, profile, game, ctx: ctxC, openWorldOn, bleachOn, isMobile, save, catalogView, markArt };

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
export function boot(){ if(W.__slMarksOff === true) return; /*up113 shelve*/
  try{
    W.__SL2statMod = statMod; W.__SL2jmod = jmod; W.__SL2markMod = mod;
    W.__SL2mkix = pl => { try{ return S.ext && S.ext.interactTarget ? S.ext.interactTarget(pl) : null; }catch(e){ return null; } };
    try{ if(W.SL) W.SL.marks = api; }catch(e){}
    if(!S.keyBound && W.addEventListener){ S.keyBound = true; W.addEventListener("keydown", onKey); W.addEventListener("pagehide", () => { try{ if(S.phase !== "idle") deactivate("unload"); visOff(true); kgDispose(); clearRemote(); }catch(e){} }); }
    attach();
  }catch(e){ console.warn("marks boot", e); }
}
export const __test = { S, tick: tickBody, attachState, rawMods, effScale, mpSend, clearRemote, PARTS, menuModel, buildVis, kgProject, kgHeadMeshes, paintKurogami, kgOnJutsu, set ext(v){ S.ext = v; } };
