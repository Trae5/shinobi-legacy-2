// wm.js - Shinobi Legacy: Remastered, up104 "Weapon Mastery" (mastery ranks, weapon skill trees, weapon arts,
// Resonance, identities, rewards, loadouts). Loaded from index.html as <script type="module" src="wm.js?v=up104">.
// Installs globalThis.SLWM. game.js calls it from four small unique hooks (each is a no-op when this file is missing):
//   SLWM.sync(profile)          end of bs()   (save sanitizer, after SLSkills.sync): migrate + validate profile.wm
//   SLWM.stat(derived, profile) in Oo()       (after SLSkills.stat): crit, crit dmg, attack speed, armour, speed...
//   SLWM.hit(game, target, hit) start of ot() (applyHit): weapon damage factor, evasion, XP / resonance bookkeeping
//   SLWM.tiles(mk)              Shinobi Menu "Life & Character" row: the Weapons tile
// Everything else (arts, input, HUD, touch buttons, VFX, network check) runs from this module's own frame loop and
// reuses the game's own systems: applyHit for every hit, spawnProjectile for every projectile, fx / sfx / bus / toasts,
// anim.js for poses. Separate from the character Skill Tree (profile.skills); see README "Stacking".
import * as D from "./wm_data.js?v=up104";
import * as K from "./wm_core.js?v=up104";
export { D as DATA, K as CORE };
export const VERSION = "wm104.1";
const W = globalThis;
const { ARTS, CATS, CAT, RES, AWAKEN, IDENT, XP, FINISHERS } = D;
export const stats = { hits: 0, arts: 0, refused: {}, xp: 0, xpCapped: 0, kills: 0, awakens: 0, errors: 0, lastErr: "", ticks: 0, net: 0, netBad: 0 };
const err = e => { stats.errors++; stats.lastErr = String(e && e.message || e); };
const num = (v, d = 0) => { v = Number(v); return Number.isFinite(v) ? v : d; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const now = () => (W.performance && performance.now ? performance.now() : Date.now()) / 1000;
export const ctx = () => { try { return typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { return null; } };
const SLg = () => W.SL || null;
const game = () => { const S = SLg(); return S && S.game || null; };
const player = () => { const g = game(); return g && g.player || null; };
const profile = () => { const S = SLg(); return S && S.profile || null; };
function emit(k, v){ try { const c = ctx(); c && c.bus && c.bus.emit(k, v); } catch (e) {} }
export function toast(text, kind = "good", quiet){ emit("toast", { text, kind, quiet: !!quiet }); }
const sfx = k => { try { const c = ctx(); c && c.sfx && c.sfx[k] && c.sfx[k](); } catch (e) {} };

/* ================================================================== weapon -> category / identity */
export function classify(id){
  if(!id) return null;
  if(D.REGISTRY[id]) return { id, ...D.REGISTRY[id] };
  if(D.SKIN_BASE[id]) return { id, cat: D.SKIN_BASE[id] };
  let name = ""; try { const c = ctx(); const it = c && c.ITEMS && c.ITEMS[id]; if(it && it.slot && it.slot !== "weapon") return null; name = it && it.name || ""; } catch (e) {}
  const s = id + " " + name; for(const [re, c] of D.WORDS) if(re.test(s)) return { id, cat: c };
  return null;
}
// extra registry entries (later updates / up105 partners register their weapon forms here)
export function register(id, entry){ if(id && entry && CAT[entry.cat]) D.REGISTRY[id] = entry; }
export function equipped(p = profile()){
  try { const id = p && p.equipment && p.equipment.weapon; const w = classify(id);
    const o = W.__slWmOverride && W.__slWmOverride(p); if(o && CAT[o.cat]) return o;   // up105 weapon form
    return w; } catch (e) { return null; }
}

/* ================================================================== live runtime state (not saved) */
const R = {
  cd: {}, art: null, q: [], buffs: {}, dots: new Map(), marks: new Map(), tgtXp: new WeakMap(), win: [], bwin: [],
  res: { on: 0, t: 0, cd: 0, stage: 0, cat: null, special: 0, lastGain: 0 }, lastInput: now(), lastHitTaken: 0, lastHurtBy: null,
  dummyDay: "", dummy: {}, pending: [], combo: { t: 0 }, fin: 0, sheathe: 0, nextLight: 0, toll: 0, counter: null,
  pvpFoe: {}, net: { at: 0, rev: -1, flag: 0 }, lastCat: null,
};
export const runtime = R;
const W_INPUT = ["keydown", "pointerdown", "touchstart", "mousemove", "wheel"];

/* ================================================================== effects for the equipped weapon */
let TOTC = { key: "", t: {} };
export function fx(p = profile(), w = equipped(p)){
  if(!p || !w) return {};
  const W0 = K.state(p), key = w.cat + "|" + (w.ident || "") + "|" + W0.rev + "|" + (R.res.on ? R.res.stage : 0) + "|" + Object.keys(R.buffs).join(",");
  if(TOTC.key === key) return TOTC.t;
  const t = K.totals(p, w.cat, w.ident);
  if(R.res.on && R.res.cat === w.cat){ const S = RES.stages[R.res.stage - 1], A = AWAKEN[w.cat];
    for(const [k, v] of Object.entries(A.extra)) t[k] = (t[k] || 0) + v * R.res.stage; t.resDmg = S.dmg; t.atk = (t.atk || 0) + S.atk; }
  for(const b of Object.values(R.buffs)) if(b.fx) for(const [k, v] of Object.entries(b.fx)) if(typeof v === "number") t[k] = (t[k] || 0) + v;
  const c = K.capped(t); c.resDmg = t.resDmg || 0; TOTC = { key, t: c }; return c;
}
const invalidate = () => { TOTC.key = ""; };

/* ================================================================== hooks: sync / stat */
export function sync(p){ try { K.sync(p); invalidate(); } catch (e) { err(e); } return p; }
export function stat(r, p){
  try {
    if(!r || !p || !p.wm) return r;
    const w = equipped(p); if(!w) return r;
    const t = fx(p, w);
    if(t.crit) r.crit = (r.crit || 0) + t.crit;
    if(t.critDmg) r.critMul = (r.critMul || 1.75) * (1 + t.critDmg);
    if(t.atk) r.atkT = Math.max(.6, (r.atkT || 1) * (1 - Math.min(.3, t.atk)));
    if(t.combo) r.finMul = (r.finMul || 1) * (1 + t.combo);
    if(t.armor) r.armor = Math.min(.9, (r.armor || 0) + t.armor);
    if(t.spd) r.speed = (r.speed || 0) * (1 + t.spd);
    if(t.stam) r.staminaRegen = (r.staminaRegen || 0) * (1 + t.stam);
    if(t.regen) r.chakraRegen = (r.chakraRegen || 0) * (1 + t.regen);
    r.wmCat = w.cat;
  } catch (e) { err(e); }
  return r;
}
function refresh(){ try { const pl = player(); pl && pl.refreshStats && pl.refreshStats(); } catch (e) {} invalidate(); }

/* ================================================================== hook: hit (start of applyHit) */
export const isPvp = e => !!(e && typeof e.onBlock === "function" && "lastHp" in e && !e.isDummy && (() => { const g = game(); return g && g.mp && g.mp.duel; })());
const behind = (pl, e) => { const fy = e.yaw || 0, fx0 = Math.sin(fy), fz = Math.cos(fy), dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1; return (dx * fx0 + dz * fz) / d < -.3; };
// the up103 Skill Tree runs right after this in ot() and caps its own multiplier at HIT_LIMITS.outMax / pvpOutMax
export function stackCap(){ let H = null; try { H = W.SLSkills && W.SLSkills.DATA && W.SLSkills.DATA.HIT_LIMITS; } catch (e) {}
  if(!H) return D.DMG_CAP;
  return { pve: Math.max(1, Math.min(D.DMG_CAP.pve, D.STACK.pve / num(H.outMax, 2))), pvp: Math.max(1, Math.min(D.DMG_CAP.pvp, D.STACK.pvp / num(H.pvpOutMax, 1.2))) }; }
export function dmgFactor(pl, e, t, h, w){
  let F = 1 + (t.dmg || 0) + (t.resDmg || 0);
  const m = R.marks.get(e); if(m) F += m.amp;
  if(e._wmSunder && e._wmSunder.until > now()) F += e._wmSunder.v;
  if(e.maxHp && e.hp / e.maxHp < .3) F += t.exec || 0;
  if(h.wmExec && e.maxHp && e.hp / e.maxHp < .3) F += h.wmExec;
  if(behind(pl, e)) F += (t.backstab || 0) + (h.wmBackstab || 0);
  if(t.grudge && R.lastHurtBy === e) F += t.grudge;
  if(t.still && now() - R.lastHitTaken > 3) F += t.still;
  if(!h.wm && R.nextLight > now() && /^light/.test(pl.state)){ F += t.sheathe || 0; R.nextLight = 0; }
  const cap = stackCap();
  if(isPvp(e)) return clamp(1 + (F - 1) * D.PVP_SCALE, .5, cap.pvp);
  return clamp(F, .5, cap.pve);
}
export function hit(g, e, h){
  try {
    if(!g || !e || !h || e.dead) return;
    const pl = g.player; if(!pl) return;
    if(e === pl){ onIncoming(pl, h); return; }
    if(h.from !== pl || h.kind === "jutsu" || h.wmSkip) return;
    const p = pl.profile || profile(), w = equipped(p); if(!w) return;
    const t = fx(p, w);
    h.dmg = num(h.dmg) * dmgFactor(pl, e, t, h, w);
    if(h.wm && t.knock && h.knock) h.knock *= 1 + t.knock;
    if(R.res.on && R.res.cat === w.cat && AWAKEN[w.cat].stagger && R.res.stage >= 2) h.stun = Math.max(h.stun || 0, .25);
    R.pending.push({ e, hp0: num(e.hp), h, w, st: pl.state, pvp: isPvp(e) });
    if(R.pending.length === 1) (W.queueMicrotask || (f => Promise.resolve().then(f)))(settle);
  } catch (er) { err(er); }
}
function onIncoming(pl, h){
  R.lastHitTaken = now(); if(h.from && h.from !== pl) R.lastHurtBy = h.from;
  const p = pl.profile || profile(), w = equipped(p); if(!w) return;
  const t = fx(p, w);
  if(h.kind !== "jutsu" && t.evade && Math.random() < t.evade && !(pl.invulnT > 0)){ pl.invulnT = .06; emitDmg(pl, "Slip"); return; }
  if(R.art && t.artArmor) h.dmg = num(h.dmg) * (1 - t.artArmor);
  if(R.buffs.spin && R.buffs.spin.deflect && h.kind !== "melee" && h.kind !== "jutsu"){ h.dmg = 0; h.knock = 0; emitDmg(pl, "Deflect"); }
  if(pl.wmShield > 0 && h.dmg > 0){ const a = Math.min(pl.wmShield, num(h.dmg)); pl.wmShield -= a; h.dmg = num(h.dmg) - a; if(a > 0) emitDmg(pl, "Barrier"); }
  if(R.buffs.brace || (R.art && R.art.a.armored)){ h.knock = 0; h.stun = 0; h.launch = 0; if(R.buffs.brace) h.dmg = num(h.dmg) * (1 - R.buffs.brace.armor); }
  if(R.counter && R.counter.until > now()){ const C = R.counter; R.counter = null; pl.invulnT = Math.max(pl.invulnT || 0, .25); counterHit(C, h.from); }
}
function emitDmg(ent, text){ try { const c = ctx(); c.bus.emit("dmg", { pos: ent.pos.clone ? ent.pos.clone().setY(ent.pos.y + 1.4) : ent.pos, text, kind: "miss" }); } catch (e) {} }
// after the hit resolved (same tick): real damage dealt, kills, XP, resonance, lifesteal, bleed
function settle(){
  const L = R.pending; R.pending = [];
  for(const P of L) try {
    const { e, hp0, h, w } = P, dealt = Math.max(0, hp0 - Math.max(0, num(e.hp)));
    if(dealt <= 0 && !e.dead) continue;
    stats.hits++;
    const p = profile(); if(!p) continue;
    const C = K.cat(p, w.cat), t = fx(p, w), pl = player();
    // XP for damage
    let x = Math.min(XP.hitCap, Math.min(dealt, num(e.maxHp, dealt)) * XP.dmgRate);
    const tg = R.tgtXp.get(e) || 0, lim = num(e.maxHp, 200) * XP.dmgRate * XP.perTargetMul;
    if(tg > lim) x *= XP.afterTargetCap; R.tgtXp.set(e, tg + x);
    if(P.pvp){ x *= XP.pvpMul; bumpSt(C, "pvpHits"); }
    if(h.wm){ x += XP.art; bumpSt(C, "artHits"); }
    const combo = !h.wm && P.st === "light3" && now() - R.combo.t > .45;
    if(combo){ R.combo.t = now(); x += XP.combo; bumpSt(C, "combos"); gainRes(w.cat, RES.gain.combo); if(C.fin) R.fin = 1; }
    addXp(w.cat, x, e, P.pvp ? "pvp" : "combat");
    gainRes(w.cat, (h.wm ? RES.gain.art : RES.gain.light) * (e.isBoss || e.boss ? RES.gain.bossHitMul : 1) * (P.pvp ? RES.gain.pvpMul : 1));
    if(t.ls && pl && !P.pvp) pl.hp = Math.min(pl.maxHp, pl.hp + dealt * t.ls);
    if(h.wmHeal && pl) pl.hp = Math.min(pl.maxHp, pl.hp + dealt * h.wmHeal);
    if(!h.wm && t.bleed && !e.dead) addDot(e, dealt * t.bleed * 4, 4, "bleed");
    if(h.wmBleed && !e.dead) addDot(e, dealt * h.wmBleed[0], h.wmBleed[1], "bleed");
    if(h.wm && t.emberBurn && !e.dead) addDot(e, dealt * t.emberBurn, 3, "burn");
    if(h.wmSunder) e._wmSunder = { v: h.wmSunder, until: now() + 5 }; else if(h.wm && t.sunder) e._wmSunder = { v: t.sunder, until: now() + 5 };
    if(h.wm && R.res.on && R.res.stage >= 3 && !h.wmInfuse) infuse(w.cat, e, dealt);
    if(e.dead || num(e.hp) <= 0) onKill(e, w, P.pvp);
  } catch (er) { err(er); }
}
function bumpSt(C, k, n = 1){ C.st[k] = (C.st[k] | 0) + n; for(const ch of D.CHALLENGES) if(ch.stat === k && !C.ch[ch.id] && C.st[k] >= ch.goal){ C.ch[ch.id] = 1; toast("🏆 Weapon challenge: " + ch.name + " (+1 Weapon SP)"); K.state(profile()).rev++; invalidate(); } }
function onKill(e, w, pvp){
  if(e._wmKilled) return; e._wmKilled = 1; stats.kills++;
  const p = profile(), C = K.cat(p, w.cat), t = fx(p, w), pl = player();
  bumpSt(C, "kills"); const boss = !!(e.isBoss || e.boss || e.bossId);
  if(boss) bumpSt(C, "bosses");
  const lvl = num(e.level || e.lvl, 1);
  addXp(w.cat, Math.min(XP.killCap, XP.kill + XP.killPerLvl * lvl), e, pvp ? "pvp" : "combat");
  if(boss) addXp(w.cat, XP.boss, null, "bonus");
  gainRes(w.cat, RES.gain.kill);
  if(t.killcdr) for(const k of Object.keys(R.cd)) R.cd[k] = Math.max(now(), R.cd[k] - (R.cd[k] - now()) * t.killcdr);
  if(t.killHeal && pl) pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * t.killHeal);
  if(t.tollAtk) addBuff("toll", 2, { atk: t.tollAtk });
}

/* ================================================================== XP (+ anti-abuse) */
function dayKey(){ const d = new Date(); return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); }
export function addXp(c, x, target, src = "combat"){
  const p = profile(); if(!p || !(x > 0)) return 0;
  const C = K.cat(p, c); if(!C) return 0;
  const t = now();
  if(src !== "bonus" && t - R.lastInput > XP.idleSec){ stats.xpCapped++; return 0; }
  if(target && target.isDummy){
    if(K.level(C).rank >= XP.dummyMaxRank) return 0;
    const dk = dayKey(); if(R.dummyDay !== dk){ R.dummyDay = dk; R.dummy = {}; }
    x *= XP.dummyMul; const room = XP.dummyDaily - (R.dummy[c] || 0); x = Math.min(x, Math.max(0, room)); R.dummy[c] = (R.dummy[c] || 0) + x;
  }
  if(src === "pvp" && target){ const k = (target.netId || target.id || "foe") + ":" + c; const f = R.pvpFoe[k] || (R.pvpFoe[k] = { t: t, x: 0 }); if(t - f.t > 3600){ f.t = t; f.x = 0; } x = Math.min(x, Math.max(0, XP.pvpPerFoeHour - f.x)); f.x += x; }
  const win = src === "bonus" ? R.bwin : R.win, span = src === "bonus" ? 600 : 60, cap = src === "bonus" ? XP.bonusPer10Min : XP.perMinute;
  while(win.length && t - win[0].t > span) win.shift();
  const used = win.reduce((s, a) => a.c === c ? s + a.x : s, 0);
  const take = Math.max(0, Math.min(x, cap - used)); if(take < x) stats.xpCapped++;
  if(!(take > 0)) return 0;
  win.push({ t, x: take, c });
  const before = K.level(C); C.xp += take; stats.xp += take;
  const after = K.level(C);
  if(after.L > before.L) levelUp(c, before, after);
  return take;
}
function levelUp(c, b, a){
  const p = profile(); K.state(p).rev++; invalidate();
  if(a.rank > b.rank){
    sfx("level"); toast(`⚔ ${CAT[c].name} mastery: ${D.RANKS[a.rank]}!`, "good");
    const got = K.grantRewards(p); for(const r of got) toast("🎁 " + r.name, "good", true);
    const st = K.stageUnlocked(K.cat(p, c)); if(st) toast(`✦ Resonance stage ${st} available for ${CAT[c].name}`, "good", true);
    K.sync(p); refresh();
  } else toast(`${CAT[c].name} mastery ${D.RANKS[a.rank]} ${a.sub} (+1 Weapon SP)`, "good", true);
  emit("wmLevel", { cat: c, L: a.L, rank: a.rank });
}
export function onMission(){ const w = equipped(); if(w) addXp(w.cat, XP.mission, null, "bonus"); }
export function onBoss(){ const w = equipped(); if(w) gainRes(w.cat, RES.gain.kill * 2); }

