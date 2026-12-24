/* susanoo2.js (up37): Susanoo remodel. Five distinct stages (Ribcage, Skeletal, Armored, Complete, Full),
   each with its own procedural model, animation set, moves, weapon, sounds and costs.
   Loaded by game.js (slSus2Boot) and attached to the game's Susanoo object (game.sus, class E0).
   Every override checks window.__slSusanoo2 !== false on every call: false = the old prototype method runs.
   Nothing here throws into the game: every entry point is try-wrapped and falls back to the old behaviour.
   Owner rules: Susanoo only for the Uchiha clan, or a non-Uchiha carrying a legitimately acquired Eternal Mangekyo
   that is equipped (game.js slSusOk does the gate; this module only reads it). Original designs, original names.
   Save: profile.sus2 { v, u (highest unlocked stage), m (mastery), g (grandfathered), blk, k3, b4, ctl, t5, cd, th }. */
const W = globalThis;
export const VER = "sus2-1";

/* ---------------------------------------------------------------- stage table */
/* cost numbers are fractions of max chakra; drainFlat is chakra per second; strain numbers feed dojutsu2 */
export const STAGES = [
  null,
  { id: 1, key: "ribcage", name: "Ribcage", title: "Kindled Cage", h: 3.4,
    enter: .10, drainPct: .010, drainFlat: 2, strainIn: 4, hold: .3, dr: .25, speed: .85, cd: 24, burst: 0,
    cam: { lift: 1.2, dist: 11, max: 16 }, crystal: null, weapon: "none" },
  { id: 2, key: "skeletal", name: "Skeletal", title: "Hollow Titan", h: 6.6,
    enter: .06, drainPct: .015, drainFlat: 2.5, strainIn: 6, hold: .5, dr: .35, speed: .78, cd: 30, burst: 1,
    cam: { lift: 4.5, dist: 19, max: 26 }, crystal: [0, 3.9, .25], weapon: "arms" },
  { id: 3, key: "armored", name: "Armored", title: "Iron Vow", h: 9.2,
    enter: .08, drainPct: .020, drainFlat: 3, strainIn: 9, hold: .8, dr: .45, speed: .62, cd: 36, burst: 2,
    cam: { lift: 7.5, dist: 30, max: 44 }, crystal: [0, 5.6, .35], weapon: "forming" },
  { id: 4, key: "complete", name: "Complete", title: "Warlord Ascendant", h: 12.4,
    enter: .10, drainPct: .026, drainFlat: 4, strainIn: 14, hold: 1.3, dr: .50, speed: .74, cd: 45, burst: 4,
    cam: { lift: 11, dist: 42, max: 62 }, crystal: [0, 10.6, .55], weapon: "full" },
  { id: 5, key: "full", name: "Full", title: "Sovereign Colossus", h: 16.5,
    enter: .16, drainPct: .042, drainFlat: 7, strainIn: 22, hold: 2.6, dr: .60, speed: .66, cd: 60, burst: 10,
    cam: { lift: 15, dist: 56, max: 82 }, crystal: [0, 13.9, .8], weapon: "ultimate",
    maxDur: 22, fullAfter: 8, fullExtra: 1.6 }
];
export const MIN_START = .30;           // chakra fraction needed to summon (as before)
export const STEP_CD = 1.4;             // seconds between stage-ups (as before)
export const FORCED_EXTRA = 15;         // extra cooldown when chakra ran dry (as before: 30 -> 45)

/* ---------------------------------------------------------------- moves */
/* shape: cone {r, arc (cos)}, circle {r}, line {r (length), w}, proj {r (range), n, speed}, dash {r, w}
   mult x (8 x meleeMul) = damage, like the old Susanoo moves. windup = seconds before the hit lands. */
export const MOVES = {
  1: [
    { id: "s1guard", name: "Ribcage Guard", icon: "🦴", cd: 10, cost: .02, kind: "guard", dur: 1.6, guardDr: .8, anim: "guard" },
    { id: "s1wave", name: "Chakra Shockwave", icon: "💥", cd: 6, cost: .03, shape: "circle", r: 7, mult: 2.2, knock: 12, windup: .3, anim: "burst", legacy: "guard" }
  ],
  2: [
    { id: "s2strike", name: "Skeletal Strike", icon: "👊", cd: 5, cost: .03, shape: "cone", r: 9, arc: .2, mult: 3.2, knock: 10, windup: .28, anim: "strike", legacy: "palm" },
    { id: "s2slam", name: "Giant Ground Slam", icon: "🤜", cd: 10, cost: .045, shape: "circle", r: 9, mult: 3.8, stun: .6, knock: 6, launch: 5, windup: .5, anim: "slam", legacy: "stomp" },
    { id: "s2arm", name: "Chakra Arm", icon: "🫳", cd: 8, cost: .035, shape: "line", r: 16, w: 2.4, mult: 2.4, pull: 5, windup: .32, anim: "reach", legacy: "grasp" },
    { id: "s2guard", name: "Bone Guard", icon: "🦴", cd: 9, cost: .02, kind: "guard", dur: 1.2, guardDr: .55, anim: "guard" }
  ],
  3: [
    { id: "s3cleave", name: "Armored Cleave", icon: "⚔", cd: 6, cost: .04, shape: "cone", r: 12, arc: -.17, mult: 4.4, knock: 12, windup: .42, anim: "cleave", legacy: "crescent" },
    { id: "s3weapon", name: "Chakra Weapon", icon: "🗡", cd: 9, cost: .05, shape: "proj", r: 26, n: 1, w: 2, speed: 40, mult: 3.6, windup: .35, anim: "throw", legacy: "arrow" },
    { id: "s3impact", name: "Heavy Impact", icon: "🔨", cd: 14, cost: .06, shape: "circle", r: 11, mult: 5, stun: .8, knock: 8, launch: 6, windup: .62, anim: "impact", legacy: "stomp" },
    { id: "s3armor", name: "Defensive Armor", icon: "🛡", cd: 18, cost: .04, kind: "guard", dur: 3, guardDr: .5, noKnock: true, anim: "brace" }
  ],
  4: [
    { id: "s4combo", name: "Complete Combo", icon: "⚔", cd: 7, cost: .05, shape: "cone", r: 12, arc: -.5, mult: 1.8, hits: [1.8, 1.8, 3], gap: .26, windup: .25, anim: "combo", legacy: "crescent" },
    { id: "s4proj", name: "Chakra Projectile", icon: "✴", cd: 10, cost: .05, shape: "proj", r: 40, n: 3, w: 1.6, speed: 46, mult: 2.6, windup: .3, anim: "cast", legacy: "arrow" },
    { id: "s4sweep", name: "Weapon Sweep", icon: "🌀", cd: 11, cost: .06, shape: "circle", r: 13, mult: 4, knock: 14, windup: .4, anim: "sweep", legacy: "cleaver" },
    { id: "s4slam", name: "Devastating Slam", icon: "☄", cd: 18, cost: .08, shape: "circle", r: 14, mult: 6, stun: 1, knock: 10, launch: 8, windup: .7, anim: "slam", legacy: "stomp" },
    { id: "s4dash", name: "Spirit Colossus Dash", icon: "💨", cd: 8, cost: .04, shape: "dash", r: 14, w: 3, mult: 2.5, knock: 9, windup: .12, anim: "dash" }
  ],
  5: [
    { id: "s5strike", name: "Massive Weapon Strike", icon: "⚔", cd: 12, cost: .07, shape: "line", r: 30, w: 4, mult: 7, knock: 16, launch: 6, windup: .6, anim: "strike", legacy: "cleaver" },
    { id: "s5barrage", name: "Chakra Barrage", icon: "✨", cd: 16, cost: .08, shape: "proj", r: 40, n: 12, w: 1.4, speed: 52, mult: 1.4, perTarget: 3, spread: 1.5, windup: .3, anim: "barrage", legacy: "starfall" },
    { id: "s5dev", name: "Full Devastation", icon: "🌋", cd: 24, cost: .10, shape: "circle", r: 18, mult: 3.5, rings: 3, ringGap: .35, stun: .5, knock: 12, windup: .55, anim: "devast", legacy: "stomp" },
    { id: "s5ult", name: "Heavenfall Severance", icon: "☀", cd: 60, cost: .18, shape: "cone", r: 22, arc: -.35, mult: 14, ring: 10, stun: 1.2, knock: 20, launch: 10, windup: 1.2, strain: 12, anim: "ultimate", legacy: "cleaver" }
  ]
};
/* light / heavy attacks per stage (mouse / buttons). light is a chain. */
export const ATK = [
  null,
  { light: { r: 4.5, arc: -.2, mult: 1.6, cd: .7, windup: .2, chain: 2 }, heavy: { shape: "circle", r: 5, mult: 3, cd: 2.4, cost: .03, windup: .38, name: "Ribcage Slam" } },
  { light: { r: 6.5, arc: -.2, mult: 2.2, cd: .66, windup: .22, chain: 2 }, heavy: { shape: "cone", r: 8, arc: .1, mult: 4.2, cd: 2.4, cost: .04, windup: .45, name: "Hammer Fist" } },
  { light: { r: 9, arc: -.3, mult: 2.8, cd: .8, windup: .28, chain: 2 }, heavy: { shape: "cone", r: 11, arc: .1, mult: 5.2, cd: 2.8, cost: .045, windup: .55, name: "Overhead Cleave" } },
  { light: { r: 11, arc: -.35, mult: 3.2, cd: .75, windup: .26, chain: 3, last: 4 }, heavy: { shape: "cone", r: 13, arc: .1, mult: 6, cd: 3, cost: .05, windup: .6, name: "Two-Hand Slam" } },
  { light: { r: 16, arc: -.4, mult: 4.5, cd: .95, windup: .34, chain: 2 }, heavy: { shape: "cone", r: 18, arc: 0, mult: 8, cd: 3.4, cost: .06, windup: .7, name: "Sovereign Overhead" } }
];
export const VYH = 4;            // vertical tolerance floor for hit checks (m)

/* ---------------------------------------------------------------- progression */
/* EMS xp is the game's eye xp for the Eternal Mangekyo (profile.de.eternal.xp). */
export const REQ = [
  null,
  [{ k: "gate", txt: "Hiiro clan, or an equipped Undying Mirror Eye" }, { k: "ems", txt: "Undying Mirror Eye awakened" }],
  [{ k: "m", n: 80, txt: "Spirit Colossus mastery 80" }, { k: "lvl", n: 15, txt: "Level 15" }],
  [{ k: "m", n: 250, txt: "Spirit Colossus mastery 250" }, { k: "xp", n: 150, txt: "Undying Mirror Eye XP 150" }, { k: "lvl", n: 25, txt: "Level 25" },
    { k: "blk", n: 15, txt: "Block 15 hits with Ribcage Guard or Bone Guard" }],
  [{ k: "m", n: 600, txt: "Spirit Colossus mastery 600" }, { k: "xp", n: 350, txt: "Undying Mirror Eye XP 350" }, { k: "lvl", n: 35, txt: "Level 35" },
    { k: "k3", n: 20, txt: "Defeat 20 enemies with Armored Spirit Colossus" }],
  [{ k: "m", n: 1400, txt: "Spirit Colossus mastery 1,400" }, { k: "xp", n: 700, txt: "Undying Mirror Eye XP 700" }, { k: "lvl", n: 50, txt: "Level 50" },
    { k: "b4", n: 1, txt: "Defeat a boss with Complete Spirit Colossus" },
    { k: "ctl", n: 3, txt: "Control trial: release Complete Spirit Colossus by choice 3 times with strain under 60%" }]
];
export const MASTERY = { perSec: [0, .6, .8, 1, 1.2, 1.4], perHit: .5, hitCapPerSec: 2, grand: 600 };

/* ---------------------------------------------------------------- themes (visual only) */
export const THEMES = {
  red: { id: "red", name: "Crimson", core: "#e0242e", rim: "#ffb08a" },
  blue: { id: "blue", name: "Azure", core: "#2a6dff", rim: "#bfe0ff" },
  purple: { id: "purple", name: "Violet", core: "#7a34e8", rim: "#e0c8ff" },
  cyan: { id: "cyan", name: "Celestial", core: "#18c8e0", rim: "#c8fbff" },
  black: { id: "black", name: "Void", core: "#120c1c", rim: "#b8a8ff", dark: true },
  whitegold: { id: "whitegold", name: "White Gold", core: "#f4ecd2", rim: "#ffd24a" }
};
/* design variants: change crest, weapon line and extras, never numbers */
export const VARIANTS = {
  classic: { id: "classic", theme: "blue", name: "Classic", w: ["none", "arms", "blade", "katana", "greatsword"], crest: "fins" },
  crimson: { id: "crimson", theme: "red", name: "Crimson Flame", w: ["none", "arms", "serrated", "saber", "flamesword"], crest: "flame" },
  sixpaths: { id: "sixpaths", theme: "purple", name: "Six Paths", w: ["none", "arms", "staffblade", "halberd", "greathalberd"], crest: "crown", orbs: 6 },
  celestial: { id: "celestial", theme: "cyan", name: "Celestial", w: ["none", "arms", "armbow", "longbow", "greatbow"], crest: "fins" },
  void: { id: "void", theme: "black", name: "Void", w: ["none", "arms", "daggers", "dual", "greatdual"], crest: "horns" },
  twinflame: { id: "twinflame", theme: "blue", name: "Twin Flame", w: ["none", "arms", "blade", "dual", "greatdual"], crest: "horns" },
  divine: { id: "divine", theme: "whitegold", name: "Divine", w: ["none", "arms", "blade", "katana", "greatsword"], crest: "crown", halo: true }
};
export const WEAPON_NAMES = { none: "None (defensive)", arms: "Chakra Arms", blade: "Forming Blade", serrated: "Ember Fang", staffblade: "Path Staff",
  armbow: "Arm Bow", daggers: "Twin Shards", katana: "Chakra Katana", saber: "Flame Saber", halberd: "Path Halberd", longbow: "Star Longbow",
  dual: "Twin Blades", greatsword: "Sovereign Greatsword", flamesword: "Pyre Greatsword", greathalberd: "Six-Path Great Halberd",
  greatbow: "Heaven Great Bow", greatdual: "Twin Eclipse Blades" };
/* one-letter codes for multiplayer */
export const TCODE = { red: "r", blue: "b", purple: "p", cyan: "c", black: "k", whitegold: "w" };
export const VCODE = { classic: "c", crimson: "r", sixpaths: "s", celestial: "l", void: "v", twinflame: "t", divine: "d" };
const inv = o => Object.fromEntries(Object.entries(o).map(([a, b]) => [b, a]));
export const TDEC = inv(TCODE), VDEC = inv(VCODE);

/* ---------------------------------------------------------------- small helpers */
export const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const flagOn = () => W.__slSusanoo2 !== false;
export function bleachOn(){ try{ return !!(W.document && document.body && document.body.classList && document.body.classList.contains("bwOn")); }catch(e){ return false; } }
export let DEPS = {};
export function setDeps(d){ DEPS = d || {}; }
function dep(k){ try{ return DEPS[k]; }catch(e){ return undefined; } }

/* gate: game.js owns it (slSusOk). Fallback mirrors it. */
export function SLD(){ try{ const D = W.SLDojutsu; if(D && (!D.flagOn || D.flagOn())) return D; }catch(e){} return null; }
/* gate: Uchiha clan, or a (legitimately acquired) Eternal Mangekyo that is equipped. game.js owns it (slSusOk); the fallback mirrors it. */
export function gateOk(p){
  try{ const f = dep("slSusOk") || W.__SLsusOk; if(typeof f === "function") return !!f(p); }catch(e){}
  return gateRaw(p);
}
export function gateRaw(p){
  if(!p) return false;
  try{ const D = SLD(); if(D && typeof D.canSusanoo === "function") return p.clan === "uchiha" || !!D.canSusanoo(p); }catch(e){}
  return p.clan === "uchiha" || emsEquipped(p);
}
export function hasEms(p){ try{ const yn = dep("yn"); return !!p && (yn ? yn(p, "eternal") >= 1 : !!(p.powers && p.powers.eyes && p.powers.eyes.eternal >= 1)); }catch(e){ return false; } }
export function slots(p){ try{ const f = dep("slEyeOwn"); if(f) return f(p) || { L: null, R: null }; }catch(e){} return { L: null, R: null }; }
export function emsEquipped(p){
  if(!hasEms(p)) return false;
  try{ const D = SLD(); if(D && typeof D.emsEquipped === "function") return !!D.emsEquipped(p); }catch(e){}
  const s = slots(p);
  if(!s.L && !s.R) return true;                    // no slots picked = every awakened eye is active (game rule)
  return s.L === "eternal" || s.R === "eternal";
}
/* native = Uchiha. With the eye-lineage module (up38) its own native/acquired call decides. */
export function native(p){
  if(!p) return false;
  try{ const D = SLD(); if(D && typeof D.originOf === "function"){ const o = D.originOf(p, "eternal"); if(o) return o === "native"; } }catch(e){}
  return p.clan === "uchiha";
}
/* acquired Eternal Mangekyo (non-Uchiha). With up38 its originMods are already folded into the dojutsu2 multipliers
   (susStart/susStep/susDrain/susCd, strain, backlash) that this module reads through slD2m, so only Full's duration is added here.
   Without up38 this table applies, eased by attunement but never reaching native. */
export const ACQ = { strain: 1.3, drain: 1.25, step: 1.15, fullDur: .75, burst: 1.3 };
export function attunement(p){
  try{ const D = SLD(); if(D && typeof D.attLevel === "function"){ const v = Number(D.attLevel(p, "eternal")); if(isFinite(v)) return clamp(v / 5, 0, 1); } }catch(e){}
  return 0;
}
export function acqMul(p, k){
  if(!p || native(p)) return 1;
  const D = SLD();
  if(D && typeof D.originMods === "function"){
    if(k !== "fullDur") return 1;
    try{ const m = D.originMods(p, "eternal"); return clamp(1 / num(m && m.sus, 1.3), .5, 1); }catch(e){ return .75; }
  }
  const a = attunement(p), b = num(ACQ[k], 1);
  return k === "fullDur" ? b + (1 - b) * .6 * a : 1 + (b - 1) * (1 - .6 * a);
}
export function eyeLabel(p){ return native(p) ? "Native Undying Mirror Eye" : "Acquired Undying Mirror Eye"; }

