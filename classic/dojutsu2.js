/* dojutsu2.js (up33): Dual Dojutsu, Compatibility, Resonance, Ocular Strain, Backlash.
   Loaded by game.js next to marks.js; boot(deps) gets the game's tables through getters.
   Everything is wrapped: a failure here never stops the game (every entry point has try/catch
   and falls back to "no change").
   Save data: profile.ocu (strain, timers in play-seconds, discovered combos). Timers only run
   while you are actually playing, so menus, reloads, death, teleports and re-equips can't skip them.
   Nothing here touches existing damage numbers; the combo modifiers below are new and live in CFG. */
const W = globalThis;
export const VER = "d2-1";

/* ---------- eyes ---------- */
export const OWNER12 = ["creation", "rinnegan", "eternal", "jougan", "mangekyo", "rinnesharingan", "sharingan", "ketsuryugan", "byakugan", "sixeyes", "tenseigan", "customeye"];
export const EYES = [...OWNER12, "rinshogan"];   // Rinshogan is a real eye in the game, so it gets pairs too
export const NAMES = { creation: "Eyes of Creation", rinnegan: "Ripple Eye", eternal: "Undying Mirror Eye", jougan: "Jougan", mangekyo: "Shattered Mirror Eye",
  rinnesharingan: "Abyss Mirror Eye", sharingan: "Mirror Eye", ketsuryugan: "Ketsuryugan", byakugan: "White Sight", sixeyes: "Six Eyes", tenseigan: "Tenseigan",
  customeye: "Custom Dojutsu", rinshogan: "Rinshogan" };
/* how heavy an eye is to carry alone (0..1): drives single-eye penalties and the auto pair */
export const POWER = { creation: 1, rinnesharingan: .95, eternal: .9, rinnegan: .85, tenseigan: .85, jougan: .75, mangekyo: .7, sixeyes: .7, rinshogan: .7,
  ketsuryugan: .5, customeye: .5, byakugan: .45, sharingan: .35 };
export const FAM = { sharingan: "uchiha", mangekyo: "uchiha", eternal: "uchiha", rinnesharingan: "rinne", rinnegan: "rinne", rinshogan: "rinne",
  byakugan: "moon", tenseigan: "moon", jougan: "void", creation: "divine", sixeyes: "azure", ketsuryugan: "blood", customeye: "wild" };
/* what each family brings to any pair (applied once per eye, so a pair's numbers depend on both eyes) */
export const FLAVOR = {
  uchiha: { crit: .02, iframes: .03, txt: "Mirror Eye line: sharper reads (+crit, +dodge window)" },
  rinne: { chakra: .96, jutsu: 1.03, txt: "Rinne line: cheaper, stronger eye techniques" },
  moon: { sense: 25, crit: .01, txt: "White Sight line: senses foes around you" },
  void: { sense: 18, iframes: .02, txt: "Jougan: feels movement through space" },
  divine: { jutsu: 1.03, regen: 1.05, txt: "Creation: chakra flows back faster" },
  azure: { chakra: .94, eyeDrain: .85, txt: "Six Eyes: wastes almost no chakra" },
  blood: { crit: .03, strain: 1.05, txt: "Ketsuryugan: deadlier, but burns hotter" },
  wild: { cd: .97, txt: "Custom eye: quicker recovery between techniques" }
};
export const TIERS = ["Incompatible", "Compatible", "Resonant", "Perfect Resonance"];
export const TIER_MOD = [
  { strain: 1.35, chakra: 1.12, cd: 1.1, susStart: 1.1, susStep: 1.1, susDrain: 1.15, susCd: 1.1, eyeDrain: 1.2, recov: .7, backlash: 1.4, passive: .5, crit: -.02, iframes: 0, jutsu: 1, regen: .95, sense: 0, stab: 0 },
  { strain: 1, chakra: 1, cd: 1, susStart: 1, susStep: 1, susDrain: 1, susCd: 1, eyeDrain: 1, recov: 1, backlash: 1, passive: 0, crit: .01, iframes: 0, jutsu: 1, regen: 1, sense: 0, stab: 0 },
  { strain: .8, chakra: .92, cd: .93, susStart: .9, susStep: .9, susDrain: .9, susCd: .9, eyeDrain: .85, recov: 1.25, backlash: .7, passive: 0, crit: .03, iframes: .04, jutsu: 1.03, regen: 1, sense: 0, stab: 2 },
  { strain: .6, chakra: .85, cd: .88, susStart: .8, susStep: .8, susDrain: .8, susCd: .8, eyeDrain: .7, recov: 1.5, backlash: .45, passive: 0, crit: .05, iframes: .06, jutsu: 1.05, regen: 1.05, sense: 0, stab: 4 }
];
/* same eye in both slots */
export const SAME = { creation: 2, rinnegan: 2, eternal: 3, jougan: 1, mangekyo: 2, rinnesharingan: 2, sharingan: 1, ketsuryugan: 2, byakugan: 2, sixeyes: 2, tenseigan: 2, customeye: 1, rinshogan: 2 };
/* pairs that clash */
export const CLASH = {
  "byakugan+ketsuryugan": "Pure sight and blood sight fight each other",
  "ketsuryugan+tenseigan": "The Tenseigan rejects the blood eye",
  "jougan+ketsuryugan": "The rift and the blood curse pull apart",
  "creation+customeye": "Divine eyes reject a man-made eye",
  "creation+ketsuryugan": "Divine eyes reject the blood curse",
  "customeye+rinnesharingan": "The Ten-Tails eye overpowers a man-made eye",
  "ketsuryugan+sixeyes": "Six Eyes floods with the blood eye's noise",
  "mangekyo+sixeyes": "Sensory overload: Shattered Eye strain plus Six Eyes input",
  "sixeyes+tenseigan": "Two infinite senses drown each other out"
};
/* pairs that sit well together without a signature */
export const GOOD = ["mangekyo+rinnegan", "rinnegan+tenseigan", "jougan+tenseigan", "byakugan+rinnegan", "eternal+sharingan", "mangekyo+sharingan",
  "rinnegan+rinshogan", "rinnesharingan+rinshogan", "creation+tenseigan", "byakugan+eternal", "jougan+rinnesharingan", "eternal+mangekyo"];

