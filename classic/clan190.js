/* clan190.js (c5) — SL2 clans PHASE 5: the awakening flow (awakening trial + timed awakening activation + aura).
   m245 = m244 + c5. DORMANT IN V1.
   Same gate and kill switch as qj182 / ctl185 / ctl186 / clan187 / clan188 / clan189: on only when localStorage.slQJ === "1",
   window.__slOwnerPass === 1 or window.__SL2live === true. slQJ "0" / "off" = killed (beats the owner pass): window.__SLc5 is never
   defined and every c5 hook in game.js short-circuits. While merely off, __SLc5 exists but every hook returns its input untouched
   and the clan188 / clan189 wrappers pass straight through: m244 exactly.

   Awakening is never automatic (spec section 5). While on, a regular clan (not rin / vex / celestial, not a ck clan) also needs:
     1. Clan chronicle Chapter IV done (cp.ch >= 4, clan189), on top of the game's own list (Yp: mastery, level, missions, ...);
     2. the awakening trial: started from the Clan page (Awakening tab), then defeat N enemies and B bosses as that clan
        and return to Bloodline Hall. Counts scale with the tier from clan187 AWAKE (light / standard / full).
   The game's own Awaken buttons (Clan Details, and the Awakening tab here) then awaken through kx / Jp as before.
   Grandfather: a clan already awakened (Vr true) stays awakened, and needs no trial; a record without aw.v === 2 is accepted as stored.
   Activation (awakened clans with a light / standard / full tier): a timed surge of AWAKE.sec seconds, then a cooldown.
     light  (Common / Uncommon):  +8% damage, 20 s, 90 s cooldown
     standard (Rare):             +12% damage, +6% HP, 25 s, 120 s cooldown
     full (Legendary / Mythical): +20% damage, +10% HP, +25% regen, 30 s, 180 s cooldown
   The surge is read by game.js Nh (the clan stat multiplier) from the stored timestamp, so nothing runs per frame. Stats refresh once
   on activation and once when the aura's CSS animation ends (animationend: no timer). Reloading mid surge re-creates the aura for
   the time left the first time stats are read.
   Aura: one fixed, pointer-events:none div with a per-clan colour and motif (CSS only). Low quality or prefers-reduced-motion: a
   static edge glow with no pulsing, no blur, no burst. Activation = one class change + one stats refresh (well under a frame).
   Save: profile.cp[clan].aw = { v: 2, rite: { kills, boss }, tr, at, cdUntil }, extended in place, never replaced, no reset,
   no new localStorage key. Secret/Celestial bloodlines (rin, vex, celestial) and ck clans keep their own systems untouched.
   Hooks in game.js (each marked c5, a no-op without window.__SLc5): refs, Yp rows, Jp guard + done, Nh surge. */
