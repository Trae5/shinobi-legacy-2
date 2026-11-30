/* ============================================================
   Shinobi Legacy: Remastered - TAILED BEAST CLOAK VISUALS (up76)

   The Tailed Beast Cloak (form "v1", 1 to 7 tails, "V2" from 4
   tails) used to draw one flat translucent sphere around the body
   plus identical cones for every beast, only the colour changed.
   This module redraws it, per beast, with original designs:
     - a chakra shell that follows the limbs (one bubbling piece per
       bone: hips, torso, head, upper/lower arms, upper/lower legs)
       with a glowing outline (back-face rim) and flame licks
     - the cloak's tails (exactly powers.tailN, never more than the
       beast's own tail count): curved, segmented, tapering tubes
       that sway, rebuilt into one merged mesh per player
     - beast features on the cloak (ears, horns, shell, fins,
       wings, eye-stalks, claws ...) and a particle style per beast
       (embers, sand, blue fire, bubbles, lava, steam, slime,
       sparks, ink, void)
     - an activation burst (shockwave rings + flash + particle
       kick), a smaller burst on each new tail, a stronger one when
       the cloak turns V2, and a fade-out when it ends

   Gameplay is untouched: this only wraps the Powers prototype's
   buildAura (what the cloak looks like) and updateVisuals (to
   animate it). Trigger, stages, tail steps, timings, stats, sync
   drain and the beast list all stay in game.js exactly as they
   were. Kurama modes (KCM 1/2, Sage+KCM, SO6P, Baryon) and the
   Eight Gates aura keep the original look. Remote players already
   run the same Powers prototype (mpx.js builds a "tw" Powers for
   every remote player from its synced beast/form/tails), so they
   get the new cloak through the same path.

   Efficiency: shared unit geometries (built once), one merged tube
   mesh (+ rim) for all tails, one Points cloud per cloak (capped,
   half on phones / low quality), no allocation per frame, every
   per-cloak geometry and material disposed when the cloak ends.
   Loaded from index.html as <script type="module" src="beast.js?v=up76">.
   ============================================================ */
const W = typeof window !== "undefined" ? window : globalThis;
export const VER = "up76";
export const STATS = { built: 0, disposed: 0, live: 0, geo: 0, geoFreed: 0, mat: 0, matFreed: 0, bursts: 0, ghosts: 0, errors: 0 };
const nowMs = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());
const lowFx = () => { try { const s = W.SL; return !!(s && (s.isTouch || (s.settings && s.settings.quality === "low") || s.perfLevel === "low")); } catch (e) { return false; } };

/* ---------- per-beast looks (keys = the game's dt ids; colour = the game's own beast colour) ---------- */
// tail: len, r0 (base radius), prof (radius profile), th0 (start pitch), curl, cp (curl power), spread (fan), sway, freq, flat (paddle), knob
// fx: particle mode. lick: "flame" | "bubble" | "spike" | "puff". feat: feature set id.
export const STYLE = {
  ninetails:  { pal: [0xff6a10, 0xffb347, 0xffe08a, 0xc03000], tail: { len: 1.35, r0: .12, prof: "fluff", th0: .5, curl: .95, cp: 1.4, spread: .3, sway: .2, freq: 3.2 }, fx: "ember", lick: "flame", feat: "fox" },
  onetail:    { pal: [0xd8b070, 0xf3dca0, 0xfff2c8, 0x3a5a9a, 0x8a6a3a], tail: { len: 1.3, r0: .18, prof: "thick", th0: .55, curl: 1.1, cp: 1, spread: .3, sway: .12, freq: 2, bands: 5 }, fx: "sand", lick: "puff", feat: "tanuki" },
  twotails:   { pal: [0x3a7bff, 0x9fd0ff, 0xe8f6ff, 0x1a2a8a], tail: { len: 1.55, r0: .095, prof: "thin", th0: .55, curl: 1.9, cp: 2.2, spread: .45, sway: .25, freq: 3.6 }, fx: "bluefire", lick: "flame", feat: "cat" },
  threetails: { pal: [0x4aa894, 0x9ef0dc, 0xd0fff4, 0x2a6a5a], tail: { len: .85, r0: .15, prof: "spike", th0: .45, curl: .45, cp: 1, spread: .55, sway: .1, freq: 1.6, knob: .18 }, fx: "bubble", lick: "bubble", feat: "turtle" },
  fourtails:  { pal: [0xd8402a, 0xff9a3a, 0xffd27a, 0x5a1a10], tail: { len: 1.45, r0: .08, prof: "thin", th0: .45, curl: 1.5, cp: 1.8, spread: .32, sway: .22, freq: 2.6, scurve: 1 }, fx: "lava", lick: "flame", feat: "ape" },
  fivetails:  { pal: [0xe8dccc, 0xffffff, 0xffffff, 0x8fb8d8], tail: { len: 1.25, r0: .1, prof: "paddle", th0: .5, curl: .9, cp: 1.2, spread: .3, sway: .2, freq: 2.2, flat: 1.1 }, fx: "steam", lick: "puff", feat: "horse" },
  sixtails:   { pal: [0xbfe8d0, 0xeafff2, 0xffffff, 0x6aa88a], tail: { len: 1.15, r0: .13, prof: "slug", th0: .45, curl: -.7, cp: 1.3, spread: .42, sway: .3, freq: 1.4 }, fx: "slime", lick: "bubble", feat: "slug" },
  seventails: { pal: [0x7ae06a, 0xc8ff9a, 0xf0ffd0, 0x2a7a3a, 0xbfffe0], tail: { len: 1.15, r0: .065, prof: "stiff", th0: .75, curl: .25, cp: 1, spread: .28, sway: .07, freq: 5, flat: .8, bands: 6 }, fx: "spark", lick: "spike", feat: "beetle" },
  eighttails: { pal: [0xb070b8, 0xe0a8ff, 0xf4dcff, 0x3a1a40, 0xf0d8f8], tail: { len: 1.45, r0: .13, prof: "tentacle", th0: .3, curl: 2.6, cp: 2.4, spread: .3, sway: .28, freq: 2, bands: 7 }, fx: "ink", lick: "bubble", feat: "oxtopus" },
  tentails:   { pal: [0x8a5ac8, 0xc8a0ff, 0xff3a5a, 0x1a0f2a], tail: { len: 1.5, r0: .11, prof: "gnarl", th0: .5, curl: .9, cp: 1.3, spread: .3, sway: .18, freq: 2.4, knob: .25 }, fx: "void", lick: "spike", feat: "god" },
};
export const FALLBACK = "ninetails";
export const styleOf = (id) => STYLE[id] || STYLE[FALLBACK];

