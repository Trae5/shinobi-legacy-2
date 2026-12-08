/* ============================================================
   Shinobi Legacy: Remastered - SUMMONING CONTRACTS v2 (up34)
   Contracts, discovery & mastery for the 9 existing summons.

   - 9 world locations built into the existing open world (rock
     solids, one-way ledges, props), each with its own NPC, its own
     questline, 5 named fragments with one source each (45), a
     trial, a guardian fight and a contract signing sequence.
   - Live summons: smoke-in, chakra cost, summon cooldown, duration,
     role AI (defense, combat, tracking, crowd control, scouting,
     healing, mobility, heavy damage), an ability key, dismissal,
     passives wired to real stats, level / bond / mastery ranks /
     upgrades / contract rank.
   - Contract Tracker (one questline at a time, never shows a place
     before it is found) and notifications (uses window.SLHud when
     hud2.js is present, own fallback otherwise).
   - Save: profile.summon2 (v1), migrated from the old Phase 1 store
     (localStorage "sl2_phase1_v1"); signed contracts are written
     back there so the old panels stay consistent.

   game.js only calls small hooks (each guarded):
     __SLsm2ix(player)         interact target (after __SL2mkix)
     __SLsm2stat(stats, prof)  passives (after __SL2statMod)
     __SLsm2floor(pos, ground) ledges / rock solids (wg.floor)
     __SLsm2open(app, el, nav) Summons button in the in-game menu
   Keys "summon" (,) and "summonOff" (Shift+,) are rebindable.
   Feature flag: window.__slSummon2 = false (or localStorage
   slSummon2 = "0") turns all of it off; the old panel returns.
   Shinobi world only (silent in Soul Society).
   Original names and designs (owner's copyright rule).
   ============================================================ */
const W = (typeof window !== "undefined") ? window : globalThis;
const now = () => (W.performance && W.performance.now) ? W.performance.now() : Date.now();
const wall = () => Date.now();
const raf = f => { try{ if(typeof W.requestAnimationFrame === "function") return W.requestAnimationFrame(f); }catch(e){} return setTimeout(() => f(now()), 16); };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hyp = Math.hypot;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

export const VERSION = "summon2-1.1";
export const SAVE_V = 1;
export const LEGACY_KEY = "sl2_phase1_v1";

export const CFG = {
  buildR: 260,        // build a site's props/NPCs when the player is this close to its anchor (m)
  dropR: 360,         // tear it down past this
  talkR: 3.2,         // interact radius for NPCs
  markR: 2.6,         // interact radius for markers
  leashR: 95,         // a running fight/trial resets when the player goes this far from it
  stepUp: .45,        // a ledge catches you when your feet are at most this far below its top
  jump1: 1.69, jump2: 3.2,   // the game's jump heights (vy 9 / 8.5, gravity 24): ledge gaps are checked against these
  maxLedgeGap: 2.4,
  trackerMs: 250,
  notifyMs: 3600,
  saveDebounceMs: 400,
  perfBudgetMs: 1.2   // tick budget target on desktop (tested)
};

/* ---------- roster: the 9 existing summons, kept verbatim + runtime numbers ---------- */
// keep: name, icon, rarity, elem (nature), desc, abil {name, kind}, passive (from phase1.js SPECIES)
// rt: chakra cost / summon cooldown s / duration s / ability cost / ability cd s / damage factor / role
export const ROSTER = [
  { id: "toads", name: "Toads", icon: "\u{1F438}", rarity: "Common", elem: "water", desc: "Stout, loyal, loud. Old masters of sage arts.", abil: { name: "Water Gun", kind: "dmg" }, passive: "Steady Stance \u2014 +guard",
    role: "Defense", roleText: "Stays close, taunts foes onto itself and spits water.", color: 0x6bbf59, rt: { cost: 30, cd: 45, dur: 40, aCost: 12, aCd: 8, dmg: 1.0, speed: 7, reach: 2.4, range: 9 } },
  { id: "wolves", name: "Wolves", icon: "\u{1F43A}", rarity: "Common", elem: "wind", desc: "Pack hunters of the high passes. Fast and fearless.", abil: { name: "Pack Rush", kind: "dmg" }, passive: "Keen Senses \u2014 evade chance",
    role: "Combat \u00b7 Tracking", roleText: "Fast melee that flanks your target and pings foes nearby.", color: 0x8a8f9a, rt: { cost: 30, cd: 40, dur: 35, aCost: 12, aCd: 9, dmg: 1.15, speed: 11, reach: 2.2, range: 14 } },
  { id: "snakes", name: "Snakes", icon: "\u{1F40D}", rarity: "Uncommon", elem: "yin", desc: "Silent, patient, venomous. Strike from the dark.", abil: { name: "Venom Fangs", kind: "dmg" }, passive: "Shed Skin \u2014 mend wounds",
    role: "Crowd control", roleText: "Lurks, bites the weakest foe and poisons.", color: 0x6a4f9a, rt: { cost: 45, cd: 55, dur: 40, aCost: 16, aCd: 10, dmg: 1.1, speed: 9, reach: 2.6, range: 12 } },
  { id: "hawks", name: "Hawks", icon: "\u{1F985}", rarity: "Uncommon", elem: "wind", desc: "Eyes of the sky. They see what you cannot.", abil: { name: "Dive Bomb", kind: "dmg" }, passive: "Sky Watch \u2014 read the next move",
    role: "Scouting", roleText: "Circles overhead, dives on far foes, marks enemies.", color: 0xb5895a, rt: { cost: 45, cd: 55, dur: 45, aCost: 16, aCd: 10, dmg: 1.05, speed: 14, reach: 2.4, range: 22 } },
  { id: "slugs", name: "Slugs", icon: "\u{1F40C}", rarity: "Rare", elem: "water", desc: "Gentle giants that split and mend. Hard to put down.", abil: { name: "Healing Slime", kind: "heal" }, passive: "Acid Coat \u2014 corrode armor",
    role: "Healing \u00b7 Support", roleText: "Stays by you, regenerates you and spits acid.", color: 0x7fd6c8, rt: { cost: 60, cd: 70, dur: 45, aCost: 20, aCd: 18, dmg: .8, speed: 5, reach: 2.6, range: 10 } },
  { id: "foxes", name: "Foxes", icon: "\u{1F98A}", rarity: "Mythic", elem: "yin", desc: "Nine-tailed tricksters. Illusion is their home ground.", abil: { name: "Illusion Veil", kind: "stun" }, passive: "Foxfire \u2014 burning tails",
    role: "Control", roleText: "Blinks between foes, foxfire burns, illusions stun.", color: 0xff8a3a, rt: { cost: 90, cd: 90, dur: 45, aCost: 26, aCd: 16, dmg: 1.35, speed: 12, reach: 2.4, range: 14 } },
  { id: "komainu", name: "Komainu", icon: "\u{1F981}", rarity: "Legendary", elem: "earth", desc: "Ancient stone guardians sworn to old shrines.", abil: { name: "Stone Roar", kind: "debuff" }, passive: "Aegis \u2014 legendary guard",
    role: "Defense", roleText: "A stone guardian that taunts, slams and shields you.", color: 0xc9b38a, rt: { cost: 80, cd: 80, dur: 50, aCost: 22, aCd: 15, dmg: 1.3, speed: 7, reach: 3, range: 10 } },
  { id: "raiju", name: "Raiju", icon: "\u26A1", rarity: "Legendary", elem: "lightning", desc: "The thunder beast. It rides the storm down.", abil: { name: "Thunder Pounce", kind: "dmg" }, passive: "Static Coat \u2014 retaliation",
    role: "Mobility \u00b7 Burst", roleText: "Lightning dashes between foes, stuns and chains.", color: 0x6fc8ff, rt: { cost: 80, cd: 75, dur: 40, aCost: 22, aCd: 11, dmg: 1.45, speed: 16, reach: 2.6, range: 16 } },
  { id: "dragons", name: "Dragons", icon: "\u{1F432}", rarity: "Legendary", elem: "fire", desc: "The old kings of sky and flame. Contracts sworn in fire.", abil: { name: "Elemental Breath", kind: "dmg" }, passive: "Dragon Will \u2014 raw power",
    role: "Heavy damage", roleText: "Hovers, bites and burns everything in front of it.", color: 0xd8442e, rt: { cost: 100, cd: 120, dur: 45, aCost: 30, aCd: 14, dmg: 1.7, speed: 10, reach: 3.4, range: 14 } }
];
export const RID = Object.fromEntries(ROSTER.map(r => [r.id, r])); try{ globalThis.__slJN && globalThis.__slJN.mod("summon2", { ROSTER }); }catch(e){}
export const RARITY_COLOR = { Common: "#8fd2a0", Uncommon: "#7fd0ff", Rare: "#5fb0ff", Mythic: "#c58bff", Legendary: "#ffb347" };

/* ---------- mastery ---------- */
export const MASTERY = {
  maxLv: 30,
  xpFor: lv => Math.round(80 + lv * lv * 22),            // xp to go from lv to lv+1
  maxBond: 10,
  bondFor: b => 60 + b * 45,                              // bond xp to go from b to b+1
  ranks: [5, 10, 16, 22, 30],                             // summon level for mastery rank I..V
  rankNames: ["\u2014", "I", "II", "III", "IV", "V"],
  contract: ["Sworn", "Trusted", "Kin", "Elder-bound", "Sage-sworn"]
};
// 3 branches x 3 tiers per summon; tier 2 needs tier 1, tier 3 needs tier 2 + mastery rank IV
const UP_GENERIC = {
  P: ["Power I: +12% summon and ability damage", "Power II: +15% more", "Power III: +20% more"],
  E: ["Endurance I: +6 s duration", "Endurance II: +8 s duration, -10% summon cost", "Endurance III: +10 s duration, -15% cooldown"]
};
export const TECH = {
  toads: ["Wide Taunt: taunt radius 9 \u2192 13 m", "Fan Spray: Water Gun fires 5 jets in a fan", "Great Toad: advanced form (larger, +30% hp-like duration, slam)"],
  wolves: ["Long Nose: scent pings 40 \u2192 60 m", "Third Fang: Pack Rush calls a third spirit wolf", "Ashfang Alpha: advanced form, Pack Rush hits 6 foes"],
  snakes: ["Deep Venom: poison lasts 9 s", "Coil Bind: bitten foes are rooted 1 s", "Pale Coil: advanced form, Venom Fangs hits 5 foes"],
  hawks: ["Far Sight: marks foes in 50 m", "Talon Rain: Dive Bomb hits twice", "Storm Hawk: advanced form, marks last 6 s"],
  slugs: ["Thick Slime: Healing Slime heals 35%", "Split Body: a small slug keeps healing after it leaves (6 s)", "Moss Mother's Gift: advanced form, cleanse + 2 s invulnerability"],
  foxes: ["Long Veil: Illusion Veil stuns 3.5 s", "Twin Fire: Foxfire on 40% of hits", "Nine Lights: advanced form, veil radius 14 m"],
  komainu: ["Heavy Roar: -50% foe damage", "Aegis Ward: while out, you take -18% damage", "Twin Wardens: advanced form, a second stone warden joins"],
  raiju: ["Long Arc: chains to 5 foes", "Static Field: Static Coat damage x2", "Thunder King: advanced form, Pounce stuns 2 s"],
  dragons: ["Hotter Breath: breath burn lasts 6 s", "Wide Breath: 16 m cone", "Elder Form: advanced form, breath twice"]
};
export function upgradesOf(id){
  const out = [];
  for(const b of ["P", "E", "T"]) for(let t = 1; t <= 3; t++){
    const name = b === "T" ? TECH[id][t - 1] : UP_GENERIC[b][t - 1];
    out.push({ id: b + t, branch: b, tier: t, name, need: t > 1 ? b + (t - 1) : null, rank: t === 3 ? 4 : 0 });
  }
  return out;
}

/* ============================================================
   PATHS: one questline per summon. Coordinates are real open-world
   x,z (m). y always comes from the live terrain at build time, so
   rock tops, ledges and terraces follow the ground they stand on.
   Objective types: talk, examine, reach, chain, order, defeat,
   hunt, stand, survive, pads, course, scent, frogs, veil.
   Every objective with `frag` grants exactly that fragment once.
   ============================================================ */
const P = (x, z) => [x, z];
// a crown of boulders around a basin, leaving a gap at angle `gapA` (radians) `gapW` wide
function crown(cx, cz, R, n, gapA, gapW, h, r){
  const out = [];
  for(let i = 0; i < n; i++){
    const a = i / n * TAU; let d = Math.atan2(Math.sin(a - gapA), Math.cos(a - gapA));
    if(Math.abs(d) < gapW / 2) continue;
    out.push({ t: "rock", at: P(cx + Math.cos(a) * R, cz + Math.sin(a) * R), r: r * (0.85 + 0.3 * ((i * 37) % 7) / 7), h: h * (0.85 + 0.3 * ((i * 53) % 5) / 5), solid: 1, terr: 1 });
  }
  return out;
}
// a rock tower with a spiral of ledges around it; ledge i sits at up=(i+1)*rise above the base ground
function spire(cx, cz, coreR, H, ringR, step, rise, a0, w){
  const out = [{ t: "rock", at: P(cx, cz), r: coreR, h: H, solid: 1, top: 1, base: P(cx, cz), tall: 1 }];
  const n = Math.ceil(H / rise) - 1;
  w = Math.max(w, 2 * ringR * Math.sin(step / 2) - 2.1);   // keep edge-to-edge gaps between ledges under ~2.1 m
  for(let i = 0; i < n; i++){
    const a = a0 + i * step;
    out.push({ t: "ledge", at: P(cx + Math.cos(a) * ringR, cz + Math.sin(a) * ringR), up: (i + 1) * rise, w: w, d: w, base: P(cx, cz), route: 1, i });
  }
  out.push({ t: "ledge", at: P(cx, cz), up: H, w: coreR * 2.4, d: coreR * 2.4, base: P(cx, cz), route: 1, summit: 1, i: n, round: 1 });
  return out;
}
// a walled maze from rows of "#" (wall) and "." (floor); cell size c, origin = top-left corner (x0,z0)
function maze(x0, z0, c, rows, h){
  const out = [];
  rows.forEach((row, j) => { for(let i = 0; i < row.length; i++) if(row[i] === "#") out.push({ t: "block", at: P(x0 + i * c + c / 2, z0 + j * c + c / 2), w: c, d: c, h, solid: 1, roof: 1 }); });
  return out;
}
function ringPts(cx, cz, R, n, a0 = 0){ const o = []; for(let i = 0; i < n; i++){ const a = a0 + i / n * TAU; o.push(P(Math.round(cx + Math.cos(a) * R), Math.round(cz + Math.sin(a) * R))); } return o; }

