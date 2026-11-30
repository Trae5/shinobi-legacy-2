/* ============================================================
   Shinobi Legacy: Remastered - up107: clan bosses, XP enemies, elites, the frost beast, two weapon drops.
   Original designs and names only (Ricky's pictures are style refs).
     Clan bosses (one fight at a time, seal site + clan gate + phases + ck boss progress):
       - The Vermilion Regent    (rimuru, tier 2 after the Azure Sovereign) . Crimson Throne Rift
       - Varek, Lord of the Hollow Gate (jinwoo) . shadow minions as a phase mechanic . Hollow Gate Ruins
       - Seryth, the Pale Archon (anos) . wields the Solmourn Crescent (rare drop) . Throne of Ash
       - Shuraen, the Ancestral Warlord (uchiha, the eye clan) . Ashen Warlord's Shrine by the Cinder Kilns
     XP enemies (overworld, per region): Crimson Band Ronin, Ember-Tail Skirmisher, Blackcoat Duelist,
       Galehilt Drifter, Nightveil Sentinel, Rimefang (frost beast, the far north)
     Rare elites: Hellhorn Brute, Graveseam Hulk, Crimson Thornknight (also an event commander)
     Legendary: Elder Rimefang, the Frozen Maw (rare in the north at night; mainly for up106 events)
   Registry for other modules (up106 world events / legendary beasts / nemeses): window.SL.b107 and window.SLBestiary.
   Hooks in game.js: __SLb107ix (interact), __SLb107bar (boss bar), __SLb107kill (onEnemyKilled).
   Save: profile.ck.b107 (additive) + the clan boss counters the awakening reads. Off switch: window.__slB107=false
   or localStorage slB107="0" (everything), slB107Mobs="0" (overworld spawns only).
   ============================================================ */
import * as MD from "./b107_models.js?v=up107";
import { B7D } from "./b107_drops.js?v=up107";
const W = typeof window !== "undefined" ? window : globalThis;
export const VER = "up107";
const now = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());
const wall = () => (S.clock ? S.clock() : Date.now());
const hyp = Math.hypot, TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = () => (S.rng ? S.rng() : Math.random());
const pickW = (L) => { let s = 0; for (const x of L) s += x[1]; let r = rnd() * s; for (const x of L) { r -= x[1]; if (r <= 0) return x[0]; } return L.length ? L[L.length - 1][0] : null; };

/* ---------------------------------------------------------------- state */
export const S = {
  booted: false, attached: false, test: false, rng: null, clock: null, prof: null, game: null, frame: 0, lastT: 0, err: 0,
  sites: {}, fight: null, fx: [], teles: [], waves: [], bolts: [], mobs: [], spawnT: 0, packT: -1e9, elderT: -1e9, notified: {},
  stats: { fights: 0, wins: 0, losses: 0, moves: {}, spawned: {}, kills: {}, drops: {}, specials: {} },
};

/* ---------------------------------------------------------------- context helpers */
let _c = null, _cT = -1e9;
export function ctx() { const t = now(); if (!_c || t - _cT > 2000 || S.test) { try { _c = W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { _c = null; } _cT = t; } return _c; }
export const profile = () => (W.SL && W.SL.profile) || null;
export const game = () => (W.SL && W.SL.game) || null;
let _on = true, _onT = -1e9, _mob = true;
export function on() {
  if (W.__slB107 === false) return false;
  const t = now(); if (t - _onT < 1000 && !S.test) return _on; _onT = t;
  try { _on = !(W.localStorage && W.localStorage.getItem("slB107") === "0"); _mob = !(W.localStorage && W.localStorage.getItem("slB107Mobs") === "0"); } catch (e) { _on = true; _mob = true; }
  return _on;
}
export const mobsOn = () => on() && _mob && W.__slB107Mobs !== false;
const T3 = () => { const c = ctx(); return (c && c.T3) || null; };
const bus = () => { const c = ctx(); return (c && c.bus) || null; };
const scene = () => { const g = game(); return (g && g.scene) || null; };
export function ground(x, z) { try { const c = ctx(); if (c && c.groundAt) return c.groundAt(x, z); } catch (e) {} return 0; }
function toast(text, kind) { try { const b = bus(); b && b.emit("toast", { text, kind: kind || "good" }); } catch (e) {} }
function sfx(n) { try { const c = ctx(); c && c.sfx && c.sfx[n] && c.sfx[n](); } catch (e) {} }
function shake(a) { try { const g = game(); g && g.shake && g.shake(a); } catch (e) {} }
function emit(x, y, z, o) { try { const g = game(), T = T3(); if (g && g.fx && g.fx.emit && T) g.fx.emit(new T.Vector3(x, y, z), o); } catch (e) {} }
function lowFx() { try { const s = W.SL; return !!(s && (s.isTouch || (s.settings && s.settings.quality === "low") || s.perfLevel === "low")); } catch (e) { return false; } }
function save() { try { W.__SL2saveProfile && W.__SL2saveProfile(); } catch (e) {} }
function isNight() { try { const g = game(); const t = g && (g.timeOfDay != null ? g.timeOfDay : g.dayT); if (t == null) return false; const h = t > 1 ? t % 24 : t * 24; return h < 5.5 || h > 19.5; } catch (e) { return false; } }

/* ---------------------------------------------------------------- save model: profile.ck.b107 (additive) */
export function blankBoss() { return { won: 0, wins: 0, tries: 0, firstAt: 0, lastWin: 0, best: 0, counted: 0, seen: 0 }; }
export function rec(prof) {
  prof = prof || profile(); if (!prof) return null;
  if (!prof.ck || typeof prof.ck !== "object") prof.ck = {};
  let r = prof.ck.b107; if (!r || typeof r !== "object" || r.v !== 1) r = prof.ck.b107 = { v: 1, bosses: {}, kills: {}, drops: {}, pity: {} };
  for (const k of ["bosses", "kills", "drops", "pity"]) if (!r[k] || typeof r[k] !== "object") r[k] = {};
  return r;
}
export function bossRec(prof, id) { const r = rec(prof); if (!r) return null; let b = r.bosses[id]; if (!b || typeof b !== "object") b = r.bosses[id] = blankBoss(); for (const k in blankBoss()) b[k] = Number(b[k]) || 0; return b; }
const ckOf = (prof, clan) => { if (!prof) return null; if (!prof.ck || typeof prof.ck !== "object") prof.ck = {}; let c = prof.ck[clan]; if (!c || typeof c !== "object") c = prof.ck[clan] = {}; return c; };
export const plLevel = (prof) => Math.max(1, Number((prof || profile() || {}).level) || 1);
const clanName = (id) => { try { const c = ctx(), C = c && c.CLANS; if (id === "uchiha" && c && c.PG && c.PG.eyeClanName) { const n = c.PG.eyeClanName(); if (n) return n; } return (C && C[id] && C[id].name) || id; } catch (e) { return id; } };

/* ---------------------------------------------------------------- weapons: game items + eqm gear */
export const WEAPON_IDS = Object.keys(MD.WEAPONS);
const SELL = { epic: 2500, legendary: 6000 };
export function weaponItem(ITEMS, id) {
  const base = ITEMS && (ITEMS.g3_katana || ITEMS.g3_short), w = MD.WEAPONS[id]; if (!base || !w) return null;
  const o = { ...base, id, name: w.name, rarity: w.rarity, price: 0, sell: SELL[w.rarity] || 2000, icon: w.icon, desc: w.desc, bonus: { ...w.bonus }, b107: 1 };
  if (w.crit) o.crit = w.crit; else delete o.crit; delete o.g3; return o;
}
let _gearDone = false, _gearTry = 0;
export function registerWeapons(c) {
  c = c || ctx(); const I = c && c.ITEMS; let ok = false;
  if (I && (I.g3_katana || I.g3_short)) { for (const id of WEAPON_IDS) if (!I[id] || !I[id].b107) { const o = weaponItem(I, id); if (o) I[id] = o; } ok = true; }
  if (!_gearDone && _gearTry++ < 30) {
    try { if (W.__SLg3dExt) for (const id of WEAPON_IDS) W.__SLg3dExt(id); } catch (e) {}
    try { const G = W.SLgear; if (G && G.eqm) G.eqm().then((E) => { if (E && E.ext) { for (const id of WEAPON_IDS) { const w = MD.WEAPONS[id]; E.ext(id, (lod) => w.build(lod), w.reg, MD.WPAL); } _gearDone = !!W.__SLg3dExt; } }).catch(() => {}); } catch (e) {}
  }
  return ok;
}

/* ---------------------------------------------------------------- shared FX */
const GEO = {};
function geo(k, mk) { const T = T3(); if (!GEO[k] || GEO[k].T !== T) GEO[k] = { g: mk(T), T }; return GEO[k].g; }
function glowM(T, c, op, side) { const m = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op == null ? .8 : op, blending: T.AdditiveBlending, depthWrite: false, side: side || T.FrontSide }); m.userData.b107 = 1; return m; }
function plainM(T, c, op, side) { const m = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op == null ? .8 : op, depthWrite: false, side: side || T.FrontSide }); m.userData.b107 = 1; return m; }
function toonM(T, c) { const m = new T.MeshToonMaterial({ color: c }); m.userData.b107 = 1; return m; }
function mesh(T, g, m, p, x, y, z) { const o = new T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); if (p) p.add(o); return o; }
function freeTree(o) { if (!o) return; try { o.parent && o.parent.remove(o); o.traverse && o.traverse((m) => { if (m.material && m.material.userData && m.material.userData.b107 && !m.material.userData.keep) m.material.dispose(); if (m.geometry && m.geometry.userData && m.geometry.userData.b107own) m.geometry.dispose(); }); } catch (e) {} }
function fxAdd(o, life, upd) { const sc = scene(); if (!o) return null; if (sc) sc.add(o); const f = { o, life, t: 0, upd }; S.fx.push(f); return f; }
function fxStep(dt) { for (let i = S.fx.length - 1; i >= 0; i--) { const f = S.fx[i]; f.t += dt; try { f.upd && f.upd(f.o, f.t, dt); } catch (e) {} if (f.t >= f.life) { freeTree(f.o); S.fx.splice(i, 1); } } }
function ringFx(x, z, r0, r1, col, life, op) {
  const T = T3(); if (!T || !scene()) return null; const m = new T.Mesh(geo("ringU", (T) => new T.RingGeometry(.86, 1, 48)), glowM(T, col, op == null ? .8 : op, T.DoubleSide));
  m.rotation.x = -Math.PI / 2; m.position.set(x, ground(x, z) + .1, z); m.scale.setScalar(r0);
  return fxAdd(m, life, (o, t) => { const k = t / life; o.scale.setScalar(r0 + (r1 - r0) * k); o.material.opacity = (op == null ? .8 : op) * (1 - k); });
}
function wedgeFx(e, r, ang, delay, col) {
  const T = T3(); if (!T || !scene()) return null;
  const g = new T.CircleGeometry(r, 18, -ang / 2, ang); g.userData.b107own = 1;
  const m = new T.Mesh(g, plainM(T, col, .45, T.DoubleSide)); m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.PI / 2;
  const h = new T.Group(); h.add(m); h.position.set(e.pos.x, ground(e.pos.x, e.pos.z) + .09, e.pos.z); h.rotation.y = e.yaw;
  return fxAdd(h, delay, (o, t) => { m.material.opacity = .25 + .45 * (t / delay); });
}