/* signature combos: hand-made, each with one combo ability. a/b are sets so a line (Sharingan, Mangekyo, EMS) can match. */
const U = ["sharingan", "mangekyo", "eternal"], RN = ["rinnegan", "rinnesharingan"];
export const SIGS = [
  { id: "tenten", name: "Ten-Tails Resonance", tier: 3, a: ["eternal"], b: ["rinnesharingan"], same: "sixpaths" },
  { id: "sixpaths", name: "Six Paths Resonance", tier: 3, a: ["eternal"], b: RN, owner: true,
    desc: "The Undying Mirror Eye and the Ripple Eye balance each other. Spirit Colossus costs far less, strains far less and leaves no after-drain.",
    mods: { strain: .5, susStart: .7, susStep: .7, susDrain: .65, susCd: .7, stab: 8 }, noAfter: true,
    ab: { kind: "susShell", name: "Six Paths Colossus", desc: "Spirit Colossus stage 3+: you take 15% less damage, and releasing it never blinds or locks your eyes.", mul: .85 },
    trial: { k: "sus4", n: 2, txt: "Reach Spirit Colossus stage 4 twice with this pair" } },
  { id: "foresight", name: "Combat Foresight", tier: 2, a: U, b: ["byakugan"], owner: true,
    desc: "Mirror Eye prediction reads the White Sight's chakra pathways: you see attacks coming and where foes are weak.",
    mods: { crit: .03, jutsu: 1.04, sense: 35 },
    ab: { kind: "negate", name: "Prediction", desc: "18% chance to read and avoid an incoming hit completely (every 4 s at most). Shows the nearest foe's HP.", p: .18, cd: 4, radar: true },
    trial: { k: "hurt", n: 15, txt: "Take 15 hits with this pair in battle" } },
  { id: "efficiency", name: "Infinite Efficiency", tier: 3, a: ["sixeyes"], b: RN, owner: true,
    desc: "Six Eyes reads every flow the Ripple Eye touches. Eye techniques cost much less and the eyes barely drain.",
    mods: { chakra: .78, eyeDrain: .5, recov: 1.15 },
    ab: { kind: "analyze", name: "Ability Analysis", desc: "When a foe hits you, you analyse it: 20% less damage from that foe for 6 s (every 12 s).", mul: .8, dur: 6, cd: 12 },
    trial: { k: "casts", n: 10, txt: "Use 10 eye techniques with this pair" } },
  { id: "lunar", name: "Lunar Sight", tier: 3, a: ["byakugan"], b: ["tenseigan"], owner: true,
    desc: "The White Sight and its awakened Tenseigan see every chakra point for 60 m and bend gravity.",
    mods: { sense: 60, crit: .02 },
    ab: { kind: "pin", name: "Lunar Gravity", desc: "When 3 or more foes are within 7 m, gravity pins them down for 1.5 s (every 20 s).", r: 7, n: 3, stun: 1.5, cd: 20, radar: true },
    trial: { k: "combat", n: 90, txt: "Fight for 90 s with this pair" } },
  { id: "dimension", name: "Dimensional Sight", tier: 2, a: ["jougan"], b: RN, owner: true,
    desc: "The Jougan shows the space between places; the Ripple Eye lets you step through it.",
    mods: { sense: 45, iframes: .03 },
    ab: { kind: "blink", name: "Space-Time Step", desc: "Below 35% HP, the next hit makes you step 4 m out of reach and dodge it (every 25 s).", hp: .35, dist: 4, cd: 25, radar: true },
    trial: { k: "hurt", n: 12, txt: "Take 12 hits with this pair in battle" } },
  { id: "eternalflame", name: "Eternal Flame Harmony", tier: 3, a: ["eternal"], b: ["eternal"], owner: true,
    desc: "Both eyes Eternal: the most stable Spirit Colossus there is.",
    mods: { strain: .55, susDrain: .7, susStart: .75, susStep: .6, stab: 10 },
    ab: { kind: "susGuard", name: "Eternal Guard", desc: "Spirit Colossus stage-ups cause no ocular strain.", },
    trial: { k: "sus4", n: 2, txt: "Reach Spirit Colossus stage 4 twice with this pair" } },
  { id: "twinmgk", name: "Twin Shattered Eyes", tier: 2, a: ["mangekyo"], b: ["mangekyo"],
    desc: "Both Shattered Eyes awake: their techniques flow more easily.",
    mods: { strain: .85 },
    ab: { kind: "mgk", name: "Twin Flames", desc: "Shattered Eye techniques: 20% shorter cooldown and 30% less strain.", cd: .8, st: .7 },
    trial: { k: "mcasts", n: 6, txt: "Use 6 Shattered Eye techniques with this pair" } },
  { id: "twinrin", name: "Twin Ripple Eyes", tier: 2, a: ["rinnegan"], b: ["rinnegan"],
    desc: "Two Ripple Eyes: the Preta Path drinks what hits you.",
    mods: { chakra: .9 },
    ab: { kind: "absorb", name: "Preta Absorb", desc: "12% chance to absorb a hit: no damage and +6 chakra (every 5 s).", p: .12, cd: 5, gain: 6 },
    trial: { k: "hurt", n: 15, txt: "Take 15 hits with this pair in battle" } },
  { id: "genesis", name: "Genesis Path", tier: 3, a: ["creation"], b: RN,
    desc: "Creation and the Ripple Eye: life and death in balance. Your eyes heal themselves.",
    mods: { jutsu: 1.03, recov: 1.2 },
    ab: { kind: "cleanse", name: "Creation Mend", desc: "When strain reaches Critical, 25 strain is healed at once (every 60 s).", amt: 25, cd: 60 },
    trial: { k: "combat", n: 120, txt: "Fight for 120 s with this pair" } },
  { id: "divinesus", name: "Divine Colossus", tier: 2, a: ["creation"], b: ["eternal", "mangekyo"],
    desc: "Creation steadies the Shattered Eye: backlash after Spirit Colossus is much milder.",
    mods: { susDrain: .85, backlash: .7 },
    ab: { kind: "softRelease", name: "Gentle Release", desc: "Spirit Colossus backlash is one level milder.", },
    trial: { k: "sus4", n: 1, txt: "Reach Spirit Colossus stage 4 once with this pair" } },
  { id: "otsutsuki", name: "Otsutsuki Ascension", tier: 3, a: ["tenseigan"], b: ["rinnesharingan"],
    desc: "Two heavenly eyes: a truth-seeking orb circles you.",
    mods: { jutsu: 1.04, sense: 30 },
    ab: { kind: "orbit", name: "Truth-Seeking Orbit", desc: "Every 8 s in battle an orb charges and blocks the next hit.", cd: 8 },
    trial: { k: "combat", n: 90, txt: "Fight for 90 s with this pair" } },
  { id: "crimson", name: "Crimson Mirage", tier: 2, a: U, b: ["ketsuryugan"],
    desc: "Blood and the Mirror Eye: whoever strikes you meets your eyes.",
    mods: { crit: .02 },
    ab: { kind: "stunback", name: "Blood Mirror", desc: "When hit, 20% chance to freeze the attacker for 1.2 s (every 8 s).", p: .2, stun: 1.2, cd: 8 },
    trial: { k: "hurt", n: 12, txt: "Take 12 hits with this pair in battle" } },
  { id: "boundless", name: "Boundless Sight", tier: 2, a: ["sixeyes"], b: ["byakugan"],
    desc: "Six Eyes with the White Sight: nothing within 80 m escapes you.",
    mods: { sense: 80, iframes: .04 },
    ab: { kind: "negate", name: "Infinite Read", desc: "10% chance to slip an incoming hit (every 3 s). Shows the nearest foe's HP.", p: .1, cd: 3, radar: true },
    trial: { k: "combat", n: 60, txt: "Fight for 60 s with this pair" } },
  { id: "rift", name: "Rift Hunter", tier: 2, a: ["jougan"], b: ["byakugan", "tenseigan"],
    desc: "Jougan and the White Sight line: you sense foes through walls and step away from danger.",
    mods: { sense: 50 },
    ab: { kind: "blink", name: "Rift Step", desc: "Below 35% HP, the next hit makes you step 4 m away and dodge it (every 30 s).", hp: .35, dist: 4, cd: 30, radar: true },
    trial: { k: "hurt", n: 12, txt: "Take 12 hits with this pair in battle" } },
  { id: "sunmoon", name: "Sun and Moon", tier: 2, a: ["rinnegan"], b: ["tenseigan"],
    desc: "The Ripple Eye's pull meets the Tenseigan's gravity.",
    mods: { chakra: .95 },
    ab: { kind: "pin", name: "Gravity Well", desc: "When 3 or more foes are within 6 m, they are pinned for 1.2 s (every 18 s).", r: 6, n: 3, stun: 1.2, cd: 18 },
    trial: { k: "combat", n: 90, txt: "Fight for 90 s with this pair" } },
  { id: "convergence", name: "Rin Convergence", tier: 2, a: ["rinshogan"], b: RN,
    desc: "The Rinshogan sharpens the Ripple Eye's perception.",
    mods: { cd: .95, sense: 25 },
    ab: { kind: "cleanse", name: "Clear Mind", desc: "When strain reaches Critical, 15 strain is healed at once (every 45 s).", amt: 15, cd: 45 },
    trial: { k: "casts", n: 8, txt: "Use 8 eye techniques with this pair" } },
  { id: "selfmade", name: "Self-Made Harmony", tier: 1, a: ["customeye"], b: ["customeye"],
    desc: "Your own eye in both sockets: tuned to you.",
    mods: { recov: 1.3, cd: .95 },
    ab: { kind: "cleanse", name: "Self Tune", desc: "When strain reaches Critical, 20 strain is healed at once (every 60 s).", amt: 20, cd: 60 },
    trial: { k: "casts", n: 8, txt: "Use 8 eye techniques with this pair" } }
];

