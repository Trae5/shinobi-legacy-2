/* ============================================================
   Shinobi Legacy: Remastered - THE SHINOBI LEGACY SYSTEM (up106)
   legacy_data.js: every content definition, as plain data.
   Shared by the client (legacy*.js) and the server (copied into the up106 block of srv/worker.js
   by tools/build_worker.py), so it must stay pure: no DOM, no THREE, no imports.
   New events, creatures, nemesis personalities, achievements, titles, factions, Hall categories,
   seasonal records and rival storylines are added HERE; the logic in legacy_core.js reads them.
   ============================================================ */
export const LG_VER = "up106";
export const LG_SAVE_V = 1;

/* ---------------------------------------------------------------- reputation */
export const VILLAGES = {
  leaf: { name: "Hidden Leaf Village", short: "Leaf", voice: "warm", c: [0, 0], r: 360 },
  sand: { name: "Hidden Sand Village", short: "Sand", voice: "stern", c: [-1620, 1460], r: 285 },
  mist: { name: "Hidden Mist Village", short: "Mist", voice: "cold", c: [1660, 540], r: 250 },
  cloud: { name: "Hidden Cloud Village", short: "Cloud", voice: "brash", c: [260, -1880], r: 265 },
  stone: { name: "Hidden Stone Village", short: "Stone", voice: "gruff", c: [-1760, -1120], r: 275 },
};
export const VIDS = ["leaf", "sand", "mist", "cloud", "stone"];

/* original factions: each is tracked on its own (fame and infamy) */
export const FACTIONS = {
  wayfarers: { name: "Wayfarers' Guild", icon: "compass", desc: "Caravan masters and traveling merchants who keep the roads alive.", hostile: false },
  tidewardens: { name: "Tidewardens", icon: "wave", desc: "Coast and river keepers who answer every emergency call.", hostile: false },
  stillpeak: { name: "Order of the Still Peak", icon: "peak", desc: "Hermit sages who guard old ruins and natural energy.", hostile: false },
  lantern: { name: "Lantern Syndicate", icon: "lantern", desc: "A smuggling ring of rogue shinobi. Friends of outlaws, enemies of villages.", hostile: true },
  ashen: { name: "Ashen Covenant", icon: "ash", desc: "A war cult that raids the hidden villages. It never forgets who stopped it.", hostile: true },
};

export const REP_CATS = [
  { id: "village", name: "Village", scoped: "village", icon: "gate", desc: "How each hidden village sees you." },
  { id: "clan", name: "Clan", scoped: "clan", icon: "crest", desc: "Standing inside your bloodline." },
  { id: "faction", name: "Faction", scoped: "faction", icon: "banner", desc: "Guilds, orders and syndicates of the wider world." },
  { id: "combat", name: "Combat", scoped: null, icon: "blades", desc: "Your name as a fighter." },
  { id: "world", name: "World", scoped: null, icon: "globe", desc: "Fame earned by saving the world from its threats." },
  { id: "criminal", name: "Criminal", scoped: null, icon: "mask", desc: "Your name in the underworld. High criminal fame makes villages wary." },
];

/* fame tiers; Infamous replaces the tier when infamy wins (see repTier in legacy_core.js) */
export const TIERS = [
  { id: "unknown", name: "Unknown", min: 0, color: "#8a93a6" },
  { id: "recognized", name: "Recognized", min: 100, color: "#9fd0ff" },
  { id: "respected", name: "Respected", min: 400, color: "#7fe0a8" },
  { id: "renowned", name: "Renowned", min: 1200, color: "#ffd36a" },
  { id: "legendary", name: "Legendary", min: 3500, color: "#ff9f3a" },
];
export const INFAMOUS = { id: "infamous", name: "Infamous", min: 600, color: "#ff4d5e" };
export const DISTRUST_AT = 200;            /* infamy where a village starts charging more */
export const REP_MAX = 20000;              /* hard cap per value */

/* where reputation comes from. f = fame, i = infamy. day = cap per scope per real day (server enforced) */
export const REP_SOURCES = {
  mission: { label: "Village mission", d: { village: 18, combat: 2 }, rank: { D: 1, C: 1.4, B: 2, A: 2.8, S: 4 }, day: 220 },
  bounty: { label: "Bounty", d: { village: 14, combat: 8, faction_lantern: -10 }, day: 160 },
  boss: { label: "Dangerous enemy defeated", d: { combat: 25, world: 6 }, day: 260 },
  elite: { label: "Elite enemy defeated", d: { combat: 4 }, day: 80 },
  help: { label: "Helped a villager", d: { village: 2 }, day: 20 },
  duel: { label: "Defeated a rival shinobi", d: { combat: 15 }, day: 90 },
  rankup: { label: "Rank advanced", d: { village: 40, clan: 30 }, day: 200 },
  clanlvl: { label: "Clan growth", d: { clan: 20 }, day: 120 },
  explore: { label: "New region discovered", d: { world: 8, faction_wayfarers: 4 }, day: 120 },
  storyline: { label: "Storyline chapter", d: { world: 60 }, day: 400 },
  /* world events (server grants; amounts scale with the participation tier) */
  ev_invasion: { label: "Village defended", d: { village: 160, world: 60, combat: 40, faction_ashen: -60 }, day: 900 },
  ev_invasion_fail: { label: "Fought for a fallen gate", d: { village: 30, world: 10 }, day: 200 },
  ev_beast: { label: "Legendary beast felled", d: { world: 140, combat: 90, faction_stillpeak: 30 }, day: 900 },
  ev_rogue: { label: "Rogue raid broken", d: { village: 40, combat: 20, faction_lantern: -25 }, day: 300 },
  ev_ruin: { label: "Ancient ruin excavated", d: { world: 40, faction_stillpeak: 40 }, day: 300 },
  ev_worldboss: { label: "World boss defeated", d: { world: 120, combat: 80 }, day: 900 },
  ev_clanwar: { label: "Clan war", d: { clan: 120, combat: 30 }, day: 600 },
  ev_merchant: { label: "Traded with a traveling merchant", d: { faction_wayfarers: 25 }, day: 100 },
  ev_rarenpc: { label: "Met a rare wanderer", d: { world: 20, faction_stillpeak: 15 }, day: 120 },
  ev_emergency: { label: "Emergency answered", d: { village: 60, world: 30, faction_tidewardens: 50 }, day: 400 },
  ev_forbidden: { label: "Survived forbidden territory", d: { world: 70, combat: 40 }, day: 400 },
  /* nemesis (server grants, once per nemesis stage) */
  nem_stage: { label: "Nemesis driven back", d: { combat: 50, world: 20 }, day: 400 },
  nem_final: { label: "Nemesis ended", d: { combat: 220, world: 120 }, day: 600 },
  /* the criminal path: Lantern Syndicate contracts against a village */
  crime: { label: "Syndicate contract", d: { criminal: 45, faction_lantern: 40, faction_ashen: 5, village_target_i: 70 }, day: 400 },
  rogue_kill: { label: "Shinobi struck down as a rogue", d: { criminal: 20, village_target_i: 25 }, day: 200 },
  hunter_squad: { label: "Hunter-nin squad beaten", d: { criminal: 35, combat: 15 }, day: 200 },
};

/* prices and services by standing in the village you are in (applied on top of the game's own price) */
export const PRICE_MOD = { unknown: 0, recognized: 0, respected: -0.05, renowned: -0.10, legendary: -0.15, distrusted: 0.20, infamous: null /* refused */ };
export const AFTERMATH = { priceMod: 0.15, ms: 2 * 3600000 };   /* a village whose invasion failed charges more for 2 h */

