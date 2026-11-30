/* ux_models.js (up75) - Shinobi Legacy: Remastered, procedural models for the up75 cosmetics.
   Masks, cloaks (and the sage / mode coats), hairstyles, accessories, headbands and kunai. Original designs.
   Every builder returns a THREE.Group made by ux_geo.piece() (one merged mesh per piece, shared geometry).
   Coordinates are local to the body part the piece is attached to (head, torso, an arm, the kunai holder). */
import { GB, V, piece, hexN, mix, shade, loft, ring, lathe, tube, box, ell, sheet, poly, prism, xform, lowFx, ctxOf } from "./ux_geo.js?v=up75";

const PI = Math.PI, frac = (x) => x - Math.floor(x), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lowK = () => (lowFx() ? 1 : 0);

/* ---------------------------------------------------------------- body dims */
export const PATX = {}, XTRA = {};   // up99: extra cloak patterns / extra pieces keyed by look
const BUILD = { slim: [0.86, 0.9, 0.86], broad: [1.14, 1.08, 1.12], heavy: [1.22, 1.3, 1.2] };
export function dimsOf(app = {}, model = null) {
  const blocky = app.style === "blocky", fem = app.body === "female", r = BUILD[app.build] || [1, 1, 1];
  const d = blocky ? { blocky, fem, tw: (fem ? 0.5 : 0.58) * r[0], td: (fem ? 0.27 : 0.3) * r[1], top: 0.58 }
                   : { blocky, fem, tw: (fem ? 0.4 : 0.48) * r[0], td: 0.27 * r[1], top: 0.55 };
  d.shX = d.tw / 2 + 0.07; d.build = app.build || "athletic"; d.face = app.face || "oval";
  try { const s = model && model.parts && model.parts.armR && model.parts.armR.sh; if (s) d.shX = Math.abs(s.position.x) || d.shX; } catch (e) {}
  d.key = (blocky ? "b" : "c") + (fem ? "f" : "m") + d.build;
  return d;
}

/* ---------------------------------------------------------------- masks */
// The face: classic = ellipsoid head (centre y .08), blocky = rounded box (front plane z .242).
function face(d) {
  const k = d.face === "sharp" ? [0.95, 1.04, 1] : d.face === "strong" ? [1.05, 1, 1] : [1, 1, 1];
  if (d.blocky) return { blocky: 1, cy: 0.08, rx: 0.25 * k[0], ry: 0.24 * k[1], rz: 0.242, eyeX: 0.1, eyeY: 0.065,
    z: (x, y, off) => 0.242 + off - Math.max(0, Math.abs(x) - 0.2) * 0.9 };
  const rx = 0.25 * k[0], ry = 0.27 * k[1], rz = 0.25;
  return { cy: 0.08, rx, ry, rz, eyeX: 0.095, eyeY: 0.072,
    z: (x, y, off) => { const q = 1 - (x / (rx + off)) ** 2 - ((y - 0.08) / (ry + off)) ** 2; return (rz + off) * Math.sqrt(Math.max(0.0, q)) + 0.05 * Math.exp(-((x / 0.12) ** 2 + ((y + 0.06) / 0.09) ** 2)); } };
}
// a shell over the face between x0..x1, y0..y1; inside(x,y) keeps a quad, col(x,y) colours it
function shell(b, F, o) {
  const nu = o.nu || 16, nv = o.nv || 12, off = o.off || 0.018, th = o.th == null ? 0.012 : o.th, back = o.back == null ? 0x15151a : o.back;
  const P = (x, y, k) => [x, y, F.z(x, y, off + k)];
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) {
    const xa = o.x0 + (o.x1 - o.x0) * (j / nu), xb = o.x0 + (o.x1 - o.x0) * ((j + 1) / nu);
    const ya = o.y0 + (o.y1 - o.y0) * (i / nv), yb = o.y0 + (o.y1 - o.y0) * ((i + 1) / nv), cx = (xa + xb) / 2, cy = (ya + yb) / 2;
    if (o.inside && !o.inside(cx, cy)) continue;
    if (!F.blocky && 1 - (cx / (F.rx + off)) ** 2 - ((cy - F.cy) / (F.ry + off)) ** 2 < 0.02) continue;
    const w3 = (xb - xa) / 3, h3 = (yb - ya) / 3;
    b.t(o.col(cx + w3 * 0.5, cy - h3 * 0.5), P(xa, ya, th), P(xb, ya, th), P(xb, yb, th)); b.t(o.col(cx - w3 * 0.5, cy + h3 * 0.5), P(xa, ya, th), P(xb, yb, th), P(xa, yb, th));
    if (o.backs) b.q(back, P(xa, ya, 0), P(xa, yb, 0), P(xb, yb, 0), P(xb, ya, 0));
  }
}
// a painted stroke on the mask: polyline pts [[x,y]], width w (number or per-point), just above the shell
function ribbon(b, col, F, pts, w, off = 0.034) {
  const W = (i) => Array.isArray(w) ? w[i] : w, L = [], R = [];
  for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * W(i) / 2, ny = dx / l * W(i) / 2;
    const p = pts[i]; L.push([p[0] + nx, p[1] + ny]); R.push([p[0] - nx, p[1] - ny]); }
  for (let i = 0; i < pts.length - 1; i++) { const P = (q) => [q[0], q[1], F.z(q[0], q[1], off)]; b.q(col, P(R[i]), P(R[i + 1]), P(L[i + 1]), P(L[i])); }
}
const curve = (n, f) => { const P = []; for (let i = 0; i <= n; i++) P.push(f(i / n)); return P; };
const taper = (n, a, b2) => curve(n, (t) => [a + (b2 - a) * t, 0]).map((p) => p[0]);
const eyeHole = (F, x, y, rx = 0.058, ry = 0.034) => ((Math.abs(x) - F.eyeX) / rx) ** 2 + ((y - F.eyeY) / ry) ** 2 < 1;
const nearEye = (F, x, y, k) => ((Math.abs(x) - F.eyeX) / (0.058 * k)) ** 2 + ((y - F.eyeY) / (0.034 * k)) ** 2 < 1;
// strap around the head at height y
function strap(b, F, col, y, h = 0.03) {
  const n = 14, R0 = [], R1 = []; for (let j = 0; j < n; j++) { const a = PI * 0.25 + (j / (n - 1)) * PI * 1.5; // behind the face
    const rx = (F.blocky ? 0.268 : F.rx + 0.016), rz = (F.blocky ? 0.26 : F.rz + 0.016), f = F.blocky ? 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) : 1;
    R0.push([Math.sin(a) * rx * Math.min(f, 1.25), y - h / 2, Math.cos(a) * rz * Math.min(f, 1.25)]); R1.push([R0[j][0], y + h / 2, R0[j][2]]); }
  loft(b, col, [R0, R1], false, false, false); loft(b, col, [R1, R0], false, false, false);
}

