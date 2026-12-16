/* clan191.js (c6) — SL2 clans PHASE 6: roll polish (extra rolls from play, chapter rolls paid out, ability preview, tier reveal).
   m246 = m245 + c6. DORMANT IN V1.
   Same gate and kill switch as qj182 / ctl185 / ctl186 / clan187..clan190: on only when localStorage.slQJ === "1",
   window.__slOwnerPass === 1 or window.__SL2live === true. slQJ "0" / "off" = killed (beats the owner pass): window.__SLc6 is never
   defined and every c6 hook (game.js, create2.js) short-circuits. While merely off, __SLc6 exists but every hook returns at once
   and the clan187 / clan188 wrappers pass straight through: m245 exactly.

   Odds are never touched: rolls still go through the game's own roll widget (W0 / _u / ku). Everything shown here reads lc().
   Extra rolls (Ricky: about 2 a week from play, plus one-time chapter rewards; Clan Spin stays in the Item Shop):
     - weekly play rolls, both through clan187 grantRoll (cap 2 per ISO week, UTC):
         "Weekly hunt": defeat 40 enemies this week   -> 1 roll
         "Weekly boss": defeat 2 bosses this week     -> 1 roll
     - clan chronicle Chapters II and IV (clan189, "quest:c4:<clan>:<n>", one time each, never capped).
     Every roll clan187 grants (c1r.bank) is paid out as 1 Clan Spin in the inventory, so the existing reroll paths (Clan menu
     Reroll, the create2 Customize pane) spend it. c1r.paid tracks what was paid, so a roll is paid exactly once. Rolls granted
     before c6 existed (testers with the switch on in m244 / m245) are paid on the next defeat or grant.
   Display: Clan page Overview card "Clan rolls" (this week, progress, chapter rolls, Clan Spins, a Roll button that opens the
     game's own reroll window); the reroll window shows the weekly line and an ability preview of every clan in the roll table;
     create2's clan tab gets the same preview under the odds; the roll reveal gets a one-shot tier effect + "1 in N" line.
   Cost: no timers, no rAF, no listeners left on window / document. Work runs inside existing events only (a defeat, a roll reveal,
     opening a window, a click). Low quality or reduced motion: the reveal is a static colour, no animation.
   Save: profile.c1r (clan187's record) gains c6 = { wk, k, b, got } and paid. No new localStorage key, no reset.
   Grandfather: nothing is taken away; existing clans, spins and rolls stay as they are. */
