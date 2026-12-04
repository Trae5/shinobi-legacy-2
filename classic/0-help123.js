/* help123.js (up123): the in-game Guidebook. Read-only encyclopedia of the game's systems.
   - Overlay with Home / Category / Article / Search views. Never pauses the game, never touches SL.menuOpen.
   - Articles come from help123_data.js; "@token" lines are filled live from the running game (each renderer is
     wrapped: a failure shows a static line, never an error). {k:action} shows the player's own key.
   - Opens from: main menu #btnHelp, HUD "?" (#help123Hud), touch "?" (#help123Tch), F1 (rebindable in
     Settings > Controls, stored in localStorage sl_help123_key), small "?" buttons on a few menus.
   - Shelved systems stay hidden unless their flag is exactly true (marks: W.SL_MARKS_ENABLED).
   API: window.SLHelp123 = { VERSION, open(id?), close, toggle, isOpen, search(q), render(id), key, keyLabel, rebind, ... } */
import { CATS, ARTICLES, BEGINNER, FAQ, SYN } from "./help123_data.js";

const W = typeof window !== "undefined" ? window : globalThis;
export const VERSION = "up123";
export const DEFAULT_KEY = "F1";
const KEY_LS = "sl_help123_key", RECENT_LS = "sl_help123_recent", RECENT_MAX = 6;
export const stats = { opens: 0, renders: 0, liveErr: 0, errs: 0 };
const err = (e) => { stats.errs++; try { if (stats.errs < 4) console.warn("help123", e); } catch (x) {} };

/* ------------------------------------------------------------------ gates + word filter */
export const marksOn = () => W.SL_MARKS_ENABLED === true;
const gateOk = (g) => !g || (g === "marks" ? marksOn() : false);
// franchise / shelved words that must never reach the page from live game data
export const BAN = /naruto|uchiha|uzumaki|senju|hy[uū]+ga|sharingan|rinnegan|byakugan|mangeky|akatsuki|kurama|kyu+bi|nine[- ]tails|jinch[uū]+riki|biju|bijuu|hokage|kazekage|mizukage|raikage|tsuchikage|konoha|sasuke|itachi|madara|hashirama|kakashi|sakura|boruto|susano|amaterasu|tsukuyomi|izanagi|izanami|rasengan|chidori|kage bunshin|shadow clone|edo tensei|bleach|soul society|soul reaper|bankai|shikai|zanpaku|hollow|quincy|shinigami|kuchiki|kurosaki|ishida|shihoin|shiba|urahara|aizen|ichigo|goku|saiyan|kamehameha|dragon ball|gojo|jujutsu|sukuna|colossus|tetsugami|story mode|weapon spirit/i;
export const clean = (s) => !BAN.test(String(s == null ? "" : s));
// the game's own original clans; anything else is never printed by name
export const CLAN_OK = ["kaze", "mori", "tetsu", "hoshino", "raiko", "kuro", "shirogane", "arashi", "tsukino", "ryujin", "amateru", "ketsuryu", "petal", "venture", "rin", "vex", "celestial"];
const SHELF_CLANS = /^(shiba|kuchiki|shihoin|shihoinroyal|kurosaki|ishida|royalsoul|goku)$/;

export const cats = () => CATS.filter((c) => gateOk(c.gate));
const catById = (id) => CATS.find((c) => c.id === id);
export function visible(a){ if (!a || !gateOk(a.gate)) return false; const c = catById(a.cat); return !!c && gateOk(c.gate); }
export const articles = () => ARTICLES.filter(visible);
export const article = (id) => { const a = ARTICLES.find((x) => x.id === id); return visible(a) ? a : null; };