export const MASKS = {
  // creator (ids kept from the base game)
  cloth: { name: "Cloth mask", shape: "cloth", c1: 0x23252e, c2: 0x3a3d4a },
  anbu: { name: "ANBU mask", shape: "guard", c1: 0xf1efe8, c2: 0xb3202a, c3: 0x2a2a30 },
  fox: { name: "Fox mask", shape: "fox", c1: 0xf4f1ea, c2: 0xc8282e, c3: 0x1c1c22 },
  // new creator masks (up75)
  ironjaw: { name: "Iron jaw guard", shape: "ironjaw", c1: 0x7a7e88, c2: 0x3a3c44, c3: 0xb08a4a, creator: 1 },
  wrap: { name: "Desert wrap", shape: "wrap", c1: 0xc9ae80, c2: 0x8a6c44, creator: 1 },
  owl: { name: "Owl mask", shape: "owl", c1: 0x7a5434, c2: 0xead8b4, c3: 0xd8a03a, creator: 1 },
};
export function buildMask(look, d) {
  const L = typeof look === "string" ? MASKS[look] : look; if (!L) return null;
  const shp = L.shape || "full", F = face(d), lo = lowK(), c1 = hexN(L.c1 != null ? L.c1 : 0xeeeeee), c2 = hexN(L.c2 != null ? L.c2 : 0x222228), c3 = hexN(L.c3 != null ? L.c3 : 0x1a1a20);
  const key = "mask|" + shp + "|" + [c1, c2, c3].join(".") + "|" + (d.blocky ? "b" : "c") + d.face + "|" + (L.rogue ? 1 : 0) + lo;
  return piece(key, (b) => {
    const nu = lo ? 14 : 30, nv = lo ? 10 : 24, top = F.cy + F.ry * 0.92, chin = F.cy - F.ry * 0.98, X = F.rx + 0.03;
    const rogue = (x, y) => L.rogue && Math.abs((x + 0.02) - (y - F.eyeY) * -0.8) < 0.012 && Math.abs(x) < 0.14;
    if (shp === "cloth" || shp === "half") {
      shell(b, F, { x0: -X, x1: X, y0: chin - 0.03, y1: F.eyeY - 0.045, nu, nv: lo ? 6 : 12, off: 0.02,
        col: (x, y) => rogue(x, y) ? 0x0c0c0e : (Math.floor((y - chin) / 0.035) % 2 ? c1 : shade(c1, 0.86)) });
      // nose ridge and the knot at the back with two short tails
      tube(b, shade(c1, 0.8), [[0, F.eyeY - 0.03, F.z(0, F.eyeY - 0.03, 0.035)], [0, F.eyeY - 0.09, F.z(0, F.eyeY - 0.09, 0.04)]], 0.012, 4);
      const bz = -(F.rz + 0.02), by = F.eyeY - 0.08;
      ell(b, c2, [0, by, bz], [0.035, 0.03, 0.025], 6, 4);
      for (const s of [-1, 1]) tube(b, c2, [[s * 0.01, by, bz - 0.01], [s * 0.04, by - 0.08, bz - 0.04], [s * 0.05, by - 0.16, bz - 0.05]], [0.016, 0.014, 0.008], 4, false, true, 0.5);
    } else if (shp === "wrap") {
      shell(b, F, { x0: -X, x1: X, y0: chin - 0.03, y1: top + 0.02, nu: lo ? 12 : 24, nv: lo ? 9 : 18, off: 0.026, inside: (x, y) => !(Math.abs(y - F.eyeY) < 0.035 && Math.abs(x) < F.eyeX + 0.075),
        col: (x, y) => { const k = frac((y + x * 0.35) / 0.05); return k < 0.5 ? c1 : shade(c1, 0.88); } });
      ell(b, c1, [0, F.cy + 0.02, -0.01], [F.rx + 0.03, F.ry + 0.03, F.rz + 0.02], nu, nv, 0, PI * 0.62);
      tube(b, c2, [[0, F.cy + 0.06, -(F.rz + 0.02)], [0.03, F.cy - 0.08, -(F.rz + 0.08)], [0.02, F.cy - 0.26, -(F.rz + 0.06)]], [0.03, 0.028, 0.01], 5, false, true, 0.45);
    } else if (shp === "ironjaw") {
      shell(b, F, { x0: -X, x1: X, y0: chin - 0.04, y1: F.eyeY - 0.06, nu, nv: lo ? 6 : 10, off: 0.024, th: 0.02,
        col: (x, y) => rogue(x, y) ? 0x101012 : (Math.abs(y - (F.eyeY - 0.16)) < 0.012 && Math.abs(x) < 0.1 && frac(x / 0.03) < 0.55) ? c2 : (Math.abs(x) < 0.012 ? shade(c1, 1.15) : c1) });
      for (const s of [-1, 1]) for (const yy of [F.eyeY - 0.1, chin + 0.02]) { const x = s * 0.17; box(b, c3, [x, yy, F.z(x, yy, 0.05)], [0.022, 0.022, 0.02]); }
      for (const s of [-1, 1]) box(b, c2, [s * (F.rx + 0.01), F.eyeY - 0.07, -0.02], [0.03, 0.05, 0.08]);
    } else if (shp === "owl") {
      shell(b, F, { x0: -X, x1: X, y0: chin + 0.02, y1: top + 0.03, nu, nv, off: 0.02, inside: (x, y) => !eyeHole(F, x, y, 0.05, 0.04),
        col: (x, y) => nearEye(F, x, y, 2.3) ? c2 : (frac((y - x * x * 3) / 0.045) < 0.5 ? c1 : shade(c1, 0.8)) });
      for (const s of [-1, 1]) ribbon(b, c3, F, curve(16, (t) => [s * F.eyeX + Math.cos(t * PI * 2) * 0.072, F.eyeY + Math.sin(t * PI * 2) * 0.05]), 0.016);
      const by = F.eyeY - 0.07, bz = F.z(0, by, 0.03); prism(b, c3, [[-0.03, 0.02], [0.03, 0.02], [0, -0.07]], (x, y, z) => [x, by + y, bz + z + (y + 0.07) * -0.25 * 0], 0, 0.06);
      for (const s of [-1, 1]) poly(b, shade(c1, 0.7), [[0, 0], [0.07, 0.02], [0.03, 0.1]], (x, y) => [s * (0.12 + x), top - 0.02 + y, F.z(s * 0.12, top - 0.05, 0.03) - 0.02]);
      strap(b, F, 0x2a2018, F.eyeY + 0.01);
    } else if (shp === "fox") {
      shell(b, F, { x0: -X, x1: X, y0: chin + 0.03, y1: top + 0.02, nu, nv, off: 0.02, inside: (x, y) => !eyeHole(F, x, y, 0.055, 0.026),
        col: (x, y) => rogue(x, y) ? 0x111114 : c1 });
      for (const s of [-1, 1]) { ribbon(b, c2, F, curve(8, (t) => [s * (F.eyeX - 0.065 + 0.15 * t), F.eyeY + 0.02 + 0.035 * Math.sin(t * PI) + 0.03 * t]), taper(8, 0.012, 0.004));
        for (const k of [0, 1, 2]) ribbon(b, c2, F, curve(4, (t) => [s * (0.08 + 0.1 * t), F.eyeY - 0.07 - k * 0.025 - t * (0.01 - k * 0.012)]), taper(4, 0.009, 0.003)); }
      ribbon(b, c2, F, curve(6, (t) => [0.012 * Math.sin(t * PI * 2), F.eyeY + 0.06 + (top - F.eyeY - 0.09) * t]), taper(6, 0.03, 0.004));
      const my = F.eyeY - 0.08, mz = F.z(0, my, 0.02);   // muzzle: a soft wedge with a dark nose tip
      prism(b, c1, [[-0.075, 0.05], [0.075, 0.05], [0.05, -0.05], [-0.05, -0.05]], (x, y, z) => [x * (1 - z * 4), my + y * (1 - z * 3), mz + z], 0, 0.11);
      ell(b, c3, [0, my, mz + 0.115], [0.022, 0.016, 0.014], 6, 4);
      for (const s of [-1, 1]) { const ex = s * 0.14, ey = top - 0.01, ez = F.z(ex, top - 0.06, 0.01) - 0.04; prism(b, c1, [[-0.05, 0], [0.05, 0], [s * 0.025, 0.15]], (x, y, z) => [ex + x, ey + y, ez + z], -0.015, 0.015);
        prism(b, c2, [[-0.028, 0.02], [0.028, 0.02], [s * 0.018, 0.11]], (x, y, z) => [ex + x, ey + y, ez + z], 0.016, 0.02); }
      strap(b, F, c3, F.eyeY + 0.02);
    } else if (shp === "crow") {
      shell(b, F, { x0: -X, x1: X, y0: chin + 0.04, y1: top + 0.02, nu, nv, off: 0.02, inside: (x, y) => !eyeHole(F, x, y), col: (x, y) => nearEye(F, x, y, 1.6) ? c2 : (frac(y / 0.06) < 0.5 ? c1 : shade(c1, 0.85)) });
      const by = F.eyeY - 0.03, bz = F.z(0, by, 0.02); prism(b, shade(c1, 0.7), [[-0.05, 0.02], [0.05, 0.02], [0, -0.08]], (x, y, z) => [x * (1 - z * 3.5), by + y - z * 0.5, bz + z], 0, 0.24);
      strap(b, F, 0x18181c, F.eyeY + 0.02);
    } else if (shp === "oni") {
      shell(b, F, { x0: -X, x1: X, y0: chin - 0.01, y1: top + 0.02, nu, nv, off: 0.022, inside: (x, y) => !eyeHole(F, x, y, 0.05, 0.032),
        col: (x, y) => { if (y < F.eyeY - 0.13 && y > F.eyeY - 0.17 && Math.abs(x) < 0.12) return frac(x / 0.04) < 0.5 ? 0xf0ece0 : 0x1a0808; if (Math.abs(y - (F.eyeY + 0.06) - Math.abs(x) * 0.5) < 0.014 && Math.abs(x) < 0.15) return 0x1a0808; return c1; } });
      for (const s of [-1, 1]) { const hx = s * 0.13, hy = top - 0.02, hz = F.z(hx, top - 0.06, 0.01);
        tube(b, c2, [[hx, hy, hz], [hx + s * 0.04, hy + 0.09, hz - 0.01], [hx + s * 0.03, hy + 0.17, hz - 0.04]], [0.035, 0.022, 0.003], 6, true, false); }
      for (const s of [-1, 1]) { const fx = s * 0.07, fy = F.eyeY - 0.17, fz = F.z(fx, fy, 0.04); prism(b, 0xf0ece0, [[-0.014, 0], [0.014, 0], [0, -0.05]], (x, y, z) => [fx + x, fy + y, fz + z], 0, 0.012); }
      strap(b, F, 0x18181c, F.eyeY + 0.02);
    } else if (shp === "moth") {
      shell(b, F, { x0: -X, x1: X, y0: F.eyeY - 0.08, y1: top + 0.03, nu, nv: lo ? 7 : 14, off: 0.02, inside: (x, y) => !eyeHole(F, x, y, 0.05, 0.028),
        col: (x, y) => { const r = Math.hypot(Math.abs(x) - 0.13, y - (F.eyeY + 0.07)); return r < 0.035 ? c2 : r < 0.05 ? shade(c1, 0.6) : c1; } });
      for (const s of [-1, 1]) { const wx = s * (F.rx - 0.02), wy = F.eyeY + 0.03, wz = F.z(s * (F.rx - 0.05), wy, 0.0);
        poly(b, shade(c1, 0.9), [[0, -0.06], [0.14, 0.02], [0.2, 0.16], [0.06, 0.1]], (x, y) => [wx + s * x, wy + y, wz - x * 0.6]);
        poly(b, c2, [[0.06, 0.0], [0.13, 0.05], [0.12, 0.11]], (x, y) => [wx + s * x, wy + y, wz - x * 0.6 + 0.004]);
        tube(b, shade(c1, 0.6), [[s * 0.04, top, F.z(s * 0.04, top - 0.03, 0.02)], [s * 0.08, top + 0.1, 0.12], [s * 0.15, top + 0.16, 0.08]], [0.008, 0.006, 0.004], 4); }
    } else if (shp === "guardian") {
      shell(b, F, { x0: -X, x1: X, y0: chin - 0.02, y1: top + 0.04, nu, nv, off: 0.03, th: 0.025, inside: (x, y) => !eyeHole(F, x, y, 0.05, 0.02),
        col: (x, y) => { const cr = Math.abs(x - Math.sin(y * 30) * 0.02 - 0.06) < 0.006 && y > F.eyeY; if (cr) return shade(c1, 0.55); if (Math.abs(x) < 0.016) return c2; return frac((y + 0.3) / 0.07) < 0.15 ? shade(c1, 0.75) : c1; } });
      for (const s of [-1, 1]) prism(b, c2, [[-0.08, 0], [0.08, 0], [0.04, 0.03], [-0.04, 0.03]], (x, y, z) => [s * 0.1 + x, F.eyeY + 0.045 + y, F.z(s * 0.1, F.eyeY + 0.05, 0.05) + z], 0, 0.025);
      const cg = "g:" + (c3 & 0xffffff).toString(16).padStart(6, "0"); for (const s of [-1, 1]) ell(b, cg, [s * F.eyeX, F.eyeY, F.z(s * F.eyeX, F.eyeY, 0.0) + 0.01], [0.03, 0.012, 0.004], 6, 3);
      strap(b, F, 0x202024, F.eyeY + 0.02, 0.04);
    } else { // "full" (porcelain) and "guard" (ANBU-style: original cheek sweeps and brow ridge)
      const guard = shp === "guard";
      shell(b, F, { x0: -X, x1: X, y0: chin + 0.02, y1: top + 0.02, nu, nv, off: 0.02, inside: (x, y) => !eyeHole(F, x, y, 0.054, 0.024),
        col: (x, y) => { if (rogue(x, y)) return 0x111114;
          return c1; } });
      const o2 = F.blocky ? 0.034 : 0.035;
      if (guard) { for (const s of [-1, 1]) ribbon(b, c2, F, curve(8, (t) => [s * (0.075 + 0.12 * t), F.eyeY - 0.045 - 0.085 * t + 0.03 * Math.sin(t * PI)]), taper(8, 0.026, 0.006), o2);
        ribbon(b, c2, F, curve(5, (t) => [0, F.eyeY + 0.05 + (top - 0.05 - F.eyeY - 0.05) * t]), taper(5, 0.008, 0.03), o2);
        for (const s of [-1, 1]) ribbon(b, shade(c1, 0.78), F, curve(5, (t) => [s * (0.04 + 0.12 * t), F.eyeY + 0.045 + 0.012 * Math.sin(t * PI)]), 0.008, o2); }
      else ribbon(b, c2, F, curve(6, (t) => [0, chin + 0.04 + (top - chin - 0.08) * t]), 0.012, o2);
      if (guard) { const ny = F.eyeY - 0.04; tube(b, shade(c1, 0.9), [[0, F.eyeY + 0.02, F.z(0, F.eyeY + 0.02, 0.035)], [0, ny - 0.04, F.z(0, ny - 0.04, 0.05)]], [0.014, 0.02], 5); }
      strap(b, F, c3, F.eyeY + 0.02);
    }
  });
}

