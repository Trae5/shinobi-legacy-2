/* ux_main.js (up75) - Shinobi Legacy: Remastered, the up75 cosmetics pass.
   - Character hook: the game's buildCharacter (Rn) calls globalThis.__ux75char, which builds the base character with
     the old mask / cloak removed and then puts the up75 models on it (masks, cloaks, creator hairstyles, accessories,
     an improved kunai). Old ids keep working: cloth / anbu / fox masks, travel / akatsuki / kage / anbu cloaks.
   - Coat hook: the sage cloak and the mode coats (g4) call globalThis.__ux75coat for the new layered coats.
   - Shop: cos.js hands mask / cloak / hair / acc / headband / wskin / sword items to cosBuild() below.
   - Swords: six shop swords become real weapons (game ITEMS, eqm models, inventory on purchase).
   - Chakra Unleash: a free key (] by default) and a phone button. Burst + flowing aura + shockwave, looks only.
     up84: it grows with max chakra and shrinks / flickers as current chakra drains (synced as uxs).
   Everything is additive: profile.ux75 = { ck: <colour id>, key: <code> }. Nothing here changes stats or damage,
   and nothing shows in the Soul Society world (body.bwOn). */
import { ctxOf, hexN, mix, lowFx, piece } from "./ux_geo.js?v=up75";
import * as M from "./ux_models.js?v=up99";
import * as X99 from "./ux99.js?v=up99c";
import * as X99C from "./ux99c.js?v=up99c";
import * as X107 from "./ux107.js?v=up107";
import * as X109 from "./ux109.js?v=up109";
import * as FIT from "./ux_fit.js?v=up99c";
import { SWORDS, ITEMS as UX_ITEMS } from "./ux_items.js?v=up75";

const W = typeof window !== "undefined" ? window : globalThis;
export const VERSION = "up75";
export const VERSION_AURA = "up84";
const bleachOn = () => { try { return !!(W.document && W.document.body && W.document.body.classList.contains("bwOn")); } catch (e) { return false; } };
const profile = () => (W.SL && (W.SL.profile || (W.SL.game && W.SL.game.profile))) || null;
const game = () => (W.SL && W.SL.game) || null;
const save = () => { try { W.SL && W.SL.saveNow ? W.SL.saveNow(false) : W.__SL2saveProfile && W.__SL2saveProfile(); } catch (e) {} };

