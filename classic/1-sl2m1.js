/* sl2m1.js (sl2 module 1) - Shinobi Legacy: Remastered, the three countdown days before THE LAST SHINOBI.
   All times US Central (CST = UTC-6). Clock: SLEco.now() (server-synced) when present, else the device clock.
     Fri Dec 11 2026 00:00 CST  "THE WARNING"        sky anomalies (pulsing tint, a slowly opening rift, distant flashes),
                                                      eerie sounds, villager rumors, announcements with a screen-edge
                                                      shudder, a few villagers dissolve into dark smoke (visual only).
     Sat Dec 12 00:00 CST       "FIVE NATIONS UNITE"  alliance reveal (five original crests sweep in and join), a beacon for
                                                      each village with flares rising, Alliance Orders board (a view over
                                                      existing missions, no new rewards).
     Sun Dec 13 00:00 CST       "THE LAST NIGHT"      the sky darkens through the day, a red moon with a blue glow, drifting
                                                      embers and ash, a low drone over the music, Final Orders board,
                                                      letterboxed global announcements.
     Fri Dec 18 10:15 CST       hand-off              60 s build-up (dim, rumble, final 10 count, flash), then the hand-off:
                                                      window "sl:lastShinobi" CustomEvent + SL2m1.onBegin(cb) callbacks.
   Trixy, THE GOD OF SHINOBI, appears once per countdown day per player (localStorage sl2m1_trixy_<day>), only when the
   player is idle in a village / safe area with no menu, dialog or fight; skippable, never takes input away.
   Kill switches: localStorage.slSL2m1="0" or window.__slSL2m1=false (everything off; only the bare hand-off event still
   fires at 10:15 so module 2 can start). Trixy alone: localStorage.slTrixy168m1="0".
   Debug: localStorage.slSL2m1Time="2026-12-12T15:00:00Z" makes the module clock (and the era166 banner) start at that
   instant and run on from page load. localStorage.slSL2m1Tier="low"|"full" forces the effect tier.
   Effect tier: "full" when graphics quality is High and Low-End Boost (window.__slLite163) is off, otherwise "low"
   (fewer particles, no camera shake). Every part runs inside try/catch; three failures switch the 3D part off.
   No per-frame allocations: colors, vectors and particle buffers are made once. The per-frame part runs inside the
   game's own world.update, so it stops whenever the game loop stops (hidden tab); the 1 s scheduler skips hidden ticks.
   window.SL2m1 = { VERSION, now, phase, setTime, onBegin, T, demo, state }. */
