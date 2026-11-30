// pt.js - Shinobi Legacy: Remastered, up105 "Living Weapon Partners". Loaded from index.html after wm.js
// (<script type="module" src="pt.js?v=up105">). Installs globalThis.SLPT. Builds on up104 Weapon Mastery (SLWM):
//   - SLWM.sync / SLWM.hit are wrapped (game.js already calls them from its save sanitizer and from ot() = applyHit):
//     the partner save is validated with the mastery save; partner protection, weapon-form bonuses and the
//     never-hit-a-friend guard run inside the game's own hit path
//   - window.__slWmOverride: while you wield your partner, Weapon Mastery counts you as holding their weapon type
//     (mastery XP, arts, resonance all go to that category); SLWM.register adds the weapon-form ids to its registry
//   - SLWM.addTile: the Partners tile in the Shinobi Menu; SLWM.POSE / VFX / strike / gainRes / runtime are reused
//   - one game.js hook (edits_game_up105.json): the module context also hands out the Mission Desk list and its
//     completion, so partner story missions are real Mission Desk missions (tracker, rewards, history)
// The partner is a game Fighter (ctx.Fighter: terrain, collision push-out, the rig's own animation states) built with
// the game's character builder (ctx.buildCharacter), never added to the game's fighter lists: foes never target it and
// nothing but this module moves it. Every partner hit is ctx.applyHit (game.js ot()), every projectile ctx.spawnProjectile.
import * as D from "./pt_data.js?v=up105";
import * as K from "./pt_core.js?v=up105";
import * as MD from "./pt_model.js?v=up105";
export { D as DATA, K as CORE, MD as MODEL };
export const VERSION = "pt105.1";
const W = globalThis;
const { PT, PERS, AI, DUO, TRANSFORM } = D;
export const stats = { bladeCalls: 0, ticks: 0, decisions: 0, hits: 0, dmg: 0, friendlyBlocked: 0, intercepts: 0, guards: 0, dodges: 0, teleports: 0, stuck: 0, transforms: 0, duos: 0,
  abilities: 0, kills: 0, spawns: 0, despawns: 0, bubbles: 0, errors: 0, lastErr: "", netOut: 0, netIn: 0, remoteBuilt: 0, remoteFreed: 0, refused: {} };
