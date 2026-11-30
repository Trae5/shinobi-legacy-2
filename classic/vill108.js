// up108 VILLAGE ART PASS (Shinobi Legacy: Remastered). Restyles the open-world village kit (houses, halls, shops,
// apartments, pagodas, trees, blossoms, lanterns, stone lanterns, gates) per village, in place:
//   Leaf  warm orange/red tile roofs, cream plaster, dark timber, cherry + bright green trees
//   Sand  sandstone adobe, rounded parapets, domes, timber vigas, acacia and dry scrub
//   Mist  teal/blue roofs with deep eaves, pale walls on dark stone bases, pines and bamboo
//   Cloud white walls, lilac/violet tiered roofs with gold trim, white and lilac blossom trees
//   Stone grey stone ground floor, timber upper floor, dark slate roofs, dark banners, hardy conifers
// Kit geometry stays inside each call's original footprint (same w/d, same tree/lantern spot) and adds/removes no
// colliders. After a village is built (ow.js ensureVillage hook): afterVillage() recolours the inline landmarks (Leaf
// office tower, Thunder Spire, Great Rock Tower, Sand round towers/residence) in place, then placeProps() puts the
// common props kit into the village (lanterns on main streets, gate banners, market stalls, benches/crates/carts,
// well, gazebo, arched bridge + pond, trees, grass, rocks/mesas) away from streets, roads, gates, doors, landmark lots,
// mission spots and the plaza, each with a collider from its returned footprint (flag v108). The classic hub gets the
// matching palette through hubPal(). Everything is drawn into the same merged, vertex-coloured chunk builders ow.js
// already uses (no new meshes, materials or draw calls); the mobile path gets cheaper variants and about a third of
// the props. Emblems are ORIGINAL geometric marks (sprout ring, dune bars, droplet triad, bolt, cut block).
// Off switch: localStorage slVill108 = "0" (the kit then returns the untouched originals).
const G = globalThis;
let ON = true;
try { ON = !(G.localStorage && G.localStorage.getItem("slVill108") === "0"); } catch (e) { ON = true; }

// ---------- colour helpers (same maths as ow.js et/lt) ----------
export const sh = (c, k) => { const r = Math.min(255, Math.max(0, Math.round((c >> 16 & 255) * k))), g = Math.min(255, Math.max(0, Math.round((c >> 8 & 255) * k))), b = Math.min(255, Math.max(0, Math.round((c & 255) * k))); return r << 16 | g << 8 | b; };
export const mix = (a, b, t) => Math.round((a >> 16 & 255) * (1 - t) + (b >> 16 & 255) * t) << 16 | Math.round((a >> 8 & 255) * (1 - t) + (b >> 8 & 255) * t) << 8 | Math.round((a & 255) * (1 - t) + (b & 255) * t);
const hsh = (x, z, k = 0) => { let n = (Math.round(x * 7.31) * 73856093) ^ (Math.round(z * 5.17) * 19349663) ^ (k * 83492791); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const pick = (a, u) => a[Math.min(a.length - 1, Math.floor(u * a.length))];

// ---------- village styles ----------
export const STYLE = {
  leaf: { wall: [0xF3E6C8, 0xEEDDB8, 0xF6EBD2, 0xE9D6B0], roof: [0xD9572B, 0xE36B32, 0xC8452A, 0xE8803A, 0xB83E2A], timber: 0x5A3A26, base: 0x9C8A72, trim: 0xF2C14E, glow: 0xFF9A4A, banner: 0xC8452A, emblem: 0xF6EBD2 },
  sand: { wall: [0xE5C38D, 0xDAB077, 0xEBCD9C, 0xD3A46C], roof: [0xC8743F, 0xD98A4E, 0x2F9AA0, 0xE0B07A], timber: 0x7A4E2C, base: 0xB89468, trim: 0x8E5A32, glow: 0xFFC06A, banner: 0x2F8F96, emblem: 0xF3E3C0 },
  mist: { wall: [0xDCE4E6, 0xC9D5DA, 0xE6ECEC, 0xBFCBD0], roof: [0x2F7F8C, 0x2A6B87, 0x3B8FA0, 0x24597A, 0x356E7C], timber: 0x2E3A40, base: 0x5E6B70, trim: 0x9FC4CC, glow: 0xBFE8FF, banner: 0x2A6B87, emblem: 0xE6F2F4 },
  cloud: { wall: [0xF7F5F0, 0xEFECF4, 0xFBFAF6, 0xE9E4EF], roof: [0x6E5BA8, 0x5A4C96, 0x7F6BB8, 0x4B3F86], timber: 0x3D3350, base: 0xB9B4C2, trim: 0xD9A93A, glow: 0xFFE7A0, banner: 0x5A4C96, emblem: 0xF2C84C },
  stone: { wall: [0x9C9B94, 0x8C8C86, 0xA8A59C, 0x83847F], roof: [0x474C54, 0x3D424A, 0x565B62, 0x4F4A45], timber: 0x5E432C, base: 0x6E6B66, trim: 0x3A3632, glow: 0xFFB060, banner: 0x3B2A2E, emblem: 0xC9B48A, upper: [0x8A6A4A, 0x7C5E40, 0x94744F] },
};
// village areas (centres = REG.VSITES / game Ww; Leaf = the open-world Leaf district + the classic hub)
export const AREAS = { sand: [-1620, 1460, 285], mist: [1660, 540, 250], cloud: [260, -1880, 265], stone: [-1760, -1120, 275] };
export function villageAt(x, z) {
  for (const k in AREAS) { const a = AREAS[k]; if (Math.hypot(x - a[0], z - a[1]) < a[2] + 60) return k; }
  if (x > -620 && x < 90 && Math.abs(z) < 230) return "leaf";
  return null;
}
const wpos = (t, x = 0, z = 0) => [t.ox + x * t.cs + z * t.sn, t.oz - x * t.sn + z * t.cs];
let LQ = false; // set by setQuality (ow create(g, mobile))
export function setQuality(mobile) { LQ = !!mobile; }

// ---------- ORIGINAL emblems (flat, on a plate facing +z at local z) ----------
export function emblem(t, v, x, y, z, s, col, plate) {
  const q = (a, b, c, d) => t.quad([x + a[0] * s, y + a[1] * s, z], [x + b[0] * s, y + b[1] * s, z], [x + c[0] * s, y + c[1] * s, z], [x + d[0] * s, y + d[1] * s, z], col);
  const tr = (a, b, c) => t.tri([x + a[0] * s, y + a[1] * s, z], [x + b[0] * s, y + b[1] * s, z], [x + c[0] * s, y + c[1] * s, z], col);
  if (plate !== undefined) { const n = 8; for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2; t.tri([x, y, z - .01], [x + Math.cos(a0) * s * 1.15, y + Math.sin(a0) * s * 1.15, z - .01], [x + Math.cos(a1) * s * 1.15, y + Math.sin(a1) * s * 1.15, z - .01], plate); } }
  if (v === "leaf") { // sprout: stem + two leaves
    q([-.07, -.8], [.07, -.8], [.07, .1], [-.07, .1]);
    q([0, -.05], [-.55, .05], [-.75, .55], [-.2, .45]); q([0, .05], [.2, .6], [.7, .75], [.5, .2]);
  } else if (v === "sand") { // three dune bars, stepped
    q([-.75, -.6], [.75, -.6], [.6, -.35], [-.6, -.35]); q([-.55, -.12], [.55, -.12], [.4, .12], [-.4, .12]); q([-.3, .36], [.3, .36], [.15, .6], [-.15, .6]);
  } else if (v === "mist") { // droplet triad
    for (const [cx, cy] of [[0, .3], [-.42, -.35], [.42, -.35]]) { tr([cx, cy + .38], [cx - .22, cy - .05], [cx + .22, cy - .05]); tr([cx - .22, cy - .05], [cx, cy - .3], [cx + .22, cy - .05]); }
  } else if (v === "cloud") { // bolt
    q([.1, .85], [.45, .85], [.05, .05], [-.3, .05]); q([-.3, .05], [.35, .05], [-.1, -.85], [-.05, -.85]);
  } else { // stone: cut block (square in square)
    q([-.7, -.7], [.7, -.7], [.7, -.48], [-.7, -.48]); q([-.7, .48], [.7, .48], [.7, .7], [-.7, .7]); q([-.7, -.48], [-.48, -.48], [-.48, .48], [-.7, .48]); q([.48, -.48], [.7, -.48], [.7, .48], [.48, .48]);
    q([-.22, -.22], [.22, -.22], [.22, .22], [-.22, .22]);
  }
}
// hanging banner on a building face (local, facing +z), stays within 0.25 of the wall
export function banner(t, v, x, y, z, w, h) {
  const S = STYLE[v];
  t.box(x, y + h, z + .06, w + .3, .1, .1, S.timber);
  t.box(x, y, z + .02, w, h, .05, S.banner, 0, { lid: false });
  if (!LQ) emblem(t, v, x, y + h * .58, z + .085, Math.min(w, h) * .34, S.emblem);
}

