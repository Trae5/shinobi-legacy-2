// village146.js - up146 "Village choice at character creation" + "Rogue Path inside the Village panel" (Shinobi Legacy: Remastered).
// Loaded by one <!--v146--> hook in index.html, right after village140.js. Adds nothing to saves and changes no game code.
//  1. Gate: the Village 3.0 button, panel, ceremony bar, toasts and bubbles (village140.js) and everything from the
//     Rogue Path (rogue139.js: its button, panel, toasts, cinematic) only show while you are actually playing
//     (window.SL.playing with a profile, no creator or loading screen open). Title, main menu, loading and character
//     creation never show them. The main menu itself is untouched.
//  2. Rogue Path entry: the separate floating Rogue button is hidden for good; the Rogue Path (leave the village,
//     rogue status, ranks, contracts...) opens from a "Rogue Path" section in the in-game Village panel (Home tab).
//     Same rogue139 window and server, so rogue saves and server state are untouched. If the Village system is off,
//     the old Rogue button stays as the only way in, but still in-game only.
//  3. Creation: the starting village you pick in character creation (create2 "Origin" tab, or the classic creator)
//     already sets your home village and where you spawn. This file makes that same pick your village citizenship:
//     the first time the new shinobi is in the game, it sends the existing server action "citizen.set" for that village.
//  4. Existing characters: home village and save stay as they are. If the account has no citizenship yet, it gets
//     the citizenship of the current home village automatically (once). Changing it later stays in the in-game
//     Village panel, under the village140 rules (14-day change cooldown, office holders and candidates can't move).
// Citizenship lives on the server per wallet account (village140 rules), so it is shared by every shinobi on the device.
// This file never writes window.SL.profile (home village) or any save.
// Kill switch: localStorage "sl146" = "off" (gate, rogue move and sync all off; village140/rogue139 behave like m201).
(function () {
  "use strict";
  var G = typeof globalThis !== "undefined" ? globalThis : this;
  var SHORT = { leaf: "Hidden Leaf", sand: "Sunveil", mist: "Hidden Mist", cloud: "Hidden Cloud", stone: "Hidden Stone" };
  var V140UI = [".v140-fab", ".v140-panel", ".v140-cer", ".v140-toast", ".v140-bubble"];
  var R139UI = [".r139-fab", ".r139-panel", ".r139-toast", ".r139-cine"];
  var STOP = { "bad village": 1, citizenship_cooldown: 1, holds_office: 1, is_candidate: 1, banned: 1 };

  /* ================= pure core (also used by up146/test in Node) ================= */
  var Core = {
    VERSION: "up146",
    VIDS: ["leaf", "sand", "mist", "cloud", "stone"],
    SHORT: SHORT,
    V140UI: V140UI,
    R139UI: R139UI,
    // off-game: nothing from the village or rogue systems. Always: no separate Rogue button while the Village panel is the way in.
    CSS: V140UI.concat(R139UI).map(function (s) { return "body:not(.sl146-play) " + s; }).join(",") + "{display:none!important}" +
      "body.sl146-v140 .r139-fab{display:none!important}" +
      ".sl146-rg{margin-top:10px;padding:8px 10px;border:1px solid #5a1a22;border-radius:10px;background:rgba(40,10,14,.55)}" +
      ".sl146-rg p{margin:4px 0;font-size:12px;color:#d9c9c9}.sl146-rg .v140-b{border-color:#c8102e}",
    HINT: "This is your home village: you start and spawn here, and you become its citizen.",
    MAX_TRIES: 8,
    RETRY_MS: 30000,
    off: function (W) { try { return !!(W.localStorage && W.localStorage.getItem("sl146") === "off"); } catch (e) { return false; } },
    isVid: function (v) { return typeof v === "string" && Core.VIDS.indexOf(v) >= 0; },
    creatorOpen: function (D) { try { return !!(D && (D.getElementById("cr95") || D.getElementById("creator"))); } catch (e) { return false; } },
    loading: function (D) { try { return !!(D && (D.getElementById("ccLoading") || D.getElementById("slEnter"))); } catch (e) { return false; } },
    // true only while a shinobi is really in the world (not title, main menu, loading or character creation)
    inGame: function (W) {
      try {
        var SL = W.SL; if (!SL || SL.playing !== true || !SL.profile) return false;
        if (SL.menuOpen === true) return false;
        if (Core.creatorOpen(W.document) || Core.loading(W.document)) return false;
        return true;
      } catch (e) { return false; }
    },
    key: function (p) { return p ? String(p.name || "") + "|" + String(p.clan || "") : ""; },
    fresh: function (p) { return !!p && (p.level == null || p.level <= 1) && !(p.xp > 0); },
    // what to do for this profile: { op: "set", vid, why } or { op: "none", why }
    decide: function (o) {
      var p = o && o.profile; if (!p || !Core.isVid(p.village)) return { op: "none", why: "no_home" };
      var me = o.me; if (!me) return { op: "none", why: "wait" };
      var cit = me.cit && me.cit.vid;
      if (o.created) return cit === p.village ? { op: "none", why: "same" } : { op: "set", vid: p.village, why: "created" };
      if (!cit) return { op: "set", vid: p.village, why: "existing" };
      return { op: "none", why: "keep" };
    },
    // server answer -> "done" (citizenship matches), "stop" (a village140 rule says no: never retry), "retry" (try later)
    classify: function (s, j) {
      if (s === 200 && j && j.ok === true && j.live !== false) return "done";
      if (s === 200 && j && j.live === false) return "retry";     // village system not live yet
      var e = j && (j.err || j.error);
      if (s === 400 && e && STOP[e]) return "stop";
      if (s === 400) return "stop";                                // any other rule refusal: leave it to the Village panel
      return "retry";                                              // 0 offline, 401/403 wallet not ready, 409, 429, 5xx
    },
    okText: function (vid, why) { var s = SHORT[vid] || vid; return why === "created" ? "Welcome, citizen of " + s + "." : "You're a citizen of your home village, " + s + "."; },
    stopText: function (err, vid) {
      var s = SHORT[vid] || vid;
      if (err === "citizenship_cooldown") return "Your citizenship stays as it is for now. You can switch to " + s + " in the Village panel once the change cooldown ends.";
      if (err === "holds_office" || err === "is_candidate") return "You hold an office or are running in an election, so your citizenship stays as it is.";
      return "";
    },
    // one short status line for the Rogue Path section in the Village panel
    rogueLine: function (st, RG) {
      if (!st) return "Leave your village and walk the Rogue Path, or check your rogue status.";
      if (st.rogue !== true) return "You are a loyal shinobi. The Rogue Path lets you leave your village and become a rogue.";
      var rk = RG && typeof RG.rankOf === "function" ? RG.rankOf(st.rep || 0) : null;
      return "You are a rogue shinobi" + (rk ? ", rank " + rk.id + " \u00b7 " + rk.title : "") + (st.from ? ", formerly of " + (SHORT[st.from] || st.from) : "") + ".";
    },
    rogueOn: function (W) { try { var A = W.__slRogue139; return !!(A && typeof A === "object" && A.on === true && typeof A.open === "function"); } catch (e) { return false; } }
  };
  G.__slVillage146Core = Core;

  /* ================= in-game runtime ================= */
  if (typeof window === "undefined" || !window.document || window.__slVillage146NoAuto) return;
  var W = window, D = W.document;
  if (W.__slVillage146) return;
  var R = W.__slVillage146 = { core: Core, err: null, last: null, created: false, tries: {}, next: {}, busy: false };

  function lsGet(k) { try { return JSON.parse(W.localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function lsSet(k, v) { try { W.localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var styled = false;
  function style() { if (styled || !D.head) return; styled = true; var s = D.createElement("style"); s.id = "sl146css"; s.textContent = Core.CSS; D.head.appendChild(s); }
  function v140() { return W.__slVillage140 || null; }
  function c140() { return G.__slVillage140Core || null; }
  function on140() { try { var C = c140(); return !!(C && C.switchOn(W)); } catch (e) { return false; } }
  function toast(t) { if (!t || !D.body) return; var e = D.createElement("div"); e.className = "v140-toast"; e.textContent = t; D.body.appendChild(e); setTimeout(function () { try { e.remove(); } catch (er) {} }, 4200); }
  function mark(k) { var seen = lsGet("sl146s") || {}; if (!seen[k]) { seen[k] = 1; lsSet("sl146s", seen); } }

  // hint under the starting-village choice in both creators (only when the village system is on)
  function hint() {
    if (!on140()) return;
    var cr = D.getElementById("cr95");
    if (cr && cr.getAttribute("data-mode") === "new") {
      var left = D.getElementById("cr95Left");
      if (left && left.querySelector("[data-village]") && !left.querySelector(".sl146hint")) { var p = D.createElement("p"); p.className = "cr95Fine sl146hint"; p.textContent = Core.HINT; left.appendChild(p); }
    }
    var cv = D.querySelector && D.querySelector("#creator .ccVill");
    if (cv && !cv.querySelector(".sl146hint")) { var s = D.createElement("span"); s.className = "sl146hint"; s.textContent = " " + Core.HINT; cv.appendChild(s); }
  }

  // citizenship follows the creation pick (new shinobi) or the home village (existing shinobi without citizenship)
  function sync() {
    var V = v140(), C = c140(); if (!V || !V.on || !C || V.offline || R.busy) return;
    var p = W.SL && W.SL.profile, k = Core.key(p); if (!k) return;
    var seen = lsGet("sl146s") || {};
    var created = R.created && Core.fresh(p);
    if (seen[k] && !created) { R.created = false; return; }   // a brand-new shinobi with a reused name still gets its pick
    var d = Core.decide({ profile: p, me: V.me, created: created }); R.last = d;
    if (d.op === "none") { if (d.why !== "wait") { mark(k); R.created = false; } return; }
    var now = Date.now(); if ((R.next[k] || 0) > now) return;
    if ((R.tries[k] || 0) >= Core.MAX_TRIES) return;            // give up for this session; next session tries again
    var b = C.base(W); if (!b) return;
    R.tries[k] = (R.tries[k] || 0) + 1; R.busy = true;
    fetch(b + "/api/village/act", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(C.body(W, { op: "citizen.set", args: { vid: d.vid } })), cache: "no-store" })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }, function () { return { s: r.status, j: null }; }); }, function () { return { s: 0, j: null }; })
      .then(function (x) {
        R.busy = false;
        var c = Core.classify(x.s, x.j);
        if (c === "done") {
          mark(k); R.created = false; R.err = null;
          if (V.me) V.me.cit = (V.me.cit && V.me.cit.vid === d.vid) ? V.me.cit : { vid: d.vid, since: Date.now() };
          if (x.j.view) V.view = x.j.view;
          if (!x.j.same) toast(Core.okText(d.vid, d.why));
        } else if (c === "stop") {
          mark(k); R.created = false; R.err = (x.j && (x.j.err || x.j.error)) || ("http " + x.s);
          if (d.why === "created") toast(Core.stopText(R.err, d.vid));
        } else { R.err = (x.j && (x.j.err || x.j.error)) || ("http " + x.s); R.next[k] = Date.now() + Core.RETRY_MS; }
      });
  }

  // "Rogue Path" section at the end of the Village panel's Home tab (the only way into rogue139 while the Village system is on)
  function rogueSection() {
    var vOk = !!(v140() && v140().on && D.querySelector(".v140-fab"));
    if (D.body) D.body.classList.toggle("sl146-v140", vOk && Core.rogueOn(W));
    if (!vOk || !Core.rogueOn(W)) return;
    var panel = D.querySelector(".v140-panel"); if (!panel || panel.style.display === "none") return;
    var first = panel.querySelector(".v140-tabs .v140-tab"); if (!first || !first.classList.contains("on")) return;   // Home tab only
    var body = panel.querySelector(".v140-body"); if (!body || !body.querySelector(".v140-row") || body.querySelector(".sl146-rg")) return;
    var A = W.__slRogue139, box = D.createElement("div"); box.className = "sl146-rg";
    var t = D.createElement("div"); t.className = "v140-sec"; t.textContent = "Rogue Path"; box.appendChild(t);
    var p = D.createElement("p"); p.textContent = Core.rogueLine(A.state && A.state(), A.core); box.appendChild(p);
    var b = D.createElement("button"); b.type = "button"; b.className = "v140-b"; b.textContent = "Open the Rogue Path";
    b.addEventListener("click", function (ev) { ev.stopPropagation(); var x = panel.querySelector(".v140-x"); if (x) x.click(); try { A.open(); } catch (e) { R.err = String(e); } });
    box.appendChild(b); body.appendChild(box);
  }

  var mo = null;
  function watchPanel() {
    if (mo || typeof MutationObserver === "undefined") return;
    var panel = D.querySelector(".v140-panel"); if (!panel) return;
    mo = new MutationObserver(function () { try { rogueSection(); } catch (e) { R.err = String(e); } });
    mo.observe(panel, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class"] });
  }

  setInterval(function () {
    try {
      if (Core.off(W)) { if (D.body) { D.body.classList.add("sl146-play"); D.body.classList.remove("sl146-v140"); } return; }
      style();
      if (Core.creatorOpen(D)) { var cr = D.getElementById("cr95"); if (!cr || cr.getAttribute("data-mode") === "new") R.created = true; hint(); }
      var g = Core.inGame(W); if (D.body) D.body.classList.toggle("sl146-play", g);
      watchPanel(); rogueSection();
      if (g) sync();
    } catch (e) { R.err = String(e); }
  }, 500);
})();