const err = e => { stats.errors++; stats.lastErr = String(e && e.stack || e).slice(0, 300); };
const num = (v, d = 0) => { v = Number(v); return Number.isFinite(v) ? v : d; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const now = () => (W.performance && performance.now ? performance.now() : Date.now()) / 1000;
const rnd = () => Math.random();
export const ctx = () => { try { return typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { return null; } };
const SLg = () => W.SL || null;
const game = () => { const S = SLg(); return S && S.game || null; };
const player = () => { const g = game(); return g && g.player || null; };
const profile = () => { const S = SLg(); return S && S.profile || null; };
const WM = () => W.SLWM || null;
function emit(k, v){ try { const c = ctx(); c && c.bus && c.bus.emit(k, v); } catch (e) {} }
export function toast(text, kind = "good", quiet){ emit("toast", { text, kind, quiet: !!quiet }); }
const sfx = k => { try { const c = ctx(); c && c.sfx && c.sfx[k] && c.sfx[k](); } catch (e) {} };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const hexInt = c => parseInt(String(c).replace("#", ""), 16);

/* ================================================================== runtime (not saved) */
const R = {
  ent: null, form: "h", mode: "idle", tgt: null, nextDecide: 0, atk: { k: 0, busy: 0, hitAt: 0, end: 0, next: 0, mult: 1, last: 0 },
  cd: {}, duoCd: {}, tCd: 0, trans: null, summon: null, dismiss: null, q: [], bubble: null, lastLine: {}, susp: "", lastDespawn: -9,
  plTgt: null, plTgtAt: 0, combatAt: -99, fightKills: 0, composure: 100, winded: 0, blockUntil: 0, shield: 0, oathAt: -99,
  xpWin: [], dmgRep: { max: 0, n: 0, t0: 0, ph: 0, sum: 0 }, ghost: null, aura: null, wasAwake: 0, arcAt: 0, idleT: 0, pose: null,
  echoAt: 0, dodgeAt: 0, lastPos: null, stuckT: 0, lastPlPos: null, wasDead: 0, seenBoss: new WeakSet(), counted: new WeakSet(), pending: [],
  marks: new WeakMap(), dots: [], held: [], hold: null, dangerAt: -99, net: { at: 0, rev: -1, flag: 0 }, missionsAt: 0, bossAt: 0,
};
export const runtime = R;
const P_ = () => R.ent ? R.ent.P : null;
const O_ = () => { const e = R.ent; return e ? K.owned(profile(), e.pid) : null; };
const FX = () => { const e = R.ent; return e ? K.fx(e.pid, O_()) : { abilities: [], passive: {} }; };

/* ================================================================== where partners can't be */
// "" = allowed. Partners leave (and come back on their own) in the Soul Society world, realms, story, cinematics,
// interiors, the Colossus cockpit, duels and exams; menus only pause them.
export function blockReason(){
  const S = SLg(); if(!S || !S.playing || !S.game || !S.profile) return "not playing";
  const c = ctx(); if(c && typeof c.worldOk === "function" && !c.worldOk()) return "world";
  if(S.bw && S.bw.active) return "world";
  try { const d = W.document; if(d && d.body && d.body.classList && d.body.classList.contains("bwOn")) return "world"; const X = W.__SL2ex2; if(X && typeof X.inBleach === "function" && X.inBleach()) return "world"; } catch (e) {}
  if(S.cineActive || S.introActive) return "cinematic";
  if(W.__slStoryOn) return "story";
  if(S.realmOpen || (S.realm && S.realm.active)) return "realm";
  if(S.inside && S.inside.active) return "inside";
  if(W.__czLock) return "colossus";
  const g = S.game; if(g.mp && g.mp.duel) return "duel";
  try { const X = W.__SL2ex2; if(X && X.ST && X.ST.busy) return "exam"; } catch (e) {}
  return "";
}
const paused = () => { const S = SLg(); return !S || !S.playing || S.menuOpen; };

/* ================================================================== models */
function fallbackModel(T3){ // only when the game's character builder is missing (tests)
  const root = new T3.Group(), body = new T3.Group(); root.add(body); const mk = (p, y) => { const g = new T3.Group(); g.position.y = y; p.add(g); return g; };
  const hips = mk(body, .92), torso = mk(hips, .1), head = mk(torso, .82); const arm = x => { const sh = mk(torso, .45); sh.position.x = x; const el = mk(sh, -.3); return { sh, el }; };
  return { root, body, parts: { hips, torso, head, armL: arm(-.3), armR: arm(.3), blob: mk(root, .03) }, animate(){} };
}
export function buildHuman(P, opts = {}){
  const c = ctx(); const T3 = c.T3; let m = null;
  try { if(c.buildCharacter) m = c.buildCharacter({ ...P.ap }, { outline: opts.outline !== false }); } catch (e) { err(e); }
  if(!m || !m.root) m = fallbackModel(T3);
  try { MD.dress(T3, m, P); } catch (e) { err(e); }
  m.root.name = "ptHuman:" + P.id; return m;
}
function attachManifest(ent){ // the half-manifested blade in human form: grows from the forearm while attacking
  const c = ctx(), T3 = c.T3, P = ent.P, parts = ent.model.parts || {};
  try { if(parts.armR && parts.armR.el){ ent.wpn = MD.weapon(T3, P, { scale: .9 }); MD.holdIn(T3, parts.armR.el, ent.wpn); MD.attach(T3, ent.model, ent.wpn); ent.wpn.visible = false;
    if(ent.wpn.userData.off && parts.armL && parts.armL.el){ ent.off = ent.wpn.userData.off; ent.off.scale.setScalar(.9); MD.holdIn(T3, parts.armL.el, ent.off, -1); MD.attach(T3, ent.model, ent.off); ent.off.visible = false; } } } catch (e) { err(e); }
}
function mkFighter(g, model, P){
  const c = ctx(); let f = null;
  if(c.Fighter) try { f = new c.Fighter(g, { model, maxHp: 100, team: "player", radius: .4, name: P.name }); } catch (e) { err(e); f = null; }
  if(!f){ const T3 = c.T3; f = { pos: new T3.Vector3(), yaw: 0, state: "idle", t: 0, team: "player", radius: .4, vy: 0, grounded: true, knock: new T3.Vector3(), hp: 100, maxHp: 100, speedNow: 0,
    setState(s){ if(this.state !== s){ this.state = s; this.t = 0; } }, forward(v){ return (v || new T3.Vector3()).set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); },
    inFront(e, t = .35){ const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1; return (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / d > t; },
    physics(dt, vx, vz){ this.pos.x += vx * dt; this.pos.z += vz * dt; try { const G = ctx().groundAt; if(G) this.pos.y = G(this.pos.x, this.pos.z); } catch (e) {} },
    syncModel(dt){ if(this.model){ this.model.root.position.copy(this.pos); this.model.root.rotation.y = this.yaw; try { this.model.animate(dt, { speed: this.speedNow, state: this.state, t: this.t, grounded: true, ent: this }); } catch (e) {} } } };
    f.model = model; g.scene && g.scene.add(model.root); }
  f.isPartner = 1; f.ptId = P.id; f.friendly = 1; f.noTarget = 1; f.name = P.name;
  return f;
}

/* ================================================================== spawn / despawn */
function spawn(pid, how = "summon"){
  const g = game(), pl = player(), c = ctx(), P = PT[pid]; if(!g || !pl || !c || !P) return null;
  const model = buildHuman(P); const f = mkFighter(g, model, P);
  const back = behindSpot(pl, 1); f.pos.set(back.x, pl.pos.y, back.z); f.yaw = pl.yaw;
  const ent = R.ent = { pid, P, model, f, born: now(), wpn: null, off: null };
  attachManifest(ent);
  R.form = "h"; R.mode = "follow"; R.tgt = null; R.atk = { k: 0, busy: 0, hitAt: 0, end: 0, next: 0, mult: 1, last: 0 }; R.composure = 100; R.winded = 0;
  R.lastPos = { x: f.pos.x, z: f.pos.z }; R.stuckT = 0; R.lastPlPos = { x: pl.pos.x, z: pl.pos.z };
  if(how === "summon"){ R.summon = { t: 0, dur: TRANSFORM.summonTime }; model.root.scale.setScalar(.01); VFX.column(f.pos, P.col); VFX.ring(f.pos, 1.6, P.col); say("summon", 1); net("u"); sfx("power"); }
  else R.summon = null;
  try { f.syncModel(0.016); } catch (e) {}
  stats.spawns++; emit("ptSpawn", { pid }); return ent;
}
function despawn(why){
  const e = R.ent; if(!e) return; if(R.form === "w") endWeaponForm(true);
  try { e.model.root.parent && e.model.root.parent.remove(e.model.root); } catch (er) {}
  try { if(e.f && e.f.tag && e.f.tag.parent) e.f.tag.parent.remove(e.f.tag); } catch (er) {}
  if(why && why !== "silent") net("x");   // before R.ent goes, so the event still knows which partner left
  clearBubble(); endGhost(); endAura(); R.ent = null; R.tgt = null; R.trans = null; R.summon = null; R.dismiss = null; R.q = []; R.lastDespawn = now(); stats.despawns++;
}
export function summon(){
  const p = profile(); if(!p) return "no profile"; const S = K.state(p), pid = K.active(p);
  if(!pid){ toast("You have no Living Weapon partner yet. Open Partners ( " + keyLabel(KEYS().open) + " )", "warn"); return "none"; }
  const b = blockReason(); if(b){ toast(BLOCK_TEXT[b] || "Your partner can't come here", "warn", true); S.out = 1; return b; }
  if(R.ent && R.ent.pid === pid) return "out";
  if(R.ent) despawn("silent");
  S.out = 1; S.rev++; spawn(pid); return "ok";
}
export function dismiss(){
  const p = profile(); if(!p) return "no profile"; const S = K.state(p); S.out = 0; S.rev++;
  if(!R.ent) return "in";
  if(R.form === "w") endWeaponForm(false);
  say("dismiss", 1); VFX.ring(R.ent.f.pos, 1.4, R.ent.P.col); R.dismiss = { t: 0, dur: TRANSFORM.dismissTime }; return "ok";
}
export function toggleSummon(){ return R.ent && !R.dismiss ? dismiss() : summon(); }
const BLOCK_TEXT = { world: "Partners stay behind in this world", cinematic: "Not during a cinematic", story: "Not in Story mode", realm: "Partners can't enter this realm",
  inside: "Your partner waits outside", colossus: "Not while piloting the Colossus", duel: "Duels are one-on-one: your partner sits this out", exam: "Exams are taken alone" };

/* ================================================================== following, movement, not getting in the way */
const fwdOf = o => ({ x: Math.sin(o.yaw || 0), z: Math.cos(o.yaw || 0) });
function behindSpot(pl, side){
  const f = fwdOf(pl), P = P_(), pers = P ? PERS[P.pers] : PERS.balanced, d = pers.stayNear || AI.follow.dist, s = AI.follow.side * (side || (P && P.pers === "defensive" ? -1 : 1));
  return { x: pl.pos.x - f.x * d + f.z * s, z: pl.pos.z - f.z * d - f.x * s };
}
// keep out of the camera's view of the player and out of the player's path
function unblock(goal, pl){
  const g = game(), cam = g && g.camera && g.camera.position; if(!cam) return goal;
  const ax = cam.x, az = cam.z, bx = pl.pos.x, bz = pl.pos.z, vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1;
  let u = ((goal.x - ax) * vx + (goal.z - az) * vz) / L2;
  if(u > 0 && u < 1.05){ const px = ax + vx * u, pz = az + vz * u, d = Math.hypot(goal.x - px, goal.z - pz); if(d < 1.1){ const L = Math.sqrt(L2), nx = -vz / L, nz = vx / L, s = ((goal.x - px) * nx + (goal.z - pz) * nz) >= 0 ? 1 : -1; goal = { x: goal.x + nx * s * (1.3 - d), z: goal.z + nz * s * (1.3 - d) }; } }
  const dp = Math.hypot(goal.x - pl.pos.x, goal.z - pl.pos.z); if(dp < .9){ const k = (.9 - dp) / Math.max(.05, dp); goal = { x: goal.x + (goal.x - pl.pos.x) * k, z: goal.z + (goal.z - pl.pos.z) * k }; }
  return goal;
}
export function blocksCamera(){ // for tests + a frame check: is the partner standing between the camera and the player?
  const e = R.ent, g = game(), pl = player(); if(!e || !g || !g.camera || !pl || R.form === "w") return false; const cam = g.camera.position;
  const vx = pl.pos.x - cam.x, vz = pl.pos.z - cam.z, L2 = vx * vx + vz * vz || 1, u = ((e.f.pos.x - cam.x) * vx + (e.f.pos.z - cam.z) * vz) / L2;
  if(u <= .05 || u >= .97) return false; const px = cam.x + vx * u, pz = cam.z + vz * u; return Math.hypot(e.f.pos.x - px, e.f.pos.z - pz) < .45;
}
function teleportNear(pl, why){
  const e = R.ent; if(!e) return; const b = behindSpot(pl); VFX.burst(e.f.pos, e.P.col, .8);
  e.f.pos.set(b.x, pl.pos.y, b.z); try { const G = ctx().groundAt; if(G) e.f.pos.y = G(b.x, b.z); } catch (er) {}
  e.f.vy = 0; try { e.f.knock && e.f.knock.set(0, 0, 0); } catch (er) {} R.stuckT = 0; R.lastPos = { x: b.x, z: b.z }; VFX.burst(e.f.pos, e.P.col, .8); stats.teleports++; if(why === "stuck") stats.stuck++;
}
function moveToward(dt, goal, run){
  const e = R.ent, f = e.f, dx = goal.x - f.pos.x, dz = goal.z - f.pos.z, d = Math.hypot(dx, dz);
  const F = AI.follow; let sp = 0;
  if(d > .35){ sp = d > 8 ? F.sprint : (d > 2.5 || run) ? F.run : F.walk; sp = Math.min(sp, d / Math.max(dt, .016)); }
  const vx = d > .01 ? dx / d * sp : 0, vz = d > .01 ? dz / d * sp : 0;
  try { f.physics(dt, vx, vz); } catch (er) { f.pos.x += vx * dt; f.pos.z += vz * dt; }
  f.speedNow = sp; if(sp > .1) faceYaw(Math.atan2(vx, vz), dt * 10);
  return d;
}
function faceYaw(y, k){ const f = R.ent.f; let a = y - f.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); f.yaw += a * Math.min(1, k); }

/* ================================================================== decisions (cheap: a few times a second) */
export function foes(){ const w = WM(); if(w && w.foes) return w.foes(); const g = game(); const L = g && (typeof g.fightersOf === "function" ? g.fightersOf("enemy") : g.enemies) || []; return L.filter(e => e && !e.dead && !e.ally && !e.friendly && e.team !== "player"); }
// the never-hit-a-friend rule, used for target picking and again inside the hit path
export const isFriend = e => !e || e.team === "player" || !!e.ally || !!e.friendly || !!e.isPartner || !!e.isRemote || e === player() || (game() && game().mp && game().mp.remotes && typeof game().mp.remotes.has === "function" && [...game().mp.remotes.values()].includes(e));
const winding = e => e && /^(windup|attack)$/.test(e.state) && num(e.t) < .45;
function pickTarget(pers, fxo, pl){
  const e0 = R.ent.f, aware = pers.engage + (fxo.aware || 0), sel = fxo.tgt || 0, t = now();
  const plT = R.plTgt && !R.plTgt.dead && t - R.plTgtAt < 6 ? R.plTgt : null;
  let best = null, bs = -1e9;
  for(const e of foes()){
    if(isFriend(e) || Math.abs(e.pos.y - pl.pos.y) > 5) continue;
    const dP = dist(e.pos, pl.pos), dS = dist(e.pos, e0.pos); if(dP > aware) continue;
    if(e.isDummy && e !== plT) continue;                                  // training dummies: only the one you are hitting
    const onYou = (e.aggro || winding(e)) && dP < AI.threatRange;
    if(pers.target === "assist" && !(e === plT || onYou || (e.aggro && dP < 6))) continue; // balanced: helps, doesn't take over
    let s = 0;
    if(pers.target === "nearPartner") s = -dS - dP * .2;
    else if(pers.target === "nearPlayer") s = -dP * 1.3 - dS * .3;
    else if(pers.target === "threat") s = -dS * .5 - dP * .5 + (e.ranged || e.caster || e.throwCD != null && e.kind === "ranged" ? 3 : 0) + (1 - num(e.hp) / Math.max(1, num(e.maxHp, 1))) * 3;
    else s = -dP * .6 - dS * .4;
    if(e === plT) s += pers.target === "assist" ? 8 : 3;
    if(onYou) s += 3 + sel * 1.5;
    if(sel >= 2) s += (1 - num(e.hp) / Math.max(1, num(e.maxHp, 1))) * 2;
    if(sel >= 3 && R.marks.get(e) > t) s += 2;
    if(e === R.tgt) s += 1.2;                                             // a little stickiness, no ping-pong
    if(s > bs){ bs = s; best = e; }
  }
  return best;
}
function decide(){
  const e = R.ent, pl = player(), p = profile(); if(!e || !pl || !p) return;
  const P = e.P, pers = PERS[P.pers], fxo = FX(), S = K.state(p), t = now(); stats.decisions++;
  R.nextDecide = t + Math.max(.12, pers.interval - (fxo.react || 0));
  const hpF = num(pl.hp) / Math.max(1, num(pl.maxHp, 1));
  if(pl.dead){ R.mode = "follow"; R.tgt = null; return; }
  if(S.cmd === "follow"){ R.mode = "follow"; R.tgt = null; return; }
  const guard = S.cmd === "guard" || hpF < pers.guardHp;
  if(guard){
    let thr = null, bd = 1e9; for(const f of foes()){ if(isFriend(f) || f.isDummy) continue; const d = dist(f.pos, pl.pos) - (winding(f) ? 2 : 0); if(d < AI.threatRange + 2 && d < bd){ bd = d; thr = f; } }
    R.mode = "guard"; R.tgt = thr;
    if(hpF < .3 && t - R.dangerAt > 25){ R.dangerAt = t; say("danger"); }
  } else { R.tgt = pickTarget(pers, fxo, pl); R.mode = R.tgt ? "engage" : "follow"; }
  if(R.tgt && dist(R.tgt.pos, pl.pos) > pers.leash + (fxo.aware || 0)) { R.tgt = null; R.mode = "follow"; }
  if(R.tgt){ R.combatAt = t; if(R.tgt.isBoss && !R.seenBoss.has(R.tgt)){ R.seenBoss.add(R.tgt); say("boss", 1); } }
  // dodge a swing aimed near the partner
  if(!R.atk.busy && t > R.dodgeAt){ for(const f of foes()){ if(!winding(f) || dist(f.pos, e.f.pos) > 2.4) continue;
    if(rnd() < .1 + (fxo.dodge || 0) + (fxo.predict || 0)){ doDodge(f); break; } } }
  // block for the player when guarding and something winds up at them
  if((R.mode === "guard" || P.pers === "defensive") && R.tgt && winding(R.tgt) && dist(e.f.pos, pl.pos) < AI.guardRange + 1){ R.blockUntil = t + .6; e.f.setState("block"); e.f.blocking = true; }
  // abilities
  if(R.tgt && !R.atk.busy && !R.abil && R.mode !== "follow") tryAbility(pers, fxo);
}

/* ================================================================== combat: the partner's own hits (all through applyHit) */
function baseHit(){ const pl = player(), d = pl && pl.d || {}; return 8 * num(d.meleeMul, 1); }
export function partnerDamage(mult, e){
  const P = P_(), O = O_(), fxo = FX(); if(!P || !O) return 0;
  const L = K.level(O).L; let dmg = baseHit() * AI.hitBase * AI.lvFactor(L) * PERS[P.pers].dmgMul * D.RARITY[P.rarity].dmg * (1 + (fxo.dmg || 0)) * mult;
  if(fxo.passive.fresh && e && num(e.hp) > num(e.maxHp, 1) * .7) dmg *= 1 + fxo.passive.fresh;
  if(R.ghost || (awakeFor(P) && fxo.ultSync)) dmg *= 1.1;
  return Math.min(dmg, baseHit() * D.DMG_CAP.hit);
}
// true when the partner stands behind the foe (outside its 120 degree front)
function behind(f, e){ const y = num(e.yaw, 0), fx = Math.sin(y), fz = Math.cos(y), dx = f.pos.x - e.pos.x, dz = f.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1; return (fx * dx + fz * dz) / d < -.5; }
export function pStrike(e, mult, extra = {}){
  const g = game(), c = ctx(), ent = R.ent; if(!g || !c || !ent || !e || e.dead) return "dead";
  if(isFriend(e)){ stats.friendlyBlocked++; return "friend"; }
  const fxo = FX(); let dmg = partnerDamage(mult, e);
  const crit = rnd() < .05 + (fxo.crit || 0); if(crit) dmg *= 1.6;
  const h = { dmg, from: ent.f, crit, kind: "melee", knock: extra.knock != null ? extra.knock : 1.5, stun: extra.stun || 0, launch: extra.launch || 0, ignoreBlock: !!extra.ignoreBlock, pt: ent.pid };
  if(extra.backstab && behind(ent.f, e)) h.dmg *= 1 + extra.backstab;
  if(extra.exec && num(e.hp) < num(e.maxHp, 1) * .3) h.dmg *= 1 + extra.exec;
  let r = "miss"; try { r = c.applyHit(g, e, h); } catch (er) { err(er); }
  if(r === "hit" || r === "block"){ stats.hits++; stats.dmg += h.dmg; const rep = R.dmgRep; rep.n++; rep.sum += h.dmg; rep.max = Math.max(rep.max, h.dmg / (crit ? 1.6 : 1)); rep.ph = Math.max(rep.ph, baseHit());
    if(extra.pull && e.knock && e.knock.set){ const dx = ent.f.pos.x - e.pos.x, dz = ent.f.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1; if(d > 1.4) e.knock.set(dx / d * 6, 0, dz / d * 6); }
    if(extra.burn) addDot(e, h.dmg * extra.burn, 3); if(fxo.passive.mark) R.marks.set(e, now() + 5);
    try { const w = WM(); if(w && w.gainRes){ const G = w.DATA && w.DATA.RES && w.DATA.RES.gain; w.gainRes(ent.P.cat, (G ? G.light : .5) * .4 * (1 + (fxo.resGen || 0))); } } catch (er) {}
    queueKill(e, "partner"); }
  return r;
}
function addDot(e, total, dur){ R.dots.push({ e, dps: total / dur, until: now() + dur, acc: 0 }); if(R.dots.length > 24) R.dots.shift(); }
function tickDots(dt){ const t = now(), c = ctx(), g = game(); for(let i = R.dots.length - 1; i >= 0; i--){ const d = R.dots[i]; if(d.e.dead || t > d.until || !R.ent){ R.dots.splice(i, 1); continue; }
  d.acc += dt; if(d.acc >= .5){ const v = d.dps * d.acc; d.acc = 0; try { c.applyHit(g, d.e, { dmg: v, from: R.ent.f, kind: "dot", knock: 0, pt: R.ent.pid }); queueKill(d.e, "partner"); } catch (er) { err(er); } } } }
const inArc = (f, e, range, arc) => { const d = dist(f.pos, e.pos); if(d > range + (e.radius || .5) || Math.abs(e.pos.y - f.pos.y) > 2.6) return false; if(d < .3) return true; const v = fwdOf(f); return ((e.pos.x - f.pos.x) * v.x + (e.pos.z - f.pos.z) * v.z) / d >= arc; };
function inLine(ax, az, bx, bz, e, w){ const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1; const u = clamp(((e.pos.x - ax) * vx + (e.pos.z - az) * vz) / L2, 0, 1); return Math.hypot(e.pos.x - (ax + vx * u), e.pos.z - (az + vz * u)) < w + (e.radius || .5); }
const near = (pos, r) => foes().filter(e => !isFriend(e) && !e.isDummy && dist(e.pos, pos) <= r + (e.radius || .5));

function stepAttack(){
  const e = R.ent, t = now(), A = R.atk, fxo = FX(), P = e.P, pers = PERS[P.pers], aspd = 1 + (fxo.aspd || 0);
  if(A.busy){
    if(A.hitAt && t >= A.hitAt){ A.hitAt = 0; const tg = R.tgt; if(tg && !tg.dead && inArc(e.f, tg, AI.melee.reach + .5, AI.melee.arc - .2)){ const r = pStrike(tg, A.mult, { knock: A.last ? 4 : 1.2, stun: A.last ? .3 : 0 }); if(A.last && r === "hit" && rnd() < .2) say("combo"); }
      VFX.arcAt(e.f, P.col, A.last); }
    if(t >= A.end){ A.busy = 0; e.wpn && (e.wpn.visible = false); e.off && (e.off.visible = false); const len = AI.combo.length + (fxo.combo || 0);
      A.k = (A.k + 1) % len; A.next = t + (A.k === 0 ? pers.atkGap * 1.7 : pers.atkGap * .45) / aspd; if(/^(light|heavy)/.test(e.f.state)) e.f.setState("idle"); }
    return;
  }
  const tg = R.tgt; if(!tg || tg.dead || R.mode === "follow" || t < A.next || R.abil) return;
  if(dist(e.f.pos, tg.pos) > AI.melee.reach + (tg.radius || .5)) return;
  const len = AI.combo.length + (fxo.combo || 0), last = A.k === len - 1;
  A.mult = last ? 1.6 : AI.combo[Math.min(A.k, AI.combo.length - 1)]; A.last = last ? 1 : 0;
  e.f.setState(last ? "heavy" : ["light1", "light2", "light3"][A.k % 3]); A.busy = 1; A.hitAt = t + .16 / aspd; A.end = t + (last ? .55 : .38) / aspd;
  e.wpn && (e.wpn.visible = true); e.off && (e.off.visible = true);
}
function doDodge(foe){
  const e = R.ent, f = e.f, t = now(), fxo = FX(); R.dodgeAt = t + AI.dodgeCd; stats.dodges++;
  const dx = f.pos.x - foe.pos.x, dz = f.pos.z - foe.pos.z, d = Math.hypot(dx, dz) || 1, side = rnd() < .5 ? 1 : -1;
  const nx = (dx / d) * .7 + (-dz / d) * .7 * side, nz = (dz / d) * .7 + (dx / d) * .7 * side;
  try { f.knock && f.knock.set ? f.knock.set(nx * 9, 0, nz * 9) : (f.pos.x += nx * 1.6, f.pos.z += nz * 1.6); } catch (er) {}
  f.setState("dodge"); f.invulnT = .3; VFX.burst(f.pos, e.P.glow, .6);
  if(fxo.counter || fxo.passive.freeStrike) R.q.push({ at: t + .32, fn: () => { if(!foe.dead && dist(f.pos, foe.pos) < 3.2){ faceYaw(Math.atan2(foe.pos.x - f.pos.x, foe.pos.z - f.pos.z), 1); f.setState("light2"); pStrike(foe, .8 + (fxo.counter || 0)); VFX.arcAt(f, e.P.col, 1); } } });
}

/* ------------------------------------------------------------------ abilities (signature special + exclusive abilities) */
function abilityList(){ const e = R.ent, fxo = FX(); const L = [{ id: e.P.special.id, name: e.P.special.name, def: e.P.special, special: 1 }]; for(const n of fxo.abilities) L.push({ id: n.id, name: n.name, def: n.def }); return L; }
export const abilities = () => R.ent ? abilityList() : [];
function abilCd(a){ const fxo = FX(); return a.def.cd * (a.special && fxo.spec ? .75 : 1); }
function tryAbility(pers, fxo){
  const e = R.ent, t = now(), tg = R.tgt; if(!tg) return;
  for(const a of abilityList().reverse()){ // strongest (latest unlocked) first
    if((R.cd[a.id] || 0) > t) continue; const d = a.def, pl = player();
    if(d.arch === "heal"){ if(num(pl.hp) < num(pl.maxHp) * .7){ castAbility(a); return; } continue; }
    if(d.arch === "ward"){ if(num(pl.hp) < num(pl.maxHp) * .6 || R.mode === "guard"){ castAbility(a); return; } continue; }
    const r = d.range || 3, dT = dist(e.f.pos, tg.pos); if(dT > r + 1.5) continue;
    const group = near(tg.pos, 3).length, stunned = num(tg.stunT) > 0;
    let want = pers.ability * (1 + (fxo.adv || 0));
    if(P_().pers === "tactical" || fxo.adv) want *= (group >= 2 || stunned || tg.isBoss) ? 1.4 : .5;
    if(d.arch === "ult" && !(tg.isBoss || group >= 3 || num(pl.hp) < num(pl.maxHp) * .35)) continue;
    if(rnd() < want){ castAbility(a); return; }
  }
}
export function castAbility(a){
  const e = R.ent, t = now(), d = a.def, f = e.f, tg = R.tgt, P = e.P, pl = player(), c = ctx(); if(!e) return "none";
  R.cd[a.id] = t + abilCd(a); R.abil = { a, end: t + .7 }; stats.abilities++; net("a");
  const smul = a.special && FX().spec ? 1 + FX().spec : 1, M = (d.mult || 1) * smul;
  if(tg) faceYaw(Math.atan2(tg.pos.x - f.pos.x, tg.pos.z - f.pos.z), 1);
  e.wpn && (e.wpn.visible = true); e.off && (e.off.visible = true);
  const at = (s, fn) => R.q.push({ at: t + s, fn: () => { try { if(R.ent === e) fn(); } catch (er) { err(er); } } });
  const done = s => at(s, () => { R.abil = null; e.wpn && (e.wpn.visible = false); e.off && (e.off.visible = false); f.setState("idle"); });
  const opts = { knock: d.knock != null ? d.knock : 3, stun: d.stun || 0, burn: d.burn || 0, backstab: d.backstab || 0, pull: d.pull || (d.knock < 0 ? 1 : 0) };
  switch(d.arch){
    case "dash": { const n = d.n || 1; f.setState("heavy"); for(let i = 0; i < n; i++) at(.08 + i * .22, () => { const T = (i === 0 ? tg : near(f.pos, d.range).find(x => x !== tg) || tg); if(!T || T.dead) return;
        const ax = f.pos.x, az = f.pos.z, dx = T.pos.x - ax, dz = T.pos.z - az, L = Math.hypot(dx, dz) || 1, bx = T.pos.x + dx / L * 1.4, bz = T.pos.z + dz / L * 1.4;
        for(const x of near({ x: (ax + bx) / 2, z: (az + bz) / 2 }, L / 2 + 1)) if(inLine(ax, az, bx, bz, x, .9)) pStrike(x, M, opts);
        VFX.streak({ x: ax, y: f.pos.y, z: az }, { x: bx, y: f.pos.y, z: bz }, P.col); f.pos.x = bx; f.pos.z = bz; f.yaw = Math.atan2(dx, dz); }); done(.2 + n * .22); break; }
    case "line": { f.setState("heavy"); const ch = d.charge || .12; if(ch > .2) VFX.ring(f.pos, 1.2, P.glow, ch);
      at(ch, () => { const v = fwdOf(f), bx = f.pos.x + v.x * d.range, bz = f.pos.z + v.z * d.range; for(const x of near(f.pos, d.range + 1)) if(inLine(f.pos.x, f.pos.z, bx, bz, x, d.width || .9)) pStrike(x, M, opts);
        VFX.streak(f.pos, { x: bx, y: f.pos.y, z: bz }, P.col, d.width || .9); }); done(ch + .35); break; }
    case "spin": { const n = d.hits || 1; f.setState("light3"); for(let i = 0; i < n; i++) at(.1 + i * .12, () => { for(const x of near(f.pos, d.range)) pStrike(x, M, opts); VFX.ring(f.pos, d.range, P.col, .3); f.yaw += 2; }); done(.25 + n * .12); break; }
    case "slam": { f.setState("heavy"); const p0 = tg ? { x: tg.pos.x, y: tg.pos.y, z: tg.pos.z } : { x: f.pos.x, y: f.pos.y, z: f.pos.z };
      at(.32, () => { for(const x of near(p0, d.range)) pStrike(x, M, { ...opts, knock: 4 }); VFX.ring(p0, d.range, P.col, .5); VFX.burst(p0, P.glow, 1.6); try { game().shake && game().shake(.2); } catch (er) {} }); done(.7); break; }
    case "flurry": { const n = d.hits || 5; f.setState("light1"); for(let i = 0; i < n; i++) at(.06 + i * .08, () => { if(tg && !tg.dead && dist(f.pos, tg.pos) < d.range + 1.2){ pStrike(tg, M, { ...opts, knock: .4 }); VFX.arcAt(f, i % 2 ? P.glow : P.col, 0); f.setState(i % 2 ? "light2" : "light1"); } }); done(.2 + n * .08); break; }
    case "pull": { f.setState("throw"); at(.2, () => { for(const x of near(f.pos, d.range)) if(inArc(f, x, d.range, -.1)) pStrike(x, M, { ...opts, pull: 1, knock: 0 }); VFX.arcAt(f, P.col, 1, d.range); }); done(.55); break; }
    case "blink": { if(!tg) break; f.setState("dodge"); VFX.burst(f.pos, P.col, .7); at(.12, () => { const v = fwdOf(tg); f.pos.x = tg.pos.x - v.x * 1.2; f.pos.z = tg.pos.z - v.z * 1.2; f.yaw = Math.atan2(tg.pos.x - f.pos.x, tg.pos.z - f.pos.z); VFX.burst(f.pos, P.col, .7); f.setState("heavy"); });
      at(.26, () => { pStrike(tg, M, opts); VFX.arcAt(f, P.col, 1); }); done(.55); break; }
    case "wave": { f.setState("throw"); at(.18, () => { const v = fwdOf(f), T3 = c.T3; const mesh = VFX.waveMesh(P.col);
        const pr = { pos: new T3.Vector3(f.pos.x, f.pos.y + 1, f.pos.z), vel: new T3.Vector3(v.x * 18, 0, v.z * 18), team: "player", dmg: 0, radius: .9, life: d.range / 18, mesh, from: f, pierce: true,
          onHit: (s, x) => { if(!isFriend(x)) pStrike(x, M, opts); } };
        try { const g = game(), sp = c.spawnProjectile(g, pr); g.projectiles && sp && g.projectiles.indexOf(sp) < 0 && g.projectiles.push(sp); } catch (er) { err(er); } }); done(.5); break; }
    case "ult": { const n = d.hits || 5; f.setState("cast"); VFX.column(f.pos, P.col); say("combo", 1);
      for(let i = 0; i < n; i++) at(.2 + i * .14, () => { const T = tg && !tg.dead ? tg : near(f.pos, d.range)[0]; if(!T) return; const a2 = i * 2.4; f.pos.x = T.pos.x + Math.sin(a2) * 1.4; f.pos.z = T.pos.z + Math.cos(a2) * 1.4; f.yaw = Math.atan2(T.pos.x - f.pos.x, T.pos.z - f.pos.z);
        for(const x of near(T.pos, 1.8)) pStrike(x, M, { ...opts, knock: .6 }); VFX.arcAt(f, i % 2 ? P.glow : P.col, 1); f.setState(i % 2 ? "light2" : "heavy"); });
      at(.3 + n * .14, () => { const T = tg || f; VFX.ring(T.pos, d.range, P.col, .6); if(d.heal) heal(d.heal); if(d.shield) R.shield = Math.max(R.shield, num(pl.maxHp) * d.shield); });
      done(.5 + n * .14); break; }
    case "heal": { f.setState("cast"); at(.3, () => { heal(d.heal); VFX.column(pl.pos, P.glow); }); done(.6); break; }
    case "ward": { f.setState("cast"); at(.3, () => { R.shield = Math.max(R.shield, num(pl.maxHp) * d.shield); VFX.ring(pl.pos, 1.3, P.col, 1.2); toast("🛡 " + P.name.split(" ")[0] + ": " + a.name, "info", true); }); done(.6); break; }
    default: done(.3);
  }
  return "ok";
}
function heal(fr){ const pl = player(); if(!pl) return; pl.hp = Math.min(num(pl.maxHp), num(pl.hp) + num(pl.maxHp) * fr); emit("dmg", { pos: pl.pos.clone ? pl.pos.clone().setY(pl.pos.y + 1.8) : pl.pos, text: "+" + Math.round(num(pl.maxHp) * fr), kind: "heal" }); }

/* ================================================================== the AI step (every frame: move + carry out) */
function stepAI(dt){
  const e = R.ent, pl = player(), t = now(), f = e.f; if(!e || !pl) return;
  const P = e.P, pers = PERS[P.pers];
  // the player jumped far (teleport, fast travel, respawn): follow at once
  if(R.lastPlPos && Math.hypot(pl.pos.x - R.lastPlPos.x, pl.pos.z - R.lastPlPos.z) > 15) teleportNear(pl, "jump");
  R.lastPlPos = { x: pl.pos.x, z: pl.pos.z };
  if(t >= R.nextDecide) decide();
  if(R.tgt && (R.tgt.dead || isFriend(R.tgt))) { R.tgt = null; R.mode = "follow"; R.nextDecide = Math.min(R.nextDecide, t + .1); }
  if(R.blockUntil < t && f.blocking){ f.blocking = false; if(f.state === "block") f.setState("idle"); }
  const busy = R.atk.busy || R.abil || f.state === "dodge" && f.t < .3;
  let goal, d;
  const dPl = dist(f.pos, pl.pos);
  if(dPl > AI.follow.teleport) teleportNear(pl, "far");
  if(R.mode === "engage" && R.tgt){ const tg = R.tgt, dx = f.pos.x - tg.pos.x, dz = f.pos.z - tg.pos.z, L = Math.hypot(dx, dz) || 1, reach = AI.melee.reach * .8 + (tg.radius || .5);
    goal = { x: tg.pos.x + dx / L * reach, z: tg.pos.z + dz / L * reach }; }
  else if(R.mode === "guard" && R.tgt){ const tg = R.tgt, dx = tg.pos.x - pl.pos.x, dz = tg.pos.z - pl.pos.z, L = Math.hypot(dx, dz) || 1, k = Math.min(1.3, L * .5);
    goal = { x: pl.pos.x + dx / L * k, z: pl.pos.z + dz / L * k }; }
  else goal = unblock(behindSpot(pl), pl);
  if(!busy){ d = moveToward(dt, goal, R.mode !== "follow"); }
  else { try { f.physics(dt, 0, 0); } catch (er) {} f.speedNow = 0; d = Math.hypot(goal.x - f.pos.x, goal.z - f.pos.z); }
  if(R.tgt && (R.mode !== "follow")) { const tg = R.tgt; if(dist(f.pos, tg.pos) < 4) faceYaw(Math.atan2(tg.pos.x - f.pos.x, tg.pos.z - f.pos.z), dt * 12); }
  else if(f.speedNow < .1) faceYaw(pl.yaw, dt * 2);
  // stuck: wanted to move, barely moved
  const moved = R.lastPos ? Math.hypot(f.pos.x - R.lastPos.x, f.pos.z - R.lastPos.z) : 1; R.lastPos = { x: f.pos.x, z: f.pos.z };
  if(!busy && d > 1.5 && f.speedNow > 1 && moved < f.speedNow * dt * .15) R.stuckT += dt; else R.stuckT = Math.max(0, R.stuckT - dt * 2);
  if(R.stuckT > AI.follow.stuckSec) teleportNear(pl, "stuck");
  stepAttack();
  if(R.abil && t > R.abil.end + .6) R.abil = null;
  if(!busy && f.speedNow < .1 && !R.tgt && !/^(block|dodge|cast|hurt)$/.test(f.state) && f.state !== "idle" && !R.pose) f.setState("idle");
  // composure: recovers out of combat; empty = winded (falls back, can't intercept)
  const inFight = t - R.combatAt < 3; R.composure = Math.min(100, R.composure + dt * (inFight ? 1.5 : 8));
  if(R.winded && t > R.winded){ R.winded = 0; }
  // out of combat: victory, idle interactions
  if(!inFight && R.fightKills >= 2){ const kills = R.fightKills; R.fightKills = 0; say("victory"); if(K.bondRank(O_()) >= 3 && kills >= 3) startPose("victory", 1.4); }
  else if(!inFight) R.fightKills = Math.min(R.fightKills, 99);
  if(!inFight && !R.tgt && f.speedNow < .1 && pl.speedNow != null && num(pl.speedNow) < .1){ R.idleT += dt;
    if(R.idleT > 9 && K.bondRank(O_()) >= 2){ R.idleT = -AI.idleEvery; startPose(rnd() < .5 ? "stretch" : "look", 2.2); if(rnd() < .6) say("idle"); } } else R.idleT = Math.max(0, R.idleT);
  if(pl.dead && !R.wasDead){ R.wasDead = 1; say("defeat", 1); } else if(!pl.dead) R.wasDead = 0;
}

/* ================================================================== protecting the player (inside the game's hit path) */
function onIncoming(pl, h){
  const e = R.ent; if(!e || R.form !== "h" || R.trans || R.summon || R.dismiss) { absorbShield(pl, h); return; }
  const fxo = FX(), P = e.P, t = now(), d = dist(e.f.pos, pl.pos), hpF = num(pl.hp) / Math.max(1, num(pl.maxHp, 1));
  if(d < 6 && fxo.guardian) h.dmg = num(h.dmg) * (1 - fxo.guardian);
  if(R.blockUntil > t && d < AI.guardRange + 1){ h.dmg = num(h.dmg) * (1 - Math.min(.6, .15 + (fxo.stance || 0))); bumpSt("saves"); stats.guards++; }
  const ic = (fxo.intercept || 0) + (P.pers === "defensive" ? .08 : 0);
  if(!R.winded && h.dmg > 0 && hpF < .4 && d < AI.guardRange + 2 && rnd() < .05 + ic){
    const from = h.from && h.from.pos ? h.from.pos : null; const dmg0 = num(h.dmg);
    h.dmg = dmg0 * .15; h.knock = 0; h.stun = 0; h.launch = 0; stats.intercepts++; bumpSt("saves");
    if(from){ const dx = from.x - pl.pos.x, dz = from.z - pl.pos.z, L = Math.hypot(dx, dz) || 1; e.f.pos.x = pl.pos.x + dx / L * .9; e.f.pos.z = pl.pos.z + dz / L * .9; e.f.yaw = Math.atan2(dx, dz); }
    e.f.setState("block"); R.blockUntil = t + .5; VFX.ring(e.f.pos, .9, P.col, .3);
    emit("dmg", { pos: e.f.pos.clone ? e.f.pos.clone().setY(e.f.pos.y + 1.9) : e.f.pos, text: "Intercepted", kind: "miss" });
    R.composure -= clamp(dmg0 / Math.max(1, num(pl.maxHp, 1)) * 160, 4, 40); if(R.composure <= 0){ R.composure = 0; R.winded = t + 10; toast(P.name.split(" ")[0] + " is winded", "warn", true); }
    if(fxo.counter && h.from && !isFriend(h.from) && !h.from.dead) R.q.push({ at: t + .25, fn: () => { if(R.ent === e && !h.from.dead){ e.f.setState("heavy"); pStrike(h.from, 1 + fxo.counter, { knock: 3 }); VFX.arcAt(e.f, P.col, 1); } } });
    if(rnd() < .5) say("danger");
  }
  if(fxo.passive.oath && hpF < .3 && t - R.oathAt > 60){ R.oathAt = t; R.shield = Math.max(R.shield, num(pl.maxHp) * fxo.passive.oath); VFX.ring(pl.pos, 1.2, P.col, 1); }
  absorbShield(pl, h);
}
function absorbShield(pl, h){ if(R.shield > 0 && num(h.dmg) > 0){ const a = Math.min(R.shield, num(h.dmg)); R.shield -= a; h.dmg = num(h.dmg) - a; if(a > 0) emit("dmg", { pos: pl.pos.clone ? pl.pos.clone().setY(pl.pos.y + 1.4) : pl.pos, text: "Ward", kind: "miss" }); } }

/* ================================================================== the SLWM.hit wrapper */
// Runs inside game.js ot() before the damage, like SLWM.hit itself:
//   partner hit on a friend -> cancelled (a hair of i-frames so ot() returns "evade" and deals nothing)
//   foe hitting the player -> guardian / stance / interception / ward
//   the player hitting a foe -> remembered as the player's target; weapon-form + awakening bonuses; sync strike;
//   weapon-form echo strike; kill bookkeeping
function hitWrap(orig){
  const f = function(g, e, h){
    try {
      if(h && h.pt && isFriend(e)){ e.invulnT = Math.max(num(e.invulnT), 1e-4); h.dmg = 0; h.knock = 0; h.stun = 0; h.launch = 0; stats.friendlyBlocked++; return; }
      const pl = g && g.player;
      if(pl && e === pl && h && !h.pt) onIncoming(pl, h);
      else if(pl && h && h.from === pl && e && !isFriend(e)) onPlayerHit(pl, e, h);
    } catch (er) { err(er); }
    return orig.apply(this, arguments);
  };
  f.__up105 = 1; f.__inner = orig; return f;
}
function onPlayerHit(pl, e, h){
  R.plTgt = e; R.plTgtAt = now();
  if(h.kind === "jutsu") { queueKill(e, "player"); return; }
  const ent = R.ent; if(!ent){ queueKill(e, "player"); return; }
  const P = ent.P, fxo = FX(), t = now(); let mul = 1;
  if(R.form === "w") mul += (fxo.wform || 0) + (fxo.pForm ? .02 : 0);
  if(awakeFor(P)) mul += (fxo.enhAw || 0) + (fxo.ultSync ? .1 : 0);
  if(R.marks.get(e) > t) mul += .1;
  h.dmg = num(h.dmg) * Math.min(D.DMG_CAP.wform, mul);
  if(R.form === "w" && fxo.pForm && !h.crit && rnd() < .06){ h.crit = true; h.dmg *= 1.5; }
  // the player's own resonance builds faster with the partner (Resonance Efficiency)
  if(fxo.resEff) try { const w = WM(), G = w.DATA.RES.gain; w.gainRes(P.cat, G.light * fxo.resEff); } catch (er) {}
  if(R.form === "h" && !R.trans && fxo.syncStrike && e === R.tgt && t > R.echoAt && rnd() < fxo.syncStrike){ R.echoAt = t + 1.2 - (fxo.comboExt || 0) * .2;
    R.q.push({ at: t + .12, fn: () => { if(R.ent === ent && !e.dead && dist(ent.f.pos, e.pos) < 4){ ent.f.setState("light2"); pStrike(e, .7); VFX.arcAt(ent.f, P.glow, 0); } } }); }
  if(R.form === "w" && fxo.advTech && (pl.state === "heavy" || h.wm) && t > R.echoAt && rnd() < fxo.advTech){ R.echoAt = t + .8;
    R.q.push({ at: t + .12, fn: () => { if(R.ent === ent && !e.dead){ pStrike(e, .6); VFX.slashOn(e.pos, P.col); } } }); }
  queueKill(e, "player");
}
function queueKill(e, by){ if(!e || R.counted.has(e)) return; R.pending.push([e, by]); if(R.pending.length === 1) (W.queueMicrotask || (fn => Promise.resolve().then(fn)))(settleKills); }
function settleKills(){ const L = R.pending.splice(0); for(const [e, by] of L) if(e.dead && !R.counted.has(e)){ R.counted.add(e); try { onKill(e, by); } catch (er) { err(er); } } }
function onKill(e, by){
  const p = profile(); if(!p || e.isDummy) return;
  progress("intro", null, 1);
  const ent = R.ent; if(!ent) return; const pid = ent.pid, O = O_(); if(!O) return;
  const near2 = R.form === "w" || dist(ent.f.pos, player().pos) < 30; if(!near2) return;
  stats.kills++; R.fightKills++;
  addPXp(pid, Math.min(D.XP.killCap, D.XP.kill + D.XP.killPerLvl * num(e.level, 1)) * (e.isBoss ? 3 : 1));
  K.addBond(p, pid, "kill"); bumpSt("kills"); if(R.form === "w") bumpSt("wkills");
  progress("kill", pid, 1); if(R.form === "w") progress("wield", pid, 1);
  const fxo = FX(); if(by === "partner" && fxo.passive.harvest) heal(fxo.passive.harvest);
  if(R.form === "w" && fxo.pForm) R.tCd = 0;
}
function addPXp(pid, x){
  const p = profile(), t = now(); R.xpWin = R.xpWin.filter(a => t - a[0] < 60); const got = R.xpWin.reduce((s, a) => s + a[1], 0);
  const v = Math.max(0, Math.min(x, D.XP.perMinute - got)); if(!(v > 0)) return; R.xpWin.push([t, v]);
  const up = K.addXp(p, pid, v); if(up > 0){ const O = K.owned(p, pid); toast("⬆ " + PT[pid].name.split(" ")[0] + " reached partner level " + K.level(O).L + " (+" + up + " skill point" + (up > 1 ? "s" : "") + ")", "good"); }
}
function bumpSt(k, n = 1){ const e = R.ent; if(!e) return; for(const c of K.bumpSt(profile(), e.pid, k, n)) toast("🏅 Partner challenge: " + c.name + " (+1 partner skill point, +bond)", "good"); }

/* ================================================================== transformation: human <-> weapon */
export function canTransform(){
  const e = R.ent; if(!e) return "none"; if(R.trans) return "busy"; if(R.summon || R.dismiss) return "busy";
  if(blockReason()) return "blocked"; if(now() < R.tCd) return "cooldown";
  if(R.form === "h" && now() - e.born < TRANSFORM.minHumanTime) return "busy";
  const pl = player(); if(!pl || pl.dead) return "dead"; return "";
}
export function transform(){
  const w = canTransform(); if(w){ stats.refused["t:" + w] = (stats.refused["t:" + w] | 0) + 1; if(w === "none") toast("Summon your partner first (" + keyLabel(KEYS().summon) + ")", "warn", true); else if(w === "cooldown") toast("Transformation is recovering", "warn", true); return w; }
  const e = R.ent, fxo = FX(), to = R.form === "h" ? "w" : "h";
  R.trans = { to, t: 0, dur: TRANSFORM.time * (1 - (fxo.fastT || 0)) }; stats.transforms++; R.tgt = null; R.atk.busy = 0;
  if(to === "w"){ e.f.setState("cast"); say("transform", 1); } else { say("human", 1); }
  sfx("power"); net("t"); return "ok";
}
function stepTrans(dt){
  const T = R.trans, e = R.ent, pl = player(); if(!T || !e || !pl) return; T.t += dt; const u = clamp(T.t / T.dur, 0, 1), P = e.P, root = e.model.root;
  if(T.to === "w"){ // run to the player, rise, spin and shrink into a ribbon of light that flies into the hand
    const hx = pl.pos.x + Math.sin(pl.yaw + .6) * .7, hz = pl.pos.z + Math.cos(pl.yaw + .6) * .7;
    e.f.pos.x += (hx - e.f.pos.x) * Math.min(1, dt * 8); e.f.pos.z += (hz - e.f.pos.z) * Math.min(1, dt * 8);
    root.visible = true; e.f.syncModel(dt); root.position.y = e.f.pos.y + Math.sin(u * Math.PI) * .9; root.rotation.y = e.f.yaw + u * u * 14; root.scale.setScalar(Math.max(.02, 1 - u * u));
    if(!T.fx && u > .15){ T.fx = 1; VFX.column(e.f.pos, P.col); } if(!T.fx2 && u > .7){ T.fx2 = 1; VFX.streak(e.f.pos, pl.pos, P.glow, .3); }
    if(u >= 1){ R.trans = null; startWeaponForm(); }
  } else { // the blade leaves the hand, hangs in the air and unfolds into the partner
    if(!T.fx){ T.fx = 1; endWeaponForm(false); const s = { x: pl.pos.x + Math.sin(pl.yaw - .9) * 1.4, z: pl.pos.z + Math.cos(pl.yaw - .9) * 1.4 }; e.f.pos.set(s.x, pl.pos.y, s.z); e.f.yaw = pl.yaw; VFX.streak(pl.pos, e.f.pos, P.glow, .3); VFX.column(e.f.pos, P.col); }
    root.visible = true; e.f.setState("cast"); e.f.syncModel(dt); root.scale.setScalar(Math.max(.02, u)); root.rotation.y = e.f.yaw - (1 - u) * 10; root.position.y = e.f.pos.y + (1 - u) * .8;
    if(u >= 1){ R.trans = null; R.form = "h"; root.scale.setScalar(1); e.f.setState("idle"); afterTransform(); }
  }
}
function startWeaponForm(){
  const e = R.ent, pl = player(), c = ctx(); if(!e || !pl) return; const P = e.P;
  R.form = "w"; e.model.root.visible = false;
  const parts = pl.model && pl.model.parts; R.held = [];
  try { if(parts && parts.armR && parts.armR.el){
      pl.model.root.traverse(o => { if(o.name && o.name.startsWith("g3:") && o.visible && (o.parent === parts.armR.el || (parts.armL && o.parent === parts.armL.el))){ o.visible = false; R.held.push(o); } });
      const g = MD.weapon(c.T3, P); MD.holdIn(c.T3, parts.armR.el, g); MD.attach(c.T3, pl.model, g); R.hold = [g];
      if(g.userData.off && parts.armL && parts.armL.el){ MD.holdIn(c.T3, parts.armL.el, g.userData.off, -1); MD.attach(c.T3, pl.model, g.userData.off); R.hold.push(g.userData.off); } } } catch (er) { err(er); }
  VFX.ring(pl.pos, 1.4, P.col, .5); VFX.burst(pl.pos, P.glow, 1); afterTransform();
  try { const w = WM(); w && w.invalidate && w.invalidate(); w && w.refresh && w.refresh(); w && w.skinDirty && w.skinDirty(); } catch (er) {}
  toast("⚔ " + P.weapon.name + ": " + P.name.split(" ")[0] + " is your weapon (" + (WM() && WM().DATA ? WM().DATA.CAT[P.cat].name : P.cat) + " mastery)", "good", true);
}
function endWeaponForm(silent){
  for(const o of R.hold || []) try { o.parent && o.parent.remove(o); } catch (er) {}
  for(const o of R.held || []) o.visible = true; R.hold = null; R.held = [];
  if(R.form === "w"){ R.form = "h"; if(R.ent) R.ent.model.root.visible = true; }
  try { const w = WM(); w && w.invalidate && w.invalidate(); w && w.refresh && w.refresh(); w && w.skinDirty && w.skinDirty(); } catch (er) {}
  if(silent && R.ent){ const pl = player(); R.ent.model.root.scale.setScalar(1); if(pl) teleportNear(pl, "form"); }
}
function afterTransform(){
  const fxo = FX(), pl = player(), e = R.ent; R.tCd = now() + TRANSFORM.cd * (1 - (fxo.fastT || 0));
  if(fxo.tMast && pl){ const r = TRANSFORM.shock.r + (fxo.tMast - 1); for(const x of near(pl.pos, r)) pStrike(x, TRANSFORM.shock.mult * fxo.tMast, { knock: 6 }); VFX.ring(pl.pos, r, e.P.col, .5); pl.invulnT = Math.max(num(pl.invulnT), TRANSFORM.shock.guard * .5); }
}
export const form = () => R.ent ? R.form : null;

/* ================================================================== duo techniques */
export function duoInfo(id){
  const p = profile(), e = R.ent, O = e ? K.owned(p, e.pid) : null; const d = DUO[id]; if(!d) return null;
  const w = WM(); let mastery = 0, res = 0, awake = false;
  try { const C = w.CORE.cat(p, e ? e.P.cat : d.cat); mastery = w.CORE.level(C).rank; res = C.res.m / w.DATA.RES.max; awake = !!(w.runtime.res.on && e && w.runtime.res.cat === e.P.cat); } catch (er) {}
  const why = e ? K.duoWhy(e.pid, O, id, { form: R.form === "w" ? "weapon" : "human", mastery, res, awake }) : "Summon your partner";
  const cdLeft = Math.max(0, (R.duoCd[id] || 0) - now());
  return { d, why, cdLeft, mastery, res, awake };
}
export function duoSlots(){ const O = O_(); return O ? O.duo.slice() : K.defaultDuos(); }
export function castDuoSlot(i){ return castDuo(duoSlots()[i]); }
export function castDuo(id){
  const I = duoInfo(id); if(!I) return "unknown"; const e = R.ent, pl = player(), d = I.d;
  if(I.why){ stats.refused["duo:" + id] = (stats.refused["duo:" + id] | 0) + 1; toast(d.name + ": " + I.why, "warn", true); return I.why; }
  if(I.cdLeft > 0){ toast(d.name + " is recovering (" + Math.ceil(I.cdLeft) + "s)", "warn", true); return "cooldown"; }
  if(R.trans || R.summon || R.dismiss) return "busy"; const b = blockReason(); if(b) return b;
  const w = WM(); let tg = R.plTgt && !R.plTgt.dead && dist(R.plTgt.pos, pl.pos) < d.range + 3 ? R.plTgt : null;
  if(!tg){ let bd = d.range + 3; for(const f of foes()){ if(isFriend(f)) continue; const dd = dist(f.pos, pl.pos); if(dd < bd){ bd = dd; tg = f; } } }
  if(!tg){ toast(d.name + ": no foe in reach", "warn", true); return "no target"; }
  const fxo = FX(), amp = 1 + (fxo.duoAmp || 0), P = e.P, t = now();
  R.duoCd[id] = t + d.cd * (fxo.perfSync ? .7 : 1); stats.duos++;
  if(d.id === "break" && !I.awake){ try { const C = w.CORE.cat(profile(), P.cat); C.res.m = Math.max(0, C.res.m - w.DATA.RES.max * d.res); } catch (er) {} }
  const plS = (mult, ex = {}) => { try { return w && w.strike ? w.strike(tg, mult * amp, ex) : "miss"; } catch (er) { err(er); return "miss"; } };
  const ptS = (x, mult, ex = {}) => pStrike(x, mult * amp, ex);
  const at = (s, fn) => R.q.push({ at: t + s, fn: () => { try { fn(); } catch (er) { err(er); } } });
  const pose = (k, dur) => { try { w && w.POSE && w.POSE.start(k, dur, k === "spin" ? "spin" : ""); } catch (er) {} };
  const face = () => { pl.yaw = Math.atan2(tg.pos.x - pl.pos.x, tg.pos.z - pl.pos.z); };
  const side = s => { if(R.form !== "h") return; const v = { x: tg.pos.x - pl.pos.x, z: tg.pos.z - pl.pos.z }, L = Math.hypot(v.x, v.z) || 1; e.f.pos.x = tg.pos.x + (v.x / L) * 1.3 * s + (-v.z / L) * .6; e.f.pos.z = tg.pos.z + (v.z / L) * 1.3 * s + (v.x / L) * .6; e.f.yaw = Math.atan2(tg.pos.x - e.f.pos.x, tg.pos.z - e.f.pos.z); };
  const closeIn = () => { const v = { x: tg.pos.x - pl.pos.x, z: tg.pos.z - pl.pos.z }, L = Math.hypot(v.x, v.z) || 1; if(L > 2){ const k = (L - 1.4) / L; VFX.streak(pl.pos, { x: pl.pos.x + v.x * k, y: pl.pos.y, z: pl.pos.z + v.z * k }, P.col, .5); pl.pos.x += v.x * k; pl.pos.z += v.z * k; } };
  face(); VFX.ring(pl.pos, 1.6, P.col, .4); net("d" + D.DUOS.indexOf(d));
  switch(d.anim){
    case "dual": closeIn(); side(1); pose("cross", .5); e.f.setState("heavy"); at(.15, () => { plS(d.mult); ptS(tg, d.pmult, { knock: 3 }); VFX.slashOn(tg.pos, P.col); VFX.slashOn(tg.pos, P.glow); }); break;
    case "cross": { pose("sweep", .55); const a0 = { x: pl.pos.x, z: pl.pos.z }, v = fwdOf(pl), b0 = { x: pl.pos.x + v.x * d.range, z: pl.pos.z + v.z * d.range };
      if(R.form === "h"){ e.f.pos.x = tg.pos.x - v.z * 3; e.f.pos.z = tg.pos.z + v.x * 3; e.f.yaw = Math.atan2(v.z, -v.x); e.f.setState("heavy"); }
      at(.18, () => { const hit = new Set(); for(const x of near(tg.pos, d.range)) if(inLine(a0.x, a0.z, b0.x, b0.z, x, 1)){ hit.add(x); w.strike(x, d.mult * amp); }
        const c1 = { x: tg.pos.x - v.z * 3, z: tg.pos.z + v.x * 3 }, c2 = { x: tg.pos.x + v.z * 3, z: tg.pos.z - v.x * 3 };
        for(const x of near(tg.pos, d.range)) if(inLine(c1.x, c1.z, c2.x, c2.z, x, 1)) ptS(x, d.pmult);
        VFX.streak({ ...a0, y: pl.pos.y }, { ...b0, y: pl.pos.y }, P.col, 1); VFX.streak({ ...c1, y: pl.pos.y }, { ...c2, y: pl.pos.y }, P.glow, 1); if(R.form === "h"){ e.f.pos.x = c2.x; e.f.pos.z = c2.z; } }); break; }
    case "launch": side(-1); e.f.setState("heavy"); at(.12, () => { ptS(tg, .6, { launch: 9, knock: 0 }); VFX.column(tg.pos, P.col); });
      at(.5, () => { closeIn(); pose("over", .45); plS(d.mult, { stun: .6, knock: 2 }); VFX.ring(tg.pos, 2.4, P.col, .4); try { game().shake && game().shake(.25); } catch (er) {} }); break;
    case "crossfire": closeIn(); for(let i = 0; i < (d.hits || 4); i++){ at(.1 + i * .2, () => { if(tg.dead) return; if(i % 2 === 0){ pose(i % 4 ? "cross" : "over", .2); plS(d.mult); } else { side(i % 4 === 1 ? 1 : -1); e.f.setState(i % 4 === 1 ? "light1" : "light2"); ptS(tg, d.pmult); } VFX.slashOn(tg.pos, i % 2 ? P.glow : P.col); }); }
      at(.12, () => { if(R.form === "h") side(1); }); break;
    case "breaker": closeIn(); pose("over", .6); VFX.column(pl.pos, P.col); at(.3, () => { for(const x of near(pl.pos, d.range)) w.strike(x, d.mult * amp, { ignoreBlock: true, knock: 8, stun: .6, heavy: true });
      VFX.ring(pl.pos, d.range, P.col, .6); VFX.ring(pl.pos, d.range * .6, P.glow, .5); VFX.burst(pl.pos, P.glow, 2.4); try { game().shake && game().shake(.45); } catch (er) {} }); break;
    case "exec": closeIn(); pose("draw", .5); at(.22, () => { plS(d.mult, { exec: d.exec, ignoreBlock: true, knock: 3 }); VFX.slashOn(tg.pos, P.col); VFX.slashOn(tg.pos, P.glow); VFX.streak(pl.pos, tg.pos, P.col, .4); }); break;
    case "final": { if(R.form === "w") makeGhost(4.5); closeIn(); VFX.column(pl.pos, P.col); say("resonance", 1);
      for(let i = 0; i < (d.hits || 6); i++) at(.15 + i * .16, () => { if(tg.dead) return; pose(["cross", "over", "sweep"][i % 3], .18); plS(d.mult, { knock: .5 }); if(R.form === "h"){ side(i % 2 ? 1 : -1); e.f.setState(i % 2 ? "light2" : "heavy"); } ptS(tg, d.pmult, { knock: .5 }); VFX.slashOn(tg.pos, i % 2 ? P.glow : P.col); });
      at(.25 + (d.hits || 6) * .16, () => { for(const x of near(tg.pos, 4)) { w.strike(x, 2.5 * amp, { knock: 7, ignoreBlock: true }); ptS(x, 1.5); } VFX.ring(tg.pos, 4, P.col, .7); VFX.burst(tg.pos, P.glow, 3); try { game().shake && game().shake(.5); } catch (er) {} }); break; }
  }
  const p = profile(); K.addBond(p, e.pid, "duo"); bumpSt("duos"); addPXp(e.pid, D.XP.duo); progress("duo", e.pid, 1); if(rnd() < .35) say("combo");
  return "ok";
}

/* ================================================================== resonance: awakenings with your partner */
const awakeFor = P => { try { const r = WM().runtime.res; return !!(r.on && P && r.cat === P.cat); } catch (e) { return false; } };
function stepResonance(dt){
  const e = R.ent, w = WM(); if(!e || !w || !w.runtime) return; const P = e.P, fxo = FX(), r = w.runtime.res, on = awakeFor(P), t = now();
  if(on && !R.wasAwake){ R.wasAwake = 1; if(fxo.resDur) r.t *= 1 + fxo.resDur; say("resonance", 1);
    if(K.bondRank(O_()) >= 4) startAura(); if(fxo.ultSync && R.form === "w") makeGhost(r.t); }
  if(!on && R.wasAwake){ R.wasAwake = 0; endAura(); endGhost(); }
  if(on && fxo.resTech && R.form === "h" && t > R.arcAt && R.tgt && !R.tgt.dead){ R.arcAt = t + (fxo.resTech >= 2 ? 3 : 4);
    castAbility({ id: "resarc", name: "Resonant Arc", def: { arch: "wave", mult: fxo.resTech >= 2 ? 1.6 : 1.2, cd: 0, range: 12 } }); }
  if(R.ghost){ stepGhost(dt); }
  if(R.aura){ R.aura.rotation.y += dt * 2; }
}
function startAura(){ const pl = player(), c = ctx(), P = P_(); if(!pl || !pl.model || R.aura) return; try { const T3 = c.T3, g = new T3.Group();
  const perfect = K.bondRank(O_()) >= 6; for(let i = 0; i < (perfect ? 2 : 1); i++){ const m = new T3.Mesh(new T3.TorusGeometry(1.05 + i * .25, .025, 6, 40), mat(i ? P.glow : P.col, .7)); m.rotation.x = Math.PI / 2; m.position.y = .15 + i * 1.9; g.add(m); }
  pl.model.root.add(g); R.aura = g; } catch (er) { err(er); } }
function endAura(){ if(R.aura){ try { R.aura.parent && R.aura.parent.remove(R.aura); } catch (e) {} R.aura = null; } }
function makeGhost(life){ const c = ctx(), pl = player(), P = P_(); if(!pl || !P || R.ghost) return; try { const m = buildHuman(P, { outline: false }); MD.ghostify(c.T3, m.root, P.glow); (game().scene || pl.model.root.parent).add(m.root);
  const g = MD.weapon(c.T3, P); MD.ghostify(c.T3, g, P.col); if(m.parts.armR && m.parts.armR.el){ MD.holdIn(c.T3, m.parts.armR.el, g); MD.attach(c.T3, m, g); }
  R.ghost = { m, until: now() + (life || 6), next: 0, st: "idle", t: 0, x: pl.pos.x, z: pl.pos.z, yaw: pl.yaw }; } catch (er) { err(er); } }
function stepGhost(dt){ const G = R.ghost, pl = player(), t = now(); if(!G || !pl) return; if(t > G.until || !R.ent){ endGhost(); return; }
  const s = { x: pl.pos.x + Math.sin(pl.yaw + 1.9) * 1.3, z: pl.pos.z + Math.cos(pl.yaw + 1.9) * 1.3 }; G.x += (s.x - G.x) * Math.min(1, dt * 8); G.z += (s.z - G.z) * Math.min(1, dt * 8); G.yaw = pl.yaw; G.t += dt;
  const tg = R.plTgt && !R.plTgt.dead && dist(R.plTgt.pos, pl.pos) < 5 ? R.plTgt : null;
  if(tg && t > G.next){ G.next = t + 1.1; G.st = G.st === "light1" ? "light2" : "light1"; G.t = 0; pStrike(tg, .6); VFX.slashOn(tg.pos, R.ent.P.glow); }
  try { G.m.root.position.set(G.x, pl.pos.y, G.z); G.m.root.rotation.y = G.yaw; G.m.animate(dt, { speed: 0, state: G.t < .4 ? G.st : "idle", t: G.t, grounded: true }); } catch (er) {} }
function endGhost(){ if(R.ghost){ try { R.ghost.m.root.parent && R.ghost.m.root.parent.remove(R.ghost.m.root); } catch (e) {} R.ghost = null; } }

/* ================================================================== dialogue: text bubbles (+ optional browser speech) */
const CHATTY = { idle: 1, combo: 1, victory: 1 };
export function say(kind, force){
  const e = R.ent, p = profile(); if(!e || !p) return null; const P = e.P, S = K.state(p), t = now();
  let L = P.lines[kind]; if(!L || !L.length) return null;
  if(kind === "idle" && K.bondRank(O_()) >= 4 && rnd() < .4) L = P.lines.bond;
  if(!force && CHATTY[kind] && t - (R.lastLine.any || -99) < AI.bubbleEvery) return null;
  if(!force && t - (R.lastLine[kind] || -99) < 6) return null;
  R.lastLine[kind] = t; R.lastLine.any = t;
  const text = L[Math.floor(rnd() * L.length)];
  if(S.bubbles) bubble(text, P);
  if(S.voice) speak(text, P.voice);
  stats.bubbles++; emit("ptLine", { pid: e.pid, kind, text }); return text;
}
function bubble(text, P){
  clearBubble(); const c = ctx(); if(!c || !c.textSprite) return;
  try { const sp = c.textSprite(text, { color: "#ffffff", size: 30, bg: "rgba(8,14,32,0.78)" }); const img = sp.material && sp.material.map && sp.material.map.image; const asp = img && img.width ? img.width / img.height : 6;
    sp.scale.set(.34 * asp, .34, 1); sp.renderOrder = 20; sp.material.depthTest = false; (game().scene).add(sp); R.bubble = { sp, until: now() + 2.6 + text.length * .03, text }; } catch (er) { err(er); }
}
function clearBubble(){ if(R.bubble){ try { R.bubble.sp.parent && R.bubble.sp.parent.remove(R.bubble.sp); R.bubble.sp.material && R.bubble.sp.material.map && R.bubble.sp.material.map.dispose && R.bubble.sp.material.map.dispose(); } catch (e) {} R.bubble = null; } }
function stepBubble(){ const B = R.bubble; if(!B) return; if(now() > B.until){ clearBubble(); return; } const e = R.ent, pl = player(); const at = e && R.form === "h" && e.model.root.visible ? e.f.pos : pl && pl.pos; if(at) B.sp.position.set(at.x, at.y + 2.45, at.z); }
function speak(text, v){ try { const S = W.speechSynthesis; if(!S || typeof W.SpeechSynthesisUtterance !== "function") return; S.cancel && S.cancel(); const u = new W.SpeechSynthesisUtterance(text); u.pitch = v.pitch; u.rate = v.rate; u.volume = .75; S.speak(u); } catch (e) {} }

/* ================================================================== poses on top of the rig's own animation */
function startPose(k, dur){ R.pose = { k, t: 0, dur }; }
function stepPoses(dt){
  const e = R.ent; if(!e) return; const m = e.model, P = m.parts || {};
  if(m.parts && m.parts.ptSigil){ const s = m.parts.ptSigil; s.rotation.y += dt * 1.2; s.position.y = .62 + Math.sin(now() * 2) * .03; s.visible = !(R.atk.busy || R.abil); }
  const Z = R.pose; if(!Z) return; Z.t += dt; const u = Z.t / Z.dur; if(u >= 1){ R.pose = null; return; } const w = Math.sin(Math.min(1, u) * Math.PI);
  if(!P.armL || !P.armR) return;
  if(Z.k === "victory"){ P.armR.sh.rotation.x = -2.8 * w; P.armR.sh.rotation.z = -.3 * w; if(e.wpn) e.wpn.visible = u < .9; }
  else if(Z.k === "stretch"){ P.armL.sh.rotation.x = -2.9 * w; P.armR.sh.rotation.x = -2.9 * w; if(P.torso) P.torso.rotation.x = -.15 * w; }
  else if(Z.k === "look"){ if(P.head) P.head.rotation.y = Math.sin(u * Math.PI * 2) * .7; }
}

/* ================================================================== VFX (game three.js + the game's fx list) */
const MATC = new Map();
function mat(col, op = .8){ const c = ctx(); const k = col + "|" + op; let m = MATC.get(k); if(!m){ m = new c.T3.MeshBasicMaterial({ color: hexInt(col), transparent: true, opacity: op, depthWrite: false }); m.blending = c.T3.AdditiveBlending; m.side = c.T3.DoubleSide; MATC.set(k, m); } return m; }
function addFx(obj, life, fn){ const g = game(); if(!g || !g.fx || !g.fx.addMesh) return; try { obj.traverse(o => { if(o.material) o.material = o.material.clone(); }); g.fx.addMesh(obj, life, fn); } catch (e) { err(e); } }
export const VFX = {
  ring(pos, r, col, life = .4){ const w = WM(); if(w && w.VFX) return w.VFX.ring(pos, r, col, life); },
  burst(pos, col, r = 1){ const w = WM(); if(w && w.VFX) return w.VFX.burst(pos, col, r); },
  arcAt(f, col, big, r){ const w = WM(); if(!w || !w.VFX) return; const y0 = -f.yaw + Math.PI / 2, h = big ? 1.3 : .9; w.VFX.arc(f.pos, 0, r || (big ? 2.4 : 1.9), y0 - h, y0 + h, col, 1 + (big ? .2 : 0), .2, big ? .45 : .3); },
  slashOn(pos, col){ const w = WM(); if(!w || !w.VFX) return; const a = rnd() * Math.PI * 2; w.VFX.arc(pos, a, 1.3, -.9, .9, col, .7 + rnd() * .8, .18, .25); },
  streak(a, b, col, wd = .6){ const c = ctx(); if(!c) return; const T3 = c.T3, L = Math.hypot(b.x - a.x, b.z - a.z) || .1; const m = new T3.Mesh(new T3.PlaneGeometry(wd, L), mat(col, .7)); m.rotation.x = -Math.PI / 2; m.position.z = L / 2;
    const g = new T3.Group(); g.add(m); g.position.set(a.x, (a.y || 0) + 1, a.z); g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); addFx(g, .35, (o, t) => { o.children[0].material.opacity = .7 * Math.max(0, 1 - t / .35); o.children[0].scale.x = 1 + t * 2; }); },
  column(pos, col){ const c = ctx(); if(!c) return; const T3 = c.T3; const m = new T3.Mesh(new T3.CylinderGeometry(.5, .7, 3.2, 18, 1, true), mat(col, .45)); m.position.set(pos.x, (pos.y || 0) + 1.6, pos.z);
    addFx(m, .7, (o, t) => { o.material.opacity = .45 * Math.max(0, 1 - t / .7); o.scale.set(1 + t, 1 + t * .4, 1 + t); }); },
  waveMesh(col){ const c = ctx(), T3 = c.T3; const g = new T3.Mesh(new T3.RingGeometry(.7, .95, 20, 1, Math.PI * .15, Math.PI * .7), mat(col, .85)); g.rotation.x = -Math.PI / 2; const G = new T3.Group(), I = new T3.Group(); I.add(g); I.rotation.y = Math.PI; G.add(I); return G; },
};

