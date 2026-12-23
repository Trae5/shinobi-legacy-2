/* statsui255.js (qj256): SL2 Character Stats screen (design: sl2/stats/design/stat_menu.png). Classic script, no imports,
   no timers, no global listeners, no per-frame code. Replaces window.SL253 with the six stat screen; game.js already asks
   window.SL253.on() / SL253.panel(rerender) at the stats menu (marker qj253), so no new game.js edit is needed.
   Updates are incremental: a click changes the pending plan and paint() rewrites only the text and bar widths that
   changed. The screen is never rebuilt on a click. Nothing is saved until Apply.
   Reset: RESET STATS opens a confirm modal (never resets directly). Cancel has default focus; Escape, a click outside
   or Cancel closes it; only "Yes, Reset" calls SL255.reset(), and Yes is disabled after one click. Below 5,000 Ryo the
   modal says so and Yes is disabled. The modal's listeners exist only while it is open and are removed on close.
   window.SL253 = { VERSION, on, panel, plan, clear, add, applyPlan, openReset, closeReset, resetOpen, gateText, stats }
   qj257: EIGHT GATES card shows Locked/Unlocked from core gatesOk (spent points) with a short reason line. */
(function () {
  var W = window;
  var plan = {}, focusK = "n", cssDone = false, armSpend = false, modal = null;
  var stats = { draws: 0, paints: 0, applies: 0, resets: 0, opens: 0, closes: 0, listeners: 0 };
  function A() { return W.SL255 || W.SL252; }
  function C() { return W.SL2CFG; }
  function on() { var a = A(); return !!(a && a.VERSION === "qj255" && a.on && a.on()); }
  function fmt(n) { n = Math.round(+n || 0); return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = String(text); return e; }
  function btn(text, cls, label, fn) {
    var b = el("button", "s5b" + (cls ? " " + cls : ""), text); b.type = "button";
    if (label) b.setAttribute("aria-label", label);
    b.addEventListener("click", fn); return b;   // own button only, dropped with the screen
  }
  function css() {
    if (cssDone) return; cssDone = true;
    try { if (document.getElementById("s5Css")) return; var l = document.createElement("link"); l.id = "s5Css"; l.rel = "stylesheet"; l.href = "statsui255.css?v=qj257"; (document.head || document.body).appendChild(l); } catch (e) {}
  }
  // Eight Gates line (qj257): F.gatesOk on SPENT points. Display only; the server decides (srv209).
  function gateText(g) {
    if (!g) return { state: "", why: "" };
    if (g.ok) return { state: "Unlocked", why: "Strength 40+ and other combat stats 25 or less." };
    var w = [];
    if (g.why === "tai" || g.why === "both") w.push("Needs Strength 40+");
    if (g.why === "other" || g.why === "both") w.push("Other combat stats must be 25 or less");
    return { state: "Locked", why: w.join(". ") + "." };
  }
  function used() { var n = 0, a = A(); a.KEYS.forEach(function (k) { n += plan[k] | 0; }); return n; }
  function any() { var a = A(); return a.KEYS.some(function (k) { return plan[k]; }); }
  function clear() { plan = {}; armSpend = false; }
  function add(k, n) {
    var a = A(), st = a && a.st2(); if (!st) return false;
    var next = {}; for (var x in plan) next[x] = plan[x]; next[k] = (next[k] | 0) + n;
    if (!a.preview(st, next)) {   // too many: fill what fits (free points left, hard cap 250)
      var room = Math.min((st.free | 0) - used(), C().hard - (st[k] | 0) - (plan[k] | 0));
      if (n > 0 && room > 0) next[k] = (plan[k] | 0) + room; else return false;
      if (!a.preview(st, next)) return false;
    }
    plan = next; focusK = k; armSpend = false; return true;
  }
  function applyPlan(force) {
    var a = A(); if (!any()) return false;
    if (!force && used() >= C().confirmSpend && !armSpend) { armSpend = true; return "confirm"; }
    var r = a.apply(plan); if (r) { clear(); stats.applies++; } return r;
  }

  // ------------------------------------------------------------ reset modal (listeners only while open)
  function resetOpen() { return !!modal; }
  function closeReset() {
    if (!modal) return false;
    var m = modal; modal = null; stats.closes++;
    m.box.removeEventListener("keydown", m.onKey); m.ov.removeEventListener("mousedown", m.onOut); stats.listeners -= 2;
    try { m.ov.parentNode && m.ov.parentNode.removeChild(m.ov); } catch (e) {}
    try { m.back && m.back.focus && m.back.focus(); } catch (e) {}
    return true;
  }
  function openReset(back, done) {
    if (modal || !on()) return false;
    var a = A(), info = a.resetInfo(), C5 = C();
    var ov = el("div", "s5ov"), box = el("div", "s5mod");
    box.setAttribute("role", "alertdialog"); box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "s5mT"); box.setAttribute("aria-describedby", "s5mD");
    var t = el("h3", "s5mT", "Reset all stats?"); t.id = "s5mT";
    var d = el("p", "s5mD", "Reset all stats? This refunds all your stat points and costs " + fmt(C5.resetCostRyo) + " Ryo. Your level and XP stay."); d.id = "s5mD";
    box.appendChild(t); box.appendChild(d);
    var msg = el("p", "s5mMsg"); msg.setAttribute("aria-live", "polite");
    if (info.why === "ryo") msg.textContent = "You need " + fmt(C5.resetCostRyo) + " Ryo to reset. You have " + fmt(info.ryo) + " Ryo.";
    else if (info.why === "nothing") msg.textContent = "You have no stat points spent, so there is nothing to reset." + (info.ryo < C5.resetCostRyo ? " You also need " + fmt(C5.resetCostRyo) + " Ryo to reset. You have " + fmt(info.ryo) + " Ryo." : "");
    else msg.textContent = "Refunds " + fmt(info.refund) + " points. You have " + fmt(info.ryo) + " Ryo.";
    box.appendChild(msg);
    var row = el("div", "s5mAct");
    var no = btn("Cancel", "", "Cancel, keep my stats", function () { closeReset(); });
    var yes = btn("Yes, Reset", "warn", "Yes, reset all stats for " + fmt(C5.resetCostRyo) + " Ryo", function () {
      if (yes.disabled) return; yes.disabled = true;   // one click only: no double sends
      var r = a.reset(); if (r) stats.resets++;
      if (!r) { msg.textContent = "Reset did not go through (" + (a.last && a.last.why || "refused") + "). Nothing was charged."; return; }
      clear(); closeReset(); try { done && done(); } catch (e) {}
    });
    if (!info.ok) yes.disabled = true;
    row.appendChild(no); row.appendChild(yes); box.appendChild(row);
    ov.appendChild(box);
    function onKey(e) {
      if (e.key === "Escape" || e.key === "Esc") { e.preventDefault(); e.stopPropagation(); closeReset(); return; }
      if (e.key === "Tab") {   // focus trap: Cancel and Yes (Yes only when enabled)
        var f = [no].concat(yes.disabled ? [] : [yes]), i = f.indexOf(document.activeElement);
        e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
      }
    }
    function onOut(e) { if (e.target === ov) { e.preventDefault(); closeReset(); } }
    box.addEventListener("keydown", onKey); ov.addEventListener("mousedown", onOut); stats.listeners += 2;
    modal = { ov: ov, box: box, onKey: onKey, onOut: onOut, back: back, yes: yes, no: no, msg: msg };
    (document.body || document.documentElement).appendChild(ov); stats.opens++;
    try { no.focus(); } catch (e) {}
    return true;
  }

  // ------------------------------------------------------------ the screen
  function panel(rerender) {
    var box = el("div", "s5"); box.setAttribute("data-sl255", "1");
    if (!on()) return box;
    css(); stats.draws++;
    var a = A(), C5 = C(), N = {};
    // left nav
    var nav = el("nav", "s5nav"); nav.setAttribute("aria-label", "Character menu");
    nav.appendChild(el("div", "s5logo", "SL2"));
    ["Stats", "Inventory", "Clan", "Quests", "Settings"].forEach(function (x, i) {
      var b = el("button", "s5tab" + (i ? "" : " on"), x); b.type = "button";
      if (i) { b.disabled = true; b.title = "Use the menu tabs above"; } else b.setAttribute("aria-current", "page");
      nav.appendChild(b);
    });
    box.appendChild(nav);
    var main = el("div", "s5main"); box.appendChild(main);
    // header
    var hd = el("div", "s5hd"), ht = el("div", "s5ht");
    ht.appendChild(el("h3", "", "CHARACTER STATS")); ht.appendChild(el("p", "s5sub", "Allocate your stat points to grow stronger."));
    hd.appendChild(ht);
    var ap = el("div", "s5ap"); ap.appendChild(el("span", "s5apL", "AVAILABLE POINTS"));
    var apn = el("b", "s5apN"); apn.setAttribute("aria-live", "polite"); N.free = apn;
    var sh = el("span", "s5shu"); sh.setAttribute("aria-hidden", "true");
    var apr = el("span", "s5apR"); apr.appendChild(apn); apr.appendChild(sh); ap.appendChild(apr); hd.appendChild(ap);
    hd.appendChild(btn("\u00d7", "s5x", "Close", function () {
      try { var m = box.closest(".modal"), x = m && m.querySelector("header .x"); x && x.click(); } catch (e) {}
    }));
    main.appendChild(hd);
    var grid = el("div", "s5grid"); main.appendChild(grid);
    // stat rows
    var list = el("div", "s5rows"); grid.appendChild(list); N.rows = {};
    a.KEYS.forEach(function (k) {
      var r = el("div", "s5row"); r.setAttribute("data-stat", k);
      r.appendChild(el("span", "s5ico s5i-" + k));
      var t = el("div", "s5t"); t.appendChild(el("b", "s5nm", a.NAMES[k])); t.appendChild(el("div", "s5d", C5.desc[k])); r.appendChild(t);
      var v = el("div", "s5v"), vt = el("div", "s5vt"), vn = el("b", ""), vp = el("span", "s5up"), bar = el("div", "s5bar"), fill = el("i", "");
      vt.appendChild(vn); vt.appendChild(el("span", "s5of", " / " + C5.hard)); vt.appendChild(vp); bar.appendChild(fill);
      v.appendChild(vt); v.appendChild(bar); r.appendChild(v);
      var m = el("div", "s5ms"), mt = el("div", "s5mt"), mm = el("div", "s5mm"); m.appendChild(mt); m.appendChild(mm); r.appendChild(m);
      var bs = el("div", "s5btns"), B = [];
      [1, 5, 10].forEach(function (n) { var b = btn("+" + n, "pri", "Add " + n + " to " + a.NAMES[k], function () { add(k, n); paint(); }); B.push(b); bs.appendChild(b); });
      r.appendChild(bs);
      r.addEventListener("focusin", function () { if (focusK !== k) { focusK = k; paint(); } });
      N.rows[k] = { vn: vn, vp: vp, fill: fill, mt: mt, mm: mm, B: B, r: r };
      list.appendChild(r);
    });
    var act = el("div", "s5act"), ainfo = el("span", "s5ainfo"); ainfo.setAttribute("aria-live", "polite");
    var bApply = btn("Apply", "pri", "Apply the planned points", function () { var r = applyPlan(false); if (r === true) after(); else paint(); });
    var bClear = btn("Clear", "", "Clear the plan", function () { clear(); paint(); });
    act.appendChild(ainfo); act.appendChild(bClear); act.appendChild(bApply); list.appendChild(act);
    N.ainfo = ainfo; N.apply = bApply; N.clear = bClear;
    // right column
    var side = el("div", "s5side"); grid.appendChild(side);
    function card(title) { var c = el("section", "s5card"); if (title) c.appendChild(el("h4", "", title)); side.appendChild(c); return c; }
    var cb = card("YOUR BUILD"); N.bn = el("b", "s5bn"); N.bd = el("p", "s5bd"); N.bk = el("p", "s5bk"); N.bx = el("p", "s5bx");
    cb.appendChild(N.bn); cb.appendChild(N.bd); cb.appendChild(N.bk); cb.appendChild(N.bx);
    var cg = card("EIGHT GATES"); cg.className += " s5gt"; N.gs = el("b", "s5gs"); N.gw = el("p", "s5gw"); N.gs.setAttribute("aria-live", "polite");
    cg.appendChild(N.gs); cg.appendChild(N.gw); N.gc = cg;
    var cl = card(""); cl.className += " s5lv"; N.lv = el("b", "s5lvN"); N.rk = el("p", "s5rk"); var xb = el("div", "s5bar s5xp"); N.xf = el("i", ""); xb.appendChild(N.xf);
    N.xp = el("p", "s5xpT"); N.rw = el("p", "s5rw"); cl.appendChild(N.lv); cl.appendChild(N.rk); cl.appendChild(xb); cl.appendChild(N.xp); cl.appendChild(N.rw);
    var cm = card("STAT MILESTONES"); N.mk = el("p", "s5mk"); var mb = el("div", "s5bar"); N.mf = el("i", ""); mb.appendChild(N.mf); N.mn = el("p", "s5mn");
    cm.appendChild(N.mk); cm.appendChild(mb); cm.appendChild(N.mn);
    var ci = card("STAT IMPACT"); N.ik = el("p", "s5ik"); N.il = el("ul", "s5il"); ci.appendChild(N.ik); ci.appendChild(N.il); N.ili = [];
    for (var i = 0; i < 3; i++) { var li = el("li", ""), l1 = el("span", ""), l2 = el("b", ""); li.appendChild(l1); li.appendChild(l2); N.il.appendChild(li); N.ili.push([l1, l2]); }
    var bReset = btn("RESET STATS (Cost: " + fmt(C5.resetCostRyo) + " Ryo)", "s5reset", "Reset stats, costs " + fmt(C5.resetCostRyo) + " Ryo", function () { openReset(bReset, after); });
    side.appendChild(bReset); N.reset = bReset;
    box.appendChild(el("div", "s5foot", "Stat points earned: " + C5.pointsPerLevel + " per level \u2022 Maximum Level: " + C5.maxLevel));

    function after() { paint(); }   // the profile changed under us: same nodes, new numbers
    function paint() {
      if (!on()) return; stats.paints++;
      var st = a.st2(); if (!st) return;
      var q = a.preview(st, plan) || a.preview(st, {}), F = a.core;
      N.free.textContent = fmt(q.free);
      a.KEYS.forEach(function (k) {
        var R = N.rows[k], v = q[k] | 0, p = plan[k] | 0, mi = F.msInfo(v);
        R.vn.textContent = v; R.vp.textContent = p ? " (+" + p + ")" : "";
        R.fill.style.width = Math.min(100, v * 100 / C5.hard) + "%";
        R.mt.textContent = mi.next ? "Next: " + mi.nextName + " (" + mi.next + ")" : "Maximum Mastery reached";
        R.mm.textContent = mi.next ? "\u2191 " + mi.need + " more" : "";
        for (var j = 0; j < R.B.length; j++) R.B[j].disabled = q.free <= 0 || v >= C5.hard;
        R.r.className = "s5row" + (k === focusK ? " on" : "");
      });
      var n = used();
      N.ainfo.textContent = armSpend ? "Spend " + n + " points? Click Apply again to confirm." : (n ? n + " points planned. Nothing is saved until Apply." : "Pick points, then Apply.");
      N.apply.textContent = armSpend ? "Confirm Apply" : "Apply"; N.apply.disabled = !n; N.clear.disabled = !n;
      var b = a.cls(q), now = a.cls(st);
      N.bn.textContent = b.name; N.bd.textContent = b.desc;
      N.bk.textContent = "Key Stats: " + (b.key || []).map(function (k) { return a.NAMES[k]; }).join(", ");
      N.bx.textContent = b.name !== now.name ? "Now: " + now.name + ". Builds change as you grow; nothing is locked." : "Builds change as you grow; nothing is locked.";
      if (F.gatesOk) {
        var g0 = F.gatesOk(st), g1 = F.gatesOk(q), gt = gateText(g1), chg = n && g0.ok !== g1.ok;
        N.gs.textContent = gt.state + (chg ? " after Apply" : ""); N.gw.textContent = gt.why;
        N.gc.className = "s5card s5gt " + (g1.ok ? "ok" : "lock"); N.gc.setAttribute("data-gates", g1.ok ? "1" : "0");
      } else N.gc.hidden = true;
      var x = a.xpInfo(), rw = F.nextReward(x.level);
      N.lv.textContent = "Lv. " + x.level; N.rk.textContent = "Rank: " + x.title;
      N.xf.style.width = x.pct + "%";
      N.xp.textContent = x.max ? "Maximum level reached" : x.pct + "%  \u2022  " + fmt(x.left) + " XP Until Next Level";
      N.rw.textContent = rw ? "Next reward at Lv. " + rw.lv + ": " + rw.name : "All level rewards earned";
      var fk = focusK, fv = q[fk] | 0, fm = F.msInfo(fv);
      N.mk.textContent = a.NAMES[fk] + ": " + fv + " / " + C5.hard + (fm.name ? "  \u2022  " + fm.name : "");
      N.mf.style.width = fm.pct + "%";
      N.mn.textContent = fm.next ? "Next: " + fm.nextName + " at " + fm.next + " (" + fm.need + " more)" : "Maximum Mastery reached";
      var im = F.impact(st, q, fk);
      N.ik.textContent = n ? a.NAMES[fk] + " after Apply" : a.NAMES[fk] + " now";
      for (var i = 0; i < N.ili.length; i++) {
        var row = im[i]; if (!row) { N.ili[i][0].textContent = ""; N.ili[i][1].textContent = ""; continue; }
        N.ili[i][0].textContent = row.label;
        N.ili[i][1].textContent = row.cur + row.unit + (row.diff ? " \u2192 " + row.next + row.unit + " (" + (row.diff > 0 ? "+" : "") + row.diff + row.unit + ")" : "");
      }
    }
    paint();
    box.__paint = paint;
    return box;
  }
  W.SL253 = { VERSION: "qj256", on: on, panel: panel, plan: function () { return plan; }, clear: clear, add: add, applyPlan: applyPlan,
    openReset: openReset, closeReset: closeReset, resetOpen: resetOpen, gateText: gateText, stats: stats };
})();
