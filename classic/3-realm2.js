// realm2.js (up88) - Shinobi Legacy: Remastered
// 1) Pressing R (Inner Realm key, the touch "Inner Realm" button and the Transform panel entry all go through
//    game.onRealmKey) now makes the character sit cross-legged and meditate for ~1.75 s, with a soft glow in the
//    player's chakra colour (the up84/ux_main Chakra Unleash colour), before the game's own Inner Realm transition.
//    Moving, jumping, attacking, getting hit or stunned, opening a menu or pressing R again cancels it cleanly.
//    No i-frames, no input lock, no camera control: while meditating you are as hittable as standing still.
// 2) Dying in the Shinobi world (PvE or PvP): after the usual 2.6 s down time, instead of going straight to the
//    hospital you first awaken in your inner realm (fade in lying down, get up, caption), then fade out and the
//    game's own respawnPlayer() runs exactly as before (same hospital, HP restore, ryo penalty, timers, events).
//    Skippable (any key / tap) after 1 s, hard timeout 12 s, never touches the player entity, so other players
//    keep seeing you down and then respawning exactly as now. Soul Society / Bleach never reaches the hook.
// game.js hooks (2): window.__SLr2key(enter) inside game.onRealmKey, window.__SLr2down(game) before the
// respawnPlayer() call of the down timer. Off: window.__slRealm2 = false or localStorage slRealm2 = "0"
// (slRealm2Med = "0" / slRealm2Wake = "0" turn off one part). Writes nothing to the save.
const W = globalThis;
export const VER = "up88";
export const CFG = {
  med: { dur: 1.75, blendIn: 0.4, blendOut: 0.25, moveTol: 0.3, speedTol: 0.6, sit: 0.012 },
  wake: { fadeOut: 0.45, fadeIn: 0.6, lie: 0.7, kneel: 1.0, stand: 0.8, hold: 1.5, fadeEnd: 0.55, skipAfter: 1.0, skipFade: 0.35, after: 0.6, max: 12 },
  charZ: 1.1,
};
const BUSY = new Set(["attack", "light", "heavy", "cast", "throw", "dodge", "block", "hurt", "stunned", "dead", "jump", "fall", "air"]);
const BEASTS = { onetail: "Shukaku", twotails: "Matatabi", threetails: "Isobu", fourtails: "Son Goku", fivetails: "Kokuo", sixtails: "Saiken", seventails: "Chomei", eighttails: "Gyuki", ninetails: "Kurama", tentails: "the Ten-Tails" };
export const S = { booted: false, med: null, aw: null, block: null, post: null, R: null, rd: null, raf: 0, lastT: 0, ux: null, bx: null, c: null, cT: 0, test: false, stats: { med: 0, medDone: 0, medCancel: {}, wake: 0, wakeDone: 0, wakeSkip: 0, wakeAbort: {}, timeouts: 0 } };

