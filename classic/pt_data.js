// pt_data.js - Shinobi Legacy: Remastered, up105 "Living Weapon Partners" data (pure data, no DOM / THREE).
// Every number that balances partners lives here. Original characters, names and terms only.
// Shared by the client (pt.js / pt_ui.js) and, through up105/tools/build_worker.py, by the worker's PT block, so the
// server checks the same tree costs, bond ranks and damage bounds as the client.
export const SAVE_V = 1;

/* ------------------------------------------------------------------ rarity, personalities (AI styles) */
export const RARITY = {
  rare:      { name: "Rare",      col: "#5fb0ff", dmg: 1.00, hp: 1.00 },
  epic:      { name: "Epic",      col: "#b070ff", dmg: 1.06, hp: 1.08 },
  legendary: { name: "Legendary", col: "#ffb040", dmg: 1.12, hp: 1.15 },
};
// Each AI style: how often it decides (s), how far it will go for a fight, how hard it hits, when it switches to
// protecting the player, what it targets. All configurable; "balanced" assists and never plays the fight for you.
export const PERS = {
  aggressive: { name: "Aggressive", interval: .28, engage: 14, leash: 18, dmgMul: 1.0,  atkGap: .55, ability: .75, guardHp: .22, stayNear: 0,   target: "nearPartner",
    blurb: "Charges in first, chains combos and specials, only falls back when you are close to going down." },
  defensive:  { name: "Defensive",  interval: .32, engage: 8,  leash: 10, dmgMul: .80,  atkGap: .75, ability: .5,  guardHp: .55, stayNear: 3.2, target: "nearPlayer",
    blurb: "Stays at your side, takes on whatever comes at you, blocks and intercepts. Hits less often." },
  tactical:   { name: "Tactical",   interval: .30, engage: 13, leash: 15, dmgMul: .90,  atkGap: .62, ability: .65, guardHp: .38, stayNear: 0,   target: "threat",
    blurb: "Picks targets: the weakest, the one attacking you, ranged foes. Saves specials for stunned or grouped foes." },
  balanced:   { name: "Balanced",   interval: .35, engage: 11, leash: 13, dmgMul: .85,  atkGap: .68, ability: .55, guardHp: .40, stayNear: 0,   target: "assist",
    blurb: "Helps with what you are fighting and with what attacks you, but leaves the fight to you." },
};
export const PERS_IDS = Object.keys(PERS);

