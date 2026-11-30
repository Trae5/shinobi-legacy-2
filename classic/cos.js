/* cos.js (up70) - Shinobi Legacy: Remastered, how shop cosmetics look on a character.
   attach(model, ids, opts) puts the equipped cosmetics on a character built by the game's buildCharacter (your own
   shinobi, other players, the shop preview). Everything is small and cheap: sprites with the game's soft dot,
   a few boxes/cylinders with the game's toon materials, no lights, no shadows, particle counts halved on phones.
   Looks only: nothing here changes stats, damage or speed.
   The game calls model.animate(dt, st) every frame; attach() wraps it so poses (emotes) and effects run right after. */
import { CATALOG } from "./catalog.js?v=up99c";
import { cosBuild as UX75 } from "./ux_main.js?v=up99c";
const W = typeof window !== "undefined" ? window : globalThis;
const C = () => { try { return W.__SL2cctx && W.__SL2cctx(); } catch (e) { return null; } };
const hexN = (c) => typeof c === "number" ? c : parseInt(String(c || "#ffffff").replace("#", ""), 16) || 0xffffff;
const lowFx = () => { try { return !!(W.SL && W.SL.isTouch) || (W.SL && W.SL.settings && W.SL.settings.quality === "low"); } catch (e) { return false; } };
let IDX = null; const items = () => IDX || (IDX = new Map(CATALOG.items.map((x) => [x.id, x])));
export function itemOf(id, extra) { return (extra && extra.get && extra.get(id)) || items().get(id) || null; }

// ---------------------------------------------------------------- tiny canvas textures (cloak patterns, masks)
const texCache = new Map();
function canvasTex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const T = C().T3; const cv = W.document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d"); draw(g, w, h);
  const t = new T.CanvasTexture(cv); texCache.set(key, t); return t;
}
function cloakTex(L) {
  return canvasTex("cl|" + L.c1 + L.c2 + L.pat, 64, 128, (g, w, h) => {
    g.fillStyle = L.c1; g.fillRect(0, 0, w, h); g.fillStyle = L.c2; g.strokeStyle = L.c2;
    g.fillRect(0, h - 8, w, 8);
    if (L.pat === "clouds") for (const [x, y, r] of [[18, 40, 9], [44, 70, 11], [20, 100, 8]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.arc(x + r, y + 2, r * 0.8, 0, 7); g.arc(x - r * 0.8, y + 3, r * 0.7, 0, 7); g.fill(); }
    else if (L.pat === "flames") { g.beginPath(); g.moveTo(0, h - 8); for (let x = 0; x <= w; x += 8) g.lineTo(x, h - 8 - (x / 8 % 2 ? 30 + (x * 7 % 13) : 8)); g.lineTo(w, h - 8); g.fill(); }
    else if (L.pat === "crest") { g.lineWidth = 3; g.beginPath(); g.arc(w / 2, 42, 14, 0, 7); g.stroke(); g.beginPath(); g.moveTo(w / 2, 30); g.lineTo(w / 2, 54); g.moveTo(w / 2 - 10, 42); g.lineTo(w / 2 + 10, 42); g.stroke(); g.fillRect(0, 0, w, 4); }
    else if (L.pat === "waves") { g.lineWidth = 2; for (let y = 30; y < h - 10; y += 22) { g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(x, y + Math.sin(x / 7) * 4); g.stroke(); } }
  });
}
function markTex(L) {
  return canvasTex("fm|" + L.kind + L.c1, 64, 64, (g, w) => {
    g.strokeStyle = g.fillStyle = L.c1; g.lineWidth = 3; g.lineCap = "round";
    if (L.kind === "whiskers") for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(32 + s * 10, 36 + i * 5); g.lineTo(32 + s * 26, 34 + i * 6); g.stroke(); }
    else if (L.kind === "fangs") for (const s of [-1, 1]) { g.beginPath(); g.moveTo(32 + s * 10, 26); g.lineTo(32 + s * 14, 42); g.lineTo(32 + s * 18, 26); g.fill(); }
    else if (L.kind === "diamond") { g.beginPath(); g.moveTo(32, 4); g.lineTo(38, 12); g.lineTo(32, 20); g.lineTo(26, 12); g.fill(); }
    else if (L.kind === "stripes") for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(32 + s * 8, 30 + i * 8); g.lineTo(32 + s * 28, 28 + i * 8); g.stroke(); }
  });
}