/* ---------------------------------------------------------------- save */
export function s2(p, write){
  if(!p) return null;
  let o = p.sus2;
  if(!o || typeof o !== "object" || Array.isArray(o)){
    if(!write) return blank(p);
    o = p.sus2 = blank(p);
  }
  o.v = 1;
  o.u = clamp(Math.floor(num(o.u, 0)), 0, 5);
  for(const k of ["m", "t5", "cd"]) o[k] = clamp(num(o[k], 0), 0, 1e7);
  for(const k of ["blk", "k3", "b4", "ctl"]) o[k] = clamp(Math.floor(num(o[k], 0)), 0, 1e6);
  o.g = o.g ? 1 : 0;
  if(typeof o.th !== "string") o.th = "";
  return o;
}
function blank(p){
  /* first sight of this save: anyone who already had the Eternal Mangekyo had all 4 old stages, so they keep 4 */
  const had = hasEms(p);
  return { v: 1, u: had ? 4 : 0, m: had ? MASTERY.grand : 0, g: had ? 1 : 0, blk: 0, k3: 0, b4: 0, ctl: 0, t5: 0, cd: 0, th: "" };
}
/* runs on every load and when the module attaches. Never removes progress (also for non-Uchiha saves). */
export function migrate(p){ try{ if(p) s2(p, true); }catch(e){} return p; }
export function reqVal(p, k){
  const o = s2(p);
  switch(k){
    case "gate": return gateOk(p) ? 1 : 0;
    case "ems": return hasEms(p) ? 1 : 0;
    case "m": return Math.floor(o.m);
    case "lvl": return num(p.level, 1);
    case "xp": return num(p.de && p.de.eternal && p.de.eternal.xp, 0);
    default: return num(o[k], 0);
  }
}
export function reqRows(p, st){
  return (REQ[st] || []).map(r => { const v = reqVal(p, r.k), n = r.n || 1; return { k: r.k, txt: r.txt, have: v, need: n, ok: v >= n }; });
}
export function canUnlock(p, st){ return reqRows(p, st).every(r => r.ok); }
/* highest stage this player may use now (0 = none) */
export function maxStage(p, force){
  if(force) return 5;
  if(!p || !gateOk(p) || !hasEms(p)) return 0;
  return Math.max(1, s2(p).u);
}
/* raise u while the next stage's requirements are met. Returns the newly unlocked stages. */
export function checkUnlocks(p){
  const out = [];
  if(!p || !gateOk(p) || !hasEms(p)) return out;
  const o = s2(p, true);
  if(o.u < 1){ o.u = 1; out.push(1); }
  while(o.u < 5 && canUnlock(p, o.u + 1)){ o.u++; out.push(o.u); }
  return out;
}

/* ---------------------------------------------------------------- theme from the eyes */
export function themeFor(p){
  let L = null, R = null;
  const s = slots(p);
  if(s.L || s.R){ L = s.L; R = s.R; }
  const own = new Set();
  try{ const Xi = dep("Xi"); (Xi ? Xi(p) : Object.keys(p && p.powers && p.powers.eyes || {})).forEach(x => own.add(x)); }catch(e){}
  const set = s.L || s.R ? new Set([L, R].filter(Boolean)) : own;
  const single = !!(s.L || s.R) && (!L || !R);
  const has = x => set.has(x);
  const o = p ? s2(p) : null;
  let v = "classic";
  if(has("creation") && (has("eternal") || has("mangekyo"))) v = "divine";
  else if(has("eternal") && (has("rinnesharingan") || has("rinnegan"))) v = "sixpaths";
  else if(L === "eternal" && R === "eternal") v = "twinflame";
  else if(has("eternal") && ["tenseigan", "byakugan", "sixeyes", "jougan"].some(has)) v = "celestial";
  else if(has("eternal") && ["rinshogan", "customeye"].some(has)) v = "void";
  else if(has("eternal") && ["ketsuryugan", "mangekyo", "sharingan"].some(x => x !== "sharingan" ? has(x) : false)) v = "crimson";
  else if(single) v = "crimson";
  if(o && o.m >= 3000 && o.ctl >= 10 && v === "classic") v = "void";        // rare: deep mastery turns the classic form dark
  const V = VARIANTS[v], T = THEMES[V.theme];
  return { variant: v, theme: T.id, name: V.name, pal: T };
}
/* colour actually used: an explicit picker choice (profile.susCol) wins; "eyes" or unset = eye theme */
export function paletteFor(p, variantPal){
  const c = p && p.susCol;
  if(!c || c === "eyes") return variantPal;
  try{ const ma = dep("ma"); if(ma){ const m = ma(c); if(m && m.core) return { id: "pick", name: m.name, core: m.core, rim: m.rim, dark: !!m.dark }; } }catch(e){}
  return variantPal;
}
export function weaponFor(variant, st){ const V = VARIANTS[variant] || VARIANTS.classic; return V.w[clamp(st, 1, 5) - 1]; }

/* ================================================================ geometry kit
   Plain arrays first (positions + [shade, glow] per vertex), one BufferGeometry per bone at the end.
   Built once per (stage, variant, quality) and cached: dismiss / re-summon never rebuilds. */
const LDIR = (() => { const v = [.42, .78, .46], n = Math.hypot(...v); return v.map(x => x / n); })();
function mmul(a, b){
  const o = new Array(12);
  for(let r = 0; r < 3; r++){
    for(let c = 0; c < 3; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c];
    o[r * 4 + 3] = a[r * 4] * b[3] + a[r * 4 + 1] * b[7] + a[r * 4 + 2] * b[11] + a[r * 4 + 3];
  }
  return o;
}
function trs(t = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]){
  if(typeof s === "number") s = [s, s, s];
  if(typeof r === "number") r = [0, r, 0];
  const [x, y, z] = r, cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  /* R = Rz * Ry * Rx  (three.js "XYZ" order applies X first) */
  const m00 = cy * cz, m01 = sx * sy * cz - cx * sz, m02 = cx * sy * cz + sx * sz;
  const m10 = cy * sz, m11 = sx * sy * sz + cx * cz, m12 = cx * sy * sz - sx * cz;
  const m20 = -sy, m21 = sx * cy, m22 = cx * cy;
  return [m00 * s[0], m01 * s[1], m02 * s[2], t[0], m10 * s[0], m11 * s[1], m12 * s[2], t[1], m20 * s[0], m21 * s[1], m22 * s[2], t[2]];
}
const ID = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
export class Geo {
  constructor(lite){ this.P = []; this.A = []; this.M = ID(); this.st = []; this.k = 0; this.lite = !!lite; this.seg = lite ? 5 : 7; }
  push(t, r, s){ this.st.push(this.M); this.M = mmul(this.M, trs(t, r, s)); return this; }
  pop(){ this.M = this.st.pop() || ID(); return this; }
  at(t, r, s, fn){ this.push(t, r, s); try{ fn(this); } finally { this.pop(); } return this; }
  glow(k, fn){ const o = this.k; this.k = k; try{ fn(this); } finally { this.k = o; } return this; }
  xf(v){ const m = this.M; return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2] + m[3], m[4] * v[0] + m[5] * v[1] + m[6] * v[2] + m[7], m[8] * v[0] + m[9] * v[1] + m[10] * v[2] + m[11]]; }
  tri(a, b, c){
    a = this.xf(a); b = this.xf(b); c = this.xf(c);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    const d = Math.abs(nx * LDIR[0] + ny * LDIR[1] + nz * LDIR[2]);
    const sh = .5 + .42 * d + .08 * Math.abs(ny);
    this.P.push(...a, ...b, ...c); this.A.push(sh, this.k, sh, this.k, sh, this.k);
  }
  quad(a, b, c, d){ this.tri(a, b, c); this.tri(a, c, d); }
  get tris(){ return this.P.length / 9; }
  box(w, h, d){
    const x = w / 2, y = h / 2, z = d / 2, v = [[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]];
    for(const f of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]) this.quad(v[f[0]], v[f[1]], v[f[2]], v[f[3]]);
    return this;
  }
  /* tapered tube along a path of points; radii per point (number = constant); flat = elliptic squash */
  tube(pts, rad, seg, caps = true, flat = 1){
    seg = seg || this.seg; const n = pts.length, R = typeof rad === "number" ? pts.map(() => rad) : rad;
    const rings = [];
    for(let i = 0; i < n; i++){
      const p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
      let t = [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; const tl = Math.hypot(...t) || 1; t = t.map(x => x / tl);
      let up = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
      let a = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const al = Math.hypot(...a) || 1; a = a.map(x => x / al);
      const b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]];
      const ring = [];
      for(let j = 0; j < seg; j++){
        const an = j / seg * Math.PI * 2, c = Math.cos(an) * R[i], s = Math.sin(an) * R[i] * flat;
        ring.push([p[0] + a[0] * c + b[0] * s, p[1] + a[1] * c + b[1] * s, p[2] + a[2] * c + b[2] * s]);
      }
      rings.push(ring);
    }
    for(let i = 0; i < n - 1; i++) for(let j = 0; j < seg; j++){ const k = (j + 1) % seg; this.quad(rings[i][j], rings[i + 1][j], rings[i + 1][k], rings[i][k]); }
    if(caps){ for(const [ri, p] of [[0, pts[0]], [n - 1, pts[n - 1]]]) if(R[ri] > .001) for(let j = 0; j < seg; j++){ const k = (j + 1) % seg; ri ? this.tri(p, rings[ri][j], rings[ri][k]) : this.tri(p, rings[ri][k], rings[ri][j]); } }
    return this;
  }
  /* straight limb from origin down -Y (bones hang from their pivot) */
  limb(len, r0, r1, seg){ return this.tube([[0, 0, 0], [0, -len * .5, 0], [0, -len, 0]], [r0, (r0 + r1) / 2 * 1.08, r1], seg); }
  ellip(rx, ry, rz, seg, rings){
    seg = seg || this.seg + 1; rings = rings || Math.max(3, seg - 2);
    const V = [];
    for(let i = 0; i <= rings; i++){ const th = i / rings * Math.PI, row = [];
      for(let j = 0; j < seg; j++){ const ph = j / seg * Math.PI * 2; row.push([Math.sin(th) * Math.cos(ph) * rx, Math.cos(th) * ry, Math.sin(th) * Math.sin(ph) * rz]); }
      V.push(row); }
    for(let i = 0; i < rings; i++) for(let j = 0; j < seg; j++){ const k = (j + 1) % seg;
      if(i > 0) this.tri(V[i][j], V[i][k], V[i + 1][j]);
      if(i < rings - 1) this.tri(V[i][k], V[i + 1][k], V[i + 1][j]); }
    return this;
  }
  cone(r, h, seg){ seg = seg || this.seg; const tip = [0, h, 0];
    for(let j = 0; j < seg; j++){ const a0 = j / seg * Math.PI * 2, a1 = (j + 1) / seg * Math.PI * 2, p = [Math.cos(a0) * r, 0, Math.sin(a0) * r], q = [Math.cos(a1) * r, 0, Math.sin(a1) * r];
      this.tri(p, tip, q); this.tri(q, [0, 0, 0], p); }
    return this; }
  /* flat blade along +Y: width profile w(t), thickness th at the ridge, curve bends it toward +Z */
  blade(len, w, th, o = {}){
    const n = o.n || (this.lite ? 5 : 8), curve = o.curve || 0, tip = o.tip == null ? .15 : o.tip, ser = o.serr || 0;
    const L = [], Rr = [], C = [];
    for(let i = 0; i <= n; i++){
      const t = i / n, y = t * len, z = curve * t * t * len;
      let ww = t < 1 - tip ? w * (1 - .25 * t) : w * (1 - .25 * t) * (1 - (t - (1 - tip)) / tip);
      if(ser && i % 2 && t < .9) ww *= 1 + ser;
      L.push([-ww / 2, y, z]); Rr.push([ww / 2 * (o.single ? .15 : 1), y, z]); C.push([0, y, z + th / 2], [0, y, z - th / 2]);
    }
    for(let i = 0; i < n; i++){
      const f0 = C[i * 2], f1 = C[i * 2 + 2], b0 = C[i * 2 + 1], b1 = C[i * 2 + 3];
      this.quad(L[i], f0, f1, L[i + 1]); this.quad(f0, Rr[i], Rr[i + 1], f1);
      this.quad(L[i + 1], b1, b0, L[i]); this.quad(b1, Rr[i + 1], Rr[i], b0);
    }
    return this;
  }
  /* curved armor plate in XY facing +Z, bent around Y by `bend` radians across its width */
  plate(w, h, th, bend = 0, cols){
    cols = cols || (this.lite ? 3 : 4); const F = [], B = [];
    for(let i = 0; i <= cols; i++){ const u = i / cols - .5, a = u * bend, x = bend ? Math.sin(a) * w / bend : u * w, z = bend ? (Math.cos(a) - 1) * w / bend : 0;
      F.push([[x, -h / 2, z + th / 2], [x, h / 2, z + th / 2]]); B.push([[x, -h / 2, z - th / 2], [x, h / 2, z - th / 2]]); }
    for(let i = 0; i < cols; i++){
      this.quad(F[i][0], F[i + 1][0], F[i + 1][1], F[i][1]); this.quad(B[i + 1][0], B[i][0], B[i][1], B[i + 1][1]);
      this.quad(F[i][1], F[i + 1][1], B[i + 1][1], B[i][1]); this.quad(B[i][0], B[i + 1][0], F[i + 1][0], F[i][0]);
    }
    this.quad(B[0][0], F[0][0], F[0][1], B[0][1]); this.quad(F[cols][0], B[cols][0], B[cols][1], F[cols][1]);
    return this;
  }
  /* arc of a torus in XZ around Y (from a0 to a1) */
  arc(R, r, a0, a1, n, seg){ n = n || (this.lite ? 8 : 12); const pts = [];
    for(let i = 0; i <= n; i++){ const a = a0 + (a1 - a0) * i / n; pts.push([Math.sin(a) * R, 0, Math.cos(a) * R]); }
    return this.tube(pts, r, seg || (this.lite ? 4 : 5), a1 - a0 < Math.PI * 1.99);
  }
}

/* ---------------------------------------------------------------- rig definition */
/* a model is a list of bones; each bone owns one Geo in its own local space. Bones are pivots (Groups). */
export class Rig {
  constructor(lite){ this.lite = !!lite; this.bones = []; this.by = {}; }
  bone(name, parent, pos, fn){
    const b = { name, parent: parent || null, pos: pos || [0, 0, 0], geo: new Geo(this.lite), hidden: false };
    this.bones.push(b); this.by[name] = b; if(fn) fn(b.geo, b); return b;
  }
  get tris(){ return this.bones.reduce((s, b) => s + b.geo.tris, 0); }
  bounds(){
    /* world-ish bounds at rest (bone offsets summed down the chain) */
    const off = {}, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for(const b of this.bones){ const p = b.parent ? off[b.parent] : [0, 0, 0]; off[b.name] = [p[0] + b.pos[0], p[1] + b.pos[1], p[2] + b.pos[2]];
      const P = b.geo.P, o = off[b.name];
      for(let i = 0; i < P.length; i += 3) for(let k = 0; k < 3; k++){ const v = P[i + k] + o[k]; if(v < lo[k]) lo[k] = v; if(v > hi[k]) hi[k] = v; } }
    return { lo, hi, size: hi.map((v, i) => v - lo[i]) };
  }
}
const M2 = (fn) => [-1, 1].forEach(s => fn(s, s < 0 ? "L" : "R"));   // mirror helper: s=-1 is the left side (model faces +Z, left = -X)

/* ---------------------------------------------------------------- weapons */
/* builds the weapon for a stage into g (along +Y from the grip, held in a hand that hangs down -Y;
   the bone is turned forward in the poses). Returns { len, two: bool, off: builder for the off hand or null, bow } */
export function weaponGeo(g, type, sc){
  const B = (len, w, th, o) => g.glow(.35, () => g.blade(len * sc, w * sc, th * sc, o));
  const grip = (l) => g.glow(0, () => g.at([0, -l * sc * .5, 0], 0, 1, () => g.tube([[0, 0, 0], [0, l * sc, 0]], .09 * sc, 5)));
  const guard = (w) => g.glow(.2, () => g.box(w * sc, .14 * sc, .3 * sc));
  const bow = (R, spread) => { g.glow(.4, () => g.at([0, 0, -R * sc * .35], [0, 0, 0], 1, () => {
      const pts = []; for(let i = 0; i <= 10; i++){ const a = (i / 10 - .5) * spread; pts.push([0, Math.sin(a) * R * sc, Math.cos(a) * R * sc * .6]); }
      g.tube(pts, pts.map((_, i) => (.12 - .07 * Math.abs(i / 10 - .5) * 2) * sc), 5);
      const a = spread / 2; g.glow(.9, () => g.tube([[0, -Math.sin(a) * R * sc, Math.cos(a) * R * sc * .6], [0, Math.sin(a) * R * sc, Math.cos(a) * R * sc * .6]], .025 * sc, 3, false));
    })); };
  switch(type){
    case "blade": grip(.8); guard(.6); B(3.2, .55, .12, { tip: .3 }); return { len: 3.2 * sc };
    case "serrated": grip(.8); guard(.7); B(3.4, .6, .12, { serr: .35, tip: .25 }); return { len: 3.4 * sc };
    case "staffblade": g.glow(0, () => g.tube([[0, -2 * sc, 0], [0, 1.8 * sc, 0]], .1 * sc, 5)); g.at([0, 1.8 * sc, 0], 0, 1, () => B(1.6, .45, .1, { tip: .4 })); return { len: 3.4 * sc };
    case "armbow": bow(1.9, 2.2); return { len: 1.9 * sc, bow: true };
    case "daggers": grip(.5); B(1.7, .4, .1, { tip: .4 }); return { len: 1.7 * sc, off: "daggers" };
    case "katana": grip(1.5); g.glow(.3, () => g.at([0, .05 * sc, 0], [Math.PI / 2, 0, 0], 1, () => g.tube([[0, -.05 * sc, 0], [0, .05 * sc, 0]], .45 * sc, 8))); B(6, .55, .14, { curve: .06, tip: .12, single: true }); return { len: 6 * sc, off: "shield" };
    case "saber": grip(1.3); guard(.9); B(5.6, .75, .14, { curve: .12, tip: .2, single: true, serr: .12 }); return { len: 5.6 * sc };
    case "halberd": g.glow(0, () => g.tube([[0, -3.5 * sc, 0], [0, 4 * sc, 0]], .14 * sc, 6)); g.at([0, 4 * sc, 0], 0, 1, () => { B(2.4, .6, .12, { tip: .4 }); g.at([.5 * sc, -.4 * sc, 0], [0, 0, -1.2], 1, () => B(1.2, .9, .1, { tip: .5 })); }); return { len: 6.4 * sc, two: true };
    case "longbow": bow(3.6, 2.4); return { len: 3.6 * sc, bow: true, off: "short" };
    case "dual": grip(1.2); guard(.6); B(5, .55, .13, { curve: .05, tip: .15, single: true }); return { len: 5 * sc, off: "dual" };
    case "greatsword": grip(2.4); guard(2.4); B(11, 1.5, .3, { tip: .14 }); g.glow(.85, () => g.at([0, 1.2 * sc, .17 * sc], 0, 1, () => g.box(.18 * sc, 8 * sc, .04 * sc))); return { len: 11 * sc, two: true };
    case "flamesword": grip(2.4); guard(2.6); B(10.6, 1.7, .3, { tip: .2, serr: .25 }); g.glow(.9, () => { for(let i = 0; i < 5; i++) g.at([(i % 2 ? .8 : -.8) * sc, (2 + i * 1.7) * sc, 0], [0, 0, i % 2 ? -.5 : .5], 1, () => g.cone(.25 * sc, 1.4 * sc, 4)); }); return { len: 10.6 * sc, two: true };
    case "greathalberd": g.glow(0, () => g.tube([[0, -5 * sc, 0], [0, 6 * sc, 0]], .2 * sc, 6)); g.at([0, 6 * sc, 0], 0, 1, () => { B(4, 1.1, .2, { tip: .35 }); g.at([.9 * sc, -.4 * sc, 0], [0, 0, -1.3], 1, () => B(2.2, 1.6, .16, { tip: .5 })); g.at([-.9 * sc, -.4 * sc, 0], [0, 0, 1.3], 1, () => B(1.6, 1.1, .16, { tip: .5 })); }); return { len: 10 * sc, two: true };
    case "greatbow": bow(6.5, 2.5); g.glow(.9, () => g.at([0, 0, -1.1 * sc], 0, 1, () => g.ellip(.35 * sc, .35 * sc, .35 * sc, 6, 4))); return { len: 6.5 * sc, bow: true, off: "short" };
    case "greatdual": grip(1.8); guard(1.4); B(8.6, 1, .22, { curve: .08, tip: .15, single: true }); return { len: 8.6 * sc, off: "greatdual" };
    default: return { len: 0 };
  }
}
export function offGeo(g, type, sc){
  switch(type){
    case "daggers": g.glow(.35, () => g.blade(1.7 * sc, .4 * sc, .1 * sc, { tip: .4 })); return true;
    case "shield": g.glow(.25, () => g.at([0, 0, .2 * sc], [Math.PI / 2, 0, 0], 1, () => { g.tube([[0, -.1 * sc, 0], [0, .1 * sc, 0]], 1.3 * sc, 8); g.glow(.8, () => g.arc(1.25 * sc, .09 * sc, 0, Math.PI * 2, 14, 4)); })); return true;
    case "dual": g.glow(.35, () => g.blade(5 * sc, .55 * sc, .13 * sc, { curve: .05, tip: .15, single: true })); return true;
    case "short": g.glow(.35, () => g.blade(2.4 * sc, .45 * sc, .1 * sc, { tip: .3 })); return true;
    case "greatdual": g.glow(.35, () => g.blade(8.6 * sc, 1 * sc, .22 * sc, { curve: .08, tip: .15, single: true })); return true;
    default: return false;
  }
}
/* crest on a helmet / skull (style from the variant) */
function crest(g, style, sc){
  g.glow(.3, () => {
    if(style === "fins") M2(s => g.at([s * .35 * sc, .5 * sc, -.2 * sc], [-.9, 0, s * .25], 1, () => g.blade(1.6 * sc, .5 * sc, .08 * sc, { tip: .5, curve: -.2 })));
    else if(style === "flame") for(let i = 0; i < 5; i++) g.at([(i - 2) * .22 * sc, .55 * sc, -.15 * sc], [-.5 - Math.abs(i - 2) * .15, 0, (i - 2) * -.18], 1, () => g.cone(.14 * sc, (1.6 - Math.abs(i - 2) * .35) * sc, 4));
    else if(style === "horns") M2(s => { const pts = []; for(let i = 0; i <= 6; i++){ const t = i / 6; pts.push([s * (.35 + t * .7) * sc, (.35 + Math.sin(t * 2.2) * .9) * sc, (-.1 - t * 1.4) * sc]); } g.tube(pts, pts.map((_, i) => (.2 - i * .03) * sc), 5); });
    else if(style === "crown") for(let i = 0; i < 5; i++){ const a = (i / 4 - .5) * 2.2; g.at([Math.sin(a) * .55 * sc, .45 * sc, Math.cos(a) * .3 * sc - .1 * sc], [-.2, a * .3, -a * .25], 1, () => g.cone(.1 * sc, (.8 + (i === 2 ? .6 : 0)) * sc, 4)); }
  });
}