/* ------------------------------------------------------------------ the launch roster */
// ap = appearance for the game's own character builder (buildCharacter); acc = extra procedural pieces pt.js adds.
// weapon = the weapon form: up104 category + a procedural model description (pt.js builds it).
// special = the signature ability in human form. lines = dialogue (text bubbles, optional browser speech).
export const PARTNERS = [
  { id: "kaen", name: "Kaen Hibari", title: "The Ember Edge", rarity: "legendary", pers: "aggressive", cat: "katana", col: "#ff5a3a", glow: "#ffb38a",
    spec: "Burst duelist: dashes through foes and finishes them in one draw.",
    bio: "A blade forged in a kiln that never cooled. Kaen took a human shape to see the world she was made to cut through. Proud, fast to laugh, faster to draw.",
    ap: { body: "female", build: "slim", hairstyle: "ponytail", hair: "#8a1c12", skin: "#f3d2b6", outfit: "#2a1416", face: "sharp", headband: "arm", village: "leaf" },
    acc: { scarf: "#ff5a3a", sash: "#ffb040", eye: "#ff7a3a", pauldron: "#3a1a18", sigil: "katana", trim: "#ffb040", pin: ["ribbon", "#ff5a3a"] },
    weapon: { id: "pt_kaen", name: "Hibari Edge", model: "katana", blade: "#ffd2b8", edge: "#ff5a3a", grip: "#3a1a18", guard: "#ffb040", len: 1.15 },
    voice: { pitch: 1.25, rate: 1.1 },
    special: { id: "kaen_s", name: "Cinder Draw", arch: "dash", mult: 2.1, cd: 7, range: 7, burn: .5 },
    lines: { summon: ["Finally. Point me at something.", "Edge is warm. Let's go."], dismiss: ["Call me when it gets interesting."],
      transform: ["Hold tight, don't drop me!", "Draw me like you mean it!"], human: ["My turn to move."],
      victory: ["Too slow, all of them.", "Not even a scratch on my edge."], defeat: ["Get up. We're not done."],
      boss: ["Now THAT is worth cutting.", "Big one. Mine."], combo: ["Ha! Again!", "That's the rhythm!"], danger: ["Back off them!", "Hey! Behind you!"],
      resonance: ["I can feel your pulse in the steel!", "Burn with me!"], idle: ["Your stance is sloppy. I like it.", "Think the kiln still remembers me?"],
      bond: ["...You don't fight like the others who held me.", "Partner. Yeah, that word fits."] } },
  { id: "gonta", name: "Gonta Iwakura", title: "The Stonewall", rarity: "epic", pers: "defensive", cat: "great", col: "#c98a3a", glow: "#ffd9a0",
    spec: "Bulwark: plants himself between you and danger and breaks guards.",
    bio: "Once a cleaver hung above a mountain gate. Gonta protected that gate for a hundred winters and protects you now. Slow to speak, slower to move aside.",
    ap: { body: "male", build: "heavy", hairstyle: "short", hair: "#3a2a1a", skin: "#c99a72", outfit: "#4a3a2a", face: "strong", headband: "forehead", village: "stone" },
    acc: { scarf: null, sash: "#c98a3a", eye: "#ffd27a", pauldron: "#6a5a4a", sigil: "great", bracers: "#6a5a4a", trim: "#c98a3a", plate: "#7a6a58" },
    weapon: { id: "pt_gonta", name: "Bulwark Cleaver", model: "great", blade: "#c8c2b4", edge: "#ffd27a", grip: "#3a2a1a", guard: "#6a5a4a", len: 1.45 },
    voice: { pitch: .7, rate: .85 },
    special: { id: "gonta_s", name: "Bedrock Slam", arch: "slam", mult: 2.0, cd: 9, range: 3.4, stun: .9 },
    lines: { summon: ["I'm here.", "Stand behind me."], dismiss: ["I'll be close."], transform: ["Lift with your legs.", "Swing me. I won't break."], human: ["My shoulders, then."],
      victory: ["The gate holds.", "Quiet again."], defeat: ["Breathe. I have you."], boss: ["A mountain. We've moved those."], combo: ["Good.", "Strong."],
      danger: ["Behind me. Now.", "I'll take that hit."], resonance: ["Feel the weight move with you.", "Like the old gate. Unmoving."], idle: ["...", "The wind smells like snow."],
      bond: ["You remind me why the gate mattered.", "Rest. I'm watching."] } },
  { id: "toma", name: "Toma Sazanami", title: "The Tidecaller", rarity: "epic", pers: "tactical", cat: "spear", col: "#3aa8d8", glow: "#a6e4ff",
    spec: "Strategist: controls space, pulls foes into lines and picks off casters.",
    bio: "A pike that served harbour captains for generations. Toma reads a fight like a tide chart and is annoyingly often right.",
    ap: { body: "male", build: "slim", hairstyle: "swept", hair: "#1a3a5a", skin: "#e8c8a8", outfit: "#16324a", face: "sharp", headband: "neck", village: "mist" },
    acc: { scarf: "#a6e4ff", sash: "#3aa8d8", eye: "#7ad8ff", pauldron: null, sigil: "spear", glasses: "#a6e4ff", trim: "#a6e4ff", pin: ["wave", "#3aa8d8"] },
    weapon: { id: "pt_toma", name: "Tidecaller Pike", model: "spear", blade: "#d8f2ff", edge: "#3aa8d8", grip: "#16324a", guard: "#a6e4ff", len: 1.9 },
    voice: { pitch: 1.0, rate: 1.0 },
    special: { id: "toma_s", name: "Tide Lance", arch: "line", mult: 1.9, cd: 8, range: 8, pierce: 1 },
    lines: { summon: ["Let's see the board.", "Positions, please."], dismiss: ["I'll keep the notes."], transform: ["Extend. Thrust. Breathe.", "Use the reach I give you."],
      human: ["I'll flank."], victory: ["As predicted.", "Clean. Mostly."], defeat: ["Regroup. We adjust."], boss: ["Big tells. Watch the shoulders.", "Patience. Find the opening."],
      combo: ["Textbook.", "That line was perfect."], danger: ["Caster on the left!", "Too many, pull back!"], resonance: ["The current is ours.", "High tide."],
      idle: ["Did you know spears outnumbered swords ten to one?", "I'd sharpen that footwork."], bond: ["I stopped predicting you. I trust you instead.", "We make a fine tide."] } },
  { id: "yoru", name: "Yoru Kagerou", title: "The Dusk Reaper", rarity: "legendary", pers: "balanced", cat: "scythe", col: "#8a5aff", glow: "#d0b8ff",
    spec: "Harvester: reaps groups in wide arcs and steadies you when you falter.",
    bio: "No one remembers who forged the dusk scythe. Yoru doesn't either, and seems at peace with it. Quiet, kind, unsettlingly calm.",
    ap: { body: "female", build: "slim", hairstyle: "long", hair: "#d8d4f0", skin: "#efe0dc", outfit: "#1e1630", face: "round", headband: "waist", village: "cloud" },
    acc: { scarf: null, sash: "#8a5aff", eye: "#b08aff", pauldron: null, sigil: "scythe", mantle: "#2a2040", trim: "#d0b8ff", pin: ["crescent", "#d0b8ff"] },
    weapon: { id: "pt_yoru", name: "Gloamwake", model: "scythe", blade: "#e4dcff", edge: "#8a5aff", grip: "#1e1630", guard: "#d0b8ff", len: 1.7 },
    voice: { pitch: .95, rate: .9 },
    special: { id: "yoru_s", name: "Dusk Reap", arch: "spin", mult: 1.7, cd: 8, range: 3.6, pull: 1 },
    lines: { summon: ["I'm with you.", "Evening already?"], dismiss: ["I'll wait in the shade."], transform: ["Let me be your reach.", "Gently. Then not gently."],
      human: ["I'll walk beside you."], victory: ["Rest now, all of you.", "It's over. Breathe."], defeat: ["You're still here. Good."], boss: ["A long shadow. We'll shorten it."],
      combo: ["Beautiful.", "Mm. Like that."], danger: ["Careful.", "Let me take some of them."], resonance: ["Dusk falls.", "Do you hear it? The quiet."],
      idle: ["The moon's watching.", "You hum when you think. Did you know?"], bond: ["I think I remember now. It doesn't matter. This does.", "Thank you for carrying me."] } },
  { id: "mio", name: "Mio Tsumugi", title: "The Twin Gale", rarity: "rare", pers: "aggressive", cat: "dual", col: "#2ad8a8", glow: "#9ff5e4",
    spec: "Skirmisher: darts in, strikes from behind, slips away before the swing lands.",
    bio: "Two wind-cut blades that refused to be separated, so they became one restless girl. Mio talks fast, fights faster and never stands still.",
    ap: { body: "female", build: "slim", hairstyle: "bun", hair: "#1a6a5a", skin: "#f6dcc4", outfit: "#1a3a34", face: "round", headband: "bandana", village: "sand" },
    acc: { scarf: "#2ad8a8", sash: "#9ff5e4", eye: "#5affd8", pauldron: null, sigil: "dual", trim: "#9ff5e4", pin: ["pins", "#2ad8a8"] },
    weapon: { id: "pt_mio", name: "Galewisp Pair", model: "dual", blade: "#e8fff8", edge: "#2ad8a8", grip: "#1a3a34", guard: "#9ff5e4", len: .75 },
    voice: { pitch: 1.4, rate: 1.25 },
    special: { id: "mio_s", name: "Twin Gale", arch: "flurry", mult: .55, hits: 6, cd: 7, range: 2.6 },
    lines: { summon: ["Hi hi! Where's the fight?", "Ready, ready, ready!"], dismiss: ["Aww. Fine."], transform: ["Two hands, two blades, go go!", "Spin me!"], human: ["Legs! I have legs again!"],
      victory: ["Woo! Did you see that?", "Done already?"], defeat: ["Ow ow ow. Get up!"], boss: ["Oh it's HUGE. Fun!"], combo: ["Faster!", "Hehe, again!"],
      danger: ["Hey, hey, they're on you!", "Watch out!"], resonance: ["The wind's singing!", "Whoooosh!"], idle: ["Bored. Bored. Let's go somewhere.", "Race you!"],
      bond: ["You're my favourite person. Don't tell the others.", "Best partner. Officially."] } },
  { id: "hokuto", name: "Hokuto Aoi", title: "The Lantern Ward", rarity: "rare", pers: "defensive", cat: "staff", col: "#ffd85a", glow: "#fff0c4",
    spec: "Warden: keeps foes at the end of the pole, shields and mends you.",
    bio: "A temple staff that held a lantern through a thousand night vigils. Hokuto is gentle, stubborn and absolutely will not let you skip a meal.",
    ap: { body: "male", build: "broad", hairstyle: "messy", hair: "#e8c070", skin: "#d8b08a", outfit: "#2a2a3a", face: "round", headband: "forehead", village: "leaf" },
    acc: { scarf: "#fff0c4", sash: "#ffd85a", eye: "#ffe8a0", pauldron: null, sigil: "staff", lantern: "#ffd85a", trim: "#ffd85a", pin: ["charm", "#ffd85a"] },
    weapon: { id: "pt_hokuto", name: "Vigil Lantern Staff", model: "staff", blade: "#5a4a3a", edge: "#ffd85a", grip: "#2a2a3a", guard: "#fff0c4", len: 1.8 },
    voice: { pitch: .9, rate: .95 },
    special: { id: "hokuto_s", name: "Lantern Sweep", arch: "spin", mult: 1.4, cd: 8, range: 3.2, knock: 6 },
    lines: { summon: ["I've got the light.", "Here. Stay close."], dismiss: ["Rest well."], transform: ["Hold me upright. Like a vigil.", "Steady hands."], human: ["I'll keep watch."],
      victory: ["Everyone's alright? Good.", "Light holds."], defeat: ["Easy. I've got you."], boss: ["Stay in my light."], combo: ["Well struck.", "Nicely done."],
      danger: ["You're hurt. Let me.", "Shield up!"], resonance: ["The lantern's burning bright.", "Warm, isn't it?"], idle: ["Have you eaten?", "The temple bells used to ring now."],
      bond: ["A vigil for one person. I don't mind.", "You've become my light, you know."] } },
];
export const PT = Object.fromEntries(PARTNERS.map(p => [p.id, p]));
export const PT_INDEX = Object.fromEntries(PARTNERS.map((p, i) => [p.id, i]));