/* ---------------------------------------------------------------- damage + hazards (global: used by bosses and mobs) */
export function hurt(dmg, from, kind, knock) {
  const g = game(), pl = g && g.player; if (!pl || pl.dead) return false; dmg = Math.max(1, dmg);
  const src = from && from.pos ? from : { pos: from || pl.pos, team: "enemy" }; const hp0 = pl.hp;
  try { const c = ctx(); if (c && c.applyHit) c.applyHit(g, pl, { dmg, from: src, kind: kind || "jutsu", knock: knock == null ? 5 : knock }); else pl.hp = Math.max(0, (pl.hp || 0) - dmg); } catch (e) { pl.hp = Math.max(0, (pl.hp || 0) - dmg); }
  const F = S.fight; if (F) { F.hits++; F.dealt += Math.max(0, hp0 - pl.hp); }
  return true;
}
export function tele(x, z, r, delay, dmg, col, opt) {
  opt = opt || {}; const T = T3(); let m = null, fill = null;
  if (T && scene()) {
    m = new T.Mesh(geo("teleRing", (T) => new T.RingGeometry(.9, 1, 40)), glowM(T, col, .85, T.DoubleSide)); m.rotation.x = -Math.PI / 2; m.position.set(x, ground(x, z) + .1, z); m.scale.setScalar(r);
    fill = new T.Mesh(geo("teleFill", (T) => new T.CircleGeometry(1, 32)), plainM(T, col, .22, T.DoubleSide)); fill.position.z = .01; fill.scale.setScalar(.05); m.add(fill); scene().add(m);
  }
  const t = { x, z, r, t: 0, delay, dmg, col, m, fill, cb: opt.cb || null, owner: opt.owner || null, kind: opt.kind || "pool", stun: opt.stun || 0 };
  S.teles.push(t); return t;
}
function teleStep(dt, pl) {
  for (let i = S.teles.length - 1; i >= 0; i--) {
    const t = S.teles[i]; t.t += dt; const k = clamp(t.t / t.delay, 0, 1);
    if (t.owner && t.owner.dead && !t.owner.b107boss) { if (t.m) freeTree(t.m); S.teles.splice(i, 1); continue; }
    if (t.m) { t.m.material.opacity = .45 + .45 * Math.abs(Math.sin(t.t * 10)); if (t.fill) t.fill.scale.setScalar(Math.max(.05, k)); }
    if (t.t >= t.delay) {
      const inside = pl && !pl.dead && hyp(pl.pos.x - t.x, pl.pos.z - t.z) < t.r && (pl.pos.y - ground(t.x, t.z)) < 2.2;
      if (inside) { hurt(t.dmg, { x: t.x, y: pl.pos.y, z: t.z }, "jutsu", 6); if (t.stun) try { pl.stunT = Math.max(pl.stunT || 0, t.stun); } catch (e) {} }
      emit(t.x, ground(t.x, t.z) + .4, t.z, { n: lowFx() ? 8 : 16, color: t.col, color2: 0xffffff, speed: 5, up: 3, life: .6, size: .6 });
      ringFx(t.x, t.z, t.r * .4, t.r * 1.2, t.col, .35, .7);
      try { t.cb && t.cb(inside); } catch (e) {}
      if (t.m) freeTree(t.m); S.teles.splice(i, 1);
    }
  }
}
function spawnWave(e, col, dmg, v, max) {
  const T = T3(); const w = { x: e.pos.x, z: e.pos.z, r: 1, v: v || 10, max: max || 18, hit: false, dmg, m: null, owner: e };
  if (T && scene()) { w.m = new T.Mesh(geo("waveRing", (T) => new T.RingGeometry(.88, 1, 64)), glowM(T, col, .75, T.DoubleSide)); w.m.rotation.x = -Math.PI / 2; w.m.position.set(w.x, ground(w.x, w.z) + .25, w.z); scene().add(w.m); }
  S.waves.push(w); return w;
}
const airborne = (pl) => { const gy = ground(pl.pos.x, pl.pos.z); return (pl.pos.y - gy) > .55 || pl.grounded === false; };
function waveStep(dt, pl) {
  for (let i = S.waves.length - 1; i >= 0; i--) {
    const w = S.waves[i]; w.r += w.v * dt;
    if (w.m) { w.m.scale.setScalar(w.r); w.m.material.opacity = .75 * (1 - w.r / w.max) + .15; }
    if (!w.hit && pl && !pl.dead) { const d = hyp(pl.pos.x - w.x, pl.pos.z - w.z); if (Math.abs(d - w.r) < .9 && !airborne(pl)) { w.hit = true; hurt(w.dmg, { x: w.x, y: pl.pos.y, z: w.z }, "jutsu", 9); } }
    if (w.r >= w.max) { if (w.m) freeTree(w.m); S.waves.splice(i, 1); }
  }
}
/* one bolt per volley can hit: a fan or a ring is a dodge test, never a shotgun */
export function volley() { return { hit: false }; }
function fireBolt(e, ang, dmg, col, speed, from, vol, life) {
  const c = ctx(), g = game(), T = T3(), pl = g && g.player; if (!g || !T) return null;
  const ox = from ? from.x : e.pos.x + Math.sin(ang) * .8, oz = from ? from.z : e.pos.z + Math.cos(ang) * .8, oy = (from ? ground(ox, oz) : e.pos.y) + 1.15;
  const vel = new T.Vector3(Math.sin(ang) * speed, 0, Math.cos(ang) * speed);
  const mb = new T.Mesh(geo("bolt", (T) => new T.SphereGeometry(.3, 10, 8)), glowM(T, col, .9)); life = life || 1.6;
  if (c && c.spawnProjectile) {
    try {
      const onHit = vol ? (s, a) => { if (vol.hit || a !== pl) return; vol.hit = true; try { c.applyHit(g, a, { dmg, from: e, knock: 6, kind: "proj" }); } catch (x) {} } : undefined;
      const pr = c.spawnProjectile(g, { pos: new T.Vector3(ox, oy, oz), vel, team: "enemy", dmg, radius: .5, life, mesh: mb, from: e, knock: 6, onHit });
      S.bolts.push({ pr, t: 0, life: life + .2, game: true }); return pr;
    } catch (x) {}
  }
  const b = { pos: { x: ox, y: oy, z: oz }, vel: { x: vel.x, z: vel.z }, t: 0, life, dmg, m: mb, game: false, vol };
  mb.position.set(ox, oy, oz); scene() && scene().add(mb); S.bolts.push(b); return b;
}
function boltStep(dt, pl) {
  for (let i = S.bolts.length - 1; i >= 0; i--) {
    const b = S.bolts[i]; b.t += dt;
    if (b.game) { if (b.t > b.life) S.bolts.splice(i, 1); continue; }
    b.pos.x += b.vel.x * dt; b.pos.z += b.vel.z * dt; b.m && b.m.position.set(b.pos.x, b.pos.y, b.pos.z);
    if (pl && !pl.dead && hyp(pl.pos.x - b.pos.x, pl.pos.z - b.pos.z) < .9 && Math.abs(pl.pos.y + 1 - b.pos.y) < 1.6) { if (!(b.vol && b.vol.hit)) { if (b.vol) b.vol.hit = true; hurt(b.dmg, { x: b.pos.x, y: b.pos.y, z: b.pos.z }, "proj", 5); } b.t = b.life; }
    if (b.t >= b.life) { try { b.m && b.m.parent && b.m.parent.remove(b.m); } catch (x) {} S.bolts.splice(i, 1); }
  }
}
export function hazardStep(dt) { const g = game(), pl = g && g.player; fxStep(dt); teleStep(dt, pl); boltStep(dt, pl); waveStep(dt, pl); }
function hazardsClear(owner) {
  for (let i = S.teles.length - 1; i >= 0; i--) { const t = S.teles[i]; if (!owner || t.owner === owner) { if (t.m) freeTree(t.m); S.teles.splice(i, 1); } }
  for (let i = S.waves.length - 1; i >= 0; i--) { const w = S.waves[i]; if (!owner || w.owner === owner) { if (w.m) freeTree(w.m); S.waves.splice(i, 1); } }
  if (!owner) { for (const b of S.bolts) { try { if (!b.game && b.m && b.m.parent) b.m.parent.remove(b.m); } catch (x) {} } S.bolts.length = 0; for (const f of S.fx) freeTree(f.o); S.fx.length = 0; }
}

