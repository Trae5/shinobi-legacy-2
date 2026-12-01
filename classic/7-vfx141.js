// vfx141.js - Shinobi Legacy: Remastered, up141 "Combat VFX pack".
// Standalone module, loaded by index.html right after combat136.js (<script type="module" src="vfx141.js?v=up141">).
// Adds hand-drawn sprite-sheet effects ON TOP of combat136's procedural sparks (which stay as the debris layer and are
// the fallback whenever this module is off or its textures are not loaded yet):
//   - sword: slash arcs per combo direction (horizontal / diagonal / vertical / thrust) + heavy arc, enemy swing arcs,
//     hit flashes (light / heavy / finisher / armour), blade clash + heavy crash, guard, parry, guard break, dodge dust.
//   - jutsu: fire / lightning / water / wind cast flashes and impacts, layered over jfx.js (its look stays).
// Seams (no game.js edit): combat136's public stats + lastClash (polled, no copies), block.js __slBlk.hit (wrapped
// outside combat136's wrapper, keeps its __c136 flag so it is never double-wrapped), jfx.js __slJfx2.rel / proj / end
// (game.js calls them through the property each time; we always call the original first or after, never instead),
// and a per-frame read of game.player / game.enemies state and hp (expando fields only, nothing written back).
// Renderer: one pool of THREE.Sprite billboards (one material + one cloned atlas texture per page each, all sharing the
// atlas image on the GPU), preallocated up to the tier cap, frame selection through texture offset / repeat, no
// per-frame allocation. Caps follow the quality tier (Low / Medium / High / Ultra from the Graphics Preset, perf level,
// touch) x combat136's "Combat effects" (Full / Reduced / Minimal); Reduce Motion drops flashes and whooshes.
// Textures load lazily (manifest + 2 PNG atlases in vfx141/) a moment after the game world exists; never blocks boot.
// Off switches: localStorage slVfx141 = "0" (nothing is loaded), window.__slVfx141 = false before load, the Combat page
// row "Sprite effects", __slVfx141.off() live, or combat136 being off. Never touches saves, network, server or epoch.
// Pure helpers are exported for node tests; nothing touches the DOM or starts a timer in node / with __slVfx141NoBoot.
export const VERSION = "v141.1";

/* ================================================================ pure config + helpers */
export const TIERS = {
  low:    { cap: 10, dist: 30 },
  medium: { cap: 18, dist: 45 },
  high:   { cap: 28, dist: 60 },
  ultra:  { cap: 40, dist: 80 },
};
// how each effect key is used: size = metres of its larger side, dur = seconds for the whole sheet (null = the sheet's
// own timing), a = alpha, y = height offset, tint = colour multiply (Kenney greyscale textures)
export const USE = {
  slashH:   { size: 2.3, dur: .26, a: .95 }, slashD: { size: 2.3, dur: .26, a: .95 }, slashV: { size: 2.1, dur: .28, a: .95 },
  slashT:   { size: 2.0, dur: .22, a: .95 }, slashHv: { size: 3.0, dur: .4, a: 1 }, slashEn: { size: 2.0, dur: .3, a: .8 },
  hit:      { size: .9, dur: .3, a: 1 },  hitHv: { size: 1.5, dur: .42, a: 1 },
  clash:    { size: 1.0, dur: .4, a: 1 },  crash: { size: 2.6, dur: .55, a: .9 },
  parry:    { size: 1.6, dur: .42, a: 1 },  block: { size: .9, dur: .34, a: .95 }, gbreak: { size: 1.6, dur: .5, a: 1 },
  dodge:    { size: 1.6, dur: .32, a: .85 }, dust: { size: 1.4, dur: .5, a: .8 },
  fireCast: { size: 1.3, dur: null, a: 1 }, fireHit: { size: 2.2, dur: null, a: 1 },
  boltCast: { size: 1.3, dur: null, a: 1 }, boltHit: { size: 2.6, dur: null, a: 1 },
  waterCast:{ size: 2.4, dur: null, a: .95 }, waterHit: { size: 2.4, dur: null, a: .95 },
  windCast: { size: 1.9, dur: null, a: .9 }, windHit: { size: 2.2, dur: null, a: .9 },
  flare:    { size: 1.4, dur: .16, a: .9 }, spark: { size: 1.3, dur: .2, a: .8 }, puff: { size: 1.3, dur: .6, a: .35 },
};
export const ELEMENTS = { fire: "fire", blackfire: "fire", lava: "fire", lightning: "bolt", water: "water", ice: "water", wind: "wind" };
export function elementKey(el){ return ELEMENTS[String(el || "").toLowerCase()] || null; }
export function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }

