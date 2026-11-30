/* up106 - the Legacy window (8 tabs), the world event tracker, announcement banners, animated title reveals,
   player inspection and the villagers' reputation lines. Plain DOM + one injected stylesheet (legacy.css is the same
   text, kept as a file for review). Every tab is a pure HTML builder (tabHtml) so tests can render it headless.
   Palette: deep charcoal / dark navy glass, metallic steel borders, gold accents (the Shinobi Menu's own colours). */
import * as D from "./legacy_data.js";
import * as C from "./legacy_core.js";

const W = typeof window !== "undefined" ? window : globalThis;
let K = null;
export const TABS = [
  ["overview", "Overview", "eye"], ["reputation", "Reputation", "gate"], ["titles", "Titles", "crown"], ["achievements", "Achievements", "star"],
  ["hall", "Hall of Legends", "statue"], ["events", "World Events", "flame"], ["nemesis", "Nemesis Tracker", "brokenblade"], ["history", "Legacy History", "scroll"],
];
export const U = { root: null, open: false, tab: "overview", sub: null, filter: "all", tracker: null, banner: null, reveal: null, revQ: [], revBusy: false, inspect: null, inspectBusy: false, lastRender: 0, dirty: true, trackT: 0, layout: null, hallBusy: false };
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => Math.round(+n || 0).toLocaleString("en-US");
const pct = (a, b) => Math.max(0, Math.min(100, b ? (a / b) * 100 : 0));
function mmss(ms) { ms = Math.max(0, ms | 0); const s = Math.round(ms / 1000), m = Math.floor(s / 60); return m >= 60 ? Math.floor(m / 60) + "h " + (m % 60) + "m" : m + ":" + String(s % 60).padStart(2, "0"); }
function ago(t) { const d = Date.now() - (+t || 0); if (d < 60e3) return "just now"; if (d < 3600e3) return Math.round(d / 60e3) + " min ago"; if (d < 86400e3) return Math.round(d / 3600e3) + " h ago"; return new Date(+t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }

/* ------------------------------------------------------------------ original iconography (24x24 line glyphs) */
const G = {
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10-3a3 3 0 100 6 3 3 0 000-6z", gate: "M3 21V9l9-6 9 6v12M7 21v-7h10v7M3 9h18", crown: "M3 18l2-10 5 5 2-8 2 8 5-5 2 10zM3 21h18", star: "M12 2l2.9 6.6 7.1.6-5.4 4.7 1.7 7.1L12 17.3 5.7 21l1.7-7.1L2 9.2l7.1-.6z",
  statue: "M9 3h6v4H9zM8 7h8l-1 8H9zM6 21l1-6h10l1 6zM4 21h16", flame: "M12 2c1 4 5 6 5 11a5 5 0 01-10 0c0-3 2-4 2-7 1 1 2 2 2 4 1-2 1-5 1-8z", brokenblade: "M3 21l6-6M7 17l3 3M14 4l6 0 0 6-5 5-2-2 3-3-1-1-3 3-2-2z", scroll: "M6 3h11a2 2 0 012 2v14a2 2 0 01-2 2H7a3 3 0 01-3-3V5M8 7h8M8 11h8M8 15h5",
  ghost: "M5 21V10a7 7 0 0114 0v11l-2.5-2-2.5 2-2-2-2 2-2.5-2zM9 10h.01M15 10h.01", blades: "M4 4l10 10M20 4L10 14M7 17l-3 3M17 17l3 3M12 16l2 2M12 16l-2 2", anvil: "M3 7h14l4 3h-6v3a4 4 0 01-4 4v3H8v-3a4 4 0 01-4-4z", wind: "M3 8h11a3 3 0 10-3-3M3 12h16a3 3 0 11-3 3M3 16h8",
  compass: "M12 2a10 10 0 100 20 10 10 0 000-20zm4 6l-2.5 5.5L8 16l2.5-5.5z", ruin: "M3 21h18M5 21V9h3v12M11 21V5h3v16M17 21v-8h3v8M4 9h5M10 5h5", skull: "M12 3a8 8 0 00-5 14v3h10v-3a8 8 0 00-5-14zM9 11h.01M15 11h.01M10 17v3M14 17v3", paw: "M8 9a2 2 0 100-4 2 2 0 000 4zm8 0a2 2 0 100-4 2 2 0 000 4zM5 14a2 2 0 100-4 2 2 0 000 4zm14 0a2 2 0 100-4 2 2 0 000 4zm-7 7c-3 0-5-2-5-4s2-4 5-4 5 2 5 4-2 4-5 4z",
  sword: "M14 3h7v7L9 22l-3-3zM6 15l-3 3 3 3 3-3", scythe: "M4 21L16 5M16 5c3-1 5 0 6 3-4-2-8 0-10 3", dagger: "M12 2l3 9-3 3-3-3zM8 15h8M12 15v7", pulse: "M2 12h5l2-5 4 10 2-5h7",
  leafsage: "M5 19C5 9 11 4 20 4c0 9-5 15-15 15zm0 0l8-8", toad: "M4 15c0-4 4-7 8-7s8 3 8 7-4 5-8 5-8-1-8-5zM8 8a2 2 0 110-4 2 2 0 010 4zm8 0a2 2 0 110-4 2 2 0 010 4z", fang: "M4 4c4 2 12 2 16 0-1 6-3 9-5 10l-1 7-2-6-2 6-1-7c-2-1-4-4-5-10z", globe: "M12 2a10 10 0 100 20 10 10 0 000-20zM2 12h20M12 2c3 3 4 6 4 10s-1 7-4 10c-3-3-4-6-4-10s1-7 4-10z",
  mask: "M3 6c3-1 6-2 9-2s6 1 9 2c0 8-4 14-9 14S3 14 3 6zm5 5l3 1M16 11l-3 1", brokengate: "M3 21V9l5-4M21 21V9l-5-4M7 21v-6l3-2M17 21v-6l-3-1M3 9h4M17 9h4", target: "M12 2a10 10 0 100 20 10 10 0 000-20zm0 5a5 5 0 100 10 5 5 0 000-10zm0 4a1 1 0 100 2 1 1 0 000-2z", dove: "M3 14c4 0 6-3 8-7 1 3 3 4 5 4l5-3-3 6c-2 4-6 6-11 6l-4 2 1-4z",
  leaf: "M4 20C4 10 10 4 20 4c0 10-6 16-16 16zM4 20l9-9", dune: "M2 18c4-4 7-6 10-6s6 2 10 6M2 21h20M6 12c2-2 4-3 6-3", wave: "M2 12c3-3 5-3 7 0s4 3 6 0 4-3 7 0M2 17c3-3 5-3 7 0s4 3 6 0 4-3 7 0", bolt: "M13 2L4 14h7l-1 8 9-12h-7z", rock: "M3 19l4-9 4 3 3-7 7 13z",
  dice: "M4 4h16v16H4zM8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01", crest: "M12 2l8 4v6c0 5-3 8-8 10-5-2-8-5-8-10V6zM12 7v10M8 11h8", banner: "M5 21V3M5 4h12l-3 4 3 4H5", shield: "M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5z", lantern: "M10 2h4M9 5h6l1 3v8l-1 3H9l-1-3V8zM12 19v3M8 12h8",
  map: "M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15", lock: "M6 11h12v10H6zM8 11V8a4 4 0 018 0v3", eye2: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z", x: "M5 5l14 14M19 5L5 19", sun: "M12 7a5 5 0 100 10 5 5 0 000-10zM12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2",
};
export function icon(id, size, color) { const p = G[id] || G.star; return '<svg class="lgi" viewBox="0 0 24 24" width="' + (size || 18) + '" height="' + (size || 18) + '" fill="none" stroke="' + (color || "currentColor") + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + p + '"/></svg>'; }
/* emblem frames: each title shape gets its own outline, filled with the title's two colours */
const SHAPES = {
  shard: "M50 4L80 30 66 96 34 96 20 30z", star8: "M50 2l11 22 24-8-8 24 22 11-22 11 8 24-24-8-11 22-11-22-24 8 8-24L2 50l22-11-8-24 24 8z", shield: "M50 4l40 12v30c0 26-18 42-40 50C28 88 10 72 10 46V16z", ring: "M50 6a44 44 0 110 88 44 44 0 010-88z",
  lotus: "M50 8c10 14 12 26 0 42-12-16-10-28 0-42zM50 50C64 36 80 32 94 36c-4 22-20 36-44 40zM50 50C36 36 20 32 6 36c4 22 20 36 44 40zM18 80h64l-6 14H24z", circle: "M50 8a42 42 0 110 84 42 42 0 010-84z", arch: "M10 96V44a40 40 0 0180 0v52z", hex: "M50 4l40 23v46L50 96 10 73V27z",
  diamond: "M50 2l46 48-46 48L4 50z", crescent: "M60 6a44 44 0 100 88A36 36 0 1160 6z", peak: "M4 92L36 26l14 18 14-36 32 84z", claw: "M14 90C10 50 26 18 56 6c-12 22-12 44 0 60 8-22 20-36 38-40-8 30-24 56-80 64z", mask: "M8 14c14-6 28-8 42-8s28 2 42 8c0 46-18 80-42 80S8 60 8 14z",
};
let gid = 0;
export function emblemSvg(em, size, rarity, locked) {
  em = em || { s: "circle", g: "star", c: ["#5fb4ff", "#10182c"] }; const id = "lgE" + (++gid), R = D.RARITY[rarity] || D.RARITY.rare;
  const c0 = locked ? "#3a4152" : em.c[0], c1 = locked ? "#171b26" : em.c[1];
  const glyph = (G[em.g] || G.star);
  return '<svg class="lge' + (locked ? " lk" : "") + '" viewBox="0 0 100 100" width="' + (size || 56) + '" height="' + (size || 56) + '" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></linearGradient></defs>'
    + '<path d="' + (SHAPES[em.s] || SHAPES.circle) + '" fill="url(#' + id + ')" stroke="' + (locked ? "#4a5163" : R.color) + '" stroke-width="3.2" stroke-linejoin="round"/>'
    + '<g transform="translate(26 26) scale(2)" fill="none" stroke="' + (locked ? "#7d8598" : "#fff6dc") + '" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"><path d="' + glyph + '"/></g>'
    + (locked ? '<g transform="translate(64 64) scale(1.3)" fill="none" stroke="#c7cedc" stroke-width="2"><path d="' + G.lock + '"/></g>' : "") + "</svg>";
}
/* a nemesis portrait: a seeded mask, scars and an aura that grow with the stage */
export function nemPortrait(n, size) {
  const r = C.rng32(((n && n.seed) | 0) >>> 0 || 7), st = (n && n.stage) | 0, hue = Math.floor(r() * 360), id = "lgN" + (++gid);
  const eyeY = 44 + r() * 6, brow = r() * 8 - 4, mouth = r() < 0.5, horns = r() < 0.35 || st >= 4;
  const P = { hunter: "#d9693a", strategist: "#5fb4ff", berserker: "#ff4a4a", assassin: "#9a7bff", guardian: "#7fe0a8" }[n && n.pers] || "#d9693a";
  let s = '<svg class="lgnp" viewBox="0 0 100 100" width="' + (size || 72) + '" height="' + (size || 72) + '" aria-hidden="true"><defs><radialGradient id="' + id + '" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="hsl(' + hue + ',35%,26%)"/><stop offset="1" stop-color="#07090f"/></radialGradient></defs>';
  s += '<rect width="100" height="100" rx="10" fill="url(#' + id + ')"/>';
  if (st >= 4) s += '<circle cx="50" cy="50" r="46" fill="none" stroke="' + P + '" stroke-width="2" opacity="0.7" class="lgaura"/>';
  if (st >= 2) s += '<path d="M14 100c4-30 18-44 36-44s32 14 36 44z" fill="#151a26" stroke="#2c3346"/>';
  s += '<path d="M24 30c8-10 44-10 52 0 4 26-6 44-26 50-20-6-30-24-26-50z" fill="hsl(' + hue + ',12%,' + (st >= 3 ? 78 : 64) + '%)" stroke="#0b0d14" stroke-width="2"/>';
  if (horns) s += '<path d="M28 28L18 10l16 12M72 28l10-18-16 12" fill="none" stroke="#e8e2d0" stroke-width="3" stroke-linecap="round"/>';
  s += '<path d="M33 ' + (eyeY + brow) + 'l12 4M67 ' + (eyeY - brow) + 'l-12 4" stroke="#0b0d14" stroke-width="3" stroke-linecap="round"/>';
  s += '<ellipse cx="40" cy="' + (eyeY + 7) + '" rx="5" ry="2.6" fill="' + P + '"/><ellipse cx="60" cy="' + (eyeY + 7) + '" rx="5" ry="2.6" fill="' + P + '"/>';
  if (st >= 1) s += '<path d="M60 34l6 20" stroke="#7d1f22" stroke-width="2.4" stroke-linecap="round"/>';
  if (st >= 3) s += '<path d="M30 60h40l-6 14H36z" fill="#1c2233" opacity="0.92"/>';
  else s += mouth ? '<path d="M42 66q8 5 16 0" fill="none" stroke="#0b0d14" stroke-width="2.4"/>' : '<path d="M42 68h16" stroke="#0b0d14" stroke-width="2.4"/>';
  return s + "</svg>";
}
/* the Overview's centre piece: the player's figure as a layered silhouette in their chakra colour */
export function figureSvg(p) {
  const col = (p && p.appearance && (p.appearance.chakra || p.appearance.eyes)) || "#5fb4ff";
  return '<svg class="lgfig" viewBox="0 0 160 220" aria-hidden="true"><defs><radialGradient id="lgfg" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="' + esc(col) + '" stop-opacity="0.55"/><stop offset="1" stop-color="' + esc(col) + '" stop-opacity="0"/></radialGradient></defs>'
    + '<ellipse cx="80" cy="110" rx="78" ry="104" fill="url(#lgfg)"/><ellipse cx="80" cy="208" rx="46" ry="8" fill="#000" opacity="0.4"/>'
    + '<path d="M80 22a20 20 0 110 40 20 20 0 010-40z" fill="#1b2236" stroke="#d7a948" stroke-width="1.6"/><path d="M60 36c8-12 32-12 40 0l-3 6H63z" fill="#0e1322"/><path d="M58 38h44" stroke="#c8d3ea" stroke-width="3"/>'
    + '<path d="M50 70c10-6 50-6 60 0l10 52-12 4-6-30-2 54h-14l-6-40-6 40H60l-2-54-6 30-12-4z" fill="#1b2236" stroke="#d7a948" stroke-width="1.6" stroke-linejoin="round"/>'
    + '<path d="M66 70l14 26 14-26" fill="none" stroke="' + esc(col) + '" stroke-width="2"/><path d="M56 112h48" stroke="#7d1f22" stroke-width="4"/></svg>';
}

/* ------------------------------------------------------------------ layout (pure; the tests call it at several sizes) */
export function layoutFor(w, h) {
  w = +w || 1280; h = +h || 720; const phone = w < 640 || h < 420, tablet = !phone && w < 1024;
  return { phone, tablet, cls: phone ? "lg-phone" : tablet ? "lg-tab" : "lg-desk", cols: phone ? 1 : tablet ? 2 : 3, tabsAs: phone ? "scroll" : "rail", panelW: phone ? w : Math.min(1180, Math.round(w * 0.92)), panelH: phone ? h : Math.min(800, Math.round(h * 0.9)) };
}

/* ------------------------------------------------------------------ data helpers */
function prof() { return (K && K.profile()) || null; }
function lg() { const p = prof(); return (p && p.lg) || null; }
function facts() { try { return K.facts() || {}; } catch (e) { return {}; } }
function gameAch() { const a = W.__SL2ach; return Array.isArray(a) ? a : []; }
function earlierInfo(k) { return C.titleInfo(k); }
function bestVillage(rs) { let b = null; for (const [v, t] of Object.entries(rs.vil || {})) if (!b || (t.infamous ? -1 : t.idx) > (b[1].infamous ? -1 : b[1].idx)) b = [v, t]; return b; }

/* ------------------------------------------------------------------ the tabs (pure HTML builders) */
export function tabHtml(tab, st) {
  st = st || {}; const p = st.p || prof() || {}, L = st.lg || (p && p.lg) || C.lgBlank(Date.now()), F = st.facts || facts(), S = st.S || (K && K.S) || {};
  try {
    if (tab === "overview") return overviewHtml(p, L, F, S);
    if (tab === "reputation") return repHtml(p, L, S);
    if (tab === "titles") return titlesHtml(p, L, F, st.filter || U.filter);
    if (tab === "achievements") return achHtml(p, L, F);
    if (tab === "hall") return hallHtml(S, st.sub || U.sub);
    if (tab === "events") return eventsHtml(S);
    if (tab === "nemesis") return nemHtml(L, S);
    if (tab === "history") return historyHtml(p, L, S);
  } catch (e) { return '<div class="lg-empty">This page couldn\'t be drawn. (' + esc(e && e.message) + ")</div>"; }
  return "";
}
function card(title, body, cls, ic) { return '<section class="lg-card ' + (cls || "") + '"><h3>' + (ic ? icon(ic, 16) : "") + esc(title) + "</h3>" + body + "</section>"; }
function bar(cur, need, color, label) { return '<div class="lg-bar" title="' + esc(label || "") + '"><i style="width:' + pct(cur, need).toFixed(1) + "%;background:" + (color || "#5fb4ff") + '"></i><span>' + esc(label != null ? label : fmt(cur) + " / " + fmt(need)) + "</span></div>"; }
function stat(k, v, sub) { return '<div class="lg-stat"><b>' + esc(v) + "</b><span>" + esc(k) + "</span>" + (sub ? "<em>" + esc(sub) + "</em>" : "") + "</div>"; }
function soon(txt) { return '<span class="lg-soon">' + icon("lock", 12) + esc(txt || "coming soon") + "</span>"; }

function overviewHtml(p, L, F, S) {
  const eq = L.eq ? C.titleInfo(L.eq) : null, R = eq ? D.RARITY[eq.rarity] : null, rs = C.repSummary(L.rep), bv = bestVillage(rs);
  const owned = C.ownedTitles(L).length, ach = Object.keys(L.ach || {}).length, gA = gameAch(), gOwn = gA.filter((a) => p.ach && p.ach[a.id]).length;
  const A = (K && K.adapters && K.adapters()) || {}, wm = F.__has && F.__has.weapons ? F : null, pn = F.__has && F.__has.partner ? F : null;
  const lp = S.rec ? S.rec.lp : C.legacyPoints({ s: L.srvS || {}, vt: Object.keys(L.titles || {}), rep: L.rep });
  const rk = (p.rank || "") + (p.level ? " \u00b7 Lv " + p.level : "");
  const tl = (S.rec && S.rec.tl && S.rec.tl.length ? S.rec.tl : L.tl || []).slice(-4).reverse();
  void A;
  return '<div class="lg-ov">'
    + '<div class="lg-ov-side">' + card("Equipped title", eq ? '<div class="lg-eqt" style="--rc:' + R.color + '">' + emblemSvg(eq.emblem, 54, eq.rarity) + "<div><b>" + esc(eq.name) + "</b><span>" + esc(R.name) + (eq.passive ? " \u00b7 " + esc(eq.passive.txt) : " \u00b7 prestige") + "</span></div></div>" : '<p class="lg-mut">No title equipped. Pick one in Titles.</p>', "", "crown")
    + card("Reputation", '<div class="lg-rep-mini">' + (bv ? '<span style="color:' + bv[1].color + '">' + esc(bv[1].name) + "</span> in " + esc(D.VILLAGES[bv[0]].name) : "") + "</div>" + ["combat", "world", "criminal"].map((k) => '<div class="lg-row"><span>' + esc(k[0].toUpperCase() + k.slice(1)) + '</span><b style="color:' + rs[k].color + '">' + esc(rs[k].name) + "</b></div>").join(""), "", "gate")
    + card("Achievements", stat("Legacy", ach + " / " + D.ACHIEVEMENTS.length) + stat("Shinobi", gOwn + " / " + (gA.length || 37)) + stat("Titles", owned), "lg-stats", "star") + "</div>"
    + '<div class="lg-ov-mid"><div class="lg-figwrap">' + figureSvg(p) + (eq ? '<div class="lg-figt" style="color:' + R.color + '">\u00ab ' + esc(eq.name) + " \u00bb</div>" : "") + '<div class="lg-fign">' + esc(p.name || "Shinobi") + "</div><div class=\"lg-figr\">" + esc(rk) + (p.village && D.VILLAGES[p.village] ? " \u00b7 " + esc(D.VILLAGES[p.village].name) : "") + (p.clan ? " \u00b7 " + esc(p.clan) : "") + '</div></div><div class="lg-lp">' + stat("Legacy points", fmt(lp)) + stat("Season", "S" + C.seasonOf(Date.now()).n, fmt((S.rec && S.rec.sp) || 0) + " pts") + "</div></div>"
    + '<div class="lg-ov-side">' + card("Weapon mastery", wm ? '<div class="lg-row"><span>Best</span><b>' + esc(F.wmBestName || "\u2014") + "</b></div>" + '<div class="lg-row"><span>Highest level</span><b>' + fmt(F.wmBest) + "</b></div>" : soon("arrives with Weapon Mastery"), "", "sword")
    + card("Living Weapon partner", pn ? '<div class="lg-row"><span>Partner</span><b>' + esc(F.partnerName || "\u2014") + '</b></div><div class="lg-row"><span>Resonance</span><b>' + fmt(F.resonance) + "</b></div>" : soon("arrives with Living Weapons"), "", "pulse")
    + card("Accomplishments", tl.length ? "<ul class=\"lg-tl mini\">" + tl.map((e) => "<li>" + esc(e.x || e.txt) + "<em>" + esc(ago(e.t)) + "</em></li>").join("") + "</ul>" : '<p class="lg-mut">Your story starts here.</p>', "", "scroll") + "</div></div>";
}
export function reactTxt(re, V) {
  const n = (V && V.short) || "The village";
  if (re.refuse) return n + " shops refuse you and guards call your name." + (re.bounty ? " There is a bounty on you." : "");
  if (re.legend) return n + " children tell stories about you. Doors open everywhere.";
  if (re.invite) return n + "'s council sends you invitations and its hardest contracts.";
  if (re.exclusive) return "Villagers greet you by name; exclusive contracts are open.";
  if (re.priceMod < 0) return "Merchants know your face.";
  return "Nobody here knows your name yet.";
}
function repHtml(p, L, S) {
  const rs = C.repSummary(L.rep), aft = (S.world && S.world.aftermath) || {};
  const tierBar = (t, raw) => { const nx = t.next || t.min; return '<div class="lg-tier' + (t.infamous ? " inf" : "") + '"><b style="color:' + (t.infamous ? D.INFAMOUS.color : t.color) + '">' + esc(t.infamous ? D.INFAMOUS.name : t.name) + "</b>" + bar(raw, t.next || Math.max(raw, 1), t.infamous ? D.INFAMOUS.color : t.color, t.next ? fmt(raw) + " / " + fmt(nx) : fmt(raw) + " \u00b7 max") + (t.i > 0 ? '<span class="lg-inf">Notoriety ' + fmt(t.i) + "</span>" : "") + "</div>"; };
  const vil = Object.entries(D.VILLAGES).map(([v, V]) => { const t = rs.vil[v]; const re = C.repReaction(L.rep, v, { aftermathUntil: aft[v] }); const ct = C.contractsFor(L.rep, v) || []; re.txt = reactTxt(re, V);
    return '<div class="lg-vrep"><div class="lg-vh">' + icon(V.icon || "gate", 18) + "<b>" + esc(V.name) + "</b>" + (aft[v] ? '<span class="lg-tag warn">rebuilding</span>' : "") + "</div>" + tierBar(t, t.f) + '<p class="lg-mut">' + esc(re.txt || "") + (re.priceMod ? " Prices " + (re.priceMod > 0 ? "+" : "") + Math.round(re.priceMod * 100) + "%." : "") + (re.refuse ? " Shops refuse you." : "") + (re.hunters ? " Hunter squads track you." : "") + "</p>" + (ct.length ? '<div class="lg-ct">' + ct.map((c) => '<span class="lg-tag">' + esc(c.name) + "</span>").join("") + "</div>" : "") + "</div>"; }).join("");
  const fac = Object.entries(D.FACTIONS).map(([f, F]) => '<div class="lg-vrep">' + '<div class="lg-vh">' + icon(F.icon || "banner", 18) + "<b>" + esc(F.name) + '</b></div><p class="lg-mut">' + esc(F.desc || "") + "</p>" + tierBar(rs.fac[f], rs.fac[f].f) + "</div>").join("");
  const glob = ["combat", "world", "criminal"].map((k) => { const c = D.REP_CATS.find((x) => x.id === k); return '<div class="lg-vrep"><div class="lg-vh">' + icon(c.icon, 18) + "<b>" + esc(c.name) + '</b></div><p class="lg-mut">' + esc(c.desc) + "</p>" + tierBar(rs[k], rs[k].f) + "</div>"; }).join("");
  const clan = rs.clan ? '<div class="lg-vrep"><div class="lg-vh">' + icon("crest", 18) + "<b>" + esc(p.clan || "Your clan") + "</b></div>" + tierBar(rs.clan, rs.clan.f) + "</div>" : '<div class="lg-vrep"><div class="lg-vh">' + icon("crest", 18) + '<b>Clan</b></div><p class="lg-mut">Join or found a clan to earn its standing.</p></div>';
  return '<p class="lg-lead">Six kinds of standing, each tracked on its own. Villagers, guards and merchants react to what you have done: greetings and prices, exclusive contracts, refusals, and bounty hunters when you are notorious.</p>'
    + '<h4 class="lg-h">' + icon("gate", 16) + "Villages</h4><div class=\"lg-grid\">" + vil + "</div>"
    + '<h4 class="lg-h">' + icon("crest", 16) + "Clan</h4><div class=\"lg-grid\">" + clan + "</div>"
    + '<h4 class="lg-h">' + icon("banner", 16) + "Factions</h4><div class=\"lg-grid\">" + fac + "</div>"
    + '<h4 class="lg-h">' + icon("blades", 16) + "Combat, World and Criminal</h4><div class=\"lg-grid\">" + glob + "</div>"
    + '<p class="lg-mut small">Tiers: ' + D.TIERS.map((t) => '<b style="color:' + t.color + '">' + esc(t.name) + "</b> " + fmt(t.min)).join(" \u00b7 ") + ' \u00b7 <b style="color:' + D.INFAMOUS.color + '">Infamous</b> when notoriety outweighs your deeds.</p>';
}
export function titleRows(L, F) {
  const rows = D.TITLES.map((t) => { const ck = C.titleCheck(t, F); return { key: t.id, t: C.titleInfo(t.id), owned: !!(L.titles || {})[t.id], ck, cat: t.cat }; });
  for (const k of Object.keys(L.titles || {})) if (k.startsWith("e:")) { const t = earlierInfo(k); if (t) rows.push({ key: k, t, owned: true, ck: { ok: true, prog: [], locked: null }, cat: "legacy" }); }
  return rows;
}
function titlesHtml(p, L, F, filter) {
  const rows = titleRows(L, F), cats = [["all", "All"], ["owned", "Earned"]].concat(D.TITLE_CATS);
  const list = rows.filter((r) => filter === "all" || (filter === "owned" ? r.owned : r.cat === filter)).sort((a, b) => (b.owned - a.owned) || ((D.RARITY[b.t.rarity] || {}).order - (D.RARITY[a.t.rarity] || {}).order));
  const ownedN = rows.filter((r) => r.owned).length;
  return '<div class="lg-filter">' + cats.map(([id, n]) => '<button data-act="filter" data-v="' + id + '" class="' + (filter === id ? "on" : "") + '">' + esc(n) + "</button>").join("") + "</div>"
    + (K && K.S && K.S.legendOpen ? '<p class="lg-mut">The Hidden One and the Legend prestige bonus live on: <button class="lg-btn ghost" data-act="legend">Open the Legend trials</button></p>' : "")
    + '<p class="lg-lead">' + ownedN + " earned \u00b7 titles are earned, never sold. Equip one to show it above your head, on your profile and in the Hall. " + (L.eq ? '<button class="lg-btn ghost" data-act="equip" data-v="">Remove title</button>' : "") + "</p>"
    + '<div class="lg-grid tiles">' + list.map((r) => { const t = r.t, R = D.RARITY[t.rarity] || D.RARITY.rare, eq = L.eq === r.key, lockSoon = r.ck.locked === "soon";
      return '<div class="lg-title' + (r.owned ? " own" : "") + (eq ? " eq" : "") + '" style="--rc:' + R.color + '">' + emblemSvg(t.emblem, 58, t.rarity, !r.owned) + '<div class="lg-tb"><b>' + esc(t.name) + '</b><span class="lg-rar">' + esc(R.name) + (t.cosmetic ? " \u00b7 prestige" : "") + "</span><p>" + esc(t.desc) + "</p>"
        + (t.passive ? '<p class="lg-pas">' + icon("sun", 12) + esc(t.passive.txt) + "</p>" : "")
        + (r.owned ? (eq ? '<span class="lg-tag gold">Equipped</span>' : '<button class="lg-btn" data-act="equip" data-v="' + esc(r.key) + '">Equip</button>') : lockSoon ? soon() : r.ck.prog.map(([c, n], i) => bar(c, n, R.color, (t.reqTxt && t.reqTxt[i]) || fmt(c) + " / " + fmt(n))).join(""))
        + "</div></div>"; }).join("") + "</div>";
}
function achHtml(p, L, F) {
  const art = { bronze: "#c58b55", silver: "#c8d3ea", gold: "#ffd36a", legend: "#ff9f3a" };
  const cats = D.ACH_CATS.map(([id, name, ic]) => { const list = D.ACHIEVEMENTS.filter((a) => a.cat === id); if (!list.length) return "";
    return '<h4 class="lg-h">' + icon(ic, 16) + esc(name) + "</h4><div class=\"lg-grid tiles\">" + list.map((a) => { const got = (L.ach || {})[a.id], ck = C.achCheck(a, F), col = art[a.art] || "#c8d3ea";
      return '<div class="lg-ach' + (got ? " own" : "") + '" style="--ac:' + col + '"><div class="lg-medal">' + icon(ic, 26, got ? col : "#4a5163") + "</div><div><b>" + esc(a.name) + "</b><p>" + esc(a.desc) + "</p>" + (got ? '<span class="lg-tag gold">' + esc(ago(got)) + "</span>" : bar(ck.cur, ck.need, col)) + "</div></div>"; }).join("") + "</div>"; }).join("");
  const gA = gameAch(); const ga = gA.length ? '<h4 class="lg-h">' + icon("star", 16) + "Shinobi achievements (" + gA.filter((a) => p.ach && p.ach[a.id]).length + " / " + gA.length + ")</h4><div class=\"lg-grid tiles\">" + gA.map((a) => { const got = p.ach && p.ach[a.id];
    return '<div class="lg-ach' + (got ? " own" : "") + '" style="--ac:#5fb4ff"><div class="lg-medal">' + icon("star", 26, got ? "#5fb4ff" : "#4a5163") + "</div><div><b>" + esc(a.name) + "</b><p>" + esc(a.desc || "") + "</p>" + (a.reward && a.reward.title ? '<span class="lg-tag">Title: ' + esc(a.reward.title) + "</span>" : "") + (got ? '<span class="lg-tag gold">' + esc(ago(got)) + "</span>" : "") + "</div></div>"; }).join("") + "</div>" : "";
  return '<p class="lg-lead">Your Legacy achievements sit beside every achievement you already earned. Nothing was reset.</p>' + cats + ga;
}
function hallHtml(S, sub) {
  const H = S.hall || null, rec = S.rec || {};
  if (!H) return '<div class="lg-empty">' + icon("statue", 40) + "<p>The Hall's records are on the way. Visit the Hall of Legends east of the Leaf (" + D.HALL.region + ") to walk its halls.</p><button class=\"lg-btn\" data-act=\"hall\">Load the records</button></div>";
  const B = H.boards || {}, cats = D.HALL_CATS.map((c) => { const L = (B[c.id] || []).slice(0, 10); const locked = c.dep && !(facts().__has || {})[c.dep];
    return card(c.name, '<p class="lg-mut">' + esc(c.desc) + "</p>" + (locked ? soon("arrives with Weapon Mastery") : L.length ? "<ol class=\"lg-lb\">" + L.map((e) => "<li>" + (e.pid ? '<a data-act="inspect" data-pid="' + esc(e.pid) + '">' + esc(e.n) + "</a>" : esc(e.n)) + (e.t ? ' <em>\u00ab' + esc(e.t) + "\u00bb</em>" : "") + "<b>" + fmt(e.v) + "</b></li>").join("") + "</ol>" : '<p class="lg-mut">No legends yet.</p>'), sub === c.id ? "hl" : "", "statue"); }).join("");
  const sts = (H.statues || []).map((s) => '<div class="lg-statue" style="--rc:' + ((D.RARITY[s.r] || D.RARITY.legendary).color) + '">' + icon("statue", 34, "#d7a948") + "<b>" + esc(s.n) + "</b><em>" + esc(s.t || "") + "</em><p>" + esc(s.deed || "") + "</p><span>" + esc(s.at ? new Date(s.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "") + '</span><a data-act="inspect" data-pid="' + esc(s.pid) + '">Inspect</a></div>').join("");
  const hist = (H.hist || []).map((h) => '<li><b>Season ' + h.n + "</b>" + Object.entries(h.champs || {}).map(([c, L]) => '<span>' + esc((D.HALL_CATS.find((x) => x.id === c) || { name: c }).name) + ": " + esc((L && L.n) || "\u2014") + "</span>").join("") + "</li>").join("");
  const R = D.STATUE_RULES, me = rec.statue || {};
  return '<p class="lg-lead">The Hall of Legends stands in the ' + esc(D.HALL.region) + ', east of the Leaf between the Lakeside and North Roads. Its boards update as legends are made; its statues are for the very few.</p>'
    + '<div class="lg-grid">' + cats + "</div>"
    + '<h4 class="lg-h">' + icon("statue", 16) + "Statues (" + (H.statues || []).length + " / " + D.HALL.statues + ")</h4><div class=\"lg-grid tiles\">" + (sts || '<p class="lg-mut">No statue has been raised yet.</p>') + "</div>"
    + card("The Statue Oath", "<ul class=\"lg-rules\"><li>" + fmt(R.minLegacy) + " Legacy points</li><li>" + R.legendaryTitles + " legendary or mythic titles</li><li>Legendary standing (" + fmt(R.rep) + "+) in a village or faction</li><li>A world-class deed: a legendary beast, a Legendary Nemesis ended, or a last stand in an invasion</li><li>" + R.minDaysPlayed + "+ days of history, no sanctions</li></ul><p class=\"" + (me.ok ? "lg-ok" : "lg-mut") + "\">" + (me.has ? "Your statue stands in the Hall." : me.ok ? "You qualify. Your statue will be raised at the next Hall update." : "You: " + esc(me.why || "not yet")) + "</p>", "", "lock")
    + '<h4 class="lg-h">' + icon("scroll", 16) + "Seasons of Legend</h4>" + (hist ? '<ul class="lg-hist">' + hist + "</ul>" : '<p class="lg-mut">The first season is still being written.</p>');
}
function eventsHtml(S) {
  const w = S.world; if (!w) return '<div class="lg-empty">' + icon("flame", 40) + "<p>Listening for news from the world\u2026</p></div>";
  const now = Date.now(), live = (w.live || []).filter((e) => !e.res);
  const ev = live.map((e) => { const T = D.EVENT_TYPES[e.type] || {}, St = T.stages ? T.stages.length : 1, left = Math.max(0, e.stEnd - now);
    return '<div class="lg-ev ' + esc(T.tier) + '"><div class="lg-evh">' + icon(T.icon || "flame", 22) + "<div><b>" + esc(e.name) + "</b><span>" + esc(e.region || "") + (e.vil && D.VILLAGES[e.vil] ? " \u00b7 " + esc(D.VILLAGES[e.vil].name) : "") + '</span></div><span class="lg-tag ' + (T.tier === "major" ? "warn" : "") + '">' + esc(T.tier === "major" ? "Major" : "Minor") + "</span></div>"
      + '<div class="lg-stages">' + (T.stages || []).map((s, i) => '<i class="' + (i < e.st ? "done" : i === e.st ? "cur" : "") + '" title="' + esc(s.name) + '"></i>').join("") + "</div>"
      + "<p><b>" + esc(e.stageName) + "</b> \u00b7 " + esc(e.stageTxt || "") + "</p>" + (e.need ? bar(e.have, e.need, T.tier === "major" ? "#ff7a5a" : "#5fb4ff") : "")
      + (e.pts ? '<div class="lg-pts">' + e.pts.map((p) => '<span class="lg-tag">' + esc(p.name || p.id) + " " + Math.round(p.hp) + "%</span>").join("") + "</div>" : "")
      + '<div class="lg-row"><span>Time left</span><b>' + mmss(left) + '</b></div><div class="lg-row"><span>Difficulty</span><b>' + esc(e.diff || T.diff || "") + '</b></div><div class="lg-row"><span>Who can join</span><b>' + esc(e.req || T.reqTxt || "Anyone nearby") + '</b></div><div class="lg-row"><span>Rewards</span><b>' + esc(e.rewards || T.rewardTxt || "") + "</b></div>"
      + '<div class="lg-row"><span>Shinobi taking part</span><b>' + fmt(e.n) + "</b></div>" + (e.me ? '<div class="lg-row"><span>You</span><b>' + fmt(e.me.k) + " defeated \u00b7 " + fmt(e.me.d) + " damage</b></div>" : "")
      + '<button class="lg-btn" data-act="track" data-v="' + esc(e.id) + '">' + (U.track === e.id ? "Tracking" : "Track on HUD") + '</button> <button class="lg-btn ghost" data-act="map" data-v="' + esc(e.id) + '">' + icon("map", 13) + "Show on map</button></div>"; }).join("");
  const hist = (w.hist || []).slice(0, 10).map((h) => "<li><b>" + esc((D.EVENT_TYPES[h.type] || {}).name || h.type) + "</b> \u00b7 " + esc(h.region || "") + " \u00b7 " + (h.res === "won" ? '<span class="lg-ok">won</span>' : '<span class="lg-bad">' + esc(h.res || "ended") + "</span>") + " <em>" + esc(ago(h.end || h.t)) + "</em></li>").join("");
  return '<p class="lg-lead">Events happen in the world without a quest: walk in to take part. Major events are rare, at most one at a time; the whole server shares their progress.</p>'
    + (ev ? '<div class="lg-grid">' + ev + "</div>" : '<div class="lg-empty">' + icon("sun", 34) + "<p>The world is quiet for now. " + (w.next && w.next.major ? "Scouts expect trouble " + (w.next.major - now < 3600e3 ? "within the hour." : "in the next few hours.") : "") + "</p></div>")
    + '<h4 class="lg-h">' + icon("scroll", 16) + "Recent events</h4>" + (hist ? '<ul class="lg-hist">' + hist + "</ul>" : '<p class="lg-mut">No events yet this cycle.</p>');
}
function nemHtml(L, S) {
  const list = (S.rec && S.rec.nem) || L.nem || [];
  const act = list.filter((n) => n.state === "active"), done = list.filter((n) => n.state !== "active");
  const one = (n) => { const P = D.PERSONALITIES[n.pers] || {}, loc = n.loc || {};
    const where = loc.kind === "lair" ? "Lair found: " + esc(loc.region) + ". The way is marked on your map." : loc.kind === "search" ? "Search area in " + esc(loc.region) + ", within about " + fmt(loc.r) + " m. Find more clues to narrow it." : "Only rumours so far. Talk to villagers, win events and fight its allies to find clues.";
    return '<div class="lg-nem s' + (n.stage | 0) + '">' + nemPortrait(n, 86) + '<div class="lg-nb"><b>' + esc(n.name) + " " + esc(n.epi) + "</b><span>" + esc(P.name || n.persName || "") + " \u00b7 " + esc(n.stageName || (D.NEM_STAGES[n.stage | 0] || {}).name) + "</span>"
      + '<div class="lg-threat">' + [0, 1, 2, 3, 4].map((i) => '<i class="' + (i <= (n.stage | 0) ? "on" : "") + '"></i>').join("") + "<em>Threat " + fmt(n.threat) + "</em></div>"
      + '<p class="lg-mut">' + esc(P.desc || "") + "</p><div class=\"lg-row\"><span>Record</span><b>" + (n.w | 0) + " won \u00b7 " + (n.l | 0) + " lost \u00b7 " + (n.esc | 0) + " escaped</b></div>"
      + (n.state === "active" ? '<div class="lg-row"><span>Clues</span><b>' + (n.clues | 0) + " / " + (n.cluesNeed || D.CLUE.lairAt) + "</b></div><p>" + icon("map", 13) + where + "</p>" + (loc.kind === "lair" ? '<p class="lg-ok">Revenge mission: travel to the lair and challenge ' + esc(n.name) + ".</p>" : "") : '<p class="lg-mut">' + esc(n.state === "ended" ? "Defeated for good." : n.state === "truce" ? "A truce holds." : "Gone.") + "</p>")
      + (n.story ? '<div class="lg-story"><b>' + esc(n.story.name) + "</b><ol>" + n.story.steps.map((s, i) => '<li class="' + (i < n.story.step ? "done" : i === n.story.step ? "cur" : "") + '">' + esc(s) + "</li>").join("") + "</ol></div>" : "")
      + ((n.enc || []).length ? '<details><summary>Encounter history</summary><ul class="lg-hist">' + n.enc.slice().reverse().map((e) => "<li>" + esc(e.won ? "You won" : e.esc ? "You escaped" : "It won") + " \u00b7 " + esc(e.where || "") + " <em>" + esc(ago(e.t)) + "</em>" + (e.note ? " \u00b7 " + esc(e.note) : "") + "</li>").join("") + "</ul></details>" : "") + "</div></div>"; };
  return '<p class="lg-lead">A nemesis remembers you: every fight, who won, where, and how you fight. It grows through five stages and learns to counter your habits, but it is matched to the content around you, never to your raw power. At most ' + D.NEM_CAPS.active + " at once.</p>"
    + (act.length ? '<div class="lg-grid">' + act.map(one).join("") + "</div>" : '<div class="lg-empty">' + icon("brokenblade", 40) + "<p>No one hunts you yet. Lose to a strong foe, escape a deadly fight, or anger a faction, and someone may start to remember your name.</p></div>")
    + (done.length ? '<h4 class="lg-h">' + icon("scroll", 16) + "Ended rivalries</h4><div class=\"lg-grid\">" + done.map(one).join("") + "</div>" : "");
}
function historyHtml(p, L, S) {
  const tl = (S.rec && S.rec.tl && S.rec.tl.length ? S.rec.tl : L.tl || []).slice().reverse(), pv = { ...D.PRIVACY_DEFAULT, ...(L.priv || {}) };
  const tg = (k, n, d) => '<label class="lg-tg"><input type="checkbox" data-act="priv" data-v="' + k + '"' + (pv[k] ? " checked" : "") + "/><span>" + esc(n) + "</span><em>" + esc(d) + "</em></label>";
  const near = nearbyPlayers();
  return '<div class="lg-hgrid"><div>' + card("Legacy History", tl.length ? '<ul class="lg-tl">' + tl.slice(0, 60).map((e) => '<li class="' + esc(e.k || "") + '">' + icon({ title: "crown", ach: "star", event: "flame", nemesis: "brokenblade", beast: "fang", deed: "statue", hall: "statue", rep: "gate" }[e.k] || "scroll", 14) + "<span>" + esc(e.x || e.txt) + "</span><em>" + esc(ago(e.t)) + "</em></li>").join("") + "</ul>" : '<p class="lg-mut">Your history starts with your next deed.</p>', "", "scroll") + "</div><div>"
    + card("Privacy", '<p class="lg-mut">Your public profile only ever shows game information: never your email or account details.</p>' + tg("pub", "Public profile", "Others can inspect you") + tg("rep", "Show reputation", "Your standings") + tg("nem", "Show nemesis history", "Ended rivalries only") + tg("timeline", "Show timeline", "Your last major deeds") + tg("hall", "Appear in the Hall", "Leaderboards and statues"), "", "lock")
    + card("Inspect a shinobi", near.length ? '<ul class="lg-near">' + near.map((r) => '<li><span>' + esc(r.name) + (r.lt ? ' <em style="color:' + ((D.RARITY[r.lt.r] || D.RARITY.rare).color) + '">\u00ab' + esc(r.lt.n) + "\u00bb</em>" : "") + '</span><a data-act="inspect" data-v="' + esc(r.id) + '">Inspect</a></li>').join("") + "</ul>" : '<p class="lg-mut">No other shinobi nearby. Statues and Hall boards can be inspected too.</p>', "", "eye") + "</div></div>";
}
function nearbyPlayers() { try { const g = K.game(), m = g && g.mp, pl = g && g.player; if (!m || !m.remotes) return []; return [...m.remotes.values()].map((r) => ({ id: (r.s && r.s.id) || r.id, name: (r.s && r.s.name) || "Shinobi", lt: r.s && r.s.lt, d: pl && r.pos ? Math.hypot(r.pos.x - pl.pos.x, r.pos.z - pl.pos.z) : 0 })).filter((r) => r.id).sort((a, b) => a.d - b.d).slice(0, 12); } catch (e) { return []; } }
export function inspectHtml(pp) {
  if (!pp) return ""; const lt = pp.lt, R = lt ? D.RARITY[lt.r] || D.RARITY.rare : null;
  if (pp.priv) return '<div class="lg-insp"><h2>' + esc(pp.n) + "</h2><p>" + esc(pp.rank) + " \u00b7 Lv " + fmt(pp.lvl) + "</p>" + (lt ? '<p style="color:' + R.color + '">\u00ab ' + esc(lt.n) + " \u00bb</p>" : "") + '<p class="lg-mut">This shinobi keeps their legacy private.</p></div>';
  return '<div class="lg-insp"><h2>' + esc(pp.n) + "</h2><p>" + esc(pp.rank) + " \u00b7 Lv " + fmt(pp.lvl) + (pp.vil && D.VILLAGES[pp.vil] ? " \u00b7 " + esc(D.VILLAGES[pp.vil].name) : "") + (pp.clan ? " \u00b7 " + esc(pp.clan) : "") + "</p>" + (lt ? '<p class="lg-it" style="color:' + R.color + '">\u00ab ' + esc(lt.n) + " \u00bb</p>" : "")
    + '<div class="lg-stats">' + stat("Legacy points", fmt(pp.legacy)) + stat("Achievements", fmt(pp.ach)) + stat("Boss victories", fmt(pp.bosses)) + stat("Beasts", fmt(pp.s && pp.s.beasts)) + stat("Nemeses beaten", fmt(pp.s && pp.s.nemWins)) + stat("Invasions won", fmt(pp.s && pp.s.invWon)) + "</div>"
    + (pp.wm ? '<div class="lg-row"><span>Weapon mastery</span><b>' + esc(pp.wm.name) + " " + fmt(pp.wm.lv) + "</b></div>" : "") + (pp.partner ? '<div class="lg-row"><span>Living Weapon</span><b>' + esc(pp.partner.name) + " \u00b7 resonance " + fmt(pp.partner.res) + "</b></div>" : "")
    + (pp.rep ? '<div class="lg-row"><span>Reputation</span><b>' + esc(Object.entries(pp.rep.vil || {}).filter(([, t]) => t !== "Unknown").map(([v, t]) => (D.VILLAGES[v] ? D.VILLAGES[v].short : v) + " " + t).join(", ") || "Unknown") + "</b></div>" : "")
    + (pp.titles && pp.titles.length ? '<div class="lg-ct">' + pp.titles.slice(0, 16).map((t) => '<span class="lg-tag" style="border-color:' + ((D.RARITY[t.r] || D.RARITY.rare).color) + '">' + esc(t.n) + "</span>").join("") + "</div>" : "")
    + (pp.tl && pp.tl.length ? '<ul class="lg-tl mini">' + pp.tl.slice(-6).reverse().map((e) => "<li>" + esc(e.x || e.txt) + "</li>").join("") + "</ul>" : "") + "</div>";
}

/* ------------------------------------------------------------------ the window */
export const CSS = `
.lg-root{position:fixed;inset:0;z-index:4200;display:none;align-items:center;justify-content:center;background:rgba(3,6,14,.62);backdrop-filter:blur(3px);font:14px/1.42 system-ui,-apple-system,"Segoe UI",sans-serif;color:#d6def0}
.lg-root.open{display:flex;animation:lgIn .22s ease-out}
@keyframes lgIn{from{opacity:0}to{opacity:1}}
.lg-win{position:relative;display:flex;flex-direction:column;width:min(1180px,92vw);height:min(800px,90vh);background:linear-gradient(160deg,rgba(17,23,40,.97),rgba(9,12,22,.98));border:1px solid #3c4a6a;box-shadow:0 0 0 1px rgba(215,169,72,.22) inset,0 18px 60px rgba(0,0,0,.6),0 0 24px rgba(95,180,255,.12);clip-path:polygon(18px 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%,0 18px)}
.lg-top{display:flex;align-items:center;gap:12px;padding:12px 18px;border-bottom:1px solid #2a3552;background:linear-gradient(90deg,rgba(215,169,72,.12),transparent 40%)}
.lg-top h1{margin:0;font:600 19px/1 Georgia,serif;letter-spacing:.08em;color:#f3d58a;text-transform:uppercase}
.lg-top .lg-x{margin-left:auto;background:none;border:1px solid #3c4a6a;color:#c8d3ea;width:34px;height:34px;cursor:pointer}
.lg-body{display:flex;flex:1;min-height:0}
.lg-tabs{display:flex;flex-direction:column;gap:4px;padding:12px 8px;width:196px;border-right:1px solid #222c45;background:rgba(6,9,18,.5)}
.lg-tabs button{display:flex;align-items:center;gap:10px;padding:10px 12px;background:transparent;border:1px solid transparent;color:#9fb0d0;text-align:left;cursor:pointer;font:inherit;transition:all .16s}
.lg-tabs button:hover{color:#fff;border-color:#2f3b5a}
.lg-tabs button.on{color:#ffe7a8;border-color:#7a6230;background:linear-gradient(90deg,rgba(215,169,72,.16),transparent);box-shadow:inset 3px 0 0 #d7a948}
.lg-page{flex:1;overflow:auto;padding:18px 22px;animation:lgPg .25s ease-out}
@keyframes lgPg{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.lg-lead{color:#aebbd6;margin:0 0 14px}.lg-mut{color:#7f8aa3;margin:6px 0}.lg-mut.small{font-size:12px}.lg-ok{color:#7fe0a8}.lg-bad{color:#ff7a7a}
.lg-h{display:flex;align-items:center;gap:8px;margin:18px 0 8px;font:600 14px Georgia,serif;letter-spacing:.06em;color:#f3d58a;text-transform:uppercase}
.lg-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.lg-grid.tiles{grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
.lg-card,.lg-vrep,.lg-ev,.lg-nem,.lg-title,.lg-ach,.lg-statue{background:linear-gradient(170deg,rgba(26,33,54,.88),rgba(13,17,30,.92));border:1px solid #2c3754;padding:12px 14px;position:relative}
.lg-card h3{display:flex;align-items:center;gap:8px;margin:0 0 8px;font:600 12px system-ui;letter-spacing:.12em;text-transform:uppercase;color:#c9a04a}
.lg-card.hl{border-color:#d7a948}
.lg-row{display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-bottom:1px dashed rgba(60,74,106,.45)}.lg-row b{color:#e7ecf8;text-align:right}
.lg-bar{position:relative;height:18px;margin:6px 0;background:#0b0f1a;border:1px solid #2c3754;overflow:hidden}.lg-bar i{position:absolute;inset:0 auto 0 0;opacity:.85;transition:width .5s}.lg-bar span{position:relative;display:block;padding:0 6px;font-size:11px;line-height:18px;color:#fff;text-shadow:0 1px 2px #000}
.lg-stat{display:inline-flex;flex-direction:column;min-width:84px;margin:4px 8px 4px 0}.lg-stat b{font:600 20px Georgia,serif;color:#ffe7a8}.lg-stat span{font-size:11px;color:#8d9ab6;text-transform:uppercase;letter-spacing:.08em}.lg-stat em{font-size:11px;color:#6f7b96;font-style:normal}
.lg-tag{display:inline-block;margin:2px 4px 2px 0;padding:1px 8px;border:1px solid #3c4a6a;font-size:11px;color:#c8d3ea}.lg-tag.gold{border-color:#d7a948;color:#ffe7a8}.lg-tag.warn{border-color:#ff7a5a;color:#ffb49a}
.lg-btn{margin-top:6px;padding:6px 14px;background:linear-gradient(#2a4a86,#1b2f58);border:1px solid #5fb4ff;color:#fff;cursor:pointer;font:inherit;font-size:13px}.lg-btn.ghost{background:transparent;border-color:#3c4a6a;color:#c8d3ea}
.lg-soon{display:inline-flex;align-items:center;gap:6px;color:#8d9ab6;font-size:12px;border:1px dashed #3c4a6a;padding:2px 8px}
.lg-ov{display:grid;grid-template-columns:1fr 1.2fr 1fr;gap:14px}.lg-ov-side{display:flex;flex-direction:column;gap:12px}
.lg-ov-mid{display:flex;flex-direction:column;align-items:center;justify-content:center}.lg-figwrap{text-align:center}.lg-fig{width:min(240px,60vw)}.lg-fig,.lgfig{width:min(220px,58vw);height:auto;filter:drop-shadow(0 0 18px rgba(95,180,255,.25))}
.lg-figt{font:italic 600 18px Georgia,serif;margin-top:6px;text-shadow:0 0 12px currentColor}.lg-fign{font:600 24px Georgia,serif;color:#fff}.lg-figr{color:#8d9ab6}.lg-lp{margin-top:10px;text-align:center}
.lg-eqt{display:flex;gap:10px;align-items:center}.lg-eqt b{display:block;color:var(--rc);font-size:15px}.lg-eqt span{font-size:12px;color:#9fb0d0}
.lg-tier b{font-size:14px}.lg-tier.inf{box-shadow:inset 0 0 0 1px rgba(255,74,90,.35)}.lg-inf{font-size:11px;color:#ff8a96}
.lg-vh{display:flex;align-items:center;gap:8px;margin-bottom:4px}.lg-vh b{color:#e7ecf8}
.lg-filter{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}.lg-filter button{background:transparent;border:1px solid #2c3754;color:#9fb0d0;padding:4px 10px;cursor:pointer;font:inherit;font-size:12px}.lg-filter button.on{border-color:#d7a948;color:#ffe7a8}
.lg-title{display:flex;gap:12px}.lg-title.own{border-color:color-mix(in srgb,var(--rc) 55%,#2c3754)}.lg-title.eq{box-shadow:0 0 0 1px var(--rc),0 0 18px color-mix(in srgb,var(--rc) 35%,transparent)}
.lg-tb b{display:block;color:#f2f5fc}.lg-title.own .lg-tb b{color:var(--rc)}.lg-rar{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--rc)}.lg-tb p{margin:4px 0;font-size:12px;color:#9fb0d0}.lg-pas{display:flex;gap:6px;align-items:center;color:#ffe7a8!important}
.lge.lk{opacity:.75}.lg-ach{display:flex;gap:10px}.lg-ach b{color:#e7ecf8}.lg-ach.own b{color:var(--ac)}.lg-ach p{margin:3px 0;font-size:12px;color:#8d9ab6}.lg-medal{flex:none;width:46px;height:46px;display:flex;align-items:center;justify-content:center;border:1px solid #2c3754;border-radius:50%;background:radial-gradient(#1b2236,#0b0f1a)}.lg-ach.own .lg-medal{border-color:var(--ac);box-shadow:0 0 12px color-mix(in srgb,var(--ac) 40%,transparent)}
.lg-lb{margin:0;padding-left:20px}.lg-lb li{display:flex;gap:6px;padding:2px 0}.lg-lb li b{margin-left:auto;color:#ffe7a8}.lg-lb em{color:#9fb0d0;font-size:12px}
.lg-statue{text-align:center;border-color:color-mix(in srgb,var(--rc) 50%,#2c3754)}.lg-statue b{display:block;color:#fff;font:600 16px Georgia,serif}.lg-statue em{display:block;color:var(--rc)}.lg-statue p{font-size:12px;color:#9fb0d0}.lg-statue span{font-size:11px;color:#6f7b96}
a[data-act]{color:#8fd0ff;cursor:pointer;text-decoration:underline}
.lg-rules{margin:0;padding-left:18px;color:#c8d3ea}.lg-hist{list-style:none;margin:0;padding:0}.lg-hist li{padding:6px 0;border-bottom:1px solid #1e273e}.lg-hist li span{margin-left:10px;font-size:12px;color:#9fb0d0}.lg-hist em{color:#6f7b96;font-size:12px}
.lg-ev.major{border-color:#7a3a30;box-shadow:inset 0 0 26px rgba(255,90,58,.08)}.lg-evh{display:flex;gap:10px;align-items:center}.lg-evh b{display:block;color:#fff}.lg-evh span{font-size:12px;color:#9fb0d0}.lg-evh .lg-tag{margin-left:auto}
.lg-stages{display:flex;gap:4px;margin:8px 0}.lg-stages i{flex:1;height:5px;background:#1e273e}.lg-stages i.done{background:#7fe0a8}.lg-stages i.cur{background:#ffd36a;animation:lgPulse 1.2s infinite}
@keyframes lgPulse{50%{opacity:.45}}
.lg-nem{display:flex;gap:12px}.lg-nem .lgnp{flex:none;border:1px solid #3c4a6a}.lg-nem.s4 .lgnp{border-color:#ff5b6e;box-shadow:0 0 16px rgba(255,91,110,.35)}.lg-nb b{display:block;color:#ffd0d6;font:600 16px Georgia,serif}.lg-nb>span{font-size:12px;color:#9fb0d0}.lg-nb p{font-size:12px;margin:5px 0}
.lg-threat{display:flex;align-items:center;gap:3px;margin:6px 0}.lg-threat i{width:16px;height:6px;background:#2a2230}.lg-threat i.on{background:#ff5b6e}.lg-threat em{margin-left:8px;font-size:11px;color:#ff9aa6;font-style:normal}
.lgaura{animation:lgPulse 1.6s infinite}.lg-story ol{margin:4px 0;padding-left:18px;font-size:12px}.lg-story li.done{color:#7fe0a8}.lg-story li.cur{color:#ffe7a8}
details summary{cursor:pointer;color:#8fd0ff;font-size:12px}
.lg-hgrid{display:grid;grid-template-columns:1.4fr 1fr;gap:14px}.lg-hgrid>div{display:flex;flex-direction:column;gap:12px}
.lg-tl{list-style:none;margin:0;padding:0}.lg-tl li{display:flex;gap:8px;align-items:baseline;padding:6px 0;border-bottom:1px solid #1e273e}.lg-tl li span{flex:1}.lg-tl em{color:#6f7b96;font-size:11px;font-style:normal}.lg-tl.mini li{font-size:12px;display:block}.lg-tl.mini em{display:block}
.lg-tg{display:grid;grid-template-columns:auto 1fr;gap:0 8px;padding:6px 0;cursor:pointer}.lg-tg em{grid-column:2;font-size:11px;color:#6f7b96;font-style:normal}
.lg-near{list-style:none;margin:0;padding:0}.lg-near li{display:flex;justify-content:space-between;padding:4px 0}
.lg-empty{text-align:center;padding:40px 10px;color:#8d9ab6}
.lg-insp{max-width:560px}.lg-insp h2{margin:0;font:600 26px Georgia,serif;color:#fff}.lg-it{font:italic 18px Georgia,serif}
.lg-modal{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(3,6,14,.7);z-index:3}.lg-modal>div{background:#0f1526;border:1px solid #d7a948;padding:18px 20px;max-height:80%;overflow:auto;width:min(560px,92%)}
.lg-track{position:fixed;right:14px;top:220px;z-index:60;width:250px;pointer-events:auto;font:12px/1.35 system-ui,sans-serif;color:#d6def0}
.lg-track .lg-tk{background:linear-gradient(170deg,rgba(17,23,40,.92),rgba(9,12,22,.92));border:1px solid #2c3754;border-left:3px solid #5fb4ff;padding:7px 9px;margin-bottom:6px;cursor:pointer}
.lg-track .lg-tk.major{border-left-color:#ff7a5a}.lg-tk b{display:block;color:#fff}.lg-tk span{color:#9fb0d0}.lg-tk .lg-bar{height:12px;margin:4px 0 0}.lg-tk .lg-bar span{line-height:12px;font-size:10px}
.lg-banner{position:fixed;left:50%;top:16%;transform:translateX(-50%);z-index:4100;pointer-events:none;text-align:center;padding:14px 34px;background:linear-gradient(90deg,transparent,rgba(9,12,22,.92) 18%,rgba(9,12,22,.92) 82%,transparent);border-top:1px solid #d7a948;border-bottom:1px solid #d7a948;animation:lgBan 6s ease-in-out forwards;max-width:92vw}
.lg-banner.major{border-color:#ff5a3a}.lg-banner b{display:block;font:700 15px system-ui;letter-spacing:.2em;color:#ffb49a;text-transform:uppercase}.lg-banner span{font:20px Georgia,serif;color:#fff}
@keyframes lgBan{0%{opacity:0;transform:translate(-50%,-14px)}8%,85%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}
.lg-reveal{position:fixed;inset:0;z-index:4300;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;background:radial-gradient(circle,rgba(9,12,22,.75),rgba(3,6,14,.2) 70%,transparent);animation:lgRv 4.2s ease-in-out forwards}
.lg-reveal .lg-rays{position:absolute;width:560px;height:560px;max-width:120vw;max-height:120vw;background:repeating-conic-gradient(from 0deg,var(--rc) 0 4deg,transparent 4deg 18deg);opacity:.16;border-radius:50%;animation:lgSpin 8s linear infinite;-webkit-mask:radial-gradient(circle,#000 20%,transparent 70%);mask:radial-gradient(circle,#000 20%,transparent 70%)}
.lg-reveal .lge{position:relative;animation:lgPop .9s cubic-bezier(.2,1.6,.4,1) both;filter:drop-shadow(0 0 22px var(--rc))}
.lg-reveal small{position:relative;margin-top:16px;letter-spacing:.3em;text-transform:uppercase;color:var(--rc);font:600 13px system-ui}
.lg-reveal h2{position:relative;margin:6px 0 0;font:700 clamp(24px,5vw,44px) Georgia,serif;color:#fff;text-shadow:0 0 24px var(--rc)}.lg-reveal h2 i{display:inline-block;font-style:normal;opacity:0;animation:lgL .5s forwards}
.lg-reveal p{position:relative;color:#c8d3ea;max-width:80vw;text-align:center}
@keyframes lgRv{0%{opacity:0}8%,82%{opacity:1}100%{opacity:0}}@keyframes lgSpin{to{transform:rotate(360deg)}}@keyframes lgPop{from{transform:scale(.2) rotate(-25deg);opacity:0}to{transform:none;opacity:1}}@keyframes lgL{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.lg-dline{margin:6px 0 0;padding:4px 8px;border-left:2px solid #d7a948;color:#ffe7a8;font-style:italic;font-size:13px}
.lg-tab .lg-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.lg-tab .lg-ov{grid-template-columns:1fr 1fr}.lg-tab .lg-ov-mid{grid-column:1/3;order:-1}.lg-tab .lg-tabs{width:168px}
.lg-phone .lg-win{width:100vw;height:100vh;clip-path:none;border:0}.lg-phone .lg-body{flex-direction:column}.lg-phone .lg-tabs{flex-direction:row;width:auto;overflow-x:auto;border-right:0;border-bottom:1px solid #222c45;padding:6px}.lg-phone .lg-tabs button{flex:none;padding:8px 10px;font-size:12px}.lg-phone .lg-tabs button span{display:none}.lg-phone .lg-tabs button.on span{display:inline}
.lg-phone .lg-grid,.lg-phone .lg-grid.tiles,.lg-phone .lg-ov,.lg-phone .lg-hgrid{grid-template-columns:1fr}.lg-phone .lg-ov-mid{order:-1}.lg-phone .lg-page{padding:12px}.lg-phone .lg-top h1{font-size:15px}
@media (max-width:640px){.lg-track{top:auto;bottom:150px;right:6px;width:200px}}
@media (prefers-reduced-motion:reduce){.lg-root *,.lg-reveal *,.lg-banner{animation:none!important;transition:none!important}}
`;
function injectCss() { if (W.document.getElementById("lgcss")) return; const s = W.document.createElement("style"); s.id = "lgcss"; s.textContent = CSS; (W.document.head || W.document.body).appendChild(s); }
function el(tag, cls, html) { const e = W.document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function build() {
  if (U.root) return U.root; injectCss();
  const r = el("div", "lg-root"); r.id = "lgRoot";
  r.innerHTML = '<div class="lg-win" role="dialog" aria-label="Legacy"><div class="lg-top">' + icon("statue", 22, "#d7a948") + '<h1>Shinobi Legacy</h1><button class="lg-x" data-act="close" aria-label="Close">\u2715</button></div><div class="lg-body"><nav class="lg-tabs"></nav><main class="lg-page"></main></div></div>';
  W.document.body.appendChild(r); U.root = r;
  r.addEventListener("click", onClick); r.addEventListener("change", onChange);
  return r;
}
function q(sel) { return U.root && U.root.querySelector ? U.root.querySelector(sel) : null; }
function findAct(t) { for (let i = 0; t && i < 8; i++, t = t.parentNode) { if (t.dataset && t.dataset.act) return t; if (t === U.root) break; } return null; }
function onClick(ev) {
  const t = findAct(ev.target); if (!t) { if (ev.target === U.root) close(); return; } const a = t.dataset.act, v = t.dataset.v;
  if (a === "close") close(); else if (a === "tab") show(v); else if (a === "filter") { U.filter = v; render(); }
  else if (a === "equip") K.equip(v || null); else if (a === "hall") loadHall(true);
  else if (a === "track") { U.track = U.track === v ? null : v; render(); }
  else if (a === "map") { try { const e = ((K.S.world && K.S.world.live) || []).find((x) => x.id === v); const p = prof(); if (e && p) { p.ow = p.ow || { v: 1 }; p.ow.wp = [Math.round(e.at[0]), Math.round(e.at[1])]; p.ow.wpId = "lg_ev_" + e.id; K.toast("\ud83d\udccd " + e.name + " is marked on your map", "good"); } } catch (x) {} }
  else if (a === "inspect") openInspect({ target: v || "", pid: t.dataset.pid || "" });
  else if (a === "modal-x") { const m = q(".lg-modal"); m && m.remove(); }
  else if (a === "buy") buy(v, +t.dataset.i);
  else if (a === "legend") { const f = K.S.legendOpen; close(); try { f && f(); } catch (x) {} }
}
function onChange(ev) { const t = ev.target; if (t && t.dataset && t.dataset.act === "priv") K.setPrivacy({ [t.dataset.v]: !!t.checked }); }
export function show(tab) { U.tab = TABS.some((x) => x[0] === tab) ? tab : "overview"; U.dirty = true; render(); if (U.tab === "hall") loadHall(false); }
function render() {
  if (!U.root || !U.open) return; U.lastRender = Date.now(); U.dirty = false;
  const lay = layoutFor(W.innerWidth, W.innerHeight); if (!U.layout || U.layout.cls !== lay.cls) { U.root.classList.remove("lg-phone", "lg-tab", "lg-desk"); U.root.classList.add(lay.cls); U.layout = lay; }
  const nav = q(".lg-tabs"); if (nav) nav.innerHTML = TABS.map(([id, n, ic]) => '<button data-act="tab" data-v="' + id + '" class="' + (U.tab === id ? "on" : "") + '">' + icon(ic, 18) + "<span>" + esc(n) + "</span></button>").join("");
  const pg = q(".lg-page"); if (pg) pg.innerHTML = tabHtml(U.tab, { sub: U.sub });
}
async function loadHall(force) { if (U.hallBusy || (!force && K.S.hall && Date.now() - (K.S.hallAt || 0) < 60e3)) return; U.hallBusy = true; try { await K.hallData(); K.S.hallAt = Date.now(); } catch (e) {} U.hallBusy = false; if (U.tab === "hall") render(); }
async function openInspect(o) {
  if (U.inspectBusy) return; U.inspectBusy = true; let r = null; try { r = await K.inspect(o); } catch (e) {} U.inspectBusy = false;
  if (!U.open) open("history");
  const html = r && r.p ? inspectHtml(r.p) : '<p class="lg-mut">' + esc((r && r.error) || "That shinobi can't be found right now.") + "</p>";
  const m = el("div", "lg-modal", '<div>' + html + '<button class="lg-btn ghost" data-act="modal-x">Close</button></div>'); const win = q(".lg-win"); (win || U.root).appendChild(m);
}
function merchantHtml(evId) { return '<h2 style="margin:0;font:600 22px Georgia,serif;color:#fff">Wandering Merchant Okiro</h2><p class="lg-mut">"Rare goods from far roads. Only while I\'m in town."</p>' + D.MERCHANT_GOODS.map((g, i) => '<div class="lg-row"><span>' + g.qty + " \u00d7 " + esc(itemName(g.item)) + '</span><b>' + fmt(g.price) + ' ryo <button class="lg-btn" data-act="buy" data-v="' + esc(evId) + '" data-i="' + i + '">Buy</button></b></div>').join(""); }
function itemName(id) { try { const c = K.ctx(); const it = c && c.ITEMS && c.ITEMS[id]; return (it && it.name) || id; } catch (e) { return id; } }
function buy(evId, i) {
  const g = D.MERCHANT_GOODS[i], p = prof(); if (!g || !p) return;
  if ((p.ryo | 0) < g.price) return K.toast("Not enough ryo.", "warn");
  const cap = (W.SL && W.SL.caps && W.SL.caps.itemStack) || 999; p.inventory = p.inventory || {}; if ((p.inventory[g.item] | 0) + g.qty > cap) return K.toast("Your pouch is full.", "warn");
  p.ryo -= g.price; p.inventory[g.item] = (p.inventory[g.item] | 0) + g.qty; try { W.SL.autosave && W.SL.autosave(); } catch (e) {}
  K.toast("Bought " + g.qty + " \u00d7 " + itemName(g.item) + ".", "loot"); try { W.SL.legacy && W.SL.legacy.S && 0; } catch (e) {} if (K.evContribute) K.evContribute(evId, { buy: 1 });
}
export function boot(k) { K = k; }
export function isOpen() { return !!U.open; }
export function open(tab) {
  if (!W.document || !W.document.body) return; build(); const [t, sub] = String(tab || "overview").split(":");
  if (t === "inspect") { U.open = true; U.root.classList.add("open"); show("history"); openInspect({ pid: sub }); return pauseGame(true); }
  if (t === "merchant") { U.open = true; U.root.classList.add("open"); show("events"); const m = el("div", "lg-modal", '<div>' + merchantHtml(sub) + '<button class="lg-btn ghost" data-act="modal-x">Close</button></div>'); (q(".lg-win") || U.root).appendChild(m); return pauseGame(true); }
  U.sub = sub || null; U.open = true; U.root.classList.add("open"); show(t); pauseGame(true);
}
export function close() { if (!U.root) return; U.open = false; U.root.classList.remove("open"); const m = q(".lg-modal"); m && m.remove && m.remove(); pauseGame(false); }
function pauseGame(on) { try { const SL = W.SL; if (!SL) return; SL.menuOpen = !!on; if (SL.input) SL.input.enabled = !on; if (on && W.document.exitPointerLock) W.document.exitPointerLock(); } catch (e) {} }
export function refresh() { U.dirty = true; if (U.open && Date.now() - U.lastRender > 250) render(); }
export function worldChanged() { U.dirty = true; }
export function evUpdate() { U.dirty = true; }
export function hideTracker() { if (U.tracker) U.tracker.style.display = "none"; }

/* ------------------------------------------------------------------ the HUD tracker */
export function trackerHtml(w, me, now, track) {
  if (!w) return ""; now = now || Date.now(); const live = (w.live || []).filter((e) => !e.res);
  const near = live.map((e) => ({ e, d: me ? Math.hypot(me.x - e.at[0], me.z - e.at[1]) : 1e9 })).sort((a, b) => (b.e.id === track) - (a.e.id === track) || (b.e.tier === "major") - (a.e.tier === "major") || a.d - b.d).slice(0, 3);
  return near.map(({ e, d }) => { const T = D.EVENT_TYPES[e.type] || {}; return '<div class="lg-tk ' + esc(T.tier) + '" data-act="tab" data-v="events"><b>' + icon(T.icon || "flame", 13) + " " + esc(e.name) + "</b><span>" + esc(e.stageName) + " \u00b7 " + mmss(e.stEnd - now) + " \u00b7 " + (d < 1e8 ? (d < 120 ? "here" : Math.round(d) + " m") : esc(e.region || "")) + "</span>" + (e.need ? bar(e.have, e.need, T.tier === "major" ? "#ff7a5a" : "#5fb4ff") : "") + "</div>"; }).join("");
}
export function tick(dt, bl) {
  if (!W.document || !W.document.body) return;
  if ((U.trackT -= dt) > 0) return; U.trackT = 0.5;
  const w = K.S.world; const g = K.game(), pl = g && g.player;
  if (!U.tracker) { injectCss(); U.tracker = el("div", "lg-track"); W.document.body.appendChild(U.tracker); U.tracker.addEventListener("click", () => open("events")); }
  const ow = !!(g && g.ow && g.ow.on); const html = bl || !ow || (W.SL && W.SL.menuOpen && !U.open) ? "" : trackerHtml(w, pl && { x: pl.pos.x, z: pl.pos.z }, Date.now(), U.track);
  U.tracker.style.display = html ? "block" : "none"; if (U.tracker._h !== html) { U.tracker.innerHTML = html; U.tracker._h = html; }
  if (U.open && U.dirty && Date.now() - U.lastRender > 800) render();
  else if (U.open && U.tab === "events" && Date.now() - U.lastRender > 1000) render();
}

/* ------------------------------------------------------------------ announcements and title reveals */
export function announce(m) {
  if (!W.document || !W.document.body || !m || !m.text) return; injectCss();
  try { U.banner && U.banner.remove(); } catch (e) {}
  const et = m.etype || (m.ev && m.ev.type) || "", stg = (m.ev && m.ev.stage) || "";
  const head = m.head || (m.k === "season" ? "A new season" : et === "beast" ? "Legendary threat" : et === "invasion" ? (stg === "warning" ? "Warning" : "Emergency") : et === "emergency" ? "Emergency" : m.lvl === "major" ? "World event" : "World news");
  if (!m.npc && m.ev) { const L = D.EVENT_NPC_LINES[stg === "resolution" ? (m.ev.res === "won" ? "won" : "lost") : stg]; if (L && L.length) m.npc = L[(m.ev.seed | 0) % L.length]; }
  const b = el("div", "lg-banner" + (m.lvl === "major" ? " major" : ""), "<b>" + esc(head) + "</b><span>" + esc(m.text) + "</span>"); W.document.body.appendChild(b); U.banner = b;
  setTimeout(() => { try { b.remove(); } catch (e) {} if (U.banner === b) U.banner = null; }, 6200);
  try { K.toast((m.lvl === "major" ? "\u26a0 " : "\u2605 ") + m.text, m.lvl === "major" ? "warn" : "info"); } catch (e) {}
  if (m.npc) setTimeout(() => { try { K.toast("\ud83d\udde3 " + m.npc, "info"); } catch (e) {} }, 1600);
  U.dirty = true;
}
export function reveal(t) { if (!t) return; U.revQ.push(t); if (!U.revBusy) nextReveal(); }
function nextReveal() {
  const t = U.revQ.shift(); if (!t || !W.document || !W.document.body) { U.revBusy = false; return; } U.revBusy = true; injectCss();
  const info = t.emblem ? t : C.titleInfo(t.id || t.key) || t; const R = D.RARITY[info.rarity] || D.RARITY.rare; const big = R.order >= 3;
  const name = String(info.name || ""); const letters = name.split("").map((c, i) => '<i style="animation-delay:' + (0.6 + i * 0.045).toFixed(2) + 's">' + (c === " " ? "&nbsp;" : esc(c)) + "</i>").join("");
  const r = el("div", "lg-reveal", (big ? '<div class="lg-rays"></div>' : "") + emblemSvg(info.emblem, big ? 150 : 110, info.rarity) + "<small>" + esc(R.name) + " title earned</small><h2>" + letters + "</h2><p>" + esc(info.desc || "") + "</p>");
  r.style.setProperty("--rc", R.color); W.document.body.appendChild(r); U.reveal = r;
  try { const c = K.ctx(); c && c.sfx && c.sfx(big ? "levelup" : "achievement"); } catch (e) {}
  setTimeout(() => { try { r.remove(); } catch (e) {} U.reveal = null; nextReveal(); }, 4300);
  U.dirty = true;
}
export function firstRun(r) { if (!r) return; const n = Object.keys((r.lg && r.lg.titles) || {}).length; setTimeout(() => { try { K.toast("\ud83c\udfdb Your Legacy has begun" + (n ? ": " + n + " earlier title" + (n === 1 ? "" : "s") + " and every achievement carried over." : ".") + " Press \\ to open it.", "loot"); } catch (e) {} }, 2500); }

/* ------------------------------------------------------------------ villagers */
export function dialogLine(line, v) {
  if (!line || !line.text || !W.document) return; const d = W.document.querySelector && W.document.querySelector("#dialog p, .dialog p");
  if (!d || !d.parentNode) return; const old = d.parentNode.querySelector && d.parentNode.querySelector(".lg-dline"); if (old) old.remove();
  const e = el("p", "lg-dline"); e.textContent = line.text; e.style.color = line.tone === "fear" ? "#ff9aa6" : line.tone === "warm" ? "#ffe7a8" : "#c8d3ea"; d.parentNode.insertBefore ? d.parentNode.insertBefore(e, d.nextSibling) : d.parentNode.appendChild(e); void v;
}
export function dialogExtras(npc, v, line) {
  const L = lg(); if (!W.document || !L || !line || line.refuse) return [];
  const list = (C.contractsFor(L.rep, v) || []).filter((c) => !(L.ctDone && L.ctDone.d === C.dayOf(Date.now()) && L.ctDone.ids.includes(c.id)));
  if (!list.length) return [];
  return list.slice(-1).map((c) => { const b = W.document.createElement("button"); b.className = "btn small primary"; b.textContent = "\ud83d\udcdc " + c.name; b.onclick = () => { try { W.SL.hud && W.SL.hud.closeDialog && W.SL.hud.closeDialog(); } catch (e) {} try { K.takeContract(c, v); } catch (e) {} }; return b; });
}