/* ================================================================ character decoration */
const CR_MASK = new Set(Object.keys(M.MASKS)), CR_CLOAK = new Set(Object.keys(M.CLOAKS)), CR_HAIR = new Set(Object.keys(M.HAIR)), CR_ACC = new Set(Object.keys(M.ACC));
X109.creatorInit(M, CR_MASK, CR_HAIR);   // up109: creator hairstyles + masks
function swayTick(model, dt, st) {
  const u = model.root && model.root.userData, L = u && u.uxSway; if (!L || !L.length) return;
  const sp = Math.min(1, ((st && st.speed) || 0) / 8), air = st && st.grounded === false ? 1 : 0; u.uxT = (u.uxT || 0) + Math.min(0.1, dt || 0.016); const t = u.uxT;
  for (let i = L.length - 1; i >= 0; i--) { const s = L[i];
    if (s.owner && !s.owner.parent) { L.splice(i, 1); continue; }
    const want = s.base + sp * s.amp + air * s.amp * 0.5 + Math.sin(t * s.f + s.ph) * s.w * (1 + sp);
    s.piv.rotation.x += (want - s.piv.rotation.x) * Math.min(1, (dt || 0.016) * 8);
    if (s.side) s.piv.rotation.z = Math.sin(t * s.f * 0.7 + s.ph) * s.side * (0.5 + sp);
  }
}
export function addSway(model, piv, o = {}) {
  const u = model.root.userData; (u.uxSway || (u.uxSway = [])).push({ piv, owner: o.owner || null, base: o.base == null ? 0.06 : o.base, amp: o.amp == null ? 0.5 : o.amp, f: o.f || 3, w: o.w == null ? 0.03 : o.w, side: o.side || 0, ph: Math.random() * 6 });
  if (!u.uxAnim && typeof model.animate === "function") { const orig = model.animate; u.uxAnim = 1;
    model.animate = function (dt, st) { const r = orig.apply(this, arguments); try { swayTick(model, dt, st); } catch (e) {} return r; }; }
}
const T3 = () => { const c = ctxOf(); return c && c.T3; };
function group(T, parent, x = 0, y = 0, z = 0) { const g = new T.Group(); g.userData.cos = 1; g.position.set(x, y, z); parent.add(g); return g; }
// put a cloak (yoke + swaying skirt + sleeves) on a model; returns a handle with remove()
export function wearCloak(model, look, d, opt = {}) {
  if (!opt.old) { try { const h = FIT.fitCloak(model, look, opt); if (h) return h; } catch (x) { FIT.report(x); } }
  const T = T3(), P = model.parts || {}; if (!T || !P.torso) return null; const c = M.buildCloak(look, d); if (!c) return null;
  const root = group(T, P.torso), objs = [root]; root.name = opt.name || "uxCloak";
  if (c.yoke) root.add(c.yoke);
  const piv = group(T, root, 0, c.pivY, 0); piv.name = "uxSkirt"; if (c.skirt) piv.add(c.skirt);
  addSway(model, piv, { owner: root, base: 0.05, amp: 0.55, w: 0.035, side: 0.04 });
  if (c.sleeve) for (const a of [P.armL, P.armR]) if (a && a.sh) { const s = c.sleeve.clone(); s.userData.cos = 1; a.sh.add(s); objs.push(s); }
  return { root, objs, remove() { for (const o of objs) o.parent && o.parent.remove(o); } };
}
function attachAt(model, part, g, at) {
  const P = model.parts || {}, T = T3();
  const p = part === "armLel" ? P.armL && P.armL.el : part === "armRel" ? P.armR && P.armR.el : part === "armL" ? P.armL && P.armL.sh : part === "armR" ? P.armR && P.armR.sh : part === "legR" ? P.legR && P.legR.hp : P[part];
  if (!p || !g) return null; g.position.set(at[0], at[1], at[2]); p.add(g); return g;
}
export function wearAcc(model, list) {
  const out = []; for (const e of list || []) { const g = attachAt(model, e.part, e.group, e.at); if (!g) continue; out.push(g);
    if (e.sway) addSway(model, g, { owner: g, base: e.sway === 2 ? 0.25 : 0.15, amp: e.sway === 2 ? 0.9 : 1.0, f: 5, w: 0.08 }); }
  return { objs: out, remove() { for (const o of out) o.parent && o.parent.remove(o); } };
}
export function wearHair(model, style, mat, d) {
  const T = T3(), P = model.parts || {}; if (!T || !P.head) return null; const H = M.buildHair(style, mat, d); if (!H) return null;
  const out = [H.main]; P.head.add(H.main);
  if (H.tail) { const piv = group(T, P.head, 0, style === "braid" ? 0.05 : 0.12, style === "braid" ? -0.27 : -0.05); piv.add(H.tail); out.push(piv); addSway(model, piv, { owner: piv, base: 0.12, amp: 0.7, f: 4, w: 0.06 }); }
  let unwarp = null; try { unwarp = FIT.warpHair(model, out); } catch (x) { FIT.report(x); }
  return { objs: out, remove() { for (const o of out) o.parent && o.parent.remove(o); try { unwarp && unwarp(); } catch (x) {} } };
}
// a kunai look on the model's kunai holder (hides whatever was there); returns undo
export function wearKunai(model, look) {
  const k = model.parts && model.parts.kunai; if (!k) return null; const g = M.buildKunai(look || {}); if (!g) return null;
  const hidden = []; for (const c of k.children) if (c.visible !== false) { c.visible = false; hidden.push(c); }
  g.name = "uxKunai"; k.add(g); return () => { k.remove(g); for (const c of hidden) c.visible = true; };
}
// buildCharacter hook (installed by game.js Rn: function Rn(n,e){ ... __ux75char(n, e, inner) })
export function charHook(n, e, inner) {
  n = n || {}; const app = { ...n }, strip = { ...n };
  const myMask = CR_MASK.has(n.mask) && !(e && e.mask), myCloak = CR_CLOAK.has(n.cloak), myHair = CR_HAIR.has(n.hairstyle) && M.HAIR[n.hairstyle].creator;
  if (myMask) strip.mask = "none"; if (myCloak) strip.cloak = "none"; if (myHair) strip.hairstyle = (n.style || "blocky") === "blocky" ? "none" : "short"; if (CR_ACC.has(n.acc)) strip.acc = "none";
  const model = inner(strip, e || {}); if (!model || !model.root) return model;
  try { decorate(model, app, e || {}); } catch (x) { if (W.SL_DEBUG) console.warn("ux75 decorate", x); }
  return model;
}
function decorate(model, n, e) {
  const ctx = ctxOf(), T = ctx && ctx.T3, P = model.parts || {}; if (!T) return;
  const style = (e.npc ? "blocky" : n.style) || "blocky", d = M.dimsOf({ ...n, style }, model), U = (model.root.userData.ux75 = { d });
  /* up83: the creator mask is fitted at the end (after the hair) */
  if (e.mask && P.head) { /* NPC forced cloth mask: left to the base game */ }
  const ck = CR_CLOAK.has(n.cloak) ? n.cloak : null;
  if (ck) { U.cloak = FIT.tagCloak(model, wearCloak(model, ck, d, { app: n })); if (P.cloak) P.cloak.visible = false; }
  if (CR_HAIR.has(n.hairstyle) && M.HAIR[n.hairstyle].creator && ctx.toon) U.hair = wearHair(model, n.hairstyle, ctx.toon(n.hair != null ? n.hair : 0x222222), d);
  if (CR_ACC.has(n.acc)) U.acc = wearAcc(model, M.buildAcc({ kind: n.acc, c1: n.acc === "wraps" ? 0xe8e0d0 : 0x3a2a20, c2: 0x9aa0a8 }, d));
  if (P.kunai) U.kunaiUndo = wearKunai(model, {});
  try { if (!U.hair) U.snug = FIT.snugBaseHair(model, { app: n });
    if (CR_MASK.has(n.mask) && !e.mask && P.head) { const mh = FIT.fitMask(model, { ...M.MASKS[n.mask], rogue: !!n.rogue }, { app: n }); if (mh) { U.maskH = mh; U.mask = mh.root; } }
    FIT.refitBands(model);
    FIT.setRedo(model, () => { try { U.cloak && U.cloak.remove(); U.maskH && U.maskH.remove(); U.hair && U.hair.remove(); U.snug && U.snug(); U.acc && U.acc.remove(); U.kunaiUndo && U.kunaiUndo(); } catch (x) {} FIT.cacheClear(); decorate(model, n, e); });
  } catch (x) { FIT.report(x); }
}
// sage cloak + mode coats (game.js g4 calls this first; returning null falls back to the old boxes)
export function coatHook(model, kind) {
  if (!model || !model.parts || !M.COATS[kind]) return null;
  const u = model.root.userData || {}, d = (u.ux75 && u.ux75.d) || M.dimsOf(u.g3ap || {}, model);
  const h = wearCloak(model, M.COATS[kind], d, { name: kind === "sage" ? "sageCoat" : "formCoat" }); if (!h) return null;
  h.root.userData.kind = kind; return h.ret || h.objs;
}

