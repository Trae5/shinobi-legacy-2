/* stats250.js (qj252): SL2 stats rework, core. Classic script, no imports, no timers, no listeners, no per-frame code.
   Active only when the SL2 gate is on AND the Skill Tree is off (nosk251.js set __SLnoSkills). V1: inert stub.
   Seven stats replace the four old attributes in the stat builder: Ninjutsu (n), Taijutsu (t), Genjutsu (g),
   Kenjutsu (k), Chakra (c), Health (h), Stamina (s). Save block profile.st2 (about 150 bytes):
     { v, n, t, g, k, c, h, s, free, mig, rf, pw, ms:{r,l}, rev }
   free = unspent stat points. pw = watermark of profile.points (new level / rebirth / scroll points are mirrored in,
   profile.points itself is never spent or changed). ms = level milestone watermark (+5 at 10, 25, 50 ... 1000).
   Migration (once): free = points + skills.bank + skills.spent + sum(base-1), or for a pre-tree save points +
   sum(attrs-1). Old keys (skills, attrs, points) stay untouched so V1 still works from the same save. Learned jutsu stay.
   game.js calls window.__SL250stat(r, profile) from the stat builder (marker qj252), before __SL2statMod, so marks,
   exams and mastery perks still stack on top. A fresh character (all 0) equals the old attrs at 1.
   window.SL252 = { VERSION, KEYS, NAMES, on, st2, sync, total, fx, cls, weapon, spend, apply, reset, preview, derive, stats } */
