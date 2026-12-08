/* shop115.js (up115) - Shop redesign, visual layer only.
   - Limited collections (Limited Archives tab) become wide banners: a LIMITED COLLECTION tag, the price pill top-right,
     the collection's contents listed from the real pack table (shop_core.js ECO.PACKS, names from SLMythic when loaded)
     and original full-bleed SVG art in each collection's own theme colour (crimson: blood moon, planted blade, shrine
     silhouettes, embers; void: rift portal, cloaked silhouette, shards, violet mist; any other theme: a moonlit fallback).
   - Tetsu's Ninja Supply (#shopModal) and village shops (#vxShop): the emoji icon gets an inline-SVG icon tinted with the
     item's rarity colour. The emoji stays in the DOM (visually hidden) and in data-emoji / aria-label.
   Nothing here touches prices, buttons, click handlers or the purchase calls: it only adds decorative nodes and classes.
   Idempotent (data-s115 markers). Runs on a MutationObserver when there is one; window.SLshop115.scan() runs it by hand. */
import { ECO } from "./shop_core.js?v=up75";
const W = typeof window !== "undefined" ? window : globalThis;
const D = () => W.document;
const VERSION = "up115";

// ---------------------------------------------------------------- theme colours (art only; the frame stays blue)
const THEME = {
  crimson: { a: "#e0283c", b: "#ff7a3a", c: "#ffb199", sky0: "#1c0307", sky1: "#040102", sil: "#060102" },
  void: { a: "#9b6cff", b: "#d9dbe6", c: "#f1e9ff", sky0: "#0d0720", sky1: "#020106", sil: "#030108" },
  other: { a: "#3fa4ff", b: "#5fd8ff", c: "#e6f6ff", sky0: "#071733", sky1: "#02050d", sil: "#020611" },
};
const themeOf = (el) => { const m = String((el && el.className) || "").match(/\bpk-([a-z0-9_-]+)/); return m ? m[1] : "other"; };
let uid = 0;
// deterministic scatter so the art is the same on every open
function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function particles(r, n, col, x0, x1, y0, y1) {
  let o = ""; for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), s = (0.8 + r() * 2).toFixed(2);
    o += `<circle class="s115P" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${s}" fill="${col}" style="animation-delay:-${(r() * 6).toFixed(2)}s"/>`; }
  return o;
}
function mist(id, col, y, op) {
  return `<g filter="url(#${id}b)" opacity="${op}"><ellipse cx="200" cy="${y}" rx="260" ry="26" fill="${col}"/><ellipse cx="560" cy="${y + 14}" rx="300" ry="30" fill="${col}"/><ellipse cx="800" cy="${y - 6}" rx="200" ry="22" fill="${col}"/></g>`;
}
function shrine(x, y, s, f) {   // pagoda silhouette: three tiers with upturned eaves
  const t = (w, yy, h) => `<path d="M${x - w} ${yy} q${w * 0.35} -${h * 0.25} ${w} -${h} q${w * 0.65} ${h * 0.75} ${w} ${h}z"/><rect x="${x - w * 0.62}" y="${yy}" width="${w * 1.24}" height="${h * 0.9}"/>`;
  return `<g fill="${f}">${t(46 * s, y - 104 * s, 22 * s)}${t(38 * s, y - 70 * s, 20 * s)}${t(30 * s, y - 38 * s, 18 * s)}<rect x="${x - 22 * s}" y="${y - 22 * s}" width="${44 * s}" height="${22 * s}"/><path d="M${x - 2 * s} ${y - 104 * s} v-${26 * s} h${4 * s} v${26 * s}z"/></g>`;
}
function gate(x, y, s, f) {      // simple shrine gate silhouette
  return `<g fill="${f}"><rect x="${x - 34 * s}" y="${y - 70 * s}" width="${7 * s}" height="${70 * s}"/><rect x="${x + 27 * s}" y="${y - 70 * s}" width="${7 * s}" height="${70 * s}"/><path d="M${x - 50 * s} ${y - 78 * s} q${50 * s} ${8 * s} ${100 * s} 0 v${8 * s} q-${50 * s} -${6 * s} -${100 * s} 0z"/><rect x="${x - 40 * s}" y="${y - 62 * s}" width="${80 * s}" height="${5 * s}"/></g>`;
}

