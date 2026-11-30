// wm_data.js - Shinobi Legacy: Remastered, up104 "Weapon Mastery" data (pure data, no DOM / THREE).
// Every number that balances the system lives here, so tuning never touches wm.js. Original names and terms only.
// Shared by the client (wm.js / wm_ui.js) and, through up104/reapply.py, compiled into the worker's WM block
// (srv/worker.js) so the server checks the same costs, prerequisites and caps as the client.
export const SAVE_V = 1;

/* ------------------------------------------------------------------ ranks + XP curve */
export const RANKS = ["Beginner", "Apprentice", "Adept", "Skilled", "Expert", "Veteran", "Elite", "Master", "Grandmaster", "Transcendent"];
export const LV_PER_RANK = 10;                    // 10 ranks x 10 levels = mastery level 1..100
export const MAX_LV = RANKS.length * LV_PER_RANK; // 100
// XP needed to go from level L (1-based) to L+1. Grows ~6%/level: Beginner 1 takes minutes, Transcendent takes days.
export const xpNeed = L => Math.round(120 * Math.pow(1.06, L - 1) + 60 * (L - 1));
export const XP_TOTAL = (() => { let t = 0; for(let L = 1; L < MAX_LV; L++) t += xpNeed(L); return t; })();
// Weapon Skill Points: 1 at the start, +1 per mastery level gained, +1 per weapon challenge.
export const SP = { start: 1, perLevel: 1, perChallenge: 1 };

/* ------------------------------------------------------------------ XP sources + anti-abuse */
export const XP = {
  dmgRate: .06,         // XP per point of damage dealt with the weapon (counted up to the target's max HP)
  hitCap: 40,           // max XP from one hit
  kill: 15, killPerLvl: 1.5, killCap: 80,
  boss: 250,            // a boss defeated with this weapon equipped
  mission: 60,          // a mission completed with this weapon equipped
  combo: 4,             // a combo finisher (3rd light hit) that lands
  art: 3,               // a weapon art that lands
  pvpMul: 1.25, pvpPerFoeHour: 600,
  // anti-abuse
  perTargetMul: 1.5,    // one target pays at most 1.5 x its own max-HP worth of damage XP, then 10%
  afterTargetCap: .1,
  dummyMul: .35, dummyDaily: 500, dummyMaxRank: 2,    // training dummies: 35%, 500/day/category, nothing from Adept on
  idleSec: 45,          // no XP after 45 s with no input
  perMinute: 900,       // combat XP (damage, kills, combos, arts) per rolling minute per category
  bonusPer10Min: 2000,  // missions + bosses per rolling 10 minutes
};
export const CHALLENGES = [
  { id: "c1", name: "Practised Hand",   stat: "artHits", goal: 150,  desc: "Land 150 weapon-art hits" },
  { id: "c2", name: "Proven Edge",      stat: "kills",   goal: 120,  desc: "Defeat 120 foes" },
  { id: "c3", name: "Flowing Chain",    stat: "combos",  goal: 60,   desc: "Land 60 combo finishers" },
  { id: "c4", name: "Giant Feller",     stat: "bosses",  goal: 5,    desc: "Defeat 5 bosses" },
  { id: "c5", name: "Kindled Bond",     stat: "awakens", goal: 8,    desc: "Awaken the weapon 8 times" },
  { id: "c6", name: "Rival's Respect",  stat: "pvpHits", goal: 40,   desc: "Land 40 hits on other players in duels" },
  { id: "c7", name: "Battle-Worn",      stat: "kills",   goal: 600,  desc: "Defeat 600 foes" },
  { id: "c8", name: "Living Technique", stat: "artHits", goal: 1500, desc: "Land 1,500 weapon-art hits" },
];

/* ------------------------------------------------------------------ effect keys and their caps */
// Totals per category = tree nodes x ranks + milestone passives + weapon identity, then capped here.
// They multiply with the character Skill Tree (up86), whose own caps apply first; see README "Stacking".
export const EFFECTS = {
  dmg:     { label: "weapon damage",              cap: .30, pct: 1 },
  crit:    { label: "crit chance",                cap: .12, pct: 1 },
  critDmg: { label: "crit damage",                cap: .40, pct: 1 },
  atk:     { label: "attack speed",               cap: .18, pct: 1 },
  cdr:     { label: "art cooldowns",              cap: .30, pct: 1, neg: 1 },
  chak:    { label: "art chakra cost",            cap: .35, pct: 1, neg: 1 },
  res:     { label: "resonance gain",             cap: .60, pct: 1 },
  ls:      { label: "lifesteal",                  cap: .06, pct: 1 },
  armor:   { label: "damage reduction",           cap: .10, pct: 1 },
  stam:    { label: "stamina regen",              cap: .30, pct: 1 },
  spd:     { label: "move speed",                 cap: .10, pct: 1 },
  evade:   { label: "chance to slip a hit",       cap: .12, pct: 1 },
  exec:    { label: "damage to foes under 30% HP", cap: .30, pct: 1 },
  sunder:  { label: "art hits: foe takes more damage (5 s)", cap: .15, pct: 1 },
  bleed:   { label: "light hits bleed (per second)", cap: .04, pct: 1 },
  backstab:{ label: "damage from behind",         cap: .40, pct: 1 },
  parry:   { label: "counter window",             cap: .25, pct: 1 },
  areach:  { label: "art range",                  cap: .25, pct: 1 },
  apen:    { label: "art armour pierce",          cap: .40, pct: 1 },
  proj:    { label: "extra projectiles",          cap: 2 },
  combo:   { label: "combo finisher damage",      cap: .40, pct: 1 },
  regen:   { label: "chakra regen",               cap: .25, pct: 1 },
  homing:  { label: "projectile homing",          cap: .4, pct: 1 },
  knock:   { label: "art knockback",              cap: .5, pct: 1 },
  artArmor:{ label: "damage reduction during arts", cap: .15, pct: 1 },
  killcdr: { label: "kills refund art cooldown",  cap: .5, pct: 1 },
};
// The whole weapon-mastery damage factor (tree + resonance + sunder + identity) is clamped here, after everything.
export const DMG_CAP = { pve: 1.75, pvp: 1.15 };
// up103 Skill Tree (SLSkills with DATA.HIT_LIMITS) multiplies the same hit after weapon mastery, each with its own cap.
// With it present, weapon mastery's cap shrinks so the two together never pass STACK x (Kenjutsu and mastery overlap).
export const STACK = { pve: 3.0, pvp: 1.35 };
export const PVP_SCALE = .35;   // in duels every weapon-mastery bonus is scaled to 35% (then DMG_CAP.pvp)

/* ------------------------------------------------------------------ categories */
export const CATS = [
  { id: "katana", name: "Katana",               short: "Katana", col: "#5fb0ff", glow: "#9fd4ff", el: "Lightning",
    tag: "Fast single draws and counters. Punishes mistakes with clean, heavy cuts." },
  { id: "dual",   name: "Dual Blades",          short: "Dual",   col: "#3fe0c0", glow: "#9ff5e4", el: "Wind",
    tag: "Relentless pressure. Many small hits, combo extenders and slippery footwork." },
  { id: "scythe", name: "Scythe",               short: "Scythe", col: "#a070ff", glow: "#d0b8ff", el: "Shade",
    tag: "Wide reaping arcs that pull foes in, executions and life drawn from the harvest." },
  { id: "spear",  name: "Spear",                short: "Spear",  col: "#ff6a5a", glow: "#ffb0a6", el: "Flame",
    tag: "Reach and lines. Pierces armour, controls space and counters from range." },
  { id: "great",  name: "Greatsword",           short: "Great",  col: "#ffb040", glow: "#ffd9a0", el: "Stone",
    tag: "Slow, armoured swings that stun, shatter guards and split the ground." },
  { id: "dagger", name: "Daggers",              short: "Dagger", col: "#6fe07a", glow: "#b8f5be", el: "Venom",
    tag: "Blink behind, strike the back, bleed them out. Fragile but lethal." },
  { id: "staff",  name: "Staff",                short: "Staff",  col: "#ffe08a", glow: "#fff0c4", el: "Chakra",
    tag: "Crowd control, defence and chakra infusion. Keeps foes at the end of the pole." },
  { id: "proj",   name: "Kunai & Projectile",   short: "Kunai",  col: "#6af0ff", glow: "#b8f8ff", el: "Spark",
    tag: "Ranged volleys, ricochets and explosive tags. Fights from where nothing can touch you." },
];
export const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));