/* NPC reactions: each village has a voice; each NPC a temperament (picked from its id), so two NPCs never read the same */
export const TEMPERS = ["kind", "formal", "gruff", "shy", "proud"];
export const NPC_LINES = {
  unknown: {
    warm: ["Welcome, traveler. Leaf gates are open to anyone with good intent.", "New face? Mind the training grounds, they get lively."],
    stern: ["State your business. The sand has no patience for idlers.", "You are not known here. Keep it that way, or earn better."],
    cold: ["The mist doesn't know you. Neither do I.", "Strangers drown in this fog. Stay on the boardwalks."],
    brash: ["Ha! Never heard of you. Show me something!", "Another nobody climbing our mountain? Good luck."],
    gruff: ["Hm. Stone holds those who carry their weight.", "Don't loiter by the quarry, stranger."],
  },
  recognized: {
    warm: ["Oh, you're the one who helped out last week! Thanks again.", "I've heard your name around the market."],
    stern: ["Your name has crossed the dunes. Do not waste it.", "The council mentioned you. Briefly."],
    cold: ["I've heard of you. That is all, for now.", "Some here speak of you. Quietly."],
    brash: ["Hey, you're that one from the arena talk! Not bad!", "People are starting to say your name. Don't let it go to your head."],
    gruff: ["Heard you pull your weight. Good.", "You're known here now. Act like it."],
  },
  respected: {
    warm: ["The Leaf is safer with you around. Come by the mission desk, we saved something for you.", "Kids at the academy act out your fights!"],
    stern: ["The Kazekage's aides speak well of you. There is work only you are trusted with.", "Respect is rare in the desert. You have it."],
    cold: ["You've earned the mist's trust. Do not make me regret saying that.", "The quiet ones here nod when you pass. That is respect."],
    brash: ["Respect! The lightning squads want to spar with you.", "Our missions board has a special column with your name now."],
    gruff: ["Stone remembers who stood firm. You did.", "There's a contract on the board. We kept it for you."],
  },
  renowned: {
    warm: ["Is that really you? Everyone in the Leaf knows your story!", "The Hokage asked whether you'd attend the next council."],
    stern: ["The sand bows to few. It bows to you.", "Your deeds are carved on the Kazekage's wall."],
    cold: ["Even the Mizukage speaks your name aloud. That never happens.", "The fog parts for you now."],
    brash: ["THE legend herself... himself... whoever, it's you! Sign my headband!", "The Raikage wants you on the front line. Big honor."],
    gruff: ["They'll carve your face in the cliff one day.", "Stone has a seat at its table for you."],
  },
  legendary: {
    warm: ["Hero of the Leaf! Please, take whatever you need, it's on the house.", "Generations will tell your story by the fire."],
    stern: ["The desert itself will remember you.", "No gate in the sand is closed to you, Legend."],
    cold: ["Legends are rare in the mist. You are one.", "The waters will carry your name long after us."],
    brash: ["A living legend walks Cloud's streets! Everyone, look!", "Thunder rolls for you, hero."],
    gruff: ["Your name is set in stone. Literally. Go see the monument.", "Stone kneels to no one. Except, it seems, you."],
  },
  distrusted: {
    warm: ["I... I think I've seen your face on a notice board.", "We don't want trouble here, alright?"],
    stern: ["Watch your hands, outsider. Prices are higher for your kind.", "The guards have been told about you."],
    cold: ["You smell of the syndicate. Pay double or leave.", "Rumors follow you. None are good."],
    brash: ["You've got a nerve showing up here!", "One wrong move and the guards pounce."],
    gruff: ["Stone remembers grudges too. Pay up front.", "Don't make me call the watch."],
  },
  infamous: {
    warm: ["Guards! It's the one from the wanted posters!", "Please, just go. Nobody here will sell to you."],
    stern: ["You are not welcome in the sand. Leave before the hunters find you.", "No merchant here will take your coin."],
    cold: ["The mist hunts people like you.", "There's a price on your head, and I'm tempted."],
    brash: ["You! The bounty board says you're worth a lot!", "Get out of Cloud while you still can."],
    gruff: ["Stone shuts its doors to traitors.", "Hunter-nin have your scent. Run."],
  },
};
/* temperament prefixes give each NPC its own manner */
export const TEMPER_PREFIX = {
  kind: ["", "Hey there. ", "Oh! "], formal: ["Greetings. ", "", "A moment of your time. "],
  gruff: ["", "Hm. ", "Listen. "], shy: ["Um... ", "", "S-sorry, "], proud: ["", "Hah. ", "Heh. "],
};
/* invasion stage lines spoken by village NPCs (the NPC dialog of a live event) */
export const EVENT_NPC_LINES = {
  warning: ["Scouts saw an unknown force near the walls. Be ready.", "Something is coming. The bells will ring soon.", "Lookouts haven't come back from the ridge."],
  invasion: ["They're inside the outer wall! Help the guards!", "Raiders at the market! Go, go!", "EMERGENCY: the village is under attack!"],
  defense: ["Hold the key points! The gate, the well, the archive!", "If the archive falls, our history burns with it.", "Guard the points, I'll get the children inside."],
  boss: ["Their commander is here. Only someone like you can stop it.", "That monster leads them. End it!"],
  won: ["You saved us! The whole village owes you.", "They ran! Tonight we drink to the defenders."],
  lost: ["They burned the outer district. We'll rebuild... slowly.", "Merchants doubled prices after the raid. It'll pass."],
  beast: ["Did you hear? A legendary creature walks the wilds again.", "Hunters say the old beast has woken. Nobody who saw it is the same."],
  merchant: ["A Wayfarers' caravan stopped by the road. Rare goods, they say.", "The traveling merchant won't stay long."],
};

/* ---------------------------------------------------------------- titles */
export const RARITY = {
  common: { name: "Common", color: "#c9d2e3", glow: 0, order: 0 },
  rare: { name: "Rare", color: "#5fb4ff", glow: 0.3, order: 1 },
  epic: { name: "Epic", color: "#b57bff", glow: 0.55, order: 2 },
  legendary: { name: "Legendary", color: "#ffb43a", glow: 0.85, order: 3 },
  mythic: { name: "Mythic", color: "#ff5b6e", glow: 1, order: 4 },
};
export const TITLE_CATS = [
  ["combat", "Combat"], ["explore", "Exploration"], ["weapon", "Weapon Mastery"], ["sage", "Sage"],
  ["world", "World"], ["criminal", "Criminal"], ["nemesis", "Nemesis"], ["village", "Village"], ["legacy", "Earlier titles"],
];
/* req: every condition must hold. A condition is [fact, n] meaning fact >= n (facts: see factsFor in legacy_core.js).
   srv: the server re-checks it before anyone else can see it equipped (facts the server records itself).
   dep: needs an optional parallel system (skill tree up103, weapon mastery up104, living partner up105);
        without it the title shows "coming soon" and can't unlock.
   passive: a small bonus while EQUIPPED; cosmetic titles have none.
   emblem: shape + glyph + two colours, drawn by legacy_ui.js (original iconography). */
