/* codes_owner.js (up73) - Owner panel > REWARD CODES. Loaded by owner.js when the tab opens.
   Every change goes to the game server (/api/admin, actions rc_*), which checks the owner sign-in, validates and logs it.
   Nothing here is mock data: the lists, counts and history are what the server returns.
   view(box, mode, h)  mode: "manage" | "history" | "log"   h: owner panel helpers { card, say, apiAdmin, apiErr, el } */
import { RC_REG, TYPES, norm, CODE_RE, rewardText, rewardIcon, rewardsText, fmtDate, fmtN, logEntry } from "./codes_core.js?v=up73";
import { parse as nlParse } from "./codes_nl.js?v=up73";
export const VERSION = "codes_owner73.1";
const W = typeof window !== "undefined" ? window : globalThis;
const ST = { box: null, mode: "manage", h: null, data: null, err: "", filter: "all", q: "", edit: null, nl: "", nlRes: null, confirm: null, hist: null, histQ: "", histId: "", audit: null, busy: false, msg: "", msgBad: false, ext: null };
const STATUS = [["all", "All"], ["active", "Active"], ["draft", "Draft"], ["scheduled", "Upcoming"], ["expired", "Expired"], ["disabled", "Disabled"], ["limit", "Limit reached"], ["withdrawn", "Withdrawn"]];
const PILL = { active: "ACTIVE", draft: "DRAFT", scheduled: "UPCOMING", expired: "EXPIRED", disabled: "DISABLED", limit: "LIMIT REACHED", withdrawn: "WITHDRAWN" };
const CSS = `#adCodes .rcoTiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;margin:6px 0 10px}
#adCodes .rcoTile{background:#141017;border:1px solid #2e2530;border-radius:10px;padding:8px 10px}#adCodes .rcoTile b{display:block;font-size:18px;color:#ffd58a}#adCodes .rcoTile small{color:#9d8f84}
#adCodes .rcoBar{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}#adCodes .rcoRow{border:1px solid #2e2530;border-radius:10px;padding:9px 10px;margin:6px 0;background:#110e13}
#adCodes .rcoRowT{display:flex;flex-wrap:wrap;gap:8px;align-items:center}#adCodes .rcoCode{font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700;letter-spacing:.06em;color:#fff}
#adCodes .rcoPill{border-radius:6px;padding:1px 7px;font-size:11px;font-weight:700;background:#333;color:#ddd}#adCodes .rcoPill.active{background:#1f4a2e;color:#8ff0b0}#adCodes .rcoPill.draft{background:#3a3320;color:#ffd58a}
#adCodes .rcoPill.expired,#adCodes .rcoPill.withdrawn{background:#3a1d22;color:#ff9aa5}#adCodes .rcoPill.disabled{background:#2a2a30;color:#aab}#adCodes .rcoPill.limit{background:#40261a;color:#ffb07a}#adCodes .rcoPill.scheduled{background:#1d2c45;color:#9cc4ff}
#adCodes .rcoSub{color:#a89a8e;font-size:12px;margin:3px 0}#adCodes .rcoBtns{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
#adCodes .rcoEd label{display:block;font-size:12px;color:#b9a99a;margin:8px 0 3px}#adCodes .rcoEd input[type=text],#adCodes .rcoEd input[type=number],#adCodes .rcoEd input[type=datetime-local],#adCodes .rcoEd textarea,#adCodes .rcoEd select,#adCodes .rcoQ{width:100%;box-sizing:border-box;background:#09080b;color:#fff;border:1px solid #4a3a45;border-radius:8px;padding:7px}
#adCodes .rcoEd textarea{min-height:54px}#adCodes .rcoLine{display:flex;gap:6px;align-items:center;flex-wrap:wrap}#adCodes .rcoLine>*{flex:1;min-width:90px}#adCodes .rcoLine>.rcoNarrow{flex:0 0 auto;min-width:0}
#adCodes .rcoRw{display:grid;grid-template-columns:minmax(120px,1.2fr) minmax(80px,.7fr) minmax(120px,1.4fr) auto;gap:6px;margin:5px 0;align-items:center}
@media (max-width:560px){#adCodes .rcoRw{grid-template-columns:1fr 1fr;}}
#adCodes .rcoChk{display:flex;gap:6px;align-items:center;font-size:13px;margin:6px 0}#adCodes .rcoPrev{border:1px dashed #6b5a3a;border-radius:10px;padding:8px 10px;margin-top:10px;background:#15110d}
#adCodes .rcoPrev ul{margin:4px 0 0 16px;padding:0}#adCodes .rcoMsg{margin:6px 0;font-size:13px;color:#8ff0b0}#adCodes .rcoMsg.bad{color:#ff8a8a}
#adCodes .rcoConfirm{border:1px solid #a33a48;background:#22090f;border-radius:10px;padding:10px;margin:8px 0}#adCodes .rcoWarn{color:#ffcf7a;font-size:12px}
#adCodes table{width:100%;border-collapse:collapse;font-size:12px}#adCodes td,#adCodes th{border-bottom:1px solid #2a2228;padding:4px;text-align:left;vertical-align:top}`;
function el(tag, attrs, ...kids) {
  if (ST.h && typeof ST.h.el === "function") return ST.h.el(tag, attrs, ...kids);
  const e = (W.document || globalThis.document).createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === "class") e.className = v; else if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v); else if (["value", "checked", "disabled", "selected"].includes(k)) e[k] = v; else e.setAttribute(k, v === true ? "" : String(v)); }
  for (const c of kids.flat(9)) if (c != null && c !== false && c !== true) e.append(typeof c === "object" ? c : String(c));
  return e;
}
const clear = (n) => { if (n && typeof n.replaceChildren === "function") n.replaceChildren(); else while (n && n.firstChild) n.firstChild.remove(); return n; };
const b = (label, fn, cls, extra) => el("button", { class: "btn small " + (cls || ""), type: "button", disabled: ST.busy, onclick: async () => { try { await fn(); } catch (e) { flash(String(e && e.message || e), true); } }, ...(extra || {}) }, label);
const card = (title, ...kids) => (ST.h && ST.h.card ? ST.h.card(title, ...kids) : el("div", { class: "adCard" }, el("h3", {}, title), ...kids));
const muted = (s) => el("p", { class: "muted" }, s);
function flash(m, bad) { ST.msg = m || ""; ST.msgBad = !!bad; try { ST.h && ST.h.say && ST.h.say(m, bad); } catch (e) {} paint(); }
const pad = (n) => String(n).padStart(2, "0");
const toLocal = (t) => { if (!t) return ""; const d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()); };
const fromLocal = (s) => { if (!s) return 0; const t = Date.parse(s); return isNaN(t) ? NaN : t; };