// quality tier: the Graphics Preset wins (Ultra only from there), else perf level / quality; touch never above medium
export function tierOf(o = {}){
  const p = String(o.preset || "");
  let t = p === "low" || p === "medium" || p === "high" || p === "ultra" ? p
    : o.perf === "low" || o.quality === "low" ? "low" : o.perf === "medium" || o.quality === "medium" ? "medium" : "high";
  if(o.touch && (t === "high" || t === "ultra") && p !== "high" && p !== "ultra") t = "medium";
  return t;
}
export function capOf(tier, fx){ const T = TIERS[tier] || TIERS.high; return Math.max(4, Math.round(T.cap * clamp(fx == null ? 1 : +fx || 0, .2, 1))); }
// which layers play. fx = combat136 Combat effects (1 Full, .6 Reduced, .3 Minimal); reduced = Reduce Motion
export function allow(layer, tier, fx, reduced){
  const full = fx >= .8, red = fx >= .45 && !full, hi = tier === "high" || tier === "ultra";
  switch(layer){
    case "arc": case "hit": case "clash": case "guard": case "jhit": return true;   // the core sprite of every event
    case "dust": case "cast": return full || red;
    case "dodge": return (full || red) && !reduced;
    case "extra": return !reduced && (full ? tier !== "low" : red ? hi : false);    // additive flare / star layers
    case "arcEnemy": return full ? tier !== "low" : red ? hi : false;
    default: return false;
  }
}
// sheet frame at time t (s): dur set -> evenly spread, else the sheet's own per-frame ms (number or array)
export function frameAt(t, n, ms, dur){
  if(n <= 1) return 0; if(t <= 0) return 0;
  if(dur){ return Math.min(n - 1, Math.floor(t / dur * n)); }
  const tm = t * 1000;
  if(typeof ms === "number"){ return Math.min(n - 1, Math.floor(tm / Math.max(1, ms))); }
  let acc = 0; for(let i = 0; i < n; i++){ acc += ms[i] || 60; if(tm < acc) return i; } return n - 1;
}
export function durOf(meta, use){
  if(use && use.dur) return use.dur; if(!meta) return .3;
  const ms = meta.ms; if(typeof ms === "number") return Math.max(.05, meta.n * ms / 1000);
  let s = 0; for(let i = 0; i < meta.n; i++) s += ms[i] || 60; return Math.max(.05, s / 1000);
}
// uv rect (three Texture offset / repeat, flipY = true) of frame i, written into out[4] (no allocation)
export function uvRect(meta, page, i, flip, out){
  const W = page.w, H = page.h, f = meta.f[Math.min(meta.f.length - 1, Math.max(0, i | 0))];
  const rw = meta.w / W, rh = meta.h / H, u0 = f[0] / W, v0 = 1 - (f[1] + meta.h) / H;
  if(flip){ out[0] = u0 + rw; out[2] = -rw; } else { out[0] = u0; out[2] = rw; }
  out[1] = v0; out[3] = rh; return out;
}
// slash sprite for a swing direction
export function swingKey(dir, heavy, enemy){
  if(enemy) return "slashEn"; if(heavy) return "slashHv";
  return dir === "vertical" ? "slashV" : dir === "diagonal" ? "slashD" : dir === "thrust" ? "slashT" : "slashH";
}
// on-screen orientation of a swing: fx / fy = the fighter's forward projected on camera right / up
export function arcPose(dir, side, fx, fy, out){
  const sgn = fx < -.05 ? -1 : 1; out.flip = side * sgn < 0; out.rot = 0;
  if(dir === "thrust"){ const l = Math.hypot(fx, fy); out.rot = l > .2 ? Math.atan2(fy, fx) : 0; out.flip = false; out.k = clamp(.45 + l * .7, .45, 1); return out; }
  if(dir === "diagonal") out.rot = (out.flip ? .45 : -.45);
  out.k = 1; return out;
}
export const CFG = { arcDelay: { light: .03, heavy: .12 }, castWindow: 1.2, hitGap: .1, elemGap: .25, enemyArcDist: 25, meleeRange: 6 };