/* ------------------------------------------------------------------ levels + XP */
export const MAX_LV = 60;
export const xpNeed = L => Math.round(50 * Math.pow(L, 1.5) + 40);
export const XP_TOTAL = (() => { let t = 0; for(let L = 1; L < MAX_LV; L++) t += xpNeed(L); return t; })();
export function levelOf(xp){ xp = Math.max(0, Number(xp) || 0); let L = 1; while(L < MAX_LV && xp >= xpNeed(L)){ xp -= xpNeed(L); L++; } return { L, into: xp, need: L < MAX_LV ? xpNeed(L) : 0 }; }
export const XP = { kill: 18, killPerLvl: 3, killCap: 140, boss: 400, mission: 120, duo: 12, perMinute: 1500, dummy: 0 };

/* ------------------------------------------------------------------ bond */
export const BOND_RANKS = ["Stranger", "Acquaintance", "Ally", "Trusted Partner", "Close Bond", "Deep Synchronization", "Perfect Bond"];
export const BOND_AT = [0, 150, 500, 1200, 2500, 4500, 8000];
export const BOND_MAX = 10000;
export const BOND = { kill: 2, boss: 60, mission: 40, story: 150, duo: 5, challenge: 80, talk: 15, gift: 25, perMinute: 60, perDay: 900 };
export const bondRank = b => { b = Math.max(0, Number(b) || 0); let r = 0; for(let i = 0; i < BOND_AT.length; i++) if(b >= BOND_AT[i]) r = i; return r; };
// What each bond rank unlocks (shown in the Bond tab; enforced where it applies).
export const BOND_UNLOCKS = [
  ["Basic dialogue", "Follow, fight and transform"],
  ["Story mission 1", "Duo: Dual Assault", "New dialogue"],
  ["Idle interactions", "Duo: Synchronized Slash", "Exclusive skill 2"],
  ["Story mission 2", "Victory pose", "Duos: Partner Launch, Crossfire Combination", "Exclusive skill 3"],
  ["Partner-coloured awakening aura", "Duo: Resonance Breaker", "Ultimate exclusive skill"],
  ["Story mission 3", "Duo: Twin Execution", "Deep dialogue"],
  ["Duo: Final Synchronization", "Perfect Bond aura", "Final dialogue"],
];
export const SP = { perLevel: 1, perBond: 2, perChallenge: 1 };