/* ================================================================ shop items (cos.js delegates here) */
const MY_HAIR_SHOP = new Set(["locs", "crest", "hime"]);
// K = { T, P, H, model, head, torso, hips, onPart, app, low }; returns true when handled
export function cosBuild(it, L, K) {
  const { model, H, app } = K, P = model.parts || {}, U = model.root.userData.ux75 || {}, d = U.d || M.dimsOf(app, model);
  const hide = (o) => { if (o && o.visible !== false) { o.visible = false; H.undo.push(() => { o.visible = true; }); } };
  const own = (objs) => H.undo.push(() => { for (const o of objs) o && o.parent && o.parent.remove(o); });
  { const x = X109.cosBuild(it, L, K, { d, hide, own, U, wearHair, wearAcc, FIT, app }); if (x != null) return x; }   // up109 hair + accessories
  { const x = X107.cosBuild(it, L, K, { d, hide, own, U, wearCloak, wearAcc, FIT, app }); if (x != null) return x; }   // up107 boss gear
  { const x = X99C.cosBuild(it, L, K, { d, hide, own, U, wearCloak, wearAcc, FIT, app }); if (x != null) return x; }   // up99c
  { const x = X99.cosBuild(it, L, K, { d, hide, own, U, wearCloak: (m, l, dd, o) => FIT.tagCloak(m, wearCloak(m, l, dd, o)), wearAcc }); if (x != null) return x; }   // up99
  switch (it.type) {
    case "mask": { if (!P.head) return false; const mh = FIT.fitMask(model, L, { app }); if (mh) { H.undo.push(() => mh.remove()); return true; } hide(U.mask); const g = M.buildMask(L, d); if (!g) return false; P.head.add(g); own([g]);
      // base-game masks are baked into the head: cover only (shop masks are full shells or lower-face wraps)
      return true; }
    case "cloak": { hide(P.cloak); if (U.cloak) for (const o of U.cloak.objs) hide(o); const h = FIT.tagCloak(model, wearCloak(model, L, d, { app })); if (!h) return false; H.undo.push(() => h.remove ? h.remove() : null); own(h.objs); return true; }
    case "hair": { if (!MY_HAIR_SHOP.has(L.style)) return false; const toon = K.ctx && K.ctx.toon, hairM = app.hair != null && toon ? toon(app.hair) : null;
      if (P.head) P.head.traverse((o) => { if (o.isMesh && !o.userData.cos && hairM && o.material === hairM) hide(o); }); hide(P.hairTail); hide(P.hairPhys); if (U.hair) for (const o of U.hair.objs) hide(o);
      const h = wearHair(model, L.style, hairM || (toon ? toon(0x2a2a30) : null), d); if (!h) return false; own(h.objs); return true; }
    case "acc": { if (!["hoops", "longscarf", "toolbelt", "oyoroi"].includes(L.kind)) return false; const h = wearAcc(model, M.buildAcc(L, d)); own(h.objs); return true; }
    case "headband": { const hb = FIT.fitHeadband(model, L.style === "ux" ? L : { ...L, kind: "plain" }); if (hb) { H.undo.push(() => hb.remove()); return true; } if (L.style !== "ux") return false; const h = wearAcc(model, M.buildHeadband({ ...L, style: L.kind }, d)); own(h.objs); return true; }
    case "wskin": { const u = wearKunai(model, L); if (!u) return false; H.undo.push(u); return true; }
    case "sword": { // shop preview: the real eqm model, sheathed on the hip
      const id = L.sword || it.id; try { const G = W.SLgear; if (G && G.eqm) G.eqm().then((E) => { if (H.disposed || !E.has(id)) return; E.attach(model, { id, slot: "weapon", eqm: 1 }, id); H.undo.push(() => { try { E.detach(model, id); } catch (e) {} }); }).catch(() => {}); } catch (e) {}
      return true; }
  }
  return false;
}