/* ---------------------------------------------------------------- cloaks and coats */
// pattern colour at (s, v): s = arc distance from the back centre (world units), v = 0 top .. 1 hem
export function patCol(L, s, v, u) {
  const c1 = hexN(L.c1), c2 = hexN(L.c2), c3 = hexN(L.c3 != null ? L.c3 : mix(L.c2, 0xffffff, 0.35)), fold = frac(u * (L.folds || 9)) < 0.5 ? 1 : 0.9;
  const base = shade(c1, fold), as = Math.abs(s), edge = u < 0.035 || u > 0.965;
  if (edge && L.trim !== false) return L.trimCol != null ? hexN(L.trimCol) : c2;
  if (v > 0.955 && L.trim !== false) return L.trimCol != null ? hexN(L.trimCol) : c2;
  switch (L.pat) {
    case "waves": { const w = v - (0.7 + 0.05 * Math.sin(s * 14)); if (w > 0 && frac(w / 0.07) < 0.38) return c2; return base; }
    case "flames": case "sageflame": { const fq = L.pat === "sageflame" ? 21 : 13, h = (L.pat === "sageflame" ? 0.1 : 0.14) + (L.pat === "sageflame" ? 0.22 : 0.32) * Math.pow(0.5 + 0.5 * Math.cos(s * fq), 2.2) + 0.06 * Math.sin(s * 31);
      if (v > 1 - h) return v > 1 - h * 0.45 && L.pat === "flames" ? c3 : c2;
      if (L.pat === "sageflame") { if (v > 0.12 && v < 0.42 && as < 0.07) return (frac(v / 0.05) < 0.22 && as < 0.05) ? c2 : c3; if (Math.abs(v - 0.46) < 0.012 && as < 0.11) return c2; }
      return base; }
    case "clouds": { const C = [[-0.13, 0.25], [0.12, 0.42], [-0.06, 0.66], [0.2, 0.78], [-0.24, 0.84]];
      for (const [cx, cv] of C) { const r = Math.hypot((s - cx) * 1.0, (v - cv) * 0.55 * (L.len || 1)); const k = r - (0.055 + 0.015 * Math.cos(Math.atan2(v - cv, s - cx) * 3)); if (k < -0.012) return c2; if (k < 0) return c3; }
      return base; }
    case "crest": { const r = Math.hypot(s, (v - 0.28) * 0.95); if (r < 0.1 && r > 0.075) return c2; if (r < 0.055 && Math.abs(s) < 0.014) return c2; if (r < 0.05 && Math.abs((v - 0.28) * 0.95) < 0.012) return c2; return base; }
    case "scroll": { if (v > 0.8 && v < 0.93) { const k = frac(s / 0.09); return k < 0.12 || (Math.abs(k - 0.55) < 0.25 && frac(v / 0.04) < 0.5) ? c2 : c3; }
      if (as < 0.085 && v > 0.12 && v < 0.6) return (as > 0.07 || frac(v / 0.06) < 0.18) ? c2 : c3; return base; }
    case "bolts": { const z = 0.5 + 0.5 * Math.abs(2 * frac(s / 0.12) - 1) * 0.6; if (Math.abs(v - (0.55 + z * 0.35)) < 0.02) return c2; if (Math.abs(v - (0.2 + z * 0.2)) < 0.012 && as < 0.2) return c3; return base; }
    case "leaves": { const k = frac(s / 0.11 + Math.floor(v / 0.12) * 0.5), m = frac(v / 0.12); if (Math.hypot(k - 0.5, (m - 0.5) * 0.6) < 0.18 && v > 0.35) return (Math.floor(v / 0.12) % 2) ? c2 : c3; return base; }
    case "diamonds": { if (v > 0.74) { const a = Math.abs(frac(s / 0.08) - 0.5) + Math.abs(frac(v / 0.08 * 1.1) - 0.5); return a < 0.22 ? c2 : (a < 0.3 ? c3 : base); } return base; }
    case "rings": { if (v > 0.68) { const a = Math.hypot(frac(s / 0.12) - 0.5, (frac((v - 0.68) / 0.13) - 0.5) * 0.9); return a < 0.3 && a > 0.2 ? c2 : base; } return base; }
    case "tongues": { const h = 0.08 + 0.1 * Math.pow(0.5 + 0.5 * Math.cos(s * 26), 3); return v > 1 - h ? c2 : base; }
  }
  if (PATX[L.pat]) return PATX[L.pat](L, s, v, u, base, c1, c2, c3);
  return base;
}

