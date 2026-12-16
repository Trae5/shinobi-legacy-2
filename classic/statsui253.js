/* statsui253.js (qj253): SL2 stats rework, allocation panel. Classic script, no imports, no timers, no global
   listeners, no per-frame code. Only click listeners on its own panel buttons, so it works with a mouse (click) and
   with a keyboard alone (Tab to a button, Enter or Space). Active only when SL252 is on (SL2 gate on, Skill Tree off).
   game.js (marker qj253) asks window.SL253.on() in the stats menu; when true it shows SL253.panel(rerender) in place of
   the old four attribute rows. Nothing is saved until Apply: the pending plan lives in this file only.
   The stylesheet stats250.css (blue, black, white) is added the first time the panel is drawn, never in V1.
   window.SL253 = { VERSION, on, panel, plan, clear, add, applyPlan, resetAll, stats } */
(function () {
  var W = window;
  var DESC = {
    n: "Jutsu damage. Milestones: cheaper and faster jutsu.",
    t: "Fist damage, crit, speed. Milestones: knockback, combos.",
    g: "Stuns and slows. Sees veiled foes at 10. Bonus damage on stunned.",
    k: "Sword damage, crit, speed. Milestones: faster swings, guard break.",
    c: "Max chakra and chakra regen.",
    h: "Max health and health regen.",
    s: "Max stamina and stamina regen (half strength)."
  };
  var plan = {}, amt = 1, cssDone = false, confirmReset = false;
  var stats = { draws: 0, applies: 0, resets: 0 };
  function A() { return W.SL252; }
  function on() { var a = A(); return !!(a && a.on && a.on()); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = String(text); return e; }
  function btn(text, cls, label, fn, dis) {
    var b = el("button", "s3b" + (cls ? " " + cls : ""), text); b.type = "button";
    if (label) b.setAttribute("aria-label", label);
    if (dis) b.disabled = true;
    b.addEventListener("click", fn); return b;   // own button only, dropped with the panel on redraw
  }
  function css() {
    if (cssDone) return; cssDone = true;
    try { if (document.getElementById("s3Css")) return; var l = document.createElement("link"); l.id = "s3Css"; l.rel = "stylesheet"; l.href = "stats250.css?v=qj253"; (document.head || document.body).appendChild(l); } catch (e) {}
  }
  function used() { var n = 0, a = A(); a.KEYS.forEach(function (k) { n += plan[k] | 0; }); return n; }
  function clear() { plan = {}; confirmReset = false; }
  function add(k, n) {
    var a = A(), st = a && a.st2(); if (!st) return false;
    var next = {}; for (var x in plan) next[x] = plan[x]; next[k] = (next[k] | 0) + n;
    if ((st[k] | 0) + next[k] < 0) next[k] = -(st[k] | 0);
    if (!a.preview(st, next)) { var room = (st.free | 0) - used(); if (n > 0 && room > 0) next[k] = (plan[k] | 0) + room; else return false; if (!a.preview(st, next)) return false; }
    plan = next; return true;
  }
  function applyPlan() { var a = A(); if (!used() && !Object.keys(plan).some(function (k) { return plan[k]; })) return false; var r = a.apply(plan); if (r) { clear(); stats.applies++; } return r; }
  function resetAll() { var r = A().reset(); if (r) { clear(); stats.resets++; } return r; }

  function panel(rerender) {
    var box = el("div", "s3"); box.setAttribute("data-sl253", "1");
    if (!on()) return box;
    css(); stats.draws++;
    var a = A(), st = a.st2(), redraw = function () { try { rerender && rerender(); } catch (e) {} };
    var q = a.preview(st, plan) || a.preview(st, {}); var now = a.cls(st), next = a.cls(q);
    var head = el("div", "s3h");
    head.appendChild(el("h3", "", "Stats"));
    var pill = el("span", "s3pill" + (q.free ? " hot" : ""), q.free + " points to spend"); pill.setAttribute("aria-live", "polite"); head.appendChild(pill);
    box.appendChild(head);
    var c = el("div", "s3cls"); c.appendChild(el("b", "", now.name)); if (now.sub) c.appendChild(el("span", "s3sub", " · " + now.sub));
    if (next.name !== now.name) c.appendChild(el("span", "s3next", "  after Apply: " + next.name));
    box.appendChild(c);
    var row = el("div", "s3amt"); row.appendChild(el("span", "s3m", "Points per click:"));
    [1, 5, 10].forEach(function (n) { var b = btn("+" + n, amt === n ? "on" : "", "Points per click " + n, function () { amt = n; redraw(); }); b.setAttribute("aria-pressed", amt === n ? "true" : "false"); row.appendChild(b); });
    box.appendChild(row);
    var F = a.fx(q);
    a.KEYS.forEach(function (k) {
      var r = el("div", "s3row"); r.setAttribute("data-stat", k);
      var t = el("div", "s3t"); t.appendChild(el("b", "", a.NAMES[k])); t.appendChild(el("div", "s3d", DESC[k]));
      var lv = F.levels[k], nx = a.MS[lv]; t.appendChild(el("div", "s3ms", nx ? "Next milestone at " + nx : "All milestones reached"));
      r.appendChild(t);
      var p = plan[k] | 0, v = el("span", "s3v", st[k] | 0); if (p) v.appendChild(el("span", p > 0 ? "s3up" : "s3dn", (p > 0 ? " +" : " ") + p)); r.appendChild(v);
      r.appendChild(btn("-", "", "Remove " + amt + " from " + a.NAMES[k], function () { add(k, -amt); redraw(); }, (st[k] | 0) + p <= 0));
      r.appendChild(btn("+", "pri", "Add " + amt + " to " + a.NAMES[k], function () { add(k, amt); redraw(); }, q.free <= 0));
      box.appendChild(r);
    });
    var act = el("div", "s3act"), any = a.KEYS.some(function (k) { return plan[k]; });
    act.appendChild(btn("Apply", "pri", "Apply the planned points", function () { applyPlan(); redraw(); }, !any));
    act.appendChild(btn("Clear", "", "Clear the plan", function () { clear(); redraw(); }, !any));
    act.appendChild(btn(confirmReset ? "Confirm reset" : "Reset all (free)", confirmReset ? "warn" : "", "Reset every stat point for free", function () { if (confirmReset) resetAll(); else confirmReset = true; redraw(); }, a.total(st) === 0));
    box.appendChild(act);
    box.appendChild(el("div", "s3m", "Resets are free and unlimited. Gear STR, CHAKRA, AGI and VIT bonuses still apply."));
    return box;
  }
  W.SL253 = { VERSION: "qj253", on: on, panel: panel, plan: function () { return plan; }, clear: clear, add: add, applyPlan: applyPlan, resetAll: resetAll, stats: stats };
})();