/* ================================================================ runtime (browser only) */
const HAS_DOM = typeof window !== "undefined" && typeof document !== "undefined" && typeof requestAnimationFrame === "function";
const W = typeof window !== "undefined" ? window : globalThis;
const stats = { spawned: 0, recycled: 0, pool: 0, live: 0, loaded: false, loadMs: 0, loadErr: "", errors: 0, lastErr: "",
  ev: { arc: 0, arcEnemy: 0, hit: 0, hurt: 0, clash: 0, guard: 0, parry: 0, gbreak: 0, dodge: 0, cast: 0, jhit: 0 }, hooks: "" };
const API = { VERSION, CFG, TIERS, USE, stats, tierOf, capOf, allow, frameAt, durOf, uvRect, swingKey, arcPose, elementKey, off: null, on: null, isOff: null, status: null, demo: null };
function err(e){ stats.errors++; stats.lastErr = String(e && e.message || e); }
let OFF = false, DISABLED = false;
const SL = () => W.SL || {};
const game = () => { const s = SL(); return s.game || W.__SL2game || null; };
const settings = () => SL().settings || {};
const C136 = () => globalThis.__slC136 || null;
function c136Off(){ const C = C136(); try { return !C || (typeof C.isOff === "function" && C.isOff()); } catch (e) { return true; } }
function isOff(){ return OFF || DISABLED || settings().vfx141 === false || c136Off(); }
function fxLevel(){ const v = settings().combatFx; const n = v == null || v === "" ? 1 : +v; return isFinite(n) ? clamp(n, .2, 1) : 1; }
function reduced(){ const st = settings(); try { return !!(st.reduceMotion || st.reducedMotion || (W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches)); } catch (e) { return !!(st.reduceMotion || st.reducedMotion); } }
function tierNow(){ const s = SL(), st = settings(); return tierOf({ preset: st.p127Preset, perf: s.perfLevel, quality: st.quality, touch: !!s.isTouch }); }
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
function ctx(){ try { const f = globalThis.__SL2cctx; return typeof f === "function" ? f() || {} : {}; } catch (e) { return {}; } }

// cached per-frame view of the settings (read once a frame, not per spawn)
const Q = { tier: "high", fx: 1, red: false, cap: 28, dist: 60, t: 0 };
function refresh(t){ Q.tier = tierNow(); Q.fx = fxLevel(); Q.red = reduced(); Q.cap = capOf(Q.tier, Q.fx); Q.dist = (TIERS[Q.tier] || TIERS.high).dist; Q.t = t; }

/* ---------------------------------------------------------------- assets (lazy) */
let MAN = null, PAGES = null, BASE = null, LOADING = false;
function assetURL(rel){ try { const u = new URL("vfx141/" + rel, import.meta.url); return u.href; } catch (e) { return "vfx141/" + rel; } }
function loadImg(src){ return new Promise((res, rej) => { const im = new Image(); im.decoding = "async"; im.onload = () => res(im); im.onerror = () => rej(new Error("atlas " + src)); im.src = src; }); }
function load(){
  if(LOADING || MAN || !HAS_DOM) return; LOADING = true; const t0 = now();
  let q = ""; try { q = new URL(import.meta.url).search || ""; } catch (e) {}
  fetch(assetURL("manifest.json" + q)).then(r => { if(!r.ok) throw new Error("manifest " + r.status); return r.json(); })
    .then(m => Promise.all(m.pages.map(p => loadImg(assetURL(p.file + q)))).then(imgs => ({ m, imgs })))
    .then(({ m, imgs }) => {
      const T = ctx().T3; if(!T || !T.CanvasTexture) throw new Error("no THREE");
      BASE = imgs.map(im => { const x = new T.CanvasTexture(im); x.generateMipmaps = false; x.minFilter = 1006; x.magFilter = 1006; x.colorSpace = "srgb"; x.needsUpdate = true; return x; });
      PAGES = m.pages; MAN = m; stats.loaded = true; stats.loadMs = Math.round((now() - t0) * 1000);
    })
    .catch(e => { stats.loadErr = String(e && e.message || e); LOADING = false; RETRY = now() + 30; });
}
let RETRY = 0;

