/* codes_nl.js (up73) - Reward Codes quick-create: turns an owner's sentence into a code setup for the editor.
   It never saves or publishes anything: the owner panel always opens the result in the editor with a preview first.
   parse(text, now) -> { def, publish, found: [what was understood], warn: [what could not be understood] } */
import { RC_REG, TYPES, norm, CODE_RE } from "./codes_core.js?v=up73";
const NUM = String.raw`(\d{1,3}(?:[,\s]\d{3})+|\d+(?:\.\d+)?)\s*(k|m|thousand|million)?`;
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, fifty: 50, hundred: 100 };
function toN(a, mult) { let n = +String(a).replace(/[,\s]/g, ""); if (!Number.isFinite(n)) return 0; const m = String(mult || "").toLowerCase(); if (m === "k" || m === "thousand") n *= 1000; else if (m === "m" || m === "million") n *= 1e6; return Math.round(n); }
// longest names first so "clan spin" wins over "spin"
const UNITS = [
  ["tokens", /shinobi\s*tokens?|tokens?|\bst\b/],
  ["ryo", /\bryo\b/],
  ["xp", /\bxp\b|\bexp\b|experience(?:\s*points?)?/],
  ["clanreroll", /clan\s*re-?rolls?|re-?rolls?/],
  ["elementspin", /element(?:al)?\s*spin(?:\s*scrolls?)?s?|element\s*scrolls?/],
  ["clanspin", /clan\s*spin(?:\s*scrolls?)?s?|spin\s*scrolls?|spins?/],
  ["points", /stat\s*points?|skill\s*points?/],
];
const lower = (s) => String(s || "").toLowerCase();
function itemByName(phrase) {
  const p = lower(phrase).replace(/s\b/g, "").trim(); if (p.length < 3) return null;
  for (const [pick, L] of [["items", RC_REG.items], ["gear", RC_REG.gear]]) for (const [id, v] of Object.entries(L)) { const nm = lower(v[0]).replace(/s\b/g, ""); if (nm === p || nm.includes(p) && p.length >= 5 || id === p) return { t: pick === "items" ? "item" : "gear", id }; }
  return null;
}
function parseWhen(s, now) {
  s = lower(s).trim();
  let m = /^in\s+(\d+(?:\.\d+)?)\s*(minutes?|mins?|hours?|hrs?|h|days?|d|weeks?|w)\b/.exec(s) || /^(?:for\s+)?(\d+(?:\.\d+)?)\s*(minutes?|mins?|hours?|hrs?|h|days?|d|weeks?|w)\b/.exec(s);
  if (m) { const u = m[2][0], n = +m[1]; return now + n * (u === "m" ? 60000 : u === "h" ? 3600000 : u === "w" ? 7 * 86400000 : 86400000); }
  m = /^(today|tonight|tomorrow)(?:\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?/.exec(s);
  if (m) { const d = new Date(now); if (m[1] === "tomorrow") d.setDate(d.getDate() + 1); let h = m[2] ? +m[2] : m[1] === "tonight" ? 20 : 23, mi = m[3] ? +m[3] : m[2] ? 0 : 59; if (m[4] === "pm" && h < 12) h += 12; if (m[4] === "am" && h === 12) h = 0; d.setHours(h, mi, 0, 0); return +d; }
  m = /^(?:on\s+)?([a-z]{3,9}\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?|\d{4}-\d{2}-\d{2}(?:[t\s]\d{1,2}:\d{2})?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)(?:\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?/.exec(s);
  if (m) {
    let ds = m[1].replace(/(\d)(st|nd|rd|th)/, "$1").replace(/\./, "");
    if (/^[a-z]/.test(ds) && !/\d{4}/.test(ds)) ds += " " + new Date(now).getFullYear();
    let t = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(ds) ? ds + "T00:00" : ds); if (isNaN(t)) return null;
    const d = new Date(t); if (m[2]) { let h = +m[2]; if (m[4] === "pm" && h < 12) h += 12; if (m[4] === "am" && h === 12) h = 0; d.setHours(h, m[3] ? +m[3] : 0, 0, 0); } else if (!/\d:\d/.test(ds)) d.setHours(23, 59, 0, 0);
    if (+d < now - 86400000 && !/\d{4}/.test(m[1])) d.setFullYear(d.getFullYear() + 1);
    return +d;
  }
  return null;
}
export function parse(text, now = Date.now()) {
  const raw = String(text || "").slice(0, 2000), s = lower(raw), found = [], warn = [];
  const def = { code: "", desc: "", notes: "", rewards: [], unlimited: true, max: 0, multi: false, per: 1, start: 0, end: 0, active: true };
  // ---- code name
  let m = /\bcode\s+(?:called|named|name|=|:)?\s*["'“”]?([A-Za-z0-9_-]{3,24})["'“”]?/i.exec(raw) || /\b(?:called|named)\s+["'“”]?([A-Za-z0-9_-]{3,24})/i.exec(raw);
  if (m && !/^(that|which|with|for|and|called|named)$/i.test(m[1])) def.code = norm(m[1]);
  if (!def.code) { const caps = raw.match(/\b[A-Z][A-Z0-9_-]{2,23}\b/g) || []; const c = caps.find((x) => !/^(ST|XP|EXP|RYO|ID)$/.test(x) && /[A-Z]{3}/.test(x)); if (c) def.code = c; }
  if (def.code && CODE_RE.test(def.code)) found.push("code " + def.code); else { if (def.code) warn.push("The code name " + def.code + " is not valid (3 to 24 letters, numbers, - or _)"); def.code = ""; if (/random|generate/i.test(raw)) found.push("random code (press Generate)"); else warn.push("No code name found: type one or press Generate"); }
  // ---- description
  m = /(?:description|desc|message|note to players)\s*[:=]\s*["'“]?([^"”\n]{2,200})/i.exec(raw); if (m) { def.desc = m[1].trim().replace(/[.,;]$/, ""); found.push("description"); }
  // ---- rewards: "<number> <unit>" pairs (also "<unit>: <number>")
  const used = [];
  const add = (t, n, id) => { const T = TYPES[t]; if (!T) return; n = Math.max(1, Math.min(T.max, n || 1)); const ex = def.rewards.find((r) => r.t === t && (r.id || "") === (id || "")); if (ex) ex.n = Math.min(T.max, ex.n + n); else def.rewards.push(id ? { t, n, id } : { t, n }); found.push((id ? (RC_REG.items[id] || RC_REG.gear[id] || [id])[0] : T.label) + " " + n); };
  const numRe = new RegExp(String.raw`(?<![\w.])(?:${NUM}|(a|an|one|two|three|four|five|six|seven|eight|nine|ten|twenty|fifty|hundred))\s+(?:extra\s+|bonus\s+|free\s+)?([a-z][a-z\s-]{1,40})`, "g");
  let x;
  while ((x = numRe.exec(s))) {
    const n = x[3] ? WORDS[x[3]] : toN(x[1], x[2]); const rest = x[4];
    if (/^(redemptions?|times?|players?|people|accounts?|uses?|days?|hours?|weeks?|minutes?|per\b|total)/.test(rest)) continue;
    const restAt = x.index + x[0].length - rest.length;
    let hit = null, hl = 0; for (const [t, re] of UNITS) { const mm = re.exec(rest); if (mm && mm.index === 0) { hit = t; hl = mm[0].length; break; } }
    if (hit) { add(hit, n); used.push(x[0]); numRe.lastIndex = restAt + hl; continue; }
    const seg = rest.split(/\b(?:and|with|plus|unlimited|once|for|that|no)\b|,/)[0];
    const it = itemByName(seg); if (it) { add(it.t, n, it.id); used.push(x[0]); }
    numRe.lastIndex = restAt + Math.max(1, seg.length);
  }
  for (const [t, re] of UNITS) { const r2 = new RegExp("(?:" + re.source + ")\\s*[:=]\\s*" + NUM, "g"); let y; while ((y = r2.exec(s))) add(t, toN(y[1], y[2])); }
  m = /\btitle\s*(?:called|named|of|:)?\s*["'“]([^"”]{2,32})["'”]/i.exec(raw); if (m) { def.rewards.push({ t: "title", id: m[1].trim(), n: 1 }); found.push("title " + m[1].trim()); }
  const cos = /\b(?:cosmetic|shop item|item id|mythic item)\s*[:=]?\s*([a-z]{2}_[a-z0-9_]{2,40})/g; while ((x = cos.exec(s))) { def.rewards.push({ t: /cosmetic/.test(x[0]) ? "cosmetic" : "shopitem", id: x[1], n: 1 }); found.push("shop item " + x[1]); }
  if (!def.rewards.length) warn.push("No rewards found: add them in the reward builder");
  // ---- limits
  if (/\bunlimited\b|\bno limit\b|\beveryone\b/.test(s)) { def.unlimited = true; def.max = 0; }
  m = /\b(?:first|limit(?:ed)?(?:\s+to)?|max(?:imum)?(?:\s+of)?|only)\s+(\d[\d,]*)\s*(?:redemptions?|players?|people|uses?|claims?)?/.exec(s) || /\b(\d[\d,]*)\s+(?:total\s+)?(?:redemptions?|claims?|uses?)\b(?!\s*per)/.exec(s);
  if (m && !/unlimited redemptions/.test(s.slice(Math.max(0, m.index - 12), m.index + m[0].length))) { def.unlimited = false; def.max = toN(m[1]); found.push("limit " + def.max); }
  if (/\b(?:one|1|single)\s+(?:total\s+)?(?:redemption|claim|use)\s+(?:total|globally|in total)|only one (?:person|player)|first (?:person|player) only|one person only/.test(s)) { def.unlimited = false; def.max = 1; found.push("limit 1 (one redemption in total)"); }
  m = /\b(\d+|two|three|four|five|ten)\s*(?:times|x)\s*(?:per|each|a|an)\s*(?:account|player|person)/.exec(s);
  if (m) { def.multi = true; def.per = Math.min(100, WORDS[m[1]] || +m[1] || 1); found.push(def.per + " per account"); }
  else if (/multiple (?:times )?per (?:account|player)|more than once/.test(s)) { def.multi = true; def.per = 5; found.push("multiple per account (5)"); warn.push("How many times per account? Set it in Limits (now 5)"); }
  else if (/once per (?:account|player|person)|one per (?:account|player|person)|once each/.test(s)) { def.multi = false; def.per = 1; found.push("once per account"); }
  // ---- dates
  if (/no expir|never expires?|doesn'?t expire|does not expire|permanent/.test(s)) { def.end = 0; found.push("no expiration"); }
  else { m = /\b(?:expires?|expiring|ends?|ending|until|valid (?:for|until)|lasts?|available for)\s+(?:on\s+|at\s+)?(.{2,60})/.exec(s); if (m) { const t = parseWhen(m[1].replace(/^(?:for|in)\s+(?=\d)/, (q) => q.startsWith("for") ? "" : "in "), now); if (t && t > now) { def.end = t; found.push("expires " + new Date(t).toLocaleString()); } else warn.push("Could not read the expiry: \"" + m[1].slice(0, 30) + "\""); } }
  m = /\b(?:starts?|starting|release[sd]?|go(?:es)? live|available from|from)\s+(?:on\s+|at\s+)?(.{2,60})/.exec(s);
  if (m && !/^(now|immediately|right away)/.test(m[1])) { const t = parseWhen(m[1], now); if (t) { def.start = t; found.push("release " + new Date(t).toLocaleString()); if (def.end && /^(?:in\s+)?\d/.test(m[1]) === false && def.end <= t) warn.push("Expiry is before the release"); } }
  const publish = /\bpublish(?:\s+it)?(?:\s+(?:now|immediately|right away|straight away))?\b|\bgo live now\b|\brelease it now\b/.test(s) && !/\b(?:don'?t|do not|not yet)\s+publish|\bdraft\b/.test(s);
  if (publish) found.push("publish after preview"); else found.push("save as draft");
  if (/\binactive\b|\bdisabled?\b/.test(s)) def.active = false;
  return { def, publish, found, warn };
}