/* ------------------------------------------------------------------ weapon registry (data-driven, expandable) */
// id -> { cat, rarity?, ident? }. Unknown ids fall back to WORD rules on the id and the item name, so new weapons
// (later updates, up99's scythes and twin blades) join a category without code changes.
export const REGISTRY = {
  g3_katana: { cat: "katana" }, sw_ashreed: { cat: "katana" }, sw_tidecut: { cat: "katana" }, sw_emberfang: { cat: "katana" },
  sw_moonveil: { cat: "katana" }, sw_stormwake: { cat: "katana" },
  sw_hollowcrown: { cat: "katana", ident: "hollowcrown" },
  sw_kurogane: { cat: "katana", ident: "kurogane" }, sw_shinkai: { cat: "katana", ident: "shinkai" },
  g3_dkunai: { cat: "dual" }, dw_gravehook: { cat: "dual", ident: "gravehook" },
  sy_nightknell: { cat: "scythe", ident: "nightknell" }, sy_duskknell: { cat: "scythe", ident: "duskknell" },
  heavenspear: { cat: "spear", ident: "heavenspear" },
  venuzdor: { cat: "great", ident: "venuzdor" }, sw_cinderrift: { cat: "great", ident: "cinderrift" },
  g3_short: { cat: "dagger" },
  g3_staff: { cat: "staff" },
  g3_fkunai: { cat: "proj" },
};
export const SKIN_BASE = { ws_moonguard: "proj" };     // weapon skins keep their base weapon's category
export const WORDS = [
  [/scythe|reaper|knell|sickle|\bsy_/i, "scythe"], [/twin|dual|pair|\bdw_/i, "dual"], [/great|claymore|cleaver|zanbato|\bgs_/i, "great"],
  [/spear|lance|halberd|naginata|trident|pike/i, "spear"], [/staff|pole|\bbo\b|rod/i, "staff"],
  [/dagger|tanto|short|knife|stiletto/i, "dagger"], [/kunai|shuriken|senbon|throw/i, "proj"], [/katana|sword|blade|\bsw_|edge/i, "katana"],
];

/* ------------------------------------------------------------------ resonance */
export const RES = {
  name: "Resonance",
  stages: [
    { n: 1, name: "Initial Synchronization", rank: 1, chal: [],           dur: 10, dmg: .06, atk: .04 },
    { n: 2, name: "Awakening",               rank: 3, chal: ["c1"],       dur: 14, dmg: .10, atk: .07 },
    { n: 3, name: "Advanced Resonance",      rank: 5, chal: ["c4"],       dur: 18, dmg: .14, atk: .10 },
    { n: 4, name: "Perfect Resonance",       rank: 7, chal: ["c5", "c7"], dur: 24, dmg: .20, atk: .14 },
  ],
  max: 100, cooldown: 60,
  gain: { light: .5, art: 1.2, combo: 4, kill: 6, bossHitMul: 2, pvpMul: .5 },
  decayAfter: 8, decay: 2,
  specialMul4: 1.5,
};
// Per category: the awakening's name, look, its own passive (scaled by stage) and its stage-2 special art id.
export const AWAKEN = {
  katana: { name: "Moonlit Severance", aura: "ring",   extra: { crit: .02 },              infuse: "arc",    special: "kt_sp", trail: "#bfe6ff" },
  dual:   { name: "Twin Gale",         aura: "twin",   extra: { atk: .02 },               infuse: "shear",  special: "dw_sp", trail: "#c8fff3" },
  scythe: { name: "Hollow Eclipse",    aura: "wisps",  extra: { ls: .01 },                infuse: "drain",  special: "sc_sp", trail: "#e2d4ff" },
  spear:  { name: "Crimson Meridian",  aura: "spire",  extra: { areach: .06 },            infuse: "burn",   special: "sp_sp", trail: "#ffd0c8" },
  great:  { name: "Mountain Heart",    aura: "plates", extra: { armor: .03 },             infuse: "quake",  special: "gs_sp", trail: "#ffe6c0", stagger: 2 },
  dagger: { name: "Veilwalker",        aura: "smoke",  extra: { evade: .03, backstab: .1 }, infuse: "venom", special: "dg_sp", trail: "#d6ffd9" },
  staff:  { name: "Still Lotus",       aura: "lotus",  extra: { regen: .15 },             infuse: "pulse",  special: "st_sp", trail: "#fff6d8", barrier: .06 },
  proj:   { name: "Starfall Lattice",  aura: "orbit",  extra: { proj: .5 },               infuse: "split",  special: "pj_sp", trail: "#d8fcff" },
};