/* ================================================================ the five models */
/* every stage is its own rig (not a scaled copy): different bone sets, proportions and parts */
export function buildRig(st, variant, lite){
  const V = VARIANTS[variant] || VARIANTS.classic, rig = new Rig(lite), wt = V.w[st - 1];
  rig.stage = st; rig.variant = V.id; rig.weaponType = wt;
  [null, g1, g2, g3, g4, g5][st](rig, V, wt, lite);
  return rig;
}
/* 1 RIBCAGE: spine column behind the player, six curved rib pairs, floating ember crown, sternum bar,
   two partial claw arms that only manifest for attacks, a ground sigil. No skull, no armor. */
function g1(R, V, wt, lite){
  R.bone("root", null, [0, 0, 0], g => g.glow(1, () => g.arc(2.4, .05, 0, Math.PI * 2, lite ? 16 : 24, 3)));
  R.bone("spine", "root", [0, .9, -.55], g => {
    g.tube([[0, -.6, 0], [0, .5, -.08], [0, 1.4, -.02], [0, 2.1, .05]], [.11, .12, .1, .09], 6);
    for(let i = 0; i < (lite ? 5 : 8); i++) g.at([0, -.3 + i * .32, -.06], [0, 0, 0], 1, () => g.box(.3, .1, .22));
  });
  M2((s, n) => R.bone("ribs" + n, "spine", [s * .08, 0, 0], g => {
    for(let i = 0; i < 6; i++){
      const y = -.25 + i * .34, r = 1.25 + .45 * Math.sin((i + .8) / 6.4 * Math.PI), pts = [];
      for(let k = 0; k <= 8; k++){ const a = -1.45 + k / 8 * 2.75; pts.push([s * Math.sin(Math.PI / 2 + a * .5 - .2) * 0 + s * Math.cos(a) * r * .95, y - Math.sin(k / 8 * Math.PI) * .12 - k * .015, Math.sin(a) * r + .5]); }
      g.tube(pts, pts.map((_, k) => .075 - k * .004), lite ? 4 : 5, false);
    }
    g.glow(.6, () => g.at([s * .25, .6, 1.95], 0, 1, () => g.tube([[0, -.6, 0], [0, .9, 0]], .06, 4)));
  }));
  R.bone("crown", "spine", [0, 2.45, .25], g => g.glow(.75, () => { for(let i = 0; i < 5; i++){ const a = i / 5 * Math.PI * 2; g.at([Math.cos(a) * .42, 0, Math.sin(a) * .42], [Math.cos(a) * .4, 0, -Math.sin(a) * .4], 1, () => g.cone(.07, .55, 4)); } g.arc(.42, .035, 0, Math.PI * 2, 12, 3); }));
  M2((s, n) => {
    R.bone("arm" + n, "spine", [s * 1.35, 1.6, .55], g => { g.ellip(.18, .18, .18, 6, 4); g.limb(1.1, .09, .07, 5); });
    R.bone("fore" + n, "arm" + n, [0, -1.1, 0], g => { g.limb(1, .075, .06, 5); g.glow(.5, () => { for(let f = -1; f <= 1; f++) g.at([f * .09, -1.02, .05], [.35, 0, f * .25], 1, () => g.tube([[0, 0, 0], [0, -.35, .08], [0, -.55, .22]], [.05, .04, .01], 4)); }); });
  });
  R.arms = ["armL", "armR", "foreL", "foreR"];   // partial: hidden until an attack calls them
  R.eyes = null;
}
/* 2 SKELETAL: upper body rising from a chakra mist column: long-jawed skull with a forward-swept twin crest,
   full ribcage, clavicles, heavy ball shoulders, complete arms and four-fingered hands. Unstable shimmer. */
function g2(R, V, wt, lite){
  R.bone("root", null, [0, 0, 0], g => g.glow(.45, () => g.tube([[0, 0, 0], [0, .9, 0], [0, 1.7, 0]], [1.6, 1.05, .55], lite ? 7 : 9, false)));
  R.bone("torso", "root", [0, 1.5, -.25], g => {
    g.tube([[0, 0, -.3], [0, 1.2, -.42], [0, 2.4, -.3], [0, 3, -.15]], [.17, .18, .16, .14], 6);
    for(let i = 0; i < 7; i++){ const y = .55 + i * .3, r = .85 + .35 * Math.sin((i + 1) / 8 * Math.PI);
      M2(s => { const pts = []; for(let k = 0; k <= 7; k++){ const a = -1.4 + k / 7 * 2.5; pts.push([s * Math.cos(a) * r * 1.1, y - Math.sin(k / 7 * Math.PI) * .1, Math.sin(a) * r * .75]); } g.tube(pts, .07, lite ? 4 : 5, false); }); }
    g.tube([[0, .7, .72], [0, 2.4, .62]], .09, 5);
    M2(s => g.tube([[0, 2.95, .1], [s * .8, 3.05, .05], [s * 1.5, 2.95, -.05]], .09, 5));
    M2(s => g.at([s * .7, 2.3, -.75], [0, s * .3, 0], 1, () => g.plate(.9, 1.3, .08, .6)));
  });
  R.bone("head", "torso", [0, 3.35, .15], g => {
    g.ellip(.62, .66, .72, lite ? 7 : 9, lite ? 5 : 6);
    g.at([0, .12, .55], 0, 1, () => g.box(1.05, .18, .3));
    g.glow(1, () => M2(s => g.at([s * .24, -.02, .62], 0, 1, () => g.ellip(.12, .09, .06, 6, 4))));
    g.at([0, -.25, .7], [.3, 0, 0], 1, () => g.cone(.13, .3, 4));
    M2(s => g.glow(.25, () => g.at([s * .3, .45, .2], [1.1, 0, s * -.25], 1, () => g.cone(.12, 1.2, 4))));
    M2(s => g.at([s * .58, -.15, .2], [0, 0, s * 1.3], 1, () => g.cone(.08, .45, 4)));
  });
  R.bone("jaw", "head", [0, -.38, .2], g => {
    const pts = []; for(let k = 0; k <= 8; k++){ const a = -1.3 + k / 8 * 2.6; pts.push([Math.sin(a) * .48, -.1 - Math.cos(a) * .05, Math.cos(a) * .55 - .05]); }
    g.tube(pts, .07, 4, false);
    g.glow(.4, () => { for(let k = 1; k < 8; k++) g.at(pts[k], [0, 0, Math.PI], 1, () => g.cone(.035, .16, 3)); });
  });
  M2((s, n) => {
    R.bone("sh" + n, "torso", [s * 1.55, 2.85, -.05], g => g.ellip(.34, .32, .34, 7, 5));
    R.bone("up" + n, "sh" + n, [0, 0, 0], g => { g.limb(1.65, .15, .11, 6); g.at([0, -1.65, 0], 0, 1, () => g.ellip(.16, .16, .16, 6, 4)); });
    R.bone("fore" + n, "up" + n, [0, -1.65, 0], g => { g.at([-.07, 0, 0], 0, 1, () => g.limb(1.5, .09, .07, 5)); g.at([.08, 0, 0], 0, 1, () => g.limb(1.5, .07, .06, 5)); });
    R.bone("hand" + n, "fore" + n, [0, -1.55, 0], g => { g.box(.42, .4, .2);
      g.glow(.35, () => { for(let f = 0; f < 4; f++) g.at([(f - 1.5) * .11, -.2, .02], [.2, 0, (f - 1.5) * .12], 1, () => g.tube([[0, 0, 0], [0, -.32, .05], [0, -.6, .2]], [.05, .04, .012], 4)); }); });
  });
  R.eyes = "head"; R.weaponBone = null;
}
/* 3 ARMORED: skeleton sealed in plate. Layered tassets over a mist waist, heavy layered chest, helmet with
   a slit visor and variant crest, three-layer pauldrons, vambraces with a bracer shield, gauntlets,
   and the first forming weapon. Heavier, wider, slower. */
function g3(R, V, wt, lite){
  R.bone("root", null, [0, 0, 0], g => g.glow(.4, () => g.tube([[0, 0, 0], [0, 1.4, 0]], [2, 1.2], lite ? 7 : 9, false)));
  R.bone("waist", "root", [0, 1.6, 0], g => {
    for(let i = 0; i < (lite ? 6 : 8); i++){ const a = (i / (lite ? 6 : 8)) * Math.PI * 2; g.at([Math.sin(a) * 1.25, -.2, Math.cos(a) * 1.05], [.25 * Math.cos(a), a, 0], 1, () => g.plate(1.05, 1.5, .1, .4)); }
    g.tube([[0, .6, 0], [0, .9, 0]], 1.3, lite ? 8 : 10);
  });
  R.bone("torso", "waist", [0, .9, 0], g => {
    g.tube([[0, 0, 0], [0, 1.2, 0], [0, 2.6, .05], [0, 3.3, 0]], [1.15, 1.35, 1.6, 1.1], lite ? 8 : 10, true, .72);
    g.at([0, 2.2, .82], [-.1, 0, 0], 1, () => g.plate(2.3, 1.5, .14, .9));
    g.at([0, 1.25, .82], [.05, 0, 0], 1, () => g.plate(2, 1, .12, .8));
    g.glow(.8, () => g.at([0, 2.35, 1.0], 0, 1, () => g.ellip(.22, .22, .1, 6, 4)));
    g.at([0, 3.4, -.05], 0, 1, () => g.tube([[0, 0, 0], [0, .35, 0]], [1.0, .7], lite ? 7 : 9));
  });
  R.bone("head", "torso", [0, 3.95, .15], g => {
    g.ellip(.72, .78, .78, lite ? 7 : 9, 6);
    g.at([0, -.05, .66], [-.1, 0, 0], 1, () => g.plate(1.2, .7, .1, 1.2));
    g.glow(1, () => g.at([0, .02, .76], 0, 1, () => g.box(.9, .07, .05)));
    M2(s => g.at([s * .62, -.3, .25], [0, s * .5, 0], 1, () => g.plate(.5, .75, .08, .3)));
    crest(g, V.crest, 1);
  });
  M2((s, n) => {
    R.bone("sh" + n, "torso", [s * 1.95, 3.05, 0], g => { for(let k = 0; k < 3; k++) g.at([s * .15 * k, .25 - k * .32, 0], [0, 0, s * (.45 + k * .18)], 1, () => g.plate(1.5 - k * .15, .65, .12, 1.4)); g.glow(.3, () => g.at([s * .25, .7, 0], [0, 0, s * -.4], 1, () => g.cone(.16, .9, 4))); });
    R.bone("up" + n, "sh" + n, [s * .2, -.2, 0], g => { g.limb(2, .34, .3, 7); g.at([0, -1, 0], 0, 1, () => g.tube([[0, -.45, 0], [0, .45, 0]], .4, 7)); });
    R.bone("fore" + n, "up" + n, [0, -2, 0], g => { g.limb(1.9, .3, .26, 7); g.at([0, -1.1, 0], 0, 1, () => g.tube([[0, -.6, 0], [0, .6, 0]], .38, 7)); });
    R.bone("hand" + n, "fore" + n, [0, -1.95, 0], g => { g.box(.62, .62, .36); for(let f = 0; f < 4; f++) g.at([(f - 1.5) * .15, -.35, .1], [.5, 0, 0], 1, () => g.box(.12, .42, .14)); });
  });
  R.bone("bracer", "foreL", [-.42, -1.1, .1], g => g.glow(.25, () => g.at([0, 0, 0], [0, Math.PI / 2, 0], 1, () => g.plate(1.4, 1.9, .14, .6))));
  addWeapon(R, wt, .82, "handR", "handL");
  R.eyes = "head";
}
/* 4 COMPLETE: full humanoid warrior on its own legs. Faceplate with a grille mouth guard and long swept horns
   (or the variant crest), segmented chest, belt, back banner, articulated legs with greaves, full weapon
   plus an off-hand piece. */
function g4(R, V, wt, lite){
  R.bone("root", null, [0, 0, 0], g => g.glow(.9, () => g.arc(4.2, .07, 0, Math.PI * 2, lite ? 16 : 24, 3)));
  R.bone("hips", "root", [0, 4.4, 0], g => {
    g.tube([[0, -.3, 0], [0, .5, 0]], [1.3, 1.2], lite ? 8 : 10, true, .8);
    M2(s => g.at([s * 1.0, -.7, .3], [.15, s * .3, 0], 1, () => g.plate(1.1, 1.6, .1, .5)));
    g.at([0, -.6, 1.0], [.1, 0, 0], 1, () => g.plate(.9, 1.4, .1, .3));
  });
  R.bone("torso", "hips", [0, .5, 0], g => {
    g.tube([[0, 0, 0], [0, 1.2, .05], [0, 2.8, .12], [0, 3.6, 0]], [1.05, 1.25, 1.65, 1.15], lite ? 8 : 10, true, .7);
    for(let k = 0; k < 3; k++) g.at([0, .4 + k * .45, .75], [.05, 0, 0], 1, () => g.plate(1.8 - k * .1, .4, .1, .9));
    g.at([0, 2.6, .86], [-.12, 0, 0], 1, () => g.plate(2.5, 1.4, .14, 1));
    g.glow(.85, () => g.at([0, 2.6, 1.05], 0, 1, () => g.ellip(.25, .3, .1, 6, 4)));
    g.glow(.3, () => g.tube([[0, .02, 0], [0, .2, 0]], 1.12, lite ? 8 : 10, false));
  });
  R.bone("cape", "torso", [0, 3.3, -1.05], g => g.glow(.15, () => g.at([0, -2.6, 0], [.05, 0, 0], 1, () => g.plate(2.6, 5.2, .08, .5, lite ? 3 : 5))));
  R.bone("head", "torso", [0, 4.05, .15], g => {
    g.ellip(.78, .85, .85, lite ? 8 : 10, 6);
    g.at([0, -.12, .75], [-.08, 0, 0], 1, () => g.plate(1.2, 1.05, .12, 1.3));
    for(let k = 0; k < (lite ? 3 : 5); k++) g.at([(k - (lite ? 1 : 2)) * .17, -.45, .9], 0, 1, () => g.box(.08, .3, .08));
    g.glow(1, () => M2(s => g.at([s * .27, .05, .9], [0, 0, s * .2], 1, () => g.box(.3, .07, .05))));
    if(V.crest === "fins") M2(s => { const pts = []; for(let i = 0; i <= 6; i++){ const t = i / 6; pts.push([s * (.5 + t * .4), .5 + t * 1.8, -.1 - t * 1.6]); } g.glow(.3, () => g.tube(pts, pts.map((_, i) => .17 - i * .025), 5)); });
    else crest(g, V.crest, 1.25);
  });
  M2((s, n) => {
    R.bone("sh" + n, "torso", [s * 2.25, 3.35, 0], g => { g.at([s * .3, .1, 0], [0, 0, s * .55], 1, () => g.plate(1.9, .9, .14, 1.6)); g.at([s * .45, -.35, 0], [0, 0, s * .75], 1, () => g.plate(1.6, .7, .12, 1.5)); g.ellip(.55, .55, .55, 7, 5); });
    R.bone("up" + n, "sh" + n, [s * .15, -.3, 0], g => { g.limb(2.6, .38, .33, 7); });
    R.bone("fore" + n, "up" + n, [0, -2.6, 0], g => { g.limb(2.4, .34, .29, 7); g.at([0, -1.4, 0], 0, 1, () => g.tube([[0, -.75, 0], [0, .75, 0]], .42, 7)); });
    R.bone("hand" + n, "fore" + n, [0, -2.45, 0], g => { g.box(.72, .7, .4); for(let f = 0; f < 4; f++) g.at([(f - 1.5) * .17, -.4, .12], [.6, 0, 0], 1, () => g.box(.14, .48, .16)); });
    R.bone("thigh" + n, "hips", [s * .85, -.3, 0], g => { g.limb(2.1, .55, .45, 7); g.at([s * .15, -.7, .1], [0, 0, s * .15], 1, () => g.plate(1.0, 1.4, .1, .9)); });
    R.bone("shin" + n, "thigh" + n, [0, -2.1, 0], g => { g.limb(1.95, .42, .34, 7); g.glow(.15, () => g.at([0, -.9, .3], 0, 1, () => g.plate(.8, 1.6, .12, 1.2))); });
    R.bone("foot" + n, "shin" + n, [0, -1.95, 0], g => { g.at([0, -.18, .35], 0, 1, () => g.box(.75, .36, 1.4)); });
  });
  addWeapon(R, wt, 1, "handR", "handL");
  R.eyes = "head"; R.legs = true;
}
/* 5 FULL: towering sovereign. Tiered robe-armor skirt over stomping greaves, broad pagoda pauldrons,
   a masked head under a crown of seven radiating spires, wing-like mantle sheets, a second pair of arms
   folded at the back holding a spectral bow (used by the Barrage), the ultimate weapon, and variant extras
   (Six Paths orbs, Divine halo). */
