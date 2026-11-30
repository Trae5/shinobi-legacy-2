/* menu4.js (up93) - Shinobi Legacy: Remastered, animated main-menu scene (Ricky's cliff / cloud-sea reference, our own
   design and colours). Layered on top of up65 (menu3.js: layout + new buttons) and up85 (menu2.js: polish, SLMenu API).
   - The menu's own 3D preview (game.js OT(): its renderer, scene, camera and the player's real model with their
     cosmetics, exposed as #mainMenu.__stage) becomes a full-screen night scene: procedural rock ledge, a cloud sea of
     scrolling noise layers, distant peaks, a crescent moon with halo and light rays, drifting high clouds, wind streaks,
     chakra motes and leaves, slow camera drift. The player's character kneels on one knee at the edge, breathing, with
     hair / cloth in the wind, small weight shifts and head turns, and a chakra flicker in their aura colour.
     No second renderer and no game.js edit: the scene is added to OT's scene, posed in its onBeforeRender, and OT's
     own render call is skipped while the menu is hidden / playing (or to hold 30 fps on the low path).
   - Right: our "SHINOBI LEGACY: REMASTERED" brush logo, then the same buttons (same nodes, same handlers, same order)
     as a slim glass stack, Settings / Credits + Cloud / News under it. Left: profile card, Players Online, Story panel,
     Update Log as a collapsible panel bottom-left. Positions are computed here (layout4(), pure) and written as inline
     styles after menu3's, so the tests check the same numbers.
   Off: window.__slMenu4 = false or localStorage.slMenu4 = "0" (the up85 menu exactly as before). Skipped like menu3 /
   menu2: classic menu style, Soul Society title, or when menu3 / menu2 are off. */
export const VERSION = "sl93.2";
const W = typeof window !== "undefined" ? window : globalThis;
const doc = () => W.document || globalThis.document;
const q = (s, r) => { try { return (r || doc()).querySelector(s); } catch (e) { return null; } };
const CSS_HREF = "menu4.css?v=up93b";
const M3 = () => W.SLMenu3 || null, M2 = () => W.SLMenu || null;
export const COLORS = { chakra: "#5fd8ff", blue: "#3b82ff", pale: "#a8d4ff", navy: "#06102a", deep: "#020714" };
export const AURA = { ember: "#ff5a2a", ocean: "#3fa4ff", leaf: "#4fd16a", storm: "#a46bff", sakura: "#ff8fc8" };
export const NAV_ORDER = ["btnPlay", "btnStory", "btnWorld", "btnShop", "btnClans", "btnSpin", "btnEyeCat", "btnMarkCat", "btnStore"];
export const BAR_ORDER = ["btnSettings3", "btnCredits", "btnCloud", "btnNews"];

export function off() {
  if (W.__slMenu4 === false) return true;
  try { if (W.localStorage && W.localStorage.getItem("slMenu4") === "0") return true; } catch (e) {}
  return false;
}
const mm = s => { try { return !!(W.matchMedia && W.matchMedia(s).matches); } catch (e) { return false; } };
export function tier() {
  if (W.__slMenu4Tier) return W.__slMenu4Tier;
  const A = M2(); if (A && A.tier) { try { return A.tier(); } catch (e) {} }
  return mm("(prefers-reduced-motion: reduce)") ? "still" : mm("(pointer: coarse)") ? "low" : "high";
}
function setStyle(e, props) {
  if (!e || !e.style) return; const st = e.style;
  for (const k in props) { const v = props[k]; if (typeof st.setProperty === "function") { if (v == null) st.removeProperty(k); else st.setProperty(k, String(v), "important"); } else st[k] = v; }
}
function el(tag, attrs, ...kids) {
  const e = doc().createElement(tag);
  for (const k in attrs || {}) { const v = attrs[k]; if (v == null || v === false) continue; if (k === "onclick") e.addEventListener("click", v); else if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k === "html") e.innerHTML = v; else e.setAttribute(k, v === true ? "" : String(v)); }
  for (const c of kids) if (c != null && c !== false) e.append(c);
  return e;
}
const px = v => Math.round(v) + "px";
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const R = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/* ================================================================== noise + textures (pure pixel data, no DOM) */
function hash(i, j, s) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
const md = (a, p) => ((a % p) + p) % p;
export function vnoise(x, y, px_, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(md(xi, px_), md(yi, py), s), b = hash(md(xi + 1, px_), md(yi, py), s), c = hash(md(xi, px_), md(yi + 1, py), s), d = hash(md(xi + 1, px_), md(yi + 1, py), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, px_ = 4096, py = 4096, s = 1, oct = 5) { let t = 0, amp = .5, f = 1, n = 0; for (let o = 0; o < oct; o++) { t += amp * vnoise(x * f, y * f, px_ * f, py * f, s + o * 31); n += amp; amp *= .5; f *= 2; } return t / n; }
const img = (w, h) => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
const put = (im, i, r, g, b, a) => { const o = i * 4; im.data[o] = r; im.data[o + 1] = g; im.data[o + 2] = b; im.data[o + 3] = a; };
const hex3 = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
/* a tileable sheet of cloud tops seen from above (the cloud sea) */
export function texSea(N = 256, seed = 3) {
  // rolling cloud-top billows: a height field lit from the moon side (so the tops read as soft relief), holes between
  const im = img(N, N), lo = hex3(0x152a55), mid = hex3(0x6f97d8), hi = hex3(0xeaf4ff), e = 1 / N;
  const H = (u, v) => fbm(u, v, 4, 4, seed, 5) * .75 + .25 * (1 - Math.abs(2 * fbm(u * 2 + 3.1, v * 2, 8, 8, seed + 9, 3) - 1));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * 4, v = y / N * 4, n = H(u, v), gx = H(u + e * 8, v) - H(u - e * 8, v), gy = H(u, v + e * 8) - H(u, v - e * 8);
    const a = sm(.4, .6, n), lit = clamp(.5 + (gx * .6 - gy) * 9, 0, 1), top = sm(.42, .78, n), sh = clamp(.15 + .55 * top + .45 * lit, 0, 1);
    const c = sh < .5 ? [0, 1, 2].map(k => mix(lo[k], mid[k], sh * 2)) : [0, 1, 2].map(k => mix(mid[k], hi[k], (sh - .5) * 2));
    put(im, y * N + x, c[0], c[1], c[2], 255 * a);
  }
  return im;
}
/* a side-on bank of billowing (cumulus) clouds, tileable in x: rows of round puffs, moon-lit tops, darker bases */
export function texBank(Wd = 512, H = 160, seed = 5, puff = 1) {
  const im = img(Wd, H), lo = hex3(0x14284f), mid = hex3(0x5f86c8), hi = hex3(0xeef6ff), P = [];
  for (let r = 0; r < 3; r++) { const n = 7 + r * 4; for (let k = 0; k < n; k++) { const cx = (k + hash(k, r, seed) * .8) / n * Wd, rr = (.16 - r * .035) * H * (2.2 + 1.6 * hash(k, r + 7, seed)) * (.6 + .4 * puff), base = (.16 + .14 * r) * H * (.7 + .5 * hash(k, r + 3, seed)) * puff; P.push([cx, rr, base]); } }
  const top = new Float32Array(Wd), id = new Int32Array(Wd);
  for (let x = 0; x < Wd; x++) { let best = 0, bi = 0; P.forEach(([cx, rr, base], i) => { let dx = Math.abs(x - cx); dx = Math.min(dx, Wd - dx); if (dx < rr) { const hgt = base + Math.sqrt(rr * rr - dx * dx) * .62; if (hgt > best) { best = hgt; bi = i; } } }); top[x] = Math.min(H * .94, best); id[x] = bi; }
  for (let y = 0; y < H; y++) for (let x = 0; x < Wd; x++) {
    const yy = H - y, d = (top[x] - yy) / H, [cx, rr, base] = P[id[x]];
    let dx = x - cx; if (dx > Wd / 2) dx -= Wd; if (dx < -Wd / 2) dx += Wd;
    const det = fbm(x / Wd * 16, y / H * 5, 16, 4096, seed + 2, 3);
    const a = sm(0, .04, d) * sm(0, .22, yy / H) * (.8 + .2 * det);
    const sl = (top[(x + 3) % Wd] - top[(x + Wd - 3) % Wd]) / 6, sph = clamp(1 - d / .42, 0, 1), side = clamp(.5 + sl * .45, 0, 1);
    const sh = clamp(.12 + .7 * Math.pow(sph, 1.4) * (.7 + .3 * side) + .18 * (det - .5), 0, 1);
    const c = sh < .5 ? [0, 1, 2].map(k => mix(lo[k], mid[k], sh * 2)) : [0, 1, 2].map(k => mix(mid[k], hi[k], (sh - .5) * 2));
    put(im, y * Wd + x, c[0], c[1], c[2], 255 * clamp(a, 0, 1));
  }
  return im;
}
export function texMoon(N = 256) {
  const im = img(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N - .5, v = y / N - .5, r = Math.hypot(u, v), r2 = Math.hypot(u - .13, v + .07);
    const disk = sm(.3, .292, r), cut = sm(.27, .282, r2), a = disk * cut, cr = .9 + .1 * fbm(u * 9, v * 9, 4096, 4096, 7, 3);
    const lit = clamp((r2 - .27) / .03, 0, 1), es = disk * (1 - cut) * .1;  // earthshine on the dark side
    put(im, y * N + x, (200 + 30 * lit) * cr, (226 + 20 * lit) * cr, 255, 255 * clamp(a + es, 0, 1));
  }
  return im;
}
export function texGlow(N = 128, p = 2) {
  const im = img(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot(x / N - .5, y / N - .5) * 2, a = Math.pow(clamp(1 - r, 0, 1), p); put(im, y * N + x, 255, 255, 255, 255 * a); }
  return im;
}
export function texRays(N = 256) {
  const im = img(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, s = Math.pow(fbm(u * 7, .3, 7, 4096, 11, 3), 3) * 2.6, a = s * Math.pow(1 - v, 1.6) * sm(0, .25, u) * sm(1, .75, u) * sm(0, .06, v);
    put(im, y * N + x, 255, 255, 255, 255 * clamp(a, 0, 1));
  }
  return im;
}
export function texStreak(Wd = 128, H = 8) {
  const im = img(Wd, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < Wd; x++) { const u = x / Wd, v = (y + .5) / H - .5, a = Math.pow(Math.sin(Math.PI * u), 2) * Math.pow(u, .6) * Math.exp(-v * v / .04); put(im, y * Wd + x, 255, 255, 255, 255 * a); }
  return im;
}
export function texLeaf(N = 32) {
  const im = img(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N - .5, v = y / N - .5, e = (u * u) / .2 + (v * v) / .03, a = sm(1, .8, e) * (Math.abs(v) < .02 && Math.abs(u) < .4 ? .6 : 1); put(im, y * N + x, 150, 200, 225, 255 * a); }
  return im;
}

