// block.js - Shinobi Legacy: Remastered, up77 "blocking that feels good".
// Standalone module (index.html loads it as <script type="module" src="block.js?v=up77">). It installs
// globalThis.__slBlk, which three small, unique hooks in game.js call (each falls back to the old code when this
// module is missing):
//   want(player, input, dt)   which frames the local player is guarding (replaces the old stamina>2 test)
//   drain(player, dt)         stamina drain while the guard is held (was 6/s, now 0: holding no longer empties it)
//   hit(game, target, hit, dmg, pos)   decides whether a hit is blocked; sets .mul (damage taken) and .txt
// Purely additive: it never reads or writes saves, never changes the epoch, numbers outside blocking or the network
// format. The block pose is a visual layer on every character model (local, NPC and remote players), put on top of
// anim.js / eqm.js through anim.js's public drive() entry, and taken back off before the next frame so the other
// animation layers never see it.
export const VERSION = "blk1.0";
export const CFG = {
  parryWin: .2,        // s after a fresh press: perfect block (full negate + attacker stagger)
  parryCD: .45,        // s between presses that can open a new parry window (no mashing)
  parryPress: .1,      // the guard must go up within this long of the press to count as fresh
  parryRange: 6,       // m: attackers this close get staggered by a parry
  parryStun: .7, parryStunBoss: .35,
  coneCos: .17,        // front cone: |angle| < ~80 deg from the facing (old: a 180 deg half-plane)
  mulMelee: .25,       // damage taken through the guard, melee / thrown (the game's existing 75% block)
  mulJutsu: .45,       // jutsu / chakra hits: less is stopped (55%)
  chip: 1,             // a blocked hit always takes at least 1 HP (chip damage)
  costBase: 8, costMul: .6,   // player guard (stamina) cost per blocked hit: the game's existing numbers
  raiseMin: 10,        // stamina needed to raise the guard (once up it holds until stamina runs out: no flicker)
  holdDrain: 0,        // stamina per second while holding (old 6); stamina still does not regenerate while guarding
  breakStun: .9,       // player guard break stun (existing)
  breakLock: .25,      // extra s after the stun before the guard can come up again
  npcGuard: 100, bossGuardMul: 1.6, npcCostBase: 10, npcCostMul: .6, npcRegen: 30, npcRegenDelay: .8, npcBreakStun: .8, npcBreakStunBoss: .5, npcBreakLock: .4,
  slideMul: .35, slideMax: 4,  // knockback slide of a blocked hit (fraction of the hit's knock)
  blendT: .035,        // pose blend time constant (~0.1 s to settle)
  stale: 300,          // ms: a player guard flag older than this (update not running) never blocks
};
export const stats = { blocks: 0, parries: 0, breaks: 0, poses: 0, errors: 0, lastErr: "" };
const nowMs = () => (globalThis.performance && performance.now ? performance.now() : Date.now());
const nowS = () => nowMs() / 1000;
const API = { VERSION, CFG, stats, mul: CFG.mulMelee, txt: null, ctx: null };
function ctx(){ if(API.ctx) return API.ctx; try { const f = globalThis.__SL2cctx; if(typeof f === "function") API.ctx = f(); } catch (e) {} return API.ctx || {}; }
const BUSY = new Set(["dodge", "cast", "heavy", "stunned", "hurt", "dead"]);
function bk(e){ return e.__bk || (e.__bk = { t0: -99, press: -99, prevHeld: false, fresh: false, parry: false, gbUntil: -99, seen: -1e9, g: null, last: -99 }); }