export const CFG = {
  tiers: [[0, "Stable"], [30, "Fatigued"], [60, "Critical"], [85, "Overloaded"]],
  tierFx: [ { cd: 1, cost: 1, crit: 0, regen: 1, sus: 1 }, { cd: 1.1, cost: 1, crit: 0, regen: 1, sus: 1 },
    { cd: 1.2, cost: 1.15, crit: -.03, regen: .9, sus: 1.15 }, { cd: 1.3, cost: 1.25, crit: -.05, regen: .75, sus: 1.25 } ],
  susStage: [4, 6, 9, 14],          // strain when you reach stage 1..4
  susHold: [.3, .5, .8, 1.3],       // strain per second while at stage 1..4
  fullAfter: 8, fullPerSec: 2.2,    // "Full Susanoo": stage 4 held past 8 s
  transformPerSec: .35,             // another transformation held with eyes on
  castBase: 3, castPerCost: .1, mgkMul: 1.6, lowChakra: .25, lowChakraAdd: 4,
  singlePassive: .12,               // per second for a heavy eye carried alone (times its power)
  recCombat: 1, recCalm: 4, recEyesOn: .5, calmAfter: 8, overDelay: 20, overRec: .3,
  overLock: 10, rattune: 10, swapStrain: 6,
  discoverSec: 20,
  lockIcon: "lock"
};
const MGK = new Set(["amaterasu", "enton", "tsukuyomi"]);

/* ---------- small helpers ---------- */
let D = {};                        // game tables, from boot(deps)
const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const keyOf = (a, b) => [a, b].sort().join("+");
function now(){ try{ return W.performance ? performance.now() : Date.now(); }catch(e){ return Date.now(); } }
function game(){ return W.SL && W.SL.game || null; }
function profile(){ return W.SL && W.SL.profile || null; }
function ctx(){ try{ return W.__SL2cctx ? W.__SL2cctx() : null; }catch(e){ return null; } }
function bleachOn(){ try{ return !!(W.document && document.body && document.body.classList.contains("bwOn")); }catch(e){ return false; } }
function toast(text, kind){ try{ const c = ctx(); if(c && c.bus) c.bus.emit("toast", { text: String(text), kind: kind || "" }); else (W.__d2Toasts ||= []).push(String(text)); }catch(e){} }
function pop(pos, text, kind){ try{ const c = ctx(); if(c && c.bus && pos) c.bus.emit("dmg", { pos: { x: pos.x, y: pos.y + 2.2, z: pos.z }, text, kind: kind || "miss" }); }catch(e){} }
function save(){ try{ W.__SL2saveProfile && W.__SL2saveProfile(); }catch(e){} }
function playing(){ try{ return !!(W.SL && W.SL.playing) && !W.SL.menuOpen && !W.SL.realmOpen && !bleachOn(); }catch(e){ return false; } }
function DJ(){ return D.pt || {}; }
function closure(id){ const P = DJ(), out = new Set(), go = x => { if(!x || out.has(x)) return; out.add(x); const d = P[x]; if(d && d.implies) for(const k of Object.keys(d.implies)) go(k); }; go(id); return out; }

/* ---------- the pair table ---------- */
export function sigOf(a, b){
  if(!a || !b) return null;
  for(const s of SIGS){
    if((s.a.includes(a) && s.b.includes(b)) || (s.a.includes(b) && s.b.includes(a))){
      if(s.same){ const base = SIGS.find(x => x.id === s.same); return { ...base, id: s.id, name: s.name, tier: s.tier, base: base.id }; }
      return s;
    }
  }
  return null;
}
export function tierOf(a, b){
  if(!a || !b) return 1;
  const s = sigOf(a, b); if(s) return s.tier;
  if(a === b) return num(SAME[a], 1);
  const k = keyOf(a, b);
  if(CLASH[k]) return 0;
  if(GOOD.includes(k)) return 2;
  if(FAM[a] && FAM[a] === FAM[b]) return 2;
  return 1;
}
function applyMods(m, add){
  for(const [k, v] of Object.entries(add || {})){
    if(k === "txt" || typeof v !== "number") continue;
    if(k === "crit" || k === "iframes" || k === "sense" || k === "stab" || k === "passive") m[k] = (m[k] || 0) + v; else m[k] = (m[k] == null ? 1 : m[k]) * v;
  }
}
const LIM = { strain: [.3, 2.5], chakra: [.5, 1.6], cd: [.6, 1.6], susStart: [.4, 1.8], susStep: [.4, 1.8], susDrain: [.4, 1.8], susCd: [.5, 1.8], eyeDrain: [.3, 2],
  recov: [.4, 2.5], backlash: [.3, 2.5], passive: [0, 2], crit: [-.1, .15], iframes: [0, .2], jutsu: [.9, 1.2], regen: [.5, 1.3], sense: [0, 100], stab: [0, 15] };
