/* help123_data.js (up123): the Guidebook's categories and articles.
   Body markup, one block per line:
     ## heading      - bullet      ! tip      !! warning      ? not in the game yet (honest note)
     @token          live block filled from the running game (see help123.js LIVE)
     anything else   a paragraph.  {k:action} in any line = the player's live key for that action.
   Facts come from the game's own code and data (m159). Nothing here invents a system: where the spec asked for something
   the game doesn't have, the article says so in a "?" note. Shelved systems are gated (gate: "marks"). */

export const CATS = [
  { id: "start", name: "Getting Started", icon: "start", blurb: "Your first hour as a shinobi." },
  { id: "controls", name: "Controls", icon: "controls", blurb: "Keys, touch buttons and the camera." },
  { id: "prog", name: "Progression & Leveling", icon: "prog", blurb: "XP, levels, ranks and points." },
  { id: "combat", name: "Combat", icon: "combat", blurb: "Fighting rogues, bosses and players." },
  { id: "stats", name: "Stats", icon: "stats", blurb: "What every attribute does." },
  { id: "jutsu", name: "Jutsu", icon: "jutsu", blurb: "Learning, equipping and mastering techniques." },
  { id: "clans", name: "Clans & Bloodlines", icon: "clans", blurb: "Clan rolls, rarities and passives." },
  { id: "natures", name: "Nature Transformations", icon: "natures", blurb: "The elements you can wield." },
  { id: "villages", name: "Villages", icon: "villages", blurb: "The five playable villages." },
  { id: "missions", name: "Missions & Activities", icon: "missions", blurb: "Missions, bounties and rewards." },
  { id: "academy", name: "Academy & Exams", icon: "academy", blurb: "Trials, exams and rank-ups." },
  { id: "summons", name: "Summons", icon: "summons", blurb: "Contracts with animal allies." },
  { id: "inventory", name: "Inventory & Equipment", icon: "inventory", blurb: "Items, gear and rarity." },
  { id: "shop", name: "Shop & Currency", icon: "shop", blurb: "Ryo, Shinobi Tokens, codes and the Item Shop." },
  { id: "injuries", name: "Injuries", icon: "injuries", blurb: "Wounds, recovery and lasting scars." },
  { id: "marks", name: "Mystic Marks", icon: "marks", blurb: "Marks and their powers.", gate: "marks" },
  { id: "transform", name: "Transformations", icon: "transform", blurb: "Gates, forms and power-ups." },
  { id: "map", name: "Map & Exploration", icon: "map", blurb: "Where things are and how to get there." },
  { id: "pvp", name: "Tournaments & PvP", icon: "pvp", blurb: "Brackets, duels and the ring." },
  { id: "crafting", name: "Crafting", icon: "crafting", blurb: "Materials, recipes and the forge." },
  { id: "awards", name: "Awards & Achievements", icon: "awards", blurb: "Achievements and titles." },
  { id: "settings", name: "Settings", icon: "settings", blurb: "Graphics, audio, camera and more." },
  { id: "faq", name: "FAQ & Troubleshooting", icon: "faq", blurb: "Fixes for common problems." }
];

// [id, title, intro, body, keywords, related ids (optional), extra (optional: {gate})]
const A = [];
const a = (cat, id, title, intro, body, kw = "", rel = [], x = {}) => A.push({ cat, id, title, intro, body: body.trim(), kw, rel, ...x });

/* ============================================================ 1. Getting Started */
a("start", "welcome", "Welcome to Shinobi Legacy",
  "A 3D shinobi RPG you play in the browser: train, take missions, roll a clan, learn jutsu and grow from Academy Student to the top rank.",
  `## What you do
- Pick a look, a village and roll your clan when you create your character.
- Take missions from the Mission Board, hunt bounties and fight bosses for XP and ryo.
- Spend points in the Skill Tree, learn jutsu and level them up by using them.
- Pass the exams to climb the ranks.
@player
! New here? Read Your First Steps and New Player Tips next.`,
  "intro overview start begin game about", ["first-steps", "new-tips", "create-char"]);
a("start", "create-char", "Creating Your Character",
  "Character creation sets your look, your village, your clan and your starting element.",
  `## The steps
- Choose your look: body, hair, outfit and colours.
- Pick your home village. It decides where you start and the colours of your world.
- Roll your clan. You get free rerolls on this screen before you confirm.
- Your nature (element) is set here too; more natures awaken later in the Academy Trials.
@freererolls
## You start with
@starter
! Rarer clans are less likely on each roll. See Clan Rolls & Clan Rarity for the live odds.`,
  "create new character customize look reroll clan start", ["clan-rolls", "choose-village", "free-rerolls"]);
a("start", "choose-village", "Choosing Your Village",
  "Your home village is where you start, where its shops and people are, and the colours your world is built in.",
  `@villagelist
## Can I switch later?
Yes. Use the Village option when you customise your character. Switching rebuilds the world in that village's colours and moves you to its plaza.
You can also visit other villages without moving: open the Map and use Travel. Your home village stays the same.
? The game doesn't give villages different stat bonuses or passives. Pick the one whose look, people and quests you like.`,
  "village home choose pick leaf sand mist cloud stone switch", ["village-travel", "vill-leaf", "fast-travel"]);
a("start", "clan-rolls", "Clan Rolls & Clan Rarity",
  "Your clan is rolled at random. Each clan has a rarity tier, and rarer tiers come up less often.",
  `## How a roll works
Every clan in the pool has a weight. A roll picks one clan, so a clan's chance is its weight divided by the total of all weights.
@clanodds
## Changing your clan
- Free rerolls on the create screen.
- A Clan Spin Scroll gives one reroll: use it in Menu, Clan, Reroll clan.
- You earn a Clan Spin Scroll at every rank-up, and the shop sells them.
! These odds are for a plain roll. Luck boosts from items or events can change them.`,
  "clan roll reroll rarity odds chance tier common rare legendary mythical spin", ["clan-rerolls", "spin-scrolls", "clan-rarities", "free-rerolls"]);
a("start", "first-steps", "Your First Steps",
  "A short path through your first session.",
  `- Talk to the people in your village plaza ({k:interact}). Your village's welcome quest is a good first mission.
- Visit the Mission Board (yellow on the map) and take a D-rank mission.
- Try the Training Ground (tan on the map) to raise your training bonus.
- Spend your points in the Skill Tree ({k:stats}).
- Equip your jutsu on the bar and cast them with the number keys.
- When you reach the level for Genin, take the exam in the Exams tab.
@player`,
  "first steps beginner begin tutorial what to do start quest", ["new-tips", "mission-system", "academy-overview"]);
a("start", "saving", "Saving & Loading Progress",
  "Your progress saves on its own, in this browser on this device.",
  `## Autosave
Progress autosaves every 30 seconds and after missions and level-ups.
## Manual save
In the game menu, the System tab has Save game, Load last save, and Save & quit to main menu.
## Save slots
The main menu's Save Slots holds up to 5 characters. The first 3 are free; the others open once any of your characters reaches the top rank, or if that slot already exists.
## Another device
Use Cloud Save on the main menu (or the cloud option in game) with your cloud code and PIN.
!! Saves live in this browser. Clearing site data removes them unless you use Cloud Save.`,
  "save load autosave progress slot slots cloud device lost backup", ["progress-not-saving", "first-steps"]);
a("start", "new-tips", "New Player Tips",
  "Quick habits that make the early game smoother.",
  `- A three-hit combo, then a heavy strike. Rhythm wins fights.
- Dodge through attacks, not away from them: a dodge gives a short moment where hits can't land.
- Keep healing pills on hand ({k:pill}). You start with a few.
- Use jutsu often: every cast adds mastery, which makes that jutsu stronger and faster.
- Daily missions and the shop's free rewards are easy extra income.
- Track a mission so its marker shows on your HUD.
! Lost? Open the Map ({k:map}). Yellow is the Mission Board, pink is the Shop, tan is the Training Ground.`,
  "tips beginner advice new player help early", ["first-steps", "basic-combat", "efficient-prog"]);

