/* qj248.js — SL2 Main Story acts for the Quest Journal (m248): Firstlight acts 1-3 and Cindervale acts 1-3.
   DORMANT IN V1. Same gate as qj182: on only when localStorage.slQJ === "1", window.__slOwnerPass === 1 or
   window.__SL2live === true. Kill switch localStorage.slQJ = "0" (or "off"): nothing is defined, m247 exactly.
   Not a second quest system: the acts are a card provider for the qj182 journal (window.SL182prov.qj248), progress
   comes from the game's own mission events (SL149tc: talk / kill / train / jutsu) and the c4 spot event
   (__SLc4.ev "spot"), and Cindervale act 3 reads the clan chapter flags (__SLc4.model, read only).
   Off: SL149tc reads back exactly what mhq149 stored, the c4 wrapper calls the original and returns its answer,
   provider cards() returns []. No DOM, no listeners, no timers, no rAF, no new localStorage keys.
   State lives in profile.qj.acts / profile.qj.actTrack (saved with the profile, nothing else touches them).
   One-time rewards go through the game's own claim helper (Pi) under claimed["qj248_<act>"]. */
(function () {
  "use strict";
  var W = window;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  var flag = ls("slQJ");
  if (flag === "0" || flag === "off") { W.SL248 = { on: function () { return false; }, killed: true }; return; }
  function on() { return flag === "1" || W.__slOwnerPass === 1 || W.__SL2live === true; }

  /* place = SL2 map name (sl2/map/PLAN.md); at = where the step sits on today's map, so the waypoint works now.
     When the SL2 map lands only `at` / `spot` change, the story text stays. */
  var NPC = { aiko: [10, 4], tetsu: [-10, 4], elder: [0, 16], kushiro: [-6, 20], hoshi: null, gen: null, yuna: null };
  var SPOT = { exam: [18, 30], tourney: [-34, 46], camps: [3, -97], leaf_fields: [-74, 34], yami: [22, -150], clanhall: [-144.3, 56.5], lm_hollowpine: [-600, -1380] };
  var VILLAGE = [0, 8];
  var ACTS = [
    { id: "f1", region: "Firstlight", place: "Firstlight Academy", title: "Firstlight I: The First Bell", rank: "D", lvl: 1, req: null,
      desc: "The Academy bell rings over Firstlight for a new class. Instructor Aiko wants to see what you can do before the Hall of Echoes will open its doors to you.",
      steps: [
        { k: "talk", t: "aiko", n: 1, label: "Report to Instructor Aiko at the Mission Desk" },
        { k: "train", t: "dummy", n: 10, label: "Drill on the training dummies", spot: "leaf_fields" },
        { k: "spot", t: "exam", n: 1, label: "Walk the Proving Ground" },
        { k: "talk", t: "elder", n: 1, label: "Tell Elder Mori you passed the drills" }
      ], r: { xp: 150, ryo: 200 } },
    { id: "f2", region: "Firstlight", place: "Hall of Echoes", title: "Firstlight II: Echoes in the Hall", rank: "D", lvl: 3, req: "f1",
      desc: "Elder Mori keeps the key to the Hall of Echoes, where the name of every shinobi who held the line glows in the stone. One name has been scratched out.",
      steps: [
        { k: "jutsu", t: "any", n: 5, label: "Prove your hand seals: cast jutsu" },
        { k: "talk", t: "kushiro", n: 1, label: "Ask Sealing Master Kushiro about the scratched-out name" },
        { k: "talk", t: "hoshi", n: 1, label: "Find Granny Hoshi, who remembers the old class lists" },
        { k: "spot", t: "tourney", n: 1, label: "Search the Tournament Ring records" }
      ], r: { xp: 300, ryo: 350 } },
    { id: "f3", region: "Firstlight", place: "Firstlight bridge", title: "Firstlight III: Smoke on the Bridge", rank: "C", lvl: 6, req: "f2",
      desc: "Rogues have camped at the far end of the bridge, and every one of them wears the same pale ember mark. Sensei Gen thinks someone is paying them to watch the road to Cindervale.",
      steps: [
        { k: "spot", t: "camps", n: 1, label: "Scout the rogue camps past the bridge" },
        { k: "kill", t: "rogue", n: 8, label: "Drive off the ember-marked rogues" },
        { k: "talk", t: "gen", n: 1, label: "Report the ember mark to Sensei Gen" }
      ], r: { xp: 600, ryo: 600, title: "Firstlight Graduate" } },
    { id: "c1", region: "Cindervale", place: "Kindlehollow", title: "Cindervale I: Kindlehollow's Welcome", rank: "C", lvl: 10, req: "f3",
      desc: "Across the bridge the trees turn red and gold. Kindlehollow's woodwardens do not trust outsiders, least of all ones who arrive with rogues on their heels.",
      steps: [
        { k: "spot", t: "leaf_fields", n: 1, label: "Cross into the red-gold woods" },
        { k: "train", t: "dummy", n: 20, label: "Spar with the woodwardens", spot: "leaf_fields" },
        { k: "kill", t: "rogue", n: 8, label: "Clear the rogues trailing you", spot: "camps" },
        { k: "talk", t: "tetsu", n: 1, label: "Trade news with Old Man Tetsu, the hollow's supplier" }
      ], r: { xp: 900, ryo: 800 } },
    { id: "c2", region: "Cindervale", place: "Lumen Fountain", title: "Cindervale II: The Lumen Fountain Dims", rank: "B", lvl: 15, req: "c1",
      desc: "The Lumen Fountain has lit Cindervale for a thousand years. Tonight it flickered, and the keepers found ember marks carved into the basin, the same as on the bridge rogues.",
      steps: [
        { k: "spot", t: "yami", n: 1, label: "Climb the Night Crow Roost and watch the fountain's light" },
        { k: "jutsu", t: "any", n: 15, label: "Pour chakra into the basin seals: cast jutsu" },
        { k: "kill", t: "rogue", n: 12, label: "Stop the rogues cutting new marks", spot: "camps" },
        { k: "talk", t: "yuna", n: 1, label: "Ask Yuna what she saw at the water's edge" }
      ], r: { xp: 1400, ryo: 1200 } },
    { id: "c3", region: "Cindervale", place: "Hollow Pine", title: "Cindervale III: Ash Beneath the Roots", rank: "B", lvl: 20, req: "c2",
      desc: "Under the roots of Hollow Pine someone has been burning what should not burn. Elder Mori says the oldest records speak of a power that came before the first village. They only ever called it the Origin.",
      steps: [
        { k: "clanch", t: "1", n: 1, label: "Finish Chapter I of your clan's story", alt: "Visit the Bloodline Hall archive", spot: "clanhall" },
        { k: "spot", t: "lm_hollowpine", n: 1, label: "Search the Hollow Pine Camp" },
        { k: "kill", t: "boss", n: 1, label: "Defeat the rogue jonin who carries the ember mark", spot: "arena" },
        { k: "talk", t: "elder", n: 1, label: "Bring the scorched seal to Elder Mori" }
      ], r: { xp: 2200, ryo: 2000, title: "Ember of Cindervale" },
      outro: "Something answers from beneath Cindervale. The Origin is waking. (The story continues in Shinobi Legacy II.)" }
  ];
  SPOT.arena = [0, -168];
  var BY = {}; ACTS.forEach(function (a) { BY[a.id] = a; });
  var stats = { feed: 0, adv: 0, done: 0, wrapTc: 0, wrapEv: 0 };

  function S() { return W.SL; }
  function prof() { var s = S(); return s && (s.profile || (s.game && s.game.player && s.game.player.profile)) || null; }
  function c4() { var c = W.__SLc4; return c && !c.killed ? c : null; }
  function bus() {
    try { var c = c4(), g = c && c.G; if (g && typeof g.bus === "function") return g.bus(); } catch (e) {}
    var s = S(); return s && s.qj182 && s.qj182.B || null;
  }
  function toast(t, kind) { try { var b = bus(); b && b.emit("toast", { text: t, kind: kind || "info" }); } catch (e) {} }
  function save() { try { var s = S(); s && s.saveNow && s.saveNow(false); } catch (e) {} }
  function store(p, make) {
    if (!p) return null;
    if (!p.qj || typeof p.qj !== "object" || Array.isArray(p.qj)) { if (!make) return null; p.qj = {}; }
    if (!p.qj.acts || typeof p.qj.acts !== "object" || Array.isArray(p.qj.acts)) { if (!make) return null; p.qj.acts = {}; }
    return p.qj.acts;
  }
  function rec(p, id) { var a = store(p, false); var r = a && a[id]; return r && typeof r === "object" ? r : null; }
  function isDone(p, id) { var r = rec(p, id); return !!(r && r.d); }

  /* clan chapter flags (read only). null = no clan system / no clan: the alt step (visit the hall) applies */
  function clanCh(p) { try { var c = c4(); if (!c || !c.model || !p || !p.clan) return null; var m = c.model(p); return m ? (m.ch | 0) : null; } catch (e) { return null; } }

  function stateOf(p, a) {
    var r = rec(p, a.id);
    if (r && r.d) return "done";
    if (r) return "active";
    if (a.req && !isDone(p, a.req)) return "locked";
    if ((+(p && p.level) || 1) < a.lvl) return "locked";
    return "available";
  }
  function lockOf(p, a) {
    if (a.req && !isDone(p, a.req)) return "Finish \u201c" + BY[a.req].title + "\u201d first";
    return "Needs level " + a.lvl;
  }
  function stepLabel(p, s) { if (s.k === "clanch" && clanCh(p) === null) return s.alt; return s.label; }
  function stepAt(s) {
    if (s.k === "talk") return NPC[s.t] || VILLAGE;
    if (s.k === "spot") return SPOT[s.t] || null;
    if (s.spot) return SPOT[s.spot] || null;
    return null;
  }
  function stepSpotId(s) { return s.k === "spot" ? s.t : s.spot || null; }

  function waypoint(p, a, quiet) {
    var r = rec(p, a.id), s = a.steps[r ? Math.min(r.s | 0, a.steps.length - 1) : 0], at = stepAt(s);
    if (!at || !p) { quiet || toast("Follow the objective: " + stepLabel(p, s)); return false; }
    p.ow = p.ow && typeof p.ow === "object" ? p.ow : { v: 1 };
    p.ow.wp = [at[0], at[1]]; p.ow.wpId = s.k === "talk" ? null : stepSpotId(s);
    quiet || toast("\ud83d\udccd Marked on your map: " + stepLabel(p, s), "good");
    return true;
  }

  function reward(p, a) {
    var key = "qj248_" + a.id, r = a.r, c = c4(), g = c && c.G;
    if (g && typeof g.Pi === "function" && typeof g.qa === "function") { g.Pi(p, key, function () { g.qa(p, { xp: r.xp, ryo: r.ryo, title: r.title }); }); return; }
    p.claimed = p.claimed || {}; if (p.claimed[key]) return; p.claimed[key] = Date.now();
    p.ryo = (+p.ryo || 0) + (r.ryo || 0); p.xp = (+p.xp || 0) + (r.xp || 0);
    if (r.title) { p.titlesOwned = p.titlesOwned || []; p.titlesOwned.indexOf(r.title) < 0 && p.titlesOwned.push(r.title); }
  }
  function complete(p, a, r) {
    r.d = Date.now(); r.s = a.steps.length; r.c = 0; stats.done++;
    if (p.qj.actTrack === "qj248:" + a.id) p.qj.actTrack = null;
    reward(p, a);
    toast("\ud83d\udcdc Main Story complete: " + a.title + " (+" + a.r.xp + " XP, +" + a.r.ryo + " ryo)", "good");
    if (a.outro) toast(a.outro, "info");
    var nx = ACTS.filter(function (x) { return x.req === a.id; })[0];
    if (nx) toast(stateOf(p, nx) === "available" ? "New in your Quest Journal: " + nx.title : nx.title + " opens at level " + nx.lvl + ".", "info");
  }
  /* auto steps (clan chapter) are checked when they become current and on each event: no polling */
  function settle(p, a, r) {
    var moved = false;
    while (!r.d) {
      var s = a.steps[r.s | 0];
      if (!s) { complete(p, a, r); moved = true; break; }
      if (s.k === "clanch") { var ch = clanCh(p); if (ch !== null && ch >= (+s.t || 1)) { r.s = (r.s | 0) + 1; r.c = 0; stats.adv++; moved = true; continue; } }
      if ((r.c | 0) >= s.n) { r.s = (r.s | 0) + 1; r.c = 0; stats.adv++; moved = true; continue; }
      break;
    }
    if (moved && !r.d) {
      var cur = a.steps[r.s | 0]; toast("Next: " + stepLabel(p, cur), "info");
      if (p.qj.actTrack === "qj248:" + a.id) waypoint(p, a, true);
    }
    return moved;
  }
  function match(s, p, kind, t) {
    if (s.k === "clanch") return kind === "spot" && t === s.spot && clanCh(p) === null;
    if (s.k !== kind) return false;
    if (kind === "train" || kind === "jutsu") return true;
    return s.t === t;
  }
  /* one event from the game: kind talk|kill|train|jutsu|spot */
  function feed(p, kind, t, amt) {
    if (!on() || !p) return false;
    var acts = store(p, false); if (!acts) return false;
    var hit = false;
    for (var id in acts) {
      var a = BY[id], r = acts[id]; if (!a || !r || typeof r !== "object" || r.d) continue;
      var s = a.steps[r.s | 0]; if (!s || !match(s, p, kind, t)) { if (s && s.k === "clanch" && settle(p, a, r)) hit = true; continue; }
      stats.feed++; hit = true;
      r.c = Math.min(s.n, (r.c | 0) + (amt > 0 ? amt : 1));
      if (s.k === "clanch") r.c = s.n;
      if (settle(p, a, r)) save();
    }
    return hit;
  }

  /* ------------------------------------------------ journal provider (qj182 card shape) */
  function cards(p) {
    if (!on() || !p) return [];
    var out = [], trk = p.qj && p.qj.actTrack;
    for (var i = 0; i < ACTS.length; i++) {
      var a = ACTS[i], st = stateOf(p, a), r = rec(p, a.id);
      if (st === "active" && r) settle(p, a, r), st = stateOf(p, a);
      var si = st === "done" ? a.steps.length : r ? r.s | 0 : -1;
      var objs = a.steps.map(function (s, j) { var have = j < si ? s.n : j === si ? Math.min(s.n, r.c | 0) : 0; return { label: stepLabel(p, s), have: have, need: s.n }; });
      var rw = [{ k: "xp", v: a.r.xp }, { k: "ryo", v: a.r.ryo }]; if (a.r.title) rw.push({ k: "title", v: "Title: " + a.r.title });
      out.push({ key: "qj248:" + a.id, id: a.id, provider: "qj248", cat: "main", title: a.title, desc: a.desc + (st === "done" && a.outro ? " " + a.outro : ""),
        rank: a.rank, minLevel: a.lvl, state: st, lock: st === "locked" ? lockOf(p, a) : "", objectives: objs, rewards: rw,
        tracked: trk === "qj248:" + a.id, noAbandon: true, srcLabel: st === "active" ? "Mark on map (O)" : st === "done" ? "Done" : "Where is it? (O)", place: a.place, region: a.region });
    }
    return out;
  }
  function act(what, c, p) {
    if (!on() || !c || !p) return null;
    var a = BY[c.id]; if (!a) return null;
    var st = stateOf(p, a);
    if (what === "accept") {
      if (st !== "available") return null;
      var acts = store(p, true); acts[a.id] = { s: 0, c: 0, t: Date.now() }; p.qj.actTrack = "qj248:" + a.id;
      toast("Main Story accepted: " + a.title, "good"); settle(p, a, acts[a.id]); waypoint(p, a, false); save(); return "ok";
    }
    if (what === "track") { if (st !== "active") return null; p.qj.actTrack = "qj248:" + a.id; waypoint(p, a, false); return "ok"; }
    if (what === "source") {
      if (st === "active") { waypoint(p, a, false); return "ok"; }
      if (st === "done") return null;
      toast(a.title + " starts in " + a.place + (st === "locked" ? ". " + lockOf(p, a) + "." : ". Press A to accept."), "info"); return "ok";
    }
    return null; /* abandon: main story acts cannot be abandoned */
  }

  /* ------------------------------------------------ event taps (chain the originals; off = original answer) */
  var tc0 = W.SL149tc;
  function tcw(n, e, t) { stats.wrapTc++; try { if (e === "talk" || e === "kill" || e === "train" || e === "jutsu") feed(n, e, t, 1); } catch (x) {} return typeof tc0 === "function" ? tc0(n, e, t) : undefined; }
  try { Object.defineProperty(W, "SL149tc", { configurable: true, enumerable: true, get: function () { return on() ? tcw : tc0; }, set: function (v) { tc0 = v; } }); } catch (e) {}
  var C4 = c4();
  if (C4 && typeof C4.ev === "function" && !C4.__qj248) {
    var ev0 = C4.ev;
    C4.ev = function (n, kind, a) { if (kind === "spot" && on()) { stats.wrapEv++; try { feed(n, "spot", a, 1); } catch (x) {} } return ev0.apply(this, arguments); };
    C4.__qj248 = 1;
  }

  W.SL182prov = W.SL182prov || {};
  W.SL182prov.qj248 = { cards: function (p) { return cards(p || prof()); }, act: function (w, c, p) { return act(w, c, p || prof()); } };
  W.SL248 = { on: on, killed: false, refresh: function () { flag = ls("slQJ"); }, ACTS: ACTS, NPC: NPC, SPOT: SPOT, stats: stats,
    feed: feed, cards: cards, act: act, stateOf: function (p, id) { return BY[id] ? stateOf(p, BY[id]) : null; }, clanCh: clanCh };
})();