/* ------------------------------------------------------------------ input -> guard (local player) */
function want(p, t, dt){
  const S = bk(p), now = nowS(), held = !!(t && t.held && t.held.block);
  if(held && !S.prevHeld){ S.fresh = now - S.press >= CFG.parryCD; S.press = now; }
  S.prevHeld = held;
  const st = String(p.state || "idle"), up = st === "block" && !!p.blocking;
  const okState = !BUSY.has(st) && !st.startsWith("light") && !p.dead;
  const stam = Number(p.stamina) || 0, need = Math.min(CFG.raiseMin, (Number(p.maxStamina) || 100) * .1);
  const g = held && okState && now >= S.gbUntil && (up ? stam > 0 : stam >= need);
  if(g && !up){ S.t0 = now; S.parry = S.fresh && now - S.press <= CFG.parryPress; S.fresh = false; }
  if(!g) S.parry = false;
  S.seen = nowMs();
  return g;
}
function drain(p, dt){ return CFG.holdDrain * (Number(dt) || 0); }

/* ------------------------------------------------------------------ hit resolution */
function fwdDot(e, from){
  const dx = from.pos.x - e.pos.x, dz = from.pos.z - e.pos.z, d = Math.hypot(dx, dz);
  if(d < .5) return 1;
  const y = Number(e.yaw) || 0; // forward() = (sin yaw, cos yaw)
  return (dx * Math.sin(y) + dz * Math.cos(y)) / d;
}
const MELEE = /^(melee|melee2|proj|reflect)?$/;
function fxEmit(n, p, o){ try { n.fx && n.fx.emit && n.fx.emit(p, o); } catch (e) {} }
function contact(e, from, pos){ // a point between the target's guard and the attacker
  const dx = from.pos.x - e.pos.x, dz = from.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1, P = pos.clone ? pos.clone() : { x: pos.x, y: pos.y, z: pos.z };
  P.x += dx / d * .45; P.z += dz / d * .45; return P;
}
function hit(n, e, t, r, s){
  API.mul = CFG.mulMelee; API.txt = null;
  try {
    if(!e || !e.blocking || !t || t.ignoreBlock || !t.from || !t.from.pos || !e.pos) return false;
    const isPl = !!n && e === n.player, S = bk(e), now = nowS();
    if(isPl && (e.state !== "block" || nowMs() - S.seen > CFG.stale)) return false;   // stale flag: never stuck on
    if(now < S.gbUntil) return false;                                                       // guard broken
    if(fwdDot(e, t.from) <= CFG.coneCos) return false;                                      // outside the front cone
    const A = t.from, C = ctx(), P = contact(e, A, s || e.pos), dmg = Math.max(0, Number(r) || 0);
    // ---- perfect block (parry): local player only, the first .2 s of a fresh press
    if(isPl && S.parry && now - S.t0 <= CFG.parryWin && t.kind !== "domain"){
      API.mul = 0; API.txt = "Parry"; stats.parries++;
      e.stamina = Math.min(Number(e.maxStamina) || 100, (Number(e.stamina) || 0) + 4);
      fxEmit(n, P, { n: 26, color: 16777215, color2: 16762960, speed: 9, life: .3, size: .5, drag: 3 });
      fxEmit(n, P, { n: 10, color: 10087423, color2: 16777215, speed: 3, life: .45, size: .9, drag: 2 });
      try { C.synth && C.synth.tone("sine", 1900, 2600, .16, .13); C.synth && C.synth.tone("triangle", 950, 1350, .12, .09, .02); } catch (x) {}
      n.hitstop = Math.max(Number(n.hitstop) || 0, .07);
      const d = Math.hypot(A.pos.x - e.pos.x, A.pos.z - e.pos.z);
      if(A !== e && !A.dead && A.team !== e.team && d <= CFG.parryRange && typeof A.stunT === "number"){
        A.stunT = Math.max(A.stunT, A.isBoss ? CFG.parryStunBoss : CFG.parryStun);
        if(A !== n.player && typeof A.setState === "function"){ A.setState("stunned"); A.blocking = false; }
        if(A.knock && A.knock.x !== undefined && d > .01){ A.knock.x += (A.pos.x - e.pos.x) / d * 5; A.knock.z += (A.pos.z - e.pos.z) / d * 5; }
      }
      return true;
    }
    // ---- guard cost / guard break
    if(isPl){
      e.stamina = (Number(e.stamina) || 0) - (CFG.costBase + dmg * CFG.costMul);
      if(e.stamina <= 0){ e.stamina = 0; guardBreak(n, e, t, P, true); return false; }
    } else {
      if(typeof e.onBlock === "function" && !e.isDuel && !e.onBlock(dmg)) return false;   // an entity's own guard rule
      const max = CFG.npcGuard * (e.isBoss ? CFG.bossGuardMul : 1);
      if(S.g === null) S.g = max;
      else { const idle = now - S.last - CFG.npcRegenDelay; if(idle > 0) S.g = Math.min(max, S.g + idle * CFG.npcRegen); }
      S.last = now; S.g -= CFG.npcCostBase + dmg * CFG.npcCostMul;
      if(S.g <= 0){ S.g = max * .5; guardBreak(n, e, t, P, false); return false; }
    }
    // ---- a normal block
    let mul = MELEE.test(String(t.kind || "")) ? CFG.mulMelee : CFG.mulJutsu;
    if(dmg > 0 && dmg * mul < CFG.chip) mul = Math.min(1, CFG.chip / dmg);
    API.mul = mul; stats.blocks++;
    const low = isPl ? (Number(e.stamina) || 0) < (Number(e.maxStamina) || 100) * .25 : S.g !== null && S.g < CFG.npcGuard * .3;
    fxEmit(n, P, { n: 12, color: low ? 16737866 : 16771496, color2: 16777215, speed: 7, life: .25, size: .35, drag: 3 });
    if(e.knock && e.knock.x !== undefined){
      const dx = e.pos.x - A.pos.x, dz = e.pos.z - A.pos.z, d = Math.hypot(dx, dz);
      if(d > .01){ const k = Math.min(CFG.slideMax, (Number(t.knock) || 5) * CFG.slideMul); e.knock.x += dx / d * k; e.knock.z += dz / d * k; }
    }
    return true;
  } catch (err) { stats.errors++; stats.lastErr = String(err && err.message || err); return false; }
}
function guardBreak(n, e, t, P, isPl){
  const S = bk(e), C = ctx(), stun = isPl ? CFG.breakStun : e.isBoss ? CFG.npcBreakStunBoss : CFG.npcBreakStun;
  stats.breaks++;
  e.blocking = false;
  if(typeof e.setState === "function") e.setState("stunned");
  e.stunT = Math.max(Number(e.stunT) || 0, stun);
  S.gbUntil = nowS() + stun + (isPl ? CFG.breakLock : CFG.npcBreakLock); S.parry = false;
  fxEmit(n, P, { n: 30, color: 16734780, color2: 16765562, speed: 9, life: .5, size: .6, drag: 2 });
  fxEmit(n, P, { n: 14, color: 16777215, speed: 4, life: .35, size: .9, drag: 3 });
  try { C.bus && C.bus.emit("dmg", { pos: { x: e.pos.x, y: e.pos.y + 2, z: e.pos.z, clone(){ return { x: this.x, y: this.y, z: this.z }; } }, text: "Guard Break", kind: "hurt" }); } catch (x) {}
  try { C.sfx && C.sfx.heavy && C.sfx.heavy(); C.synth && C.synth.noise(.3, 900, 120, 1, .3); } catch (x) {}
  if(n && (isPl || t.from === n.player) && typeof n.shake === "function") n.shake(.5);   // camera shake only on a guard break
}
Object.assign(API, { want, drain, hit, guardBreak, bk });