/* ================================================================== partner story missions on the Mission Desk */
let MISSIONS_IN = false;
function missionList(){ const c = ctx(); return c && Array.isArray(c.MISSIONS) ? c.MISSIONS : null; }
export const MISSIONS = [D.MISSION_INTRO, ...D.storyMissions()];
function installMissions(){
  const L = missionList(); if(!L) return false;
  for(const m of MISSIONS) if(!L.find(x => x.id === m.id)) L.push(m);
  MISSIONS_IN = true; return true;
}
function refreshMissions(){ // gates that depend on who you have and how close you are
  const p = profile(); if(!p) return; const S = K.state(p);
  for(const m of MISSIONS){ if(m.id === "pt_intro"){ m.req = undefined; m.reqText = undefined; continue; }
    const O = S.owned[m.pid], first = PT[m.pid].name.split(" ")[0];
    if(!O){ m.req = "__pt_locked"; m.reqText = "Make a Pact with " + PT[m.pid].name + " first"; }
    else if(K.bondRank(O) < m.bondReq){ m.req = "__pt_locked"; m.reqText = "Needs " + D.BOND_RANKS[m.bondReq] + " bond with " + first; }
    else { m.req = m.ch > 1 ? "pt_" + m.pid + "_" + (m.ch - 1) : undefined; m.reqText = undefined; }
  }
}
// obj: intro | kill | duo | boss | wield. Counts only for an accepted (active) partner mission.
export function progress(obj, pid, n){
  const p = profile(); if(!p || !p.missions || !p.missions.active) return 0; let done = 0;
  for(const id of Object.keys(p.missions.active)){
    const m = MISSIONS.find(x => x.id === id); if(!m) continue;
    const want = obj === "intro" ? m.id === "pt_intro" : m.pid === pid && m.obj === obj; if(!want) continue;
    const a = p.missions.active[id]; a.progress = Math.min(m.count, num(a.progress) + n); emit("mission", { type: "progress", mission: m });
    if(a.progress >= m.count){ completeMission(p, m); done++; }
  }
  return done;
}
function completeMission(p, m){
  const c = ctx();
  if(c && typeof c.missionDone === "function") c.missionDone(p, m);   // the game's own completion: done list, ryo, XP, toast, history
  else { delete p.missions.active[m.id]; (p.missions.done = p.missions.done || []).push(m.id); p.ryo = num(p.ryo) + m.ryo; emit("ryo"); if(c && c.addXp) c.addXp(p, m.xp, "mission"); emit("mission", { type: "complete", mission: m }); }
  const S = K.state(p);
  if(m.id === "pt_intro"){ S.intro = 1; S.rev++; toast("🜲 A Living Weapon answers you. Open Partners to make your first Pact.", "good"); setTimeout(() => { try { open("roster"); } catch (e) {} }, 400); return; }
  const r = D.STORY_REWARD[m.ch - 1]; addPXp(m.pid, r.pxp); K.addBond(p, m.pid, "story", r.bond / D.BOND.story);
  if(R.ent && R.ent.pid === m.pid) say("bond", 1);
  toast("📜 " + m.title + " complete: +" + r.bond + " bond with " + PT[m.pid].name.split(" ")[0], "good");
}