/* ============================================================ 2. Controls */
a("controls", "pc-controls", "PC Controls",
  "Every key below is read from your own settings, so it shows your current bindings.",
  `@keys:all
! Change any key in Settings, Controls. The Guidebook key ({k:help123}) can be changed there too.`,
  "pc keyboard keys keybinds bindings hotkeys mouse controls", ["ui-shortcuts", "combat-controls", "set-controls"]);
a("controls", "mobile-controls", "Mobile Controls",
  "On phones and tablets the game shows touch buttons instead of keys.",
  `- Left thumb: the joystick moves you.
- Right side: attack, heavy, dodge, jump, block, throw and pill buttons.
- Jutsu buttons sit above them. The flip button switches between slots 1 to 5 and 6 to 10.
- Top row: the menu wheel, Shift lock, swap shoulder and (with eyes) the eye toggle.
- The ? button opens this Guidebook.
! Button size and opacity are in Settings, Controls.`,
  "mobile phone touch tablet joystick buttons", ["camera-controls", "mobile-settings"]);
a("controls", "camera-controls", "Camera Controls",
  "Turn the camera with the mouse on PC, or by dragging the right side of the screen on touch.",
  `- Sensitivity and Invert Y are in Settings.
- Shift lock ({k:shiftlock}) keeps the camera behind you and turns you with it.
- Swap shoulder ({k:shiftside}) moves the camera to your other shoulder while Shift lock is on.`,
  "camera mouse look sensitivity invert shift lock shoulder", ["lock-on", "set-camera"]);
a("controls", "movement", "Movement",
  "Walk with your movement keys. Your speed grows with Agility.",
  `@keys:move
Base speed is 7, plus 0.12 for every point of Agility, up to a cap of 14.`,
  "move walk run speed wasd", ["sprinting", "jumping", "dodging-c", "stat-agi"]);
a("controls", "sprinting", "Sprinting",
  "How to move faster.",
  `? There's no sprint key in the game yet. Speed comes from Agility, some clan passives and gear; Dodge ({k:dodge}) is the quick burst.`,
  "sprint run fast faster speed", ["movement", "stat-agi", "dodging-c"]);
a("controls", "jumping", "Jumping",
  "Press {k:jump} to jump.",
  `- Jumping clears low obstacles and helps you reach ledges.
!! A leg injury limits running and jumping until it heals.`,
  "jump space air", ["movement", "injury-effects"]);
a("controls", "lock-on", "Lock-On",
  "Keeping your aim on one target.",
  `? There's no lock-on target key in the game yet. Use Shift lock ({k:shiftlock}) to keep the camera behind you and face where you aim.`,
  "lock on target aim focus", ["camera-controls"]);
a("controls", "blocking-c", "Blocking",
  "Hold {k:block} to block.",
  `Hold it while an enemy attacks to guard, then let go to strike back.
! See Combat, Blocking for when to block and when to dodge.`,
  "block guard defend hold", ["blocking", "dodging-c"]);
a("controls", "dodging-c", "Dodging",
  "Press {k:dodge} to dodge.",
  `A dodge costs 20 stamina and gives about a third of a second where hits can't land.`,
  "dodge roll dash evade iframes stamina", ["dodging", "stamina"]);
a("controls", "combat-controls", "Combat Controls",
  "The keys you use in a fight.",
  `@keys:combat
## Jutsu bar
@keys:jutsu
## Clan bar
@keys:clan
## Sword
Draw or sheathe your sword with {k:sheath}. Sword arts need the sword drawn.`,
  "combat keys attack light heavy throw jutsu cast digits numbers sheath sword", ["basic-combat", "pc-controls"]);
a("controls", "ui-shortcuts", "UI Shortcuts",
  "Keys that open menus.",
  `@keys:menus
- Guidebook (this help): {k:help123}
- Esc closes the open window.`,
  "menu shortcut inventory map tab escape esc help f1", ["pc-controls", "faq-controls"]);

/* ============================================================ 3. Progression */
a("prog", "leveling", "How Leveling Works",
  "Earn XP to level up. Each level gives points to spend in the Skill Tree.",
  `@level
- Each level gives +3 points.
- Some milestone levels give bonus skill points.
- Your health and chakra also grow a little with every level.
! Your rank isn't only level: from Genin up you also pass an exam.`,
  "level leveling xp experience points level up", ["xp-guide", "level-cap", "stat-points"]);
a("prog", "xp-guide", "XP Guide",
  "Where XP comes from and how much each level needs.",
  `## How much XP a level needs
XP to go from level n to the next is 60 times n to the power of 1.5, rounded.
@xptable
## Where XP comes from
- Missions, bounties and quests.
- Defeating rogues and bosses.
- Exams.
- A Scroll of Wisdom gives +800 XP.`,
  "xp experience exp gain farm how much", ["leveling", "efficient-prog", "mission-rewards"]);
a("prog", "level-cap", "Level Cap — Level 1000",
  "The highest level is 1000.",
  `@cap
## After the cap
At level 1000 you can Rebirth. It resets you to level 1 and gives +50 points. Rebirth ranks run from F up to Max.
! You can also Rebirth early by paying the Rebirth cost shown in the game.`,
  "level cap max maximum 1000 rebirth limit", ["leveling", "higher-rank"]);
a("prog", "rank-prog", "Rank Progression",
  "Your rank shows how far you've come. Each rank has a minimum level.",
  `@ranks
## Ranking up
Reach the level, then pass that rank's exam in the Exams tab. You get a Clan Spin Scroll and an Element Spin Scroll at every rank-up.`,
  "rank ranks progression promote rank up genin chunin jonin", ["academy-to-genin", "chunin-prog", "rank-advance"]);
a("prog", "academy-to-genin", "Academy to Genin",
  "Everyone starts as an Academy Student.",
  `- Finish the Academy Trials (see Academy & Exams).
- Reach level 3, then pass the Genin exam: defeat 3 enemies, hit the training dummies 5 times and beat the examiner.
- The exam rewards 150 ryo and 300 XP.`,
  "academy genin first rank student", ["academy-overview", "genin-exam", "rank-prog"]);
a("prog", "chunin-prog", "Chunin Progression",
  "The second rank.",
  `Reach level 6, then pass the Chunin exam: defeat 6 enemies, finish a Mission Desk mission and beat the level 7 examiner. Rewards: 400 ryo and 780 XP.`,
  "chunin rank exam second", ["chunin-exams", "rank-prog"]);
a("prog", "jonin-prog", "Jonin Progression",
  "The third rank.",
  `Reach level 10, then pass the Jonin exam: defeat 10 enemies, finish a bounty and beat the level 11 examiner. Rewards: 800 ryo and 1,500 XP.
Each village also has a village trial for Jonin.`,
  "jonin rank exam third", ["rank-advance", "bounties"]);
a("prog", "higher-rank", "Higher Rank Progression",
  "Above Jonin.",
  `- Special Jonin: level 14, defeat 14 enemies and bring 3 Moonleaf Herbs. Rewards: 1,200 ryo and 2,800 XP.
- ANBU: level 18, defeat 18 enemies and finish 2 bounties.
- The top rank opens at level 25.
After that, keep levelling to 1000 and Rebirth.`,
  "special anbu top rank higher", ["rank-prog", "level-cap"]);
a("prog", "stat-points", "Stat Points",
  "Points you earn and spend to make your character stronger.",
  `- +3 points every level, +50 for every Rebirth, plus bonus skill points at milestone levels.
- Spend them in the Skill Tree ({k:stats}): attributes and skill nodes.
- You can hold up to 3,000 points.
## Respec
You get one free reset. After that a reset costs 500 ryo plus 100 per level (at most 200,000).
@player`,
  "stat points skill points spend skill tree respec reset attributes", ["stats-overview", "leveling", "stat-str"]);
a("prog", "training", "Training",
  "Training courses give a lasting bonus.",
  `- Courses: Taijutsu Gauntlet, Ninjutsu Kata, Shuriken Range and Genjutsu Labyrinth, at the Training Ground.
- Each course levels up its own bonus: +1.2% per level, up to 60%.
- After a run there's a 90 second wait before the next.
- Each village also has its own timed course.`,
  "training train ground course gauntlet kata range labyrinth bonus", ["training-areas", "efficient-prog"]);