// ---------- building ----------
function windows(H, n, w, d, c, fh, floors, few) {
  if (!H || !H.Ct) return;
  H.Ct(n, w, d / 2, c, fh, floors, Math.max(1, Math.floor(w / (few ? 3 : 2.6))));
  if (few) { if (!LQ) H.l0(n, d, w / 2, c, fh, floors, Math.max(1, Math.floor(d / 3.6))); return; }
  if (!LQ) { H.Ct(n, w, -d / 2, c, fh, floors, Math.max(1, Math.floor(w / 3)), -1); H.l0(n, d, w / 2, c, fh, floors, Math.max(1, Math.floor(d / 3.2))); H.l0(n, d, -w / 2, c, fh, floors, Math.max(1, Math.floor(d / 3.2)), -1); }
}
function styledHouse(v, t, n, e, H) {
  const S = STYLE[v], o = e.w, s = e.d, r = e.floors || 1, fh = e.fh || 3.1, c = e.base || 0, d = r * fh;
  const u = hsh(t.ox, t.oz, 1), u2 = hsh(t.ox, t.oz, 2);
  const wall = pick(S.wall, u), roof = pick(S.roof, u2), tim = S.timber;
  const hall = e.kind === "hall" || e.roofType === "tiered";
  t.box(0, c - 1.2, 0, o + .5, 1.6, s + .5, v === "mist" || v === "stone" ? S.base : (e.plinth || S.base));
  if (v === "stone") {
    t.box(0, c, 0, o, Math.min(d, fh), s, wall);
    if (r > 1) t.box(0, c + fh, 0, o - .1, d - fh, s - .1, pick(S.upper, u));
    t.box(0, c + fh - .15, 0, o + .25, .3, s + .25, tim);
  } else t.box(0, c, 0, o, d, s, wall);
  if (v !== "sand" && v !== "stone") for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) t.box(a * (o / 2 - .12), c, b * (s / 2 - .12), .34, d, .34, tim);
  for (let k = 1; k < r; k++) {
    t.box(0, c + k * fh - .12, 0, o + .16, .24, s + .16, v === "cloud" ? S.trim : tim);
    if (v !== "sand") t.frustum(0, c + k * fh - .3, 0, o + 1.6, s + 1.6, o + .2, s + .2, .55, roof, 0, !1);
  }
  windows(H, n, o, s, c, fh, r, v === "stone" || e.kind === "adobe");
  // door + noren / arch
  if (v === "sand") { t.box(0, c, s / 2 + .02, 1.3, 2.1, .08, sh(S.timber, .8)); t.cyl(0, c + 2.1, s / 2 + .02, .65, .65, .08, sh(wall, .82), 6, !0); }
  else { t.box(0, c, s / 2 + .02, 1.3, 2.1, .08, sh(tim, .8)); t.box(0, c + 1.45, s / 2 + .1, 1.6, .7, .04, v === "leaf" ? 0x2E4A7A : S.banner, 0, { lid: false }); }
  const top = c + d;
  if (v === "sand") {
    t.box(0, top, 0, o + .2, .5, s + .2, sh(wall, .93));
    for (let k = 0; k < 6; k++) t.box(-o / 2 + .4 + k * (o - .8) / 5, top - .3, s / 2 + .2, .18, .18, .5, S.timber);
    if (u2 < .55 || hall) t.dome(0, top + .4, 0, Math.min(o, s) * (hall ? .42 : .3), u2 < .25 ? S.roof[2] : pick([S.roof[0], S.roof[1], S.roof[3]], u), LQ ? 8 : 10, LQ ? 3 : 4, .85);
    else { t.box(-o * .25, top + .5, -s * .2, 1.6, .9, 1.6, sh(wall, .95)); t.box(o * .2, top + .5, s * .1, .2, 1.6, .2, S.timber); t.box(o * .2 - .6, top + 1.9, s * .1, 1.4, .08, 1, S.banner, 0, {}); }
  } else if (v === "cloud") {
    t.box(0, top - .05, 0, o + .4, .2, s + .4, S.trim);
    t.hip(0, top, 0, o + 1.6, s + 1.6, 1.8, roof);
    t.box(0, top + 1.2, 0, o * .58, hall ? 1.8 : 1.3, s * .58, wall);
    t.box(0, top + 1.2 + (hall ? 1.8 : 1.3) - .1, 0, o * .58 + .3, .16, s * .58 + .3, S.trim);
    t.hip(0, top + 1.2 + (hall ? 1.8 : 1.3), 0, o * .86, s * .86, hall ? 2.4 : 1.7, roof);
    t.cyl(0, top + 1.2 + (hall ? 4.1 : 2.9), 0, .16, .05, 1.1, S.trim, 6, !0);
  } else if (v === "mist") {
    t.frustum(0, top - .1, 0, o + 1.6, s + 1.6, o + .4, s + .4, .5, sh(roof, .9), 0, !1);
    t.hip(0, top + .35, 0, o + .9, s + .9, Math.max(2.1, Math.min(o, s) * .5), roof, 0, .5);
    if (hall) { t.box(0, top + 2.2, 0, o * .5, 1.4, s * .5, wall); t.hip(0, top + 3.5, 0, o * .75, s * .75, 1.9, roof, 0, .5); }
  } else if (v === "stone") {
    t.gable(0, top, 0, s + 1.2, o + 1, Math.max(1.8, s * .45), roof, Math.PI / 2, sh(pick(S.upper, u), .8));
    t.box(o * .28, top + .4, -s * .2, .8, Math.max(2.2, s * .45) + .6, .8, S.base);
    if (hall) { t.box(0, top + .6, 0, o * .45, 1.6, s * .45, wall); t.gable(0, top + 2.2, 0, s * .6, o * .6, 1.8, roof, Math.PI / 2); }
  } else { // leaf: flared double eave + hip, ridge cap
    t.frustum(0, top - .1, 0, o + 1.6, s + 1.6, o + .4, s + .4, .45, sh(roof, .88), 0, !1);
    t.hip(0, top + .3, 0, o + 1.1, s + 1.1, Math.max(1.7, Math.min(o, s) * .42), roof);
    const ry = top + .3 + Math.max(1.7, Math.min(o, s) * .42);
    t.box(0, ry - .12, 0, .3, .24, Math.max(.6, (s + 1.1) / 2 - (o + 1.1) / 2 + (s + 1.1) * .07) * 2, sh(roof, .7));
    if (hall) { t.box(0, ry - .4, 0, o * .5, 1.5, s * .5, wall); t.hip(0, ry + 1, 0, o * .78, s * .78, 2, roof); }
  }
  // per-village front dressing (inside the footprint, flush with the facade)
  if (!LQ && (hall || u < .35) && o > 3.6) {
    if (v === "stone" || v === "mist" || v === "cloud") for (const a of [-1, 1]) banner(t, v, a * (o / 2 - .55), c + .5, s / 2, .55, 1.6);
    else banner(t, v, o / 2 - .6, c + .6, s / 2, .5, 1.3);
  }
  if (e.lanterns || hall) for (const a of [-1, 1]) n.cyl(a * (o / 2 - .5), c + 2, s / 2 + .5, .22, .22, .5, S.glow, 8, !0, !0);
  return d;
}
const SAND_CLOTH = [0xC8452A, 0x2F9AA0, 0xE8A84A, 0x8E3B2E, 0xF0DDB0];
// Sand: flat-roof sandstone adobe, parapet with rounded merlons, timber vigas, cloth door awning, optional dome
// (kept from the original call: e.domeR), roof terrace hut on some. Same w/d footprint as the original adobe call.
function sandHouse(t, n, e, H) {
  const S = STYLE.sand, o = e.w, s = e.d, r = e.floors || 1, fh = e.fh || 3.2, c = e.base || 0, d = r * fh;
  const u = hsh(t.ox, t.oz, 11), u2 = hsh(t.ox, t.oz, 12), wall = pick(S.wall, u), tr = sh(wall, .86);
  t.box(0, c - 1.2, 0, o + .4, 1.5, s + .4, e.plinth || S.base, 0, { lid: false });
  t.box(0, c, 0, o, d, s, wall, 0, { lid: false });
  if (r > 1) t.box(0, c + fh - .15, 0, o + .25, .3, s + .25, tr, 0, { lid: false });
  windows(H, n, o, s, c, fh, r, true);
  // door + cloth awning (above head height)
  t.box(0, c, s / 2 + .02, 1.3, 2.2, .08, sh(S.timber, .8), 0, { lid: false });
  t.frustum(0, c + 2.45, s / 2 + .45, 2.6, .9, 2.6, .05, .25, pick(SAND_CLOTH, u2), 0, !1);
  // flat roof inside a parapet (a hollow box: outer walls + inner lid one step down) + timber vigas
  t.box(0, top0(c, d), 0, o, .7, s, tr, 0, { lid: false });
  t.box(0, c + d - .02, 0, o - .5, .04, s - .5, sh(wall, .9));
  if (!LQ) for (let k = 0; k < 3; k++) t.box(-o / 3 + k * o / 3, c + d - .35, s / 2 + .18, .18, .18, .4, S.timber, 0, { lid: false });
  if (e.domeR) t.dome(0, c + d, 0, e.domeR, u2 < .4 ? S.roof[2] : pick([S.roof[0], S.roof[1], S.roof[3]], u), 8, 3, .85);
  else if (u2 > .6 && o > 4) t.frustum(-o * .22, c + d, -s * .18, Math.min(2.6, o * .4), Math.min(2.4, s * .4), .3, .3, 1.1, pick(SAND_CLOTH, u), 0, !0);
  if (e.lanterns) for (const a of [-1, 1]) n.box(a * (o / 2 - .5), c + 2, s / 2 + .5, .35, .45, .35, S.glow);
  return d;
}
const top0 = (c, d) => c + d;
export function building(B0, H) {
  return function (t, n, e) {
    const [wx, wz] = wpos(t), v = villageAt(wx, wz);
    if (!v || !e || !e.w || !e.d) return B0(t, n, e);
    const S = STYLE[v], u = hsh(wx, wz, 3);
    if (v === "sand" && e.kind !== "shop") return sandHouse(t, n, e, H);
    const keep = e.kind === "shop" || (v === "leaf" && e.kind === "apt");
    if (keep) {
      const f = Object.assign({}, e, { wall: pick(S.wall, u), roof: pick(S.roof, hsh(wx, wz, 4)), trim: e.kind === "apt" ? (e.trim || S.timber) : S.timber, awn: v === "sand" ? pick(SAND_CLOTH, u) : e.awn ? pick(S.roof, u) : (v === "leaf" ? 0xC8452A : S.banner), signC: S.timber, signT: S.trim });
      const d = B0(t, n, f), c = e.base || 0, fh = e.fh || 3.1;
      if (e.kind === "shop" && (e.floors || 1) === 1 && v !== "sand") { // a village roof over the stall
        if (v === "stone") t.gable(0, c + fh + .2, -.3, e.d - .4, e.w + .4, 1.3, pick(S.roof, u), Math.PI / 2); else t.hip(0, c + fh + .2, -.3, e.w + .6, e.d - .2, 1.3, pick(S.roof, u));
      }
      return d;
    }
    return styledHouse(v, t, n, e, H);
  };
}
export function pagoda(D0) {
  return function (t, n, e) {
    const [wx, wz] = wpos(t), v = villageAt(wx, wz); if (!v) return D0(t, n, e);
    const S = STYLE[v];
    return D0(t, n, Object.assign({}, e, { roof: pick(S.roof, hsh(wx, wz, 5)), wall: S.wall[0], trim: v === "cloud" ? S.trim : S.timber }));
  };
}