async function admin(action, extra) {
  if (!ST.h || typeof ST.h.apiAdmin !== "function") return { error: "Owner panel helpers missing" };
  ST.busy = true; paint();
  let j; try { j = await ST.h.apiAdmin(action, extra || {}); } catch (e) { j = { error: String(e && e.message || e) }; } finally { ST.busy = false; }
  if (j && j.ok && j.rc) { ST.data = j.rc; ST.err = ""; }
  if (!j || !j.ok) { const m = ST.h.apiErr ? ST.h.apiErr(j || {}) : (j && j.error) || "Server error"; return { ...(j || {}), msg: m }; }
  return j;
}
export async function load() { const j = await admin("rc_list"); if (!j.ok) ST.err = j.msg; paint(); return j; }

// ------------------------------------------------------------------ editor state
const blank = () => ({ id: "", code: "", desc: "", notes: "", rewards: [{ t: "tokens", n: 1000 }], start: 0, end: 0, unlimited: true, max: 0, multi: false, per: 1, active: true, pub: false });
function fromCode(c) { return { id: c.id, code: c.code, desc: c.desc || "", notes: c.notes || "", rewards: (c.rw || []).map((r) => ({ ...r })), start: c.start || 0, end: c.end || 0, unlimited: !c.max, max: c.max || 0, multi: (c.per || 1) > 1, per: c.per || 1, active: c.on !== false, pub: !!c.pub && !c.withdrawn, status: c.status }; }
function defOut(E) {
  return { code: norm(E.code), desc: E.desc, notes: E.notes, rewards: E.rewards.map((r) => { const T = TYPES[r.t] || {}; const o = { t: r.t }; if (T.text) { o.id = String(r.id || ""); o.n = 1; } else { o.n = Math.floor(+r.n || (T.max === 1 ? 1 : 0)); if (T.pick) o.id = String(r.id || ""); } return o; }),
    start: E.start || 0, end: E.end || 0, unlimited: !!E.unlimited, max: E.unlimited ? 0 : Math.floor(+E.max || 0), multi: !!E.multi, per: E.multi ? Math.floor(+E.per || 1) : 1, active: !!E.active };
}
// client-side checks (the server checks again); returns a list of problems
export function problems(E, now = Date.now()) {
  const p = [], d = defOut(E);
  if (!CODE_RE.test(d.code)) p.push("Code must be 3 to 24 letters, numbers, - or _");
  const dup = ST.data && ST.data.codes.find((c) => c.code === d.code && c.id !== E.id); if (dup) p.push("Another code already uses " + d.code);
  if (!d.rewards.length) p.push("Add at least one reward"); if (d.rewards.length > 20) p.push("At most 20 rewards");
  d.rewards.forEach((r, i) => { const T = TYPES[r.t]; if (!T) { p.push("Reward " + (i + 1) + ": pick a type"); return; }
    if (T.text) { if (String(r.id).trim().length < 2) p.push("Reward " + (i + 1) + ": type the title"); return; }
    if (!(r.n >= 1 && r.n <= T.max)) p.push("Reward " + (i + 1) + " (" + T.label + "): amount 1 to " + fmtN(T.max));
    if ((T.pick === "items" || T.pick === "gear") && !RC_REG[T.pick][r.id]) p.push("Reward " + (i + 1) + ": pick the " + (T.pick === "gear" ? "weapon / gear" : "item"));
    if (T.pick === "eco" && !/^[a-z0-9_]{2,48}$/.test(r.id || "")) p.push("Reward " + (i + 1) + ": type the shop item id");
    if (T.side === "server" && ST.data && ST.data.eco === false) p.push(T.label + " needs the Shinobi Token server"); });
  if (Number.isNaN(d.start) || Number.isNaN(d.end)) p.push("A date is not valid");
  if (d.end && d.start && d.end <= d.start) p.push("Expiry must be after the release time");
  if (!d.unlimited && !(d.max >= 1 && d.max <= 1e6)) p.push("Total limit must be 1 to 1,000,000 (or tick Unlimited)");
  if (d.multi && !(d.per >= 1 && d.per <= 100)) p.push("Times per player must be 1 to 100");
  return p;
}
function previewEntry(E) {
  const d = defOut(E), rw = d.rewards.filter((r) => TYPES[r.t]).map((r) => ({ ...r, name: r.id && (RC_REG.items[r.id] || RC_REG.gear[r.id] || [])[0] }));
  const now = Date.now(), status = !E.active ? "DISABLED" : d.start > now ? "UPCOMING" : d.end && d.end <= now ? "EXPIRED" : "ACTIVE";
  return logEntry({ id: E.id || "preview", code: d.code || "YOURCODE", desc: d.desc, rewards: rw, text: rewardsText(rw), start: d.start || now, end: d.end, max: d.max, per: d.per, left: d.max || null, status });
}