/* ---------- features: [bone, geo, pos, rot, scale, mat, mirror, anim] (bones: hips torso head armL.sh armL.el armR.sh armR.el legL.hp ...) ---------- */
// mats: b = cloak body (solid chakra), g = glow (additive), a = accent, w = wing/fin (additive, see-through)
const CLAW = (y = -.37) => [["arm.el", "cone", [-.04, y, .05], [Math.PI * .92, 0, 0], [.022, .11, .022], "g", 1], ["arm.el", "cone", [0, y - .01, .06], [Math.PI * .92, 0, 0], [.024, .13, .024], "g", 1], ["arm.el", "cone", [.04, y, .05], [Math.PI * .92, 0, 0], [.022, .11, .022], "g", 1]];
export const FEATS = {
  fox: [["head", "cone", [.15, .4, -.02], [0, 0, -.35], [.085, .3, .06], "b", 1, "ear"], ["head", "cone", [.15, .38, .0], [0, 0, -.35], [.04, .18, .03], "g", 1, "ear"], ...CLAW(),
    ["head", "box", [.12, .02, .235], [0, 0, .25], [.08, .012, .01], "a", 1], ["head", "box", [.12, -.03, .235], [0, 0, .05], [.08, .012, .01], "a", 1]],
  tanuki: [["head", "sphere", [.18, .33, 0], [0, 0, -.3], [.1, .1, .05], "b", 1, "ear"], ["head", "sphere", [.18, .33, .012], [0, 0, -.3], [.055, .055, .045], "a", 1, "ear"],
    ["torso", "box", [.31, .55, 0], [0, 0, -.2], [.2, .07, .26], "a", 1], ["torso", "box", [.3, .62, 0], [0, 0, -.25], [.14, .05, .2], "b", 1],
    ["arm.sh", "box", [0, -.12, .078], [0, 0, .3], [.15, .025, .01], "a", 1], ["arm.sh", "box", [0, -.2, .078], [0, 0, -.3], [.15, .025, .01], "a", 1],
    ["head", "box", [0, .2, .245], [0, 0, 0], [.03, .1, .01], "a", 0], ...CLAW(-.36)],
  cat: [["head", "cone", [.16, .37, 0], [0, 0, -.55], [.11, .21, .06], "b", 1, "ear"], ["head", "cone", [.16, .36, .015], [0, 0, -.55], [.06, .13, .03], "g", 1, "ear"],
    ["head", "cone", [0, .42, -.05], [-.2, 0, 0], [.06, .28, .06], "g", 0, "flame"], ["head", "cone", [.08, .4, -.1], [-.4, 0, -.3], [.05, .22, .05], "g", 1, "flame"],
    ["arm.el", "cone", [0, -.05, -.06], [-1.9, 0, 0], [.04, .2, .04], "g", 1, "flame"], ...CLAW(-.36)],
  turtle: [["torso", "sphere", [0, .32, -.2], [0, 0, 0], [.36, .38, .17], "a", 0], ["torso", "sphere", [0, .32, -.235], [0, 0, 0], [.3, .32, .12], "b", 0],
    ["torso", "cone", [0, .5, -.34], [-Math.PI / 2, 0, 0], [.05, .2, .05], "g", 0], ["torso", "cone", [.15, .38, -.33], [-Math.PI / 2, 0, -.3], [.045, .17, .045], "g", 1],
    ["torso", "cone", [0, .24, -.35], [-Math.PI / 2, 0, 0], [.05, .2, .05], "g", 0], ["torso", "cone", [.15, .16, -.3], [-Math.PI / 2, 0, -.4], [.04, .15, .04], "g", 1],
    ["torso", "cone", [.32, .6, -.04], [0, 0, -1.2], [.05, .18, .05], "a", 1], ["head", "cone", [0, .36, -.02], [-.3, 0, 0], [.04, .14, .04], "g", 0], ["head", "cone", [0, .33, -.12], [-.8, 0, 0], [.035, .12, .035], "g", 0]],
  ape: [["head", "cone", [.1, .36, .1], [.45, 0, -.25], [.05, .17, .05], "a", 1], ["head", "box", [0, .2, .225], [0, 0, 0], [.32, .05, .06], "a", 0],
    ["arm.el", "sphere", [0, -.33, 0], [0, 0, 0], [.13, .12, .13], "b", 1], ["arm.el", "cone", [0, -.22, .09], [Math.PI, 0, 0], [.03, .14, .03], "g", 1, "drip"],
    ["arm.sh", "cone", [0, -.05, .0], [0, 0, -1.3], [.05, .16, .05], "a", 1], ["torso", "cone", [.14, .62, -.1], [-.6, 0, -.4], [.05, .2, .05], "g", 1, "flame"]],
  horse: [["head", "cone", [0, .38, .16], [.75, 0, 0], [.05, .36, .05], "a", 0], ["head", "cone", [.13, .33, .05], [.4, 0, -.5], [.035, .16, .035], "a", 1],
    ["torso", "cone", [0, .58, -.17], [-1.25, 0, 0], [.02, .26, .14], "w", 0, "fin"], ["torso", "cone", [0, .34, -.18], [-1.35, 0, 0], [.02, .22, .12], "w", 0, "fin"], ["torso", "cone", [0, .12, -.17], [-1.45, 0, 0], [.02, .16, .09], "w", 0, "fin"],
    ["head", "cone", [0, .3, -.18], [-1.1, 0, 0], [.02, .2, .1], "w", 0, "fin"], ["arm.el", "box", [0, -.3, 0], [0, 0, 0], [.13, .06, .13], "a", 1]],
  slug: [["head", "cylinder", [.08, .44, .05], [0, 0, -.2], [.02, .2, .02], "b", 1, "stalk"], ["head", "sphere", [.1, .55, .05], [0, 0, 0], [.045, .045, .045], "g", 1, "stalk"],
    ["arm.el", "sphere", [0, -.2, .07], [0, 0, 0], [.05, .07, .05], "b", 1, "drip"], ["arm.sh", "sphere", [0, -.25, -.07], [0, 0, 0], [.045, .06, .045], "b", 1, "drip"],
    ["torso", "sphere", [0, .45, .16], [0, 0, 0], [.18, .1, .05], "a", 0], ["legL.kn", "sphere", [0, -.3, .09], [0, 0, 0], [.045, .06, .045], "b", 0, "drip"]],
  beetle: [["torso", "sphere", [.2, .58, -.2], [.2, -.5, .55], [.42, .09, .02], "w", 1, "wing"], ["torso", "sphere", [.2, .43, -.2], [0, -.5, .05], [.4, .08, .02], "w", 1, "wing"], ["torso", "sphere", [.18, .28, -.2], [-.2, -.5, -.45], [.32, .07, .02], "w", 1, "wing"],
    ["head", "cone", [0, .37, .15], [.95, 0, 0], [.04, .24, .04], "a", 0], ["head", "cone", [0, .44, .3], [-.3, 0, 0], [.03, .1, .03], "g", 0],
    ["head", "cone", [.08, .0, .22], [1.7, 0, -.6], [.025, .1, .025], "a", 1], ["torso", "box", [0, .3, .15], [0, 0, 0], [.34, .04, .02], "a", 0], ["torso", "box", [0, .18, .15], [0, 0, 0], [.3, .04, .02], "a", 0]],
  oxtopus: [["head", "cone", [.22, .3, 0], [0, 0, -1.15], [.065, .24, .065], "a", 1], ["head", "cone", [.38, .45, 0], [0, 0, -.25], [.045, .22, .045], "a", 1], ["head", "cone", [.4, .6, 0], [0, 0, .35], [.03, .12, .03], "g", 1],
    ["arm.el", "torus", [0, -.08, 0], [Math.PI / 2, 0, 0], [.09, .09, .09], "a", 1], ["arm.el", "torus", [0, -.2, 0], [Math.PI / 2, 0, 0], [.085, .085, .085], "a", 1],
    ["arm.sh", "torus", [0, -.15, 0], [Math.PI / 2, 0, 0], [.1, .1, .1], "a", 1], ["head", "box", [.1, .14, .24], [0, 0, -.5], [.09, .025, .01], "a", 1]],
  god: [["head", "cone", [0, .4, .03], [0, 0, 0], [.04, .22, .04], "a", 0], ["head", "cone", [.11, .38, .0], [0, 0, -.4], [.035, .18, .035], "a", 1], ["head", "cone", [.2, .32, -.04], [0, 0, -.8], [.03, .14, .03], "a", 1],
    ["head", "sphere", [0, .17, .24], [0, 0, 0], [.07, .07, .03], "g", 0, "eye"], ["head", "torus", [0, .17, .245], [0, 0, 0], [.075, .075, .075], "a", 0, "eye"],
    ["torso", "cone", [.3, .62, -.05], [0, 0, -1.3], [.04, .2, .04], "a", 1], ["torso", "cone", [.3, .5, -.05], [0, 0, -1.6], [.035, .16, .035], "a", 1], ...CLAW(-.37)],
};
/* licks: small flickering shapes around the shell, [bone, pos, rot, scale] */
const LICKS = [["head", [0, .38, -.06], [-.25, 0, 0], [.07, .2, .07]], ["head", [.13, .3, -.08], [-.3, 0, -.4], [.05, .16, .05]], ["head", [-.13, .3, -.08], [-.3, 0, .4], [.05, .16, .05]],
  ["torso", [.28, .58, -.08], [-.3, 0, -.5], [.07, .2, .07]], ["torso", [-.28, .58, -.08], [-.3, 0, .5], [.07, .2, .07]], ["torso", [0, .55, -.2], [-.6, 0, 0], [.08, .24, .08]],
  ["arm.sh", [0, -.1, -.08], [-.6, 0, 0], [.05, .15, .05]], ["legL.hp", [0, -.15, -.1], [-.6, 0, 0], [.05, .14, .05]], ["legR.hp", [0, -.15, -.1], [-.6, 0, 0], [.05, .14, .05]]];