function g5(R, V, wt, lite){
  R.bone("root", null, [0, 0, 0], g => g.glow(.9, () => { g.arc(6.2, .1, 0, Math.PI * 2, lite ? 18 : 28, 3); g.arc(4.6, .05, 0, Math.PI * 2, lite ? 14 : 22, 3); }));
  R.bone("hips", "root", [0, 5.6, 0], g => {
    for(let t = 0; t < 3; t++){ const n = lite ? 7 : 10, rr = 1.6 + t * .75, y = -.6 - t * 1.45;
      for(let i = 0; i < n; i++){ const a = (i + t * .5) / n * Math.PI * 2; g.at([Math.sin(a) * rr, y, Math.cos(a) * rr * .85], [.22 + t * .05, a, 0], 1, () => g.plate(1.5 + t * .3, 1.8, .1, .3, 3)); } }
    g.glow(.35, () => g.tube([[0, -.2, 0], [0, .45, 0]], 1.5, lite ? 8 : 12));
  });
  R.bone("torso", "hips", [0, .45, 0], g => {
    g.tube([[0, 0, 0], [0, 1.6, .05], [0, 3.4, .15], [0, 4.4, 0]], [1.3, 1.5, 2.1, 1.4], lite ? 9 : 12, true, .7);
    g.at([0, 3.1, 1.12], [-.12, 0, 0], 1, () => g.plate(3.2, 1.8, .16, 1.1));
    for(let k = 0; k < 4; k++) g.at([0, .5 + k * .45, .95], [.05, 0, 0], 1, () => g.plate(2.2 - k * .08, .38, .1, 1));
    g.glow(1, () => g.at([0, 3.2, 1.33], 0, 1, () => g.ellip(.32, .4, .12, 7, 4)));
    g.glow(.5, () => { for(let k = 0; k < 2; k++) g.at([0, 1.9 + k * .35, 0], 0, 1, () => g.tube([[0, 0, 0], [0, .12, 0]], 1.62, lite ? 9 : 12, false)); });
  });
  R.bone("head", "torso", [0, 4.95, .2], g => {
    g.ellip(.9, 1.0, .95, lite ? 8 : 10, 7);
    g.at([0, -.15, .85], [-.06, 0, 0], 1, () => g.plate(1.45, 1.35, .14, 1.4));
    g.glow(1, () => { M2(s => g.at([s * .32, .1, 1.02], [0, 0, s * .25], 1, () => g.box(.38, .09, .05))); g.at([0, .45, 1.0], 0, 1, () => g.ellip(.09, .14, .05, 5, 3)); });
    g.at([0, -.75, .7], [.3, 0, 0], 1, () => g.plate(.9, .5, .1, .8));
    M2(s => g.at([s * .85, .05, .1], [0, s * .4, s * .25], 1, () => g.blade(.9, .7, .08, { tip: .6 })));
  });
  R.bone("crown", "head", [0, .85, -.25], g => g.glow(.55, () => {
    const n = 7; for(let i = 0; i < n; i++){ const a = (i / (n - 1) - .5) * 2.6; g.at([Math.sin(a) * .6, 0, -Math.cos(a) * .2], [-.25, 0, -a * .55], 1, () => g.blade((i === 3 ? 3.2 : 2.3 - Math.abs(i - 3) * .3), .5, .08, { tip: .5 })); }
    if(V.halo) g.glow(1, () => g.at([0, .6, -.5], [Math.PI / 2, 0, 0], 1, () => g.arc(2.4, .08, 0, Math.PI * 2, 24, 4)));
  }));
  M2((s, n) => {
    R.bone("mantle" + n, "torso", [s * 1.6, 4.0, -1.0], g => g.glow(.25, () => g.at([s * 1.6, -2.8, -.6], [.25, s * -.6, s * .15], 1, () => g.plate(2.8, 6.2, .08, .7, lite ? 3 : 5))));
    R.bone("sh" + n, "torso", [s * 2.9, 4.05, 0], g => {
      for(let k = 0; k < 3; k++) g.at([s * (.2 + k * .25), .45 - k * .5, 0], [0, 0, s * (.35 + k * .2)], 1, () => g.plate(2.6 - k * .3, .75, .14, 1.9));
      g.ellip(.7, .7, .7, 7, 5);
      g.glow(.3, () => g.at([s * .6, .9, 0], [0, 0, s * -.55], 1, () => g.cone(.2, 1.3, 4)));
    });
    R.bone("up" + n, "sh" + n, [s * .25, -.4, 0], g => g.limb(3.3, .48, .42, 8));
    R.bone("fore" + n, "up" + n, [0, -3.3, 0], g => { g.limb(3.0, .43, .37, 8); g.at([0, -1.7, 0], 0, 1, () => g.tube([[0, -.95, 0], [0, .95, 0]], .55, 8)); });
    R.bone("hand" + n, "fore" + n, [0, -3.1, 0], g => { g.box(.92, .9, .5); for(let f = 0; f < 4; f++) g.at([(f - 1.5) * .22, -.5, .15], [.6, 0, 0], 1, () => g.box(.18, .62, .2)); });
    R.bone("bup" + n, "torso", [s * 1.4, 3.6, -1.1], g => g.glow(.2, () => g.limb(2.4, .26, .22, 6)));
    R.bone("bfore" + n, "bup" + n, [0, -2.4, 0], g => g.glow(.2, () => { g.limb(2.2, .22, .18, 6); g.at([0, -2.25, 0], 0, 1, () => g.box(.4, .4, .3)); }));
    R.bone("thigh" + n, "hips", [s * 1.0, -.4, 0], g => g.limb(2.5, .62, .52, 7));
    R.bone("shin" + n, "thigh" + n, [0, -2.5, 0], g => { g.limb(2.3, .5, .42, 7); g.glow(.2, () => g.at([0, -1.1, .38], 0, 1, () => g.plate(1, 2, .14, 1.3))); });
    R.bone("foot" + n, "shin" + n, [0, -2.3, 0], g => g.at([0, -.2, .45], 0, 1, () => g.box(.95, .42, 1.8)));
  });
  R.bone("bow", "torso", [0, 4.6, -1.9], g => g.glow(.5, () => { const pts = []; for(let i = 0; i <= 10; i++){ const a = (i / 10 - .5) * 2.4; pts.push([Math.sin(a) * 4.2, Math.cos(a) * 1.4 - 1.0, 0]); } g.tube(pts, pts.map((_, i) => .16 - Math.abs(i - 5) * .02), 5); g.glow(.9, () => g.tube([pts[0], pts[10]], .03, 3, false)); }));
  if(V.orbs) R.bone("orbs", "torso", [0, 3.4, -2.4], g => g.glow(.95, () => { for(let i = 0; i < V.orbs; i++){ const a = i / V.orbs * Math.PI * 2; g.at([Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0], 0, 1, () => g.ellip(.38, .38, .38, 6, 4)); } }));
  addWeapon(R, wt, 1, "handR", "handL");
  R.eyes = "head"; R.legs = true;
}
function addWeapon(R, wt, sc, main, off){
  let info = null;
  R.bone("weapon", main, [0, -.35, .15], g => { info = weaponGeo(g, wt, sc); });
  R.weaponBone = "weapon"; R.weaponInfo = info || { len: 0 };
  if(info && info.off) R.bone("offhand", off, [0, -.35, .15], g => offGeo(g, info.off, sc));
}

/* ================================================================ rig cache (arrays only) */
const RIG_CACHE = new Map();
export function rigData(st, variant, lite){
  const key = st + "|" + variant + "|" + (lite ? 1 : 0);
  let d = RIG_CACHE.get(key);
  if(d) return d;
  const rig = buildRig(st, variant, lite);
  d = { key, st, variant, lite: !!lite, weaponType: rig.weaponType, weaponInfo: rig.weaponInfo || { len: 0 }, arms: rig.arms || null, legs: !!rig.legs, eyes: rig.eyes,
    tris: rig.tris, bounds: rig.bounds(),
    bones: rig.bones.map(b => ({ name: b.name, parent: b.parent, pos: b.pos.slice(), P: new Float32Array(b.geo.P), A: new Float32Array(b.geo.A), tris: b.geo.tris })) };
  RIG_CACHE.set(key, d);
  return d;
}
export function cacheSize(){ return RIG_CACHE.size; }