/* ------------------------------------------------------------------ the partner skill tree (6 branches, 5 skills each, + exclusives) */
// Every partner has the same six branches (named in the spec) and its own four exclusive skills: 34 skills each.
// m = max rank, c = SP per rank, lv = partner level needed, bond = bond rank needed. Node ids: <partner>.<key>.
export const BRANCHES = [
  { id: "ci", name: "Combat Intelligence", col: "#7ad8ff", nodes: [
    ["ci1", "Improved Target Selection", "tgt",     [1, 2, 3],        "Smarter targets: the foe attacking you, the weakest, marked foes."],
    ["ci2", "Faster Reaction Time",      "react",   [.04, .08, .12],  "Decides {v}s faster."],
    ["ci3", "Advanced Combat Decisions", "adv",     [.1, .2, .3],     "{p} more likely to use specials at the right moment (stunned or grouped foes)."],
    ["ci4", "Enemy Prediction",          "predict", [.12, .24],       "{p} chance to read an attack and step out of it."],
    ["ci5", "Tactical Awareness",        "aware",   [4],              "Sees fights {v} m further and calls out danger."] ] },
  { id: "at", name: "Attack Mastery", col: "#ff7a5a", nodes: [
    ["at1", "Increased Partner Damage",  "dmg",     [.06, .12, .18],  "{p} partner damage."],
    ["at2", "Rapid Assault",             "aspd",    [.06, .12, .18],  "{p} attack speed."],
    ["at3", "Advanced Combo Attacks",    "combo",   [1, 1, 2],        "+{v} hit(s) in each combo; the last hit is a heavy finisher."],
    ["at4", "Critical Strikes",          "crit",    [.06, .12],       "{p} critical chance."],
    ["at5", "Special Attack Mastery",    "spec",    [.3],             "Signature special: {p} damage, 25% shorter cooldown."] ] },
  { id: "df", name: "Defense", col: "#ffd27a", nodes: [
    ["df1", "Protective Stance",         "stance",  [.1, .2, .3],     "While guarding you: you take {p} less damage."],
    ["df2", "Emergency Interception",    "intercept",[.1, .2, .3],    "{p} chance to take a hit meant for you when you are under 40% HP."],
    ["df3", "Improved Dodging",          "dodge",   [.08, .16, .24],  "{p} chance to dodge out of a foe's swing."],
    ["df4", "Defensive Counter",         "counter", [.5, 1],          "After a dodge or interception, a counter strike ({p} damage)."],
    ["df5", "Guardian Protection",       "guardian",[.08],            "You take {p} less damage while your partner is near you."] ] },
  { id: "sy", name: "Synchronization", col: "#9ff5e4", nodes: [
    ["sy1", "Combo Extension",           "comboExt",[.4, .8, 1.2],    "Duo windows and follow-ups last {v}s longer."],
    ["sy2", "Synchronized Strike",       "syncStrike",[.15, .3, .45], "{p} chance for a follow-up strike when you hit your partner's target."],
    ["sy3", "Resonance Efficiency",      "resEff",  [.1, .2, .3],     "{p} resonance from your own hits while your partner fights with you."],
    ["sy4", "Duo Technique Amplification","duoAmp", [.15, .3],        "{p} duo technique damage."],
    ["sy5", "Perfect Synchronization",   "perfSync",[1],              "Duo cooldowns 30% shorter. Needed for Final Synchronization."] ] },
  { id: "tr", name: "Transformation", col: "#d0b8ff", nodes: [
    ["tr1", "Faster Transformation",     "fastT",   [.15, .3, .45],   "{p} faster transformation and shorter cooldown."],
    ["tr2", "Improved Weapon Form",      "wform",   [.05, .1, .15],   "{p} damage while you wield your partner."],
    ["tr3", "Advanced Weapon Techniques","advTech", [.2, .4, .6],     "In weapon form, {p} chance your partner adds an echo strike to your heavy hits and weapon arts."],
    ["tr4", "Transformation Mastery",    "tMast",   [1, 2],           "Transforming releases a shockwave and a short guard."],
    ["tr5", "Perfect Weapon Form",       "pForm",   [1],              "Weapon form: +6% crit chance and no transformation cooldown after a kill."] ] },
  { id: "rs", name: "Resonance", col: "#ffb040", nodes: [
    ["rs1", "Increased Resonance Generation","resGen",[.1, .2, .3],   "Your partner's own hits build resonance ({p} more)."],
    ["rs2", "Extended Resonance Duration","resDur", [.1, .2, .3],     "Awakenings last {p} longer while your partner is with you."],
    ["rs3", "Enhanced Awakening",        "enhAw",   [.05, .1, .15],   "{p} damage during an awakening of your partner's weapon type."],
    ["rs4", "Resonance Techniques",      "resTech", [1, 2],           "During an awakening your partner unleashes Resonant Arcs."],
    ["rs5", "Ultimate Synchronization",  "ultSync", [1],              "Awakening with your partner: a spectral echo of them fights beside you, +10% damage."] ] },
];
// Tier gates inside a branch: tier t (1..5) needs the skill before it (rank 1) and this many points in the branch,
// a partner level and a bond rank. Tier 5 costs 2 SP.
export const TIER = [ null, { pts: 0, lv: 1, bond: 0, c: 1 }, { pts: 1, lv: 4, bond: 0, c: 1 }, { pts: 3, lv: 10, bond: 1, c: 1 }, { pts: 6, lv: 22, bond: 2, c: 1 }, { pts: 8, lv: 35, bond: 3, c: 2 } ];
// Exclusive skills: [key, name, kind, def, lv, bond, cost, desc]. kind "ability" = a new partner move; "passive" = fx.
export const EXCLUSIVE = {
  kaen: [
    ["x1", "Ember Rush", "ability", { arch: "dash", mult: 1.2, n: 3, cd: 11, range: 6, burn: .3 }, 8, 1, 1, "Three dashing cuts through the nearest foes."],
    ["x2", "Cinder Vow", "passive", { fresh: .25 }, 18, 2, 1, "+25% partner damage to foes above 70% HP."],
    ["x3", "Flare Iaido", "ability", { arch: "line", mult: 3.0, cd: 16, range: 9, burn: 1, charge: .4 }, 30, 3, 2, "A held draw that cuts a burning line through everything in front."],
    ["x4", "Phoenix Severance", "ability", { arch: "ult", mult: 1.1, hits: 7, cd: 45, range: 5, burn: 1, heal: .08 }, 45, 4, 3, "Ultimate: seven blazing passes around the target; you heal 8% of max HP."] ],
  gonta: [
    ["x1", "Mountain Guard", "passive", { intercept: .15, stance: .15 }, 8, 1, 1, "+15% interception chance and +15% protective stance."],
    ["x2", "Quake Line", "ability", { arch: "line", mult: 1.8, cd: 12, range: 7, stun: .8, width: 1.4 }, 18, 2, 1, "Drives the cleaver into the ground: a stunning line of broken stone."],
    ["x3", "Iron Oath", "passive", { oath: .15 }, 30, 3, 2, "Under 30% HP you get a barrier of 15% max HP (once a minute)."],
    ["x4", "Avalanche Cleave", "ability", { arch: "ult", mult: 1.6, hits: 3, cd: 45, range: 4.5, stun: 1.2, shield: .1 }, 45, 4, 3, "Ultimate: three shattering cleaves; you gain a 10% barrier."] ],
  toma: [
    ["x1", "Riptide Pull", "ability", { arch: "pull", mult: .9, cd: 12, range: 7 }, 8, 1, 1, "Hooks every foe in front and drags them into a line."],
    ["x2", "Current Read", "passive", { mark: .1 }, 18, 2, 1, "Foes Toma strikes are marked: they take 10% more damage from you for 5 s."],
    ["x3", "Undertow Sweep", "ability", { arch: "spin", mult: 1.6, cd: 14, range: 4.2, slow: 1, knock: -4 }, 30, 3, 2, "A sweeping circle that drags foes in and staggers them."],
    ["x4", "Maelstrom Pike", "ability", { arch: "ult", mult: 1.0, hits: 8, cd: 45, range: 5, pull: 1 }, 45, 4, 3, "Ultimate: a whirlpool of thrusts that pulls the group together."] ],
  yoru: [
    ["x1", "Gloam Harvest", "passive", { harvest: .02 }, 8, 1, 1, "Foes Yoru defeats heal you 2% of max HP."],
    ["x2", "Shade Step", "ability", { arch: "blink", mult: 2.0, cd: 11, range: 8, backstab: .5 }, 18, 2, 1, "Steps through the shadows behind a foe and reaps it (+50% from behind)."],
    ["x3", "Nightfall Crescent", "ability", { arch: "wave", mult: 2.2, cd: 14, range: 12 }, 30, 3, 2, "Throws a crescent of dusk that cuts through a line of foes."],
    ["x4", "Eclipse Reaping", "ability", { arch: "ult", mult: 1.3, hits: 5, cd: 45, range: 5.5, pull: 1, heal: .05 }, 45, 4, 3, "Ultimate: five reaping arcs that drag foes inward; you heal 5%."] ],
  mio: [
    ["x1", "Gale Dance", "passive", { dodge: .1, freeStrike: 1 }, 8, 1, 1, "+10% dodge; every dodge ends in a free strike."],
    ["x2", "Crosswind", "ability", { arch: "dash", mult: 1.4, n: 2, cd: 10, range: 6, backstab: .3 }, 18, 2, 1, "Two crossing dashes that end behind the target."],
    ["x3", "Tempest Spiral", "ability", { arch: "spin", mult: .5, hits: 5, cd: 13, range: 3.2 }, 30, 3, 2, "A spinning storm of cuts around her."],
    ["x4", "Hundred Gusts", "ability", { arch: "ult", mult: .45, hits: 14, cd: 45, range: 4 }, 45, 4, 3, "Ultimate: fourteen strikes from every side."] ],
  hokuto: [
    ["x1", "Mending Light", "ability", { arch: "heal", heal: .08, cd: 18 }, 8, 1, 1, "Heals you for 8% of max HP (when you are below 70%)."],
    ["x2", "Ward Circle", "ability", { arch: "ward", shield: .1, cd: 20 }, 18, 2, 1, "A ring of lantern light: a barrier of 10% max HP for you."],
    ["x3", "Starfall Rod", "ability", { arch: "slam", mult: 2.0, cd: 13, range: 3.6, stun: .7 }, 30, 3, 2, "Brings the staff down like a falling star."],
    ["x4", "Aurora Bastion", "ability", { arch: "ult", mult: 1.0, hits: 3, cd: 45, range: 5, heal: .12, shield: .1 }, 45, 4, 3, "Ultimate: three waves of light that heal you 12% and shield you 10%."] ],
};
export function nodesOf(pid){
  const out = [];
  for(const B of BRANCHES) B.nodes.forEach((n, i) => out.push({ id: pid + "." + n[0], key: n[0], name: n[1], fx: n[2], v: n[3], m: n[3].length, c: TIER[i + 1].c, tier: i + 1, br: B.id, desc: n[4],
    lv: TIER[i + 1].lv, bond: TIER[i + 1].bond, req: i ? pid + "." + B.nodes[i - 1][0] : null, pts: TIER[i + 1].pts }));
  for(const x of EXCLUSIVE[pid] || []) out.push({ id: pid + "." + x[0], key: x[0], name: x[1], kind: x[2], def: x[3], lv: x[4], bond: x[5], c: x[6], m: 1, br: "ex", desc: x[7], excl: 1, tier: 0, req: null, pts: 0 });
  return out;
}
export const NODE = {};
for(const P of PARTNERS) for(const n of nodesOf(P.id)) { n.pid = P.id; NODE[n.id] = n; }
export const treeCost = pid => nodesOf(pid).reduce((s, n) => s + n.c * n.m, 0);
export const spEarned = (L, bondR, ch) => SP.perLevel * Math.max(0, Math.min(MAX_LV, L) - 1) + SP.perBond * Math.max(0, bondR | 0) + SP.perChallenge * Math.max(0, ch | 0);
export const RESET = { free: 1, ryoPerSP: 200, ryoCap: 30000 };
// Caps on the summed tree effects (after ranks). Partner damage and the weapon-form bonus also go through DMG_CAP.
export const CAPS = { dmg: .4, aspd: .3, crit: .25, react: .12, dodge: .4, intercept: .45, stance: .45, guardian: .1, wform: .15, enhAw: .15, resEff: .3, resGen: .3, resDur: .3, duoAmp: .3, fastT: .45, syncStrike: .45, advTech: .6 };
export const DMG_CAP = { hit: 6.5, wform: 1.25 };   // one partner hit <= 6.5 x the player's base light hit (before crit); weapon form adds <= 25%

