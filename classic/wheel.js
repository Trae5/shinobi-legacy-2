// wheel.js - Shinobi Legacy: Remastered, up91 "Weapon Wheel" (radial weapon selection).
// Loaded from index.html as <script type="module" src="wheel.js?v=up91"> (links wheel.css?v=up91 itself).
// Hold the wheel key (default "[" = BracketLeft, rebindable: Settings > Controls > "Weapon wheel"), the middle mouse
// button, L3 on a controller or the touch button; aim with the mouse / right stick / a drag; release equips.
// Esc, right-click or B cancels. Opening alone never equips. Shinobi world only (the Soul Society world is untouched).
//
// Game hooks (game.js, 4 unique find/replace edits recorded in up91/edits_game.json; the module degrades without them):
//   hr() context   equipItem:(a,b)=>Uu(a,b)   the game's own equip toggle (inventory "Equip" button path)
//                  worldOk:()=>fs()            true in the Shinobi world
//   Kb / zT        wpnWheel:"BracketLeft"      extra keybind + its label (ng() blanks it if the key is taken)
//   inWorld()      &&!e.wwOpen                 the input class treats the open wheel as an open UI (no re-lock)
// It never touches SL.wheelOpen / SL.menuOpen (those slow or pause the game), never changes time, saves only through
// the game's own autosave after a normal equip, no version / update-log / epoch change.
//
// Public API: window.SLWheel = { register(type, {name, icon, match, order}), open(), close(), equip(id), list(), ... }
export const VERSION = "ww91.1";
const W = globalThis;

export const CFG = {
  slots: 8,            // sections per page (more weapons page with the scroll wheel, Q / E, LB / RB)
  dead: 26,            // px of virtual-stick travel before anything is highlighted (deadzone)
  vmax: 120,           // virtual stick radius (px of mouse travel)
  sens: 1,             // mouse movement multiplier
  dragMul: 1.35,       // touch drag multiplier
  stickDead: 0.35,     // right analog stick deadzone
  tapMs: 220,          // a quicker key tap with nothing chosen leaves the wheel open (click / tap a slot, Esc closes)
  queueMs: 1500,       // a release during an attack / stun / dash waits this long for a free moment, then gives up
  openMs: 140, closeMs: 120,
  defaultKey: "BracketLeft",
  padOpen: 10, padCancel: 1, padPrev: 4, padNext: 5,   // L3 hold, B, LB, RB (all unused by the game's pad map)
  padPollMs: 50,       // only while a controller is connected and the wheel is closed
  previewFps: 30,
};
// Colours read from up79 hud2.css (body.hud2 --h2*) and up85/up65 menu (--m3*), so the wheel matches the blue HUD / menu.
export const PAL = {
  chakra: "#5fd8ff",                 // hud2 --h2c (highlight)
  line: "rgba(110,205,255,.6)",      // hud2 --h2line (thin borders)
  dim: "rgba(110,205,255,.28)",      // hud2 --h2dim
  bg: "rgba(6,13,30,.8)",            // hud2 --h2bg
  bg2: "rgba(13,28,58,.9)",          // hud2 --h2bg2
  blue: "#3b82ff",                   // menu --m3line
  hi: "#a8d4ff",                     // menu --m3hi
  glow: "rgba(59,130,255,.45)",      // menu --m3glow
  pan: "rgba(8,14,32,.72)",          // menu --m3pan
  txt: "#f2f6ff",                    // menu --m3txt
  gold: "#f1c75b",                   // hud2 --h2gold (equipped marker)
};
export const stats = { opens: 0, closes: 0, cancels: 0, equips: 0, same: 0, refused: 0, queued: 0, gaveUp: 0, frames: 0, ticks: 0,
  builds: 0, renders: 0, previews: 0, padPolls: 0, lastWhy: "" };

/* ------------------------------------------------------------------ icons (original, 64x64, polygons; evenodd) */
const R = (cx, cy, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i * 2 * Math.PI / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const ROT = (pts, deg, cx = 32, cy = 32) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); };
const MIRX = pts => pts.map(([x, y]) => [64 - x, y]);
const star = (n, r1, r2, a0) => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + i * Math.PI / n, r = i % 2 ? r2 : r1; return [32 + r * Math.cos(a), 32 + r * Math.sin(a)]; });
const BLADE_K = [[15, 50], [50, 11], [58, 5], [54, 13], [18, 53]], GUARD_K = [[11, 47], [14, 44], [21, 51], [18, 54]], GRIP_K = [[5, 59], [12, 52], [14, 54], [7, 61]];
export const ICONS = {
  katana: [BLADE_K, GUARD_K, GRIP_K],
  wakizashi: [[[21, 44], [45, 20], [52, 15], [49, 22], [24, 47]], [[17, 41], [20, 38], [27, 45], [24, 48]], [[10, 53], [18, 45], [20, 47], [12, 55]]],
  tanto: [[[27, 39], [42, 24], [48, 20], [45, 27], [30, 42]], [[23, 36], [26, 33], [33, 40], [30, 43]], [[16, 48], [24, 40], [26, 42], [18, 50]]],
  kunai: [[[32, 3], [40, 22], [34, 28], [30, 28], [24, 22]], [[30, 28], [34, 28], [34, 47], [30, 47]], R(32, 54, 8, 10), R(32, 54, 4.5, 10)],
  shuriken: [star(4, 29, 8, -Math.PI / 4), R(32, 32, 3.5, 10)],
  dual: [[[10, 52], [44, 18], [52, 11], [48, 19], [14, 56]], MIRX([[10, 52], [44, 18], [52, 11], [48, 19], [14, 56]]), [[6, 54], [12, 48], [16, 52], [10, 58]], MIRX([[6, 54], [12, 48], [16, 52], [10, 58]])],
  staff: [ROT([[29.5, 4], [34.5, 4], [34.5, 60], [29.5, 60]], 45), ROT([[28, 10], [36, 10], [36, 14], [28, 14]], 45), ROT([[28, 50], [36, 50], [36, 54], [28, 54]], 45)],
  scythe: [[[30, 10], [34, 10], [34, 61], [30, 61]], [[33, 9], [46, 6], [57, 12], [61, 24], [52, 16], [41, 12], [33, 14]]],
  spear: [[[8, 58], [43, 23], [46, 26], [11, 61]], [[41, 21], [58, 6], [48, 27]], [[38, 24], [42, 20], [48, 26], [44, 30]]],
  fists: [[[16, 26], [22, 19], [46, 19], [52, 26], [52, 44], [45, 52], [23, 52], [16, 45]], [[25, 21], [27, 21], [27, 33], [25, 33]], [[33, 21], [35, 21], [35, 33], [33, 33]], [[41, 21], [43, 21], [43, 33], [41, 33]], [[16, 36], [30, 36], [30, 39], [16, 39]]],
  blade: [[[30, 4], [34, 4], [35, 42], [29, 42]], [[22, 42], [42, 42], [42, 46], [22, 46]], [[30, 46], [34, 46], [34, 58], [30, 58]], R(32, 60, 3, 8)],
};
export const iconPath = k => (ICONS[k] || ICONS.blade).map(p => "M" + p.map(([x, y]) => x.toFixed(1) + " " + y.toFixed(1)).join("L") + "Z").join("");