/* ------------------------------------------------------------------ weapon arts (abilities) */
// arch: cut | dash | spin | thrust | slam | leap | wave | throw | flurry | counter | blink | chain | buff | mark | line
// mult = x the light-attack base (8 x meleeMul); cd seconds; ck chakra; st stamina. Extra keys are per-archetype.
export const ARTS = {
  // ---- KATANA
  kt_qdraw:   { cat: "katana", name: "Quick Draw",       arch: "dash",   mult: 2.4, cd: 6,  ck: 10, dist: 6,  w: .9, pose: "draw" },
  kt_ldraw:   { cat: "katana", name: "Lightning Draw",   arch: "dash",   mult: 3.6, cd: 10, ck: 18, dist: 10, w: 1, stun: .4, critAdd: .25, pose: "draw", fx: "spark" },
  kt_pdraw:   { cat: "katana", name: "Phantom Draw",     arch: "dash",   mult: 3.2, cd: 14, ck: 24, dist: 9,  w: 1, echo: [.45, .7], pose: "draw", fx: "ghost" },
  kt_heavy:   { cat: "katana", name: "Heavy Slash",      arch: "cut",    mult: 3.2, cd: 7,  ck: 8, st: 12, range: 3, arc: .1, knock: 12, stun: .5, lunge: 3, pose: "over" },
  kt_cross:   { cat: "katana", name: "Cross Slash",      arch: "cut",    mult: 1.9, cd: 6,  ck: 10, range: 2.8, arc: .2, hits: 2, gap: .18, pose: "cross" },
  kt_pierce:  { cat: "katana", name: "Piercing Blade",   arch: "thrust", mult: 3.4, cd: 9,  ck: 14, len: 5, w: .7, apen: .3, lunge: 3, pose: "thrust" },
  kt_dance:   { cat: "katana", name: "Blade Dance",      arch: "spin",   mult: 1.2, cd: 14, ck: 22, r: 3.4, hits: 5, gap: .16, pose: "spin" },
  kt_parry:   { cat: "katana", name: "Blade Parry",      arch: "counter",mult: 3.0, cd: 8,  ck: 6, win: .6, range: 3, arc: .2, pose: "guard" },
  kt_phantom: { cat: "katana", name: "Phantom Blade",    arch: "wave",   mult: 2.8, cd: 9,  ck: 16, speed: 26, life: .55, r: .9, n: 1, pierce: 1, pose: "over" },
  kt_crescent:{ cat: "katana", name: "Crescent Slash",   arch: "wave",   mult: 2.2, cd: 12, ck: 22, speed: 22, life: .6, r: 1, n: 3, spread: .25, pierce: 1, pose: "sweep" },
  kt_shadow:  { cat: "katana", name: "Shadow Cutter",    arch: "line",   mult: 4.2, cd: 15, ck: 26, dist: 12, w: .9, pose: "draw", fx: "ghost" },
  kt_thousand:{ cat: "katana", name: "Thousand Cuts",    arch: "flurry", mult: .8,  cd: 22, ck: 34, at: 3, r: 3.5, hits: 12, dur: 1.2, pose: "flurry" },
  kt_final:   { cat: "katana", name: "Final Judgment",   arch: "line",   mult: 12,  cd: 40, ck: 50, charge: .8, dist: 9, w: 1.6, exec: .5, legendary: 1, pose: "draw", fx: "judg" },
  kt_sp:      { cat: "katana", name: "Severing Crescent",arch: "wave",   mult: 9,   cd: 0,  ck: 0, speed: 30, life: .7, r: 1.6, n: 1, pierce: 1, echo: [.3, .6], special: 1, pose: "over" },
  // ---- DUAL BLADES
  dw_twin:    { cat: "dual", name: "Twin Strike",        arch: "cut",    mult: 1.5, cd: 4,  ck: 6,  range: 2.6, arc: .2, hits: 2, gap: .08, pose: "cross" },
  dw_rapid:   { cat: "dual", name: "Rapid Cuts",         arch: "cut",    mult: .7,  cd: 8,  ck: 12, range: 2.6, arc: .3, hits: 6, gap: .09, pose: "flurry" },
  dw_rush:    { cat: "dual", name: "Blade Rush",         arch: "dash",   mult: 1.6, cd: 7,  ck: 10, dist: 7, w: 1.1, hits: 2, pose: "draw" },
  dw_spin:    { cat: "dual", name: "Spinning Blades",    arch: "spin",   mult: 1.1, cd: 9,  ck: 14, r: 3, hits: 4, gap: .12, pose: "spin" },
  dw_relent:  { cat: "dual", name: "Relentless Combo",   arch: "flurry", mult: .65, cd: 16, ck: 24, at: 2.2, r: 2.6, hits: 10, dur: 1.1, pose: "flurry" },
  dw_phantom: { cat: "dual", name: "Phantom Assault",    arch: "blink",  mult: 1.3, cd: 12, ck: 20, range: 10, hits: 3, gap: .1, pose: "cross", fx: "ghost" },
  dw_aerial:  { cat: "dual", name: "Aerial Blade Dance", arch: "leap",   mult: 1.6, cd: 14, ck: 22, dist: 4, r: 2.5, airHits: 5, airMult: .9, pose: "spin" },
  dw_cross:   { cat: "dual", name: "Crossed Execution",  arch: "cut",    mult: 4.4, cd: 12, ck: 18, range: 2.6, arc: .3, exec: .6, pose: "cross" },
  dw_storm:   { cat: "dual", name: "Steel Cyclone",      arch: "spin",   mult: .75, cd: 18, ck: 26, r: 3, hits: 8, gap: .1, move: 5, pose: "spin" },
  dw_awak:    { cat: "dual", name: "Twin Blade Awakening", arch: "buff", mult: 0, cd: 45, ck: 40, dur: 8, buff: { atk: .25, dmg: .15, echoLight: .35 }, legendary: 1, pose: "guard" },
  dw_sp:      { cat: "dual", name: "Tempest Rondo",      arch: "spin",   mult: 1.4, cd: 0,  ck: 0, r: 4, hits: 10, gap: .08, move: 4, special: 1, pose: "spin" },
  // ---- SCYTHE
  sc_reaper:  { cat: "scythe", name: "Reaper Slash",     arch: "cut",    mult: 2.6, cd: 6,  ck: 10, range: 3.6, arc: -.1, knock: -6, pose: "sweep" },
  sc_harvest: { cat: "scythe", name: "Soul Harvest",     arch: "spin",   mult: 1.8, cd: 14, ck: 20, r: 4, hits: 2, gap: .25, heal: .3, pose: "spin" },
  sc_spin:    { cat: "scythe", name: "Spinning Reap",    arch: "spin",   mult: 1.4, cd: 8,  ck: 12, r: 3.8, hits: 3, gap: .15, pose: "spin" },
  sc_sweep:   { cat: "scythe", name: "Crescent Sweep",   arch: "cut",    mult: 2.2, cd: 9,  ck: 14, range: 4.2, arc: -.5, launch: 4, pose: "sweep" },
  sc_grim:    { cat: "scythe", name: "Grim Execution",   arch: "cut",    mult: 5,   cd: 16, ck: 24, range: 3.2, arc: .3, exec: 1, pose: "over" },
  sc_glide:   { cat: "scythe", name: "Wraith Glide",     arch: "dash",   mult: 1.6, cd: 8,  ck: 12, dist: 8, w: 1.4, pose: "sweep", fx: "ghost" },
  sc_phantom: { cat: "scythe", name: "Phantom Reaper",   arch: "blink",  mult: 3.2, cd: 12, ck: 20, range: 10, hits: 1, knock: -8, pose: "sweep", fx: "ghost" },
  sc_spiral:  { cat: "scythe", name: "Death Spiral",     arch: "spin",   mult: 1.1, cd: 20, ck: 32, r: 5, hits: 6, gap: .2, knock: -8, pose: "spin" },
  sc_awak:    { cat: "scythe", name: "Reaper Awakening", arch: "buff",   mult: .06, cd: 50, ck: 45, dur: 10, buff: { ls: .05, dmg: .2, auraR: 3 }, legendary: 1, pose: "guard" },
  sc_sp:      { cat: "scythe", name: "Eclipse Harvest",  arch: "spin",   mult: 2.2, cd: 0,  ck: 0, r: 6, hits: 4, gap: .2, knock: -10, heal: .2, special: 1, pose: "spin" },
  // ---- SPEAR
  sp_thrust:  { cat: "spear", name: "Piercing Thrust",   arch: "thrust", mult: 2.8, cd: 5,  ck: 8,  len: 5, w: .6, apen: .25, lunge: 4, pose: "thrust" },
  sp_impale:  { cat: "spear", name: "Rapid Impale",      arch: "thrust", mult: .9,  cd: 9,  ck: 14, len: 4.5, w: .6, hits: 5, gap: .1, pose: "thrust" },
  sp_sweep:   { cat: "spear", name: "Spear Sweep",       arch: "cut",    mult: 2,   cd: 7,  ck: 10, range: 4, arc: -.4, knock: 10, pose: "sweep" },
  sp_vault:   { cat: "spear", name: "Vaulting Strike",   arch: "leap",   mult: 3.2, cd: 11, ck: 16, dist: 7, r: 2.8, launch: 5, pose: "over" },
  sp_brace:   { cat: "spear", name: "Brace Stance",      arch: "buff",   mult: 0,   cd: 16, ck: 10, dur: 4, buff: { armor: .25, noFlinch: 1 }, pose: "guard" },
  sp_cthrust: { cat: "spear", name: "Counter Thrust",    arch: "counter",mult: 3.6, cd: 8,  ck: 8, win: .5, range: 5, arc: .6, pose: "guard" },
  sp_lance:   { cat: "spear", name: "Phantom Lance",     arch: "wave",   mult: 3,   cd: 10, ck: 18, speed: 30, life: .5, r: .8, n: 1, pierce: 1, pose: "thrust", fx: "ghost" },
  sp_drag:    { cat: "spear", name: "Dragon Piercer",    arch: "line",   mult: 9,   cd: 40, ck: 50, charge: .5, dist: 12, w: 1.4, after: 3, legendary: 1, pose: "thrust", fx: "drag" },
  sp_sp:      { cat: "spear", name: "Skyfall Lance",     arch: "line",   mult: 8,   cd: 0,  ck: 0, dist: 12, w: 1.2, special: 1, pose: "thrust" },
  // ---- GREATSWORD
  gs_crush:   { cat: "great", name: "Crushing Blow",     arch: "cut",    mult: 4,   cd: 7,  ck: 6, st: 18, range: 3, arc: .1, stun: .6, knock: 14, armored: 1, pose: "over" },
  gs_impact:  { cat: "great", name: "Heavy Impact",      arch: "slam",   mult: 3.4, cd: 10, ck: 12, at: 2, r: 3, launch: 6, armored: 1, pose: "over" },
  gs_shatter: { cat: "great", name: "Armor Shatter",     arch: "cut",    mult: 3,   cd: 10, ck: 12, range: 3, arc: .2, sunder: .15, apen: .5, pose: "over" },
  gs_split:   { cat: "great", name: "Earth Splitter",    arch: "slam",   mult: 1.6, cd: 13, ck: 18, at: 1.5, r: 1.6, rings: 5, step: 1.6, pose: "over" },
  gs_stance:  { cat: "great", name: "Bulwark Stance",    arch: "counter",mult: 2.6, cd: 10, ck: 8, win: .8, range: 3, arc: -1, pose: "guard" },
  gs_unstop:  { cat: "great", name: "Unstoppable Swing", arch: "spin",   mult: 2.6, cd: 12, ck: 14, charge: .4, r: 3.6, hits: 2, gap: .2, move: 3, armored: 1, pose: "spin" },
  gs_rupture: { cat: "great", name: "Ground Rupture",    arch: "leap",   mult: 4,   cd: 16, ck: 22, dist: 5, r: 4, launch: 7, rings: 2, pose: "over" },
  gs_final:   { cat: "great", name: "Final Impact",      arch: "slam",   mult: 11,  cd: 45, ck: 55, charge: 1, at: 1.5, r: 6, launch: 8, stun: 1.2, legendary: 1, armored: 1, pose: "over", fx: "quake" },
  gs_sp:      { cat: "great", name: "Worldsplitter",     arch: "slam",   mult: 12,  cd: 0,  ck: 0, at: 2, r: 7, launch: 9, rings: 3, step: 2, special: 1, armored: 1, pose: "over" },
  // ---- DAGGERS
  dg_stab:    { cat: "dagger", name: "Quick Stab",       arch: "thrust", mult: 1.8, cd: 3,  ck: 4, len: 2.4, w: .6, hits: 2, gap: .07, pose: "thrust" },
  dg_back:    { cat: "dagger", name: "Backstab",         arch: "blink",  mult: 3.2, cd: 9,  ck: 14, range: 8, hits: 1, backstab: .6, pose: "thrust", fx: "smoke" },
  dg_silent:  { cat: "dagger", name: "Silent Assault",   arch: "dash",   mult: .7,  cd: 13, ck: 20, dist: 8, w: 1, after: 6, pose: "draw", fx: "smoke" },
  dg_shadow:  { cat: "dagger", name: "Shadow Step",      arch: "blink",  mult: 0,   cd: 7,  ck: 10, range: 10, hits: 0, buff: { evade: .3, nextCrit: 1, dur: 1.5 }, pose: "guard", fx: "smoke" },
  dg_bleed:   { cat: "dagger", name: "Bleeding Strike",  arch: "cut",    mult: 1.4, cd: 7,  ck: 10, range: 2.4, arc: .3, hits: 2, gap: .1, bleed: [.5, 5], pose: "cross" },
  dg_pexec:   { cat: "dagger", name: "Phantom Execution",arch: "chain",  mult: 2.2, cd: 18, ck: 30, range: 10, n: 4, exec: .5, pose: "thrust", fx: "ghost" },
  dg_mark:    { cat: "dagger", name: "Death Mark",       arch: "mark",   mult: 6,   cd: 30, ck: 30, range: 14, dur: 6, amp: .25, legendary: 1, pose: "guard" },
  dg_sp:      { cat: "dagger", name: "Hundred Shadows",  arch: "chain",  mult: 2.6, cd: 0,  ck: 0, range: 12, n: 6, special: 1, pose: "thrust", fx: "smoke" },
  // ---- STAFF
  st_sweep:   { cat: "staff", name: "Sweeping Strike",   arch: "cut",    mult: 2,   cd: 5,  ck: 6, range: 3.6, arc: -.5, launch: 3, pose: "sweep" },
  st_reach:   { cat: "staff", name: "Extended Reach",    arch: "thrust", mult: 2.6, cd: 7,  ck: 10, len: 6.5, w: .8, knock: 14, pose: "thrust" },
  st_dspin:   { cat: "staff", name: "Defensive Spin",    arch: "spin",   mult: .9,  cd: 9,  ck: 10, r: 3, hits: 4, gap: .12, buff: { evade: .3, dur: 2, deflect: 1 }, pose: "spin" },
  st_chakra:  { cat: "staff", name: "Chakra Staff",      arch: "buff",   mult: 0,   cd: 16, ck: 20, dur: 8, buff: { infuse: .4, regen: .5 }, pose: "guard", fx: "chakra" },
  st_vault:   { cat: "staff", name: "Vaulting Attack",   arch: "leap",   mult: 2.8, cd: 9,  ck: 12, dist: 6, r: 2.6, pose: "over" },
  st_ground:  { cat: "staff", name: "Ground Control",    arch: "slam",   mult: 1.6, cd: 14, ck: 18, at: 0, r: 4.5, stun: 1.2, pose: "over" },
  st_pillar:  { cat: "staff", name: "Heaven Pillar",     arch: "slam",   mult: 6,   cd: 35, ck: 40, at: 4, r: 3.5, rings: 3, step: 0, knock: -6, legendary: 1, pose: "over", fx: "chakra" },
  st_sp:      { cat: "staff", name: "Pillar of Stillness", arch: "slam", mult: 5,   cd: 0,  ck: 0, at: 0, r: 5, stun: 2, special: 1, pose: "over", fx: "chakra" },
  // ---- KUNAI & PROJECTILE
  pj_quick:   { cat: "proj", name: "Quick Throw",        arch: "throw",  mult: 1.8, cd: 2.5, ck: 3, n: 1, speed: 34, homing: .5, pose: "throw" },
  pj_double:  { cat: "proj", name: "Double Kunai",       arch: "throw",  mult: 1.5, cd: 4,  ck: 6, n: 2, spread: .12, speed: 32, pose: "throw" },
  pj_triple:  { cat: "proj", name: "Triple Shuriken",    arch: "throw",  mult: 1.3, cd: 6,  ck: 9, n: 3, spread: .22, speed: 30, star: 1, multi: 1, pose: "throw" },
  pj_ricochet:{ cat: "proj", name: "Ricochet Throw",     arch: "throw",  mult: 1.6, cd: 8,  ck: 12, n: 1, speed: 30, bounce: 3, pose: "throw" },
  pj_pierce:  { cat: "proj", name: "Piercing Projectile",arch: "throw",  mult: 2.6, cd: 7,  ck: 10, n: 1, speed: 40, pierce: 1, apen: .3, pose: "throw" },
  pj_explode: { cat: "proj", name: "Explosive Throw",    arch: "throw",  mult: 1.2, cd: 10, ck: 14, n: 1, speed: 26, blast: [3.2, 2.4], tag: 1, pose: "throw" },
  pj_barrage: { cat: "proj", name: "Phantom Barrage",    arch: "throw",  mult: .9,  cd: 30, ck: 36, n: 3, spread: .3, speed: 32, homing: .6, volleys: 6, vgap: .2, multi: 1, legendary: 1, pose: "throw", fx: "ghost" },
  pj_sp:      { cat: "proj", name: "Meteor Lattice",     arch: "throw",  mult: .9,  cd: 0,  ck: 0, n: 4, spread: .4, speed: 30, homing: .7, volleys: 8, vgap: .15, special: 1, pose: "throw" },
};