export function bannerArt(theme) {
  const T = THEME[theme] || THEME.other, id = "s115g" + (++uid), r = rnd(theme === "void" ? 7 : theme === "crimson" ? 3 : 11);
  const defs = `<defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.sky0}"/><stop offset="1" stop-color="${T.sky1}"/></linearGradient>
<radialGradient id="${id}g"><stop offset="0" stop-color="${T.a}" stop-opacity=".75"/><stop offset=".45" stop-color="${T.a}" stop-opacity=".22"/><stop offset="1" stop-color="${T.a}" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}m" cx=".42" cy=".38"><stop offset="0" stop-color="${T.c}"/><stop offset=".45" stop-color="${T.a}"/><stop offset="1" stop-color="${T.sky0}"/></radialGradient>
<radialGradient id="${id}p"><stop offset="0" stop-color="#fff"/><stop offset=".18" stop-color="${T.c}"/><stop offset=".45" stop-color="${T.a}" stop-opacity=".85"/><stop offset="1" stop-color="${T.a}" stop-opacity="0"/></radialGradient>
<filter id="${id}b" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="${id}e" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter></defs>`;
  let body = `<rect width="800" height="320" fill="url(#${id}s)"/>`;
  if (theme === "crimson") {
    body += `<circle class="s115Glow" cx="590" cy="128" r="230" fill="url(#${id}g)"/>
<circle cx="590" cy="128" r="90" fill="url(#${id}m)"/>
<g fill="${T.sky0}" opacity=".35"><circle cx="560" cy="104" r="14"/><circle cx="618" cy="150" r="10"/><circle cx="604" cy="96" r="6"/><circle cx="566" cy="160" r="8"/></g>
<g fill="${T.sil}" opacity=".78"><path d="M380 112c60-10 120 6 180-2s110-14 170-4 70 6 70 6v10c-60-4-120 4-180 6s-140-4-240-2z"/><path d="M450 168c50-6 100 4 150-2s120-8 200 0v8c-80-2-140 6-210 4s-90-4-140-2z"/></g>
<path d="M0 250 70 214 130 236 210 190 290 228 360 204 430 232 500 196 580 226 660 192 740 222 800 206V320H0Z" fill="#12040a"/>
${gate(150, 268, 0.9, T.sil)}${shrine(724, 270, 1, T.sil)}
<g><path d="M590 34 600 240 580 240Z" fill="${T.sil}"/><path d="M590 34 600 240" stroke="${T.a}" stroke-width="2" opacity=".9"/><path d="M590 34 600 240" stroke="${T.b}" stroke-width="5" opacity=".35" filter="url(#${id}e)"/>
<rect x="562" y="238" width="56" height="8" rx="2" fill="${T.sil}" stroke="${T.a}" stroke-width="1.2"/><rect x="585" y="246" width="10" height="36" fill="${T.sil}"/><path d="M585 252h10M585 260h10M585 268h10" stroke="${T.a}" stroke-width="1" opacity=".6"/></g>
<path d="M0 288C120 276 260 292 400 282s260-8 400 2V320H0Z" fill="${T.sil}"/>
<g stroke="${T.a}" stroke-width="2" fill="none" stroke-linecap="round"><path d="M590 284l-30 12-26 4M590 284l34 10 20 12M590 284l-6 22M590 284l60-2" opacity=".9"/><path d="M590 284l-30 12-26 4M590 284l34 10 20 12M590 284l60-2" stroke-width="6" opacity=".35" filter="url(#${id}e)"/></g>
${mist(id, T.a, 262, 0.28)}${particles(r, 26, T.b, 380, 800, 120, 300)}`;
  } else if (theme === "void") {
    let stars = ""; for (let i = 0; i < 40; i++) stars += `<circle cx="${(r() * 800).toFixed(0)}" cy="${(r() * 220).toFixed(0)}" r="${(r() * 1.1 + 0.3).toFixed(2)}" fill="#fff" opacity="${(r() * 0.6 + 0.2).toFixed(2)}"/>`;
    let shards = ""; for (let i = 0; i < 12; i++) { const a = r() * Math.PI * 2, d = 120 + r() * 90, x = 600 + Math.cos(a) * d, y = 140 + Math.sin(a) * d * 0.7, s = 4 + r() * 9;
      shards += `<path d="M${x.toFixed(1)} ${(y - s).toFixed(1)}l${(s * 0.6).toFixed(1)} ${s.toFixed(1)}-${(s * 0.6).toFixed(1)} ${(s * 0.9).toFixed(1)}-${(s * 0.5).toFixed(1)}-${(s * 1.1).toFixed(1)}z" fill="${T.a}" opacity="${(0.4 + r() * 0.5).toFixed(2)}" stroke="${T.b}" stroke-width=".6"/>`; }
    body += stars + `<circle class="s115Glow" cx="600" cy="140" r="240" fill="url(#${id}g)"/>
<g class="s115Spin"><ellipse cx="600" cy="140" rx="128" ry="128" fill="none" stroke="${T.a}" stroke-width="1.5" opacity=".5" stroke-dasharray="40 14 6 14"/>
<path d="M600 30a110 110 0 0 1 104 140M600 250A110 110 0 0 1 496 110M690 70a96 96 0 0 1-8 150M510 210a96 96 0 0 1 8-150" fill="none" stroke="${T.b}" stroke-width="2" opacity=".55" stroke-linecap="round"/></g>
<circle cx="600" cy="140" r="96" fill="url(#${id}p)"/>
<g fill="none" stroke="${T.c}" stroke-linecap="round" opacity=".7"><path d="M600 140m-70 0a70 70 0 0 1 120-48" stroke-width="2"/><path d="M600 140m60 10a60 60 0 0 1-100 36" stroke-width="1.6"/><path d="M600 140m-36-30a40 40 0 0 1 66 8" stroke-width="1.2"/></g>
${shards}
<path d="M0 262C140 248 260 270 400 258s280-14 400 0V320H0Z" fill="#07041a"/>
<ellipse cx="600" cy="300" rx="170" ry="16" fill="none" stroke="${T.a}" stroke-width="2" opacity=".55"/><ellipse cx="600" cy="300" rx="110" ry="9" fill="none" stroke="${T.b}" stroke-width="1" opacity=".5"/>
<path d="M600 150c-15 0-24 13-24 27 0 9 3 15 7 19l-28 30-22 94h134l-22-94-28-30c4-4 7-10 7-19 0-14-9-27-24-27z" fill="${T.sil}"/>
<path d="M600 150c-15 0-24 13-24 27 0 9 3 15 7 19l-28 30-22 94M600 150c15 0 24 13 24 27 0 9-3 15-7 19l28 30 22 94" fill="none" stroke="${T.a}" stroke-width="1.6" opacity=".75"/>
<path d="M592 182h16" stroke="${T.b}" stroke-width="2" stroke-linecap="round" opacity=".9"/>
${shrine(110, 280, 0.75, "#05031a")}
${mist(id, T.a, 270, 0.3)}${particles(r, 28, T.b, 380, 800, 100, 300)}`;
  } else {
    body += `<circle class="s115Glow" cx="590" cy="120" r="220" fill="url(#${id}g)"/><circle cx="590" cy="120" r="80" fill="url(#${id}m)"/>
<path d="M0 250 90 206 170 236 260 192 350 230 440 200 530 236 620 196 700 228 800 204V320H0Z" fill="${T.sil}"/>${shrine(700, 272, 0.9, "#01040c")}${mist(id, T.a, 262, 0.25)}${particles(r, 20, T.b, 380, 800, 120, 300)}`;
  }
  return `<svg viewBox="0 0 800 320" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">${defs}${body}</svg>`;
}
function artLayer(theme) {
  const d = D().createElement("div"); d.className = "s115Art"; d.setAttribute("aria-hidden", "true");
  d.innerHTML = bannerArt(theme) + '<div class="s115Vig"></div>';
  return d;
}
function putArt(host, theme) {
  if (!host || host.querySelector(".s115Art")) return false;
  host.prepend(artLayer(theme)); host.classList.add("s115on"); return true;
}

