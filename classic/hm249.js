/* hm249.js — SL2 in-game menu on M (m249 = m248 + hm249). DORMANT IN V1: "these is for SL2 so this is hidden till we drop SL2" (Ricky).
   Ricky: "figure everything out and route everything make sure it's compatible for people with a mouse and without one".
   Same gate as qj182 / ctl185 / clan188: on only when localStorage.slQJ === "1", the owner bypass (window.__slOwnerPass === 1)
   or the SL2 launch flag (window.__SL2live === true). Kill switch slQJ = "0" (or "off"): nothing but a dead SL249 stub is defined.
   Off (the V1 default): __SL249key answers false, so game.js onKey runs the m248 path (M = world map). No DOM, no listeners,
   no timers, no storage.
   On: M (the "map" action, only when it is pressed on the M key itself) toggles the menu. A player who moved "map" to another
   key keeps that key as the world map; M then only opens this menu if M is still bound to map. Inside the Colossus, the deck map
   keeps M (colossus.js captures it first). Tab stays the Shinobi Menu (DESIGN section 9 decision 4 is still Ricky's call).
   Every entry opens a screen that already exists in m248; nothing is duplicated. Mail has no screen yet: its tile says so and
   opens nothing. Each route closes this menu first, then calls the real screen the same way the game does.
   While open (only then): one #hm249 element with a style tag, one click listener on it, one keydown capture listener on window.
   Keyboard: Tab / Shift+Tab cycle (focus trap), arrows or WASD move in the grid, Home / End, Enter or Space open, Esc,
   Backspace or M close. Mouse / touch: the Shinobi Menu (HUD menu button) has an "SL2 Menu (M)" button; click a tile, the X,
   or outside the window. Visible focus ring on every control, no hover-only
   controls. No timers, no rAF, no observers, no localStorage. The last used tile is remembered in memory for the session. */