/* ================================================================ colour */
function hexRgb(h){ const n = parseInt(String(h).replace("#", ""), 16) || 0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
function paint(col, A, pal){
  const c = hexRgb(pal.core), r = hexRgb(pal.rim), dark = !!pal.dark;
  for(let i = 0, j = 0; i < A.length; i += 2, j += 3){
    const sh = A[i], k = A[i + 1];
    for(let q = 0; q < 3; q++){
      const body = dark ? c[q] * sh * 1.6 + .03 : c[q] * (.35 + .75 * sh);
      col[j + q] = Math.min(1, body + (r[q] - body) * k);
    }
  }
}

/* ================================================================ poses */
/* each stage has its own animation set. Names are unique per stage (tested). */
export const ANIMS = {
  1: { idle: "breath", move: "drift", activate: "kindle", dismiss: "gutter", light: "claw", heavy: "cageSlam", hit: "rattle", guard: "clench", burst: "flare" },
  2: { idle: "sway", move: "lurch", activate: "rise", dismiss: "crumble", light: "jab", heavy: "hammer", hit: "recoil", guard: "cross", strike: "haymaker", slam: "groundFists", reach: "stretch" },
  3: { idle: "vigil", move: "march", activate: "forge", dismiss: "unforge", light: "slash", heavy: "cleaveDown", hit: "stagger", guard: "bulwark", cleave: "wideCleave", throw: "hurl", impact: "hammerDown", brace: "shieldUp" },
  4: { idle: "stance", move: "stride", activate: "ascend", dismiss: "kneel", light: "combo3", heavy: "twoHand", hit: "parryHit", guard: "ward", combo: "flurry", cast: "palmCast", sweep: "spin", slam: "leapSlam", dash: "lunge" },
  5: { idle: "dominion", move: "stomp", activate: "descend", dismiss: "dissolve", light: "arcSwing", heavy: "overhead", hit: "tremor", guard: "aegis", strike: "worldCleave", barrage: "drawVolley", devast: "spreadSlam", ultimate: "heavenfall" }
};
export const ADUR = { 1: { activate: .9, dismiss: .8 }, 2: { activate: 1.1, dismiss: 1 }, 3: { activate: 1.2, dismiss: 1.1 }, 4: { activate: 1.4, dismiss: 1.3 }, 5: { activate: 1.8, dismiss: 1.6 } };
const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const win = (t, a, b) => sm((t - a) / Math.max(1e-4, b - a));         // 0 -> 1 between a and b
const bell = (t, a, m, b) => t < m ? win(t, a, m) : 1 - win(t, m, b);   // 0 -> 1 -> 0
/* P: { R: {bone: [x,y,z]}, S: {bone: s}, y, yaw, arm, glow, shake } — all deltas, reset every frame */
function R(P, b, x, y, z){ const r = P.R[b]; if(r){ r[0] += x; r[1] += y; r[2] += z; } }
function S(P, b, s){ if(b in P.S) P.S[b] *= s; }
function both(P, b, x, y, z){ R(P, b + "L", x, -y, -z); R(P, b + "R", x, y, z); }

const POSE = {
  1(P, a, t, ph, side, d){
    switch(a){
      case "breath": { const b = Math.sin(ph * 1.6); S(P, "ribsL", 1 + .03 * b); S(P, "ribsR", 1 + .03 * b); R(P, "crown", 0, ph * .6 % (Math.PI * 2), 0); R(P, "spine", .02 * b, 0, 0); break; }
      case "drift": R(P, "spine", .12, 0, Math.sin(ph * 3) * .03); break;
      case "kindle": { const k = t / d; S(P, "spine", .2 + .8 * win(k, 0, .3)); S(P, "ribsL", win(k, .2, .8)); S(P, "ribsR", win(k, .25, .85)); S(P, "crown", win(k, .7, 1)); P.glow += 1.5 * bell(k, 0, .8, 1); break; }
      case "gutter": { const k = t / d; S(P, "ribsL", 1 - win(k, 0, .7)); S(P, "ribsR", 1 - win(k, .05, .75)); S(P, "crown", 1 - win(k, 0, .4)); P.y -= win(k, .5, 1) * .8; break; }
      case "claw": { P.arm = Math.max(P.arm, bell(t, 0, .12, .62)); const s = side < 0 ? "L" : "R", k = win(t, .05, .24); R(P, "arm" + s, -1.3 * k, 0, (side < 0 ? 1 : -1) * (.6 - 1.2 * k)); R(P, "fore" + s, -.4 * k, 0, 0); break; }
      case "cageSlam": { P.arm = Math.max(P.arm, bell(t, 0, .15, .9)); const up = win(t, 0, .3), dn = win(t, .3, .42); both(P, "arm", -2.7 * up + 2.2 * dn, 0, -.2); both(P, "fore", -.5 * up + .3 * dn, 0, 0); R(P, "spine", .25 * dn, 0, 0); break; }
      case "clench": { const k = bell(t, 0, .15, d); S(P, "ribsL", 1 - .14 * k); S(P, "ribsR", 1 - .14 * k); P.glow += .8 * k; break; }
      case "flare": { const k = bell(t, .05, .3, .6); S(P, "ribsL", 1 + .3 * k); S(P, "ribsR", 1 + .3 * k); S(P, "crown", 1 + .5 * k); P.glow += 1.2 * k; break; }
      case "rattle": { const k = bell(t, 0, .05, .35); R(P, "ribsL", 0, Math.sin(t * 60) * .08 * k, 0); R(P, "ribsR", 0, -Math.sin(t * 60) * .08 * k, 0); break; }
    }
  },
  2(P, a, t, ph, side, d){
    switch(a){
      case "sway": { R(P, "torso", 0, Math.sin(ph * .7) * .06, Math.sin(ph * .9) * .05); R(P, "jaw", .12 + Math.sin(ph * 2.3) * .1, 0, 0); R(P, "head", Math.sin(ph * 1.1) * .06, Math.sin(ph * .5) * .15, 0);
        const j = Math.sin(ph * 17) * Math.sin(ph * 3.1) * .025; R(P, "shL", j, 0, j); R(P, "shR", -j, 0, j); both(P, "up", 0, 0, .25); both(P, "fore", -.35, 0, 0); break; }
      case "lurch": { R(P, "torso", .18, 0, Math.sin(ph * 4) * .05); both(P, "up", Math.sin(ph * 4) * .25, 0, 0); break; }
      case "rise": { const k = t / d; P.y -= (1 - win(k, 0, .6)) * 4; S(P, "head", win(k, .5, .9)); both(P, "up", -2.4 * (1 - win(k, .3, 1)), 0, 0); R(P, "jaw", .6 * bell(k, .6, .85, 1), 0, 0); P.glow += bell(k, 0, .5, 1); break; }
      case "crumble": { const k = t / d; R(P, "head", .6 * win(k, 0, .5), 0, .3 * win(k, .2, .7)); R(P, "jaw", .8 * win(k, 0, .3), 0, 0); both(P, "up", .4 * win(k, .1, .6), 0, -.4 * win(k, .1, .6)); P.y -= win(k, .3, 1) * 3.5; break; }
      case "jab": { const s = side < 0 ? "L" : "R", k = bell(t, 0, .2, .55); R(P, "up" + s, -1.55 * k, 0, 0); R(P, "fore" + s, .25 * k, 0, 0); R(P, "torso", 0, side * -.3 * k, 0); break; }
      case "hammer": { const up = win(t, 0, .35), dn = win(t, .35, .48); both(P, "up", -2.8 * up + 2.1 * dn, 0, .1); both(P, "fore", -.3 * up, 0, 0); R(P, "torso", -.15 * up + .5 * dn, 0, 0); R(P, "head", .3 * dn, 0, 0); break; }
      case "haymaker": { const s = "R", w = win(t, 0, .2), hit = win(t, .2, .34); R(P, "up" + s, -1.4, 0, 1.4 * w - 2.2 * hit); R(P, "torso", 0, .5 * w - 1 * hit, 0); R(P, "fore" + s, -.4, 0, 0); break; }
      case "groundFists": { const up = win(t, 0, .35), dn = win(t, .35, .52); both(P, "up", -2.6 * up + 2.5 * dn, 0, -.2 * dn); R(P, "torso", -.2 * up + .7 * dn, 0, 0); P.y -= .6 * dn * (1 - win(t, .8, 1.2)); break; }
      case "stretch": { const k = bell(t, .05, .3, .9); R(P, "upR", -1.6 * k, 0, 0); R(P, "foreR", 0, 0, 0); S(P, "foreR", 1 + .9 * k); S(P, "handR", 1 + .5 * k); R(P, "torso", 0, -.3 * k, 0); break; }
      case "cross": { const k = bell(t, 0, .12, d); both(P, "up", -1.35 * k, 0, -.55 * k); both(P, "fore", -.9 * k, 0, 0); R(P, "head", .25 * k, 0, 0); break; }
      case "recoil": { const k = bell(t, 0, .06, .4); R(P, "torso", -.25 * k, 0, 0); R(P, "head", -.35 * k, 0, 0); break; }
    }
  },
  3(P, a, t, ph, side, d){
    switch(a){
      case "vigil": { const b = Math.sin(ph * 1.2); R(P, "torso", .02 * b, Math.sin(ph * .4) * .05, 0); R(P, "head", 0, Math.sin(ph * .35) * .2, 0); both(P, "up", .05, 0, .18); R(P, "foreR", -.7, 0, 0); R(P, "weapon", 1.1, 0, 0); R(P, "foreL", -.35, 0, 0); break; }
      case "march": { const s = Math.sin(ph * 3.2); R(P, "torso", .1, s * .06, 0); R(P, "waist", 0, -s * .08, 0); both(P, "up", s * .18, 0, 0); P.y += Math.abs(s) * .12; break; }
      case "forge": { const k = t / d; S(P, "torso", 1.35 - .35 * win(k, .2, .75)); S(P, "waist", 1.3 - .3 * win(k, .1, .6)); S(P, "shL", win(k, .35, .7) * 1); S(P, "shR", win(k, .35, .7)); S(P, "head", win(k, .55, .85)); S(P, "weapon", win(k, .75, 1)); S(P, "bracer", win(k, .6, .9)); P.glow += 1.4 * bell(k, .3, .8, 1); break; }
      case "unforge": { const k = t / d; S(P, "torso", 1 + .4 * win(k, 0, .8)); S(P, "shL", 1 + .5 * win(k, 0, .6)); S(P, "shR", 1 + .5 * win(k, 0, .6)); S(P, "weapon", 1 - win(k, 0, .4)); P.y -= win(k, .5, 1) * 2; break; }
      case "slash": { const sgn = side < 0 ? -1 : 1, w = win(t, 0, .22), h = win(t, .22, .36); R(P, "upR", -2.1 * w + 1.2 * h, 0, (.7 * w - 1.3 * h) * sgn); R(P, "foreR", -.3, 0, 0); R(P, "torso", 0, sgn * (.25 * w - .6 * h), 0); R(P, "weapon", .2, 0, 0); break; }
      case "cleaveDown": { const up = win(t, 0, .45), dn = win(t, .45, .6); both(P, "up", -2.9 * up + 2.2 * dn, 0, .25 * up); R(P, "torso", -.2 * up + .5 * dn, 0, 0); R(P, "weapon", -.3 * up, 0, 0); break; }
      case "wideCleave": { const w = win(t, 0, .35), h = win(t, .35, .55); R(P, "upR", -1.5, 0, 1.6 * w - 2.6 * h); R(P, "torso", 0, .7 * w - 1.4 * h, 0); R(P, "waist", 0, .25 * w - .5 * h, 0); R(P, "weapon", .4, 0, 0); break; }
      case "hurl": { const w = win(t, 0, .3), h = win(t, .3, .42); R(P, "upR", -2.6 * w + 1.6 * h, 0, .3 * w); R(P, "foreR", -.8 * w + .8 * h, 0, 0); R(P, "torso", 0, .4 * w - .7 * h, 0); S(P, "weapon", t > .36 && t < 1.2 ? win(t, .9, 1.2) : 1); break; }
      case "hammerDown": { const up = win(t, 0, .5), dn = win(t, .5, .66); both(P, "up", -3 * up + 2.6 * dn, 0, .1); R(P, "torso", -.25 * up + .75 * dn, 0, 0); R(P, "waist", .2 * dn, 0, 0); P.y -= .5 * dn * (1 - win(t, 1, 1.4)); break; }
      case "bulwark": { const k = bell(t, 0, .15, d); both(P, "up", -1.3 * k, 0, .7 * k); both(P, "fore", -1.3 * k, 0, 0); R(P, "torso", .15 * k, 0, 0); S(P, "bracer", 1 + .2 * k); P.glow += .35 * k; break; }
      case "shieldUp": { const k = bell(t, 0, .2, d); R(P, "upL", -1.25 * k, 0, .55 * k); R(P, "foreL", -1.0 * k, 0, 0); R(P, "torso", .12 * k, .25 * k, 0); S(P, "bracer", 1 + .35 * k); P.glow += .5 * k; break; }
      case "stagger": { const k = bell(t, 0, .08, .5); R(P, "torso", -.2 * k, 0, .1 * k); R(P, "head", -.2 * k, 0, 0); break; }
    }
  },
  4(P, a, t, ph, side, d){
    switch(a){
      case "stance": { const b = Math.sin(ph * 1.1); both(P, "thigh", -.12, 0, .05); both(P, "shin", .2, 0, 0); P.y -= .2; R(P, "torso", .03 * b, 0, 0); R(P, "upR", -.5, 0, .2); R(P, "foreR", -.9, 0, 0); R(P, "weapon", .5, 0, 0); R(P, "upL", -.25, 0, -.25); R(P, "foreL", -.6, 0, 0); R(P, "cape", .08 + .05 * Math.sin(ph * 1.7), 0, 0); break; }
      case "stride": { const s = Math.sin(ph * 2.6), c = Math.cos(ph * 2.6); R(P, "thighL", s * .55, 0, 0); R(P, "thighR", -s * .55, 0, 0); R(P, "shinL", Math.max(0, -c) * .8, 0, 0); R(P, "shinR", Math.max(0, c) * .8, 0, 0); both(P, "up", 0, 0, 0); R(P, "upL", -s * .3, 0, 0); R(P, "torso", .08, s * .08, 0); P.y += Math.abs(c) * .25; R(P, "cape", .25, 0, 0); break; }
      case "ascend": { const k = t / d; P.y -= (1 - win(k, 0, .7)) * 8; both(P, "thigh", -1.2 * (1 - win(k, .4, 1)), 0, 0); both(P, "shin", 2 * (1 - win(k, .4, 1)), 0, 0); R(P, "head", -.4 * bell(k, .7, .85, 1), 0, 0); S(P, "weapon", win(k, .7, 1)); P.glow += bell(k, 0, .6, 1) * 1.3; break; }
      case "kneel": { const k = t / d; R(P, "thighR", -1.3 * win(k, 0, .4), 0, 0); R(P, "shinR", 2.2 * win(k, 0, .4), 0, 0); R(P, "thighL", -.3 * win(k, 0, .4), 0, 0); P.y -= 1.6 * win(k, 0, .4) + 3 * win(k, .6, 1); R(P, "head", .5 * win(k, .2, .6), 0, 0); S(P, "weapon", 1 - win(k, .3, .6)); break; }
      case "combo3": { const c = side, w = win(t, 0, .2), h = win(t, .2, .32);
        if(c === 0){ R(P, "upR", -2 * w + 1.3 * h, 0, .8 * w - 1.6 * h); R(P, "torso", 0, .3 * w - .7 * h, 0); }
        else if(c === 1){ R(P, "upR", -1.5, 0, -1.2 * w + 2 * h); R(P, "torso", 0, -.4 * w + .7 * h, 0); }
        else { R(P, "upR", -1.6 * w, 0, .1); R(P, "foreR", .4 * h, 0, 0); R(P, "torso", .2 * h, -.2 * w, 0); R(P, "thighR", -.5 * h, 0, 0); R(P, "weapon", .3 * h, 0, 0); }
        break; }
      case "twoHand": { const up = win(t, 0, .5), dn = win(t, .5, .64); both(P, "up", -3 * up + 2.3 * dn, 0, .3 * up); R(P, "torso", -.25 * up + .6 * dn, 0, 0); both(P, "thigh", -.4 * dn, 0, 0); both(P, "shin", .6 * dn, 0, 0); P.y -= .6 * dn; break; }
      case "flurry": { const i = Math.min(2, Math.floor(t / .26)), u = t - i * .26; POSE[4](P, "combo3", u, ph, i, .26); break; }
      case "palmCast": { const k = bell(t, 0, .2, .8); R(P, "upL", -1.55 * k, 0, 0); R(P, "foreL", .1 * k, 0, 0); R(P, "upR", .4 * k, 0, .4 * k); R(P, "torso", 0, .35 * k, 0); P.glow += .7 * k; break; }
      case "spin": { const w = win(t, 0, .25), sp = win(t, .25, .75); P.yaw += sp * Math.PI * 2; R(P, "upR", -1.5, 0, 1.2 * w); R(P, "torso", 0, .5 * w, 0); both(P, "thigh", -.3, 0, .1); break; }
      case "leapSlam": { const up = win(t, 0, .45), dn = win(t, .45, .7); P.y += 4 * up * (1 - dn); both(P, "up", -2.9 * up + 2.4 * dn, 0, .2); both(P, "thigh", -1 * up * (1 - dn), 0, 0); both(P, "shin", 1.4 * up * (1 - dn) + .6 * dn, 0, 0); R(P, "torso", .5 * dn, 0, 0); break; }
      case "lunge": { const k = bell(t, 0, .1, .55); R(P, "torso", .45 * k, 0, 0); R(P, "upR", .8 * k, 0, .6 * k); R(P, "thighL", -.8 * k, 0, 0); R(P, "thighR", .6 * k, 0, 0); R(P, "cape", .7 * k, 0, 0); break; }
      case "ward": { const k = bell(t, 0, .12, d); R(P, "upL", -1.4 * k, 0, -.4 * k); R(P, "foreL", -1 * k, 0, 0); R(P, "upR", -1.1 * k, 0, .5 * k); R(P, "weapon", -.6 * k, 0, 1 * k); R(P, "torso", -.1 * k, 0, 0); P.glow += .4 * k; break; }
      case "parryHit": { const k = bell(t, 0, .07, .45); R(P, "torso", -.2 * k, 0, 0); R(P, "upR", -.5 * k, 0, 0); break; }
    }
  },
  5(P, a, t, ph, side, d){
    switch(a){
      case "dominion": { const b = Math.sin(ph * .9); R(P, "crown", 0, 0, Math.sin(ph * .3) * .05); S(P, "crown", 1 + .03 * b); R(P, "mantleL", .1 + .06 * Math.sin(ph * 1.3), 0, 0); R(P, "mantleR", .1 + .06 * Math.sin(ph * 1.3 + 1), 0, 0); R(P, "torso", .02 * b, 0, 0);
        R(P, "upR", -.35, 0, .15); R(P, "foreR", -.8, 0, 0); R(P, "weapon", .9, 0, 0); R(P, "upL", -.2, 0, -.2); both(P, "bup", -2.4, 0, .5); both(P, "bfore", -1.4, 0, 0); if("orbs" in P.R) R(P, "orbs", 0, 0, ph * .4 % (Math.PI * 2)); P.y += .15 * b; break; }
      case "stomp": { const s = Math.sin(ph * 1.9), c = Math.cos(ph * 1.9); R(P, "thighL", s * .4, 0, 0); R(P, "thighR", -s * .4, 0, 0); R(P, "shinL", Math.max(0, -c) * .6, 0, 0); R(P, "shinR", Math.max(0, c) * .6, 0, 0); R(P, "torso", .06, s * .05, 0); P.y += Math.abs(c) * .2; R(P, "mantleL", .3, 0, 0); R(P, "mantleR", .3, 0, 0); break; }
      case "descend": { const k = t / d; P.y += (1 - win(k, 0, .75)) * 14; S(P, "crown", win(k, .6, 1)); S(P, "mantleL", win(k, .4, .8)); S(P, "mantleR", win(k, .4, .8)); S(P, "weapon", win(k, .75, 1)); if("orbs" in P.S) S(P, "orbs", win(k, .8, 1)); both(P, "thigh", -.6 * bell(k, .7, .8, 1), 0, 0); P.glow += 1.6 * bell(k, 0, .7, 1); P.land = k > .74 && k < .8; break; }
      case "dissolve": { const k = t / d; S(P, "crown", 1 + win(k, 0, .5) * .8); S(P, "mantleL", 1 - win(k, .1, .6)); S(P, "mantleR", 1 - win(k, .1, .6)); S(P, "weapon", 1 - win(k, 0, .4)); P.y += win(k, .4, 1) * 6; P.glow += .8 * bell(k, 0, .3, 1); break; }
      case "arcSwing": { const sg = side < 0 ? -1 : 1, w = win(t, 0, .3), h = win(t, .3, .48); R(P, "upR", -1.6, 0, sg * (1.5 * w - 2.8 * h)); R(P, "upL", -1.3, 0, sg * (1.2 * w - 2.2 * h)); R(P, "torso", 0, sg * (.6 * w - 1.2 * h), 0); R(P, "hips", 0, sg * (.2 * w - .4 * h), 0); break; }
      case "overhead": { const up = win(t, 0, .6), dn = win(t, .6, .76); both(P, "up", -3.05 * up + 2.4 * dn, 0, .25 * up); R(P, "torso", -.3 * up + .55 * dn, 0, 0); both(P, "thigh", -.35 * dn, 0, 0); both(P, "shin", .5 * dn, 0, 0); P.y -= .7 * dn; break; }
      case "worldCleave": { const up = win(t, 0, .5), dn = win(t, .5, .68); both(P, "up", -3 * up + 2.1 * dn, 0, .2); R(P, "torso", -.35 * up + .7 * dn, 0, 0); R(P, "thighR", -.7 * dn, 0, 0); R(P, "shinR", .4 * dn, 0, 0); P.glow += .8 * bell(t, .3, .5, .9); break; }
      case "drawVolley": { const k = bell(t, 0, .3, 1.7), pull = Math.sin(t * 9) * .5 + .5; R(P, "bupL", -.6 * k, 0, -.8 * k); R(P, "bupR", -.6 * k, 0, .8 * k); R(P, "bforeR", .6 * k * pull, 0, 0); R(P, "bow", -.3 * k, 0, 0); S(P, "bow", 1 + .1 * k); R(P, "upL", -1.5 * k, 0, 0); P.glow += .6 * k; break; }
      case "spreadSlam": { const up = win(t, 0, .45), dn = win(t, .45, .6); both(P, "up", -1.5 * up + 1.3 * dn, 0, 1.4 * up - 1.2 * dn); R(P, "torso", -.3 * up + .5 * dn, 0, 0); P.y += 1.5 * up * (1 - dn); S(P, "crown", 1 + .4 * up); P.glow += 1.2 * up; break; }
      case "heavenfall": { const ch = win(t, 0, 1.0), dn = win(t, 1.0, 1.25); both(P, "up", -3.1 * ch + 2.6 * dn, 0, .15); R(P, "torso", -.4 * ch + .9 * dn, 0, 0); S(P, "crown", 1 + .7 * ch * (1 - dn)); S(P, "weapon", 1 + .35 * ch); P.y += 2 * ch * (1 - dn); both(P, "mantle", -.4 * ch, 0, 0); P.glow += 2 * ch; P.shake = ch * .25; break; }
      case "aegis": { const k = bell(t, 0, .15, d); both(P, "mantle", -1.1 * k, 0, 0); both(P, "bup", -1.6 * k, 0, 1.1 * k); R(P, "upR", -1 * k, 0, .4 * k); S(P, "crown", 1 + .2 * k); P.glow += .7 * k; break; }
      case "tremor": { const k = bell(t, 0, .08, .5); R(P, "torso", -.12 * k, 0, 0); R(P, "head", -.15 * k, 0, 0); break; }
    }
  }
};
export function animList(st){ return Object.values(ANIMS[st] || {}); }

/* ================================================================ the view */
/* build(scene, spec, fxGetter, lite, opts) -> same surface as the old sux.js view
   (update, swing, wave, crystalPos, setColor, dispose, root) plus play(), stage(), info() */
export function build(scene, spec, fxGet, lite, opts = {}){
  const T = DEPS.T3, Proto = Object.getPrototypeOf(T.BoxGeometry), tmp = new T.BoxGeometry(1, 1, 1), Attr = tmp.getAttribute("position").constructor; tmp.dispose && tmp.dispose();
  const variant = opts.variant || "classic";
  let pal = spec || THEMES.blue;
  const root = new T.Group(); root.name = "susanoo2"; scene.add(root);
  const fxRoot = new T.Group(); fxRoot.name = "susanoo2fx"; scene.add(fxRoot);
  const mats = [];
  const mkMat = add => { const m = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .62, depthWrite: false, side: T.DoubleSide, fog: false, blending: add ? T.AdditiveBlending : T.NormalBlending }); mats.push(m); return m; };
  const body = mkMat(false);
  const fxMat = mkMat(true); fxMat.vertexColors = false; fxMat.color = new T.Color(pal.rim);
  const models = [];                              // live stage models (current + the one fading out)
  let cur = null, st = 0, ph = 0, act = null, side = 1, fadeOut = null, dead = false, camFade = 1;
  const P = { R: {}, S: {}, y: 0, yaw: 0, arm: 0, glow: 0, shake: 0, land: false };

  function makeModel(s){
    const d = rigData(s, variant, lite), g = new T.Group(), bones = {}, geos = [];
    for(const b of d.bones){
      const piv = new T.Group(); piv.name = b.name; piv.position.set(b.pos[0], b.pos[1], b.pos[2]);
      (b.parent ? bones[b.parent].g : g).add(piv);
      let mesh = null;
      if(b.tris){
        const geo = new Proto(); geo.setAttribute("position", new Attr(b.P, 3));
        const col = new Float32Array(b.P.length); paint(col, b.A, pal); const ca = new Attr(col, 3); geo.setAttribute("color", ca);
        mesh = new T.Mesh(geo, body); mesh.frustumCulled = false; mesh.renderOrder = 3; piv.add(mesh); geos.push({ geo, col, A: b.A, ca });
      }
      bones[b.name] = { g: piv, rest: b.pos, mesh };
    }
    root.add(g);
    const m = { st: s, d, g, bones, geos, t: 0, k: 0 };
    models.push(m);
    return m;
  }
  function dropModel(m){
    if(!m) return;
    try{ m.g.parent && m.g.parent.remove(m.g); }catch(e){}
    for(const x of m.geos) try{ x.geo.dispose && x.geo.dispose(); }catch(e){}
    const i = models.indexOf(m); if(i >= 0) models.splice(i, 1);
  }
  function setStage(s){
    s = clamp(s | 0, 1, 5);
    if(cur && cur.st === s) return;
    if(cur){ if(fadeOut) dropModel(fadeOut.m); fadeOut = { m: cur, t: 0 }; }
    cur = makeModel(s); st = s;
    act = { name: ANIMS[s].activate, t: 0, d: ADUR[s].activate, w: 1, base: true };
    P.R = {}; P.S = {};
    for(const n in cur.bones){ P.R[n] = [0, 0, 0]; P.S[n] = 1; }
  }

  /* ---- effect pools (no allocation after build) */
  const ringGeo = (() => { const g = new Geo(true); g.arc(1, .05, 0, Math.PI * 2, 32, 3); const geo = new Proto(); geo.setAttribute("position", new Attr(new Float32Array(g.P), 3)); return geo; })();
  const boltGeo = (() => { const g = new Geo(true); g.at([0, 0, -1], [Math.PI / 2, 0, 0], 1, () => g.blade(2, .5, .3, { tip: .5, n: 3 })); const geo = new Proto(); geo.setAttribute("position", new Attr(new Float32Array(g.P), 3)); return geo; })();
  const slashGeo = (() => { const g = new Geo(true); g.arc(1, .06, -1.2, 1.2, 14, 3); const geo = new Proto(); geo.setAttribute("position", new Attr(new Float32Array(g.P), 3)); return geo; })();
  const ringMat = mkMat(true); ringMat.vertexColors = false; ringMat.color = new T.Color(pal.rim);
  const pool = (geo, n, mat) => { const a = []; for(let i = 0; i < n; i++){ const m = new T.Mesh(geo, mat); m.visible = false; m.frustumCulled = false; fxRoot.add(m); a.push({ m, t: 0, life: 0, on: false, fn: null }); } return a; };
  const rings = pool(ringGeo, 6, ringMat), bolts = pool(boltGeo, 14, fxMat), slashes = pool(slashGeo, 3, ringMat);
  function take(arr){ let o = arr.find(x => !x.on); if(!o){ o = arr[0]; } o.on = true; o.t = 0; o.m.visible = true; return o; }
  function ring(x, y, z, r, life, h){ const o = take(rings); o.m.position.set(x, y + (h || .15), z); o.m.rotation.set(0, 0, 0); o.r = r; o.life = life || .6; o.kind = "ring"; return o; }
  function slash(x, y, z, yaw, r, life, tilt){ const o = take(slashes); o.m.position.set(x, y, z); o.m.rotation.set(tilt || 0, yaw, 0); o.r = r; o.life = life || .3; o.kind = "slash"; o.m.scale.set(r, r, r); return o; }
  function bolt(){ const o = take(bolts); o.life = 9; o.kind = "bolt"; o.m.scale.set(1, 1, 1); return o; }
  function freeBolt(o){ o.on = false; o.m.visible = false; }
  function tickFx(dt){
    for(const arr of [rings, slashes]) for(const o of arr){ if(!o.on) continue; o.t += dt; const k = o.t / o.life;
      if(k >= 1){ o.on = false; o.m.visible = false; continue; }
      if(o.kind === "ring"){ const s = .3 + o.r * sm(k); o.m.scale.set(s, 1 + 1.5 * (1 - k), s); }
      else o.m.scale.set(o.r * (1 + .2 * k), o.r, o.r * (1 + .2 * k)); }
  }
  const aura = (() => { try{ if(!T.Sprite || !DEPS.softDot) return null; const sp = new T.Sprite(new T.SpriteMaterial({ map: DEPS.softDot(), color: new T.Color(pal.rim), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false })); mats.push(sp.material); root.add(sp); return sp; }catch(e){ return null; } })();

  function recolor(){ for(const m of models) for(const x of m.geos){ paint(x.col, x.A, pal); x.ca.needsUpdate = true; }
    try{ fxMat.color.set(pal.rim); ringMat.color.set(pal.rim); aura && aura.material.color.set(pal.rim); }catch(e){} }

  /* ---- per frame */
  let dismiss = null, lastFoot = [0, 0];
  const api = {
    root, fxRoot, get stage(){ return st; }, variant,
    setStage, models,
    setColor(p){ if(p && p.core){ pal = p; recolor(); } },
    play(name, sd, dur){ if(!cur) return; act = { name, t: 0, d: dur || 1, w: 0, side: sd == null ? 1 : sd }; },
    swing(kind, sd){ if(!cur) return; const A = ANIMS[st]; api.play(kind === "heavy" ? A.heavy : A.light, sd, kind === "heavy" ? 1.1 : .7); },
    anim(){ return act ? act.name : (cur ? ANIMS[st].idle : ""); },
    crystalPos(v){ const c = STAGES[st || 1].crystal || [0, 1.2, 0], y = root.rotation.y, s = root.scale.x || 1; return v.set(root.position.x + (Math.sin(y) * c[2] + Math.cos(y) * c[0]) * s, root.position.y + (c[1] + P.y * .6) * s, root.position.z + (Math.cos(y) * c[2] - Math.sin(y) * c[0]) * s); },
    scale(){ return root.scale.x; },
    wave(pos, dir, r){ ring(pos.x + dir.x * r * .5, pos.y, pos.z + dir.z * r * .5, r * .55, .5); },
    ring, slash, bolt, freeBolt, bolts,
    dismiss(){ if(!cur) return; dismiss = { t: 0, d: ADUR[st].dismiss }; act = { name: ANIMS[st].dismiss, t: 0, d: ADUR[st].dismiss, w: 1, base: true }; },
    get dismissed(){ return !!dismiss && dismiss.t >= dismiss.d; },
    camera: null,
    info(){ return { stage: st, tris: cur ? cur.d.tris : 0, meshes: cur ? cur.geos.length : 0, bounds: cur ? cur.d.bounds : null, anim: api.anim(), weapon: cur ? cur.d.weaponType : "none", models: models.length }; },
    drawCalls(){ let n = 0; root.traverse && root.traverse(o => { if(o.isMesh || o.isSprite) if(o.visible !== false) n++; }); fxRoot.traverse && fxRoot.traverse(o => { if((o.isMesh) && o.visible) n++; }); return n; },
    update(dt, stT, stage, pl, move, stepCb){
      if(dead || !pl || !pl.pos) return;
      dt = Math.min(.1, Math.max(0, num(dt, 0)));
      const fadeArg = num(pl.fade, 1);
      if(pl.fade != null && !dismiss) api.dismiss();
      if(!dismiss && stage && stage !== st) setStage(stage);
      if(!cur) setStage(stage || 1);
      ph += dt;
      root.position.set(pl.pos.x, pl.pos.y, pl.pos.z);
      /* reset pose deltas (no allocation) */
      for(const n in P.R){ const r = P.R[n]; r[0] = 0; r[1] = 0; r[2] = 0; P.S[n] = 1; }
      P.y = 0; P.yaw = 0; P.arm = 0; P.glow = 0; P.shake = 0; P.land = false;
      const A = ANIMS[st], pose = POSE[st], mv = clamp(num(move, 0), 0, 1);
      pose(P, A.idle, 0, ph, 0, 1);
      if(mv > .05 && !(act && act.base)) {
        /* locomotion layered on idle: scaled down by speed (cheap: one extra pass) */
        pose(P, A.move, 0, ph, 0, 1);
        if(st >= 4 && cur.d.legs && stepCb){ const c = Math.cos(ph * (st === 5 ? 1.9 : 2.6)), f = c > 0 ? 0 : 1; if(Math.abs(c) > .97 && lastFoot[f] < ph - .4){ lastFoot[f] = ph; try{ stepCb(root.position, st); }catch(e){} } }
      }
      if(act){
        act.t += dt; act.w = act.base ? 1 : Math.min(1, act.w + dt / .08);
        pose(P, act.name, act.t, ph, act.side == null ? side : act.side, act.d);
        if(act.t >= act.d && !dismiss) act = null;
      }
      if(dismiss) dismiss.t += dt;
      /* write to the bones */
      for(const n in cur.bones){
        const b = cur.bones[n], r = P.R[n];
        let s = P.S[n];
        if(cur.d.arms && cur.d.arms.includes(n) && (n.startsWith("arm"))) s *= Math.max(.001, P.arm);
        b.g.rotation.set(r[0], r[1], r[2]);
        b.g.scale.set(Math.max(.001, s), Math.max(.001, s), Math.max(.001, s));
      }
      cur.g.position.set(0, P.y, 0);
      root.rotation.set(0, num(pl.yaw, 0) + P.yaw, 0);
      /* opacity: formation, dismissal, camera proximity (the camera never sits inside an opaque wall) */
      cur.t += dt; cur.k = Math.min(1, cur.t / .25);
      let camK = 1;
      try{ const cam = api.camera; if(cam && cam.position){ const dx = cam.position.x - root.position.x, dz = cam.position.z - root.position.z, dy = cam.position.y - (root.position.y + STAGES[st].h * .5);
        const r = STAGES[st].h * .45, dd = Math.hypot(dx, dy, dz); camK = clamp((dd - r * .6) / (r * .8), .18, 1); } }catch(e){}
      camFade += (camK - camFade) * Math.min(1, dt * 6);
      const fd = dismiss ? clamp(1 - dismiss.t / dismiss.d, 0, 1) * fadeArg : fadeArg;
      body.opacity = (.5 + .12 * Math.min(1, P.glow)) * cur.k * fd * camFade;
      if(aura){ aura.position.set(0, STAGES[st].h * .55, -.4); const s = STAGES[st].h * 1.1; aura.scale.set(s * .8, s, 1); aura.material.opacity = (.18 + .25 * Math.min(1.5, P.glow)) * fd * camFade; }
      if(fadeOut){ fadeOut.t += dt; const k = 1 - fadeOut.t / .35; fadeOut.m.g.scale.set(1 + .15 * (1 - k), 1 + .15 * (1 - k), 1 + .15 * (1 - k)); if(k <= 0){ dropModel(fadeOut.m); fadeOut = null; } }
      if(P.land && opts.onLand) try{ opts.onLand(root.position); }catch(e){}
      tickFx(dt);
    },
    dispose(){
      if(dead) return; dead = true;
      for(const m of models.slice()) dropModel(m);
      try{ root.parent && root.parent.remove(root); fxRoot.parent && fxRoot.parent.remove(fxRoot); }catch(e){}
      for(const g of [ringGeo, boltGeo, slashGeo]) try{ g.dispose && g.dispose(); }catch(e){}
      for(const m of mats) try{ m.dispose && m.dispose(); }catch(e){}
      cur = null;
    },
    get disposed(){ return dead; },
    get pose(){ return P; }
  };
  setStage(clamp(opts.stage || 1, 1, 5));
  return api;
}