/* ------------------------------------------------------------------ block pose layer (visual only) */
// Arm targets per weapon class: shoulder pitch/roll (sx, sz) and elbow pitch/bend (ex, ez), solved against the real
// rig (up77/test/solve.mjs) for hand points in torso space. Rig signs: sx < 0 raises the arm forward; armL sz > 0 and
// armR sz < 0 swing the arm across the chest; ex < 0 bends the elbow; armL ez > 0 / armR ez < 0 turn the forearm in.
export const POSES = {
  unarmed: { L: [-1.55, .5, -.8, .5], R: [-1.6, -.5, -.5, -.4] },     // forearms crossed in an X in front of the chin
  kunai:   { L: [-1.15, .2, -1.5, .6], R: [-1.5, -.3, -.9, -.4] },    // raised guard, the kunai hand forward
  sword:   { L: [-1.1, .2, -1.5, .4], R: [-.8, -.1, -1.6, -.4] },     // blade across the chest, left hand bracing the flat
  spear:   { L: [-.75, -.2, -1.8, .4], R: [-.65, .1, -1.7, -.4] },    // shaft held level across the body in both hands
};
POSES.staff = POSES.spear;
// weapon direction in torso space (+x = the character's left->right is -x->+x, +y up, +z forward)
export const DIRS = { sword: [-.86, .42, .2], spear: [-.95, .28, .12], staff: [-.96, .22, .1] };
const ST = new WeakMap();
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function classify(m){
  const u = (m.root && m.root.userData) || {}, sr = m.userData_sr;
  if(sr && sr.holder && sr.holder.visible) return { c: "skip" };
  const W = u.eqw; let sp = null, sw = null;
  if(W) for(const id in W){ const s = W[id]; if(!s || !s.R) continue; if(s.R.spear){ if(!sp || id === "heavenspear") sp = s; } else sw = s; }
  if(sw) return { c: "sword", st: sw }; if(sp) return { c: "spear", st: sp };
  const want = (u.g3 && u.g3.want) || [];
  for(const id of want){ const s = String(id);
    if(/staff/.test(s)) return { c: "staff", id: s }; if(/kunai/.test(s)) return { c: "kunai", id: s };
    if(/katana|short|sword|blade/.test(s)) return { c: "sword", id: s }; if(/spear/.test(s)) return { c: "spear", id: s }; }
  return { c: "unarmed" };
}
const JN = [["armL", "sh", "x"], ["armL", "sh", "z"], ["armL", "el", "x"], ["armL", "el", "z"], ["armR", "sh", "x"], ["armR", "sh", "z"], ["armR", "el", "x"], ["armR", "el", "z"]];
function restore(S, P){ // take last frame's overrides back off (only where nobody wrote since)
  const L = S.wr; if(!L) return;
  for(let i = 0; i < JN.length; i++){ const j = JN[i], o = P[j[0]] && P[j[0]][j[1]]; if(!o || L.j[i] === null) continue; if(o.rotation[j[2]] === L.j[i]) o.rotation[j[2]] = L.o[i]; }
  if(L.g && L.g.obj){ const g = L.g.obj; if(g.quaternion.equals(L.g.q1) && g.position.equals(L.g.p1)){ g.quaternion.copy(L.g.q0); g.position.copy(L.g.p0); } }
  S.wr = null;
}
function basisQ(Q, M, V3, dir, hint){
  const y = norm(dir); let x = norm([y[1] * hint[2] - y[2] * hint[1], y[2] * hint[0] - y[0] * hint[2], y[0] * hint[1] - y[1] * hint[0]]);
  const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  return new Q().setFromRotationMatrix(new M().makeBasis(new V3(...x), new V3(...y), new V3(...z)));
}
function longAxis(S, g, V3, Q){ // a hand-held g3 item's long axis in its own space, pointing at the far end
  if(S.ax && S.ax.g === g) return S.ax.q;
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; const v = new V3();
  g.updateWorldMatrix(true, true); const inv = g.matrixWorld.clone().invert();
  g.traverse(o => { if(!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return; const A = o.geometry.attributes.position, M = inv.clone().multiply(o.matrixWorld), step = Math.max(1, Math.floor(A.count / 400));
    for(let i = 0; i < A.count; i += step){ v.fromBufferAttribute(A, i).applyMatrix4(M); for(let k = 0; k < 3; k++){ const c = k ? (k > 1 ? v.z : v.y) : v.x; lo[k] = Math.min(lo[k], c); hi[k] = Math.max(hi[k], c); } } });
  let k = 0; for(let i = 1; i < 3; i++) if(hi[i] - lo[i] > hi[k] - lo[k]) k = i;
  const a = [0, 0, 0]; a[k] = Math.abs(hi[k]) >= Math.abs(lo[k]) ? 1 : -1;
  const q = lo[0] > hi[0] ? new Q() : new Q().setFromUnitVectors(new V3(...a), new V3(0, 1, 0));
  S.ax = { g, q }; return q;
}
function bladeHits(st, P, V3, q, p){ // count blade sample points inside the owner's torso / head / hips boxes
  const B = st.fit && st.fit.box; if(!B) return 0; const e = st.e || {}, L = Number(e.L) || .9, el = P.armR.el, sc = st.bladeG.scale.x || 1;
  const v = new V3(); let n = 0;
  for(const f of [.15, .3, .45, .6, .8, 1]){ v.set(0, L * f * sc, 0).applyQuaternion(q).add(p); el.localToWorld(v);
    for(const k of ["torso", "head", "hips"]){ if(!B[k] || !P[k]) continue; const w = P[k].worldToLocal(v.clone()); if(B[k].containsPoint(w)) n++; } }
  return n;
}
function layer(m, dt, H){
  if(API.off) return;
  const P = m.parts; if(!P || !P.armL || !P.armR || !P.armL.sh || !P.armR.el || !P.torso) return;
  let S = ST.get(P); if(!S){ S = { w: 0, cT: 9, cl: null, wr: null }; ST.set(P, S); }
  const tgt = H && H.state === "block" ? 1 : 0, d = Math.min(.1, Math.max(0, Number(dt) || 0));
  S.w += (tgt - S.w) * (1 - Math.exp(-d / CFG.blendT)); if(tgt && S.w > .999) S.w = 1;
  if(S.w < .002){ S.w = 0; return; }
  S.cT += d; if(S.cT > .25 || !S.cl){ S.cT = 0; S.cl = classify(m); try { const A = globalThis.__slA2, i = A && A.inspect && A.inspect(m); S.lost = !!(i && i.lost); } catch (e) { S.lost = false; } }
  const cl = S.cl; if(cl.c === "skip" || S.lost) return;
  const pose = POSES[cl.c] || POSES.unarmed, w = S.w, wr = { j: new Array(8).fill(null), o: new Array(8).fill(0), g: null };
  for(let i = 0; i < JN.length; i++){
    const j = JN[i], o = P[j[0]][j[1]]; if(!o) continue; const tv = pose[j[0] === "armL" ? "L" : "R"][i % 4];
    const cur = o.rotation[j[2]]; wr.o[i] = cur; o.rotation[j[2]] = cur + (tv - cur) * w; wr.j[i] = o.rotation[j[2]];
  }
  S.wr = wr; stats.poses++;
  // the weapon: hold it across the body in torso space (after the arm moved)
  const dir = DIRS[cl.c]; if(!dir) return;
  const V3 = P.torso.position.constructor, Q = P.torso.quaternion.constructor, M = P.torso.matrixWorld.constructor, el = P.armR.el;
  let g = null, base = null;
  if(cl.st && cl.st.bladeG && cl.st.bladeG.parent === el) g = cl.st.bladeG;
  else if(cl.id){ g = el.children.find(c => c.name === "g3:" + cl.id) || null; if(g) base = longAxis(S, g, V3, Q); }
  if(!g) return;
  P.armR.sh.updateWorldMatrix(true, true);
  const tq = new Q(), eq = new Q(); P.torso.getWorldQuaternion(tq); el.getWorldQuaternion(eq); eq.invert();
  const hint = cl.c === "sword" ? [0, .15, 1] : [0, 1, 0];
  const q0 = g.quaternion.clone(), p0 = g.position.clone();
  const solve = D => { const wq = tq.clone().multiply(basisQ(Q, M, V3, D, hint)); if(base) wq.multiply(base); const lq = eq.clone().multiply(wq); let lp = p0.clone();
    if(cl.st && cl.st.e && cl.st.R && cl.st.fit){ const off = new V3(0, (Number(cl.st.e.g) || 0) * (Number(cl.st.R.hand) || 0), 0).applyQuaternion(lq); lp = new V3(off.x, (Number(cl.st.fit.handY) || 0) + off.y, off.z); }
    return [lq, lp]; };
  let [lq, lp] = solve(dir);
  if(cl.st){ for(let k = 1; k <= 4 && bladeHits(cl.st, P, V3, lq, lp); k++) [lq, lp] = solve([dir[0], dir[1], dir[2] + .25 * k]); }   // keep the blade out of the body
  g.quaternion.copy(q0).slerp(lq, w); g.position.copy(p0).lerp(lp, w);
  wr.g = { obj: g, q0, p0, q1: g.quaternion.clone(), p1: g.position.clone() };
}
export function ensure(m){
  if(!m || m.__slBlkIn || typeof m.animate !== "function" || m.animate.__slBlkW || !m.animate.__a2post) return;   // only around anim.js's post pass
  const f = m.animate;
  const W = function(dt, H){
    const S = m.parts && ST.get(m.parts); if(S) try { restore(S, m.parts); } catch (e) {}
    const prev = m.animate; m.animate = f; m.__slBlkIn = (m.__slBlkIn || 0) + 1;   // inner wrappers (anim.js post pass) see themselves outermost
    let r; try { r = f.apply(this, arguments); } finally { m.__slBlkIn--; if(m.animate === f) m.animate = prev; }
    if(m.animate === W) try { layer(m, dt, H); } catch (e) { stats.errors++; stats.lastErr = String(e && e.message || e); }
    return r;
  };
  W.__slBlkW = 1; W.__a2post = 1; m.animate = W;        // __a2post: anim.js keeps its post pass inside this one
}
let hooked = null;
function hookAnim(){
  const A = globalThis.__slA2; if(!A || A === hooked || typeof A.drive !== "function") return !!A;
  if(A.drive.__slBlk){ hooked = A; return true; }
  const d = A.drive;
  const D = function(m, E, dt, H, parts, body, root){ const r = d.apply(this, arguments); try { ensure(m); } catch (e) {} return r; };
  D.__slBlk = 1; D.__inner = d; A.drive = D; hooked = A; return true;
}
API.ensure = ensure; API.layer = layer; API.restore = restore; API.classify = classify; API.hookAnim = hookAnim; API.POSES = POSES; API.DIRS = DIRS; API.poseState = m => m && m.parts && ST.get(m.parts) || null;

/* ------------------------------------------------------------------ install */
// input safety: a hidden tab or a lost window focus lets go of the guard on touch too (the keyboard already does)
function releaseTouch(){ try { const I = globalThis.SL && globalThis.SL.input; if(I && I.touchHeld) I.touchHeld.block = false; } catch (e) {} }
export function boot(){
  if(globalThis.__slBlk && globalThis.__slBlk.VERSION === VERSION) return globalThis.__slBlk;
  globalThis.__slBlk = API;
  if(globalThis.__slBlkNoBoot) return API;
  try { if(typeof addEventListener === "function"){ addEventListener("blur", releaseTouch); }
    if(globalThis.document && document.addEventListener) document.addEventListener("visibilitychange", () => { if(document.visibilityState !== "visible") releaseTouch(); }); } catch (e) {}
  let n = 0; const tick = () => { hookAnim(); if(++n < 600 && typeof setTimeout === "function") setTimeout(tick, n < 60 ? 250 : 2000); };
  tick();
  return API;
}
export { API };
boot();