// ------------------------------------------------------------------ painting
export function view(box, mode, h) {
  ST.box = box; ST.mode = mode || "manage"; ST.h = h || ST.h;
  { const dd = W.document || globalThis.document; if (dd && !dd.getElementById("rcoCss")) { const s = el("style", { id: "rcoCss" }); s.textContent = CSS; (dd.head || dd.body).append(s); } }
  paint();
  if (!ST.data) load();
  if (ST.mode === "history" && !ST.hist) loadHist();
  if (ST.mode === "log" && !ST.audit) loadAudit();
}
function paint() {
  const box = ST.box; if (!box) return; clear(box);
  const msg = ST.msg ? el("p", { class: "rcoMsg" + (ST.msgBad ? " bad" : "") }, ST.msg) : null;
  if (ST.mode === "history") { box.append(card("🎁 REWARD CODES · REDEMPTIONS", msg, histView())); return; }
  if (ST.mode === "log") { box.append(card("🎁 REWARD CODES · OWNER LOG", msg, auditView())); return; }
  const d = ST.data;
  const head = card("🎁 REWARD CODES", msg,
    ST.err ? el("p", { class: "ownErr" }, ST.err, " ", b("Try again", () => load())) : !d ? muted(ST.busy ? "Loading…" : "Not loaded yet.") : tiles(d),
    el("div", { class: "rcoBar" }, b("＋ Create code", () => { ST.edit = blank(); ST.confirm = null; paint(); }, "primary"), b("⚡ Quick create", () => { ST.nlRes = ST.nlRes || null; ST.showNl = !ST.showNl; paint(); }), b("↻ Refresh", () => load())));
  box.append(head);
  if (ST.showNl) box.append(nlView());
  if (ST.edit) box.append(editor());
  if (d) box.append(listView(d));
}
function tiles(d) {
  const t = d.totals, T = (n, l) => el("div", { class: "rcoTile" }, el("b", {}, fmtN(n)), el("small", {}, l));
  return el("div", {}, el("div", { class: "rcoTiles" }, T(t.codes, "codes"), T(t.active, "active"), T(t.draft, "drafts"), T(t.scheduled, "upcoming"), T(t.expired, "expired"), T(t.disabled, "disabled"), T(t.limit, "limit reached"), T(t.redemptions, "redemptions"), T(t.tokens, "Shinobi Tokens given"), T(t.spins, "spins given"), T(t.rewards, "rewards given")),
    d.popular && d.popular.length ? el("p", { class: "rcoSub" }, "Most used: " + d.popular.map((p) => p.code + " (" + fmtN(p.n) + ")").join(", ")) : null,
    d.eco === false ? el("p", { class: "rcoWarn" }, "This server has no Shinobi Token wallet, so token and shop-item rewards are off.") : null);
}
function listView(d) {
  const q = ST.q.trim().toUpperCase();
  const L = d.codes.filter((c) => (ST.filter === "all" || c.status === ST.filter) && (!q || c.code.includes(q) || (c.desc || "").toUpperCase().includes(q) || (c.notes || "").toUpperCase().includes(q)));
  const search = el("input", { class: "rcoQ", type: "text", placeholder: "Search codes, descriptions, notes", value: ST.q, oninput: (e) => { ST.q = e.target.value; clearTimeout(ST.qt); ST.qt = setTimeout(() => { const pos = e.target.selectionStart; paint(); const n = ST.box.querySelector(".rcoQ"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } }, 250); }, onkeydown: (e) => e.stopPropagation() });
  const chipsEl = el("div", { class: "adChips" }, STATUS.map(([v, l]) => el("button", { class: "chip" + (ST.filter === v ? " on" : ""), type: "button", "data-rcf": v, onclick: () => { ST.filter = v; paint(); } }, l + (v === "all" ? "" : " " + (d.codes.filter((c) => c.status === v).length || "")))));
  return card("All codes (" + d.codes.length + ")", search, chipsEl, L.length ? L.map(row) : muted(d.codes.length ? "No code matches." : "No codes yet. Press Create code or Quick create."));
}
function row(c) {
  const now = Date.now(), conf = ST.confirm && ST.confirm.id === c.id ? ST.confirm : null;
  const sub = [c.end ? (c.end <= now ? "expired " : "expires ") + fmtDate(c.end, true) : "no expiry", c.start && c.start > now ? "starts " + fmtDate(c.start, true) : null,
    c.max ? fmtN(c.n) + " / " + fmtN(c.max) + " redeemed" : fmtN(c.n) + " redeemed (unlimited)", (c.per || 1) > 1 ? c.per + " per player" : "once per player", fmtN(c.players) + " players", c.annOff ? "hidden from the Update Log" : null].filter(Boolean).join(" · ");
  const btns = [b("✏ Edit", () => { ST.edit = fromCode(c); ST.confirm = null; paint(); ST.box.scrollIntoView && ST.box.querySelector(".rcoEd") && ST.box.querySelector(".rcoEd").scrollIntoView({ block: "start" }); }),
    b("⧉ Copy", () => { const E = fromCode(c); E.id = ""; E.pub = false; E.code = ""; ST.edit = E; paint(); }),
    b("📋 Copy code", () => { try { W.navigator.clipboard.writeText(c.code); flash("Copied " + c.code); } catch (e) { flash("Copy failed", true); } })];
  if (c.status === "draft" || c.status === "withdrawn") btns.push(b("🚀 Publish", () => ask(c, "publish")));
  if (c.pub && !c.withdrawn) btns.push(c.on === false ? b("▶ Enable", () => act("rc_enable", c)) : b("⏸ Disable", () => act("rc_disable", c)));
  btns.push(b("⏳ Extend", () => ask(c, "extend")), b("📈 History", () => { ST.histId = c.id; ST.hist = null; ST.mode = "history"; try { ST.h.goSub && ST.h.goSub("history"); } catch (e) {} loadHist(); paint(); }));
  if (c.pub) btns.push(b(c.annOff ? "👁 Show in log" : "🙈 Hide from log", () => act("rc_ann", c, { on: !!c.annOff })));
  btns.push(b("🗑 Delete", () => ask(c, "delete"), "danger"));
  return el("div", { class: "rcoRow", "data-rcid": c.id },
    el("div", { class: "rcoRowT" }, el("span", { class: "rcoCode" }, c.code), el("span", { class: "rcoPill " + c.status }, PILL[c.status] || c.status), c.on === false && c.status !== "disabled" ? el("span", { class: "rcoPill disabled" }, "OFF") : null),
    el("div", { class: "rcoSub" }, c.text), el("div", { class: "rcoSub" }, sub), c.desc ? el("div", { class: "rcoSub" }, "“" + c.desc + "”") : null, c.notes ? el("div", { class: "rcoSub" }, "📝 " + c.notes) : null,
    el("div", { class: "rcoBtns" }, btns), conf ? confirmBox(c, conf) : null);
}
function ask(c, kind) { ST.confirm = { id: c.id, kind, typed: "", days: "7", date: toLocal(c.end || Date.now() + 7 * 86400000) }; paint(); }
function confirmBox(c, cf) {
  const cancel = b("Cancel", () => { ST.confirm = null; paint(); });
  if (cf.kind === "publish") return el("div", { class: "rcoConfirm" }, el("b", {}, "Publish " + c.code + "?"), el("p", { class: "rcoSub" }, "Players can redeem it right away" + (c.start > Date.now() ? " from " + fmtDate(c.start, true) : "") + " and it appears in the Update Log: " + c.text), el("div", { class: "rcoBtns" }, b("Yes, publish", () => act("rc_publish", c, { confirm: c.code }), "primary"), cancel));
  if (cf.kind === "extend") {
    const di = el("input", { type: "datetime-local", value: cf.date, oninput: (e) => { cf.date = e.target.value; } });
    return el("div", { class: "rcoConfirm" }, el("b", {}, "Change the expiry of " + c.code), el("p", { class: "rcoSub" }, "Now: " + (c.end ? fmtDate(c.end, true) : "no expiry")),
      el("div", { class: "rcoBtns" }, b("+1 day", () => act("rc_extend", c, { days: 1 })), b("+7 days", () => act("rc_extend", c, { days: 7 })), b("+30 days", () => act("rc_extend", c, { days: 30 })), b("Never expires", () => act("rc_extend", c, { never: true, end: null }))),
      el("div", { class: "rcoLine" }, di, b("Set date", () => { const t = fromLocal(cf.date); if (!t || isNaN(t)) return flash("Pick a date", true); return act("rc_extend", c, { end: t }); }, "rcoNarrow")), el("div", { class: "rcoBtns" }, cancel));
  }
  // delete: a published code can be withdrawn (kept for history) or removed for good (type the code)
  const ti = el("input", { type: "text", placeholder: "type " + c.code + " to confirm", value: cf.typed, oninput: (e) => { cf.typed = e.target.value; }, onkeydown: (e) => e.stopPropagation() });
  return el("div", { class: "rcoConfirm" }, el("b", {}, "Delete " + c.code + "?"),
    c.pub && !c.withdrawn ? el("p", { class: "rcoSub" }, "Withdraw stops all redemptions, keeps its history and shows it as WITHDRAWN in the Update Log. Remove deletes it and its counters for good (players keep what they got).") : el("p", { class: "rcoSub" }, "This removes the code for good (players keep what they got)."),
    c.pub && !c.withdrawn ? el("div", { class: "rcoBtns" }, b("Withdraw (recommended)", () => act("rc_delete", c, { mode: "withdraw" }), "primary")) : null,
    el("div", { class: "rcoLine" }, ti, b("Remove for good", () => { if (norm(cf.typed) !== c.code) return flash("Type " + c.code + " exactly to remove it", true); return act("rc_delete", c, { confirm: c.code }); }, "danger rcoNarrow")), el("div", { class: "rcoBtns" }, cancel));
}
async function act(action, c, extra) {
  const j = await admin(action, { id: c.id, ...(extra || {}) });
  if (j.ok) { ST.confirm = null; if (ST.edit && ST.edit.id === c.id) ST.edit = action === "rc_delete" && !(extra && extra.mode) ? null : j.code ? fromCode(j.code) : ST.edit; flash(({ rc_publish: "Published ", rc_disable: "Disabled ", rc_enable: "Enabled ", rc_extend: "Expiry changed for ", rc_delete: extra && extra.mode ? "Withdrew " : "Removed ", rc_ann: "Updated " })[action] + c.code); }
  else flash(j.msg, true);
  return j;
}

