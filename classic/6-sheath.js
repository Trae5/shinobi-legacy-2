// sheath.js (up117) - Shinobi Legacy: Remastered, manual sword sheath / draw.
// One system for "where is my sword": it replaces the old automatic draw-on-attack / sheathe-after-6-s rule of eqm.js
// with a player choice, for the local player and for every other player that sends the new presence field.
//
//   SHEATHED (unarmed state): the blade rests in its saya (eqm.js sheath placement for that model), the body fights with
//     the unarmed move set (punches, kicks, unarmed combos, block), and nothing sword-only fires: no Weapon Mastery arts,
//     awakening or weapon-mastery hit / stat effects, no Kenjutsu skill-tree nodes. The item's own stat bonus is gear and stays.
//   DRAWN (sword state): the right hand reaches to the hilt, the blade leaves the saya with the hand (no teleport) and the
//     body moves into the sword guard; sword attacks, combos, blocks and arts work as before. It stays out until the player
//     sheathes it (no auto-sheathe), and is re-gripped after hand signs / throws.
//
// How it plugs in (no edits to game.js, anim.js, eqm.js or wm.js; those load with the build / version tag):
//   - each player model whose animate chain has eqm.js's wrapper gets one more wrapper (outside eqm, inside anim.js's
//     post pass, which re-wraps itself on top). While the sword is sheathed, the wrapper hides the eqm entries of the
//     controlled blades from the frame (root.userData.eqw / g3.want read through a gate), so eqm.js can't pull the blade
//     out on an attack and anim.js picks the unarmed move set. Drawn, eqm.js runs as before (grip, guard, anti-clip).
//   - the draw gesture is ours (reach to the hilt, take the blade, back to guard); the sheathe gesture is eqm.js's own.
//   - SLWM.hit / SLWM.stat and SLSkills.hit / SLSkills.stat run with no weapon while sheathed (like up105's wrapper, inverse).
//   - Weapon Mastery art / awakening keys are refused while sheathed (this module loads before wm.js, so its capture
//     listener runs first); the art buttons are dimmed.
//   - presence: vx.sw = "d" | "s" through the existing __slInjVx chain (the worker relays vx untouched, no worker change).
//     A remote player without vx.sw (older client) keeps the old automatic behaviour.
// Keys: Semicolon by default, rebindable in Settings > Controls ("Draw / sheathe sword"); touch: the HUD button.
// Nothing here is saved in the game save; the key choice is kept in localStorage (sl_sw117_key).
// Dev / tests: window.SLSheath (API below), window.__slSheathOff = true turns the whole system off (old behaviour).
export const VERSION = "sw117.1";
const W = typeof window !== "undefined" ? window : globalThis;
export const TIMING = { draw: .46, grip: .22, sheathe: .34, sheatheMax: .8, queue: 1.4, spam: .25, flash: .45 };
export const DEFAULT_KEY = "Semicolon";
const ACT = /^(light|heavy|attack|windup)/, BUSY = /^(light|heavy|attack|windup|cast|throw|dodge)/, HANDS = /^(cast|throw)$/;
const now = () => (W.performance && W.performance.now ? W.performance.now() : Date.now()) / 1000;
export const stats = { headFix: 0, blends: 0, frames: 0, models: 0, draws: 0, sheathes: 0, refused: 0, queued: 0, artBlocked: 0, fistCalls: 0, forcedStow: 0, earlyGrip: 0, remoteDraws: 0, remoteSheathes: 0, errors: 0, lastErr: "" };
const CTRL = new WeakMap();           // model -> controller
const L = { drawn: false, queued: null, qAt: 0, last: -9, dead: false, model: null, game: null, flashT: 0, hud: null, hudKey: "", key: null };
const off = () => W.__slSheathOff === true;
function err(e){ stats.errors++; stats.lastErr = String(e && e.message || e); if(W.SL_DEBUG) try { console.warn("sheath", e); } catch (x) {} }