export const TITLES = [
  /* combat */
  { id: "t_ghost", cat: "combat", name: "Ghost of the Battlefield", rarity: "epic", desc: "Defeat 300 enemies during world events and finish 5 events without being downed.", req: [["evKills", 300], ["evClean", 5]], srv: 1, passive: { k: "evReward", v: 0.05, txt: "+5% world event rewards" }, emblem: { s: "shard", g: "ghost", c: ["#7f8cff", "#1a1f3a"] } },
  { id: "t_blades", cat: "combat", name: "Master of a Thousand Blades", rarity: "legendary", desc: "Defeat 1,000 enemies and 150 bosses or elites.", req: [["kills", 1000], ["bossKills", 150]], passive: { k: "maxHp", v: 0.02, txt: "+2% max health" }, emblem: { s: "star8", g: "blades", c: ["#ffd36a", "#3a2a10"] } },
  { id: "t_unbreak", cat: "combat", name: "Unbreakable Shinobi", rarity: "epic", desc: "Hold 3 village invasions without being downed once.", req: [["invClean", 3]], srv: 1, passive: { k: "hpRegen", v: 0.04, txt: "+4% health regen" }, emblem: { s: "shield", g: "anvil", c: ["#c0c9d8", "#202734"] } },
  { id: "t_perfect", cat: "combat", name: "Perfect Combatant", rarity: "legendary", desc: "Defeat a legendary beast or a Legendary Nemesis without being downed.", req: [["flawlessBig", 1]], srv: 1, emblem: { s: "ring", g: "eye", c: ["#ffe08a", "#2b1d08"] } },
  { id: "t_untouch", cat: "combat", name: "The Untouchable", rarity: "mythic", desc: "Defeat a legendary beast without taking a single hit. Pure prestige.", req: [["untouched", 1]], srv: 1, cosmetic: 1, emblem: { s: "lotus", g: "wind", c: ["#ff8fa0", "#2a0a12"] } },
  /* exploration */
  { id: "t_wander", cat: "explore", name: "World Wanderer", rarity: "rare", desc: "Visit all 5 hidden villages and discover 12 regions.", req: [["villages", 5], ["regions", 12]], passive: { k: "speedPct", v: 0, txt: "Map pins for every region you've seen" }, emblem: { s: "circle", g: "compass", c: ["#7fd0ff", "#0c2033"] } },
  { id: "t_ruins", cat: "explore", name: "Ancient Ruin Explorer", rarity: "epic", desc: "Excavate 5 ancient ruins during ruin discovery events.", req: [["ruins", 5]], srv: 1, passive: { k: "evReward", v: 0.03, txt: "+3% world event rewards" }, emblem: { s: "arch", g: "ruin", c: ["#d9b77a", "#2a1f0f"] } },
  { id: "t_forbid", cat: "explore", name: "Forbidden Territory Survivor", rarity: "epic", desc: "Stay alive 10 minutes inside an open Forbidden Territory.", req: [["forbidSecs", 600]], srv: 1, emblem: { s: "hex", g: "skull", c: ["#9b6bff", "#160a2a"] } },
  { id: "t_tracker", cat: "explore", name: "Master Tracker", rarity: "epic", desc: "Track 3 nemeses back to their lair.", req: [["nemTracked", 3]], srv: 1, passive: { k: "clue", v: 0.15, txt: "+15% nemesis clue chance" }, emblem: { s: "diamond", g: "paw", c: ["#8fe3b0", "#0d2418"] } },
  /* weapon mastery (up104 / up105) */
  { id: "t_sword", cat: "weapon", name: "Grandmaster Swordsman", rarity: "legendary", desc: "Reach Grandmaster mastery with any sword.", req: [["wmSword", 1]], dep: "weapons", emblem: { s: "star8", g: "sword", c: ["#bfe0ff", "#0f1a2a"] } },
  { id: "t_reaper", cat: "weapon", name: "Legendary Reaper", rarity: "legendary", desc: "Reach Grandmaster mastery with a scythe or polearm.", req: [["wmReaper", 1]], dep: "weapons", emblem: { s: "crescent", g: "scythe", c: ["#ff7a7a", "#250a0a"] } },
  { id: "t_phantom", cat: "weapon", name: "Phantom Assassin", rarity: "epic", desc: "Reach Master mastery with daggers or tanto.", req: [["wmDagger", 1]], dep: "weapons", emblem: { s: "shard", g: "dagger", c: ["#a0a8ff", "#0d0f24"] } },
  { id: "t_sync", cat: "weapon", name: "Perfect Weapon Synchronization", rarity: "mythic", desc: "Reach the final Resonance stage with your Living Weapon partner.", req: [["resonanceMax", 1]], dep: "partner", cosmetic: 1, emblem: { s: "lotus", g: "pulse", c: ["#6fffe0", "#05221d"] } },
  /* sage */
  { id: "t_adept", cat: "sage", name: "Natural Energy Adept", rarity: "rare", desc: "Draw in natural energy and enter Sage Mode for the first time.", req: [["sage", 1]], passive: { k: "chakraRegen", v: 0.03, txt: "+3% chakra regen" }, emblem: { s: "circle", g: "leafsage", c: ["#9ff08a", "#0e240a"] } },
  { id: "t_sagem", cat: "sage", name: "Sage Master", rarity: "epic", desc: "Finish the sage trials (the Forgotten Summit questline).", req: [["sageQuest", 1]], passive: { k: "maxChakra", v: 0.03, txt: "+3% max chakra" }, emblem: { s: "peak", g: "toad", c: ["#ffcf6a", "#2a1c06"] } },
  { id: "t_sagep", cat: "sage", name: "Perfect Sage", rarity: "legendary", desc: "Be a Sage Master and Respected by the Order of the Still Peak, then excavate 3 ruins.", req: [["sageQuest", 1], ["rep_faction_stillpeak", 400], ["ruins", 3]], srv: 1, emblem: { s: "lotus", g: "eye", c: ["#ffe28a", "#1d1a06"] } },
  /* world */
  { id: "t_protect", cat: "world", name: "Village Protector", rarity: "rare", desc: "Help hold 3 village invasions.", req: [["invWon", 3]], srv: 1, passive: { k: "repGain", v: 0.05, txt: "+5% village reputation" }, emblem: { s: "shield", g: "gate", c: ["#7fe0a8", "#0b2216"] } },
  { id: "t_beast", cat: "world", name: "Beast Slayer", rarity: "epic", desc: "Take part in felling a legendary beast.", req: [["beasts", 1]], srv: 1, emblem: { s: "claw", g: "fang", c: ["#ffa36a", "#2a1206"] } },
  { id: "t_savior", cat: "world", name: "World Savior", rarity: "legendary", desc: "Defend every hidden village from an invasion and fell 2 different legendary beasts.", req: [["invVillages", 5], ["beastKinds", 2]], srv: 1, passive: { k: "evReward", v: 0.08, txt: "+8% world event rewards" }, emblem: { s: "star8", g: "globe", c: ["#ffd36a", "#21160a"] } },
  { id: "t_last", cat: "world", name: "The Last Shinobi", rarity: "mythic", desc: "Be the top defender of an invasion that was won with the key points almost gone.", req: [["lastStand", 1]], srv: 1, cosmetic: 1, emblem: { s: "ring", g: "flame", c: ["#ff6a4a", "#2a0a04"] } },
  /* criminal */
  { id: "t_rogue", cat: "criminal", name: "Rogue Legend", rarity: "legendary", desc: "Reach Legendary criminal reputation.", req: [["rep_criminal", 3500]], srv: 1, emblem: { s: "mask", g: "mask", c: ["#ff4d5e", "#1d0508"] } },
  { id: "t_outcast", cat: "criminal", name: "Village Outcast", rarity: "rare", desc: "Be Infamous in 3 hidden villages.", req: [["infamousVillages", 3]], srv: 1, emblem: { s: "hex", g: "brokengate", c: ["#d06a6a", "#1a0707"] } },
  { id: "t_wanted", cat: "criminal", name: "Most Wanted", rarity: "epic", desc: "Reach Renowned criminal reputation and beat 3 hunter-nin squads.", req: [["rep_criminal", 1200], ["hunterSquads", 3]], srv: 1, emblem: { s: "diamond", g: "target", c: ["#ff9f6a", "#250e04"] } },
  { id: "t_shadow", cat: "criminal", name: "Shadow of the Nations", rarity: "mythic", desc: "Be Infamous in all 5 hidden villages with Legendary criminal reputation.", req: [["infamousVillages", 5], ["rep_criminal", 3500]], srv: 1, cosmetic: 1, emblem: { s: "crescent", g: "eye", c: ["#9a6bff", "#08030f"] } },
  /* nemesis */
  { id: "t_breaker", cat: "nemesis", name: "Nemesis Breaker", rarity: "legendary", desc: "End a Legendary Nemesis for good.", req: [["nemEnded5", 1]], srv: 1, passive: { k: "nemDmg", v: 0.05, txt: "-5% damage taken from nemeses" }, emblem: { s: "shard", g: "brokenblade", c: ["#ff7a5a", "#200803"] } },
  { id: "t_merciful", cat: "nemesis", name: "The Merciful Blade", rarity: "epic", desc: "Resolve a rival storyline with a truce instead of a killing blow.", req: [["nemTruce", 1]], srv: 1, emblem: { s: "lotus", g: "dove", c: ["#cfe8ff", "#0a1624"] } },
  { id: "t_rivals", cat: "nemesis", name: "Rival of Many", rarity: "rare", desc: "Win 10 nemesis encounters.", req: [["nemWins", 10]], srv: 1, emblem: { s: "circle", g: "blades", c: ["#ffb36a", "#2a1504"] } },
  /* village heroes: one per village */
  { id: "t_hero_leaf", cat: "village", name: "Hero of the Hidden Leaf", rarity: "legendary", desc: "Reach Legendary reputation in the Hidden Leaf.", req: [["rep_village_leaf", 3500]], srv: 1, emblem: { s: "circle", g: "leaf", c: ["#7fd36a", "#0b1f07"] } },
  { id: "t_hero_sand", cat: "village", name: "Hero of the Hidden Sand", rarity: "legendary", desc: "Reach Legendary reputation in the Hidden Sand.", req: [["rep_village_sand", 3500]], srv: 1, emblem: { s: "circle", g: "dune", c: ["#e8c27a", "#241806"] } },
  { id: "t_hero_mist", cat: "village", name: "Hero of the Hidden Mist", rarity: "legendary", desc: "Reach Legendary reputation in the Hidden Mist.", req: [["rep_village_mist", 3500]], srv: 1, emblem: { s: "circle", g: "wave", c: ["#9ec7c9", "#081a1b"] } },
  { id: "t_hero_cloud", cat: "village", name: "Hero of the Hidden Cloud", rarity: "legendary", desc: "Reach Legendary reputation in the Hidden Cloud.", req: [["rep_village_cloud", 3500]], srv: 1, emblem: { s: "circle", g: "bolt", c: ["#d8e6ff", "#0c1426"] } },
  { id: "t_hero_stone", cat: "village", name: "Hero of the Hidden Stone", rarity: "legendary", desc: "Reach Legendary reputation in the Hidden Stone.", req: [["rep_village_stone", 3500]], srv: 1, emblem: { s: "circle", g: "rock", c: ["#c9a77e", "#20160a"] } },
  { id: "t_guild", cat: "village", name: "Friend of the Roads", rarity: "rare", desc: "Reach Respected standing with the Wayfarers' Guild.", req: [["rep_faction_wayfarers", 400]], srv: 1, passive: { k: "price", v: -0.03, txt: "3% off at traveling merchants and shops" }, emblem: { s: "diamond", g: "compass", c: ["#ffd98a", "#24190a"] } },
  { id: "t_champion", cat: "world", name: "Seasonal Champion", rarity: "legendary", desc: "Finish a season at the top of a Hall of Legends category.", req: [["seasonTop", 1]], srv: 1, cosmetic: 1, emblem: { s: "star8", g: "crown", c: ["#ffe27a", "#241c04"] } },
  { id: "t_immortal", cat: "world", name: "Hall Immortal", rarity: "mythic", desc: "Earn a statue in the Hall of Legends.", req: [["statue", 1]], srv: 1, cosmetic: 1, emblem: { s: "arch", g: "statue", c: ["#f2e2b8", "#1e1a10"] } },
];

