/* ux_items.js (up75) - the up75 item list: shop catalog entries (merged into catalog.json at build time) and the
   six shop swords' game stats. One source of truth for build_catalog, the client and the tests. */
export const SWORDS = {
  sw_ashreed:   { name: "Ash Reed Blade",  rarity: "common",    price: 1800,  icon: "🗡", bonus: { str: 3, agi: 1 },           desc: "A plain, straight field blade with a square guard and a black wrap. Light and quick. +3 STR, +1 AGI." },
  sw_tidecut:   { name: "Tidecutter",      rarity: "uncommon",  price: 4200,  icon: "🗡", bonus: { str: 4, agi: 2 },           desc: "A gently curved blade with a teal wrap and a round guard cut with wave notches. +4 STR, +2 AGI." },
  sw_emberfang: { name: "Ember Fang",      rarity: "rare",      price: 9800,  icon: "⚔", bonus: { str: 5, agi: 2 }, crit: 0.03, desc: "A broad curved blade with an ember line along its edge and a flower guard. +5 STR, +2 AGI, +3% crit." },
  sw_moonveil:  { name: "Moonveil Tachi",  rarity: "rare",      price: 11500, icon: "⚔", bonus: { str: 5, agi: 3 },           desc: "A long, slim silver blade with a pale wrap and a crescent guard. +5 STR, +3 AGI." },
  sw_stormwake: { name: "Stormwake",       rarity: "epic",      price: 24000, icon: "⚔", bonus: { str: 7, agi: 2 }, crit: 0.05, desc: "A long storm-steel blade with a gold lightning inlay and a navy saya. +7 STR, +2 AGI, +5% crit." },
  sw_hollowcrown: { name: "Hollow Crown",  rarity: "legendary", price: 44000, icon: "⚔", bonus: { str: 7, agi: 3 }, crit: 0.05, desc: "A black blade with a gold edge line, an ornate crowned guard and an ivory saya. +7 STR, +3 AGI, +5% crit." },
};
const sword = (id, rot) => { const s = SWORDS[id]; return { id, name: s.name, cat: "weapons", type: "sword", rarity: s.rarity, price: s.price, desc: s.desc + " Goes to your inventory as a weapon.", look: { sword: id }, rot, grant: { inv: id, n: 1 } }; };