/* ------------------------------------------------------------------ context helpers */
const SLg = () => W.SL || null;
const game = () => { const S = SLg(); return (S && S.game) || W.__SL2game || null; };
const player = () => { const g = game(); return g && g.player || null; };
const ctx = () => { try { return typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { return null; } };
function toast(text, kind = "warn"){ try { const c = ctx(); c && c.bus && c.bus.emit("toast", { text, kind }); } catch (e) {} }
function otherWorld(){ try { const d = W.document; return !!(d && d.body && d.body.classList && d.body.classList.contains("bwOn")); } catch (e) { return false; } }   // the other world: its own blade rules
function srHeld(m){ const s = m && m.userData_sr; return !!(s && s.holder && s.holder.visible); }

/* ------------------------------------------------------------------ the per-model controller */
// controlled = a blade eqm.js draws and sheathes: not a technique's temporary sword, not the spear (it has its own mount).
function controlled(st){ return !!(st && st.sheathG && st.bladeG && !st.temp && !(st.R && st.R.spear)); }
function realEqw(C){ return C.real ? C.real() : (C.model.root.userData || {}).eqw; }
function gate(C){
  const u = C.model.root.userData; if(!u) return;
  if(!C.gated){
    let real = u.eqw;
    Object.defineProperty(u, "eqw", { configurable: true, enumerable: true, get(){ return C.hide ? C.view(real) : real; }, set(v){ real = v; } });
    C.real = () => real; C.gated = true;
  }
  const g3 = u.g3;
  if(g3 && C.g3 !== g3){
    let want = g3.want;
    Object.defineProperty(g3, "want", { configurable: true, enumerable: true, get(){ return C.hide && Array.isArray(want) ? want.filter(id => !C.ids.has(id)) : want; }, set(v){ want = v; } });
    C.g3 = g3;
  }
}
function mkCtrl(model){
  const C = { model, phase: "auto", t: 0, hide: false, hideP: false, ids: new Set(), sts: [], swapped: false, want: null, local: false,
    view(real){ if(!real) return real; let o = null; for(const id in real) if(!this.ids.has(id)){ (o || (o = {}))[id] = real[id]; } return o || undefined; } };
  CTRL.set(model, C); stats.models++; return C;
}
function chainHas(f){ for(let i = 0; f && i < 16; i++){ if(f.__sw117) return true; f = f.__a2inner || f.__sw117inner || null; } return false; }
export function attach(model){
  if(!model || !model.root || typeof model.animate !== "function" || !model.__eqw) return null;   // eqm.js wraps a model when it first gets a blade
  const C = CTRL.get(model) || mkCtrl(model);
  if(chainHas(model.animate)) return C;
  const inner = model.animate;
  const f = function(dt, H){ return frame(C, this, inner, arguments, dt, H); };
  f.__sw117 = 1; f.__sw117inner = inner; model.animate = f; gate(C);
  return C;
}
export const ctrlOf = (model) => (model && CTRL.get(model)) || null;

function stow(st){ // eqm.js's stowNow, for a blade that has to be in its saya right now
  const b = st.bladeG, s = st.sheathG; if(b.parent !== s) s.add(b);
  b.position.set(0, 0, 0); b.quaternion.identity(); b.scale.setScalar(1);
  st.mode = "sheathed"; st.t = 0; st.swap = true; if(st.core) st.core.visible = false;
  if(st.bladeL && st.sheathL){ const l = st.bladeL; if(l.parent !== st.sheathL) st.sheathL.add(l); l.position.set(0, 0, 0); l.quaternion.identity(); l.scale.setScalar(1); }
  stats.forcedStow++;
}
const sstep = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// the grip point of a blade, in the blade's own space (eqm.js holdNow: the grip sits at the hand, e.g * R.hand along the blade)
function gripLocal(st, V){ const e = st.e, R = st.R || {}, f = st.fit || {}, k = f.k2 || 1; return new V(0, e && e.g && R.hand ? -e.g * R.hand / k : 0, 0); }
// a small per-model solve: the right shoulder pitch / roll and elbow that put the hand on the hilt in the saya, for THIS
// body (build, style, sheath placement) and its pose right now. Run once per gesture; a few hundred cheap matrix updates.
function solveReach(C){
  const st = C.sts[0], P = C.model.parts, a = P && P.armR; if(!st || !a || !a.sh || !a.el) return null;
  const V = st.bladeG.position.constructor, f = st.fit || {};
  try {
    C.model.root.updateWorldMatrix(true, true);
    const tgt = st.bladeG.parent === st.sheathG ? st.bladeG.localToWorld(gripLocal(st, V)) : st.sheathG.localToWorld(new V());
    const hp = new V(0, f.handY || -.3, 0), w = new V();
    const to = P.torso && P.torso.isObject3D !== false && P.torso.rotation ? P.torso : null;
    let tOk = false; if(to){ for(let o = a.sh; o; o = o.parent) if(o === to){ tOk = true; break; } for(let o = st.sheathG; o && tOk; o = o.parent) if(o === to) tOk = false; }
    const T0 = tOk ? [to.rotation.y, to.rotation.x] : [0, 0];
    const keep = [a.sh.rotation.x, a.sh.rotation.z, a.el.rotation.x, a.sh.rotation.y, T0[0], T0[1]];
    const set = (q) => { a.sh.rotation.x = q[0]; a.sh.rotation.z = q[1]; a.el.rotation.x = q[2]; a.sh.rotation.y = q[3]; if(tOk){ to.rotation.y = q[4]; to.rotation.x = q[5]; }
      a.el.updateWorldMatrix(true, false); const d = w.copy(hp).applyMatrix4(a.el.matrixWorld).distanceTo(tgt);
      return d + (tOk ? .08 * (Math.abs(q[4] - T0[0]) + Math.abs(q[5] - T0[1])) : 0); };   // a little twist / lean when the arm alone is short
    const R = (st.R && st.R.reach) || [-.55, .95, -1.25], y0 = keep[3];
    let best = [R[0], R[1], R[2], y0, T0[0], T0[1]], bd = set(best);
    for(const seed of [keep, [-.4, .6, -1.6], [-1.2, .4, -1.2], [.2, .9, -1.4], [-2.4, .5, -1.2], [-.6, -.8, -1.4], [-.9, -.3, -.6]]){ const q = seed.length > 3 ? seed : seed.concat([y0, T0[0], T0[1]]); const d = set(q); if(d < bd){ bd = d; best = q.slice(); } }
    const LIM = [[-3.2, 1.2], [-1.6, 2.2], [-2.6, .05], [y0 - 1.2, y0 + 1.2], [T0[0] - .65, T0[0] + .65], [T0[1] - .1, T0[1] + .45]], NJ = tOk ? 6 : 4;
    for(let step = .6; step > .008; step *= .6) for(let it = 0; it < 8; it++){ let moved = false;
      for(let j = 0; j < NJ; j++) for(const sg of [1, -1]){ const q = best.slice(); q[j] = Math.max(LIM[j][0], Math.min(LIM[j][1], q[j] + sg * step)); const d = set(q); if(d < bd - 1e-5){ bd = d; best = q; moved = true; } }
      if(!moved) break; }
    set(best); C.ikD = w.copy(hp).applyMatrix4(a.el.matrixWorld).distanceTo(tgt); if(!tOk) best.length = 4; else C.ikT = to;
    set(keep.concat()); if(tOk){ to.rotation.y = T0[0]; to.rotation.x = T0[1]; } return best;
  } catch (e) { err(e); return null; }
}
function handGap(C){ // hand-to-hilt distance on the pose just made (before anim.js's smoothing)
  const st = C.sts[0], a = C.model.parts && C.model.parts.armR; if(!st || !a || !a.el || st.bladeG.parent !== st.sheathG) return null;
  try { const V = st.bladeG.position.constructor; a.el.updateWorldMatrix(true, false); st.bladeG.updateWorldMatrix(true, false);
    return a.el.localToWorld(new V(0, (st.fit && st.fit.handY) || -.3, 0)).distanceTo(st.bladeG.localToWorld(gripLocal(st, V))); } catch (e) { return null; }
}
function reach(C, w){ // right arm toward the hilt, blended by w (per-model pose from solveReach, eqm.js's REG pose as a fallback)
  const st = C.sts[0], a = C.model.parts && C.model.parts.armR; if(!st || !a || !a.sh || !a.el || w <= 0) return;
  const r = C.ik || (st.R && st.R.reach) || [-.55, .95, -1.25], L2 = (x, y) => x + (y - x) * Math.min(1, w);
  a.sh.rotation.x = L2(a.sh.rotation.x, r[0]); a.sh.rotation.z = L2(a.sh.rotation.z, r[1]); a.el.rotation.x = L2(a.el.rotation.x, r[2]);
  if(r.length > 3) a.sh.rotation.y = L2(a.sh.rotation.y, r[3]);
  const to = C.ikT; if(r.length > 5 && to){ to.rotation.y = L2(to.rotation.y, r[4]); to.rotation.x = L2(to.rotation.x, r[5]); }
}
// no teleport: whenever a blade changes parent (saya <-> hand, by us or by eqm.js), it starts where it was last frame and
// eases into its new place (BL.dur). Matrices at the start of a frame are the last drawn pose (joint rotations are final).
const BL = { dur: .14 };
function snapStart(C){
  for(const st of C.sts){ const b = st.bladeG; if(!b || !b.parent) continue;
    try { b.updateWorldMatrix(true, false); (st.__swW || (st.__swW = b.matrixWorld.clone())).copy(b.matrixWorld); st.__swP = b.parent;
      const P = C.model.parts, el = P && P.armR && P.armR.el, sh = st.sheathG; st.__swPM = st.__swPM || new Map(); st.__swPM.clear();
      for(const o of [el, P && P.armL && P.armL.el, sh]) if(o){ o.updateWorldMatrix(false, false); st.__swPM.set(o, o.matrixWorld.clone()); }   // the parents as last drawn
    } catch (e) { st.__swP = null; } }
}
function blendEnd(C, dt){
  for(const st of C.sts){ const b = st.bladeG; if(!b || !b.parent) continue;
    try {
      if(st.__swP && b.parent !== st.__swP && st.__swW){       // re-parented this frame: remember where it was, in the new parent's space
        let PW = st.__swPM && st.__swPM.get(b.parent); if(!PW){ b.parent.updateWorldMatrix(true, false); PW = b.parent.matrixWorld; }
        const M = PW.clone().invert().multiply(st.__swW), p = b.position.clone(), q = b.quaternion.clone(), sc = b.scale.clone();
        M.decompose(p, q, sc); st.__swB = { p, q, s: sc, t: 0, par: b.parent }; stats.blends++;
      }
      const B = st.__swB;
      if(B){
        if(B.par !== b.parent){ st.__swB = null; continue; }
        B.t += dt; const u = sstep(B.t / BL.dur);
        if(u >= 1){ st.__swB = null; continue; }
        b.position.lerpVectors(B.p, b.position, u); b.quaternion.copy(B.q.clone().slerp(b.quaternion, u)); b.scale.lerpVectors(B.s, b.scale, u);
        if(b.parent === st.sheathG){ b.position.copy(B.p.clone().lerp(new b.position.constructor(0, 0, 0), u)); b.quaternion.copy(B.q.clone().slerp(new b.quaternion.constructor(), u)); b.scale.copy(B.s.clone().lerp(new b.scale.constructor(1, 1, 1), u)); }
      }
    } catch (e) { err(e); st.__swB = null; }
  }
}
function wantOf(C, H){
  if(C.local) return L.drawn;
  const v = H && H.vx; if(v && typeof v.sw === "string") return v.sw === "d";
  return null;                                             // an older client: the old automatic behaviour
}
function anyMode(C, m){ return C.sts.some(st => st.mode === m); }
function recheck(C){ try { const A = W.__slA2; A && A.setInjury && A.setInjury(C.model, {}); } catch (e) {} } // anim.js re-reads the weapon class next frame

function frame(C, self, inner, args, dt, H){
  if(off()) { C.hide = false; C.phase = "auto"; return inner.apply(self, args); }
  let r;
  try {
    stats.frames++;
    dt = Math.max(0, Math.min(.1, +dt || 0));
    const real = realEqw(C); C.ids.clear(); C.sts.length = 0;
    if(real) for(const id in real){ const st = real[id]; if(controlled(st)){ C.ids.add(id); C.sts.push(st); } }
    snapStart(C); clearPick(C);
    const pl = player(); C.local = !!(pl && pl.model === C.model);
    const want = C.sts.length && !srHeld(C.model) && !(C.local && otherWorld()) ? wantOf(C, H) : null;
    if(want === null){ C.hide = false; C.phase = "auto"; if(C.hideP){ C.hideP = false; recheck(C); } return inner.apply(self, args); }
    const s = String(H && H.state || "idle");
    if(C.phase === "auto") C.phase = anyMode(C, "drawn") ? "drawn" : "sheathed";
    // ---- transitions (a gesture always finishes; a new choice waits for it)
    if(C.phase === "sheathed" && want && s !== "dead"){ C.phase = "drawing"; C.t = 0; C.swapped = false; C.dPrev = undefined; C.reachStop = false; C.ik = solveReach(C); C.remoteFlip = !C.local; if(!C.local) stats.remoteDraws++; }
    else if(C.phase === "drawn" && !want){
      C.phase = "sheathing"; C.t = 0; C.ik = solveReach(C); if(!C.local) stats.remoteSheathes++;
      for(const st of C.sts){ if(st.mode === "drawn"){ st.mode = "sheathing"; st.t = 0; st.swap = false; } else if(st.mode !== "sheathed") stow(st); }
    }
    if(C.phase === "drawing"){
      C.t += dt;
      if(!C.swapped){ const d = handGap(C); C.reachStop = d !== null && C.dPrev !== undefined && d > C.dPrev - .003; C.dPrev = d; C.gap = d; }   // the pose as last drawn
      const atHilt = C.t >= TIMING.grip && (C.reachStop || C.t >= TIMING.grip + .2);   // the hand has arrived (stopped closing in)
      if(!C.swapped && (atHilt || ACT.test(s) || s === "block")){ // an attack during the reach takes the blade now
        if(C.t < TIMING.grip) { stats.earlyGrip++; C.t = TIMING.grip; }
        for(const st of C.sts){ st.mode = "drawn"; st.t = 0; st.idle = 0; st.swap = false; }
        C.swapped = true; C.swapT = C.t;
      }
      if(C.swapped && C.t >= C.swapT + (TIMING.draw - TIMING.grip)){ C.phase = "drawn"; }
    }
    if(C.phase === "drawn"){
      for(const st of C.sts){
        st.idle = 0;                                                     // never auto-sheathe
        if(st.mode !== "drawn" && !HANDS.test(s) && s !== "dead"){ C.phase = "drawing"; C.t = 0; C.swapped = false; C.dPrev = undefined; C.reachStop = false; C.ik = solveReach(C); break; } // after signs / a throw / re-equip: reach and grip again
      }
    }
    if(C.phase === "sheathing"){
      C.t += dt;
      if(ACT.test(s) || s === "block"){ for(const st of C.sts) if(st.mode !== "sheathed") stow(st); C.phase = "sheathed"; }   // an unarmed move during the sheathe: the blade goes home now (eased), the move is unarmed
      else for(const st of C.sts){ st.idle = 0; if(st.mode === "drawn"){ st.mode = "sheathing"; st.t = 0; st.swap = false; } }
      if(C.phase === "sheathing" && C.t > TIMING.sheatheMax) for(const st of C.sts) if(st.mode !== "sheathed") stow(st);
    }
    if(C.phase === "sheathed") for(const st of C.sts) if(st.mode !== "sheathed") stow(st);
    C.hide = C.phase === "sheathed" || (C.phase === "drawing" && !C.swapped);
    if(C.hide !== C.hideP){ C.hideP = C.hide; recheck(C); }
    r = inner.apply(self, args);
    blendEnd(C, dt);
    if(C.phase === "drawn" || (C.phase === "drawing" && C.swapped)) clearApply(C);
    C.hide = false;
    // ---- after the frame: the gesture on top of the pose (anim.js's post pass smooths it)
    if(C.phase === "drawing" && !ACT.test(s) && s !== "block"){
      if(!C.swapped) reach(C, sstep(C.t / TIMING.grip));
      else reach(C, 1 - sstep((C.t - C.swapT) / (TIMING.draw - TIMING.grip)));
    }
    if(C.phase === "sheathing" && C.ik){ const st = C.sts[0], k = Math.min(1, (st.mode === "sheathed" ? 1 : st.t / .34)); reach(C, k < .5 ? k * 2 : (1 - k) * 2); }
    if(C.phase === "sheathing" && C.sts.every(st => st.mode === "sheathed")){ C.phase = "sheathed"; C.hide = false; }
    if(C.phase === "drawing" && C.swapped && C.t >= C.swapT + (TIMING.draw - TIMING.grip)) C.phase = "drawn";
    return r;
  } catch (e) {
    err(e); C.hide = false;
    return r !== undefined ? r : inner.apply(self, args);
  }
}

// twin hooks: eqm.js's own anti-clip covers the hips and torso; a hook's curve can still pass through the head (the quick
// draw-cut right after drawing, and the left hook's guard). Swing a hook out of the head box when it is in it.
function headBox(C){
  if(C.hb !== undefined) return C.hb;
  const P = C.model.parts, h = P && P.head; C.hb = null; if(!h || !h.children) return null;
  try { let B = null; for(const c of h.children){ if(!c.isMesh || !c.geometry || (c.userData && c.userData.eqp !== undefined) || /^g3:/.test(c.name || "")) continue;
      c.updateMatrix(); c.geometry.computeBoundingBox(); const bb = c.geometry.boundingBox.clone().applyMatrix4(c.matrix); B = B ? B.union(bb) : bb; }
    C.hb = B; } catch (e) { C.hb = null; }
  return C.hb;
}
function axisPts(g){ // up to ~80 points of a blade's own meshes, in its own space (cached): the hook's curve included
  if(g.__swAx) return g.__swAx; const pts = [], all = [];
  g.updateMatrixWorld(true); const GI = g.matrixWorld.clone().invert();
  g.traverse((o) => { if(o.isMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position) all.push(o); });
  let total = 0; for(const o of all) total += o.geometry.attributes.position.count;
  const every = Math.max(1, Math.floor(total / 80));
  for(const o of all){ const P = o.geometry.attributes.position, M = GI.clone().multiply(o.matrixWorld);
    for(let k = 0; k < P.count; k += every){ const V = g.position.constructor; pts.push(new V().fromBufferAttribute(P, k).applyMatrix4(M)); } }
  return (g.__swAx = pts);
}
const SW8 = [[0, 0]]; for(const r of [.35, .7, 1.05, 1.4, 1.8, 2.3, 2.8]) for(const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]) SW8.push([a * r, b * r]);
// runs at the start of a frame, on the pose as it was last drawn (after anim.js's smoothing), and picks the smallest swing
// that keeps the hook out of the head; clearApply eases it onto this frame's hold. Poses are continuous, so one frame late.
function clearPick(C){
  const hb = headBox(C), h = C.model.parts && C.model.parts.head; if(!hb || !h) return;
  for(const st of C.sts){ if(!(st.R && st.R.twin)) continue;
    for(const g of [st.bladeG, st.bladeL]){ if(!g || !g.parent || g.parent === st.sheathG || g.parent === st.sheathL || !g.__swQ0){ if(g) g.__swC = null; continue; }
      const pts = axisPts(g); if(!pts.length) continue;
      try {
        g.parent.updateWorldMatrix(true, false); h.updateWorldMatrix(true, false);
        const HI = h.matrixWorld.clone().invert(), M = g.matrixWorld.clone(), E = new g.rotation.constructor(), q = g.quaternion.clone(), cq = g.quaternion.clone();
        const hitsWith = (Q) => { M.compose(g.position, Q, g.scale).premultiply(g.parent.matrixWorld).premultiply(HI); let n = 0; for(const p of pts) if(hb.containsPoint(p.clone().applyMatrix4(M))) n++; return n; };
        let pick = null;
        for(const [a, b] of SW8){ E.set(b, a, 0); cq.setFromEuler(E); q.copy(cq).multiply(g.__swQ0); if(!hitsWith(q)){ pick = a || b ? cq.clone() : null; break; } }
        if(pick || !g.__swC || !hitsWith(g.__swQ0)) g.__swC = pick;
      } catch (e) { err(e); g.__swC = null; }
    } }
}
function clearApply(C){
  for(const st of C.sts){ if(!(st.R && st.R.twin)) continue;
    for(const g of [st.bladeG, st.bladeL]){ if(!g) continue;
      g.__swQ0 = (g.__swQ0 || g.quaternion.clone()).copy(g.quaternion);
      const tgt = g.__swC || null, cur = g.__swA || (g.__swA = g.quaternion.clone().identity());
      if(tgt) cur.slerp(tgt, .6); else cur.slerp(g.__swI || (g.__swI = g.quaternion.clone().identity()), .35);
      if(Math.abs(cur.w) < .99999){ g.quaternion.premultiply(cur); stats.headFix++; }
    } }
}