(function () {
  "use strict";
  var W = window, D = W.document;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  var flag = ls("slQJ");
  if (flag === "0" || flag === "off") { W.SLc6 = { on: function () { return false; }, killed: true }; return; }
  function on() { return flag === "1" || W.__slOwnerPass === 1 || W.__SL2live === true; }

  /* ---------------- data */
  var WEEK = [
    { id: "hunt", name: "Weekly hunt", key: "k", n: 40, label: "Defeat 40 enemies this week" },
    { id: "boss", name: "Weekly boss", key: "b", n: 2, label: "Defeat 2 bosses this week" }
  ];
  var TIER_ORDER = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythical", "Secret", "Celestial"];
  var TCOL = { Common: "#9aa3ad", Uncommon: "#8fb49a", Rare: "#3b82ff", Epic: "#8f6bff", Legendary: "#f0b93a", Mythical: "#e0283c", Secret: "#c04cff", Celestial: "#fff0c2" };

  var G = {};   // game refs: Jt, Mn, Ef, lc, cr, me, bus
  var api = W.__SLc6 = {
    on: on, killed: false,
    data: { WEEK: WEEK },
    stats: { refs: 0, kill: 0, grant: 0, paid: 0, reveal: 0, modal: 0, cr2: 0, card: 0, open: 0 },
    now: function () { return Date.now(); }
  };
  W.SLc6 = api;
  function C1() { return W.__SLc1; }
  api.refs = function (o) { G = o || {}; api.stats.refs++; };
  function bus() { try { return G.bus && G.bus(); } catch (e) { return null; } }
  function toast(text, kind) { var b = bus(); try { b && b.emit && b.emit("toast", { text: text, kind: kind || "good" }); } catch (e) {} }
  function prof() { var s = W.SL; return s && (s.profile || (s.game && s.game.player && s.game.player.profile)) || null; }
  function spins(n) { try { return G.Mn ? G.Mn(n, "clanspin") | 0 : (n && n.inventory && n.inventory.clanspin) | 0; } catch (e) { return 0; } }
  function week() { var c = C1(); return c && c.week ? c.week(api.now()) : ""; }

  /* ---------------- paying rolls out as Clan Spins */
  function pay(n) {
    var r = n && n.c1r; if (!r || typeof G.Jt !== "function") return 0;
    var owe = (r.bank | 0) - (r.paid | 0), got = 0;
    while (owe-- > 0) { G.Jt(n, "clanspin", 1); r.paid = (r.paid | 0) + 1; got++; }
    if (got) api.stats.paid += got;
    return got;
  }
  var C = C1();
  if (C && !C.killed && !C.__c6 && typeof C.grantRoll === "function") {
    C.__c6 = true;
    var g0 = C.grantRoll;
    C.grantRoll = function (n, src, now) {
      var ok = g0.apply(this, arguments);
      if (ok && on() && n) {
        api.stats.grant++;
        try { if (pay(n)) toast("\ud83c\udfb2 Extra clan roll earned: +1 Clan Spin" + (/^quest:/.test(String(src)) ? " (clan chronicle)" : "")); } catch (e) {}
      }
      return ok;
    };
  }

  /* ---------------- weekly play progress (game.js Ox hook: every non-dummy defeat, any clan) */
  function wrec(n, w) {
    var r = n.c1r || (n.c1r = { wk: w, n: 0, bank: 0, once: [] });
    var x = r.c6; if (!x || x.wk !== w) x = r.c6 = { wk: w, k: 0, b: 0, got: [] };
    return x;
  }
  api.kill = function (n, kind) {
    if (!on() || !n) return false;
    try {
      var c = C1(); if (!c || !c.grantRoll) return false;
      var w = week(); if (!w) return false;
      api.stats.kill++;
      var x = wrec(n, w);
      x.k = (x.k | 0) + 1; if (kind === "boss") x.b = (x.b | 0) + 1;
      if (n.c1r.paid == null && (n.c1r.bank | 0) > 0) pay(n);   // rolls granted before c6: paid once
      for (var i = 0; i < WEEK.length; i++) {
        var q = WEEK[i];
        if (x.got.indexOf(q.id) < 0 && (x[q.key] | 0) >= q.n) { x.got.push(q.id); c.grantRoll(n, "play:" + q.id, api.now()); }
      }
      return true;
    } catch (e) { return false; }
  };

  /* ---------------- read model (never writes) */
  api.view = function (n) {
    n = n || prof(); if (!n) return null;
    var c = C1(), w = week(), r = n.c1r || {}, x = r.c6 && r.c6.wk === w ? r.c6 : { k: 0, b: 0, got: [] };
    var ro = c && c.rolls ? c.rolls(n, api.now()) : { earned: 0, cap: 2 };
    var once = (r.once || []).filter(function (s) { return /^quest:c4:/.test(s); }).length;
    return { week: w, earned: ro.earned | 0, cap: ro.cap | 0, chapter: once, spins: spins(n),
      goals: WEEK.map(function (q) { return { id: q.id, name: q.name, label: q.label, n: q.n, v: Math.min(q.n, x[q.key] | 0), got: x.got.indexOf(q.id) >= 0 }; }) };
  };
  function weekLine(v) {
    var open = v.goals.filter(function (g) { return !g.got; });
    return "Free rolls this week: " + v.earned + " / " + v.cap + (v.earned >= v.cap ? " (all earned, new ones Monday)" : open.length ? " \u00b7 next: " + open.map(function (g) { return g.name.toLowerCase() + " " + g.v + " / " + g.n; }).join(", ") : "");
  }

  /* ---------------- shared bits */
  function el(tag, cls, txt, at) { var e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (at) for (var k in at) e.setAttribute(k, at[k]); return e; }
  function low() {
    var s = W.SL, q = s && s.game && s.game.quality, rm = false;
    try { rm = !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) {}
    return q === "low" || rm;
  }
  var CSS = [
    ".c6Pv{margin-top:10px;font-size:.86rem}",
    ".c6Pv h4{margin:6px 0 4px;font-size:.8rem;letter-spacing:.08em;text-transform:uppercase;opacity:.8}",
    ".c6Pv .c6Tiers,.c6Pv .c6Clans{display:flex;flex-wrap:wrap;gap:4px}",
    ".c6Pv button{font:inherit;color:inherit;background:rgba(255,255,255,.06);border:1px solid var(--c6c,#4a8dff);border-radius:6px;padding:3px 7px;cursor:pointer}",
    ".c6Pv button.c6On{background:var(--c6c,#4a8dff);color:#08101c}",
    ".c6Pv button:focus-visible{outline:2px solid #5aa0ff;outline-offset:1px}",
    ".c6Pv .c6Info{margin-top:6px;padding:6px 8px;border-left:3px solid var(--c6c,#4a8dff);background:rgba(0,0,0,.25);border-radius:4px}",
    ".c6Pv .c6Info p{margin:2px 0}",
    ".c6Wk{margin:4px 0}",
    ".rollTier.c6Rev{animation:c6Rev .7s ease-out 1}",
    ".rollTier.c6Rev.c6Hi{animation:c6Rev .7s ease-out 1,c6Glow 1.6s ease-out 1}",
    ".rollTier.c6Rev.lo{animation:none!important}",
    ".c6Odd{font-size:.82rem;opacity:.85;margin:2px 0 6px}",
    "@keyframes c6Rev{0%{transform:scale(.6);opacity:0;letter-spacing:.6em}60%{transform:scale(1.12);opacity:1}100%{transform:scale(1);letter-spacing:normal}}",
    "@keyframes c6Glow{0%{text-shadow:0 0 0 currentColor}40%{text-shadow:0 0 22px currentColor}100%{text-shadow:0 0 4px currentColor}}",
    "@media (prefers-reduced-motion:reduce){.rollTier.c6Rev{animation:none!important}}"
  ].join("");
  api.css = CSS;
  function css() { if (D && D.head && !D.getElementById("c6Css")) { var s = D.createElement("style"); s.id = "c6Css"; s.textContent = CSS; D.head.appendChild(s); } }

  // the roll table grouped by tier, straight from lc() (no odds math of our own)
  function table(lcf, me) {
    var rows = []; try { rows = (lcf ? lcf() : []) || []; } catch (e) { rows = []; }
    var by = {};
    rows.forEach(function (r) { var t = r.tier || "Common"; (by[t] = by[t] || { tier: t, pct: 0, items: [] }); by[t].pct += +r.pct || 0;
      by[t].items.push({ id: r.id, name: (me && me[r.id] && me[r.id].name) || r.id, pct: +r.pct || 0, oneIn: r.oneIn }); });
    return TIER_ORDER.filter(function (t) { return by[t]; }).map(function (t) { return by[t]; });
  }
  function pct(v) { return v >= 1 ? (Math.round(v * 10) / 10) + "%" : v > 0 ? (+v.toPrecision(2)) + "%" : "0%"; }
  function clanText(me, id) {
    var c = me && me[id]; if (!c) return [];
    var out = [], sig = G.Ae && G.Ae[c.signature];
    if (c.abilities) out.push(["Abilities", String(c.abilities)]);
    if (c.passive) out.push(["Passive", c.passive.name + (c.passive.desc ? ": " + c.passive.desc : "")]);
    if (sig) out.push(["Signature", sig.name]);
    return out;
  }
  // preview: tier buttons -> clan buttons -> that clan's abilities. State lives on the box; only the box repaints.
  function preview(lcf, me, cls, st0) {
    css(); me = me || {};
    var box = el("div", "c6Pv" + (cls ? " " + cls : ""), null, { "data-c6": "pv" }), st = st0 || { tier: null, id: null };
    var groups = table(lcf, me);
    function paint() {
      box.textContent = "";
      box.appendChild(el("h4", null, "Ability preview"));
      var tr = el("div", "c6Tiers");
      groups.forEach(function (g) {
        var b = el("button", g.tier === st.tier ? "c6On" : "", g.tier + " \u00b7 " + pct(g.pct), { type: "button", "aria-pressed": String(g.tier === st.tier), "data-c6": "pt:" + g.tier, title: g.items.length + " clan" + (g.items.length === 1 ? "" : "s") + " at " + g.tier });
        b.style.setProperty("--c6c", TCOL[g.tier] || "#4a8dff");
        b.addEventListener("click", function (ev) { ev.stopPropagation(); st.tier = st.tier === g.tier ? null : g.tier; st.id = null; paint(); focus("pt:" + g.tier); });
        tr.appendChild(b);
      });
      box.appendChild(tr);
      var g = null; for (var i = 0; i < groups.length; i++) if (groups[i].tier === st.tier) g = groups[i];
      if (!g) { box.appendChild(el("p", "c6Note", "Pick a rarity to see its clans and what they can do. Odds are the game's own.")); return; }
      var cr = el("div", "c6Clans");
      g.items.forEach(function (x) {
        var b = el("button", x.id === st.id ? "c6On" : "", x.name, { type: "button", "aria-pressed": String(x.id === st.id), "data-c6": "pc:" + x.id, title: x.name + ": " + pct(x.pct) + " (1 in " + x.oneIn + ")" });
        b.style.setProperty("--c6c", (me[x.id] && me[x.id].color) || TCOL[g.tier]);
        b.addEventListener("click", function (ev) { ev.stopPropagation(); st.id = st.id === x.id ? null : x.id; paint(); focus("pc:" + x.id); });
        cr.appendChild(b);
      });
      box.appendChild(cr);
      if (!st.id) return;
      var it = null; g.items.forEach(function (x) { if (x.id === st.id) it = x; });
      var inf = el("div", "c6Info"); inf.style.setProperty("--c6c", (me[st.id] && me[st.id].color) || TCOL[g.tier]);
      inf.appendChild(el("p", null, it.name + " \u00b7 " + g.tier + " \u00b7 " + pct(it.pct) + " (1 in " + it.oneIn + ")"));
      var tx = clanText(me, st.id);
      if (!tx.length) inf.appendChild(el("p", null, "Roll it to find out."));
      tx.forEach(function (r) { var p = el("p"); p.appendChild(el("b", null, r[0] + ": ")); p.appendChild(D.createTextNode(r[1])); inf.appendChild(p); });
      box.appendChild(inf);
    }
    function focus(key) {
      var c = box.querySelectorAll("[data-c6]"), x = null;
      for (var i = 0; i < c.length; i++) if (c[i].getAttribute("data-c6") === key) x = c[i];
      if (!x) return;
      try { x.focus(); } catch (e) {}
      var n = W.SL185; if (n && typeof n === "object" && n.nav && n.nav.el && n.nav.el.classList) { n.nav.el.classList.remove("ctl185f"); x.classList.add("ctl185f"); n.nav = { root: n.nav.root, el: x }; }
    }
    paint();
    box.c6 = st;
    return box;
  }
  api.preview = function (lcf, me) { return preview(lcf || G.lc, me || G.me); };

  /* ---------------- game.js hooks: roll reveal (fc) and the reroll window (Aw) */
  api.reveal = function (u, tier, id) {
    if (!on() || !u) return;
    try {
      css(); api.stats.reveal++;
      var t = u.querySelector && u.querySelector(".rollTier"); if (!t) return;
      var hi = TIER_ORDER.indexOf(tier) >= TIER_ORDER.indexOf("Legendary");
      t.className += " c6Rev" + (hi ? " c6Hi" : "") + (low() ? " lo" : "");
      t.setAttribute("data-c6tier", tier);
      var row = null; try { var rs = G.lc ? G.lc() : []; for (var i = 0; i < rs.length; i++) if (rs[i].id === id) row = rs[i]; } catch (e) {}
      if (row) t.insertAdjacentElement("afterend", el("div", "c6Odd", tier + " \u00b7 " + pct(+row.pct) + " \u00b7 1 in " + row.oneIn, { "data-c6": "odd" }));
    } catch (e) {}
  };
  api.modal = function (s, n, w) {
    if (!on() || !s || !n) return;
    try {
      css(); api.stats.modal++;
      var v = api.view(n); if (!v) return;
      var line = el("p", "muted c6Wk", weekLine(v), { "data-c6": "wk" });
      var first = s.firstChild && s.firstChild.nextSibling;
      first ? s.insertBefore(line, first.nextSibling) : s.appendChild(line);
      s.appendChild(preview(G.lc, G.me));
    } catch (e) {}
  };
  var cr2st = { tier: null, id: null };
  // create2.js clan tab: preview under the odds (the module hands us its right panel, its h() and its deps)
  api.cr2 = function (right, tab, k) {
    if (!on() || !right || tab !== "clan" || !k) return;
    try {
      api.stats.cr2++;
      if (k.Ae && !G.Ae) G.Ae = k.Ae;
      right.appendChild(preview(function () { return k.lc(); }, k.me, "cr95Pv", cr2st));   // state kept across create2's own odds repaint
    } catch (e) {}
  };

  /* ---------------- Clan page (clan188) Overview card */
  var C2 = W.__SLc2;
  if (C2 && !C2.killed && !C2.__c6) {
    C2.__c6 = true;
    var b0 = C2.build;
    C2.build = function (box, m, s) {
      var r = b0.apply(this, arguments);
      if (!on() || !m || !s || s.tab !== "ov") return r;
      try { card(box); } catch (e) {}
      return r;
    };
  }
  function kv(k, v) { var r = el("div", "c2Kv"); r.appendChild(el("span", null, k)); r.appendChild(el("b", null, v)); return r; }
  function card(box) {
    var p = prof(), v = p && api.view(p); if (!v) return;
    var main = box.querySelector(".c2Main") || box, c = el("div", "c2Card");
    c.appendChild(el("h3", null, "Clan rolls"));
    c.appendChild(kv("Free rolls this week", v.earned + " / " + v.cap));
    v.goals.forEach(function (g) { c.appendChild(kv(g.name, g.got ? "Earned" : g.v + " / " + g.n)); });
    c.appendChild(kv("Chapter rolls", v.chapter + " / 2 (Chapters II and IV)"));
    c.appendChild(kv("Clan Spins", String(v.spins)));
    var b = el("button", "c2Row", null, { type: "button", "data-c2": "c6:roll", title: v.spins > 0 ? "Open the reroll window (uses 1 Clan Spin per roll)" : "No Clan Spins: earn free rolls above, or buy them in the Item Shop" });
    b.appendChild(el("span", "c2Ic", "\ud83c\udfb2")); b.appendChild(el("b", null, "Roll your clan")); b.appendChild(el("em", null, v.spins > 0 ? v.spins + " Clan Spin" + (v.spins === 1 ? "" : "s") : "No Clan Spins"));
    b.addEventListener("click", function () { api.roll(); });
    c.appendChild(b);
    c.appendChild(el("p", "c2Note", "Rerolling changes your clan. Mastery is kept per clan, so coming back keeps its progress."));
    main.appendChild(c); api.stats.card++;
  }
  api.roll = function () {
    if (!on()) return "Not available";
    var p = prof(); if (!p) return "Not available";
    if (spins(p) <= 0) { toast("No Clan Spins left. Earn free rolls from the weekly hunt and boss, or buy them in the Item Shop.", "warn"); return "No Clan Spins"; }
    if (typeof G.Ef !== "function") return "Not available";
    var s = W.SL;
    try { C2 && C2.isOpen && C2.isOpen() && C2.close(); } catch (e) {}
    try { s.menuOpen = true; s.input && (s.input.enabled = false); } catch (e) {}
    // Ef(app, onClose): the game's own reroll window; closing it brings the Clan page back (or hands control back to the game)
    function back() { try { if (!(on() && C2 && C2.open && C2.open({ tab: "ov" }))) { s.menuOpen = false; s.input && (s.input.enabled = true); } } catch (e) {} }
    try { G.Ef(s, back); api.stats.open++; return "open"; } catch (e) { back(); return "Not available"; }
  };
})();
