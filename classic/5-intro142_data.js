/* up142 "THE LIVING SHINOBI CHRONICLES": the cinematic intro's pure data and math (no DOM, no THREE, Node-testable).
   Everything the director shows is a pure function of the master time t (seconds from the first frame):
   camAt(t), actorAt(id, t), lightAt(t), fogAt(t), dofAt(t), subsAt(t). Nothing accumulates frame to frame, so a
   frame hitch, a slow phone or a seek can never put the camera, the actors and the music out of step: every frame
   simply samples the same clock (the audio clock while sound runs, the frame timer otherwise).
   Names and designs are original. Kill switch: window.__slIntro142 / localStorage slIntro142 (off wins). */
export const VERSION = "up142";
export const TITLE = "THE LIVING SHINOBI CHRONICLES";

/* ---------------------------------------------------------------- the switch
   on : window.__slIntro142 === true | "1"   or   localStorage slIntro142 === "1" | "true"
   off: window.__slIntro142 === false | "0"  or   localStorage slIntro142 === "0" | "false"   (off always wins)
   anything else: off (the existing intro plays exactly as before). */
export function switchOn(w, lsVal){
  const off = v => v === false || v === "0" || v === "false", on = v => v === true || v === "1" || v === "true";
  if(off(w) || off(lsVal)) return false;
  return on(w) || on(lsVal);
}
export function switchFromEnv(W){
  let l = null; try{ l = W.localStorage ? W.localStorage.getItem("slIntro142") : null; }catch(e){}
  return switchOn(W.__slIntro142, l);
}

/* ---------------------------------------------------------------- math */
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, k) => a + (b - a) * k;
export const EASE = {
  lin: k => k,
  io: k => k * k * (3 - 2 * k),                                   // smoothstep
  io2: k => k * k * k * (k * (k * 6 - 15) + 10),                  // smootherstep: zero velocity AND acceleration at the ends
  out: k => 1 - (1 - k) * (1 - k) * (1 - k),
  in: k => k * k * k,
  expo: k => k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.pow(2, -10 * k)
};
const L3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
/* deterministic value noise (handheld camera sway, wind gusts): same t, same value */
export function noise1(x){ const i = Math.floor(x), f = x - i, h = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }; const u = f * f * (3 - 2 * f); return lerp(h(i), h(i + 1), u) * 2 - 1; }

/* ---------------------------------------------------------------- the story: 8 scenes, 80 s
   set: which built environment the scene plays in. cut: the transition INTO the scene.
   music: the score section that starts at the scene's first frame. Narration is subtitles only (owner decision). */
export const SET_ORIGIN = { village: [0, 0, 0], valley: [400, 0, 0], void: [-400, 0, 0] };
export const SCENES = [
  { id: "prologue", t0: 0,  dur: 8,  set: "village", cut: "fade",  music: "dawn",    title: null },
  { id: "village",  t0: 8,  dur: 11, set: "village", cut: "cloud", music: "village", title: ["KAZEYAMA", "Village Hidden in the Wind Peaks"] },
  { id: "training", t0: 19, dur: 11, set: "village", cut: "ink",   music: "train",   title: ["THE TRAINING GROUNDS", "Two brothers, one promise"] },
  { id: "rift",     t0: 30, dur: 9,  set: "village", cut: "fade",  music: "rift",    title: null },
  { id: "confront", t0: 39, dur: 11, set: "valley",  cut: "ink",   music: "storm",   title: ["THE BROKEN VALLEY", "Where the brothers met again"] },
  { id: "creature", t0: 50, dur: 12, set: "valley",  cut: "dark",  music: "dread",   title: null },
  { id: "clash",    t0: 62, dur: 8,  set: "valley",  cut: "flash", music: "clash",   title: null },
  { id: "title",    t0: 70, dur: 10, set: "void",    cut: "white", music: "anthem",  title: null }
];
export const LEN = SCENES[SCENES.length - 1].t0 + SCENES[SCENES.length - 1].dur;   // 80
export function sceneAt(t){ for(let i = SCENES.length - 1; i >= 0; i--) if(t >= SCENES[i].t0) return SCENES[i]; return SCENES[0]; }
export function sceneIndex(t){ return SCENES.indexOf(sceneAt(t)); }