/* ------------------------------------------------------------------ game access (all guarded) */
const SLg = () => W.SL || null;
const game = () => { const S = SLg(); return (S && S.game) || W.__SL2game || null; };
export function prof(){ try { const g = game(); const p = g && g.player && g.player.profile; if (p) return p; const S = SLg(); return (S && S.profile) || null; } catch (e) { return null; } }
let _kit = null, _ctx = null;
function kit(){ try { return typeof W.__SL95k === "function" ? W.__SL95k() : null; } catch (e) { return null; } }
function ctx(){ try { return typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { return null; } }
const K = () => (_kit !== null ? _kit : (_kit = kit() || false)) || null;   // cached per render pass
const C = () => (_ctx !== null ? _ctx : (_ctx = ctx() || false)) || null;
const Sx = () => { const c = C(); return (c && c.S) || null; };
const fmt = (n) => { const x = Number(n); return isFinite(x) ? x.toLocaleString("en-US") : "—"; };
const pct = (x, d = 1) => (Math.round(x * 100 * Math.pow(10, d)) / Math.pow(10, d)) + "%";
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cap = (s) => String(s || "").charAt(0).toUpperCase() + String(s || "").slice(1);

/* ------------------------------------------------------------------ keys */
const L = { key: null };
export function key(){ if (L.key) return L.key; let k = null; try { k = W.localStorage && W.localStorage.getItem(KEY_LS); } catch (e) {} return (L.key = k || DEFAULT_KEY); }
export function codeOf(ev){ const c = (ev && ev.code) || ""; if (!c || /^(Shift|Alt|Control|Meta)/.test(c)) return ""; return (ev.shiftKey ? "Shift+" : "") + c; }
const KN = { Semicolon: ";", Quote: "'", Backslash: "\\", Slash: "/", Comma: ",", Period: ".", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backquote: "`", Space: "Space", Escape: "Esc", Enter: "Enter", Tab: "Tab", Backspace: "Backspace",
  ShiftLeft: "L-Shift", ShiftRight: "R-Shift", ControlLeft: "L-Ctrl", ControlRight: "R-Ctrl", AltLeft: "L-Alt", AltRight: "R-Alt" };
export function keyName(code){
  if (!code) return "—";
  try { const c = C(); if (c && typeof c.keyName === "function") { const r = c.keyName(code); if (r) return String(r); } } catch (e) {}
  const sh = /^Shift\+/.test(code), b = code.replace(/^Shift\+/, "");
  const n = KN[b] || b.replace(/^Key/, "").replace(/^Digit/, "").replace(/^Numpad/, "Num ").replace(/^Arrow/, "");
  return (sh ? "\u21e7" : "") + n;
}
export const keyLabel = (code = key()) => keyName(code);
function usedBy(code){
  try { const S = SLg(), k = S && S.settings && S.settings.keys; if (k) for (const [a, c] of Object.entries(k)) if (c === code) return a; } catch (e) {}
  try { const WM = W.SLWM, KK = WM && typeof WM.KEYS === "function" ? WM.KEYS() : null; if (KK) for (const [a, c] of Object.entries(KK)) if (c === code) return "wm:" + a; } catch (e) {}
  try { const SH = W.SLSheath; if (SH && typeof SH.key === "function" && SH.key() === code) return "sheath"; } catch (e) {}
  try { const CH = W.SLCharge155; if (CH && typeof CH.key === "function" && CH.key() === code) return "charge155"; } catch (e) {} /*c155 used*/
  try { const RJ = W.SLRaijin156; if (RJ && typeof RJ.keys === "function") for (const [a, c] of Object.entries(RJ.keys())) if (c === code) return "raijin " + a; } catch (e) {} /*r156 used*/
  return null;
}
export function rebind(code){
  if (!code || code === "Escape") return "cancel";
  if (code === key()) return "ok";
  const u = usedBy(code); if (u) return "taken:" + u;
  L.key = code; try { W.localStorage && W.localStorage.setItem(KEY_LS, code); } catch (e) {} paintButtons(); return "ok";
}
// defaults for actions the settings object may not hold
const KDEF = { forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD", jump: "Space", dodge: "ShiftLeft", block: "KeyQ", light: "KeyJ", heavy: "KeyK", throw: "KeyF",
  interact: "KeyE", pill: "KeyH", gates: "KeyB", formUp: "KeyY", formDown: "KeyU", formSkill: "KeyX", baryon: "KeyZ", menu: "Tab", inventory: "KeyI", stats: "Shift+KeyC", /*sk160*/
  map: "KeyM", shiftside: "KeyL", eyes: "KeyO", mark: "Period", summon: "Comma", summonOff: "Shift+Comma", wpnWheel: "BracketLeft", clonesOff: "Shift+KeyX",
  beast: "KeyG", sage: "KeyV", realm: "KeyR", fullbeast: "KeyN" };
for (let i = 1; i <= 10; i++) KDEF["jutsu" + i] = "Digit" + (i % 10);
for (let i = 1; i <= 4; i++) KDEF["clan" + i] = "Shift+Digit" + i;
export function codeFor(action){
  if (action === "help123") return key();
  if (action === "sheath") { try { const SH = W.SLSheath; if (SH && typeof SH.key === "function") return SH.key(); } catch (e) {} return "Semicolon"; }
  if (action === "shiftlock") return "ShiftRight";
  /*r156 keys*/if (/^r156(throw|tp|combo|panel)$/.test(action)) { const RD = { throw: "Shift+Minus", tp: "Shift+Equal", combo: "Shift+Semicolon", panel: "Shift+Slash" }, a = action.slice(4); try { const RJ = W.SLRaijin156; if (RJ && typeof RJ.key === "function") return RJ.key(a) || RD[a]; } catch (e) {} return RD[a]; }
  /*c155 keys*/if (action === "charge155") { try { const CH = W.SLCharge155; if (CH && typeof CH.key === "function") return CH.key(); } catch (e) {} return "KeyC"; }
  try { const S = SLg(), k = S && S.settings && S.settings.keys; if (k && typeof k[action] === "string" && k[action]) return k[action]; } catch (e) {}
  return KDEF[action] || "";
}
export function kbd(action){
  if (action === "mark" && !marksOn()) return '<kbd class="h123K h123Kx">—</kbd>';
  /*r156 kbd*/if (/^r156/.test(action)) { let on = false; try { const RJ = W.SLRaijin156; on = !!(RJ && typeof RJ.active === "function" && RJ.active()); } catch (e) {} if (!on) return '<kbd class="h123K h123Kx">—</kbd>'; }
  /*c155 kbd*/if (action === "charge155") { let on = false; try { const CH = W.SLCharge155; on = !!(CH && typeof CH.active === "function" && CH.active()); } catch (e) {} if (!on) return '<kbd class="h123K h123Kx">—</kbd>'; }
  const c = codeFor(action);
  if (!c) return '<kbd class="h123K h123Kx" title="See Settings › Controls">key</kbd>';
  let lb = keyName(c); if (action === "shiftlock") lb += " / L-Ctrl";
  return '<kbd class="h123K">' + esc(lb) + "</kbd>";
}
// our own generic labels (the game's tables carry names we don't print)
const KEY_GROUPS = {
  move: [["forward", "Move forward"], ["back", "Move back"], ["left", "Move left"], ["right", "Move right"], ["jump", "Jump"], ["dodge", "Dodge / dash"], ["shiftlock", "Shift-lock camera"], ["shiftside", "Swap shoulder"]],
  combat: [["light", "Light attack"], ["heavy", "Heavy attack"], ["throw", "Throw"], ["block", "Block"], ["dodge", "Dodge"], ["sheath", "Draw / sheathe sword"], ["wpnWheel", "Weapon wheel"], ["pill", "Use healing pill"], ["r156throw", "Flying Raijin: throw / pick up kunai"], ["r156tp", "Flying Raijin: teleport to a mark"], ["r156combo", "Flying Raijin: equipped combination"], ["r156panel", "Flying Raijin panel"]],
  jutsu: Array.from({ length: 10 }, (_, i) => ["jutsu" + (i + 1), "Jutsu slot " + (i + 1)]),
  clan: [["clan1", "Clan ability 1"], ["clan2", "Clan ability 2"], ["clan3", "Clan ability 3"], ["clan4", "Clan ability 4"]],
  menus: [["menu", "Shinobi Menu"], ["inventory", "Inventory"], ["stats", "Stats"], ["charge155", "Charge chakra (hold)"], ["map", "Map"], ["interact", "Talk / interact"], ["help123", "Guidebook"]],
  powers: [["gates", "Inner gates"], ["formUp", "Form up"], ["formDown", "Form down"], ["formSkill", "Form skill"], ["baryon", "Overdrive"], ["eyes", "Eye power"], ["summon", "Summon"], ["summonOff", "Dismiss summon"], ["mark", "Mark", "marks"]]
};
function keyTable(group){
  const groups = group === "all" ? ["move", "combat", "jutsu", "clan", "menus", "powers"] : [group];
  let out = "";
  for (const g of groups) {
    const rows = (KEY_GROUPS[g] || []).filter((r) => gateOk(r[2]));
    if (!rows.length) continue;
    if (groups.length > 1) out += '<div class="h123Sub">' + esc({ move: "Movement", combat: "Combat", jutsu: "Jutsu", clan: "Clan bar", menus: "Menus", powers: "Powers" }[g]) + "</div>";
    out += '<div class="h123Keys">' + rows.map((r) => '<div class="h123KRow"><span>' + esc(r[1]) + "</span>" + kbd(r[0]) + "</div>").join("") + "</div>";
  }
  return out + '<p class="h123Note">These are your current keys. Change them in Settings › Controls.</p>';
}

/* ------------------------------------------------------------------ live blocks */
const box = (inner, title) => '<div class="h123Live">' + (title ? '<div class="h123LiveT">' + esc(title) + "</div>" : "") + inner + "</div>";
const kv = (rows) => '<dl class="h123Kv">' + rows.filter(Boolean).map(([k, v]) => "<dt>" + esc(k) + "</dt><dd>" + v + "</dd>").join("") + "</dl>";
const noGame = '<p class="h123Note">Start or load a character to see your own numbers here.</p>';
const clanName = (id) => { try { const me = K() && K().me, c = me && me[id]; if (!CLAN_OK.includes(id) || !c) return null; const n = String(c.name || ""); if (!n || !clean(n)) return id === "rin" ? "Rin" : cap(id); return n; } catch (e) { return null; } };
const VNAME = { leaf: "Leaf", sand: "Sand", mist: "Mist", cloud: "Cloud", stone: "Stone" };
const villageName = (id) => (VNAME[id] ? VNAME[id] + " Village" : "your village");
function rankOfP(p){ try { const S = Sx(); if (S && typeof S.rankOf === "function") { const r = S.rankOf(p); if (r) return String(r); } } catch (e) {} return rankForLevel(p && p.level); }
const RANKS = [["Academy Student", 1], ["Genin", 3], ["Chunin", 6], ["Jonin", 10], ["Special Jonin", 14], ["ANBU", 18], ["Kage-level", 25]];
function rankForLevel(lv){ let r = RANKS[0][0]; for (const [n, m] of RANKS) if ((lv || 1) >= m) r = n; return r; }
function derived(p){ try { const S = Sx(); if (S && typeof S.derived === "function") return S.derived(p); } catch (e) {} return null; }
const xpFor = (n) => { try { const S = Sx(); if (S && typeof S.xpForLevel === "function") return S.xpForLevel(n); } catch (e) {} return Math.round(60 * Math.pow(n, 1.5)); };
const capLevel = () => { try { const S = Sx(); const c = S && S.STAT_CAPS; if (c && c.level) return c.level; } catch (e) {} return 1000; };
const jutsuTable = () => { const k = K(); if (k && k.Ae) return k.Ae; const c = C(); return (c && c.JUTSU) || null; };
const itemTable = () => { const c = C(); return (c && c.ITEMS) || null; };
const jName = (id) => { const J = jutsuTable(), j = J && J[id]; return j && clean(j.name) && clean(id) ? j.name : null; };
const iName = (id) => { const I = itemTable(), it = I && I[id]; return it && clean(it.name) && clean(id) ? it.name : null; };
const TIER_ORDER = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythical", "Secret", "Celestial"];
const tierColor = (t) => { try { const en = K() && K().en; if (en && en[t]) return en[t]; } catch (e) {} return { Common: "#c8c8c8", Uncommon: "#4fd16a", Rare: "#4fa3ff", Epic: "#b46bff", Legendary: "#ff9f2e", Mythical: "#ff5fd0", Secret: "#ffcf4a", Celestial: "#fff1b8" }[t] || "#ccc"; };
const pill = (t) => '<span class="h123Tier" style="--t:' + esc(tierColor(t)) + '">' + esc(t) + "</span>";
const NAT = { fire: ["Fire", "🔥", "#ff6a2a"], water: ["Water", "🌊", "#3fa4ff"], wind: ["Wind", "🍃", "#8ff0d0"], earth: ["Earth", "⛰", "#b08a50"], lightning: ["Lightning", "⚡", "#e8f060"], yin: ["Yin", "☯", "#6a4aa8"] };
const STAT_NAMES = { maxHp: "Max health", maxChakra: "Max chakra", maxStamina: "Max stamina", chakraRegen: "Chakra regen /s", staminaRegen: "Stamina regen /s", meleeMul: "Melee damage", jutsuMul: "Jutsu damage", crit: "Crit chance", speed: "Run speed" };
function statVal(k, v){ if (v == null || !isFinite(v)) return "—"; if (k === "crit") return pct(v); if (k === "meleeMul" || k === "jutsuMul") return "×" + (Math.round(v * 100) / 100); if (/Regen|speed/.test(k)) return String(Math.round(v * 10) / 10); return fmt(Math.round(v)); }
function shopOpenAt(){ try { const s = W.SLSneak121; if (s && typeof s.openAt === "function") { const r = s.openAt(); if (r && typeof r.at === "number") return r.at; } } catch (e) {} return Date.parse("2026-12-02T23:00:00Z"); }
function srvNow(){ try { const e = W.SLEco; if (e && typeof e.now === "function") { const n = e.now(); if (n > 0) return n; } } catch (x) {} return Date.now(); }
function shopLive(){ try { const e = W.SLEco, S = e && e.S; if (!S) return null; return !!(S.status ? S.status.shopLive : S.view && S.view.shopLive); } catch (x) { return null; } }
function cdText(ms){ try { const s = W.SLSneak121; if (s && typeof s.countdown === "function") return s.countdown(ms); } catch (e) {} if (!(ms > 0)) return ""; const m = Math.ceil(ms / 60000); return Math.floor(m / 1440) + "d " + (Math.floor(m / 60) % 24) + "h " + (m % 60) + "m"; }
function texasTime(at){ try { return new Date(at).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " (Texas time)"; } catch (e) { return "Dec 2, 5 PM (Texas time)"; } }
const villageCache = {};
function loadVillage(id){
  if (villageCache[id]) return villageCache[id];
  const stub = new Proxy(function(){}, { get: (o, k) => (k === Symbol.toPrimitive ? () => 0 : stub), apply: () => stub });
  villageCache[id] = { state: "loading" };
  try {
    import("./vx_" + id + ".js").then((m) => {
      try { const d = m && typeof m.default === "function" ? m.default(stub, { LOC: { district: [0, 0], tower: [0, 0] }, addBoxCollider: stub, S: stub, bus: stub, sfx: stub }) : null; villageCache[id] = { state: "ok", d: d || (m && m.DATA) || null }; }
      catch (e) { villageCache[id] = { state: "err" }; }
      if (UI.open) rerender();
    }).catch(() => { villageCache[id] = { state: "err" }; if (UI.open) rerender(); });
  } catch (e) { villageCache[id] = { state: "err" }; }
  return villageCache[id];
}

export const LIVE = {
  player(){ const p = prof(); if (!p) return noGame; return kv([["Name", esc(clean(p.name) ? p.name : "Shinobi")], ["Level", fmt(p.level)], ["Rank", esc(rankOfP(p))], ["Ryo", fmt(p.ryo)], ["Clan", esc(clanName(p.clan) || "—")], ["Village", esc(villageName(p.at || p.village))], ["Unspent points", fmt(p.points || 0)]]); },
  freererolls(){ const k = K(), n = k && typeof k.FREE === "number" ? k.FREE : 3, p = prof(), own = p && p.inventory ? (p.inventory.clanspin || 0) : null;
    return kv([["Free rerolls on the create screen", fmt(n)], ["Clan Spin Scrolls price", fmt((k && k.Qm) || 1500) + " ryo"], own != null ? ["Clan Spin Scrolls you own", fmt(own)] : null]); },
  starter(){ const ids = ["chakrablast", "palmstrike", "substitution"], n = ids.map(jName).filter(Boolean); return n.length ? box("<ul>" + n.map((x) => "<li>" + esc(x) + "</li>").join("") + "<li>Your clan's signature technique</li></ul>", "Every new shinobi starts with") : ""; },
  villagelist(){ const k = K(), E = (k && k.Et) || {}; const ids = Object.keys(VNAME).filter((v) => !Object.keys(E).length || E[v]);
    return box("<ul>" + ids.map((v) => "<li>" + esc(villageName(v)) + "</li>").join("") + "</ul>", "Playable villages"); },
  clanodds(){ const k = K(), si = k && Array.isArray(k.si) ? k.si : null; if (!si) return "";
    const rows = si.filter((x) => x && x.w > 0 && !SHELF_CLANS.test(x.id)); const tot = rows.reduce((s, x) => s + x.w, 0); if (!tot) return "";
    const by = {}; for (const x of rows) { const t = x.tier || "Common"; (by[t] = by[t] || { w: 0, n: [] }).w += x.w; const nm = clanName(x.id); if (nm) by[t].n.push(nm); }
    const ts = TIER_ORDER.filter((t) => by[t]).concat(Object.keys(by).filter((t) => !TIER_ORDER.includes(t)));
    return box('<div class="h123Odds">' + ts.map((t) => '<div class="h123OddR">' + pill(t) + '<span class="h123Bar"><i style="width:' + Math.max(1, by[t].w / tot * 100).toFixed(1) + "%;background:" + esc(tierColor(t)) + '"></i></span><b>' + pct(by[t].w / tot, 2) + "</b>" + (by[t].n.length ? '<small>' + esc(by[t].n.join(", ")) + "</small>" : "") + "</div>").join("") + "</div>", "Chance per roll, by rarity"); },
  keys(arg){ return box(keyTable(arg || "all")); },
  level(){ const p = prof(); if (!p) return noGame; const lv = p.level || 1, need = xpFor(lv); return kv([["Level", fmt(lv)], ["XP", fmt(p.xp || 0) + " / " + fmt(need)], ["Rank", esc(rankOfP(p))], ["Level cap", fmt(capLevel())]]); },
  xptable(){ const lv = [1, 2, 5, 10, 25, 50, 100, 250, 500]; return box('<div class="h123Keys">' + lv.map((n) => '<div class="h123KRow"><span>Level ' + n + " → " + (n + 1) + "</span><b>" + fmt(xpFor(n)) + " XP</b></div>").join("") + "</div>", "XP needed for the next level"); },
  cap(){ const S = Sx(), c = (S && S.STAT_CAPS) || {}; return kv([["Max level", fmt(c.level || 1000)], ["Max per attribute", fmt(c.attr || 999)], ["Max ryo", fmt(c.ryo || 9999999)]]); },
  ranks(){ let R = RANKS; try { const x = W.__SL2ex2; if (x && Array.isArray(x.ranks)) R = x.ranks.map((r) => [r.name, r.minLevel]); else if (x && typeof x.ranks === "function") { const r = x.ranks(); if (Array.isArray(r)) R = r.map((y) => [y.name, y.minLevel]); } } catch (e) {}
    const p = prof(), me = p ? rankOfP(p) : null;
    return box('<div class="h123Keys">' + R.filter((r) => clean(r[0])).map((r) => '<div class="h123KRow' + (me === r[0] ? " on" : "") + '"><span>' + esc(r[0]) + "</span><b>Level " + r[1] + "+</b></div>").join("") + "</div>", "Ranks"); },
  stat(k){ const p = prof(); const d = p && derived(p); if (!d || !(k in d)) return ""; return '<div class="h123Stat"><span>' + esc(STAT_NAMES[k] || k) + " now</span><b>" + esc(statVal(k, d[k])) + "</b></div>"; },
  statsnow(){ const p = prof(); if (!p) return noGame; const d = derived(p), a = (d && d.attrs) || p.attrs || {};
    return kv([["Strength", fmt(a.str)], ["Chakra", fmt(a.chk)], ["Agility", fmt(a.agi)], ["Vitality", fmt(a.vit)], ["Unspent points", fmt(p.points || 0)]].concat(d ? Object.keys(STAT_NAMES).map((k) => [STAT_NAMES[k], esc(statVal(k, d[k]))]) : [])); },
  jutsucount(){ const J = jutsuTable(); if (!J) return ""; const all = Object.values(J).filter((j) => j && clean(j.name) && clean(j.id)); const p = prof(); let known = null; try { const S = Sx(); if (p && S && typeof S.knownJutsu === "function") { const kj = S.knownJutsu(p); known = Array.isArray(kj) ? kj.filter((x) => clean(typeof x === "string" ? x : x && x.name)).length : null; } } catch (e) {}
    return kv([["Techniques in the game", fmt(all.length)], known != null ? ["Techniques you know", fmt(known)] : null]); },
  mastery(){ const S = Sx(); const T = (S && S.MASTERY_TIERS) || [[10, "Grandmaster", "#ffd34a"], [7, "Master", "#ff9f2e"], [5, "Expert", "#b46bff"], [3, "Adept", "#4fa3ff"], [1, "Novice", "#c8c8c8"]]; const X = (S && S.MASTERY_XP) || [0, 30, 80, 150, 250, 380, 550, 760, 1020, 1340]; const per = (S && S.MASTERY_XP_PER_CAST) || 10;
    const rows = T.slice().sort((a, b) => a[0] - b[0]).map((t) => '<div class="h123KRow"><span style="color:' + esc(t[2] || "#ccc") + '">' + esc(t[1]) + "</span><b>Lv " + t[0] + " · " + fmt(X[t[0] - 1] || 0) + " XP</b></div>");
    return box('<div class="h123Keys">' + rows.join("") + "</div><p class=\"h123Note\">About " + per + " mastery XP per cast.</p>", "Mastery tiers"); },
  jutsuelements(){ const J = jutsuTable(); if (!J) return ""; const c = {}; for (const j of Object.values(J)) { if (!j || !clean(j.name) || !clean(j.id)) continue; const n = String(j.nature || "Other").replace(/ Release$/, ""); if (!clean(n)) continue; c[n] = (c[n] || 0) + 1; }
    return box('<div class="h123Keys">' + Object.entries(c).sort((a, b) => b[1] - a[1]).map(([n, v]) => '<div class="h123KRow"><span>' + esc(n) + "</span><b>" + v + "</b></div>").join("") + "</div>", "Techniques by nature"); },
  myclan(){ const p = prof(); if (!p) return noGame; const n = clanName(p.clan); const me = K() && K().me, c = me && me[p.clan]; return kv([["Your clan", esc(n || "—")], c && c.rarity && n ? ["Rarity", pill(c.rarity)] : null]); },
  clanpassives(){ const me = K() && K().me; if (!me) return ""; const rows = CLAN_OK.filter((id) => me[id] && me[id].rarity && clanName(id) && me[id].passive && clean(me[id].passive)).map((id) => "<li><b>" + esc(clanName(id)) + "</b> " + pill(me[id].rarity) + " " + esc(me[id].passive) + "</li>");
    return rows.length ? box("<ul>" + rows.join("") + "</ul>", "Clan passives") : ""; },
  secretclans(){ const me = K() && K().me; if (!me) return ""; const ids = CLAN_OK.filter((id) => me[id] && /^(Secret|Celestial)$/.test(me[id].rarity || "")); return ids.length ? box("<ul>" + ids.map((id) => "<li>" + esc(clanName(id) || cap(id)) + " " + pill(me[id].rarity) + "</li>").join("") + "</ul>", "Secret and Celestial clans") : ""; },
  spinsowned(){ const p = prof(); if (!p) return noGame; const i = p.inventory || {}; return kv([["Clan Spin Scrolls", fmt(i.clanspin || 0)], ["Element Spin Scrolls", fmt(i.elementspin || 0)]]); },
  limitedclans(){ const me = K() && K().me; if (!me) return ""; const ids = CLAN_OK.filter((id) => me[id] && me[id].rarity && (me[id].limited || me[id].event)); return ids.length ? box("<ul>" + ids.map((id) => "<li>" + esc(clanName(id)) + " " + pill(me[id].rarity) + "</li>").join("") + "</ul>", "Limited clans right now") : '<p class="h123Note">No limited clans are running right now.</p>'; },
  elements(){ const k = K(), X = k && k.Xl; let rows = [];
    if (X && typeof X === "object") { const list = Array.isArray(X) ? X : Object.entries(X).map(([id, v]) => Object.assign({ id }, v)); const tot = list.reduce((s, x) => s + (x.w || x.weight || 0), 0);
      rows = list.filter((x) => NAT[x.id]).map((x) => '<div class="h123KRow"><span>' + NAT[x.id][1] + " " + esc(NAT[x.id][0]) + "</span><b>" + (tot ? pct((x.w || x.weight || 0) / tot) : "") + "</b></div>"); }
    if (!rows.length) rows = Object.keys(NAT).map((id) => '<div class="h123KRow"><span>' + NAT[id][1] + " " + NAT[id][0] + "</span></div>");
    const p = prof(), mine = p && Array.isArray(p.elements) ? p.elements.filter((e) => NAT[e]).map((e) => NAT[e][0]) : null;
    return box('<div class="h123Keys">' + rows.join("") + "</div>" + (mine ? '<p class="h123Note">Yours: ' + esc(mine.join(", ") || "none yet") + "</p>" : ""), "Element roll chances"); },
  nature(id){ const n = NAT[id]; if (!n) return ""; const J = jutsuTable(); const list = J ? Object.values(J).filter((j) => j && clean(j.name) && clean(j.id) && String(j.nature || "").toLowerCase().startsWith(n[0].toLowerCase())) : [];
    return box((list.length ? '<p class="h123Note">' + list.length + " techniques use " + esc(n[0]) + ", for example: " + esc(list.slice(0, 6).map((j) => j.name).join(", ")) + ".</p>" : '<p class="h123Note">Techniques for this nature unlock as you level.</p>'), n[1] + " " + n[0]); },
  village(id){ if (!VNAME[id]) return ""; const v = loadVillage(id); if (v.state === "loading") return box('<p class="h123Note">Loading village details…</p>', villageName(id)); const d = v.d; if (!d) return "";
    const L2 = (a) => (Array.isArray(a) ? a.map((x) => (typeof x === "string" ? x : x && x.name)).filter((x) => x && clean(x)) : []);
    const shops = Array.isArray(d.shops) ? d.shops.filter((s) => s && clean(s.name) && clean(s.where)).map((s) => esc(s.name) + " <small>(" + esc(s.where) + ")</small>") : [];
    return box(kv([d.tagline && clean(d.tagline) ? ["About", esc(d.tagline)] : null, d.landmark && clean(d.landmark) ? ["Landmark", esc(d.landmark)] : null, L2(d.districts).length ? ["Districts", esc(L2(d.districts).join(", "))] : null,
      L2(d.npcs).length ? ["People", esc(L2(d.npcs).filter((n) => !/kage/i.test(n)).join(", "))] : null, shops.length ? ["Shops", shops.join("<br>")] : null]), villageName(id)); },
  academy(){ const x = W.__SL2ex2; const on = !!(x && typeof x.on === "function" && x.on()); const p = prof();
    return kv([["Academy exams", on ? "On" : "Classic"], p ? ["Your rank", esc(rankOfP(p))] : null, ["Pass mark", (x && x.PASS) || 60]]); },
  exams(){ const x = W.__SL2ex2; const R = ["Genin", "Chunin", "Jonin", "Special Jonin", "ANBU", "Kage-level"]; let rows = [];
    for (let i = 1; i <= 6; i++) { let r = null; try { r = x && typeof x.baseReward === "function" ? x.baseReward(i) : null; } catch (e) {} if (!r) r = [null, { ryo: 150, xp: 300 }, { ryo: 400, xp: 780, title: "Chunin Graduate" }, { ryo: 800, xp: 1500 }, { ryo: 1200, xp: 2800 }, { ryo: 1800, xp: 4200, title: "Masked Blade" }, { ryo: 4000, xp: 10000, title: "Kage Candidate" }][i];
      rows.push('<div class="h123KRow"><span>' + esc(R[i - 1]) + "</span><b>" + fmt(r.ryo) + " ryo · " + fmt(r.xp) + " XP" + (r.title && clean(r.title) ? " · “" + esc(r.title) + "”" : "") + "</b></div>"); }
    return box('<div class="h123Keys">' + rows.join("") + "</div>", "Base rewards per rank exam (grade S pays ×1.5)"); },
  summons(){ const R = roster(); if (!R.length) return '<p class="h123Note">Summons are off right now.</p>'; return box("<ul>" + R.map((s) => "<li>" + esc((s.icon || "") + " " + s.name) + " " + pill(s.rarity) + "</li>").join("") + "</ul>", "Summon contracts"); },
  summonrarity(){ const R = roster(); if (!R.length) return ""; const by = {}; for (const s of R) (by[s.rarity] = by[s.rarity] || []).push(s.name); return box('<div class="h123Keys">' + Object.entries(by).map(([t, n]) => '<div class="h123KRow">' + pill(t) + "<span>" + esc(n.join(", ")) + "</span></div>").join("") + "</div>", "By rarity"); },
  summonabil(){ const R = roster(); if (!R.length) return ""; return box('<div class="h123Keys">' + R.filter((s) => s.abil && clean(s.abil.name)).map((s) => '<div class="h123KRow"><span>' + esc(s.name) + "</span><b>" + esc(s.abil.name) + "</b></div>").join("") + "</div>", "Signature abilities"); },
  summoncd(){ const R = roster(); if (!R.length) return ""; return box('<div class="h123Keys">' + R.filter((s) => s.rt).map((s) => '<div class="h123KRow"><span>' + esc(s.name) + "</span><b>" + fmt(s.rt.cost) + " chakra · " + fmt(s.rt.dur) + "s out · " + fmt(s.rt.cd) + "s cooldown</b></div>").join("") + "</div>", "Cost, time out and cooldown"); },
  bag(){ const p = prof(); if (!p) return noGame; const inv = p.inventory || {}; const rows = Object.entries(inv).filter(([id, n]) => n > 0 && iName(id)).slice(0, 24).map(([id, n]) => '<div class="h123KRow"><span>' + esc(iName(id)) + "</span><b>×" + fmt(n) + "</b></div>");
    return box(rows.length ? '<div class="h123Keys">' + rows.join("") + "</div>" : '<p class="h123Note">Your bag is empty.</p>', "In your bag"); },
  itemrarity(){ const ts = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythical"]; return box('<div class="h123Tiers">' + ts.map(pill).join(" ") + "</div>", "Rarity, lowest to highest"); },
  shop(){ const live = shopLive(), at = shopOpenAt(), left = at ? at - srvNow() : 0;
    let st = live === true || (at && left <= 0) ? "Open now" : at ? "Opens " + esc(texasTime(at)) + (cdText(left) ? " · in " + esc(cdText(left)) : "") : "Opening soon";
    let bal = null; try { const v = W.SLEco && W.SLEco.S && W.SLEco.S.view; if (v && typeof v.bal === "number") bal = v.bal; } catch (e) {}
    return kv([["Item Shop", st], bal != null ? ["Your Shinobi Tokens", fmt(bal)] : null]); },
  wallet(){ const p = prof(); let bal = null; try { const v = W.SLEco && W.SLEco.S && W.SLEco.S.view; if (v && typeof v.bal === "number") bal = v.bal; } catch (e) {} if (!p && bal == null) return noGame;
    return kv([p ? ["Ryo", fmt(p.ryo)] : null, bal != null ? ["Shinobi Tokens", fmt(bal)] : null]); },
  inj(){ const I = globalThis.__slInj; if (globalThis.__slInj === false || !I) return '<p class="h123Note">Injuries are off right now.</p>'; let g = null; try { g = typeof I.get === "function" ? I.get() : null; } catch (e) {}
    const N = I.NUM && I.NUM.time ? I.NUM.time : { light: 20, moderate: 45, severe: 90 }; const LB = { armL: "Left arm", armR: "Right arm", legL: "Left leg", legR: "Right leg" };
    const cur = g && g.levels ? Object.keys(LB).map((k) => [LB[k], g.levels[k] ? cap(g.levels[k]) : "Healthy"]) : [];
    return box(kv(cur.concat([["Light heals in", N.light + "s"], ["Moderate heals in", N.moderate + "s"], ["Severe heals in", N.severe + "s"]])), "Right now"); },
  recipes(){ const fb = [["Healing Pill ×2", "2 Herb"], ["Chakra Pill ×1", "1 Herb + 1 Chakra Ore"], ["Shuriken ×15", "2 Scrap + 10 ryo"]];
    return box('<div class="h123Keys">' + fb.map((r) => '<div class="h123KRow"><span>' + esc(r[0]) + "</span><b>" + esc(r[1]) + "</b></div>").join("") + "</div>", "Recipes"); }
};
function roster(){
  if (W.__slSummon2 === false) return [];
  let R = null; try { const a = (W.SL && W.SL.summon2) || W.__SLsummon2; R = a && a.ROSTER; } catch (e) {}
  if (!R) R = [["Toads", "Common", "Water Gun", 30, 45, 40, "🐸"], ["Wolves", "Common", "Pack Rush", 30, 40, 35, "🐺"], ["Snakes", "Uncommon", "Venom Fangs", 45, 55, 40, "🐍"], ["Hawks", "Uncommon", "Dive Bomb", 45, 55, 45, "🦅"], ["Slugs", "Rare", "Healing Slime", 60, 70, 45, "🐌"],
    ["Foxes", "Mythic", "Illusion Veil", 90, 90, 45, "🦊"], ["Komainu", "Legendary", "Stone Roar", 80, 80, 50, "🦁"], ["Raiju", "Legendary", "Thunder Pounce", 80, 75, 40, "⚡"], ["Dragons", "Legendary", "Elemental Breath", 100, 120, 45, "🐉"]]
    .map((r) => ({ name: r[0], rarity: r[1], abil: { name: r[2] }, rt: { cost: r[3], cd: r[4], dur: r[5] }, icon: r[6] }));
  const list = Array.isArray(R) ? R : Object.values(R);
  return list.filter((s) => s && s.name && clean(s.name) && clean(s.id || "") && clean(s.desc || ""));
}
export function live(tok){
  const [name, arg] = String(tok).trim().split(":");
  const f = LIVE[name]; if (!f) return "";
  try { const r = f(arg); return typeof r === "string" ? r : ""; } catch (e) { stats.liveErr++; err(e); return '<p class="h123Note">Live details aren\'t available right now.</p>'; }
}

/* ------------------------------------------------------------------ article body markup */
function inline(s){
  let t = esc(s);
  t = t.replace(/\{k:([A-Za-z0-9_]+)\}/g, (_, a) => kbd(a));
  return t;
}
export function body(src){
  const lines = String(src || "").split("\n"); let out = "", ul = false;
  const close = () => { if (ul) { out += "</ul>"; ul = false; } };
  for (const raw of lines) {
    const l = raw.trim(); if (!l) { close(); continue; }
    if (l.startsWith("- ")) { if (!ul) { out += '<ul class="h123Ul">'; ul = true; } out += "<li>" + inline(l.slice(2)) + "</li>"; continue; }
    close();
    if (l.startsWith("## ")) out += '<h3 class="h123H">' + inline(l.slice(3)) + "</h3>";
    else if (l.startsWith("!! ")) out += '<div class="h123Warn"><b>Warning</b>' + inline(l.slice(3)) + "</div>";
    else if (l.startsWith("! ")) out += '<div class="h123Tip"><b>Tip</b>' + inline(l.slice(2)) + "</div>";
    else if (l.startsWith("? ")) out += '<div class="h123Soon"><b>Not in the game yet</b>' + inline(l.slice(2)) + "</div>";
    else if (l.startsWith("@")) out += live(l.slice(1));
    else out += "<p>" + inline(l) + "</p>";
  }
  close(); return out;
}

/* ------------------------------------------------------------------ search */
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ");
const plainBody = (b) => norm(String(b || "").split("\n").filter((l) => !l.trim().startsWith("@")).join(" ").replace(/\{k:[^}]+\}/g, " "));
let IDX = null;
function index(){
  if (IDX && IDX.m === marksOn()) return IDX.rows;
  const rows = articles().map((a) => ({ a, t: norm(a.title), c: norm((catById(a.cat) || {}).name), k: norm(a.kw), i: norm(a.intro), b: plainBody(a.body) }));
  IDX = { m: marksOn(), rows }; return rows;
}
// game items and jutsu are searchable too: each points at the article that explains it
function extras(){
  const out = [];
  try { const I = itemTable(); if (I) for (const [id, it] of Object.entries(I)) { if (!it || !it.name || !clean(it.name) || !clean(id)) continue;
    const ty = String(it.type || it.slot || "").toLowerCase(); const to = /consum/.test(ty) ? "consumables" : /weapon|ammo/.test(ty) ? "inv-weapons" : /armor|head|feet|face|back/.test(ty) ? "armor" : "inv";
    if (article(to)) out.push({ kind: "Item", name: it.name, n: norm(it.name), to }); } } catch (e) {}
  try { const J = jutsuTable(); if (J) for (const j of Object.values(J)) { if (!j || !j.name || !clean(j.name) || !clean(j.id) || !clean(j.desc || "")) continue; const to = article("elemental-jutsu") ? "elemental-jutsu" : "jutsu-obtaining"; if (article(to)) out.push({ kind: "Jutsu", name: j.name, n: norm(j.name), to }); } } catch (e) {}
  return out;
}
const terms = (q) => norm(q).split(/\s+/).filter((w) => w.length > 0);
const expand = (w) => [w].concat(SYN[w] || [], w.endsWith("s") && w.length > 3 ? [w.slice(0, -1)] : []).filter(Boolean);
export function search(q, max = 40){
  const ts = terms(q); if (!ts.length) return [];
  const res = [];
  for (const r of index()) {
    let score = 0, ok = true;
    for (const w of ts) {
      const ex = expand(w); let best = 0;
      for (const e of ex) { const pri = e === w ? 1 : .7; let s = 0;
        if (r.t.includes(e)) s = 10 + (r.t.startsWith(e) ? 2 : 0); else if (r.k.includes(e)) s = 6; else if (r.c.includes(e)) s = 4; else if (r.i.includes(e)) s = 3; else if (r.b.includes(e)) s = 1;
        best = Math.max(best, s * pri); }
      if (!best) { ok = false; break; } score += best;
    }
    if (ok) res.push({ type: "article", id: r.a.id, title: r.a.title, cat: r.a.cat, intro: r.a.intro, score });
  }
  if (ts.join(" ").length >= 3) for (const x of extras()) { if (ts.every((w) => x.n.includes(w))) res.push({ type: "thing", id: x.to, title: x.name, kind: x.kind, cat: (article(x.to) || {}).cat, intro: x.kind + " · see " + (article(x.to) || {}).title, score: 2.5 }); }
  res.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  return res.slice(0, max);
}

/* ------------------------------------------------------------------ recent */
export function recent(){ try { const r = JSON.parse((W.localStorage && W.localStorage.getItem(RECENT_LS)) || "[]"); return Array.isArray(r) ? r.filter((id) => article(id)).slice(0, RECENT_MAX) : []; } catch (e) { return []; } }
function pushRecent(id){ try { const r = [id].concat(recent().filter((x) => x !== id)).slice(0, RECENT_MAX); W.localStorage && W.localStorage.setItem(RECENT_LS, JSON.stringify(r)); } catch (e) {} }

/* ------------------------------------------------------------------ icons (original line art) */
const P = {
  start: '<path d="M5 20V4l10 4-10 4"/><path d="M5 20h14"/>', controls: '<rect x="3" y="7" width="18" height="10" rx="4"/><path d="M7 12h3M8.5 10.5v3"/><circle cx="16" cy="11" r=".9"/><circle cx="17.5" cy="13.5" r=".9"/>',
  prog: '<path d="M4 18l5-5 4 3 7-8"/><path d="M15 8h5v5"/>', combat: '<path d="M4 20l9-9M13 11l5-7 2 2-7 5M6 14l4 4"/>', stats: '<path d="M5 20V11M10 20V6M15 20v-7M20 20V9"/>',
  jutsu: '<path d="M12 3l2.2 5.4L20 9l-4.4 3.8L17 19l-5-3-5 3 1.4-6.2L4 9l5.8-.6z"/>', clans: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M12 8v8M9 11h6"/>',
  natures: '<path d="M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z"/>', villages: '<path d="M3 20h18M5 20v-7l7-6 7 6v7"/><path d="M10 20v-4h4v4"/>',
  missions: '<path d="M7 3h10v18l-5-3-5 3z"/><path d="M10 8h4M10 11h4"/>', academy: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
  summons: '<path d="M4 18c2-6 6-9 12-9l4-4M14 5h6v6"/><circle cx="8" cy="16" r="2"/>', inventory: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 016 0v2"/>',
  shop: '<path d="M4 9h16l-1-4H5z"/><path d="M5 9v11h14V9M9 20v-6h6v6"/>', injuries: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>', marks: '<circle cx="12" cy="12" r="8"/><path d="M12 6v12M6 12h12"/>',
  transform: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>', map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>', pvp: '<path d="M5 4l6 6M4 9l5-5M19 4l-6 6M20 9l-5-5M8 14l-4 6M16 14l4 6"/>',
  crafting: '<path d="M14 4l6 6-3 3-6-6zM11 7l-8 8 3 3 8-8"/>', awards: '<circle cx="12" cy="9" r="5"/><path d="M9 13l-2 8 5-3 5 3-2-8"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  faq: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 015 0c0 2-2.5 2-2.5 4M12 17h.01"/>', book: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5M8 7h7"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M15 5l-7 7 7 7"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', star: '<path d="M12 3l2.6 6 6.4.5-4.9 4.2 1.5 6.3-5.6-3.4-5.6 3.4 1.5-6.3L3 9.5 9.4 9z"/>'
};
export const icon = (id, cls = "h123I") => '<svg class="' + cls + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (P[id] || P.book) + "</svg>";

/* ------------------------------------------------------------------ views */
const IMPORTANT = ["leveling", "stat-points", "jutsu-mastery", "clan-rarities", "chakra", "injury-system", "rank-advance", "saving"];
const go = (v) => ' data-go="' + esc(v) + '"';
const link = (a, extra = "") => '<button type="button" class="h123Link"' + go("art:" + a.id) + ">" + icon((catById(a.cat) || {}).icon, "h123I h123Is") + "<span><b>" + esc(a.title) + "</b><small>" + esc(extra || a.intro) + "</small></span></button>";
export function viewHome(){
  const cs = cats(), by = {}; for (const a of articles()) by[a.cat] = (by[a.cat] || 0) + 1;
  const rec = recent().map(article).filter(Boolean), beg = BEGINNER.map(article).filter(Boolean), imp = IMPORTANT.map(article).filter(Boolean);
  const faq = FAQ.filter(([, id]) => article(id));
  return '<section class="h123Hero"><h1>Welcome to Shinobi Legacy</h1><p>Everything about leveling, combat, clans, jutsu and the world, in one place. Pick a category or search for anything.</p></section>' +
    '<h2 class="h123Sec">Browse Categories</h2><div class="h123Cats">' + cs.map((c) => '<button type="button" class="h123Cat"' + go("cat:" + c.id) + ">" + icon(c.icon) + "<span><b>" + esc(c.name) + "</b><small>" + esc(c.blurb) + "</small></span><em>" + (by[c.id] || 0) + "</em></button>").join("") + "</div>" +
    '<div class="h123Cols"><div><h2 class="h123Sec">' + icon("star", "h123I h123Is") + "Beginner Recommended Reads</h2>" + '<div class="h123List">' + beg.map((a) => link(a)).join("") + "</div></div>" +
    "<div>" + (rec.length ? '<h2 class="h123Sec">' + icon("clock", "h123I h123Is") + 'Recently Viewed</h2><div class="h123List">' + rec.map((a) => link(a)).join("") + "</div>" : "") +
    '<h2 class="h123Sec">FAQ</h2><div class="h123List">' + faq.map(([q, id]) => '<button type="button" class="h123Faq"' + go("art:" + id) + "><b>" + esc(q) + "</b></button>").join("") + "</div></div></div>" +
    '<h2 class="h123Sec">Important Mechanics</h2><div class="h123Chips">' + imp.map((a) => '<button type="button" class="h123Chip"' + go("art:" + a.id) + ">" + esc(a.title) + "</button>").join("") + "</div>";
}
export function viewCat(id){
  const c = catById(id); if (!c || !gateOk(c.gate)) return viewHome();
  const list = articles().filter((a) => a.cat === id);
  return '<div class="h123Crumb"><button type="button"' + go("home") + ">Guidebook</button><span>›</span><b>" + esc(c.name) + "</b></div>" +
    '<header class="h123CatHd">' + icon(c.icon, "h123I h123Ib") + "<div><h1>" + esc(c.name) + "</h1><p>" + esc(c.blurb) + "</p></div></header>" +
    '<div class="h123List h123ListCat">' + list.map((a) => link(a)).join("") + "</div>";
}
export function related(a){
  const out = []; const add = (x) => { if (x && x.id !== a.id && !out.includes(x)) out.push(x); };
  for (const r of a.rel || []) add(article(r));
  if (out.length < 3) for (const x of articles()) { if (out.length >= 3) break; if (x.cat === a.cat) add(x); }
  return out.slice(0, 5);
}
export function viewArt(id){
  const a = article(id); if (!a) return null;
  const c = catById(a.cat) || { name: "", icon: "book" }; const list = articles().filter((x) => x.cat === a.cat); const i = list.indexOf(a);
  const prev = list[i - 1], next = list[i + 1];
  return '<div class="h123Crumb"><button type="button"' + go("home") + ">Guidebook</button><span>›</span><button type=\"button\"" + go("cat:" + a.cat) + ">" + esc(c.name) + "</button></div>" +
    '<article class="h123Art"><div class="h123Lbl">' + icon(c.icon, "h123I h123Is") + esc(c.name) + "</div><h1>" + esc(a.title) + '</h1><p class="h123Intro">' + inline(a.intro) + "</p>" + body(a.body) + "</article>" +
    '<h2 class="h123Sec">Related articles</h2><div class="h123List">' + related(a).map((x) => link(x)).join("") + "</div>" +
    '<div class="h123Pn">' + (prev ? '<button type="button" class="h123PnB"' + go("art:" + prev.id) + "><small>Previous</small>" + esc(prev.title) + "</button>" : "<span></span>") + (next ? '<button type="button" class="h123PnB nx"' + go("art:" + next.id) + "><small>Next</small>" + esc(next.title) + "</button>" : "<span></span>") + "</div>";
}
export function viewSearch(q){
  const r = search(q);
  if (!r.length) return '<div class="h123Empty">' + icon("search", "h123I h123Ib") + "<h2>No results for “" + esc(q) + "”</h2><p>Try a shorter word, or one of these:</p><div class=\"h123Chips\">" +
    ["leveling", "reroll", "chakra", "controls", "summons", "injuries"].map((w) => '<button type="button" class="h123Chip"' + go("q:" + w) + ">" + esc(w) + "</button>").join("") + "</div></div>";
  return '<div class="h123Crumb"><button type="button"' + go("home") + ">Guidebook</button><span>›</span><b>" + r.length + " result" + (r.length === 1 ? "" : "s") + " for “" + esc(q) + "”</b></div>" +
    '<div class="h123List">' + r.map((x) => { const a = article(x.id); return x.type === "article" ? link(a, (catById(a.cat) || {}).name + " · " + a.intro) : '<button type="button" class="h123Link"' + go("art:" + x.id) + ">" + icon(x.kind === "Item" ? "inventory" : "jutsu", "h123I h123Is") + "<span><b>" + esc(x.title) + "</b><small>" + esc(x.intro) + "</small></span></button>"; }).join("") + "</div>";
}

/* ------------------------------------------------------------------ overlay */
const UI = { open: false, root: null, view: "home", hist: [], q: "", sugI: -1, lastFocus: null };
export const isOpen = () => UI.open;
const D = () => W.document || null;
function build(){
  const d = D(); if (!d || !d.body || !d.createElement) return null;
  if (UI.root && UI.root.isConnected !== false && d.getElementById && d.getElementById("help123")) return UI.root;
  const el = d.createElement("div"); el.id = "help123"; el.className = "h123"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "false"); el.setAttribute("aria-label", "Guidebook");
  el.innerHTML = '<div class="h123Win"><header class="h123Top">' +
    '<button type="button" class="h123Ic h123BackB" data-act="back" aria-label="Back" title="Back">' + icon("back") + "</button>" +
    '<button type="button" class="h123Brand"' + go("home") + ">" + icon("book") + "<span>Guidebook</span></button>" +
    '<div class="h123Srch" role="search">' + icon("search", "h123I h123SrI") + '<input class="h123In" type="search" placeholder="Search the guidebook..." aria-label="Search the guidebook" autocomplete="off" spellcheck="false"><button type="button" class="h123Ic h123Clr" data-act="clear" aria-label="Clear search" title="Clear">' + icon("x") + '</button><div class="h123Sug" role="listbox"></div></div>' +
    '<button type="button" class="h123Ic h123X" data-act="close" aria-label="Close guidebook" title="Close (Esc)">' + icon("x") + "</button></header>" +
    '<main class="h123Body" tabindex="-1"></main></div>';
  el.addEventListener("click", onClick);
  const inp = el.querySelector(".h123In");
  if (inp) { inp.addEventListener("input", () => onInput(inp.value)); inp.addEventListener("keydown", onInKey); }
  ["keydown", "keyup", "keypress"].forEach((t) => el.addEventListener(t, (e) => { const tg = e.target; if (tg && tg.tagName === "INPUT") e.stopPropagation && e.stopPropagation(); }));
  ["wheel", "touchmove", "pointerdown", "mousedown"].forEach((t) => el.addEventListener(t, (e) => { e.stopPropagation && e.stopPropagation(); }, { passive: true }));
  d.body.append(el); UI.root = el; return el;
}
const $ = (s) => (UI.root && UI.root.querySelector ? UI.root.querySelector(s) : null);
function show(html){ const b = $(".h123Body"); if (b) { b.innerHTML = html; b.scrollTop = 0; } }
export function render(view){
  _kit = null; _ctx = null; stats.renders++;
  const v = view || UI.view; let html = null;
  try {
    if (v.startsWith("art:")) html = viewArt(v.slice(4));
    else if (v.startsWith("cat:")) html = viewCat(v.slice(4));
    else if (v.startsWith("q:")) html = viewSearch(v.slice(2));
    if (html == null) html = viewHome();
  } catch (e) { err(e); html = '<p class="h123Note">This page couldn\'t be shown. Try the Guidebook home.</p>'; }
  return html;
}
function rerender(){ if (UI.open) show(render(UI.view)); }
function nav(v, push = true){
  if (v.startsWith("q:")) { const q = v.slice(2); const inp = $(".h123In"); if (inp) inp.value = q; UI.q = q; }
  if (push && UI.view !== v) UI.hist.push(UI.view); if (UI.hist.length > 40) UI.hist.shift();
  UI.view = v; if (v.startsWith("art:")) pushRecent(v.slice(4));
  show(render(v)); sug(false); paintBack();
}
function paintBack(){ const b = $(".h123BackB"); if (b) b.disabled = !UI.hist.length && UI.view === "home"; const c = $(".h123Clr"); if (c) c.style.visibility = UI.q ? "visible" : "hidden"; }
export function back(){ if (UI.hist.length) nav(UI.hist.pop(), false); else nav("home", false); }
function onClick(e){
  const t = e.target && e.target.closest ? e.target.closest("[data-go],[data-act]") : null; if (!t) return;
  e.preventDefault && e.preventDefault();
  const g = t.getAttribute("data-go"), a = t.getAttribute("data-act");
  try { const c = C(); if (c && c.sfx && typeof c.sfx.ui === "function") c.sfx.ui(); } catch (x) {}
  if (g) { if (g === "home") { clearSearch(); UI.hist = []; } nav(g); return; }
  if (a === "close") close(); else if (a === "back") back(); else if (a === "clear") { clearSearch(); nav("home"); const inp = $(".h123In"); inp && inp.focus && inp.focus(); }
}
function clearSearch(){ UI.q = ""; const inp = $(".h123In"); if (inp) inp.value = ""; sug(false); paintBack(); }
let inT = 0;
function onInput(v){
  UI.q = v; paintBack();
  const q = v.trim(); if (!q) { sug(false); if (UI.view.startsWith("q:")) nav("home", false); return; }
  sug(true);
  clearTimeout(inT); inT = setTimeout(() => { if (UI.q.trim() === q) { UI.view.startsWith("q:") ? (UI.view = "q:" + q, show(render(UI.view))) : nav("q:" + q); } }, 120);
}
function sug(on){
  const box2 = $(".h123Sug"); if (!box2) return;
  if (!on) { box2.innerHTML = ""; box2.classList && box2.classList.remove("on"); UI.sugI = -1; return; }
  const r = search(UI.q, 6);
  box2.innerHTML = r.map((x, i) => '<button type="button" role="option" class="h123SugI"' + go("art:" + x.id) + ' data-i="' + i + '"><b>' + esc(x.title) + "</b><small>" + esc(x.type === "article" ? (catById(x.cat) || {}).name : x.kind) + "</small></button>").join("") || '<div class="h123SugE">No matches</div>';
  box2.classList && box2.classList.add("on"); UI.sugI = -1;
}
function onInKey(e){
  const box2 = $(".h123Sug"), items = box2 && box2.querySelectorAll ? Array.from(box2.querySelectorAll(".h123SugI")) : [];
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (!items.length) return; e.preventDefault(); UI.sugI = (UI.sugI + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length; items.forEach((x, i) => x.classList.toggle("on", i === UI.sugI)); return; }
  if (e.key === "Enter") { e.preventDefault(); if (UI.sugI >= 0 && items[UI.sugI]) { nav(items[UI.sugI].getAttribute("data-go")); return; } const q = UI.q.trim(); if (q) nav("q:" + q); sug(false); }
}
function exitLock(){ try { const d = D(); if (d && d.pointerLockElement && d.exitPointerLock) d.exitPointerLock(); } catch (e) {} }
export function open(id){
  const el = build(); if (!el) return false;
  stats.opens++; UI.open = true; el.classList.add("on"); exitLock();
  try { D().body.classList.add("h123-open"); } catch (e) {}
  UI.lastFocus = (D() && D().activeElement) || null;
  const v = id ? (article(id) ? "art:" + id : catById(id) && gateOk(catById(id).gate) ? "cat:" + id : "home") : UI.view || "home";
  if (id) { UI.hist = []; clearSearch(); }
  UI.view = v; if (v.startsWith("art:")) pushRecent(v.slice(4));
  show(render(v)); paintBack();
  try { const b = $(".h123Body"); b && b.focus && b.focus({ preventScroll: true }); } catch (e) {}
  return true;
}
export function close(){
  if (!UI.open) return false; UI.open = false; sug(false);
  if (UI.root) UI.root.classList.remove("on");
  try { D().body.classList.remove("h123-open"); } catch (e) {}
  try { const f = D() && D().activeElement; if (f && UI.root && UI.root.contains && UI.root.contains(f) && f.blur) f.blur(); } catch (e) {}
  return true;
}
export function toggle(id){ return UI.open ? close() : open(id); }