/* ---------------------------------------------------------------- the move kit (shared by bosses and mobs) */
// A = actor: { e, col: [main, accent], dmg(k) -> number, F (boss fight) or null, clampTo(p) }
function pose(e, state, t) { if (e.state !== state) { e.state = state; e.hitDone = false; } if (t != null) e.t = t; }
const facing = (e, pl, k) => { const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z, d = hyp(dx, dz) || 1; return (dx * fx + dz * fz) / d > (k == null ? .35 : k); };
const dist = (a, b) => hyp(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
const say = (A, text, color) => { if (A.F) showSay(A.F, text, color); };
export const MOVE = {
  /* melee combo with a cone telegraph; blinks next to you first when far (blink: true) */
  combo: { init(B, pl, A) { const p = B.p; B.i = 0; B.stage = p.blink && dist(A.e, pl) > p.reach + 1.5 ? "vanish" : "combo"; if (B.stage === "vanish") { emit(A.e.pos.x, A.e.pos.y + 1, A.e.pos.z, { n: 24, color: A.col[1], color2: 0x101018, speed: 4, life: .5, size: .7 }); sfx("poof"); } },
    run(B, dt, pl, A) {
      const e = A.e, p = B.p;
      if (B.stage === "vanish") { pose(e, "dodge", B.t); if (e.model) e.model.root.visible = B.t < .2; if (B.t >= .4) { const a = (pl.yaw != null ? pl.yaw : 0) + Math.PI * (rnd() < .5 ? 1 : .5), to = { x: pl.pos.x + Math.sin(a) * 2.4, z: pl.pos.z + Math.cos(a) * 2.4 }; A.clampTo && A.clampTo(to); e.pos.x = to.x; e.pos.z = to.z; e.yaw = Math.atan2(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z); if (e.model) e.model.root.visible = true; emit(e.pos.x, e.pos.y + 1, e.pos.z, { n: 26, color: A.col[0], color2: 0x101018, speed: 5, life: .5, size: .7 }); B.stage = "combo"; B.t = 0; } return false; }
      if (B.i >= p.n) return true;
      if (!B.wOn) { B.wOn = 1; e.faceTo(pl.pos.x, pl.pos.z, 1); wedgeFx(e, p.reach, p.ang, p.tele, A.col[1]); B.wT = 0; }
      B.wT += dt;
      if (B.hit && B.wT < p.tele + .15 && p.lunge) A.mv = { x: Math.sin(e.yaw) * p.lunge, z: Math.cos(e.yaw) * p.lunge };
      if (B.wT < p.tele) { pose(e, "heavy", Math.min(.29, B.wT)); e.faceTo(pl.pos.x, pl.pos.z, dt * 2.5); return false; }
      if (!B.hit) { B.hit = 1; pose(e, B.i % 2 ? "light2" : "light1", 0); sfx("swing"); if (dist(e, pl) < p.reach + 1 && facing(e, pl, Math.cos(p.ang / 2 + .25))) hurt(A.dmg(p.k), e, "melee", 7); emit(e.pos.x + Math.sin(e.yaw) * 1.6, e.pos.y + 1.1, e.pos.z + Math.cos(e.yaw) * 1.6, { n: 12, color: A.col[0], color2: A.col[1], speed: 6, life: .3, size: .5 }); return false; }
      if (B.wT > p.tele + .2) { B.i++; B.wOn = 0; B.hit = 0; }
      return false;
    } },
  /* circles on the ground that fill up, then hit (at: player | ring | scatter | self) */
  pools: { init(B, pl, A) { B.done = 0; if (B.p.say) say(A, B.p.say, B.p.sayC); }, run(B, dt, pl, A) {
    const e = A.e, p = B.p; pose(e, "cast", B.t); e.faceTo(pl.pos.x, pl.pos.z, dt * 3);
    if (B.t > (p.wind || .3) && !B.done) {
      B.done = 1; const cx = p.at === "self" ? e.pos.x : pl.pos.x, cz = p.at === "self" ? e.pos.z : pl.pos.z;
      for (let i = 0; i < p.n; i++) { let x = cx, z = cz; if (p.at === "ring" || p.at === "self") { const a = i / p.n * TAU + rnd() * .3, r = (p.rad || 4) * (p.at === "self" && i === 0 ? 0 : 1); x += Math.cos(a) * r; z += Math.sin(a) * r; } else if (i > 0) { const a = rnd() * TAU, r = 2.5 + rnd() * (p.spread || 3); x += Math.cos(a) * r; z += Math.sin(a) * r; } const q = { x, z }; A.clampTo && A.clampTo(q); tele(q.x, q.z, p.r, p.delay + i * (p.gap || 0), A.dmg(p.k), i % 2 ? A.col[1] : A.col[0], { owner: e, stun: p.stun || 0 }); }
      sfx(p.sfx || "spiral");
    }
    return B.t > (p.wind || .3) + (p.hold || 1);
  } },
  /* pillars along a line toward you (cross: true adds the perpendicular line through you) */
  line: { init(B, pl, A) { if (B.p.say) say(A, B.p.say, B.p.sayC); }, run(B, dt, pl, A) {
    const e = A.e, p = B.p; pose(e, "cast", B.t); e.faceTo(pl.pos.x, pl.pos.z, dt * 3);
    if (B.t > (p.wind || .4) && !B.done) {
      B.done = 1; const a = Math.atan2(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z), dirs = p.cross ? [[a, e.pos.x, e.pos.z], [a + Math.PI / 2, pl.pos.x - Math.sin(a + Math.PI / 2) * p.len / 2, pl.pos.z - Math.cos(a + Math.PI / 2) * p.len / 2]] : [[a, e.pos.x, e.pos.z]];
      for (const [ang, ox, oz] of dirs) for (let i = 1; i * p.step <= p.len; i++) { const q = { x: ox + Math.sin(ang) * i * p.step, z: oz + Math.cos(ang) * i * p.step }; A.clampTo && A.clampTo(q); tele(q.x, q.z, p.r, p.delay + i * (p.gap || .06), A.dmg(p.k), A.col[i % 2], { owner: e }); }
      sfx("fire");
    }
    return B.t > (p.wind || .4) + (p.hold || .8);
  } },
  /* ground ring waves (jump over them) */
  wave: { init(B, pl, A) { if (B.p.say) say(A, B.p.say, B.p.sayC); }, run(B, dt, pl, A) {
    const e = A.e, p = B.p, wind = p.wind || .85;
    if (B.t < wind) { pose(e, "heavy", Math.min(.29, B.t)); if (!B.tel) B.tel = ringFx(e.pos.x, e.pos.z, 3, 1.2, A.col[0], wind, .9); return false; }
    const n = p.n || 1; B.k = B.k || 0;
    while (B.k < n && B.t >= wind + B.k * .85) { B.k++; pose(e, "heavy", .32); sfx("boom"); shake(.35); spawnWave(e, A.col[B.k % 2], A.dmg(p.k), p.v || 10, p.max || 18); }
    return B.t > wind + (n - 1) * .85 + .5;
  } },
  /* a fan (or a ring) of bolts */
  volley: { init(B, pl, A) { if (B.p.say) say(A, B.p.say, B.p.sayC); }, run(B, dt, pl, A) {
    const e = A.e, p = B.p, wind = p.wind || .7;
    if (B.t < wind) { pose(e, "cast", B.t); e.faceTo(pl.pos.x, pl.pos.z, dt * 4); return false; }
    const reps = p.reps || 1; B.k = B.k || 0;
    while (B.k < reps && B.t >= wind + B.k * .35) {
      B.k++; pose(e, "throw", 0); const base = Math.atan2(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z), vol = volley();
      for (let i = 0; i < p.n; i++) { const a = p.ring ? i / p.n * TAU + B.k * .2 : base + (i - (p.n - 1) / 2) * (p.spread / Math.max(1, (p.n - 1) / 2)); fireBolt(e, a, A.dmg(p.k), A.col[i % 2], p.speed || 16, null, vol); }
      sfx("fire");
    }
    return B.t > wind + (reps - 1) * .35 + .3;
  } },
  /* a big blast around the actor: get out of the circle */
  nova: { init(B, pl, A) { const p = B.p; if (p.say) say(A, p.say, p.sayC); tele(A.e.pos.x, A.e.pos.z, p.r, p.wind, A.dmg(p.k), A.col[0], { owner: A.e, kind: "nova" }); }, run(B, dt, pl, A) { pose(A.e, B.t < B.p.wind ? "cast" : "heavy", B.t < B.p.wind ? B.t : .32); if (B.t >= B.p.wind && !B.boom) { B.boom = 1; shake(.6); sfx("heavy"); } return B.t > B.p.wind + .4; } },
  /* pull toward the actor, then a hit at the core (heal: the boss heals on a hit) */
  vortex: { init(B, pl, A) {
    const T = T3(), p = B.p, e = A.e; B.x = e.pos.x; B.z = e.pos.z; if (p.say) say(A, p.say, p.sayC);
    if (T && scene()) { const G = new T.Group(); G.position.set(B.x, ground(B.x, B.z) + .12, B.z); const disk = mesh(T, geo("vDisk", (T) => new T.CircleGeometry(1, 40)), plainM(T, 0x120a1a, .35, T.DoubleSide), G); disk.rotation.x = -Math.PI / 2; disk.scale.setScalar(p.R); const core = mesh(T, geo("vCore", (T) => new T.RingGeometry(.8, 1, 32)), glowM(T, A.col[0], .85, T.DoubleSide), G); core.rotation.x = -Math.PI / 2; core.scale.setScalar(p.core); const edge = mesh(T, geo("vEdge", (T) => new T.RingGeometry(.95, 1, 48)), glowM(T, A.col[1], .7, T.DoubleSide), G); edge.rotation.x = -Math.PI / 2; edge.scale.setScalar(p.R); fxAdd(G, p.dur + .4, (o, t) => { o.rotation.y = -t * 3; core.material.opacity = .5 + .45 * Math.abs(Math.sin(t * 12)); }); }
    sfx("wind");
  }, run(B, dt, pl, A) {
    const p = B.p, e = A.e; pose(e, "cast", B.t); e.faceTo(pl.pos.x, pl.pos.z, dt * 3);
    if (B.t < p.dur) { const dx = B.x - pl.pos.x, dz = B.z - pl.pos.z, d = hyp(dx, dz); if (!pl.dead && d < p.R && d > .4) { const k = p.pull * (.6 + .4 * (1 - d / p.R)) * dt; pl.pos.x += dx / d * Math.min(k, d - .3); pl.pos.z += dz / d * Math.min(k, d - .3); } return false; }
    if (!B.bit) { B.bit = 1; pose(e, "heavy", .32); shake(.5); sfx("heavy"); const hp0 = pl.hp; if (!pl.dead && hyp(pl.pos.x - B.x, pl.pos.z - B.z) < p.core) { hurt(A.dmg(p.k), { x: B.x, y: pl.pos.y, z: B.z }, "jutsu", 10); if (p.heal && pl.hp < hp0) { const h = Math.round(e.maxHp * p.heal); e.hp = Math.min(e.maxHp, e.hp + h); say(A, "+" + h, "#ff9aa8"); } } ringFx(B.x, B.z, p.core, p.core * 2.4, A.col[0], .4, .9); }
    return B.t > p.dur + .35;
  } },
  /* the warlord's gaze: an eye opens over the boss; look away (face away / keep moving away) or be struck and stunned */
  gaze: { init(B, pl, A) {
    const T = T3(), p = B.p; if (p.say) say(A, p.say, p.sayC); toast("\ud83d\udc41 The Ancestral Gaze opens: turn away from Shuraen!", "warn");
    if (T && A.e.model && A.e.model.root) { const o = new T.Group(); const r = mesh(T, geo("gzR", (T) => new T.TorusGeometry(.42, .05, 6, 24)), glowM(T, 0xff2a2a, .9), o); const pupil = mesh(T, geo("gzP", (T) => new T.SphereGeometry(.16, 10, 8)), glowM(T, 0x220000, .95), o); for (let i = 0; i < 3; i++) mesh(T, geo("gzT", (T) => new T.SphereGeometry(.07, 8, 6)), glowM(T, 0x220000, .95), o, Math.cos(i / 3 * TAU) * .28, Math.sin(i / 3 * TAU) * .28, 0); o.position.y = 3.3; A.e.model.root.add(o); B.eye = o; }
  }, run(B, dt, pl, A) {
    const p = B.p, e = A.e; pose(e, "cast", B.t); e.faceTo(pl.pos.x, pl.pos.z, dt * 4);
    if (B.eye) { B.eye.rotation.z = B.t * 3; B.eye.scale.setScalar(.5 + .5 * clamp(B.t / p.wind, 0, 1)); try { const g = game(); g && g.camera && B.eye.quaternion.copy(g.camera.quaternion); } catch (x) {} }
    if (B.t >= p.wind && !B.done) {
      B.done = 1; const pyaw = pl.yaw != null ? pl.yaw : 0, fx = Math.sin(pyaw), fz = Math.cos(pyaw), dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z, d = hyp(dx, dz) || 1, looking = (dx * fx + dz * fz) / d > .2;
      if (looking && d < p.range && !pl.dead) { hurt(A.dmg(p.k), e, "jutsu", 2); try { pl.stunT = Math.max(pl.stunT || 0, p.stun); } catch (x) {} say(A, "Caught in the Gaze", "#ff6a6a"); } else say(A, "Gaze evaded", "#ffd0d0");
      B.stat = looking ? "hit" : "dodged"; freeTree(B.eye); B.eye = null; emit(e.pos.x, e.pos.y + 3.2, e.pos.z, { n: 30, color: 0xff2a2a, color2: 0x220000, speed: 6, life: .6, size: .8 });
    }
    return B.t > p.wind + .4;
  }, end(B) { if (B.eye) freeTree(B.eye); } },
  /* a straight charge along a telegraphed lane */
  charge: { init(B, pl, A) {
    const e = A.e, p = B.p; B.a = Math.atan2(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z); e.yaw = B.a; B.hit = 0; if (p.say) say(A, p.say, p.sayC);
    const T = T3(); if (T && scene()) { const g = geo("lane", (T) => new T.PlaneGeometry(1, 1)), m = new T.Mesh(g, plainM(T, A.col[1], .4, T.DoubleSide)); m.rotation.x = -Math.PI / 2; const h = new T.Group(); h.add(m); m.scale.set(p.width, p.dist, 1); m.position.z = p.dist / 2; m.rotation.z = 0; h.position.set(e.pos.x, ground(e.pos.x, e.pos.z) + .08, e.pos.z); h.rotation.y = B.a; const m2 = m; m2.rotation.set(-Math.PI / 2, 0, 0); fxAdd(h, p.wind, (o, t) => { m.material.opacity = .2 + .45 * t / p.wind; }); }
  }, run(B, dt, pl, A) {
    const e = A.e, p = B.p;
    if (B.t < p.wind) { pose(e, "heavy", Math.min(.29, B.t)); e.yaw = B.a; return false; }
    const run = p.dist / (p.time || .45); if (B.t < p.wind + (p.time || .45)) { pose(e, "dodge", B.t); A.mv = { x: Math.sin(B.a) * run, z: Math.cos(B.a) * run };
      if (!B.hit && dist(e, pl) < p.width / 2 + .9) { B.hit = 1; hurt(A.dmg(p.k), e, "melee", 12); } return false; }
    if (!B.end) { B.end = 1; shake(.3); emit(e.pos.x, e.pos.y + .4, e.pos.z, { n: 18, color: A.col[0], color2: A.col[1], speed: 5, up: 2, life: .5, size: .7 }); }
    return B.t > p.wind + (p.time || .45) + .3;
  } },
  /* a cone breath (frost) */
  breath: { init(B, pl, A) { B.done = 0; if (B.p.say) say(A, B.p.say, B.p.sayC); }, run(B, dt, pl, A) {
    const e = A.e, p = B.p; if (!B.w) { B.w = 1; e.faceTo(pl.pos.x, pl.pos.z, 1); wedgeFx(e, p.range, p.ang, p.wind, A.col[0]); }
    if (B.t < p.wind) { pose(e, "cast", B.t); return false; }
    if (!B.done) { B.done = 1; pose(e, "heavy", .32); sfx("wind"); if (dist(e, pl) < p.range && facing(e, pl, Math.cos(p.ang / 2))) { hurt(A.dmg(p.k), e, "jutsu", 4); if (p.slow) try { pl.slowT = Math.max(pl.slowT || 0, p.slow); } catch (x) {} }
      for (let i = 0; i < (lowFx() ? 6 : 14); i++) { const a = e.yaw + (rnd() - .5) * p.ang, r = rnd() * p.range; emit(e.pos.x + Math.sin(a) * r, e.pos.y + 1, e.pos.z + Math.cos(a) * r, { n: 2, color: A.col[0], color2: 0xffffff, speed: 2, life: .5, size: .6 }); } }
    return B.t > p.wind + .4;
  } },
};

/* ---------------------------------------------------------------- clan bosses */
const MIN = 60 * 1000;
export const BOSSES = {
  regent: {
    id: "regent", design: "regent", clan: "rimuru", name: "The Vermilion Regent", title: "Crimson Demon Lord \u00b7 Crimson Throne Rift", siteName: "Crimson Throne Rift", icon: "\ud83d\udd25",
    site: ["rimuru", 50, 200], R: 28, col: [0xff4a1a, 0xffc24a], tag: "#ff9a6a", lvlMin: 32, hpMul: 12, dmgMul: 1.35, phases: [.5], gcd: [3.2, 2.4],
    cap: { kind: "ck", clan: "rimuru", n: 3, shared: "Azure Sovereign" },
    first: { ryo: 2200, xp: 5000, cxp: 400, ep: 600, title: "Bane of the Vermilion Throne", items: [["chakraore", 4], ["healpill", 3]] }, again: { ryo: 300, xp: 800, ep: 80, cd: 20 * MIN },
    lines: { intro: "\u201cYou cleared out the Sovereign's pools? Then kneel at my throne instead.\u201d", phase: "\u201cEnough courtesy. Burn.\u201d", win: "\u201cHeh... the crown was getting heavy anyway.\u201d", lose: "The Vermilion Regent returns to his throne.", left: "The Vermilion Regent loses interest." },
    gateText: "Defeat the Azure Sovereign first: the Regent only answers a proven Predator.",
    moves: [
      { id: "edict", name: "Regent's Edict", m: "combo", w: (d) => (d < 8 ? 3 : 1.5), p: (ph) => ({ n: ph > 1 ? 4 : 3, reach: 3.6, ang: Math.PI * .65, tele: ph > 1 ? .42 : .55, k: .095, blink: true, lunge: 11 }), rec: [1.5, 1.1] },
      { id: "pillars", name: "Hellfire Pillars", m: "line", w: (d) => (d > 5 ? 2.2 : 1), p: (ph) => ({ len: 18, step: 2.4, r: 1.6, delay: .8, k: .12, cross: ph > 1, say: "Hellfire Pillars", sayC: "#ff9a5a" }), rec: [1.2, 1] },
      { id: "crown", name: "Crown of Ruin", m: "volley", w: () => 1.8, p: (ph) => ({ n: ph > 1 ? 10 : 8, ring: true, reps: ph > 1 ? 2 : 1, k: .08, speed: 14, say: "Crown of Ruin", sayC: "#ffd27a" }), rec: [1.1, .9] },
      { id: "ember", name: "Ember Ring", m: "wave", w: (d) => (d < 12 ? 2 : 1), p: (ph) => ({ n: ph > 1 ? 2 : 1, k: .13, v: 10.5 }), rec: [1.1, .9] },
      { id: "claim", name: "Abyss Claim", m: "vortex", ph: 2, w: (d) => (d < 14 ? 2.2 : .6), p: () => ({ R: 11, core: 3, pull: 5.4, dur: 2, k: .2, heal: .025, say: "Abyss Claim", sayC: "#ff6a4a" }), rec: [1.7, 1.3] },
      { id: "rain", name: "Apocalypse Rain", m: "pools", ph: 2, w: () => 2.2, p: () => ({ n: 8, r: 2.3, delay: .9, gap: .14, spread: 4, k: .1, wind: .5, hold: 1.6, say: "Apocalypse Rain", sayC: "#ff6a4a" }), rec: [1.3, 1.1] },
    ],
  },
  varek: {
    id: "varek", design: "varek", clan: "jinwoo", name: "Varek, Lord of the Hollow Gate", title: "Shadow Sovereign \u00b7 Hollow Gate Ruins", siteName: "The Hollow Gate", icon: "\ud83c\udf11",
    site: ["jinwoo", -85, -52], R: 30, col: [0x6a5cff, 0x9fb4ff], tag: "#b8a8ff", lvlMin: 22, hpMul: 10, dmgMul: 1.25, phases: [.66, .33], gcd: [3.1, 2.6, 2.2],
    cap: { kind: "ck", clan: "jinwoo", n: 2 },
    first: { ryo: 1600, xp: 3800, cxp: 320, title: "Gatebreaker", items: [["chakraore", 3], ["healpill", 3]] }, again: { ryo: 250, xp: 650, cd: 20 * MIN },
    lines: { intro: "\u201cAnother hunter at my gate. Rise.\u201d", phase: "\u201cArise.\u201d", win: "\u201cSo the gate closes on me... remember this shadow.\u201d", lose: "Varek's shadows sink back into the Hollow Gate.", left: "The Hollow Gate closes behind Varek." },
    moves: [
      { id: "rend", name: "Shadow Rend", m: "combo", w: (d) => (d < 8 ? 3 : 1.8), p: (ph) => ({ n: ph > 2 ? 4 : 3, reach: 3, ang: Math.PI * .55, tele: ph > 1 ? .4 : .5, k: .09, blink: true, lunge: 13 }), rec: [1.4, 1.1, .9] },
      { id: "collapse", name: "Gate Collapse", m: "pools", w: () => 2, p: (ph) => ({ n: ph > 1 ? 6 : 4, r: 2.2, delay: .9, gap: .15, spread: 3.5, k: .11, wind: .4, hold: 1.4, say: "Gate Collapse", sayC: "#b8a8ff" }), rec: [1.2, 1, .9] },
      { id: "umbral", name: "Umbral Volley", m: "volley", w: (d) => (d > 5 ? 2.2 : 1), p: (ph) => ({ n: ph > 1 ? 5 : 3, spread: .5, k: .085, speed: 16, wind: .8, reps: ph > 2 ? 2 : 1 }), rec: [1, .9, .8] },
      { id: "dominion", name: "Monarch's Dominion", m: "vortex", ph: 3, w: (d) => (d < 14 ? 2.2 : .6), p: () => ({ R: 12, core: 3.2, pull: 5.6, dur: 2, k: .2, say: "Monarch's Dominion", sayC: "#d0c0ff" }), rec: [1.6, 1.6, 1.3] },
    ],
    // the phase mechanic: at 66% and 33% he raises a veil and calls shadow soldiers; break them to break the veil
    onPhase(F, n) { summonShades(F, n === 2 ? 3 : 4); },
  },
  seryth: {
    id: "seryth", design: "seryth", clan: "anos", name: "Seryth, the Pale Archon", title: "Archon of the Throne of Ash", siteName: "Archon's Dais", icon: "\ud83c\udf19",
    site: ["anos", 191, 48], R: 28, col: [0x7ac8ff, 0xffd56a], tag: "#bfe8ff", lvlMin: 30, hpMul: 12, dmgMul: 1.35, phases: [.5], gcd: [3.3, 2.5],
    cap: { kind: "ck", clan: "anos", n: 3 },
    first: { ryo: 2200, xp: 5000, cxp: 400, title: "Archon's Equal", items: [["chakraore", 4], ["healpill", 3]] }, again: { ryo: 300, xp: 800, cd: 20 * MIN },
    drop: { id: "sw_solmourn", first: .35, again: .2, pity: 4 },
    lines: { intro: "\u201cThe Demon King's throne has a keeper. Show me your law.\u201d", phase: "\u201cThen hear the Pale Decree.\u201d", win: "\u201cYour law... outweighs mine. Take the Crescent, if it accepts you.\u201d", lose: "Seryth returns to her dais.", left: "Seryth lowers the Crescent and turns away." },
    moves: [
      { id: "verdict", name: "Crescent Verdict", m: "combo", w: (d) => (d < 8 ? 3 : 1.4), p: (ph) => ({ n: ph > 1 ? 3 : 2, reach: 4.4, ang: Math.PI * .9, tele: ph > 1 ? .5 : .62, k: .12, blink: ph > 1, lunge: 8 }), rec: [1.6, 1.2] },
      { id: "ruin", name: "Law of Ruin", m: "line", w: () => 2, p: (ph) => ({ len: 20, step: 2.5, r: 1.6, delay: .85, k: .1, cross: true, say: "Law of Ruin", sayC: "#ffd56a" }), rec: [1.2, 1] },
      { id: "sun", name: "Black Sun", m: "nova", w: (d) => (d < 7 ? 2.6 : .5), p: (ph) => ({ r: 7.5, wind: ph > 1 ? 1.1 : 1.3, k: .2, say: "Black Sun", sayC: "#ffe7a0" }), rec: [1.4, 1.1] },
      { id: "decree", name: "Frost Decree", m: "volley", w: (d) => (d > 5 ? 2.2 : 1), p: (ph) => ({ n: ph > 1 ? 5 : 3, spread: .45, k: .1, speed: 17 }), rec: [1, .9] },
      { id: "edict", name: "Throne Edict", m: "pools", ph: 2, w: () => 2.2, p: () => ({ n: 7, r: 2.2, delay: .9, gap: .16, spread: 4, k: .1, wind: .4, hold: 1.6, say: "Throne Edict", sayC: "#bfe8ff" }), rec: [1.2, 1.1] },
    ],
  },
  shuraen: {
    id: "shuraen", design: "shuraen", clan: "uchiha", name: "Shuraen, the Ancestral Warlord", title: "Ancestral Warlord \u00b7 Ashen Shrine", siteName: "Ashen Warlord's Shrine", icon: "\ud83d\udc41",
    site: [null, -2940, -1600], R: 28, col: [0xff3a1a, 0xff8a5a], tag: "#ff8a7a", lvlMin: 20, hpMul: 10, dmgMul: 1.25, phases: [.5], gcd: [3.2, 2.5], lvlGate: 15,
    cap: { kind: "cp", clan: "uchiha", n: 3 },
    first: { ryo: 1500, xp: 3500, cxp: 320, title: "Warlord's Heir", items: [["chakraore", 3], ["healpill", 3]] }, again: { ryo: 250, xp: 600, cd: 20 * MIN },
    lines: { intro: "\u201cMy blood wakes in you. Let us see if it deserves to.\u201d", phase: "\u201cThe Ancestral Mantle. Dance, child.\u201d", win: "\u201cThe eyes are yours now. Never close them.\u201d", lose: "Shuraen sits back down before the shrine.", left: "Shuraen watches you go." },
    moves: [
      { id: "cut", name: "Warlord's Cut", m: "combo", w: (d) => (d < 8 ? 3 : 1.5), p: (ph) => ({ n: ph > 1 ? 4 : 3, reach: 3.6, ang: Math.PI * .6, tele: ph > 1 ? .42 : .55, k: .095, blink: true, lunge: 12 }), rec: [1.5, 1.1] },
      { id: "wheel", name: "Ember Wheel", m: "wave", w: (d) => (d < 12 ? 2 : 1), p: (ph) => ({ n: ph > 1 ? 2 : 1, k: .11, v: 11, say: "Ember Wheel", sayC: "#ff9a6a" }), rec: [1.1, .9] },
      { id: "pyre", name: "Falling Pyre", m: "pools", w: () => 2, p: (ph) => ({ n: ph > 1 ? 7 : 5, r: 2.4, delay: .95, gap: .14, spread: 4, k: .11, wind: .5, hold: 1.4, say: "Falling Pyre", sayC: "#ff6a3a" }), rec: [1.3, 1.1] },
      { id: "gaze", name: "Ancestral Gaze", m: "gaze", w: () => 1.6, p: (ph) => ({ wind: ph > 1 ? 1.3 : 1.6, range: 30, k: .08, stun: 1.2, say: "Ancestral Gaze", sayC: "#ff2a2a" }), rec: [1, .8] },
      { id: "mantle", name: "Mantle Sweep", m: "combo", ph: 2, w: (d) => (d < 9 ? 2.4 : .8), p: () => ({ n: 1, reach: 6, ang: Math.PI * 1.1, tele: .9, k: .16, blink: false }), rec: [1.6, 1.3] },
    ],
  },
};
const BOSS_IDS = Object.keys(BOSSES);
export function sitePos(id) {
  const D = BOSSES[id], c = ctx(); let p = [D.site[1], D.site[2]];
  try { if (D.site[0] && c && c.rel) p = c.rel(D.site[0], D.site[1], D.site[2]) || p; } catch (e) {}
  return { x: p[0], z: p[1], y: ground(p[0], p[1]) };
}
export function gate(id, prof) {
  const D = BOSSES[id]; prof = prof || profile();
  if (!D || !prof) return { ok: false, clan: false, why: "" };
  if (prof.clan !== D.clan) return { ok: false, clan: false, why: `Only a ${clanName(D.clan)} shinobi can break this seal.` };
  if (prof.godmode) return { ok: true, clan: true, why: "" };
  const lvl = plLevel(prof), ck = prof.ck && prof.ck[D.clan];
  if (id === "regent") { const s = ck && ck.b100; const ok = !!(s && s.won); return { ok, clan: true, why: ok ? "" : D.gateText }; }
  if (id === "varek") { const ok = (ck && ((ck.st | 0) >= 2 || ck.awake)) || lvl >= 20; return { ok: !!ok, clan: true, why: ok ? "" : "The Hollow Gate stays shut: advance your Shadow Monarch path or reach level 20." }; }
  if (id === "seryth") { const ok = (ck && ((ck.st | 0) >= 2 || ck.awake)) || lvl >= 25; return { ok: !!ok, clan: true, why: ok ? "" : "The Archon will not rise yet: advance your Demon King path or reach level 25." }; }
  if (id === "shuraen") { const ok = lvl >= (D.lvlGate || 15); return { ok, clan: true, why: ok ? "" : `The shrine's eyes stay closed until level ${D.lvlGate || 15}.` }; }
  return { ok: false, clan: true, why: "" };
}
export const bossLevel = (id, prof) => Math.max(BOSSES[id].lvlMin, plLevel(prof) + 2);
/* boss progress: the counters the clan awakening reads, capped, never double counted */
export function countWin(id, prof) {
  const D = BOSSES[id], b = bossRec(prof, id), cap = D.cap; if (!b) return null;
  if (cap.kind === "ck") {
    const c = ckOf(prof, cap.clan); if ((c.boss | 0) >= cap.n) return null;
    c.boss = (c.boss | 0) + 1; b.counted++; return { n: c.boss, cap: cap.n };
  }
  // regular clan (uchiha): its progress record (cpOf) .boss, plus ck.uchiha.boss as a readable mirror; at most cap.n from this boss
  if (b.counted >= cap.n) return null;
  b.counted++; let n = b.counted;
  try { const c = ctx(), PG = c && c.PG, cp = PG && PG.cpOf ? PG.cpOf(prof, cap.clan) : null; if (cp) { cp.boss = (cp.boss | 0) + 1; n = cp.boss; } } catch (e) {}
  const m = ckOf(prof, cap.clan); m.boss = Math.min(cap.n, (m.boss | 0) + 1);
  try { const c = ctx(); c && c.PG && c.PG.checkClanMissions && c.PG.checkClanMissions(prof); } catch (e) {}
  return { n: Math.min(n, cap.n), cap: cap.n };
}

/* ---------------------------------------------------------------- model building */
function swapModel(g, e, m) {
  try { const old = e.model; old && old.root && old.root.parent && old.root.parent.remove(old.root);
    e.tag && e.tag.parent && e.tag.parent.remove(e.tag); e.hpBar && e.hpBar.bg && e.hpBar.bg.parent && e.hpBar.bg.parent.remove(e.hpBar.bg);
    e.model = m; g.scene && g.scene.add(m.root); e.hpBar && m.root.add(e.hpBar.bg); } catch (x) {}
}
export function buildModel(T, c, id, outline) {
  if (MD.BEAST[id]) { let m = null; try { m = c.buildCharacter({ body: "male", build: "heavy", hairstyle: "short", hair: "#ffffff", outfit: "#ffffff", headband: "none" }, { outline: false, npc: true, mask: false }); } catch (e) { m = null; } if (!m) return null; const H = MD.buildBeast(T, m, id); const base = m.animate.bind(m); m.animate = (dt, st) => { try { base(dt, st); } catch (e) {} MD.animBeast(H, dt, st); }; m.b107 = H; return m; }
  const D = MD.DESIGNS[id]; if (!D) return null; let m = null;
  try { m = c.buildCharacter(D.look, { outline: !!outline, npc: true, mask: false, scale: D.scale }); } catch (e) { m = null; }
  if (!m) return null; const H = MD.dressModel(T, m, id); m.b107 = H; return m;
}
function setTag(c, e, text, color, y) { try { e.tag = c.textSprite ? c.textSprite(text, { color, size: 30 }) : null; if (e.tag && e.model && e.model.root) { e.tag.position.y = y; e.model.root.add(e.tag); } if (e.hpBar && e.hpBar.bg) e.hpBar.bg.position.y = y - .32; } catch (x) {} }

/* ---------------------------------------------------------------- the boss fight */
function inArena(F, x, z, pad) { return hyp(x - F.cx, z - F.cz) < F.R - (pad || 0); }
function clampArena(F, p, pad) { const dx = p.x - F.cx, dz = p.z - F.cz, d = hyp(dx, dz), R = F.R - (pad || 1); if (d > R) { p.x = F.cx + dx / d * R; p.z = F.cz + dz / d * R; } }
export function start(id, force) {
  const D = BOSSES[id], g = game(), c = ctx(), prof = profile(), pl = g && g.player, T = T3();
  if (!D) return "no such boss"; if (!g || !c || !c.Enemy || !pl || !prof || !T) return "not ready";
  if (S.fight) return "already fighting";
  try { const b1 = W.SL && W.SL.azureSovereign; if (b1 && b1.fight && b1.fight()) return "another boss is awake"; } catch (e) {}
  const G = gate(id, prof); if (!G.ok && !force) { toast(G.why, "warn"); return G.why; }
  const s = sitePos(id), lvl = bossLevel(id, prof);
  let dx = s.x - pl.pos.x, dz = s.z - pl.pos.z, d = hyp(dx, dz) || 1; dx /= d; dz /= d;
  const sx = s.x + dx * 5, sz = s.z + dz * 5;
  let e = null; try { e = new c.Enemy(g, { kind: "rogue", home: new T.Vector3(sx, 0, sz), level: lvl, outline: g.quality === "high" }); } catch (err) { return "could not spawn"; }
  const m = buildModel(T, c, D.design, g.quality === "high"); if (m) swapModel(g, e, m);
  e.adminSpawn = true; e.ckBoss = true; e.isQuestBoss = true; e.b107 = true; e.b107boss = id; e.musicBoss = true; e.name = D.name; e.level = lvl; e.throwCD = 99;
  const testMul = prof.ck && prof.ck.bossTest ? .1 : 1;
  e.maxHp = e.hp = Math.max(50, Math.round(e.maxHp * D.hpMul * testMul)); e.dmg = (e.dmg || 10) * D.dmgMul; e.speed = (e.speed || 5.2) * 1.08; e.radius = .55; e.aggro = true;
  e.yaw = Math.atan2(pl.pos.x - sx, pl.pos.z - sz);
  setTag(c, e, "\u2726 " + D.name + " \u00b7 Lv " + lvl, D.tag, 2.85);
  const F = S.fight = { id, D, e, prof, cx: s.x, cz: s.z, R: D.R, t: 0, phase: 1, introT: 2.8, transT: 0, openT: 0, gcd: 1.2, busy: null, last: "", used: {}, hits: 0, dealt: 0, outT: 0, ended: null, won: false, startedAt: wall(), veil: null, shades: [], mv: null };
  F.A = { e, F, col: D.col, dmg: (k) => { const p = game() && game().player; return ((p && p.maxHp) || 100) * k * (1 + (F.phase - 1) * .1); }, clampTo: (q) => clampArena(F, q, 2), mv: null };
  e.invulnT = F.introT; if (e.model && e.model.root) e.model.root.scale.setScalar(.01);
  hookBoss(e, F); try { g.enemies.push(e); } catch (err) {}
  const b = bossRec(prof, id); if (b) { b.tries++; b.seen = 1; }
  S.stats.fights++;
  try { c.bus && c.bus.emit("bossIntro", { name: D.name, title: D.title }); } catch (err) {}
  sfx("boss"); shake(.6); toast(D.lines.intro, "info");
  try { W.SLHud && W.SLHud.target && W.SLHud.target.show({ name: D.name, level: lvl, hp: e.hp, maxHp: e.maxHp, title: D.title, kind: "boss" }, { ttl: 4 }); } catch (err) {}
  emit(sx, ground(sx, sz) + .5, sz, { n: 70, color: D.col[0], color2: D.col[1], speed: 6, up: 4, life: 1.2, size: 1 }); ringFx(sx, sz, .5, 7, D.col[0], 1.2, .8);
  return "ok";
}
function hookBoss(e, F) {
  const base = e.update.bind(e); e.b107base = base;
  e.update = function (dt) {
    if (S.fight !== F || F.ended) { try { base(dt); } catch (x) {} return; }
    try { stepBoss(F, dt); } catch (x) { if (!S.err++) console.warn("boss107", x); }
    if (e.dead) { try { base(dt); } catch (x) {} return; }
    if (F.busy || F.introT > 0 || F.transT > 0 || F.openT > 0) busyUpdate(e, F.A, dt); else { e.throwCD = 99; try { base(dt); } catch (x) {} }
    clampArena(F, e.pos, 1.2);
  };
}
function busyUpdate(e, A, dt) {
  e.t += dt; e.invulnT = Math.max(0, (e.invulnT || 0) - dt); e.stunT = 0; e.atkCD = Math.max(e.atkCD || 0, .6);
  try { const r = Math.max(0, e.hp / e.maxHp), hb = e.hpBar; if (hb) { hb.fg.scale.x = Math.max(.001, r); hb.fg.position.x = -(1 - r) / 2; e.game && e.game.camera && hb.bg.quaternion.copy(e.game.camera.quaternion); hb.bg.visible = !e.dead; } } catch (x) {}
  const v = A.mv || { x: 0, z: 0 }; e.speedNow = hyp(v.x, v.z);
  try { e.physics(dt, v.x, v.z); } catch (x) { e.pos.x += v.x * dt; e.pos.z += v.z * dt; }
  A.mv = null;
}
function phaseFx(F) { const H = F.e.model && F.e.model.b107; if (!H) return; const on = F.phase >= 2; if (H.halo) H.halo.visible = on; if (H.aura) H.aura.visible = on; if (H.veil) H.veil.visible = !!F.veil; if (H.halo && on) H.halo.rotation.z = F.t * .6; if (H.aura && on) H.aura.material.opacity = .08 + .05 * Math.sin(F.t * 4); }
export function stepBoss(F, dt) {
  const g = game(), pl = g && g.player, e = F.e; if (!pl || !e) return;
  F.t += dt; phaseFx(F);
  if (e.dead) { if (!F.won) victory(F); return; }
  if (F.introT > 0) { F.introT -= dt; const k = clamp(1 - F.introT / 2.8, 0, 1); if (e.model && e.model.root) e.model.root.scale.setScalar(Math.max(.01, Math.min(1, k * 1.25))); e.faceTo(pl.pos.x, pl.pos.z, dt * 5); pose(e, "cast", F.t); if (F.introT <= 0 && e.model && e.model.root) e.model.root.scale.setScalar(1); return; }
  const th = F.D.phases[F.phase - 1]; if (th != null && e.hp <= e.maxHp * th) enterPhase(F, pl);
  if (F.transT > 0) { F.transT -= dt; e.invulnT = Math.max(e.invulnT, .2); pose(e, "block", .2); e.faceTo(pl.pos.x, pl.pos.z, dt * 4); if (F.transT <= 0) F.gcd = .8; return; }
  if (F.veil) veilStep(F, dt, pl);
  if (F.openT > 0) { F.openT -= dt; pose(e, "stunned", F.t); return; }
  if (F.busy) { const B = F.busy; B.t += dt; let fin = false; try { fin = B.run(B, dt, pl, F.A); } catch (x) { fin = true; } if (fin) { try { B.end && B.end(B); } catch (x) {} F.busy = null; F.openT = B.rec || 0; F.gcd = F.D.gcd[F.phase - 1] * (.85 + rnd() * .3); } return; }
  F.gcd -= dt;
  if (F.gcd <= 0) { const mv = pick(F, pl, e); if (mv) begin(F, mv, pl); }
}
export function pick(F, pl, e) {
  const d = hyp(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z), L = [];
  for (const M of F.D.moves) { if (M.ph && F.phase < M.ph) continue; if (M.id === F.last) continue; if (F.veil && M.m === "combo") continue; let w = M.w(d, F.phase); if (!F.used[M.id]) w *= 1.6; if (w > 0) L.push([M, w]); }
  return pickW(L);
}
export function begin(F, M, pl) {
  const K = MOVE[M.m]; const B = { id: M.id, t: 0, p: M.p(F.phase), rec: (M.rec || [1])[Math.min(F.phase, (M.rec || [1]).length) - 1], run: K.run, end: K.end };
  F.busy = B; F.last = M.id; F.used[M.id] = F.t; S.stats.moves[F.id + ":" + M.id] = (S.stats.moves[F.id + ":" + M.id] || 0) + 1;
  try { K.init && K.init(B, pl, F.A); } catch (x) {}
  return B;
}
function enterPhase(F, pl) {
  const e = F.e; F.phase++; F.transT = 2.4; if (F.busy && F.busy.end) try { F.busy.end(F.busy); } catch (x) {} F.busy = null; F.openT = 0; e.invulnT = 2.4;
  hazardsClear(e); e.speed *= 1.1; e.dmg *= 1.15;
  showSay(F, F.phase === 2 ? "Phase 2" : "Phase " + F.phase, F.D.tag); toast(F.D.lines.phase, "info"); sfx("boss"); shake(.9);
  try { const b = bus(); b && b.emit("bossIntro", { name: F.D.name, title: "Phase " + F.phase }); } catch (x) {}
  const dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z, d = hyp(dx, dz) || 1;
  if (d < 6 && pl.knock && pl.knock.add) { try { const T = T3(); pl.knock.add(new T.Vector3(dx / d * 14, 0, dz / d * 14)); } catch (x) {} }
  ringFx(e.pos.x, e.pos.z, 1, 12, F.D.col[0], 1, .9); emit(e.pos.x, e.pos.y + 1.2, e.pos.z, { n: 80, color: F.D.col[0], color2: F.D.col[1], speed: 8, up: 2, life: 1.2, size: 1 });
  try { F.D.onPhase && F.D.onPhase(F, F.phase); } catch (x) { if (!S.err++) console.warn("boss107 phase", x); }
}
/* Varek's veil: he takes 85% less damage while his shadow soldiers stand; all down = the veil shatters and he is open for 3 s */
export function summonShades(F, n) {
  const e = F.e; F.veil = { t: 0, max: 16, n }; e.armor = .85; F.shades = [];
  toast("\ud83c\udf11 Varek raises his shadows: break the soldiers to break his veil!", "warn");
  for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd() * .4, q = { x: e.pos.x + Math.cos(a) * 6, z: e.pos.z + Math.sin(a) * 6 }; clampArena(F, q, 3); const s = spawnMob("shade", q.x, q.z, { level: Math.max(1, e.level - 4), summon: true, owner: e, aggro: true }); if (s) F.shades.push(s); }
}
function veilStep(F, dt, pl) {
  const V = F.veil; V.t += dt; const alive = F.shades.filter((s) => s && !s.dead && S.mobs.indexOf(s) >= 0);
  if (!alive.length || V.t >= V.max) {
    const broke = !alive.length; F.veil = null; F.e.armor = 0;
    for (const s of alive) { tele(s.pos.x, s.pos.z, 2.2, .6, F.A.dmg(.1), F.D.col[0], { owner: F.e }); despawn(s, "veil"); }
    if (broke) { F.openT = 3; F.busy = null; showSay(F, "Veil shattered!", "#ffffff"); toast("\ud83d\udca5 The veil shatters: Varek is open!", "good"); } else showSay(F, "The shadows burst", "#b8a8ff");
  }
}
function showSay(F, text, color) {
  const c = ctx(), e = F.e; if (!c || !c.textSprite || !e.model || !e.model.root) return;
  try { if (F.say) freeTree(F.say); const s = c.textSprite(text, { color: color || "#ffffff", size: 28 }); s.position.y = 3.3; e.model.root.add(s); F.say = s; setTimeout(() => { if (F.say === s) { freeTree(s); F.say = null; } }, 1800); } catch (x) {}
}
export function victory(F) {
  if (F.won) return F.result; F.won = true;
  const D = F.D, prof = F.prof || profile(), c = ctx(), b = bossRec(prof, F.id), secs = Math.max(1, Math.round((wall() - F.startedAt) / 1000));
  const first = !!b && !b.won, out = { first, rewards: [] }, PG = c && c.PG, SS = c && c.S, ck = ckOf(prof, D.clan);
  if (b) {
    b.wins++; b.best = b.best ? Math.min(b.best, secs) : secs;
    if (first) {
      b.won = 1; b.firstAt = wall(); b.lastWin = wall(); const R = D.first;
      if (R.ep && ck) ck.ep = (ck.ep | 0) + R.ep;
      const give = () => {
        prof.ryo = (prof.ryo || 0) + R.ryo;
        try { SS && SS.addXp && SS.addXp(prof, R.xp, "mission"); } catch (x) {}
        try { PG && PG.addClanXp && PG.addClanXp(prof, R.cxp, D.clan); } catch (x) {}
        try { PG && PG.giveTitle && PG.giveTitle(prof, R.title); } catch (x) {}
        for (const [id, n] of R.items) { try { SS && SS.addItem && SS.addItem(prof, id, n); } catch (x) {} }
        out.rewards.push(`+${R.ryo} ryo`, `+${R.xp} XP`, `+${R.cxp} clan XP`, `title: ${R.title}`);
      };
      if (PG && PG.claim) PG.claim(prof, "b107_" + F.id, give); else give();
      if (R.ep) out.rewards.unshift(`+${R.ep} Evolution Points`);
    } else if (wall() - b.lastWin > D.again.cd) {
      b.lastWin = wall(); const A = D.again; prof.ryo = (prof.ryo || 0) + A.ryo; if (A.ep && ck) ck.ep = (ck.ep | 0) + A.ep;
      try { SS && SS.addXp && SS.addXp(prof, A.xp, "mission"); } catch (x) {}
      out.rewards.push(...(A.ep ? [`+${A.ep} Evolution Points`] : []), `+${A.ryo} ryo`, `+${A.xp} XP`);
    } else out.rewards.push("No rematch reward yet (come back later)");
    const cnt = countWin(F.id, prof); if (cnt) { out.boss = cnt.n; out.rewards.unshift("Boss trial " + cnt.n + "/" + cnt.cap + (cnt.n >= cnt.cap ? " (awakening boss trial complete)" : "")); }
    if (D.drop) { const r = rec(prof), dr = D.drop, k = "b:" + F.id; r.pity[k] = (r.pity[k] | 0) + 1; const owned = (prof.inventory && prof.inventory[dr.id] > 0) || (prof.equipment && prof.equipment.weapon === dr.id);
      if (!owned && (rnd() < (first ? dr.first : dr.again) || r.pity[k] >= dr.pity)) { giveItem(prof, dr.id, 1, true); r.pity[k] = 0; out.rewards.push("RARE: " + MD.WEAPONS[dr.id].name); out.drop = dr.id; } }
    try { const B = bus(); B && B.emit("ryo"); B && B.emit("stats"); B && B.emit("inventory"); } catch (x) {}
  }
  S.stats.wins++; F.result = out;
  if (b && B7D.T[F.id]) { gearReport(F.id, prof); out.gear = 1; }
  try { const B = bus(); B && B.emit("bossIntro", { name: D.name.split(",")[0].toUpperCase() + " DEFEATED", title: out.rewards.slice(0, 3).join(" \u00b7 ") }); } catch (x) {}
  toast(D.lines.win, "good"); toast("\ud83c\udfc6 " + out.rewards.join(" \u00b7 "), "loot"); sfx("levelup");
  const e = F.e; emit(e.pos.x, e.pos.y + 1, e.pos.z, { n: 90, color: D.col[0], color2: D.col[1], speed: 6, up: 4, life: 1.6, size: 1 });
  save(); F.ended = "won";
  const root = e.model && e.model.root; let t = 0; const tick = () => { t += .05; if (root) root.scale.setScalar(Math.max(.01, 1 - t / 2.4)); if (t < 2.4 && !S.test) setTimeout(tick, 50); else end("won"); };
  if (S.test) end("won"); else setTimeout(tick, 50);
  return out;
}
export function end(why) {
  const F = S.fight; if (!F) return; const g = game(), e = F.e;
  if (why !== "won" && !F.won) { S.stats.losses++; toast(why === "left" ? F.D.lines.left : F.D.lines.lose, "warn"); save(); }
  F.ended = why || "end"; if (F.busy && F.busy.end) try { F.busy.end(F.busy); } catch (x) {}
  for (const s of F.shades || []) despawn(s, "end");
  hazardsClear(e); if (F.say) { freeTree(F.say); F.say = null; } e.armor = 0;
  try { if (!e.dead) { e.dead = true; e.b107Gone = true; } } catch (x) {}
  try { if (g && g.enemies) { const k = g.enemies.indexOf(e); if (k >= 0) g.enemies.splice(k, 1); } } catch (x) {}
  try { e.model && e.model.root && freeTree(e.model.root); } catch (x) {}
  if (e.b107base) e.update = e.b107base;
  S.fight = null;
}

