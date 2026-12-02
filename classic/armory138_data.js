// up138 The Forbidden Armory: balance + catalog table. Edit numbers here; the blades reuse the game's own sword model, tinted per weapon.
// id / price / stock MUST match ARM138_W in srv/worker.js (test/srv138_test.mjs checks it). Prices are Shinobi Tokens (ST),
// the game's real server-side currency (the spec calls it "Shinobi Coins / SC").
export const ARMORY = {
  name: "THE FORBIDDEN ARMORY",
  announce: "Six weapons. Six legacies. A limited number of warriors will ever possess them. Once the Forbidden Armory closes, these weapons will never return through the ordinary shop.",
  currency: "Shinobi Tokens", cur: "ST",
  // global combat knobs
  pvpMul: 0.5,          // armory bonus damage (passive procs, ability waves, DoT) vs real players in a duel is scaled by this, then by the game's own PvP scaling/caps
  abilityKey: "Shift+KeyI", // desktop key (KeyR is taken by Realm; Shift+I is free). Button on touch.
  // VFX caps per graphics quality ("auto" resolves to medium on touch, high otherwise)
  vfx: {
    high:   { particles: 160, trails: 3, aura: true,  emitHz: 18 },
    medium: { particles: 90,  trails: 2, aura: true,  emitHz: 10 },
    low:    { particles: 36,  trails: 1, aura: false, emitHz: 4 },
  },
  fpsSkipBelow: 28,     // when the measured fps drops below this, ambient emitters pause (impacts still show)
};

export const RARITY = {
  divine:    { label: "DIVINE",    color: "#ffd56a", glow: "#fff3c4" },
  mythical:  { label: "MYTHICAL",  color: "#e0303c", glow: "#ff7a7a" },
  legendary: { label: "LEGENDARY", color: "#e6a52a", glow: "#ffd98a" },
};