/* ---------------------------------------------------------------- camera: per scene, keyed shots (scene-local times)
   each key: [t, pos, look, fov, ease, shake]. Between keys: eased interpolation. Shot kinds are named for the report. */
const V = SET_ORIGIN.valley, O = SET_ORIGIN.void;
const vp = (x, y, z) => [V[0] + x, V[1] + y, V[2] + z], op = (x, y, z) => [O[0] + x, O[1] + y, O[2] + z];
export const SHOTS = {
  prologue: { kind: "aerial descent through the cloud sea", keys: [
    [0, [-30, 150, 150], [0, 60, -40], 50, "io2", 0],
    [8, [-6, 62, 92], [0, 14, -10], 46, "io2", 0] ] },
  village: { kind: "aerial pan over the roofs, then a tracking shot down the lantern street", keys: [
    [0, [-6, 62, 92], [0, 14, -10], 46, "io2", 0],
    [4.5, [34, 30, 46], [0, 6, -18], 44, "io2", .02],
    [5.5, [16, 3.2, 30], [2, 2.4, 4], 40, "io", .03],          // crane down onto the street (hard bend in the curve = the "reveal")
    [11, [6, 2.6, 12], [-2, 2.1, -14], 38, "io2", .035] ] },
  training: { kind: "tracking shot around the training post, slow push-in, rooftop reveal", keys: [
    [0, [12, 2.2, 26], [20, 1.4, 15], 42, "io2", .02],
    [4.2, [27, 1.6, 21], [20, 1.3, 15], 36, "io2", .025],
    [7, [16, 3.0, 9], [24, 6.4, 4], 34, "io2", .02],           // pan up to Violet on the roof
    [11, [19.5, 5.6, 9.5], [24, 6.6, 4], 26, "io", .015] ] },  // slow zoom
  rift: { kind: "dusk dolly along the gate path", keys: [
    [0, [8, 4.5, 2], [0, 2, -16], 44, "io2", .02],
    [5, [3, 1.8, -8], [0, 1.6, -28], 40, "io2", .03],
    [9, [0, 2.6, -16], [0, 3, -44], 46, "io", .02] ] },
  confront: { kind: "wide establishing, focus pull between the brothers, low-angle push", keys: [
    [0, vp(-34, 18, 40), vp(0, 2, 0), 48, "io2", .02],
    [3.5, vp(-8, 2.2, 12), vp(0, 1.6, 0), 40, "io2", .03],
    [7.5, vp(7, 1.5, 7), vp(-2, 1.7, -1), 34, "io2", .04],
    [11, vp(2, .9, 9), vp(0, 2.4, -2), 30, "io", .05] ] },
  creature: { kind: "slow creep-in, rack focus to the fog, low-angle reveal behind Crimson", keys: [
    [0, vp(0, 1.4, 12), vp(0, 1.8, 0), 34, "io2", .01],
    [5, vp(-3, 1.1, 8), vp(0, 4, -30), 40, "io2", .015],
    [9, vp(-4, .45, 6), vp(0, 14, -44), 52, "io2", .03],
    [12, vp(-5, .4, 5), vp(0, 18, -48), 56, "io", .05] ] },
  clash: { kind: "aerial orbit as the brothers charge, snap-zoom at impact", keys: [
    [0, vp(24, 14, 18), vp(0, 2, 0), 46, "io2", .03],
    [3.2, vp(18, 8, -20), vp(0, 2, 0), 44, "io2", .04],
    [5.6, vp(-14, 5, -12), vp(0, 2.2, 0), 40, "io2", .06],
    [6.6, vp(-5, 3, -4), vp(0, 2.2, 0), 26, "out", .18],
    [8, vp(-6, 3.4, -5), vp(0, 2.3, 0), 30, "io", .08] ] },
  title: { kind: "controlled crane up through embers to the title", keys: [
    [0, op(0, 1.2, 16), op(0, 2, 0), 40, "io2", 0],
    [6, op(0, 4.5, 13), op(0, 5.5, 0), 38, "io2", 0],
    [10, op(0, 5.2, 11.5), op(0, 6, 0), 36, "io", 0] ] }
};
function sampleKeys(keys, lt){
  if(lt <= keys[0][0]) return { pos: keys[0][1].slice(), look: keys[0][2].slice(), fov: keys[0][3], shake: keys[0][5] };
  for(let i = 0; i < keys.length - 1; i++){ const a = keys[i], b = keys[i + 1];
    if(lt <= b[0]){ const k = (EASE[b[4]] || EASE.io)(clamp((lt - a[0]) / Math.max(1e-6, b[0] - a[0])));
      return { pos: L3(a[1], b[1], k), look: L3(a[2], b[2], k), fov: lerp(a[3], b[3], k), shake: lerp(a[5], b[5], k) }; } }
  const z = keys[keys.length - 1]; return { pos: z[1].slice(), look: z[2].slice(), fov: z[3], shake: z[5] };
}
/* camera at master time t: {pos, look, fov, roll}. Handheld sway is deterministic noise, never accumulated. */
export function camAt(t, o = {}){
  t = clamp(t, 0, LEN); const S = sceneAt(t), c = sampleKeys(SHOTS[S.id].keys, t - S.t0), amp = c.shake * (o.calm ? .3 : 1);
  const hit = impactShake(t) * (o.calm ? .4 : 1);
  c.pos[0] += noise1(t * .7) * amp + noise1(t * 23) * hit; c.pos[1] += noise1(t * .6 + 9) * amp * .6 + noise1(t * 21 + 4) * hit;
  c.look[0] += noise1(t * .5 + 3) * amp * .5; c.roll = noise1(t * .4 + 7) * amp * .08; c.scene = S.id; return c;
}