/* ---------------------------------------------------------------- XP enemies, elites, the frost beast */
export const TYPES = {
  ronin:      { name: "Crimson Band Ronin", design: "ronin", hp: 1.3, dmg: 1.1, spd: 1, xp: 1.3, ryo: [10, 22], col: [0xb01c1c, 0xe0b040], tag: "#ffb0a0", region: "wilds", moves: [["combo", { n: 2, reach: 3, ang: Math.PI * .5, tele: .5, k: 1.3, lunge: 9 }, 7], ["charge", { dist: 8, wind: .55, width: 1.6, k: 1.5, time: .4 }, 10]], drops: [["scrap", .4, 1], ["sw_hollowhorn", .006, 1]] },
  skirmisher: { name: "Ember-Tail Skirmisher", design: "skirmisher", hp: .85, dmg: 1, spd: 1.18, xp: 1.15, ryo: [8, 20], col: [0xd02a3a, 0xe0b04a], tag: "#ffb8a8", region: "wilds", moves: [["volley", { n: 3, spread: .35, k: 1.1, speed: 18, wind: .45 }, 6]], drops: [["shuriken", .35, 3], ["healpill", .12, 1]] },
  duelist:    { name: "Blackcoat Duelist", design: "duelist", hp: 1.1, dmg: 1.25, spd: 1.05, xp: 1.3, ryo: [12, 26], col: [0xbfd0ff, 0x5a6070], tag: "#c8d4ff", region: "far", moves: [["combo", { n: 1, reach: 5, ang: Math.PI * .25, tele: .6, k: 2, lunge: 16 }, 6]], drops: [["scrap", .45, 2]] },
  drifter:    { name: "Galehilt Drifter", design: "drifter", hp: .95, dmg: 1, spd: 1.12, xp: 1.15, ryo: [8, 20], col: [0x3aa83a, 0xe8ffe0], tag: "#b8f0b0", region: "wilds", moves: [["line", { len: 9, step: 2.2, r: 1.2, delay: .7, k: 1.3, wind: .4, hold: .6 }, 8]], drops: [["healpill", .2, 1]] },
  sentinel:   { name: "Nightveil Sentinel", design: "sentinel", hp: 1.2, dmg: 1.15, spd: 1, xp: 1.35, ryo: [12, 26], col: [0x9a7aff, 0xd2a640], tag: "#d0c0ff", region: "far", moves: [["pools", { n: 3, r: 1.8, delay: .9, gap: .2, spread: 2.5, k: 1.4, wind: .5, hold: 1 }, 8]], drops: [["chakraore", .06, 1], ["healpill", .15, 1]] },
  rimefang:   { name: "Rimefang", design: "rimefang", beast: 1, hp: 1.6, dmg: 1.25, spd: 1.15, xp: 1.5, ryo: [6, 14], col: [0x8ad8ff, 0xffffff], tag: "#cfeeff", region: "north", moves: [["charge", { dist: 9, wind: .5, width: 1.8, k: 1.6, time: .35 }, 7], ["breath", { range: 6, ang: Math.PI * .45, wind: .7, k: 1.5, slow: 1.5 }, 9]], drops: [["beastfang", .3, 1], ["chakraore", .05, 1]] },
  hellhorn:   { name: "Hellhorn Brute", design: "hellhorn", elite: 1, hp: 4.5, dmg: 1.6, spd: .92, xp: 4, ryo: [80, 140], col: [0xff4a1a, 0xffd040], tag: "#ffd27a", region: "any", moves: [["nova", { r: 4.5, wind: 1, k: 2 }, 8], ["charge", { dist: 10, wind: .7, width: 2.2, k: 2, time: .45 }, 9]], drops: [["chakraore", .5, 1], ["beastfang", .5, 1], ["sw_solmourn", .012, 1]] },
  graveseam:  { name: "Graveseam Hulk", design: "graveseam", elite: 1, hp: 5, dmg: 1.5, spd: .82, xp: 4, ryo: [80, 140], col: [0x9ab87a, 0xd8e0a0], tag: "#d8f0b0", region: "any", moves: [["wave", { n: 1, k: 1.8, v: 8, max: 11, wind: .9 }, 8], ["nova", { r: 4, wind: .9, k: 2 }, 10]], drops: [["chakraore", .5, 1], ["scrap", .8, 3]] },
  thornknight:{ name: "Crimson Thornknight", design: "thornknight", elite: 1, commander: 1, hp: 6, dmg: 1.7, spd: 1, xp: 5, ryo: [120, 200], col: [0xff3a3a, 0xf0d0c0], tag: "#ff9a9a", region: "deep", moves: [["combo", { n: 3, reach: 3.4, ang: Math.PI * .6, tele: .5, k: 1.4, lunge: 10 }, 6], ["charge", { dist: 11, wind: .6, width: 2, k: 2, time: .4 }, 9], ["pools", { n: 6, r: 1.6, delay: .8, k: 1.6, at: "self", rad: 3.5, wind: .5, hold: .9 }, 11]], drops: [["chakraore", .6, 2], ["sw_hollowhorn", .1, 1]] },
  rimefang_elder: { name: "Elder Rimefang, the Frozen Maw", design: "rimefang_elder", beast: 1, legendary: 1, hp: 18, dmg: 2, spd: 1.05, xp: 12, ryo: [300, 500], col: [0x6ac8ff, 0xffffff], tag: "#9ae0ff", region: "north", radius: 1.1, moves: [["breath", { range: 9, ang: Math.PI * .55, wind: .9, k: 2.2, slow: 2.5 }, 7], ["pools", { n: 6, r: 2.2, delay: .95, gap: .15, spread: 4, k: 2, wind: .6, hold: 1.4 }, 9], ["wave", { n: 2, k: 2, v: 9, max: 14, wind: 1 }, 10], ["charge", { dist: 12, wind: .7, width: 3, k: 2.4, time: .45 }, 8]], drops: [["chakraore", 1, 3], ["beastfang", 1, 3], ["healpill", 1, 3]] },
  shade:      { name: "Hollow Shade", design: "shade", summon: 1, hp: .45, dmg: .8, spd: 1.1, xp: 0, ryo: [0, 0], col: [0x6a5cff, 0xa48cff], tag: "#b8a8ff", region: "none", moves: [["combo", { n: 1, reach: 2.6, ang: Math.PI * .5, tele: .5, k: 1.2, lunge: 8 }, 6]], drops: [] },
};
export const TYPE_IDS = Object.keys(TYPES);
export const SPAWN = { tick: 4, packGap: 22, near: 3, nearLow: 2, min: 45, max: 70, despawn: 180, village: 110, elite: .04, knight: .015, elder: .004, elderGap: 30 * MIN };
function regionAt(x, z) { const d = hyp(x, z); if (d < SPAWN.village) return "village"; if (z < -1800) return "north"; if (d < 450) return "near"; if (d < 900) return "far"; return "deep"; }
export function rollType(x, z) {
  const reg = regionAt(x, z); if (reg === "village") return null; const night = isNight(), L = [];
  if (reg === "north") { L.push(["rimefang", 60], ["sentinel", 25], ["drifter", 15]); }
  else if (reg === "near") L.push(["ronin", 40], ["skirmisher", 35], ["drifter", 25]);
  else L.push(["ronin", 25], ["skirmisher", 20], ["duelist", 20], ["drifter", 15], ["sentinel", 20]);
  let id = pickW(L); const er = rnd(), em = night ? 1.5 : 1;
  if (reg !== "near" && er < SPAWN.elite * em) id = rnd() < .5 ? "hellhorn" : "graveseam";
  if ((reg === "deep" || reg === "north") && er < SPAWN.knight * em) id = "thornknight";
  if (reg === "north" && night && wall() - S.elderT > SPAWN.elderGap && rnd() < SPAWN.elder) { id = "rimefang_elder"; S.elderT = wall(); }
  return id;
}
export function mobLevel(id, prof, x, z) { const T = TYPES[id], base = plLevel(prof) + Math.floor(rnd() * 4) - 1 + Math.floor(hyp(x, z) / 900); return clamp(base + (T.elite ? 3 : 0) + (T.legendary ? 6 : 0), 1, 150); }
/* spawn one enemy of a type at (x, z). opts: level, hpMul, dmgMul, name, tag, aggro, noLoot, xpMul, onKill, summon, owner, event, commander, nemesis */
export function spawnMob(id, x, z, opts) {
  opts = opts || {}; const T = TYPES[id], g = game(), c = ctx(), T3_ = T3(); if (!T || !g || !c || !c.Enemy || !T3_) return null;
  const prof = profile(), lvl = opts.level || mobLevel(id, prof, x, z); let e = null;
  try { e = new c.Enemy(g, { kind: "rogue", home: new T3_.Vector3(x, 0, z), level: lvl, outline: g.quality === "high" }); } catch (err) { return null; }
  const m = buildModel(T3_, c, T.design, g.quality === "high" && !T.beast); if (m) swapModel(g, e, m);
  e.b107 = true; e.b107type = id; e.adminSpawn = true; e.level = lvl; e.name = opts.name || T.name; e.throwCD = T.beast ? 99 : e.throwCD;
  e.maxHp = e.hp = Math.max(20, Math.round(e.maxHp * T.hp * (opts.hpMul || 1))); e.dmg = (e.dmg || 10) * T.dmg * (opts.dmgMul || 1); e.speed = (e.speed || 5.2) * T.spd; if (T.radius) e.radius = T.radius;
  if (opts.aggro) e.aggro = true; e.b107opts = opts; if (T.elite || T.legendary || opts.commander) e.b107elite = 1;
  const star = T.legendary ? "\u2742 " : T.elite || opts.commander ? "\u2605 " : ""; setTag(c, e, opts.tag || (star + e.name + " \u00b7 Lv " + lvl), T.legendary ? "#9ae0ff" : T.elite ? "#ffd27a" : T.tag, T.beast ? (T.legendary ? 3.6 : 2.4) : 2.4 * (MD.DESIGNS[T.design] ? MD.DESIGNS[T.design].scale : 1));
  const st = { e, id, T, cd: 2 + rnd() * 3, busy: null, A: null, born: wall(), opts };
  st.A = { e, F: null, col: T.col, dmg: (k) => e.dmg * k, clampTo: null, mv: null }; e.b107st = st;
  const base = e.update.bind(e); e.b107base = base;
  e.update = function (dt) { if (e.dead || S.mobs.indexOf(e) < 0) { try { base(dt); } catch (x) {} return; } try { mobStep(st, dt); } catch (x) { if (!S.err++) console.warn("b107 mob", x); } if (st.busy) busyUpdate(e, st.A, dt); else { if (T.beast) e.throwCD = 99; try { base(dt); } catch (x) {} } };
  try { g.enemies.push(e); } catch (err) {}
  S.mobs.push(e); S.stats.spawned[id] = (S.stats.spawned[id] || 0) + 1;
  return e;
}
function mobStep(st, dt) {
  const g = game(), pl = g && g.player, e = st.e; if (!pl) return;
  if (st.busy) { const B = st.busy; B.t += dt; let fin = false; try { fin = B.run(B, dt, pl, st.A); } catch (x) { fin = true; } if (fin) { try { B.end && B.end(B); } catch (x) {} st.busy = null; st.cd = B.cd * (.8 + rnd() * .4); } return; }
  if (!e.aggro || pl.dead) return; st.cd -= dt; if (st.cd > 0) return;
  const d = dist(e, pl); if (d > 14 || e.stunT > 0) { st.cd = .5; return; }
  const [m, p, cd] = st.T.moves[Math.floor(rnd() * st.T.moves.length)];
  if ((m === "combo" || m === "breath") && d > (p.reach || p.range || 4) + 2 && !p.blink) { st.cd = .4; return; }
  const K = MOVE[m], B = { id: m, t: 0, p: Object.assign({}, p), rec: 0, run: K.run, end: K.end, cd };
  st.busy = B; S.stats.specials[st.id + ":" + m] = (S.stats.specials[st.id + ":" + m] || 0) + 1;
  try { K.init && K.init(B, pl, st.A); } catch (x) {}
}
export function despawn(e, why) {
  const g = game(); const k = S.mobs.indexOf(e); if (k >= 0) S.mobs.splice(k, 1);
  if (e.b107st && e.b107st.busy && e.b107st.busy.end) try { e.b107st.busy.end(e.b107st.busy); } catch (x) {}
  hazardsClear(e);
  try { if (!e.dead) { e.dead = true; e.b107Gone = why || "gone"; } } catch (x) {}
  try { if (g && g.enemies) { const i = g.enemies.indexOf(e); if (i >= 0) g.enemies.splice(i, 1); } } catch (x) {}
  try { e.model && e.model.root && freeTree(e.model.root); } catch (x) {}
  if (e.b107base) e.update = e.b107base;
}
export function giveItem(prof, id, n, loud) {
  const c = ctx(), SS = c && c.S; if (MD.WEAPONS[id]) registerWeapons(c);
  try { if (SS && SS.addItem) SS.addItem(prof, id, n); else { prof.inventory = prof.inventory || {}; prof.inventory[id] = (prof.inventory[id] || 0) + n; } } catch (x) { prof.inventory = prof.inventory || {}; prof.inventory[id] = (prof.inventory[id] || 0) + n; }
  const r = rec(prof); if (r) r.drops[id] = (r.drops[id] | 0) + n; S.stats.drops[id] = (S.stats.drops[id] || 0) + n;
  const nm = MD.WEAPONS[id] ? MD.WEAPONS[id].name : (c && c.ITEMS && c.ITEMS[id] && c.ITEMS[id].name) || id;
  toast((MD.WEAPONS[id] ? "\u2728 RARE DROP: " : "Loot: ") + (n > 1 ? n + " " : "") + nm, "loot"); if (loud) sfx("levelup");
}
/* onEnemyKilled, before the game's own rogue reward: true = handled here (bosses, summons); false = the game pays its
   normal rogue reward (XP 22 + 8/level, ryo, scrap, kill + quest counters) and this adds the type's bonus on top */
