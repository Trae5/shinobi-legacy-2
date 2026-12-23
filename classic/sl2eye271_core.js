/* sl2eye271_core.js - SL2 m271: Mirror Eye progression engine. Pure: no DOM, no timers, no three.js.
   The browser runtime (sl2eye271.js), the Node tests and the staged server check (server/eye271_srv.js) all use this file,
   so the client and the server apply the same rules. Sets SL2Eye271Core (and module.exports in Node).
   Hot paths (tick, onHit, illusion checks) allocate nothing: state objects are created once and reused. */
(function (G) {
  "use strict";
  if (G.SL2Eye271Core) return;
  var D = G.SL2Eye271Data || (typeof require === "function" ? require("./sl2eye271_data.js") : null);
  var SAVE_V = 1;
  var ORDER = ["s1", "s2", "s3", "aw", "et"];
  var STAGE = {}; D.STAGES.forEach(function (s) { STAGE[s.id] = s; });
  var AB = {}; D.ABILITIES.forEach(function (a) { AB[a.id] = a; });
  var AWP = {}; D.AW_POOL.forEach(function (a) { AWP[a.id] = a; });
  var TRAIT = {}; D.AW_TRAITS.forEach(function (t) { TRAIT[t.id] = t; });

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function idx(st) { return st ? ORDER.indexOf(st) : -1; }
  function num(v, d) { v = +v; return isFinite(v) ? v : d; }

  /* ================================================================ save */
  function fresh() {
    return { v: SAVE_V, stage: null, q: {}, done: {}, xp: 0, m: {}, am: {}, aw: null, et: false, slots: [null, null, null], copied: {},
      lore: {}, echo: 0, strainPeak: 0, seed: "", stats: { parry: 0, dodge: 0, copy: 0, illusion: 0, breaks: 0 }, seen: 0 };
  }
  /* highest stage the game's own save already gives (never taken away) */
  function gameStage(profile) {
    var e = profile && profile.powers && profile.powers.eyes || {};
    if ((e.eternal | 0) > 0) return "et"; if ((e.mangekyo | 0) > 0) return "aw";
    var s = e.sharingan | 0; return s >= 3 ? "s3" : s === 2 ? "s2" : s === 1 ? "s1" : null;
  }
  /* profile.sl271: create or repair, migrate older versions, grandfather earned stages. Idempotent, never lowers progress. */
  function migrate(profile, seed) {
    if (!profile || typeof profile !== "object") return fresh();
    var s = profile.sl271, f = fresh();
    if (!s || typeof s !== "object" || Array.isArray(s)) s = {};
    for (var k in f) if (!(k in s) || typeof s[k] !== typeof f[k] && f[k] !== null) s[k] = f[k];
    if (!Array.isArray(s.slots)) s.slots = [null, null, null];
    while (s.slots.length < 3) s.slots.push(null);
    s.slots.length = 3;
    for (var i = 0; i < 3; i++) if (s.slots[i] != null && typeof s.slots[i] !== "string") s.slots[i] = null;
    s.xp = Math.max(0, num(s.xp, 0)); s.echo = Math.max(0, num(s.echo, 0) | 0);
    // v0 (no version): stage may be missing; anything earned in the game's own save is kept
    var gs = gameStage(profile);
    if (idx(gs) > idx(s.stage)) s.stage = gs;
    if (s.stage && idx(s.stage) < 0) s.stage = gs;
    // up134 picked a family for the awakened look: keep it as this player's pattern
    if (idx(s.stage) >= 3 && !s.aw) s.aw = rollAwakened(seed || (profile.name || "save"), profile.sl134 && profile.sl134.fam);
    if (s.stage === "et") s.et = true;
    // quests already behind an unlocked stage count as done
    for (var j = 0; j <= idx(s.stage); j++) { var q = STAGE[ORDER[j]].quest; if (q) { s.done[q] = 1; delete s.q[q]; } }
    if (!s.seed) s.seed = String(seed || profile.name || "save").slice(0, 40);
    s.v = SAVE_V; profile.sl271 = s; return s;
  }

  /* ================================================================ quests */
  function questState(s, qid, profile) {
    var Q = D.QUESTS[qid]; if (!Q) return "hidden";
    if (s.done[qid]) return "done";
    if (s.q[qid]) return "active";
    if (Q.needStage && idx(s.stage) < idx(Q.needStage)) return "locked";
    if (idx(s.stage) >= idx(Q.stage)) return "done";
    var lvl = profile && (profile.level || profile.lvl) || 1;
    if (lvl < (Q.minLevel || 1)) return "locked";
    return "available";
  }
  function accept(s, qid, profile) {
    if (questState(s, qid, profile) !== "available") return false;
    var Q = D.QUESTS[qid]; s.q[qid] = { p: Q.steps.map(function () { return 0; }), t: 0 }; return true;
  }
  /* one game event -> quest progress. ev: { k, n, id, eye (eye on), boss }. Returns qid when a quest finished. */
  function event(s, ev, profile) {
    var fin = null;
    for (var qid in s.q) {
      var Q = D.QUESTS[qid], P = s.q[qid]; if (!Q || !P) continue;
      for (var i = 0; i < Q.steps.length; i++) {
        var st = Q.steps[i];
        if (i > 0 && P.p[i - 1] < Q.steps[i - 1].n && Q.hard) break;   // hard questlines: in order
        if (P.p[i] >= st.n) continue;
        if (st.k !== ev.k) continue;
        if (st.id && st.id !== ev.id) continue;
        if (st.eye && !ev.eye) continue;
        if (st.k === "mastery" || st.k === "eyexp" || st.k === "train") P.p[i] = Math.max(P.p[i], Math.min(st.n, num(ev.n, 0)));
        else P.p[i] = Math.min(st.n, P.p[i] + Math.max(1, num(ev.n, 1) | 0));
      }
      var all = true; for (var j = 0; j < Q.steps.length; j++) if (P.p[j] < Q.steps[j].n) { all = false; break; }
      if (all) { fin = qid; complete(s, qid); }
    }
    return fin;
  }
  function complete(s, qid) {
    var Q = D.QUESTS[qid]; if (!Q) return false;
    s.done[qid] = 1; delete s.q[qid];
    if (idx(Q.stage) > idx(s.stage)) s.stage = Q.stage;
    if (Q.stage === "aw" && !s.aw) s.aw = rollAwakened(s.seed || "save");
    if (Q.stage === "et") s.et = true;
    return true;
  }
  /* sync the mastery / eye xp numbers into the "progress" steps (called after xp/mastery changes) */
  function syncMeters(s, profile) {
    var r = null;
    for (var q in s.q) {
      var Q = D.QUESTS[q];
      for (var i = 0; i < Q.steps.length; i++) {
        var st = Q.steps[i];
        if (st.k === "eyexp") r = event(s, { k: "eyexp", n: s.xp }, profile) || r;
        else if (st.k === "mastery") r = event(s, { k: "mastery", id: st.id, n: st.id === "aw" ? awMasteryMin(s) : (s.m[st.id] || 0) }, profile) || r;
        else if (st.k === "echo") { var P = s.q[q]; if (P) { P.p[i] = Math.min(st.n, s.echo); } }
      }
    }
    for (var q2 in s.q) { var Q2 = D.QUESTS[q2], P2 = s.q[q2], ok = true; for (var k = 0; k < Q2.steps.length; k++) if (P2.p[k] < Q2.steps[k].n) { ok = false; break; } if (ok) { complete(s, q2); r = q2; } }
    return r;
  }
  function awMasteryMin(s) { if (!s.aw) return 0; return Math.min(s.am[s.aw.L] || 0, s.am[s.aw.R] || 0); }

  /* ================================================================ awakened roll (deterministic, data-driven) */
  function hash(str) { var h = 2166136261 >>> 0, x = String(str || "save"); for (var i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function rng(seed) { var a = hash(seed) || 1; return function () { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; }
  function pickW(list, r) { var t = 0, i; for (i = 0; i < list.length; i++) t += list[i].weight || 1; var x = r() * t; for (i = 0; i < list.length; i++) { x -= list[i].weight || 1; if (x < 0) return list[i]; } return list[list.length - 1]; }
  /* pool and traits can be passed in (tests, server) so new rows only change the data file */
  function rollAwakened(seed, famHint, pool, traits, pats) {
    pool = pool || D.AW_POOL; traits = traits || D.AW_TRAITS; pats = pats || D.AW_PATTERNS;
    var r = rng("aw:" + seed), fam = null, rolled = pats[Math.floor(r() * pats.length) % pats.length].id;   // always drawn, so a hint keeps the rest of the roll
    for (var i = 0; i < pats.length; i++) if (pats[i].id === famHint) fam = famHint;
    if (!fam) fam = rolled;
    var Ls = pool.filter(function (a) { return a.side === "L"; }), Rs = pool.filter(function (a) { return a.side === "R"; });
    // the pattern's own family is twice as likely, so the look and the powers usually match
    var bias = function (a) { return { a: a, weight: (a.weight || 1) * (a.fam === fam ? 2 : 1) }; };
    var L = pickW(Ls.map(bias), r).a, R = pickW(Rs.map(bias), r).a, T = traits[Math.floor(r() * traits.length) % traits.length];
    return { pat: fam, L: L.id, R: R.id, trait: T.id, seed: String(seed).slice(0, 40) };
  }
  function validAw(aw, seed) { if (!aw) return false; var x = rollAwakened(seed, aw.pat); return x.pat === aw.pat && x.L === aw.L && x.R === aw.R && x.trait === aw.trait; }

  /* ================================================================ derived numbers */
  function abilityList(s) {
    var out = [], si = idx(s.stage);
    D.ABILITIES.forEach(function (a) { out.push({ a: a, open: idx(a.stage) <= si }); });
    if (si >= 3 && s.aw) { out.push({ a: AWP[s.aw.L], open: true, aw: true }); out.push({ a: AWP[s.aw.R], open: true, aw: true }); }
    return out;
  }
  function getAb(id) { return AB[id] || AWP[id] || null; }
  function masteryLevel(v) { var L = D.MASTERY.levels, n = 0; for (var i = 0; i < L.length; i++) if (v >= L[i]) n = i; return n; }
  function traitMod(s, k) { var t = s.aw && TRAIT[s.aw.trait]; return t && t.mod[k] || 0; }
  /* numbers for one ability right now: cooldown, chakra cost (points per 100 max), duration */
  function numbers(s, id, vsPlayer) {
    var a = getAb(id); if (!a) return null;
    var m = AWP[id] ? (s.am[id] || 0) : (s.m[a.stage] || 0), lv = masteryLevel(m), P = D.MASTERY.perLevel, et = s.et ? D.ET_BONUS : null, aw = !!AWP[id];
    var cd = (a.cd || 0) * (1 - P.cd * lv) * (et ? et.cdMul : 1) * (aw ? 1 + traitMod(s, "cd") : 1);
    var cost = (a.cost || 0) * (1 - P.cost * lv) * (et ? et.costMul : 1);
    var dur = (a.dur || 0) * (1 + P.dur * lv) * (a.illusion ? 1 + traitMod(s, "illDur") : 1);
    if (vsPlayer && a.pvp != null) dur *= a.pvp;
    if (a.cd) cd = Math.max(D.LIMITS.minCd, cd);
    return { cd: Math.round(cd * 100) / 100, cost: Math.round(cost * 10) / 10, dur: Math.round(dur * 100) / 100, lv: lv, m: m };
  }

  /* ================================================================ activation runtime (one per local player; remote uses `look`) */
  function makeEye() {
    return { on: false, a: 0, onT: 0, cool: 0, lastToggle: -9, strain: 0, blind: 0, gcd: 0, cds: {}, casts: new Array(D.LIMITS.maxCastsPerMin).fill(-99), castI: 0, drainAcc: 0,
      parryT: -9, dodgeT: -9, missLock: 0, lastSeen: { id: null, t: -9 }, reason: "" };
  }
  /* turn on/off. Returns "" or a reason (shown as a toast). Same rules as the server check. */
  function setOn(E, s, want, now, chakraPct) {
    if (want === E.on) return "";
    if (now - E.lastToggle < D.ACT.reToggleGap) return "wait";
    if (want) {
      if (!s.stage) return "locked";
      if (E.cool > 0) return "cooldown";
      if (E.blind > 0) return "blind";
      if (chakraPct < D.ACT.minChakraPct) return "chakra";
      E.on = true; E.onT = 0; E.drainAcc = 0;
    } else { E.on = false; }
    E.lastToggle = now; return "";
  }
  /* per frame. stats: { chakra, maxChakra } (mutated: chakra drained). Returns 0, or a forced-off reason code
     (1 chakra, 2 time limit, 3 strain). Allocation-free. */
  function tick(E, s, dt, stats) {
    dt = clamp(num(dt, 0), 0, .25);
    var S = STAGE[s.stage], A = D.ACT, out = 0;
    E.gcd = Math.max(0, E.gcd - dt); E.missLock = Math.max(0, E.missLock - dt);
    for (var k in E.cds) if (E.cds[k] > 0) E.cds[k] = Math.max(0, E.cds[k] - dt);
    if (E.cool > 0) E.cool = Math.max(0, E.cool - dt);
    if (E.blind > 0) E.blind = Math.max(0, E.blind - dt);
    E.a = E.on ? Math.min(1, E.a + dt / A.fadeIn) : Math.max(0, E.a - dt / A.fadeOut);
    if (!E.on || !S) { E.strain = Math.max(0, E.strain - A.strainRecover * dt); if (!S) E.on = false; return 0; }
    E.onT += dt;
    var et = s.et ? D.ET_BONUS : null, max = Math.max(1, num(stats.maxChakra, 100));
    var pct = S.drain * (1 + (S.drainRamp || 0) * E.onT) * (et ? et.drainMul : 1) * (1 + (s.stage === "aw" || s.stage === "et" ? traitMod(s, "drain") : 0));
    var cost = max * pct / 100 * dt;
    if (stats.chakra < cost || stats.chakra / max * 100 < .5) { stats.chakra = Math.max(0, stats.chakra - cost); E.on = false; E.cool = A.cooldownAfterMax * .5; E.reason = "chakra"; return 1; }
    stats.chakra -= cost; E.drainAcc += cost;
    E.strain = Math.min(110, E.strain + (A.strainPerSec[s.stage] || .5) * (et ? et.strainMul : 1) * dt);
    if (E.strain > s.strainPeak) s.strainPeak = E.strain;
    if (E.strain >= A.strainBlind && !(et && et.noBlind)) { E.on = false; E.blind = A.blindT; E.cool = A.cooldownAfterMax; E.reason = "strain"; return 3; }
    if (E.onT >= S.maxOn) { E.on = false; E.cool = A.cooldownAfterMax; E.reason = "time"; return 2; }
    return out;
  }
  function addStrain(E, s, v) { var et = s.et ? D.ET_BONUS : null; E.strain = Math.min(110, E.strain + v * (et ? et.strainMul : 1) * (1 + traitMod(s, "strain"))); }

  /* ================================================================ abilities */
  /* can this ability be used now? "" = yes. Shared by client and server. */
  function canUse(E, s, id, chakra, maxChakra, now) {
    var a = getAb(id); if (!a) return "unknown";
    if (AWP[id]) { if (idx(s.stage) < 3 || !s.aw || (s.aw.L !== id && s.aw.R !== id)) return "locked"; }
    else if (idx(s.stage) < idx(a.stage)) return "locked";
    if (!E.on) return "eye off";
    if (a.kind === "passive") return "passive";
    if ((E.cds[id] || 0) > 0) return "cooldown";
    if (E.gcd > 0 && a.kind === "active") return "gcd";
    var n = numbers(s, id, false), need = n.cost * Math.max(1, num(maxChakra, 100)) / 100;
    if (chakra < need) return "chakra";
    if (a.kind === "active") { var c = 0; for (var i = 0; i < E.casts.length; i++) if (now - E.casts[i] < 60) c++; if (c >= D.LIMITS.maxCastsPerMin) return "rate"; }
    return "";
  }
  /* spend: sets cooldown, gcd, strain and mastery. Returns the chakra spent. */
  function spend(E, s, id, maxChakra, now) {
    var a = getAb(id), n = numbers(s, id, false), cost = n.cost * Math.max(1, num(maxChakra, 100)) / 100;
    E.cds[id] = n.cd; if (a.kind === "active") { E.gcd = D.LIMITS.gcd; E.casts[E.castI] = now; E.castI = (E.castI + 1) % E.casts.length; }
    if (a.strain) addStrain(E, s, a.strain);
    gainMastery(s, id, D.MASTERY.perUse);
    return cost;
  }
  function gainMastery(s, id, v) {
    var mul = s.et ? D.ET_BONUS.masteryMul : 1;
    if (AWP[id]) s.am[id] = Math.min(D.MASTERY.cap, (s.am[id] || 0) + v * mul);
    else { var a = getAb(id), k = a ? a.stage : id; s.m[k] = Math.min(D.MASTERY.cap, (s.m[k] || 0) + v * mul); }
  }
  var XPW = typeof WeakMap === "function" ? new WeakMap() : null;  /* m272: per-save rolling window, never saved */
  function xpNow() { return (G.performance && G.performance.now ? G.performance.now() : Date.now()) / 1000; }
  function xpRoom(s, t) {
    var cap = D.EYE_XP && D.EYE_XP.capPerMin; if (!(cap > 0) || !XPW) return Infinity;
    var w = XPW.get(s); if (!w) { w = { b: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], at: [], i: -1 }; for (var k = 0; k < 12; k++) w.at.push(-1e9); XPW.set(s, w); }
    var slot = Math.floor(t / 5), j = ((slot % 12) + 12) % 12; if (w.at[j] !== slot) { w.at[j] = slot; w.b[j] = 0; }
    var used = 0; for (var q = 0; q < 12; q++) if (slot - w.at[q] < 12) used += w.b[q];
    w.i = j; return Math.max(0, cap - used);
  }
  function gainXp(s, v, t) {
    v = Math.max(0, +v || 0); if (!v) return 0;
    if (G.__slXpCap272 === true || t !== undefined) { if (t === undefined) t = xpNow(); var room = xpRoom(s, t); if (v > room) v = room; if (v > 0) { var w = XPW.get(s); w.b[w.i] += v; } }
    s.xp = Math.min(1e7, s.xp + v); return v;
  }
  function xpLeft(s, t) { return xpRoom(s, t === undefined ? xpNow() : t); }

  /* react: Mirror Parry. Call on the block press (pressAt) and at the moment a hit would land (hitAt).
     Returns "parry" (no damage, stagger), or "" (normal block / hit). A press with no hit inside the window costs a short lock. */
  function parryPress(E, s, now) { if (!E.on || idx(s.stage) < 1 || E.missLock > 0) return false; if ((E.cds.s2_parry || 0) > 0) return false; E.parryT = now; return true; }
  function parryCheck(E, s, now, chakraRef, maxChakra) {
    if (E.parryT <= -1) return "";
    var win = AB.s2_parry.win + traitMod(s, "parryWin");
    var dtp = now - E.parryT;
    if (dtp >= 0 && dtp <= win) {
      if (canUse(E, s, "s2_parry", chakraRef.chakra, maxChakra, now)) { E.parryT = -9; return ""; }
      chakraRef.chakra -= spend(E, s, "s2_parry", maxChakra, now); E.parryT = -9; s.stats.parry++; return "parry";
    }
    return "";
  }
  function parryExpire(E, now) { if (E.parryT > -1 && now - E.parryT > AB.s2_parry.win) { E.parryT = -9; E.missLock = AB.s2_parry.missLock; return true; } return false; }
  /* Glass Step: a dodge started at dodgeAt, a hit due at hitAt. Returns the i-frame multiplier (1 = normal). */
  function dodgeMul(E, s, dodgeAt, hitAt, chakraRef, maxChakra, vsPlayer) {
    if (!E.on || idx(s.stage) < 1) return 1;
    var d = hitAt - dodgeAt; if (d < 0 || d > AB.s2_dodge.win) return 1;
    if (canUse(E, s, "s2_dodge", chakraRef.chakra, maxChakra, dodgeAt)) return 1;
    chakraRef.chakra -= spend(E, s, "s2_dodge", maxChakra, dodgeAt); s.stats.dodge++;
    var m = AB.s2_dodge.iframeMul; return vsPlayer ? 1 + (m - 1) * AB.s2_dodge.pvp : m;
  }
  /* Counter Glint numbers after a block / dodge (stage 1+) */
  function counterBonus(E, s, vsPlayer) { if (!E.on || !s.stage) return 0; var c = AB.s1_counter; return c.dmg * (vsPlayer ? c.pvp : 1); }

  /* ================================================================ copy */
  function eligible(j) {
    var C = D.COPY; if (!j || typeof j !== "object" || !j.id) return false;
    if (C.deny.indexOf(j.id) >= 0) return false;
    if (j.copied || j.mirror) return false;                               // a mirrored technique can't be mirrored again
    for (var i = 0; i < C.neverFlags.length; i++) if (j[C.neverFlags[i]]) return false;
    var t = String(j.type || ""), nat = String(j.nature || "");
    for (var k = 0; k < C.neverTypes.length; k++) if (t === C.neverTypes[k] || nat.indexOf(C.neverTypes[k]) === 0) return false;
    if (C.basicProjectile.indexOf(j.id) >= 0) return true;
    return C.types.indexOf(t) >= 0 && C.elemental.indexOf(nat) >= 0;
  }
  function slotCount(s) { var n = D.COPY.maxSlotsByStage[s.stage] || 0; return n; }
  /* a technique was seen (cast at / near the player). Remembered for COPY.memory seconds. */
  function seen(E, j, dist, now) { if (!E.on || !eligible(j) || dist > AB.s2_copy.range) return false; E.lastSeen.id = j.id; E.lastSeen.t = now; return true; }
  /* press a Mirror copy key: copy the last seen technique into the first free slot (or slot i). Returns slot index or reason. */
  function copyInto(E, s, slot, now, chakraRef, maxChakra, table) {
    if (idx(s.stage) < 1) return "locked";
    var n = slotCount(s); if (slot < 0 || slot >= n) return "no slot";
    if (!E.lastSeen.id || now - E.lastSeen.t > AB.s2_copy.memory) return "nothing";
    var j = table && table[E.lastSeen.id]; if (!eligible(j)) return "not allowed";
    for (var i = 0; i < n; i++) if (s.slots[i] === j.id) return "have";
    var why = canUse(E, s, "s2_copy", chakraRef.chakra, maxChakra, now); if (why) return why;
    chakraRef.chakra -= spend(E, s, "s2_copy", maxChakra, now);
    s.slots[slot] = j.id; if (!s.copied[j.id]) { s.copied[j.id] = 1; s.stats.copy++; }
    E.lastSeen.id = null; return slot;
  }
  /* a mirrored technique cast: normal cost / cooldown from the game's own table, flagged as mirrored (no ownership) */
  function mirrorCast(s, slot, table) { var id = s.slots[slot]; var j = id && table && table[id]; if (!j || !eligible(j)) return null; return { id: id, cost: j.cost, cooldown: j.cooldown, mirror: true, owned: false }; }

  /* ================================================================ Mirage Arts (illusion) control rules, per target */
  function makeTarget() { return { hist: [-99, -99, -99], hI: 0, immuneUntil: -99, ctl: [0, 0, 0, 0, 0, 0], ctlAt: [-99, -99, -99, -99, -99, -99], ctlI: 0, until: -99, src: null, kind: "", applied: 0, startAt: -99 }; }
  /* how long an illusion of base duration `dur` really lasts on this target now (0 = immune / capped) */
  function illusionDur(T, dur, now) {
    var I = D.ILLUSION;
    if (now < T.immuneUntil) return 0;
    var n = 0; for (var i = 0; i < 3; i++) if (now - T.hist[i] < I.window) n++;
    if (n >= I.dr.length) return 0;
    var d = dur * I.dr[n];
    var used = 0; for (var k = 0; k < 6; k++) if (now - T.ctlAt[k] < 10) used += T.ctl[k];
    d = Math.min(d, I.capPer10 - used);
    return d < I.minDur ? 0 : d;
  }
  function applyIllusion(T, kind, dur, src, now) {
    var d = illusionDur(T, dur, now); if (d <= 0) { if (now >= T.immuneUntil) T.immuneUntil = now + D.ILLUSION.immune * .5; return 0; }
    T.hist[T.hI] = now; T.hI = (T.hI + 1) % 3;
    var n = 0; for (var i = 0; i < 3; i++) if (now - T.hist[i] < D.ILLUSION.window) n++;
    if (n >= D.ILLUSION.dr.length) T.immuneUntil = now + d + D.ILLUSION.immune;
    T.ctl[T.ctlI] = d; T.ctlAt[T.ctlI] = now; T.ctlI = (T.ctlI + 1) % 6;
    T.until = now + d; T.src = src; T.kind = kind; T.startAt = now; T.applied++;
    return d;
  }
  function illusionActive(T, now) { return now < T.until; }
  /* Mirage Break / a hit / an ally: ends it. Returns the reflected duration (Mirage Break inside the reflect window), else 0. */
  function breakIllusion(T, now, how) {
    if (now >= T.until) return 0;
    var left = T.until - now, early = now - T.startAt <= AB.s3_break.reflectWin;
    if (how === "hit" && now - T.startAt < D.ILLUSION.damageBreakAfter) return 0;   // a hit in the first 0.4 s doesn't wake you
    // the time actually spent counts against the cap; the rest is refunded
    var k = (T.ctlI + 5) % 6; T.ctl[k] = Math.max(0, T.ctl[k] - left);
    T.until = now;
    return how === "break" && early ? left * AB.s3_break.reflect : 0;
  }
  /* what a target under an illusion can still do: always every action (never removed from combat) */
  var NEVER_BLOCKED = { attack: true, block: true, dodge: true, breakIllusion: true };
  function allowed(T, action, now) { return NEVER_BLOCKED[action] === true || !illusionActive(T, now) || action === "move"; }

  /* ================================================================ multiplayer sync (compact, validated) */
  // "e1|<stage>|<on 0/1>|<alpha 0-9>|<pat>|<L>|<R>|<illusion kind or ->" < 80 bytes; only sent on change, max 4/s
  function encode(s, E) {
    var aw = s.aw;
    return "e1|" + (s.stage || "-") + "|" + (E && E.on ? 1 : 0) + "|" + (E ? Math.round(E.a * 9) : 0) + "|" + (aw ? aw.pat : "-") + "|" + (aw ? aw.L : "-") + "|" + (aw ? aw.R : "-") + "|" + (s.et ? 1 : 0);
  }
  var PATS = {}; D.AW_PATTERNS.forEach(function (p) { PATS[p.id] = 1; });
  function decode(str, out) {
    out = out || {};
    if (typeof str !== "string" || str.length > 96) return null;
    var p = str.split("|"); if (p.length !== 8 || p[0] !== "e1") return null;
    var st = p[1] === "-" ? null : p[1]; if (st && idx(st) < 0) return null;
    var on = p[2] === "1", a = +p[3]; if (!(a >= 0 && a <= 9)) return null;
    var pat = p[4] === "-" ? null : p[4]; if (pat && !PATS[pat]) return null;
    var L = p[5] === "-" ? null : p[5], R = p[6] === "-" ? null : p[6];
    if ((L && (!AWP[L] || AWP[L].side !== "L")) || (R && (!AWP[R] || AWP[R].side !== "R"))) return null;
    if (idx(st) < 3 && (pat || L || R)) return null;
    out.stage = st; out.on = on && !!st; out.a = a / 9; out.pat = pat; out.L = L; out.R = R; out.et = p[7] === "1" && st === "et";
    return out;
  }
  function makeLimiter(perSec) { return { n: 0, t0: -1, per: perSec || D.LIMITS.maxSync, last: "" }; }
  function limit(Lm, msg, now) { if (msg === Lm.last) return false; if (now - Lm.t0 >= 1) { Lm.t0 = now; Lm.n = 0; } if (Lm.n >= Lm.per) return false; Lm.n++; Lm.last = msg; return true; }

  /* ================================================================ server validation (same rules; the staged worker block calls this) */
  // rec = server's copy of the player's m271 record { stage, done, slots, aw, et, cds:{id:readyAt}, lastToggle, casts:[], level, name }
  function validate(rec, msg, now, jutsuTable) {
    if (!rec || !msg || typeof msg.t !== "string") return { ok: false, why: "bad" };
    var lat = D.LIMITS.latency;
    switch (msg.t) {
      case "unlock": {
        var Q = D.QUESTS[msg.q]; if (!Q) return { ok: false, why: "quest" };
        if (Q.needStage && idx(rec.stage) < idx(Q.needStage)) return { ok: false, why: "order" };
        if ((rec.level || 1) < Q.minLevel) return { ok: false, why: "level" };
        if (!msg.p || msg.p.length !== Q.steps.length) return { ok: false, why: "steps" };
        for (var i = 0; i < Q.steps.length; i++) if (!(num(msg.p[i], 0) >= Q.steps[i].n)) return { ok: false, why: "incomplete" };
        if (idx(Q.stage) !== idx(rec.stage) + 1) return { ok: false, why: "skip" };
        rec.stage = Q.stage; rec.done = rec.done || {}; rec.done[Q.id] = 1;
        if (Q.stage === "aw") rec.aw = rollAwakened(rec.name || "save", msg.pat);
        if (Q.stage === "et") rec.et = true;
        return { ok: true, stage: rec.stage, aw: rec.aw || null };
      }
      case "use": {
        var a = getAb(msg.id); if (!a) return { ok: false, why: "unknown" };
        if (AWP[msg.id]) { if (idx(rec.stage) < 3 || !rec.aw || (rec.aw.L !== msg.id && rec.aw.R !== msg.id)) return { ok: false, why: "locked" }; }
        else if (idx(rec.stage) < idx(a.stage)) return { ok: false, why: "locked" };
        if (!rec.on) return { ok: false, why: "eye off" };
        rec.cds = rec.cds || {}; var ready = rec.cds[msg.id] || 0;
        if (now + lat < ready) return { ok: false, why: "cooldown" };
        var n = numbers({ stage: rec.stage, m: rec.m || {}, am: rec.am || {}, aw: rec.aw, et: rec.et }, msg.id, !!msg.pvp);
        rec.cds[msg.id] = now + n.cd;
        rec.casts = (rec.casts || []).filter(function (t) { return now - t < 60; }); if (a.kind === "active") { if (rec.casts.length >= D.LIMITS.maxCastsPerMin) return { ok: false, why: "rate" }; rec.casts.push(now); }
        return { ok: true, dur: n.dur, cd: n.cd };
      }
      case "toggle": {
        if (msg.on && !rec.stage) return { ok: false, why: "locked" };
        if (now - (rec.lastToggle != null ? rec.lastToggle : -9) < D.ACT.reToggleGap - lat) return { ok: false, why: "wait" };
        if (msg.on && rec.coolUntil && now + lat < rec.coolUntil) return { ok: false, why: "cooldown" };
        if (msg.on) rec.onAt = now; else if (rec.on && rec.onAt != null) { var S = STAGE[rec.stage]; if (now - rec.onAt >= S.maxOn - lat) rec.coolUntil = now + D.ACT.cooldownAfterMax; }
        rec.on = !!msg.on; rec.lastToggle = now; return { ok: true };
      }
      case "maxon": { if (rec.on && rec.onAt != null && now - rec.onAt > STAGE[rec.stage].maxOn + 1) { rec.on = false; rec.coolUntil = now + D.ACT.cooldownAfterMax; return { ok: true, forced: true }; } return { ok: true }; }
      case "copy": {
        var j = jutsuTable && jutsuTable[msg.id]; if (!eligible(j)) return { ok: false, why: "not allowed" };
        var ns = D.COPY.maxSlotsByStage[rec.stage] || 0; if (!(msg.slot >= 0 && msg.slot < ns)) return { ok: false, why: "slot" };
        rec.slots = rec.slots || [null, null, null]; rec.slots[msg.slot] = j.id; return { ok: true };
      }
      case "mirrorcast": {
        rec.slots = rec.slots || []; var id = rec.slots[msg.slot]; if (!id || id !== msg.id) return { ok: false, why: "not mirrored" };
        var jj = jutsuTable && jutsuTable[id]; if (!eligible(jj)) return { ok: false, why: "not allowed" };
        rec.jcd = rec.jcd || {}; if (now + lat < (rec.jcd[id] || 0)) return { ok: false, why: "cooldown" };
        rec.jcd[id] = now + (jj.cooldown || 0); return { ok: true, cost: jj.cost };
      }
      case "illusion": {
        // the target's record carries its control history; the server decides the real duration
        var ab = getAb(msg.id); if (!ab || !ab.illusion) return { ok: false, why: "not illusion" };
        var T = msg.target; if (!T) return { ok: false, why: "target" };
        var base = numbers({ stage: rec.stage, m: rec.m || {}, am: rec.am || {}, aw: rec.aw, et: rec.et }, msg.id, !!msg.pvp).dur;
        var d = applyIllusion(T, msg.id, base, rec.name, now); return { ok: true, dur: d };
      }
    }
    return { ok: false, why: "type" };
  }

  /* ================================================================ text check (UI strings must stay original) */
  function banned(text) { var t = String(text || "").toLowerCase(); for (var i = 0; i < D.BANNED.length; i++) if (t.indexOf(D.BANNED[i]) >= 0) return D.BANNED[i]; return null; }

  G.SL2Eye271Core = { VERSION: "m271-core-1", SAVE_V: SAVE_V, ORDER: ORDER, STAGE: STAGE, D: D,
    fresh: fresh, migrate: migrate, gameStage: gameStage, idx: idx,
    questState: questState, accept: accept, event: event, complete: complete, syncMeters: syncMeters,
    rollAwakened: rollAwakened, validAw: validAw, abilityList: abilityList, getAb: getAb, numbers: numbers, masteryLevel: masteryLevel,
    makeEye: makeEye, setOn: setOn, tick: tick, addStrain: addStrain, canUse: canUse, spend: spend, gainMastery: gainMastery, gainXp: gainXp, xpLeft: xpLeft,
    parryPress: parryPress, parryCheck: parryCheck, parryExpire: parryExpire, dodgeMul: dodgeMul, counterBonus: counterBonus,
    eligible: eligible, slotCount: slotCount, seen: seen, copyInto: copyInto, mirrorCast: mirrorCast,
    makeTarget: makeTarget, illusionDur: illusionDur, applyIllusion: applyIllusion, illusionActive: illusionActive, breakIllusion: breakIllusion, allowed: allowed,
    encode: encode, decode: decode, makeLimiter: makeLimiter, limit: limit, validate: validate, banned: banned, hash: hash };
  if (typeof module !== "undefined" && module.exports) module.exports = G.SL2Eye271Core;
})(typeof globalThis !== "undefined" ? globalThis : this);
