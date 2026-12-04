// mythic_drop.js (up72) - Shinobi Legacy: Remastered, THE MYTHIC COLLECTION DROP.
// The content side of the two Mythic Limited packs (Blood of the Ruined God, The Voidwalker Collection): the four jutsu,
// the two swords, auras, titles, elimination effects and awakenings, and window.SLMythic, the API the up70 shop calls.
// Ownership comes from the server (the shop calls setOwned); nothing here can buy, grant or price anything.
// Loaded as a module from index.html; it waits for the game (window.SL.game) and never changes a save it didn't write.
import * as C from "./mythic_core.js?v=up72";
import * as D from "./mythic_data.js?v=up72";
import * as FX from "./mythic_fx.js?v=up72";
import * as JT from "./mythic_jutsu.js?v=up72";

const W = typeof window !== "undefined" ? window : globalThis;
const SWORDS = ["sw_kurogane", "sw_shinkai"], BASE_SWORD = "g3_katana";   // stats are the Dusk Katana's, exactly
const TITLE_COLOR = { title_ruined_god: "#ff4a52", title_voidwalker: "#c9b2ff" };
const store = new C.Store();
const S = { game: null, ctx: null, prof: null, engines: new Map(), aura: null, remote: new WeakMap(), remotes: new Set(), wrapped: new WeakSet(),
  vx: false, last: 0, raf: 0, awakeT: -99, lastForm: null, applying: false, dirty: true, booted: false, protoDone: new WeakSet(), listeners: [] };