/* ================================================================== resonance */
export function gainRes(c, v){
  const p = profile(); if(!p) return; const C = K.cat(p, c); if(!C || R.res.on) return;
  const w = equipped(p); const t = fx(p, w);
  let g = v * (1 + (t.res || 0));
  const I = w && w.ident && IDENT[w.ident]; if(I && I.trait && I.trait.quirk.lowHpRes){ const pl = player(); if(pl && pl.hp < pl.maxHp * .5) g *= 1 + I.trait.quirk.lowHpRes; }
  const was = C.res.m; C.res.m = Math.min(RES.max, C.res.m + g); R.res.lastGain = now();
  if(was < RES.max && C.res.m >= RES.max && K.stageUnlocked(C)) toast(`✦ ${AWAKEN[c].name} is ready (${keyLabel(KEYS().res)})`, "good", true);
}
export function canAwaken(){
  const p = profile(), w = equipped(p); if(!w) return "weapon";
  const C = K.cat(p, w.cat), st = K.stageUnlocked(C);
  if(R.res.on) return R.res.stage >= 2 && !R.res.special ? "special" : "active";
  if(!st) return "stage"; if(now() < R.res.cd) return "cooldown"; if(C.res.m < RES.max) return "meter";
  const b = blockReason(); if(b) return b; return "ok";
}
export function awaken(){
  const r = canAwaken();
  if(r === "special") return castArt(AWAKEN[equipped().cat].special, { special: 1 });
  if(r !== "ok"){ refuse("res:" + r, ({ weapon: "Equip a weapon first", stage: "Reach Apprentice mastery to unlock Resonance", cooldown: "Resonance is recovering", meter: "The Resonance meter isn't full yet", active: "Already resonating" })[r]); return r; }
  const p = profile(), w = equipped(p), C = K.cat(p, w.cat), st = K.stageUnlocked(C), S = RES.stages[st - 1];
  C.res.m = 0; R.res = { ...R.res, on: 1, t: S.dur, stage: st, cat: w.cat, special: 0 };
  bumpSt(C, "awakens"); stats.awakens++;
  const A = AWAKEN[w.cat];
  if(A.barrier){ const pl = player(); pl.wmShield = pl.maxHp * A.barrier * st; }
  invalidate(); refresh(); sfx("power"); try { game().shake && game().shake(.35); } catch (e) {}
  toast(`✦ ${A.name}: ${S.name}` + (st >= 2 ? ` (${keyLabel(KEYS().res)} again: ${ARTS[A.special].name})` : ""), "good");
  VFX.awaken(w.cat, st);
  emit("wmAwaken", { cat: w.cat, stage: st });
  whisper("awaken");
  return "ok";
}
function endRes(){ R.res.on = 0; R.res.cd = now() + RES.cooldown; const pl = player(); if(pl) pl.wmShield = 0; invalidate(); refresh(); VFX.endAura(); }
function infuse(c, e, dealt){
  const g = game(), cc = ctx(), pl = player(); if(!g || !cc) return;
  const kind = AWAKEN[c].infuse, base = dealt * .3;
  const hitE = (o, d, extra = {}) => { try { cc.applyHit(g, o, { dmg: d, from: pl, kind: "melee", wm: 1, wmInfuse: 1, knock: 1, ...extra }); } catch (er) {} };
  if(kind === "arc"){ const o = nearest(e.pos, 5, x => x !== e); if(o){ hitE(o, base); VFX.bolt(e.pos, o.pos, AWAKEN[c].trail); } }
  else if(kind === "shear") hitE(e, dealt * .25);
  else if(kind === "drain") pl.hp = Math.min(pl.maxHp, pl.hp + dealt * .08);
  else if(kind === "burn" || kind === "venom") addDot(e, base, 3, kind);
  else if(kind === "quake" || kind === "pulse"){ cc.aoe(g, e.pos, 2.2, "player", (o) => { if(o !== e) hitE(o, dealt * .2); }); VFX.ring(e.pos, 2.2, CAT[c].col, .3); }
  else if(kind === "split"){ const o = nearest(e.pos, 6, x => x !== e); if(o) hitE(o, base); }
}