export const PATHS = {
/* ------------------------------------------------------------ 1. TOADS ---------------- */
toads: {
  title: "The Hidden Toad Mountain", place: "Mount Kawazu", npcName: "Kerozo",
  rumor: "Travellers on the north road swear a toad in a straw hat asked them for directions.",
  anchor: P(520, -1260), quiet: 140,
  locs: {
    road:   { name: "Kerozo's road shrine", at: P(206, -1185), r: 14 },
    gorge:  { name: "The Weeping Stones", at: P(503, -1290), r: 16 },
    spire:  { name: "The Croaking Spire", at: P(540, -1290), r: 12 },
    summit: { name: "Kawazu Summit Pools", at: P(540, -1290), r: 8, up: 22 },
    camp:   { name: "Poachers' camp", at: P(610, -1190), r: 22 }
  },
  props: [
    { t: "shrine", at: P(212, -1180), yaw: 1.4 }, { t: "lantern", at: P(205, -1176) }, { t: "stone", at: P(238, -1220), r: 1.6 }, { t: "stone", at: P(242, -1226), r: 1.1 },
    { t: "terrace", at: P(540, -1290), r: 27, dy: .3, found: 1 },
    ...crown(540, -1290, 31, 22, Math.PI, .5, 13, 5.2),
    { t: "rock", at: P(503, -1283.5), r: 3.4, h: 9, solid: 1, terr: 1, weep: 1 }, { t: "rock", at: P(503, -1296.5), r: 3.4, h: 9, solid: 1, terr: 1, weep: 1 },
    { t: "rock", at: P(492, -1281), r: 3, h: 7, solid: 1, terr: 1 }, { t: "rock", at: P(492, -1299), r: 3, h: 7, solid: 1, terr: 1 },
    { t: "mist", at: P(503, -1290), r: 6 },
    ...spire(540, -1290, 5.2, 24, 7.6, .72, 1.5, Math.PI * .9, 2.8),
    { t: "ledge", at: P(540 + Math.cos(Math.PI * .9 + 7 * .72 + .36) * 11.2, -1290 + Math.sin(Math.PI * .9 + 7 * .72 + .36) * 11.2), up: 12.2, w: 2.4, d: 2.4, base: P(540, -1290), side: 1 },
    { t: "pond", at: P(552, -1270), r: 9 },
    ...ringPts(552, -1270, 6.2, 6).map((p, i) => ({ t: "ledge", at: p, up: .55, w: 2.2, d: 2.2, base: P(540, -1290), terraceTop: 1, stone: 1, i })),
    { t: "statue", at: P(540 + 6.2, -1290), up: 24, sp: "toads", s: .55, yaw: Math.PI / 2, base: P(540, -1290) },
    { t: "statue", at: P(540 - 6.2, -1290), up: 24, sp: "toads", s: 1.1, yaw: -Math.PI / 2, base: P(540, -1290) },
    { t: "statue", at: P(540, -1290 + 6.2), up: 24, sp: "toads", s: .8, yaw: 0, base: P(540, -1290) },
    { t: "statue", at: P(540, -1290 - 6.2), up: 24, sp: "toads", s: .8, yaw: Math.PI, base: P(540, -1290) },
    { t: "tent", at: P(612, -1186) }, { t: "tent", at: P(603, -1196), yaw: 1 }, { t: "fire", at: P(608, -1192) },
    { t: "mushroom", at: P(528, -1268) }, { t: "mushroom", at: P(560, -1300), s: 1.4 }, { t: "mushroom", at: P(522, -1306), s: .8 }
  ],
  npcs: [
    { id: "kerozo", name: "Kerozo", beast: "toads", s: .7, hat: 1, at: P(209, -1186), yaw: -1.6, show: "always",
      idle: ["Gero. You walk like someone who climbs."] },
    { id: "ojiro", name: "Ojiro, pond keeper", beast: "toads", s: .55, at: P(540 + 1.5, -1290 + 1.5), up: 24, base: P(540, -1290), yaw: 2.4, show: "stage>=4",
      idle: ["The pads remember every foot. Mind yours."] },
    { id: "iwagaeru", name: "Iwagaeru, Warden of Kawazu", beast: "toads", s: 2.6, at: P(547, -1268), yaw: Math.PI, show: "signed",
      idle: ["The mountain is quieter with you sworn to it. Train, and the Warden will test you again."] }
  ],
  frags: [
    { id: "toads.1", name: "Satchel Scroll", src: "NPC quest", hint: "Kerozo dropped something near the roadside rocks." },
    { id: "toads.2", name: "Ledge Cache", src: "Hidden exploration", hint: "Not every ledge of the spire is on the way up." },
    { id: "toads.3", name: "Lily Seal", src: "Puzzle", hint: "The summit pads answer to an old rhyme." },
    { id: "toads.4", name: "Poacher's Prize", src: "Mini-boss", hint: "Someone east of the mountain hunts toads for oil." },
    { id: "toads.5", name: "Trial Seal", src: "Training trial", hint: "Pass the Toad Training Trial in the pond." }
  ],
  stages: [
    { id: "voice", title: "A voice by the road", lv: 5, text: "Talk to the toad by the north road shrine.", hint: "Follow the North Road toward the mountains. Listen for croaking.",
      discover: { at: P(209, -1186), r: 30 }, objs: [{ id: "talk", type: "talk", npc: "kerozo", lines: [
        "Gero! A ninja! Don't step on me.", "I'm Kerozo, scout of the mountain the roads pretend not to see.",
        "I was carrying letters home and dropped my satchel when a cart went by. Somewhere in the rocks southeast of here, I think.",
        "Find it, and I'll tell you how to reach a place no map shows."] }], loc: "road" },
    { id: "satchel", title: "The scout's satchel", lv: 5, text: "Find Kerozo's satchel in the roadside rocks, then bring it back.", hint: "Rocks a little southeast of the road shrine.",
      objs: [{ id: "find", type: "examine", at: P(240, -1223), label: "Pick up the wet satchel", mark: "glint", lines: ["A small, damp satchel. It smells of pond."] },
             { id: "back", type: "talk", npc: "kerozo", frag: "toads.1", lines: ["My satchel! Everything is still dry... mostly.", "Here, the old scroll inside is for you. It's one piece of a contract.",
               "Now listen. East of the road, past the slope, two stones weep where the mountain hides its door. Walk between them."] }] },
    { id: "gorge", title: "The Weeping Stones", lv: 6, text: "Find the two weeping stones east of the road.", hint: "Kerozo said: east of the road, past the slope.",
      objs: [{ id: "reach", type: "reach", at: P(503, -1290), r: 9 }], loc: "gorge" },
    { id: "climb", title: "The Croaking Spire", lv: 6, text: "Climb the spire to the summit pools.", hint: "Ledges spiral up the tower. One ledge sits apart from the rest.",
      objs: [{ id: "cache", type: "examine", at: "side", label: "Open the moss-covered cache", mark: "glint", frag: "toads.2", optional: 1, lines: ["A cache wrapped in lotus leaves. Inside: a contract fragment."] },
             { id: "top", type: "reach", at: P(540, -1290), r: 6, up: 22 }], loc: "spire", locAfter: "summit" },
    { id: "pads", title: "The lily seals", lv: 7, text: "Step on the four summit pads in the order of the rhyme.", hint: "Ojiro knows the rhyme.",
      objs: [{ id: "talk", type: "talk", npc: "ojiro", lines: ["Gero, a climber! Few make it this high.", "Four frogs watch these pools. The rhyme goes:",
               "Little one first, the old one next, then where the sun gets up, and last where the road goes down.",
               "Step on their pads in that order and the seal opens. Wrong, and the pads forget."] },
             { id: "order", type: "order", base: P(540, -1290), up: 24, pts: [P(544.2, -1290), P(535.8, -1290), P(540, -1285.8), P(540, -1294.2)],
               names: ["pad by the little frog", "pad by the old frog", "pad by the south frog", "pad by the north frog"],
               order: [0, 1, 3, 2], frag: "toads.3", label: "Step on the", lines: ["The pads glow. A seal lifts out of the water: a contract fragment."] }] },
    { id: "poachers", title: "Poachers below", lv: 8, text: "Drive off the toad poachers camped east of the mountain.", hint: "Ojiro: 'They boil toads for oil. Their camp is east, below the stones.'",
      objs: [{ id: "fight", type: "defeat", at: P(608, -1192), r: 30, frag: "toads.4", foes: [
        { name: "Gamagiri the Oil Boiler", lvl: 11, hp: 4.5, dmg: 1.2, boss: 1, sp: ["slam"] }, { name: "Poacher", lvl: 7 }, { name: "Poacher", lvl: 7 }, { name: "Poacher", lvl: 8 }] }], loc: "camp" },
    { id: "train", title: "Toad Training Trial", lv: 12, text: "Pass the training trial on the pond stones.", hint: "Stand on the stones when the pond surges, and break every clay frog.",
      objs: [{ id: "trial", type: "frogs", at: P(552, -1270), r: 11, secs: 45, n: 5, surge: 6, frag: "toads.5", intro: ["Ojiro calls down from the spire: 'Five clay frogs. The pond surges every few breaths: be on a stone when it does!'"] }] },
    { id: "warden", title: "The Warden's test", lv: 12, text: "Face Iwagaeru, Warden of Kawazu.", hint: "The Warden waits in the basin once you hold all five fragments.",
      needFrags: 1, objs: [{ id: "boss", type: "defeat", at: P(547, -1268), r: 22, guardian: 1, foes: [
        { name: "Iwagaeru, Warden of Kawazu", lvl: 15, hp: 9, dmg: 1.3, boss: 1, beast: "toads", s: 2.6, rad: .9, sp: ["slam", "jet", "flop"] }],
        intro: ["A boulder in the pond opens one eye. It is not a boulder.", "\"Five fragments. Then show the mountain your strength, little climber.\""] }] }
  ],
  guardianWin: ["Iwagaeru settles into the pond with a sound like a landslide.", "\"Enough. You hit like a toad with something to prove. Good.\"",
    "\"Far to the west there is a vale older than this mountain, where the mist itself breathes. Its door is not ours to show. Earn it on your own.\"",
    "\"Sign, and the toads of Kawazu will answer when you call.\""],
  training: { at: P(552, -1270), text: "Practice on the pond stones with your toad." }
},

/* ------------------------------------------------------------ 2. WOLVES --------------- */
wolves: {
  title: "The Ashfang Hunt", place: "Ashfang Hollow", npcName: "Haiiro",
  rumor: "Hunters at the Leaf gates talk about paw prints as wide as a hand, just outside the walls.",
  anchor: P(620, -520), quiet: 130,
  locs: {
    trail:  { name: "The paw-print trail", at: P(230, -230), r: 20 },
    stones: { name: "The Grey Stones", at: P(600, -480), r: 16 },
    hollow: { name: "Ashfang Hollow", at: P(680, -560), r: 40 },
    den:    { name: "Scarjaw's den", at: P(775, -640), r: 18 },
    howl:   { name: "The Moon-howl Stone", at: P(722, -470), r: 10 }
  },
  props: [
    { t: "rock", at: P(596, -476), r: 2.6, h: 4, solid: 1 }, { t: "rock", at: P(606, -486), r: 2.2, h: 3.2, solid: 1 }, { t: "rock", at: P(592, -489), r: 1.8, h: 2.6, solid: 1 },
    { t: "trees", at: P(680, -560), r: 46, n: 26, keep: 30 },
    { t: "rock", at: P(780, -644), r: 4.5, h: 5, solid: 1 }, { t: "rock", at: P(770, -648), r: 3.4, h: 4, solid: 1 }, { t: "bones", at: P(774, -636) },
    { t: "howlstone", at: P(722, -470) }
  ],
  npcs: [
    { id: "haiiro", name: "Haiiro, wolf scout", beast: "wolves", s: .95, at: P(601, -481), up: 4, base: P(596, -476), yaw: 2.2, show: "stage>=1",
      idle: ["The wind turned. Something moves in the Hollow."] },
    { id: "ginsetsu", name: "Ginsetsu, the Pack Mother", beast: "wolves", s: 1.9, tint: 0xe8ecf2, at: P(690, -575), yaw: 3, show: "signed",
      idle: ["Run with my pack when the moon is high. We will know you."] }
  ],
  frags: [
    { id: "wolves.1", name: "Hunter's Scrap", src: "Tracking objective", hint: "One of the paw prints has something caught in it." },
    { id: "wolves.2", name: "Herd Token", src: "Hunt challenge", hint: "Run down the spirit deer with the pack." },
    { id: "wolves.3", name: "Snare Cord", src: "NPC quest", hint: "Haiiro wants the snares in the Hollow gone." },
    { id: "wolves.4", name: "Scarjaw's Fang", src: "Mini-boss", hint: "A rogue alpha keeps a den east of the Hollow." },
    { id: "wolves.5", name: "Howl Scroll", src: "Hidden exploration", hint: "A stone that sings to the moon. Listen to it." }
  ],
  stages: [
    { id: "tracks", title: "Tracks beyond the wall", lv: 3, text: "Follow the huge paw prints east of the village.", hint: "Outside the walls, east of the village.",
      discover: { at: P(230, -230), r: 22 }, loc: "trail",
      objs: [{ id: "trail", type: "chain", pts: [P(230, -230), P(325, -322), P(440, -405), P(545, -458)], label: "Examine the paw print", mark: "track", fragAt: 2, frag: "wolves.1",
        lines: ["A paw print, fresh. It leads east.", "Another print. The stride is long: running.", "Caught in this print: a torn hunter's scroll. One piece of a contract!", "The prints stop at a ring of grey stones ahead."] }] },
    { id: "scout", title: "The Wolf Scout", lv: 4, text: "Meet whoever waits at the Grey Stones.", hint: "Where the prints stopped.", loc: "stones", locAfter: "hollow",
      objs: [{ id: "talk", type: "talk", npc: "haiiro", lines: ["You followed my trail all the way from the wall. Not bad for two legs.", "I am Haiiro. I scout for the Ashfang pack.",
        "The pack does not sign with strangers. Hunt with us first. The Hollow is just southeast."] }] },
    { id: "herd", title: "Pack hunt: the herd", lv: 5, text: "Tag 3 spirit deer before they escape.", hint: "Get close and press interact, or strike them. They are fast.",
      objs: [{ id: "hunt", type: "hunt", at: P(680, -560), r: 34, n: 3, secs: 75, frag: "wolves.2", intro: ["Haiiro howls. Three pale deer burst from the trees!"] }] },
    { id: "snares", title: "Pack hunt: the trappers", lv: 6, text: "Disarm 4 snares in the Hollow. The trappers will not like it.", hint: "Haiiro: 'Steel jaws in the grass. Cut them all.'",
      objs: [{ id: "talk", type: "talk", npc: "haiiro", lines: ["Trappers lay steel jaws in our Hollow. Two cubs are already limping.", "Cut every snare. They will come at you."] },
             { id: "cut", type: "chain", any: 1, pts: [P(660, -540), P(700, -548), P(668, -590), P(708, -585)], label: "Cut the snare", mark: "snare", lines: ["Snare cut.", "Snare cut.", "Snare cut.", "The last snare snaps open."],
               foes: { at: P(684, -566), list: [{ name: "Trapper", lvl: 6 }, { name: "Trapper", lvl: 6 }, { name: "Trapper Boss", lvl: 8, hp: 1.6 }] }, frag: "wolves.3" }] },
    { id: "scarjaw", title: "Scarjaw", lv: 8, text: "Defeat Scarjaw, the rogue alpha, at its den.", hint: "East of the Hollow, among broken rocks and bones.", loc: "den",
      objs: [{ id: "fight", type: "defeat", at: P(774, -636), r: 26, frag: "wolves.4", foes: [{ name: "Scarjaw the Rogue Alpha", lvl: 10, hp: 4, dmg: 1.15, boss: 1, beast: "wolves", s: 1.5, tint: 0x5a4a44, rad: .7, sp: ["lunge", "howl"] }] }] },
    { id: "howl", title: "The Moon-howl Stone", lv: 8, text: "Stand by the singing stone and listen.", hint: "A tall stone on the rise north of the Hollow. At night it sings sooner.", loc: "howl",
      objs: [{ id: "listen", type: "stand", at: P(722, -470), r: 3.5, secs: 20, nightSecs: 8, frag: "wolves.5", lines: ["The stone hums, then howls. A scroll slides out of a crack at its foot."] }] },
    { id: "scent", title: "Tracking trial", lv: 10, text: "Follow the Pack Mother's scent marks before they fade.", hint: "Each mark fades after a while. Keep moving.",
      needFrags: 1, objs: [{ id: "trail", type: "scent", pts: [P(640, -600), P(712, -652), P(760, -560), P(690, -575)], secs: 25, intro: ["Haiiro: 'The Pack Mother left her scent for you. Follow it before the wind takes it.'"] }] },
    { id: "mother", title: "The Pack Mother", lv: 10, text: "Hold your ground against Ginsetsu and her pack.", hint: "She fights with two of her wolves.",
      needFrags: 1, objs: [{ id: "boss", type: "defeat", at: P(690, -575), r: 26, guardian: 1, foes: [
        { name: "Ginsetsu, the Pack Mother", lvl: 12, hp: 8, dmg: 1.25, boss: 1, beast: "wolves", s: 1.9, tint: 0xe8ecf2, rad: .8, sp: ["lunge", "howl", "pack"] },
        { name: "Ashfang wolf", lvl: 8, beast: "wolves", s: 1, rad: .5 }, { name: "Ashfang wolf", lvl: 8, beast: "wolves", s: 1, rad: .5 }],
        intro: ["A white wolf walks out of the trees, two more at her flanks.", "\"You hunt well. Now let us see if you stand well.\""] }] }
  ],
  guardianWin: ["Ginsetsu sits, tongue out, as if the fight had been play.", "\"You did not run. The pack remembers that.\"", "\"Sign with us, and Ashfang will run at your side.\""],
  training: { at: P(680, -560), text: "Run the Hollow with your wolf." }
},

/* ------------------------------------------------------------ 3. SNAKES --------------- */
snakes: {
  title: "The Pale Coil", place: "Sloughcoil Warrens", npcName: "Keeper Ubame",
  rumor: "On the old shrine road, merchants found a shed skin longer than their cart.",
  anchor: P(-1215, -1325), quiet: 110,
  locs: {
    skin:   { name: "The giant shed skin", at: P(-1150, -1056), r: 14 },
    crack:  { name: "The crack under the mesa", at: P(-1250, -1330), r: 10 },
    hall:   { name: "The Keeper's hall", at: P(-1166, -1322), r: 12 },
    pit:    { name: "The serpent pit", at: P(-1160, -1352), r: 14 }
  },
  props: [
    { t: "skin", at: P(-1150, -1056) },
    { t: "rock", at: P(-1257, -1322), r: 7, h: 16, solid: 1 }, { t: "rock", at: P(-1257, -1338), r: 7, h: 15, solid: 1 },
    ...maze(-1246, -1342, 4, [
      "##########",
      "..#...#..#",
      "#.#.#.#.##",
      "#...#.....",
      "##########"], 4.4),
    { t: "block", at: P(-1172, -1365), w: 72, d: 2, h: 4.4, solid: 1 }, { t: "block", at: P(-1172, -1299), w: 72, d: 2, h: 4.4, solid: 1 },
    { t: "block", at: P(-1137, -1332), w: 2, d: 68, h: 4.4, solid: 1 },
    { t: "block", at: P(-1207, -1353), w: 2, d: 22, h: 4.4, solid: 1 }, { t: "block", at: P(-1207, -1311), w: 2, d: 22, h: 4.4, solid: 1 },
    { t: "pond", at: P(-1160, -1352), r: 7, c: 0x2a4a2a },
    { t: "idol", at: P(-1172, -1312) }, { t: "idol", at: P(-1160, -1312) }, { t: "idol", at: P(-1148, -1318) },
    { t: "mural", at: P(-1166, -1330), yaw: 0 }
  ],
  npcs: [
    { id: "ubame", name: "Keeper Ubame", human: { outfit: "#3a2a4a", hair: "#ddd", body: "female" }, at: P(-1166, -1322), yaw: -1.6, show: "stage>=2",
      idle: ["The coils are patient. Be patient with them."] },
    { id: "shirokage", name: "Shirokage, the Pale Serpent", beast: "snakes", s: 2.4, tint: 0xeeeeee, at: P(-1160, -1352), yaw: 1.5, show: "signed",
      idle: ["Shed what you were. Keep what you learned."] }
  ],
  frags: [
    { id: "snakes.1", name: "Scale Map", src: "Hidden exploration", hint: "Look closely inside the crack's mouth." },
    { id: "snakes.2", name: "Coil Key", src: "Survival + navigation trial", hint: "Cross the coils before the venom rises." },
    { id: "snakes.3", name: "Egg Charm", src: "NPC quest", hint: "Ubame's nest is being raided." },
    { id: "snakes.4", name: "Idol Script", src: "Puzzle", hint: "The mural shows which idol wakes first." },
    { id: "snakes.5", name: "Venom Seal", src: "Mini-boss", hint: "Something big lives in the pit." }
  ],
  stages: [
    { id: "skin", title: "A shed skin in the dust", lv: 15, text: "Examine the giant shed skin by the old shrine road.", hint: "Along the Old Shrine Road, toward the Stone village.",
      discover: { at: P(-1150, -1056), r: 26 }, loc: "skin",
      objs: [{ id: "look", type: "examine", at: P(-1150, -1056), label: "Examine the shed skin", mark: "none", lines: ["Paper-thin scales, each as big as your palm. The skin points south, toward the red mesa."] }] },
    { id: "crack", title: "The crack", lv: 15, text: "Find a way under the mesa to the south.", hint: "South of the road, where the mesa splits.", loc: "crack",
      objs: [{ id: "reach", type: "reach", at: P(-1250, -1330), r: 7 }, { id: "map", type: "examine", at: P(-1243, -1335.5), label: "Pry loose the carved scale", mark: "glint", frag: "snakes.1", lines: ["A scale carved like a map of tunnels. One piece of a contract."] }] },
    { id: "keeper", title: "The Keeper", lv: 16, text: "Cross the tunnels and find whoever lives beyond.", hint: "The tunnels open into a hall.", loc: "hall",
      objs: [{ id: "talk", type: "talk", npc: "ubame", lines: ["Few find the crack. Fewer cross the coils.", "I am Ubame. I keep this place for the serpents.", "If you want their contract, cross the coils properly, against the venom. Then we talk."] }] },
    { id: "coils", title: "The coils", lv: 18, text: "Cross the tunnel maze from the crack to the hall in 120 s.", hint: "Start at the crack. Venom vents burn.",
      objs: [{ id: "run", type: "course", start: P(-1250, -1330), pts: [P(-1170, -1322)], secs: 120, vents: [P(-1232, -1328), P(-1216, -1336), P(-1196, -1328)], frag: "snakes.2", intro: ["Ubame: 'Go. The coils are counting.'"] }] },
    { id: "nest", title: "Nest raiders", lv: 19, text: "Stop the egg thieves at the pit.", hint: "Ubame: 'Thieves came down a rope by the pit.'",
      objs: [{ id: "fight", type: "defeat", at: P(-1160, -1345), r: 24, frag: "snakes.3", foes: [{ name: "Egg Thief", lvl: 17 }, { name: "Egg Thief", lvl: 17 }, { name: "Egg Thief", lvl: 18 }, { name: "Thief Leader", lvl: 20, hp: 1.8 }] }] },
    { id: "idols", title: "Three blind idols", lv: 20, text: "Wake the three idols in the order the mural shows.", hint: "The mural: the tallest coil eats first, the smallest last.",
      objs: [{ id: "order", type: "order", pts: [P(-1172, -1312), P(-1160, -1312), P(-1148, -1318)], names: ["middle idol", "tall idol", "small idol"], order: [1, 0, 2], frag: "snakes.4", label: "Touch the", lines: ["The idols' eyes open together. A script falls from the middle one."] }] },
    { id: "pit", title: "The Pit Brute", lv: 21, text: "Defeat the Pit Brute.", hint: "Down in the serpent pit.", loc: "pit",
      objs: [{ id: "fight", type: "defeat", at: P(-1160, -1352), r: 22, frag: "snakes.5", foes: [{ name: "Pit Brute", lvl: 23, hp: 4, dmg: 1.2, boss: 1, beast: "snakes", s: 1.6, tint: 0x5a6a3a, sp: ["lunge", "poison"] }] }] },
    { id: "pale", title: "Shirokage", lv: 22, text: "Face Shirokage, the Pale Serpent.", hint: "She rises from the pit when you hold all five fragments.",
      needFrags: 1, objs: [{ id: "boss", type: "defeat", at: P(-1160, -1352), r: 22, guardian: 1, foes: [{ name: "Shirokage, the Pale Serpent", lvl: 26, hp: 9, dmg: 1.3, boss: 1, beast: "snakes", s: 2.4, tint: 0xeeeeee, rad: .9, sp: ["lunge", "poison", "coil"] }],
        intro: ["The pit's water stills. A white serpent rises, slow as smoke."] }] }
  ],
  guardianWin: ["Shirokage coils around you, not tight. Testing.", "\"You shed your fear in there. Sign, and we will strike from your shadow.\""],
  training: { at: P(-1166, -1330), text: "Strike from the shadows with your snake." }
},

/* ------------------------------------------------------------ 4. HAWKS ---------------- */
hawks: {
  title: "Eyes of the Crags", place: "Takamine Crags", npcName: "Tobimaru",
  rumor: "A courier on the high pass found a feather as long as a sword.",
  anchor: P(-350, -2100), quiet: 100,
  locs: {
    feather: { name: "The sword feather", at: P(-160, -1878), r: 14 },
    eyrie:   { name: "Takamine Eyrie", at: P(-350, -2100), r: 20 },
    nest:    { name: "The high nest", at: P(-350, -2100), r: 6, up: 20 }
  },
  props: [
    { t: "feather", at: P(-160, -1878) },
    { t: "tent", at: P(-336, -2082), yaw: .5 }, { t: "perch", at: P(-341, -2088) },
    ...spire(-350, -2100, 4.5, 21, 7, .8, 1.5, 0, 2.6),
    { t: "ledge", at: P(-350 + Math.cos(13 * .8 + .4) * 10.5, -2100 + Math.sin(13 * .8 + .4) * 10.5), up: 21, w: 2.2, d: 2.2, base: P(-350, -2100), side: 1, nest: 1 }
  ],
  npcs: [
    { id: "tobimaru", name: "Tobimaru, hawk master", human: { outfit: "#5a4026", hair: "#2a1a10", body: "male" }, at: P(-338, -2086), yaw: 2.5, show: "stage>=1", idle: ["Look up. Always look up."] },
    { id: "stormtalon", name: "Stormtalon", beast: "hawks", s: 2.2, at: P(-350, -2100), up: 21, base: P(-350, -2100), yaw: 1, show: "signed", idle: ["Kree."] }
  ],
  frags: [
    { id: "hawks.1", name: "Signal Ledger", src: "Scouting mission", hint: "Smugglers mark the passes with hidden signals." },
    { id: "hawks.2", name: "Wind Ribbon", src: "Aerial challenge", hint: "Run the rings on the crag." },
    { id: "hawks.3", name: "Talon Band", src: "NPC quest", hint: "Someone is robbing the eyrie's nests." },
    { id: "hawks.4", name: "Sky Scroll", src: "Hidden exploration", hint: "The highest nest is not on the ledges' path." },
    { id: "hawks.5", name: "Trial Feather", src: "Hawk trial", hint: "Beat the hawk to its marks." }
  ],
  stages: [
    { id: "feather", title: "A sword-long feather", lv: 18, text: "Examine the giant feather on the high pass.", hint: "On the High Pass, east end.", discover: { at: P(-160, -1878), r: 26 }, loc: "feather",
      objs: [{ id: "look", type: "examine", at: P(-160, -1878), label: "Pick up the feather", mark: "none", lines: ["A hawk feather taller than you. Its quill has a hole drilled in it, the mark of a trained bird. Someone keeps hawks west of here, up on the crags."] }] },
    { id: "master", title: "The hawk master", lv: 18, text: "Find the hawk keeper on the crags to the west.", hint: "West of the pass, on the crags.", loc: "eyrie",
      objs: [{ id: "talk", type: "talk", npc: "tobimaru", lines: ["That's my bird's feather. You walked it all the way here?", "I'm Tobimaru. My hawks watch these passes. Smugglers have been marking them with hidden signals.",
        "Find all four signals, and my hawks might take you seriously."] }] },
    { id: "scout", title: "Scouting the passes", lv: 19, text: "Find the 4 hidden smuggler signals around the passes.", hint: "Tobimaru: 'Cairns with red cloth. Look near the trails: the high pass, the frost trail and the old roads.'",
      objs: [{ id: "sig", type: "chain", any: 1, hidden: 1, pts: [P(-480, -1836), P(-560, -2300), P(-1000, -1650), P(-150, -2150)], label: "Pull down the smuggler signal", mark: "cairn", frag: "hawks.1",
        lines: ["Signal one down.", "Signal two down.", "Signal three down.", "Last signal. A ledger was hidden under it: one piece of a contract."] }] },
    { id: "rings", title: "Updraft run", lv: 21, text: "Touch the 6 wind rings on the crag in 90 s.", hint: "The rings follow the ledges up.",
      objs: [{ id: "run", type: "course", base: P(-350, -2100), pts: [[-343, -2100, 1.5], [-345.6, -2094.6, 4.5], [-352, -2093.2, 7.5], [-356.8, -2098, 10.5], [-353.4, -2106.3, 13.5], [-344.6, -2104.6, 16.5]], ringUp: 1.4, secs: 90, frag: "hawks.2", intro: ["Tobimaru: 'Go! Six rings, the hawks are timing you.'"] }] },
    { id: "robbers", title: "Nest robbers", lv: 22, text: "Stop the nest robbers at the crag's foot.", hint: "Tobimaru: 'They come at dusk with nets.'",
      objs: [{ id: "fight", type: "defeat", at: P(-362, -2118), r: 26, frag: "hawks.3", foes: [{ name: "Nest Robber", lvl: 20 }, { name: "Nest Robber", lvl: 20 }, { name: "Nest Robber", lvl: 21 }, { name: "Net Master", lvl: 23, hp: 1.8 }] }] },
    { id: "nest", title: "The high nest", lv: 22, text: "Find the highest nest on the crag.", hint: "Above the last ring, a little out of reach.", loc: "nest",
      objs: [{ id: "scroll", type: "examine", at: "nest", label: "Take the scroll from the nest", mark: "glint", frag: "hawks.4", lines: ["Between twigs and feathers: a rolled sky scroll."] }] },
    { id: "trial", title: "Hawk Trial", lv: 26, text: "Reach 5 dive marks before the hawk does.", hint: "Each mark lasts 12 s.",
      objs: [{ id: "marks", type: "scent", pts: [P(-330, -2120), P(-372, -2122), P(-376, -2080), P(-326, -2078), P(-350, -2128)], secs: 12, frag: "hawks.5", intro: ["Tobimaru whistles. A hawk circles: it will dive at each mark."] }] },
    { id: "storm", title: "Stormtalon", lv: 26, text: "Defeat Stormtalon.", hint: "It dives from above. Strike when it lands.", needFrags: 1,
      objs: [{ id: "boss", type: "defeat", at: P(-350, -2118), r: 24, guardian: 1, foes: [{ name: "Stormtalon", lvl: 30, hp: 8, dmg: 1.3, boss: 1, beast: "hawks", s: 2.2, rad: .8, fly: 1, sp: ["dive", "gust"] }], intro: ["A shadow crosses the sun. Stormtalon drops from the crag."] }] }
  ],
  guardianWin: ["Stormtalon lands on the tent pole, which bends dangerously.", "\"Kree.\" Tobimaru laughs: 'That means sign the thing.'"],
  training: { at: P(-350, -2112), text: "Scout the crag with your hawk." }
},

/* ------------------------------------------------------------ 5. SLUGS ---------------- */
slugs: {
  title: "The Veilwater Sanctuary", place: "Veilwater Sanctuary", npcName: "Healer Shizuku",
  rumor: "Pilgrims at the dragon spring found a trail of glowing slime leading upriver.",
  anchor: P(-955, -1930), quiet: 110,
  locs: {
    trail: { name: "The glowing trail", at: P(-980, -2050), r: 14 },
    falls: { name: "Veilwater Falls", at: P(-955, -1918), r: 14 },
    grotto:{ name: "The grotto behind the falls", at: P(-955, -1934), r: 8 }
  },
  props: [
    { t: "slime", at: P(-980, -2050) },
    { t: "block", at: P(-955, -1944), w: 26, d: 6, h: 14, solid: 1 },
    { t: "block", at: P(-966, -1934), w: 4, d: 14, h: 14, solid: 1 }, { t: "block", at: P(-944, -1934), w: 4, d: 14, h: 14, solid: 1, gapZ: 1 },
    { t: "terrace", at: P(-955, -1932), r: 14, dy: .2 },
    { t: "roofslab", at: P(-955, -1934), w: 20, d: 12, up: 6 },
    { t: "fall", at: P(-955, -1926.5), w: 14, h: 12, yaw: 0 }, { t: "pond", at: P(-955, -1918), r: 7 },
    { t: "lamp", at: P(-900, -1990) }, { t: "lamp", at: P(-1000, -2020) }, { t: "lamp", at: P(-1060, -1920) }, { t: "lamp", at: P(-890, -1900) },
    ...ringPts(-955, -1934, 3.4, 4, .78).map((p, i) => ({ t: "ledge", at: p, up: .35, w: 1.6, d: 1.6, base: P(-955, -1932), terraceTop: 1, pad: 1, i }))
  ],
  npcs: [
    { id: "shizuku", name: "Healer Shizuku", human: { outfit: "#3a6a6a", hair: "#7ad0c0", body: "female" }, at: P(-951, -1938), yaw: 3.1, show: "stage>=2", idle: ["Rest here a while. The water is kind."] },
    { id: "kokemi", name: "Kokemi, the Moss Mother", beast: "slugs", s: 2.6, at: P(-955, -1906), yaw: 3.1, show: "signed", idle: ["Mmm. You came back. Good."] },
    { id: "trav1", name: "Wounded traveller", human: { outfit: "#6a5a4a", body: "male" }, at: P(-930, -1880), sit: 1, yaw: 1, show: "stage==3" },
    { id: "trav2", name: "Wounded traveller", human: { outfit: "#4a5a6a", body: "female" }, at: P(-985, -1860), sit: 1, yaw: 2, show: "stage==3" },
    { id: "trav3", name: "Wounded hunter", human: { outfit: "#5a6a3a", body: "male" }, at: P(-1010, -1960), sit: 1, yaw: 0, show: "stage==3" }
  ],
  frags: [
    { id: "slugs.1", name: "Healer's Note", src: "Support task", hint: "Tend the wounded around the falls." },
    { id: "slugs.2", name: "Moss Seal", src: "Exploration", hint: "Four moss lamps light the river banks." },
    { id: "slugs.3", name: "Still Water", src: "Chakra control", hint: "Shizuku's pads train a calm mind." },
    { id: "slugs.4", name: "Cleansed Core", src: "Mini-boss", hint: "Something rotten fouls the river." },
    { id: "slugs.5", name: "Sanctuary Seal", src: "Sanctuary trial", hint: "Keep the healing circle through the waves." }
  ],
  stages: [
    { id: "trail", title: "A glowing trail", lv: 30, text: "Examine the glowing slime trail near the dragon spring.", hint: "Near the shrine at the river's source.", discover: { at: P(-980, -2050), r: 24 }, loc: "trail",
      objs: [{ id: "look", type: "examine", at: P(-980, -2050), label: "Touch the glowing slime", mark: "none", lines: ["Cool and soothing: the scratch on your hand closes. The trail leads north, upriver."] }] },
    { id: "falls", title: "Behind the falls", lv: 30, text: "Follow the river north to the falls and find the way behind them.", hint: "The water curtain hides an opening. Walk through it.", loc: "falls", locAfter: "grotto",
      objs: [{ id: "reach", type: "reach", at: P(-955, -1934), r: 4 }] },
    { id: "healer", title: "The healer", lv: 31, text: "Talk to the healer in the grotto.", hint: "",
      objs: [{ id: "talk", type: "talk", npc: "shizuku", lines: ["You found the way behind the water. Then the slugs already like you.", "I am Shizuku. The Moss Mother heals; so do we.",
        "Three people lie hurt along the river. Sit with each a while; your chakra will do the rest."] }] },
    { id: "tend", title: "Wounded travellers", lv: 31, text: "Tend the 3 wounded: stay beside each for 5 s.", hint: "Along the river banks around the falls.",
      objs: [{ id: "t1", type: "stand", at: P(-930, -1880), r: 2.4, secs: 5, lines: ["The traveller's breathing eases."] }, { id: "t2", type: "stand", at: P(-985, -1860), r: 2.4, secs: 5, lines: ["She thanks you quietly."] },
             { id: "t3", type: "stand", at: P(-1010, -1960), r: 2.4, secs: 5, frag: "slugs.1", lines: ["The hunter presses a folded note into your hand: Shizuku's own, a contract fragment."] }] },
    { id: "lamps", title: "Moss lamps", lv: 32, text: "Light the 4 moss lamps along the river.", hint: "Banks east, west and south of the falls.",
      objs: [{ id: "lamps", type: "chain", any: 1, pts: [P(-900, -1990), P(-1000, -2020), P(-1060, -1920), P(-890, -1900)], label: "Light the moss lamp", mark: "none", frag: "slugs.2", lines: ["Lit.", "Lit.", "Lit.", "The fourth lamp flares green. A sealed moss tablet waits beneath it."] }] },
    { id: "calm", title: "Still water", lv: 33, text: "Step on each pad the moment it lights, 8 times in a row.", hint: "In the grotto. Calm, not fast.",
      objs: [{ id: "pads", type: "pads", base: P(-955, -1932), pts: ringPts(-955, -1934, 3.4, 4, .78), n: 8, window: 2.6, frag: "slugs.3", intro: ["Shizuku: 'Breathe. Go where the light goes.'"] }] },
    { id: "rot", title: "The rot beast", lv: 34, text: "Destroy the rot beast fouling the river.", hint: "Downriver, south of the falls.",
      objs: [{ id: "fight", type: "defeat", at: P(-940, -2010), r: 24, frag: "slugs.4", foes: [{ name: "Rot Beast", lvl: 35, hp: 4.2, dmg: 1.2, boss: 1, beast: "slugs", s: 1.8, tint: 0x5a4a2a, sp: ["poison", "slam"] }] }] },
    { id: "circle", title: "Sanctuary Trial", lv: 36, text: "Stay inside the healing circle for 60 s.", hint: "In front of the falls. Waves of raiders come.",
      objs: [{ id: "hold", type: "survive", at: P(-955, -1905), r: 6, secs: 60, waves: { every: 15, lvl: 34, n: 2 }, frag: "slugs.5", intro: ["Shizuku: 'Hold the circle. Whatever comes.'"] }] },
    { id: "mother", title: "Kokemi", lv: 36, text: "Prove yourself to Kokemi, the Moss Mother.", hint: "She rises from the pool when you hold all five fragments.", needFrags: 1,
      objs: [{ id: "boss", type: "defeat", at: P(-955, -1906), r: 22, guardian: 1, foes: [{ name: "Kokemi, the Moss Mother", lvl: 40, hp: 10, dmg: 1.25, boss: 1, beast: "slugs", s: 2.6, rad: 1, sp: ["poison", "split", "slam"] }], intro: ["The pool bulges. A slug the size of a house rises, glowing."] }] }
  ],
  guardianWin: ["Kokemi splits in two, then flows back together, unbothered.", "\"Mmm. You hit hard and you healed others. Both matter. Sign.\""],
  training: { at: P(-955, -1905), text: "Practice healing drills with your slug." }
},

/* ------------------------------------------------------------ 6. FOXES ---------------- */
foxes: {
  title: "The Nine Lights", place: "Mirrorleaf Wood", npcName: "The Masked Wanderer",
  rumor: "Shrine keepers say one carved fox is always missing a tail, and nobody remembers carving it that way.",
  anchor: P(2150, 1950), quiet: 90,
  locs: {
    den:     { name: "The ninth carving", at: P(-812, -1690), r: 12 },
    orchard: { name: "Foxfire at the orchard", at: P(-300, 1180), r: 14 },
    lotus:   { name: "The masked wanderer's pond", at: P(128, 1640), r: 14 },
    ferry:   { name: "The ferryman's debt", at: P(1380, 1660), r: 20 },
    wood:    { name: "Mirrorleaf Wood", at: P(2150, 1950), r: 40 }
  },
  props: [
    { t: "carving", at: P(-812, -1690) }, { t: "foxfire", at: P(-300, 1180) },
    { t: "stone", at: P(112, 1660), r: 1 }, { t: "stone", at: P(124, 1664), r: 1 }, { t: "stone", at: P(136, 1660), r: 1 },
    { t: "trees", at: P(2150, 1950), r: 48, n: 34, keep: 22, tint: 0xc04a7a },
    ...ringPts(2150, 1950, 20, 5, .3).map(p => ({ t: "lantern", at: p })), { t: "torii", at: P(2150, 1925), yaw: 0 }
  ],
  npcs: [
    { id: "wanderer", name: "The Masked Wanderer", human: { outfit: "#e8e2d8", hair: "#ffffff", body: "female" }, mask: 1, at: P(128, 1640), yaw: 3, show: "stage>=2", idle: ["Mirrors lie. Ponds don't. Or is it the other way round?"] },
    { id: "kohaku", name: "Kohaku of the Nine Lights", beast: "foxes", s: 2.2, at: P(2150, 1950), yaw: 0, show: "signed", idle: ["Nine tails, nine lights. You may borrow one."] }
  ],
  frags: [
    { id: "foxes.1", name: "Orchard Ember", src: "Encounter", hint: "Foxfire dances in an orchard after dark." },
    { id: "foxes.2", name: "Riddle Leaf", src: "Puzzle", hint: "The wanderer's riddle names the true stone." },
    { id: "foxes.3", name: "Ferry Token", src: "NPC quest", hint: "The ferryman owes the foxes a favour." },
    { id: "foxes.4", name: "Lantern Scroll", src: "Tracking", hint: "Fox lanterns light a path through the wood." },
    { id: "foxes.5", name: "Mask Shard", src: "Major encounter", hint: "Someone in the wood wears a fox's face." }
  ],
  stages: [
    { id: "carving", title: "The ninth carving", lv: 35, text: "Examine the fox carving with the missing tail.", hint: "At the fox shrine near the high pass.", discover: { at: P(-812, -1690), r: 24 }, loc: "den",
      objs: [{ id: "look", type: "examine", at: P(-812, -1690), label: "Trace the carving", mark: "none", lines: ["Eight tails are carved. The ninth is only a scratch: an arrow pointing far to the south."] }] },
    { id: "orchard", title: "Foxfire at the orchard", lv: 36, text: "Watch for foxfire in the orchard south of the village.", hint: "It shows quickly at night; by day you must wait longer.", loc: "orchard",
      objs: [{ id: "watch", type: "stand", at: P(-300, 1180), r: 4, secs: 25, nightSecs: 6, frag: "foxes.1", lines: ["Blue fire gathers into a small fox, which drops an ember at your feet and is gone."] }] },
    { id: "wanderer", title: "The masked wanderer", lv: 38, text: "Meet the masked stranger at the lotus pond.", hint: "The lotus pond shrine.", loc: "lotus",
      objs: [{ id: "talk", type: "talk", npc: "wanderer", lines: ["You carry foxfire. How rude of it to choose you.", "A riddle, then. Three stones: the one the moon touches first is a liar; the one that sleeps last is honest; the middle one only repeats.",
        "Touch them from the honest one to the liar."] }] },
    { id: "riddle", title: "Riddle at the pond", lv: 38, text: "Touch the stones from the honest one to the liar.", hint: "East stone sleeps last; west stone sees the moon first.",
      objs: [{ id: "order", type: "order", pts: [P(112, 1660), P(124, 1664), P(136, 1660)], names: ["west stone", "middle stone", "east stone"], order: [2, 1, 0], frag: "foxes.2", label: "Touch the", lines: ["The wanderer claps. A leaf falls from the mask: a contract fragment."] }] },
    { id: "ferry", title: "The ferryman's debt", lv: 40, text: "Clear the bandits robbing the ferry.", hint: "At the ferryman's rest by the river.", loc: "ferry",
      objs: [{ id: "fight", type: "defeat", at: P(1380, 1660), r: 30, frag: "foxes.3", foes: [{ name: "River Bandit", lvl: 38 }, { name: "River Bandit", lvl: 38 }, { name: "River Bandit", lvl: 39 }, { name: "River Bandit", lvl: 39 }, { name: "Bandit Chief", lvl: 42, hp: 1.8 }] }] },
    { id: "wood", title: "Find the wood", lv: 42, text: "Find the wood where the leaves look like mirrors.", hint: "The ferryman: 'East, past the farms, where the road bends north.'", loc: "wood",
      objs: [{ id: "reach", type: "reach", at: P(2150, 1950), r: 30 }] },
    { id: "lanterns", title: "Mirror paths", lv: 44, text: "Light the fox lanterns in the order they flicker.", hint: "Watch which lantern flickers next.",
      objs: [{ id: "lan", type: "chain", pts: ringPts(2150, 1950, 20, 5, .3), label: "Light the lantern", mark: "none", frag: "foxes.4", lines: ["Lit.", "Lit.", "Lit.", "Lit.", "The last lantern burns white. A scroll unrolls inside it."] }] },
    { id: "false", title: "The false fox", lv: 48, text: "Unmask the illusionist in the wood.", hint: "It wears a fox's face.",
      objs: [{ id: "fight", type: "defeat", at: P(2150, 1950), r: 26, frag: "foxes.5", foes: [{ name: "The False Fox", lvl: 50, hp: 4.5, dmg: 1.25, boss: 1, sp: ["blink", "veil"] }] }] },
    { id: "trial", title: "Fox Spirit Trial", lv: 55, text: "Strike the real fox among the illusions within 60 s.", hint: "Illusions fade when struck; the real one bleeds.", needFrags: 1,
      objs: [{ id: "veil", type: "veil", at: P(2150, 1950), r: 18, secs: 60, n: 5, intro: ["Five foxes circle you, all the same. Only one is real."] }] },
    { id: "kohaku", title: "Kohaku of the Nine Lights", lv: 55, text: "Face Kohaku.", hint: "", needFrags: 1,
      objs: [{ id: "boss", type: "defeat", at: P(2150, 1950), r: 24, guardian: 1, foes: [{ name: "Kohaku of the Nine Lights", lvl: 58, hp: 10, dmg: 1.35, boss: 1, beast: "foxes", s: 2.2, rad: .8, sp: ["blink", "veil", "foxfire"] }], intro: ["The Wanderer takes off the mask. Behind it: a fox's face, smiling.", "\"Did you think I'd make it easy?\""] }] }
  ],
  guardianWin: ["Kohaku laughs, nine tails flaring.", "\"Clever and stubborn. My favourite kind of fool. Sign.\""],
  training: { at: P(2150, 1950), text: "Play illusion games with your fox." }
},

/* ------------------------------------------------------------ 7. KOMAINU -------------- */
komainu: {
  title: "The Twin Wardens", place: "Twin Warden Shrine", npcName: "Tamaki",
  rumor: "Caravan guards saw a stone lion-dog half buried in the dunes, its head turned as if listening.",
  anchor: P(-1100, 2100), quiet: 100,
  locs: {
    statue: { name: "The buried lion-dog", at: P(-1050, 1950), r: 14 },
    shrine: { name: "Twin Warden Shrine", at: P(-1100, 2100), r: 30 }
  },
  props: [
    { t: "statue", at: P(-1050, 1950), sp: "komainu", s: 1, yaw: 2.6, sink: .8 },
    { t: "terrace", at: P(-1100, 2100), r: 22, dy: .4 },
    { t: "torii", at: P(-1100, 2078), yaw: 0 }, { t: "statue", at: P(-1108, 2080), sp: "komainu", s: 1.1, yaw: 0, terraceTop: 1 }, { t: "statue", at: P(-1092, 2080), sp: "komainu", s: 1.1, yaw: 0, terraceTop: 1 },
    { t: "shrine", at: P(-1100, 2118), yaw: Math.PI, s: 2, terraceTop: 1 },
    ...ringPts(-1100, 2100, 12, 4, Math.PI / 4).map(p => ({ t: "pillar", at: p, terraceTop: 1 }))
  ],
  npcs: [
    { id: "tamaki", name: "Tamaki, last shrine keeper", human: { outfit: "#e8e8f0", hair: "#ccccdd", body: "female" }, ghost: 1, at: P(-1100, 2110), yaw: 0, terraceTop: 1, show: "stage>=1", idle: ["The wardens sleep lightly."] },
    { id: "agyo", name: "Agyo and Ungyo", beast: "komainu", s: 2, at: P(-1100, 2094), yaw: 0, terraceTop: 1, show: "signed", idle: ["(One opens its mouth. One keeps it shut. Both watch you.)"] }
  ],
  frags: [
    { id: "komainu.1", name: "Lantern Writ", src: "Puzzle", hint: "The reliefs show the order of the pillars." },
    { id: "komainu.2", name: "Gate Plaque", src: "Shrine challenge", hint: "Hold the gate." },
    { id: "komainu.3", name: "Bell Rubbing", src: "Hidden exploration", hint: "A bell is buried somewhere behind the shrine." },
    { id: "komainu.4", name: "Warden's Seal", src: "Mini-boss", hint: "Grave robbers took the shrine's seal." },
    { id: "komainu.5", name: "Twin Seal", src: "Guardian trial", hint: "Survive the stone wardens." }
  ],
  stages: [
    { id: "statue", title: "A lion-dog in the sand", lv: 45, text: "Examine the buried stone lion-dog.", hint: "In the Sunscar dunes, south-east of the Sand village.", discover: { at: P(-1050, 1950), r: 26 }, loc: "statue",
      objs: [{ id: "look", type: "examine", at: P(-1050, 1950), label: "Brush the sand off the statue", mark: "none", lines: ["Its mouth is open, as if calling. It faces a shrine roof half hidden in the dunes to the north-west."] }] },
    { id: "shrine", title: "The abandoned shrine", lv: 45, text: "Find the shrine the statue faces.", hint: "North-west of the statue.", loc: "shrine",
      objs: [{ id: "reach", type: "reach", at: P(-1100, 2100), r: 14 }, { id: "talk", type: "talk", npc: "tamaki", lines: ["A visitor. The first in eighty years.", "I am Tamaki. I kept this shrine; I still do, after a fashion.",
        "The wardens sleep. Wake the shrine and they may test you. The pillars first: the reliefs show the order."] }] },
    { id: "pillars", title: "Ancient mechanisms", lv: 46, text: "Light the four pillars in the order of the reliefs.", hint: "Tamaki: 'The open mouth speaks first, then the sun, then the closed mouth, then the moon.'",
      objs: [{ id: "order", type: "order", pts: ringPts(-1100, 2100, 12, 4, Math.PI / 4), names: ["south-east pillar (open mouth)", "south-west pillar (sun)", "north-west pillar (closed mouth)", "north-east pillar (moon)"], order: [0, 1, 2, 3], frag: "komainu.1", label: "Light the", lines: ["The pillars hum together. A writ slides out of the altar."] }] },
    { id: "gate", title: "Hold the gate", lv: 48, text: "Hold the shrine gate for 60 s.", hint: "Stay by the torii.",
      objs: [{ id: "hold", type: "survive", at: P(-1100, 2078), r: 7, secs: 60, waves: { every: 14, lvl: 46, n: 2 }, frag: "komainu.2", intro: ["Tamaki: 'Robbers. They come for the shrine every time it wakes.'"] }] },
    { id: "bell", title: "The buried bell", lv: 49, text: "Find the bell buried behind the shrine.", hint: "Behind the shrine, where the sand rings when you step.",
      objs: [{ id: "dig", type: "examine", at: P(-1112, 2142), label: "Dig up the bell", mark: "none", frag: "komainu.3", lines: ["A bronze bell, green with age. You take a rubbing of its seal."] }] },
    { id: "robbers", title: "The robbers' chief", lv: 50, text: "Take back the warden's seal from the robbers' chief.", hint: "Their camp is east of the shrine.",
      objs: [{ id: "fight", type: "defeat", at: P(-1040, 2110), r: 26, frag: "komainu.4", foes: [{ name: "Chief Sabaku", lvl: 52, hp: 4.5, dmg: 1.2, boss: 1, sp: ["slam"] }, { name: "Grave Robber", lvl: 48 }, { name: "Grave Robber", lvl: 48 }] }] },
    { id: "trial", title: "Guardian Trial", lv: 52, text: "Survive the stone wardens for 45 s.", hint: "Keep moving inside the shrine yard.",
      objs: [{ id: "hold", type: "survive", at: P(-1100, 2100), r: 14, secs: 45, waves: { every: 10, lvl: 50, n: 2, beast: "komainu" }, frag: "komainu.5", intro: ["The statues' eyes glow. Stone feet scrape."] }] },
    { id: "twins", title: "Agyo and Ungyo", lv: 52, text: "Defeat both wardens.", hint: "", needFrags: 1,
      objs: [{ id: "boss", type: "defeat", at: P(-1100, 2096), r: 22, guardian: 1, foes: [
        { name: "Agyo, the open mouth", lvl: 56, hp: 7, dmg: 1.3, boss: 1, beast: "komainu", s: 2, rad: .9, sp: ["roar", "slam"] },
        { name: "Ungyo, the closed mouth", lvl: 56, hp: 7, dmg: 1.3, boss: 1, beast: "komainu", s: 2, rad: .9, tint: 0x9a8a6a, sp: ["slam", "guard"] }], intro: ["The two statues step down from their plinths."] }] },
    { id: "done", title: "", hidden: 1, objs: [] }
  ].filter(s => !s.hidden),
  guardianWin: ["Agyo roars; Ungyo hums. Together they bow.", "Tamaki: 'They accept you. Sign, and the wardens will stand where you stand.'"],
  training: { at: P(-1100, 2100), text: "Guard drills with your warden." }
},

/* ------------------------------------------------------------ 8. RAIJU ---------------- */
raiju: {
  title: "Ride the Storm", place: "Thunderhead Steppe", npcName: "Raiko",
  rumor: "Herders near the cloud road find rings of scorched grass, perfectly round, after storms.",
  anchor: P(820, -2020), quiet: 100,
  locs: {
    rings: { name: "The scorched rings", at: P(730, -1830), r: 14 },
    camp:  { name: "Raiko's storm camp", at: P(800, -1990), r: 18 },
    steppe:{ name: "Thunderhead Steppe", at: P(830, -2035), r: 40 }
  },
  props: [
    { t: "scorch", at: P(730, -1830) }, { t: "tent", at: P(800, -1990), yaw: 2 }, { t: "fire", at: P(806, -1985) }, { t: "bell", at: P(795, -1983) },
    { t: "rod", at: P(840, -2050) }, { t: "rod", at: P(790, -2070) }, { t: "rod", at: P(860, -1990) }
  ],
  npcs: [
    { id: "raiko", name: "Raiko, storm-chaser", human: { outfit: "#2a3a6a", hair: "#ffe060", body: "male" }, at: P(802, -1993), yaw: 2.6, show: "stage>=1", idle: ["Smell that? Ozone. Good day for it."] },
    { id: "raitei", name: "Raitei, the Thunder Beast", beast: "raiju", s: 2.2, at: P(830, -2035), yaw: 2, show: "signed", idle: ["(Sparks crawl along its fur. It purrs like distant thunder.)"] }
  ],
  frags: [
    { id: "raiju.1", name: "Rod Charge", src: "Lightning objective", hint: "Stand by the rods when the sky strikes." },
    { id: "raiju.2", name: "Thunderstone", src: "Exploration", hint: "Stones on the steppe glow only in a storm." },
    { id: "raiju.3", name: "Hunter's Charm", src: "NPC quest", hint: "Storm hunters are after the beast." },
    { id: "raiju.4", name: "Hound Fang", src: "Mini-boss", hint: "A lightning hound prowls the steppe." },
    { id: "raiju.5", name: "Storm Seal", src: "Raiju trial", hint: "Survive the strike field." }
  ],
  stages: [
    { id: "rings", title: "Scorched rings", lv: 48, text: "Examine the scorched rings off the thunder road.", hint: "Off the road east of the Cloud village.", discover: { at: P(730, -1830), r: 26 }, loc: "rings",
      objs: [{ id: "look", type: "examine", at: P(730, -1830), label: "Examine the scorched ring", mark: "none", lines: ["The grass is glassy at the center. Claw marks lead north-east, toward the steppe."] }] },
    { id: "camp", title: "Raiko's camp", lv: 48, text: "Find the storm-chaser camping on the steppe.", hint: "North-east of the rings.", loc: "camp", locAfter: "steppe",
      objs: [{ id: "talk", type: "talk", npc: "raiko", lines: ["Another storm-chaser? No, you look like you want the beast itself.", "I'm Raiko. The Thunder Beast comes down with storms here, every so often.",
        "Can't wait for a storm? Ring that bell. It calls one. Don't ask how."] }] },
    { id: "rods", title: "Lightning rods", lv: 50, text: "During a storm, stand by each of the 3 rods when lightning strikes.", hint: "No storm? Ring the Storm Bell at Raiko's camp.",
      objs: [{ id: "rods", type: "chain", any: 1, storm: 1, pts: [P(840, -2050), P(790, -2070), P(860, -1990)], label: "Hold the lightning rod", mark: "none", frag: "raiju.1", lines: ["The rod drinks a bolt.", "Another bolt caught.", "The third rod glows white: a charged seal falls from it."] }] },
    { id: "stones", title: "Thunderstones", lv: 51, text: "Find the 4 thunderstones (they glow only in a storm).", hint: "Scattered on the steppe. Storm, or the bell.",
      objs: [{ id: "st", type: "chain", any: 1, storm: 1, hidden: 1, pts: [P(870, -2080), P(760, -2020), P(840, -1960), P(905, -2030)], label: "Pick up the thunderstone", mark: "glint", frag: "raiju.2", lines: ["One.", "Two.", "Three.", "The fourth stone cracks open into a fragment."] }] },
    { id: "hunters", title: "Storm hunters", lv: 52, text: "Drive off the storm hunters.", hint: "Raiko: 'They want to cage it.'",
      objs: [{ id: "fight", type: "defeat", at: P(860, -2060), r: 28, frag: "raiju.3", foes: [{ name: "Storm Hunter", lvl: 50 }, { name: "Storm Hunter", lvl: 50 }, { name: "Storm Hunter", lvl: 51 }, { name: "Storm Hunter", lvl: 51 }, { name: "Cage Master", lvl: 54, hp: 1.8 }] }] },
    { id: "hound", title: "The thunder hound", lv: 53, text: "Defeat the thunder hound.", hint: "It roams the steppe's east side.",
      objs: [{ id: "fight", type: "defeat", at: P(895, -2045), r: 26, frag: "raiju.4", foes: [{ name: "Thunder Hound", lvl: 55, hp: 4.5, dmg: 1.25, boss: 1, beast: "raiju", s: 1.4, tint: 0x3a4a8a, sp: ["lunge", "bolt"] }] }] },
    { id: "trial", title: "Raiju Trial", lv: 56, text: "Survive 45 s in the strike field.", hint: "Watch for the rings on the ground.",
      objs: [{ id: "field", type: "survive", at: P(830, -2035), r: 14, secs: 45, strikes: 1, frag: "raiju.5", intro: ["The sky goes black. Rings of light burn into the grass around you."] }] },
    { id: "raitei", title: "Raitei", lv: 56, text: "Face Raitei, the Thunder Beast.", hint: "It comes with the storm.", needFrags: 1,
      objs: [{ id: "boss", type: "defeat", at: P(830, -2035), r: 24, guardian: 1, foes: [{ name: "Raitei, the Thunder Beast", lvl: 60, hp: 10, dmg: 1.35, boss: 1, beast: "raiju", s: 2.2, rad: .9, sp: ["lunge", "bolt", "storm"] }], intro: ["Lightning hits the steppe and does not leave. It has legs."] }] }
  ],
  guardianWin: ["Raitei sits in the rain, crackling, pleased.", "\"Kh-rrr.\" Raiko: 'It wants you to sign. I think. Do it before it changes its mind.'"],
  training: { at: P(830, -2035), text: "Chase storms with your raiju." }
},

/* ------------------------------------------------------------ 9. DRAGONS -------------- */
dragons: {
  title: "The Fire Oath", place: "Emberspine Caldera", npcName: "Enju",
  rumor: "Old shrines in the far corners of the world each keep one line of a song about a mountain that breathes.",
  anchor: P(-1500, -3050), quiet: 120, needContracts: 3,
  locs: {
    spring: { name: "The dragon spring", at: P(-1030, -2200), r: 14 },
    kilns:  { name: "Kiln ash", at: P(-2990, -1640), r: 14 },
    obel:   { name: "The obelisk words", at: P(-2150, 3080), r: 20 },
    watch:  { name: "Enju at the frost watch", at: P(-712, -2852), r: 14 },
    caldera:{ name: "Emberspine Caldera", at: P(-1500, -3050), r: 40 }
  },
  props: [
    { t: "carving", at: P(-1030, -2200), dragon: 1 }, { t: "ash", at: P(-2990, -1640) },
    ...ringPts(-2150, 3080, 9, 3, .4).map(p => ({ t: "obelisk", at: p })),
    { t: "terrace", at: P(-1500, -3050), r: 30, dy: .3 },
    ...crown(-1500, -3050, 34, 20, Math.PI / 2, .5, 16, 6),
    ...spire(-1500, -3070, 5, 18, 7.4, .75, 1.5, Math.PI / 2, 2.6),
    { t: "lava", at: P(-1488, -3036), r: 6 }
  ],
  npcs: [
    { id: "enju", name: "Enju, dragon-sworn hermit", human: { outfit: "#6a2a1a", hair: "#999", body: "male" }, at: P(-712, -2852), yaw: 1, show: "stage>=3", idle: ["Cold up here. Good. Keeps the fire honest."] },
    { id: "homura", name: "Homura, Elder Wyrm", beast: "dragons", s: 2.6, at: P(-1500, -3036), yaw: 0, show: "signed", idle: ["Little fire. You still burn. Good."] }
  ],
  frags: [
    { id: "dragons.1", name: "Kiln Script", src: "Exploration", hint: "The cinder kilns keep one line of the song." },
    { id: "dragons.2", name: "Obelisk Rubbing", src: "Puzzle", hint: "Read the obelisks in the song's order." },
    { id: "dragons.3", name: "Wyrm Scale", src: "NPC quest", hint: "Enju asks you to cull the wyrmlings." },
    { id: "dragons.4", name: "Ember Cache", src: "Hidden exploration", hint: "High in the caldera, off the climbing path." },
    { id: "dragons.5", name: "Sentinel Heart", src: "Mini-boss", hint: "A drake guards the caldera's rim." }
  ],
  stages: [
    { id: "spring", title: "The dragon spring", lv: 70, text: "Read the old carving at the dragon spring shrine.", hint: "At the river source shrine.", discover: { at: P(-1030, -2200), r: 24 }, loc: "spring",
      objs: [{ id: "look", type: "examine", at: P(-1030, -2200), label: "Read the dragon carving", mark: "none", lines: ["\"Ash in the west, words in the south, the watch in the cold: there the mountain breathes.\""] }] },
    { id: "kilns", title: "Kiln ash", lv: 71, text: "Search the ash at the cinder kilns in the far west.", hint: "\"Ash in the west.\"", loc: "kilns",
      objs: [{ id: "dig", type: "examine", at: P(-2990, -1640), label: "Sift the black ash", mark: "glint", frag: "dragons.1", lines: ["In the ash: a script baked hard as clay. One piece of a contract."] }] },
    { id: "obel", title: "Obelisk words", lv: 72, text: "Read the three obelisks in the song's order.", hint: "\"First the fire, then the wing, then the sleep.\"", loc: "obel",
      objs: [{ id: "order", type: "order", pts: ringPts(-2150, 3080, 9, 3, .4), names: ["wing obelisk", "sleep obelisk", "fire obelisk"], order: [2, 0, 1], frag: "dragons.2", label: "Read the", lines: ["The obelisks grind. A rubbing-stone rolls out."] }] },
    { id: "watch", title: "The watch's record", lv: 73, text: "Find whoever keeps the record at the frost watch.", hint: "\"The watch in the cold.\"", loc: "watch",
      objs: [{ id: "talk", type: "talk", npc: "enju", lines: ["You followed the song. Most stop at the ash.", "I'm Enju. I swore to the dragons long ago. The caldera is west of here, in the range.",
        "The wyrmlings have grown bold. Cull them, and the Elder may let you climb."] }] },
    { id: "caldera", title: "Find the caldera", lv: 73, text: "Find the caldera west of the frost watch.", hint: "Enju: 'West, in the range. Look for smoke.'", loc: "caldera",
      objs: [{ id: "reach", type: "reach", at: P(-1500, -3050), r: 26 }] },
    { id: "wyrms", title: "Wyrmlings", lv: 74, text: "Cull the wyrmlings in the caldera.", hint: "",
      objs: [{ id: "fight", type: "defeat", at: P(-1515, -3040), r: 26, frag: "dragons.3", foes: [1, 2, 3, 4, 5].map(i => ({ name: "Wyrmling", lvl: 72 + (i % 2), beast: "dragons", s: .8, rad: .5 }))}] },
    { id: "climb", title: "The ember climb", lv: 75, text: "Climb the ember spire; something is hidden off the path.", hint: "One ledge sits apart.",
      objs: [{ id: "cache", type: "examine", at: "side", label: "Open the ember cache", mark: "glint", frag: "dragons.4", lines: ["A cache of black iron, warm to the touch."] }] },
    { id: "drake", title: "Drake sentinel", lv: 76, text: "Defeat the drake sentinel on the rim.", hint: "",
      objs: [{ id: "fight", type: "defeat", at: P(-1480, -3075), r: 26, frag: "dragons.5", foes: [{ name: "Drake Sentinel", lvl: 78, hp: 5, dmg: 1.3, boss: 1, beast: "dragons", s: 1.5, tint: 0x6a3a2a, sp: ["breath", "slam"] }] }] },
    { id: "oath", title: "The fire oath", lv: 78, text: "Survive the fire rain for 60 s.", hint: "Watch the ground.", needFrags: 1,
      objs: [{ id: "rain", type: "survive", at: P(-1500, -3050), r: 16, secs: 60, strikes: 1, fire: 1, intro: ["The caldera wakes. Fire falls like rain."] }] },
    { id: "homura", title: "Homura", lv: 78, text: "Face Homura, Elder Wyrm of the Caldera.", hint: "", needFrags: 1,
      objs: [{ id: "boss", type: "defeat", at: P(-1500, -3040), r: 26, guardian: 1, foes: [{ name: "Homura, Elder Wyrm", lvl: 85, hp: 12, dmg: 1.4, boss: 1, beast: "dragons", s: 2.6, rad: 1.1, sp: ["breath", "slam", "fireRain"] }], intro: ["The lava parts. Homura rises, slow and enormous."] }] }
  ],
  guardianWin: ["Homura breathes over you: warm, not burning.", "\"Small fire, stubborn fire. Sign, and the old kings will answer you.\""],
  training: { at: P(-1500, -3050), text: "Fire drills with your dragon." }
}
};