/* shell pieces on the rig: [bone, center, half-size] (the game's blocky rig: hips .92 up, torso box .5 tall, head sphere r .25 ...) */
export const SHELL = [["hips", [0, 0, 0], [.29, .17, .21]], ["torso", [0, .3, 0], [.35, .36, .25]], ["head", [0, .1, .02], [.33, .35, .33]],
  ["armL.sh", [0, -.15, 0], [.13, .24, .13]], ["armR.sh", [0, -.15, 0], [.13, .24, .13]], ["armL.el", [0, -.19, 0], [.12, .27, .12]], ["armR.el", [0, -.19, 0], [.12, .27, .12]],
  ["legL.hp", [0, -.2, 0], [.14, .28, .15]], ["legR.hp", [0, -.2, 0], [.14, .28, .15]], ["legL.kn", [0, -.22, 0], [.13, .3, .14]], ["legR.kn", [0, -.22, 0], [.13, .3, .14]]];
const RIM_LOW = new Set(["torso", "head", "hips"]);

/* ---------- shared unit geometries + temps (once per three.js namespace) ---------- */
let K = null;
function kit(T) {
  if (K && K.T === T) return K;
  const probe = new T.SphereGeometry(1, 3, 2), BA = probe.getAttribute("position").constructor; probe.dispose();
  K = { T, BG: Object.getPrototypeOf(T.SphereGeometry), BA,
    geo: { sphere: new T.SphereGeometry(1, 12, 9), cone: new T.ConeGeometry(1, 1, 7), box: new T.BoxGeometry(1, 1, 1), cylinder: new T.CylinderGeometry(1, 1, 1, 7), torus: new T.TorusGeometry(1, .22, 6, 16), ring: new T.RingGeometry(.86, 1, 40), lsphere: new T.SphereGeometry(1, 8, 6) },
    v: [0, 1, 2, 3, 4, 5].map(() => new T.Vector3()), c: new T.Color(), c2: new T.Color() };
  K.geo.cone.translate(0, .5, 0);   // cones grow from their base
  K.geo.cylinder.translate(0, .5, 0);
  return K;
}
export const sharedGeoCount = () => (K ? Object.keys(K.geo).length : 0);

/* ---------- small helpers ---------- */
const boneOf = (parts, key, side) => {
  if (!parts) return null;
  const k = key.replace("arm.", side < 0 ? "armL." : "armR.");
  const [a, b] = k.split(".");
  const p = parts[a]; if (!p) return null;
  return b ? (p[b] && p[b].isObject3D ? p[b] : null) : (p.isObject3D ? p : null);
};
const mix = (a, b, f) => { const r = ((a >> 16 & 255) * (1 - f) + (b >> 16 & 255) * f) | 0, g = ((a >> 8 & 255) * (1 - f) + (b >> 8 & 255) * f) | 0, l = ((a & 255) * (1 - f) + (b & 255) * f) | 0; return (r << 16) | (g << 8) | l; };
const rnd = (a, b) => a + Math.random() * (b - a);

/* ---------- tail radius profiles (s = 0 base .. 1 tip) ---------- */
const PROF = {
  fluff: (s) => (.62 + .95 * Math.sin(Math.PI * Math.min(1, s * .95 + .05) * .9)) * Math.pow(1 - s * .92, .45),
  thick: (s) => (1 - .5 * s) * (s > .88 ? Math.sqrt(Math.max(0, 1 - (s - .88) / .12)) * .9 + .1 : 1),
  thin: (s) => 1 - .72 * s,
  spike: (s) => Math.pow(1 - s * .98, .85),
  paddle: (s) => .75 + .35 * Math.sin(Math.PI * s) - (s > .9 ? (s - .9) * 6 : 0),
  slug: (s) => (1 - .65 * s) * (1 + .1 * Math.sin(s * 9)),
  stiff: (s) => 1 - .6 * s,
  tentacle: (s) => Math.pow(1 - s * .97, 1.05),
  gnarl: (s) => Math.pow(1 - s * .97, .7),
};

