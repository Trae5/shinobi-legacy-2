// skilltree_data.js - Shinobi Legacy: Remastered, up103 "Skill Tree Overhaul" (data only: no logic, no DOM).
// The registry. Everything the Skill Tree shows or applies comes from here, so a new category, branch or node is a
// data change only (the layout, icons, filters, builds, validation and the worker rules are all derived from it).
//
// A node:
//   id      unique, saved in profile.skills.nodes (never rename one; the 61 up86 ids below are kept as they were)
//   cat     category id (CATS), br: branch id inside that category
//   name, desc, g (icon glyph, GLYPH), rar (rarity: common uncommon rare epic legendary mythic)
//   max     ranks;  cost: SP for each rank (a number, or one number per rank);  lvl: level to buy rank 1 (lvlStep per rank)
//   req     prerequisites, all needed: "id" (rank 1+) or "id:25" (rank 25+); any: [ids], anyN: how many of them
//   fx      effect per rank { key: value } (EFFECTS);  rk: [{ fx }, ...] instead of fx = a different upgrade each rank
//   gate    { sage: n } Sage progress tier n, { bl: ["uchiha"] } only with that clan, { reb: n } rebirths
//   excl    exclusive group: only one node of the group can be owned (a real choice)
//   hidden  shown as a sealed "?" until a prerequisite is owned, fully once every prerequisite is met
//   attr    "str" | "chk" | "agi" | "vit": an attribute ladder (the old stat points, 1 SP = +1)
//   cap     a category capstone (drawn larger)
export const VERSION = "sk103.1";
export const SAVE_V = 2;

// ---------------------------------------------------------------- SP economy (game.js and up86 rules, unchanged + up103 grant)
export const ECON = {
  perLevel: 3, perRebirth: 50, milestoneSP: 5,
  milestones: [10, 25, 50, 75, 100, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000],
  respecBase: 500, respecPerLevel: 100, respecMax: 200000,
  pointsCap: 3000,
  grantPerLevel: 1, grantPerRebirth: 25, grantMax: 1000,   // up103: one-time Overhaul Grant for existing characters
  buildSlots: 5, switchCooldown: 120, combatLock: 10,       // build switching: seconds
  respecCooldown: 300
};
export const respecCost = (level) => Math.min(ECON.respecMax, ECON.respecBase + ECON.respecPerLevel * Math.max(1, Math.floor(Number(level) || 1)));

// ---------------------------------------------------------------- rarity (visuals + requirements, never raw power)
export const RARITY = {
  common:    { n: 0, name: "Common",    color: "#b8c0cc", base: 1,  lvl: 1,   step: 2 },
  uncommon:  { n: 1, name: "Uncommon",  color: "#5fd18a", base: 2,  lvl: 8,   step: 3 },
  rare:      { n: 2, name: "Rare",      color: "#4da3ff", base: 3,  lvl: 20,  step: 5 },
  epic:      { n: 3, name: "Epic",      color: "#b27bff", base: 5,  lvl: 40,  step: 8 },
  legendary: { n: 4, name: "Legendary", color: "#ffb340", base: 8,  lvl: 80,  step: 10 },
  mythic:    { n: 5, name: "Mythic",    color: "#ff4f7a", base: 12, lvl: 150, step: 15, reb: 1, orLvl: 300 }
};
export const RAR_ORDER = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];

// ---------------------------------------------------------------- effect keys
// kind: pct (+x%), neg (-x%), flat (+x), sec (+x s), m (+x m), chance (x% chance), perlvl (per mastery level),
//       stack (per stack), attr (+x attribute), flag (on)
// cap: the most every node together can give. pvp: the lower cap used in duels (hit-level effects).
// at: where it is applied: stat (the stat builder), hit (the central damage function), jutsu (jutsu cost/cd/damage),
//     cast (each cast), dash (dash.js mods), summon (summon2.js rtOf), tick (each frame), buki (thrown weapons),
//     sense (minimap), xp (XP / kills), ryo
const E = (label, kind, cap, at, pvp, extra) => ({ label, kind, cap, at, pvp: pvp == null ? cap : pvp, ...(extra || {}) });
export const EFFECTS = {
  "attr.str": E("STR", "attr", 998, "stat"), "attr.chk": E("CHAKRA", "attr", 998, "stat"), "attr.agi": E("AGI", "attr", 998, "stat"), "attr.vit": E("VIT", "attr", 998, "stat"),
  // taijutsu
  "tai.melee": E("melee damage", "pct", .25, "stat"), "tai.crit": E("crit chance", "pct", .08, "stat"), "tai.critDmg": E("crit damage", "pct", .5, "stat"),
  "tai.combo": E("light attack time (faster combos)", "neg", .2, "stat"), "tai.heavy": E("heavy attack damage", "pct", .4, "stat"),
  "tai.guard": E("guard stamina cost", "neg", .4, "stat"), "tai.parry": E("perfect-block window", "pct", .6, "stat"), "tai.armor": E("damage reduction (armor)", "pct", .08, "stat"),
  "tai.finisher": E("combo finisher damage", "pct", .55, "stat"),
  "tai.fist": E("unarmed / kunai melee damage", "pct", .3, "hit", .12), "tai.aerial": E("melee damage while airborne", "pct", .35, "hit", .12),
  "tai.counter": E("melee damage right after a block", "pct", .4, "hit", .15), "tai.press": E("melee damage per consecutive hit (5 stacks)", "stack", .05, "hit", .02),
  "tai.breaker": E("melee damage vs guarding foes and bosses", "pct", .2, "hit", .08), "tai.launch": E("heavy attack launch height", "pct", .5, "hit", .2),
  "tai.knock": E("melee knockback dealt", "pct", .4, "hit", .2),
  // ninjutsu + chakra control
  "nin.chakra": E("max chakra", "pct", .3, "stat"), "nin.regen": E("chakra regen", "pct", .6, "stat"), "nin.jutsu": E("jutsu damage", "pct", .3, "stat"),
  "nin.cost": E("jutsu chakra cost", "neg", .2, "jutsu"), "nin.cd": E("jutsu cooldowns", "neg", .2, "jutsu"),
  "nin.fire": E("Fire Release damage", "pct", .3, "jutsu"), "nin.water": E("Water Release damage", "pct", .3, "jutsu"), "nin.wind": E("Wind Release damage", "pct", .3, "jutsu"),
  "nin.earth": E("Earth Release damage", "pct", .3, "jutsu"), "nin.lightning": E("Lightning Release damage", "pct", .3, "jutsu"), "nin.elall": E("damage of every elemental jutsu", "pct", .12, "jutsu"),
  "nin.ninjutsu": E("Ninjutsu-type technique damage", "pct", .25, "jutsu"), "nin.knock": E("knockback of your techniques", "pct", .3, "hit", .15),
  "nin.boss": E("technique damage vs bosses", "pct", .15, "hit", 0), "nin.shield": E("incoming damage absorbed by chakra", "pct", .2, "hit", .1),
  "nin.refund": E("chakra refunded per cast", "pct", .2, "cast"), "nin.double": E("chance a technique is ready again at once", "chance", .12, "cast", .04),
  "cc.surge": E("jutsu damage while chakra is above 75%", "pct", .15, "jutsu"), "cc.reinforce": E("melee damage while chakra is above 50%", "pct", .12, "hit", .05),
  "cc.block": E("chakra regen while guarding", "pct", .6, "tick"),
  "jr.mxp": E("jutsu mastery XP per cast", "pct", .75, "cast"), "jr.early": E("mastery XP below Adept", "pct", .6, "cast"),
  "jr.lvdmg": E("jutsu damage per mastery level", "perlvl", .015, "jutsu"), "jr.lvcd": E("cooldown reduction per mastery level", "perlvl", .01, "jutsu"),
  "jr.adept": E("damage of Adept+ jutsu", "pct", .15, "jutsu"), "jr.expert": E("chakra cost of Expert+ jutsu", "neg", .1, "jutsu"),
  "jr.master": E("cooldown of Master+ jutsu", "neg", .15, "jutsu"), "jr.grand": E("damage of Grandmaster jutsu", "pct", .12, "jutsu"),
  // genjutsu
  "gen.dmg": E("genjutsu damage", "pct", .25, "jutsu"), "gen.cost": E("genjutsu chakra cost", "neg", .2, "jutsu"), "gen.cd": E("genjutsu cooldowns", "neg", .15, "jutsu"),
  "gen.stun": E("stun duration you inflict", "pct", .4, "hit", .15), "gen.res": E("stun duration on you", "neg", .5, "hit", .25),
  "gen.vsStun": E("damage vs stunned foes", "pct", .3, "hit", .1), "gen.mirage": E("chance to slip a hit just after a dodge", "chance", .25, "hit", .1),
  "gen.clone": E("clone technique damage", "pct", .2, "jutsu"),
  // kenjutsu (sword equipped)
  "ken.dmg": E("sword damage", "pct", .3, "hit", .12), "ken.draw": E("first sword strike after 3 s", "pct", .4, "hit", .15), "ken.heavy": E("sword heavy damage", "pct", .45, "hit", .15),
  "ken.combo": E("sword finisher damage", "pct", .45, "hit", .15), "ken.atk": E("sword light attack time", "neg", .1, "stat"),
  "ken.counter": E("sword damage right after a block", "pct", .3, "hit", .12), "ken.parry": E("perfect-block window with a sword", "pct", .3, "stat"),
  "ken.guard": E("guard cost with a sword", "neg", .25, "stat"), "ken.pierce": E("sword damage vs guarding foes and bosses", "pct", .2, "hit", .08),
  "ken.crit": E("extra sword crit chance", "chance", .08, "hit", .03),
  // bukijutsu
  "buki.dmg": E("shuriken damage", "pct", .4, "buki"), "buki.kunai": E("kunai melee damage", "pct", .3, "hit", .12), "buki.multi": E("chance to throw two extra shuriken", "chance", .5, "buki"),
  "buki.save": E("chance a throw costs no shuriken", "chance", .4, "buki"), "buki.reload": E("throw recovery time", "neg", .3, "stat"), "buki.crit": E("shuriken crit chance", "chance", .2, "buki"),
  // shinobi / mobility
  "shin.speed": E("move speed", "pct", .15, "stat"), "shin.stamina": E("max stamina", "pct", .3, "stat"), "shin.stamRegen": E("stamina regen", "pct", .45, "stat"),
  "shin.dodge": E("dodge stamina cost", "neg", .35, "stat"), "shin.iframes": E("dodge invulnerability", "sec", .1, "stat"), "shin.jump": E("jump height", "pct", .2, "stat"),
  "shin.dash": E("dodge dash speed", "pct", .2, "stat"), "shin.hp": E("max health", "pct", .35, "stat"), "shin.hpRegen": E("health regen per second", "flat", 3, "stat"),
  "shin.xp": E("XP gained", "pct", .2, "xp"), "shin.ryo": E("ryo from enemies and missions", "pct", .3, "ryo"),
  "mob.air": E("air control", "pct", .6, "stat"), "mob.chainWin": E("Flash-Step chain window", "sec", .1, "dash"), "mob.chainCost": E("chained dash stamina cost", "neg", .3, "dash"),
  "mob.recov": E("full Flash-Step recovery time", "neg", .35, "dash"), "mob.dashIf": E("i-frames on every chained dash", "sec", .04, "dash"), "mob.flash": E("Flash-Step speed", "pct", .2, "dash"),
  // elemental mastery (per element)
  ...Object.fromEntries(["fire", "water", "wind", "lightning", "earth"].flatMap((el) => {
    const N = { fire: "Fire", water: "Water", wind: "Wind", lightning: "Lightning", earth: "Earth" }[el];
    return [[`el.${el}.cost`, E(N + " Release chakra cost", "neg", .15, "jutsu")], [`el.${el}.refund`, E("chakra refunded per " + N + " cast", "pct", .15, "cast")],
      [`el.${el}.cd`, E(N + " Release cooldowns", "neg", .12, "jutsu")], [`el.${el}.res`, E(N + " Release damage taken", "neg", .12, "hit", .06)],
      [`el.${el}.ult`, E(N + " Release damage at mastery 7+", "pct", .15, "jutsu")]];
  })),
  // defense / medical
  "def.dr": E("damage taken", "neg", .1, "hit", .05), "def.knock": E("knockback taken", "neg", .5, "hit", .3), "def.stunRes": E("stun duration on you", "neg", .3, "hit", .2),
  "def.block": E("damage taken while guarding", "neg", .2, "hit", .1), "def.lowDr": E("damage taken below 30% health", "neg", .2, "hit", .08),
  "med.regenPct": E("max health regenerated per second", "pct", .008, "stat"), "med.heal": E("healing received", "pct", .35, "tick"),
  "med.ooc": E("health regen out of combat", "pct", 1, "tick"), "med.emerg": E("emergency heal below 30% health (90 s)", "pct", .25, "hit", .1),
  "med.kill": E("health restored on a kill", "pct", .06, "xp"), "med.cost": E("healing technique chakra cost", "neg", .25, "jutsu"), "med.cd": E("healing technique cooldowns", "neg", .2, "jutsu"),
  // summoning
  "sum.cost": E("summon chakra cost", "neg", .3, "summon"), "sum.cd": E("summon cooldown", "neg", .3, "summon"), "sum.dur": E("summon duration", "sec", 30, "summon"),
  "sum.dmg": E("summon damage", "pct", .4, "summon"), "sum.aCost": E("summon ability cost", "neg", .3, "summon"), "sum.aCd": E("summon ability cooldown", "neg", .35, "summon"),
  // sage (some only while Sage Mode is active)
  "sage.regen": E("chakra regen (natural energy)", "pct", .3, "stat"), "sage.absorb": E("damage dealt returned as health in Sage Mode", "pct", .06, "hit", .02),
  "sage.jutsu": E("jutsu damage in Sage Mode", "pct", .25, "hit", .08), "sage.str": E("melee damage in Sage Mode", "pct", .2, "hit", .08),
  "sage.sense": E("sensing range in Sage Mode", "m", 20, "sense"), "sage.dr": E("damage taken in Sage Mode", "neg", .15, "hit", .06), "sage.dmg": E("all damage in Sage Mode", "pct", .15, "hit", .06),
  // sensory
  "sen.range": E("enemy sensing range (minimap)", "m", 40, "sense"), "sen.veil": E("veiled foes show on the minimap", "flag", 1, "sense"),
  "sen.danger": E("damage taken from critical hits and bosses", "neg", .25, "hit", .1), "sen.evade": E("chance to sense and slip a hit", "chance", .08, "hit", .03),
  "sen.boss": E("damage vs bosses", "pct", .15, "hit", 0), "sen.hurt": E("damage vs foes below 30% health", "pct", .2, "hit", .08),
  // ultimate
  "ult.last": E("damage and damage reduction for 8 s when you drop below 25% (60 s)", "pct", .25, "hit", .1), "ult.form": E("damage while transformed", "pct", .12, "hit", .05),
  "ult.combo": E("damage of every 10th consecutive hit", "pct", .5, "hit", .15), "ult.jcrit": E("chance a technique hit lands 1.5x", "chance", .12, "hit", .03),
  "ult.chain": E("damage for 4 s after a full Flash-Step chain", "pct", .2, "hit", .08), "ult.parryHeal": E("max health restored on a perfect block", "pct", .1, "tick"),
  "ult.all": E("all damage and damage reduction", "pct", .05, "hit", .03)
};
// Everything the tree adds to one jutsu is limited (on top of the game's own mastery and element bonuses).
export const JUTSU_LIMITS = { dmgMax: 1.5, costMin: .7, cdMin: .65 };
// Hard limits per hit, PvE and PvP (duels). The tree's total effect on one hit never goes past these.
export const HIT_LIMITS = { outMax: 2.0, drMax: .35, pvpOutMax: 1.2, pvpDrMax: .12, evadeMax: .15 };

