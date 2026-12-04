/* eyeawk.js (up116): Dojutsu eye awakening. Every eye forms on the face instead of switching on.
   - Drives the game's own eye meshes (Powers.buildEyes overlay on the head): iris colour + dilation, the pattern pieces
     forming one by one (pop / slide / orbit / grow / ring), rotation then lock, glow build, an energy pulse at the lock,
     a few small eye-specific particles, a soft face light, a head motion, and (local player, Full) a short camera
     close-up that returns to exactly where the game's camera is.
   - Left and right eyes are separate slots (index 0 / 1 of the overlay, the same order buildEyes uses). Each slot has
     its own timeline, colours, pattern and particles; two eyes that awaken together are time-scaled so they lock on
     the same frame.
   - Head and camera offsets exist only while a frame is drawn (game.render is wrapped): they are added just before
     the draw and removed right after it, so animation, aiming, targeting and the camera settings never see them.
   - Non-blocking: no input is ever locked. Combat, moving, a menu or another cutscene shortens or skips the close-up.
   - Spam-safe: one timeline per eye slot, re-toggling within .9 s plays a fast version with no camera and no particles,
     the camera has a cooldown, and everything this file adds is removed when a slot ends.
   - Settings > Game: "Eye Awakening" Full / Reduced (no camera move) / Off (the previous instant switch and the up110
     activation moment). prefers-reduced-motion turns Full into Reduced.
   - Other players: the same per-frame hook runs for the remote-player Powers stand-in (mpx.js visuals), so a remote eye
     change (sent by the existing eye sync) plays there too, without camera, screen effects or sound.
   Needs the one-line game.js hook (up116): globalThis.__slAwk.tick(powers, dt, eyeKinds) at the end of updateVisuals.
   Switches: window.__slEyeAwk = false -> off (legacy).  window.__slAwkNoBoot = true -> no auto start (tests). */
const W = globalThis;
export const VER = "up116";

/* ------------------------------------------------------------------ small helpers */
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, k) => a + (b - a) * k;
const sm = k => (k = cl(k), k * k * (3 - 2 * k));
const eo = k => (k = cl(k), 1 - Math.pow(1 - k, 3));
const bo = k => { k = cl(k); const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };   // back-out (small overshoot)
const bump = (t, at, w) => { const d = (t - at) / w; return d < 0 || d > 1 ? 0 : Math.sin(d * Math.PI); };
const hex = s => { try { return typeof s === "number" ? s : parseInt(String(s).replace("#", ""), 16) || 0; } catch(e){ return 0; } };
const mixHex = (a, b, k) => { const r = lerp(a >> 16 & 255, b >> 16 & 255, k), g = lerp(a >> 8 & 255, b >> 8 & 255, k), bl = lerp(a & 255, b & 255, k); return (r << 16) | (g << 8) | bl; };
const BASE_IRIS = 0x2a1c14;                   // the plain dark iris the eye starts from
const SPIN_STATES = /^(light|heavy|cast|throw|block|dodge|hurt|stunned|windup|attack|dead)/;

/* ------------------------------------------------------------------ per-eye designs
   T: seconds (Full). lock: when the pattern locks (s). iris: [from, to] s for the colour change, via: optional mid colour.
   reveal: [role, style, at, stagger, dur] for the pattern pieces. Roles come from the meshes buildEyes made:
     core (centre pupil), disc (big centre disc), dot (off-centre dot / tomoe), blade (3-sided blade), blade2 (small blade),
     ring (rings, inner first), arc (half ring), bar (thin boxes: veins, spokes, rays).
   spin: [startOffset rad, from s, to s]: the pattern starts turned by startOffset and turns into place (locks) with a
     little overshoot. head: keyframes [s, rx, ry, rz] (rx > 0 = head down). part: particle kind. n: particles per eye.
   pulse: [[at s, size, strength]...] energy rings. snd: sound recipe. shake: tiny camera kick at the lock (local only). */