/* ------------------------------------------------------------------ the local player's combat state */
function localCtrl(){ const pl = player(); return pl && pl.model ? CTRL.get(pl.model) || null : null; }
export function hasSword(){ const C = localCtrl(); if(C && C.sts.length) return true;
  try { const pl = player(), u = pl && pl.model && pl.model.root.userData, real = C && C.real ? C.real() : u && u.eqw; if(real) for(const id in real) if(controlled(real[id])) return true; } catch (e) {}
  return false; }
// "sword" while the blade is in the hand (drawn, or a draw that has taken it); "unarmed" otherwise
export function combatState(){
  if(off() || !hasSword()) return "auto";
  const C = localCtrl(); if(!C) return L.drawn ? "sword" : "unarmed";
  if(C.phase === "drawn" || (C.phase === "drawing" && C.swapped)) return "sword";
  if(C.phase === "auto") return L.drawn ? "sword" : "unarmed";
  return "unarmed";
}
export const sheathedNow = () => combatState() === "unarmed";
export const drawn = () => L.drawn;
function blockReason(){
  const S = SLg(), pl = player();
  if(off()) return "off";
  if(!S || !S.playing || !pl) return "not playing";
  if(otherWorld()) return "world";
  if(pl.dead || pl.state === "dead") return "dead";
  if(!hasSword()) return "no sword";
  if(S.menuOpen) return "menu";
  return "";
}
export function setDrawn(v, src = "api"){
  v = !!v; const why = blockReason();
  if(why){ stats.refused++; if(why === "no sword" && src !== "api") toast("Equip a sword first."); return why; }
  if(v === L.drawn && L.queued === null) return "same";
  const pl = player(), t = now();
  if(t - L.last < TIMING.spam && src !== "api"){ stats.refused++; return "busy"; }
  if(BUSY.test(String(pl.state || ""))){ L.queued = v; L.qAt = t; stats.queued++; return "queued"; }   // finish the attack / sign / dodge first
  apply(v); return "ok";
}
export const toggle = (src = "key") => setDrawn(L.queued !== null ? !L.queued : !L.drawn, src);
function apply(v){
  L.queued = null; if(v === L.drawn) return;
  L.drawn = v; L.last = now(); L.flashT = now(); v ? stats.draws++ : stats.sheathes++;
  try { const WM = W.SLWM; if(!v && WM){ const R = WM.runtime; if(R){ R.fin = 0; R.sheathe = 0; } if(R && R.res && R.res.on && typeof WM.endRes === "function") WM.endRes(); } } catch (e) { err(e); }
  restat(); hud(true);
}
function restat(){ try { const pl = player(); pl && typeof pl.refreshStats === "function" && pl.refreshStats(false); } catch (e) { err(e); } }
export function reset(){ L.drawn = false; L.queued = null; }   // respawn, new character, unequip