/* ================================================================== buffs / DOTs / marks */
function addBuff(k, dur, fxo = {}, extra = {}){ R.buffs[k] = { until: now() + dur, fx: fxo, ...extra }; invalidate(); if(fxo.atk || fxo.spd) refresh(); }
function addDot(e, total, dur, kind){ const d = R.dots.get(e) || []; d.push({ dps: total / dur, until: now() + dur, kind, acc: 0 }); R.dots.set(e, d.slice(-4)); }
function tickDots(dt){
  const pl = player(), t = now();
  for(const [e, L] of R.dots){
    if(e.dead || !L.length){ R.dots.delete(e); continue; }
    let dmg = 0; for(const d of L){ if(d.until > t){ d.acc += d.dps * dt; } }
    for(const d of L) if(d.acc >= 4 || (d.until <= t && d.acc > 0)){ dmg += d.acc; d.acc = 0; }
    R.dots.set(e, L.filter(d => d.until > t || d.acc > 0));
    if(dmg > 0){
      // straight HP loss like the game's own burns (no stagger, no hitstop): respects the immortal flags qE uses
      e.hp -= dmg; emitDmg2(e, Math.round(dmg), L[0] && L[0].kind);
      if(e.sbBeast && e.hp < 1) e.hp = 1; if(e.ckNoDie && e.hp < 1) e.hp = 1;
      if(e.hp <= 0 && !e.dead){ e.hp = 0; try { e.onDeath && e.onDeath({ from: pl, dmg, kind: "melee" }); } catch (er) {} const w = equipped(); if(w) onKill(e, w, false); }
    }
  }
  for(const [e, m] of R.marks){ if(e.dead){ R.marks.delete(e); continue; } if(t >= m.until){ R.marks.delete(e); strike(e, m.mult, { wmSkipMark: 1, crit: true }); VFX.burst(e.pos, "#ff3a5a", 2.2); } }
  for(const k of Object.keys(R.buffs)) if(R.buffs[k].until <= t){ const b = R.buffs[k]; delete R.buffs[k]; invalidate(); if(b.fx && (b.fx.atk || b.fx.spd)) refresh(); }
}
function emitDmg2(e, n, kind){ try { const c = ctx(); c.bus.emit("dmg", { pos: e.pos.clone().setY(e.pos.y + 1.6), text: String(n), kind: kind === "burn" ? "fire" : "dot" }); } catch (er) {} }

/* ================================================================== targeting helpers */
export function foes(){ const g = game(); if(!g) return []; const L = typeof g.fightersOf === "function" ? g.fightersOf("enemy") : g.enemies; return (L || []).filter(e => e && !e.dead && !e.ally && !e.friendly && e.team !== "player"); }
function nearest(pos, r, ok = () => true){ let b = null, bd = r; for(const e of foes()){ if(!ok(e)) continue; const d = Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z); if(d < bd){ bd = d; b = e; } } return b; }
const fwd = pl => ({ x: Math.sin(pl.yaw), z: Math.cos(pl.yaw) });
function aimTarget(pl, range){ const f = fwd(pl); let b = null, bs = -1e9; for(const e of foes()){ const dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z, d = Math.hypot(dx, dz); if(d > range || (e.isDummy && d > 6)) continue; const dot = d > .01 ? (dx * f.x + dz * f.z) / d : 1; const s = dot * 2 - d / range; if(s > bs){ bs = s; b = e; } } return b; }
function face(pl, e){ if(e) pl.yaw = Math.atan2(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z); }
// one weapon-art hit, through the game's applyHit (block, evade, armour, crits, knockback, death all as usual)
export function strike(e, mult, extra = {}){
  const g = game(), pl = player(), c = ctx(); if(!g || !pl || !c || !e || e.dead) return "dead";
  const d = pl.d || {}; let dmg = 8 * num(d.meleeMul, 1) * mult;
  let crit = extra.crit === true || Math.random() < num(d.crit, .05) + (extra.critAdd || 0);
  if(R.buffs.nextCrit){ crit = true; delete R.buffs.nextCrit; }
  if(crit) dmg *= num(d.critMul, 1.75);
  if(extra.apen && e.armor) dmg *= 1 / Math.max(.2, 1 - e.armor * clamp(extra.apen, 0, .9));
  const h = { dmg, from: pl, crit, kind: "melee", wm: 1, knock: extra.knock != null ? extra.knock : 3, launch: extra.launch || 0, stun: extra.stun || 0,
    wmExec: extra.exec || 0, wmBackstab: extra.backstab || 0, wmHeal: extra.heal || 0, wmBleed: extra.bleed || null, wmSunder: extra.sunder || 0, ignoreBlock: !!extra.ignoreBlock, heavy: !!extra.heavy };
  if(h.knock < 0){ // a pull: point the knock at the player
    const dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z, dd = Math.hypot(dx, dz) || 1; if(dd < 1.6) h.knock = 0; else { h.knockDir = { x: dx / dd, z: dz / dd }; h.knock = Math.abs(h.knock); }
  }
  let r = "miss";
  try { r = c.applyHit(g, e, h); } catch (er) { err(er); }
  if(h.knockDir && e.knock && e.knock.set && r === "hit") e.knock.set(h.knockDir.x * h.knock, 0, h.knockDir.z * h.knock);
  return r;
}

/* ================================================================== arts */
const KEYS = () => { const p = profile(); const k = p && p.wm && p.wm.keys || {}; return { ...D.KEYS, ...BOUND, ...k }; };
let BOUND = {};
export function artInfo(id, C = K.cat(profile(), ARTS[id] && ARTS[id].cat)){
  const a = ARTS[id]; if(!a) return null;
  const m = K.artMods(C, id), p = profile(), w = equipped(p), t = w && w.cat === a.cat ? fx(p, w) : K.capped(K.totals(p, a.cat));
  const o = { ...a };
  for(const [k, v] of Object.entries(m)) if(typeof v === "number" && typeof o[k] === "number" && k !== "mult") o[k] = o[k] + v; else if(k !== "mult" && k !== "cdr" && k !== "critAdd" && k !== "echo") o[k] = v;
  if(m.echo) o.echo = m.echo;
  o.mult = a.mult * (1 + (m.mult || 0));
  o.critAdd = (a.critAdd || 0) + (m.critAdd || 0);
  o.cdT = a.cd * (1 - clamp((t.cdr || 0) + (m.cdr || 0), 0, .45));
  o.ckT = Math.round(a.ck * (1 - (t.chak || 0)));
  const reach = 1 + (t.areach || 0); for(const k of ["range", "r", "len", "dist"]) if(o[k]) o[k] *= reach;
  if(m.r) o.r = (o.r || 0) + m.r;
  o.apen = (o.apen || 0) + (t.apen || 0);
  if(o.arch === "throw"){ if(o.multi || o.n > 1) o.n = Math.round(o.n + (t.proj || 0)); o.homing = Math.min(.95, (o.homing || 0) + (t.homing || 0)); if(o.bounce) o.bounce += m.bounce || 0; if(o.blast && m.blastR) o.blast = [o.blast[0] + m.blastR, o.blast[1]]; }
  if(t.parry && o.win) o.win *= 1 + t.parry;
  return o;
}
export function blockReason(){
  const S = SLg(); if(!S || !S.playing || !S.game || !S.profile) return "not playing";
  const c = ctx(); if(c && typeof c.worldOk === "function" && !c.worldOk()) return "world";
  if(S.menuOpen || S.wheelOpen || S.cineActive || S.introActive || (S.hud && S.hud.dialogOpen) || UIopen()) return "menu";
  if(W.__czLock) return "colossus";
  const pl = S.game.player; if(!pl || pl.dead) return "dead";
  if(/^(hurt|stunned|dead)$/.test(pl.state) || pl.stunT > 0) return "stunned";
  return "";
}
const UIopen = () => !!(W.__slWmUi && W.__slWmUi.isOpen && W.__slWmUi.isOpen());
function refuse(k, text){ stats.refused[k] = (stats.refused[k] || 0) + 1; if(text) toast(text, "warn", true); return k; }
export function canCast(id, opts = {}){
  const a = ARTS[id]; if(!a) return "unknown";
  const p = profile(), w = equipped(p); if(!w) return "weapon";
  if(a.cat !== w.cat) return "category";
  if(a.ident && a.ident !== w.ident) return "signature";
  const C = K.cat(p, a.cat);
  if(opts.special){ if(!(R.res.on && R.res.stage >= 2 && !R.res.special && AWAKEN[a.cat].special === id)) return "special"; }
  else if(opts.fin){ if(!C.fin) return "finisher"; }
  else if(!K.owned(C, id)) return "unowned";
  const b = blockReason(); if(b) return b;
  if(R.art) return "busy";
  if(!opts.special && !opts.fin && (R.cd[id] || 0) > now()) return "cooldown";
  const pl = player(), o = artInfo(id, C);
  if(!opts.special && !opts.fin){ if(num(pl.chakra) < o.ckT) return "chakra"; if(a.st && num(pl.stamina) < a.st) return "stamina"; }
  return "ok";
}
const REFUSE_TXT = { weapon: "Equip a weapon to use weapon arts", category: "That art needs a different weapon", signature: "Only its own weapon can use that art", unowned: "Learn it in the Weapon Mastery tree first",
  chakra: "Not enough chakra", stamina: "Not enough stamina", cooldown: null, busy: null, world: "Weapon arts work in the Shinobi world", colossus: "Not while piloting the Colossus" };
export function castSlot(i){
  const p = profile(), w = equipped(p); if(!w) return refuse("weapon", REFUSE_TXT.weapon);
  const id = K.loadout(K.cat(p, w.cat))[i]; if(!id){ refuse("empty", `Art slot ${i + 1} is empty: equip an art in the Weapons window (${keyLabel(KEYS().open)})`); return "empty"; }
  return castArt(id);
}
export function castArt(id, opts = {}){
  const r = canCast(id, opts); if(r !== "ok"){ refuse(r, REFUSE_TXT[r]); return r; }
  const p = profile(), pl = player(), C = K.cat(p, ARTS[id].cat), o = artInfo(id, C);
  if(opts.fin){ Object.assign(o, FINISHERS[o.cat] || {}); }
  if(opts.special){ R.res.special = 1; if(R.res.stage >= 4) o.mult *= RES.specialMul4; }
  else if(!opts.fin){ pl.chakra = Math.max(0, num(pl.chakra) - o.ckT); if(o.st) pl.stamina = Math.max(0, num(pl.stamina) - o.st); R.cd[id] = now() + o.cdT; }
  stats.arts++;
  const tgt = aimTarget(pl, Math.max(6, (o.range || o.len || o.dist || o.r || 4) + 4)); if(tgt && o.arch !== "dash" && o.arch !== "line") face(pl, tgt); else if(tgt) face(pl, tgt);
  R.art = { id, a: o, t: 0, dur: artDur(o), tgt, fired: {}, origin: { x: pl.pos.x, z: pl.pos.z }, yaw: pl.yaw, opts };
  try { pl.setState && pl.setState("cast"); pl.pendingJutsu = null; } catch (e) {}
  POSE.start(o.pose, R.art.dur, o.arch);
  sfx(o.arch === "throw" ? "throw" : "swing");
  emit("wmArt", { id, cat: o.cat });
  netArt(o, opts);
  if(!opts.fin && !opts.special){ R.sheathe = 1; }
  return "ok";
}
const artDur = o => ({ cut: .32 + (o.hits || 1) * (o.gap || 0), dash: .34, spin: .2 + (o.hits || 1) * (o.gap || .12), thrust: .3 + (o.hits || 1) * (o.gap || 0), slam: .45 + (o.charge || 0) + (o.rings || 0) * .08,
  leap: .75, wave: .32 + (o.n > 1 ? .1 : 0), throw: .3 + (o.volleys || 1) * (o.vgap || 0), flurry: (o.dur || 1) + .15, counter: (o.win || .5) + .25, blink: .3 + (o.hits || 1) * (o.gap || .08), chain: .25 + (o.n || 1) * .16,
  buff: .45, mark: .4, line: .4 + (o.charge || 0) })[o.arch] + (o.charge && o.arch !== "slam" && o.arch !== "line" ? o.charge : 0) || .5;