/* ------------------------------------------------------------------ registry: weapon types */
const TYPES = [];
const rx = (re) => (it) => re.test(((it && it.id) || "") + " " + ((it && it.name) || "") + " " + ((it && it.g3) || ""));
export function register(type, o = {}){
  type = String(type || "").toLowerCase().replace(/[^a-z0-9_]/g, ""); if(!type) return null;
  let t = TYPES.find(x => x.type === type);
  if(!t){ t = { type, name: type, icon: "blade", order: 50 + TYPES.length, match: null }; TYPES.push(t); }
  if(o.name) t.name = String(o.name).slice(0, 24);
  if(o.icon) t.icon = o.icon;                                   // a key of ICONS, an SVG path ("M..."), or an emoji
  if(o.order != null) t.order = +o.order;
  if(o.match) t.match = o.match instanceof RegExp ? rx(o.match) : typeof o.match === "function" ? o.match : t.match;
  if(Array.isArray(o.ids)) t.ids = new Set(o.ids);
  TYPES.sort((a, b) => a.order - b.order); return t;
}
export const types = () => TYPES.map(t => ({ type: t.type, name: t.name, order: t.order }));
// built-ins: the game's weapons (g3d.js + up75 swords + clan spear) by id, anything later by name
register("unarmed", { name: "Unarmed", icon: "fists", order: 0 });
register("katana", { name: "Katana", icon: "katana", order: 10, ids: ["g3_katana"], match: /katana|tachi|^sw_|odachi|nodachi/i });
register("wakizashi", { name: "Wakizashi", icon: "wakizashi", order: 12, ids: ["g3_short"], match: /wakizashi|shortblade|short ?sword|short_sword/i });
register("tanto", { name: "Tanto", icon: "tanto", order: 14, match: /tant[oō]|dagger|knife/i });
register("kunai", { name: "Kunai", icon: "kunai", order: 16, ids: ["g3_fkunai", "g3_dkunai"], match: /kunai/i });
register("shuriken", { name: "Shuriken", icon: "shuriken", order: 18, match: /shuriken|throwing star|fuma/i });
register("dual", { name: "Dual Blades", icon: "dual", order: 9, match: /\bdual\b|twin ?(blades|swords|daggers|katanas?|sabres?)|paired blades/i });
register("staff", { name: "Staff", icon: "staff", order: 22, ids: ["g3_staff"], match: /staff|b[oō] ?staff|rod|cudgel/i });
register("scythe", { name: "Scythe", icon: "scythe", order: 24, match: /scythe|kama|sickle/i });
register("spear", { name: "Spear", icon: "spear", order: 26, ids: ["heavenspear"], match: /spear|lance|naginata|yari|halberd|trident/i });
register("sword", { name: "Sword", icon: "blade", order: 30, match: /sword|blade|saber|sabre|edge/i });
register("weapon", { name: "Weapon", icon: "blade", order: 99, match: () => true });
export function typeOf(item){
  if(!item) return TYPES.find(t => t.type === "unarmed");
  for(const t of TYPES) if(t.ids && t.ids.has(item.id)) return t;
  for(const t of TYPES) if(t.type !== "unarmed" && t.match && t.match(item)) return t;
  return TYPES[TYPES.length - 1];
}

/* ------------------------------------------------------------------ inventory -> entries (owned only) */
const RAR = ["common", "uncommon", "rare", "epic", "legendary", "mythical", "mythic"];
export const rarityRank = r => Math.max(0, RAR.indexOf(String(r || "").toLowerCase()));
export const isWeapon = it => !!it && it.kind === "equip" && it.slot === "weapon";
export function entries(profile, ITEMS){
  const p = profile || {}, inv = p.inventory || {}, cur = (p.equipment && p.equipment.weapon) || null, I = ITEMS || {};
  const seen = new Set(), out = [];
  const add = id => { if(seen.has(id)) return; seen.add(id); const it = I[id]; if(!isWeapon(it)) return;
    if(it.world && it.world !== "naruto") return;                       // another world's gear never shows here
    const t = typeOf(it);
    out.push({ id, name: String(it.name || id), item: it, type: t.type, typeName: t.name, icon: t.icon, emoji: it.icon || "", rarity: it.rarity || "", equipped: id === cur }); };
  for(const id of Object.keys(inv)) if((inv[id] | 0) > 0 || inv[id] === true) add(id);
  if(cur && (inv[cur] > 0)) add(cur);
  const tOrd = t => (TYPES.find(x => x.type === t) || { order: 99 }).order;
  out.sort((a, b) => tOrd(a.type) - tOrd(b.type) || rarityRank(b.rarity) - rarityRank(a.rarity) || a.name.localeCompare(b.name));
  out.unshift({ id: null, name: "Unarmed", item: null, type: "unarmed", typeName: "No weapon", icon: "fists", emoji: "", rarity: "", equipped: !cur });
  return out;
}
export function paginate(list, n = CFG.slots){ const P = []; for(let i = 0; i < list.length; i += n) P.push(list.slice(i, i + n)); return P.length ? P : [[]]; }