a("prog", "efficient-prog", "Efficient Progression",
  "Getting stronger without wasting time.",
  `- Chain missions on the board: daily missions and village quests stack up fast.
- Take a bounty while you do missions in the same area.
- Run training courses between missions.
- Use the same jutsu often to max their mastery.
- Read Scrolls of Wisdom (+800 XP) and Scrolls of Mastery (+5 skill points) when you find them.`,
  "efficient fast grind farm best way level fast", ["xp-guide", "daily-missions", "jutsu-mastery"]);

/* ============================================================ 4. Combat */
a("combat", "basic-combat", "Basic Combat",
  "Light attacks, heavy attacks, jutsu and a good dodge.",
  `- Light attack ({k:light}) is fast. Heavy attack ({k:heavy}) hits harder.
- Throw shuriken with {k:throw}.
- Cast jutsu from your bar with the number keys.
- Block ({k:block}) or dodge ({k:dodge}) incoming hits.
! A three-hit combo, then a heavy strike. Rhythm wins fights.`,
  "combat fight attack basics", ["melee", "combos", "dodging"]);
a("combat", "melee", "Melee Combat",
  "Close-range hits with your fists or weapon.",
  `Melee damage grows with Strength (+8% per point) and your weapon. Critical hits come from Agility.
@stat:meleeMul`,
  "melee taijutsu punch kick close strength", ["combos", "stat-str", "weapons-c"]);
a("combat", "combos", "Combos",
  "String attacks together.",
  `Chain light attacks, then finish with a heavy. Mix in a jutsu when the enemy staggers.
! Dodge through an attack and strike back right away.`,
  "combo chain string attacks", ["melee", "basic-combat"]);
a("combat", "blocking", "Blocking",
  "Hold {k:block} to guard against hits you can't dodge.",
  `Blocking is best against fast, close attacks. Big area jutsu are often better dodged.`,
  "block guard defend", ["dodging", "blocking-c"]);
a("combat", "dodging", "Dodging",
  "A dodge ({k:dodge}) moves you and makes you briefly untouchable.",
  `- Costs 20 stamina.
- About 0.35 seconds where hits can't land.
- Some clans make that window longer.
! Dodge through attacks, not away from them.`,
  "dodge evade roll iframes", ["stamina", "dodging-c"]);
a("combat", "chakra", "Chakra Management",
  "Jutsu cost chakra. Run out and you can't cast.",
  `@stat:maxChakra
@stat:chakraRegen
- A chakra pill restores chakra.
- Mastery level 7 and above cuts a jutsu's chakra cost by 10%.`,
  "chakra mana energy regen run out", ["stat-chk", "chakra-costs", "consumables"]);
a("combat", "stamina", "Stamina Management",
  "Dodging uses stamina.",
  `@stat:maxStamina
@stat:staminaRegen
Stop dodging for a moment to let it refill.`,
  "stamina energy dodge tired", ["stat-agi", "stat-vit", "dodging"]);
a("combat", "cooldowns-c", "Cooldowns",
  "After you cast a jutsu it needs a short time before you can cast it again.",
  `- The jutsu bar shows the time left on each slot.
- Every mastery level cuts that jutsu's cooldown by 2%.
- Summons, transformations and some abilities have their own cooldowns.`,
  "cooldown timer wait recharge", ["jutsu-cooldowns", "jutsu-mastery"]);
a("combat", "weapons-c", "Weapons",
  "Your weapon slot changes your melee.",
  `- Equip weapons from your inventory.
- Kenjutsu skills need a sword or spear.
- Draw or sheathe a sword with {k:sheath}.
- Shuriken ({k:throw}) are ammo: buy or craft more.
- Weapon wheel ({k:wpnWheel}): hold, then release to equip.`,
  "weapon sword spear kunai shuriken equip kenjutsu", ["inv-weapons", "craft-weapons"]);
a("combat", "npc-combat", "NPC Combat",
  "Rogues, bandits and elites roam outside the villages.",
  `- Rogue camps are red on the map.
- Each village area has its own bandits around level 5 to 7, and a stronger elite.
- Rogues drop scrap, used in crafting.`,
  "npc enemy rogue bandit elite mobs camp", ["boss-battles", "materials"]);
a("combat", "pvp-combat", "PvP Combat",
  "Fighting other players' power.",
  `Tournaments pit you against other players' clones in the Tournament Ring. The faster clear wins.`,
  "pvp player versus duel", ["tourney-system", "duels"]);
a("combat", "boss-battles", "Boss Battles",
  "Bosses are tough fights with big rewards.",
  `- A boss kill gives 200 ryo, a Boss Fang and Chakra Ore.
- Your first kill also gives a Jade Knot Headband if your head slot is empty.
- A defeated boss returns after 60 seconds.
- Boss Contracts on the bounty board send you after specific bosses.`,
  "boss bosses fight reward fang ore", ["boss-locations", "boss-missions"]);

/* ============================================================ 5. Stats (one per real attribute + derived values) */
a("stats", "stats-overview", "How Stats Work",
  "You have four attributes. Each starts at 1 and can go up to 999.",
  `- Strength, Chakra, Agility and Vitality.
- Raise them with points in the Skill Tree ({k:stats}).
- Each one feeds the values below.
@statsnow`,
  "stats attributes overview str chk agi vit", ["stat-str", "stat-chk", "stat-agi", "stat-vit"]);
a("stats", "stat-str", "Strength",
  "Strength makes your melee hit harder.",
  `- Melee damage: +8% per point.
@stat:meleeMul
How to raise it: points in the Skill Tree; Taijutsu nodes train it too.`,
  "strength str melee damage power", ["melee", "stat-points"]);
a("stats", "stat-chk", "Chakra",
  "Chakra powers your jutsu.",
  `- Max chakra: +8 per point (plus 4 per level).
- Chakra regen: +0.15 per second per point.
- Jutsu damage: +7% per point.
@stat:maxChakra
@stat:jutsuMul
How to raise it: points in the Skill Tree; Chakra Control nodes.`,
  "chakra chk jutsu damage max regen", ["chakra", "stat-points"]);
a("stats", "stat-agi", "Agility",
  "Agility makes you faster and more precise.",
  `- Move speed: +0.12 per point (cap 14).
- Max stamina: +4 per point.
- Critical chance: +0.6% per point (cap 75%).
@stat:speed
@stat:crit
How to raise it: points in the Skill Tree; Mobility nodes.`,
  "agility agi speed crit critical stamina", ["movement", "stamina", "stat-points"]);
a("stats", "stat-vit", "Vitality",
  "Vitality keeps you alive.",
  `- Max health: +12 per point (plus 8 per level).
- Stamina regen: +0.8 per second per point.
@stat:maxHp
How to raise it: points in the Skill Tree; Defensive Techniques nodes.`,
  "vitality vit health hp max health tank", ["stamina", "stat-points"]);

/* ============================================================ 6. Jutsu */
a("jutsu", "jutsu-obtaining", "Obtaining Jutsu",
  "You learn jutsu from the Skill Tree, your clan, your elements and quests.",
  `@jutsucount
- Many jutsu are nodes in the Skill Tree.
- Your clan gives its own abilities.
- Elemental jutsu need that element.
- Open a locked jutsu in the Jutsu menu to see how to get it.`,
  "get learn obtain unlock new jutsu how", ["jutsu-req", "jutsu-locked", "elemental-jutsu"]);
a("jutsu", "jutsu-equipping", "Equipping Jutsu",
  "Put a jutsu you know on your bar to cast it.",
  `Open the Jutsu menu, pick a jutsu and choose a slot. Cast it with that slot's key.
@keys:jutsu`,
  "equip jutsu bar slot set assign", ["jutsu-slots", "jutsu-loadout"]);
a("jutsu", "jutsu-slots", "Jutsu Slots",
  "Your bar has 10 jutsu slots, on keys 1 to 9 and 0.",
  `On touch screens the flip button switches between slots 1 to 5 and 6 to 10.
Your clan's own abilities sit on a separate clan bar (Shift plus 1 to 4).`,
  "slots bar 10 keys number", ["jutsu-equipping"]);