/* ============================================================ the cloak ============================================================ */
export function buildCloak(T, o) {
  const k = kit(T), id = o.beastId, beast = o.beast || {}, st = styleOf(id), low = !!o.low;
  const maxT = Math.max(1, Math.min(7, beast.tails || 9));
  const tailN = Math.max(1, Math.min(maxT, o.tailN | 0 || 1));
  const v2 = tailN >= 4;
  const [cBody0, cGlow, cTip, cAcc, cBand] = st.pal;
  const cBody = beast.color ? parseInt(String(beast.color).replace("#", ""), 16) : cBody0;   // the game's own beast colour
  const shellCol = v2 ? mix(cBody, 0x1a0306, .55) : cBody, rimCol = v2 ? mix(cGlow, cBody, .3) : cGlow;
  const model = o.model, parts = model && model.parts;
  const C = { id, tailN, v2, low, group: new T.Group(), mats: [], geos: [], pieces: [], anim: [], licks: [], dead: false, fade: 1, fading: false, kickT: 0, style: st };
  C.group.name = "up76cloak"; C.group.userData.up76 = C;
  // what game.js's updateVisuals pokes every frame on an aura: a stand-in it can scale and fade, never drawn
  C.group.userData.shell = { scale: { set() {} }, material: { opacity: 0 } };
  C.group.userData.op = 0;
  const mat = (col, op, add, side) => { const m = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, side: side || 0 }); m.userData.o0 = op; C.mats.push(m); STATS.mat++; return m; };
  const M = {
    shell: mat(shellCol, v2 ? .5 : .3, false), rim: mat(rimCol, v2 ? .85 : .7, true, T.BackSide),
    b: mat(v2 ? mix(cBody, 0x200408, .35) : cBody, .88, false, T.DoubleSide), g: mat(cTip, .9, true, T.DoubleSide), a: mat(v2 ? mix(cAcc, 0x000000, .3) : cAcc, .92, false, T.DoubleSide), w: mat(cGlow, .38, true, T.DoubleSide),
    lick: mat(st.lick === "puff" ? mix(cGlow, 0xffffff, .4) : cTip, .75, true, T.DoubleSide),
  };
  C.M = M;
  const attach = (bone, obj) => { bone.add(obj); C.pieces.push(obj); return obj; };
  // 1) shell + rim pieces, one per bone
  const sgeo = k.geo.sphere, fs = v2 ? 1.12 : 1;
  for (let i = 0; i < SHELL.length; i++) {
    const [bk, c, h] = SHELL[i], bone = boneOf(parts, bk, 0); if (!bone) continue;
    const m = new T.Mesh(sgeo, M.shell); m.position.set(c[0], c[1], c[2]); m.scale.set(h[0] * fs, h[1] * fs, h[2] * fs); m.renderOrder = 5; attach(bone, m);
    C.anim.push({ o: m, kind: "bub", s0: [m.scale.x, m.scale.y, m.scale.z], ph: i * 1.7 });
    if (!low || RIM_LOW.has(bk)) {
      const r = new T.Mesh(sgeo, M.rim); r.position.copy(m.position); r.scale.set(h[0] * fs * 1.16, h[1] * fs * 1.12, h[2] * fs * 1.16); r.renderOrder = 4; attach(bone, r);
      C.anim.push({ o: r, kind: "bub", s0: [r.scale.x, r.scale.y, r.scale.z], ph: i * 1.7 + .4 });
    }
  }
  // 2) beast features
  const feats = FEATS[st.feat] || FEATS.fox, ff = v2 ? 1.12 : 1, buckets = new Map();
  for (const f of feats) {
    const [bk, gk, p, r, s, mk, mirror, an] = f, sides = mirror ? [1, -1] : [1];
    for (const sd of sides) {
      const bone = boneOf(parts, bk, sd); if (!bone) continue;
      const m = new T.Mesh(k.geo[gk] || k.geo.sphere, M[mk] || M.b);
      const mx = bk.startsWith("arm.") ? 1 : sd;   // arm bones are already per side
      m.position.set(p[0] * mx, p[1], p[2]); m.rotation.set(r[0], r[1] * mx, r[2] * mx); m.scale.set(s[0] * ff, s[1] * ff, s[2] * ff); m.renderOrder = 6;
      if (an) { attach(bone, m); C.anim.push({ o: m, kind: an, s0: [m.scale.x, m.scale.y, m.scale.z], r0: [m.rotation.x, m.rotation.y, m.rotation.z], p0: [m.position.x, m.position.y, m.position.z], sd, ph: Math.random() * 6 }); }
      else { const key = bone.uuid + "|" + mk; let bk2 = buckets.get(key); if (!bk2) buckets.set(key, bk2 = { bone, mat: m.material, list: [] }); bk2.list.push(m); }
    }
  }
  // static features: one merged mesh per bone and material (fewer draw calls)
  for (const { bone, mat: fm, list } of buckets.values()) {
    if (list.length === 1) { attach(bone, list[0]); continue; }
    let nv = 0; for (const m of list) nv += m.geometry.attributes.position.count;
    const fp = new Float32Array(nv * 3), fi = [], V = k.v[5]; let o = 0;
    for (const m of list) {
      m.updateMatrix(); const P = m.geometry.attributes.position, I = m.geometry.index;
      for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i).applyMatrix4(m.matrix); fp[(o + i) * 3] = V.x; fp[(o + i) * 3 + 1] = V.y; fp[(o + i) * 3 + 2] = V.z; }
      if (I) for (let j = 0; j < I.count; j++) fi.push(I.getX(j) + o); else for (let j = 0; j < P.count; j++) fi.push(j + o);
      o += P.count;
    }
    const g = new k.BG(); g.setAttribute("position", new k.BA(fp, 3)); g.setIndex(fi); C.geos.push(g); STATS.geo++;
    const mm = new T.Mesh(g, fm); mm.renderOrder = 6; mm.userData.merged = list.length; attach(bone, mm);
  }
  // 3) flame licks / bubbles / spikes / puffs on the shell
  const lgeo = st.lick === "flame" || st.lick === "spike" ? k.geo.cone : k.geo.lsphere;
  const nL = low ? 3 : LICKS.length;
  for (let i = 0; i < nL; i++) {
    const [bk, p, r, s] = LICKS[i];
    for (const sd of bk.startsWith("arm.") ? [-1, 1] : [1]) {
      const bone = boneOf(parts, bk, sd); if (!bone) continue;
      const m = new T.Mesh(lgeo, M.lick); m.position.set(p[0], p[1], p[2]); m.rotation.set(r[0], r[1], r[2]);
      const bs = st.lick === "flame" || st.lick === "spike" ? 1 : .55; m.scale.set(s[0] * bs, s[1] * bs, s[2] * bs); m.renderOrder = 6; attach(bone, m);
      C.licks.push({ o: m, s0: [m.scale.x, m.scale.y, m.scale.z], p0: [p[0], p[1], p[2]], ph: i * 2.3 + sd });
    }
  }
  // 4) tails: one merged tube mesh (+ rim) on the hips, rewritten every frame
  const tp = st.tail, S = low ? 7 : 10, R = low ? 6 : 8, perT = S * R + 1, nV = tailN * perT;
  const pos = new Float32Array(nV * 3), rimPos = new Float32Array(nV * 3), col = new Float32Array(nV * 3), idx = [];
  for (let t = 0; t < tailN; t++) {
    const b0 = t * perT;
    for (let j = 0; j < S - 1; j++) for (let q = 0; q < R; q++) {
      const a = b0 + j * R + q, b = b0 + j * R + (q + 1) % R, c = b0 + (j + 1) * R + q, d = b0 + (j + 1) * R + (q + 1) % R;
      idx.push(a, b, c, b, d, c);
    }
    const tip = b0 + S * R;
    for (let q = 0; q < R; q++) idx.push(b0 + (S - 1) * R + q, b0 + (S - 1) * R + (q + 1) % R, tip);
    // vertex colours: body -> tip, with bands for banded beasts
    const cb = k.c.setHex(v2 ? mix(cBody, 0x200408, .4) : cBody), ct = k.c2.setHex(cTip);
    for (let j = 0; j <= S; j++) {
      const s = Math.min(1, j / (S - 1)), band = tp.bands && j < S && (Math.floor(s * tp.bands * 2) % 2 === 1);
      const f = Math.pow(s, 1.6);
      let r = cb.r + (ct.r - cb.r) * f, g = cb.g + (ct.g - cb.g) * f, bl = cb.b + (ct.b - cb.b) * f;
      if (band) { const bc = cBand != null ? cBand : cAcc; r = r * .45 + ((bc >> 16 & 255) / 255) * .55; g = g * .45 + ((bc >> 8 & 255) / 255) * .55; bl = bl * .45 + ((bc & 255) / 255) * .55; }
      const cnt = j < S ? R : 1, start = j < S ? b0 + j * R : b0 + S * R;
      for (let q = 0; q < cnt; q++) { const v = (start + q) * 3; col[v] = r; col[v + 1] = g; col[v + 2] = bl; }
    }
  }
  const mkTube = (arr, withCol) => { const g = new k.BG(); g.setAttribute("position", new k.BA(arr, 3)); if (withCol) g.setAttribute("color", new k.BA(col, 3)); g.setIndex(idx); C.geos.push(g); STATS.geo++; return g; };
  const tg = mkTube(pos, true), rg = mkTube(rimPos, false);
  const tm = mat(0xffffff, v2 ? .95 : .86, false); tm.vertexColors = true;
  const trm = mat(rimCol, v2 ? .75 : .6, true, T.BackSide);
  const tube = new T.Mesh(tg, tm), rim = new T.Mesh(rg, trm);
  tube.frustumCulled = rim.frustumCulled = false; tube.renderOrder = 6; rim.renderOrder = 4;
  const hips = boneOf(parts, "hips", 0) || C.group;
  attach(hips, tube); attach(hips, rim);
  const tbase = hips === C.group ? [0, .9, -.15] : [0, -.02, -.15];
  // Float32BufferAttribute copies its input: write into the attributes' own arrays
  C.tail = { S, R, perT, pos: tg.attributes.position.array, rimPos: rg.attributes.position.array, tg, rg, tube, rim, base: tbase, tp, len: tp.len * (v2 ? 1.15 : 1) * (1 + tailN * .03), r0: tp.r0 * (v2 ? 1.15 : 1), prof: PROF[tp.prof] || PROF.thin };
  C.tailCount = tailN;
  // 5) particles: one Points cloud
  const fx = st.fx, nP = low ? 24 : 56, ink = fx === "ink";
  const pp = new Float32Array(nP * 3).fill(-999), pc = new Float32Array(nP * 3);
  const pg = new k.BG(); pg.setAttribute("position", new k.BA(pp, 3)); pg.setAttribute("color", new k.BA(pc, 3)); C.geos.push(pg); STATS.geo++;
  const pmo = { size: { ember: .16, sand: .09, bluefire: .18, bubble: .2, lava: .15, steam: .45, slime: .16, spark: .1, ink: .2, void: .14 }[fx] || .15, vertexColors: true, transparent: true, depthWrite: false, blending: ink ? T.NormalBlending : T.AdditiveBlending, sizeAttenuation: true, opacity: ink ? .85 : 1 };
  if (o.dot) pmo.map = o.dot;
  const pm = new T.PointsMaterial(pmo); pm.userData.o0 = pmo.opacity; C.mats.push(pm); STATS.mat++;
  const pts = new T.Points(pg, pm); pts.frustumCulled = false; pts.renderOrder = 7; C.group.add(pts);
  C.pts = { n: nP, pp: pg.attributes.position.array, pc: pg.attributes.color.array, pg, pts, vel: new Float32Array(nP * 3), life: new Float32Array(nP), max: new Float32Array(nP).fill(1), orbit: new Uint8Array(nP), rad: new Float32Array(nP), base: new Float32Array(nP * 3), fx,
    cols: [cGlow, cTip, cBody, cAcc].map((h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]), acc: 0, rate: (low ? 20 : 46) * (v2 ? 1.4 : 1) };
  for (let i = 0; i < nP; i++) C.pts.life[i] = -Math.random();   // staggered start
  STATS.built++; STATS.live++;
  C.tick = (dt, t) => tickCloak(C, dt, t);
  C.dispose = () => disposeCloak(C);
  C.kick = (pow) => { C.kickT = Math.max(C.kickT, pow || 1); kickParticles(C, pow || 1); };
  tickCloak(C, 0, o.t || 0);
  return C;
}

