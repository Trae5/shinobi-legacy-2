/* ============================================================
   Shinobi Legacy: Remastered - BEAST MODES FOR EVERY BEAST (up81b)

   KCM 1, KCM 2, Sage + KCM 2 and SO6P for all nine tailed beasts:
     - palette per beast and per mode, built from the beast's own
       up76 cloak colours (beast.js STYLE: One-Tail sand, Two-Tails
       blue fire, Three-Tails coral, ... ); the Nine-Tails keeps the
       up81a palette exactly
     - the beast's own features (beast.js FEATS: round tanuki ears,
       cat ears + flame tips, turtle shell spikes, ape horns, horse
       mane, slug antennae, beetle wings, ox horns and tentacle
       tips, ...) added to the up81a shroud, through kmode.js's
       pal / extra hooks (the Nine-Tails gets no extra pieces)
     - stats: the Nine-Tails mode multipliers scaled by the beast's
       stat profile (damage, speed, regen and armor of the partial
       cloak, relative to the Nine-Tails); the Nine-Tails gets the
       game's own dn[form] object back, unchanged

   game.js reaches this through window.__SLsq.stat (sagequest.js).
   Other players see the same look: mpx.js already sends the form
   (fm) and beast (ck); the remote Powers stand-in carries
   powers.beast, so the palette and features follow. An old client
   draws its old look for that form.
   Loaded from index.html as <script type="module" src="kbeast.js?v=up81b">.
   ============================================================ */
const W = typeof window !== "undefined" ? window : globalThis;
export const VER = "up81b";
export const MODES = ["kcm1", "kcm2", "sagekcm", "so6p"];
let BJ = null, KM = null;   // beast.js (STYLE, FEATS) and kmode.js (themeFor)
export function setLibs(beastLib, kmodeLib) { if (beastLib) BJ = beastLib; if (kmodeLib) KM = kmodeLib; }
export const libs = () => ({ beast: !!BJ, kmode: !!KM });

/* ---------- colour helpers ---------- */
const mix = (a, b, f) => { const r = ((a >> 16 & 255) * (1 - f) + (b >> 16 & 255) * f) | 0, g = ((a >> 8 & 255) * (1 - f) + (b >> 8 & 255) * f) | 0, l = ((a & 255) * (1 - f) + (b & 255) * f) | 0; return (r << 16) | (g << 8) | l; };
const hexOf = (c, d) => { if (typeof c === "number") return c; const n = parseInt(String(c || "").replace("#", ""), 16); return isFinite(n) ? n : d; };
const WHITE = 0xffffff, BLACK = 0x000000;

/* ---------- palette ---------- */
// STYLE pal: [main, light, bright, dark accent, (extra)]
export function palFor(mode, beastId, beast) {
  const base = KM && KM.themeFor ? KM.themeFor(mode, beastId, beast) : null;
  if (!beastId || beastId === "ninetails" || !base) return base;            // Nine-Tails: up81a palette, exactly
  const st = BJ && BJ.STYLE && BJ.STYLE[beastId];
  if (!st || !st.pal) return base;
  const [c0, c1, c2, c3] = st.pal, p = { ...base };
  const seal = mix(c3 != null ? c3 : c0, BLACK, .72);
  if (mode === "kcm1") Object.assign(p, { shell: mix(c0, c1, .3), rim: mix(c2, WHITE, .3), flame: c1, flame2: c0, tip: mix(c2, WHITE, .5), seal, aura: c0 });
  else if (mode === "kcm2") Object.assign(p, { shell: c0, rim: mix(c1, WHITE, .4), flame: c1, flame2: c0, tip: mix(c2, WHITE, .6), seal, aura: c0, coat: mix(c0, c1, .4), edge: mix(c2, WHITE, .45) });
  else if (mode === "sagekcm") Object.assign(p, { shell: mix(c0, 0xff8a10, .25), rim: mix(c1, WHITE, .3), flame: c1, flame2: mix(c0, 0xff6a10, .3), tip: mix(c2, WHITE, .5), seal, aura: mix(c0, 0xff8a10, .2), coat: mix(c0, c1, .35), edge: mix(c2, WHITE, .4), extra: mix(0x9ae05a, c1, .25) });
  else if (mode === "so6p") { for (const k of ["shell", "rim", "flame", "flame2", "aura", "coat", "edge", "staff"]) if (p[k] != null) p[k] = mix(base[k], c1, k === "aura" || k === "flame2" ? .34 : .2); p.seal = mix(seal, BLACK, .4); p.orb = 0x060608; }
  return p;
}