export const FRAG_INDEX = {};   // fragId -> {sid, stage, obj}
for(const sid of Object.keys(PATHS)){
  const p = PATHS[sid];
  p.stages.forEach((st, si) => st.objs.forEach(o => { if(o.frag) FRAG_INDEX[o.frag] = { sid, stage: si, obj: o.id }; }));
}

/* ============================================================
   CORE: state, environment, save + migration, fragment ledger,
   stage engine, discovery, mastery.
   ============================================================ */
const IDS = ROSTER.map(r => r.id);
export const S = {
  booted: false, attached: false, timer: null, lastT: 0, frame: 0, err: 0, test: false,
  prof: null, game: null, player: null,
  sites: {},          // sid -> built site {grp, solids, ledges, npcs, marks, scene}
  run: null,          // running timed objective {sid, si, oid, ...}
  foes: [],           // live quest foes [{e, sid, oid, spec, sp:{}}]
  live: null,         // live summon
  dlg: null,          // open dialogue
  storm: { until: 0, next: 0, strikeT: 0 },
  seenDead: typeof WeakSet !== "undefined" ? new WeakSet() : null,
  keyHeld: {}, ui: {}, notes: [], lastSave: 0, dirty: false, uiSig: ""
};
export const flagOff = () => { try{ if(W.__slSummon2 === false) return true; if(W.localStorage && W.localStorage.getItem("slSummon2") === "0") return true; }catch(e){} return false; };

/* ---------- environment ---------- */
export function profile(){ return W.SL && W.SL.profile || null; }
export function game(){ return W.SL && W.SL.game || null; }
/* up34c: a Susanoo (susanoo2.js stages 1-5, height h) stands around its user; a summon idling at 2.4 m would sit inside it,
   so the idle spot (and the komainu twin) moves out to clear it. st = the stage (game.sus.st, or a remote player's vx.su). */
