/* core255.js (qj255): SL2 stat math, pure and shared. Same file runs in the browser (window.SL2Core) and in node or
   the worker (module.exports / a pasted copy). No DOM, no timers, no listeners, no state except small caches.
   Every number comes from cfg255.js (window.SL2CFG). Client results are for display; the server module (srv208)
   runs this same code to decide what is allowed. */
(function (root, f) {
  if (typeof module === "object" && module.exports) module.exports = f(require("./cfg255.js"));
  else root.SL2Core = f(root.SL2CFG);
})(typeof self !== "undefined" ? self : this, function (C) {
  "use strict";
  var K = C.keys;
  function num(v, d) { v = Number(v); return isFinite(v) ? v : (d || 0); }
  function int0(v) { return Math.max(0, Math.floor(num(v))); }
  function lvl(v) { return Math.min(C.maxLevel, Math.max(C.startLevel, Math.floor(num(v, 1)))); }

  // ------------------------------------------------------------ level, XP, title
  function xpFor(n) { n = lvl(n); var X = C.xp, f = X.tailFrom && n >= X.tailFrom ? 1 + (X.tailMul || 0) * (n - X.tailFrom) / Math.max(1, C.maxLevel - X.tailFrom) : 1; return Math.round((X.b + X.a * Math.pow(n, X.p)) * f); }
  var cum = null;
  function xpTotal(L) {   // XP from level 1 to reach level L
    if (!cum) { cum = [0, 0]; for (var i = 1; i < C.maxLevel; i++) cum[i + 1] = cum[i] + xpFor(i); }
    return cum[lvl(L)];
  }
  function title(L) { L = lvl(L); var t = C.titles[0][1]; for (var i = 0; i < C.titles.length; i++) if (L >= C.titles[i][0]) t = C.titles[i][1]; return t; }
  function xpInfo(level, xp) {
    var L = lvl(level), need = xpFor(L), max = L >= C.maxLevel, x = Math.min(int0(xp), need);
    return { level: L, xp: x, need: need, left: max ? 0 : Math.max(0, need - x), pct: max ? 100 : Math.min(100, Math.floor(x * 100 / need)), max: max, title: title(L) };
  }
  function pointsFor(level) { return (lvl(level) - C.startLevel) * C.pointsPerLevel; }
  function rewardsUpTo(L) { L = lvl(L); return C.rewards.filter(function (r) { return r.lv <= L; }); }
  function nextReward(L) { L = lvl(L); for (var i = 0; i < C.rewards.length; i++) if (C.rewards[i].lv > L) return C.rewards[i]; return null; }

  // ------------------------------------------------------------ caps
  function eff(v) { v = Math.min(C.hard, int0(v)); if (v <= C.soft) return v; var e = C.soft, lo = C.soft, T = C.dimTiers || [[C.hard, C.dimRate || 0.5]]; for (var i = 0; i < T.length && v > lo; i++) { var hi = Math.min(v, T[i][0]); e += (hi - lo) * T[i][1]; lo = T[i][0]; } return Math.round(e * 100) / 100; }
  function total(st) { var n = 0; for (var i = 0; i < K.length; i++) n += int0(st && st[K[i]]); return n; }

  // ------------------------------------------------------------ milestones
  function msIdx(v) { v = int0(v); var m = 0; for (var i = 0; i < C.milestones.length; i++) if (v >= C.milestones[i]) m = i + 1; return m; }
  function msInfo(v) {
    v = int0(v); var i = msIdx(v), M = C.milestones, prev = i ? M[i - 1] : 0, nx = i < M.length ? M[i] : null;
    return { reached: i, name: i ? C.msNames[i - 1] : "", next: nx, nextName: nx ? C.msNames[i] : "", need: nx ? nx - v : 0,
      pct: nx ? Math.floor((v - prev) * 100 / (nx - prev)) : 100, value: v, hard: C.hard };
  }
  var fxKey = "", fxObj = null;
  function fx(st) {
    var key = "", i, j, k;
    for (i = 0; i < K.length; i++) key += msIdx(st && st[K[i]]);
    if (key === fxKey && fxObj) return fxObj;
    var f = { levels: {} };
    C.mulKeys.forEach(function (m) { f[m] = 1; }); C.addKeys.forEach(function (a) { f[a] = 0; });
    for (i = 0; i < K.length; i++) {
      k = K[i]; var L = +key[i], rows = C.msFx[k] || []; f.levels[k] = L;
      for (j = 0; j < L && j < rows.length; j++) for (var q in rows[j]) f[q] = (f[q] === undefined ? 0 : f[q]) + rows[j][q];
    }
    f.seeVeil = f.seeVeil > 0;
    f.chargeEff = Math.min(C.chargeEffCap, f.chargeEff); f.control = Math.min(C.controlCap, f.control);
    // v1 keys kept so combat254.js keeps working (Stamina is gone: neutral values)
    f.sRegen = 1; f.sMax = 1; f.spd = 1; f.sprint = 1; f.cRegen = 1; f.hRegen = 1;
    fxKey = key; fxObj = Object.freeze(f); return fxObj;
  }

  // ------------------------------------------------------------ build recognition
  function build(st) {
    var T = total(st), v = {}, i;
    for (i = 0; i < K.length; i++) v[K[i]] = int0(st && st[K[i]]);
    var top = K.slice().sort(function (a, b) { return v[b] - v[a] || K.indexOf(a) - K.indexOf(b); });
    function out(b, key) { return { id: b.id, name: b.name, desc: b.desc, key: key }; }
    if (T < C.buildMin.total) return out(C.hybrid, top.slice(0, 2));
    var B = C.balanced, mean = T / K.length, even = T >= B.minTotal;
    for (i = 0; i < K.length; i++) if (v[K[i]] < mean * B.minShare) even = false;
    if (even) return out(B, top.slice(0, 2));
    var best = null, bs = -1;
    for (i = 0; i < C.builds.length; i++) {
      var b = C.builds[i], a = v[b.pair[0]], c = v[b.pair[1]], s = a + c;
      if (a < C.buildMin.each || c < C.buildMin.each || s < T * C.buildMin.share) continue;
      if (s > bs) { bs = s; best = b; }   // ties keep config order
    }
    return best ? out(best, best.pair.slice()) : out(C.hybrid, top.slice(0, 2));
  }

  // ------------------------------------------------------------ what the stats do (the numbers derive() applies)
  function mods(st) {
    var F = fx(st), e = {}, i; for (i = 0; i < K.length; i++) e[K[i]] = eff(st && st[K[i]]);
    var P = C.per;
    return {
      jutsuAdd: e.n * P.n.jutsu, jDmg: F.jDmg, jCost: F.jCost, jCd: F.jCd, sign: F.sign,
      meleeAddT: e.t * P.t.melee, meleeAddK: e.k * P.k.melee, fist: F.fist, sword: F.sword,
      crit: (e.t * P.t.crit + e.k * P.k.crit) + F.critT, swordCrit: F.swordCrit,
      speedAdd: e.t * P.t.speed + e.k * P.k.speed,
      illusion: 1 + e.g * P.g.illusion, stun: F.stun, slow: F.slow,
      maxChakraAdd: e.c * P.c.maxChakra, cMax: F.cMax, chargeEff: F.chargeEff, control: F.control,
      maxHpAdd: e.h * P.h.maxHp, hMax: F.hMax, armorAdd: e.h * P.h.armor + F.armor, dr: F.dr, eff: e, fx: F
    };
  }
  // stat impact preview rows: label, current, projected (same math as derive, never invented)
  function pct(x) { return Math.round(x * 1000) / 10; }
  function rows(st, k) {
    var m = mods(st);
    var all = {
      n: [["Ninjutsu Damage", pct((1 + m.jutsuAdd) * m.jDmg), "%"], ["Jutsu Chakra Cost", pct(m.jCost), "%"], ["Jutsu Cooldown", pct(m.jCd), "%"]],
      t: [["Physical Damage", pct((1 + m.meleeAddT) * m.fist), "%"], ["Crit Chance", pct(m.crit), "%"], ["Combo Power", pct(m.fx.combo), "%"]],
      g: [["Illusion Power", pct(m.illusion * m.stun), "%"], ["Slow Strength", pct(m.slow), "%"], ["Sense Range", 40 + m.fx.senseR, ""]],
      k: [["Sword Damage", pct((1 + m.meleeAddK) * m.sword), "%"], ["Crit Chance", pct(m.crit + m.swordCrit), "%"], ["Swing Time", pct(m.fx.swing), "%"]],
      c: [["Max Chakra Bonus", Math.round(m.maxChakraAdd), ""], ["Max Chakra Mult", pct(m.cMax), "%"], ["Charging Efficiency", pct(m.chargeEff), "%"]],
      h: [["Max HP Bonus", Math.round(m.maxHpAdd), ""], ["Defense", Math.round(m.armorAdd * 10) / 10, ""], ["Damage Reduction", pct(m.dr), "%"]]
    };
    return k ? all[k] : all;
  }
  function impact(st, next, k) {
    var a = rows(st, k), b = rows(next, k);
    return a.map(function (r, i) { var p = b[i][1]; return { label: r[0], cur: r[1], next: p, diff: Math.round((p - r[1]) * 10) / 10, unit: r[2] }; });
  }

  // ------------------------------------------------------------ allocation and validation (shared with the server)
  function blank() { var s = { v: 2, free: 0, mig: 1, rf: 0, pw: 0, ms: { r: 0, l: 0 }, rev: 0, mm: {}, rw: 0 }; K.forEach(function (k) { s[k] = 0; }); return s; }
  function plan(st, add) {   // returns checked copy {n..h, free} or null (overspend, below 0, above hard cap)
    var q = {}, used = 0, i, k;
    for (i = 0; i < K.length; i++) { k = K[i]; var v = int0(st[k]) + Math.round(num(add && add[k])); if (v < 0 || v > C.hard) return null; q[k] = v; used += v - int0(st[k]); }
    if (used > int0(st.free)) return null;
    q.free = int0(st.free) - used; return q;
  }
  // v1 (seven stats) to v2 (six stats): Stamina points go back to free, anything above the hard cap goes back to free.
  function migrate(old) {
    var st = blank(); if (!old || typeof old !== "object") return { st: st, moved: 0, ok: false };
    var moved = 0, i, k;
    for (i = 0; i < K.length; i++) { k = K[i]; var v = int0(old[k]); if (v > C.hard) { moved += v - C.hard; v = C.hard; } st[k] = v; }
    if (old.v !== 2) moved += int0(old.s);
    st.free = int0(old.free) + moved; st.mig = 1; st.rf = int0(old.rf); st.pw = int0(old.pw); st.rev = int0(old.rev) + (moved ? 1 : 0);
    st.ms = old.ms && typeof old.ms === "object" ? { r: int0(old.ms.r), l: int0(old.ms.l) } : { r: 0, l: 0 };
    st.mm = {}; if (old.mm && typeof old.mm === "object") K.forEach(function (k2) { var m = int0(old.mm[k2]); if (m) st.mm[k2] = Math.min(C.milestones.length, m); });
    st.rw = int0(old.rw);
    return { st: st, moved: moved, ok: true, total: total(st) + st.free, before: total(old) + (old.v !== 2 ? int0(old.s) : 0) + int0(old.free) };
  }
  // new milestones to announce (never twice): returns [{k, idx, name, at}] and the updated watermark map
  function newMilestones(st) {
    var out = [], mm = {}, i;
    for (i = 0; i < K.length; i++) { var k = K[i], have = int0(st.mm && st.mm[k]), now = msIdx(st[k]); mm[k] = Math.max(have, now);
      for (var j = have; j < now; j++) out.push({ k: k, idx: j + 1, name: C.msNames[j], at: C.milestones[j] }); }
    return { list: out, mm: mm };
  }
  function resetPlan(st, ryo) {
    var t = total(st), cost = C.resetCostRyo, have = int0(ryo);
    if (t <= 0) return { ok: false, why: "nothing", refund: 0, cost: cost, ryo: have };
    if (have < cost) return { ok: false, why: "ryo", refund: t, cost: cost, ryo: have, short: cost - have };
    return { ok: true, why: "", refund: t, cost: cost, ryo: have };
  }
  // Eight Gates eligibility (qj257): spent points only. {ok, why, tai, over} why: "" | "tai" | "other" | "both".
  // over lists the combat stats above the limit. Missing cfg.gates means always ok (older configs).
  function gatesOk(st) {
    var G = C.gates; if (!G) return { ok: true, why: "", tai: 0, over: [] };
    var tv = int0(st && st[G.tai]), over = [];
    for (var i = 0; i < G.other.length; i++) if (int0(st && st[G.other[i]]) > G.maxOther) over.push(G.other[i]);
    var lowT = tv < G.minT, why = lowT && over.length ? "both" : lowT ? "tai" : over.length ? "other" : "";
    return { ok: !why, why: why, tai: tv, over: over };
  }
  // audit a stat block against what the level allows. ctx: {level, extra} extra = points from other sources the
  // server has on record (rebirth, scrolls, v1 migration refund). Returns [] when fine, else problem codes.
  function audit(st, ctx) {
    var bad = []; if (!st || typeof st !== "object") return ["shape"];
    for (var i = 0; i < K.length; i++) { var v = st[K[i]]; if (typeof v !== "number" || v !== Math.floor(v) || v < 0) bad.push("int:" + K[i]); else if (v > C.hard) bad.push("cap:" + K[i]); }
    if ("s" in st && st.v === 2) bad.push("stamina");
    var f = st.free; if (typeof f !== "number" || f < 0 || f !== Math.floor(f)) bad.push("free");
    var allow = pointsFor(ctx && ctx.level) + int0(ctx && ctx.extra);
    if (total(st) + int0(f) > allow) bad.push("points");
    return bad;
  }
  return { VERSION: "qj255", cfg: C, KEYS: K, num: num, int0: int0, xpFor: xpFor, xpTotal: xpTotal, xpInfo: xpInfo, title: title,
    pointsFor: pointsFor, rewardsUpTo: rewardsUpTo, nextReward: nextReward, eff: eff, total: total, msIdx: msIdx, msInfo: msInfo,
    fx: fx, build: build, mods: mods, rows: rows, impact: impact, blank: blank, plan: plan, migrate: migrate,
    newMilestones: newMilestones, resetPlan: resetPlan, audit: audit, gatesOk: gatesOk };
});