/* ---------------------------------------------------------------- impacts (dramatic hits): master times */
export const IMPACTS = [
  { t: 47.6, v: .6, k: "clang" }, { t: 48.6, v: .75, k: "clang" }, { t: 49.4, v: .9, k: "clangHeavy" },
  { t: 68.5, v: 1.3, k: "mega" }
];
export function impactShake(t){ let s = 0; for(const i of IMPACTS){ const d = t - i.t; if(d >= 0 && d < .6) s += i.v * .22 * (1 - d / .6) * (1 - d / .6); } return s; }

/* ---------------------------------------------------------------- actors
   A = Crimson (the elder, ember eyes), B = Violet (the younger, silver hair). Same brothers as the old intro,
   new staging. Keys: [t(master), x, z, pose, face(yaw rad) , y]. Position is interpolated; pose switches at the key. */
export const LOOKS = {
  A: { name: "Crimson", col: "#ff6a3a", ap: { style: "blocky", body: "male", build: "athletic", hairstyle: "spiky", hair: "#2a1014", eyes: "#d8201c", outfit: "#22161a", skin: "#e6bb98", headband: "forehead", village: "cloud", face: "sharp", height: 1.02 } },
  B: { name: "Violet", col: "#b48cff", ap: { style: "blocky", body: "male", build: "slim", hairstyle: "long", hair: "#c9cde4", eyes: "#7a3cff", outfit: "#16203e", skin: "#e9c4a4", headband: "neck", village: "mist", face: "strong", height: 1.04 } }
};
export const SPEAKERS = { n: ["", "#f3e6c8"], c: ["CRIMSON", "#ffa04a"], v: ["VIOLET", "#c9a8ff"] };
const P = Math.PI;
export const TRACKS = {
  A: [
    [0, 19, 13, "hide", 0],                       // off-screen until training
    [19, 19, 13, "train", -P / 2.2], [27, 19, 13, "train", -P / 2.2],
    [27.01, 19, 13, "look", -P * .8], [30, 19, 13, "look", -P * .8],
    [30.01, 2, -4, "idle", P], [33.2, 2, -4, "idle", P], [33.21, 2, -4, "run", P], [36.5, .6, -22, "run", P], [36.51, .6, -22, "stance", P], [39, .6, -22, "stance", P],
    [39.01, V[0] - 4, 2, "stance", P / 2], [47, V[0] - 4, 2, "stance", P / 2], [47.4, V[0] - 1, 1.2, "strike", P / 2], [49.8, V[0] - 1.2, 1.2, "strike", P / 2],
    [49.81, V[0] - 1.8, 1.4, "stance", P / 2], [50, V[0] - 1.8, 1.4, "stance", P / 2], [52, V[0] - 1.8, 1.4, "kneel", P / 2], [57, V[0] - 1.8, 1.4, "kneel", P / 2],
    [58, V[0] - 1.8, 1.4, "rise", P / 2], [62, V[0] - 1.8, 1.4, "rise", P / 2],
    [62.01, V[0] - 8, 0, "stance", P / 2], [64.5, V[0] - 8, 0, "stance", P / 2], [64.51, V[0] - 8, 0, "dash", P / 2], [68.4, V[0] - .7, 0, "dash", P / 2], [68.41, V[0] - .7, 0, "strike", P / 2], [70, V[0] - .7, 0, "strike", P / 2],
    [70.01, O[0] - 1.6, 2, "hero", .25], [80, O[0] - 1.6, 2, "hero", .25] ],
  B: [
    [0, 0, 0, "hide", 0],
    [19, 24, 4, "perch", P * .9], [30, 24, 4, "perch", P * .9],
    [30.01, 0, -12, "walk", P], [39, 0, -30, "walk", P],
    [39.01, V[0] + 4, 2, "stance", -P / 2], [47, V[0] + 4, 2, "stance", -P / 2], [47.4, V[0] + 1, 1.2, "strike", -P / 2], [49.8, V[0] + 1.2, 1.2, "strike", -P / 2],
    [49.81, V[0] + 5, 2.5, "idle", -P / 2], [62, V[0] + 5, 2.5, "look", -P / 2],
    [62.01, V[0] + 8, 0, "stance", -P / 2], [64.5, V[0] + 8, 0, "stance", -P / 2], [64.51, V[0] + 8, 0, "dash", -P / 2], [68.4, V[0] + .7, 0, "dash", -P / 2], [68.41, V[0] + .7, 0, "strike", -P / 2], [70, V[0] + .7, 0, "strike", -P / 2],
    [70.01, O[0] + 1.6, 2, "hero", -.25], [80, O[0] + 1.6, 2, "hero", -.25] ]
};
/* y of a key that sits on a roof */
const ROOF_Y = { "24,4": 5.25 };
export function actorAt(id, t){
  const K = TRACKS[id]; let i = 0; while(i < K.length - 1 && K[i + 1][0] <= t) i++;
  const a = K[i], b = K[Math.min(K.length - 1, i + 1)], seg = b[0] - a[0], k = seg > 0 && t > a[0] ? clamp((t - a[0]) / seg) : 0;
  const moving = a[3] === "walk" || a[3] === "run" || a[3] === "dash", e = moving ? k : EASE.io(k);
  const x = lerp(a[1], b[1], e), z = lerp(a[2], b[2], e), y = ROOF_Y[a[1] + "," + a[2]] || 0;
  return { x, y, z, pose: a[3], face: a[4], visible: a[3] !== "hide", local: t - a[0], speed: seg > 0 ? Math.hypot(b[1] - a[1], b[2] - a[2]) / seg : 0 };
}