/* ------------------------------------------------------------------ sword-only systems run unarmed while sheathed */
function asFist(p, fn, self, args){
  if(!p || !sheathedNow()){ return fn.apply(self, args); }
  const pl = player(); if(!pl || pl.profile !== p) return fn.apply(self, args);
  const eq = p.equipment; if(!eq || !eq.weapon) return fn.apply(self, args);
  const w = eq.weapon; eq.weapon = null; stats.fistCalls++;
  try { return fn.apply(self, args); } finally { if(eq.weapon === null) eq.weapon = w; }
}
const profOfGame = (g) => g && g.player && g.player.profile;
function wrapApi(api, name, pick, tag){
  if(!api || typeof api[name] !== "function" || api[name].__sw117) return false;
  const f = api[name], g = function(){ return asFist(pick(arguments), f, this, arguments); };
  g.__sw117 = 1; g.__inner = f; for(const k of Object.keys(f)) if(k.startsWith("__") && !(k in g)) g[k] = f[k]; api[name] = g; return true;
}
function hookApis(){
  const WM = W.SLWM, SK = W.SLSkills;
  if(WM){ wrapApi(WM, "hit", (a) => profOfGame(a[0])); wrapApi(WM, "stat", (a) => a[1]); }
  if(SK){ wrapApi(SK, "hit", (a) => profOfGame(a[0])); wrapApi(SK, "stat", (a) => a[1]); }
}