const SUS_H = [0, 3.4, 6.6, 9.2, 12.4, 16.5];
export function susRing(st){ st = Math.max(0, Math.min(5, st | 0)); return st ? Math.max(2.4, SUS_H[st] * .42 + 1.2) : 2.4; }
export function mySusSt(){ try{ const s = game() && game().sus; return s ? (s.st || (s.col ? s.col.vs : 0)) | 0 : 0; }catch(e){ return 0; } }
export function addQuiet(zs){ try{ const q = Array.isArray(W.__SLquietZones) ? W.__SLquietZones : []; W.__SLquietZones = q.filter(z => !String(z && z.id || "").startsWith("summon:")).concat(zs); }catch(e){} }
let _c = null, _cT = -1e9;
export function ctx(){ const t = now(); if(!_c || t - _cT > 2000){ try{ _c = W.__SL2cctx ? W.__SL2cctx() : null; }catch(e){ _c = null; } _cT = t; } return _c; }
export function bleachOn(){ try{ if(W.SL && W.SL.bw && W.SL.bw.active) return true; return !!(W.document && document.body && document.body.classList && document.body.classList.contains("bwOn")); }catch(e){ return false; } }
export function ground(x, z){ try{ const c = ctx(); if(c && c.groundAt) return c.groundAt(x, z); if(W.__SL2groundFn) return W.__SL2groundFn(x, z); }catch(e){} return 0; }
export function plLevel(){ const p = profile(); return Math.max(1, Number(p && p.level) || 1); }
export function isNight(){ const g = game(); return !!(g && g.night > .6); }
export function isMobile(){ try{ return !!(W.SL && W.SL.isTouch); }catch(e){ return false; } }
export function envBlock(){
  const g = game(), pl = g && g.player, SL = W.SL;
  if(!g || !pl || !SL || !SL.playing) return "env";
  if(bleachOn()) return "world";
  if(SL.inside && SL.inside.active) return "inside";
  if(pl.dead) return "dead";
  if(SL.menuOpen || SL.cineActive || SL.introActive || SL.realmOpen) return "busy";
  return "";
}
export function save(force){
  S.dirty = true;
  const t = wall();
  if(force || S.test || t - S.lastSave > CFG.saveDebounceMs){ S.lastSave = t; S.dirty = false; try{ W.__SL2saveProfile && W.__SL2saveProfile(); }catch(e){} }
}
function sfx(n){ try{ const c = ctx(); c && c.sfx && c.sfx[n] && c.sfx[n](); }catch(e){} }

/* ---------- save model ---------- */
function blank(){ return { disc: 0, stage: 0, objs: {}, prog: {}, frags: [], fsrc: {}, locs: [], signed: 0, signedAt: 0, lv: 1, xp: 0, bond: 0, bxp: 0, pts: 0, up: {}, legacyScroll: 0, trainAt: 0, kills: 0, uses: 0 }; }
export function fnv(str){ let h = 0x811c9dc5; for(let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); }
export function sigOf(rec){ return fnv([rec.frags.slice().sort().join(","), rec.signed ? 1 : 0, rec.stage, rec.lv].join("|")); }
function legacyStore(){ try{ const raw = W.localStorage && W.localStorage.getItem(LEGACY_KEY); return raw ? JSON.parse(raw) : null; }catch(e){ return null; } }
function legacyChar(prof, store){
  if(!store || !store.chars || !prof) return null;
  const nm = String(prof.name || "").toLowerCase();
  return store.chars[nm] || store.chars[String(prof.name || "")] || null;
}
/* idempotent: creates/repairs prof.summon2 and imports the old Phase 1 store once */
export function migrate(prof){
  if(!prof || typeof prof !== "object") return null;
  let m = prof.summon2;
  if(!m || typeof m !== "object" || Array.isArray(m)) m = prof.summon2 = { v: SAVE_V, tracked: null, equipped: null, migratedFrom: null, s: {}, cd: { summonAt: 0, abilAt: 0 }, stats: { summons: 0, abilities: 0, kills: 0 } };
  if(typeof m.v !== "number") m.v = SAVE_V;
  m.s = m.s && typeof m.s === "object" ? m.s : {};
  m.cd = m.cd && typeof m.cd === "object" ? m.cd : { summonAt: 0, abilAt: 0 };
  m.stats = m.stats && typeof m.stats === "object" ? m.stats : { summons: 0, abilities: 0, kills: 0 };
  for(const id of IDS){
    const b = blank(), r = m.s[id] && typeof m.s[id] === "object" ? m.s[id] : {};
    for(const k of Object.keys(b)) if(r[k] === undefined || typeof r[k] !== typeof b[k] || (Array.isArray(b[k]) !== Array.isArray(r[k]))) r[k] = b[k];
    // ledger hygiene: only this summon's ids, no duplicates
    r.frags = Array.from(new Set(r.frags.filter(f => FRAG_INDEX[f] && FRAG_INDEX[f].sid === id)));
    r.locs = Array.from(new Set(r.locs.filter(l => PATHS[id].locs[l])));
    r.stage = clamp(r.stage | 0, 0, PATHS[id].stages.length);
    r.lv = clamp(r.lv | 0, 1, MASTERY.maxLv); r.bond = clamp(r.bond | 0, 0, MASTERY.maxBond);
    m.s[id] = r;
  }
  if(m.equipped && !(m.s[m.equipped] && m.s[m.equipped].signed)) m.equipped = null;
  if(m.tracked && !RID[m.tracked]) m.tracked = null;
  if(!m.migratedFrom){
    const ch = legacyChar(prof, legacyStore());
    m.migratedFrom = ch && ch.sum ? "sl2_phase1_v1" : "none";
    if(ch && ch.sum){
      const sum = ch.sum, signed = sum.signed || {}, frags = sum.frags || {};
      for(const id of IDS){
        const r = m.s[id];
        if(signed[id]){
          const bondXp = Math.max(0, Number(signed[id].bond) || 0);
          r.disc = 1; r.signed = 1; r.signedAt = Number(signed[id].at) || wall(); r.stage = PATHS[id].stages.length;
          r.bond = clamp(Math.floor(bondXp / 30), 0, MASTERY.maxBond); r.lv = clamp(1 + Math.floor(bondXp / 40), 1, 10);
          r.legacyScroll = 0;
        } else {
          const n = clamp(Number(frags[id]) || 0, 0, FRAGS_NEED);
          if(n >= FRAGS_NEED){ r.legacyScroll = 1; r.disc = 1; }
          else if(n > 0) r.xp += n * 40;     // partial scraps become summon XP for when the contract is signed
        }
      }
      if(sum.active && m.s[sum.active] && m.s[sum.active].signed) m.equipped = sum.active;
    }
  }
  return m;
}
export const FRAGS_NEED = 5;
export function st(prof){ prof = prof || profile(); if(!prof) return null; return prof.summon2 && prof.summon2.v ? prof.summon2 : migrate(prof); }
export function rec(id, prof){ const m = st(prof); return m ? m.s[id] : null; }
/* signed contracts are mirrored into the old store so phase1/phase5 panels stay consistent */
export function writeBack(prof){
  try{
    prof = prof || profile(); if(!prof || !W.localStorage) return;
    const store = legacyStore() || { v: "1", chars: {} }; store.chars = store.chars || {};
    const nm = String(prof.name || "").toLowerCase(); const ch = store.chars[nm] || (store.chars[nm] = {});
    const sum = ch.sum || (ch.sum = { signed: {}, active: null, frags: {}, lastHunt: 0, lastLog: [] });
    sum.signed = sum.signed || {}; sum.frags = sum.frags || {};
    const m = st(prof);
    for(const id of IDS){ const r = m.s[id]; if(r.signed && !sum.signed[id]){ sum.signed[id] = { bond: 30 + r.bond * 30, at: r.signedAt || wall() }; sum.frags[id] = 0; } }
    if(m.equipped) sum.active = m.equipped;
    W.localStorage.setItem(LEGACY_KEY, JSON.stringify(store));
  }catch(e){}
}

/* ---------- fragment ledger ---------- */
export function hasFrag(id, fid, prof){ const r = rec(id, prof); return !!(r && r.frags.indexOf(fid) >= 0); }
export function fragCount(id, prof){ const r = rec(id, prof); return r ? (r.legacyScroll ? FRAGS_NEED : r.frags.length) : 0; }
export function fragsOk(id, prof){ return fragCount(id, prof) >= FRAGS_NEED; }
/* the one and only way a fragment is granted; returns true only the first time */
export function grantFrag(id, fid, src){
  const ix = FRAG_INDEX[fid]; if(!ix || ix.sid !== id) return false;
  const r = rec(id); if(!r || r.frags.indexOf(fid) >= 0) return false;
  r.frags.push(fid); r.fsrc[fid] = { at: wall(), src: String(src || "") };
  save(true);
  const fd = PATHS[id].frags.find(f => f.id === fid);
  notify("item", "Contract fragment", (fd ? fd.name : fid) + " \u00b7 " + RID[id].name + " " + r.frags.length + "/" + FRAGS_NEED, RID[id].icon);
  sfx("pickup");
  return true;
}

/* ---------- stage engine ---------- */
export function pathOf(id){ return PATHS[id]; }
export function stageOf(id){ const r = rec(id); if(!r) return null; return PATHS[id].stages[r.stage] || null; }
export function readyToSign(id){ const r = rec(id); return !!(r && r.disc && !r.signed && r.stage >= PATHS[id].stages.length); }
export function contractsSigned(){ const m = st(); return m ? IDS.filter(i => m.s[i].signed).length : 0; }
export function objDone(id, o){ const r = rec(id); return !!(r && (r.objs[o.id + "@" + r.stage] || r.objs[o.uid])); }
function uidOf(id, si, o){ return o.uid || (o.uid = id + "." + PATHS[id].stages[si].id + "." + o.id); }
for(const id of Object.keys(PATHS)) PATHS[id].stages.forEach((sg, si) => sg.objs.forEach(o => uidOf(id, si, o)));
export function isObjDone(id, o){ const r = rec(id); return !!(r && r.objs[o.uid]); }
/* gate: stage level (soft by 3), Dragons need N other contracts first */
export function gateOf(id){
  const r = rec(id), p = PATHS[id], sg = p.stages[r ? r.stage : 0];
  if(p.needContracts && contractsSigned() < p.needContracts) return { ok: false, why: "Sign " + p.needContracts + " other contracts first." };
  if(sg && plLevel() < sg.lv - 3) return { ok: false, why: "Recommended level " + sg.lv + "." };
  if(sg && sg.needFrags && !fragsOk(id)) return { ok: false, why: "Collect all 5 fragments first.", frags: true };
  return { ok: true };
}
/* objectives the player can work on right now for a summon: current stage's open ones + optional fragment objectives of past/current stages not yet granted */
export function openObjs(id){
  const r = rec(id); if(!r || !r.disc || r.signed) return [];
  const p = PATHS[id], out = [];
  for(let si = 0; si <= Math.min(r.stage, p.stages.length - 1); si++){
    const sg = p.stages[si];
    for(const o of sg.objs){
      if(r.objs[o.uid]) continue;
      if(si < r.stage){ if(o.optional && o.frag && !hasFrag(id, o.frag)) out.push({ id, si, o }); continue; }
      out.push({ id, si, o });
    }
  }
  return out;
}
/* the next required objective of the current stage (in order) */
export function nextObj(id){
  const r = rec(id); if(!r || !r.disc || r.signed) return null;
  const sg = PATHS[id].stages[r.stage]; if(!sg) return null;
  for(const o of sg.objs){ if(o.optional) continue; if(!r.objs[o.uid]) return { id, si: r.stage, o }; }
  return null;
}
/* objectives are worked in order within a stage: an objective is live when every earlier required one is done */
export function objLive(id, si, o){
  const r = rec(id); if(!r || !r.disc || r.signed) return false;
  if(r.objs[o.uid]) return false;
  if(si > r.stage) return false;
  if(si < r.stage) return !!(o.optional && o.frag && !hasFrag(id, o.frag));
  if(!gateOf(id).ok) return false;
  if(o.optional) return true;
  const n = nextObj(id); return !!(n && n.o === o);
}
export function completeObj(id, si, o, why){
  const r = rec(id); if(!r || r.objs[o.uid]) return false;
  r.objs[o.uid] = wall();
  if(o.frag) grantFrag(id, o.frag, PATHS[id].frags.find(f => f.id === o.frag).src);
  delete r.prog[o.uid];
  advance(id);
  save(true);
  return true;
}
export function advance(id){
  const r = rec(id), p = PATHS[id];
  while(r.stage < p.stages.length){
    const sg = p.stages[r.stage];
    const left = sg.objs.filter(o => !o.optional && !r.objs[o.uid]);
    if(left.length) break;
    r.stage++;
    const nx = p.stages[r.stage];
    if(sg.locAfter) learnLoc(id, sg.locAfter);
    if(nx){ notify("mission", RID[id].name + ": " + nx.title, nx.text, RID[id].icon); if(nx.loc && p.locs[nx.loc] && nx.loc !== sg.loc){ /* place is named, not shown, until found */ } }
    else notify("good", RID[id].name + " guardian defeated", "Sign the contract.", RID[id].icon);
  }
  save(true);
}
export function learnLoc(id, lid){
  const r = rec(id); if(!r || !PATHS[id].locs[lid] || r.locs.indexOf(lid) >= 0) return false;
  r.locs.push(lid); save(true);
  notify("event", "Location found", PATHS[id].locs[lid].name, "\u{1F4CD}");
  return true;
}
export function discover(id, how){
  const r = rec(id); if(!r || r.disc) return false;
  const p = PATHS[id];
  if(p.needContracts && contractsSigned() < p.needContracts) return false;
  if(plLevel() < p.stages[0].lv - 3) return false;
  r.disc = 1; const m = st(); if(!m.tracked || rec(m.tracked).signed) m.tracked = id;
  save(true);
  notify("event", "Summon discovered: " + RID[id].name, p.title, RID[id].icon);
  sfx("pickup");
  return true;
}
export function sign(id){
  if(!readyToSign(id)) return false;
  const r = rec(id), m = st();
  r.signed = 1; r.signedAt = wall(); r.legacyScroll = 0; if(r.lv < 1) r.lv = 1;
  if(!m.equipped) m.equipped = id;
  if(m.tracked === id){ const nx = IDS.find(i => m.s[i].disc && !m.s[i].signed); m.tracked = nx || null; }
  save(true); writeBack();
  notify("rank", "Contract signed", "The " + RID[id].name + " will answer your call.", RID[id].icon);
  sfx("levelup");
  return true;
}

/* ---------- mastery ---------- */
export function masteryRank(r){ let k = 0; for(const t of MASTERY.ranks) if(r.lv >= t) k++; return k; }
export function contractRank(r){ return r.bond >= 10 ? 4 : r.bond >= 8 ? 3 : r.bond >= 5 ? 2 : r.bond >= 3 ? 1 : 0; }
export function addXp(id, n){
  const r = rec(id); if(!r || !r.signed || !(n > 0)) return 0;
  r.xp += n; let ups = 0;
  while(r.lv < MASTERY.maxLv && r.xp >= MASTERY.xpFor(r.lv)){ r.xp -= MASTERY.xpFor(r.lv); r.lv++; ups++; if(r.lv % 3 === 0 || r.lv === 2) r.pts++; }
  if(r.lv >= MASTERY.maxLv) r.xp = 0;
  if(ups){ notify("levelup", RID[id].name + " Lv " + r.lv, masteryRank(r) ? "Mastery " + MASTERY.rankNames[masteryRank(r)] : "", RID[id].icon); save(true); }
  else save();
  return ups;
}
export function addBond(id, n){
  const r = rec(id); if(!r || !r.signed || !(n > 0)) return 0;
  r.bxp += n; let ups = 0;
  while(r.bond < MASTERY.maxBond && r.bxp >= MASTERY.bondFor(r.bond)){ r.bxp -= MASTERY.bondFor(r.bond); r.bond++; ups++; }
  if(ups){ notify("rank", RID[id].name + " bond " + r.bond, "Contract: " + MASTERY.contract[contractRank(r)], RID[id].icon); save(true); }
  return ups;
}
export function canUpgrade(id, uid){
  const r = rec(id); if(!r || !r.signed) return { ok: false, why: "Not signed" };
  const u = upgradesOf(id).find(x => x.id === uid); if(!u) return { ok: false, why: "?" };
  if(r.up[uid]) return { ok: false, why: "Owned" };
  if(u.need && !r.up[u.need]) return { ok: false, why: "Needs " + u.need };
  if(u.rank && masteryRank(r) < u.rank) return { ok: false, why: "Mastery " + MASTERY.rankNames[u.rank] };
  if(r.pts < 1) return { ok: false, why: "No points" };
  return { ok: true };
}
export function buyUpgrade(id, uid){ const c = canUpgrade(id, uid); if(!c.ok) return false; const r = rec(id); r.pts--; r.up[uid] = 1; save(true); notify("ability", RID[id].name, upgradesOf(id).find(x => x.id === uid).name, RID[id].icon); return true; }
export function equip(id){ const m = st(), r = rec(id); if(!r || !r.signed) return false; m.equipped = id; save(true); return true; }
export function track(id){ const m = st(), r = rec(id); if(!r || !r.disc || r.signed) return false; m.tracked = id; save(true); return true; }
/* runtime numbers after upgrades */
export function rtOf(id){
  const R = RID[id].rt, r = rec(id) || blank(), up = r.up || {};
  let dmg = R.dmg * (1 + (r.lv - 1) * .02), dur = R.dur, cost = R.cost, cd = R.cd;
  if(up.P1) dmg *= 1.12; if(up.P2) dmg *= 1.15; if(up.P3) dmg *= 1.2;
  if(up.E1) dur += 6; if(up.E2){ dur += 8; cost *= .9; } if(up.E3){ dur += 10; cd *= .85; }
  dur += contractRank(r) * 2;
  const _o = { ...R, dmg, dur, cost: Math.round(cost), cd, tech: [!!up.T1, !!up.T2, !!up.T3] }; return globalThis.SLSkills && globalThis.SLSkills.summonMod ? globalThis.SLSkills.summonMod(_o) : _o;
}

/* ============================================================
   WORLD: sites built into the terrain (props, rock solids with
   tops, one-way ledges, terraces), NPCs, markers, interaction.
   Geometry (solids/ledges) is computed without THREE so the
   floor hook and the tests work headless.
   ============================================================ */
const SOLID_T = { rock: 1, block: 1 };
/* resolved geometry of one site: plain numbers only */
export function siteGeo(id){
  const p = PATHS[id], solids = [], ledges = [], spots = {};
  const terr = {};   // terrace tops by "x,z"
  const gmax = (x, z, r) => { let m = ground(x, z); if(r > 0) for(let i = 0; i < 6; i++){ const a = i / 6 * TAU; m = Math.max(m, ground(x + Math.cos(a) * r * .7, z + Math.sin(a) * r * .7)); } return m; };
  let tTop = null;
  for(const pr of p.props) if(pr.t === "terrace"){ const y = ground(pr.at[0], pr.at[1]) + (pr.dy || 0); terr[pr.at.join(",")] = y; tTop = tTop == null ? { x: pr.at[0], z: pr.at[1], r: pr.r, y } : tTop; ledges.push({ k: "c", x: pr.at[0], z: pr.at[1], r: pr.r, top: y, terrace: 1 }); }
  const baseY = (pr) => {
    if(pr.terraceTop && tTop) return tTop.y;
    if(pr.base) return ground(pr.base[0], pr.base[1]);
    return ground(pr.at[0], pr.at[1]);
  };
  for(const pr of p.props){
    if(pr.t === "rock" && pr.solid){
      const top = pr.tall || pr.top ? baseY(pr) + pr.h : Math.max(gmax(pr.at[0], pr.at[1], pr.r), tTop && hyp(pr.at[0] - tTop.x, pr.at[1] - tTop.z) < tTop.r + pr.r + 4 ? tTop.y : -1e9) + pr.h;
      solids.push({ k: "c", x: pr.at[0], z: pr.at[1], r: pr.r, top, src: pr });
    } else if(pr.t === "block" && pr.solid){
      const top = gmax(pr.at[0], pr.at[1], Math.max(pr.w, pr.d) / 2) + pr.h;
      solids.push({ k: "b", x: pr.at[0], z: pr.at[1], hw: pr.w / 2, hd: pr.d / 2, top, src: pr });
    } else if(pr.t === "ledge"){
      const top = (pr.terraceTop && tTop ? tTop.y : baseY(pr)) + pr.up;
      const L = pr.round ? { k: "c", x: pr.at[0], z: pr.at[1], r: pr.w / 2, top, src: pr } : { k: "b", x: pr.at[0], z: pr.at[1], hw: pr.w / 2, hd: pr.d / 2, top, src: pr };
      ledges.push(L);
      if(pr.side) spots.side = { x: pr.at[0], z: pr.at[1], y: top };
      if(pr.nest) spots.nest = { x: pr.at[0], z: pr.at[1], y: top };
      if(pr.summit) spots.summit = { x: pr.at[0], z: pr.at[1], y: top };
    }
  }
  const all = solids.concat(ledges);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for(const s of all){ const ex = s.k === "c" ? s.r : Math.max(s.hw, s.hd); x0 = Math.min(x0, s.x - ex); x1 = Math.max(x1, s.x + ex); z0 = Math.min(z0, s.z - ex); z1 = Math.max(z1, s.z + ex); }
  return { id, solids, ledges, spots, tTop, box: all.length ? [x0 - 2, x1 + 2, z0 - 2, z1 + 2] : null };
}
/* y of a point that may sit on a spire (base+up) or a terrace */
export function pointY(id, pt, up, base){
  const G = geoFor(id);
  if(up != null){ const b = base || pt; return ground(b[0], b[1]) + up; }
  let y = ground(pt[0], pt[1]);
  if(G && G.tTop && hyp(pt[0] - G.tTop.x, pt[1] - G.tTop.z) < G.tTop.r) y = Math.max(y, G.tTop.y);
  return y;
}
const GEO = {};
export function geoFor(id){ return GEO[id] || null; }
export function ensureGeo(id){ return GEO[id] || (GEO[id] = siteGeo(id)); }
export function dropGeo(id){ delete GEO[id]; }

/* ---------- floor hook: one-way ledges + solid rocks/blocks with real tops ---------- */
const PR = .45;
function inC(s, x, z, pad){ const dx = x - s.x, dz = z - s.z; return dx * dx + dz * dz < (s.r + pad) * (s.r + pad); }
function inB(s, x, z, pad){ return Math.abs(x - s.x) < s.hw + pad && Math.abs(z - s.z) < s.hd + pad; }
export function floorHook(pos, g){
  if(!pos || S.off) return g;
  let f = g;
  for(const id in GEO){
    const G = GEO[id]; if(!G.box) continue;
    const b = G.box; if(pos.x < b[0] || pos.x > b[1] || pos.z < b[2] || pos.z > b[3]) continue;
    for(const s of G.solids){
      const inside = s.k === "c" ? inC(s, pos.x, pos.z, PR) : inB(s, pos.x, pos.z, PR);
      if(!inside) continue;
      if(pos.y >= s.top - CFG.stepUp){ if(s.top > f) f = s.top; continue; }
      // below the top: push out horizontally (a wall)
      if(s.k === "c"){ let dx = pos.x - s.x, dz = pos.z - s.z, d = Math.hypot(dx, dz) || 1e-3; if(d < 1e-3){ dx = 1; dz = 0; d = 1; } const R = s.r + PR; pos.x = s.x + dx / d * R; pos.z = s.z + dz / d * R; }
      else { const ox = s.hw + PR - Math.abs(pos.x - s.x), oz = s.hd + PR - Math.abs(pos.z - s.z); if(ox < oz) pos.x += (pos.x >= s.x ? ox : -ox); else pos.z += (pos.z >= s.z ? oz : -oz); }
    }
    for(const s of G.ledges){
      const inside = s.k === "c" ? inC(s, pos.x, pos.z, 0) : inB(s, pos.x, pos.z, 0);
      if(inside && pos.y >= s.top - CFG.stepUp && s.top > f) f = s.top;
    }
  }
  return f;
}