a("jutsu", "jutsu-mastery", "Jutsu Mastery",
  "Every cast adds mastery XP to that jutsu.",
  `@mastery
- +3% damage and 2% shorter cooldown per mastery level.
- Level 7 and above: 10% less chakra.
- A Scroll of Mastery gives +5 skill points.`,
  "mastery level grandmaster master expert adept novice", ["cooldowns-c", "chakra-costs"]);
a("jutsu", "jutsu-rarity", "Jutsu Rarity",
  "The Jutsu menu shows each jutsu's rank.",
  `- Starter jutsu are Basic.
- Elemental jutsu grow from Uncommon to Rare to Epic as you go up their path.
- Clan and eye jutsu share their clan's rarity.`,
  "rarity rank tier rare epic legendary jutsu", ["clan-rarities", "elemental-jutsu"]);
a("jutsu", "chakra-costs", "Chakra Costs",
  "Each jutsu costs chakra to cast. The Jutsu menu shows the cost.",
  `Mastery level 7 and above cuts the cost by 10%. More Chakra means a bigger pool and faster regen.`,
  "chakra cost price mana", ["chakra", "jutsu-mastery"]);
a("jutsu", "jutsu-cooldowns", "Cooldowns",
  "Every jutsu has its own cooldown.",
  `Each mastery level cuts it by 2%. Rotate several jutsu so one is always ready.`,
  "cooldown timer", ["cooldowns-c", "jutsu-loadout"]);
a("jutsu", "elemental-jutsu", "Elemental Jutsu",
  "Elemental jutsu need that nature.",
  `@jutsuelements
See Nature Transformations for how to get elements.`,
  "element elemental fire water wind earth lightning nature release", ["nat-fire", "element-roll"]);
a("jutsu", "jutsu-req", "Jutsu Requirements",
  "What a jutsu can need before you can learn it.",
  `- A level or rank.
- The right element.
- A Skill Tree node (and the nodes before it).
- Your clan, for clan abilities.
The Jutsu menu shows what's missing for each one.`,
  "requirement requirements need level rank unlock", ["jutsu-locked", "jutsu-obtaining"]);
a("jutsu", "jutsu-locked", "Why Jutsu May Be Locked",
  "A locked jutsu is missing one of its requirements.",
  `- Not high enough level or rank.
- Missing its element.
- Its Skill Tree node isn't bought yet.
- It belongs to another clan.
! Open it in the Jutsu menu: it says how to get it.`,
  "locked lock grey can't use why jutsu", ["jutsu-req", "faq-jutsu"]);
a("jutsu", "jutsu-loadout", "Jutsu Loadout Tips",
  "Build a bar that covers every situation.",
  `- One fast, cheap jutsu for openers.
- One big hit for staggered enemies.
- One area jutsu for groups.
- Something that helps you escape or heal.
- Keep jutsu you're levelling on the bar so they gain mastery.`,
  "loadout build setup best tips bar", ["jutsu-equipping", "jutsu-mastery"]);

/* ============================================================ 7. Clans */
a("clans", "clan-system", "Clan System",
  "Your clan is your bloodline: a passive bonus, clan abilities and its own history.",
  `- Every clan has a passive that is always on.
- Clans have abilities on the clan bar (Shift plus 1 to 4).
- See your clan in Menu, Bloodline.
@myclan`,
  "clan bloodline system family", ["clan-rarities", "clan-passives", "clan-rerolls"]);
a("clans", "clan-rarities", "Clan Rarities",
  "Clans come in rarity tiers. Rarer tiers roll less often.",
  `@clanodds
! The tier shown here is the one used for rolling.`,
  "rarity tier common rare legendary mythical odds clan reroll", ["clan-rolls", "clan-rerolls", "secret-clans"]);
a("clans", "clan-passives", "Clan Passives",
  "Each clan's always-on bonus.",
  `@clanpassives`,
  "passive bonus clan buff", ["clan-system", "clan-abilities"]);
a("clans", "clan-abilities", "Clan Abilities",
  "Clan abilities sit on the clan bar.",
  `@keys:clan
Your clan's list is in Menu, Bloodline.`,
  "clan ability abilities skills bar", ["clan-specific", "clan-system"]);
a("clans", "secret-clans", "Secret Clans",
  "Clans above the normal tiers.",
  `@secretclans`,
  "secret hidden clan rare", ["clan-rarities", "limited-clans"]);
a("clans", "clan-rerolls", "Clan Rerolls",
  "Rolling a new clan.",
  `- Use a Clan Spin Scroll in Menu, Clan, Reroll clan. One scroll is one reroll.
- You earn one at every rank-up. The shop sells them too.
- New characters get free rerolls on the create screen.
!! A reroll replaces your current clan.`,
  "reroll re-roll spin new clan change clan", ["spin-scrolls", "free-rerolls", "clan-rolls"]);
a("clans", "free-rerolls", "Free Rerolls",
  "Free clan rerolls while you create your character.",
  `@freererolls
After that, rerolls use Clan Spin Scrolls.`,
  "free reroll create spin", ["clan-rerolls", "create-char"]);
a("clans", "spin-scrolls", "Spin Scrolls",
  "Scrolls that reroll your clan or an element.",
  `- Clan Spin Scroll: one clan reroll. Use it in Menu, Clan, Reroll clan.
- Element Spin Scroll: one element roll. Use it in Menu, Bloodline, Elements, Element Roll. You hold two elements and each slot rolls on its own.
- You earn one of each at every rank-up, and the shop sells them.
- Codes can give spins too.
@spinsowned`,
  "spin scroll scrolls reroll element roll clan spin", ["clan-rerolls", "element-roll", "redeem-codes"]);
a("clans", "clan-specific", "Clan-Specific Abilities",
  "Some clans unlock more: eyes, quests or special forms.",
  `- Clans with eyes add the eye keys ({k:eyes} to toggle).
- Some clans have their own clan quest in the game menu.
Check Menu, Bloodline for what your clan has.`,
  "clan specific special eyes quest", ["clan-abilities", "clan-system"]);
a("clans", "limited-clans", "Limited Clans",
  "Clans you can't roll normally.",
  `@limitedclans`,
  "limited event exclusive clan", ["secret-clans", "clan-rarities"]);

/* ============================================================ 8. Natures */
const nat = (id, el, name, extra) => a("natures", id, name,
  `${name} is one of the natures you can wield.`,
  `@nature:${el}
${extra}
- Your element gives bonus damage to jutsu of that nature.
- If your clan has an affinity for it, that damage is ×1.15 on top, the jutsu costs 15% less chakra and earns 1.5× XP.`,
  `${el} ${name.toLowerCase()} nature element release`, ["element-roll", "elemental-jutsu"]);
a("natures", "element-roll", "Getting Elements",
  "You hold two elements. Each slot rolls on its own.",
  `- Your two element slots start empty. The first roll in each slot is free.
- You can roll on the create screen (Spin) or later in the menu.
- The Academy Trials also reveal a chakra nature after stage 2. It is shown on your Academy diploma and never re-rolls.
- An Element Spin Scroll rolls one slot again: Menu, Bloodline, Elements, Element Roll.
@elements`,
  "element nature roll reroll spin get", ["spin-scrolls", "nature-awaken"]);
nat("nat-fire", "fire", "Fire", "");
nat("nat-water", "water", "Water", "");
nat("nat-wind", "wind", "Wind", "");
nat("nat-earth", "earth", "Earth", "");
nat("nat-lightning", "lightning", "Lightning", "");
a("natures", "nat-yin", "Yin", "Yin is the rarest nature.",
  `@nature:yin
- Yin powers binding and illusion skills (Genjutsu).
? There's no Yang nature in the game yet.`,
  "yin yang nature genjutsu illusion", ["element-roll"]);
a("natures", "sub-natures", "Combined Natures",
  "Some natures combine two elements.",
  `The Skill Tree has paths for Wood, Ice, Lava and Storm. Each needs the elements it's made of.`,
  "wood ice lava storm combined sub nature", ["element-roll"]);