/* ------------------------------------------------------------------ keys */
const KEY_LS = "sl_sw117_key";
export function key(){ if(L.key) return L.key; let k = null; try { k = W.localStorage && W.localStorage.getItem(KEY_LS); } catch (e) {} return (L.key = k || DEFAULT_KEY); }
export function codeOf(ev){ const c = ev && ev.code || ""; if(!c || /^(Shift|Alt|Control|Meta)/.test(c)) return ""; return (ev.shiftKey ? "Shift+" : "") + c; }
function usedBy(code){
  try { const S = SLg(), k = S && S.settings && S.settings.keys; if(k) for(const [a, c] of Object.entries(k)) if(c === code) return a; } catch (e) {}
  try { const WM = W.SLWM, K = WM && typeof WM.KEYS === "function" ? WM.KEYS() : null; if(K) for(const [a, c] of Object.entries(K)) if(c === code) return "wm:" + a; } catch (e) {}
  return null;
}
export function rebind(code){
  if(!code || code === "Escape") return "cancel";
  const u = usedBy(code); if(u) return "taken:" + u;
  L.key = code; try { W.localStorage && W.localStorage.setItem(KEY_LS, code); } catch (e) {} hud(true); return "ok";
}
const KN = { Semicolon: ";", Quote: "'", Backslash: "\\", Slash: "/", Comma: ",", Period: ".", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backquote: "`", Space: "Space" };
export function keyLabel(code = key()){ const sh = /^Shift\+/.test(code), c = code.replace(/^Shift\+/, ""); const b = KN[c] || c.replace(/^Key/, "").replace(/^Digit/, "").replace(/^Numpad/, "Num "); return (sh ? "Shift+" : "") + b; }
let capture = null;   // Settings: the next key press becomes the binding
function typing(ev){ const t = ev.target, tag = t && t.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!(t && t.isContentEditable); }
export function onKey(ev){
  if(!ev || ev.type !== "keydown") return;
  if(capture){ const c = codeOf(ev); if(!c && ev.code !== "Escape") return; const f = capture; capture = null; ev.preventDefault && ev.preventDefault(); ev.stopImmediatePropagation && ev.stopImmediatePropagation(); f(ev.code === "Escape" ? "Escape" : c); return; }
  if(off() || ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey || typing(ev)) return;
  const S = SLg(); if(!S || !S.playing) return;
  try { if(S.input && S.input.capture) return; } catch (e) {}
  const code = codeOf(ev); if(!code) return;
  if(code === key()){
    if(S.menuOpen || (S.hud && S.hud.dialogOpen)) return;
    ev.preventDefault && ev.preventDefault(); toggle("key"); return;
  }
  // Weapon Mastery arts / awakening are sword abilities: not while the sword is sheathed
  if(sheathedNow()){
    try { const WM = W.SLWM, K = WM && typeof WM.KEYS === "function" ? WM.KEYS() : null;
      if(K) for(const [a, c] of Object.entries(K)) if(c === code && a !== "open"){
        ev.preventDefault && ev.preventDefault(); ev.stopImmediatePropagation && ev.stopImmediatePropagation(); stats.artBlocked++;
        toast("Draw your sword first (" + keyLabel() + ")."); return; }
    } catch (e) { err(e); }
  }
}

