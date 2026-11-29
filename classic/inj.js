// Shinobi Legacy: Remastered — temporary injuries (Phase 2, up32)
// Arm and leg injuries for the LOCAL player, from heavy hits, big falls and guard breaks. They heal on their own.
// Kept in memory only: nothing is saved, nothing is sent except the small optional vx.inj field, and damage,
// hit timing and balance are untouched. The one gameplay effect is the owner-requested leg limit on run speed
// and jump height, behind window.__slInjMove (default on).
//
// Hooks (game.js / mpx.js, see edits_*.json), every one wrapped so it can never throw into the game:
//   globalThis.__slInjMv(player, kind, dt) -> multiplier   kind 0 = move speed (called every frame: also the tick),
//                                                            kind 1 = jump velocity
//   globalThis.__slInjVx(s)                                  adds s.inj = [armL, armR, legL, legR, lost] (0..9) to the
//                                                            peer state when anything is injured
// API: globalThis.__slInj = { get, mv, add, heal, clear, levelOf, NUM, stats }
// Flags: window.__slInj = false  -> no new injuries, current ones cleared, multipliers 1
//        window.__slInjMove = false -> injuries still show, movement multipliers 1
export const VERSION = "i1.0";

// every number the owner may want to tune, in one place
export const NUM = {
  // a level is a time left on the clock; the injury steps down a level as it heals
  time: { light: 20, moderate: 45, severe: 90 },                       // seconds to heal fully from each level
  sev: { light: .35, moderate: .65, severe: 1 },                       // visual severity at the top of each level
  hit: { light: 14, moderate: 20, severe: 26 },                        // knockback impulse of one hit -> leg injury
  fall: { light: 8, moderate: 12, severe: 18 },                        // drop height in metres (x jumpMul^2) -> leg injury
  hitCooldown: 4,                                                      // seconds between new injuries from hits
  guardBreak: "moderate",                                              // a guard break hurts the guard arm; again while hurt -> one level up
  rest: { mul: 2.5, after: 4, speed: .3 },                             // standing still, out of combat for 4 s: heals 2.5x
  treat: { hpFrac: .08, seconds: 25 },                                 // a heal of 8%+ max HP at once (pill, medical ninjutsu): -25 s on every injury
  move: { speed: .25, jump: .3 },                                      // at leg severity 1: run speed -25%, jump velocity -30% (height -51%)
};
const LV = ["light", "moderate", "severe"];
const LIMBS = ["armL", "armR", "legL", "legR"];
const now = () => (globalThis.performance && performance.now ? performance.now() : Date.now());
const cl = (x, a, b) => x < a ? a : x > b ? b : x;

const I = { p: null, tl: { armL: 0, armR: 0, legL: 0, legR: 0 }, hpP: -1, kx: 0, kz: 0, air: false, peak: 0, y: 0, x: 0, z: 0,
  hitCd: 0, sinceHurt: 99, prevState: "idle", fallSide: 0, last: 0, frame: 0 };
export const stats = { ticks: 0, errors: 0, lastErr: "", added: 0, events: [] };
const on = () => globalThis.__slInj !== false;
const moveOn = () => globalThis.__slInjMove !== false;

// severity 0..1 from the time left: severe 90..45 s, moderate 45..20 s, light 20..0 s
export function sevOf(tl){
  const T = NUM.time, V = NUM.sev;
  if(tl <= 0) return 0;
  if(tl <= T.light) return V.light * tl / T.light;
  if(tl <= T.moderate) return V.light + (V.moderate - V.light) * (tl - T.light) / (T.moderate - T.light);
  return Math.min(V.severe, V.moderate + (V.severe - V.moderate) * (tl - T.moderate) / (T.severe - T.moderate));
}
export function levelOf(tl){ return tl <= 0 ? null : tl <= NUM.time.light ? "light" : tl <= NUM.time.moderate ? "moderate" : "severe"; }