/* ---------- the beast's own features on the shroud ---------- */
// FEATS rows: [bone, geo, pos, rot, scale, mat (b body, g glow, a accent, w wing), mirror, anim]
export function featsFor(beastId) {
  if (!beastId || beastId === "ninetails" || !BJ || !BJ.STYLE || !BJ.FEATS) return null;
  const st = BJ.STYLE[beastId]; return st && BJ.FEATS[st.feat] ? BJ.FEATS[st.feat] : null;
}
export function extraFor(mode, beastId) {
  const feats = featsFor(beastId); if (!feats) return null;
  return (C, api) => {
    const { T, k, mat, attach, boneOf } = api, pal = C.pal, six = mode === "so6p";
    const M = { b: mat(pal.shell, six ? .55 : .6, false), g: mat(pal.flame, .85, true, T.DoubleSide), a: mat(pal.seal, .92, false, T.DoubleSide), w: mat(pal.rim, .35, true, T.DoubleSide) };
    const ff = mode === "kcm1" ? 1.06 : 1.12; let n = 0;
    for (const f of feats) {
      const [bk, gk, p, r, s, mk, mirror] = f, sides = mirror ? [1, -1] : [1];
      for (const sd of sides) {
        const bone = boneOf(bk, sd); if (!bone) continue;
        const m = new T.Mesh(k.geo[gk] || k.geo.sphere, M[mk] || M.b), mx = bk.startsWith("arm.") ? 1 : sd;
        m.position.set(p[0] * mx, p[1], p[2]); m.rotation.set(r[0], r[1] * mx, r[2] * mx); m.scale.set(s[0] * ff, s[1] * ff, s[2] * ff);
        m.renderOrder = 6; m.name = "up81bfeat"; attach(bone, m); n++;
      }
    }
    C.featN = n;
  };
}

/* ---------- stats: the Nine-Tails multipliers scaled by the beast's profile ---------- */
export const NINE = { dmg: 1.5, speed: 1.35, regen: 6, armor: 0 };   // dt.ninetails (read live when the game passes it)
const CACHE = new Map();
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const r2 = (v) => Math.round(v * 100) / 100;
export function scaleForm(F, beast, beastId, ref) {
  if (!F || !beast || !beastId || beastId === "ninetails" || !MODES.includes(F.id)) return F;
  const R = ref || NINE, key = beastId + "|" + F.id + "|" + beast.dmg + "|" + beast.speed + "|" + beast.regen + "|" + beast.armor;
  const hit = CACHE.get(key); if (hit && hit.src === F) return hit.out;
  const rd = cl((beast.dmg - 1) / ((R.dmg - 1) || .5), .7, 1.2), rs = cl((beast.speed - 1) / ((R.speed - 1) || .35), .7, 1.2);
  const rr = cl(((beast.regen || 0) + 3) / ((R.regen || 0) + 3), .5, 1.3), ar = Math.max(0, (beast.armor || 0) - (R.armor || 0));
  const out = { ...F, dmg: r2(1 + (F.dmg - 1) * rd), speed: r2(1 + (F.speed - 1) * rs), armor: r2(Math.min(.6, (F.armor || 0) + ar * .5)), regen: Math.round((F.regen || 0) * rr * 10) / 10, beastScaled: beastId };
  CACHE.set(key, { src: F, out });
  return out;
}

/* ---------- install into kmode.js (its Powers hook takes pal / extra callbacks) ---------- */
export function hookOpt(opt) {
  if (!opt) return false;
  opt.pal = (mode, bid, beast) => { try { return palFor(mode, bid, beast); } catch (e) { return null; } };
  opt.extra = (mode, bid) => { try { return extraFor(mode, bid); } catch (e) { return null; } };
  opt.up81b = VER; return true;
}
function boot() {
  const base = (f) => { try { return new URL(f, import.meta.url).href; } catch (e) { return f; } };
  Promise.all([import(base("./beast.js?v=up76")).catch(() => null), import(base("./kmode.js?v=up81a")).catch(() => null)]).then(([b, k]) => {
    setLibs(b, k);
    let tries = 0;
    const go = () => {
      tries++;
      try {
        const g = W.SL && W.SL.game, pw = g && g.powers, proto = pw && Object.getPrototypeOf(pw), h = proto && proto.__u81hook;
        if (h && hookOpt(h.opt)) { W.SLBeastModes = { VER, palFor, scaleForm, featsFor }; return; }
      } catch (e) {}
      if (tries < 600 && W.setTimeout) W.setTimeout(go, 500);
    };
    go();
  });
}
if (!W.__up81NoBoot && typeof document !== "undefined") boot();