function clampMods(m){ for(const [k, [lo, hi]] of Object.entries(LIM)){ m[k] = clamp(num(m[k], k in TIER_MOD[1] ? TIER_MOD[1][k] : 1), lo, hi); } return m; }
/* combo(a, b): a and b are eye ids. b null = one eye carried alone. */
const MEMO = new Map();
export function combo(a, b){
  if(!a && !b) return null;
  const mk = (a || "") + "|" + (b || "");
  if(MEMO.has(mk)) return MEMO.get(mk);
  const r = combo0(a, b); MEMO.set(mk, r); return r;
}
function combo0(a, b){
  if(!a) [a, b] = [b, a];
  if(a && b && a > b) [a, b] = [b, a];          // one canonical order: A+B and B+A are the same combo
  const single = !b, tier = single ? 1 : tierOf(a, b), sig = single ? null : sigOf(a, b);
  const m = { ...TIER_MOD[tier] };
  const fl = [];
  for(const e of single || a === b ? [a] : [a, b]){ const f = FLAVOR[FAM[e]]; if(f){ applyMods(m, f); fl.push(f.txt); } }
  if(sig) applyMods(m, sig.mods);
  const drawbacks = [];
  if(single){
    const P = num(POWER[a], .5);
    m.strain *= 1 + .5 * P; m.susDrain *= 1 + .35 * P; m.eyeDrain *= 1 + .4 * P; m.susCd *= 1 + .25 * P; m.cd *= 1 + .15 * P;
    m.backlash *= 1 + .5 * P; m.recov *= 1 - .2 * P; m.passive += CFG.singlePassive * P;
    drawbacks.push("One eye carries the full load: more chakra drain, faster strain, longer cooldowns and harsher backlash");
  }
  if(tier === 0) drawbacks.push(CLASH[keyOf(a, b)] || "These eyes clash", "Strain builds slowly while both are active");
  clampMods(m);
  const passives = [];
  const pct = (v, inv) => { const d = Math.round((inv ? 1 - v : v - 1) * 100); return d; };
  if(m.strain < .99) passives.push(`${pct(m.strain, 1)}% less ocular strain`); else if(m.strain > 1.01) drawbacks.push(`${pct(m.strain)}% more ocular strain`);
  if(m.chakra < .99) passives.push(`Eye techniques cost ${pct(m.chakra, 1)}% less chakra`); else if(m.chakra > 1.01) drawbacks.push(`Eye techniques cost ${pct(m.chakra)}% more chakra`);
  if(m.cd < .99) passives.push(`Eye technique cooldowns ${pct(m.cd, 1)}% shorter`); else if(m.cd > 1.01) drawbacks.push(`Eye technique cooldowns ${pct(m.cd)}% longer`);
  if(m.susDrain < .99) passives.push(`Spirit Colossus drains ${pct(m.susDrain, 1)}% less chakra`); else if(m.susDrain > 1.01) drawbacks.push(`Spirit Colossus drains ${pct(m.susDrain)}% more chakra`);
  if(m.recov > 1.01) passives.push(`Strain recovers ${pct(m.recov)}% faster`); else if(m.recov < .99) drawbacks.push(`Strain recovers ${pct(m.recov, 1)}% slower`);
  if(m.backlash < .99) passives.push(`Backlash ${pct(m.backlash, 1)}% milder`); else if(m.backlash > 1.01) drawbacks.push(`Backlash ${pct(m.backlash)}% harsher`);
  if(m.crit > .001) passives.push(`+${Math.round(m.crit * 100)}% crit`); else if(m.crit < -.001) drawbacks.push(`${Math.round(m.crit * 100)}% crit`);
  if(m.iframes > .001) passives.push(`+${Math.round(m.iframes * 100)}% dodge window`);
  if(m.sense > 0) passives.push(`Senses foes within ${Math.round(m.sense)} m`);
  if(m.stab > 0) passives.push(`Spirit Colossus holds ${Math.round(m.stab)} s longer at full strain`);
  const name = sig ? sig.name : single ? `${NAMES[a] || a} alone` : a === b ? `Twin ${NAMES[a] || a}` : `${NAMES[a] || a} + ${NAMES[b] || b}`;
  return { key: single ? a + "+" : keyOf(a, b), a, b: b || null, single, same: a === b, tier, tierName: TIERS[tier], name, sig: sig ? sig.id : null,
    desc: sig ? sig.desc : single ? "One eye, no partner. It works, but bears the full burden." : tier === 0 ? (CLASH[keyOf(a, b)] || "These eyes clash.") : tier === 2 ? "These eyes resonate: steadier, cheaper and quicker." : "These eyes work together without trouble.",
    mods: m, ability: sig ? sig.ab : null, trial: sig ? sig.trial : null, noAfter: !!(sig && sig.noAfter), owner: !!(sig && sig.owner), flavor: fl, passives, drawbacks };
}
export function allPairs(ids){
  ids = ids || EYES; const out = [];
  for(let i = 0; i < ids.length; i++) for(let j = i; j < ids.length; j++) out.push(combo(ids[i], ids[j]));
  return out;
}

/* ---------- which eyes are in play ---------- */
function owned(p){ try{ return D.Xi ? D.Xi(p) : []; }catch(e){ return []; } }
export function slotsFor(p){
  if(!p) return { L: null, R: null, auto: false };
  let s = { L: null, R: null };
  try{ s = D.slEyeOwn ? D.slEyeOwn(p) : s; }catch(e){}
  if(s.L || s.R) return { L: s.L, R: s.R, auto: false };
  const own = owned(p).filter(x => EYES.includes(x));
  if(!own.length) return { L: null, R: null, auto: true };
  const rank = own.slice().sort((x, y) => num(POWER[y], 0) - num(POWER[x], 0) || EYES.indexOf(x) - EYES.indexOf(y));
  const L = rank[0], cl = closure(L), R = rank.find(x => x !== L && !cl.has(x)) || L;
  return { L, R, auto: true };
}
const SUSAB = { susShell: 1, susGuard: 1, softRelease: 1 }; export function susOk(p){ try{ const f = W.__SLsusOk; return typeof f === "function" ? !!f(p) : true; }catch(e){ return true; } } export function forP(c, p){ if(!c || !p || susOk(p)) return c; const r = { ...c, passives: (c.passives || []).filter(x => !/Susanoo/.test(x)), drawbacks: (c.drawbacks || []).filter(x => !/Susanoo/.test(x)), noAfter: false, susLocked: true }; if(c.ability && SUSAB[c.ability.kind]) r.ability = { ...c.ability, kind: "none", desc: "Needs Spirit Colossus (Hiiro or Undying Mirror Eye only). No effect for you." }; if(/Susanoo/.test(r.desc || "")) r.desc = r.desc + " (Spirit Colossus: Hiiro or Undying Mirror Eye only.)"; if(c.trial && c.trial.k === "sus4") r.trial = { k: "casts", n: 10, txt: "Use eye techniques 10 times with this pair" }; return r; } export function pairFor(p){ return forP(pairRaw(p), p); } function pairRaw(p){ const s = slotsFor(p); if(!s.L && !s.R) return null; const c = combo(s.L, s.R); const r = c ? { ...c, auto: s.auto, L: s.L, R: s.R } : null; const LN = W.SLDojutsu; return r && LN && LN.layer ? LN.layer(p, r) : r; }