export const DESIGNS = {
  sharingan: { T: 1.25, lock: 1.02, iris: [.04, .5], reveal: [["core", "pop", .1, 0, .2], ["dot", "slide", .32, .15, .2]],
    spin: [-4.19, .55, 1.02], head: [[0, 0, 0, 0], [.28, .15, 0, 0], [.7, .04, 0, 0], [1.02, -.05, 0, 0], [1.4, 0, 0, 0]],
    glow: .9, pulse: [[1.02, 1, .7]], part: "ember", n: 5, snd: "sharingan" },
  mangekyo: { T: 1.45, lock: 1.15, iris: [.04, .4], via: 0xe0141e, reveal: [["core", "pop", .08, 0, .18], ["blade", "stretch", .3, .12, .34]],
    spin: [-3.6, .3, 1.15], head: [[0, 0, 0, 0], [.32, .18, 0, 0], [.85, .06, 0, 0], [1.15, -.06, 0, 0], [1.6, 0, 0, 0]],
    glow: 1.1, pulse: [[1.15, 1.2, 1]], part: "ember", n: 7, snd: "mangekyo", shake: .05 },
  eternal: { T: 1.75, lock: 1.38, iris: [.04, .38], via: 0xc4000c, reveal: [["core", "pop", .06, 0, .18], ["blade", "stretch", .26, .11, .32],
    ["blade2", "orbit", .74, .09, .3], ["ring", "ring", 1.06, 0, .28]],
    spin: [-4.4, .26, 1.0], head: [[0, 0, 0, 0], [.36, .22, 0, 0], [.95, .1, 0, 0], [1.38, -.08, 0, 0], [1.9, 0, 0, 0]],
    glow: 1.35, pulse: [[1.38, 1.15, 1], [1.5, 1.6, .8]], part: "ember", n: 9, snd: "eternal", shake: .08 },
  rinnegan: { T: 1.4, lock: 1.08, iris: [.04, .55], reveal: [["core", "pop", .12, 0, .2], ["ring", "ring", .3, .19, .3]],
    spin: null, head: [[0, 0, 0, 0], [.3, .1, 0, 0], [.75, -.02, 0, 0], [1.08, -.1, 0, 0], [1.55, 0, 0, 0]],
    glow: .95, pulse: [[1.08, 1.3, .6]], part: "mote", n: 6, snd: "rinnegan" },
  rinnesharingan: { T: 1.6, lock: 1.28, iris: [.04, .5], reveal: [["core", "pop", .1, 0, .18], ["ring", "ring", .24, .14, .26],
    ["dot", "orbit", .7, .045, .26]], spin: [2.6, .62, 1.28],
    head: [[0, 0, 0, 0], [.3, .12, .04, 0], [.9, .02, -.03, 0], [1.28, -.08, 0, 0], [1.75, 0, 0, 0]],
    glow: 1.15, pulse: [[1.28, 1.25, .9]], part: "ripple", n: 7, snd: "rinnesharingan", shake: .05 },
  byakugan: { T: 1.15, lock: .86, iris: [.04, .4], reveal: [["core", "pop", .1, 0, .18], ["bar", "grow", .32, .12, .2]],
    spin: null, head: [[0, 0, 0, 0], [.25, .08, .1, 0], [.6, .02, -.1, 0], [.86, -.04, 0, 0], [1.3, 0, 0, 0]],
    glow: .85, pulse: [[.86, 1.1, .7]], part: "wisp", n: 5, snd: "byakugan" },
  tenseigan: { T: 1.5, lock: 1.15, iris: [.04, .5], reveal: [["disc", "pop", .16, 0, .26], ["core", "pop", .26, 0, .18], ["bar", "grow", .42, .07, .2]],
    spin: [3.14, .42, 1.15], head: [[0, 0, 0, 0], [.3, .1, 0, 0], [.8, -.02, 0, 0], [1.15, -.08, 0, 0], [1.65, 0, 0, 0]],
    glow: 1.05, pulse: [[1.15, 1.25, .7]], part: "star", n: 7, snd: "tenseigan" },
  ketsuryugan: { T: 1.3, lock: 1.0, iris: [.04, .42], reveal: [["core", "contract", .12, 0, .36], ["blade2", "slide", .44, .07, .22], ["blade", "slide", .44, .07, .22]],
    spin: null, head: [[0, 0, 0, 0], [.22, .1, 0, .05], [.55, .03, 0, -.03], [1.0, -.05, 0, 0], [1.45, 0, 0, 0]],
    glow: .8, pulse: [[1.0, .95, .6]], part: "drop", n: 3, snd: "ketsuryugan" },
  sixeyes: { T: 1.2, lock: .9, iris: [.04, .46], via: 0xffffff, reveal: [["core", "pop", .1, 0, .16], ["arc", "pop", .22, 0, .2],
    ["bar", "grow", .3, .05, .16], ["ring", "ring", .55, 0, .24]], spin: null,
    head: [[0, 0, 0, 0], [.25, -.04, 0, 0], [.6, -.1, 0, 0], [.9, -.08, 0, 0], [1.35, 0, 0, 0]],
    glow: .9, pulse: [[.9, 1.05, .55]], part: "glint", n: 4, snd: "sixeyes" },
  jougan: { T: 1.35, lock: 1.02, iris: [.04, .45], reveal: [["core", "pop", .1, 0, .18], ["arc", "orbit", .2, 0, .32],
    ["bar", "grow", .38, .1, .2], ["ring", "ring", .78, 0, .24]], spin: [-1.57, .38, 1.02],
    head: [[0, 0, 0, 0], [.3, .12, -.05, 0], [.75, .02, .05, 0], [1.02, -.05, 0, 0], [1.5, 0, 0, 0]],
    glow: .95, pulse: [[1.02, 1.1, .6]], part: "void", n: 6, snd: "jougan" },
  creation: { T: 1.55, lock: 1.2, iris: [.04, .5], reveal: [["core", "pop", .14, 0, .22], ["ring", "ring", .36, .2, .3], ["dot", "pop", .5, .08, .2]],
    spin: null, head: [[0, 0, 0, 0], [.3, .08, 0, 0], [.85, -.06, 0, 0], [1.2, -.1, 0, 0], [1.7, 0, 0, 0]],
    glow: 1.2, pulse: [[1.2, 1.4, .85]], part: "gold", n: 7, snd: "creation" },
  rinshogan: { T: 1.5, lock: 1.16, iris: [.04, .46], reveal: [["disc", "pop", .14, 0, .24], ["ring", "ring", .3, .14, .26],
    ["dot", "orbit", .66, .05, .26], ["core", "pop", .2, 0, .18]], spin: [-2.4, .6, 1.16],
    head: [[0, 0, 0, 0], [.3, .14, 0, -.04], [.85, .03, 0, .03], [1.16, -.07, 0, 0], [1.6, 0, 0, 0]],
    glow: 1.1, pulse: [[1.16, 1.25, .85]], part: "cycle", n: 6, snd: "rinshogan", shake: .04 },
  customeye: { T: 1.2, lock: .92, iris: [.04, .42], reveal: [["core", "pop", .1, 0, .2], ["dot", "pop", .3, .1, .2]],
    spin: [-1.57, .4, .92], head: [[0, 0, 0, 0], [.26, .12, 0, 0], [.92, -.05, 0, 0], [1.35, 0, 0, 0]],
    glow: .9, pulse: [[.92, 1.1, .7]], part: "spark", n: 5, snd: "customeye" }
};
/* a custom eye that copies another pattern animates like that pattern (its own colour and particles) */
const BY_PATTERN = { tomoe: "sharingan", pinwheel: "mangekyo", ems: "eternal", rings: "rinnegan", rinnesh: "rinnesharingan", veins: "byakugan",
  tensei: "tenseigan", jougan: "jougan", blood: "ketsuryugan", cycle: "rinshogan", creation: "creation", custom: "customeye" };
/* fallback colours (game table wins when it is reachable through the overlay's iris material) */
export const COLORS = { sharingan: "#e0141e", mangekyo: "#c4000c", eternal: "#d0001a", rinnegan: "#b9a4ff", rinnesharingan: "#d8c8ff",
  byakugan: "#f0eeff", tenseigan: "#6ad8ff", jougan: "#a8d8ff", ketsuryugan: "#ff1a3a", customeye: "#ff7ad8", sixeyes: "#bff4ff",
  creation: "#fff1b8", rinshogan: "#e0102c" };
/* accent colour for glow / particles / pulse (often deeper than the iris colour) */
const ACCENT = { sharingan: 0xff2a20, mangekyo: 0xff1a10, eternal: 0xff3040, rinnegan: 0x9a7aff, rinnesharingan: 0xd02a6a, byakugan: 0xcfe4ff,
  tenseigan: 0x7fe8ff, jougan: 0x7ab8ff, ketsuryugan: 0xc00018, customeye: 0xff7ad8, sixeyes: 0x5ad6ff, creation: 0xffc94a, rinshogan: 0xe0102c };
export const designOf = (kind, pattern) => DESIGNS[kind] || DESIGNS[BY_PATTERN[pattern]] || DESIGNS.customeye;
export const KINDS = Object.keys(DESIGNS);

/* ------------------------------------------------------------------ settings */
export function mode(){
  try {
    if(W.__slEyeAwk === false) return "off";
    const s = W.SL && W.SL.settings, v = s && s.eyeCine;
    let m = v === "off" || v === "reduced" ? v : "full";
    if(m === "full" && W.matchMedia){ try { if(W.matchMedia("(prefers-reduced-motion: reduce)").matches) m = "reduced"; } catch(e){} }
    return m;
  } catch(e){ return "full"; }
}
const bleach = () => { try { return !!(W.document && W.document.body && W.document.body.classList && W.document.body.classList.contains("bwOn")); } catch(e){ return false; } };
const lowTier = () => { try { const S = W.SL, q = S && (S.perfLevel || (S.perf && S.perf.level) || (S.game && S.game.quality)); return q === "low" || !!(S && S.isTouch); } catch(e){ return false; } };