/* ============================================================ 9. Villages */
const vil = (v, name) => a("villages", "vill-" + v, name,
  `A guide to ${name}.`,
  `@village:${v}
? Villages don't have their own stat bonuses or passives in the game.`,
  `${v} village ${name.toLowerCase()} npc shop quest`, ["choose-village", "village-travel"]);
vil("leaf", "Leaf Village");
vil("sand", "Sand Village");
vil("mist", "Mist Village");
vil("cloud", "Cloud Village");
vil("stone", "Stone Village");
a("villages", "village-travel", "Travelling Between Villages",
  "Visit another village from the Map.",
  `Open the Map ({k:map}) and use Travel. It takes you to that village's gate plaza; your home village stays the same.`,
  "travel village visit teleport go", ["fast-travel", "choose-village"]);

/* ============================================================ 10. Missions */
a("missions", "mission-system", "Mission System",
  "Missions are your main source of XP and ryo.",
  `- Take them at the Mission Board (yellow on the map) or from people in town.
- The Missions menu sorts them: All, Village, Main, Side, Daily, Clan, Boss and Special.
- Objectives include defeating enemies, collecting, talking, training and using jutsu.`,
  "mission missions quest board", ["mission-ranks", "tracking", "mission-rewards"]);
a("missions", "mission-ranks", "Mission Ranks",
  "Missions go from D-rank (easy) to S-rank (hardest).",
  `Higher ranks need a higher level and give more. S-rank missions include long chains.`,
  "rank d c b a s mission difficulty", ["mission-system"]);
a("missions", "daily-missions", "Daily Missions",
  "Missions that reset each day.",
  `Find them under Daily in the Missions menu. They're quick income every day.
! There's a daily limit on how much you can earn from missions.`,
  "daily reset day mission", ["mission-rewards", "free-rewards"]);
a("missions", "side-quests", "Side Quests",
  "Optional quests from people around town.",
  `Every village has its own quests: a welcome quest, a level 3 and a level 5 quest, and a village trial at Jonin. They count as side quests.`,
  "side quest optional village npc", ["mission-system", "vill-leaf"]);
a("missions", "bounties", "Bounties",
  "Wanted targets with a reward.",
  `- Open the Bounties tab: Wanted Rogues, Rogue Sweeps and Boss Contracts.
- You can hold one bounty at a time. Drop it to take another.
? Player bounty contracts aren't in the game yet.`,
  "bounty bounties wanted hunt contract", ["boss-missions", "jonin-prog"]);
a("missions", "boss-missions", "Boss Missions",
  "Missions and contracts that send you after a boss.",
  `See the Boss filter in Missions and Boss Contracts in Bounties.`,
  "boss mission contract", ["boss-battles", "bounties"]);
a("missions", "escort", "Escort Missions",
  "Protecting someone on the road.",
  `? There are no escort missions in the game yet.`,
  "escort protect guard", ["mission-system"]);
a("missions", "mission-rewards", "Mission Rewards",
  "Missions pay XP and ryo, sometimes items.",
  `Higher ranks pay more. Reputation from missions also builds by rank.
! Daily limits cap how much you can earn in one day.`,
  "reward rewards xp ryo pay", ["xp-guide", "currency"]);
a("missions", "objectives", "Objectives",
  "What a mission asks you to do.",
  `- Defeat enemies.
- Collect items.
- Talk to someone.
- Train or use jutsu.
- Read something.
- Chains: several steps in a row.`,
  "objective goal task step", ["tracking"]);
a("missions", "mission-cd", "Mission Cooldowns",
  "Some missions can't be repeated straight away.",
  `Daily missions reset each day. Exams have their own wait between attempts (see Rank Advancement).`,
  "cooldown repeat wait mission", ["daily-missions", "rank-advance"]);
a("missions", "tracking", "Tracking Missions",
  "Track a mission to see it on your HUD.",
  `Pick Track on a mission in the Missions menu. You can also abandon one there.`,
  "track tracker hud waypoint marker abandon", ["mission-system"]);

/* ============================================================ 11. Academy */
a("academy", "academy-overview", "Academy Overview",
  "The Academy Trials teach the basics before your first exam.",
  `@academy`,
  "academy trials school student", ["academy-stages", "academy-to-genin"]);
a("academy", "academy-stages", "Academy Stages",
  "The trials, in order.",
  `- Classroom Test
- Tree Walk
- Three Basics
- Yard Run
- Graduation Spar
- Nature Awakening`,
  "academy stages trials order", ["written-exam", "nature-awaken"]);
a("academy", "written-exam", "Written Exam",
  "The Classroom Test.",
  `Answer questions drawn from a pool of 40. You have 3 erasers to fix answers.`,
  "written test classroom quiz questions eraser", ["academy-stages"]);
a("academy", "chakra-control", "Chakra Control",
  "The Tree Walk trial.",
  `Focus your chakra to walk up a tree. It's the second stage, and natures awaken after it.`,
  "chakra control tree walk", ["nature-awaken"]);
a("academy", "clone-exam", "Clone Exam",
  "The Three Basics trial.",
  `Show the three basic techniques the Academy teaches.`,
  "clone basics technique", ["academy-stages"]);
a("academy", "practical-exam", "Practical Exam",
  "The Yard Run and the Graduation Spar.",
  `- Yard Run: a timed run through the Academy yard.
- Graduation Spar: first to 3 hits wins.`,
  "practical spar yard run fight", ["academy-stages"]);
a("academy", "graduation", "Graduation Requirements",
  "What you need to leave the Academy.",
  `Finish every trial, then pass the Genin exam at level 3.`,
  "graduate graduation finish", ["genin-exam"]);
a("academy", "nature-awaken", "Nature Awakening",
  "Your chakra nature is revealed during the Headband Trials.",
  `- After stage 2 (Tree Walk), your chakra nature awakens.
- How you did in the first two stages tilts which nature you get.
- It is recorded once and never re-rolls. You can see it on your Academy diploma.
- It is separate from your two element slots, which you roll in Menu, Bloodline, Elements.`,
  "nature awakening element awaken", ["element-roll"]);
a("academy", "genin-exam", "Genin Exam",
  "Your first rank exam.",
  `Level 3. Defeat 3 enemies, hit the dummies 5 times and beat the examiner. Rewards: 150 ryo and 300 XP.`,
  "genin exam first", ["academy-to-genin"]);
a("academy", "chunin-exams", "Chunin Exams",
  "The second rank exam.",
  `Level 6. Defeat 6 enemies, finish a Mission Desk mission and beat the level 7 examiner. Rewards: 400 ryo and 780 XP.`,
  "chunin exam", ["chunin-prog"]);
a("academy", "rank-advance", "Rank Advancement",
  "How exams are graded and how often you can try.",
  `@exams`,
  "rank advance exam grade retry cooldown", ["rank-prog"]);

/* ============================================================ 12. Summons */
a("summons", "summon-system", "Summon System",
  "Summons are animal allies that fight beside you for a while.",
  `@summons
- Summon with {k:summon}; press it again for the summon's ability.
- Dismiss with {k:summonOff}.`,
  "summon summons animal ally contract", ["unlock-summons", "summon-abilities"]);
a("summons", "unlock-summons", "Unlocking Summons",
  "Earn a summon's contract.",
  `Collect 5 fragments of a summon, then pass its trial and beat its guardian to sign the contract.`,
  "unlock fragment trial guardian get summon", ["contracts"]);
a("summons", "contracts", "Contracts",
  "A contract binds a summon to you.",
  `Contracts grow through ranks as your bond deepens: Sworn, Trusted, Kin, Elder-bound and Sage-sworn.`,
  "contract bond rank sworn", ["summon-prog"]);
a("summons", "summon-rarity", "Summon Rarity",
  "Each summon has a rarity.",
  `@summonrarity`,
  "rarity summon common uncommon rare mythic legendary", ["summon-system"]);
a("summons", "summon-abilities", "Summon Abilities",
  "Every summon has an ability and a passive.",
  `@summonabil`,
  "ability abilities passive summon", ["summon-system"]);