/* ---------- strain state in the save ---------- */
const T_KEYS = ["lk", "ov", "rp", "cu", "tn", "bl", "bd", "at"];
export function ocu(p, write){
  if(!p) return null;
  let o = p.ocu;
  if(!o || typeof o !== "object" || Array.isArray(o)){ if(!write) return blank(); o = p.ocu = blank(); }
  o.v = 1; o.s = clamp(num(o.s, 0), 0, 100);
  for(const k of T_KEYS) o[k] = clamp(num(o[k], 0), 0, 600);
  if(!o.disc || typeof o.disc !== "object" || Array.isArray(o.disc)) o.disc = {};
  for(const [k, v] of Object.entries(o.disc)){
    if(!/^[a-z]{3,16}\+[a-z]{3,16}$/.test(k) || !v || typeof v !== "object"){ delete o.disc[k]; continue; }
    o.disc[k] = { t: clamp(num(v.t, 0), 0, 1e6), d: v.d ? 1 : 0, u: clamp(Math.floor(num(v.u, 0)), 0, 1e6), on: v.on ? 1 : 0 };
  }
  if(typeof o.last !== "string") o.last = "";
  return o;
}
function blank(){ return { v: 1, s: 0, lk: 0, ov: 0, rp: 0, cu: 0, tn: 0, bl: 0, bd: 0, at: 0, disc: {}, last: "" }; }
export function tierIdx(s){ let t = 0; for(let i = 0; i < CFG.tiers.length; i++) if(s >= CFG.tiers[i][0]) t = i; return t; }
export const tierName = s => CFG.tiers[tierIdx(s)][1];
function disc(o, key){ return o.disc[key] || (o.disc[key] = { t: 0, d: 0, u: 0, on: 0 }); }
export function abilityOn(p, c){ if(!c || !c.ability) return false; const o = ocu(p); const d = o.disc[c.key]; return !!(d && d.on) && !(o.at > 0) && c.cok !== false; }
export function discovered(p, c){ if(!c) return false; if(c.single) return true; const d = ocu(p).disc[c.key]; return !!(d && d.d); }
/* public summary, for the catalog and tests */
export function state(p){
  p = p || profile(); if(!p) return null;
  const o = ocu(p), c = pairFor(p), ti = tierIdx(o.s);
  return { strain: Math.round(o.s * 10) / 10, tier: ti, tierName: CFG.tiers[ti][1], lockout: o.lk, overload: o.ov, regenPenalty: o.rp, cdPenalty: o.cu, attune: o.at,
    pair: c, discovered: discovered(p, c), abilityOn: abilityOn(p, c), progress: c && o.disc[c.key] ? { ...o.disc[c.key] } : null,
    risk: backlashRisk(o.s, c) };
}
export function backlashRisk(s, c){
  const b = c ? c.mods.backlash : 1, x = s * b;
  return x >= 85 ? "Severe: blindness on release" : x >= 60 ? "High: lockout and blur on release" : x >= 30 ? "Moderate: red vision on release" : "Low";
}

/* ---------- live state (not saved) ---------- */
export const S = { lastT: 0, attached: false, lastHp: 0, lastHurt: -1e9, lastAct: -1e9, cool: {}, susSt: 0, susPeak: 0, susT4: 0, susHoldOver: 0, abCd: {}, orb: false,
  analyzed: null, analyzedT: 0, invT: 0, clock: 0, sig: "", lastTier: 0, hud: null, fx: null, wasLock: false, remote: new WeakMap(), err: 0, ignoreCast: {} };
const T = () => S.clock;                    // play-seconds clock (only runs while playing)
function inCombat(){ return T() - Math.max(S.lastHurt, S.lastAct) < CFG.calmAfter; }
function abReady(id){ return (S.abCd[id] || 0) <= T(); }
function abUse(id, cd){ S.abCd[id] = T() + cd; }
function eyesOn(p){ return !!p && p.eyesOn === true; }
function eyeTech(id){
  const J = D.Ae || {}, j = J[id]; if(!j) return false;
  const P = DJ();
  if(j.grant && P[j.grant]) return true;
  if(j.eye || j.rin) return true;
  for(const d of Object.values(P)) if(d && (d.grants || []).includes(id)) return true;
  const ev = (D.ra && D.ra.EVOS) || [];
  for(const e of ev) if(e && (e.grant || []).includes(id)) return true;
  return false;
}
const isMgk = id => { const j = (D.Ae || {})[id]; return MGK.has(id) || !!(j && (j.grant === "mangekyo" || j.grant === "eternal")); };
export function addStrain(p, amt, why){
  const o = ocu(p, true); if(!o || !(amt > 0)) return 0;
  const before = o.s; o.s = clamp(o.s + amt, 0, 100);
  if(before < 100 && o.s >= 100) overload(p, o);
  return o.s - before;
}
function overload(p, o){
  const c = pairFor(p), b = c ? c.mods.backlash : 1;
  o.ov = CFG.overDelay; const g = game(), sus = g && g.sus;
  if(sus && sus.st > 0){ S.susHoldOver = 0; toast("👁 Ocular strain is full. Spirit Colossus is breaking!", "warn"); return; }
  o.lk = Math.max(o.lk, CFG.overLock * b); o.tn = Math.max(o.tn, 4); o.bl = Math.max(o.bl, 2);
  forceEyesOff(p, "👁 Your eyes overload and shut. Rest them.");
}
function forceEyesOff(p, msg){
  if(!eyesOn(p)) return;
  p.eyesOn = false; p.eyesOff = true;
  if(msg) toast(msg, "warn");
  refreshStats();
}
function refreshStats(){ try{ const g = game(), pl = g && g.player; pl && typeof pl.refreshStats === "function" && !pl.dead && pl.refreshStats(false); }catch(e){} }

