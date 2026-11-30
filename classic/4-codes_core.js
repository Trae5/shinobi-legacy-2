/* codes_core.js (up73) - Reward Codes, shared pure helpers (no DOM): used by ulogx.js (Update Log), codes.js (player)
   and codes_owner.js (owner panel). The server is the source of truth; this only validates and formats what it sends. */
import { RC_REG } from "./codes_registry.js?v=up73";
export { RC_REG };
export const VERSION = "rc73.1";
export const TYPES = Object.fromEntries(RC_REG.types.map((t) => [t.t, t]));
const CTRL = /[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g;
export const clean = (x, max) => typeof x === "string" ? x.replace(CTRL, " ").trim().slice(0, max) : "";
export const CODE_RE = /^[A-Z0-9_-]{3,24}$/;
export const norm = (c) => String(c == null ? "" : c).normalize("NFKC").replace(/[\s\u200b-\u200d\ufeff]+/g, "").toUpperCase().slice(0, 40);
export const STATUSES = ["ACTIVE", "EXPIRED", "DISABLED", "LIMIT REACHED", "WITHDRAWN", "UPCOMING"];
export const fmtN = (n) => { n = Math.floor(+n || 0); return n.toLocaleString ? n.toLocaleString("en-US") : String(n); };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function fmtDate(t, withTime) {
  if (!t) return ""; const d = new Date(t); if (isNaN(+d)) return "";
  let s = MON[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear();
  if (withTime) { let h = d.getHours(); const m = d.getMinutes(), ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; s += ", " + h + (m ? ":" + String(m).padStart(2, "0") : "") + " " + ap; }
  return s;
}
// one reward row as text, e.g. "+5,000 Shinobi Tokens", "+1 Dusk Katana", "Title \"Grateful Shinobi\""
export function rewardText(r) {
  const T = TYPES[r && r.t]; if (!T) return "";
  if (T.text) return "Title \"" + clean(r.id, 40) + "\"";
  const n = Math.max(1, Math.floor(+r.n || 1));
  if (T.pick) { const L = RC_REG[T.pick]; const nm = clean(r.name, 60) || (L && L[r.id] && L[r.id][0]) || clean(r.id, 48); return "+" + fmtN(n) + " " + nm; }
  return "+" + fmtN(n) + " " + (n === 1 ? T.one || T.unit : T.unit || T.label);
}
export const rewardsText = (rw) => (rw || []).map(rewardText).filter(Boolean).join(", ");
export function rewardIcon(r) { const T = TYPES[r && r.t]; if (!T) return "🎁"; if (T.pick === "items" && RC_REG.items[r.id]) return RC_REG.items[r.id][1] || T.icon; if (T.pick === "gear" && RC_REG.gear[r.id]) return RC_REG.gear[r.id][1] || T.icon; return T.icon; }
// Ricky's rule: the Update Log never mentions Story Mode
export const STORY_RE = /story\s*mode|living\s+shinobi\s+chronicles/i;

// validate /api/codes/public -> clean list (bad rows dropped; nothing usable -> [])
export function validatePublic(d) {
  if (!d || typeof d !== "object" || !Array.isArray(d.codes)) return null;
  const out = [], seen = new Set();
  for (const c of d.codes.slice(0, 80)) {
    if (!c || typeof c !== "object") continue;
    const id = clean(c.id, 16), code = clean(c.code, 24); if (!/^[a-f0-9]{6,16}$/.test(id) || !CODE_RE.test(code) || seen.has(id)) continue;
    const status = STATUSES.includes(c.status) ? c.status : null; if (!status) continue;
    const rw = (Array.isArray(c.rewards) ? c.rewards : []).slice(0, 20).filter((r) => r && TYPES[r.t]).map((r) => ({ t: r.t, n: Math.max(1, Math.min(TYPES[r.t].max, Math.floor(+r.n || 1))), id: clean(r.id, 48) || undefined, name: clean(r.name, 60) || undefined }));
    if (!rw.length) continue;
    const num = (x) => (Number.isFinite(+x) && +x > 0 ? Math.floor(+x) : 0);
    seen.add(id);
    out.push({ id, code, desc: clean(c.desc, 200), rewards: rw, text: rewardsText(rw), start: num(c.start), end: num(c.end), max: num(c.max), per: Math.max(1, num(c.per) || 1), left: c.left == null ? null : Math.max(0, Math.floor(+c.left || 0)), status, upd: num(c.upd) });
  }
  return out;
}
// Update Log entry for one code: { v, date, items, rc }. Text only (game.js renders text nodes).
export function logEntry(c) {
  const items = ["NEW REWARD CODE RELEASED", "Code: " + c.code, "Rewards: " + c.text, "Release date: " + fmtDate(c.start, true)];
  if (c.end) items.push((c.status === "EXPIRED" ? "Expired: " : "Expires: ") + fmtDate(c.end, true));
  if (c.max) items.push("Limit: " + (c.max === 1 ? "only 1 player can redeem it" : "first " + fmtN(c.max) + " redemptions") + (c.left != null && c.status === "ACTIVE" ? " (" + fmtN(c.left) + " left)" : ""));
  if (c.per > 1) items.push("Up to " + c.per + " times per account");
  items.push("Status: " + c.status);
  if (c.desc && !STORY_RE.test(c.desc)) items.push(c.desc);
  items.push(c.status === "ACTIVE" ? "Redeem it in-game through the Redeem Code menu" : c.status === "WITHDRAWN" ? "This code was withdrawn and can no longer be redeemed" : "This code can no longer be redeemed");
  return { v: "🎁 Reward Code " + c.code, date: fmtDate(c.start), items: items.filter((x) => !STORY_RE.test(x)).map((x) => x.slice(0, 1000)), rc: c.id, t: c.start };
}
const entryTime = (e) => { const t = Date.parse(String((e && e.date) || "")); return isNaN(t) ? 0 : t; };
// code entries first among entries of the same day or older, newest first; version entries keep their order
export function merge(codes, base) {
  const ce = (codes || []).map(logEntry).sort((a, b) => b.t - a.t), out = []; let i = 0;
  for (const e of base || []) { const et = entryTime(e); while (i < ce.length && (!et || ce[i].t >= et)) out.push(ce[i++]); out.push(e); }
  while (i < ce.length) out.push(ce[i++]);
  return out;
}
// message the player sees for a redeem answer
export const MSG = {
  empty: "Type a code first.", invalid: "That code doesn't exist. Check the spelling.", already: "You already redeemed this code.",
  expired: "This code has expired.", disabled: "This code is turned off right now.", limit: "This code has reached its redemption limit.",
  withdrawn: "This code was withdrawn.", scheduled: "This code isn't active yet.", locked: "Too many wrong codes. Wait a few minutes and try again.",
  rate: "Too many tries. Wait a minute and try again.", ip_limit: "This code was used too many times from your network today.",
  server_error: "Something went wrong on the server. Nothing was used, try again.", offline: "Can't reach the game server. Check your connection.",
  need_cloud: "Link a cloud save to redeem codes.", relink: "This device is no longer linked to your cloud save. Link it again in Cloud Save."
};
export function msgFor(s, j) {
  j = j || {};
  if (s === 0) return MSG.offline;
  if (j.code && MSG[j.code]) return j.code === "already" && /most times/.test(j.error || "") ? "You already redeemed this code the most times allowed." : MSG[j.code];
  if (j.relink) return MSG.relink;
  if (s === 503 && j.maintenance) return "The game is down for maintenance. Try again later.";
  return clean(j.error, 160) || MSG.server_error;
}
