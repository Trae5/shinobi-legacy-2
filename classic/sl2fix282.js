/* sl2fix282.js (m282, build 1269) - "make sure there's not two menus" pass for Shinobi Legacy 2.
   Loaded last in <body>, after hm249.js. Plain ES5 (var/function, no ?., no lookbehind), like the other classic scripts.

   Kill switch: localStorage.slM282 = "0" (or "off") turns ALL of it off (the game then behaves exactly like build 1268).
   Per part:    localStorage.slM282x = "mkey,menu,main,brand,era,set,mini,chain" (any subset) turns just those parts off.
   Auto-off:    3 caught errors anywhere in this file -> everything here switches itself off and puts back what it changed.

   Parts
   chain  (everyone) race274.js and social276.js both re-wrap window.__SL186menu once a second whenever the top wrapper
          lacks their own flag, so they keep wrapping each other: +2 wrappers every second, forever (reproduced with the real
          files in test/pingpong.js: 60 s -> 60 + 60 wrappers). In SL2 mode every wrapper adds a section, so the Shinobi Menu
          home fills with repeated "Heritage" and "Friends & Mail" sections and the call stack keeps growing.
          Fix: __SL186menu becomes an accessor; every function stored into it is stamped with every hook flag seen so far,
          so each script wraps exactly once.
   mkey   (SL2 mode) M opens the world map again (same as the touch Map button and the keybind label). The second menu
          (hm249 "SL2 Menu" on M) is no longer reachable; Tab / the Menu button open the one Shinobi Menu.
   menu   (SL2 mode) Shinobi Menu home: removes the "Shinobi Legacy II / SL2 Menu (M)" section (menu inside a menu), hides
          tiles that do nothing in the SL2 world (World = SL1 Lost Villages, Bounties: targets never spawn in SL2,
          Exams: duels never spawn in SL2) and shows the real SL2 place under Quick Info > Location (was the SL1 village).
   main   (SL2 mode) main menu: hides the SL1 World picker, the locked Story Mode button/card/widget, the SL1 update-log
          panel and skips the "Main World / Story Mode" chooser, so PLAY goes straight in.
   brand  (SL2 mode) "REMASTERED" -> "II" on the main-menu logos, "Shinobi Legacy: Remastered" -> "Shinobi Legacy 2" in the
          version line and the tab title.
   era    (SL2 mode) hides the SL1 finale banner (#era166 "THE LAST SHINOBI HAS BEGUN / THE ERA OF SHINOBI IS ENDING").
   set    (SL2 graphics open) Settings > Video keeps ONE quality picker, "Graphics (SL2)". Hidden: the older "Graphics Preset"
          (sl2Gfx writes it anyway), its "Reset to Recommended" button and section title, and the SL1 "Graphics Quality".
   mini   (SL2 world) minimap: village and hamlet names on the map, plus an arrow with name and distance at the rim for the
          nearest place out of view. Sets window.__SL282mm so the patched game.js stops drawing the SL1 village circle,
          river and board/shop/training dots (and the SL1 village zoom) on top of the SL2 map. 2D canvas only: no 3D, no tris. */
