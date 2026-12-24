/* kit275_core.js - SL2 m275: pure rules for the path kits (no DOM, no THREE, no timers). UMD: window.SL2Kit275Core /
   module.exports. Needs the data object passed in (SL2Kit275Data). Everything here is deterministic and tested in Node.
   Save: profile.sl2k275 = { v:1, st:{visored:1,hollow:1,quincy:1}, p:{ riteId:{ objKey:n } }, done:{ riteId:1 } }.
   Run state K (not saved): { race, stage, meter, form, formT, formCd, cd:{slot:t}, lastHit, seq, last }. */
(function (root, f) { var d = f(); if (typeof module === "object" && module.exports) module.exports = d; else root.SL2Kit275Core = d; })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var RACES = ["visored", "hollow", "quincy"];
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function isKit(r) { return RACES.indexOf(r) >= 0; }

  /* ---------------------------------------------------------------- save */
  function migrate(D, p) {
    if (!p || typeof p !== "object") return null;
    var s = p[D.SAVE_KEY];
    if (!s || typeof s !== "object" || Array.isArray(s)) { s = {}; p[D.SAVE_KEY] = s; }
    s.v = 1;
    if (!s.st || typeof s.st !== "object") s.st = {};
    RACES.forEach(function (r) { var v = s.st[r] | 0; s.st[r] = clamp(v || 1, 1, 4); });
    if (!s.p || typeof s.p !== "object") s.p = {};
    if (!s.done || typeof s.done !== "object") s.done = {};
    return s;
  }
  function stageOf(s, race) { return s && s.st && isKit(race) ? clamp(s.st[race] | 0 || 1, 1, 4) : 1; }

  /* ---------------------------------------------------------------- run state */
  function newRun(D, race, stage) {
    var k = D.KITS[race];
    return { race: race, stage: clamp(stage | 0 || 1, 1, 4), meter: k ? k.meter.start : 0, form: false, formT: 0, formCd: 0, cd: { a1: 0, a2: 0, a3: 0 }, lastHit: -1e9, seq: 0, last: "" };
  }
  function ab(D, K, slot) { var k = D.KITS[K.race]; return k && k.ab[slot] || null; }
  // why an ability can't be used now ("" = it can). P = { chakra } (the player's current chakra)
  function canUse(D, K, slot, P, now) {
    var k = D.KITS[K.race]; if (!k) return "race";
    if (slot === "form") {
      var F = k.form; if (K.stage < F.minStage) return "stage";
      if (K.form) return "";                                  // turning it off is always allowed
      if (now < K.formCd) return "cd";
      if (K.meter < F.cost) return "cost";
      return "";
    }
    var a = k.ab[slot]; if (!a) return "none";
    if (K.stage < a.stage) return "stage";
    if (a.needForm && !K.form) return "form";
    if (now < (K.cd[slot] || 0)) return "cd";
    var c = cost(D, K, slot);
    if (c.meter && K.meter < c.meter) return "cost";
    if (c.chakra && (!P || !(P.chakra >= c.chakra))) return "cost";
    return "";
  }
  function cost(D, K, slot) { var a = ab(D, K, slot); if (!a) return {}; return K.form && a.formCost ? a.formCost : a.cost || {}; }
  // apply cost + cooldown; returns the cost paid. P.chakra is reduced in place.
  function spend(D, K, slot, P, now) {
    var a = ab(D, K, slot), c = cost(D, K, slot);
    if (c.meter) K.meter = Math.max(0, K.meter - c.meter);
    if (c.chakra && P) P.chakra = Math.max(0, P.chakra - c.chakra);
    K.cd[slot] = now + a.cd; K.seq = (K.seq + 1) % 1296; K.last = slot;
    return c;
  }
  function formToggle(D, K, now) {
    var F = D.KITS[K.race].form, i = K.stage - 1;
    if (K.form) { K.form = false; K.formT = 0; K.formCd = now + F.cd; K.seq = (K.seq + 1) % 1296; K.last = "form"; return "off"; }
    var why = canUse(D, K, "form", null, now); if (why) return why;
    K.meter -= F.cost; K.form = true; K.formT = F.dur[i] || 0; K.seq = (K.seq + 1) % 1296; K.last = "form";
    return "on";
  }
  // per-frame: meter regen / decay / drain, timed forms. Returns "formEnd" when the form ran out.
  function tick(D, K, dt, now) {
    var k = D.KITS[K.race]; if (!k || !(dt > 0)) return "";
    var M = k.meter, F = k.form, i = K.stage - 1, ev = "";
    dt = Math.min(dt, 0.5);
    if (K.form) {
      if (F.drain[i] > 0) { K.meter -= F.drain[i] * dt; if (K.meter <= 0) { K.meter = 0; ev = "formEnd"; } }
      if (F.dur[i] > 0) { K.formT -= dt; if (K.formT <= 0) ev = "formEnd"; }
      if (ev) { K.form = false; K.formT = 0; K.formCd = now + F.cd; K.seq = (K.seq + 1) % 1296; K.last = "form"; }
    }
    if (!K.form || !F.drain[i]) {
      var reg = M.regen * (K.form && M.formRegenMul ? M.formRegenMul : 1);
      if (reg > 0) K.meter += reg * dt;
      if (M.decay > 0 && now - K.lastHit > M.decayAfter) K.meter -= M.decay * dt;
    }
    K.meter = clamp(K.meter, 0, M.max);
    return ev;
  }
  function onHit(D, K, now, kills) {
    var M = D.KITS[K.race].meter; K.lastHit = now;
    K.meter = clamp(K.meter + M.perHit + (kills | 0) * M.perKill, 0, M.max);
  }
  // stat changes while the form is on (applied in the stat hook): multipliers + additive armour
  function statMods(D, K) {
    var out = { out: 1, speed: 1, armor: 0 };
    if (!K || !K.form) return out;
    var F = D.KITS[K.race].form, i = K.stage - 1;
    out.out = 1 + (F.out[i] || 0);
    out.speed = 1 + (F.speed || 0) + (i === 3 && F.speed4 ? F.speed4 : 0);
    out.armor = Array.isArray(F.armor) ? F.armor[i] || 0 : F.armor || 0;
    return out;
  }
  function applyStats(D, K, r) {
    var m = statMods(D, K); if (m.out === 1 && m.speed === 1 && !m.armor) return r;
    if (typeof r.meleeMul === "number") r.meleeMul *= m.out;
    if (typeof r.jutsuMul === "number") r.jutsuMul *= m.out;
    if (typeof r.speed === "number") r.speed *= m.speed;
    if (typeof r.armor === "number") r.armor = Math.min(0.6, r.armor + m.armor);
    return r;
  }
  // damage of one hit: power x (meleeMul | jutsuMul) (the form's bonus is already inside those via applyStats)
  function power(D, K, slot) {
    var a = ab(D, K, slot); if (!a) return 0;
    var p = K.form && a.formPower ? a.formPower : a.power;
    if (K.race === "quincy" && K.form) p *= 1.25;
    return p;
  }
  function pierce(D, K, slot) { var a = ab(D, K, slot); return !!(a && (a.pierce || (K.race === "quincy" && K.form && D.KITS.quincy.form.pierce))); }

  /* ---------------------------------------------------------------- hit tests (x/z plane; y within 3 m) */
  function dy(o, e) { return Math.abs((e.pos.y || 0) - (o.y || 0)); }
  function lineHits(o, dir, range, width, list, pierceAll) {
    var out = [], best = null, bd = 1e9;
    for (var i = 0; i < list.length; i++) {
      var e = list[i]; if (!e || e.dead || !e.pos || dy(o, e) > 3) continue;
      var x = e.pos.x - o.x, z = e.pos.z - o.z, t = x * dir.x + z * dir.z; if (t < 0 || t > range) continue;
      var px = x - dir.x * t, pz = z - dir.z * t, r = (e.radius || 0.6) + width / 2;
      if (px * px + pz * pz > r * r) continue;
      if (pierceAll) out.push(e); else if (t < bd) { bd = t; best = e; }
    }
    if (!pierceAll && best) out.push(best);
    return out;
  }
  function coneHits(o, dir, range, angleDeg, list) {
    var out = [], c = Math.cos(angleDeg * Math.PI / 360);
    for (var i = 0; i < list.length; i++) {
      var e = list[i]; if (!e || e.dead || !e.pos || dy(o, e) > 3) continue;
      var x = e.pos.x - o.x, z = e.pos.z - o.z, d = Math.sqrt(x * x + z * z), r = range + (e.radius || 0.6);
      if (d > r) continue;
      if (d > 0.8 && (x * dir.x + z * dir.z) / d < c) continue;
      out.push(e);
    }
    return out;
  }
  function circleHits(o, range, list) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var e = list[i]; if (!e || e.dead || !e.pos || dy(o, e) > 4) continue;
      var x = e.pos.x - o.x, z = e.pos.z - o.z, r = range + (e.radius || 0.6);
      if (x * x + z * z <= r * r) out.push(e);
    }
    return out;
  }
  function nearest(o, dir, range, list) {   // aim assist for the volley: nearest enemy in a 90 degree cone, else a point ahead
    var h = coneHits(o, dir, range, 90, list), best = null, bd = 1e9;
    for (var i = 0; i < h.length; i++) { var x = h[i].pos.x - o.x, z = h[i].pos.z - o.z, d = x * x + z * z; if (d < bd) { bd = d; best = h[i]; } }
    return best ? { x: best.pos.x, y: best.pos.y, z: best.pos.z } : { x: o.x + dir.x * range * 0.7, y: o.y, z: o.z + dir.z * range * 0.7 };
  }

  /* ---------------------------------------------------------------- rites (quest path) */
  function rites(D, race) { return D.RITES[race] || []; }
  // the rite that is open now for this race (the next one not done), or null
  function current(D, s, race) {
    var L = rites(D, race), st = stageOf(s, race);
    for (var i = 0; i < L.length; i++) if (!s.done[L[i].id] && L[i].stage === st + 1) return L[i];
    return null;
  }
  // count one event; returns { stage: newStage } when the open rite completed (and raises the stage), else null
  function feed(D, s, race, key, n, level) {
    if (!s || !isKit(race) || !(n > 0)) return null;
    var R = current(D, s, race); if (!R || (level | 0) < R.lvl) return null;
    var P = s.p[R.id] || (s.p[R.id] = {}), hit = false;
    for (var i = 0; i < R.obj.length; i++) if (R.obj[i].k === key) { P[key] = Math.min(R.obj[i].n, (P[key] || 0) + n); hit = true; }
    if (!hit) return null;
    for (i = 0; i < R.obj.length; i++) if ((P[R.obj[i].k] || 0) < R.obj[i].n) return null;
    s.done[R.id] = 1; s.st[race] = Math.max(stageOf(s, race), R.stage); delete s.p[R.id];
    return { stage: s.st[race], rite: R.id };
  }
  function cards(D, s, race, level) {
    var out = [], L = rites(D, race), st = stageOf(s, race);
    for (var i = 0; i < L.length; i++) {
      var R = L[i], done = !!s.done[R.id] || st >= R.stage, open = !done && R.stage === st + 1, P = s.p[R.id] || {};
      if (!open && !done) continue;
      out.push({ key: "k275:" + R.id, id: R.id, provider: "k275", cat: "clan", title: R.title, desc: R.desc, rank: ["C", "B", "A", "S"][R.stage - 1] || "B",
        minLevel: R.lvl, state: done ? "done" : (level | 0) < R.lvl ? "locked" : "active", lock: (level | 0) < R.lvl ? D.TEXT.lvlNeed + " " + R.lvl : "",
        objectives: R.obj.map(function (o) { return { label: o.label, have: done ? o.n : Math.min(o.n, P[o.k] || 0), need: o.n }; }),
        rewards: [], tracked: false, noAbandon: true, srcLabel: D.TEXT.journalSrc });
    }
    return out;
  }

  /* ---------------------------------------------------------------- multiplayer look (vx.k275, <= 24 chars) */
  var LET = { visored: "v", hollow: "h", quincy: "q" }, SL = { form: 0, a1: 1, a2: 2, a3: 3 }, SLR = ["form", "a1", "a2", "a3"];
  function encode(K) { if (!K || !LET[K.race]) return ""; return "k1|" + LET[K.race] + "|" + K.stage + "|" + (K.form ? 1 : 0) + "|" + K.seq.toString(36) + "." + (SL[K.last] != null ? SL[K.last] : 9); }
  function decode(s) {
    if (typeof s !== "string" || s.length > 24) return null;
    var p = s.split("|"); if (p.length !== 5 || p[0] !== "k1") return null;
    var race = { v: "visored", h: "hollow", q: "quincy" }[p[1]]; if (!race) return null;
    var st = parseInt(p[2], 10); if (!(st >= 1 && st <= 4)) return null;
    var q = p[4].split("."), seq = parseInt(q[0], 36), li = parseInt(q[1], 10);
    if (!(seq >= 0 && seq < 1296)) return null;
    return { race: race, stage: st, form: p[3] === "1", seq: seq, last: SLR[li] || "" };
  }
  return { RACES: RACES, isKit: isKit, migrate: migrate, stageOf: stageOf, newRun: newRun, canUse: canUse, cost: cost, spend: spend,
    formToggle: formToggle, tick: tick, onHit: onHit, statMods: statMods, applyStats: applyStats, power: power, pierce: pierce,
    lineHits: lineHits, coneHits: coneHits, circleHits: circleHits, nearest: nearest, rites: rites, current: current, feed: feed, cards: cards,
    encode: encode, decode: decode };
});