// ---------- vegetation ----------
function cherry(t, x, z, y0, s, k, cols) {
  const L = Math.max(0, 2 - 1.62 * s), y = y0 + L; // canopy always clears head height (1.9 m)
  t.cyl(x, y0, z, .3 * s, .18 * s, 2.5 * s + L, 0x5B3A2A, 6, !1);
  t.box(x + .45 * s, y + 2.3 * s, z, .8 * s, .16 * s, .16 * s, 0x5B3A2A, k);
  t.blob(x, y + 3.3 * s, z, 1.8 * s, cols[0], .78, k);
  t.blob(x + .9 * s, y + 3.4 * s, z + .4 * s, 1.1 * s, cols[1], .8, k + 1);
  if (!LQ) t.blob(x - .9 * s, y + 3.6 * s, z - .4 * s, 1.05 * s, cols[2], .8, k + 2);
}
function pine(t, x, z, y0, s, k, col) {
  const L = Math.max(0, 1.95 - 2.05 * s), y = y0 + L;
  t.cyl(x, y0, z, .22 * s, .16 * s, 2.3 * s + L, 0x4A3526, 5, !1);
  const n = LQ ? 2 : 3;
  for (let i = 0; i < n; i++) { const r = (1.8 - i * .5) * s, yy = y + (2.05 + i * 1.3) * s; t.cyl(x, yy, z, r, .05, 1.9 * s, sh(col, 1 + i * .07), 7, !1, !0, k); }
}
function bamboo(t, x, z, y, s, k) {
  const n = LQ ? 3 : 5;
  for (let i = 0; i < n; i++) { const a = k + i * 2.4, rr = .2 * s * (i ? 1 : 0), bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr, h = (4.6 + (i % 3) * .8) * s; t.cyl(bx, y, bz, .09 * s, .07 * s, h, i % 2 ? 0x6E9A3E : 0x7DAA48, 4, !1); if (!LQ) t.blob(bx, y + h, bz, .55 * s, 0x5E8E3A, .7, k + i); }
}
function acacia(t, x, z, y0, s, k) {
  const L = Math.max(0, 2.2 - 2.4 * s), y = y0 + L;
  t.cyl(x, y0, z, .2 * s, .12 * s, 2.8 * s + L, 0x6E4A2C, 5, !1);
  t.box(x + .5 * s, y + 2.6 * s, z, 1 * s, .14 * s, .14 * s, 0x6E4A2C, k);
  t.blob(x, y + 3.4 * s, z, 2.3 * s, 0x8A9A45, .28, k);
  if (!LQ) t.blob(x + 1.3 * s, y + 3.1 * s, z + .3 * s, 1.3 * s, 0x9AA852, .3, k + 1);
}
function round(t, x, z, y0, s, k, a, b) {
  const L = Math.max(0, 2 - 1.5 * s), y = y0 + L;
  t.cyl(x, y0, z, .3 * s, .2 * s, 2.6 * s + L, 0x6E4A2C, 6, !1);
  t.blob(x, y + 3.4 * s, z, 1.9 * s, a, .85, k); t.blob(x + .9 * s, y + 4 * s, z + .4 * s, 1.3 * s, b, .85, k + 1);
}
export function tree(u0) {
  return function (t, x, z, y, s = 1, lc, tc, k = 0) {
    const [wx, wz] = wpos(t, x, z), v = villageAt(wx, wz); if (!v) return u0(t, x, z, y, s, lc, tc, k);
    const u = hsh(wx, wz, 7);
    if (v === "leaf") return u < .2 ? cherry(t, x, z, y, s, k, [0xF5B3C8, 0xF7C6D6, 0xEE9DB8]) : round(t, x, z, y, s, k, pick([0x5C9E3A, 0x6BAE3E, 0x4F8F36], u), 0x86C24E);
    if (v === "sand") return u < .78 ? acacia(t, x, z, y, s * .95, k) : round(t, x, z, y, s * .8, k, 0x8F9440, 0xA4A64E);
    if (v === "mist") return u < .22 ? bamboo(t, x, z, y, s, k) : pine(t, x, z, y, s * 1.1, k, pick([0x2F5F4A, 0x2A5546, 0x356A52], u));
    if (v === "cloud") return u < .5 ? cherry(t, x, z, y, s, k, u < .25 ? [0xF4F1FA, 0xFFFFFF, 0xE6E0F2] : [0xC9B3E6, 0xD8C6EE, 0xB89ADB]) : round(t, x, z, y, s, k, pick([0x5E9A5A, 0x6AA866], u), 0x8CC27A);
    return u < .6 ? pine(t, x, z, y, s, k, pick([0x3E5A34, 0x46613A], u)) : round(t, x, z, y, s * .9, k, 0x56703E, u < .8 ? 0xB0783A : 0x6E8448);
  };
}
export function blossom(V0) {
  return function (t, x, z, y, s = 1, k = 0) {
    const [wx, wz] = wpos(t, x, z), v = villageAt(wx, wz); if (!v) return V0(t, x, z, y, s, k);
    if (v === "cloud") return cherry(t, x, z, y, s, k, k % 2 ? [0xC9B3E6, 0xD8C6EE, 0xB89ADB] : [0xF4F1FA, 0xFFFFFF, 0xE6E0F2]);
    if (v === "sand") return acacia(t, x, z, y, s, k);
    if (v === "mist") return cherry(t, x, z, y, s, k, [0xE8C8DC, 0xF1D9E6, 0xDDB4CC]);
    if (v === "stone") return cherry(t, x, z, y, s, k, [0xE9A35A, 0xD9863E, 0xF0B870]);
    return cherry(t, x, z, y, s, k, k % 2 ? [0xF5B3C8, 0xF7C6D6, 0xEE9DB8] : [0xF8C8D8, 0xFAD7E2, 0xF0A9C0]);
  };
}