/* ------------------------------------------------------------------ geometry (pure) */
const TAU = Math.PI * 2;
// section index for a screen-space offset (y down), 0 = top, clockwise; -1 inside the deadzone
export function sectorOf(dx, dy, n = CFG.slots, dead = CFG.dead){
  if(!(Math.hypot(dx, dy) > dead)) return -1;
  const a = (Math.atan2(dx, -dy) + TAU) % TAU, s = TAU / n;
  return Math.floor(((a + s / 2) % TAU) / s) % n;
}
export const stickSel = (x, y, n = CFG.slots, dead = CFG.stickDead) => sectorOf(x, y, n, dead);   // gamepad axes: y down
export const midAngle = (i, n = CFG.slots) => -Math.PI / 2 + i * TAU / n;     // radians, screen space
export function wedgePoints(i, n = CFG.slots, r1 = 196, r2 = 446, gap = 2.2, cut = 18, steps = 14){
  // annular section with the HUD's angled-corner look: the outer corners are chamfered by `cut` user units
  const s = TAU / n, g = gap * Math.PI / 180, a0 = midAngle(i, n) - s / 2 + g / 2, a1 = midAngle(i, n) + s / 2 - g / 2;
  const P = [], c0 = cut / r2;
  const pt = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  P.push(pt(r1, a0)); P.push(pt(r2 - cut, a0));
  for(let k = 0; k <= steps; k++){ const a = (a0 + c0) + (a1 - a0 - 2 * c0) * k / steps; P.push(pt(r2, a)); }
  P.push(pt(r2 - cut, a1)); P.push(pt(r1, a1));
  for(let k = steps; k >= 0; k--){ const a = a0 + (a1 - a0) * k / steps; P.push(pt(r1, a)); }
  return P;
}
export const ptsPath = P => "M" + P.map(([x, y]) => x.toFixed(1) + " " + y.toFixed(1)).join("L") + "Z";
export const labelPos = (i, n = CFG.slots, r = 322) => ({ x: r * Math.cos(midAngle(i, n)), y: r * Math.sin(midAngle(i, n)) });
// shortest rotation toward a section (degrees), keeps the highlight sliding the short way round
export function nearAngle(cur, target){ let d = ((target - cur) % 360 + 540) % 360 - 180; return cur + d; }