/* ------------------------------------------------------------------ presence: vx.sw */
function vxOut(s){ try { if(!off() && s && hasSword() && !otherWorld()) s.sw = (L.queued !== null ? L.queued : L.drawn) ? "d" : "s"; } catch (e) {} }
function hookVx(){
  const prev = W.__slInjVx; if(prev && prev.__up117) return;
  const f = function(s){ try { prev && prev(s); } catch (e) {} vxOut(s); };
  if(prev) for(const k of Object.keys(prev)) if(k.startsWith("__")) f[k] = prev[k];
  f.__up117 = 1; W.__slInjVx = f;
}

/* ------------------------------------------------------------------ HUD */
const ICON = '<svg class="sw117Ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 3.2 9.6 13.1l1.3 1.3 9.9-9.9.2-1.5z" fill="currentColor"/><path d="M7.4 12.6l4 4M6.2 15.6l-2.4 2.4M5 14.4l4.6 4.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg>';
function css(){
  const d = W.document; if(!d || !d.head || (d.getElementById && d.getElementById("sw117Css"))) return;
  const l = d.createElement("link"); l.id = "sw117Css"; l.rel = "stylesheet"; l.href = "sheath.css?v=up117"; d.head.append(l);
}
function hudEl(){
  if(L.hud) return L.hud; const d = W.document; if(!d || !d.body || !d.createElement) return null;
  const el = d.createElement("div"); el.id = "sw117"; el.className = "sw117 sheathed"; el.setAttribute("role", "group"); el.setAttribute("aria-label", "Sword");
  el.innerHTML = '<button type="button" class="sw117Btn" aria-live="polite">' + ICON + '<span class="sw117Act">DRAW SWORD</span><kbd class="sw117Key"></kbd></button><span class="sw117St">SHEATHED</span>';
  const btn = el.querySelector ? el.querySelector(".sw117Btn") : null;
  const tap = (e) => { try { e.preventDefault && e.preventDefault(); e.stopPropagation && e.stopPropagation(); } catch (x) {} toggle("touch"); };
  if(btn){ btn.addEventListener("click", tap); btn.addEventListener("touchstart", tap, { passive: false }); }
  d.body.append(el); L.hud = el; return el;
}
export function hud(force){
  const S = SLg(), show = !!(S && S.playing && !S.menuOpen && !(S.hud && S.hud.dialogOpen) && !off() && !otherWorld() && hasSword() && player() && !player().dead);
  const st = combatState(), wantD = L.queued !== null ? L.queued : L.drawn, moving = (st === "sword") !== wantD;
  const fl = now() - L.flashT < TIMING.flash;
  const k = [show, st, wantD, moving, fl, key()].join("|");
  if(!force && k === L.hudKey) return; L.hudKey = k;            // the DOM is only touched when something changed
  const d = W.document; if(d && d.body && d.body.classList) d.body.classList.toggle("sw117-sheathed", show && st === "unarmed");
  const el = show ? hudEl() : L.hud; if(!el) return;
  el.style.display = show ? "" : "none"; if(!show) return;
  el.className = "sw117 " + (wantD ? "drawn" : "sheathed") + (moving ? " moving" : "") + (fl ? " flash" : "");
  const a = el.querySelector && el.querySelector(".sw117Act"), s = el.querySelector && el.querySelector(".sw117St"), kb = el.querySelector && el.querySelector(".sw117Key");
  if(a) a.textContent = wantD ? "SHEATHE SWORD" : "DRAW SWORD";
  if(s) s.textContent = st === "sword" ? "DRAWN" : "SHEATHED";
  if(kb) kb.textContent = keyLabel();
  const b = el.querySelector && el.querySelector(".sw117Btn"); if(b){ b.setAttribute("aria-pressed", wantD ? "true" : "false"); b.title = (wantD ? "Sheathe sword" : "Draw sword") + " (" + keyLabel() + ")"; }
}

