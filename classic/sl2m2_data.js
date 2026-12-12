/* sl2m2_data.js - SL2 module 2 "THE LAST SHINOBI": words, leaders and the timeline. Data only, no side effects.
   All names original. Times are seconds after T.END (Fri Dec 18 2026 16:15 UTC = 10:15 AM Central).
   Beat kinds: card (full-screen title card, skippable), line (subtitle with a speaker), toast (small notice),
   fx (an effect id the engine knows), move (player teleport), phase (Act II objective). */
(function () {
  "use strict";
  var W = window;
  if (W.SL2m2Data) return;
  var ORIGIN = { name: "THE ORIGIN", color: "#c9a0ff" };
  var TRIXY = { name: "Trixy", title: "THE GOD OF SHINOBI", color: "#ffd27a" };
  var LEADERS = [ // one per nation, in the sl2m1 crest order and colours
    { k: "leaf", name: "Kaien Morito", title: "Leader of the Leaf", color: "#7fd36a" },
    { k: "sand", name: "Rasha Dunmaru", title: "Leader of the Sand", color: "#e8c27a" },
    { k: "mist", name: "Shiori Nagisa", title: "Leader of the Mist", color: "#9ec7c9" },
    { k: "cloud", name: "Gorou Ikazuchi", title: "Leader of the Cloud", color: "#d8e6ff" },
    { k: "stone", name: "Iwao Kanemori", title: "Leader of the Stone", color: "#c9a98a" }
  ];
  var ACTS = [
    { id: "I", name: "THE GATHERING", from: 0, to: 240 },
    { id: "II", name: "FIVE NATIONS FALL", from: 240, to: 960 },
    { id: "III", name: "BETRAYAL", from: 960, to: 1260 },
    { id: "IV", name: "THE FINAL SACRIFICE", from: 1260, to: 1500 }
  ];
  var PHASE_LEN = 144;
  var PHASES = [ // Act II, 5 x 144 s from 240 s; time-driven, your part speeds it up, it cannot fail
    { id: "leaders", title: "PROTECT THE LEADERS", obj: "Hold the line around the five leaders.", done: "The leaders stand." },
    { id: "seals", title: "DEFEND THE SEALS", obj: "Keep the Origin's constructs away from the seal stones.", done: "The seals hold. For now." },
    { id: "villagers", title: "RESCUE THE VILLAGERS", obj: "Clear a path so the villagers can reach the barrier.", done: "The villagers are safe behind the light." },
    { id: "barriers", title: "RAISE THE BARRIERS", obj: "Guard the barrier teams while they work.", done: "The barriers are up." },
    { id: "relics", title: "RECOVER THE SACRED RELICS", obj: "Take the five relics back from the constructs.", done: "All five relics recovered." }
  ];
  var L = function (i) { return LEADERS[i]; };
  var BEATS = [
    // ---------------- Act I: THE GATHERING (0-240)
    { t: 0, kind: "card", k: "THE LAST SHINOBI", h: "ACT I", s: "THE GATHERING", d: 6 },
    { t: 6, kind: "move", to: "arena" },
    { t: 8, kind: "fx", fx: "gather" },
    { t: 12, kind: "line", who: L(0), x: "Shinobi of every nation. Thank you for answering the call." },
    { t: 24, kind: "line", who: L(1), x: "The Sand stands here. For once, nobody has to ask us twice." },
    { t: 36, kind: "line", who: L(2), x: "The Mist has set its old grudges down. Today they would only slow us." },
    { t: 48, kind: "line", who: L(3), x: "The Cloud's storm answers to all five banners now." },
    { t: 60, kind: "line", who: L(4), x: "The Stone does not break. Stand with us, and neither will you." },
    { t: 76, kind: "line", who: L(0), x: "Whatever comes through that sky, it meets all five nations at once." },
    { t: 92, kind: "fx", fx: "darken" },
    { t: 100, kind: "line", who: ORIGIN, x: "So many of you. All gathered in one place. How convenient." },
    { t: 116, kind: "line", who: ORIGIN, x: "You built your nations upon a lie. You inherited power that was never yours.", big: true },
    { t: 136, kind: "line", who: L(1), x: "Don't listen to it. Hold your ground." },
    { t: 152, kind: "line", who: ORIGIN, x: "I was the first to touch chakra. Every jutsu you know is an echo of my voice." },
    { t: 170, kind: "line", who: L(4), x: "Then we will answer with every jutsu we have." },
    { t: 188, kind: "line", who: ORIGIN, x: "Then come. Show me what my children have made of it." },
    { t: 206, kind: "line", who: L(0), x: "Five nations. One line. Do not let it break." },
    { t: 226, kind: "toast", x: "The Origin's constructs are coming. Get ready." },
    // ---------------- Act II: FIVE NATIONS FALL (240-960), phase beats are added below
    { t: 240, kind: "card", k: "THE LAST SHINOBI", h: "ACT II", s: "FIVE NATIONS FALL", d: 5 },
    // ---------------- Act III: BETRAYAL (960-1260)
    { t: 960, kind: "card", k: "THE LAST SHINOBI", h: "ACT III", s: "BETRAYAL", d: 6 },
    { t: 968, kind: "line", who: ORIGIN, x: "Ask them. Ask your leaders what your villages were really built on." },
    { t: 986, kind: "line", who: L(2), x: "...It's true. Our chakra wells were never just wells." },
    { t: 1004, kind: "line", who: L(0), x: "We knew. Every leader before us knew. The villages were the lock. We were the keepers." },
    { t: 1024, kind: "line", who: ORIGIN, x: "Your seals were never a wall. They were a cage, and you agreed to guard it." },
    { t: 1044, kind: "line", who: L(3), x: "We kept it from you so you could live in peace. Forgive us." },
    { t: 1066, kind: "fx", fx: "quake" },
    { t: 1072, kind: "line", who: ORIGIN, x: "...Wait. That is not my chakra." },
    { t: 1090, kind: "line", who: L(4), x: "The seal held more than him. Something older. Something underneath." },
    { t: 1108, kind: "line", who: ORIGIN, x: "No. Not you. Not yet.", big: true },
    { t: 1130, kind: "fx", fx: "relics" },
    { t: 1132, kind: "toast", x: "The five relics are cracking." },
    { t: 1150, kind: "line", who: L(1), x: "The relics are breaking. The whole world is coming apart." },
    { t: 1180, kind: "fx", fx: "collapse" },
    { t: 1186, kind: "line", who: L(0), x: "There is only one seal left that can close this. All five of us. Together." },
    { t: 1214, kind: "line", who: L(2), x: "If we do this, nothing of the old world comes back." },
    { t: 1236, kind: "line", who: L(3), x: "Then let it end on our terms." },
    // ---------------- Act IV: THE FINAL SACRIFICE (1260-1500)
    { t: 1260, kind: "card", k: "THE LAST SHINOBI", h: "ACT IV", s: "THE FINAL SACRIFICE", d: 6 },
    { t: 1270, kind: "line", who: L(0), x: "Leaf." },
    { t: 1276, kind: "line", who: L(1), x: "Sand." },
    { t: 1282, kind: "line", who: L(2), x: "Mist." },
    { t: 1288, kind: "line", who: L(3), x: "Cloud." },
    { t: 1294, kind: "line", who: L(4), x: "Stone." },
    { t: 1302, kind: "fx", fx: "seal" },
    { t: 1304, kind: "line", who: L(0), x: "THE FINAL SEAL.", big: true },
    { t: 1330, kind: "line", who: ORIGIN, x: "You would end everything just to close one door?" },
    { t: 1346, kind: "line", who: L(4), x: "Everything ends. What we leave behind does not." },
    { t: 1368, kind: "line", who: L(0), x: "Shinobi. It was an honour. Carry it forward." },
    { t: 1386, kind: "fx", fx: "light" },
    { t: 1410, kind: "fx", fx: "silence" },
    { t: 1426, kind: "fx", fx: "black" },
    { t: 1436, kind: "card", k: "", h: "", s: "THE ERA OF SHINOBI HAS ENDED.", d: 18, final: true },
    { t: 1462, kind: "card", k: "", h: "", s: "THE LEGACY LIVES ON.", d: 18, final: true },
    { t: 1482, kind: "line", who: TRIXY, x: "Rest now, little shinobi. I will see you in the next world.", cameo: true }
  ];
  for (var i = 0; i < PHASES.length; i++) {
    var t0 = 240 + i * PHASE_LEN;
    BEATS.push({ t: t0 + (i ? 0 : 6), kind: "phase", n: i });
    BEATS.push({ t: t0 + PHASE_LEN - 6, kind: "toast", x: PHASES[i].done });
  }
  BEATS.sort(function (a, b) { return a.t - b.t; });
  W.SL2m2Data = { VERSION: "sl2m2-data-1", ORIGIN: ORIGIN, TRIXY: TRIXY, LEADERS: LEADERS, ACTS: ACTS, PHASES: PHASES, PHASE_LEN: PHASE_LEN, BEATS: BEATS,
    T: { ACT1: 0, ACT2: 240, ACT3: 960, ACT4: 1260, ALL: 1500 } };
})();