export const CLOAKS = {
  // creator (ids kept): reworked into layered cloth with collars, trims and hems
  travel: { name: "Travel cloak", c1: 0x6a5238, c2: 0x3e2e1e, c3: 0xb89a6a, pat: "plain", collar: "hood", clasp: 0xb89a6a, len: 1.02 },
  akatsuki: { name: "Red-cloud cloak", c1: 0x16181c, c2: 0xc8282a, c3: 0xf2f2f2, pat: "clouds", collar: "high", len: 1.12, trimCol: 0x2a2c32 },
  kage: { name: "Kage robe", c1: 0xf2f0e6, c2: 0xd8301c, c3: 0xe8c86a, pat: "tongues", collar: "wide", robe: 1, layer: 1, len: 1.14, sleeves: 1 },
  anbu: { name: "Dark cloak", c1: 0x2a2a30, c2: 0x5a5c66, c3: 0x8a8c96, pat: "plain", collar: "hood", len: 1.06 },
  // new creator cloaks (up75)
  haori: { name: "Wanderer haori", c1: 0x283a66, c2: 0xe8e4d8, c3: 0x8a9ac4, pat: "diamonds", collar: "lapel", len: 0.66, sleeves: 1, robe: 0, creator: 1 },
  mantle: { name: "Ashen mantle", c1: 0x4a4a50, c2: 0x2a2a2e, c3: 0xd8d4cc, pat: "plain", collar: "fur", layer: 1, len: 0.95, creator: 1 },
};
// the g4 coats (sage mode and the mode coats), reworked: kind -> look
export const COATS = {
  sage: { c1: 0xb8322a, c2: 0x141012, c3: 0xe8b040, pat: "sageflame", collar: "high", len: 1.2, sleeves: 1, collarRing: 0xff6a1a },
  kcm2: { c1: 0xffb02a, c2: 0x1a0e04, c3: 0xfff0a0, pat: "flames", collar: "high", len: 1.18, sleeves: 1, glowTrim: 0xffd24a, collarRing: 0x150a02 },
  so6p: { c1: 0xf0e8d0, c2: 0x2a2a30, c3: 0xe8c060, pat: "rings", collar: "high", len: 1.2, sleeves: 1, glowTrim: 0xf6e08a, collarRing: 0xe8b830 },
  baryon: { c1: 0xff8a2a, c2: 0x6a1a10, c3: 0xffd0a0, pat: "flames", collar: "high", len: 1.18, sleeves: 1, glowTrim: 0xff5a2a, collarRing: 0xff8a2a },
};
// a cloak = static yoke (shoulders + collar, on the torso) + swaying skirt (on a pivot) + optional sleeves (per arm)
export function buildCloak(look, d, opt = {}) {
  const L = typeof look === "string" ? (CLOAKS[look] || COATS[look]) : look; if (!L) return null;
  const lo = lowK(), len = 0.98 * (L.len || 1), robe = !!L.robe, A = robe ? PI * 0.97 : PI * 0.8;
  const rx0 = d.tw / 2 + 0.07, rz0 = d.td / 2 + 0.065, flare = L.flare != null ? L.flare : (robe ? 0.13 : 0.16), top = d.top;
  const pivY = top - 0.1, key = "cloak|" + JSON.stringify([L.c1, L.c2, L.c3, L.pat, L.len, L.collar, L.robe, L.layer, L.trimCol, L.glowTrim, L.collarRing, L.trim, L.x99, L.lining, L.strap]) + "|" + d.key + lo;
  const nu = lo ? 16 : 34, nv = lo ? 7 : 16, glowT = L.glowTrim != null ? "g:" + hexN(L.glowTrim).toString(16).padStart(6, "0") : null;
  const arc = (u, rx, rz) => { const a = (u - 0.5) * 2 * A; return [Math.sin(a) * rx, Math.cos(a) * -rz, a]; };
  const yoke = piece(key + "|y", (b) => {
    // shoulders: neck ring down to the shoulder line, layered over the top of the skirt
    const N = lo ? 14 : 22, back = L.lining != null ? hexN(L.lining) : shade(hexN(L.c1), 0.6);
    sheet(b, (u, v) => (u < 0.035 || u > 0.965) ? hexN(L.trimCol != null ? L.trimCol : L.c2) : shade(hexN(L.c1), 0.97 - v * 0.05), N, 3, (u, v) => {
      const rx = 0.15 + (rx0 + 0.015 - 0.15) * Math.sin(v * PI / 2), rz = 0.13 + (rz0 + 0.012 - 0.13) * Math.sin(v * PI / 2), [x, z] = arc(u, rx, rz);
      return [x, top + 0.08 - v * 0.2, z]; }, back);
    if (L.layer) { // a short capelet over the shoulders (second fabric layer) with its own trim
      sheet(b, (u, v) => v > 0.82 ? hexN(L.c2) : shade(hexN(L.c1), 0.92), N, lo ? 3 : 5, (u, v) => {
        const a = (u - 0.5) * 2 * PI * 0.99, rx = 0.17 + (rx0 + 0.07 - 0.17) * Math.min(1, v * 1.6) + v * 0.04, rz = 0.15 + (rz0 + 0.06 - 0.15) * Math.min(1, v * 1.6) + v * 0.03;
        return [Math.sin(a) * rx, top + 0.1 - v * 0.34 - 0.02 * Math.cos(a * 6) * v, Math.cos(a) * -rz]; }, back);
    }
    const cc = hexN(L.c2), collar = L.collar || "none";
    if (collar === "high" || collar === "wide") { const h = collar === "wide" ? 0.09 : 0.14, w0 = collar === "wide" ? 0.2 : 0.16;
      sheet(b, (u, v) => v > 0.75 ? (L.c3 != null ? hexN(L.c3) : cc) : (collar === "high" ? hexN(L.c1) : cc), lo ? 12 : 18, 2, (u, v) => { const a = (u - 0.5) * 2 * PI * 0.8, r = w0 + v * (collar === "wide" ? 0.06 : 0.03);
        return [Math.sin(a) * r, top + 0.06 + v * h, Math.cos(a) * -r * 0.95]; }, back); }
    if (collar === "lapel") for (const s of [-1, 1]) sheet(b, hexN(L.c2), 1, lo ? 3 : 6, (u, v) => { const a = s * (A - 0.02 - u * 0.12), rx = 0.15 + (rx0 - 0.15) * v, rz = 0.13 + (rz0 - 0.13) * v;
      return [Math.sin(a) * rx * 1.02, top + 0.08 - v * 0.42, Math.cos(a) * -rz * 1.02]; }, hexN(L.c2));
    if (collar === "hood") { // hood folded down on the upper back
      const hz = -(rz0 + 0.02); sheet(b, (u, v) => v > 0.85 ? hexN(L.c2) : shade(hexN(L.c1), 0.85), lo ? 8 : 12, lo ? 4 : 6, (u, v) => { const a = (u - 0.5) * PI * 1.1, r = 0.17 + 0.03 * Math.sin(v * PI);
        return [Math.sin(a) * r, top + 0.08 - v * 0.2, hz + Math.cos(a) * -0.05 - Math.sin(v * PI) * 0.07]; }, back); }
    if (collar === "fur") { const n = lo ? 9 : 15; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2 * PI * 0.85, r = 0.19;
      ell(b, i % 2 ? hexN(L.c3) : shade(hexN(L.c3), 0.85), [Math.sin(a) * r, top + 0.07 + (i % 3) * 0.01, Math.cos(a) * -r * 0.9], [0.06, 0.05, 0.055], 6, 4); } }
    if (L.clasp != null) { for (const s of [-1, 1]) ell(b, hexN(L.clasp), [s * 0.08, top + 0.05, 0.14], [0.022, 0.022, 0.014], 6, 4); tube(b, hexN(L.clasp), [[-0.08, top + 0.05, 0.15], [0, top + 0.02, 0.165], [0.08, top + 0.05, 0.15]], 0.007, 4); }
    if (L.collarRing != null) tube(b, hexN(L.collarRing), ring(0, top + 0.07, 0, 0.17, 0.16, lo ? 10 : 16).concat([[0, top + 0.07, 0.16]]), 0.028, 5, false, false);
    if (L.x99 && XTRA.yoke) XTRA.yoke(b, L, d, { rx0, rz0, top, A, lo });
  }, { cloth: true });
  const skirt = piece(key + "|s", (b) => {
    const back = L.lining != null ? hexN(L.lining) : shade(hexN(L.c1), 0.55), folds = L.folds || 9;
    sheet(b, (u, v) => { const [x, z, a] = arc(u, rx0, rz0); return patCol(L, a * (rx0 + rz0) / 2, v, u); }, nu, nv, (u, v) => {
      const k = 1 + 0.035 * Math.sin(u * PI * 2 * folds) * (0.3 + v), rx = (rx0 + flare * v * v * 0.9 + flare * v * 0.3) * k, rz = (rz0 + flare * 0.75 * v) * k, [x, z] = arc(u, rx, rz);
      const hem = v > 0.98 ? 0.015 * Math.sin(u * PI * 2 * folds * 0.5) : 0;
      return [x, -v * len + hem, z]; }, back);
    if (glowT) { // glowing piping along the hem and the front edges (mode coats)
      const H = []; for (let j = 0; j <= nu; j++) { const u = j / nu, [x, z] = arc(u, (rx0 + flare * 1.2) * 1.01, (rz0 + flare * 0.75) * 1.01); H.push([x, -len + 0.03, z]); }
      tube(b, glowT, H, 0.012, 4, false, false);
      for (const u of [0.01, 0.99]) { const P = []; for (let i = 0; i <= 4; i++) { const v = i / 4, [x, z] = arc(u, (rx0 + flare * v * v * 0.9 + flare * v * 0.3) * 1.02, (rz0 + flare * 0.75 * v) * 1.02); P.push([x, -v * len, z]); } tube(b, glowT, P, 0.01, 4, false, false); }
    }
    if (L.x99 && XTRA.skirt) XTRA.skirt(b, L, d, { rx0, rz0, flare, len, folds, A, lo });
  }, { cloth: true });
  let sleeve = null;
  if (L.sleeves) sleeve = piece(key + "|sl", (b) => { // wide open sleeve (hangs from the shoulder)
    const n = lo ? 7 : 10, prof = [[0.095, 0.04], [0.11, -0.12], [0.135, -0.3], [0.15, L.len < 0.8 ? -0.36 : -0.44]];
    loft(b, (i, j) => i >= prof.length - 2 ? hexN(L.c2) : shade(hexN(L.c1), j % 2 ? 1 : 0.92), prof.map(([r, y]) => ring(0, y, 0, r, r * 1.05, n)), false, false);
    if (L.x99 && XTRA.sleeve) XTRA.sleeve(b, L, prof, n);
    loft(b, L.lining != null ? hexN(L.lining) : shade(hexN(L.c1), 0.55), prof.map(([r, y]) => ring(0, y, 0, r * 0.97, r * 1.02, n)).reverse(), false, false);
    if (glowT) tube(b, glowT, ring(0, prof[3][1] + 0.01, 0, 0.152, 0.158, n).concat([[0, prof[3][1] + 0.01, 0.158]]), 0.01, 4, false, false);
  }, { cloth: true });
  return { yoke, skirt, sleeve, pivY, len };
}