/* ---------- per-frame (no allocations) ---------- */
function tickCloak(C, dt, t) {
  if (C.dead) return;
  if (C.kickT > 0) C.kickT = Math.max(0, C.kickT - dt * 1.4);
  const kick = C.kickT, fade = C.fade;
  // materials: pulse + fade
  const M = C.M, pulse = 1 + Math.sin(t * 7) * .08;
  M.shell.opacity = M.shell.userData.o0 * fade * (1 + Math.sin(t * 5.3) * .12 + kick * .5);
  M.rim.opacity = M.rim.userData.o0 * fade * pulse * (1 + kick * .6);
  M.lick.opacity = M.lick.userData.o0 * fade * (.8 + Math.sin(t * 11) * .2);
  for (const key of ["b", "g", "a", "w"]) M[key].opacity = M[key].userData.o0 * fade;
  for (let i = 2; i < C.mats.length; i++) { const m = C.mats[i]; if (m !== M.b && m !== M.g && m !== M.a && m !== M.w && m !== M.lick) m.opacity = m.userData.o0 * fade; }
  // shell bubbling
  for (let i = 0; i < C.anim.length; i++) {
    const a = C.anim[i], o = a.o, s0 = a.s0, ph = a.ph;
    switch (a.kind) {
      case "bub": { const w = 1 + kick * .25; o.scale.set(s0[0] * w * (1 + .06 * Math.sin(t * 6.1 + ph)), s0[1] * w * (1 + .05 * Math.sin(t * 4.7 + ph * 1.3)), s0[2] * w * (1 + .06 * Math.sin(t * 5.5 + ph * .7))); break; }
      case "ear": o.rotation.z = a.r0[2] + Math.sin(t * 2.3 + ph) * .06 * a.sd; break;
      case "flame": o.scale.set(s0[0] * (1 + .15 * Math.sin(t * 13 + ph)), s0[1] * (1 + .35 * Math.sin(t * 9 + ph)), s0[2]); break;
      case "drip": { const u = (t * .9 + ph) % 1; o.position.y = a.p0[1] - u * .12; o.scale.set(s0[0] * (1 - u * .5), s0[1] * (1 + u * .6), s0[2] * (1 - u * .5)); break; }
      case "wing": o.rotation.z = a.r0[2] * a.sd + Math.sin(t * 26 + ph) * .28 * a.sd; o.rotation.y = a.r0[1] * a.sd + Math.sin(t * 26 + ph) * .12 * a.sd; break;
      case "fin": o.rotation.x = a.r0[0] + Math.sin(t * 3 + a.p0[1] * 6) * .12; break;
      case "stalk": o.rotation.z = a.r0[2] * a.sd + Math.sin(t * 2 + ph) * .15; break;
      case "eye": o.scale.set(s0[0] * pulse, s0[1] * pulse, s0[2]); break;
    }
  }
  // licks
  const lk = C.style.lick;
  for (let i = 0; i < C.licks.length; i++) {
    const L = C.licks[i], o = L.o, s0 = L.s0;
    if (lk === "flame" || lk === "spike") { const f = lk === "flame" ? 1 + .45 * Math.sin(t * 12 + L.ph) : 1 + .12 * Math.sin(t * 4 + L.ph); o.scale.set(s0[0] * (2 - f) * .9 + s0[0] * .1, s0[1] * f, s0[2] * (2 - f) * .9 + s0[2] * .1); }
    else { const u = (t * (lk === "puff" ? .7 : 1.1) + L.ph * .37) % 1, g = lk === "puff" ? .6 + u * 1.2 : .4 + Math.sin(u * Math.PI) * .9; o.scale.set(s0[0] * g, s0[1] * g, s0[2] * g); o.position.y = L.p0[1] + u * .1; }
  }
  // tails
  writeTails(C, t);
  // particles
  stepParticles(C, dt);
}

