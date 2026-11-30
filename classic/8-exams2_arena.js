/* ============================================================
   Shinobi Legacy: Remastered - Exams 2 (up42/up43): arena, cinematics, crowd (cheer / gasp / wave), summons.
   Everything 3D the exams need, built from the game's own THREE classes (window.__SL2ex2k.T)
   and the game's own fighters / NPC models. All of it is removed again on exit, death,
   world switch or Soul Society entry.
   ============================================================ */
const W = globalThis;
const K = () => W.__SL2ex2k || null;
const SL = () => W.SL || null;
const G = () => { const s = SL(); return s && s.game || null; };
export const T = () => { const k = K(); return k && k.T || null; };

/* ---------- ticker (one rAF loop for every exam piece) ---------- */
const TICKS = new Set(); let raf = 0, last = 0;
export function addTick(fn, keep){ if(keep) fn.__keep = 1; TICKS.add(fn); if(!raf){ last = performance.now(); raf = requestAnimationFrame(loop); } return () => TICKS.delete(fn); }
export function paused(){ try{ const s = SL(); return !!((s && s.menuOpen && !s.cineActive) || (typeof document !== "undefined" && document.hidden)); }catch(e){ return false; } }
function loop(t){
  raf = 0; const dt0 = Math.min(.05, Math.max(0, ((t || performance.now()) - last) / 1000)); last = t || performance.now();
  const dt = paused() ? 0 : dt0;
  for(const f of [...TICKS]){ try{ f(dt); }catch(e){ console.warn("[exams2] tick", e); TICKS.delete(f); } }
  if(TICKS.size) raf = requestAnimationFrame(loop);
}
export const tickCount = () => TICKS.size;
export function clearTicks(){ let n = 0; for(const f of [...TICKS]) if(!f.__keep){ TICKS.delete(f); n++; } return n; }

/* ---------- keys (Space / Enter / digits / Escape) ---------- */
export const KEYS = { down: new Set(), subs: new Set(), grab: 0, held: new Map() };
const GRAB_ALL = ["Space", "Enter", "Digit1", "Digit2", "Digit3", "Digit4", "Escape"];
const grabbed = c => (KEYS.held.get(c) | 0) > 0;
function kd(e){ const c = e.code || e.key; if(!KEYS.grab) return; if(grabbed(c)){ e.preventDefault && e.preventDefault(); e.stopPropagation && e.stopPropagation(); }
  if(!e.repeat){ KEYS.down.add(c); for(const f of [...KEYS.subs]) try{ f(c); }catch(x){} } }
function ku(e){ const c = e.code || e.key; KEYS.down.delete(c); if(KEYS.grab && grabbed(c)){ e.stopPropagation && e.stopPropagation(); } }
let keysOn = false;
/* grabKeys(true) blocks the game from seeing Space/Enter/1-4/Esc; grabKeys(true, []) only listens */
export function grabKeys(on, codes){ if(!keysOn && typeof W.addEventListener === "function"){ W.addEventListener("keydown", kd, true); W.addEventListener("keyup", ku, true); keysOn = true; }
  const list = codes || GRAB_ALL; for(const c of list) KEYS.held.set(c, Math.max(0, (KEYS.held.get(c) | 0) + (on ? 1 : -1)));
  KEYS.grab = Math.max(0, KEYS.grab + (on ? 1 : -1)); if(!KEYS.grab){ KEYS.down.clear(); KEYS.held.clear(); } }
export function resetKeys(){ KEYS.grab = 0; KEYS.down.clear(); KEYS.held.clear(); }
export const onKey = f => { KEYS.subs.add(f); return () => KEYS.subs.delete(f); };
export const isDown = c => KEYS.down.has(c) || KEYS.down.has("touch:" + c);
/* a big round touch / mouse button that acts like a held key */
export function holdButton(label, code){
  const el = document.createElement("div"); el.className = "ex2Touch"; el.textContent = label; el.setAttribute("data-ex2-hold", code);
  const dn = e => { e && e.preventDefault && e.preventDefault(); KEYS.down.add("touch:" + code); el.classList.add("on"); for(const f of [...KEYS.subs]) try{ f(code); }catch(x){} };
  const up = () => { KEYS.down.delete("touch:" + code); el.classList.remove("on"); };
  el.addEventListener("pointerdown", dn); el.addEventListener("pointerup", up); el.addEventListener("pointerleave", up); el.addEventListener("pointercancel", up);
  document.body.append(el); return el;
}