/* titles that existed before up106 (kept exactly as they were; we only add rarity + an emblem).
   Any other string already in profile.titlesOwned becomes an "Earlier title" (rare), so nothing is lost. */
export const EARLIER_TITLES = {
  "Wanderer of the Five Nations": { rarity: "rare", g: "compass", from: "achievement Five Nations" },
  "Voice of the Village": { rarity: "rare", g: "gate", from: "achievement" },
  "Heir of the Azure Throne": { rarity: "legendary", g: "crown", from: "The Azure Sovereign (boss)" },
  "Tournament Champion": { rarity: "epic", g: "crown", from: "tournament" },
  "Tournament Finalist": { rarity: "rare", g: "blades", from: "tournament" },
  "Rogue Hunter": { rarity: "rare", g: "target", from: "Legend: 5 bounties" },
  "Hand of the Land": { rarity: "rare", g: "leafsage", from: "Legend: gathering" },
  "High Roller": { rarity: "rare", g: "dice", from: "Legend: den dice" },
  "Grand Contractor": { rarity: "epic", g: "toad", from: "Legend: summon contracts" },
  "Shadow Sovereign": { rarity: "legendary", g: "eye", from: "Legend: the Hidden One" },
};
/* phase5 (the "Legend" panel) keeps its titles in its own save; the migration reads them by id */
export const PHASE5_TITLES = { hunter: "Rogue Hunter", green: "Hand of the Land", roller: "High Roller", contractor: "Grand Contractor", sovereign: "Shadow Sovereign" };