/* ---------------------------------------------------------------- helpers */
const now = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());
const ls = (k) => { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } };
export const off = () => W.__slRealm2 === false || ls("slRealm2") === "0";
export const medOff = () => off() || ls("slRealm2Med") === "0";
export const wakeOff = () => off() || ls("slRealm2Wake") === "0";
const SL = () => W.SL || null;
export function ctx() { const t = now(); if (!S.c || t - S.cT > 2000) { try { S.c = W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { S.c = null; } S.cT = t; } return S.c; }
const T3 = () => { const c = ctx(); return c && c.T3; };
const cl01 = (x) => (x > 0 ? (x < 1 ? x : 1) : 0);
const ease = (x) => { x = cl01(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
function toast(text, kind = "warn") { try { const c = ctx(); c && c.bus && c.bus.emit("toast", { text, kind, quiet: true }); } catch (e) {} }
function sfx(n) { try { const c = ctx(), v = c && c.sfx; v && typeof v[n] === "function" && v[n](); } catch (e) {} }
const doc = () => (typeof document !== "undefined" ? document : null);
function el(tag, attrs, text) { const d = doc(); if (!d) return null; const e = d.createElement(tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; return e; }
function hexStr(c) { if (typeof c === "number") return c; const s = String(c || "").replace("#", ""); const n = parseInt(s.length === 3 ? s.split("").map((x) => x + x).join("") : s, 16); return isFinite(n) ? n : 0x3fa4ff; }
function mix(a, b, t) { const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255; return (Math.round(lerp(ar, br, t)) << 16) | (Math.round(lerp(ag, bg, t)) << 8) | Math.round(lerp(ab, bb, t)); }

/* chakra colour: the same resolution as up84/ux_main (profile.ux75.ck -> colourOf(id), default Chakra Blue) */
export function chakraOf(p) {
  let c1 = 0x3fa4ff, c2 = 0xbfe4ff, size = 1;
  try { const U = S.ux, id = p && p.ux75 && typeof p.ux75 === "object" ? p.ux75.ck || "" : ""; if (U && U.colourOf) { const c = U.colourOf(id); if (c) { c1 = hexStr(c.c1); c2 = hexStr(c.c2 || c.c1); } } } catch (e) {}
  try { const U = S.ux, pl = SL() && SL().game && SL().game.player; if (U && U.sizeOf && pl) size = U.sizeOf(pl.maxChakra); } catch (e) {}
  return { c1, c2, size: size > 0 && isFinite(size) ? size : 1 };
}
export function beastOf(p) { const b = p && p.powers && p.powers.beast; if (b && globalThis.BEAST173 && globalThis.BEAST173.isLost(p)) return null; /* up173: a former vessel */ return b && BEASTS[b] ? b : null; }
function beastCol(b) { try { const st = S.bx && S.bx.STYLE && S.bx.STYLE[b]; if (st && st.pal) return st.pal[0]; } catch (e) {} return 0xff6a10; }

/* ---------------------------------------------------------------- meditation pose (anim.js-compatible: written after the animator) */
const DOWN = () => { const T = T3(); return T ? new T.Vector3(0, -1, 0) : null; };
function dirV(x, y, z) { const T = T3(); return new T.Vector3(x, y, z).normalize(); }
// targets in the parent joint's frame (character faces +z, left side = -x); measured on the real rig (up88/test/pose_preview.png)
function medTargets(m) {
  if (m.__r2t) return m.__r2t;
  const T = T3(), d = DOWN(), out = {};
  for (const s of [-1, 1]) {
    const k = s < 0 ? "L" : "R";
    const qHp = new T.Quaternion().setFromUnitVectors(d, dirV(s * 0.62, -0.1, 0.78));
    const shin = dirV(-s * 0.93, -0.05 + (s < 0 ? -0.04 : 0.04), -0.36).applyQuaternion(qHp.clone().invert());
    const qKn = new T.Quaternion().setFromUnitVectors(d, shin.normalize());
    const qSh = new T.Quaternion().setFromUnitVectors(d, dirV(s * 0.28, -0.88, 0.38));
    const fa = dirV(-s * 0.72, -0.2, 0.66).applyQuaternion(qSh.clone().invert());
    const qEl = new T.Quaternion().setFromUnitVectors(d, fa.normalize());
    out[k] = { qHp, qKn, qSh, qEl };
  }
  m.__r2t = out; return out;
}
const legs = (p) => [[p.legL, "L"], [p.legR, "R"]];
const arms = (p) => [[p.armL, "L"], [p.armR, "R"]];
function cleanAxes(p) {   // axes the game's animators never write (kept at rest 0); our quaternions leave values there
  for (const [L] of legs(p)) { if (L && L.hp) L.hp.rotation.y = 0; if (L && L.kn) { L.kn.rotation.y = 0; L.kn.rotation.z = 0; } }
  for (const [A] of arms(p)) { if (A && A.el) A.el.rotation.y = 0; }
}
function rigOk(m) { const p = m && m.parts; return !!(p && p.legL && p.legR && p.armL && p.armR && p.legL.hp && p.legL.kn && p.legR.hp && p.legR.kn && p.armL.sh && p.armL.el && p.armR.sh && p.armR.el && p.torso && p.head && m.body); }
// how far to lower the body so the folded legs rest on the ground (measured once per model with the full pose)
function sitDrop(m) {
  if (typeof m.__r2drop === "number") return m.__r2drop;
  const T = T3(), p = m.parts, b = m.body, J = [p.legL.hp, p.legL.kn, p.legR.hp, p.legR.kn, p.armL.sh, p.armL.el, p.armR.sh, p.armR.el];
  const save = J.map((j) => j.quaternion.clone()), by = b.position.y, bx = b.rotation.x, bz = b.rotation.z;
  let drop = -0.7;
  try {
    b.position.y = 0; b.rotation.x = 0; b.rotation.z = 0; applyPose(m, 1, true);
    m.root.updateMatrixWorld(true);
    const ry = m.root.getWorldPosition(new T.Vector3()).y, sy = m.root.getWorldScale ? m.root.getWorldScale(new T.Vector3()).y || 1 : 1;
    let lo = Infinity; const v = new T.Vector3();
    for (const leg of [p.legL.hp, p.legR.hp]) leg.traverse((o) => {
      if (!o.isMesh || !o.geometry || o.visible === false) return; const P = o.geometry.attributes && o.geometry.attributes.position; if (!P) return;
      const step = Math.max(1, Math.floor(P.count / 200));
      for (let i = 0; i < P.count; i += step) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (v.y < lo) lo = v.y; }
    });
    if (isFinite(lo)) drop = -((lo - ry) / sy) + CFG.med.sit;
  } catch (e) {}
  J.forEach((j, i) => j.quaternion.copy(save[i])); b.position.y = by; b.rotation.x = bx; b.rotation.z = bz;
  if (!(drop < 0 && drop > -1.6)) drop = -0.7;
  m.__r2drop = drop; return drop;
}
export function applyPose(m, w, raw) {
  if (!(w > 0) || !rigOk(m)) return;
  const p = m.parts, b = m.body, tg = medTargets(m);
  if (!raw) cleanAxes(p);
  for (const [L, k] of legs(p)) { L.hp.quaternion.slerp(tg[k].qHp, w); L.kn.quaternion.slerp(tg[k].qKn, w); }
  for (const [A, k] of arms(p)) { A.sh.quaternion.slerp(tg[k].qSh, w); A.el.quaternion.slerp(tg[k].qEl, w); }
  if (raw) return;
  const br = Math.sin(now() / 1000 * 1.6) * 0.012;
  b.position.y = lerp(b.position.y, sitDrop(m), w); b.rotation.x = lerp(b.rotation.x, 0, w); b.rotation.z = lerp(b.rotation.z, 0, w);
  if (p.hips) p.hips.rotation.y = lerp(p.hips.rotation.y, 0, w);
  p.torso.rotation.x = lerp(p.torso.rotation.x, 0.04 + br, w); p.torso.rotation.y = lerp(p.torso.rotation.y, 0, w); p.torso.rotation.z = lerp(p.torso.rotation.z, 0, w);
  p.head.rotation.x = lerp(p.head.rotation.x, 0.14 - br, w); p.head.rotation.y = lerp(p.head.rotation.y, 0, w);
}
function wrapAnimate(m) {
  if (!m || typeof m.animate !== "function") return false;
  if (m.__r2fn && m.animate === m.__r2fn) return true;
  const orig = m.animate;
  const fn = function () { const r = orig.apply(this, arguments); try { const M = S.med; if (M && M.model === m && M.w > 0) applyPose(m, M.w); } catch (e) {} return r; };
  fn.__r2orig = orig; m.__r2fn = fn; m.animate = fn; return true;
}
function unwrapAnimate(m) {
  if (!m) return;
  try { if (m.__r2fn && m.animate === m.__r2fn) m.animate = m.__r2fn.__r2orig; } catch (e) {}
  try { if (rigOk(m)) cleanAxes(m.parts); } catch (e) {}
}

/* ---------------------------------------------------------------- meditation glow (chakra colour) */
let MED_FX = null;
function medFx(g) {
  const T = T3(), c = ctx(); if (!T || !c) return null;
  if (!MED_FX) {
    const tex = c.softDot ? c.softDot() : null, add = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
    const G = new T.Group(); G.name = "r2MedFx";
    const aura = new T.Sprite(new T.SpriteMaterial({ map: tex, color: 0x3fa4ff, opacity: 0, ...add })); aura.position.y = 0.7; G.add(aura);
    const core = new T.Sprite(new T.SpriteMaterial({ map: tex, color: 0xbfe4ff, opacity: 0, ...add })); core.position.y = 0.55; G.add(core);
    const rm = new T.MeshBasicMaterial({ color: 0x3fa4ff, opacity: 0, side: T.DoubleSide, ...add });
    const ring = new T.Mesh(new T.RingGeometry(0.62, 0.78, 40), rm); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; G.add(ring);
    const pulse = new T.Mesh(new T.RingGeometry(0.9, 0.97, 40), rm.clone()); pulse.rotation.x = -Math.PI / 2; pulse.position.y = 0.04; G.add(pulse);
    const mm = new T.SpriteMaterial({ map: tex, color: 0xbfe4ff, opacity: 0, ...add }), motes = [];
    for (let i = 0; i < 10; i++) { const s = new T.Sprite(mm); s.scale.setScalar(0.12); s.userData.a = (i / 10) * Math.PI * 2; s.userData.o = (i * 0.37) % 1; G.add(s); motes.push(s); }
    MED_FX = { G, aura, core, ring, pulse, motes, mm };
  }
  return MED_FX;
}
function fxShow(F, g, col) {
  if (!F) return;
  F.aura.material.color.setHex(col.c1); F.core.material.color.setHex(col.c2); F.ring.material.color.setHex(col.c1); F.pulse.material.color.setHex(col.c2); F.mm.color.setHex(col.c2);
  const sz = 0.75 + 0.25 * col.size; F.G.scale.setScalar(sz); F.G.userData.sz = sz;
  if (g && g.scene && F.G.parent !== g.scene) { if (F.G.parent) F.G.parent.remove(F.G); g.scene.add(F.G); }
  F.G.visible = true;
}
function fxUpdate(F, pos, k, t) {
  if (!F) return;
  F.G.position.set(pos.x, pos.y, pos.z);
  const fl = 0.9 + 0.1 * Math.sin(t * 9) * Math.sin(t * 3.7);
  F.aura.scale.setScalar(1.6 + 1.1 * k); F.aura.material.opacity = (0.08 + 0.34 * k) * fl;
  F.core.scale.setScalar(0.8 + 0.5 * k); F.core.material.opacity = (0.05 + 0.3 * k) * fl;
  F.ring.material.opacity = 0.12 + 0.45 * k;
  const pp = (t * 0.9) % 1; F.pulse.scale.setScalar(0.6 + pp * 1.2); F.pulse.material.opacity = (1 - pp) * 0.35 * k;
  for (const s of F.motes) { const u = (s.userData.o + t * 0.45) % 1, a = s.userData.a + t * 0.6; s.position.set(Math.cos(a) * (0.75 - u * 0.35), 0.1 + u * 1.7, Math.sin(a) * (0.75 - u * 0.35)); }
  F.mm.opacity = 0.55 * k;
}
function fxHide(F) { if (!F) return; F.G.visible = false; if (F.G.parent) F.G.parent.remove(F.G); }

/* ---------------------------------------------------------------- meditation: start / tick / end */
let HINT = null;
function hint(text) {
  const d = doc(); if (!d) return; css();
  if (!HINT) { HINT = el("div", { id: "r2Hint" }); (d.querySelector("#ui") || d.body).appendChild(HINT); }
  if (text) { HINT.textContent = text; HINT.classList.add("on"); } else HINT.classList.remove("on");
}
export function keyHook(enter) {
  if (medOff()) return false;
  if (S.aw) return true;                                           // awakening after a death: R does nothing
  if (S.med) { if (!S.med.out) endMed("again"); return true; }     // pressing R again stops meditating
  const s = SL(), g = s && s.game, pl = g && g.player, p = s && s.profile;
  if (!s || !g || !pl || !p || pl.dead || s.realmOpen || (s.realm && s.realm.active)) return false;
  if (!beastOf(p)) return false;                                   // the game's own "No tailed beast is sealed inside you"
  if (!rigOk(pl.model)) return false;                              // unknown rig: old instant entry
  if (pl.grounded === false || pl.stunT > 0 || BUSY.has(pl.state) || (+pl.speedNow || 0) > CFG.med.speedTol) { toast("Stand still to meditate"); return true; }
  return startMed(enter, g, pl, p);
}
function startMed(enter, g, pl, p) {
  const col = chakraOf(p);
  S.med = { enter, g, pl, model: pl.model, t: 0, w: 0, out: false, outT: 0, x0: pl.pos.x, z0: pl.pos.z, hp0: pl.hp, inv0: pl.invulnT || 0, col, fx: null };
  S.stats.med++;
  if (!wrapAnimate(pl.model)) { S.med = null; return false; }
  try { S.med.fx = medFx(g); fxShow(S.med.fx, g, col); fxUpdate(S.med.fx, pl.pos, 0, 0); } catch (e) { S.med.fx = null; }
  hint(SL() && SL().isTouch ? "Meditating… tap Inner Realm again or move to stop" : "Meditating… move or press R to stop");
  loop(); return true;
}
function medBroken(M) {
  const s = SL(), g = s && s.game, pl = M.pl;
  if (!s || g !== M.g || !g || g.player !== pl || !pl) return "gone";
  if (pl.dead) return "dead";
  if (!s.playing || s.menuOpen || s.cineActive || s.introActive || s.realmOpen || (s.inside && s.inside.active) || (s.bw && s.bw.active)) return "busy";
  if ((+pl.hp || 0) < (+M.hp0 || 0) - 0.01) return "hit";
  if (pl.stunT > 0 || pl.state === "hurt" || pl.state === "stunned") return "hit";
  if (pl.grounded === false) return "moved";
  if (Math.hypot(pl.pos.x - M.x0, pl.pos.z - M.z0) > CFG.med.moveTol || (+pl.speedNow || 0) > CFG.med.speedTol) return "moved";
  if (BUSY.has(pl.state)) return "moved";
  if (pl.model !== M.model) return "gone";
  if (pl.hp > M.hp0) M.hp0 = pl.hp;          // healing doesn't break focus
  return "";
}
export function endMed(why) {
  const M = S.med; if (!M || M.out) return;
  S.stats.medCancel[why] = (S.stats.medCancel[why] || 0) + 1;
  M.out = true; M.outT = 0; M.w0 = M.w; M.why = why; hint("");
  if (why === "hit") toast("Your focus breaks");
  if (why === "dead" || why === "gone") finishMedNow();
}
function finishMedNow() { const M = S.med; if (!M) return; fxHide(M.fx); unwrapAnimate(M.model); hint(""); S.med = null; }
function tickMed(dt) {
  const M = S.med; if (!M) return;
  if (M.out) { M.outT += dt; M.w = Math.max(0, 1 - M.outT / CFG.med.blendOut) * (M.w0 || 0); fxUpdate(M.fx, M.pl.pos, M.w * 0.6, M.t); if (M.w <= 0) finishMedNow(); return; }
  const why = medBroken(M); if (why) { endMed(why); return; }
  M.t += dt; M.w = ease(M.t / CFG.med.blendIn);
  try { fxUpdate(M.fx, M.pl.pos, ease(M.t / CFG.med.dur), M.t); } catch (e) {}
  if (M.t >= CFG.med.dur) {
    S.stats.medDone++; const enter = M.enter; finishMedNow();
    try { enter && enter(); } catch (e) {}
  }
}

/* ---------------------------------------------------------------- the inner realm you awaken in */
const POSE_CH = {
  bx: (m) => [m.body.rotation, "x"], bpy: (m) => [m.body.position, "y"],
  Lsx: (m) => [m.parts.armL.sh.rotation, "x"], Lsz: (m) => [m.parts.armL.sh.rotation, "z"], Rsx: (m) => [m.parts.armR.sh.rotation, "x"], Rsz: (m) => [m.parts.armR.sh.rotation, "z"],
  Lex: (m) => [m.parts.armL.el.rotation, "x"], Rex: (m) => [m.parts.armR.el.rotation, "x"],
  Llx: (m) => [m.parts.legL.hp.rotation, "x"], Lkx: (m) => [m.parts.legL.kn.rotation, "x"], Rlx: (m) => [m.parts.legR.hp.rotation, "x"], Rkx: (m) => [m.parts.legR.kn.rotation, "x"],
  trx: (m) => [m.parts.torso.rotation, "x"], hdx: (m) => [m.parts.head.rotation, "x"],
};
export const POSES = {
  lie: { bx: -1.45, bpy: 0.18, Lsx: -0.2, Rsx: -0.2, Lsz: -0.9, Rsz: 0.9, Llx: -0.2, Lkx: 0.4, Rlx: -0.1, Rkx: 0.2, hdx: 0.25, trx: 0 },
  kneel: { bx: 0, bpy: -0.4, Llx: -1.45, Lkx: 1.5, Rlx: 0.1, Rkx: 1.6, trx: 0.25, hdx: 0.1, Lsx: -0.4, Lex: -0.7, Rsx: -0.15 },
};
function restOf(m) {
  if (m.__r2rest) return m.__r2rest; const r = {};
  for (const k in POSE_CH) { try { const [o, a] = POSE_CH[k](m); r[k] = o[a]; } catch (e) {} }
  m.__r2rest = r; return r;
}
export function setPose(m, A, B, k) {   // blend pose A -> B (null = rest) by k
  if (!rigOk(m)) return; const R = restOf(m);
  for (const n in POSE_CH) { const a = A && n in A ? A[n] : R[n], b = B && n in B ? B[n] : R[n]; if (a === undefined || b === undefined) continue; const [o, ax] = POSE_CH[n](m); o[ax] = lerp(a, b, k); }
}
function findLights(scene) { const out = []; try { scene.traverse((o) => { if (o.isHemisphereLight || o.isDirectionalLight || o.isAmbientLight) out.push(o); }); } catch (e) {} return out; }
export function buildRealm(g) {
  const T = T3(), c = ctx(); if (!T || !c || !g || !g.scene || !g.camera) return null;
  if (S.R && S.R.ok) return S.R;
  const Scene = g.scene.constructor, scene = new Scene(), tex = c.softDot ? c.softDot() : null;
  const add = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
  scene.background = new T.Color(0x05070d); scene.fog = new T.Fog(0x05070d, 9, 44);
  const floor = new T.Mesh(new T.CircleGeometry(60, 48), new T.MeshBasicMaterial({ color: 0x070b14 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const sheen = new T.Mesh(new T.CircleGeometry(9, 40), new T.MeshBasicMaterial({ color: 0x3fa4ff, opacity: 0.08, ...add })); sheen.rotation.x = -Math.PI / 2; sheen.position.y = 0.01; scene.add(sheen);
  const ripples = [];
  for (let i = 0; i < 3; i++) { const r = new T.Mesh(new T.RingGeometry(0.97, 1, 64), new T.MeshBasicMaterial({ color: 0x9fd0ff, opacity: 0, side: T.DoubleSide, ...add })); r.rotation.x = -Math.PI / 2; r.position.y = 0.02; r.userData.o = i / 3; scene.add(r); ripples.push(r); }
  const glow = new T.Sprite(new T.SpriteMaterial({ map: tex, color: 0x3fa4ff, opacity: 0.4, ...add })); glow.scale.setScalar(5); glow.position.set(0, 1.2, CFG.charZ - 0.6); scene.add(glow);
  const mm = new T.SpriteMaterial({ map: tex, color: 0xbfe4ff, opacity: 0.7, ...add }), motes = [];
  for (let i = 0; i < 26; i++) { const s = new T.Sprite(mm), a = i * 2.39996, r = 3 + (i * 7.31) % 13; s.position.set(Math.cos(a) * r, (i * 1.7) % 6, Math.sin(a) * r - 4); s.scale.setScalar(0.1 + (i % 4) * 0.05); s.userData.y0 = s.position.y; s.userData.p = i; scene.add(s); motes.push(s); }
  const eyes = new T.Group(), em = new T.SpriteMaterial({ map: tex, color: 0xff6a10, opacity: 0, ...add });
  for (const x of [-1.3, 1.3]) { const e = new T.Sprite(em); e.scale.set(1.6, 0.55, 1); e.position.set(x, 6, -24); eyes.add(e); }
  const haze = new T.Sprite(new T.SpriteMaterial({ map: tex, color: 0xff6a10, opacity: 0, ...add })); haze.scale.setScalar(26); haze.position.set(0, 6, -27); eyes.add(haze); scene.add(eyes);
  const cam = g.camera.clone(); cam.fov = 48; cam.near = 0.1; cam.far = 120;
  S.R = { ok: true, scene, floor, sheen, ripples, glow, motes, mm, eyes, em, haze, cam, lights: [], char: null, sig: "" };
  return S.R;
}
function refreshRealm(R, g, p) {
  const T = T3(), c = ctx(), col = chakraOf(p), beast = beastOf(p);
  R.floor.material.color.setHex(mix(0x05070c, col.c1, 0.07)); R.scene.background.setHex(mix(0x04050a, col.c1, 0.05)); R.scene.fog.color.setHex(R.scene.background.getHex());
  R.sheen.material.color.setHex(col.c1); R.glow.material.color.setHex(col.c1); R.mm.color.setHex(col.c2);
  for (const r of R.ripples) r.material.color.setHex(col.c2);
  R.eyes.visible = !!beast; if (beast) { const bc = beastCol(beast); R.em.color.setHex(bc); R.haze.material.color.setHex(bc); }
  // lights: copies of the world's own (no new light types needed), recoloured
  for (const l of R.lights) R.scene.remove(l); R.lights = [];
  for (const l of findLights(g.scene).slice(0, 3)) { try { const k = l.clone(); k.castShadow = false; if (k.isHemisphereLight) { k.color.setHex(mix(0xffffff, col.c2, 0.35)); k.groundColor && k.groundColor.setHex(mix(0x101420, col.c1, 0.3)); k.intensity = Math.max(0.8, Math.min(1.4, l.intensity)); } else if (k.isDirectionalLight) { k.color.setHex(mix(0xffffff, col.c1, 0.25)); k.position.set(-3, 8, 6); k.intensity = Math.min(1.2, l.intensity || 1); } R.scene.add(k); R.lights.push(k); } catch (e) {} }
  // the player's own look, rebuilt only when it changed
  const ap = p.appearance || {}, sig = JSON.stringify([ap, p.village, p.rogue, p.clan]);
  if (!R.char || R.sig !== sig) {
    if (R.char) R.scene.remove(R.char.root);
    R.char = null; R.sig = sig;
    try {
      const clan = c.CLANS && c.CLANS[p.clan], m = c.buildCharacter({ ...ap, village: p.village, rogue: p.rogue ? 1 : 0, clanCol: clan && clan.color }, { outline: false });
      if (m && m.root) { m.parts && m.parts.blob && (m.parts.blob.visible = false); m.parts && m.parts.kunai && (m.parts.kunai.visible = false); R.scene.add(m.root); R.char = m; restOf(m); }
    } catch (e) { R.char = null; }
  }
  if (R.char) { R.char.root.position.set(0, 0, CFG.charZ); R.char.root.rotation.y = 0; }
  return { col, beast };
}
function updateRealm(R, a, dt) {
  const t = a.t, u = a.t - CFG.wake.fadeOut, W2 = CFG.wake, k1 = W2.lie, k2 = k1 + W2.kneel, k3 = k2 + W2.stand;
  if (R.char) {
    if (u < k1) setPose(R.char, POSES.lie, POSES.lie, 0);
    else if (u < k2) setPose(R.char, POSES.lie, POSES.kneel, ease((u - k1) / W2.kneel));
    else if (u < k3) setPose(R.char, POSES.kneel, null, ease((u - k2) / W2.stand));
    else { setPose(R.char, null, null, 0); const br = Math.sin(t * 1.8) * 0.02; R.char.parts.torso.rotation.x += br; R.char.parts.head.rotation.x -= br * 0.5; }
  }
  const s = ease(u / (k3 + 0.6)), tz = lerp(CFG.charZ - 0.9, CFG.charZ, s), ty = lerp(0.3, 0.95, s);
  const ang = 0.55 - u * 0.05, dist = lerp(3.3, 3.9, s), h = lerp(3.4, 1.55, s);
  R.cam.position.set(Math.sin(ang) * dist, h, tz + Math.cos(ang) * dist); R.cam.lookAt(0, ty, tz);
  const asp = (W.innerWidth || 16) / (W.innerHeight || 9); if (Math.abs(R.cam.aspect - asp) > 1e-3) { R.cam.aspect = asp; R.cam.updateProjectionMatrix(); }
  for (const r of R.ripples) { const q = (r.userData.o + t * 0.22) % 1; r.scale.setScalar(0.6 + q * 7); r.position.set(0, 0.02, CFG.charZ); r.material.opacity = (1 - q) * 0.32; }
  for (const m of R.motes) m.position.y = m.userData.y0 + ((t * 0.25 + m.userData.p * 0.13) % 1) * 2;
  R.glow.material.opacity = 0.25 + 0.12 * Math.sin(t * 2.1);
  if (R.eyes.visible) { const bl = Math.abs(Math.sin(t * 0.9)) > 0.06 ? 1 : 0.15; R.em.opacity = ease((u - 1.2) / 1.2) * 0.85 * bl; R.haze.material.opacity = ease(u / 2) * 0.09; }
}

/* ---------------------------------------------------------------- awakening: overlay, render, skip */
let OV = null;
function overlay() {
  const d = doc(); if (!d) return null; css();
  if (!OV) {
    const root = el("div", { id: "r2Wake", role: "dialog", "aria-label": "Inner realm" }), fade = el("div", { class: "r2Fade" }), cap = el("div", { class: "r2Cap" }), sub = el("div", { class: "r2Sub" }), skip = el("div", { class: "r2Skip" });
    root.append(fade, cap, sub, skip); d.body.appendChild(root);
    root.addEventListener("pointerdown", (e) => { if (S.aw) { e.preventDefault(); e.stopPropagation(); trySkip(); } });
    OV = { root, fade, cap, sub, skip };
  }
  return OV;
}
function ovSet(a, k) { if (!OV) return; OV.fade.style.opacity = String(cl01(k)); }
function installRender(g) {
  if (S.rd && S.rd.g === g) return;
  const own = Object.prototype.hasOwnProperty.call(g, "render"), prev = own ? g.render : undefined, base = g.render;
  const fn = function () {
    const a = S.aw;
    if (a && a.inRealm && !a.done && a.g === this && S.R && S.R.ok) { try { this.renderer.render(S.R.scene, S.R.cam); return; } catch (e) { a.err = (a.err || 0) + 1; if (a.err > 3) abortWake("render"); } }
    return base.apply(this, arguments);
  };
  fn.__r2 = 1; g.render = fn; S.rd = { g, fn, own, prev };
}
function uninstallRender() {
  const r = S.rd; if (!r) return; S.rd = null;
  try { if (r.g.render === r.fn) { if (r.own) r.g.render = r.prev; else delete r.g.render; } } catch (e) {}
}
function uiHidden(on) { const d = doc(); if (d && d.body) d.body.classList.toggle("r2Awake", !!on); }
export function downHook(g) {
  if (wakeOff()) { if (S.aw) abortWake("off"); return false; }
  const s = SL(); if (!s || !g || s.game !== g) { if (S.aw) abortWake("gone"); return false; }
  const a = S.aw;
  if (a) {
    if (a.g !== g || !g.player || g.player !== a.pl) { abortWake("gone"); return false; }
    if (a.done) { finishWake(); return false; }                     // -> the game's own respawnPlayer() runs now
    if (now() - a.t0 > CFG.wake.max * 1000) { S.stats.timeouts++; abortWake("timeout"); return false; }
    return true;
  }
  const pl = g.player, p = s.profile;
  if (S.block && (S.block.pl !== pl || !S.block.pl.dead)) S.block = null;
  if (!pl || !pl.dead || !p || (s.bw && s.bw.active) || S.block) return false;   // after an abort this death takes the old path
  return startWake(g, pl, p);
}
function startWake(g, pl, p) {
  const T = T3(); if (!T) return false;
  let R = null; try { R = buildRealm(g); } catch (e) { R = null; } if (!R) return false;
  let info; try { info = refreshRealm(R, g, p); } catch (e) { return false; }
  if (S.med) finishMedNow();
  const o = overlay();
  S.aw = { g, pl, p, t: 0, t0: now(), inRealm: false, done: false, skipAt: -1, info, err: 0 };
  S.stats.wake++;
  if (o) {
    const nm = info.beast ? BEASTS[info.beast] : "";
    o.cap.textContent = "You awaken in your inner realm…"; o.sub.textContent = nm ? nm + " watches from the dark." : "Your chakra steadies. The body will follow.";
    o.skip.textContent = SL() && SL().isTouch ? "Tap to skip" : "Press any key to skip";
    o.root.classList.add("on"); o.root.classList.remove("cap", "skp", "post"); ovSet(S.aw, 0);
  }
  loop(); return true;
}
export function trySkip() { const a = S.aw; if (!a || a.done || a.skipAt >= 0 || a.t < CFG.wake.skipAfter) return false; a.skipAt = a.t; a.skipFrom = OV ? +OV.fade.style.opacity || 0 : 0; S.stats.wakeSkip++; return true; }
function onKey(ev) {
  try {
    if (!S.aw) return;
    if (ev.repeat) return;
    if (/^(Shift|Control|Alt|Meta)/.test(ev.code || "")) return;
    ev.preventDefault && ev.preventDefault(); ev.stopImmediatePropagation ? ev.stopImmediatePropagation() : ev.stopPropagation && ev.stopPropagation();
    trySkip();
  } catch (e) {}
}
function endTime() { const w = CFG.wake; return w.fadeOut + w.lie + w.kneel + w.stand + w.hold; }   // pose times run from the end of fadeOut (the fade-in overlaps lying down)
function tickWake(dt) {
  const a = S.aw; if (!a) return;
  if (a.done) return;
  if (!a.pl || !a.pl.dead || !SL() || SL().game !== a.g) { abortWake("revived"); return; }   // revived or respawned some other way
  if (now() - a.t0 > CFG.wake.max * 1000) { S.stats.timeouts++; abortWake("timeout"); return; }
  a.t += dt; const w = CFG.wake;
  if (!a.inRealm && a.t >= w.fadeOut) { a.inRealm = true; installRender(a.g); uiHidden(true); sfx("realmEnter"); }
  if (a.inRealm && S.R) { try { updateRealm(S.R, a, dt); } catch (e) {} }
  let k;
  if (a.skipAt >= 0) { k = lerp(a.skipFrom, 1, cl01((a.t - a.skipAt) / w.skipFade)); if (a.t - a.skipAt >= w.skipFade) return doneWake(); }
  else if (a.t < w.fadeOut) k = a.t / w.fadeOut;
  else if (a.t < w.fadeOut + w.fadeIn) k = 1 - (a.t - w.fadeOut) / w.fadeIn;
  else { const E = endTime(); k = a.t < E ? 0 : (a.t - E) / w.fadeEnd; if (a.t >= E + w.fadeEnd) return doneWake(); }
  ovSet(a, k);
  if (OV) { OV.root.classList.toggle("cap", a.inRealm && a.t > w.fadeOut + 0.5 && a.skipAt < 0); OV.root.classList.toggle("skp", a.t >= w.skipAfter && a.skipAt < 0); }
}
function doneWake() { const a = S.aw; if (!a) return; a.done = true; ovSet(a, 1); if (OV) OV.root.classList.remove("cap", "skp"); }
function finishWake() {   // called from the game's down timer right before its own respawnPlayer()
  const a = S.aw; if (!a) return; S.stats.wakeDone++;
  uninstallRender(); uiHidden(false); S.aw = null;
  S.post = { t: 0 }; if (OV) { OV.root.classList.add("post"); ovSet(null, 1); } loop();
}
export function abortWake(why) {
  const a = S.aw; S.stats.wakeAbort[why] = (S.stats.wakeAbort[why] || 0) + 1;
  if (a && a.pl && a.pl.dead) S.block = { pl: a.pl };
  uninstallRender(); uiHidden(false); S.aw = null;
  if (OV) { if (a && a.t > 0 && why !== "gone") { S.post = { t: 0 }; OV.root.classList.add("post"); OV.root.classList.remove("cap", "skp"); loop(); } else { OV.root.classList.remove("on", "cap", "skp", "post"); ovSet(null, 0); } }
}
function tickPost(dt) {
  const P = S.post; if (!P) return; P.t += dt; const k = 1 - P.t / CFG.wake.after; ovSet(null, k);
  if (k <= 0) { S.post = null; if (OV) OV.root.classList.remove("on", "post", "cap", "skp"); }
}

/* ---------------------------------------------------------------- loop, css, boot */
export function tick(dt) { try { tickMed(dt); } catch (e) { try { finishMedNow(); } catch (e2) {} } try { tickWake(dt); } catch (e) { try { abortWake("error"); } catch (e2) {} } try { tickPost(dt); } catch (e) { S.post = null; } }
function loop() {
  if (S.test || S.raf || !W.requestAnimationFrame) return;
  S.lastT = now();
  const f = () => { const t = now(), dt = Math.min(0.1, Math.max(0, (t - S.lastT) / 1000)); S.lastT = t; tick(dt); if (S.med || S.aw || S.post) S.raf = W.requestAnimationFrame(f); else S.raf = 0; };
  S.raf = W.requestAnimationFrame(f);
}
let CSS = false;
function css() {
  const d = doc(); if (CSS || !d || !d.head) return; CSS = true;
  const st = d.createElement("style"); st.id = "r2Css";
  st.textContent = "#r2Wake{position:fixed;inset:0;z-index:9500;display:none;pointer-events:none}#r2Wake.on{display:block}#r2Wake.on:not(.post){pointer-events:auto}" +
    "#r2Wake .r2Fade{position:absolute;inset:0;background:#000;opacity:0}" +
    "#r2Wake .r2Cap,#r2Wake .r2Sub{position:absolute;left:0;right:0;text-align:center;color:#e8f2ff;opacity:0;transition:opacity .6s;text-shadow:0 0 12px rgba(80,160,255,.7);font-family:inherit;padding:0 6vw}" +
    "#r2Wake .r2Cap{bottom:24%;font-size:clamp(18px,3.2vw,30px);letter-spacing:.06em}#r2Wake .r2Sub{bottom:calc(24% - 2.2em);font-size:clamp(13px,1.8vw,17px);color:#a9c4e8}" +
    "#r2Wake.cap .r2Cap,#r2Wake.cap .r2Sub{opacity:1}" +
    "#r2Wake .r2Skip{position:absolute;right:max(16px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));font-size:12px;color:#9fb6d6;opacity:0;transition:opacity .4s;border:1px solid rgba(90,160,255,.45);border-radius:4px;padding:4px 10px;background:rgba(8,14,28,.55)}#r2Wake.skp .r2Skip{opacity:1}" +
    "body.r2Awake #ui{visibility:hidden}" +
    "#r2Hint{position:fixed;left:50%;bottom:calc(150px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:60;font-size:13px;color:#dbe9ff;background:rgba(8,14,30,.7);border:1px solid rgba(90,160,255,.5);border-radius:4px;padding:5px 12px;opacity:0;transition:opacity .25s;pointer-events:none;white-space:nowrap}#r2Hint.on{opacity:1}";
  d.head.appendChild(st);
}
export function hooks() { W.__SLr2key = (enter) => { try { return keyHook(enter); } catch (e) { return false; } }; W.__SLr2down = (g) => { try { return downHook(g); } catch (e) { try { abortWake("error"); } catch (e2) {} return false; } }; W.SLRealm2 = api; }
export function setLibs(ux, bx) { if (ux) S.ux = ux; if (bx) S.bx = bx; }
export const api = { VER, CFG, get meditating() { return !!S.med; }, get awakening() { return !!S.aw; }, skip: trySkip, stats: S.stats };
export function boot() {
  if (S.booted) return; S.booted = true; hooks();
  try { import(new URL("./ux_main.js?v=up107", import.meta.url).href).then((m) => { S.ux = m; }).catch(() => {}); } catch (e) {}
  try { import(new URL("./beast.js?v=up76", import.meta.url).href).then((m) => { S.bx = m; }).catch(() => {}); } catch (e) {}
  try { W.addEventListener && W.addEventListener("keydown", onKey, true); } catch (e) {}
}
export const __test = { S, CFG, POSES, reset() { try { if (S.med) finishMedNow(); } catch (e) {} try { if (S.aw) abortWake("test"); } catch (e) {} S.med = null; S.aw = null; S.post = null; S.block = null; S.c = null; S.cT = 0; }, onKey, endTime, overlay: () => OV, medFx: () => MED_FX };
if (!W.__up88NoBoot && typeof document !== "undefined") boot();