/* ---------- small 3D helpers ---------- */
export function v3(x, y, z){ const t = T(); return t ? new t.Vector3(x, y, z) : { x, y, z }; }
export const gy = (x, z) => { try{ const k = K(); return k && k.gy ? k.gy(x, z) : 0; }catch(e){ return 0; } };
export function mat(color, opt){ const t = T(); const M = (opt && opt.basic) || !t.MeshToonMaterial ? t.MeshBasicMaterial : t.MeshToonMaterial; const m = new M({ color }); if(opt) for(const k of ["transparent", "opacity", "depthWrite"]) if(opt[k] !== undefined) m[k] = opt[k]; if(opt && opt.double) m.side = t.DoubleSide; return m; }
export function mesh(geo, m, x, y, z, parent){ const t = T(); const o = new t.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); if(parent) parent.add(o); return o; }
export const cyl = (rt, rb, h, seg, open) => new (T().CylinderGeometry)(rt, rb, h, seg || 10, 1, !!open);
export const box = (w, h, d) => { const t = T(); return t.BoxGeometry ? new t.BoxGeometry(w, h, d) : new t.CylinderGeometry(Math.max(w, d) * .7, Math.max(w, d) * .7, h, 4); };
export const sph = (r, s) => new (T().SphereGeometry)(r, s || 10, Math.max(6, (s || 10) - 2));
export function label(text, color, size){ try{ const k = K(); return k && k.qt ? k.qt(text, { color: color || "#ffe7b0", size: size || 34 }) : null; }catch(e){ return null; } }
export function disposeTree(o){ if(!o) return; try{ o.parent && o.parent.remove(o); }catch(e){} try{ (o.traverse ? o.traverse.bind(o) : f => f(o))(c => { try{ c.geometry && c.geometry.dispose && c.geometry.dispose(); }catch(e){} try{ const m = c.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => { x.map && x.map.dispose && x.map.dispose(); x.dispose && x.dispose(); }); }catch(e){} }); }catch(e){} }
export function smoke(x, y, z, n){ try{ const g = G(); g && g.fx && g.fx.smoke && g.fx.smoke(v3(x, y, z), n || 16); }catch(e){} }
export function sparks(x, y, z, color, n){ try{ const g = G(); g && g.fx && g.fx.emit && g.fx.emit(v3(x, y, z), { n: n || 24, color: color || 16765770, speed: 6, life: .6, size: .7 }); }catch(e){} }
export function shake(a){ try{ const g = G(); g && g.shake && g.shake(a || .3); }catch(e){} }
/* character model in any look (the game's own model builder) */
export function model(ap, opt){ try{ const k = K(); if(!k || !k.Rn) return null; const g = G(); return k.Rn(ap, { outline: !!(g && g.quality === "high"), npc: !(opt && opt.player) }); }catch(e){ console.warn("[exams2] model", e); return null; } }
export function playerLook(p){ p = p || (SL() && SL().profile) || {}; return Object.assign({}, p.appearance || {}, { village: p.village, rogue: p.rogue ? 1 : 0 }); }
/* animate a free model as if it were an idle / running fighter */
export function animModel(m, dt, st){ if(!m || m._noAnim) return; try{ m.animate(dt, { speed: st.speed || 0, state: st.state || "idle", t: st.t || 0, grounded: st.grounded !== false, ent: st.ent || { pos: m.root.position, yaw: m.root.rotation.y, state: st.state || "idle", t: st.t || 0, buffs: {}, profile: null } }); }catch(e){ m._noAnim = 1; } }
/* find a clear spot near (x,z): not inside a building, not in water */
export function clearSpot(x, z, r){
  const k = K(); if(!k || !k.push) return true;
  const pts = [[0, 0]]; for(let i = 0; i < 8; i++){ const a = i / 8 * Math.PI * 2; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  for(const [dx, dz] of pts){ const p = v3(x + dx, 0, z + dz); try{ k.push(p, .45); }catch(e){ return true; } if(Math.hypot(p.x - x - dx, p.z - z - dz) > .05) return false; try{ if(k.wet && k.wet(x + dx, z + dz)) return false; }catch(e){} }
  return true;
}
export function findClear(cx, cz, ux, uz, r, d0, d1){
  for(let d = d0; d <= d1; d += 2) for(const da of [0, .35, -.35, .7, -.7, 1.05, -1.05]){
    const a = Math.atan2(ux, uz) + da, x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d;
    if(clearSpot(x, z, r)) return { x, z, d, a };
  }
  return { x: cx + ux * d0, z: cz + uz * d0, d: d0, a: Math.atan2(ux, uz), blocked: 1 };
}

/* ---------- cinematic camera + letterbox + name cards + lines ---------- */
let CINE = null;
export function cineActive(){ return !!CINE; }
/* ---------- camera safety (up45) ----------
   Every scripted exam shot and the normal follow camera inside an exam arena go through safeCam(): the camera is
   pulled in toward its target until it is clear of village buildings (the game's own push-out), exam props
   (trees, walls, towers: arena solids + the game's circle colliders) and the ground, and never sits on its target. */
const SOLIDS = new Set();             // { x, z, r, y0, y1 } registered by arenas
export function addSolid(s){ if(s && isFinite(s.x) && isFinite(s.z)) SOLIDS.add(s); return () => SOLIDS.delete(s); }
export const solidCount = () => SOLIDS.size;
function inBuilding(x, y, z){ const k = K(); if(!k || !k.push) return false; try{ const p = v3(x, 0, z); k.push(p, .35); if(Math.hypot(p.x - x, p.z - z) > .03) return y < gy(x, z) + 7.5; }catch(e){} return false; }
function inSolid(x, y, z, skip){ for(const s of SOLIDS){ if(skip && skip.has(s)) continue; if(Math.hypot(x - s.x, z - s.z) < s.r + .35 && y > (s.y0 === undefined ? -1e9 : s.y0 - .3) && y < (s.y1 === undefined ? 1e9 : s.y1 + .35)) return true; } return false; }
export function blockedAt(x, y, z, skip){ return y < gy(x, z) + .35 || inSolid(x, y, z, skip) || inBuilding(x, y, z); }
export function safeCam(pos, look, o){
  o = o || {}; const minD = o.minD || 2.2;
  let px = +pos[0], py = +pos[1], pz = +pos[2]; const lx = +look[0], ly = +look[1], lz = +look[2];
  if(![px, py, pz, lx, ly, lz].every(isFinite)) return [lx || 0, (ly || 0) + 3, (lz || 0) + 4];
  let dx = px - lx, dy = py - ly, dz = pz - lz, d = Math.hypot(dx, dy, dz);
  if(d < minD){ if(d < 1e-3){ dx = 0; dy = .45; dz = 1; d = Math.hypot(dx, dy, dz); } const k = minD / d; dx *= k; dy *= k; dz *= k; d = minD; px = lx + dx; py = ly + dy; pz = lz + dz; }
  // march from the target out to the camera; stop just before the first blocked sample
  const skip = new Set(); for(const q of SOLIDS) if(Math.hypot(lx - q.x, lz - q.z) < q.r + .8) skip.add(q);   // a prop the shot looks at never blocks its own shot
  const N = 18; let okK = 0, hit = false;
  for(let i = 1; i <= N; i++){ const k = i / N; if(i * d / N > .5 && blockedAt(lx + dx * k, ly + dy * k, lz + dz * k, skip)){ hit = true; break; } okK = k; }
  if(hit){ const k = Math.max(okK - .5 / N, Math.min(1, 1.6 / d)); px = lx + dx * k; py = ly + dy * k; pz = lz + dz * k;
    if(blockedAt(px, py, pz, skip)){ const ux = dx / d, uz = dz / d;   // too tight behind: rise over the target instead (a target that is clear has clear sky above it)
      for(const [hd, up] of [[1.6, 1.4], [.9, 2.2], [.35, 2.8], [.3, Math.max(2.8, gy(lx, lz) + 8 - ly)]]){ px = lx + ux * hd; pz = lz + uz * hd; py = Math.max(ly + up, gy(px, pz) + .9); if(!blockedAt(px, py, pz, skip)) break; } } }
  const gmin = gy(px, pz) + .5; if(py < gmin) py = gmin;
  return [px, py, pz];
}
/* is a world point inside the camera's view (rough frustum test with the camera's own fov / aspect) */
export function inView(cam, pt, margin){
  if(!cam || !cam.position || !pt) return false; const f = cam._look;
  const c = cam.position; let fx = f ? f[0] - c.x : 0, fy = f ? f[1] - c.y : 0, fz = f ? f[2] - c.z : -1; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
  // up80: a real frustum test with the screen's own aspect (portrait phones see far less to the sides)
  let rx = -fz, rz = fx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl; const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
  const vx = pt.x - c.x, vy = pt.y - c.y, vz = pt.z - c.z, d = vx * fx + vy * fy + vz * fz; if(d < .3) return false;
  const t = Math.tan((cam.fov || 60) * Math.PI / 360) * (margin || 1), asp = cam.aspect || 1;
  return Math.abs(vx * ux + vy * uy + vz * uz) / d < t && Math.abs(vx * rx + vz * rz) / d < t * asp;
}
/* up80: on a narrow (portrait) screen a scripted shot keeps what it framed in landscape: it is pulled back along its own line
   (at most x1.7, close shots only); safeCam then pulls it in again if that would put it in a wall */
export function fitAspect(pos, look, asp){
  if(!(asp > 0) || asp >= 1) return pos;
  const dx = pos[0] - look[0], dy = pos[1] - look[1], dz = pos[2] - look[2], d = Math.hypot(dx, dy, dz); if(!(d > .01) || d > 12) return pos;
  const k = Math.min(1.7, Math.sqrt(1 / asp), 12 / d); return [look[0] + dx * k, look[1] + dy * k, look[2] + dz * k];
}
/* up80: put the follow camera behind the player (exams move you and turn you to face the action; the camera used to stay
   where it was, so it often ended up in front of you, looking away from the action) */
export function faceCam(pl, yaw){
  const g = G(), c = g && g.cam; if(!c || !pl) return false; const y = yaw === undefined ? pl.yaw : yaw; if(!isFinite(y)) return false;
  c.yaw = y + Math.PI + clearYaw(pl, y); if(!(c.pitch >= .05 && c.pitch <= .9)) c.pitch = .32; c.curDist = undefined; c.first = true; return true;
}
/* up80: with a wall right behind you the follow camera can only shrink to 1.6 m, which is still inside the wall: swing it to
   the nearest side where the boom (2 to 6.5 m behind you) is clear of buildings, up to 80 degrees off. 0 when it is already clear */
function clearYaw(pl, y){
  const k = K(); if(!k || typeof k.push !== "function" || !pl.pos) return 0;
  const free = a => { for(let m = 2; m <= 6.6; m += 1.5){ const q = { x: pl.pos.x + Math.sin(a) * m, z: pl.pos.z + Math.cos(a) * m }, x0 = q.x, z0 = q.z; try{ k.push(q, .35); }catch(e){ return true; } if(Math.abs(q.x - x0) + Math.abs(q.z - z0) > 1e-6) return false; } return true; };
  const b = y + Math.PI; if(free(b)) return 0;
  // the smallest swing first; for each, try stepping you up to 3 m forward, off the wall (your facing is kept, so the
  // action stays in front of you)
  const x0 = pl.pos.x, z0 = pl.pos.z;
  for(const o of [0, .35, -.35, .7, -.7, 1.05, -1.05, 1.4, -1.4]){
    for(let s = 0; s <= 3.01; s += .75){ const q = { x: x0 + Math.sin(y) * s, z: z0 + Math.cos(y) * s }, qx = q.x, qz = q.z;
      if(s){ try{ k.push(q, .45); }catch(e){ break; } if(Math.abs(q.x - qx) + Math.abs(q.z - qz) > 1e-6) break; }
      pl.pos.x = q.x; pl.pos.z = q.z; if(free(b + o)){ try{ if(s && k.gy) pl.pos.y = k.gy(q.x, q.z) + .1; }catch(e){} return o; } }
    pl.pos.x = x0; pl.pos.z = z0; }
  return 0;
}
export function camTo(pos, look){ const g = G(); if(!g || !g.camera) return; const p = safeCam(fitAspect(pos, look, g.camera.aspect), look); g.camera.position.set(p[0], p[1], p[2]); g.camera._look = [look[0], look[1], look[2]]; g.camera.lookAt(look[0], look[1], look[2]); }
/* the normal follow camera, kept clear of exam props while an arena is up (wraps the cam instance, never game.js) */
let FG = 0;
export function guardFollow(on){
  const g = G(), c = g && g.cam; if(!c || typeof c.update !== "function") return;
  if(on){ FG++; if(c.update.__ex2) return; const orig = c.update;
    const w = function(e, t){ const r = orig.apply(this, arguments); try{ const cam = this.camera, s = this.target; if(cam && s && cam.position){ const p = safeCam([cam.position.x, cam.position.y, cam.position.z], [s.x, s.y, s.z], { minD: 1.6 });
      if(p[0] !== cam.position.x || p[1] !== cam.position.y || p[2] !== cam.position.z){ cam.position.set(p[0], p[1], p[2]); cam.lookAt(s); } cam._look = [s.x, s.y, s.z]; } }catch(x){} return r; };
    w.__ex2 = 1; w.__orig = orig; c.update = w; }
  else { FG = Math.max(0, FG - 1); if(!FG && c.update.__ex2) c.update = c.update.__orig; }
}
export function unguardAll(){ FG = 0; const g = G(), c = g && g.cam; if(c && c.update && c.update.__ex2) c.update = c.update.__orig; }
export const followGuarded = () => { const g = G(); return !!(g && g.cam && g.cam.update && g.cam.update.__ex2); };
/* hold the camera on a function of time; returns stop(). A stack: stopping in any order hands the camera back to the
   newest shot still running, and the last one out gives it back to the game (never resurrects a finished cine). */
const HOLDS = [];
export const holdCount = () => HOLDS.length;
export function holdCam(fn){
  const s = SL(); if(!s) return () => {};
  const h = { t: 0, done: false };
  const obj = { __ex2: 1, update(dt){ if(h.done) return; h.t += dt; try{ const r = fn(h.t, dt); r && camTo(r[0], r[1]); }catch(e){} }, end(){ stop(); } };
  h.obj = obj; HOLDS.push(h); s.cineActive = true; s.cine = obj;
  const stop = () => { if(h.done) return; h.done = true; const i = HOLDS.indexOf(h); if(i >= 0) HOLDS.splice(i, 1);
    const s2 = SL(); if(s2 && (s2.cine === obj || (s2.cine && s2.cine.__ex2 && !HOLDS.some(x => x.obj === s2.cine)))){
      const top = HOLDS[HOLDS.length - 1]; if(top){ s2.cine = top.obj; s2.cineActive = true; } else { s2.cineActive = false; s2.cine = null; } }
    try{ const g = G(); g && g.cam && (g.cam.first = true); }catch(e){} };
  return stop;
}
/* drop every exam camera hold (safety net / exits) */
export function releaseCams(){ for(const h of HOLDS.slice()) try{ h.obj.end(); }catch(e){} HOLDS.length = 0; const s = SL(); if(s && s.cine && s.cine.__ex2){ s.cineActive = false; s.cine = null; try{ const g = G(); g && g.cam && (g.cam.first = true); }catch(e){} } }
/* shots: [{pos:[x,y,z], look:[x,y,z], to:[x,y,z]?, orbit:{c:[x,y,z], r, h, a0, a1}?}], lines: [{who, text, shot?, card?:{kick,name,sub}}] */
export function cine(api, o){
  return new Promise(res => {
    api.css();
    const lines = o.lines || [], shots = o.shots || [];
    let i = 0, shot = 0, st = 0, ended = false, auto = 0;
    const bars = api.el("div", { class: "ex2Bars" }, api.el("div", { class: "bar t" }), api.el("div", { class: "bar b" }));
    const name = api.el("div", { class: "ex2Name" });
    const who = api.el("div", { class: "who" }), txt = api.el("div", { class: "txt" });
    const next = api.el("button", { class: "ex2Btn", "data-ex2": "next", onclick: () => adv() }, "Next ▸");
    const skip = api.el("button", { class: "ex2Btn ghost", "data-ex2": "skip", onclick: () => end("skip") }, "Skip");
    const say = api.el("div", { class: "ex2Say", id: "ex2Say" }, who, txt, api.el("div", { class: "row" }, next, o.skippable === false ? null : skip));
    document.body.append(bars, name, say); setTimeout(() => bars.classList.add("on"), 20);
    grabKeys(true); const lk = { cine: 1 }; try{ api.lockInput && api.lockInput(lk); }catch(e){}   // up80
    const offK = onKey(c => { if(c === "Space" || c === "Enter") adv(); else if(c === "Escape" && o.skippable !== false) end("skip"); });
    const camOf = (s, t) => {
      if(!s) return null;
      if(s.orbit){ const b = s.orbit, a = b.a0 + (b.a1 - b.a0) * Math.min(1, t / (b.dur || 6)); return [[b.c[0] + Math.sin(a) * b.r, b.c[1] + b.h, b.c[2] + Math.cos(a) * b.r], b.c]; }
      if(s.to){ const k = Math.min(1, t / (s.dur || 4)), e = k * k * (3 - 2 * k); return [[s.pos[0] + (s.to[0] - s.pos[0]) * e, s.pos[1] + (s.to[1] - s.pos[1]) * e, s.pos[2] + (s.to[2] - s.pos[2]) * e], s.look]; }
      return [s.pos, s.look];
    };
    const stop = holdCam((t, dt) => { st += dt; auto += dt; if(o.autoAdvance && auto > o.autoAdvance) adv(); return camOf(shots[shot], st); });
    CINE = { end };
    function show(){
      const L = lines[i]; if(!L){ end("done"); return; }
      who.textContent = L.who || ""; txt.textContent = L.text || ""; auto = 0;
      if(L.shot !== undefined && L.shot !== shot){ shot = L.shot; st = 0; }
      if(L.card){ name.textContent = ""; name.append(api.el("small", {}, L.card.kick || ""), api.el("b", {}, L.card.name || ""), api.el("i", {}, L.card.sub || "")); name.classList.add("on"); }
      else if(L.card === null) name.classList.remove("on");
      if(L.fn) try{ L.fn(); }catch(e){}
      next.textContent = i === lines.length - 1 ? (o.lastLabel || "Begin ▸") : "Next ▸";
    }
    function adv(){ if(ended) return; api.sfx("ui"); i++; show(); }
    function end(why){ if(ended) return; ended = true; CINE = null; offK(); grabKeys(false); stop(); try{ api.unlockInput && api.unlockInput(lk); }catch(e){} bars.classList.remove("on"); name.remove(); say.remove(); setTimeout(() => bars.remove(), 500); res(why); }
    show();
  });
}
export function endCine(){ try{ CINE && CINE.end("abort"); }catch(e){} }
export function flash(api){ api.css(); const f = api.el("div", { class: "ex2Flash on" }); document.body.append(f); setTimeout(() => f.classList.remove("on"), 60); setTimeout(() => f.remove(), 900); }
export function hud(api){ api.css(); let h = document.getElementById("ex2Hud"); if(!h){ h = api.el("div", { class: "ex2Hud", id: "ex2Hud" }); document.body.append(h); } return { set(k, t){ h.textContent = ""; h.append(api.el("span", { class: "k" }, k), api.el("span", {}, t)); }, remove(){ h.remove(); } }; }

/* ---------- crowd v1: instanced spectators, cheer / gasp reactions ---------- */
export class Crowd {
  constructor(cx, cz, r, n, face){
    const t = T(); this.n = n; this.base = []; this.t = 0; this.cheerT = 0; this.gaspT = 0; this.g = new t.Group();
    const cols = [0x2e3a55, 0x553a2e, 0x2e5540, 0x4a2e55, 0x6a5a2a, 0x2e4f55, 0x553040, 0x3a4a2a];
    this.body = new t.InstancedMesh(cyl(.26, .32, 1.1, 7), mat(0xffffff), n); this.head = new t.InstancedMesh(sph(.22, 8), mat(0xe8c7a6), n);
    this.m = new t.Matrix4(); const c = new t.Color();
    for(let i = 0; i < n; i++){
      const row = i % 2, a = (i / n) * Math.PI * 2 * (face ? face.span : 1) + (face ? face.a0 : 0), rr = r + row * 1.1;
      const x = cx + Math.sin(a) * rr, z = cz + Math.cos(a) * rr, y = gy(x, z) + row * .35;
      this.base.push([x, y, z, Math.random() * 6]);
      if(this.body.setColorAt){ c.setHex(cols[i % cols.length]); this.body.setColorAt(i, c); }
    }
    if(this.body.instanceColor) this.body.instanceColor.needsUpdate = true;
    this.g.add(this.body, this.head); this.place(0);
    const g = G(); g && g.scene && g.scene.add(this.g);
  }
  place(dt){
    this.t += dt; this.waveT = Math.max(0, (this.waveT || 0) - dt); this.cheerT = Math.max(0, this.cheerT - dt); this.gaspT = Math.max(0, this.gaspT - dt);
    for(let i = 0; i < this.n; i++){ const [x, y, z, ph] = this.base[i];
      const hop = this.cheerT > 0 ? Math.abs(Math.sin(this.t * 9 + ph)) * .35 : this.waveT > 0 ? Math.max(0, Math.sin(this.t * 5 - i / this.n * 18)) * .5 : Math.sin(this.t * 1.6 + ph) * .03;
      const sink = this.gaspT > 0 ? -.08 : 0;
      this.m.makeTranslation(x, y + .55 + hop + sink, z); this.body.setMatrixAt(i, this.m);
      this.m.makeTranslation(x, y + 1.32 + hop + sink, z); this.head.setMatrixAt(i, this.m); }
    this.body.instanceMatrix.needsUpdate = true; this.head.instanceMatrix.needsUpdate = true;
  }
  cheer(s){ this.cheerT = s || 1.4; } gasp(){ this.gaspT = .9; } wave(s){ this.waveT = s || 3; }
  dispose(){ disposeTree(this.g); }
}

/* ---------- sealed arena ---------- */
export class Arena {
  constructor(api, o){
    this.api = api; this.o = o; const g = G(); this.game = g; this.scene = g && g.scene; this.vid = g && g.villageId;
    this.cx = o.x; this.cz = o.z; this.r = o.r || 10; this.items = []; this.npcs = []; this.foes = []; this.crowds = []; this.models = []; this.ticks = [];
    this.wall = o.wall !== false; this.dead = false; this.lethalCb = null; this.abortCb = null;
    api.ST.arena = this; this.solids = []; this._sc = -1; guardFollow(true); this.guarded = true;
    if(o.ring !== false) this.buildRing();
    this.ticks.push(addTick(dt => this.tick(dt)));
  }
  add(o){ if(o){ this.scene && this.scene.add(o); this.items.push(o); this.solidify(o); } return o; }
  solid(x, z, r, y0, y1){ const s = { x, z, r, y0, y1 }; this.solids.push(addSolid(s)); return s; }
  /* rough solids for the camera from a prop's real bounds (THREE Box3 when the game has it); skips floors, ropes, discs */
  solidify(o){ try{ const t = T(); if(!t || !t.Box3 || !o) return; const b = new t.Box3().setFromObject(o); if(!b || !isFinite(b.min.x) || !isFinite(b.max.x)) return;
    const w = b.max.x - b.min.x, d = b.max.z - b.min.z, h = b.max.y - b.min.y; if(h < .8 || Math.max(w, d) > 14 || Math.max(w, d) < .25) return;
    this.solid((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, Math.min(w, d) / 2 + Math.abs(w - d) / 4, b.min.y, b.max.y); }catch(e){} }
  buildRing(){
    const t = T(); const grp = new t.Group(); const post = mat(0x5a3a1e), cap = mat(0xe9c06a), rope = mat(0xd9c9a0);
    const n = Math.max(8, Math.round(this.r * 1.2));
    for(let i = 0; i < n; i++){ const a = i / n * Math.PI * 2, x = this.cx + Math.sin(a) * this.r, z = this.cz + Math.cos(a) * this.r, y = gy(x, z);
      mesh(cyl(.12, .16, 1.5, 6), post, x, y + .75, z, grp); mesh(sph(.16, 6), cap, x, y + 1.55, z, grp);
      const a2 = (i + .5) / n * Math.PI * 2, x2 = this.cx + Math.sin(a2) * this.r, z2 = this.cz + Math.cos(a2) * this.r, len = 2 * this.r * Math.sin(Math.PI / n);
      const rp = mesh(cyl(.03, .03, len, 4), rope, x2, gy(x2, z2) + 1.2, z2, grp); rp.rotation.z = Math.PI / 2; rp.rotation.y = a2 + Math.PI / 2; }
    try{ if(t.RingGeometry){ const ring = mesh(new t.RingGeometry(this.r - .25, this.r, 48), mat(0xe9c06a, { basic: 1, transparent: true, opacity: .55, double: 1 }), this.cx, gy(this.cx, this.cz) + .07, this.cz, grp); ring.rotation.x = -Math.PI / 2; } }catch(e){}
    this.add(grp);
  }
  heal(){ const pl = this.game && this.game.player; if(!pl) return; pl.hp = pl.maxHp; if(pl.maxChakra) pl.chakra = pl.maxChakra; if(pl.maxStamina) pl.stamina = pl.maxStamina; }
  /* spectators / proctors (real game NPCs, so they look like everyone else) */
  npc(def){ try{ const k = K(), g = this.game; if(!k || !k.npc || !g) return null; const q = k.npc(g, def); g.npcs.push(q); this.npcs.push(q); return q; }catch(e){ console.warn("[exams2] npc", e); return null; } }
  model(ap, x, z, yaw, opt){ const m = model(ap, opt); if(!m) return null; m.root.position.set(x, gy(x, z), z); m.root.rotation.y = yaw || 0; this.scene && this.scene.add(m.root); this.items.push(m.root); this.models.push(m); return m; }
  crowd(r, n, face){ try{ const c = new Crowd(this.cx, this.cz, r, n, face); this.crowds.push(c); return c; }catch(e){ console.warn("[exams2] crowd", e); return null; } }
  cheer(s){ for(const c of this.crowds) c.cheer(s); } gasp(){ for(const c of this.crowds) c.gasp(); } wave(s){ for(const c of this.crowds) c.wave && c.wave(s); }
  /* the rival as a real 3D fighter in their own look */
  fighter(rv, x, z, lv, style){
    const k = K(), g = this.game; if(!k || !k.foe || !g) return null;
    const f = k.foe(g, { kind: "rogue", home: v3(x, 0, z), level: Math.max(1, lv | 0), outline: g.quality === "high" });
    try{ const m = model(rv.ap); if(m){ const old = f.model; g.scene.remove(old.root);
      if(f.tag){ f.tag.parent && f.tag.parent.remove(f.tag); } if(f.hpBar && f.hpBar.bg){ f.hpBar.bg.parent && f.hpBar.bg.parent.remove(f.hpBar.bg); m.root.add(f.hpBar.bg); }
      f.model = m; g.scene.add(m.root); } }catch(e){ console.warn("[exams2] fighter look", e); }
    const tag = label("⚔ RIVAL · " + rv.name, "#ffd34a", 30); if(tag){ tag.position.y = 2.45; f.model.root.add(tag); f.tag = tag; }
    f.name = rv.name; f.ex2 = 1; f.adminSpawn = !0; f.maxHp = f.hp = 1e6;
    const s = style || {}; f.speed *= s.speed || 1; f.ex2Style = s;
    g.enemies.push(f); this.foes.push(f); return f;
  }
  dropFoe(f){ const g = this.game; if(!f || !g) return; try{ f.remove(); }catch(e){} const i = g.enemies.indexOf(f); if(i >= 0) g.enemies.splice(i, 1); const j = this.foes.indexOf(f); if(j >= 0) this.foes.splice(j, 1); }
  inside(x, z, pad){ return Math.hypot(x - this.cx, z - this.cz) <= this.r - (pad || 0); }
  tick(dt){
    if(this.dead) return; const g = G(), s = SL();
    if(!g || g !== this.game || g.scene !== this.scene || g.villageId !== this.vid || (s && s.bw && s.bw.active) || !s || !s.playing){ this.abort("world"); return; }
    const pl = g.player; if(!pl){ this.abort("world"); return; }
    if(pl.dead){ this.abort("dead"); return; }
    if(this.wall && !this.free){ const dx = pl.pos.x - this.cx, dz = pl.pos.z - this.cz, d = Math.hypot(dx, dz), lim = this.r - .4;
      if(d > lim){ if(this.ringOut && this.ringOut(pl)) {} else { pl.pos.x = this.cx + dx / d * lim; pl.pos.z = this.cz + dz / d * lim; } } }
    // sealed: everyone else stays out and calm
    for(const e of g.enemies){ if(e.ex2 || e.dead || e.isBoss || e.isDummy) continue; const dx = e.pos.x - this.cx, dz = e.pos.z - this.cz, d = Math.hypot(dx, dz);
      if(d < this.r + 30){ e.aggro = false; if(d < this.r + 6 && d > .01){ e.pos.x = this.cx + dx / d * (this.r + 6); e.pos.z = this.cz + dz / d * (this.r + 6); } } }
    for(const c of this.crowds) c.place(dt);
    for(const m of this.models) if(m.root.visible !== false && !m.static) animModel(m, dt, { state: m.ex2State || "idle", speed: m.ex2Speed || 0, t: (m._t = (m._t || 0) + dt) });
  }
  onLethal(pl){ pl.hp = Math.max(1, Math.round(pl.maxHp * .3)); pl.invulnT = Math.max(pl.invulnT || 0, 1.5); try{ this.lethalCb && this.lethalCb(); }catch(e){} return true; }
  abort(why){ if(this.dead) return; const cb = this.abortCb; this.dispose(); try{ cb && cb(why); }catch(e){} }
  dispose(){
    if(this.dead) return; this.dead = true; for(const f of this.ticks) f(); this.ticks = [];
    for(const f of this.solids) try{ f(); }catch(e){} this.solids = []; if(this.guarded){ this.guarded = false; guardFollow(false); }
    for(const f of this.foes.slice()) this.dropFoe(f);
    const g = this.game; for(const q of this.npcs){ try{ q.remove(); }catch(e){} if(g){ const i = g.npcs.indexOf(q); if(i >= 0) g.npcs.splice(i, 1); } }
    for(const c of this.crowds) c.dispose();
    for(const o of this.items) disposeTree(o);
    this.items = []; this.npcs = []; this.crowds = []; this.models = [];
    if(this.api.ST.arena === this) this.api.ST.arena = null;
  }
}

/* ---------- summons: a messenger hawk with a scroll ---------- */
export function hawk(){
  const t = T(); const g = new t.Group(); const body = mat(0x6a4a2a), wing = mat(0x4a3420), beak = mat(0xe9b040), scroll = mat(0xf3ead2), tie = mat(0xc8323c);
  mesh(sph(.28, 8), body, 0, 0, 0, g).scale.set(1, .8, 1.5); mesh(sph(.17, 8), body, 0, .18, .38, g); mesh(cyl(0, .06, .18, 5), beak, 0, .16, .58, g).rotation.x = Math.PI / 2;
  const wl = new t.Group(), wr = new t.Group(); mesh(box(.9, .04, .34), wing, -.48, 0, 0, wl); mesh(box(.9, .04, .34), wing, .48, 0, 0, wr); g.add(wl, wr);
  const sc = mesh(cyl(.05, .05, .32, 6), scroll, 0, -.25, 0, g); sc.rotation.z = Math.PI / 2; mesh(cyl(.055, .055, .05, 6), tie, 0, -.25, 0, g).rotation.z = Math.PI / 2;
  g.userData.wings = [wl, wr]; return g;
}
export function summons(api, p, kind){
  const g = G(), pl = g && g.player; if(!g || !pl || !T()) return;
  const sc = g.scene, h = hawk(); sc.add(h);
  const yaw = pl.yaw || 0, sx = pl.pos.x + Math.sin(yaw + 2.4) * 34, sz = pl.pos.z + Math.cos(yaw + 2.4) * 34, sy = pl.pos.y + 22;
  let t = 0, phase = 0, out = 0;
  const ch = kind === "chunin";
  const gx = !ch && kind !== "academy" && api.rankSummons ? api.rankSummons(kind) : null;
  api.sfx("quest"); if(gx) api.toast(gx.toast, "good"); else api.toast(ch ? "🔔 War drums from the stadium: the Chunin Selection is calling…" : "🔔 The academy bell rings across the village…", "good");
  const off = addTick(function sumTick(dt){
    t += dt; const w = h.userData.wings; const fl = Math.sin(t * (phase ? 6 : 14)) * .7; w[0].rotation.z = fl; w[1].rotation.z = -fl;
    const tx = pl.pos.x + .5, ty = pl.pos.y + 2.4, tz = pl.pos.z + .2;
    if(phase === 0){ const k = Math.min(1, t / 3.2), e = 1 - Math.pow(1 - k, 3); h.position.set(sx + (tx - sx) * e, sy + (ty - sy) * e + Math.sin(k * Math.PI) * 3, sz + (tz - sz) * e); h.lookAt && h.lookAt(tx, ty, tz);
      if(k >= 1){ phase = 1; t = 0; letter(); } }
    else if(phase === 1){ h.position.set(tx, ty + Math.sin(t * 3) * .08, tz); }
    else { out += dt; h.position.y += dt * 9; h.position.x += dt * 12; if(out > 3){ off(); disposeTree(h); } }
  }, true);
  function letter(){
    const S = W.SL; const name = (p && p.name) || "recruit";
    const go = () => { phase = 2; travel(api); api.startAcademy(null); };
    if(gx){ api.card(gx.kick, gx.title, gx.body, [{ label: gx.go, id: "summonsGo", fn: () => { phase = 2; gx.start(); } },
      { label: "Later", ghost: 1, id: "summonsLater", fn: () => { phase = 2; api.ST.laterUntil = Date.now() + 15 * 60e3; api.toast("📝 It can wait. Open Menu → Exams when you're ready.", "good"); } }]); return; }
    if(ch){ api.card("📜 Summons · Chunin Selection", "The Chunin Selection begins", [
      "A messenger hawk lands on your shoulder with a scroll sealed in black wax.",
      api.el("p", { class: "ex2P" }, "\u201c" + name + ": your squad is entered in the Chunin Selection. Report to the exam hall. Bring your squad, your nerve and nothing else.\u201d"),
      api.el("p", { class: "ex2P mut" }, "\u2014 Arbiter Seiren")],
      [{ label: "Answer the summons", id: "summonsGo", fn: () => { phase = 2; api.startChunin(); } },
       { label: "Later", ghost: 1, id: "summonsLater", fn: () => { phase = 2; api.ST.laterUntil = Date.now() + 15 * 60e3; api.toast("🏆 The Selection can wait. Open Menu → Exams when you're ready.", "good"); } }]); return; }
    api.card("📜 Summons · Ninja Academy", "The Headband Trials begin", [
      "A messenger hawk lands on your shoulder with a sealed scroll.",
      api.el("p", { class: "ex2P" }, "\u201c" + name + ": report to the academy courtyard. Five trials stand between you and your headband. Bring your best. Bring your own pencil.\u201d"),
      api.el("p", { class: "ex2P mut" }, "\u2014 Instructor Hayate")],
      [{ label: "Answer the summons", id: "summonsGo", fn: go },
       { label: "Later", ghost: 1, id: "summonsLater", fn: () => { phase = 2; api.ST.laterUntil = Date.now() + 15 * 60e3; api.toast("🎓 The Trials can wait. Talk to Instructor Hayate when you're ready (Menu → Exams).", "good"); } }]);
    void S;
  }
}
/* move the player to the academy courtyard (only if they are far away) */
export function academySite(){
  const c = W.__SL2academyCtx, g = G();
  // up80: in the open world use the academy building's real site (the same one the building is built at); the academy.js
  // table is the old pre-open-world layout with no village offsets, so exams were held somewhere else entirely
  try{ const k = K(); if(g && g.ow && g.ow.on && k && typeof k.bld === "function"){ const b = k.bld(g.villageId || "leaf", "academy");
    if(b && b.out && isFinite(b.x) && isFinite(b.z) && isFinite(b.yaw)){ const ux = Math.sin(b.yaw), uz = Math.cos(b.yaw);
      return { L: { x: b.x, z: b.z, ux, uz, w: b.w, d: b.d, ow: 1 }, door: { x: b.out[0] + ux * .2, z: b.out[1] + uz * .2 } }; } } }catch(e){}
  if(!c || !c.academyLayout || !g) return null;
  const L = c.academyLayout(g.villageId || "leaf"); if(!L) return null;
  const half = L.d / 2, door = { x: L.x + L.ux * (half + 1.8), z: L.z + L.uz * (half + 1.8) };
  return { L, door };
}
export function travel(api){
  const s = academySite(), g = G(), pl = g && g.player; if(!s || !pl) return false;
  if(Math.hypot(pl.pos.x - s.door.x, pl.pos.z - s.door.z) < 30) return false;
  smoke(pl.pos.x, pl.pos.y + 1, pl.pos.z, 20);
  pl.pos.set(s.door.x, gy(s.door.x, s.door.z) + .2, s.door.z); if(pl.vel) pl.vel.set(0, 0, 0);
  /* up80: you used to face away from the academy with the camera put behind you, i.e. inside the academy building. Face the
     door instead, camera out in the courtyard behind you (the stages then place you and the camera themselves) */
  pl.yaw = Math.atan2(-s.L.ux, -s.L.uz);
  try{ if(!faceCam(pl)){ g.cam.yaw = pl.yaw + Math.PI; g.cam.first = true; } }catch(e){}
  smoke(s.door.x, pl.pos.y + 1, s.door.z, 20); api.toast("💨 You hurry to the academy courtyard.", "good"); return true;
}
