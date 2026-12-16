/* stats255.js (qj255): SL2 Level 1000 and Advanced Stat System, client core. Classic script, no timers, no listeners,
   no per-frame code, no network. Loads right after stats250.js (and cfg255.js, core255.js) and replaces window.SL252
   with the six stat version; the API names stay so statsui and combat254.js keep working. DORMANT IN V1: every
   entry point checks the same gate as v1 (SL2 switch on AND Skill Tree off).
   Six stats: Ninjutsu n, Taijutsu t, Genjutsu g, Kenjutsu k, Chakra c, Health h. Stamina is gone: its points go back
   to free points once (no loss, no duplication). Save block profile.st2 v2:
     { v:2, n, t, g, k, c, h, free, mig, rf, pw, ms:{r,l}, rev, mm:{k:idx}, rw }
   mm = stat milestone watermark (announced once), rw = highest level reward granted. All math is in core255.js.
   game.js hooks (qj255): Ms(n) asks window.__SL2xp(n) for the SL2 XP curve; display only rank labels ask
   window.__SL2title(p). Exam, mission and Jonin gates keep the old rank and never see the title. */
(function () {
  var W = window, Core = W.SL2Core, C = W.SL2CFG, V1 = W.SL252;
  if (!Core || !C || !V1) return;
  var KEYS = C.keys, NAMES = C.names, int0 = Core.int0, num = Core.num;
  var stats = { calls: 0, syncs: 0, migr: 0, migr2: 0, credit: 0, spends: 0, resets: 0, refused: 0, notes: 0 };
  var last = { why: "" };
  function on() { var g = W.SL251; return !!(g && g.on && W.__SLnoSkills && !W.SLSkills); }
  function prof() { try { return W.SL && W.SL.profile || null; } catch (e) { return null; } }
  function note(kind, data) { stats.notes++; try { W.__SL255note && W.__SL255note(kind, data); } catch (e) {} }

  // ------------------------------------------------------------ migration (v1 save or pre-SL2 save) and income
  function upgrade(p) {
    var st = p.st2;
    if (!st || typeof st !== "object" || !st.mig) { V1.sync(p); st = p.st2; stats.migr++; }   // v1 rules: refund old attrs and tree
    if (st && st.v === 2 && !("s" in st)) return st;
    var res = Core.migrate(st);
    // validate before writing: same point total, every stat inside the hard cap, nothing negative
    if (!res.ok || res.total !== res.before || Core.audit(res.st, { level: C.maxLevel, extra: 1e9 }).length) { stats.refused++; return null; }
    p.st2 = res.st; stats.migr2++;
    if (res.moved) note("migrated", { moved: res.moved });
    return p.st2;
  }
  function sync(p) {
    p = p || prof(); if (!p || typeof p !== "object") return 0;
    stats.syncs++;
    var st = upgrade(p); if (!st) return 0;
    var got = 0, pts = int0(p.points);
    if (pts > st.pw) got += pts - st.pw;
    st.pw = pts;
    var reb = int0(p.reb), lv = Math.min(C.maxLevel, int0(p.level));
    if (!st.ms || st.ms.r !== reb) st.ms = { r: reb, l: 0 };
    if (C.levelBonusPoints) for (var i = 0; i < V1.LV.length; i++) if (V1.LV[i] > st.ms.l && V1.LV[i] <= lv) got += C.levelBonusPoints;
    if (lv > st.ms.l) st.ms.l = lv;
    if (got) { st.free = Math.min(30000, st.free + got); st.rev++; stats.credit += got; }
    var rw = Core.rewardsUpTo(lv), hi = rw.length ? rw[rw.length - 1].lv : 0;
    if (hi > int0(st.rw)) { var fresh = rw.filter(function (r) { return r.lv > int0(st.rw); }); st.rw = hi; note("reward", fresh); }
    return got;
  }
  function st2(p) { p = p || prof(); if (!p) return null; if (!p.st2 || p.st2.v !== 2 || !p.st2.mig) sync(p); return p.st2 && p.st2.v === 2 ? p.st2 : null; }
  function total(st) { return Core.total(st); }
  function fx(st) { st = st || st2(); return st ? Core.fx(st) : Object.freeze({}); }
  function cls(st) { st = st || st2(); var b = Core.build(st || {}); return { id: b.id, name: b.name, sub: "", desc: b.desc, key: b.key, offense: st ? int0(st.n) + int0(st.t) + int0(st.g) + int0(st.k) : 0 }; }

  // ------------------------------------------------------------ stat builder hook (same shape as v1, six stats)
  function derive(r, p, st) {
    var A = p.attrs || {}, e = r.attrs || A, over = p.over || {}, lv = num(p.level, 1), clan = p.clan;
    var M = Core.mods(st), F = M.fx;
    function free(k) { return !(over[k] != null && over[k] !== ""); }
    function d(k) { return 1 - num(A[k], 1); }
    var str = num(e.str), chk = num(e.chk), agi = num(e.agi), vit = num(e.vit);
    var wc = V1.weapon(p), sw = wc === "sword", b0, b1;
    if (free("maxHp")) { b0 = 100 + vit * 12 + lv * 8; b1 = 100 + (vit + d("vit")) * 12 + lv * 8 + M.maxHpAdd; r.maxHp = Math.round(r.maxHp * (b1 / b0) * M.hMax); }
    if (free("maxChakra")) { b0 = 80 + chk * 8 + lv * 4; b1 = 80 + (chk + d("chk")) * 8 + lv * 4 + M.maxChakraAdd; r.maxChakra = Math.round(r.maxChakra * (b1 / b0) * M.cMax); }
    if (free("maxStamina")) { b0 = 100 + agi * 4; b1 = 100 + (agi + d("agi")) * 4; r.maxStamina = Math.round(r.maxStamina * (b1 / Math.max(1, b0))); }
    if (free("chakraRegen")) { b0 = 2.5 + chk * .15; b1 = 2.5 + (chk + d("chk")) * .15; r.chakraRegen = r.chakraRegen * (b1 / b0); }   // no stat regen
    if (free("staminaRegen")) { b0 = 22 + vit * .8; b1 = 22 + (vit + d("vit")) * .8; r.staminaRegen = r.staminaRegen * (b1 / b0); }
    if (free("hpRegen")) r.hpRegen = Math.max(0, num(r.hpRegen) + (clan === "senju" ? d("vit") * .1 : 0));          // game base only
    b0 = 1 + str * .08; b1 = 1 + (str + d("str")) * .08 + (sw ? M.meleeAddK : M.meleeAddT);
    r.meleeMul = r.meleeMul * (b1 / Math.max(.01, b0)) * (sw ? M.sword : M.fist);
    b0 = 1 + chk * .07; b1 = 1 + (chk + d("chk")) * .07 + M.jutsuAdd;
    r.jutsuMul = r.jutsuMul * (b1 / Math.max(.01, b0));
    r.crit = num(r.crit) + d("agi") * .006 + M.crit + (sw ? M.swordCrit : 0);
    r.speed = num(r.speed) + d("agi") * .12 + M.speedAdd;
    r.dodgeCost = num(r.dodgeCost, 20) * F.dodgeCost;
    r.armor = num(r.armor) + M.armorAdd;
    r.sl2 = { cls: Core.build(st).id, wc: wc, v: 2 };
    return r;
  }
  function hook(r, p) {
    stats.calls++;
    if (!on() || !r || !p) return;
    var st;
    if (p === prof()) { sync(p); st = p.st2; }
    else st = p.st2 && p.st2.v === 2 ? p.st2 : null;   // copies: read only, never migrated here
    if (!st || st.v !== 2) return;
    derive(r, p, st);
  }

  // ------------------------------------------------------------ spending, reset (client side; server re-checks)
  function refresh() { try { var pl = W.SL.game && W.SL.game.player; pl && pl.refreshStats && pl.refreshStats(false); } catch (e) {} }
  function save() { try { W.SL.saveNow && W.SL.saveNow(); } catch (e) {} }
  function preview(st, add) { return Core.plan(st, add); }
  function apply(add, p) {
    p = p || prof(); if (!on() || !p) return false;
    var st = st2(p); if (!st) return false;
    var q = Core.plan(st, add); if (!q) { last.why = "invalid"; return false; }
    for (var i = 0; i < KEYS.length; i++) st[KEYS[i]] = q[KEYS[i]];
    st.free = q.free; st.rev++; stats.spends++;
    var nm = Core.newMilestones(st); st.mm = nm.mm; if (nm.list.length) note("milestone", nm.list);
    refresh(); save(); return true;
  }
  function spend(k, n, p) { var a = {}; a[k] = n; return apply(a, p); }
  function resetInfo(p) { p = p || prof(); var st = p && st2(p); return st ? Core.resetPlan(st, p.ryo) : { ok: false, why: "off", refund: 0, cost: C.resetCostRyo, ryo: 0 }; }
  function reset(p) {   // UI must ask first (modal). Costs C.resetCostRyo, keeps level and XP, refunds all points.
    p = p || prof(); if (!on() || !p) return false;
    var st = st2(p); if (!st) return false;
    var plan = Core.resetPlan(st, p.ryo); last.why = plan.why;
    if (!plan.ok) return false;
    p.ryo = int0(p.ryo) - plan.cost;
    for (var i = 0; i < KEYS.length; i++) st[KEYS[i]] = 0;
    st.free += plan.refund; st.rev++; stats.resets++;   // milestone watermark mm stays: never announced twice
    try { W.SL.bus && W.SL.bus.emit && W.SL.bus.emit("ryo"); } catch (e) {}
    refresh(); save(); return true;
  }
  function xpInfo(p) { p = p || prof(); return p ? Core.xpInfo(p.level, p.xp) : Core.xpInfo(1, 0); }

  W.__SL2xp = function (n) { try { return on() ? Core.xpFor(n) : 0; } catch (e) { return 0; } };
  W.__SL2title = function (p) { try { return on() && p ? Core.title(p.level) : ""; } catch (e) { return ""; } };
  W.__SL250stat = function (r, p) { try { hook(r, p); } catch (e) {} };
  W.SL252 = { VERSION: "qj255", V1: V1.VERSION, KEYS: KEYS, NAMES: NAMES, MS: C.milestones, LV: V1.LV, on: on, st2: st2, sync: sync,
    total: total, fx: fx, cls: cls, weapon: V1.weapon, refundOf: V1.refundOf, preview: preview, apply: apply, spend: spend,
    reset: reset, resetInfo: resetInfo, xpInfo: xpInfo, derive: derive, last: last, stats: stats, core: Core };
  W.SL255 = W.SL252;
})();