// ------------------------------------------------------------------ editor
function editor() {
  const E = ST.edit, now = Date.now();
  const rerender = () => paint();
  const code = el("input", { type: "text", maxlength: "24", value: E.code, placeholder: "e.g. THANKYOUFORPLAYING", oninput: (e) => { E.code = e.target.value; updPrev(); }, onblur: (e) => { E.code = norm(e.target.value); e.target.value = E.code; updPrev(); }, onkeydown: (e) => e.stopPropagation(), style: "text-transform:uppercase" });
  const gen = b("🎲 Generate", async () => { const j = await admin("rc_gen", { prefix: norm(E.code).replace(/[^A-Z0-9_-]/g, "").slice(0, 10), len: 6 }); if (j.ok && j.code) { E.code = j.code; paint(); } else flash(j.msg || "Could not generate", true); }, "rcoNarrow");
  const t = (k, ph, max, area) => el(area ? "textarea" : "input", { type: area ? undefined : "text", maxlength: String(max), placeholder: ph, value: E[k], oninput: (e) => { E[k] = e.target.value; updPrev(); }, onkeydown: (e) => e.stopPropagation() });
  const dt = (k) => el("input", { type: "datetime-local", value: toLocal(E[k]), oninput: (e) => { E[k] = fromLocal(e.target.value); updPrev(); } });
  const chk = (k, label, after) => el("label", { class: "rcoChk" }, el("input", { type: "checkbox", checked: !!E[k], onchange: (e) => { E[k] = e.target.checked; after ? after() : updPrev(); } }), label);
  const rows = el("div", {}, E.rewards.map((r, i) => rewardRow(E, r, i)));
  const prevBox = el("div", { class: "rcoPrev" });
  const probBox = el("div", {});
  function updPrev() {
    clear(prevBox); const P = previewEntry(E);
    prevBox.append(el("b", {}, "Preview · Update Log"), el("div", { class: "rcoSub" }, P.v + " · " + P.date), el("ul", {}, P.items.map((x) => el("li", {}, x))));
    clear(probBox); const p = problems(E); if (p.length) probBox.append(el("div", { class: "rcoWarn" }, p.map((x) => el("div", {}, "• " + x))));
  }
  updPrev();
  const save = async (publish) => {
    E.code = norm(E.code); const p = problems(E); if (p.length) { flash(p[0], true); return; }
    if (publish && !E.pub && !(ST.confirm && ST.confirm.id === "edit" && ST.confirm.kind === "publish")) { ST.confirm = { id: "edit", kind: "publish" }; paint(); return; }
    if (!publish && E.pub && !(ST.confirm && ST.confirm.id === "edit" && ST.confirm.kind === "save")) { ST.confirm = { id: "edit", kind: "save" }; paint(); return; }
    const j = await admin("rc_save", { id: E.id || undefined, def: defOut(E), publish: !!publish, confirm: publish ? norm(E.code) : undefined });
    if (j.ok) { ST.confirm = null; ST.edit = j.code ? fromCode(j.code) : null; flash((publish ? "Published " : E.pub ? "Saved changes to " : "Saved draft ") + norm(E.code)); ST.edit = null; paint(); }
    else flash(j.msg, true);
  };
  const cf = ST.confirm && ST.confirm.id === "edit" ? ST.confirm : null;
  const cfBox = cf ? el("div", { class: "rcoConfirm" }, el("b", {}, cf.kind === "publish" ? "Publish " + norm(E.code) + " now?" : "Save changes to the live code " + norm(E.code) + "?"),
    el("p", { class: "rcoSub" }, cf.kind === "publish" ? "Players can redeem it " + (E.start > now ? "from " + fmtDate(E.start, true) : "right away") + ", and it appears in the Update Log as shown in the preview." : "Players see the new rewards, limits and dates right away. Players who already redeemed it keep what they got."),
    el("div", { class: "rcoBtns" }, b(cf.kind === "publish" ? "Yes, publish" : "Yes, save", () => save(cf.kind === "publish"), "primary"), b("Cancel", () => { ST.confirm = null; paint(); }))) : null;
  return card(E.id ? (E.pub ? "Edit live code " : "Edit draft ") + (E.code || "") : "New reward code", el("div", { class: "rcoEd" },
    el("label", {}, "Code (spaces removed, not case-sensitive)"), el("div", { class: "rcoLine" }, code, gen),
    el("label", {}, "Description (players see it in the Update Log)"), t("desc", "e.g. Thanks for 1,000 players!", 200),
    el("label", {}, "Internal notes (only you see these)"), t("notes", "why, who it's for…", 400, true),
    el("label", {}, "Rewards"), rows, b("＋ Add reward", () => { E.rewards.push({ t: "ryo", n: 1000 }); rerender(); }),
    el("div", { class: "rcoLine" }, el("div", {}, el("label", {}, "Release (blank = when published)"), dt("start")), el("div", {}, el("label", {}, "Expires (blank = never)"), dt("end"))),
    el("div", { class: "rcoBtns" }, b("No expiry", () => { E.end = 0; rerender(); }), b("Expire in 7 days", () => { E.end = Math.max(now, E.start || 0) + 7 * 86400000; rerender(); }), b("30 days", () => { E.end = Math.max(now, E.start || 0) + 30 * 86400000; rerender(); })),
    el("label", {}, "Limits"), chk("unlimited", "Unlimited total redemptions", rerender),
    E.unlimited ? null : el("div", { class: "rcoLine" }, el("input", { type: "number", min: "1", max: "1000000", value: E.max || "", placeholder: "total redemptions", oninput: (e) => { E.max = +e.target.value; updPrev(); } }), el("span", { class: "rcoSub rcoNarrow" }, "players in total (1 = only one player)")),
    chk("multi", "Can be redeemed more than once per player", rerender),
    E.multi ? el("div", { class: "rcoLine" }, el("input", { type: "number", min: "1", max: "100", value: E.per || 2, oninput: (e) => { E.per = +e.target.value; updPrev(); } }), el("span", { class: "rcoSub rcoNarrow" }, "times per player")) : el("p", { class: "rcoSub" }, "Once per player"),
    chk("active", "Active (untick to keep it switched off)"),
    probBox, prevBox, cfBox,
    el("div", { class: "rcoBtns" }, E.pub ? b("💾 Save changes", () => save(false), "primary") : b("💾 Save draft", () => save(false)), E.pub ? null : b("🚀 Publish code", () => save(true), "primary"), b("Cancel", () => { ST.edit = null; ST.confirm = null; paint(); }))));
}
function ecoItems() { try { const E = W.SLEco; const C = E && E.catalog && E.catalog(); const L = (C && (C.items || C)) || []; return Array.isArray(L) ? L.filter((x) => x && x.id).map((x) => [x.id, x.name || x.id]) : []; } catch (e) { return []; } }
function rewardRow(E, r, i) {
  const types = (ST.data && ST.data.types) || RC_REG.types.map((x) => ({ ...x, ok: true }));
  const sel = el("select", { onchange: (e) => { const T = TYPES[e.target.value]; E.rewards[i] = { t: e.target.value, n: T.max === 1 ? 1 : r.n || 1 }; paint(); } }, types.map((T) => el("option", { value: T.t, selected: T.t === r.t, disabled: !T.ok }, T.icon + " " + T.label + (T.ok ? "" : " (needs token server)"))));
  const T = TYPES[r.t] || {};
  const amt = T.text || T.max === 1 ? el("span", { class: "rcoSub" }, T.text ? "" : "×1") : el("input", { type: "number", min: "1", max: String(T.max), value: r.n || "", placeholder: "amount", oninput: (e) => { r.n = Math.floor(+e.target.value); } });
  let pick = el("span", {});
  if (T.text) pick = el("input", { type: "text", maxlength: String(T.text), placeholder: "Title text", value: r.id || "", oninput: (e) => { r.id = e.target.value; }, onkeydown: (e) => e.stopPropagation() });
  else if (T.pick === "items" || T.pick === "gear") pick = el("select", { onchange: (e) => { r.id = e.target.value; } }, el("option", { value: "" }, "Pick…"), Object.entries(RC_REG[T.pick]).map(([id, v]) => el("option", { value: id, selected: id === r.id }, (v[1] || "") + " " + v[0])));
  else if (T.pick === "eco") { const L = ecoItems(), id = "rcoEco" + i; pick = el("span", {}, el("input", { type: "text", list: id, placeholder: "shop item id, e.g. au_ember", value: r.id || "", oninput: (e) => { r.id = e.target.value.trim().toLowerCase(); }, onkeydown: (e) => e.stopPropagation() }), L.length ? el("datalist", { id }, L.map(([v, n]) => el("option", { value: v }, n))) : null); }
  return el("div", { class: "rcoRw" }, sel, amt, pick, b("✕", () => { E.rewards.splice(i, 1); paint(); }, "rcoNarrow", { "aria-label": "Remove reward" }));
}