// ---------- props ----------
export function drawStoneLantern(t, n, v, x, z, y = 0) {
  const S = STYLE[v], st = v === "sand" ? 0xC9A87A : v === "cloud" ? 0xD8D4DE : v === "mist" ? 0x8E9A9E : 0x9A968C;
  t.cyl(x, y, z, .45, .42, .3, sh(st, .9), 6, !0);
  t.cyl(x, y + .3, z, .18, .16, 1, st, 6, !1);
  t.cyl(x, y + 1.3, z, .45, .42, .2, st, 6, !0);
  n.box(x, y + 1.5, z, .5, .5, .5, S.glow);
  t.cyl(x, y + 2, z, .55, .1, .5, v === "cloud" ? S.trim : sh(st, .85), 6, !0);
  if (!LQ) t.cyl(x, y + 2.5, z, .12, .02, .22, sh(st, .8), 5, !0);
}
export function stoneLantern(F0) {
  return function (t, n, x, z, y = 0) { const [wx, wz] = wpos(t, x, z), v = villageAt(wx, wz); if (!v) return F0(t, n, x, z, y); drawStoneLantern(t, n, v, x, z, y); };
}
export function drawLanternPost(t, n, v, x, z, y = 0, h = 2.6, col) {
  const S = STYLE[v];
  t.cyl(x, y, z, .09, .11, h, S.timber, 6, !0);
  t.box(x, y + h, z, .55, .12, .55, S.timber);
  n.cyl(x, y + h + .12, z, .26, .26, .55, col === undefined ? S.glow : col, LQ ? 6 : 8, !0, !0);
  t.frustum(x, y + h + .67, z, .7, .7, .1, .1, .3, v === "cloud" ? S.trim : S.timber);
}
export function lanternPost(O0) {
  return function (t, n, x, z, y = 0, h = 2.6, col) { const [wx, wz] = wpos(t, x, z), v = villageAt(wx, wz); if (!v) return O0(t, n, x, z, y, h, col); drawLanternPost(t, n, v, x, z, y, h, col); };
}
const GATE = { leaf: [0xD9442A, 0x2B2420], sand: [0xB8663A, 0x5A3A22], mist: [0x2E5A66, 0x1E2A30], cloud: [0xF2EEE6, 0xD9A93A], stone: [0x5A544E, 0x2E2A28] };
export function drawGate(t, v, x, z, a = 0, s = 1) {
  const [p, top] = GATE[v], h = Math.cos(a), i = Math.sin(a), at = k => [x + k * h, z - k * i];
  for (const k of [-1, 1]) { const [cx, cz] = at(k * 2.2 * s); t.cyl(cx, 0, cz, .28 * s, .24 * s, 5.2 * s, p, 8, !0); if (!LQ) t.cyl(cx, 0, cz, .3 * s, .3 * s, .5 * s, top, 8, !0); }
  t.box(x, 5 * s, z, 6.8 * s, .45 * s, .6 * s, top, a);
  t.box(x, 5.45 * s, z, 7.2 * s, .2 * s, .7 * s, top, a);
  t.box(x, 4.1 * s, z, 5.4 * s, .32 * s, .4 * s, p, a);
  if (!LQ) { t.box(x, 4.4 * s, z, .6 * s, .6 * s, .44 * s, top, a); emblemAt(t, v, x + i * .23 * s, 4.7 * s, z + h * .23 * s, a, .24 * s, p); }
}
export function torii(q0) {
  return function (t, x, z, a, s = 1, col) { const [wx, wz] = wpos(t, x, z), v = villageAt(wx, wz); if (!v) return q0(t, x, z, a, s, col); drawGate(t, v, x, z, a, s); };
}
function emblemAt(t, v, x, y, z, a, s, col) { // emblem in world-local plane rotated by yaw a around (x,z)
  const b = new Rot(t, x, z, a); emblem(b, v, 0, y, 0, s, col);
}
class Rot { // tiny adapter: local (x,y,z) -> builder coords with an extra yaw
  constructor(t, x, z, a) { this.t = t; this.x = x; this.z = z; this.c = Math.cos(a); this.s = Math.sin(a); }
  p(v) { return [this.x + v[0] * this.c + v[2] * this.s, v[1], this.z - v[0] * this.s + v[2] * this.c]; }
  tri(a, b, c, col) { this.t.tri(this.p(a), this.p(b), this.p(c), col); }
  quad(a, b, c, d, col) { this.t.quad(this.p(a), this.p(b), this.p(c), this.p(d), col); }
}