/* ================================================================== network: what other players see + the server check */
const ANIM_I = st => { const i = D.ANIMS.indexOf(st); if(i >= 0) return i; return /^run|walk/.test(st) ? 1 : 0; };
function vxOut(s){ try {
  const e = R.ent, pl = player(); if(!e || !pl) return;
  const fm = R.trans ? "t" : R.summon ? "s" : R.form === "w" ? "w" : "h";
  const st = e.f.speedNow > .3 && !/^(light|heavy|block|dodge|cast|throw)/.test(e.f.state) ? "run" : e.f.state;
  const dx = clamp(Math.round((e.f.pos.x - pl.pos.x) * 10), -99, 99), dz = clamp(Math.round((e.f.pos.z - pl.pos.z) * 10), -99, 99);
  s.pt = D.PT_INDEX[e.pid] + "." + fm + "." + ANIM_I(st) + "." + dx + "." + dz + "." + clamp(Math.round(((e.f.yaw % 6.283) + 6.283) % 6.283 * 100 - 314), -314, 314);
} catch (er) { err(er); } }
function net(code){ try { const e = R.ent; if(!e) return; emit("ckev", { k: "ck", id: "pt:" + D.PT_INDEX[e.pid] + "." + code }); stats.netOut++; } catch (er) { err(er); } }
const REM = new Map();   // remote player -> { pid, model, f..., hold }
export const remotes = REM;
export function remoteEv(rp, id){
  const m = D.NET.evRe.exec(String(id || "")); if(!m) return false; stats.netIn++;
  const P = D.PARTNERS[+m[1]], X = REM.get(rp), at = X && X.model && X.model.root.visible ? X.model.root.position : rp && rp.model && rp.model.root && rp.model.root.position; if(!P || !at) return true;
  const code = m[2];
  try { if(code === "u" || code === "t") VFX.column(at, P.col); else if(code === "x") VFX.ring(at, 1.4, P.col); else if(code === "a") VFX.burst(at, P.glow, 1.2); else if(code[0] === "d"){ VFX.ring(at, 2.4, P.col, .5); VFX.burst(at, P.glow, 1.6); } } catch (er) { err(er); }
  return true;
}
function hookRemoteEv(){ const g = game(); const ck = g && g.ck; if(!ck || typeof ck.remoteEv !== "function" || ck.remoteEv.__up105) return;
  const prev = ck.remoteEv; const f = function(rp, e){ if(e && typeof e.id === "string" && e.id.startsWith("pt:")) return remoteEv(rp, e.id); return prev.apply(this, arguments); };
  for(const k of Object.keys(prev)) if(k.startsWith("__")) f[k] = prev[k]; f.__up105 = 1; ck.remoteEv = f; }