/* ------------------------------------------------------------------ partner challenges (bond + SP) */
export const CHALLENGES = [
  { id: "p1", name: "First Steps Together", stat: "kills",  goal: 50,  desc: "Defeat 50 foes with your partner" },
  { id: "p2", name: "In Sync",              stat: "duos",   goal: 25,  desc: "Land 25 duo techniques" },
  { id: "p3", name: "Shield and Blade",     stat: "saves",  goal: 20,  desc: "Partner intercepts or guards 20 hits" },
  { id: "p4", name: "Living Steel",         stat: "wkills", goal: 100, desc: "Defeat 100 foes while wielding your partner" },
  { id: "p5", name: "Giant Slayers",        stat: "bosses", goal: 5,   desc: "Defeat 5 bosses together" },
];

/* ------------------------------------------------------------------ duo techniques */
// form: human (partner fights beside you), weapon (you wield them), any. bond / mastery = bond rank and up104 mastery
// rank (of the partner's weapon type) needed. node = a tree skill needed. res: needs resonance (fraction) or awake.
export const DUOS = [
  { id: "dual",   name: "Dual Assault",          form: "human",  bond: 1, mastery: 0, node: null,  res: 0,   mult: 1.6, pmult: 1.4, cd: 10, range: 6,  anim: "dual",
    desc: "You and your partner strike the same foe from both sides at once." },
  { id: "sync",   name: "Synchronized Slash",    form: "human",  bond: 2, mastery: 1, node: null,  res: 0,   mult: 1.5, pmult: 1.5, cd: 12, range: 7,  anim: "cross",
    desc: "Two slashes cross in an X through everything between you." },
  { id: "launch", name: "Partner Launch",        form: "human",  bond: 3, mastery: 2, node: null,  res: 0,   mult: 1.8, pmult: 1.0, cd: 14, range: 5,  anim: "launch",
    desc: "Your partner launches the foe skyward; you leap and slam it down." },
  { id: "cross",  name: "Crossfire Combination", form: "human",  bond: 3, mastery: 3, node: "sy2", res: 0,   mult: .7,  pmult: .7,  cd: 16, range: 6,  anim: "crossfire", hits: 4,
    desc: "You and your partner flank the target and trade four alternating strikes." },
  { id: "break",  name: "Resonance Breaker",     form: "weapon", bond: 4, mastery: 4, node: null,  res: .5,  mult: 3.2, pmult: 0,   cd: 20, range: 4.5, anim: "breaker",
    desc: "Your partner's resonance pours through the blade: a guard-breaking shockwave. Needs half a resonance meter (spent)." },
  { id: "exec",   name: "Twin Execution",        form: "weapon", bond: 5, mastery: 5, node: null,  res: 0,   mult: 2.4, pmult: 0,   cd: 18, range: 4,  anim: "exec", exec: 1.5,
    desc: "A two-voice finishing cut; foes under 30% HP take 150% more." },
  { id: "final",  name: "Final Synchronization", form: "any",    bond: 6, mastery: 7, node: "sy5", res: 1,   mult: 1.2, pmult: 1.2, cd: 60, range: 6,  anim: "final", hits: 6,
    desc: "Only during an awakening: you and your partner become one motion, six strikes and a finale." },
];
export const DUO = Object.fromEntries(DUOS.map(d => [d.id, d]));

