/* b107_gear.js (up107) - Shinobi Legacy: Remastered, the boss gear catalog entries (pure data, no imports of the game).
   Used by ux107.js (the looks), by the game catalog (catalog.js, built by up107/reapply.py) and by the server catalog
   (up107/srv/apply_srv.py). Every entry has rot "drop": the shop rotation never offers it and the server refuses to sell
   it; it only comes from a boss win (b107_drops.js). Original names and designs. */
import { WEAPONS } from "./b107_models.js?v=up107";
/* ================================================================ looks */
const VEST = (o) => ({ robe: 1, vest: 0.05, flare: 0.015, folds: 5, collar: "none", collarH0: 0.085, trim: true, ...o });
const COAT = (o) => ({ open: 0.8, sleeves: 1, len: 1.05, flare: 0.09, folds: 6, ...o });
const LOOKS = {
  gate: COAT({ x99: "b7:gate", c1: 0x15171c, c2: 0x23262e, c3: 0x5a6270, trimCol: 0x2b2f38, collar: "hood", seam: 0x5a6270, shadow: 0x223450, edge: 0x6a8cff, len: 1.0 }),
  warlord: VEST({ x99: "b7:warlord", c1: 0x2a2c3a, c2: 0x1b1c26, c3: 0x7a1820, trimCol: 0x7a1820, crim: 0x7a1820, crimL: 0x9a2a30, cord: 0x4a0e14, collar: "high", vest: 0.16 }),
  suit: VEST({ x99: "b7:suit", c1: 0xecebe6, c2: 0xd8d6cf, c3: 0xecebe6, trimCol: 0xd8d6cf, shirt: 0xf8f8f6, tie: 0x1c2233, lapel: 0x121214, square: 0xa8141c, sleeves: 1, len: 1, vest: 0.12 }),
  demon: COAT({ x99: "b7:demon", c1: 0xa8141c, c2: 0x5a0a10, c3: 0xe0a83a, trimCol: 0xe0a83a, collar: "high", gold: 0xe0a83a, deep: 0x5a0a10, len: 1.08 }),
  archon: VEST({ x99: "b7:archon", c1: 0x16161c, c2: 0x24242e, c3: 0xd6aa3e, trimCol: 0xd6aa3e, gold: 0xd6aa3e, collar: "high", vest: 0.05 }),
  sovereign: COAT({ x99: "b7:sovereign", c1: 0x111218, c2: 0xa3162a, c3: 0xe2b84a, trimCol: 0xe2b84a, collar: "high", gold: 0xe2b84a, sash: 0x1d6f73, len: 1.12 }),
  thorn: VEST({ x99: "b7:thorn", c1: 0xb8323a, c2: 0x7a1a20, c3: 0xf0d0c0, trimCol: 0xf0d0c0, plate: 0xb8323a, bone: 0xf0d0c0, steel: 0x9aa0aa, collar: "high", vest: 0.06 }),
};
const E = (id, name, rarity, price, look, boss, desc) => ({ id, name, cat: "cosmetics", type: "cloak", rarity, price, desc: desc + " Boss drop only (" + boss + "): never sold in the shop.", look, rot: "drop", drop: boss });
const ITEMS107 = [
  E("cl_b7_hollowgate", "Hollowgate Coat", "legendary", 46000, LOOKS.gate, "Varek, Lord of the Hollow Gate", "A long open black coat with its hood folded on the back, steel seams, and a blackened shadow pauldron on the left shoulder with blue-edged claws."),
  E("cl_b7_warlord", "Ashen Warlord Armor", "legendary", 47000, LOOKS.warlord, "Shuraen, the Ancestral Warlord", "Dark navy lacquered armour with a crimson chest plate, a high collar, layered crimson-edged shoulder lames, cord knots and plated tassets. Keeps your own hair."),
  E("cl_b7_regentsuit", "Vermilion Regent Suit", "epic", 26000, LOOKS.suit, "The Vermilion Regent", "A white suit jacket with black lapels over a crisp shirt and a dark tie, with a red pocket square."),
  E("cl_b7_demoncoat", "Vermilion Demon Coat", "legendary", 48000, LOOKS.demon, "The Vermilion Regent", "An open crimson long coat with gold trim, gold spikes on the shoulders and a gold horned crest on the back."),
  E("cl_b7_archon", "Pale Archon Plate", "legendary", 45000, LOOKS.archon, "Seryth, the Pale Archon", "A black breastplate cut with a gold V and a gold collar, gold-banded pauldrons and a gold waist band."),
  E("cl_b7_sovereign", "Azure Sovereign Coat", "legendary", 46500, LOOKS.sovereign, "the Azure Sovereign", "A high-collared black long coat with a crimson lining, gold filigree along the edges and a teal sash."),
  E("cl_b7_thornplate", "Thornknight Plate", "mythic", 56000, LOOKS.thorn, "the Crimson Thornknight, very rare", "Spiked crimson plate with bone bands across the chest and layered spiked pauldrons."),
];

// the four up107 weapons as catalog entries (inventory grants, like the up99 swords); drop only
const WEAPON_ITEMS = Object.keys(WEAPONS).map((id) => { const w = WEAPONS[id], src = { sw_solmourn: "Seryth, the Pale Archon", sw_hollowhorn: "Crimson Band ronin and Thornknights", dw_hollowfang: "Varek, Lord of the Hollow Gate", sw_ashenbrand: "Shuraen, the Ancestral Warlord" }[id] || "a boss";
  return { id, name: w.name, cat: "weapons", type: "sword", rarity: w.rarity, price: { epic: 21000, legendary: 44000 }[w.rarity] || 21000, desc: w.desc + " Goes to your inventory as a weapon. Drop only (" + src + "): never sold in the shop.", look: { sword: id }, rot: "drop", grant: { inv: id, n: 1 }, drop: src }; });
export const GEAR_ITEMS = ITEMS107.concat(WEAPON_ITEMS);
export { LOOKS, ITEMS107, WEAPON_ITEMS };