a("summons", "summon-training", "Summon Training",
  "Level your summon by using it.",
  `Summons gain levels (up to 30) and bond (up to 10). Each summon has upgrade branches with 3 tiers; tier 3 needs mastery rank IV.`,
  "training level bond upgrade summon", ["summon-prog"]);
a("summons", "summon-cd", "Cooldowns",
  "Each summon stays for a time, then needs to recharge.",
  `@summoncd`,
  "cooldown duration summon", ["summon-system"]);
a("summons", "summon-prog", "Summon Progression",
  "Summons grow four ways.",
  `- Level (up to 30).
- Bond (up to 10).
- Mastery rank, I to V, at summon levels 5, 10, 16, 22 and 30.
- Contract rank.`,
  "progression level bond mastery summon", ["summon-training", "contracts"]);

/* ============================================================ 13. Inventory */
a("inventory", "inv", "Inventory",
  "Everything you carry. Open it with {k:inventory}.",
  `Items are sorted by kind: equipment, consumables, ammo, materials, scrolls and more.
@bag`,
  "inventory bag items carry", ["equipping", "item-mgmt"]);
a("inventory", "inv-weapons", "Weapons", "Weapons go in your weapon slot.",
  `Swords and spears open Kenjutsu skills. Forge stronger ones in Crafting.`,
  "weapon sword spear", ["weapons-c", "craft-weapons"]);
a("inventory", "armor", "Armor", "Armor goes in your armor slot and protects you.",
  `Find it in shops, from bosses and from codes.`,
  "armor armour protection", ["equipping"]);
a("inventory", "accessories", "Accessories", "Head, face, back and feet slots.",
  `Headbands and other accessories go in those slots. A boss's first kill can give a Jade Knot Headband.`,
  "accessory accessories head face back feet headband", ["equipping"]);
a("inventory", "consumables", "Consumables", "Items you use up.",
  `- Healing pills ({k:pill}) restore health.
- Chakra pills restore chakra.
- Village food (ramen, buns, fish) is sold in village shops.
- Scrolls: Wisdom (+800 XP), Mastery (+5 skill points).`,
  "consumable pill food heal potion scroll", ["inv"]);
a("inventory", "equipping", "Equipping Items", "Equip gear from the inventory.",
  `Slots: weapon, armor, head, face, back, feet and ammo. Pick an item and choose Equip.`,
  "equip wear gear slot", ["inv"]);
a("inventory", "item-rarity", "Item Rarity", "Items have a rarity colour.",
  `@itemrarity`,
  "rarity item colour common rare epic legendary", ["inv"]);
a("inventory", "storage", "Storage", "Keeping items you don't carry.",
  `? There's no storage or bank in the game yet. Sell items you don't need in the shop's Sell section.`,
  "storage bank stash chest", ["item-mgmt"]);
a("inventory", "item-mgmt", "Item Management", "Keep your bag tidy.",
  `- Sell unequipped items with a sell value in the shop's Sell section.
- Stacks go up to 999.
- Use scrolls and pills you don't need.`,
  "sell manage stack clean", ["storage", "shop-overview"]);

/* ============================================================ 14. Shop */
a("shop", "shop-overview", "Shop Overview",
  "There are two kinds of shop: village shops for ryo, and the Item Shop.",
  `@shop
- Village shops (pink on the map, and each village's own stalls) sell pills, ammo and gear for ryo.
- The Item Shop uses Shinobi Tokens and rotates its stock.`,
  "shop store buy item shop", ["currency", "token-shop", "shop-rotation"]);
a("shop", "currency", "Currency Types", "Two currencies.",
  `- Ryo: earned from missions, bounties and bosses. Spend it in village shops. You can hold up to 9,999,999.
- Shinobi Tokens: the Item Shop's currency, from rewards, tasks and codes.
@wallet`,
  "currency money ryo tokens shinobi tokens", ["token-shop", "mission-rewards"]);
a("shop", "token-shop", "Token Shop", "The Item Shop sells items for Shinobi Tokens.",
  `@shop`,
  "token shop item shop store tokens", ["shop-rotation", "free-rewards"]);
a("shop", "free-rewards", "Free Rewards", "Free Shinobi Tokens.",
  `Open Rewards on the main menu to claim free tokens and finish tasks.`,
  "free rewards claim tasks", ["token-shop", "daily-missions"]);
a("shop", "spins", "Spins", "Clan and Element Spin Scrolls.",
  `- Clan Spin Scroll: 1,500 ryo from the village shop.
- Element Spin Scroll: 1,000 ryo.
- One of each at every rank-up, and from some codes.`,
  "spin spins scroll buy reroll", ["spin-scrolls", "clan-rerolls"]);
a("shop", "limited-shops", "Limited-Time Shops", "Stock that's only around for a while.",
  `The Item Shop rotates daily and weekly. When it's closed it shows a countdown to its opening.
@shop`,
  "limited time event offer", ["shop-rotation"]);
a("shop", "redeem-codes", "Redeemable Codes", "Enter codes for free rewards.",
  `Redeem codes in the shop's Codes section. Each code works once per account.`,
  "code codes redeem promo", ["code-rewards"]);
a("shop", "code-rewards", "Code Rewards", "What a code can give.",
  `Tokens, ryo, XP, clan and element spins, clan rerolls, skill points, items, gear, titles, cosmetics and shop items.`,
  "code reward rewards what", ["redeem-codes"]);
a("shop", "shop-rotation", "Shop Rotations", "The Item Shop changes its stock on a schedule.",
  `There's a daily rotation and a weekly rotation.`,
  "rotation reset daily weekly stock", ["token-shop"]);
a("shop", "obtaining-items", "Obtaining Items", "Every way to get items.",
  `- Village shops (ryo) and the Item Shop (tokens).
- Missions, bounties and bosses.
- Crafting and the forge.
- Codes.`,
  "obtain get items how", ["shop-overview", "crafting-overview"]);

/* ============================================================ 15. Injuries */
a("injuries", "injury-system", "Injury System",
  "Hard hits can injure you. Most injuries heal on their own.",
  `@inj
- Injuries hit an arm or a leg.
- They come in three levels: light, moderate and severe.`,
  "injury injuries wound hurt", ["injury-occur", "recovery", "perm-injuries"]);
a("injuries", "injury-occur", "How Injuries Occur", "Taking heavy damage in a fight can injure a limb.",
  `The harder the hit, the worse the injury can be.`,
  "how injury happen cause", ["injury-system"]);
a("injuries", "injury-effects", "Injury Effects", "What an injury does.",
  `- A leg injury limits running and jumping.
- An arm injury weakens attacks with that arm.
The worse the level, the bigger the effect.`,
  "effect leg arm slow", ["combat-limits"]);
a("injuries", "recovery", "Recovery", "Normal injuries heal on their own over time.",
  `Give it time and avoid more hits.`,
  "recover heal recovery time", ["injury-system"]);
a("injuries", "perm-injuries", "Permanent Injuries", "Some losses are lasting.",
  `- On a lethal blow you can sacrifice a limb or an eye to survive.
- Losing an arm costs 12%; losing an eye costs 6%.
- Restoring one needs 2,500,000 ryo, 60 jade, 40 beast claws and level 40, with a 7 day wait.`,
  "permanent lost arm eye sacrifice restore", ["inj-stats"]);
a("injuries", "combat-limits", "Combat Limitations", "Fighting while hurt.",
  `Leg injuries limit running and jumping. Permanent losses also change your fighting style.`,
  "limit combat hurt", ["injury-effects", "inj-stats"]);
a("injuries", "inj-stats", "How Injuries Affect Stats and Abilities", "Scars can open new paths.",
  `Fighting on after a lasting loss unlocks masteries: One-Handed, Blind Warrior, Broken Limit and Sacrifice Awakening.
- Broken Limit: +25% for 20 seconds, then a 5 minute cooldown.`,
  "stats abilities mastery one-handed blind broken limit", ["perm-injuries"]);

