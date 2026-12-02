// combat136.js - Shinobi Legacy: Remastered, up136 "Combat System Overhaul: weighted anime melee & weapon clashes".
// Standalone module (index.html loads it as <script type="module" src="combat136.js?v=up136"> right after safe124.js).
// It installs globalThis.__slC136 and UPGRADES the existing combat systems in place, through their public seams; it
// never duplicates them and needs no game.js edit:
//   - the player's melee (game.js player class meleeHit / update, reached through game.player's prototype):
//     per-weapon speed / reach / damage identity, weapon-vs-weapon clashes resolved inside the real attack windows,
//     the directional hit layer (sparks at the contact point, flash, ground marks, light smoke on heavy hits, armour
//     variant, varied procedural sounds, finisher hit-stop); damage still lands only through game.js meleeHit -> ot(),
//     once per state (game.js hitDone), plus our own per-swing ledger so a clash can never also deal damage.
//   - the enemy class (Enemy = bn from __SL2cctx(), already patched by safe124.js for village safety; we wrap whatever
//     update() is installed and call it): clash detection from the enemy side, heavy-vs-light damage reduction,
//     varied attack timing, spacing and repositioning by temperament, difficulty scaling by level (low levels telegraph
//     longer: fair), recovery windows kept.
//   - block.js (__slBlk.hit): its guard meter / stamina guard / parry / guard break stay authoritative; we add heavy-hit
//     guard pressure (x1.5 cost), smaller guard sparks, a "special vs block" deflect, and guard-break feedback.
//   - camera: only game.shake() (which already applies settings.camShake); shake only on clash, finisher and guard
//     break (jx.js already shakes on normal hits), halved with reduced motion and scaled by Combat Effects.
//   - settings: two small rows in the existing Combat page (Combat effects Full/Reduced/Minimal, Clash hit-stop).
// Off switches: window.__slCombat136 = false before load, localStorage slCombat136 = "0", or __slC136.off() live.
// Pure logic (combo FSM, clash matrix, blade closest points, guard model, dodge curve, particle pool, AI picker,
// weapon table, camera-shake scaler) is exported for node tests; nothing touches the DOM or starts a timer in node.
// Never reads or writes saves, never changes the epoch, the network format or the server.
export const VERSION = "c136.1";

/* ================================================================ config */
export const CFG = {
  clashDist: .55,       // m: blade segments closer than this inside both attack windows -> clash
  clashFace: .25,       // both fighters must face each other at least this much (dot)
  clashPairCD: .35,     // s: a pair cannot clash twice inside this
  clashMaxRange: 3.6,   // m between bodies
  playerHitT: { light: .1, heavy: .32 },   // game.js light / heavy contact times (s into the state)
  enemyHitT: .08,       // game.js enemy attack contact time
  heavyGuardCost: 1.5,  // a heavy hit drains the guard this much harder than its damage alone
  recoilK: 7,           // 1/s: recoil momentum decay
  maxRecoils: 16,
  sparkCap: { high: 140, medium: 90, low: 44 },
  dustCap: { high: 28, medium: 20, low: 10 },
  markCap: { high: 12, medium: 8, low: 4 },
  flashCap: 6,
  sfxGap: .035,         // s between two sounds of the same kind
  sfxBurst: 7,          // at most this many combat sounds per 0.25 s
};