/* ---------- three.js building (only when THREE is present) ---------- */
function T(){ const c = ctx(); return c && c.T3 || null; }
const MATS = {};
function mat(col, opt){
  const T3 = T(); const key = col + (opt ? JSON.stringify(opt) : "");
  if(MATS[key]) return MATS[key];
  let m = null;
  try{ const c = ctx(); if(c && c.toon) m = c.toon(col, Object.assign({}, opt || {})); }catch(e){ m = null; }
  if(!m || !m.isMaterial){ const M = T3.MeshLambertMaterial || T3.MeshToonMaterial || T3.MeshBasicMaterial; m = new M(Object.assign({ color: col }, opt || {})); }
  return MATS[key] = m;
}
function mesh(geo, col, opt){ const T3 = T(); const m = new T3.Mesh(geo, mat(col, opt)); return m; }
function at(o, x, y, z){ o.position.set(x, y, z); return o; }
export function buildBeast(sp, s, tint){
  const T3 = T(); if(!T3) return null;
  const g = new T3.Group(), col = tint || (RID[sp] ? RID[sp].color : 0x888888), dark = 0x222222;
  const box = (w, h, d, c, x, y, z) => { const m = mesh(new T3.BoxGeometry(w, h, d), c); at(m, x, y, z); g.add(m); return m; };
  const ball = (r, c, x, y, z, sx, sy, sz) => { const m = mesh(new T3.SphereGeometry(r, 10, 8), c); at(m, x, y, z); if(sx) m.scale.set(sx, sy, sz); g.add(m); return m; };
  const cone = (r, h, c, x, y, z, rx) => { const m = mesh(new T3.ConeGeometry(r, h, 8), c); at(m, x, y, z); if(rx) m.rotation.x = rx; g.add(m); return m; };
  const eye = (x, y, z) => ball(.07, 0xffee66, x, y, z);
  const legs = (y, w, d, c) => { for(const sx of [-1, 1]) for(const sz of [-1, 1]) box(.16, y, .16, c, sx * w, y / 2, sz * d); };
  switch(sp){
    case "toads": ball(.6, col, 0, .55, 0, 1.15, .8, 1.05); ball(.36, col, 0, .82, .45, 1.2, .8, 1); eye(-.2, 1.08, .52); eye(.2, 1.08, .52); box(.22, .2, .4, col, -.5, .14, .2); box(.22, .2, .4, col, .5, .14, .2); break;
    case "wolves": case "komainu": case "raiju": case "foxes": {
      legs(.55, .26, .42, col); box(.6, .5, 1.2, col, 0, .78, 0); box(.42, .4, .5, col, 0, 1.05, .74); box(.2, .18, .3, col, 0, .98, 1.05);
      cone(.08, .22, col, -.13, 1.33, .7); cone(.08, .22, col, .13, 1.33, .7); eye(-.11, 1.12, .99); eye(.11, 1.12, .99);
      if(sp === "foxes"){ for(let i = 0; i < 3; i++){ const t = cone(.16, .9, 0xffd9b0, (i - 1) * .2, 1, -.9, -1.0); t.rotation.z = (i - 1) * .4; } }
      else if(sp === "komainu"){ ball(.36, 0x9a7f52, 0, 1.12, .6); }
      else { const t = cone(.12, .7, col, 0, .95, -.8, -1.1); if(sp === "raiju") ball(.2, 0x99e6ff, 0, 1.3, 0); }
      break; }
    case "snakes": for(let i = 0; i < 7; i++) ball(.26 - i * .02, col, Math.sin(i * .9) * .35, .25, .3 - i * .42); ball(.3, col, 0, .4, .7, 1, .8, 1.3); eye(-.12, .52, .9); eye(.12, .52, .9); break;
    case "hawks": ball(.35, col, 0, 1.2, 0, 1, 1, 1.4); ball(.22, col, 0, 1.45, .4); cone(.06, .2, 0xffcc44, 0, 1.42, .66, Math.PI / 2); box(1.6, .06, .5, col, -.9, 1.25, 0); box(1.6, .06, .5, col, .9, 1.25, 0); eye(-.1, 1.5, .55); eye(.1, 1.5, .55); break;
    case "slugs": ball(.5, col, 0, .4, 0, 1, .8, 1.9); ball(.38, col, 0, .75, .7); cone(.04, .4, col, -.12, 1.15, .75); cone(.04, .4, col, .12, 1.15, .75); break;
    case "dragons": ball(.55, col, 0, 1, 0, 1, .9, 1.6); box(.3, .3, .9, col, 0, 1.3, .9); box(.36, .3, .5, col, 0, 1.45, 1.4); legs(.6, .32, .5, col); box(1.8, .06, .8, col, -1.1, 1.4, 0); box(1.8, .06, .8, col, 1.1, 1.4, 0); cone(.2, 1.2, col, 0, .9, -1.4, -1.3); eye(-.12, 1.6, 1.62); eye(.12, 1.6, 1.62); break;
    default: ball(.5, col, 0, .6, 0);
  }
  g.scale.setScalar(s || 1); g.userData.sm2Beast = sp;
  return g;
}
function tag(text, color, y){ try{ const c = ctx(); if(!c || !c.textSprite) return null; const t = c.textSprite(text, { color: color || "#ffe8b0", size: 28 }); t.position.y = y; return t; }catch(e){ return null; } }
function propMesh(id, pr, G){
  const T3 = T(); const g = new T3.Group(); const x = pr.at[0], z = pr.at[1];
  let y = pr.terraceTop && G.tTop ? G.tTop.y : pr.base ? ground(pr.base[0], pr.base[1]) + (pr.up || 0) : ground(x, z) + (pr.up || 0);
  const add = (m, dx, dy, dz) => { at(m, dx || 0, dy || 0, dz || 0); g.add(m); return m; };
  switch(pr.t){
    case "rock": { const S = G.solids.find(s => s.src === pr); const top = S ? S.top : y + pr.h; const yb = Math.min(ground(x, z), top - pr.h) - 2; const h = top - yb;
      const m = mesh(new T3.CylinderGeometry(pr.r * .82, pr.r, h, 7), pr.weep ? 0x6f7f78 : 0x7a7466); add(m, 0, yb + h / 2 - y); if(pr.weep) add(mesh(new T3.CylinderGeometry(.08, .08, h * .8, 4), 0x9fd8ff, { transparent: true, opacity: .7 }), pr.r * .9, yb + h * .5 - y, 0); break; }
    case "block": { const S = G.solids.find(s => s.src === pr); const top = S ? S.top : y + pr.h; const yb = ground(x, z) - 2; add(mesh(new T3.BoxGeometry(pr.w, top - yb, pr.d), 0x6e5a48), 0, (top + yb) / 2 - y); break; }
    case "ledge": { const L = G.ledges.find(s => s.src === pr); const top = L ? L.top : y; y = top;
      const geo = pr.round ? new T3.CylinderGeometry(pr.w / 2, pr.w / 2 * .9, .5, 12) : new T3.BoxGeometry(pr.w, .5, pr.d); add(mesh(geo, pr.stone ? 0x8a8f86 : pr.pad ? 0x6fb7a8 : 0x7d7365), 0, -.25); break; }
    case "terrace": { const yt = G.tTop ? G.tTop.y : y; y = yt; add(mesh(new T3.CylinderGeometry(pr.r, pr.r + (pr.found ? 2 : .5), pr.found ? 18 : 1.2, 20), 0x6d6a5c), 0, pr.found ? -9 : -.6); break; }
    case "pond": case "lava": add(mesh(new T3.CircleGeometry(pr.r, 18), pr.t === "lava" ? 0xff5a1a : (pr.c || 0x3f8fb0), { transparent: true, opacity: .8 }), 0, .06).rotation.x = -Math.PI / 2; break;
    case "statue": { const b = buildBeast(pr.sp, pr.s || 1, 0x8d8a80); if(b){ b.rotation.y = pr.yaw || 0; add(b, 0, -(pr.sink || 0)); } break; }
    case "shrine": add(mesh(new T3.BoxGeometry(1.4, 1.2, 1), 0x8b3a2a), 0, .6); add(mesh(new T3.ConeGeometry(1.2, .7, 4), 0x2a2a2a), 0, 1.5); break;
    case "lantern": case "lamp": add(mesh(new T3.CylinderGeometry(.08, .08, 1.4, 5), 0x3a3a3a), 0, .7); add(mesh(new T3.BoxGeometry(.4, .4, .4), pr.t === "lamp" ? 0x7fffb0 : 0xffc870, { transparent: true, opacity: .9 }), 0, 1.5); break;
    case "stone": add(mesh(new (T3.DodecahedronGeometry || T3.IcosahedronGeometry || T3.OctahedronGeometry)(pr.r || 1), 0x8a877c), 0, (pr.r || 1) * .4); break;
    case "tent": add(mesh(new T3.ConeGeometry(1.8, 2.2, 4), 0x8a7a5a), 0, 1.1); break;
    case "fire": add(mesh(new T3.ConeGeometry(.4, .9, 6), 0xff8a2a), 0, .45); break;
    case "mushroom": add(mesh(new T3.SphereGeometry(.5 * (pr.s || 1), 8, 6), 0xd04a3a), 0, .6 * (pr.s || 1)); break;
    case "trees": { const n = pr.n || 12; for(let i = 0; i < n; i++){ const a = i * 2.39996, d = (pr.keep || 0) + (pr.r - (pr.keep || 0)) * (((i * 73) % 97) / 97); const tx = Math.cos(a) * d, tz = Math.sin(a) * d; const ty = ground(x + tx, z + tz) - y;
        add(mesh(new T3.CylinderGeometry(.25, .35, 4, 5), 0x5a3f2a), tx, ty + 2, tz); add(mesh(new T3.ConeGeometry(1.8, 4.5, 6), pr.tint || 0x2f5a35), tx, ty + 5.5, tz); } break; }
    case "howlstone": case "obelisk": case "pillar": add(mesh(new T3.CylinderGeometry(.5, .7, pr.t === "pillar" ? 3.4 : 4.5, 6), pr.t === "pillar" ? 0xb0a080 : 0x6a6f7a), 0, pr.t === "pillar" ? 1.7 : 2.25); break;
    case "skin": add(mesh(new T3.TorusGeometry(2.2, .5, 6, 14, Math.PI * 1.4), 0xd8d0b8, { transparent: true, opacity: .85 }), 0, .4).rotation.x = -Math.PI / 2; break;
    case "feather": add(mesh(new T3.BoxGeometry(.3, .05, 2.4), 0xb5895a), 0, .1); break;
    case "slime": case "scorch": case "ash": case "bones": add(mesh(new T3.CircleGeometry(1.6, 12), pr.t === "slime" ? 0x7fffd8 : pr.t === "bones" ? 0xe8e0d0 : 0x222222, { transparent: true, opacity: .8 }), 0, .05).rotation.x = -Math.PI / 2; break;
    case "fall": add(mesh(new T3.PlaneGeometry(pr.w, pr.h), 0xaee8ff, { transparent: true, opacity: .55, side: T3.DoubleSide, depthWrite: false }), 0, pr.h / 2); break;
    case "roofslab": add(mesh(new T3.BoxGeometry(pr.w, .8, pr.d), 0x5a5048), 0, pr.up); break;
    case "torii": add(mesh(new T3.BoxGeometry(.3, 4, .3), 0xb02a20), -1.8, 2); add(mesh(new T3.BoxGeometry(.3, 4, .3), 0xb02a20), 1.8, 2); add(mesh(new T3.BoxGeometry(5, .35, .4), 0xb02a20), 0, 4); break;
    case "idol": add(mesh(new T3.BoxGeometry(.8, 2, .8), 0x5a6a5a), 0, 1); break;
    case "mural": add(mesh(new T3.BoxGeometry(3, 2, .2), 0x8a7a6a), 0, 1.4); break;
    case "carving": add(mesh(new T3.BoxGeometry(1.2, 1.6, .3), 0x9a8a70), 0, .8); break;
    case "foxfire": add(mesh(new T3.SphereGeometry(.25, 8, 6), 0x66aaff, { transparent: true, opacity: .8 }), 0, 1.2); break;
    case "perch": add(mesh(new T3.CylinderGeometry(.06, .06, 2.4, 4), 0x5a3f2a), 0, 1.2); break;
    case "bell": add(mesh(new T3.CylinderGeometry(.3, .45, .6, 8), 0xc0a040), 0, 1.6); add(mesh(new T3.BoxGeometry(.1, 1.6, .1), 0x5a3f2a), 0, .8); break;
    case "rod": add(mesh(new T3.CylinderGeometry(.06, .1, 5, 5), 0x9aa0b0), 0, 2.5); break;
    case "mist": add(mesh(new T3.SphereGeometry(pr.r, 10, 6), 0xffffff, { transparent: true, opacity: .14, depthWrite: false }), 0, 1.5).scale.y = .4; break;
    default: return null;
  }
  g.position.set(x, y, z); if(pr.yaw && pr.t !== "statue") g.rotation.y = pr.yaw;
  return g;
}
function npcShown(id, n){
  const r = rec(id); if(!r) return false;
  const sh = n.show || "always";
  if(sh === "always") return true;
  if(sh === "signed") return !!(r.signed || readyToSign(id) || (r.disc && PATHS[id].stages[r.stage] && PATHS[id].stages[r.stage].objs.some(o => o.guardian) && false));
  if(!r.disc) return false;
  const m = /^stage(>=|==)(\d+)$/.exec(sh); if(!m) return true;
  const k = +m[2]; return m[1] === ">=" ? (r.stage >= k || r.signed) : (r.stage === k && !r.signed);
}
export function npcPos(id, n){
  const G = ensureGeo(id);
  const y = n.up != null ? ground((n.base || n.at)[0], (n.base || n.at)[1]) + n.up : n.terraceTop && G.tTop ? G.tTop.y : pointY(id, n.at);
  return { x: n.at[0], y, z: n.at[1] };
}
function npcModel(id, n){
  const c = ctx(), T3 = T(); if(!T3) return null;
  let root = null;
  if(n.beast) root = buildBeast(n.beast, n.s || 1, n.tint);
  else { try{ const h = n.human || {}; const ch = c.buildCharacter({ body: h.body || "male", hairstyle: "short", hair: h.hair || "#2a2a2a", eyes: "#2b2b33", outfit: h.outfit || "#444", headband: "none" }, { npc: true, mask: !!n.mask }); root = ch && ch.root; }catch(e){ root = null; }
    if(!root){ root = new T3.Group(); root.add(at(mesh(new T3.CylinderGeometry(.3, .35, 1.6, 8), 0x555555), 0, .8, 0)); } }
  const g = new T3.Group(); g.add(root);
  const tg = tag(n.name, n.beast ? "#c8f0b0" : "#ffe8b0", (n.beast ? 1.8 * (n.s || 1) : 2.3)); if(tg) g.add(tg);
  if(n.ghost) root.traverse && root.traverse(o => { if(o.material){ o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .55; } });
  g.rotation.y = n.yaw || 0;
  return g;
}
/* build/teardown by distance; returns number of sites built */
export function siteStep(pl){
  const g = game(); let n = 0;
  for(const id of IDS){
    const p = PATHS[id]; const d = hyp(pl.pos.x - p.anchor[0], pl.pos.z - p.anchor[1]);
    const near = d < CFG.buildR + (p.quiet || 0);
    const st0 = S.sites[id];
    if(near && !st0){ buildSite(id, g); n++; }
    else if(!near && st0 && d > CFG.dropR + (p.quiet || 0)) dropSite(id);
  }
  // NPC visibility follows quest state
  for(const id in S.sites){ const s = S.sites[id]; for(const k in s.npcs){ const N = s.npcs[k]; const v = npcShown(id, N.def); if(N.obj) N.obj.visible = v; N.vis = v; } }
  return n;
}
export function buildSite(id, g){
  const G = ensureGeo(id), site = { id, grp: null, npcs: {}, scene: g && g.scene || null };
  const T3 = T();
  if(T3 && g && g.scene){
    try{
      site.grp = new T3.Group(); site.grp.userData.sm2Site = id;
      for(const pr of PATHS[id].props){ const m = propMesh(id, pr, G); if(m) site.grp.add(m); }
      g.scene.add(site.grp);
    }catch(e){ if(!S.err++) console.warn("summon2 site", e); }
  }
  for(const n of PATHS[id].npcs){
    const N = { def: n, obj: null, vis: false, pos: npcPos(id, n) };
    if(T3 && site.grp){ try{ N.obj = npcModel(id, n); if(N.obj){ N.obj.position.set(N.pos.x, N.pos.y, N.pos.z); site.grp.add(N.obj); } }catch(e){} }
    site.npcs[n.id] = N;
  }
  S.sites[id] = site;
  return site;
}
export function dropSite(id){
  const s = S.sites[id]; if(!s) return;
  try{ if(s.grp && s.grp.parent) s.grp.parent.remove(s.grp); }catch(e){}
  delete S.sites[id];
  dropGeo(id);
}
export function dropAllSites(){ for(const id of Object.keys(S.sites)) dropSite(id); }
export function quietZones(){ return IDS.map(id => ({ x: PATHS[id].anchor[0], z: PATHS[id].anchor[1], r: PATHS[id].quiet || 100, id: "summon:" + id })); }

/* ============================================================
   QUEST RUNTIME: interactables, dialogue, objective steps,
   timed trials, quest foes (mini-bosses / guardians) + specials,
   the Raiju storm, signing.
   ============================================================ */
const v3 = (x, y, z) => { const c = ctx(); return c && c.T3 && c.T3.Vector3 ? new c.T3.Vector3(x, y, z) : { x, y, z, clone(){ return v3(this.x, this.y, this.z); } }; };
function d2(a, x, z){ return hyp(a.x - x, a.z - z); }
function ptOf(id, o, k){
  // objective point k -> {x,y,z}
  const G = ensureGeo(id);
  if(o.at === "side" || o.at === "nest"){ const s = G.spots[o.at]; return s ? { x: s.x, y: s.y, z: s.z } : { x: PATHS[id].anchor[0], y: 0, z: PATHS[id].anchor[1] }; }
  let p = k != null && o.pts ? o.pts[k] : o.at;
  if(!p) p = o.pts ? o.pts[0] : PATHS[id].anchor;
  const up = p.length > 2 ? p[2] : o.up;
  const y = pointY(id, p, up, o.base) + (p.length > 2 && o.ringUp ? o.ringUp : 0);
  return { x: p[0], y, z: p[1] };
}
export { ptOf };

/* ---------- dialogue ---------- */
export function dialog(title, lines, onDone){
  S.dlg = { title: title || "", lines: (lines || []).slice(), i: 0, onDone: onDone || null };
  if(!S.dlg.lines.length){ const f = S.dlg.onDone; S.dlg = null; f && f(); return; }
  uiDialog();
}
export function dlgNext(){
  const D = S.dlg; if(!D) return false;
  D.i++;
  if(D.i >= D.lines.length){ S.dlg = null; uiDialog(); try{ D.onDone && D.onDone(); }catch(e){ console.warn("summon2 dlg", e); } return true; }
  uiDialog(); return true;
}
export function dlgClose(){ if(!S.dlg) return; const D = S.dlg; S.dlg = null; uiDialog(); }

/* ---------- health helpers ---------- */
function hurtPlayer(frac, from, kind){
  const g = game(), pl = g && g.player; if(!pl || pl.dead) return;
  const dmg = Math.max(1, (pl.maxHp || 100) * frac);
  try{ const c = ctx(); if(c && c.applyHit){ c.applyHit(g, pl, { dmg, from: { pos: from || pl.pos, team: "enemy" }, kind: kind || "jutsu" }); return; } }catch(e){}
  pl.hp = Math.max(0, (pl.hp || 0) - dmg);
}