// ---------------------------------------------------------------- pack contents from the real table
const CAT = { jutsu: "Jutsu", sword: "Weapon", aura: "Aura", title: "Title", elim: "Elimination effect", awaken: "Awakening", other: "Item" };
function mythicPack(id) { try { const M = W.SLMythic; if (!M || !M.packs) return null; const P = Array.isArray(M.packs) ? M.packs.find((x) => x && x.id === id) : M.packs[id]; return P && typeof P === "object" ? P : null; } catch (e) { return null; } }
export function packContents(id) {
  const S = ECO.PACKS && ECO.PACKS[id]; if (!S) return [];
  const M = mythicPack(id) || {}, mi = Array.isArray(M.items) ? M.items : [];
  return S.items.map(([iid, nm]) => { const m = mi.find((x) => x && x.id === iid) || {}; const slot = ECO.pslotOf ? ECO.pslotOf(iid) : "other"; return { id: iid, name: m.name || nm, cat: CAT[slot] || "Item" }; });
}
function el(tag, cls, text) { const e = D().createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

function banner(card) {
  if (card.getAttribute("data-s115")) return false;
  const id = card.getAttribute("data-pack"), theme = themeOf(card), body = card.querySelector(".pkBody");
  card.setAttribute("data-s115", "1"); card.classList.add("s115B");
  putArt(card.querySelector(".pkArt"), theme);
  if (body) {
    const tag = el("span", "s115Tag", "LIMITED COLLECTION"); body.prepend(tag);
    const list = packContents(id);
    if (list.length) {
      const ul = el("ul", "s115List"); ul.setAttribute("aria-label", "Collection contents");
      for (const it of list) { const li = el("li", null, it.name); li.append(el("small", null, it.cat)); ul.append(li); }
      const after = body.querySelector("q") || body.querySelector(".pkTag") || body.querySelector("h3");
      if (after && after.parentNode === body) after.after(ul); else body.append(ul);
    }
  }
  const amt = card.querySelector(".pkMeta .stAmt");
  if (amt) { const pill = el("div", "s115Price"); pill.append(amt.cloneNode(true), el("small", null, "ST")); pill.setAttribute("aria-hidden", "true"); card.append(pill); }
  return true;
}

// ---------------------------------------------------------------- shop tile icons
const ICON_OF = {};
const ADD = (cat, s) => { for (const ch of Array.from(s.replace(/\uFE0F/g, ""))) ICON_OF[ch] = cat; };
ADD("pill", "💊🔷"); ADD("star", "✴✸✺✹✦⭐"); ADD("leaf", "🌿🍃🌾🌸🌳🌲🌱"); ADD("scroll", "📜📃🧧"); ADD("gem", "💎💠🟢🟣◈🔮");
ADD("nut", "🔩⚙"); ADD("rock", "🪨🗿⛰"); ADD("fang", "🦷🦴🐾"); ADD("die", "🎲"); ADD("swirl", "🌀🌪"); ADD("robe", "🧥🥋👘");
ADD("bowl", "🍜🍲🥟🍙🍚🍛"); ADD("cup", "🍵🫗🍶☕"); ADD("bomb", "🧨💣"); ADD("cloud", "💨🌫☁"); ADD("bolt", "⚡🌩"); ADD("fish", "🐟🐠");
ADD("blade", "🗡⚔🔪"); ADD("card", "🎴🃏"); ADD("spark", "✻✧✨✳"); ADD("fire", "🔥☄"); ADD("drop", "💧🩸🌊"); ADD("coin", "💰🪙"); ADD("eye", "👁");
export function iconCat(emoji) {
  const s = String(emoji || "").replace(/\uFE0F/g, "").trim();
  if (ICON_OF[s]) return ICON_OF[s];
  for (const ch of Array.from(s)) if (ICON_OF[ch]) return ICON_OF[ch];
  return "rune";
}
export function iconSvg(cat, c) {
  const L = "#eaf6ff", K = "#0a1230";
  const P = {
    pill: `<g transform="rotate(-35 16 16)"><rect x="5" y="11" width="22" height="10" rx="5" fill="${K}" stroke="${c}" stroke-width="1.6"/><path d="M16 11h6a5 5 0 0 1 0 10h-6z" fill="${c}"/><path d="M8 14h5" stroke="${L}" stroke-width="1.4" stroke-linecap="round" opacity=".7"/></g>`,
    star: `<path d="M16 2l3.2 9.6L29 16l-9.8 3.4L16 30l-3.2-10.6L3 16l9.8-4.4z" fill="${c}" stroke="${L}" stroke-width=".8"/><circle cx="16" cy="16" r="3" fill="${K}" stroke="${L}" stroke-width="1"/>`,
    leaf: `<path d="M6 26C6 12 14 5 27 5c0 14-8 21-21 21z" fill="${c}" opacity=".9"/><path d="M6 26 22 10M12 20h6M15 16v-5" stroke="${L}" stroke-width="1.3" stroke-linecap="round" fill="none" opacity=".8"/>`,
    scroll: `<rect x="8" y="7" width="16" height="18" fill="#e9dcc0" stroke="${c}" stroke-width="1.2"/><rect x="5" y="5" width="22" height="4" rx="2" fill="${c}"/><rect x="5" y="23" width="22" height="4" rx="2" fill="${c}"/><path d="M12 13h8M12 17h6" stroke="#5a4a3a" stroke-width="1.4" stroke-linecap="round"/>`,
    gem: `<path d="M9 5h14l6 8-13 15L3 13z" fill="${c}"/><path d="M3 13h26M9 5l3 8 4 15 4-15 3-8M12 13l4-8 4 8" stroke="${L}" stroke-width=".9" fill="none" opacity=".75"/>`,
    nut: `<path d="M16 3l11 6.5v13L16 29 5 22.5v-13z" fill="${c}" stroke="${L}" stroke-width=".8"/><circle cx="16" cy="16" r="5" fill="${K}" stroke="${L}" stroke-width="1"/>`,
    rock: `<path d="M4 24l4-11 7-6 8 3 5 9-2 6H6z" fill="${c}"/><path d="M8 13l6 4 9-7M14 17l-2 9M14 17l9 3" stroke="${K}" stroke-width="1.2" fill="none" opacity=".6"/>`,
    fang: `<path d="M8 5c5 2 11 2 16 0-1 10-4 18-8 22C12 23 9 15 8 5z" fill="#f2efe6" stroke="${c}" stroke-width="1.6"/><path d="M12 8c1 6 2 10 4 14" stroke="${c}" stroke-width="1" fill="none" opacity=".6"/>`,
    die: `<rect x="5" y="5" width="22" height="22" rx="5" fill="${K}" stroke="${c}" stroke-width="1.8"/><g fill="${c}"><circle cx="11" cy="11" r="2"/><circle cx="21" cy="21" r="2"/><circle cx="16" cy="16" r="2"/><circle cx="21" cy="11" r="2"/><circle cx="11" cy="21" r="2"/></g>`,
    swirl: `<path d="M16 16m-2 0a2 2 0 1 1 4 0 6 6 0 0 1-12 0 10 10 0 0 1 20 0 13 13 0 0 1-13 13" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>`,
    robe: `<path d="M11 4h10l7 6-4 4-2-2v16H10V12l-2 2-4-4z" fill="${c}"/><path d="M11 4l5 8 5-8M16 12v16" stroke="${L}" stroke-width="1.2" fill="none" opacity=".75"/>`,
    bowl: `<path d="M4 15h24c0 7-5 12-12 12S4 22 4 15z" fill="${c}"/><path d="M4 15h24" stroke="${L}" stroke-width="1.4"/><path d="M11 11c-2-2 2-3 0-6M16 11c-2-2 2-3 0-6M21 11c-2-2 2-3 0-6" stroke="${L}" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".7"/><path d="M20 4 26 14M23 3l5 10" stroke="#c9a46a" stroke-width="1.3"/>`,
    cup: `<path d="M6 12h17v6a8 8 0 0 1-8 8h-1a8 8 0 0 1-8-8z" fill="${c}"/><path d="M23 14h2a3 3 0 0 1 0 6h-2" stroke="${c}" stroke-width="2" fill="none"/><path d="M11 9c-1.5-1.5 1.5-2.5 0-5M16 9c-1.5-1.5 1.5-2.5 0-5" stroke="${L}" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".7"/>`,
    bomb: `<circle cx="14" cy="19" r="9" fill="${K}" stroke="${c}" stroke-width="1.8"/><path d="M20 12l3-3" stroke="${c}" stroke-width="2.4"/><path d="M23 9c2-3 4-2 5-4" stroke="#f1c75b" stroke-width="1.4" fill="none"/><circle cx="28" cy="5" r="1.8" fill="#ffcf4a"/><circle cx="11" cy="16" r="2" fill="${L}" opacity=".5"/>`,
    cloud: `<path d="M8 23a5 5 0 0 1 0-10 7 7 0 0 1 13-2 5.5 5.5 0 0 1 3 12z" fill="${c}" opacity=".85"/><path d="M5 27h14M12 29h12" stroke="${c}" stroke-width="1.4" stroke-linecap="round" opacity=".6"/>`,
    bolt: `<path d="M18 2 6 18h8l-3 12 13-17h-8z" fill="${c}" stroke="${L}" stroke-width=".8" stroke-linejoin="round"/>`,
    fish: `<path d="M4 16c5-7 14-8 20 0-6 8-15 7-20 0z" fill="${c}"/><path d="M24 16l5-5v10z" fill="${c}"/><circle cx="10" cy="15" r="1.4" fill="${K}"/>`,
    blade: `<path d="M26 3 12 19l2 2L29 6z" fill="${L}" stroke="${c}" stroke-width="1.2"/><path d="M9 18l6 6" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/><path d="M11 22l-6 6" stroke="${K}" stroke-width="3.2" stroke-linecap="round"/><path d="M11 22l-6 6" stroke="${c}" stroke-width="1" stroke-dasharray="2 2"/>`,
    card: `<rect x="8" y="4" width="16" height="24" rx="2" fill="${K}" stroke="${c}" stroke-width="1.6"/><circle cx="16" cy="14" r="4" fill="${c}"/><path d="M12 22h8" stroke="${c}" stroke-width="1.4"/>`,
    spark: `<path d="M16 3v26M3 16h26M7 7l18 18M25 7 7 25" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="16" r="3.5" fill="${L}"/>`,
    fire: `<path d="M16 3c2 6 9 9 9 16a9 9 0 0 1-18 0c0-4 2-6 4-8 0 3 1 5 3 5-1-5 0-9 2-13z" fill="${c}"/><path d="M16 17c2 2 4 3 4 6a4 4 0 0 1-8 0c0-2 2-3 4-6z" fill="${L}" opacity=".8"/>`,
    drop: `<path d="M16 3c4 7 9 12 9 17a9 9 0 0 1-18 0c0-5 5-10 9-17z" fill="${c}"/><path d="M11 20a5 5 0 0 0 4 5" stroke="${L}" stroke-width="1.4" fill="none" opacity=".7"/>`,
    coin: `<circle cx="16" cy="16" r="12" fill="#f1c75b" stroke="${c}" stroke-width="1.6"/><rect x="13" y="13" width="6" height="6" fill="${K}" transform="rotate(45 16 16)"/>`,
    eye: `<path d="M3 16c6-9 20-9 26 0-6 9-20 9-26 0z" fill="${K}" stroke="${c}" stroke-width="1.6"/><circle cx="16" cy="16" r="5" fill="${c}"/><circle cx="16" cy="16" r="2" fill="${K}"/>`,
    rune: `<path d="M16 3l11 13-11 13L5 16z" fill="${K}" stroke="${c}" stroke-width="1.8"/><path d="M16 9v14M11 16h10" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/><circle cx="16" cy="16" r="2.4" fill="${L}"/>`,
  };
  return `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">${P[cat] || P.rune}</svg>`;
}
function tileColor(tile) {
  const spans = tile.querySelectorAll(".t span");
  for (const s of spans) { if (s.classList && (s.classList.contains("shIc") || s.classList.contains("pill"))) continue; const c = s.style && s.style.color; if (c) return c; }
  const b = tile.style && tile.style.borderColor; if (b && /^#[0-9a-f]{6}/i.test(b)) return b.slice(0, 7);
  return b || "#5fd8ff";
}
function tileIcon(tile) {
  const ic = tile.querySelector(".shIc"); if (!ic || ic.getAttribute("data-s115")) return false;
  const emoji = (ic.textContent || "").trim(), c = tileColor(tile), cat = iconCat(emoji);
  ic.setAttribute("data-s115", "1"); ic.setAttribute("data-emoji", emoji); ic.setAttribute("data-icon", cat); ic.setAttribute("role", "img");
  const nameEl = Array.from(tile.querySelectorAll(".t span")).find((s) => s !== ic && !(s.classList && s.classList.contains("pill")));
  ic.setAttribute("aria-label", (nameEl && nameEl.textContent) || emoji);
  tile.style.setProperty("--s115rc", c);
  ic.classList.add("s115I");
  const e = el("span", "s115E", emoji);
  ic.textContent = ""; ic.innerHTML = iconSvg(cat, c); ic.append(e);
  return true;
}

// ---------------------------------------------------------------- scan
export function scan(root) {
  const R = root || D(); if (!R || !R.querySelectorAll) return 0; let n = 0;
  for (const c of R.querySelectorAll(".pkCard[data-pack]")) if (banner(c)) n++;
  for (const i of R.querySelectorAll(".pkTeaserArt i")) if (putArt(i, themeOf(i))) n++;
  for (const b of R.querySelectorAll(".pkDBox")) if (putArt(b.querySelector(".pkArt"), themeOf(b))) n++;
  for (const t of R.querySelectorAll("#shopModal .shopTile, #vxShop .shopTile")) if (tileIcon(t)) n++;
  return n;
}
let queued = 0;
function queue() { if (queued) return; queued = 1; const run = () => { queued = 0; try { scan(); } catch (e) {} }; (W.requestAnimationFrame || ((f) => setTimeout(f, 16)))(run); }
const SHOPSEL = ".stRoot, #shopModal, #vxShop";
let _stR168 = null;
function anyRoot168() {
  try { if (W.__slDomq168 === false || (W.localStorage && W.localStorage.getItem("slDomq168") === "0")) return true; } catch (e) { return true; }
  const d = D(); if (!d || !d.getElementById || !d.getElementsByClassName) return true;
  if (!_stR168) _stR168 = d.getElementsByClassName("stRoot");
  return !!(_stR168.length || d.getElementById("shopModal") || d.getElementById("vxShop"));
}
function relevant(muts) {
  const chk = anyRoot168();
  for (const m of muts) {
    const t = m.target; if (chk && t && t.nodeType === 1 && t.closest && t.closest(SHOPSEL)) return true;
    for (const a of m.addedNodes || []) if (a.nodeType === 1 && ((a.matches && a.matches(SHOPSEL)) || (a.querySelector && a.querySelector(SHOPSEL)))) return true;
  }
  return false;
}
function start() {
  try { scan(); } catch (e) {}
  if (typeof MutationObserver === "function" && D() && D().body) {
    const mo = new MutationObserver((muts) => { if (relevant(muts)) queue(); });
    mo.observe(D().body, { childList: true, subtree: true });
    W.SLshop115.observer = mo;
  }
}
W.SLshop115 = { version: VERSION, scan, bannerArt, iconSvg, iconCat, packContents, observer: null };
if (D()) { if (D().readyState === "loading" && D().addEventListener) D().addEventListener("DOMContentLoaded", start); else start(); }
