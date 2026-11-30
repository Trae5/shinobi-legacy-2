// mythic_jutsu.js (up72) - the four Mythic jutsu inside the game's own jutsu framework.
// Registration: JUTSU table entries (custom + secret: no element lock, never handed out by scrolls or /givejutsu),
// JUTSU_FX handlers (called by the game's cast state after the 0.38 s hand signs, with the caster's jutsu scaling),
// a chained __SL2castGate (ownership, cooldown floor, preflight so a cast that can't work never spends its cooldown).
// Damage goes through the game's own applyHit (i-frames, evade, block x0.25 from the front, armour, knockback, stun),
// against the same fighter lists every other jutsu uses. Each cast's world logic runs through a small W adapter so the
// shop preview can play the same timeline against a dummy without touching the game.
import { BAL, Gate, lineBlocked, safeAt, validTeleport, clampTeleport, besideTarget, blastDamage, heavenfallPoints, evCode, evDecode, JUTSU_IDS } from "./mythic_core.js?v=up72";
import * as FX from "./mythic_fx.js?v=up72";
import { ITEMS } from "./mythic_data.js?v=up72";

export const gate = new Gate();
export const LOG = [];   // test hook: what each cast did (hits, blocks, interrupts)
const log = (e) => { LOG.push(e); if (LOG.length > 200) LOG.shift(); };
const TL = [];           // running timelines {t, step(dt) -> false when done, W}
export const running = () => TL.length;
export function tick(dt) { for (let i = TL.length - 1; i >= 0; i--) { const r = TL[i]; let go = false; try { go = r.step(dt) !== false; } catch (e) { go = false; if (globalThis.SL_DEBUG) console.warn("mythic", e); } if (!go) TL.splice(i, 1); } }
export function clearAll(W) { for (let i = TL.length - 1; i >= 0; i--) if (!W || TL[i].W === W) { try { TL[i].cancel && TL[i].cancel(); } catch (e) {} TL.splice(i, 1); } }
const run = (W, step, cancel) => { const r = { W, step, cancel }; TL.push(r); return r; };

/* ------------------------------------------------------------------ registration */
const NAT = { jt_crimson_cataclysm: ["Mythic · Crimson", "#e0283c"], jt_heavenfall: ["Mythic · Crimson · Ultimate", "#e0283c"], jt_voidstep: ["Mythic · Void", "#9b6cff"], jt_thousandfold: ["Mythic · Void · Ultimate", "#9b6cff"] };
export function defs() {
  const o = {};
  for (const id of JUTSU_IDS) { const b = BAL[id], it = ITEMS[id]; o[id] = { id, power: b.power || (id === "jt_heavenfall" ? b.strikes.reduce((a, s) => a + s[2], 0) : id === "jt_thousandfold" ? b.slashes * b.slashPow + b.finalPow : 0), name: it.name, nature: NAT[id][0], type: "Mythic", cost: b.cost, cooldown: b.cooldown, icon: it.icon, color: NAT[id][1], desc: it.desc.split(". ")[0] + ". " + it.gameplay, custom: true, secret: true, mythic: 1 }; }
  return o;
}
export function register(ctx, opts) {
  const J = ctx.JUTSU, FXT = ctx.JUTSU_FX; if (!J || !FXT) return false;
  const D = defs(); for (const id in D) { if (!J[id] || !J[id].mythic) J[id] = D[id]; FXT[id] = (game, caster, scale) => cast(gameW(game, (opts.ctx && opts.ctx()) || ctx, opts), caster, id, scale); }
  const prev = globalThis.__SL2castGate;
  if (!(prev && prev.__myth)) {
    const f = function (p, id, def) {
      if (prev && !prev.__myth) { try { if (!prev(p, id, def)) return false; } catch (e) {} }
      if (!JUTSU_IDS.includes(id)) return true;
      const r = preflight(p, id, opts); if (!r.ok) { globalThis.__SL2castMsg = r.why; return false; }
      return true;
    };
    f.__myth = 1; f.__prev = prev; globalThis.__SL2castGate = f;
  }
  return true;
}
function preflight(p, id, opts) {
  const g = gate.check(id, opts.owns(id), opts.preview()); if (!g.ok) return g;
  const game = p && p.game; if (!game) return { ok: true };
  const W = gameW(game, opts.ctx(), opts);
  if (id === "jt_voidstep") { const d = voidDest(W, p); if (!d) return { ok: false, why: "No clear path for Voidstep" }; }
  if (id === "jt_thousandfold") { if (!pickTarget(W, p, BAL.jt_thousandfold.range, -1)) return { ok: false, why: "No target in range" }; }
  return { ok: true };
}