/* ------------------------------------------------------------------ game access */
const SLg = () => W.SL || null;
let CTX = null;
const ctx = (fresh) => { if(CTX && !fresh) return CTX; try { CTX = typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { CTX = null; } return CTX; };
const doc = () => W.document;
function toast(text, kind = "warn"){ try { const c = ctx(); c && c.bus && c.bus.emit("toast", { text, kind, quiet: true }); } catch (e) {} }
export function keyCode(){ try { const k = SLg() && SLg().settings && SLg().settings.keys; if(k && typeof k.wpnWheel === "string") return k.wpnWheel; } catch (e) {} return CFG.defaultKey; }
function keyLabel(code){ try { const c = ctx(); if(c && c.keyName) return c.keyName(code); } catch (e) {} return String(code || "").replace(/^Key|^Digit/, "").replace("BracketLeft", "[").replace("BracketRight", "]"); }
export function keyMatch(e, bind = keyCode()){
  if(!bind || !e) return false;
  if(bind.startsWith("Shift+")) return e.code === bind.slice(6) && !!e.shiftKey;
  if(e.code !== bind) return false;
  if(e.shiftKey){ try { const k = SLg().settings.keys; if(Object.values(k).includes("Shift+" + bind)) return false; } catch (er) {} }
  return true;
}
const baseCode = b => (b || "").replace(/^Shift\+/, "");
// What stops the wheel: hard = it can't open at all right now (toast); soft = busy for a moment (open / equip waits)
export function blockReason(S = SLg()){
  if(!S || !S.playing || !S.game || !S.profile) return { hard: true, why: "not playing", quiet: true };
  const c = ctx();
  if(c && typeof c.worldOk === "function" && !c.worldOk()) return { hard: true, why: "The weapon wheel is for the Shinobi world" };
  if(S.menuOpen || S.wheelOpen || S.vexSpeaking || S.bdPanel) return { hard: true, why: "menu", quiet: true };
  if(S.cineActive) return { hard: true, why: "cutscene", quiet: true };
  if(S.hud && S.hud.dialogOpen) return { hard: true, why: "dialog", quiet: true };
  try { const d = doc(); if(d && d.querySelector && d.querySelector(".modal.show, #creator, #adminGate")) return { hard: true, why: "window", quiet: true }; } catch (e) {}
  if(W.__czLock) return { hard: true, why: "You can't switch weapons inside the Colossus" };
  const p = S.game.player; if(!p) return { hard: true, why: "no player", quiet: true };
  if(p.dead) return { hard: true, why: "dead", quiet: true };
  return busyReason(p);
}
export const BUSY_RE = /^(light|heavy|attack|windup|cast|throw|dodge|hurt|stun|block|recover|suspend|grab|charge|special|ult|sig)/;
export function busyReason(p){
  if(!p) return null;
  if(p._sd && p._sd.act) return { soft: true, why: "dash" };
  if(p.blocking) return { soft: true, why: "block" };
  if(p.stunT > 0) return { soft: true, why: "stun" };
  if(typeof p.state === "string" && BUSY_RE.test(p.state)) return { soft: true, why: p.state };
  return null;
}

/* ------------------------------------------------------------------ equip through the game's own path */
export function equip(id){
  const S = SLg(); if(!S || !S.profile) return "fail";
  const p = S.profile; p.equipment = p.equipment || { weapon: null, armor: null, feet: null, head: null };
  const cur = p.equipment.weapon || null, c = ctx(true) || {}, I = c.ITEMS || {};
  if((id || null) === cur){ stats.same++; return "same"; }
  if(id && !(p.inventory && p.inventory[id] > 0 && isWeapon(I[id]))) return "unowned";
  // Uu(profile, id) toggles the slot to id (or back to null when id is already in it): the inventory Equip button path
  const uu = typeof c.equipItem === "function" ? c.equipItem : (pp, x) => { const t = I[x]; if(!t || t.kind !== "equip" || !pp.inventory[x]) return false;
    pp.equipment[t.slot] = pp.equipment[t.slot] === x ? null : x; try { c.bus && (c.bus.emit("inventory"), c.bus.emit("stats")); } catch (e) {} return true; };
  let ok;
  if(id) ok = uu(p, id) && p.equipment.weapon === id;
  else { ok = cur && p.inventory && p.inventory[cur] > 0 ? uu(p, cur) && !p.equipment.weapon : false;
    if(!ok && cur && !(p.inventory && p.inventory[cur] > 0)){ p.equipment.weapon = null; try { c.bus && (c.bus.emit("inventory"), c.bus.emit("stats")); } catch (e) {} ok = true; } }
  if(!ok) return "fail";
  try { S.game.player && S.game.player.refreshStats(false); } catch (e) {}   // same calls as the inventory button
  try { c.sfx && c.sfx.ui && c.sfx.ui(); } catch (e) {}
  try { S.autosave && S.autosave(); } catch (e) {}                           // normal save path (debounced by the game)
  stats.equips++; return "ok";
}

/* ------------------------------------------------------------------ state */
export const ST = { open: false, sticky: false, src: "", page: 0, sel: -1, list: [], pages: [[]], vx: 0, vy: 0, moved: 0, t0: 0,
  prevEnabled: true, wasLocked: false, raf: 0, queued: null, pending: null, keyHeld: false, mouseHeld: false, padHeld: false,
  touchId: null, tx: 0, ty: 0, ang: 0, angT: 0, hideT: 0, gpTimer: 0, padPrev: {}, lo: false, prevAt: 0, origPoll: null };
let EL = null;

function sx(tag, at = {}, ...kids){ const e = doc().createElementNS("http://www.w3.org/2000/svg", tag); for(const k in at) e.setAttribute(k, at[k]); for(const c of kids) c && e.append(c); return e; }
function hx(tag, at = {}, ...kids){ const e = doc().createElement(tag); for(const k in at){ if(k === "class") e.className = at[k]; else if(k === "text") e.textContent = at[k]; else e.setAttribute(k, at[k]); } for(const c of kids) c != null && e.append(c); return e; }
function iconEl(icon, cls){
  if(typeof icon === "string" && !ICONS[icon] && !/^M[\d\s.,LZMHVCQ-]+$/i.test(icon)) return hx("i", { class: cls + " wwEmoji", text: icon });
  const d = ICONS[icon] ? iconPath(icon) : icon;
  return sx("svg", { class: cls, viewBox: "0 0 64 64", "aria-hidden": "true" }, sx("path", { d, "fill-rule": "evenodd" }));
}
function linkCss(){
  try { const d = doc(); if(!d || !d.head || d.getElementById("wwCss")) return;
    let href = "wheel.css?v=up91"; try { href = new URL("wheel.css?v=up91", import.meta.url).href; } catch (e) {}
    const l = d.createElement("link"); l.id = "wwCss"; l.rel = "stylesheet"; l.href = href; d.head.append(l); } catch (e) {}
}
export function build(){
  if(EL) return EL;
  linkCss(); stats.builds++;
  const n = CFG.slots, defs = sx("defs", {},
    sx("radialGradient", { id: "wwSegG", cx: "0", cy: "0", r: "450", gradientUnits: "userSpaceOnUse" }, sx("stop", { offset: ".42", "stop-color": "#0d1c3a", "stop-opacity": ".94" }), sx("stop", { offset: "1", "stop-color": "#060d1e", "stop-opacity": ".88" })),
    sx("radialGradient", { id: "wwHotG", cx: "0", cy: "0", r: "450", gradientUnits: "userSpaceOnUse" }, sx("stop", { offset: ".42", "stop-color": "#1462c8", "stop-opacity": ".55" }), sx("stop", { offset: ".86", "stop-color": "#26aeff", "stop-opacity": ".62" }), sx("stop", { offset: "1", "stop-color": "#5fd8ff", "stop-opacity": ".85" })),
    sx("linearGradient", { id: "wwMetal", x1: "-1", y1: "-1", x2: "1", y2: "1", gradientUnits: "objectBoundingBox" }, sx("stop", { offset: "0", "stop-color": "#e6f2ff" }), sx("stop", { offset: ".3", "stop-color": "#6d84a6" }), sx("stop", { offset: ".55", "stop-color": "#cfe2f6" }), sx("stop", { offset: ".8", "stop-color": "#3d4f6c" }), sx("stop", { offset: "1", "stop-color": "#a9c3e2" })),
    sx("pattern", { id: "wwTex", width: "14", height: "14", patternUnits: "userSpaceOnUse", patternTransform: "rotate(35)" }, sx("rect", { width: "14", height: "14", fill: "none" }), sx("path", { d: "M0 0L0 14", stroke: "#8fd0ff", "stroke-width": "1", "stroke-opacity": ".06" })),
    sx("filter", { id: "wwBlur", x: "-30%", y: "-30%", width: "160%", height: "160%" }, sx("feGaussianBlur", { stdDeviation: "10" })));
  const segs = sx("g", { class: "wwSegs" }), tex = sx("g", { class: "wwTexL" }), orn = sx("g", { class: "wwOrn" });
  for(let i = 0; i < n; i++){
    const d = ptsPath(wedgePoints(i, n));
    segs.append(sx("path", { d, class: "wwSeg", "data-ww": String(i) }));
    tex.append(sx("path", { d, fill: "url(#wwTex)" }));
    const a = midAngle(i, n) + Math.PI / n, c = Math.cos(a), s = Math.sin(a);   // kunai-tip marks between sections on the rim
    orn.append(sx("path", { d: ptsPath([[c * 452, s * 452], [c * 470 - s * 7, s * 470 + c * 7], [c * 486, s * 486], [c * 470 + s * 7, s * 470 - c * 7]]), class: "wwTip" }));
  }
  const hot0 = ptsPath(wedgePoints(0, n));
  const hot = sx("g", { class: "wwHot", transform: "rotate(0)" },
    sx("path", { d: hot0, class: "wwHotGlow", filter: "url(#wwBlur)" }),
    sx("path", { d: hot0, class: "wwHotFill" }),
    sx("path", { d: ptsPath(wedgePoints(0, n, 430, 446, 2.2, 14)), class: "wwHotEdge" }));
  const knob = sx("g", { class: "wwKnob" }, sx("circle", { r: "11", class: "wwKnobC" }));
  const svg = sx("svg", { class: "wwSvg", viewBox: "-500 -500 1000 1000", "aria-hidden": "true" }, defs,
    sx("circle", { r: "490", class: "wwBack" }),
    sx("circle", { r: "478", class: "wwRimO" }),
    sx("circle", { r: "462", class: "wwRimT" }),
    segs, tex, hot, orn,
    sx("circle", { r: "188", class: "wwHubRing" }),
    sx("circle", { r: "176", class: "wwHub" }),
    sx("circle", { r: "150", class: "wwHubIn" }),
    knob);
  const labels = hx("div", { class: "wwLabels" }), L = [];
  for(let i = 0; i < n; i++){
    const p = labelPos(i, n), el = hx("div", { class: "wwL empty", "data-ww": String(i) }, hx("span", { class: "wwIcB" }), hx("b", {}), hx("small", {}));
    el.style.left = (50 + p.x / 10).toFixed(2) + "%"; el.style.top = (50 + p.y / 10).toFixed(2) + "%";
    labels.append(el); L.push(el);
  }
  const prev = hx("canvas", { class: "wwPrev", width: "192", height: "192", "aria-hidden": "true" });
  const center = hx("div", { class: "wwCenter" }, prev, hx("span", { class: "wwBigB" }), hx("b", { class: "wwName" }), hx("small", { class: "wwType" }), hx("em", { class: "wwEq" }));
  const pages = hx("div", { class: "wwPages" }), hint = hx("div", { class: "wwHint" });
  const wrap = hx("div", { class: "wwWrap" }, svg, labels, center, pages);
  const root = hx("div", { id: "ww91", class: "ww", role: "dialog", "aria-label": "Weapon wheel", "aria-hidden": "true" }, hx("div", { class: "wwVeil" }), wrap, hint);
  (doc().getElementById("ui") || doc().body).append(root);
  root.addEventListener("pointerdown", onPointerDown);
  root.addEventListener("pointermove", onPointerOver);
  root.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); if(ST.open) cancel("right-click"); });
  EL = { root, wrap, svg, hot, knob, labels: L, segs: [...segs.children], center, prev, pages, hint,
    name: center.querySelector(".wwName"), type: center.querySelector(".wwType"), eq: center.querySelector(".wwEq"), big: center.querySelector(".wwBigB") };
  return EL;
}