/* ------------------------------------------------------------------ transformation */
export const TRANSFORM = { time: .9, cd: 6, minHumanTime: 1, summonTime: .8, dismissTime: .6, shock: { mult: 1.0, r: 3, guard: .8 } };

/* ------------------------------------------------------------------ partner story missions (Mission Desk) */
// Added to the game's own mission list (Mission Desk, tracker, rewards) by pt.js. type "partner": progress is counted
// by pt.js. obj: kill (defeat foes with the partner), duo (land duo techniques), boss (defeat bosses together),
// wield (defeat foes while wielding the partner).
export const MISSION_INTRO = { id: "pt_intro", rank: "D", title: "The Blade That Spoke", type: "partner", target: "pt_intro", count: 8, xp: 300, ryo: 200, minLevel: 5,
  desc: "Travellers whisper about weapons that answer when spoken to. Defeat 8 foes to prove your resolve, then make your first Pact." };
export const STORY = {
  kaen:   [ ["The Kiln's Memory", "kill", 15, "Kaen wants to see if you can keep up. Defeat 15 foes together."], ["Ash on the Wind", "duo", 6, "Kaen insists on rhythm. Land 6 duo techniques."], ["Edge Unbroken", "boss", 1, "Something huge has made Kaen restless. Defeat a boss together."] ],
  gonta:  [ ["The Old Gate", "kill", 12, "Gonta asks you to walk the roads he once guarded. Defeat 12 foes together."], ["Weight of Duty", "wield", 15, "Carry Gonta into battle: defeat 15 foes while wielding him."], ["The Mountain Moves", "boss", 1, "Prove the gate still holds: defeat a boss together."] ],
  toma:   [ ["Reading the Tide", "kill", 12, "Toma wants field data. Defeat 12 foes together."], ["The Long Line", "duo", 6, "Toma has drawn up formations. Land 6 duo techniques."], ["Harbour Lights", "boss", 1, "A captain's last request: defeat a boss together."] ],
  yoru:   [ ["Evening Walk", "kill", 15, "Yoru wants to walk at your side for a while. Defeat 15 foes together."], ["The Forgotten Forge", "wield", 20, "Something in Yoru stirs when you wield her. Defeat 20 foes in weapon form."], ["Dusk's Answer", "boss", 1, "Yoru remembers a name. Defeat a boss together to hear it."] ],
  mio:    [ ["Tag, You're It", "kill", 10, "Mio wants to play. Defeat 10 foes together."], ["Two Winds", "duo", 5, "Mio wants to show off. Land 5 duo techniques."], ["The Calm Between", "boss", 1, "Mio is quiet for once. Defeat a boss together."] ],
  hokuto: [ ["The Night Vigil", "kill", 10, "Hokuto keeps watch while you work. Defeat 10 foes together."], ["Lantern Bearer", "wield", 12, "Carry the lantern: defeat 12 foes while wielding Hokuto."], ["The Last Bell", "boss", 1, "The temple bell must ring once more. Defeat a boss together."] ],
};
export const STORY_BOND = [1, 3, 5];          // bond rank each chapter needs
export const STORY_REWARD = [{ xp: 500, ryo: 400, pxp: 600, bond: 150 }, { xp: 1200, ryo: 900, pxp: 1400, bond: 220 }, { xp: 2500, ryo: 2000, pxp: 3000, bond: 400 }];
export function storyMissions(){
  const L = [];
  for(const P of PARTNERS) (STORY[P.id] || []).forEach((s, i) => L.push({ id: "pt_" + P.id + "_" + (i + 1), rank: ["C", "B", "A"][i], title: P.name.split(" ")[0] + ": " + s[0], type: "partner",
    target: "pt_" + P.id + "_" + s[1], obj: s[1], count: s[2], xp: STORY_REWARD[i].xp, ryo: STORY_REWARD[i].ryo, desc: s[3], pid: P.id, ch: i + 1,
    req: i ? "pt_" + P.id + "_" + i : null, bondReq: STORY_BOND[i] }));
  return L;
}