/* ---------------------------------------------------------------- sprite pool */
const POOL = []; let SEQ = 0;
const UV = [0, 0, 1, 1];
function makeItem(){
  const T = ctx().T3; if(!T || !T.Sprite || !T.SpriteMaterial || !BASE) return null;
  const texs = BASE.map(b => { const c = b.clone(); c.needsUpdate = true; return c; });
  const mat = new T.SpriteMaterial({ map: texs[0], color: 0xffffff, transparent: true, opacity: 1, depthWrite: false, blending: 1 });
  const spr = new T.Sprite(mat); spr.visible = false; spr.renderOrder = 6; spr.frustumCulled = false; spr.userData.vfx141 = 1;
  const it = { spr, mat, texs, alive: false, born: 0, key: "", meta: null, page: 0, t: 0, dur: .3, a: 1, flip: false, x: 0, y: 0, z: 0, fi: -1 };
  POOL.push(it); stats.pool = POOL.length; return it;
}
function grab(){
  const cap = Q.cap; let old = null;
  for(let i = 0; i < POOL.length && i < cap; i++){ const it = POOL[i]; if(!it.alive) return it; if(!old || it.born < old.born) old = it; }
  if(POOL.length < cap){ const it = makeItem(); if(it) return it; }
  if(old) stats.recycled++; return old;
}
function attach(it, sc){ const s = it.spr; if(s.parent !== sc){ try { if(s.parent) s.parent.remove(s); sc.add(s); } catch (e) { return false; } } return true; }
// spawn one effect; positional args only (no option objects in the hot path)
function spawn(key, x, y, z, sizeMul, rot, flip, tint, durMul){
  if(!MAN) return null; const meta = MAN.effects[key], use = USE[key]; if(!meta || !use) return null;
  const g = game(), sc = g && g.scene; if(!sc) return null;
  const cam = g.camera; if(cam && cam.position){ const dx = cam.position.x - x, dy = cam.position.y - y, dz = cam.position.z - z; if(dx * dx + dy * dy + dz * dz > Q.dist * Q.dist) return null; }
  const it = grab(); if(!it || !attach(it, sc)) return null;
  it.alive = true; it.born = ++SEQ; it.key = key; it.meta = meta; it.page = meta.page; it.t = 0; it.fi = -1; it.flip = !!flip;
  it.dur = durOf(meta, use) * (durMul || 1) * (Q.red ? .85 : 1); it.a = use.a * (Q.red && key.charAt(0) === "s" ? .8 : 1);
  const m = it.mat; m.map = it.texs[meta.page]; m.blending = meta.blend === "a" ? 2 : 1; m.rotation = rot || 0; m.opacity = it.a;
  m.color.setHex(tint == null ? 0xffffff : tint);
  const s = it.spr, big = use.size * (sizeMul || 1), mx = Math.max(meta.w, meta.h);
  s.scale.set(big * meta.w / mx, big * meta.h / mx, 1); s.center.set(flip ? 1 - meta.cx : meta.cx, meta.cy);
  s.position.set(x, y, z); s.visible = true; setFrame(it, 0); stats.spawned++;
  return it;
}
function setFrame(it, fi){
  if(fi === it.fi) return; it.fi = fi; uvRect(it.meta, PAGES[it.page], fi, it.flip, UV);
  const tx = it.mat.map; tx.offset.set(UV[0], UV[1]); tx.repeat.set(UV[2], UV[3]);
}
function step(dt){
  let live = 0;
  for(let i = 0; i < POOL.length; i++){
    const it = POOL[i]; if(!it.alive) continue;
    if(i >= Q.cap){ it.alive = false; it.spr.visible = false; continue; }
    it.t += dt; const u = it.t / it.dur;
    if(u >= 1){ it.alive = false; it.spr.visible = false; continue; }
    live++; const meta = it.meta;
    setFrame(it, frameAt(it.t, meta.n, meta.ms, USE[it.key].dur ? it.dur : 0) );
    it.mat.opacity = it.a * (u > .7 ? (1 - u) / .3 : 1);
  }
  stats.live = live; return live;
}
function clearAll(){ for(const it of POOL){ it.alive = false; it.spr.visible = false; } }

