// skilltree_data.js - Shinobi Legacy: Remastered, up86 "Skill Tree" (data only, no logic, no DOM).
// Every tree, node, effect key, cap and the SP economy live here, so new trees / nodes / paths can be added without
// touching skilltree.js. A node:
//   id        unique across all trees (saved in profile.skills.nodes, never rename one)
//   name, desc
//   g         icon glyph (key of GLYPH below); the drawn icon is glyph + tier pips, unique per node (tested)
//   max       max rank            cost   SP per rank (number)          lvl  level needed to BUY a rank
//   req       prerequisites: ["id"] = that node unlocked (rank >= 1), ["id:25"] = that node at rank 25 or more
//   fx        effect per rank: { key: value }  (keys in EFFECTS; totals are summed over ranks, then capped)
//   x, y      position on the tree (0..100, 0 = top)
//   attr      "str" | "chk" | "agi" | "vit": an Attribute node (the old stat points live here now, 1 SP = +1)
//   cap       true on a tree's capstone
// Level requirements gate buying only: rebirth (level back to 1) never takes skills away.
export const VERSION = "sk86.1";
export const SAVE_V = 1;

// ---------------------------------------------------------------- SP economy
export const ECON = {
  perLevel: 3,                     // unchanged from the old stat points (game.js adds them on level up)
  perRebirth: 50,                  // unchanged (game.js P2)
  milestoneSP: 5,                  // new: +5 SP at each milestone level, once per rebirth cycle
  milestones: [10, 25, 50, 75, 100, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000],
  respecBase: 500, respecPerLevel: 100, respecMax: 200000,   // ryo; the first respec after the migration is free
  pointsCap: 3000                  // game.js caps profile.points (Xn.points); SP above it waits in skills.bank
};
export const respecCost = (level) => Math.min(ECON.respecMax, ECON.respecBase + ECON.respecPerLevel * Math.max(1, Math.floor(Number(level) || 1)));