// every frame while an art runs: fire its timed events, keep the player in the cast state
function stepArt(dt){
  const A = R.art; if(!A) return;
  const pl = player(); if(!pl || pl.dead || /^(hurt|stunned)$/.test(pl.state)){ endArt(); return; }
  A.t += dt; const o = A.a, t = A.t, F = A.fired;
  if(pl.state === "cast" || pl.state === "idle") { try { pl.state !== "cast" && pl.setState("cast"); pl.t = Math.min(pl.t, .3); pl.pendingJutsu = null; } catch (e) {} }
  const once = (k, at, fn) => { if(!F[k] && t >= at){ F[k] = 1; try { fn(); } catch (er) { err(er); } } };
  const ch = o.charge && o.arch !== "counter" ? o.charge : 0;
  if(ch && t < ch){ once("chg", 0, () => VFX.charge(pl, o)); return; }
  const T = t - ch;
  ARCH[o.arch] && ARCH[o.arch](A, o, T, once, dt, pl);
  if(t >= A.dur){ if(o.echo && !A.echoed){ A.echoed = 1; const e2 = { ...o, mult: o.mult * o.echo[1], echo: null }; R.q.push({ at: now() + o.echo[0], a: e2 }); } endArt(); }
}
function endArt(){ const A = R.art; R.art = null; POSE.stop(); const pl = player(); try { if(pl && pl.state === "cast") pl.setState("idle"); } catch (e) {}
  if(A && R.sheathe && !A.opts.fin && !A.opts.special){ const t = fx(); if(t.sheathe){ addBuff("sheathe", 2, { spd: t.sheathe }); R.nextLight = now() + 2; } } }
// queued echoes (Phantom Draw, Mirror Edge...)
function stepQueue(){ const t = now(); for(let i = R.q.length - 1; i >= 0; i--) if(R.q[i].at <= t){ const q = R.q.splice(i, 1)[0]; ghostRun(q.a); } }
function ghostRun(o){ const pl = player(); if(!pl) return; const A = { a: o, t: 0, fired: {}, origin: { x: pl.pos.x, z: pl.pos.z }, yaw: pl.yaw, tgt: aimTarget(pl, 12), ghost: 1 }; const once = (k, at, fn) => { if(!A.fired[k]){ A.fired[k] = 1; fn(); } };
  try { if(ARCH[o.arch]) for(let s = 0; s < 40; s++){ ARCH[o.arch](A, o, s * .05, once, .05, pl, true); } VFX.ghost(pl, o.cat); } catch (e) { err(e); } }
const hitSet = A => A.hit || (A.hit = new Set());
function inArc(pl, e, range, arc){ const dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z, d = Math.hypot(dx, dz); if(d > range + (e.radius || .5) || Math.abs(e.pos.y - pl.pos.y) > 2.4) return false; if(arc <= -1) return true; const f = fwd(pl); return d < .3 || (dx * f.x + dz * f.z) / d >= arc; }
function inLine(ax, az, bx, bz, e, w){ const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1; let u = ((e.pos.x - ax) * vx + (e.pos.z - az) * vz) / L2; u = clamp(u, 0, 1); const px = ax + vx * u, pz = az + vz * u; return Math.hypot(e.pos.x - px, e.pos.z - pz) < w + (e.radius || .5); }
const ex = o => ({ knock: o.knock, launch: o.launch, stun: o.stun, exec: o.exec, apen: o.apen, critAdd: o.critAdd, backstab: o.backstab, heal: o.heal, bleed: o.bleed ? [o.bleed[0], o.bleed[1] + (o.bleedT || 0)] : null, sunder: o.sunder, heavy: !!o.armored });
function moveTo(pl, x, z){ pl.pos.x = x; pl.pos.z = z; try { pl.vel && pl.vel.set && pl.vel.set(0, pl.vel.y || 0, 0); } catch (e) {} }
const ARCH = {
  cut(A, o, t, once, dt, pl){
    if(o.lunge) once("lg", 0, () => { const f = fwd(pl); moveTo(pl, pl.pos.x + f.x * o.lunge * .6, pl.pos.z + f.z * o.lunge * .6); });
    const n = o.hits || 1; for(let i = 0; i < n; i++) once("h" + i, .12 + i * (o.gap || 0), () => {
      VFX.slash(pl, o, i); for(const e of foes()) if(inArc(pl, e, o.range || 2.6, o.arc != null ? o.arc : .2)) strike(e, o.mult, ex(o)); });
  },
  thrust(A, o, t, once, dt, pl){
    if(o.lunge) once("lg", 0, () => { const f = fwd(pl); moveTo(pl, pl.pos.x + f.x * o.lunge * .5, pl.pos.z + f.z * o.lunge * .5); });
    const n = o.hits || 1; for(let i = 0; i < n; i++) once("h" + i, .12 + i * (o.gap || 0), () => {
      const f = fwd(pl), bx = pl.pos.x + f.x * o.len, bz = pl.pos.z + f.z * o.len; VFX.thrust(pl, o);
      for(const e of foes()) if(Math.abs(e.pos.y - pl.pos.y) < 2.4 && inLine(pl.pos.x, pl.pos.z, bx, bz, e, o.w || .6)) strike(e, o.mult, ex(o)); });
  },
  dash(A, o, t, once, dt, pl, ghost){
    const T = .22; if(!A.from) A.from = { x: pl.pos.x, z: pl.pos.z, f: fwd(pl) };
    const f = A.from.f, u = clamp(t / T, 0, 1);
    if(!ghost) moveTo(pl, A.from.x + f.x * o.dist * u, A.from.z + f.z * o.dist * u);
    once("vfx", 0, () => VFX.dash(A.from, f, o));
    if(u >= 1) once("hit", T, () => { const bx = A.from.x + f.x * o.dist, bz = A.from.z + f.z * o.dist;
      for(const e of foes()) if(inLine(A.from.x, A.from.z, bx, bz, e, o.w || 1)) for(let i = 0; i < (o.hits || 1); i++) strike(e, o.mult, ex(o));
      if(o.after) for(let i = 0; i < o.after; i++) R.q.push({ at: now() + .08 * (i + 1), a: { ...o, arch: "spin", r: 2.2, hits: 1, gap: 0, echo: null } }); });
  },
  line(A, o, t, once, dt, pl, ghost){ // a long cut along a line (draw-through): you end up at the far end
    once("go", 0, () => { const f = fwd(pl), ax = pl.pos.x, az = pl.pos.z, bx = ax + f.x * o.dist, bz = az + f.z * o.dist;
      VFX.line(ax, az, bx, bz, pl.pos.y, o);
      for(const e of foes()) if(Math.abs(e.pos.y - pl.pos.y) < 2.6 && inLine(ax, az, bx, bz, e, o.w || 1)) strike(e, o.mult, { ...ex(o), ignoreBlock: !!o.legendary });
      if(!ghost) moveTo(pl, ax + f.x * (o.dist - .6), az + f.z * (o.dist - .6));
      if(o.after) R.q.push({ at: now() + .15, a: { ...o, arch: "slam", at: 0, r: o.after, mult: o.mult * .33, echo: null, charge: 0 } });
      try { game().shake(o.legendary ? .5 : .2); } catch (e) {} });
  },
  spin(A, o, t, once, dt, pl, ghost){
    if(o.move && !ghost){ const f = fwd(pl); const v = o.move / Math.max(.2, (o.hits || 1) * (o.gap || .12)); moveTo(pl, pl.pos.x + f.x * v * dt, pl.pos.z + f.z * v * dt); }
    const n = o.hits || 1; for(let i = 0; i < n; i++) once("h" + i, .08 + i * (o.gap || .12), () => {
      VFX.spin(pl, o); for(const e of foes()) if(inArc(pl, e, o.r, -1)) strike(e, o.mult, ex(o)); });
    if(o.buff) once("bf", 0, () => addBuff("spin", o.buff.dur || 2, { evade: o.buff.evade || 0 }, { deflect: o.buff.deflect }));
  },
  slam(A, o, t, once, dt, pl){
    const f = fwd(pl), cx = pl.pos.x + f.x * (o.at || 0), cz = pl.pos.z + f.z * (o.at || 0);
    once("hit", .26, () => { VFX.ring({ x: cx, y: pl.pos.y, z: cz }, o.r, CAT[o.cat].col, .5); try { game().shake(o.legendary ? .6 : .25); } catch (e) {}
      for(const e of foes()) if(Math.hypot(e.pos.x - cx, e.pos.z - cz) < o.r + (e.radius || .5) && Math.abs(e.pos.y - pl.pos.y) < 3) strike(e, o.mult, ex(o)); });
    const rings = o.rings || 0; for(let i = 1; i <= rings; i++) once("r" + i, .26 + i * .08, () => {
      const st = o.step != null ? o.step : 1.6, x = cx + f.x * st * i, z = cz + f.z * st * i, rr = st ? Math.max(1.4, o.r * .6) : o.r;
      VFX.ring({ x, y: pl.pos.y, z }, rr, CAT[o.cat].col, .35);
      for(const e of foes()) if(Math.hypot(e.pos.x - x, e.pos.z - z) < rr + (e.radius || .5)) strike(e, o.mult * (st ? .6 : .5), { ...ex(o), knock: o.knock || 4 }); });
  },
  leap(A, o, t, once, dt, pl, ghost){
    if(!A.from){ // lands on the target when there is one in reach, else the full distance forward
      let f = fwd(pl), dist = o.dist; const e = A.tgt && !A.tgt.dead ? A.tgt : null;
      if(e){ const dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z, d = Math.hypot(dx, dz); if(d > .3 && d < o.dist + 3){ f = { x: dx / d, z: dz / d }; dist = clamp(d - .6, .5, o.dist); } }
      A.from = { x: pl.pos.x, z: pl.pos.z, y: pl.pos.y, f, dist }; }
    const T = .5, u = clamp(t / T, 0, 1), f = A.from.f;
    if(!ghost){ moveTo(pl, A.from.x + f.x * A.from.dist * u, A.from.z + f.z * A.from.dist * u); pl.pos.y = A.from.y + Math.sin(u * Math.PI) * 3; try { pl.vel && (pl.vel.y = 0); } catch (e) {} }   // an arc that comes back down on time, so the landing strike reaches the ground
    if(o.airHits) for(let i = 0; i < o.airHits; i++) once("a" + i, .05 + i * .08, () => { VFX.spin(pl, o); for(const e of foes()) if(inArc(pl, e, o.r, -1)) strike(e, o.airMult || .8, { knock: 1 }); });
    once("land", T, () => { VFX.ring(pl.pos, o.r, CAT[o.cat].col, .45); try { game().shake(.3); } catch (e) {}
      for(const e of foes()) if(inArc(pl, e, o.r, -1)) strike(e, o.mult, ex(o));
      if(o.rings) R.q.push({ at: now() + .1, a: { ...o, arch: "slam", at: 0, rings: o.rings, step: 0, r: o.r * 1.3, mult: o.mult * .4, echo: null } }); });
  },
  wave(A, o, t, once, dt, pl){
    once("fire", .1, () => { const n = o.n || 1; for(let i = 0; i < n; i++){ const ang = pl.yaw + (n > 1 ? (i - (n - 1) / 2) * (o.spread || .2) : 0); proj(pl, o, ang, "wave"); } });
  },
  throw(A, o, t, once, dt, pl){
    const V = o.volleys || 1; for(let v = 0; v < V; v++) once("v" + v, .1 + v * (o.vgap || 0), () => {
      const n = o.n || 1, tg = aimTarget(pl, 26); if(tg) face(pl, tg);
      for(let i = 0; i < n; i++){ const ang = pl.yaw + (n > 1 ? (i - (n - 1) / 2) * (o.spread || .15) : 0); proj(pl, o, ang, o.star ? "star" : "kunai", tg); } sfx("throw"); });
  },
  flurry(A, o, t, once, dt, pl){
    const n = o.hits || 8; for(let i = 0; i < n; i++) once("h" + i, .1 + i * (o.dur / n), () => {
      const f = fwd(pl), cx = pl.pos.x + f.x * (o.at || 2), cz = pl.pos.z + f.z * (o.at || 2);
      VFX.flurry({ x: cx, y: pl.pos.y, z: cz }, o);
      for(const e of foes()) if(Math.hypot(e.pos.x - cx, e.pos.z - cz) < o.r + (e.radius || .5)) strike(e, o.mult, { ...ex(o), knock: i === n - 1 ? 8 : .5 }); });
  },
  counter(A, o, t, once, dt, pl){
    once("arm", 0, () => { R.counter = { until: now() + o.win, a: o }; VFX.guard(pl, o); });
    if(t > o.win && R.counter && R.counter.a === o) R.counter = null;
  },
  blink(A, o, t, once, dt, pl, ghost){
    once("go", 0, () => { const e = A.tgt || aimTarget(pl, o.range); if(!e){ if(o.buff) applyBlinkBuff(o, pl); return; }
      const fy = e.yaw || 0, bx = e.pos.x - Math.sin(fy) * 1.3, bz = e.pos.z - Math.cos(fy) * 1.3;
      VFX.smoke(pl.pos, o); if(!ghost) moveTo(pl, bx, bz); face(pl, e); VFX.smoke(pl.pos, o); A.blinked = e;
      if(o.buff) applyBlinkBuff(o, pl); });
    const n = o.hits || 0; for(let i = 0; i < n; i++) once("h" + i, .14 + i * (o.gap || .08), () => { const e = A.blinked; if(e && !e.dead){ VFX.slash(pl, o, i); strike(e, o.mult, ex(o)); } });
  },
  chain(A, o, t, once, dt, pl, ghost){
    if(!A.list) A.list = foes().filter(e => Math.hypot(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) < o.range).sort((a, b) => Math.hypot(a.pos.x - pl.pos.x, a.pos.z - pl.pos.z) - Math.hypot(b.pos.x - pl.pos.x, b.pos.z - pl.pos.z)).slice(0, o.n);
    A.list.forEach((e, i) => once("c" + i, .1 + i * .16, () => { if(e.dead) return; const from = { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z };
      if(!ghost) moveTo(pl, e.pos.x - Math.sin(e.yaw || 0) * 1.1, e.pos.z - Math.cos(e.yaw || 0) * 1.1); face(pl, e); VFX.bolt(from, pl.pos, CAT[o.cat].col); strike(e, o.mult, ex(o)); }));
  },
  buff(A, o, t, once, dt, pl){
    once("go", .2, () => { const b = o.buff; VFX.burst(pl.pos, CAT[o.cat].col, 2.4);
      if(b.noFlinch) addBuff("brace", o.dur, {}, { armor: b.armor || 0 });
      else addBuff("art:" + o.cat, o.dur, { atk: b.atk || 0, dmg: b.dmg || 0, ls: b.ls || 0, regen: b.regen || 0 }, { echoLight: b.echoLight || 0, infuse: b.infuse || 0, auraR: b.auraR || 0, auraMult: o.mult || 0, cat: o.cat }); });
  },
  mark(A, o, t, once, dt, pl){
    once("go", .2, () => { const e = A.tgt || aimTarget(pl, o.range); if(!e) return; R.marks.set(e, { until: now() + o.dur, amp: o.amp, mult: o.mult }); VFX.mark(e);
      if(o.spread){ const e2 = nearest(e.pos, 8, x => x !== e); if(e2){ R.marks.set(e2, { until: now() + o.dur, amp: o.amp, mult: o.mult * .6 }); VFX.mark(e2); } } });
  },
};
function applyBlinkBuff(o, pl){ const b = o.buff; addBuff("step", b.dur || 1.5, { evade: b.evade || 0 }); if(b.nextCrit) R.buffs.nextCrit = { until: now() + 3, fx: {} };
  const t = fx(); if(t.smoke) for(const e of foes()) if(Math.hypot(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) < 3.5) e.stunT = Math.max(e.stunT || 0, .4); }