/* ---------------------------------------------------------------- game helpers */
function fwdX(e){ return Math.sin(+e.yaw || 0); }
function fwdZ(e){ return Math.cos(+e.yaw || 0); }
function weaponOf(e){
  const c = e.__v141w || (e.__v141w = { t: -9, w: null }), t = Q.t;
  if(t - c.t < .5 && c.w) return c.w; c.t = t;
  const C = C136(), WP = C && C.WEAPONS || {}, wc = (C && C.weaponClass) || (() => "default"); let k = "default";
  try { const A = globalThis.__slA2, m = e.model || e.mesh; if(A && typeof A.inspect === "function" && m){ const r = A.inspect(m); if(r && r.weapon != null) k = wc(r.weapon); } } catch (x) {}
  if(k === "default"){ try { const B = globalThis.__slBlk; if(B && typeof B.classify === "function" && e.model){ const r = B.classify(e.model); if(r && r.c) k = wc(r.c === "spear" ? "staff" : r.c); } } catch (x) {} }
  c.w = WP[k] || WP.default || { combo: ["horizontal", "diagonal", "vertical"], heavy: "vertical", run: "thrust", air: "diagonal", spark: [0xfff1c4, 0xffa640] };
  c.w.__k = k; return c.w;
}
// camera right / up (from its world matrix, no allocation)
const CB = { rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0 };
function camBasis(g){ const c = g && g.camera, e = c && c.matrixWorld && c.matrixWorld.elements; if(!e) return; CB.rx = e[0]; CB.ry = e[1]; CB.rz = e[2]; CB.ux = e[4]; CB.uy = e[5]; CB.uz = e[6]; }
const POSE = { flip: false, rot: 0, k: 1 };
function swingArc(e, dir, heavy, enemy, side, reach){
  const fx = fwdX(e), fz = fwdZ(e), sx = fx * CB.rx + fz * CB.rz, sy = fx * CB.ux + fz * CB.uz;
  arcPose(dir, side, sx, sy, POSE);
  const key = swingKey(dir, heavy, enemy), d = dir === "thrust" ? .35 : .75 * reach, P = e.pos;
  return spawn(key, P.x + fx * d, (P.y || 0) + (dir === "vertical" ? 1.05 : 1.15), P.z + fz * d, reach * POSE.k * (heavy && dir === "thrust" ? .8 : 1), POSE.rot, POSE.flip, null, 1);
}
function reachOf(w){ const k = w && w.__k; return k === "zan" ? 1.2 : k === "staff" ? 1.25 : k === "kunai" ? .7 : k === "default" ? .6 : 1; }