/* ---------------------------------------------------------------- hair */
// cap over the skull: front hairline at y .19, sides .06, back -.06 (head-local, head centre y .08, r ~.25)
function cap(b, col, o = {}) {
  const nu = o.nu || 18, nv = o.nv || 7, r = o.r || 0.27, c = o.c || [0, 0.09, -0.01], bump = o.bump || ((a, t) => 0);
  const thMax = (a) => { const f = Math.cos(a); return PI * (0.56 - 0.18 * Math.max(0, f) + 0.14 * Math.max(0, -f)) + (o.low || 0); };
  const rings = []; for (let i = 0; i <= nv; i++) { const R = []; for (let j = 0; j < nu; j++) { const a = (j / nu) * PI * 2, t = thMax(a) * (i / nv), k = 1 + bump(a, i / nv);
    R.push([c[0] + Math.sin(t) * Math.sin(a) * r * k, c[1] + Math.cos(t) * r * 1.02 * k, c[2] + Math.sin(t) * Math.cos(a) * r * k]); } rings.push(R); }
  loft(b, col, rings, false, false);
}
export const HAIR = {
  braid: { name: "Long Braid", creator: 1 }, wolf: { name: "Wolf Cut", creator: 1 }, slick: { name: "Slicked Back", creator: 1 },
  locs: { name: "Warrior Locs" }, crest: { name: "Storm Crest" }, hime: { name: "Court Cut" },
};
export function buildHair(style, mat, d) {
  { const X = globalThis.__ux109 && globalThis.__ux109.hair; if (X) { const r = X(style, mat, d); if (r) return r; } }   // up109
  if (!HAIR[style]) return null; const lo = lowK(), key = "hair|" + style + "|" + (d.blocky ? "b" : "c") + (d.fem ? "f" : "m") + lo;
  const H = { main: null, tail: null };
  H.main = piece(key, (b) => {
    const C = 0xffffff, D = 0xd8d8d8;
    if (style === "slick") { cap(b, (i, j) => j % 2 ? C : D, { r: 0.268, bump: (a, t) => 0.02 * Math.sin(a * 10) * t });
      for (let i = 0; i < 7; i++) { const x = -0.15 + i * 0.05; tube(b, D, [[x, 0.33, 0.12], [x * 1.05, 0.37, -0.04], [x * 1.1, 0.27, -0.24], [x * 0.9, 0.1, -0.29]], [0.022, 0.03, 0.028, 0.012], 4, false, true); } }
    else if (style === "wolf") { cap(b, C, { r: 0.28, low: 0.08, bump: (a, t) => 0.05 * Math.max(0, Math.sin(a * 7)) * t });
      const n = lo ? 9 : 14; for (let i = 0; i < n; i++) { const a = PI * 0.25 + (i / (n - 1)) * PI * 1.5, x = Math.sin(a) * 0.27, z = Math.cos(a) * 0.27;
        tube(b, i % 2 ? C : D, [[x, 0.06, z], [x * 1.12, -0.08 - (i % 3) * 0.03, z * 1.12]], [0.05, 0.004], 4, false, true); }
      for (let i = 0; i < 5; i++) { const x = -0.12 + i * 0.06; tube(b, D, [[x, 0.3, 0.2], [x * 1.2, 0.18, 0.27], [x * 1.3, 0.1 - (i % 2) * 0.03, 0.26]], [0.035, 0.025, 0.003], 4, false, true); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; tube(b, C, [[Math.sin(a) * 0.14, 0.33, Math.cos(a) * 0.12 - 0.03], [Math.sin(a) * 0.22, 0.42, Math.cos(a) * 0.18 - 0.06]], [0.05, 0.003], 4, false, true); } }
    else if (style === "braid") { cap(b, (i, j) => j % 3 ? C : D, { r: 0.27, bump: (a, t) => 0.015 * Math.sin(a * 14) * t });
      for (const s of [-1, 1]) tube(b, D, [[s * 0.08, 0.32, 0.2], [s * 0.2, 0.24, 0.2], [s * 0.26, 0.08, 0.13]], [0.03, 0.035, 0.01], 4, false, true); }
    else if (style === "locs") { cap(b, C, { r: 0.275, bump: (a, t) => 0.03 * Math.abs(Math.sin(a * 9)) * t });
      ell(b, D, [0, 0.34, -0.08], [0.1, 0.06, 0.1], 8, 4); }
    else if (style === "crest") { cap(b, C, { r: 0.27, low: -0.04 });
      for (let i = 0; i < (lo ? 5 : 8); i++) { const x = (i - 3.5) * 0.035, h = 0.18 + 0.12 * Math.cos((i - 3.5) * 0.4);
        tube(b, i % 2 ? C : D, [[x, 0.28, 0.12], [x * 1.1, 0.33 + h * 0.6, -0.05], [x * 1.2, 0.3 + h * 0.4, -0.3 - h * 0.4]], [0.05, 0.035, 0.003], 4, false, true); }
      for (const s of [-1, 1]) tube(b, D, [[s * 0.2, 0.25, 0.05], [s * 0.3, 0.26, -0.12], [s * 0.34, 0.22, -0.3]], [0.04, 0.025, 0.003], 4, false, true); }
    else if (style === "hime") { cap(b, C, { r: 0.278 });
      const n = lo ? 7 : 11; for (let i = 0; i < n; i++) { const x = -0.2 + (i / (n - 1)) * 0.4; box(b, i % 2 ? C : D, [x, 0.25, F0(x) + 0.02], [0.042, 0.11, 0.02]); }
      for (const s of [-1, 1]) box(b, C, [s * 0.255, 0.0, 0.1], [0.04, 0.36, 0.09]);
      sheet(b, (u, v) => (Math.floor(u * 10) % 2 ? C : D), lo ? 8 : 14, 3, (u, v) => { const a = PI * 0.3 + u * PI * 1.4, r = 0.285 + v * 0.03; return [Math.sin(a) * r, 0.1 - v * 0.62, Math.cos(a) * r]; }, D); }
  }, { mat, noShadow: false });
  if (style === "braid" || style === "locs") H.tail = piece(key + "|t", (b) => {
    if (style === "braid") { for (let i = 0; i < (lo ? 6 : 9); i++) { const y = -i * 0.075, s = 1 - i * 0.06; ell(b, i % 2 ? 0xffffff : 0xdcdcdc, [((i % 2) - 0.5) * 0.02, y, 0], [0.055 * s, 0.05, 0.05 * s], 6, 4); }
      ell(b, 0xe0e0e0, [0, -0.72, 0], [0.04, 0.07, 0.04], 6, 4); }
    else { const n = lo ? 7 : 12; for (let i = 0; i < n; i++) { const a = PI * 0.3 + (i / (n - 1)) * PI * 1.4, x = Math.sin(a) * 0.2, z = Math.cos(a) * 0.12, l = 0.45 + (i % 3) * 0.06;
      tube(b, i % 2 ? 0xffffff : 0xdedede, [[x, 0, z], [x * 1.15, -l * 0.5, z * 1.2 - 0.02], [x * 1.1, -l, z * 1.1 - 0.03]], [0.026, 0.024, 0.02], 5, false, true); } }
  }, { mat });
  return H;
}
function F0(x) { return Math.sqrt(Math.max(0, 0.278 * 0.278 - x * x)) * 0.92; }