// ---------------------------------------------------------------- categories (each its own tree with branches)
export const CATS = [
  { id: "tai",  name: "Taijutsu",            short: "TAI", color: "#f0a640", glyph: "fist",     blurb: "Hand-to-hand combat: strikes, combos, counters and aerial fighting. Strength (STR) is trained here.",
    br: [["basic", "Basic Combat"], ["heavy", "Heavy Strikes"], ["combo", "Combo Mastery"], ["counter", "Counterattacks"], ["aerial", "Aerial Combat"], ["press", "Pressure Fighting"], ["adv", "Advanced Martial Arts"]] },
  { id: "nin",  name: "Ninjutsu",            short: "NIN", color: "#4db5ff", glyph: "orb",      blurb: "Chakra techniques: projection, offence, defence, efficiency and the mastery ranks of every jutsu.",
    br: [["proj", "Chakra Projection"], ["off", "Offensive"], ["def", "Defensive"], ["adv", "Advanced Techniques"], ["eff", "Technique Efficiency"], ["enh", "Chakra Enhancement"], ["rank", "Technique Mastery"]] },
  { id: "gen",  name: "Genjutsu",            short: "GEN", color: "#c264ff", glyph: "mask",     blurb: "Illusions, paralysis and the mind. Genjutsu means binding and Yin techniques.",
    br: [["ill", "Illusions"], ["mind", "Mind Manipulation"], ["sense", "Sensory Distortion"], ["para", "Paralysis"], ["adv", "Advanced Illusions"], ["yin", "Yin Release Techniques"]] },
  { id: "ken",  name: "Kenjutsu",            short: "KEN", color: "#e8e3d0", glyph: "sword",    blurb: "Swordsmanship. Every Kenjutsu skill works while a sword (or spear) is equipped.",
    br: [["fund", "Sword Fundamentals"], ["combo", "Sword Combos"], ["def", "Defensive Swordplay"], ["prec", "Precision Strikes"], ["adv", "Advanced Sword Mastery"]] },
  { id: "buki", name: "Bukijutsu",           short: "BUK", color: "#9aa6b8", glyph: "kunai",    blurb: "Thrown weapons and the kunai: shuriken volleys, accuracy, handling and reloading.",
    br: [["kunai", "Kunai Mastery"], ["shur", "Shuriken Mastery"], ["acc", "Projectile Accuracy"], ["hand", "Weapon Handling"], ["adv", "Advanced Weapon Techniques"]] },
  { id: "cc",   name: "Chakra Control",      short: "CHK", color: "#38d6e0", glyph: "lotus",    blurb: "Reserves, recovery and precision. Chakra (CHK) is trained here.",
    br: [["res", "Reserves"], ["rec", "Recovery"], ["eff", "Efficiency"], ["prec", "Precision"], ["adv", "Advanced Manipulation"]] },
  { id: "mob",  name: "Mobility",            short: "MOB", color: "#4fd18b", glyph: "dash",     blurb: "Speed, dodging, air movement and the Flash-Step chain. Agility (AGI) is trained here.",
    br: [["spd", "Movement Speed"], ["dodge", "Dodging"], ["air", "Air Mobility"], ["dash", "Dash Techniques"], ["adv", "Advanced Movement"]] },
  { id: "el",   name: "Elemental Mastery",   short: "ELM", color: "#ff7a3d", glyph: "harmony",  blurb: "Five natures, each with its own path to an element ultimate.",
    br: [["fire", "Fire Release"], ["water", "Water Release"], ["wind", "Wind Release"], ["lightning", "Lightning Release"], ["earth", "Earth Release"], ["harm", "Harmony"]] },
  { id: "def",  name: "Defensive Techniques", short: "DEF", color: "#d8b25a", glyph: "shield",  blurb: "Health, damage reduction, guarding and barriers. Vitality (VIT) is trained here.",
    br: [["hp", "Vitality"], ["dr", "Damage Reduction"], ["guard", "Guard"], ["recov", "Recovery"], ["barrier", "Chakra Barrier"], ["adv", "Advanced Defense"]] },
  { id: "med",  name: "Medical Ninjutsu",    short: "MED", color: "#5be0a0", glyph: "cross",    blurb: "Self-healing, healing efficiency, emergency recovery and medical technique mastery.",
    br: [["heal", "Healing"], ["eff", "Efficiency"], ["know", "Medical Knowledge"], ["emerg", "Emergency"]] },
  { id: "sum",  name: "Summoning",           short: "SUM", color: "#e0607a", glyph: "paw",      blurb: "Contracts: cheaper, longer, stronger summons and their commands.",
    br: [["fund", "Fundamentals"], ["dur", "Duration"], ["power", "Summon Power"], ["cmd", "Command"], ["adv", "Advanced Summoning"]] },
  { id: "sage", name: "Sage Techniques",     short: "SGE", color: "#9be35a", glyph: "frog",     blurb: "Natural energy. Each skill needs Sage progress (the Sage trials and the Path of the Sage).",
    br: [["aware", "Natural Energy"], ["body", "Sage Body"], ["tech", "Sage Techniques"]] },
  { id: "bl",   name: "Bloodline Techniques", short: "BLD", color: "#e2343c", glyph: "dna",     blurb: "One branch per bloodline. Only your own clan's branch can be learned, and it only works while you have that clan.",
    br: [["uchiha", "Uchiha"], ["hyuga", "Hyuga"], ["uzumaki", "Uzumaki"], ["senju", "Senju"], ["nara", "Nara"], ["kaguya", "Kaguya"], ["inuzuka", "Inuzuka"], ["yuki", "Yuki"], ["other", "Other Bloodlines"]] },
  { id: "sen",  name: "Sensory Abilities",   short: "SEN", color: "#7ad0ff", glyph: "radar",    blurb: "Sensing range on the minimap, danger sense, prediction and battlefield intel.",
    br: [["det", "Detection"], ["inst", "Instinct"], ["intel", "Intel"]] },
  { id: "ult",  name: "Ultimate Techniques", short: "ULT", color: "#ffd24a", glyph: "sun",      blurb: "Late-game keystones. Each row is a choice: pick one Ultimate Art and one Ultimate Discipline.",
    br: [["root", "Awakening"], ["art", "Ultimate Art"], ["disc", "Ultimate Discipline"], ["apex", "Apex"]] }
];
export const ELEMENTS = ["fire", "water", "wind", "lightning", "earth"];