/* ================================================================== layout (pure: px rects, no DOM) */
export function layout4(vw, vh, ins, n) {
  ins = ins || { l: 0, r: 0, t: 0, b: 0 }; n = Math.max(2, Math.round(n || NAV_ORDER.length)); const rows1 = n - 1, rows2 = Math.ceil((n - 1) / 2);
  const W0 = Math.max(240, vw), H0 = Math.max(240, vh), ox = ins.l || 0, oy = ins.t || 0, Wd = W0 - ox - (ins.r || 0), Hd = H0 - oy - (ins.b || 0);
  const portrait = H0 > W0 * 1.1, out = { portrait, vw: W0, vh: H0, cols: 1, n };
  if (!portrait) {
    const s = clamp(Math.min(Wd / 1366, Hd / 768), .48, 1.45); out.s = +s.toFixed(3);
    const p = Math.round(clamp(18 * s, 8, 26)); let g = Math.round(clamp(7 * s, 3, 10));
    const rw = Math.round(clamp(330 * s, 210, 430)), navW = Math.round(clamp(300 * s, 206, 390)), rx = ox + Wd - p - rw;
    const plateH = Math.round(clamp(20 * s, 16, 26)), rowH = Math.round(clamp(32 * s, 24, 40)), pk = 1.3;
    let logoH = Math.round(clamp(rw * .36, 64, 150));
    out.plate = R(rx, oy + Hd - p - plateH, rw, plateH);
    const fit = (cols, lh, bh) => { const top = oy + p + lh + g * 2, lim = out.plate.y - g - bh - Math.round(g * 1.5); const rows = cols === 1 ? rows1 : rows2; return { b: (lim - top - rows * g) / (rows + pk), top }; };
    let barH = 2 * rowH + g, f = fit(1, logoH, barH);
    if (f.b < 26) { logoH = Math.round(clamp(logoH * .8, 54, 150)); f = fit(1, logoH, barH); }
    if (f.b < 25) { out.cols = 2; barH = rowH; f = fit(2, logoH, barH); }
    if (out.cols === 2 && f.b < 24) { g = 3; f = fit(2, logoH, barH); }
    if (f.b < 22) { logoH = Math.round(clamp(logoH * .72, 40, 150)); f = fit(out.cols, logoH, barH); }
    const b = Math.floor(Math.min(clamp(46 * s, 30, 54), Math.max(14, f.b))), P = Math.round(b * pk), rows = out.cols === 1 ? rows1 : rows2;
    out.b = b; out.p = P; out.gap = g; out.rowH = rowH;
    out.logo = R(rx, oy + p, rw, logoH);
    const nW = out.cols === 1 ? navW : rw, nx = rx + (rw - nW) / 2;
    out.nav = R(nx, f.top, nW, P + rows * b + rows * g);
    out.bar = R(nx, out.nav.y + out.nav.h + Math.round(g * 1.5), nW, barH);
    // left: card, Players Online, Story panel; Update Log bottom-left (collapsible), owner shield in the corner
    const cardW = Math.round(clamp(300 * s, 196, 390)), cardH = Math.round(clamp(92 * s, 58, 124));
    const chipH = Math.round(clamp(26 * s, 20, 32)), chipW = Math.round(clamp(186 * s, 132, 230));
    const ww = Math.round(clamp(236 * s, 160, 280)), wh = Math.round(clamp(72 * s, 52, 90)), own = Math.round(clamp(36 * s, 28, 40));
    out.card = R(ox + p, oy + p, cardW, cardH);
    out.chip = R(ox + p, out.card.y + cardH + g, chipW, chipH);
    out.widget = R(ox + p, out.chip.y + chipH + g, ww, wh);
    out.own = R(ox + p, oy + Hd - p - own, own, own);
    const nw = Math.round(clamp(310 * s, 200, 390)), headH = Math.round(clamp(44 * s, 34, 52));
    const nx2 = out.own.x + own + g, room = oy + Hd - p - (out.widget.y + wh + g * 2);
    const openH = Math.round(clamp(Math.min(320 * s, Hd * .44, room), 0, 380));
    out.newsOpen = openH >= 110 ? R(nx2, oy + Hd - p - openH, nw, openH) : null;
    out.newsShut = R(nx2, oy + Hd - p - headH, nw, headH);
    out.logChip = null; out.rc = null;
    // the character: in the open sky between the two columns, a little left of centre, feet at about 80%
    const left = Math.max(out.card.x + cardW, out.widget.x + ww, nx2 + nw) + g * 3, right = rx - g * 3;
    const ch = Math.min(Hd * .4, (right - left) * .95), cw = ch * .78, cx = left + (right - left) * .5;
    out.char = R(cx - cw / 2, oy + Hd * .78 - ch, cw, ch);
  } else {
    const s = clamp(Math.min(Wd / 430, Hd / 900), .7, 1.35); out.s = +s.toFixed(3);
    const p = Math.round(clamp(10 * s, 8, 14)), g = Math.round(clamp(6 * s, 4, 9));
    out.cols = 2; out.gap = g;
    out.card = R(ox + p, oy + p, Wd - 2 * p, Math.round(clamp(64 * s, 54, 86)));
    const lw = Math.round(Math.min(Wd - 2 * p, 330 * s)), lh = Math.round(clamp(lw * .27, 46, 92));
    out.logo = R(ox + (Wd - lw) / 2, out.card.y + out.card.h + g, lw, lh);
    const own = Math.round(clamp(32 * s, 28, 40)), barH = Math.round(clamp(36 * s, 30, 44)), plateH = Math.round(clamp(16 * s, 14, 20));
    out.own = R(ox + p, oy + Hd - p - own, own, own);
    out.bar = R(ox + p + own + g, oy + Hd - p - barH, Wd - 2 * p - own - g, barH); out.rowH = barH;
    out.plate = R(ox + p, out.bar.y - g - plateH, Wd - 2 * p, plateH);
    const b = Math.round(clamp(40 * s, 32, 50)), P = Math.round(b * 1.25); out.b = b; out.p = P;
    const navH = P + rows2 * b + rows2 * g;
    out.nav = R(ox + p, out.plate.y - g - navH, Wd - 2 * p, navH);
    // middle band: character on the left, a narrow column on the right (log chip, Story panel, Players Online, Redeem)
    const top = out.logo.y + lh + g, bot = out.nav.y - g, rw = Math.round(Math.min(Wd * .4, 172 * s));
    const cxr = ox + Wd - p - rw, lch = Math.round(clamp(30 * s, 26, 38)), wh = Math.round(clamp(66 * s, 54, 88)), chH = Math.round(clamp(24 * s, 20, 30));
    out.logChip = R(cxr, top, rw, lch);
    out.widget = R(cxr, out.logChip.y + lch + g, rw, wh);
    out.chip = R(cxr, out.widget.y + wh + g, rw, chH);
    out.rc = R(cxr, out.chip.y + chH + g, rw, lch);
    out.newsOpen = null; out.newsShut = null;
    const aw = cxr - g * 2 - (ox + p), ah = bot - top, ch = Math.min(ah * .9, aw / .95), cw = ch * .95;
    out.char = R(ox + p + (aw - cw) / 2, bot - ch, cw, ch);
  }
  return out;
}
export function navCount(m) {
  const nav = m && q(".mm3Nav", m); if (!nav || !nav.querySelectorAll) return NAV_ORDER.length;
  let n = 0; for (const b of Array.from(nav.querySelectorAll(".mm3B"))) { if (b.hidden || (b.style && b.style.display === "none")) continue; let cs = null; try { cs = W.getComputedStyle ? W.getComputedStyle(b) : null; } catch (e) {} if (cs && cs.display === "none") continue; n++; }
  return n || NAV_ORDER.length;
}
export function rectList4(L, open) {
  const r = [];
  for (const k of ["card", "chip", "widget", "logo", "nav", "bar", "plate", "own", "logChip", "rc"]) if (L[k]) r.push([k, L[k]]);
  const n = open ? L.newsOpen || L.newsShut : L.newsShut; if (n) r.push(["news", n]);
  return r;
}
export const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/* ================================================================== the kneeling pose (game rig channels, as game.js Xb) */
const KEYS = ["bY", "bX", "bZ", "sq", "sway", "tX", "tY", "tZ", "hX", "hY", "hZ", "lA", "lAz", "lE", "lEz", "rA", "rAz", "rE", "rEz", "shZ", "shY", "lL", "rL", "lK", "rK"];
export const KNEEL = { bY: 0, bX: 0, bZ: 0, sq: 1, sway: 0, tX: .22, tY: .12, tZ: -.02, hX: .02, hY: -.12, hZ: 0, lA: -1.05, lAz: .16, lE: -.95, lEz: .1, rA: -.32, rAz: -.1, rE: -.42, rEz: 0, shZ: 0, shY: 0, lL: -1.48, lK: 1.42, rL: .18, rK: 1.6 };
const ease = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
/* events: a head turn now and then, a slow weight shift; deterministic from the clock (no state needed in tests) */
export function kneelPose(t, still) {
  const P = { ...KNEEL }; if (still) return P;
  const b = Math.sin(t * 1.65), b2 = Math.sin(t * 1.65 - .6);
  P.tX += b * .03; P.shY = b2 * .02; P.hX -= b * .018; P.sq = 1 + b * .012; P.lE -= b * .035; P.rE -= b2 * .025;
  // weight shift every 8 s (about 2 s in, 2 s out)
  const ws = md(t, 8) / 8, w = ws < .28 ? ease(ws / .28) : ws < .55 ? 1 - ease((ws - .28) / .27) : 0, sg = md(Math.floor(t / 8), 2) ? 1 : -1;
  P.bZ += w * .05 * sg; P.tZ -= w * .045 * sg; P.sway += w * .03 * sg; P.rA += w * .06 * sg;
  // head turn every 6.5 s: look toward the camera, along the horizon or up at the moon, hold, return
  const hs = md(t, 6.5) / 6.5, hk = md(Math.floor(t / 6.5), 3), h = hs < .14 ? ease(hs / .14) : hs < .4 ? 1 : hs < .56 ? 1 - ease((hs - .4) / .16) : 0;
  const tgt = [[.55, -.06], [-.35, .05], [.2, .14]][hk];
  P.hY += h * tgt[0]; P.hX += h * tgt[1]; P.tY += h * tgt[0] * .2;
  // tiny idle drift so it is never frozen
  P.hY += Math.sin(t * .37) * .05; P.lAz += Math.sin(t * .51) * .03; P.tY += Math.sin(t * .29) * .025;
  return P;
}
export function setPose(model, P, rest) {
  const s = model.parts || {}, bd = model.body;
  if (bd) { bd.position.y = P.bY; bd.rotation.x = P.bX; bd.rotation.z = P.bZ; bd.scale.y = P.sq; bd.scale.x = bd.scale.z = 1 + (1 - P.sq) * .5; }
  if (s.hips) s.hips.position.x = P.sway;
  if (s.torso) { s.torso.rotation.x = P.tX; s.torso.rotation.y = P.tY; s.torso.rotation.z = P.tZ; }
  if (s.head) { s.head.rotation.x = P.hX; s.head.rotation.y = P.hY; s.head.rotation.z = P.hZ; }
  for (const [a, k, i] of [[s.armL, "l", 0], [s.armR, "r", 1]]) {
    if (!a || !a.sh) continue; a.sh.rotation.x = P[k + "A"]; a.sh.rotation.z = P[k + "Az"]; if (a.el) { a.el.rotation.x = P[k + "E"]; a.el.rotation.z = P[k + "Ez"]; }
    const r0 = rest && rest[i]; if (r0) { a.sh.position.z = r0.z + P.shZ; a.sh.position.y = r0.y + P.shY; }
  }
  if (s.legL) { s.legL.hp.rotation.x = P.lL; s.legL.kn.rotation.x = P.lK; }
  if (s.legR) { s.legR.hp.rotation.x = P.rL; s.legR.kn.rotation.x = P.rK; }
  if (s.cloak) s.cloak.rotation.x = .12 + Math.max(0, -P.tX) * .2;
}
/* world bounds of the posed model (all visible meshes), from their bounding boxes */
export function modelBox(model, V) {
  const v = new V(), mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  model.root.updateMatrixWorld(true);
  model.root.traverse(o => {
    if (!o.isMesh || !o.geometry || o.visible === false) return; for (let p = o; p && p !== model.root; p = p.parent) if (p.visible === false) return;
    const g = o.geometry; if (!g.boundingBox && g.computeBoundingBox) g.computeBoundingBox(); const b = g.boundingBox; if (!b || !isFinite(b.min.x)) return;
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(o.matrixWorld); mn[0] = Math.min(mn[0], v.x); mn[1] = Math.min(mn[1], v.y); mn[2] = Math.min(mn[2], v.z); mx[0] = Math.max(mx[0], v.x); mx[1] = Math.max(mx[1], v.y); mx[2] = Math.max(mx[2], v.z); }
  });
  return { min: mn, max: mx, center: [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2], size: [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]] };
}
/* the character's own body (torso, head, arms, legs): auras, orbs, trails or big effect meshes on the model never
   drive the camera; null when the result is not a plausible person (camera then uses CAM.target / CAM.height) */