/* ---------------------------------------------------------------- achievements (new, on top of the game's 37) */
export const ACH_CATS = [
  ["rep", "Reputation", "gate"], ["event", "World Events", "flame"], ["beast", "Legendary Beasts", "fang"],
  ["nemesis", "Nemesis", "brokenblade"], ["hall", "Hall of Legends", "statue"], ["titles", "Titles", "crown"],
];
/* n: [fact, need] ; tier art: bronze/silver/gold/legend */
export const ACHIEVEMENTS = [
  { id: "a_rep1", cat: "rep", name: "A Name Worth Knowing", desc: "Become Recognized in any village.", n: ["bestVillage", 100], art: "bronze" },
  { id: "a_rep2", cat: "rep", name: "Trusted Blade", desc: "Become Respected in any village.", n: ["bestVillage", 400], art: "silver" },
  { id: "a_rep3", cat: "rep", name: "Songs at the Gate", desc: "Become Renowned in any village.", n: ["bestVillage", 1200], art: "gold" },
  { id: "a_rep4", cat: "rep", name: "Living Legend", desc: "Become Legendary in any village.", n: ["bestVillage", 3500], art: "legend" },
  { id: "a_rep5", cat: "rep", name: "Five Banners", desc: "Be Respected in all five hidden villages.", n: ["respectedVillages", 5], art: "legend" },
  { id: "a_rep6", cat: "rep", name: "Friends in Odd Places", desc: "Be Recognized by 3 factions.", n: ["recognizedFactions", 3], art: "silver" },
  { id: "a_rep7", cat: "rep", name: "Wanted Poster", desc: "Become Infamous somewhere.", n: ["infamousVillages", 1], art: "bronze" },
  { id: "a_ev1", cat: "event", name: "First Bell", desc: "Take part in a world event.", n: ["events", 1], art: "bronze" },
  { id: "a_ev2", cat: "event", name: "Answering the Call", desc: "Take part in 10 world events.", n: ["events", 10], art: "silver" },
  { id: "a_ev3", cat: "event", name: "Always There", desc: "Take part in 50 world events.", n: ["events", 50], art: "gold" },
  { id: "a_ev4", cat: "event", name: "The Gate Holds", desc: "Help win a village invasion.", n: ["invWon", 1], art: "silver" },
  { id: "a_ev5", cat: "event", name: "Commander's Bane", desc: "Help defeat 5 invasion commanders.", n: ["commanders", 5], art: "gold" },
  { id: "a_ev6", cat: "event", name: "Dust of Ages", desc: "Excavate an ancient ruin.", n: ["ruins", 1], art: "bronze" },
  { id: "a_ev7", cat: "event", name: "Roadside Bargain", desc: "Buy from a traveling merchant.", n: ["merchant", 1], art: "bronze" },
  { id: "a_ev8", cat: "event", name: "Into the Forbidden", desc: "Survive 2 minutes in Forbidden Territory.", n: ["forbidSecs", 120], art: "silver" },
  { id: "a_ev9", cat: "event", name: "Clan Banner Raised", desc: "Fight in a clan war.", n: ["clanWars", 1], art: "bronze" },
  { id: "a_ev10", cat: "event", name: "Lifeline", desc: "Answer 3 emergency calls.", n: ["emergencies", 3], art: "silver" },
  { id: "a_be1", cat: "beast", name: "It Was Real", desc: "Fight a legendary beast.", n: ["beastFights", 1], art: "bronze" },
  { id: "a_be2", cat: "beast", name: "Felled the Ancient", desc: "Help fell a legendary beast.", n: ["beasts", 1], art: "gold" },
  { id: "a_be3", cat: "beast", name: "Bestiary of Legends", desc: "Help fell all 5 legendary beasts.", n: ["beastKinds", 5], art: "legend" },
  { id: "a_be4", cat: "beast", name: "First Blood of a Legend", desc: "Be part of a world-first defeat of a legendary beast.", n: ["beastFirst", 1], art: "legend" },
  { id: "a_ne1", cat: "nemesis", name: "Someone Remembers You", desc: "Gain your first nemesis.", n: ["nemeses", 1], art: "bronze" },
  { id: "a_ne2", cat: "nemesis", name: "Scent of the Hunt", desc: "Track a nemesis to its lair.", n: ["nemTracked", 1], art: "silver" },
  { id: "a_ne3", cat: "nemesis", name: "Old Wounds", desc: "Win 5 nemesis encounters.", n: ["nemWins", 5], art: "silver" },
  { id: "a_ne4", cat: "nemesis", name: "The End of a Feud", desc: "End a nemesis for good.", n: ["nemEnded", 1], art: "gold" },
  { id: "a_ne5", cat: "nemesis", name: "A Story Told", desc: "Finish a rival storyline.", n: ["stories", 1], art: "gold" },
  { id: "a_ha1", cat: "hall", name: "Pilgrim of Legends", desc: "Visit the Hall of Legends.", n: ["hallVisit", 1], art: "bronze" },
  { id: "a_ha2", cat: "hall", name: "On the Board", desc: "Appear on a Hall of Legends leaderboard (top 10).", n: ["hallTop10", 1], art: "gold" },
  { id: "a_ha3", cat: "hall", name: "Carved in Stone", desc: "Earn a statue in the Hall of Legends.", n: ["statue", 1], art: "legend" },
  { id: "a_ti1", cat: "titles", name: "Called by Name", desc: "Equip a title.", n: ["equipped", 1], art: "bronze" },
  { id: "a_ti2", cat: "titles", name: "Collector of Names", desc: "Own 10 titles.", n: ["titles", 10], art: "silver" },
  { id: "a_ti3", cat: "titles", name: "Mythic Bearer", desc: "Own a Mythic title.", n: ["mythicTitles", 1], art: "legend" },
];

/* ---------------------------------------------------------------- world events */
/* scheduling rules (server, see eventPlan in legacy_core.js):
   - nothing is scheduled while nobody is online in the Shinobi world;
   - at most ONE major event (tier "major") and TWO minor events live at the same time;
   - "gap" = minimum time after the same type ended before it can start again (random in [min,max]);
   - "every" = how often a type is considered (random in [min,max] after the previous one of that tier started);
   - "vilCd" = per village cooldown for village-bound types;
   - "need" = minimum players online for it to be considered;
   - legendary beasts: each beast also has its own cooldown and spawn condition (see BEASTS). */