/* ---------------------------------------------------------------- event layers */
function onArc(p, st){
  const w = weaponOf(p); if(w.__k === "default") return;                              // fists: hits only, no blade arc
  const C = C136(), heavy = st === "heavy", m = /^light(\d)$/.exec(st);
  const dir = C && typeof C.swingOf === "function" ? C.swingOf(st, w, { airborne: p.grounded === false, running: (p.speedNow || 0) > 6 }) : "horizontal";
  const side = m && +m[1] === 2 ? -1 : 1;
  if(swingArc(p, dir, heavy || st === "light3" && w.__k === "zan", false, side, reachOf(w))) stats.ev.arc++;
}
function onEnemyArc(e){
  if(!allow("arcEnemy", Q.tier, Q.fx, Q.red)) return; const w = weaponOf(e); if(w.__k === "default") return;
  const dir = e.comboN === 2 ? "vertical" : e.comboN === 1 ? "diagonal" : "horizontal";
  if(swingArc(e, dir, false, true, e.comboN === 1 ? -1 : 1, reachOf(w) * (e.isBoss ? 1.25 : 1))) stats.ev.arcEnemy++;
}
function hitPoint(from, to, r, yk){ const tx = to.pos.x - from.pos.x, tz = to.pos.z - from.pos.z, td = Math.hypot(tx, tz) || 1; HP.x = to.pos.x - tx / td * r; HP.y = (to.pos.y || 0) + yk; HP.z = to.pos.z - tz / td * r; return HP; }
const HP = { x: 0, y: 0, z: 0 };
function onMeleeHit(p, d, st){
  const w = weaponOf(p), heavy = st === "heavy" || st === "light3", armor = !!(d.isBoss || d.armor || d.armored);
  const P = hitPoint(p, d, d.radius || .45, 1.15), ex = allow("extra", Q.tier, Q.fx, Q.red);
  spawn(heavy ? "hitHv" : "hit", P.x, P.y, P.z, armor ? 1.1 : 1, 0, (Q.t * 7 | 0) % 2 === 1, armor ? 0xdfe8ff : null, 1);
  if(ex) spawn("flare", P.x, P.y, P.z, heavy ? 1.3 : .8, 0, false, armor ? 0xbfd6ff : (w.spark ? w.spark[1] : 0xffa640), 1);
  if(heavy && allow("dust", Q.tier, Q.fx, Q.red)) spawn("puff", d.pos.x, (d.pos.y || 0) + .35, d.pos.z, 1, 0, false, 0xb9ab94, 1);
  stats.ev.hit++;
}
function onHurt(pl, e){
  const P = hitPoint(e, pl, .4, 1.1); spawn("hit", P.x, P.y, P.z, .75, 0, true, 0xffb080, .9); stats.ev.hurt++;
}
function onClash(c){
  const pt = c && c.point; if(!pt) return; const crash = c.type === "crash", ex = allow("extra", Q.tier, Q.fx, Q.red);
  spawn("clash", pt.x, pt.y, pt.z, crash ? 1.4 : 1, 0, false, null, 1);
  if(ex){ spawn("spark", pt.x, pt.y, pt.z, crash ? 1.4 : 1, (SEQ % 6) * .5, false, 0xfff1c4, 1); spawn("flare", pt.x, pt.y, pt.z, crash ? 1.5 : 1.1, 0, false, 0xffd890, 1); }
  if(crash){ spawn("crash", pt.x, pt.y - .2, pt.z, 1, 0, false, null, 1); if(allow("dust", Q.tier, Q.fx, Q.red)) spawn("puff", pt.x, pt.y - .6, pt.z, 1.4, 0, false, 0xb9ab94, 1); }
  stats.ev.clash++;
}
function onGuard(def, from, res, broke, parried){
  if(!def || !def.pos || !from || !from.pos) return;
  const tx = from.pos.x - def.pos.x, tz = from.pos.z - def.pos.z, td = Math.hypot(tx, tz) || 1;
  const x = def.pos.x + tx / td * .5, y = (def.pos.y || 0) + 1.2, z = def.pos.z + tz / td * .5, ex = allow("extra", Q.tier, Q.fx, Q.red);
  if(broke){ spawn("gbreak", x, y, z, 1, 0, false, null, 1); if(ex) spawn("flare", x, y, z, 1.5, 0, false, 0xff9a40, 1); stats.ev.gbreak++; return; }
  if(!res) return;
  if(parried){ spawn("parry", x, y, z, 1, 0, false, null, 1); if(ex){ spawn("spark", x, y, z, 1.1, 0, false, 0x9fe0ff, 1); spawn("flare", x, y, z, 1.2, 0, false, 0xcfefff, 1); } stats.ev.parry++; return; }
  spawn("block", x, y, z, 1, 0, false, null, 1); stats.ev.guard++;
}
function onDodge(p){
  const P = p.pos, y = P.y || 0, fx = fwdX(p), fz = fwdZ(p);
  if(allow("dust", Q.tier, Q.fx, Q.red)) spawn("dust", P.x - fx * .3, y + .25, P.z - fz * .3, 1, 0, (fx * CB.rx + fz * CB.rz) > 0, null, 1);
  if(allow("dodge", Q.tier, Q.fx, Q.red)) spawn("dodge", P.x, y + .9, P.z, 1, 0, (fx * CB.rx + fz * CB.rz) < 0, null, 1);
  stats.ev.dodge++;
}

/* ---------------------------------------------------------------- jutsu (jfx.js seam) */
const CAST = { open: 0, el: null, t: -9, caster: null };
const ELC = new Map();
function elOf(id){
  id = String(id || ""); if(ELC.has(id)) return ELC.get(id); let k = null;
  try { const J = globalThis.__slJfx2, A = globalThis.__slJxA, def = A && A.J && A.J[id]; if(J && typeof J.classify === "function"){ const c = J.classify(id, def || { name: "" }, null); k = elementKey(c && c.el); } } catch (e) {}
  if(ELC.size > 300) ELC.clear(); ELC.set(id, k); return k;
}
function onCast(ent, id){
  if(isOff() || !MAN || !ent || !ent.pos) return; const k = elOf(id); const g = game();
  CAST.open = 1; CAST.el = k; CAST.t = Q.t; CAST.caster = ent; if(!k || !allow("cast", Q.tier, Q.fx, Q.red)) return;
  const fx = fwdX(ent), fz = fwdZ(ent), P = ent.pos; camBasis(g);
  const sx = fx * CB.rx + fz * CB.rz, sy = fx * CB.ux + fz * CB.uz, dirKey = k === "water" || k === "wind";
  const rot = dirKey && Math.hypot(sx, sy) > .25 ? Math.atan2(sy, sx) : 0;
  if(spawn(k + "Cast", P.x + fx * .7, (P.y || 0) + 1.2, P.z + fz * .7, ent === (g && g.player) ? 1 : .8, k === "wind" ? 0 : rot, k === "wind" && sx < 0, null, 1)) stats.ev.cast++;
}
function onImpact(x, y, z, k, big){
  if(!k) return; const it = spawn(k + "Hit", x, y + (k === "water" ? -.3 : 0), z, big || 1, 0, (SEQ & 1) === 1 && k !== "fire", null, 1);
  if(it) stats.ev.jhit++;
  if(it && k === "fire" && allow("extra", Q.tier, Q.fx, Q.red)) spawn("flare", x, y, z, 1.6, 0, false, 0xff7a20, 1);
}
function onProjEnd(pr){
  if(isOff() || !MAN || !pr || !pr.pos || !pr.__v141el) return; const P = pr.pos;
  onImpact(P.x, P.y, P.z, pr.__v141el, (pr.radius || .4) > .9 ? 1.3 : 1);
}