// ---------- reusable common props kit (builder-local, +z = front). Used for the props sheet and by modules that
// want a village prop; each returns its footprint {hw,hd} so a caller can add a matching collider.
export const PROPS = {
  gate(t, v, x, z, a = 0, s = 1) { drawGate(t, v, x, z, a, s); return { hw: 3.6 * s, hd: .4 * s }; },
  lantern(t, n, v, x, z) { drawLanternPost(t, n, v, x, z, 0); return { r: .3 }; },
  stoneLantern(t, n, v, x, z) { drawStoneLantern(t, n, v, x, z, 0); return { r: .6 }; },
  banner(t, v, x, z) { t.cyl(x, 0, z, .07, .07, 3.4, STYLE[v].timber, 5, !0); t.box(x + .45, 3.3, z, 1.1, .08, .08, STYLE[v].timber); t.box(x + .45, 1.3, z, .8, 1.9, .05, STYLE[v].banner, 0, { lid: false }); emblem(t, v, x + .45, 2.45, z + .035, .26, STYLE[v].emblem); return { r: .25 }; },
  fence(t, v, x, z, len = 6, a = 0) { const S = STYLE[v], n = Math.max(2, Math.round(len / 1.5)); for (let i = 0; i <= n; i++) { const k = -len / 2 + i * len / n; t.box(x + k * Math.cos(a), 0, z - k * Math.sin(a), .16, 1.1, .16, S.timber, a); } t.box(x, .75, z, len, .1, .08, sh(S.timber, 1.2), a); t.box(x, .35, z, len, .1, .08, sh(S.timber, 1.2), a); return { hw: len / 2, hd: .15 }; },
  bridge(t, v, x, z, len = 8, w = 2.4, a = 0) { const S = STYLE[v]; t.box(x, .4, z, w, .25, len, sh(S.timber, 1.25), a); for (const sd of [-1, 1]) { t.box(x + sd * w / 2 * Math.cos(a), .65, z - sd * w / 2 * Math.sin(a), .1, .7, len, S.timber, a); } return { hw: w / 2, hd: len / 2 }; },
  archBridge(t, v, x, z, len = 9, w = 2.4) { const S = STYLE[v], n = 7; for (let i = 0; i < n; i++) { const f = (i + .5) / n, y = Math.sin(f * Math.PI) * 1.3; t.box(x, .2 + y, z - len / 2 + f * len, w, .22, len / n + .05, v === "leaf" ? 0xD9442A : sh(S.timber, 1.2)); t.box(x - w / 2, .4 + y, z - len / 2 + f * len, .1, .6, len / n + .05, S.timber); t.box(x + w / 2, .4 + y, z - len / 2 + f * len, .1, .6, len / n + .05, S.timber); } t.cyl(x, -.05, z, len * .7, len * .7, .06, 0x3E86A8, 12, !0); return { hw: w / 2, hd: len / 2 }; },
  well(t, v, x, z) { const S = STYLE[v], st = v === "sand" ? 0xC9A87A : 0x8E8A84; t.cyl(x, 0, z, 1, 1, .8, st, 10, !1); t.cyl(x, .8, z, 1.05, 1.05, .12, sh(st, 1.1), 10, !0); t.cyl(x, .5, z, .82, .82, .32, 0x2E5A7A, 10, !0); for (const a of [-1, 1]) t.box(x + a * .95, .8, z, .14, 1.6, .14, S.timber); t.hip(x, 2.4, z, 2.4, 1.6, .7, pick(S.roof, .3), Math.PI / 2); return { r: 1.1 }; },
  cart(t, v, x, z, a = 0) { const S = STYLE[v]; t.box(x, .7, z, 1.4, .5, 2.2, sh(S.timber, 1.3), a); for (const sd of [-1, 1]) t.cyl(x + sd * .8, 0, z + .3, .5, .5, .12, S.timber, 8, !0); t.box(x, .7, z + 1.9, .1, .1, 1.6, S.timber); t.box(x, 1.2, z - .4, 1.1, .5, .8, 0xB88A4A); return { hw: .9, hd: 1.4 }; },
  crates(t, v, x, z) { const c = 0xB98A55; t.box(x, 0, z, .9, .9, .9, c); t.box(x + .95, 0, z + .1, .8, .8, .8, sh(c, .92), .3); t.box(x + .3, .9, z, .7, .7, .7, sh(c, 1.08), .6); return { hw: 1, hd: .6 }; },
  gazebo(t, n, v, x, z) { const S = STYLE[v]; t.cyl(x, 0, z, 3, 3, .35, S.base, 8, !0); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; t.cyl(x + Math.cos(a) * 2.4, .35, z + Math.sin(a) * 2.4, .14, .14, 2.8, S.timber, 6, !1); } t.cyl(x, 3.1, z, 3.3, .3, 1.5, pick(S.roof, .4), 6, !0); if (v === "cloud") t.cyl(x, 3.05, z, 3.32, 3.32, .1, S.trim, 6, !1); t.cyl(x, 4.6, z, .12, .02, .7, S.trim, 5, !0); n.cyl(x, 2.3, z, .3, .3, .5, S.glow, 6, !0, !0); return { r: 3 }; },
  stall(t, n, v, x, z) { const S = STYLE[v]; t.box(x, 0, z, 3, .95, 1.3, sh(S.timber, 1.3)); for (const a of [-1, 1]) t.box(x + a * 1.4, 0, z - .5, .12, 2.4, .12, S.timber); t.hip(x, 2.4, z, 3.6, 2.2, .8, pick(S.roof, .6)); for (let i = 0; i < 4; i++) t.box(x - 1.1 + i * .7, .95, z + .2, .4, .25, .4, [0xE8603A, 0xF2C14E, 0x7DAA48, 0xC8452A][i]); banner(t, v, 0 + x, .9, z + .66, .9, .8); return { hw: 1.6, hd: .8 }; },
  bench(t, v, x, z, a = 0) { const S = STYLE[v]; t.box(x, .42, z, 1.7, .1, .45, sh(S.timber, 1.3), a); t.box(x, .5, z - .2 * Math.cos(a), 1.7, .45, .08, sh(S.timber, 1.15), a); for (const k of [-1, 1]) t.box(x + k * .7 * Math.cos(a), 0, z - k * .7 * Math.sin(a), .12, .42, .4, S.timber, a); return { hw: .9, hd: .3 }; },
  rock(t, v, x, z, s = 1, k = 0) { const c = { leaf: 0x8F8A80, sand: 0xC08A58, mist: 0x7E8C92, cloud: 0xA8A2B4, stone: 0x7A766E }[v]; t.blob(x, .4 * s, z, 1.1 * s, c, .7, k, .3); t.blob(x + .9 * s, .2 * s, z + .3 * s, .6 * s, sh(c, 1.1), .7, k + 1, .3); if (v === "cloud" || v === "stone") t.cyl(x - .8 * s, 0, z - .5 * s, .55 * s, .1 * s, 3.4 * s, sh(c, .95), 5, !0); if (v === "sand") t.frustum(x - 1 * s, 0, z - .5 * s, 1.4 * s, 1.2 * s, 1.1 * s, .9 * s, 1.6 * s, 0xB0704A); return { r: 1.2 * s }; },
  grass(t, v, x, z) { const c = { leaf: 0x6FAE3E, sand: 0xC2B064, mist: 0x5E8E6A, cloud: 0x7DB86A, stone: 0x6E8048 }[v]; for (let i = 0; i < 5; i++) { const a = i * 1.3, r = .25 * (i % 3); t.cyl(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, .12, .01, .6 + (i % 2) * .3, c, 3, !1); } return { r: 0 }; },
  tile(t, v, x, z, w = 2, d = 2) { const c = { leaf: 0xB9A98E, sand: 0xD8B884, mist: 0x8F9CA0, cloud: 0xD9D4DE, stone: 0x8A8680 }[v]; t.box(x, -.02, z, w - .06, .06, d - .06, c); return { hw: 0, hd: 0 }; },
};

