/* up154 Shinobi Mastery: every display name, description, reward name, colour and text the client shows.
   All names are original (no copyrighted names). The only kept technique names are the up148 Legendary Jutsu ones
   (Rasengan / Chidori family), which this file only mentions as the existing Legendary system, never as rewards.
   Changing a name here never changes a save: saves store track ids (el:fire, wp:kenjutsu ...) and milestone levels. */
export const TITLE = "SHINOBI MASTERY";
export const TABS = [
  { id: "el", name: "Elements", icon: "🔥", accent: "#e0703a", desc: "Master each chakra nature from first spark to perfect control. Every element has its own path and rewards. Chakra mastery (charging and control) lives here too." },
  { id: "bl", name: "Bloodlines", icon: "🧬", accent: "#b46ae0", desc: "Grow your clan's inherited power. Deeper stages need boss victories, a hidden quest and the clan's sacred place." },
  { id: "wp", name: "Weapons", icon: "⚔️", accent: "#c9ced8", desc: "Each weapon class trains on its own. Specialize at 350 and earn a signature finisher animation at 850." },
  { id: "tai", name: "Taijutsu", icon: "👊", accent: "#e0b14a", desc: "Body, speed and discipline. Fighting styles, movement arts and the right to attempt the Advanced Gates." },
  { id: "sum", name: "Summoning", icon: "📜", accent: "#5fc08a", desc: "Every summoning contract grows its own bond: new forms, better cooperation and longer summons." },
  { id: "bst", name: "Tailed Beast", icon: "🌀", accent: "#d9534f", desc: "Synchronize with the beast sealed inside you. Sync stages, realm trials and cloak cosmetics." }
];
export const ACCENT = Object.fromEntries(TABS.map((t) => [t.id, t.accent]));
ACCENT.ck = "#5ab4f0"; ACCENT.dual = "#f0a85a";

export const EL_NAMES = { fire: "Fire", water: "Water", wind: "Wind", earth: "Earth", lightning: "Lightning", yin: "Yin" };
export const EL_ICON = { fire: "🔥", water: "💧", wind: "🌪️", earth: "🪨", lightning: "⚡", yin: "🌑" };
export const DUAL_NAMES = { inferno: "Inferno", storm: "Storm", crystal: "Crystal", tempest: "Tempest", magma: "Magma" };
export const DUAL_DESC = {
  inferno: "Fire fed by wind: roaring flame waves that spread as they travel.",
  storm: "Water charged with lightning: arcing rain that chains between foes.",
  crystal: "Earth shaped by water: glass-hard shards and shields.",
  tempest: "Wind split by lightning: cutting gales that stun.",
  magma: "Fire melted into earth: molten ground that burns and slows."
};
export const DUAL_STEP = { study: "Discovery: study both natures together (both elements at level 150)", fuse: "Fusion drill: blend the two chakras", trial: "Combination trial: prove control of the new nature" };
export const WCLASS_NAMES = { kenjutsu: "Kenjutsu", dual: "Dual Blades", tanto: "Tanto & Throwing", scythe: "Scythe", staff: "Staff & Spear", heavy: "Heavy Weapons", fist: "Fist" };
export const SUMMON_NAMES = { toads: "Toad Contract", wolves: "Wolf Contract", snakes: "Serpent Contract", hawks: "Hawk Contract", slugs: "Slug Contract", foxes: "Fox Contract", komainu: "Guardian Hound Contract", raiju: "Thunder Beast Contract", dragons: "Dragon Contract" };
export const CK_NAME = "Chakra Mastery";
export const CK_DESC = "Charging efficiency, chakra control and a small, capped max chakra bonus. Unlocks alternative charging auras for the Manual Chakra Charging update (coming next; nothing changes how chakra regenerates today).";
export const CK_ANIM_NAMES = { base: "Plain Aura", ember: "Ember Aura", tide: "Tidal Aura", storm: "Stormcrown Aura", crown: "Sovereign Aura" };