/* ------------------------------------------------------------------ mesh roles */
export function roleOf(m){
  if(!m) return null;
  if(m.isSprite) return "glow";
  if(!m.isMesh || !m.geometry) return null;
  const g = m.geometry, P = g.parameters || {}, t = g.type || "", off = Math.hypot(m.position.x, m.position.y);
  if(t === "RingGeometry") return P.thetaLength !== undefined && P.thetaLength < 6 ? "arc" : "ring";
  if(t === "BoxGeometry") return "bar";
  if(t === "CircleGeometry"){
    if(P.segments === 3) return (P.radius || 0) >= .028 ? "blade" : "blade2";
    if(off > .004) return "dot";
    return (P.radius || 0) >= .02 ? "disc" : "core";
  }
  return "other";
}
/* the overlay's eye groups in slot order (buildEyes adds one group per side, slot 0 first) */
export const eyeGroups = ov => ov && ov.children ? ov.children.filter(c => c && c.isGroup && !c.userData.awkX) : [];

function capture(group){
  const ch = group.children, gi = ch.findIndex(c => c.isSprite);
  const iris = ch[0] && ch[0].isMesh ? ch[0] : null, glow = gi >= 0 ? ch[gi] : null;
  const pieces = [];
  for(let i = 1; i < (gi >= 0 ? gi : ch.length); i++){
    const m = ch[i], r = roleOf(m); if(!r || r === "other" || r === "glow") continue;
    pieces.push({ m, r, p: m.position.clone(), s: m.scale.clone(), rz: m.rotation.z, v: m.visible });
  }
  const byRole = {};
  for(const q of pieces){ (byRole[q.r] = byRole[q.r] || []).push(q); }
  if(byRole.ring) byRole.ring.sort((a, b) => ((a.m.geometry.parameters || {}).innerRadius || 0) - ((b.m.geometry.parameters || {}).innerRadius || 0));
  return { group, iris, glow, pieces, byRole,
    irisCol: iris && iris.material && iris.material.color ? iris.material.color.getHex() : 0xffffff,
    irisS: iris ? iris.scale.clone() : null, glowS: glow ? glow.scale.clone() : null, glowO: glow && glow.material ? glow.material.opacity : 1,
    rz: group.rotation.z, spinG: !!group.userData.spin, pos: group.position.clone() };
}
function restore(c){
  if(!c) return;
  for(const q of c.pieces){ q.m.position.copy(q.p); q.m.scale.copy(q.s); q.m.rotation.z = q.rz; q.m.visible = q.v; }
  if(c.iris){ try { c.iris.material.color.setHex(c.irisCol); } catch(e){} if(c.irisS) c.iris.scale.copy(c.irisS); }
  if(c.glow && c.glowS) c.glow.scale.copy(c.glowS);
  if(c.glow && c.glow.material) c.glow.material.opacity = c.glowO;
  if(!c.spinG) c.group.rotation.z = c.rz;
}

/* ------------------------------------------------------------------ the per-eye timeline (pure: t in design seconds) */
/* returns what every piece looks like at time t; used by apply() and by the tests */
export function frame(D, c, t){
  const out = { pieces: [], irisK: 0, dil: 1, spin: 0, glow: 0, formed: 0, total: 0 };
  const [i0, i1] = D.iris; out.irisK = sm((t - i0) / (i1 - i0));
  out.dil = lerp(.84, 1, eo((t - i0) / (i1 - i0 + .2))) + .06 * bump(t, D.lock - .05, .3);
  const plan = new Map();
  for(const [role, style, at, st0, dur] of D.reveal){ const L = (c.byRole[role] || []), n = L.length;
    const st = n > 1 ? Math.max(0, Math.min(st0, (D.lock - .02 - at - dur) / (n - 1))) : st0;   // more pieces at higher stages: tighter stagger, still formed by the lock
    L.forEach((q, i) => plan.set(q, [style, at + i * st, dur])); }
  // any piece the design does not name still forms (so no eye ever shows half a pattern)
  let extra = 0; for(const q of c.pieces) if(!plan.has(q)) plan.set(q, ["pop", Math.min(D.lock - .3, .3 + .06 * extra++), .2]);
  for(const q of c.pieces){
    const [style, s0, dur] = plan.get(q), k = (t - s0) / dur;
    const st = { vis: q.v && k > 0, sx: q.s.x, sy: q.s.y, x: q.p.x, y: q.p.y, rz: q.rz, k: cl(k) };
    if(k < 1){
      if(style === "pop" || style === "ring"){ const e = style === "ring" ? eo(k) : bo(k); st.sx = q.s.x * e; st.sy = q.s.y * e; }
      else if(style === "slide"){ const e = eo(k); st.x = q.p.x * e; st.y = q.p.y * e; const z = Math.min(1, k * 1.7); st.sx = q.s.x * z; st.sy = q.s.y * z; }
      else if(style === "orbit"){ const e = eo(k), a = (1 - e) * 1.7, ca = Math.cos(a), sa = Math.sin(a); st.x = q.p.x * ca - q.p.y * sa; st.y = q.p.x * sa + q.p.y * ca; st.rz = q.rz + a; const z = bo(k); st.sx = q.s.x * z; st.sy = q.s.y * z; }
      else if(style === "grow"){ const e = eo(k), P = q.m.geometry.parameters || {}; if((P.width || 0) >= (P.height || 0)) st.sx = q.s.x * e; else st.sy = q.s.y * e; }
      else if(style === "stretch"){ const e = eo(k); st.sx = q.s.x * lerp(.16, 1, e); st.sy = q.s.y * lerp(2.4, 1, e) * Math.min(1, k * 2.2); }
      else if(style === "contract"){ const e = eo(k); st.sx = q.s.x * lerp(2.3, 1, e) * Math.min(1, k * 3); st.sy = q.s.y * lerp(2.3, 1, e) * Math.min(1, k * 3); }
    }
    out.total++; if(k >= 1) out.formed++;
    out.pieces.push(st);
  }
  if(D.spin){ const [a0, s0, s1] = D.spin, k = (t - s0) / (s1 - s0); out.spin = k <= 0 ? a0 : k >= 1 ? 0 : a0 * (1 - bo(k)); }
  const gUp = sm(t / D.lock), gDown = sm((t - D.lock) / (D.T - D.lock));
  out.glow = (gUp * D.glow * 1.35) * (1 - gDown) + gDown * 1;     // builds to a peak at the lock, settles to the normal glow
  if(t >= D.T){ out.glow = 1; out.spin = 0; out.dil = 1; out.irisK = 1; }
  return out;
}
export function headAt(D, t){
  const K = D.head; if(!K || !K.length) return [0, 0, 0];
  if(t <= K[0][0]) return [K[0][1], K[0][2], K[0][3]];
  for(let i = 1; i < K.length; i++) if(t <= K[i][0]){ const a = K[i - 1], b = K[i], k = sm((t - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)]; }
  return [0, 0, 0];
}
export const endOf = D => Math.max(D.T, D.head && D.head.length ? D.head[D.head.length - 1][0] : 0) + .05;

