/* shopicons120.js (up120) - Item Shop tile art, visual layer only.
   Every regular Item Shop tile (.stCard[data-id] in the Item Shop window) gets a square, dark, rounded tile with a thin
   rarity border and a full-bleed atmospheric scene in one colour family (crimson, ember, violet, gold, electric, ice,
   smoke, jade, rose, tide: picked from the item's own name, description and colours), with smoke, a moon, flames,
   lightning, shards, petals, leaves, swirls or rays behind one centred, shaded item drawn from the item's real data
   (type, rarity, look colours, mask shape, accessory kind, cloak cut...). All art is original inline SVG.
   NOT touched: the LIMITED collections (Limited Archives banners, the drop teaser, the collection detail and its rows,
   all drawn by archives.js + shop115.js), limited-jutsu tiles and any item in the shop's Limited rotation; Tetsu's
   Ninja Supply and village shops. Prices, names, buttons, handlers and purchases are never touched: this only swaps
   the decorative contents of .stArt and adds a class + data attributes. Idempotent (data-s120 marker).
   window.SLshop120 = { version, scan, iconFor, familyOf, isLimited, off } ; set window.SLshop120off = true before load
   (or SLshop120.off(true)) to switch the restyle off, which puts back the original art on the next paint. */
// no imports: reads the live shop data through window.SLEco (tokens.js), so load order and module graph stay as they are
const W = typeof window !== "undefined" ? window : globalThis;
const D = () => W.document;
const VERSION = "up120";

// ---------------------------------------------------------------- colour helpers
function hex(c, d) {
  if (typeof c === "number" && isFinite(c)) return "#" + (c >>> 0 & 0xffffff).toString(16).padStart(6, "0");
  const s = String(c == null ? "" : c).trim();
  if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(s)) return ("#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]).toLowerCase();
  return d || null;
}
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toH = (a) => "#" + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return toH(x.map((v, i) => v + (y[i] - v) * t)); };
const lit = (c, t) => mix(c, "#ffffff", t), drk = (c, t) => mix(c, "#000000", t);
function hsl(h) { const [r, g, b] = rgb(h).map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); let hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; if (hh < 0) hh += 360; return [hh, s, l]; }
function hash(s) { let x = 2166136261; for (const ch of String(s)) { x ^= ch.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; }
function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const f1 = (n) => (Math.round(n * 10) / 10).toString();

// ---------------------------------------------------------------- colour families (the tile's atmosphere)
//            bg0 (edge)  bg1 (centre) a (glow)   b (second) l (light)  fx
export const FAM = {
  crimson: ["#140205", "#5a0a14", "#ff2a3c", "#ff8a4a", "#ffd8cc", "moon"],
  ember: ["#170601", "#6a2004", "#ff6a1a", "#ffc23a", "#fff0c8", "flame"],
  violet: ["#0c0420", "#3a1474", "#a45cff", "#e27aff", "#f3e8ff", "swirl"],
  gold: ["#140c01", "#5e3c06", "#ffc23a", "#fff08a", "#fff8e2", "rays"],
  electric: ["#01061c", "#0a2e86", "#3aa8ff", "#bff0ff", "#ffffff", "bolt"],
  ice: ["#021220", "#14506e", "#7ae0ff", "#e0fbff", "#ffffff", "shard"],
  smoke: ["#08080b", "#30303a", "#a8acb8", "#e8eaf0", "#ffffff", "smoke"],
  jade: ["#021409", "#0a5430", "#2fe08a", "#c8ffe0", "#f0fff6", "leaf"],
  rose: ["#1a0410", "#6e1440", "#ff5aa8", "#ffd0ea", "#fff0f8", "petal"],
  tide: ["#021418", "#0a4a58", "#2ad0d8", "#bff8ff", "#f0ffff", "wave"],
};
const RC = { common: "#9aa0a8", uncommon: "#5fae7a", rare: "#4f8fd8", epic: "#9a6ad8", legendary: "#d8a24a", mythic: "#d8485a" };
const RANK = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4, mythic: 5 };
const KW = [
  ["ice", /\b(frost\w*|ice|icy|rime|snow\w*|glacier|winter|cold|pale blue|ice-blue|moon silver|silver)\b/g],
  ["electric", /\b(thunder\w*|storm\w*|lightning|static|azure|spark\w*|arc|arcs|navy|blue)\b/g],
  ["ember", /\b(ember\w*|cinder\w*|flame\w*|fire|inferno|burning|sun|sol\w*|orange|tidefire)\b/g],
  ["crimson", /\b(crimson|blood\w*|red|vermilion|oni|ruin\w*|wine|fang|fangs)\b/g],
  ["violet", /\b(void\w*|abyss\w*|hollow\w*|shadow|eclipse|dusk\w*|night\w*|moth|grave\w*|violet|purple|plum|knell|reaper|rune|ink)\b/g],
  ["gold", /\b(gold\w*|gilded|gild\w*|sovereign|dawn\w*|radiance|regent|warden\w*|crown\w*|brass|eternal|harvest|archon)\b/g],
  ["jade", /\b(moss\w*|jade|glade|verdant|grove\w*|leaf\w*|leaves|green|olive|forest)\b/g],
  ["rose", /\b(rose\w*|petal\w*|sakura|blossom|lotus|spring|pink)\b/g],
  ["tide", /\b(tide\w*|wave\w*|sea|salt\w*|river\w*|water|teal)\b/g],
  ["smoke", /\b(ash\w*|smoke|iron\w*|steel|plain|cloth|charcoal|mist\w*|grey|gray|canvas|slate|reed\w*|wander\w*|silent|leather|tan)\b/g],
];
function hueFam(c) {
  const h = hex(c); if (!h) return null; const [H, S, L] = hsl(h);
  if (S < 0.18 || L < 0.08) return L > 0.85 ? "ice" : "smoke";
  if (H < 14 || H >= 340) return "crimson"; if (H < 40) return "ember"; if (H < 62) return "gold"; if (H < 160) return "jade";
  if (H < 195) return "tide"; if (H < 215) return "ice"; if (H < 250) return "electric"; if (H < 300) return "violet"; return "rose";
}
export function familyOf(it) {
  if (!it) return "smoke";
  const sc = {}, add = (f, n) => { sc[f] = (sc[f] || 0) + n; };
  const name = String(it.name || "").toLowerCase().replace(/^(title|hairstyle|hair colour|eyes|face marks|outfit colour):\s*/, ""), desc = String(it.desc || "").toLowerCase().split(/\. (\+|goes|uses|carried|wielded|boss)/)[0];
  for (const [f, re] of KW) { add(f, ((name.match(re) || []).length) * 2.5); add(f, ((desc.match(re) || []).length)); }
  const L = it.look || {}, hf = hueFam(L.c1);
  if (hf) add(hf, it.type === "chakra" || it.type === "haircolor" || it.type === "outfit" || it.type === "eyes" ? 6 : 1.5);
  let best = null, bv = 0; for (const [f] of KW) if ((sc[f] || 0) > bv) { bv = sc[f]; best = f; }
  if (best) return best;
  return { common: "smoke", uncommon: "jade", rare: "electric", epic: "violet", legendary: "gold", mythic: "crimson" }[it.rarity] || "smoke";
}

// ---------------------------------------------------------------- limited items are left exactly as they are
export function isLimited(it, rot) {
  if (!it) return true;
  if (it.lj || it.type === "ljutsu" || it.cat === "limited" || it.rot === "limited") return true;
  const r = rot || null; if (r && Array.isArray(r.limited) && r.limited.some((x) => x && (x.id === it.id || x === it.id))) return true;
  return false;
}