(function () {
  "use strict";
  var W = window, D = W.document, VERSION = "m282";
  if (W.SL282 && W.SL282.VERSION) return;
  function ls(k) { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } }
  var K0 = ls("slM282");
  if (K0 === "0" || K0 === "off" || W.__slM282 === false) { W.SL282 = { VERSION: VERSION, killed: true, on: function () { return false; } }; return; }
  var PARTS_OFF = String(ls("slM282x") || "");
  var S = { off: false, errs: 0, last: "", hid: 0, tiles: 0, loc: 0, mini: 0, chainSets: 0, ov: [] };

  function fail(where, e) {
    S.errs++; S.last = where + ": " + (e && e.message || e);
    try { console.warn("[m282]", S.last); } catch (x) {}
    if (S.errs >= 3) off();
  }
  function part(p) { return !S.off && PARTS_OFF.indexOf(p) < 0; }
  function owner() {
    if (W.__slOwnerPass === 1 || W.__slOwnerPass === true) return true;
    try { var a = W.SLOwnerAuth; if (a && typeof a.unlocked === "function" && a.unlocked() === true) return true; } catch (e) {}
    return ls("slSL2m2Owner") === "1";
  }
  function sl2() { return !S.off && (W.__SL2live === true || owner()); }
  function inWorld() { return sl2() && W.__SL2live === true && !!W.__SL280zone; }
  function gfxOpen() { try { var g = W.SL2Gfx269; return !!(g && typeof g.open === "function" && g.open() === true); } catch (e) { return false; } }
  function root() { return D && D.documentElement; }
  function cls(c, on) { var r = root(); if (!r || !r.classList) return; if (on) r.classList.add(c); else r.classList.remove(c); }

  /* ------------------------------------------------------------ chain: one wrapper per script on __SL186menu */
  var FLAGS = ["__m274", "__s276"], seen = {}, cur = null, chainOn = false;
  function stamp(f) {
    if (typeof f !== "function") return;
    var i; for (i = 0; i < FLAGS.length; i++) if (f[FLAGS[i]]) seen[FLAGS[i]] = 1;
    for (var k in seen) { try { f[k] = 1; } catch (e) {} }
  }
  function myMenu(prev) {
    var f = function (mk, h) {
      var r = typeof prev === "function" ? prev.apply(this, arguments) : [];
      if (!sl2() || !part("menu")) return r;
      try {
        var out = [];
        for (var i = 0; r && i < r.length; i++) {
          var x = r[i], a = null;
          try { a = x && x.getAttribute ? x.getAttribute("data-hm249") : null; } catch (e) {}
          if (a === "menu") { S.hid++; continue; }
          out.push(x);
        }
        homeSoon();
        return out;
      } catch (e) { fail("menu", e); return r; }
    };
    f.__sl282 = 1;
    return f;
  }
  function installChain() {
    if (!part("chain") || chainOn) return;
    try {
      var d = Object.getOwnPropertyDescriptor(W, "__SL186menu");
      if (d && (d.get || d.set)) return;   // someone else already owns it: leave it alone
      cur = W.__SL186menu;
      if (part("menu")) cur = myMenu(cur);
      stamp(cur);
      Object.defineProperty(W, "__SL186menu", { configurable: true, enumerable: true,
        get: function () { return cur; },
        set: function (f) { S.chainSets++; stamp(f); cur = f; } });
      chainOn = true;
    } catch (e) { fail("chain", e); }
  }
  function uninstallChain() {
    if (!chainOn) return; chainOn = false;
    try { Object.defineProperty(W, "__SL186menu", { configurable: true, enumerable: true, writable: true, value: cur }); } catch (e) {}
  }

  /* ------------------------------------------------------------ mkey: M = world map in SL2 mode */
  var k249 = W.__SL249key;
  W.__SL249key = function (a, e, down, I) {
    if (part("mkey") && sl2()) return false;      // game.js then runs its normal "map" action
    return typeof k249 === "function" ? k249.apply(this, arguments) : false;
  };
  W.__SL249key.__sl282 = 1;

  /* ------------------------------------------------------------ menu: Shinobi Menu home clean-up */
  var HIDE_TILES = { "World": 1, "Bounties": 1, "Exams": 1 };
  var homeT = 0;
  function homeSoon() { if (homeT || !W.setTimeout) return; homeT = W.setTimeout(function () { homeT = 0; home(); W.setTimeout(home, 120); }, 0); }
  function home() {
    if (!sl2() || !part("menu") || !D) return;
    try {
      var gm = D.getElementById("gameMenu"); if (!gm || !gm.querySelectorAll) return;
      var b = gm.querySelectorAll("button.gm2Ic"), i;
      for (i = 0; i < b.length; i++) {
        var sp = b[i].querySelector("span"), t = sp ? String(sp.textContent || "") : "";
        if (HIDE_TILES[t] === 1 && b[i].style.display !== "none") { b[i].style.display = "none"; b[i].setAttribute("data-sl282", "hid"); S.tiles++; }
      }
      var z = place();
      if (z) {
        var ps = gm.querySelectorAll(".gm2Panel p");
        for (i = 0; i < ps.length; i++) {
          var p = ps[i], f = p.firstChild;
          if (!f || !f.tagName || String(f.tagName).toLowerCase() !== "b" || String(f.textContent) !== "Location: ") continue;
          while (f.nextSibling) p.removeChild(f.nextSibling);
          p.appendChild(D.createTextNode(z)); p.setAttribute("data-sl282", "loc"); S.loc++;
        }
      }
    } catch (e) { fail("home", e); }
  }
  function place() {
    try {
      var g = W.SL && W.SL.game, pl = g && g.player && g.player.pos;
      if (!pl || typeof W.__SL280zone !== "function") return "";
      return String(W.__SL280zone(pl.x, pl.z) || "");
    } catch (e) { return ""; }
  }

  /* ------------------------------------------------------------ CSS (main menu, era banner, settings) */
  var CSS = "html.sl282m #btnWorld,html.sl282m #btnStory,html.sl282m #m3Story,html.sl282m #m3StoryPeek,html.sl282m #slStoryCard," +
    "html.sl282m #mmNews{display:none!important}" +
    "html.sl282e #era166{display:none!important}" +
    "html.sl282g .s2Card[aria-label=\"Graphics Preset\"],html.sl282g .s2Card[aria-label=\"Reset to Recommended\"]," +
    "html.sl282g .s2Card[aria-label=\"Graphics Quality\"]{display:none!important}";
  var styleEl = null;
  function css() {
    if (styleEl || !D || !D.createElement) return;
    try { styleEl = D.createElement("style"); styleEl.id = "sl282css"; styleEl.textContent = CSS; (D.head || D.documentElement).appendChild(styleEl); } catch (e) { fail("css", e); }
  }
  var chooserPrev = null, chooserSet = false;
  function mainMenu() {
    var on = sl2() && part("main");
    cls("sl282m", on);
    if (on && !chooserSet) { chooserPrev = W.__slStoryChooser; W.__slStoryChooser = false; chooserSet = true; }
    else if (!on && chooserSet) { W.__slStoryChooser = chooserPrev; chooserSet = false; }
  }
  function settingsTidy() {
    var on = sl2() && part("set") && gfxOpen();
    cls("sl282g", on);
    if (!on || !D || !D.querySelectorAll) return;
    try {
      var s = D.querySelectorAll(".s2Sec");
      for (var i = 0; i < s.length; i++) if (String(s[i].textContent || "") === "Graphics quality" && s[i].style.display !== "none") { s[i].style.display = "none"; s[i].setAttribute("data-sl282", "hid"); }
    } catch (e) { fail("set", e); }
  }

  /* ------------------------------------------------------------ brand */
  var BR = [];   // [node, kind, original]
  function setText(n, kind, v) { if (!n) return; if (String(n.textContent) === v) return; BR.push([n, kind, n.textContent]); n.textContent = v; }
  function brand() {
    if (!sl2() || !part("brand") || !D) return;
    try {
      var l2 = D.querySelectorAll("#mainMenu .logo .l2, #crRoll .logo .l2"), i;
      for (i = 0; i < l2.length; i++) if (String(l2[i].textContent) === "REMASTERED") setText(l2[i], "t", "II");
      var t2 = D.querySelectorAll(".m4Logo .m4T2");
      for (i = 0; i < t2.length; i++) if (String(t2[i].textContent) === "REMASTERED") {
        var n = t2[i];
        BR.push([n, "svg", [n.getAttribute("textLength"), n.getAttribute("font-size"), n.getAttribute("letter-spacing")]]);
        n.textContent = "II"; n.setAttribute("textLength", "70"); n.setAttribute("font-size", "40"); n.setAttribute("letter-spacing", "6");
        var sv = n.ownerSVGElement; if (sv && sv.getAttribute("aria-label") === "Shinobi Legacy: Remastered") sv.setAttribute("aria-label", "Shinobi Legacy 2");
      }
      var gv = D.getElementById("gameVersion");
      if (gv && String(gv.textContent).indexOf("Shinobi Legacy: Remastered") >= 0) setText(gv, "t", String(gv.textContent).replace("Shinobi Legacy: Remastered", "Shinobi Legacy 2"));
      if (D.title && D.title.indexOf("Shinobi Legacy: Remastered") >= 0) { if (S.title == null) S.title = D.title; D.title = D.title.replace("Shinobi Legacy: Remastered", "Shinobi Legacy 2"); }
    } catch (e) { fail("brand", e); }
  }
  function unbrand() {
    for (var i = BR.length - 1; i >= 0; i--) {
      var q = BR[i];
      try {
        if (q[1] === "svg") { q[0].textContent = "REMASTERED"; var a = q[2]; if (a[0] != null) q[0].setAttribute("textLength", a[0]); if (a[1] != null) q[0].setAttribute("font-size", a[1]); if (a[2] != null) q[0].setAttribute("letter-spacing", a[2]); else q[0].removeAttribute("letter-spacing"); }
        else q[0].textContent = q[2];
      } catch (e) {}
    }
    BR = [];
    if (S.title != null) { try { D.title = S.title; } catch (e) {} S.title = null; }
  }

  /* ------------------------------------------------------------ mini: names on the SL2 minimap */
  function vills() { try { var a = W.SL280 && W.SL280.vills ? W.SL280.vills() : null; return a && a.length ? a : null; } catch (e) { return null; } }
  function wrapMini() {
    if (!inWorld() || !part("mini")) return;
    var g = W.SL && W.SL.game, ow = g && g.ow;
    if (!ow || typeof ow.mini !== "function" || ow.mini.__sl282) return;
    var inner = ow.mini;
    var f = function (c, fx, fz, s, oe) {
      var r = inner.apply(this, arguments);
      if (S.off || !part("mini")) { W.__SL282mm = false; return r; }
      W.__SL282mm = r === true;
      if (r === true) { try { names(c, fx, fz, s, oe); } catch (e) { fail("mini", e); } }
      return r;
    };
    f.__sl282 = 1; f.__sl280 = inner.__sl280;   // sl2world281 keeps it on rebuild (its own() skips flagged functions)
    ow.mini = f; S.ov.push([ow, inner]);
  }
  function unwrapMini() {
    for (var i = 0; i < S.ov.length; i++) { try { if (S.ov[i][0].mini && S.ov[i][0].mini.__sl282) S.ov[i][0].mini = S.ov[i][1]; } catch (e) {} }
    S.ov = []; W.__SL282mm = false;
  }
  function names(c, fx, fz, s, oe) {
    var V = vills(); if (!V || !(s > 0)) return;
    var R = (+oe || 80), px = -fx(0) / s, pz = -fz(0) / s, yaw = 0;
    try { yaw = +W.SL.game.cam.yaw || 0; } catch (e) {}
    var view = (R - 16) / s, best = null, bd = 1e9, i;
    c.save();
    c.textAlign = "center"; c.lineWidth = 3; c.strokeStyle = "rgba(0,0,0,.7)";
    for (i = 0; i < V.length; i++) {
      var v = V[i], dx = v.x - px, dz = v.z - pz, d = Math.sqrt(dx * dx + dz * dz);
      if (d <= view) {
        var town = v.sty === "town";
        c.save(); c.translate(fx(v.x), fz(v.z)); c.rotate(-yaw);
        c.font = (town ? "bold 12px" : "11px") + " sans-serif"; c.fillStyle = town ? "#ffe39a" : "#f2ece6";
        c.strokeText(v.name, 0, 4); c.fillText(v.name, 0, 4); c.restore();
      } else if (d < bd) { bd = d; best = v; }
    }
    if (best && bd < 3000) {
      var ux = (best.x - px) / bd, uz = (best.z - pz) / bd, rr = R - 26;
      c.save(); c.translate(ux * rr, uz * rr);
      c.rotate(Math.atan2(uz, ux));
      c.fillStyle = "#ffe39a"; c.beginPath(); c.moveTo(8, 0); c.lineTo(-4, -5); c.lineTo(-4, 5); c.closePath(); c.fill();
      c.restore();
      c.save(); c.translate(ux * (rr - 14), uz * (rr - 14)); c.rotate(-yaw);
      c.font = "bold 10px sans-serif"; c.fillStyle = "#ffe39a";
      var lab = best.name + " " + (bd >= 1000 ? (Math.round(bd / 100) / 10) + " km" : Math.round(bd / 10) * 10 + " m");
      c.strokeText(lab, 0, 3); c.fillText(lab, 0, 3); c.restore();
    }
    c.restore();
    S.mini++;
  }

  /* ------------------------------------------------------------ loop (1 Hz, a few class toggles; nothing per frame) */
  function tick() {
    if (S.off) return;
    try {
      css();
      mainMenu();
      cls("sl282e", sl2() && part("era"));
      brand();
      settingsTidy();
      wrapMini();
    } catch (e) { fail("tick", e); }
  }
  var iv = W.setInterval ? W.setInterval(tick, 1000) : 0;
  if (D && D.addEventListener) {
    // settings pages re-render on click: tidy right after, not a second later
    D.addEventListener("click", function () { if (!S.off && W.setTimeout) W.setTimeout(settingsTidy, 0); }, true);
  }

  function off() {
    if (S.off) return; S.off = true;
    try { if (iv && W.clearInterval) W.clearInterval(iv); } catch (e) {}
    cls("sl282m", false); cls("sl282e", false); cls("sl282g", false);
    if (chooserSet) { W.__slStoryChooser = chooserPrev; chooserSet = false; }
    unbrand(); unwrapMini(); uninstallChain();
    try { var h = D && D.querySelectorAll ? D.querySelectorAll("[data-sl282=hid]") : []; for (var i = 0; i < h.length; i++) { h[i].style.display = ""; h[i].removeAttribute("data-sl282"); } } catch (e) {}
  }

  installChain();
  tick();
  W.SL282 = { VERSION: VERSION, killed: false, on: function () { return !S.off; }, sl2: sl2, off: off, tick: tick, home: home, names: names,
    stats: function () { return { off: S.off, errs: S.errs, last: S.last, partsOff: PARTS_OFF, sl2: sl2(), chain: chainOn, chainSets: S.chainSets,
      menuHid: S.hid, tilesHid: S.tiles, locFixed: S.loc, miniFrames: S.mini, mm: W.__SL282mm === true }; } };
})();