/* ================================================================ sounds (synth only, per stage) */
function snd(fn){ try{ if(DEPS.st && DEPS.Yt) fn(DEPS.st, DEPS.Yt); }catch(e){} }
export const SFX = {
  summon: [null,
    () => snd((o, n) => { n(.6, 300, 2400, 2, .25); o("triangle", 220, 660, .5, .12); }),                                   // a crackle that climbs
    () => snd((o, n) => { o("square", 600, 200, .12, .1); o("square", 480, 160, .12, .1, .09); o("sawtooth", 70, 45, .9, .2); n(.5, 900, 200, 1, .2, "lowpass"); }), // bone rattle + growl
    () => snd((o, n) => { o("triangle", 1400, 1200, .25, .14); o("square", 900, 880, .2, .08, .05); n(.7, 2000, 300, 1.5, .25, "bandpass"); o("sine", 80, 50, .8, .3); }), // metal clang
    () => snd((o, n) => { o("sawtooth", 98, 98, 1.2, .14); o("sawtooth", 147, 147, 1.2, .1, .1); n(.9, 600, 3000, 2, .25); o("sine", 60, 40, 1.2, .35); }),          // war horn
    () => snd((o, n) => { [65, 98, 131, 196, 262].forEach((f, i) => o("sine", f, f * .995, 2.2, .14, i * .08)); n(1.6, 300, 60, .8, .45, "lowpass"); o("sawtooth", 49, 33, 2, .2); }) ], // thunder chord
  dismiss: [null,
    () => snd((o, n) => n(.5, 2400, 300, 2, .18)),
    () => snd((o, n) => { o("square", 300, 90, .4, .1); n(.6, 800, 100, 1, .2, "lowpass"); }),
    () => snd((o, n) => { o("triangle", 1000, 300, .5, .1); n(.7, 1500, 200, 1, .2, "lowpass"); }),
    () => snd((o, n) => { o("sawtooth", 110, 55, 1, .12); n(1, 900, 100, 1, .25, "lowpass"); }),
    () => snd((o, n) => { [262, 196, 131, 98].forEach((f, i) => o("sine", f, f * .7, 1.4, .1, i * .1)); n(1.6, 1200, 80, .8, .3, "lowpass"); }) ],
  light: [null, () => snd((o, n) => n(.12, 3000, 900, 2, .18)), () => snd((o, n) => { n(.14, 1800, 500, 1.5, .22); o("sine", 160, 80, .15, .15); }),
    () => snd((o, n) => { n(.18, 2600, 600, 2, .22); o("triangle", 1200, 900, .08, .06); }), () => snd((o, n) => { n(.2, 2200, 400, 1.6, .25); o("sine", 120, 60, .2, .18); }),
    () => snd((o, n) => { n(.35, 1400, 200, 1.2, .3); o("sine", 70, 40, .4, .3); }) ],
  heavy: [null, () => snd((o, n) => { n(.3, 900, 120, 1, .3, "lowpass"); o("sine", 90, 40, .3, .25); }), () => snd((o, n) => { n(.4, 700, 90, 1, .35, "lowpass"); o("sine", 70, 30, .45, .35); }),
    () => snd((o, n) => { n(.45, 1200, 100, 1, .35, "lowpass"); o("triangle", 300, 80, .3, .15); o("sine", 60, 30, .5, .35); }), () => snd((o, n) => { n(.5, 1000, 80, 1, .4, "lowpass"); o("sine", 55, 28, .6, .4); }),
    () => snd((o, n) => { n(.8, 800, 50, .8, .45, "lowpass"); o("sine", 45, 22, .9, .45); o("sawtooth", 90, 40, .6, .12); }) ],
  hit: () => snd((o, n) => { o("square", 160, 60, .1, .15); n(.07, 1400, 400, 1, .2); }),
  guard: () => snd((o, n) => { o("triangle", 900, 700, .12, .14); o("square", 1300, 1100, .07, .06); }),
  proj: () => snd((o, n) => { o("sawtooth", 500, 1500, .2, .07); n(.2, 3000, 1500, 3, .1); }),
  charge: () => snd((o, n) => { o("sawtooth", 80, 400, 1.2, .1); n(1.2, 200, 4000, 3, .2); }),
  step: () => snd((o, n) => { n(.25, 300, 60, 1, .25, "lowpass"); o("sine", 50, 30, .25, .2); })
};

/* ================================================================ helpers */
const TMP = { v: null };
function V3(){ return TMP.v || (TMP.v = new DEPS.T3.Vector3()); }
function shake(sus, x){ try{ const s = num(shakeScale(), .6); if(s > 0) sus.game.shake(Math.min(.9, x) * s); }catch(e){} }
export function shakeScale(){ try{ const st = W.SL && W.SL.settings; if(st && typeof st.susShake === "number") return clamp(st.susShake, 0, 1); const v = W.localStorage && localStorage.getItem("sl_susShake"); if(v != null && v !== "") return clamp(Number(v), 0, 1); }catch(e){} return .6; }
export function setShake(v){ v = clamp(num(Number(v), .6), 0, 1); try{ const st = W.SL && W.SL.settings; if(st){ st.susShake = v; W.SL.saveSettings && W.SL.saveSettings(); } }catch(e){} try{ W.localStorage && localStorage.setItem("sl_susShake", String(v)); }catch(e){} return v; }
function toast(text, kind){ try{ DEPS.B && DEPS.B.emit("toast", { text, kind }); }catch(e){} }
function save(){ try{ W.__SL2saveProfile && W.__SL2saveProfile(); }catch(e){} }
function d2(){ return W.__SL2d2 || null; }
function d2m(k){ try{ const f = DEPS.slD2m; if(f) return f(k); }catch(e){} return 1; }
function pairOf(p){ try{ const D = d2(); return D && D.pairFor ? D.pairFor(p) : null; }catch(e){ return null; } }
function strainOf(p){ try{ const D = d2(); return D ? num(D.ocu(p).s, 0) : 0; }catch(e){ return 0; } }
function addStrain(p, n, why){ try{ const D = d2(); if(D && n > 0) return D.addStrain(p, n, why); }catch(e){} return 0; }

/* fair hitboxes: enemy radius counts, vertical tolerance grows with the giant but stays bounded */
export function inShape(sh, o, dir, e, M, st){
  const dx = e.pos.x - o.x, dz = e.pos.z - o.z, d = Math.hypot(dx, dz), rad = num(e.radius, .6);
  if(Math.abs(e.pos.y - o.y) > Math.max(VYH, STAGES[st].h * .5)) return false;
  if(sh === "circle") return d <= M.r + rad;
  if(sh === "cone"){ if(d > M.r + rad) return false; if(d < 2) return true; return (dx * dir.x + dz * dir.z) / d >= num(M.arc, 0); }
  if(sh === "line" || sh === "dash"){ const al = dx * dir.x + dz * dir.z, pe = Math.abs(dx * dir.z - dz * dir.x); return al >= -rad && al <= M.r + rad && pe <= M.w / 2 + rad; }
  return false;
}
function dmgBase(sus){ const pl = sus.pl; return 8 * num(pl && pl.d && pl.d.meleeMul, 1); }
function strike(sus, e, mult, M, extra){
  const pl = sus.pl, crit = Math.random() < num(pl.d && pl.d.crit, 0), dmg = dmgBase(sus) * mult * (crit ? 1.75 : 1);
  let r = "miss";
  try{ r = DEPS.applyHit(sus.game, e, { dmg, from: pl, crit, kind: "melee", sus: M.id || "s2", knock: num(M.knock, 8), launch: num(M.launch, 2), heavy: mult >= 3, ignoreBlock: mult >= 4 }); }catch(x){}
  if(r === "hit" || r === "block"){
    if(M.stun) e.stunT = Math.max(num(e.stunT, 0), M.stun);
    const s = sus.s2; if(s){ s.hitsSec = (s.hitsSec || 0) + 1; }
    try{ const c = V3().set(e.pos.x, e.pos.y + 1.2, e.pos.z); sus.game.fx.emit(c, { n: 10, color: hexNum(sus.s2pal.rim), color2: 16777215, speed: 6, life: .4, size: .5 }); }catch(x){}
  }
  return r;
}
function hexNum(h){ return parseInt(String(h).replace("#", ""), 16) || 16777215; }
function hitShape(sus, M, o, dir, mult){
  let n = 0;
  for(const e of sus.game.enemies || []){ if(!e || e.dead || !e.pos) continue; if(inShape(M.shape || "cone", o, dir, e, M, sus.st)){ const r = strike(sus, e, mult == null ? M.mult : mult, M); if(r === "hit" || r === "block") n++;
    if(M.pull && !e.dead){ e.pos.x = o.x + dir.x * M.pull; e.pos.z = o.z + dir.z * M.pull; } } }
  if(n){ try{ sus.game.hitstop = Math.max(num(sus.game.hitstop, 0), .05); }catch(e){} SFX.hit(); }
  return n;
}

/* ================================================================ attach to the game's Susanoo */
const OVR = ["summon", "next", "end", "attack", "useMove", "hit", "dmgIn", "speedMul", "hud", "vx", "update", "onSpawn"];
export function attach(sus, deps){
  if(!sus || sus.__s2) return sus && sus.__s2;
  setDeps(Object.assign({}, DEPS, deps || {}));
  const proto = Object.getPrototypeOf(sus);
  const S2 = { proto, errs: 0 };
  sus.__s2 = S2;
  extendTables();
  for(const k of OVR){
    const mine = MINE[k], old = proto[k];
    if(!mine || typeof old !== "function") continue;
    sus[k] = function(...a){
      if(!flagOn() || bleachOn()){ if(k === "update" || k === "summon"){ syncD2(); syncCam(); } return old.apply(this, a); }
      try{ return mine.call(this, old, ...a); }
      catch(e){ S2.errs++; try{ console.warn("susanoo2 " + k, e); }catch(_){} return old.apply(this, a); }
    };
  }
  sus.maxSt = function(){ return flagOn() ? maxStage(this.p, this.force) : 4; };
  sus.menuLab = function(){ try{ return flagOn() ? menuLab(this) : null; }catch(e){ return null; } };
  try{ const p = sus.p; if(p){ migrate(p); const o = s2(p); if(o.cd > 0) sus.cd = Math.max(num(sus.cd, 0), o.cd); } }catch(e){}
  W.__SLsus2 = API;
  return S2;
}
/* Dn (game.js config) only has 4 rows: add row 5 (read only by our stage 5; the old code caps at 4) */
export function extendTables(){
  const Dn = DEPS.Dn; if(!Dn) return;
  const put = (k, v) => { if(Array.isArray(Dn[k]) && Dn[k].length < 5) Dn[k].push(v); };
  put("drainPct", STAGES[5].drainPct); put("drainFlat", STAGES[5].drainFlat); put("dr", STAGES[5].dr); put("speed", STAGES[5].speed);
  put("reachScale", 3); put("camera", STAGES[5].cam); put("blind", 9);
  /* cameras 3 and 4 follow the new, different heights of Armored and Complete (only while the flag is on) */
  if(Array.isArray(Dn.camera)){ S2CAM.old = S2CAM.old || Dn.camera.slice(0, 4).map(c => Object.assign({}, c)); }
}
const S2CAM = { old: null, on: null };
function syncCam(){
  const Dn = DEPS.Dn; if(!Dn || !Array.isArray(Dn.camera) || !S2CAM.old) return;
  const on = flagOn(); if(S2CAM.on === on) return; S2CAM.on = on;
  for(let i = 0; i < 4; i++) Object.assign(Dn.camera[i], on ? STAGES[i + 1].cam : S2CAM.old[i]);
}
/* dojutsu2 knows stages 1..4; give it stage 5 and move its "Full" tax onto the real Full stage */
function syncD2(){
  const D = d2(); if(!D || !D.CFG) return;
  const C = D.CFG, on = flagOn();
  if(Array.isArray(C.susStage) && C.susStage.length < 5) C.susStage.push(STAGES[5].strainIn);
  if(Array.isArray(C.susHold) && C.susHold.length < 5) C.susHold.push(STAGES[5].hold);
  C.fullSt = on ? 5 : 4;
}