/* ------------------------------------------------------------------ sounds (W.__slSynth tone/noise; quiet, once per awakening) */
const SND = {
  sharingan(T, s){ T.tone("sine", 70, 120, .7 * s, .14); [.32, .47, .62].forEach(d => T.tone("sine", 1320, 1250, .08, .07, d * s)); T.noise(.4 * s, 900, 5200, 3, .07, "bandpass", .55 * s); T.tone("triangle", 1760, 1760, .1, .07, 1.02 * s); },
  mangekyo(T, s){ T.tone("sawtooth", 82, 88, 1.1 * s, .06); T.tone("sine", 55, 46, 1 * s, .16); [.3, .42, .54].forEach(d => T.noise(.16, 2400, 700, 2, .07, "bandpass", d * s)); T.tone("sine", 110, 40, .4, .2, 1.15 * s); T.noise(.3, 300, 80, 1, .1, "lowpass", 1.15 * s); },
  eternal(T, s){ T.tone("sawtooth", 82, 92, 1.4 * s, .06); T.tone("sine", 55, 44, 1.3 * s, .17); [.26, .37, .48].forEach(d => T.noise(.16, 2600, 700, 2, .07, "bandpass", d * s)); [.74, .83, .92].forEach(d => T.noise(.14, 3800, 1600, 3, .05, "bandpass", d * s));
    T.tone("sine", 1040, 1560, .5, .04, 1.06 * s); T.tone("sine", 100, 36, .45, .22, 1.38 * s); T.tone("sine", 140, 50, .4, .14, 1.5 * s); },
  rinnegan(T, s){ T.tone("sine", 55, 110, 1.1 * s, .16); [.3, .49, .68].forEach((d, i) => T.tone("sine", [660, 880, 990][i], [660, 880, 990][i], .45, .045, d * s)); T.noise(.8 * s, 300, 2400, 2, .06, "bandpass", .2 * s); T.tone("sine", 220, 110, .4, .1, 1.08 * s); },
  rinnesharingan(T, s){ T.tone("sine", 50, 100, 1.2 * s, .16); [.24, .38, .52].forEach((d, i) => T.tone("sine", [620, 830, 930][i], [620, 830, 930][i], .4, .04, d * s)); T.tone("triangle", 1244, 1174, .5, .03, .7 * s); [.7, .79, .88].forEach(d => T.tone("sine", 1480, 1400, .06, .04, d * s)); T.tone("sine", 90, 40, .4, .18, 1.28 * s); },
  byakugan(T, s){ T.noise(.6 * s, 1500, 8000, 4, .07, "bandpass"); [.32, .44, .56].forEach((d, i) => T.tone("sine", [1568, 2093, 2637][i], [1568, 2093, 2637][i], .3, .04, d * s)); T.tone("sine", 3136, 3136, .35, .025, .86 * s); },
  tenseigan(T, s){ [0, .14, .28, .42, .56].forEach((d, i) => T.tone("sine", [523, 659, 784, 1046, 1318][i], [523, 659, 784, 1046, 1318][i], .5, .045, (.2 + d) * s)); T.noise(.9 * s, 2000, 9000, 6, .04, "bandpass", .1 * s); T.tone("sine", 196, 98, .5, .1, 1.15 * s); },
  ketsuryugan(T, s){ [.12, .34].forEach(d => { T.tone("sine", 62, 40, .14, .24, d * s); T.tone("sine", 58, 38, .12, .16, (d + .14) * s); }); T.tone("sawtooth", 98, 90, .9 * s, .04, .2 * s); T.tone("sine", 80, 36, .35, .18, 1.0 * s); },
  sixeyes(T, s){ T.tone("sine", 2000, 3200, .45 * s, .05, .05 * s); T.tone("sine", 4186, 4186, .3, .02, .3 * s); T.noise(.5 * s, 6000, 12000, 8, .03, "bandpass", .2 * s); T.tone("triangle", 1568, 1568, .4, .04, .9 * s); },
  jougan(T, s){ T.noise(.9 * s, 200, 1200, .8, .08, "lowpass"); T.tone("sine", 73, 98, 1 * s, .12); [.38, .48, .58, .68].forEach(d => T.tone("sine", 880, 820, .07, .035, d * s)); T.tone("sine", 147, 60, .4, .12, 1.02 * s); },
  creation(T, s){ [.36, .56].forEach(d => [523, 659, 784].forEach(f => T.tone("sine", f, f, .6, .03, d * s))); T.tone("sine", 1046, 1046, .7, .04, 1.2 * s); T.tone("sine", 2093, 2093, .5, .02, 1.25 * s); },
  rinshogan(T, s){ T.tone("sine", 60, 110, 1.1 * s, .14); [.3, .44, .58].forEach((d, i) => T.tone(i % 2 ? "triangle" : "sine", [698, 932, 784][i], [698, 932, 784][i], .4, .04, d * s)); T.tone("sine", 92, 40, .4, .16, 1.16 * s); },
  customeye(T, s){ T.tone("sine", 440, 880, .3 * s, .1); [.3, .4, .5, .6].forEach(d => T.tone("triangle", 1320, 1320, .06, .04, d * s)); T.tone("sine", 660, 1320, .3, .05, .92 * s); },
  quick(T){ T.tone("sine", 880, 1320, .12, .05); },
  off(T){ T.tone("sine", 660, 220, .3, .08); T.noise(.25, 4000, 500, 2, .06); }
};
export function playSound(name, scale = 1){
  try { const T = W.__slSynth; if(!T || typeof T.tone !== "function" || typeof T.noise !== "function") return false; const f = SND[name] || SND.customeye; f(T, scale); return true; } catch(e){ return false; }
}