/* ---------------------------------------------------------------- poses for game.js applyPose (anim sign rules:
   arm forward/up = negative lA, elbow bend = negative lE, leg forward = negative lL, knee bend = positive lK,
   head down = positive hX, lean forward = positive tX) */
export const POSE_KEYS = ["bY", "bX", "bZ", "sq", "sway", "tX", "tY", "tZ", "hX", "hY", "hZ", "lA", "lAz", "lE", "lEz", "rA", "rAz", "rE", "rEz", "shZ", "shY", "lL", "rL", "lK", "rK"];
export function zeroPose(){ const p = {}; for(const k of POSE_KEYS) p[k] = 0; p.sq = 1; return p; }
export function poseAt(name, lt, seed = 0){
  const p = zeroPose(), b = Math.sin((lt + seed) * 2.1), s = Math.sin((lt + seed) * .5);
  // breathing idle underneath everything
  p.bY = b * .012; p.tX = b * .012; p.hX = .02 - b * .02; p.lA = .06; p.rA = .06; p.lAz = -.07; p.rAz = .07; p.lE = -.22; p.rE = -.22; p.sq = 1 + b * .012; p.sway = s * .02;
  switch(name){
    case "idle": p.hY = Math.sin((lt + seed) * .31) * .1; break;
    case "look": p.hY = .55 * Math.sin(lt * .4); p.hX = -.12; p.tY = .15 * Math.sin(lt * .4); break;
    case "walk": case "run": case "dash": {
      const f = name === "walk" ? 5.2 : name === "run" ? 10 : 14, amp = name === "walk" ? .55 : name === "run" ? .9 : 1.1, ph = (lt + seed) * f, sn = Math.sin(ph);
      p.lL = -sn * amp; p.rL = sn * amp; p.lK = Math.max(0, sn) * amp * 1.2; p.rK = Math.max(0, -sn) * amp * 1.2;
      if(name === "dash"){ p.lA = .9; p.rA = .9; p.lAz = -.25; p.rAz = .25; p.lE = -.2; p.rE = -.2; p.tX = .55; p.hX = -.3; }   // arms swept back, low lean
      else { p.lA = sn * amp * .8; p.rA = -sn * amp * .8; p.lE = -.35 - (name === "run" ? .6 : 0); p.rE = p.lE; p.tX = name === "run" ? .25 : .05; }
      p.bY = Math.abs(Math.cos(ph)) * (name === "walk" ? .03 : .07); break; }
    case "train": {   // a three-strike drill at the post, looping every 1.6 s
      const c = ((lt + seed) % 1.6) / 1.6, jab = Math.max(0, Math.sin(c * P * 2)), cross = Math.max(0, Math.sin(c * P * 2 + P));
      p.lL = -.35; p.rL = .25; p.lK = .35; p.rK = .3; p.bY = -.06; p.tX = .12; p.tY = (jab - cross) * .35;
      p.lA = -1.45 * jab - .4; p.lE = -1.4 + jab * 1.3; p.rA = -1.45 * cross - .4; p.rE = -1.4 + cross * 1.3; break; }
    case "perch": p.lL = -1.2; p.rL = -.2; p.lK = 1.6; p.rK = 1.9; p.bY = -.32; p.tX = .3; p.lA = -.6; p.lE = -1.1; p.rA = -.3; p.rE = -.5; p.hX = .18; break;
    case "stance": p.lL = -.45; p.rL = .35; p.lK = .45; p.rK = .35; p.bY = -.09; p.tX = .15; p.tY = -.25; p.lA = -1.1; p.lE = -1.2; p.rA = -.5; p.rE = -1.5; p.hX = -.05; break;
    case "strike": { const c = clamp(lt / .35), e = EASE.out(c); p.lL = -.7; p.rL = .5; p.lK = .55; p.rK = .2; p.bY = -.12; p.tX = .3; p.tY = .4 * e; p.rA = -1.6 * e - .2; p.rE = -1.2 + e * 1.15; p.lA = .5; p.lE = -1; break; }
    case "kneel": p.lL = -1.4; p.rL = .1; p.lK = 1.5; p.rK = 2.2; p.bY = -.42; p.tX = .45; p.hX = .5; p.lA = -.4; p.rA = .2; p.rE = -.3; p.sq = .98 + b * .02; break;
    case "rise": { const k = EASE.io(clamp(lt / 3)); const kn = poseAt("kneel", lt, seed), st = poseAt("stance", lt, seed); for(const q of POSE_KEYS) p[q] = lerp(kn[q], st[q], k); p.hX = lerp(.5, -.35, k); break; }
    case "hero": p.lL = -.15; p.rL = .1; p.hX = -.18; p.hY = Math.sin(lt * .3) * .05; p.lAz = -.18; p.rAz = .18; break;
  }
  return p;
}