/* ------------------------------------------------------------------ trees */
// Node: id, n name, k kind (root|art|pass|mod|ult|cap), c cost per rank, m max ranks, req [ids] (all needed),
// rk min mastery rank (0 Beginner .. 9 Transcendent), b branch, r row, fx per rank (passives), art (art id),
// mod {art, key: per-rank add} (modifiers of an art). Positions are computed from b/r by layout().
function T(cat, branches, nodes){ return { cat, branches, nodes: nodes.map(a => ({ id: a[0], n: a[1], k: a[2], c: a[3], m: a[4], req: a[5], rk: a[6], b: a[7], r: a[8], x: a[9] || {} })) }; }
// x: { art } | { fx:{} } | { mod:{art|arts, ...} } | { d: "desc" }
export const TREES = {
  katana: T("katana", ["Quick Draw", "Blade Mastery", "Counter Mastery", "Advanced", "Edge Discipline"], [
    ["kt_root", "Way of the Edge", "root", 1, 1, [], 0, -1, 0, { fx: { dmg: .03 } }],
    ["kt_qdraw", "Quick Draw", "art", 2, 1, ["kt_root"], 0, 0, 1, { art: "kt_qdraw" }],
    ["kt_isheathe", "Instant Sheathe", "pass", 2, 2, ["kt_qdraw"], 1, 0, 2, { fx: { sheathe: .1 }, d: "After any art, +{sheathe} move speed and next light hit damage for 2 s." }],
    ["kt_ldraw", "Lightning Draw", "art", 3, 1, ["kt_qdraw"], 2, 0, 3, { art: "kt_ldraw" }],
    ["kt_fdraw", "Flash Draw", "mod", 3, 2, ["kt_ldraw"], 3, 0, 4, { mod: { arts: ["kt_qdraw", "kt_ldraw", "kt_pdraw"], cdr: .15, critAdd: .1 } }],
    ["kt_pdraw", "Phantom Draw", "art", 4, 1, ["kt_fdraw"], 4, 0, 5, { art: "kt_pdraw" }],
    ["kt_heavy", "Heavy Slash", "art", 2, 1, ["kt_root"], 0, 1, 1, { art: "kt_heavy" }],
    ["kt_cross", "Cross Slash", "art", 3, 1, ["kt_heavy"], 1, 1, 2, { art: "kt_cross" }],
    ["kt_armor", "Armor Breaker", "pass", 2, 3, ["kt_heavy"], 2, 1, 3, { fx: { sunder: .04 } }],
    ["kt_pierce", "Piercing Blade", "art", 3, 1, ["kt_cross"], 2, 1, 4, { art: "kt_pierce" }],
    ["kt_dance", "Blade Dance", "art", 4, 1, ["kt_pierce"], 3, 1, 5, { art: "kt_dance" }],
    ["kt_parry", "Blade Parry", "art", 2, 1, ["kt_root"], 1, 2, 1, { art: "kt_parry" }],
    ["kt_deflect", "Deflection", "pass", 2, 3, ["kt_parry"], 2, 2, 2, { fx: { evade: .03 } }],
    ["kt_pcounter", "Perfect Counter", "mod", 3, 2, ["kt_parry"], 2, 2, 3, { mod: { arts: ["kt_parry"], win: .1, mult: .25 } }],
    ["kt_cslash", "Counter Slash", "mod", 3, 1, ["kt_pcounter"], 3, 2, 4, { mod: { arts: ["kt_parry"], wide: 1 }, d: "Blade Parry's riposte cuts all around you." }],
    ["kt_riposte", "Riposte Mastery", "pass", 3, 1, ["kt_cslash"], 4, 2, 5, { fx: { riposte: 1 }, d: "A successful counter restores 15 stamina and takes 2 s off your other arts." }],
    ["kt_phantom", "Phantom Blade", "art", 3, 1, ["kt_dance"], 4, 3, 5, { art: "kt_phantom" }],
    ["kt_crescent", "Crescent Slash", "art", 3, 1, ["kt_phantom"], 5, 3, 6, { art: "kt_crescent" }],
    ["kt_shadow", "Shadow Cutter", "art", 4, 1, ["kt_crescent"], 6, 3, 7, { art: "kt_shadow" }],
    ["kt_thousand", "Thousand Cuts", "art", 5, 1, ["kt_shadow"], 7, 3, 8, { art: "kt_thousand" }],
    ["kt_final", "Final Judgment", "ult", 7, 1, ["kt_thousand", "kt_pdraw"], 8, 3, 9, { art: "kt_final" }],
    ["kt_keen", "Keen Edge", "pass", 2, 3, ["kt_root"], 0, 4, 1, { fx: { dmg: .03 } }],
    ["kt_rhythm", "Steel Rhythm", "pass", 2, 2, ["kt_keen"], 2, 4, 2, { fx: { combo: .1, res: .08 } }],
    ["kt_focus", "Iaido Focus", "pass", 3, 2, ["kt_rhythm"], 3, 4, 3, { fx: { chak: .08, cdr: .04 } }],
    ["kt_saint", "Swordsaint's Patience", "cap", 6, 1, ["kt_final", "kt_focus"], 9, 4, 10, { fx: { crit: .05, critDmg: .15 } }],
  ]),
  dual: T("dual", ["Rapid Assault", "Combo Mastery", "Evasion", "Critical Strikes", "Advanced Dual Wielding"], [
    ["dw_root", "Twin Discipline", "root", 1, 1, [], 0, -1, 0, { fx: { atk: .03 } }],
    ["dw_twin", "Twin Strike", "art", 2, 1, ["dw_root"], 0, 0, 1, { art: "dw_twin" }],
    ["dw_tempo", "Blade Tempo", "pass", 2, 3, ["dw_twin"], 1, 0, 2, { fx: { atk: .03 } }],
    ["dw_rapid", "Rapid Cuts", "art", 3, 1, ["dw_tempo"], 2, 0, 3, { art: "dw_rapid" }],
    ["dw_rush", "Blade Rush", "art", 3, 1, ["dw_rapid"], 3, 0, 4, { art: "dw_rush" }],
    ["dw_spin", "Spinning Blades", "art", 2, 1, ["dw_root"], 1, 1, 1, { art: "dw_spin" }],
    ["dw_chain", "Chain Momentum", "pass", 2, 3, ["dw_spin"], 2, 1, 2, { fx: { combo: .1 } }],
    ["dw_flow", "Unbroken Flow", "mod", 3, 2, ["dw_chain"], 3, 1, 3, { mod: { arts: ["dw_rapid", "dw_spin"], hits: 1 } }],
    ["dw_relent", "Relentless Combo", "art", 4, 1, ["dw_flow"], 4, 1, 4, { art: "dw_relent" }],
    ["dw_sidestep", "Sidestep Reflex", "pass", 2, 3, ["dw_root"], 1, 2, 1, { fx: { evade: .03 } }],
    ["dw_ghost", "Ghost Footwork", "pass", 2, 2, ["dw_sidestep"], 2, 2, 2, { fx: { spd: .04 } }],
    ["dw_phantom", "Phantom Assault", "art", 3, 1, ["dw_ghost"], 3, 2, 3, { art: "dw_phantom" }],
    ["dw_feint", "Feint Step", "pass", 2, 2, ["dw_phantom"], 4, 2, 4, { fx: { res: .1 } }],
    ["dw_aerial", "Aerial Blade Dance", "art", 4, 1, ["dw_feint"], 5, 2, 5, { art: "dw_aerial" }],
    ["dw_vital", "Vital Seeker", "pass", 2, 3, ["dw_root"], 1, 3, 1, { fx: { crit: .02 } }],
    ["dw_bleed", "Twin Lacerations", "pass", 2, 2, ["dw_vital"], 2, 3, 2, { fx: { bleed: .01 } }],
    ["dw_cross", "Crossed Execution", "art", 3, 1, ["dw_bleed"], 3, 3, 3, { art: "dw_cross" }],
    ["dw_sever", "Severing Instinct", "pass", 3, 2, ["dw_cross"], 4, 3, 4, { fx: { critDmg: .1 } }],
    ["dw_mirror", "Mirror Edge", "mod", 3, 1, ["dw_twin", "dw_relent"], 5, 4, 5, { mod: { arts: ["dw_twin"], echo: [.3, .6] }, d: "Twin Strike repeats as a mirrored echo." }],
    ["dw_storm", "Steel Cyclone", "art", 4, 1, ["dw_mirror"], 6, 4, 6, { art: "dw_storm" }],
    ["dw_awak", "Twin Blade Awakening", "ult", 7, 1, ["dw_storm", "dw_aerial"], 8, 4, 7, { art: "dw_awak" }],
    ["dw_master", "Twin Sovereign", "cap", 6, 1, ["dw_awak", "dw_sever"], 9, 4, 8, { fx: { crit: .03, atk: .04 } }],
  ]),
  scythe: T("scythe", ["Reaping Techniques", "Wide Attacks", "Execution", "Mobility", "Advanced Scythe Mastery"], [
    ["sc_root", "Reaper's Grip", "root", 1, 1, [], 0, -1, 0, { fx: { areach: .05 } }],
    ["sc_reaper", "Reaper Slash", "art", 2, 1, ["sc_root"], 0, 0, 1, { art: "sc_reaper" }],
    ["sc_thirst", "Crimson Thirst", "pass", 2, 3, ["sc_reaper"], 1, 0, 2, { fx: { ls: .01 } }],
    ["sc_hollow", "Hollow Whisper", "pass", 2, 2, ["sc_thirst"], 2, 0, 3, { fx: { res: .08 } }],
    ["sc_harvest", "Soul Harvest", "art", 3, 1, ["sc_hollow"], 3, 0, 4, { art: "sc_harvest" }],
    ["sc_spin", "Spinning Reap", "art", 2, 1, ["sc_root"], 1, 1, 1, { art: "sc_spin" }],
    ["sc_wide", "Widening Arc", "pass", 2, 3, ["sc_spin"], 2, 1, 2, { fx: { areach: .05 } }],
    ["sc_sweep", "Crescent Sweep", "art", 3, 1, ["sc_wide"], 2, 1, 3, { art: "sc_sweep" }],
    ["sc_orbit", "Orbit of Ruin", "mod", 3, 2, ["sc_sweep"], 3, 1, 4, { mod: { arts: ["sc_spin"], hits: 1 } }],
    ["sc_mark", "Reaper's Mark", "pass", 2, 3, ["sc_root"], 1, 2, 1, { fx: { exec: .05 } }],
    ["sc_grim", "Grim Execution", "art", 3, 1, ["sc_mark"], 3, 2, 2, { art: "sc_grim" }],
    ["sc_toll", "Last Toll", "pass", 3, 1, ["sc_grim"], 4, 2, 3, { fx: { killcdr: .4 } }],
    ["sc_dread", "Dread Presence", "pass", 2, 2, ["sc_toll"], 4, 2, 4, { fx: { sunder: .04 } }],
    ["sc_glide", "Wraith Glide", "art", 2, 1, ["sc_root"], 1, 3, 1, { art: "sc_glide" }],
    ["sc_veil", "Veil Stride", "pass", 2, 2, ["sc_glide"], 2, 3, 2, { fx: { spd: .04 } }],
    ["sc_drift", "Shade Drift", "pass", 2, 2, ["sc_veil"], 3, 3, 3, { fx: { evade: .03 } }],
    ["sc_phantom", "Phantom Reaper", "art", 4, 1, ["sc_drift"], 5, 3, 4, { art: "sc_phantom" }],
    ["sc_eclipse", "Eclipse Edge", "mod", 3, 2, ["sc_reaper", "sc_orbit"], 5, 4, 5, { mod: { arts: ["sc_reaper", "sc_sweep"], mult: .25 } }],
    ["sc_spiral", "Death Spiral", "art", 4, 1, ["sc_eclipse"], 6, 4, 6, { art: "sc_spiral" }],
    ["sc_awak", "Reaper Awakening", "ult", 7, 1, ["sc_spiral", "sc_dread"], 8, 4, 7, { art: "sc_awak" }],
    ["sc_master", "Ferryman's Sovereignty", "cap", 6, 1, ["sc_awak", "sc_phantom", "sc_harvest"], 9, 4, 8, { fx: { dmg: .04, res: .15 } }],
  ]),
  spear: T("spear", ["Piercing Attacks", "Reach Mastery", "Defensive Techniques", "Counterattacks", "Advanced"], [
    ["sp_root", "Line of the Spear", "root", 1, 1, [], 0, -1, 0, { fx: { areach: .05 } }],
    ["sp_thrust", "Piercing Thrust", "art", 2, 1, ["sp_root"], 0, 0, 1, { art: "sp_thrust" }],
    ["sp_tip", "Honed Tip", "pass", 2, 3, ["sp_thrust"], 1, 0, 2, { fx: { dmg: .03 } }],
    ["sp_pen", "Armor Seam", "pass", 2, 2, ["sp_tip"], 2, 0, 3, { fx: { apen: .1 } }],
    ["sp_impale", "Rapid Impale", "art", 3, 1, ["sp_pen"], 3, 0, 4, { art: "sp_impale" }],
    ["sp_sweep", "Spear Sweep", "art", 2, 1, ["sp_root"], 1, 1, 1, { art: "sp_sweep" }],
    ["sp_long", "Long Reach", "pass", 2, 3, ["sp_sweep"], 2, 1, 2, { fx: { areach: .05 } }],
    ["sp_vault", "Vaulting Strike", "art", 3, 1, ["sp_long"], 3, 1, 3, { art: "sp_vault" }],
    ["sp_space", "Spacing", "pass", 2, 2, ["sp_vault"], 3, 1, 4, { fx: { spd: .03 } }],
    ["sp_wall", "Spear Wall", "pass", 2, 3, ["sp_root"], 1, 2, 1, { fx: { armor: .02 } }],
    ["sp_brace", "Brace Stance", "art", 2, 1, ["sp_wall"], 2, 2, 2, { art: "sp_brace" }],
    ["sp_keep", "Keep Distance", "pass", 2, 2, ["sp_brace"], 3, 2, 3, { fx: { knock: .25 } }],
    ["sp_guard", "Sentinel's Guard", "pass", 2, 2, ["sp_keep"], 4, 2, 4, { fx: { evade: .02 } }],
    ["sp_cthrust", "Counter Thrust", "art", 2, 1, ["sp_root"], 2, 3, 1, { art: "sp_cthrust" }],
    ["sp_vigil", "Vigilant Tip", "pass", 2, 2, ["sp_cthrust"], 3, 3, 2, { fx: { parry: .05 } }],
    ["sp_punish", "Punishing Line", "mod", 3, 2, ["sp_vigil"], 4, 3, 3, { mod: { arts: ["sp_cthrust"], mult: .3, win: .08 } }],
    ["sp_repel", "Repel", "pass", 3, 1, ["sp_punish"], 5, 3, 4, { fx: { cstun: .6 }, d: "Counters stun the attacker for 0.6 s." }],
    ["sp_lance", "Phantom Lance", "art", 3, 1, ["sp_impale"], 5, 4, 5, { art: "sp_lance" }],
    ["sp_heaven", "Heavenward Arc", "mod", 3, 2, ["sp_lance", "sp_space"], 6, 4, 6, { mod: { arts: ["sp_vault"], mult: .3, r: .4 } }],
    ["sp_drag", "Dragon Piercer", "ult", 7, 1, ["sp_heaven", "sp_repel"], 8, 4, 7, { art: "sp_drag" }],
    ["sp_master", "Unbroken Line", "cap", 6, 1, ["sp_drag", "sp_guard"], 9, 4, 8, { fx: { dmg: .04, areach: .05 } }],
  ]),
  great: T("great", ["Heavy Strikes", "Armor Breaking", "Defensive Stance", "Charge Attacks", "Ultimate"], [
    ["gs_root", "Weight of Iron", "root", 1, 1, [], 0, -1, 0, { fx: { dmg: .03 } }],
    ["gs_crush", "Crushing Blow", "art", 2, 1, ["gs_root"], 0, 0, 1, { art: "gs_crush" }],
    ["gs_mass", "Iron Mass", "pass", 2, 3, ["gs_crush"], 1, 0, 2, { fx: { dmg: .03 } }],
    ["gs_impact", "Heavy Impact", "art", 3, 1, ["gs_mass"], 2, 0, 3, { art: "gs_impact" }],
    ["gs_follow", "Follow-Through", "pass", 2, 2, ["gs_impact"], 3, 0, 4, { fx: { combo: .12 } }],
    ["gs_reckless", "Reckless Arc", "pass", 2, 2, ["gs_follow"], 4, 0, 5, { fx: { exec: .05 } }],
    ["gs_shatter", "Armor Shatter", "art", 2, 1, ["gs_root"], 1, 1, 1, { art: "gs_shatter" }],
    ["gs_rend", "Rending Weight", "pass", 2, 3, ["gs_shatter"], 2, 1, 2, { fx: { sunder: .03 } }],
    ["gs_split", "Earth Splitter", "art", 3, 1, ["gs_rend"], 3, 1, 3, { art: "gs_split" }],
    ["gs_crack", "Fault Lines", "mod", 3, 2, ["gs_split"], 4, 1, 4, { mod: { arts: ["gs_split"], rings: 1 } }],
    ["gs_stance", "Bulwark Stance", "art", 2, 1, ["gs_root"], 1, 2, 1, { art: "gs_stance" }],
    ["gs_iron", "Iron Hide", "pass", 2, 3, ["gs_stance"], 2, 2, 2, { fx: { armor: .02 } }],
    ["gs_steady", "Unshaken", "pass", 3, 1, ["gs_iron"], 3, 2, 3, { fx: { artArmor: .1 } }],
    ["gs_endure", "Endurance", "pass", 2, 2, ["gs_steady"], 4, 2, 4, { fx: { stam: .08 } }],
    ["gs_unstop", "Unstoppable Swing", "art", 3, 1, ["gs_root"], 2, 3, 1, { art: "gs_unstop" }],
    ["gs_momentum", "Momentum", "pass", 2, 2, ["gs_unstop"], 3, 3, 2, { fx: { atk: .03 } }],
    ["gs_rupture", "Ground Rupture", "art", 3, 1, ["gs_momentum"], 4, 3, 3, { art: "gs_rupture" }],
    ["gs_charge", "Gathered Force", "mod", 3, 2, ["gs_rupture"], 5, 3, 4, { mod: { arts: ["gs_unstop", "gs_rupture"], mult: .2 } }],
    ["gs_titan", "Titan's Grip", "pass", 3, 2, ["gs_crack", "gs_charge"], 6, 4, 5, { fx: { critDmg: .12 } }],
    ["gs_final", "Final Impact", "ult", 7, 1, ["gs_titan", "gs_endure"], 8, 4, 6, { art: "gs_final" }],
    ["gs_after", "Aftershock", "mod", 3, 1, ["gs_final"], 8, 4, 7, { mod: { arts: ["gs_final"], rings: 3, step: 2 } }],
    ["gs_master", "Mountain Breaker", "cap", 6, 1, ["gs_after", "gs_reckless"], 9, 4, 8, { fx: { dmg: .05, armor: .02 } }],
  ]),
  dagger: T("dagger", ["Assassination", "Speed", "Evasion", "Critical Damage", "Advanced Assassination"], [
    ["dg_root", "Quiet Hands", "root", 1, 1, [], 0, -1, 0, { fx: { atk: .03 } }],
    ["dg_stab", "Quick Stab", "art", 2, 1, ["dg_root"], 0, 0, 1, { art: "dg_stab" }],
    ["dg_lethal", "Lethal Intent", "pass", 2, 3, ["dg_stab"], 1, 0, 2, { fx: { backstab: .08 } }],
    ["dg_back", "Backstab", "art", 3, 1, ["dg_lethal"], 2, 0, 3, { art: "dg_back" }],
    ["dg_throat", "Opportunist", "pass", 2, 2, ["dg_back"], 3, 0, 4, { fx: { exec: .05 } }],
    ["dg_swift", "Swift Blades", "pass", 2, 3, ["dg_root"], 1, 1, 1, { fx: { atk: .03 } }],
    ["dg_quick", "Quickstep", "pass", 2, 2, ["dg_swift"], 2, 1, 2, { fx: { spd: .04 } }],
    ["dg_silent", "Silent Assault", "art", 3, 1, ["dg_quick"], 3, 1, 3, { art: "dg_silent" }],
    ["dg_flow", "Silent Flow", "mod", 3, 2, ["dg_silent"], 4, 1, 4, { mod: { arts: ["dg_silent"], cdr: .15 } }],
    ["dg_shadow", "Shadow Step", "art", 2, 1, ["dg_root"], 1, 2, 1, { art: "dg_shadow" }],
    ["dg_slip", "Slip Away", "pass", 2, 3, ["dg_shadow"], 2, 2, 2, { fx: { evade: .03 } }],
    ["dg_smoke", "Smoke Veil", "pass", 3, 1, ["dg_slip"], 3, 2, 3, { fx: { smoke: 1 }, d: "Shadow Step leaves smoke that stuns foes around where you left for 0.4 s." }],
    ["dg_light", "Featherweight", "pass", 2, 2, ["dg_smoke"], 4, 2, 4, { fx: { stam: .1 } }],
    ["dg_bleed", "Bleeding Strike", "art", 2, 1, ["dg_root"], 1, 3, 1, { art: "dg_bleed" }],
    ["dg_vein", "Open Veins", "pass", 2, 2, ["dg_bleed"], 2, 3, 2, { fx: { bleed: .01 } }],
    ["dg_pin", "Pinpoint", "pass", 2, 3, ["dg_vein"], 3, 3, 3, { fx: { crit: .02 } }],
    ["dg_toxin", "Lingering Toxin", "mod", 2, 2, ["dg_pin"], 4, 3, 4, { mod: { arts: ["dg_bleed"], bleedT: 2 } }],
    ["dg_savage", "Savage Edge", "pass", 3, 2, ["dg_toxin"], 5, 3, 5, { fx: { critDmg: .12 } }],
    ["dg_pexec", "Phantom Execution", "art", 4, 1, ["dg_throat", "dg_flow"], 5, 4, 5, { art: "dg_pexec" }],
    ["dg_mark", "Death Mark", "ult", 7, 1, ["dg_pexec", "dg_light"], 8, 4, 6, { art: "dg_mark" }],
    ["dg_twinmark", "Second Mark", "mod", 3, 1, ["dg_mark"], 8, 4, 7, { mod: { arts: ["dg_mark"], spread: 1 }, d: "Death Mark also brands the nearest other foe." }],
    ["dg_master", "Unseen Sovereign", "cap", 6, 1, ["dg_twinmark", "dg_savage"], 9, 4, 8, { fx: { crit: .03, backstab: .1 } }],
  ]),
  staff: T("staff", ["Range Mastery", "Defensive Control", "Chakra Infusion", "Combo Techniques", "Advanced"], [
    ["st_root", "Wayfarer's Balance", "root", 1, 1, [], 0, -1, 0, { fx: { stam: .05 } }],
    ["st_sweep", "Sweeping Strike", "art", 2, 1, ["st_root"], 0, 0, 1, { art: "st_sweep" }],
    ["st_long", "Long Pole", "pass", 2, 3, ["st_sweep"], 1, 0, 2, { fx: { areach: .05 } }],
    ["st_reach", "Extended Reach", "art", 3, 1, ["st_long"], 2, 0, 3, { art: "st_reach" }],
    ["st_wide", "Wide Sweep", "mod", 2, 2, ["st_reach"], 3, 0, 4, { mod: { arts: ["st_sweep"], range: .4, mult: .2 } }],
    ["st_dspin", "Defensive Spin", "art", 2, 1, ["st_root"], 1, 1, 1, { art: "st_dspin" }],
    ["st_ward", "Warding Circle", "pass", 2, 3, ["st_dspin"], 2, 1, 2, { fx: { armor: .02 } }],
    ["st_turn", "Turning Pole", "pass", 2, 2, ["st_ward"], 3, 1, 3, { fx: { evade: .03 } }],
    ["st_whirl", "Whirling Guard", "mod", 2, 1, ["st_turn"], 4, 1, 4, { mod: { arts: ["st_dspin"], hits: 1 } }],
    ["st_chakra", "Chakra Staff", "art", 3, 1, ["st_root"], 2, 2, 1, { art: "st_chakra" }],
    ["st_flow", "Chakra Flow", "pass", 2, 3, ["st_chakra"], 2, 2, 2, { fx: { chak: .06 } }],
    ["st_burst", "Resonant Pulse", "pass", 2, 2, ["st_flow"], 3, 2, 3, { fx: { res: .1 } }],
    ["st_well", "Inner Well", "pass", 2, 2, ["st_burst"], 4, 2, 4, { fx: { regen: .06 } }],
    ["st_vault", "Vaulting Attack", "art", 2, 1, ["st_root"], 1, 3, 1, { art: "st_vault" }],
    ["st_rhythm", "Pole Rhythm", "pass", 2, 3, ["st_vault"], 2, 3, 2, { fx: { combo: .1 } }],
    ["st_ground", "Ground Control", "art", 3, 1, ["st_rhythm"], 3, 3, 3, { art: "st_ground" }],
    ["st_tremor", "Tremor", "mod", 2, 2, ["st_ground"], 4, 3, 4, { mod: { arts: ["st_ground"], stun: .3, r: .5 } }],
    ["st_tap", "Pressure Tap", "pass", 2, 1, ["st_wide", "st_whirl"], 5, 4, 5, { fx: { crit: .03 } }],
    ["st_monk", "Monk's Patience", "pass", 3, 2, ["st_tap", "st_well"], 6, 4, 6, { fx: { dmg: .03, cdr: .03 } }],
    ["st_pillar", "Heaven Pillar", "ult", 7, 1, ["st_monk", "st_tremor"], 8, 4, 7, { art: "st_pillar" }],
    ["st_master", "Still Mountain", "cap", 6, 1, ["st_pillar"], 9, 4, 8, { fx: { armor: .03, cdr: .05 } }],
  ]),
  proj: T("proj", ["Throwing Accuracy", "Rapid Throwing", "Multi-Projectile", "Penetration", "Advanced"], [
    ["pj_root", "Steady Hand", "root", 1, 1, [], 0, -1, 0, { fx: { crit: .02 } }],
    ["pj_quick", "Quick Throw", "art", 2, 1, ["pj_root"], 0, 0, 1, { art: "pj_quick" }],
    ["pj_aim", "True Aim", "pass", 2, 3, ["pj_quick"], 1, 0, 2, { fx: { crit: .02 } }],
    ["pj_home", "Seeker's Eye", "pass", 2, 2, ["pj_aim"], 2, 0, 3, { fx: { homing: .2 } }],
    ["pj_vital", "Vital Shot", "pass", 2, 2, ["pj_home"], 3, 0, 4, { fx: { critDmg: .1 } }],
    ["pj_double", "Double Kunai", "art", 2, 1, ["pj_root"], 1, 1, 1, { art: "pj_double" }],
    ["pj_snap", "Snap Release", "pass", 2, 3, ["pj_double"], 2, 1, 2, { fx: { cdr: .04 } }],
    ["pj_flick", "Quick Wrist", "pass", 2, 2, ["pj_snap"], 3, 1, 3, { fx: { atk: .03 } }],
    ["pj_relay", "Relay Throw", "mod", 3, 1, ["pj_flick"], 4, 1, 4, { mod: { arts: ["pj_double"], echo: [.25, .6] } }],
    ["pj_triple", "Triple Shuriken", "art", 3, 1, ["pj_root"], 2, 2, 1, { art: "pj_triple" }],
    ["pj_fan", "Fan Spread", "pass", 3, 2, ["pj_triple"], 3, 2, 2, { fx: { proj: 1 } }],
    ["pj_ricochet", "Ricochet Throw", "art", 3, 1, ["pj_fan"], 3, 2, 3, { art: "pj_ricochet" }],
    ["pj_bank", "Bank Shot", "mod", 2, 2, ["pj_ricochet"], 4, 2, 4, { mod: { arts: ["pj_ricochet"], bounce: 1 } }],
    ["pj_pierce", "Piercing Projectile", "art", 3, 1, ["pj_root"], 2, 3, 1, { art: "pj_pierce" }],
    ["pj_drill", "Drill Point", "pass", 2, 2, ["pj_pierce"], 3, 3, 2, { fx: { apen: .1 } }],
    ["pj_explode", "Explosive Throw", "art", 3, 1, ["pj_drill"], 4, 3, 3, { art: "pj_explode" }],
    ["pj_payload", "Heavier Payload", "mod", 3, 2, ["pj_explode"], 5, 3, 4, { mod: { arts: ["pj_explode"], blastR: .5, mult: .25 } }],
    ["pj_storm", "Storm of Steel", "pass", 3, 2, ["pj_vital", "pj_relay"], 5, 4, 5, { fx: { dmg: .03 } }],
    ["pj_barrage", "Phantom Barrage", "ult", 7, 1, ["pj_storm", "pj_bank", "pj_payload"], 8, 4, 6, { art: "pj_barrage" }],
    ["pj_master", "Thousand-Point Sky", "cap", 6, 1, ["pj_barrage"], 9, 4, 7, { fx: { dmg: .04, proj: 1 } }],
  ]),
};

