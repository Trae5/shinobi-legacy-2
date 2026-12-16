/* combat254.js (qj254): SL2 stats rework, combat hooks. Classic script, no imports, no timers, no listeners,
   no per-frame work of its own. Active only when SL252.on() (SL2 gate on, Skill Tree off). V1: every hook returns
   its input unchanged, so the live game is untouched.
   game.js calls (all guarded, all wrapped in try/catch here):
     __SL2hit(g, e, t, r)        from ot() after the Skill Tree hit hook, only when SLSkills is absent. Returns damage.
     __SL2jutsu(p, id, res, el, def)  from ss() when SLSkills is absent. Returns the jutsu cost/cd/damage block.
     __SL2see() / __SL2sense(r)  minimap: Genjutsu 10+ shows veiled enemies, Genjutsu 50+ widens sensing.
     __SL2cls(p)                 nameplate: the build class name ("" in V1 or for other players).
   Cheap lookups (see, sense, cls) read a cache keyed on the st2 block and its rev counter, so the per-frame callers
   in game.js do one property compare, not a rebuild.
   window.SL254 = { VERSION, on, view, jclass, LIM, stats } */
(function () {
  var W = window;
  var LIM = { outMax: 2.0, pvpOutMax: 1.2, jCrit: 1.5, jCritMax: .10, stunMax: 1.2, genStunMax: .15, vsStunMax: .4, genDmgMax: .5 };
  var stats = { hits: 0, jutsu: 0, stuns: 0, jcrits: 0, errors: 0, lastErr: "" };
  function num(v, d) { v = Number(v); return isFinite(v) ? v : (d || 0); }
  function S() { return W.SL252 || null; }
  function on() { var s = S(); return !!(s && s.on && s.on()); }
  function prof() { try { return W.SL && W.SL.profile || null; } catch (e) { return null; } }
  function err(e) { stats.errors++; stats.lastErr = String(e && e.message || e).slice(0, 200); }

  // cached view of the player's stat block: { st, rev, fx, cls }
  var cache = { st: null, rev: -1, fx: null, cls: "" };
  function view(p) {
    var s = S(); if (!s || !on()) return null;
    p = p || prof(); if (!p || p !== prof()) return null;
    var st = p.st2; if (!st || !st.mig) { st = s.st2(p); if (!st) return null; }
    if (cache.st !== st || cache.rev !== st.rev) {
      var c = s.cls(st);
      cache = { st: st, rev: st.rev, fx: s.fx(st), cls: c.name + (c.sub ? " (" + c.sub + ")" : "") };
    }
    return cache;
  }

  function jclass(def, id, el) {
    var s = ((def && (def.name + " " + (def.nature || ""))) || "") + " " + (id || "");
    return {
      gen: el === "yin" || !!(def && def.shape === "bind") || /genjutsu|illusion|tsukuyomi|nightmare|mirage/i.test(s),
      heal: !!(def && def.shape === "heal") || /heal|mend|mystic|renew|regenerat/i.test(s)
    };
  }

  // ---------------------------------------------------------------- hits (game.js ot)
  function hit(g, e, t, r) {
    if (!g || !t || !isFinite(r)) return r;
    var P = g.player; if (!P || !e) return r;
    var v = view(P.profile); if (!v) return r;
    var st = v.st, F = v.fx, out = t.from === P, inc = e === P;
    if (!out && !inc) return r;
    stats.hits++;
    if (inc) { return F.dr > 0 && t.kind !== "domain" ? r * (1 - F.dr) : r; }
    var pvp = !!e.isDuel, mul = 1, s = S(), melee = t.kind === "melee", gen = Math.max(0, num(st.g));
    if (melee) {
      var sword = s.weapon(P.profile) === "sword", fin3 = t.knock === 9 && t.launch === 3, tough = !!(e.blocking || e.isBoss);
      if (sword) {
        if (t.heavy) mul *= F.heavyK;
        if (tough) mul *= F.vsGuard;
      } else {
        if (t.heavy) mul *= F.heavyT;
        if (fin3) mul *= F.combo;
        if (t.knock) t.knock *= F.knock;
      }
    } else if (t.kind === "jutsu") {
      var jc = Math.min(LIM.jCritMax, num(st.n) * .001);
      if (!t.crit && jc > 0 && Math.random() < jc) { t.crit = true; mul *= LIM.jCrit; stats.jcrits++; }
      // Genjutsu: a chance to stun on jutsu hits, longer with the Genjutsu milestones
      var sc = Math.min(LIM.genStunMax, gen * .0015);
      if (sc > 0 && !e.isBoss && Math.random() < sc) {
        t.stun = Math.max(num(t.stun), Math.min(LIM.stunMax, .5 * F.stun * F.slow)); stats.stuns++;
      }
    }
    if (t.stun > 0) t.stun = Math.min(LIM.stunMax * 2, t.stun * F.stun * (1 + Math.min(.5, gen * .005)));
    if (num(e.stunT) > 0 && gen > 0) mul *= (1 + Math.min(LIM.vsStunMax, gen * .004)) * F.vsStun;
    mul = Math.min(mul, pvp ? LIM.pvpOutMax : LIM.outMax);
    return r * mul;
  }

  // ---------------------------------------------------------------- jutsu block (game.js ss)
  function jutsu(p, id, res, el, def) {
    if (!res || typeof res !== "object") return res;
    var v = view(p); if (!v) return res;
    stats.jutsu++;
    var F = v.fx, st = v.st, J = jclass(def, id, el);
    var dmg = F.jDmg * (J.gen ? 1 + Math.min(LIM.genDmgMax, num(st.g) * .004) : 1);
    if (res.cost > 0 && F.jCost < 1) res.cost = Math.max(1, Math.round(res.cost * F.jCost));
    if (res.cooldown > 0 && F.jCd < 1) res.cooldown = Math.round(res.cooldown * F.jCd * 10) / 10;
    if (dmg > 1) { res.damage = Math.round(num(res.damage) * dmg); res.scale = num(res.scale, 1) * dmg; }
    res.sl2 = { dmg: dmg, gen: J.gen };
    return res;
  }

  W.__SL2hit = function (g, e, t, r) { try { return hit(g, e, t, r); } catch (x) { err(x); return r; } };
  W.__SL2jutsu = function (p, id, res, el, def) { try { return jutsu(p, id, res, el, def); } catch (x) { err(x); return res; } };
  W.__SL2see = function () { try { var v = view(); return !!(v && v.fx.seeVeil); } catch (x) { return false; } };
  W.__SL2sense = function (r) { try { var v = view(); return v && v.fx.senseR ? r + v.fx.senseR : r; } catch (x) { return r; } };
  W.__SL2cls = function (p) { try { var v = view(p); return v ? v.cls : ""; } catch (x) { return ""; } };
  W.SL254 = { VERSION: "qj254", on: on, view: view, jclass: jclass, LIM: LIM, stats: stats };
})();