function writeTails(C, t) {
  const k = K, TL = C.tail, { S, R, perT, pos, rimPos, tp, prof } = TL, n = C.tailCount, seg = TL.len / (S - 1);
  const P = k.v[0], D = k.v[1], A = k.v[2], B = k.v[3], UP = k.v[4]; UP.set(0, 0, 1);
  // fan: tails leave the lower back and splay around the back axis like a hand of cards (psi = 0 straight up,
  // +-psi leaning out to the sides); el = elevation from the back axis (0 = straight back, pi/2 = straight up)
  const amp = 1 + C.kickT * 1.5, fanMax = n > 1 ? Math.min(1.45, tp.spread * (n - 1) * .55 + .35) : 0;
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, b0 = i * perT;
    P.set(TL.base[0] + u * .06, TL.base[1] + (1 - Math.abs(u)) * .03, TL.base[2]);
    for (let j = 0; j < S; j++) {
      const s = j / (S - 1);
      const el = tp.th0 + tp.curl * Math.pow(s, tp.cp) + tp.sway * amp * Math.sin(t * tp.freq - j * .6 + i * 1.3) * (.4 + s);
      const psi = u * fanMax * (1 + .25 * s) + tp.sway * amp * .9 * Math.sin(t * tp.freq * .8 - j * .5 + i * 2.1) * s + (tp.scurve ? Math.sin(s * 5 + t * 2 + i) * .3 * s : 0);
      const se = Math.sin(el), ce = Math.cos(el);
      D.set(Math.sin(psi) * se, Math.cos(psi) * se, -ce);
      // ring basis (a x b = d)
      // parallel-transported ring basis: smooth along the tail, never degenerate (a x b = d)
      if (j === 0) A.set(1, 0, 0);
      A.addScaledVector(D, -A.dot(D)); if (A.lengthSq() < 1e-8) { A.crossVectors(D, UP); if (A.lengthSq() < 1e-8) A.set(0, 1, 0).addScaledVector(D, -D.y); }
      A.normalize(); B.crossVectors(D, A);
      let r = TL.r0 * Math.max(.06, prof(s));
      if (tp.knob) r *= 1 + tp.knob * Math.max(0, Math.sin(s * 22 + i));
      if (C.style.tail.prof === "fluff") r *= 1 + .06 * Math.sin(t * 8 + j + i);
      const fl = tp.flat ? 1 + tp.flat * s : 1, fb = tp.flat ? 1 - .45 * tp.flat * s : 1;
      for (let q = 0; q < R; q++) {
        const al = q / R * Math.PI * 2, ca = Math.cos(al), sa = Math.sin(al), v = (b0 + j * R + q) * 3;
        const ox = (A.x * ca * fl + B.x * sa * fb) * r, oy = (A.y * ca * fl + B.y * sa * fb) * r, oz = (A.z * ca * fl + B.z * sa * fb) * r;
        pos[v] = P.x + ox; pos[v + 1] = P.y + oy; pos[v + 2] = P.z + oz;
        rimPos[v] = P.x + ox * 1.3; rimPos[v + 1] = P.y + oy * 1.3; rimPos[v + 2] = P.z + oz * 1.3;
      }
      if (j < S - 1) P.addScaledVector(D, seg);
      else { const v = (b0 + S * R) * 3, tl = r * 2.2 + .04; pos[v] = P.x + D.x * tl; pos[v + 1] = P.y + D.y * tl; pos[v + 2] = P.z + D.z * tl; rimPos[v] = P.x + D.x * tl * 1.35; rimPos[v + 1] = P.y + D.y * tl * 1.35; rimPos[v + 2] = P.z + D.z * tl * 1.35; }
    }
  }
  TL.tg.attributes.position.needsUpdate = true; TL.rg.attributes.position.needsUpdate = true;
}