/* ------------------------------------------------------------------ weapon identities (rare / special weapons) */
// Each adds: a unique passive (always on while that weapon is equipped), a Signature branch of nodes that only work
// with that weapon (bought with the category's SP), an awakening colour + aura variant, and for the two mythical
// swords an optional "trait" (personality): murmured lines and one gameplay quirk. Lines are off unless the player
// turns on "Weapon whispers"; the quirk always applies.
export const IDENT = {
  kurogane: { name: "Kurogane, the Ember That Remembers", rarity: "mythical", col: "#ff7a3a", aura: "embers",
    passive: { name: "Smouldering Grudge", fx: { grudge: .12 }, d: "+12% damage to the last foe that hurt you." },
    trait: { name: "Grudge-bearer", d: "Resonance builds 20% faster while you are under half health.", quirk: { lowHpRes: .2 },
      lines: ["...you let it strike you. I will remember for you.", "Ash knows the shape of every wound.", "Again. Higher.", "We burn slow, and we burn last."] },
    nodes: [["id_kg1", "Ashen Memory", "pass", 3, 2, [], 2, { fx: { dmg: .03 } }], ["id_kg2", "Ember Rebuke", "art", 4, 1, ["id_kg1"], 4, { art: "id_kg_art" }], ["id_kg3", "Remembered Flame", "mod", 4, 1, ["id_kg2"], 6, { mod: { arts: ["id_kg_art"], mult: .4 } }]] },
  shinkai: { name: "Shinkai, Silence of the Deep Tide", rarity: "mythical", col: "#4aa8ff", aura: "tide",
    passive: { name: "Still Water", fx: { still: .15 }, d: "+15% damage while you have not been hit for 3 s." },
    trait: { name: "Patient Depth", d: "Resonance never fades while you are out of combat.", quirk: { noDecay: 1 },
      lines: ["Breathe. The current will come to us.", "Do not chase. Let them sink.", "So loud, the surface."] },
    nodes: [["id_sk1", "Slack Water", "pass", 3, 2, [], 2, { fx: { evade: .02 } }], ["id_sk2", "Undertow Cut", "art", 4, 1, ["id_sk1"], 4, { art: "id_sk_art" }], ["id_sk3", "Deep Current", "mod", 4, 1, ["id_sk2"], 6, { mod: { arts: ["id_sk_art"], hits: 1 } }]] },
  hollowcrown: { name: "Hollowcrown", rarity: "legendary", col: "#f1c75b", aura: "crown",
    passive: { name: "Crowned Edge", fx: { crit: .04 }, d: "+4% crit chance." },
    nodes: [["id_hc1", "Regal Bearing", "pass", 3, 2, [], 3, { fx: { critDmg: .06 } }], ["id_hc2", "Regal Arc", "art", 4, 1, ["id_hc1"], 5, { art: "id_hc_art" }]] },
  heavenspear: { name: "Oath of Nullity", rarity: "legendary", col: "#ff3a4a", aura: "null",
    passive: { name: "Null Edge", fx: { apen: .25 }, d: "Weapon arts pierce 25% more armour." },
    nodes: [["id_hs1", "Inverted Grip", "pass", 3, 2, [], 3, { fx: { dmg: .03 } }], ["id_hs2", "Null Thrust", "art", 4, 1, ["id_hs1"], 5, { art: "id_hs_art" }]] },
  nightknell: { name: "Knell of Night", rarity: "legendary", col: "#8a6aff", aura: "bell",
    passive: { name: "Night Toll", fx: { tollAtk: .15 }, d: "Each kill rings the knell: +15% attack speed for 2 s." },
    nodes: [["id_nk1", "Tolling Steps", "pass", 3, 2, [], 3, { fx: { spd: .02 } }], ["id_nk2", "Nightfall Toll", "art", 4, 1, ["id_nk1"], 5, { art: "id_nk_art" }]] },
  duskknell: { name: "Dusk Knell", rarity: "legendary", col: "#ff6a9a", aura: "petals",
    passive: { name: "Rose Harvest", fx: { killHeal: .02 }, d: "Each kill heals 2% of your max health." },
    nodes: [["id_dk1", "Thorned Arc", "pass", 3, 2, [], 3, { fx: { bleed: .005 } }], ["id_dk2", "Rose Reap", "art", 4, 1, ["id_dk1"], 5, { art: "id_dk_art" }]] },
  gravehook: { name: "Gravehook", rarity: "epic", col: "#7affd0", aura: "chains",
    passive: { name: "Hooked Pair", fx: { hookPull: 1 }, d: "Twin Strike drags its target a step toward you." },
    nodes: [["id_gh1", "Grave Hooks", "art", 4, 1, [], 4, { art: "id_gh_art" }]] },
  venuzdor: { name: "Venuzdor, the Keyed Colossus", rarity: "mythical", col: "#ff2a3a", aura: "key",
    passive: { name: "Unlocked Weight", fx: { armor: .02, dmg: .03 }, d: "+2% damage reduction and +3% damage." },
    nodes: [["id_vz1", "Turn of the Key", "pass", 3, 2, [], 3, { fx: { critDmg: .06 } }], ["id_vz2", "Opened Gate", "art", 5, 1, ["id_vz1"], 6, { art: "id_vz_art" }]] },
  cinderrift: { name: "Cinderrift", rarity: "epic", col: "#ff4a2a", aura: "embers",
    passive: { name: "Rift Ember", fx: { emberBurn: .2 }, d: "Weapon arts set foes smouldering (20% of the hit over 3 s)." },
    nodes: [["id_cr1", "Glowing Veins", "pass", 3, 2, [], 3, { fx: { dmg: .02 } }]] },
};
Object.assign(ARTS, {
  id_kg_art: { cat: "katana", name: "Ember Rebuke",   arch: "cut",  mult: 3.8, cd: 10, ck: 16, range: 3.2, arc: 0, burn: [.4, 3], ident: "kurogane", pose: "over", fx: "ember" },
  id_sk_art: { cat: "katana", name: "Undertow Cut",   arch: "wave", mult: 2.6, cd: 10, ck: 16, speed: 18, life: .8, r: 1.2, n: 1, pierce: 1, knock: -10, ident: "shinkai", pose: "sweep", fx: "tide" },
  id_hc_art: { cat: "katana", name: "Regal Arc",      arch: "wave", mult: 3.4, cd: 12, ck: 18, speed: 24, life: .6, r: 1.3, n: 1, pierce: 1, critAdd: .2, ident: "hollowcrown", pose: "sweep" },
  id_hs_art: { cat: "spear",  name: "Null Thrust",    arch: "thrust", mult: 4.2, cd: 11, ck: 16, len: 6, w: .7, apen: .6, ident: "heavenspear", pose: "thrust" },
  id_nk_art: { cat: "scythe", name: "Nightfall Toll", arch: "spin", mult: 2.4, cd: 14, ck: 20, r: 4.5, hits: 3, gap: .3, stun: .5, ident: "nightknell", pose: "spin" },
  id_dk_art: { cat: "scythe", name: "Rose Reap",      arch: "cut",  mult: 3.2, cd: 11, ck: 16, range: 3.8, arc: -.3, bleed: [.4, 4], ident: "duskknell", pose: "sweep" },
  id_gh_art: { cat: "dual",   name: "Grave Hooks",    arch: "cut",  mult: 2.2, cd: 9,  ck: 14, range: 6, arc: .5, hits: 2, gap: .15, knock: -14, ident: "gravehook", pose: "cross" },
  id_vz_art: { cat: "great",  name: "Opened Gate",    arch: "slam", mult: 7,   cd: 24, ck: 32, charge: .6, at: 2, r: 4.5, launch: 7, rings: 2, step: 2, ident: "venuzdor", armored: 1, pose: "over" },
});