function counterHit(C, attacker){
  const pl = player(), o = C.a; VFX.burst(pl.pos, "#ffffff", 1.6); sfx("block");
  const tgts = o.wide ? foes().filter(e => inArc(pl, e, Math.max(3.2, o.range), -1)) : [attacker && !attacker.dead && foes().includes(attacker) ? attacker : aimTarget(pl, o.range + 1)].filter(Boolean);
  const t = fx();
  for(const e of tgts){ face(pl, e); strike(e, o.mult, { ...ex(o), crit: true, stun: Math.max(o.stun || 0, t.cstun || 0) }); }
  if(t.riposte){ pl.stamina = Math.min(num(pl.maxStamina, 100), num(pl.stamina) + 15); for(const k of Object.keys(R.cd)) R.cd[k] -= 2; }
  const w = equipped(); if(w) gainRes(w.cat, RES.gain.combo);
}
// projectiles through the game's own spawnProjectile (collision, pierce, homing and hit handling are the game's)
function proj(pl, o, ang, look, tg){
  const g = game(), c = ctx(); if(!g || !c) return;
  const T3 = c.T3, dir = { x: Math.sin(ang), z: Math.cos(ang) }, sp = o.speed || 28;
  const pos = new T3.Vector3(pl.pos.x + dir.x * .8, pl.pos.y + 1.2, pl.pos.z + dir.z * .8), vel = new T3.Vector3(dir.x * sp, 0, dir.z * sp);
  const d = pl.d || {}; let dmg = 8 * num(d.meleeMul, 1) * o.mult, crit = Math.random() < num(d.crit, .05) + (o.critAdd || 0); if(crit) dmg *= num(d.critMul, 1.75);
  let bounces = o.bounce || 0; const mesh = VFX.projMesh(look, o);
  const P = c.spawnProjectile(g, { pos, vel, team: "player", dmg, radius: look === "wave" ? (o.r || 1) : .35, life: o.life || 1.4, mesh, from: pl, pierce: !!o.pierce, crit,
    homing: o.homing && tg ? tg : null, knock: o.knock != null ? Math.abs(o.knock) : 3, stun: o.stun || 0, spin: look === "star" ? 18 : 0,
    // game.js calls onHit(projectile, target) INSTEAD of applying the hit itself, so the hit goes through applyHit here
    onHit: (s, e) => { try {
      if(!e || e.dead) return;
      c.applyHit(g, e, { dmg: s.dmg, from: pl, kind: "proj", wm: 1, knock: s.knock, stun: s.stun, crit: s.crit });
      if(o.blast){ VFX.ring(e.pos, o.blast[0], "#ffb040", .4); try { g.shake(.2); } catch (er) {} for(const f of foes()) if(f !== e && Math.hypot(f.pos.x - e.pos.x, f.pos.z - e.pos.z) < o.blast[0]) strike(f, o.blast[1] * o.mult / ARTS.pj_explode.mult, { knock: 8 }); }
      if(bounces > 0){ bounces--; const n2 = nearest(e.pos, 9, f => f !== e && !P.hit.has(f)); if(n2){ const dx = n2.pos.x - e.pos.x, dz = n2.pos.z - e.pos.z, dd = Math.hypot(dx, dz) || 1; P.vel.set(dx / dd * sp, 0, dz / dd * sp); P.life = Math.max(P.life, 1); P.pierce = true; } else if(!o.pierce) P.pierce = false; } else if(o.bounce && !o.pierce) P.pierce = false;
    } catch (er) { err(er); } } });
  if(P){ P.wm = 1; P.wmA = o; }
}

/* ================================================================== light-attack extras: echoes, infusion, finisher */
let lastSwing = "", lastSwingT = 0;
function stepMelee(){
  const pl = player(); if(!pl) return; const s = pl.state;
  if(/^light/.test(s) && pl.hitDone && (lastSwing !== s || now() - lastSwingT > .6)){
    lastSwing = s; lastSwingT = now();
    const art = Object.values(R.buffs).find(b => b.echoLight || b.infuse);
    if(art){ const tg = aimTarget(pl, 3.2); if(tg){ if(art.echoLight) strike(tg, art.echoLight, { knock: 1 }); if(art.infuse){ strike(tg, art.infuse * 1.2, { knock: 2 }); VFX.burst(tg.pos, "#ffe08a", .9); } } }
    if(s === "light3" && R.fin){ R.fin = 0; const w = equipped(); if(w) setTimeout(() => castArt(finId(w.cat), { fin: 1 }), 60); }
  } else if(!/^light/.test(s)) lastSwing = "";
  // auras from buff arts (Reaper Awakening)
  for(const b of Object.values(R.buffs)) if(b.auraR){ b.at = b.at || 0; if(now() - b.at > .5){ b.at = now(); for(const e of foes()) if(Math.hypot(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) < b.auraR) strike(e, b.auraMult, { knock: 0 }); } }
}
// each category's finisher is registered as an art so it runs through the same engine
const finId = c => "fin_" + c;
for(const c of CATS) ARTS[finId(c.id)] = { cat: c.id, ...FINISHERS[c.id], cd: 0, ck: 0, pose: FINISHERS[c.id].arch === "throw" ? "throw" : "over", finisher: 1 };