(function () {
  "use strict";
  var W = window, D = document, VERSION = "sl2m1";
  if (W.SL2m1 && W.SL2m1.VERSION) return; // hook guard

  function lsg(k) { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } }
  var noWrite = false; // preview page: never write the shared localStorage (same origin as the game)
  function lss(k, v) { if (noWrite) return; try { W.localStorage && W.localStorage.setItem(k, v); } catch (e) {} }
  function killed() { return W.__slSL2m1 === false || lsg("slSL2m1") === "0"; }
  function trixyOff() { return lsg("slTrixy168m1") === "0" || W.__slTrixy168m1 === false; }

  var T = {
    FRI: Date.UTC(2026, 11, 7, 6, 0, 0), SAT: Date.UTC(2026, 11, 12, 6, 0, 0), SUN: Date.UTC(2026, 11, 13, 6, 0, 0),
    MON: Date.UTC(2026, 11, 14, 6, 0, 0), END: Date.UTC(2026, 11, 14, 20, 30, 0) /* up183: 2:30 PM CST */ /* up182: TODAY Mon Dec 14 10:15 CST */ /* up178: moved one week, Fri Dec 18 10:15 CST */ /* up171: Warning now, Wed unite, Thu last night, Fri 10:15 CST */
  };
  var LOAD = Date.now(), ovr = null;
  (function () { var s = lsg("slSL2m1Time"); if (s) { var t = Date.parse(s); if (isFinite(t)) ovr = t; } })();
  function realNow() { try { var e = W.SLEco; if (e && e.VERSION && typeof e.now === "function") { var n = +e.now(); if (n > 0) return n; } } catch (x) {} return Date.now(); }
  function now() { return ovr != null ? ovr + (Date.now() - LOAD) : realNow(); }
  function setTime(v) { if (v == null || v === "") ovr = null; else { var t = typeof v === "number" ? v : Date.parse(v); if (isFinite(t)) { ovr = t; LOAD = Date.now(); } } kick(); }
  function phaseAt(t) { return t < T.FRI ? "none" : t < T.SAT ? "warning" : t < T.SUN ? "unite" : t < T.END ? "lastnight" : "begun"; }
  function prog(ph, t) {
    var a = ph === "warning" ? T.FRI : ph === "unite" ? T.SAT : T.SUN, b = ph === "warning" ? T.SAT : ph === "unite" ? T.SUN : T.MON;
    return Math.max(0, Math.min(1, (t - a) / (b - a)));
  }

  /* ---------------- hand-off registry (works even with the kill switch on) */
  var begunFired = false, begunCbs = [];
  function fireBegin(late) {
    if (begunFired) return; begunFired = true;
    var detail = { at: T.END, late: !!late, now: now() };
    try { W.dispatchEvent(new W.CustomEvent("sl:lastShinobi", { detail: detail })); } catch (e) {
      try { var ev = D.createEvent("CustomEvent"); ev.initCustomEvent("sl:lastShinobi", false, false, detail); W.dispatchEvent(ev); } catch (x) {} }
    for (var i = 0; i < begunCbs.length; i++) { try { begunCbs[i](detail); } catch (e) {} }
    try { W.SLEra166 && W.SLEra166.tick && W.SLEra166.tick(); } catch (e) {}
  }
  function onBegin(fn) { if (typeof fn !== "function") return; if (begunFired) { setTimeout(function () { try { fn({ at: T.END, late: true, now: now() }); } catch (e) {} }, 0); } else begunCbs.push(fn); }

  var API = { VERSION: VERSION, T: T, now: now, setTime: setTime, onBegin: onBegin, phase: function () { return phaseAt(now()); }, off: false, state: null, demo: null };
  W.SL2m1 = API;

  if (killed()) {
    API.off = true;
    (function bare() { var l = T.END - now(); if (l <= 0) fireBegin(true); else setTimeout(bare, Math.min(l + 20, 60000)); })();
    return;
  }

  /* ---------------- words (all original; reviewed by Ricky) */
  var NAME = { warning: "THE WARNING", unite: "FIVE NATIONS UNITE", lastnight: "THE LAST NIGHT" };
  var RUMOR = {
    warning: [
      "Did you see the sky flicker last night? Like something blinked up there.",
      "My neighbour's lamp was still burning this morning. Door open. Nobody home.",
      "The old wells are humming. My grandmother says they did that once before, long ago.",
      "There's a crack in the clouds over the hills. It was smaller yesterday. I'm sure of it.",
      "Even the crows went quiet today. Strange, isn't it?",
      "The academy cancelled night drills. Nobody will say why.",
      "I dreamed of a world I've never seen. New villages, new skies. It felt more real than this one.",
      "An old traveler swore there's land beyond the rift. A whole new world, waiting.",
      "The elders keep saying one word when they think nobody's listening. \"Next.\""
    ],
    unite: [
      "Messengers from all five villages came through the gate at dawn. All five! That never happens.",
      "They lit the beacon on the hill. My father says it means the nations are calling to each other.",
      "A Sand courier bought bread here this morning and paid double. Said we'd need friends soon.",
      "The Mission Desk posted Alliance Orders. Everyone's doing their part.",
      "Old rivals training side by side. Feels like the end of the world, or the start of something.",
      "Whatever's coming, no single village can stop it alone. Everyone's saying it now.",
      "The scouts say the rift shows another world on the other side. Mountains that aren't on any map.",
      "My grandfather says every era ends so a new one can begin. He says this one is almost here.",
      "Someone carved a mark on the gate last night. Nobody knows it. They say it's from the new world."
    ],
    lastnight: [
      "Look at the moon. It's red. I don't want to look at it anymore.",
      "Ash keeps falling, but nothing is burning. Nothing we can see.",
      "They're saying tomorrow. When the clock reaches zero.",
      "I packed my things, then unpacked them. Where would I even go?",
      "If you're heading out tonight, stay close to the lights.",
      "Whatever happens tomorrow, thank you for protecting this place.",
      "When this world ends, they say a new one opens. A new generation of shinobi.",
      "I heard the next world won't remember any of us. Do you think that's true?",
      "Tomorrow the old world falls. After that... something new. Something nobody's ready for."
    ]
  };
  var ANN = {
    warning: [
      { t: "VILLAGE NOTICE", x: "Strange lights have been reported over the hills. Stay inside the walls after dark." },
      { t: "VILLAGE NOTICE", x: "Several villagers are missing. If you see anything unusual, report it to the Mission Desk." },
      { t: "THE SKY IS OPENING", x: "The seam above the Five Nations grows wider by the hour." },
      { t: "VILLAGE NOTICE", x: "All shinobi: keep your gear ready. Something is waking." }
    ],
    unite: [
      { t: "THE FIVE NATIONS UNITE", x: "Leaf, Sand, Mist, Cloud and Stone stand as one. Alliance Orders are posted." },
      { t: "ALLIANCE NOTICE", x: "Beacons burn in every village. Follow the light if you are lost." },
      { t: "ALLIANCE NOTICE", x: "Old grudges are set aside. Train together. Fight together." },
      { t: "ALLIANCE NOTICE", x: "One night remains after this one. Prepare." }
    ],
    lastnight: [
      { t: "THE LAST NIGHT", x: "The moon has turned red. At 2:30 PM Central, THE LAST SHINOBI begins." },
      { t: "GLOBAL NOTICE", x: "Final Orders are posted. Every shinobi is called." },
      { t: "GLOBAL NOTICE", x: "ONE FINAL NIGHT. ONE FINAL BATTLE. ONE FINAL LEGACY." },
      { t: "GLOBAL NOTICE", x: "Be there when the clock reaches zero." }
    ]
  };
  var TRIXY_NAME = "Trixy", TRIXY_TITLE = "THE GOD OF SHINOBI";
  var TRIXY = {
    warning: [
      "So. You are the one the sky keeps watching.",
      "Lower your hand. I did not come to fight. Not yet, and not you.",
      "Look up tonight. The seam above your village has begun to open. It was sealed long before your nations had names.",
      "Every jutsu you have learned borrows from something that was buried. Now it is asking for it back.",
      "Three nights remain. Train while your hands still listen to you."
    ],
    unite: [
      "You noticed the empty houses. Good. Most never do.",
      "Leaf, Sand, Mist, Cloud, Stone. Five walls, built in a ring around one grave.",
      "Alone, each village is a lock with no key. Together, they are the seal itself.",
      "Light your beacon. Stand with the other four. Old grudges will not matter on the last day.",
      "When the five stand as one, perhaps I will tell you the rest."
    ],
    lastnight: [
      "The moon bleeds tonight. You feel it in your chakra, don't you? A tide pulling the wrong way.",
      "I have watched every era of shinobi rise, and every one of them fall. This is the first time I have been afraid.",
      "Tomorrow it ends. When the clock above you reaches zero, the last shinobi will be called.",
      "What waits beneath the Five Nations remembers every one of you.",
      "Be there. Bring everything you are. I will be watching."
    ]
  };
  var BOARD = {
    unite: { title: "ALLIANCE ORDERS", sub: "Each nation does its part. Same missions, same rewards: the Mission Desk keeps the books.", ids: ["errand", "herbs", "sweep", "ren_race"] },
    lastnight: { title: "FINAL ORDERS", sub: "Every shinobi is called before the last night ends.", ids: ["sweep", "jonin", "sealedbeast"] }
  };
  var VILL = [ // original crests, drawn below; colours from the game's village banners
    { k: "leaf", n: "LEAF", col: "#7fd36a" }, { k: "sand", n: "SAND", col: "#e8c27a" }, { k: "mist", n: "MIST", col: "#9ec7c9" },
    { k: "cloud", n: "CLOUD", col: "#d8e6ff" }, { k: "stone", n: "STONE", col: "#c9a98a" }
  ];
  var CREST = {
    leaf: '<path d="M50 16C30 30 26 56 50 84C74 56 70 30 50 16Z" fill="none" stroke="currentColor" stroke-width="6"/><path d="M50 30V76M50 46L38 38M50 58L62 50" stroke="currentColor" stroke-width="4" fill="none"/>',
    sand: '<path d="M14 62Q32 44 50 62T86 62M14 76Q32 58 50 76T86 76M24 46Q38 32 52 46" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>',
    mist: '<path d="M50 12C40 30 26 44 26 60A24 24 0 0 0 74 60C74 44 60 30 50 12Z" fill="none" stroke="currentColor" stroke-width="6"/><path d="M36 58Q43 52 50 58T64 58M38 70Q44 64 50 70T62 70" fill="none" stroke="currentColor" stroke-width="4"/>',
    cloud: '<path d="M26 62A12 12 0 0 1 30 40A16 16 0 0 1 60 34A13 13 0 0 1 76 50A10 10 0 0 1 74 62Z" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/><path d="M54 62L44 78H54L46 92" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>',
    stone: '<path d="M10 80L36 34L50 56L62 40L90 80Z" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/><path d="M30 80L44 60L56 80" fill="none" stroke="currentColor" stroke-width="4"/>'
  };
  function crestSvg(k, size) { return '<svg viewBox="0 0 100 100" width="' + size + '" height="' + size + '" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="rgba(0,0,0,.35)" stroke="currentColor" stroke-width="3"/>' + CREST[k] + "</svg>"; }

  /* ---------------- helpers */
  var dead3d = 0, errs = 0, errs3 = 0;
  var F173 = (function () { try { return W.__slFreeze173 !== false && !(W.localStorage && W.localStorage.getItem("slFreeze173") === "0"); } catch (e) { return true; } })(); // up173f freeze fix
  var Z = { f: F173, builds: 0, buildFail: 0, keeps: 0, tex: 0, cctx: 0, skipNoise: 0, wraps: { world: 0, npc: 0, inter: 0 }, nextBuild: 0 }, B173 = null, TEX173 = {}, ctxT173 = 0, ctxG173 = null;
  function err(e) { errs++; try { API.state && (API.state.lastErr = String(e && e.message || e).slice(0, 200)); } catch (x) {} }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function SLx() { return W.SL || null; }
  function game() { var s = SLx(); return s && s.game || null; }
  var CTX = null; // the game context, refreshed once a second (never per frame)
  function cctxFresh() { try { return typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { return null; } }
  function cctx() { return CTX || (CTX = cctxFresh()); }
  function T3() { var c = cctx(); return (c && c.T3) || null; }
  function synth() { return W.__slSynth || null; }
  function tone(a, b, c, d, e, f) { try { var s = synth(); s && s.tone(a, b, c, d, e, f || 0); } catch (x) {} }
  function noise(a, b, c, d, e, f, g) { if (F173 && S && S.tier !== "full") { Z.skipNoise++; return; } try { var s = synth(); s && s.noise(a, b, c, d, e, f, g || 0); } catch (x) {} }
  function tier() {
    var f = lsg("slSL2m1Tier"); if (f === "low" || f === "full") return f;
    if (W.__slLite163) return "low"; var g = game(), q = g && g.quality; if (q === "low" || q === "medium") return "low"; return "full"; // "high" and "auto" get the full show
  }
  function dayKey(ph) { return ph + "_r2"; } // one countdown day per phase
  function camShake(a) { try { if (tier() !== "full") return; var g = game(); g && typeof g.shake === "function" && g.shake(a); } catch (e) {} }

  /* ---------------- DOM layer */
  var CSS =
    "#sl2m1{position:fixed;inset:0;pointer-events:none;z-index:8990;font-family:Georgia,'Times New Roman',serif}" +
    "#sl2m1 .ann{position:absolute;left:50%;top:84px;transform:translate(-50%,-12px);opacity:0;transition:opacity .5s,transform .5s;max-width:86vw;text-align:center;" +
    "background:linear-gradient(180deg,rgba(8,6,20,.9),rgba(8,6,20,.75));border:1px solid rgba(160,120,255,.5);border-radius:10px;padding:8px 16px;color:#e8e2ff;letter-spacing:.06em;box-shadow:0 0 18px rgba(110,60,255,.35)}" +
    "#sl2m1 .ann.on{opacity:1;transform:translate(-50%,0)}#sl2m1 .ann b{display:block;font-size:13px;letter-spacing:.2em;color:#fff;text-shadow:0 0 8px #8a5cff}#sl2m1 .ann span{font-size:12px;opacity:.9}" +
    "#sl2m1.unite .ann{border-color:rgba(255,214,120,.6);box-shadow:0 0 18px rgba(255,190,80,.35)}#sl2m1.unite .ann b{text-shadow:0 0 8px #ffc24a}" +
    "#sl2m1.lastnight .ann{border-color:rgba(255,70,60,.65);box-shadow:0 0 18px rgba(255,40,30,.4)}#sl2m1.lastnight .ann b{text-shadow:0 0 8px #ff3a2a}" +
    "#sl2m1 .edge{position:absolute;inset:0;opacity:0;box-shadow:inset 0 0 80px 18px rgba(90,40,200,.55)}#sl2m1 .edge.go{animation:sl2edge 1.1s ease-out}" +
    "@keyframes sl2edge{0%{opacity:0;transform:translate(0,0)}10%{opacity:1;transform:translate(-3px,1px)}20%{transform:translate(3px,-2px)}30%{transform:translate(-2px,2px)}40%{transform:translate(2px,0)}55%{opacity:.8;transform:translate(-1px,1px)}100%{opacity:0;transform:none}}" +
    "#sl2m1 .lb{position:absolute;left:0;right:0;height:0;background:#000;transition:height .7s ease}#sl2m1 .lb.t{top:0}#sl2m1 .lb.b{bottom:0}#sl2m1.lbon .lb{height:11vh}" +
    "#sl2m1.lbon .ann{top:13vh}" +
    "#sl2m1 .dim{position:absolute;inset:0;background:#000;opacity:0;transition:opacity 1s linear}" +
    "#sl2m1 .cnt{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);font-size:min(22vw,150px);color:#fff;font-weight:bold;opacity:0;text-shadow:0 0 30px #ff2a2a}" +
    "#sl2m1 .cnt.on{animation:sl2cnt .95s ease-out}@keyframes sl2cnt{0%{opacity:0;transform:translate(-50%,-50%) scale(1.6)}20%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) scale(.9)}}" +
    "#sl2m1 .flash{position:absolute;inset:0;background:#fff;opacity:0}#sl2m1 .flash.go{animation:sl2flash 1.8s ease-out}@keyframes sl2flash{0%{opacity:0}8%{opacity:1}100%{opacity:0}}" +
    "#sl2m1 .begun{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);text-align:center;color:#fff;opacity:0;transition:opacity 1.2s;letter-spacing:.2em}" +
    "#sl2m1 .begun.on{opacity:1}#sl2m1 .begun b{display:block;font-size:min(7vw,44px);text-shadow:0 0 18px #ff3a2a}#sl2m1 .begun span{font-size:min(3.4vw,16px);opacity:.85}" +
    "#sl2m1 .rev{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:radial-gradient(circle,rgba(30,20,0,.55),rgba(0,0,0,0) 70%)}#sl2m1 .rev.on{display:flex}" +
    "#sl2m1 .rev .ring{position:relative;width:min(80vw,360px);height:min(80vw,360px)}" +
    "#sl2m1 .rev .cr{position:absolute;left:50%;top:50%;width:84px;height:84px;margin:-42px;opacity:0}" +
    "#sl2m1 .rev.go .cr{animation:sl2crest 1.4s cubic-bezier(.2,.8,.2,1) forwards}" +
    "@keyframes sl2crest{0%{opacity:0;transform:translate(var(--fx),var(--fy)) scale(.6) rotate(-90deg)}70%{opacity:1}100%{opacity:1;transform:translate(var(--tx),var(--ty)) scale(1) rotate(0)}}" +
    "#sl2m1 .rev .joint{position:absolute;inset:18%;border-radius:50%;border:2px solid rgba(255,214,120,0);transition:border-color .8s,box-shadow .8s}#sl2m1 .rev.join .joint{border-color:rgba(255,214,120,.9);box-shadow:0 0 30px rgba(255,190,80,.7),inset 0 0 30px rgba(255,190,80,.4)}" +
    "#sl2m1 .rev .ttl{position:absolute;left:0;right:0;bottom:-46px;text-align:center;color:#ffe9b0;font-size:15px;letter-spacing:.24em;opacity:0;transition:opacity .8s;text-shadow:0 0 10px #ffb43a}#sl2m1 .rev.join .ttl{opacity:1}" +
    "#sl2m1 .tx{position:absolute;inset:0;opacity:0;transition:opacity 1s;background:radial-gradient(circle at 50% 45%,rgba(0,0,0,0) 30%,rgba(6,2,12,.75))}#sl2m1 .tx.on{opacity:1}" +
    "#sl2m1 .txt{position:absolute;left:50%;top:22%;transform:translate(-50%,0);text-align:center;opacity:0;transition:opacity 1s,letter-spacing 1.6s;letter-spacing:.05em;color:#f3d488}" +
    "#sl2m1 .txt.on{opacity:1;letter-spacing:.32em}#sl2m1 .txt b{display:block;font-size:min(9vw,40px);text-shadow:0 0 18px #d9b45a}#sl2m1 .txt span{font-size:min(3.2vw,13px);color:#d8cfb8}" +
    "#sl2m1 .tdlg{position:absolute;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(560px,92vw);pointer-events:auto;display:none;" +
    "background:linear-gradient(180deg,rgba(18,12,6,.94),rgba(10,8,4,.9));border:1px solid #b8913d;border-radius:12px;padding:10px 14px 10px;color:#f1e6c8;box-shadow:0 0 22px rgba(217,180,90,.35)}" +
    "#sl2m1 .tdlg.on{display:block}#sl2m1 .tdlg .who{font-size:12px;letter-spacing:.18em;color:#f3d488}#sl2m1 .tdlg .who i{font-style:normal;opacity:.7;font-size:10px;margin-left:6px}" +
    "#sl2m1 .tdlg p{margin:6px 0 8px;font-size:15px;line-height:1.35;min-height:40px}#sl2m1 .tdlg .row{display:flex;justify-content:flex-end;gap:8px}" +
    "#sl2m1 button{font:inherit;cursor:pointer;min-height:36px;padding:6px 14px;border-radius:8px;border:1px solid #b8913d;background:#2a2012;color:#f3d488;pointer-events:auto}" +
    "#sl2m1 .brd{position:absolute;right:10px;top:120px;width:min(330px,90vw);pointer-events:auto;display:none;background:rgba(10,10,18,.94);border:1px solid rgba(255,214,120,.6);border-radius:12px;padding:10px 12px;color:#eee}" +
    "#sl2m1.lastnight .brd{border-color:rgba(255,70,60,.7)}#sl2m1 .brd.on{display:block}#sl2m1 .brd h4{margin:0 0 2px;font-size:13px;letter-spacing:.2em;color:#ffe3a0}#sl2m1 .brd small{display:block;opacity:.75;font-size:11px;margin-bottom:6px}" +
    "#sl2m1 .brd .m{display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:5px 0;border-top:1px solid rgba(255,255,255,.08)}#sl2m1 .brd .m em{font-style:normal;opacity:.8}#sl2m1 .brd .m em.d{color:#8fe08a}#sl2m1 .brd .m em.a{color:#ffd36a}" +
    "#sl2m1 .brd .row{display:flex;gap:8px;justify-content:flex-end;margin-top:8px}";
  var root = null, el = {};
  function mk(tag, cls, parent) { var e = D.createElement(tag); if (cls) e.className = cls; (parent || root).appendChild(e); return e; }
  function ui() {
    if (root) return root; if (!D.body) return null;
    var st = D.createElement("style"); st.textContent = CSS; (D.head || D.body).appendChild(st);
    root = D.createElement("div"); root.id = "sl2m1"; D.body.appendChild(root);
    el.edge = mk("div", "edge"); el.lbt = mk("div", "lb t"); el.lbb = mk("div", "lb b"); el.dim = mk("div", "dim");
    el.ann = mk("div", "ann"); el.annT = mk("b", "", el.ann); el.annX = mk("span", "", el.ann);
    el.rev = mk("div", "rev"); el.ring = mk("div", "ring", el.rev); el.joint = mk("div", "joint", el.ring); el.revT = mk("div", "ttl", el.ring);
    el.revT.textContent = "THE FIVE NATIONS STAND AS ONE"; el.crests = [];
    for (var i = 0; i < VILL.length; i++) {
      var c = mk("div", "cr", el.ring), a = -Math.PI / 2 + i * Math.PI * 2 / 5, r = 118;
      c.style.color = VILL[i].col; c.innerHTML = crestSvg(VILL[i].k, 84);
      c.style.setProperty && (c.style.setProperty("--tx", Math.round(Math.cos(a) * r) + "px"), c.style.setProperty("--ty", Math.round(Math.sin(a) * r) + "px"),
        c.style.setProperty("--fx", Math.round(Math.cos(a) * 900) + "px"), c.style.setProperty("--fy", Math.round(Math.sin(a) * 900) + "px"));
      c.style.animationDelay = (i * 0.18) + "s"; el.crests.push(c);
    }
    el.tx = mk("div", "tx"); el.txt = mk("div", "txt"); var b = mk("b", "", el.txt); b.textContent = TRIXY_NAME; var s = mk("span", "", el.txt); s.textContent = TRIXY_TITLE;
    el.tdlg = mk("div", "tdlg"); el.tWho = mk("div", "who", el.tdlg); el.tWho.innerHTML = TRIXY_NAME + "<i>" + TRIXY_TITLE + "</i>";
    el.tP = mk("p", "", el.tdlg); var row = mk("div", "row", el.tdlg);
    el.tSkip = mk("button", "", row); el.tSkip.type = "button"; el.tSkip.textContent = "Skip";
    el.tNext = mk("button", "", row); el.tNext.type = "button"; el.tNext.textContent = "Next";
    el.tSkip.addEventListener("click", function () { trixyEnd(true); });
    el.tNext.addEventListener("click", function () { trixyNext(); });
    el.brd = mk("div", "brd"); el.brdH = mk("h4", "", el.brd); el.brdS = mk("small", "", el.brd); el.brdL = mk("div", "", el.brd);
    var br = mk("div", "row", el.brd); el.brdGo = mk("button", "", br); el.brdGo.type = "button"; el.brdGo.textContent = "Mission Desk";
    el.brdX = mk("button", "", br); el.brdX.type = "button"; el.brdX.textContent = "Close";
    el.brdGo.addEventListener("click", function () { boardClose(); try { var s = SLx(); s && s.openMenu && s.openMenu("missions"); } catch (e) {} });
    el.brdX.addEventListener("click", boardClose);
    el.cnt = mk("div", "cnt"); el.flash = mk("div", "flash");
    el.begun = mk("div", "begun"); var bb = mk("b", "", el.begun); bb.textContent = "THE LAST SHINOBI HAS BEGUN"; var bs = mk("span", "", el.begun); bs.textContent = "THE ERA OF SHINOBI IS ENDING";
    return root;
  }
  function setRootPhase(ph) { if (!ui()) return; root.className = ph; }
  function restart(e, cls) { if (!e) return; e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }

  /* announcements: one at a time, non-blocking */
  var annUntil = 0, annTimer = 0;
  function announce(a, ph, opt) {
    if (!ui()) return false; opt = opt || {};
    el.annT.textContent = a.t; el.annX.textContent = a.x; el.ann.classList.add("on");
    if (ph === "warning" || opt.shudder) { restart(el.edge, "go"); camShake(0.18); tone("sine", 92, 61, 1.4, 0.08); }
    var lb = ph === "lastnight" && !opt.noLetterbox && !inCombat();
    if (lb) { root.classList.add("lbon"); tone("triangle", 220, 110, 1.8, 0.06); }
    annUntil = Date.now() + (opt.ms || 6500); clearTimeout(annTimer);
    annTimer = setTimeout(function () { el.ann.classList.remove("on"); root.classList.remove("lbon"); annUntil = 0; }, opt.ms || 6500);
    return true;
  }
  function busy() { return annUntil > Date.now() || revOn || trixy.on || build.on; }

  /* Alliance / Final Orders board (a view over existing missions; no new rewards) */
  function boardOpen(ph) {
    if (!ui()) return; var B = BOARD[ph]; if (!B) return;
    var c = cctx(), M = (c && c.MISSIONS) || [], s = SLx(), prof = s && s.profile, ms = prof && prof.missions || {};
    el.brdH.textContent = B.title; el.brdS.textContent = B.sub; el.brdL.textContent = "";
    for (var i = 0; i < B.ids.length; i++) {
      var id = B.ids[i], m = null; for (var j = 0; j < M.length; j++) if (M[j] && M[j].id === id) { m = M[j]; break; }
      if (!m) continue;
      var done = Array.isArray(ms.done) && ms.done.indexOf(id) >= 0, act = ms.active && ms.active[id];
      var r = mk("div", "m", el.brdL), n = mk("span", "", r), st = mk("em", done ? "d" : act ? "a" : "", r);
      n.textContent = (m.rank ? m.rank + " · " : "") + m.title; st.textContent = done ? "Done" : act ? "Active" : "Open";
    }
    el.brd.classList.add("on");
  }
  function boardClose() { el.brd && el.brd.classList.remove("on"); }

  /* era166 integration: one phase line under the existing banner, never a second banner */
  function eraPhase(ph) {
    try {
      var E = W.SLEra166; if (!E || !E.setPhase) return;
      if (ph === "warning") E.setPhase("THE WARNING"); else if (ph === "unite") E.setPhase("WED \u2022 FIVE NATIONS UNITE", "ORDERS", function () { boardOpen("unite"); });
      else if (ph === "lastnight") E.setPhase(now() >= T.MON ? "TODAY \u2022 THE FINAL HOURS" : "THU \u2022 THE LAST NIGHT", "ORDERS", function () { boardOpen("lastnight"); });
      else E.setPhase("");
    } catch (e) {}
  }

  /* ---------------- player state */
  var lastPos = { x: 0, z: 0, t: 0, still: 0 }, playT = 0;
  function player() { var g = game(); return g && g.player || null; }
  function inCombat() {
    try {
      var m = W.__slMusSt;
      if (m && typeof m.combatT === "number") return m.combatT > 0 || m.calmT < 6;
      var g = game(), p = player(); if (!g || !p) return false; var en = g.enemies || [];
      for (var i = 0; i < en.length; i++) { var e = en[i]; if (e && !e.dead && e.pos && Math.abs(e.pos.x - p.pos.x) + Math.abs(e.pos.z - p.pos.z) < 30) return true; }
    } catch (e) {}
    return false;
  }
  function menusOpen() {
    var s = SLx(); if (!s) return true;
    try { if (s.menuOpen || (s.hud && s.hud.dialogOpen) || s.cineActive) return true; if (D.querySelector && D.querySelector(".modal.show, #creator, #adminGate")) return true; } catch (e) {}
    return false;
  }
  function inSafe() {
    var p = player(); if (!p || !p.pos) return false; var x = p.pos.x, z = p.pos.z;
    if (Math.abs(x) < 200 && Math.abs(z) < 200) return true;
    try { var c = cctx(), V = c && c.REG && c.REG.VSITES; if (V) for (var k in V) { var s = V[k]; if (s && s.c && Math.hypot(x - s.c[0], z - s.c[1]) < (s.r || 120) + 20) return true; } } catch (e) {}
    return false;
  }
  function idleOK() {
    var s = SLx(), p = player(); if (!s || !s.playing || !p || p.dead) return false;
    return !menusOpen() && !inCombat() && inSafe() && lastPos.still >= 3 && playT >= 30;
  }
  function trackPlayer(dt) {
    var p = player(), s = SLx(); if (!p || !p.pos || !s || !s.playing) { lastPos.still = 0; return; }
    playT += dt; var d = Math.abs(p.pos.x - lastPos.x) + Math.abs(p.pos.z - lastPos.z);
    lastPos.still = d < 1.5 * dt ? lastPos.still + dt : 0; lastPos.x = p.pos.x; lastPos.z = p.pos.z;
  }

  /* ---------------- 3D layer: made once per world, reused every frame */
  var X = null; // { T, g, sky, scene, moon, moonCol, rift, beacons[], embers, smoke, tmp... }
  var C = {}; // reusable colours
  function colors(T) { if (C.ok) return; C.violet = new T.Color(0x2a1640); C.flash = new T.Color(0xb8a8ff); C.gold = new T.Color(0x6a5018); C.dark = new T.Color(0x07030a); C.red = new T.Color(0xff3a2a); C.ok = 1; }
  function canvasTex(T, w, h, draw) { if (F173) { var ck = w + "x" + h; if (TEX173[ck]) return TEX173[ck]; Z.tex++; return (TEX173[ck] = canvasTex0(T, w, h, draw)); } return canvasTex0(T, w, h, draw); }
  function canvasTex0(T, w, h, draw) { var cv = D.createElement("canvas"); cv.width = w; cv.height = h; var x = cv.getContext && cv.getContext("2d"); if (x) draw(x, w, h); return new T.CanvasTexture(cv); }
  function points(T, n, col, size, add) {
    var geo = new T.PlaneGeometry(1, 1, n - 1, 0), pos = geo.attributes.position, A = pos.array;
    for (var i = 0; i < A.length; i++) A[i] = 0;
    var colA = new Float32Array(A.length); geo.setAttribute("color", new pos.constructor(colA, 3)); geo.setIndex && geo.setIndex(null);
    var mat = new T.PointsMaterial({ size: size, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, fog: false, blending: add ? T.AdditiveBlending : T.NormalBlending, sizeAttenuation: true });
    var p = new T.Points(geo, mat); p.frustumCulled = false; p.renderOrder = 5;
    return { p: p, A: A, Ccol: colA, n: A.length / 3, pos: pos, col: geo.attributes.color, v: new Float32Array(A.length), life: new Float32Array(A.length / 3) };
  }
  function face(o, roll) { // turn a +z-facing plane, placed in the sky group, toward the group's centre (the player)
    var p = o.position; o.rotation.order = "YXZ"; o.rotation.set(Math.atan2(p.y, Math.hypot(p.x, p.z)), Math.atan2(-p.x, -p.z), roll || 0);
  }
  function findMoon(scene) {
    var hit = null;
    try { scene.traverse(function (o) { if (hit || !o.isMesh || !o.geometry || o.geometry.type !== "CircleGeometry") return; var pr = o.geometry.parameters; if (pr && pr.radius === 6 && o.material && o.material.color && o.material.color.getHex() === 0xe8eeff) hit = o; }); } catch (e) {}
    return hit;
  }
  function build3d(g) {
    var T = T3(); if (!T || !g || !g.scene || dead3d || W.__slSafe176On) return null; colors(T);
    var x = { T: T, g: g, world: g.world, scene: g.scene, made: [] }; B173 = x;
    x.moon = findMoon(g.scene); x.sky = x.moon && x.moon.parent || null; x.ownSky = !x.sky;
    if (!x.sky) { x.sky = new T.Group(); g.scene.add(x.sky); x.made.push(x.sky); }
    x.root = new T.Group(); x.sky.add(x.root); x.made.push(x.root);
    x.moonOrig = x.moon ? x.moon.material.color.getHex() : 0;
    // rift: a jagged seam with a violet glow, opening over Friday
    x.riftTex = canvasTex(T, 128, 512, function (c, w, h) {
      var gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, "rgba(120,60,255,0)"); gr.addColorStop(0.5, "rgba(170,120,255,.55)"); gr.addColorStop(1, "rgba(120,60,255,0)");
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.strokeStyle = "rgba(255,240,255,1)"; c.lineWidth = 5; c.beginPath(); var px = w / 2; c.moveTo(px, 4);
      for (var y = 24; y < h - 4; y += 24) { px = w / 2 + ((y * 7919) % 37 - 18) * 1.4; c.lineTo(px, y); } c.stroke();
      c.lineWidth = 2; c.strokeStyle = "rgba(200,170,255,.9)"; for (var k = 0; k < 6; k++) { var yy = 60 + k * 70, sx = w / 2 + ((k * 31) % 9 - 4) * 3; c.beginPath(); c.moveTo(sx, yy); c.lineTo(sx + (k % 2 ? 26 : -26), yy + 30); c.stroke(); }
    });
    x.rift = new T.Mesh(new T.PlaneGeometry(14, 56), new T.MeshBasicMaterial({ map: x.riftTex, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, side: T.DoubleSide, opacity: 0 }));
    x.rift.position.set(-70, 95, -105); face(x.rift, 0.5); x.rift.visible = false; x.rift.renderOrder = 4; x.root.add(x.rift);
    // blood moon + blue glow (Sunday)
    x.glowTex = canvasTex(T, 128, 128, function (c, w) { var gr = c.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = gr; c.fillRect(0, 0, w, w); });
    x.bmoon = new T.Mesh(new T.CircleGeometry(9, 28), new T.MeshBasicMaterial({ color: 0xff3a2a, fog: false, transparent: true, depthWrite: false }));
    x.bglow = new T.Sprite(new T.SpriteMaterial({ map: x.glowTex, color: 0x3a6bff, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, opacity: 0.85 }));
    x.bglow.scale.set(46, 46, 1); x.bmoon.position.set(80, 105, -90); face(x.bmoon, 0); x.bglow.position.copy(x.bmoon.position).multiplyScalar(1.01);
    x.bmoon.visible = x.bglow.visible = false; x.bmoon.renderOrder = 3; x.bglow.renderOrder = 2; x.root.add(x.bglow); x.root.add(x.bmoon);
    // beacons (Saturday): one pillar per village, pointing the way, a flare rising in it
    x.pillarTex = canvasTex(T, 32, 256, function (c, w, h) { var gr = c.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = gr; c.fillRect(w * 0.3, 0, w * 0.4, h); });
    x.beacons = [];
    for (var i = 0; i < VILL.length; i++) {
      var col = new T.Color(VILL[i].col), pil = new T.Sprite(new T.SpriteMaterial({ map: x.pillarTex, color: col, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, opacity: 0.7 }));
      var fl = new T.Sprite(new T.SpriteMaterial({ map: x.glowTex, color: col, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
      pil.center && pil.center.set(0.5, 0); pil.scale.set(5, 70, 1); fl.scale.set(6, 6, 1); pil.visible = fl.visible = false;
      g.scene.add(pil); g.scene.add(fl); x.made.push(pil, fl); x.beacons.push({ k: VILL[i].k, pil: pil, fl: fl, ft: i * 7.3, h: 0 });
    }
    // embers + ash (Sunday), around the player
    x.emb = points(T, 220, 0, 0.32, false); x.root.add(x.emb.p); x.emb.p.visible = false; x.emb.init = false;
    // dark smoke bursts (villager vanish, Trixy arrival), in world space
    x.smk = points(T, 64, 0, 0.5, false); g.scene.add(x.smk.p); x.made.push(x.smk.p); x.smk.p.visible = false; x.smk.t = 0;
    x.v3 = new T.Vector3();
    return x;
  }
  function attached173(o, sc) { for (var i = 0; o && i < 24; i++, o = o.parent) if (o === sc) return true; return false; }
  function keep3d(x, g) { // same game and scene, our objects still in it: only the world object changed, keep the layer
    if (!x || x.g !== g || !g.scene || x.scene !== g.scene || !attached173(x.root, g.scene)) return false;
    for (var i = 0; i < x.beacons.length; i++) if (x.beacons[i].pil.parent !== g.scene) return false; Z.keeps++; return true;
  }
  function build3dSafe(g) {
    B173 = null; var x = null;
    try { x = build3d(g); } catch (e) {
      err(e); Z.buildFail++; var b = B173; B173 = null;
      try { if (b) for (var i = 0; i < b.made.length; i++) { var o = b.made[i]; o && o.parent && o.parent.remove(o); } } catch (er) {}
      if (Z.buildFail >= 3) dead3d = 1; Z.nextBuild = Date.now() + 10000; return null;
    }
    B173 = null; if (x) { Z.builds++; Z.nextBuild = Date.now() + 10000; } return x;
  }
  function dispose3d() {
    if (!X) return;
    try {
      if (X.moon) { X.moon.material.color.setHex(X.moonOrig); }
      for (var i = 0; i < X.made.length; i++) { var o = X.made[i]; o.parent && o.parent.remove(o); }
      var tr = function (o) { try { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); } catch (e) {} };
      X.root.traverse && X.root.traverse(tr); X.beacons.forEach(function (b) { tr(b.pil); tr(b.fl); }); tr(X.smk.p);
      X.riftTex.dispose(); X.glowTex.dispose(); X.pillarTex.dispose();
    } catch (e) {}
    trixyModelDrop(); X = null;
  }

  /* smoke burst: n particles from (x,y,z) rising */
  function smoke(x, y, z, tint) {
    if (!X) return; var s = X.smk, n = tier() === "full" ? s.n : Math.min(s.n, 24), A = s.A, V = s.v, Cc = s.Ccol;
    for (var i = 0; i < s.n; i++) {
      var j = i * 3, h = hash("s" + i) / 4294967296, h2 = hash("t" + i) / 4294967296;
      if (i >= n) { A[j] = 0; A[j + 1] = -999; A[j + 2] = 0; continue; }
      A[j] = x + (h - 0.5) * 0.9; A[j + 1] = y + h2 * 1.8; A[j + 2] = z + (h2 - 0.5) * 0.9;
      V[j] = (h - 0.5) * 1.2; V[j + 1] = 0.8 + h * 1.6; V[j + 2] = (h2 - 0.5) * 1.2;
      var gold = tint && i % 4 === 0; Cc[j] = gold ? 0.85 : 0.12 + h * 0.08; Cc[j + 1] = gold ? 0.7 : 0.05; Cc[j + 2] = gold ? 0.3 : 0.18 + h2 * 0.1;
    }
    s.pos.needsUpdate = true; s.col.needsUpdate = true; s.t = 2.2; s.p.visible = true; s.p.material.opacity = 0.95;
  }

  /* ---------------- per-frame (called right after the game's own world.update) */
  var S = { ph: "none", p: 0, t: 0, fl: 0, flNext: 6, eerieNext: 20, tier: "full", prevNow: 0 };
  API.state = S; API.z173 = Z;
  function frame(dt) {
    var x = X; if (!x) return; var g = x.g, T = x.T, sc = g.scene, ph = S.ph, full = S.tier === "full";
    S.t += dt;
    if (x.ownSky) { var pp = player(); pp && pp.pos && x.sky.position.set(pp.pos.x, pp.pos.y, pp.pos.z); }
    var bg = sc.background && sc.background.isColor ? sc.background : null, fog = sc.fog;
    if (ph === "warning") {
      var k, q173 = !F173 || (S.fn173 = ((S.fn173 | 0) + 1) & 3) === 0 || S.k173 == null;
      if (q173) { k = 0.22 + 0.1 * Math.sin(S.t * 1.3) + 0.12 * S.p;
      if (full && Math.sin(S.t * 7.1) * Math.sin(S.t * 2.3) > 0.93) k += 0.15; S.k173 = k; } else k = S.k173; // flicker
      bg && bg.lerp(C.violet, k); fog && fog.color.lerp(C.violet, k * 0.8);
      S.flNext -= dt; if (S.flNext <= 0) { S.fl = 0.18; S.flNext = (full ? 9 : 16) + (hash("f" + (S.t | 0)) % 11); noise(1.6, 220, 50, 0.7, 0.1, "lowpass", 1.2); }
      if (S.fl > 0) { S.fl -= dt; bg && bg.lerp(C.flash, 0.55); fog && fog.color.lerp(C.flash, 0.3); }
      if (F173 && !full) x.rift.visible = false; else if (q173 || S.fl > 0 || !x.rift.visible) {
      x.rift.visible = true; x.rift.material.opacity = 0.55 + 0.25 * Math.sin(S.t * 2.1) + (S.fl > 0 ? 0.3 : 0);
      var sp = 0.35 + 0.65 * S.p; x.rift.scale.set(0.6 + 0.6 * sp, sp, 1); }
    } else x.rift.visible = false;
    if (ph === "unite") {
      bg && bg.lerp(C.gold, 0.1); fog && fog.color.lerp(C.gold, 0.06);
      beacons(dt, true);
    } else if (x.beacons[0].pil.visible) beacons(dt, false);
    if (ph === "lastnight") {
      var dk = Math.min(0.88, 0.35 + 0.5 * S.p);
      bg && bg.lerp(C.dark, dk); fog && fog.color.lerp(C.dark, dk * 0.9);
      if (fog && fog.far) fog.near = Math.min(fog.near, fog.far * (0.3 - 0.12 * S.p));
      x.bmoon.visible = x.bglow.visible = true; x.bglow.material.opacity = 0.65 + 0.2 * Math.sin(S.t * 0.9);
      if (x.moon) x.moon.visible = false;
      embers(dt, full);
    } else { x.bmoon.visible = x.bglow.visible = false; x.emb.p.visible = false; }
    if (build.on && build.dimK > 0) { bg && bg.lerp(C.dark, build.dimK); fog && fog.color.lerp(C.dark, build.dimK); }
    if (x.smk.t > 0) {
      var s = x.smk, A = s.A, V = s.v; s.t -= dt; for (var i = 0; i < s.n; i++) { var j = i * 3; A[j] += V[j] * dt; A[j + 1] += V[j + 1] * dt; A[j + 2] += V[j + 2] * dt; V[j] *= 0.98; V[j + 2] *= 0.98; }
      s.pos.needsUpdate = true; s.p.material.opacity = Math.max(0, Math.min(0.95, s.t / 1.4)); if (s.t <= 0) s.p.visible = false;
    }
    if (trixy.model) trixyFrame(dt);
  }
  function beacons(dt, on) {
    var x = X, p = player(), c = cctx(), V = c && c.REG && c.REG.VSITES;
    for (var i = 0; i < x.beacons.length; i++) {
      var b = x.beacons[i]; if (!on || !p || !V || !V[b.k]) { b.pil.visible = b.fl.visible = false; continue; }
      var s = V[b.k], dx = s.c[0] - p.pos.x, dz = s.c[1] - p.pos.z, d = Math.hypot(dx, dz), bx, bz, by;
      if (d < 140) { bx = s.c[0]; bz = s.c[1]; by = groundAt(bx, bz); } else { bx = p.pos.x + dx / d * 140; bz = p.pos.z + dz / d * 140; by = p.pos.y - 6; }
      b.pil.position.set(bx, by, bz); b.pil.visible = true; b.pil.material.opacity = 0.45 + 0.2 * Math.sin(S.t * 1.7 + i);
      b.ft -= dt; if (b.ft <= 0) { b.ft = 34 + i * 3; b.h = 0; }
      b.h += dt * 18; b.fl.visible = b.h < 75; b.fl.position.set(bx, by + b.h, bz); b.fl.material.opacity = Math.max(0, 1 - b.h / 75);
    }
  }
  function groundAt(x, z) { try { var c = cctx(); if (c && typeof c.groundAt === "function") return +c.groundAt(x, z) || 0; if (typeof W.__SL2groundFn === "function") return +W.__SL2groundFn(x, z) || 0; } catch (e) {} return 0; }
  function embers(dt, full) {
    var e = X.emb, A = e.A, Cc = e.Ccol, n = full ? e.n : 60, i, j;
    if (!e.init) {
      for (i = 0; i < e.n; i++) { j = i * 3; var h = hash("e" + i) / 4294967296, h2 = hash("q" + i) / 4294967296, ash = i % 3 === 0;
        A[j] = (h - 0.5) * 40; A[j + 1] = h2 * 18 - 2; A[j + 2] = (hash("w" + i) / 4294967296 - 0.5) * 40;
        e.v[j] = (h2 - 0.5) * 0.6; e.v[j + 1] = ash ? -0.35 - h * 0.3 : 0.5 + h * 0.6; e.v[j + 2] = (h - 0.5) * 0.6;
        Cc[j] = ash ? 0.4 : 1; Cc[j + 1] = ash ? 0.38 : 0.35 + h * 0.25; Cc[j + 2] = ash ? 0.38 : 0.08; if (i >= n) A[j + 1] = -999; }
      e.col.needsUpdate = true; e.init = true; e.n2 = n;
    }
    if (e.n2 !== n) { e.init = false; return; }
    for (i = 0; i < n; i++) { j = i * 3; A[j] += (e.v[j] + Math.sin(S.t * 0.7 + i) * 0.25) * dt; A[j + 1] += e.v[j + 1] * dt; A[j + 2] += e.v[j + 2] * dt;
      if (A[j + 1] > 16) A[j + 1] = -2; else if (A[j + 1] < -2) A[j + 1] = 16; if (A[j] > 20) A[j] = -20; else if (A[j] < -20) A[j] = 20; if (A[j + 2] > 20) A[j + 2] = -20; else if (A[j + 2] < -20) A[j + 2] = 20; }
    e.pos.needsUpdate = true; e.p.visible = true;
  }
  var lastF = 0;
  function wrapWorld(g) {
    var w = g.world; if (!w || typeof w.update !== "function" || w.update.__sl2) return; if (F173) { if (w.__sl2w173) return; w.__sl2w173 = 1; } Z.wraps.world++;
    var orig = w.update, f = function () {
      var r = orig.apply(this, arguments);
      try { var t = W.performance ? W.performance.now() : Date.now(), dt = lastF ? Math.min(0.1, (t - lastF) / 1000) : 0.016; lastF = t; trackPlayer(dt); frame(dt); }
      catch (e) { err(e); if (++errs3 >= 3) { dead3d = 1; dispose3d(); } }
      return r;
    };
    f.__sl2 = 1; w.update = f;
  }

  /* ---------------- villagers who vanish (Friday on; spawned extras only, never quest NPCs) */
  var gone = {}, goneList = [];
  function vanishOn() { return S.ph === "warning" || S.ph === "unite" || S.ph === "lastnight"; }
  function vanishPlan(g) {
    if (!g || !g.npcs) return; var ex = [];
    for (var i = 0; i < g.npcs.length; i++) { var n = g.npcs[i]; if (n && n.def && typeof n.def.id === "string" && n.def.id.indexOf("nl_") === 0) ex.push(n); }
    ex.sort(function (a, b) { return hash(a.def.id) - hash(b.def.id); });
    var want = Math.min(4, Math.max(ex.length ? 1 : 0, Math.round(ex.length * 0.25))); goneList = [];
    for (var j = 0; j < want; j++) { var id = ex[j].def.id; goneList.push({ id: id, at: T.FRI + (hash(id) % 1000) / 1000 * (T.SAT - T.FRI) * 0.9 }); }
  }
  function vanishTick(g, t) {
    if (!g || !vanishOn()) return; if (!goneList.length && g.npcs && g.npcs.length) vanishPlan(g);
    for (var i = 0; i < goneList.length; i++) {
      var v = goneList[i]; if (gone[v.id] || t < v.at) continue;
      var n = findNpc(g, v.id), p = player();
      if (n && n.model && n.model.root && n.model.root.visible && p && n.pos && Math.hypot(n.pos.x - p.pos.x, n.pos.z - p.pos.z) < 45 && !busy() || (n && API.demo.force)) {
        smoke(n.pos.x, n.pos.y || 0, n.pos.z, false); noise(1.1, 900, 120, 0.8, 0.12, "bandpass"); tone("sine", 330, 110, 1.2, 0.05);
      }
      gone[v.id] = 1; // gone either way: seen dissolving, or simply missing when the player looks
    }
  }
  function findNpc(g, id) { for (var i = 0; g && g.npcs && i < g.npcs.length; i++) if (g.npcs[i] && g.npcs[i].def && g.npcs[i].def.id === id) return g.npcs[i]; return null; }
  function hideGone(g) {
    if (!vanishOn() || !g || !g.npcs) return;
    for (var i = 0; i < g.npcs.length; i++) { var n = g.npcs[i]; if (n && n.def && gone[n.def.id] && n.model && n.model.root) { n.model.root.visible = false; n.__slGone = 1; } }
  }
  function restoreGone(g) { // Monday (or a clock moved back): every hidden villager comes back
    if (!g || !g.npcs) return;
    for (var i = 0; i < g.npcs.length; i++) { var n = g.npcs[i]; if (n && n.__slGone) { n.__slGone = 0; try { n.model && n.model.root && (n.model.root.visible = true); } catch (e) {} } }
  }
  function wrapNpcLife() {
    var f = W.__SLnpcLife; if (typeof f !== "function" || f.__sl2) return; if (F173) { if (W.__sl2npc173) return; W.__sl2npc173 = 1; } Z.wraps.npc++;
    var w = function (g, dt, Re) { var r = f(g, dt, Re); try { hideGone(g); } catch (e) {} return r; }; w.__sl2 = 1; W.__SLnpcLife = w;
  }
  function wrapInteract(g) {
    if (!g || typeof g.interactTarget !== "function" || g.interactTarget.__sl2) return; if (F173) { if (g.__sl2i173) return; g.__sl2i173 = 1; } Z.wraps.inter++;
    var o = g.interactTarget, f = function () { var r = o.apply(this, arguments); try { if (r && r.npc && r.npc.def && gone[r.npc.def.id] && vanishOn()) return null; } catch (e) {} return r; };
    f.__sl2 = 1; g.interactTarget = f;
  }

  /* ---------------- rumors: the first page from a wandering villager (shop / missions / elder untouched) */
  var rumorN = 0;
  W.__slNpcLine = function (npc) {
    if (!vanishOn() || !npc || !npc.def || npc.def.role !== "wander" || !RUMOR[S.ph]) return null;
    var L = npc.def.lines || [];
    if (npc.lineIdx === 0 && !npc.__slR) { npc.__slR = 1; var R = RUMOR[S.ph]; return R[(hash(npc.def.id || "") + rumorN++) % R.length]; }
    if (npc.lineIdx >= L.length - 1) npc.__slR = 0;
    return null;
  };

  /* ---------------- music: Sunday's calm track turns to the wilds theme, with a low drone on the music bus */
  var drone = null;
  W.__slMusicCalm = function (A, st) { try { W.__slMusSt = st; } catch (e) {} return S.ph === "lastnight" ? "wilds" : A; };
  function droneSet(on) {
    try {
      if (on && !drone) {
        var b = typeof W.__slMusicBus === "function" ? W.__slMusicBus() : null; if (!b || !b.ctx || !b.musicGain || b.ctx.state !== "running") return;
        var ac = b.ctx, gn = ac.createGain(), lp = ac.createBiquadFilter(), o1 = ac.createOscillator(), o2 = ac.createOscillator();
        lp.type = "lowpass"; lp.frequency.value = 240; o1.type = "sawtooth"; o1.frequency.value = 55; o2.type = "sine"; o2.frequency.value = 82.6;
        gn.gain.setValueAtTime(0, ac.currentTime); gn.gain.linearRampToValueAtTime(0.06, ac.currentTime + 6);
        o1.connect(lp); o2.connect(lp); lp.connect(gn); gn.connect(b.musicGain); o1.start(); o2.start(); drone = { ac: ac, gn: gn, o: [o1, o2] };
      } else if (!on && drone) {
        var d = drone; drone = null; d.gn.gain.linearRampToValueAtTime(0, d.ac.currentTime + 2); setTimeout(function () { try { d.o[0].stop(); d.o[1].stop(); d.gn.disconnect(); } catch (e) {} }, 2300);
      }
    } catch (e) { err(e); }
  }

  /* ---------------- Saturday reveal */
  var revOn = false;
  function reveal() {
    if (!ui()) return false; revOn = true; el.rev.classList.add("on"); restart(el.rev, "go");
    for (var i = 0; i < 5; i++) tone("triangle", 330 + i * 66, 330 + i * 66, 0.5, 0.05, i * 0.18);
    setTimeout(function () { el.rev.classList.add("join"); tone("sine", 196, 392, 1.6, 0.08); noise(1.2, 400, 1600, 0.8, 0.05, "bandpass"); camShake(0.15); }, 1700);
    setTimeout(function () { el.rev.classList.remove("on", "go", "join"); revOn = false; announce(ANN.unite[0], "unite", { ms: 6000 }); }, 5200);
    return true;
  }

  /* ---------------- Trixy */
  var RIN_LOOK = { style: "classic", body: "male", build: "slim", hairstyle: "long", hair: "#e8e4dc", skin: "#d8b894", outfit: "#16161c", eyes: "#d9b45a", village: "none", headband: "none", height: 1.08 };
  var trixy = { on: false, model: null, plate: null, i: 0, lines: null, ph: "", t: 0, phase: 0, x: 0, z: 0, y: 0, tries: 0, silhouette: false };
  function trixyKey(ph) { return "sl2m1_trixy_" + dayKey(ph); }
  function trixyModel(x, y, z) {
    var g = game(), c = cctx(), Tt = T3(); if (!g || !g.scene || !Tt) return;
    var B = (c && c.buildCharacter) || W.__SL2buildChar, m = null;
    try { if (B) { m = B(RIN_LOOK, { outline: false }); if (m && m.parts && m.parts.blob) m.parts.blob.visible = false; } } catch (e) { m = null; }
    if (!m || !m.root) { // cloaked silhouette fallback
      var grp = new Tt.Group(), dark = new Tt.MeshBasicMaterial({ color: 0x0b0a10 }), eye = new Tt.MeshBasicMaterial({ color: 0xffd36a });
      var cloak = new Tt.Mesh(new Tt.ConeGeometry(0.55, 1.7, 10), dark); cloak.position.y = 0.85; grp.add(cloak);
      var head = new Tt.Mesh(new Tt.SphereGeometry(0.24, 12, 10), dark); head.position.y = 1.85; grp.add(head);
      for (var k = -1; k <= 1; k += 2) { var e = new Tt.Mesh(new Tt.SphereGeometry(0.035, 6, 6), eye); e.position.set(k * 0.08, 1.88, 0.2); grp.add(e); }
      m = { root: grp }; trixy.silhouette = true;
    } else trixy.silhouette = false;
    g.scene.add(m.root); m.root.position.set(x, y, z); m.root.scale.set(1, 0.01, 1); trixy.model = m;
    try { if (c && c.textSprite) { trixy.plate = c.textSprite(TRIXY_NAME + " \u00b7 " + TRIXY_TITLE, { color: "#f3d488", size: 30, bg: "rgba(20,14,6,0.6)" }); trixy.plate.position.set(x, y + 2.5, z); trixy.plate.visible = false; g.scene.add(trixy.plate); } } catch (e) {}
  }
  function trixyModelDrop() {
    var d = function (o) { try { o.parent && o.parent.remove(o); o.traverse && o.traverse(function (m) { try { m.geometry && m.geometry.dispose(); var ms = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []; ms.forEach(function (q) { q.map && q.map.dispose && q.map.dispose(); q.dispose && q.dispose(); }); } catch (e) {} }); } catch (e) {} };
    if (trixy.model) d(trixy.model.root); if (trixy.plate) d(trixy.plate); trixy.model = trixy.plate = null;
  }
  function trixyFrame(dt) {
    var m = trixy.model, p = player(); if (!m) return; trixy.t += dt;
    if (trixy.phase === 1) { var k = Math.min(1, trixy.t / 1.4); m.root.scale.set(1, 0.01 + 0.99 * k * k, 1); if (k >= 1) { trixy.phase = 2; trixy.plate && (trixy.plate.visible = true); } }
    else if (trixy.phase === 3) { var q = Math.max(0, 1 - trixy.t / 1.0); m.root.scale.set(q, 0.01 + q, q); if (q <= 0) { trixyModelDrop(); return; } }
    if (p && p.pos) m.root.rotation.y = Math.atan2(p.pos.x - trixy.x, p.pos.z - trixy.z);
    if (trixy.phase === 2 && p && p.pos && Math.hypot(p.pos.x - trixy.x, p.pos.z - trixy.z) > 14) trixyEnd(false);
  }
  function trixyStart(ph, demo) {
    if (!ui() || trixy.on) return false; var p = player(), g = game();
    trixy.on = true; trixy.ph = ph; trixy.i = 0; trixy.lines = TRIXY[ph]; trixy.t = 0; trixy.phase = 1;
    if (!demo) { trixy.tries++; lss(trixyKey(ph), String(now())); }
    if (p && p.pos && g && g.camera && X) { // in front of the player, between them and the camera's view
      var cx = p.pos.x - g.camera.position.x, cz = p.pos.z - g.camera.position.z, d = Math.hypot(cx, cz) || 1;
      trixy.x = p.pos.x + cx / d * 4.5; trixy.z = p.pos.z + cz / d * 4.5; trixy.y = groundAt(trixy.x, trixy.z) || p.pos.y || 0;
      try { trixyModel(trixy.x, trixy.y, trixy.z); smoke(trixy.x, trixy.y, trixy.z, true); } catch (e) { err(e); }
    }
    el.tx.classList.add("on"); el.txt.classList.add("on");
    noise(2.2, 120, 900, 0.6, 0.08, "bandpass"); tone("sine", 110, 55, 2.4, 0.07); tone("triangle", 660, 990, 1.6, 0.03, 0.6);
    trixy.tm = setTimeout(function () { el.txt.classList.remove("on"); el.tx.classList.remove("on"); if (trixy.on) { el.tdlg.classList.add("on"); trixyShow(); } }, 2600);
    return true;
  }
  function trixyShow() { el.tP.textContent = trixy.lines[trixy.i]; el.tNext.textContent = trixy.i < trixy.lines.length - 1 ? "Next" : "Farewell"; tone("sine", 880, 880, 0.08, 0.02); }
  function trixyNext() { if (!trixy.on) return; trixy.i++; if (trixy.i >= trixy.lines.length) trixyEnd(false); else trixyShow(); }
  function trixyEnd(skipped) {
    if (!trixy.on) return; trixy.on = false; clearTimeout(trixy.tm);
    el.tdlg.classList.remove("on"); el.txt.classList.remove("on"); el.tx.classList.remove("on");
    if (trixy.model) { trixy.phase = 3; trixy.t = 0; smoke(trixy.x, trixy.y, trixy.z, true); trixy.plate && (trixy.plate.visible = false); noise(0.9, 1400, 200, 0.7, 0.06, "bandpass"); }
    S.trixyDone = skipped ? "skipped" : "finished";
    if (trixy.demoPh) { trixy.demoPh = null; S.ph && setRootPhase(S.ph); }
  }
  function trixyCheck(ph) {
    if (trixyOff() || trixy.on || !TRIXY[ph] || busy()) return;
    if (lsg(trixyKey(ph))) return; if (trixy.tries >= 2) return;
    if (idleOK()) trixyStart(ph, false);
  }
  function trixyGuard() { // walk-away, menus and fights end the talk without ever taking input away
    if (!trixy.on) return; if (menusOpen() || inCombat()) trixyEnd(false);
  }

  /* ---------------- Monday build-up and hand-off */
  var build = { on: false, dimK: 0, done: false, last: -1 };
  function buildTick(left) {
    if (!ui()) return;
    if (!build.on) { build.on = true; el.dim.style.transition = "opacity " + Math.max(1, Math.round(left / 1000)) + "s linear"; void el.dim.offsetWidth; el.dim.style.opacity = "0.55"; tone("sine", 60, 50, 4, 0.06); }
    build.dimK = Math.min(0.6, 0.6 * (1 - left / 60000));
    var s = Math.ceil(left / 1000);
    if (s <= 10 && s >= 1 && s !== build.last) { build.last = s; el.cnt.textContent = String(s); restart(el.cnt, "on"); noise(0.9, 90, 40, 0.7, 0.05 + (10 - s) * 0.012, "lowpass"); camShake(0.06 + (10 - s) * 0.02); }
    if (left <= 1500 && !build.tm) build.tm = setTimeout(handOff, Math.max(0, left));
  }
  function handOff() {
    if (build.done) return; build.done = true;
    try {
      if (ui()) {
        restart(el.flash, "go"); noise(2.6, 200, 40, 0.6, 0.16, "lowpass"); tone("sawtooth", 80, 30, 2.5, 0.06); camShake(0.5);
        el.dim.style.transition = "opacity 3s ease"; el.dim.style.opacity = "0"; build.dimK = 0;
        if (!lsg("sl2m1_begunSeen")) { lss("sl2m1_begunSeen", String(now())); el.begun.classList.add("on"); setTimeout(function () { el.begun.classList.remove("on"); }, 6000); }
      }
    } catch (e) {}
    build.on = false; fireBegin(false);
  }

  /* ---------------- scheduler, once a second */
  var annNext = 0, curPh = "", revT = 0, iv = 0;
  function enter(ph, from) {
    S.ph = ph; setRootPhase(ph); eraPhase(ph);
    if (ph === "none" || ph === "begun") { dispose3d(); droneSet(false); for (var k in gone) delete gone[k]; goneList = []; try { restoreGone(game()); } catch (e) {} boardClose(); if (trixy.on) trixyEnd(false); }
    if (ph === "warning" || ph === "unite" || ph === "lastnight") { annNext = Date.now() + 8000; revT = 0; trixy.tries = 0; }
    if (ph !== "lastnight") droneSet(false);
    if (ph === "begun" && !begunFired) { if (from === "lastnight" && build.on) handOff(); else { build.done = true; fireBegin(true); if (!lsg("sl2m1_begunSeen") && ui()) { lss("sl2m1_begunSeen", String(now())); el.begun.classList.add("on"); setTimeout(function () { el.begun.classList.remove("on"); }, 6000); } } }
  }
  function tick() {
    var t = now(), ph = phaseAt(t), g = game();
    if (!F173 || !CTX || g !== ctxG173 || Date.now() - ctxT173 > 5000) { ctxT173 = Date.now(); ctxG173 = g; CTX = cctxFresh(); Z.cctx++; }
    if (ph !== curPh) { var from = curPh; curPh = ph; try { enter(ph, from); } catch (e) { err(e); } }
    if (ph === "begun" || ph === "none") return;
    S.p = prog(ph, t); S.tier = tier();
    try {
      if (g) {
        if (X && (X.g !== g || X.world !== g.world || !X.scene || X.scene !== g.scene)) { if (F173 && keep3d(X, g)) X.world = g.world; else dispose3d(); }
        if (!X && !dead3d) { if (!F173) X = build3d(g); else if (Date.now() >= Z.nextBuild) X = build3dSafe(g); } wrapWorld(g); wrapInteract(g);
      }
      wrapNpcLife();
    } catch (e) { err(e); }
    var s = SLx(), playing = s && s.playing;
    try { if (ph === "lastnight") eraPhase(ph); } catch (e) {}
    if (!playing) return;
    try { vanishTick(g, t); } catch (e) { err(e); }
    try { if (ph === "lastnight") droneSet(true); } catch (e) {}
    try { if (ph === "warning" && X && (S.eerieNext -= 1) <= 0) { S.eerieNext = 25 + hash("e" + (t / 1000 | 0)) % 30; tone("sine", 523, 392, 2.6, 0.03); tone("sine", 554, 415, 2.6, 0.02, 0.15); } } catch (e) {}
    try { trixyGuard(); } catch (e) {}
    var left = T.END - t;
    if (left <= 60000 && left > 0) { try { buildTick(left); } catch (e) { err(e); } return; }
    if (busy() || menusOpen()) return;
    try {
      if (ph === "unite" && !lsg("sl2m1_rev_unite")) { if (++revT >= 12 && !inCombat()) { lss("sl2m1_rev_unite", String(t)); reveal(); return; } }
      if (Date.now() >= annNext) {
        var A = ANN[ph], kk = "sl2m1_ann_" + ph, n = +(lsg(kk) || 0);
        if (!(ph === "unite" && n === 0)) announce(A[n % A.length], ph); // Saturday's first notice comes with the reveal
        lss(kk, String(n + 1)); annNext = Date.now() + 15 * 60000; return;
      }
      trixyCheck(ph);
    } catch (e) { err(e); }
  }
  function kick() { try { tick(); } catch (e) { err(e); } }
  function loop() { iv = 0; if (!D.hidden) kick(); else { var l = T.END - now(); if (l <= 0 && !begunFired) kick(); } iv = setTimeout(loop, 1000 - (Date.now() % 1000) + 7); }
  D.addEventListener("visibilitychange", function () { if (!D.hidden) kick(); });

  /* ---------------- preview / test hooks (no gameplay effect) */
  API.demo = {
    preview: function () { noWrite = true; return true; },
    force: false, S: S, trixyS: trixy, gone: gone,
    announce: function (ph, i) { setRootPhase(ph); var r = announce(ANN[ph][i || 0], ph); setTimeout(function () { S.ph && !trixy.on && setRootPhase(S.ph); }, 9000); return r; },
    reveal: reveal, board: boardOpen, boardClose: boardClose,
    trixy: function (ph) { setRootPhase(ph); var r = trixyStart(ph, true); if (r) trixy.demoPh = ph; else S.ph && setRootPhase(S.ph); return r; }, trixyNext: trixyNext, trixyEnd: trixyEnd,
    buildup: function (secs) { build.on = false; build.done = false; build.last = -1; build.tm = 0; var end = Date.now() + (secs || 12) * 1000; (function f() { var l = end - Date.now(); if (l > 0) { buildTick(l); setTimeout(f, 250); } })(); },
    shudder: function () { ui() && restart(el.edge, "go"); }, letterbox: function (on) { ui() && root.classList.toggle("lbon", !!on); },
    diag: function () { return { busy: busy(), menus: menusOpen(), combat: inCombat(), safe: inSafe(), still: +lastPos.still.toFixed(2), playT: +playT.toFixed(1), annIn: annNext - Date.now(), tier: tier(), mus: !!W.__slMusSt }; },
    smoke: smoke, tick: kick, words: { RUMOR: RUMOR, ANN: ANN, TRIXY: TRIXY, BOARD: BOARD, NAME: NAME }, crestSvg: crestSvg, VILL: VILL, x3d: function () { return X; }
  };
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", loop, { once: true }); else loop();
})();