export function killHook(e) {
  if (!e || !e.b107) return false;
  if (e.b107boss) { const F = S.fight; if (F && F.e === e && !F.won) { try { victory(F); } catch (x) {} } return true; }
  const id = e.b107type, T = TYPES[id], o = e.b107opts || {}, prof = profile(); const k = S.mobs.indexOf(e); if (k >= 0) S.mobs.splice(k, 1);
  S.stats.kills[id] = (S.stats.kills[id] || 0) + 1;
  try { o.onKill && o.onKill(e); } catch (x) {}
  try { const b = bus(); b && b.emit("b107kill", { id, e, elite: !!e.b107elite, event: !!o.event }); } catch (x) {}
  if (!T || !prof) return true;
  const r = rec(prof); if (r) r.kills[id] = (r.kills[id] | 0) + 1;
  if (T.summon || o.noLoot) return true;
  const c = ctx(), SS = c && c.S, baseXp = 22 + (e.level | 0) * 8, xmul = (o.xpMul || 1) * T.xp, bonus = Math.round(baseXp * (xmul - 1));
  if (bonus > 0) try { SS && SS.addXp && SS.addXp(prof, bonus, "battle"); } catch (x) {}
  const ry = T.ryo[0] + Math.floor(rnd() * (T.ryo[1] - T.ryo[0] + 1)); if (ry > 0) { prof.ryo = (prof.ryo || 0) + ry; try { const b = bus(); b && b.emit("ryo"); b && b.emit("toast", { text: `+${ry} ryo (${T.name})`, kind: "loot", quiet: !T.elite }); } catch (x) {} }
  for (const [it, p, n] of T.drops) { if (MD.WEAPONS[it] && ((prof.inventory && prof.inventory[it] > 0) || (prof.equipment && prof.equipment.weapon === it))) continue; if (rnd() < p) giveItem(prof, it, n, !!MD.WEAPONS[it]); }
  if (B7D.T[id] && B7D.T[id].elite && !o.event) gearReport(id, prof);
  if (T.elite || T.legendary) toast((T.legendary ? "\u2742 Legendary slain: " : "\u2605 Elite slain: ") + T.name + (bonus > 0 ? ` (+${bonus + baseXp} XP)` : ""), "good");
  return false;
}
/* overworld spawner: small packs out in the wilds, scaled to the player and the region */
export function spawnStep(pl, prof, dt) {
  S.spawnT -= dt; if (S.spawnT > 0) return; S.spawnT = SPAWN.tick;
  for (const e of S.mobs.slice()) { if (e.b107st && e.b107st.opts.summon) continue; if (e.b107st && (e.b107st.opts.event || e.b107st.opts.keep)) continue; if (dist(e, pl) > SPAWN.despawn && !e.aggro) despawn(e, "far"); }
  if (!mobsOn() || S.fight) return;
  const wild = S.mobs.filter((e) => !(e.b107st && (e.b107st.opts.summon || e.b107st.opts.event)) && dist(e, pl) < 120).length;
  if (wild >= (lowFx() ? SPAWN.nearLow : SPAWN.near) || wall() - S.packT < SPAWN.packGap * 1000) return;
  if (regionAt(pl.pos.x, pl.pos.z) === "village" || plLevel(prof) < 3) return;
  const a = rnd() * TAU, r = SPAWN.min + rnd() * (SPAWN.max - SPAWN.min), x = pl.pos.x + Math.cos(a) * r, z = pl.pos.z + Math.sin(a) * r;
  const id = rollType(x, z); if (!id) return; S.packT = wall();
  const T = TYPES[id], n = T.elite || T.legendary ? 1 : 1 + Math.floor(rnd() * (id === "rimefang" ? 2 : 3));
  for (let i = 0; i < n; i++) spawnMob(id, x + (i ? (rnd() - .5) * 5 : 0), z + (i ? (rnd() - .5) * 5 : 0));
  if (T.legendary) toast("\u2742 A howl shakes the frost: the Frozen Maw hunts nearby.", "warn"); else if (T.elite) toast("\u2605 Something strong walks the wilds: " + T.name + ".", "info");
}