/* ------------------------------------------------------------------ milestone rewards (per category, by rank) */
// kinds: title | trail (art VFX colour) | emblem | passive (fx) | finisher (a combo-finisher art) | anim (flourish poses)
//        | awaken (awakening aura variant) | art (an extra art)
export const REWARDS = {
  1: [{ kind: "title", v: "{C} Initiate" }],
  2: [{ kind: "trail", v: "steel", name: "Steel Wisp trail" }],
  3: [{ kind: "emblem", v: "e3", name: "Tempered emblem" }, { kind: "anim", v: "flourish", name: "Flourish stance (art animations)" }],
  4: [{ kind: "passive", fx: { dmg: .02 }, name: "+2% weapon damage" }, { kind: "skin", v: "tempered", name: "Tempered Finish (weapon skin)" }],
  5: [{ kind: "finisher", name: "Finisher: {F}" }, { kind: "title", v: "{C} Veteran" }],
  6: [{ kind: "trail", v: "ember", name: "Ember Wake trail" }, { kind: "skin", v: "kiln", name: "Kiln-Fired Finish (weapon skin)" }, { kind: "passive", fx: { res: .05 }, name: "+5% resonance gain" }],
  7: [{ kind: "emblem", v: "e7", name: "Master's emblem" }, { kind: "title", v: "{C} Master" }],
  8: [{ kind: "awaken", v: "radiant", name: "Radiant awakening aura" }, { kind: "trail", v: "void", name: "Void Thread trail" }, { kind: "skin", v: "master", name: "Mastercraft Finish (weapon skin)" }],
  9: [{ kind: "title", v: "Transcendent {C}" }, { kind: "emblem", v: "e9", name: "Transcendent emblem" }, { kind: "passive", fx: { crit: .03 }, name: "+3% crit chance" }],
};
// weapon skins: a finish laid over the equipped weapon's own model (emissive tint + strength); "cat" = the category colour
export const SKINS = { base: null, tempered: { col: "#cfe2ff", k: .25 }, kiln: { col: "#ff7a2a", k: .45 }, master: { col: "cat", k: .7 } };
export const TRAILS = { base: null, steel: "#dfe8f5", ember: "#ff8a3a", void: "#b06aff" };
// Finishers: at Veteran your combo finisher (3rd light hit) with that weapon releases an extra strike.
export const FINISHERS = {
  katana: { name: "Iai Verdict",     arch: "line",  mult: 2.2, dist: 4, w: .9 },
  dual:   { name: "Scissor Close",   arch: "cut",   mult: .9, range: 2.6, arc: .1, hits: 2, gap: .06 },
  scythe: { name: "Harvest Moon",    arch: "spin",  mult: 1.4, r: 3.4, hits: 1, gap: .1 },
  spear:  { name: "Meridian Spike",  arch: "thrust",mult: 2, len: 5, w: .6 },
  great:  { name: "Anvil Drop",      arch: "slam",  mult: 2.4, at: 1.6, r: 2.4 },
  dagger: { name: "Last Breath",     arch: "thrust",mult: 1.8, len: 2.2, w: .6, backstab: .4 },
  staff:  { name: "Ripple Strike",   arch: "slam",  mult: 1.4, at: 1.2, r: 3, stun: .4 },
  proj:   { name: "Parting Gift",    arch: "throw", mult: 1.2, n: 2, spread: .1, speed: 32 },
};