function spawn(Pt, i, kick) {
  const p = Pt.pp, v = Pt.vel, c = Pt.base, j = i * 3, fx = Pt.fx, a = Math.random() * Math.PI * 2;
  let r = rnd(.12, .38), y = rnd(.25, 1.9), life = rnd(.5, .9), col = Pt.cols[Math.random() < .5 ? 0 : 1];
  let vx = Math.cos(a) * .2, vy = rnd(1, 2), vz = Math.sin(a) * .2;
  switch (fx) {
    case "sand": r = rnd(.5, .85); y = rnd(.05, 1.6); life = rnd(1.2, 2); vx = a; vy = rnd(2.2, 3.6) * (Math.random() < .5 ? 1 : -1); vz = rnd(-.2, .5); col = Pt.cols[Math.random() < .6 ? 2 : 3]; break;
    case "bluefire": vy = rnd(1.6, 2.8); life = rnd(.35, .7); break;
    case "bubble": r = rnd(.3, .5); vy = rnd(.35, .8); vx = Math.cos(a) * .1; vz = Math.sin(a) * .1; life = rnd(1, 1.6); break;
    case "lava": vy = rnd(1.8, 3.2); life = rnd(.6, 1); vx = Math.cos(a) * .8; vz = Math.sin(a) * .8; col = Pt.cols[Math.random() < .5 ? 2 : 1]; break;
    case "steam": vy = rnd(.5, .9); vx = Math.cos(a) * .35; vz = Math.sin(a) * .35; life = rnd(1.1, 1.7); col = Pt.cols[Math.random() < .7 ? 0 : 3]; break;
    case "slime": if (Math.random() < .55) { vy = rnd(-1.1, -.5); life = rnd(.5, .8); } else { vy = rnd(.3, .6); life = rnd(.8, 1.2); } r = rnd(.28, .42); col = Pt.cols[Math.random() < .5 ? 2 : 0]; break;
    case "spark": vx = rnd(-1.6, 1.6); vy = rnd(-.4, 1.8); vz = rnd(-1.6, 1.6); life = rnd(.2, .45); r = rnd(.3, .55); break;
    case "ink": r = rnd(.4, .7); vx = a; vy = rnd(1.4, 2.4); vz = rnd(.1, .4); life = rnd(.9, 1.4); col = Pt.cols[Math.random() < .65 ? 3 : 2]; break;
    case "void": r = rnd(1, 1.3); vx = -Math.cos(a) * 1.3; vy = rnd(-.2, .3); vz = -Math.sin(a) * 1.3; life = rnd(.6, .9); col = Pt.cols[Math.random() < .2 ? 1 : (Math.random() < .5 ? 2 : 3)]; break;
  }
  if (kick) { const s = rnd(2.5, 4.5) * kick; r = .2; y = rnd(.6, 1.4); vx = Math.cos(a) * s; vz = Math.sin(a) * s; vy = rnd(.5, 2); life = rnd(.35, .6); col = Pt.cols[1]; }
  p[j] = Math.cos(a) * r; p[j + 1] = y; p[j + 2] = Math.sin(a) * r;
  v[j] = vx; v[j + 1] = vy; v[j + 2] = vz; c[j] = col[0]; c[j + 1] = col[1]; c[j + 2] = col[2];
  Pt.life[i] = life; Pt.max[i] = life;
  Pt.orbit[i] = !kick && (fx === "sand" || fx === "ink") ? 1 : 0;
  if (Pt.orbit[i]) { v[j] = a; Pt.rad[i] = r; }
}
function kickParticles(C, pow) { const Pt = C.pts; for (let i = 0; i < Pt.n; i++) spawn(Pt, i, pow); }
function stepParticles(C, dt) {
  const Pt = C.pts, p = Pt.pp, v = Pt.vel, c = Pt.pc, b = Pt.base, fx = Pt.fx, fade = C.fade;
  Pt.acc += dt * Pt.rate * (C.fading ? 0 : 1);
  for (let i = 0; i < Pt.n; i++) {
    const j = i * 3;
    if (Pt.life[i] <= 0) {
      if (Pt.life[i] < 0) { Pt.life[i] += dt; if (Pt.life[i] < 0) { p[j + 1] = -999; c[j] = c[j + 1] = c[j + 2] = 0; continue; } Pt.life[i] = 0; }
      if (Pt.acc >= 1) { Pt.acc -= 1; spawn(Pt, i, 0); } else { p[j + 1] = -999; c[j] = c[j + 1] = c[j + 2] = 0; continue; }
    }
    Pt.life[i] -= dt;
    if (Pt.orbit[i]) {
      v[j] += v[j + 1] * dt * .5; const r = Pt.rad[i] * (fx === "ink" ? 1 - .2 * (1 - Pt.life[i] / Pt.max[i]) : 1);
      p[j] = Math.cos(v[j]) * r; p[j + 2] = Math.sin(v[j]) * r; p[j + 1] += (fx === "ink" ? v[j + 2] * 1.6 : v[j + 2]) * dt;
    } else {
      p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
      if (fx === "lava") v[j + 1] -= 5 * dt;
      if (fx === "bubble") { p[j] += Math.sin(Pt.life[i] * 9 + i) * .2 * dt; }
      if (fx === "steam") { v[j] *= 1 + dt * .6; v[j + 2] *= 1 + dt * .6; }
      if (fx === "void") { v[j] *= 1 - dt * 1.2; v[j + 2] *= 1 - dt * 1.2; v[j + 1] += dt * .8; }
    }
    if (Pt.life[i] <= 0) { Pt.life[i] = 0; p[j + 1] = -999; c[j] = c[j + 1] = c[j + 2] = 0; continue; }
    const f = Math.sin(Math.PI * (1 - Pt.life[i] / Pt.max[i])) * fade, ff = fx === "ink" ? 1 : f;
    c[j] = b[j] * ff; c[j + 1] = b[j + 1] * ff; c[j + 2] = b[j + 2] * ff;
  }
  Pt.pts.material.opacity = Pt.pts.material.userData.o0 * fade;
  Pt.pg.attributes.position.needsUpdate = true; Pt.pg.attributes.color.needsUpdate = true;
}

function disposeCloak(C) {
  if (C.dead) return; C.dead = true;
  for (const o of C.pieces) o.parent && o.parent.remove(o);
  C.group.parent && C.group.parent.remove(C.group);
  for (const g of C.geos) { g.dispose(); STATS.geoFreed++; }
  for (const m of C.mats) { m.dispose(); STATS.matFreed++; }
  C.pieces.length = 0; C.anim.length = 0; C.licks.length = 0; C.geos.length = 0; C.mats.length = 0;
  STATS.disposed++; STATS.live--;
}

/* ============================================================ bursts ============================================================ */
export function burst(T, parent, opt = {}) {
  const k = kit(T), big = opt.big ? 1 : 0, R = opt.r || (big ? 3.6 : 2), col = opt.color || 0xffffff, tip = opt.tip || 0xffffff;
  const B = { mats: [], meshes: [], t: 0, dur: big ? .75 : .5, dead: false, R };
  const mat = (c, op) => { const m = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }); m.userData.o0 = op; B.mats.push(m); STATS.mat++; return m; };
  const ring = new T.Mesh(k.geo.ring, mat(col, .9)); ring.rotation.x = -Math.PI / 2; ring.position.y = .08; ring.userData.k = "ring";
  const flash = new T.Mesh(k.geo.sphere, mat(tip, big ? .85 : .55)); flash.position.y = 1.05; flash.userData.k = "flash";
  B.meshes.push(ring, flash);
  if (big) { const r2 = new T.Mesh(k.geo.ring, mat(tip, .7)); r2.rotation.x = -Math.PI / 2; r2.position.y = 1.05; r2.userData.k = "ring2"; B.meshes.push(r2);
    const col2 = new T.Mesh(k.geo.cylinder, mat(col, .5)); col2.userData.k = "col"; B.meshes.push(col2); }
  for (const m of B.meshes) { m.renderOrder = 8; m.frustumCulled = false; parent.add(m); }
  B.tick = (dt) => {
    if (B.dead) return true; B.t += dt; const u = Math.min(1, B.t / B.dur), e = 1 - Math.pow(1 - u, 3);
    for (const m of B.meshes) {
      const kk = m.userData.k, mt = m.material;
      if (kk === "ring") { const s = .3 + e * B.R; m.scale.set(s, s, s); mt.opacity = mt.userData.o0 * (1 - u); }
      else if (kk === "ring2") { const s = .2 + Math.min(1, u * 1.6) * B.R * .55; m.scale.set(s, s, s); mt.opacity = mt.userData.o0 * Math.max(0, 1 - u * 1.5); }
      else if (kk === "flash") { const s = .35 + Math.min(1, u * 2.5) * (big ? 1.5 : .9); m.scale.set(s, s * 1.25, s); mt.opacity = mt.userData.o0 * Math.max(0, 1 - u * 2); }
      else if (kk === "col") { const s = .45 * (1 - u) + .05; m.scale.set(s, 3.2 * Math.min(1, u * 3), s); mt.opacity = mt.userData.o0 * (1 - u); }
    }
    if (u >= 1) { B.dispose(); return true; } return false;
  };
  B.dispose = () => { if (B.dead) return; B.dead = true; for (const m of B.meshes) m.parent && m.parent.remove(m); for (const m of B.mats) { m.dispose(); STATS.matFreed++; } B.meshes.length = 0; B.mats.length = 0; };
  STATS.bursts++;
  return B;
}