/* ------------------------------------------------------------------ render */
function slotEntry(i){ const P = ST.pages[ST.page] || []; return P[i] || null; }
export function render(){
  if(!EL) return; stats.renders++;
  const P = ST.pages[ST.page] || [];
  for(let i = 0; i < CFG.slots; i++){
    const e = P[i], L = EL.labels[i], ic = L.firstElementChild;
    L.classList.toggle("empty", !e); L.classList.toggle("on", i === ST.sel && !!e); L.classList.toggle("cur", !!(e && e.equipped));
    EL.segs[i].classList.toggle("empty", !e); EL.segs[i].classList.toggle("on", i === ST.sel && !!e);
    if(L._id !== (e ? String(e.id) + "|" + e.name : "")){
      L._id = e ? String(e.id) + "|" + e.name : "";
      ic.replaceChildren(); L.children[1].textContent = e ? e.name : ""; L.children[2].textContent = e ? e.typeName : "";
      if(e) ic.append(iconEl(e.icon, "wwIc")); L.setAttribute("aria-label", e ? e.name + ", " + e.typeName : "Empty");
    }
  }
  const s = ST.sel >= 0 ? P[ST.sel] : null, show = s || ST.list.find(x => x.equipped) || ST.list[0];
  EL.hot.classList.toggle("off", !s);
  EL.name.textContent = show ? show.name : ""; EL.type.textContent = show ? show.typeName : "";
  EL.eq.textContent = show && show.equipped ? "Equipped" : s ? "Release to equip" : "";
  EL.center.classList.toggle("sel", !!s);
  if(EL.big._id !== (show ? String(show.id) : "")){ EL.big._id = show ? String(show.id) : ""; EL.big.replaceChildren(); show && EL.big.append(iconEl(show.icon, "wwBig")); }
  EL.pages.replaceChildren(); if(ST.pages.length > 1) for(let k = 0; k < ST.pages.length; k++) EL.pages.append(hx("i", { class: k === ST.page ? "on" : "" }));
  EL.pages.classList.toggle("show", ST.pages.length > 1);
  previewFor(show);
}
function setSel(i, why){
  if(i >= 0 && !slotEntry(i)) i = -1;          // empty placeholders can't be chosen
  if(i === ST.sel) return;
  ST.sel = i;
  if(i >= 0){ ST.angT = nearAngle(ST.angT, i * 360 / CFG.slots); tick(); }
  render();
}
function tick(){ try { const c = ctx(); if(c && c.synth && c.synth.tone){ c.synth.tone("sine", 1850, 1420, .035, .045); stats.ticks++; } } catch (e) {} }
function hintText(){
  const k = keyCode(), touch = ST.src === "touch", pad = ST.src === "pad";
  const more = ST.pages.length > 1 ? (touch ? " · swipe the centre for more" : pad ? " · LB / RB more" : " · scroll or Q / E for more") : "";
  if(touch) return (ST.sticky ? "Tap a weapon · tap outside to cancel" : "Drag to choose · lift to equip") + more;
  if(pad) return "Right stick to choose · release L3 to equip · B cancels" + more;
  if(ST.sticky) return "Click a weapon · Esc or right-click cancels" + more;
  return "Move the mouse · release " + (ST.src === "mouse" ? "the middle button" : keyLabel(baseCode(k)) || "the key") + " to equip · Esc / right-click cancels" + more;
}
function isLow(){
  const S = SLg() || {}; const q = S.settings && S.settings.quality, tier = S.perf && S.perf.tier;
  return q === "low" || tier === 0 || (!!S.isTouch && (tier == null || tier < 2));
}

