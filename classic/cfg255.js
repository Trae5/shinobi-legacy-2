/* cfg255.js (qj255): SL2 Level 1000 and Advanced Stat System, the ONE balance config. Every tunable number lives here.
   Classic script AND node module (UMD): browser sets window.SL2CFG, node gets module.exports. No code, data only.
   Values marked CHOICE are first picks that Ricky should confirm (see sl2/stats/NOTES.md, CP-stats-255). */
(function (root, f) { var c = f(); if (typeof module === "object" && module.exports) module.exports = c; else root.SL2CFG = c; })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var cfg = {
    v: 255,
    keys: ["n", "t", "g", "k", "c", "h"],
    names: { n: "Arts", t: "Strength", g: "Mirage", k: "Blade", c: "Chakra", h: "Health" },
    desc: {
      n: "Arts damage and jutsu efficiency. Milestones speed up hand signs and trim cooldowns.",
      t: "Physical damage and combo power. Milestones add crit and advanced combat bonuses.",
      g: "Illusion power. Stronger stuns and slows, see through veils, sense hidden foes.",
      k: "Sword damage and swing speed. Milestones break guards and sharpen crits.",
      c: "Max chakra, charging efficiency and chakra control. No passive regen: charge manually.",
      h: "Max HP, defense and survivability. Take more hits and shrug off damage."
    },
    // level and points
    maxLevel: 1000, startLevel: 1, pointsPerLevel: 3,
    levelBonusPoints: 0,                    // decided Dec 16: 3 per level only (v1 gave +5 extra at level milestones)
    // per stat caps: 0..soft full value, soft..hard diminishing, hard = max you can put in
    soft: 150, hard: 250,                   // full value up to soft; hard = max you can put in
    // Eight Gates eligibility (decided Dec 16, qj257): Taijutsu at least minT AND every stat in "other" at most maxOther.
    // Uses SPENT points (st), never the diminished value. Chakra and Health are not combat stats here (MyCo assumption).
    gates: { tai: "t", minT: 40, other: ["n", "g", "k"], maxOther: 25 },
    dimTiers: [[200, 0.6], [250, 0.35]],    // decided Dec 16: points 151 to 200 count 60%, 201 to 250 count 35% (250 allocated = 197.5 effective)
    // XP curve: XP needed to go from level n to n+1 = round(b + a * n^p). One formula, no hand typed table.
    // decided Dec 16: xp(n) = round((b + a * n^p) * tail), tail = 1 + tailMul * (n - tailFrom) / (maxLevel - tailFrom) from tailFrom on.
    xp: { b: 50, a: 7.8, p: 1.2, tailFrom: 900, tailMul: 2 },   // about 17.1M XP total to 1000, see NOTES for the table
    // nine progression titles (display only, never a village Kage, never used for exam or mission gates)
    titles: [
      [1, "Academy Student"], [51, "Genin"], [151, "Chunin"], [301, "Special Jonin"], [451, "Jonin"],
      [601, "Elite Jonin"], [751, "Sovereign Class"], [901, "Legendary Shinobi"], [1000, "Shinobi Legend"]
    ],
    // stat milestones (allocated points in one stat). Names from the spec (line 140).
    milestones: [10, 25, 50, 75, 100, 150, 200, 250],
    msNames: ["Initiate", "Advanced", "Expert", "Master", "Grandmaster", "Elite", "Legendary", "Maximum Mastery"],
    // milestone bonuses, one row per milestone, stat specific. FINAL (m277, picked by MyCo at Ricky's request): every stat
    // ends at the same weight (3 or 4 effects, about +10% each at 250); bigger steps at 100+ where points count less. mul keys start at 1 and add the number; add keys start at 0.
    msFx: {
      n: [{ jCost: -0.02 }, { jCd: -0.02 }, { jDmg: 0.03 }, { jCost: -0.02, sign: 0.05 }, { jDmg: 0.04, jCd: -0.02 }, { jCost: -0.03, jCd: -0.03 }, { jDmg: 0.04, sign: 0.05 }, { jDmg: 0.04, jCost: -0.03, jCd: -0.03 }],
      t: [{ dodgeCost: -0.05 }, { knock: 0.05 }, { fist: 0.03 }, { combo: 0.05 }, { heavyT: 0.05, fist: 0.03 }, { critT: 0.015, knock: 0.05 }, { fist: 0.03, combo: 0.05 }, { heavyT: 0.05, fist: 0.03, critT: 0.015, dodgeCost: -0.05 }],
      g: [{ seeVeil: 1 }, { stun: 0.05 }, { senseR: 10 }, { vsStun: 0.05 }, { slow: 0.05, stun: 0.05 }, { senseR: 10 }, { vsStun: 0.05, slow: 0.05 }, { stun: 0.05, senseR: 10 }],
      k: [{ swing: -0.05 }, { heavyK: 0.05 }, { sword: 0.03 }, { vsGuard: 0.05 }, { swordCrit: 0.015, sword: 0.03 }, { heavyK: 0.05 }, { sword: 0.03, vsGuard: 0.05 }, { sword: 0.03, swordCrit: 0.015, swing: -0.05 }],
      c: [{ chargeEff: 0.02 }, { cMax: 0.03 }, { cBlock: 0.05 }, { control: 0.03 }, { cMax: 0.04, chargeEff: 0.02 }, { cBlock: 0.05 }, { control: 0.03, cMax: 0.02 }, { cMax: 0.03, chargeEff: 0.02 }],
      h: [{ armor: 2 }, { hMax: 0.03 }, { dr: 0.01 }, { armor: 2, hMax: 0.02 }, { hMax: 0.03, dr: 0.01 }, { armor: 2 }, { hMax: 0.02, dr: 0.01 }, { hMax: 0.02, dr: 0.01 }]
    },
    mulKeys: ["jCost", "jCd", "jDmg", "sign", "dodgeCost", "knock", "fist", "combo", "heavyT", "stun", "vsStun", "slow", "swing", "heavyK", "sword", "vsGuard", "cMax", "cBlock", "hMax"],
    addKeys: ["critT", "seeVeil", "senseR", "swordCrit", "chargeEff", "control", "armor", "dr"],
    // per effective point (same numbers v1 used, Stamina removed). Chakra adds no regen. Health adds no regen.
    per: { n: { jutsu: 0.07 }, t: { melee: 0.08, crit: 0.003, speed: 0.04 }, k: { melee: 0.08, crit: 0.003, speed: 0.03 },
      c: { maxChakra: 8 }, h: { maxHp: 12, armor: 0.1 }, g: { illusion: 0.01 } },
    chargeEffCap: 0.2, controlCap: 0.15,    // same caps as charge155 (stat bonus is clamped inside them)
    chargeHook: false,                      // CHOICE: off until srv201 counts the stat bonus (see SERVER.md)
    // build recognition (dynamic, never locked, separate from clan, element, bloodline, village)
    builds: [
      { id: "ninja", name: "Arts Specialist", pair: ["n", "c"], desc: "Big jutsu backed by a deep chakra pool." },
      { id: "taij", name: "Strength Specialist", pair: ["t", "h"], desc: "Close range fighter who outlasts the enemy." },
      { id: "illu", name: "Illusion Master", pair: ["g", "c"], desc: "Controls the fight with Mirage and chakra." },
      { id: "sword", name: "Sword Master", pair: ["k", "t"], desc: "Blade first, fast feet, sharp crits." }
    ],
    balanced: { id: "bal", name: "Balanced Shinobi", desc: "Even growth. Ready for anything.", minTotal: 30, minShare: 0.6 },
    hybrid: { id: "hyb", name: "Hybrid Shinobi", desc: "A mix that does not fit one path yet." },
    buildMin: { total: 10, each: 5, share: 0.5 },   // pair needs both >= each and pair >= share of all points
    // level rewards: cosmetic and recognition only, never combat power. Names decided Dec 16.
    rewards: [
      { lv: 100, kind: "title", name: "Rising Leaf", extra: "leaf trail" },
      { lv: 200, kind: "aura", name: "Mist Step Aura" },
      { lv: 300, kind: "badge", name: "Scroll Master Crest" },
      { lv: 500, kind: "aura", name: "Blue Flame Aura" },
      { lv: 750, kind: "cosmetic", name: "Thunder Cloak" },
      { lv: 900, kind: "frame", name: "Full Moon Seal" },
      { lv: 1000, kind: "title", name: "Legend's Halo", extra: "aura" }
    ],
    // reset (decided by Ricky Dec 16 03:48 and 03:49)
    resetCostRyo: 5000, resetConfirm: true,
    confirmSpend: 20                       // decided Dec 16: applying a plan of 20+ points asks once
  };
  return cfg;
});