/* ------------------------------------------------------------------ acquisition (see README "Getting a partner") */
export const ACQ = {
  firstFree: ["mio", "hokuto", "toma", "gonta"],    // finishing "The Blade That Spoke" opens a free Pact with one of these
  sealCost: [40000, 80000, 150000, 250000, 400000], // Pact Seal price in ryo by how many partners you already have (2nd, 3rd, ...)
  fragDrop: .08, fragPerSeal: 5,                    // bosses drop a Pact Seal Fragment (8%); 5 fragments = 1 Pact Seal
  legendary: { lv: 30, bond: 3 },                   // legendary partners: player level 30 and another partner at Trusted Partner
};

/* ------------------------------------------------------------------ AI + combat tuning (configurable) */
export const AI = {
  follow: { dist: 2.4, side: 1.4, run: 6.2, walk: 3.2, sprint: 11, teleport: 22, stuckSec: 1.6 },
  melee: { reach: 1.9, arc: .35 },
  combo: [1.0, 1.0, 1.35],          // base combo: 3 hits (light, light, heavy)
  hitBase: .55,                     // one partner light hit = 0.55 x the player's base light hit (8 x meleeMul) x level factor
  lvFactor: L => .55 + .0075 * Math.min(MAX_LV, L),   // 0.56 at Lv 1 .. 1.0 at Lv 60
  dodgeCd: 2.2, guardRange: 2.2, threatRange: 4.5, retarget: 2.5,
  bubbleEvery: 16, idleEvery: 28,
};
export const KEYS = { summon: "Shift+KeyZ", transform: "Shift+KeyX", duo1: "Shift+KeyC", duo2: "Shift+KeyV", command: "Shift+KeyB", open: "BracketLeft" };
export const KEY_FALLBACK = ["Shift+KeyZ", "Shift+KeyX", "Shift+KeyC", "Shift+KeyV", "Shift+KeyB", "BracketLeft", "Shift+KeyG", "Shift+KeyN", "Shift+KeyM", "Shift+KeyO", "Shift+KeyP", "Comma", "Period"];
export const COMMANDS = ["follow", "assist", "guard"];   // Shift+B cycles: Follow (no fighting), Assist (its own style), Guard (stays on you)
export const COMMAND_NAME = { follow: "Follow only", assist: "Fight (own style)", guard: "Guard me" };