/* ---------- multipliers asked for by game.js ---------- */
/* m(k): Susanoo multipliers (susStart, susStep, susDrain, susCd) for the current player */
export function m(k){
  try{
    if(bleachOn()) return 1;
    const p = profile(); const c = pairFor(p); if(!c) return 1;
    let v = num(c.mods[k], 1);
    const o = ocu(p), tf = CFG.tierFx[tierIdx(o.s)];
    if(k === "susDrain" || k === "susStep") v *= tf.sus;
    if(k === "susCd" && o.cu > 0) v *= 1.2;
    if((k === "susStep") && c.ability && c.ability.kind === "susGuard" && abilityOn(p, c)) v *= .9;
    return clamp(isFinite(v) ? v : 1, .3, 3);
  }catch(e){ return 1; }
}
/* jmod: cost/cd multipliers on eye techniques. Never mutates the object it gets. */
export function jmod(n, id, Q){
  try{
    if(!n || !Q || bleachOn() || !eyeTech(id)) return Q;
    const c = pairFor(n); if(!c) return Q;
    const o = ocu(n), tf = CFG.tierFx[tierIdx(o.s)];
    let cost = c.mods.chakra * tf.cost, cd = c.mods.cd * tf.cd * (o.cu > 0 ? 1.25 : 1);
    if(isMgk(id) && c.ability && c.ability.kind === "mgk" && abilityOn(n, c)) cd *= c.ability.cd;
    cost = clamp(cost, .5, 2); cd = clamp(cd, .5, 2);
    return { ...Q, cost: num(Q.cost, 1) * cost, cd: num(Q.cd, 1) * cd };
  }catch(e){ return Q; }
}
/* stat: chained after marks' stat hook */
export function stat(r, n){
  try{
    if(!r || !n || bleachOn()) return;
    const c = pairFor(n), o = ocu(n), ti = tierIdx(o.s), tf = CFG.tierFx[ti];
    let regen = tf.regen * (o.rp > 0 ? .6 : 1);
    if(c && eyesOn(n)){
      r.crit = num(r.crit, 0) + c.mods.crit + tf.crit;
      r.dodgeIframes = num(r.dodgeIframes, 0) + c.mods.iframes;
      r.jutsuMul = num(r.jutsuMul, 1) * c.mods.jutsu;
      regen *= c.mods.regen;
    }
    if(isFinite(regen) && r.chakraRegen != null) r.chakraRegen = num(r.chakraRegen, 0) * clamp(regen, .3, 1.3);
  }catch(e){}
}
/* fx: the eye effect object (drain etc.) */
export function fx(e, n){
  try{
    if(!e || !n || bleachOn()) return;
    const c = pairFor(n); if(!c) return;
    e.drain = num(e.drain, 0) * c.mods.eyeDrain;
    if(ocu(n).lk > 0){ e.slowmo = 0; }
  }catch(e2){}
}
/* gates: true = block */
export function susGate(sus){
  try{
    const p = profile(); if(!p || bleachOn()) return false;
    const o = ocu(p);
    if(o.lk > 0 && !p.godmode){ toast(`👁 Your eyes are locked out (${Math.ceil(o.lk)} s). Spirit Colossus can't form.`, "warn"); return true; }
    return false;
  }catch(e){ return false; }
}
export function castGate(pl, id){
  try{
    const p = profile(); if(!p || bleachOn() || !eyeTech(id)) return false;
    const o = ocu(p);
    if(o.lk > 0 && !p.godmode){ toast(`👁 Ocular techniques locked (${Math.ceil(o.lk)} s)`, "warn"); return true; }
    return false;
  }catch(e){ return false; }
}
/* dmgIn: incoming damage multiplier for the player (combo abilities) */
export function dmgIn(victim, info){
  try{
    const g = game(), p = profile(); if(!g || !p || bleachOn()) return 1;
    const pl = g.player; if(!pl || victim !== pl) return 1;
    S.lastHurt = T();
    if(S.invT > T()) return 0;
    const c = pairFor(p); if(!c || !eyesOn(p) || !abilityOn(p, c) || ocu(p).lk > 0) return 1;
    const a = c.ability, src = info && info.from;
    switch(a.kind){
      case "negate": if(abReady(c.sig) && Math.random() < a.p){ abUse(c.sig, a.cd); pop(pl.pos, a.name); return 0; } return 1;
      case "absorb": if(abReady(c.sig) && Math.random() < a.p){ abUse(c.sig, a.cd); pl.chakra = Math.min(num(pl.maxChakra, 100), num(pl.chakra, 0) + a.gain); pop(pl.pos, "Absorbed"); return 0; } return 1;
      case "orbit": if(S.orb){ S.orb = false; abUse(c.sig, a.cd); pop(pl.pos, "Orb block"); return 0; } return 1;
      case "analyze":
        if(src && S.analyzed === src && S.analyzedT > T()) return a.mul;
        if(src && src.pos && abReady(c.sig)){ S.analyzed = src; S.analyzedT = T() + a.dur; abUse(c.sig, a.cd); toast(`👁 Analysed: ${src.name || src.kind || "foe"}`, "good"); return a.mul; }
        return 1;
      case "blink":
        if(abReady(c.sig) && num(pl.hp, 1) / Math.max(1, num(pl.maxHp, 1)) < a.hp){
          abUse(c.sig, a.cd); S.invT = T() + .5;
          const sp = src && src.pos; let dx = 0, dz = 1;
          if(sp){ dx = pl.pos.x - sp.x; dz = pl.pos.z - sp.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; }
          pl.pos.x += dx * a.dist; pl.pos.z += dz * a.dist; pop(pl.pos, a.name); return 0;
        }
        return 1;
      case "stunback":
        if(src && abReady(c.sig) && Math.random() < a.p && "stunT" in src){ abUse(c.sig, a.cd); src.stunT = Math.max(num(src.stunT, 0), a.stun); pop(src.pos, a.name); }
        return 1;
      case "susShell": { const sus = g.sus; return sus && sus.st >= 3 ? a.mul : 1; }
      default: return 1;
    }
  }catch(e){ return 1; }
}