/* ---------------------------------------------------------------- hook installers (idempotent) */
function wrapBlock(){
  const B = globalThis.__slBlk; if(!B || typeof B.hit !== "function" || B.hit.__v141) return !!(B && B.hit && B.hit.__v141);
  if(!B.hit.__c136) return false;                                  // wait for combat136's own wrapper first
  const h = B.hit;
  const H = function(n, e, t, r, s){
    if(isOff()) return h.apply(this, arguments);
    const st0 = B.stats || {}, b0 = st0.breaks | 0, p0 = st0.parries | 0;
    const res = h.apply(this, arguments);
    try { const st = B.stats || {}; onGuard(e, t && t.from, res, (st.breaks | 0) > b0, (st.parries | 0) > p0); } catch (x) { err(x); }
    return res;
  };
  H.__c136 = 1; H.__v141 = 1; H.__inner = h; B.hit = H; stats.hooks += "block "; return true;
}
function wrapJfx(){
  const J = globalThis.__slJfx2; if(!J || typeof J.rel !== "function" || J.rel.__v141) return !!(J && J.rel && J.rel.__v141);
  const r = J.rel, pj = J.proj, en = J.end;
  const R = function(ent, id, ph){ const o = r.apply(this, arguments); try { if(ph) CAST.open = 0; else onCast(ent, id); } catch (x) { CAST.open = 0; err(x); } return o; };
  R.__v141 = 1; R.__inner = r; J.rel = R;
  if(typeof pj === "function"){ const P = function(g, pr){ const o = pj.apply(this, arguments); try { if(CAST.open && CAST.el && pr) pr.__v141el = CAST.el; } catch (x) {} return o; }; P.__v141 = 1; P.__inner = pj; J.proj = P; }
  if(typeof en === "function"){ const E = function(g, pr){ try { onProjEnd(pr); } catch (x) { err(x); } return en.apply(this, arguments); }; E.__v141 = 1; E.__inner = en; J.end = E; }
  stats.hooks += "jfx "; return true;
}
function settingsRow(){
  const R = W.slSettingsRows; if(!R || typeof R.add !== "function" || R.__v141) return; R.__v141 = 1;
  const st = settings(); if(st.vfx141 === undefined) st.vfx141 = true;
  try { R.add("combat", (o) => { try { return o.onoff("vfx141", "Sprite effects", "Hand-drawn slash, impact and jutsu effects on top of the combat sparks. Off keeps only the simple sparks."); } catch (e) { err(e); return null; } }); } catch (e) { err(e); }
}