/* ================================================================== anim.js pose overlay */
// The player's arms / torso blend toward a short keyframed pose for each art (on top of anim.js, like block.js's guard).
const PK = { // [armL sh x, armL sh z, armL el x, armR sh x, armR sh z, armR el x, torso y]
  draw:   [[0, [-.4, .3, -.6, -.6, -.2, -.4, .5]], [.35, [-.3, .6, -.3, -1.6, -1.1, -.1, -.6]], [1, [-.2, .4, -.3, -1.2, -.9, -.2, -.3]]],
  over:   [[0, [-2.4, .2, -.6, -2.6, -.2, -.5, .1]], [.4, [-.8, .2, -.4, -.6, -.1, -.3, -.1]], [1, [-.5, .2, -.4, -.4, -.1, -.3, 0]]],
  cross:  [[0, [-1.6, -.6, -.9, -1.6, .6, -.9, 0]], [.5, [-.9, .8, -.3, -.9, -.8, -.3, 0]], [1, [-.8, .5, -.3, -.8, -.5, -.3, 0]]],
  thrust: [[0, [-.6, .2, -1.4, -.4, -.1, -1.7, -.3]], [.35, [-1.5, .1, -.1, -1.5, -.1, 0, .2]], [1, [-1.2, .1, -.2, -1.2, -.1, -.1, .1]]],
  spin:   [[0, [-1.4, 1.2, -.2, -1.4, -1.2, -.2, 0]], [1, [-1.4, 1.2, -.2, -1.4, -1.2, -.2, 0]]],
  sweep:  [[0, [-1.1, 1, -.4, -1.1, 1.1, -.4, 1]], [.45, [-1.1, -.9, -.4, -1.1, -1, -.4, -1]], [1, [-.9, -.6, -.4, -.9, -.6, -.4, -.6]]],
  flurry: [[0, [-1.4, .4, -.8, -1.4, -.4, -.8, 0]], [.25, [-.8, .9, -.2, -1.6, -.2, -1.2, .2]], [.5, [-1.6, .2, -1.2, -.8, -.9, -.2, -.2]], [.75, [-.8, .9, -.2, -1.6, -.2, -1.2, .2]], [1, [-1.2, .4, -.6, -1.2, -.4, -.6, 0]]],
  guard:  [[0, [-1.2, .2, -1.4, -1.3, -.2, -1.3, 0]], [1, [-1.2, .2, -1.4, -1.3, -.2, -1.3, 0]]],
  throw:  [[0, [-.5, .3, -.4, -2.6, -.3, -1.2, .4]], [.4, [-.5, .3, -.4, -1.4, -.1, -.1, -.3]], [1, [-.4, .3, -.4, -.8, -.1, -.3, -.1]]],
};
const FLOURISH = [0, 0, 0, -.25, -.3, 0, .2];   // the rank-3 "Flourish stance" reward: a wider, higher finish on every art pose
export const POSE = {
  cur: null, w: 0,
  start(k, dur, arch){ this.cur = { k: PK[k] ? k : "over", dur: Math.max(.2, dur), t: 0, spin: arch === "spin" || arch === "leap" }; },
  stop(){ if(this.cur) this.cur.end = 1; },
  sample(k, u){ const F = PK[k]; for(let i = 1; i < F.length; i++) if(u <= F[i][0]){ const a = F[i - 1], b = F[i], s = (u - a[0]) / Math.max(1e-4, b[0] - a[0]); return a[1].map((v, j) => v + (b[1][j] - v) * s); } return F[F.length - 1][1]; },
  apply(m, dt){
    const c = this.cur, P = m && m.parts; if(!c || !P || !P.armL || !P.armR || !P.armL.sh || !P.armR.sh) return;
    c.t += dt; const tgt = c.end ? 0 : 1; this.w += (tgt - this.w) * Math.min(1, dt * 18); if(c.end && this.w < .02){ this.cur = null; this.w = 0; return; }
    let v = this.sample(c.k, clamp(c.t / c.dur, 0, 1));
    try { const p = profile(), w = equipped(p); if(w && K.level(K.cat(p, w.cat)).rank >= 3 && p.wm.rw.flourish !== 0) v = v.map((x, i) => x + FLOURISH[i] * this.w * .6); } catch (e) {}
    const L = (o, ax, val) => { if(o) o.rotation[ax] += (val - o.rotation[ax]) * this.w; };
    L(P.armL.sh, "x", v[0]); L(P.armL.sh, "z", v[1]); L(P.armL.el, "x", v[2]); L(P.armR.sh, "x", v[3]); L(P.armR.sh, "z", v[4]); L(P.armR.el, "x", v[5]);
    if(P.torso) L(P.torso, "y", v[6]);
    if(c.spin && m.root && !c.end) m.root.rotation.y += dt * 22 * this.w;
    stats.poses = (stats.poses || 0) + 1;
  },
};
let hookedA = null;
function hookAnim(){
  const A = W.__slA2; if(!A || A === hookedA || typeof A.drive !== "function") return !!A;
  if(A.drive.__slWm){ hookedA = A; return true; }
  const d = A.drive;
  const Dw = function(m, E, dt, H){ const r = d.apply(this, arguments); try { const pl = player(); if(pl && m && pl.model && m === pl.model && POSE.cur) POSE.apply(m, Math.min(.1, num(dt, .016))); if(W.__slWmPose) W.__slWmPose(m, E, dt, H); } catch (e) { err(e); } return r; };
  Dw.__slWm = 1; Dw.__inner = d; A.drive = Dw; hookedA = A; return true;
}

/* ================================================================== VFX (built with the game's three.js classes) */
const MATC = new Map();
function mat(col, op = .8){ const c = ctx(); const k = col + "|" + op; let m = MATC.get(k); if(!m){ m = c.basic ? c.basic(parseInt(col.slice(1), 16), { transparent: true, opacity: op, depthWrite: false }) : new c.T3.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false }); try { m.blending = c.T3.AdditiveBlending; m.side = c.T3.DoubleSide; } catch (e) {} MATC.set(k, m); } return m; }
function trailCol(c){ try { const p = profile(), tr = p.wm.rw.trails[c]; if(tr && D.TRAILS[tr]) return D.TRAILS[tr]; } catch (e) {} if(R.res.on && R.res.cat === c) return AWAKEN[c].trail; return CAT[c].col; }
function addFx(mesh, life, fn){ const g = game(); if(!g || !g.fx || !g.fx.addMesh) return; try { mesh.material = mesh.material.clone(); g.fx.addMesh(mesh, life, fn); } catch (e) { err(e); } }
const fade = (op, life) => (o, t) => { o.material.opacity = op * Math.max(0, 1 - t / life); };
export const VFX = {
  arc(pos, yaw, r, a0, a1, col, y = 1.1, life = .22, thick = .35){ const c = ctx(); if(!c) return; const T3 = c.T3;
    const m = new T3.Mesh(new T3.RingGeometry(Math.max(.1, r - thick), r, 24, 1, a0, a1 - a0), mat(col, .85)); m.rotation.set(-Math.PI / 2, 0, 0); const g = new T3.Group(); g.add(m); g.position.set(pos.x, pos.y + y, pos.z); g.rotation.y = yaw;
    addFxG(g, life, (o, t) => { m.material.opacity = .85 * Math.max(0, 1 - t / life); o.scale.setScalar(1 + t * 1.5); }); },
  slash(pl, o, i){ const col = trailCol(o.cat), r = (o.range || 2.6) * .9, half = o.arc != null ? Math.acos(clamp(o.arc, -1, 1)) : 1.2; const y0 = -pl.yaw + Math.PI / 2;
    this.arc(pl.pos, 0, r, y0 - half + (i % 2 ? .2 : 0), y0 + half, col, 1 + (i % 2) * .25); },
  spin(pl, o){ this.arc(pl.pos, 0, o.r, 0, Math.PI * 2, trailCol(o.cat), 1, .18, .5); },
  thrust(pl, o){ const c = ctx(), T3 = c.T3, f = fwd(pl); const m = new T3.Mesh(new T3.CylinderGeometry(.02, o.w * .35, o.len, 8, 1, true), mat(trailCol(o.cat), .8));
    m.rotation.x = Math.PI / 2; const g = new T3.Group(); g.add(m); m.position.z = o.len / 2; g.position.set(pl.pos.x, pl.pos.y + 1.1, pl.pos.z); g.rotation.y = pl.yaw; addFxG(g, .2, (q, t) => { m.material.opacity = .8 * (1 - t / .2); }); },
  dash(from, f, o){ const c = ctx(), T3 = c.T3; const m = new T3.Mesh(new T3.PlaneGeometry(o.w * .8, o.dist), mat(trailCol(o.cat), .6)); m.rotation.x = -Math.PI / 2;
    const g = new T3.Group(); g.add(m); m.position.z = o.dist / 2; m.position.y = 1; g.position.set(from.x, player().pos.y, from.z); g.rotation.y = Math.atan2(f.x, f.z); addFxG(g, .35, (q, t) => { m.material.opacity = .6 * (1 - t / .35); m.scale.x = 1 + t * 3; }); },
  line(ax, az, bx, bz, y, o){ const L = Math.hypot(bx - ax, bz - az); this.dash({ x: ax, z: az }, { x: (bx - ax) / L, z: (bz - az) / L }, { ...o, w: (o.w || 1) * 1.4, dist: L }); },
  ring(pos, r, col, life = .4){ const c = ctx(); if(!c) return; const T3 = c.T3; const m = new T3.Mesh(new T3.RingGeometry(r * .82, r, 40), mat(col, .8)); m.rotation.x = -Math.PI / 2; m.position.set(pos.x, (pos.y || 0) + .08, pos.z);
    addFx(m, life, (o, t) => { o.material.opacity = .8 * (1 - t / life); o.scale.setScalar(.4 + .6 * Math.min(1, t / (life * .4))); }); try { game().fx.dust && game().fx.dust(pos); } catch (e) {} },
  burst(pos, col, r = 1.5){ const c = ctx(); if(!c) return; const T3 = c.T3; const m = new T3.Mesh(new T3.SphereGeometry(r * .5, 14, 10), mat(col, .5)); m.position.set(pos.x, (pos.y || 0) + 1, pos.z);
    addFx(m, .35, (o, t) => { o.scale.setScalar(1 + t * 5); o.material.opacity = .5 * (1 - t / .35); }); },
  flurry(pos, o){ const a = Math.random() * Math.PI * 2; this.arc(pos, a, o.r * .7, -.8, .8, trailCol(o.cat), .6 + Math.random() * 1.2, .14, .2); },
  guard(pl, o){ this.arc(pl.pos, 0, 1.2, 0, Math.PI * 2, "#ffffff", 1.1, o.win || .5, .12); },
  charge(pl, o){ const c = ctx(); if(!c) return; const T3 = c.T3; const m = new T3.Mesh(new T3.SphereGeometry(1.4, 16, 12), mat(trailCol(o.cat), .25)); m.position.set(pl.pos.x, pl.pos.y + 1, pl.pos.z);
    addFx(m, o.charge, (q, t) => { q.scale.setScalar(1.6 - t / o.charge); q.position.set(pl.pos.x, pl.pos.y + 1, pl.pos.z); }); sfx("charge"); },
  smoke(pos, o){ try { const g = game(); g.fx.smoke && g.fx.smoke(pos.clone ? pos.clone().setY(pos.y + 1) : pos); } catch (e) {} },
  bolt(a, b, col){ const c = ctx(); if(!c) return; const T3 = c.T3; const L = Math.hypot(b.x - a.x, b.z - a.z) || .1; const m = new T3.Mesh(new T3.BoxGeometry(.08, .08, L), mat(col || "#bfe6ff", .9));
    m.position.set((a.x + b.x) / 2, (a.y || 0) + 1.2, (a.z + b.z) / 2); m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); addFx(m, .16, fade(.9, .16)); },
  mark(e){ const c = ctx(); if(!c) return; const T3 = c.T3; const m = new T3.Mesh(new T3.RingGeometry(.5, .62, 4), mat("#ff3a5a", .9)); m.rotation.x = -Math.PI / 2;
    const life = 6; addFx(m, life, (q, t) => { if(e.dead){ q.visible = false; return; } q.position.set(e.pos.x, e.pos.y + 2.6, e.pos.z); q.rotation.z = t * 2; }); },
  ghost(pl, c0){ this.burst(pl.pos, trailCol(c0), .9); },
  projMesh(look, o){ const c = ctx(); if(!c) return null; const T3 = c.T3, col = trailCol(o.cat);
    if(look === "wave"){ const g = new T3.Mesh(new T3.RingGeometry((o.r || 1) * .7, o.r || 1, 20, 1, Math.PI * .15, Math.PI * .7), mat(col, .85)); g.rotation.x = -Math.PI / 2; const G = new T3.Group(); const inner = new T3.Group(); inner.add(g); inner.rotation.y = Math.PI; G.add(inner); return G; }
    if(look === "star"){ const g = new T3.Mesh(new T3.OctahedronGeometry(.22, 0), mat(col, .95)); g.scale.set(1, .25, 1); return g; }
    const g = new T3.Mesh(new T3.ConeGeometry(.07, .5, 6), mat(col, .95)); g.rotation.x = Math.PI / 2; const G = new T3.Group(); G.add(g); return G; },
  aura: null,
  awaken(c, st){ const pl = player(), cc = ctx(); if(!pl || !cc) return; this.endAura(); const T3 = cc.T3, col = CAT[c].col, A = AWAKEN[c], g = new T3.Group();
    const ring = new T3.Mesh(new T3.RingGeometry(.9, 1.05, 36), mat(col, .7)); ring.rotation.x = -Math.PI / 2; ring.position.y = .06; g.add(ring);
    const n = 3 + st * 2; for(let i = 0; i < n; i++){ const s = new T3.Mesh(A.aura === "plates" ? new T3.BoxGeometry(.18, .02, .3) : A.aura === "orbit" ? new T3.OctahedronGeometry(.08, 0) : new T3.SphereGeometry(.06, 6, 5), mat(A.trail, .85)); s.userData.i = i; g.add(s); }
    if(st >= 4){ const halo = new T3.Mesh(new T3.TorusGeometry(.55, .03, 6, 32), mat("#d8b4ff", .8)); halo.position.y = 2.2; halo.rotation.x = Math.PI / 2; g.add(halo); }
    try { pl.model.root.add(g); } catch (e) { return; } this.aura = { g, n, st, c };
    this.ring(pl.pos, 3.2, col, .6); this.burst(pl.pos, A.trail, 2.4); },
  stepAura(t){ const a = this.aura; if(!a) return; const kids = a.g.children; for(const k of kids){ if(k.userData.i == null) continue; const i = k.userData.i, ang = t * (2 + a.st * .4) + i * Math.PI * 2 / a.n, rr = .8 + .1 * Math.sin(t * 3 + i);
      k.position.set(Math.cos(ang) * rr, .3 + ((t * .9 + i / a.n) % 1) * 1.8, Math.sin(ang) * rr); } kids[0].rotation.z = t; kids[0].material.opacity = .45 + .3 * Math.sin(t * 6); },
  endAura(){ const a = this.aura; if(a){ try { a.g.parent && a.g.parent.remove(a.g); } catch (e) {} this.aura = null; } },
};
function addFxG(g, life, fn){ const G = game(); if(!G || !G.fx || !G.fx.addMesh) return; try { G.fx.addMesh(g, life, fn); } catch (e) { err(e); } }

