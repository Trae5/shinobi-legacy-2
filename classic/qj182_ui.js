/* qj182_ui.js — SL2 Quest Journal window (m239), loaded lazily on the first open. Shared SL2 UI shell (.sl2ui) that the
   M menu reuses later. Closed = removed: no DOM, no style tag, no listeners, no timers, no rAF. */
(function (G) {
  "use strict";
  var D = document, C = G.SL182core;
  var CSS = [
    ".sl2ui{position:fixed;inset:0;z-index:9300;display:flex;align-items:center;justify-content:center;background:rgba(2,4,10,.62);font-family:'Roboto Condensed','Arial Narrow',system-ui,sans-serif;color:#eef3ff;letter-spacing:.01em}",
    ".sl2ui *{box-sizing:border-box}",
    ".sl2ui .qjWin{width:min(1100px,96vw);height:min(680px,92vh);display:grid;grid-template-rows:auto 1fr;background:rgba(8,11,20,.97);border:1px solid rgba(90,150,255,.45);border-radius:10px;overflow:hidden;box-shadow:0 18px 48px rgba(0,0,0,.6)}",
    ".sl2ui .qjHead{display:flex;align-items:center;gap:12px;padding:10px 14px;border-bottom:1px solid rgba(90,150,255,.25)}",
    ".sl2ui .qjTitle{font-size:20px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;margin-right:auto}",
    ".sl2ui button{font:inherit;color:inherit;background:transparent;border:1px solid transparent;border-radius:6px;cursor:pointer}",
    ".sl2ui button:focus-visible,.sl2ui .on{outline:none;border-color:rgba(90,150,255,.9)}",
    ".sl2ui .qjFilt{padding:5px 12px;background:rgba(90,150,255,.08)}.sl2ui .qjFilt.on{background:rgba(90,150,255,.28)}",
    ".sl2ui .qjX{width:34px;height:34px;font-size:18px;border-color:rgba(238,243,255,.2)}",
    ".sl2ui .qjBody{display:grid;grid-template-columns:210px 1fr 340px;min-height:0}",
    ".sl2ui .qjRail{display:flex;flex-direction:column;gap:2px;padding:8px;border-right:1px solid rgba(90,150,255,.18);overflow:auto}",
    ".sl2ui .qjCat{display:flex;align-items:center;gap:8px;padding:8px 9px;text-align:left}",
    ".sl2ui .qjCat i{font-style:normal;font-size:11px;font-weight:700;width:26px;height:20px;line-height:20px;text-align:center;border-radius:4px;background:rgba(90,150,255,.18)}",
    ".sl2ui .qjCat b{font-weight:400;flex:1}.sl2ui .qjCat em{font-style:normal;font-size:12px;opacity:.75}",
    ".sl2ui .qjCat.on{background:rgba(90,150,255,.2)}",
    ".sl2ui .qjList{padding:10px;overflow:auto;display:flex;flex-direction:column;gap:6px}",
    ".sl2ui .qjCard{display:block;width:100%;text-align:left;padding:9px 11px;background:rgba(255,255,255,.03);border-color:rgba(238,243,255,.08)}",
    ".sl2ui .qjCard.on{background:rgba(90,150,255,.14)}.sl2ui .qjCard.trk{box-shadow:inset 3px 0 0 rgba(90,150,255,1)}",
    ".sl2ui .qjRow{display:flex;align-items:center;gap:8px}.sl2ui .qjRow b{flex:1;font-weight:700}",
    ".sl2ui .qjRk{font-size:11px;font-weight:700;padding:1px 6px;border-radius:4px;color:#06080f}",
    ".sl2ui .rkD{background:#9fb4d8}.sl2ui .rkC{background:#7fd0a8}.sl2ui .rkB{background:#6fa8ff}.sl2ui .rkA{background:#c79bff}.sl2ui .rkS{background:#ffd27a}",
    ".sl2ui .qjSub{font-size:13px;opacity:.72;margin-top:3px}.sl2ui .qjLock{font-size:12px;color:#ffc58a;margin-top:3px}",
    ".sl2ui .qjBar{height:4px;margin-top:6px;background:rgba(238,243,255,.1);border-radius:2px;overflow:hidden}.sl2ui .qjBar i{display:block;height:100%;background:rgb(90,150,255)}",
    ".sl2ui .qjDet{padding:14px;border-left:1px solid rgba(90,150,255,.18);overflow:auto;display:flex;flex-direction:column;gap:10px}",
    ".sl2ui .qjDet h3{margin:0;font-size:18px}.sl2ui .qjDet p{margin:0;font-size:14px;line-height:1.4;opacity:.85}",
    ".sl2ui .qjObj{display:flex;justify-content:space-between;font-size:14px;padding:5px 0;border-bottom:1px solid rgba(238,243,255,.07)}",
    ".sl2ui .qjRw{display:flex;gap:8px;flex-wrap:wrap}.sl2ui .qjRw span{font-size:13px;padding:3px 8px;border-radius:4px;background:rgba(90,150,255,.12)}",
    ".sl2ui .qjAct{display:flex;gap:8px;flex-wrap:wrap;margin-top:auto}.sl2ui .qjAct button{padding:8px 12px;background:rgba(90,150,255,.18);border-color:rgba(90,150,255,.4)}",
    ".sl2ui .qjAct button.warn{background:rgba(255,120,120,.12);border-color:rgba(255,120,120,.45)}",
    ".sl2ui .qjEmpty{opacity:.7;font-size:14px;padding:18px 6px;line-height:1.45}.sl2ui .qjHint{font-size:12px;opacity:.55}",
    ".sl2ui .qjBack{display:none;padding:6px 10px;border-color:rgba(238,243,255,.2)}",
    "@media (max-width:760px){.sl2ui .qjWin{width:100vw;height:100vh;border-radius:0}.sl2ui .qjBody{grid-template-columns:1fr;grid-template-rows:auto 1fr}",
    ".sl2ui .qjRail{flex-direction:row;overflow-x:auto;border-right:0;border-bottom:1px solid rgba(90,150,255,.18)}.sl2ui .qjCat{flex:0 0 auto}.sl2ui .qjCat i{display:none}.sl2ui .qjCat b{white-space:nowrap}",
    ".sl2ui .qjDet{display:none;border-left:0}.sl2ui.sheet .qjDet{display:flex;position:absolute;inset:0;background:rgba(8,11,20,.99)}.sl2ui .qjBack{display:inline-block}",
    ".sl2ui .qjHint{display:none}.sl2ui .qjBody{grid-template-columns:minmax(0,1fr)}",
    ".sl2ui .qjHead{flex-wrap:wrap;row-gap:8px;padding:8px 10px}.sl2ui .qjTitle{order:1;font-size:17px;min-width:0;flex:1 1 calc(100% - 50px)}.sl2ui .qjX{order:2;flex:0 0 34px}",
    ".sl2ui .qjFilt{order:3;flex:1 1 0;min-width:0;padding:6px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sl2ui .qjCard,.sl2ui .qjDet p{overflow-wrap:anywhere}}",
    "@media (prefers-reduced-motion:no-preference){.sl2ui .qjWin{animation:qjIn .14s ease-out}@keyframes qjIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}}"
  ].join("\n");

  var root = null, api = null, S = null, cards = [], view = [], armed = null, onKeyRef = null;
  function el(tag, cls, txt, at) { var e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (at) for (var k in at) e.setAttribute(k, at[k]); return e; }
  function phone() { return (G.innerWidth || 1280) <= 760; }
  function br() { return S && S.qj182; }
  function prof() { return S && (S.profile || (S.game && S.game.player && S.game.player.profile)); }
  function collect() {
    var p = prof(); cards = C.classicCards(br(), p).concat(/*qj248*/(function () { var o = [], P = G.SL182prov; if (P) for (var k in P) { try { o = o.concat(P[k].cards(p, S) || []); } catch (e) {} } return o; })()/*/qj248*/, C.linkCards({ m149: !!G.SL149om }));
  }
  function st() { return api.state; }
  function curList() { return C.list(cards, st().cat, st().filter); }
  function selCard() { var k = st().sel[st().cat + ":" + st().filter]; for (var i = 0; i < view.length; i++) if (view[i].key === k) return view[i]; return view[0] || null; }

  function render() {
    if (!root) return;
    collect(); view = curList();
    var s = st(), g = C.group(cards), sc = root.querySelector(".qjList"), keep = sc ? sc.scrollTop : 0;
    if (sc) s.scroll[s.cat + ":" + s.filter] = keep;
    var win = root.querySelector(".qjWin"); win.innerHTML = "";
    var head = el("div", "qjHead"); head.appendChild(el("div", "qjTitle", "Quest Journal"));
    C.FILTERS.forEach(function (f) { var b = el("button", "qjFilt" + (s.filter === f.id ? " on" : ""), f.label, { "data-qj": "filter:" + f.id, type: "button" }); head.appendChild(b); });
    head.appendChild(el("span", "qjHint", "\u2191\u2193 select \u00b7 \u2190\u2192 category \u00b7 A accept \u00b7 T track \u00b7 X abandon \u00b7 Esc close"));
    head.appendChild(el("button", "qjX", "\u00d7", { "data-qj": "close", "aria-label": "Close journal", type: "button" }));
    var body = el("div", "qjBody"), rail = el("div", "qjRail", null, { role: "tablist" });
    C.CATS.forEach(function (c, i) {
      var b = el("button", "qjCat" + (s.cat === c.id ? " on" : ""), null, { "data-qj": "cat:" + c.id, type: "button", role: "tab", title: c.label + " (" + ((i + 1) % 10) + ")" });
      b.appendChild(el("i", null, c.ic)); b.appendChild(el("b", null, c.label)); b.appendChild(el("em", null, String(g[c.id].open || ""))); rail.appendChild(b);
    });
    var lst = el("div", "qjList"), cur = selCard();
    if (!view.length) {
      var cl = C.CATS.filter(function (c) { return c.id === s.cat; })[0].label;
      lst.appendChild(el("div", "qjEmpty", s.filter === "available" ? cl + " open with Shinobi Legacy II. Nothing to pick up here yet." : s.filter === "active" ? "No active " + cl.toLowerCase() + "." : "No completed " + cl.toLowerCase() + " yet."));
    }
    view.forEach(function (c) {
      var b = el("button", "qjCard" + (cur && cur.key === c.key ? " on" : "") + (c.tracked ? " trk" : ""), null, { "data-qj": "card:" + c.key, type: "button" });
      var r = el("div", "qjRow"); r.appendChild(el("span", "qjRk rk" + c.rank, c.rank)); r.appendChild(el("b", null, c.title));
      if (c.state === "active") r.appendChild(el("span", "qjSub", C.pct(c) + "%"));
      b.appendChild(r);
      b.appendChild(el("div", "qjSub", (c.rewards || []).map(rw).join(" \u00b7 ") || (c.state === "link" ? "Opens its board" : "")));
      if (c.lock) b.appendChild(el("div", "qjLock", c.lock));
      if (c.state === "active") { var bar = el("div", "qjBar"), f = el("i"); f.style.width = C.pct(c) + "%"; bar.appendChild(f); b.appendChild(bar); }
      lst.appendChild(b);
    });
    var det = el("div", "qjDet");
    det.appendChild(el("button", "qjBack", "\u2190 Back", { "data-qj": "back", type: "button" }));
    if (cur) {
      det.appendChild(el("h3", null, cur.title));
      det.appendChild(el("div", "qjRow", null)).appendChild(el("span", "qjRk rk" + cur.rank, cur.rank + "-Rank"));
      if (cur.desc) det.appendChild(el("p", null, cur.desc));
      if (cur.lock) det.appendChild(el("div", "qjLock", cur.lock));
      (cur.objectives || []).forEach(function (o) { var r = el("div", "qjObj"); r.appendChild(el("span", null, (o.have >= o.need ? "\u2713 " : "\u25a1 ") + o.label)); r.appendChild(el("span", null, o.have + " / " + o.need)); det.appendChild(r); });
      if (cur.rewards && cur.rewards.length) { var rws = el("div", "qjRw"); cur.rewards.forEach(function (x) { rws.appendChild(el("span", null, rw(x))); }); det.appendChild(rws); }
      var act = el("div", "qjAct");
      if (cur.state === "available") act.appendChild(el("button", null, "Accept (A)", { "data-qj": "accept", type: "button" }));
      if (cur.state === "active") {
        act.appendChild(el("button", null, cur.tracked ? "Tracking" : "Track (T)", { "data-qj": "track", type: "button" }));
        /*qj248*/cur.noAbandon || /*/qj248*/act.appendChild(el("button", "warn", armed === cur.key ? "Confirm abandon" : "Abandon (X)", { "data-qj": "abandon", type: "button" }));
      }
      act.appendChild(el("button", null, /*qj248*/cur.srcLabel || /*/qj248*/(cur.state === "link" ? "Open Mission HQ" : "Open Mission Desk"), { "data-qj": "source", type: "button" }));
      det.appendChild(act);
    } else det.appendChild(el("div", "qjEmpty", "Pick a quest to see its objectives and rewards."));
    body.appendChild(rail); body.appendChild(lst); body.appendChild(det);
    win.appendChild(head); win.appendChild(body);
    lst.scrollTop = s.scroll[s.cat + ":" + s.filter] || 0;
  }
  function rw(x) { return x.k === "xp" ? "+" + x.v + " XP" : x.k === "ryo" ? "+" + x.v + " ryo" : String(x.v); }

  function setSel(c) { if (c) st().sel[st().cat + ":" + st().filter] = c.key; }
  function move(d) { if (!view.length) return; var c = selCard(), i = Math.max(0, view.indexOf(c)); i = Math.min(view.length - 1, Math.max(0, i + d)); setSel(view[i]); armed = null; render(); }
  function cat(id) { st().cat = id; armed = null; root && root.classList.remove("sheet"); render(); }
  function catStep(d) { var i = C.CATS.findIndex(function (c) { return c.id === st().cat; }); cat(C.CATS[(i + d + C.CATS.length) % C.CATS.length].id); }
  function act(a, arg) {
    var b = br(), p = prof(), c = selCard();
    /*qj248*/var PV = c && c.provider !== "classic" && c.provider !== "m149" && G.SL182prov && G.SL182prov[c.provider];
    if (PV && (a === "accept" || a === "track" || a === "abandon" || a === "source")) { if (a === "abandon" && c.noAbandon) return; var pr = null; try { pr = PV.act(a, c, p, S); } catch (e) {} if (pr === "close") return close(); return render(); }/*/qj248*/
    switch (a) {
      case "close": return close();
      case "filter": st().filter = arg; armed = null; root.classList.remove("sheet"); return render();
      case "cat": return cat(arg);
      case "card": for (var i = 0; i < view.length; i++) if (view[i].key === arg) { setSel(view[i]); armed = null; if (phone()) root.classList.add("sheet"); return render(); } return;
      case "back": root.classList.remove("sheet"); return render();
      case "accept": if (c && c.provider === "classic" && c.state === "available" && b && p) { try { b.Gu(p, c.id); } catch (e) {} } return render();
      case "track": if (c && c.provider === "classic" && c.state === "active" && p) p.missions.tracked = c.id; return render();
      case "abandon":
        if (!c || c.provider !== "classic" || c.state !== "active") return;
        if (armed !== c.key) { armed = c.key; return render(); }
        armed = null; try { b && p && b.ib(p, c.id); } catch (e) {} return render();
      case "source": close(); try { S.openMenu("missions", { qjBypass: 1 }); } catch (e) {} return;
    }
  }
  function onClick(e) { var t = e.target; while (t && t !== root && !(t.getAttribute && t.getAttribute("data-qj"))) t = t.parentNode; if (!t || t === root) { if (e.target === root) close(); return; } var v = t.getAttribute("data-qj"), k = v.indexOf(":"); act(k < 0 ? v : v.slice(0, k), k < 0 ? "" : v.slice(k + 1)); }
  function onKey(e) {
    if (!root) return;
    var tg = e.target && e.target.tagName || ""; if (tg === "INPUT" || tg === "TEXTAREA") return;
    var keys = (S && S.settings && S.settings.keys) || {}, jc = C.journalCode(keys), c = e.code;
    e.stopImmediatePropagation(); e.preventDefault && e.preventDefault();
    if (e.type !== "keydown" || e.repeat && c !== "ArrowUp" && c !== "ArrowDown") return;
    if (c === "Escape") { if (root.classList.contains("sheet")) return act("back"); return close(); }
    if (jc && c === jc) return close();
    if (c === "ArrowUp") return move(-1); if (c === "ArrowDown") return move(1);
    if (c === "ArrowLeft") return catStep(-1); if (c === "ArrowRight") return catStep(1);
    if (c === "Enter" || c === "Space") { var x = selCard(); return x ? (phone() ? (root.classList.add("sheet"), render()) : act(x.state === "available" ? "accept" : x.state === "link" ? "source" : "track")) : void 0; }
    if (c === "KeyA") return act("accept"); if (c === "KeyT") return act("track"); if (c === "KeyX") return act("abandon"); if (c === "KeyO") return act("source");
    if (c === "Tab" || c === "KeyF") { var fi = C.FILTERS.findIndex(function (f) { return f.id === st().filter; }); return act("filter", C.FILTERS[(fi + (e.shiftKey ? 2 : 1)) % 3].id); }
    var m = /^Digit(\d)$/.exec(c); if (m) { var n = (+m[1] + 9) % 10; return cat(C.CATS[n].id); }
  }
  function open(a, s) {
    if (root) return; api = a; S = s; armed = null;
    var css = el("style", null, CSS, { id: "qj182Css" }); D.head.appendChild(css);
    root = el("div", "sl2ui", null, { id: "qj182", role: "dialog", "aria-label": "Quest Journal" }); root.appendChild(el("div", "qjWin"));
    root.addEventListener("click", onClick); onKeyRef = onKey;
    G.addEventListener("keydown", onKeyRef, true); G.addEventListener("keyup", onKeyRef, true);
    (D.getElementById("ui") || D.body).appendChild(root);
    try { S.menuOpen = true; S.input.enabled = false; S.input.releaseLock && S.input.releaseLock(); } catch (e) {}
    api.open = true; render();
    try { var f = root.querySelector(".qjCard.on") || root.querySelector(".qjCat.on"); f && f.focus && f.focus(); } catch (e) {}
  }
  function close() {
    if (!root) return;
    var sc = root.querySelector(".qjList"); if (sc) st().scroll[st().cat + ":" + st().filter] = sc.scrollTop;
    G.removeEventListener("keydown", onKeyRef, true); G.removeEventListener("keyup", onKeyRef, true); root.removeEventListener("click", onClick);
    root.remove(); root = null; var css = D.getElementById("qj182Css"); css && css.remove();
    try { if (D.activeElement && D.activeElement !== D.body && D.activeElement.blur) D.activeElement.blur(); } catch (e) {}
    try { S.menuOpen = false; S.input.enabled = true; } catch (e) {}
    api.open = false;
  }
  G.SL182ui = { open: open, close: close, act: act, isOpen: function () { return !!root; } };
})(typeof globalThis !== "undefined" ? globalThis : this);