// ------------------------------------------------------------------ quick create (natural language). Never saves by itself.
function nlView() {
  const ta = el("textarea", { placeholder: "Describe the code, e.g. Create a code called THANKYOUFORPLAYING that gives 5,000 Shinobi Tokens and 10 clan spins. Unlimited, once per account, no expiration.", value: ST.nl, oninput: (e) => { ST.nl = e.target.value; }, onkeydown: (e) => e.stopPropagation(), style: "width:100%;min-height:70px;box-sizing:border-box;background:#09080b;color:#fff;border:1px solid #4a3a45;border-radius:8px;padding:7px" });
  const R = ST.nlRes;
  return card("⚡ Quick create", ta, el("div", { class: "rcoBtns" }, b("Read it", () => { ST.nlRes = nlParse(ST.nl, Date.now()); paint(); }, "primary"), b("Close", () => { ST.showNl = false; paint(); })),
    R ? el("div", { class: "rcoPrev" }, el("b", {}, "Understood"), el("ul", {}, R.found.map((x) => el("li", {}, x))), R.warn.length ? el("div", { class: "rcoWarn" }, R.warn.map((x) => el("div", {}, "• " + x))) : null,
      el("p", { class: "rcoSub" }, "Nothing is saved yet. Open it in the editor, check the preview, then " + (R.publish ? "press Publish." : "save it as a draft or publish.")),
      el("div", { class: "rcoBtns" }, b("Open in editor", () => { const E = { ...blank(), ...R.def, rewards: R.def.rewards.length ? R.def.rewards : blank().rewards }; ST.edit = E; ST.showNl = false; ST.nlRes = null; if (R.publish) ST.confirm = null; paint(); flash(R.publish ? "Check the preview, then press Publish code" : "Check the preview, then save"); }, "primary"))) : null);
}