/* ---------------------------------------------------------------- registry for other modules (up106) */
const metaOf = (id) => { const T = TYPES[id]; return { id, name: T.name, kind: T.legendary ? "legendary" : T.elite ? "elite" : T.summon ? "summon" : "enemy", beast: !!T.beast, commander: !!T.commander, region: T.region, ref: (MD.DESIGNS[T.design] || MD.BEAST[T.design] || {}).ref }; };
export const registry = {
  VER,
  bosses: () => BOSS_IDS.map((id) => { const D = BOSSES[id], s = sitePos(id); return { id, name: D.name, clan: D.clan, title: D.title, site: [Math.round(s.x), Math.round(s.z)], siteName: D.siteName }; }),
  enemies: () => TYPE_IDS.map(metaOf),
  gear: { table: B7D.T, ids: B7D.IDS, pending: () => { const g = gearRec(profile()); return g ? g.pend.slice() : []; }, flush: () => gearFlush() },
  candidates: { commander: ["thornknight", "hellhorn", "graveseam"], legendary: ["rimefang_elder"], nemesis: ["ronin", "duelist", "drifter", "sentinel", "skirmisher", "thornknight"], beast: ["rimefang", "rimefang_elder"] },
  spawn: (id, x, z, opts) => spawnMob(id, x, z, Object.assign({ keep: true }, opts || {})),
  /* a world-event commander and its escort; event: true keeps them out of the wild spawn budget and despawn */
  commander: (x, z, opts) => { opts = opts || {}; const id = opts.id || "thornknight"; const e = spawnMob(id, x, z, Object.assign({ event: true, commander: true, aggro: false }, opts)); const esc = []; for (let i = 0; i < (opts.escort | 0); i++) { const a = i / Math.max(1, opts.escort) * TAU; const s = spawnMob(opts.escortId || "ronin", x + Math.cos(a) * 4, z + Math.sin(a) * 4, { event: true, level: opts.level ? Math.max(1, opts.level - 3) : undefined }); if (s) esc.push(s); } return e ? { e, escort: esc } : null; },
  legendary: (x, z, opts) => spawnMob((opts && opts.id) || "rimefang_elder", x, z, Object.assign({ event: true }, opts || {})),
  nemesis: (id, x, z, opts) => spawnMob(id, x, z, Object.assign({ event: true, nemesis: true, hpMul: 2.5, xpMul: 2 }, opts || {})),
  remove: (e) => { if (e && e.b107) despawn(e, "removed"); },
  model: (id) => { const c = ctx(), T = T3(); return c && T ? buildModel(T, c, (TYPES[id] && TYPES[id].design) || (BOSSES[id] && BOSSES[id].design) || id, false) : null; },
  active: () => S.mobs.map((e) => ({ id: e.b107type, name: e.name, level: e.level, hp: e.hp, maxHp: e.maxHp, x: e.pos.x, z: e.pos.z, e })),
  startBoss: (id) => start(id),
};