/* ------------------------------------------------------------------ world adapter */
// zones: village core (combat-free for players), plus any the owner sets in SLMythic.safeZones
export function safeZones(ctx) {
  const z = []; try { const L = ctx.LOC || (ctx.TER && ctx.TER.LOC), r = ctx.VILLAGE_R || (ctx.TER && ctx.TER.VILLAGE_R) || 38; if (L && L.village) z.push({ x: L.village[0], z: L.village[1], r, name: "village" }); } catch (e) {}
  try { for (const s of (globalThis.SLMythic && globalThis.SLMythic.safeZones) || []) if (s && isFinite(s.x) && isFinite(s.z) && s.r > 0) z.push(s); } catch (e) {}
  return z;
}
const WCACHE = new WeakMap();
export function gameW(game, ctx, opts) {
  let W = WCACHE.get(game); if (W && W.ctx === ctx) return W;
  const TER = ctx.TER || {}, cols = typeof TER.colliders === "function" ? TER.colliders() : (TER.colliders || []);
  W = {
    game, ctx, real: true, E: opts.engine(game),
    get cols() { return typeof TER.colliders === "function" ? TER.colliders() : cols; },
    inCol: TER.inCollider || undefined, groundAt: ctx.groundAt || TER.groundAt || ((x, z) => 0),
    get zones() { return safeZones(ctx); },
    locked: (x, z) => { try { return !!(globalThis.__SL2tpLocked && globalThis.__SL2tpLocked(x, z)); } catch (e) { return false; } },
    foes(team) { return game.fightersOf(team === "player" ? "enemy" : "player").filter((e) => e && !e.dead); },
    hit(t, o) { try { return ctx.applyHit(game, t, o); } catch (e) { return "error"; } },
    shake(a, src) { try { const pl = game.player; if (!src || !pl || Math.hypot(pl.pos.x - src.x, pl.pos.z - src.z) < 25) game.shake(a); } catch (e) {} },
    sfx(k) { try { ctx.sfx && ctx.sfx[k] && ctx.sfx[k](); } catch (e) {} },
    emit(code) { try { code && ctx.bus.emit("ckev", { k: "ck", id: code }); } catch (e) {} },
    toast(text) { try { ctx.bus.emit("toast", { text, kind: "warn" }); } catch (e) {} },
    isLocal: (c) => c === game.player,
  };
  WCACHE.set(game, W); return W;
}