/* ------------------------------------------------------------------ particles (pooled sprites under the overlay, head-local) */
const PART = {
  ember: (P, r) => { P.vx = (P.ox) * 1.2; P.vy = .06 + r() * .05; P.life = .5; P.size = .012; },
  mote: (P, r) => { P.orb = .9 + r() * .6; P.life = .8; P.size = .01; },
  ripple: (P, r) => { P.vx = P.ox * 1.6; P.vy = P.oy * 1.6; P.life = .55; P.size = .011; },
  wisp: (P, r) => { P.vx = P.ox * .4; P.vy = .09 + r() * .04; P.life = .7; P.size = .013; },
  star: (P, r) => { P.vx = P.ox * .3; P.vy = .02; P.life = .8; P.size = .011; P.tw = 1; },
  drop: (P, r) => { P.x = P.cx + (r() - .5) * .03; P.y = P.cy - .05; P.vx = 0; P.vy = -.05; P.life = .7; P.size = .009; },
  glint: (P, r) => { P.vx = 0; P.vy = 0; P.life = .22; P.size = .03; P.flat = 1; },
  void: (P, r) => { P.x = P.cx + P.ox * 2.2; P.y = P.cy + P.oy * 2.2; P.vx = -P.ox * 1.8; P.vy = -P.oy * 1.8; P.life = .5; P.size = .01; },
  gold: (P, r) => { P.vx = P.ox * .5; P.vy = .07 + r() * .05; P.life = .75; P.size = .011; P.tw = 1; },
  cycle: (P, r) => { P.orb = (r() < .5 ? -1 : 1) * (1.2 + r() * .5); P.life = .75; P.size = .011; P.alt = 1; },
  spark: (P, r) => { P.vx = P.ox * 1.1; P.vy = P.oy * 1.1 + .02; P.life = .45; P.size = .01; }
};

/* ------------------------------------------------------------------ state */
const states = new Map();            // powers object -> state (local + every remote-player stand-in)
const live = new Set();              // states with something animating (for the render hook)
const prune = { n: 0 };
let cam = null, camLast = -1e9, clock = 0, wrapped = null, polishWas, polishTouched = false;
export const _states = states;

function stOf(pw){ let S = states.get(pw); if(!S){ S = { pw, prev: null, prof: null, slots: [null, null], ov: null, extras: [], head: null, applied: null, last: [-1e9, -1e9], off: [] }; states.set(pw, S); } return S; }
const isLocal = pw => { try { const g = W.SL && W.SL.game; return !!(g && g.powers === pw); } catch(e){ return false; } };

