// mv.js - Shinobi Legacy: Remastered, movement style (up47).
// Loaded lazily by game.js next to academy.js (same ?v=). Purely visual, never touches saves or the network.
//
//  - Movement style: "classic" (default) = the original walk / run / ninja run / jump / fall / land / idle
//    animations, "new" = the 2.0 locomotion from up32. Combat, jutsu, hit reactions and injuries come from the
//    animation system in both (anim.js a2.3 does the switching per frame).
//      window.__slOldMove = true | false     live override (console / other modules); set by this module at boot
//      Settings > Game > "Movement style"     saved as settings.moveStyle in shinobi_legacy_settings_v1 (written at
//                                             once, like "Main menu style"), mirrored to localStorage slMoveStyle
//  - Freeze settle: when the game stops animating the local player (a menu, an exam screen, a freeze) while the
//    world keeps rendering, the character eases into its idle pose on the ground instead of hanging mid-stride.
//    window.__slFreezeIdle = false turns it off.
//  - Controls follow the screen: while a scripted camera holds the view (exam shots, the Headband Trials yard
//    course, the chunin peek camera, any SL.cine) the game still moves the player relative to its follow camera's
//    yaw, which the held shot never updated, so a shot from the side or front turned left into right. Each frame a
//    held camera is on screen, the follow yaw is set to the yaw of the camera actually rendering, so left is
//    screen-left and forward is away from the camera. When the hold ends the old yaw comes back if the player
//    stood still (dialogue) and nothing else set it; otherwise the view stays where it is. window.__slViewAlign = false
//    turns it off.
//  - Classic movement ignores injuries: leg injuries (inj.js) no longer cut run speed (-25%) or jump (-30% velocity,
//    -51% height); they still heal, show to others and hurt the HP they hurt before. New keeps the up32 penalties.
//    window.__slInjMove = false turns them off in both (inj.js); window.__slInjMoveClassic = true keeps them in Classic.
//  - up162: third style "new2" = animation set New 2 (anim.js, globalThis.__slAnimSet = "new2") on the Classic walk/run
//    (N2_LOCO). New 2 is the default for anyone who never picked a style (nothing saved in settings.moveStyle or
//    slMoveStyle); an explicit Classic / New choice is kept. Switches live. Kill switch: localStorage slAnimNew2 = "0"
//    (or "off") hides New 2 and anyone on it (picked or default) gets Classic, the previous default.
export const VERSION = "mv1.2";
const KEY = "shinobi_legacy_settings_v1", OWN = "slMoveStyle", WAIT = 250, KILL = "slAnimNew2", N2_LOCO = "classic";
const STYLES = ["new2", "classic", "new"];
export function n2Off(){ for(const s of stores()){ try { const v = s.getItem(KILL); if(v === "0" || v === "off") return true; } catch (e) {} } return false; }
const norm = v => v === "new" ? "new" : v === "new2" && !n2Off() ? "new2" : "classic";
const dflt = () => n2Off() ? "classic" : "new2";
function apply(style){ globalThis.__slOldMove = (style === "new2" ? N2_LOCO : style) === "classic"; globalThis.__slAnimSet = style === "new2" ? "new2" : ""; }
function stores(){ const r = []; try { if(globalThis.localStorage) r.push(globalThis.localStorage); } catch (e) {} try { if(globalThis.sessionStorage) r.push(globalThis.sessionStorage); } catch (e) {} return r; }
export function readStyle(){
  for(const s of stores()){ try { const j = JSON.parse(s.getItem(KEY) || "null"); if(j && STYLES.includes(j.moveStyle)) return norm(j.moveStyle); } catch (e) {} }
  for(const s of stores()){ try { const v = s.getItem(OWN); if(STYLES.includes(v)) return norm(v); } catch (e) {} }
  return dflt();
}
export function setMove(style){
  style = norm(style);
  apply(style);
  for(const s of stores()){
    try { s.setItem(OWN, style); } catch (e) {}
    try { const raw = s.getItem(KEY); if(raw){ const j = JSON.parse(raw); if(j && typeof j === "object" && j.moveStyle !== style){ j.moveStyle = style; s.setItem(KEY, JSON.stringify(j)); } } } catch (e) {}
  }
  return style;
}
export const style = () => globalThis.__slAnimSet === "new2" ? "new2" : globalThis.__slOldMove === false ? "new" : "classic";
// the Settings row (set.js and set78.js): its options, New 2 first (shown when nothing is saved); when the saved value
// is missing or not one of them, the row shows the style actually running
export function opts(){ const o = [["classic", "Classic"], ["new", "New"]]; return n2Off() ? o : [["new2", "New 2"]].concat(o); }
export function menu(a){ const o = opts();
  try { if(a && typeof a === "object" && !o.some(x => x[0] === a.moveStyle)){ const cur = style(); if(cur !== o[0][0] && o.some(x => x[0] === cur)) a.moveStyle = cur; } } catch (e) {}
  return o; }