// ------------------------------------------------------------------ history + owner log
async function loadHist() { const j = await admin("rc_history", { id: ST.histId || undefined, q: ST.histQ || undefined, limit: 300 }); ST.hist = j.ok ? j : { error: j.msg }; paint(); }
async function loadAudit() { const j = await admin("rc_audit", {}); ST.audit = j.ok ? j.audit : { error: j.msg }; paint(); }
function histView() {
  const H = ST.hist, codes = (ST.data && ST.data.codes) || [];
  const pick = el("select", { onchange: (e) => { ST.histId = e.target.value; loadHist(); } }, el("option", { value: "" }, "All codes"), codes.map((c) => el("option", { value: c.id, selected: c.id === ST.histId }, c.code)));
  const q = el("input", { class: "rcoQ", type: "text", placeholder: "Search player or code", value: ST.histQ, oninput: (e) => { ST.histQ = e.target.value; }, onkeydown: (e) => { e.stopPropagation(); if (e.key === "Enter") loadHist(); } });
  const top = el("div", { class: "rcoLine" }, pick, q, b("Search", () => loadHist(), "rcoNarrow"));
  if (!H) return el("div", {}, top, muted("Loading…"));
  if (H.error) return el("div", {}, top, el("p", { class: "ownErr" }, H.error));
  const c = H.code;
  return el("div", {}, top, c ? el("p", { class: "rcoSub" }, c.code + ": " + fmtN(c.n) + " redemptions by " + fmtN(c.players) + " players · " + c.text) : null,
    el("p", { class: "rcoSub" }, fmtN(H.total) + " redemptions" + (H.total > H.history.length ? " (newest " + H.history.length + " shown; each code keeps its last 120)" : "")),
    H.history.length ? el("table", {}, el("tr", {}, el("th", {}, "When"), el("th", {}, "Code"), el("th", {}, "Player"), el("th", {}, "Rewards")), H.history.map((x) => el("tr", {}, el("td", {}, fmtDate(x.t, true)), el("td", {}, x.code), el("td", {}, (x.nm ? x.nm + " · " : "") + x.who), el("td", {}, x.text)))) : muted("No redemptions yet."));
}
function auditView() {
  const A = ST.audit; const top = el("div", { class: "rcoBtns" }, b("↻ Refresh", () => loadAudit()));
  if (!A) return el("div", {}, top, muted("Loading…"));
  if (A.error) return el("div", {}, top, el("p", { class: "ownErr" }, A.error));
  return el("div", {}, top, A.length ? el("table", {}, el("tr", {}, el("th", {}, "When"), el("th", {}, "Action"), el("th", {}, "Code"), el("th", {}, "Details")), A.map((x) => el("tr", {}, el("td", {}, fmtDate(x.t, true)), el("td", {}, x.act), el("td", {}, x.code), el("td", {}, x.d)))) : muted("No owner actions yet."));
}
export const _test = { ST, blank, fromCode, defOut, previewEntry, paint };