const nowS = () => (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
const lowFx = () => { try { const s = W.SL; return !!(s && (s.isTouch || (s.settings && s.settings.quality === "low") || s.perfLevel === "low")); } catch (e) { return false; } };
const ctxOf = () => { try { return W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { return null; } };
const isOwner = () => { try { const a = W.SLOwnerAuth; return !!(a && a.unlocked && a.unlocked()); } catch (e) { return false; } };

/* ------------------------------------------------------------------ effect engines (one per scene) */
function engineFor(scene) {
  if (!scene) return null; let E = S.engines.get(scene);
  if (!E) { const c = S.ctx || ctxOf(); if (!c || !c.T3) return null; E = new FX.Engine(c.T3, scene, { low: lowFx() }); S.engines.set(scene, E); }
  return E;
}
const gameEngine = (game) => engineFor(game && game.scene);

/* ------------------------------------------------------------------ items: swords as real equipment */
// The sword items copy every stat field of the Dusk Katana (bonus, crit, jutsuMul, armor, fx), so equipping one changes
// nothing about damage, speed, reach, stagger or combos. They are never sold, priced in ryo or listed in the ryo shop.
export function swordItem(ITEMS, id) {
  const base = ITEMS && ITEMS[BASE_SWORD]; if (!base) return null; const it = D.ITEMS[id];
  const o = { ...base, id, name: it.name, rarity: "mythical", price: 0, sell: 0, icon: it.icon, desc: it.desc + " " + it.gameplay, mythic: 1 };
  delete o.g3; return o;
}
function registerItems(ctx) {
  const I = ctx && ctx.ITEMS; if (!I || !I[BASE_SWORD]) return false;
  for (const id of SWORDS) if (!I[id] || !I[id].mythic) { const o = swordItem(I, id); if (o) I[id] = o; }
  return true;
}

/* ------------------------------------------------------------------ the player's own profile */
// profile.mythic = { v, own, eq, prevW, prevTitle, pv } (see mythic_core Store). Inventory, equipment.weapon, unlocked
// jutsu and titlesOwned are only touched for Mythic ids.
function prof() { const g = S.game; return g && g.profile; }
function applyProfile(why) {
  const p = prof(), ctx = S.ctx; if (!p || S.applying) return; S.applying = true;
  try {
    const M = p.mythic && typeof p.mythic === "object" ? p.mythic : (p.mythic = { v: 1 });
    const can = (id) => store.can(id), confirmed = store.known;
    // jutsu: learned while owned (or previewed), forgotten when the server says they're not owned
    p.unlocked = Array.isArray(p.unlocked) ? p.unlocked : [];
    const pv = new Set(Array.isArray(M.pv) ? M.pv : []);
    for (const id of C.JUTSU_IDS) {
      const has = p.unlocked.includes(id);
      if (can(id)) { if (!has) { p.unlocked.push(id); if (!store.owns(id)) pv.add(id); } if (store.owns(id)) pv.delete(id); }
      else if (has && (confirmed || pv.has(id))) {
        p.unlocked = p.unlocked.filter((x) => x !== id); pv.delete(id);
        if (Array.isArray(p.jutsuSlots)) p.jutsuSlots = p.jutsuSlots.map((x) => (x === id ? null : x));
      }
    }
    // swords: one in the pouch while owned
    p.inventory = p.inventory || {}; p.equipment = p.equipment || {};
    for (const id of SWORDS) {
      if (can(id)) { if (!(p.inventory[id] > 0)) p.inventory[id] = 1; if (!store.owns(id)) pv.add(id); else pv.delete(id); }
      else if ((confirmed || pv.has(id)) && (p.inventory[id] || p.equipment.weapon === id)) {
        delete p.inventory[id]; pv.delete(id);
        if (p.equipment.weapon === id) p.equipment.weapon = p.inventory[M.prevW] > 0 ? M.prevW : null;
      }
    }
    M.pv = [...pv];
    if (why === "equip" || why === "load") {
      const want = store.eq.sword && can(store.eq.sword) ? store.eq.sword : null, cur = p.equipment.weapon;
      if (want && cur !== want) { if (!SWORDS.includes(cur)) M.prevW = cur || null; p.equipment.weapon = want; }
      else if (!want && SWORDS.includes(cur) && why === "equip") p.equipment.weapon = M.prevW && p.inventory[M.prevW] > 0 ? M.prevW : null;
    }
    // titles: owned titles join the title list; the equipped one is shown (to everyone, through the normal title field)
    p.titlesOwned = Array.isArray(p.titlesOwned) ? p.titlesOwned : [];
    for (const id of ["title_ruined_god", "title_voidwalker"]) {
      const t = C.TITLE_TEXT[id];
      if (store.owns(id)) { if (!p.titlesOwned.includes(t)) p.titlesOwned.push(t); }
      else if (confirmed && p.titlesOwned.includes(t)) { p.titlesOwned = p.titlesOwned.filter((x) => x !== t); if (p.title === t) p.title = M.prevTitle && p.titlesOwned.includes(M.prevTitle) ? M.prevTitle : ""; }
    }
    if (why === "equip" || why === "load") {
      const tid = store.eq.title, t = tid && C.TITLE_TEXT[tid], ours = Object.values(C.TITLE_TEXT);
      if (t && can(tid)) { if (p.title !== t) { if (!ours.includes(p.title)) M.prevTitle = p.title || ""; p.title = t; } }
      else if (why === "equip" && ours.includes(p.title)) p.title = M.prevTitle && p.titlesOwned.includes(M.prevTitle) ? M.prevTitle : "";
    }
    store.save(p);
    try { ctx && ctx.bus && (ctx.bus.emit("inventory"), ctx.bus.emit("stats")); } catch (e) {}
    try { const pl = S.game.player; pl && typeof pl.refreshStats === "function" && pl.refreshStats(false); } catch (e) {}
    applyAura();
  } catch (e) { if (W.SL_DEBUG) console.warn("mythic apply", e); }
  S.applying = false;
}

/* ------------------------------------------------------------------ auras */
function auraOn(ent, kind) {
  const R = S.remote.get(ent) || {}; if (R.aura && R.auraKind === kind && R.auraModel === ent.model) return;
  R.aura = null; R.auraKind = null;
  const E = gameEngine(S.game); if (E && kind && ent.model && ent.model.root) { R.aura = FX.aura(E, ent.model, kind); R.auraKind = kind; R.auraModel = ent.model; }
  S.remote.set(ent, R);
}
function applyAura() {
  const pl = S.game && S.game.player; if (!pl || !pl.model) return;
  const k = store.eq.aura && store.can(store.eq.aura) ? store.eq.aura : null;
  if (!k) { if (S.aura) S.aura = null; return; }
  if (!S.aura || S.aura.kind !== k || S.aura.model !== pl.model) { const E = gameEngine(S.game); S.aura = E ? { kind: k, model: pl.model, h: FX.aura(E, pl.model, k), last: null } : null; }
}

/* ------------------------------------------------------------------ eliminations, awakenings */
function playElim(pos, kind, h) { const E = gameEngine(S.game); if (E && pos) FX.elim(E, pos, kind, h || 1.8); }
function playAwaken(pos, kind) { const E = gameEngine(S.game); if (E && pos) { FX.awaken(E, pos, kind); try { S.ctx.sfx[kind === "awaken_ruin" ? "rinAwaken" : "celAwaken"](); } catch (e) {} } }
function onKill(e) {
  const k = store.eq.elim; if (!k || !store.can(k) || !e || !e.pos) return;
  const at = { x: e.pos.x, y: e.pos.y, z: e.pos.z };
  playElim(at, k, (e.bodyH || e.height || 1.8));
  emit(C.evCode("elim", at.x, at.z, at.y, k === "elim_void" ? 1 : 0));
}
function onAwaken(src) {
  const k = store.eq.awaken, pl = S.game && S.game.player; if (!k || !store.can(k) || !pl) return false;
  const t = nowS(); if (t - S.awakeT < 4) return false; S.awakeT = t;
  playAwaken(pl.pos, k); emit(C.evCode("awaken", pl.pos.x, pl.pos.z, pl.pos.y, k === "awaken_void" ? 1 : 0));
  return true;
}
function emit(code) { try { code && S.ctx && S.ctx.bus.emit("ckev", { k: "ck", id: code }); } catch (e) {} }

/* ------------------------------------------------------------------ game hooks (all idempotent) */
/*hg153{ up153 hook guard: copy the other modules' "__" marks onto a new wrapper, skip when our own wrapper is already in the chain, depth cap 32 */function hg153on(k){try{var v=W.localStorage&&W.localStorage.getItem(k);return v!=="0"&&v!=="off";}catch(e){return true;}}function hg153has(f,t){for(var i=0;f&&i<64;i++,f=f._sl153in)if(f._sl153===t||f["__"+t])return true;return false;}function hg153cap(f,dk,t){if(f&&(f[dk]|0)>=32){if(!hg153cap[t]){hg153cap[t]=1;try{console.warn("up153: "+t+" hook chain at the depth cap, not wrapping again");}catch(e){}}return true;}return false;}function hg153mark(w,f,dk,t){if(f)for(var k of Object.keys(f))if(k.startsWith("__"))w[k]=f[k];w[dk]=(f?(f[dk]|0):0)+1;w._sl153=t;w._sl153in=f||null;return w;}function hg153dd(a){if(!Array.isArray(a))return a;var s=new Set();return a.filter(function(x){if(!x)return false;var k=x.id!=null?"i"+x.id:"n"+x.name+"@"+x.at;if(s.has(k))return false;s.add(k);return true;});}/*}hg153*/
function hookGame(game) {
  const ctx = S.ctx;
  // jutsu: table entries, effect handlers, cast gate
  JT.register(ctx, { engine: gameEngine, owns: (id) => store.can(id), preview: () => store.preview, ctx: () => S.ctx });
  // kills
  if (typeof game.onEnemyKilled === "function" && !game.onEnemyKilled.__my && !(hg153on("slWrapGuard") && (hg153has(game.onEnemyKilled, "my") || hg153cap(game.onEnemyKilled, "__slDepth", "enemyKilled")))) {
    const o = game.onEnemyKilled, f = function (e) { const r = o.apply(this, arguments); try { if (e && !e.isRemote) onKill(e); } catch (x) {} return r; };
    if (hg153on("slWrapGuard")) hg153mark(f, o, "__slDepth", "my"); f.__my = 1; game.onEnemyKilled = f;
  }
  // bus: awakenings, aura flare on own jutsu
  if (!S.busOn && ctx.bus && ctx.bus.on) {
    S.busOn = 1; const b = ctx.bus;
    b.on("clanAwaken", () => onAwaken("clan"));
    b.on("form", (e) => { const id = e && e.id; if (id && id !== S.lastForm) onAwaken("form"); S.lastForm = id || null; });
    b.on("rinOrigin", (e) => { if (e && e.on) onAwaken("origin"); });
    b.on("celGod", (e) => { if (e && e.on) onAwaken("god"); });
    b.on("jutsu", () => { try { S.aura && S.aura.h && S.aura.h.flare(); } catch (e) {} });
  }
  hookNet(game);
}
function hookNet(game) {
  const ck = game && game.ck;
  if (ck && !S.wrapped.has(ck)) {
    if (typeof ck.remoteEv === "function") {
      const o = ck.remoteEv, f = function (rp, e) {
        try { if (e && typeof e.id === "string" && e.id.startsWith("my:")) { remoteEvent(rp, e.id); return; } } catch (x) { return; }
        return o.apply(this, arguments);
      };
      for (const k of Object.keys(o)) if (k.startsWith("__")) f[k] = o[k];   // keep other modules' wrap flags (marks, marks_body)
      f.__my = 1; ck.remoteEv = f;
    }
    if (typeof ck.remote === "function") {
      const o = ck.remote, f = function (e, t) { try { remoteLooks(e, t); } catch (x) {} return o.apply(this, arguments); };
      for (const k of Object.keys(o)) if (k.startsWith("__")) f[k] = o[k];
      f.__my = 1; ck.remote = f;
    }
    S.wrapped.add(ck);
  }
  // outgoing looks: the shop writes `sxp` from the server's equip state; without the shop we write the same field
  if (!S.vx || !W.__slInjVx) {
    const prev = W.__slInjVx, f = function (s) {
      try { prev && prev(s); } catch (e) {}
      try { if (s && !s.sxp) { const c = C.eqCode(ownEq()); if (c) s.sxp = c; } } catch (e) {}
    };
    if (prev) for (const k of Object.keys(prev)) if (k.startsWith("__")) f[k] = prev[k];
    f.__my = 1; W.__slInjVx = f; S.vx = true;
  }
}
const ownEq = () => { const o = {}; for (const s of C.SLOTS) if (store.eq[s] && store.can(store.eq[s])) o[s] = store.eq[s]; return o; };

/* ------------------------------------------------------------------ other players */
function protoPatch(rp) {
  // the game's generic remote-cast orb would double up with the real Mythic visuals: show the signs instead
  const P = rp && Object.getPrototypeOf(rp); if (!P || S.protoDone.has(P) || typeof P.play !== "function") return;
  const o = P.play; P.play = function (e) {
    try { if (e && e.k === "j" && C.JUTSU_IDS.includes(e.id)) { const Wv = S.game && JT.gameW(S.game, S.ctx, jOpts); if (Wv) JT.remoteSigns(Wv, this, e.id); nameTag(this, e.id); return; } } catch (x) {}
    return o.apply(this, arguments);
  };
  S.protoDone.add(P);
}
function nameTag(rp, id) {
  try {
    const c = S.ctx, d = D.ITEMS[id]; if (!c || !c.textSprite || !rp.model) return;
    rp.cast && rp.model.root.remove(rp.cast); const sp = rp.cast = c.textSprite(`${d.icon} ${d.name}`, { color: C.THEME_OF(id) === "void" ? "#c9b2ff" : "#ff4a52", size: 30 });
    sp.position.y = 2.85; rp.model.root.add(sp); setTimeout(() => { if (rp.cast === sp) { rp.model.root.remove(sp); rp.cast = null; } }, 1300);
  } catch (e) {}
}
const jOpts = { engine: gameEngine, owns: (id) => store.can(id), preview: () => store.preview, ctx: () => S.ctx };
export function remoteEvent(rp, code) {
  if (!rp) return null; protoPatch(rp);
  const d = C.evDecode(code); if (!d) return null;
  const Wv = S.game && S.ctx ? JT.gameW(S.game, S.ctx, jOpts) : null;
  if (C.JUTSU_IDS.includes(d.kind)) { if (Wv) JT.remoteCast(Wv, rp, code); return d; }
  if (d.kind === "elim") playElim({ x: d.x, y: d.y, z: d.z }, d.extra ? "elim_void" : "elim_ruin");
  else if (d.kind === "awaken") playAwaken(rp.pos || { x: d.x, y: d.y, z: d.z }, d.extra ? "awaken_void" : "awaken_ruin");
  else if (d.kind === "inspect") eqmCall((M) => M.inspect && M.inspect(rp.model));
  return d;
}
function remoteLooks(e, t) {
  if (!e) return; protoPatch(e);
  if (t && typeof t.sxp === "string") { const R = S.remote.get(e); if (!R || R.code !== t.sxp || R.model !== e.model) remoteEquip(e, C.eqDecode(t.sxp), t.sxp); }
}
// called by the shop (shop2.js Looks.remote) and by our own ck.remote hook; same input, same result: idempotent
export function remoteEquip(ent, eq, code) {
  if (!ent) return; protoPatch(ent);
  const o = {}; for (const s of C.SLOTS) if (eq && eq[s] && C.slotOf(eq[s]) === s && C.isMythic(eq[s])) o[s] = eq[s];
  const R = S.remote.get(ent) || {}; R.eq = o; R.code = code !== undefined ? code : C.eqCode(o); R.model = ent.model; S.remote.set(ent, R); S.remotes.add(ent);
  if (o.aura) auraOn(ent, o.aura); else { R.aura = null; R.auraKind = null; }
}

/* ------------------------------------------------------------------ sword resonance effects + inspect key */
let eqmP = null;
function eqmCall(fn) {
  try {
    const g = W.SLgear; if (!g || typeof g.eqm !== "function") return;
    (eqmP || (eqmP = g.eqm())).then((M) => { try { fn(M); } catch (e) {} }).catch(() => { eqmP = null; });
  } catch (e) {}
}
let swT = 0;
W.__SLmythSword = function (ev, st, p) {
  const E = st && st.model && st.model.root && engineOfModel(st.model); if (!E) return;
  const kind = st.id;
  if (ev === "pulse" && p) FX.swordPulse(E, p, kind);
  else if (ev === "impact" && p) FX.swordImpact(E, p, kind);
  else if (ev === "ripple" && p) FX.voidRipple(E, p, .6);
  else if (ev === "ember" && p) E.p("ember", p.x, p.y, p.z, (Math.random() - .5) * .2, .5, (Math.random() - .5) * .2, .8, FX.COL.ember, .9, -.2, .6);
  else if (ev === "swing" && kind === "sw_shinkai") { const t = nowS(); if (t - swT > .12 && !E.low) { swT = t; FX.ghost(E, st.model, 0x9b6cff, .3, { a: .28 }); } }
  else if (ev === "inspect" && st.model === (S.game && S.game.player && S.game.player.model)) { const pl = S.game.player; emit(C.evCode("inspect", pl.pos.x, pl.pos.z, pl.pos.y)); }
};
function engineOfModel(model) { let o = model.root; while (o && o.parent) o = o.parent; return o && o.isScene ? engineFor(o) : null; }
function onKey(e) {
  if (e.code !== "Quote" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target, tag = t && t.tagName; if (tag === "INPUT" || tag === "TEXTAREA" || (t && t.isContentEditable)) return;
  const pl = S.game && S.game.player; if (!pl || !pl.model || !(W.SL && W.SL.playing)) return;
  if (!SWORDS.includes(S.game.profile && S.game.profile.equipment && S.game.profile.equipment.weapon)) return;
  eqmCall((M) => M.inspect && M.inspect(pl.model));
}

/* ------------------------------------------------------------------ main loop */
function frame() {
  S.raf = (W.requestAnimationFrame || ((f) => setTimeout(f, 16)))(frame);
  const t = nowS(), dt = Math.min(.05, Math.max(0, t - (S.last || t))); S.last = t;
  try { step(dt); } catch (e) { if (W.SL_DEBUG) console.warn("mythic", e); }
}
export function step(dt) {
  const g = W.SL && W.SL.game;
  if (g && g !== S.game) { S.game = g; S.prof = null; S.hooked = false; S.aura = null; }
  if (!S.game) return;
  const t = nowS(); if (!S.ctx || t - (S.ctxT || 0) > 2) { const c = ctxOf(); if (c) S.ctx = c; S.ctxT = t; S.hooked = false; }
  if (!S.ctx) return;
  if (!S.itemsOk) S.itemsOk = registerItems(S.ctx);
  if (!S.hooked) { hookGame(S.game); S.hooked = true; }
  const p = S.game.profile;
  if (p && p !== S.prof) { S.prof = p; store.load(p); if (S.wantEq) store.setEquipped(S.wantEq); applyProfile("load"); }
  else if (S.dirty) { S.dirty = false; applyProfile(S.dirtyWhy || "owned"); }
  S.dirtyWhy = null;
  JT.tick(dt);
  const cam = S.game.camera && S.game.camera.position;
  if (S.aura && S.aura.h) {
    const pl = S.game.player; if (pl && pl.model === S.aura.model) { const l = S.aura.last, sp = l && dt > 0 ? Math.hypot(pl.pos.x - l.x, pl.pos.z - l.z) / dt : 0; S.aura.last = { x: pl.pos.x, z: pl.pos.z }; S.aura.h.tick(dt, Math.min(sp, 14), false); } else applyAura();
  }
  for (const ent of S.remotes) {
    const R = S.remote.get(ent); if (!R || !ent.model || !ent.model.root || !ent.model.root.parent) { if (R && ent.model && !ent.model.root.parent) R.gone = (R.gone || 0) + dt; if (!R || R.gone > 10) S.remotes.delete(ent); continue; }
    R.gone = 0; if (R.eq && R.eq.aura && (R.auraModel !== ent.model || !R.aura)) auraOn(ent, R.eq.aura);
    if (R.aura) { const pos = ent.model.root.position, far = cam ? Math.hypot(pos.x - cam.x, pos.z - cam.z) > 30 : false, l = R.lp, sp = l && dt > 0 ? Math.hypot(pos.x - l.x, pos.z - l.z) / dt : 0; R.lp = { x: pos.x, z: pos.z }; R.aura.tick(dt, Math.min(sp, 14), far); }
  }
  for (const [scene, E] of S.engines) { if (scene !== S.game.scene && !scene.__mythPreview) { E.dispose(); S.engines.delete(scene); continue; } if (!scene.__mythPreview) E.update(dt); }
}

/* ------------------------------------------------------------------ preview (shop) */
// a small 3D stage on the player's own look that plays the item; the item art when 3D isn't available
function art(itemId, el) { el.innerHTML = '<div class="stArt xl">' + D.icon(itemId) + "</div>"; return { dispose() { el.innerHTML = ""; } }; }
export function preview(itemId, el) {
  if (!el || !C.isMythic(itemId)) return null;
  const ctx = S.ctx || ctxOf(), SL = W.SL;
  if (!ctx || !ctx.T3 || !ctx.buildCharacter || !SL || !SL.renderer || !SL.game || !SL.game.scene || !SL.game.camera || typeof document === "undefined") return art(itemId, el);
  try {
    const T = ctx.T3, slot = C.slotOf(itemId), cv = document.createElement("canvas"); cv.className = "stCv"; cv.setAttribute("aria-label", "Drag to rotate");
    el.innerHTML = ""; el.append(cv);
    const R = new SL.renderer.constructor({ canvas: cv, antialias: !SL.isTouch, alpha: true }); R.setPixelRatio(Math.min(W.devicePixelRatio || 1, SL.isTouch ? 1.5 : 2));
    const scene = new SL.game.scene.constructor(); scene.__mythPreview = 1; const cam = new SL.game.camera.constructor(34, 1, .1, 80);
    let hemi = null, dir = null; SL.game.scene.traverse((o) => { if (!hemi && o.isHemisphereLight) hemi = o; if (!dir && o.isDirectionalLight) dir = o; });
    if (hemi) scene.add(new hemi.constructor(0xffffff, 0x404050, 1.1)); if (dir) { const l = new dir.constructor(0xffffff, 1.4); l.position.set(3, 6, 5); scene.add(l); }
    const p = SL.profile || (SL.game && SL.game.profile) || {}, ap = { ...(p.appearance || {}), village: p.village || "leaf" }; delete ap.g3;
    const model = ctx.buildCharacter(ap, {}); scene.add(model.root);
    const floor = new T.Mesh(new T.CircleGeometry(slot === "jutsu" ? 7 : 1.3, 32), new T.MeshBasicMaterial({ color: 0x141116, transparent: true, opacity: .85 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const E = new FX.Engine(T, scene, { low: lowFx() }); S.engines.set(scene, E);
    const caster = { pos: model.root.position, yaw: 0, model, team: "player", state: "cast", t: 0, cool: {}, invulnT: 0 };
    const dummy = slot === "jutsu" || slot === "elim" ? ctx.buildCharacter({ ...ap, outfit: "dark" }, {}) : null;
    const foe = dummy ? { pos: dummy.root.position, model: dummy, team: "enemy", radius: .5, hp: 100, maxHp: 100 } : null;
    if (dummy) { scene.add(dummy.root); dummy.root.position.set(0, 0, slot === "jutsu" ? 7 : 0); }
    const Wp = { real: true, E, ctx: { T3: T }, cols: [], groundAt: () => 0, zones: [], locked: () => false, foes: () => (foe ? [foe] : []), hit: () => "hit", shake() {}, sfx() {}, emit() {}, toast() {}, isLocal: () => false, game: null };
    let yaw = .5, dist = slot === "jutsu" ? 13 : 4.6, drag = null, auto = slot !== "jutsu", raf = 0, last = performance.now(), dead = false, t0 = 0, loopT = 99, title = null, hAura = null, swordOn = false;
    if (slot === "aura") hAura = FX.aura(E, model, itemId);
    if (slot === "title") { title = ctx.textSprite ? ctx.textSprite("« " + C.TITLE_TEXT[itemId] + " »", { color: TITLE_COLOR[itemId], size: 34 }) : null; if (title) { title.position.y = 2.55; model.root.add(title); } }
    if (slot === "sword") eqmCall((M) => { if (dead) return; M.attach(model, { id: itemId }, itemId); swordOn = true; });
    const SEQ = ["light1", "light2", "light3", "heavy", "idle", "idle"]; let si = 0, stT = 0, state = "idle";
    const size = () => { const w = el.clientWidth || 320, hh = el.clientHeight || 360; R.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); };
    const loop = (t) => {
      if (dead) return; raf = requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000); last = t; t0 += dt; loopT += dt; if (auto) yaw += dt * .35;
      if (slot === "jutsu") {
        model.root.rotation.y = caster.yaw = 0; if (loopT > 4.2) { loopT = 0; model.root.position.set(0, 0, 0); model.root.visible = true; JT.clearAll(Wp); JT.cast(Wp, caster, itemId, 1); }
        state = loopT < 1.2 || (itemId === "jt_thousandfold" && loopT < 2) ? "cast" : "idle"; caster.state = "cast"; caster.t = 0;
      } else if (slot === "sword" && swordOn) {
        stT += dt; if (stT > (SEQ[si] === "idle" ? .9 : .5)) { stT = 0; si = (si + 1) % SEQ.length; if (si === 0 && Math.floor(t0 / 6) % 2) eqmCall((M) => M.inspect(model)); }
        state = SEQ[si]; model.root.rotation.y = yaw;
      } else if (slot === "elim") { if (loopT > 2.4) { loopT = 0; dummy.root.visible = true; } if (loopT > .9 && dummy.root.visible) { dummy.root.visible = false; FX.elim(E, dummy.root.position, itemId); } model.root.visible = false; }
      else if (slot === "awaken") { if (loopT > 3) { loopT = 0; FX.awaken(E, model.root.position, itemId); } model.root.rotation.y = yaw; }
      else model.root.rotation.y = yaw;
      try { model.animate(dt, { speed: 0, state, t: t / 1000, grounded: true, ent: null }); } catch (e) {}
      try { dummy && dummy.animate(dt, { speed: 0, state: "idle", t: t / 1000, grounded: true, ent: null }); } catch (e) {}
      if (hAura) hAura.tick(dt, (Math.sin(t0 * .7) * .5 + .5) * 9, false);
      E.update(dt);
      const ty = slot === "jutsu" ? 1.6 : 1.05; cam.position.set(Math.sin(slot === "jutsu" ? -.9 : yaw * 0) * dist, ty + (slot === "jutsu" ? 3.5 : .25), Math.cos(slot === "jutsu" ? -.9 : 0) * dist); cam.lookAt(0, ty, slot === "jutsu" ? 3.5 : 0); R.render(scene, cam);
    };
    cv.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: yaw }; auto = false; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
    cv.addEventListener("pointermove", (e) => { if (drag) yaw = drag.y + (e.clientX - drag.x) * .012; });
    cv.addEventListener("pointerup", () => { drag = null; }); cv.addEventListener("pointercancel", () => { drag = null; });
    size(); const ro = typeof ResizeObserver === "function" ? new ResizeObserver(size) : null; ro && ro.observe(el);
    raf = requestAnimationFrame(loop);
    return { dispose() {
      dead = true; cancelAnimationFrame(raf); ro && ro.disconnect(); JT.clearAll(Wp);
      try { E.dispose(); } catch (e) {} S.engines.delete(scene);
      try { scene.traverse((o) => { o.geometry && o.geometry.dispose && o.geometry.dispose(); }); } catch (e) {}
      try { R.dispose(); R.forceContextLoss && R.forceContextLoss(); } catch (e) {}
    } };
  } catch (e) { if (W.SL_DEBUG) console.warn("mythic preview", e); return art(itemId, el); }
}

/* ------------------------------------------------------------------ the API */
store.on((k) => { S.dirty = true; S.dirtyWhy = k === "equip" ? "equip" : (S.dirtyWhy || "owned"); if (S.game && S.ctx) { S.dirty = false; applyProfile(S.dirtyWhy); S.dirtyWhy = null; } });
export const API = {
  VERSION: C.VERSION, drop: D.DROP, config: D.CONFIG, packs: D.PACKS, items: D.ITEMS, colors: D.COLORS, balance: C.BAL, budget: FX.BUDGET,
  icon: (id) => D.icon(id),
  // ownership, from the server only (tokens.js syncMythic); a list of owned pack item ids
  setOwned(ids) { store.setOwned(ids); if (S.wantEq) store.setEquipped(S.wantEq); return [...store.owned]; },
  owns: (id) => store.owns(id),
  owned: () => [...store.owned],
  // what the shop has equipped: {sword, aura, title, elim, awaken}; anything not owned is ignored
  setEquipped(o) { S.wantEq = { ...(o || {}) }; store.setEquipped(S.wantEq); return ownEq(); },
  equipped: () => ownEq(),
  preview, remoteEquip,
  // owner/dev preview: every Mythic item usable on this device without owning it; never saved as owned, never sent
  ownerPreview(on) { if (on && !isOwner()) return false; store.setPreview(!!on); return store.preview; },
  get previewing() { return store.preview; },
  awaken: () => onAwaken("manual"),
  inspect() { const pl = S.game && S.game.player; if (pl) eqmCall((M) => M.inspect(pl.model)); },
  safeZones: [],
  get stats() { return { fx: FX.STATS, running: JT.running(), engines: S.engines.size }; },
  __ecoSynced: 0,
};
export function boot() {
  if (S.booted) return API; S.booted = true;
  const prev = W.SLMythic; W.SLMythic = API;
  if (prev && prev !== API && Array.isArray(prev.safeZones)) API.safeZones = prev.safeZones;
  try { W.addEventListener && W.addEventListener("keydown", onKey); } catch (e) {}
  // the shop may have loaded first: ask it for ownership now rather than in 2 s
  try { const T = W.SLEco || null; T && T.syncMythic && T.syncMythic(true) && (API.__ecoSynced = 1); } catch (e) {}
  frame(); return API;
}
export const __S = S, __store = store;
if (!W.__myNoBoot) boot();