/* make an object of the same class as an existing one (the module never imports three.js) */
function mk(S, kind, col){
  const ov = S.ov, g0 = eyeGroups(ov)[0]; if(!g0) return null;
  const iris = g0.children[0], spr = g0.children.find(c => c.isSprite);
  try {
    if(kind === "sprite"){
      if(!spr) return null;
      const m = new spr.material.constructor({ map: spr.material.map, color: col, blending: spr.material.blending, depthWrite: false, transparent: true, opacity: 0 });
      const s = new spr.constructor(m); s.userData.awkX = 1; return s;
    }
    if(kind === "ring"){
      if(!iris) return null;
      const BG = Object.getPrototypeOf(iris.geometry.constructor.prototype).constructor, A = iris.geometry.attributes.position.constructor;
      const N = 28, v = [], ix = []; for(let i = 0; i <= N; i++){ const a = i / N * Math.PI * 2; v.push(Math.cos(a) * .040, Math.sin(a) * .040 * 1.15, 0, Math.cos(a) * .047, Math.sin(a) * .047 * 1.15, 0); }
      for(let i = 0; i < N; i++){ const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const g = new BG(); g.setAttribute("position", new A(new Float32Array(v), 3)); g.setIndex(ix);
      const m = new iris.material.constructor({ color: col, transparent: true, opacity: 0, depthWrite: false, blending: spr ? spr.material.blending : 2 });
      const r = new iris.constructor(g, m); r.userData.awkX = 1; r.frustumCulled = false; return r;
    }
  } catch(e){}
  return null;
}
function addX(S, o, at){ if(!o || !S.ov) return null; if(at) o.position.copy(at); S.ov.add(o); S.extras.push(o); return o; }
function dropX(S, o){ try { o.parent && o.parent.remove(o); if(o.material) o.material.dispose && o.material.dispose(); if(o.geometry && o.userData.awkX && !o.isSprite) o.geometry.dispose && o.geometry.dispose(); } catch(e){} const i = S.extras.indexOf(o); if(i >= 0) S.extras.splice(i, 1); }

function colourOf(kind, c){ return c && c.irisCol !== undefined ? c.irisCol : hex(COLORS[kind] || "#ffffff"); }
function accentOf(kind, c){ const a = ACCENT[kind]; if(kind === "customeye" || kind === "rinshogan") return colourOf(kind, c); return a !== undefined ? a : colourOf(kind, c); }

function startSlot(S, i, kind, opts){
  const groups = eyeGroups(S.ov), g = groups[i] || groups[0]; if(!g) return null;
  const c = capture(g), pat = (S.pw && S.pw.p && kind === "customeye" && S.pw.p.customEye && S.pw.p.customEye.pattern) || null;
  const D = designOf(kind, pat), quick = !!opts.quick;
  const sc = (opts.scale || 1) * (quick ? 1 / 2.5 : 1);           // seconds of real time per design second
  const L = { kind, D, c, t: 0, sc, quick, local: opts.local, ring: [], parts: [], light: null, done: false, seed: (i + 1) * 9301 + (clock * 1000 | 0) };
  const col = colourOf(kind, c), acc = accentOf(kind, c);
  if(!quick){
    for(const _ of D.pulse || []) { const r = mk(S, "ring", acc); if(r){ addX(S, r, c.pos); r.position.z += .003; r.visible = false; L.ring.push(r); } }
    const n = opts.remote ? Math.ceil((D.n || 0) / 2) : lowTier() ? Math.ceil((D.n || 0) / 2) : (D.n || 0);
    for(let k = 0; k < n; k++){ const s = mk(S, "sprite", D.part === "cycle" && k % 2 ? hex((S.pw.p && S.pw.p.rin && S.pw.p.rin.eye && S.pw.p.rin.eye.c2) || "#4a1080") : acc); if(s){ addX(S, s); s.visible = false; L.parts.push({ s, born: -1 }); } }
    if(!S.light){ const s = mk(S, "sprite", acc); if(s){ addX(S, s); s.position.set(0, c.pos.y - .025, c.pos.z + .012); s.scale.setScalar(.4); S.light = s; } }
  }
  L.col = col; L.acc = acc;
  apply(S, L, 0);
  live.add(S);
  return L;
}
function endSlot(S, i, fadeOut){
  const L = S.slots[i]; if(!L) return;
  restore(L.c);
  for(const r of L.ring) dropX(S, r);
  for(const p of L.parts) dropX(S, p.s);
  S.slots[i] = null;
  if(!S.slots[0] && !S.slots[1] && S.light){ dropX(S, S.light); S.light = null; }
}
function rnd(L){ return () => { L.seed = (L.seed * 16807) % 2147483647; return (L.seed % 10000) / 10000; }; }

/* apply one slot at its own time (design seconds) */
function apply(S, L, t){
  const D = L.D, c = L.c, F = frame(D, c, t);
  c.pieces.forEach((q, j) => { const st = F.pieces[j]; q.m.visible = st.vis; q.m.position.x = st.x; q.m.position.y = st.y; q.m.scale.x = Math.max(1e-4, st.sx); q.m.scale.y = Math.max(1e-4, st.sy); q.m.rotation.z = st.rz; });
  if(c.iris){
    let col = mixHex(BASE_IRIS, L.col, F.irisK);
    if(D.via !== undefined){ const k1 = cl(F.irisK * 2), k2 = cl(F.irisK * 2 - 1); col = F.irisK < .5 ? mixHex(BASE_IRIS, D.via, k1) : mixHex(D.via, L.col, k2); }
    try { c.iris.material.color.setHex(col); } catch(e){}
    if(c.irisS){ c.iris.scale.x = c.irisS.x * F.dil; c.iris.scale.y = c.irisS.y * F.dil; }
  }
  if(c.spinG) c.group.rotation.z += F.spin; else c.group.rotation.z = c.rz + F.spin;
  if(c.glow){
    let pl = 0; for(const [at, , str] of D.pulse || []) pl = Math.max(pl, bump(t, at - .04, .3) * str);
    try { c.glow.material.opacity = cl(c.glow.material.opacity * F.glow, 0, 1); } catch(e){}   // the game re-sets the glow every frame just before this
    if(c.glowS) c.glow.scale.setScalar(c.glowS.x * (lerp(.55, 1, sm(t / D.lock)) + .9 * pl));
  }
  (D.pulse || []).forEach(([at, size], k) => { const r = L.ring[k]; if(!r) return; const d = (t - at) / .38; r.visible = d > 0 && d < 1; if(r.visible){ const s = lerp(1, 1 + 1.6 * size, eo(d)); r.scale.set(s, s, 1); r.material.opacity = .75 * (1 - d) * (1 - d); } });
  // particles: born between 25% and the lock, kept clear of the eye (spawn radius >= .05 from its centre)
  const R = rnd(L), n = L.parts.length;
  L.parts.forEach((P, k) => {
    const birth = lerp(.25 * D.lock, D.lock + .15, n > 1 ? k / (n - 1) : .5);
    if(P.born < 0 && t >= birth){
      P.born = birth; const a = R() * Math.PI * 2, rr = .052 + R() * .02;
      P.cx = c.pos.x; P.cy = c.pos.y; P.ox = Math.cos(a) * rr; P.oy = Math.sin(a) * rr; P.x = P.cx + P.ox; P.y = P.cy + P.oy; P.a = a; P.rr = rr;
      (PART[D.part] || PART.spark)(P, R); P.x0 = P.x; P.y0 = P.y;
    }
    const s = P.s; if(P.born < 0){ s.visible = false; return; }
    const age = t - P.born, k2 = age / P.life; if(k2 >= 1){ s.visible = false; return; }
    if(P.orb){ const a = P.a + P.orb * age * 2.2; P.x = P.cx + Math.cos(a) * P.rr; P.y = P.cy + Math.sin(a) * P.rr; }
    else { P.x = P.x0 + (P.vx || 0) * age; P.y = P.y0 + (P.vy || 0) * age; }   // time-based: same path at any frame rate
    s.visible = true; s.position.set(P.x, P.y, c.pos.z + .012);
    const f = Math.sin(Math.PI * k2) * (P.tw ? .6 + .4 * Math.sin(age * 40) : 1);
    if(P.flat) s.scale.set(P.size * 2.2 * f, P.size * .18, 1); else s.scale.set(P.size * f + 1e-4, P.size * f + 1e-4, 1);
    s.material.opacity = .9;
  });
  if(S.light){
    let m = 0; for(const Q of S.slots) if(Q && !Q.quick){ const q = Q === L ? t : Q.t; m = Math.max(m, sm(q / Q.D.lock) * (1 - sm((q - Q.D.lock) / (Q.D.T - Q.D.lock)))); }
    S.light.material.opacity = .16 * m;
  }
  L.F = F;
}

/* ------------------------------------------------------------------ the hook: called from Powers.updateVisuals every frame */
export function tick(pw, dt, kinds){
  try {
    if(!pw || !pw.pl || !pw.pl.model) return false;
    dt = Math.min(.1, Math.max(0, +dt || 0));
    const local = isLocal(pw); if(local) clock += dt;
    const S = stOf(pw), md = mode(); S.clk = (S.clk || 0) + dt; S.seen = clock;
    if(local && ++prune.n % 600 === 0) for(const [k, X] of states) if(X !== S && !live.has(X) && clock - (X.seen || 0) > 20) states.delete(k);   // players who left   // per-player clock (remote players too)
    const ks = Array.isArray(kinds) ? kinds : [];
    const now = [ks[0] || null, ks[1] || ks[0] || null];
    if(md === "off" || bleach()){ finishAll(S); S.prev = now; S.prof = pw.p; if(local) polishBack(); return false; }
    if(local) polishTake();
    S.head = pw.pl.model.parts && pw.pl.model.parts.head || null;
    // overlay rebuilt (stage up, equip change, respawn, title...): carry running slots over to the new meshes
    if(pw.overlay !== S.ov){
      const old = S.ov; S.ov = pw.overlay || null;
      for(const o of S.extras.slice()){ if(S.ov) S.ov.add(o); else dropX(S, o); }
      const gs = eyeGroups(S.ov);
      for(let i = 0; i < 2; i++){ const L = S.slots[i]; if(!L) continue; const g = gs[i] || gs[0]; if(!g || now[i] !== L.kind){ endSlot(S, i); continue; } L.c = capture(g); L.col = colourOf(L.kind, L.c); }
      void old;
    }
    // a new profile (load / slot switch) or the first frame we see this player: record only, never celebrate
    if(S.prev === null || (local && S.prof !== pw.p)){ S.prev = now; S.prof = pw.p; return false; }
    const changed = [0, 1].filter(i => now[i] !== S.prev[i]);
    const starting = changed.filter(i => now[i]);
    const ending = changed.filter(i => !now[i]);
    for(const i of ending){ if(S.slots[i]) endSlot(S, i); }
    if(ending.length && !starting.length && local && !now[0] && !now[1]){ playSound("off"); }
    if(starting.length){
      // eyes that awaken together lock together: scale each timeline to the longest one
      const Ds = starting.map(i => designOf(now[i], pw.p && pw.p.customEye && pw.p.customEye.pattern));
      const Tmax = Math.max(...Ds.map(D => D.lock));
      const spam = starting.some(i => S.clk - S.last[i] < .9) || starting.some(i => (S.slots[i] && S.slots[i].t < S.slots[i].D.lock));
      starting.forEach((i, j) => {
        if(S.slots[i]) endSlot(S, i);
        const sc = starting.length > 1 ? Tmax / Ds[j].lock : 1;   // real seconds per design second: every eye locks at Tmax
        S.slots[i] = startSlot(S, i, now[i], { quick: spam, scale: sc, local, remote: !local });
        S.last[i] = S.clk;
      });
      if(local){
        const lead = starting.map(i => S.slots[i]).filter(Boolean).sort((a, b) => b.D.lock * b.sc - a.D.lock * a.sc)[0];
        if(lead){
          if(spam) playSound("quick"); else playSound(lead.kind === "customeye" ? "customeye" : lead.D.snd, lead.sc);
          if(!spam && md === "full") camStart(pw, lead);
        }
      }
    }
    S.prev = now;
    // advance running slots
    for(let i = 0; i < 2; i++){
      const L = S.slots[i]; if(!L) continue;
      L.t += dt / L.sc;
      if(L.t >= endOf(L.D)){ endSlot(S, i); continue; }
      apply(S, L, L.t);
      if(local && !L.shook && L.t >= L.D.lock && L.D.shake && !L.quick){ L.shook = 1; try { W.SL.game.shake && W.SL.game.shake(L.D.shake); } catch(e){} }
      if(local && !L.pulsed && L.t >= L.D.lock && !L.quick){ L.pulsed = 1; vignette(L.acc); }
    }
    if(!S.slots[0] && !S.slots[1]) live.delete(S); else live.add(S);
    if(local){ edgeSync(pw, dt); ensureWrap(); }
    return true;
  } catch(e){ try { if(!tick.w){ tick.w = 1; console.warn("eyeawk", e); } } catch(_){} return false; }
}
function finishAll(S){ for(let i = 0; i < 2; i++) if(S.slots[i]) endSlot(S, i); live.delete(S); if(cam && cam.S === S) cam = null; }

/* ------------------------------------------------------------------ render-time offsets: head motion + camera close-up */
const _v = {}; let VEC = null;
function V3(){ return VEC ? new VEC() : null; }
function camStart(pw, L){
  try {
    const g = W.SL && W.SL.game, pl = g && g.player; if(!g || !pl || !g.camera) return;
    if(clock - camLast < 2.6 || cam) return;
    const fight = SPIN_STATES.test(String(pl.state || "")) || (typeof g.nearestEnemy === "function" && !!g.nearestEnemy(pl.pos, 10));
    const moving = (pl.speedNow || 0) > 1.2;
    cam = { S: stOf(pw), t: 0, lock: L.D.lock * L.sc, T: L.D.T * L.sc, front: !fight && !moving, cancel: -1, w: 0, hp: pl.hp, side: 0 };
    camLast = clock;
  } catch(e){ cam = null; }
}
export const _cam = () => cam;
/* weight of the close-up at cam time t */
export function camWeight(C){
  const inT = .55, hold = C.lock + .32, out = .6;
  let w = C.t < inT ? sm(C.t / inT) : C.t < hold ? 1 : 1 - sm((C.t - hold) / out);
  if(C.cancel >= 0){ w = Math.min(w, C.wc * (1 - sm((C.t - C.cancel) / .4))); }
  return cl(w);
}
function camStep(dt){
  const C = cam; if(!C) return 0;
  const g = W.SL && W.SL.game, pl = g && g.player;
  C.t += dt;
  if(!g || !pl || mode() !== "full" || (W.SL && W.SL.menuOpen) || (g.render && !g.render.__awk)) { cam = null; return 0; }
  if(C.cancel < 0){
    const st = String(pl.state || "");
    const cut = (!(C.S.slots[0] || C.S.slots[1]) && C.t < C.lock) || SPIN_STATES.test(st) || (C.front && (pl.speedNow || 0) > 2.2) || (typeof pl.hp === "number" && typeof C.hp === "number" && pl.hp < C.hp - .5) || !!pl.dead;
    if(cut){ C.cancel = C.t; C.wc = camWeight({ ...C, cancel: -1 }); }
  }
  const w = camWeight(C); C.w = w;
  if(C.t > C.lock + .32 + .6 || (C.cancel >= 0 && C.t > C.cancel + .42)) { cam = null; return 0; }
  return w;
}
function pre(game){
  const done = [];
  // head offsets for every animating player (local + remote)
  for(const S of live){
    const h = S.head; if(!h) continue;
    let rx = 0, ry = 0, rz = 0, n = 0;
    for(const L of S.slots){ if(!L || L.quick) continue; const [a, b, c] = headAt(L.D, L.t); rx += a; ry += b; rz += c; n++; }
    if(!n) continue; rx /= n; ry /= n; rz /= n;
    if(mode() === "off") continue;
    h.rotation.x += rx; h.rotation.y += ry; h.rotation.z += rz;
    done.push([h, rx, ry, rz]);
  }
  // camera close-up (local player, Full)
  let camUndo = null;
  try {
    const w = cam ? camStep(lastDt) : 0, C = cam;
    if(w > 0 && C && game && game.camera && C.S.head){
      const c = game.camera, h = C.S.head;
      if(!VEC) VEC = c.position.constructor;
      const P0 = c.position.clone(), Q0 = c.quaternion.clone();
      const H = V3(); h.getWorldPosition(H);
      const pl = game.player, yaw = pl ? pl.yaw || 0 : 0;
      const E = H.clone(); E.y += .065;                         // eye height
      const v0 = P0.clone().sub(E), r0 = Math.max(.6, v0.length());
      const az0 = Math.atan2(v0.x, v0.z), el0 = Math.asin(cl(v0.y / r0, -1, 1));
      const dir = V3(); c.getWorldDirection(dir);
      const L0 = P0.clone().add(dir.multiplyScalar(r0));
      let az1, el1, r1;
      if(C.front){
        if(!C.side){ const rel = Math.atan2(Math.sin(az0 - yaw), Math.cos(az0 - yaw)); C.side = rel >= 0 ? 1 : -1; }   // keep the side the camera is already on
        az1 = yaw + C.side * .55; el1 = .05; r1 = 1.3;
      } else { az1 = az0 + .18; el1 = el0 * .7 + .04; r1 = Math.max(1.6, r0 * .62); }
      let da = az1 - az0; da = Math.atan2(Math.sin(da), Math.cos(da));
      const az = az0 + da * w, el = lerp(el0, el1, w), r = lerp(r0, r1, w);
      c.position.set(E.x + Math.sin(az) * Math.cos(el) * r, E.y + Math.sin(el) * r, E.z + Math.cos(az) * Math.cos(el) * r);
      const LT = L0.clone().lerp(E, w); c.lookAt(LT);
      camUndo = [c, P0, Q0];
    }
  } catch(e){ camUndo = null; }
  return { done, camUndo };
}
function post(u){
  if(!u) return;
  for(const [h, rx, ry, rz] of u.done){ h.rotation.x -= rx; h.rotation.y -= ry; h.rotation.z -= rz; }
  if(u.camUndo){ const [c, P, Q] = u.camUndo; c.position.copy(P); c.quaternion.copy(Q); try { c.updateMatrixWorld(); } catch(e){} }
}
let lastDt = 1 / 60, lastT = 0;
/*hg153{ up153 hook guard: copy the other modules' "__" marks onto a new wrapper, skip when our own wrapper is already in the chain, depth cap 32 */function hg153on(k){try{var v=W.localStorage&&W.localStorage.getItem(k);return v!=="0"&&v!=="off";}catch(e){return true;}}function hg153has(f,t){for(var i=0;f&&i<64;i++,f=f._sl153in)if(f._sl153===t||f["__"+t])return true;return false;}function hg153cap(f,dk,t){if(f&&(f[dk]|0)>=32){if(!hg153cap[t]){hg153cap[t]=1;try{console.warn("up153: "+t+" hook chain at the depth cap, not wrapping again");}catch(e){}}return true;}return false;}function hg153mark(w,f,dk,t){if(f)for(var k of Object.keys(f))if(k.startsWith("__"))w[k]=f[k];w[dk]=(f?(f[dk]|0):0)+1;w._sl153=t;w._sl153in=f||null;return w;}function hg153dd(a){if(!Array.isArray(a))return a;var s=new Set();return a.filter(function(x){if(!x)return false;var k=x.id!=null?"i"+x.id:"n"+x.name+"@"+x.at;if(s.has(k))return false;s.add(k);return true;});}/*}hg153*/
export function wrapRender(game){
  if(!game || typeof game.render !== "function" || game.render.__awk) return false;
  const HG = hg153on("slWrapGuard"); if (HG && (hg153has(game.render, "awk") || hg153cap(game.render, "__slDepth", "render"))) return false;
  const orig = game.render;
  const r = function(...a){
    let u = null;
    try { const n = (W.performance && W.performance.now()) || 0; lastDt = lastT ? Math.min(.1, Math.max(0, (n - lastT) / 1000)) : 1 / 60; lastT = n; u = pre(this); } catch(e){ u = null; }
    try { return orig.apply(this, a); } finally { try { post(u); } catch(e){} }
  };
  if (HG) hg153mark(r, orig, "__slDepth", "awk"); r.__awk = 1; r.__awkOrig = orig; game.render = r; wrapped = game;
  return true;
}
function ensureWrap(){ try { const g = W.SL && W.SL.game; if(g && (!g.render || !g.render.__awk)) wrapRender(g); } catch(e){} }

/* ------------------------------------------------------------------ up110 polish.js: hand over its eye moment + edge glow */
function polishTake(){ if(polishTouched) return; polishTouched = true; polishWas = W.__slEyePolish; if(polishWas !== false) W.__slEyePolish = false; }
function polishBack(){ if(!polishTouched) return; polishTouched = false; if(polishWas !== false) { if(polishWas === undefined) delete W.__slEyePolish; else W.__slEyePolish = polishWas; } edgeKey = ""; try { if(edge) edge.classList.remove("on"); } catch(e){} }
/* polish.js asks nothing of us, but other code can: true when the awakening owns the activation moment */
export const claim = () => mode() !== "off" && !bleach();

/* ------------------------------------------------------------------ screen: steady edge glow (same look as up110) + a brief lock vignette */
let edge = null, vig = null, edgeKey = "", vigT = -1, vigCol = "";
function dom(){
  const d = W.document; if(!d || !d.body) return false;
  if(!d.getElementById("slAwkCss")){ const s = d.createElement("style"); s.id = "slAwkCss";
    s.textContent = "#slAwkEdge{position:fixed;inset:0;z-index:5;pointer-events:none;opacity:0;transition:opacity .6s;box-shadow:inset 0 0 min(14vmin,140px) color-mix(in srgb,var(--eye) 38%,transparent),inset 0 0 min(4vmin,40px) color-mix(in srgb,var(--eye) 22%,transparent)}#slAwkEdge.on{opacity:1}#slAwkV{position:fixed;inset:0;z-index:6;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,transparent 46%,color-mix(in srgb,var(--eye) 34%,transparent) 100%)}@media (prefers-reduced-motion:reduce){#slAwkEdge{transition:none}}";
    (d.head || d.documentElement).appendChild(s); }
  if(!edge || !edge.isConnected){ edge = d.createElement("div"); edge.id = "slAwkEdge"; d.body.appendChild(edge); }
  if(!vig || !vig.isConnected){ vig = d.createElement("div"); vig.id = "slAwkV"; d.body.appendChild(vig); }
  return true;
}
const cssHex = n => "#" + (n >>> 0).toString(16).padStart(6, "0").slice(-6);
function edgeSync(pw, dt = 1 / 60){
  try {
    const S = W.SL, p = pw.p, on = !!(S && S.playing && p && p.eyesOn === true);
    let key = "";
    if(on){ const st = states.get(pw), g = eyeGroups(pw.overlay)[0], c = g && g.children[0]; key = c && c.material ? cssHex(st && st.slots[0] ? st.slots[0].col : c.material.color.getHex()) : ""; }
    if(key !== edgeKey){ edgeKey = key; if(dom()){ if(key){ edge.style.setProperty("--eye", key); edge.classList.add("on"); } else edge.classList.remove("on"); } }
    if(vigT >= 0 && dom()){ vigT += dt; const k = vigT / .5; vig.style.opacity = k >= 1 ? "0" : String((.42 * Math.sin(Math.PI * k)).toFixed(3)); if(k >= 1) vigT = -1; }
  } catch(e){}
}
function vignette(col){ try { vigCol = cssHex(col); if(dom()){ vig.style.setProperty("--eye", vigCol); vigT = 0; } } catch(e){} }

/* ------------------------------------------------------------------ settings row (Settings > Game) */
export function addSettingsRow(){
  try {
    const R = W.slSettingsRows; if(!R || typeof R.add !== "function" || R.__awk) return false;
    R.__awk = 1;
    R.add("game", d => (d.pick || d.pill) ? (d.pick || d.pill)("eyeCine", "👁 Eye Awakening", "Full: your eyes form on your face with a short camera close-up of the face. Reduced: the same eye animation, the camera never moves. Off: eyes switch on instantly (the old effect).", [["full", "Full"], ["reduced", "Reduced"], ["off", "Off"]]) : null);
    return true;
  } catch(e){ return false; }
}

/* ------------------------------------------------------------------ boot */
export function _reset(){ for(const S of states.values()) finishAll(S); states.clear(); live.clear(); cam = null; camLast = -1e9; clock = 0; edgeKey = ""; vigT = -1; polishTouched = false; }   // tests
export const _clock = () => clock;
export const api = { VER, tick, claim, mode, DESIGNS, KINDS, frame, headAt, roleOf, eyeGroups, designOf, wrapRender, camWeight, playSound, addSettingsRow, _states: states, _cam, _reset, _clock, _live: live, _pre: pre, _post: post };
W.__slAwk = api;
export function boot(){
  if(W.__slAwkIv) return W.__slAwkIv;
  const iv = setInterval(() => { try { addSettingsRow(); ensureWrap(); } catch(e){} }, 900);
  W.__slAwkIv = iv; return iv;
}
if(typeof document !== "undefined" && !W.__slAwkNoBoot){ try { boot(); } catch(e){} }