// stats: base melee damage multiplier vs the reference sword, speed (attack-speed feel, display only), reach (m)
export const WEAPONS = [
  {
    id: "arm_blood_moon", price: 125000, stock: 100,
    name: "BLOOD MOON", rarity: "mythical", kind: "Cursed Katana", element: "Blood / Darkness", no: "01",
    colors: { main: "#d0142a", accent: "#2a0004", glow: "#ff2a3c" },
    desc: "Forged beneath a crimson eclipse, this blade carries the blood of warriors who never returned. Its edge grows increasingly violent with every successful strike.",
    stats: { dmg: 1.08, speed: 1.0, reach: 1.25, crit: 0.06 },
    passive: { key: "bloodlust", name: "Bloodlust", text: "Each consecutive successful hit grants +1% damage, up to 5 stacks. Resets after 4 seconds without hitting.",
      perStack: 0.01, maxStacks: 5, resetSec: 4 },
    active: { key: "crimson_execution", name: "Crimson Execution", text: "A powerful forward slash that releases a crescent crimson energy wave.",
      cd: 35, dmg: 2.6, range: 9, width: 2.2, speed: 22, shape: "wave" },
    fx: { trail: "crimson", impact: "blood", ambient: "redMotes", elim: "bloodBurst", equip: "eclipseDraw" },
  },
  {
    id: "arm_heavenly_frost", price: 90000, stock: 150,
    name: "HEAVENLY FROST", rarity: "legendary", kind: "Frost Katana", element: "Ice", no: "02",
    colors: { main: "#bfe8ff", accent: "#e9f6ff", glow: "#7fd0ff" },
    desc: "A weapon preserved within an ancient glacier. Its blade carries the silence of winter and freezes everything unfortunate enough to stand before it.",
    stats: { dmg: 1.04, speed: 1.05, reach: 1.25, crit: 0.05 },
    passive: { key: "frostbite", name: "Frostbite", text: "Every 3rd consecutive hit applies a brief slow.",
      every: 3, slowMul: 0.6, slowSec: 1.5, resetSec: 4 },
    active: { key: "frozen_crescent", name: "Frozen Crescent", text: "A sweeping ice wave that briefly slows every enemy in its path.",
      cd: 30, dmg: 1.8, range: 8, width: 3.2, speed: 18, shape: "wave", slowMul: 0.5, slowSec: 2.5 },
    fx: { trail: "frost", impact: "iceShards", ambient: "snow", elim: "frostShatter", equip: "frostBloom" },
  },
  {
    id: "arm_void_reaper", price: 150000, stock: 75,
    name: "VOID REAPER", rarity: "mythical", kind: "Void Katana", element: "Void / Lightning", no: "03",
    colors: { main: "#9a3cff", accent: "#14061f", glow: "#c77dff" },
    desc: "A blade said to have been recovered from a realm that should never have existed. Its purple energy distorts the air around its wielder.",
    stats: { dmg: 1.07, speed: 1.0, reach: 1.25, crit: 0.06 },
    passive: { key: "void_pressure", name: "Void Pressure", text: "Hits build Void Energy (max 6). At max, your next heavy attack releases a small distortion burst.",
      perHit: 1, max: 6, burstDmg: 1.2, burstRadius: 3.2 },
    active: { key: "rift_breaker", name: "Rift Breaker", text: "A rapid forward slash that tears a temporary purple rift, damaging enemies in its path.",
      cd: 40, dmg: 1.0, range: 8, width: 2.0, shape: "rift", riftSec: 2.4, tickSec: 0.6, dash: 3.5 },
    fx: { trail: "void", impact: "voidSpark", ambient: "voidArcs", elim: "voidCollapse", equip: "riftOpen" },
  },
  {
    id: "arm_godsplitter", price: 250000, stock: 35,
    name: "GODSPLITTER", rarity: "divine", kind: "Celestial Katana", element: "Divine Energy", no: "04",
    colors: { main: "#ffcf4a", accent: "#fff6d8", glow: "#ffe58a" },
    desc: "Created from fragments of a fallen celestial being, this weapon radiates an overwhelming presence. Only a handful of warriors will ever wield it.",
    stats: { dmg: 1.1, speed: 0.95, reach: 1.3, crit: 0.07 },
    passive: { key: "divine_authority", name: "Divine Authority", text: "Every 4th successful hit releases a small golden shockwave.",
      every: 4, waveDmg: 0.8, waveRadius: 3.5, resetSec: 6 },
    active: { key: "celestial_judgment", name: "Celestial Judgment", text: "Raise the blade to the heavens, then bring down a massive golden slash with an expanding energy impact.",
      cd: 45, dmg: 3.2, windup: 0.55, range: 4, radius: 5.5, shape: "slam" },
    fx: { trail: "gold", impact: "radiant", ambient: "glyphs", elim: "ascension", equip: "haloRise" },
  },
  {
    id: "arm_serpents_fang", price: 110000, stock: 125,
    name: "SERPENT'S FANG", rarity: "legendary", kind: "Venom Katana", element: "Nature / Poison", no: "05",
    colors: { main: "#22e07a", accent: "#06210f", glow: "#63ff9f" },
    desc: "Shaped from the fang of an ancient serpent, this weapon carries a venom that slowly consumes its victims. Its emerald glow warns enemies of the danger approaching.",
    stats: { dmg: 1.05, speed: 1.05, reach: 1.2, crit: 0.05 },
    passive: { key: "venom_mark", name: "Venom Mark", text: "Every 3rd successful hit applies a Venom Mark. At 3 marks the target suffers a small poison effect over time.",
      every: 3, marks: 3, dotPct: 0.12, dotSec: 4, tickSec: 1, markSec: 8 },
    active: { key: "serpents_wrath", name: "Serpent's Wrath", text: "A sweeping green strike that leaves a short-lived poison zone.",
      cd: 35, dmg: 1.6, range: 4.5, arc: 2.4, shape: "sweep", zoneSec: 4, zoneRadius: 3.2, zoneTick: 0.8, zoneDmg: 0.25 },
    fx: { trail: "venom", impact: "poison", ambient: "mist", elim: "serpentCoil", equip: "fangStrike" },
  },
  {
    id: "arm_soul_executioner", price: 175000, stock: 50,
    name: "SOUL EXECUTIONER", rarity: "mythical", kind: "Cursed Execution Blade", element: "Soul / Shadow", no: "06",
    colors: { main: "#c0182a", accent: "#0a0508", glow: "#ff3348" },
    desc: "A forbidden weapon said to absorb fragments of defeated warriors. Its presence is accompanied by whispers that only its wielder can hear.",
    stats: { dmg: 1.09, speed: 0.95, reach: 1.35, crit: 0.06 },
    passive: { key: "soul_collector", name: "Soul Collector", text: "Eliminating an enemy leaves a Soul Fragment for a few seconds. Collect it for a short movement speed boost.",
      fragSec: 6, pickR: 1.8, speedMul: 1.15, speedSec: 4, maxFrags: 3 },
    active: { key: "soul_rend", name: "Soul Rend", text: "A powerful slash that releases a dark energy wave, pulling nearby spirit particles toward the impact point.",
      cd: 40, dmg: 2.4, range: 7, width: 2.6, speed: 16, shape: "wave", pullR: 6 },
    fx: { trail: "shadow", impact: "soulSpark", ambient: "runes", elim: "soulAbsorb", equip: "whisperDraw" },
  },
];

export const byId = (id) => WEAPONS.find((w) => w.id === id) || null;
export const serialText = (w, n) => w.name + " #" + String(n).padStart(3, "0") + "/" + String(w.stock).padStart(3, "0");
export const serialLabel = (n) => (n === 1 ? "First Edition" : n >= 2 && n <= 10 ? "Early Collector" : "Original Collection");
// "rarest owned": lowest global stock first, then the lowest serial number
export function rarestOwned(mine) {
  let best = null;
  for (const [id, x] of Object.entries(mine || {})) {
    const w = byId(id); if (!w || !x) continue;
    if (!best || w.stock < best.w.stock || (w.stock === best.w.stock && x.n < best.x.n)) best = { w, x };
  }
  return best;
}
export const vfxCaps = (quality, touch) => {
  const q = quality === "auto" || !quality ? (touch ? "medium" : "high") : quality;
  return ARMORY.vfx[q] || ARMORY.vfx.medium;
};
