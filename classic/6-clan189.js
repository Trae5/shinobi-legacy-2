/* clan189.js (c4) — SL2 clans PHASE 4: real clan questlines (the clan chronicle) + chapter flags, replacing the phase 1 stub.
   m244 = m243 + c4. DORMANT IN V1.
   Same gate and kill switch as qj182 / ctl185 / ctl186 / clan187 / clan188: on only when localStorage.slQJ === "1",
   window.__slOwnerPass === 1 or window.__SL2live === true. slQJ "0" / "off" = killed (beats the owner pass): window.__SLc4 is never
   defined and every c4 hook in game.js short-circuits. While merely off, __SLc4 exists but every hook returns at once, the clan187
   chapter gate stays stubbed open (cfg.questsLive reads false) and the clan188 page wrappers pass straight through: m243 exactly.

   Chronicle: 4 chapters per clan, one per clan mastery gate (Adept lvl 3 = Chapter I, Veteran lvl 5 = II, Master lvl 8 = III,
   Paragon lvl 10 = IV), the same 4 chapters the page already listed. A chapter opens when the previous one is done AND the clan
   reaches that gate's level; finishing it sets the chapter flag (clan187 setChapter), which is what unlocks that level's technique.
   Steps come from tier templates (Common / Uncommon, Rare, Legendary and up scale the counts) filled with per-clan text: the clan
   elder who trains you, the hidden record and where it lies, and the clan's old guardian (spec section 4 quest types: hidden
   records, instructor training, combat challenges, a special enemy, a final mastery trial). Step sources, all events that already
   exist, no polling: clan technique casts / defeats / boss defeats (game.js jp, the clan mission counter), training dummy hits
   (onDummyHit) and map spots (the owSpot check, every 0.5 s and only when the spot changes).
   Save: profile.cp[clan].q = { ch, st: { stepId: n }, f: [flags], gf }  (inside the existing profile; no new localStorage key).
   Grandfather: the first time c4 sees a clan while on, a player clan187 grandfathers (awakened, m241 lvl 3+, or holding any clan
   tech) gets every chapter whose level they already reached marked done (flag "gf"); nothing is ever removed.
   Rewards (one time each, Pi claims c4ch_<clan>_<n>): ryo + player XP (qa), clan XP through Kp with the explicit clan (never
   capped), a one-time extra roll for Chapters II and IV (clan187 grantRoll "quest:c4:<clan>:<n>"), a title for Chapter IV.
   Page: the Trials tab of the clan188 Clan page shows each chapter's own name, its steps with progress, and what opens a locked
   one. Read only: rendering never writes the profile.
   Cost: no DOM of its own, no listeners, no timers, no rAF, nothing per frame; work runs only inside those events. */