export const EVENT_TYPES = {
  invasion: {
    name: "Village Invasion", tier: "major", icon: "flame", village: 1, need: 1, every: [5 * 3600e3, 9 * 3600e3], gap: [6 * 3600e3, 10 * 3600e3], vilCd: 24 * 3600e3, weight: 3,
    diff: "Hard", reqTxt: "Be in or near the village. Any level can help.", rewardTxt: "Village reputation, ryo, XP, rare gear, the Village Protector title.",
    ann: { warning: "WARNING: An unidentified force has been spotted near the {V}.", invasion: "EMERGENCY: The {V} is under attack!", defense: "Hold the key points of the {V}!", boss: "The enemy commander {B} has entered the {V}!", won: "The {V} held! The invaders are broken.", lost: "The {V} has fallen to the raid. Its people will remember who fought." },
    stages: [
      { id: "warning", name: "Warning", ms: 3 * 60e3, goal: null, txt: "Scouts report a force on the ridge. Get to the village." },
      { id: "invasion", name: "Invasion", ms: 8 * 60e3, goal: "kills", base: 24, per: 8, cap: 140, txt: "Raiders pour into the outer district. Drive them back." },
      { id: "defense", name: "Defense", ms: 6 * 60e3, goal: "points", txt: "Defend the gate, the well and the archive. Points lose integrity when nobody stands on them." },
      { id: "boss", name: "Commander", ms: 8 * 60e3, goal: "boss", txt: "The enemy commander is here. Bring it down." },
      { id: "resolution", name: "Resolution", ms: 2 * 60e3, goal: null, txt: "The battle is over." },
    ],
    points: [{ id: "gate", name: "Main Gate", off: [0, 1] }, { id: "well", name: "Old Well", off: [-0.5, -0.3] }, { id: "archive", name: "Archive", off: [0.55, -0.35] }],
  },
  rogue: {
    name: "Rogue Shinobi Attack", tier: "minor", icon: "mask", village: 1, need: 1, every: [40 * 60e3, 80 * 60e3], gap: [90 * 60e3, 150 * 60e3], vilCd: 3 * 3600e3, weight: 4,
    diff: "Medium", reqTxt: "Lv 5+. Near the village road.", rewardTxt: "Village and combat reputation, ryo.",
    ann: { live: "Rogue shinobi of the Lantern Syndicate are raiding the road outside the {V}!", won: "The raid on the {V} road is broken.", lost: "The raiders got away with the caravan." },
    stages: [{ id: "live", name: "Raid", ms: 10 * 60e3, goal: "kills", base: 10, per: 4, cap: 50, txt: "Defeat the raiders on the road." }, { id: "resolution", name: "Resolution", ms: 60e3, goal: null }],
  },
  beast: {
    name: "Legendary Beast Appearance", tier: "major", icon: "fang", village: 0, need: 1, every: [8 * 3600e3, 14 * 3600e3], gap: [10 * 3600e3, 16 * 3600e3], weight: 2,
    diff: "Legendary", reqTxt: "Lv 20+ recommended. Bring friends.", rewardTxt: "World reputation, rare materials, Beast Slayer, first-defeat achievements.",
    ann: { warning: "LEGENDARY THREAT: A powerful creature has appeared in the {R}.", hunt: "LEGENDARY THREAT: {B} rages in the {R}!", won: "{B} has fallen! The {R} is quiet again.", lost: "{B} vanished into the {R}. It will return." },
    stages: [{ id: "warning", name: "Omen", ms: 4 * 60e3, goal: null, txt: "The wilds go silent. Something enormous is waking." }, { id: "hunt", name: "The Hunt", ms: 15 * 60e3, goal: "boss", txt: "Find the beast and bring it down together." }, { id: "resolution", name: "Resolution", ms: 2 * 60e3, goal: null }],
  },
  ruin: {
    name: "Ancient Ruin Discovery", tier: "minor", icon: "ruin", village: 0, need: 1, every: [50 * 60e3, 100 * 60e3], gap: [2 * 3600e3, 3 * 3600e3], weight: 3,
    diff: "Easy", reqTxt: "Reach the ruin and excavate it (stand at it).", rewardTxt: "Relics, world and Still Peak reputation, ruin titles.",
    ann: { live: "The earth split near the {R}: an ancient ruin has surfaced!", won: "The ruin near the {R} has been explored.", lost: "The ruin near the {R} sank back under the earth." },
    stages: [{ id: "live", name: "Excavation", ms: 12 * 60e3, goal: "dig", base: 3, per: 0, cap: 3, txt: "The first 8 to excavate the ruin find relics." }, { id: "resolution", name: "Resolution", ms: 60e3, goal: null }],
  },
  worldboss: {
    name: "World Boss Encounter", tier: "major", icon: "skull", village: 0, need: 2, every: [4 * 3600e3, 6 * 3600e3], gap: [5 * 3600e3, 8 * 3600e3], weight: 2,
    diff: "Very Hard", reqTxt: "Lv 15+. A group is best.", rewardTxt: "World and combat reputation, rare equipment, ryo.",
    ann: { warning: "A warlord's banner rises over the {R}.", hunt: "WORLD BOSS: {B} challenges every shinobi in the {R}!", won: "{B} is defeated!", lost: "{B} retreats with its spoils." },
    stages: [{ id: "warning", name: "Banner", ms: 3 * 60e3, goal: null }, { id: "hunt", name: "Battle", ms: 12 * 60e3, goal: "boss" }, { id: "resolution", name: "Resolution", ms: 2 * 60e3, goal: null }],
  },
  clanwar: {
    name: "Clan War", tier: "major", icon: "crest", village: 0, need: 3, every: [10 * 3600e3, 16 * 3600e3], gap: [12 * 3600e3, 20 * 3600e3], weight: 1,
    diff: "Medium", reqTxt: "Any clan. Defeat war targets to score for your clan's banner.", rewardTxt: "Clan reputation; the winning banner gets more.",
    ann: { live: "CLAN WAR: The banners of the {R} are raised. Every clan fights for the field!", won: "The {W} banner holds the field!", lost: "The clan war ended in a stalemate." },
    stages: [{ id: "live", name: "War", ms: 15 * 60e3, goal: "score", txt: "Defeat war targets in the {R}. Each kill scores for your banner." }, { id: "resolution", name: "Resolution", ms: 2 * 60e3, goal: null }],
  },
  merchant: {
    name: "Traveling Merchant", tier: "minor", icon: "lantern", village: 0, need: 1, every: [45 * 60e3, 90 * 60e3], gap: [3 * 3600e3, 5 * 3600e3], weight: 2,
    diff: "None", reqTxt: "Find the caravan.", rewardTxt: "Rare goods; Wayfarers' reputation lowers the price.",
    ann: { live: "A Wayfarers' caravan has stopped at {R}. Rare goods for a short while!", won: "The caravan moves on.", lost: "The caravan moves on." },
    stages: [{ id: "live", name: "Open for trade", ms: 15 * 60e3, goal: null }, { id: "resolution", name: "Departing", ms: 60e3, goal: null }],
  },
  rarenpc: {
    name: "Rare NPC Encounter", tier: "minor", icon: "dove", village: 0, need: 1, every: [60 * 60e3, 120 * 60e3], gap: [3 * 3600e3, 6 * 3600e3], weight: 2,
    diff: "None", reqTxt: "Find the wanderer and speak with them.", rewardTxt: "Lore, world reputation, a rivalry quest.",
    ann: { live: "A strange wanderer was seen near {R}.", won: "The wanderer has moved on.", lost: "The wanderer has moved on." },
    stages: [{ id: "live", name: "Wandering", ms: 12 * 60e3, goal: null }, { id: "resolution", name: "Gone", ms: 60e3, goal: null }],
  },
  emergency: {
    name: "Emergency Protection", tier: "minor", icon: "wave", village: 1, need: 1, every: [50 * 60e3, 100 * 60e3], gap: [2 * 3600e3, 4 * 3600e3], vilCd: 4 * 3600e3, weight: 3,
    diff: "Medium", reqTxt: "Reach the caravan and protect it.", rewardTxt: "Village and Tidewardens reputation, ryo.",
    ann: { live: "EMERGENCY: A {V} supply caravan is under ambush! Protect it!", won: "The caravan reached the {V} safely.", lost: "The caravan was lost." },
    stages: [{ id: "live", name: "Protect", ms: 8 * 60e3, goal: "escort", base: 12, per: 4, cap: 60, txt: "Beat the ambushers before the caravan's guards fall." }, { id: "resolution", name: "Resolution", ms: 60e3, goal: null }],
  },
  forbidden: {
    name: "Forbidden Territory", tier: "major", icon: "skull", village: 0, need: 1, every: [6 * 3600e3, 10 * 3600e3], gap: [8 * 3600e3, 12 * 3600e3], weight: 1,
    diff: "Extreme", reqTxt: "Lv 30+. Survive inside as long as you can.", rewardTxt: "World and combat reputation, the Forbidden Territory Survivor title.",
    ann: { live: "The seals over the {R} have failed. Forbidden Territory is open!", won: "The seals over the {R} close again.", lost: "The seals over the {R} close again." },
    stages: [{ id: "live", name: "Open", ms: 20 * 60e3, goal: null, txt: "Stay alive inside the ring. Elite horrors roam it." }, { id: "resolution", name: "Sealing", ms: 60e3, goal: null }],
  },
};
export const EVENT_CAPS = { major: 1, minor: 2, participants: 120, history: 40, killsPerMin: 40, dmgPerSec: 30000, claimR: 260 };

/* where village-free events happen (all checked clear of villages, roads and sites in test/hall_test.mjs) */
export const EVENT_SITES = [
  { id: "ruin_ashgrove", name: "Ashgrove Hollow", r: 24, at: [1020, -760], region: "Wildlands" },
  { id: "ruin_saltcave", name: "Salt Caves", r: 24, at: [2560, 1100], region: "Saltwind Coast" },
  { id: "ruin_dunes", name: "Buried Spire", r: 24, at: [-2420, 2300], region: "Glass Dunes" },
  { id: "ruin_frost", name: "Frozen Stair", r: 24, at: [-1300, -2700], region: "Frostcrown Range" },
  { id: "field_amber", name: "Amberfield Crossing", r: 60, at: [2100, 2600], region: "Amberfield Plains" },
  { id: "field_cedar", name: "Cedarfall Meadow", r: 60, at: [-2600, -450], region: "Cedarfall Highlands" },
  { id: "field_reed", name: "Reedmarsh Flats", r: 60, at: [-200, 2700], region: "Reedmarsh Delta" },
  { id: "camp_rust", name: "Rustspire Basin", r: 80, at: [-2350, -1900], region: "Rustspire Canyons" },
  { id: "camp_dusk", name: "Duskpine Clearing", r: 70, at: [1900, -2700], region: "Duskpine Forest" },
];
export const MERCHANT_GOODS = [
  { item: "chakraore", qty: 2, price: 2400 }, { item: "healpill", qty: 5, price: 900 }, { item: "chakrapill", qty: 4, price: 1100 },
  { item: "herb", qty: 10, price: 500 },
];

