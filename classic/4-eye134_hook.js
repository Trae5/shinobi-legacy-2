/* eye134_hook.js (up134): loads at the end of <body> (classic), before game.js (a module the page adds after its status check).
   1) The ONE switch, OFF by default: on with window.__slEye134 = true or localStorage.slEye134 = "1";
      window.__slEye134 = false or localStorage.slEye134 = "0" forces it off and wins over everything.
   2) Wraps __slJN.game / __slJN.mod so the game's own tables get the original up134 names after jutsu_names ran.
      Every rename is recorded and undone by __SL134hook.restore() (game.js strings are never edited). */
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : globalThis;
  if (W.__SL134hook) return;
  function on() {
    var ls = null;
    try { ls = W.localStorage ? W.localStorage.getItem("slEye134") : null; } catch (e) {}
    if (W.__slEye134 === false || ls === "0") return false;      /* off always wins */
    return W.__slEye134 === true || ls === "1";
  }
  var undo = [], R = null, mods = {};
  function set(o, k, v) { if (!o || typeof o !== "object" || v == null) return; if (o[k] === v) return; undo.push([o, k, Object.prototype.hasOwnProperty.call(o, k), o[k]]); o[k] = v; }
  function applyGame(T) {
    var D = W.__SL134data; if (!D || !T) return;
    var G = D.GAME_RENAME, pt = T.DOJUTSU || {}, sa = T.EVOS || [], J = T.JUTSU || {}, C = T.CLANS || null;
    Object.keys(G.pt).forEach(function (k) { var e = pt[k], r = G.pt[k]; if (!e) return; set(e, "name", r.name); set(e, "desc", r.desc); if (e.shortName != null) set(e, "shortName", r.name); });
    var FX = D.EVO_FX || {};
    sa.forEach(function (e) { if (e && G.sa[e.id]) { set(e, "name", G.sa[e.id]); if (FX[e.id]) set(e, "fx", FX[e.id]); } });
    Object.keys(G.jutsu).forEach(function (k) { var e = J[k], r = G.jutsu[k]; if (!e) return; set(e, "name", r.name); if (r.desc && e.desc != null) set(e, "desc", r.desc); });
    if (C) Object.keys(G.clan).forEach(function (k) { var e = C[k], r = G.clan[k]; if (!e) return; set(e, "name", r.name); if (typeof e.abilities === "string") set(e, "abilities", r.abilities); });
  }
  function applyMod(name, T) {
    var D = W.__SL134data; if (!D || !T) return;
    var G = D.GAME_RENAME.pt;
    if (name === "dojutsu2" && T.NAMES) Object.keys(G).forEach(function (k) { if (T.NAMES[k] != null) set(T.NAMES, k, G[k].name); });
    if (name === "eyecat" && T.STATIC) Object.keys(G).forEach(function (k) { var e = T.STATIC[k]; if (e) { set(e, "name", G[k].name); if (e.desc != null) set(e, "desc", G[k].desc); } });
  }
  function wrap() {
    var JN = W.__slJN; if (!JN || JN.__e134) return !!JN;
    var g0 = JN.game, m0 = JN.mod;
    JN.game = function (T) { var r = g0.apply(this, arguments); try { R = T; if (on()) applyGame(T); } catch (e) { try { console.warn("eye134 names", e); } catch (x) {} } return r; };
    JN.mod = function (name, T) { var r = m0.apply(this, arguments); try { mods[name] = T; if (on()) applyMod(name, T); } catch (e) {} return r; };
    JN.__e134 = true; return true;
  }
  wrap();
  W.__SL134hook = {
    on: on, tables: function () { return R; }, mods: mods, count: function () { return undo.length; },
    /* used by __SL134.off(): put every renamed field back exactly as it was */
    restore: function () { for (var i = undo.length - 1; i >= 0; i--) { var u = undo[i]; if (u[2]) u[0][u[1]] = u[3]; else delete u[0][u[1]]; } undo.length = 0; },
    reapply: function () { if (R) applyGame(R); Object.keys(mods).forEach(function (k) { applyMod(k, mods[k]); }); },
    _wrap: wrap
  };
})();
