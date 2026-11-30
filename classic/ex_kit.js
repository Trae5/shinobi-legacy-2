/* ============================================================
   Shinobi Legacy: Remastered - Exams 2, Phase 3 (up44): the shared exam kit.
   One director (checkpoints, stage cards, fail / rest / resume, promotion, results, ceremony hook)
   plus the reusable pieces the Jonin, Specialist, ANBU and Kage exams are built from:
   sites (kept clear of window.__SLquietZones), sealed arenas, cinematics, 1-v-1 and 2-v-1 fights on
   virtual health, real-HP waves, escort / protect targets, patrolling guards with vision cones,
   choice cards, hold meters, night overlay, allies.
   Lazy-loaded by ex_jonin.js / ex_spec.js / ex_anbu.js / ex_kage.js. Nothing runs in Soul Society.
   ============================================================ */
const W = globalThis;
const SLg = () => W.SL || null;

/* ---------- pure helpers ---------- */
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const c100 = x => clamp(Math.round(+x || 0), 0, 100);
export function rng(seed){ let a = seed >>> 0; return function(){ a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function shuffle(a, r){ a = a.slice(); r = r || Math.random; for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const first = n => String(n || "").split(" ")[0];
export function inCone(px, pz, yaw, x, z, range, half){ const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz); if(d > range) return false; if(d < .4) return true; let a = Math.atan2(dx, dz) - yaw; while(a > Math.PI) a -= Math.PI * 2; while(a < -Math.PI) a += Math.PI * 2; return Math.abs(a) <= half; }
/* a spot is quiet-zone-free when it keeps r (+ pad) away from every window.__SLquietZones entry */
export function quietFree(x, z, r, zones){ zones = zones || (Array.isArray(W.__SLquietZones) ? W.__SLquietZones : []); for(const q of zones){ if(!q || !isFinite(q.x) || !isFinite(q.z)) continue; if(Math.hypot(x - q.x, z - q.z) < (+q.r || 0) + r + 4) return false; } return true; }

/* ============================================================ runtime ============================================================ */
export let api = null, ar = null, ctx = null;
export const K = {};          // exam modules register their stage probes through ctx.probe

export function inputOff(){ api.lockInput ? api.lockInput(ctx) : null; }
export function inputOn(){ api.unlockInput ? api.unlockInput(ctx) : null; }
export const player = () => { const s = SLg(); return s && s.game && s.game.player; };
export const game = () => { const s = SLg(); return s && s.game; };
export const say = (who, text, kind) => api.toast((who ? who + ": " : "") + text, kind || "good");
export function hold(pl){ if(!pl) return; pl.vel && pl.vel.set && pl.vel.set(0, 0, 0); pl.vy = 0; if(pl.knock && pl.knock.set) pl.knock.set(0, 0, 0); }
export function place(pl, x, z, yaw){ if(!pl) return; pl.pos.set(x, 0, z); try{ const k = W.__SL2ex2k; k && k.push && k.push(pl.pos, .45); }catch(e){} pl.pos.y = ar.gy(pl.pos.x, pl.pos.z) + .1; if(yaw !== undefined) pl.yaw = yaw; hold(pl); try{ ar.faceCam && ar.faceCam(pl); }catch(e){} }
export function lvl(min){ return Math.max(min || 10, (ctx.p.level || 10) | 0); }
export const down = f => !f || f.dead || f.removed || !(f.hp > 0);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function css(){
  if(typeof document === "undefined" || document.getElementById("ex2kCss")) return;
  const s = document.createElement("style"); s.id = "ex2kCss";
  s.textContent = ".ex2kVs{position:fixed;left:50%;top:52px;transform:translateX(-50%);z-index:9630;width:min(420px,80vw);font:700 .78rem 'Segoe UI',system-ui,sans-serif;color:#f4ecdc;text-align:center;text-shadow:0 1px 4px #000}"
    + ".ex2kVs .bar{height:9px;border-radius:6px;background:rgba(0,0,0,.6);border:1px solid rgba(233,192,106,.5);overflow:hidden;margin-top:3px}.ex2kVs .fill{height:100%;background:linear-gradient(90deg,#ff6a3a,#ffd23a);width:100%}.ex2kVs.ally .fill{background:linear-gradient(90deg,#3ad17a,#9fe0a0)}"
    + ".ex2kNight{position:fixed;inset:0;z-index:9620;pointer-events:none;background:radial-gradient(55% 50% at 50% 55%,rgba(4,8,24,.1),rgba(2,4,14,.9));opacity:0;transition:opacity 1.2s ease}.ex2kNight.on{opacity:1}"
    + ".ex2kOrders{position:fixed;left:50%;bottom:4vh;transform:translateX(-50%);z-index:9632;display:flex;gap:8px}.ex2kOrders .ex2Btn.on{box-shadow:0 0 14px #ffd23a;background:#fff2b0}"
    + ".ex2kMeter{position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:9630;width:min(360px,70vw);font:700 .74rem 'Segoe UI',system-ui,sans-serif;color:#f4ecdc;text-align:center;text-shadow:0 1px 3px #000}"
    + ".ex2kMeter .bar{height:8px;border-radius:6px;background:rgba(0,0,0,.6);border:1px solid rgba(233,192,106,.4);overflow:hidden;margin-top:3px;position:relative}.ex2kMeter .fill{height:100%;background:#8fc8ff;width:0}.ex2kMeter .zone{position:absolute;top:0;bottom:0;background:rgba(58,209,122,.35)}"
    + ".ex2kGrid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:8px 0}.ex2kGrid .ex2Opt{text-align:center;font-size:1.3rem}"
    + ".ex2kTbl{display:grid;grid-template-columns:1fr auto;gap:4px 10px;font-size:.82rem;margin:8px 0}.ex2kTbl b{color:#fff;text-align:right}"
    + ".ex2kVote{display:flex;gap:6px;margin:8px 0}.ex2kVote span{flex:1;text-align:center;padding:8px 2px;border-radius:8px;border:1px solid rgba(233,192,106,.3);font-size:.7rem}.ex2kVote span.y{background:rgba(58,209,122,.35);border-color:#3ad17a}.ex2kVote span.n{background:rgba(120,30,30,.4)}";
  (document.head || document.body).append(s);
}
export function setup(apiIn, arIn){ api = apiIn; ar = arIn; css(); }

/* ---------- sites: a big clear field, same spot every sitting, never inside a quiet zone ---------- */
export function site(key, minR){
  const g = game(), cur = ctx.cur, pl = player(); key = key || "site";
  cur.data.sites = cur.data.sites || {};
  const s0 = cur.data.sites[key]; if(s0 && s0.vid === (g && g.villageId) && quietFree(s0.x, s0.z, s0.R)) return s0;
  const area = (x, z, R) => quietFree(x, z, R) && ar.clearSpot(x, z, 1.5) && ar.clearSpot(x, z, R * .35) && ar.clearSpot(x, z, R * .7) && ar.clearSpot(x, z, R);
  const a0 = ar.academySite(); const ox = a0 ? a0.door.x : pl.pos.x, oz = a0 ? a0.door.z : pl.pos.z;
  const salt = { site: 0, b: 1.3, c: 2.6, d: 3.9 }[key] || 0;
  let best = null;
  for(const R of [minR || 22, (minR || 22) * .82, (minR || 22) * .66]){ for(let d = 40; d <= 200 && !best; d += 14) for(let k = 0; k < 12 && !best; k++){ const a = k / 12 * Math.PI * 2 + d * .07 + salt, x = ox + Math.sin(a) * d, z = oz + Math.cos(a) * d; if(area(x, z, R)) best = { x, z, R }; } if(best) break; }
  if(!best){ let x = pl.pos.x + Math.sin(pl.yaw || 0) * 26, z = pl.pos.z + Math.cos(pl.yaw || 0) * 26; for(let i = 0; i < 24 && !quietFree(x, z, 16); i++){ x += 30; } best = { x, z, R: 16, blocked: 1 }; }
  const ux = best.x - ox, uz = best.z - oz, ul = Math.hypot(ux, uz) || 1;
  const out = { x: best.x, z: best.z, R: best.R, ux: ux / ul, uz: uz / ul, vid: g && g.villageId };
  cur.data.sites[key] = out; return out;
}
/* while an exam runs, its arena is a quiet zone too (random encounters stay away) */
function quietMine(a){ try{ const q = (Array.isArray(W.__SLquietZones) ? W.__SLquietZones : []).filter(z => !String(z && z.id || "").startsWith("exams2:")); if(a) q.push({ id: "exams2:arena", x: a.cx, z: a.cz, r: a.r + 6 }); W.__SLquietZones = q; }catch(e){} }

/* ---------- arena, models, foes ---------- */
export function newArena(x, z, r, o){
  try{ ctx.arena && ctx.arena.dispose(); }catch(e){}
  const a = ctx.arena = new ar.Arena(api, Object.assign({ x, z, r }, o || {})); a.abortCb = why => abort(why); quietMine(a); return a;
}
export function tagged(m, text, col){ const t = m && ar.label(text, col || "#ffe27a", 28); if(t){ t.position.y = 2.35; m.root.add(t); } return m; }
export function grunt(x, z, lv, text, ap){
  const k = W.__SL2ex2k, g = game(); if(!k || !k.foe || !g) return null;
  const f = k.foe(g, { kind: "rogue", home: ar.v3(x, 0, z), level: Math.max(1, lv | 0), outline: g.quality === "high" });
  f.ex2 = 1; f.adminSpawn = !0; f.name = text;
  try{ if(ap){ const m = ar.model(ap); if(m){ g.scene.remove(f.model.root); if(f.hpBar && f.hpBar.bg){ f.hpBar.bg.parent && f.hpBar.bg.parent.remove(f.hpBar.bg); m.root.add(f.hpBar.bg); } f.model = m; g.scene.add(m.root); } } }catch(e){}
  try{ f.tag && f.tag.parent && f.tag.parent.remove(f.tag); const t = ar.label(text, "#ff9a7a", 26); if(t){ t.position.y = 2.3; f.model.root.add(t); f.tag = t; } }catch(e){}
  g.enemies.push(f); ctx.arena.foes.push(f); return f;
}
export function vset(f, max){ f.ex2v = { hp: max, max }; f.maxHp = f.hp = 1e6; return f; }
export function vtake(f){ if(!f || !f.ex2v) return 0; const d = Math.max(0, 1e6 - (+f.hp || 0)); f.hp = 1e6; if(f.dead) f.dead = false; return d; }
/* a named fighter in any look, on virtual health (never dies through the game, never drops loot) */
export function boss(look, name, x, z, lv, mul, label, style){
  const st = style || (api.STYLES && api.STYLES[look && look.style]) || {};
  const f = ctx.arena.fighter({ name, ap: look.ap || look }, x, z, lv, st); if(!f) return null;
  vset(f, Math.round((70 + 14 * lv) * (mul || 1))); f.dmg = Math.max(1, Math.round((8 + lv * 1.5) * (st.dmg || 1) * .85));
  if(label !== false){ try{ f.tag && f.tag.parent && f.tag.parent.remove(f.tag); const t = ar.label(label || name, "#ffd34a", 30); if(t){ t.position.y = 2.45; f.model.root.add(t); f.tag = t; } }catch(e){} }
  return f;
}
export function vsBar(name, ally){
  const nm = api.el("div", {}, name), fill = api.el("div", { class: "fill" });
  const el = api.el("div", { class: "ex2kVs" + (ally ? " ally" : ""), id: ally ? "ex2kAlly" : "ex2kVs" }, nm, api.el("div", { class: "bar" }, fill));
  if(ally) el.style.top = "92px";
  document.body.append(el);
  return { set(pct, txt){ fill.style.width = Math.round(clamp(pct, 0, 1) * 100) + "%"; if(txt !== undefined) nm.textContent = txt; }, remove(){ el.remove(); } };
}
export function meter(label, zone){
  const nm = api.el("div", {}, label), fill = api.el("div", { class: "fill" }), bar = api.el("div", { class: "bar" });
  if(zone){ const z = api.el("div", { class: "zone" }); z.style.left = zone[0] * 100 + "%"; z.style.width = (zone[1] - zone[0]) * 100 + "%"; bar.append(z); }
  bar.append(fill); const el = api.el("div", { class: "ex2kMeter", id: "ex2kMeter" }, nm, bar); document.body.append(el);
  return { set(p, t, col){ fill.style.width = Math.round(clamp(p, 0, 1) * 100) + "%"; if(col) fill.style.background = col; if(t !== undefined) nm.textContent = t; }, remove(){ el.remove(); } };
}
export function nightOn(){ let n = document.getElementById("ex2kNight"); if(!n){ n = api.el("div", { class: "ex2kNight", id: "ex2kNight" }); document.body.append(n); setTimeout(() => n.classList.add("on"), 30); } return n; }
export function nightOff(){ try{ const n = document.getElementById("ex2kNight"); n && n.remove(); }catch(e){} }
export function mkAllies(list, x, z){ return list.map((s, i) => { const m = ctx.arena.model(s.ap, x + (i % 2 ? 1.4 : -1.4), z - 1.4 - Math.floor(i / 2), 0); tagged(m, "🤝 " + s.name, "#9fe0a0"); return m ? { m, s, cd: 1 + i * .4, i, hp: s.hp || 100, max: s.hp || 100, down: false } : null; }).filter(Boolean); }
/* allies follow a point (or the player) and chip at the nearest foe */
export function allyTick(allies, dt, foes, follow, mode){
  const pl = player(); if(!pl) return;
  const fx = Math.sin(pl.yaw || 0), fz = Math.cos(pl.yaw || 0);
  for(const a of allies){ if(a.down) continue; const side = a.i % 2 ? 1 : -1, row = 1.8 + Math.floor(a.i / 2) * 1.2;
    const anchor = follow || pl.pos; let tx = anchor.x - fx * row + fz * 1.5 * side, tz = anchor.z - fz * row - fx * 1.5 * side;
    if(mode === "hold" && a.holdAt){ tx = a.holdAt.x; tz = a.holdAt.z; }
    const r = a.m.root.position;
    let target = null, bd = mode === "focus" ? 30 : 7; for(const f of foes()){ if(down(f)) continue; const e = Math.hypot(f.pos.x - r.x, f.pos.z - r.z); if(mode === "focus" && f.ex2focus){ target = f; break; } if(e < bd){ bd = e; target = f; } }
    if(mode === "focus" && target){ tx = target.pos.x - 1.2; tz = target.pos.z - 1.2; }
    const dx = tx - r.x, dz = tz - r.z, d = Math.hypot(dx, dz);
    if(d > 24){ r.x = tx; r.z = tz; } else if(d > .4){ const st = Math.min(d, dt * (d > 4 ? 7 : 4.5)); r.x += dx / d * st; r.z += dz / d * st; a.m.root.rotation.y = Math.atan2(dx, dz); }
    r.y = ar.gy(r.x, r.z); a.m.ex2State = d > .4 ? "run" : "idle"; a.m.ex2Speed = d > .4 ? 6 : 0;
    a.cd -= dt; if(a.cd > 0) continue;
    if(target && Math.hypot(target.pos.x - r.x, target.pos.z - r.z) < 2.6){ a.cd = 1.6; a.m.root.rotation.y = Math.atan2(target.pos.x - r.x, target.pos.z - r.z); a.m.ex2State = "light"; ar.sparks(target.pos.x, target.pos.y + 1.2, target.pos.z, 0x9fe0a0, 8);
      if(target.ex2v) target.ex2v.hp -= target.ex2v.max * .025; else target.hp = Math.max(0, target.hp - Math.max(8, target.maxHp * .12)); target.aggro = true; }
    else a.cd = .4; }
}
/* foes that are not fighting the player walk to a target (caravan, gate, ally) and hurt it when close */
export function foeSeek(foes, dt, tgt, dps, reach){
  const pl = player(); let hurt = 0;
  for(const f of foes){ if(down(f)) continue; const near = pl && Math.hypot(f.pos.x - pl.pos.x, f.pos.z - pl.pos.z) < 4.5;
    if(near){ f.aggro = true; continue; }
    f.aggro = false; try{ f.home && f.home.set && f.home.set(tgt.x, f.home.y || 0, tgt.z); }catch(e){} const dx = tgt.x - f.pos.x, dz = tgt.z - f.pos.z, d = Math.hypot(dx, dz);
    if(d > (reach || 1.8)){ const st = Math.min(d, dt * (f.speed || 3) * .8); f.pos.x += dx / d * st; f.pos.z += dz / d * st; f.yaw = Math.atan2(dx, dz); try{ f.setState && f.state !== "run" && f.setState("run"); }catch(e){} }
    else { hurt += dps * dt; try{ f.setState && f.state !== "light" && f.setState("light"); }catch(e){} } }
  return hurt;
}

/* ---------- patrolling guards with vision cones ---------- */
/* defs: [{ route:[[x,z],...], look, name, range, half, speed }]; returns { tick(dt) -> who|null, seenBy(x,z,boost), list, dispose } */
export function guards(arena, defs, o){
  o = o || {}; const T = ar.T(); const coneM = ar.mat(0xff5a3a, { basic: 1, transparent: true, opacity: .2, double: 1, depthWrite: false });
  const R = ctx.R;
  const list = defs.map((d, k) => { const [x, z] = d.route[0]; const m = tagged(arena.model(d.look, x, z, 0), d.name || "👁 Guard", "#ff9a7a") || { root: arena.add(new T.Group()) }; const cg = new T.Group();
    const range = d.range || 6, half = d.half || .5;
    if(T.RingGeometry){ const c = ar.mesh(new T.RingGeometry(.3, range, 16, 1, -Math.PI / 2 - half, half * 2), coneM, 0, .05, 0, cg); c.rotation.x = -Math.PI / 2; }
    arena.add(cg); return { m, cg, route: d.route, w: d.route.length > 1 ? 1 : 0, x, z, yaw: d.yaw || 0, baseYaw: d.yaw || 0, pause: k * .9, sweep: 0, range, half, speed: d.speed || 1.4, alert: 0, chase: false }; });
  function step(pt, dt){
    const [tx, tz] = pt.route[pt.w], dx = tx - pt.x, dz = tz - pt.z, d = Math.hypot(dx, dz);
    if(pt.pause > 0 || pt.route.length < 2){ pt.pause -= dt; pt.sweep += dt; pt.yaw = pt.baseYaw + Math.sin(pt.sweep * 1.4) * .9; pt.m.ex2State = "idle"; pt.m.ex2Speed = 0; }
    else if(d < .1){ pt.w = (pt.w + 1) % pt.route.length; pt.pause = 1.2 + R() * 1.2; pt.sweep = 0; pt.baseYaw = pt.yaw; }
    else { const st = Math.min(d, dt * pt.speed); pt.x += dx / d * st; pt.z += dz / d * st; pt.yaw = Math.atan2(dx, dz); pt.m.ex2State = "run"; pt.m.ex2Speed = pt.speed + .4; }
    pt.m.root.position.set(pt.x, ar.gy(pt.x, pt.z), pt.z); pt.m.root.rotation.y = pt.yaw; pt.cg.position.set(pt.x, ar.gy(pt.x, pt.z) + .02, pt.z); pt.cg.rotation.y = pt.yaw;
  }
  const seenBy = (x, z, boost) => { for(const pt of list) if(inCone(pt.x, pt.z, pt.yaw, x, z, pt.range * (boost || 1), pt.half)) return pt; return null; };
  const near = (x, z, pad) => list.some(pt => inCone(pt.x, pt.z, pt.yaw, x, z, pt.range + (pad || 1.6), pt.half + .45));
  return { list, step: dt => { for(const pt of list) step(pt, dt); }, seenBy, near, hide(v){ for(const pt of list){ pt.cg.visible = !!v; } } };
}

/* ---------- one fight on virtual health: 1 or more foes, resolves { won, why, hpPct, foePct, time } ---------- */
const ATK = /^(light|heavy|throw|cast|jutsu|attack|dodge|block|guard)/;
export function kindOf(st){ const m = ATK.exec(String(st || "")); if(!m) return null; const k = m[1]; return k === "attack" ? "light" : k === "guard" ? "block" : k === "jutsu" ? "cast" : k; }
export function fight(o){
  return new Promise(done => {
    const arena = ctx.arena, foes = o.foes || [o.foe], M = o.metrics || null;
    let t = 0, over = false, freeze = o.freeze === undefined ? 1.4 : o.freeze, isDown = false, lastHp = 0, lastK = null; const bar = vsBar(o.name);
    const tot = () => foes.reduce((a, f) => a + Math.max(0, f.ex2v.hp), 0), max = foes.reduce((a, f) => a + f.ex2v.max, 0);
    const p0 = player(); arena.heal(); if(o.sx !== undefined) place(p0, o.sx, o.sz, Math.atan2(o.fx - o.sx, o.fz - o.sz)); lastHp = p0 ? p0.hp : 0;
    foes.forEach((f, i) => { const ox = (o.fx || f.pos.x) + (foes.length > 1 ? (i ? 1.8 : -1.8) : 0); if(o.fx !== undefined) f.pos.set(ox, ar.gy(ox, o.fz), o.fz); f.aggro = false; });
    if(freeze > 0) inputOff();
    arena.lethalCb = () => { isDown = true; };
    if(M) M.fights = (M.fights | 0) + 1;
    ctx.probe.fight = { foes, foe: foes[0], get t(){ return t; }, get over(){ return over; } };
    const off = ar.addTick(dt => {
      if(over || dt === 0) return; const p2 = player(); if(!p2) return;
      if(freeze > 0){ freeze -= dt; hold(p2); for(const f of foes){ f.aggro = false; vtake(f); } if(freeze <= 0){ inputOn(); for(const f of foes) f.aggro = true; api.sfx("ui"); } bar.set(tot() / max, o.name + " · " + (freeze > .2 ? "Ready..." : "FIGHT!")); return; }
      t += dt;
      for(const f of foes){ if(f.ex2v.hp <= 0) continue; let d = vtake(f); if(o.dmgMul) d *= o.dmgMul(f, p2); if(d > 0){ f.ex2v.hp -= d; if(M) M.dealt = (M.dealt || 0) + d; if(f.ex2v.hp <= 0){ f.aggro = false; ar.smoke(f.pos.x, f.pos.y + 1, f.pos.z, 14); try{ o.onFoeDown && o.onFoeDown(f); }catch(e){} arena.dropFoe(f); } } }
      if(p2.hp < lastHp){ let lost = lastHp - p2.hp; if(o.takeMul){ const back = lost * (1 - o.takeMul); p2.hp = Math.min(p2.maxHp, p2.hp + back); lost -= back; } if(M) M.taken = (M.taken || 0) + lost; }
      lastHp = p2.hp;
      const k = kindOf(p2.state); if(M && k){ M.types = M.types || {}; M.types[k] = 1; if(k !== lastK && o.onKind) try{ o.onKind(k); }catch(e){} } lastK = k;
      for(const f of foes){ if(f.ex2v.hp <= 0) continue; if(Math.hypot(f.pos.x - arena.cx, f.pos.z - arena.cz) > arena.r - .3){ const a = Math.atan2(f.pos.x - arena.cx, f.pos.z - arena.cz); f.pos.x = arena.cx + Math.sin(a) * (arena.r - .6); f.pos.z = arena.cz + Math.cos(a) * (arena.r - .6); } }
      try{ o.onTick && o.onTick(dt, t, foes, p2); }catch(e){ console.warn("[exams2] fight tick", e); }
      const fp = tot() / max, hp = p2.hp / p2.maxHp;
      bar.set(fp, o.name + " · " + Math.max(0, o.limit - t).toFixed(0) + "s");
      if(foes.every(f => f.ex2v.hp <= 0)) finish(true, "ko");
      else if(isDown){ if(o.downsAllowed && (o.downs = (o.downs | 0) + 1) <= o.downsAllowed){ isDown = false; api.toast("🩹 You went down (" + o.downs + "/" + (o.downsAllowed + 1) + ").", "warn"); } else finish(false, "down"); }
      else if(t >= o.limit){ if(M) M.timeouts = (M.timeouts | 0) + 1; finish(hp > fp, "time"); }
    });
    let fd = false; const clean = () => { off(); bar.remove(); arena.lethalCb = null; for(const f of foes){ try{ f.aggro = false; f.setState && f.setState("idle"); }catch(e){} } inputOn(); };
    ctx.cleanups.push(() => { if(!fd){ fd = true; clean(); } });
    function finish(won, why){
      over = true; const p2 = player(); const hpPct = p2 ? p2.hp / p2.maxHp : 0, foePct = Math.max(0, tot() / max);
      if(M){ if(won) M.wins = (M.wins | 0) + 1; if(why === "down") M.downs = (M.downs | 0) + 1; }
      arena.cheer(2.2); if(!won) arena.gasp();
      api.sfx(won ? "pickup" : "hit"); api.banner(won ? "Victory" : "Defeat", why === "time" ? "Time: decided on health" : why === "down" ? "You went down" : o.name + (foes.length > 1 ? " are down" : " is down"), 1600);
      setTimeout(() => { if(!fd){ fd = true; clean(); } for(const f of foes) if(!f.removed) arena.dropFoe(f); done({ won, why, hpPct, foePct, time: t }); }, 1100);
    }
  });
}

/* ---------- cards ---------- */
/* options: [{label, ghost}] -> resolves the index. Buttons are data-ex2="opt<i>" */
export function choose(kick, title, body, options, cls){
  return new Promise(res => api.card(kick, title, body, options.map((o, i) => ({ label: o.label || o, ghost: o.ghost, id: "opt" + i, fn: () => res(i) })), cls === undefined ? "hud" : cls));
}
export function okCard(kick, title, body, label, id){ return new Promise(r => api.card(kick, title, body, [{ label: label || "Continue ▸", id: id || "okGo", fn: r }], "hud")); }
export function shotsAt(s){
  const y = ar.gy(s.x, s.z), ux = s.ux || 0, uz = s.uz === undefined ? 1 : s.uz, rx = uz, rz = -ux;
  return [{ pos: [s.x - ux * 7 + rx * 3, y + 3, s.z - uz * 7 + rz * 3], look: [s.x, y + 1.4, s.z], to: [s.x - ux * 5 + rx * 1.5, y + 2.4, s.z - uz * 5 + rz * 1.5], dur: 6 },
    { orbit: { c: [s.x, y + 1.2, s.z], r: 14, h: 6, a0: Math.atan2(ux, uz) - .9, a1: Math.atan2(ux, uz) + .9, dur: 10 } }];
}
export function cineAt(s, lines, last){ return ar.cine(api, { shots: shotsAt(s), lines, lastLabel: last }); }
/* hold SPACE (or the round button) to fill a meter; o: { label, rate, decay, zone:[a,b], need, limit } */
export function holdBar(o){
  return new Promise(done => {
    ar.grabKeys(true); const hb = ar.holdButton(o.button || "HOLD", "Space"); const m = meter(o.label, o.zone);
    let v = 0, t = 0, ok = 0, over = false;
    ctx.probe.hold = { get v(){ return v; }, zone: o.zone || null, get want(){ return o.zone ? v < (o.zone[0] + o.zone[1]) / 2 : true; } };
    const off = ar.addTick(dt => { if(over || dt === 0) return; t += dt; const dn = ar.isDown("Space");
      v = clamp(v + (dn ? o.rate || .5 : -(o.decay || .35)) * dt, 0, 1); if(o.onTick) o.onTick(dt, v, dn);
      if(o.zone ? (v >= o.zone[0] && v <= o.zone[1]) : v >= 1) ok += dt;
      m.set(v, o.label + (o.need ? " · " + Math.min(o.need, ok).toFixed(1) + "/" + o.need + "s" : ""));
      if((o.need && ok >= o.need) || (!o.need && v >= 1)){ over = true; fin(true); } else if(o.limit && t >= o.limit){ over = true; fin(false); } });
    let fd = false; const clean = () => { if(fd) return; fd = true; off(); m.remove(); hb.remove(); ar.grabKeys(false); delete ctx.probe.hold; };
    ctx.cleanups.push(clean);
    function fin(win){ clean(); done({ ok: win, t }); }
  });
}

/* ============================================================ the director ============================================================ */
/* def: { id, to, name, proctor, stages:[{key,name,icon,rules,run:async()=>({score,pass?,note}),optional?}], intro:async(), ceremony:async(res),
          cos:[ids], titles:(grade,ctx)=>[], afterPromote:(rec,ctx)=>void, cdKey } */
export function runExam(def, apiIn, arIn, opts){
  setup(apiIn, arIn); opts = opts || {};
  const p = api.profile(); const v = api.ensureV2(p); const acd = api.acdOf(p);
  const replay = !!opts.replay;
  let cur = replay ? null : (v.cur && v.cur.id === def.id ? v.cur : null);
  if(!cur){ cur = { id: def.id, stage: 0, scores: {}, grades: {}, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, startedAt: Date.now(), data: {}, sub: null }; if(!replay){ v.cur = cur; api.save(); } }
  cur.scores = cur.scores || {}; cur.grades = cur.grades || {}; cur.data = cur.data || {};
  ctx = { def, p, v, acd, cur, replay, rivals: v.rivals, R: rng(cur.seed + cur.stage * 131 + 7), inputPrev: undefined, ended: false, cleanups: [], probe: {}, opts, M: {} };
  try{ def.init && def.init(ctx); }catch(e){ console.warn("[exams2] init", e); }
  flow().catch(e => { console.warn("[exams2] " + def.id, e); abort("error"); });
  return ctx;
}
const graded = def => def.stages.filter(s => !s.optional).map(s => s.key);
async function flow(){
  const { cur, def } = ctx, N = def.stages.length;
  if(cur.stage === 0 || ctx.replay) await def.intro();
  else { const s0 = site("site"); newArena(s0.x, s0.z, Math.min(s0.R, 12), { ring: false }); await cineAt(s0, [{ who: def.proctor, text: "Welcome back. We pick up at " + def.stages[Math.min(cur.stage, N - 1)].name + ".", shot: 0 }], "Continue ▸"); }
  if(ctx.ended) return;
  while(cur.stage < N && !ctx.ended){
    const i = cur.stage, S = def.stages[i];
    await stageCard(i); if(ctx.ended) return;
    api.banner(S.icon + " " + S.name, S.optional ? "Optional" : "Stage " + (graded(def).indexOf(S.key) + 1) + " of " + graded(def).length, 2200);
    ctx.probe = {}; ctx.R = rng(cur.seed + i * 131 + 7);
    const res = await S.run(); if(ctx.ended) return;
    if(S.optional){ cur.stage = i + 1; api.save(); continue; }
    const score = c100(res.score), g = api.gradeOf(score), passed = res.pass !== undefined ? !!res.pass : api.passes(score);
    if(!passed){ await failCard(i, score, res); return; }
    cur.scores[S.key] = score; cur.grades[S.key] = g; cur.stage = i + 1; cur.sub = null;
    api.save();
    if(cur.stage < N){ const goOn = await clearedCard(i, score, g, res); if(!goOn){ rest(); return; } }
  }
  if(!ctx.ended) await promote();
}
function stageCard(i){
  const S = ctx.def.stages[i], gk = graded(ctx.def);
  return new Promise(res => api.card(S.optional ? "Optional" : "Stage " + (gk.indexOf(S.key) + 1) + " of " + gk.length, S.icon + " " + S.name, [typeof S.rules === "function" ? S.rules() : S.rules], [{ label: "Begin ▸", id: "stageGo", fn: () => res(true) }], "hud"));
}
const LINES = { S: "\"Exceptional.\"", A: "\"Clean work.\"", B: "\"Solid. Go on.\"", C: "\"Through. Barely is still through.\"" };
function clearedCard(i, score, g, res){
  const S = ctx.def.stages, nx = S[i + 1];
  return new Promise(r => api.card("Stage cleared", S[i].name, [api.el("div", { style: { display: "flex", gap: "14px", alignItems: "center" } }, api.gradeChip(g, true), api.el("div", {}, api.el("p", { class: "ex2P" }, "Score " + score + "/100"), api.el("p", { class: "ex2P" }, first(ctx.def.proctor) + ": " + (LINES[g] || "")), res && res.note ? api.el("p", { class: "ex2P mut" }, res.note) : null))],
    [{ label: "Next: " + nx.name + " ▸", id: "stageNext", fn: () => r(true) }, { label: "Rest for now", ghost: 1, id: "stageRest", fn: () => r(false) }], "hud"));
}
function failCard(i, score, res){
  const { p, cur, def } = ctx; const key = def.cdKey || def.id, ms = api.COOLDOWN_MS[key] || 30 * 60e3;
  if(!ctx.replay){ api.setCd(p, key, ms); cur.sub = null; api.save(); }
  const kept = i > 0 ? "Your cleared stages are kept: you restart at " + def.stages[i].name + ". " : "";
  return new Promise(r => api.card("Out for this sitting", def.stages[i].name + " · " + score + "/100", [api.el("div", { style: { display: "flex", gap: "14px", alignItems: "center" } }, api.gradeChip("F", true), api.el("div", {},
      api.el("p", { class: "ex2P" }, first(def.proctor) + ": \"" + (def.failLine || "Not today. Come back stronger.") + "\""),
      res && res.note ? api.el("p", { class: "ex2P mut" }, res.note) : null,
      api.el("p", { class: "ex2P mut" }, ctx.replay ? "This was a replay: nothing changes." : kept + "Retake in " + api.fmtCd(ms) + ".")))],
    [{ label: "Leave", id: "failOk", fn: () => { end(); r(); } }], "hud"));
}
function rest(){ api.toast("📝 " + ctx.def.name + " paused. Your progress is saved: open Menu → Exams to resume.", "good"); end(); }
async function promote(){
  const { p, v, cur, replay, def } = ctx;
  const keys = graded(def), overall = api.overall(cur.scores, keys), grade = api.gradeOf(overall), mult = api.MULT[grade] || 1;
  const stages = {}; for(const k of keys) stages[k] = { s: cur.scores[k] | 0, g: cur.grades[k] || api.gradeOf(cur.scores[k]) };
  const titles = (def.titles && def.titles(grade, ctx)) || [];
  try{ def.preGrant && def.preGrant(ctx); }catch(e){ console.warn("[exams2] preGrant", e); }
  const r = api.grant(p, def.to, { mult, grade, src: replay ? "exam2:replay" : "exam2:" + def.id, cosmeticTitles: titles });
  const prev = v.rec[def.recKey || def.id];
  const rec = { grade, score: overall, stages, at: Date.now(), replay: replay ? 1 : 0 };
  try{ def.recExtra && def.recExtra(rec, prev, ctx); }catch(e){}
  if(!replay || !prev || !prev.grade || "SABCF".indexOf(grade) < "SABCF".indexOf(prev.grade)) v.rec[def.recKey || def.id] = Object.assign({}, prev && prev.grade ? prev : {}, rec, { legacy: 0 });
  if(!replay) v.cur = null;
  const newCos = []; for(const c of def.cos || []) if(!v.cos.includes(c)){ v.cos.push(c); newCos.push(c); }
  try{ def.afterPromote && def.afterPromote(ctx, { grade, r, newCos }); }catch(e){ console.warn("[exams2] after", e); }
  api.save();
  await new Promise(res => {
    const rows = api.el("div", { class: "ex2Tbl" });
    def.stages.filter(s => !s.optional).forEach(s => rows.append(api.el("div", {}, s.icon + " " + s.name + " · " + stages[s.key].s), api.el("b", {}, api.gradeChip(stages[s.key].g))));
    const rew = r.paid ? "💰 " + r.ryo + " ryo · ✨ " + r.xp + " XP" + (mult > 1 ? " (grade " + grade + " ×" + mult + ")" : "") : "Replay: rank and rewards stay as they were.";
    api.card(replay ? "Replay results" : "Results", def.name, [api.el("div", { style: { display: "flex", gap: "16px", alignItems: "center" } }, api.gradeChip(grade, true), api.el("div", {}, api.el("p", { class: "ex2P" }, "Overall " + overall + "/100"), api.el("p", { class: "ex2P" }, rew),
      r.titles && r.titles.length ? api.el("p", { class: "ex2P" }, "🏷 New title: " + r.titles.join(", ")) : null, api.perkLine ? api.el("p", { class: "ex2P", "data-ex2-perkline": String(def.to) }, api.perkLine(def.to, p) + (r.paid ? "" : " (already yours)")) : null, newCos.length ? api.el("p", { class: "ex2P" }, "🎖 " + newCos.map(c => (api.COS[c] && api.COS[c].name) || c).join(", ")) : null)), rows],
      [{ label: "To the ceremony ▸", id: "toCeremony", fn: res }], "");
  });
  try{ await def.ceremony({ grade, overall, r, replay, newCos }); }catch(e){ console.warn("[exams2] ceremony", e); }
  api.banner(def.bannerTitle || ("🎖 " + def.name), replay ? "Replay complete" : "You passed " + def.name, 3000);
  end();
}

/* ---------- exit paths ---------- */
export function end(){
  if(!ctx || ctx.ended) return; ctx.ended = true;
  for(const f of ctx.cleanups.splice(0).reverse()) try{ f(); }catch(e){}
  try{ ar.endCine(); }catch(e){}
  inputOn(); nightOff(); quietMine(null);
  try{ ctx.arena && ctx.arena.dispose(); }catch(e){}
  try{ document.querySelectorAll(".ex2Meter,.ex2Touch,.ex2Pick,#ex2Hud,#ex2kVs,#ex2kAlly,#ex2kMeter,#ex2kNight,.ex2kOrders").forEach(n => n.remove()); }catch(e){}
  try{ const g = game(); g && g.cam && (g.cam.first = true); }catch(e){}
  api.ST.busy = false; try{ api.afterExam && api.afterExam(ctx); }catch(e){} api.save();
}
export function abort(why){
  if(!ctx || ctx.ended) return;
  try{ ctx.def.onAbort && ctx.def.onAbort(why); }catch(e){}
  end(); api.closeOverlays();
  api.toast(why === "world" ? "📝 You left the exam grounds, so " + ctx.def.name + " stopped. Cleared stages are saved." : "📝 " + ctx.def.name + " was interrupted. Cleared stages are saved.", "warn");
}
export const _test = { ctx: () => ctx, end, abort };