/* ---------------------------------------------------------------- sites, interact, bar, pins */
function buildSite(T, D) {
  const G = new T.Group(); G.name = "b107Site_" + D.id; const stone = toonM(T, 0x3a3a46), crest = glowM(T, D.col[0], .85), acc = glowM(T, D.col[1], .9);
  mesh(T, geo("plinth", (T) => new T.CylinderGeometry(1.1, 1.35, .5, 8)), stone, G, 0, .25, 0);
  mesh(T, geo("pillar", (T) => new T.CylinderGeometry(.42, .55, 1.6, 6)), stone, G, 0, 1.3, 0);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; const ob = mesh(T, geo("obel", (T) => new T.ConeGeometry(.35, 2.4, 4)), stone, G, Math.cos(a) * 9, 1.2, Math.sin(a) * 9); ob.rotation.y = a; mesh(T, geo("obelG", (T) => new T.OctahedronGeometry(.18, 0)), acc, ob, 0, .6, 0); }
  const cr = mesh(T, geo("crest", (T) => new T.TorusGeometry(.38, .06, 6, 24)), crest, G, 0, 2.35, 0);
  const gem = mesh(T, geo("gem", (T) => new T.OctahedronGeometry(.22, 0)), acc, G, 0, 2.35, 0);
  const ring = mesh(T, geo("siteRing", (T) => new T.RingGeometry(2.4, 2.7, 48)), glowM(T, D.col[0], .5, T.DoubleSide), G, 0, .08, 0); ring.rotation.x = -Math.PI / 2;
  const beam = mesh(T, geo("beam", (T) => new T.CylinderGeometry(.35, .6, 60, 10, 1, true)), glowM(T, D.col[0], .22, T.DoubleSide), G, 0, 30, 0);
  return { G, cr, gem, ring, beam };
}
function siteStep(pl, prof) {
  const T = T3(), sc = scene(); if (!T || !sc) return;
  for (const id of BOSS_IDS) {
    const D = BOSSES[id], s = sitePos(id), d = hyp(pl.pos.x - s.x, pl.pos.z - s.z), want = !!prof && prof.clan === D.clan; let st = S.sites[id];
    if (want && d < 320 && !st) { st = S.sites[id] = buildSite(T, D); st.G.position.set(s.x, s.y, s.z); sc.add(st.G); }
    else if (st && (!want || d > 380)) { freeTree(st.G); st = S.sites[id] = null; }
    if (st) { const b = bossRec(prof, id), g = gate(id, prof), busy = !!(S.fight && S.fight.id === id); st.beam.visible = g.ok && !(b && b.won) && !busy; st.ring.visible = g.ok && !busy; }
  }
}
function siteAnim(t) { for (const id in S.sites) { const s = S.sites[id]; if (!s) continue; s.cr.rotation.y = t * .8; s.cr.rotation.x = Math.sin(t * .6) * .3; s.gem.rotation.y = -t * 1.3; s.gem.position.y = 2.35 + Math.sin(t * 2) * .08; s.ring.material.opacity = .35 + .2 * Math.sin(t * 3); } }
export function ixHook(pl) {
  if (!on() || !pl || S.fight) return null; const prof = profile(); if (!prof) return null;
  for (const id of BOSS_IDS) {
    const D = BOSSES[id]; if (prof.clan !== D.clan) continue; const s = sitePos(id);
    if (hyp(pl.pos.x - s.x, pl.pos.z - s.z) > 3.2 || Math.abs(pl.pos.y - s.y) > 3) continue;
    const G = gate(id, prof), b = bossRec(prof, id);
    const mk = (label, act) => ({ type: "npc", amb: 1, label, npc: { onTalk() { try { act(); } catch (e) { console.warn("boss107", e); } } }, b107: 1 });
    if (!G.ok) return mk(D.siteName + " (sealed)", () => toast(G.why, "warn"));
    return mk((b && b.won ? "Rematch " : "Challenge ") + D.name.split(",")[0], () => start(id));
  }
  return null;
}
export function barHook() {
  const F = S.fight;
  if (F && !F.ended && F.e && !F.e.dead && F.introT <= 0) { const tag = F.veil ? " \u00b7 SHADOW VEIL" : F.transT > 0 ? " \u00b7 AWAKENING" : F.phase > 1 ? " \u00b7 PHASE " + F.phase : ""; return { name: F.D.name.toUpperCase() + tag, hp: Math.max(0, F.e.hp), maxHp: F.e.maxHp || 1, e: F.e }; }
  const g = game(), pl = g && g.player; if (!pl) return null; let best = null, bd = 30;
  for (const e of S.mobs) { if (!e.b107elite || e.dead || !e.aggro) continue; const d = dist(e, pl); if (d < bd) { bd = d; best = e; } }
  if (best) { const T = TYPES[best.b107type]; return { name: (T.legendary ? "\u2742 " : "\u2605 ") + best.name.toUpperCase(), hp: Math.max(0, best.hp), maxHp: best.maxHp || 1, e: best }; }
  return null;
}
export function myPins(prof) {
  if (!on() || !prof) return []; const out = [];
  for (const id of BOSS_IDS) { const D = BOSSES[id]; if (prof.clan !== D.clan || !gate(id, prof).ok) continue; const s = sitePos(id), b = bossRec(prof, id);
    out.push({ id: "b107_" + id, name: D.siteName, icon: D.icon, cat: "clan", at: [Math.round(s.x), Math.round(s.z)], r: 4, sub: b && b.won ? D.name + " \u00b7 rematch" : "Clan boss: " + D.name }); }
  return out;
}
function wrapPins() {
  const f = W.__SL2pins; if (f && f.__b107) return;
  const w = function (p) { let a = []; try { a = f ? f.apply(this, arguments) || [] : []; } catch (e) {} try { a = a.concat(myPins(p || profile())); } catch (e) {} return a; };
  if (f) for (const k of Object.keys(f)) if (k.startsWith("__")) w[k] = f[k];
  w.__b107 = 1; W.__SL2pins = w;
}
function notify(prof, pl) {
  for (const id of BOSS_IDS) {
    const D = BOSSES[id]; if (prof.clan !== D.clan) continue; const b = bossRec(prof, id); if (!b || b.won || b.seen || !gate(id, prof).ok) continue;
    const sig = id + ":" + (prof.name || "") + ":" + (prof.created || ""); if (S.notified[sig]) continue; S.notified[sig] = 1; b.seen = 1; const s = sitePos(id);
    toast(D.icon + " " + D.name + " waits at the " + D.siteName + ". Your map has the mark.", "info");
    try { const ow = prof.ow || (prof.ow = { v: 1 }); if (!ow.wp && pl && hyp(pl.pos.x - s.x, pl.pos.z - s.z) > 30) { ow.wp = [Math.round(s.x), Math.round(s.z)]; ow.wpId = "b107_" + id; } } catch (e) {}
    save(); break;
  }
}