/* ================================================================ small math */
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
const V3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
const add = (a, b) => V3(a.x + b.x, a.y + b.y, a.z + b.z);
const sub = (a, b) => V3(a.x - b.x, a.y - b.y, a.z - b.z);
const mul = (a, s) => V3(a.x * s, a.y * s, a.z * s);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const len = a => Math.hypot(a.x, a.y, a.z);
const norm = a => { const l = len(a) || 1; return V3(a.x / l, a.y / l, a.z / l); };
// exponential decay that is identical at any frame rate: v(t) = v0 * exp(-k t)
export function decay(v, k, dt){ return v * Math.exp(-k * dt); }
// seeded rng (mulberry32) so tests and per-enemy temperaments are reproducible
export function rng(seed){ let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ================================================================ weapons */
// speed scales the attack state's clock (wind-up, swing, contact and recovery all together), reach scales the
// melee reach, dmg the per-hit damage, weight the recoil / knock / guard pressure; clash = metallic voice.
// Balanced so no class dominates: score = dmg * speed * (1 + .35 * (reach - 1)) stays within a few percent of 1.
export const WEAPONS = {
  sword:   { name: "Katana",       speed: 1.00, reach: 1.00, dmg: 1.00, recovery: 1.00, weight: 1.00, knock: 1.00, clash: { f: 2600, ring: .22, body: 900 },  spark: [0xfff1c4, 0xffa640], trail: 0xdfeaff, combo: ["horizontal", "diagonal", "vertical"], heavy: "vertical", run: "thrust", air: "diagonal" },
  zan:     { name: "Great blade",  speed: .88,  reach: 1.12, dmg: 1.10, recovery: 1.15, weight: 1.45, knock: 1.25, clash: { f: 1500, ring: .30, body: 520 },  spark: [0xffe0a0, 0xff7a20], trail: 0xffd7a0, combo: ["diagonal", "horizontal", "vertical"], heavy: "vertical", run: "horizontal", air: "vertical" },
  staff:   { name: "Staff / spear",speed: .95,  reach: 1.20, dmg: .98,  recovery: 1.05, weight: 1.15, knock: 1.10, clash: { f: 1150, ring: .12, body: 380 },  spark: [0xfff6d8, 0xffc070], trail: 0xc8f0ff, combo: ["thrust", "horizontal", "vertical"], heavy: "horizontal", run: "thrust", air: "vertical" },
  kunai:   { name: "Kunai",        speed: 1.18, reach: .85,  dmg: .90,  recovery: .85,  weight: .70, knock: .80,  clash: { f: 3900, ring: .12, body: 1400 }, spark: [0xffffff, 0x9fd8ff], trail: 0xbfe6ff, combo: ["thrust", "diagonal", "horizontal"], heavy: "thrust", run: "thrust", air: "diagonal" },
  default: { name: "Unarmed",      speed: 1.10, reach: .90,  dmg: .94,  recovery: .95,  weight: .85, knock: 1.00, clash: { f: 700,  ring: .06, body: 220 },  spark: [0xfff0d0, 0xffb060], trail: 0xffffff, combo: ["horizontal", "horizontal", "vertical"], heavy: "vertical", run: "thrust", air: "vertical" },
};
export function weaponClass(w){
  const s = String(w == null ? "" : (typeof w === "object" ? (w.c || w.cls || w.class || w.id || w.name || "") : w)).toLowerCase();
  if(!s || s === "none" || s === "unarmed" || s === "fist") return "default";
  if(/zan|great|cleaver|executioner|broad/.test(s)) return "zan";
  if(/staff|spear|bo\b|pole|naginata/.test(s)) return "staff";
  if(/kunai|knife|dagger|tanto/.test(s)) return "kunai";
  if(/sword|katana|blade|short|wakizashi/.test(s)) return "sword";
  return WEAPONS[s] ? s : "default";
}
export const weaponStats = c => WEAPONS[weaponClass(c)] || WEAPONS.default;
export function balanceScore(w){ return w.dmg * w.speed * (1 + .35 * (w.reach - 1)); }

/* ================================================================ swing directions */
export const DIRS = ["horizontal", "vertical", "diagonal", "thrust"];
// which swing a state is: combo stage 1..3 follow the weapon's combo order (each stage a different direction),
// heavy / running / aerial take the weapon's own swing.
export function swingOf(state, w, opt = {}){
  w = w || WEAPONS.default; const st = String(state || "");
  if(opt.airborne) return w.air; if(st === "heavy") return w.heavy;
  const m = /^light(\d)$/.exec(st); if(m){ if(opt.running && m[1] === "1") return w.run; return w.combo[(+m[1] - 1) % w.combo.length]; }
  return w.combo[0];
}

/* ================================================================ combo FSM */
// A pure model of the combo the game runs (game.js light1 -> light2 -> light3, heavy, 0.35 s chain window):
// phases windup -> swing -> contact -> recovery; inputs are buffered only inside the late swing / recovery window;
// the finisher (stage 3) always ends in a full recovery (no infinite loops), heavy / clash / dodge / hurt interrupt
// and reset; damage is allowed exactly once per state (the "hitDone" rule) and never after an interrupt.
export const COMBO = {
  light: { windup: .04, swing: .06, contact: .1, total: .3 },
  heavy: { windup: .22, swing: .1, contact: .32, total: .6 },
  bufferFrom: .5,     // fraction of the state after which a press is buffered
  chain: .35,         // s after a light ends in which the next press continues the combo (game.js comboTimer)
  finisherRecover: .22, // extra lock after the finisher
};
export class ComboFSM {
  constructor(w){ this.w = w || WEAPONS.default; this.reset(); this.hits = 0; this.interrupts = 0; }
  reset(){ this.state = "idle"; this.stage = 0; this.t = 0; this.hitDone = false; this.queued = null; this.chainT = 0; this.lockT = 0; }
  spec(){ return this.state === "heavy" ? COMBO.heavy : COMBO.light; }
  dur(){ return this.spec().total / this.w.speed * (this.state === "heavy" || this.stage === 3 ? this.w.recovery : 1); }
  phase(){
    if(this.state === "idle" || this.state === "recover") return this.state;
    const s = this.spec(), u = this.t * this.w.speed;
    return u < s.windup ? "windup" : u < s.contact ? "swing" : u < s.contact + .05 ? "contact" : "recovery";
  }
  press(kind){ // kind "light" | "heavy"
    if(this.lockT > 0) return false;
    if(this.state === "idle" || this.state === "recover" && kind === "heavy"){
      if(kind === "heavy"){ this.enter("heavy"); return true; }
      const next = this.chainT > 0 && this.stage > 0 && this.stage < 3 ? this.stage + 1 : 1;
      this.enter("light" + next); return true;
    }
    if(this.state.startsWith("light") && kind === "heavy" && this.phase() === "recovery"){ this.interrupt("heavy"); this.enter("heavy"); return true; } // heavy cancels a light's recovery
    if(this.state.startsWith("light") && this.t >= this.dur() * COMBO.bufferFrom){ this.queued = kind; return true; }
    return false; // mashing early does nothing
  }
  enter(st){ this.state = st; this.t = 0; this.hitDone = false; this.queued = null; this.stage = st === "heavy" ? 0 : +st.slice(5); this.chainT = 0; }
  interrupt(why){ if(this.state === "idle") return false; this.interrupts++; this.reset(); this.lockT = why === "clash" ? .12 : 0; this.lastInterrupt = why; return true; }
  // returns true on the one frame damage may be applied
  tick(dt){
    let hit = false;
    if(this.lockT > 0) this.lockT = Math.max(0, this.lockT - dt);
    if(this.state === "idle" || this.state === "recover"){ if(this.chainT > 0){ this.chainT -= dt; if(this.chainT <= 0){ this.chainT = 0; this.stage = 0; } } return false; }
    this.t += dt;
    const ct = this.spec().contact / this.w.speed;
    if(!this.hitDone && this.t > ct){ this.hitDone = true; hit = true; this.hits++; }
    if(this.t > this.dur()){
      const fin = this.stage === 3, q = this.queued, wasStage = this.stage;
      this.state = "idle"; this.t = 0; this.queued = null;
      if(fin){ this.stage = 0; this.chainT = 0; this.lockT = COMBO.finisherRecover; }   // finisher: full recovery, no loop
      else if(wasStage === 0){ this.stage = 0; this.chainT = 0; }                         // heavy: combo over
      else { this.chainT = COMBO.chain; this.stage = wasStage; }                          // light: chain window opens
      if(q && !fin) this.press(q);
    }
    return hit;
  }
}

/* ================================================================ single damage ledger */
// one entry per swing; a target can be registered (damaged) once per swing, a clashed swing deals nothing.
export class HitLedger {
  constructor(cap = 64){ this.cap = cap; this.map = new Map(); }
  swing(id){ if(!this.map.has(id)){ this.map.set(id, { hit: new Set(), clashed: false }); if(this.map.size > this.cap) this.map.delete(this.map.keys().next().value); } return this.map.get(id); }
  clash(id){ this.swing(id).clashed = true; }
  register(id, target){ const s = this.swing(id); if(s.clashed || s.hit.has(target)) return false; s.hit.add(target); return true; }
  size(){ return this.map.size; }
}

/* ================================================================ clash matrix */
// a, b in light | heavy | special | block. Result is from a's side; cancelA/B = that attack deals no damage,
// mulA/B = damage multiplier if it continues, recoil = metres of recoil momentum, hitstop s, shake, sparks count.
export function clashType(a, b){
  const R = (type, o) => Object.assign({ type, cancelA: false, cancelB: false, mulA: 1, mulB: 1, recoilA: 0, recoilB: 0, hitstop: .05, shake: .1, sparks: 12, smoke: false }, o);
  if(a === "block" && b === "block") return R("none", { hitstop: 0, shake: 0, sparks: 0 });
  if(a === "block" || b === "block"){
    const flip = a === "block", atk = flip ? b : a;
    let r;
    if(atk === "special") r = R("deflect", { recoilB: .7, mulA: 1, hitstop: .06, shake: .12, sparks: 20 });
    else if(atk === "heavy") r = R("guardHeavy", { recoilB: .55, hitstop: .05, shake: .08, sparks: 14, smoke: true });
    else r = R("guard", { recoilB: .2, hitstop: .03, shake: 0, sparks: 7 });
    if(flip){ [r.cancelA, r.cancelB] = [r.cancelB, r.cancelA]; [r.mulA, r.mulB] = [r.mulB, r.mulA]; [r.recoilA, r.recoilB] = [r.recoilB, r.recoilA]; }
    return r;
  }
  const hA = a === "heavy" || a === "special", hB = b === "heavy" || b === "special";
  if(hA && hB) return R("crash", { cancelA: true, cancelB: true, recoilA: 1.1, recoilB: 1.1, hitstop: .11, shake: .2, sparks: 26, smoke: true });
  if(!hA && !hB) return R("parity", { cancelA: true, cancelB: true, recoilA: .55, recoilB: .55, hitstop: .07, shake: .1, sparks: 14 });
  if(hA) return R("overpower", { cancelB: true, mulA: .7, recoilA: .2, recoilB: .9, hitstop: .08, shake: .14, sparks: 18 });
  return R("overpowered", { cancelA: true, mulB: .7, recoilA: .9, recoilB: .2, hitstop: .08, shake: .14, sparks: 18 });
}

/* ================================================================ blade geometry */
// closest points between segments p1q1 and p2q2 (Ericson, Real-Time Collision Detection 5.1.9)
export function segSegClosest(p1, q1, p2, q2){
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s, t; const EPS = 1e-9;
  if(a <= EPS && e <= EPS){ s = t = 0; }
  else if(a <= EPS){ s = 0; t = clamp(f / e, 0, 1); }
  else { const c = dot(d1, r); if(e <= EPS){ t = 0; s = clamp(-c / a, 0, 1); } else { const b = dot(d1, d2), den = a * e - b * b; s = den !== 0 ? clamp((b * f - c * e) / den, 0, 1) : 0; t = (b * s + f) / e; if(t < 0){ t = 0; s = clamp(-c / a, 0, 1); } else if(t > 1){ t = 1; s = clamp((b - c) / a, 0, 1); } } }
  const A = add(p1, mul(d1, s)), B = add(p2, mul(d2, t));
  return { a: A, b: B, mid: mul(add(A, B), .5), dist: len(sub(A, B)), s, t };
}
export function fwdOf(e){
  try { if(e && typeof e.forward === "function"){ const f = e.forward(); if(f && isFinite(f.x)) { const l = Math.hypot(f.x, f.z) || 1; return V3(f.x / l, 0, f.z / l); } } } catch (x) {}
  const y = e && (e.yaw != null ? e.yaw : e.mesh && e.mesh.rotation ? e.mesh.rotation.y : 0) || 0; return V3(Math.sin(y), 0, Math.cos(y));
}
// the blade of a fighter at swing progress u (0 wind-up end .. 1 follow-through) for one swing direction
export function bladeSeg(pos, fwd, kind, u, length = 1){
  const right = V3(fwd.z, 0, -fwd.x), hand = add(add(V3(pos.x, (pos.y || 0) + 1.15, pos.z), mul(fwd, .35)), mul(right, .12));
  u = clamp(u, 0, 1); let dir, L = length;
  const D = Math.PI / 180;
  if(kind === "vertical"){ const p = lerp(80, -25, u) * D; dir = add(mul(fwd, Math.cos(p)), V3(0, Math.sin(p), 0)); }
  else if(kind === "diagonal"){ const a = lerp(60, -50, u) * D; dir = add(add(mul(fwd, Math.cos(a)), mul(right, Math.sin(a))), V3(0, lerp(.7, -.5, u), 0)); }
  else if(kind === "thrust"){ dir = fwd; L = length * (.45 + .55 * u); }
  else { const a = lerp(70, -70, u) * D; dir = add(mul(fwd, Math.cos(a)), mul(right, Math.sin(a))); }
  return { p: hand, q: add(hand, mul(norm(dir), L)) };
}
// a = { pos, fwd, kind, u, length, active }, b likewise -> null or { point, dist, normal, dir }
export function detectClash(a, b, maxDist = CFG.clashDist){
  if(!a || !b || !a.active || !b.active) return null;
  const ab = sub(b.pos, a.pos); ab.y = 0; const d = Math.hypot(ab.x, ab.z); if(d > CFG.clashMaxRange || d < 1e-4) return null;
  const n = V3(ab.x / d, 0, ab.z / d);
  if(dot(a.fwd, n) < CFG.clashFace || dot(b.fwd, mul(n, -1)) < CFG.clashFace) return null;
  const A = bladeSeg(a.pos, a.fwd, a.kind, a.u, a.length), B = bladeSeg(b.pos, b.fwd, b.kind, b.u, b.length);
  const c = segSegClosest(A.p, A.q, B.p, B.q); if(c.dist > maxDist) return null;
  // sparks fly perpendicular to both blades (where the edges meet), biased up and out of the pair's line
  const ta = norm(sub(A.q, A.p)), tb = norm(sub(B.q, B.p));
  let s = V3(ta.y * tb.z - ta.z * tb.y, ta.z * tb.x - ta.x * tb.z, ta.x * tb.y - ta.y * tb.x); if(len(s) < .1) s = V3(n.z, .6, -n.x);
  if(s.y < 0) s = mul(s, -1);
  return { point: c.mid, dist: c.dist, normal: n, dir: norm(add(norm(s), V3(0, .35, 0))), sa: c.s, sb: c.t };
}

/* ================================================================ guard model */
// mirrors block.js's NPC guard (npcGuard 100, cost base + dmg * mul, regen after a delay, break at 0) with up136's
// heavy pressure. The runtime keeps block.js as the authority and only raises the cost of heavy hits.
export class GuardMeter {
  constructor(o = {}){ this.max = o.max || 100; this.g = this.max; this.costBase = o.costBase ?? 10; this.costMul = o.costMul ?? .6; this.regen = o.regen ?? 30; this.delay = o.delay ?? .8; this.since = 99; this.broken = 0; this.breaks = 0; }
  cost(dmg, heavy){ return (this.costBase + dmg * this.costMul) * (heavy ? CFG.heavyGuardCost : 1); }
  hit(dmg, heavy){ if(this.broken > 0) return "open"; this.g -= this.cost(dmg, heavy); this.since = 0; if(this.g <= 0){ this.g = this.max * .5; this.broken = .8; this.breaks++; return "break"; } return "blocked"; }
  tick(dt){ if(this.broken > 0) this.broken = Math.max(0, this.broken - dt); this.since += dt; if(this.since > this.delay) this.g = Math.min(this.max, this.g + this.regen * dt); }
}

/* ================================================================ dodge / recoil curve */
// momentum curve: velocity v(u) = 3 (1-u)^2 (normalised), so distance F(u) = 1 - (1-u)^3: fast start, eased stop, no
// teleport. Sampled by integral differences, so the covered distance is exact at any frame rate.
export const dodgeF = u => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
export function dodgeStep(D, T, t0, t1){ return D * (dodgeF(t1 / T) - dodgeF(t0 / T)); }
export function simDodge(D, T, fps){ const dt = 1 / fps; let t = 0, x = 0, maxStep = 0; while(t < T){ const t1 = Math.min(T, t + dt), s = dodgeStep(D, T, t, t1); x += s; maxStep = Math.max(maxStep, s); t = t1; } return { x, maxStep }; }

/* ================================================================ particle pool */
// fixed-capacity pool: spawn() reuses a dead slot or, when full, recycles the oldest live one (never grows past cap)
export class ParticlePool {
  constructor(cap, make){ this.cap = Math.max(1, cap | 0); this.items = []; this.make = make || (() => ({})); this.created = 0; this.recycled = 0; this.seq = 0; }
  setCap(c){ c = Math.max(1, c | 0); if(c < this.cap){ for(let i = c; i < this.items.length; i++) this.items[i].alive = false; } this.cap = c; }
  spawn(init){
    let it = null; const n = Math.min(this.items.length, this.cap);
    for(let i = 0; i < n; i++) if(!this.items[i].alive){ it = this.items[i]; break; }
    if(!it && this.items.length < this.cap){ it = this.make(); it.alive = false; this.items.push(it); this.created++; }
    if(!it){ let o = null; for(let i = 0; i < n; i++){ const c = this.items[i]; if(!o || c.born < o.born) o = c; } it = o; this.recycled++; }
    it.alive = true; it.born = ++this.seq; it.age = 0; Object.assign(it, init); return it;
  }
  update(dt, fn){ let live = 0; for(let i = 0; i < this.items.length; i++){ const it = this.items[i]; if(!it.alive) continue; if(i >= this.cap){ it.alive = false; continue; } it.age += dt; if(it.age >= it.life){ it.alive = false; if(fn) fn(it, 1, true); continue; } live++; if(fn) fn(it, it.age / it.life, false); } return live; }
  live(){ let n = 0; for(const it of this.items) if(it.alive) n++; return n; }
  clear(fn){ for(const it of this.items){ if(it.alive && fn) fn(it); it.alive = false; } }
}
export function capFor(base, o = {}){
  const q = o.perf === "low" || o.quality === "low" ? "low" : o.quality === "medium" || o.perf === "medium" ? "medium" : "high";
  let c = base[q] != null ? base[q] : base.high; if(o.touch) c = Math.min(c, base.medium != null ? base.medium : c);
  return Math.max(4, Math.round(c * clamp(o.fx == null ? 1 : +o.fx || 0, .2, 1)));
}

/* ================================================================ hit visuals table */
export const HITFX = {
  light:     { sparks: 7,  speed: 5,  life: .22, size: .16, flash: .7, mark: false, smoke: false, sfx: "hit" },
  heavy:     { sparks: 13, speed: 6.5,life: .3,  size: .22, flash: 1.1,mark: true,  smoke: true,  sfx: "impact" },
  finisher:  { sparks: 16, speed: 7,  life: .34, size: .24, flash: 1.3,mark: true,  smoke: true,  sfx: "finisher" },
  blocked:   { sparks: 6,  speed: 4,  life: .2,  size: .14, flash: .6, mark: false, smoke: false, sfx: "block" },
  clash:     { sparks: 14, speed: 8,  life: .38, size: .2,  flash: 1.4,mark: false, smoke: false, sfx: "clash" },
  knockdown: { sparks: 10, speed: 6,  life: .3,  size: .2,  flash: 1,  mark: true,  smoke: true,  sfx: "impact" },
  armor:     { sparks: 11, speed: 7.5,life: .18, size: .13, flash: .9, mark: false, smoke: false, sfx: "clank" },
};
export function hitKind(state, opts = {}){
  if(opts.blocked) return "blocked"; if(opts.clash) return "clash";
  if(state === "light3") return "finisher"; if(state === "heavy") return "heavy";
  if((opts.launch || 0) > 0 || (opts.knock || 0) >= 12) return "knockdown"; return "light";
}

/* ================================================================ camera */
const SHAKE = { light: 0, heavy: 0, blocked: 0, finisher: .12, clash: .1, crash: .2, guardBreak: .18, deflect: .12 };
// jx.js already shakes on every player-dealt hit; up136 shakes only on these, scaled by Combat Effects and reduced
// motion (x0.5, capped .08). camShake is applied by game.shake itself; pass it here only to model the final amount.
export function shakeFor(kind, o = {}){
  let s = SHAKE[kind] != null ? SHAKE[kind] : 0; s *= clamp(o.fx == null ? 1 : +o.fx, 0, 1);
  if(o.reduce){ s = Math.min(s * .5, .08); }
  if(o.camShake != null) s *= +o.camShake || 0;
  return s;
}
export function hitStopFor(kind, o = {}){
  if(o.clashStop === false && /clash|crash|parity|overpower/.test(kind)) return 0;
  const H = { clash: .07, parity: .07, overpower: .08, overpowered: .08, crash: .11, finisher: .06, guardBreak: .08, deflect: .06 };
  return H[kind] || 0;
}

/* ================================================================ enemy AI */
export function difficulty(level, boss){
  const d = clamp(((+level || 1) - 1) / 60, 0, 1);
  return { d, windupExtra: lerp(.16, 0, d), jitter: lerp(.06, .24, d), cdMul: lerp(1.3, .9, d) * (boss ? .9 : 1), reposition: lerp(.06, .22, d), feint: lerp(0, .12, d), dodgeMul: lerp(.7, 1.15, d) };
}
export function temperament(seed){ const r = rng(seed * 2654435761 + 7); return { aggr: .35 + r() * .65, patience: r(), mobility: r(), guard: r() }; }
// picked when an enemy is about to start a wind-up: attack now, wait (varied timing), feint (short hold then attack),
// or reposition (side-step to a new angle). Never the same fixed rhythm: delays are drawn from the temperament.
export function aiPick(R, prof, sit = {}){
  const T = prof.temper || temperament(1), D = difficulty(prof.level, prof.boss), r = R();
  const close = (sit.dist == null ? 2 : sit.dist) < 3.2;
  const pRep = close ? D.reposition * (.5 + T.mobility) * (sit.justHit ? 1.6 : 1) : 0;
  const pWait = .18 + (1 - T.aggr) * .35 + (sit.playerAttacking ? .15 : 0);
  if(r < pRep) return { action: "reposition", delay: 0, side: R() < .5 ? -1 : 1 };
  if(r < pRep + D.feint * T.patience) return { action: "feint", delay: D.windupExtra + .08 + R() * D.jitter };
  if(r < pRep + D.feint * T.patience + pWait) return { action: "wait", delay: D.windupExtra + R() * (D.jitter + T.patience * .2) };
  return { action: "attack", delay: D.windupExtra + R() * D.jitter * .5 };
}

/* ================================================================ sound design (procedural) */
// built on the game's synth (__slSynth: tone(type,f0,f1,dur,vol,delay), noise(dur,f0,f1,Q,vol,filter,delay)), with
// random pitch / volume variation and a rate limiter so a big fight never stacks into noise.
export class RateLimiter {
  constructor(gap = CFG.sfxGap, burst = CFG.sfxBurst, win = .25){ this.gap = gap; this.burst = burst; this.win = win; this.last = new Map(); this.times = []; }
  ok(kind, now){ const l = this.last.get(kind); if(l != null && now - l < this.gap) return false; this.times = this.times.filter(t => now - t < this.win); if(this.times.length >= this.burst) return false; this.times.push(now); this.last.set(kind, now); return true; }
}
export function soundPlan(kind, w, R = Math.random){
  w = w || WEAPONS.default; const v = () => 1 + (R() - .5) * .16, g = () => .85 + R() * .3, c = w.clash;
  switch(kind){
    case "clash": return [["tone", "square", c.f * v(), c.f * .82, .05 + c.ring * .4, .07 * g()], ["tone", "triangle", c.f * 1.47 * v(), c.f * 1.3, .06 + c.ring, .06 * g()], ["tone", "sine", c.f * 2.21 * v(), c.f * 2.1, .1 + c.ring * 1.4, .035 * g()], ["noise", .06, 3000 * v(), 7000, 2, .14 * g(), "highpass"], ["tone", "sine", c.body * v(), c.body * .5, .09, .1 * g()]];
    case "crash": return soundPlan("clash", w, R).concat([["tone", "sine", 110 * v(), 45, .2, .16 * g()], ["noise", .14, 600, 200, 1, .12 * g(), "lowpass"]]);
    case "block": return [["tone", "square", 700 * v(), 420, .06, .06 * g()], ["noise", .05, 1800 * v(), 900, 1.5, .1 * g(), "bandpass"]];
    case "clank": return [["tone", "square", 1900 * v(), 1500, .05, .05 * g()], ["noise", .04, 4200, 2600, 2, .08 * g(), "bandpass"]];
    case "impact": return [["tone", "sine", 140 * v(), 50, .14, .14 * g()], ["noise", .09, 900 * v(), 260, 1, .12 * g(), "lowpass"]];
    case "finisher": return [["tone", "sine", 120 * v(), 38, .26, .17 * g()], ["noise", .18, 1400 * v(), 180, .8, .14 * g(), "lowpass"], ["tone", "triangle", 520 * v(), 260, .12, .04 * g()]];
    case "hit": return [["noise", .05, 1300 * v(), 500, 1.2, .1 * g(), "bandpass"], ["tone", "sine", 220 * v(), 120, .05, .05 * g()]];
    case "swing": return [["noise", .1 / w.speed, 600 * v() / w.weight, 2400 / w.weight, 1.4, .07 * g(), "bandpass"]];
    case "heavySwing": return [["noise", .2, 300 * v(), 1300, 1, .1 * g(), "bandpass"], ["tone", "sine", 90 * v(), 60, .18, .04 * g()]];
    case "dodge": return [["noise", .14, 500 * v(), 1800, .9, .06 * g(), "bandpass"]];
    case "land": return [["noise", .08, 400 * v(), 150, 1, .07 * g(), "lowpass"]];
    case "draw": return [["noise", .16, 2500 * v(), 6500, 3, .05 * g(), "highpass"], ["tone", "sine", 3100 * v(), 2900, .22, .02 * g()]];
    case "sheathe": return [["noise", .12, 5000 * v(), 1800, 3, .045 * g(), "highpass"], ["tone", "square", 900 * v(), 700, .03, .03 * g()]];
    case "guardBreak": return [["tone", "square", 330 * v(), 90, .22, .1 * g()], ["noise", .2, 2600, 300, .8, .14 * g(), "bandpass"]];
    default: return [];
  }
}

/* ================================================================ public API object */
const stats = { clashes: 0, hits: 0, blocks: 0, guardBreaks: 0, sounds: 0, aiPicks: { attack: 0, wait: 0, feint: 0, reposition: 0 }, errors: 0, lastErr: "", installed: "" };
const API = { VERSION, CFG, stats, WEAPONS, HITFX, COMBO, ctx: null, off: null, on: null,
  clashType, segSegClosest, bladeSeg, detectClash, ComboFSM, HitLedger, GuardMeter, ParticlePool, dodgeStep, simDodge, aiPick, difficulty, temperament, shakeFor, hitStopFor, weaponClass, weaponStats, swingOf, soundPlan, capFor, hitKind, balanceScore };
function err(e){ stats.errors++; stats.lastErr = String(e && e.message || e); }

/* ================================================================ runtime (browser only) */
const HAS_DOM = typeof window !== "undefined" && typeof document !== "undefined" && typeof requestAnimationFrame === "function";
const W = typeof window !== "undefined" ? window : globalThis;
let OFF = false;
function ctx(){ if(API.ctx) return API.ctx; try { const f = globalThis.__SL2cctx; if(typeof f === "function") API.ctx = f(); } catch (e) {} return API.ctx || {}; }
function SL(){ return W.SL || {}; }
function game(){ const s = SL(); return s.game || W.__SL2game || null; }
function settings(){ return SL().settings || {}; }
function fxLevel(){ const v = settings().combatFx; const n = v == null || v === "" ? 1 : +v; return isFinite(n) ? clamp(n, .2, 1) : 1; }
function lowFx(){ const s = SL(); return !!(s.isTouch || settings().quality === "low" || s.perfLevel === "low"); }
function reduced(){ const st = settings(); try { return !!(st.reduceMotion || st.reducedMotion || (W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches)); } catch (e) { return !!(st.reduceMotion || st.reducedMotion); } }
function clashStopOn(){ return settings().combatClashStop !== false; }
const nowS = () => (globalThis.performance && performance.now ? performance.now() : Date.now()) / 1000;
function isOff(){ return OFF || W.__slCombat136 === false; }

// ---------------------------------------------------------------- weapon of an entity
function entWeapon(e){
  try {
    const A = globalThis.__slA2, m = e && (e.model || e.mesh);
    if(A && typeof A.inspect === "function" && m){ const r = A.inspect(m); if(r && r.weapon != null) return weaponClass(r.weapon); }
  } catch (x) {}
  try { const B = globalThis.__slBlk; if(B && typeof B.classify === "function" && e && e.model){ const c = B.classify(e.model); if(c && c.c) return weaponClass(c.c === "spear" ? "staff" : c.c); } } catch (x) {}
  return "default";
}
const WCACHE = new WeakMap();
function wOf(e){ if(e && e.__c136w && WEAPONS[e.__c136w]) return WEAPONS[e.__c136w]; const now = nowS(); let c = WCACHE.get(e); if(!c || now - c.t > .5){ c = { t: now, w: entWeapon(e) }; WCACHE.set(e, c); } return WEAPONS[c.w] || WEAPONS.default; }

// ---------------------------------------------------------------- sound
const RL = new RateLimiter();
function play(kind, w){
  try {
    if(isOff()) return false; const S = globalThis.__slSynth || ctx().synth; if(!S) return false;
    const t = nowS(); if(!RL.ok(kind, t)) return false; const vol = .55 + .45 * fxLevel();
    for(const s of soundPlan(kind, w)){
      if(s[0] === "tone" && typeof S.tone === "function") S.tone(s[1], s[2], s[3], s[4], s[5] * vol, 0);
      else if(s[0] === "noise" && typeof S.noise === "function") S.noise(s[1], s[2], s[3], s[4], s[5] * vol, s[6], 0);
    }
    stats.sounds++; return true;
  } catch (e) { err(e); return false; }
}
API.play = play;

// ---------------------------------------------------------------- FX renderer (pooled sprites)
const FX = { scene: null, tex: null, spark: null, dust: null, mark: null, flash: null, overlay: null };
function T3(){ return ctx().T3 || null; }
function softTex(){
  if(FX.tex !== null) return FX.tex; FX.tex = undefined;
  try {
    const T = T3(); if(!T || !T.CanvasTexture || !HAS_DOM) return FX.tex;
    const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d");
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(.35, "rgba(255,255,255,.75)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32); FX.tex = new T.CanvasTexture(c);
  } catch (e) { err(e); }
  return FX.tex;
}
function makeSprite(additive, opacity){
  const T = T3(); if(!T || !T.Sprite || !T.SpriteMaterial) return null;
  const m = new T.SpriteMaterial({ map: softTex() || null, color: 0xffffff, transparent: true, opacity, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending });
  const s = new T.Sprite(m); s.visible = false; s.renderOrder = 5; s.frustumCulled = false; return s;
}
function makeMark(){
  const T = T3(); if(!T || !T.Mesh || !T.RingGeometry) return null;
  const m = new T.Mesh(new T.RingGeometry(.18, .55, 18), new T.MeshBasicMaterial({ color: 0x1a1410, transparent: true, opacity: .35, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 1; return m;
}
function curCaps(){ const s = SL(), o = { quality: settings().quality, perf: s.perfLevel, touch: !!s.isTouch, fx: fxLevel() }; return { spark: capFor(CFG.sparkCap, o), dust: capFor(CFG.dustCap, o), mark: capFor(CFG.markCap, o) }; }
function pools(){
  if(!FX.spark){
    const mk = (fn) => () => ({ obj: fn() });
    FX.spark = new ParticlePool(CFG.sparkCap.high, mk(() => makeSprite(true, 1)));
    FX.dust = new ParticlePool(CFG.dustCap.high, mk(() => makeSprite(false, .3)));
    FX.mark = new ParticlePool(CFG.markCap.high, mk(makeMark));
    FX.flash = new ParticlePool(CFG.flashCap, mk(() => makeSprite(true, 1)));
  }
  const c = curCaps(); FX.spark.setCap(c.spark); FX.dust.setCap(c.dust); FX.mark.setCap(c.mark);
  return FX;
}
function attach(it){
  const g = game(), sc = g && g.scene; if(!it.obj || !sc) return false;
  if(it.obj.parent !== sc){ try { if(it.obj.parent) it.obj.parent.remove(it.obj); sc.add(it.obj); } catch (e) { return false; } }
  return true;
}
function sparkBurst(point, dir, n, o = {}){
  if(!point || isOff()) return 0; const P = pools(), fx = fxLevel(), cnt = Math.max(1, Math.round(n * fx * (lowFx() ? .6 : 1)));
  const col = o.colors || [0xfff1c4, 0xffa640], sp = o.speed || 6, life = o.life || .3, size = o.size || .18, D = norm(dir || V3(0, 1, 0));
  let made = 0;
  for(let i = 0; i < cnt; i++){
    const j = V3((Math.random() - .5) * 1.1, (Math.random() - .2) * .9, (Math.random() - .5) * 1.1), d = norm(add(D, j)), v = sp * (.55 + Math.random() * .7);
    const it = P.spark.spawn({ x: point.x, y: point.y, z: point.z, vx: d.x * v, vy: d.y * v, vz: d.z * v, life: life * (.6 + Math.random() * .6), size: size * (.6 + Math.random() * .7), drag: 3.2, grav: 9, col: i % 3 === 0 ? col[1] : col[0] });
    if(it.obj && attach(it)){ it.obj.material.color.setHex(it.col); it.obj.visible = true; it.obj.position.set(it.x, it.y, it.z); }
    made++;
  }
  if(o.flash){ const f = P.flash.spawn({ x: point.x, y: point.y, z: point.z, vx: 0, vy: 0, vz: 0, life: .09 + .03 * o.flash, size: .5 * o.flash * (.7 + .3 * fx), drag: 0, grav: 0, col: col[0], flash: true }); if(f.obj && attach(f)){ f.obj.material.color.setHex(col[0]); f.obj.visible = true; f.obj.position.set(point.x, point.y, point.z); } }
  return made;
}
function dustPuff(pos, n = 2, big = 1){
  if(!pos || isOff()) return; const P = pools(); const k = Math.max(1, Math.round(n * fxLevel()));
  for(let i = 0; i < k; i++){ const it = P.dust.spawn({ x: pos.x + (Math.random() - .5) * .4, y: (pos.y || 0) + .15, z: pos.z + (Math.random() - .5) * .4, vx: (Math.random() - .5) * .8, vy: .5 + Math.random() * .5, vz: (Math.random() - .5) * .8, life: .45 + Math.random() * .25, size: .45 * big, drag: 2.5, grav: -.2, col: 0xb9ab94, dust: true }); if(it.obj && attach(it)){ it.obj.material.color.setHex(it.col); it.obj.visible = true; it.obj.position.set(it.x, it.y, it.z); } }
}
function groundMark(pos, scale = 1){
  if(!pos || isOff() || fxLevel() < .5) return; const P = pools(); let y = pos.y || 0;
  try { const gA = ctx().groundAt; if(typeof gA === "function"){ const gy = gA(pos.x, pos.z); if(isFinite(gy) && Math.abs(gy - y) < 1.5) y = gy; } } catch (e) {}
  const it = P.mark.spawn({ x: pos.x, y: y + .04, z: pos.z, life: 1.4, size: scale, mark: true });
  if(it.obj && attach(it)){ it.obj.visible = true; it.obj.position.set(it.x, it.y, it.z); it.obj.scale.set(scale, scale, scale); it.obj.rotation.z = Math.random() * 6.28; }
}
function screenFlash(strength){
  if(!HAS_DOM || reduced() || fxLevel() < .5) return;
  try {
    let el = FX.overlay; if(!el){ el = FX.overlay = document.createElement("div"); el.className = "c136Flash"; el.setAttribute("aria-hidden", "true"); document.body.appendChild(el); }
    el.style.setProperty("--c136a", String(clamp(.18 * strength * fxLevel(), 0, .28))); el.classList.remove("on"); void el.offsetWidth; el.classList.add("on");
  } catch (e) {}
}
function stepFx(dt){
  if(!FX.spark) return;
  const upd = (it, u, dead) => {
    const o = it.obj; if(!o) return; if(dead){ o.visible = false; return; }
    if(it.mark){ o.material.opacity = .35 * (1 - u) * (1 - u); return; }
    const k = Math.exp(-it.drag * dt); it.vx *= k; it.vz *= k; it.vy = it.vy * k - it.grav * dt;
    it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt; o.position.set(it.x, it.y, it.z);
    const s = it.flash ? it.size * (1 + u * 1.5) : it.dust ? it.size * (1 + u * 1.4) : it.size * (1 - u * .7); o.scale.set(s, s, s);
    o.material.opacity = it.dust ? .3 * (1 - u) : (1 - u) * (1 - u * .3);
  };
  FX.spark.update(dt, upd); FX.dust.update(dt, upd); FX.mark.update(dt, upd); FX.flash.update(dt, upd);
}
function clearFx(){ const h = it => { if(it.obj) it.obj.visible = false; }; for(const k of ["spark", "dust", "mark", "flash"]) if(FX[k]) FX[k].clear(h); }
API.fx = { sparkBurst, dustPuff, groundMark, live: () => FX.spark ? { spark: FX.spark.live(), dust: FX.dust.live(), mark: FX.mark.live(), flash: FX.flash.live(), created: FX.spark.created + FX.dust.created + FX.mark.created + FX.flash.created } : null };

// ---------------------------------------------------------------- camera / hit-stop
function shake(kind){ try { const g = game(); if(!g || typeof g.shake !== "function") return; const s = shakeFor(kind, { fx: fxLevel(), reduce: reduced() }); if(s > 0) g.shake(s); } catch (e) { err(e); } }
function hitStop(kind){ try { const g = game(); if(!g) return; const h = hitStopFor(kind, { clashStop: clashStopOn() }); if(h > 0) g.hitstop = Math.max(+g.hitstop || 0, h); } catch (e) { err(e); } }

// ---------------------------------------------------------------- recoil momentum (no teleport)
const RECOILS = [];
function recoil(ent, from, dist){
  if(!ent || !ent.pos || !(dist > 0)) return;
  const dx = ent.pos.x - from.x, dz = ent.pos.z - from.z, d = Math.hypot(dx, dz) || 1;
  for(let i = RECOILS.length - 1; i >= 0; i--) if(RECOILS[i].e === ent) RECOILS.splice(i, 1);
  if(RECOILS.length >= CFG.maxRecoils) RECOILS.shift();
  RECOILS.push({ e: ent, nx: dx / d, nz: dz / d, D: dist, T: .28, t: 0 });
}
function stepRecoils(dt){
  for(let i = RECOILS.length - 1; i >= 0; i--){
    const r = RECOILS[i], e = r.e; if(!e || e.dead || !e.pos){ RECOILS.splice(i, 1); continue; }
    const t1 = Math.min(r.T, r.t + dt), s = dodgeStep(r.D, r.T, r.t, t1); r.t = t1;
    e.pos.x += r.nx * s; e.pos.z += r.nz * s; if(r.t >= r.T) RECOILS.splice(i, 1);
  }
}

// ---------------------------------------------------------------- swing descriptors
function playerSwing(p){
  const st = String(p.state || ""); const heavy = st === "heavy"; if(!heavy && !/^light\d$/.test(st)) return null;
  const w = wOf(p), hitT = (heavy ? CFG.playerHitT.heavy : CFG.playerHitT.light), t = +p.t || 0;
  return { pos: p.pos, fwd: fwdOf(p), kind: swingOf(st, w, { airborne: p.grounded === false, running: (p.speedNow || 0) > 6 }), u: clamp(t / (hitT * 1.6), 0, 1), length: w === WEAPONS.default ? .55 : w === WEAPONS.kunai ? .6 : w === WEAPONS.staff ? 1.35 : w === WEAPONS.zan ? 1.2 : 1, active: !p.hitDone && t > hitT * .3, type: heavy ? "heavy" : "light", w, state: st };
}
function enemySwing(e){
  if(e.state !== "attack") return null; const w = wOf(e), t = +e.t || 0, heavy = !!e.isBoss || e.comboN === 2;
  return { pos: e.pos, fwd: fwdOf(e), kind: e.comboN === 2 ? "vertical" : e.comboN === 1 ? "diagonal" : "horizontal", u: clamp(t / (CFG.enemyHitT * 1.6), 0, 1), length: w === WEAPONS.default ? .55 : 1, active: !e.hitDone && t < CFG.enemyHitT + .06, type: heavy ? "heavy" : "light", w };
}
const LEDGER = new HitLedger(96);
const PAIR = new WeakMap();
function swingId(p){ if(!p.__c136sw) p.__c136sw = { n: 0, st: "", t: 0 }; const s = p.__c136sw; if(s.st !== p.state || (+p.t || 0) < s.t){ s.n++; s.st = p.state; } s.t = +p.t || 0; return (p.id != null ? p.id : "p") + ":" + s.n; }

// returns the clash outcome or null; applies all consequences (cancel, recoil, FX, sound, shake, hit-stop)
function tryClash(p, e, origin){
  try {
    if(isOff() || !p || !e || e.dead || p.dead) return null;
    const A = playerSwing(p), B = enemySwing(e); if(!A || !B) return null;
    const last = PAIR.get(e) || -99, now = nowS(); if(now - last < CFG.clashPairCD) return null;
    const c = detectClash(A, B); if(!c) return null;
    PAIR.set(e, now);
    const M = clashType(A.type, B.type), id = swingId(p);
    if(M.cancelA){ p.hitDone = true; LEDGER.clash(id); }
    if(M.cancelB){ e.hitDone = true; try { if(typeof e.setState === "function") e.setState("recover"); } catch (x) {} }
    else if(M.mulB < 1) e.__c136mul = M.mulB;
    if(!M.cancelA && M.mulA < 1) p.__c136mul = M.mulA;
    recoil(p, e.pos, M.recoilA * (1.2 - .2 * A.w.weight) * (lowFx() ? .9 : 1));
    recoil(e, p.pos, M.recoilB * (e.isBoss ? .4 : 1) * (.8 + .2 * A.w.weight));
    const w = A.w.weight >= B.w.weight ? A.w : B.w;
    sparkBurst(c.point, c.dir, M.sparks, { colors: w.spark, speed: HITFX.clash.speed, life: HITFX.clash.life, size: HITFX.clash.size, flash: HITFX.clash.flash });
    if(M.smoke) dustPuff(V3(c.point.x, (p.pos.y || 0), c.point.z), 3, 1.3);
    play(M.type === "crash" ? "crash" : "clash", A.w);
    shake(M.type === "crash" ? "crash" : "clash"); hitStop(M.type); screenFlash(M.type === "crash" ? 1.4 : 1);
    stats.clashes++; API.lastClash = { type: M.type, point: c.point, origin, t: now };
    try { const bus = ctx().bus; bus && bus.emit && bus.emit("combat136", { kind: "clash", type: M.type }); } catch (x) {}
    return M;
  } catch (x) { err(x); return null; }
}

// ---------------------------------------------------------------- hit FX on the player's damage
function hitFx(p, d, state, s, res){
  const w = wOf(p), armor = !!(d.isBoss || d.armor || d.armored), blocked = res === "block";
  let kind = hitKind(state, { blocked, launch: s && s.launch, knock: s && s.knock }); if(armor && !blocked && kind === "light") kind = "armor";
  const F = HITFX[kind]; const fp = fwdOf(p);
  const tx = d.pos.x - p.pos.x, tz = d.pos.z - p.pos.z, td = Math.hypot(tx, tz) || 1, r = d.radius || .45;
  const point = V3(d.pos.x - tx / td * r, (d.pos.y || 0) + (kind === "knockdown" ? .9 : 1.15), d.pos.z - tz / td * r);
  const sw = swingOf(state, w, {}), right = V3(fp.z, 0, -fp.x), stg = /light(\d)/.exec(state || "");
  // directional: horizontal swings throw sparks along the cut, vertical ones down and out, thrusts straight through
  const side = stg && +stg[1] === 2 ? -1 : 1;
  let dir = sw === "vertical" ? V3(fp.x * .7, -.2, fp.z * .7) : sw === "thrust" ? V3(fp.x, .25, fp.z) : sw === "diagonal" ? add(mul(right, -.7 * side), V3(fp.x * .5, -.1, fp.z * .5)) : add(mul(right, -side), V3(fp.x * .4, .25, fp.z * .4));
  if(blocked) dir = V3(-tx / td, .5, -tz / td);
  sparkBurst(point, dir, F.sparks, { colors: armor ? [0xffffff, 0xbfd6ff] : blocked ? [0xfff5cf, 0xffd27a] : w.spark, speed: F.speed, life: F.life, size: F.size, flash: F.flash });
  if(F.smoke && !lowFx()) dustPuff(d.pos, kind === "finisher" ? 3 : 2, 1.1);
  if(F.mark) groundMark(d.pos, kind === "finisher" ? 1.15 : .9);
  play(F.sfx, w);
  if(kind === "finisher"){ shake("finisher"); hitStop("finisher"); }
  stats.hits++;
}

// ---------------------------------------------------------------- player prototype patch
function patchPlayer(P){
  if(!P || P.__c136) return false;
  const mh = P.meleeHit, up = P.update;
  if(typeof mh !== "function") return false;
  P.__c136 = 1;
  P.meleeHit = function(e, t, i, s){
    if(isOff()) return mh.apply(this, arguments);
    let g = null; try { g = this.game || game(); } catch (x) {}
    const isPl = g && g.player === this;
    if(!isPl) return mh.apply(this, arguments);
    const st = String(this.state || ""), w = wOf(this), id = swingId(this);
    // 1. clash: an enemy blade inside its own attack window meets ours -> resolve before any damage
    try {
      let best = null, bd = 1e9;
      for(const d of g.enemies || []){ if(!d || d.dead || d.state !== "attack" || d.hitDone) continue; const dd = Math.hypot(d.pos.x - this.pos.x, d.pos.z - this.pos.z); if(dd < bd){ bd = dd; best = d; } }
      if(best){ const wasDone = this.hitDone; this.hitDone = false; const M = tryClash(this, best, "player"); if(!M) this.hitDone = wasDone; else if(M.cancelA){ this.hitDone = true; return false; } else this.hitDone = wasDone; }
    } catch (x) { err(x); }
    // 2. the real hit: weapon identity on reach / damage, heavy-vs-light reduction, damage only through game.js ot()
    let em = (+e || 1) * w.dmg; if(this.__c136mul){ em *= this.__c136mul; this.__c136mul = 0; }
    const s2 = s && typeof s === "object" ? Object.assign({}, s) : {};
    if(s2.knock != null) s2.knock *= w.knock;
    const before = new Map(); try { for(const d of g.enemies || []) if(d && !d.dead) before.set(d, d.hp); } catch (x) {}
    const r = mh.call(this, em, (+t || 2) * w.reach, i, s2);
    try {
      const tn = nowS();
      for(const [d, hp0] of before){ if(!d.pos) continue; const hitNow = d.hp < hp0 || (d.dead && hp0 > 0);
        if(!hitNow || tn - (d.__c136blk || -9) < .08) continue;          // blocked hits get their FX from the block.js layer
        if(LEDGER.register(id, d)) hitFx(this, d, st, s2, "hit"); }
    } catch (x) { err(x); }
    return r;
  };
  if(typeof up === "function"){
    P.update = function(dt){
      const r = up.apply(this, arguments);
      try {
        if(isOff() || typeof dt !== "number" || !(dt > 0) || dt > .25) return r;
        const g = this.game || game(); if(!g || g.player !== this) return r;
        const st = String(this.state || ""), w = wOf(this);
        // weapon speed: scale the attack state's own clock (wind-up, contact and recovery move together)
        if((/^light\d$/.test(st) || st === "heavy") && w.speed !== 1){ const k = st === "heavy" || st === "light3" ? w.speed / w.recovery * (w.recovery > 1 ? 1.08 : 1) : w.speed; this.t += dt * clamp(k - 1, -.2, .2); }
        observe(this, st, w, dt);
      } catch (x) { err(x); }
      return r;
    };
  }
  stats.installed += "player ";
  return true;
}
// state watcher: swing whooshes per weapon, dodge dust, landing dust, draw / sheathe sounds
function observe(p, st, w, dt){
  const o = p.__c136o || (p.__c136o = { st: "", dodgeT: 0, dust: 0, air: false, drawn: null });
  if(st !== o.st){
    if(st === "heavy") play("heavySwing", w);
    else if(/^light\d$/.test(st) && w !== WEAPONS.default) play("swing", w);
    else if(st === "dodge"){ o.dodgeT = .32; o.dust = 0; dustPuff(p.pos, 2, .9); }
    o.st = st;
  }
  if(o.dodgeT > 0){ o.dodgeT -= dt; o.dust += dt; if(o.dust > .09){ o.dust = 0; if((p.speedNow || 0) > 2) dustPuff(p.pos, 1, .7); } }
  const air = p.grounded === false; if(o.air && !air && (p.vy || 0) <= 0 && (o.vy || 0) < -9) dustPuff(p.pos, 3, 1); o.air = air; o.vy = p.vy;
  try { const A = globalThis.__slA2, m = p.model; if(A && A.inspect && m){ const d = !!(A.inspect(m) || {}).drawn; if(o.drawn !== null && d !== o.drawn && w !== WEAPONS.default) play(d ? "draw" : "sheathe", w); o.drawn = d; } } catch (x) {}
}

// ---------------------------------------------------------------- enemy prototype patch
function patchEnemy(E){
  const P = E && E.prototype; if(!P || P.__c136 || typeof P.update !== "function") return false;
  const up = P.update; P.__c136 = 1;
  P.update = function(dt){
    if(isOff()) return up.apply(this, arguments);
    const g = this.game || game(), pl = g && g.player, prev = this.state;
    let saveDmg = null;
    try {
      // clash from the enemy side: about to land while the player's blade is mid-swing
      if(pl && this.state === "attack" && !this.hitDone && (+this.t || 0) + (+dt || 0) > CFG.enemyHitT && !pl.dead){
        tryClash(pl, this, "enemy");
      }
      if(this.__c136mul && this.state === "attack" && !this.hitDone){ saveDmg = this.dmg; this.dmg = this.dmg * this.__c136mul; }
    } catch (x) { err(x); }
    const hp0 = pl ? pl.hp : 0, bl = pl && pl.state === "block";
    const r = up.apply(this, arguments);
    try {
      if(saveDmg != null){ this.dmg = saveDmg; if(this.hitDone || this.state !== "attack") this.__c136mul = 0; }
      if(pl && prev === "attack" && pl.hp < hp0 && !bl && pl.pos){ // the player was struck: small directional sparks
        const tx = pl.pos.x - this.pos.x, tz = pl.pos.z - this.pos.z, td = Math.hypot(tx, tz) || 1;
        sparkBurst(V3(pl.pos.x - tx / td * .4, (pl.pos.y || 0) + 1.1, pl.pos.z - tz / td * .4), V3(tx / td, .4, tz / td), this.comboN === 0 && this.state !== "attack" ? 8 : 5, { colors: [0xffe0b0, 0xff8a50], speed: 4.5, life: .22, size: .15 });
      }
      if(this.state !== prev) aiTransition(this, prev, g, pl);
    } catch (x) { err(x); }
    return r;
  };
  stats.installed += "enemy ";
  return true;
}
// varied timing, spacing and repositioning; difficulty from the enemy's level; low levels telegraph longer
function aiTransition(e, prev, g, pl){
  if(!pl || e.isDuel || e.decoy) return;
  const st = e.state, lvl = e.level || e.lvl || 1;
  const prof = e.__c136ai || (e.__c136ai = { temper: temperament((e.id | 0) + 1 + Math.floor(Math.random() * 1e6)), R: rng(((e.id | 0) * 9301 + Date.now()) >>> 0), level: lvl, boss: !!e.isBoss, last: [] });
  prof.level = lvl;
  if(st === "windup" && prev !== "windup"){
    const dist = Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z), plAtk = /^light|^heavy/.test(String(pl.state || ""));
    const pick = aiPick(prof.R, prof, { dist, playerAttacking: plAtk, justHit: prev === "hurt" || prev === "stunned" });
    stats.aiPicks[pick.action] = (stats.aiPicks[pick.action] || 0) + 1;
    if(prev === "attack") pick.delay *= .4;                        // a boss chain stays a chain
    if(pick.action === "reposition" && prof.reps >= 1) pick.action = "wait";
    prof.reps = pick.action === "reposition" ? (prof.reps || 0) + 1 : 0;
    if(pick.action === "reposition" && e.dodgeDir && typeof e.dodgeDir.set === "function" && typeof e.setState === "function" && !e.isBoss){
      const dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1, D = difficulty(lvl, false);
      e.dodgeDir.set(-dz / d * pick.side * .55 * D.dodgeMul - dx / d * .25, 0, dx / d * pick.side * .55 * D.dodgeMul - dz / d * .25);
      e.setState("dodge"); e.atkCD = Math.max(+e.atkCD || 0, .15); return;
    }
    e.t = (+e.t || 0) - clamp(pick.delay, 0, .45); // longer / varied wind-up (the existing telegraph shows the whole time)
  } else if(st === "recover" && prev !== "recover"){
    const D = difficulty(lvl, e.isBoss); if(e.atkCD > 0) e.atkCD *= D.cdMul * (.85 + prof.temper.patience * .3);
  }
}

// ---------------------------------------------------------------- block.js upgrade
function patchBlock(){
  const B = globalThis.__slBlk; if(!B || typeof B.hit !== "function" || B.hit.__c136) return !!(B && B.hit && B.hit.__c136);
  const h = B.hit, C = B.CFG || {};
  const H = function(n, e, t, r, s){
    if(isOff()) return h.apply(this, arguments);
    const heavy = !!(t && (t.heavy || (t.knock || 0) >= 12)), special = !!(t && t.kind && t.kind !== "melee" && t.kind !== "thrown");
    const k0 = C.costMul, k1 = C.npcCostMul, breaks0 = B.stats ? B.stats.breaks : 0, par0 = B.stats ? B.stats.parries : 0;
    if(heavy){ if(k0 != null) C.costMul = k0 * CFG.heavyGuardCost; if(k1 != null) C.npcCostMul = k1 * CFG.heavyGuardCost; }
    let res;
    try { res = h.apply(this, arguments); } finally { if(heavy){ if(k0 != null) C.costMul = k0; if(k1 != null) C.npcCostMul = k1; } }
    try {
      const st = B.stats || {}, from = t && t.from, w = from ? wOf(from) : WEAPONS.default;
      if(e && res) e.__c136blk = nowS();
      if(e && e.pos && from && from.pos){
        const tx = from.pos.x - e.pos.x, tz = from.pos.z - e.pos.z, td = Math.hypot(tx, tz) || 1;
        const pt = V3(e.pos.x + tx / td * .5, (e.pos.y || 0) + 1.2, e.pos.z + tz / td * .5), dir = V3(tx / td, .55, tz / td);
        if(st.breaks > breaks0){ stats.guardBreaks++; sparkBurst(pt, dir, 18, { colors: [0xffffff, 0xff9a40], speed: 7, life: .35, size: .2, flash: 1.2 }); play("guardBreak", w); shake("guardBreak"); hitStop("guardBreak"); }
        else if(res){
          stats.blocks++; const parry = st.parries > par0, M = clashType(special ? "special" : heavy ? "heavy" : "light", "block");
          sparkBurst(pt, dir, parry ? 16 : M.sparks, { colors: parry ? [0xffffff, 0x9fe0ff] : [0xfff5cf, 0xffd27a], speed: parry ? 7 : 4.5, life: .24, size: parry ? .19 : .14, flash: parry ? 1.1 : .6 });
          if(M.recoilB > 0 && e !== (game() || {}).player) recoil(e, from.pos, M.recoilB * .6);
          play(parry ? "clash" : heavy ? "impact" : "block", w); if(parry || M.type === "deflect"){ shake("deflect"); hitStop("deflect"); }
          else if(heavy && M.smoke) dustPuff(e.pos, 2, 1);
        }
      }
    } catch (x) { err(x); }
    return res;
  };
  H.__c136 = 1; H.__inner = h; B.hit = H; stats.installed += "block ";
  return true;
}

// ---------------------------------------------------------------- settings rows (existing Combat page)
function settingsRows(){
  const R = W.slSettingsRows; if(!R || typeof R.add !== "function" || R.__c136) return; R.__c136 = 1;
  const st = settings(); if(st.combatFx === undefined) st.combatFx = 1; if(st.combatClashStop === undefined) st.combatClashStop = true;
  try {
    R.add("combat", (o) => { try { return o.pick("combatFx", "Combat effects", "How many sparks, marks and flashes melee hits and weapon clashes make. Lower is lighter on slow devices.", [[1, "Full"], [.6, "Reduced"], [.3, "Minimal"]]); } catch (e) { err(e); return null; } });
    R.add("combat", (o) => { try { return o.onoff("combatClashStop", "Clash hit-stop", "A short freeze when blades meet. Camera shake follows Camera Shake and Reduce Motion."); } catch (e) { err(e); return null; } });
  } catch (e) { err(e); }
}

// ---------------------------------------------------------------- boot / loop
let rafOn = false, lastT = 0;
function frame(){
  if(!rafOn) return; requestAnimationFrame(frame);
  const t = nowS(), dt = clamp(t - (lastT || t), 0, .1); lastT = t;
  try {
    if(isOff()){ if(RECOILS.length) RECOILS.length = 0; return; }
    const g = game(); if(g && g.player){ const P = Object.getPrototypeOf(g.player); if(P && !P.__c136) patchPlayer(P); }
    patchBlock(); stepRecoils(dt); stepFx(dt);
  } catch (e) { err(e); }
}
let pollN = 0;
function poll(){
  try {
    if(isOff()) return setTimeout(poll, 2000);
    const C = ctx(); if(C.Enemy) patchEnemy(C.Enemy);
    const g = game(); if(g && g.player){ const P = Object.getPrototypeOf(g.player); if(P) patchPlayer(P); }
    patchBlock(); settingsRows();
  } catch (e) { err(e); }
  pollN++; setTimeout(poll, pollN < 120 ? 500 : 2000);
}
API.off = () => { OFF = true; clearFx(); RECOILS.length = 0; return true; };
API.on = () => { OFF = false; return true; };
API.isOff = isOff;
API.tryClash = tryClash; API.patchPlayer = patchPlayer; API.patchEnemy = patchEnemy; API.patchBlock = patchBlock;
API.status = () => ({ VERSION, off: isOff(), fx: fxLevel(), reduced: reduced(), stats: JSON.parse(JSON.stringify(stats)), particles: API.fx.live(), recoils: RECOILS.length });

export function boot(){
  if(globalThis.__slC136 && globalThis.__slC136.VERSION === VERSION) return globalThis.__slC136;
  globalThis.__slC136 = API;
  let disabled = W.__slCombat136 === false; try { if(HAS_DOM && W.localStorage && W.localStorage.getItem("slCombat136") === "0") disabled = true; } catch (e) {}
  if(disabled){ OFF = true; return API; }
  if(!HAS_DOM || globalThis.__slC136NoBoot) return API;
  rafOn = true; requestAnimationFrame(frame); setTimeout(poll, 300);
  return API;
}
boot();
export default API;