// ---------- the hook ow.js calls: (kit key, original fn, ow helpers) -> fn ----------
// ---------------------------------------------------------------------------------------------------------------
// Landmark / inline restyle. The villages' landmarks (Leaf office tower, Thunder Spire, Great Rock Tower, the Sand
// round towers and residence) are drawn inline by ow.js, not through the kit. After a village is built and before its
// builders become meshes, recolour those triangles in place: no vertex moves, so footprints and colliders are untouched.
// Kit triangles (KR ranges) are skipped (already styled). Flat ground-facing tris (streets, plazas, decks) are skipped.
const s2l = x => x <= .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4), l2s = x => x <= .0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - .055;
function toHsv(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, mx ? d / mx : 0, mx]; }
function fromHsv(h, s, v) { const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c; const k = Math.floor(h / 60) % 6; const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][k]; return [r + m, g + m, b + m]; }
const hx = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
const inHue = (h, a, b) => a <= b ? h >= a && h <= b : h >= a || h <= b;
// rule(v, rgb sRGB 0..1, ny, dy) -> new sRGB or null. ny = |normal.y|, dy = triangle height span (m)
const RULE = {
  // Leaf office tower: orange/red tower walls -> cream plaster, red bands/roofs kept, darker trims to timber
  leaf(c, ny, dy) { const [h, s, v] = toHsv(...c); if (ny < .3 && dy > 1.2 && inHue(h, 345, 40) && s > .4 && v > .5) return hx(mix(0xF3E6C8, 0xEEDDB8, .5)); if (ny > .3 && inHue(h, 345, 40) && s > .4) return fromHsv(h < 30 ? Math.max(8, h * .8) : h, Math.min(.85, s * 1.08), Math.min(.92, v * 1.02)); return null; },
  // Sand: warm sandstone, terracotta dome tops, teal kept
  sand(c, ny, dy) { const [h, s, v] = toHsv(...c); if (inHue(h, 18, 50) && s > .18) { if (ny > .3 && ny < .97 && v > .45 && s > .35) return fromHsv(22, Math.min(.72, s * 1.15), Math.min(.86, v)); return fromHsv(Math.max(28, Math.min(38, h)), Math.min(.6, s * 1.1), Math.min(.95, v * 1.04)); } if (inHue(h, 0, 17) && s > .3 && ny > .3) return fromHsv(20, s, v); return null; },
  // Mist: blue-grey roofs -> deep teal, walls cool white
  mist(c, ny, dy) { const [h, s, v] = toHsv(...c); if (inHue(h, 185, 240) && s > .08 && s < .8) { if (ny > .3) return fromHsv(190, Math.max(.45, s), Math.max(.32, Math.min(.62, v * 1.05))); if (dy > 1.2 && v > .6) return fromHsv(195, Math.min(.08, s), Math.min(.92, v * 1.05)); } return null; },
  // Cloud: blue spire bands -> gold rings, blue walls/roofs -> violet
  cloud(c, ny, dy) { const [h, s, v] = toHsv(...c); if (inHue(h, 190, 245) && s > .2) { if (ny < .3 && dy < 1.0 && v > .45) return hx(0xD9A93A); return fromHsv(258, Math.min(.6, s * 1.05), Math.min(.8, v)); } return null; },
  // Stone: orange-brown masonry -> grey stone (tall walls) / slate (sloped tops), small timber kept
  stone(c, ny, dy) { const [h, s, v] = toHsv(...c); if (inHue(h, 12, 48) && s > .22) { if (ny < .3 && dy > 1.2) return fromHsv(40, .06, Math.min(.72, Math.max(.4, v * .95))); if (ny >= .3 && ny < .97) return fromHsv(215, .1, Math.max(.22, v * .6)); } return null; },
};
// where the restyle applies: Leaf only around its office tower; the others village-wide (inline landmarks + towers)
const LANDMARK = { leaf: [[-515, 0, 34]] };
export function restyle(ctx) {
  const v = ctx.id, R = RULE[v]; if (!R || !ON) return 0;
  const zone = LANDMARK[v], A = v === "leaf" ? null : AREAS[v]; let n = 0;
  for (const [, ch] of ctx.out) {
    const B = ch.g, p = B.p, c = B.c, K = KR.get(B) || []; let ki = 0;
    for (let i = 0; i < c.length; i += 9) {
      while (ki < K.length && K[ki + 1] <= i) ki += 2;
      if (ki < K.length && K[ki] <= i) continue;
      const cx = (p[i] + p[i + 3] + p[i + 6]) / 3, cz = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
      if (zone) { if (!zone.some(q => Math.hypot(cx - q[0], cz - q[1]) < q[2])) continue; }
      else if (Math.hypot(cx - A[0], cz - A[1]) > A[2] + 40) continue;
      const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], wx = p[i + 6] - p[i], wy = p[i + 7] - p[i + 1], wz = p[i + 8] - p[i + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, L = Math.hypot(nx, ny, nz) || 1, an = Math.abs(ny) / L;
      if (an > .97) continue;
      const dy = Math.max(p[i + 1], p[i + 4], p[i + 7]) - Math.min(p[i + 1], p[i + 4], p[i + 7]);
      const o = R([l2s(c[i]), l2s(c[i + 1]), l2s(c[i + 2])], an, dy); if (!o) continue;
      const q = [s2l(o[0]), s2l(o[1]), s2l(o[2])];
      for (let k = 0; k < 9; k += 3) { c[i + k] = q[0]; c[i + k + 1] = q[1]; c[i + k + 2] = q[2]; }
      n++;
    }
  }
  return n;
}