export function parseVx(v){ const m = D.NET.vxRe.exec(String(v || "")); if(!m) return null; return { pi: +m[1], P: D.PARTNERS[+m[1]], form: m[2], anim: D.ANIMS[+m[3]] || "idle", dx: +m[4] / 10, dz: +m[5] / 10, yaw: (+m[6] + 314) / 100 }; }
function stepRemotes(dt){
  hookRemoteEv();
  const g = game(), M = g && g.mp && g.mp.remotes; if(!M || !M.values) { if(REM.size) for(const [r] of REM) freeRemote(r); return; }
  const live = new Set(M.values());
  for(const [r] of REM) if(!live.has(r)) freeRemote(r);
  for(const r of live){
    if(!r || !r.model || !r.model.root) continue;
    const v = parseVx(r.vx && r.vx.pt);
    let X = REM.get(r);
    if(!v){ if(X) freeRemote(r); continue; }
    if(X && X.pid !== v.P.id){ freeRemote(r); X = null; }
    if(!X){ try { const m = buildHuman(v.P, { outline: false }); g.scene.add(m.root); X = { pid: v.P.id, model: m, x: r.model.root.position.x + v.dx, z: r.model.root.position.z + v.dz, yaw: v.yaw, t: 0, st: "idle", hold: null }; REM.set(r, X); stats.remoteBuilt++; } catch (er) { err(er); continue; } }
    const rp = r.model.root.position; X.x += (rp.x + v.dx - X.x) * Math.min(1, dt * 10); X.z += (rp.z + v.dz - X.z) * Math.min(1, dt * 10); X.yaw = v.yaw;
    if(X.st !== v.anim){ X.st = v.anim; X.t = 0; } X.t += dt;
    const weapon = v.form === "w";
    X.model.root.visible = !weapon; X.model.root.position.set(X.x, rp.y, X.z); X.model.root.rotation.y = X.yaw; X.model.root.scale.setScalar(v.form === "s" ? .6 : v.form === "t" ? .5 : 1);
    try { if(!weapon) X.model.animate(dt, { speed: v.anim === "run" ? 6 : 0, state: v.anim === "run" ? "idle" : v.anim, t: X.t, grounded: true }); } catch (er) {}
    const parts = r.model.parts;
    if(weapon && !X.hold && parts && parts.armR && parts.armR.el){ try { const c = ctx(); X.hold = MD.weapon(c.T3, v.P); MD.holdIn(c.T3, parts.armR.el, X.hold); MD.attach(c.T3, r.model, X.hold); } catch (er) { err(er); } }
    if(!weapon && X.hold){ try { X.hold.parent && X.hold.parent.remove(X.hold); } catch (er) {} X.hold = null; }
  }
}
function freeRemote(r){ const X = REM.get(r); if(!X) return; try { X.model.root.parent && X.model.root.parent.remove(X.model.root); X.hold && X.hold.parent && X.hold.parent.remove(X.hold); } catch (e) {} REM.delete(r); stats.remoteFreed++; }
// POST /mp/pt with the partner summary + the damage report (see srv/pt_block.js). A refusal re-validates the save.
async function netCheck(force){
  const p = profile(), g = game(), c = ctx(); if(!p || !g || !g.mp || !c || !c.MP_URL) return; const mp = g.mp; if(!mp.id || !mp.tok) return;
  const S = K.state(p), t = Date.now(); if(!force && ((S.rev === R.net.rev && t - R.net.at < 600000) || t - R.net.at < 60000)) return; R.net.at = t; R.net.rev = S.rev;
  const rep = R.dmgRep, mins = Math.max(1 / 60, (now() - (rep.t0 || now())) / 60); const dr = { mh: Math.round(rep.max), ph: Math.round(rep.ph), hpm: Math.round(rep.n / mins), lv: num(p.level, 1) };
  R.dmgRep = { max: 0, n: 0, t0: now(), ph: 0, sum: 0 };
  try { const res = await fetch(c.MP_URL + "/mp/pt", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: mp.id, tok: mp.tok, v: D.SAVE_V, s: K.summary(p), dr }) });
    const j = await res.json().catch(() => ({})); if(j && j.ok === false){ R.net.flag = 1; K.sync(p); } } catch (e) {}
}