function viewFor(sus, st){
  const p = sus.p, th = themeFor(p), pal = paletteFor(p, th.pal);
  sus.s2pal = pal; sus.s2th = th;
  const g = sus.game;
  const v = build(g.scene, pal, () => g.fx, sus.lite(), { variant: th.variant, stage: st || 1,
    onLand: pos => { shake(sus, .5); try{ g.fx.dust(pos); }catch(e){} SFX.step(); } });
  try{ v.camera = g.camera || (g.cam && g.cam.camera) || null; }catch(e){}
  return v;
}
function fresh(sus){ sus.s2 = { fullT: 0, rk: 0, hitsSec: 0, hitT: 0, proj: [], chain: 0, lastLight: -9, seq: 0, animIdx: 0, mT: 0, uT: 0, hitAnimT: 0, blkT: 0, seen: new WeakSet(), peak: 1, summons: (sus.s2 && sus.s2.summons) || [] }; }

/* ================================================================ overrides (this = game.sus) */
const MINE = {
  summon(old){
    const p = this.p;
    if(p && !this.force && maxStage(p) < 1){ return old.call(this); }   // the old gates explain why (Uchiha / EMS / cooldown...)
    const had = this.st > 0;
    const r = old.call(this);
    if(!r || had) return r;
    fresh(this);
    const s = this.s2; s.summons = s.summons.filter(t => t > nowS() - 120); s.summons.push(nowS());
    if(p && !p.godmode && !native(p) && !this.force){ const pl = this.pl; pl.chakra = Math.max(1, pl.chakra - pl.maxChakra * STAGES[1].enter * (acqMul(p, "step") - 1)); }
    if(this.view){ try{ this.view.dispose(); }catch(e){} this.view = null; }
    this.view = viewFor(this, 1);
    SFX.summon[1]();
    return r;
  },
  next(old){
    const e = this.pl, t = this.p;
    if(!this.on() || !e) return false;
    const cap = maxStage(t, this.force);
    if(this.st >= 5) return this.say("Spirit Colossus is at full power (hold P to dismiss)"), false;
    if(this.st >= cap){
      const rows = reqRows(t, this.st + 1).filter(r => !r.ok);
      this.say(`🔒 ${STAGES[this.st + 1].name} Spirit Colossus is locked${rows.length ? " · " + rows[0].txt + ` (${fmtN(rows[0].have)}/${fmtN(rows[0].need)})` : ""}`, "warn");
      try{ DEPS.V && DEPS.V.error(); }catch(x){}
      return false;
    }
    if(this.stepCd > 0 && !t.godmode) return this.queued = !0, !1;
    const nx = STAGES[this.st + 1];
    if(!t.godmode){
      const need = e.maxChakra * nx.enter * d2m("susStep") * acqMul(t, "step");
      if(nx.id === 5 && e.chakra < e.maxChakra * .4) return this.say("Full Spirit Colossus needs at least 40% chakra", "warn"), (DEPS.V && DEPS.V.error()), false;
      if(e.chakra < need + 1) return this.say("Not enough chakra for the next stage", "warn"), (DEPS.V && DEPS.V.error()), false;
      e.chakra -= need;
    }
    this.queued = false; this.st += 1; this.peak = Math.max(this.peak || 1, this.st); this.stT = 0; this.stepCd = STEP_CD;
    if(this.s2){ this.s2.peak = this.peak; if(this.st === 5) this.s2.fullT = 0; }
    shake(this, .5 + .15 * this.st);
    try{ this.game.fx.emit(V3().set(e.pos.x, e.pos.y + 2, e.pos.z), { n: 24 + this.st * 8, color: hexNum(this.s2pal ? this.s2pal.rim : "#ffffff"), speed: 10, up: 6, life: .8, size: .9 }); }catch(x){}
    SFX.summon[this.st]();
    if(this.view && this.view.setStage) this.view.setStage(this.st);
    else if(!this.view) this.view = viewFor(this, this.st);
    this.say(`SPIRIT COLOSSUS · stage ${this.st} · ${nx.name}`, "good");
    this.hk = "";
    return true;
  },
  end(old, e, t){
    const was = this.st, p = this.p, pl = this.pl;
    if(was > 0){
      const peak = Math.max(was, this.peak || was), forced = !!t || !!(pl && pl.chakra <= 1), s = this.s2 || {};
      try{ if(this.view && this.view.dismiss && !e) this.view.dismiss(); }catch(x){}
      if(p && !this.force){
        const o = s2(p, true), strain = strainOf(p);
        if(!e && !forced && was === 4 && strain < 60) o.ctl++;
        /* backlash burst: grows with the peak stage and how recklessly it was held */
        const c = pairOf(p), b = c ? num(c.mods && c.mods.backlash, 1) : 1;
        const reck = clamp(num(s.fullT, 0) / 20, 0, 1) * .5 + (forced ? .4 : 0) + (strain >= 60 ? .2 : 0) + Math.max(0, (s.summons || []).length - 1) * .1;
        const burst = STAGES[peak].burst * (.5 + reck) * b * acqMul(p, "burst") * (c && c.single ? 1.25 : 1);
        if(burst > 0 && !e) addStrain(p, burst, "release");
        s.lastBurst = burst; s.lastReck = reck;
        API.last = { peak, forced, reck, burst, strain };
      }
      SFX.dismiss[Math.min(5, was)]();
    }
    const r = old.call(this, e, t);
    if(was > 0){
      const peak = Math.max(was, this.peak || was), forced = !!t;
      const cd = (STAGES[clamp(peak, 1, 5)].cd + (forced ? FORCED_EXTRA : 0)) * d2m("susCd") * (p && !native(p) ? 1.1 : 1);
      if(!this.force && !(p && p.godmode)) this.cd = Math.max(num(this.cd, 0), cd);
      if(p && !this.force){ const o = s2(p, true); o.cd = this.cd; save(); }
    }
    if(this.s2){ for(const q of this.s2.proj) q.o && this.s2.v && this.s2.v.freeBolt && this.s2.v.freeBolt(q.o); this.s2.proj.length = 0; }
    this.sw2 = null; this.guardDr = 0;
    return r;
  },
  onSpawn(old){
    const r = old.call(this);
    try{ const p = this.p; if(p){ migrate(p); const o = s2(p); this.cd = Math.max(0, o.cd); } }catch(e){}
    return r;
  },
  attack(old, kind, st, pl){
    const A = ATK[st] && ATK[st][kind]; if(!A || !pl) return;
    if(kind === "heavy" ? this.heavyCd > 0 || this.atkCd > .3 : this.atkCd > 0) return;
    if(this.busyT > 0) return;
    if(kind === "heavy"){
      if(pl.chakra < pl.maxChakra * A.cost && !this.p.godmode){ this.say("Not enough chakra", "warn"); return; }
      this.p.godmode || (pl.chakra -= pl.maxChakra * A.cost); this.heavyCd = A.cd; this.atkCd = Math.max(.7, A.windup + .3);
    } else this.atkCd = A.cd;
    const s = this.s2 || (fresh(this), this.s2), T = nowS();
    let side = 1;
    if(kind === "light"){ s.chain = T - s.lastLight < 1.3 ? (s.chain + 1) % (A.chain || 2) : 0; s.lastLight = T; side = st === 4 ? s.chain : (s.chain % 2 ? -1 : 1); }
    try{ pl.autoFace(A.r + 2); }catch(e){}
    this.sw2 = { kind, t: 0, done: false, A, chain: s.chain, last: kind === "light" && A.last && s.chain === (A.chain - 1) };
    try{ pl.setState && pl.setState(kind === "heavy" ? "heavy" : "light1"); pl.hitDone = true; }catch(e){}
    const An = ANIMS[st];
    if(this.view && this.view.play) this.view.play(kind === "heavy" ? An.heavy : An.light, side, kind === "heavy" ? A.windup + .6 : A.windup + .45);
    animMark(this, kind === "heavy" ? An.heavy : An.light);
    (kind === "heavy" ? SFX.heavy : SFX.light)[st]();
  },
  hit(old){ /* the old fixed-timing swing is not used while the flag is on (see tick) */ },
  useMove(old, slot){
    const st = this.st, M = (MOVES[st] || [])[slot - 1], pl = this.pl, p = this.p;
    if(!pl || !this.on()) return false;
    if(!M){ return false; }
    const cd = this.moveCd(M.id);
    if(cd > 0) return this.say(`${M.name} in ${Math.ceil(cd)}s`, "warn"), false;
    if(this.atkCd > .05 || this.busyT > 0) return this.qMove = slot, false;
    const cost = pl.maxChakra * M.cost;
    if(!p.godmode){ if(pl.chakra < cost + 1) return this.say("Not enough chakra", "warn"), (DEPS.V && DEPS.V.error()), false; pl.chakra -= cost; }
    this.mcd[M.id] = M.cd; this.atkCd = .55; this.qMove = 0; this.lastMove = M.id;
    this.busyT = Math.min(1.6, num(M.windup, .2) + .25);
    if(M.strain && p && !this.force) addStrain(p, M.strain * acqMul(p, "strain"), "sus");
    const s = this.s2 || (fresh(this), this.s2), An = ANIMS[st], an = An[M.anim] || An.light;
    const dur = M.kind === "guard" ? M.dur : M.shape === "proj" && M.n > 3 ? 1.8 : M.hits ? .9 : num(M.windup, .3) + .7;
    this.view && this.view.play && this.view.play(an, 1, dur);
    animMark(this, an);
    runMove(this, M);
    try{ DEPS.B.emit("susmove", { id: M.legacy || "s2" }); }catch(e){}
    this.hk = "";
    return true;
  },
  dmgIn(old){
    const st = this.st; if(!st) return 1;
    let m = 1 - STAGES[st].dr;
    if(this.guardT > 0){ m *= 1 - num(this.guardDr, 0);
      const s = this.s2, T = nowS(); if(s && T - s.blkT > .15 && this.p && !this.force){ s.blkT = T; s2(this.p, true).blk++; } SFX.guard(); }
    else { const s = this.s2, T = nowS(); if(s && this.view && T - s.hitAnimT > .5 && !(this.busyT > 0) && !this.sw2){ s.hitAnimT = T; this.view.play(ANIMS[st].hit, 1, .45); } }
    return m;
  },
  speedMul(old){ const st = this.st; return st ? STAGES[st].speed : 1; },
  vx(old, e){
    old.call(this, e);
    const st = this.st || (this.col ? this.col.vs : 0);
    if(st && this.s2th){ e.sv = (VCODE[this.s2th.variant] || "c") + (TCODE[this.s2th.theme] || "b"); const s = this.s2; if(s) e.sa = (s.seq % 512) * 64 + s.animIdx; }
    if(st && this.force) e.sfo = 1;
  },
  update(old, dt){
    syncD2(); syncCam();
    const r = old.call(this, dt);
    if(this.st > 0) tick(this, dt);
    else if(this.s2 && this.s2.proj.length) this.s2.proj.length = 0;
    progressTick(this, dt);
    return r;
  },
  hud(old){ hud(this); }
};
function nowS(){ try{ return (W.performance ? performance.now() : Date.now()) / 1000; }catch(e){ return Date.now() / 1000; } }
function fmtN(n){ return Math.floor(n).toLocaleString ? Math.floor(n).toLocaleString("en-US") : String(Math.floor(n)); }
function animMark(sus, name){ const s = sus.s2; if(!s) return; s.seq++; s.animIdx = Math.max(0, animList(sus.st).indexOf(name)); }
function fwd(pl){ try{ const f = pl.forward(); return { x: f.x, z: f.z }; }catch(e){ const y = num(pl.yaw, 0); return { x: Math.sin(y), z: Math.cos(y) }; } }

/* ---------------------------------------------------------------- moves */
function runMove(sus, M){
  const pl = sus.pl, s = sus.s2;
  if(M.kind === "guard"){ sus.guardT = M.dur; sus.guardDr = M.guardDr; SFX.guard(); shake(sus, .2); return; }
  try{ pl.autoFace(M.r + 2); }catch(e){}
  if(M.id === "s5ult") SFX.charge();
  let fired = 0;
  const hits = M.hits || null, rings = M.rings || 0;
  const life = (hits ? M.windup + M.gap * hits.length : rings ? M.windup + M.ringGap * rings : M.shape === "proj" && M.n > 3 ? M.windup + num(M.spread, 1) : M.windup) + .05;
  sus.act(life, (t) => {
    if(!sus.on()) return;
    const o = pl.pos, dir = fwd(pl), v = sus.view;
    if(hits){
      while(fired < hits.length && t >= M.windup + fired * M.gap){ hitShape(sus, M, o, dir, hits[fired]); v && v.slash && v.slash(o.x + dir.x * 4, o.y + STAGES[sus.st].h * .45, o.z + dir.z * 4, Math.atan2(dir.x, dir.z), M.r * .6, .25, fired === 1 ? .5 : -.3); (SFX.light[sus.st] || SFX.hit)(); fired++; }
      return;
    }
    if(rings){
      while(fired < rings && t >= M.windup + fired * M.ringGap){ const i = fired, R0 = M.r * (i - 1) / rings, R1 = M.r * (i + 1) / rings;
        for(const e of sus.game.enemies || []){ if(!e || e.dead || !e.pos) continue; const d = Math.hypot(e.pos.x - o.x, e.pos.z - o.z); if(d > R0 && d <= R1 + num(e.radius, .6) && Math.abs(e.pos.y - o.y) <= STAGES[sus.st].h * .5) strike(sus, e, M.mult, M); }
        v && v.ring && v.ring(o.x, o.y, o.z, R1, .55); shake(sus, .45); try{ sus.game.fx.dust(o); }catch(e){} SFX.heavy[sus.st](); fired++; }
      return;
    }
    if(M.shape === "proj"){
      const n = M.n, spread = num(M.spread, 0);
      while(fired < n && t >= M.windup + (n > 1 ? spread * fired / n : 0)){ spawnProj(sus, M, fired); fired++; }
      return;
    }
    if(!fired && t >= M.windup){
      fired = 1;
      if(M.shape === "dash"){ const d0 = { x: o.x, y: o.y, z: o.z }; dashTo(sus, dir, M.r); hitShape(sus, M, d0, dir); v && v.slash && v.slash(o.x, o.y + 4, o.z, Math.atan2(dir.x, dir.z), 6, .3, 0); return; }
      hitShape(sus, M, o, dir);
      if(M.ring){ for(const e of sus.game.enemies || []){ if(!e || e.dead || !e.pos) continue; if(inShape("circle", o, dir, e, { r: M.ring }, sus.st) && !inShape("cone", o, dir, e, M, sus.st)) strike(sus, e, 4, M); } }
      if(M.shape === "circle") v && v.ring && v.ring(o.x, o.y, o.z, M.r, .55);
      else if(M.shape === "line") v && v.slash && v.slash(o.x + dir.x * M.r * .5, o.y + 1.5, o.z + dir.z * M.r * .5, Math.atan2(dir.x, dir.z), M.r * .5, .35, Math.PI / 2);
      else v && v.slash && v.slash(o.x + dir.x * 3, o.y + STAGES[sus.st].h * .4, o.z + dir.z * 3, Math.atan2(dir.x, dir.z), M.r * .7, .3, -.4);
      shake(sus, M.mult >= 6 ? .7 : .4); try{ if(M.shape === "circle" || M.id === "s5ult") sus.game.fx.dust(o); }catch(e){}
      SFX.heavy[sus.st]();
    }
  });
}
function dashTo(sus, dir, r){
  const pl = sus.pl; let d = r;
  try{ const g = sus.game; if(g.world && typeof g.world.clampMove === "function"){ /* respect world bounds when the game offers it */ } }catch(e){}
  pl.pos.x += dir.x * d; pl.pos.z += dir.z * d;
  try{ pl.vel && (pl.vel.x = 0, pl.vel.z = 0); }catch(e){}
}
function spawnProj(sus, M, i){
  const v = sus.view, s = sus.s2, pl = sus.pl; if(!v || !v.bolt) return;
  const dir = fwd(pl);
  let tx = dir.x, tz = dir.z;
  if(M.n > 3){
    /* Barrage: pick targets in range, at most perTarget bolts each */
    const foes = (sus.game.enemies || []).filter(e => e && !e.dead && e.pos && Math.hypot(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) <= M.r);
    s.bt = s.bt || new Map(); s.bh = s.bh || new Map(); if(i === 0){ s.bt.clear(); s.bh.clear(); }
    const f = foes.find(e => (s.bt.get(e) || 0) < M.perTarget);
    if(f){ s.bt.set(f, (s.bt.get(f) || 0) + 1); const dx = f.pos.x - pl.pos.x, dz = f.pos.z - pl.pos.z, d = Math.hypot(dx, dz) || 1; tx = dx / d; tz = dz / d; }
    else { const a = (i / M.n - .5) * 1.2, c = Math.cos(a), sn = Math.sin(a); tx = dir.x * c - dir.z * sn; tz = dir.x * sn + dir.z * c; }
  } else if(M.n > 1){ const a = (i - (M.n - 1) / 2) * .16, c = Math.cos(a), sn = Math.sin(a); tx = dir.x * c - dir.z * sn; tz = dir.x * sn + dir.z * c; }
  const o = v.bolt(), h = STAGES[sus.st].h * (M.n > 3 ? .75 : .5);
  o.m.position.set(pl.pos.x + tx * 3, pl.pos.y + h, pl.pos.z + tz * 3); o.m.rotation.set(0, Math.atan2(tx, tz), 0); o.m.scale.set(M.w, M.w, M.w * 1.6);
  s.proj.push({ o, x: pl.pos.x + tx * 3, y: pl.pos.y + h, z: pl.pos.z + tz * 3, dx: tx, dz: tz, left: M.r, M, gy: pl.pos.y });
  s.v = v; SFX.proj();
}
function tickProj(sus, dt){
  const s = sus.s2; if(!s || !s.proj.length) return;
  for(let i = s.proj.length - 1; i >= 0; i--){
    const q = s.proj[i], step = q.M.speed * dt;
    q.x += q.dx * step; q.z += q.dz * step; q.y += (q.gy + 1.5 - q.y) * Math.min(1, dt * 2); q.left -= step;
    q.o.m.position.set(q.x, q.y, q.z);
    let hit = null;
    for(const e of sus.game.enemies || []){ if(!e || e.dead || !e.pos) continue; if(q.M.perTarget && s.bh && (s.bh.get(e) || 0) >= q.M.perTarget) continue; if(Math.hypot(e.pos.x - q.x, e.pos.z - q.z) <= q.M.w + num(e.radius, .6) && Math.abs(e.pos.y - q.gy) <= Math.max(VYH, STAGES[sus.st].h * .5)){ hit = e; break; } }
    if(hit){ strike(sus, hit, q.M.mult, q.M); SFX.hit(); if(q.M.perTarget && s.bh) s.bh.set(hit, (s.bh.get(hit) || 0) + 1); }
    if(hit || q.left <= 0){ s.v && s.v.freeBolt(q.o); s.proj.splice(i, 1); }
  }
}