/* ---------------------------------------------------------------- per-frame watcher */
const C0 = { clashes: -1, n: 0 };
function watch(g, t){
  const pl = g.player, C = C136(); if(!pl || !pl.pos) return;
  // clashes: combat136 counts them and keeps the last one (point + type)
  const cs = C && C.stats; if(cs){ if(C0.clashes < 0) C0.clashes = cs.clashes; if(cs.clashes > C0.clashes){ C0.clashes = cs.clashes; const lc = C.lastClash; if(lc && lc.point) onClash(lc); } }
  // player swing arcs + dodge
  const st = String(pl.state || ""), o = pl.__v141o || (pl.__v141o = { st: "", arc: 0 });
  if(st !== o.st){ o.st = st; o.arc = /^light\d$/.test(st) || st === "heavy" ? 1 : 0; if(st === "dodge") onDodge(pl); }
  if(o.arc && (+pl.t || 0) >= (st === "heavy" ? CFG.arcDelay.heavy : CFG.arcDelay.light)){ o.arc = 0; onArc(pl, st); }
  // hp watch: melee hits on enemies, elemental hits shortly after the player's cast, enemy hits on the player
  const melee = /^light\d$/.test(st) || st === "heavy", recentCast = CAST.caster === pl && CAST.el && t - CAST.t < CFG.castWindow;
  const en = g.enemies; let near = null;
  if(en) for(let i = 0; i < en.length; i++){
    const e = en[i]; if(!e || !e.pos) continue;
    const es = e.state; if(es !== e.__v141s){ if(es === "attack" && e.__v141s !== undefined) onEnemyArc(e); e.__v141s = es; }
    const dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z, dd = dx * dx + dz * dz;
    if(es === "attack" && dd < 25 && (!near || dd < near.dd)){ near = e; near.dd = dd; }
    const hp = +e.hp, prev = e.__v141hp; e.__v141hp = hp; if(prev == null || !(hp < prev)) continue;
    if(t - (e.__c136blk || -9) < .12) continue;                      // guarded: the block layer drew it
    if(melee && dd < CFG.meleeRange * CFG.meleeRange){ if(t - (e.__v141t || -9) < CFG.hitGap) continue; e.__v141t = t; onMeleeHit(pl, e, st); }
    else if(recentCast && t - (e.__v141j || -9) > CFG.elemGap && t - (e.__v141t || -9) > CFG.elemGap){ e.__v141j = t; onImpact(e.pos.x, (e.pos.y || 0) + 1, e.pos.z, CAST.el, e.isBoss ? 1.3 : .85); }
  }
  const php = +pl.hp, pprev = pl.__v141hp; pl.__v141hp = php;
  if(pprev != null && php < pprev && near && st !== "block" && t - (pl.__c136blk || -9) > .12) onHurt(pl, near);
}

let rafOn = false, lastT = 0, pollN = 0;
function frame(){
  if(!rafOn) return; requestAnimationFrame(frame);
  const t = now(), dt = clamp(t - (lastT || t), 0, .1); lastT = t;
  try {
    if(isOff()){ if(stats.live) clearAll(), stats.live = 0; return; }
    const g = game(); if(!g || !g.player || !g.scene) return;
    if(!MAN){ if(!LOADING && t > RETRY && pollN > 2) load(); return; }
    if(t - Q.t > .5) refresh(t); else Q.t = t;
    camBasis(g); watch(g, t); step(dt);
  } catch (e) { err(e); }
}
function poll(){
  try { if(!isOff()){ wrapBlock(); wrapJfx(); } settingsRow(); } catch (e) { err(e); }
  pollN++; setTimeout(poll, pollN < 120 ? 500 : 2000);
}
API.off = () => { OFF = true; clearAll(); return true; };
API.on = () => { OFF = false; DISABLED = false; return true; };
API.isOff = isOff;
API.status = () => ({ VERSION, off: isOff(), tier: Q.tier, fx: Q.fx, reduced: Q.red, cap: Q.cap, loaded: stats.loaded, loadMs: stats.loadMs, loadErr: stats.loadErr,
  pool: stats.pool, live: stats.live, spawned: stats.spawned, recycled: stats.recycled, ev: Object.assign({}, stats.ev), hooks: stats.hooks, errors: stats.errors, lastErr: stats.lastErr });
// debug: play one effect 2 m in front of the player
API.demo = (key) => { const g = game(), p = g && g.player; if(!p || !p.pos || !MAN) return false; refresh(now()); const fx = fwdX(p), fz = fwdZ(p); return !!spawn(key, p.pos.x + fx * 2, (p.pos.y || 0) + 1.2, p.pos.z + fz * 2, 1, 0, false, null, 1); };
API.keys = () => MAN ? Object.keys(MAN.effects) : [];
API._t = { spawn, step, POOL, Q, refresh, setManifest: (m, base) => { MAN = m; PAGES = m.pages; BASE = base; stats.loaded = true; }, watch, wrapBlock, wrapJfx, CAST, onCast };

export function boot(){
  if(globalThis.__slVfx141 && globalThis.__slVfx141.VERSION === VERSION) return globalThis.__slVfx141;
  let disabled = W.__slVfx141Off === true || W.__slVfx141 === false;
  globalThis.__slVfx141 = API; try { if(HAS_DOM && W.localStorage && W.localStorage.getItem("slVfx141") === "0") disabled = true; } catch (e) {}
  if(disabled){ DISABLED = true; return API; }
  if(!HAS_DOM || globalThis.__slVfx141NoBoot) return API;
  rafOn = true; requestAnimationFrame(frame); setTimeout(poll, 400);
  return API;
}
boot();
export default API;