/* legendary beasts: original creatures, one place each, their own condition */
export const BEASTS = {
  hoshikui: {
    name: "Hoshikui, the Star-Eating Moth", region: "Frostcrown Range", at: [-700, -3050], r: 70, cd: 30 * 3600e3, cond: "night", condTxt: "Only under the night sky (server night hours).",
    hpBase: 420000, hpPer: 140000, look: { body: "moth", c1: 0x1c2140, c2: 0x9fc4ff, glow: 0xd8f0ff },
    moves: ["Starfall Dust (wide slowing cloud)", "Eclipse Dive (telegraphed line)", "Moonlit Scales (reflects jutsu for 4 s)", "Constellation Cage (ring of falling stars)"],
    reward: { ryo: 9000, xp: 20000, items: [["chakraore", 6]] }, first: "Starbound",
  },
  gajumaru: {
    name: "Gajumaru, the Thousand-Root Stag", region: "Duskpine Forest", at: [2200, -2100], r: 80, cd: 30 * 3600e3, cond: "calm", condTxt: "Only when no village has fallen in the last 12 hours.",
    hpBase: 480000, hpPer: 150000, look: { body: "stag", c1: 0x2b3a1f, c2: 0x9fe07a, glow: 0xd6ff9a },
    moves: ["Root Prison (roots erupt under you)", "Antler Charge (long telegraphed charge)", "Spore Bloom (healing field for the stag; break it)", "Forest's Wrath (enrage under 25%)"],
    reward: { ryo: 9000, xp: 20000, items: [["herb", 20], ["chakraore", 4]] }, first: "Rootbreaker",
  },
  raikaku: {
    name: "Raikaku, the Storm-Horned Serpent", region: "Wildlands", at: [1500, -1150], r: 80, cd: 30 * 3600e3, cond: "crowd", condTxt: "Only when 3 or more shinobi are online.",
    hpBase: 520000, hpPer: 170000, look: { body: "serpent", c1: 0x1a2a4a, c2: 0x7fd8ff, glow: 0xffffa0 },
    moves: ["Chain Lightning (jumps between nearby players)", "Coil Crush (ring)", "Storm Breath (cone)", "Thunderhead (marks a player; spread out)"],
    reward: { ryo: 10000, xp: 22000, items: [["chakraore", 6]] }, first: "Stormbreaker",
  },
  shinkiro: {
    name: "Shinkiro, the Mirage Scorpion", region: "Glass Dunes", at: [-2700, 2650], r: 80, cd: 30 * 3600e3, cond: "season", condTxt: "Only in even season weeks (the dry weeks).",
    hpBase: 460000, hpPer: 150000, look: { body: "scorpion", c1: 0x5a3a1a, c2: 0xffd08a, glow: 0xfff0c0 },
    moves: ["Mirage Clones (3 fakes; strike the real one)", "Glass Sting (heavy single target)", "Sandsea Burrow (vanish, erupt under a player)", "Heat Shimmer (blurs vision)"],
    reward: { ryo: 9500, xp: 21000, items: [["chakraore", 5]] }, first: "Mirage Hunter",
  },
  rimefang_elder: {
    name: "Elder Rimefang, the Frozen Maw", region: "Northern Rimewastes", at: [300, -2650], r: 80, cd: 36 * 3600e3, cond: "frost", condTxt: "Only on frost nights: server night hours in the odd (cold) season weeks.",
    hpBase: 500000, hpPer: 160000, look: { body: "wolf", c1: 0xcfe2f0, c2: 0x6f93b8, glow: 0xa8ecff }, b107: "rimefang_elder",
    moves: ["Glacier Howl (cone that slows)", "Frozen Maw (leaping bite, telegraphed circle)", "Rime Pack (calls 2 Rimefang)", "Whiteout (ring blizzard; stay inside the gap)"],
    reward: { ryo: 9500, xp: 21000, items: [["chakraore", 5], ["herb", 10]] }, first: "Frostbane",
  },
};
/* up107 bestiary ids (window.SL.b107), used when that module is in the game; otherwise our own models stand in.
   B107_RAIDERS: the event fodder per event type. NEM_BASES: what a nemesis fights like (picked once, from its seed). */
export const B107_RAIDERS = { invasion: ["ronin", "skirmisher", "duelist"], rogue: ["ronin", "drifter"], forbidden: ["sentinel", "duelist"], emergency: ["ronin", "skirmisher"], clanwar: ["drifter", "duelist"] };
export const NEM_BASES = ["ronin", "duelist", "drifter", "sentinel", "skirmisher", "thornknight"];
/* invasion commanders and world bosses (original) */
export const COMMANDERS = [
  { id: "vurok", name: "Vurok of the Ashen Covenant", look: { c1: 0x2a1410, c2: 0xff6a3a }, epithet: "Ash-Banner Warlord" },
  { id: "seira", name: "Seira the Cinder Widow", look: { c1: 0x1a0d1a, c2: 0xff4d8a }, epithet: "Covenant Assassin-General" },
  { id: "dorran", name: "Dorran Ironmaw", look: { c1: 0x1f1f24, c2: 0xc0c9d8 }, epithet: "Siege Breaker of the Covenant" },
  /* up107 bodies (Crimson Thornknight, Hellhorn Brute, Graveseam Hulk) leading the Covenant; our look is the stand-in without up107 */
  { id: "thornknight", name: "The Crimson Thornknight", look: { c1: 0x3a0c10, c2: 0xff4a4a }, epithet: "Covenant Vanguard", b107: "thornknight", escort: 2 },
  { id: "hellhorn", name: "Hellhorn Brute", look: { c1: 0x2a1208, c2: 0xff8a2a }, epithet: "Covenant Breaker-Beast", b107: "hellhorn", escort: 2 },
  { id: "graveseam", name: "Graveseam Hulk", look: { c1: 0x1c2018, c2: 0x9ab27a }, epithet: "Covenant Grave-Warden", b107: "graveseam", escort: 2 },
];
export const WORLD_BOSSES = [
  { id: "tetsurai", name: "Tetsurai, the Iron Monsoon", look: { c1: 0x20242c, c2: 0x7fb4ff } },
  { id: "kagekui", name: "Kagekui, the Shade Glutton", look: { c1: 0x0d0a14, c2: 0x9a6bff } },
];