/* ---------------------------------------------------------------- accessories + headbands */
export const ACC = { holster: { name: "Thigh holster", creator: 1 }, wraps: { name: "Arm wraps", creator: 1 } };
// returns [{ part: "head"|"torso"|"hips"|"armL"|"armR"|"legR"|"sway", group, at: [x,y,z], sway? }]
export function buildAcc(L, d) {
  const lo = lowK(), kind = L.kind, c1 = hexN(L.c1 != null ? L.c1 : 0x3a3a40), c2 = hexN(L.c2 != null ? L.c2 : 0xb0a070), key = "acc|" + kind + "|" + c1 + "." + c2 + "|" + d.key + lo, out = [];
  const td = d.td, tw = d.tw;
  if (kind === "hoops") { const g = piece(key, (b) => { for (const s of [-1, 1]) { const P = ring(0, 0, 0, 0.035, 0.035, lo ? 8 : 12).map(([x, y, z]) => [s * 0.262 + 0, -0.01 + z, 0.005 + x]); tube(b, c1, P.concat([P[0]]), 0.0065, 4, false, false); ell(b, c2, [s * 0.262, -0.05, 0.005], [0.012, 0.012, 0.012], 5, 3); } }); out.push({ part: "head", group: g, at: [0, 0.03, 0] }); }
  else if (kind === "longscarf") { out.push({ part: "torso", group: piece(key, (b) => { tube(b, c1, ring(0, 0, 0, 0.19, 0.17, 12).concat([[0, 0, 0.17]]), 0.055, 6, false, false); tube(b, c2, ring(0, -0.035, 0, 0.2, 0.18, 12).concat([[0, -0.035, 0.18]]), 0.012, 4, false, false); }), at: [0, d.top + 0.02, 0] });
    out.push({ part: "torso", sway: 1, at: [0.06, d.top + 0.01, -(td / 2 + 0.06)], group: piece(key + "|t", (b) => { for (const [x, l] of [[0, 0.7], [0.07, 0.55]]) sheet(b, (u, v) => v > 0.9 ? c2 : shade(c1, u < 0.5 ? 1 : 0.88), 2, lo ? 4 : 7, (u, v) => [x + (u - 0.5) * 0.09, -v * l, -Math.sin(v * PI) * 0.03], shade(c1, 0.6)); }, { cloth: true }) }); }
  else if (kind === "oyoroi") { for (const s of [-1, 1]) out.push({ part: s < 0 ? "armL" : "armR", at: [0, 0.03, 0], group: piece(key + s, (b) => {
      for (let i = 0; i < 4; i++) { const y = 0.04 - i * 0.075, r = 0.15 + i * 0.012; sheet(b, (u, v) => v > 0.78 ? c2 : shade(c1, 1 - i * 0.07), lo ? 6 : 12, 2, (u, v) => { const a = -PI * 0.5 + u * PI; return [s * (0.04 + Math.cos(a) * r * 0.75), y - v * 0.1, Math.sin(a) * r * 0.95]; }, 0x15151a); }
      ell(b, c2, [s * 0.1, 0.05, 0], [0.02, 0.02, 0.02], 5, 3); }) }); }
  else if (kind === "toolbelt") { out.push({ part: "hips", at: [0, 0.04, 0], group: piece(key, (b) => { const rx = tw / 2 + 0.025, rz = td / 2 + 0.03;
      loft(b, c1, [ring(0, -0.03, 0, rx, rz, 16), ring(0, 0.03, 0, rx, rz, 16)], false, false); box(b, c2, [0, 0, rz + 0.005], [0.07, 0.05, 0.012]);
      for (const [a, w] of [[0.9, 0.09], [1.6, 0.07], [-0.9, 0.09], [-1.9, 0.08], [PI, 0.1]]) { const x = Math.sin(a) * (rx + 0.03), z = Math.cos(a) * (rz + 0.03);
        b.with(xform([x, -0.05, z], [0, a, 0]), () => { box(b, shade(c1, 1.2), [0, 0, 0], [w, 0.09, 0.05]); box(b, c2, [0, 0.03, 0.027], [w * 0.4, 0.015, 0.006]); }); } }) }); }
  else if (kind === "holster") { out.push({ part: "legR", at: [0.04, -0.2, 0.02], group: piece(key, (b) => { loft(b, c1, [ring(0, -0.03, 0, 0.1, 0.1, 10), ring(0, 0.03, 0, 0.1, 0.1, 10)], false, false);
      b.with(xform([0.09, -0.06, 0.03], [0, 0.6, 0]), () => { box(b, shade(c1, 1.25), [0, 0, 0], [0.06, 0.13, 0.035]); for (const x of [-0.015, 0.015]) { tube(b, 0x9aa0a8, [[x, 0.06, 0], [x, 0.12, 0]], 0.006, 4); tube(b, 0x9aa0a8, ring(x, 0.135, 0, 0.012, 0.012, 6).map(([X, Y, Z]) => [X + (Z), Y + Z * 0, 0]), 0.003, 3, false, false); } }); }) }); }
  else if (kind === "wraps") { for (const s of [-1, 1]) out.push({ part: s < 0 ? "armLel" : "armRel", at: [0, -0.2, 0], group: piece(key + s, (b) => { for (let i = 0; i < 4; i++) loft(b, i % 2 ? c1 : shade(c1, 0.85), [ring(0, i * 0.045 - 0.02, 0, 0.068, 0.068, 8, i * 0.3), ring(0, i * 0.045 + 0.022, 0, 0.07, 0.07, 8, i * 0.3 + 0.2)], false, false); }) }); }
  return out;
}
// headbands: up75 styles ("ux:tidal", "ux:hachi") on the forehead (head-local)
export function buildHeadband(L, d) {
  const lo = lowK(), c1 = hexN(L.c1 != null ? L.c1 : 0x24324a), c2 = hexN(L.c2 != null ? L.c2 : 0xa8b0bc), F = face(d), key = "hb|" + L.style + "|" + c1 + "." + c2 + "|" + (d.blocky ? "b" : "c") + lo;
  const y = F.eyeY + 0.1, out = [];
  out.push({ part: "head", at: [0, 0, 0], group: piece(key, (b) => {
    const R = (k, dy) => { const n = lo ? 14 : 20, P = []; for (let j = 0; j < n; j++) { const a = (j / n) * PI * 2, f = F.blocky ? Math.min(1.25, 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)))) : 1; P.push([Math.sin(a) * (F.rx + k) * f, y + dy, Math.cos(a) * (F.rz + k) * f]); } return P; };
    loft(b, c1, [R(0.012, -0.035), R(0.016, 0), R(0.012, 0.035)], false, false);
    const pz = (x) => F.z(x, y, 0.03);
    if (L.style === "hachi") { // an armoured brow plate with riveted wings
      sheet(b, (u, v) => (Math.abs(u - 0.5) < 0.04) ? shade(c2, 1.2) : c2, lo ? 8 : 14, 3, (u, v) => { const x = (u - 0.5) * 0.36; return [x, y - 0.05 + v * 0.1 + (1 - Math.abs(u - 0.5) * 2) * 0.02 * v, pz(x) + 0.008]; }, 0x202024);
      for (const s of [-1, 1]) { ell(b, shade(c2, 0.7), [s * 0.15, y, pz(s * 0.15) + 0.014], [0.012, 0.012, 0.008], 5, 3); prism(b, c2, [[0, -0.04], [0.09, -0.02], [0.1, 0.05], [0, 0.04]], (X, Y, Z) => [s * (0.17 + X * 0.7), y + Y, pz(s * 0.17) - X * 0.9 + Z], 0, 0.012); }
      prism(b, shade(c2, 1.15), [[-0.03, 0.04], [0.03, 0.04], [0, 0.11]], (X, Y, Z) => [X, y + Y, pz(0) + 0.012 + Z], 0, 0.01);
    } else { // tidal: engraved plate with a wave line
      sheet(b, (u, v) => Math.abs(v - (0.5 + 0.25 * Math.sin(u * PI * 4))) < 0.12 ? shade(c2, 0.6) : c2, lo ? 6 : 12, lo ? 3 : 5, (u, v) => { const x = (u - 0.5) * 0.2; return [x, y - 0.035 + v * 0.07, pz(x) + 0.006]; }, 0x202024);
    }
  }) });
  if (L.tails) out.push({ part: "head", sway: 2, at: [0, y, -(F.rz + 0.02)], group: piece(key + "|t", (b) => { for (const [x, l] of [[-0.035, 0.42], [0.035, 0.36]]) sheet(b, (u, v) => v > 0.9 ? c2 : c1, 1, lo ? 4 : 7, (u, v) => [x + (u - 0.5) * 0.055, -v * l, -Math.sin(v * PI) * 0.02], shade(c1, 0.6)); }, { cloth: true }) });
  return out;
}