/* ---- freeze settle ---- */
const W = { last: 0, raf: 0, fills: 0 };
export const stats = W;
function game(){ const S = globalThis.SL; return (S && S.game) || globalThis.__SL2game || null; }
export function tick(t){
  if(globalThis.__slFreezeIdle === false) return false;
  const A = globalThis.__slA2, g = game(), p = g && g.player, m = p && p.model;
  if(!A || !A.lastAnim || !m || typeof m.animate !== "function" || !m.root) return false;
  const SL = globalThis.SL;
  if(SL && (SL.introActive || !SL.playing)) return false;
  if(p.dead || p.state === "dead" || !m.root.visible) return false;
  if(globalThis.document && globalThis.document.visibilityState === "hidden") return false;
  const last = A.lastAnim(m); if(last == null) return false;
  if(t - last < WAIT) return false;                                     // the game is animating it: nothing to do
  const dt = Math.min(.05, Math.max(0, (t - (W.last || t)) / 1000)) || 1 / 60;
  m.animate(dt, { state: "idle", t: 0, speed: 0, grounded: true, ent: p, __wd: 1 });
  W.fills++; return true;
}
/* ---- controls follow the screen while a scripted camera holds the view ---- */
const VA = { on: false, saved: null, wrote: null, px: 0, pz: 0, moved: false, aligns: 0, restores: 0 };
export const viewStats = VA;
export function viewYaw(cam){                                     // yaw of the follow-camera convention (camera at
  if(!cam || !cam.matrixWorld) return null;                       // target + (sin yaw, ., cos yaw)) that a camera
  try { cam.updateMatrixWorld && cam.updateMatrixWorld(); } catch (e) {}   // looking the way `cam` looks would have
  const m = cam.matrixWorld.elements, bx = m[8], bz = m[10];      // camera local +Z = backwards
  if(!(Math.hypot(bx, bz) > .2)) return null;                     // looking (almost) straight down: keep the old yaw
  return Math.atan2(bx, bz);
}
export function align(){
  const SL = globalThis.SL, g = game(), p = g && g.player, cam = g && g.cam;
  const held = !!(SL && SL.playing && SL.cineActive && SL.cine && !SL.introActive) && globalThis.__slViewAlign !== false;
  if(!cam || !g.camera || !p || !p.pos){ VA.on = false; return false; }
  if(held){
    if(!VA.on){ VA.on = true; VA.saved = cam.yaw; VA.px = p.pos.x; VA.pz = p.pos.z; VA.moved = false; }
    if(Math.hypot(p.pos.x - VA.px, p.pos.z - VA.pz) > 1.5) VA.moved = true;
    const y = viewYaw(g.camera); if(y === null) return false;
    cam.yaw = y; VA.wrote = y; VA.aligns++; return true;
  }
  if(VA.on){ VA.on = false;
    if(!VA.moved && VA.saved !== null && VA.wrote !== null && cam.yaw === VA.wrote){ cam.yaw = VA.saved; VA.restores++; }
    VA.saved = VA.wrote = null; }
  return false;
}

/* ---- Classic: injuries never slow walking or jumping ---- */
export const injMoveOn = () => globalThis.__slInjMoveClassic === true || globalThis.__slOldMove === false;
const IM = { real: null, wrap: null, calls: 0 };
function wrapInj(){
  if(IM.wrap) return;
  IM.wrap = function(p, kind, dt){ const f = IM.real; if(typeof f !== "function") return 1;
    const r = f(p, kind, dt);                                     // always run it: kind 0 is also the injury tick
    IM.calls++; return injMoveOn() ? r : 1; };
  try {
    IM.real = typeof globalThis.__slInjMv === "function" ? globalThis.__slInjMv : null;
    Object.defineProperty(globalThis, "__slInjMv", { configurable: true, enumerable: true,
      get(){ return IM.real ? IM.wrap : undefined; },
      set(v){ IM.real = typeof v === "function" && v !== IM.wrap ? v : (v === IM.wrap ? IM.real : null); } });
  } catch (e) { IM.wrap = null; }
}
export const injStats = IM;

function loop(t){ try { tick(t); } catch (e) {} try { align(); } catch (e) {} W.last = t; W.raf = globalThis.requestAnimationFrame(loop); }

export const API = { version: VERSION, readStyle, setMove, style, opts, menu, n2Off, tick, stats, align, viewYaw, viewStats: VA, injMoveOn, injStats: IM };
export function boot(){
  try {
    const s0 = readStyle();
    if(typeof globalThis.__slOldMove !== "boolean") globalThis.__slOldMove = (s0 === "new2" ? N2_LOCO : s0) === "classic";
    if(typeof globalThis.__slAnimSet !== "string") globalThis.__slAnimSet = s0 === "new2" ? "new2" : "";
    globalThis.__slSetMove = setMove; globalThis.__slMove = API;
    wrapInj();
    if(!W.raf && typeof globalThis.requestAnimationFrame === "function" && globalThis.document) W.raf = globalThis.requestAnimationFrame(loop);
  } catch (e) {}
  return API;
}