/* ================================================================== weapon skins (mastery reward): a finish on the held weapon */
// The weapon model is the game's own (g3d.js names it "g3:<item id>" under the hand bone); its materials are cloned once
// and given an emissive tint, so other copies of the item are untouched. "base" restores the originals.
let SKIN = { key: "", objs: [] };
export function skinDirty(){ SKIN.key = ""; }
function stepSkin(){ try {
  const p = profile(), pl = player(), w = equipped(p); if(!p || !pl || !pl.model || !pl.model.root) return;
  const sk = w && p.wm && p.wm.rw && p.wm.rw.skins ? p.wm.rw.skins[w.cat] || "base" : "base", S = D.SKINS[sk] || null;
  const key = (w ? w.id : "") + "|" + sk + "|" + pl.model.root.uuid; if(key === SKIN.key) return; SKIN.key = key;
  for(const o of SKIN.objs) if(o.userData.wmMat0){ o.material = o.userData.wmMat0; delete o.userData.wmMat0; } SKIN.objs = [];
  if(!w || !S) return;
  const col = S.col === "cat" ? CAT[w.cat].glow : S.col, nm = "g3:" + w.id;
  pl.model.root.traverse(o => { if(o.name !== nm) return; o.traverse(m => { if(!m.isMesh || !m.material || Array.isArray(m.material)) return;
    m.userData.wmMat0 = m.material; const c = m.material.clone(); if(c.emissive){ c.emissive.set(col); c.emissiveIntensity = S.k; } else if(c.color) c.color.lerp(new (ctx().T3.Color)(col), S.k * .5); m.material = c; SKIN.objs.push(m); }); });
  stats.skinned = SKIN.objs.length;
} catch (e) { err(e); } }
/* ================================================================== remote players: their awakening aura (vx.wm) */
// Arts reach other players on mpx's event lane as {k:"ck", id:"wm:<cat>.<arch>[s|f]"} (<= 8 chars). The worker
// rate-checks them (up104 WM block); here game.ck.remoteEv is wrapped so a remote cast shows its ring in the category colour.
export const ARCHS = ["cut", "thrust", "dash", "line", "spin", "slam", "leap", "wave", "throw", "flurry", "counter", "blink", "chain", "buff", "mark"];
function netArt(o, opts = {}){ try { const ci = CATS.findIndex(c => c.id === o.cat); if(ci < 0) return; const ai = Math.max(0, ARCHS.indexOf(o.arch));
  emit("ckev", { k: "ck", id: "wm:" + ci + "." + ai.toString(36) + (opts.special ? "s" : opts.fin ? "f" : "") }); stats.netOut = (stats.netOut | 0) + 1; } catch (e) { err(e); } }
export function remoteArt(rp, id){ const m = /^wm:([0-7])\.([0-9a-e])([sf]?)$/.exec(String(id || "")); if(!m) return false;
  const c = CATS[+m[1]], root = rp && rp.model && rp.model.root; if(!c || !root) return true; const pos = root.position; stats.netIn = (stats.netIn | 0) + 1;
  try { VFX.ring(pos, m[3] === "s" ? 3.4 : m[3] === "f" ? 2.6 : 2, c.col, .45); if(m[3]) VFX.burst(pos, c.col, m[3] === "s" ? 2.2 : 1.4); } catch (e) { err(e); } return true; }
function hookRemoteEv(){ const g = game(); const ck = g && g.ck; if(!ck || typeof ck.remoteEv !== "function" || ck.remoteEv.__up104) return;
  const prev = ck.remoteEv; const f = function(rp, e){ if(e && typeof e.id === "string" && e.id.startsWith("wm:")) return remoteArt(rp, e.id); return prev.apply(this, arguments); };
  f.__up104 = 1; ck.remoteEv = f; }
const REM = new WeakMap();
function vxOut(s){ try { const w = equipped(); if(R.res.on && w){ s.wm = CATS.findIndex(c => c.id === w.cat) + "." + R.res.stage; } } catch (e) {} }
function stepRemotes(t){
  hookRemoteEv();
  const g = game(); const M = g && g.mp && g.mp.remotes; if(!M || !M.values) return; const cc = ctx(); if(!cc) return;
  for(const r of M.values()){
    if(!r || !r.model || !r.model.root) continue;
    const v = r.vx && typeof r.vx.wm === "string" ? r.vx.wm : null, cur = REM.get(r);
    if(!v){ if(cur){ try { cur.g.parent && cur.g.parent.remove(cur.g); } catch (e) {} REM.delete(r); } continue; }
    const m = /^([0-7])\.([1-4])$/.exec(v); if(!m) continue;
    if(!cur || cur.v !== v){ if(cur) try { cur.g.parent.remove(cur.g); } catch (e) {} const c = CATS[+m[1]], g2 = new cc.T3.Group(), ring = new cc.T3.Mesh(new cc.T3.RingGeometry(.9, 1.05, 30), mat(c.col, .6)); ring.rotation.x = -Math.PI / 2; ring.position.y = .06; g2.add(ring); r.model.root.add(g2); REM.set(r, { v, g: g2 }); }
    else cur.g.children[0].rotation.z = t;
  }
}