export function bodyBox(model, V) {
  const s = (model && model.parts) || {}, roots = [s.torso, s.head, s.legL && s.legL.hp, s.legR && s.legR.hp, s.armL && s.armL.sh, s.armR && s.armR.sh].filter(Boolean);
  if (!roots.length) return null;
  const v = new V(), mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  model.root.updateMatrixWorld(true);
  for (const R0 of roots) R0.traverse(o => {
    if (!o.isMesh || !o.geometry || o.visible === false) return; for (let p = o; p && p !== model.root; p = p.parent) if (p.visible === false) return;
    const mt = Array.isArray(o.material) ? o.material[0] : o.material; if (mt && mt.transparent && (mt.blending === 2 || mt.opacity < .5)) return;
    const g = o.geometry; if (!g.boundingBox && g.computeBoundingBox) g.computeBoundingBox(); const b = g.boundingBox; if (!b || !isFinite(b.min.x)) return;
    const sc = o.matrixWorld && o.matrixWorld.getMaxScaleOnAxis ? o.matrixWorld.getMaxScaleOnAxis() : 1; if (Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) * sc > 1.6) return;
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(o.matrixWorld); mn[0] = Math.min(mn[0], v.x); mn[1] = Math.min(mn[1], v.y); mn[2] = Math.min(mn[2], v.z); mx[0] = Math.max(mx[0], v.x); mx[1] = Math.max(mx[1], v.y); mx[2] = Math.max(mx[2], v.z); }
  });
  const size = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]], center = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
  if (!(size[1] > .5 && size[1] < 3.2 && size[0] < 3 && size[2] < 3 && Math.abs(center[0]) < 2 && Math.abs(center[2]) < 2 && center[1] > -.5 && center[1] < 2.5)) return null;
  return { min: mn, max: mx, center, size };
}
/* lowest point of the legs (world y), from the leg meshes' bounding boxes */
export function legsMinY(model, V) {
  let mn = Infinity; const v = new V();
  const s = model.parts || {};
  model.root.updateMatrixWorld(true);
  for (const L of [s.legL, s.legR]) {
    if (!L || !L.hp) continue;
    L.hp.traverse(o => {
      if (!o.isMesh || !o.geometry || o.visible === false) return;
      const g = o.geometry; if (!g.boundingBox && g.computeBoundingBox) g.computeBoundingBox(); const b = g.boundingBox; if (!b) return;
      for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(o.matrixWorld); if (v.y < mn) mn = v.y; }
    });
  }
  return mn;
}

/* ================================================================== the world (three.js objects; T = the game's T3) */
export const SKY = { top: 0x020816, mid: 0x0a2350, hor: 0x1c4c9a, moonGlow: 0x5fa8ff, fog: 0x0c2552 };
/* the view: the camera looks along -x, side-on to the ledge; screen-left is +z (out over the edge, where the character
   looks), screen-right is -z (the ledge runs back under the menu). Wind blows right to left (+z). */