/* ---------- quest foes ---------- */
export function spawnFoe(id, uid, spec, x, z){
  const g = game(), c = ctx(); if(!g || !c || !c.Enemy) return null;
  let e = null;
  try{ e = new c.Enemy(g, { kind: "rogue", home: v3(x, 0, z), level: spec.lvl || 1, outline: g.quality === "high" }); }catch(err){ return null; }
  e.adminSpawn = true; e.sm2 = { id, uid, spec, t: 1.5 + Math.random() * 2, guardian: !!spec.boss };
  e.name = spec.name; e.maxHp = e.hp = Math.round(e.maxHp * (spec.hp || 1)); e.dmg = (e.dmg || 10) * (spec.dmg || 1);
  if(spec.speed === 0){ e.speed = 0; e.dmg = 0; e.sm2.still = 1; }
  e.aggro = true;
  try{
    if(e.tag && e.tag.parent) e.tag.parent.remove(e.tag);
    const col = spec.boss ? "#ffcf6a" : "#ffb0a0";
    e.tag = c.textSprite ? c.textSprite((spec.boss ? "\u2726 " : "") + spec.name + " \u00b7 Lv " + spec.lvl, { color: col, size: 30 }) : null;
    if(e.tag && e.model && e.model.root){ e.tag.position.y = spec.beast ? 1.6 * (spec.s || 1) + .6 : 2.45; e.model.root.add(e.tag); }
    if(spec.beast && e.model && e.model.root){
      const b = buildBeast(spec.beast, spec.s || 1, spec.tint);
      if(b){ e.model.root.children.forEach(ch => { if(ch !== e.tag && ch !== (e.hpBar && e.hpBar.bg) && !ch.isSprite) ch.visible = false; }); e.model.root.add(b); e.sm2.beast = b; }
      if(e.hpBar && e.hpBar.bg) e.hpBar.bg.position.y = (e.tag ? e.tag.position.y : 2.2) - .32;
      if(spec.rad) e.radius = spec.rad;
    }
  }catch(err){}
  try{ g.enemies.push(e); }catch(err){}
  try{ g.fx && g.fx.smoke && g.fx.smoke(v3(x, ground(x, z) + 1, z), 18); }catch(err){}
  if(spec.boss){ try{ c.bus && c.bus.emit("bossIntro", { name: spec.name, title: RID[id].name + " guardian" }); }catch(err){} try{ W.SLHud && W.SLHud.target && W.SLHud.target.show({ name: spec.name, level: spec.lvl, hp: e.hp, maxHp: e.maxHp, title: "Guardian", kind: "boss" }, { ttl: 4 }); }catch(err){} }
  S.foes.push({ e, id, uid, spec });
  return e;
}
export function despawnFoes(uid){
  const g = game();
  for(let i = S.foes.length - 1; i >= 0; i--){
    const F = S.foes[i]; if(uid && F.uid !== uid) continue;
    S.foes.splice(i, 1);
    try{ if(!F.e.dead){ F.e.dead = true; F.e.sm2gone = true; F.e.remove && F.e.remove(); } }catch(e){}
    try{ if(g && g.enemies){ const k = g.enemies.indexOf(F.e); if(k >= 0 && !F.e.deadT) g.enemies.splice(k, 1); } }catch(e){}
  }
}
function foesOf(uid){ return S.foes.filter(F => F.uid === uid); }
function foesAllDead(uid){ const L = foesOf(uid); return L.length > 0 && L.every(F => F.e.dead); }
/* enemy specials: telegraphed slams, jets, dashes and area rain */
const SPECIAL = {
  slam: (F, pl) => tele(F.e.pos.x, F.e.pos.z, 3.6 * (F.spec.s ? Math.max(1, F.spec.s * .7) : 1), 1.1, .12, F.e.pos),
  jet: (F, pl) => tele(pl.pos.x, pl.pos.z, 2.2, .9, .1, F.e.pos),
  dash: (F, pl) => { const e = F.e, dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1; if(d < 18){ e.pos.x += dx / d * Math.min(d - 1.5, 7); e.pos.z += dz / d * Math.min(d - 1.5, 7); if(d < 9) hurtPlayer(.07, e.pos, "melee"); } },
  rain: (F, pl) => { for(let i = 0; i < 3; i++) tele(pl.pos.x + (Math.random() - .5) * 8, pl.pos.z + (Math.random() - .5) * 8, 2.4, 1.2 + i * .25, .09, F.e.pos); },
  pack: (F, pl) => { if(F.packed || F.e.hp > F.e.maxHp * .5) return SPECIAL.dash(F, pl); F.packed = 1; for(let i = 0; i < 2; i++) spawnFoe(F.id, F.uid, { name: "Ashfang wolf", lvl: Math.max(1, (F.spec.lvl || 10) - 4), beast: F.spec.beast, s: 1, rad: .5 }, F.e.pos.x + (i ? 3 : -3), F.e.pos.z + 2); },
  heal: (F) => { F.e.hp = Math.min(F.e.maxHp, F.e.hp + F.e.maxHp * .06); }
};
const SP_MAP = { slam: "slam", flop: "slam", roar: "slam", guard: "heal", split: "heal", coil: "slam", jet: "jet", bolt: "jet", breath: "jet", poison: "jet", foxfire: "jet", gust: "jet", lunge: "dash", dive: "dash", blink: "dash", storm: "rain", fireRain: "rain", veil: "rain", howl: "heal", pack: "pack" };
export const TELES = [];
function tele(x, z, r, delay, frac, from){
  const T3 = ctx() && ctx().T3, g = game(); let m = null;
  if(T3 && g && g.scene && !S.test){ try{ m = new T3.Mesh(new T3.RingGeometry(r * .85, r, 24), new T3.MeshBasicMaterial({ color: 0xff4040, transparent: true, opacity: .7, side: T3.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, ground(x, z) + .1, z); g.scene.add(m); }catch(e){ m = null; } }
  TELES.push({ x, z, r, t: delay, frac, from: from ? { x: from.x, y: from.y, z: from.z } : null, m });
}
function teleStep(dt){
  const g = game(), pl = g && g.player;
  for(let i = TELES.length - 1; i >= 0; i--){
    const t = TELES[i]; t.t -= dt;
    if(t.m && t.m.material) t.m.material.opacity = .3 + .5 * Math.abs(Math.sin(t.t * 10));
    if(t.t > 0) continue;
    TELES.splice(i, 1);
    try{ if(t.m && t.m.parent) t.m.parent.remove(t.m); if(t.m){ t.m.geometry.dispose(); t.m.material.dispose(); } }catch(e){}
    try{ g && g.fx && g.fx.emit && g.fx.emit(v3(t.x, ground(t.x, t.z) + .5, t.z), { n: 14, color: 0xffa060, speed: 5, life: .5, size: .4 }); }catch(e){}
    if(pl && !pl.dead && hyp(pl.pos.x - t.x, pl.pos.z - t.z) < t.r) hurtPlayer(t.frac, t.from || { x: t.x, y: 0, z: t.z });
  }
}
function clearTeles(){ for(const t of TELES){ try{ if(t.m && t.m.parent) t.m.parent.remove(t.m); if(t.m){ t.m.geometry.dispose(); t.m.material.dispose(); } }catch(e){} } TELES.length = 0; }  /* up176f: free the warning rings too */
function foeStep(dt, pl){
  for(const F of S.foes){
    const e = F.e; if(e.dead) continue;
    const sp = F.spec.sp; if(!sp || !sp.length || e.sm2.still) continue;
    if(hyp(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) > 30) continue;
    e.sm2.t -= dt * (e.stunT > 0 ? 0 : 1);
    if(e.sm2.t > 0) continue;
    e.sm2.t = (F.spec.boss ? 4.2 : 6) + Math.random() * 2.5;
    const k = sp[(e.sm2.n = ((e.sm2.n || 0) + 1)) % sp.length];
    try{ (SPECIAL[SP_MAP[k] || "slam"] || SPECIAL.slam)(F, pl); }catch(err){}
  }
  if(W.SLHud && W.SLHud.target){ const B = S.foes.find(F => F.spec.boss && !F.e.dead && hyp(pl.pos.x - F.e.pos.x, pl.pos.z - F.e.pos.z) < 30); if(B && S.frame % 15 === 0){ try{ W.SLHud.target.show({ name: B.spec.name, level: B.spec.lvl, hp: B.e.hp, maxHp: B.e.maxHp, title: "Guardian", kind: "boss" }, { ttl: 1 }); }catch(e){} } }
}

/* ---------- Raiju storm (own local weather: rotation + Storm Bell) ---------- */
export const STORM = { period: 1800, len: 240, bellLen: 150, bellCd: 600 };
export function stormActive(){
  const t = wall() / 1000;
  if(S.storm.until > t) return true;
  // rotation by real clock: every 30 min a 4 min storm over the steppe
  return (t % STORM.period) < STORM.len;
}
export function ringBell(){
  const m = st(); const t = wall() / 1000;
  if((m.bellAt || 0) + STORM.bellCd > t){ notify("warn", "The bell is silent", "Try again in " + Math.ceil(((m.bellAt || 0) + STORM.bellCd - t) / 60) + " min.", "\u{1F514}"); return false; }
  m.bellAt = t; S.storm.until = t + STORM.bellLen; save(true);
  notify("event", "Storm called", "Thunderheads gather over the steppe.", "\u26C8");
  return true;
}

/* ---------- interactables ---------- */
export function interactables(pl){
  const out = [];
  if(S.dlg){ out.push({ x: pl.pos.x, y: pl.pos.y, z: pl.pos.z, r: 99, label: "Continue", act: dlgNext }); return out; }
  for(const id of IDS){
    const p = PATHS[id], r = rec(id);
    if(hyp(pl.pos.x - p.anchor[0], pl.pos.z - p.anchor[1]) > 700 && !nearAnyObj(id, pl)) continue;
    // NPCs
    for(const n of p.npcs){
      if(!npcShown(id, n)) continue;
      const q = npcPos(id, n);
      const talk = openObjs(id).find(x => x.o.type === "talk" && x.o.npc === n.id && objLive(id, x.si, x.o));
      if(talk){ out.push({ ...q, r: CFG.talkR + (n.s || 1) * .6, label: "Talk to " + n.name, act: () => dialog(n.name, talk.o.lines, () => completeObj(id, talk.si, talk.o, "talk")) }); continue; }
      if(n.show === "signed" && readyToSign(id)){ out.push({ ...q, r: CFG.talkR + (n.s || 1) * .8, label: "Sign the contract", act: () => dialog(n.name, p.guardianWin, () => openSign(id)) }); continue; }
      if(n.show === "signed" && r.signed){ out.push({ ...q, r: CFG.talkR + (n.s || 1) * .8, label: "Train with " + n.name, act: () => train(id, n) }); continue; }
      if(n.idle) out.push({ ...q, r: CFG.talkR + (n.s || 1) * .6, label: "Talk to " + n.name, act: () => dialog(n.name, n.idle) });
    }
    if(id === "raiju" && r.disc && !r.signed){ const b = p.props.find(x => x.t === "bell"); if(b) out.push({ x: b.at[0], y: ground(b.at[0], b.at[1]), z: b.at[1], r: CFG.markR, label: "Ring the Storm Bell", act: ringBell }); }
    // objective markers
    for(const it of openObjs(id)){
      const o = it.o; if(!objLive(id, it.si, o)) continue;
      if(o.type === "examine"){ const q = ptOf(id, o); if(hyp(pl.pos.x - q.x, pl.pos.z - q.z) < 40) out.push({ ...q, r: CFG.markR, label: o.label, act: () => dialog(RID[id].name, o.lines, () => completeObj(id, it.si, o, "examine")) }); }
      else if(o.type === "chain"){ chainTargets(id, it.si, o, pl).forEach(t => out.push(t)); }
      else if(o.type === "order"){ o.pts.forEach((pt, k) => { const q = ptOf(id, o, k); out.push({ ...q, r: CFG.markR, label: o.label + " " + o.names[k], act: () => orderPress(id, it.si, o, k) }); }); }
    }
  }
  return out;
}
function nearAnyObj(id, pl){
  const near = p => p && p.length >= 2 && typeof p[0] === "number" && hyp(pl.pos.x - p[0], pl.pos.z - p[1]) < 120;
  for(const n of PATHS[id].npcs) if(near(n.at)) return true;
  for(const it of openObjs(id)){ const o = it.o; if(near(o.at) || near(o.start) || (o.pts && o.pts.some(near)) || (o.foes && o.foes.at && near(o.foes.at))) return true; if(o.at === "side" || o.at === "nest") return true; }
  for(const pr of PATHS[id].props) if(pr.t === "bell" && near(pr.at)) return true;
  return false;
}
function chainTargets(id, si, o, pl){
  const r = rec(id), got = r.prog[o.uid] || [], out = [];
  o.pts.forEach((pt, k) => {
    if(got.indexOf(k) >= 0) return;
    if(!o.any && k !== got.length) return;
    const q = ptOf(id, o, k);
    if(o.hidden && hyp(pl.pos.x - q.x, pl.pos.z - q.z) > 25) return;
    out.push({ ...q, r: CFG.markR, label: o.label + (o.storm && !stormActive() ? " (needs a storm)" : ""), act: () => chainPress(id, si, o, k) });
  });
  return out;
}
export function chainPress(id, si, o, k){
  const r = rec(id); if(!objLive(id, si, o)) return false;
  if(o.storm && !stormActive()){ notify("warn", "Nothing happens", "This only works during a storm. Raiko's Storm Bell can call one.", "\u26C8"); return false; }
  const got = r.prog[o.uid] = r.prog[o.uid] || [];
  if(got.indexOf(k) >= 0) return false;
  if(!o.any && k !== got.length) return false;
  got.push(k);
  if(o.foes && got.length === 1){ for(const f of o.foes.list) spawnFoe(id, o.uid, f, o.foes.at[0] + (Math.random() - .5) * 10, o.foes.at[1] + (Math.random() - .5) * 10); }
  const line = o.lines && o.lines[got.length - 1];
  const last = got.length >= o.pts.length;
  if(o.fragAt != null && got.length - 1 === o.fragAt) grantFrag(id, o.frag, PATHS[id].frags.find(f => f.id === o.frag).src);
  save(true);
  if(line) dialog(RID[id].name, [line], last ? () => completeObj(id, si, o, "chain") : null);
  else if(last) completeObj(id, si, o, "chain");
  return true;
}
export function orderPress(id, si, o, k){
  const r = rec(id); if(!objLive(id, si, o)) return false;
  const got = r.prog[o.uid] = r.prog[o.uid] || [];
  const want = o.order[got.length];
  if(k !== want){ r.prog[o.uid] = []; save(); notify("warn", "Wrong order", "Everything goes dark again. Start over.", "\u2716"); return false; }
  got.push(k); save();
  try{ const g = game(), q = ptOf(id, o, k); g && g.fx && g.fx.chakra && g.fx.chakra(v3(q.x, q.y + .5, q.z), 0x88ffcc); }catch(e){}
  if(got.length >= o.order.length) dialog(RID[id].name, o.lines || [], () => completeObj(id, si, o, "order"));
  return true;
}
function train(id, n){
  const r = rec(id); const t = wall();
  if(t - (r.trainAt || 0) < 20 * 3600 * 1000){ dialog(n.name, n.idle || ["Rest. Come back tomorrow."]); return; }
  r.trainAt = t;
  dialog(n.name, [PATHS[id].training.text, "(You spar until the light changes.)"], () => { addXp(id, 60 + r.lv * 10); addBond(id, 40); save(true); });
}
export function nearestInteract(pl){
  let best = null, bd = 1e9;
  for(const t of interactables(pl)){
    const d = hyp(pl.pos.x - t.x, pl.pos.z - t.z); const dy = Math.abs((pl.pos.y || 0) - (t.y || 0));
    if(d < t.r && dy < 3.2 && d < bd){ bd = d; best = t; }
  }
  return best;
}
export function ixHook(pl){
  if(flagOff() || envBlock() === "world" || !pl) return null;
  const t = nearestInteract(pl); if(!t) return null;
  return { type: "npc", amb: 1, label: t.label, npc: { onTalk(){ try{ t.act(); }catch(e){ console.warn("summon2 act", e); } } }, sm2: 1, pos: t };
}

/* ---------- signing ---------- */
export function openSign(id){ S.signFor = id; uiSign(); }
export function confirmSign(){ const id = S.signFor; if(!id) return false; const ok = sign(id); S.signFor = null; uiSign(); if(ok){ try{ const g = game(), pl = g && g.player; g && g.fx && g.fx.levelup && g.fx.levelup(pl.pos); }catch(e){} } return ok; }

/* ---------- per-frame objective step ---------- */
const STAND = {};
export function objStep(dt, pl, block){
  teleStep(dt);
  if(block === "dead"){ if(S.run) failRun("You fell. The trial resets."); for(const F of S.foes.slice()) if(!F.e.dead) despawnFoes(F.uid); return; }
  foeStep(dt, pl);
  // discovery (any undiscovered summon whose first clue is near)
  for(const id of IDS){
    const r = rec(id); if(r.disc || r.signed) continue;
    const dsc = PATHS[id].stages[0].discover; if(dsc && hyp(pl.pos.x - dsc.at[0], pl.pos.z - dsc.at[1]) < dsc.r) discover(id, "walk");
  }
  for(const id of IDS){
    const r = rec(id); if(!r.disc || r.signed) continue;
    // learn the current stage's location when close
    const sg = PATHS[id].stages[r.stage];
    if(sg && sg.loc){ const L = PATHS[id].locs[sg.loc]; if(L && r.locs.indexOf(sg.loc) < 0 && hyp(pl.pos.x - L.at[0], pl.pos.z - L.at[1]) < L.r + 20 && (L.up == null || pl.pos.y > ground(L.at[0], L.at[1]) + L.up - 3)) learnLoc(id, sg.loc); }
    for(const it of openObjs(id)){
      const o = it.o; if(!objLive(id, it.si, o)) continue;
      stepObj(id, it.si, o, dt, pl);
    }
  }
  if(S.run) runStep(dt, pl);
}
function stepObj(id, si, o, dt, pl){
  const q = (o.type === "chain" || o.type === "order" || o.type === "examine" || o.type === "talk") ? null : ptOf(id, o);
  switch(o.type){
    case "reach": { const ok = hyp(pl.pos.x - q.x, pl.pos.z - q.z) < o.r && (o.up == null || pl.pos.y > q.y - 1.6); if(ok) completeObj(id, si, o, "reach"); break; }
    case "stand": {
      const d = hyp(pl.pos.x - q.x, pl.pos.z - q.z);
      if(d < o.r){ STAND[o.uid] = (STAND[o.uid] || 0) + dt; const need = isNight() && o.nightSecs ? o.nightSecs : o.secs;
        if(S.frame % 20 === 0) trackerNote(o.uid, Math.min(1, STAND[o.uid] / need));
        if(STAND[o.uid] >= need){ delete STAND[o.uid]; if(o.lines) dialog(RID[id].name, o.lines, () => completeObj(id, si, o, "stand")); else completeObj(id, si, o, "stand"); } }
      else if(STAND[o.uid]) delete STAND[o.uid];
      break; }
    case "defeat": {
      const d = hyp(pl.pos.x - q.x, pl.pos.z - q.z), L = foesOf(o.uid);
      if(!L.length){
        if(d < o.r && !S.dlg){ const start = () => { if(foesOf(o.uid).length) return; o.foes.forEach((f, i) => { const a = i / o.foes.length * TAU; spawnFoe(id, o.uid, f, q.x + Math.cos(a) * (i ? 6 : 2), q.z + Math.sin(a) * (i ? 6 : 2)); }); };
          if(o.intro && !STAND["i" + o.uid]){ STAND["i" + o.uid] = 1; dialog(RID[id].name, o.intro, start); } else start(); }
      } else if(L.every(F => F.e.dead)){
        despawnFoes(o.uid); delete STAND["i" + o.uid];
        completeObj(id, si, o, "defeat");
      } else if(d > CFG.leashR){ despawnFoes(o.uid); delete STAND["i" + o.uid]; notify("warn", "You left the fight", "Return to try again.", RID[id].icon); }
      break; }
    case "hunt": case "survive": case "frogs": case "veil": case "course": case "scent": case "pads": {
      if(S.run || S.dlg || (S.runCd || 0) > now()) break;
      const start = o.type === "course" && o.start ? { x: o.start[0], z: o.start[1] } : (o.type === "scent" || o.type === "course" || o.type === "pads") ? ptOf(id, o, 0) : q;
      const rr = o.type === "course" || o.type === "scent" ? 4 : o.type === "pads" ? 6 : (o.r || 8);
      if(hyp(pl.pos.x - start.x, pl.pos.z - start.z) < rr && (o.type !== "pads" || Math.abs(pl.pos.y - start.y) < 3)) beginRun(id, si, o, pl);
      break; }
  }
}
function trackerNote(uid, f){ S.trackerProg = { uid, f }; }

/* ---------- timed trials ---------- */
export function beginRun(id, si, o, pl){
  const R = S.run = { id, si, o, t: 0, n: 0, hits: 0, out: 0, k: 0, data: {} };
  if(o.intro) notify("mission", PATHS[id].stages[si].title, o.intro.join(" "), RID[id].icon);
  const q = ptOf(id, o);
  if(o.type === "hunt"){ R.deer = []; for(let i = 0; i < o.n; i++){ const a = i / o.n * TAU; R.deer.push(deer(q.x + Math.cos(a) * o.r * .5, q.z + Math.sin(a) * o.r * .5)); } }
  if(o.type === "frogs"){ const G = ensureGeo(id); for(let i = 0; i < o.n; i++){ const a = i / o.n * TAU + .3; spawnFoe(id, o.uid, { name: "Clay Frog", lvl: 1, hp: .6, speed: 0 }, q.x + Math.cos(a) * 4.2, q.z + Math.sin(a) * 4.2); } R.surgeT = o.surge; }
  if(o.type === "veil"){ R.real = Math.floor(Math.random() * o.n); for(let i = 0; i < o.n; i++){ const a = i / o.n * TAU; const e = spawnFoe(id, o.uid, { name: "Fox", lvl: 50, hp: i === R.real ? 1.2 : .02, beast: "foxes", s: 1.2, rad: .5, sp: ["blink"] }, q.x + Math.cos(a) * 9, q.z + Math.sin(a) * 9); if(e) e.sm2.real = i === R.real; } }
  if(o.type === "scent" || o.type === "course"){ R.k = o.type === "scent" ? 1 : 0; }
  if(o.type === "pads"){ R.lit = Math.floor(Math.random() * o.pts.length); R.left = o.window; }
  if(o.type === "survive"){ R.waveT = o.waves ? 3 : 0; R.strikeT = 1.5; }
  sfx("wind");
  return R;
}
function deer(x, z){
  const c = ctx(), T3 = c && c.T3, g = game(); let m = null;
  if(T3 && g && g.scene && !S.test){ try{ m = buildBeast("wolves", 1.1, 0xeef4ff); m.traverse(o => { if(o.material){ o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .7; } }); m.position.set(x, ground(x, z), z); g.scene.add(m); }catch(e){ m = null; } }
  return { x, z, m, tagged: false, vx: 0, vz: 0 };
}
function endRunGfx(R){ if(R && R.deer) for(const d of R.deer){ try{ d.m && d.m.parent && d.m.parent.remove(d.m); }catch(e){} } clearTeles(); }
export function failRun(why){
  const R = S.run; if(!R) return;
  S.run = null; endRunGfx(R); despawnFoes(R.o.uid); S.runCd = now() + 3000;
  notify("warn", "Trial failed", why || "Try again.", RID[R.id].icon);
}
function winRun(){ const R = S.run; S.run = null; endRunGfx(R); despawnFoes(R.o.uid); completeObj(R.id, R.si, R.o, "trial"); }
export function runStep(dt, pl){
  const R = S.run, o = R.o; R.t += dt;
  const q = ptOf(R.id, o);
  if(hyp(pl.pos.x - q.x, pl.pos.z - q.z) > CFG.leashR && o.type !== "course" && o.type !== "scent") return failRun("You went too far.");
  switch(o.type){
    case "hunt":
      for(const d of R.deer){
        if(d.tagged) continue;
        const dx = d.x - pl.pos.x, dz = d.z - pl.pos.z, dd = Math.hypot(dx, dz) || 1;
        if(dd < 2.6){ d.tagged = true; R.n++; try{ d.m && d.m.parent && d.m.parent.remove(d.m); }catch(e){} notify("good", "Deer tagged", R.n + " / " + o.n, "\u{1F98C}"); continue; }
        const flee = dd < 14 ? 6.2 : 1.5; d.x += dx / dd * flee * dt; d.z += dz / dd * flee * dt;
        const cx = d.x - q.x, cz = d.z - q.z, cd = Math.hypot(cx, cz); if(cd > o.r){ d.x = q.x + cx / cd * o.r; d.z = q.z + cz / cd * o.r; d.x += -cz / cd * 4 * dt; d.z += cx / cd * 4 * dt; }
        if(d.m){ d.m.position.set(d.x, ground(d.x, d.z), d.z); d.m.rotation.y = Math.atan2(dx, dz); }
      }
      if(R.n >= o.n) return winRun();
      if(R.t > o.secs) return failRun("The deer got away.");
      break;
    case "survive": {
      const d = hyp(pl.pos.x - q.x, pl.pos.z - q.z);
      if(d > o.r){ R.out += dt; if(R.out > 3) return failRun("You left the circle."); } else R.out = 0;
      if(o.waves){ R.waveT -= dt; if(R.waveT <= 0){ R.waveT = o.waves.every; for(let i = 0; i < o.waves.n; i++){ const a = Math.random() * TAU; spawnFoe(R.id, o.uid, { name: o.waves.beast ? "Stone warden" : "Raider", lvl: o.waves.lvl, beast: o.waves.beast, s: o.waves.beast ? 1.2 : 1 }, q.x + Math.cos(a) * (o.r + 8), q.z + Math.sin(a) * (o.r + 8)); } } }
      if(o.strikes){ R.strikeT -= dt; if(R.strikeT <= 0){ R.strikeT = 2.1; tele(pl.pos.x + (Math.random() - .5) * 3, pl.pos.z + (Math.random() - .5) * 3, 2.6, 1.2, .11, null); } }
      if(R.t >= o.secs) return winRun();
      break; }
    case "frogs": {
      R.surgeT -= dt;
      if(R.surgeT <= 1.5 && !R.warned){ R.warned = 1; notify("warn", "The pond surges!", "Get on a stone!", "\u{1F30A}"); }
      if(R.surgeT <= 0){ R.surgeT = o.surge; R.warned = 0; const G = ensureGeo(R.id); const topY = G.tTop ? G.tTop.y : q.y;
        if(hyp(pl.pos.x - q.x, pl.pos.z - q.z) < o.r && pl.pos.y < topY + .4){ R.hits++; hurtPlayer(.08, { x: q.x, y: q.y, z: q.z }); if(R.hits >= 3) return failRun("The surge knocked you down three times."); } }
      if(foesAllDead(o.uid)) return winRun();
      if(R.t > o.secs) return failRun("Out of time.");
      break; }
    case "veil": {
      const real = foesOf(o.uid).find(F => F.e.sm2 && F.e.sm2.real);
      if(real && real.e.dead) return winRun();
      if(R.t > o.secs) return failRun("The real fox slipped away.");
      break; }
    case "course": {
      if(o.vents){ R.ventT = (R.ventT || 0) + dt; const on = (R.ventT % 2.5) < 1.1; if(on && !R.ventHit){ for(const v of o.vents) if(hyp(pl.pos.x - v[0], pl.pos.z - v[1]) < 2.4){ R.ventHit = 1; hurtPlayer(.06, { x: v[0], y: 0, z: v[1] }); } } if(!on) R.ventHit = 0; }
      const p = ptOf(R.id, o, R.k);
      if(hyp(pl.pos.x - p.x, pl.pos.z - p.z) < 3 && Math.abs(pl.pos.y - p.y) < 3.2){ R.k++; sfx("coin"); if(R.k >= o.pts.length) return winRun(); }
      if(R.t > o.secs) return failRun("Out of time.");
      break; }
    case "scent": {
      R.left = R.left == null ? o.secs : R.left - dt;
      const p = ptOf(R.id, o, R.k);
      if(hyp(pl.pos.x - p.x, pl.pos.z - p.z) < 4){ R.k++; R.left = o.secs; sfx("coin"); if(R.k >= o.pts.length) return winRun(); }
      if(R.left <= 0) return failRun("The trail went cold.");
      break; }
    case "pads": {
      R.left -= dt;
      const p = ptOf(R.id, o, R.lit);
      if(hyp(pl.pos.x - p.x, pl.pos.z - p.z) < 1.3 && pl.pos.y > p.y - .7){ R.n++; sfx("coin"); if(R.n >= o.n) return winRun(); let nx = Math.floor(Math.random() * (o.pts.length - 1)); if(nx >= R.lit) nx++; R.lit = nx; R.left = o.window; }
      else if(R.left <= 0){ R.n = 0; let nx = Math.floor(Math.random() * o.pts.length); R.lit = nx; R.left = o.window; notify("warn", "Too slow", "Start the count again.", "\u{1F4A7}"); }
      break; }
  }
}
export function runInfo(){
  const R = S.run; if(!R) return null; const o = R.o;
  const left = o.type === "scent" ? R.left : o.secs ? o.secs - R.t : null;
  let text = PATHS[R.id].stages[R.si].title;
  if(o.type === "hunt") text += " \u00b7 " + R.n + "/" + o.n;
  if(o.type === "pads") text += " \u00b7 " + R.n + "/" + o.n;
  if(o.type === "course" || o.type === "scent") text += " \u00b7 " + R.k + "/" + o.pts.length;
  if(o.type === "frogs") text += " \u00b7 frogs " + foesOf(o.uid).filter(F => F.e.dead).length + "/" + o.n;
  return { text, left: left == null ? null : Math.max(0, left), target: o.type === "course" || o.type === "scent" ? ptOf(R.id, o, Math.min(R.k, o.pts.length - 1)) : o.type === "pads" ? ptOf(R.id, o, R.lit) : null };
}
export function resetTransient(){ if(S.run){ endRunGfx(S.run); S.run = null; } despawnFoes(); clearTeles(); for(const k in STAND) delete STAND[k]; S.dlg = null; S.signFor = null; }

/* ============================================================
   LIVE SUMMONS: cost, cooldown, duration, smoke-in, role AI,
   abilities, damage over time, taunts, debuffs, dismissal,
   passives (stat hook), XP / bond from use.
   ============================================================ */
const SCALE = { toads: 1.3, wolves: 1.05, snakes: 1.2, hawks: 1, slugs: 1.2, foxes: 1.15, komainu: 1.25, raiju: 1.15, dragons: 1.5 };
function foes(g){ return (g && g.enemies || []).filter(e => e && !e.dead && !e.isDummy && e.team !== "player" && e.pos); }
function hit(g, e, dmg, from, extra){
  if(!e || e.dead) return 0;
  const L = S.live; const mark = e.sm2Mark && e.sm2Mark > now() ? 1.2 : 1;
  const d = Math.max(1, dmg * mark);
  let applied = false;
  e.sm2HitBy = now();
  try{ const c = ctx(); if(c && c.applyHit){ c.applyHit(g, e, Object.assign({ dmg: d, from: { pos: from, team: "player" }, kind: "jutsu" }, extra || {})); applied = true; } }catch(err){ applied = false; }
  if(!applied){ e.hp -= d; if(e.hp <= 0 && !e.dead){ e.hp = 0; try{ e.onDeath ? e.onDeath() : (e.dead = true); }catch(err){ e.dead = true; } } }
  e.aggro = true;
  if(L) L.dealt += d;
  return d;
}
function dot(e, dps, secs, kind){ e.sm2Dot = { dps, t: secs, kind, tick: 0 }; }
function debuff(e, mul, secs){ if(!e.sm2Deb){ e.sm2Deb = { base: e.dmg, until: 0 }; } e.dmg = e.sm2Deb.base * mul; e.sm2Deb.until = now() + secs * 1000; }
function stun(e, s){ e.stunT = Math.max(e.stunT || 0, s); }
export function baseDmg(id){ return (8 + plLevel() * 2) * rtOf(id).dmg; }

export function canSummon(id){
  const g = game(), pl = g && g.player, m = st(); id = id || (m && m.equipped);
  if(!id) return { ok: false, why: "No contract equipped." };
  const r = rec(id); if(!r || !r.signed) return { ok: false, why: "Not signed." };
  const blk = envBlock(); if(blk === "world") return { ok: false, why: "Summons don't answer in this world." };
  if(blk === "dead" || blk === "env" || blk === "inside") return { ok: false, why: "Not now." };
  if(S.live) return { ok: false, why: "Already summoned." };
  const left = (m.cd.summonAt || 0) - wall(); if(left > 0) return { ok: false, why: "Cooldown " + Math.ceil(left / 1000) + " s", cd: left };
  const R = rtOf(id); if((pl.chakra || 0) < R.cost) return { ok: false, why: "Not enough chakra (" + R.cost + ")." };
  return { ok: true, id, R };
}
export function summon(id){
  const c0 = canSummon(id); if(!c0.ok){ notify("warn", "Summon", c0.why, "\u{1F4DC}"); return false; }
  id = c0.id; const R = c0.R, g = game(), pl = g.player, m = st(), r = rec(id);
  pl.chakra -= R.cost;
  m.cd.summonAt = wall() + R.cd * 1000; m.stats.summons++; r.uses++;
  const a = (pl.yaw || 0) + Math.PI * .75;
  const x = pl.pos.x + Math.sin(a) * 2.2, z = pl.pos.z + Math.cos(a) * 2.2;
  S.live = { id, R, t: R.dur, dur: R.dur, pos: v3s(x, pl.pos.y, z), yaw: pl.yaw || 0, atkT: .8, roleT: 2, pingT: 2, dealt: 0, model: null, adv: R.tech[2], target: null, bobT: 0, out: 0, act: "s", seq: 0, actAt: now(), mv: false, rank: contractRank(r) };
  try{
    const c = ctx(), T3 = c && c.T3;
    if(T3 && g.scene){ const mdl = buildBeast(id, beastScale(id, S.live.rank, S.live.adv)); if(mdl){ mdl.position.set(x, ground(x, z), z); g.scene.add(mdl); S.live.model = mdl; }
      if(S.live.adv && id === "komainu"){ const m2 = buildBeast(id, SCALE[id], 0x9a8a6a); if(m2){ g.scene.add(m2); S.live.model2 = m2; } } }
    g.fx && g.fx.smoke && g.fx.smoke(v3s(x, pl.pos.y + 1, z), 30);
  }catch(e){}
  sfx("boom"); addBond(id, 5); save(true);
  notify("ability", RID[id].name + " summoned", RID[id].roleText, RID[id].icon);
  return true;
}
function v3s(x, y, z){ const c = ctx(); return c && c.T3 && c.T3.Vector3 ? new c.T3.Vector3(x, y, z) : { x, y, z, clone(){ return v3s(this.x, this.y, this.z); } }; }
export function dismiss(why){
  const L = S.live; if(!L) return false;
  S.live = null;
  const g = game();
  try{ g && g.fx && g.fx.smoke && g.fx.smoke(v3s(L.pos.x, L.pos.y + 1, L.pos.z), 22); }catch(e){}
  for(const mm of [L.model, L.model2]) try{ if(mm && mm.parent) mm.parent.remove(mm); }catch(e){}
  try{ if(g && g.decoy && g.decoy.sm2) g.decoy = null; }catch(e){}
  addBond(L.id, Math.round((L.dur - Math.max(0, L.t)) / 4)); save(true);
  if(why !== "silent") notify("info", RID[L.id].name + " returns", why === "time" ? "The contract time ran out." : "Dismissed.", RID[L.id].icon);
  return true;
}
export function canAbility(){
  const L = S.live, g = game(), pl = g && g.player, m = st(); if(!L) return { ok: false, why: "No summon out." };
  const R = L.R; const left = (m.cd.abilAt || 0) - wall();
  if(left > 0) return { ok: false, why: RID[L.id].abil.name + " " + Math.ceil(left / 1000) + " s" };
  if((pl.chakra || 0) < R.aCost) return { ok: false, why: "Not enough chakra (" + R.aCost + ")." };
  return { ok: true };
}
export function ability(){
  const c0 = canAbility(); if(!c0.ok){ notify("warn", "Ability", c0.why, "\u{1F4DC}"); return false; }
  const L = S.live, g = game(), pl = g.player, m = st(), R = L.R, id = L.id, T = R.tech, B = baseDmg(id);
  pl.chakra -= R.aCost; m.cd.abilAt = wall() + R.aCd * 1000; m.stats.abilities++; netAct(L, "b");
  const F = foes(g).map(e => ({ e, d: hyp(e.pos.x - L.pos.x, e.pos.z - L.pos.z) })).filter(o => o.d < 22).sort((a, b) => a.d - b.d);
  const t0 = F[0] && F[0].e;
  switch(id){
    case "toads": (T[1] ? F.slice(0, 5) : F.slice(0, 1)).forEach(o => hit(g, o.e, B * 2.2, L.pos, { knock: 6 })); break;
    case "wolves": F.slice(0, T[2] ? 6 : 3).forEach(o => hit(g, o.e, B * (T[1] ? 2.1 : 1.8), L.pos)); break;
    case "snakes": F.slice(0, T[2] ? 5 : 3).forEach(o => { hit(g, o.e, B * 1.6, L.pos); dot(o.e, B * .35, T[0] ? 9 : 6, "poison"); }); break;
    case "hawks": if(t0){ hit(g, t0, B * 2.6, L.pos); if(T[1]) hit(g, t0, B * 2.6, L.pos); F.filter(o => o.e !== t0 && hyp(o.e.pos.x - t0.pos.x, o.e.pos.z - t0.pos.z) < 3).forEach(o => hit(g, o.e, B, L.pos)); } break;
    case "slugs": { const f = T[0] ? .35 : .25; pl.hp = Math.min(pl.maxHp || pl.hp, (pl.hp || 0) + (pl.maxHp || 100) * f); if(T[2]){ pl.invulnT = Math.max(pl.invulnT || 0, 2); } break; }
    case "foxes": F.filter(o => hyp(o.e.pos.x - pl.pos.x, o.e.pos.z - pl.pos.z) < (T[2] ? 14 : 10)).forEach(o => { stun(o.e, T[0] ? 3.5 : 2.5); o.e.distracted = Math.max(o.e.distracted || 0, 2); }); break;
    case "komainu": F.filter(o => o.d < 10).forEach(o => { debuff(o.e, T[0] ? .5 : .7, 8); hit(g, o.e, B * .8, L.pos); }); taunt(L, 10, 4); break;
    case "raiju": if(t0){ L.pos.x = t0.pos.x - .8; L.pos.z = t0.pos.z - .8; F.filter(o => hyp(o.e.pos.x - t0.pos.x, o.e.pos.z - t0.pos.z) < 4).forEach(o => { hit(g, o.e, B * 3, L.pos); stun(o.e, T[2] ? 2 : 1); }); } break;
    case "dragons": { for(let k = 0; k < (T[2] ? 2 : 1); k++) cone(g, L, T[1] ? 16 : 12, .6).forEach(e => { hit(g, e, B * 3.2, L.pos); dot(e, B * .4, T[0] ? 6 : 4, "burn"); }); break; }
  }
  try{ g.fx && g.fx.chakra && g.fx.chakra(v3s(L.pos.x, L.pos.y + 1, L.pos.z), RID[id].color); }catch(e){}
  sfx("fire"); addXp(id, 4); save();
  return true;
}
function cone(g, L, range, halfCos){
  const t = L.target; const fx = t ? t.pos.x - L.pos.x : Math.sin(L.yaw), fz = t ? t.pos.z - L.pos.z : Math.cos(L.yaw); const fl = Math.hypot(fx, fz) || 1;
  return foes(g).filter(e => { const dx = e.pos.x - L.pos.x, dz = e.pos.z - L.pos.z, d = Math.hypot(dx, dz) || 1; return d < range && (dx * fx + dz * fz) / (d * fl) > halfCos; });
}
function taunt(L, rad, secs){
  const g = game(); if(!g) return 0;
  if(g.decoy && !g.decoy.sm2 && g.decoy.until > g.time) return 0;   // a real decoy (substitution / clones) wins
  g.decoy = { pos: L.pos, until: (g.time || 0) + secs, radius: .5, sm2: 1 };
  let n = 0; for(const e of foes(g)) if(hyp(e.pos.x - L.pos.x, e.pos.z - L.pos.z) < rad){ e.distracted = Math.max(e.distracted || 0, secs); n++; }
  return n;
}
/* per frame */
export function liveStep(dt, pl, block){
  const g = game();
  dotStep(dt, g);
  const L = S.live; if(!L) return;
  if(block === "dead") return dismiss("death");
  if(block === "world" || block === "inside" || block === "env") return dismiss("silent");
  L.t -= dt; if(L.t <= 0) return dismiss("time");
  const id = L.id, R = L.R, T = R.tech, B = baseDmg(id);
  // teleport / far away: the summon follows (re-appears beside you)
  const dp = hyp(L.pos.x - pl.pos.x, L.pos.z - pl.pos.z);
  if(dp > 60){ L.pos.x = pl.pos.x + 2; L.pos.z = pl.pos.z + 2; try{ g.fx && g.fx.smoke && g.fx.smoke(v3s(L.pos.x, pl.pos.y + 1, L.pos.z), 14); }catch(e){} }
  // target
  const F = foes(g);
  let tgt = L.target && !L.target.dead && hyp(L.target.pos.x - pl.pos.x, L.target.pos.z - pl.pos.z) < R.range + 8 ? L.target : null;
  if(!tgt || S.frame % 30 === 0){
    let best = null, bv = 1e9;
    for(const e of F){ const d = hyp(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z); if(d > R.range + 6) continue; const v = id === "snakes" ? e.hp : id === "hawks" ? -d : d; if(v < bv){ bv = v; best = e; } }
    tgt = best || tgt;
  }
  L.target = tgt;
  // move
  let gx, gz, stop;
  if(tgt && id !== "slugs"){ gx = tgt.pos.x; gz = tgt.pos.z; stop = id === "hawks" ? 0 : R.reach * .8; }
  else { const a = (pl.yaw || 0) + Math.PI * .8; const rr = susRing(mySusSt()); gx = pl.pos.x + Math.sin(a) * rr; gz = pl.pos.z + Math.cos(a) * rr; stop = .4; }
  const dx = gx - L.pos.x, dz = gz - L.pos.z, dd = Math.hypot(dx, dz) || 1;
  L.mv = dd > stop + .05;
  if(dd > stop){ const s = Math.min(dd - stop, R.speed * dt * (dd > 12 ? 1.6 : 1)); L.pos.x += dx / dd * s; L.pos.z += dz / dd * s; L.yaw = Math.atan2(dx, dz); }
  const gy = ground(L.pos.x, L.pos.z); L.bobT += dt;
  const fy = floorHook({ x: L.pos.x, y: Math.max(L.pos.y, gy) + .3, z: L.pos.z }, gy);
  L.pos.y = id === "hawks" || id === "dragons" ? fy + (id === "hawks" ? 3.5 : 1.2) + Math.sin(L.bobT * 2) * .3 : fy;
  // attacks
  L.atkT -= dt;
  if(tgt && L.atkT <= 0){
    const d = hyp(tgt.pos.x - L.pos.x, tgt.pos.z - L.pos.z);
    if(d < R.reach + (tgt.radius || .45) + (id === "hawks" ? 3 : 0)){
      L.atkT = id === "wolves" || id === "raiju" ? .75 : 1.1; netAct(L, "a");
      hit(g, tgt, B, L.pos, { knock: 2 });
      if(id === "snakes"){ dot(tgt, B * .25, T[0] ? 9 : 6, "poison"); if(T[1]) stun(tgt, 1); }
      if(id === "foxes" && Math.random() < (T[1] ? .4 : .25)) dot(tgt, B * .3, 4, "burn");
      if(id === "raiju"){ F.filter(e => e !== tgt && hyp(e.pos.x - tgt.pos.x, e.pos.z - tgt.pos.z) < 6).slice(0, T[0] ? 4 : 2).forEach(e => hit(g, e, B * .6, tgt.pos)); }
      if(id === "dragons"){ cone(g, L, 6, .5).forEach(e => e !== tgt && hit(g, e, B * .5, L.pos)); }
    } else if((id === "toads" || id === "slugs") && d < R.range){ L.atkT = 1.6; netAct(L, "a"); hit(g, tgt, B * .7, L.pos); if(id === "slugs") debuff(tgt, .9, 6); }
    else if(id === "foxes" && d < R.range){ L.pos.x = tgt.pos.x - (dx / dd) * 1.2; L.pos.z = tgt.pos.z - (dz / dd) * 1.2; L.atkT = .4; }
    else if(id === "raiju" && d < R.range){ L.pos.x += (tgt.pos.x - L.pos.x) * .7; L.pos.z += (tgt.pos.z - L.pos.z) * .7; L.atkT = .3; }
  }
  // role ticks
  L.roleT -= dt;
  if(L.roleT <= 0){
    L.roleT = 6.5;
    if(id === "toads") taunt(L, T[0] ? 13 : 9, 3);
    if(id === "komainu") taunt(L, 10, 3);
    if(id === "hawks"){ const rad = T[0] ? 50 : 35; for(const e of F) if(hyp(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) < rad) e.sm2Mark = now() + (T[2] ? 6000 : 4000); L.roleT = 4; }
    if(id === "dragons" && tgt){ cone(g, L, T[1] ? 12 : 9, .6).forEach(e => dot(e, B * .3, 3, "burn")); L.roleT = 3.5; }
  }
  if(id === "slugs"){ pl.hp = Math.min(pl.maxHp || pl.hp, (pl.hp || 0) + (pl.maxHp || 100) * .012 * dt); }
  L.pingT -= dt;
  if(id === "wolves" && L.pingT <= 0){
    L.pingT = 9; const rad = T[0] ? 60 : 40;
    const near = F.map(e => ({ e, d: hyp(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) })).filter(o => o.d < rad).sort((a, b) => a.d - b.d);
    if(near.length){ const o = near[0]; const ang = Math.atan2(o.e.pos.x - pl.pos.x, -(o.e.pos.z - pl.pos.z)); const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]; const k = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
      notify("info", "Wolf scent", near.length + " foe" + (near.length > 1 ? "s" : "") + " nearby \u00b7 closest " + dirs[k] + " " + Math.round(o.d) + " m", RID.wolves.icon); for(const q of near) q.e.sm2Mark = now() + 2500; }
  }
  // model
  if(L.model) poseBeast(L.model, L.id, L.pos.x, L.pos.y, L.pos.z, L.yaw, L.act, now() - L.actAt, L.mv, L.bobT);
  if(L.model2){ const a = (pl.yaw || 0) - Math.PI * .8, rr = susRing(mySusSt()), x2 = pl.pos.x + Math.sin(a) * rr, z2 = pl.pos.z + Math.cos(a) * rr; poseBeast(L.model2, L.id, x2, ground(x2, z2), z2, pl.yaw || 0, L.act, now() - L.actAt, L.mv, L.bobT); }
  // bond over time
  L.out += dt; if(L.out >= 10){ L.out -= 10; addBond(id, 2); }
}
function dotStep(dt, g){
  const t = now();
  for(const e of (g && g.enemies || [])){
    if(!e || e.dead) continue;
    if(e.sm2Dot){ const D = e.sm2Dot; D.t -= dt; D.tick += dt; if(D.tick >= 1){ D.tick -= 1; hit(g, e, D.dps, e.pos, { kind: D.kind }); } if(D.t <= 0) e.sm2Dot = null; }
    if(e.sm2Deb && e.sm2Deb.until < t){ e.dmg = e.sm2Deb.base; e.sm2Deb = null; }
  }
}
/* kills while a summon is out (or by it) feed summon XP */
export function killStep(g){
  if(!g || !g.enemies || !S.seenDead) return;
  for(const e of g.enemies){
    if(!e || !e.dead || e.isDummy || S.seenDead.has(e) || e.sm2gone) continue;
    S.seenDead.add(e);
    const L = S.live, m = st(); if(!m) continue;
    const id = L ? L.id : null;
    if(id && e.sm2HitBy && now() - e.sm2HitBy < 6000){ addXp(id, 10 + (e.level || 1) * 2); rec(id).kills++; m.stats.kills++; }
    else if(id){ addXp(id, 3 + (e.level || 1) * .5 | 0); }
  }
}
/* passives: always on for the equipped signed contract, +50% while the summon is out */
export function passiveOf(id, r, live){
  const k = masteryRank(r), mul = live ? 1.5 : 1, out = {};
  switch(id){
    case "toads": out.armor = (.03 + k * .01) * mul; break;
    case "wolves": out.speed = (.03 + k * .01) * mul; break;
    case "snakes": out.hpRegen = (.6 + k * .3) * mul; break;
    case "hawks": out.crit = (.02 + k * .01) * mul; break;
    case "slugs": out.hpRegen = (.8 + k * .3) * mul; out.chakraRegen = (.4 + k * .2) * mul; break;
    case "foxes": out.jutsuMul = (.04 + k * .02) * mul; break;
    case "komainu": out.armor = (.05 + k * .015) * mul + (live && r.up.T2 ? .18 : 0); break;
    case "raiju": out.speed = (.02 + k * .01) * mul; out.meleeMul = (.03 + k * .015) * mul; break;
    case "dragons": out.meleeMul = (.05 + k * .02) * mul; out.jutsuMul = (.05 + k * .02) * mul; break;
  }
  return out;
}
export function statHook(r, prof){
  if(flagOff() || !r || !prof || bleachOn()) return;
  const m = prof.summon2; if(!m || !m.equipped) return;
  const sr = m.s && m.s[m.equipped]; if(!sr || !sr.signed) return;
  const P = passiveOf(m.equipped, sr, !!(S.live && S.live.id === m.equipped));
  for(const k in P){
    const v = P[k]; if(!isFinite(v)) continue;
    if(k === "armor") r.armor = Math.min(.9, (r.armor || 0) + v);
    else if(k === "speed" || k === "meleeMul" || k === "jutsuMul"){ if(typeof r[k] === "number") r[k] *= 1 + v; }
    else if(typeof r[k] === "number") r[k] += v;
    else if(k === "crit") r.crit = (r.crit || 0) + v;
  }
}

/* ============================================================
   MULTIPLAYER: other players see your live summon (visual only).
   Wire format (one optional string, "sm"):
     "<code>,<rank>[a],<x>,<z>,<y>,<yaw>,<act>,<seq>"   e.g. "to,2a,123.4,-56.7,3.1,1.57,a,k"
     ""  = no summon (despawn)
   Rides on frames that already go out, never its own message:
   - fast lane: slnet.js adds it to a {"t":"p"} frame it is already sending (W.__SLfastX.tx),
     the server relays it in {"t":"P"} (up34b/srv/worker.js), slnet.js hands it back (W.__SLfastX.rx);
   - fallback: game.ck.vx() -> vx.sm in the regular /mp/sync (any server relays vx as is).
   Old clients ignore both. Remote summons never touch enemies, damage or decoys.
   ============================================================ */
const SM_CODE = { toads: "to", wolves: "wo", snakes: "sn", hawks: "ha", slugs: "sl", foxes: "fo", komainu: "ko", raiju: "ra", dragons: "dr" };
const SM_ID = Object.fromEntries(Object.entries(SM_CODE).map(([k, v]) => [v, k]));
const SM_RE = /^(to|wo|sn|ha|sl|fo|ko|ra|dr),([0-4])(a?),(-?\d{1,5}(?:\.\d)?),(-?\d{1,5}(?:\.\d)?),(-?\d{1,4}(?:\.\d)?),(-?\d{1,2}(?:\.\d{1,2})?),([imabs]),([0-9a-z]{1,2})$/;
const NET = {
  fastFreshMs: 1200,      // a fast-lane sm newer than this wins over the sync's vx.sm
  goneMs: 2000,           // after a despawn, fast frames carry sm:"" this long
  staleMs: 1500,          // a remote whose visuals stopped this long ago is gone (left / out of range)
  capDesktop: 6, capMobile: 3, rangeM: 150, buildsPerFrame: 1, hiddenDisposeMs: 10000,
  maxSnaps: 12, extrapMs: 150, teleM: 40
};
const NS = { away: false, remote: new Map(), lastSm: "", goneUntil: 0, wrapped: null, tx: 0, rx: 0, rxVx: 0, built: 0, disposed: 0, stepMs: 0 };

export function beastScale(id, rank, adv){ return (SCALE[id] || 1) * (1 + (rank | 0) * .03) * (adv ? 1.3 : 1); }
export function netAct(L, a){ if(!L) return; L.act = a; L.seq = ((L.seq | 0) + 1) % 1296; L.actAt = now(); }
const ACT_MS = { a: 350, b: 650, s: 350 };
/* the same procedural animation for your own summon and other players' copies */
export function poseBeast(m, id, x, y, z, yaw, act, ta, moving, bob){
  if(!m) return;
  const u = m.userData || (m.userData = {}); if(u.s0 == null) u.s0 = m.scale && m.scale.x || 1;
  let ox = 0, oz = 0, oy = 0, k = 1;
  const dur = ACT_MS[act] || 0;
  if(act === "a" && ta < dur){ const f = Math.sin(ta / dur * Math.PI) * .5; ox = Math.sin(yaw) * f; oz = Math.cos(yaw) * f; }
  else if(act === "b" && ta < dur){ k = 1 + Math.sin(ta / dur * Math.PI) * .25; }
  else if(act === "s" && ta < dur){ k = .2 + .8 * (ta / dur); }
  if(moving && id !== "hawks" && id !== "dragons" && id !== "snakes" && id !== "slugs") oy = Math.abs(Math.sin((bob || 0) * 10)) * .08;
  m.position.set(x + ox, y + oy, z + oz);
  m.rotation.y = yaw;
  if(m.scale && m.scale.setScalar) m.scale.setScalar(u.s0 * k);
}
const f1 = v => String(Math.round(v * 10) / 10), f2 = v => String(Math.round(v * 100) / 100);
/* what goes on the wire for your own summon, "" for none */
export function smState(){
  const L = S.live; if(!L || flagOff() || !L.pos) return "";
  const c = SM_CODE[L.id]; if(!c) return "";
  let yaw = +L.yaw || 0; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  const act = (ACT_MS[L.act] && now() - L.actAt < ACT_MS[L.act]) ? L.act : (L.mv ? "m" : "i");
  return c + "," + Math.max(0, Math.min(4, L.rank | 0)) + (L.adv ? "a" : "") + "," + f1(L.pos.x) + "," + f1(L.pos.z) + "," + f1(L.pos.y) + "," + f2(yaw) + "," + act + "," + ((L.seq | 0) % 1296).toString(36);
}
export function parseSm(s){
  if(typeof s !== "string" || s.length > 64) return null;
  if(s === "") return { none: true };
  const m = SM_RE.exec(s); if(!m) return null;
  const v = { id: SM_ID[m[1]], rank: +m[2], adv: m[3] === "a", x: +m[4], z: +m[5], y: +m[6], yaw: +m[7], act: m[8], seq: m[9] };
  return isFinite(v.x) && isFinite(v.z) && isFinite(v.y) && isFinite(v.yaw) ? v : null;
}
/* ---------------- sender ---------------- */
function smTx(o){
  try{
    if(!o || typeof o !== "object") return;
    const s = smState();
    if(s){ o.sm = s; NS.lastSm = s; NS.tx++; return; }
    if(NS.lastSm){ NS.lastSm = ""; NS.goneUntil = now() + NET.goneMs; }
    if(now() < NS.goneUntil){ o.sm = ""; NS.tx++; }
  }catch(e){}
}
function smRx(rp, m){
  try{ if(!rp || !m || typeof m.sm !== "string") return; NS.rx++; feed(rp, m.sm, "fast"); }catch(e){}
}
/* fallback: vx.sm on the regular sync (both the vx wrapper and the per-remote visuals hook) */
export function netWrap(){
  try{
    const g = game(), ck = g && g.ck;
    W.__SLfastX = W.__SLfastX && W.__SLfastX.sm2 ? W.__SLfastX : { sm2: 1, tx: smTx, rx: smRx };
    if(!ck || NS.wrapped === ck) return;
    if(typeof ck.vx === "function" && !ck.vx.sm2){
      const origV = ck.vx;
      const nv = function(){ const o = origV.apply(this, arguments); try{ const s = smState(); if(s) return Object.assign({}, o || {}, { sm: s }); }catch(err){} return o; };
      nv.sm2 = 1; ck.vx = nv;
    }
    if(typeof ck.remote === "function" && !ck.remote.sm2){
      const origR = ck.remote;
      const nr = function(rp, vx){ try{ vxSeen(rp, vx); }catch(err){} return origR.apply(this, arguments); };
      nr.sm2 = 1; ck.remote = nr;
    }
    NS.wrapped = ck;
  }catch(e){}
}
/* ---------------- receiver ---------------- */
function rOf(rp){ let R = NS.remote.get(rp); if(!R){ R = { rp, id: null, rank: 0, adv: false, snaps: [], iv: 0, act: "i", seq: "", actAt: -1e9, model: null, model2: null, src: "", fastAt: -1e9, seenAt: now(), vxRef: null, hidden: false, hiddenAt: 0, bob: 0, want: false }; NS.remote.set(rp, R); } return R; }
function vxSeen(rp, vx){
  if(!rp || flagOff() || NS.away) return;
  const R = rOf(rp); R.seenAt = now();
  if(vx) R.su = vx.su | 0;
  if(!vx || vx === R.vxRef) return;
  R.vxRef = vx;
  if(now() - R.fastAt < NET.fastFreshMs) return;      // the fast lane is fresher
  NS.rxVx++;
  feed(rp, typeof vx.sm === "string" ? vx.sm : "", "vx");
}
function feed(rp, s, src){
  if(flagOff() || NS.away) return;
  const v = parseSm(s); if(!v) return;               // malformed: ignore, keep what we have
  const R = rOf(rp), t = now(); R.seenAt = t;
  if(src === "fast") R.fastAt = t;
  R.src = src;
  if(v.none){ if(R.want) remoteGone(R, true); return; }
  if(R.id !== v.id || R.rank !== v.rank || R.adv !== v.adv){ freeModels(R, R.want); R.id = v.id; R.rank = v.rank; R.adv = v.adv; R.snaps.length = 0; R.seq = v.seq; R.act = "s"; R.actAt = t; }
  R.want = true;
  const L = R.snaps[R.snaps.length - 1];
  if(L){
    if(hyp(v.x - L.x, v.z - L.z) > NET.teleM){ R.snaps.length = 0; puff(v.x, v.y, v.z, 12); }
    else { const g = t - L.t; if(g > 20 && g < 2000) R.iv = R.iv ? R.iv * .7 + g * .3 : g; }
  }
  if(L && L.x === v.x && L.z === v.z && L.y === v.y && L.yaw === v.yaw){ L.t2 = t; }
  else R.snaps.push({ t, x: v.x, y: v.y, z: v.z, yaw: v.yaw });
  while(R.snaps.length > NET.maxSnaps) R.snaps.shift();
  if(v.seq !== R.seq){ R.seq = v.seq; if(v.act === "a" || v.act === "b"){ R.act = v.act; R.actAt = t; } }
  R.mv = v.act === "m";
}
function puff(x, y, z, n){ try{ const g = game(); g && g.fx && g.fx.smoke && g.fx.smoke(v3s(x, y + 1, z), n); }catch(e){} }
function disposeObj(o){
  try{ o.parent && o.parent.remove(o); }catch(e){}
  try{ o.traverse && o.traverse(q => { try{ q.geometry && q.geometry.dispose && q.geometry.dispose(); }catch(e){} try{ const m = q.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => x.dispose && x.dispose()); }catch(e){} }); }catch(e){}
  NS.disposed++;
}
function freeModels(R, smoke){
  if(smoke && R.model && !R.hidden){ const p = R.model.position; puff(p.x, p.y, p.z, 18); }
  for(const k of ["model", "model2"]) if(R[k]){ disposeObj(R[k]); R[k] = null; }
}
function remoteGone(R, smoke){ freeModels(R, smoke); R.want = false; R.id = null; R.snaps.length = 0; }
export function remoteClear(){ for(const R of NS.remote.values()) freeModels(R, false); NS.remote.clear(); }
function sample(R, t){
  const a = R.snaps; if(!a.length) return null;
  const delay = Math.max(100, Math.min(700, (R.iv || 150) * 1.15 + 30));
  const rt = t - delay;
  if(a.length === 1 || rt <= a[0].t) return { x: a[0].x, y: a[0].y, z: a[0].z, yaw: a[0].yaw };
  for(let i = a.length - 1; i > 0; i--){
    const p = a[i - 1], q = a[i];
    if(rt >= p.t && rt <= q.t){ const f = (rt - p.t) / Math.max(1, q.t - p.t); return lerpSnap(p, q, f); }
  }
  const p = a[a.length - 2], q = a[a.length - 1];
  if(q.t2) return { x: q.x, y: q.y, z: q.z, yaw: q.yaw };   // a repeat of the last frame: it stopped there
  const over = Math.min(NET.extrapMs, rt - q.t), dt = Math.max(1, q.t - p.t);
  if(dt > 800) return { x: q.x, y: q.y, z: q.z, yaw: q.yaw };
  return { x: q.x + (q.x - p.x) * over / dt, y: q.y + (q.y - p.y) * over / dt, z: q.z + (q.z - p.z) * over / dt, yaw: q.yaw };
}
function lerpSnap(p, q, f){ let d = q.yaw - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f, z: p.z + (q.z - p.z) * f, yaw: p.yaw + d * f }; }
const remoteGoneRp = rp => { try{ if(!rp) return true; if(rp.model && rp.model.root && !rp.model.root.parent) return true; const F = W.__slFast, mp = F && F.cfg && F.cfg.mp; if(mp && mp.remotes && typeof mp.remotes.values === "function"){ for(const r of mp.remotes.values()) if(r === rp) return false; return true; } }catch(e){} return false; };
/* per frame */
export function remoteStep(dt, pl){
  const t0 = now(); netWrap();
  if(!NS.remote.size) return;
  const g = game(), T3 = ctx() && ctx().T3;
  const t = now(), live = [];
  for(const [rp, R] of NS.remote){
    if(t - R.seenAt > NET.staleMs || remoteGoneRp(rp)){ freeModels(R, false); NS.remote.delete(rp); continue; }
    if(R.want && R.snaps.length) live.push(R);
  }
  const cap = isMobile() ? NET.capMobile : NET.capDesktop;
  const px = pl && pl.pos ? pl.pos.x : 0, pz = pl && pl.pos ? pl.pos.z : 0;
  for(const R of live){ const q = R.snaps[R.snaps.length - 1]; R.d = hyp(q.x - px, q.z - pz); }
  live.sort((a, b) => a.d - b.d);
  let builds = 0;
  live.forEach((R, i) => {
    const show = i < cap && R.d < NET.rangeM;
    if(!show){ if(R.model){ if(!R.hidden){ R.hidden = true; R.hiddenAt = t; R.model.visible = false; if(R.model2) R.model2.visible = false; } else if(t - R.hiddenAt > NET.hiddenDisposeMs) freeModels(R, false); } return; }
    if(!R.model){
      if(!T3 || !g || !g.scene || builds >= NET.buildsPerFrame) return;
      builds++;
      const m = buildBeast(R.id, beastScale(R.id, R.rank, R.adv)); if(!m) return;
      m.userData.sm2Remote = 1; g.scene.add(m); R.model = m; NS.built++;
      if(R.adv && R.id === "komainu"){ const m2 = buildBeast(R.id, SCALE[R.id], 0x9a8a6a); if(m2){ m2.userData.sm2Remote = 1; g.scene.add(m2); R.model2 = m2; } }
      const q = R.snaps[R.snaps.length - 1]; if(!R.hidden || R.act === "s") puff(q.x, q.y, q.z, 22);
    }
    if(R.hidden){ R.hidden = false; R.model.visible = true; if(R.model2) R.model2.visible = true; }
    const p = sample(R, t); if(!p) return;
    R.bob += dt;
    poseBeast(R.model, R.id, p.x, p.y, p.z, p.yaw, R.act, t - R.actAt, R.mv, R.bob);
    if(R.model2 && R.rp && R.rp.pos){ const a = (R.rp.yaw || 0) - Math.PI * .8, rr = susRing(R.su), x2 = R.rp.pos.x + Math.sin(a) * rr, z2 = R.rp.pos.z + Math.cos(a) * rr; poseBeast(R.model2, R.id, x2, ground(x2, z2), z2, R.rp.yaw || 0, R.act, t - R.actAt, R.mv, R.bob); }
  });
  NS.stepMs = NS.stepMs * .9 + (now() - t0) * .1;
}
export function netInfo(){
  const list = []; for(const R of NS.remote.values()) list.push({ id: R.id, want: R.want, drawn: !!(R.model && !R.hidden), src: R.src, snaps: R.snaps.length, ivMs: Math.round(R.iv || 0) });
  return { sent: NS.tx, recvFast: NS.rx, recvVx: NS.rxVx, built: NS.built, disposed: NS.disposed, stepMs: +NS.stepMs.toFixed(3), remotes: list };
}