(function () {
  var W = window;
  var KEYS = ["n", "t", "g", "k", "c", "h", "s"];
  var NAMES = { n: "Ninjutsu", t: "Taijutsu", g: "Genjutsu", k: "Kenjutsu", c: "Chakra", h: "Health", s: "Stamina" };
  var MS = [10, 25, 50, 75, 100];
  var LV = [10, 25, 50, 75, 100, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000];
  var CAP = 999, FREECAP = 3000, LVSP = 5;
  var stats = { calls: 0, syncs: 0, migr: 0, credit: 0, spends: 0, resets: 0 };
  function num(v, d) { v = Number(v); return isFinite(v) ? v : (d || 0); }
  function int0(v) { return Math.max(0, Math.floor(num(v))); }
  function on() { var g = W.SL251; return !!(g && g.on && W.__SLnoSkills && !W.SLSkills); }
  function prof() { try { return W.SL && W.SL.profile || null; } catch (e) { return null; } }
  function blank() { return { v: 1, n: 0, t: 0, g: 0, k: 0, c: 0, h: 0, s: 0, free: 0, mig: 0, rf: 0, pw: 0, ms: { r: 0, l: 0 }, rev: 0 }; }

  // ---------------------------------------------------------------- migration and point income
  function refundOf(p) {
    var S = p.skills, A = p.attrs || {}, n = int0(p.points), i;
    var ak = ["str", "chk", "agi", "vit"];
    if (S && typeof S === "object" && S.v) {
      n += int0(S.bank) + int0(S.spent);
      for (i = 0; i < 4; i++) n += Math.max(0, Math.round(num(S.base && S.base[ak[i]], 1)) - 1);
    } else for (i = 0; i < 4; i++) n += Math.max(0, Math.round(num(A[ak[i]], 1)) - 1);
    return n;
  }
  function migrate(p) {
    var st = blank(), S = p.skills;
    st.rf = refundOf(p); st.free = st.rf; st.mig = 1; st.pw = int0(p.points);
    var reb = int0(p.reb);
    if (S && S.v && S.ms && typeof S.ms === "object" && int0(S.ms.r) === reb) st.ms = { r: reb, l: int0(S.ms.l) };
    else st.ms = { r: reb, l: S && S.v ? int0(p.level) : 0 };
    p.st2 = st; stats.migr++;
    return st;
  }
  function clean(st) {
    for (var i = 0; i < KEYS.length; i++) st[KEYS[i]] = Math.min(CAP, int0(st[KEYS[i]]));
    st.free = int0(st.free); st.pw = int0(st.pw); st.rev = int0(st.rev);
    if (!st.ms || typeof st.ms !== "object") st.ms = { r: 0, l: 0 };
  }
  // mirror new profile.points and level milestones into st2.free; returns points credited
  function sync(p) {
    p = p || prof(); if (!p || typeof p !== "object") return 0;
    var st = p.st2; stats.syncs++;
    if (!st || typeof st !== "object" || !st.mig) st = migrate(p);
    clean(st);
    var got = 0, pts = int0(p.points);
    if (pts > st.pw) got += pts - st.pw;
    st.pw = pts;
    var reb = int0(p.reb), lv = int0(p.level);
    if (st.ms.r !== reb) st.ms = { r: reb, l: 0 };
    for (var i = 0; i < LV.length; i++) if (LV[i] > st.ms.l && LV[i] <= lv) got += LVSP;
    if (lv > st.ms.l) st.ms.l = lv;
    if (got) { st.free = Math.min(FREECAP * 10, st.free + got); st.rev++; stats.credit += got; }
    return got;
  }
  function st2(p) { p = p || prof(); if (!p) return null; if (!p.st2 || !p.st2.mig) sync(p); return p.st2; }
  function total(st) { var n = 0; for (var i = 0; i < KEYS.length; i++) n += int0(st[KEYS[i]]); return n; }

  // ---------------------------------------------------------------- milestones (flat, cached per stat block)
  var fxKey = "", fxObj = null;
  function fx(st) {
    st = st || st2(); if (!st) return Object.freeze({});
    var key = KEYS.map(function (k) { var v = st[k], m = 0; for (var i = 0; i < MS.length; i++) if (v >= MS[i]) m = i + 1; return m; }).join("");
    if (key === fxKey && fxObj) return fxObj;
    var L = {}; KEYS.forEach(function (k, j) { L[k] = +key[j]; });
    var f = {
      jCost: 1 - (L.n >= 1 ? .02 : 0) - (L.n >= 4 ? .03 : 0) - (L.c >= 4 ? .03 : 0),
      jCd: 1 - (L.n >= 2 ? .03 : 0),
      jDmg: 1 + (L.n >= 3 ? .04 : 0) + (L.n >= 5 ? .05 : 0),
      dodgeCost: (1 - (L.t >= 1 ? .05 : 0)) * (1 - (L.s >= 3 ? .08 : 0)),
      knock: 1 + (L.t >= 2 ? .05 : 0),
      fist: 1 + (L.t >= 3 ? .04 : 0), combo: 1 + (L.t >= 4 ? .06 : 0), heavyT: 1 + (L.t >= 5 ? .06 : 0),
      swing: 1 - (L.k >= 1 ? .05 : 0), heavyK: 1 + (L.k >= 2 ? .05 : 0), sword: 1 + (L.k >= 3 ? .04 : 0),
      vsGuard: 1 + (L.k >= 4 ? .06 : 0), swordCrit: L.k >= 5 ? .03 : 0,
      seeVeil: L.g >= 1, stun: 1 + (L.g >= 2 ? .05 : 0), senseR: L.g >= 3 ? 10 : 0, vsStun: 1 + (L.g >= 4 ? .05 : 0), slow: 1 + (L.g >= 5 ? .08 : 0),
      cRegen: 1 + (L.c >= 1 ? .05 : 0), cMax: 1 + (L.c >= 2 ? .03 : 0) + (L.c >= 5 ? .05 : 0), cBlock: 1 + (L.c >= 3 ? .1 : 0),
      hRegen: 1 + (L.h >= 1 ? .05 : 0) + (L.h >= 3 ? .1 : 0), hMax: 1 + (L.h >= 2 ? .03 : 0) + (L.h >= 5 ? .05 : 0), dr: L.h >= 4 ? .02 : 0,
      sRegen: 1 + (L.s >= 1 ? .05 : 0), sMax: 1 + (L.s >= 2 ? .03 : 0), spd: 1 + (L.s >= 4 ? .02 : 0), sprint: 1 - (L.s >= 5 ? .1 : 0),
      levels: L
    };
    fxKey = key; fxObj = Object.freeze(f); return fxObj;
  }

  // ---------------------------------------------------------------- build class (support stats never decide it)
  function cls(st) {
    st = st || st2(); if (!st) return { id: "bal", name: "Balanced Shinobi", sub: "" };
    var off = [["n", "Ninjutsu"], ["t", "Taijutsu"], ["g", "Genjutsu"], ["k", "Kenjutsu"]].map(function (a) { return [a[0], a[1], int0(st[a[0]])]; });
    var O = off.reduce(function (a, b) { return a + b[2]; }, 0);
    off.sort(function (a, b) { return b[2] - a[2]; });
    var id = "bal", name = "Balanced Shinobi";
    if (O >= 10 && off[0][2] * 2 >= O && off[0][2] - off[1][2] >= 10) { id = off[0][0]; name = off[0][1] + " Specialist"; }
    var all = total(st), sub = "";
    if (all > 0) {
      if (st.c * 100 >= all * 35) sub = "Deep Reserves"; else if (st.h * 100 >= all * 35) sub = "Iron Body"; else if (st.s * 100 >= all * 35) sub = "Endless Stamina";
    }
    return { id: id, name: name, sub: sub, offense: O };
  }

  function weapon(p) {
    try { var w = String(p && p.equipment && p.equipment.weapon || ""); if (!w) return "fist";
      if (/kunai/i.test(w)) return "kunai";
      if (/^sw_|katana|short|venuzdor|spear|wyrm|blade|sword/i.test(w)) return "sword";
      return /shuriken/.test(w) ? "kunai" : "fist"; } catch (e) { return "fist"; }
  }

  // ---------------------------------------------------------------- stat builder hook
  // r = stats built by game.js Oo from the gear adjusted attrs (r.attrs). The profile's own attrs are replaced by 1
  // (gear bonuses kept) and the seven stats are added. Admin overrides (profile.over) always win.
  function derive(r, p, st) {
    var A = p.attrs || {}, e = r.attrs || A, over = p.over || {}, lv = num(p.level, 1), clan = p.clan;
    var F = fx(st);
    function free(k) { return !(over[k] != null && over[k] !== ""); }
    function d(k) { return 1 - num(A[k], 1); }   // remove the profile's own attribute points, keep gear
    var str = num(e.str), chk = num(e.chk), agi = num(e.agi), vit = num(e.vit);
    var wc = weapon(p), melee = wc === "sword" ? st.k : st.t;
    var b0, b1;
    if (free("maxHp")) { b0 = 100 + vit * 12 + lv * 8; b1 = 100 + (vit + d("vit")) * 12 + lv * 8 + st.h * 12; r.maxHp = Math.round(r.maxHp * (b1 / b0) * F.hMax); }
    if (free("maxChakra")) { b0 = 80 + chk * 8 + lv * 4; b1 = 80 + (chk + d("chk")) * 8 + lv * 4 + st.c * 8; r.maxChakra = Math.round(r.maxChakra * (b1 / b0) * F.cMax); }
    if (free("maxStamina")) { b0 = 100 + agi * 4; b1 = 100 + (agi + d("agi")) * 4 + st.s * 2; r.maxStamina = Math.round(r.maxStamina * (b1 / Math.max(1, b0)) * F.sMax); }
    if (free("chakraRegen")) { b0 = 2.5 + chk * .15; b1 = 2.5 + (chk + d("chk")) * .15 + st.c * .15; r.chakraRegen = r.chakraRegen * (b1 / b0) * F.cRegen; }
    if (free("staminaRegen")) { b0 = 22 + vit * .8; b1 = 22 + (vit + d("vit")) * .8 + st.s * .4; r.staminaRegen = r.staminaRegen * (b1 / b0) * F.sRegen; }
    if (free("hpRegen")) { var hr = num(r.hpRegen) + (clan === "senju" ? d("vit") * .1 : 0) + st.h * .02; r.hpRegen = Math.max(0, hr) * F.hRegen; }
    b0 = 1 + str * .08; b1 = 1 + (str + d("str")) * .08 + melee * .08;
    r.meleeMul = r.meleeMul * (b1 / Math.max(.01, b0)) * (wc === "sword" ? F.sword : F.fist);
    b0 = 1 + chk * .07; b1 = 1 + (chk + d("chk")) * .07 + st.n * .07;
    r.jutsuMul = r.jutsuMul * (b1 / Math.max(.01, b0));
    r.crit = num(r.crit) + d("agi") * .006 + (st.t + st.k) * .003 + (wc === "sword" ? F.swordCrit : 0);
    r.speed = (num(r.speed) + d("agi") * .12 + st.t * .04 + st.k * .03) * F.spd;
    r.dodgeCost = num(r.dodgeCost, 20) * F.dodgeCost;
    r.sl2 = { cls: cls(st).id, wc: wc };
    return r;
  }
  function hook(r, p) {
    stats.calls++;
    if (!on() || !r || !p) return;
    var st;
    if (p === prof()) { sync(p); st = p.st2; }
    else st = p.st2 && p.st2.mig ? p.st2 : null;   // item compare copies etc.: read only
    if (!st) return;
    derive(r, p, st);
  }

  // ---------------------------------------------------------------- spending (pending copy in, one write out)
  function refresh() { try { var pl = W.SL.game && W.SL.game.player; pl && pl.refreshStats && pl.refreshStats(false); } catch (e) {} }
  function save() { try { W.SL.saveNow && W.SL.saveNow(); } catch (e) {} }
  function preview(st, add) {   // add: {n:3, t:-1, ...} relative to st; returns a checked copy or null
    var q = {}, used = 0, i, k;
    for (i = 0; i < KEYS.length; i++) { k = KEYS[i]; var v = int0(st[k]) + Math.round(num(add && add[k])); if (v < 0 || v > CAP) return null; q[k] = v; used += v - int0(st[k]); }
    if (used > int0(st.free)) return null;
    q.free = int0(st.free) - used; return q;
  }
  function apply(add, p) {
    p = p || prof(); if (!on() || !p) return false;
    var st = st2(p), q = preview(st, add); if (!q) return false;
    for (var i = 0; i < KEYS.length; i++) st[KEYS[i]] = q[KEYS[i]];
    st.free = q.free; st.rev++; stats.spends++;
    refresh(); save(); return true;
  }
  function spend(k, n, p) { var a = {}; a[k] = n; return apply(a, p); }
  function reset(p) {
    p = p || prof(); if (!on() || !p) return false;
    var st = st2(p), t = total(st); for (var i = 0; i < KEYS.length; i++) st[KEYS[i]] = 0;
    st.free += t; st.rev++; stats.resets++;
    refresh(); save(); return true;
  }

  W.__SL250stat = function (r, p) { try { hook(r, p); } catch (e) {} };
  W.SL252 = { VERSION: "qj252", KEYS: KEYS, NAMES: NAMES, MS: MS, LV: LV, on: on, st2: st2, sync: sync, total: total, fx: fx, cls: cls,
    weapon: weapon, refundOf: refundOf, preview: preview, apply: apply, spend: spend, reset: reset, derive: derive, stats: stats };
})();