/* ================================================================== input: keys (rebindable), touch buttons */
export function keyLabel(code){ if(!code) return "-"; const s = code.replace(/^Shift\+/, "⇧").replace(/^Key/, "").replace("⇧Key", "⇧").replace(/^Digit/, "").replace("BracketRight", "]").replace("BracketLeft", "[").replace("Semicolon", ";").replace("Quote", "'").replace("Backslash", "\\"); return s.replace("⇧Key", "⇧"); }
function gameKeys(){ try { const k = SLg().settings && SLg().settings.keys; return k && typeof k === "object" ? Object.values(k) : []; } catch (e) { return []; } }
export function resolveKeys(){ // default binds that clash with the game's own move to the next free key
  const taken = new Set(gameKeys()), out = {}, mine = (profile() && profile().wm && profile().wm.keys) || {};
  for(const [a, def] of Object.entries(D.KEYS)){
    if(mine[a]) { out[a] = mine[a]; taken.add(mine[a]); continue; }
    let k = def; if(taken.has(k)) k = D.KEY_FALLBACK.find(x => !taken.has(x) && !Object.values(out).includes(x)) || def;
    out[a] = k; taken.add(k);
  }
  BOUND = out; return out;
}
export function rebind(action, code){
  const p = profile(); if(!p || !D.KEYS[action] || !code) return "bad";
  if(gameKeys().includes(code)) return "taken";
  const K2 = KEYS(); for(const [a, c] of Object.entries(K2)) if(a !== action && c === code) return "mine";
  K.state(p).keys[action] = code; resolveKeys(); K.state(p).rev++; return "ok";
}
const ACTIONS = { art1: () => castSlot(0), art2: () => castSlot(1), art3: () => castSlot(2), art4: () => castSlot(3), res: () => awaken(), open: () => toggleUi() };
function codeOf(ev){ const c = ev.code || ""; if(/^Shift/.test(c) || /^(Alt|Control|Meta)/.test(c)) return ""; return (ev.shiftKey ? "Shift+" : "") + c; }
function onKey(ev){
  R.lastInput = now();
  if(ev.type !== "keydown" || ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const t = ev.target; if(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
  if(UIopen()) return;
  const S = SLg(); if(!S || !S.playing) return;
  try { if(S.input && S.input.capture) return; } catch (e) {}
  const code = codeOf(ev); if(!code) return;
  const K2 = KEYS();
  for(const [a, c] of Object.entries(K2)) if(c === code && ACTIONS[a]){
    if(a !== "open" && S.menuOpen) return;
    ev.preventDefault && ev.preventDefault(); ev.stopImmediatePropagation && ev.stopImmediatePropagation();
    try { ACTIONS[a](); } catch (er) { err(er); }
    return;
  }
}
let TOUCH = null;
function buildTouch(){
  const S = SLg(), doc = W.document; if(!S || !S.isTouch || !doc || TOUCH) return;
  const box = doc.createElement("div"); box.id = "wmTouch";
  for(let i = 0; i < 5; i++){ const b = doc.createElement("button"); b.className = "wmTb" + (i === 4 ? " wmTbRes" : ""); b.dataset.i = i;
    b.addEventListener("touchstart", e => { e.preventDefault(); e.stopPropagation(); R.lastInput = now(); i === 4 ? awaken() : castSlot(i); }, { passive: false });
    b.addEventListener("click", e => { e.preventDefault(); }); box.append(b); }
  (doc.getElementById("ui") || doc.body).append(box); TOUCH = box;
}

/* ================================================================== HUD (art slots + resonance meter) */
let HUD = null;
function buildHud(){
  const doc = W.document; if(!doc || HUD) return; const el = doc.createElement("div"); el.id = "wmHud";
  el.innerHTML = '<div class="wmHres"><svg viewBox="0 0 40 40"><circle class="bg" cx="20" cy="20" r="16"/><circle class="fg" cx="20" cy="20" r="16"/></svg><b></b><i></i></div>' +
    [0, 1, 2, 3].map(i => `<div class="wmHs" data-i="${i}"><span class="ic"></span><span class="cd"></span><kbd></kbd></div>`).join("");
  el.addEventListener("click", e => { const s = e.target.closest && e.target.closest(".wmHs"); if(s) castSlot(+s.dataset.i); else if(e.target.closest && e.target.closest(".wmHres")) awaken(); });
  (doc.getElementById("ui") || doc.body).append(el); HUD = el;
}
let hudKey = "";
const NUL = { style: { setProperty(){} }, classList: { toggle(){} }, textContent: "", innerHTML: "" };
const Q = (root, sel) => (root && root.querySelector && root.querySelector(sel)) || NUL;   // a missing HUD part never stops the frame
function stepHud(){
  const doc = W.document; if(!doc) return; buildHud(); buildTouch();
  const S = SLg(), p = profile(), w = equipped(p), show = !!(S && S.playing && w && !S.menuOpen && !blockReasonWorld());
  HUD.style.display = show && !S.isTouch ? "" : "none"; if(TOUCH) TOUCH.style.display = show ? "" : "none"; if(!show) return;
  const C = K.cat(p, w.cat), L = K.loadout(C), K2 = KEYS(), t = now();
  const key = w.cat + L.join() + Object.values(K2).join() + W.innerWidth;
  if(key !== hudKey){ hudKey = key; HUD.style.setProperty("--wmc", CAT[w.cat].col);
    HUD.querySelectorAll(".wmHs").forEach((s, i) => { const a = L[i]; s.classList.toggle("empty", !a); Q(s, ".ic").innerHTML = a ? (W.__slWmIcon ? W.__slWmIcon(a, 26) : "") : ""; Q(s, "kbd").textContent = keyLabel(K2["art" + (i + 1)]); s.title = a ? ARTS[a].name : "Empty"; });
    if(TOUCH) TOUCH.querySelectorAll(".wmTb").forEach((b, i) => { b.innerHTML = i < 4 ? (L[i] && W.__slWmIcon ? W.__slWmIcon(L[i], 22) : "") : "✦"; b.style.setProperty("--wmc", CAT[w.cat].col); b.classList.toggle("empty", i < 4 && !L[i]); }); }
  HUD.querySelectorAll(".wmHs").forEach((s, i) => { const a = L[i]; const rem = a ? Math.max(0, (R.cd[a] || 0) - t) : 0, tot = a ? artInfo(a, C).cdT : 1; Q(s, ".cd").style.height = (rem > 0 ? 100 * rem / tot : 0) + "%"; s.classList.toggle("ready", a && rem <= 0); });
  const st = K.stageUnlocked(C), m = R.res.on ? R.res.t / RES.stages[R.res.stage - 1].dur : C.res.m / RES.max, fg = Q(HUD, ".fg");
  fg.style.strokeDashoffset = String(100.5 * (1 - m)); Q(HUD, ".wmHres").classList.toggle("on", !!R.res.on); Q(HUD, ".wmHres").classList.toggle("full", !R.res.on && m >= 1 && st > 0);
  Q(HUD, ".wmHres b").textContent = R.res.on ? String(R.res.stage) : st ? "✦" : "·"; Q(HUD, ".wmHres i").textContent = keyLabel(K2.res);
  if(TOUCH){ const rb = Q(TOUCH, ".wmTbRes"); rb.classList.toggle("full", !R.res.on && m >= 1 && st > 0); rb.classList.toggle("on", !!R.res.on); }
}
const blockReasonWorld = () => { const c = ctx(); return !!(c && typeof c.worldOk === "function" && !c.worldOk()) || !!W.__czLock; };

/* ================================================================== optional weapon whispers (mythical traits) */
let lastWhisper = 0;
function whisper(kind){ try { const p = profile(), w = equipped(p); const I = w && w.ident && IDENT[w.ident]; if(!I || !I.trait || !p.wm.rw.whispers) return; if(now() - lastWhisper < 40) return; lastWhisper = now();
  const L = I.trait.lines; toast("“" + L[Math.floor(Math.random() * L.length)] + "”  (" + I.name.split(",")[0] + ")", "info", true); } catch (e) {} }

/* ================================================================== network: server check of the mastery state */
// POST /mp/wm with the summary (see srv/worker.js WM block). The server re-checks costs, prerequisites, rank gates and the
// XP rate; on a refusal the client keeps playing and re-validates locally (an edited save is clamped by sync()).
async function netCheck(force){
  const p = profile(), g = game(), c = ctx(); if(!p || !g || !g.mp || !c || !c.MP_URL) return;
  const mp = g.mp; if(!mp.id || !mp.tok) return; const W0 = K.state(p);
  const t = Date.now(); if(!force && (W0.rev === R.net.rev || t - R.net.at < 60000)) return;
  R.net.at = t; R.net.rev = W0.rev; stats.net++;
  try {
    const res = await fetch(c.MP_URL + "/mp/wm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: mp.id, tok: mp.tok, v: D.SAVE_V, s: K.summary(p) }) });
    const j = await res.json().catch(() => ({}));
    if(j && j.ok === false && Array.isArray(j.bad) && j.bad.length){ stats.netBad++; R.net.flag = 1; K.sync(p); invalidate(); }
  } catch (e) {}
}
export function flagged(){ return R.net.flag; }

/* ================================================================== frame loop */
let lastT = 0, anT = 0;
function frame(){
  try {
    const t = now(), dt = Math.min(.1, lastT ? t - lastT : .016); lastT = t; stats.ticks++;
    hookAnim();
    const S = SLg(), p = profile(), g = game();
    if(S && p && g && g.player){
      if(!p.wm) K.sync(p);
      const paused = S.menuOpen || !S.playing;
      if(!paused){
        stepArt(dt); stepQueue(); tickDots(dt); stepMelee();
        if(R.res.on){ R.res.t -= dt; if(R.res.t <= 0) endRes(); }
        else { const w = equipped(p); if(w){ const C = K.cat(p, w.cat), I = w.ident && IDENT[w.ident]; if(t - R.res.lastGain > RES.decayAfter && !(I && I.trait && I.trait.quirk.noDecay)) C.res.m = Math.max(0, C.res.m - RES.decay * dt); } }
        if(R.res.on && blockReasonWorld()) endRes();
        anT += dt; VFX.stepAura(anT); stepRemotes(anT); if(stats.ticks % 10 === 0) stepSkin();
        const w = equipped(p); if(w && R.lastCat !== w.cat){ if(R.res.on) endRes(); R.lastCat = w.cat; invalidate(); }
      }
      if(stats.ticks % 6 === 0) stepHud();
      if(stats.ticks % 600 === 0) netCheck();
    }
  } catch (e) { err(e); }
  if(W.requestAnimationFrame) W.requestAnimationFrame(frame);
}

/* ================================================================== UI hand-off */
let UIM = null;
async function ui(){ if(UIM) return UIM; UIM = await import("./wm_ui.js?v=up104"); UIM.install(API); return UIM; }
export async function open(cat){ const S = SLg(); if(!S || !profile()) return false; if(blockReasonWorld() && !(S.menuOpen)) { toast("The Weapons window opens in the Shinobi world", "warn"); return false; } const U = await ui(); return U.open(cat); }
export async function close(){ const U = await ui(); return U.close(); }
export function toggleUi(){ if(UIopen()) close(); else open(); }
export function tiles(mk){ const L = []; try { L.push(mk("⚔", "Weapons", () => open())); for(const f of EXTRA_TILES) { const b = f(mk); b && L.push(b); } } catch (e) { err(e); } return L; }
const EXTRA_TILES = []; export function addTile(f){ EXTRA_TILES.push(f); }

/* ================================================================== install */
function ensureCss(){ const d = W.document; if(!d || d.getElementById("wmCss")) return; const l = d.createElement("link"); l.id = "wmCss"; l.rel = "stylesheet"; l.href = "wm.css?v=up104"; d.head.append(l); }
let busHooked = false;
function hookBus(){ if(busHooked) return; const c = ctx(); if(!c || !c.bus || !c.bus.on) return; busHooked = true;
  c.bus.on("mission", e => { if(!e || e.type === "complete" || e.done || e.kind === "complete") onMission(); });
  c.bus.on("bossDefeated", () => onBoss());
  c.bus.on("equip", () => { invalidate(); hudKey = ""; }); }
export const API = { VERSION, DATA: D, CORE: K, stats, runtime: R, frame, onKey, sync, stat, hit, tiles, addTile, open, close, toggleUi, classify, register, equipped, fx, castArt, castSlot, canCast, artInfo, awaken, canAwaken,
  addXp, gainRes, remoteArt, ARCHS, skinDirty, stepSkin, keyLabel, KEYS, rebind, resolveKeys, strike, foes, blockReason, VFX, POSE, isPvp, dmgFactor, stackCap, onMission, onBoss, netCheck, flagged, refresh, invalidate, profile, toast, endRes };
export function boot(){
  if(W.SLWM && W.SLWM.VERSION === VERSION) return W.SLWM;
  W.SLWM = API;
  try { const prev = W.__slInjVx; if(!(prev && prev.__up104)){ const f = function(s){ try { prev && prev(s); } catch (e) {} if(s) vxOut(s); }; if(prev) for(const k of Object.keys(prev)) if(k.startsWith("__")) f[k] = prev[k]; f.__up104 = 1; W.__slInjVx = f; } } catch (e) {}
  if(W.__slWmNoBoot) return API;
  ensureCss();
  for(const t of W_INPUT) try { W.addEventListener(t, t === "keydown" ? onKey : () => { R.lastInput = now(); }, t === "keydown" ? true : { passive: true }); } catch (e) {}
  const wait = () => { if(ctx() && SLg()){ hookBus(); resolveKeys(); ui(); } else setTimeout(wait, 500); }; wait();
  if(W.requestAnimationFrame) W.requestAnimationFrame(frame);
  return API;
}
boot();