// ---------------------------------------------------------------------------------------------------------------
// Props placed in the world. Geometry goes into the village's merged chunk builders (no new meshes = no new draw
// calls); each prop adds its kit footprint as a collider. Every spot is checked against: village streets and the
// open-world roads (NPC paths), gates, doors and landmark lots (X0 lots + big spots), mission/quest spots (SP.SPOTS),
// village centres / spawn plazas, existing colliders and pads, water and slopes. Mobile places about a third.
export const PLACED = {};
function gates(v, D, A) {
  const out = [];
  if (v === "leaf") { const W = D.REG && D.REG.LEAF_WALL, G = D.REG && D.REG.LEAF_GATES; if (W && G) for (const g of G) { const p = W[g.i]; if (p) out.push([p[0], p[1]]); } return out; }
  const cx = A[0], cz = A[1];
  for (const rd of (D.REG && D.REG.ROADS) || []) { const P = rd.pts; if (!P || P.length < 2) continue; for (const [e, f] of [[0, 1], [P.length - 1, P.length - 2]]) { const d = Math.hypot(P[e][0] - cx, P[e][1] - cz); if (d > A[2] + 12) continue; const ang = Math.atan2(cx - P[e][0], cz - P[e][1]); out.push([P[e][0], P[e][1], ang]); out.push([P[e][0] + Math.sin(ang) * 14, P[e][1] + Math.cos(ang) * 14, ang, 1]); } }
  return out;
}
const segD = (x, z, a, b, c, d) => { const dx = c - a, dz = d - b, L = dx * dx + dz * dz; let t = L ? ((x - a) * dx + (z - b) * dz) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - a - dx * t, z - b - dz * t); };
export function placeProps(ctx, X0) {
  const v = ctx.id, D = ctx.D, W = ctx.world; if (!ON || !STYLE[v]) return [];
  const leaf = v === "leaf", A = leaf ? [-400, 0, 170] : AREAS[v], cx = A[0], cz = A[1];
  const inArea = (x, z) => leaf ? (D.REG && D.REG.inLeaf ? D.REG.inLeaf(x, z) && (!D.REG.polyDist || D.REG.polyDist(x, z) > 14) : x < -230 && x > -600 && Math.abs(z) < 180) && !(Math.abs(x) < 215 && Math.abs(z) < 215) : Math.hypot(x - cx, z - cz) < A[2] - 26;
  // obstacles
  const segs = [], lines = [];
  for (const [P, w] of W.streets || []) if (P.some(a => inArea(a[0], a[1]))) lines.push([P, w / 2]);
  for (const [P, w] of W.streets || []) for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; if (segD(cx, cz, a[0], a[1], b[0], b[1]) < A[2] + 300) segs.push([a[0], a[1], b[0], b[1], w / 2]); }
  const cols = [], pads = [];
  for (const [, ch] of ctx.out) { for (const c of ch.cols) cols.push(c); for (const p of ch.pads || []) pads.push(p); }
  const keep = []; // [x,z,r]
  const G = gates(v, D, A); for (const g of G) keep.push([g[0], g[1], g[3] ? 6 : 9]);
  for (const r of (X0 && X0[v]) || []) { const lx = r[1], lz = r[2], wx = leaf ? lx : cx + lx, wz = leaf ? lz : cz + lz; keep.push([wx, wz, r[4] ? Math.hypot(r[4], r[5]) / 2 + 4 : 12]); if (r[4]) keep.push([wx + Math.sin(r[3]) * (r[5] / 2 + 3), wz + Math.cos(r[3]) * (r[5] / 2 + 3), 7]); }
  for (const [, ch] of ctx.out) for (const b of ch.big || []) if (b && b.position) keep.push([b.position.x, b.position.z, 8]);
  for (const s of (D.SP && D.SP.SPOTS) || []) keep.push([s.at[0], s.at[1], (s.r || 6) + 6]);
  keep.push(leaf ? [-515, 0, 30] : [cx, cz, 30]); // village plaza / spawn ring
  const WY = D.TER && D.TER.WATER_Y !== undefined ? D.TER.WATER_Y : -1e9, HG = D.HGT || {};
  const placed = [], list = PLACED[v] = [];
  const REJ = {}; const no = k => (REJ[k] = (REJ[k] || 0) + 1, false);
  const clear = (x, z, r) => {
    if (!inArea(x, z)) return no('area');
    for (const s of segs) { const m = s[4] + r + 1.2; if (x < Math.min(s[0], s[2]) - m || x > Math.max(s[0], s[2]) + m || z < Math.min(s[1], s[3]) - m || z > Math.max(s[1], s[3]) + m) continue; if (segD(x, z, s[0], s[1], s[2], s[3]) < m) return no('street'); }
    if (HG.roadDist && HG.roadDist(x, z) < r + 4.5) return no('road');
    if (HG.riverDist && HG.riverDist(x, z) < r + 4) return no('river');
    if (D.SP && D.SP.spotClear && D.SP.spotClear(x, z, r + 6)) return no('spot');
    for (const k of keep) if (Math.hypot(x - k[0], z - k[1]) < k[2] + r) return no('keep');
    for (const c of cols) { if (Math.abs(c.x - x) > 40 || Math.abs(c.z - z) > 40) continue; if (c.r !== undefined) { if (Math.hypot(c.x - x, c.z - z) < c.r + r + .6) return no('col'); } else { const a = c.rot || 0, dx = x - c.x, dz = z - c.z, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a); if (Math.abs(lx) < (c.hw || 0) + r + .6 && Math.abs(lz) < (c.hd || 0) + r + .6) return no('col'); } }
    for (const p of pads) { const px = p.x !== undefined ? p.x : p.cx, pz = p.z !== undefined ? p.z : p.cz; if (px === undefined) continue; const pr = p.r || Math.hypot(p.hw || 2, p.hd || 2); if (Math.hypot(px - x, pz - z) < pr + r + .6) return no('pad'); }
    for (const q of placed) if (Math.hypot(q[0] - x, q[1] - z) < q[2] + r + 1.5) return no('spacing');
    const y = ctx.ground(x, z); if (!(y > WY + .5)) return no('water');
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, yy = ctx.ground(x + Math.cos(a) * (r + .5), z + Math.sin(a) * (r + .5)); if (!(Math.abs(yy - y) < .9) || !(yy > WY + .3)) return no('slope'); }
    return true;
  };
  const put = (kind, x, z, r, yaw, draw, glow) => {
    const y = ctx.ground(x, z), t = ctx.gb(x, z).at(x, y, z, yaw), n = ctx.glow(x, z).at(x, y, z, yaw);
    const f = draw(t, n) || {}; t.reset(); n.reset();
    placed.push([x, z, r]);
    let col = null;
    if (f.r) col = { x, z, r: f.r, v108: 1 };
    else if (f.hw) col = { x, z, hw: f.hw, hd: f.hd, rot: yaw, v108: 1 };
    if (col) ctx.col(col);
    list.push({ kind, x: +x.toFixed(2), z: +z.toFixed(2), r, yaw: +yaw.toFixed(3), col });
  };
  const P = PROPS, mob = LQ, cap = (d, m) => mob ? m : d;
  // walk a polyline: calls f(x, z, ux, uz) every `step` metres
  const walk = (P, step, f, d0 = step / 2) => { let acc = step - d0; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!L) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; let d = step - acc; while (d < L) { if (f(a[0] + ux * d, a[1] + uz * d, ux, uz) === false) return; d += step; } acc = (acc + L) % step; } };
  // 1) lanterns along the main streets (the widest streets of the village), alternating sides
  const wmax = lines.reduce((m, l) => Math.max(m, l[1]), 0);
  let nL = 0, side = 1; const stepL = cap(22, 40), maxL = cap(56, 18);
  for (const [Pl, hw] of lines) { if (hw < wmax * .6 || nL >= maxL) continue; walk(Pl, stepL, (px, pz, ux, uz) => { side = -side; for (const sd of [side, -side]) { const off = hw + 2.4, x = px - uz * off * sd, z = pz + ux * off * sd; if (clear(x, z, .45)) { put("lantern", x, z, .45, 0, (t, n) => v === "stone" || v === "mist" ? P.stoneLantern(t, n, v, 0, 0) : P.lantern(t, n, v, 0, 0)); nL++; break; } } return nL < maxL; }); }
  // 2) banners at the gates (just inside the gate, both sides of the road)
  for (const g of G) { if (!leaf && !g[3]) continue; const ang = leaf ? Math.atan2(-400 - g[0], 0 - g[1]) : g[2]; const ux = Math.sin(ang), uz = Math.cos(ang); for (const sd of [-1, 1]) for (const [fw, off] of [[9, 4.5], [9, 6], [12, 5], [12, 7.5], [15, 6], [18, 5], [18, 8], [22, 6], [26, 6]]) { const x = g[0] + ux * fw - uz * off * sd, z = g[1] + uz * fw + ux * off * sd; if (clear(x, z, .4)) { put("banner", x, z, .4, ang + Math.PI / 2, t => P.banner(t, v, 0, 0)); break; } } }
  // 3) market: food stalls on a ring round the plaza, facing in
  const pc = leaf ? [-470, -95] : [cx, cz]; let nS = 0; const maxS = cap(7, 3);
  for (let ring = 36; ring <= 150 && nS < maxS; ring += 9) for (let k = 0; k < 24 && nS < maxS; k++) { const a = k / 24 * Math.PI * 2 + ring * .07, x = pc[0] + Math.cos(a) * ring, z = pc[1] + Math.sin(a) * ring; if (clear(x, z, 2)) { put("stall", x, z, 2, Math.atan2(pc[0] - x, pc[1] - z), (t, n) => P.stall(t, n, v, 0, 0)); nS++; } }
  // 4) street life: benches / crates / carts beside streets
  let nB = 0; const maxB = cap(20, 6), kinds = ["bench", "crates", "cart", "bench", "crates"];
  for (const [Pl, hw] of lines) { if (nB >= maxB) break; walk(Pl, 37, (px, pz, ux, uz) => { const kd = kinds[nB % kinds.length], r = kd === "cart" ? 1.7 : 1.1, sd = hsh(px, pz, 21) < .5 ? -1 : 1, off = hw + r + 1.5, x = px - uz * off * sd, z = pz + ux * off * sd; if (clear(x, z, r)) { put(kd, x, z, r, Math.atan2(ux, uz), t => P[kd](t, v, 0, 0)); nB++; } return nB < maxB; }, 11); }
  // 5) one well, one gazebo, one arched bridge over a pond (open space, sampled outward from the plaza)
  const open = (r, k0) => { for (let ring = 40; ring < A[2]; ring += 7) for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2 + k0, x = pc[0] + Math.cos(a) * ring, z = pc[1] + Math.sin(a) * ring; if (clear(x, z, r)) return [x, z]; } return null; };
  let q;
  if ((q = open(1.4, .3))) put("well", q[0], q[1], 1.4, 0, t => P.well(t, v, 0, 0));
  if ((q = open(3.4, 1.9))) put("gazebo", q[0], q[1], 3.4, 0, (t, n) => P.gazebo(t, n, v, 0, 0));
  if ((q = open(5.4, 3.7))) put("archBridge", q[0], q[1], 5.4, hsh(q[0], q[1], 3) * Math.PI, t => { P.archBridge(t, v, 0, 0, 7, 2.2); return { r: 5 }; });
  // 6) greenery: village trees (styled kit tree), dry grass / tufts, and rocks (mesas in Sand)
  const T = tree(() => 0); let nT = 0, nG = 0, nR = 0; const maxT = cap(26, 8), maxG = cap(46, 10), maxR = cap(8, 3);
  for (let k = 0; k < 900 && (nT < maxT || nG < maxG || nR < maxR); k++) {
    const a = hsh(k, v.length, 31) * Math.PI * 2, rr = 34 + hsh(k, 7, 32) * (A[2] - 34), x = pc[0] + Math.cos(a) * rr, z = pc[1] + Math.sin(a) * rr, u = hsh(k, 3, 33);
    if (nR < maxR && u < .08) { const s = .8 + hsh(k, 1, 34) * .7; if (clear(x, z, 1.6 * s)) { put(v === "sand" ? "mesa" : "rock", x, z, 1.6 * s, a, t => P.rock(t, v, 0, 0, s, k)); nR++; } }
    else if (nT < maxT && u < .45) { const s = .85 + hsh(k, 2, 35) * .4; if (clear(x, z, .7)) { put("tree", x, z, .7, 0, t => { T(t, 0, 0, 0, s, 0, 0, k); return { r: .45 }; }); nT++; } }
    else if (nG < maxG) { if (clear(x, z, .5)) { put("grass", x, z, .5, a, t => P.grass(t, v, 0, 0)); nG++; } }
  }
  return list;
}
// called by ow.js ensureVillage right after a village builder ran (before its builders become meshes)
export function afterVillage(ctx, X0) {
  if (!ON || !ctx || !STYLE[ctx.id]) return;
  let a = 0, b = [];
  try { a = restyle(ctx); } catch (e) { console.warn("up108 restyle", e); }
  try { b = placeProps(ctx, X0); } catch (e) { console.warn("up108 props", e); }
  return { recoloured: a, props: b.length };
}