/* ------------------------------------------------------------------ live 3D preview (only while open, only for eqm weapons) */
const PV = { r: null, scene: null, cam: null, models: new Map(), cur: null, id: undefined, failed: false, spin: 0 };
function previewFor(e){
  const id = e && e.id; if(PV.id === id) return; PV.id = id;
  if(EL) EL.center.classList.remove("live");
  PV.cur && PV.scene && PV.scene.remove(PV.cur); PV.cur = null;
  if(!id || ST.lo || PV.failed) return;
  const S = SLg(); if(!S || !S.renderer || !S.game || !S.game.scene || !S.game.camera || !W.SLgear || !W.SLgear.model) return;
  const got = PV.models.get(id);
  if(got === null) return;
  const use = m => { if(!m || PV.id !== id || !ST.open) return; if(!setupPreview()) return; PV.cur = m; PV.scene.add(m); EL.center.classList.add("live"); };
  if(got){ use(got); return; }
  Promise.resolve().then(() => W.SLgear.model(id)).then(m => { if(!m){ PV.models.set(id, null); return; }
    try { const box = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }; m.updateMatrixWorld(true); m.traverse(o => { const g = o.geometry; if(!g || !g.attributes || !g.attributes.position) return; g.computeBoundingBox && g.computeBoundingBox(); const b = g.boundingBox; if(!b) return; const v = b.min.clone(), w = b.max.clone(); v.applyMatrix4(o.matrixWorld); w.applyMatrix4(o.matrixWorld); for(const k of [0, 1, 2]){ const a = ["x", "y", "z"][k]; box.min[k] = Math.min(box.min[k], v[a], w[a]); box.max[k] = Math.max(box.max[k], v[a], w[a]); } });
      const size = Math.max(...[0, 1, 2].map(k => box.max[k] - box.min[k])) || 1, piv = new m.constructor(); m.position.set(-(box.min[0] + box.max[0]) / 2, -(box.min[1] + box.max[1]) / 2, -(box.min[2] + box.max[2]) / 2); piv.add(m); piv.scale.setScalar(1.6 / size); piv.rotation.z = -0.6; PV.models.set(id, piv); use(piv);
    } catch (er) { PV.models.set(id, null); } }).catch(() => PV.models.set(id, null));
}
function setupPreview(){
  if(PV.r) return true; if(PV.failed) return false;
  try {
    const S = SLg(), R0 = S.renderer, sc = S.game.scene;
    PV.r = new R0.constructor({ canvas: EL.prev, alpha: true, antialias: true, powerPreference: "low-power" });
    PV.r.setPixelRatio(1); PV.r.setSize(192, 192, false); if("outputColorSpace" in R0) PV.r.outputColorSpace = R0.outputColorSpace; PV.r.setClearColor && PV.r.setClearColor(0, 0);
    PV.scene = new sc.constructor(); PV.cam = new S.game.camera.constructor(30, 1, 0.05, 20); PV.cam.position.set(0, 0, 3.4);
    let lit = 0; sc.traverse(o => { if(lit < 3 && o.isLight && (o.isAmbientLight || o.isHemisphereLight || o.isDirectionalLight)){ const l = o.clone(); if(l.isDirectionalLight) l.position.set(2, 3, 4); PV.scene.add(l); lit++; } });
    if(!lit){ const T = W.__SL2ex2k && W.__SL2ex2k.T; if(T && T.PointLight){ const l = new T.PointLight(0xffffff, 30); l.position.set(2, 2, 4); PV.scene.add(l); } }
    return true;
  } catch (e) { PV.failed = true; PV.r = null; return false; }
}
function drawPreview(t){
  if(!PV.r || !PV.cur || !ST.open) return;
  if(t - ST.prevAt < 1000 / CFG.previewFps) return; const dt = Math.min(0.1, (t - (ST.prevAt || t)) / 1000); ST.prevAt = t;
  PV.spin += dt * 0.9; PV.cur.rotation.y = PV.spin;
  try { PV.r.render(PV.scene, PV.cam); stats.previews++; } catch (e) { PV.failed = true; EL.center.classList.remove("live"); }
}

/* ------------------------------------------------------------------ open / close */
export function list(){ const S = SLg(), c = ctx(true); return entries(S && S.profile, c && c.ITEMS); }
export function open(src = "key"){
  if(ST.open) return true;
  const why = blockReason();
  if(why && why.hard){ stats.refused++; stats.lastWhy = why.why; if(!why.quiet) toast(why.why); return false; }
  if(why && why.soft){ ST.pending = { src, at: now() }; stats.lastWhy = why.why; loop(); return false; }   // opens when the move ends
  ST.pending = null;
  build(); clearTimeout(ST.hideT);
  const S = SLg(), inp = S.input;
  ST.list = list(); ST.pages = paginate(ST.list); const curIdx = ST.list.findIndex(e => e.equipped);
  ST.page = Math.max(0, Math.floor(Math.max(0, curIdx) / CFG.slots)); ST.sel = -1; ST.vx = ST.vy = 0; ST.moved = 0; ST.sticky = false; ST.src = src; ST.t0 = now();
  ST.lo = isLow(); PV.id = undefined;
  ST.open = true; S.wwOpen = true; stats.opens++;
  try { ST.prevEnabled = inp ? inp.enabled !== false : true; ST.wasLocked = !!(inp && doc().pointerLockElement === inp.canvas);
    if(inp){ inp.enabled = false; inp.releaseLock && inp.releaseLock();
      if(!ST.origPoll && typeof inp.pollGamepad === "function"){ const orig = inp.pollGamepad; ST.origPoll = orig;
        inp.pollGamepad = function(){ const r = orig.call(this); if(r){ r.look = { x: 0, y: 0 }; r.move = { x: 0, y: 0 }; } return r; }; } } } catch (e) {}
  const R0 = EL.root; R0.classList.toggle("wwLo", ST.lo); R0.classList.toggle("touch", src === "touch"); R0.classList.remove("out"); R0.classList.add("show"); R0.setAttribute("aria-hidden", "false");
  ST.ang = ST.angT = 0; EL.hot.setAttribute("transform", "rotate(0)"); EL.knob.setAttribute("transform", "translate(0 0)");
  EL.hint.textContent = hintText();
  addEventListener("mousemove", onMouseMove, true); addEventListener("wheel", onWheel, { capture: true, passive: false }); addEventListener("pointermove", onTouchMove, true); addEventListener("pointerup", onTouchUp, true); addEventListener("pointercancel", onTouchUp, true);
  render(); loop(); return true;
}
function teardown(){
  const S = SLg(); ST.open = false; ST.sticky = false; ST.pending = null; if(S) S.wwOpen = false;
  removeEventListener("mousemove", onMouseMove, true); removeEventListener("wheel", onWheel, { capture: true, passive: false }); removeEventListener("pointermove", onTouchMove, true); removeEventListener("pointerup", onTouchUp, true); removeEventListener("pointercancel", onTouchUp, true);
  if(EL){ const R0 = EL.root; R0.classList.add("out"); R0.setAttribute("aria-hidden", "true"); ST.hideT = setTimeout(() => { if(!ST.open) R0.classList.remove("show", "out"); }, CFG.closeMs); }
  PV.cur && PV.scene && PV.scene.remove(PV.cur); PV.cur = null; PV.id = undefined;
  try { const inp = S && S.input; if(inp){ if(ST.origPoll){ inp.pollGamepad = ST.origPoll; ST.origPoll = null; } inp.enabled = ST.prevEnabled; } } catch (e) {}   // the setter re-locks the pointer when it was wanted
  ST.touchId = null; ST.keyHeld = ST.mouseHeld = ST.padHeld = false; stats.closes++;
}
export function cancel(why = "cancel"){ if(ST.pending){ ST.pending = null; } if(!ST.open) return false; stats.cancels++; stats.lastWhy = why; teardown(); return true; }
export function commit(){
  if(!ST.open) return false;
  const e = ST.sel >= 0 ? slotEntry(ST.sel) : null; teardown();
  if(!e) return false;
  return request(e.id);
}
// equip now, or wait (briefly) for the attack / stun / dash to end
export function request(id){
  const b = blockReason();
  if(b && b.hard){ stats.refused++; stats.lastWhy = b.why; if(!b.quiet) toast(b.why); return false; }
  if(b && b.soft){ ST.queued = { id, at: now() }; stats.queued++; loop(); return "queued"; }
  return finish(id);
}
function finish(id){
  const r = equip(id);
  if(r === "ok"){ const c = ctx(); const it = id && c && c.ITEMS && c.ITEMS[id]; toast(id ? `${(it && it.icon) || "⚔"} ${it ? it.name : id} equipped` : "Weapon put away", "good"); }
  else if(r === "fail" || r === "unowned") toast("Couldn't equip that weapon");
  return r;
}
const now = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());

