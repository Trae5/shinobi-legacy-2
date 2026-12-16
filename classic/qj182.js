/* qj182.js — SL2 Quest Journal glue (m239). DORMANT IN V1: "these is for SL2 so this is hidden till we drop SL2" (Ricky).
   On only when localStorage.slQJ === "1", the owner bypass (window.__slOwnerPass === 1) or the SL2 launch flag
   (window.__SL2live === true). Kill switch localStorage.slQJ = "0" (or "off"): nothing is defined, game.js runs the m238 paths.
   Off (the V1 default): J stays light attack, no toast, no key migration, nothing loads, no DOM, no timers, no listeners.
   keysMig182 is virtual: saved settings are never rewritten, so turning the gate off gives back m238 keys exactly. */
(function () {
  "use strict";
  var W = window, V = "qj182";
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  function lss(k, v) { try { W.localStorage.setItem(k, v); } catch (e) {} }
  var flag = ls("slQJ");
  if (flag === "0" || flag === "off") { W.SL182 = { on: function () { return false; }, killed: true }; return; }
  function on() { return flag === "1" || W.__slOwnerPass === 1 || W.__SL2live === true; }
  W.__SL182 = 1;
  var api = W.SL182 = { on: on, killed: false, state: { cat: "main", filter: "available", sel: {}, scroll: {} }, open: false, refresh: function () { flag = ls("slQJ"); } };

  function bridge() { var S = W.SL; return S && S.qj182; }
  function toast(t) { try { var b = bridge(); b && b.B && b.B.emit("toast", { text: t, kind: "info" }); } catch (e) {} }

  /* game.js asks this first in actionForCode(code). null = the m238 answer. */
  W.__SL182act = function (code, keys) {
    if (code !== "KeyJ" && !(keys && typeof keys.journal === "string" && keys.journal && code === keys.journal)) return null;
    if (!on()) return null;
    var jc = typeof keys.journal === "string" ? (keys.journal || null) : (keys && keys.light === "KeyJ" ? "KeyJ" : null);
    if (code !== jc) return null;
    if (ls("slKeysMig182") !== "1" && W.SL && W.SL.playing) { lss("slKeysMig182", "1"); toast("J now opens the Quest Journal. Light attack stays on left click."); }
    return "journal";
  };
  /* game.js openMenu("missions") asks this first. */
  W.SL182om = function (s, P) { if (!on() || (P && P.qjBypass)) return false; W.SL182open(true); return true; };

  var loading = null;
  function load() {
    if (W.SL182ui && W.SL182core) return Promise.resolve();
    if (loading) return loading;
    var files = ["qj182_core.js", "qj182_ui.js"];
    var ld = W.__SL182load || function (f) { return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = f + "?v=" + V; s.onload = function () { res(); }; s.onerror = function () { s.remove(); rej(new Error(f)); }; document.head.appendChild(s); }); };
    loading = files.reduce(function (p, f) { return p.then(function () { return ld(f); }); }, Promise.resolve()).catch(function (e) { loading = null; throw e; });
    return loading;
  }
  W.SL182open = function (fromMenu) {
    if (!on()) return;
    var S = W.SL; if (!S || !S.playing) return;
    if (api.open) { W.SL182ui && W.SL182ui.close(); return; }
    if (S.menuOpen) { try { S.closeMenu(); } catch (e) {} }
    load().then(function () { if (!api.open && S.playing) W.SL182ui.open(api, S); }, function () { toast("Quest Journal could not load. Try again."); });
  };
})();