// ---------------------------------------------------------------- the pieces
function mesh(T, geo, mat, parent, x = 0, y = 0, z = 0) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.userData.cos = 1; parent.add(m); return m; }
function dot(T, ctx, color, size, add = true) { const s = new T.Sprite(new T.SpriteMaterial({ map: ctx.softDot(), color: hexN(color), transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending })); s.scale.setScalar(size); s.userData.cos = 1; return s; }
const ATTACK = /atk|attack|light|heavy|combo|melee|strike|slash|swing/i;
const EMOTE_DUR = { bow: 1.6, hop: 1.4, spin: 1.5, meditate: 4, salute: 1.6, flex: 2 };

export function attach(model, ids, opts = {}) {
  const ctx = C(); if (!ctx || !model || !model.root) return null;
  const T = ctx.T3, P = model.parts || {}, toon = ctx.toon, low = lowFx() || opts.low;
  const app = opts.app || {}, extra = opts.items;
  const H = { model, ids: [], fx: [], undo: [], t: 0, emote: null, tf: null, trail: [], tIdx: 0, tAcc: 0, title: null, disposed: false };
  const G = new T.Group(); G.userData.cos = 1; model.root.add(G); H.undo.push(() => G.parent && G.parent.remove(G));
  const onPart = (p) => { const g = new T.Group(); g.userData.cos = 1; (p || G).add(g); H.undo.push(() => g.parent && g.parent.remove(g)); return g; };
  const head = P.head ? onPart(P.head) : onPart(G), torso = P.torso ? onPart(P.torso) : onPart(G), hips = P.hips ? onPart(P.hips) : onPart(G);
  if (!P.head) head.position.y = 1.85; if (!P.torso) torso.position.y = 1.02;
  const hand = P.armR && P.armR.el ? onPart(P.armR.el) : onPart(G); if (P.armR && P.armR.el) hand.position.set(0, -0.4, 0.05); else hand.position.set(0.35, 1.0, 0.1);
  const handL = P.armL && P.armL.el ? onPart(P.armL.el) : null; if (handL) handL.position.set(0, -0.4, 0.05);
  // materials of this character by colour (the game's toon cache): used to recolour/hide hair, eyes, outfit
  const matsOf = (col) => { if (col == null) return []; const m = toon(col), out = []; model.root.traverse((o) => { if (o.isMesh && !o.userData.cos && o.material === m) out.push(o); }); return out; };
  const swap = (meshes, make) => { for (const o of meshes) { const old = o.material; o.material = make(old); H.undo.push(() => { o.material = old; }); } };
  const list = [...new Set((ids || []).filter(Boolean))].map((id) => itemOf(id, extra)).filter(Boolean);
  for (const it of list) {
    const L = it.look || {}; H.ids.push(it.id);
    try { if (!UX75(it, L, { model, H, app, ctx, low })) build(it, L); } catch (e) { if (W.SL_DEBUG) console.warn("cos", it.id, e); }
  }
  function build(it, L) {
    switch (it.type) {
      case "aura": {
        const n = Math.max(6, Math.round((L.n || 24) * (low ? 0.5 : 1))), g = onPart(G), ps = [];
        const ring = mesh(T, new T.RingGeometry(0.55, 0.72, 40), new T.MeshBasicMaterial({ color: hexN(L.c1), transparent: true, opacity: L.style === "void" ? 0.55 : 0.32, depthWrite: false, side: T.DoubleSide, blending: L.style === "void" ? T.NormalBlending : T.AdditiveBlending }), g, 0, 0.04, 0); ring.rotation.x = -Math.PI / 2;
        for (let i = 0; i < n; i++) { const s = dot(T, ctx, i % 3 ? L.c1 : L.c2, 0.12 + (i % 4) * 0.03, L.style !== "void"); s.userData.a = (i / n) * Math.PI * 2; s.userData.p = (i * 0.618) % 1; g.add(s); ps.push(s); }
        const arcs = []; if (L.style === "storm") for (let i = 0; i < (low ? 2 : 4); i++) { const a = mesh(T, new T.BoxGeometry(0.02, 0.5, 0.02), new T.MeshBasicMaterial({ color: hexN(L.c2), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }), g); arcs.push(a); }
        H.fx.push((dt, t) => {
          ring.material.opacity = (L.style === "void" ? 0.45 : 0.24) + Math.sin(t * 2) * 0.08; ring.rotation.z = t * 0.3;
          for (const s of ps) { const d = s.userData; d.p = (d.p + dt * (L.style === "gold" ? 0.22 : L.style === "petal" ? 0.12 : 0.35)) % 1; const k = d.p;
            if (L.style === "petal") { const a = d.a + t * 0.8; s.position.set(Math.cos(a) * 0.7, 1.0 + Math.sin(a * 3 + d.a) * 0.25, Math.sin(a) * 0.7); s.material.opacity = 0.75; }
            else if (L.style === "void") { const r = 0.9 * (1 - k); s.position.set(Math.cos(d.a + t) * r, 0.2 + k * 1.6, Math.sin(d.a + t) * r); s.material.opacity = 0.8 * Math.sin(k * Math.PI); }
            else if (L.style === "gold") { const r = 0.5 + (d.a % 1) * 0.25; s.position.set(Math.cos(d.a) * r, k * 2.3, Math.sin(d.a) * r); s.material.opacity = 0.7 * Math.sin(k * Math.PI); }
            else { const r = 0.55 + Math.sin(d.a * 5) * 0.12; s.position.set(Math.cos(d.a + k) * r, k * 2.0, Math.sin(d.a + k) * r); s.material.opacity = 0.85 * Math.sin(k * Math.PI); }
          }
          for (const a of arcs) { if (Math.random() < dt * 3) { const an = Math.random() * 6.28; a.position.set(Math.cos(an) * 0.6, 0.5 + Math.random() * 1.2, Math.sin(an) * 0.6); a.rotation.set(Math.random(), 0, Math.random() * 2 - 1); a.material.opacity = 0.9; } a.material.opacity = Math.max(0, a.material.opacity - dt * 6); }
        });
        break;
      }
      case "chakra": {
        const gl = [hand, handL].filter(Boolean).map((p) => { const s = dot(T, ctx, L.c1, 0.32); p.add(s); return s; });
        H.chakra = L.c1;
        H.fx.push((dt, t) => { for (const s of gl) { s.material.opacity = 0.55 + Math.sin(t * 5) * 0.2; s.scale.setScalar(0.28 + Math.sin(t * 4) * 0.04); } });
        break;
      }
      case "trail": {
        const par = model.root.parent; if (!par) break; const n = low ? 8 : 16;
        for (let i = 0; i < n; i++) { const s = dot(T, ctx, L.c1, 0.3, L.style !== "ink" && L.style !== "dust"); s.visible = false; s.userData.life = 0; par.add(s); H.trail.push(s); H.undo.push(() => s.parent && s.parent.remove(s)); }
        H.trailStyle = L.style; break;
      }
      case "cloak": {
        const piv = onPart(torso); piv.position.set(0, 0.5, -0.17);
        const len = 0.95 * (L.len || 1), m = new T.MeshToonMaterial({ color: 0xffffff, map: cloakTex(L), side: T.DoubleSide });
        const c = mesh(T, new T.BoxGeometry(0.56, len, 0.04), m, piv, 0, -len / 2, 0); c.position.z = -0.01;
        mesh(T, new T.BoxGeometry(0.62, 0.08, 0.32), toon(L.c2), torso, 0, 0.54, 0);   // collar
        if (P.cloak && P.cloak.visible) { P.cloak.visible = false; H.undo.push(() => { P.cloak.visible = true; }); }
        H.fx.push((dt, t, st) => { const sp = Math.min(1, (st && st.speed || 0) / 8); piv.rotation.x = 0.06 + sp * 0.55 + Math.sin(t * 3) * 0.03 * (1 + sp); });
        break;
      }
      case "mask": {
        const f = onPart(head); f.position.set(0, 0.08, 0.2);
        if (L.shape === "half") { mesh(T, new T.BoxGeometry(0.42, 0.16, 0.12), toon(L.c1), f, 0, -0.1, 0.02); }
        else { const full = mesh(T, new T.BoxGeometry(0.4, 0.42, 0.08), toon(L.c1), f, 0, 0, 0.04);
          for (const s of [-1, 1]) mesh(T, new T.BoxGeometry(0.1, 0.035, 0.02), new T.MeshBasicMaterial({ color: hexN(L.shape === "crow" ? L.c2 : 0x111114) }), f, s * 0.09, 0.06, 0.09);
          if (L.shape === "crow") { const b = mesh(T, new T.ConeGeometry(0.06, 0.24, 4), toon(L.c1), f, 0, -0.04, 0.18); b.rotation.x = Math.PI / 2; }
          if (L.shape === "oni") for (const s of [-1, 1]) { const h = mesh(T, new T.ConeGeometry(0.04, 0.16, 5), toon(L.c2), f, s * 0.14, 0.25, 0.02); h.rotation.z = -s * 0.3; }
          if (L.shape === "fox") { for (const s of [-1, 1]) { const e = mesh(T, new T.ConeGeometry(0.07, 0.16, 4), toon(L.c1), f, s * 0.13, 0.26, 0); e.rotation.z = -s * 0.25; } for (const s of [-1, 1]) mesh(T, new T.BoxGeometry(0.03, 0.12, 0.02), new T.MeshBasicMaterial({ color: hexN(L.c2) }), f, s * 0.12, -0.06, 0.09); const sn = mesh(T, new T.ConeGeometry(0.07, 0.14, 4), toon(L.c1), f, 0, -0.08, 0.12); sn.rotation.x = Math.PI / 2; }
          if (L.shape === "full") mesh(T, new T.BoxGeometry(0.02, 0.36, 0.02), new T.MeshBasicMaterial({ color: hexN(L.c2) }), f, 0, 0, 0.09);
          void full; }
        break;
      }
      case "headband": {
        const b = mesh(T, new T.CylinderGeometry(0.262, 0.262, 0.08, 18, 1, true), toon(L.c1), head, 0, 0.17, 0);
        b.material = b.material; mesh(T, new T.BoxGeometry(0.2, 0.08, 0.03), toon(L.c2), head, 0, 0.17, 0.255);
        if (L.tails) { const piv = onPart(head); piv.position.set(0, 0.17, -0.25); const t1 = mesh(T, new T.BoxGeometry(0.05, 0.32, 0.015), toon(L.c1), piv, -0.04, -0.15, 0), t2 = mesh(T, new T.BoxGeometry(0.05, 0.28, 0.015), toon(L.c1), piv, 0.04, -0.13, 0);
          H.fx.push((dt, t, st) => { const sp = Math.min(1, (st && st.speed || 0) / 8); piv.rotation.x = 0.3 + sp * 0.9 + Math.sin(t * 6) * 0.08; t1.rotation.z = Math.sin(t * 5) * 0.1; t2.rotation.z = -Math.sin(t * 5.5) * 0.1; }); }
        break;
      }
      case "acc": {
        if (L.kind === "scarf") { mesh(T, new T.TorusGeometry(0.17, 0.05, 6, 14), toon(L.c1), torso, 0, 0.56, 0).rotation.x = Math.PI / 2; const piv = onPart(torso); piv.position.set(0.08, 0.56, -0.16); const s = mesh(T, new T.BoxGeometry(0.1, 0.6, 0.02), toon(L.c1), piv, 0, -0.3, 0); H.fx.push((dt, t, st) => { const sp = Math.min(1, (st && st.speed || 0) / 8); piv.rotation.x = 0.2 + sp * 1.1 + Math.sin(t * 5) * 0.08; }); void s; }
        else if (L.kind === "scroll") { const s = mesh(T, new T.CylinderGeometry(0.09, 0.09, 0.62, 10), toon(L.c1), torso, 0, 0.3, -0.2); s.rotation.z = 0.9; for (const k of [-1, 1]) { const e = mesh(T, new T.CylinderGeometry(0.1, 0.1, 0.05, 10), toon(L.c2), s, 0, k * 0.3, 0); void e; } }
        else if (L.kind === "beads") { const n = low ? 8 : 12; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; mesh(T, new T.SphereGeometry(0.04, 6, 4), toon(L.c1), torso, Math.sin(a) * 0.22, 0.48 - Math.max(0, Math.cos(a)) * 0.12, Math.cos(a) * 0.16); } }
        else if (L.kind === "pauldron") { const p = mesh(T, new T.BoxGeometry(0.2, 0.08, 0.26), toon(L.c1), torso, -0.3, 0.52, 0); p.rotation.z = 0.3; mesh(T, new T.BoxGeometry(0.2, 0.03, 0.27), toon(L.c2), p, 0, -0.05, 0); }
        else if (L.kind === "sash") { mesh(T, new T.TorusGeometry(0.25, 0.035, 5, 16), toon(L.c1), hips, 0, 0.06, 0).rotation.x = Math.PI / 2; mesh(T, new T.BoxGeometry(0.07, 0.24, 0.02), toon(L.c1), hips, 0.16, -0.06, 0.18); }
        else if (L.kind === "rope") { mesh(T, new T.TorusGeometry(0.26, 0.05, 6, 18), toon(L.c1), hips, 0, 0.1, 0).rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const b = mesh(T, new T.TorusGeometry(0.07, 0.025, 5, 10), toon(L.c2), hips, s * 0.07, 0.1, -0.27); b.rotation.y = s * 0.5; } }
        break;
      }
      case "title": {
        if (!ctx.textSprite) break; const s = ctx.textSprite("« " + L.text + " »", { color: "#d8b46a", size: 22 }); s.userData.cos = 1; s.position.y = opts.titleY || 2.62; s.scale.multiplyScalar(0.8); G.add(s); H.title = s; break;
      }
      case "wskin": {
        const k = P.kunai; if (!k) break; const ms = []; k.traverse((o) => o.isMesh && ms.push(o));
        swap(ms.slice(0, 1), () => new T.MeshToonMaterial({ color: hexN(L.c1), emissive: hexN(L.c2), emissiveIntensity: L.glow || 0.3 }));
        const g = dot(T, ctx, L.c2, 0.22); g.position.y = -0.15; k.add(g); H.undo.push(() => k.remove(g));
        H.fx.push((dt, t) => { g.material.opacity = (L.glow || 0.3) * (0.7 + Math.sin(t * 4) * 0.3); });
        break;
      }
      case "wtrail": {
        const par = model.root.parent; if (!par) break; const n = low ? 8 : 14, sw = [];
        for (let i = 0; i < n; i++) { const s = dot(T, ctx, i % 2 ? L.c1 : L.c2, 0.22); s.visible = false; s.userData.life = 0; par.add(s); sw.push(s); H.undo.push(() => s.parent && s.parent.remove(s)); }
        let idx = 0; const wp = new T.Vector3();
        H.fx.push((dt, t, st) => { const atk = st && ATTACK.test(String(st.state || "")); if (atk) { hand.getWorldPosition(wp); const s = sw[idx++ % n]; s.position.copy(wp); s.visible = true; s.userData.life = 0.35; }
          for (const s of sw) if (s.visible) { s.userData.life -= dt; s.material.opacity = Math.max(0, s.userData.life / 0.35) * 0.9; s.scale.setScalar(0.25 * (0.6 + s.userData.life * 1.5)); if (s.userData.life <= 0) s.visible = false; } });
        break;
      }
      case "weffect": {
        const n = low ? 4 : 7, ps = []; for (let i = 0; i < n; i++) { const s = dot(T, ctx, L.c1, 0.09, L.style !== "frost"); s.userData.p = i / n; hand.add(s); ps.push(s); }
        H.fx.push((dt, t, st) => { const atk = st && ATTACK.test(String(st.state || "")); for (const s of ps) { s.userData.p = (s.userData.p + dt * (atk ? 2.2 : 0.8)) % 1; const k = s.userData.p; s.position.set(Math.sin(k * 19) * 0.08, -0.1 + k * (L.style === "frost" ? -0.25 : 0.35), Math.cos(k * 13) * 0.08); s.material.opacity = (atk ? 1 : 0.5) * Math.sin(k * Math.PI); } });
        break;
      }
      case "display": {
        const g = onPart(torso); g.position.set(0, 0.3, -0.2);
        if (L.kind === "katana") { const s = mesh(T, new T.BoxGeometry(0.05, 0.9, 0.05), toon(L.c1), g); s.rotation.z = 0.75; mesh(T, new T.BoxGeometry(0.12, 0.03, 0.08), toon(L.c2), s, 0, 0.28, 0); mesh(T, new T.CylinderGeometry(0.025, 0.025, 0.22, 6), toon(L.c2), s, 0, 0.42, 0); }
        else if (L.kind === "twin") for (const k of [-1, 1]) { const s = mesh(T, new T.BoxGeometry(0.04, 0.55, 0.04), toon(L.c1), g, k * 0.06, 0, 0); s.rotation.z = k * 0.6; mesh(T, new T.BoxGeometry(0.09, 0.025, 0.06), toon(L.c2), s, 0, 0.18, 0); }
        else if (L.kind === "staff") { const s = mesh(T, new T.CylinderGeometry(0.025, 0.025, 1.3, 6), toon(L.c1), g); s.rotation.z = -0.5; mesh(T, new T.TorusGeometry(0.07, 0.012, 4, 10), toon(L.c2), s, 0, 0.62, 0); }
        else if (L.kind === "fan") { const s = mesh(T, new T.CylinderGeometry(0.34, 0.34, 0.05, 12, 1, false, 0, Math.PI), toon(L.c1), g, 0, 0.12, 0); s.rotation.x = Math.PI / 2; mesh(T, new T.BoxGeometry(0.04, 0.5, 0.04), toon(L.c2), g, 0, -0.1, 0.03); }
        break;
      }
      case "hair": {
        const hairM = app.hair != null ? toon(app.hair) : null, mat = hairM || toon(0x2a2a30);
        const hid = []; if (P.head) P.head.traverse((o) => { if (o.isMesh && !o.userData.cos && hairM && o.material === hairM && o.visible) hid.push(o); });
        for (const k of ["hairTail", "hairPhys"]) { const h = P[k]; if (h && h.visible !== false && (h.isObject3D)) { h.visible = false; H.undo.push(() => { h.visible = true; }); } }
        for (const o of hid) { o.visible = false; H.undo.push(() => { o.visible = true; }); }
        const g = onPart(head); g.position.y = 0.08;
        if (L.style === "topknot") { mesh(T, new T.SphereGeometry(0.262, 12, 8, 0, Math.PI * 2, 0, 1.1), mat, g, 0, 0.02, -0.01); const k = mesh(T, new T.CylinderGeometry(0.05, 0.07, 0.16, 8), mat, g, 0, 0.3, -0.06); k.rotation.x = -0.4; mesh(T, new T.SphereGeometry(0.07, 8, 6), mat, g, 0, 0.38, -0.1); }
        else if (L.style === "mane") { mesh(T, new T.SphereGeometry(0.29, 12, 8, 0, Math.PI * 2, 0, 1.5), mat, g, 0, 0.02, -0.03); for (let i = 0; i < 7; i++) { const a = -1.3 + i * 0.43, s = mesh(T, new T.ConeGeometry(0.08, 0.36, 5), mat, g, Math.sin(a) * 0.2, 0.12, -0.2 + Math.cos(a) * 0.05 - 0.04); s.rotation.x = -1.9; s.rotation.z = a * 0.4; } }
        else if (L.style === "twintails") { mesh(T, new T.SphereGeometry(0.27, 12, 8, 0, Math.PI * 2, 0, 1.3), mat, g, 0, 0.01, -0.01); for (const s of [-1, 1]) { const piv = onPart(g); piv.position.set(s * 0.2, 0.16, -0.12); mesh(T, new T.CylinderGeometry(0.06, 0.03, 0.6, 6), mat, piv, 0, -0.3, 0); H.fx.push((dt, t, st) => { const sp = Math.min(1, (st && st.speed || 0) / 8); piv.rotation.x = 0.2 + sp * 0.7 + Math.sin(t * 4 + s) * 0.08; }); } }
        break;
      }
      case "haircolor": { const hm = []; if (P.head) P.head.traverse((o) => { if (o.isMesh && app.hair != null && o.material === toon(app.hair)) hm.push(o); }); for (const k of ["hairTail", "hairPhys"]) P[k] && P[k].traverse && P[k].traverse((o) => o.isMesh && hm.push(o)); H.hairCol = L.c1; swap(hm, () => toon(hexN(L.c1))); break; }
      case "eyes": { const em = app.eyes != null ? matsOf(app.eyes) : []; swap(em, () => L.glow ? new T.MeshBasicMaterial({ color: hexN(L.c1) }) : toon(hexN(L.c1))); if (L.glow) for (const o of em) { const s = dot(T, ctx, L.c1, 0.09); s.material.opacity = L.glow * 0.7; o.add(s); H.undo.push(() => o.remove(s)); } break; }
      case "marking": { const f = onPart(head); f.position.set(0, 0.08, 0.252); const m = new T.MeshBasicMaterial({ map: markTex(L), transparent: true, depthWrite: false }); mesh(T, new T.PlaneGeometry(0.34, 0.34), m, f, 0, 0, 0); break; }
      case "outfit": { const om = app.outfit != null ? matsOf(app.outfit) : []; swap(om, () => toon(hexN(L.c1))); break; }
    }
  }
  // frame update: right after the game poses the model
  const orig = model.animate;
  const tick = (dt, st) => {
    if (H.disposed) return; dt = Math.min(0.1, dt || 0.016); H.t += dt;
    for (const f of H.fx) try { f(dt, H.t, st); } catch (e) {}
    if (H.trail.length) { const sp = (st && st.speed) || 0; H.tAcc += dt * (sp > 1.5 ? 1 : 0);
      if (H.tAcc > (low ? 0.12 : 0.07)) { H.tAcc = 0; const s = H.trail[H.tIdx++ % H.trail.length]; s.position.copy(model.root.position); s.position.y += H.trailStyle === "spark" ? 0.2 : 0.06; s.position.x += (Math.random() - 0.5) * 0.3; s.position.z += (Math.random() - 0.5) * 0.3; s.visible = true; s.userData.life = 0.9; }
      for (const s of H.trail) if (s.visible) { const d = s.userData; d.life -= dt; const k = Math.max(0, d.life / 0.9); s.material.opacity = k * (H.trailStyle === "ink" ? 0.85 : 0.7); s.scale.setScalar((H.trailStyle === "ink" ? 0.55 : 0.3) * (H.trailStyle === "dust" || H.trailStyle === "ink" ? 1.6 - k * 0.6 : 0.5 + k * 0.5)); if (H.trailStyle === "ember" || H.trailStyle === "spark") s.position.y += dt * 0.6; if (d.life <= 0) s.visible = false; } }
    if (H.emote) pose(H, dt);
    if (H.tf) tfTick(H, dt);
  };
  if (typeof orig === "function") { model.animate = function (dt, st) { const r = orig.apply(this, arguments); tick(dt, st); return r; }; H.undo.push(() => { model.animate = orig; }); }
  H.tick = tick;
  H.play = (id) => play(H, ctx, id, extra);
  H.dispose = () => { if (H.disposed) return; H.disposed = true; if (H.tf) tfEnd(H); for (const u of H.undo.reverse()) try { u(); } catch (e) {} H.fx = []; };
  return H;
}