function log(e){ stats.events.push(e); if(stats.events.length > 30) stats.events.shift(); }
export function add(limb, level, why){
  if(!on() || !LIMBS.includes(limb)) return false;
  let li = LV.indexOf(level); if(li < 0) return false;
  const cur = I.tl[limb], curL = LV.indexOf(levelOf(cur));
  if(curL >= 0 && li <= curL) li = Math.min(2, curL + 1);              // hurt again where it already hurts: one level worse
  I.tl[limb] = Math.max(cur, NUM.time[LV[li]]);
  stats.added++; log({ limb, level: LV[li], why: why || "api" });
  return LV[li];
}
export function heal(sec){ for(const k of LIMBS) I.tl[k] = Math.max(0, I.tl[k] - (sec > 0 ? sec : 0)); }
export function clear(){ for(const k of LIMBS) I.tl[k] = 0; }
export function get(){
  const o = { armL: sevOf(I.tl.armL), armR: sevOf(I.tl.armR), legL: sevOf(I.tl.legL), legR: sevOf(I.tl.legR) };
  o.levels = { armL: levelOf(I.tl.armL), armR: levelOf(I.tl.armR), legL: levelOf(I.tl.legL), legR: levelOf(I.tl.legR) };
  o.time = Object.assign({}, I.tl);
  return o;
}
export function legSev(){ const a = sevOf(I.tl.legL), b = sevOf(I.tl.legR); return Math.min(1, Math.max(a, b) + .5 * Math.min(a, b)); }
// movement multipliers (the only gameplay effect)
export function mult(kind){
  if(!on() || !moveOn()) return 1;
  const s = legSev(); if(s <= 0) return 1;
  return kind === 1 ? 1 - NUM.move.jump * s : 1 - NUM.move.speed * s;
}

function lostArm(){ try { const st = globalThis.__SL2injState && globalThis.__SL2injState(); return st && st.arm ? st.arm : null; } catch (e) { return null; } }
function legRSign(p){ // which local x the right leg sits at (rig built in code; +x or -x), default +
  try { const x = p.model.parts.legR.hp.position.x; return x < 0 ? -1 : 1; } catch (e) { return 1; } }