/* ------------------------------------------------------------------ loadouts + keys + reset */
export const LOADOUT = { slots: 4, sets: 3 };
export const KEYS = {    // defaults, rebindable in the Weapon Mastery window (Controls); a taken key moves to the next free one
  art1: "Shift+KeyQ", art2: "Shift+KeyE", art3: "Shift+KeyF", art4: "Shift+KeyT", res: "Shift+KeyR", open: "BracketRight",
};
export const KEY_FALLBACK = ["Shift+KeyQ", "Shift+KeyE", "Shift+KeyF", "Shift+KeyT", "Shift+KeyR", "Shift+KeyY", "Shift+KeyU", "Shift+KeyH",
  "Shift+KeyJ", "Shift+KeyK", "Shift+KeyL", "BracketRight", "Semicolon", "Quote", "Backslash"];
export const RESET = { freeFirst: 1, ryoPerSP: 150, ryoCap: 25000, cooldownMin: 5 };

/* ------------------------------------------------------------------ helpers shared by client + server */
export function allNodes(cat){
  const Tr = TREES[cat]; if(!Tr) return [];
  const out = Tr.nodes.slice();
  for(const [key, I] of Object.entries(IDENT)){
    const w = Object.entries(REGISTRY).find(([, v]) => v.ident === key); if(!w || REGISTRY[w[0]].cat !== cat) continue;
    I.nodes.forEach((a, i) => out.push({ id: a[0], n: a[1], k: a[2], c: a[3], m: a[4], req: a[5].length ? a[5] : [Tr.nodes[0].id], rk: a[6], b: 5, r: i + 1, x: a[7], ident: key }));
  }
  return out;
}
export const NODE = {};
for(const c of CATS) for(const n of allNodes(c.id)){ n.cat = c.id; NODE[n.id] = n; }
// SP a category has earned at mastery level L (1..100) with `ch` challenges done.
export const spEarned = (L, ch) => SP.start + SP.perLevel * Math.max(0, Math.min(MAX_LV, L) - 1) + SP.perChallenge * Math.max(0, ch | 0);
export function levelOf(xp){
  xp = Math.max(0, Number(xp) || 0); let L = 1;
  while(L < MAX_LV && xp >= xpNeed(L)){ xp -= xpNeed(L); L++; }
  return { L, rank: Math.min(RANKS.length - 1, Math.floor((L - 1) / LV_PER_RANK)), sub: (L - 1) % LV_PER_RANK + 1, into: xp, need: L < MAX_LV ? xpNeed(L) : 0 };
}
export function treeCost(cat){ return allNodes(cat).filter(n => !n.ident).reduce((s, n) => s + n.c * n.m, 0); }
