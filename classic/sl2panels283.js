/* sl2panels283.js (m283, build 1270) - SL2 rebuild of five Shinobi Menu panels: Activities, Academy, Transform, Legend,
   Multiplayer. Loaded last in <body>, after sl2fix282.js. Plain ES5 (var/function, no ?., no arrows, no template strings),
   2D DOM only: no 3D objects, no draws, no tris, no new server calls, no form/input/select/textarea tags.

   How it hooks in: game.js (anchor P1) asks window.__SL283tile(label, ui, body, tab, original) before a Shinobi Menu tile
   runs its own action. In SL2 mode this file answers true for the five tiles and draws its own panel into the menu body;
   everywhere else (public / SL1 / killed) it answers false and the tile does exactly what build 1269 did.

   Kill switch: localStorage.slM283 = "0" (or "off")  -> every tile opens its SL1 screen again (build 1269 behaviour).
   Per panel:   localStorage.slM283x = "act,acad,trans,legend,multi" (any subset) -> just those panels go back to SL1.
   Auto-off:    3 caught errors -> everything here switches itself off, removes its CSS and returns to the menu home.
   Every SL2 panel also has a "Classic screen" button at the bottom that opens the old SL1 screen. */
(function () {
  "use strict";
  var W = window, D = W.document, VERSION = "m283";
  if (W.SL283 && W.SL283.VERSION) return;
  function ls(k) { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } }
  var K0 = ls("slM283");
  if (K0 === "0" || K0 === "off" || W.__slM283 === false) { W.SL283 = { VERSION: VERSION, killed: true, on: function () { return false; } }; return; }
  var OFFX = String(ls("slM283x") || "");
  var S = { off: false, errs: 0, last: "", opens: 0, acts: 0, cur: null };

  /* tile label -> panel id. "Legacy" is the label legacy.js gives the Legend tile when the Legacy system is on. */
  var TILES = { "Activities": "act", "Academy": "acad", "Transform": "trans", "Legend": "legend", "Legacy": "legend", "Multiplayer": "multi" };

  function fail(where, e) {
    S.errs++; S.last = where + ": " + (e && e.message || e);
    try { W.console && W.console.warn("[m283]", S.last); } catch (x) {}
    if (S.errs >= 3) off();
  }
  function guard(where, f, dflt) { try { return f(); } catch (e) { fail(where, e); return dflt; } }
  function owner() {
    if (W.__slOwnerPass === 1 || W.__slOwnerPass === true) return true;
    try { var a = W.SLOwnerAuth; if (a && typeof a.unlocked === "function" && a.unlocked() === true) return true; } catch (e) {}
    return ls("slSL2m2Owner") === "1";
  }
  function sl2() { return !S.off && (W.__SL2live === true || owner()); }
  function panelOn(id) { return !S.off && OFFX.indexOf(id) < 0; }

  /* ------------------------------------------------------------ small helpers */
  function el(tag, attrs) {
    var e = D.createElement(tag), k, i, c;
    attrs = attrs || {};
    for (k in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, k) || attrs[k] == null) continue;
      if (k === "class") e.className = attrs[k];
      else if (k === "onclick") e.onclick = attrs[k];
      else if (k === "style") { for (var s in attrs[k]) e.style[s] = attrs[k][s]; }
      else e.setAttribute(k, attrs[k]);
    }
    for (i = 2; i < arguments.length; i++) {
      c = arguments[i];
      if (c == null || c === false) continue;
      if (Object.prototype.toString.call(c) === "[object Array]") { for (var j = 0; j < c.length; j++) if (c[j] != null && c[j] !== false) e.appendChild(typeof c[j] === "object" ? c[j] : D.createTextNode(String(c[j]))); continue; }
      e.appendChild(typeof c === "object" ? c : D.createTextNode(String(c)));
    }
    return e;
  }
  function clear(e) { while (e && e.firstChild) e.removeChild(e.firstChild); }
  function SLo() { return W.SL || null; }
  function prof(ui) { return (ui && ui.profile) || (W.SL && W.SL.profile) || null; }
  function game(ui) { return (ui && ui.game) || (W.SL && W.SL.game) || null; }
  function cctx() { try { return W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { return null; } }
  function toast(text, kind) { try { var c = cctx(); if (c && c.bus) c.bus.emit("toast", { text: text, kind: kind || "good" }); } catch (e) {} }
  function sfx() { try { var c = cctx(); if (c && c.sfx && c.sfx.ui) c.sfx.ui(); } catch (e) {} }
  function save(ui) { try { if (ui && typeof ui.autosave === "function") ui.autosave(); } catch (e) {} }
  function pos(ui) { var g = game(ui), p = g && g.player && g.player.pos; return p && typeof p.x === "number" ? p : null; }
  function dist(ui, x, z) { var p = pos(ui); if (!p) return -1; var dx = x - p.x, dz = z - p.z; return Math.sqrt(dx * dx + dz * dz); }
  function fmtD(d) { if (d < 0) return ""; return d < 1000 ? Math.round(d / 10) * 10 + " m" : (d / 1000).toFixed(1) + " km"; }
  function num(v) { v = +v; return isFinite(v) ? v : 0; }
  function cap(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); }
  function closeMenu() { if (S.cur) leave(S.cur); try { var s = SLo(); if (s && typeof s.closeMenu === "function") s.closeMenu(); } catch (e) {} }
  function later(f, ms) { try { W.setTimeout(f, ms || 0); } catch (e) { f(); } }

  /* waypoint: the game's own map marker (profile.ow.wp, the same one the world map click sets) */
  function mark(ui, x, z, name) {
    var p = prof(ui); if (!p) return false;
    p.ow = p.ow && typeof p.ow === "object" ? p.ow : { v: 1 };
    p.ow.wp = [Math.round(x), Math.round(z)]; p.ow.wpId = null;
    toast("\ud83d\udccd " + name + " is marked on your map");
    save(ui); return true;
  }
  function travel(ui, wgId, name) {
    var w = W.SL280; if (!w || typeof w.travel !== "function") { toast("Waygates aren't available right now", "warn"); return false; }
    closeMenu();
    later(function () { guard("travel", function () { if (w.travel(wgId) === true) S.acts++; }); }, 60);
    return true;
  }
  function list(f, d) { try { var v = f(); return v && v.length != null ? v : d || []; } catch (e) { return d || []; } }

  /* ------------------------------------------------------------ data from the SL2 world and systems */
  function vills() { var w = W.SL280; return list(function () { return w && w.vills ? w.vills() : []; }); }
  function wgs() { var w = W.SL280; return list(function () { return w && w.wgs ? w.wgs() : []; }); }
  function pois() { var w = W.SL280; return list(function () { return w && w.pois ? w.pois() : []; }); }
  function regs() { var w = W.SL280; return list(function () { return w && w.regs ? w.regs() : []; }); }
  function unlocked() { var w = W.SL280; return list(function () { return w && w.unlocked ? w.unlocked() : ["firstlight"]; }, ["firstlight"]); }
  function regName(id) { var r = regs(); for (var i = 0; i < r.length; i++) if (r[i].id === id) return r[i].name; return cap(id); }
  function mainVills() { var v = vills(), o = []; for (var i = 0; i < v.length; i++) if (!v[i].hamlet) o.push(v[i]); return o; }
  function wgById(id) { var g = wgs(); for (var i = 0; i < g.length; i++) if (g[i].id === id) return g[i]; return null; }
  function zone(ui) { try { var p = pos(ui); return p && typeof W.__SL280zone === "function" ? String(W.__SL280zone(p.x, p.z) || "") : ""; } catch (e) { return ""; } }
  /* Training Hall (dojo) and Mission House names per village style, as sl2town281.js names them (RNAME, ROLES order 7 and 8) */
  var CIVIC = { town: ["Lightwarden Dojo", "Firstlight Mission House"], timber: ["Kindlehollow Dojo", "Timberline Mission Lodge"],
    stilt: ["Wavecrest Dojo", "Harbor Mission House"], snow: ["Skyforge Dojo", "Summit Mission Hall"], iron: ["Anvilrest Dojo", "Foundry Mission House"],
    dome: ["Glasswind Dojo", "Caravan Mission House"], shanty: ["Scrapgulch Dojo", "Bounty Board House"], hamlet: ["Founders' Dojo", "Founders' Mission House"],
    fortress: ["Ashmaw Dojo", "Citadel Mission Hall"], camp: ["Riftmouth Dojo", "Expedition Mission House"], arena: ["Proving Dojo", "Trial Mission House"] };
  function civic(v, i) { var a = CIVIC[v.sty]; return a ? a[i] : v.name + (i ? " Mission House" : " Training Hall"); }

  function cfg() { return W.SL2CFG || null; }
  function statKeys() { var c = cfg(); return c && c.keys ? c.keys : ["n", "t", "g", "k", "c", "h"]; }
  function statName(k) { var c = cfg(); return c && c.names && c.names[k] ? c.names[k] : ({ n: "Arts", t: "Strength", g: "Mirage", k: "Blade", c: "Chakra", h: "Health" })[k] || k; }
  function st2(ui) { var s = W.SL255 || W.SL252; try { return s && typeof s.st2 === "function" ? s.st2(prof(ui)) : (prof(ui) && prof(ui).st2) || null; } catch (e) { return null; } }
  function rankTitle(lv) {
    var c = cfg(), t = c && c.titles ? c.titles : [[1, "Academy Student"], [51, "Genin"], [151, "Chunin"], [301, "Special Jonin"], [451, "Jonin"], [601, "Elite Jonin"], [751, "Sovereign Class"], [901, "Legendary Shinobi"], [1000, "Shinobi Legend"]];
    var cur = t[0], next = null; for (var i = 0; i < t.length; i++) { if (lv >= t[i][0]) cur = t[i]; else { next = t[i]; break; } }
    return { name: cur[1], at: cur[0], next: next, all: t };
  }
  function msOf(v) {
    var c = cfg(), m = c && c.milestones ? c.milestones : [10, 25, 50, 75, 100, 150, 200, 250], n = c && c.msNames ? c.msNames : [];
    var got = -1; for (var i = 0; i < m.length; i++) if (v >= m[i]) got = i;
    return { name: got >= 0 ? (n[got] || "Tier " + (got + 1)) : "Untrained", next: got + 1 < m.length ? m[got + 1] : null, nextName: n[got + 1] || "", tier: got + 1, tiers: m.length };
  }
  function actState(p, id) { var q = W.SL248; try { return q && q.stateOf ? q.stateOf(p, id) : null; } catch (e) { return null; } }
  function acts() { var q = W.SL248; return q && q.ACTS ? q.ACTS : []; }
  function journal() { closeMenu(); later(function () { guard("journal", function () { if (typeof W.SL182open === "function") W.SL182open(true); else toast("The Quest Journal is still loading", "warn"); }); }, 40); }

  /* ------------------------------------------------------------ CSS (scoped to .s283) */
  var CSS = ".s283{flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;padding:10px 12px 70px;color:#d6ecff}" +
    ".s283Top{display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap}" +
    ".s283Top h3{margin:0;font-size:1.05rem;color:#e9f4ff;flex:1;min-width:140px}.s283Top small{display:block;color:#8cc8ff;font-weight:600;font-size:.74rem}" +
    ".s283Btn{min-height:40px;min-width:40px;padding:8px 12px;border-radius:10px;border:1px solid rgba(105,180,255,.28);background:rgba(16,30,54,.9);color:#d6ecff;font-weight:800;font-size:.8rem;cursor:pointer;touch-action:manipulation}" +
    ".s283Btn:hover,.s283Btn:focus-visible{border-color:#4db5ff;box-shadow:0 0 12px rgba(70,160,255,.3);outline:none}" +
    ".s283Btn.pri{background:linear-gradient(180deg,#2a6fc0,#1b4c8a);border-color:#4db5ff;color:#fff}.s283Btn[disabled]{opacity:.45;cursor:default}" +
    ".s283Tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.s283Tab{min-height:38px;padding:7px 12px;border-radius:999px;border:1px solid rgba(105,180,255,.2);background:rgba(13,24,44,.8);color:#9fcfff;font-weight:800;font-size:.76rem;cursor:pointer}" +
    ".s283Tab.on{background:#1d4f8f;color:#fff;border-color:#4db5ff}.s283Tab:focus-visible{outline:2px solid #4db5ff}" +
    ".s283Grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}" +
    ".s283Card{background:rgba(13,24,44,.78);border:1px solid rgba(105,180,255,.18);border-radius:12px;padding:12px 13px;display:flex;flex-direction:column;gap:6px}" +
    ".s283Card.lock{opacity:.6}.s283Card.done{border-color:rgba(120,220,140,.35)}.s283Card b{color:#eef7ff}.s283Card p{margin:0;color:#a9c6e6;font-size:.8rem;line-height:1.35}" +
    ".s283Row{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:auto}.s283Meta{font-size:.72rem;color:#8cc8ff;font-weight:700;letter-spacing:.03em}" +
    ".s283Tag{display:inline-block;padding:2px 8px;border-radius:999px;font-size:.68rem;font-weight:900;background:rgba(77,181,255,.15);color:#8fd0ff;margin-right:4px}" +
    ".s283Tag.g{background:rgba(110,220,140,.16);color:#9be8a8}.s283Tag.w{background:rgba(255,200,80,.16);color:#ffd27a}.s283Tag.r{background:rgba(255,100,110,.15);color:#ff9aa4}" +
    ".s283Sec{font-size:.74rem;letter-spacing:.1em;text-transform:uppercase;color:#8cc8ff;margin:14px 0 8px;padding-bottom:6px;border-bottom:1px solid rgba(105,180,255,.12)}" +
    ".s283Bar{height:7px;border-radius:6px;background:rgba(255,255,255,.08);overflow:hidden}.s283Bar i{display:block;height:100%;background:linear-gradient(90deg,#4db5ff,#9be8ff)}" +
    ".s283Hero{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.s283Big{font-size:1.4rem;font-weight:900;color:#fff}" +
    ".s283Foot{margin-top:18px;display:flex;gap:8px;flex-wrap:wrap;opacity:.85}" +
    "@media (max-width:560px){.s283{padding:8px 8px 80px}.s283Grid{grid-template-columns:1fr}.s283Top h3{font-size:.98rem}}" +
    "@media (prefers-reduced-motion:reduce){.s283Btn{transition:none}}";
  var styleEl = null;
  function css() {
    if (styleEl || !D || !D.createElement) return;
    try { styleEl = D.createElement("style"); styleEl.id = "sl283css"; styleEl.textContent = CSS; (D.head || D.documentElement).appendChild(styleEl); } catch (e) { fail("css", e); }
  }

  /* ------------------------------------------------------------ panel shell */
  function btn(label, f, cls, extra) {
    var b = el("button", { "class": "s283Btn" + (cls ? " " + cls : ""), type: "button" }, label);
    if (extra) for (var k in extra) b.setAttribute(k, extra[k]);
    b.onclick = function (ev) { try { if (ev && ev.stopPropagation) ev.stopPropagation(); } catch (x) {} sfx(); S.acts++; guard("act:" + label, f); };
    return b;
  }
  function card(title, body, meta, cls) {
    return el("div", { "class": "s283Card" + (cls ? " " + cls : "") }, meta ? el("div", { "class": "s283Meta" }, meta) : null, el("b", {}, title), body);
  }
  function bar(v, max) { var p = max > 0 ? Math.max(0, Math.min(100, v / max * 100)) : 0; return el("div", { "class": "s283Bar", role: "progressbar", "aria-valuenow": String(Math.round(p)), "aria-valuemin": "0", "aria-valuemax": "100" }, el("i", { style: { width: p + "%" } })); }
  function tag(t, c) { return el("span", { "class": "s283Tag" + (c ? " " + c : "") }, t); }
  function sec(t) { return el("div", { "class": "s283Sec" }, t); }

  var TITLES = { act: ["\u26e9 Activities", "What to do next in the SL2 world"], acad: ["\ud83c\udf93 Firstlight Academy", "Lessons, dojos and your training"],
    trans: ["\ud83e\udd8a Transform", "Your forms, eyes and power-ups"], legend: ["\u2b50 Legend", "Your rise, titles and awards"], multi: ["\ud83c\udf10 Multiplayer", "Players, party and duels"] };
  var RENDER = {};

  /* open(id): draws panel id into the menu body. ctx = { ui, body, tab, orig, sub, added } */
  function open(id, ui, body, tab, orig) {
    css();
    var had = S.cur && S.cur.body === body ? S.cur.had : !!(body.classList && body.classList.contains("gm2Phase"));
    var ctx = { id: id, ui: ui, body: body, tab: tab, orig: orig, sub: null, had: had };
    S.cur = ctx; S.opens++;
    if (body.classList) { body.classList.add("gm2Phase"); body.classList.add("sl283On"); }
    draw(ctx);
    return true;
  }
  function leave(ctx) {
    if (!ctx) return;
    try { if (ctx.body.classList) { ctx.body.classList.remove("sl283On"); if (!ctx.had) ctx.body.classList.remove("gm2Phase"); } } catch (e) {}
    if (S.cur === ctx) S.cur = null;
  }
  function back(ctx) { leave(ctx); try { if (typeof ctx.tab === "function") ctx.tab("menu"); } catch (e) { fail("back", e); } }
  function go(ctx, k) { leave(ctx); ctx.tab(k); }
  function classic(ctx) { leave(ctx); try { clear(ctx.body); if (typeof ctx.orig === "function") ctx.orig(); } catch (e) { fail("classic", e); } }
  function draw(ctx) {
    var body = ctx.body, t = TITLES[ctx.id] || [ctx.id, ""];
    clear(body);
    var wrap = el("div", { "class": "s283", "data-s283": ctx.id, role: "region", "aria-label": t[0] });
    var bk = btn("\u2190 Menu", function () { back(ctx); }, "", { "aria-label": "Back to the Shinobi Menu", "data-s283b": "back" });
    wrap.appendChild(el("div", { "class": "s283Top" }, bk, el("h3", {}, t[0], el("small", {}, t[1]))));
    try { RENDER[ctx.id](ctx, wrap); }
    catch (e) { fail("render:" + ctx.id, e); wrap.appendChild(el("p", { "class": "muted" }, "This panel hit a problem. The classic screen still works below.")); }
    var foot = el("div", { "class": "s283Foot" }, btn("Classic screen", function () { classic(ctx); }, "", { "data-s283b": "classic", title: "Open the older Shinobi Legacy screen" }));
    wrap.appendChild(foot);
    wrap.addEventListener && wrap.addEventListener("keydown", function (ev) {
      var k = ev && (ev.key || ev.code); if (k !== "Backspace") return;
      var tg = ev.target; if (tg && tg.isContentEditable) return;
      if (ev.preventDefault) ev.preventDefault(); back(ctx);
    });
    body.appendChild(wrap);
    ctx.wrap = wrap;
    if (S.focus) { S.focus = false; try { var f = wrap.querySelector(".s283Tab.on") || bk; if (f && f.focus) f.focus(); } catch (e) {} }
    return wrap;
  }
  function redraw(ctx) { if (S.off || S.cur !== ctx) return; S.focus = true; draw(ctx); }
  /* sub-tabs: buttons in a tablist, arrow keys move between them */
  function tabs(ctx, wrap, items, dflt) {
    if (!ctx.sub) ctx.sub = dflt || items[0][0];
    var row = el("div", { "class": "s283Tabs", role: "tablist" }), bs = [];
    for (var i = 0; i < items.length; i++) (function (it, i) {
      var on = ctx.sub === it[0];
      var b = el("button", { "class": "s283Tab" + (on ? " on" : ""), type: "button", role: "tab", "aria-selected": on ? "true" : "false", tabindex: on ? "0" : "-1", "data-sub": it[0] }, it[1]);
      b.onclick = function () { sfx(); ctx.sub = it[0]; redraw(ctx); };
      b.onkeydown = function (ev) {
        var k = ev && ev.key, j = -1;
        if (k === "ArrowRight" || k === "ArrowDown") j = (i + 1) % bs.length; else if (k === "ArrowLeft" || k === "ArrowUp") j = (i - 1 + bs.length) % bs.length;
        if (j < 0) return; if (ev.preventDefault) ev.preventDefault(); bs[j].onclick();
      };
      bs.push(b); row.appendChild(b);
    })(items[i], i);
    wrap.appendChild(row);
    return ctx.sub;
  }

  /* ================================================================ ACTIVITIES */
  RENDER.act = function (ctx, wrap) {
    var ui = ctx.ui, p = prof(ui), sub = tabs(ctx, wrap, [["board", "Board"], ["vill", "Villages"], ["wg", "Waygates"], ["poi", "Landmarks"]]);
    var z = zone(ui);
    if (sub === "board") {
      var g = el("div", { "class": "s283Grid" });
      g.appendChild(card("Missions", el("p", {}, "Story, village and daily missions you can take right now. Mission Houses in every village hand them out."), z ? "You are in " + z : "Mission board",
        "")).appendChild(el("div", { "class": "s283Row" }, btn("Open missions", function () { go(ctx, "missions"); }, "pri", { "data-act": "missions" })));
      var nx = null, A = acts(), i, st;
      for (i = 0; i < A.length; i++) { st = actState(p, A[i].id); if (st && st !== "done") { nx = { a: A[i], st: st }; break; } }
      var sc = nx ? card(nx.a.title, el("p", {}, nx.a.desc), "Main story \u00b7 Rank " + nx.a.rank + " \u00b7 Lv " + nx.a.lvl + " \u00b7 " + nx.a.place, nx.st === "locked" ? "lock" : "")
                  : card("Main story", el("p", {}, A.length ? "Every main story act that is out so far is done." : "The main story loads with the Quest Journal."), "Main story");
      sc.appendChild(el("div", {}, nx ? tag(nx.st === "active" ? "In progress" : nx.st === "available" ? "Ready to accept" : "Locked", nx.st === "active" ? "g" : nx.st === "available" ? "w" : "r") : null));
      sc.appendChild(el("div", { "class": "s283Row" }, btn("Quest Journal", journal, "pri", { "data-act": "journal" })));
      g.appendChild(sc);
      var u = unlocked(), W2 = wgs();
      g.appendChild(card("Waygates", el("p", {}, "Fast travel between Waygates you have touched. " + u.length + " of " + (W2.length || "?") + " unlocked."), "Travel",
        "")).appendChild(el("div", { "class": "s283Row" }, btn("Show Waygates", function () { ctx.sub = "wg"; redraw(ctx); }, "", { "data-act": "towg" })));
      var dn = 0, P = pois(); for (i = 0; i < P.length; i++) if (P[i].kind === "dungeon") dn++;
      g.appendChild(card("Landmarks & dungeons", el("p", {}, dn + " dungeons and " + (P.length - dn) + " other landmarks are on the world map. Mark one and head out."), "Explore",
        "")).appendChild(el("div", { "class": "s283Row" }, btn("Show landmarks", function () { ctx.sub = "poi"; redraw(ctx); }, "", { "data-act": "topoi" })));
      g.appendChild(card("Training", el("p", {}, "Drills, stat lessons and the dojo in every village live in the Academy."), "Get stronger",
        "")).appendChild(el("div", { "class": "s283Row" }, panelOn("acad") ? btn("Open Academy", function () { ctx.id = "acad"; ctx.sub = null; redraw(ctx); }, "", { "data-act": "toacad" }) : null));
      g.appendChild(card("World map", el("p", {}, "The whole 12.8 by 9 km map with villages, roads and your marker."), "Map",
        "")).appendChild(el("div", { "class": "s283Row" }, btn("Open map", function () { go(ctx, "map"); }, "", { "data-act": "map" })));
      wrap.appendChild(g); return;
    }
    if (sub === "vill") {
      var V = mainVills().slice().sort(function (a, b) { return dist(ui, a.x, a.z) - dist(ui, b.x, b.z); }), gv = el("div", { "class": "s283Grid" }), un = unlocked();
      if (!V.length) wrap.appendChild(el("p", { "class": "muted" }, "The SL2 world isn't loaded yet. Enter the world and open this again."));
      for (var k = 0; k < V.length; k++) (function (v) {
        var d = dist(ui, v.x, v.z), wg = v.wg ? wgById(v.wg) : null, open2 = wg && un.indexOf(wg.id) >= 0;
        var c = card(v.name, el("p", {}, civic(v, 1) + " (missions) \u00b7 " + civic(v, 0) + " (training)"), regName(v.reg) + (d >= 0 ? " \u00b7 " + fmtD(d) : ""));
        c.appendChild(el("div", {}, wg ? tag(open2 ? "Waygate open" : "Waygate locked", open2 ? "g" : "w") : tag("No Waygate"), z === v.name ? tag("You are here", "g") : null));
        var row = el("div", { "class": "s283Row" });
        if (open2) row.appendChild(btn("Travel", function () { travel(ui, wg.id, v.name); }, "pri", { "data-act": "travel:" + wg.id }));
        row.appendChild(btn("Mark on map", function () { mark(ui, v.x, v.z, v.name); }, "", { "data-act": "mark:" + v.id }));
        c.appendChild(row); gv.appendChild(c);
      })(V[k]);
      wrap.appendChild(gv); return;
    }
    if (sub === "wg") {
      var G = wgs(), uu = unlocked(), gw = el("div", { "class": "s283Grid" });
      if (!G.length) wrap.appendChild(el("p", { "class": "muted" }, "The SL2 world isn't loaded yet. Enter the world and open this again."));
      for (var w = 0; w < G.length; w++) (function (x) {
        var on = uu.indexOf(x.id) >= 0, d = dist(ui, x.x, x.z);
        var c = card(x.name, el("p", {}, on ? "Unlocked. Step through to arrive here." : "Walk to this Waygate once to unlock it."), regName(x.reg) + (d >= 0 ? " \u00b7 " + fmtD(d) : ""), on ? "" : "lock");
        c.appendChild(el("div", { "class": "s283Row" }, on ? btn("Travel", function () { travel(ui, x.id, x.name); }, "pri", { "data-act": "travel:" + x.id }) : null,
          btn("Mark on map", function () { mark(ui, x.x, x.z, x.name + " Waygate"); }, "", { "data-act": "mark:wg:" + x.id })));
        gw.appendChild(c);
      })(G[w]);
      wrap.appendChild(gw); return;
    }
    /* poi */
    var KN = { dungeon: "Dungeon", ruin: "Ruins", shrine: "Shrine", tower: "Tower", stall: "Trader", hideout: "Hideout", gate: "Gate", fountain: "Fountain", pillar: "Pillar", wardens: "Wardens" };
    var PP = pois().slice().sort(function (a, b) { return (a.kind === "dungeon" ? 0 : 1) - (b.kind === "dungeon" ? 0 : 1) || dist(ui, a.x, a.z) - dist(ui, b.x, b.z); }), gp = el("div", { "class": "s283Grid" });
    if (!PP.length) wrap.appendChild(el("p", { "class": "muted" }, "The SL2 world isn't loaded yet. Enter the world and open this again."));
    for (var q = 0; q < PP.length; q++) (function (o) {
      var d = dist(ui, o.x, o.z), c = card(o.name, null, (KN[o.kind] || cap(o.kind)) + " \u00b7 " + regName(o.reg) + (d >= 0 ? " \u00b7 " + fmtD(d) : ""), "");
      c.appendChild(el("div", { "class": "s283Row" }, btn("Mark on map", function () { mark(ui, o.x, o.z, o.name); }, "", { "data-act": "mark:poi:" + o.id })));
      gp.appendChild(c);
    })(PP[q]);
    wrap.appendChild(gp);
  };

  /* ================================================================ ACADEMY */
  function skillTree(ctx) { if (W.SLSkills && typeof W.SLSkills.open === "function" && W.SLSkills.open()) return; go(ctx, "stats"); }
  RENDER.acad = function (ctx, wrap) {
    var ui = ctx.ui, p = prof(ui) || {}, lv = num(p.level) || 1, rt = rankTitle(lv), sub = tabs(ctx, wrap, [["lessons", "Lessons"], ["stats", "Stat training"], ["dojo", "Dojos"]]);
    var hero = el("div", { "class": "s283Card" }, el("div", { "class": "s283Hero" }, el("div", { "class": "s283Big" }, "Lv " + lv), el("div", {}, el("b", {}, rt.name),
      el("p", {}, rt.next ? "Next rank: " + rt.next[1] + " at level " + rt.next[0] : "Highest rank reached"))), rt.next ? bar(lv - rt.at, rt.next[0] - rt.at) : null);
    wrap.appendChild(hero);
    var st = st2(ui) || {}, keys = statKeys(), i;
    if (sub === "lessons") {
      var L = [], race = "", R4 = W.SL2Race274; try { race = R4 && R4.race ? R4.race() : ""; } catch (e) {}
      var spent = 0; for (i = 0; i < keys.length; i++) spent += num(st[keys[i]]);
      var a1 = actState(p, "f1"), a3 = actState(p, "f3"), els = p.elements && p.elements.length ? p.elements.length : 0;
      L.push(["The First Bell", "Report to Instructor Aiko, drill on the dummies and walk the Proving Ground: your first act in Firstlight.", a1 === "done", a1 ? cap(a1) : "", ["Quest Journal", journal, "journal"]]);
      L.push(["Choose your Path", "Shinobi, Veilborn, Paleborn or Silverbow. Your Path decides your form and three Path arts.", !!race, race ? "Chosen" : "Not chosen",
        R4 && R4.open ? ["Open Path", function () { closeMenu(); later(function () { guard("race", function () { R4.open(); }); }, 40); }, "path"] : null]);
      L.push(["Train your stats", "Spend points in Arts, Strength, Mirage, Blade, Chakra and Health. Each stat earns milestone perks.", spent > 0 && !num(st.free), num(st.free) ? num(st.free) + " points to spend" : spent + " points trained", ["Skill Tree", function () { skillTree(ctx); }, "skills"]]);
      L.push(["Hand seals", "Learn and master jutsu. Casting builds mastery.", false, "", ["Open Jutsu", function () { go(ctx, "jutsu"); }, "jutsu"]]);
      L.push(["Chakra natures", "Your element affinities shape which jutsu you can learn.", els > 0, els ? els + " known" : "", ["Bloodline", function () { go(ctx, "clan"); }, "clan"]]);
      L.push(["Graduation", "Finish \u201cSmoke on the Bridge\u201d to earn the Firstlight Graduate title.", a3 === "done", a3 ? cap(a3) : "", ["Quest Journal", journal, "journal2"]]);
      var gl = el("div", { "class": "s283Grid" });
      for (i = 0; i < L.length; i++) {
        var x = L[i], c = card(x[0], el("p", {}, x[1]), "Lesson " + (i + 1), x[2] ? "done" : "");
        c.appendChild(el("div", {}, x[2] ? tag("Done", "g") : x[3] ? tag(x[3], "w") : null));
        if (x[4]) c.appendChild(el("div", { "class": "s283Row" }, btn(x[4][0], x[4][1], x[2] ? "" : "pri", { "data-act": x[4][2] })));
        gl.appendChild(c);
      }
      wrap.appendChild(gl); return;
    }
    if (sub === "stats") {
      var gs = el("div", { "class": "s283Grid" });
      for (i = 0; i < keys.length; i++) {
        var k = keys[i], v = num(st[k]), m = msOf(v), cd = cfg() && cfg().desc && cfg().desc[k];
        var c2 = card(statName(k) + " \u00b7 " + v, cd ? el("p", {}, cd) : null, m.name + " (" + m.tier + "/" + m.tiers + ")", "");
        c2.appendChild(m.next ? el("div", {}, bar(v, m.next), el("div", { "class": "s283Meta" }, (m.next - v) + " more for " + m.nextName)) : tag("Maximum mastery", "g"));
        gs.appendChild(c2);
      }
      var gt = cfg() && cfg().gates;
      if (gt) {
        var okT = num(st[gt.tai]) >= gt.minT, okO = true; for (i = 0; i < gt.other.length; i++) if (num(st[gt.other[i]]) > gt.maxOther) okO = false;
        gs.appendChild(card("Eight Gates rule", el("p", {}, statName(gt.tai) + " " + gt.minT + "+ and no more than " + gt.maxOther + " in " + gt.other.map(statName).join(", ") + "."), "Body arts", okT && okO ? "done" : "")).appendChild(el("div", {}, tag(okT && okO ? "You qualify" : "Not yet", okT && okO ? "g" : "w")));
      }
      wrap.appendChild(gs);
      wrap.appendChild(el("div", { "class": "s283Row" }, btn((num(st.free) ? "Spend " + num(st.free) + " points" : "Open Skill Tree"), function () { skillTree(ctx); }, "pri", { "data-act": "skills2" })));
      return;
    }
    /* dojo */
    var V = mainVills().slice().sort(function (a, b) { return dist(ui, a.x, a.z) - dist(ui, b.x, b.z); }), gd = el("div", { "class": "s283Grid" });
    wrap.appendChild(el("p", { "class": "muted", style: { margin: "0 0 8px" } }, "Every main village has a Training Hall. Lightwarden Dojo in Firstlight is the Academy's home hall."));
    for (i = 0; i < V.length; i++) (function (v) {
      var d = dist(ui, v.x, v.z), c3 = card(civic(v, 0), el("p", {}, v.name + ", " + regName(v.reg)), "Training Hall" + (d >= 0 ? " \u00b7 " + fmtD(d) : ""), "");
      c3.appendChild(el("div", { "class": "s283Row" }, btn("Mark on map", function () { mark(ui, v.x, v.z, civic(v, 0)); }, "", { "data-act": "mark:dojo:" + v.id })));
      gd.appendChild(c3);
    })(V[i]);
    wrap.appendChild(gd);
  };

  /* ================================================================ TRANSFORM */
  function keyOf(a, d) { try { var s = SLo(), k = s && s.settings && s.settings.keys; if (k && k[a]) return String(k[a]).replace(/^Key/, "").replace(/^Digit/, "").replace("Shift+", "Shift "); } catch (e) {} return d; }
  function tap(a) {
    closeMenu();
    later(function () { guard("tap:" + a, function () { var s = SLo(); if (s && s.input && typeof s.input.tap === "function") s.input.tap(a); }); }, 90);
  }
  function powStatus(ui) { var g = game(ui); try { return g && g.powers && typeof g.powers.status === "function" ? g.powers.status() || {} : {}; } catch (e) { return {}; } }
  RENDER.trans = function (ctx, wrap) {
    var ui = ctx.ui, p = prof(ui) || {}, gT = el("div", { "class": "s283Grid" }), i;
    /* Path form (kit275) */
    var K = W.SL2Kit275, KD = W.SL2Kit275Data, ks = null, kd = null, kon = false;
    try { kon = !!(K && K.on && K.on()); ks = kon && K.state ? K.state() : null; kd = ks && KD && KD.KITS ? KD.KITS[ks.race] : null; } catch (e) { kon = false; }
    if (kd && ks) {
      var stg = Math.max(1, num(ks.stage) || 1), fm = kd.form || {}, can = stg >= (fm.minStage || 1);
      var kc = card(fm.names ? fm.names[stg - 1] || fm.name : fm.name || "Path form", el("p", {}, fm.desc || ""), kd.name + " \u00b7 " + (kd.stages ? kd.stages[stg - 1] : "Stage " + stg), ks.form ? "done" : "");
      kc.appendChild(el("div", {}, tag((kd.meter ? kd.meter.name : "Meter") + " " + Math.round(num(ks.meter)) + "%"), ks.form ? tag("Active", "g") : null));
      var ab = kd.ab || {}, sl = ["a1", "a2", "a3"], kl = KD.KEYLABEL || {};
      for (i = 0; i < sl.length; i++) { var a = ab[sl[i]]; if (!a) continue; kc.appendChild(el("p", {}, (stg >= (a.stage || 1) ? "\u2714 " : "\ud83d\udd12 ") + a.name + (kl[sl[i]] ? " [" + kl[sl[i]] + "]" : "") + (stg >= (a.stage || 1) ? "" : " \u00b7 stage " + a.stage))); }
      kc.appendChild(el("div", { "class": "s283Row" }, btn(ks.form ? "Release form" : "Take form", function () { closeMenu(); later(function () { guard("kit", function () { K.use("form"); }); }, 90); }, "pri", can ? { "data-act": "kit" } : { "data-act": "kit", disabled: "disabled" }),
        el("span", { "class": "s283Meta" }, "Key " + (kl.form || "\\"))));
      gT.appendChild(kc);
    } else {
      var R4 = W.SL2Race274, rc = ""; try { rc = R4 && R4.race ? R4.race() : ""; } catch (e) {}
      gT.appendChild(card("Path form", el("p", {}, rc && rc !== "shinobi" ? "Your Path form wakes up once you are in the world. Open this again there." : "Veilborn, Paleborn and Silverbow each have a form and three Path arts. Shinobi keep their classic kit."), "Path", "lock"))
        .appendChild(el("div", { "class": "s283Row" }, R4 && R4.open ? btn("Choose a Path", function () { closeMenu(); later(function () { guard("race", function () { R4.open(); }); }, 40); }, "", { "data-act": "path" }) : null));
    }
    /* Mirror Eye (Hiiro) */
    var E = W.SL2Eye271, ED = W.SL2Eye271Data, er = false, ef = null;
    try { er = !!(E && E.ready && E.ready()); ef = er && E.f8 ? E.f8() : null; } catch (e) { er = false; }
    if (er) {
      var sid = ef && ef.stage, sg = null, SG = ED && ED.STAGES || [];
      for (i = 0; i < SG.length; i++) if (SG[i].id === sid) sg = SG[i];
      var ec = card(sg ? sg.name : (ED && ED.NAMES ? ED.NAMES.eye : "Mirror Eye"), el("p", {}, sg ? sg.desc : "Your clan's eye. Train it through the Hiiro trials."), "Hiiro clan \u00b7 " + (ED && ED.NAMES ? ED.NAMES.eyeShort : "Mirror Eye") + (sg ? " \u00b7 stage " + sg.n : ""), ef && ef.on ? "done" : "");
      ec.appendChild(el("div", { "class": "s283Row" }, btn(ef && ef.on ? "Close eyes" : "Open eyes", function () { tap("eyes"); }, "pri", { "data-act": "eyes" }),
        btn("Eye trials", function () { closeMenu(); later(function () { guard("eye", function () { E.openTab("stage"); }); }, 60); }, "", { "data-act": "eyetab" }), el("span", { "class": "s283Meta" }, "Key " + keyOf("eyes", "O"))));
      gT.appendChild(ec);
    } else {
      var eys = powStatus(ui).eyes || [];
      var ec2 = card("Eyes", el("p", {}, eys.length ? "Awakened: " + eys.map(function (x) { return x && x.name || x; }).join(", ") : "The Scarlet Mirror Eye belongs to the Hiiro clan. Other eyes come from your bloodline."), "Dojutsu", eys.length ? "" : "lock");
      if (eys.length) ec2.appendChild(el("div", { "class": "s283Row" }, btn("Toggle eyes", function () { tap("eyes"); }, "pri", { "data-act": "eyes" }), el("span", { "class": "s283Meta" }, "Key " + keyOf("eyes", "O"))));
      gT.appendChild(ec2);
    }
    /* Sealed Beast */
    var ps = powStatus(ui), hasB = !!ps.beast;
    var bc = card("Sealed Beast", el("p", {}, hasB ? "Beast Host. Sync " + num(ps.sync) + ". Wake the cloak, and grow trust through beast missions." : "No beast is sealed in you yet. The beast page shows how hosts are chosen."), "Beast Host", hasB ? "" : "lock");
    bc.appendChild(el("div", { "class": "s283Row" }, hasB ? btn("Beast cloak", function () { tap("beast"); }, "pri", { "data-act": "beast" }) : null,
      btn("Beast page", function () { go(ctx, "beast"); }, "", { "data-act": "beastpage" }), hasB ? el("span", { "class": "s283Meta" }, "Key " + keyOf("beast", "G")) : null));
    gT.appendChild(bc);
    /* Sage + Gates (profile powers) */
    var pw = p.powers || {};
    var sc = card("Sage Mode", el("p", {}, pw.sage ? "Draw nature energy in: stronger arts while it lasts." : "Learned from a sage master on the Path of the Sage."), "Nature energy", pw.sage ? "" : "lock");
    if (pw.sage) sc.appendChild(el("div", { "class": "s283Row" }, btn("Enter Sage Mode", function () { tap("sage"); }, "pri", { "data-act": "sage" }), el("span", { "class": "s283Meta" }, "Key " + keyOf("sage", "V"))));
    gT.appendChild(sc);
    var gc = card("Eight Gates", el("p", {}, pw.gates ? "Open the gates one by one: huge power, heavy strain." : "Body-art specialists only. The Academy's Stat training tab shows the rule."), "Body arts", pw.gates ? "" : "lock");
    gc.appendChild(el("div", { "class": "s283Row" }, pw.gates ? btn("Open a gate", function () { tap("gates"); }, "pri", { "data-act": "gates" }) : (panelOn("acad") ? btn("Gates rule", function () { ctx.id = "acad"; ctx.sub = "stats"; redraw(ctx); }, "", { "data-act": "gatesrule" }) : null),
      pw.gates ? el("span", { "class": "s283Meta" }, "Key " + keyOf("gates", "B")) : null));
    gT.appendChild(gc);
    wrap.appendChild(gT);
    wrap.appendChild(el("p", { "class": "muted", style: { marginTop: "10px" } }, "Buttons close the menu and use the same action as the key. Keys follow your Settings."));
  };

  /* ================================================================ LEGEND */
  RENDER.legend = function (ctx, wrap) {
    var ui = ctx.ui, p = prof(ui) || {}, lv = num(p.level) || 1, rt = rankTitle(lv), i, sub = tabs(ctx, wrap, [["rise", "Rise"], ["awards", "Awards"], ["titles", "Titles"]]);
    var ga = W.__SL2ach && W.__SL2ach.length ? W.__SL2ach : [], ach = p.ach || {}, done = 0;
    for (i = 0; i < ga.length; i++) if (ach[ga[i].id]) done++;
    if (sub === "rise") {
      wrap.appendChild(el("div", { "class": "s283Card" }, el("div", { "class": "s283Hero" }, el("div", { "class": "s283Big" }, rt.name), el("div", {}, el("b", {}, (p.name || "Shinobi") + " \u00b7 Lv " + lv),
        el("p", {}, p.title ? "Title: \u201c" + p.title + "\u201d" : "No title worn"))), rt.next ? el("div", {}, bar(lv - rt.at, rt.next[0] - rt.at), el("div", { "class": "s283Meta" }, rt.next[1] + " at level " + rt.next[0])) : tag("Shinobi Legend", "g")));
      wrap.appendChild(sec("The road to Shinobi Legend"));
      var rd = el("div", { "class": "s283Grid" });
      for (i = 0; i < rt.all.length; i++) { var r = rt.all[i], got = lv >= r[0]; rd.appendChild(card(r[1], null, "Level " + r[0], got ? "done" : "lock")).appendChild(el("div", {}, got ? tag("Reached", "g") : tag((r[0] - lv) + " levels to go"))); }
      wrap.appendChild(rd);
      wrap.appendChild(sec("Stat mastery"));
      var st = st2(ui) || {}, ks = statKeys(), gm = el("div", { "class": "s283Grid" });
      for (i = 0; i < ks.length; i++) { var v = num(st[ks[i]]), m = msOf(v); gm.appendChild(card(statName(ks[i]), el("div", {}, bar(m.tier, m.tiers)), m.name + " \u00b7 " + v + " points", m.tier >= m.tiers ? "done" : "")); }
      wrap.appendChild(gm);
      var lg = W.__SLlgOpen;
      if (typeof lg === "function") wrap.appendChild(el("div", { "class": "s283Row", style: { marginTop: "12px" } }, btn("Legacy hall (online)", function () { closeMenu(); later(function () { guard("legacy", function () { if (lg("overview") === false) toast("The Legacy hall is offline right now", "warn"); }); }, 40); }, "", { "data-act": "legacy" })));
      return;
    }
    if (sub === "awards") {
      wrap.appendChild(el("div", { "class": "s283Card" }, el("b", {}, done + " / " + ga.length + " achievements"), bar(done, ga.length)));
      var cats = {}, order = [];
      for (i = 0; i < ga.length; i++) { var c = ga[i].cat || "other"; if (!cats[c]) { cats[c] = { n: 0, d: 0, next: [] }; order.push(c); } cats[c].n++; if (ach[ga[i].id]) cats[c].d++; else if (cats[c].next.length < 2) cats[c].next.push(ga[i]); }
      var gc = el("div", { "class": "s283Grid" });
      for (i = 0; i < order.length; i++) {
        var o = cats[order[i]], cc = card(cap(order[i]), bar(o.d, o.n), o.d + " / " + o.n, o.d === o.n ? "done" : "");
        for (var j = 0; j < o.next.length; j++) cc.appendChild(el("p", {}, "\ud83d\udd12 " + o.next[j].name + ": " + (o.next[j].desc || "")));
        gc.appendChild(cc);
      }
      if (!ga.length) wrap.appendChild(el("p", { "class": "muted" }, "Awards load with the game."));
      wrap.appendChild(gc);
      wrap.appendChild(el("div", { "class": "s283Row", style: { marginTop: "12px" } }, btn("Full awards list", function () { go(ctx, "achievements"); }, "pri", { "data-act": "awards" })));
      return;
    }
    /* titles */
    var own = p.titlesOwned || [], gt = el("div", { "class": "s283Grid" });
    var tc = card("Wear a title", el("p", {}, own.length ? "Your title shows over your head and on your profile card." : "Earn titles from awards and the main story."), "Titles \u00b7 " + own.length + " owned", "");
    var trow = el("div", { "class": "s283Row" }), opts = own.length ? [""].concat(own) : [];
    for (i = 0; i < opts.length; i++) (function (t) {
      var on = (p.title || "") === t;
      trow.appendChild(btn(t || "None", function () {
        p.title = t; save(ui); try { var cx = cctx(); if (cx && cx.bus) cx.bus.emit("stats"); } catch (e) {} toast(t ? "Title: \u201c" + t + "\u201d" : "Title removed"); redraw(ctx);
      }, on ? "pri" : "", { "data-title": t || "none", "aria-pressed": on ? "true" : "false" }));
    })(opts[i]);
    tc.appendChild(trow); gt.appendChild(tc);
    var left = []; for (i = 0; i < ga.length; i++) { var rw = ga[i].reward; if (rw && rw.title && !ach[ga[i].id] && own.indexOf(rw.title) < 0) left.push(ga[i]); }
    var lc = card("Titles still to earn", null, left.length + " left", left.length ? "" : "done");
    for (i = 0; i < left.length && i < 8; i++) lc.appendChild(el("p", {}, "\u201c" + left[i].reward.title + "\u201d \u00b7 " + left[i].name + (left[i].desc ? ": " + left[i].desc : "")));
    if (left.length > 8) lc.appendChild(el("p", {}, "+" + (left.length - 8) + " more in the awards list"));
    gt.appendChild(lc);
    wrap.appendChild(gt);
  };

  /* ================================================================ MULTIPLAYER */
  RENDER.multi = function (ctx, wrap) {
    var ui = ctx.ui, g = game(ui), mp = g && g.mp, i, gm = el("div", { "class": "s283Grid" });
    var N = W.SL2Net276, sv = null; try { sv = N && N.server ? N.server() : null; } catch (e) {}
    var on = !!(mp && mp.ok), online = mp ? num(mp.online) : 0;
    var stc = card(on ? "Connected" : mp ? "Connecting\u2026" : "Playing solo", el("p", {}, on ? online + " shinobi online. Other players appear in the world around you." :
      mp ? "Looking for the server. If it can't be reached the game keeps working offline." : "Multiplayer starts a few seconds after you enter the world. Nothing to set up."), "Server", on ? "done" : "lock");
    stc.appendChild(el("div", {}, tag(on ? "Online" : "Offline", on ? "g" : "w"), sv && sv.ok ? tag("SL2 sync " + (sv.live ? "live" : sv.owner ? "owner" : "off"), sv.live || sv.owner ? "g" : "w") : null));
    gm.appendChild(stc);
    function mpCall(name, f) { return function () { if (!mp || typeof mp[name] !== "function") { toast("Multiplayer isn't connected yet", "warn"); return; } closeMenu(); later(function () { guard("mp:" + name, f); }, 60); }; }
    gm.appendChild(card("Players nearby", el("p", {}, "See who is around, open their profile, invite them to a party or a duel."), "People", "")).appendChild(el("div", { "class": "s283Row" },
      btn("Players & duels", mpCall("people", function () { mp.people(); }), "pri", { "data-act": "people" })));
    gm.appendChild(card("Leaderboard", el("p", {}, "Top players by rebirth rank."), "Rankings", "")).appendChild(el("div", { "class": "s283Row" },
      btn("Open leaderboard", mpCall("board", function () { mp.board(); }), "", { "data-act": "board" })));
    var So = W.SL2Social276, soOn = false; try { soOn = !!(So && So.on && So.on()); } catch (e) {}
    gm.appendChild(card("Friends & Mail", el("p", {}, "Your friends list and letters from other players."), "Social", soOn ? "" : "lock")).appendChild(el("div", { "class": "s283Row" },
      soOn ? btn("Open Friends & Mail", function () { closeMenu(); later(function () { guard("social", function () { So.open(); }); }, 60); }, "", { "data-act": "social" }) : tag("Not available right now", "w")));
    var pt = mp && mp.party, mem = pt && pt.members ? pt.members : [];
    var pc = card("Your party", el("p", {}, mem.length ? mem.map(function (m) { return (m.name || "Shinobi") + (pt.leader === m.id ? " (leader)" : ""); }).join(", ") : "Not in a party. Invite a player from their profile."), "Party", mem.length ? "done" : "");
    gm.appendChild(pc);
    if (mp && mp.duel) gm.appendChild(card("Duel in progress", el("p", {}, "Finish your duel in the world."), "Duel", "done"));
    gm.appendChild(card("Ranked arena & co-op dungeons", el("p", {}, "Coming soon. These need new server features, so they are switched off for now."), "Coming soon", "lock"));
    wrap.appendChild(gm);
    /* the nearest players, straight from the connection's live list (max 8) */
    var arr = [];
    try { if (mp && mp.remotes && mp.remotes.forEach) mp.remotes.forEach(function (r) { if (r && r.pos) arr.push([r, dist(ui, r.pos.x, r.pos.z)]); }); } catch (e) {}
    arr.sort(function (a, b) { return a[1] - b[1]; });
    wrap.appendChild(sec("Nearby now" + (arr.length ? " \u00b7 " + arr.length : "")));
    if (!arr.length) { wrap.appendChild(el("p", { "class": "muted" }, on ? "Nobody near you right now." : "Shown when you are connected.")); return; }
    var gl = el("div", { "class": "s283Grid" });
    for (i = 0; i < arr.length && i < 8; i++) (function (r, d) {
      var s = r.s || {};
      gl.appendChild(card((s.owner ? "\ud83d\udc51 " : "") + (s.name || "Shinobi"), null, "Lv " + (s.lvl || 1) + (d >= 0 ? " \u00b7 " + fmtD(d) : ""), "")).appendChild(el("div", { "class": "s283Row" },
        btn("Profile", mpCall("profile", function () { mp.profile(r.id); }), "", { "data-act": "profile:" + r.id })));
    })(arr[i][0], arr[i][1]);
    wrap.appendChild(gl);
  };

  /* ------------------------------------------------------------ the tile hook game.js calls (anchor P1) */
  function tile(label, ui, body, tab, orig) {
    if (S.off || !sl2()) return false;
    var id = TILES[String(label || "")];
    if (!id || !panelOn(id) || !body || typeof tab !== "function") return false;
    try { return open(id, ui, body, tab, orig) === true; } catch (e) { fail("open:" + id, e); try { clear(body); } catch (x) {} return false; }
  }
  tile.__sl283 = 1;
  W.__SL283tile = tile;

  function off() {
    if (S.off) return;
    S.off = true;
    try { if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl); } catch (e) {} styleEl = null;
    var c = S.cur;
    if (c) { try { back(c); } catch (e) {} }
    try { if (W.__SL283tile === tile) W.__SL283tile = function () { return false; }; } catch (e) {}
  }

  W.SL283 = { VERSION: VERSION, killed: false, on: function () { return !S.off && sl2(); }, off: off, open: open, tiles: TILES,
    stats: function () { return { off: S.off, errs: S.errs, last: S.last, opens: S.opens, acts: S.acts, cur: S.cur ? S.cur.id : null, parts: OFFX }; },
    _render: RENDER, _fail: fail };
})();