/* ---------------------------------------------------------------- boss gear (wearable outfits + two weapons): the server rolls
   The game only reports a real boss win (a boss107 victory, the Azure Sovereign's victory in boss100, a Thornknight
   slain out in the world). The report waits in the save until the game server answers, so a win made offline still
   counts later (up to B7D.BACK old). The server decides the drop, the cooldown, the caps and never gives a duplicate. */
export const G7 = { next: 0, busy: false, sovSeen: -1, sovMod: null, sovTry: 0, log: [] };
const gearRec = (prof) => { if (!prof) return null; const g = prof.b107g = prof.b107g && typeof prof.b107g === "object" ? prof.b107g : {}; if (!Array.isArray(g.pend)) g.pend = []; g.got = g.got && typeof g.got === "object" ? g.got : {}; return g; };
const rid = () => { let s = ""; for (let i = 0; i < 12; i++) s += "0123456789abcdefghijklmnopqrstuvwxyz"[Math.floor(Math.random() * 36)]; return "b7" + s; };
export function gearReport(boss, prof) {
  prof = prof || profile(); const g = gearRec(prof); if (!g || !B7D.T[boss]) return null;
  const at = Date.now(), cut = at - B7D.BACK; g.pend = g.pend.filter((x) => x && x.at > cut);
  const e = { b: boss, at, i: rid() }; g.pend.push(e); if (g.pend.length > 12) g.pend.splice(0, g.pend.length - 12);
  save(); G7.next = 0; gearFlush(prof); return e;
}
const gearName = (id) => { try { const E = W.SLEco, it = E && E.item && E.item(id); if (it) return it.name; } catch (e) {} return MD.WEAPONS[id] ? MD.WEAPONS[id].name : id; };
export async function gearFlush(prof) {
  prof = prof || profile(); const g = gearRec(prof); if (!g || G7.busy || !g.pend.length) return null;
  const E = W.SLEco; if (!E || typeof E.op !== "function") { G7.next = wall() + 30000; return null; }
  G7.busy = true; let out = null;
  try {
    const cut = Date.now() - B7D.BACK; g.pend = g.pend.filter((x) => x && x.at > cut); const x = g.pend[0]; if (!x) return null;
    const r = await E.op("bdrop", { boss: x.b, at: x.at, idem: x.i }); const j = (r && r.j) || {};
    if (r && r.s === 200) {
      g.pend = g.pend.filter((y) => y !== x); const res = j.res || {}; out = res; G7.log.push({ b: x.b, res }); if (G7.log.length > 20) G7.log.shift();
      if (res.drop) { g.got[res.drop] = Date.now(); const cos = !MD.WEAPONS[res.drop];
        toast("\u2728 BOSS DROP: " + gearName(res.drop) + (cos ? " (wear it from Item Shop \u203a My Collection)" : " (on its way to your inventory)"), "loot"); sfx("levelup"); }
      save(); G7.next = g.pend.length ? 0 : wall() + 60000;
    } else if (r && r.s >= 400 && r.s < 500 && !j.rewardsOff && r.s !== 429) { g.pend = g.pend.filter((y) => y !== x); save(); G7.next = 0; }
    else G7.next = wall() + (j.rewardsOff ? 10 * 60000 : 60000);
  } catch (e) { G7.next = wall() + 60000; } finally { G7.busy = false; }
  return out;
}
// the Azure Sovereign (up100) counts its wins in its own module: a new win there is a real Sovereign win
function sovereignWatch(prof) {
  if (!G7.sovMod) { if (G7.sovTry++ < 20) import("./boss100.js?v=up100").then((m) => { G7.sovMod = m; }).catch(() => {}); return; }
  const S0 = G7.sovMod.S, n = S0 && S0.stats ? S0.stats.wins | 0 : 0; if (G7.sovSeen < 0) { G7.sovSeen = n; return; }
  if (n > G7.sovSeen) { G7.sovSeen = n; gearReport("sovereign", prof); }
}

/* ---------------------------------------------------------------- per frame */
export function envBlock() {
  const g = game(), pl = g && g.player, SL = W.SL;
  if (!g || !pl || !SL || !SL.playing) return "env";
  try { if (SL.bw && SL.bw.active) return "world"; if (W.document && document.body && document.body.classList && document.body.classList.contains("bwOn")) return "world"; } catch (e) {}
  if (SL.inside && SL.inside.active) return "inside"; if (pl.dead) return "dead"; return "";
}
let _pinT = 0, _regT = 0;
export function tickBody(t) {
  let dt = (t - S.lastT) / 1000; dt = dt > 0 ? Math.min(.05, dt) : .016; S.lastT = t; S.frame++;
  const prof = profile(), g = game();
  if (!on()) { if (S.fight) end("off"); for (const e of S.mobs.slice()) despawn(e, "off"); return; }
  if (prof !== S.prof) { if (S.fight && S.fight.prof !== prof) end("left"); for (const id in S.sites) { if (S.sites[id]) freeTree(S.sites[id].G); S.sites[id] = null; } S.prof = prof; S.notified = {}; }
  if (g !== S.game) { if (S.fight && S.fight.e && S.fight.e.game !== g) end("left"); for (const e of S.mobs.slice()) if (e.game !== g) despawn(e, "game"); S.sites = {}; S.game = g; }
  const blk = envBlock(); if (blk === "env") return; const pl = g.player;
  if (t - _pinT > 1000) { _pinT = t; wrapPins(); }
  if (t - _regT > 3000) { _regT = t; registerWeapons(); sovereignWatch(prof); if (wall() >= G7.next) gearFlush(prof); }
  hazardStep(dt);
  for (let i = S.mobs.length - 1; i >= 0; i--) { const e = S.mobs[i]; if (g.enemies && g.enemies.indexOf(e) < 0) { S.mobs.splice(i, 1); hazardsClear(e); } }
  if (S.fight) {
    const F = S.fight; if (!F.ended) {
      if (pl.dead || blk === "dead") { end("dead"); return; }
      if (blk === "world" || blk === "inside") { end("left"); return; }
      if (F.e && !F.e.dead && g.enemies && g.enemies.indexOf(F.e) < 0) { end("left"); return; }
      const d = hyp(pl.pos.x - F.cx, pl.pos.z - F.cz); if (d > F.R + 12) { F.outT += dt; if (F.outT > 3) { end("left"); return; } } else F.outT = 0;
    }
  }
  if (blk) return;
  if (S.frame % 20 === 1) { siteStep(pl, prof); notify(prof, pl); }
  siteAnim(t / 1000);
  spawnStep(pl, prof, dt);
}
const raf = (f) => { try { if (typeof W.requestAnimationFrame === "function") return W.requestAnimationFrame(f); } catch (e) {} return setTimeout(() => f(now()), 16); };
function tick(t) { try { tickBody(t); } catch (e) { if (!S.err++) console.warn("boss107 tick", e); } if (S.attached) raf(tick); }
export const api = {
  VER, BOSSES, TYPES, registry, start: (id) => start(id), stop: () => end("left"), gate: (id) => gate(id),
  fight: () => { const F = S.fight; return F ? { id: F.id, phase: F.phase, hp: F.e.hp, maxHp: F.e.maxHp, busy: F.busy && F.busy.id, veil: !!F.veil, t: F.t } : null; },
  grant: (id) => { const p = profile(); if (!p || !p.godmode) return false; return start(id, true); },
  spawnHere: (id) => { const p = profile(), g = game(), pl = g && g.player; if (!p || !p.godmode || !pl) return null; return spawnMob(id, pl.pos.x + 8, pl.pos.z + 8, { keep: true }); },
};
export function hooks() {
  W.__SLb107ix = (pl) => { try { return ixHook(pl); } catch (e) { return null; } };
  W.__SLb107bar = () => { try { return barHook(); } catch (e) { return null; } };
  W.__SLb107kill = (e) => { try { return killHook(e); } catch (x) { return !!(e && e.b107boss); } };
  wrapPins();
  if (W.SL) { W.SL.b107 = registry; W.SL.clanBosses = api; }
  W.SLBestiary = registry; W.SLClanBosses = api;
}
function attach() { const g = game(); if (g && g.scene && W.SL && W.SL.playing && !S.attached) { hooks(); S.attached = true; S.lastT = now(); raf(tick); return; } S.timer = setTimeout(attach, 1000); }
export function boot() { if (S.booted) return; S.booted = true; hooks(); attach(); }
if (!W.__up107NoBoot) { try { boot(); } catch (e) { console.warn("boss107 boot", e); } }
