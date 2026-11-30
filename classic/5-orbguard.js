// orbguard.js - Shinobi Legacy: Remastered, up90 "the orbs only defend".
// Standalone module (index.html loads it as <script type="module" src="orbguard.js?v=up90">).
// The four floating Six Paths Chakra orbs (game.js class k0, game.w2, power "sixchakra") used to shoot homing
// shots at the nearest enemy / dummy / duel foe every 0.75-1.5 s on their own. up90 removes that fire for good
// (game.js edit 1 returns before it, with or without this module) and gives the orbs a defensive role instead.
// globalThis.__slOrbG is called by three small, unique hooks:
//   pose(w2, player, dt, game)           game.js k0.update, after the orbit is placed: dim/flash/snap visuals
//   hit(game, target, hit, dmg, pos, blk) game.js ot(), only when the guard (block.js) did NOT block: orb intercept;
//                                        on true it sets blk.mul / blk.txt and the game takes its normal block path
//   pvp(game, player, inc, foe)          mpx.js duel damage (inc) to the local player: returns the damage to take
// Order of defence: powers.preHit / dodge i-frames -> guard + parry (block.js) -> orbs -> armour/normal damage.
// Never reads or writes saves, the epoch, the network format, version or update log.
export const VERSION = "orbg1.0";
export const CFG = {
  n: 4,              // orbs (the game's existing count)
  cd: 3,             // s: an orb that blocked is dimmed and recharges this long
  coneCos: -.5,      // front + sides: within 120 deg of the facing; hits from behind are never intercepted
  mulLight: 0,       // melee / thrown / projectile hits: fully absorbed
  mulJutsu: .4,      // jutsu / chakra hits: 60% absorbed
  mulBig: .6,        // big hits (>= big * maxHp after other multipliers): 40% absorbed, and it costs 2 orbs if 2 are ready
  big: .2,
  pvpMul: .5,        // duel damage packet: 50% absorbed
  pvpBigMul: .7,     // duel packet >= big * maxHp: 30% absorbed
  snapT: .35, showT: 2.5,
};
export const stats = { blocks: 0, pvpBlocks: 0, absorbed: 0, skipped: 0, errors: 0, lastErr: "" };
const LIGHT = /^(melee|melee2|proj|reflect)?$/;
const nowS = () => (globalThis.performance && performance.now ? performance.now() : Date.now()) / 1000;
const st = { ready: [], snap: [], lastBlock: -99 };
function reset(){ st.ready = []; st.snap = []; for(let i = 0; i < CFG.n; i++){ st.ready.push(0); st.snap.push(null); } }
reset();
function hasOrbs(n){ const w = n && n.w2; return !!(w && w.orbs && w.orbs.length); }
function canGuard(n, e){
  if(!n || !e || e !== n.player || e.dead || !hasOrbs(n)) return false;
  if(e.state === "stunned" || (Number(e.stunT) || 0) > 0) return false;   // stunned / guard-broken: no orb saves
  return true;
}
function dirDot(e, p){
  const dx = p.x - e.pos.x, dz = p.z - e.pos.z, d = Math.hypot(dx, dz); if(d < .5) return 1;
  const y = Number(e.yaw) || 0; return (dx * Math.sin(y) + dz * Math.cos(y)) / d;
}
function pick(e, p, now, k){ // ready orbs, the one nearest the attack side first
  const w = []; for(let i = 0; i < CFG.n; i++) if(now >= st.ready[i]) w.push(i);
  if(w.length < 1) return null;
  const a = Math.atan2(p.x - e.pos.x, p.z - e.pos.z);
  w.sort((i, j) => Math.abs(Math.sin((a - i) / 2)) - Math.abs(Math.sin((a - j) / 2)));
  return w.slice(0, k);
}
function use(ids, e, p, now){
  for(const i of ids){ st.ready[i] = now + CFG.cd; st.snap[i] = { t: now, x: p.x, y: p.y, z: p.z }; }
  st.lastBlock = now;
}
function spark(n, P){ try { n.fx && n.fx.emit && n.fx.emit(P, { n: 16, color: 14268671, color2: 16777215, speed: 6, life: .3, size: .45, drag: 3 }); } catch (x) {} }
function iPoint(e, from){ // where the orb snaps: 0.8 m out from the chest toward the attacker
  const dx = from.x - e.pos.x, dz = from.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
  return { x: e.pos.x + dx / d * .8, y: e.pos.y + 1.3, z: e.pos.z + dz / d * .8, clone(){ return { x: this.x, y: this.y, z: this.z, clone: this.clone }; } };
}
function hit(n, e, t, r, s, blk){
  try {
    if(API.off || !blk || !t || t.ignoreBlock || t.kind === "domain" || !t.from || !t.from.pos || !e || !e.pos) return false;
    if(!canGuard(n, e)) return false;
    if(t.from === e || dirDot(e, t.from.pos) <= CFG.coneCos) return false;
    const dmg = Math.max(0, Number(r) || 0), big = dmg >= CFG.big * (Number(e.maxHp) || 100), now = nowS();
    const ids = pick(e, t.from.pos, now, big ? 2 : 1); if(!ids){ stats.skipped++; return false; }
    const mul = big ? CFG.mulBig : LIGHT.test(String(t.kind || "")) ? CFG.mulLight : CFG.mulJutsu;
    const P = iPoint(e, t.from.pos); use(ids, e, P, now); spark(n, P);
    blk.mul = mul; blk.txt = mul ? "Orb " + Math.max(1, Math.round(dmg * mul)) : "Orb Block";
    stats.blocks++; stats.absorbed += dmg * (1 - mul);
    return true;
  } catch (err) { stats.errors++; stats.lastErr = String(err && err.message || err); return false; }
}
function pvp(n, e, inc, foe){
  const v = Number(inc) || 0;
  try {
    if(API.off || v <= 0 || !canGuard(n, e)) return v;
    const fp = foe && foe.pos; if(!fp || dirDot(e, fp) <= CFG.coneCos) return v;
    const now = nowS(), ids = pick(e, fp, now, 1); if(!ids){ stats.skipped++; return v; }
    const mul = v >= CFG.big * (Number(e.maxHp) || 100) ? CFG.pvpBigMul : CFG.pvpMul, P = iPoint(e, fp);
    use(ids, e, P, now); spark(n, P); stats.pvpBlocks++; stats.absorbed += v * (1 - mul);
    return Math.max(1, Math.round(v * mul));
  } catch (err) { stats.errors++; stats.lastErr = String(err && err.message || err); return v; }
}
function pose(w, i, dt, n){
  try {
    if(API.off || !w || !w.orbs) return;
    const now = nowS(), recent = now - st.lastBlock < CFG.showT;
    if(recent) w.orbK = 1;   // a block shows the orbs even with no enemy near (e.g. a duel)
    w.orbs.forEach((o, k) => {
      if(k >= CFG.n) return;
      const cool = now < st.ready[k], sh = o.userData && o.userData.sh, K = w.orbK || 0;
      if(recent) o.visible = true;
      let sc = .3 + .7 * K, op = .32 * K * (.8 + .2 * Math.sin(w.t * 5));
      if(cool){ sc *= .6; op *= .25; }
      const S = st.snap[k];
      if(S){ const a = (now - S.t) / CFG.snapT;
        if(a >= 1) st.snap[k] = null;
        else { const m = 1 - a; o.position.x += (S.x - o.position.x) * m; o.position.y += (S.y - o.position.y) * m; o.position.z += (S.z - o.position.z) * m;
          sc = Math.max(sc, 1 + .4 * m); op = Math.max(op, .9 * m); } }
      if(o.scale && o.scale.setScalar) o.scale.setScalar(sc);
      if(sh && sh.material) sh.material.opacity = op;
    });
  } catch (err) { stats.errors++; stats.lastErr = String(err && err.message || err); }
}
const API = { VERSION, CFG, stats, off: false, hit, pvp, pose, reset, state: st,
  status(){ const now = nowS(); return { ready: st.ready.filter(x => now >= x).length, n: CFG.n }; } };
globalThis.__slOrbG = API;
export default API;