/* ================================================================== keys, touch, HUD */
let BOUND = { ...D.KEYS };
export const KEYS = () => { const p = profile(); const k = p && p.pt && p.pt.keys || {}; return { ...BOUND, ...k }; };
export function keyLabel(code){ if(!code) return "-"; return String(code).replace(/^Shift\+/, "⇧").replace(/Key/, "").replace("BracketLeft", "[").replace("BracketRight", "]").replace("Comma", ",").replace("Period", "."); }
function gameKeys(){ try { const k = SLg().settings && SLg().settings.keys; return k && typeof k === "object" ? Object.values(k) : []; } catch (e) { return []; } }
function wmKeys(){ try { return Object.values(WM().KEYS()); } catch (e) { return []; } }
export function resolveKeys(){ const taken = new Set([...gameKeys(), ...wmKeys()]), out = {}, mine = (profile() && profile().pt && profile().pt.keys) || {};
  for(const [a, def] of Object.entries(D.KEYS)){ if(mine[a]){ out[a] = mine[a]; taken.add(mine[a]); continue; } let k = def; if(taken.has(k)) k = D.KEY_FALLBACK.find(x => !taken.has(x) && !Object.values(out).includes(x)) || def; out[a] = k; taken.add(k); }
  BOUND = out; return out; }