/* ---------------------------------------------------------------- nemesis */
export const NEM_CAPS = { active: 3, newPerDay: 1, encounterGapMs: 3 * 60e3, ticketMs: 20 * 60e3, minFightMs: 20e3, history: 12, ended: 10, dailyRepeat: 3 };
export const NEM_STAGES = [
  { id: 0, name: "First Encounter", hp: 1.0, dmg: 1.0, abil: 1, look: "plain", aggro: 0.4 },
  { id: 1, name: "Recognized Rival", hp: 1.25, dmg: 1.1, abil: 2, look: "scar", aggro: 0.55, need: 1 },
  { id: 2, name: "Personal Rivalry", hp: 1.5, dmg: 1.2, abil: 3, look: "cloak", aggro: 0.7, need: 3 },
  { id: 3, name: "Dangerous Adversary", hp: 1.8, dmg: 1.32, abil: 4, look: "mask", aggro: 0.85, need: 5 },
  { id: 4, name: "Legendary Nemesis", hp: 2.2, dmg: 1.45, abil: 5, look: "aura", aggro: 1, need: 7 },
];
/* caps: a nemesis is scaled from the CONTENT level of the place it fights in, never from the player's power */
export const NEM_SCALE = { hpCap: 2.4, dmgCap: 1.6, lvlOver: 2, lvlCap: 160, counterCap: 2, counterMitig: 0.25 };
export const PERSONALITIES = {
  hunter: { name: "Hunter", desc: "Searches for you. May ambush you on the roads outside villages.", ambush: 0.18, keepDist: 0, enrage: 0, stealth: 0, home: 0, icon: "paw" },
  strategist: { name: "Strategist", desc: "Studies you. Its counters hit harder and it sets traps.", ambush: 0.05, keepDist: 1, enrage: 0, stealth: 0, home: 0, counterMul: 1.25, icon: "eye" },
  berserker: { name: "Berserker", desc: "Pure aggression. Low guard, hits hard, enrages when hurt.", ambush: 0.1, keepDist: 0, enrage: 0.4, stealth: 0, home: 0, icon: "flame" },
  assassin: { name: "Assassin", desc: "Strikes from stealth. Vanishes once when badly hurt.", ambush: 0.12, keepDist: 0, enrage: 0, stealth: 1, home: 0, icon: "dagger" },
  guardian: { name: "Guardian", desc: "Holds a place for its faction. It never hunts you; you must find it.", ambush: 0, keepDist: 0, enrage: 0, stealth: 0, home: 1, icon: "shield" },
};
/* habits the game sees; each maps to a counter the nemesis learns (mitigation only, never immunity) */
export const HABITS = {
  jutsu: { name: "Jutsu-heavy", counter: "Chakra Ward", txt: "takes 25% less jutsu damage in short windows" },
  melee: { name: "Close combat", counter: "Iron Guard", txt: "parries the first hit of each combo" },
  ranged: { name: "Keeps distance", counter: "Shadow Step", txt: "closes distance with a telegraphed dash" },
  dodge: { name: "Dodges a lot", counter: "Delayed Strike", txt: "feints, then strikes late" },
  clones: { name: "Uses clones", counter: "Clone Sweep", txt: "a wide sweep that pops clones" },
};
export const NEM_NAMES = {
  first: ["Kaien", "Rusen", "Mokuro", "Ishiba", "Tsurane", "Hagane", "Sekka", "Yomi", "Garaku", "Nagi", "Zenpa", "Kurou", "Akashi", "Fuyuha", "Torai", "Meiren"],
  epi: ["the Unforgiving", "Ash-Tongue", "of the Broken Lantern", "the Patient Knife", "Thousand Scars", "the Grey Wolf", "Ember-Eyed", "the Mirror", "Who Waits", "the Last Ronin", "Iron-Wrapped", "of Seven Debts"],
};
export const NEM_ORIGINS = {
  defeat: "It struck you down in a special encounter and will boast of it.",
  faction: "Sent by the faction you keep attacking.",
  escape: "You escaped it. It has not stopped looking.",
  returned: "You defeated it once. It came back.",
  rivalry: "A rival who challenged you openly.",
};
export const NEM_REWARDS = {
  stage: { ryo: [800, 1600, 2600, 4000, 6000], xp: [1500, 3000, 5000, 8000, 12000] },
  final: { ryo: 15000, xp: 30000, items: [["chakraore", 8]], gear: "Rival's Keepsake" },
  repeatMul: [1, 0.5, 0.25, 0],   /* 1st, 2nd, 3rd... win at the same stage within a day */
};
export const STORYLINES = {
  lantern_debt: { name: "The Debt of the Broken Lantern", faction: "lantern", steps: [
    { id: "s1", txt: "A Syndicate enforcer marks you for the money its bosses lost.", goal: "encounter" },
    { id: "s2", txt: "Torn orders point to a hideout. Gather 3 clues.", goal: "clues", n: 3 },
    { id: "s3", txt: "Storm the hideout and face the enforcer.", goal: "revenge" },
    { id: "s4", txt: "Kneeling, it offers the ledger of debts. End it, or let it walk.", goal: "choice" },
  ] },
  mirror_pupil: { name: "The Mirror Pupil", faction: null, steps: [
    { id: "s1", txt: "A young rival copies your style and challenges you.", goal: "encounter" },
    { id: "s2", txt: "It beat its old master with your moves. Find where it trains.", goal: "clues", n: 4 },
    { id: "s3", txt: "Duel it at its training ground.", goal: "revenge" },
    { id: "s4", txt: "It asks to learn from you. Accept a truce, or finish the duel.", goal: "choice" },
  ] },
  ashen_ashes: { name: "Ashes of the Covenant", faction: "ashen", steps: [
    { id: "s1", txt: "A commander you broke returns, burned and furious.", goal: "encounter" },
    { id: "s2", txt: "It hunts you between invasions. Survive 2 encounters.", goal: "wins", n: 2 },
    { id: "s3", txt: "Find its war camp (3 clues).", goal: "clues", n: 3 },
    { id: "s4", txt: "Burn the camp and end the Covenant's champion.", goal: "revenge" },
  ] },
};
export const LAIRS = [
  { id: "lair_ridge", region: "Frostcrown Range", at: [-1100, -2900] }, { id: "lair_mesa", region: "Red Mesa Badlands", at: [-1050, -100] },
  { id: "lair_marsh", region: "Reedmarsh Delta", at: [900, 2900] }, { id: "lair_dusk", region: "Duskpine Forest", at: [2400, -2000] },
  { id: "lair_cedar", region: "Cedarfall Highlands", at: [-2850, 300] }, { id: "lair_coast", region: "Saltwind Coast", at: [2800, 200] },
];
export const CLUE = { searchR: [600, 320, 160], lairAt: 3, chanceTalk: 0.08, chanceKill: 0.03, chanceEvent: 0.35 };

/* ---------------------------------------------------------------- Hall of Legends */
/* the building: east of the Leaf, between the Lakeside Road and the North Road, clear of every site (see tests) */
export const HALL = { x: 700, z: -380, yaw: -2.25, hw: 26, hd: 20, name: "Hall of Legends", region: "Wildlands", statues: 8 };
export const HALL_CATS = [
  { id: "combat", name: "Combat Legends", stat: "combatScore", desc: "Bosses, elites and event kills." },
  { id: "weapons", name: "Weapon Masters", stat: "weaponScore", desc: "Highest weapon mastery and Living Weapon resonance.", dep: "weapons" },
  { id: "clans", name: "Clan Legends", stat: "clanScore", desc: "Top clans by the reputation and wars of their members." },
  { id: "explore", name: "World Explorers", stat: "exploreScore", desc: "Regions, ruins and forbidden territory." },
  { id: "hunters", name: "Legendary Hunters", stat: "hunterScore", desc: "Legendary beasts, world bosses and nemeses ended." },
  { id: "season", name: "Seasonal Champions", stat: "seasonScore", desc: "Legacy points earned this season." },
];
/* strict statue rules: ALL must hold, checked by the server (statueOk in legacy_core.js) */
export const STATUE_RULES = {
  minLegacy: 25000,            /* lifetime legacy points */
  legendaryTitles: 2,          /* own at least 2 legendary-or-mythic Legacy titles */
  oneOf: [["beasts", 1], ["nemEnded5", 1], ["lastStand", 1]],   /* and a world-class deed */
  rep: 3500,                   /* Legendary in at least one village or the World category */
  noBan: true, maxStatues: 8, minDaysPlayed: 3,
};
export const SEASON = { ms: 28 * 24 * 3600e3, epoch0: Date.UTC(2026, 11, 1), history: 12 };
/* legacy points: one number for the Hall and seasons, from the server's own records */
export const LEGACY_POINTS = { evParticip: 40, evTop: 60, invWon: 150, beast: 400, worldboss: 250, nemStage: 120, nemEnd: 600, ruin: 60, title: { rare: 50, epic: 150, legendary: 400, mythic: 900 }, repTier: [0, 50, 150, 400, 1000] };

/* ---------------------------------------------------------------- profile / privacy / storage */
export const PRIVACY_DEFAULT = { pub: true, rep: true, nem: true, timeline: true, hall: true };
export const TIMELINE_CAP = 60;
/* server storage keys and caps (also documented in README) */
export const STORE = {
  rec: "lgp:",                 /* per player record, key = device key; written at most once per 20 s per player (batched) */
  world: "lgw",                /* live events + schedule + cooldowns; written on stage changes only */
  hall: "lgh",                 /* hall boards + statues + seasons; written at most once a minute when dirty */
  recCap: 6000,                /* max players with a record (oldest inactive dropped from the index) */
  recBytes: 6000,              /* max JSON size of one record */
  flushMs: 20000, hallFlushMs: 60000,
};
