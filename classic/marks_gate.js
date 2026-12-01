/* up113: the Mystic Marks are SHELVED, not deleted. Classic script, loaded from <head> right after sl_shelve.js (up112),
   so it runs before game.js imports marks.js and before marks_body.js loads.
   THE SWITCH (default OFF, the constant below):
     SL_MARKS_ENABLED  OFF: window.__slMarksOff = true, so marks.js boot() returns at once (one guard line, up113):
                       no keybind, no HUD button, no tick, no mkx.js unlock encounters or discovery, no stat / jutsu /
                       control modifiers (__SL2statMod, __SL2jmod, __SL2markMod, __SL2mkix are never set), no body
                       mark, aura or sound, no multiplayer mark sync, Kurogami included.
                       window.__mbNoBoot = true, so marks_body.js (body marks, also on other players) never starts.
                       window.__slGmMarks = false, so the Shinobi Menu has no Marks tile and refuses mark equips.
                       window.__SL2marks reads null (the loaded module is kept aside in __slMarks113.mod), so the Mark
                       Catalog, lore cards, the owner panel and the main menu equip path see no marks module.
                       Hidden: the Mark Catalog buttons and modal, #mkHud / #mkBtn / #mkKgFlash, the owner panel's
                       Powers > Marks chip and its Mystic Marks card, and the "Mystic Mark" key binding row.
                       profile.mm (owned marks, equip state, signatures, cooldowns) is never read or written, so it
                       stays in the save byte for byte.
                       ON: nothing here runs; marks work exactly as before.
   To turn it back on: change the constant to true (or set window.SL_MARKS_ENABLED = true before this script runs, as
   the tests do). Nothing here changes saves, the server, versions or the update log. */
(function () {
  var SL_MARKS_ENABLED_DEFAULT = false;
  var W = typeof window !== "undefined" ? window : globalThis;
  var ON = typeof W.SL_MARKS_ENABLED === "boolean" ? W.SL_MARKS_ENABLED : SL_MARKS_ENABLED_DEFAULT;
  W.SL_MARKS_ENABLED = ON;
  var ST = W.__slMarks113 = { v: "up113", marks: ON, mod: null, blocked: 0, hidden: 0, tidy: function () { return 0; } };
  if (ON) return;
  /* 1. the gates the game already reads */
  W.__slMarksOff = true; W.__mbNoBoot = true; W.__slGmMarks = false;
  try {
    Object.defineProperty(W, "__SL2marks", { configurable: true, enumerable: true,
      get: function () { return null; }, set: function (v) { ST.mod = v || null; } });
  } catch (e) { try { W.__SL2marks = null; } catch (e2) {} }
  /* 2. what is hidden */
  var sel = ["#btnMarkCat", "#btnMarkCatC", "#mmMarkCatModal", "#mkHud", "#mkBtn", "#mkKgFlash", "#mkInfo",
    "[data-adsub=\"powers:marks\"]", "[data-fid=\"k:mark\"]", ".fsRow[aria-label^=\"Mystic Mark\"]", ".sl113off"];
  ST.css = sel.join(",") + "{display:none!important}";
  try {
    var d = W.document;
    if (d && d.createElement) {
      var s = d.createElement("style"); s.id = "slMarks113"; s.textContent = ST.css;
      (d.head || d.documentElement).appendChild(s);
    }
  } catch (e) {}
  /* 3. the Mark Catalog buttons do nothing even if something shows them */
  var CAT = { btnMarkCat: 1, btnMarkCatC: 1 };
  function onClick(ev) {
    try {
      var t = ev && ev.target, n = 0;
      while (t && n++ < 6) { if (t.id && CAT[t.id]) { ev.preventDefault && ev.preventDefault(); ev.stopImmediatePropagation && ev.stopImmediatePropagation(); ev.stopPropagation && ev.stopPropagation(); ST.blocked++; return; } t = t.parentNode; }
    } catch (e) {}
  }
  try { W.addEventListener && W.addEventListener("click", onClick, true); } catch (e) {}
  /* 4. owner panel card and the key binding row (for browsers without :has) */
  var BAD = /Mystic Mark/;
  function hide(e) { if (e && e.classList && !e.classList.contains("sl113off")) { e.classList.add("sl113off"); if (e.style) e.style.display = "none"; ST.hidden++; return 1; } return 0; }
  function tidy(root) {
    var n = 0;
    try {
      if (!root || !root.querySelectorAll) return 0;
      var cards = [].slice.call(root.querySelectorAll(".adCard"));
      if (root.classList && root.classList.contains("adCard")) cards.unshift(root);
      for (var j = 0; j < cards.length; j++) {
        var c = cards[j], h = c.querySelector && c.querySelector("h3");
        if (h && BAD.test(String(h.textContent))) n += hide(c);
      }
      var keys = [].slice.call(root.querySelectorAll("[data-action=mark]"));
      if (root.getAttribute && root.getAttribute("data-action") === "mark") keys.unshift(root);
      for (var k = 0; k < keys.length; k++) {
        var p = keys[k], up = 0;
        while (p && up++ < 4 && !(p.classList && (p.classList.contains("s2Card") || p.classList.contains("fsRow")))) p = p.parentNode;
        n += hide(p && p.classList && (p.classList.contains("s2Card") || p.classList.contains("fsRow")) ? p : keys[k]);
      }
    } catch (e) {}
    return n;
  }
  ST.tidy = tidy;
  try {
    var D = W.document;
    if (D && typeof W.MutationObserver === "function") {
      var mo = new W.MutationObserver(function (ms) {
        var seen = 0;
        for (var i = 0; ms && i < ms.length; i++) {
          var a = ms[i].addedNodes || [];
          for (var j = 0; j < a.length; j++) {
            var x = a[j]; if (!x) continue;
            if (x.nodeType === 1) { tidy(x); seen++; }
            else if (x.nodeType === 3 && x.parentNode && x.parentNode.nodeType === 1) { tidy(x.parentNode); seen++; }
          }
        }
        if (!seen && D.body) tidy(D.body);
      });
      var start = function () { if (D.body) { mo.observe(D.body, { childList: true, subtree: true }); tidy(D.body); } };
      D.body ? start() : D.addEventListener && D.addEventListener("DOMContentLoaded", start);
    }
  } catch (e) {}
})();