/* ================================================================ swords: game items + inventory */
const RAR_GAME = { common: "common", uncommon: "uncommon", rare: "rare", epic: "epic", legendary: "legendary" };
export function swordItem(ITEMS, id) {
  const base = ITEMS && (ITEMS.g3_katana || ITEMS.g3_short), s = SWORDS[id] || X99.SWORDS99[id]; if (!base || !s) return null;
  const o = { ...base, id, name: s.name, rarity: RAR_GAME[s.rarity] || "rare", price: 0, sell: 0, icon: s.icon, desc: s.desc, bonus: { ...s.bonus }, ux75: 1 };
  if (s.crit) o.crit = s.crit; else delete o.crit; delete o.g3; return o;
}
export function registerSwords(ctx) { const I = ctx && ctx.ITEMS; if (!I || !(I.g3_katana || I.g3_short)) return false; for (const id in X99.allSwords()) if (!I[id] || !I[id].ux75) { const o = swordItem(I, id); if (o) I[id] = o; } return true; }
export function syncSwords(p, eco) {
  if (!p || !eco || !eco.owned) return 0; p.inventory = p.inventory || {}; const ux = (p.ux75 = p.ux75 && typeof p.ux75 === "object" ? p.ux75 : {}); ux.sw = ux.sw && typeof ux.sw === "object" ? ux.sw : {}; let n = 0;
  for (const id in X99.allSwords()) if (eco.owned(id) && !ux.sw[id]) { if (!(p.inventory[id] > 0) && (p.equipment || {}).weapon !== id) p.inventory[id] = 1; ux.sw[id] = 1; n++; }
  return n;
}

/* ================================================================ chakra unleash */
export const CK_DEFAULT = { id: "", name: "Chakra Blue", c1: "#3fa4ff", c2: "#bfe4ff" };
export function chakraColours(cat) {
  const L = [CK_DEFAULT]; for (const it of (cat || [])) if (it && it.type === "chakra") L.push({ id: it.id, name: it.name.replace(/ Chakra$/, ""), c1: it.look.c1, c2: it.look.c2 || mix(it.look.c1, 0xffffff, 0.55) });
  return L;
}
const catalogItems = () => { try { return (W.SLEco && W.SLEco.catalog && W.SLEco.catalog().items) || null; } catch (e) { return null; } };
let CAT = null; async function loadCat() { if (CAT) return CAT; try { const m = await import("./catalog.js?v=up107"); CAT = m.CATALOG.items; } catch (e) { CAT = UX_ITEMS; } return CAT; }
export const CK = { on: false, ck: "", key: "BracketRight", t: 0, h: null, model: null, remote: new Map() };
export function pickable(id, owned) { return !id || !!(owned && owned(id)); }
export function setColour(p, id, owned) { if (!pickable(id, owned)) return false; p.ux75 = p.ux75 && typeof p.ux75 === "object" ? p.ux75 : {}; p.ux75.ck = id || ""; CK.ck = id || ""; if (CK.h) CK.h.recolour(colourOf(id)); return true; }
export function colourOf(id) { const L = chakraColours(CAT || catalogItems() || UX_ITEMS); return L.find((x) => x.id === id) || L[0]; }

/* up84: aura scales with chakra */
// size from MAX chakra: smooth log2 curve, capped. maxChakra <= 100 -> 0.85, ~151 -> 1.0 (the up75 look), 400 -> 1.35,
// 800 -> 1.6, 1600 -> 1.85, >= ~2400 -> 2.0 (cap). CURRENT chakra %: live = size * (0.55 + 0.45 * pct), lerped.
export const SC = { lo: 0.85, hi: 2.0, k: 0.25, ref: 100, pLo: 0.55, lerp: 4, flick: 0.3 };
export function sizeOf(max) { const m = +max; if (!(m > 0) || !isFinite(m)) return 1; const s = SC.lo + SC.k * Math.log2(m / SC.ref); return s < SC.lo ? SC.lo : s > SC.hi ? SC.hi : s; }
const c01 = (x) => (x > 0 ? (x < 1 ? x : 1) : 0);
export function liveScale(size, pct) { return size * (SC.pLo + (1 - SC.pLo) * c01(pct)); }
export function pctOf(pl) { if (!pl) return 1; const m = +pl.maxChakra, c = +pl.chakra; return m > 0 && isFinite(c) ? c01(c / m) : 1; }
// wire: uxs = size*40 (rounded) * 100 + pct in 5% steps (0..80 by 4). Old senders send no uxs -> size 1, full.
export function uxsCode(size, pct) { const s = Math.round((size < SC.lo ? SC.lo : size > SC.hi ? SC.hi : size) * 40); return s * 100 + Math.round(c01(pct) * 20) * 4; }
export function uxsDecode(q) { q = typeof q === "string" && /^\d{1,4}$/.test(q) ? +q : q; if (typeof q !== "number" || !(q >= 0) || q > 9999 || q !== Math.floor(q)) return null;
  const s = Math.floor(q / 100) / 40, p = (q % 100) / 80; return { size: s < SC.lo ? SC.lo : s > SC.hi ? SC.hi : s, pct: c01(p) }; }