function tick(p, dt){
  stats.ticks++;
  if(p !== I.p){ I.p = p; clear(); I.hitCd = 0; I.sinceHurt = 99; I.fallSide = 0; I.hpP = p.hp; I.kx = p.knock ? p.knock.x : 0; I.kz = p.knock ? p.knock.z : 0; I.air = !p.grounded; I.peak = p.pos ? p.pos.y : 0;
    if(p.pos){ I.x = p.pos.x; I.y = p.pos.y; I.z = p.pos.z; } I.prevState = p.state; return; }
  if(!on()){ clear(); return; }
  if(p.dead || p.state === "dead"){ clear(); I.hpP = p.hp; I.prevState = "dead"; return; }
  dt = cl(+dt || 0, 0, .25);
  const pos = p.pos || { x: 0, y: 0, z: 0 };
  // teleport / respawn / world switch: start over without injuring
  const tp = Math.hypot(pos.x - I.x, pos.z - I.z) > 8 || Math.abs(pos.y - I.y) > 6;
  if(tp){ I.peak = pos.y; }
  // ---- hits: the knock vector the game added since last frame (it decays by 6/s in physics)
  const kx = p.knock ? p.knock.x : 0, kz = p.knock ? p.knock.z : 0, dec = Math.max(0, 1 - dt * 6);
  const ix = kx - I.kx * dec, iz = kz - I.kz * dec, imp = Math.hypot(ix, iz);
  const hpDrop = I.hpP >= 0 ? I.hpP - p.hp : 0;
  I.hitCd = Math.max(0, I.hitCd - dt); I.sinceHurt += dt;
  if(hpDrop > .01) I.sinceHurt = 0;
  if(hpDrop > .01 && imp >= NUM.hit.light && !p.blocking && I.hitCd <= 0){
    const H = NUM.hit, lvl = imp >= H.severe ? "severe" : imp >= H.moderate ? "moderate" : "light";
    // the leg on the side the blow came from (the push points away from the attacker)
    const yaw = p.yaw || 0, s = legRSign(p), rx = s * Math.cos(yaw), rz = -s * Math.sin(yaw);
    const limb = (-ix * rx - iz * rz) >= 0 ? "legR" : "legL";
    add(limb, lvl, "hit " + imp.toFixed(1)); I.hitCd = NUM.hitCooldown;
  }
  // ---- guard break: block -> stunned
  if(p.state === "stunned" && I.prevState === "block"){
    const lost = lostArm(), arm = lost === "left" ? "armR" : "armL";
    add(arm, NUM.guardBreak, "guard break");
  }
  // ---- falls: drop from the highest point of the air time
  const g = !!p.grounded;
  if(!g){ if(!I.air){ I.air = true; I.peak = pos.y; } else I.peak = Math.max(I.peak, pos.y); }
  else if(I.air){
    I.air = false;
    const drop = I.peak - pos.y, jm = Math.max(1, (p.d && p.d.jumpMul) || 1), k = jm * jm, F = NUM.fall;
    if(!tp && !p.inWater && drop >= F.light * k){
      const lvl = drop >= F.severe * k ? "severe" : drop >= F.moderate * k ? "moderate" : "light";
      const first = I.fallSide++ % 2 ? "legL" : "legR";
      add(first, lvl, "fall " + drop.toFixed(1) + " m");
      if(lvl === "severe") add(first === "legR" ? "legL" : "legR", "light", "fall");
    }
  }
  // ---- healing: always, faster at rest, a big heal treats the wounds
  if(I.hpP >= 0 && p.maxHp > 0 && p.hp - I.hpP >= NUM.treat.hpFrac * p.maxHp) heal(NUM.treat.seconds);
  const rest = g && (p.speedNow || 0) < NUM.rest.speed && (p.state === "idle" || !p.state) && I.sinceHurt > NUM.rest.after;
  heal(dt * (rest ? NUM.rest.mul : 1));
  I.hpP = p.hp; I.kx = kx; I.kz = kz; I.x = pos.x; I.y = pos.y; I.z = pos.z; I.prevState = p.state;
}

// game.js hook: called from the player's update (kind 0 every frame, kind 1 on a jump)
export function mv(p, kind, dt){
  try {
    if(!p || typeof p !== "object") return 1;
    if(kind === 0 || kind === undefined){ const t = now(); if(dt === undefined) dt = I.last ? (t - I.last) / 1000 : 0; I.last = t; tick(p, dt); }
    const r = mult(kind === 1 ? 1 : 0);
    return Number.isFinite(r) && r > 0 && r <= 1 ? r : 1;
  } catch (e) { stats.errors++; stats.lastErr = String(e && e.message || e); return 1; }
}
// mpx.js hook: optional peer field, only when something is injured
export function vx(s){
  try {
    if(!s || typeof s !== "object") return;
    const q = k => Math.round(sevOf(I.tl[k]) * 9), a = [q("armL"), q("armR"), q("legL"), q("legR")];
    const lost = lostArm(), l = lost === "left" ? 1 : lost === "right" ? 2 : 0;
    if(a.some(x => x > 0) || l){ if(l) a.push(l); s.inj = a; }
  } catch (e) { stats.errors++; }
}

export const API = { version: VERSION, get, mv, add, heal, clear, levelOf, sevOf, legSev, mult, vx, NUM, stats, _state: I };
export function boot(){
  try { globalThis.__slInjApi = API; if(globalThis.__slInj !== false) globalThis.__slInj = API;
    globalThis.__slInjMv = mv; globalThis.__slInjVx = vx; } catch (e) {}
  return API;
}
boot();