(function () {
  "use strict";
  var W = window;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  var flag = ls("slQJ");
  if (flag === "0" || flag === "off") { W.SLc4 = { on: function () { return false; }, killed: true }; return; }
  function on() { return flag === "1" || W.__slOwnerPass === 1 || W.__SL2live === true; }

  /* ---------------- data */
  var ROMAN = ["I", "II", "III", "IV"];
  // tier templates: step counts per chapter; Rare x1.25, Legendary and up x1.5 (bosses barely scale)
  var TIERS = { low: 1, mid: 1.25, high: 1.5 };
  function tierOf(r) { return r === "Rare" ? "mid" : (r === "Common" || r === "Uncommon" || !r) ? "low" : "high"; }
  // each step: id, kind (spot | train | casts | kills | boss), n, label template, last (counts only once the others are done)
  var TPL = [
    { n: 1, name: "The First Mark", desc: "{elder} wants proof the {clan} blood is yours before the chronicle opens to you.",
      steps: [{ id: "a", kind: "spot", at: "clanhall", label: "Ask Archivist Sayo at Bloodline Hall for the {clan} records" },
        { id: "b", kind: "train", n: 20, label: "Train under {elder}: land {n} hits on a training dummy" },
        { id: "c", kind: "casts", n: 15, label: "Use {clan} techniques {n} times" }],
      r: { ryo: 500, xp: 400, cxp: 150 } },
    { n: 2, name: "Ash and Oath", desc: "A lost {record} of the {clan} line lies at {place}. Recover it and swear on it.",
      steps: [{ id: "a", kind: "spot", at: "{spot}", label: "Find the hidden {record} at {place}" },
        { id: "b", kind: "kills", n: 25, label: "Defeat {n} enemies to carry it home safely" },
        { id: "c", kind: "spot", at: "clanhall", last: true, label: "Swear the oath on it at Bloodline Hall" }],
      r: { ryo: 1000, xp: 800, cxp: 250, roll: 1 } },
    { n: 3, name: "The Elder's Shadow", desc: "{guardian}, the old guardian of the {clan}, tests every heir. It does not let you win easily.",
      steps: [{ id: "a", kind: "casts", n: 40, label: "Sharpen your {clan} arts: use clan techniques {n} times" },
        { id: "b", kind: "kills", n: 40, label: "Defeat {n} enemies to draw out {guardian}" },
        { id: "c", kind: "boss", n: 1, last: true, label: "Defeat a boss and break {guardian}'s guard" }],
      r: { ryo: 1500, xp: 1500, cxp: 400 } },
    { n: 4, name: "Heir of the Line", desc: "The final mastery trial: carry the {clan} crest through the hardest fights and claim the line.",
      steps: [{ id: "a", kind: "boss", n: 2, label: "Defeat {n} bosses in the name of the {clan}" },
        { id: "b", kind: "kills", n: 60, label: "Defeat {n} enemies" },
        { id: "c", kind: "casts", n: 60, label: "Use {clan} techniques {n} times" },
        { id: "d", kind: "spot", at: "clanhall", last: true, label: "Return to Bloodline Hall and take {elder}'s place in the chronicle" }],
      r: { ryo: 3000, xp: 3000, cxp: 600, roll: 1, title: "Heir of the {clan}" } }
  ];
  // per-clan text (original names only): elder, record, hidden record spot (existing map landmarks), guardian
  var CL = {
    kaze: ["Elder Fuyumi", "wind chart", "lm_stormwatch", "the Gale Warden"],
    mori: ["Elder Konatsu", "bark scroll", "lm_cedarfall", "the Rootbound Sentinel"],
    tetsu: ["Elder Ganzo", "ore tablet", "lm_rustspire", "the Quarry Colossus"],
    hoshino: ["Elder Seiran", "star chart", "lm_owlwatch", "the Fallen Star Keeper"],
    nara: ["Elder Hisoka", "shade map", "lm_duskpine", "the Dusk Hunter"],
    akimichi: ["Elder Daigoro", "recipe scroll", "lm_goldleaf", "the Iron Glutton"],
    inuzuka: ["Elder Rokuro", "hunt log", "lm_foxden", "the White Wolf of the Pines"],
    aburame: ["Elder Shizuka", "hive ledger", "lm_hollowpine", "the Hive Mother"],
    raiko: ["Elder Tatsuo", "storm almanac", "lm_tidewatch", "the Storm Stag"],
    kuro: ["Elder Yoru", "cipher book", "lm_hermit", "the Faceless Double"],
    shirogane: ["Elder Hyosuke", "frost ledger", "lm_frostwatch", "the Glass Wyrm"],
    hyuga: ["Elder Takeru", "pressure point chart", "lm_heron", "the Blind Palm Master"],
    arashi: ["Elder Nowaki", "storm banner", "lm_gullrock", "the Squall Serpent"],
    sarutobi: ["Elder Enjiro", "ember staff scroll", "lm_kilns", "the Ash Ape"],
    hozuki: ["Elder Ushio", "tide gourd", "lm_saltmarsh", "the Fog Leviathan"],
    yuki: ["Elder Sayuri", "ice mirror shard", "lm_frostwatch", "the Mirror Wraith"],
    tsukino: ["Elder Yomiko", "moon ink scroll", "lm_lotus", "the Eclipse Moth"],
    senju: ["Elder Kiyomasa", "seed charter", "lm_orchard", "the Ancient Treant"],
    uzumaki: ["Elder Wakana", "sealing tablet", "lm_ninefold", "the Chain-Bound Oni"],
    ryujin: ["Elder Kairyu", "pact scale", "lm_ryuspring", "the River Dragon's Shade"],
    amateru: ["Elder Hinode", "sun hymn", "lm_obelisks", "the Eternal Flame Keeper"],
    kaguya: ["Elder Kotsuha", "bone tally", "lm_caravan", "the Marrow Beast"],
    ketsuryu: ["Elder Akaru", "blood oath", "lm_reedhollow", "the Crimson Leech"],
    fuma: ["Elder Tetsuro", "forge mark", "lm_millbrook", "the Thousand-Blade Shrine Guard"],
    uchiha: ["Elder Hiyori", "eye scroll", "lm_ferry", "the Ember-Eyed Revenant"],
    otsutsuki: ["Elder Amane", "star seed", "lm_oasis", "the Sky Husk"],
    petal: ["Elder Hanae", "pressed blossom codex", "lm_heron", "the Blossom Shade"],
    karma: ["Elder Inkai", "sigil page", "lm_hermit", "the Sigil Wraith"],
    venture: ["Elder Michiru", "waystone map", "lm_caravan", "the Rift Stalker"]
  };
  var DEF = ["the clan elder", "clan record", "lm_ninefold", "the clan's old guardian"];
  var PLACE = { lm_stormwatch: "Stormwatch Tower", lm_cedarfall: "Cedarfall Lodge", lm_rustspire: "Rustspire Outpost", lm_owlwatch: "Owlwatch Ruins",
    lm_duskpine: "Duskpine Camp", lm_goldleaf: "Goldleaf Farmstead", lm_foxden: "Fox Den Shrine", lm_hollowpine: "Hollow Pine Camp", lm_tidewatch: "Tidewatch Light",
    lm_hermit: "Hermit's Hollow", lm_frostwatch: "Frostcrown Watch", lm_heron: "Heron Shrine", lm_gullrock: "Gullrock Hamlet", lm_kilns: "Cinder Kilns",
    lm_saltmarsh: "Saltmarsh Farms", lm_lotus: "Lotus Pond Shrine", lm_orchard: "Sunset Orchard", lm_ninefold: "Ninefold Stones", lm_ryuspring: "Ryu Spring Shrine",
    lm_obelisks: "Sunken Obelisks", lm_caravan: "Caravan Waystation", lm_reedhollow: "Reedhollow", lm_millbrook: "Millbrook", lm_ferry: "Ferryman's Rest",
    lm_oasis: "Glassdune Oasis", clanhall: "Bloodline Hall" };

  var G = null;   // game refs from the c4 hook in game.js (getters: Pi, qa, Kp, bus)
  var cache = {};
  var api = W.SLc4 = W.__SLc4 = {
    on: on, killed: false, ver: "c4",
    refresh: function () { flag = ls("slQJ"); },
    data: { TPL: TPL, CL: CL, TIERS: TIERS, PLACE: PLACE },
    stats: { refs: 0, step: 0, ev: 0, done: 0, gf: 0 },
    get G() { return G; }
  };
  function C1() { var c = W.__SLc1; return c && !c.killed ? c : null; }
  function R() { var c = C1(); return c && c.R; }

  // clan187's chapter gate reads cfg.questsLive: live exactly while on (a test may pin it; null = follow the gate again)
  var pin = null, c1 = C1();
  if (c1 && c1.cfg) {
    try { Object.defineProperty(c1.cfg, "questsLive", { configurable: true, enumerable: true,
      get: function () { return pin !== null ? pin : on(); }, set: function (v) { pin = v === null || v === undefined ? null : !!v; } }); } catch (e) {}
  }

  // game.js hook (after the c2 refs): stores getters only
  api.refs = function (x) { G = x; api.stats.refs++; return true; };

  /* ---------------- questline for one clan (built once per clan, runtime only) */
  function fill(s, v) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : m; }); }
  api.line = function (k) {
    var r = R(); if (!r || !r.me[k] || !r.Do[k]) return null;
    var c = r.me[k], key = k + "|" + c.name + "|" + (c.rarity || ""); if (cache[k] && cache[k].key === key) return cache[k];
    var d = CL[k] || DEF, t = tierOf(c.rarity), mul = TIERS[t];
    var v = { clan: c.name, elder: d[0], record: d[1], spot: d[2], place: PLACE[d[2]] || d[2], guardian: d[3] };
    var LV = C1().data.LEVELS;
    var chs = TPL.map(function (x) {
      var gate = null; for (var i = 0; i < LV.length; i++) if (LV[i].ch === x.n) gate = LV[i];
      var steps = x.steps.map(function (s) {
        var n = s.kind === "spot" ? 1 : s.kind === "boss" ? (t === "high" && x.n === 4 ? s.n + 1 : s.n) : Math.round(s.n * mul);
        var o = { id: s.id, kind: s.kind, n: n, last: !!s.last, label: fill(s.label, Object.assign({ n: n }, v)) };
        if (s.at) o.at = fill(s.at, v);
        return o;
      });
      var rw = Object.assign({}, x.r); if (rw.title) rw.title = fill(rw.title, v);
      return { n: x.n, name: x.name, desc: fill(x.desc, v), lvl: gate ? gate.lvl : 99, lvName: gate ? gate.name : "", steps: steps, r: rw };
    });
    return (cache[k] = { key: key, k: k, tier: t, v: v, ch: chs });
  };

  /* ---------------- save state */
  function gfOf(r, n, k, cp, lvl) {
    if (cp.gf !== undefined) return cp.gf | 0;
    var un = n.unlocked || [];
    return (cp.awake || lvl >= r.Xp[0] || un.some(function (id) { return typeof id === "string" && id.indexOf("cl_" + k + "_") === 0; })) ? 1 : 0;
  }
  // what q would be (no write): existing q, or the grandfathered starting state
  function view(n, k) {
    var r = R(), L = api.line(k); if (!r || !L) return null;
    var cp = r.Ho(n, k), lvl = r.aa(n, k);
    if (cp.q) return { q: cp.q, cp: cp, lvl: lvl, L: L, fresh: false };
    var g = gfOf(r, n, k, cp, lvl), ch = 0;
    if (g) L.ch.forEach(function (x) { if (lvl >= x.lvl && ch === x.n - 1) ch = x.n; });
    ch = Math.max(ch, cp.ch | 0);
    return { q: { ch: ch, st: {}, f: g ? ["gf"] : [], gf: g }, cp: cp, lvl: lvl, L: L, fresh: true };
  }
  function ensure(n, k) {
    var w = view(n, k); if (!w) return null;
    if (w.fresh) { w.cp.q = w.q; if (w.q.gf) api.stats.gf++; for (var i = 1; i <= w.q.ch; i++) if (w.q.f.indexOf("ch" + i) < 0) w.q.f.push("ch" + i); }
    if ((w.cp.ch | 0) > w.q.ch) { w.q.ch = w.cp.ch | 0; w.q.st = {}; }   // a flag set elsewhere (setChapter) counts
    if ((w.cp.ch | 0) < w.q.ch) C1().setChapter(n, k, w.q.ch);
    return w;
  }
  api.ensure = function (n, k) { return on() && n ? !!ensure(n, k || n.clan) : false; };
  function openCh(w) { var x = w.L.ch[w.q.ch]; return x && w.lvl >= x.lvl ? x : null; }

  // clan187 Bh grant: make sure the chronicle state exists (and is mirrored into cp.ch) before the chapter gate is read
  if (c1 && typeof c1.grant === "function" && !c1.__c4) {
    var g0 = c1.grant;
    c1.grant = function (n, k) { if (on() && n && k) { try { ensure(n, k); } catch (e) {} } return g0.apply(this, arguments); };
    c1.__c4 = true;
  }

  /* ---------------- progress */
  function toast(text) { try { var b = G && G.bus && G.bus(); b && b.emit && b.emit("toast", { text: text, kind: "good" }); } catch (e) {} }
  function count(n, kind, amt, at) {
    var k = n.clan, w = ensure(n, k); if (!w) return false;
    var x = openCh(w); if (!x) return false;
    var st = w.q.st, hit = false;
    var rest = x.steps.filter(function (s) { return !s.last; }), ready = rest.every(function (s) { return (st[s.id] | 0) >= s.n; });
    x.steps.forEach(function (s) {
      if (s.kind !== kind || (st[s.id] | 0) >= s.n || (s.last && !ready)) return;
      if (kind === "spot" && s.at !== at) return;
      st[s.id] = Math.min(s.n, (st[s.id] | 0) + (kind === "spot" ? 1 : Math.max(1, amt | 0)));
      hit = true;
      if (st[s.id] >= s.n) toast("\ud83d\udcdc Chronicle: " + s.label + " \u2713");
    });
    if (hit && x.steps.every(function (s) { return (st[s.id] | 0) >= s.n; })) finish(n, k, w, x);
    return hit;
  }
  function finish(n, k, w, x) {
    var q = w.q; q.ch = x.n; q.st = {}; if (q.f.indexOf("ch" + x.n) < 0) q.f.push("ch" + x.n);
    C1().setChapter(n, k, x.n); api.stats.done++;
    var r = x.r, nm = w.L.v.clan, g = G || {};
    toast("\ud83c\udfef " + nm + " chronicle: Chapter " + ROMAN[x.n - 1] + " \"" + x.name + "\" complete");
    var give = function () { g.qa && g.qa(n, { ryo: r.ryo, xp: r.xp, title: r.title }); };
    if (g.Pi) g.Pi(n, "c4ch_" + k + "_" + x.n, give); else give();
    if (r.roll) C1().grantRoll(n, "quest:c4:" + k + ":" + x.n);
    // clan XP with the explicit clan: never capped, and Kp runs Bh, which grants the technique this chapter unlocked
    if (g.Kp) g.Kp(n, r.cxp | 0, k); else { var R0 = R(); R0 && R0.Bh(n, k); }
  }
  // game.js jp hook (clan casts / kills / boss): only the player's own clan
  api.step = function (n, e, t) {
    if (!on() || !n || !n.clan || (e !== "casts" && e !== "kills" && e !== "boss")) return false;
    api.stats.step++;
    try { return count(n, e, t); } catch (x) { return false; }
  };
  // game.js event hooks: train (dummy hit), spot (owSpot id)
  api.ev = function (n, kind, a) {
    if (!on() || !n || !n.clan || (kind !== "train" && kind !== "spot")) return false;
    api.stats.ev++;
    try { return count(n, kind, kind === "train" ? (a | 0) || 1 : 1, kind === "spot" ? a : null); } catch (x) { return false; }
  };

  /* ---------------- read model for the Clan page (no writes) */
  api.model = function (n, k) {
    var w = n && view(n, k || n.clan); if (!w) return null;
    var q = w.q, st = q.st || {};
    return { ch: q.ch, gf: q.gf | 0, tier: w.L.tier, chapters: w.L.ch.map(function (x) {
      var done = q.ch >= x.n, cur = q.ch === x.n - 1, open = cur && w.lvl >= x.lvl;
      var rest = x.steps.filter(function (s) { return !s.last; }), ready = rest.every(function (s) { return (st[s.id] | 0) >= s.n; });
      return { n: x.n, name: x.name, desc: x.desc, done: done, open: open, lvl: x.lvl, lvName: x.lvName,
        why: done ? "" : !cur ? "Finish Chapter " + ROMAN[x.n - 2] + " first" : "Reach " + x.lvName + " (clan mastery Lv " + x.lvl + ")",
        reward: x.r, steps: x.steps.map(function (s) { var v = done ? s.n : open ? Math.min(s.n, st[s.id] | 0) : 0;
          return { id: s.id, kind: s.kind, label: s.label, n: s.n, v: v, done: v >= s.n, wait: !!(s.last && !done && !ready) }; }) };
    }) };
  };

  /* ---------------- Clan page (clan188) wrappers: pass straight through while off */
  var C2 = W.__SLc2;
  if (C2 && !C2.killed && !C2.__c4) {
    C2.__c4 = true;
    var m0 = C2.model;
    C2.model = function (p) {
      var m = m0.apply(this, arguments);
      if (!on() || !m || !m.kit) return m;
      try {
        var pr = p || (W.SL && (W.SL.profile || (W.SL.game && W.SL.game.player && W.SL.game.player.profile))), c = pr && api.model(pr, m.key);
        if (c) { m.c4 = c; m.ch = c.ch; m.chLive = true;
          m.chapters = c.chapters.map(function (x) { return { n: x.n, name: x.name, desc: x.desc, done: x.done, open: x.open, why: x.why, steps: x.steps, reward: x.reward }; }); }
      } catch (e) {}
      return m;
    };
    var b0 = C2.build;
    C2.build = function (box, m, s) {
      var r = b0.apply(this, arguments);
      if (!on() || !m || !m.c4 || !s || s.tab !== "qu") return r;
      try { chronicle(box, m); } catch (e) {}
      return r;
    };
  }
  var D = W.document;
  function el(tag, cls, txt, at) { var e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (at) for (var k in at) e.setAttribute(k, at[k]); return e; }
  function row(cls, act, tip, kids) { var b = el("button", cls, null, { type: "button", "data-c2": act, title: tip }); kids.forEach(function (x) { b.appendChild(x); }); return b; }
  function rwText(r) { var o = []; r.ryo && o.push(r.ryo + " ryo"); r.xp && o.push(r.xp + " XP"); r.cxp && o.push(r.cxp + " clan XP"); r.roll && o.push("1 extra clan roll"); r.title && o.push("title \"" + r.title + "\""); return o.join(", "); }
  // rebuild the "Clan chronicle" card of the Trials tab with this clan's chapters and steps
  function chronicle(box, m) {
    var l = box.querySelectorAll("[data-c2]"), first = null;
    for (var i = 0; i < l.length; i++) if (/^ch:/.test(l[i].getAttribute("data-c2"))) { first = l[i]; break; }
    var card = first && first.parentNode; if (!card) return;
    card.textContent = ""; card.appendChild(el("h3", null, "Clan chronicle"));
    m.chapters.forEach(function (x) {
      var st = x.done ? "Done" : x.open ? "Open" : "Locked";
      card.appendChild(row("c2Row" + (x.done || x.open ? "" : " lock"), "ch:" + x.n, "Chapter " + ROMAN[x.n - 1] + ": " + x.name + ". " + x.desc + (x.why ? " " + x.why + "." : "") + " Reward: " + rwText(x.reward),
        [el("span", "c2Ic", x.done ? "\u2713" : String(x.n)), el("b", null, "Chapter " + ROMAN[x.n - 1] + ": " + x.name), el("em", null, st)]));
      if (x.open) {
        card.appendChild(el("p", "c2Note", x.desc));
        x.steps.forEach(function (s) {
          card.appendChild(row("c2Row" + (s.done ? "" : " lock"), "cs:" + x.n + ":" + s.id, s.label + (s.wait ? " (after the other steps)" : "") + ": " + s.v + " / " + s.n,
            [el("span", "c2Ic", s.done ? "\u2713" : "\u2022"), el("b", null, s.label), el("em", null, s.done ? "Done" : s.wait ? "Later" : s.v + " / " + s.n)]));
          if (!s.done && s.n > 1) { var b = el("div", "c2Mini"), f = el("i"); f.style.width = Math.round(s.v / s.n * 100) + "%"; b.appendChild(f); card.appendChild(b); }
        });
        card.appendChild(el("p", "c2Note", "Reward: " + rwText(x.reward)));
      } else if (!x.done) card.appendChild(el("p", "c2Note", x.why + "."));
    });
  }
})();