export const ITEMS = [
  // swords
  sword("sw_ashreed", "daily"), sword("sw_tidecut", "daily"), sword("sw_emberfang", "daily"), sword("sw_moonveil", "daily"), sword("sw_stormwake", "daily"), sword("sw_hollowcrown", "featured"),
  // kunai skins
  { id: "ws_leafblade", name: "Leafblade Kunai", cat: "weapons", type: "wskin", rarity: "common", price: 1400, desc: "A leaf-shaped kunai with a green wrap.", look: { shape: "leaf", c1: "#c8d0c8", c2: "#3a7a4a", wrap: "#3a7a4a" }, rot: "daily" },
  { id: "ws_bonecarver", name: "Bone Carver", cat: "weapons", type: "wskin", rarity: "uncommon", price: 3600, desc: "A notched bone-white kunai with a dark leather wrap.", look: { shape: "bone", c1: "#e6dcc8", c2: "#3a2a20", wrap: "#3a2a20", metal: "#8a7a64" }, rot: "daily" },
  { id: "ws_crescent", name: "Crescent Kunai", cat: "weapons", type: "wskin", rarity: "rare", price: 8200, desc: "A curved moon-steel kunai with a faint silver glow on the edges.", look: { shape: "crescent", c1: "#d8e0ec", c2: "#9ab8ff", glow: 0.4, wrap: "#1e2440" }, rot: "daily" },
  { id: "ws_serpent", name: "Serpent Fang", cat: "weapons", type: "wskin", rarity: "epic", price: 21000, desc: "A long, wavy kunai with venom-green edges and a red tassel.", look: { shape: "serpent", c1: "#3a4a3a", c2: "#7aff7a", glow: 0.5, wrap: "#141a14", tassel: "#b0202a" }, rot: "daily" },
  { id: "ws_splitfang", name: "Split Fang", cat: "weapons", type: "wskin", rarity: "legendary", price: 41000, desc: "A black kunai with two side fangs, gold fittings and a burning orange edge.", look: { shape: "splitfang", c1: "#1c1c22", c2: "#ff8a2a", glow: 0.6, wrap: "#3a1a10", metal: "#d8a24a" }, rot: "featured" },
  // masks
  { id: "mk_moth", name: "Moth Veil", cat: "cosmetics", type: "mask", rarity: "rare", price: 9200, desc: "A half mask with moth wings at the temples and feelers.", look: { shape: "moth", c1: "#d8ccb0", c2: "#6a3a8a" }, rot: "daily" },
  { id: "mk_guardian", name: "Stone Guardian", cat: "cosmetics", type: "mask", rarity: "epic", price: 23500, desc: "A cracked stone face with heavy brows and glowing eyes.", look: { shape: "guardian", c1: "#8a8a84", c2: "#4a4a48", c3: "#7ad0ff" }, rot: "daily" },
  // hair (shop only)
  { id: "hr_locs", name: "Warrior Locs", cat: "appearance", type: "hair", rarity: "rare", price: 8800, desc: "Long locs tied up at the crown. Uses your hair colour.", look: { style: "locs" }, rot: "daily" },
  { id: "hr_crest", name: "Storm Crest", cat: "appearance", type: "hair", rarity: "epic", price: 19500, desc: "Tall swept-back spikes. Uses your hair colour.", look: { style: "crest" }, rot: "daily" },
  { id: "hr_hime", name: "Court Cut", cat: "appearance", type: "hair", rarity: "uncommon", price: 4600, desc: "Straight blunt bangs with long straight hair. Uses your hair colour.", look: { style: "hime" }, rot: "daily" },
  // accessories + headbands
  { id: "ac_hoops", name: "Silver Hoops", cat: "cosmetics", type: "acc", rarity: "common", price: 1500, desc: "A pair of small silver hoop earrings.", look: { kind: "hoops", c1: "#d8dce4", c2: "#7ab0ff" }, rot: "daily" },
  { id: "ac_longscarf", name: "Wanderer Scarf", cat: "cosmetics", type: "acc", rarity: "uncommon", price: 3800, desc: "A long wrapped scarf with two tails that trail when you run.", look: { kind: "longscarf", c1: "#a83a2a", c2: "#e8d8b0" }, rot: "daily" },
  { id: "ac_toolbelt", name: "Field Toolbelt", cat: "cosmetics", type: "acc", rarity: "uncommon", price: 3400, desc: "A leather belt with five tool pouches.", look: { kind: "toolbelt", c1: "#4a3424", c2: "#b89a5a" }, rot: "daily" },
  { id: "ac_oyoroi", name: "Lacquer Shoulder Guards", cat: "cosmetics", type: "acc", rarity: "rare", price: 8800, desc: "Layered lacquer plates on both shoulders.", look: { kind: "oyoroi", c1: "#7a1a20", c2: "#d8a24a" }, rot: "daily" },
  { id: "hb_tidal", name: "Tideguard Headband", cat: "cosmetics", type: "headband", rarity: "rare", price: 7200, desc: "A navy headband with an engraved wave plate and long tails.", look: { style: "ux", kind: "tidal", c1: "#1e2c4a", c2: "#b8c4d4", tails: true }, rot: "daily" },
  { id: "hb_hachi", name: "Iron Brow Guard", cat: "cosmetics", type: "headband", rarity: "epic", price: 18500, desc: "An armoured brow plate with riveted wings.", look: { style: "ux", kind: "hachi", c1: "#2a2a30", c2: "#9aa0aa", tails: true }, rot: "daily" },
  // chakra colours (more for the Chakra Unleash picker)
  { id: "ck_solar", name: "Solar Chakra", cat: "cosmetics", type: "chakra", rarity: "rare", price: 7400, desc: "Golden chakra. Also colours your Chakra Unleash.", look: { c1: "#ffc83a", c2: "#fff0a0" }, rot: "daily" },
  { id: "ck_frost", name: "Frost Chakra", cat: "cosmetics", type: "chakra", rarity: "rare", price: 7400, desc: "Ice-white chakra. Also colours your Chakra Unleash.", look: { c1: "#bfefff", c2: "#ffffff" }, rot: "daily" },
  { id: "ck_void", name: "Void Chakra", cat: "cosmetics", type: "chakra", rarity: "epic", price: 19000, desc: "Deep violet chakra with a dark core. Also colours your Chakra Unleash.", look: { c1: "#6a2aff", c2: "#1a0a3a" }, rot: "daily" },
  // cloaks (shop)
  { id: "cl_moss", name: "Mossback Cape", cat: "cosmetics", type: "cloak", rarity: "uncommon", price: 4900, desc: "A green field cape with a leaf pattern.", look: { c1: "#2e4a2a", c2: "#8ab060", c3: "#c8d890", pat: "leaves", collar: "hood" }, rot: "daily" },
  { id: "cl_scroll", name: "Scrollkeeper's Coat", cat: "cosmetics", type: "cloak", rarity: "rare", price: 12400, desc: "A long ink-blue coat with a scroll band at the hem, a scroll panel on the back and wide sleeves.", look: { c1: "#1a2440", c2: "#e8dcc0", c3: "#a8323a", pat: "scroll", collar: "high", len: 1.15, sleeves: 1 }, rot: "daily" },
  { id: "cl_ember", name: "Cinderhem Cloak", cat: "cosmetics", type: "cloak", rarity: "epic", price: 26500, desc: "A charcoal cloak with a layered capelet and tall ember flames up the hem.", look: { c1: "#1c1a1a", c2: "#e0482a", c3: "#ffc85a", pat: "flames", collar: "high", layer: 1, len: 1.1 }, rot: "daily" },
  { id: "cl_storm", name: "Stormcaller Mantle", cat: "cosmetics", type: "cloak", rarity: "legendary", price: 46000, desc: "A storm-grey mantle with a fur collar, lightning bands and glowing piping.", look: { c1: "#262a36", c2: "#8ac8ff", c3: "#e8f4ff", pat: "bolts", collar: "fur", layer: 1, len: 1.18, glowTrim: "#7ac0ff" }, rot: "featured" },
];
// creator-only additions (no shop entry): see ux_models MASKS / CLOAKS / HAIR / ACC (creator: 1)
export const CREATOR = {
  mask: [["ironjaw", "Iron jaw guard"], ["wrap", "Desert wrap"], ["owl", "Owl mask"]],
  cloak: [["haori", "Wanderer haori"], ["mantle", "Ashen mantle"]],
  acc: [["holster", "Thigh holster"], ["wraps", "Arm wraps"]],
  hair: [["braid", "Long Braid"], ["wolf", "Wolf Cut"], ["slick", "Slicked Back"]],
};