/* ============================================================ 16. Mystic Marks (gated) */
const mk = (id, t, intro, body) => a("marks", id, t, intro, body, "mark marks mystic", ["marks-overview"], { gate: "marks" });
mk("marks-overview", "Overview", "Mystic Marks are marks that grant powers.", "Open the Marks section of the game menu to see yours. Use a mark with {k:mark}.");
mk("marks-unlock", "Unlocking", "How you get a mark.", "The Marks section shows how to earn each mark.");
mk("marks-activate", "Activation", "Use your mark.", "Press {k:mark} to activate it.");
mk("marks-abil", "Abilities", "What marks do.", "Each mark's powers are listed in the Marks section.");
mk("marks-limits", "Limitations", "Marks have limits.", "The Marks section shows each mark's cost and cooldown.");
mk("marks-pvp", "PvP Restrictions", "Marks in PvP.", "Check the Marks section for what works in PvP.");
mk("marks-manage", "Management", "Managing marks.", "Manage your marks in the Marks section of the game menu.");

/* ============================================================ 17. Transformations */
a("transform", "transform-system", "Transformation System",
  "Transformations are temporary power-ups. Find them in the game menu's Transform tab.",
  `@keys:powers
- Gates: open them one by one for more power.
- Beast forms: need a sealed beast.
- Sage Mode: from the sage questline.`,
  "transform transformation form power up mode", ["transform-req", "transform-stages"]);
a("transform", "transform-req", "Requirements", "Each transformation is unlocked differently.",
  `- Gates: open the next gate with {k:gates}.
- Beast forms: a beast must be sealed in you first (an S-rank chain mission at Jonin).
- Sage Mode: finish the 6-quest sage questline.`,
  "requirement unlock need", ["transform-system"]);
a("transform", "transform-stages", "Transformation Stages", "Most forms have stages.",
  `- Gates: 8 gates, each stronger than the last.
- Beast forms grow stronger as your bond with the beast grows. Step up with {k:formUp}, down with {k:formDown}.
- Beast quests: Cloak Training, Rampage and Trust Bond.`,
  "stage stages gate level", ["special-forms"]);
a("transform", "transform-chakra", "Chakra Costs", "Transformations draw on your chakra and health.",
  `The Transform tab shows each form's cost.`,
  "chakra cost drain", ["transform-duration"]);
a("transform", "transform-duration", "Duration", "Forms last a limited time.",
  `The Transform tab shows how long each one lasts.`,
  "duration time last", ["transform-cd"]);
a("transform", "transform-cd", "Cooldowns", "After a form ends it needs time to recharge.",
  `See the Transform tab for each cooldown.`,
  "cooldown recharge", ["transform-duration"]);
a("transform", "special-forms", "Special Forms", "Forms beyond the basics.",
  `- A beast form ability: {k:formSkill}.
- A separate full-power mode: {k:baryon}.
- Some clans have their own forms.`,
  "special form ultimate", ["transform-stages"]);
a("transform", "transform-limits", "Limitations", "Forms are strong but costly.",
  `Watch your chakra and health while transformed, and plan around the cooldown.`,
  "limit limitation risk", ["transform-system"]);

/* ============================================================ 18. Map */
a("map", "map-overview", "Map Overview", "Open the map with {k:map}.",
  `## Colours
- Yellow: Mission Board
- Pink: Shop
- Tan: Training Ground
- Green: herbs
- Red: rogue camps and the shrine`,
  "map minimap overview legend colour", ["important-locations", "fast-travel"]);
a("map", "important-locations", "Important Locations", "Places you'll use often.",
  `- Village plaza, Mission Board, Shop and Training Ground.
- Whispering Forest to the north, with herbs.
- Tournament Ring and the arena beyond the forest.
- Kawa River and its bridge to the east.
- Rogue camps, hills and mountains around the map.`,
  "locations places where forest river ring", ["map-overview"]);
a("map", "hidden-locations", "Hidden Locations", "Secret places.",
  `? This guide doesn't list secret places. Some areas only appear on the map once you've unlocked them.`,
  "hidden secret location", ["important-locations"]);
a("map", "training-areas", "Training Areas", "Where to train.",
  `The Training Ground (tan on the map) has the training courses. Each village also has its own course.`,
  "training area ground course", ["training"]);
a("map", "npc-locations", "NPC Locations", "Who's where in the village.",
  `- Mission Desk: Chunin Aiko.
- Shop: Old Man Tetsu.
- Sensei Gen gives combat tips.
- Each village has its own people (see Villages).`,
  "npc people where find aiko tetsu gen", ["vill-leaf"]);
a("map", "fast-travel", "Fast Travel", "Moving quickly across the world.",
  `Open the Map and use Travel to go to another village's gate plaza.
? There's no fast travel to any point on the map in the game yet.`,
  "fast travel teleport warp", ["village-travel"]);
a("map", "safe-zones", "Safe Zones", "Areas where you can't be attacked.",
  `? There are no marked safe zones in the game yet.`,
  "safe zone peace", ["map-overview"]);
a("map", "boss-locations", "Boss Locations", "Where bosses are.",
  `- The Severed Shrine at the arena holds a rogue boss.
- Each village area has a stronger elite.
- Boss Contracts in Bounties say where their targets wait.`,
  "boss location where shrine", ["boss-battles"]);
a("map", "explore-tips", "Exploration Tips", "Make the most of the world.",
  `- Pick herbs (green) for crafting.
- Clear rogue camps (red) for scrap.
- Visit every village for its quests and shops.`,
  "explore tips", ["materials"]);

/* ============================================================ 19. Tournaments */
a("pvp", "tourney-system", "Tournament System", "Tournaments are brackets of 8.",
  `Each round you duel your opponent's clone in the Tournament Ring outside the village. The faster clear wins. Empty seats are filled by rival shinobi.
!! Tournaments run on the game's server, so they need a connection.`,
  "tournament bracket", ["enter-tourney", "tourney-rules"]);
a("pvp", "enter-tourney", "Entering Tournaments", "Sign up in the Tournament tab.",
  `Sign-ups open 15 minutes before a tournament starts. Press Enter the tournament; you can leave before it starts.`,
  "enter join sign up register", ["tourney-system"]);
a("pvp", "tourney-rules", "Tournament Rules", "How a match is decided.",
  `Rounds go quarter-finals, semi-finals, final. In each, clear your opponent's clone faster than they clear yours. Each round has a time limit.`,
  "rules round time", ["tourney-system"]);
a("pvp", "matchmaking", "Matchmaking", "Who you face.",
  `You face whoever is drawn next to you in the bracket. Empty seats are filled by rival shinobi.`,
  "matchmaking opponent", ["tourney-rules"]);
a("pvp", "tourney-rewards", "Tournament Rewards", "Each tournament shows its prize.",
  `The Tournament tab shows the prize and your record: tournaments won, finals and duels won.`,
  "reward prize", ["tourney-system"]);
a("pvp", "pvp-rules", "PvP Rules", "Player-versus-player in the game.",
  `PvP runs through tournaments: you fight other players' clones, not them directly.
? Player bounty contracts aren't in the game yet.`,
  "pvp rules", ["duels"]);
a("pvp", "duels", "Duels", "A duel is one tournament match.",
  `You duel your opponent's clone in the Tournament Ring.`,
  "duel fight", ["tourney-rules"]);
a("pvp", "restrictions", "Restrictions", "Limits on tournaments.",
  `You need a connection to the game's server. Sign-ups are only open in the 15 minutes before a start.`,
  "restriction limit", ["enter-tourney"]);
a("pvp", "rankings", "Rankings", "Your tournament record.",
  `The Tournament tab keeps your record: tournaments won, finals and duels won.
? There's no ranked ladder in the game yet.`,
  "ranking leaderboard ladder", ["tourney-rewards"]);

/* ============================================================ 20. Crafting */
a("crafting", "crafting-overview", "Crafting Overview", "Make pills, ammo and weapons from materials.",
  `Open the Craft tab in the game menu. Pick a recipe and craft it when you have the materials.
@recipes`,
  "craft crafting make recipe", ["materials", "recipes"]);