/* ---------------------------------------------------------------- per frame while manifest */
function tick(sus, dt){
  const s = sus.s2 || (fresh(sus), sus.s2), pl = sus.pl, p = sus.p, st = sus.st;
  if(!pl || !p) return;
  /* swing (light/heavy) with stage timing */
  const w = sus.sw2;
  if(w){ w.t += dt;
    if(!w.done && w.t >= w.A.windup){ w.done = true; const dir = fwd(pl), M = w.kind === "heavy" ? Object.assign({ id: "s2heavy", knock: 16, launch: 6 }, w.A) : { id: "s2light", shape: "cone", r: w.A.r, arc: w.A.arc, mult: w.last ? w.A.last : w.A.mult, knock: 9, launch: 3 };
      hitShape(sus, M, pl.pos, dir); shake(sus, w.kind === "heavy" ? .55 : .25);
      if(w.kind === "heavy" && sus.view){ (M.shape === "circle" ? sus.view.ring(pl.pos.x, pl.pos.y, pl.pos.z, M.r, .5) : sus.view.wave(pl.pos, dir, M.r)); } }
    if(w.t > w.A.windup + .5) sus.sw2 = null; }
  tickProj(sus, dt);
  /* acquired Eternal Mangekyo: extra drain and strain on top of the normal numbers */
  if(!p.godmode && !sus.force){
    const am = acqMul(p, "drain"), sm2 = acqMul(p, "strain");
    if(am > 1){ const S0 = STAGES[st]; pl.chakra = Math.max(0, pl.chakra - (pl.maxChakra * S0.drainPct + S0.drainFlat) * (am - 1) * d2m("susDrain") * dt); }
    let extra = STAGES[st].hold * (sm2 - 1);
    const c = pairOf(p);
    if(st === 5 && c && c.single) extra += STAGES[5].hold * .3;          // one eye pushing Full
    if(extra > 0) addStrain(p, extra * dt, "hold");
  }
  /* Full: limited duration, then it falls back to Complete */
  if(st === 5){
    s.fullT += dt; if(p && !sus.force) s2(p, true).t5 += dt;
    const c = pairOf(p), lim = (STAGES[5].maxDur + Math.min(6, (c ? num(c.mods && c.mods.stab, 0) : 0) * .5)) * acqMul(p, "fullDur");
    s.fullLim = lim;
    if(s.fullT >= lim && !p.godmode){ sus.st = 4; sus.stT = 0; sus.view && sus.view.setStage && sus.view.setStage(4); addStrain(p, 6, "full"); toast("🛡 Full Spirit Colossus can't hold any longer · back to Complete", "warn"); shake(sus, .6); }
  }
  /* mastery: time manifest + hits landed (capped) */
  if(!sus.force){
    const o = s2(p, true); o.m += MASTERY.perSec[st] * dt;
    s.hitT += dt; if(s.hitT >= 1){ o.m += Math.min(MASTERY.hitCapPerSec, s.hitsSec * MASTERY.perHit); s.hitsSec = 0; s.hitT = 0; }
    /* kills for the stage challenges */
    for(const e of sus.game.enemies || []){ if(!e || !e.dead || s.seen.has(e)) continue; s.seen.add(e); if(st === 3) o.k3++; if(st === 4 && (e.boss || e.isBoss || sus.game.boss === e)) o.b4++; }
  }
}
/* unlock checks run about once a second, also while not manifest */
function progressTick(sus, dt){
  const s = sus.s2 || (fresh(sus), sus.s2), p = sus.p; if(!p || sus.force) return;
  s.uT += dt; if(s.uT < 1) return; s.uT = 0;
  migrate(p);
  const o = s2(p, true); o.cd = Math.max(0, num(sus.cd, 0));
  const got = checkUnlocks(p);
  for(const n of got) if(n > 1){ toast(`🛡 ${STAGES[n].name} Spirit Colossus unlocked · ${STAGES[n].title}`, "good"); save(); }
}

/* ---------------------------------------------------------------- transform-menu label (game.js reads it) */
function menuLab(sus){
  const st = sus.stage(), cap = maxStage(sus.p, sus.force), cd = Math.ceil(num(sus.cd, 0));
  if(!st) return ["🛡 Spirit Colossus", cd > 0 ? "recharging " + cd + "s" : "Ribcage", "susanoo", cd > 0 ? "Recharging " + cd + "s" : null, false];
  if(st >= 5) return ["🛡 Spirit Colossus · Full", "full manifestation", "susanoo", "At full power", true];
  const nx = STAGES[st + 1];
  if(st >= cap) return [`🛡 Spirit Colossus · ${STAGES[st].name}`, `🔒 ${nx.name} locked`, "susanoo", `${nx.name} is locked`, true];
  return [`🛡 Spirit Colossus ▲ ${st + 1}`, "next: " + nx.name.toLowerCase(), "susanoo", null, true];
}

/* ================================================================ HUD (in game) */
const HCSS = `#sus2Hud{position:fixed;left:50%;transform:translateX(-50%);top:calc(64px + var(--safe-t,0px));z-index:41;pointer-events:none;font:600 12px/1.3 system-ui,sans-serif;color:#f4f4f4;background:rgba(18,18,24,.6);border:1px solid rgba(255,255,255,.12);border-left:3px solid var(--sc,#8af);border-radius:10px;padding:5px 10px;max-width:min(92vw,460px);text-align:left;backdrop-filter:blur(4px)}
#sus2Hud small{display:block;opacity:.8;font-weight:500}#sus2Hud .lk{color:#e8c66a}
#sus2Moves{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + var(--safe-b,0px));z-index:41;display:flex;gap:6px}
#sus2Moves button{pointer-events:auto;min-width:64px;padding:4px 6px;border-radius:10px;border:1px solid var(--sc,#8af);background:rgba(16,16,22,.72);color:#fff;font:600 11px/1.2 system-ui,sans-serif;position:relative}
#sus2Moves button .k{position:absolute;top:2px;left:4px;font-size:9px;opacity:.7}#sus2Moves button .ic{display:block;font-size:16px}#sus2Moves button.cdOn{opacity:.5}#sus2Moves button.on{box-shadow:0 0 0 2px var(--sr,#fff)}
#sus2Moves button .cd{position:absolute;top:2px;right:4px;font-size:10px}
#sus2Moves.touch{bottom:calc(150px + var(--safe-b,0px))}#sus2Moves.touch button{min-width:54px}
@media (max-width:560px){#sus2Hud{font-size:11px;top:calc(56px + var(--safe-t,0px))}#sus2Moves button .n{display:none}}`;
const H = { el: null, bar: null, key: "", mb: [], t: 0 };
function ensureHud(){
  if(!W.document || !document.body) return false;
  if(!document.getElementById("sus2Css")){ const st = document.createElement("style"); st.id = "sus2Css"; st.textContent = HCSS; (document.head || document.body).append(st); }
  const ui = document.getElementById("ui") || document.body;
  if(!H.el || !H.el.isConnected){ H.el = document.createElement("div"); H.el.id = "sus2Hud"; H.el.setAttribute("aria-live", "off"); ui.append(H.el); }
  if(!H.bar || !H.bar.isConnected){ H.bar = document.createElement("div"); H.bar.id = "sus2Moves"; H.bar.setAttribute("aria-label", "Spirit Colossus moves"); ui.append(H.bar); H.mb = []; }
  return true;
}
export function hudInfo(sus){
  const p = sus.p, st = sus.st, pl = sus.pl, s = sus.s2 || {};
  const S0 = STAGES[st] || STAGES[1], c = pairOf(p), strain = strainOf(p);
  const drain = pl ? (pl.maxChakra * S0.drainPct + S0.drainFlat) * d2m("susDrain") * acqMul(p, "drain") : 0;
  const cap = maxStage(p, sus.force), nx = st < 5 ? STAGES[st + 1] : null;
  const locked = nx && st >= cap ? reqRows(p, st + 1).filter(r => !r.ok) : [];
  const b = c ? num(c.mods && c.mods.backlash, 1) : 1;
  const stab = clamp(Math.round(100 - strain * b * .8 - (st === 5 ? clamp(num(s.fullT, 0) / num(s.fullLim, 22), 0, 1) * 30 : 0)), 0, 100);
  const tier = (() => { try{ const D = d2(); return D ? D.tierName(strain) : ""; }catch(e){ return ""; } })();
  return { st, name: S0.name, title: S0.title, drain: Math.round(drain * 10) / 10, strain: Math.round(strain), tier, stab,
    full: st === 5 ? Math.max(0, Math.ceil(num(s.fullLim, 22) - num(s.fullT, 0))) : null,
    weapon: WEAPON_NAMES[weaponFor(sus.s2th ? sus.s2th.variant : "classic", st)] || "", pair: c ? c.name + " · " + c.tierName : "",
    next: nx ? nx.name : null, lock: locked.length ? locked[0] : null, eye: native(p) ? "" : eyeLabel(p),
    mastery: Math.floor(s2(p).m) };
}
function hud(sus){
  const e = W.SL, on = !!(sus.on() && sus.pl && e && e.playing), touch = !!(e && e.isTouch);
  try{ document.body.classList.toggle("susOn", on); }catch(x){}
  if(!on){ if(H.el) H.el.style.display = "none"; if(H.bar) H.bar.style.display = "none"; try{ W.SLHud && W.SLHud.transform.clear("susanoo2"); }catch(x){} return; }
  const t = nowS(); if(t - H.t < .15) return; H.t = t;
  if(!ensureHud()) return;
  const I = hudInfo(sus), pal = sus.s2pal || THEMES.blue, mv = MOVES[sus.st] || [];
  const cds = mv.map(m => Math.ceil(sus.moveCd(m.id)));
  const key = JSON.stringify([I, cds, touch, sus.guardT > 0, pal.core]);
  if(key === H.key) return; H.key = key;
  H.el.style.display = ""; H.bar.style.display = "flex";
  for(const el of [H.el, H.bar]){ el.style.setProperty("--sc", pal.dark ? pal.rim : pal.core); el.style.setProperty("--sr", pal.rim); }
  const esc = x => String(x == null ? "" : x).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  H.el.innerHTML = `🛡 <b>${esc(I.name)}</b> · ${esc(I.title)} <small>Stage ${I.st}/5 · −${I.drain} chakra/s · strain ${I.strain}% ${esc(I.tier)} · stability ${I.stab}%${I.full != null ? " · <b>" + I.full + " s left</b>" : ""}</small>`
    + `<small>${esc(I.weapon)}${I.pair ? " · " + esc(I.pair) : ""}${I.eye ? " · " + esc(I.eye) : ""}</small>`
    + (I.lock ? `<small class="lk">🔒 ${esc(I.next)}: ${esc(I.lock.txt)} (${fmtN(I.lock.have)}/${fmtN(I.lock.need)})</small>` : I.next ? `<small>Next: ${esc(I.next)} (P)</small>` : "");
  H.bar.classList.toggle("touch", touch);
  const keys = (e.settings && e.settings.keys) || {}, slot = ["jutsu1", "jutsu2", "jutsu3", "jutsu4", "jutsu5"];
  for(let i = 0; i < 5; i++){
    let b = H.mb[i];
    if(!b){ b = document.createElement("button"); b.setAttribute("draggable", "false"); b.innerHTML = '<span class="k"></span><span class="ic"></span><span class="n"></span><span class="cd"></span>';
      b.addEventListener("pointerdown", ev => { try{ ev.preventDefault(); ev.stopPropagation(); }catch(x){} sus.reqMove = i + 1; });
      b.addEventListener("click", ev => { try{ ev.preventDefault(); }catch(x){} }); H.mb[i] = b; H.bar.append(b); }
    const m = mv[i];
    b.style.display = m ? "" : "none"; if(!m) continue;
    b.setAttribute("data-sus2", m.id); b.setAttribute("aria-label", m.name); b.title = m.desc ? m.name + ": " + m.desc : m.name;
    const q = b.querySelectorAll ? b.querySelectorAll("span") : b.children;
    if(q[0]) q[0].textContent = touch ? "" : keys[slot[i]] && DEPS.pn ? DEPS.pn(keys[slot[i]]) : String(i + 1);
    if(q[1]){ if(globalThis.__slJN) globalThis.__slJN.setIc(q[1], m, m.icon); else q[1].textContent = m.icon; } if(q[2]) q[2].textContent = m.name; if(q[3]) q[3].textContent = cds[i] > 0 ? cds[i] : "";
    b.classList.toggle("cdOn", cds[i] > 0); b.classList.toggle("on", m.kind === "guard" && sus.guardT > 0);
  }
  try{ const X = W.SLHud; X && X.transform && X.transform.set({ id: "susanoo2", name: "Spirit Colossus · " + I.name, color: pal.dark ? pal.rim : pal.core, remaining: I.full, duration: I.full != null ? num(sus.s2 && sus.s2.fullLim, 22) : null, sub: `strain ${I.strain}% · −${I.drain}/s`, active: true }, "susanoo2"); }catch(x){}
}

/* ================================================================ menu card (Susanoo panel) */
export function card(app, u){
  if(!flagOn() || !u || !W.document) return;
  const p = app && app.profile; if(!p) return;
  const el = (t, a, ...k) => { const n = document.createElement(t); for(const [x, y] of Object.entries(a || {})) x === "class" ? (n.className = y) : x === "text" ? (n.textContent = y) : n.setAttribute(x, y); for(const c of k) c != null && n.append(typeof c === "string" ? document.createTextNode(c) : c); return n; };
  const box = el("div", { class: "sus2Card", "data-sus2": "card" });
  if(!gateOk(p)){
    box.append(el("p", { class: "muted", "data-sus2": "gate" }, "Spirit Colossus: Hiiro or Undying Mirror Eye only. It answers the Hiiro clan, or someone carrying an Undying Mirror Eye equipped in an eye. Your other eye powers are not affected."));
    if(s2(p).u > 0) box.append(el("small", { class: "muted" }, "Your stored Spirit Colossus progress is kept."));
    u.append(box); return;
  }
  const o = s2(p), cap = maxStage(p), th = themeFor(p);
  const ladder = el("div", { class: "sus2Ladder" });
  for(let i = 1; i <= 5; i++){ const S0 = STAGES[i]; ladder.append(el("div", { class: "sus2St" + (i <= cap ? " on" : " lk"), "data-sus2st": String(i) },
    el("b", {}, `${i <= cap ? "✓" : "🔒"} ${i}. ${S0.full || S0.name}`), el("small", {}, ` ${S0.full && S0.desc ? S0.desc : S0.title} · enter ${Math.round(S0.enter * 100)}% · −${Math.round(S0.drainPct * 1000) / 10}% +${S0.drainFlat}/s · ${Math.round(S0.dr * 100)}% less damage · ${WEAPON_NAMES[weaponFor(th.variant, i)]}`))); }
  box.append(el("div", { class: "susLab" }, "Stages"), ladder);
  if(cap < 5){ const rows = reqRows(p, cap + 1); const ul = el("ul", { class: "sus2Req", "data-sus2": "req" });
    for(const r of rows) ul.append(el("li", { class: r.ok ? "ok" : "" }, `${r.ok ? "✓" : "○"} ${r.txt} (${fmtN(Math.min(r.have, r.need))}/${fmtN(r.need)})`));
    box.append(el("div", { class: "susLab" }, `Next: ${STAGES[cap + 1].name}`), ul); }
  box.append(el("small", { class: "muted" }, `Mastery ${fmtN(o.m)} · Eye form: ${th.name} (${THEMES[th.theme].name}) · colour follows your eyes unless you pick one above`));
  if(!native(p)) box.append(el("small", { class: "muted", "data-sus2": "acq" }, `${eyeLabel(p)}: Spirit Colossus drains and strains more until your attunement grows.`));
  const sl = el("input", { type: "range", min: "0", max: "100", value: String(Math.round(shakeScale() * 100)), "aria-label": "Spirit Colossus screen shake", "data-sus2": "shake" });
  sl.addEventListener("change", ev => setShake(Number(ev.target.value) / 100));
  box.append(el("div", { class: "susLab" }, "Screen shake"), sl);
  /* replace the old 4-stage text with the new summary */
  try{ const ps = u.querySelectorAll ? u.querySelectorAll("p") : []; if(ps[0]) ps[0].textContent = `Raise a giant chakra warrior in five stages (P / ⚡ Transform, again for each stage, hold to dismiss). Each stage fights differently and costs more; Full can only be held for a short time.`; }catch(e){}
  u.append(box);
}

/* ================================================================ multiplayer */
/* remote(n, stage, coreColour, dt, game): returns true when handled (peer runs this module) */
export function remote(n, e, sc, dt, g){
  if(!flagOn() || !n) return false;
  const v = n.vx || {};
  if(!v.sv){ if(n.sus2V){ n.sus2V.dispose(); n.sus2V = null; } return false; }
  if(n.susV){ try{ n.susV.dispose(); }catch(x){} n.susV = null; }
  e = clamp(e | 0, 0, 5);
  if(!e || bleachOn()){ if(n.sus2V){ n.sus2V.dispose(); n.sus2V = null; } n.sus2St = 0; return true; }
  const variant = VDEC[String(v.sv)[0]] || "classic", theme = THEMES[TDEC[String(v.sv)[1]]] || THEMES.blue;
  let pal = theme; try{ if(/^#[0-9a-f]{6}$/i.test(String(sc)) && DEPS.ma){ const m = DEPS.ma(sc); if(m && m.core && m.core.toLowerCase() !== theme.core.toLowerCase()) pal = { core: m.core, rim: m.rim, dark: !!m.dark }; } }catch(x){}
  if(!n.sus2V || n.sus2V.variant !== variant){ if(n.sus2V) n.sus2V.dispose(); n.sus2V = build(g.scene, pal, () => g.fx, true, { variant, stage: e }); n.sus2Pal = pal.core; n.sus2Seq = -1; try{ n.sus2V.camera = g.camera || null; }catch(x){} }
  if(n.sus2Pal !== pal.core){ n.sus2V.setColor(pal); n.sus2Pal = pal.core; }
  const sa = num(v.sa, -1);
  if(sa >= 0){ const seq = Math.floor(sa / 64), idx = sa % 64; if(seq !== n.sus2Seq){ if(n.sus2Seq >= 0){ const nm = animList(e)[idx]; if(nm) n.sus2V.play(nm, 1, 1); } n.sus2Seq = seq; } }
  n.sus2V.update(dt, 0, e, { pos: n.pos, yaw: n.yaw }, Math.min(1, num(n.speed, 0) / 4), e >= 4 ? pos => { try{ g.fx.dust(pos); }catch(x){} } : null);
  if(e >= 2 && n.model && n.model.root){ const r = n.sus2V.crystalPos(V3()); n.model.root.position.set(r.x, r.y - .9, r.z); }
  n.sus2St = e;
  return true;
}
export function remoteMove(n){ return !!(flagOn() && n && n.vx && n.vx.sv); }
export function remoteEnd(n){ try{ if(n && n.sus2V){ n.sus2V.dispose(); n.sus2V = null; } }catch(e){} }

/* ================================================================ public api */
export const API = { VER, STAGES, MOVES, ATK, REQ, THEMES, VARIANTS, ANIMS, attach, card, remote, remoteMove, remoteEnd, hudInfo, themeFor, paletteFor, weaponFor,
  maxStage, reqRows, checkUnlocks, migrate, s2, gateOk, emsEquipped, native, acqMul, build, rigData, buildRig, animList, inShape, shakeScale, setShake, menuLab, last: null };
try{ globalThis.__slJN && globalThis.__slJN.mod("susanoo2", { STAGES, MOVES, ATK }); }catch(e){} export default API;