/* ---------------------------------------------------------------- kunai */
// local space of the kunai holder: blade points down (-y), grip up, ring pommel on top
export const KUNAI = { classic: 1, crescent: 1, serpent: 1, splitfang: 1, bone: 1, leaf: 1 };
export function buildKunai(L = {}) {
  { const X = globalThis.__ux109 && globalThis.__ux109.kunai; if (X) { const r = X(L || {}); if (r) return r; } }   // up109
  const lo = lowK(), shp = L.shape || "classic", c1 = hexN(L.c1 != null ? L.c1 : 0xc9ccd4), c2 = hexN(L.c2 != null ? L.c2 : 0x2a2a30), gl = L.glow ? "g:" + hexN(L.c2 != null ? L.c2 : 0x88ccff).toString(16).padStart(6, "0") : null;
  const wrap = hexN(L.wrap != null ? L.wrap : (L.c2 != null && !L.glow ? L.c2 : 0x2c2a32)), metal = hexN(L.metal != null ? L.metal : 0x8c9098);
  const key = "kunai|" + shp + "|" + [c1, c2, wrap, metal, L.glow ? 1 : 0].join(".") + lo;
  return piece(key, (b) => {
    const N = lo ? 5 : 8;
    // blade: a leaf-shaped diamond section (ridge down the middle), different outlines per shape
    const outline = { classic: (s) => 0.035 * Math.sin(Math.min(1, s * 1.6) * PI * 0.5) * (1 - Math.pow(Math.max(0, s - 0.35) / 0.65, 1.4)),
      leaf: (s) => 0.04 * Math.sin(s * PI) * (1 - s * 0.3), crescent: (s) => 0.03 * (1 - s * 0.85), serpent: (s) => 0.024 * (1 - s * 0.9), splitfang: (s) => 0.04 * (1 - s * 0.6), bone: (s) => 0.032 * (1 - s * 0.8) }[shp] || ((s) => 0.035 * (1 - s));
    const len = shp === "serpent" ? 0.3 : shp === "crescent" ? 0.26 : 0.25, th = 0.009, bend = (s) => shp === "crescent" ? [Math.sin(s * PI * 0.9) * 0.05, 0] : shp === "serpent" ? [Math.sin(s * PI * 3) * 0.018, 0] : [0, 0];
    const rings = []; for (let i = 0; i <= N; i++) { const s = i / N, w = Math.max(0.0012, outline(s)), [ox] = bend(s), y = -0.03 - s * len;
      rings.push(s >= 1 ? [[ox, y - 0.005, 0], [ox, y - 0.005, 0], [ox, y - 0.005, 0], [ox, y - 0.005, 0]] : [[ox - w, y, 0], [ox, y, th], [ox + w, y, 0], [ox, y, -th]]); }
    loft(b, (i, j) => (gl && (j === 0 || j === 2)) ? gl : (j % 2 ? c1 : shade(c1, 0.82)), rings, true, false);
    if (shp === "splitfang") for (const s of [-1, 1]) tube(b, c1, [[s * 0.03, -0.05, 0], [s * 0.055, -0.1, 0], [s * 0.05, -0.15, 0]], [0.008, 0.006, 0.001], 4, true, false, 0.4);
    if (shp === "bone") for (let i = 0; i < 3; i++) ell(b, shade(c1, 0.75), [0.022, -0.07 - i * 0.05, 0], [0.008, 0.01, 0.006], 4, 3);
    // guard collar, wrapped grip, ring pommel
    lathe(b, metal, [[0.0, -0.035], [0.022, -0.032], [0.022, -0.018], [0.015, -0.012]], N, [0, 0, 0], 1, 0.55, false, false);
    for (let i = 0; i < (lo ? 3 : 5); i++) { const y = -0.012 + i * 0.024; loft(b, i % 2 ? wrap : shade(wrap, 0.8), [ring(0, y, 0, 0.015, 0.015, 6, i * 0.4), ring(0, y + 0.024, 0, 0.016, 0.016, 6, i * 0.4 + 0.5)], false, false); }
    const RP = []; for (let i = 0; i <= (lo ? 8 : 12); i++) { const a = (i / (lo ? 8 : 12)) * PI * 2; RP.push([Math.sin(a) * 0.026, 0.13 + 0.026 + Math.cos(a) * 0.026, 0]); }
    tube(b, gl && shp !== "classic" ? gl : metal, RP, 0.0065, 5, false, false);
    if (L.tassel) tube(b, hexN(L.tassel), [[0, 0.13, 0], [0.01, 0.07, 0.02], [0.015, 0.0, 0.03]], [0.008, 0.007, 0.002], 4);
  });
}