/* ------------------------------------------------------------------ Settings > Controls row */
function settingsRow(){
  const R = W.slSettingsRows; if(!R || typeof R.add !== "function" || R.__sw117) return; R.__sw117 = 1;
  R.add("controls", (o) => {
    try {
      const h = o.h, b = h("button", { type: "button", class: "fsBtn fsKey", "data-action": "sw117" }, keyLabel());
      const msg = (t) => { b.textContent = t; };
      b.onclick = () => { msg("Press a key\u2026"); b.classList && b.classList.add("primary"); capture = (c) => { b.classList && b.classList.remove("primary"); const r = rebind(c); msg(keyLabel()); if(/^taken/.test(r)) toast("That key is already used (" + r.slice(6).replace(/^wm:/, "Weapon Mastery ") + ")."); }; };
      const r = o.row("Draw / sheathe sword", "Click, then press the new key. Esc cancels. On phones, use the sword button on the HUD.", b); if(r) r._enter = () => b.click(); return r;
    } catch (e) { err(e); return null; }
  });
}

/* ------------------------------------------------------------------ main loop */
let lastT = 0;
export function tick(dt){
  if(off()) { hud(); return; }
  const g = game(), pl = g && g.player;
  if(g !== L.game){ L.game = g; reset(); }
  if(pl && pl.model !== L.model){ L.model = pl.model; reset(); }
  if(pl && pl.model) attach(pl.model);
  try { const R = g && g.mp && g.mp.remotes; if(R && typeof R.forEach === "function") R.forEach((rp) => { if(rp && rp.model) attach(rp.model); }); } catch (e) { err(e); }
  if(pl){
    const dead = !!(pl.dead || pl.state === "dead");
    if(dead && !L.dead) reset();                         // a respawn starts sheathed
    L.dead = dead;
    if(!hasSword() && (L.drawn || L.queued !== null)){ const C = localCtrl(); if(!C || !C.sts.length) reset(); }
    if(L.queued !== null){
      if(now() - L.qAt > TIMING.queue) L.queued = null;
      else if(!BUSY.test(String(pl.state || ""))) apply(L.queued);
    }
  }
  hookApis(); hookVx(); settingsRow(); hud();
}
function loop(){
  try { tick(0); } catch (e) { err(e); }
  (W.requestAnimationFrame || ((f) => setTimeout(f, 33)))(loop);
}
export const API = { VERSION, TIMING, DEFAULT_KEY, stats, attach, ctrlOf, hasSword, combatState, sheathedNow, drawn, setDrawn, toggle, reset, key, keyLabel, rebind, onKey, tick, hud, vxOut, codeOf };
export function boot(){
  if(W.SLSheath && W.SLSheath.VERSION === VERSION) return W.SLSheath;
  W.SLSheath = API;
  try { W.addEventListener && W.addEventListener("keydown", onKey, true); } catch (e) {}
  hookVx(); hookApis(); css();
  if(!W.__slSheathNoLoop) loop();
  return API;
}
boot();