/* ============================================================
   UI: notifications, Contract Tracker, dialogue box, signing
   scroll, summon HUD chip, remodelled Summons menu + detail page.
   Uses window.SLHud (hud2.js) when present, own fallback otherwise.
   ============================================================ */
const DOC = () => (typeof document !== "undefined" ? document : null);
function el(tag, attrs, ...kids){
  const d = DOC(); const e = d.createElement(tag);
  if(attrs) for(const k in attrs){ const v = attrs[k]; if(v == null || v === false) continue;
    if(k === "class") e.className = v; else if(k === "style" && typeof v === "object") Object.assign(e.style, v); else if(k.startsWith("on") && typeof v === "function") e[k] = v; else if(k === "text") e.textContent = v; else e.setAttribute(k, v); }
  for(const c of kids.flat()){ if(c == null || c === false) continue; e.appendChild(typeof c === "string" || typeof c === "number" ? d.createTextNode(String(c)) : c); }
  return e;
}
const CSS = `
#sm2Trk{position:fixed;right:12px;top:150px;width:min(270px,62vw);z-index:30;pointer-events:none;background:rgba(18,18,22,.72);border-left:3px solid #8fd2a0;border-radius:6px;padding:7px 10px;color:#eee;font:12px/1.35 system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.4)}
#sm2Trk b{display:block;font-size:12.5px;color:#cfeedd}#sm2Trk i{display:block;color:#aaa;font-style:normal;margin-top:2px}#sm2Trk s{display:block;height:4px;margin-top:5px;border-radius:2px;background:#333;text-decoration:none;overflow:hidden}#sm2Trk s u{display:block;height:100%;background:#8fd2a0}
#sm2Notes{position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:46;pointer-events:none;display:flex;flex-direction:column;gap:4px;align-items:center}
#sm2Notes div{background:rgba(18,18,22,.86);color:#eee;padding:6px 12px;border-radius:6px;font:12.5px system-ui,sans-serif;border-left:3px solid #c9a24a;animation:sm2N 3.6s ease forwards}
#sm2Notes div b{color:#ffe0a0;margin-right:6px}@keyframes sm2N{0%{opacity:0;transform:translateY(-6px)}10%{opacity:1;transform:none}80%{opacity:1}100%{opacity:0}}
#sm2Dlg{position:fixed;left:50%;bottom:120px;transform:translateX(-50%);width:min(560px,92vw);z-index:48;background:rgba(14,16,18,.92);color:#f2f2f2;border:1px solid #556;border-radius:8px;padding:12px 14px;font:14px/1.45 Georgia,serif;cursor:pointer}
#sm2Dlg b{display:block;color:#bfe5c6;font:600 13px system-ui,sans-serif;margin-bottom:4px}#sm2Dlg small{display:block;text-align:right;color:#889;font:11px system-ui,sans-serif;margin-top:6px}
#sm2Sign{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center}
#sm2Sign .sc{width:min(420px,90vw);background:#efe2c4;color:#3a2a1a;border-radius:6px;padding:18px 20px;font:15px/1.5 Georgia,serif;box-shadow:0 6px 30px rgba(0,0,0,.6);text-align:center}
#sm2Sign button{margin-top:12px;background:#8b1e1e;color:#fff;border:0;border-radius:5px;padding:9px 18px;font:600 14px system-ui;cursor:pointer}
#sm2Chip{position:fixed;left:12px;bottom:150px;z-index:31;display:flex;gap:4px;align-items:center;background:rgba(18,18,22,.72);color:#eee;border-radius:18px;padding:4px 10px 4px 6px;font:12px system-ui,sans-serif;user-select:none}
#sm2Chip span.ic{font-size:18px}#sm2Chip button{background:#2b2f36;color:#eee;border:0;border-radius:12px;padding:3px 8px;font:11px system-ui;cursor:pointer}
.sm2Pan{color:#eee;font:13px/1.45 system-ui,sans-serif;padding:10px;max-width:980px;margin:0 auto}
.sm2Pan h2{font:700 18px system-ui;margin:4px 0 10px}.sm2Grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:9px}
.sm2Card{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:8px;padding:9px;cursor:pointer;position:relative}
.sm2Card.unk{opacity:.72}.sm2Card .nm{font-weight:700;font-size:14px}.sm2Card .ic{font-size:26px;float:right}
.sm2Chip{display:inline-block;font-size:10.5px;padding:1px 7px;border-radius:9px;margin:3px 3px 0 0;background:#333}
.sm2Chip.sg{background:#2f6b3d}.sm2Chip.rd{background:#8b6b1e}.sm2Chip.ip{background:#2d4e74}.sm2Chip.eq{background:#6b2f6b}.sm2Chip.lv{background:#7a2a2a}.sm2Chip.un{background:#444}
.sm2Bar{height:5px;background:#333;border-radius:3px;overflow:hidden;margin-top:5px}.sm2Bar i{display:block;height:100%;background:#8fd2a0}
.sm2Sec{background:rgba(255,255,255,.04);border-radius:8px;padding:9px;margin-top:9px}.sm2Sec h3{margin:0 0 6px;font:700 13px system-ui;color:#cfe}
.sm2Row{display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,.05)}.sm2Row .mu{color:#999}
.sm2Btn{background:#2b3a4a;color:#fff;border:0;border-radius:5px;padding:6px 11px;margin:4px 6px 0 0;cursor:pointer;font:600 12px system-ui}.sm2Btn[disabled]{opacity:.45;cursor:default}
.sm2Up{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.sm2Up div{background:rgba(255,255,255,.05);border-radius:6px;padding:6px;font-size:11.5px}.sm2Up div.own{outline:1px solid #8fd2a0}
`;
function css(){ const d = DOC(); try{ if(!d || d.getElementById("sm2Css")) return; const s = d.createElement("style"); s.id = "sm2Css"; s.textContent = CSS; (d.head || d.body).appendChild(s); }catch(e){} }
function byId(id){ const d = DOC(); return d && d.getElementById ? d.getElementById(id) : null; }
function rm(id){ const e = byId(id); if(e && e.parentNode) e.parentNode.removeChild(e); }