// the name of one track
export function trackName(t) {
  const [k, v] = String(t).split(":");
  if (t === "tai") return "Taijutsu"; if (t === "ck") return CK_NAME;
  if (k === "el") return (EL_NAMES[v] || v) + " Release"; if (k === "dual") return (DUAL_NAMES[v] || v) + " Release";
  if (k === "wp") return WCLASS_NAMES[v] || v; if (k === "sum") return SUMMON_NAMES[v] || v;
  if (k === "bl") return cap(v) + " Bloodline"; if (k === "bst") return cap(v) + " Sync";
  return t;
}
const cap = (s) => String(s || "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

// milestone reward names. Elements: unique per element (spec s1). Others: per category, with the track name mixed in.
const EL_R = {
  fire: { 1: "Spark Breath", 25: "Ember Volley", 75: "Kindled Chakra", 150: "Phoenix Dive", 250: "Burning Focus", 400: "Blue Flame Variant", 600: "Sunfall Pillar", 800: "Clean Burn (efficiency)", 1000: "Flame Sovereign" },
  water: { 1: "Water Bullet", 25: "Tide Lash", 75: "Flowing Chakra", 150: "Whirlpool Prison", 250: "Calm Depths", 400: "Ice Edge Variant", 600: "Great Deluge", 800: "Still Water (efficiency)", 1000: "Tide Sovereign" },
  wind: { 1: "Gust Palm", 25: "Cutting Breeze", 75: "Honed Chakra", 150: "Vacuum Blades", 250: "Wind Sense", 400: "Spiral Gale Variant", 600: "Heaven Splitter", 800: "Light Breath (efficiency)", 1000: "Gale Sovereign" },
  earth: { 1: "Stone Fist", 25: "Mud Wall", 75: "Rooted Chakra", 150: "Mountain Crush", 250: "Bedrock Will", 400: "Iron Sand Variant", 600: "Tectonic Rise", 800: "Deep Roots (efficiency)", 1000: "Earth Sovereign" },
  lightning: { 1: "Static Jab", 25: "Arc Needle", 75: "Charged Chakra", 150: "Thunder Hound", 250: "Nerve Spark", 400: "Black Bolt Variant", 600: "Sky Hammer", 800: "Short Circuit (efficiency)", 1000: "Storm Sovereign" },
  yin: { 1: "Shadow Glimpse", 25: "Mind Thread", 75: "Hidden Chakra", 150: "Night Veil", 250: "Inner Eye", 400: "Dream Snare Variant", 600: "Moonless Realm", 800: "Quiet Mind (efficiency)", 1000: "Yin Sovereign" }
};
const KIND_R = {
  tech: "New technique", passive: "Passive bonus", var: "Technique variation", eff: "Efficiency upgrade", prestige: "Prestige: title, emblem and aura",
  transform: "Transformation", spec: "Specialization", anim: "Signature finisher animation", style: "Fighting style", move: "Movement art", sig: "Signature technique",
  coop: "Cooperation bond", cos: "Summon cosmetic", stage: "Sync stage", realm: "Inner realm trial reward", ctrl: "Chakra control", charge: "Charging efficiency"
};
const CAT_R = {
  bl: { 1: "Awakened Blood", 50: "Clan Art I", 125: "Inherited Vigor", 250: "Clan Art II", 400: "Hidden Clan Art", 600: "Bloodline Awakening", 800: "Ancestral Body", 1000: "Bloodline Paragon" },
  wp: { 1: "First Stance", 50: "Rising Cut", 100: "Weapon Feel", 200: "Linked Strikes", 350: "Specialization", 500: "Steel Discipline", 700: "Crescent Art", 850: "Signature Finisher", 1000: "Weapon Paragon" },
  tai: { 1: "Basic Forms", 50: "Conditioned Body", 150: "Rising Heel", 300: "Fighting Style", 500: "Flash Step", 750: "Signature Barrage", 1000: "Taijutsu Paragon" },
  sum: { 1: "Contract Sealed", 50: "Summon Art I", 150: "New Form", 300: "Perfect Teamwork", 500: "Summon Art II", 700: "Ceremonial Look", 850: "Lasting Bond", 1000: "Contract Paragon" },
  bst: { 1: "First Sync", 50: "Beast Art I", 150: "Cloak Stage", 300: "Beast Vitality", 450: "Realm Trial", 600: "Full Cloak Stage", 800: "Cloak Cosmetic", 1000: "Beast Paragon" },
  ck: { 1: "Chakra Sense", 50: "Steady Charge", 100: "Ember Aura", 150: "Fine Control", 250: "Deep Reserves", 400: "Tidal Aura", 500: "Perfect Flow", 700: "Stormcrown Aura", 750: "Vast Reserves", 1000: "Sovereign Aura" }
};
export const SPECS = { a: "Precision", b: "Power", c: "Tempo" };       // weapon specialization (350)
export const STYLES = { a: "Iron Fist", b: "Flowing Leaf", c: "Swaying Crane" }; // taijutsu style (300)
export function rewardName(t, L) {
  const [k, v] = String(t).split(":");
  if (k === "el" && EL_R[v] && EL_R[v][L]) return EL_R[v][L];
  if (k === "dual") return (DUAL_NAMES[v] || cap(v)) + " " + ({ 1: "Spark", 25: "Burst", 75: "Affinity", 150: "Wave", 250: "Focus", 400: "Variant", 600: "Cataclysm", 800: "Efficiency", 1000: "Sovereign" }[L] || "Art");
  const c = t === "tai" ? "tai" : t === "ck" ? "ck" : k;
  return (CAT_R[c] && CAT_R[c][L]) || "Milestone " + L;
}
export function kindName(kind) { return KIND_R[kind] || kind; }
export const FX_NAMES = { elemDmg: "elemental damage", chakraCost: "lower jutsu chakra cost", maxHp: "max health", melee: "melee damage", stamina: "max stamina", speed: "move speed", maxChakra: "max chakra", chargeEff: "charging efficiency", control: "chakra control" };

export const TRAIN_NAMES = {
  control: "Control drill", accuracy: "Accuracy drill", execution: "Execution drill", proficiency: "Proficiency drill", transform: "Transformation drill",
  combo: "Combo drill", form: "Weapon form", physical: "Physical training", movement: "Movement drill", style: "Style exam", coop: "Cooperation drill",
  contract: "Contract trial", sync: "Sync meditation", realm: "Realm meditation", flow: "Chakra flow", fusion: "Fusion drill", trial: "Trial"
};
export const DRILL_HELP = {
  hold: "Hold the button while the marker is inside the glowing zone. Let go when it drifts out.",
  timing: "Tap when the marker crosses the glowing zone.",
  seq: "Repeat the seal sequence in the right order."
};
export const TALENTS = {
  prodigy: { name: "Chakra Prodigy", desc: "+12% Chakra and +8% Element mastery EXP and a small max chakra bonus. -6% Taijutsu EXP." },
  genius: { name: "Natural Genius", desc: "+10% EXP from training drills. -3% EXP from fighting on Elements, Weapons and Taijutsu." },
  resolve: { name: "Iron Resolve", desc: "+12% Taijutsu and +8% Weapon EXP and a small max health bonus. -6% Element EXP." },
  spirit: { name: "Spiritual Connection", desc: "+12% Summoning and Tailed Beast EXP. -6% Weapon EXP." },
  tactical: { name: "Tactical Mind", desc: "+15% EXP from bosses and challenges, +10% from missions. -5% from regular kills." },
  affinity: { name: "Elemental Affinity", desc: "+15% EXP on one chosen element and its dual natures. -5% on the other elements." }
};
export const REQ_NAMES = { boss: "Defeat a boss while this bloodline is active", quest: "Finish the bloodline's hidden quest (level 300+)", loc: "Find the bloodline's sacred place (level 500+)" };
export const GATE_NAMES = { 6: "Stormheart Lock", 7: "Azure Ascent Lock", 8: "Last Dawn Lock" };
export const UI = {
  hud: "Mastery", open: "Shinobi Mastery", close: "Close", train: "Train", claim: "Claim", challenge: "Start challenge", locked: "Locked",
  held: "EXP is held here until you clear this challenge.", noCreds: "Link your cloud save or wallet to keep mastery progress.",
  offline: "Mastery needs the game server. Your progress is safe and will sync when you reconnect.",
  showcase: "Hall of Masters", talent: "Talent", total: "Total mastery level",
  pvp: "Duels never give mastery EXP and mastery bonuses are off in duels."
};
export const DEPLOY_MSG = "The live server does not know Shinobi Mastery yet. Deploy srv200/worker.js first (see up154/DEPLOY.md).";