export function rebind(action, code){ const p = profile(); if(!p || !D.KEYS[action] || !code) return "bad"; if(gameKeys().includes(code) || wmKeys().includes(code)) return "taken";
  for(const [a, c] of Object.entries(KEYS())) if(a !== action && c === code) return "mine"; K.state(p).keys[action] = code; resolveKeys(); return "ok"; }
export function cycleCommand(){ const p = profile(); if(!p) return; const S = K.state(p), i = D.COMMANDS.indexOf(S.cmd); S.cmd = D.COMMANDS[(i + 1) % D.COMMANDS.length]; S.rev++; toast("🜲 Partner: " + D.COMMAND_NAME[S.cmd], "info", true); R.nextDecide = 0; return S.cmd; }
const ACTIONS = { summon: () => toggleSummon(), transform: () => transform(), duo1: () => castDuoSlot(0), duo2: () => castDuoSlot(1), command: () => cycleCommand(), open: () => toggleUi() };
const UIopen = () => !!(W.__slPtUi && W.__slPtUi.isOpen && W.__slPtUi.isOpen());
function codeOf(ev){ const c = ev.code || ""; if(/^Shift/.test(c) || /^(Alt|Control|Meta)/.test(c)) return ""; return (ev.shiftKey ? "Shift+" : "") + c; }
export function onKey(ev){
  if(ev.type !== "keydown" || ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const t = ev.target; if(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
  const S = SLg(); if(!S || !S.playing) return; try { if(S.input && S.input.capture) return; } catch (e) {}
  const code = codeOf(ev); if(!code) return;
  for(const [a, c] of Object.entries(KEYS())) if(c === code && ACTIONS[a]){
    if(a !== "open" && (S.menuOpen || UIopen())) return;
    ev.preventDefault && ev.preventDefault(); ev.stopImmediatePropagation && ev.stopImmediatePropagation();
    try { ACTIONS[a](); } catch (er) { err(er); } return;
  }
}
let HUD = null, TOUCH = null; const NUL = { style: {}, classList: { toggle(){}, add(){}, remove(){} }, textContent: "", set innerHTML(v){} };
const Q = (root, sel) => (root && root.querySelector && root.querySelector(sel)) || NUL;
function buildHud(){ const d = W.document; if(!d || HUD) return; HUD = d.createElement("div"); HUD.id = "ptHud";
  HUD.innerHTML = `<div class="ptHp"><b class="ptHn"></b><i class="ptHf"></i></div><div class="ptHbar"><s></s></div><div class="ptHduo"><span data-i="0"><em></em><u></u></span><span data-i="1"><em></em><u></u></span><span class="ptHt"><em>⇄</em><u></u></span></div>`;
  d.body.append(HUD); }
function buildTouch(){ const S = SLg(), d = W.document; if(!S || !S.isTouch || !d || TOUCH) return; TOUCH = d.createElement("div"); TOUCH.id = "ptTouch";
  for(const [k, label] of [["summon", "🜲"], ["transform", "⇄"], ["duo1", "Ⅰ"], ["duo2", "Ⅱ"]]){ const b = d.createElement("button"); b.className = "ptTb ptTb_" + k; b.dataset.a = k; b.textContent = label;
    b.addEventListener("pointerdown", ev => { ev.preventDefault && ev.preventDefault(); ev.stopPropagation && ev.stopPropagation(); try { ACTIONS[k](); } catch (er) { err(er); } }); TOUCH.append(b); }
  d.body.append(TOUCH); }
let hudKey = "";
function stepHud(){
  buildHud(); buildTouch(); const p = profile(), e = R.ent, S = SLg(); if(!HUD) return;
  const show = !!e && !S.menuOpen; HUD.style.display = show ? "" : "none"; if(TOUCH) TOUCH.style.display = S.isTouch && K.active(p) && !S.menuOpen ? "" : "none";
  if(!show) return; const P = e.P, t = now();
  const key = e.pid + R.form; if(key !== hudKey){ hudKey = key; Q(HUD, ".ptHn").textContent = P.name.split(" ")[0]; HUD.style.setProperty && HUD.style.setProperty("--pc", P.col); }
  Q(HUD, ".ptHf").textContent = R.form === "w" ? "Weapon" : R.winded ? "Winded" : D.COMMAND_NAME[K.state(p).cmd];
  Q(HUD, ".ptHbar s").style.width = Math.round(R.composure) + "%";
  const sl = duoSlots(); for(let i = 0; i < 2; i++){ const I = duoInfo(sl[i]), el = HUD.querySelector ? HUD.querySelector(`[data-i="${i}"]`) : null; if(!el || !I) continue;
    el.querySelector("em").textContent = I.d.name.split(" ").map(w => w[0]).join(""); el.querySelector("u").textContent = I.cdLeft > 0 ? Math.ceil(I.cdLeft) : keyLabel(KEYS()["duo" + (i + 1)]);
    el.classList.toggle("off", !!I.why); el.classList.toggle("cd", I.cdLeft > 0); el.title = I.d.name + (I.why ? " (" + I.why + ")" : ""); }
  const tl = Math.max(0, R.tCd - t); Q(HUD, ".ptHt u").textContent = tl > 0 ? Math.ceil(tl) : keyLabel(KEYS().transform);
}

/* ================================================================== frame */
let lastT = 0, autoAt = 0, hooked = 0;
function ensureHooks(){
  const w = WM(); if(!w) return false;
  if(!(w.hit && w.hit.__up105)) w.hit = hitWrap(w.hit);
  if(!(w.sync && w.sync.__up105)){ const s0 = w.sync; const s = function(p){ const r = s0.apply(this, arguments); try { K.sync(p); } catch (e) { err(e); } return r; }; s.__up105 = 1; s.__inner = s0; w.sync = s; }
  if(!hooked){ hooked = 1; for(const P of D.PARTNERS) try { w.register(P.weapon.id, { cat: P.cat, name: P.weapon.name }); } catch (e) {}
    w.addTile && w.addTile(mk => mk("🜲", "Partners", () => open()));
    W.__slWmOverride = p => { const e = R.ent; return e && R.form === "w" && !R.trans ? { id: e.P.weapon.id, cat: e.P.cat, name: e.P.weapon.name, pt: e.pid } : null; };
    const c = ctx(); if(c && c.bus && c.bus.on){ c.bus.on("bossDefeated", onBoss); c.bus.on("mission", onMissionEv); }
    resolveKeys(); }
  if(!MISSIONS_IN) installMissions();
  skillHooks();
  return true;
}
/* up103 Skill Tree (m120+): while you wield a bladed partner, its Kenjutsu nodes apply (a staff partner counts as unarmed,
   as in up103). skilltree.js reads the class from profile.equipment.weapon, so for the length of one synchronous
   SLSkills.stat / SLSkills.hit call we show it a sword id, then put the real weapon back. Nothing is saved in between,
   skilltree.js itself is untouched, and nothing changes when up103 isn't there. */
const PT_SWORD = "sw_partner";
function bladeOn(){ const e = R.ent; return !!(e && R.form === "w" && !R.trans && e.P.cat !== "staff"); }
function asBlade(p, fn){
  if(!p || typeof p !== "object" || !bladeOn()) return fn();
  const had = Object.prototype.hasOwnProperty.call(p, "equipment"), orig = p.equipment, eq = orig && typeof orig === "object" ? orig : null;
  const tmp = eq || {}, hadW = Object.prototype.hasOwnProperty.call(tmp, "weapon"), w0 = tmp.weapon;
  if(!eq) p.equipment = tmp; tmp.weapon = PT_SWORD; stats.bladeCalls++;
  try { return fn(); }
  finally { if(eq){ if(hadW) eq.weapon = w0; else delete eq.weapon; } else if(had) p.equipment = orig; else delete p.equipment; }
}
function skillHooks(){
  const SK = W.SLSkills; if(!SK || typeof SK !== "object") return;
  if(typeof SK.stat === "function" && !SK.stat.__up105){ const f = SK.stat, g = function(r, p){ return asBlade(p, () => f.apply(this, arguments)); }; g.__up105 = 1; g.__inner = f; SK.stat = g; }
  if(typeof SK.hit === "function" && !SK.hit.__up105){ const f = SK.hit, g = function(gm){ const p = gm && gm.player && gm.player.profile; return asBlade(p, () => f.apply(this, arguments)); }; g.__up105 = 1; g.__inner = f; SK.hit = g; }
}
function onBoss(){ const p = profile(); if(!p) return; const e = R.ent;
  if(rnd() < D.ACQ.fragDrop){ const made = K.addFrag(p); toast(made ? "🜲 Pact Seal Fragments joined into a Pact Seal!" : "🜲 A Pact Seal Fragment (" + K.state(p).frags + "/" + D.ACQ.fragPerSeal + ")", "good"); }
  if(!e) return; addPXp(e.pid, D.XP.boss); K.addBond(p, e.pid, "boss"); bumpSt("bosses"); progress("boss", e.pid, 1); say("victory", 1); }
function onMissionEv(ev){ try { if(!ev || ev.type !== "complete" || !ev.mission || ev.mission.type === "partner") return; const e = R.ent, p = profile(); if(!e || !p) return; K.addBond(p, e.pid, "mission"); addPXp(e.pid, D.XP.mission); } catch (er) { err(er); } }
export function frame(){
  try {
    const t = now(), dt = Math.min(.1, lastT ? t - lastT : .016); lastT = t; stats.ticks++;
    const S = SLg(), p = profile(), g = game(), pl = player();
    if(S && p && g && pl && ensureHooks()){
      if(!p.pt) K.sync(p);
      const PS = K.state(p), pid = K.active(p), block = blockReason();
      if(t - R.missionsAt > 2){ R.missionsAt = t; refreshMissions(); }
      if(!paused()){
        // presence: out when you want it out and the place allows it
        if(R.ent && (block || !PS.out || R.ent.pid !== pid) && !R.dismiss){ R.susp = block; despawn(block ? "silent" : "dismiss"); }
        if(!R.ent && PS.out && pid && !block && t - R.lastDespawn > 1.2){ spawn(pid, R.susp ? "return" : "summon"); R.susp = ""; }
        const e = R.ent;
        if(e){
          for(let i = R.q.length - 1; i >= 0; i--) if(R.q[i].at <= t){ const q = R.q.splice(i, 1)[0]; try { q.fn(); } catch (er) { err(er); } }
          if(R.summon){ R.summon.t += dt; const u = Math.min(1, R.summon.t / R.summon.dur); e.model.root.scale.setScalar(Math.max(.01, u)); e.f.setState("cast"); try { e.f.physics(dt, 0, 0); } catch (er) {} e.f.syncModel(dt); e.model.root.position.y = e.f.pos.y + (1 - u) * .5; if(u >= 1){ R.summon = null; e.f.setState("idle"); } }
          else if(R.dismiss){ R.dismiss.t += dt; const u = Math.min(1, R.dismiss.t / R.dismiss.dur); e.model.root.scale.setScalar(Math.max(.01, 1 - u)); e.f.setState("cast"); e.f.syncModel(dt); if(u >= 1){ R.dismiss = null; despawn("dismiss"); } }
          else if(R.trans) stepTrans(dt);
          else if(R.form === "w"){ e.f.pos.set(pl.pos.x, pl.pos.y, pl.pos.z); if(t >= R.nextDecide){ R.nextDecide = t + .5; } }
          else { stepAI(dt); e.f.syncModel(dt); stepPoses(dt);
            // never stand between the camera and the player: fade out while it would
            e.model.root.visible = !blocksCamera(); }
          if(R.ent){ tickDots(dt); stepResonance(dt); }
        }
        stepBubble(); stepRemotes(dt);
      }
      if(stats.ticks % 6 === 0) stepHud();
      if(stats.ticks % 900 === 0) netCheck();
    }
  } catch (e) { err(e); }
  if(W.requestAnimationFrame) W.requestAnimationFrame(frame);
}

/* ================================================================== UI hand-off + API */
let UIM = null;
async function ui(){ if(UIM) return UIM; UIM = await import("./pt_ui.js?v=up105"); UIM.install(API); return UIM; }
export async function open(tab){ const S = SLg(); if(!S || !profile()) return false; const U = await ui(); return U.open(tab); }
export async function close(){ const U = await ui(); return U.close(); }
export function toggleUi(){ if(UIopen()) close(); else open(); }
export function pact(pid){ const p = profile(), r = K.pact(p, pid, num(p && p.level, 1)); if(r === "ok"){ toast("🜲 Pact sealed: " + PT[pid].name + ", " + PT[pid].title, "good"); sfx("power"); } return r; }
export function setActive(pid){ const p = profile(), r = K.setActive(p, pid); if(r === "ok" && R.ent && R.ent.pid !== pid) despawn("silent"); return r; }
export function talk(){ // a special interaction: once a day per partner, a few bond points and a line
  const p = profile(), e = R.ent; if(!p || !e) return "none"; const O = O_(), day = K.dayKey(); if(O.talk === day) return "done"; O.talk = day; K.addBond(p, e.pid, "talk"); say(K.bondRank(O) >= 4 ? "bond" : "idle", 1); return "ok"; }
export function setVoice(on){ const S = K.state(profile()); S.voice = on ? 1 : 0; S.rev++; return S.voice; }
export function setBubbles(on){ const S = K.state(profile()); S.bubbles = on ? 1 : 0; S.rev++; return S.bubbles; }
export const API = { VERSION, DATA: D, CORE: K, MODEL: MD, stats, runtime: R, frame, onKey, blockReason, summon, dismiss, toggleSummon, transform, canTransform, form, castDuo, castDuoSlot, duoInfo, duoSlots,
  castAbility, abilities, pStrike, partnerDamage, baseHit, foes, isFriend, say, progress, MISSIONS, installMissions, refreshMissions, parseVx, vxOut, remoteEv, remotes, netCheck, KEYS, keyLabel, resolveKeys, rebind,
  cycleCommand, open, close, toggleUi, pact, setActive, talk, setVoice, setBubbles, buildHuman, blocksCamera, VFX, despawn, profile, toast, ensureHooks };
const W_INPUT = ["keydown"];
export function boot(){
  if(W.SLPT && W.SLPT.VERSION === VERSION) return W.SLPT;
  W.SLPT = API;
  try { const prev = W.__slInjVx; if(!(prev && prev.__up105)){ const f = function(s){ try { prev && prev(s); } catch (e) {} if(s) vxOut(s); }; if(prev) for(const k of Object.keys(prev)) if(k.startsWith("__")) f[k] = prev[k]; f.__up105 = 1; W.__slInjVx = f; } } catch (e) {}
  if(W.__slPtNoBoot) return API;
  try { const d = W.document; if(d && !d.getElementById("ptCss")){ const l = d.createElement("link"); l.id = "ptCss"; l.rel = "stylesheet"; l.href = "pt.css?v=up105"; d.head.append(l); } } catch (e) {}
  for(const t of W_INPUT) try { W.addEventListener(t, onKey, true); } catch (e) {}
  if(W.requestAnimationFrame) W.requestAnimationFrame(frame);
  return API;
}
boot();