/* ------------------------------------------------------------------ keyboard */
let capture = null;
function typing(ev){ const t = ev.target, tag = t && t.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!(t && t.isContentEditable); }
export function onKey(ev){
  if (!ev || ev.type !== "keydown") return;
  if (capture) { const c = codeOf(ev); if (!c && ev.code !== "Escape") return; const f = capture; capture = null; ev.preventDefault && ev.preventDefault(); ev.stopImmediatePropagation && ev.stopImmediatePropagation(); f(ev.code === "Escape" ? "" : c); return; }
  if (UI.open && (ev.key === "Escape" || ev.code === "Escape")) {
    ev.preventDefault && ev.preventDefault(); ev.stopImmediatePropagation && ev.stopImmediatePropagation();
    const sgb = $(".h123Sug"); if (sgb && sgb.classList && sgb.classList.contains("on")) { sug(false); return; }
    close(); return;
  }
  try { const S = SLg(); if (S && S.input && S.input.capture) return; } catch (e) {}
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const code = codeOf(ev); if (!code || code !== key()) return;
  if (typing(ev) && !/^F\d+$/.test(code)) return;          // a letter key typed into a text box is text
  ev.preventDefault && ev.preventDefault(); ev.stopImmediatePropagation && ev.stopImmediatePropagation();
  if (ev.repeat) return;
  toggle();
}
// F1's browser help (some browsers fire "help" as well as keydown)
function onHelpEvt(e){ if (key() === "F1") { try { e.preventDefault(); } catch (x) {} } }