// ---------------------------------------------------------------- the scene behind the item
function background(P, F, it, r, n) {
  const [b0, b1, a, b, l, fx] = F;
  let s = `<rect width="100" height="100" fill="url(#${P}bg)"/><circle class="s120Glow" cx="50" cy="52" r="40" fill="url(#${P}hal)"/>`;
  // smoke banks (every family has some)
  s += `<g filter="url(#${P}bl)" opacity=".55">`;
  for (let i = 0; i < 5; i++) s += `<ellipse cx="${f1(r() * 100)}" cy="${f1(60 + r() * 40)}" rx="${f1(18 + r() * 22)}" ry="${f1(6 + r() * 8)}" fill="${i % 2 ? b1 : mix(b1, a, 0.35)}"/>`;
  s += `</g>`;
  const P2 = (cls, x, y, rr, c, op) => `<circle class="${cls}" cx="${f1(x)}" cy="${f1(y)}" r="${f1(rr)}" fill="${c}" opacity="${op}" style="animation-delay:-${f1(r() * 6)}s"/>`;
  if (fx === "moon") {
    s += `<circle cx="72" cy="26" r="17" fill="url(#${P}moon)" opacity=".92"/><circle cx="72" cy="26" r="25" fill="${a}" opacity=".12" filter="url(#${P}bl)"/>`;
    s += `<g fill="${b0}" opacity=".55"><path d="M48 24c10-3 22 1 34-2s12 0 12 0v3c-12 0-22 3-34 3s-12-2-12-4z"/><path d="M58 34c8-2 16 1 26-1v2c-10 1-18 2-26 1z"/></g>`;
    for (let i = 0; i < n; i++) s += P2("s120Up", 8 + r() * 84, 40 + r() * 58, 0.5 + r() * 0.9, i % 3 ? b : a, f1(0.5 + r() * 0.5));
  } else if (fx === "flame") {
    s += `<g filter="url(#${P}bs)" opacity=".7">`;
    for (let i = 0; i < 6; i++) { const x = 6 + i * 18 + r() * 6, h = 30 + r() * 30; s += `<path class="s120Lick" style="animation-delay:-${f1(r() * 3)}s" d="M${f1(x - 9)} 100 C${f1(x - 10)} ${f1(100 - h * 0.5)} ${f1(x + 2)} ${f1(100 - h * 0.6)} ${f1(x)} ${f1(100 - h)} C${f1(x + 8)} ${f1(100 - h * 0.55)} ${f1(x + 10)} ${f1(100 - h * 0.3)} ${f1(x + 9)} 100Z" fill="${i % 2 ? a : b}"/>`; }
    s += `</g>`;
    for (let i = 0; i < n; i++) s += P2("s120Up", 6 + r() * 88, 30 + r() * 66, 0.5 + r() * 1, i % 2 ? b : l, f1(0.5 + r() * 0.5));
  } else if (fx === "swirl") {
    s += `<g class="s120Spin" fill="none" stroke-linecap="round">`;
    for (let i = 0; i < 4; i++) { const rr = 16 + i * 9; s += `<path d="M${50 + rr} 52a${rr} ${rr} 0 0 1 -${f1(rr * 1.7)} ${f1(rr * 0.6)}" stroke="${i % 2 ? b : a}" stroke-width="${f1(2.2 - i * 0.35)}" opacity="${f1(0.55 - i * 0.08)}" transform="rotate(${i * 77} 50 52)"/>`; }
    s += `</g>`;
    for (let i = 0; i < n; i++) s += P2("s120Tw", r() * 100, r() * 100, 0.4 + r() * 0.8, i % 2 ? l : b, f1(0.4 + r() * 0.6));
  } else if (fx === "rays") {
    s += `<g opacity=".28" class="s120Spin">`; for (let i = 0; i < 14; i++) s += `<path d="M50 52 L${f1(50 + Math.cos(i / 14 * 6.283) * 80)} ${f1(52 + Math.sin(i / 14 * 6.283) * 80)} L${f1(50 + Math.cos((i + 0.35) / 14 * 6.283) * 80)} ${f1(52 + Math.sin((i + 0.35) / 14 * 6.283) * 80)}Z" fill="${i % 2 ? a : b}"/>`; s += `</g>`;
    for (let i = 0; i < n; i++) s += P2("s120Tw", r() * 100, r() * 100, 0.5 + r() * 0.9, i % 2 ? l : b, f1(0.5 + r() * 0.5));
  } else if (fx === "bolt") {
    for (let k = 0; k < 3; k++) { let x = 10 + r() * 80, y = -2, d = `M${f1(x)} ${y}`; while (y < 100) { x += (r() - 0.5) * 18; y += 8 + r() * 10; d += `L${f1(x)} ${f1(y)}`; }
      s += `<g class="s120Flick" style="animation-delay:-${f1(r() * 4)}s"><path d="${d}" stroke="${a}" stroke-width="3.2" fill="none" opacity=".45" filter="url(#${P}bs)"/><path d="${d}" stroke="${l}" stroke-width=".8" fill="none" opacity=".85"/></g>`; }
    for (let i = 0; i < n; i++) s += P2("s120Tw", r() * 100, r() * 100, 0.4 + r() * 0.7, b, f1(0.4 + r() * 0.6));
  } else if (fx === "shard") {
    for (let i = 0; i < n; i++) { const x = r() * 100, y = r() * 100, z = 1.5 + r() * 3.5; s += `<path d="M${f1(x)} ${f1(y - z)}l${f1(z * 0.5)} ${f1(z)}-${f1(z * 0.5)} ${f1(z)}-${f1(z * 0.5)}-${f1(z)}z" fill="${i % 2 ? b : a}" opacity="${f1(0.35 + r() * 0.5)}"/>`; }
    for (let i = 0; i < n; i++) s += P2("s120Down", r() * 100, r() * 100, 0.4 + r() * 0.7, l, f1(0.4 + r() * 0.5));
  } else if (fx === "smoke") {
    s += `<g filter="url(#${P}bl)">`; for (let i = 0; i < 4; i++) s += `<path d="M${f1(r() * 100)} 100c-8-14 10-20 0-34s8-22 2-34" stroke="${i % 2 ? b : a}" stroke-width="${f1(5 + r() * 6)}" fill="none" opacity=".22"/>`; s += `</g>`;
    for (let i = 0; i < n; i++) s += P2("s120Up", r() * 100, 40 + r() * 60, 0.4 + r() * 0.7, l, f1(0.25 + r() * 0.4));
  } else if (fx === "leaf") {
    for (let i = 0; i < n; i++) { const x = r() * 100, y = r() * 100, z = 2 + r() * 2.5, ro = (r() * 360) | 0; s += `<path class="s120Down" style="animation-delay:-${f1(r() * 6)}s" d="M${f1(x)} ${f1(y)}c${f1(z)}-${f1(z)} ${f1(z * 2.5)}-${f1(z * 0.4)} ${f1(z * 3)} 0-${f1(z * 0.8)} ${f1(z * 1.4)}-${f1(z * 2.4)} ${f1(z * 1.2)}-${f1(z * 3)} 0z" fill="${i % 2 ? a : b}" opacity="${f1(0.45 + r() * 0.45)}" transform="rotate(${ro} ${f1(x)} ${f1(y)})"/>`; }
  } else if (fx === "petal") {
    for (let i = 0; i < n + 2; i++) { const x = r() * 100, y = r() * 100, ro = (r() * 360) | 0; s += `<ellipse class="s120Down" style="animation-delay:-${f1(r() * 6)}s" cx="${f1(x)}" cy="${f1(y)}" rx="${f1(1.4 + r() * 1.2)}" ry="${f1(0.7 + r() * 0.5)}" fill="${i % 3 ? b : a}" opacity="${f1(0.5 + r() * 0.45)}" transform="rotate(${ro} ${f1(x)} ${f1(y)})"/>`; }
  } else if (fx === "wave") {
    s += `<g fill="none" stroke-linecap="round">`; for (let i = 0; i < 4; i++) { const y = 70 + i * 8; s += `<path d="M-4 ${y}q12-7 24 0t24 0 24 0 24 0 24 0" stroke="${i % 2 ? b : a}" stroke-width="${f1(1.6 - i * 0.2)}" opacity="${f1(0.55 - i * 0.1)}"/>`; } s += `</g>`;
    for (let i = 0; i < n; i++) s += `<circle class="s120Up" style="animation-delay:-${f1(r() * 6)}s" cx="${f1(r() * 100)}" cy="${f1(30 + r() * 70)}" r="${f1(0.6 + r() * 1.2)}" fill="none" stroke="${l}" stroke-width=".4" opacity=".6"/>`;
  }
  // ground light + vignette
  s += `<ellipse cx="50" cy="88" rx="30" ry="5" fill="${a}" opacity=".28" filter="url(#${P}bs)"/>`;
  if (RANK[it.rarity] >= 4) s += `<circle cx="50" cy="52" r="34" fill="none" stroke="${b}" stroke-width=".6" opacity=".45" stroke-dasharray="2 3"/><circle cx="50" cy="52" r="38" fill="none" stroke="${a}" stroke-width=".35" opacity=".5"/>`;
  return s;
}
function defs(P, F, C) {
  const [b0, b1, a, b, l] = F;
  return `<defs><radialGradient id="${P}bg" cx=".5" cy=".55" r=".75"><stop offset="0" stop-color="${b1}"/><stop offset=".62" stop-color="${mix(b1, b0, 0.7)}"/><stop offset="1" stop-color="${drk(b0, 0.4)}"/></radialGradient>
<radialGradient id="${P}hal"><stop offset="0" stop-color="${a}" stop-opacity=".55"/><stop offset=".5" stop-color="${a}" stop-opacity=".16"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}moon" cx=".4" cy=".38"><stop offset="0" stop-color="${l}"/><stop offset=".5" stop-color="${a}"/><stop offset="1" stop-color="${drk(a, 0.55)}"/></radialGradient>
<radialGradient id="${P}vig" r=".72"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></radialGradient>
<linearGradient id="${P}m" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${drk(C.m, 0.45)}"/><stop offset=".42" stop-color="${lit(C.m, 0.75)}"/><stop offset=".55" stop-color="${C.m}"/><stop offset="1" stop-color="${drk(C.m, 0.55)}"/></linearGradient>
<linearGradient id="${P}c1" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${lit(C.c1, 0.35)}"/><stop offset=".5" stop-color="${C.c1}"/><stop offset="1" stop-color="${drk(C.c1, 0.5)}"/></linearGradient>
<linearGradient id="${P}c2" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${lit(C.c2, 0.4)}"/><stop offset=".5" stop-color="${C.c2}"/><stop offset="1" stop-color="${drk(C.c2, 0.5)}"/></linearGradient>
<linearGradient id="${P}c3" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${lit(C.c3, 0.4)}"/><stop offset=".5" stop-color="${C.c3}"/><stop offset="1" stop-color="${drk(C.c3, 0.5)}"/></linearGradient>
<linearGradient id="${P}en" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${l}"/></linearGradient>
<filter id="${P}bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="${P}bs" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter>
<filter id="${P}gl" x="-35%" y="-35%" width="170%" height="170%"><feGaussianBlur in="SourceAlpha" stdDeviation="${C.glow}" result="g"/><feFlood flood-color="${a}" flood-opacity="${C.gop}"/><feComposite in2="g" operator="in" result="c"/><feOffset in="SourceAlpha" dy="1.6" result="o"/><feGaussianBlur in="o" stdDeviation="1.2" result="ob"/><feFlood flood-color="#000" flood-opacity=".6"/><feComposite in2="ob" operator="in" result="sh"/><feMerge><feMergeNode in="c"/><feMergeNode in="sh"/><feMergeNode in="c"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
}

// ---------------------------------------------------------------- item drawings (100x100, centred near 50,52)
const ST = (c, w) => `stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
function blade(P, C, o) {
  // vertical in its own frame, tip at y=o.tip, guard at y=o.g; curve k bends the blade
  const k = o.k || 0, w = o.w || 3.2, tip = o.tip || 8, g = o.g || 62;
  const back = `M50 ${tip} Q${f1(50 + k + w)} ${f1((tip + g) / 2)} ${f1(50 + w * 0.9)} ${g}`, edge = `L${f1(50 - w * 0.9)} ${g} Q${f1(50 + k - w * 0.6)} ${f1((tip + g) / 2)} 50 ${tip}Z`;
  let s = "";
  if (o.aura) s += `<path d="${back}${edge}" fill="none" ${ST(C.fa, 4.5)} opacity=".55" filter="url(#${P}bs)"/>`;
  s += `<path d="${back}${edge}" fill="url(#${P}m)" stroke="${drk(C.m, 0.6)}" stroke-width=".5"/>`;
  s += `<path d="M50 ${tip + 2} Q${f1(50 + k - w * 0.35)} ${f1((tip + g) / 2)} ${f1(50 - w * 0.55)} ${g - 1}" fill="none" ${ST(o.line || lit(C.m, 0.9), o.glowLine ? 1 : 0.6)} opacity=".9"/>`;
  if (o.hamon) { let d = `M${f1(50 - w * 0.2)} ${g - 2}`; for (let y = g - 2; y > tip + 8; y -= 4) d += `q${f1(1.2)} -2 0 -4`; s += `<path d="${d}" fill="none" stroke="${o.line || lit(C.m, 0.9)}" stroke-width=".55" opacity=".7"/>`; }
  if (o.glowLine) s += `<path d="M50 ${tip + 2} Q${f1(50 + k - w * 0.35)} ${f1((tip + g) / 2)} ${f1(50 - w * 0.55)} ${g - 1}" fill="none" ${ST(C.fa, 2.6)} opacity=".6" filter="url(#${P}bs)"/>`;
  return s;
}
function hilt(P, C, o) {
  const g = o.g || 62, len = o.hl || 24, wrap = C.wrap, gs = o.guard || "round";
  let s = "";
  if (gs === "square") s += `<rect x="43.5" y="${g - 1}" width="13" height="4" rx=".6" fill="url(#${P}c2)" stroke="${drk(C.c2, 0.6)}" stroke-width=".4"/>`;
  else if (gs === "flower") { for (let i = 0; i < 5; i++) s += `<ellipse cx="${f1(50 + Math.cos(i * 1.2566) * 4)}" cy="${f1(g + 1 + Math.sin(i * 1.2566) * 1.6)}" rx="3.2" ry="1.8" fill="url(#${P}c2)" stroke="${drk(C.c2, 0.6)}" stroke-width=".3"/>`; }
  else if (gs === "horn") s += `<path d="M41 ${g - 4}q4 5 9 5t9-5q-1 6-9 7.5Q42 ${g + 2} 41 ${g - 4}z" fill="url(#${P}c2)" stroke="${drk(C.c2, 0.6)}" stroke-width=".4"/>`;
  else s += `<ellipse cx="50" cy="${g + 1}" rx="7.5" ry="2.6" fill="url(#${P}c2)" stroke="${drk(C.c2, 0.6)}" stroke-width=".4"/><ellipse cx="50" cy="${g + 0.6}" rx="5" ry="1.2" fill="none" stroke="${lit(C.c2, 0.6)}" stroke-width=".35" opacity=".7"/>`;
  s += `<rect x="47.4" y="${g + 3}" width="5.2" height="${len}" rx="1.2" fill="${drk(wrap, 0.35)}"/>`;
  for (let y = g + 4; y < g + 2 + len; y += 3.2) s += `<path d="M47.6 ${f1(y)}l4.8 2.6M52.4 ${f1(y)}l-4.8 2.6" ${ST(wrap, 1)} />`;
  s += `<rect x="47" y="${g + 2 + len}" width="6" height="2.6" rx="1" fill="url(#${P}c2)"/>`;
  if (o.tassel) s += `<path class="s120Sway" d="M50 ${g + 5 + len}c-2 5 3 8 -1 14" fill="none" ${ST(o.tassel, 1.4)}/><path d="M48.5 ${g + 17 + len}l1.2 5 1.6-4.6" fill="${o.tassel}"/>`;
  return s;
}
function sword(P, C, it) {
  const id = it.id, d = (it.desc || "").toLowerCase(), R = RANK[it.rarity] || 0;
  const curved = /curved|tachi|odachi|crescent/.test(d) && !/straight/.test(d), long = /very long|odachi|long/.test(d), short = /short|wakizashi/.test(d + " " + it.name.toLowerCase()), broad = /broad/.test(d);
  const guard = /square/.test(d) ? "square" : /flower|petal|lobed/.test(d) ? "flower" : /horn/.test(d) ? "horn" : "round";
  const o = { k: curved ? 5.5 : 0.6, w: broad ? 5.4 : 4, tip: short ? 18 : long ? 2 : 6, g: short ? 64 : 62, hl: short ? 18 : 24, guard, hamon: R >= 2, glowLine: R >= 3 || /glow/.test(d), aura: R >= 3, line: C.fa, tassel: R >= 3 ? C.c3 : null };
  if (id.startsWith("sy_")) { // scythe: long pole, sweeping blade
    return `<g transform="rotate(18 50 52)"><rect x="48.4" y="10" width="3.2" height="84" rx="1.4" fill="url(#${P}c1)"/>${[30, 50, 70].map((y) => `<rect x="48" y="${y}" width="4" height="2" fill="url(#${P}c2)"/>`).join("")}
<path d="M51 14C64 6 84 12 92 30 80 20 66 18 51 22Z" fill="url(#${P}m)" stroke="${drk(C.m, 0.6)}" stroke-width=".5"/><path d="M52 16C66 10 80 16 88 26" fill="none" ${ST(C.fa, 1.4)} opacity=".9"/><path d="M52 16C66 10 80 16 88 26" fill="none" ${ST(C.fa, 3.5)} opacity=".5" filter="url(#${P}bs)"/>
<rect x="46" y="12" width="8" height="10" rx="1.6" fill="url(#${P}c2)"/><path d="M50 22l-2 6h4z" fill="${C.c2}"/></g>`;
  }
  if (id.startsWith("dw_")) { // twin daggers / hooked blades, crossed
    const one = (rot) => `<g transform="rotate(${rot} 50 56) translate(0 6) scale(.86)">${blade(P, C, { ...o, tip: 26, g: 62, k: 3, w: 3.4, hl: 14, tassel: null })}<path d="M53 30q8 -2 9 -10" fill="none" ${ST(lit(C.m, 0.3), 1.6)}/>${hilt(P, C, { ...o, g: 62, hl: 14, tassel: null })}</g>`;
    return one(-28) + one(28);
  }
  if (/halberd|spear/.test(d)) { // polearm (Solmourn)
    return `<g transform="rotate(34 50 52)"><rect x="48.6" y="20" width="2.8" height="76" rx="1.2" fill="url(#${P}c1)"/><path d="M50 2l4 14-4 6-4-6z" fill="url(#${P}m)"/>
<path d="M50 22c12-2 20 6 20 16-6-6-12-8-20-6z" fill="url(#${P}c2)" stroke="${drk(C.c2, 0.5)}" stroke-width=".5"/><path d="M50 22c-10 0-16 6-16 12 5-4 10-5 16-4z" fill="url(#${P}m)"/><circle cx="50" cy="26" r="3" fill="${C.fa}"/><circle cx="50" cy="26" r="5" fill="${C.fa}" opacity=".4" filter="url(#${P}bs)"/></g>`;
  }
  return `<g transform="rotate(42 50 50) translate(50 50) scale(1.12) translate(-50 -52)">${blade(P, C, o)}${hilt(P, C, o)}</g>`;
}
function kunai(P, C, it) {
  const sh = String((it.look || {}).shape || ""), R = RANK[it.rarity] || 0;
  const wide = /wing/.test(sh), longer = /spire/.test(sh);
  const tip = longer ? 6 : 14, bw = wide ? 11 : 8;
  let s = `<path d="M50 ${tip}L${50 + bw} 46 50 54 ${50 - bw} 46Z" fill="url(#${P}m)" stroke="${drk(C.m, 0.6)}" stroke-width=".5"/><path d="M50 ${tip + 2}V52" ${ST(lit(C.m, 0.85), 0.7)}/>`;
  if (/thorn/.test(sh)) for (let i = 0; i < 4; i++) s += `<path d="M${50 + bw - 2 - i * 1.8} ${44 - i * 7}l3 -1-1.6 3z" fill="${lit(C.m, 0.4)}"/>`;
  if (/hook/.test(sh)) s += `<path d="M${50 - bw + 1} 46q-6 -4 -4 -12" fill="none" ${ST(lit(C.m, 0.3), 2)}/>`;
  if (/tide/.test(sh)) s += `<path d="M44 40q3-2 6 0t6 0" fill="none" ${ST(C.c2, 0.9)}/>`;
  if (R >= 2 || (it.look || {}).glow) s += `<path d="M50 ${tip}L${50 + bw} 46 50 54 ${50 - bw} 46Z" fill="none" ${ST(C.fa, 1.8)} opacity=".6" filter="url(#${P}bs)"/>`;
  s += `<rect x="47.6" y="54" width="4.8" height="20" rx="1" fill="${drk(C.wrap, 0.3)}"/>`;
  for (let y = 55; y < 73; y += 3) s += `<path d="M47.8 ${y}l4.4 2.4M52.2 ${y}l-4.4 2.4" ${ST(C.wrap, 0.9)}/>`;
  s += `<circle cx="50" cy="80" r="5.2" fill="none" stroke="url(#${P}c2)" stroke-width="2.2"/><path d="M50 85c-3 4 2 6 -1 10" fill="none" ${ST(C.c2, 1.1)} class="s120Sway"/>`;
  return `<g transform="rotate(34 50 50) translate(50 50) scale(1.22) translate(-50 -50)">${s}</g>`;
}
function face(P, fill, stroke) { return `<path d="M50 16C71 16 78 33 76 52 74 73 62 86 50 86 38 86 26 73 24 52 22 33 29 16 50 16Z" fill="${fill}" stroke="${stroke}" stroke-width=".7"/>`; }
function mask(P, C, it) {
  const L = it.look || {}, sh = String(L.shape || ""), x9 = String(L.x9 || ""), nm = (it.name || "").toLowerCase(), c1 = C.c1, c2 = C.c2, c3 = C.c3;
  const kind = /fox/.test(nm + x9) || sh === "fox" ? "fox" : sh === "oni" || /oni/.test(nm) ? "oni" : sh === "crow" ? "crow" : sh === "moth" ? "moth" : /half|wrap|shroud/.test(sh) ? "half" : /iron|guardian|lamellar|jaw|maw/.test(sh + x9) ? "iron" : /mourner/.test(x9) ? "mourner" : "full";
  const eyes = (y, c, sl) => sl ? `<path d="M33 ${y}q6-5 12 1q-6 2-12-1zM67 ${y}q-6-5-12 1q6 2 12-1z" fill="${c}"/>` : `<ellipse cx="39" cy="${y}" rx="5.5" ry="3" fill="${c}"/><ellipse cx="61" cy="${y}" rx="5.5" ry="3" fill="${c}"/>`;
  const glowEyes = (y) => RANK[it.rarity] >= 3 ? `<g opacity=".9" filter="url(#${P}bs)">${eyes(y, C.fa, true)}</g>` : "";
  if (kind === "fox") return `<path d="M27 34 22 6 42 22ZM73 34 78 6 58 22Z" fill="url(#${P}c1)" stroke="${drk(c1, 0.5)}" stroke-width=".6"/><path d="M28 28 25 12 37 22ZM72 28 75 12 63 22Z" fill="${c2}" opacity=".8"/>
${face(P, `url(#${P}c1)`, drk(c1, 0.5))}<path d="M50 60 44 70h12z" fill="${c3 || "#1a1618"}"/>${eyes(44, c3 || "#141014", true)}${glowEyes(44)}
<path d="M30 52q6 2 10 8M70 52q-6 2-10 8M33 58q5 1 8 6M67 58q-5 1-8 6" fill="none" ${ST(c2, 1.6)}/><path d="M50 20c-3 5 0 9 0 12 0-3 3-7 0-12z" fill="${c2}"/><path d="M44 78q6 3 12 0" fill="none" ${ST(c2, 1.2)}/>`;
  if (kind === "oni") return `<path d="M30 30C24 18 26 8 30 4 32 14 36 20 40 22ZM70 30C76 18 74 8 70 4 68 14 64 20 60 22Z" fill="url(#${P}c3)" stroke="${drk(c3, 0.5)}" stroke-width=".5"/>
${face(P, `url(#${P}c1)`, drk(c1, 0.5))}<path d="M30 38l16 6M70 38l-16 6" fill="none" ${ST(drk(c1, 0.6), 3)}/>${eyes(48, "#0c0808", true)}${glowEyes(48)}
<path d="M34 64q16 10 32 0q-4 14-16 14T34 64z" fill="#160a0a"/><path d="M38 66l3 6 3-5 3 6 3-6 3 6 3-6 3 5 3-6" fill="none" ${ST(c2, 1.2)}/><path d="M38 66l2 10M62 66l-2 10" ${ST("#f2ece0", 2)}/><path d="M50 50v8" ${ST(drk(c1, 0.5), 1.4)}/>`;
  if (kind === "crow") return `${face(P, `url(#${P}c1)`, drk(c1, 0.6))}<path d="M40 50 50 92 60 50Z" fill="url(#${P}c1)" stroke="${drk(c1, 0.7)}" stroke-width=".6"/><path d="M50 52V88" ${ST(lit(c1, 0.3), 0.8)}/>${eyes(42, c2, true)}${glowEyes(42)}<path d="M30 30q20-10 40 0" fill="none" ${ST(c2, 1.4)}/>`;
  if (kind === "moth") return `${face(P, `url(#${P}c1)`, drk(c1, 0.5))}<path d="M50 40C40 26 26 30 28 44 30 54 44 52 50 46 56 52 70 54 72 44 74 30 60 26 50 40Z" fill="url(#${P}c2)" opacity=".95"/><circle cx="38" cy="43" r="3" fill="#0c0810"/><circle cx="62" cy="43" r="3" fill="#0c0810"/>${glowEyes(43)}<path d="M50 50v24M44 70h12" fill="none" ${ST(drk(c1, 0.4), 1)}/>`;
  if (kind === "half") return `<path d="M50 16C71 16 78 33 76 52 74 73 62 86 50 86 38 86 26 73 24 52 22 33 29 16 50 16Z" fill="#d8c0a4" opacity=".18"/>${eyes(42, lit(C.fa, 0.3), true)}${glowEyes(42)}
<path d="M24 50Q50 44 76 50 74 74 62 86 50 88 38 86 26 74 24 50Z" fill="url(#${P}c1)" stroke="${drk(c1, 0.6)}" stroke-width=".6"/><path d="M27 58q23-5 46 0M30 67q20-4 40 0M35 76q15-3 30 0" fill="none" ${ST(c2, 1)} opacity=".8"/><path d="M50 49q-3 6 0 10 3-4 0-10z" fill="${lit(c1, 0.2)}" opacity=".6"/>${c3 ? `<path d="M24 50q-6 2-10 10M76 50q6 2 10 10" fill="none" ${ST(c3, 1.6)} class="s120Sway"/>` : ""}`;
  if (kind === "iron") return `${face(P, `url(#${P}c1)`, drk(c1, 0.6))}<path d="M26 40h48" ${ST(drk(c1, 0.5), 4)}/>${eyes(40, C.c4 || C.fa, true)}${glowEyes(40)}
${[54, 61, 68, 75].map((y, i) => `<path d="M${28 + i * 3} ${y}H${72 - i * 3}" ${ST(i % 2 ? C.c3 : lit(c1, 0.25), 3)}/>`).join("")}<circle cx="27" cy="50" r="2" fill="${C.c3}"/><circle cx="73" cy="50" r="2" fill="${C.c3}"/>`;
  if (kind === "mourner") return `${face(P, `url(#${P}c1)`, drk(c1, 0.4))}${eyes(44, "#1a1418", true)}<path d="M38 48v16M62 48v16" fill="none" ${ST(C.c3, 1.4)}/><path d="M38 48v16M62 48v16" fill="none" ${ST(C.c3, 3)} opacity=".5" filter="url(#${P}bs)"/><path d="M42 74q8-4 16 0" fill="none" ${ST(C.c4 || c2, 1.6)}/><path d="M36 26q14-8 28 0" fill="none" ${ST(c2, 1.4)}/><circle cx="50" cy="24" r="2.4" fill="${c2}"/>`;
  return `${face(P, `url(#${P}c1)`, drk(c1, 0.5))}${eyes(44, "#121016", false)}${glowEyes(44)}<path d="M50 52v12" ${ST(drk(c1, 0.4), 1)}/><path d="M34 30q16-8 32 0" fill="none" ${ST(c2, 1.4)}/>`;
}
function headband(P, C, it) {
  const L = it.look || {}, R = RANK[it.rarity] || 0;
  // original emblem: three peaks over a wave line (not any village symbol)
  const em = `<path d="M40 54l5-8 5 6 5-9 5 11" fill="none" ${ST(drk(C.c2, 0.6), 1.6)}/><path d="M39 58q3-2 5.5 0t5.5 0 5.5 0 5.5 0" fill="none" ${ST(drk(C.c2, 0.6), 1.3)}/>`;
  let s = `<path d="M8 50Q50 40 92 50L92 60Q50 50 8 60Z" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.5)}" stroke-width=".6"/>`;
  if (L.tails !== false) s += `<path class="s120Sway" d="M10 56c-4 8 0 18-4 28l4 1c3-9 0-18 4-27z" fill="url(#${P}c1)"/><path class="s120Sway" d="M14 56c0 9 6 16 4 26l4 0c2-10-4-17-4-26z" fill="url(#${P}c1)" style="animation-delay:-1s"/>`;
  s += `<rect x="31" y="40" width="38" height="24" rx="3" fill="url(#${P}m)" stroke="${drk(C.m, 0.55)}" stroke-width=".7"/><rect x="31" y="40" width="38" height="24" rx="3" fill="${C.c2}" opacity=".35"/>`;
  for (const [x, y] of [[34, 43], [66, 43], [34, 61], [66, 61]]) s += `<circle cx="${x}" cy="${y}" r="1" fill="${drk(C.m, 0.5)}"/>`;
  s += em + `<path d="M33 42h20" ${ST("#fff", 0.6)} opacity=".5"/>`;
  if (R >= 3) s += `<g filter="url(#${P}bs)" opacity=".7"><path d="M40 54l5-8 5 6 5-9 5 11" fill="none" ${ST(C.fa, 1.6)}/></g>`;
  return s;
}
function acc(P, C, it) {
  const k = String((it.look || {}).kind || ""), R = RANK[it.rarity] || 0, gl = R >= 3 ? `filter="url(#${P}bs)"` : "";
  if (/fang|hoops/.test(k)) { const one = (x) => `<path d="M${x} 24v8" ${ST(C.c1, 1.4)}/><circle cx="${x}" cy="${/hoops/.test(k) ? 44 : 34}" r="${/hoops/.test(k) ? 10 : 3}" fill="${/hoops/.test(k) ? "none" : `url(#${P}c1)`}" stroke="url(#${P}c1)" stroke-width="2.2"/>${/fang/.test(k) ? `<path d="M${x - 4} 37c2 14 4 22 4 30 0-8 2-16 4-30z" fill="url(#${P}c2)" stroke="${drk(C.c2, 0.5)}" stroke-width=".5"/>` : `<circle cx="${x}" cy="54" r="2.4" fill="${C.c2}"/>`}`; return one(36) + one(64); }
  if (/belt/.test(k)) return `<path d="M10 46Q50 56 90 46V56Q50 66 10 56Z" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.5)}" stroke-width=".6"/><rect x="44" y="49" width="12" height="11" rx="1.5" fill="none" stroke="url(#${P}c2)" stroke-width="2"/>${[22, 66].map((x) => `<rect x="${x}" y="56" width="13" height="16" rx="2.5" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.6)}" stroke-width=".6"/><path d="M${x} 61h13" ${ST(C.c2, 1.2)}/><circle cx="${x + 6.5}" cy="64" r="1.4" fill="${C.c2}"/>`).join("")}${/tool/.test(k) ? `<path d="M40 60l-4 18M60 60l4 18" ${ST(lit(C.c2, 0.3), 2)}/>` : ""}`;
  if (/scarf|sash/.test(k)) return `<path d="M24 34Q50 46 76 34Q78 44 72 48Q50 58 28 48Q22 44 24 34Z" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.5)}" stroke-width=".6"/><path class="s120Sway" d="M64 46c6 10 2 22 10 36l-9 3c-6-14-2-26-9-36z" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.5)}" stroke-width=".6"/><path d="M60 80l8-2M62 74l8-2" ${ST(C.c2, 1.4)}/><path d="M28 40q22 10 44 0" fill="none" ${ST(lit(C.c1, 0.35), 0.8)}/>`;
  if (/bracer/.test(k)) { const one = (x, r) => `<g transform="rotate(${r} ${x} 52)"><path d="M${x - 9} 30h18l-2 44h-14z" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.5)}" stroke-width=".6"/>${[36, 44, 52, 60, 68].map((y) => `<path d="M${x - 9} ${y}l18 -3" ${ST(drk(C.c1, 0.25), 1)}/>`).join("")}<rect x="${x - 10}" y="46" width="20" height="5" fill="url(#${P}c2)"/></g>`; return one(36, -12) + one(64, 12); }
  if (/pin/.test(k)) { let p = ""; for (let i = 0; i < 6; i++) p += `<ellipse cx="50" cy="20" rx="4" ry="9" fill="url(#${P}c2)" stroke="${drk(C.c2, 0.4)}" stroke-width=".4" transform="rotate(${i * 60} 50 28)"/>`; return `<path d="M50 34 50 92" ${ST(C.c1, 2.4)}/><path d="M50 34V92" ${ST(lit(C.c1, 0.4), 0.6)}/>${p}<circle cx="50" cy="28" r="4" fill="${C.c3}"/><path class="s120Sway" d="M56 34c4 8 2 14 6 22M58 34c6 6 6 12 10 18" fill="none" ${ST(C.c3, 0.8)}/><circle cx="62" cy="57" r="1.6" fill="${C.c3}"/><circle cx="68" cy="53" r="1.6" fill="${C.c3}"/>`; }
  if (/bow/.test(k)) return `<path d="M50 50C36 30 16 32 18 46 20 58 38 56 50 50ZM50 50C64 30 84 32 82 46 80 58 62 56 50 50Z" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.4)}" stroke-width=".7"/><path class="s120Sway" d="M47 52 38 86h7l5-28 5 28h7L53 52z" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.4)}" stroke-width=".6"/><rect x="45" y="45" width="10" height="11" rx="2" fill="url(#${P}c2)"/><path d="M24 44q10-6 22 4M76 44q-10-6-22 4" fill="none" ${ST(C.c2, 1)}/>`;
  if (/pauldron|oyoroi/.test(k)) { let s = ""; for (let i = 0; i < 4; i++) s += `<path d="M22 ${28 + i * 11}Q50 ${16 + i * 11} 78 ${28 + i * 11}L76 ${38 + i * 11}Q50 ${26 + i * 11} 24 ${38 + i * 11}Z" fill="url(#${P}c1)" stroke="url(#${P}c2)" stroke-width="1.4"/>`; for (let i = 0; i < 4; i++) s += `<circle cx="${30 + i * 13}" cy="${36 + (i % 2) * 2}" r="1.3" fill="${C.c2}"/>`; return s + `<path d="M30 76q20 8 40 0" fill="none" ${ST(C.c3 || C.c2, 2)}/>`; }
  if (/chain|beads|rope/.test(k)) {
    let s = "", n = 15; for (let i = 0; i <= n; i++) { const t = i / n, x = 20 + t * 60, y = 26 + Math.sin(t * Math.PI) * 38;
      s += /chain/.test(k) ? `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="3.2" ry="2" fill="none" stroke="url(#${P}c1)" stroke-width="1.6" transform="rotate(${f1((t - 0.5) * 120)} ${f1(x)} ${f1(y)})"/>` : /rope/.test(k) ? "" : `<circle cx="${f1(x)}" cy="${f1(y)}" r="3" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.5)}" stroke-width=".4"/>`; }
    if (/rope/.test(k)) s += `<path d="M18 26Q50 92 82 26" fill="none" ${ST(C.c1, 6)}/><path d="M18 26Q50 92 82 26" fill="none" stroke="${drk(C.c1, 0.3)}" stroke-width="5" stroke-dasharray="1.4 2.6"/>${[34, 50, 66].map((x) => `<path d="M${x} ${x === 50 ? 62 : 52}l-3 12 6 -4 3 8" fill="#f4f0e4" stroke="${C.c2}" stroke-width=".5"/>`).join("")}`;
    s += `<g ${gl}></g><circle cx="50" cy="72" r="7" fill="url(#${P}c2)" stroke="${drk(C.c2, 0.5)}" stroke-width=".8"/><path d="M50 67l5 5-5 5-5-5z" fill="${C.fa}" opacity=".9"/>`;
    if (R >= 3) s += `<path d="M50 67l5 5-5 5-5-5z" fill="${C.fa}" filter="url(#${P}bs)"/>`;
    return s;
  }
  if (/scroll/.test(k)) return scrollArt(P, C, /seal/.test(k));
  // generic: medallion with an original sigil
  return `<path d="M30 22Q50 50 70 22" fill="none" ${ST(C.c2, 1.6)}/><circle cx="50" cy="60" r="18" fill="url(#${P}c1)" stroke="url(#${P}c2)" stroke-width="2.4"/><circle cx="50" cy="60" r="11" fill="none" stroke="${C.c2}" stroke-width=".8"/><path d="M50 49l4 11-4 11-4-11z" fill="${C.fa}"/>`;
}
function scrollArt(P, C, seal, open) {
  if (open) return `<rect x="22" y="22" width="56" height="58" fill="#efe4c8" stroke="${drk("#efe4c8", 0.4)}" stroke-width=".6"/><rect x="16" y="17" width="68" height="7" rx="3.5" fill="url(#${P}c1)"/><rect x="16" y="78" width="68" height="7" rx="3.5" fill="url(#${P}c1)"/>
<circle cx="50" cy="51" r="13" fill="none" ${ST(C.c2, 2)}/><circle cx="50" cy="51" r="8" fill="none" ${ST(C.c2, 1)}/>${[0, 1, 2, 3, 4].map((i) => `<circle cx="${f1(50 + Math.cos(i * 1.2566 - 1.57) * 13)}" cy="${f1(51 + Math.sin(i * 1.2566 - 1.57) * 13)}" r="2.2" fill="${C.c3}"/>`).join("")}<path d="M30 30h12M58 30h12M30 72h40" ${ST("#6a5a46", 1.2)} opacity=".7"/>`;
  return `<g transform="rotate(-24 50 52)"><rect x="18" y="40" width="64" height="22" rx="11" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.5)}" stroke-width=".6"/><ellipse cx="82" cy="51" rx="5" ry="11" fill="url(#${P}c2)"/><ellipse cx="82" cy="51" rx="2" ry="5" fill="${drk(C.c2, 0.4)}"/><rect x="12" y="44" width="8" height="14" rx="2" fill="url(#${P}c2)"/>
<path d="M36 40v22M58 40v22" ${ST(C.c2, 2)}/>${seal ? `<rect x="42" y="36" width="10" height="30" fill="#f4ecd8" stroke="${C.c2}" stroke-width=".6"/><path d="M44 42h6M44 47h6M44 52l6 4M44 60h6" ${ST("#b02a30", 1)}/>` : ""}</g>`;
}
function figure(P, C, pose, fill, rim) {
  const PO = {
    stand: { h: [50, 25], l: [[[50, 33], [50, 58]], [[50, 37], [41, 54]], [[50, 37], [59, 54]], [[50, 58], [44, 84]], [[50, 58], [56, 84]]] },
    power: { h: [50, 25], l: [[[50, 33], [50, 58]], [[50, 37], [35, 50], [32, 58]], [[50, 37], [65, 50], [68, 58]], [[50, 58], [40, 84]], [[50, 58], [60, 84]]] },
    bow: { h: [60, 40], l: [[[48, 60], [57, 44]], [[56, 46], [60, 60]], [[48, 60], [45, 84]], [[48, 60], [53, 84]]] },
    hop: { h: [50, 20], l: [[[50, 28], [50, 52]], [[50, 32], [38, 18]], [[50, 32], [62, 18]], [[50, 52], [41, 62], [44, 74]], [[50, 52], [59, 66]]] },
    meditate: { h: [50, 36], l: [[[50, 44], [50, 64]], [[50, 48], [40, 60], [50, 66]], [[50, 48], [60, 60], [50, 66]], [[50, 64], [34, 72], [56, 74]], [[50, 64], [66, 72], [44, 74]]] },
    salute: { h: [50, 25], l: [[[50, 33], [50, 58]], [[50, 37], [41, 54]], [[50, 37], [61, 32], [56, 22]], [[50, 58], [44, 84]], [[50, 58], [56, 84]]] },
    flex: { h: [50, 25], l: [[[50, 33], [50, 58]], [[50, 37], [36, 38], [36, 26]], [[50, 37], [64, 38], [64, 26]], [[50, 58], [40, 84]], [[50, 58], [60, 84]]] },
  }[pose] || null;
  const p = PO || { h: [50, 25], l: [] };
  const pl = p.l.map((pts) => `<polyline points="${pts.map((q) => q.join(",")).join(" ")}" fill="none" ${ST(fill, 7)}/>`).join("");
  const rl = p.l.map((pts) => `<polyline points="${pts.map((q) => q.join(",")).join(" ")}" fill="none" ${ST(rim, 9)}/>`).join("");
  const torso = /^(stand|power|salute|flex)$/.test(pose) ? `<path d="M41 35Q50 31 59 35L57 60H43Z" fill="${fill}"/><path d="M41 35Q50 31 59 35L57 60H43Z" fill="none" ${ST(rim, 2)}/>` : "";
  return `<g opacity=".95">${rl}${torso}<circle cx="${p.h[0]}" cy="${p.h[1]}" r="7.6" fill="${rim}"/></g>${pl}${torso ? torso.split('<path d="M41 35Q50 31 59 35L57 60H43Z" fill="none"')[0] : ""}<circle cx="${p.h[0]}" cy="${p.h[1]}" r="6.6" fill="${fill}"/><path d="M${p.h[0] - 6.4} ${p.h[1] - 1}h12.8" ${ST(C.fa, 1.6)}/>`;
}
function auraArt(P, C, it, F) {
  const st = String((it.look || {}).style || ""), a = C.c1, b = C.c2;
  let s = `<g class="s120Lick" filter="url(#${P}bs)" opacity=".9">`;
  for (let i = 0; i < 7; i++) { const x = 26 + i * 8, h = 42 + ((i * 37) % 23); s += `<path d="M${x - 6} 90C${x - 8} ${90 - h * 0.5} ${x + 2} ${90 - h * 0.6} ${x} ${90 - h}C${x + 7} ${90 - h * 0.55} ${x + 8} ${90 - h * 0.3} ${x + 6} 90Z" fill="${i % 2 ? a : b}" opacity=".75"/>`; }
  s += `</g><ellipse cx="50" cy="88" rx="26" ry="5" fill="none" ${ST(b, 1.4)} opacity=".9"/><ellipse cx="50" cy="88" rx="18" ry="3" fill="none" ${ST(a, 1)}/>`;
  s += figure(P, C, "power", "#07060a", lit(a, 0.15));
  if (/frost|winter/.test(st + it.id)) for (let i = 0; i < 8; i++) s += `<path d="M${22 + i * 8} ${20 + (i % 3) * 10}l2 4-2 4-2-4z" fill="${b}" opacity=".9"/>`;
  if (/petal/.test(st)) for (let i = 0; i < 9; i++) s += `<ellipse cx="${24 + i * 7}" cy="${30 + ((i * 13) % 20)}" rx="2.4" ry="1.1" fill="${i % 2 ? a : b}" transform="rotate(${i * 40} ${24 + i * 7} ${30 + ((i * 13) % 20)})"/>`;
  if (/storm/.test(st)) s += `<path d="M28 24l6 8-4 2 6 10M72 22l-6 8 4 2-6 10" fill="none" ${ST(b, 1.2)}/>`;
  if (/void/.test(st)) s += `<circle cx="50" cy="48" r="30" fill="none" ${ST(a, 3)} opacity=".6"/><circle cx="50" cy="48" r="30" fill="none" ${ST(b, 0.6)}/>`;
  if (/gold/.test(st)) s += [30, 42, 58, 70].map((x) => `<rect x="${x - 1.5}" y="10" width="3" height="78" fill="${b}" opacity=".25"/>`).join("");
  if (/leaf/.test(st)) for (let i = 0; i < 6; i++) s += `<path d="M${26 + i * 10} ${28 + (i % 2) * 14}c3-3 7-1 8 0-2 3-6 4-8 0z" fill="${i % 2 ? a : b}"/>`;
  if (/ink/.test(st)) s += `<path d="M22 86c10-6 22-2 30-6s18 2 26-2" fill="none" ${ST(lit(a, 0.4), 2.4)} opacity=".6"/>`;
  return s;
}
function transformArt(P, C, it) {
  const a = C.c1, b = C.c2, st = String((it.look || {}).style || "");
  let s = `<circle cx="50" cy="48" r="32" fill="${a}" opacity=".25" filter="url(#${P}bl)"/>`;
  for (let i = 0; i < 10; i++) { const ang = i / 10 * 6.283; s += `<path d="M${f1(50 + Math.cos(ang) * 14)} ${f1(50 + Math.sin(ang) * 18)}L${f1(50 + Math.cos(ang + 0.15) * 40)} ${f1(50 + Math.sin(ang + 0.15) * 42)}" ${ST(i % 2 ? a : b, 1.2)} opacity=".7"/>`; }
  s += figure(P, C, "power", st === "shadow" ? "#040406" : lit(a, 0.2), st === "shadow" ? b : lit(b, 0.2));
  s += `<g filter="url(#${P}bs)">${figure(P, C, "power", "none", "none")}</g><path d="M44 46l6 4 6-4M47 64l3 6 3-6" fill="none" ${ST(st === "shadow" ? b : "#fff", 1)}/>`;
  return s;
}
function chakraArt(P, C, it) {
  const a = C.c1, b = C.c2; let s = `<circle cx="50" cy="52" r="30" fill="${a}" opacity=".35" filter="url(#${P}bl)"/><circle cx="50" cy="52" r="20" fill="url(#${P}c1)"/>`;
  s += `<g class="s120Spin" fill="none" stroke-linecap="round">`; for (let i = 0; i < 3; i++) s += `<path d="M50 52m-6 0a6 6 0 0 1 12 0 12 12 0 0 1-24 0 18 18 0 0 1 36 0" stroke="${i ? b : lit(a, 0.6)}" stroke-width="${2.2 - i * 0.5}" transform="rotate(${i * 120} 50 52)" opacity=".9"/>`; s += `</g>`;
  s += `<circle cx="50" cy="52" r="5" fill="${lit(b, 0.6)}"/><circle cx="44" cy="44" r="4" fill="#fff" opacity=".35"/>`;
  for (let i = 0; i < 8; i++) { const ang = i / 8 * 6.283; s += `<path d="M${f1(50 + Math.cos(ang) * 24)} ${f1(52 + Math.sin(ang) * 24)}L${f1(50 + Math.cos(ang) * 32)} ${f1(52 + Math.sin(ang) * 32)}" ${ST(i % 2 ? a : b, 1.6)}/>`; }
  return s;
}
function trailArt(P, C, it) {
  const st = String((it.look || {}).style || ""), a = C.c1; let s = "";
  const steps = [[30, 80, -14], [44, 66, 10], [54, 50, -12], [66, 36, 12]];
  for (const [x, y, r] of steps) s += `<g transform="rotate(${r} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="4.2" ry="7" fill="${a}" opacity=".9"/><ellipse cx="${x}" cy="${y - 10}" rx="3.4" ry="2.6" fill="${a}" opacity=".9"/></g><ellipse cx="${x}" cy="${y + 2}" rx="9" ry="3" fill="${a}" opacity=".35" filter="url(#${P}bs)"/>`;
  s += `<path d="M20 90C36 78 46 64 74 26" fill="none" ${ST(lit(a, 0.4), 1)} stroke-dasharray="2 4" opacity=".8"/>`;
  if (/ink/.test(st)) s = s.replace(/fill="#1a1a22"/g, `fill="#0a0a10"`) + `<path d="M22 88c8-4 12 0 18-4" fill="none" ${ST(C.fa, 1.6)}/>`;
  return s;
}
function titleArt(P, C, it) {
  return `<path d="M50 12v10" ${ST(C.c2, 1.2)}/><path d="M44 22l6-8 6 8" fill="none" ${ST(C.c2, 1.2)}/><rect x="24" y="22" width="52" height="62" rx="2" fill="url(#${P}c1)" stroke="url(#${P}c2)" stroke-width="2.4"/>
<rect x="29" y="27" width="42" height="52" fill="none" stroke="${C.c2}" stroke-width=".6" opacity=".8"/><path d="M42 36c4 0 10-1 16-3M44 44l12 0M50 38v26M42 54c5 2 11 2 16-1M44 64q6 4 12 0" fill="none" ${ST(C.c3, 2.2)}/>
<path d="M24 84l-4 8M76 84l4 8" ${ST(C.c2, 1.4)}/><circle cx="20" cy="92" r="1.6" fill="${C.fa}"/><circle cx="80" cy="92" r="1.6" fill="${C.fa}"/>`;
}
function emoteArt(P, C, it) {
  const L = it.look || {}, an = String(L.anim || "stand"), fx = String(L.fx || "none"), a = hex(L.c1, C.fa);
  let s = "";
  if (an === "spin") s += `<g class="s120Spin">${[0, 1, 2].map((i) => `<ellipse cx="50" cy="${40 + i * 14}" rx="${22 - i * 2}" ry="5" fill="none" ${ST(a, 1.2)} opacity="${0.8 - i * 0.2}"/>`).join("")}</g>`;
  if (fx === "fire") s += `<g filter="url(#${P}bs)">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const ang = i / 8 * 6.283, x = 50 + Math.cos(ang) * 30, y = 86 + Math.sin(ang) * 5; return `<path d="M${f1(x - 4)} ${f1(y)}c0-8 4-10 4-16 3 6 4 10 4 16z" fill="${i % 2 ? a : lit(a, 0.4)}"/>`; }).join("")}</g>`;
  s += figure(P, C, { bow: "bow", hop: "hop", meditate: "meditate", salute: "salute", flex: "flex" }[an] || "stand", "#0a090c", lit(C.fa, 0.1));
  if (fx === "leaves") for (let i = 0; i < 6; i++) s += `<path d="M${26 + i * 10} ${70 + (i % 2) * 8}c3-3 7-1 8 0-2 3-6 4-8 0z" fill="${a}"/>`;
  if (fx === "smoke") s += `<g filter="url(#${P}bl)" opacity=".8">${[30, 50, 70].map((x) => `<circle cx="${x}" cy="80" r="10" fill="${a}"/>`).join("")}</g>`;
  if (fx === "sparks") for (let i = 0; i < 10; i++) s += `<circle cx="${22 + ((i * 29) % 56)}" cy="${18 + ((i * 17) % 40)}" r="1.2" fill="${a}"/>`;
  return s;
}
function wtrailArt(P, C, it) {
  return `<path d="M14 72C26 30 64 14 88 22 62 26 36 44 24 80Z" fill="url(#${P}c1)" opacity=".85"/><path d="M18 74C30 38 62 22 84 24" fill="none" ${ST(C.c2, 1.4)}/><path d="M14 72C26 30 64 14 88 22" fill="none" ${ST(C.c1, 5)} opacity=".45" filter="url(#${P}bs)"/>
<g transform="rotate(48 64 40) translate(14 -12) scale(.62)">${blade(P, C, { k: 3, w: 3, tip: 8, g: 60 })}${hilt(P, C, { g: 60, hl: 20 })}</g>`;
}
function weffectArt(P, C, it) {
  const st = String((it.look || {}).style || ""), a = C.c1; let s = `<g transform="rotate(40 50 52)">${blade(P, C, { k: 2, w: 3.4, tip: 8, g: 62, glowLine: true, line: a, aura: true })}${hilt(P, C, { g: 62, hl: 22 })}</g>`;
  for (let i = 0; i < 12; i++) { const t = i / 12, x = 30 + t * 44, y = 74 - t * 46; if (/sparks/.test(st)) s += `<path d="M${f1(x)} ${f1(y)}l${f1(4 + (i % 3) * 2)} ${f1(-2 + (i % 2) * 4)}" ${ST(a, 1)}/>`; else if (/embers/.test(st)) s += `<circle cx="${f1(x + 4)}" cy="${f1(y - 3)}" r="${1 + (i % 3) * 0.5}" fill="${i % 2 ? a : lit(a, 0.5)}" class="s120Up" style="animation-delay:-${i * 0.4}s"/>`; else s += `<path d="M${f1(x + 4)} ${f1(y - 5)}l1.6 3-1.6 3-1.6-3z" fill="${lit(a, 0.4)}"/>`; }
  return s;
}
function displayArt(P, C, it) {
  const k = String((it.look || {}).kind || "katana");
  if (k === "staff") return `<g transform="rotate(30 50 52)"><rect x="48.4" y="14" width="3.2" height="80" rx="1.4" fill="url(#${P}c1)"/><circle cx="50" cy="14" r="8" fill="none" stroke="url(#${P}c2)" stroke-width="2"/>${[0, 1, 2, 3].map((i) => `<circle cx="${42 + i * 5.3}" cy="${20 - (i % 2) * 3}" r="2.4" fill="none" stroke="${C.c2}" stroke-width="1.2"/>`).join("")}</g>`;
  if (k === "fan") { let s = ""; for (let i = 0; i < 9; i++) s += `<path d="M50 80L${f1(50 + Math.cos(3.6 + i * 0.27) * 40)} ${f1(80 + Math.sin(3.6 + i * 0.27) * 40)}L${f1(50 + Math.cos(3.6 + (i + 1) * 0.27) * 40)} ${f1(80 + Math.sin(3.6 + (i + 1) * 0.27) * 40)}Z" fill="${i % 2 ? `url(#${P}c1)` : `url(#${P}c2)`}" stroke="${drk(C.c1, 0.5)}" stroke-width=".4"/>`; return s + `<circle cx="50" cy="80" r="3" fill="${C.fa}"/><path d="M28 56Q50 40 72 56" fill="none" ${ST(C.fa, 1)} opacity=".8"/>`; }
  const sheath = (r) => `<g transform="rotate(${r} 50 52)"><rect x="47" y="10" width="6" height="56" rx="2.6" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.6)}" stroke-width=".5"/>${[24, 44].map((y) => `<rect x="46.6" y="${y}" width="6.8" height="2.4" fill="url(#${P}c2)"/>`).join("")}${hilt(P, C, { g: 64, hl: 20, guard: "round" })}</g>`;
  return k === "twin" ? sheath(-30) + sheath(30) : sheath(40);
}
function hairArt(P, C, it) {
  const st = String((it.look || {}).style || "") + " " + (it.name || "").toLowerCase(), c = "#2a2230", rim = C.fa;
  const head = `<ellipse cx="50" cy="56" rx="15" ry="17" fill="#e3c6a6" opacity=".22"/>`;
  let body;
  if (/flow|veil|mane|hime|court|long|locs/.test(st)) body = `M30 46C28 22 40 14 50 14S72 22 70 46C72 62 74 76 78 90 68 84 64 74 64 60 62 50 58 44 50 42 42 44 38 50 36 60 36 74 32 84 22 90 26 76 28 62 30 46Z`;
  else if (/topknot|crown|tail|twin|braid/.test(st)) body = `M32 52C30 30 40 22 50 22S70 30 68 52C64 44 58 40 50 40S36 44 32 52ZM44 22C42 12 46 6 50 6S58 12 56 22Z`;
  else body = `M30 54 26 34 36 38 34 20 44 30 48 10 54 28 64 14 64 32 76 28 70 44 76 52C66 44 58 40 50 40S36 46 30 54Z`;
  let s = head + `<path d="${body}" fill="none" ${ST(rim, 2.4)} opacity=".7" filter="url(#${P}bs)"/><path d="${body}" fill="${c}" stroke="${lit(c, 0.25)}" stroke-width=".6"/>`;
  s += `<path d="M40 26q6-6 14-4M38 34q4-4 10-4" fill="none" ${ST(lit(c, 0.45), 1)} opacity=".8"/>`;
  if (/twin/.test(st)) s += `<path class="s120Sway" d="M32 44c-8 10-6 28-10 44M68 44c8 10 6 28 10 44" fill="none" ${ST(c, 6)}/>`;
  if (/braid|crown/.test(st)) s += `<path d="M33 40q17-8 34 0" fill="none" stroke="${lit(c, 0.3)}" stroke-width="4" stroke-dasharray="3 1.6"/>`;
  return s;
}
function hairColorArt(P, C, it) {
  const a = C.c1;
  return `<path d="M28 70C22 44 34 20 52 16 66 14 76 24 74 40 72 56 60 64 52 80 48 70 42 60 44 48 36 54 32 62 28 70Z" fill="url(#${P}c1)" stroke="${drk(a, 0.5)}" stroke-width=".6"/><path d="M40 30q10-8 22-6M36 44q8-10 18-12M50 58q6-12 16-16" fill="none" ${ST(lit(a, 0.5), 1.2)} opacity=".8"/>
<path d="M70 62c4 7 8 11 8 15a8 8 0 0 1-16 0c0-4 4-8 8-15z" fill="url(#${P}c1)" stroke="${lit(a, 0.5)}" stroke-width=".6"/><ellipse cx="67" cy="77" rx="2" ry="3" fill="#fff" opacity=".45"/>`;
}
function eyesArt(P, C, it) {
  const a = C.c1, gl = +((it.look || {}).glow) || 0; // plain ringed iris (original; no tomoe or patterns from any series)
  return `<path d="M10 52C24 30 76 30 90 52 76 74 24 74 10 52Z" fill="#eef0f4" stroke="#1a1418" stroke-width="2"/><circle cx="50" cy="52" r="16" fill="url(#${P}c1)"/>
<circle cx="50" cy="52" r="16" fill="none" stroke="${drk(a, 0.5)}" stroke-width="1.4"/><circle cx="50" cy="52" r="10" fill="none" stroke="${lit(a, 0.5)}" stroke-width=".8" opacity=".8"/><circle cx="50" cy="52" r="5.5" fill="#0c0a0e"/><circle cx="45" cy="47" r="3" fill="#fff" opacity=".9"/>
${gl ? `<circle cx="50" cy="52" r="20" fill="none" ${ST(a, 3)} opacity=".6" filter="url(#${P}bs)"/>` : ""}<path d="M10 52C24 30 76 30 90 52" fill="none" ${ST("#0e0a0c", 3)}/>`;
}
function markingArt(P, C, it) {
  const k = String((it.look || {}).kind || ""), a = C.c1;
  let m = "";
  if (k === "whiskers") m = `<path d="M28 58l12 1M28 64l12-1M28 70l12-3M72 58l-12 1M72 64l-12-1M72 70l-12-3" ${ST(a, 1.8)}/>`;
  else if (k === "fangs") m = `<path d="M34 50l6 14 2-14M66 50l-6 14-2-14" fill="${a}"/>`;
  else if (k === "diamond") m = `<path d="M50 22l5 7-5 7-5-7z" fill="${a}"/>`;
  else m = `<path d="M30 46l14 4M30 54l14 2M70 46l-14 4M70 54l-14 2" ${ST(a, 2.4)}/>`;
  return `${face(P, "#e4c8a8", "#a8866a")}<ellipse cx="40" cy="44" rx="4" ry="2.4" fill="#1a1418"/><ellipse cx="60" cy="44" rx="4" ry="2.4" fill="#1a1418"/><path d="M46 72q4 2 8 0" fill="none" ${ST("#8a5a4a", 1.2)}/><path d="M30 26q20-14 40 0" fill="none" ${ST("#2a2230", 6)}/>${m}`;
}
function outfitArt(P, C, it) {
  return `<path d="M24 62h52l6 16H18z" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.5)}" stroke-width=".6"/><path d="M28 46h44l4 16H24z" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.5)}" stroke-width=".6"/><path d="M34 26h32l-3 6 7 4v10H30V36l7-4z" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.5)}" stroke-width=".6"/>
<path d="M44 26l6 8 6-8" fill="none" ${ST(lit(C.c1, 0.4), 1)}/><path d="M24 62h52M28 46h44" ${ST(lit(C.c1, 0.3), 0.8)}/><circle cx="70" cy="30" r="5" fill="${C.fa}" opacity=".8"/>`;
}
function cloakArt(P, C, it) {
  const L = it.look || {}, nm = ((it.name || "") + " " + (it.desc || "")).toLowerCase(), R = RANK[it.rarity] || 0;
  const vest = /vest|plate|armou?r|cuirass|harness|bib/.test(nm) || +L.vest > 0, hood = L.collar === "hood" || /hood/.test(nm), up = !!L.hoodUp || /hood up/.test(nm), high = L.collar === "high" || /high.collar|high-collar/.test(nm);
  const c1 = C.c1, trim = C.trim, s0 = drk(c1, 0.6), rimc = mix(lit(c1, 0.35), C.fa, 0.35);
  let s = "";
  if (hood && !up) s += `<path d="M36 24Q50 34 64 24 62 40 50 42 38 40 36 24Z" fill="url(#${P}c1)" stroke="${s0}" stroke-width=".6"/>`;
  if (vest) {
    s += `<path d="M32 22Q50 30 68 22L76 30 74 56 70 82H30L26 56 24 30Z" fill="url(#${P}c1)" stroke="${rimc}" stroke-width=".9"/><path d="M24 30q-6 4-6 14l8 4M76 30q6 4 6 14l-8 4" fill="url(#${P}c2)" stroke="${drk(C.c2, 0.5)}" stroke-width=".6"/>`;
    s += [44, 56, 68].map((y) => `<path d="M28 ${y}Q50 ${y + 4} 72 ${y}" fill="none" ${ST(trim, 1.4)} opacity=".85"/>`).join("");
    if (/pouch/.test(nm)) s += [32, 46, 60].map((x) => `<rect x="${x}" y="58" width="9" height="10" rx="1.4" fill="url(#${P}c2)" stroke="${s0}" stroke-width=".4"/>`).join("");
  } else {
    s += `<path d="M36 22Q50 28 64 22L80 32 88 58 80 62 72 44 80 92H20L28 44 20 62 12 58 20 32Z" fill="url(#${P}c1)" stroke="${rimc}" stroke-width=".9"/>`;
    s += `<path d="M50 28V92" ${ST(drk(c1, 0.45), 1.4)}/><path d="M44 26 50 40 56 26" fill="none" ${ST(trim, 2)}/>`;
    s += `<path d="M21 90H79" ${ST(trim, 3)}/><path d="M20 60l-8-3M80 60l8-3" ${ST(trim, 2)}/>`;
    if (+L.open > 0.4) s += `<path d="M47 40 44 92M53 40 56 92" ${ST(trim, 1.6)}/>`;
    s += `<path d="M30 52q4 18 0 36M70 52q-4 18 0 36" fill="none" ${ST(lit(c1, 0.25), 0.8)} opacity=".6"/>`;
  }
  if (high) s += `<path d="M38 22l-2-10 14 6 14-6-2 10Q50 30 38 22Z" fill="url(#${P}c2)" stroke="${drk(C.c2, 0.5)}" stroke-width=".6"/>`;
  if (up) s += `<path d="M34 34C32 16 40 8 50 8S68 16 66 34Q60 26 50 26T34 34Z" fill="url(#${P}c1)" stroke="${s0}" stroke-width=".7"/><ellipse cx="50" cy="30" rx="9" ry="6" fill="#06050a"/>`;
  if (/sash|belt/.test(nm)) s += `<path d="M28 54Q50 60 72 54V60Q50 66 28 60Z" fill="url(#${P}c3)"/>`;
  // rank detail (original motifs only): rising flame hem on epic+, a chest sigil on legendary+
  if (/flame|ember|cinder/.test(nm)) for (let i = 0; i < 5; i++) { const x = 32 + i * 9, y = vest ? 81 : 91; s += `<path d="M${x - 4} ${y}c-2-5 1-8 1-13 2 3 3 5 4 4 0-3 1-6 0-10 4 4 5 12 2 19z" fill="${i % 2 ? C.fa : lit(C.fa, 0.35)}" opacity=".92"/>`; }
  else if (R >= 3) s += `<path d="M${vest ? "30 81H70" : "26 89H74"}" ${ST(C.fa, 1.6)} opacity=".95"/><path d="M${vest ? "30 81H70" : "26 89H74"}" ${ST(C.fa, 4)} opacity=".45" filter="url(#${P}bs)"/>`;
  if (/wave|tide/.test(nm)) s += `<path d="M28 80q5-3 10 0t10 0 10 0 10 0 6 0" fill="none" ${ST(lit(c1, 0.6), 1)}/>`;
  if (/cloud|storm/.test(nm) && !vest) s += `<path d="M30 70c3-4 8-3 9 0 3-3 8-1 7 3H30zM56 50c3-4 8-3 9 0 3-3 8-1 7 3H56z" fill="${lit(c1, 0.7)}" opacity=".7"/>`;
  if (/blossom|sakura|leaf/.test(nm)) for (let i = 0; i < 5; i++) s += `<circle cx="${32 + i * 9}" cy="${52 + (i % 2) * 14}" r="2.2" fill="${C.fa}"/>`;
  if (R >= 4) s += `<path d="M50 44l5 7-5 9-5-9z" fill="${C.fa}"/><path d="M50 44l5 7-5 9-5-9z" fill="${C.fa}" filter="url(#${P}bs)"/>`;
  return s;
}
function utilArt(P, C, it) {
  if (it.type === "clanspin" || it.type === "elementspin") return scrollArt(P, C, false, true);
  if (it.type === "namechange") return scrollArt(P, C, false, true) + `<g transform="rotate(-38 70 60)"><rect x="66" y="30" width="5" height="40" rx="1.6" fill="#5a3a26"/><path d="M66 70h5l-2.5 10z" fill="#141016"/></g>`;
  if (it.type === "slot") return `<rect x="22" y="44" width="56" height="40" rx="3" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.5)}" stroke-width=".7"/><rect x="18" y="34" width="64" height="12" rx="2" fill="url(#${P}c1)" stroke="${drk(C.c1, 0.5)}" stroke-width=".7"/><rect x="45" y="34" width="10" height="50" fill="url(#${P}c2)"/>
<path d="M50 34C40 20 28 24 34 32 38 36 46 34 50 34 54 34 62 36 66 32 72 24 60 20 50 34Z" fill="url(#${P}c2)" stroke="${drk(C.c2, 0.5)}" stroke-width=".5"/><path d="M50 56v16M42 64h16" ${ST(C.fa, 2.6)}/><path d="M50 56v16M42 64h16" ${ST(C.fa, 5)} opacity=".5" filter="url(#${P}bs)"/>`;
  return `<path d="M50 14l18 22-18 50-18-50z" fill="url(#${P}c1)" stroke="${lit(C.c1, 0.5)}" stroke-width=".7"/><path d="M32 36h36M50 14v72M41 36l9 50 9-50" fill="none" ${ST(lit(C.c1, 0.6), 0.7)} opacity=".8"/>`;
}

// ---------------------------------------------------------------- one icon
let uid = 0;
export function colorsOf(it, F) {
  const L = it.look || {}, a = F[2], fam = F;
  const c1 = hex(L.c1, null), c2 = hex(L.c2, null), c3 = hex(L.c3, null);
  const base = c1 || mix(fam[2], fam[1], 0.35);
  const C = {
    c1: base, c2: c2 || (it.type === "sword" || it.type === "display" ? "#c9a24a" : lit(base, 0.45)), c3: c3 || mix(a, "#ffffff", 0.3), c4: hex(L.c4, null),
    m: hex(L.metal, null) || (it.type === "wskin" ? c1 || "#c8ccd4" : mix("#c8ccd6", fam[3], 0.35)), wrap: hex(L.wrap, null) || (it.type === "sword" ? mix("#222028", a, 0.45) : drk(base, 0.3)),
    trim: hex(L.trimCol, null) || hex(L.c3, null) || lit(base, 0.5), fa: a, glow: RANK[it.rarity] >= 4 ? 2.6 : RANK[it.rarity] >= 2 ? 2 : 1.5, gop: [0.45, 0.55, 0.7, 0.8, 0.9, 0.95][RANK[it.rarity] || 0],
  };
  if (it.type === "wskin") { C.m = c1 || "#c8ccd4"; C.c2 = c2 || a; }
  if (it.type === "sword") { C.c1 = mix("#1a1820", a, 0.25); C.m = /black|blackened/.test(it.desc || "") ? mix("#2a2834", a, 0.25) : /gold|rose-gold/.test(it.desc || "") ? mix("#e8d4a8", a, 0.25) : mix("#d4d8e0", F[3], 0.3); }
  return C;
}
export function iconKind(it) {
  const t = it && it.type;
  return { sword: "sword", wskin: "kunai", mask: "mask", headband: "headband", acc: "acc", cloak: "cloak", aura: "aura", transform: "transform", chakra: "chakra", trail: "trail", title: "title", emote: "emote", wtrail: "wtrail", weffect: "weffect", display: "display", hair: "hair", haircolor: "haircolor", eyes: "eyes", marking: "marking", outfit: "outfit", clanspin: "scroll", elementspin: "scroll", namechange: "scroll", slot: "box" }[t] || "crystal";
}
export function iconFor(it, opts = {}) {
  if (!it) return "";
  const fk = familyOf(it), F = FAM[fk], P = "s12" + (++uid).toString(36) + "_", r = rnd(hash(it.id || it.name)), n = [7, 9, 11, 14, 17, 19][RANK[it.rarity] || 0];
  const C = colorsOf(it, F), k = iconKind(it);
  const draw = { sword, kunai, mask, headband, acc, cloak: cloakArt, aura: auraArt, transform: transformArt, chakra: chakraArt, trail: trailArt, title: titleArt, emote: emoteArt, wtrail: wtrailArt, weffect: weffectArt, display: displayArt, hair: hairArt, haircolor: hairColorArt, eyes: eyesArt, marking: markingArt, outfit: outfitArt, scroll: utilArt, box: utilArt, crystal: utilArt }[k];
  let body = ""; try { body = draw(P, C, it, F); } catch (e) { body = utilArt(P, C, { type: "x" }); }
  return `<svg class="s120Svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${String(it.name || "").replace(/[<>&"]/g, "")}" focusable="false" data-fam="${fk}" data-kind="${k}">${defs(P, F, C)}${background(P, F, it, r, n)}<g class="s120It" filter="url(#${P}gl)">${body}</g><rect width="100" height="100" fill="url(#${P}vig)" pointer-events="none"/></svg>`;
}

// ---------------------------------------------------------------- shop hook
let OFF = !!W.SLshop120off;
const ECO = () => W.SLEco || null;
function itemOf(id) { try { const e = ECO(); return e && e.item ? e.item(id) : null; } catch (e) { return null; } }
function rotNow() { try { const e = ECO(); return e && e.rotation ? e.rotation() : null; } catch (e) { return null; } }
const ORIG = typeof WeakMap === "function" ? new WeakMap() : null;
function decorate(card, rot) {
  const id = card.getAttribute && card.getAttribute("data-id"); if (!id) return false;
  const box = card.querySelector(".stArt"); if (!box) return false;
  if (OFF) { if (box.getAttribute("data-s120")) { const o = ORIG && ORIG.get(box); if (o != null) box.innerHTML = o; if (box.removeAttribute) box.removeAttribute("data-s120"); else box.setAttribute("data-s120", ""); box.classList.remove("s120"); card.classList.remove("s120c"); return true; } return false; }
  if (box.getAttribute("data-s120")) return false;
  const it = itemOf(id); if (!it || isLimited(it, rot)) return false;
  if (ORIG) ORIG.set(box, box.innerHTML);
  box.innerHTML = iconFor(it);
  box.setAttribute("data-s120", familyOf(it) + ":" + iconKind(it)); box.classList.add("s120"); card.classList.add("s120c");
  return true;
}
export function scan(root) {
  const R = root || D(); if (!R || !R.querySelectorAll) return 0;
  const shop = R.getElementById ? R.getElementById("sl2shop") : (R.id === "sl2shop" ? R : null); const host = shop || (R.querySelector && R.querySelector("#sl2shop"));
  if (!host) return 0;
  let n = 0, rot = null;
  for (const c of host.querySelectorAll(".stCard")) { if (rot === null) rot = rotNow() || 0; if (decorate(c, rot || null)) n++; }
  return n;
}
let queued = 0;
function queue() { if (queued) return; queued = 1; const run = () => { queued = 0; try { scan(); } catch (e) {} }; (W.requestAnimationFrame || ((f) => setTimeout(f, 16)))(run); }
function anyRoot168() {
  try { if (W.__slDomq168 === false || (W.localStorage && W.localStorage.getItem("slDomq168") === "0")) return true; } catch (e) { return true; }
  const d = D(); if (!d || !d.getElementById) return true;
  return !!d.getElementById("sl2shop");
}
function relevant(muts) {
  const chk = anyRoot168();
  for (const m of muts) {
    const t = m.target; if (chk && t && t.nodeType === 1 && t.closest && t.closest("#sl2shop")) return true;
    for (const a of m.addedNodes || []) if (a.nodeType === 1 && (a.id === "sl2shop" || (a.querySelector && a.querySelector("#sl2shop")))) return true;
  }
  return false;
}
function start() {
  try { scan(); } catch (e) {}
  if (typeof MutationObserver === "function" && D() && D().body) {
    const mo = new MutationObserver((muts) => { if (relevant(muts)) queue(); });
    mo.observe(D().body, { childList: true, subtree: true });
    W.SLshop120.observer = mo;
  }
}
function off(v) { OFF = !!v; try { scan(); } catch (e) {} return OFF; }
W.SLshop120 = { version: VERSION, scan, iconFor, familyOf, isLimited, iconKind, off, observer: null };
if (D()) { if (D().readyState === "loading" && D().addEventListener) D().addEventListener("DOMContentLoaded", start); else start(); }