(function () {
  "use strict";
  var W = window;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  var flag = ls("slQJ");
  if (flag === "0" || flag === "off") { W.SLc5 = { on: function () { return false; }, killed: true }; return; }
  function on() { return flag === "1" || W.__slOwnerPass === 1 || W.__SL2live === true; }

  /* ---------------- data */
  var SKIP = { rin: 1, vex: 1, celestial: 1 };
  // surge strength per tier, and the trial counts
  var SURGE = {
    light: { dmg: 1.08, hp: 1, regen: 1, cd: 90, kills: 15, boss: 0, burst: false },
    standard: { dmg: 1.12, hp: 1.06, regen: 1, cd: 120, kills: 25, boss: 1, burst: false },
    full: { dmg: 1.2, hp: 1.1, regen: 1.25, cd: 180, kills: 40, boss: 2, burst: true }
  };
  // per clan aura: colour, second colour, motif (ring | flame | ripple | shard | mist | spark). Unknown clans get a rarity colour.
  var AURA = {
    uchiha: ["#ff3b2f", "#2a0505", "flame"], hyuga: ["#dfe8ff", "#7d8cff", "ring"], uzumaki: ["#ff5577", "#ffb347", "ring"],
    nara: ["#30364a", "#9aa7c7", "mist"], akimichi: ["#ff9a2e", "#ffd36b", "flame"], inuzuka: ["#c98a4b", "#ffe1b0", "spark"],
    aburame: ["#5fbf6a", "#1d3b22", "mist"], sarutobi: ["#ff7a1a", "#ffe066", "flame"], hozuki: ["#3fb7ff", "#bff0ff", "ripple"],
    yuki: ["#bfe9ff", "#ffffff", "shard"], senju: ["#4fd17a", "#e8ffd0", "ring"], kaguya: ["#f3efe2", "#9f8f75", "shard"],
    fuma: ["#9ad0c2", "#e6fff8", "spark"], otsutsuki: ["#c9b8ff", "#fff6d6", "ripple"]
  };
  var RCOL = { Common: "#9fb0cc", Uncommon: "#7fd18b", Rare: "#4a8dff", Legendary: "#ffb347", Mythical: "#ff5fd2" };

  var R = null, G = {};   // R: clan187 boot refs (me, Do, Ho, Vr, Gr, ...); G: c5 refs from game.js (kx, bus)
  var api = W.__SLc5 = {
    on: on, killed: false,
    data: { SURGE: SURGE, AURA: AURA },
    stats: { refs: 0, req: 0, block: 0, rite: 0, trial: 0, awaken: 0, act: 0, nh: 0, aura: 0, end: 0 },
    now: function () { return Date.now(); }
  };
  W.SLc5 = api;
  function C1() { return W.__SLc1; }
  function refs() { if (!R) { var c = C1(); R = c && c.R || null; } return R; }
  api.refs = function (o) { G = o || {}; api.stats.refs++; };
  function bus() { try { return G.bus && G.bus(); } catch (e) { return null; } }
  function toast(text, kind) { var b = bus(); try { b && b.emit && b.emit("toast", { text: text, kind: kind || "good" }); } catch (e) {} }

  // the tier of a regular clan, or null when c5 leaves it alone
  function tierOf(k) {
    var r = refs(), c1 = C1(); if (!r || !c1 || !k || SKIP[k] || !r.Do || !r.Do[k] || !r.me[k] || r.me[k].ck) return null;
    var a = c1.data && c1.data.AWAKE[r.me[k].rarity || "Common"];
    return a && SURGE[a.tier] ? { tier: a.tier, sec: a.sec | 0, boosted: a.boosted | 0, s: SURGE[a.tier] } : null;
  }
  function cpOf(n, k) { return n && n.cp && n.cp[k] || null; }          // read only, never creates
  function awOf(n, k) { var cp = cpOf(n, k); return cp && cp.aw || null; }
  function awake(n, k) { var r = refs(); try { return !!(r && r.Vr(n, k)); } catch (e) { return false; } }
  function rows(n, k) {
    var t = tierOf(k), cp = cpOf(n, k); if (!t) return [];
    var aw = cp && cp.aw, nm = (refs().Do[k].awakening) || "awakening";
    return [["Clan chronicle Chapter IV", !!cp && (cp.ch | 0) >= 4], ["Awakening trial: " + nm, !!(aw && aw.tr)]];
  }

  /* ---------------- game.js hooks */
  // Yp: the awakening requirement list (non-ck branch). Adds the chronicle + trial rows while on; grandfathered clans skip them.
  api.req = function (n, k, a) {
    if (!on() || !n || !a || !a.push) return a;
    try { if (!awake(n, k)) { api.stats.req++; rows(n, k).forEach(function (x) { a.push(x); }); } } catch (e) {}
    return a;
  };
  // Jp guard: any path into Jp (dev API too) is refused while the c5 rows are unmet. Returns a message, or 0 to go on.
  api.block = function (n, k) {
    if (!on() || !n) return 0;
    try {
      if (awake(n, k)) return 0;
      var miss = rows(n, k).filter(function (x) { return !x[1]; });
      if (!miss.length) return 0;
      api.stats.block++;
      return "Still needed: " + miss.map(function (x) { return x[0]; }).join(", ");
    } catch (e) { return 0; }
  };
  // Jp done: mark the record as awakened through the c5 rite
  api.done = function (n, k) {
    if (!on() || !n || !tierOf(k)) return;
    var cp = refs().Ho(n, k), aw = cp.aw || (cp.aw = {}); aw.v = 2; api.stats.awaken++;
  };
  function active(aw, t) { var now = api.now(); return !!(aw && aw.at && now >= aw.at && now < aw.at + t.sec * 1000); }
  // Nh: the clan stat multiplier. Scales by the surge while it runs; returns the object untouched otherwise.
  api.nh = function (n, k, o) {
    if (!on() || !n || !o) return o;
    try {
      var t = tierOf(k), aw = awOf(n, k);
      if (!t || !aw || !active(aw, t) || !awake(n, k)) return o;
      api.stats.nh++;
      if (!auraEl && k === n.clan) aura(k, t, aw.at + t.sec * 1000 - api.now());   // reload mid surge: show the time left
      return { dmg: o.dmg * t.s.dmg, hp: o.hp * t.s.hp, regen: o.regen * t.s.regen };
    } catch (e) { return o; }
  };

  /* ---------------- trial progress: clan189's event entry points (jp casts / kills / boss, owSpot) */
  function count(n, kind, amt, at) {
    var k = n.clan, t = tierOf(k), aw = awOf(n, k); if (!t || !aw || !aw.rite || aw.tr || awake(n, k)) return false;
    var ri = aw.rite, s = t.s, need = function () { return (ri.kills | 0) >= s.kills && (ri.boss | 0) >= s.boss; };
    if (kind === "kills" && (ri.kills | 0) < s.kills) { ri.kills = Math.min(s.kills, (ri.kills | 0) + Math.max(1, amt | 0)); if (ri.kills >= s.kills) toast("\u2728 Awakening trial: " + s.kills + " defeats \u2713"); return true; }
    if (kind === "boss" && (ri.boss | 0) < s.boss) { ri.boss = Math.min(s.boss, (ri.boss | 0) + 1); if (ri.boss >= s.boss) toast("\u2728 Awakening trial: bosses \u2713"); return true; }
    if (kind === "spot" && at === "clanhall" && need()) {
      aw.tr = 1; api.stats.trial++;
      toast("\u2728 Awakening trial complete. The " + (refs().Do[k].awakening || "awakening") + " rite is ready: awaken from the Clan page.");
      return true;
    }
    return false;
  }
  var C4 = W.__SLc4;
  if (C4 && !C4.killed && !C4.__c5) {
    C4.__c5 = true;
    var s0 = C4.step, e0 = C4.ev;
    C4.step = function (n, e, t) { var r = s0.apply(this, arguments); if (on() && n && n.clan) { try { count(n, e, t); } catch (x) {} } return r; };
    C4.ev = function (n, kind, a) { var r = e0.apply(this, arguments); if (on() && n && n.clan && kind === "spot") { try { count(n, "spot", 1, a); } catch (x) {} } return r; };
  }

  /* ---------------- actions (Clan page buttons; mouse click or Enter / Space through the page's ring) */
  function prof() { var s = W.SL; return s && (s.profile || (s.game && s.game.player && s.game.player.profile)) || null; }
  function refresh() {
    var s = W.SL, p = s && s.game && s.game.player;
    try { if (p && p.refreshStats) p.refreshStats(false); else { var b = bus(); b && b.emit && b.emit("stats"); } } catch (e) {}
  }
  api.rite = function (n, k) {
    n = n || prof(); k = k || (n && n.clan);
    if (!on() || !n) return "Not available";
    var t = tierOf(k); if (!t) return "This bloodline awakens through its own trials";
    if (awake(n, k)) return "Already awakened";
    var cp = refs().Ho(n, k); if ((cp.ch | 0) < 4) return "Finish clan chronicle Chapter IV first";
    var aw = cp.aw || (cp.aw = {}); if (aw.rite || aw.tr) return "The trial is already under way";
    aw.v = 2; aw.rite = { kills: 0, boss: 0 }; api.stats.rite++;
    return "Awakening trial begun: defeat " + t.s.kills + " enemies" + (t.s.boss ? " and " + t.s.boss + " boss" + (t.s.boss > 1 ? "es" : "") : "") + " as a " + refs().me[k].name + ", then return to Bloodline Hall.";
  };
  api.awaken = function (n, k) {
    n = n || prof(); k = k || (n && n.clan);
    if (!on() || !n || typeof G.kx !== "function") return "Not available";
    var m = G.kx(n, k); refresh(); return String(m);
  };
  api.activate = function (n, k) {
    n = n || prof(); k = k || (n && n.clan);
    if (!on() || !n) return "Not available";
    var t = tierOf(k); if (!t) return "This bloodline keeps its own awakening";
    if (k !== n.clan) return "Switch to this clan first";
    if (!awake(n, k)) return "Not awakened yet";
    var cp = refs().Ho(n, k), aw = cp.aw || (cp.aw = {}), now = api.now();
    if (active(aw, t)) return "Already active";
    if (aw.cdUntil && now < aw.cdUntil) return "Ready in " + Math.ceil((aw.cdUntil - now) / 1000) + " s";
    aw.at = now; aw.cdUntil = now + (t.sec + t.s.cd) * 1000; api.stats.act++;
    aura(k, t, t.sec * 1000, true);
    refresh();
    var nm = refs().Do[k].awakening || "Awakening";
    toast("\u2728 " + nm + " awakened for " + t.sec + " s", "good");
    return nm + " active for " + t.sec + " s";
  };
  api.state = function (n, k) {
    n = n || prof(); k = k || (n && n.clan);
    var t = tierOf(k), aw = awOf(n, k), now = api.now();
    if (!t) return null;
    return { tier: t.tier, sec: t.sec, cd: t.s.cd, kills: t.s.kills, boss: t.s.boss, awake: awake(n, k), ch: (cpOf(n, k) || {}).ch | 0,
      rite: aw && aw.rite ? { kills: aw.rite.kills | 0, boss: aw.rite.boss | 0 } : null, tr: !!(aw && aw.tr), active: active(aw, t),
      left: active(aw, t) ? Math.ceil((aw.at + t.sec * 1000 - now) / 1000) : 0, cdLeft: aw && aw.cdUntil > now && !active(aw, t) ? Math.ceil((aw.cdUntil - now) / 1000) : 0,
      gf: !!(awake(n, k) && !(aw && aw.v === 2)) };
  };

  /* ---------------- aura (CSS only) */
  var D = W.document, auraEl = null;
  function low() {
    var s = W.SL, q = s && s.game && s.game.quality;
    var rm = false; try { rm = !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) {}
    return q === "low" || rm;
  }
  var CSS = [
    ".c5Aura{position:fixed;inset:0;pointer-events:none;z-index:40;--a:#4a8dff;--b:#fff;animation:c5Life var(--d,20s) linear forwards}",
    ".c5Aura::before,.c5Aura::after{content:'';position:absolute;inset:0}",
    ".c5Aura::before{box-shadow:inset 0 0 90px 18px var(--a);opacity:.55}",
    ".c5Aura.ring::after{border:3px solid var(--b);border-radius:50%;inset:18% 30%;opacity:.35;animation:c5Spin 6s linear infinite}",
    ".c5Aura.flame::after{background:linear-gradient(0deg,var(--a) 0,transparent 28%);opacity:.4;animation:c5Pulse 1.4s ease-in-out infinite alternate}",
    ".c5Aura.ripple::after{border:2px solid var(--b);border-radius:50%;inset:30% 38%;opacity:0;animation:c5Rip 2.4s ease-out infinite}",
    ".c5Aura.shard::after{background:repeating-linear-gradient(60deg,transparent 0 46px,var(--b) 46px 48px);opacity:.14;animation:c5Pulse 2s ease-in-out infinite alternate}",
    ".c5Aura.mist::after{background:radial-gradient(ellipse at 50% 100%,var(--a),transparent 60%);opacity:.38;animation:c5Pulse 3s ease-in-out infinite alternate}",
    ".c5Aura.spark::after{background:radial-gradient(circle,var(--b) 1px,transparent 2px) 0 0/38px 38px;opacity:.25;animation:c5Pulse .9s steps(2) infinite alternate}",
    ".c5Aura.burst{animation:c5Life var(--d,30s) linear forwards}",
    ".c5Aura.burst>i{position:absolute;inset:0;background:radial-gradient(circle,var(--b),transparent 55%);animation:c5Burst .6s ease-out forwards}",
    ".c5Aura.lo::before{box-shadow:inset 0 0 0 4px var(--a);opacity:.6}",
    ".c5Aura.lo::after,.c5Aura.lo>i{display:none;animation:none}",
    "@keyframes c5Life{0%{opacity:1}92%{opacity:1}100%{opacity:0}}",
    "@keyframes c5Spin{to{transform:rotate(360deg)}}",
    "@keyframes c5Pulse{from{opacity:.12}to{opacity:.42}}",
    "@keyframes c5Rip{0%{transform:scale(.4);opacity:.5}100%{transform:scale(2.4);opacity:0}}",
    "@keyframes c5Burst{0%{opacity:.8;transform:scale(.2)}100%{opacity:0;transform:scale(1.6)}}",
    "@media (prefers-reduced-motion:reduce){.c5Aura::after,.c5Aura>i{animation:none!important}}"
  ].join("");
  api.css = CSS;
  function aura(k, t, ms, fresh) {
    if (!D || !D.body || ms <= 0) return null;
    if (!D.getElementById("c5Css")) { var st = D.createElement("style"); st.id = "c5Css"; st.textContent = CSS; D.head.appendChild(st); }
    if (auraEl) { auraEl.remove(); auraEl = null; }
    var r = refs(), col = AURA[k] || [RCOL[r && r.me[k] && r.me[k].rarity] || "#4a8dff", "#ffffff", "ring"], lo = low();
    var e = D.createElement("div");
    e.id = "c5aura"; e.className = "c5Aura " + col[2] + (lo ? " lo" : "") + (fresh && t.s.burst && !lo ? " burst" : "");
    e.setAttribute("data-clan", k); e.setAttribute("aria-hidden", "true");
    e.style.setProperty("--a", col[0]); e.style.setProperty("--b", col[1]); e.style.setProperty("--d", Math.max(0.1, ms / 1000).toFixed(2) + "s");
    if (fresh && t.s.burst && !lo) e.appendChild(D.createElement("i"));
    // the surge ends when the aura's own life animation ends: no timer, one stats refresh
    e.addEventListener("animationend", function (ev) { if (ev.target !== e || ev.animationName !== "c5Life") return; endAura(e); });
    (D.getElementById("ui") || D.body).appendChild(e);
    auraEl = e; api.stats.aura++;
    return e;
  }
  function endAura(e) { if (auraEl === e) auraEl = null; e.remove(); api.stats.end++; refresh(); }
  api.endAura = function () { if (auraEl) endAura(auraEl); };   // tests / the preview

  /* ---------------- Clan page (clan188) Awakening tab: pass straight through while off */
  var C2 = W.__SLc2;
  if (C2 && !C2.killed && !C2.__c5) {
    C2.__c5 = true;
    var b0 = C2.build;
    C2.build = function (box, m, s) {
      var r = b0.apply(this, arguments);
      if (!on() || !m || !s || s.tab !== "aw") return r;
      try { rite(box, m); } catch (e) {}
      return r;
    };
  }
  function el(tag, cls, txt) { var e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function kv(k, v) { var r = el("div", "c2Kv"); r.appendChild(el("span", null, k)); r.appendChild(el("b", null, v)); return r; }
  function rerender() { try { var s = C2.state && C2.state(); if (s && C2.isOpen && C2.isOpen()) { s.tab = "ov"; C2.act("tab", "aw"); } } catch (e) {} }
  function button(act, label, tip, sub, fn) {
    var b = el("button", "c2Row"); b.type = "button"; b.setAttribute("data-c2", "c5:" + act); b.title = tip;
    b.appendChild(el("span", "c2Ic", "\u2728")); b.appendChild(el("b", null, label)); b.appendChild(el("em", null, sub));
    b.addEventListener("click", function () { var p = prof(); if (!p) return; var msg = fn(p); msg && toast(msg, /active|begun|awakened/i.test(msg) ? "good" : "warn"); rerender(); });
    return b;
  }
  // rebuild the Progress card of the Awakening tab with the rite: trial, Awaken, Activate
  function rite(box, m) {
    var p = prof(), k = m.key, x = p && api.state(p, k); if (!x) return;
    var cards = box.querySelectorAll(".c2Card"), card = null;
    for (var i = 0; i < cards.length; i++) { var h = cards[i].firstChild; if (h && h.textContent === "Progress") { card = cards[i]; break; } }
    if (!card) return;
    var t = tierOf(k), nm = m.awaken && m.awaken.name || "Awakening";
    card.textContent = ""; card.appendChild(el("h3", null, "Awakening rite"));
    card.appendChild(kv("Met", m.awaken.met + " / " + m.awaken.req.length));
    card.appendChild(kv("Type", x.tier));
    card.appendChild(kv("Surge", x.sec + " s, then " + x.cd + " s rest"));
    card.appendChild(kv("Boosts", t.boosted >= 9 ? "the whole clan kit" : t.boosted + " clan technique" + (t.boosted > 1 ? "s" : "")));
    if (x.awake) {
      if (x.gf) card.appendChild(el("p", "c2Note", "Awakened before the rite existed. It stays yours."));
      if (k !== p.clan) card.appendChild(el("p", "c2Note", "Switch to this clan to call the surge."));
      else if (x.active) card.appendChild(button("on", nm + " is active", "Surge running", x.left + " s left", function () { return "Already active"; }));
      else if (x.cdLeft) card.appendChild(button("cd", "Resting", "Cooldown", "Ready in " + x.cdLeft + " s", function (q) { return api.activate(q, k); }));
      else card.appendChild(button("act", "Call " + nm, "Start the " + x.sec + " s surge", "Ready", function (q) { return api.activate(q, k); }));
      return;
    }
    if (x.ch < 4) { card.appendChild(el("p", "c2Note", "The awakening trial opens after clan chronicle Chapter IV.")); return; }
    if (!x.rite && !x.tr) { card.appendChild(button("rite", "Begin the awakening trial", "Defeat " + x.kills + " enemies" + (x.boss ? " and " + x.boss + " boss" + (x.boss > 1 ? "es" : "") : "") + ", then return to Bloodline Hall", "Start", function (q) { return api.rite(q, k); })); return; }
    if (!x.tr) {
      card.appendChild(kv("Defeats", x.rite.kills + " / " + x.kills));
      if (x.boss) card.appendChild(kv("Bosses", x.rite.boss + " / " + x.boss));
      card.appendChild(el("p", "c2Note", x.rite.kills >= x.kills && x.rite.boss >= x.boss ? "Return to Bloodline Hall to finish the trial." : "Fight as a " + m.name + " to finish the trial."));
      return;
    }
    var ready = m.awaken.met === m.awaken.req.length;
    card.appendChild(button("awk", ready ? "Awaken " + nm : "Trial done", ready ? "Awaken now" : "Meet the other requirements first", ready ? "Ready" : "Not yet", function (q) { return api.awaken(q, k); }));
  }
})();