/* ------------------------------------------------------------------ frame loop: runs only while open / queued / pending */
function loop(){ if(ST.raf) return; ST.raf = requestAnimationFrame(frame); }
function frame(t){
  ST.raf = 0; const T = now();
  if(ST.open){
    stats.frames++;
    const b = blockReason();
    if(b && b.hard){ cancel(b.why); }
    else {
      pollPadOpen();
      if(ST.open){
        ST.ang += (ST.angT - ST.ang) * Math.min(1, 0.35);           // smooth slide toward the chosen section
        if(Math.abs(ST.angT - ST.ang) < 0.05) ST.ang = ST.angT;
        EL.hot.setAttribute("transform", "rotate(" + ST.ang.toFixed(2) + ")");
        const r = Math.hypot(ST.vx, ST.vy), k = r > 0 ? Math.min(1, r / CFG.vmax) * 140 / r : 0;
        EL.knob.setAttribute("transform", "translate(" + (ST.vx * k).toFixed(1) + " " + (ST.vy * k).toFixed(1) + ")");
        drawPreview(t == null ? T : t);
      }
    }
  }
  if(ST.queued){
    const b = blockReason();
    if(b && b.hard){ ST.queued = null; }
    else if(!b){ const id = ST.queued.id; ST.queued = null; finish(id); }
    else if(T - ST.queued.at > CFG.queueMs){ ST.queued = null; stats.gaveUp++; toast("Can't switch weapons right now"); }
  }
  if(ST.pending && !ST.open){
    const held = ST.pending.src === "key" ? ST.keyHeld : ST.pending.src === "mouse" ? ST.mouseHeld : ST.pending.src === "pad" ? ST.padHeld : ST.touchId != null;
    const b = blockReason();
    if(!held || (b && b.hard)) ST.pending = null;
    else if(!b){ const s = ST.pending.src; ST.pending = null; open(s); }
  }
  if(ST.open || ST.queued || ST.pending) loop();
}

/* ------------------------------------------------------------------ input */
function typing(e){ const t = e && e.target, g = t && t.tagName || ""; return g === "INPUT" || g === "TEXTAREA" || g === "SELECT" || (t && t.isContentEditable); }
function swallow(e){ e.preventDefault && e.preventDefault(); e.stopImmediatePropagation && e.stopImmediatePropagation(); e.stopPropagation && e.stopPropagation(); }
function page(d){ if(ST.pages.length < 2) return; ST.page = (ST.page + d + ST.pages.length) % ST.pages.length; ST.sel = -1; if(ST.vx || ST.vy) setSel(sectorOf(ST.vx, ST.vy)); render(); tick(); }
export function onKeyDown(e){
  const S = SLg(); if(!S) return;
  if(S.input && S.input.capture) return;                      // a key is being rebound in Settings
  if(ST.open){
    if(e.code === "Escape"){ swallow(e); cancel("escape"); return; }
    if(keyMatch(e) || e.code === baseCode(keyCode())){ swallow(e); if(!e.repeat && ST.sticky) cancel("key"); return; }
    if(e.code === "KeyQ" || e.code === "KeyE"){ swallow(e); !e.repeat && page(e.code === "KeyE" ? 1 : -1); return; }
    /*ctl186*/if(W.__SL186wheel && W.__SL186wheel(e, { ST, CFG, setSel, slotEntry, commit })) return;/*/ctl186*/
    return;                                                   // movement keys still reach the game's held-key state
  }
  if(typing(e) || e.repeat || !keyMatch(e)) return;
  const b = blockReason(); if(b && b.hard){ stats.refused++; stats.lastWhy = b.why; if(!b.quiet) toast(b.why); return; }   // menus etc. keep the key
  swallow(e); ST.keyHeld = true; open("key");
}
export function onKeyUp(e){
  const b = baseCode(keyCode()); if(!b || e.code !== b) return;
  if(!ST.keyHeld && !(ST.open && ST.src === "key")) return;
  swallow(e); ST.keyHeld = false;
  if(ST.pending && ST.pending.src === "key"){ ST.pending = null; return; }
  if(ST.open && ST.src === "key" && !ST.sticky) release();
}
function release(){
  if(ST.sel < 0 && now() - ST.t0 < CFG.tapMs){ ST.sticky = true; EL && (EL.hint.textContent = hintText(), EL.root.classList.add("sticky")); return; }
  commit();
}
export function onMouseDown(e){
  if(e.button === 1){ if(typing(e)) return;
    if(ST.open){ swallow(e); if(ST.sticky) cancel("middle"); return; }
    const b = blockReason(); if(b && b.hard){ if(!b.quiet){ stats.refused++; toast(b.why); } return; }   // menus keep middle-click scrolling
    swallow(e); ST.mouseHeld = true; open("mouse"); return; }
  if(ST.open && e.button === 2){ swallow(e); cancel("right-click"); }
}
export function onMouseUp(e){
  if(e.button !== 1 || !ST.mouseHeld) return; swallow(e); ST.mouseHeld = false;
  if(ST.pending && ST.pending.src === "mouse"){ ST.pending = null; return; }
  if(ST.open && ST.src === "mouse" && !ST.sticky) release();
}
function aim(dx, dy){
  ST.vx += dx; ST.vy += dy; ST.moved += Math.abs(dx) + Math.abs(dy);
  const r = Math.hypot(ST.vx, ST.vy); if(r > CFG.vmax){ ST.vx *= CFG.vmax / r; ST.vy *= CFG.vmax / r; }
  setSel(sectorOf(ST.vx, ST.vy));
}
export function onMouseMove(e){
  if(!ST.open || ST.sticky || ST.src === "touch" || ST.src === "pad") return;
  aim((e.movementX || 0) * CFG.sens, (e.movementY || 0) * CFG.sens);
}
function onWheel(e){ if(!ST.open) return; swallow(e); if(Math.abs(e.deltaY) > 2) page(e.deltaY > 0 ? 1 : -1); }
function wheelCentre(){ try { const r = EL.wrap.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width / 1000 }; } catch (e) { return { x: innerWidth / 2, y: innerHeight / 2, s: Math.min(innerWidth, innerHeight) * 0.9 / 1000 }; } }
function hitSlot(cx, cy){ const c = wheelCentre(), dx = (cx - c.x) / (c.s || 1), dy = (cy - c.y) / (c.s || 1), d = Math.hypot(dx, dy);
  if(d > 470) return { out: true }; if(d < 190) return { hub: true }; return { i: sectorOf(dx, dy, CFG.slots, 0) }; }