// the aura: two scrolling flame shells, rising sparks, a ground ring; burst + shockwave on start
let flameTex = null;
function flameTexture(T) {
  if (flameTex) return flameTex; const c = W.document && W.document.createElement ? W.document.createElement("canvas") : null; if (!c || !c.getContext) return null;
  c.width = 64; c.height = 128; const g = c.getContext("2d"); if (!g) return null; g.clearRect(0, 0, 64, 128);
  for (let i = 0; i < 9; i++) { const x = (i / 9) * 64 + 3, w = 4 + (i % 3) * 3, h = 50 + ((i * 37) % 70); const gr = g.createLinearGradient(0, 128, 0, 128 - h);
    gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x, 128 - h * 0.5, x + 1, 128 - h); g.quadraticCurveTo(x + w * 0.4, 128 - h * 0.4, x + w, 128); g.fill(); }
  flameTex = new T.CanvasTexture(c); flameTex.wrapS = flameTex.wrapT = 1000; return flameTex;   // RepeatWrapping
}
export function makeAura(model, col, opts = {}) {
  const ctx = ctxOf(), T = ctx && ctx.T3; if (!T || !model || !model.root) return null; const low = lowFx() || opts.low;
  const G = new T.Group(); G.userData.cos = 1; G.name = "uxChakra"; model.root.add(G);
  const tex = flameTexture(T), shells = [];
  for (const [r0, r1, h, k] of [[0.42, 0.7, 2.3, 1], [0.32, 0.5, 2.0, 0.7]].slice(0, low ? 1 : 2)) {
    const m = new T.MeshBasicMaterial({ color: 0xffffff, map: tex, transparent: true, opacity: 0.55 * k, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    if (tex && m.map) { m.map = tex.clone(); m.map.needsUpdate = true; m.map.repeat.set(2, 1); }
    const s = new T.Mesh(new T.CylinderGeometry(r0, r1, h, low ? 12 : 18, 1, true), m); s.position.y = h / 2 - 0.05; s.userData.k = k; G.add(s); shells.push(s);
  }
  const ringM = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const grd = new T.Mesh(new T.RingGeometry(0.45, 0.85, low ? 18 : 28), ringM); grd.rotation.x = -Math.PI / 2; grd.position.y = 0.03; G.add(grd);
  const N = low ? 10 : 30, sparks = [];
  for (let i = 0; i < N; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: ctx.softDot ? ctx.softDot() : null, color: 0xffffff, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); s.userData.p = Math.random(); s.userData.a = Math.random() * 6.28; s.userData.r = 0.3 + Math.random() * 0.35; G.add(s); sparks.push(s); }
  // burst: flash sphere + shockwave ring (world-ish: on the root, scaled up fast)
  const flashM = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
  const flash = new T.Mesh(new T.SphereGeometry(0.6, 14, 10), flashM); flash.position.y = 1.0; G.add(flash);
  const waveM = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const wave = new T.Mesh(new T.RingGeometry(0.85, 1.0, low ? 24 : 40), waveM); wave.rotation.x = -Math.PI / 2; wave.position.y = 0.08; G.add(wave);
  const H = { G, t: 0, burstT: -1, on: true, fade: 1, col: null, model, N, sizeT: 1, pctT: 1, size: 1, pct: 1, snap: true, sc: 1, lit: N };
  H.setChakra = (size, pct) => { H.sizeT = size > 0 ? size : 1; H.pctT = c01(pct); if (H.snap) { H.size = H.sizeT; H.pct = H.pctT; H.snap = false; } };
  H.recolour = (c) => { H.col = c; const a = hexN(c.c1), b = hexN(c.c2); shells.forEach((s, i) => s.material.color.setHex(i ? b : a)); ringM.color.setHex(a); flashM.color.setHex(b); waveM.color.setHex(a); sparks.forEach((s, i) => s.material.color.setHex(i % 3 ? a : b)); };
  H.recolour(col || CK_DEFAULT);
  H.burst = () => { H.burstT = 0; };
  H.tick = (dt) => { dt = Math.min(0.1, dt || 0.016); H.t += dt; const t = H.t;
    H.fade += ((H.on ? 1 : 0) - H.fade) * Math.min(1, dt * (H.on ? 5 : 3)); G.visible = H.fade > 0.02;
    const kl = 1 - Math.exp(-dt * SC.lerp); H.size += (H.sizeT - H.size) * kl; H.pct += (H.pctT - H.pct) * kl;
    const sc = liveScale(H.size, H.pct); H.sc = sc; const lowP = H.pct < SC.flick ? (SC.flick - H.pct) / SC.flick : 0;
    const fl = 1 - lowP * 0.55 * (0.5 + 0.5 * Math.sin(t * 23) * Math.sin(t * 7.7 + 1));   // flickers as chakra runs low
    const inten = (0.72 + 0.28 * H.pct) * (0.9 + 0.1 * (H.size < 1.5 ? H.size : 1.5)) * fl; const f = H.fade * inten;
    const j = 1 + lowP * 0.05 * Math.sin(t * 31); G.scale.set(sc * j, sc * (0.92 + 0.08 * H.size), sc * j);   // flames tower with size
    let lit = Math.round(N * (0.2 + 0.53 * sc)); lit = lit < 3 ? 3 : lit > N ? N : lit; H.lit = lit; const spd = 0.55 * (0.75 + 0.3 * sc);
    for (let i = 0; i < shells.length; i++) { const s = shells[i]; if (s.material.map) s.material.map.offset.y = -t * (0.9 + s.userData.k * 0.5); s.rotation.y = t * 0.6 * (s.userData.k > 0.8 ? 1 : -1.4); s.material.opacity = (0.42 + Math.sin(t * 7) * 0.08) * s.userData.k * f; s.scale.set(1 + Math.sin(t * 5) * 0.03, 1 + Math.sin(t * 3.1) * 0.05, 1 + Math.sin(t * 5) * 0.03); }
    ringM.opacity = (0.35 + Math.sin(t * 4) * 0.12) * f; grd.scale.setScalar(1 + Math.sin(t * 2.5) * 0.06);
    for (let i = 0; i < N; i++) { const s = sparks[i]; if (i >= lit) { s.visible = false; continue; } s.visible = true; const u = s.userData; u.p += dt * spd; if (u.p > 1) { u.p -= 1; u.a = Math.random() * 6.28; u.r = 0.3 + Math.random() * 0.35; }
      const a = u.a + u.p * 3; s.position.set(Math.cos(a) * u.r * (1 - u.p * 0.4), 0.1 + u.p * 2.3, Math.sin(a) * u.r * (1 - u.p * 0.4)); s.material.opacity = Math.sin(u.p * Math.PI) * 0.85 * f; s.scale.setScalar(0.1 + (1 - u.p) * 0.1); }
    if (H.burstT >= 0) { H.burstT += dt; const b = H.burstT; flashM.opacity = Math.max(0, 0.75 * (1 - b / 0.35)); flash.scale.setScalar(0.6 + b * 4);
      waveM.opacity = Math.max(0, 0.9 * (1 - b / 0.7)); wave.scale.setScalar(0.5 + b * 7); if (b > 0.8) { H.burstT = -1; flashM.opacity = 0; waveM.opacity = 0; } }
  };
  H.dispose = () => { G.parent && G.parent.remove(G); for (const o of [...shells, grd, flash, wave]) { o.geometry.dispose && o.geometry.dispose(); o.material.map && o.material.map !== tex && o.material.map.dispose && o.material.map.dispose(); o.material.dispose && o.material.dispose(); } for (const s of sparks) s.material.dispose && s.material.dispose(); };
  try { X109.auraPlus(H, { T, low, model, G }); } catch (e) {}   // up109: flame tongues, ground crack, second shockwave, eye glow
  return H;
}
export function toggle(force) {
  const on = typeof force === "boolean" ? force : !CK.on; if (on && bleachOn()) return CK.on;
  CK.on = on; const g = game(), pl = g && g.player, model = pl && pl.model;
  if (on) { if (!CK.h || CK.model !== model) { CK.h && CK.h.dispose(); CK.h = model ? makeAura(model, colourOf(CK.ck)) : null; CK.model = model; } if (CK.h) { CK.size = sizeOf(pl && pl.maxChakra); CK.pct = pctOf(pl); CK.h.snap = true; CK.h.setChakra(CK.size, CK.pct); CK.h.on = true; CK.h.burst(); }
    try { const c = ctxOf(); c && c.bus && c.bus.emit && c.bus.emit("toast", { text: "Chakra unleashed", kind: "good" }); } catch (e) {} }
  else if (CK.h) CK.h.on = false;
  btnState(); return CK.on;
}
// outgoing: one short key while it's on ("rrggbb.rrggbb"); other players see the same aura
export const uxsOf = () => (CK.on ? uxsCode(CK.size || 1, CK.pct == null ? 1 : CK.pct) : null);
export const vxOf = () => (CK.on ? (colourOf(CK.ck).c1 + "." + colourOf(CK.ck).c2).replace(/#/g, "") : null);
export function remoteState(ent, t) {
  if (!ent || !ent.model) return; const v = t && typeof t.uxc === "string" && /^[0-9a-f]{6}\.[0-9a-f]{6}$/i.test(t.uxc) ? t.uxc : null; let R = CK.remote.get(ent);
  if (!v) { if (R && R.h) R.h.on = false; return; }
  if (!R || R.model !== ent.model) { R && R.h && R.h.dispose(); R = { model: ent.model, h: makeAura(ent.model, null, { low: true }), v: "" }; CK.remote.set(ent, R); }
  if (R.h && R.v !== v) { const [a, b] = v.split("."); R.h.recolour({ c1: "#" + a, c2: "#" + b }); if (!R.h.on || !R.v) R.h.burst(); R.v = v; } if (R.h) { const d = uxsDecode(t.uxs); if (!R.h.on) R.h.snap = true; R.h.setChakra(d ? d.size : 1, d ? d.pct : 1); R.h.on = true; }
}
function tickAll(dt) {
  if (CK.h) { const g = game(), m = g && g.player && g.player.model; if (CK.on && m && m !== CK.model) { CK.h.dispose(); CK.h = makeAura(m, colourOf(CK.ck)); CK.model = m; } if (CK.on && bleachOn()) toggle(false); if (CK.h) { const pl = g && g.player; CK.size = sizeOf(pl && pl.maxChakra); CK.pct = pctOf(pl); CK.h.setChakra(CK.size, CK.pct); CK.h.tick(dt); } }
  TDT = dt; CK.remote.forEach(remoteTick);
}
let TDT = 0.016; function remoteTick(R, e) { if (!e.model || e.dead || e.removed || !e.model.root || !e.model.root.parent) { R.h && R.h.dispose(); CK.remote.delete(e); return; } R.h && R.h.tick(TDT); }

/* ---------------------------------------------------------------- UI: phone button + colour picker */
let BTN = null, PICK = null;
function css() { if (!W.document || W.document.getElementById("uxCkCss")) return; const s = W.document.createElement("style"); s.id = "uxCkCss";
  s.textContent = "#uxCkBtn{position:fixed;right:14px;bottom:calc(206px + env(safe-area-inset-bottom));z-index:40;width:46px;height:46px;border-radius:50%;border:2px solid #7ab8ff;background:rgba(14,18,30,.78);color:#cfe6ff;font:700 11px system-ui;display:none;align-items:center;justify-content:center;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent}" +
    "#uxCkBtn.on{box-shadow:0 0 14px var(--uxc,#3fa4ff);background:rgba(30,50,90,.85)}#uxCkBtn small{position:absolute;bottom:-14px;font-size:9px;opacity:.8}body.touch #uxCkBtn{bottom:auto;top:calc(178px + env(safe-area-inset-top));right:10px}" +
    "#uxCkPick{position:fixed;right:70px;bottom:calc(150px + env(safe-area-inset-bottom));z-index:41;background:rgba(14,16,24,.95);border:1px solid #3a4a66;border-radius:10px;padding:10px;color:#dde6f4;font:12px system-ui;width:220px}body.touch #uxCkPick{bottom:auto;top:calc(130px + env(safe-area-inset-top))}" +
    "#uxCkPick .sw{display:inline-flex;width:30px;height:30px;margin:3px;border-radius:50%;border:2px solid transparent;cursor:pointer}#uxCkPick .sw.sel{border-color:#fff}#uxCkPick .sw.lk{opacity:.3;cursor:default}#uxCkPick b{display:block;margin-bottom:6px}#uxCkPick button{margin-top:8px;background:#22304a;color:#dde6f4;border:1px solid #3a4a66;border-radius:6px;padding:4px 8px;cursor:pointer}";
  W.document.head.appendChild(s); }
function keyLabel(code) { try { const c = ctxOf(); if (c && c.keyName) return c.keyName(code); } catch (e) {} return String(code || "").replace(/^Key|^Digit/, "").replace("BracketRight", "]").replace("BracketLeft", "["); }
function btnState() { if (!BTN) return; BTN.classList.toggle("on", CK.on); BTN.style.setProperty("--uxc", colourOf(CK.ck).c1); BTN.firstChild.textContent = CK.on ? "ON" : "气"; }
function ui() {
  const D = W.document; if (!D || !D.body || BTN) return; css();
  BTN = D.createElement("div"); BTN.id = "uxCkBtn"; BTN.title = "Chakra Unleash (hold for colours)"; BTN.innerHTML = "<span>气</span><small>Chakra</small>"; D.body.appendChild(BTN);
  let hold = 0; const down = (e) => { e.preventDefault && e.preventDefault(); hold = setTimeout(() => { hold = 0; openPicker(); }, 450); };
  const up = (e) => { if (hold) { clearTimeout(hold); hold = 0; toggle(); } };
  BTN.addEventListener("pointerdown", down); BTN.addEventListener("pointerup", up); BTN.addEventListener("contextmenu", (e) => { e.preventDefault(); openPicker(); });
  btnState();
}
function owned(id) { try { return !id || !!(W.SLEco && W.SLEco.owned && W.SLEco.owned(id)); } catch (e) { return !id; } }
export function openPicker() {
  const D = W.document; if (!D || !D.body) return; if (PICK) { PICK.remove(); PICK = null; return; } css();
  const p = profile(); PICK = D.createElement("div"); PICK.id = "uxCkPick";
  const L = chakraColours(CAT || catalogItems() || UX_ITEMS); PICK.innerHTML = "<b>Chakra Unleash colour</b>";
  for (const c of L) { const s = D.createElement("span"), ok = owned(c.id); s.className = "sw" + (c.id === CK.ck ? " sel" : "") + (ok ? "" : " lk"); s.title = c.name + (ok ? "" : " (in the Item Shop)");
    s.style.background = "radial-gradient(circle," + c.c2 + " 0%," + c.c1 + " 70%)"; if (ok) s.onclick = () => { if (p && setColour(p, c.id, owned)) { save(); btnState(); PICK.remove(); PICK = null; openPicker(); } }; PICK.appendChild(s); }
  const k = D.createElement("button"); k.textContent = "Key: " + keyLabel(CK.key) + " (change)"; k.onclick = () => { k.textContent = "Press a key…"; const f = (e) => { e.preventDefault(); e.stopPropagation(); W.removeEventListener("keydown", f, true); if (e.code && e.code !== "Escape") { CK.key = e.code; if (p) { p.ux75 = p.ux75 || {}; p.ux75.key = e.code; save(); } } k.textContent = "Key: " + keyLabel(CK.key) + " (change)"; }; W.addEventListener("keydown", f, true); };
  const x = D.createElement("button"); x.textContent = "Close"; x.style.marginLeft = "6px"; x.onclick = () => { PICK.remove(); PICK = null; };
  PICK.appendChild(D.createElement("br")); PICK.appendChild(k); PICK.appendChild(x); D.body.appendChild(PICK);
}
function onKey(e) {
  if (!e || e.repeat || e.code !== CK.key) return; const t = e.target, tag = t && t.tagName; if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
  if (!(W.SL && W.SL.playing) || bleachOn()) return; if (e.shiftKey) { openPicker(); return; } toggle();
}

/* ================================================================ boot */
let booted = false, last = 0;
export function boot() {
  if (booted) return; booted = true;
  W.__ux75char = charHook; W.__ux75coat = coatHook; W.__ux83 = FIT; try { FIT.bootTransform(); } catch (x) {} W.__ux75 = { VERSION, CK, toggle, openPicker, setColour, colourOf, cosBuild, M };
  try { X109.boot({ profile, save }); } catch (x) {}
  loadCat();
  if (W.addEventListener) W.addEventListener("keydown", onKey);
  const ecoT = () => { const E = W.SLEco; if (E && E.ECO && E.ECO.TYPE_NAME && !E.ECO.TYPE_NAME.sword) E.ECO.TYPE_NAME.sword = "Sword"; };
  // outgoing vx: one more key on the state the game sends (the relay forwards unknown keys)
  const hookVx = () => { if (W.__slInjVx && W.__slInjVx.__ux75) return; const prev = W.__slInjVx, f = function (s) { try { prev && prev(s); } catch (e) {} try { const v = vxOf(); if (s) { if (v) { s.uxc = v; const q = uxsOf(); if (q != null) s.uxs = q; else delete s.uxs; } else { delete s.uxc; delete s.uxs; } } } catch (e) {} };
    if (prev) for (const k of Object.keys(prev)) if (k.startsWith("__")) f[k] = prev[k]; f.__ux75 = 1; W.__slInjVx = f; };
  const hookNet = () => { const g = game(), ck = g && g.ck; if (!ck || typeof ck.remote !== "function" || ck.remote.__ux75) return;
    const o = ck.remote, f = function (e, t) { try { remoteState(e, t); } catch (x) {} return o.apply(this, arguments); }; for (const k of Object.keys(o)) if (k.startsWith("__")) f[k] = o[k]; f.__ux75 = 1; ck.remote = f; };
  const slow = () => { try { const c = ctxOf(); c && registerSwords(c); ecoT(); hookVx(); hookNet(); ui();
      const p = profile(); if (p) { const u = p.ux75 && typeof p.ux75 === "object" ? p.ux75 : null; if (u) { if (typeof u.ck === "string" && u.ck !== CK.ck && owned(u.ck)) { CK.ck = u.ck; CK.h && CK.h.recolour(colourOf(CK.ck)); btnState(); } if (typeof u.key === "string" && /^[A-Za-z0-9]{2,20}$/.test(u.key)) CK.key = u.key; }
        if (syncSwords(p, W.SLEco)) { save(); try { c && c.bus && c.bus.emit("inventory"); } catch (e) {} } }
      if (BTN) BTN.style.display = W.SL && W.SL.playing && !bleachOn() ? "flex" : "none";
    } catch (e) {} };
  slow(); if (W.setInterval) W.setInterval(slow, 1500);
  const raf = W.requestAnimationFrame; if (raf) { const loop = (ts) => { const dt = last ? (ts - last) / 1000 : 0.016; last = ts; try { tickAll(dt); } catch (e) {} raf(loop); }; raf(loop); }
}
if (typeof window !== "undefined" && !W.__UX75_NOBOOT) boot();
