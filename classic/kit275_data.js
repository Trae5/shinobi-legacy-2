/* kit275_data.js - SL2 m275: the three path kits, names + balance numbers. UMD (window.SL2Kit275Data / module.exports).
   Internal keys visored / hollow / quincy are code ids only; every display string here is original (see NOTES.md).
   power = the game's jutsu "power" unit (Fireball is 42, Wind Blade 30): damage = power x player.d.jutsuMul (or meleeMul
   for kind "phys") x the kit's own multipliers, the same formula game.js uses for jutsu (power * mul * mastery scale).
   Every number is a first pick for Ricky (CHOICE). */
(function (root, f) { var d = f(); if (typeof module === "object" && module.exports) module.exports = d; else root.SL2Kit275Data = d; })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var VERSION = "m275-1", SAVE_KEY = "sl2k275";
  // keyboard (free in the live build: every letter, digit, Comma/Period/brackets/Semicolon/Quote, Minus/Equal (zoom),
  // Backquote (owner login) and Slash (chat) are taken). Shift+Digit9/0 are unused (the game binds Shift+Digit1-8 only).
  // Rebind: localStorage.slK275keys = '{"a1":"Shift+Digit9",...}'. Touch: four round buttons on the right edge.
  var KEYS = { form: "Backslash", a1: "Shift+Digit9", a2: "Shift+Digit0", a3: "Shift+Backslash" };
  var KEYLABEL = { form: "\\", a1: "\u21e79", a2: "\u21e70", a3: "\u21e7\\" };
  var SLOTS = ["form", "a1", "a2", "a3"];
  var KITS = {
    visored: {
      name: "Veilborn", color: 0xe0283c, glow: 0xff4058, css: "#e0283c",
      meter: { name: "Veil", max: 100, start: 100, regen: 7, perHit: 3, perKill: 6, decay: 0, decayAfter: 0 },
      stages: ["Cracked Veil", "Bound Veil", "Tempered Veil", "True Veil"],
      form: { name: "Veil Mask", names: ["Veil Mask", "Veil Mask", "Veil Mask", "True Veil Mask"], minStage: 1, icon: "V",
        desc: "Pull the mask down: more damage and speed while your Veil drains.",
        cost: 25, drain: [12, 9, 7, 5], dur: [0, 0, 0, 0], cd: 6, out: [0.12, 0.16, 0.20, 0.25], speed: 0.06, armor: 0, pose: "maskOn" },
      ab: {
        a1: { name: "Rift Lance", icon: "R", stage: 1, kind: "beam", cost: { chakra: 28 }, formCost: { meter: 15 }, cd: 6, power: 44, formPower: 58,
          range: 18, width: 1.6, knock: 9, pose: "beamPush", desc: "A crimson spear of force down your line of sight. In the mask it costs Veil instead and hits harder." },
        a2: { name: "Ghoststep", icon: "G", stage: 2, kind: "dash", cost: { chakra: 14 }, cd: 5, power: 18, range: 7, width: 1.4, iframes: 0.35, pose: "dashLean",
          desc: "Flicker forward, untouchable for a moment, cutting through anything on the way." },
        a3: { name: "Crimson Howl", icon: "H", stage: 3, kind: "cone", cost: { chakra: 38 }, cd: 14, power: 52, range: 8, angle: 70, stun: 1.0, knock: 6, needForm: true, pose: "roar",
          desc: "Only while masked: a howl that staggers everything in front of you." }
      }
    },
    hollow: {
      name: "Paleborn", color: 0xe8e4d8, glow: 0x7fe8ff, css: "#cfd6e6",
      meter: { name: "Hunger", max: 100, start: 0, regen: 0, perHit: 6, perKill: 15, decay: 3, decayAfter: 6 },
      stages: ["Shade", "Stalker", "Sovereign Husk", "Sovereign"],
      form: { name: "Bone Mantle", names: ["Bone Mantle", "Bone Mantle", "Bone Mantle", "Sovereign Release"], minStage: 1, icon: "M",
        desc: "Spend Hunger to grow bone armour for a while. At the last rite it becomes your Sovereign Release.",
        cost: 40, drain: [0, 0, 0, 0], dur: [8, 10, 12, 14], cd: 10, out: [0.08, 0.12, 0.16, 0.30], speed: 0, speed4: 0.10, armor: [0.08, 0.10, 0.12, 0.15], pose: "mantle" },
      ab: {
        a1: { name: "Hunter's Lance", icon: "L", stage: 1, kind: "beam", cost: { chakra: 26 }, cd: 7, power: 46, range: 16, width: 1.4, knock: 8, pose: "beamPush",
          desc: "A pale lance of light fired from your open hand." },
        a2: { name: "Devouring Bite", icon: "B", stage: 2, kind: "cone", cost: { chakra: 18 }, cd: 8, power: 34, range: 4, angle: 100, lifesteal: 0.3, knock: 4, phys: true, pose: "lunge",
          desc: "Lunge and tear. Heals you for 30% of the damage dealt." },
        a3: { name: "Pale Roar", icon: "P", stage: 3, kind: "aoe", cost: { meter: 30 }, cd: 16, power: 40, range: 7, knock: 14, pose: "roar",
          desc: "Spend Hunger on a roar that throws back everything around you." }
      }
    },
    quincy: {
      name: "Silverbow", color: 0xdfe9ff, glow: 0x9ad0ff, css: "#9ad0ff",
      meter: { name: "Lumen", max: 100, start: 60, regen: 7, perHit: 0, perKill: 4, decay: 0, decayAfter: 0, formRegenMul: 1.5 },
      stages: ["Spark", "Lancer", "Starwright", "Radiant"],
      form: { name: "Radiant Crown", names: ["Radiant Crown", "Radiant Crown", "Radiant Crown", "Radiant Crown"], minStage: 4, icon: "C",
        desc: "The last rite: a crown of light. Arrows pierce and hit harder, and Lumen gathers faster.",
        cost: 40, drain: [0, 0, 0, 0], dur: [0, 0, 0, 12], cd: 20, out: [0, 0, 0, 0.25], speed: 0.10, armor: 0, pierce: true, pose: "crown" },
      ab: {
        a1: { name: "Lumen Arrow", icon: "A", stage: 1, kind: "arrow", cost: { meter: 9 }, cd: 0.45, power: 12, range: 40, speed: 60, radius: 0.5, knock: 3, pose: "bowShot",
          desc: "Draw and loose a single arrow of light." },
        a2: { name: "Starfall Volley", icon: "S", stage: 2, kind: "volley", cost: { meter: 35 }, cd: 12, power: 9, ticks: 6, every: 0.25, range: 22, radius: 4.5, knock: 2, pose: "bowSky",
          desc: "Fire into the sky; a rain of arrows falls on the target area." },
        a3: { name: "Piercing Comet", icon: "C", stage: 3, kind: "beam", cost: { meter: 45 }, cd: 10, power: 70, range: 30, width: 1.2, windup: 0.35, pierce: true, knock: 10, pose: "bowCharge",
          desc: "Hold, then release one huge arrow that passes through every enemy in its path." }
      }
    }
  };
  /* Rites: the unlock path (Quest Journal provider "k275"). Stage 1 comes with the path; each rite raises the stage.
     Objective kinds (all counted by kit275.js from real play): kill = enemies defeated, formKill = defeated while the
     form is on, boss = bosses defeated, hit:<slot> = enemies hit by that ability, formSec = seconds with the form on. */
  var RITES = {
    visored: [
      { id: "v2", stage: 2, lvl: 10, title: "Hold the Veil", desc: "The mask fights you. Wear it, and make it bend.", obj: [{ k: "formSec", n: 60, label: "Wear the Veil Mask (seconds)" }, { k: "hit:a1", n: 25, label: "Hit enemies with Rift Lance" }] },
      { id: "v3", stage: 3, lvl: 25, title: "Two Voices", desc: "Let the other voice guide your hand in battle.", obj: [{ k: "formKill", n: 40, label: "Defeat enemies while masked" }, { k: "boss", n: 1, label: "Defeat a boss" }] },
      { id: "v4", stage: 4, lvl: 45, title: "The Face Beneath", desc: "Stop wearing the mask. Become the one who chose it.", obj: [{ k: "formSec", n: 240, label: "Wear the Veil Mask (seconds)" }, { k: "hit:a3", n: 50, label: "Stagger enemies with Crimson Howl" }, { k: "boss", n: 3, label: "Defeat bosses" }] }
    ],
    hollow: [
      { id: "h2", stage: 2, lvl: 10, title: "First Feast", desc: "Hunger is a teacher. Feed it.", obj: [{ k: "kill", n: 60, label: "Defeat enemies" }, { k: "hit:a1", n: 20, label: "Hit enemies with Hunter's Lance" }] },
      { id: "h3", stage: 3, lvl: 25, title: "Shed the Shade", desc: "Your bones harden. Prove they can hold.", obj: [{ k: "formKill", n: 40, label: "Defeat enemies in the Bone Mantle" }, { k: "hit:a2", n: 40, label: "Hit enemies with Devouring Bite" }] },
      { id: "h4", stage: 4, lvl: 45, title: "Crown of Bone", desc: "A sovereign is not born. It climbs.", obj: [{ k: "hit:a3", n: 60, label: "Hit enemies with Pale Roar" }, { k: "boss", n: 3, label: "Defeat bosses" }] }
    ],
    quincy: [
      { id: "q2", stage: 2, lvl: 10, title: "Steady Hand", desc: "A thousand arrows before the sky answers.", obj: [{ k: "hit:a1", n: 120, label: "Hit enemies with Lumen Arrow" }] },
      { id: "q3", stage: 3, lvl: 25, title: "Rain of Stars", desc: "Call the sky down where you point.", obj: [{ k: "hit:a2", n: 80, label: "Hit enemies with Starfall Volley" }, { k: "kill", n: 60, label: "Defeat enemies" }] },
      { id: "q4", stage: 4, lvl: 45, title: "The Radiant Crown", desc: "Gather enough light and it gathers you.", obj: [{ k: "hit:a3", n: 60, label: "Hit enemies with Piercing Comet" }, { k: "boss", n: 3, label: "Defeat bosses" }] }
    ]
  };
  var TEXT = {
    stage: "Stage", locked: "Locked", needStage: "Unlocks at stage", needForm: "Needs your form active", cd: "Not ready",
    cost: "Not enough", riteDone: "Rite complete", stageUp: "Your path deepens:", journalSrc: "Path rites", rites: "Rites",
    lvlNeed: "Reach level", formOn: "on", formOff: "off", chakra: "chakra"
  };
  return { VERSION: VERSION, SAVE_KEY: SAVE_KEY, KEYS: KEYS, KEYLABEL: KEYLABEL, SLOTS: SLOTS, KITS: KITS, RITES: RITES, TEXT: TEXT };
});