// tap / click mode (sticky after a quick tap, touch after a lift with nothing chosen): tap a section to equip, outside to cancel
function onPointerDown(e){
  if(!ST.open) return;
  if(e.button === 2) return;                                  // contextmenu cancels
  swallow(e);
  if(!ST.sticky){ if(ST.src !== "touch" && e.button === 0 && ST.sel >= 0) commit(); return; }   // hold mode: a left click equips the highlighted one
  const h = hitSlot(e.clientX, e.clientY);
  if(h.out || h.hub){ cancel("tap outside"); return; }
  if(slotEntry(h.i)){ ST.sel = h.i; commit(); } else { setSel(-1); }
}
function onPointerOver(e){
  if(!ST.open || !ST.sticky || e.pointerType === "touch") return;
  const h = hitSlot(e.clientX, e.clientY); setSel(h.i != null ? h.i : -1);
}
// touch: the HUD button opens; the same finger drags (relative to where it went down) and lifting equips
export function touchStart(e){
  const S = SLg(); if(!S) return; e && swallow(e);
  if(ST.open){ cancel("touch button"); return; }
  ST.touchId = e ? e.pointerId : 1; ST.tx = e ? e.clientX : 0; ST.ty = e ? e.clientY : 0;
  open("touch");
}
function onTouchMove(e){
  if(!ST.open || ST.src !== "touch" || ST.sticky || e.pointerId !== ST.touchId) return;
  const dx = (e.clientX - ST.tx) * CFG.dragMul, dy = (e.clientY - ST.ty) * CFG.dragMul; ST.tx = e.clientX; ST.ty = e.clientY; aim(dx, dy);
}
function onTouchUp(e){
  if(ST.src !== "touch" || e.pointerId !== ST.touchId) return;
  ST.touchId = null;
  if(ST.pending && ST.pending.src === "touch"){ ST.pending = null; return; }
  if(!ST.open || ST.sticky) return;
  if(ST.sel >= 0) commit(); else { ST.sticky = true; EL.root.classList.add("sticky"); EL.hint.textContent = hintText(); }
}
// controller: L3 held opens, right stick chooses, release equips, B cancels, LB / RB page
function pad(){ try { const g = navigator.getGamepads ? [...navigator.getGamepads()] : []; return g.find(p => p && p.connected) || null; } catch (e) { return null; } }
function pollPadOpen(){
  const g = pad(); if(!g){ return; } stats.padPolls++;
  const b = i => !!(g.buttons[i] && g.buttons[i].pressed), P = ST.padPrev;
  const o = b(CFG.padOpen), c = b(CFG.padCancel), l = b(CFG.padPrev), r = b(CFG.padNext);
  if(!ST.open){
    if(o && !P.o){ ST.padHeld = true; open("pad"); }
    if(!o){ ST.padHeld = false; if(ST.pending && ST.pending.src === "pad") ST.pending = null; }
  } else {
    if(ST.src === "pad" || o){
      const x = g.axes[2] || 0, y = g.axes[3] || 0, s = stickSel(x, y);
      if(Math.hypot(x, y) > CFG.stickDead){ ST.vx = x * CFG.vmax; ST.vy = y * CFG.vmax; setSel(s); }
    }
    if(c && !P.c) cancel("pad B");
    else { if(l && !P.l) page(-1); if(r && !P.r) page(1);
      if(ST.src === "pad" && !o && P.o){ ST.padHeld = false; commit(); } }
  }
  ST.padPrev = { o, c, l, r };
}
function padWatch(on){
  clearInterval(ST.gpTimer); ST.gpTimer = 0;
  if(on) ST.gpTimer = setInterval(() => { if(!ST.open) pollPadOpen(); if(!pad()) padWatch(false); }, CFG.padPollMs);
}

/* ------------------------------------------------------------------ touch HUD button */
function touchButton(){
  const S = SLg(); if(!S || !S.isTouch) return false;
  const d = doc(); if(d.getElementById("wwBtnTouch")) return true;
  const host = d.querySelector(".tmenu"); if(!host) return false;
  const b = hx("button", { class: "tsys wwTbtn", id: "wwBtnTouch", "aria-label": "Weapon wheel", draggable: "false" });
  b.append(iconEl("dual", "wwTic"));
  b.addEventListener("pointerdown", e => touchStart(e));
  b.addEventListener("click", e => e.preventDefault()); b.addEventListener("contextmenu", e => e.preventDefault());
  host.append(b); return true;
}

/* ------------------------------------------------------------------ boot */
let booted = false;
export function boot(){
  if(booted || !W.document || typeof W.addEventListener !== "function") return false; booted = true;
  addEventListener("keydown", onKeyDown, true); addEventListener("keyup", onKeyUp, true);
  addEventListener("mousedown", onMouseDown, true); addEventListener("mouseup", onMouseUp, true);
  addEventListener("blur", () => { ST.keyHeld = ST.mouseHeld = false; if(ST.open && !ST.sticky) cancel("blur"); });
  addEventListener("gamepadconnected", () => padWatch(true)); addEventListener("gamepaddisconnected", () => { if(!pad()) padWatch(false); });
  if(pad()) padWatch(true);
  let tries = 0; const tb = () => { if(touchButton() || ++tries > 40) return; setTimeout(tb, 500); }; tb();
  try { const c = ctx(); c && c.bus && c.bus.on && c.bus.on("playerReady", () => { CTX = null; setTimeout(tb, 0); }); } catch (e) {}
  linkCss();
  return true;
}
export const API = { VERSION, CFG, PAL, ICONS, register, types, typeOf, entries, paginate, list, open, close: cancel, cancel, commit, equip, request,
  sectorOf, stickSel, wedgePoints, labelPos, blockReason, busyReason, keyCode, keyMatch, stats, state: ST, boot, render, build,
  touchStart, get isOpen(){ return ST.open; } };
if(typeof window !== "undefined" && !W.__slWheelNoBoot){ W.SLWheel = API; boot(); }
export default API;