// ---------------------------------------------------------------------------------------------------------------
// Classic hub (game.js buildScene -> uT): the hub houses/landmarks take wall/roof/trim from the village palette (Et).
// Hand uT a restyled copy of that palette (same geometry, so the same colliders); the original object is untouched.
const HUBPAL = { leaf: [0xF3E6C8, 0xD9572B, 0x5A3A26], sand: [0xE5C38D, 0xC8743F, 0x7A4E2C], mist: [0xDCE4E6, 0x2F7F8C, 0x2E3A40], cloud: [0xF7F5F0, 0x6E5BA8, 0x3D3350], stone: [0x9C9B94, 0x474C54, 0x5E432C] };
export function hubPal(i) { const q = ON && i && HUBPAL[i.id]; return q ? Object.assign({}, i, { wall: q[0], roof: q[1], trim: q[2] }) : i; }

const WRAP = { building, pagoda, tree, blossom, stoneLantern, lanternPost, torii };
const cache = new Map();
// kit ranges: which triangles of a chunk builder came from a (restyled) kit call, so the landmark/inline restyle
// pass below leaves them alone
const KR = new WeakMap();
function tracked(w) {
  return function (t, ...a) {
    if (!t || !t.c) return w.call(this, t, ...a);
    const s0 = t.c.length, r = w.call(this, t, ...a), e0 = t.c.length;
    if (e0 > s0) { let L = KR.get(t); if (!L) KR.set(t, L = []); const n = L.length; if (n && L[n - 1] === s0) L[n - 1] = e0; else L.push(s0, e0); }
    return r;
  };
}
export function get(k, f, H) {
  if (!ON || !WRAP[k]) return f;
  let w = cache.get(f); if (!w) { w = tracked(WRAP[k](f, H)); cache.set(f, w); } return w;
}
export const api = { get on() { return ON; }, set on(v) { ON = !!v; cache.clear(); }, get, setQuality, villageAt, STYLE, PROPS, emblem, banner, afterVillage, restyle, placeProps, hubPal, PLACED, KR, version: "up108" };
G.__SLv108 = api;
