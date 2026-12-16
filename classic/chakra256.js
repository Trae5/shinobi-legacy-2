/* chakra256.js (qj256): Chakra stat feeds manual charging (charge155). Classic script, no timers, no listeners.
   Chakra milestones give chargeEff and control; they are added to SLMastery154.chakra() and clamped to the same caps
   charge155 uses (C155_ck: chargeEff 0.2, control 0.15), so the server check (srv201 /api/c155) still holds.
   No passive chakra regen is added anywhere. The wrap is installed lazily from the stat builder hook, once. */
(function () {
  var W = window, done = false, prev = W.__SL250stat;
  var stats = { wraps: 0, reads: 0 };
  function A() { return W.SL255; }
  function bonus() {
    var a = A(); if (!a || !a.on || !a.on()) return null;
    var st = a.st2(); if (!st) return null;
    var m = a.core.mods(st); return { e: +m.chargeEff || 0, c: +m.control || 0 };
  }
  function wrap() {
    if (done) return; var M = W.SLMastery154; if (!M || typeof M.chakra !== "function") return;
    var orig = M.chakra; done = true; stats.wraps++;
    M.chakra = function () {
      var r = orig.apply(M, arguments); stats.reads++;
      try {
        var b = bonus(); if (!b || !r) return r;
        var C = W.SL2CFG, x = {}; for (var k in r) x[k] = r[k];
        x.chargeEff = Math.min(C.chargeEffCap, (+r.chargeEff || 0) + b.e);
        x.control = Math.min(C.controlCap, (+r.control || 0) + b.c);
        return x;
      } catch (e) { return r; }
    };
  }
  W.__SL250stat = function (r, p) { try { prev && prev(r, p); } catch (e) {} try { wrap(); } catch (e) {} };
  W.SL256 = { VERSION: "qj256", stats: stats, bonus: bonus, wrap: wrap };
})();