/* ---------- notifications ---------- */
export function notify(type, title, text, icon){
  S.notes.push({ type, title, text, t: wall() }); if(S.notes.length > 400) S.notes.shift();
  if(S.test) return;
  try{ if(W.SLHud && typeof W.SLHud.notify === "function"){ W.SLHud.notify({ type, title, text, icon, ttl: CFG.notifyMs / 1000 }); return; } }catch(e){}
  try{
    const d = DOC(); if(!d || !d.body) return; css();
    let box = byId("sm2Notes"); if(!box){ box = el("div", { id: "sm2Notes" }); d.body.appendChild(box); }
    const n = el("div", null, el("b", null, (icon ? icon + " " : "") + title), text || ""); box.appendChild(n);
    setTimeout(() => { try{ n.parentNode && n.parentNode.removeChild(n); }catch(e){} }, CFG.notifyMs);
    while(box.children.length > 4) box.removeChild(box.firstChild);
  }catch(e){}
}

/* ---------- Contract Tracker ---------- */
/* a target is shown only once the player has found the place it is in (or is standing near it) */
export function targetKnown(id, pt, pl){
  const r = rec(id); if(!r || !pt) return false;
  if(pl && hyp(pl.pos.x - pt.x, pl.pos.z - pt.z) < 45) return true;
  for(const lid of r.locs){ const L = PATHS[id].locs[lid]; if(L && hyp(L.at[0] - pt.x, L.at[1] - pt.z) < L.r + 30) return true; }
  return false;
}
function dirWord(pl, pt){ const ang = Math.atan2(pt.x - pl.pos.x, -(pt.z - pl.pos.z)); const D = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]; return D[((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8]; }
export function trackerModel(pl){
  const m = st(); if(!m) return null;
  const id = m.tracked; if(!id) return null;
  const r = rec(id); if(!r || !r.disc || r.signed) return null;
  const p = PATHS[id], R = RID[id];
  const base = { id, title: R.icon + " " + p.title, color: RARITY_COLOR[R.rarity], progress: fragCount(id), max: FRAGS_NEED };
  const ri = runInfo();
  if(ri && S.run && S.run.id === id){ let text = ri.text + (ri.left != null ? " \u00b7 " + Math.ceil(ri.left) + " s" : ""); let dist = null; if(ri.target && pl){ dist = Math.round(hyp(pl.pos.x - ri.target.x, pl.pos.z - ri.target.z)); text += " \u00b7 " + dirWord(pl, ri.target) + " " + dist + " m"; } return { ...base, text, dist }; }
  if(readyToSign(id)){ const g = p.npcs.find(n => n.show === "signed"); return { ...base, text: "Sign the contract with " + (g ? g.name.split(",")[0] : "the guardian") + ".", dist: null }; }
  const sg = p.stages[r.stage]; if(!sg) return null;
  const gate = gateOf(id);
  let text = sg.title + ": " + sg.text;
  if(!gate.ok){
    if(gate.frags){ const miss = p.frags.filter(f => !hasFrag(id, f.id)); text = sg.title + ": " + gate.why + " Missing: " + miss.map(f => f.hint).join(" "); }
    else text = sg.title + ": " + gate.why;
  } else if(sg.hint) text += " (" + sg.hint + ")";
  let dist = null;
  const nx = nextObj(id);
  if(nx && pl && gate.ok){
    const o = nx.o; let pt = null;
    if(o.type === "talk"){ const n = p.npcs.find(q => q.id === o.npc); if(n) pt = npcPos(id, n); }
    else if(o.type === "chain"){ const got = r.prog[o.uid] || []; const k = o.any ? o.pts.findIndex((_, i) => got.indexOf(i) < 0) : got.length; if(k >= 0 && k < o.pts.length && !o.hidden) pt = ptOf(id, o, k); text += " \u00b7 " + got.length + "/" + o.pts.length; }
    else if(o.type === "order"){ pt = ptOf(id, o, 0); }
    else if(o.type === "stand" && STAND_PROG(o)){ text += " \u00b7 " + Math.round(STAND_PROG(o) * 100) + "%"; pt = ptOf(id, o); }
    else pt = ptOf(id, o);
    if(pt && targetKnown(id, pt, pl)){ dist = Math.round(hyp(pl.pos.x - pt.x, pl.pos.z - pt.z)); text += " \u00b7 " + dirWord(pl, pt) + " " + dist + " m"; }
  }
  return { ...base, text, dist };
}
function STAND_PROG(o){ return S.trackerProg && S.trackerProg.uid === o.uid ? S.trackerProg.f : 0; }
export function trackerStep(pl){
  const M = trackerModel(pl);
  const sig = M ? M.title + "|" + M.text + "|" + M.progress : "";
  if(sig === S.uiSig) return M; S.uiSig = sig;
  if(S.test) return M;
  try{
    if(W.SLHud && W.SLHud.tracker){ if(M) W.SLHud.tracker.set("summon2", { title: M.title, text: M.text, progress: M.progress, max: M.max, dist: M.dist, color: M.color }); else W.SLHud.tracker.clear("summon2"); rm("sm2Trk"); return M; }
  }catch(e){}
  const d = DOC(); if(!d || !d.body) return M;
  if(!M){ rm("sm2Trk"); return M; }
  css(); let box = byId("sm2Trk"); if(!box){ box = el("div", { id: "sm2Trk" }); d.body.appendChild(box); }
  box.style.borderLeftColor = M.color; box.textContent = "";
  box.appendChild(el("b", null, M.title)); box.appendChild(el("i", null, M.text));
  box.appendChild(el("i", null, "Fragments " + M.progress + "/" + M.max));
  const bar = el("s"); const u = el("u"); u.style.width = Math.round(M.progress / M.max * 100) + "%"; bar.appendChild(u); box.appendChild(bar);
  return M;
}
export function clearTracker(){ S.uiSig = ""; try{ W.SLHud && W.SLHud.tracker && W.SLHud.tracker.clear("summon2"); }catch(e){} rm("sm2Trk"); }

/* ---------- dialogue + signing ---------- */
export function uiDialog(){
  if(S.test) return;
  const d = DOC(); if(!d || !d.body) return;
  const D = S.dlg;
  if(!D){ rm("sm2Dlg"); return; }
  css(); let box = byId("sm2Dlg"); if(!box){ box = el("div", { id: "sm2Dlg", onclick: () => dlgNext() }); d.body.appendChild(box); }
  box.textContent = ""; box.appendChild(el("b", null, D.title)); box.appendChild(el("div", null, D.lines[D.i]));
  box.appendChild(el("small", null, (D.i + 1) + "/" + D.lines.length + " \u00b7 " + (isMobile() ? "tap" : "click or press interact") + " to continue"));
}
export function uiSign(){
  if(S.test) return;
  const d = DOC(); if(!d || !d.body) return;
  const id = S.signFor;
  if(!id){ rm("sm2Sign"); return; }
  css(); rm("sm2Sign");
  const prof = profile(); const R = RID[id];
  const wrap = el("div", { id: "sm2Sign" }, el("div", { class: "sc" },
    el("div", { style: { fontSize: "34px" } }, globalThis.__slJN ? globalThis.__slJN.ic(R, R.icon) : R.icon),
    el("div", { style: { fontWeight: "700", fontSize: "18px" } }, "Contract of the " + R.name),
    el("div", null, PATHS[id].place),
    el("p", null, "Five fragments, joined. Write your name in blood, and the " + R.name.toLowerCase() + " will answer your call."),
    el("div", { style: { fontStyle: "italic", borderBottom: "1px solid #a08060", margin: "8px 30px" } }, prof && prof.name || "Shinobi"),
    el("button", { onclick: () => confirmSign() }, "Sign in blood"),
    el("div", { style: { marginTop: "8px" } }, el("a", { href: "#", style: { color: "#7a5a3a", fontSize: "12px" }, onclick: (ev) => { ev && ev.preventDefault && ev.preventDefault(); S.signFor = null; uiSign(); } }, "Not yet"))));
  d.body.appendChild(wrap);
}

/* ---------- HUD chip ---------- */
export function keyLabel(action){ try{ const k = W.SL && W.SL.settings && W.SL.settings.keys; const c = k && typeof k[action] === "string" ? k[action] : (action === "summon" ? "Comma" : "Shift+Comma"); return c ? c.replace(/Comma/, ",").replace(/^Key/, "").replace(/Shift\+/, "Shift+") : ""; }catch(e){ return ""; } }
export function chipModel(){
  const m = st(); if(!m || !m.equipped) return null;
  const id = m.equipped, R = RID[id];
  if(S.live){ const ab = canAbility(); return { id, icon: R.icon, text: R.name + " " + Math.ceil(S.live.t) + " s \u00b7 " + (ab.ok ? R.abil.name + " ready" : ab.why), live: true }; }
  const left = (m.cd.summonAt || 0) - wall();
  return { id, icon: R.icon, text: left > 0 ? R.name + " \u00b7 " + Math.ceil(left / 1000) + " s" : R.name + " ready (" + keyLabel("summon") + ")", live: false };
}
export function chipStep(){
  if(S.test) return;
  const d = DOC(); if(!d || !d.body) return;
  const M = chipModel(), blk = envBlock();
  if(!M || blk === "world" || blk === "inside" || blk === "env"){ rm("sm2Chip"); return; }
  css(); let c = byId("sm2Chip");
  if(!c){ c = el("div", { id: "sm2Chip" }); d.body.appendChild(c); }
  const sig = M.text + M.live;
  if(c.dataset && c.dataset.sig === sig) return; if(c.dataset) c.dataset.sig = sig;
  c.textContent = "";
  c.appendChild(el("span", { class: "ic" }, M.icon)); c.appendChild(el("span", null, M.text));
  c.appendChild(el("button", { onclick: () => { M.live ? ability() : summon(); } }, M.live ? "Ability" : "Summon"));
  if(M.live) c.appendChild(el("button", { onclick: () => dismiss("key") }, "\u2715"));
}

/* ---------- Summons menu ---------- */
export function statusOf(id){
  const r = rec(id), m = st();
  if(!r.disc && !r.signed) return { k: "un", t: "Undiscovered" };
  if(r.signed){ const s = [{ k: "sg", t: "Signed" }]; if(m.equipped === id) s.push({ k: "eq", t: "Equipped" }); if(S.live && S.live.id === id) s.push({ k: "lv", t: "Summoned" }); return s; }
  if(readyToSign(id)) return { k: "rd", t: "Ready to sign" };
  return { k: "ip", t: "Stage " + (r.stage + 1) + "/" + PATHS[id].stages.length };
}
function chips(id){ const s = statusOf(id); return (Array.isArray(s) ? s : [s]).map(c => el("span", { class: "sm2Chip " + c.k }, c.t)); }
export function openMenu(app, host, nav){
  if(flagOff() || !host) return false;
  css();
  try{ host.classList && host.classList.add("gm2Phase"); }catch(e){}
  host.textContent = "";
  const pan = el("div", { class: "sm2Pan" }); host.appendChild(pan);
  S.ui.host = pan; S.ui.nav = nav; S.ui.page = "list"; renderMenu();
  return true;
}
export function renderMenu(){
  const pan = S.ui.host; if(!pan) return;
  pan.textContent = "";
  const back = el("button", { class: "sm2Btn", onclick: () => { if(S.ui.page !== "list"){ S.ui.page = "list"; renderMenu(); } else { S.ui.host = null; try{ S.ui.nav && S.ui.nav("menu"); }catch(e){} } } }, "\u2190 Back");
  pan.appendChild(back);
  if(S.ui.page !== "list") return renderDetail(S.ui.page);
  const m = st();
  pan.appendChild(el("h2", null, "Summoning Contracts \u00b7 " + contractsSigned() + "/9 signed"));
  const g = el("div", { class: "sm2Grid" });
  for(const R of ROSTER){
    const r = rec(R.id), unk = !r.disc && !r.signed;
    const card = el("div", { class: "sm2Card" + (unk ? " unk" : ""), onclick: () => { S.ui.page = R.id; renderMenu(); } },
      el("span", { class: "ic" }, globalThis.__slJN ? globalThis.__slJN.ic(R, R.icon) : R.icon),
      el("div", { class: "nm", style: { color: RARITY_COLOR[R.rarity] } }, R.title || R.name),
      el("div", { class: "mu", style: { color: "#999", fontSize: "11px" } }, R.rarity + " \u00b7 " + R.elem + " \u00b7 " + R.role),
      el("div", null, chips(R.id)),
      unk ? el("div", { style: { color: "#aaa", fontSize: "11.5px", marginTop: "5px" } }, "\u201C" + PATHS[R.id].rumor + "\u201D") : null,
      !unk && !r.signed ? el("div", { style: { fontSize: "11.5px", marginTop: "4px" } }, "Fragments " + fragCount(R.id) + "/" + FRAGS_NEED) : null,
      !unk && !r.signed ? el("div", { class: "sm2Bar" }, el("i", { style: { width: fragCount(R.id) / FRAGS_NEED * 100 + "%" } })) : null,
      r.signed ? el("div", { style: { fontSize: "11.5px", marginTop: "4px" } }, "Lv " + r.lv + " \u00b7 Bond " + r.bond + " \u00b7 " + MASTERY.contract[contractRank(r)] + (masteryRank(r) ? " \u00b7 Mastery " + MASTERY.rankNames[masteryRank(r)] : "")) : null,
      m.tracked === R.id ? el("div", { style: { fontSize: "11px", color: "#8fd2a0", marginTop: "3px" } }, "\u{1F4CC} Tracked") : null);
    g.appendChild(card);
  }
  pan.appendChild(g);
  pan.appendChild(el("p", { style: { color: "#888", fontSize: "11.5px" } }, "Summon: " + keyLabel("summon") + " (press again for the ability) \u00b7 Dismiss: " + keyLabel("summonOff") + ". Rebind in Settings."));
}
export function renderDetail(id){
  const pan = S.ui.host, R = RID[id], r = rec(id), p = PATHS[id], m = st(), unk = !r.disc && !r.signed, rt = rtOf(id);
  pan.appendChild(el("h2", null, R.icon + " " + (R.title || R.name) + " ", chips(id)));
  pan.appendChild(el("div", { style: { color: "#bbb" } }, R.desc));
  pan.appendChild(el("div", { class: "sm2Sec" }, el("h3", null, "In battle"),
    el("div", { class: "sm2Row" }, el("span", null, "Role"), el("span", { class: "mu" }, R.role + ": " + R.roleText)),
    el("div", { class: "sm2Row" }, el("span", null, "Ability"), el("span", { class: "mu", title: R.abil.desc || null }, R.abil.name)),
    el("div", { class: "sm2Row" }, el("span", null, "Passive"), el("span", { class: "mu" }, R.passive)),
    el("div", { class: "sm2Row" }, el("span", null, "Chakra / cooldown / time"), el("span", { class: "mu" }, rt.cost + " / " + Math.round(rt.cd) + " s / " + Math.round(rt.dur) + " s")),
    el("div", { class: "sm2Row" }, el("span", null, "Ability chakra / cooldown"), el("span", { class: "mu" }, rt.aCost + " / " + rt.aCd + " s"))));
  if(unk){ pan.appendChild(el("div", { class: "sm2Sec" }, el("h3", null, "Rumour"), el("div", null, "\u201C" + p.rumor + "\u201D"), el("div", { class: "mu", style: { color: "#999", marginTop: "4px" } }, p.needContracts ? "Sign " + p.needContracts + " contracts before this trail opens." : "Recommended level " + p.stages[0].lv + "+."))); return; }
  // questline
  const q = el("div", { class: "sm2Sec" }, el("h3", null, p.title + (r.locs.length ? " \u00b7 " + p.place : "")));
  p.stages.forEach((sg, i) => {
    if(i < r.stage || r.signed) q.appendChild(el("div", { class: "sm2Row" }, el("span", null, "\u2713 " + sg.title), el("span", { class: "mu" }, "")));
    else if(i === r.stage) q.appendChild(el("div", { class: "sm2Row" }, el("span", null, "\u25B6 " + sg.title), el("span", { class: "mu" }, sg.text)));
    else q.appendChild(el("div", { class: "sm2Row" }, el("span", { class: "mu" }, "\u2026 ???"), el("span", null, "")));
  });
  if(readyToSign(id)) q.appendChild(el("div", { style: { color: "#ffd27a", marginTop: "5px" } }, "Ready to sign: return to the guardian."));
  pan.appendChild(q);
  // fragments
  const f = el("div", { class: "sm2Sec" }, el("h3", null, "Fragments " + fragCount(id) + "/" + FRAGS_NEED + (r.legacyScroll ? " (sealed scroll from your old save)" : "")));
  for(const fd of p.frags){ const got = hasFrag(id, fd.id); f.appendChild(el("div", { class: "sm2Row" }, el("span", null, (got ? "\u{1F4DC} " + fd.name : "\u25CB ???")), el("span", { class: "mu" }, fd.src + (got || r.signed ? "" : " \u00b7 " + fd.hint)))); }
  pan.appendChild(f);
  // locations found
  if(r.locs.length) pan.appendChild(el("div", { class: "sm2Sec" }, el("h3", null, "Places found"), r.locs.map(l => el("div", { class: "sm2Row" }, el("span", null, "\u{1F4CD} " + p.locs[l].name), el("span", { class: "mu" }, "")))));
  const btns = el("div");
  if(!r.signed) btns.appendChild(el("button", { class: "sm2Btn", disabled: m.tracked === id ? "1" : null, onclick: () => { track(id); renderMenu(); } }, m.tracked === id ? "Tracked" : "Track"));
  if(r.signed){
    btns.appendChild(el("button", { class: "sm2Btn", disabled: m.equipped === id ? "1" : null, onclick: () => { equip(id); renderMenu(); } }, m.equipped === id ? "Equipped" : "Equip"));
    const mr = masteryRank(r);
    const ms = el("div", { class: "sm2Sec" }, el("h3", null, "Mastery"),
      el("div", { class: "sm2Row" }, el("span", null, "Level " + r.lv + (r.lv >= MASTERY.maxLv ? " (max)" : "")), el("span", { class: "mu" }, r.lv >= MASTERY.maxLv ? "" : r.xp + " / " + MASTERY.xpFor(r.lv) + " xp")),
      el("div", { class: "sm2Bar" }, el("i", { style: { width: (r.lv >= MASTERY.maxLv ? 100 : r.xp / MASTERY.xpFor(r.lv) * 100) + "%" } })),
      el("div", { class: "sm2Row" }, el("span", null, "Bond " + r.bond + "/10"), el("span", { class: "mu" }, "Contract rank: " + MASTERY.contract[contractRank(r)])),
      el("div", { class: "sm2Row" }, el("span", null, "Mastery rank " + MASTERY.rankNames[mr]), el("span", { class: "mu" }, "Upgrade points: " + r.pts)));
    const up = el("div", { class: "sm2Up" });
    for(const u of upgradesOf(id)){ const own = !!r.up[u.id], c = canUpgrade(id, u.id);
      up.appendChild(el("div", { class: own ? "own" : "" }, el("div", null, u.name), own ? el("div", { style: { color: "#8fd2a0" } }, "Learned") : el("button", { class: "sm2Btn", disabled: c.ok ? null : "1", title: c.why || "", onclick: () => { buyUpgrade(id, u.id); renderMenu(); } }, c.ok ? "Learn (1 pt)" : c.why))); }
    ms.appendChild(up); pan.appendChild(ms);
  }
  pan.appendChild(btns);
}

/* ============================================================
   BOOT: frame loop, keys, hooks, teardown, test surface.
   ============================================================ */
const KEYS = { summon: "Comma", summonOff: "Shift+Comma" };
function ensureKeys(){
  try{
    const ks = W.SL && W.SL.settings && W.SL.settings.keys; if(!ks || typeof ks !== "object") return;
    for(const a in KEYS) if(!(a in ks)){ const used = Object.keys(ks).some(k => ks[k] === KEYS[a]); ks[a] = used ? "" : KEYS[a]; }
  }catch(e){}
}
function keyStep(){
  try{
    const inp = W.SL && W.SL.input; if(!inp || !inp.held) return;
    for(const a of ["summon", "summonOff"]){
      const h = !!inp.held[a];
      if(h && !S.keyHeld[a] && !(W.SL && W.SL.menuOpen) && !S.signFor){
        if(a === "summon"){ if(S.live) ability(); else summon(); }
        else dismiss("key");
      }
      S.keyHeld[a] = h;
    }
  }catch(e){}
}
function attachState(){
  const prof = profile(), g = game(), pl = g && g.player;
  if(prof !== S.prof){ resetTransient(); if(S.live) dismiss("silent"); dropAllSites(); clearTracker(); S.prof = prof; if(prof){ migrate(prof); writeBack(prof); } }
  if(g !== S.game){ resetTransient(); if(S.live) dismiss("silent"); dropAllSites(); remoteClear(); NS.wrapped = null; S.game = g; }
  if(pl !== S.player){ S.player = pl; }
}
function teardown(){
  if(S.live) dismiss("silent"); resetTransient(); dropAllSites(); for(const id of IDS) dropGeo(id); clearTracker(); remoteClear();
  try{ const d = typeof document !== "undefined" ? document : null; if(d && d.getElementById){ for(const id of ["sm2Chip", "sm2Dlg", "sm2Sign", "sm2Trk"]){ const e = d.getElementById(id); e && e.parentNode && e.parentNode.removeChild(e); } } }catch(e){}
}
let _trkT = 0, _off = false;
export function tickBody(t){
  const dt = Math.min(.05, (t - S.lastT) / 1000 || .016); S.lastT = t; S.frame++;
  if(flagOff()){ S.off = true; if(!_off){ _off = true; teardown(); } return; }
  _off = false; S.off = false;
  const SL = W.SL;
  if(!SL || !SL.playing || !profile()){ if(S.live || S.run || NS.remote.size) teardown(); return; }
  attachState();
  const blk = envBlock(), g = game(), pl = g && g.player;
  NS.away = blk === "world" || blk === "inside" || blk === "env";
  if(blk === "env" || !pl) return;
  if(blk === "world" || blk === "inside"){ remoteClear(); if(S.live) dismiss("silent"); if(S.run) failRun("You left."); despawnFoes(); dropAllSites(); clearTracker(); chipStep(); return; }
  if(S.frame % 15 === 1) siteStep(pl);
  if(blk !== "busy") objStep(dt, pl, blk);
  liveStep(dt, pl, blk);
  try{ remoteStep(dt, pl); }catch(e){ if(!S.err++) console.warn("summon2 net", e); }
  killStep(g);
  if(blk !== "busy") keyStep();
  if(t - _trkT > CFG.trackerMs){ _trkT = t; trackerStep(pl); chipStep(); }
  if(S.dirty && wall() - S.lastSave > CFG.saveDebounceMs) save(true);
}
function tick(t){
  try{ tickBody(t); }catch(e){ if(!S.err++) console.warn("summon2 tick", e); }
  if(S.attached) raf(tick);
}
export const api = {
  VERSION, ROSTER, PATHS, state: () => st(), summon, dismiss, ability, sign, equip, track, openMenu, trackerModel: () => trackerModel(game() && game().player),
  netInfo,
  get live(){ return S.live ? { id: S.live.id, t: S.live.t } : null }
};
function hooks(){
  try{
    W.__SLsm2ix = (pl) => { try{ return ixHook(pl); }catch(e){ return null; } };
    W.__SLsm2stat = (r, p) => { try{ statHook(r, p); }catch(e){} };
    W.__SLsm2floor = (pos, gr) => { try{ return floorHook(pos, gr); }catch(e){ return gr; } };
    W.__SLsm2open = (app, host, nav) => { try{ return openMenu(app, host, nav); }catch(e){ console.warn("summon2 menu", e); return false; } };
    addQuiet(quietZones());
    if(W.SL) W.SL.summon2 = api;
  }catch(e){}
}
function attach(){
  const g = game();
  if(g && g.scene && W.SL && W.SL.playing && !S.attached){ S.attached = true; addQuiet(quietZones()); S.lastT = now(); ensureKeys(); raf(tick); return; }
  S.timer = setTimeout(attach, 1000);
}
export function boot(){
  if(S.booted || flagOff()) return;
  try{
    S.booted = true; hooks(); css();
    if(W.addEventListener) W.addEventListener("pagehide", () => { try{ if(S.dirty) save(true); }catch(e){} });
    attach();
  }catch(e){ console.warn("summon2 boot", e); }
}
export const __test = {
  S, CFG, ROSTER, RID, PATHS, FRAG_INDEX, MASTERY, upgradesOf, migrate, st, rec, writeBack, grantFrag, hasFrag, fragCount, fragsOk, openObjs, nextObj, objLive, completeObj, advance,
  learnLoc, discover, sign, readyToSign, gateOf, contractsSigned, addXp, addBond, masteryRank, contractRank, canUpgrade, buyUpgrade, equip, track, rtOf,
  siteGeo, ensureGeo, geoFor, floorHook, pointY, siteStep, buildSite, dropAllSites, npcPos,
  dialog, dlgNext, dlgClose, interactables, nearestInteract, ixHook, chainPress, orderPress, objStep, runStep, beginRun, failRun, runInfo, ptOf, spawnFoe, despawnFoes, TELES,
  stormActive, ringBell, STORM, openSign, confirmSign, resetTransient,
  canSummon, summon, dismiss, canAbility, ability, liveStep, killStep, passiveOf, statHook, baseDmg,
  notify, trackerModel, targetKnown, statusOf, openMenu, renderMenu, chipModel, keyLabel,
  tick: tickBody, hooks, ensureKeys, keyStep, teardown, quietZones, sigOf,
  NS, NET, smState, parseSm, netWrap, remoteStep, remoteClear, netInfo, poseBeast, beastScale, netAct, smTx, smRx, feed,
  set test(v){ S.test = !!v; }, get test(){ return S.test; }
};