/* ------------------------------------------------------------------ network (mpx vx + event lane), shared with the worker */
// vx.pt = "<partner index>.<form>.<anim>.<dx>.<dz>.<yaw>": form h human, w weapon, s summoning, t transforming;
// dx/dz offset from the player in decimetres, yaw in centiradians. Event lane: {k:"ck", id:"pt:<idx>.<code>"}.
export const NET = { vxRe: /^([0-5])\.([hwst])\.([0-9])\.(-?\d{1,2})\.(-?\d{1,2})\.(-?\d{1,3})$/, evRe: /^pt:([0-5])\.(u|x|t|a|d[0-6])$/, evWin: 4000, evMax: 6, evGap: 250 };
export const ANIMS = ["idle", "run", "light1", "light2", "light3", "heavy", "block", "dodge", "cast", "throw"];
export const ARCH_DMG = { dash: 1, line: 1, spin: 1, slam: 1, flurry: 1, pull: 1, blink: 1, wave: 1, ult: 1 };
// Server bound for one partner hit: the biggest multiplier any move can reach x the hit base x every cap, + slack.
export const MAX_HIT_MULT = (() => { let m = 3.2; for(const L of Object.values(EXCLUSIVE)) for(const x of L) if(x[3].mult) m = Math.max(m, x[3].mult); for(const d of DUOS) m = Math.max(m, d.pmult); return m; })();