// ---------------------------------------------------------------- effect keys
// kind: pct (+x%), neg (-x%), flat (+x), sec (+x s), perlvl (+x% per mastery level), attr (+x attribute)
// cap: the most all nodes together can give (PvP fairness); stack: where the game applies it
export const EFFECTS = {
  "attr.str": { kind: "attr", label: "STR", cap: 998, stack: "profile.attrs.str: melee x(1+0.08 STR)" },
  "attr.chk": { kind: "attr", label: "CHAKRA", cap: 998, stack: "profile.attrs.chk: max chakra +8, regen, jutsu x(1+0.07 CHK)" },
  "attr.agi": { kind: "attr", label: "AGI", cap: 998, stack: "profile.attrs.agi: speed, stamina, crit, shuriken" },
  "attr.vit": { kind: "attr", label: "VIT", cap: 998, stack: "profile.attrs.vit: max health +12, stamina regen" },
  "tai.melee": { kind: "pct", label: "melee damage", cap: .25 },
  "tai.crit": { kind: "pct", label: "crit chance", cap: .08 },
  "tai.critDmg": { kind: "pct", label: "crit damage", cap: .5 },
  "tai.combo": { kind: "neg", label: "light attack time (faster combos)", cap: .15 },
  "tai.heavy": { kind: "pct", label: "heavy attack damage", cap: .4 },
  "tai.guard": { kind: "neg", label: "guard stamina cost per blocked hit", cap: .4 },
  "tai.parry": { kind: "pct", label: "perfect-block (parry) window", cap: .5 },
  "tai.armor": { kind: "pct", label: "damage reduction", cap: .06 },
  "tai.finisher": { kind: "pct", label: "combo finisher (3rd hit) damage", cap: .5 },
  "nin.chakra": { kind: "pct", label: "max chakra", cap: .25 },
  "nin.regen": { kind: "pct", label: "chakra regen", cap: .45 },
  "nin.jutsu": { kind: "pct", label: "jutsu damage", cap: .25 },
  "nin.cost": { kind: "neg", label: "jutsu chakra cost", cap: .2 },
  "nin.cd": { kind: "neg", label: "jutsu cooldowns", cap: .15 },
  "nin.fire": { kind: "pct", label: "Fire Release damage", cap: .15 },
  "nin.water": { kind: "pct", label: "Water Release damage", cap: .15 },
  "nin.wind": { kind: "pct", label: "Wind Release damage", cap: .15 },
  "nin.earth": { kind: "pct", label: "Earth Release damage", cap: .15 },
  "nin.lightning": { kind: "pct", label: "Lightning Release damage", cap: .15 },
  "nin.elall": { kind: "pct", label: "damage of every elemental jutsu", cap: .1 },
  "shin.speed": { kind: "pct", label: "move speed", cap: .1 },
  "shin.stamina": { kind: "pct", label: "max stamina", cap: .3 },
  "shin.stamRegen": { kind: "pct", label: "stamina regen", cap: .3 },
  "shin.dodge": { kind: "neg", label: "dodge stamina cost", cap: .3 },
  "shin.iframes": { kind: "sec", label: "dodge invulnerability", cap: .08 },
  "shin.jump": { kind: "pct", label: "jump height", cap: .15 },
  "shin.dash": { kind: "pct", label: "dodge dash speed", cap: .15 },
  "shin.hp": { kind: "pct", label: "max health", cap: .25 },
  "shin.hpRegen": { kind: "flat", label: "health regen per second", cap: 3 },
  "shin.xp": { kind: "pct", label: "XP gained", cap: .15 },
  "shin.ryo": { kind: "pct", label: "ryo from enemies and missions", cap: .2 },
  "jr.mxp": { kind: "pct", label: "jutsu mastery XP per cast", cap: .75 },
  "jr.early": { kind: "pct", label: "mastery XP for jutsu below Adept (faster first ranks)", cap: .6 },
  "jr.lvdmg": { kind: "perlvl", label: "jutsu damage per mastery level", cap: .015 },
  "jr.lvcd": { kind: "perlvl", label: "jutsu cooldown reduction per mastery level", cap: .01 },
  "jr.adept": { kind: "pct", label: "damage of Adept-rank (mastery 3+) jutsu", cap: .15 },
  "jr.expert": { kind: "neg", label: "chakra cost of Expert-rank (mastery 5+) jutsu", cap: .1 },
  "jr.master": { kind: "neg", label: "cooldown of Master-rank (mastery 7+) jutsu", cap: .15 },
  "jr.grand": { kind: "pct", label: "damage of Grandmaster (mastery 10) jutsu", cap: .12 }
};
// Combined limits for everything the skill tree adds to one jutsu (on top of the game's own mastery / element bonuses).
export const JUTSU_LIMITS = { dmgMax: 1.4, costMin: .75, cdMin: .7 };

