/* sl2eye271_data.js - SL2 m271: Mirror Eye progression (data only, no DOM, no timers). Sets SL2Eye271Data.
   UPGRADES the up134 Scarlet Mirror Eye line (eye134_data.js). Every player-facing word lives here, all original.
   The save keys stay what the game already uses (clan "uchiha", profile.powers.eyes.sharingan/mangekyo/eternal);
   they are never shown. BANNED lists words that must never reach a player; the tests scan every string below.
   Balance numbers: cd/dur in seconds, cost in chakra points (scaled by maxChakra/100 at runtime, so it fits every level),
   drain in % of max chakra per second. pvp = multiplier on control durations against players. */
(function (G) {
  "use strict";
  if (G.SL2Eye271Data) return;

  /* ---------- names (reuse up134 names; new originals where the old ones used canon words) ---------- */
  var NAMES = {
    clan: "Hiiro",                       // up134 name for the save key "uchiha"
    eye: "Scarlet Mirror Eye", eyeShort: "Mirror Eye",
    s1: "First Facet", s2: "Twin Facet", s3: "Triple Facet",   // replaces up134's stage labels (they used a canon word)
    aw: "Shattered Mirror Eye", awShort: "Shattered Eye",      // up134 awakened form
    et: "Undying Mirror Eye", etShort: "Undying Eye",          // up134 eternal form
    guard: "Spirit Colossus",                                  // up134 guardian form (unchanged here)
    illusion: "Mirage Art", illusions: "Mirage Arts",          // replaces the canon word for illusion techniques
    copy: "Mirror Copy", strain: "Ocular Strain", xp: "Eye XP", tab: "Mirror Eye"
  };
  var BANNED = ["sharingan", "uchiha", "tomoe", "mangekyo", "mangekyou", "eternal mangekyo", "genjutsu", "amaterasu", "tsukuyomi",
    "susanoo", "susano'o", "tailed beast", "kamui", "kotoamatsukami", "izanagi", "izanami", "rinnegan", "kagutsuchi", "enton", "itachi",
    "sasuke", "madara", "obito", "shisui", "naruto", "konoha", "jinchuriki", "bijuu", "kyuubi"];

  /* ---------- stages. game = the game's own save (profile.powers.eyes[eye] >= st) ---------- */
  var STAGES = [
    { id: "s1", n: 1, name: NAMES.s1, game: { eye: "sharingan", st: 1 }, art: "facet1", drain: .55, maxOn: 90, slots: 0,
      desc: "One shard of light turns in the iris. Motion slows in your sight.", quest: "q1" },
    { id: "s2", n: 2, name: NAMES.s2, game: { eye: "sharingan", st: 2 }, art: "facet2", drain: .7, maxOn: 90, slots: 1,
      desc: "Two shards. You see a strike before it lands and can mirror simple techniques.", quest: "q2" },
    { id: "s3", n: 3, name: NAMES.s3, game: { eye: "sharingan", st: 3 }, art: "facet3", drain: .85, maxOn: 80, slots: 2,
      desc: "Three shards lock into a ring. Mirage Arts open to you.", quest: "q3" },
    { id: "aw", n: 4, name: NAMES.aw, game: { eye: "mangekyo", st: 1 }, art: "shatter", drain: 2.2, drainRamp: .04, maxOn: 45, slots: 2,
      desc: "The mirror breaks. Each eye carries its own shard power, and the strain bites hard.", quest: "q4" },
    { id: "et", n: 5, name: NAMES.et, game: { eye: "eternal", st: 1 }, art: "undying", drain: 1.2, drainRamp: .015, maxOn: 120, slots: 3, strainMul: .55,
      desc: "The shards fuse and never darken. Steadier, cheaper, and the strain stays low.", quest: "q5" }
  ];
  var ACT = { fadeIn: .35, fadeOut: .25, minChakraPct: 8, cooldownAfterMax: 10, reToggleGap: .6, strainPerSec: { s1: .4, s2: .5, s3: .7, aw: 1.8, et: .8 },
    strainRecover: 6, strainBlind: 100, blindT: 4 };

  /* ---------- quest chains (shown in the Quest Journal under Clan Quests and in the Mirror Eye tab) ----------
     step kinds: kill (with eye on), bosskill (eye on), parry, dodge, copy, illusion, break, eyexp, mastery (of a stage),
     train (training challenge score), lore (lore items found), level, strainrite, talk (npc), trial (timed trial win) */
  var QUESTS = {
    q1: { id: "q1", stage: "s1", name: "The First Glint", rank: "C", minLevel: 6, desc: "Old Hiiro records say the eye wakes when a life is truly on the line. Prove it.",
      steps: [{ k: "talk", id: "elder_hiiro", n: 1, txt: "Speak with Elder Akane Hiiro at the clan shrine" },
              { k: "kill", n: 12, txt: "Defeat 12 foes in close combat" },
              { k: "dodge", n: 5, txt: "Dodge 5 attacks at the last moment" },
              { k: "trial", id: "glint_trial", n: 1, txt: "Survive the Glint Trial (60 s, no healing)" }],
      reward: { xp: 400, ryo: 300, eyexp: 0 } },
    q2: { id: "q2", stage: "s2", name: "Two Shards of Sight", rank: "B", minLevel: 12, needStage: "s1", desc: "A second shard only forms in an eye that has fought with it open.",
      steps: [{ k: "eyexp", n: 600, txt: "Earn 600 Eye XP with the Mirror Eye active" },
              { k: "mastery", id: "s1", n: 250, txt: "First Facet mastery 250" },
              { k: "kill", n: 25, eye: 1, txt: "Defeat 25 foes with the eye active" },
              { k: "train", id: "reading_drill", n: 80, txt: "Training challenge: Reading Drill, score 80+" }],
      reward: { xp: 900, ryo: 600 } },
    q3: { id: "q3", stage: "s3", name: "The Third Shard", rank: "A", minLevel: 20, needStage: "s2", desc: "The ring closes only after the eye has turned a fight around on its own.",
      steps: [{ k: "trial", id: "mirror_trial", n: 1, txt: "Win the Mirror Trial against the shrine warden" },
              { k: "mastery", id: "s2", n: 600, txt: "Twin Facet mastery 600" },
              { k: "parry", n: 20, txt: "Land 20 Mirror Parries" },
              { k: "copy", n: 3, txt: "Mirror 3 different techniques" },
              { k: "bosskill", n: 1, eye: 1, txt: "Defeat a boss with the eye active" }],
      reward: { xp: 1600, ryo: 1200 } },
    q4: { id: "q4", stage: "aw", name: "What the Mirror Kept", rank: "S", minLevel: 30, needStage: "s3", hard: true,
      desc: "The mirror only breaks under a weight it cannot hold. A hard road with no shortcuts.",
      steps: [{ k: "mastery", id: "s3", n: 1200, txt: "Triple Facet mastery 1200" },
              { k: "illusion", n: 30, txt: "Land 30 Mirage Arts" },
              { k: "break", n: 10, txt: "Break 10 Mirage Arts cast on you (or on an ally)" },
              { k: "lore", id: "fallen_mirror", n: 3, txt: "Recover 3 pages of the Fallen Mirror journal" },
              { k: "bosskill", n: 3, eye: 1, txt: "Defeat 3 bosses with the eye active" },
              { k: "trial", id: "shatter_trial", n: 1, txt: "Endure the Shattering: hold the eye open through the trial" }],
      reward: { xp: 4000, ryo: 3000 } },
    q5: { id: "q5", stage: "et", name: "The Undying Vow", rank: "S", minLevel: 45, needStage: "aw", hard: true, rare: true, lore: true,
      desc: "Few in the clan's history have fused the broken mirror. The tablets say how; the cost is the hard part.",
      steps: [{ k: "lore", id: "mirror_tablet", n: 5, txt: "Lore gate: read all 5 Mirror Tablets across the five nations" },
              { k: "mastery", id: "aw", n: 1500, txt: "Both shard abilities at mastery 1500" },
              { k: "echo", n: 8, txt: "Echo Shards 8 (bosses beaten with the Shattered Eye)" },
              { k: "strainrite", n: 1, txt: "Strain rite: push strain past 90, then rest to 0 without the eye failing" },
              { k: "trial", id: "fusion_trial", n: 1, txt: "Pass the Fusion Trial at the Mirror Lake" }],
      reward: { xp: 8000, ryo: 6000 } }
  };
  var TRAIN = { reading_drill: { name: "Reading Drill", desc: "Twenty telegraphed strikes; score = correct dodges and parries x5.", max: 100 },
    glint_trial: { name: "Glint Trial", t: 60 }, mirror_trial: { name: "Mirror Trial" }, shatter_trial: { name: "The Shattering" }, fusion_trial: { name: "Fusion Trial" } };
  var EYE_XP = { perKill: 6, perBoss: 60, perParry: 8, perDodge: 4, perCopy: 15, perIllusion: 10, perBreak: 10, perSecOn: .5, capPerMin: 240 };
  var MASTERY = { perUse: 6, perSecOn: .4, perKill: 4, cap: 2000, levels: [0, 100, 300, 600, 1000, 1500], perLevel: { cd: .03, cost: .02, dur: .03 } };

  /* ---------- abilities. kind: passive (always on while the eye is) | active (key) | react (timed input) ----------
     key: which existing control uses it (no new required keys): block (tap), dodge, eyec1..eyec4 (the game's eye-copy
     keys, renamed "Mirror copy 1-4"), illusion/aw keys use the up134 eye ability keys ; and ' (touch: eye buttons). */
  var ABILITIES = [
    { id: "s1_path", stage: "s1", kind: "passive", name: "Trace Sight", desc: "Every 2.5 s, the nearest foe's next 0.6 s of movement shows as a faint red trail.", every: 2.5, dur: .6, range: 22 },
    { id: "s1_read", stage: "s1", kind: "passive", name: "Strike Reading", desc: "Foes within 12 m flash a white edge the moment they start an attack.", range: 12 },
    { id: "s1_counter", stage: "s1", kind: "passive", name: "Counter Glint", desc: "After a block or dodge, your counter window is 0.08 s longer and the counter deals +8% damage.", win: .08, dmg: .08, pvp: .5 },
    { id: "s1_track", stage: "s1", kind: "passive", name: "Focus Lock", desc: "Target lock reaches 25% farther and holds through short breaks in sight (1 s).", range: .25, hold: 1 },
    { id: "s2_parry", stage: "s2", kind: "react", key: "block", name: "Mirror Parry", desc: "Tap block 0.15 s before a hit lands: no damage, the attacker staggers (0.6 s; 0.3 s on players).",
      win: .15, cd: 4, cost: 6, stagger: .6, pvp: .5, counter: "Feint, or vary your timing; a missed parry leaves a 0.4 s opening." , missLock: .4 },
    { id: "s2_dodge", stage: "s2", kind: "react", key: "dodge", name: "Glass Step", desc: "A dodge started within 0.2 s of a hit gets 40% longer evade time and leaves an afterimage.",
      win: .2, cd: 3, cost: 5, iframeMul: 1.4, pvp: .75, counter: "Delay your strike until the dodge ends." },
    { id: "s2_copy", stage: "s2", kind: "active", key: "eyec", name: NAMES.copy, desc: "Mirror a standard elemental or basic projectile technique a foe uses on you or near you (within 15 m, last 6 s). It goes into a mirror slot and uses its normal cooldown and chakra.",
      range: 15, memory: 6, cd: 2, cost: 10, counter: "Use clan, bloodline or signature techniques; they can never be mirrored." },
    { id: "s2_read", stage: "s2", kind: "passive", name: "Deep Reading", desc: "Shows each nearby foe's combo count and the side its next strike comes from; heavy strikes telegraph 0.12 s earlier.", lead: .12, range: 14 },
    { id: "s3_snare", stage: "s3", kind: "active", key: "eyeL", illusion: true, name: "Mirage Snare", desc: "The target's steps drift: 40% slower and turning is sluggish for 1.6 s (1.0 s on players). They can still attack, block and dodge.",
      cd: 14, cost: 28, dur: 1.6, pvp: .62, range: 14, slow: .4, counter: "Break it (Mirage Break), take any hit, or an ally's hit wakes you." },
    { id: "s3_veil", stage: "s3", kind: "active", key: "eyeR", illusion: true, name: "Mirror Veil", desc: "The target loses its lock on you for 2 s (1.2 s on players). A red ripple shows on both of you.",
      cd: 16, cost: 30, dur: 2, pvp: .6, range: 16, counter: "Watch for the ripple; re-target by hand or break it." },
    { id: "s3_echo", stage: "s3", kind: "active", key: "eyeL2", illusion: true, name: "Echo Phantom", desc: "An afterimage of you holds a foe's attention for 2.4 s (bosses 1.2 s, players see a translucent copy and are not redirected).",
      cd: 18, cost: 26, dur: 2.4, pvp: 0, boss: .5, range: 12, counter: "Look for the translucent edge; hitting it pops it." },
    { id: "s3_break", stage: "s3", kind: "react", key: "block", name: "Mirage Break", desc: "Recognises a Mirage Art on you (red edge) and lets you break it by tapping block. Broken within 0.3 s, half its time goes back to the caster.",
      cd: 6, cost: 10, reflectWin: .3, reflect: .5, counter: "Cast it when they're mid-swing so they can't spare the block." }
  ];
  /* control rules for every Mirage Art (also from other players and NPC casters):
     diminishing returns inside a 12 s window: 100% -> 60% -> 30%, then 6 s immune; total control capped at 3 s per 10 s;
     never removes the target from combat: no Mirage Art blocks attacking, blocking, dodging or breaking. */
  var ILLUSION = { window: 12, dr: [1, .6, .3], immune: 6, capPer10: 3, minDur: .25, damageBreakAfter: .4, indicator: "#ff2a3a" };

  /* ---------- copy rules (used by client and the staged server check, same function) ---------- */
  var COPY = {
    elemental: ["Fire Release", "Water Release", "Wind Release", "Earth Release", "Lightning Release"],
    types: ["Ninjutsu"],                       // only standard techniques
    basicProjectile: ["shuriken", "kunai", "shuriken_volley", "kunai_throw", "senbon", "chakra_dart"],
    neverTypes: ["Clan", "Dojutsu", "Tailed Beast", "Beast", "Rin", "Celestial", "Sage", "Transformation", "Bloodline", "Kekkei", "Boss", "Legendary", "Unique", "Forbidden", "Summon"],
    neverFlags: ["clan", "rin", "cel", "beast", "bloodline", "boss", "legendary", "unique", "forbidden", "ultimate", "transform", "signature", "secret"],
    deny: ["substitution", "beastbomb", "amaterasu", "push", "pull"],
    maxSlotsByStage: { s2: 1, s3: 2, aw: 2, et: 3 }
  };

  /* ---------- awakened (Shattered Mirror Eye): data-driven pools; add rows to add powers ----------
     Each player gets one left and one right ability and one trait, picked once from their seed (stable, server-checked).
     The patterns are the up134 originals (flame tongues, crescents, spiral arms, hooked blades, crenels, seeded petals). */
  var AW_PATTERNS = [
    { id: "ash", name: "Ember Shard", color: "#ff3a2a", glow: "#ff6a3d" },
    { id: "dream", name: "Crescent Shard", color: "#e0142e", glow: "#ff4d8a" },
    { id: "hollow", name: "Spiral Shard", color: "#d8102a", glow: "#b06bff" },
    { id: "decree", name: "Hook Shard", color: "#e81830", glow: "#ffd25a" },
    { id: "colossus", name: "Warden Shard", color: "#d4121e", glow: "#ff5a3a" },
    { id: "wayfarer", name: "Wayfarer Shard", color: "#e41626", glow: "#ff8a5a" }
  ];
  var AW_POOL = [
    { id: "aw_ashgaze", side: "L", fam: "ash", name: "Ashfire Gaze", desc: "Sets the target ablaze: burns for 5 s. Water techniques put it out.", cd: 12, cost: 45, dur: 5, dmg: 18, strain: 10, weight: 3 },
    { id: "aw_ashforge", side: "R", fam: "ash", name: "Ashfire Forge", desc: "A flame burst hits every foe near the target.", cd: 18, cost: 55, dur: 3, dmg: 26, aoe: 5, strain: 12, weight: 3 },
    { id: "aw_dream", side: "L", fam: "dream", illusion: true, name: "Mirror Dream", desc: "A deep Mirage Art: the target is dazed for 2.2 s (1.0 s on players): 50% slower and unable to start techniques, then a mind strike. It can still attack, block and dodge.", counter: "Mirage Break reflects it; any hit after 0.4 s wakes you.", cd: 22, cost: 50, dur: 2.2, pvp: .45, dmg: 30, strain: 14, weight: 2 },
    { id: "aw_dreamecho", side: "R", fam: "dream", illusion: true, name: "Dream Echo", desc: "Short Mirage Art on foes near you: 50% slower for 1 s.", counter: "Step out of the ring or break it.", cd: 16, cost: 40, dur: 1, aoe: 8, pvp: .6, strain: 10, weight: 2 },
    { id: "aw_hollow", side: "L", fam: "hollow", name: "Hollow Step", desc: "Fold away for 1.2 s: untouchable, can't attack.", cd: 14, cost: 35, dur: 1.2, strain: 9, weight: 3 },
    { id: "aw_hollowpull", side: "R", fam: "hollow", name: "Hollow Pull", desc: "Folds space around the target: heavy hit and a pull toward you.", cd: 16, cost: 45, dmg: 24, strain: 11, weight: 3 },
    { id: "aw_decree", side: "L", fam: "decree", illusion: true, name: "Silent Decree", desc: "One command: the target is slowed 70% and its next attack is delayed for 3 s (0.9 s on players, half on bosses). It can still block and dodge.", counter: "Mirage Break, or a hit from an ally, ends it.", cd: 30, cost: 60, dur: 3, pvp: .3, boss: .5, strain: 16, weight: 1 },
    { id: "aw_echodecree", side: "R", fam: "decree", illusion: true, name: "Echo Decree", desc: "A softer command on nearby foes: slowed 60% for 2 s.", counter: "Leave the ring or break it.", cd: 18, cost: 40, dur: 2, aoe: 10, pvp: .5, strain: 10, weight: 2 },
    { id: "aw_arm", side: "L", fam: "colossus", name: "Spirit Arm", desc: "A guarding arm of the Spirit Colossus: untouchable from the front for 3 s.", cd: 16, cost: 40, dur: 3, strain: 10, weight: 3 },
    { id: "aw_fist", side: "R", fam: "colossus", name: "Warden Fist", desc: "A colossus fist slams the target.", cd: 15, cost: 50, dmg: 34, strain: 11, weight: 3 },
    { id: "aw_mark", side: "L", fam: "wayfarer", name: "Wayfarer's Mark", desc: "The target takes 15% more damage for 6 s (8% from players' hits on players).", cd: 18, cost: 35, dur: 6, pvp: .55, strain: 8, weight: 2 },
    { id: "aw_oath", side: "R", fam: "wayfarer", name: "Wayfarer's Oath", desc: "Restores 25% chakra and clears 30 strain. Long cooldown.", cd: 45, cost: 0, heal: .25, strain: 0, weight: 2 }
  ];
  var AW_TRAITS = [
    { id: "t_keen", name: "Keen Shard", desc: "Mirror Parry window +0.03 s.", mod: { parryWin: .03 } },
    { id: "t_still", name: "Still Shard", desc: "Ocular strain from shard abilities -10%.", mod: { strain: -.1 } },
    { id: "t_swift", name: "Swift Shard", desc: "Shard ability cooldowns -8%.", mod: { cd: -.08 } },
    { id: "t_deep", name: "Deep Shard", desc: "Mirage Arts last +10% (diminishing returns still apply).", mod: { illDur: .1 } },
    { id: "t_thrift", name: "Thrifty Shard", desc: "Eye drain -10%.", mod: { drain: -.1 } }
  ];
  var ET_BONUS = { drainMul: .55, strainMul: .55, noBlind: true, cdMul: .9, costMul: .85, masteryMul: 1.5, extraSlot: 1 };

  /* ---------- balance guards ---------- */
  var LIMITS = { gcd: .8, maxCastsPerMin: 24, minCd: 1.5, pvpDamage: .7, latency: .25, maxSync: 4 /* msgs per s */ };

  /* ---------- UI ---------- */
  var THEME = { bg: "#060a16", panel: "#0b1226", blue: "#1b3a8a", elec: "#3fa9ff", white: "#f3f7ff", black: "#02040a", red: "#ff2236", redDim: "#a3101e" };
  var UI = { title: NAMES.tab, tabs: [["stage", "Stages"], ["abilities", "Abilities"], ["quests", "Quests"], ["awakened", NAMES.awShort], ["eternal", NAMES.etShort]],
    hint: "O: eye on/off · Shift+O or the eye button: this tab · Esc: close" };

  /* the game's own player-facing strings that still use canon words, with m271 replacements (undone when m271 is off) */
  var GAME_TEXT = {
    labels: { eyec1: NAMES.copy + " 1", eyec2: NAMES.copy + " 2", eyec3: NAMES.copy + " 3", eyec4: NAMES.copy + " 4", eyes: "Toggle eyes (eye power on / off)" },
    evo: { sh2: { name: NAMES.eyeShort + " · " + NAMES.s2, fx: "A second shard: more crit, longer evade slow-motion." },
           sh3: { name: NAMES.eyeShort + " · " + NAMES.s3, fx: "Three shards: unlocks Mirage Arts." },
           ms: { name: NAMES.aw + " awakening", fx: "The mirror shatters into your own pattern. Unlocks your shard powers." },
           ems: { name: NAMES.et, fx: "The shards fuse and never dim. Steadier and cheaper." } },
    clan: { uchiha: { name: NAMES.clan, abilities: NAMES.eyeShort + ", Fire Release, " + NAMES.illusions + ", " + NAMES.copy + ". Progression: " + NAMES.s3 + ", " + NAMES.aw + ", " + NAMES.et + ". Ultimate: " + NAMES.guard + "." } },
    jutsu: { genjutsu: { name: "Mirage Art", desc: "Clouds a foe's senses for a moment." }, amaterasu: { name: "Ashfire", desc: "Black-violet flame that clings until it burns out." },
             susanoo: { name: NAMES.guard },
             enton: { name: "Ashfire Forge", desc: NAMES.etShort + " technique: shapes Ashfire into walls and blades." },
             tsukuyomi: { name: "Mirror Dream", desc: NAMES.illusion + ": traps a mind in a dream that lasts a heartbeat outside." },
             kotoamatsukami: { name: "Silent Decree", desc: NAMES.illusion + ": writes one command into a mind." },
             kamui: { name: "Hollow Step", desc: "Space technique: slips the body through a fold in space." } },
    /* the game's eye table (dojutsu) and the up134 eye catalogue: names + descriptions */
    dojutsu: { sharingan: { name: NAMES.eye, desc: "Reads motion and mirrors technique. Grows from " + NAMES.s1 + " to " + NAMES.s3 + "." },
               mangekyo: { name: NAMES.aw, desc: "The mirror breaks into your own pattern. Each eye carries its own shard power." },
               eternal: { name: NAMES.et, desc: "The shards fused again: steadier, cheaper, and it never darkens." } },
    /* up134's own data (its UI, cards and evolution rows) still says the old stage words: fixed while m271 runs */
    up134: { stageLabels: { t1: NAMES.s1, t2: NAMES.s2, t3: NAMES.s3 },
             stageDesc: { t1: "The first facet. Movement slows in your sight.", t2: "Two facets. You see a strike before it lands.", t3: "Three facets. " + NAMES.illusions + " and perfect reading." },
             sa: { sh2: NAMES.eyeShort + " \u00b7 " + NAMES.s2, sh3: NAMES.eyeShort + " \u00b7 " + NAMES.s3 },
             evoFx: { sh2: "A second facet: more crit, longer evade slow-motion.", sh3: "Three facets: unlocks " + NAMES.illusions + "." },
             req: { sh2: [NAMES.s1 + " mastery 40 (fight with the eye active)", "Challenge: defeat 15 foes with the " + NAMES.s1 + " active"], sh3: [NAMES.s2 + " mastery 80", "Final objective: beat a boss with the " + NAMES.s2 + " active"], ms: [NAMES.s3 + " mastery 120"] },
             mirror: "Unlocks " + NAMES.illusions + " (the " + NAMES.s3 + " reward) and the red battle aura.",
             npc: { t1: ["Your eyes just flashed red. Was that real?", "Huh, a red eye. Don't stare at me like that."], t2: ["Two facets... the old stories were true.", "Careful with those eyes, kid."], t3: ["Three facets. Even the jonin will be watching you now.", "I feel like you can see what I'll say before I say it."] } }
  };

  G.SL2Eye271Data = { VERSION: "m271-data-1", NAMES: NAMES, BANNED: BANNED, STAGES: STAGES, ACT: ACT, QUESTS: QUESTS, TRAIN: TRAIN, EYE_XP: EYE_XP, MASTERY: MASTERY,
    ABILITIES: ABILITIES, ILLUSION: ILLUSION, COPY: COPY, AW_PATTERNS: AW_PATTERNS, AW_POOL: AW_POOL, AW_TRAITS: AW_TRAITS, ET_BONUS: ET_BONUS, LIMITS: LIMITS,
    THEME: THEME, UI: UI, GAME_TEXT: GAME_TEXT };
  if (typeof module !== "undefined" && module.exports) module.exports = G.SL2Eye271Data;
})(typeof globalThis !== "undefined" ? globalThis : this);
