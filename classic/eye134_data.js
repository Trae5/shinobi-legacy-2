/* eye134_data.js (up134): data for the Scarlet Mirror Eye bloodline overhaul.
   Pure data, no DOM. Sets window.__SL134data. Every player-facing name lives in NAMES (one place);
   up134/NAMES.md lists each one next to the reference it replaces. */
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : globalThis;

  /* ---------- the ONE names config. ref = what it stands in for (never shown to players). ---------- */
  var NAMES = {
    clan:     { ref: "Uchiha", name: "Hiiro", desc: "The scarlet-eyed clan whose eyes mirror and break the world." },
    eye:      { ref: "Sharingan", name: "Scarlet Mirror Eye", short: "Mirror Eye", desc: "A crimson eye that reads motion and mirrors technique." },
    ms:       { ref: "Mangekyo Sharingan", name: "Shattered Mirror Eye", short: "Shattered Eye", desc: "The mirror breaks under grief; each shard is a power." },
    ems:      { ref: "Eternal Mangekyo Sharingan", name: "Undying Mirror Eye", short: "Undying Eye", desc: "The shards fused again. It no longer darkens." },
    rinne:    { ref: "Rinne Sharingan", name: "Abyss Mirror Eye", short: "Abyss Eye", desc: "A ringed mirror eye of the old moon legends." },
    sus:      { ref: "Susanoo", name: "Spirit Colossus", desc: "A titan of chakra that forms around the user, bone first." },
    ash:      { ref: "Amaterasu", name: "Ashfire", desc: "Black-violet flame that clings until it burns out." },
    ashforge: { ref: "Enton (Amaterasu shaping)", name: "Ashfire Forge", desc: "Shapes Ashfire into walls and blades." },
    dream:    { ref: "Tsukuyomi", name: "Mirror Dream", desc: "Traps a mind in a dream that lasts a heartbeat outside." },
    hollow:   { ref: "Kamui", name: "Hollow Step", desc: "Slips the body through a fold in space." },
    decree:   { ref: "Kotoamatsukami", name: "Silent Decree", desc: "Writes one command into a mind." },
    colossus: { ref: "Susanoo (eye family)", name: "Warden Crest", desc: "The eye that calls the Spirit Colossus." },
    wayfarer: { ref: "Custom / original", name: "Wayfarer's Vow", desc: "A pattern born from the player's own path. Unique per save." },
    strain:   { ref: "Eye strain", name: "Ocular Strain", desc: "Every eye technique heats the eyes. Rest to recover." }
  };
  var STAGE_NAMES = { t1: "First Facet", t2: "Twin Facet", t3: "Triple Facet", ms: NAMES.ms.name, ems: NAMES.ems.name };
  /* where the game's own tables get their player-facing names (applied at runtime, game.js strings untouched) */
  var GAME_RENAME = {
    pt: { sharingan: { name: NAMES.eye.name, desc: "Reads motion and mirrors technique. Grows from the First to the Triple Facet." },
          mangekyo: { name: NAMES.ms.name, desc: "Awakened through loss. Each eye carries its own power. Unlocks " + NAMES.ash.name + "." },
          eternal: { name: NAMES.ems.name, desc: "Two shattered eyes fused. Stronger, steadier, never darkens. Unlocks " + NAMES.ashforge.name + "." },
          rinnesharingan: { name: NAMES.rinne.name, desc: "A ringed mirror eye of the old moon legends." } },
    sa: { sh2: NAMES.eye.short + " · Twin Facet", sh3: NAMES.eye.short + " · Triple Facet", ms: NAMES.ms.name + " awakening", ems: NAMES.ems.name + " evolution" },
    jutsu: { amaterasu: { name: NAMES.ash.name, desc: NAMES.ms.short + " technique: " + NAMES.ash.desc },
             enton: { name: NAMES.ashforge.name, desc: NAMES.ems.short + " technique: " + NAMES.ashforge.desc },
             tsukuyomi: { name: NAMES.dream.name, desc: "Mirage Art: " + NAMES.dream.desc },
             kamui: { name: NAMES.hollow.name, desc: "Space technique: " + NAMES.hollow.desc },
             kotoamatsukami: { name: NAMES.decree.name, desc: "Mirage Art: " + NAMES.decree.desc },
             susanoo: { name: NAMES.sus.name } },
    clan: { uchiha: { name: NAMES.clan.name, abilities: NAMES.eye.short + ", Fire Release, Mirage Arts, Mirror Copy" } }
  };
  /* the "fx" line on the game's own evolution rows (same rewards, original words) */
  var EVO_FX = { sh2: "A second facet: more crit, longer evade slow-motion.", sh3: "Three facets: unlocks Mirage Arts.",
    ms: "The mirror shatters into a new pattern. Unlocks " + NAMES.ash.name + ".", ems: "The shattered eyes fuse and never dim. Unlocks " + NAMES.ashforge.name + "." };
  /* words that must never reach a player (tests scan every string this module shows) */
  var BANNED = ["sharingan", "mangekyo", "rinnegan", "rinne sharingan", "susanoo", "amaterasu", "tsukuyomi", "kamui", "kotoamatsukami", "izanagi", "izanami", "uchiha", "kagutsuchi", "enton"];

  /* ---------- the evolution path. eye/st = the game's own save (profile.powers.eyes), never replaced ---------- */
  var STAGES = [
    { id: "t1", n: 1, eye: "sharingan", st: 1, evo: null, label: STAGE_NAMES.t1, desc: "The first facet. Movement slows in your sight.", passives: ["read"] },
    { id: "t2", n: 2, eye: "sharingan", st: 2, evo: "sh2", label: STAGE_NAMES.t2, desc: "Two facets. You see a strike before it lands.", passives: ["read", "foresight"] },
    { id: "t3", n: 3, eye: "sharingan", st: 3, evo: "sh3", label: STAGE_NAMES.t3, desc: "Three facets. Mirage Arts and perfect reading.", passives: ["read", "foresight", "mirror"] },
    { id: "ms", n: 4, eye: "mangekyo", st: 1, evo: "ms", label: STAGE_NAMES.ms, desc: "Each eye awakens its own power. Strain bites harder.", passives: ["read", "foresight", "mirror", "shard"] },
    { id: "ems", n: 5, eye: "eternal", st: 1, evo: "ems", label: STAGE_NAMES.ems, desc: "The fused eye. Five eternal passives and its own mastery tree.", passives: ["read", "foresight", "mirror", "shard", "eVision", "eChakra", "eFocus", "eMastery", "eSync"] }
  ];
  /* extra requirements up134 adds on top of the game's own (sa) rows. Existing unlocks are never taken away. */
  var EXTRA_REQ = {
    sh2: [{ k: "m1", n: 40, txt: "First Facet mastery 40 (fight with the eye active)" }, { k: "k1", n: 15, txt: "Challenge: defeat 15 foes with the First Facet active" }],
    sh3: [{ k: "m2", n: 80, txt: "Twin Facet mastery 80" }, { k: "b2", n: 1, txt: "Final objective: beat a boss with the Twin Facet active" }],
    ms: [{ k: "m3", n: 120, txt: "Triple Facet mastery 120" }],
    ems: [{ k: "msm", n: 150, txt: "Both shattered eyes at mastery 150" }, { k: "mat", n: 5, txt: "Echo Shards 5 (bosses beaten with the " + NAMES.ms.short + ")" },
          { k: "rite", n: 1, txt: "Eternal rite: push strain past 80, then rest to 0" }]
  };
  var MAT = { id: "echo", name: "Echo Shard", desc: "A sliver of a broken mirror. Drops from bosses beaten with the " + NAMES.ms.short + " active.", perBoss: 1, cap: 99 };

  /* ---------- passives (no hidden stats: each line says exactly what it does) ---------- */
  var PASSIVES = {
    read:      { name: "Motion Reading", desc: "While the eye is active, 2% of the hits you land strike again for +50% (a critical read).", stage: "t1" },
    foresight: { name: "Foresight", desc: "Longer dodge window and evade slow-motion (the eye's own per-facet bonus).", stage: "t2" },
    mirror:    { name: "Mirror Technique", desc: "Unlocks Mirage Arts (the Triple Facet reward) and the red battle aura.", stage: "t3" },
    shard:     { name: "Shard Pair", desc: "Left and right eye each carry their own ability, cooldown and mastery.", stage: "ms" },
    eVision:   { name: "Eternal Vision", desc: "No blindness: eye-ability strain x0.6.", stage: "ems" },
    eChakra:   { name: "Chakra Efficiency", desc: "Eye techniques cost 15% less chakra.", stage: "ems" },
    eFocus:    { name: "Perfect Focus", desc: "Eye-ability cooldowns 10% shorter.", stage: "ems" },
    eMastery:  { name: "Eternal Mastery", desc: "Eye mastery grows 50% faster.", stage: "ems" },
    eSync:     { name: NAMES.sus.name + " Synchronization", desc: "While the " + NAMES.sus.name + " is up, 10% of the chakra it drains is refunded.", stage: "ems" }
  };

  /* ---------- MS / EMS families. pattern = procedural design id in eye134.js (original shapes) ---------- */
  var FAMILIES = [
    { id: "ash", name: NAMES.ash.name, color: "#ff3a2a", glow: "#ff6a3d", L: "ash_l", R: "ash_r", ems: true },
    { id: "dream", name: NAMES.dream.name, color: "#e0142e", glow: "#ff4d8a", L: "dream_l", R: "dream_r", ems: true },
    { id: "hollow", name: NAMES.hollow.name, color: "#d8102a", glow: "#b06bff", L: "hollow_l", R: "hollow_r", ems: true },
    { id: "decree", name: NAMES.decree.name, color: "#e81830", glow: "#ffd25a", L: "decree_l", R: "decree_r", ems: true },
    { id: "colossus", name: NAMES.colossus.name, color: "#d4121e", glow: "#ff5a3a", L: "col_l", R: "col_r", ems: true },
    { id: "wayfarer", name: NAMES.wayfarer.name, color: "#e41626", glow: "#ff8a5a", L: "way_l", R: "way_r", ems: true }
  ];
  /* the preview's 3rd row (same five as Ricky's reference; the dream family still evolves in game) */
  var PREVIEW_EMS = ["ash", "hollow", "decree", "colossus", "wayfarer"];

  /* ---------- dual-eye abilities (spec section 10 fields) ----------
     kind: burn | dream | phase | decree | guard | vow   cost = chakra   cd = seconds   strain = ocular strain per cast
     mreq = mastery on that eye needed to cast; lv = upgrade levels (mastery thresholds); per level +dmg / -cd  */
  function ab(id, fam, side, name, desc, kind, o) {
    return Object.assign({ id: id, fam: fam, side: side, name: name, desc: desc, kind: kind, stage: "ms", cost: 40, cd: 14, strain: 9, mreq: 0,
      dmg: 0, dur: 0, range: 16, vfx: kind, sfx: "eye_" + kind, server: true, gcd: 1.2,
      counter: "", controls: { pc: side === "L" ? "Semicolon (;)" : "Quote (')", touch: side === "L" ? "Left eye button" : "Right eye button" },
      lv: [0, 100, 250, 500, 1000], per: { dmg: .08, cd: .04 } }, o || {});
  }
  var ABILITIES = [
    ab("ash_l", "ash", "L", "Ashfire Gaze", "Sets the target ablaze. Burns for 5 s.", "burn", { cost: 45, cd: 12, strain: 10, dmg: 18, dur: 5, counter: "Break line of sight or dash out; water jutsu ends it." }),
    ab("ash_r", "ash", "R", NAMES.ashforge.name, "Shapes the flame into a burst that hits every foe near the target.", "burn", { cost: 55, cd: 18, strain: 12, dmg: 26, dur: 3, range: 14, aoe: 5, counter: "Spread out; it only burns near the target." }),
    ab("dream_l", "dream", "L", "Mirror Dream", "Traps the target's mind: stunned 2.5 s, then a mind strike.", "dream", { cost: 50, cd: 20, strain: 14, dmg: 30, dur: 2.5, counter: "Look away (turn the camera) or have an ally hit you awake." }),
    ab("dream_r", "dream", "R", "Dream Echo", "Short dream on everyone near you: stunned 1 s.", "dream", { cost: 40, cd: 16, strain: 10, dmg: 8, dur: 1, range: 8, aoe: 8, counter: "Stay out of close range." }),
    ab("hollow_l", "hollow", "L", "Hollow Step", "Your body folds away: untouchable for 1.2 s.", "phase", { cost: 35, cd: 14, strain: 9, dur: 1.2, counter: "Wait it out; it can't attack while folded." }),
    ab("hollow_r", "hollow", "R", "Hollow Pull", "Folds space around the target: heavy hit and a pull toward you.", "phase", { cost: 45, cd: 16, strain: 11, dmg: 24, dur: 0, pull: 1, counter: "Block on the pull; keep distance." }),
    ab("decree_l", "decree", "L", "Silent Decree", "One command: the target freezes (4 s on NPCs, 1.2 s on players).", "decree", { cost: 60, cd: 30, strain: 16, dur: 4, pvpDur: 1.2, counter: "Allies can break it with a hit. Bosses resist (half time)." }),
    ab("decree_r", "decree", "R", "Echo Decree", "A softer command on nearby foes: frozen for 2 s.", "decree", { cost: 40, cd: 18, strain: 10, dur: 2, range: 10, aoe: 10, counter: "Wait 2 s before attacking." }),
    ab("col_l", "colossus", "L", "Spirit Arm", "The first flicker of the " + NAMES.sus.name + ": a guarding arm makes you untouchable for 3 s.", "guard", { cost: 40, cd: 16, strain: 10, dur: 3, counter: "Grab or wait; it can't move fast." }),
    ab("col_r", "colossus", "R", "Warden Fist", "A colossus fist slams the target.", "burn", { cost: 50, cd: 15, strain: 11, dmg: 34, dur: 0, counter: "Dodge sideways when the arm rises." }),
    ab("way_l", "wayfarer", "L", "Wayfarer's Mark", "Marks the target: damage it takes is raised 15% for 6 s.", "vow", { cost: 35, cd: 18, strain: 8, dur: 6, counter: "Break line of sight to clear the mark." }),
    ab("way_r", "wayfarer", "R", "Wayfarer's Oath", "Restores 25% chakra and clears some strain. Long cooldown.", "vow", { cost: 0, cd: 45, strain: 0, dur: 0, heal: .25, counter: "None; it's a self buff." })
  ];
  var ABILITY_LIMITS = { gcd: 1.2, maxPerMin: 18, minCd: 4 };

  /* ---------- mastery ---------- */
  var MASTERY = { perCast: 10, perEyeXp: .1, cap: 2000, levels: [0, 100, 250, 500, 1000], seedFromXp: .1, seedCap: 300 };
  var EMS_TREE = [
    { id: "e1", name: "Fused Sight", need: 0, desc: "Swap which eye carries which ability (Abilities tab)." },
    { id: "e2", name: "Ember Memory", need: 200, desc: "Burn and flame abilities last 1 s longer." },
    { id: "e3", name: "Still Mind", need: 400, desc: "Strain from eye abilities -10% (stacks with Eternal Vision)." },
    { id: "e4", name: "Twin Reflex", need: 700, desc: "After one eye's ability, the other eye's cooldown ticks 20% faster for 3 s." },
    { id: "e5", name: "Colossus Bond", need: 1000, desc: "Guard and phase abilities last 0.5 s longer." },
    { id: "e6", name: "Undying Gaze", need: 1500, desc: "Awakening animation gains the eternal halo." }
  ];

  /* ---------- Spirit Colossus stages: READ-ONLY view of the existing colossus save (profile.sus2.u 0-5); up134 never grants a stage ---------- */
  var SUS_STAGES = [
    { id: "initial", u: 0, name: "Initial Manifestation", req: "ms", desc: "A flickering arm (the Spirit Arm ability). Needs the " + NAMES.ms.short + "." },
    { id: "ribcage", u: 1, name: "Ribcage", req: "ems", desc: "Bone cage around you. Needs the " + NAMES.ems.short + " (existing rule)." },
    { id: "skeletal", u: 2, name: "Skeletal", req: "ems", desc: "Full skeleton with arms." },
    { id: "armored", u: 3, name: "Armored", req: "ems", desc: "Armor plates and a blade." },
    { id: "complete", u: 4, name: "Complete", req: "ems", desc: "The full warrior." },
    { id: "perfected", u: 5, name: "Perfected", req: "ems", desc: "The towering sovereign form." }
  ];

  /* ---------- NPC reactions per stage (picked at random, at most once per NPC per 90 s, max 1 every 20 s) ---------- */
  var NPC_LINES = {
    t1: ["Your eyes just flashed red. Was that real?", "Huh, a red eye. Don't stare at me like that."],
    t2: ["Two commas... the old stories were true.", "Careful with those eyes, kid."],
    t3: ["Three commas. Even the jonin will be watching you now.", "I feel like you can see what I'll say before I say it."],
    ms: ["That pattern... something broke in you, didn't it?", "Those eyes are not a child's eyes anymore."],
    ems: ["Undying eyes. I never thought I'd see them.", "The legends said the shattered mirror could heal. You're proof."]
  };
  var NPC_RULES = { radius: 6, perNpc: 90, global: 20 };

  /* ---------- cosmetics: shop items, NO stats ever (tests check every entry) ---------- */
  var COSMETICS = [
    { id: "glow_ember", slot: "glow", name: "Ember Glow", price: 1500, color: "#ff6a3d", desc: "A warm orange glow around the iris." },
    { id: "glow_violet", slot: "glow", name: "Violet Glow", price: 2500, color: "#b06bff", desc: "A cold violet glow." },
    { id: "glow_gold", slot: "glow", name: "Dawn Gold Glow", price: 4000, color: "#ffd25a", desc: "A pale gold glow." },
    { id: "trail_ink", slot: "trail", name: "Ink Trail", price: 2000, color: "#111111", desc: "Ink-dark sparks when you use an eye ability." },
    { id: "trail_petal", slot: "trail", name: "Ash Petal Trail", price: 3000, color: "#ff3a5a", desc: "Rose-red sparks when you use an eye ability." },
    { id: "aw_ripple", slot: "awaken", name: "Ripple Awakening", price: 3500, color: "#ff2a2a", desc: "Awakening plays as a ring of ripples." },
    { id: "aw_shatter", slot: "awaken", name: "Shatter Awakening", price: 5000, color: "#ffffff", desc: "Awakening plays as breaking glass." },
    { id: "frame_crimson", slot: "frame", name: "Crimson Frame", price: 1200, color: "#c4000c", desc: "A red frame for your profile showcase." }
  ];

  /* ---------- visual quality tiers (Effects setting) ---------- */
  var FX = {
    low:    { id: "low", name: "Low", particles: 0, rings: 1, streaks: 24, glow: 0, maxLive: 2, awaken: .6 },
    medium: { id: "medium", name: "Medium", particles: 10, rings: 2, streaks: 48, glow: 1, maxLive: 4, awaken: 1 },
    high:   { id: "high", name: "High", particles: 24, rings: 3, streaks: 72, glow: 1, maxLive: 6, awaken: 1.4 },
    ultra:  { id: "ultra", name: "Ultra", particles: 48, rings: 4, streaks: 96, glow: 2, maxLive: 8, awaken: 1.8 }
  };
  var FX_ORDER = ["low", "medium", "high", "ultra"];

  var TABS = [["overview", "Overview"], ["evolution", "Evolution"], ["abilities", "Abilities"], ["passives", "Passives"], ["mastery", "Mastery"], ["colossus", NAMES.sus.name], ["cosmetics", "Cosmetics"]];

  W.__SL134data = { VER: "up134", NAMES: NAMES, STAGE_NAMES: STAGE_NAMES, GAME_RENAME: GAME_RENAME, EVO_FX: EVO_FX, BANNED: BANNED, STAGES: STAGES, EXTRA_REQ: EXTRA_REQ, MAT: MAT,
    PASSIVES: PASSIVES, FAMILIES: FAMILIES, PREVIEW_EMS: PREVIEW_EMS, ABILITIES: ABILITIES, ABILITY_LIMITS: ABILITY_LIMITS, MASTERY: MASTERY, EMS_TREE: EMS_TREE,
    SUS_STAGES: SUS_STAGES, NPC_LINES: NPC_LINES, NPC_RULES: NPC_RULES, COSMETICS: COSMETICS, FX: FX, FX_ORDER: FX_ORDER, TABS: TABS };
})();
