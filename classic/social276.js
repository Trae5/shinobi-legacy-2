/* social276.js - SL2 m276: Friends + Mail panel for the srv212 /api/sl2/friends/* and /api/sl2/mail/* routes.
   Needs net276.js (SL2Net276.call / usable / creds). Classic script. Opened from the M menu ("Friends", via ctl186's
   __SL186menu hook) or SL2Social276.open(). Mouse, keyboard (Tab / Enter / Esc) and touch (44 px targets).
   Off unless the SL2 switch is open. Kill switch: localStorage.slM276net="0" (same as net276); off after 3 errors.
   When the server has no Friends / Mail (older build, 404 / 501, feature off) the panel only says so; nothing is stored
   on this device and nothing is sent. Server rules shown to the player: friend codes SF-XXXXXXXX, mail only between
   friends, 50 messages per inbox, messages kept 30 days. */
(function () {
  "use strict";
  var G = typeof window !== "undefined" ? window : globalThis, D = G.document;
  if (G.SL2Social276 || !D) return;
  var VERSION = "m276soc-1";
  var TXT = {
    title: "Friends & Mail", friends: "Friends", mail: "Mail", close: "Close", yourCode: "Your friend code", copy: "Copy", copied: "Copied",
    addPh: "SF-XXXXXXXX", add: "Add friend", requests: "Requests for you", sent: "Requests you sent", list: "Friends", blocked: "Blocked",
    accept: "Accept", decline: "Decline", cancel: "Cancel", remove: "Remove", block: "Block", unblock: "Unblock", write: "Write",
    none: "Nobody here yet. Share your code or add a friend's code.", online: "online", offline: "away",
    inbox: "Inbox", compose: "New message", to: "To", subject: "Subject", body: "Message", send: "Send", del: "Delete", delRead: "Delete all read",
    empty: "No messages.", back: "Back", reply: "Reply", rules: "Mail goes only between friends. Your inbox holds 50 messages, kept for 30 days.",
    off: "Friends and mail aren't open on this server yet.", busy: "Working...", noAcc: "Link a cloud save or wallet first to use friends and mail.",
    badCode: "Friend codes look like SF-1A2B3C4D.", sentOk: "Request sent.", addedOk: "You're now friends.", mailOk: "Message sent.", confirmRemove: "Tap again to confirm.",
    netErr: "Couldn't reach the server. Try again in a moment.", unread: "new", from: "From"
  };
  var ST = { errs: 0, off: false, last: "", opens: 0, calls: 0 };
  function lsg(k) { try { return G.localStorage ? G.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function killed() { return ST.off || G.__slM276net === false || lsg("slM276net") === "0"; }
  function N() { return G.SL2Net276 || null; }
  function on() { var n = N(); return !killed() && !!n && n.on(); }
  function fail(where, e) { ST.errs++; ST.last = where + ": " + (e && e.message || e); try { console.warn("[m276soc]", ST.last); } catch (x) {} if (ST.errs >= 3) { ST.off = true; close(); } }
  function SL() { return G.SL || null; }

  var UI = { root: null, tab: "friends", me: null, mail: null, msg: null, compose: null, note: "", busy: false, prevMenu: false, arm: "" };
  function el(t, a, kids) { var e = D.createElement(t); if (a) for (var k in a) { var v = a[k]; if (v == null) continue; if (k === "text") e.textContent = v; else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } (kids || []).forEach(function (c) { if (c) e.appendChild(c); }); return e; }
  var CSS = "#s276{position:fixed;inset:0;z-index:9350;display:flex;align-items:center;justify-content:center;background:rgba(2,4,10,.7);font-family:'Roboto Condensed','Arial Narrow',system-ui,sans-serif;color:#f3f7ff}" +
    "#s276 *{box-sizing:border-box}#s276 .w{width:min(720px,96vw);height:min(640px,94dvh);display:flex;flex-direction:column;background:linear-gradient(180deg,#0d1324,#070a14);border:1px solid rgba(255,255,255,.14);border-radius:12px;overflow:hidden}" +
    "#s276 .h{display:flex;gap:8px;align-items:center;padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.1)}#s276 .h b{margin-right:auto;font-size:18px;letter-spacing:.06em;text-transform:uppercase}" +
    "#s276 button{font:inherit;color:inherit;min-height:44px;min-width:44px;padding:6px 12px;border-radius:8px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.06);cursor:pointer;touch-action:manipulation}" +
    "#s276 button.on,#s276 button.p{background:#2a6df0;border-color:#2a6df0}#s276 button:focus-visible,#s276 input:focus-visible,#s276 textarea:focus-visible,#s276 select:focus-visible{outline:2px solid #9ad0ff;outline-offset:1px}" +
    "#s276 .b{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:10px}#s276 h4{margin:6px 0 0;font-size:12px;text-transform:uppercase;letter-spacing:.08em;opacity:.65}" +
    "#s276 .r{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:6px 8px;border-radius:8px;background:rgba(255,255,255,.035)}#s276 .r .n{margin-right:auto;min-width:0;overflow:hidden;text-overflow:ellipsis}" +
    "#s276 .dot{width:8px;height:8px;border-radius:50%;background:#555;display:inline-block;margin-right:6px}#s276 .dot.on{background:#3ddc84}" +
    "#s276 input,#s276 textarea,#s276 select{font:inherit;color:inherit;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.2);border-radius:8px;padding:8px;min-height:44px;width:100%}" +
    "#s276 textarea{min-height:120px;resize:vertical}#s276 .nt{font-size:13px;opacity:.85;min-height:18px}#s276 .code{font:700 20px ui-monospace,monospace;letter-spacing:.08em}#s276 .u{font-weight:700}#s276 .tg{font-size:11px;background:#a3101e;border-radius:4px;padding:1px 5px;margin-left:6px}";
  function lockInput(v) { try { var s = SL(); if (!s) return; if (v) { UI.prevMenu = !!s.menuOpen; s.menuOpen = true; s.input && (s.input.enabled = false); s.input && s.input.releaseLock && s.input.releaseLock(); } else { s.menuOpen = UI.prevMenu; s.input && (s.input.enabled = true); } } catch (e) {} }
  function onKey(e) { if (!UI.root) return; if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; } e.stopPropagation(); }

  /* ------------------------------------------------------------------ server calls */
  function api(path, extra) {
    var n = N(), c = n && n.creds(); if (!c) return Promise.resolve({ s: -1, j: {} });
    var b = {}; for (var k in c) b[k] = c[k]; var p = SL() && SL().profile; if (p && p.name) b.name = String(p.name).slice(0, 24);
    if (extra) for (k in extra) b[k] = extra[k];
    ST.calls++; UI.busy = true; render();
    return n.call(path, b).then(function (r) {
      UI.busy = false; if (r.s === 404 || r.s === 501 || (r.s === 200 && r.j && (r.j.off === true || r.j.live === false && !r.j.owner && !r.j.me && !r.j.mail))) { n.soften("social", r); UI.note = TXT.off; UI.closed = true; }
      else if (r.s === 0) UI.note = TXT.netErr; else if (r.s !== 200) UI.note = typeof r.j.error === "string" ? r.j.error.slice(0, 120) : TXT.netErr;
      return r;
    });
  }
  function loadMe() { return api("/api/sl2/friends/me").then(function (r) { if (r.s === 200 && r.j.me) UI.me = r.j.me; render(); return r; }); }
  function loadMail() { return api("/api/sl2/mail/inbox").then(function (r) { if (r.s === 200 && Array.isArray(r.j.mail)) UI.mail = r.j.mail; render(); return r; }); }
  function fop(op, fc) { UI.note = ""; return api("/api/sl2/friends/" + op, { fc: fc }).then(function (r) { if (r.s === 200 && r.j.me) { UI.me = r.j.me; if (op === "add") UI.note = r.j.accepted ? TXT.addedOk : TXT.sentOk; } render(); return r; }); }
  function fcOk(s) { return /^SF-[0-9A-F]{8}$/.test(s); }

  /* ------------------------------------------------------------------ views */
  function friendsView(B) {
    var me = UI.me;
    if (!me) { B.appendChild(el("div", { class: "nt", text: UI.busy ? TXT.busy : UI.note })); return; }
    var codeBtn = el("button", { text: TXT.copy, onclick: function () { try { G.navigator.clipboard.writeText(me.fc); UI.note = TXT.copied; } catch (e) { UI.note = me.fc; } render(); } });
    B.appendChild(el("div", { class: "r" }, [el("span", { class: "n" }, [el("div", { text: TXT.yourCode, style: "font-size:12px;opacity:.7" }), el("div", { class: "code", text: me.fc })]), codeBtn]));
    var inp = el("input", { type: "text", inputmode: "text", autocomplete: "off", autocapitalize: "characters", maxlength: "11", placeholder: TXT.addPh, "aria-label": TXT.add });
    inp.value = UI.addVal || "";
    var go = function () { UI.addVal = String(inp.value || ""); var v = UI.addVal.trim().toUpperCase(); if (v.length === 8) v = "SF-" + v; if (!fcOk(v)) { UI.note = TXT.badCode; render(); return; } UI.addVal = ""; fop("add", v); };
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } });
    B.appendChild(el("div", { class: "r" }, [inp, el("button", { class: "p", text: TXT.add, onclick: go })]));
    function row(x, btns) { return el("div", { class: "r" }, [el("span", { class: "n", text: (x.n || x.fc) + (x.n ? "  " + x.fc : "") }, x.on !== undefined ? [el("i", { class: "dot" + (x.on ? " on" : ""), title: x.on ? TXT.online : TXT.offline })] : null)].concat(btns)); }
    if (me.inReq && me.inReq.length) { B.appendChild(el("h4", { text: TXT.requests })); me.inReq.forEach(function (x) { B.appendChild(row(x, [el("button", { class: "p", text: TXT.accept, onclick: function () { fop("accept", x.fc); } }), el("button", { text: TXT.decline, onclick: function () { fop("decline", x.fc); } })])); }); }
    B.appendChild(el("h4", { text: TXT.list + " (" + (me.friends || []).length + ")" }));
    if (!(me.friends || []).length) B.appendChild(el("div", { class: "nt", text: TXT.none }));
    (me.friends || []).forEach(function (x) {
      var armed = UI.arm === "rm:" + x.fc, armedB = UI.arm === "bl:" + x.fc;
      B.appendChild(row(x, [el("button", { text: TXT.write, onclick: function () { UI.tab = "mail"; UI.compose = { to: x.fc, sub: "", txt: "" }; render(); } }),
        el("button", { text: armed ? TXT.confirmRemove : TXT.remove, onclick: function () { if (armed) { UI.arm = ""; fop("remove", x.fc); } else { UI.arm = "rm:" + x.fc; render(); } } }),
        el("button", { text: armedB ? TXT.confirmRemove : TXT.block, onclick: function () { if (armedB) { UI.arm = ""; fop("block", x.fc); } else { UI.arm = "bl:" + x.fc; render(); } } })]));
    });
    if (me.outReq && me.outReq.length) { B.appendChild(el("h4", { text: TXT.sent })); me.outReq.forEach(function (x) { B.appendChild(row(x, [el("button", { text: TXT.cancel, onclick: function () { fop("cancel", x.fc); } })])); }); }
    if (me.blocked && me.blocked.length) { B.appendChild(el("h4", { text: TXT.blocked })); me.blocked.forEach(function (fc) { B.appendChild(row({ fc: fc }, [el("button", { text: TXT.unblock, onclick: function () { fop("unblock", fc); } })])); }); }
    B.appendChild(el("div", { class: "nt", text: UI.busy ? TXT.busy : UI.note }));
  }
  function nameOf(fc) { var f = UI.me && (UI.me.friends || []).filter(function (x) { return x.fc === fc; })[0]; return f && f.n || fc; }
  function mailView(B) {
    if (UI.compose) {
      var c = UI.compose, sel = el("select", { "aria-label": TXT.to });
      (UI.me && UI.me.friends || []).forEach(function (x) { var o = el("option", { value: x.fc, text: (x.n || x.fc) + " " + x.fc }); if (x.fc === c.to) o.setAttribute("selected", "selected"); sel.appendChild(o); });
      var sub = el("input", { type: "text", maxlength: "60", placeholder: TXT.subject, "aria-label": TXT.subject }), txt = el("textarea", { maxlength: "500", placeholder: TXT.body, "aria-label": TXT.body });
      sub.value = c.sub || ""; txt.value = c.txt || "";
      var send = function () {
        c.to = sel.value || c.to; c.sub = String(sub.value || "").slice(0, 60); c.txt = String(txt.value || "").slice(0, 500);
        if (!c.to || !c.txt.trim()) return;
        UI.note = ""; api("/api/sl2/mail/send", { to: c.to, sub: c.sub, txt: c.txt }).then(function (r) { if (r.s === 200 && r.j.sent) { UI.compose = null; UI.note = TXT.mailOk; } render(); });
      };
      B.appendChild(el("label", { text: TXT.to })); B.appendChild(sel); B.appendChild(sub); B.appendChild(txt);
      B.appendChild(el("div", { class: "r" }, [el("span", { class: "n", text: TXT.rules, style: "font-size:12px;opacity:.7" }), el("button", { text: TXT.back, onclick: function () { UI.compose = null; render(); } }), el("button", { class: "p", text: TXT.send, onclick: send })]));
      B.appendChild(el("div", { class: "nt", text: UI.busy ? TXT.busy : UI.note })); return;
    }
    if (UI.msg) {
      var m = UI.msg;
      B.appendChild(el("div", { class: "r" }, [el("span", { class: "n" }, [el("div", { class: "u", text: m.sub || "-" }), el("div", { style: "font-size:12px;opacity:.7", text: TXT.from + " " + (m.fn || m.from) + "  " + new Date(m.at).toLocaleString() })])]));
      B.appendChild(el("div", { style: "white-space:pre-wrap;line-height:1.45;padding:4px 8px", text: m.txt || "" }));
      B.appendChild(el("div", { class: "r" }, [el("span", { class: "n" }), el("button", { text: TXT.back, onclick: function () { UI.msg = null; loadMail(); } }),
        el("button", { text: TXT.del, onclick: function () { api("/api/sl2/mail/del", { mid: m.mid }).then(function () { UI.msg = null; loadMail(); }); } }),
        el("button", { class: "p", text: TXT.reply, onclick: function () { UI.msg = null; UI.compose = { to: m.from, sub: (m.sub && m.sub.indexOf("Re: ") !== 0 ? "Re: " : "") + (m.sub || ""), txt: "" }; render(); } })]));
      return;
    }
    B.appendChild(el("div", { class: "r" }, [el("span", { class: "n", text: TXT.rules, style: "font-size:12px;opacity:.7" }),
      el("button", { text: TXT.delRead, onclick: function () { api("/api/sl2/mail/del", { all: "read" }).then(loadMail); } }),
      el("button", { class: "p", text: TXT.compose, onclick: function () { var f = UI.me && UI.me.friends && UI.me.friends[0]; UI.compose = { to: f ? f.fc : "", sub: "", txt: "" }; render(); } })]));
    var L = UI.mail || [];
    if (!L.length) B.appendChild(el("div", { class: "nt", text: UI.busy ? TXT.busy : TXT.empty }));
    L.forEach(function (x) {
      B.appendChild(el("button", { class: "r", style: "text-align:left;width:100%", onclick: function () { api("/api/sl2/mail/read", { mid: x.mid }).then(function (r) { if (r.s === 200 && r.j.msg) UI.msg = r.j.msg; render(); }); } },
        [el("span", { class: "n" }, [el("div", { class: x.rd ? "" : "u", text: (x.sub || "-") }, x.rd ? null : [el("span", { class: "tg", text: TXT.unread })]), el("div", { style: "font-size:12px;opacity:.7", text: (x.fn || x.from) + "  " + new Date(x.at).toLocaleDateString() })])]));
    });
    B.appendChild(el("div", { class: "nt", text: UI.note }));
  }
  function render() {
    if (!UI.root) return;
    try {
      var w = UI.root.firstChild; w.innerHTML = "";
      var unread = UI.me && UI.me.unread | 0;
      w.appendChild(el("div", { class: "h" }, [el("b", { text: TXT.title }),
        el("button", { class: UI.tab === "friends" ? "on" : "", text: TXT.friends, onclick: function () { UI.tab = "friends"; UI.note = ""; render(); } }),
        el("button", { class: UI.tab === "mail" ? "on" : "", text: TXT.mail + (unread ? " (" + unread + ")" : ""), onclick: function () { UI.tab = "mail"; UI.note = ""; UI.msg = null; render(); if (!UI.closed) loadMail(); } }),
        el("button", { text: "\u00d7", "aria-label": TXT.close, onclick: close })]));
      var B = el("div", { class: "b" }); w.appendChild(B);
      if (UI.closed) { B.appendChild(el("div", { class: "nt", text: UI.note || TXT.off })); return; }
      if (!N() || !N().creds()) { B.appendChild(el("div", { class: "nt", text: TXT.noAcc })); return; }
      if (UI.tab === "friends") friendsView(B); else mailView(B);
    } catch (e) { fail("render", e); }
  }
  function open() {
    if (!on()) return false;
    try {
      if (UI.root) return true;
      if (!D.getElementById("s276css")) { var s = el("style", { id: "s276css" }); s.textContent = CSS; D.head.appendChild(s); }
      UI.root = el("div", { id: "s276", role: "dialog", "aria-modal": "true", "aria-label": TXT.title }, [el("div", { class: "w" })]);
      UI.root.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
      D.body.appendChild(UI.root); D.addEventListener("keydown", onKey, true); lockInput(true);
      ST.opens++; UI.note = ""; UI.closed = false; UI.msg = null; UI.compose = null; render();
      var n = N();
      Promise.resolve(n.refresh(false)).then(function () {
        if (!UI.root) return;
        if (!n.usable("social")) { UI.closed = true; UI.note = TXT.off; render(); return; }
        loadMe().then(function () { if (UI.tab === "mail") loadMail(); });
      });
      return true;
    } catch (e) { fail("open", e); return false; }
  }
  function close() { if (!UI.root) return; try { D.removeEventListener("keydown", onKey, true); UI.root.parentNode && UI.root.parentNode.removeChild(UI.root); } catch (e) {} UI.root = null; lockInput(false); }
  function hookMenu() {
    var m = G.__SL186menu; if (typeof m !== "function" || m.__s276) return;
    var f = function (mk, h) {
      var r = m.apply(this, arguments);
      if (!on() || typeof mk !== "function" || typeof h !== "function") return r;
      try { var b = mk("\u2709", TXT.friends, function () { try { var s = SL(); s && s.menuOpen && s.closeMenu && s.closeMenu(); } catch (e) {} setTimeout(open, 0); });
        return (r || []).concat([h("div", { class: "gm2Sec", "data-s276": "menu" }, h("div", { class: "gm2SecT" }, TXT.title), h("div", { class: "gm2Icons" }, b))]); } catch (e) { fail("menu", e); return r; }
    };
    f.__s276 = 1; G.__SL186menu = f;
  }
  var iv = setInterval(function () { if (killed()) { close(); return; } hookMenu(); }, 1000); hookMenu();
  G.SL2Social276 = { VERSION: VERSION, TEXT: TXT, open: open, close: close, on: on, f8: function () { return { v: VERSION, on: on(), killed: killed(), errs: ST.errs, last: ST.last, opens: ST.opens, calls: ST.calls, tab: UI.tab, friends: UI.me ? (UI.me.friends || []).length : null }; }, _render: render, _ui: UI };
})();