(function () {
  "use strict";
  var W = window, D = document;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  var flag = ls("slQJ");
  if (flag === "0" || flag === "off") { W.SL249 = { on: function () { return false; }, killed: true }; return; }
  function on() { return flag === "1" || W.__slOwnerPass === 1 || W.__SL2live === true; }

  function S() { return W.SL; }
  function om(tab) { var s = S(); if (!s || !s.openMenu) return false; s.openMenu(tab); return true; }
  function q182() { return W.SL182 && W.SL182.on && W.SL182.on() && typeof W.SL182open === "function"; }

  /* id, label, what it opens (shown on the tile), icon path (24px line icon), route. A route returns the name of what it
     opened, or null when nothing could be opened. */
  var ENTRIES = [
    ["character", "Character", "Character sheet", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6",
      function () { return om("stats") ? "openMenu:stats" : null; }],
    ["inventory", "Inventory", "Bag and gear", "M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2",
      function () { return om("inventory") ? "openMenu:inventory" : null; }],
    ["abilities", "Abilities", "Jutsu", "M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z",
      function () { return om("jutsu") ? "openMenu:jutsu" : null; }],
    ["quests", "Quests", "Quest Journal (J)", "M7 3h10v18l-5-3-5 3zM10 8h4M10 12h4",
      function () { if (q182()) { W.SL182open(true); return "SL182open"; } return om("missions") ? "openMenu:missions" : null; }],
    ["clan", "Clan", "Clan page", "M12 3l8 4v5c0 5-4 8-8 9-4-1-8-4-8-9V7z",
      function () {
        var c = W.SLc2, s = S();
        if (c && c.on && c.on() && c.open && s && s.profile && s.profile.clan && c.open({ from: "menu" })) return "SLc2.open";
        return om("clan") ? "openMenu:clan" : null;
      }],
    ["stats", "Stats", "Skill Tree", "M5 20V10M12 20V4M19 20v-7",
      function () { var k = W.SLSkills; if (k && k.open) { k.open(); return "SLSkills.open"; } return om("stats") ? "openMenu:stats" : null; }],
    ["combat", "Combat", "Weapon Arts", "M5 19L19 5M15 5h4v4M5 15l4 4M3 21l3-3",
      function () { var m = W.SLWM; if (m && m.open) { m.open(); return "SLWM.open"; } return om("tourney") ? "openMenu:tourney" : null; }],
    ["map", "World Map", "World map", "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",
      function () { return om("map") ? "openMenu:map" : null; }],
    ["shop", "Shop", "Item Shop", "M4 9h16l-1 11H5zM4 9l2-5h12l2 5M9 13h6",
      function () { var h = W.SLShop; if (h && h.openShop) { h.openShop("featured"); return "SLShop.openShop"; } return null; }],
    ["social", "Social", "Multiplayer (Shinobi Menu)", "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6M2 20c1-3 3-5 6-5s5 2 6 5M16 15c3 0 5 2 6 5",
      function () { return om("menu") ? "openMenu:menu" : null; }],
    ["achievements", "Achievements", "Awards", "M8 4h8v5a4 4 0 0 1-8 0zM12 13v4M8 21h8M16 6h3a3 3 0 0 1-3 4M8 6H5a3 3 0 0 0 3 4",
      function () { return om("achievements") ? "openMenu:achievements" : null; }],
    ["journal", "Journal", "Story archive", "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11",
      function () {
        var b = D.getElementById("slStBtn"); if (b && b.click) { b.click(); return "story:slStBtn"; }
        if (q182()) { W.SL182open(true); return "SL182open"; }
        return om("missions") ? "openMenu:missions" : null;
      }],
    ["mail", "Mail", "Not built yet", "M3 6h18v12H3zM3 7l9 6 9-6", null],
    ["settings", "Settings", "Settings", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2",
      function () { return om("settings") ? "openMenu:settings" : null; }]
  ];
  var MISSING = { mail: "Mail isn't built yet: it needs the SL2 server inbox." };

  var api = W.SL249 = {
    on: on, killed: false, ver: "hm249",
    entries: ENTRIES.map(function (x) { return { id: x[0], label: x[1], target: x[2], missing: !x[4] }; }),
    stats: { open: 0, close: 0, route: 0, missing: 0 }, last: null,
    refresh: function () { flag = ls("slQJ"); }
  };

  var root = null, win = null, msg = null, tiles = [], idx = 0, lastIdx = 0, owns0 = null;
  var CSS = "#hm249{position:fixed;inset:0;z-index:9500;display:flex;align-items:center;justify-content:center;background:rgba(5,7,13,.55);" +
    "font-family:'Roboto Condensed','Arial Narrow',Arial,sans-serif;color:#eef3ff;--ink:#05070d;--panel:rgba(10,16,30,.86);--line:rgba(120,170,255,.22);" +
    "--blue:#4a8dff;--blue-hi:#8fc0ff;--white:#eef3ff;--muted:#9fb0cc}" +
    "#hm249 .hmWin{width:min(980px,94vw);max-height:92vh;overflow:auto;background:var(--panel);border:1px solid var(--line);border-radius:6px;" +
    "box-shadow:0 18px 60px rgba(0,0,0,.55);padding:14px 16px;animation:hm249in 140ms ease-out}" +
    "@keyframes hm249in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}" +
    "@media (prefers-reduced-motion:reduce){#hm249 .hmWin{animation:none}}" +
    "#hm249 .hmTop{display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--line);padding-bottom:10px;margin-bottom:12px}" +
    "#hm249 .hmLogo{font-weight:700;letter-spacing:.12em;text-transform:uppercase;font-size:15px;color:var(--white)}#hm249 .hmLogo b{color:var(--blue-hi)}" +
    "#hm249 .hmHint{margin-left:auto;color:var(--muted);font-size:12px}" +
    "#hm249 .hmX{width:36px;height:36px;border-radius:6px;border:1px solid var(--line);background:transparent;color:var(--white);font-size:18px;cursor:pointer}" +
    "#hm249 .hmBody{display:grid;grid-template-columns:240px 1fr;gap:14px}" +
    "#hm249 .hmCard{border:1px solid var(--line);border-radius:6px;padding:12px;background:rgba(5,7,13,.5)}" +
    "#hm249 .hmName{font-size:20px;font-weight:700;letter-spacing:.04em}#hm249 .hmLv{color:var(--blue-hi);font-size:13px;margin:2px 0 8px}" +
    "#hm249 dl{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;margin:0;font-size:13px}#hm249 dt{color:var(--muted)}#hm249 dd{margin:0;text-align:right}" +
    "#hm249 .hmST{margin-top:10px;padding:6px 8px;border-radius:6px;border:1px solid var(--line);text-align:center;font-weight:700;color:var(--blue-hi)}" +
    "#hm249 .hmGrid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;align-content:start}" +
    "#hm249 .hmT{display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-height:72px;padding:10px;border-radius:6px;" +
    "border:1px solid var(--line);background:rgba(10,16,30,.7);color:var(--white);text-align:left;cursor:pointer;font:inherit;transition:border-color 120ms,background 120ms}" +
    "#hm249 .hmT svg{width:24px;height:24px;fill:none;stroke:var(--blue-hi);stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}" +
    "#hm249 .hmT .hmL{font-size:15px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}#hm249 .hmT .hmS{font-size:12px;color:var(--muted)}" +
    "#hm249 .hmT[aria-disabled=true]{opacity:.55;cursor:default}#hm249 .hmT[aria-disabled=true] svg{stroke:var(--muted)}" +
    "#hm249 .hmT:hover{border-color:var(--blue)}" +
    "#hm249 button:focus{outline:none}#hm249 button:focus-visible,#hm249 button.hmF{outline:3px solid var(--blue);outline-offset:2px;box-shadow:0 0 0 5px rgba(74,141,255,.25)}" +
    "#hm249 .hmMsg{min-height:18px;margin-top:10px;font-size:13px;color:var(--blue-hi)}" +
    "@media (max-width:999px){#hm249 .hmGrid{grid-template-columns:repeat(3,1fr)}}" +
    "@media (max-width:719px){#hm249 .hmBody{grid-template-columns:1fr}#hm249 .hmGrid{grid-template-columns:repeat(2,1fr)}#hm249 .hmWin{width:100vw;max-height:100vh;border-radius:0}#hm249 .hmHint{display:none}#hm249 .hmT{min-height:56px}}";
  function cols() { var w = +W.innerWidth || 1280; return w < 720 ? 2 : w < 1000 ? 3 : 4; }

  function el(tag, cls, txt, attrs) {
    var e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt;
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function icon(d) {
    var NS = "http://www.w3.org/2000/svg", s, p;
    try { s = D.createElementNS(NS, "svg"); p = D.createElementNS(NS, "path"); } catch (e) { s = null; }
    if (!s || !p || !s.setAttribute) return el("span", "hmI");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", d); s.appendChild(p); return s;
  }
  function cap(v) { v = v == null ? "" : String(v); return v ? v.charAt(0).toUpperCase() + v.slice(1).replace(/_/g, " ") : ""; }
  function card() {
    var s = S(), p = (s && s.profile) || {}, rank = "", tok = "\u2014";
    try { var x = W.__SL2ex2; rank = x && x.rankName ? x.rankName(p) : (p.rankOverride || ""); } catch (e) { rank = p.rankOverride || ""; }
    try { var v = W.SLEco && W.SLEco.S && W.SLEco.S.view; if (v && typeof v.bal === "number") tok = v.bal.toLocaleString("en-US") + " ST"; } catch (e) {}
    var c = el("section", "hmCard", null, { "aria-label": "Player" });
    c.appendChild(el("div", "hmName", p.name || "Shinobi"));
    c.appendChild(el("div", "hmLv", "Level " + (p.level || 1)));
    var dl = el("dl"), rows = [["Rank", rank || "\u2014"], ["Village", cap(p.village) || "\u2014"], ["Clan", cap(p.clan) || "\u2014"], ["Title", p.title || "None"]];
    for (var i = 0; i < rows.length; i++) { dl.appendChild(el("dt", null, rows[i][0])); dl.appendChild(el("dd", null, rows[i][1], { "data-hm249": "f-" + rows[i][0].toLowerCase() })); }
    c.appendChild(dl);
    c.appendChild(el("div", "hmST", tok, { "data-hm249": "f-tokens", "aria-label": "Shinobi Tokens " + tok }));
    return c;
  }

  function focusAt(i) {
    if (!tiles.length) return;
    i = (i + tiles.length) % tiles.length;
    var o = tiles[idx]; o && o.classList.remove("hmF");
    idx = i; var t = tiles[i]; t.classList.add("hmF");
    for (var k = 0; k < tiles.length; k++) tiles[k].setAttribute("tabindex", k === i ? "0" : "-1");
    try { t.focus && t.focus(); } catch (e) {}
    try { t.scrollIntoView && t.scrollIntoView({ block: "nearest" }); } catch (e) {}
  }
  function say(t) { if (msg) msg.textContent = t; }

  function activate(i) {
    var t = tiles[i]; if (!t) return;
    var id = t.getAttribute("data-hm249");
    if (id === "close") { close(); return; }
    if (MISSING[id]) { api.stats.missing++; api.last = { id: id, via: null }; lastIdx = i; say(MISSING[id]); return; }
    lastIdx = i; route(id);
  }
  function route(id) {
    var e = null; for (var i = 0; i < ENTRIES.length; i++) if (ENTRIES[i][0] === id) e = ENTRIES[i];
    if (!e) return null;
    if (!e[4]) { api.stats.missing++; api.last = { id: id, via: null }; return null; }
    close();
    var via = null; try { via = e[4](); } catch (er) { via = null; }
    api.stats.route++; api.last = { id: id, via: via };
    return via;
  }

  function typing(e) { var t = e.target, g = t && t.tagName || ""; return g === "INPUT" || g === "TEXTAREA" || g === "SELECT" || !!(t && t.isContentEditable); }
  var DIR = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
  var VERT = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 };
  function onKey(e) {
    if (!root || typing(e)) return;
    var c = e.code, s = S(), I = s && s.input;
    /* another screen key (I, C) while open: hand over to it */
    var a = I && I.actionForCode && !e.shiftKey ? I.actionForCode(c) : null;
    if ((a === "inventory" || a === "stats") && c !== "KeyM") { close(); return; }
    e.preventDefault && e.preventDefault(); e.stopImmediatePropagation && e.stopImmediatePropagation();
    if (e.repeat && !(DIR[c] || VERT[c])) return;
    var n = tiles.length - 1;   /* grid tiles; the last entry in tiles is the X */
    var inGrid = idx < n;
    if (c === "Escape" || c === "Backspace" || c === "KeyM") { close(); return; }
    if (c === "Tab") { focusAt(idx + (e.shiftKey ? -1 : 1)); return; }
    if (c === "Home") { focusAt(0); return; }
    if (c === "End") { focusAt(n - 1); return; }
    if (DIR[c]) { if (!inGrid) { focusAt(DIR[c] < 0 ? n - 1 : 0); return; } focusAt(((idx + DIR[c]) % n + n) % n); return; }
    if (VERT[c]) {
      if (!inGrid) { focusAt(VERT[c] > 0 ? 0 : n - 1); return; }
      var k = cols(), j = idx + VERT[c] * k;
      if (j < 0) { focusAt(n); return; }                       /* up from the top row: the X */
      if (j >= n) { var col = idx % k; j = col; }              /* down from the bottom row: wrap to the top of the column */
      focusAt(j); return;
    }
    if (c === "Enter" || c === "NumpadEnter" || c === "Space") { activate(idx); return; }
  }
  function onClick(e) {
    var t = e.target;
    while (t && t !== root && !(t.getAttribute && t.getAttribute("data-hm249") && t.tagName === "BUTTON")) t = t.parentNode;
    if (t && t !== root) { var i = tiles.indexOf(t); if (i >= 0) { focusAt(i); activate(i); } return; }
    if (e.target === root) close();   /* click outside the window */
  }

  function open() {
    if (root || !on()) return false;
    var s = S(); if (!s || !s.playing) return false;
    if (s.menuOpen && s.closeMenu) { try { s.closeMenu(); } catch (e) {} }
    var css = el("style", null, CSS, { id: "hm249Css" }); D.head.appendChild(css);
    root = el("div", "sl2ui hm249", null, { id: "hm249", role: "dialog", "aria-modal": "true", "aria-label": "Shinobi Legacy II menu" });
    win = el("div", "hmWin"); root.appendChild(win);
    var top = el("header", "hmTop");
    var logo = el("div", "hmLogo"); logo.appendChild(D.createTextNode("Shinobi Legacy ")); logo.appendChild(el("b", null, "II"));
    top.appendChild(logo);
    top.appendChild(el("div", "hmHint", "Arrows or Tab move \u00b7 Enter opens \u00b7 Esc or M closes"));
    var x = el("button", "hmX", "\u2715", { type: "button", "data-hm249": "close", "aria-label": "Close menu", tabindex: "-1" });
    top.appendChild(x); win.appendChild(top);
    var body = el("div", "hmBody"); body.appendChild(card());
    var grid = el("nav", "hmGrid", null, { "aria-label": "Menu pages" }); tiles = [];
    for (var i = 0; i < ENTRIES.length; i++) {
      var en = ENTRIES[i], miss = !en[4];
      var b = el("button", "hmT", null, { type: "button", "data-hm249": en[0], tabindex: "-1",
        "aria-label": en[1] + (miss ? ": not built yet" : ": opens " + en[2]) });
      if (miss) b.setAttribute("aria-disabled", "true");
      b.appendChild(icon(en[3])); b.appendChild(el("span", "hmL", en[1])); b.appendChild(el("span", "hmS", en[2]));
      grid.appendChild(b); tiles.push(b);
    }
    tiles.push(x);
    body.appendChild(grid); win.appendChild(body);
    msg = el("div", "hmMsg", "", { role: "status", "aria-live": "polite" }); win.appendChild(msg);
    root.addEventListener("click", onClick);
    W.addEventListener("keydown", onKey, true);
    /* ctl185's menu ring (window capture, installed earlier) would grab the arrows first: it asks __SL186owns, so while this
       menu is up the answer for #hm249 is "ours". The previous hook comes back on close. */
    owns0 = W.__SL186owns; var prev = owns0;
    W.__SL186owns = function (r, ev) { if (r && r.id === "hm249") return true; return prev ? prev(r, ev) : false; };
    (D.getElementById("ui") || D.body).appendChild(root);
    try { s.menuOpen = true; s.input.enabled = false; s.input.releaseLock && s.input.releaseLock(); } catch (e) {}
    idx = 0; focusAt(lastIdx);
    api.stats.open++;
    return true;
  }
  function close() {
    if (!root) return false;
    W.removeEventListener("keydown", onKey, true);
    root.removeEventListener("click", onClick);
    W.__SL186owns = owns0; owns0 = null;
    root.parentNode && root.parentNode.removeChild(root);
    var c = D.getElementById("hm249Css"); c && c.parentNode && c.parentNode.removeChild(c);
    root = win = msg = null; tiles = [];
    var s = S(); try { s.menuOpen = false; s.input.enabled = true; } catch (e) {}
    api.stats.close++;
    return true;
  }
  api.open = open; api.close = close; api.route = route;
  api.toggle = function () { return root ? (close(), false) : open(); };
  api.isOpen = function () { return !!root; };
  api.focused = function () { var t = tiles[idx]; return t ? t.getAttribute("data-hm249") : null; };

  /* Mouse / touch way in: the Shinobi Menu (HUD menu button or Tab) gets an "SL2 Menu" button, through ctl186's System-area
     hook that game.js already calls (same wrap as clan188). Off: passes straight through, nothing added. */
  var m186 = W.__SL186menu;
  if (typeof m186 === "function") W.__SL186menu = function (mk, h) {
    var r = m186.apply(this, arguments);
    if (!on() || typeof mk !== "function" || typeof h !== "function") return r;
    var b = mk("\u2630", "SL2 Menu (M)", function () { var s = S(); try { s && s.menuOpen && s.closeMenu && s.closeMenu(); } catch (e) {} open(); });
    return (r || []).concat([h("div", { class: "gm2Sec", "data-hm249": "menu" }, h("div", { class: "gm2SecT" }, "Shinobi Legacy II"), h("div", { class: "gm2Icons" }, b))]);
  };

  /* game.js onKey asks this for every resolved action, before ctl185. true = handled here. */
  W.__SL249key = function (a, e, down, I) {
    if (a !== "map" || !e || e.code !== "KeyM" || !on()) return false;
    var s = S(); if (!s || !s.playing || (I && I.capture)) return false;
    e.preventDefault && e.preventDefault();
    if (down && !e.repeat) api.toggle();
    return true;
  };
})();