/* ------------------------------------------------------------------ helpers */
const fwd = (c) => ({ x: Math.sin(c.yaw || 0), z: Math.cos(c.yaw || 0) });
function handPos(c, out) {
  const T = out; try { const el = c.model && c.model.parts && c.model.parts.armR && c.model.parts.armR.el; if (el) { el.updateWorldMatrix(true, false); const e = el.matrixWorld.elements; const f = fwd(c); return { x: e[12] + f.x * .35, y: e[13] - .15, z: e[14] + f.z * .35 }; } } catch (e) {}
  const f = fwd(c); return { x: c.pos.x + f.x * .7, y: c.pos.y + 1.3, z: c.pos.z + f.z * .7 };
}
// nearest valid foe within range, in front (dot > cone; -1 = any direction), visible, not veiled
export function pickTarget(W, c, range, cone = .2) {
  let best = null, bd = range; const f = fwd(c);
  for (const e of W.foes(c.team)) {
    if (e.veiled && !e.rinSeen) continue; const dx = e.pos.x - c.pos.x, dz = e.pos.z - c.pos.z, d = Math.hypot(dx, dz); if (d > bd || d < .01) continue;
    if (e.isDummy && d > 6 && cone > -1) continue;
    if (cone > -1 && (dx * f.x + dz * f.z) / d < cone) continue;
    if (lineBlocked({ x: c.pos.x, y: c.pos.y + 1.2, z: c.pos.z }, { x: e.pos.x, y: e.pos.y + 1.2, z: e.pos.z }, W)) continue;
    best = e; bd = d;
  }
  return best;
}
const isPlayer = (e) => e && (e.team === "player" || e.isRemote || e.remote);
const safeFor = (W, e) => isPlayer(e) && safeAt(W.zones, e.pos.x, e.pos.z);
// the caster holds the cast pose while channelling; anything that moves it out of "cast" (hit, stun, dodge, death) interrupts
function holdCast(c, maxT = .3) { if (c.state !== "cast" || c.dead || (c.stunT || 0) > 0) return false; if (c.t > maxT) c.t = maxT; return true; }
function interrupted(W, c, id, fx) {
  gate.refund(id, .5); if (c.cool && c.cool[id] > 0) c.cool[id] = BAL[id].cooldown * .5;
  log({ id, ev: "interrupt" }); try { fx && fx(); } catch (e) {} if (W.isLocal(c)) W.toast(ITEMS[id].name + " was interrupted");
}

/* ------------------------------------------------------------------ cast entry */
export function cast(W, c, id, scale = 1, remote = null) {
  if (!c || !c.pos) return; if (!remote && W.isLocal(c)) gate.mark(id);
  const s = Math.max(.1, +scale || 1);
  if (id === "jt_crimson_cataclysm") return cataclysm(W, c, s, remote);
  if (id === "jt_heavenfall") return heavenfall(W, c, s, remote);
  if (id === "jt_voidstep") return voidstep(W, c, remote);
  if (id === "jt_thousandfold") return thousandfold(W, c, s, remote);
}