/* ============================================================ hooks on the game's Powers prototype ============================================================ */
const LIVE = new Set();
const FADE_S = .45;
function stateOf(self) { return self.__u76 || (self.__u76 = { cloak: null, ghosts: [], bursts: [], on: false, tail: 0, last: nowMs(), err: 0 }); }
function beastIdOf(self) { try { const pw = self.pw; return pw && pw.beast ? String(pw.beast) : null; } catch (e) { return null; } }
function wants(self, r) { return !!(self.cloak && r && (self.form || "v1") === "v1" && !W.__SLup76off); }

export function auraHook(self, r, orig, T, opt = {}) {
  const st = stateOf(self); st.last = nowMs(); LIVE.add(st);
  const want = wants(self, r), prev = st.cloak; st.cloak = null;
  let C = null;
  const model = self.pl && self.pl.model, root = model && model.root;
  if (want && root && st.err < 3) {
    try { C = buildCloak(T, { beastId: beastIdOf(self), beast: r, tailN: self.tailN, model, low: opt.low ? opt.low() : lowFx(), dot: opt.dot ? opt.dot() : null, t: self.t || 0 }); }
    catch (e) { STATS.errors++; st.err++; C = null; try { console.warn("up76 beast cloak:", e && e.message); } catch (x) {} }
  }
  let out;
  if (C) { self.tails = []; self.orbMesh = []; out = C.group; st.cloak = C; }
  else out = orig.call(self, r);
  if (prev) {
    const sameRoot = prev.root === root && root;
    if (!(want && C) && sameRoot && !prev.dead) { prev.fading = true; prev.fadeT = FADE_S; root.add(prev.group); st.ghosts.push(prev); STATS.ghosts++; }
    else prev.dispose();
  }
  if (C) {
    C.root = root;
    const tn = C.tailCount, pal = C.style.pal;
    if (!st.on) { st.bursts.push(burst(T, root, { big: 1, color: parseInt(String(r.color || "#ff6a10").replace("#", ""), 16), tip: pal[2] })); C.kick(1); }
    else if (tn > st.tail) { const v2now = tn >= 4 && st.tail < 4; st.bursts.push(burst(T, root, { big: v2now ? 1 : 0, r: v2now ? 4.2 : 2.2, color: v2now ? mix(pal[0], 0x200408, .4) : pal[1], tip: pal[2] })); C.kick(v2now ? 1.2 : .6); }
  }
  st.on = !!C; st.tail = C ? C.tailCount : 0;
  return out;
}

export function tickHook(self, e) {
  const st = self.__u76; if (!st) return;
  st.last = nowMs();
  const dt = Math.max(0, Math.min(.1, +e || 0)), t = self.t || 0;
  const C = st.cloak;
  if (C) { if (self.aura !== C.group && !C.dead) { C.dispose(); st.cloak = null; st.on = false; st.tail = 0; } else C.tick(dt, t); }
  for (let i = st.ghosts.length - 1; i >= 0; i--) { const g = st.ghosts[i]; g.fadeT -= dt; g.fade = Math.max(0, g.fadeT / FADE_S); g.tick(dt, t); if (g.fadeT <= 0) { g.dispose(); st.ghosts.splice(i, 1); } }
  for (let i = st.bursts.length - 1; i >= 0; i--) if (st.bursts[i].tick(dt)) st.bursts.splice(i, 1);
}

export function disposeState(st) {
  if (!st) return; st.cloak && st.cloak.dispose(); st.cloak = null;
  for (const g of st.ghosts) g.dispose(); st.ghosts.length = 0;
  for (const b of st.bursts) b.dispose(); st.bursts.length = 0; st.on = false; st.tail = 0; LIVE.delete(st);
}
// a remote player who left never calls updateVisuals again: free its cloak after a few seconds
export function sweep(maxIdleMs = 4000) { const n = nowMs(); let k = 0; for (const st of [...LIVE]) if (n - st.last > maxIdleMs) { disposeState(st); k++; } return k; }

export function install(proto, T, opt = {}) {
  if (!proto || !T) return false;
  if (proto.__u76hook) return true;
  const ob = proto.buildAura, ov = proto.updateVisuals;
  if (typeof ob !== "function" || typeof ov !== "function") return false;
  Object.defineProperty(proto, "__u76hook", { value: { ob, ov }, configurable: true });
  proto.buildAura = function (r) { return auraHook(this, r, ob, T, opt); };
  proto.updateVisuals = function (e) { const res = ov.call(this, e); try { tickHook(this, e); } catch (x) { STATS.errors++; STATS.lastError = String(x && x.message || x); try { disposeState(this.__u76); } catch (y) {} this.__u76 = null; } return res; };
  return true;
}
export function uninstall(proto) { const h = proto && proto.__u76hook; if (!h) return false; proto.buildAura = h.ob; proto.updateVisuals = h.ov; delete proto.__u76hook; return true; }

/* ---------- boot: wait for the game ---------- */
function boot() {
  let tries = 0;
  const go = () => {
    tries++;
    try {
      const g = W.SL && W.SL.game, pw = g && g.powers, ctx = W.__SL2cctx ? W.__SL2cctx() : null;
      if (pw && ctx && ctx.T3) {
        const proto = Object.getPrototypeOf(pw);
        if (install(proto, ctx.T3, { dot: ctx.softDot ? () => ctx.softDot() : null, low: lowFx })) {
          W.SLBeastFx = { VER, STATS, STYLE, sweep, off: (v) => { W.__SLup76off = !!v; } };
          if (W.setInterval) W.setInterval(() => { try { sweep(); } catch (e) {} }, 2500);
          return;
        }
      }
    } catch (e) {}
    if (tries < 600 && W.setTimeout) W.setTimeout(go, 500);
  };
  go();
}
if (!W.__up76NoBoot && typeof document !== "undefined") boot();
