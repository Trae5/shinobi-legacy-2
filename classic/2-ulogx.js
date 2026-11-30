// up71: the Update Log reads its entries from updates.json (next to game.js), so a new log entry needs no game.js rebuild.
// game.js imports this from its Update Log module (wd) at startup and passes its own arrays:
//   init({ bd, all, filt, tn, key })   bd = shown log (Soul Society items filtered), all = unfiltered log (Cg, the
//   Bleach world reads it), filt = game's W_ filter, tn = built-in version, key = localStorage key of last seen version.
// Never blocks loading: the import and the fetch run in the background. Any failure keeps the built-in log.
// up73: published Reward Codes come from the game server (GET /api/codes/public) and are merged on top as their own
// entries (one per code, updated in place, newest first, status live). No server or a bad answer keeps the last good list.
// The file is used only when it is valid and its "version" is not older than the built-in one (a stale file never
// hides a newer built-in log). Text only: entries become strings; game.js renders them as text nodes.
import { validatePublic, merge as mergeCodes } from "./codes_core.js?v=up73";
export const VERSION = "up73";
export const LIMITS = { bytes: 600000, entries: 300, items: 80, item: 1000, v: 40, date: 40 };
const CTRL = /[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g;
const S = { ctx: null, applied: "", version: "", last: 0, busy: null, timer: 0, source: "builtin", err: "", base: null, codes: [], codesKey: "", cLast: 0, cBusy: null, cErr: "" };

const str = (x, max) => typeof x === "string" ? x.replace(CTRL, " ").trim().slice(0, max) : null;

// numbers in a version string, compared left to right ("v1.156.1" < "v1.157.0" < "v1.157.0b" counts as equal)
export function cmpV(a, b) {
  const p = s => (String(s || "").match(/\d+/g) || []).map(Number), x = p(a), y = p(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; }
  return 0;
}

// -> { version, entries } or null. Bad entries / items are dropped; nothing usable -> null.
export function validate(d) {
  if (!d || typeof d !== "object" || Array.isArray(d) || !Array.isArray(d.entries)) return null;
  const entries = [];
  for (const e of d.entries.slice(0, LIMITS.entries)) {
    if (!e || typeof e !== "object" || Array.isArray(e)) continue;
    const v = str(e.v, LIMITS.v); if (!v) continue;
    const date = e.date == null ? "" : str(e.date, LIMITS.date);
    if (date === null || !Array.isArray(e.items)) continue;
    const items = []; for (const it of e.items.slice(0, LIMITS.items)) { const t = str(it, LIMITS.item); t && items.push(t); }
    if (items.length) entries.push({ v, date, items });
  }
  if (!entries.length) return null;
  const version = d.version == null ? entries[0].v : str(d.version, LIMITS.v);
  if (!version || !/^[A-Za-z0-9._ -]+$/.test(version)) return null;
  return { version, entries };
}

// parse + validate + not older than built-in + something left after the Soul Society filter
export function accept(text, ctx = S.ctx) {
  if (typeof text !== "string" || text.length > LIMITS.bytes) return null;
  let d; try { d = JSON.parse(text); } catch { return null; }
  const r = validate(d); if (!r) return null;
  if (ctx && ctx.tn && cmpV(r.version, ctx.tn) < 0) return null;
  if (ctx && ctx.filt) { try { if (!ctx.filt(r.entries).length) return null; } catch { return null; } }
  return r;
}

// write into the game's own arrays in place (every reader keeps its reference)
export function apply(r, ctx = S.ctx) {
  const key = JSON.stringify(r);
  if (key === S.applied) return false;
  S.base = r.entries.map(e => ({ v: e.v, date: e.date, items: e.items.slice() }));
  S.applied = key; S.version = r.version; S.source = "file";
  globalThis.SLulV = r.version;
  compose(ctx, true);
  return true;
}
// up73: base entries (file or built-in) + reward-code entries -> the game's arrays, in place. true when they changed.
export function compose(ctx = S.ctx, force) {
  if (!ctx) return false;
  if (!S.base) S.base = ctx.all.filter(e => !e.rc).map(e => ({ v: e.v, date: e.date, items: e.items.slice() }));
  const now = (ctx.now || Date.now)();
  const codes = S.codes.map(c => c.status === "ACTIVE" && c.end && now >= c.end ? { ...c, status: "EXPIRED" } : c);
  let raw; try { raw = mergeCodes(codes, S.base); } catch { raw = S.base.slice(); }
  const key = JSON.stringify(raw);
  if (!force && key === S.codesKey) return false;
  S.codesKey = key;
  ctx.all.splice(0, ctx.all.length, ...raw);
  let shown = raw; if (ctx.filt) { try { shown = ctx.filt(raw); } catch { shown = raw; } }
  ctx.bd.splice(0, ctx.bd.length, ...shown);
  return true;
}
// up73: fetch the published reward codes from the game server. Never rejects; a failure keeps the last good list.
export function checkCodes(force) {
  const ctx = S.ctx; if (!ctx) return Promise.resolve(false);
  const now = (ctx.now || Date.now)();
  if (S.cBusy) return S.cBusy;
  if (!force && now - S.cLast < 30000) return Promise.resolve(compose(ctx));
  S.cLast = now;
  const f = ctx.fetch || globalThis.fetch; if (typeof f !== "function") return Promise.resolve(false);
  const ac = typeof AbortController == "function" ? new AbortController() : null;
  const to = ac ? setTimeout(() => ac.abort(), 6000) : 0;
  S.cBusy = Promise.resolve().then(() => f(ctx.codesUrl || "/api/codes/public", { cache: "no-store", signal: ac ? ac.signal : undefined }))
    .then(r => { if (!r || r.ok === false) throw new Error("http " + (r && r.status)); return r.text(); })
    .then(t => { if (typeof t !== "string" || t.length > 200000) throw new Error("big"); const L = validatePublic(JSON.parse(t)); if (!L) throw new Error("invalid"); S.codes = L; S.cErr = "";
      const ch = compose(ctx); if (ch) { renderCard(globalThis.document, ctx); try { globalThis.dispatchEvent && globalThis.dispatchEvent(new Event("sl-ulog")); } catch {} } return ch; })
    .catch(e => { S.cErr = String(e && e.message || e); return false; })
    .finally(() => { to && clearTimeout(to); S.cBusy = null; });
  return S.cBusy;
}
export const codes = () => S.codes.slice();

export const version = () => S.version || (S.ctx && S.ctx.tn) || "";
export function unseen(ls = globalThis.localStorage) { try { return ls.getItem(S.ctx.key) !== version(); } catch { return false; } }

// same lines as game.js's own card (vD): first entry's items, then the first item of the next ones, max 5
export function cardLines(bd) {
  const k = (bd || []).slice(0, 6); if (!k.length) return [];
  const A = [...k[0].items]; for (const E of k.slice(1)) A.push(E.items[0]);
  return A.slice(0, 5).map(E => {
    const P = /^([^:]{3,60}):\s*(.*)$/.exec(E), H = P ? P[1] : E, F = P ? P[2].split(/(?<=[.!])\s/)[0] : "";
    return [H.replace(/\b(\p{Lu})(\p{Lu}{2,})\b/gu, (W, U, N) => U + N.toLowerCase()), F && F.length < 80 ? " \u2014 " + F.replace(/\.$/, "") : ""];
  });
}

// refresh the menu's Update Log card + chip if they are on screen (text nodes only)
export function renderCard(doc = globalThis.document, ctx = S.ctx) {
  if (!doc || !doc.querySelector || !ctx) return false;
  let did = false; const ver = version();
  const news = doc.querySelector("#mmNews"), V = news && news.querySelector(".mm3NewsV");
  if (V) { V.textContent = ver; did = true; }
  const chip = doc.querySelector("#btnLogChip"); if (chip) { chip.textContent = "\u{1F4DC} " + ver; did = true; }
  const R = doc.querySelector("#mmNewsList"), lines = cardLines(ctx.bd);
  if (R && lines.length) {
    while (R.firstChild) R.removeChild(R.firstChild);
    for (const [b, t] of lines) { const li = doc.createElement("li"), B = doc.createElement("b"); B.append(doc.createTextNode(b)); li.append(B, doc.createTextNode(t)); R.append(li); }
    did = true;
  }
  if (did) { try { news && news.setAttribute("data-ulog", S.source); } catch {} }
  return did;
}

const menuOpen = () => { const d = globalThis.document; return !!(d && d.querySelector && d.querySelector("#mainMenu")) && !(d && d.hidden); };

// fetch once; resolves true when the file changed the log. Never rejects.
export function check(force) {
  const ctx = S.ctx; if (!ctx) return Promise.resolve(false);
  const now = (ctx.now || Date.now)();
  if (S.busy) return S.busy;
  if (!force && now - S.last < 30000) return Promise.resolve(false);
  S.last = now;
  const f = ctx.fetch || globalThis.fetch; if (typeof f !== "function") return Promise.resolve(false);
  let url; try { url = new URL("updates.json?v=" + Math.floor(now / 300000), ctx.base || import.meta.url).href; } catch { return Promise.resolve(false); }
  const ac = typeof AbortController == "function" ? new AbortController() : null;
  const to = ac ? setTimeout(() => ac.abort(), 6000) : 0;
  S.busy = Promise.resolve().then(() => f(url, { cache: "no-cache", signal: ac ? ac.signal : undefined }))
    .then(r => { if (!r || r.ok === false) throw new Error("http " + (r && r.status)); return r.text(); })
    .then(t => { const r = accept(t, ctx); if (!r) { S.err = "invalid"; return false; } S.err = ""; const ch = apply(r, ctx); if (ch) { renderCard(globalThis.document, ctx); try { globalThis.dispatchEvent && globalThis.dispatchEvent(new Event("sl-ulog")); } catch {} } return ch; })
    .catch(e => { S.err = String(e && e.message || e); return false; })
    .finally(() => { to && clearTimeout(to); S.busy = null; });
  return S.busy;
}

// called once by game.js. Returns a promise that settles when the first check is done or after `wait` ms.
export function init(ctx, { wait = 3500, watch = true } = {}) {
  try {
    if (!ctx || !Array.isArray(ctx.bd) || !Array.isArray(ctx.all)) return Promise.resolve(false);
    S.ctx = ctx;
    S.base = null; compose(ctx, true);
    const first = check(true); checkCodes(true);
    if (watch && !S.timer && typeof setInterval == "function") {
      S.timer = setInterval(() => { menuOpen() && (check(), checkCodes()); }, 300000);
      const re = () => { menuOpen() && (check(), checkCodes()); };
      try { globalThis.addEventListener && globalThis.addEventListener("focus", re); } catch {}
      try { globalThis.document && globalThis.document.addEventListener && globalThis.document.addEventListener("visibilitychange", re); } catch {}
    }
    return Promise.race([first, new Promise(r => setTimeout(() => r(false), wait))]);
  } catch { return Promise.resolve(false); }
}

export const api = { VERSION, LIMITS, cmpV, validate, accept, apply, compose, checkCodes, codes, version, unseen, cardLines, renderCard, check, init, state: S };
try { globalThis.SLul = api; } catch {}