// ---------------------------------------------------------------- emotes and transformations (looks only)
function play(H, ctx, id, extra) {
  const it = itemOf(id, extra); if (!it) return false;
  const T = ctx.T3, L = it.look || {};
  if (it.type === "emote") { H.emote = { a: L.anim, t: 0, dur: EMOTE_DUR[L.anim] || 1.6, fx: L.fx, c: L.c1 }; burst(H, ctx, L.fx, L.c1); return true; }
  if (it.type === "transform") { if (H.tf) tfEnd(H); const ms = []; H.model.root.traverse((o) => { if (o.isMesh && !o.userData.cos && o.material && !o.material.transparent) ms.push(o); });
    const mat = L.style === "shadow" ? new T.MeshToonMaterial({ color: hexN(L.c1), emissive: hexN(L.c2), emissiveIntensity: 0.25 }) : new T.MeshToonMaterial({ color: hexN(L.c2), emissive: hexN(L.c1), emissiveIntensity: L.style === "spirit" ? 0.7 : 0.55, transparent: L.style === "spirit", opacity: L.style === "spirit" ? 0.75 : 1 });
    H.tf = { ms: ms.map((o) => [o, o.material]), mat, t: 0, dur: L.dur || 20, L };
    for (const [o] of H.tf.ms) o.material = mat; burst(H, ctx, L.style === "shadow" ? "smoke" : "fire", L.c2); return true; }
  return false;
}
function tfTick(H, dt) { const f = H.tf; f.t += dt; f.mat.emissiveIntensity = (f.L.style === "shadow" ? 0.2 : 0.5) + Math.sin(f.t * 4) * 0.15; if (f.t >= f.dur) tfEnd(H); }
function tfEnd(H) { const f = H.tf; if (!f) return; for (const [o, m] of f.ms) o.material = m; f.mat.dispose && f.mat.dispose(); H.tf = null; }
function pose(H, dt) {
  const e = H.emote, P = H.model.parts || {}; e.t += dt; const k = Math.min(1, e.t / 0.3) * Math.min(1, Math.max(0, (e.dur - e.t) / 0.3));
  if (e.t >= e.dur) { H.emote = null; return; }
  const R = H.model.root.children[0] || H.model.root;
  if (e.a === "bow" && P.torso) P.torso.rotation.x += 0.75 * k;
  else if (e.a === "hop") R.position.y = Math.abs(Math.sin(e.t * 7)) * 0.35 * k;
  else if (e.a === "spin") R.rotation.y = e.t * 9 * k;
  else if (e.a === "meditate") { R.position.y = -0.38 * k; if (P.legL && P.legL.hp) { P.legL.hp.rotation.x = -1.4 * k; P.legL.hp.rotation.z = -0.6 * k; } if (P.legR && P.legR.hp) { P.legR.hp.rotation.x = -1.4 * k; P.legR.hp.rotation.z = 0.6 * k; } }
  else if (e.a === "salute" && P.armR && P.armR.sh) { P.armR.sh.rotation.x = -2.5 * k; P.armR.sh.rotation.z = 0.5 * k; }
  else if (e.a === "flex") { if (P.armR && P.armR.sh) P.armR.sh.rotation.z = 1.9 * k; if (P.armL && P.armL.sh) P.armL.sh.rotation.z = -1.9 * k; }
  if (H.emote === null || e.t + dt >= e.dur) { R.position.y = 0; R.rotation.y = 0; }
}
function burst(H, ctx, kind, color) {
  if (!kind || kind === "none") return; const T = ctx.T3, par = H.model.root, n = lowFx() ? 6 : 12, ps = [];
  for (let i = 0; i < n; i++) { const s = dot(T, ctx, color || "#ffffff", kind === "smoke" ? 0.5 : 0.18, kind !== "smoke"); const a = (i / n) * Math.PI * 2; s.userData.v = [Math.cos(a) * 1.2, 1 + Math.random(), Math.sin(a) * 1.2]; s.position.y = 1; par.add(s); ps.push(s); }
  let t = 0; const f = (dt) => { t += dt; for (const s of ps) { s.position.x += s.userData.v[0] * dt; s.position.y += s.userData.v[1] * dt; s.position.z += s.userData.v[2] * dt; s.material.opacity = Math.max(0, 1 - t / 1.1); } if (t > 1.1) { for (const s of ps) par.remove(s); H.fx.splice(H.fx.indexOf(f), 1); } };
  H.fx.push(f);
}

// ---------------------------------------------------------------- compact code for multiplayer (rides in the vx field)
export const encode = (ids, emote) => (ids || []).filter((x) => /^[a-z0-9_]{2,48}$/.test(x)).slice(0, 16).join(",") + (emote ? "|" + emote.id + ":" + emote.at : "");
export function decode(s) { if (typeof s !== "string" || s.length > 900) return null; const [a, b] = s.split("|"); const ids = (a || "").split(",").filter((x) => /^[a-z0-9_]{2,48}$/.test(x) && items().has(x)); let em = null; if (b) { const m = /^([a-z0-9_]{2,48}):(\d{1,15})$/.exec(b); if (m && items().has(m[1])) em = { id: m[1], at: +m[2] }; } return { ids, em }; }