/* ------------------------------------------------------------------ Settings > Controls row */
function settingsRow(){
  const R = W.slSettingsRows; if (!R || typeof R.add !== "function" || R.__help123) return; R.__help123 = 1;
  R.add("controls", (o) => {
    try {
      const h = o.h, b = h("button", { type: "button", class: "fsBtn fsKey", "data-action": "help123" }, keyLabel());
      const msg = (t) => { b.textContent = t; };
      b.onclick = () => { msg("Press a key\u2026"); b.classList && b.classList.add("primary");
        capture = (c) => { b.classList && b.classList.remove("primary"); const r = rebind(c); msg(keyLabel()); if (/^taken/.test(r)) toast("That key is already used (" + keyLabel(c) + ")."); }; };
      const r = o.row("Open Guidebook", "Click, then press the new key. Esc cancels. On phones, tap the ? button.", b); if (r) r._enter = () => b.click(); return r;
    } catch (e) { err(e); return null; }
  });
}
function toast(text){ try { const c = C(); c && c.bus && c.bus.emit && c.bus.emit("toast", { text, kind: "info" }); } catch (e) {} }

/* ------------------------------------------------------------------ entry buttons */
const Q_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9.2 9.2a2.9 2.9 0 015.6.9c0 2.2-2.8 2.3-2.8 4.4"/><circle cx="12" cy="18" r=".6" fill="currentColor"/></svg>';
function btnTap(fn){ return (e) => { try { e.preventDefault && e.preventDefault(); e.stopPropagation && e.stopPropagation(); } catch (x) {} fn(); }; }
function paintButtons(){
  const d = D(); if (!d || !d.getElementById) return;
  const h = d.getElementById("help123Hud"); if (h) h.title = "Guidebook (" + keyLabel() + ")";
  const m = d.getElementById("btnHelp"); if (m) m.title = "Guidebook (" + keyLabel() + ")";
}
function menuButton(){
  const d = D(); if (!d || !d.getElementById || d.getElementById("btnHelp")) return;
  const mm = d.getElementById("mainMenu"); if (!mm) return;
  const nav2 = mm.querySelector && mm.querySelector(".mm3Nav");
  if (mm.classList && mm.classList.contains("m3") && nav2) {
    const b = d.createElement("button"); b.id = "btnHelp"; b.className = "mm3B help123"; b.type = "button"; b.setAttribute("aria-label", "Guidebook");
    b.innerHTML = '<i class="mm2I wIc h123MmI">' + icon("book", "") + '</i><span class="mm3L">GUIDEBOOK</span><small class="mm3Cont">Help &amp; how to play</small>';
    b.addEventListener("click", btnTap(() => open()));
    const row = d.createElement("div"); row.className = "mm3CatRow h123Row"; row.append(b); nav2.append(row); paintButtons(); return;
  }
  const set = d.getElementById("btnSettings");
  if (set && set.parentNode && !(mm.classList && mm.classList.contains("m3"))) {
    const b = d.createElement("button"); b.id = "btnHelp"; b.className = "btn help123"; b.type = "button"; b.textContent = "Guidebook";
    b.addEventListener("click", btnTap(() => open())); set.parentNode.insertBefore(b, set.nextSibling); paintButtons();
  }
}
function hudButton(){
  const d = D(); if (!d || !d.querySelector) return;
  const hb = d.querySelector("#hud .hudBtns");
  if (hb && !d.getElementById("help123Hud")) {
    const b = d.createElement("button"); b.id = "help123Hud"; b.type = "button"; b.className = "h123Hud"; b.setAttribute("aria-label", "Guidebook"); b.innerHTML = Q_SVG;
    b.addEventListener("click", btnTap(() => toggle()));
    const adm = hb.querySelector(".adHudBtn"); adm ? hb.insertBefore(b, adm) : hb.append(b); paintButtons();
  }
  const tm = d.querySelector("#touch .tmenu");
  if (tm && !d.getElementById("help123Tch")) {
    const b = d.createElement("button"); b.id = "help123Tch"; b.type = "button"; b.className = "tsys h123Tch"; b.setAttribute("aria-label", "Guidebook"); b.innerHTML = Q_SVG;
    const tap = btnTap(() => toggle()); b.addEventListener("click", tap); b.addEventListener("touchend", tap, { passive: false });
    tm.append(b);
  }
}
// small "?" on a few menus: opens the article for what that menu shows
const CTX = [
  [/jutsu|technique/i, "jutsu-equipping"], [/mission|bount/i, "mission-system"], [/summon/i, "summon-system"], [/clan|bloodline/i, "clan-system"], [/injur/i, "injury-system"],
  [/stat|attribute/i, "stats-overview"], [/shop|store|token/i, "shop-overview"], [/inventor|bag|equip/i, "inv"], [/element|nature/i, "element-roll"], [/exam|academy/i, "academy-overview"], [/craft|forge/i, "crafting-overview"], [/map/i, "map-overview"], [/achiev|award|title/i, "achievements"]
];
export function ctxFor(text){ const t = String(text || "").slice(0, 400); for (const [re, id] of CTX) if (re.test(t) && article(id)) return id; return null; }
function qBtn(getId, cls){
  const d = D(), b = d.createElement("button"); b.type = "button"; b.className = "h123Q " + (cls || ""); b.setAttribute("aria-label", "Guidebook"); b.title = "Guidebook"; b.innerHTML = Q_SVG;
  b.addEventListener("click", btnTap(() => { let id = null; try { id = getId(); } catch (e) {} open(id || undefined); })); return b;
}
function qIcons(){
  const d = D(); if (!d || !d.querySelector) return;
  const gm = d.getElementById && d.getElementById("gameMenu");
  if (gm) { const x = gm.querySelector("header .x"); if (x && !gm.querySelector(".h123Q")) x.before(qBtn(() => { const tb = gm.querySelector(".tabBody"); const hd = tb && tb.querySelector("h1,h2,h3,.j118Top,.mb2Title,.stHead,.skHead"); return ctxFor((hd && hd.textContent) || (tb && tb.textContent) || ""); }, "h123QHd")); }
  const sm = d.getElementById && d.getElementById("shopModal");
  if (sm) { const x = sm.querySelector("header .x"); if (x && !sm.querySelector(".h123Q")) x.before(qBtn(() => "shop-overview", "h123QHd")); }
  for (const [sel, id] of [["#p6ov .p1head", "perm-injuries"], [".sm2Pan h2", "summon-system"]]) {
    let el = null; try { el = d.querySelector(sel); } catch (e) {} if (el && !el.querySelector(".h123Q") && article(id)) el.append(qBtn(() => id, "h123QIn"));
  }
}
function css(){
  const d = D(); if (!d || !d.head || !d.querySelector || d.querySelector('link[href^="help123.css"]') || (d.getElementById && d.getElementById("help123Css"))) return;
  const l = d.createElement("link"); l.id = "help123Css"; l.rel = "stylesheet"; l.href = "help123.css?v=up123"; d.head.append(l);
}

/* ------------------------------------------------------------------ boot */
export function tick(){ settingsRow(); menuButton(); hudButton(); qIcons(); }
let timer = null;
export const API = { VERSION, DEFAULT_KEY, stats, open, close, toggle, isOpen, back, search, render, article, articles, cats, related, live, body, key, keyLabel, keyName, codeFor, rebind, onKey, recent, tick, ctxFor, marksOn, BAN, clean, LIVE,
  get view(){ return UI.view; }, get root(){ return UI.root; } };
export function boot(){
  if (W.SLHelp123 && W.SLHelp123.VERSION === VERSION) return W.SLHelp123;
  W.SLHelp123 = API;
  try { W.addEventListener && W.addEventListener("keydown", onKey, true); W.addEventListener && W.addEventListener("help", onHelpEvt, true); } catch (e) {}
  css();
  const run = () => { try { tick(); } catch (e) { err(e); } };
  run();
  if (!W.__slHelp123NoLoop) { try { timer = setInterval(run, 1000); } catch (e) {} try { const d = D(); d && d.addEventListener && d.addEventListener("DOMContentLoaded", run); } catch (e) {} }
  return API;
}
boot();