// ---------------------------------------------------------------- icon glyphs (24 x 24 stroked paths, original)
export const GLYPH = {
  fist: "M7 11V7a1.5 1.5 0 0 1 3 0v3M10 10V6a1.5 1.5 0 0 1 3 0v4M13 10V7a1.5 1.5 0 0 1 3 0v4M16 11V9a1.5 1.5 0 0 1 3 0v4c0 4-3 7-7 7h-1c-3 0-5-2-5-5v-3a1.5 1.5 0 0 1 3 0",
  muscle: "M5 15c0-4 2-8 5-9l2 3-2 2c2 0 4 1 5 3 2-1 4 0 4 3 0 3-3 4-7 4H8c-2 0-3-2-3-6z",
  flow: "M4 16c3-6 6-6 8 0s5 6 8 0M4 9c3-5 6-5 8 0s5 5 8 0",
  shield: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z",
  target: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10M12 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2",
  hammer: "M4 20l9-9M11 4l9 9-3 3-9-9z", clash: "M4 4l7 7M20 4l-7 7M4 20l6-6M20 20l-6-6M9 12h6",
  skin: "M6 4h12v6c0 6-3 9-6 10-3-1-6-4-6-10zM9 9h6M9 13h6",
  burst: "M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.5 3.5M15.5 15.5L19 19M19 5l-3.5 3.5M8.5 15.5L5 19M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6",
  bolt2: "M13 2L6 13h5l-2 9 9-13h-6z", mountain: "M2 20h20M5 20l7-14 7 14M9 13h6", crown: "M3 18l2-10 5 5 2-7 2 7 5-5 2 10z",
  orb: "M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16M8 12a4 4 0 0 1 8 0",
  wave: "M3 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0M3 17c2-3 4-3 6 0s4 3 6 0 4-3 6 0M3 7c2-3 4-3 6 0s4 3 6 0 4-3 6 0",
  seal: "M8 21V10l2-7 2 7v11M12 10l2-7 2 7v11M6 14h12", focus: "M12 2v4M12 18v4M2 12h4M18 12h4M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8",
  flame: "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 2 4 1-2 1-4 1-7z", drop: "M12 3l5 8a5.5 5.5 0 1 1-10 0z",
  wind: "M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7", rock: "M3 18l4-8 4 3 3-6 7 11z", bolt: "M13 2L5 14h6l-1 8 8-12h-6z",
  vessel: "M7 4h10l-1 4a6 6 0 1 1-8 0z", clock: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7v5l3 3",
  surge: "M4 20c4-2 6-6 6-10M20 20c-4-2-6-6-6-10M12 3v17M8 7l4-4 4 4", kage: "M3 14h18M6 14l6-9 6 9M5 18h14M9 14v4M15 14v4",
  harmony: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 3a4.5 4.5 0 0 1 0 9 4.5 4.5 0 0 0 0 9", foot: "M8 3h5v9l6 3v4H6l1-7z",
  heart: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z", wing: "M3 14c4 0 7-3 9-8 1 5 4 8 9 8-4 2-6 4-9 6-3-2-5-4-9-6z",
  lungs: "M12 4v8M12 12c-2 0-3 1-5 1-2 0-3 2-3 5 0 2 2 2 4 1 2-1 4-3 4-7zM12 12c2 0 3 1 5 1 2 0 3 2 3 5 0 2-2 2-4 1-2-1-4-3-4-7z",
  dodge: "M5 19l4-14M10 19l4-14M15 19l4-14", stamina: "M4 8h14v8H4zM18 11h2v2h-2zM6 10h4v4H6z", dash: "M3 12h10M3 8h6M3 16h6M13 7l6 5-6 5z",
  cross: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z", book: "M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13",
  coin: "M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16M12 8v8M9.5 10h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4",
  ghost: "M6 20V10a6 6 0 0 1 12 0v10l-2-2-2 2-2-2-2 2-2-2zM10 10h.01M14 10h.01",
  shuriken: "M12 2l2 7 7-2-5 5 5 5-7-2-2 7-2-7-7 2 5-5-5-5 7 2zM12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 1 0 0-3",
  scroll: "M6 4h10a2 2 0 0 1 2 2v12a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2zM9 8h6M9 12h6M9 16h4", hands: "M7 20v-8l3-8 2 8M17 20v-8l-3-8-2 8M7 14h10",
  gem: "M6 4h12l3 5-9 11L3 9zM3 9h18M9 4l3 16M15 4l-3 16", star: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z",
  hourglass: "M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9",
  spiral: "M12 12a1.5 1.5 0 1 1 1.5 1.5A3 3 0 1 1 9 12a4.5 4.5 0 1 1 4.5 4.5A6 6 0 1 1 6 12a7.5 7.5 0 1 1 7.5 7.5",
  eye: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6",
  lotus: "M12 20c-5 0-8-3-9-6 3 0 6 1 9 6 3-5 6-6 9-6-1 3-4 6-9 6zM12 20c-3-3-3-9 0-14 3 5 3 11 0 14",
  library: "M4 20h16M5 20V8l7-4 7 4v12M9 20v-7M12 20v-7M15 20v-7",
  sword: "M19 3l-9 9M19 3l-1 4-8 8-3-3 8-8zM7 14l-3 3 3 3 3-3M5 19l-2 2",
  kunai: "M12 2l3 8-3 3-3-3zM12 13v5M10 18h4M12 18a2 2 0 1 0 0 4 2 2 0 1 0 0-4",
  mask: "M4 6c5-3 11-3 16 0v6c0 5-4 9-8 9s-8-4-8-9zM8 11l2 1M16 11l-2 1M9 16c2 1 4 1 6 0",
  paw: "M12 13c3 0 5 3 5 5s-2 2-5 2-5 0-5-2 2-5 5-5M7 9a1.5 2 0 1 0 0 .1M17 9a1.5 2 0 1 0 0 .1M10 6a1.5 2 0 1 0 0 .1M14 6a1.5 2 0 1 0 0 .1",
  frog: "M5 14c0-4 3-7 7-7s7 3 7 7-3 6-7 6-7-2-7-6zM8 7a2 2 0 1 0 0 .1M16 7a2 2 0 1 0 0 .1M9 16c2 1 4 1 6 0",
  dna: "M7 3c0 6 10 6 10 12s-10 3-10 6M17 3c0 6-10 6-10 12s10 3 10 6M8 7h8M8 17h8",
  radar: "M12 12m-9 0a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 12m-5 0a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 12l6-6",
  sun: "M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M20 4l-2 2M6 18l-2 2",
  leaf: "M5 19C5 9 11 4 20 4c0 9-5 15-15 15zM5 19l8-8", chain: "M8 12a3 3 0 0 1 3-3h2M16 12a3 3 0 0 1-3 3h-2M5 12a6 3 0 1 0 0 .1M19 12a6 3 0 1 0 0 .1"
};
// Drawn icon: glyph + 0..3 tier pips. The UI draws it on canvas (Path2D) or as SVG; never an image file.
export function iconSvg(node){
  const p = GLYPH[node.g] || GLYPH.star, pips = Math.max(0, Math.min(3, node.pip | 0));
  let dots = "";
  for(let i = 0; i < pips; i++) dots += `<circle cx="${20 - i * 3.2}" cy="21" r="1.1" fill="currentColor" stroke="none"/>`;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/>${dots}</svg>`;
}
export const LEGACY = [
{"id":"t_cond1","cat":"tai","br":"basic","name":"Body Conditioning I","g":"muscle","max":25,"cost":1,"lvl":1,"req":[],"fx":{"attr.str":1},"desc":"Push-ups on knuckles and laps of the village wall. Each rank is +1 STR (melee and heavy damage).","attr":"str","pip":1},
{"id":"t_fist","cat":"tai","br":"basic","name":"Iron Fist","g":"fist","max":5,"cost":2,"lvl":3,"req":["t_cond1"],"fx":{"tai.melee":0.02},"desc":"Strike through the target, not at it."},
{"id":"t_flow","cat":"tai","br":"combo","name":"Flowing Strikes","g":"flow","max":5,"cost":2,"lvl":5,"req":["t_cond1"],"fx":{"tai.combo":0.02},"desc":"Each blow sets up the next. Your light combo plays faster."},
{"id":"t_guard","cat":"tai","br":"counter","name":"Iron Guard","g":"shield","max":5,"cost":1,"lvl":5,"req":["t_cond1"],"fx":{"tai.guard":0.06},"desc":"Take hits on the forearms. Blocked hits drain less stamina."},
{"id":"t_vital","cat":"tai","br":"press","name":"Vital Points","g":"target","max":5,"cost":2,"lvl":12,"req":["t_fist"],"fx":{"tai.crit":0.01},"desc":"Know where the body breaks. More critical hits."},
{"id":"t_heavy","cat":"tai","br":"heavy","name":"Crushing Blow","g":"hammer","max":5,"cost":2,"lvl":12,"req":["t_fist"],"fx":{"tai.heavy":0.06},"desc":"Plant, turn, explode. Your heavy attack hits harder."},
{"id":"t_cond2","cat":"tai","br":"basic","name":"Body Conditioning II","g":"muscle","max":225,"cost":1,"lvl":15,"req":["t_cond1:25"],"fx":{"attr.str":1},"desc":"Boulder carries up the cliff path. Each rank is +1 STR. Needs Body Conditioning I at rank 25.","attr":"str","pip":2},
{"id":"t_parry","cat":"tai","br":"counter","name":"Perfect Timing","g":"clash","max":5,"cost":2,"lvl":15,"req":["t_guard"],"fx":{"tai.parry":0.1},"desc":"Read the strike before it lands. A longer window for perfect blocks."},
{"id":"t_skin","cat":"tai","br":"counter","name":"Hardened Skin","g":"skin","max":4,"cost":2,"lvl":20,"req":["t_guard"],"fx":{"tai.armor":0.01},"desc":"Iron-sand conditioning. Take less damage from every hit."},
{"id":"t_relent","cat":"tai","br":"press","name":"Relentless","g":"burst","max":5,"cost":2,"lvl":25,"req":["t_vital"],"fx":{"tai.critDmg":0.1},"desc":"When you find the opening, make it count. Critical hits deal more damage."},
{"id":"t_tempo","cat":"tai","br":"combo","name":"Lightning Tempo","g":"bolt2","max":3,"cost":3,"lvl":30,"req":["t_flow","t_heavy"],"fx":{"tai.combo":0.015},"desc":"Speed and weight together. Even faster light combos."},
{"id":"t_fort","cat":"tai","br":"counter","name":"Immovable Stance","g":"mountain","max":2,"cost":3,"lvl":35,"req":["t_skin","t_parry"],"fx":{"tai.armor":0.01},"desc":"Root your feet like a mountain. More damage reduction."},
{"id":"t_master","cat":"tai","br":"adv","name":"Fist Master","g":"crown","max":5,"cost":3,"lvl":45,"req":["t_tempo","t_relent"],"fx":{"tai.melee":0.03},"desc":"Your hands are your finest weapons. More melee damage."},
{"id":"t_cond3","cat":"tai","br":"basic","name":"Body Conditioning III","g":"muscle","max":748,"cost":1,"lvl":40,"req":["t_cond2:225"],"fx":{"attr.str":1},"desc":"Training under the waterfall until the river gives up. Each rank is +1 STR. Needs Body Conditioning II at rank 225.","attr":"str","pip":3},
{"id":"t_cap","cat":"tai","br":"adv","name":"Thousand-Fist Finale","g":"star","max":1,"cost":8,"lvl":60,"req":["t_master","t_fort"],"fx":{"tai.finisher":0.4},"desc":"Capstone. The last hit of your light combo lands with everything you have: +40% finisher damage.","cap":1},
{"id":"n_res1","cat":"cc","br":"res","name":"Chakra Reserves I","g":"orb","max":25,"cost":1,"lvl":1,"req":[],"fx":{"attr.chk":1},"desc":"Meditate until your chakra settles. Each rank is +1 CHAKRA (max chakra, regen, jutsu damage).","attr":"chk","pip":1},
{"id":"n_flow","cat":"cc","br":"rec","name":"Chakra Flow","g":"wave","max":5,"cost":1,"lvl":3,"req":["n_res1"],"fx":{"nin.regen":0.05},"desc":"Let it move like a river. Faster chakra regen."},
{"id":"n_power","cat":"nin","br":"off","name":"Focused Release","g":"focus","max":5,"cost":2,"lvl":5,"req":["n_res1"],"fx":{"nin.jutsu":0.02},"desc":"Gather it to a single point before you let go. More jutsu damage."},
{"id":"n_control","cat":"nin","br":"eff","name":"Chakra Control","g":"seal","max":5,"cost":2,"lvl":5,"req":["n_res1"],"fx":{"nin.cost":0.02},"desc":"Leaf-on-the-forehead practice. Jutsu cost less chakra."},
{"id":"n_vessel","cat":"cc","br":"res","name":"Deep Vessel","g":"vessel","max":5,"cost":2,"lvl":20,"req":["n_flow"],"fx":{"nin.chakra":0.04},"desc":"Your pool runs deeper than your body. More max chakra."},
{"id":"n_res2","cat":"cc","br":"res","name":"Chakra Reserves II","g":"lotus","max":225,"cost":1,"lvl":15,"req":["n_res1:25"],"fx":{"attr.chk":1},"desc":"Breathe with the tides. Each rank is +1 CHAKRA. Needs Chakra Reserves I at rank 25.","attr":"chk","pip":2},
{"id":"n_fire","cat":"el","br":"fire","name":"Fire Affinity","g":"flame","max":3,"cost":2,"lvl":12,"req":["n_power"],"fx":{"nin.fire":0.03},"desc":"Breathe heat from the gut. Fire Release jutsu hit harder."},
{"id":"n_light","cat":"el","br":"lightning","name":"Lightning Affinity","g":"bolt","max":3,"cost":2,"lvl":12,"req":["n_power"],"fx":{"nin.lightning":0.03},"desc":"Chakra that snaps. Lightning Release jutsu hit harder."},
{"id":"n_water","cat":"el","br":"water","name":"Water Affinity","g":"drop","max":3,"cost":2,"lvl":12,"req":["n_control"],"fx":{"nin.water":0.03},"desc":"Shape it, then let it crash. Water Release jutsu hit harder."},
{"id":"n_earth","cat":"el","br":"earth","name":"Earth Affinity","g":"rock","max":3,"cost":2,"lvl":12,"req":["n_control"],"fx":{"nin.earth":0.03},"desc":"Heavy and patient chakra. Earth Release jutsu hit harder."},
{"id":"n_wind","cat":"el","br":"wind","name":"Wind Affinity","g":"wind","max":3,"cost":2,"lvl":12,"req":["n_control"],"fx":{"nin.wind":0.03},"desc":"Sharpen chakra to an edge. Wind Release jutsu hit harder."},
{"id":"n_surge","cat":"cc","br":"rec","name":"Chakra Surge","g":"surge","max":4,"cost":2,"lvl":35,"req":["n_vessel"],"fx":{"nin.regen":0.05},"desc":"Your reserves refill like a spring tide. Even faster chakra regen."},
{"id":"n_seals","cat":"nin","br":"eff","name":"Swift Seals","g":"hands","max":5,"cost":3,"lvl":30,"req":["n_control"],"fx":{"nin.cd":0.02},"desc":"Hand seals faster than the eye. Shorter jutsu cooldowns."},
{"id":"n_res3","cat":"cc","br":"res","name":"Chakra Reserves III","g":"spiral","max":748,"cost":1,"lvl":40,"req":["n_res2:225"],"fx":{"attr.chk":1},"desc":"Your chakra hums even in sleep. Each rank is +1 CHAKRA. Needs Chakra Reserves II at rank 225.","attr":"chk","pip":3},
{"id":"n_kage","cat":"nin","br":"adv","name":"Kage-Level Ninjutsu","g":"kage","max":5,"cost":3,"lvl":45,"req":["n_power"],"fx":{"nin.jutsu":0.03},"desc":"Techniques worthy of a Kage. Much more jutsu damage."},
{"id":"n_cap","cat":"el","br":"harm","name":"Elemental Harmony","g":"harmony","max":1,"cost":8,"lvl":60,"req":["n_seals","n_surge","n_kage"],"fx":{"nin.elall":0.06,"nin.cost":0.05},"desc":"Capstone. All five natures answer you at once: +6% damage on every elemental jutsu and -5% chakra cost.","cap":1},
{"id":"s_agi1","cat":"mob","br":"spd","name":"Agility Training I","g":"foot","max":25,"cost":1,"lvl":1,"req":[],"fx":{"attr.agi":1},"desc":"Tree-hopping drills. Each rank is +1 AGI (speed, stamina, crit chance).","attr":"agi","pip":1},
{"id":"s_vit1","cat":"def","br":"hp","name":"Vitality Training I","g":"heart","max":25,"cost":1,"lvl":1,"req":[],"fx":{"attr.vit":1},"desc":"Cold-river endurance. Each rank is +1 VIT (max health, stamina regen).","attr":"vit","pip":1},
{"id":"s_swift","cat":"mob","br":"spd","name":"Swift Feet","g":"dash","max":5,"cost":2,"lvl":3,"req":["s_agi1"],"fx":{"shin.speed":0.01},"desc":"Light steps, long strides. Faster movement."},
{"id":"s_leap","cat":"mob","br":"air","name":"Cloud Leap","g":"wing","max":5,"cost":1,"lvl":5,"req":["s_agi1"],"fx":{"shin.jump":0.03},"desc":"Push off with chakra in your soles. Higher jumps."},
{"id":"s_wind","cat":"def","br":"recov","name":"Second Wind","g":"lungs","max":5,"cost":1,"lvl":3,"req":["s_vit1"],"fx":{"shin.stamRegen":0.06},"desc":"Breathe in through the nose, out through the fight. Faster stamina regen."},
{"id":"s_tough","cat":"def","br":"hp","name":"Toughness","g":"skin","max":5,"cost":2,"lvl":5,"req":["s_vit1"],"fx":{"shin.hp":0.03},"desc":"Shrug it off. More max health.","pip":1},
{"id":"s_agi2","cat":"mob","br":"spd","name":"Agility Training II","g":"foot","max":225,"cost":1,"lvl":15,"req":["s_agi1:25"],"fx":{"attr.agi":1},"desc":"Running on water at full sprint. Each rank is +1 AGI. Needs Agility Training I at rank 25.","attr":"agi","pip":2},
{"id":"s_vit2","cat":"def","br":"hp","name":"Vitality Training II","g":"heart","max":225,"cost":1,"lvl":15,"req":["s_vit1:25"],"fx":{"attr.vit":1},"desc":"Fasting and mountain marches. Each rank is +1 VIT. Needs Vitality Training I at rank 25.","attr":"vit","pip":2},
{"id":"s_dodge","cat":"mob","br":"dodge","name":"Shadow Step","g":"dodge","max":5,"cost":2,"lvl":12,"req":["s_swift"],"fx":{"shin.dodge":0.05},"desc":"Move only as much as you need. Dodges cost less stamina."},
{"id":"s_endure","cat":"def","br":"recov","name":"Endurance","g":"stamina","max":5,"cost":1,"lvl":12,"req":["s_wind"],"fx":{"shin.stamina":0.05},"desc":"Last longer than they do. More max stamina."},
{"id":"s_mend","cat":"med","br":"heal","name":"Field Medicine","g":"cross","max":4,"cost":2,"lvl":20,"req":["s_tough"],"fx":{"shin.hpRegen":0.5},"desc":"Patch yourself up between blows. Regenerate health over time."},
{"id":"s_dash","cat":"mob","br":"dash","name":"Flash Dash","g":"bolt2","max":5,"cost":2,"lvl":20,"req":["s_dodge","s_leap"],"fx":{"shin.dash":0.03},"desc":"Vanish and reappear. Your dodge dash moves faster and farther.","pip":1},
{"id":"s_scholar","cat":"sen","br":"intel","name":"Shinobi Scholar","g":"book","max":5,"cost":3,"lvl":25,"req":["s_endure"],"fx":{"shin.xp":0.03},"desc":"Learn from every fight. More XP from everything."},
{"id":"s_vit3","cat":"def","br":"hp","name":"Vitality Training III","g":"heart","max":748,"cost":1,"lvl":40,"req":["s_vit2:225"],"fx":{"attr.vit":1},"desc":"A body that refuses to fall. Each rank is +1 VIT. Needs Vitality Training II at rank 225.","attr":"vit","pip":3},
{"id":"s_ghost","cat":"mob","br":"adv","name":"Afterimage","g":"ghost","max":3,"cost":3,"lvl":35,"req":["s_dash"],"fx":{"shin.iframes":0.02},"desc":"They hit the place you were. Longer dodge invulnerability."},
{"id":"s_agi3","cat":"mob","br":"spd","name":"Agility Training III","g":"foot","max":748,"cost":1,"lvl":40,"req":["s_agi2:225"],"fx":{"attr.agi":1},"desc":"Faster than the body allows. Each rank is +1 AGI. Needs Agility Training II at rank 225.","attr":"agi","pip":3},
{"id":"s_fortune","cat":"sen","br":"intel","name":"Mercenary's Luck","g":"coin","max":5,"cost":2,"lvl":25,"req":["s_scholar"],"fx":{"shin.ryo":0.04},"desc":"Bounties pay better when you know who to ask. More ryo from enemies and missions."},
{"id":"s_cap","cat":"def","br":"adv","name":"Way of the Shinobi","g":"shuriken","max":1,"cost":8,"lvl":60,"req":["s_ghost","s_mend"],"fx":{"shin.speed":0.05,"shin.hp":0.1},"desc":"Capstone. The fundamentals, perfected: +5% move speed and +10% max health.","cap":1},
{"id":"j_study","cat":"nin","br":"rank","name":"Jutsu Study","g":"scroll","max":5,"cost":1,"lvl":1,"req":[],"fx":{"jr.mxp":0.05},"desc":"Read the scroll twice. More mastery XP every time you cast."},
{"id":"j_basics","cat":"nin","br":"rank","name":"Hand Seal Basics","g":"hands","max":3,"cost":1,"lvl":3,"req":["j_study"],"fx":{"jr.early":0.2},"desc":"Drill the fundamentals. New jutsu (below Adept) gain mastery faster, so the first ranks come sooner.","pip":1},
{"id":"j_refine","cat":"nin","br":"rank","name":"Refinement","g":"gem","max":5,"cost":2,"lvl":8,"req":["j_study"],"fx":{"jr.lvdmg":0.0015},"desc":"Polish every technique you know. Extra jutsu damage for each mastery level the jutsu has."},
{"id":"j_rhythm","cat":"nin","br":"rank","name":"Casting Rhythm","g":"hourglass","max":5,"cost":2,"lvl":8,"req":["j_study"],"fx":{"jr.lvcd":0.001},"desc":"Find the beat between techniques. Shorter cooldowns for each mastery level the jutsu has."},
{"id":"j_scholar","cat":"nin","br":"rank","name":"Scroll Scholar","g":"library","max":5,"cost":2,"lvl":15,"req":["j_basics"],"fx":{"jr.mxp":0.05},"desc":"The archives are your second home. Even more mastery XP per cast."},
{"id":"j_adept","cat":"nin","br":"rank","name":"Adept's Edge","g":"star","max":3,"cost":2,"lvl":12,"req":["j_refine"],"fx":{"jr.adept":0.03},"desc":"Jutsu at Adept rank (mastery 3) or higher deal more damage.","pip":1},
{"id":"j_flow","cat":"nin","br":"rank","name":"Unbroken Flow","g":"flow","max":5,"cost":2,"lvl":25,"req":["j_rhythm"],"fx":{"jr.lvcd":0.001},"desc":"One technique flows into the next. More cooldown reduction per mastery level.","pip":2},
{"id":"j_deep","cat":"nin","br":"rank","name":"Deep Mastery","g":"eye","max":5,"cost":3,"lvl":35,"req":["j_adept","j_scholar"],"fx":{"jr.lvdmg":0.0015},"desc":"See the technique's true shape. More damage per mastery level."},
{"id":"j_expert","cat":"nin","br":"rank","name":"Expert's Economy","g":"coin","max":3,"cost":2,"lvl":20,"req":["j_adept"],"fx":{"jr.expert":0.03},"desc":"No wasted chakra. Jutsu at Expert rank (mastery 5) or higher cost less.","pip":2},
{"id":"j_tempo","cat":"nin","br":"rank","name":"Master's Tempo","g":"clock","max":3,"cost":3,"lvl":30,"req":["j_rhythm","j_expert"],"fx":{"jr.master":0.03},"desc":"Jutsu at Master rank (mastery 7) or higher come back sooner."},
{"id":"j_grand","cat":"nin","br":"rank","name":"Grandmaster's Seal","g":"seal","max":3,"cost":3,"lvl":45,"req":["j_tempo","j_deep"],"fx":{"jr.grand":0.04},"desc":"Grandmaster jutsu (mastery 10) strike with their full weight.","pip":2},
{"id":"j_cap","cat":"nin","br":"rank","name":"Living Library","g":"book","max":1,"cost":8,"lvl":60,"req":["j_grand","j_flow"],"fx":{"jr.mxp":0.25,"jr.adept":0.05,"jr.master":0.04},"desc":"Capstone. Every technique you have ever learned, at your fingertips: +25% mastery XP, +5% damage on Adept+ jutsu and -4% cooldown on Master+ jutsu.","pip":3,"cap":1}
];

// ---------------------------------------------------------------- new skills (up103). Row: [id, branch, name, rarity, ranks, req, fx, glyph, desc, opts]
const C = "common", U = "uncommon", R = "rare", P = "epic", L = "legendary", M = "mythic";
const NEW = {
  tai: [
    ["tk_heavyfist", "basic", "Heavy Fist", C, 3, ["t_cond1"], { "tai.fist": .02 }, "fist", "Knuckles like iron. More unarmed and kunai melee damage."],
    ["tk_rapid", "combo", "Rapid Strikes", U, 3, ["t_flow"], { "tai.combo": .01, "tai.fist": .01 }, "flow", "Short, quick blows. Faster light combo and a little more damage."],
    ["tk_palm", "heavy", "Piercing Palm", R, 3, ["t_heavy"], { "tai.breaker": .05 }, "hands", "Drive force through a raised guard. More melee damage vs guarding foes and bosses."],
    ["tk_upper", "heavy", "Rising Uppercut", U, 3, ["t_heavy"], { "tai.launch": .15 }, "surge", "Lift them off their feet. Your heavy attack launches foes higher."],
    ["tk_ground", "heavy", "Ground Breaker", R, 3, ["tk_upper"], { "tai.knock": .1 }, "mountain", "Strikes that crack the earth. More melee knockback."],
    ["tk_aerial", "aerial", "Aerial Assault", U, 5, ["t_cond1"], { "tai.aerial": .04 }, "wing", "Fight in the air. More melee damage while airborne."],
    ["tk_skycombo", "aerial", "Sky Combo", P, 3, ["tk_aerial", "tk_upper"], { "tai.aerial": .05 }, "wing", "Launch, follow, finish. Even more airborne melee damage.", { hidden: 1 }],
    ["tk_counter", "counter", "Counter Stance", U, 3, ["t_guard"], { "tai.counter": .06 }, "clash", "Answer every blocked blow. More melee damage for 1 s after you block."],
    ["tk_perfect", "counter", "Perfect Guard", R, 3, ["t_parry"], { "tai.parry": .05 }, "shield", "Meet the strike at the last instant. A longer perfect-block window."],
    ["tk_ext", "combo", "Combo Extension", R, 3, ["t_tempo"], { "tai.combo": .01, "tai.finisher": .05 }, "bolt2", "One more beat in the rhythm. Faster combos and a stronger finisher."],
    ["tk_press", "press", "Pressure Point Strike", R, 3, ["t_vital"], { "tai.crit": .005, "tai.press": .01 }, "target", "Each hit opens the next. Crit chance, and melee damage builds over consecutive hits."],
    ["tk_finisher", "combo", "Combo Finisher", P, 3, ["tk_ext"], { "tai.finisher": .04 }, "burst", "End the string with everything you have. More combo finisher damage."],
    ["tk_armor", "heavy", "Armor Breaker", P, 3, ["tk_palm"], { "tai.breaker": .04, "tai.heavy": .03 }, "fist", "Strikes that shatter a guard. More damage vs guarding foes and bosses, and harder heavy attacks."],
    ["tk_combatant", "adv", "Master Combatant", P, 3, ["t_master", "tk_counter"], { "tai.melee": .01, "tai.crit": .005 }, "star", "Every fight is a lesson already learned. More melee damage and crit chance.", { hidden: 1 }],
    ["tk_relentless", "press", "Relentless Assault", P, 3, ["t_relent", "tk_press"], { "tai.press": .015 }, "burst", "Never let them breathe. More damage per consecutive hit."],
    ["tk_spirit", "adv", "Unbreakable Fighting Spirit", L, 1, ["t_master", "t_fort"], { "def.lowDr": .08, "tai.fist": .05 }, "muscle", "When the body fails, the will carries on: less damage taken below 30% health and more melee damage.", { hidden: 1 }],
    ["tk_legend", "adv", "Legendary Combat Technique", M, 1, ["t_cap", "tk_spirit"], { "tai.press": .015, "tai.counter": .1, "tai.fist": .05 }, "crown", "The style that has no name. Pressure, counters and raw striking power, perfected.", { hidden: 1 }]
  ],
  nin: [
    ["nk_burst", "proj", "Chakra Burst", C, 3, ["n_power"], { "nin.ninjutsu": .02 }, "burst", "Release chakra all at once. More Ninjutsu-type technique damage."],
    ["nk_proj", "proj", "Enhanced Projectile", U, 3, ["nk_burst"], { "nin.knock": .1 }, "orb", "Denser chakra hits harder: more knockback from your techniques."],
    ["nk_wave", "off", "Chakra Wave", U, 3, ["nk_burst"], { "nin.jutsu": .015 }, "wave", "Push it outward in a wave. More jutsu damage."],
    ["nk_pierce", "proj", "Piercing Blast", R, 3, ["nk_proj"], { "nin.boss": .04 }, "focus", "A point that pierces. More technique damage vs bosses."],
    ["nk_explode", "off", "Explosive Technique", P, 3, ["nk_wave", "nk_pierce"], { "nin.ninjutsu": .03 }, "burst", "Every technique ends with a bang. Much more Ninjutsu-type damage."],
    ["nk_shield", "def", "Chakra Shield", U, 3, ["n_res1"], { "nin.shield": .03 }, "shield", "A skin of chakra: part of every hit is taken from your chakra instead of your health."],
    ["nk_reactive", "def", "Reactive Barrier", R, 3, ["nk_shield"], { "nin.shield": .03 }, "harmony", "The shield thickens on impact. More damage absorbed by chakra."],
    ["nk_amp", "enh", "Technique Amplification", R, 3, ["n_power"], { "nin.jutsu": .02 }, "surge", "Feed more chakra into the seal. More jutsu damage."],
    ["nk_reduce", "eff", "Reduced Chakra Consumption", U, 3, ["n_control"], { "nin.refund": .03 }, "vessel", "Waste nothing. Part of each technique's chakra comes back."],
    ["nk_rapid", "eff", "Rapid Technique Casting", R, 3, ["n_seals"], { "nin.cd": .015 }, "hands", "Seals in half the time. Shorter jutsu cooldowns."],
    ["nk_double", "eff", "Double Technique Casting", P, 3, ["nk_rapid"], { "nin.double": .03 }, "hourglass", "Cast, then cast again. A chance that a technique is ready again right away."],
    ["nk_infuse", "enh", "Advanced Chakra Infusion", P, 3, ["nk_amp", "n_vessel"], { "cc.surge": .03 }, "lotus", "Overflowing reserves overflow into the technique: more jutsu damage while chakra is above 75%."],
    ["nk_enh", "enh", "Chakra Enhancement", U, 3, ["n_res1"], { "nin.chakra": .02 }, "orb", "Temper the pathways. More max chakra."],
    ["nk_master", "adv", "Ninjutsu Mastery", L, 1, ["n_kage", "nk_explode"], { "nin.ninjutsu": .06, "nin.cost": .03 }, "kage", "A master's touch on every technique: more Ninjutsu damage and lower chakra cost.", { hidden: 1 }],
    ["nk_myth", "adv", "Hundred Seals Ascendant", M, 1, ["nk_master", "nk_double", "j_cap"], { "nin.jutsu": .04, "nin.double": .03 }, "seal", "Techniques without limit. More jutsu damage and more instant recasts.", { hidden: 1 }]
  ],
  gen: [
    ["g_basic", "ill", "Illusion Basics", C, 3, [], { "gen.dmg": .03 }, "mask", "Bend what they see. More genjutsu damage."],
    ["g_trap", "para", "Illusion Trap", U, 3, ["g_basic"], { "gen.stun": .06 }, "chain", "Snare the senses. Every stun you inflict lasts longer."],
    ["g_false", "sense", "False Presence", U, 3, ["g_basic"], { "gen.mirage": .04 }, "ghost", "They strike the you that is not there: a chance to slip hits just after a dodge."],
    ["g_confuse", "sense", "Sensory Confusion", R, 3, ["g_false"], { "gen.mirage": .03 }, "eye", "Left is right, near is far. A bigger chance to slip hits after a dodge."],
    ["g_mind", "mind", "Mind Disruption", U, 3, ["g_basic"], { "gen.vsStun": .04 }, "spiral", "A frozen mind cannot defend. More damage vs stunned foes."],
    ["g_seal", "ill", "Illusion Seals", U, 3, ["g_basic"], { "gen.cost": .04 }, "seal", "Fewer seals, same illusion. Genjutsu cost less chakra."],
    ["g_quick", "ill", "Swift Illusion", R, 3, ["g_seal"], { "gen.cd": .03 }, "hourglass", "Weave it before they blink. Shorter genjutsu cooldowns."],
    ["g_para", "para", "Paralysis Illusion", R, 3, ["g_trap"], { "gen.stun": .06 }, "chain", "Their body forgets how to move. Even longer stuns."],
    ["g_night", "para", "Nightmare Field", P, 3, ["g_para", "g_mind"], { "gen.vsStun": .05 }, "mask", "A field of dread around the paralysed. Much more damage vs stunned foes."],
    ["g_clone", "sense", "Phantom Clone", R, 3, ["g_false"], { "gen.clone": .05 }, "ghost", "Clones that feel real. More clone technique damage."],
    ["g_resist", "mind", "Illusion Resistance", U, 3, ["g_basic"], { "gen.res": .06 }, "eye", "Know your own mind. Stuns on you are shorter."],
    ["g_clear", "mind", "Clear Mind", R, 3, ["g_resist"], { "gen.res": .05 }, "lotus", "Break the spell from inside. Even shorter stuns on you."],
    ["g_dread", "adv", "Dread Gaze", P, 2, ["g_confuse", "g_mind"], { "gen.vsStun": .05 }, "eye", "One look and they falter. More damage vs stunned foes."],
    ["g_control", "adv", "Advanced Mind Control", P, 3, ["g_night"], { "gen.dmg": .04, "gen.stun": .04 }, "spiral", "Their thoughts are yours to steer. More genjutsu damage and longer stuns.", { hidden: 1 }],
    ["g_grand", "adv", "Grand Illusion Mastery", L, 1, ["g_control", "g_clone"], { "gen.dmg": .1, "gen.stun": .08 }, "crown", "Illusions indistinguishable from the world.", { hidden: 1 }],
    ["g_myth", "adv", "World of Dreams", M, 1, ["g_grand", "g_dread"], { "gen.vsStun": .1, "gen.mirage": .05 }, "star", "Where your illusion ends and the world begins, nobody can say.", { hidden: 1 }]
  ],
  ken: [
    ["k_grip", "fund", "Sword Grip", C, 5, [], { "ken.dmg": .02 }, "sword", "Hold the blade like a part of you. More sword damage."],
    ["k_draw", "fund", "Quick Draw", U, 3, ["k_grip"], { "ken.draw": .1 }, "bolt2", "The first cut decides it. Your first sword strike after 3 s deals much more."],
    ["k_heavy", "combo", "Heavy Slash", U, 3, ["k_grip"], { "ken.heavy": .06 }, "hammer", "Put the hips into it. More sword heavy damage."],
    ["k_cross", "combo", "Cross Slash", R, 3, ["k_grip"], { "ken.combo": .08 }, "clash", "Two cuts that meet. A stronger sword combo finisher."],
    ["k_spin", "combo", "Spinning Slash", R, 3, ["k_heavy"], { "ken.heavy": .05, "tai.knock": .05 }, "spiral", "A full turn of steel. More heavy damage and knockback."],
    ["k_ext", "combo", "Sword Combo Extension", P, 3, ["k_cross"], { "ken.atk": .02 }, "flow", "The blade never stops. Faster sword light attacks."],
    ["k_counter", "def", "Blade Counter", U, 3, ["k_grip"], { "ken.counter": .07 }, "clash", "Block, then cut. More sword damage for 1 s after you block."],
    ["k_parry", "def", "Blade Parry", R, 3, ["k_counter"], { "ken.parry": .08 }, "shield", "Turn the strike aside with the flat. A longer perfect-block window with a sword."],
    ["k_guard", "def", "Steel Guard", U, 3, ["k_counter"], { "ken.guard": .07 }, "skin", "Let the blade take it. Guarding with a sword costs less stamina."],
    ["k_pierce", "prec", "Piercing Blade", R, 3, ["k_draw"], { "ken.pierce": .05 }, "focus", "Find the gap in any guard. More sword damage vs guarding foes and bosses."],
    ["k_prec", "prec", "Precision Cutter", P, 3, ["k_pierce"], { "ken.crit": .015 }, "target", "Cut exactly where you mean to. Extra sword crit chance."],
    ["k_iai", "prec", "Iaido Focus", P, 3, ["k_draw", "k_prec"], { "ken.draw": .1 }, "eye", "Stillness, then lightning. An even stronger first strike."],
    ["k_dance", "adv", "Blade Dance", P, 3, ["k_ext", "k_spin"], { "ken.dmg": .03 }, "wind", "Steel and footwork as one. More sword damage.", { hidden: 1 }],
    ["k_master", "adv", "Master Swordsmanship", L, 1, ["k_dance", "k_iai"], { "ken.dmg": .08, "ken.crit": .02 }, "crown", "A blade without hesitation.", { hidden: 1 }],
    ["k_edge", "adv", "Thousand Edges", M, 1, ["k_master", "k_parry"], { "ken.combo": .15, "ken.counter": .1 }, "star", "Every cut answers ten.", { hidden: 1 }]
  ],
  buki: [
    ["b_throw", "shur", "Quick Throw", C, 3, [], { "buki.reload": .06 }, "shuriken", "Throw from the wrist. Faster recovery after a throw."],
    ["b_kunai", "kunai", "Kunai Grip", C, 3, [], { "buki.kunai": .03 }, "kunai", "Reverse grip, short arcs. More kunai melee damage."],
    ["b_kunai2", "kunai", "Piercing Kunai", U, 3, ["b_kunai"], { "buki.kunai": .03 }, "kunai", "The point goes in, not across. More kunai melee damage."],
    ["b_shur", "shur", "Shuriken Training", C, 5, ["b_throw"], { "buki.dmg": .04 }, "shuriken", "A thousand throws a day. More shuriken damage."],
    ["b_multi", "shur", "Multi-Shuriken", R, 3, ["b_shur"], { "buki.multi": .1 }, "shuriken", "Three stars from one hand: a chance to throw two extra shuriken."],
    ["b_explode", "adv", "Explosive Projectile", P, 3, ["b_multi"], { "buki.dmg": .06 }, "burst", "Tag every star. Much more shuriken damage."],
    ["b_acc", "acc", "Weapon Accuracy", U, 3, ["b_throw"], { "buki.crit": .04 }, "target", "Aim for the joints. Shuriken crit chance."],
    ["b_aim", "acc", "Vital Aim", R, 3, ["b_acc"], { "buki.crit": .04 }, "eye", "Never waste a throw. More shuriken crit chance."],
    ["b_rico", "acc", "Ricochet Throw", P, 3, ["b_multi", "b_acc"], { "buki.multi": .08 }, "spiral", "Angles nobody expects. A bigger chance for extra shuriken.", { hidden: 1 }],
    ["b_reload", "hand", "Rapid Reload", U, 3, ["b_throw"], { "buki.reload": .05 }, "hourglass", "The next star is already in your hand. Faster throw recovery."],
    ["b_pouch", "hand", "Deep Pouch", U, 3, ["b_reload"], { "buki.save": .08 }, "vessel", "Pick up what you throw. A chance a throw costs no shuriken."],
    ["b_hand", "hand", "Weapon Handling", U, 3, ["b_kunai"], { "buki.kunai": .02 }, "hands", "Spin, flip, catch. More kunai melee damage."],
    ["b_twin", "kunai", "Twin Kunai Style", R, 3, ["b_hand", "b_kunai2"], { "buki.kunai": .04 }, "clash", "Two blades, one rhythm. Much more kunai melee damage."],
    ["b_master", "adv", "Projectile Mastery", L, 1, ["b_explode", "b_aim"], { "buki.dmg": .1, "buki.crit": .05 }, "crown", "Whatever leaves your hand finds its mark.", { hidden: 1 }],
    ["b_storm", "adv", "Steel Storm", M, 1, ["b_master", "b_rico"], { "buki.multi": .15, "buki.save": .1 }, "star", "The sky fills with steel.", { hidden: 1 }]
  ],
  cc: [
    ["c_cap", "res", "Increased Chakra Capacity", C, 5, ["n_res1"], { "nin.chakra": .015 }, "vessel", "Stretch the reserve a little further each day. More max chakra."],
    ["c_regen", "rec", "Faster Chakra Regeneration", C, 5, ["n_flow"], { "nin.regen": .03 }, "wave", "Breathe, refill. Faster chakra regen."],
    ["c_cost", "eff", "Reduced Chakra Costs", U, 3, ["n_res1"], { "nin.cost": .015 }, "seal", "Tighter seals waste less. Jutsu cost less chakra."],
    ["c_eff", "eff", "Chakra Efficiency", R, 3, ["c_cost"], { "nin.refund": .03 }, "coin", "Catch what spills. Part of each cast's chakra comes back."],
    ["c_ctrl", "prec", "Improved Chakra Control", U, 3, ["c_cost"], { "cc.surge": .02 }, "focus", "A full reserve is a sharp one: more jutsu damage while chakra is above 75%."],
    ["c_reinf", "prec", "Chakra Reinforcement", R, 3, ["c_ctrl"], { "cc.reinforce": .03 }, "muscle", "Chakra in the fists. More melee damage while chakra is above 50%."],
    ["c_stab", "rec", "Chakra Stability", R, 3, ["n_surge"], { "cc.block": .15 }, "lotus", "Steady under pressure. Chakra regenerates faster while you guard."],
    ["c_adv", "adv", "Advanced Chakra Manipulation", P, 3, ["c_reinf", "c_eff"], { "cc.surge": .03, "nin.cost": .01 }, "spiral", "Shape chakra like clay.", { hidden: 1 }],
    ["c_perfect", "adv", "Perfect Chakra Control", L, 1, ["c_adv", "c_stab"], { "nin.cost": .04, "nin.regen": .1 }, "harmony", "Not a drop wasted, ever.", { hidden: 1 }],
    ["c_well", "adv", "Endless Wellspring", M, 1, ["c_perfect", "n_res3:50"], { "nin.chakra": .06, "cc.surge": .04 }, "lotus", "A reserve that feels bottomless.", { hidden: 1 }]
  ],
  mob: [
    ["m_speed", "spd", "Increased Movement Speed", C, 5, ["s_agi1"], { "shin.speed": .006 }, "foot", "Longer strides. Faster movement."],
    ["m_quick", "dodge", "Quick Step", U, 5, ["s_dodge"], null, "dodge", "A dodge that keeps improving: each rank upgrades a different part of it.",
      { rk: [{ "shin.dodge": .04 }, { "mob.recov": .06 }, { "shin.dash": .02 }, { "mob.chainWin": .02 }, { "mob.dashIf": .01 }] }],
    ["m_extend", "dash", "Extended Dash", U, 3, ["s_dash"], { "mob.flash": .02 }, "dash", "Push off harder. Faster (so longer) Flash-Steps."],
    ["m_cool", "dash", "Reduced Dash Cooldown", R, 3, ["m_extend"], { "mob.recov": .06 }, "clock", "Recover sooner after a full Flash-Step chain."],
    ["m_double", "dodge", "Double Dash", R, 3, ["m_quick"], { "mob.chainCost": .06 }, "dash", "Dash, then dash again: chained dashes cost less stamina."],
    ["m_airdash", "air", "Aerial Dash", R, 3, ["s_leap"], { "shin.jump": .02, "mob.air": .1 }, "wing", "Kick off the air itself. Higher jumps and better air control."],
    ["m_airctl", "air", "Improved Air Control", U, 3, ["s_leap"], { "mob.air": .15 }, "wind", "Steer while airborne."],
    ["m_evasive", "dodge", "Evasive Movement", R, 3, ["s_dodge"], { "shin.iframes": .01 }, "ghost", "Move only as far as needed. Longer dodge invulnerability."],
    ["m_after", "adv", "Afterimage Step", P, 3, ["s_ghost", "m_evasive"], { "mob.dashIf": .01 }, "ghost", "They strike your afterimage: i-frames on every chained dash."],
    ["m_flash", "dash", "Flash Step", P, 3, ["m_cool", "m_double"], { "mob.flash": .03 }, "bolt2", "Here, then there. Much faster Flash-Steps."],
    ["m_chain", "dash", "Chain Dash", P, 3, ["m_flash"], { "mob.chainWin": .02, "mob.chainCost": .04 }, "chain", "Link dash to dash: a longer chain window and cheaper chains."],
    ["m_adv", "adv", "Advanced Flash Movement", L, 1, ["m_chain", "m_after"], { "mob.flash": .04, "mob.recov": .1 }, "bolt", "Speed that leaves no trace.", { hidden: 1 }],
    ["m_wind", "adv", "Wind Walker", M, 1, ["m_adv", "s_agi3:100"], { "shin.speed": .03, "mob.air": .2 }, "wind", "You move like weather.", { hidden: 1 }]
  ],
  el: [],
  def: [
    ["d_hp", "hp", "Increased Max Health", C, 5, ["s_vit1"], { "shin.hp": .02 }, "heart", "More body to break. More max health."],
    ["d_dr", "dr", "Damage Reduction", U, 3, ["s_vit1"], { "def.dr": .015 }, "skin", "Roll with the hit. Less damage taken."],
    ["d_dr2", "dr", "Iron Body", R, 3, ["d_dr"], { "def.dr": .015 }, "skin", "Bones like iron. Even less damage taken."],
    ["d_guard", "guard", "Improved Guard", U, 3, ["s_vit1"], { "def.block": .03 }, "shield", "Square up behind the guard. Less damage while guarding."],
    ["d_perfect", "guard", "Perfect Block", R, 3, ["d_guard"], { "tai.parry": .05 }, "clash", "Read it, meet it. A longer perfect-block window."],
    ["d_knock", "dr", "Knockback Resistance", U, 3, ["d_dr"], { "def.knock": .1 }, "mountain", "Plant your feet. Less knockback taken."],
    ["d_stun", "dr", "Steady Footing", R, 3, ["d_knock"], { "def.stunRes": .06 }, "foot", "Shake it off. Shorter stuns on you."],
    ["d_recov", "recov", "Improved Recovery", U, 3, ["s_wind"], { "shin.stamRegen": .04 }, "lungs", "Catch your breath between exchanges. Faster stamina regen."],
    ["d_barrier", "barrier", "Defensive Chakra Barrier", R, 3, ["d_guard"], { "nin.shield": .03 }, "harmony", "A barrier of chakra under the skin: part of each hit is paid with chakra."],
    ["d_last", "adv", "Last Line", P, 3, ["d_dr2", "d_stun"], { "def.lowDr": .04 }, "shield", "Hardest to finish when nearly finished: less damage taken below 30% health."],
    ["d_adv", "adv", "Advanced Defense", L, 1, ["d_last", "d_barrier"], { "def.dr": .02, "def.block": .05 }, "crown", "A defence with no gaps.", { hidden: 1 }],
    ["d_myth", "adv", "Adamant Will", M, 1, ["d_adv", "s_vit3:100"], { "def.dr": .02, "def.lowDr": .08 }, "mountain", "Nothing moves you.", { hidden: 1 }]
  ],
  med: [
    ["md_minor", "heal", "Minor Self-Healing", C, 3, [], { "med.regenPct": .0008 }, "cross", "Close small wounds as you go: regenerate a share of max health every second."],
    ["md_improved", "heal", "Improved Healing", U, 3, ["md_minor"], { "med.heal": .05 }, "heart", "Every heal goes further: pills, techniques, regeneration."],
    ["md_faster", "heal", "Faster Healing", U, 3, ["md_minor"], { "med.ooc": .2 }, "clock", "Rest heals: much faster health regen when out of combat for 6 s."],
    ["md_eff", "eff", "Increased Healing Efficiency", R, 3, ["md_improved"], { "med.heal": .05 }, "drop", "No wasted chakra in the healing. More healing received."],
    ["md_know", "know", "Medical Knowledge", U, 3, ["md_minor"], { "med.cost": .06 }, "book", "Know the body. Healing techniques cost less chakra."],
    ["md_mystic", "know", "Mystic Palm Studies", R, 3, ["md_know"], { "med.cd": .05 }, "hands", "Glowing palms, steady hands. Shorter healing technique cooldowns."],
    ["md_emerg", "emerg", "Emergency Recovery", R, 3, ["md_faster"], { "med.emerg": .06 }, "cross", "When you drop below 30% health, heal instantly (once every 90 s)."],
    ["md_kill", "emerg", "Battle Medic", U, 3, ["md_minor"], { "med.kill": .01 }, "heart", "Patch up after every win: heal a share of max health on each kill."],
    ["md_pulse", "eff", "Chakra Pulse Therapy", R, 3, ["md_faster"], { "med.ooc": .15 }, "wave", "A pulse of chakra speeds the mending out of combat."],
    ["md_adv", "eff", "Advanced Healing", P, 3, ["md_eff", "md_mystic"], { "med.heal": .04, "med.regenPct": .0008 }, "lotus", "Deep healing. More healing and more regeneration."],
    ["md_master", "know", "Medical Mastery", L, 1, ["md_adv", "md_emerg"], { "med.heal": .08, "med.emerg": .05 }, "crown", "The art of keeping shinobi alive.", { hidden: 1 }],
    ["md_myth", "know", "Hundred Seals of Renewal", M, 1, ["md_master", "s_mend"], { "med.regenPct": .002, "med.kill": .02 }, "seal", "A body that refuses to stay wounded.", { hidden: 1 }],
    ["md_triage", "emerg", "Field Triage", U, 3, ["md_kill"], { "med.emerg": .03 }, "cross", "Stabilise first, ask later: a stronger emergency heal."]
  ],
  sum: [
    ["su_fund", "fund", "Summoning Fundamentals", C, 3, [], { "sum.cost": .04 }, "paw", "Clean seals, clean contract. Summons cost less chakra."],
    ["su_cost", "fund", "Reduced Cost", U, 3, ["su_fund"], { "sum.cost": .04 }, "coin", "A smaller price for the same ally."],
    ["su_cd", "fund", "Quick Contract", U, 3, ["su_fund"], { "sum.cd": .05 }, "hourglass", "Call again sooner. Shorter summon cooldown."],
    ["su_dur", "dur", "Increased Duration", U, 3, ["su_fund"], { "sum.dur": 3 }, "clock", "They stay a little longer."],
    ["su_dur2", "dur", "Lasting Bond", R, 3, ["su_dur"], { "sum.dur": 3 }, "chain", "Bonds hold the summon in this world longer."],
    ["su_dmg", "power", "Summon Damage Enhancement", U, 3, ["su_fund"], { "sum.dmg": .05 }, "burst", "Share your chakra with them. More summon damage."],
    ["su_dmg2", "power", "Ferocious Pact", R, 3, ["su_dmg"], { "sum.dmg": .05 }, "paw", "They fight like it is personal."],
    ["su_cmd", "cmd", "Summon Command", U, 3, ["su_fund"], { "sum.aCost": .06 }, "hands", "Clear orders. Summon abilities cost less."],
    ["su_acd", "cmd", "Swift Command", R, 3, ["su_cmd"], { "sum.aCd": .06 }, "bolt2", "Shorter summon ability cooldowns."],
    ["su_adv", "adv", "Advanced Summoning", P, 3, ["su_dmg2", "su_cd"], { "sum.dmg": .04, "sum.cd": .03 }, "star", "Stronger, sooner."],
    ["su_eternal", "dur", "Eternal Contract", P, 3, ["su_dur2"], { "sum.dur": 4 }, "scroll", "Contracts written to last."],
    ["su_master", "adv", "Master Summoner", L, 1, ["su_adv", "su_eternal"], { "sum.dmg": .1, "sum.cost": .05 }, "crown", "Every contract answers you first.", { hidden: 1 }],
    ["su_myth", "adv", "Lord of Beasts", M, 1, ["su_master", "su_acd"], { "sum.aCd": .1, "sum.dmg": .06 }, "paw", "Beasts bow before they are asked.", { hidden: 1 }]
  ],
  sage: [
    ["sg_aware", "aware", "Natural Energy Awareness", U, 3, [], { "sage.regen": .04 }, "leaf", "Feel the energy around you: faster chakra regen.", { gate: { sage: 1 } }],
    ["sg_balance", "aware", "Balance of Nature", U, 3, ["sg_aware"], { "sage.dr": .02 }, "harmony", "Rooted like the old trees. Less damage taken in Sage Mode.", { gate: { sage: 1 } }],
    ["sg_absorb", "aware", "Natural Energy Absorption", R, 3, ["sg_aware"], { "sage.absorb": .02 }, "drop", "Draw strength from every blow: part of the damage you deal in Sage Mode heals you.", { gate: { sage: 2 } }],
    ["sg_ctrl", "tech", "Sage Chakra Control", R, 3, ["sg_aware"], { "sage.jutsu": .04 }, "focus", "Natural energy in the technique. More technique damage in Sage Mode.", { gate: { sage: 2 } }],
    ["sg_str", "body", "Enhanced Physical Strength", R, 3, ["sg_aware"], { "sage.str": .05 }, "muscle", "Strength of the mountain. More melee damage in Sage Mode.", { gate: { sage: 2 } }],
    ["sg_sense", "aware", "Sage Sensory Enhancement", R, 3, ["sg_aware"], { "sage.sense": 6 }, "radar", "Feel every living thing nearby: a wider sensing range in Sage Mode.", { gate: { sage: 2 } }],
    ["sg_still", "aware", "Stillness Kata", R, 3, ["sg_sense"], { "sage.regen": .04 }, "lotus", "The stillness that gathers nature. Faster chakra regen.", { gate: { sage: 2 } }],
    ["sg_dur", "body", "Sage Durability", P, 3, ["sg_str"], { "sage.dr": .03 }, "rock", "Skin like stone in Sage Mode.", { gate: { sage: 3 } }],
    ["sg_reinf", "tech", "Natural Energy Reinforcement", P, 3, ["sg_absorb", "sg_ctrl"], { "sage.dmg": .03 }, "surge", "Nature reinforces everything you do in Sage Mode.", { gate: { sage: 3 } }],
    ["sg_amp", "tech", "Sage Technique Amplification", P, 3, ["sg_ctrl"], { "sage.jutsu": .04 }, "burst", "Techniques swollen with natural energy.", { gate: { sage: 3 } }],
    ["sg_perfect", "tech", "Perfect Sage Control", L, 1, ["sg_reinf", "sg_amp", "sg_dur"], { "sage.dmg": .05, "sage.dr": .04 }, "frog", "Natural energy with no risk at all.", { gate: { sage: 4 }, hidden: 1 }],
    ["sg_six", "tech", "Six Paths Harmony", M, 1, ["sg_perfect"], { "sage.dmg": .05, "sage.absorb": .02 }, "sun", "The final teaching of the Wandering Sage.", { gate: { sage: 6 }, hidden: 1 }]
  ],
  bl: [],
  sen: [
    ["sn_sense", "det", "Chakra Sensing", C, 5, [], { "sen.range": 4 }, "radar", "Feel chakra nearby: enemies show on your minimap from further away."],
    ["sn_wide", "det", "Wide Sensing", U, 3, ["sn_sense"], { "sen.range": 4 }, "radar", "Spread the net wider."],
    ["sn_echo", "det", "Echo Location", R, 3, ["sn_wide"], { "sen.range": 4 }, "wave", "Every footstep tells you where they are."],
    ["sn_veil", "det", "Veil Piercer", P, 1, ["sn_wide"], { "sen.veil": 1 }, "eye", "Hidden foes within your sensing range show on the minimap.", { hidden: 1 }],
    ["sn_danger", "inst", "Danger Sense", U, 3, ["sn_sense"], { "sen.danger": .06 }, "target", "The hair on your neck stands up: less damage from critical hits and bosses."],
    ["sn_predict", "inst", "Predictive Reflexes", R, 3, ["sn_danger"], { "sen.evade": .01 }, "ghost", "Move before they do: a chance to slip any hit."],
    ["sn_weak", "inst", "Weak Point Sight", R, 3, ["sn_sense"], { "sen.boss": .03 }, "focus", "Big foes have big weak points. More damage vs bosses."],
    ["sn_track", "inst", "Hunter's Mark", U, 3, ["sn_weak"], { "sen.hurt": .04 }, "target", "Smell the blood. More damage vs foes below 30% health."],
    ["sn_battle", "inst", "Battle Sense", P, 3, ["sn_predict", "sn_track"], { "sen.evade": .01, "sen.boss": .02 }, "burst", "The whole fight in your head at once."],
    ["sn_master", "det", "Sensory Mastery", L, 1, ["sn_battle", "sn_veil"], { "sen.range": 8, "sen.evade": .01 }, "crown", "Nothing moves unseen.", { hidden: 1 }],
    ["sn_myth", "inst", "Omniscient Field", M, 1, ["sn_master"], { "sen.hurt": .06, "sen.danger": .08 }, "sun", "You know the end of the fight before it starts.", { hidden: 1 }],
    ["sn_study", "intel", "Field Study", U, 3, ["sn_sense"], { "shin.xp": .015 }, "book", "Watch, learn, remember. More XP."],
    ["sn_scav", "intel", "Scavenger", U, 3, ["sn_study"], { "shin.ryo": .03 }, "coin", "Know where they hide their pay. More ryo."]
  ],
  ult: [
    ["u_gate", "root", "Ultimate Training", P, 3, [], { "ult.all": .01 }, "sun", "The road to an ultimate begins with everything at once: all damage and damage reduction.", { lvl: 60 }],
    ["u_second", "root", "Second Wind of the Leaf", P, 3, ["u_gate"], { "ult.last": .03 }, "leaf", "When you drop below 25% health, a burst of damage and resilience for 8 s (60 s)."],
    ["u_last", "art", "Will of Fire", L, 1, ["u_second", "d_last"], { "ult.last": .12 }, "flame", "Ultimate Art. The lower you fall, the brighter you burn.", { excl: "ult.art" }],
    ["u_form", "art", "Transcendent Form", L, 1, ["u_gate", "n_kage"], { "ult.form": .08 }, "kage", "Ultimate Art. Every transformation (beast cloak, Sage Mode, Gates) hits harder.", { excl: "ult.art" }],
    ["u_combo", "art", "Hundred-Hit Rhythm", L, 1, ["u_gate", "tk_relentless"], { "ult.combo": .3 }, "fist", "Ultimate Art. Every 10th consecutive hit lands with crushing force.", { excl: "ult.art" }],
    ["u_jcrit", "disc", "Heavenly Technique", L, 1, ["u_gate", "nk_explode"], { "ult.jcrit": .08 }, "star", "Ultimate Discipline. Techniques and thrown weapons sometimes land 1.5x.", { excl: "ult.disc" }],
    ["u_blade", "disc", "Moon-Splitting Edge", L, 1, ["u_gate", "k_iai"], { "ken.heavy": .15 }, "sword", "Ultimate Discipline. Sword heavy attacks that split the sky.", { excl: "ult.disc" }],
    ["u_storm", "disc", "Tempest Ascendant", L, 1, ["u_gate", "m_flash"], { "ult.chain": .12 }, "bolt", "Ultimate Discipline. Finish a full Flash-Step chain and hit harder for 4 s.", { excl: "ult.disc" }],
    ["u_guard", "disc", "Immovable Fortress", L, 1, ["u_gate", "d_adv"], { "ult.parryHeal": .05 }, "shield", "Ultimate Discipline. Every perfect block restores health.", { excl: "ult.disc" }],
    ["u_kage", "apex", "Kage's Mantle", M, 1, ["u_gate"], { "ult.all": .02 }, "kage", "Master two whole disciplines (any two capstones) and wear the mantle.",
      { any: ["t_cap", "j_cap", "n_cap", "s_cap", "g_grand", "k_master", "b_master", "c_perfect", "m_adv", "d_adv", "md_master", "su_master", "sg_perfect", "sn_master"], anyN: 2, hidden: 1 }],
    ["u_heart", "apex", "Heart of the Shinobi", M, 1, ["u_kage"], { "ult.all": .02, "def.dr": .02 }, "heart", "Everything you have learned, as one.", { hidden: 1, gate: { reb: 2 } }]
  ]
};
// Elemental Mastery: the same six-step path for each nature (the up86 affinities are its first step).
const EL = { fire: ["Fire", "n_fire", "flame", "Crimson Sun Ascension"], water: ["Water", "n_water", "drop", "Abyssal Tide Sovereign"], wind: ["Wind", "n_wind", "wind", "Heavenpiercer Gale"],
  lightning: ["Lightning", "n_light", "bolt", "Thousand Storm Crown"], earth: ["Earth", "n_earth", "rock", "Mountain King's Wrath"] };
for(const [el, [N, root, g, ult]] of Object.entries(EL)) NEW.el.push(
  [`e_${el}_cost`, el, `${N} Economy`, U, 3, [root], { [`el.${el}.cost`]: .04 }, g, `${N} Release jutsu cost less chakra.`],
  [`e_${el}_flow`, el, `${N} Overflow`, U, 3, [root], { [`el.${el}.refund`]: .04 }, g, `Part of the chakra of every ${N} Release cast flows back to you.`],
  [`e_${el}_cast`, el, `Swift ${N}`, R, 3, [`e_${el}_cost`], { [`el.${el}.cd`]: .03 }, "hourglass", `Faster casting: shorter ${N} Release cooldowns.`],
  [`e_${el}_res`, el, `${N} Ward`, R, 3, [root], { [`el.${el}.res`]: .04 }, "shield", `Knowing ${N} Release means knowing how to stand against it: less damage taken from ${N} Release attacks. Only ${N} Release: other elements, weapons and shuriken are not reduced.`],
  [`e_${el}_adv`, el, `Advanced ${N} Mastery`, P, 3, [`e_${el}_cast`, `e_${el}_flow`], { [`nin.${el}`]: .03 }, g, `${N} Release jutsu hit much harder.`],
  [`e_${el}_ult`, el, ult, L, 1, [`e_${el}_adv`], { [`el.${el}.ult`]: .12 }, "crown", `${N} element ultimate: ${N} Release jutsu at mastery 7+ deal much more damage.`, { hidden: 1 }]);
NEW.el.push(["e_conv", "harm", "Five Natures Convergence", M, 1, ["n_cap"], { "nin.elall": .05 }, "harmony", "Master two element ultimates and every nature answers as one.",
  { any: ["e_fire_ult", "e_water_ult", "e_wind_ult", "e_lightning_ult", "e_earth_ult"], anyN: 2, hidden: 1 }]);
// ---------------------------------------------------------------- learnable techniques (up103b: jutsu in the tree)
// Every jutsu in the game's JUTSU table that is not tied to a clan, a bloodline (Kekkei Genkai), an eye, a tailed beast,
// a custom/mythic build or the starter kit. Buying the node teaches the jutsu (it goes into profile.unlocked, the game's
// one record of known jutsu). The game's own paths still teach them for free (element mastery 3 / 6 / 9, the Forbidden
// Scroll, the sealed clone trial, owner tools): the node then shows as learned, at no SP. A learned jutsu node is permanent:
// a tree reset never refunds or removes it, and builds never carry it. See README "Jutsu in the tree".
//   [node id, jutsu id, category, branch, name, rarity, level, prerequisites, gate, extra]
export const JUTSU_FREE = { fire: "fireball", wind: "windblade", water: "el_water_1", earth: "el_earth_1", lightning: "el_lightning_1", yin: "el_yin_1" };  // game.js Gp: known while you have the affinity
export const JUTSU_STARTER = ["chakrablast", "palmstrike", "substitution", "shadowclone"];   // everyone knows these (game.js Mi + clone.js)
export const EL_JUTSU = {   // game.js x2 / Pu: el_<element>_<1..3>, taught free at element mastery 3 / 6 / 9 (Oh)
  fire: ["Fire Dragon Flame Bullet", "Great Fire Annihilation", "Blazing Meteor Rain"], water: ["Water Shark Bomb", "Water Prison Wave", "Great Waterfall Vortex"],
  wind: ["Pressure Blade", "Great Breakthrough", "Vacuum Sphere Barrage"], lightning: ["Lightning Blade", "Thunder Cage", "Kirin Strike"],
  earth: ["Earth Spike Field", "Earth Dome Wall", "Tectonic Earth Dragon"], yin: ["Mind Bind", "Shadow Nightmare", "Yin Seal: Void Mirage"] };
export const EL_MASTERY = [3, 6, 9];
const JROOT = { fire: ["n_fire", "e_fire_cost"], water: ["n_water", "e_water_cost"], wind: ["n_wind", "e_wind_cost"], lightning: ["n_light", "e_lightning_cost"], earth: ["n_earth", "e_earth_cost"], yin: ["g_basic"] };
const JGLYPH = { fire: "flame", water: "drop", wind: "wind", lightning: "bolt", earth: "rock", yin: "mask" };
export const JUTSU_ROWS = [];
for(const [el, names] of Object.entries(EL_JUTSU)){
  const N = el[0].toUpperCase() + el.slice(1), cat = el === "yin" ? "gen" : "el";
  names.forEach((name, i) => JUTSU_ROWS.push([`lj_${el}${i + 1}`, `el_${el}_${i + 1}`, cat, el, name, [U, R, P][i], [15, 35, 60][i],
    i ? [`lj_${el}${i}`] : JROOT[el].slice(), { el }, { g: JGLYPH[el], via: `${N} Release mastery ${EL_MASTERY[i]}`, el, tier: i + 1,
      desc: `${N} Release technique (tier ${i + 1}). Learn it here with Skill Points, or for free at ${N} Release mastery ${EL_MASTERY[i]}. Casting it needs the ${N} affinity.` }]));
}
JUTSU_ROWS.push(["lj_multiclone", "multiclone", "nin", "adv", "Multi Shadow Clone", L, 1, ["n_kage"], null,
  { g: "ghost", via: "the sealed clone trial", grantOnly: true, hidden: true,
    desc: "Sealed technique. It cannot be bought: pass the hidden Shadow Clone trial and it is written into your tree for free." }]);
for(const [id, jid, cat, br, name, rar, lvl, req, gate, x] of JUTSU_ROWS)
  NEW[cat].push([id, br, name, rar, 1, req, null, x.g, x.desc, { lvl, gate, hidden: x.hidden ? 1 : 0, jutsu: jid, grantOnly: !!x.grantOnly, via: x.via, jel: x.el || null, tier: x.tier || 0 }]);

// Bloodline: one branch per clan, usable only with that clan.
const BL = {
  uchiha: [["Tomoe Focus", { "tai.crit": .01 }, "eye"], ["Flame Lineage", { "nin.fire": .03 }, "flame"], ["Eye of Insight", { "shin.iframes": .02, "sen.evade": .02 }, "eye"]],
  hyuga: [["Gentle Fist Flow", { "tai.fist": .03 }, "hands"], ["Vital Sight", { "tai.crit": .01 }, "eye"], ["Rotation Mastery", { "def.block": .06, "def.knock": .15 }, "spiral"]],
  uzumaki: [["Vast Reserves", { "nin.chakra": .03 }, "vessel"], ["Sealing Vigor", { "shin.hp": .03 }, "seal"], ["Adamant Chains", { "gen.stun": .1, "nin.regen": .1 }, "chain"]],
  senju: [["Wood Vitality", { "med.regenPct": .0008 }, "leaf"], ["Hundred Healings", { "med.heal": .05 }, "heart"], ["Hashira Resolve", { "def.dr": .02, "shin.hp": .05 }, "mountain"]],
  nara: [["Shadow Reach", { "gen.stun": .06 }, "ghost"], ["Strategist", { "gen.vsStun": .04 }, "book"], ["Shadow Lord", { "gen.stun": .1, "gen.cd": .05 }, "ghost"]],
  kaguya: [["Bone Edge", { "tai.fist": .03 }, "kunai"], ["Dense Bones", { "tai.armor": .01 }, "skin"], ["Dance of Bones", { "tai.press": .015, "def.dr": .02 }, "spiral"]],
  inuzuka: [["Beast Mimicry", { "shin.speed": .01 }, "foot"], ["Pack Instinct", { "sum.dmg": .05 }, "paw"], ["Fang Over Fang", { "tai.aerial": .06, "sen.range": 5 }, "paw"]],
  yuki: [["Frost Mirror", { "nin.water": .03 }, "drop"], ["Cold Blood", { "gen.res": .05 }, "lotus"], ["Ice Sovereign", { "el.water.ult": .1, "nin.water": .03 }, "gem"]]
};
// every clan without its own branch above (Kaze, Mori, Akimichi, Gojo, Toji ...) shares this one
export const BL_OWN = Object.keys(BL);
const BL_OTHER = [["Inherited Talent", { "shin.hp": .02, "nin.chakra": .02 }, "dna"], ["Lineage Pride", { "tai.fist": .02, "nin.ninjutsu": .03 }, "star"], ["Awakened Blood", { "ult.all": .01, "def.dr": .015 }, "sun"]];
for(const [cl, rows] of Object.entries(BL)){
  const N = cl[0].toUpperCase() + cl.slice(1), ids = [`bl_${cl}1`, `bl_${cl}2`, `bl_${cl}3`];
  rows.forEach(([name, fx, g], i) => NEW.bl.push([ids[i], cl, name, [R, P, L][i], i < 2 ? 3 : 1, i ? [ids[i - 1]] : [], fx, g,
    `${N} bloodline. Only learnable, and only active, while your clan is ${N}.`, { gate: { bl: [cl] }, hidden: i === 2 ? 1 : 0 }]));
}
BL_OTHER.forEach(([name, fx, g], i) => NEW.bl.push([`bl_other${i + 1}`, "other", name, [R, P, L][i], i < 2 ? 3 : 1, i ? [`bl_other${i}`] : [], fx, g,
  "For every clan without its own branch. Only learnable, and only active, while your clan is one of those.", { gate: { bl: ["*"], blNot: BL_OWN.slice() }, hidden: i === 2 ? 1 : 0 }]));
// may this clan use a bloodline gate
export function blOk(g, clan){
  clan = String(clan || ""); if(!g || !g.bl) return true; if(!clan) return false;
  if(g.bl.includes(clan)) return true;
  return g.bl.includes("*") && !(g.blNot || []).includes(clan);
}

// ---------------------------------------------------------------- build the registry (normalise, layout)
const LEG_RAR = (n) => n.attr ? "common" : n.cap ? "legendary" : n.cost >= 8 ? "legendary" : n.cost >= 3 ? "rare" : n.cost >= 2 ? "uncommon" : "common";
export const NODES = {};
export const ORDER = [];
function addNode(n){
  if(NODES[n.id]) throw new Error("duplicate skill id " + n.id);
  NODES[n.id] = n; ORDER.push(n.id);
}
for(const o of LEGACY){
  const costs = Array.from({ length: o.max }, () => o.cost), lvls = Array.from({ length: o.max }, () => o.lvl);
  addNode({ id: o.id, cat: o.cat, br: o.br, name: o.name, desc: o.desc, g: o.g, pip: o.pip | 0, rar: LEG_RAR(o), max: o.max, costs, lvls, req: o.req.slice(),
    fx: o.fx, attr: o.attr || null, cap: !!o.cap, legacy: true, gate: null, excl: null, hidden: false, any: null, anyN: 0 });
}
// up103 skills cost twice the rarity base: a full first cycle (level 1000, about 4,100 SP) buys roughly half the skill
// tree (or one spec plus the attributes), and only several rebirths reach everything. up86 skills keep their old costs.
const NEW_COST = 2;
for(const [cat, rows] of Object.entries(NEW)) for(const [id, br, name, rar, max, req, fx, g, desc, o = {}] of rows){
  const R = RARITY[rar], lvl = o.lvl != null ? o.lvl : R.lvl;
  const costs = Array.from({ length: max }, (_, i) => Math.round(R.base * NEW_COST * (1 + .5 * i)));
  const lvls = Array.from({ length: max }, (_, i) => lvl + R.step * i);
  addNode({ id, cat, br, name, desc, g, pip: Math.min(3, R.n >= 3 ? R.n - 2 : 0), rar, max, costs, lvls, req: req.slice(), fx: fx || null, rk: o.rk || null,
    attr: null, cap: rar === "legendary" || rar === "mythic", legacy: false, gate: o.gate || null, excl: o.excl || null, hidden: !!o.hidden,
    any: o.any || null, anyN: o.anyN || 0, ...(o.jutsu ? { jutsu: o.jutsu, perm: true, grantOnly: !!o.grantOnly, via: o.via || "", jel: o.jel, tier: o.tier } : {}) });
}
// jutsu node lookups
export const JUTSU_NODE = Object.fromEntries(ORDER.filter((id) => NODES[id].jutsu).map((id) => [NODES[id].jutsu, id]));
export const isJutsu = (n) => !!(n && n.jutsu);
export const parseReq = (r) => { const [id, k] = String(r).split(":"); return { id, rank: Math.max(1, parseInt(k, 10) || 1) }; };
// effect of one node at rank r (cumulative)
export function rankFx(n, r){
  const out = {}; r = Math.max(0, Math.min(n.max, r | 0));
  if(n.rk){ for(let i = 0; i < r; i++) for(const k in n.rk[i]) out[k] = (out[k] || 0) + n.rk[i][k]; }
  else if(n.fx) for(const k in n.fx) out[k] = n.fx[k] * r;
  return out;
}
// what the next rank adds (for the UI: "exactly what changes")
export function nextFx(n, r){ if(r >= n.max) return {}; if(n.rk) return { ...n.rk[r] }; return { ...n.fx }; }
export const costOf = (n, r) => n.costs[Math.max(0, Math.min(n.max - 1, (r | 0) - 1))];           // SP for rank r (1-based)
export const lvlOf = (n, r) => n.lvls[Math.max(0, Math.min(n.max - 1, (r | 0) - 1))];
export const spentOf = (n, r) => { let s = 0; for(let i = 1; i <= Math.min(n.max, r); i++) s += costOf(n, i); return s; };
export const maxCost = (n) => spentOf(n, n.max);
// legacy compatibility for anything that read the up86 data
export const ATTR_LADDER = { str: ["t_cond1", "t_cond2", "t_cond3"], chk: ["n_res1", "n_res2", "n_res3"], agi: ["s_agi1", "s_agi2", "s_agi3"], vit: ["s_vit1", "s_vit2", "s_vit3"] };
export const ATTR_NAMES = { str: "STR", chk: "CHAKRA", agi: "AGI", vit: "VIT" };

// layout: branches are columns, depth inside the category is the row. World units (px at zoom 1).
export const LAYOUT = { col: 230, row: 150, top: 90, left: 40 };
for(const C of CATS){
  const ids = ORDER.filter((id) => NODES[id].cat === C.id), depth = {};
  const d = (id, seen = new Set()) => {
    if(depth[id] != null) return depth[id]; if(seen.has(id)) return 0; seen.add(id);
    const n = NODES[id]; let m = 0;
    for(const r of [...n.req, ...(n.any || [])]){ const q = parseReq(r).id; if(NODES[q] && NODES[q].cat === C.id) m = Math.max(m, d(q, seen) + 1); }
    return (depth[id] = m);
  };
  ids.forEach((id) => d(id));
  C.nodes = ids; C.brIds = C.br.map(([b]) => b);
  const groups = {};
  for(const id of ids){ const n = NODES[id], b = Math.max(0, C.brIds.indexOf(n.br)); n.depth = depth[id]; (groups[b + ":" + n.depth] = groups[b + ":" + n.depth] || []).push(id); }
  let maxD = 0;
  // a branch column widens when one depth row holds many skills (room for the names), per category
  C.col = Math.max(LAYOUT.col, ...Object.values(groups).map((l) => 100 * l.length));
  for(const [k, list] of Object.entries(groups)){
    const [b, dd] = k.split(":").map(Number); maxD = Math.max(maxD, dd);
    list.forEach((id, i) => { const n = NODES[id], span = Math.min(C.col * .84, 100 * (list.length - 1));
      n.x = LAYOUT.left + (b + .5) * C.col + (list.length > 1 ? -span / 2 + span * i / (list.length - 1) : 0);
      n.y = LAYOUT.top + dd * LAYOUT.row + (list.length > 2 && i % 2 ? 40 : 0); });
  }
  C.w = LAYOUT.left * 2 + C.br.length * C.col; C.h = LAYOUT.top * 2 + (maxD + 1) * LAYOUT.row;
}
export const CAT = Object.fromEntries(CATS.map((C) => [C.id, C]));
// node size by importance: radius in world px
export const radius = (n) => n.attr ? 30 : [22, 24, 26, 29, 34, 38][RARITY[n.rar].n];

// ---------------------------------------------------------------- presets (applied as far as the player's SP and level allow)
// entries: "cat:<id>" every node of that category (in unlock order, cheapest paths first), "<node>" max rank,
//          "<node>:<n>" up to rank n, "attr:<str|chk|agi|vit>:<n>" n points into that attribute ladder
export const PRESETS = [
  { id: "taijutsu", name: "Taijutsu Specialist", desc: "Fists, combos and counters, with enough body to take hits.", plan: ["attr:str:150", "cat:tai", "d_hp", "d_dr", "attr:vit:60", "s_vit1", "cat:mob"] },
  { id: "ninjutsu", name: "Ninjutsu Specialist", desc: "Big chakra, cheap techniques and every mastery rank.", plan: ["attr:chk:200", "cat:nin", "cat:cc", "attr:vit:40"] },
  { id: "speed", name: "Speed Specialist", desc: "Flash-Step chains, air control and sensing.", plan: ["attr:agi:200", "cat:mob", "cat:sen", "attr:str:50"] },
  { id: "defensive", name: "Defensive Specialist", desc: "Health, damage reduction, guard and self-healing.", plan: ["attr:vit:200", "cat:def", "cat:med", "attr:str:40"] },
  { id: "sword", name: "Sword Specialist", desc: "Kenjutsu first, then strength and counters.", plan: ["attr:str:120", "cat:ken", "t_guard", "t_parry", "tk_counter", "attr:agi:60", "cat:mob"] },
  { id: "elemental", name: "Elemental Specialist", desc: "Five natures and their ultimates.", plan: ["attr:chk:150", "cat:el", "n_power", "n_control", "n_seals", "attr:vit:40"] },
  { id: "balanced", name: "Balanced Shinobi", desc: "A little of everything: each attribute and the first steps of every tree.",
    plan: ["attr:str:50", "attr:chk:50", "attr:agi:50", "attr:vit:50", ...CATS.map((C) => C.nodes.filter((id) => NODES[id].depth <= 1 && !NODES[id].attr && !NODES[id].gate)).flat()] }
];

// ---------------------------------------------------------------- economy (for the README and the tests)
export function economy(){
  const per = {}; let all = 0, ladders = 0;
  let jt = 0; for(const id of ORDER){ const n = NODES[id], c = maxCost(n); if(n.jutsu){ if(!n.grantOnly) jt += c; continue; } if(n.attr){ ladders += c; continue; } per[n.cat] = (per[n.cat] || 0) + c; all += c; }
  return { perCategory: per, allSkills: all, attributeLadders: ladders, jutsuNodes: jt, nodes: ORDER.length };
}
// SP a character can have earned at most (used by the server check): levels, rebirths, milestones, the grant, plus slack
// for Scrolls of Mastery and reward codes.
export function earnedBound(level, reb){
  level = Math.max(1, Math.min(1000, Math.floor(Number(level) || 1))); reb = Math.max(0, Math.min(999, Math.floor(Number(reb) || 0)));
  const cycle = ECON.perLevel * 999 + ECON.perRebirth + ECON.milestoneSP * ECON.milestones.length;
  return ECON.perLevel * (level - 1) + reb * cycle + ECON.milestoneSP * ECON.milestones.filter((m) => m <= level).length
    + Math.min(ECON.grantMax, ECON.grantPerLevel * (reb ? 1000 : level) + ECON.grantPerRebirth * reb)
    + 600 + 3 * level + 100 * reb;   // slack: Scrolls of Mastery (+5), reward codes, owner gifts
}
