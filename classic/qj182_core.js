/* qj182_core.js — SL2 Quest Journal engine (pure: no DOM, no timers). Loaded lazily by qj182.js on the first journal open.
   Node: require() it or run it in a vm; browser: sets globalThis.SL182core. Dormant in V1 (only qj182.js decides when it loads). */
(function (G) {
  "use strict";
  var CATS = [
    { id: "main", label: "Main Story", ic: "MS" },
    { id: "village", label: "Village Quests", ic: "VQ" },
    { id: "daily", label: "Daily Missions", ic: "DM" },
    { id: "weekly", label: "Weekly Missions", ic: "WM" },
    { id: "clan", label: "Clan Quests", ic: "CQ" },
    { id: "training", label: "Training", ic: "TR" },
    { id: "rogue", label: "Rogue Missions", ic: "RM" },
    { id: "legendary", label: "Legendary Quests", ic: "LQ" },
    { id: "exploration", label: "Exploration", ic: "EX" },
    { id: "events", label: "Special Events", ic: "SE" }
  ];
  var RANKS = ["D", "C", "B", "A", "S"];
  var FILTERS = [{ id: "available", label: "Available" }, { id: "active", label: "Active" }, { id: "done", label: "Completed" }];

  function catOf(m) {
    if (!m) return "village";
    if (m.type === "chain") return "legendary";
    if (m.repeat) return "daily";
    if (m.clan) return "clan";
    if (m.vx) return "village";
    if (m.type === "train" || m.type === "jutsu") return "training";
    return "village";
  }
  function lockWhy(m, title) {
    if (!m) return "";
    if (m.reqText) return String(m.reqText).split(". ")[0].replace(/\.$/, "");
    if (m.reqRank) return "Needs " + m.reqRank + " rank";
    if (m.req) return "Finish \u201c" + (title(m.req) || m.req) + "\u201d first";
    if (m.minLevel) return "Needs level " + m.minLevel;
    return "Locked";
  }
  /* classic provider: Lo (mission table), er(profile,m) -> hidden|locked|active|available|done, Kr(profile,id) -> {m,progress} */
  function classicCards(br, p) {
    var out = [];
    if (!br || !br.Lo || !p || !p.missions) return out;
    var Lo = br.Lo, title = function (id) { for (var i = 0; i < Lo.length; i++) if (Lo[i].id === id) return Lo[i].title; return ""; };
    for (var i = 0; i < Lo.length; i++) {
      var m = Lo[i], st;
      try { st = br.er(p, m); } catch (e) { st = "hidden"; }
      if (!st || st === "hidden") continue;
      var have = 0, need = Math.max(1, +m.count || 1);
      if (st === "done") have = need;
      else if (st === "active") { try { var k = br.Kr(p, m.id); have = k ? Math.min(need, +k.progress || 0) : 0; } catch (e) {} }
      out.push({
        key: "classic:" + m.id, id: m.id, provider: "classic", cat: catOf(m), title: String(m.title || m.id), desc: String(m.desc || ""),
        rank: RANKS.indexOf(m.rank) >= 0 ? m.rank : "D", minLevel: +m.minLevel || 1, state: st, lock: st === "locked" ? lockWhy(m, title) : "",
        objectives: [{ label: objLabel(m), have: have, need: need }],
        rewards: rewardsOf(m), repeat: !!m.repeat, tracked: p.missions.tracked === m.id
      });
    }
    return out;
  }
  function objLabel(m) {
    var n = +m.count || 1, t = String(m.target || "");
    switch (m.type) {
      case "talk": return "Talk to " + cap(t);
      case "collect": return "Collect " + n + " \u00d7 " + cap(t);
      case "kill": return (t === "boss" ? "Defeat the target" : "Defeat " + n + " \u00d7 " + cap(t));
      case "train": return "Training hits (" + n + ")";
      case "jutsu": return "Use jutsu (" + n + ")";
      case "chain": return "Trial stages (" + n + ")";
      default: return "Objective (" + n + ")";
    }
  }
  function cap(s) { s = String(s || ""); return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function rewardsOf(m) { var r = []; if (+m.xp) r.push({ k: "xp", v: +m.xp }); if (+m.ryo) r.push({ k: "ryo", v: +m.ryo }); return r; }
  function linkCards(has) {
    var o = [];
    if (has.m149) for (var c of ["village", "daily", "weekly"]) o.push({ key: "m149:" + c, provider: "m149", cat: c, title: "Mission HQ board", desc: "Village, daily and world assignments from Mission HQ. Opens the HQ board.", rank: "C", minLevel: 1, state: "link", lock: "", objectives: [], rewards: [], link: "m149" });
    return o;
  }
  function filterOf(st) { return st === "active" ? "active" : st === "done" ? "done" : "available"; }
  function group(cards) {
    var g = {}; for (var i = 0; i < CATS.length; i++) g[CATS[i].id] = { all: [], open: 0 };
    for (var j = 0; j < cards.length; j++) { var c = cards[j], b = g[c.cat] || g.village; b.all.push(c); if (c.state === "active" || c.state === "available") b.open++; }
    return g;
  }
  function list(cards, cat, filter) {
    var r = [];
    for (var i = 0; i < cards.length; i++) { var c = cards[i]; if (c.cat !== cat) continue; if (c.state === "link" ? filter === "available" : filterOf(c.state) === filter) r.push(c); }
    r.sort(function (a, b) { var la = a.state === "link" ? 1 : 0, lb = b.state === "link" ? 1 : 0; return la - lb || (a.state === "locked") - (b.state === "locked") || a.minLevel - b.minLevel || RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank) || (a.title < b.title ? -1 : 1); });
    return r;
  }
  function pct(c) { var h = 0, n = 0; for (var i = 0; i < (c.objectives || []).length; i++) { h += c.objectives[i].have; n += c.objectives[i].need; } return n ? Math.round(100 * h / n) : 0; }
  /* keysMig182 (virtual): never writes settings. J opens the journal only while the SL2 gate is on, light is still the
     default J and no explicit journal bind exists. An explicit keys.journal always wins. */
  function journalCode(keys) {
    keys = keys || {};
    if (typeof keys.journal === "string") return keys.journal || null;
    return keys.light === "KeyJ" ? "KeyJ" : null;
  }
  /* profile.qj (P2 native state). Pure; P1 never calls it from the game. Monotonic, never drops progress. */
  function sync(qj) {
    var o = qj && typeof qj === "object" && !Array.isArray(qj) ? qj : {};
    o.v = 1; if (!o.active || typeof o.active !== "object" || Array.isArray(o.active)) o.active = {};
    if (!o.done || typeof o.done !== "object" || Array.isArray(o.done)) o.done = {};
    if (!o.flags || typeof o.flags !== "object") o.flags = {};
    for (var id in o.done) if (o.active[id]) delete o.active[id];
    var ks = Object.keys(o.active); if (ks.length > 25) { o.orphans = o.orphans || {}; for (var i = 25; i < ks.length; i++) { o.orphans[ks[i]] = o.active[ks[i]]; delete o.active[ks[i]]; } }
    if (typeof o.track !== "string" || !o.active[o.track]) o.track = null;
    o.mig = Math.max(1, +o.mig || 0);
    return o;
  }
  G.SL182core = { CATS: CATS, RANKS: RANKS, FILTERS: FILTERS, catOf: catOf, lockWhy: lockWhy, classicCards: classicCards, linkCards: linkCards, group: group, list: list, pct: pct, journalCode: journalCode, sync: sync };
  if (typeof module !== "undefined" && module.exports) module.exports = G.SL182core;
})(typeof globalThis !== "undefined" ? globalThis : this);
