/* race274.js - SL2 m274: race (path) picker + Heritage. Classic script, needs race274_data.js. No game.js edit.
   Does NOTHING unless the SL2 switch is open (SL2Gfx269.open(): server sl2Open, or localStorage.slM269="1" + owner pass).
   Kill switch: localStorage.slM274="0" or window.__slM274=false. Turns itself off after 3 errors.
   - Picker overlay (mouse, keyboard: arrows / Enter / Esc, touch): opens once per session for a character with no path,
     from the M menu ("Path" entry, via ctl186's __SL186menu hook) and from a Journal card (SL182prov.r274).
   - A path is chosen once; changing it needs the owner pass (SL2Race274.set(id) from the console, or the picker's
     owner mode). Saved in profile.sl2r274 (new key; old saves get it filled on first read).
   - Heritage: chained window.__SL250stat hook (game.js Oo) applies the race trait + Bloodline Echo multipliers; after a
     change player.refreshStats(false) re-reads them (false = keep the current health ratio, never a free heal).
   - Other modules: SL2Race274.race(), .heritage(), .on(), .listen(fn) (called with (race, prev)).
   F8 / console: SL2Race274.f8(). */
(function () {
  "use strict";
  var G = typeof window !== "undefined" ? window : globalThis, D = G.document;
  if (G.SL2Race274 || !D) return;
  var R = G.SL2Race274Data; if (!R) return;
  var T = R.TEXT, VERSION = "m274-1";
  var ST = { errs: 0, off: false, last: "", stat: 0, picks: 0, opened: 0, menu: 0, asked: false };
  var L = [];

  function lsg(k) { try { return G.localStorage ? G.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function killed() { return ST.off || G.__slM274 === false || lsg("slM274") === "0"; }
  function owner() {
    try { if (G.__slOwnerPass === 1 || G.__slOwnerPass === true) return true; } catch (e) {}
    try { var a = G.SLOwnerAuth; if (a && typeof a.unlocked === "function" && a.unlocked() === true) return true; } catch (e) {}
    return lsg("slSL2m2Owner") === "1";
  }
  function sl2() {
    try { var g = G.SL2Gfx269; if (g && typeof g.open === "function") return g.open() === true; } catch (e) {}
    try { var s = G.__slServer; if (s && s.sl2Open === true) return lsg("slM269") !== "0"; } catch (e) {}
    return lsg("slM269") === "1" && owner();
  }
  function on() { return !killed() && sl2(); }
  function fail(where, e) {
    ST.errs++; ST.last = where + ": " + (e && e.message || e);
    try { console.warn("[m274]", ST.last); } catch (x) {}
    if (ST.errs >= 3) { ST.off = true; close(); }
  }
  function guard(where, f) { try { return f(); } catch (e) { fail(where, e); } }
  function SL() { return G.SL || null; }
  function prof() { var s = SL(); return s && s.profile || null; }
  function game() { var s = SL(); return s && s.game || null; }
  function clans() { try { var c = G.__SL2cctx && G.__SL2cctx(); return c && c.CLANS || null; } catch (e) { return null; } }
  function save() { try { if (typeof G.__SL2saveProfile === "function") G.__SL2saveProfile(); else if (SL() && typeof SL().saveNow === "function") SL().saveNow(false); } catch (e) {} }
  function toast(m) { try { var s = SL(); if (s && typeof s.toast === "function") return s.toast(m); } catch (e) {} try { var b = G.__SL2cctx && G.__SL2cctx().bus; b && b.emit && b.emit("toast", m); } catch (e) {} }
  function restat() { try { var g = game(), pl = g && g.player; if (pl && typeof pl.refreshStats === "function") pl.refreshStats(false); } catch (e) {} }

  function block(p) { p = p || prof(); return p ? R.migrate(p) : null; }
  function race(p) { if (!on()) return ""; return R.raceOf(p || prof()); }
  function heritage(p) { p = p || prof(); var r = race(p); return r ? R.heritage(p, r, clans()) : null; }

  /* ------------------------------------------------------------------ Heritage stat hook (chained) */
  var prevStat = G.__SL250stat;
  G.__SL250stat = function (r, p) {
    if (typeof prevStat === "function") { try { prevStat.apply(this, arguments); } catch (e) {} }
    if (!p || !on()) return;
    try { var rc = R.raceOf(p); if (rc) { R.applyStats(r, R.heritage(p, rc, clans())); ST.stat++; } } catch (e) { fail("stat", e); }
  };
  G.__SL250stat.__m274 = 1;

  function emit(rc, prev) { for (var i = 0; i < L.length; i++) { try { L[i](rc, prev); } catch (e) {} } try { G.dispatchEvent(new CustomEvent("sl2race", { detail: { race: rc, prev: prev } })); } catch (e) {} }
  function setRace(id, src) {
    if (!on()) return "off";
    var p = prof(); if (!p) return "noprofile";
    var s = block(p), prev = s.race, own = src === "owner" && owner();
    var why = R.pick(s, id, Date.now(), src || "pick", own); if (why) return why;
    ST.picks++; save(); restat(); if (prev !== id) emit(id, prev);
    return "";
  }

  /* ------------------------------------------------------------------ picker UI */
  var CSS = "#r274{position:fixed;inset:0;z-index:9400;display:flex;align-items:center;justify-content:center;background:rgba(2,4,10,.72);font-family:'Roboto Condensed','Arial Narrow',system-ui,sans-serif;color:#f3f7ff}" +
    "#r274 *{box-sizing:border-box}#r274 .w{width:min(980px,96vw);max-height:94dvh;overflow:auto;background:linear-gradient(180deg,#0d1324,#070a14);border:1px solid rgba(255,255,255,.14);border-radius:12px;padding:16px}" +
    "#r274 h2{margin:0;font-size:24px;letter-spacing:.06em;text-transform:uppercase}#r274 .sub{opacity:.8;margin:4px 0 12px;font-size:14px}" +
    "#r274 .g{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}@media (max-width:760px){#r274 .g{grid-template-columns:1fr 1fr}}" +
    "#r274 .c{font:inherit;color:inherit;text-align:left;background:rgba(255,255,255,.04);border:2px solid rgba(255,255,255,.1);border-radius:10px;padding:12px;cursor:pointer;min-height:150px;touch-action:manipulation}" +
    "#r274 .c:focus-visible,#r274 .c.on{outline:none;border-color:var(--k);background:rgba(255,255,255,.09)}#r274 .c .gl{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:20px;background:var(--k);color:#07101c}" +
    "#r274 .c b{display:block;font-size:18px;margin:8px 0 4px}#r274 .c i{font-style:normal;font-size:13px;opacity:.8}#r274 .c.cur{box-shadow:0 0 0 2px #fff3}" +
    "#r274 .d{margin-top:12px;padding:12px;border-radius:10px;background:rgba(255,255,255,.04);font-size:14px;line-height:1.45}#r274 .d h4{margin:8px 0 2px;font-size:13px;text-transform:uppercase;letter-spacing:.08em;opacity:.7}" +
    "#r274 .f{display:flex;gap:8px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap}#r274 .f button{font:inherit;color:inherit;min-height:44px;padding:8px 16px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.06);cursor:pointer}" +
    "#r274 .f .ok{background:#2a6df0;border-color:#2a6df0}#r274 .f .ok:disabled{opacity:.4;cursor:default}#r274 .k{font-size:12px;opacity:.55;margin-right:auto;align-self:center}";
  var UI = { root: null, sel: 0, mode: "", prevMenu: false };
  function el(t, a, kids) { var e = D.createElement(t); if (a) for (var k in a) { if (k === "text") e.textContent = a[k]; else if (k === "style") e.style.cssText = a[k]; else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), a[k]); else e.setAttribute(k, a[k]); } (kids || []).forEach(function (c) { if (c) e.appendChild(c); }); return e; }
  function lockInput(v) { try { var s = SL(); if (!s) return; if (v) { UI.prevMenu = !!s.menuOpen; s.menuOpen = true; s.input && (s.input.enabled = false); s.input && s.input.releaseLock && s.input.releaseLock(); } else { s.menuOpen = UI.prevMenu; s.input && (s.input.enabled = true); } } catch (e) {} }
  function detail(id) {
    var r = R.BY[id], p = prof(), h = R.heritage(p || {}, id, clans());
    var d = el("div", { class: "d" }, [el("b", { text: r.name + " - " + r.tagline }), el("div", { text: r.desc }), el("h4", { text: T.heritage })]);
    R.describe(h).forEach(function (t) { d.appendChild(el("div", { text: t })); });
    if (!h.rank) d.appendChild(el("div", { text: T.echoNone, style: "opacity:.7" }));
    return d;
  }
  function render() {
    if (!UI.root) return;
    var w = UI.root.firstChild; w.innerHTML = "";
    var cur = R.raceOf(prof()), own = UI.mode === "owner";
    w.appendChild(el("h2", { text: cur && !own ? T.titleVet : T.title }));
    w.appendChild(el("div", { class: "sub", text: own ? T.subOwner : (prof() && (prof().level | 0) > 5 ? T.subVet : T.sub) }));
    var g = el("div", { class: "g", role: "listbox" });
    R.RACES.forEach(function (r, i) {
      var b = el("button", { class: "c" + (i === UI.sel ? " on" : "") + (r.id === cur ? " cur" : ""), role: "option", "aria-selected": i === UI.sel ? "true" : "false", style: "--k:" + r.color,
        onclick: function () { UI.sel = i; render(); } }, [el("div", { class: "gl", text: r.glyph }), el("b", { text: r.name }), el("i", { text: r.tagline })]);
      g.appendChild(b);
    });
    w.appendChild(g);
    var id = R.RACES[UI.sel].id; w.appendChild(detail(id));
    var locked = cur && cur !== id && !own;
    var ok = el("button", { class: "ok", text: own ? T.confirmOwner : T.confirm, onclick: function () { choose(id); } });
    if (locked || (cur === id && !own)) ok.disabled = true;
    w.appendChild(el("div", { class: "f" }, [el("span", { class: "k", text: locked ? T.locked : T.keysHint }), el("button", { text: cur ? T.close : T.later, onclick: function () { close(); } }), ok]));
    try { var on1 = g.children[UI.sel]; on1 && on1.focus && on1.focus({ preventScroll: true }); } catch (e) { }
  }
  function choose(id) {
    var why = setRace(id, UI.mode === "owner" ? "owner" : "pick");
    if (why) { if (why === "locked") toast(T.locked); return; }
    toast((UI.mode === "owner" ? T.changed : T.picked + " " + R.BY[id].name) + ".");
    close();
  }
  function onKey(e) {
    if (!UI.root) return;
    var k = e.key, n = R.RACES.length, cols = G.innerWidth <= 760 ? 2 : 4;
    if (k === "ArrowRight") UI.sel = (UI.sel + 1) % n; else if (k === "ArrowLeft") UI.sel = (UI.sel + n - 1) % n;
    else if (k === "ArrowDown") UI.sel = Math.min(n - 1, UI.sel + cols); else if (k === "ArrowUp") UI.sel = Math.max(0, UI.sel - cols);
    else if (k === "Enter" || k === " ") { var t = e.target; if (t && t.tagName === "BUTTON" && !/\bc\b/.test(t.className)) return; choose(R.RACES[UI.sel].id); e.preventDefault(); e.stopPropagation(); return; }
    else if (k === "Escape") close(); else return;
    e.preventDefault(); e.stopPropagation(); render();
  }
  function open(mode) {
    if (!on()) return false;
    return guard("open", function () {
      if (UI.root) return true;
      if (!D.getElementById("r274css")) { var s = el("style", { id: "r274css" }); s.textContent = CSS; D.head.appendChild(s); }
      UI.mode = mode === "owner" && owner() ? "owner" : "";
      var cur = R.raceOf(prof()); UI.sel = 0; R.RACES.forEach(function (r, i) { if (r.id === cur) UI.sel = i; });
      UI.root = el("div", { id: "r274", role: "dialog", "aria-modal": "true", "aria-label": T.title }, [el("div", { class: "w" })]);
      UI.root.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
      D.body.appendChild(UI.root); D.addEventListener("keydown", onKey, true);
      lockInput(true); ST.opened++; render(); return true;
    });
  }
  function close() {
    if (!UI.root) return;
    try { D.removeEventListener("keydown", onKey, true); UI.root.parentNode && UI.root.parentNode.removeChild(UI.root); } catch (e) {}
    UI.root = null; lockInput(false);
  }

  /* ------------------------------------------------------------------ M menu entry + journal card */
  function hookMenu() {
    var m = G.__SL186menu; if (typeof m !== "function" || m.__m274) return;
    var f = function (mk, h) {
      var r = m.apply(this, arguments);
      if (!on() || typeof mk !== "function" || typeof h !== "function" || !prof()) return r;
      try {
        ST.menu++;
        var b = mk("\u2726", T.title.split(" ").pop(), function () { try { var s = SL(); s && s.menuOpen && s.closeMenu && s.closeMenu(); } catch (e) {} setTimeout(function () { open(owner() ? "owner" : ""); }, 0); });
        return (r || []).concat([h("div", { class: "gm2Sec", "data-r274": "menu" }, h("div", { class: "gm2SecT" }, R.TEXT.heritage), h("div", { class: "gm2Icons" }, b))]);
      } catch (e) { fail("menu", e); return r; }
    };
    f.__m274 = 1; G.__SL186menu = f;
  }
  function hookJournal() {
    var P = G.SL182prov || (G.SL182prov = {}); if (P.r274) return;
    P.r274 = {
      cards: function (p) {
        if (!on() || !p || R.raceOf(p)) return [];
        return [{ key: "r274:pick", id: "r274pick", provider: "r274", cat: "clan", title: T.journalTitle, desc: T.journalDesc, rank: "D", minLevel: 1,
          state: "active", lock: "", objectives: [{ label: T.journalStep, have: 0, need: 1 }], rewards: [], tracked: false, noAbandon: true, srcLabel: T.journalSrc }];
      },
      act: function (w, c) { if (c && c.provider === "r274") open(""); }
    };
  }

  /* ------------------------------------------------------------------ install loop (1 Hz, cheap) */
  var bornAt = 0;
  function tick() {
    if (killed()) { close(); return; }
    guard("tick", function () {
      hookMenu(); hookJournal();
      if (!on()) return;
      var s = SL(), p = prof(); if (!s || !p || !s.playing) { bornAt = 0; return; }
      block(p);
      if (!bornAt) bornAt = Date.now();
      var asked = false; try { asked = G.sessionStorage && G.sessionStorage.getItem("slR274ask") === "1"; } catch (e) {}
      if (!R.raceOf(p) && !asked && !ST.asked && !s.menuOpen && Date.now() - bornAt > 4000) {
        ST.asked = true; try { G.sessionStorage && G.sessionStorage.setItem("slR274ask", "1"); } catch (e) {}
        open("");
      }
    });
  }
  var iv = setInterval(tick, 1000);

  G.SL2Race274 = {
    VERSION: VERSION, on: on, race: race, heritage: heritage, open: open, close: close, block: block,
    listen: function (f) { if (typeof f === "function") L.push(f); },
    set: function (id) { if (!owner()) return "owner only"; return setRace(id, "owner") || "ok"; },
    f8: function () { var h = heritage(); return { v: VERSION, on: on(), killed: killed(), errs: ST.errs, last: ST.last, race: race(), rank: h ? h.rank : 0, stat: ST.stat, picks: ST.picks, opened: ST.opened, menu: ST.menu }; },
    _tick: tick, _stop: function () { clearInterval(iv); close(); }
  };
})();