a("crafting", "materials", "Materials", "What you craft with.",
  `- Herbs grow in the forest (green on the map).
- Scrap drops from rogues.
- Boss Fangs and Chakra Ore drop from bosses.
- In the Stone village you can mine Iron Ore with a pickaxe.`,
  "materials herb scrap ore fang", ["finding-materials"]);
a("crafting", "recipes", "Recipes", "The Craft tab lists every recipe.",
  `@recipes
Some recipes need a minimum level.`,
  "recipe recipes list", ["crafting-overview"]);
a("crafting", "craft-weapons", "Weapons", "Forge weapons at the Craft tab.",
  `The forge makes weapons such as the Steel Kunai, Chakra Edge, Beast-Fang Cleaver, Sage Sigil Blade and Dragonforged Relic.`,
  "forge weapon craft", ["upgrades"]);
a("crafting", "upgrades", "Upgrades", "Upgrade forged weapons.",
  `Each upgrade adds 25% of the weapon's base bonus. Upgrading to level n costs 3(n+1) scrap, plus Chakra Ore from level 2, plus 60(n+1) ryo.`,
  "upgrade improve weapon", ["craft-weapons"]);
a("crafting", "finding-materials", "Finding Materials", "Where to farm.",
  `- Herbs: the Whispering Forest.
- Scrap: rogue camps.
- Fangs and Chakra Ore: bosses.`,
  "find farm materials where", ["materials"]);
a("crafting", "crafting-locations", "Crafting Locations", "Where you craft.",
  `Crafting is done from the Craft tab in the game menu, anywhere.
? There are no crafting stations in the world.`,
  "station location where craft", ["crafting-overview"]);

/* ============================================================ 21. Awards */
a("awards", "achievements", "Achievements", "Goals the game tracks for you.",
  `Open the Awards tab in the game menu to see them all.`,
  "achievement achievements awards", ["titles", "progress-tracking"]);
a("awards", "titles", "Titles", "Titles you can show off.",
  `Earn titles from achievements, exams and some codes.`,
  "title titles", ["achievements"]);
a("awards", "hidden-awards", "Hidden Awards", "Awards that stay secret until earned.",
  `Some awards don't show their requirement until you earn them.`,
  "hidden secret award", ["achievements"]);
a("awards", "ach-req", "Achievement Requirements", "Each achievement says what it needs.",
  `See the Awards tab for each requirement.`,
  "requirement achievement", ["achievements"]);
a("awards", "exclusive-rewards", "Exclusive Rewards", "Some rewards only come from awards.",
  `The Awards tab shows what each one gives.`,
  "exclusive reward", ["achievements"]);
a("awards", "progress-tracking", "Progress Tracking", "Your progress on each award.",
  `The Awards tab shows how far along you are.`,
  "progress tracking", ["achievements"]);

/* ============================================================ 22. Settings */
a("settings", "set-graphics", "Graphics", "Video settings.",
  `Settings, Video: quality Low, Medium, High or Auto, and draw distance.`,
  "graphics video quality resolution", ["set-performance"]);
a("settings", "set-audio", "Audio", "Volume settings.",
  `Settings, Audio: master, music and sound effects.`,
  "audio sound music volume", []);
a("settings", "set-camera", "Camera", "Camera settings.",
  `Sensitivity and Invert Y, plus touch camera options.`,
  "camera sensitivity invert", ["camera-controls"]);
a("settings", "set-controls", "Controls", "Rebind any key.",
  `Settings, Controls lists every action. Click one, then press the new key. The Guidebook key is there too.`,
  "controls rebind keybind key change", ["pc-controls"]);
a("settings", "mobile-settings", "Mobile Settings", "Touch settings.",
  `Touch button size and opacity.`,
  "mobile touch size opacity", ["mobile-controls"]);
a("settings", "set-performance", "Performance", "Help the game run smoothly.",
  `Lower the quality, shorten the draw distance, or change Window Mode.`,
  "performance fps lag smooth", ["lag"]);
a("settings", "set-ui", "UI Customization", "Change the interface.",
  `Settings, Interface: HUD scale, minimap, tracker, waypoint, brightness and Main Menu Style.`,
  "ui interface hud scale minimap", []);

/* ============================================================ 23. FAQ */
a("faq", "common-q", "Common Questions", "Short answers to frequent questions.",
  `- Where do I get missions? The Mission Board, yellow on the map.
- How do I get a new clan? A Clan Spin Scroll: see Clan Rerolls.
- What's the level cap? 1000, then Rebirth.
- Is my progress saved? Yes, every 30 seconds and after missions and level-ups.`,
  "faq question common", ["faq-jutsu", "progress-not-saving"]);
a("faq", "faq-jutsu", "Jutsu Not Working", "When a jutsu won't cast.",
  `- Not enough chakra: wait or use a chakra pill.
- Still on cooldown: check the bar.
- Not equipped: put it on the bar.
- Locked: see Why Jutsu May Be Locked.
- Sword arts need the sword drawn ({k:sheath}).`,
  "jutsu not working cast broken", ["jutsu-locked", "chakra"]);
a("faq", "unable-move", "Unable to Move", "When your character won't move.",
  `- A menu or window may be open: press Esc.
- A severe leg injury limits movement.
- Click the game once so it has focus.`,
  "can't move stuck frozen", ["faq-controls"]);
a("faq", "faq-controls", "Controls Not Responding", "When keys do nothing.",
  `- Click the game so it has focus.
- Check your bindings in Settings, Controls.
- Close any open window with Esc.`,
  "controls not responding keys broken", ["set-controls"]);
a("faq", "progress-not-saving", "Progress Not Saving", "If progress seems lost.",
  `- Saves live in this browser on this device. Another browser or device has its own saves unless you use Cloud Save.
- Private windows may clear saves when closed.
- Use Save game in the System tab before you leave.`,
  "saving not saved lost progress", ["saving"]);
a("faq", "faq-missions", "Unable to Join Missions", "When a mission won't start.",
  `- Your level or rank may be too low.
- You may already have one bounty: drop it first.
- Daily missions reset each day.`,
  "join mission can't start", ["mission-ranks", "bounties"]);
a("faq", "lag", "Lag & Performance", "If the game runs slowly.",
  `Lower quality or draw distance in Settings, close other tabs, and keep your browser up to date.`,
  "lag slow fps performance", ["set-performance"]);
a("faq", "bugs", "Reporting Bugs", "Found something broken?",
  `Use Report a Bug in Settings. Say what happened and what you were doing.`,
  "bug report broken", ["support"]);
a("faq", "support", "Contacting Support", "Getting help from the team.",
  `Use Report a Bug in Settings to reach the team.`,
  "support contact help team", ["bugs"]);

export const ARTICLES = A;
export const BEGINNER = ["welcome", "first-steps", "pc-controls", "basic-combat", "leveling", "clan-rolls", "new-tips"];
export const FAQ = [
  ["How do I level up fast?", "efficient-prog"], ["How do I reroll my clan?", "clan-rerolls"], ["Why is my jutsu locked?", "jutsu-locked"],
  ["Is my progress saved?", "saving"], ["What's the level cap?", "level-cap"], ["How do I change my keys?", "set-controls"]
];
// search synonyms: a word the player types -> extra words that must also match
export const SYN = {
  reroll: ["reroll", "spin", "scroll", "rarity", "roll"], reroll_: [], spin: ["spin", "reroll", "scroll"], respec: ["respec", "reset"],
  hp: ["health", "vitality"], health: ["health", "vitality", "hp"], mana: ["chakra"], exp: ["xp"], experience: ["xp"],
  money: ["ryo", "currency"], coins: ["ryo", "tokens", "currency"], gems: ["tokens"], level: ["level", "xp", "leveling"],
  keys: ["keybinds", "controls"], keybind: ["controls", "keybinds"], binds: ["controls", "keybinds"], f1: ["help"],
  pvp: ["pvp", "tournament", "duel"], quest: ["mission", "quest"], quests: ["mission", "quest"], teleport: ["travel"],
  element: ["element", "nature"], elements: ["element", "nature"], bloodline: ["clan"], bag: ["inventory"], gear: ["equip", "armor", "weapon"]
};
