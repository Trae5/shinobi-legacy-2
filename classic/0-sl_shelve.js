/* up112: the Soul Society (Bleach) world and the Colossus (TETSUGAMI) are SHELVED, not deleted. Classic script, loaded
   from <head> before every other game script, so it runs before index.html's SL_BLEACH_OPEN line and before colossus*.js.
   THE SWITCHES (each default OFF, the two constants below):
     SL_BLEACH_ENABLED   OFF: SL_BLEACH_OPEN is pinned to false for everyone (owner and test servers too), so the world
                         switch refuses, the clan roll and clan list stay on the shinobi clans (as game.js already does
                         while locked), and the world buttons, the world picker tile, the Soul Society cosmetics button,
                         the owner's Soul Society cards, the 7 Soul Society clans in the owner clan lists and the Mark
                         Catalog's Bleach line are hidden. A player whose save holds a Soul Society clan keeps it in the
                         save (game.js moves it to profile.bleach.clan, as before) and sees "held for later" with the
                         free clan re-spin that game.js already gives.
                         ON: nothing here runs; index.html's own SL_BLEACH_OPEN value applies exactly as before.
     SL_COLOSSUS_ENABLED OFF: window.__slColossus = false and window.__slColossusNoBoot = true before colossus.js and
                         colossus_hud.js load, so neither boots: no seal stones, drops, prompts, HUD, markers or mech.
                         profile.colossus and localStorage slColossus_v1 stay in the save untouched.
                         ON: both flags are left unset, exactly as before.
   To turn one back on: change its constant to true (or set window.SL_BLEACH_ENABLED / window.SL_COLOSSUS_ENABLED = true
   before this script runs, as the tests do). Nothing here changes saves, the server, versions or the update log. */
(function () {
  var SL_BLEACH_ENABLED_DEFAULT = false;
  var SL_COLOSSUS_ENABLED_DEFAULT = false;
  var W = typeof window !== "undefined" ? window : globalThis;
  var BL = typeof W.SL_BLEACH_ENABLED === "boolean" ? W.SL_BLEACH_ENABLED : SL_BLEACH_ENABLED_DEFAULT;
  var CZ = typeof W.SL_COLOSSUS_ENABLED === "boolean" ? W.SL_COLOSSUS_ENABLED : SL_COLOSSUS_ENABLED_DEFAULT;
  W.SL_BLEACH_ENABLED = BL; W.SL_COLOSSUS_ENABLED = CZ;
  var ST = W.__slShelve112 = { v: "up112", bleach: BL, colossus: CZ, openAsked: [], fixed: 0, hidden: 0, tidy: function () { return 0; } };
  if (!CZ) { W.__slColossus = false; W.__slColossusNoBoot = true; }
  if (BL) return;
  /* 1. the lock: SL_BLEACH_OPEN reads false whatever index.html or the owner panel's per-tab chips write */
  try {
    Object.defineProperty(W, "SL_BLEACH_OPEN", { configurable: true, enumerable: true,
      get: function () { return false; }, set: function (v) { ST.openAsked.push(v); } });
  } catch (e) { try { W.SL_BLEACH_OPEN = false; } catch (e2) {} }
  /* 2. what is hidden */
  var CLANS = ["shiba", "kuchiki", "shihoin", "shihoinroyal", "kurosaki", "ishida", "royalsoul"];
  var sel = ["[data-world=bleach]", "#btnWorld", "#gmWorld", "#ux98Btn", "li[data-k=bleach]", ".sl112off", "[data-bleach]"];
  for (var i = 0; i < CLANS.length; i++) sel.push("[data-clan-toggle=" + CLANS[i] + "]", "[data-force=" + CLANS[i] + "]");
  ST.css = sel.join(",") + "{display:none!important}";
  try {
    var d = W.document;
    if (d && d.createElement) {
      var s = d.createElement("style"); s.id = "slShelve112"; s.textContent = ST.css;
      (d.head || d.documentElement).appendChild(s);
    }
  } catch (e) {}
  /* 3. text: toasts and notes that would name the shelved world */
  var HELD = "\uD83C\uDF0D Your old clan is held for later and kept in your save. Free spin for a ninja clan";
  var LOCK = "\uD83D\uDD12 This world is held for later.";
  var RULES = [
    [/^.*moved to your Soul Society clan slot\. Free spin for a ninja clan.*$/, HELD],
    [/^.*is kept for its own world\. Free spin for a ninja clan.*$/, HELD],
    [/^.*The Bleach world is locked for now\. Coming soon!.*$/, LOCK],
    [/^.*Bleach world could not load.*$/, LOCK],
    [/, and every mark is silent in the Bleach world\./, "."]
  ];
  function fix(t) { var o = String(t); for (var i = 0; i < RULES.length; i++) o = o.replace(RULES[i][0], RULES[i][1]); return o; }
  function kidsOf(e) { var k = e.childNodes || e.children || []; var a = []; for (var i = 0; i < k.length; i++) a.push(k[i]); return a; }
  function fixEl(e) {
    var kids = kidsOf(e), did = false, hasEl = false;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k.nodeType === 1) hasEl = true;
      else if (k.nodeType === 3) { var t = k.textContent, n = fix(t); if (n !== t) { k.textContent = n; did = true; } }
    }
    if (!did && !hasEl) { var t2 = e.textContent, n2 = fix(t2); if (n2 !== t2) { e.textContent = n2; did = true; } }
    if (did) ST.fixed++;
    return did;
  }
  var BAD = /Soul Society|Bleach/;
  function tidy(root) {
    var n = 0;
    try {
      if (!root || !root.querySelectorAll) return 0;
      var list = root.querySelectorAll(".toast, .mcNote");
      if (root.classList && (root.classList.contains("toast") || root.classList.contains("mcNote"))) list = [root].concat([].slice.call(list));
      for (var i = 0; i < list.length; i++) if (fixEl(list[i])) n++;
      var cards = root.querySelectorAll(".adCard");
      if (root.classList && root.classList.contains("adCard")) cards = [root].concat([].slice.call(cards));
      for (var j = 0; j < cards.length; j++) {
        var c = cards[j], h = c.querySelector && c.querySelector("h3");
        if (h && BAD.test(String(h.textContent)) && !c.classList.contains("sl112off")) { c.classList.add("sl112off"); if (c.style) c.style.display = "none"; ST.hidden++; n++; }
      }
    } catch (e) {}
    return n;
  }
  ST.tidy = tidy; ST.fix = fix;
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