/* ------------------------------------------------------------------ Crimson Cataclysm */
function cataclysm(W, c, scale, remote) {
  const B = BAL.jt_crimson_cataclysm, E = W.E, real = W.real && !remote; let t = 0, phase = 0, ball = null, pos = null, dir = null, trav = 0;
  // other players' casts start at the launch (their hand signs and charge were already shown from the jutsu event)
  const charge = E && !remote && FX.cataCharge(E, () => handPos(c), B.charge);
  if (real) W.sfx("rinCharge");
  return run(W, (dt) => {
    t += dt;
    if (phase === 0) {
      if (real && !holdCast(c)) { charge && charge.stop(); interrupted(W, c, "jt_crimson_cataclysm"); return false; }
      if (!remote && t < B.charge) return true;
      phase = 1; charge && charge.stop(); pos = handPos(c);
      // aim once at launch (assist toward a foe in front), then fly straight: no tracking
      let aim = null;
      if (remote) aim = remote; else { const tg = pickTarget(W, c, B.range, .5); aim = tg ? { x: tg.pos.x, y: tg.pos.y + 1, z: tg.pos.z } : null; }
      if (aim) { const dx = aim.x - pos.x, dz = aim.z - pos.z, L = Math.hypot(dx, dz) || 1; dir = { x: dx / L, y: 0, z: dz / L }; } else { const f = fwd(c); dir = { x: f.x, y: 0, z: f.z }; }
      if (real) { const end = { x: pos.x + dir.x * B.range, z: pos.z + dir.z * B.range }; W.emit(evCode("jt_crimson_cataclysm", end.x, end.z, pos.y)); }
      ball = E && FX.cataBall(E); W.sfx("fire"); log({ id: "jt_crimson_cataclysm", ev: "launch", t, dir });
      return true;
    }
    if (phase === 1) {
      const step = B.speed * dt, nx = pos.x + dir.x * step, nz = pos.z + dir.z * step, ny = pos.y;
      const blk = lineBlocked(pos, { x: nx, y: ny, z: nz }, W, .1);
      let hitE = null; if (!blk && real) for (const e of W.foes(c.team)) { const d = Math.hypot(e.pos.x - nx, e.pos.z - nz); if (d < B.radius + (e.radius || .5) && Math.abs(e.pos.y + 1 - ny) < 2) { hitE = e; break; } }
      pos = blk ? { x: blk.x - dir.x * .3, y: blk.y, z: blk.z - dir.z * .3 } : { x: nx, y: ny, z: nz }; trav += step;
      ball && ball.set(vec(W, pos), dt);
      if (blk || hitE || trav >= B.range) { ball && ball.kill(); explode(W, c, pos, scale, real, blk ? blk.by : hitE ? "enemy" : "range"); return false; }
      return true;
    }
    return false;
  }, () => { charge && charge.stop(); ball && ball.kill(); });
}
function vec(W, p) { const T = W.ctx && W.ctx.T3; return T ? new T.Vector3(p.x, p.y, p.z) : { ...p, copy() {} }; }
function explode(W, c, p, scale, real, by) {
  const B = BAL.jt_crimson_cataclysm, E = W.E, gy = W.groundAt(p.x, p.z), at = { x: p.x, y: Math.max(gy, p.y - 1.2), z: p.z };
  E && FX.cataBoom(E, vec(W, at), B.blast); W.sfx("boom"); W.sfx("rinBlast"); W.shake(.45, at);
  const out = { id: "jt_crimson_cataclysm", ev: "explode", at, by, hits: [] };
  if (real) for (const e of W.foes(c.team)) {
    const d = Math.hypot(e.pos.x - at.x, e.pos.z - at.z); if (d > B.blast + (e.radius || .5) || Math.abs(e.pos.y - at.y) > 4) continue;
    if (lineBlocked({ x: at.x, y: at.y + 1, z: at.z }, { x: e.pos.x, y: e.pos.y + 1, z: e.pos.z }, W)) { out.hits.push({ e, r: "wall" }); continue; }
    if (safeFor(W, e)) { out.hits.push({ e, r: "safe" }); continue; }
    const dmg = blastDamage(B.power, scale, d, B.blast, B.edge, e.radius || .5), k = dmg / (B.power * scale);
    out.hits.push({ e, dmg, r: W.hit(e, { dmg, from: c, knock: B.knock * k, stun: B.stun, kind: "jutsu" }) });
  }
  log(out); return out;
}