/* ---------- the tick ---------- */
function tick(t){
  try{ tickBody(t); }catch(e){ if(!S.err){ S.err = 1; console.warn("dojutsu2 tick", e); } }
  if(S.attached && W.requestAnimationFrame) requestAnimationFrame(tick);
}
export function step(dt){
  const g = game(), p = profile();
  if(!g || !p || !playing() || !g.player){ hud(true); return; }
  const pl = g.player;
  if(S.g !== g || S.pl !== pl){ S.g = g; S.pl = pl; S.lastHp = num(pl.hp, 0); try{ S.cool = { ...(pl.cool || {}) }; }catch(e){ S.cool = {}; } S.susSt = 0; S.susPeak = 0; S.susT4 = 0; S.orb = false; }
  if(pl.dead){ hud(); return; }                 // nothing resets on death; timers pause while down
  dt = clamp(num(dt, .016), 0, .1);
  S.clock += dt;
  const o = ocu(p, true), c = pairFor(p), on = eyesOn(p), sus = g.sus;
  // pair change: re-attune (no combo ability for a moment), strain if mid-fight
  const key = c ? c.key : "";
  if(key !== o.last){
    if(o.last && key){ o.at = CFG.rattune; if(inCombat()) addStrain(p, CFG.swapStrain, "swap"); }
    o.last = key; S.orb = false; refreshStats();
  }
  // hits taken
  if(num(pl.hp, 0) < S.lastHp - .01){ S.lastHurt = T(); if(c && !c.single && on) trialAdd(o, c, "hurt", 1); }
  S.lastHp = num(pl.hp, 0);
  // eye techniques cast (watch the player's cooldowns jump)
  try{ const cool = pl.cool || {};
  for(const id of Object.keys(cool)){
    const v = num(cool[id], 0), was = num(S.cool[id], 0);
    if(v > was + .5 && eyeTech(id)){
      S.lastAct = T();
      const j = (D.Ae || {})[id] || {};
      let amt = CFG.castBase + num(j.cost, 20) * CFG.castPerCost;
      if(isMgk(id)){ amt *= CFG.mgkMul; if(c && c.ability && c.ability.kind === "mgk" && abilityOn(p, c)) amt *= c.ability.st; }
      if(num(pl.chakra, 0) < num(pl.maxChakra, 100) * CFG.lowChakra) amt += CFG.lowChakraAdd;
      addStrain(p, amt * (c ? c.mods.strain : 1), "cast");
      if(c && !c.single){ trialAdd(o, c, "casts", 1); if(isMgk(id)) trialAdd(o, c, "mcasts", 1); }
    } else if(v > was + .5) S.lastAct = T();
    S.cool[id] = v;
  } }catch(e){}
  const sm = c ? c.mods.strain : 1;
  // Susanoo
  const st = sus ? num(sus.st, 0) : 0;
  if(st > 0){
    S.lastAct = T();
    if(st > S.susSt){
      for(let k = S.susSt + 1; k <= st; k++){
        const guard = c && c.ability && c.ability.kind === "susGuard" && abilityOn(p, c);
        if(!guard) addStrain(p, CFG.susStage[k - 1] * sm, "sus");
        if(k === 4 && c && !c.single) trialAdd(o, c, "sus4", 1);
      }
      S.susPeak = Math.max(S.susPeak, st);
    }
    addStrain(p, CFG.susHold[st - 1] * sm * dt, "hold");
    if(st >= (CFG.fullSt || 4)){ S.susT4 += dt; if(S.susT4 > CFG.fullAfter) addStrain(p, CFG.fullPerSec * sm * dt, "full"); } else S.susT4 = 0;
    if(o.s >= 100){
      S.susHoldOver += dt;
      if(S.susHoldOver > (c ? c.mods.stab : 0) + 1.5){ S.susHoldOver = 0; try{ sus.end(!1, !0); toast("👁 Your eyes give out. Spirit Colossus collapses!", "warn"); }catch(e){} }
    } else S.susHoldOver = 0;
  } else if(S.susSt > 0){
    release(p, o, c, S.susPeak || S.susSt, sus);
    S.susPeak = 0; S.susT4 = 0; S.susHoldOver = 0;
  }
  S.susSt = st;
  // other transformations held with eyes on
  let other = ""; try{ other = sus && sus.other ? sus.other() : ""; }catch(e){}
  if(on && other) addStrain(p, CFG.transformPerSec * sm * dt, "form");
  // passive strain (clashing pair, heavy single eye)
  if(on && c && c.mods.passive > 0 && inCombat()) addStrain(p, c.mods.passive * dt, "passive");
  // recovery
  if(st === 0){
    let r = (inCombat() ? CFG.recCombat : CFG.recCalm) * (on ? CFG.recEyesOn : 1) * (c ? c.mods.recov : 1) * (o.ov > 0 ? CFG.overRec : 1);
    if(on && c && c.tier === 0) r *= .5;
    const before = o.s; o.s = clamp(o.s - r * dt, 0, 100);
    if(tierIdx(before) > 0 && tierIdx(o.s) === 0) toast("👁 Your eyes have steadied (Stable)", "good");
  }
  // timers (play-seconds)
  for(const k of T_KEYS) if(o[k] > 0) o[k] = Math.max(0, o[k] - dt);
  if(o.lk > 0 && on) forceEyesOff(p, `👁 Your eyes need rest (${Math.ceil(o.lk)} s)`);
  if(S.wasLock && o.lk <= 0) toast("👁 Ocular abilities are ready again", "good");
  S.wasLock = o.lk > 0;
  // discovery and trials
  if(c && !c.single && on && inCombat()){
    const d = disc(o, c.key);
    d.t += dt;
    if(!d.d && d.t >= CFG.discoverSec){ d.d = 1; toast(`✦ New resonance: ${c.name} (${c.tierName})`, "good"); save(); }
    if(c.trial && c.trial.k === "combat") trialAdd(o, c, "combat", dt);
  }
  // reactive combo abilities
  if(c && on && abilityOn(p, c) && o.lk <= 0) tickAbility(p, o, c, g, pl);
  // strain tier change -> stats, visuals
  const ti = tierIdx(o.s), sig = key + "|" + ti + "|" + (o.rp > 0) + "|" + on;
  if(sig !== S.sig){ S.sig = sig; refreshStats(); }
  if(ti >= 2 && S.lastTier < 2) toast(`👁 Ocular strain ${CFG.tiers[ti][1]}. Ease off your eyes.`, "warn");
  S.lastTier = ti;
  hud();
}
export function tickBody(t){
  const dt = Math.min(.05, (t - S.lastT) / 1000 || .016); S.lastT = t;
  step(dt);
}
function trialAdd(o, c, k, n){
  if(!c.trial || c.trial.k !== k) return;
  const d = disc(o, c.key);
  if(!d.d || d.on) return;
  d.u += n;
  if(d.u >= c.trial.n){ d.on = 1; toast(`✦ Combo ability unlocked: ${c.ability.name} (${c.name})`, "good"); save(); }
}
function tickAbility(p, o, c, g, pl){
  const a = c.ability;
  if(a.kind === "orbit" && !S.orb && abReady(c.sig) && inCombat()){ S.orb = true; }
  else if(a.kind === "cleanse" && o.s >= 60 && abReady(c.sig)){ abUse(c.sig, a.cd); o.s = Math.max(0, o.s - a.amt); toast(`👁 ${a.name}: strain eased`, "good"); }
  else if(a.kind === "pin" && abReady(c.sig)){
    const near = (g.enemies || []).filter(e => e && !e.dead && e.pos && Math.hypot(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) <= a.r);
    if(near.length >= a.n){ abUse(c.sig, a.cd); for(const e of near) e.stunT = Math.max(num(e.stunT, 0), a.stun); pop(pl.pos, a.name, "good"); }
  }
}
/* sense: nearest foes, for the HUD */
export function sense(p, g){
  try{
    const c = pairFor(p); if(!c || !eyesOn(p) || !(c.mods.sense > 0)) return null;
    const pl = g.player, R = c.mods.sense;
    const foes = (g.enemies || []).filter(e => e && !e.dead && e.pos).map(e => ({ e, d: Math.hypot(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) })).filter(x => x.d <= R).sort((a, b) => a.d - b.d);
    if(!foes.length) return { n: 0, R };
    const n0 = foes[0], hp = c.ability && c.ability.radar && abilityOn(p, c) && n0.e.maxHp ? Math.round(100 * num(n0.e.hp, 0) / Math.max(1, n0.e.maxHp)) : null;
    return { n: foes.length, R, near: Math.round(n0.d), hp };
  }catch(e){ return null; }
}

/* ---------- backlash on Susanoo release ---------- */
export function release(p, o, c, peak, sus){
  const s = o.s, b = c ? c.mods.backlash : 1, soft = c && c.ability && c.ability.kind === "softRelease" && abilityOn(p, c);
  let lvl = s >= 85 ? 3 : s >= 60 ? 2 : s >= 30 ? 1 : 0;
  if(c && c.single && peak >= 4 && lvl < 3) lvl = Math.min(3, lvl + 1);       // one eye pushing Full Susanoo
  if(soft) lvl = Math.max(0, lvl - 1);
  const noAfter = !!(c && c.noAfter);
  if(noAfter) lvl = Math.min(lvl, 1);            // Six Paths Resonance: no after-drain
  const out = { lvl, blind: false, bleed: false, lock: 0 };
  if(lvl >= 1){ o.tn = Math.max(o.tn, 3 * lvl * b); if(!noAfter) o.cu = Math.max(o.cu, 6 * lvl * b); }
  if(lvl >= 2 && !noAfter){
    o.bl = Math.max(o.bl, 3 * b); o.lk = Math.max(o.lk, 5 * (lvl - 1) * b); o.rp = Math.max(o.rp, 10 * (lvl - 1) * b); out.lock = o.lk;
    recoverAnim();
  }
  const mgkSingle = c && c.single && (c.a === "eternal" || c.a === "mangekyo");
  if(!noAfter && (lvl >= 3 || (mgkSingle && peak >= 4 && s >= 60))){
    out.blind = true;
    if(mgkSingle && peak >= 4){ out.bleed = true; o.bd = Math.max(o.bd, 8); }
    try{ if(sus && !(sus.blindT > 0) && !sus.strain && typeof sus.blind === "function") setTimeout(() => { try{ sus.blindT > 0 || sus.blind(peak); }catch(e){} }, 0); }catch(e){}
  }
  if(lvl >= 1) toast(lvl >= 3 ? "👁 Backlash: your eyes fail you" : lvl === 2 ? "👁 Backlash: your vision blurs and your eyes lock" : "👁 Backlash: red haze in your eyes", "warn");
  if(lvl >= 1 || out.blind) save();
  return out;
}
function recoverAnim(){
  try{ const g = game(), pl = g && g.player; if(pl && !pl.dead && typeof pl.setState === "function"){ pl.setState("stunned"); pl.stunT = Math.max(num(pl.stunT, 0), .8); } }catch(e){}
}