// ---------------------------------------------------------------- icon glyphs (24 x 24, stroked)
export const GLYPH = {
  fist: "M7 11V7a1.5 1.5 0 0 1 3 0v3M10 10V6a1.5 1.5 0 0 1 3 0v4M13 10V7a1.5 1.5 0 0 1 3 0v4M16 11V9a1.5 1.5 0 0 1 3 0v4c0 4-3 7-7 7h-1c-3 0-5-2-5-5v-3a1.5 1.5 0 0 1 3 0",
  muscle: "M5 15c0-4 2-8 5-9l2 3-2 2c2 0 4 1 5 3 2-1 4 0 4 3 0 3-3 4-7 4H8c-2 0-3-2-3-6z",
  flow: "M4 16c3-6 6-6 8 0s5 6 8 0M4 9c3-5 6-5 8 0s5 5 8 0",
  shield: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z",
  target: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10M12 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2",
  hammer: "M4 20l9-9M11 4l9 9-3 3-9-9z",
  clash: "M4 4l7 7M20 4l-7 7M4 20l6-6M20 20l-6-6M9 12h6",
  skin: "M6 4h12v6c0 6-3 9-6 10-3-1-6-4-6-10zM9 9h6M9 13h6",
  burst: "M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.5 3.5M15.5 15.5L19 19M19 5l-3.5 3.5M8.5 15.5L5 19M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6",
  bolt2: "M13 2L6 13h5l-2 9 9-13h-6z",
  mountain: "M2 20h20M5 20l7-14 7 14M9 13h6",
  crown: "M3 18l2-10 5 5 2-7 2 7 5-5 2 10z",
  orb: "M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16M8 12a4 4 0 0 1 8 0",
  wave: "M3 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0M3 17c2-3 4-3 6 0s4 3 6 0 4-3 6 0M3 7c2-3 4-3 6 0s4 3 6 0 4-3 6 0",
  seal: "M8 21V10l2-7 2 7v11M12 10l2-7 2 7v11M6 14h12",
  focus: "M12 2v4M12 18v4M2 12h4M18 12h4M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8",
  flame: "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 2 4 1-2 1-4 1-7z",
  drop: "M12 3l5 8a5.5 5.5 0 1 1-10 0z",
  wind: "M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7",
  rock: "M3 18l4-8 4 3 3-6 7 11z",
  bolt: "M13 2L5 14h6l-1 8 8-12h-6z",
  vessel: "M7 4h10l-1 4a6 6 0 1 1-8 0z",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7v5l3 3",
  surge: "M4 20c4-2 6-6 6-10M20 20c-4-2-6-6-6-10M12 3v17M8 7l4-4 4 4",
  kage: "M3 14h18M6 14l6-9 6 9M5 18h14M9 14v4M15 14v4",
  harmony: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 3a4.5 4.5 0 0 1 0 9 4.5 4.5 0 0 0 0 9",
  foot: "M8 3h5v9l6 3v4H6l1-7z",
  heart: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
  wing: "M3 14c4 0 7-3 9-8 1 5 4 8 9 8-4 2-6 4-9 6-3-2-5-4-9-6z",
  lungs: "M12 4v8M12 12c-2 0-3 1-5 1-2 0-3 2-3 5 0 2 2 2 4 1 2-1 4-3 4-7zM12 12c2 0 3 1 5 1 2 0 3 2 3 5 0 2-2 2-4 1-2-1-4-3-4-7z",
  dodge: "M5 19l4-14M10 19l4-14M15 19l4-14",
  stamina: "M4 8h14v8H4zM18 11h2v2h-2zM6 10h4v4H6z",
  dash: "M3 12h10M3 8h6M3 16h6M13 7l6 5-6 5z",
  cross: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  book: "M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13",
  coin: "M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16M12 8v8M9.5 10h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4",
  ghost: "M6 20V10a6 6 0 0 1 12 0v10l-2-2-2 2-2-2-2 2-2-2zM10 10h.01M14 10h.01",
  shuriken: "M12 2l2 7 7-2-5 5 5 5-7-2-2 7-2-7-7 2 5-5-5-5 7 2zM12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 1 0 0-3",
  scroll: "M6 4h10a2 2 0 0 1 2 2v12a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2zM9 8h6M9 12h6M9 16h4",
  hands: "M7 20v-8l3-8 2 8M17 20v-8l-3-8-2 8M7 14h10",
  gem: "M6 4h12l3 5-9 11L3 9zM3 9h18M9 4l3 16M15 4l-3 16",
  star: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z",
  hourglass: "M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9",
  spiral: "M12 12a1.5 1.5 0 1 1 1.5 1.5A3 3 0 1 1 9 12a4.5 4.5 0 1 1 4.5 4.5A6 6 0 1 1 6 12a7.5 7.5 0 1 1 7.5 7.5",
  eye: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6",
  lotus: "M12 20c-5 0-8-3-9-6 3 0 6 1 9 6 3-5 6-6 9-6-1 3-4 6-9 6zM12 20c-3-3-3-9 0-14 3 5 3 11 0 14",
  library: "M4 20h16M5 20V8l7-4 7 4v12M9 20v-7M12 20v-7M15 20v-7"
};
// Drawn icon: glyph + 0..3 tier pips (bottom right). skilltree.js builds the <svg> from this.
export function iconSvg(node){
  const p = GLYPH[node.g] || GLYPH.star, pips = Math.max(0, Math.min(3, node.pip | 0));
  let dots = "";
  for(let i = 0; i < pips; i++) dots += `<circle cx="${20 - i * 3.2}" cy="21" r="1.1" fill="currentColor" stroke="none"/>`;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/>${dots}</svg>`;
}

// ---------------------------------------------------------------- trees
const A = (id, name, attr, pip, max, lvl, req, x, y, g, desc) => ({ id, name, g, pip, attr, max, cost: 1, lvl, req, fx: { ["attr." + attr]: 1 }, x, y, desc });
export const TREES = [
  { id: "tai", name: "Taijutsu", short: "TAI", color: "#f0a640", color2: "#ffd27a", glyph: "fist",
    blurb: "Physical combat, martial arts and melee upgrades. Strength (STR) is trained here.",
    nodes: [
      A("t_cond1", "Body Conditioning I", "str", 1, 25, 1, [], 50, 7, "muscle", "Push-ups on knuckles and laps of the village wall. Each rank is +1 STR (melee and heavy damage)."),
      { id: "t_fist", name: "Iron Fist", g: "fist", max: 5, cost: 2, lvl: 3, req: ["t_cond1"], fx: { "tai.melee": .02 }, x: 25, y: 23, desc: "Strike through the target, not at it." },
      { id: "t_flow", name: "Flowing Strikes", g: "flow", max: 5, cost: 2, lvl: 5, req: ["t_cond1"], fx: { "tai.combo": .02 }, x: 50, y: 25, desc: "Each blow sets up the next. Your light combo plays faster." },
      { id: "t_guard", name: "Iron Guard", g: "shield", max: 5, cost: 1, lvl: 5, req: ["t_cond1"], fx: { "tai.guard": .06 }, x: 75, y: 23, desc: "Take hits on the forearms. Blocked hits drain less stamina." },
      { id: "t_vital", name: "Vital Points", g: "target", max: 5, cost: 2, lvl: 12, req: ["t_fist"], fx: { "tai.crit": .01 }, x: 10, y: 40, desc: "Know where the body breaks. More critical hits." },
      { id: "t_heavy", name: "Crushing Blow", g: "hammer", max: 5, cost: 2, lvl: 12, req: ["t_fist"], fx: { "tai.heavy": .06 }, x: 32, y: 42, desc: "Plant, turn, explode. Your heavy attack hits harder." },
      A("t_cond2", "Body Conditioning II", "str", 2, 225, 15, ["t_cond1:25"], 50, 44, "muscle", "Boulder carries up the cliff path. Each rank is +1 STR. Needs Body Conditioning I at rank 25."),
      { id: "t_parry", name: "Perfect Timing", g: "clash", max: 5, cost: 2, lvl: 15, req: ["t_guard"], fx: { "tai.parry": .1 }, x: 68, y: 42, desc: "Read the strike before it lands. A longer window for perfect blocks." },
      { id: "t_skin", name: "Hardened Skin", g: "skin", max: 4, cost: 2, lvl: 20, req: ["t_guard"], fx: { "tai.armor": .01 }, x: 90, y: 40, desc: "Iron-sand conditioning. Take less damage from every hit." },
      { id: "t_relent", name: "Relentless", g: "burst", max: 5, cost: 2, lvl: 25, req: ["t_vital"], fx: { "tai.critDmg": .1 }, x: 12, y: 58, desc: "When you find the opening, make it count. Critical hits deal more damage." },
      { id: "t_tempo", name: "Lightning Tempo", g: "bolt2", max: 3, cost: 3, lvl: 30, req: ["t_flow", "t_heavy"], fx: { "tai.combo": .015 }, x: 36, y: 60, desc: "Speed and weight together. Even faster light combos." },
      { id: "t_fort", name: "Immovable Stance", g: "mountain", max: 2, cost: 3, lvl: 35, req: ["t_skin", "t_parry"], fx: { "tai.armor": .01 }, x: 80, y: 58, desc: "Root your feet like a mountain. More damage reduction." },
      { id: "t_master", name: "Fist Master", g: "crown", max: 5, cost: 3, lvl: 45, req: ["t_tempo", "t_relent"], fx: { "tai.melee": .03 }, x: 26, y: 76, desc: "Your hands are your finest weapons. More melee damage." },
      A("t_cond3", "Body Conditioning III", "str", 3, 748, 40, ["t_cond2:225"], 54, 78, "muscle", "Training under the waterfall until the river gives up. Each rank is +1 STR. Needs Body Conditioning II at rank 225."),
      { id: "t_cap", name: "Thousand-Fist Finale", g: "star", cap: true, max: 1, cost: 8, lvl: 60, req: ["t_master", "t_fort"], fx: { "tai.finisher": .4 }, x: 70, y: 92, desc: "Capstone. The last hit of your light combo lands with everything you have: +40% finisher damage." }
    ] },
  { id: "nin", name: "Ninjutsu", short: "NIN", color: "#4db5ff", color2: "#9fd8ff", glyph: "orb",
    blurb: "Chakra control, elemental techniques and chakra upgrades. Chakra (CHK) is trained here.",
    nodes: [
      A("n_res1", "Chakra Reserves I", "chk", 1, 25, 1, [], 50, 7, "orb", "Meditate until your chakra settles. Each rank is +1 CHAKRA (max chakra, regen, jutsu damage)."),
      { id: "n_flow", name: "Chakra Flow", g: "wave", max: 5, cost: 1, lvl: 3, req: ["n_res1"], fx: { "nin.regen": .05 }, x: 18, y: 20, desc: "Let it move like a river. Faster chakra regen." },
      { id: "n_power", name: "Focused Release", g: "focus", max: 5, cost: 2, lvl: 5, req: ["n_res1"], fx: { "nin.jutsu": .02 }, x: 34, y: 30, desc: "Gather it to a single point before you let go. More jutsu damage." },
      { id: "n_control", name: "Chakra Control", g: "seal", max: 5, cost: 2, lvl: 5, req: ["n_res1"], fx: { "nin.cost": .02 }, x: 66, y: 30, desc: "Leaf-on-the-forehead practice. Jutsu cost less chakra." },
      { id: "n_vessel", name: "Deep Vessel", g: "vessel", max: 5, cost: 2, lvl: 20, req: ["n_flow"], fx: { "nin.chakra": .04 }, x: 8, y: 40, desc: "Your pool runs deeper than your body. More max chakra." },
      A("n_res2", "Chakra Reserves II", "chk", 2, 225, 15, ["n_res1:25"], 50, 46, "lotus", "Breathe with the tides. Each rank is +1 CHAKRA. Needs Chakra Reserves I at rank 25."),
      { id: "n_fire", name: "Fire Affinity", g: "flame", max: 3, cost: 2, lvl: 12, req: ["n_power"], fx: { "nin.fire": .03 }, x: 24, y: 50, desc: "Breathe heat from the gut. Fire Release jutsu hit harder." },
      { id: "n_light", name: "Lightning Affinity", g: "bolt", max: 3, cost: 2, lvl: 12, req: ["n_power"], fx: { "nin.lightning": .03 }, x: 37, y: 60, desc: "Chakra that snaps. Lightning Release jutsu hit harder." },
      { id: "n_water", name: "Water Affinity", g: "drop", max: 3, cost: 2, lvl: 12, req: ["n_control"], fx: { "nin.water": .03 }, x: 62, y: 60, desc: "Shape it, then let it crash. Water Release jutsu hit harder." },
      { id: "n_earth", name: "Earth Affinity", g: "rock", max: 3, cost: 2, lvl: 12, req: ["n_control"], fx: { "nin.earth": .03 }, x: 77, y: 48, desc: "Heavy and patient chakra. Earth Release jutsu hit harder." },
      { id: "n_wind", name: "Wind Affinity", g: "wind", max: 3, cost: 2, lvl: 12, req: ["n_control"], fx: { "nin.wind": .03 }, x: 91, y: 38, desc: "Sharpen chakra to an edge. Wind Release jutsu hit harder." },
      { id: "n_surge", name: "Chakra Surge", g: "surge", max: 4, cost: 2, lvl: 35, req: ["n_vessel"], fx: { "nin.regen": .05 }, x: 12, y: 68, desc: "Your reserves refill like a spring tide. Even faster chakra regen." },
      { id: "n_seals", name: "Swift Seals", g: "hands", max: 5, cost: 3, lvl: 30, req: ["n_control"], fx: { "nin.cd": .02 }, x: 80, y: 72, desc: "Hand seals faster than the eye. Shorter jutsu cooldowns." },
      A("n_res3", "Chakra Reserves III", "chk", 3, 748, 40, ["n_res2:225"], 50, 80, "spiral", "Your chakra hums even in sleep. Each rank is +1 CHAKRA. Needs Chakra Reserves II at rank 225."),
      { id: "n_kage", name: "Kage-Level Ninjutsu", g: "kage", max: 5, cost: 3, lvl: 45, req: ["n_power"], fx: { "nin.jutsu": .03 }, x: 28, y: 84, desc: "Techniques worthy of a Kage. Much more jutsu damage." },
      { id: "n_cap", name: "Elemental Harmony", g: "harmony", cap: true, max: 1, cost: 8, lvl: 60, req: ["n_seals", "n_surge", "n_kage"], fx: { "nin.elall": .06, "nin.cost": .05 }, x: 64, y: 94, desc: "Capstone. All five natures answer you at once: +6% damage on every elemental jutsu and -5% chakra cost." }
    ] },
  { id: "shin", name: "Shinobi", short: "SHI", color: "#4fd18b", color2: "#a6f0c6", glyph: "shuriken",
    blurb: "General shinobi progression: movement, fundamentals and passives. Agility (AGI) and Vitality (VIT) are trained here.",
    nodes: [
      A("s_agi1", "Agility Training I", "agi", 1, 25, 1, [], 30, 7, "foot", "Tree-hopping drills. Each rank is +1 AGI (speed, stamina, crit chance)."),
      A("s_vit1", "Vitality Training I", "vit", 1, 25, 1, [], 70, 7, "heart", "Cold-river endurance. Each rank is +1 VIT (max health, stamina regen)."),
      { id: "s_swift", name: "Swift Feet", g: "dash", max: 5, cost: 2, lvl: 3, req: ["s_agi1"], fx: { "shin.speed": .01 }, x: 12, y: 20, desc: "Light steps, long strides. Faster movement." },
      { id: "s_leap", name: "Cloud Leap", g: "wing", max: 5, cost: 1, lvl: 5, req: ["s_agi1"], fx: { "shin.jump": .03 }, x: 42, y: 23, desc: "Push off with chakra in your soles. Higher jumps." },
      { id: "s_wind", name: "Second Wind", g: "lungs", max: 5, cost: 1, lvl: 3, req: ["s_vit1"], fx: { "shin.stamRegen": .06 }, x: 58, y: 23, desc: "Breathe in through the nose, out through the fight. Faster stamina regen." },
      { id: "s_tough", name: "Toughness", g: "skin", max: 5, cost: 2, lvl: 5, req: ["s_vit1"], fx: { "shin.hp": .03 }, x: 88, y: 20, desc: "Shrug it off. More max health.", pip: 1 },
      A("s_agi2", "Agility Training II", "agi", 2, 225, 15, ["s_agi1:25"], 30, 40, "foot", "Running on water at full sprint. Each rank is +1 AGI. Needs Agility Training I at rank 25."),
      A("s_vit2", "Vitality Training II", "vit", 2, 225, 15, ["s_vit1:25"], 70, 40, "heart", "Fasting and mountain marches. Each rank is +1 VIT. Needs Vitality Training I at rank 25."),
      { id: "s_dodge", name: "Shadow Step", g: "dodge", max: 5, cost: 2, lvl: 12, req: ["s_swift"], fx: { "shin.dodge": .05 }, x: 9, y: 42, desc: "Move only as much as you need. Dodges cost less stamina." },
      { id: "s_endure", name: "Endurance", g: "stamina", max: 5, cost: 1, lvl: 12, req: ["s_wind"], fx: { "shin.stamina": .05 }, x: 50, y: 42, desc: "Last longer than they do. More max stamina." },
      { id: "s_mend", name: "Field Medicine", g: "cross", max: 4, cost: 2, lvl: 20, req: ["s_tough"], fx: { "shin.hpRegen": .5 }, x: 91, y: 42, desc: "Patch yourself up between blows. Regenerate health over time." },
      { id: "s_dash", name: "Flash Dash", g: "bolt2", max: 5, cost: 2, lvl: 20, req: ["s_dodge", "s_leap"], fx: { "shin.dash": .03 }, x: 20, y: 58, desc: "Vanish and reappear. Your dodge dash moves faster and farther.", pip: 1 },
      { id: "s_scholar", name: "Shinobi Scholar", g: "book", max: 5, cost: 3, lvl: 25, req: ["s_endure"], fx: { "shin.xp": .03 }, x: 50, y: 60, desc: "Learn from every fight. More XP from everything." },
      { id: "s_vit3", name: "Vitality Training III", g: "heart", pip: 3, attr: "vit", max: 748, cost: 1, lvl: 40, req: ["s_vit2:225"], fx: { "attr.vit": 1 }, x: 82, y: 62, desc: "A body that refuses to fall. Each rank is +1 VIT. Needs Vitality Training II at rank 225." },
      { id: "s_ghost", name: "Afterimage", g: "ghost", max: 3, cost: 3, lvl: 35, req: ["s_dash"], fx: { "shin.iframes": .02 }, x: 10, y: 74, desc: "They hit the place you were. Longer dodge invulnerability." },
      A("s_agi3", "Agility Training III", "agi", 3, 748, 40, ["s_agi2:225"], 34, 76, "foot", "Faster than the body allows. Each rank is +1 AGI. Needs Agility Training II at rank 225."),
      { id: "s_fortune", name: "Mercenary's Luck", g: "coin", max: 5, cost: 2, lvl: 25, req: ["s_scholar"], fx: { "shin.ryo": .04 }, x: 66, y: 84, desc: "Bounties pay better when you know who to ask. More ryo from enemies and missions." },
      { id: "s_cap", name: "Way of the Shinobi", g: "shuriken", cap: true, max: 1, cost: 8, lvl: 60, req: ["s_ghost", "s_mend"], fx: { "shin.speed": .05, "shin.hp": .1 }, x: 46, y: 93, desc: "Capstone. The fundamentals, perfected: +5% move speed and +10% max health." }
    ] },
  { id: "jr", name: "Jutsu Ranks", short: "RNK", color: "#b37bff", color2: "#dcc2ff", glyph: "scroll",
    blurb: "Ability ranks and advanced jutsu progression. Builds on each jutsu's mastery rank (Novice, Adept, Expert, Master, Grandmaster).",
    nodes: [
      { id: "j_study", name: "Jutsu Study", g: "scroll", max: 5, cost: 1, lvl: 1, req: [], fx: { "jr.mxp": .05 }, x: 50, y: 8, desc: "Read the scroll twice. More mastery XP every time you cast." },
      { id: "j_basics", name: "Hand Seal Basics", g: "hands", pip: 1, max: 3, cost: 1, lvl: 3, req: ["j_study"], fx: { "jr.early": .2 }, x: 24, y: 24, desc: "Drill the fundamentals. New jutsu (below Adept) gain mastery faster, so the first ranks come sooner." },
      { id: "j_refine", name: "Refinement", g: "gem", max: 5, cost: 2, lvl: 8, req: ["j_study"], fx: { "jr.lvdmg": .0015 }, x: 50, y: 28, desc: "Polish every technique you know. Extra jutsu damage for each mastery level the jutsu has." },
      { id: "j_rhythm", name: "Casting Rhythm", g: "hourglass", max: 5, cost: 2, lvl: 8, req: ["j_study"], fx: { "jr.lvcd": .001 }, x: 76, y: 24, desc: "Find the beat between techniques. Shorter cooldowns for each mastery level the jutsu has." },
      { id: "j_scholar", name: "Scroll Scholar", g: "library", max: 5, cost: 2, lvl: 15, req: ["j_basics"], fx: { "jr.mxp": .05 }, x: 14, y: 46, desc: "The archives are your second home. Even more mastery XP per cast." },
      { id: "j_adept", name: "Adept's Edge", g: "star", pip: 1, max: 3, cost: 2, lvl: 12, req: ["j_refine"], fx: { "jr.adept": .03 }, x: 40, y: 46, desc: "Jutsu at Adept rank (mastery 3) or higher deal more damage." },
      { id: "j_flow", name: "Unbroken Flow", g: "flow", pip: 2, max: 5, cost: 2, lvl: 25, req: ["j_rhythm"], fx: { "jr.lvcd": .001 }, x: 88, y: 46, desc: "One technique flows into the next. More cooldown reduction per mastery level." },
      { id: "j_deep", name: "Deep Mastery", g: "eye", max: 5, cost: 3, lvl: 35, req: ["j_adept", "j_scholar"], fx: { "jr.lvdmg": .0015 }, x: 18, y: 66, desc: "See the technique's true shape. More damage per mastery level." },
      { id: "j_expert", name: "Expert's Economy", g: "coin", pip: 2, max: 3, cost: 2, lvl: 20, req: ["j_adept"], fx: { "jr.expert": .03 }, x: 42, y: 64, desc: "No wasted chakra. Jutsu at Expert rank (mastery 5) or higher cost less." },
      { id: "j_tempo", name: "Master's Tempo", g: "clock", max: 3, cost: 3, lvl: 30, req: ["j_rhythm", "j_expert"], fx: { "jr.master": .03 }, x: 68, y: 64, desc: "Jutsu at Master rank (mastery 7) or higher come back sooner." },
      { id: "j_grand", name: "Grandmaster's Seal", g: "seal", pip: 2, max: 3, cost: 3, lvl: 45, req: ["j_tempo", "j_deep"], fx: { "jr.grand": .04 }, x: 40, y: 82, desc: "Grandmaster jutsu (mastery 10) strike with their full weight." },
      { id: "j_cap", name: "Living Library", g: "book", pip: 3, cap: true, max: 1, cost: 8, lvl: 60, req: ["j_grand", "j_flow"], fx: { "jr.mxp": .25, "jr.adept": .05, "jr.master": .04 }, x: 66, y: 93, desc: "Capstone. Every technique you have ever learned, at your fingertips: +25% mastery XP, +5% damage on Adept+ jutsu and -4% cooldown on Master+ jutsu." }
    ] }
];
// Fill defaults (pip for attribute nodes comes from the constructor above).
for(const T of TREES) for(const n of T.nodes){ n.tree = T.id; if(n.pip == null) n.pip = 0; if(!n.req) n.req = []; }
export const NODES = Object.fromEntries(TREES.flatMap(T => T.nodes.map(n => [n.id, n])));
// Attribute ladders in buy order (I -> II -> III); old stat points convert into these 1:1.
export const ATTR_LADDER = { str: ["t_cond1", "t_cond2", "t_cond3"], chk: ["n_res1", "n_res2", "n_res3"], agi: ["s_agi1", "s_agi2", "s_agi3"], vit: ["s_vit1", "s_vit2", "s_vit3"] };
export const ATTR_NAMES = { str: "STR", chk: "CHAKRA", agi: "AGI", vit: "VIT" };
export const parseReq = (r) => { const [id, k] = String(r).split(":"); return { id, rank: Math.max(1, parseInt(k, 10) || 1) }; };