export const MOON_DIR = [-1, .15, .26];
export const MOON_NDC = { landscape: [-.42, .64], portrait: [-.3, .58] };
/* where the moon goes on screen: in the open sky between the left column and the character, above its head */
export function moonNdc(L) {
  if (L.portrait || !L.char) return MOON_NDC.portrait;
  const le = Math.max(...["card", "chip", "widget"].map(k => L[k] ? L[k].x + L[k].w : 0)), x = (le + L.char.x) / 2, y = clamp(L.char.y * .5, L.vh * .12, L.vh * .3);
  return [x / L.vw * 2 - 1, 1 - y / L.vh * 2];
}
const REPEAT = 1000; /* THREE.RepeatWrapping */
/* the game's T3 kit has no BufferGeometry / Float32BufferAttribute: take them from a geometry it does have */
const BG = T => T.BufferGeometry || Object.getPrototypeOf(T.SphereGeometry.prototype).constructor;
let _fa = null; const FA = T => T.Float32BufferAttribute || _fa || (_fa = new T.SphereGeometry(1, 3, 2).attributes.position.constructor);
export function fadeGeo(T, geo, ex, ey, radial) {
  const P = geo.attributes.position; if (!geo.boundingBox) geo.computeBoundingBox(); const b = geo.boundingBox, sx = (b.max.x - b.min.x) || 1, sy = (b.max.y - b.min.y) || 1, col = new Float32Array(P.count * 4);
  for (let i = 0; i < P.count; i++) { const u = (P.getX(i) - b.min.x) / sx, v = (P.getY(i) - b.min.y) / sy; let a = radial ? sm(1, .62, Math.hypot(u - .5, v - .5) * 2) : sm(0, ex, u) * sm(1, 1 - ex, u) * (ey ? sm(0, ey, v) * sm(1, 1 - ey, v) : 1); col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = 1; col[i * 4 + 3] = a; }
  geo.setAttribute("color", new (FA(T))(col, 4)); return geo;
}
export function buildWorld(T, opt = {}) {
  const tr = opt.tier || "high", low = tr === "low", texOf = opt.tex, CC = h => new T.Color(h);
  const g = new T.Group(); g.name = "m4World";
  const W_ = { group: g, sea: [], banks: [], wisps: [], high: [], streaks: [], leaves: [], rays: [], tex: [], mats: [], tier: tr, t: 0 };
  const mat = (o) => { const m = new T.MeshBasicMaterial(o); W_.mats.push(m); return m; };
  const tx = (im, rep) => { const t = texOf(im); if (rep) { t.wrapS = t.wrapT = REPEAT; } W_.tex.push(t); return t; };
  const md_ = Math.hypot(...MOON_DIR), mdir = new T.Vector3(MOON_DIR[0] / md_, MOON_DIR[1] / md_, MOON_DIR[2] / md_); W_.moonDir = mdir;
  // ---- sky dome: vertex-colour gradient, brighter toward the moon
  {
    const geo = new T.SphereGeometry(520, 40, 20), P = geo.attributes.position, AC = P.constructor, col = new Float32Array(P.count * 3);
    const top = CC(SKY.top), mid = CC(SKY.mid), hor = CC(SKY.hor), mg = CC(SKY.moonGlow), c = new T.Color(), v = new T.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute ? v.fromBufferAttribute(P, i) : v.set(P.getX(i), P.getY(i), P.getZ(i)); v.normalize();
      const y = v.y; if (y >= .12) c.copy(mid).lerp(top, sm(.12, .75, y)); else c.copy(hor).lerp(mid, sm(-.15, .12, y));
      const k = Math.pow(Math.max(0, v.dot(mdir)), 5) * .4; c.lerp(mg, k);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new (FA(T))(col, 3));
    const m = new T.Mesh(geo, mat({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); m.name = "m4Sky"; m.renderOrder = -10; g.add(m); W_.sky = m;
  }
  // ---- stars
  {
    const n = low ? 160 : 420, pos = new Float32Array(n * 3), v = new T.Vector3();
    for (let i = 0; i < n; i++) { const a = hash(i, 1, 9) * Math.PI * 2, y = .08 + Math.pow(hash(i, 2, 9), .7) * .9, r = Math.sqrt(1 - y * y); v.set(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(500); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; }
    const geo = new (BG(T))(); geo.setAttribute("position", new (FA(T))(pos, 3));
    const pm = new T.PointsMaterial({ color: 0xcfe6ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: .75, fog: false, depthWrite: false, map: tx(texGlow(32, 1.6)) }); W_.mats.push(pm);
    const st = new T.Points(geo, pm); st.name = "m4Stars"; st.renderOrder = -9; g.add(st); W_.stars = st;
  }
  // ---- moon: crescent + halo (+ light rays on the full path)
  {
    const at = mdir.clone().multiplyScalar(420), grp = new T.Group(); grp.position.copy(at); grp.name = "m4Moon"; g.add(grp); W_.moon = grp;
    const halo = new T.Mesh(new T.PlaneGeometry(260, 260), mat({ map: tx(texGlow(128, 2.4)), color: CC(0x3f86d8), transparent: true, opacity: .4, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
    const halo2 = new T.Mesh(new T.PlaneGeometry(90, 90), mat({ map: tx(texGlow(128, 2.6)), color: CC(0x8fc4ff), transparent: true, opacity: .38, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
    const disc = new T.Mesh(new T.PlaneGeometry(52, 52), mat({ map: tx(texMoon(256)), transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false, color: CC(0xffffff) }));
    halo.renderOrder = -8; halo2.renderOrder = -7; disc.renderOrder = -6; grp.add(halo, halo2, disc); W_.halo = halo; W_.halo2 = halo2; W_.disc = disc;
    if (tr === "high") for (let i = 0; i < 2; i++) {
      const r = new T.Mesh(new T.PlaneGeometry(80 + i * 40, 300), mat({ map: tx(texRays(256)), color: CC(i ? 0x5fd8ff : 0xa8d4ff), transparent: true, opacity: .16, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
      r.geometry.translate(0, -150, 0); r.renderOrder = -5; r.userData.k = i; grp.add(r); W_.rays.push(r);
    }
  }
  // ---- distant peaks poking out of the cloud sea (fog turns them blue)
  {
    const near = [[-150, 300, 70, 46], [140, 360, 90, 58], [-20, 420, 60, 40], [280, 260, 60, 34], [-320, 220, 80, 40], [60, 240, 40, 22]], far = [[-60, 540, 130, 54], [230, 580, 150, 66], [-270, 520, 120, 46], [420, 500, 100, 42]];
    const pk = near.slice(0, low ? 4 : 6).concat(low ? [] : far);
    const mtl = new T.MeshToonMaterial({ color: CC(0xffffff), vertexColors: true }); W_.mats.push(mtl);
    const base = CC(0x0b1631), mid = CC(0x1b2f5c), rimc = CC(0x6f9de6), snow = CC(0xd6e8ff), c = new T.Color(), mh = Math.hypot(mdir.x, mdir.z) || 1, mx = mdir.x / mh, mz = mdir.z / mh;
    pk.forEach(([x, z, r, h], i) => {
      const geo = new T.ConeGeometry(r, h, low ? 18 : 30, low ? 8 : 14, true), P = geo.attributes.position, col = new Float32Array(P.count * 3);
      for (let k = 0; k < P.count; k++) {
        const X = P.getX(k), Y = P.getY(k), Z = P.getZ(k), f = Y / h + .5, rad = Math.hypot(X, Z), cx = rad > 1e-6 ? X / rad : 0, cz = rad > 1e-6 ? Z / rad : 0;
        const n = fbm(cx * 1.7 + i * 3.1, cz * 1.7 + f * 2.2, 4096, 4096, 21 + i, 4) - .5, rg = 1 - Math.abs(2 * fbm(cx * 2.6 + 9 + i, cz * 2.6 + f * 1.3, 4096, 4096, 61 + i, 3) - 1);
        const k2 = 1 + (n * .7 + (rg - .5) * .42) * (1 - f * .55);
        P.setXYZ(k, X * k2, Y + n * h * .1 * (1 - f) + (rg - .5) * h * .05 * f, Z * k2);
        const lit = Math.max(0, cx * mx + cz * mz), sn = sm(.56, .72, f + (rg - .5) * .22 + n * .2);
        c.copy(base).lerp(mid, clamp(.35 + rg * .5 + n * .6, 0, 1)).lerp(rimc, lit * lit * (.25 + .5 * f)).lerp(snow, sn * (.55 + .45 * lit));
        col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      }
      geo.setAttribute("color", new (FA(T))(col, 3)); geo.computeVertexNormals();
      const m = new T.Mesh(geo, mtl); m.position.set(-z, -14 + h * .5 - 6, -x); m.name = "m4Peak"; m.userData.far = i >= (low ? 4 : 6); g.add(m);
    });
  }
  // ---- cloud sea: stacked horizontal sheets scrolling at different speeds
  {
    const L = low ? [[-6.5, 1, .95, .017, 0x9fc6ff], [-11, 1, .8, .007, 0x5d86d8]] : [[-5.2, 1, .7, .028, 0xcfe4ff], [-7, 1, .95, .017, 0x9fc6ff], [-10, 1, .85, .010, 0x6a95e0], [-14, 1, .9, .005, 0x3c62b8]];
    const seaIm = texSea(low ? 192 : 256, 3), seaIm2 = low ? seaIm : texSea(256, 8);
    L.forEach(([y, , op, sp, col], i) => {
      const t = tx(i % 2 ? seaIm2 : seaIm, true); t.repeat.set(9 + i * 2, 9 + i * 2);
      const m = new T.Mesh(fadeGeo(T, new T.PlaneGeometry(900, 900, 12, 12), 0, 0, true), mat({ map: t, color: CC(col), transparent: true, opacity: op, depthWrite: false, fog: true, side: T.DoubleSide, vertexColors: true }));
      m.rotation.x = -Math.PI / 2; m.position.set(-160, y, 0); m.renderOrder = -4 + i * .01; m.name = "m4Sea"; m.userData = { sp, y, ph: i * 1.7 }; g.add(m); W_.sea.push(m);
    });
  }
  // ---- horizon banks + near wisps (side-on billows) + high clouds
  {
    const bankIm = texBank(low ? 384 : 512, 160, 5, 1), wispIm = texBank(256, 96, 13, .6), highIm = texBank(512, 96, 17, .45);
    const banks = low ? [[260, -10, 600, 50, .018, 0x6f9ae6, .9]] : [[220, -9, 640, 44, .022, 0x88b4ff, .9], [340, -12, 900, 66, .011, 0x4f7cd0, .95], [130, -7.5, 420, 20, .035, 0xb9d8ff, .6]];
    banks.forEach(([z, y, w, h, sp, col, op], i) => {
      const t = tx(bankIm, true); t.repeat.set(w / 160, 1); t.wrapT = 1001; /* clamp */
      const m = new T.Mesh(fadeGeo(T, new T.PlaneGeometry(w, h, 24, 1), .16, 0), mat({ map: t, color: CC(col), transparent: true, opacity: op, depthWrite: false, fog: true, vertexColors: true }));
      m.position.set(-z, y + h * .32, 30); m.rotation.y = Math.PI / 2 + Math.PI * .02 * (i - 1); m.renderOrder = -3.5 + i * .01; m.name = "m4Bank"; m.userData = { sp, op }; g.add(m); W_.banks.push(m);
    });
    const wisps = low ? 2 : 5;
    for (let i = 0; i < wisps; i++) {
      const t = tx(wispIm, true); t.repeat.set(1.6, 1); t.wrapT = 1001;
      const w = 18 + hash(i, 4, 3) * 14, h = w * .3;
      const m = new T.Mesh(fadeGeo(T, new T.PlaneGeometry(w, h, 12, 1), .3, 0), mat({ map: t, color: CC(i % 2 ? 0xa8d4ff : 0xd8ecff), transparent: true, opacity: .35, depthWrite: false, fog: true, vertexColors: true }));
      m.position.set(-6 - i * 4.5, -3.2 - hash(i, 5, 3) * 3, -30 + i * 14); m.renderOrder = -1 + i * .01; m.name = "m4Wisp"; m.userData = { sp: .9 + hash(i, 6, 3) * 1.2, op: .22 + hash(i, 7, 3) * .2, ph: i * 2.3, w }; g.add(m); W_.wisps.push(m);
    }
    const highs = low ? 2 : 4;
    for (let i = 0; i < highs; i++) {
      const t = tx(highIm, true); t.repeat.set(1, 1); t.wrapT = 1001;
      const w = 160 + i * 60, m = new T.Mesh(fadeGeo(T, new T.PlaneGeometry(w, w * .16, 12, 1), .3, 0), mat({ map: t, color: CC(0x7fa6e8), transparent: true, opacity: .32, depthWrite: false, fog: false, vertexColors: true }));
      m.position.set(-300 + i * 20, 26 + i * 13, -180 + i * 140); m.renderOrder = -4.5; m.name = "m4High"; m.userData = { sp: 1.2 + i * .6, x0: m.position.x, w }; g.add(m); W_.high.push(m);
    }
  }
  // ---- the ledge: a displaced, vertex-coloured block (top at y = 0, edge at z = +0.6 in front of the character)
  {
    const geo = new T.BoxGeometry(10, 16, 7.4, low ? 26 : 40, low ? 30 : 48, low ? 20 : 30); geo.translate(0, -8, -3.1);
    const P = geo.attributes.position, AC = P.constructor, n = P.count, col = new Float32Array(n * 3);
    const dark = CC(0x0f1828), midc = CC(0x2e3d58), lit = CC(0x58709a), moonc = CC(0x8fb4e6), c = new T.Color();
    for (let i = 0; i < n; i++) {
      let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      const top = y > -.001, front = z > .59, back = z < -6.79, side = Math.abs(x) > 4.99;
      const nn = fbm(x * .55 + 7, (y + z) * .55, 4096, 4096, 41, 4) - .5, fine = fbm(x * 2.2, (y - z) * 2.2, 4096, 4096, 43, 3) - .5;
      const near = Math.max(0, 1 - Math.hypot(x / 1.4, (z + .25) / 1.1));
      if (top) {
        y += (nn * .5 + fine * .12) * (1 - near * .92) + (Math.abs(x) > 2.4 ? (fbm(x * .3, z * .3, 4096, 4096, 47, 3) - .35) * 1.4 : 0);
        if (z > .1) y -= (z - .1) * (z - .1) * .5;            // rounded lip
      }
      if (front) { z += nn * 1.1 + fine * .25 + Math.sin(y * 2.7 + x) * .05 - Math.max(0, -y - 2) * .06 * (1 + nn); if (y > -.2) z -= (1 - near) * .15; x += fine * .25; }
      if (side) x += Math.sign(x) * (nn * 1.2 + fine * .3);
      if (back) z -= nn * .8;
      if (!top && !front && !side && !back) y += nn * .3;
      // taper below: the rock narrows as it drops into the clouds
      if (y < -3) { const k = 1 - clamp((-y - 3) / 14, 0, 1) * .25; x *= k; z = (z + 3.1) * k - 3.1; }
      P.setXYZ(i, x, y, z);
      const sh = clamp(.5 + nn * 1.4 + fine * .6, 0, 1);
      c.copy(dark).lerp(midc, sh);
      if (top) c.lerp(lit, .55 + fine).lerp(moonc, Math.max(0, z + 2.5) * .06);
      if (y < -1) c.lerp(dark, clamp((-y - 1) / 8, 0, .7));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new (FA(T))(col, 3)); geo.computeVertexNormals();
    const rm = new T.MeshToonMaterial({ color: 0xffffff, vertexColors: true }); W_.mats.push(rm);
    const cliff = new T.Mesh(geo, rm); cliff.name = "m4Cliff"; g.add(cliff); W_.cliff = cliff;
    // a few boulders on the ledge, away from the character
    const bl = [[-2.6, -.05, -2.6, .55], [2.2, -.1, -3.4, .8], [3.6, 0, -1.6, .42], [-1.7, -.05, -4.6, .7], [1.4, 0, -1.2, .22]];
    bl.slice(0, low ? 3 : 5).forEach(([x, y, z, r], i) => {
      const bg = new T.IcosahedronGeometry(r, 1), BP = bg.attributes.position;
      for (let k = 0; k < BP.count; k++) { const f = 1 + (fbm(BP.getX(k) * 3 + i, BP.getY(k) * 3, 4096, 4096, 51 + i, 2) - .5) * .5; BP.setXYZ(k, BP.getX(k) * f, BP.getY(k) * f * .7, BP.getZ(k) * f); }
      bg.computeVertexNormals();
      const b = new T.Mesh(bg, new T.MeshToonMaterial({ color: CC(0x34445f) })); W_.mats.push(b.material); b.position.set(x, y + r * .25, z); b.rotation.y = i; b.name = "m4Rock"; g.add(b);
    });
  }
  // ---- wind streaks, motes, leaves
  {
    const st = tx(texStreak(128, 8)), n = low ? 2 : 6;
    for (let i = 0; i < n; i++) { const m = new T.Mesh(new T.PlaneGeometry(7, .07), mat({ map: st, color: CC(0xcfe8ff), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide })); m.visible = false; m.name = "m4Streak"; m.userData = { life: 0, dur: 1, v: 10 }; g.add(m); W_.streaks.push(m); }
    const nm = low ? 14 : 40, pos = new Float32Array(nm * 3), sd = [];
    for (let i = 0; i < nm; i++) { sd.push({ x: (hash(i, 8, 2) - .5) * 14, y: -1.5 + hash(i, 9, 2) * 5.5, z: -3 + hash(i, 10, 2) * 9, v: .25 + hash(i, 11, 2) * .6, ph: hash(i, 12, 2) * 6.28 }); }
    const geo = new (BG(T))(); geo.setAttribute("position", new (FA(T))(pos, 3));
    const pm = new T.PointsMaterial({ color: CC(opt.chakra || COLORS.chakra), size: low ? .09 : .07, sizeAttenuation: true, transparent: true, opacity: .8, depthWrite: false, blending: T.AdditiveBlending, map: tx(texGlow(32, 1.4)), fog: false }); W_.mats.push(pm);
    const pts = new T.Points(geo, pm); pts.name = "m4Motes"; pts.userData.seeds = sd; g.add(pts); W_.motes = pts;
    const lt = tx(texLeaf(32)), nl = low ? 3 : 7;
    for (let i = 0; i < nl; i++) { const m = new T.Mesh(new T.PlaneGeometry(.16, .08), mat({ map: lt, color: CC(i % 3 ? 0x7fb0c8 : 0x9fd8c0), transparent: true, opacity: .85, depthWrite: false, side: T.DoubleSide, fog: true })); m.name = "m4Leaf"; m.userData = { ph: hash(i, 14, 2) * 30, sp: 1.6 + hash(i, 15, 2) * 1.4, y: -.6 + hash(i, 16, 2) * 3, z: -2.5 + hash(i, 17, 2) * 6 }; g.add(m); W_.leaves.push(m); }
  }
  // ---- chakra flicker around the character (aura colour)
  {
    const gl = tx(texGlow(64, 1.8)), cc = CC(opt.chakra || COLORS.chakra), fl = [];
    for (let i = 0; i < 3; i++) { const m = new T.Mesh(new T.PlaneGeometry(i ? .5 : 1.6, i ? .5 : 1.9), mat({ map: gl, color: cc, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.name = "m4Chakra"; m.renderOrder = 5; g.add(m); fl.push(m); }
    W_.flick = fl; W_.chakraColor = cc;
  }
  return W_;
}
/* wind gusts: a slow swell that drives streaks, hair / cloth flutter and leaves */
export const gust = t => .55 + .3 * Math.sin(t * .23) + .15 * Math.sin(t * .71 + 1.3);
/* chakra flicker: short bursts every 7 to 11 s */
export function flicker(t) { const per = 9, k = Math.floor(t / per), ph = t - k * per - hash(k, 3, 77) * 2; return ph > 0 && ph < 1.5 ? Math.sin(ph / 1.5 * Math.PI) * (.6 + .4 * Math.abs(Math.sin(ph * 23))) : 0; }
export function updateWorld(W_, t, dt, cam, still) {
  W_.t = t; const g = gust(t), low = W_.tier === "low";
  if (cam && W_.sky) W_.sky.position.copy(cam.position);
  if (W_.stars) { W_.stars.position.copy(cam ? cam.position : W_.stars.position); W_.stars.material.opacity = .62 + .12 * Math.sin(t * .9); }
  if (still) dt = 0;
  for (const m of W_.sea) { const u = m.userData, mp = m.material.map; mp.offset.x += u.sp * dt * (.7 + g * .3); mp.offset.y += u.sp * .35 * dt; m.position.y = u.y + Math.sin(t * .2 + u.ph) * .25; }
  for (const m of W_.banks) { const u = m.userData; m.material.map.offset.x += u.sp * dt; if (!u.s0) u.s0 = { x: m.scale.x, y: m.scale.y, y0: m.position.y }; const bl = Math.sin(t * .35 + m.position.z * .07); m.scale.y = u.s0.y * (1 + .12 * bl); m.scale.x = u.s0.x * (1 + .03 * Math.sin(t * .21 + m.position.z)); m.position.y = u.s0.y0 + bl * .6; m.material.opacity = u.op * (.85 + .15 * Math.sin(t * .27 + m.position.z)); }
  for (const m of W_.wisps) { const u = m.userData; m.position.z += u.sp * dt * (.6 + g); if (m.position.z > 40) m.position.z -= 80; m.material.map.offset.x -= .03 * dt; m.position.y += Math.sin(t * .3 + u.ph) * .15 * dt; m.material.opacity = u.op * (.7 + .3 * Math.sin(t * .4 + u.ph)) * sm(-40, -30, m.position.z) * sm(40, 30, m.position.z); if (cam) m.quaternion.copy(cam.quaternion); }
  for (const m of W_.high) { const u = m.userData; m.position.z += u.sp * dt; if (m.position.z > 420) m.position.z -= 840; if (cam) m.quaternion.copy(cam.quaternion); }
  if (W_.moon && cam) { W_.moon.quaternion.copy(cam.quaternion); W_.halo.material.opacity = .5 + .08 * Math.sin(t * .5); W_.halo2.material.opacity = .62 + .1 * Math.sin(t * .8 + 1); W_.disc.rotation.z = -.35; }
  for (const r of W_.rays) { const k = r.userData.k; r.rotation.z = -.42 + (k ? .18 : 0) + Math.sin(t * .07 + k) * .05; r.material.opacity = (k ? .09 : .13) * (.7 + .3 * Math.sin(t * .31 + k * 2)); }
  // streaks: spawn now and then, fly fast across the ledge, fade
  for (const m of W_.streaks) {
    const u = m.userData;
    if (!m.visible) { if (dt && Math.random() < dt * (low ? .4 : .9) * (.4 + g)) { m.visible = true; u.life = 0; u.dur = .9 + Math.random() * .7; u.v = 9 + Math.random() * 9; u.y = -.4 + Math.random() * 3.2; u.z = -5 + Math.random() * 6.5; u.x = 8 + Math.random() * 3; m.scale.x = .6 + Math.random() * .8; } continue; }
    u.life += dt; const k = u.life / u.dur; if (k >= 1) { m.visible = false; m.material.opacity = 0; continue; }
    m.position.set(u.z, u.y + Math.sin(u.life * 3 + u.z) * .15, -u.x + u.v * u.life); if (cam) { m.quaternion.copy(cam.quaternion); } m.material.opacity = Math.sin(k * Math.PI) * .55;
  }
  if (W_.motes) {
    const P = W_.motes.geometry.attributes.position, sd = W_.motes.userData.seeds;
    for (let i = 0; i < sd.length; i++) { const s = sd[i]; if (dt) { s.x -= s.v * dt * (.6 + g); s.y += Math.sin(t * .8 + s.ph) * .12 * dt + .05 * dt; if (s.x < -7) { s.x = 7; s.y = -1.5 + Math.random() * 5.5; } if (s.y > 4.2) s.y = -1.5; } P.setXYZ(i, s.z - 2.5 + Math.sin(t * .5 + s.ph) * .2, s.y, -s.x); }
    P.needsUpdate = true; W_.motes.material.opacity = .55 + .25 * Math.sin(t * 1.3);
  }
  for (const m of W_.leaves) { const u = m.userData, tt = t * u.sp * .35 + u.ph, x = 8 - ((tt * 2.2) % 16); m.position.set(u.z - 1.5 + Math.sin(tt) * .5, u.y + Math.sin(tt * 1.7) * .4 - (1 - (x + 8) / 16) * .5, -x); m.rotation.set(tt * 2.1, tt * 1.3, tt * 3.1); m.material.opacity = .85 * sm(-8, -6.5, x) * sm(8, 6.5, x); }
}
/* hair + cloth in the wind (whatever the model has: blocky hair strands, a cloak, coat tails) */
export function flutter(model, t, still) {
  if (still) return; const g = gust(t), s = model.parts || {};
  if (s.hairPhys && s.hairPhys.children) s.hairPhys.children.forEach((c, i) => { if (!c.userData.m4r) c.userData.m4r = { x: c.rotation.x, z: c.rotation.z }; const r = c.userData.m4r; c.rotation.x = r.x - .1 * g - .08 * Math.sin(t * 7.1 + i * 1.7) * g; c.rotation.z = r.z + .08 * Math.sin(t * 5.3 + i) * g; });
  if (s.cloak) { s.cloak.rotation.x += .14 * g + .08 * Math.sin(t * 2.6) * g + .03 * Math.sin(t * 6.3) * g; s.cloak.rotation.z = .05 * Math.sin(t * 1.9) * g; }
  const tails = model.root.userData.m4tails; if (tails) tails.forEach((c, i) => { if (!c.userData.m4r) c.userData.m4r = { x: c.rotation.x, y: c.rotation.y, z: c.rotation.z }; const r = c.userData.m4r; c.rotation.x = r.x - .1 * g - .07 * Math.sin(t * 4.2 + i) * g; c.rotation.y = r.y + .06 * Math.sin(t * 3.1 + i * 2) * g; });
}
/* cloth bits from cosmetics: meshes / groups whose name says cloak, cape, coat, scarf, tail, sash, robe, band tail */
export function findTails(model) {
  const out = [], re = /(cloak|cape|coat|scarf|tail|sash|robe|haori|flap|ribbon)/i;
  model.root.traverse(o => { if (o !== model.root && o.name && re.test(o.name) && !(model.parts && o === model.parts.cloak)) out.push(o); });
  return out.slice(0, 12);
}

/* ================================================================== camera: fit the character into the layout's rect */
export const CAM = { dir: [1.5, .1, .16], target: [0, .78, 0], height: 1.7, fov: 32, fovP: 40 };
export function camSolve(L, t, intro, still, tgt, tgtH) {
  const TG = tgt || CAM.target;
  const fov = L.portrait ? CAM.fovP : CAM.fov, tan = Math.tan(fov * Math.PI / 360);
  const d = (tgtH || CAM.height) / (2 * tan * (L.char.h / L.vh));
  let yaw = 0, pitch = 0, ty = 0;
  if (!still) { yaw = Math.sin(t * .045) * .05 + Math.sin(t * .11) * .012; pitch = Math.sin(t * .06 + 1) * .02; ty = Math.sin(t * .09) * .02; }
  const e = intro == null ? 1 : ease(clamp(intro, 0, 1));
  const [dx, dy, dz] = CAM.dir, l = Math.hypot(dx, dy, dz), cy = Math.cos(yaw), sy = Math.sin(yaw);
  let x = (dx * cy - dz * sy) / l, z = (dx * sy + dz * cy) / l, y = dy / l + pitch;
  const k = d * (1 + .45 * (1 - e)), lift = .9 * (1 - e);
  return { fov, pos: [TG[0] + x * k, TG[1] + y * k + lift + ty, TG[2] + z * k], at: [TG[0], TG[1] + ty + lift * .3, TG[2]],
    off: [L.vw / 2 - (L.char.x + L.char.w / 2), L.vh / 2 - (L.char.y + L.char.h / 2)] };
}

/* ================================================================== the menu stage: OT's scene, renderer and model */
export const S = { started: false, timers: [], listeners: [], mo: null, introDone: false, introAt: 0, waitT: 0, tier: "high", world: null, stage: null, last: null, frames: 0, skipped: 0, logOpen: null, attached: 0, wrapped: 0 };
const later = (fn, ms) => { const t = setTimeout(fn, ms); S.timers.push(t); return t; };
const now = () => (W.performance && W.performance.now ? W.performance.now() : Date.now()) / 1000;
function T3() { try { const c = W.__SL2cctx && W.__SL2cctx(); return c && c.T3; } catch (e) { return null; } }
function texMaker(T) {
  return im => {
    let cv = null; try { cv = doc().createElement("canvas"); cv.width = im.w; cv.height = im.h; const x = cv.getContext && cv.getContext("2d"); if (x && x.createImageData) { const d = x.createImageData(im.w, im.h); d.data.set(im.data); x.putImageData(d, 0, 0); } } catch (e) {}
    const t = new T.CanvasTexture(cv || { width: im.w, height: im.h }); t.colorSpace = T.SRGBColorSpace || "srgb"; t.userData = { px: im }; t.needsUpdate = true; return t;
  };
}
export function saveInfo() {
  let o = null;
  try { const A = M2(), ls = W.localStorage; const i = parseInt(ls.getItem("shinobi_legacy_slot"), 10) || 0, k = A && A.slotKey ? A.slotKey(i) : (i ? "shinobi_legacy_save_v1_s" + (i + 1) : "shinobi_legacy_save_v1"); o = JSON.parse(ls.getItem(k) || ls.getItem(k + "_bak") || "null"); } catch (e) {}
  const chakra = o && o.kAura && AURA[o.kAura] ? AURA[o.kAura] : COLORS.chakra;
  return { save: o, chakra };
}
function stageOf(m) { const st = m && m.__stage; if (!st || !st.model || !st.model.root || !st.cam) return null; const sc = st.model.root.parent; return sc && sc.isScene !== false && sc.add ? { st, scene: sc } : null; }
export function attach(m) {
  const so = stageOf(m); if (!so) return null;
  const { st, scene } = so;
  if (st.__m4) return st.__m4;
  const T = T3(); if (!T) return null;
  const info = saveInfo();
  if (!S.world || S.world.tier !== S.tier) S.world = buildWorld(T, { tier: S.tier, tex: texMaker(T), chakra: info.chakra });
  else { S.world.chakraColor.set(info.chakra); S.world.flick.forEach(f => f.material.color.set(info.chakra)); S.world.motes.material.color.set(info.chakra); }
  const Wd = S.world, model = st.model, cam = st.cam;
  scene.add(Wd.group);
  scene.fog = new T.Fog(SKY.fog, 45, 620); scene.fog.__m4 = 1; const fog4 = scene.fog;
  // OT's lights: moonlight from the moon side, cool fill from the camera side, a chakra-blue rim (in-game lights untouched)
  const lights = (scene.children || []).filter(o => o && (o.isLight || o.isDirectionalLight || o.isHemisphereLight));
  const dirs = lights.filter(o => o.isDirectionalLight && o.name !== "m85Rim"), hemi = lights.find(o => o.isHemisphereLight), rim85 = lights.find(o => o.name === "m85Rim");
  if (hemi) { hemi.color && hemi.color.set(0x6f9cf0); hemi.groundColor && hemi.groundColor.set(0x0a1430); hemi.intensity = 1.05; }
  const md = Wd.moonDir;
  if (dirs[0]) { dirs[0].color.set(0xcfe4ff); dirs[0].intensity = 2.3; dirs[0].position.set(md.x * 10, md.y * 10, md.z * 10); }
  if (dirs[1]) { dirs[1].color.set(0x3b82ff); dirs[1].intensity = 1.1; dirs[1].position.set(4, 3, -3); }
  if (dirs[2]) { dirs[2].color.set(0x5fd8ff); dirs[2].intensity = .7; dirs[2].position.set(2.5, 1.2, -1.5); }
  if (rim85) rim85.intensity = 0;
  const parts = model.parts || {};
  const rest = [parts.armL && parts.armL.sh ? parts.armL.sh.position.clone() : null, parts.armR && parts.armR.sh ? parts.armR.sh.position.clone() : null];
  if (parts.blob) parts.blob.visible = false; if (parts.kunai) parts.kunai.visible = false;
  model.root.userData.m4tails = findTails(model);
  const S4 = { fog: fog4, st, scene, model, cam, rest, ground: null, last: 0, lastR: 0, t0: now(), V: T.Vector3, menu: m, sizeKey: "" };
  st.__m4 = S4; S.stage = S4; S.attached++;
  const ob = scene.onBeforeRender;
  scene.onBeforeRender = function (rd, sc, camera) {
    try { if (!S4.wrapped && rd && typeof rd.render === "function") wrap(S4, rd); } catch (e) {}
    if (camera !== cam) { Wd.group.visible = false; return; }
    if (!m.__m4) { Wd.group.visible = false; if (scene.fog && scene.fog.__m4) scene.fog = null; return; }  // menu4 switched off / Soul Society title: OT's own stage
    Wd.group.visible = true; if (S4.fog && scene.fog !== S4.fog) scene.fog = S4.fog;
    try { frame(S4, rd); } catch (e) { if (!S4.err) { S4.err = e; try { console.warn("menu4", e); } catch (x) {} } }
    if (ob && ob !== scene.onBeforeRender) try { ob.apply(this, arguments); } catch (e) {}
  };
  m.classList.add("m4Live");
  // menu2's 2D motes loop / stage sway would fight the scene: end it (its loop stops on the next frame)
  try { const A = M2(); if (A && A.S && A.S.fx && A.S.fx.m === m) A.S.fx = null; } catch (e) {}
  return S4;
}
function shown(m) { const d = doc(); return !!m && m.isConnected && m.classList.contains("show") && !(d && d.hidden) && !(W.SL && W.SL.playing); }
function wrap(S4, rd) {
  const orig = rd.render; S4.wrapped = 1; S.wrapped++; S4.rd = rd;
  if (S.tier !== "high" && rd.setPixelRatio && rd.getPixelRatio && rd.getPixelRatio() > 1) try { rd.setPixelRatio(1); } catch (e) {}
  rd.render = function (sc, camera) {
    if (sc === S4.scene && camera === S4.cam && S4.menu.__m4) {
      const m = S4.menu, t = now();
      if (!shown(m)) { S.skipped++; return; }
      const step = S.tier === "high" ? 0 : S.tier === "low" ? 1 / 30 - .002 : .5;
      if (step && t - S4.lastR < step) { S.skipped++; return; }
      S4.lastR = t;
    }
    return orig.apply(this, arguments);
  };
  S4.unwrap = () => { rd.render = orig; };
}
/* where the canvas really is on screen (viewport px). OT sizes its stage to a small box on every resize; menu4 keeps
   it full-screen, and if anything shrinks it again the camera still draws the right slice of the full frame */
function canvasRect(S4, L) {
  const cv = S4.st && S4.st.el; let r = null;
  try { r = cv && cv.getBoundingClientRect ? cv.getBoundingClientRect() : null; } catch (e) {}
  if (!r || !(r.width > 8) || !(r.height > 8)) return { x: 0, y: 0, w: L.vw, h: L.vh };
  if ((Math.abs(r.width - L.vw) > 2 || Math.abs(r.height - L.vh) > 2 || Math.abs(r.left) > 2 || Math.abs(r.top) > 2) && (!S4.fixAt || now() - S4.fixAt > 1)) {
    S4.fixAt = now(); S4.fixes = (S4.fixes || 0) + 1; const stg = cv.parentNode;
    if (stg && stg.style) setStyle(stg, { position: "absolute", left: "0", top: "0", right: "auto", bottom: "auto", width: "100%", height: "100%", transform: "none" });
    setStyle(cv, { width: "100%", height: "100%" });
  }
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}
export function debug() { const s4 = S.stage; return { version: VERSION, err: s4 && s4.err ? String(s4.err && s4.err.stack || s4.err) : null, box: s4 && s4.box, tgt: s4 && s4.tgt, noBox: s4 && s4.noBox, fixes: s4 && s4.fixes, cam: s4 && s4.cam ? s4.cam.position.toArray() : null, canvas: s4 && s4.st && s4.st.el && s4.st.el.getBoundingClientRect ? s4.st.el.getBoundingClientRect() : null, navN: S.navN, layout: S.last, frames: S.frames }; }
function frame(S4, rd) {
  try { const A = M2(); if (A && A.S && A.S.fx && A.S.fx.m === S4.menu) A.S.fx = null; } catch (e) {}  // menu2's 2D motes / sway: the scene replaces them
  const t = now() - S4.t0, dt = Math.min(.05, S4.last ? t - S4.last : .016), still = S.tier === "still"; S4.last = t; S.frames++;
  const L = S.last || layout4(W.innerWidth || 1280, W.innerHeight || 720, undefined, S.navN);
  if (S4.st.model && S4.st.model !== S4.model && S4.st.model.root) { S4.model = S4.st.model; S4.ground = null; S4.box = null; S4.reground = 0; S4.boxAt = -1; }
  const model = S4.model, cam = S4.cam;
  if (model.root && model.root.parent !== S4.scene && S4.scene.add) S4.scene.add(model.root);
  // pose: kneel + breathing / weight shift / head turns, then ground it on the ledge
  const P = kneelPose(still ? 0 : t, still);
  setPose(model, P, S4.rest);
  model.root.rotation.set(0, .42, 0);
  if (S4.ground == null || (t > 1.2 && !S4.reground)) { if (S4.ground != null) S4.reground = 1; const p0 = { ...KNEEL }; setPose(model, p0, S4.rest); model.root.position.set(0, 0, 0); const mn = legsMinY(model, S4.V); S4.ground = isFinite(mn) ? -mn + .01 : -.45; setPose(model, P, S4.rest); }
  model.root.position.set(0, S4.ground, -.05);
  if (!S4.box || S4.boxAt !== S4.reground) { const bx = bodyBox(model, S4.V); if (bx) { S4.box = bx; S4.tgt = [bx.center[0], bx.center[1] + .04, bx.center[2]]; } else { S4.box = null; S4.tgt = null; S4.noBox = (S4.noBox || 0) + 1; } S4.boxAt = S4.reground; }
  flutter(model, t, still);
  // camera
  const ia = S.introAt ? (now() - S.introAt) / 3.2 : 1, c = camSolve(L, t, S.introDone ? ia : 0, still, S4.tgt, S4.box ? clamp(Math.max(S4.box.size[1], Math.max(S4.box.size[0], S4.box.size[2]) * L.char.h / L.char.w) * 1.15, 1.1, 2.6) : 0);
  cam.fov = c.fov; cam.near = .1; cam.far = 1200; cam.position.set(...c.pos); cam.lookAt(c.at[0], c.at[1], c.at[2]);
  const cr = canvasRect(S4, L); if (cam.setViewOffset) cam.setViewOffset(L.vw, L.vh, c.off[0] + cr.x, c.off[1] + cr.y, cr.w, cr.h);
  cam.aspect = L.vw / L.vh; cam.updateProjectionMatrix && cam.updateProjectionMatrix();
  const Wd = S.world;
  // the moon sits at a fixed spot of the frame (upper left of the character), whatever the screen shape
  if (Wd.moon && cam.updateMatrixWorld) { cam.updateMatrixWorld(true); const mv = new S4.V(...moonNdc(L), .5); if (mv.unproject) { mv.unproject(cam).sub(cam.position).normalize(); Wd.moon.position.copy(cam.position).addScaledVector(mv, 420); } }
  updateWorld(Wd, t, dt, cam, still);
  // chakra flicker at the hands / around the body + a pulse on the rim light
  const f = still ? 0 : flicker(t), parts = model.parts || {}, v = new S4.V();
  model.root.updateMatrixWorld(true);
  Wd.flick.forEach((m, i) => { const src = i === 0 ? parts.torso : i === 1 ? parts.armL && (parts.armL.hand || parts.armL.el) : parts.armR && (parts.armR.hand || parts.armR.el); if (src && src.getWorldPosition) src.getWorldPosition(v); m.position.copy(v); if (i === 0) m.position.y += .1; m.quaternion.copy(cam.quaternion); m.material.opacity = f * (i ? .9 : .38) * (1 + .3 * Math.sin(t * 31 + i)); m.visible = f > .01; });
  const dirs = (S4.scene.children || []).filter(o => o && o.isDirectionalLight && o.name !== "m85Rim"); if (dirs[2]) { dirs[2].intensity = .7 + f * 1.6; dirs[2].color.copy(f > .01 ? Wd.chakraColor : dirs[2].color); }
  S4.scene.updateMatrixWorld(true); cam.updateMatrixWorld(true);
}

/* ================================================================== DOM: logo, labels, log toggle, layout */
export const LOGO = '<svg viewBox="0 0 640 230" role="img" aria-label="Shinobi Legacy: Remastered" preserveAspectRatio="xMidYMid meet"><defs>'
  + '<linearGradient id="m4lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#dff1ff"/><stop offset="1" stop-color="#7cc4ff"/></linearGradient>'
  + '<linearGradient id="m4br" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3b82ff" stop-opacity="0"/><stop offset=".18" stop-color="#3b82ff" stop-opacity=".9"/><stop offset=".7" stop-color="#5fd8ff" stop-opacity=".95"/><stop offset="1" stop-color="#a8d4ff" stop-opacity="0"/></linearGradient>'
  + '<filter id="m4gl" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="5" result="b"/><feColorMatrix in="b" type="matrix" values="0 0 0 0 .37  0 0 0 0 .78  0 0 0 0 1  0 0 0 .8 0"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'
  + '<path class="m4Brush" d="M18 150 C120 128 250 136 330 132 C420 128 520 120 626 112 L620 126 C520 140 430 150 330 152 C240 156 130 158 30 168 Z" fill="url(#m4br)"/>'
  + '<path class="m4Brush2" d="M60 176 C200 168 380 170 590 160 L586 166 C400 178 220 180 70 184 Z" fill="#5fd8ff" opacity=".55"/>'
  + '<g filter="url(#m4gl)" transform="skewX(-8)"><text class="m4T1" x="338" y="108" text-anchor="middle" textLength="560" lengthAdjust="spacingAndGlyphs" font-size="104" fill="url(#m4lg)" stroke="#061230" stroke-width="3" paint-order="stroke">SHINOBI LEGACY</text></g>'
  + '<path d="M300 32 l8 14 16 4 -16 4 -8 14 -8 -14 -16 -4 16 -4z" fill="#a8d4ff" opacity=".9"/>'
  + '<text class="m4T2" x="320" y="149" text-anchor="middle" textLength="330" lengthAdjust="spacingAndGlyphs" font-size="30" fill="#ffffff" letter-spacing="10">REMASTERED</text>'
  + '<text class="m4T3" x="320" y="212" text-anchor="middle" font-size="19" fill="#a8d4ff" letter-spacing="3">A new era begins</text></svg>';
const CLOUD_LBL = "Cloud";
function ensureCss() { const d = doc(); if (!d || (d.getElementById && d.getElementById("m4Css"))) return; const l = d.createElement("link"); l.id = "m4Css"; l.setAttribute("rel", "stylesheet"); l.setAttribute("href", CSS_HREF); (d.head || d.body).appendChild(l); }
const eligible = m => !!m && !!m.__m3 && !!m.__m85 && m.classList.contains("m3") && m.classList.contains("m85") && !off() && !(M3() && M3().inBleach && M3().inBleach(m));
function logToggle(m) {
  const news = q("#mmNews", m); if (!news || q("#m4LogT", news)) return;
  const h = q("h3", news);
  const b = el("button", { class: "m4LogT", id: "m4LogT", type: "button", "aria-controls": "mmNewsList", title: "Show / hide the update log", onclick: e => { e && e.stopPropagation && e.stopPropagation(); S.logOpen = !isOpen(); place(m); } }, el("i", { "aria-hidden": "true", text: "▾" }));
  if (h && h.parentNode === news && news.insertBefore) news.insertBefore(b, h.nextSibling || null); else news.append(b);
  if (h && !h.__m4) { h.__m4 = 1; h.addEventListener("click", () => { S.logOpen = !isOpen(); place(m); }); }
}
function isOpen() { const L = S.last; if (!L || !L.newsOpen) return false; if (S.logOpen != null) return S.logOpen; return L.vh >= 680 && L.vw >= 1200; }
function decorate(m) {
  if (!q(".m4Logo", m)) m.append(el("div", { class: "m4Logo", html: LOGO }));
  if (!q(".m4Shade", m)) { const s = el("div", { class: "m4Shade", "aria-hidden": "true" }); const f = m.firstElementChild || (m.children && m.children[0]); f && m.insertBefore ? m.insertBefore(s, f) : m.append(s); }
  const cl = q("#btnCloud", m); if (cl && !q(".m4Lbl", cl)) cl.append(el("span", { class: "m4Lbl", text: CLOUD_LBL }));
  const bar = q(".mm3Bar", m); if (bar) BAR_ORDER.forEach((id, i) => { const b = q("#" + id, bar); b && setStyle(b, { order: i }); });
  logToggle(m);
}
export function apply(m) {
  m = m || q("#mainMenu");
  if (!eligible(m)) { if (m && m.__m4) unapply(m); return false; }
  if (!m.__m4) { ensureCss(); m.__m4 = 1; m.classList.add("m4"); m.setAttribute("data-m4q", S.tier); decorate(m); intro(m); place(m); }
  else { decorate(m); if (navCount(m) !== S.navN || (S.last && (S.last.vw !== Math.max(240, W.innerWidth || 1280) || S.last.vh !== Math.max(240, W.innerHeight || 720)))) place(m); }
  if (!(m.__stage && m.__stage.__m4)) attach(m);
  return true;
}
function unapply(m) { m.__m4 = 0; m.classList.remove("m4", "m4Live", "m4Intro"); }
export function place(m) {
  m = m || q("#mainMenu"); if (!m || !m.__m4) return null;
  const A = M3(); S.navN = navCount(m); const L = layout4(W.innerWidth || 1280, W.innerHeight || 720, (A && A.S && A.S.ins) || undefined, S.navN);
  S.last = L;
  const open = isOpen();
  m.setAttribute("data-m4", L.portrait ? "portrait" : "landscape"); m.setAttribute("data-m4cols", String(L.cols));
  m.classList.toggle("m4Tight", L.s < .72); m.classList.toggle("m4LogOpen", open);
  setStyle(m, { "--m3s": L.s, "--m3b": px(L.b), "--m3p": px(L.p), "--m3g": px(L.gap), "--m4row": px(L.rowH || 30) });
  const box = (e, r) => { if (!e) return; if (!r) { setStyle(e, { display: "none" }); return; } setStyle(e, { display: null, position: "absolute", left: px(r.x), top: px(r.y), right: "auto", bottom: "auto", width: px(r.w), height: px(r.h), "min-width": "0", "max-width": "none", transform: "none", margin: "0" }); };
  box(q(".mm3Card", m), L.card); box(q(".mm3Nav", m), L.nav); box(q(".m4Logo", m), L.logo);
  box(q("#m3Story", m), L.widget); box(q("#mpStatus", m), L.chip); box(q(".mm3Foot", m), L.plate);
  box(q(".mm3Bar", m), L.bar); box(q("#btnOwner", m), L.own); box(q("#btnLogChip", m), L.logChip);
  box(q(".mm3News", m), L.portrait ? null : (open ? L.newsOpen : L.newsShut));
  const t = q("#m4LogT", m); if (t) { t.setAttribute("aria-expanded", String(open)); t.setAttribute("aria-label", open ? "Hide the update log" : "Show the update log"); if (!L.newsOpen) setStyle(t, { display: "none" }); else setStyle(t, { display: null }); }
  const stg = q(".mm3Stage", m); if (stg) setStyle(stg, { left: "0", top: "0", width: "100%", height: "100%", position: "absolute" });
  const b = doc().body;
  if (b && b.classList) {
    b.classList.toggle("m85Rc", !!L.rc); b.classList.add("m4Menu");
    if (L.rc) setStyle(b, { "--m85rcX": px(L.rc.x), "--m85rcY": px(L.rc.y), "--m85rcW": px(L.rc.w), "--m85rcH": px(L.rc.h) });
  }
  return L;
}

/* ================================================================== staged intro (after the loading screen) */
function intro(m) {
  if (S.introDone) return;
  const d = doc();
  if (d.getElementById && d.getElementById("loading")) {
    m.classList.add("m4Wait");
    if (!S.waitT) { const t0 = Date.now(); S.waitT = setInterval(() => { if (!d.getElementById("loading") || Date.now() - t0 > 25000) { clearInterval(S.waitT); S.waitT = 0; reveal(q("#mainMenu")); } }, 150); S.timers.push(S.waitT); }
    return;
  }
  reveal(m);
}
function reveal(m) {
  S.introDone = true; S.introAt = now();
  if (!m || !m.classList) return;
  m.classList.remove("m4Wait");
  if (S.tier === "still") { S.introAt = now() - 10; return; }
  m.classList.add("m4Intro"); later(() => { const x = q("#mainMenu"); x && x.classList.remove("m4Intro"); }, 3400);
}

/* ================================================================== start / stop */
function tick() {
  try {
    const m = q("#mainMenu");
    if (!m) { const b = doc().body; b && b.classList && b.classList.remove("m4Menu"); return; }
    if (!off() && m.classList.contains("mm3")) { const A = M3(), B = M2(); try { A && A.apply && A.apply(m); B && B.apply && B.apply(m); } catch (e) {} }
    if (apply(m)) place(m);
  } catch (e) {}
}
export function start() {
  if (S.started || off()) return api; S.started = true; S.tier = tier();
  const add = (t, ev, fn) => { try { t.addEventListener(ev, fn); S.listeners.push([t, ev, fn]); } catch (e) {} };
  // registered after menu3's / menu2's resize listeners (this module loads after them): menu4's rects win
  add(W, "resize", () => later(() => place(), 20));
  add(W, "orientationchange", () => later(() => place(), 220));
  S.timers.push(setInterval(tick, 500));
  try { const ui = doc().getElementById && doc().getElementById("ui"); if (ui && typeof W.MutationObserver === "function") { const mo = new W.MutationObserver(tick); mo.observe(ui, { childList: true }); S.mo = mo; } } catch (e) {}
  tick();
  return api;
}
export function stopAll() {
  try { S.mo && S.mo.disconnect(); } catch (e) {} S.mo = null;
  S.timers.forEach(t => { clearInterval(t); clearTimeout(t); }); S.timers = []; S.waitT = 0;
  S.listeners.forEach(([t, e, f]) => { try { t.removeEventListener(e, f); } catch (x) {} }); S.listeners = [];
  S.started = false;
}
export const api = { VERSION, LOGO, start, stop: stopAll, apply, place, layout4, rectList4, overlap, tier, off, attach, buildWorld, updateWorld, kneelPose, setPose, legsMinY, modelBox, bodyBox, navCount, fadeGeo, debug, moonNdc, camSolve, saveInfo, flicker, gust, NAV_ORDER, BAR_ORDER, COLORS, AURA, KNEEL, CAM, S };
W.SLMenu4 = api;
if (W.__slMenu4Auto !== false && (W.document || globalThis.document) && !off()) start();