/* ---------- HUD + screen effects ---------- */
const CSS = `#d2Hud{position:fixed;left:calc(12px + var(--safe-l,0px));bottom:calc(132px + var(--safe-b,0px));z-index:40;pointer-events:none;font:600 11px/1.2 system-ui,sans-serif;color:#f2f2f2;
background:rgba(20,20,24,.62);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:5px 8px;min-width:128px;backdrop-filter:blur(4px)}
#d2Hud .bar{height:5px;border-radius:3px;background:rgba(255,255,255,.12);margin:4px 0 2px;overflow:hidden}#d2Hud .bar i{display:block;height:100%;background:#e8e8e8;transition:width .2s}
#d2Hud[data-t="1"] .bar i{background:#e8c66a}#d2Hud[data-t="2"] .bar i{background:#d8433a}#d2Hud[data-t="3"] .bar i{background:#ff2a2a;animation:d2p .6s infinite alternate}
#d2Hud small{display:block;opacity:.75;font-weight:500}#d2Hud .ab{color:#9fe3b8}#d2Hud .ab.cd{color:#aaa}
@keyframes d2p{from{opacity:.55}to{opacity:1}}
#d2Fx{position:fixed;inset:0;pointer-events:none;z-index:39;opacity:0;transition:opacity .4s;background:radial-gradient(ellipse at center,rgba(150,0,0,0) 45%,rgba(150,0,10,.45) 100%)}
body.d2Tint #d2Fx{opacity:1}body.d2Crit #d2Fx{opacity:.6}
body.d2Blur canvas{filter:blur(1.6px) saturate(.8)}
@media (max-width:560px){#d2Hud{bottom:calc(170px + var(--safe-b,0px));min-width:110px;font-size:10px}}`;
function ensureDom(){
  if(!W.document || !document.body) return null;
  if(!document.getElementById("d2Css")){ const st = document.createElement("style"); st.id = "d2Css"; st.textContent = CSS; document.head.append(st); }
  if(!S.hud || !S.hud.isConnected){ S.hud = document.createElement("div"); S.hud.id = "d2Hud"; S.hud.setAttribute("aria-live", "off"); (document.getElementById("ui") || document.body).append(S.hud); }
  if(!S.fx || !S.fx.isConnected){ S.fx = document.createElement("div"); S.fx.id = "d2Fx"; (document.getElementById("ui") || document.body).append(S.fx); }
  return S.hud;
}
function setCls(c, on){ try{ document.body.classList.toggle(c, !!on); }catch(e){} }
let hudT = 0;
function hud(off){
  try{
    if(!W.document || !document.body) return;
    const p = profile(), g = game();
    if(off || !p || !g || bleachOn() || !owned(p).length){
      if(S.hud) S.hud.style.display = "none";
      setCls("d2Tint", 0); setCls("d2Blur", 0); setCls("d2Crit", 0); return;
    }
    const nowT = now(); if(nowT - hudT < 120) return; hudT = nowT;
    const el = ensureDom(); if(!el) return;
    const o = ocu(p), c = pairFor(p), ti = tierIdx(o.s);
    el.style.display = "";
    el.setAttribute("data-t", String(ti));
    const sn = sense(p, g);
    const ab = c && c.ability ? (abilityOn(p, c) ? `<span class="ab${abReady(c.sig) ? "" : " cd"}">${esc(c.ability.name)}${abReady(c.sig) ? "" : " ·"}</span>` : "") : "";
    el.innerHTML = `👁 ${esc(c ? c.name : "Eyes")} <small>${esc(CFG.tiers[ti][1])} ${Math.round(o.s)}%${o.lk > 0 ? " · locked " + Math.ceil(o.lk) + "s" : ""}</small>`
      + `<div class="bar"><i style="width:${Math.round(o.s)}%"></i></div>${ab ? "<small>" + ab + "</small>" : ""}`
      + (sn ? `<small>${sn.n ? sn.n + " foe" + (sn.n > 1 ? "s" : "") + " · " + sn.near + " m" + (sn.hp != null ? " · HP " + sn.hp + "%" : "") : "No foes within " + Math.round(sn.R) + " m"}</small>` : "");
    setCls("d2Tint", o.tn > 0 || o.bd > 0); setCls("d2Blur", o.bl > 0); setCls("d2Crit", ti >= 3 && !(o.tn > 0));
  }catch(e){}
}
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/* ---------- multiplayer ---------- */
/* extra peer fields (optional; old clients ignore them): oz = strain tier 0..3, ol = 1 while the eye-bleed streak shows */
export function vx(){
  try{ const p = profile(); if(!p || bleachOn()) return {}; const o = ocu(p), out = {}, ti = tierIdx(o.s); if(ti) out.oz = ti; if(o.bd > 0) out.ol = 1; return out; }catch(e){ return {}; }
}
function makeTear(model, head){
  if(typeof D.tear === "function"){ try{ const r = D.tear(head); if(r) return r; }catch(e){} }
  try{ const g = game(), sus = g && g.sus; if(sus && typeof sus.tear === "function"){ const f = { pl: { model }, tears: null }; sus.tear.call(f, true); return f.tears; } }catch(e){}
  return null;
}
export function remote(rp, v, dt){
  try{
    if(!rp || !rp.model) return;
    const head = rp.model.parts && rp.model.parts.head; if(!head) return;
    const want = !!(v && v.ol === 1) && !bleachOn();
    let r = S.remote.get(rp);
    if(want && !r){ r = makeTear(rp.model, head); if(r) S.remote.set(rp, r); }
    else if(!want && r){ for(const m of r) m.parent && m.parent.remove(m); S.remote.delete(rp); }
  }catch(e){}
}

/* ---------- save migration ---------- */
/* run on load: tidy profile.ocu; profile.eyeEq migration itself is up31's slEyeMig */
export function migrate(p){ try{ if(p && p.ocu !== undefined) ocu(p, true); }catch(e){} return p; }

/* ---------- boot ---------- */
function attach(){
  const g = game();
  if(g && g.scene && W.SL && W.SL.playing && !S.attached){
    S.attached = true; S.lastT = now();
    try{ const pl = g.player; S.lastHp = pl ? num(pl.hp, 0) : 0; S.cool = { ...(pl && pl.cool || {}) }; }catch(e){}
    if(W.requestAnimationFrame) requestAnimationFrame(tick);
    return;
  }
  setTimeout(attach, 1000);
}
export const api = { VER, OWNER12, EYES, NAMES, POWER, FAM, TIERS, TIER_MOD, SIGS, CFG, combo, allPairs, tierOf, sigOf, keyOf, pairFor, slotsFor, state, ocu, addStrain,
  tierIdx, tierName, abilityOn, discovered, forP, susOk, backlashRisk, m, jmod, stat, fx, susGate, castGate, dmgIn, step, release, vx, remote, migrate, sense, S };
try{ globalThis.__slJN && globalThis.__slJN.mod("dojutsu2", { SIGS, NAMES }); }catch(e){} export function boot(deps){
  try{
    D = deps || {};
    W.__SL2d2 = api;
    try{ W.SL && (W.SL.dojutsu2 = api); }catch(e){}
    if(W.document && W.setTimeout) setTimeout(attach, 500);
  }catch(e){}
  return api;
}