/* ---------------------------------------------------------------- lighting + fog presets per master time */
const LIGHT = {   // [hemiSky, hemiGround, hemiI, sunCol, sunI, sunDir, fogCol, fogNear, fogFar, bg]
  dawn:  ["#ffd6b0", "#3a3550", .75, "#ffb27a", 1.6, [-.6, .35, -.7], "#c9a6a0", 40, 330, "#e8b79a"],
  day:   ["#cfe6ff", "#5b6a3e", .95, "#fff1d6", 2.1, [-.4, .8, -.3], "#b9cbd8", 35, 260, "#9fc3e0"],
  dusk:  ["#ff9a6b", "#2a2140", .6, "#ff7a3a", 1.3, [.8, .18, -.5], "#6a4a5a", 22, 170, "#5a3550"],
  night: ["#4a5a9a", "#0d0d1a", .45, "#9ab0ff", .7, [.3, .7, .4], "#141a30", 14, 120, "#0b0f22"],
  storm: ["#6a6f86", "#1a1a24", .55, "#c8d0ff", .9, [-.5, .6, .3], "#2b2f3d", 10, 120, "#22252f"],
  dread: ["#3a2a3a", "#08060a", .3, "#ff5a2a", .35, [0, .3, -1], "#150c10", 6, 70, "#0b0608"],
  void:  ["#2a2030", "#050308", .35, "#ffcf8a", 1.4, [0, .5, 1], "#0a0608", 12, 90, "#050306"]
};
const LIGHT_KEYS = [[0, "dawn"], [9, "day"], [29, "day"], [33, "dusk"], [37.5, "night"], [39, "storm"], [50, "storm"], [55, "dread"], [62, "storm"], [69.9, "storm"], [70, "void"], [80, "void"]];
export const LIGHTS = LIGHT;
function hex(c){ const n = parseInt(c.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
function mixHex(a, b, k){ const x = hex(a), y = hex(b); return [lerp(x[0], y[0], k), lerp(x[1], y[1], k), lerp(x[2], y[2], k)]; }
export function lightAt(t){
  let i = 0; while(i < LIGHT_KEYS.length - 1 && LIGHT_KEYS[i + 1][0] <= t) i++;
  const a = LIGHT_KEYS[i], b = LIGHT_KEYS[Math.min(LIGHT_KEYS.length - 1, i + 1)], k = b[0] > a[0] ? EASE.io(clamp((t - a[0]) / (b[0] - a[0]))) : 0, A = LIGHT[a[1]], B = LIGHT[b[1]];
  const flashI = IMPACTS.reduce((s, m) => { const d = t - m.t; return d >= 0 && d < .35 ? s + m.v * (1 - d / .35) : s; }, 0);
  const lightning = t > 39 && t < 50 ? Math.max(0, noise1(t * 3.1) - .82) * 6 : 0;
  return { sky: mixHex(A[0], B[0], k), ground: mixHex(A[1], B[1], k), hemiI: lerp(A[2], B[2], k) + lightning * .4, sun: mixHex(A[3], B[3], k), sunI: lerp(A[4], B[4], k) + flashI * 2,
    sunDir: L3(A[5], B[5], k), fog: mixHex(A[6], B[6], k), fogNear: lerp(A[7], B[7], k), fogFar: lerp(A[8], B[8], k), bg: mixHex(A[9], B[9], k), flash: flashI, lightning };
}

/* ---------------------------------------------------------------- depth of field (faked: pre-blurred layers)
   0 = focus on the near subject (far layers blurred), 1 = focus far (near layer blurred). */
const DOF_KEYS = [[0, 1], [8, 1], [13.5, 1], [15, 0], [19, 0], [25.5, 0], [26.5, 1], [30, 0], [39, .4], [42.5, 0], [44.5, 1], [46, 0], [50, 0], [53, 0], [55, 1], [62, .6], [70, 1], [80, 1]];
export function dofAt(t){ let i = 0; while(i < DOF_KEYS.length - 1 && DOF_KEYS[i + 1][0] <= t) i++; const a = DOF_KEYS[i], b = DOF_KEYS[Math.min(DOF_KEYS.length - 1, i + 1)];
  return b[0] > a[0] ? lerp(a[1], b[1], EASE.io(clamp((t - a[0]) / (b[0] - a[0])))) : a[1]; }

/* ---------------------------------------------------------------- creature reveal (original design: "the Ember
   Watcher": a horned shadow of smoke with a mane of embers. It is never named and never fully lit.)
   0..1 stages: shadow layers fade in, then the eyes open, then the outline glows, then it rises. */
export function creatureAt(t){
  const lt = t - 50, on = t >= 50 && t < 70;
  const shadow = on ? EASE.io(clamp(lt / 5)) : 0, eyes = on ? EASE.out(clamp((lt - 4.2) / 1.6)) : 0, glow = on ? EASE.io(clamp((lt - 6.5) / 3)) : 0;
  const rise = on ? EASE.io2(clamp((lt - 6) / 6)) : 0, fade = t >= 62 ? 1 - EASE.io(clamp((t - 66) / 3)) : 1, blink = eyes > .9 && Math.abs(lt - 8.6) < .09 ? .1 : 1;
  return { on, shadow: shadow * fade, eyes: eyes * blink * fade, glow: glow * fade, rise, breathe: Math.sin(lt * 1.3) * .5 + .5, sway: noise1(lt * .35) };
}

/* ---------------------------------------------------------------- subtitles (narration carried by text only)
   [t, d, who, text]. who: n = narrator (centered, italic serif), c/v = the brothers. */
export const SUBS = [
  [1.4, 4.8, "n", "Long before the villages had names, there were only the mountains\u2026 and the wind."],
  [9.6, 4.2, "n", "In the Wind Peaks, a hidden village kept the old ways alive."],
  [14.6, 3.8, "n", "And beneath its lanterns, two brothers grew up side by side."],
  [20.4, 3.4, "c", "Again! One more round, Violet. I\u2019ll beat you this time!"],
  [24.3, 2.6, "v", "You always say that, Crimson."],
  [27.2, 2.6, "n", "One trained to protect. The other learned to doubt."],
  [31.0, 3.0, "c", "Where are you going? The village needs us!"],
  [34.3, 2.9, "v", "The village is a cage. I\u2019m going to break it open."],
  [37.4, 1.6, "n", "That night, the bond between them cracked."],
  [40.8, 3.2, "c", "You\u2019re my brother. I\u2019m bringing you home."],
  [44.6, 2.8, "v", "Then show me what your bonds are worth."],
  [51.4, 3.6, "n", "Deep inside Crimson, something ancient was waking."],
  [55.6, 3.2, "n", "No one remembered its name. Only its eyes."],
  [59.4, 2.4, "v", "So\u2026 it chose you."],
  [63.0, 2.6, "c", "I won\u2019t let you fall!"],
  [76.6, 3.0, "n", "Your legend begins."]
];
export function subsAt(t){ const out = []; for(let i = 0; i < SUBS.length; i++){ const s = SUBS[i]; if(t >= s[0] && t < s[0] + s[1]) out.push({ i, t: s[0], d: s[1], who: s[2], text: s[3], k: (t - s[0]) / s[1] }); } return out; }

/* ---------------------------------------------------------------- the title reveal (master times) */
export const TITLE_AT = { lettersIn: 72.0, perLetter: .055, subIn: 75.4, out: 79.2 };

/* ---------------------------------------------------------------- audio cue sheet (master times), synced to cuts.
   music sections start on scene cuts; hits land on IMPACTS; ambience beds follow the set. */
export function audioCues(){
  const c = [];
  for(const s of SCENES){ c.push({ t: s.t0, k: "music", sec: s.music }); if(s.cut === "ink" || s.cut === "cloud") c.push({ t: s.t0 - .45, k: "whoosh" }); if(s.cut === "flash" || s.cut === "white") c.push({ t: s.t0, k: "hit", v: .9 }); }
  c.push({ t: 0, k: "bed", bed: "wind", v: .5 }, { t: 8, k: "bed", bed: "village", v: .55 }, { t: 30, k: "bed", bed: "night", v: .45 }, { t: 39, k: "bed", bed: "storm", v: .6 }, { t: 53, k: "bed", bed: "none" }, { t: 62, k: "bed", bed: "storm", v: .5 }, { t: 70, k: "bed", bed: "embers", v: .35 });
  for(const s of SCENES) if(s.title) c.push({ t: s.t0 + .6, k: "titleHit", v: .5 });
  for(const i of IMPACTS) c.push({ t: i.t, k: i.k, v: i.v });
  c.push({ t: 64.5, k: "riser", d: 4 }, { t: 50, k: "heart", n: 6, gap: 1.05 }, { t: 54.2, k: "eye" }, { t: 56.5, k: "growl" }, { t: 47.0, k: "whoosh" }, { t: 64.6, k: "whoosh" }, { t: 22, k: "thock" }, { t: 23.6, k: "thock" }, { t: 25.2, k: "thock" },
    { t: TITLE_AT.lettersIn, k: "boom", v: 1 }, { t: TITLE_AT.subIn, k: "chime" }, { t: 11, k: "bell" }, { t: 16.5, k: "bell" }, { t: 41.5, k: "thunder" }, { t: 45.8, k: "thunder" });
  return c.sort((a, b) => a.t - b.t);
}

/* ---------------------------------------------------------------- quality tiers: caps decided once at start */
export const TIERS = {
  high: { name: "high", pr: 1.5, shadows: true, particles: 1400, embers: 500, npcs: 10, clouds: 26, grass: 1600, trees: 110, dof: true, outline: true },
  mid:  { name: "mid",  pr: 1.25, shadows: false, particles: 700, embers: 260, npcs: 6, clouds: 16, grass: 800, trees: 70, dof: true, outline: true },
  low:  { name: "low",  pr: 1, shadows: false, particles: 260, embers: 110, npcs: 3, clouds: 9, grass: 260, trees: 40, dof: false, outline: false }
};
export function pickTier(env = {}){
  const s = env.settings || {}, q = env.query || "";
  const m = /[?&]intro142q=(high|mid|low)/.exec(q); if(m) return TIERS[m[1]];
  if(s.gfx === "low" || s.quality === "low" || s.lowGfx || /[?&]introLite=1/.test(q)) return TIERS.low;
  if((env.mem && env.mem <= 3) || (env.cores && env.cores <= 4 && env.touch)) return TIERS.low;
  if(env.touch || s.quality === "medium" || s.gfx === "medium" || (env.mem && env.mem <= 4)) return TIERS.mid;
  return TIERS.high;
}
/* the next lower tier (runtime fallback after sustained slow frames) */
export function lowerTier(t){ return t.name === "high" ? TIERS.mid : TIERS.low; }

/* ---------------------------------------------------------------- transitions overlay: amount 0..1 of the cut cover */
export function cutAt(t){
  for(const s of SCENES){ if(!s.t0) continue; const d = t - s.t0, w = s.cut === "flash" ? .25 : s.cut === "white" ? .9 : .6;
    if(d > -w && d < w){ const k = 1 - Math.abs(d) / w; return { kind: s.cut, k: s.cut === "flash" ? (d >= 0 ? 1 - d / w : 0) : EASE.io(k), into: s.id }; } }
  if(t < 1.2) return { kind: "fade", k: 1 - EASE.io(t / 1.2), into: "prologue" };
  if(t > LEN - .8) return { kind: "fade", k: EASE.io((t - (LEN - .8)) / .8), into: "end" };
  return null;
}

/* ---------------------------------------------------------------- self-check (used by the tests) */
export function validate(){
  const err = [];
  let t = 0; for(const s of SCENES){ if(Math.abs(s.t0 - t) > 1e-9) err.push("gap before " + s.id); t = s.t0 + s.dur; if(!SHOTS[s.id]) err.push("no shot " + s.id);
    const k = SHOTS[s.id] && SHOTS[s.id].keys; if(k){ if(k[0][0] !== 0) err.push("shot starts late " + s.id); if(Math.abs(k[k.length - 1][0] - s.dur) > 1e-9) err.push("shot length " + s.id); } }
  for(let i = 0; i < SUBS.length; i++){ const s = SUBS[i]; if(s[0] + s[1] > LEN) err.push("sub past end " + i); if(i && SUBS[i - 1][0] + SUBS[i - 1][1] > s[0] + 1e-9) err.push("subs overlap " + i);
    const sc = sceneAt(s[0]); if(s[0] + s[1] > sc.t0 + sc.dur + 1e-9) err.push("sub crosses a cut " + i); }
  for(const id of Object.keys(TRACKS)){ const K = TRACKS[id]; for(let i = 1; i < K.length; i++) if(K[i][0] < K[i - 1][0]) err.push("track order " + id + i); }
  const bad = /hokage|kurama|nine[- ]?tail|susano|naruto|sasuke|konoha|uchiha|sharingan|akatsuki|bijuu|jinchuriki|story mode/i;
  for(const s of SUBS) if(bad.test(s[3])) err.push("non-original wording: " + s[3]);
  for(const s of SCENES) if(s.title && bad.test(s.title.join(" "))) err.push("non-original title " + s.id);
  return err;
}