/* ------------------------------------------------------------------ Ruination: Heavenfall */
function heavenfall(W, c, scale, remote) {
  const B = BAL.jt_heavenfall, E = W.E, real = W.real && !remote; let t = 0, phase = 0, pts = null, ctr = null, done = 0; const dealt = new Map();
  if (remote) ctr = { x: remote.x, z: remote.z };
  else {
    const tg = pickTarget(W, c, B.castRange, .3), f = fwd(c);
    let x = tg ? tg.pos.x : c.pos.x + f.x * 12, z = tg ? tg.pos.z : c.pos.z + f.z * 12;
    const d = Math.hypot(x - c.pos.x, z - c.pos.z); if (d > B.castRange) { x = c.pos.x + (x - c.pos.x) * B.castRange / d; z = c.pos.z + (z - c.pos.z) * B.castRange / d; }
    const blk = lineBlocked({ x: c.pos.x, y: c.pos.y + 1.5, z: c.pos.z }, { x, y: W.groundAt(x, z) + 1.5, z }, W);   // the area can't be placed behind a wall
    if (blk) { x = blk.x - Math.sin(c.yaw) * .8; z = blk.z - Math.cos(c.yaw) * .8; }
    ctr = { x, z };
  }
  ctr.y = W.groundAt(ctr.x, ctr.z);
  const yaw = remote ? (remote.extra / 36) * Math.PI * 2 : (c.yaw || 0);
  E && FX.hfGather(E, c.pos, B.raise); W.sfx("originStart");
  return run(W, (dt) => {
    t += dt;
    if (phase === 0) {
      if (real && t < B.raise && !holdCast(c)) { interrupted(W, c, "jt_heavenfall"); return false; }
      if (t < B.raise) return true;
      phase = 1; t = 0; pts = heavenfallPoints(ctr.x, ctr.z, yaw, B);
      if (real) W.emit(evCode("jt_heavenfall", ctr.x, ctr.z, ctr.y, Math.round(((yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2) * 36) % 36));
      if (E) { FX.hfSky(E, ctr, B.area, B.warn + B.strikes.length * B.gap + .8); for (const q of pts) FX.hfMark(E, q.x, W.groundAt(q.x, q.z), q.z, q.final ? B.finalR : B.strikeR, q.t, q.final); FX.hfMark(E, ctr.x, ctr.y, ctr.z, B.area, B.warn, false); }
      log({ id: "jt_heavenfall", ev: "telegraph", ctr, warn: B.warn });
      return true;
    }
    while (done < pts.length && t >= pts[done].t) { strike(W, c, pts[done], scale, real, dealt); done++; }
    return done < pts.length;
  });
}
function strike(W, c, q, scale, real, dealt) {
  const B = BAL.jt_heavenfall, E = W.E, y = W.groundAt(q.x, q.z), r = q.final ? B.finalR : B.strikeR;
  E && FX.hfStrike(E, q.x, y, q.z, r, q.final); W.sfx(q.final ? "rinJudgment" : "rinPillar"); if (q.final) W.sfx("boom"); W.shake(q.final ? .5 : .18, q);
  const out = { id: "jt_heavenfall", ev: "strike", final: q.final, at: { x: q.x, y, z: q.z }, hits: [] };
  if (real) for (const e of W.foes(c.team)) {
    const d = Math.hypot(e.pos.x - q.x, e.pos.z - q.z); if (d > r + (e.radius || .5)) continue;
    if (Math.abs(e.pos.y - y) > 3 || lineBlocked({ x: q.x, y: y + 1, z: q.z }, { x: e.pos.x, y: e.pos.y + 1, z: e.pos.z }, W)) { out.hits.push({ e, r: "terrain" }); continue; }
    if (safeFor(W, e)) { out.hits.push({ e, r: "safe" }); continue; }
    let dmg = blastDamage(q.power, scale, d, r, B.edge, e.radius || .5);
    if (isPlayer(e) && e.maxHp) { const cap = e.maxHp * B.playerCap, sofar = dealt.get(e) || 0; dmg = Math.max(0, Math.min(dmg, Math.floor(cap - sofar))); }
    if (dmg <= 0) { out.hits.push({ e, r: "cap" }); continue; }
    dealt.set(e, (dealt.get(e) || 0) + dmg);
    out.hits.push({ e, dmg, r: W.hit(e, { dmg, from: c, knock: q.final ? B.finalKnock : 2, launch: q.final ? B.finalLaunch : 0, stun: B.stun, kind: "jutsu" }) });
  }
  log(out); return out;
}

/* ------------------------------------------------------------------ Voidstep: Phantom Crossing */
export function voidDest(W, c) {
  const B = BAL.jt_voidstep, tg = pickTarget(W, c, B.assist, B.cone), from = { x: c.pos.x, y: c.pos.y, z: c.pos.z };
  let to; if (tg) { const s = besideTarget(c.pos, tg.pos, B.near); to = { x: s.x, y: tg.pos.y, z: s.z }; } else { const f = fwd(c); to = { x: c.pos.x + f.x * B.free, y: c.pos.y, z: c.pos.z + f.z * B.free }; }
  const v = validTeleport(from, to, W, B); if (v.ok) return { ...to, y: v.y, target: tg };
  const cl = clampTeleport(from, to, W, B); if (!cl || cl.k < .35) return null;
  return { ...cl, target: tg };
}
function voidstep(W, c, remote) {
  const B = BAL.jt_voidstep, E = W.E, real = W.real && !remote, from = { x: c.pos.x, y: c.pos.y, z: c.pos.z };
  const d = remote ? { x: remote.x, y: remote.y, z: remote.z } : voidDest(W, c);
  if (!d) { log({ id: "jt_voidstep", ev: "fail" }); if (real) { gate.refund("jt_voidstep", 1); if (c.cool) c.cool.jt_voidstep = 1; } return; }
  if (E) { FX.voidRipple(E, from, 1.1); if (c.model) FX.ghost(E, c.model, 0x9b6cff, .9, { a: .55, flicker: 1 }); FX.voidTrail(E, from, d); }
  W.sfx("rinBlink"); W.sfx("celWarp");
  if (real) {
    c.pos.x = d.x; c.pos.z = d.z; c.pos.y = Math.max(c.pos.y, d.y); if (c.vel) { c.vel.x = 0; c.vel.z = 0; } if (c.knock && c.knock.set) c.knock.set(0, 0, 0);
    c.invulnT = Math.max(c.invulnT || 0, B.iframe);
    if (d.target) c.yaw = Math.atan2(d.target.pos.x - c.pos.x, d.target.pos.z - c.pos.z);
    W.emit(evCode("jt_voidstep", d.x, d.z, d.y));
  }
  if (E) E.later(.08, () => FX.voidRipple(E, d, 1.1));
  log({ id: "jt_voidstep", ev: "blink", from, to: { x: d.x, y: d.y, z: d.z }, target: d.target || null });
  return d;
}

/* ------------------------------------------------------------------ Void Judgment: Thousandfold Rupture */
function thousandfold(W, c, scale, remote) {
  const B = BAL.jt_thousandfold, E = W.E, real = W.real && !remote;
  const tg = remote ? null : pickTarget(W, c, B.range, -1);
  if (!remote && !tg) { log({ id: "jt_thousandfold", ev: "fail" }); if (real) { gate.refund("jt_thousandfold", 1); if (c.cool) c.cool.jt_thousandfold = 1; } return; }
  const anchor = remote ? { x: remote.x, y: remote.y, z: remote.z } : { x: tg.pos.x, y: tg.pos.y, z: tg.pos.z };
  if (real) W.emit(evCode("jt_thousandfold", anchor.x, anchor.z, anchor.y));
  let t = 0, i = 0, fin = false; const root = c.model && c.model.root, wasVis = root ? root.visible : true, out = { id: "jt_thousandfold", ev: "combo", hits: [] };
  E && FX.voidRipple(E, c.pos, 1); W.sfx("celWarp");
  const show = () => { if (root) root.visible = wasVis; };
  const ends = B.vanish + B.slashes * B.gap;
  return run(W, (dt) => {
    t += dt;
    if (real && !holdCast(c)) { show(); interrupted(W, c, "jt_thousandfold", () => { out.ev = "interrupt"; log(out); }); return false; }
    if (t > .12 && root && root.visible && t < ends && !fin) { if (E) FX.ghost(E, c.model, 0x2a1650, ends - t, { a: .35, flicker: 1 }); root.visible = false; }   // vanish: a faint flicker stays where you are (you can still be hit there)
    const tp = tg ? tg.pos : anchor;
    while (i < B.slashes && t >= B.vanish + i * B.gap) {
      const a = i * 2.4 + .6, gp = { x: tp.x + Math.sin(a) * 1.6, y: tp.y, z: tp.z + Math.cos(a) * 1.6 }, yaw = a + Math.PI;
      if (E) { if (c.model && (i % 2 === 0 || !E.low)) { const g = FX.ghost(E, c.model, 0x9b6cff, .42, { a: .55 }); if (g) g.position.set(gp.x - c.pos.x, gp.y - c.pos.y, gp.z - c.pos.z); } FX.voidSlash(E, tp, yaw, false); }
      W.sfx("swing"); if (real) out.hits.push(slashHit(W, c, tg, anchor, B.slashPow * scale, .6));
      i++;
    }
    if (!fin && t >= ends) {
      fin = true; show();
      if (real && tg && !tg.dead) {   // reappear beside the target if that is a legal spot; otherwise where you vanished
        const s = besideTarget(c.pos, tg.pos, 1.4), v = validTeleport(c.pos, { x: s.x, y: tg.pos.y, z: s.z }, W, { ...BAL.jt_voidstep, assist: B.range + 2 });
        if (v.ok && Math.hypot(tg.pos.x - anchor.x, tg.pos.z - anchor.z) <= B.leash) { c.pos.x = s.x; c.pos.z = s.z; c.pos.y = Math.max(c.pos.y, v.y); c.yaw = Math.atan2(tg.pos.x - s.x, tg.pos.z - s.z); }
      }
      E && FX.voidSlash(E, tp, c.yaw || 0, true); W.sfx("crit"); W.sfx("rinRift"); W.shake(.3, tp);
      if (real) out.hits.push(slashHit(W, c, tg, anchor, B.finalPow * scale, B.finalKnock));
      log(out); return false;
    }
    return true;
  }, show);
}
function slashHit(W, c, tg, anchor, dmg, knock) {
  const B = BAL.jt_thousandfold;
  if (!tg || tg.dead) return { r: "gone" };
  if (Math.hypot(tg.pos.x - anchor.x, tg.pos.z - anchor.z) > B.leash) return { r: "left" };          // doesn't follow across the map
  if (lineBlocked({ x: c.pos.x, y: c.pos.y + 1.2, z: c.pos.z }, { x: tg.pos.x, y: tg.pos.y + 1.2, z: tg.pos.z }, W)) return { r: "wall" };
  if (safeFor(W, tg)) return { r: "safe" };
  const d = Math.round(dmg); return { dmg: d, r: W.hit(tg, { dmg: d, from: c, knock, stun: .08, kind: "jutsu" }) };
}

/* ------------------------------------------------------------------ other players' casts (visual only) */
export function remoteCast(W, rp, code) {
  const d = evDecode(code); if (!d || !rp || !rp.pos) return false;
  if (!JUTSU_IDS.includes(d.kind)) return d;   // elim / awaken / inspect are handled by the cosmetics layer
  const c = { pos: rp.pos, yaw: rp.yaw || 0, model: rp.model, team: "remote", state: "cast", t: 0 };
  cast({ ...W, real: false }, c, d.kind, 1, d);
  return d;
}

// another player's hand signs (the game's own "j" event): the charge-up a viewer needs to react to, visual only
export function remoteSigns(W, rp, id) {
  const E = W && W.E; if (!E || !rp || !rp.pos || !JUTSU_IDS.includes(id)) return false;
  const c = { pos: rp.pos, yaw: rp.yaw || 0, model: rp.model };
  if (id === "jt_crimson_cataclysm") FX.cataCharge(E, () => handPos(c), .38 + BAL.jt_crimson_cataclysm.charge);
  else if (id === "jt_heavenfall") FX.hfGather(E, rp.pos, .38 + BAL.jt_heavenfall.raise);
  else FX.voidRipple(E, rp.pos, .5);
  return true;
}
