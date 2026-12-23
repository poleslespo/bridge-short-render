// Our own flat 2D cartoon cast (riflemen, officer, townsfolk, kid, parent) + 2D effects, drawn on a canvas.
// Construction v2 (characters.md, our own cast): superellipse heads (pointed crown 1.75 / full jaw 2.3, chin taper,
// seeded side bulge + tilt), bean torsos, single-stroke limbs with ink-dot hands, a thick-thin plum outline weighted
// away from the light, soft painted crescents, deadpan lidded eyes, no blush, no catchlights.
// Design space 600 x 1000 units (soles at y = 975); the canvas transform scales it.
export const INK = "#241726";
export const SKIN = "#ffe2c2";
const WHITE = "#ffffff";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
type C3 = [number, number, number];
const SH_SKIN: C3 = [0.96, 0.86, 0.84]; // measured shadow/lit ratio on skin heads
const SH_CLOTH: C3 = [0.48, 0.52, 0.66]; // torsos: lit side -> far side ~0.65
const SH_FELT: C3 = [0.62, 0.62, 0.7];

export type Build = "adult" | "stout" | "kid";
export type Outfit = {
  jacket: string; pants: string; boots: string; hat?: string | null; belt?: string | null; buttons?: string; rifle?: boolean;
  sash?: string; sword?: boolean; moustache?: string; skin?: string; head?: number; cap?: string; hair?: string; dress?: string; hijab?: string; gamis?: boolean; vest?: string;
  build?: Build;
};
type P2 = [number, number];

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const mul = (c: string, m: C3) => {
  const n = parseInt(c.slice(1), 16);
  const ch = (v: number, k: number) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0");
  return `#${ch((n >> 16) & 255, m[0])}${ch((n >> 8) & 255, m[1])}${ch(n & 255, m[2])}`;
};
export const shade = (c: string, k: number) => mul(c, [k, k, k]);
export const mix = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};
/** deterministic per-character random in [0, 1) */
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const rotPts = (pts: P2[], a: number, cx: number, cy: number): P2[] =>
  pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
const rotAbout = (q: P2, a: number, c: P2): P2 => rotPts([q], a, c[0], c[1])[0];
const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** smooth curve from a through (near) k to b, as a polyline */
const curve = (a: P2, k: P2, b: P2, n = 10): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]);
  }
  return out;
};

export const RIFLEMAN: Outfit = { jacket: "#357650", pants: "#3d4440", boots: INK, hat: "shako", belt: "#f1efe6", buttons: "#d9dde0", rifle: true };
export const OFFICER: Outfit = { ...RIFLEMAN, hat: "shako_tall", buttons: "#e8c45a", sash: "#c0353a", sword: true, moustache: "#4a3020", rifle: false, belt: null, build: "stout" };
export const KID: Outfit = { jacket: "#f08a2c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#e2453c", build: "kid" };
export const PARENT: Outfit = { jacket: "#7b5ac9", pants: "#3b3f52", boots: "#5a3b2a", hat: "hair", hair: "#5a3b2a" };
export const SKINS = [SKIN, "#f5c9a0", "#ecd0b6", "#c99067"];
/** Ep.37 rotan ASLI (ref1/ref4): bundel banyak batang HIJAU segar
 *  bervariasi antar batang (bukan tali coklat, bukan ruas bambu),
 *  diikat serat terang melingkar berkala. */
const ROTAN_COLS = ["#8a623c", "#a67c4a", "#75522f", "#b98f56", "#96703f", "#c2a068"]; // coklat rotan (hijau=bambu)
const ROTAN_CORE = "#4e3820", ROTAN_FIBER = "#e6d9ae", ROTAN_FIBER_D = "#c9b47e";

export const soldier = (v = 0, extra: Partial<Outfit> = {}): Outfit => {
  const o: Outfit = { ...RIFLEMAN, skin: SKINS[v % 4] };
  if (v % 4 === 1) o.moustache = "#4a3426";
  if (v % 4 === 3) o.moustache = "#2a201a";
  return { ...o, ...extra };
};

export const townsfolk = (v = 0): Outfit => {
  const coats = ["#3f6fb5", "#8c3b4a", "#5d7a3a", "#b5653f", "#2f5f6a", "#7b5ac9"];
  const o: Outfit = { jacket: coats[v % 6], pants: "#3b3f52", boots: "#4a3426", skin: SKINS[v % 4] };
  return v % 2 ? { ...o, hat: "bonnet", dress: ["#d9a441", "#c25a7a", "#5a8fc2"][v % 3] } : { ...o, hat: "tophat" };
};

export class Pen {
  g: CanvasRenderingContext2D;
  ol = 12;
  /** [angle, cx, cy] rotation about (cx, cy), optional post-translation [.., dx, dy] */
  rot: number[] | null = null;
  constructor(g: CanvasRenderingContext2D) { this.g = g; }
  P(x: number, y: number): P2 {
    if (!this.rot) return [x, y];
    const r = this.rot, a = r[0], cx = r[1], cy = r[2], dx = r.length > 3 ? r[3] : 0, dy = r.length > 4 ? r[4] : 0, c = Math.cos(a), s = Math.sin(a);
    return [cx + (x - cx) * c - (y - cy) * s + dx, cy + (x - cx) * s + (y - cy) * c + dy];
  }
  path(pts: P2[], close: boolean) {
    const g = this.g;
    g.beginPath();
    pts.forEach((p, i) => { const [x, y] = this.P(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    if (close) g.closePath();
  }
  /** filled shape with an ink outline; fill=null draws the outline only */
  poly(pts: P2[], fill: string | null, ol?: number) {
    const g = this.g, w = ol ?? this.ol;
    this.path(pts, true);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(); }
  }
  ell(cx: number, cy: number, rx: number, ry: number, fill: string | null, ol?: number, a0 = 0, a1 = 360, rot = 0) {
    this.poly(ellPts(cx, cy, rx, ry, a0, a1, rot), fill, ol);
  }
  /** thick round-capped limb with an ink rim (effects, rope) */
  line(pts: P2[], fill: string, w: number, ink = true) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    if (ink) { this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * this.ol * 0.9; g.stroke(); }
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  stroke(pts: P2[], w: number, fill = INK) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number, fill = INK) {
    const pts: P2[] = [];
    for (let i = 0; i <= 24; i++) pts.push([cx + rx * Math.cos(rad(a0 + ((a1 - a0) * i) / 24)), cy + ry * Math.sin(rad(a0 + ((a1 - a0) * i) / 24))]);
    this.stroke(pts, w, fill);
  }
  dot(cx: number, cy: number, r: number, fill = INK) {
    const [x, y] = this.P(cx, cy);
    this.g.beginPath(); this.g.arc(x, y, r, 0, Math.PI * 2); this.g.fillStyle = fill; this.g.fill();
  }
  /** draw with a closed shape as clip */
  clip(pts: P2[], fn: () => void) { const g = this.g; g.save(); this.path(pts, true); g.clip(); fn(); g.restore(); }
  /** flat fill + soft crescent on the side away from the light (light = canvas angle the light comes FROM).
   *  Radial ramp centred `shift` R toward the light: flat out to ~0.6 R on the far side, full shadow by ~0.8 R. */
  shadedFill(pts: P2[], base: string, shadow: string, light: number, R: number, shift = 0.45, r0 = 1.05, r1 = 1.25) {
    const g = this.g, n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const [gx, gy] = this.P(cx + Math.cos(light) * shift * R, cy + Math.sin(light) * shift * R);
    const gr = g.createRadialGradient(gx, gy, 0, gx, gy, r1 * R);
    gr.addColorStop(0, base); gr.addColorStop(r0 / r1, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** broad gradient across a shape along the light: lit edge = base, far edge = shadow (torsos, coats) */
  gradFill(pts: P2[], base: string, shadow: string, light: number, flat = 0.22) {
    const g = this.g, dx = Math.cos(light), dy = Math.sin(light), n = pts.length;
    let cx = 0, cy = 0, lo = Infinity, hi = -Infinity;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; const d = x * dx + y * dy; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    const dc = cx * dx + cy * dy;
    const [ax, ay] = this.P(cx + dx * (hi - dc), cy + dy * (hi - dc)), [bx, by] = this.P(cx + dx * (lo - dc), cy + dy * (lo - dc));
    const gr = g.createLinearGradient(ax, ay, bx, by);
    gr.addColorStop(0, base); gr.addColorStop(flat, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** thick-thin ink ring: w(θ) = w0 (1 + k cos(θ − thick)), θ from the contour centroid (canvas angles) */
  inkRing(pts: P2[], w0: number, thick: number, k = 0.45, col = INK) {
    const n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const out: P2[] = [], inn: P2[] = [];
    pts.forEach((q, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      let nx = b[1] - a[1], ny = a[0] - b[0]; // outward normal for clockwise-on-screen contours
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const h = 0.5 * w0 * (1 + k * Math.cos(Math.atan2(q[1] - cy, q[0] - cx) - thick));
      out.push([q[0] + nx * h, q[1] + ny * h]); inn.push([q[0] - nx * h, q[1] - ny * h]);
    });
    const g = this.g;
    const trace = (r: P2[]) => { r.forEach(([x0, y0], i) => { const [x, y] = this.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
    g.beginPath(); trace(out); trace(inn.reverse());
    g.fillStyle = col; g.fill("evenodd");
  }
  /** flat strap with a thin ink rim (cross belts, sash, rifle, handles) */
  band(pts: P2[], fill: string, w: number, rim: number, cap: CanvasLineCap = "butt") {
    const g = this.g; g.lineCap = cap; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * rim; g.stroke();
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
    g.lineCap = "round";
  }
}

const ellPts = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = 360, rot = 0, n = 48): P2[] => {
  const r = rad(rot), pts: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n), x = rx * Math.cos(a), y = ry * Math.sin(a);
    pts.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
  }
  return pts;
};

const rrect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 8): P2[] => {
  const pts: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]])
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return pts;
};

/** tapered stroke, thick end at a: brows, moustache halves */
const taper = (p: Pen, a: P2, b: P2, wa: number, wb: number, col = INK) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  p.poly([[a[0] + nx * wa / 2, a[1] + ny * wa / 2], [b[0] + nx * wb / 2, b[1] + ny * wb / 2],
    [b[0] - nx * wb / 2, b[1] - ny * wb / 2], [a[0] - nx * wa / 2, a[1] - ny * wa / 2]], col, 0);
  p.dot(a[0], a[1], wa / 2, col); p.dot(b[0], b[1], wb / 2, col);
};

// ---------------- contours ----------------
export type Blob = { a: number; b: number; nTop: number; nBot: number; egg: number; asym: number; rot: number; noise: number; seed: number };

/** superellipse "bean": separate crown / jaw exponents, egg taper (neg = narrower chin), one-side bulge, soft noise.
 *  Points run right -> down -> left -> up (clockwise on screen). */
export const blobPts = (cx: number, cy: number, B: Blob, n = 72): P2[] => {
  const ph = [rnd(B.seed, 11), rnd(B.seed, 12), rnd(B.seed, 13)].map((v) => v * Math.PI * 2);
  const pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (s < 0 ? B.nTop : B.nBot);
    let X = Math.sign(c) * Math.abs(c) ** e;
    const Y = Math.sign(s) * Math.abs(s) ** e;
    X *= (1 + B.egg * Y) * (1 + B.asym * Math.sign(X));
    const r = 1 + B.noise * (Math.cos(2 * t + ph[0]) + 0.7 * Math.cos(3 * t + ph[1]) + 0.5 * Math.cos(4 * t + ph[2]));
    const x = B.a * X * r, y = B.b * Y * r;
    pts.push([cx + x * Math.cos(B.rot) - y * Math.sin(B.rot), cy + x * Math.sin(B.rot) + y * Math.cos(B.rot)]);
  }
  return pts;
};

/** measured head: H/W 0.94, slightly pointed crown (1.75), fuller jaw (2.3), chin taper -0.12, 8 % bulge to the facing side */
export const headBlob = (seed: number, a = 118, facing = 0): Blob => ({
  a, b: a * (0.94 + 0.08 * (rnd(seed, 1) - 0.5)),
  nTop: 1.75 + 0.3 * (rnd(seed, 2) - 0.5), nBot: 2.3 + 0.3 * (rnd(seed, 3) - 0.5),
  egg: -0.12 + 0.06 * (rnd(seed, 4) - 0.5),
  asym: (0.06 + 0.04 * rnd(seed, 5)) * (facing || (rnd(seed, 6) < 0.5 ? -1 : 1)),
  rot: rad(8 * (rnd(seed, 7) - 0.5)), noise: 0.008, seed,
});

/** thickest outline direction: away from the light, pulled toward the ground (64 deg measured for upper-left light) */
export const thickAngle = (light: number) => Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));
const DEF_LIGHT = rad(-120);

// ---------------- faces ----------------
export type Expr = "neutral" | "stern" | "grin" | "laugh" | "whistle" | "nervous" | "shock" | "relief" | "relief_open" | "dazed"
  | "pained" | "smile" | "smile_closed" | "lick";
type EyeK = "dot" | "small" | "lid" | "slit" | "happy" | "dash" | "squeeze" | "shock" | "shockHalf" | "spiral";
type MouthK = "dash" | "frown" | "smirk" | "smile" | "smileWide" | "grin" | "laugh" | "o" | "O" | "wave" | "teeth" | "lick";
/** eyes [back, front], brows [inner, outer] offsets in u (+ = down), mouth kind */
const FACE: Record<Expr, { eye: [EyeK, EyeK]; brow: [number, number]; mouth: MouthK }> = {
  neutral: { eye: ["lid", "lid"], brow: [0, -1], mouth: "dash" },
  stern: { eye: ["lid", "lid"], brow: [3, -2], mouth: "frown" },
  grin: { eye: ["happy", "happy"], brow: [-3, -3], mouth: "grin" },
  laugh: { eye: ["squeeze", "squeeze"], brow: [-4, -4], mouth: "laugh" },
  whistle: { eye: ["dash", "dash"], brow: [-2, -4], mouth: "o" },
  nervous: { eye: ["small", "small"], brow: [-3, 2], mouth: "wave" },
  shock: { eye: ["shock", "shock"], brow: [-7, -6], mouth: "O" },
  relief: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "smileWide" },
  relief_open: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "grin" },
  dazed: { eye: ["spiral", "spiral"], brow: [-3, 2], mouth: "wave" },
  pained: { eye: ["squeeze", "lid"], brow: [-3, 2], mouth: "teeth" },
  smile: { eye: ["dot", "dot"], brow: [0, -1], mouth: "smirk" },
  smile_closed: { eye: ["happy", "happy"], brow: [0, -1], mouth: "smile" },
  lick: { eye: ["dot", "dot"], brow: [0, -1], mouth: "lick" },
};
const halfLid = (k: EyeK): EyeK => (k === "dot" || k === "small" ? "lid" : k === "lid" ? "slit" : k === "shock" ? "shockHalf" : k);
const eyeKind = (k: EyeK, lid: number): EyeK =>
  lid >= 1 && k !== "happy" && k !== "squeeze" && k !== "spiral" ? "dash" : lid > 0 ? halfLid(k) : k;
const lidOf = (b: boolean | number | undefined) => (b === true ? 1 : Number(b) || 0);

const eye = (p: Pen, kind: EyeK, x: number, ey: number, u: number, side: number, look: number, skin: string) => {
  const lx = x + look * 3 * u, lw = 3.8 * u;
  switch (kind) {
    case "dot": p.ell(lx, ey, 3.8 * u, 5.5 * u, INK, 0); break;
    case "small": p.ell(lx, ey, 3 * u, 4.4 * u, INK, 0); break;
    case "lid": p.ell(lx, ey - u, 7 * u, 6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey - u], [x + 9 * u, ey - u]], lw); break;
    case "slit": p.ell(lx, ey, 7 * u, 2.6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey], [x + 9 * u, ey]], lw); break;
    case "happy": p.arc(x, ey + 3 * u, 8 * u, 6 * u, 200, 340, lw); break;
    case "dash": p.stroke([[x - 8.5 * u, ey], [x + 8.5 * u, ey]], lw); break;
    case "squeeze": p.stroke([[x + 6 * u * side, ey - 5 * u], [x - 6 * u * side, ey], [x + 6 * u * side, ey + 5 * u]], lw); break;
    case "shock": case "shockHalf":
      p.ell(x, ey, 11 * u, 11 * u, WHITE, 2.6 * u); p.dot(lx - side * 1.5 * u, ey + 1.5 * u, 3 * u);
      if (kind === "shockHalf") { p.ell(x, ey, 11 * u, 11 * u, skin, 0, 180, 360); p.stroke([[x - 11 * u, ey], [x + 11 * u, ey]], 2.6 * u); }
      break;
    default: {
      const s: P2[] = [];
      for (let t = 1; t < 15; t++) s.push([x + Math.cos(t * 0.9) * t * 0.55 * u, ey + Math.sin(t * 0.9) * t * 0.55 * u]);
      p.stroke(s, 2.4 * u);
    }
  }
};

/** open "D" mouth with a white teeth band (+ tongue) */
const dmouth = (p: Pen, mx: number, y: number, rx: number, ry: number, u: number, tongue = false) => {
  p.ell(mx, y, rx, ry, MOUTH, 0, 0, 180);
  p.clip([[mx - rx, y], [mx + rx, y], [mx + rx, y + 3 * u], [mx - rx, y + 3 * u]], () => p.ell(mx, y, rx, ry, WHITE, 0, 0, 180));
  if (tongue) p.ell(mx + 2 * u, y + 0.62 * ry, 0.4 * rx, 0.28 * ry, TONGUE, 0);
  p.ell(mx, y, rx, ry, null, 3 * u, 0, 180);
};

const mouth = (p: Pen, kind: MouthK, mx: number, my: number, u: number, k = 1) => {
  const mw = 4 * u;
  switch (kind) {
    case "dash": p.stroke([[mx - 5.5 * u * k, my], [mx + 5.5 * u * k, my - 0.8 * u]], mw); break;
    case "frown": p.arc(mx, my + 3 * u, 6.5 * u * k, 3.5 * u, 200, 340, mw); break;
    case "smirk": p.arc(mx + u, my - 3 * u, 7 * u * k, 4 * u, 10, 150, mw); break;
    case "smile": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); break;
    case "smileWide": p.arc(mx, my - 4 * u, 11 * u * k, 6 * u, 15, 165, mw); break;
    case "grin": dmouth(p, mx, my - u, 12 * u * k, 8 * u, u); break;
    case "laugh": dmouth(p, mx, my, 16 * u * k, 11 * u, u, true); break;
    case "o": p.ell(mx + 4 * u, my, 3.5 * u, 4 * u, MOUTH, 2.8 * u); break;
    case "O": p.ell(mx, my + 2 * u, 9 * u * k, 11 * u, MOUTH, 3.2 * u); break;
    case "wave": { const s: P2[] = []; for (let i = 0; i <= 12; i++) s.push([mx - 9 * u * k + i * 1.5 * u * k, my + 1.5 * u * Math.sin(i * 1.3)]); p.stroke(s, 3 * u); break; }
    case "teeth":
      p.poly([[mx - 12 * u * k, my - 4 * u], [mx + 12 * u * k, my - 4 * u], [mx + 11 * u * k, my + 4 * u], [mx - 11 * u * k, my + 4 * u]], WHITE, 3 * u);
      for (const j of [-1, 0, 1]) p.stroke([[mx + j * 6 * u * k, my - 4 * u], [mx + j * 6 * u * k, my + 4 * u]], 1.5 * u);
      break;
    case "lick": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); p.ell(mx + 6 * u * k, my + 3 * u, 3.6 * u, 4.6 * u, TONGUE, 2.4 * u); break;
  }
};

/** face v2 (front / 3-4). u = 1 % of the head path width W. Eyes 26u apart on the centre line, brows 20u up, mouth 20u
 *  down, everything slid toward the facing side. No blush, no catchlights. */
const faceFront = (p: Pen, cx: number, cy: number, W: number, expr: Expr, facing: number, look: number, lid: number, brim: boolean,
  skin: string, moustache?: string, stout = false) => {
  const u = W / 100, F = FACE[expr], fx = cx + 7 * u * facing;
  const ex = (F.eye[0] === "shock" ? 12 : 13) * u, ey = cy;
  for (const side of [-1, 1]) {
    const x = fx + side * ex;
    const kind = eyeKind(F.eye[(facing ? side === facing : side > 0) ? 1 : 0], lid);
    eye(p, kind, x, ey, u, side, look, skin);
    const [dI, dO] = F.brow, by = ey - (brim ? 17 : 20) * u;
    if (kind === "shock" || kind === "shockHalf") p.arc(x, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
    else taper(p, [x - side * 8.5 * u, by + dI * u], [x + side * 8.5 * u, by + dO * u], 5 * u, 2.5 * u);
  }
  const mx = cx + 8 * u * facing, my = cy + 20 * u;
  mouth(p, F.mouth, mx, my, u);
  if (moustache) for (const s of [-1, 1])
    taper(p, [mx + s * 1.5 * u, cy + 12.5 * u], [mx + s * (stout ? 19 : 15) * u, cy + (stout ? 10.5 : 15) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 22 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

/** profile face (facing screen-right): one eye, brow, nose tick, mouth near the front edge; no skin bump nose, no ear */
const faceSide = (p: Pen, hx: number, hy: number, W: number, expr: Expr, lid: number, brim: boolean, skin: string, moustache?: string, stout = false) => {
  const u = W / 100, F = FACE[expr], ex = hx + 27 * u, ey = hy;
  const kind = eyeKind(F.eye[1], lid);
  eye(p, kind, ex, ey, u, 1, 0.6, skin);
  const by = ey - (brim ? 17 : 20) * u, [dI, dO] = F.brow;
  if (kind === "shock" || kind === "shockHalf") p.arc(ex, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
  else taper(p, [ex + 8 * u, by + dI * u], [ex - 7 * u, by - u + dO * u], 5 * u, 2.5 * u);
  p.stroke([[hx + 44 * u, hy + 4 * u], [hx + 47.5 * u, hy + 9 * u], [hx + 43 * u, hy + 10 * u]], 3 * u);
  mouth(p, F.mouth, hx + 33 * u, hy + 21 * u, u, 0.62);
  if (moustache) taper(p, [hx + 41 * u, hy + 13.5 * u], [hx + 25 * u, hy + (stout ? 11.5 : 16) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(hx - 30 * u, hy - 24 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

// ---------------- hats ----------------
const BONNET = "#e9cf8f", BONNET_BRIM = "#d6b46a";
/** parts of a hat that sit behind the head (bonnet) */
const hatBehind = (p: Pen, o: Outfit, H: Blob, cx: number, hc: number, light: number, thick: number, ow: number, side: boolean) => {
  if (o.hijab) { // hijab: gumpalan di belakang kepala menjuntai ke dada (wajah bean tetap di depan)
    const HH = 2 * H.b;
    const bb = blobPts(cx, hc + 0.34 * HH, { ...H, a: H.a * 1.22, b: H.b * 1.42, asym: 0, egg: 0.22, seed: H.seed + 5 });
    p.shadedFill(bb, o.hijab, mul(o.hijab, SH_CLOTH), light, H.a * 1.22);
    p.inkRing(bb, ow * 0.9, thick);
    return;
  }
  if (o.hat !== "bonnet") return;
  const bb = blobPts(cx - (side ? 12 : 0) * (H.a / 50), hc - 0.07 * 2 * H.b, { ...H, a: H.a * 1.17, b: H.b * 1.13, asym: 0, egg: 0.04, seed: H.seed + 3 });
  p.shadedFill(bb, BONNET, mul(BONNET, SH_CLOTH), light, H.a * 1.17);
  p.inkRing(bb, ow * 0.85, thick);
};

const hatOn = (p: Pen, o: Outfit, hp: P2[], H: Blob, cx: number, hc: number, light: number, seed: number, facing: number, side: boolean) => {
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, crown = hc - H.b, ow = 0.85 * 5 * u;
  const a = H.rot + rad(4 * (rnd(seed, 20) - 0.5)); // tilt with the head, +-2 deg extra
  const R = (pts: P2[]) => rotPts(pts, a, cx, hc);
  const sag = (yb: number, wb: number): P2[] => {
    const base: P2[] = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; base.push([cx + wb * (2 * t - 1), yb + 3 * u * (1 - (2 * t - 1) ** 2)]); }
    return base;
  };
  if (o.hat === "shako" || o.hat === "shako_tall") {
    const tall = o.hat === "shako_tall", yb = crown + 0.25 * HH, ht = (tall ? 0.66 : 0.56) * HH, wb = 46 * u, wt = 52 * u;
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, "#3a3d47", "#24262d", light, wt, 0.4);
    if (tall) p.clip(body, () => p.band(R([[cx - wt - 5 * u, yb - ht + 0.07 * HH], [cx + wt + 5 * u, yb - ht + 0.07 * HH]]), "#e8c45a", 0.06 * HH, 1.5 * u));
    p.poly(body, null, ow);
    const deg = (a * 180) / Math.PI;
    if (side) {
      p.poly(R([[cx + 36 * u, yb - 1 * u], [cx + 60 * u, yb + 8 * u], [cx + 34 * u, yb + 6 * u]]), "#16171b", 2.5 * u);
      const [tx, ty] = R([[cx + 24 * u, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
    } else {
      const [px, py] = R([[cx + 3 * u * facing, yb + 3 * u]])[0];
      p.ell(px, py, 34 * u, 0.045 * HH, "#16171b", 2.5 * u, 0, 180, deg); // peak
      const [bx, by] = R([[cx, yb - 0.45 * ht]])[0];
      p.ell(bx, by, 7 * u, 6 * u, tall ? "#e8c45a" : "#c9ccd2", 2 * u, 0, 360, deg); // badge plate
      p.arc(bx, by, 3.5 * u, 2.8 * u, 200, 500, 1.6 * u);
      const [tx, ty] = R([[cx, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u); // green tuft
    }
  } else if (o.hat === "ikat" && !o.hijab) { // ikat kepala MERAH Aboru: rambut di atas + band merah di dahi + simpul ekor samping
    const hairCol = o.hair ?? "#1e140e", bandCol = o.cap ?? "#c92f2f";
    const cut = crown + 0.2 * HH;
    const arc = hp.filter(([, y]) => y < cut).map(([x, y]) => [cx + (x - cx) * 1.03, hc + (y - hc) * 1.03] as P2);
    if (arc.length >= 3) { p.shadedFill(arc, hairCol, mul(hairCol, SH_FELT), light, H.a, 0.35); p.poly(arc, null, ow); }
    const yT = crown + 0.16 * HH, yB = crown + 0.31 * HH, wb = 48 * u;
    const bandPts = R([...sag(yT, wb), ...sag(yB, wb).reverse()]);
    p.shadedFill(bandPts, bandCol, mul(bandCol, SH_FELT), light, wb, 0.35);
    p.poly(bandPts, null, ow);
    const ks = side ? -1 : (facing || 1); // simpul di belakang (profil) / sisi hadap (depan)
    p.poly(R([[cx + ks * 44 * u, yT + 2 * u], [cx + ks * 58 * u, yB + 4 * u], [cx + ks * 50 * u, yB + 22 * u], [cx + ks * 42 * u, yB + 8 * u]]), shade(bandCol, 0.82), ow * 0.8);
  } else if ((o.hat === "cap" || o.hat === "hair") && !o.hijab) {
    const cut = crown + (o.hat === "cap" ? 0.3 : 0.42) * HH;
    const keep = (x: number, y: number) => y < cut || (side && o.hat === "hair" && x < cx - 6 * u && y < hc + 0.42 * H.b);
    // start the arc at the first kept point after a dropped one, so the kept run is contiguous and the cut closes it
    const n = hp.length, startIdx = Math.max(0, hp.findIndex(([x, y], i) => keep(x, y) && !keep(hp[(i + n - 1) % n][0], hp[(i + n - 1) % n][1])));
    const arc = [...hp.slice(startIdx), ...hp.slice(0, startIdx)].filter(([x, y]) => keep(x, y))
      .map(([x, y]) => [cx + (x - cx) * 1.03, hc + (y - hc) * 1.03] as P2);
    if (arc.length < 3) return;
    if (o.hat === "hair") { // scalloped lower edge
      const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
      for (let i = 1; i < 6; i++) arc.push([x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6 + (i % 2 ? 4 * u : 0)]);
    }
    const col = o.hat === "cap" ? o.cap! : o.hair!;
    p.shadedFill(arc, col, mul(col, SH_FELT), light, H.a, 0.35);
    p.poly(arc, null, ow);
    if (o.hat === "hair") {
      const s = side ? -1 : facing || 1;
      p.stroke([[cx + s * 10 * u, cut - 30 * u], [cx + s * 2 * u, cut - 12 * u]], 1.2 * u);
    }
    if (o.hat === "cap") {
      const deg = (a * 180) / Math.PI;
      if (side) p.poly(R([[cx + 40 * u, cut - 2 * u], [cx + 74 * u, cut + 4 * u], [cx + 40 * u, cut + 6 * u]]), shade(col, 0.8), ow);
      else {
        const s = facing || (rnd(seed, 21) < 0.5 ? -1 : 1), [px, py] = R([[cx + s * 4 * u, cut + 1.5 * u]])[0];
        p.ell(px, py, 32 * u, 0.06 * HH, shade(col, 0.8), ow, 0, 180, deg);
      }
    }
  } else if (o.hat === "tophat") {
    const yb = crown + 0.22 * HH, ht = 0.8 * HH, wb = 0.31 * W, wt = 0.33 * W, col = "#2e2a36";
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, wt, 0.4);
    p.clip(body, () => p.band(R([[cx - wt - 4 * u, yb - 0.13 * HH], [cx + wt + 4 * u, yb - 0.13 * HH]]), shade(o.jacket, 0.9), 0.14 * HH, 0.8 * u));
    p.poly(body, null, ow);
    const [bx, by] = R([[cx, yb + 1 * u]])[0];
    p.ell(bx, by, 0.45 * W, 0.05 * HH, "#1d1b22", ow, 0, 360, (a * 180) / Math.PI);
  } else if (o.hat === "peci") { // peci hitam warga: trapesium rendah mengikuti mahkota
    const yb = crown + 0.3 * HH, ht = 0.34 * HH, wb = 47 * u, wt = 43 * u;
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, "#2e2a33", "#1c1a21", light, wt, 0.4);
    p.poly(body, null, ow);
  } else if (o.hijab) { // hijab utuh: tutup mahkota+sisi wajah, juntai ke bahu/dada (bukan cincin kerah)
    const col = o.hijab;
    const drape: P2[] = [];
    for (let i = 0; i <= 16; i++) { const a = Math.PI * (0.98 - i / 16 * 1.96);
      drape.push([cx + Math.cos(a) * H.a * 1.14, hc - Math.sin(a) * H.b * 1.1 + 0.1 * HH]); }
    drape.push([cx + H.a * 1.18, hc + 1.05 * HH], [cx + H.a * 0.55, hc + 1.22 * HH],
      [cx, hc + 1.3 * HH], [cx - H.a * 0.55, hc + 1.22 * HH], [cx - H.a * 1.18, hc + 1.05 * HH]);
    // lubang wajah: gambar drape lalu wajah bean di atasnya tidak bisa
    // (wajah sudah digambar) — jadi drape hanya mahkota + dua panel sisi
    const crownPts: P2[] = [];
    for (let i = 0; i <= 14; i++) { const a = Math.PI * (1.02 - i / 14 * 1.04);
      crownPts.push([cx + Math.cos(a) * H.a * 1.12, hc - Math.sin(a) * H.b * 1.12]); }
    for (let i = 14; i >= 0; i--) { const a = Math.PI * (1.02 - i / 14 * 1.04);
      crownPts.push([cx + Math.cos(a) * H.a * 0.94, hc - Math.sin(a) * H.b * 0.94 + 4 * u]); }
    p.shadedFill(crownPts, col, mul(col, SH_CLOTH), light, H.a * 1.12);
    p.poly(crownPts, null, ow * 0.8);
    for (const sgn of [-1, 1]) { // panel sisi pipi turun ke bahu
      const panel: P2[] = [[cx + sgn * H.a * 0.92, hc - 0.25 * HH], [cx + sgn * H.a * 1.16, hc + 0.1 * HH],
        [cx + sgn * H.a * 1.2, hc + 1.02 * HH], [cx + sgn * H.a * 0.62, hc + 1.18 * HH],
        [cx + sgn * H.a * 0.78, hc + 0.45 * HH]];
      p.shadedFill(panel, col, mul(col, SH_CLOTH), light, H.a);
      p.poly(panel, null, ow * 0.7);
    }
    void drape;
  } else if (o.hat === "bonnet") {
    const [bx, by] = R([[cx + (side ? 6 * u : 0), crown + 0.16 * HH]])[0];
    p.arc(bx, by, 0.5 * W, 0.2 * HH, 200, 340, 7 * u, BONNET_BRIM);
    p.arc(bx, by, 0.5 * W + 3.5 * u, 0.2 * HH + 3.5 * u, 200, 340, 1.2 * u);
    const cy = hc + H.b * 0.98;
    p.stroke([[cx - 14 * u, cy - 4 * u], [cx, cy + 2 * u], [cx + 14 * u, cy - 4 * u]], 2 * u, BONNET_BRIM);
  }
};

// ---------------- bodies ----------------
export type Arms = [P2[], P2[]];
/** held prop; for the hammer the number is the strike 0 (raised) .. 1 (struck) */
export type Prop = null | "icecream" | "shako" | ["hammer", number] | "senter" | ["ember", number] | "kaca" | "meter" | "antena" | "clipboard" | "sampel" | "tunjuk" | "dorong" | "siram" | "serah" | "botol" | "jeriken" | "galon" | "doa" | "kunci" | "pegang" | "ulur" | "jangkau" | "kepala" | ["cangkul", number]
  // Ep.31 v2: prop DIBAWA digambar di kartu tokoh, nempel genggaman
  // (fx dunia terpisah terbaca melayang — koreksi user 20 Des 2026).
  | ["sapu", number] | "sapubawa" | "nampan" | ["tifa", number]
  | ["sikat", number] | ["sikatatas", number] | ["kerok", number]
  | "koperansel" | "kepalaransel" | "sampah" | "embermerah" | "emberhijau"
  // Ep.32 sampah jadi emas: prop dibawa nempel genggaman
  | ["karung", number] | "bukutab" | "batangan" | ["pilah", number] | "kaleng" | "kardus" | ["tulis", number]
  // Ep.33: parang membabat, k=0 terangkat .. 1 menebas kena rumput di kanan-bawah
  | ["parang", number]
  // Ep.34: magnet diseret kawat nempel genggaman kanan, menyisir aspal
  // di kanan-bawah kartu; phase=ayunan sapuan, count=paku nempel (0..14).
  // magnetkecil = magnet kulkas, magnet = magnet besar Kopaja.
  | ["magnet", number, number] | ["magnetkecil", number, number]
  // Ep.35 Perang Topat: ketupat di genggaman, lempar, anyam, tebar
  | ["lempar", number] | ["anyam", number] | ["tebar", number] | "ketupatpegang"
  // Ep.36 Lubuk Larangan: jala di genggaman (k=angkat siap lempar),
  // ikan besar dua tangan, amplop gaji, buku ngaji, makan, piring ikan
  | ["jala", number] | "ikanpegang" | "amplop" | "buku" | ["makan", number] | "piringikan"
  // Ep.37 Hela Rotan: tarik tali dua tangan ke samping (k=heave),
  // pikul bundel rotan di bahu, kapata tangan terangkat, piagam MURI
  | ["tarik", number] | "pikulrotan" | ["kapata", number] | "piagam" | "salaman";

const BUILD: Record<Build, { a: number; torso: number; legs: number; tw: number }> = {
  adult: { a: 108, torso: 1.05, legs: 1.22, tw: 1.22 },
  stout: { a: 108, torso: 1.08, legs: 1.15, tw: 1.38 },
  kid: { a: 104, torso: 0.82, legs: 0.92, tw: 1.05 },
};

export type FrontOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stroll" | "stand" | "sit" | "fall"; look?: number; blink?: boolean | number; lift?: number;
  prop?: Prop; tilt?: number; headTilt?: number; wave?: number;
  /** canvas angle the key light comes FROM (painted crescent + thick outline side) */
  light?: number; facing?: -1 | 0 | 1; seed?: number;
};

const footStroke = (p: Pen, a: P2, b: P2, w: number, col: string) => {
  if (col !== INK) p.stroke([a, b], w + 3, INK);
  p.stroke([a, b], w, col);
};

export const bodyFront = (p: Pen, o: Outfit, opts: FrontOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", look = 0, blink = false, lift = 60, prop = null, tilt = 0, headTilt = 0, wave,
    light = DEF_LIGHT, facing = 0, seed = 1 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
  const H = headBlob(seed, Bd.a, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  const tall = (1 + Bd.torso + Bd.legs) * HH, sole = 975;
  // body bob 5 % (march) / 3 % (stroll) of the height, lowest at contact (phase 0 and 0.5)
  const bob = mode === "march" ? 0.025 * tall * Math.cos(2 * two * phase) : mode === "stroll" ? 0.015 * tall * Math.cos(2 * two * phase) : 0;
  const torsoBot = mode === "sit" ? sole - 0.2 * HH : sole - Bd.legs * HH + bob;
  const chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 5 * u;
  const legCol = mix(o.pants, INK, 0.18), armCol = mix(o.jacket, INK, 0.12), footCol = o.boots;
  const legW = 30 * u, footW = 16 * u;
  // ---- legs + feet (not rotated) ----
  p.rot = null;
  if (mode === "sit") {
    for (const side of [-1, 1]) {
      const h: P2 = [300 + side * 15 * u, hipY], k: P2 = [300 + side * 36 * u, hipY + 0.2 * HH], f: P2 = [300 + side * 44 * u, sole - 8 * u];
      p.stroke(curve(h, k, f), legW, legCol);
      footStroke(p, [f[0] - side * 2 * u, f[1]], [f[0] + side * 12 * u, f[1] - 5 * u], footW, footCol);
    }
  } else if (mode === "fall") {
    const legs: [P2, P2, P2][] = [
      [[300 - 15 * u, hipY], [300 - 46 * u, hipY + 0.5 * HH], [300 - 70 * u, hipY + 0.72 * HH]],
      [[300 + 15 * u, hipY], [300 + 50 * u, hipY + 0.45 * HH], [300 + 76 * u, hipY + 0.22 * HH]],
    ];
    legs.forEach(([h, k, f], i) => {
      p.stroke(curve(h, k, f), legW, legCol);
      footStroke(p, f, [f[0] + (i ? 14 : -14) * u, f[1] + (i ? -6 : 4) * u], footW, footCol);
    });
  } else if (o.dress) {
    for (const side of [-1, 1]) {
      const fx = 300 + side * 12 * u, fy = sole - 4 * u;
      p.stroke([[fx, sole - 0.4 * HH], [fx + side * u, fy]], legW, legCol);
      footStroke(p, [fx - side * 3 * u, fy], [fx + side * 12 * u, fy + u], footW, footCol);
    }
  } else {
    const L = mode === "march" ? lift * 1.25 : mode === "stroll" ? lift * 0.55 : 0;
    for (const [side, ph] of [[-1, 0], [1, 0.5]] as const) {
      const up = Math.max(0, Math.sin(two * (phase + ph))) * L;
      const hx = 300 + side * 15 * u, fx = 300 + side * 22 * u, fy = sole - 4 * u - up;
      const k: P2 = [(hx + fx) / 2 + side * (1.5 * u + up * 0.16), (hipY + fy) / 2 - up * 0.08];
      p.stroke(curve([hx, hipY], k, [fx, fy]), legW, legCol);
      footStroke(p, [fx - side * 3 * u, fy], [fx + side * 13 * u, fy + 0.5 * u], footW, footCol);
    }
  }
  // ---- upper body: rotates about the hips (tilt + a small weight-shift sway on every step) ----
  const sway = mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase) : 0;
  const A = tilt + sway;
  p.rot = A ? [rad(A), 300, hipY] : null;
  const dress = !!o.dress && mode !== "sit" && mode !== "fall";
  const T: Blob = { a: ((Bd.tw / 2) * W) / 1.06, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: o.build === "stout" ? 0.17 : 0.12,
    asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const sh = (side: number): P2 => [tcx + side * 0.85 * T.a, chin + 0.12 * HH];
  const hang = (side: number, fwd: number): [P2, P2, P2] => {
    const S = sh(side), ex = tcx + side * (1.12 * T.a + 4 * u);
    const hx = ex + side * 3 * u - side * 6 * u * Math.max(0, fwd) + side * 4 * u * Math.max(0, -fwd);
    return [S, [ex, S[1] + 0.48 * HH], [hx, chin + 1.04 * HH - Math.abs(fwd) * 9 * u]];
  };
  const sw = mode === "march" || mode === "stroll" ? Math.sin(two * phase) : 0;
  // rifle at the order: butt by the right hip, held by the hanging right hand, muzzle past the crown
  const R0: P2 = [300 + 47 * u, torsoBot + 0.12 * HH], R1: P2 = [300 + 64 * u, crown - 0.32 * HH];
  const rifle = !!o.rifle && (mode === "march" || mode === "stand" || mode === "stroll");
  type Arm = { pts: [P2, P2, P2]; front: boolean };
  const arms: Arm[] = [];
  // CANGKUL dua tangan (port geometri Ep28 v3): bilah BENAR sampai tanah
  // di depan saat k=1, terangkat overhead saat k=0, dan SELURUH prop
  // terkunci di dalam kartu 600x1000 di semua fase (tidak kepotong).
  const hoeK = Array.isArray(prop) && prop[0] === "cangkul" ? clamp(prop[1], 0, 1) : null;
  const hoe = hoeK === null ? null : (() => {
    const th = rad(-112 + 162 * hoeK);
    const dir: P2 = [Math.cos(th), Math.sin(th)];
    const up: P2 = lerp2([tcx + 0.15 * T.a, chin + 0.3 * HH], [tcx + 0.4 * T.a, chin + 1.45 * HH], hoeK);
    const L = 1.0 * HH;
    const tip: P2 = [up[0] + dir[0] * L, up[1] + dir[1] * L];
    const low: P2 = [up[0] + dir[0] * L * 0.42, up[1] + dir[1] * L * 0.42];
    const butt: P2 = [up[0] - dir[0] * 0.16 * HH, up[1] - dir[1] * 0.16 * HH];
    return { dir, up, low, tip, butt };
  })();
  // ---- geometri prop dibawa Ep.31 v2 (tangan = titik di prop) ----
  const sapuK = Array.isArray(prop) && prop[0] === "sapu" ? prop[1] : null;
  const sapu = sapuK === null ? null : (() => {
    const swy = Math.sin(sapuK * two) * 13 * u;
    const head: P2 = [tcx + 54 * u + swy, sole - 13 * u];
    const top: P2 = [tcx + 6 * u + swy * 0.35, chin + 0.58 * HH];
    return { head, top, h1: lerp2(top, head, 0.3), h2: lerp2(top, head, 0.58) };
  })();
  const tifaK = Array.isArray(prop) && prop[0] === "tifa" ? prop[1] : null;
  const scrubK = Array.isArray(prop) && (prop[0] === "sikat" || prop[0] === "kerok" || prop[0] === "sikatatas") ? prop[1] : null;
  const scrub = scrubK === null ? null : {
    dx: Math.sin(scrubK * two) * 7 * u, dy: Math.cos(scrubK * two) * 5 * u,
  };
  if (mode === "sit") {
    for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.1 * T.a + 6 * u), sh(side)[1] + 0.4 * HH], [tcx + side * (1.2 * T.a + 10 * u), torsoBot + 0.04 * HH]], front: false });
    if (Array.isArray(prop) && prop[0] === "makan") { // duduk makan patita: tangan kanan piring di meja -> mulut bergilir
      const ph2 = ((prop[1] % 1) + 1) % 1, up2 = ph2 < 0.5 ? ph2 * 2 : 2 - ph2 * 2;
      arms[1] = { pts: [sh(1), [tcx + 1.08 * T.a + 5 * u, sh(1)[1] + 0.42 * HH], [tcx + (0.74 - up2 * 0.42) * T.a, torsoBot + 0.02 * HH - up2 * 0.98 * HH]], front: true }; // tangan sampai dagu/mulut
    }
    else if (prop === "jangkau" || prop === "ulur") // tangan kanan menjangkau hidangan di tikar depan
      arms[1] = { pts: [sh(1), [tcx + 1.08 * T.a + 5 * u, sh(1)[1] + 0.42 * HH], [tcx + 0.72 * T.a, torsoBot + 0.1 * HH]], front: true };
    else if (prop === "doa") {
      arms[0] = { pts: [sh(-1), [tcx - 1.05 * T.a - 3 * u, sh(-1)[1] + 0.44 * HH], [tcx - 0.06 * T.a, chin + 0.66 * HH]], front: true };
      arms[1] = { pts: [sh(1), [tcx + 1.05 * T.a + 3 * u, sh(1)[1] + 0.44 * HH], [tcx + 0.06 * T.a, chin + 0.66 * HH]], front: true };
    }
  }
  else if (mode === "fall") for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.15 * T.a + 12 * u), sh(side)[1] - 0.25 * HH], [tcx + side * (1.3 * T.a + 24 * u), sh(side)[1] - 0.68 * HH]], front: false });
  else {
    arms.push({ pts: prop === "shako" ? hang(-1, 0) : hang(-1, -sw), front: false });
    if (rifle) {
      const G = lerp2(R0, R1, 0.1);
      arms.push({ pts: [sh(1), [tcx + 1.12 * T.a + 5 * u, sh(1)[1] + 0.45 * HH], G], front: false });
    } else if (wave !== undefined) {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.1 * T.a + 10 * u + 3 * u * wave, S[1] - 0.22 * HH], [tcx + 1.18 * T.a + 16 * u + 12 * u * wave, S[1] - 0.6 * HH]], front: false });
    } else if (prop === "icecream") {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.05 * T.a + 4 * u, S[1] + 0.45 * HH], [tcx + 0.5 * T.a, S[1] + 0.4 * HH]], front: true });
    } else if (prop === "senter") { // tangan kanan maju ke bawah, menyorot api di depan
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.15 * T.a + 8 * u, S[1] + 0.42 * HH], [tcx + 1.25 * T.a + 16 * u, S[1] + 0.62 * HH]], front: true });
    } else if (prop === "kaca") { // tangan kanan maju-rendah: lensa tepat di atas nampan residu (offset lensa +0,34 m, y 1,09 m)
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.12 * T.a + 6 * u, S[1] + 0.44 * HH], [tcx + 0.95 * T.a, S[1] + 0.42 * HH]], front: true });
    } else if (prop === "meter" || prop === "antena") { // tangan kanan maju ke bawah: ujung alat mengarah ke titik yang diukur
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.12 * T.a + 7 * u, S[1] + 0.44 * HH], [tcx + 1.22 * T.a + 14 * u, S[1] + 0.66 * HH]], front: true });
    } else if (prop === "salaman") { // salaman antar kubu: lengan kanan turun-maju, telapak di ujung (offset ~214u, tangan bertemu persis bila pusat aktor +-0,46m)
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.18 * T.a + 6 * u, S[1] + 0.34 * HH], [tcx + 1.55 * T.a + 10 * u, S[1] + 0.52 * HH]], front: true });
    } else if (prop === "tunjuk" || prop === "serah" || prop === "ulur") { // lengan kanan lurus ke subjek/penerima (sejajar bahu)
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.35 * T.a + 10 * u, S[1] + 0.1 * HH], [tcx + 1.85 * T.a + 20 * u, S[1] + 0.16 * HH]], front: true });
    } else if (prop === "clipboard" || prop === "sampel") { // dua tangan memegang di depan dada/perut
      arms[0] = { pts: [sh(-1), [tcx - 1.05 * T.a - 3 * u, sh(-1)[1] + 0.46 * HH], [tcx - 0.38 * T.a, chin + 0.82 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.05 * T.a + 3 * u, sh(1)[1] + 0.46 * HH], [tcx + 0.38 * T.a, chin + 0.82 * HH]], front: true });
    } else if (prop === "dorong") { // dua tangan maju ke bawah memegang gagang georadar
      arms[0] = { pts: [sh(-1), [tcx - 0.95 * T.a, sh(-1)[1] + 0.4 * HH], [tcx + 0.55 * T.a, chin + 0.95 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.05 * T.a + 4 * u, sh(1)[1] + 0.42 * HH], [tcx + 0.85 * T.a, chin + 0.98 * HH]], front: true });
    } else if (prop === "botol" || prop === "jeriken" || prop === "kunci") { // tangan kanan turun memegang wadah/alat di samping
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.18 * T.a + 8 * u, S[1] + 0.48 * HH], [tcx + 1.28 * T.a + 14 * u, S[1] + 0.78 * HH]], front: true });
    } else if (prop === "galon" || prop === "pegang") { // dua tangan memegang benda fx di depan perut (pegang: tanpa benda bawaan)
      arms[0] = { pts: [sh(-1), [tcx - 1.12 * T.a - 4 * u, sh(-1)[1] + 0.5 * HH], [tcx - 0.5 * T.a, chin + 0.98 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.12 * T.a + 4 * u, sh(1)[1] + 0.5 * HH], [tcx + 0.5 * T.a, chin + 0.98 * HH]], front: true });
    } else if (prop === "jangkau") { // tangan kanan menjangkau ke bawah-depan (tanam/petik), tanpa benda bawaan
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.12 * T.a + 6 * u, S[1] + 0.5 * HH], [tcx + 1.02 * T.a + 10 * u, chin + 0.98 * HH]], front: true });
    } else if (prop === "kepala") { // satu tangan di kepala (heran)
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.35 * T.a + 12 * u, S[1] - 0.18 * HH], [tcx + 0.82 * T.a, crown + 0.3 * HH]], front: true });
    } else if (prop === "doa") { // dua telapak bertemu di depan dada
      arms[0] = { pts: [sh(-1), [tcx - 1.05 * T.a - 3 * u, sh(-1)[1] + 0.44 * HH], [tcx - 0.06 * T.a, chin + 0.66 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.05 * T.a + 3 * u, sh(1)[1] + 0.44 * HH], [tcx + 0.06 * T.a, chin + 0.66 * HH]], front: true });
    } else if (prop === "siram") { // tangan kanan memegang gembor menyiram ke depan-bawah
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.15 * T.a + 8 * u, S[1] + 0.42 * HH], [tcx + 1.3 * T.a + 16 * u, S[1] + 0.6 * HH]], front: true });
    } else if (sapu) { // dua tangan di gagang sapu, lidi menyentuh tanah
      arms[0] = { pts: [sh(-1), [tcx - 1.05 * T.a, sh(-1)[1] + 0.42 * HH], sapu.h1], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.12 * T.a + 5 * u, sh(1)[1] + 0.46 * HH], sapu.h2], front: true });
    } else if (prop === "sapubawa") { // sapu dibawa tegak, gagang di genggaman kanan
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.18 * T.a + 8 * u, S[1] + 0.48 * HH], [tcx + 1.32 * T.a + 12 * u, chin + 1.02 * HH]], front: true });
    } else if (prop === "nampan") { // dua tangan di bawah tepi nampan depan dada
      arms[0] = { pts: [sh(-1), [tcx - 1.15 * T.a - 4 * u, sh(-1)[1] + 0.5 * HH], [tcx - 34 * u, chin + 0.94 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.15 * T.a + 4 * u, sh(1)[1] + 0.5 * HH], [tcx + 34 * u, chin + 0.94 * HH]], front: true });
    } else if (tifaK !== null) { // dua tangan memukul kulit tifa bergantian
      const liftL = Math.max(0, Math.sin(tifaK * two)) * 11 * u, liftR = Math.max(0, -Math.sin(tifaK * two)) * 11 * u;
      arms[0] = { pts: [sh(-1), [tcx - 1.12 * T.a - 4 * u, sh(-1)[1] + 0.44 * HH], [tcx - 17 * u, chin + 1.0 * HH - liftL]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.12 * T.a + 4 * u, sh(1)[1] + 0.44 * HH], [tcx + 17 * u, chin + 1.0 * HH - liftR]], front: true });
    } else if (Array.isArray(prop) && prop[0] === "sikatatas") { // tangan kanan terangkat menggosok jendela/dinding atas
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.25 * T.a + 10 * u, S[1] - 0.05 * HH], [tcx + 1.05 * T.a + (scrub?.dx ?? 0), chin + 0.02 * HH + (scrub?.dy ?? 0)]], front: true });
    } else if (Array.isArray(prop) && (prop[0] === "sikat" || prop[0] === "kerok")) { // tangan kanan menggosok/mengerok di depan-bawah
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.14 * T.a + 7 * u, S[1] + 0.5 * HH], [tcx + 1.08 * T.a + 8 * u + (scrub?.dx ?? 0), chin + 1.02 * HH + (scrub?.dy ?? 0)]], front: true });
    } else if (prop === "koperansel") { // tangan kanan menggenggam gagang teleskopik koper di samping
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.18 * T.a + 8 * u, S[1] + 0.48 * HH], [tcx + 1.3 * T.a + 12 * u, chin + 1.04 * HH]], front: true });
    } else if (prop === "kepalaransel") { // satu tangan di kepala heran, ransel tetap di punggung
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.35 * T.a + 12 * u, S[1] - 0.18 * HH], [tcx + 0.82 * T.a, crown + 0.3 * HH]], front: true });
    } else if (prop === "sampah") { // dua tangan mengangkat kantong sampah di depan
      arms[0] = { pts: [sh(-1), [tcx - 1.12 * T.a - 4 * u, sh(-1)[1] + 0.5 * HH], [tcx - 13 * u, chin + 0.92 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.12 * T.a + 4 * u, sh(1)[1] + 0.5 * HH], [tcx + 13 * u, chin + 0.92 * HH]], front: true });
    } else if (prop === "embermerah" || prop === "emberhijau") { // ember dibawa dua tangan di depan perut
      arms[0] = { pts: [sh(-1), [tcx - 1.1 * T.a - 4 * u, sh(-1)[1] + 0.5 * HH], [tcx - 30 * u, chin + 1.02 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.1 * T.a + 4 * u, sh(1)[1] + 0.5 * HH], [tcx + 30 * u, chin + 1.02 * HH]], front: true });
    } else if (Array.isArray(prop) && prop[0] === "ember") { // dua tangan memegang ember di depan perut; k=tuang
      const k = clamp(prop[1], 0, 1), lift = -k * 0.22 * HH, swayX = k * 14 * u;
      arms[0] = { pts: [sh(-1), [tcx - 1.1 * T.a - 4 * u, sh(-1)[1] + 0.5 * HH], [tcx - 30 * u + swayX, chin + 1.02 * HH + lift]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.1 * T.a + 4 * u, sh(1)[1] + 0.5 * HH], [tcx + 30 * u + swayX, chin + 1.02 * HH + lift]], front: true });
    } else if (Array.isArray(prop) && prop[0] === "karung") { // karung GEMBUNG miring di SAMPING badan (v2 anti-apron):
      // tangan kanan menggenggam leher karung yg terikat, tangan kiri menyangga perut karung dari bawah-samping; k=angkat
      const k = clamp(prop[1], 0, 1), lift = -k * 0.26 * HH;
      arms[0] = { pts: [sh(-1), [tcx - 1.05 * T.a - 2 * u, sh(-1)[1] + 0.52 * HH], [tcx + 24 * u, chin + 1.42 * HH + lift]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.18 * T.a + 6 * u, sh(1)[1] + 0.42 * HH], [tcx + 58 * u, chin + 0.92 * HH + lift]], front: true });
    } else if (prop === "bukutab" || prop === "kardus") { // dua tangan di TEPI buku/kardus depan dada
      arms[0] = { pts: [sh(-1), [tcx - 1.1 * T.a - 4 * u, sh(-1)[1] + 0.48 * HH], [tcx - 40 * u, chin + 0.98 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.1 * T.a + 4 * u, sh(1)[1] + 0.48 * HH], [tcx + 40 * u, chin + 0.98 * HH]], front: true });
    } else if (prop === "batangan") { // tangan kanan menengadah jauh dari badan, batangan BESAR di telapak
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.12 * T.a + 5 * u, S[1] + 0.5 * HH], [tcx + 0.95 * T.a, S[1] + 0.44 * HH]], front: true });
    } else if (Array.isArray(prop) && prop[0] === "pilah") { // tangan kanan turun-naik memasukkan botol ke wadah; k=phase
      const k = prop[1], dy = Math.sin(k * two) * 0.16 * HH, dx = Math.cos(k * two) * 10 * u;
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.14 * T.a + 6 * u, S[1] + 0.5 * HH], [tcx + 1.06 * T.a + 8 * u + dx, chin + 1.0 * HH + dy]], front: true });
    } else if (prop === "kaleng") { // tangan kanan memegang kaleng di samping
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.16 * T.a + 8 * u, S[1] + 0.48 * HH], [tcx + 1.26 * T.a + 13 * u, S[1] + 0.74 * HH]], front: true });
    } else if (Array.isArray(prop) && prop[0] === "tulis") { // tangan kanan MENJANGKAU buku di meja, pulpen menyentuh halaman; k=phase coret
      const k = prop[1], dx = Math.sin(k * two) * 7 * u;
      const S = sh(1);
      arms[0] = { pts: [sh(-1), [tcx - 1.08 * T.a - 3 * u, sh(-1)[1] + 0.48 * HH], [tcx - 0.55 * T.a, chin + 1.0 * HH]], front: true };
      arms.push({ pts: [S, [tcx + 1.14 * T.a + 6 * u, S[1] + 0.52 * HH], [tcx + 1.18 * T.a + dx, chin + 1.04 * HH]], front: true });
    } else if (Array.isArray(prop) && (prop[0] === "magnet" || prop[0] === "magnetkecil")) { // tangan kanan menggenggam ujung kawat magnet, turun ke depan-bawah
      const S = sh(1), sw = Math.sin(prop[1] * two) * 9 * u;
      arms.push({ pts: [S, [tcx + 1.16 * T.a + 7 * u, S[1] + 0.5 * HH], [tcx + 1.1 * T.a + 10 * u + sw, chin + 1.06 * HH]], front: true });
    } else if (Array.isArray(prop) && prop[0] === "lempar") { // lengan lempar: terangkat ke belakang -> ayun ke depan
      const k = clamp(prop[1], 0, 1), S = sh(1);
      const Hd = lerp2([tcx + 1.05 * T.a, chin - 0.42 * HH], [tcx + 1.75 * T.a + 18 * u, chin + 0.55 * HH], k);
      const E = lerp2([tcx + 1.3 * T.a + 8 * u, S[1] - 0.3 * HH], [tcx + 1.45 * T.a + 10 * u, S[1] + 0.18 * HH], k);
      arms.push({ pts: [S, E, Hd], front: true });
    } else if (Array.isArray(prop) && prop[0] === "anyam") { // dua tangan menganyam di depan dada bergantian
      const ph = prop[1], dx = Math.sin(ph * two) * 9 * u, dy = Math.cos(ph * two) * 6 * u;
      arms[0] = { pts: [sh(-1), [tcx - 1.08 * T.a - 3 * u, sh(-1)[1] + 0.46 * HH], [tcx - 16 * u + dx, chin + 0.86 * HH + dy]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.08 * T.a + 3 * u, sh(1)[1] + 0.46 * HH], [tcx + 16 * u - dx, chin + 0.86 * HH - dy]], front: true });
    } else if (Array.isArray(prop) && prop[0] === "tebar") { // tangan kanan mengayun menebar ke samping-bawah
      const k = prop[1], sw = Math.sin(k * two), S = sh(1);
      arms.push({ pts: [S, [tcx + 1.2 * T.a + 8 * u, S[1] + 0.42 * HH], [tcx + (1.15 + 0.55 * sw) * T.a + 14 * u, chin + (0.95 + 0.18 * Math.cos(k * two)) * HH]], front: true });
    } else if (prop === "ketupatpegang") {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.12 * T.a + 6 * u, S[1] + 0.46 * HH], [tcx + 0.95 * T.a, S[1] + 0.5 * HH]], front: true });
    } else if (Array.isArray(prop) && prop[0] === "jala") { // dua tangan memegang jala terlipat, k=angkat siap lempar
      const k = clamp(prop[1], 0, 1), lift = -k * 0.52 * HH;
      arms[0] = { pts: [sh(-1), [tcx - 1.1 * T.a - 4 * u, sh(-1)[1] + 0.46 * HH], [tcx - 26 * u, chin + 0.94 * HH + lift]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.1 * T.a + 4 * u, sh(1)[1] + 0.46 * HH], [tcx + 26 * u, chin + 0.94 * HH + lift]], front: true });
    } else if (prop === "ikanpegang") { // dua tangan menyangga ikan besar melintang di depan perut
      arms[0] = { pts: [sh(-1), [tcx - 1.12 * T.a - 4 * u, sh(-1)[1] + 0.5 * HH], [tcx - 34 * u, chin + 1.0 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.12 * T.a + 4 * u, sh(1)[1] + 0.5 * HH], [tcx + 34 * u, chin + 1.0 * HH]], front: true });
    } else if (prop === "amplop") { // lengan kanan lurus menyerahkan amplop ke penerima
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.32 * T.a + 10 * u, S[1] + 0.12 * HH], [tcx + 1.78 * T.a + 18 * u, S[1] + 0.2 * HH]], front: true });
    } else if (prop === "buku") { // dua tangan di tepi bawah buku terbuka depan dada
      arms[0] = { pts: [sh(-1), [tcx - 1.08 * T.a - 3 * u, sh(-1)[1] + 0.48 * HH], [tcx - 38 * u, chin + 0.98 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.08 * T.a + 3 * u, sh(1)[1] + 0.48 * HH], [tcx + 38 * u, chin + 0.98 * HH]], front: true });
    } else if (Array.isArray(prop) && prop[0] === "makan") { // tangan kanan menyuap: piring di pangkuan -> mulut, k=phase
      const k = 0.5 - 0.5 * Math.cos(prop[1] * two), S = sh(1);
      const Hd = lerp2([tcx + 0.62 * T.a, chin + 0.98 * HH], [tcx + 0.2 * T.a, chin + 0.2 * HH], k);
      arms.push({ pts: [S, [tcx + 1.12 * T.a + 6 * u, S[1] + 0.46 * HH], Hd], front: true });
      arms[0] = { pts: [sh(-1), [tcx - 1.05 * T.a - 3 * u, sh(-1)[1] + 0.48 * HH], [tcx - 30 * u, chin + 1.02 * HH]], front: true };
    } else if (prop === "piringikan") { // dua tangan di bawah tepi piring ikan
      arms[0] = { pts: [sh(-1), [tcx - 1.12 * T.a - 4 * u, sh(-1)[1] + 0.5 * HH], [tcx - 32 * u, chin + 0.96 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.12 * T.a + 4 * u, sh(1)[1] + 0.5 * HH], [tcx + 32 * u, chin + 0.96 * HH]], front: true });
    } else if (Array.isArray(prop) && prop[0] === "tarik") { // dua tangan menggenggam tali di samping kanan, badan condong menjauh (tilt dari cast)
      const k = clamp(prop[1], 0, 1), pull = k * 10 * u;
      arms[0] = { pts: [sh(-1), [tcx + 0.55 * T.a, sh(-1)[1] + 0.52 * HH], [tcx + 1.28 * T.a + 12 * u - pull, chin + 0.98 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.22 * T.a + 8 * u, sh(1)[1] + 0.44 * HH], [tcx + 1.52 * T.a + 16 * u - pull, chin + 0.86 * HH]], front: true });
    } else if (prop === "pikulrotan") { // tangan kanan naik menahan bundel rotan di bahu, kiri menyeimbangkan
      arms[0] = { pts: [sh(-1), [tcx - 1.15 * T.a - 6 * u, sh(-1)[1] + 0.4 * HH], [tcx - 1.3 * T.a - 12 * u, chin + 0.72 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.3 * T.a + 12 * u, sh(1)[1] - 0.28 * HH], [tcx + 0.78 * T.a, crown + 0.18 * HH]], front: true });
    } else if (Array.isArray(prop) && prop[0] === "kapata") { // tangan kanan terangkat memimpin kapata, kiri di dada
      const k = clamp(prop[1], 0, 1), lift = Math.sin(k * two) * 8 * u;
      arms[0] = { pts: [sh(-1), [tcx - 1.08 * T.a - 3 * u, sh(-1)[1] + 0.46 * HH], [tcx - 0.18 * T.a, chin + 0.72 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.32 * T.a + 12 * u, sh(1)[1] - 0.3 * HH], [tcx + 1.28 * T.a + 16 * u + lift, crown - 0.22 * HH]], front: true });
    } else if (prop === "piagam") { // dua tangan memegang piagam berbingkai di depan dada
      arms[0] = { pts: [sh(-1), [tcx - 1.12 * T.a - 4 * u, sh(-1)[1] + 0.48 * HH], [tcx - 42 * u, chin + 1.0 * HH]], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.12 * T.a + 4 * u, sh(1)[1] + 0.48 * HH], [tcx + 42 * u, chin + 1.0 * HH]], front: true });
    } else if (Array.isArray(prop) && prop[0] === "parang") { // tangan kanan mengayun parang: terangkat -> menebas ke rumput kanan-bawah
      const k = clamp(prop[1], 0, 1), S = sh(1);
      const Hd = lerp2([tcx + 1.22 * T.a, chin - 0.08 * HH], [tcx + 1.28 * T.a, chin + 1.12 * HH], k);
      const E = lerp2([tcx + 1.28 * T.a, S[1] - 0.22 * HH], [tcx + 1.34 * T.a, S[1] + 0.52 * HH], k);
      arms.push({ pts: [S, E, Hd], front: true });
    } else if (hoe) { // dua tangan di gagang: kiri rendah, kanan atas
      arms[0] = { pts: [sh(-1), [tcx - 1.05 * T.a, sh(-1)[1] + 0.3 * HH], hoe.low], front: true };
      arms.push({ pts: [sh(1), [tcx + 1.15 * T.a + 6 * u, sh(1)[1] + 0.34 * HH], hoe.up], front: true });
    } else if (Array.isArray(prop)) {
      const S = sh(1), k = clamp(prop[1], 0, 1);
      const E = lerp2([tcx + 1.1 * T.a + 10 * u, S[1] - 0.15 * HH], [tcx + 1.2 * T.a + 10 * u, S[1] + 0.3 * HH], k);
      const Hd = lerp2([tcx + 1.15 * T.a + 14 * u, S[1] - 0.55 * HH], [tcx + 1.45 * T.a + 22 * u, S[1] + 0.35 * HH], k);
      arms.push({ pts: [S, E, Hd], front: true });
    } else arms.push({ pts: hang(1, sw), front: false });
  }
  const drawArm = (a: Arm) => { p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), 27 * u, armCol); p.dot(a.pts[2][0], a.pts[2][1], 11 * u, skin); };
  // behind the body: rifle, sword, arms
  if (rifle) {
    p.band([R0, R1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(R0, R1, 0.6), R1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  if (o.sword && mode !== "sit") {
    const s0: P2 = [tcx - 0.75 * T.a, torsoBot - 0.2 * HH];
    p.band([s0, [s0[0] - Math.sin(rad(25)) * 0.8 * HH, s0[1] + Math.cos(rad(25)) * 0.8 * HH]], "#c9ccd2", 3 * u, 1.2 * u, "round");
  }
  for (const a of arms) if (!a.front) drawArm(a);
  // torso / dress: shaded fill -> clothing clipped to it -> thick-thin ink ring
  if (dress) {
    const hemY = o.gamis ? sole - 0.1 * HH : sole - 0.35 * HH;
    const D: Blob = { a: 0.5 * W * (o.gamis ? 1.02 : 0.98), b: 0.5 * (hemY - (chin - 0.2 * HH)), nTop: 2.0, nBot: 3.0, egg: 0.35, asym: 0.03 * facing, rot: 0, noise: 0.006, seed: seed + 9 };
    const dp = blobPts(300, hemY - D.b, D);
    p.gradFill(dp, o.dress!, mul(o.dress!, SH_CLOTH), light);
    p.inkRing(dp, ow, thick);
    const Sw: Blob = { a: 0.37 * W, b: 0.3 * HH, nTop: 2.2, nBot: 2.4, egg: 0.1, asym: 0, rot: 0, noise: 0.006, seed: seed + 8 };
    const sp = blobPts(300, chin + 0.12 * HH, Sw);
    p.gradFill(sp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    p.inkRing(sp, ow * 0.9, thick);
  } else {
    p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    p.clip(tp, () => {
      if (o.belt) {
        for (const s of [-1, 1]) p.band([[tcx - s * 0.75 * T.a, chin - 0.05 * HH], [tcx + s * 0.8 * T.a, torsoBot - 0.1 * HH]], o.belt!, 5.5 * u, 1.8 * u);
        const xc = tcx + 0.025 * T.a, yc = chin - 0.05 * HH + (torsoBot - 0.1 * HH - (chin - 0.05 * HH)) * (0.75 / 1.55);
        p.poly([[xc - 3.5 * u, yc - 3.5 * u], [xc + 3.5 * u, yc - 3.5 * u], [xc + 3.5 * u, yc + 3.5 * u], [xc - 3.5 * u, yc + 3.5 * u]], "#d9dde0", 1.5 * u);
      }
      if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
      if (o.vest) { // rompi peneliti: dua panel + garis reflektor perak
        for (const s of [-1, 1]) p.band([[tcx + s * 0.38 * T.a, chin - 0.1 * HH], [tcx + s * 0.5 * T.a, torsoBot + 0.05 * HH]], o.vest, 0.62 * T.a, 1.6 * u);
        p.band([[tcx - 1.2 * T.a, torsoBot - 0.38 * HH], [tcx + 1.2 * T.a, torsoBot - 0.38 * HH]], "#e8ecf0", 0.07 * HH, 1.2 * u);
      }
      for (let i = 0; i < 4; i++) {
        const y = chin + 0.12 * HH + i * 0.2 * HH;
        if (o.sash && Math.abs(y - (torsoBot - 0.32 * HH)) < 0.08 * HH) continue;
        p.dot(tcx + 2 * u * facing, y, 2.2 * u + 0.8 * u, INK); p.dot(tcx + 2 * u * facing, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7));
      }
    });
    if (o.sash) { const s = facing || 1; p.poly([[tcx + s * 0.55 * T.a, torsoBot - 0.3 * HH], [tcx + s * 0.75 * T.a, torsoBot + 0.05 * HH], [tcx + s * 0.45 * T.a, torsoBot + 0.02 * HH]], o.sash, 1.6 * u); }
    p.inkRing(tp, ow, thick);
  }
  // in front of the body: hands holding props
  for (const a of arms) if (a.front) {
    drawArm(a);
    const [hx, hy] = a.pts[2];
    if (prop === "icecream") {
      p.poly([[hx - 8 * u, hy - 12 * u], [hx + 8 * u, hy - 12 * u], [hx, hy + 7 * u]], "#e0a35a", 1.8 * u);
      p.ell(hx, hy - 19 * u, 11 * u, 10 * u, "#f7c6d9", 2.2 * u);
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "senter") {
      // badan senter saja; berkas cahaya digambar cast.ts di dunia supaya
      // ujung berkas TEPAT mengenai subjek yang dibicarakan (audit target).
      p.band([[hx - 7 * u, hy - 9 * u], [hx + 15 * u, hy + 9 * u]], "#37404d", 12 * u, 2 * u, "round");
      p.ell(hx + 17 * u, hy + 11 * u, 8.5 * u, 6.5 * u, "#fff3b0", 2 * u, 0, 360, 38);
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "kaca") {
      // kaca pembesar: gagang ke tangan, cincin besar + kaca biru muda transparan
      p.band([[hx, hy], [hx + 16 * u, hy - 12 * u]], "#7a4b2a", 6 * u, 1.6 * u, "round");
      const g = p.g; g.save(); g.globalAlpha = 0.38;
      p.ell(hx + 30 * u, hy - 30 * u, 27 * u, 27 * u, "#bfe3f5", 0);
      g.restore();
      p.arc(hx + 30 * u, hy - 30 * u, 27 * u, 27 * u, 0, 360, 6 * u, "#37404d");
      p.arc(hx + 30 * u, hy - 30 * u, 30.5 * u, 30.5 * u, 0, 360, 1.8 * u);
      p.stroke([[hx + 15 * u, hy - 45 * u], [hx + 26 * u, hy - 56 * u]], 3 * u, "#ffffff");
      p.dot(hx, hy, 5.5 * u);
    } else if ((Array.isArray(prop) && prop[0] === "ember") || prop === "embermerah" || prop === "emberhijau") {
      // EMBER BULAT berpegangan: badan melengkung (bukan kotak), bibir elips,
      // pegangan lengkung di atas, permukaan air terlihat. Air yang dituang
      // digambar cast.ts sebagai partikel melengkung tepat ke api (bukan bilah).
      // v2: lebar ember = jarak dua genggaman (tangan TEPAT di tepi bibir).
      if (hx > 300 + 8 * u) { // tangan kanan saja (gambar sekali)
        // miring BERTAHAP makin dalam (ease-in): 0 -> ~49 derajat saat tuang penuh
        const k = Array.isArray(prop) ? clamp(prop[1], 0, 1) : 0;
        const col = prop === "embermerah" ? "#c2453a" : prop === "emberhijau" ? "#3f7a6e" : "#2f7fc4";
        const cx = hx - 30 * u, top = hy - 4 * u, bw = 60 * u, bh = 46 * u, tilt = -0.86 * Math.pow(k, 1.15);
        const R = (pts: P2[]) => rotPts(pts, tilt, cx, top);
        // pegangan: lengkung dari bibir kiri ke kanan, terangkat saat menuang
        const handle: P2[] = [];
        for (let i = 0; i <= 16; i++) { const a = Math.PI * (i / 16); handle.push([cx - Math.cos(a) * (bw / 2 - 3 * u), top - Math.sin(a) * (20 * u) * (1 - k * 0.55)]); }
        p.stroke(R(handle), 4.2 * u, "#37404d");
        // badan bulat: sisi melengkung keluar lalu menyempit ke dasar elips
        const body: P2[] = [];
        for (let i = 0; i <= 12; i++) { const t = i / 12; body.push([cx - (bw / 2) * (1 - 0.22 * t * t) - Math.sin(t * Math.PI) * 4 * u, top + bh * t]); }
        for (let i = 12; i >= 0; i--) { const t = i / 12; body.push([cx + (bw / 2) * (1 - 0.22 * t * t) + Math.sin(t * Math.PI) * 4 * u, top + bh * t]); }
        p.poly(R(body), col, 2.6 * u);
        // garis air + highlight melengkung mengikuti badan
        p.arc(...(R([[cx, top + bh * 0.42]])[0] as [number, number]), bw * 0.46, 4.5 * u, 15, 165, 5 * u, "#7fc4e8");
        p.arc(...(R([[cx - bw * 0.18, top + bh * 0.5]])[0] as [number, number]), bw * 0.3, bh * 0.42, 95, 205, 4 * u, "rgba(255,255,255,0.55)");
        // bibir + permukaan air elips: air bergeser ke bibir tuang (kiri-bawah)
        // dan menyusut saat ember miring (isi berkurang dituang)
        const lip = R([[cx, top]])[0] as [number, number];
        p.ell(lip[0], lip[1], bw / 2, 5 * u, "#a8dcf5", 2.6 * u, 0, 360, (tilt * 180) / Math.PI);
        const surf = R([[cx - k * 14 * u, top + k * 3 * u]])[0] as [number, number];
        p.ell(surf[0], surf[1], bw * 0.38 * (1 - 0.32 * k), 3.5 * u, "#cdeffb", 0, 0, 360, (tilt * 180) / Math.PI);
      }
      p.dot(hx, hy, 5.5 * u);
    } else if (sapu) {
      if (hx > tcx) { // gambar sekali: gagang lewat dua genggaman, lidi di tanah
        p.band([sapu.top, [sapu.head[0], sapu.head[1] - 16 * u]], "#8a6a44", 5 * u, 1.6 * u, "round");
        for (let i = 0; i < 11; i++) {
          const dx = (-20 + i * 4) * u;
          p.stroke([[sapu.head[0], sapu.head[1] - 18 * u], [sapu.head[0] + dx, sole - 2 * u]], 3.4 * u, i % 2 ? "#c9b06a" : "#a8895e");
        }
        p.poly([[sapu.head[0] - 11 * u, sapu.head[1] - 24 * u], [sapu.head[0] + 11 * u, sapu.head[1] - 24 * u],
          [sapu.head[0] + 13 * u, sapu.head[1] - 12 * u], [sapu.head[0] - 13 * u, sapu.head[1] - 12 * u]], "#8c3b4a", 2 * u);
        p.dot(sapu.h1[0], sapu.h1[1], 6 * u); p.dot(sapu.h2[0], sapu.h2[1], 6 * u);
      }
    } else if (prop === "sapubawa") { // gagang tegak di genggaman, lidi di atas
      p.band([[hx, sole - 6 * u], [hx, hy - 34 * u]], "#8a6a44", 5 * u, 1.6 * u, "round");
      for (let i = 0; i < 11; i++) {
        const dx = (-18 + i * 3.6) * u;
        p.stroke([[hx, hy - 36 * u], [hx + dx, hy - 72 * u]], 3.2 * u, i % 2 ? "#c9b06a" : "#a8895e");
      }
      p.poly([[hx - 10 * u, hy - 42 * u], [hx + 10 * u, hy - 42 * u], [hx + 12 * u, hy - 30 * u], [hx - 12 * u, hy - 30 * u]], "#8c3b4a", 2 * u);
      p.dot(hx, hy, 6 * u);
    } else if (prop === "nampan") {
      if (hx > tcx) { // nampan anyaman sirih-pinang, dua tangan di tepi bawahnya
        const cx = tcx, cy = hy - 2 * u;
        for (const [lx, ly, a] of [[-19, -15, -28], [-6, -20, -6], [9, -17, 20], [-12, -8, -12], [4, -7, 10]] as const) {
          p.ell(cx + lx * u, cy + ly * u, 11 * u, 6.5 * u, "#3f7a3a", 2 * u, 0, 360, a);
          p.ell(cx + (lx - 3) * u, cy + (ly - 2) * u, 8 * u, 4 * u, "#5a9a52", 0, 0, 360, a);
        }
        for (const [fx, fy] of [[22, -13], [30, -6], [19, -4]] as const) {
          p.ell(cx + fx * u, cy + fy * u, 7.5 * u, 9.5 * u, "#d97a3a", 2 * u);
          p.ell(cx + (fx - 2) * u, cy + (fy - 3) * u, 2.6 * u, 3.6 * u, "rgba(255,240,210,0.85)", 0);
        }
        p.poly([[cx - 34 * u, cy - 4 * u], [cx - 23 * u, cy - 4 * u], [cx - 25 * u, cy + 7 * u], [cx - 32 * u, cy + 7 * u]], "#b8b0a0", 1.8 * u);
        p.ell(cx - 28.5 * u, cy - 4 * u, 5.5 * u, 2.4 * u, "#f7f2e2", 1.6 * u);
        p.poly([[cx - 39 * u, cy + 2 * u], [cx + 39 * u, cy + 2 * u], [cx + 31 * u, cy + 17 * u], [cx - 31 * u, cy + 17 * u]], "#c9a86a", 2.4 * u);
        for (let i = 0; i < 7; i++) p.stroke([[cx + (-31 + i * 10.3) * u, cy + 3 * u], [cx + (-26 + i * 8.7) * u, cy + 16 * u]], 2.4 * u, "rgba(140,106,60,0.65)");
        p.ell(cx, cy + 2 * u, 39 * u, 5 * u, "#e2c98e", 2 * u);
        p.dot(tcx - 34 * u, hy, 6 * u); p.dot(hx, hy, 6 * u);
      }
    } else if (tifaK !== null) {
      if (hx > tcx) { // tifa berdiri di tanah depan pemain, kulit di bawah dua tangan
        const cx = tcx, topY = chin + 1.02 * HH;
        p.poly([[cx - 30 * u, topY], [cx + 30 * u, topY], [cx + 22 * u, sole - 14 * u], [cx - 22 * u, sole - 14 * u]], "#8c5a34", 2.6 * u);
        for (let i = 0; i < 3; i++) {
          const yy = topY + (26 + i * 34) * u;
          p.poly([[cx - 26 * u, yy], [cx, yy - 13 * u], [cx + 26 * u, yy], [cx, yy + 13 * u]], i % 2 ? "rgba(232,196,90,0.8)" : "rgba(140,59,46,0.75)", 1.8 * u);
        }
        p.poly([[cx - 24 * u, sole - 14 * u], [cx + 24 * u, sole - 14 * u], [cx + 28 * u, sole - 2 * u], [cx - 28 * u, sole - 2 * u]], "#6e4a2a", 2.2 * u);
        p.ell(cx, topY, 31 * u, 9 * u, "#e8d8b4", 2.4 * u);
        p.ell(cx, topY - 1 * u, 20 * u, 5.5 * u, "#f2e6c8", 0);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * two;
          p.stroke([[cx + Math.cos(a) * 28 * u, topY + 3 * u], [cx + Math.cos(a) * 24 * u, topY + 16 * u]], 2.4 * u, "#5a4632");
        }
        const liftL = Math.max(0, Math.sin(tifaK * two)) * 11 * u, liftR = Math.max(0, -Math.sin(tifaK * two)) * 11 * u;
        p.dot(cx - 17 * u, topY - 2 * u - liftL, 6.5 * u); p.dot(cx + 17 * u, topY - 2 * u - liftR, 6.5 * u);
      }
    } else if (Array.isArray(prop) && (prop[0] === "sikat" || prop[0] === "sikatatas")) { // sikat di genggaman, bulu menghadap target
      p.poly([[hx - 15 * u, hy - 5 * u], [hx + 15 * u, hy - 5 * u], [hx + 15 * u, hy + 5 * u], [hx - 15 * u, hy + 5 * u]], "#c2453a", 2 * u);
      for (let i = 0; i < 8; i++) p.stroke([[hx + (-12 + i * 3.4) * u, hy + 5 * u], [hx + (-13 + i * 3.4) * u, hy + 14 * u]], 2.8 * u, "#e8d8a8");
      p.poly([[hx - 7 * u, hy - 13 * u], [hx + 7 * u, hy - 13 * u], [hx + 9 * u, hy - 5 * u], [hx - 9 * u, hy - 5 * u]], "#a83a30", 1.8 * u);
      p.dot(hx, hy - 8 * u, 6 * u);
    } else if (Array.isArray(prop) && prop[0] === "kerok") { // kerokan lumut di genggaman, bilah ke dinding
      p.band([[hx + 4 * u, hy - 2 * u], [hx + 24 * u, hy - 10 * u]], "#8a6a44", 6 * u, 1.8 * u, "round");
      p.poly([[hx - 26 * u, hy - 9 * u], [hx + 8 * u, hy - 9 * u], [hx + 12 * u, hy + 12 * u], [hx - 22 * u, hy + 12 * u]], "#9aa0a8", 2.2 * u);
      p.ell(hx - 12 * u, hy + 6 * u, 7 * u, 4 * u, "#5d7a4a", 0);
      p.ell(hx + 1 * u, hy + 8 * u, 5.5 * u, 3.4 * u, "#6e8c56", 0);
      p.dot(hx + 14 * u, hy - 6 * u, 6 * u);
    } else if (prop === "koperansel" || prop === "kepalaransel") {
      // ransel di punggung: tonjolan sisi + tali bahu (terlihat dari depan)
      for (const s of [-1, 1]) {
        p.poly([[tcx + s * 0.82 * T.a, chin + 0.18 * HH], [tcx + s * 1.22 * T.a, chin + 0.3 * HH],
          [tcx + s * 1.18 * T.a, chin + 0.92 * HH], [tcx + s * 0.8 * T.a, chin + 0.98 * HH]], "#c2453a", 2.2 * u);
        p.band([[tcx + s * 0.55 * T.a, chin + 0.1 * HH], [tcx + s * 0.72 * T.a, chin + 0.72 * HH]], "#8c3b2e", 6 * u, 1.6 * u, "round");
      }
      if (prop === "koperansel") { // koper: gagang teleskopik dari genggaman, roda di tanah
        p.band([[hx - 5 * u, hy], [hx - 5 * u, hy + 34 * u]], "#37404d", 3.4 * u, 1.2 * u, "round");
        p.band([[hx + 5 * u, hy], [hx + 5 * u, hy + 34 * u]], "#37404d", 3.4 * u, 1.2 * u, "round");
        p.stroke([[hx - 7 * u, hy], [hx + 7 * u, hy]], 5 * u, "#37404d");
        const kx = hx, ky = hy + 34 * u;
        p.poly([[kx - 26 * u, ky], [kx + 26 * u, ky], [kx + 26 * u, sole - 8 * u], [kx - 26 * u, sole - 8 * u]], "#3f6fb5", 2.6 * u);
        for (let i = 0; i < 4; i++) p.stroke([[kx + (-16 + i * 10.5) * u, ky + 3 * u], [kx + (-16 + i * 10.5) * u, sole - 11 * u]], 2.6 * u, "rgba(40,70,120,0.65)");
        p.ell(kx + 12 * u, ky + 18 * u, 8 * u, 6 * u, "#e8c45a", 1.8 * u);
        p.ell(kx - 12 * u, ky + 44 * u, 7 * u, 5.5 * u, "#c2453a", 1.8 * u);
        for (const wx of [-17, 17]) p.ell(kx + wx * u, sole - 5 * u, 5.5 * u, 5.5 * u, "#2b2b33", 1.8 * u);
      }
      p.dot(hx, hy, 6 * u);
    } else if (prop === "sampah") {
      if (hx > tcx) { // kantong sampah terangkat dua tangan di leher kantong
        const cx = tcx, topY = hy - 4 * u;
        p.poly([[cx - 14 * u, topY], [cx + 14 * u, topY], [cx + 30 * u, topY + 34 * u], [cx + 26 * u, topY + 78 * u],
          [cx - 26 * u, topY + 78 * u], [cx - 30 * u, topY + 34 * u]], "#3a3f45", 2.6 * u);
        p.poly([[cx - 26 * u, topY + 30 * u], [cx - 8 * u, topY + 24 * u], [cx - 12 * u, topY + 74 * u], [cx - 24 * u, topY + 74 * u]], "rgba(255,255,255,0.2)", 0);
        p.poly([[cx - 15 * u, topY - 9 * u], [cx + 15 * u, topY - 9 * u], [cx + 14 * u, topY + 2 * u], [cx - 14 * u, topY + 2 * u]], "#2b2f35", 2 * u);
        p.dot(cx - 13 * u, hy, 6 * u); p.dot(cx + 13 * u, hy, 6 * u);
      }
    } else if (prop === "meter") {
      // alat ukur gas: kotak kuning, layar, probe menjulur ke bawah-depan ke titik ukur
      p.band([[hx + 8 * u, hy + 12 * u], [hx + 34 * u, hy + 52 * u]], "#37404d", 4.5 * u, 1.4 * u, "round");
      p.dot(hx + 36 * u, hy + 55 * u, 4.5 * u, "#e2453c");
      p.poly([[hx - 13 * u, hy - 20 * u], [hx + 15 * u, hy - 14 * u], [hx + 13 * u, hy + 16 * u], [hx - 15 * u, hy + 10 * u]], "#f2b81f", 2.4 * u);
      p.poly([[hx - 8 * u, hy - 14 * u], [hx + 10 * u, hy - 10 * u], [hx + 9 * u, hy + 1 * u], [hx - 9 * u, hy - 3 * u]], "#bfe3f5", 1.8 * u);
      p.dot(hx, hy + 7 * u, 3.5 * u, "#e2453c");
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "antena") {
      // alat ukur medan elektromagnetik: kotak + antena loop mengarah ke subjek
      p.arc(hx + 34 * u, hy + 6 * u, 17 * u, 21 * u, 0, 360, 4.5 * u, "#37404d");
      p.band([[hx + 10 * u, hy + 2 * u], [hx + 22 * u, hy + 4 * u]], "#37404d", 4 * u, 1.2 * u, "round");
      p.poly([[hx - 14 * u, hy - 18 * u], [hx + 14 * u, hy - 18 * u], [hx + 14 * u, hy + 18 * u], [hx - 14 * u, hy + 18 * u]], "#3f6fb5", 2.4 * u);
      p.poly([[hx - 9 * u, hy - 12 * u], [hx + 9 * u, hy - 12 * u], [hx + 9 * u, hy], [hx - 9 * u, hy]], "#bfe3f5", 1.8 * u);
      p.dot(hx, hy + 8 * u, 3.5 * u, "#ffd23a");
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "clipboard") {
      if (hx > 300) { // papan + kertas + jepit, digambar sekali di tengah
        const cx = hx - 34 * u, cy = hy - 6 * u;
        p.poly([[cx - 30 * u, cy - 42 * u], [cx + 30 * u, cy - 42 * u], [cx + 30 * u, cy + 44 * u], [cx - 30 * u, cy + 44 * u]], "#8a5a34", 2.4 * u);
        p.poly([[cx - 24 * u, cy - 34 * u], [cx + 24 * u, cy - 34 * u], [cx + 24 * u, cy + 38 * u], [cx - 24 * u, cy + 38 * u]], "#f7f2e4", 1.6 * u);
        p.poly([[cx - 11 * u, cy - 48 * u], [cx + 11 * u, cy - 48 * u], [cx + 11 * u, cy - 34 * u], [cx - 11 * u, cy - 34 * u]], "#7d848c", 1.8 * u);
        for (let i = 0; i < 4; i++) p.stroke([[cx - 17 * u, cy - 18 * u + i * 13 * u], [cx + (i === 3 ? 4 : 17) * u, cy - 18 * u + i * 13 * u]], 3 * u, "#9aa4ae");
        p.stroke([[cx - 14 * u, cy + 28 * u], [cx - 6 * u, cy + 36 * u], [cx + 14 * u, cy + 16 * u]], 4.5 * u, "#2f9e5f");
      }
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "sampel") {
      if (hx > 300) { // wadah sampel bening berisi residu hangus + tutup merah
        const cx = hx - 34 * u, cy = hy - 2 * u;
        p.poly([[cx - 19 * u, cy - 26 * u], [cx + 19 * u, cy - 26 * u], [cx + 16 * u, cy + 30 * u], [cx - 16 * u, cy + 30 * u]], "rgba(191,227,245,0.75)", 2.4 * u);
        p.poly([[cx - 15 * u, cy + 8 * u], [cx + 15 * u, cy + 4 * u], [cx + 16 * u, cy + 30 * u], [cx - 16 * u, cy + 30 * u]], "#33261e", 0);
        p.ell(cx - 6 * u, cy + 14 * u, 5 * u, 4 * u, "#57453a", 0);
        p.ell(cx + 7 * u, cy + 20 * u, 4 * u, 3.5 * u, "#6e5a4a", 0);
        p.poly([[cx - 21 * u, cy - 38 * u], [cx + 21 * u, cy - 38 * u], [cx + 21 * u, cy - 25 * u], [cx - 21 * u, cy - 25 * u]], "#e2453c", 2.2 * u);
      }
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "siram") {
      // gembor: badan bulat, corong panjang ke depan-bawah (air partikel dari cast.ts)
      p.band([[hx + 12 * u, hy + 8 * u], [hx + 44 * u, hy + 30 * u]], "#2f9e5f", 7 * u, 1.8 * u, "round");
      p.ell(hx + 48 * u, hy + 33 * u, 8 * u, 6 * u, "#2f9e5f", 2 * u, 0, 360, 35);
      p.ell(hx, hy + 12 * u, 20 * u, 17 * u, "#3fae6a", 2.4 * u);
      p.arc(hx - 2 * u, hy - 2 * u, 15 * u, 12 * u, 180, 360, 4 * u, "#237a45");
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "botol") { // botol plastik bening berisi air, dipegang lehernya
      p.poly([[hx - 7 * u, hy - 4 * u], [hx + 7 * u, hy - 4 * u], [hx + 13 * u, hy + 14 * u], [hx + 13 * u, hy + 52 * u], [hx - 13 * u, hy + 52 * u], [hx - 13 * u, hy + 14 * u]], "rgba(190,228,248,0.8)", 2.2 * u);
      p.poly([[hx - 11 * u, hy + 24 * u], [hx + 11 * u, hy + 24 * u], [hx + 11 * u, hy + 50 * u], [hx - 11 * u, hy + 50 * u]], "rgba(110,190,235,0.75)", 0);
      p.poly([[hx - 8 * u, hy - 12 * u], [hx + 8 * u, hy - 12 * u], [hx + 8 * u, hy - 3 * u], [hx - 8 * u, hy - 3 * u]], "#e2453c", 2 * u);
      p.stroke([[hx - 6 * u, hy + 18 * u], [hx - 6 * u, hy + 46 * u]], 3.4 * u, "rgba(255,255,255,0.85)");
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "jeriken") { // jeriken plastik kuning, gagang di tangan, badan menggantung
      p.arc(hx, hy + 2 * u, 17 * u, 12 * u, 180, 360, 5 * u, "#c9930a");
      p.poly([[hx - 24 * u, hy + 8 * u], [hx + 24 * u, hy + 8 * u], [hx + 27 * u, hy + 62 * u], [hx - 27 * u, hy + 62 * u]], "#f2b81f", 2.6 * u);
      p.poly([[hx - 20 * u, hy + 30 * u], [hx + 20 * u, hy + 30 * u], [hx + 22 * u, hy + 58 * u], [hx - 22 * u, hy + 58 * u]], "rgba(214,150,20,0.55)", 0);
      p.stroke([[hx - 14 * u, hy + 16 * u], [hx - 15 * u, hy + 54 * u]], 4 * u, "rgba(255,255,255,0.6)");
      p.ell(hx + 15 * u, hy + 6 * u, 8 * u, 6 * u, "#e2453c", 2 * u);
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "galon") { // galon air besar di depan badan (digambar sekali)
      if (hx > 300) {
        const cx = hx - 37 * u, top = hy - 34 * u;
        p.poly([[cx - 13 * u, top], [cx + 13 * u, top], [cx + 34 * u, top + 30 * u], [cx + 36 * u, top + 108 * u], [cx - 36 * u, top + 108 * u], [cx - 34 * u, top + 30 * u]], "rgba(170,218,245,0.85)", 2.8 * u);
        p.poly([[cx - 31 * u, top + 52 * u], [cx + 31 * u, top + 52 * u], [cx + 33 * u, top + 104 * u], [cx - 33 * u, top + 104 * u]], "rgba(96,176,232,0.8)", 0);
        for (const ry of [40, 66, 90]) p.arc(cx, top + ry * u, 33 * u, 7 * u, 12, 168, 3.6 * u, "rgba(255,255,255,0.65)");
        p.poly([[cx - 14 * u, top - 11 * u], [cx + 14 * u, top - 11 * u], [cx + 14 * u, top + 1 * u], [cx - 14 * u, top + 1 * u]], "#2f7fc4", 2.2 * u);
      }
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "doa") { // telapak bertemu tegak di dada
      if (hx > 300) {
        p.poly([[hx - 9 * u, hy + 16 * u], [hx - 2 * u, hy - 30 * u], [hx + 3 * u, hy - 30 * u], [hx + 8 * u, hy + 16 * u]], "#f5c9a0", 2.4 * u);
        p.stroke([[hx, hy - 26 * u], [hx, hy + 12 * u]], 2.6 * u, "rgba(120,70,40,0.55)");
      }
      p.dot(hx, hy, 5 * u);
    } else if (prop === "kunci") { // kunci pas di tangan kanan, rahang terbuka ke depan-bawah
      p.band([[hx - 4 * u, hy - 6 * u], [hx + 26 * u, hy + 30 * u]], "#7d848c", 9 * u, 2 * u, "round");
      p.arc(hx + 34 * u, hy + 38 * u, 13 * u, 13 * u, -40, 300, 8 * u, "#9aa4ae");
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "serah") {
      // map berkas di ujung tangan: tepi map menyentuh tangan penerima di seberang
      p.poly([[hx - 6 * u, hy - 34 * u], [hx + 40 * u, hy - 28 * u], [hx + 40 * u, hy + 30 * u], [hx - 6 * u, hy + 36 * u]], "#e8c45a", 2.6 * u);
      p.poly([[hx - 6 * u, hy - 34 * u], [hx + 16 * u, hy - 34 * u], [hx + 16 * u, hy - 22 * u], [hx - 6 * u, hy - 22 * u]], "#c2453a", 2 * u);
      p.stroke([[hx + 2 * u, hy - 8 * u], [hx + 32 * u, hy - 4 * u]], 3.4 * u, "#8a6a2a");
      p.stroke([[hx + 2 * u, hy + 6 * u], [hx + 32 * u, hy + 10 * u]], 3.4 * u, "#8a6a2a");
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "salaman") { // telapak tangan terbuka miring siap menggenggam tangan seberang
      p.poly([[hx - 4 * u, hy - 20 * u], [hx + 22 * u, hy - 12 * u], [hx + 26 * u, hy + 10 * u], [hx + 2 * u, hy + 20 * u]], "#c99067", 2.6 * u);
      for (const fy of [-12, -3, 6]) p.stroke([[hx + 8 * u, hy + fy * u], [hx + 24 * u, hy + (fy + 3) * u]], 3 * u, "rgba(120,70,40,0.6)");
      p.dot(hx, hy, 6 * u);
    } else if (prop === "tunjuk" || prop === "dorong") {
      p.dot(hx, hy, 5.5 * u);
    } else if (Array.isArray(prop) && prop[0] === "karung") {
      if (hx > tcx + 40 * u) { // KARUNG v2 (sekali, dari genggaman kanan): gembung miring di samping badan, leher sempit terikat di genggaman kanan,
        // perut menonjol KELUAR siluet gamis, dasar membulat melorot; isi botol/kaleng/kardus nongol miring.
        // hx,hy = genggaman kanan di leher karung. Badan karung di bawah-kanan titik itu.
        const nx = hx, ny = hy; // leher
        // isi nongol dari mulut terbuka di atas leher, miring keluar
        p.poly([[nx - 26 * u, ny - 44 * u], [nx - 10 * u, ny - 50 * u], [nx - 2 * u, ny - 8 * u], [nx - 18 * u, ny - 4 * u]], "rgba(170,220,248,0.92)", 2.2 * u); // botol miring
        p.poly([[nx - 29 * u, ny - 54 * u], [nx - 16 * u, ny - 57 * u], [nx - 13 * u, ny - 46 * u], [nx - 26 * u, ny - 43 * u]], "#e2453c", 1.8 * u); // tutup botol
        p.poly([[nx + 2 * u, ny - 46 * u], [nx + 20 * u, ny - 40 * u], [nx + 16 * u, ny - 4 * u], [nx - 1 * u, ny - 8 * u]], "#c9ccd2", 2.2 * u); // kaleng miring
        p.stroke([[nx + 1 * u, ny - 30 * u], [nx + 18 * u, ny - 25 * u]], 3.6 * u, "#e2453c");
        p.poly([[nx + 18 * u, ny - 34 * u], [nx + 40 * u, ny - 44 * u], [nx + 42 * u, ny - 10 * u], [nx + 20 * u, ny - 4 * u]], "#b98a5a", 2.2 * u); // kardus nongol
        // badan karung: siluet gembung asimetris (leher sempit -> perut lebar -> dasar bulat melorot ke kanan)
        const body: P2[] = [
          [nx - 13 * u, ny - 2 * u], [nx + 15 * u, ny - 4 * u],           // mulut/leher
          [nx + 30 * u, ny + 18 * u], [nx + 44 * u, ny + 48 * u],          // bahu kanan menonjol
          [nx + 46 * u, ny + 82 * u], [nx + 36 * u, ny + 112 * u],         // perut kanan -> bawah
          [nx + 14 * u, ny + 128 * u], [nx - 16 * u, ny + 126 * u],        // dasar membulat melorot
          [nx - 34 * u, ny + 108 * u], [nx - 38 * u, ny + 72 * u],         // sisi kiri (menempel kaki)
          [nx - 30 * u, ny + 34 * u], [nx - 20 * u, ny + 12 * u],
        ];
        p.poly(body, "#ddd0ae", 2.9 * u);
        p.clip(body, () => {
          // anyaman karung: garis silang miring dua arah
          for (let i = -4; i < 9; i++) p.stroke([[nx + (-44 + i * 13) * u, ny + 2 * u], [nx + (-20 + i * 13) * u, ny + 132 * u]], 2.6 * u, "rgba(150,130,92,0.5)");
          for (let i = 0; i < 8; i++) p.stroke([[nx - 44 * u, ny + (14 + i * 16) * u], [nx + 50 * u, ny + (2 + i * 16) * u]], 2.6 * u, "rgba(150,130,92,0.42)");
          // strip hijau MIRING mengikuti perut (bukan garis lurus apron)
          p.poly([[nx - 40 * u, ny + 62 * u], [nx + 48 * u, ny + 40 * u], [nx + 48 * u, ny + 58 * u], [nx - 40 * u, ny + 82 * u]], "rgba(47,122,90,0.8)", 0);
          // bayangan sisi kanan + highlight perut kiri: volume gembung
          p.poly([[nx + 26 * u, ny + 14 * u], [nx + 48 * u, ny + 44 * u], [nx + 48 * u, ny + 96 * u], [nx + 28 * u, ny + 126 * u], [nx + 20 * u, ny + 70 * u]], "rgba(120,100,64,0.35)", 0);
          p.ell(nx - 12 * u, ny + 58 * u, 15 * u, 34 * u, "rgba(255,252,240,0.5)", 0, 0, 360, 12);
          // lipatan/kerutan dari leher menyebar ke perut
          for (const dx of [-22, -8, 8, 24]) p.stroke([[nx + dx * 0.4 * u, ny + 6 * u], [nx + dx * u, ny + 52 * u]], 2.8 * u, "rgba(130,112,76,0.55)");
        });
        p.poly(body, "rgba(0,0,0,0)", 2.9 * u); // outline ulang di atas tekstur
        // leher terikat: simpul + ujung tali di genggaman
        p.poly([[nx - 16 * u, ny - 10 * u], [nx + 17 * u, ny - 12 * u], [nx + 15 * u, ny + 3 * u], [nx - 13 * u, ny + 5 * u]], "#c4b28a", 2.4 * u);
        p.stroke([[nx - 14 * u, ny - 4 * u], [nx + 16 * u, ny - 6 * u]], 4.5 * u, "#8a6a3a");
        p.poly([[nx + 12 * u, ny - 8 * u], [nx + 26 * u, ny - 18 * u], [nx + 28 * u, ny - 6 * u], [nx + 15 * u, ny + 2 * u]], "#c4b28a", 2.2 * u); // ujung mulut karung melipat
        p.dot(nx, ny, 6.5 * u); // genggaman kanan DI leher
        p.dot(tcx + 24 * u, ny + 50 * u, 6 * u); // tangan kiri menyangga perut karung (titik arm kiri)
      }
    } else if (prop === "bukutab") {
      if (hx > 300) { // buku tabungan hijau terbuka dua halaman + garis saldo + lingkaran emas
        const cx = hx - 40 * u, cy = hy - 8 * u;
        p.poly([[cx - 42 * u, cy - 34 * u], [cx, cy - 26 * u], [cx, cy + 40 * u], [cx - 42 * u, cy + 32 * u]], "#f7f2e4", 2.2 * u);
        p.poly([[cx + 42 * u, cy - 34 * u], [cx, cy - 26 * u], [cx, cy + 40 * u], [cx + 42 * u, cy + 32 * u]], "#fffaf0", 2.2 * u);
        p.poly([[cx - 46 * u, cy - 38 * u], [cx - 42 * u, cy - 34 * u], [cx - 42 * u, cy + 32 * u], [cx - 46 * u, cy + 36 * u]], "#2f7a5a", 2 * u);
        p.poly([[cx + 46 * u, cy - 38 * u], [cx + 42 * u, cy - 34 * u], [cx + 42 * u, cy + 32 * u], [cx + 46 * u, cy + 36 * u]], "#2f7a5a", 2 * u);
        for (let i = 0; i < 4; i++) {
          p.stroke([[cx - 36 * u, cy - 18 * u + i * 13 * u], [cx - 8 * u, cy - 14 * u + i * 13 * u]], 3 * u, "#9aa4ae");
          p.stroke([[cx + 8 * u, cy - 14 * u + i * 13 * u], [cx + 36 * u, cy - 18 * u + i * 13 * u]], 3 * u, "#9aa4ae");
        }
        p.ell(cx + 22 * u, cy + 24 * u, 10 * u, 10 * u, "#f2c94c", 2 * u);
        p.stroke([[cx, cy - 26 * u], [cx, cy + 40 * u]], 3.4 * u, "#c9bfa4");
      }
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "kardus") {
      if (hx > 300) { // kardus coklat dua tangan, flap + lakban
        const cx = hx - 40 * u, cy = hy - 4 * u;
        p.poly([[cx - 40 * u, cy - 30 * u], [cx + 40 * u, cy - 30 * u], [cx + 40 * u, cy + 42 * u], [cx - 40 * u, cy + 42 * u]], "#b98a5a", 2.6 * u);
        p.poly([[cx - 40 * u, cy - 30 * u], [cx, cy - 44 * u], [cx + 40 * u, cy - 30 * u], [cx, cy - 18 * u]], "#cfa06e", 2.4 * u);
        p.stroke([[cx, cy - 44 * u], [cx, cy + 42 * u]], 7 * u, "rgba(230,221,200,0.8)");
        p.stroke([[cx - 40 * u, cy + 6 * u], [cx + 40 * u, cy + 6 * u]], 3 * u, "rgba(120,84,48,0.6)");
      }
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "batangan") { // batangan emas BESAR di telapak tangan kanan + kilau
      p.poly([[hx - 46 * u, hy - 2 * u], [hx + 46 * u, hy - 2 * u], [hx + 31 * u, hy - 34 * u], [hx - 31 * u, hy - 34 * u]], "#f2c94c", 3 * u);
      p.poly([[hx - 31 * u, hy - 34 * u], [hx + 31 * u, hy - 34 * u], [hx + 19 * u, hy - 50 * u], [hx - 19 * u, hy - 50 * u]], "#ffe08a", 2.8 * u);
      p.poly([[hx - 46 * u, hy - 2 * u], [hx - 31 * u, hy - 34 * u], [hx - 19 * u, hy - 50 * u], [hx - 30 * u, hy - 2 * u]], "rgba(255,246,200,0.55)", 0);
      p.stroke([[hx - 18 * u, hy - 16 * u], [hx + 18 * u, hy - 16 * u]], 4 * u, "#c9930a");
      p.ell(hx, hy - 42 * u, 9 * u, 5 * u, "#fff3b0", 2 * u);
      // kilau bintang di sudut batangan
      for (const [sx, sy, sr] of [[hx + 40 * u, hy - 52 * u, 13 * u], [hx - 42 * u, hy - 40 * u, 9 * u]] as const)
        p.poly([[sx, sy - sr], [sx + sr * 0.28, sy - sr * 0.28], [sx + sr, sy], [sx + sr * 0.28, sy + sr * 0.28], [sx, sy + sr], [sx - sr * 0.28, sy + sr * 0.28], [sx - sr, sy], [sx - sr * 0.28, sy - sr * 0.28]], "#fff0a0", 1.8 * u);
      p.dot(hx, hy + 3 * u, 6 * u);
    } else if (Array.isArray(prop) && prop[0] === "pilah") { // botol plastik di genggaman, siap masuk wadah
      p.poly([[hx - 7 * u, hy - 30 * u], [hx + 7 * u, hy - 30 * u], [hx + 13 * u, hy - 12 * u], [hx + 13 * u, hy + 26 * u], [hx - 13 * u, hy + 26 * u], [hx - 13 * u, hy - 12 * u]], "rgba(190,228,248,0.85)", 2.2 * u);
      p.poly([[hx - 8 * u, hy - 38 * u], [hx + 8 * u, hy - 38 * u], [hx + 8 * u, hy - 29 * u], [hx - 8 * u, hy - 29 * u]], "#2f9e5f", 2 * u);
      p.stroke([[hx - 6 * u, hy - 6 * u], [hx - 6 * u, hy + 20 * u]], 3.4 * u, "rgba(255,255,255,0.85)");
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "kaleng") { // kaleng bekas di genggaman
      p.poly([[hx - 14 * u, hy - 26 * u], [hx + 14 * u, hy - 26 * u], [hx + 14 * u, hy + 24 * u], [hx - 14 * u, hy + 24 * u]], "#c9ccd2", 2.4 * u);
      p.ell(hx, hy - 26 * u, 14 * u, 5 * u, "#e8ecf0", 2 * u);
      p.poly([[hx - 14 * u, hy - 8 * u], [hx + 14 * u, hy - 8 * u], [hx + 14 * u, hy + 10 * u], [hx - 14 * u, hy + 10 * u]], "#e2453c", 0);
      p.stroke([[hx - 8 * u, hy - 20 * u], [hx - 8 * u, hy + 18 * u]], 3.4 * u, "rgba(255,255,255,0.8)");
      p.dot(hx, hy, 5.5 * u);
    } else if (Array.isArray(prop) && prop[0] === "tulis") { // pulpen di tangan kanan, ujung menyentuh buku meja
      p.band([[hx - 6 * u, hy - 32 * u], [hx + 10 * u, hy + 14 * u]], "#2f4a7a", 8 * u, 1.8 * u, "round");
      p.poly([[hx + 6 * u, hy + 10 * u], [hx + 16 * u, hy + 16 * u], [hx + 10 * u, hy + 22 * u]], "#e8c45a", 1.8 * u);
      p.dot(hx + 11 * u, hy + 20 * u, 3.2 * u, "#241726");
      p.dot(hx, hy, 5.5 * u);
    } else if (Array.isArray(prop) && (prop[0] === "magnet" || prop[0] === "magnetkecil")) {
      // kawat dari genggaman turun miring ke magnet di aspal (sole);
      // magnet menyapu kiri-kanan, paku nempel berurutan di muka bawahnya.
      const big = prop[0] === "magnet";
      const swx = Math.sin(prop[1] * two) * (big ? 30 : 24) * u;
      const mx = hx + (big ? 58 : 48) * u + swx, my = sole - (big ? 22 : 18) * u;
      const mw = (big ? 122 : 78) * u, mh = (big ? 40 : 32) * u;
      // kawat: genggaman -> mata kait di atas magnet (melengkung sedikit)
      p.stroke([[hx, hy], [(hx + mx) / 2 + 6 * u, (hy + my) / 2], [mx, my - mh / 2 - 7 * u]], 4.6 * u, "#37404d");
      p.arc(mx, my - mh / 2 - 7 * u, 7 * u, 7 * u, 0, 360, 4 * u, "#5a626c");
      // badan magnet: balok baja merah-putih (kutub) / magnet kulkas warna
      if (big) {
        p.poly([[mx - mw / 2, my - mh / 2], [mx + mw / 2, my - mh / 2], [mx + mw / 2, my + mh / 2], [mx - mw / 2, my + mh / 2]], "#c2453a", 3 * u);
        p.poly([[mx - mw / 2, my + mh * 0.12], [mx - mw * 0.18, my + mh * 0.12], [mx - mw * 0.18, my + mh / 2], [mx - mw / 2, my + mh / 2]], "#ece6d4", 0);
        p.poly([[mx + mw * 0.18, my + mh * 0.12], [mx + mw / 2, my + mh * 0.12], [mx + mw / 2, my + mh / 2], [mx + mw * 0.18, my + mh / 2]], "#ece6d4", 0);
        p.stroke([[mx - mw / 2 + 6 * u, my - mh / 2 + 6 * u], [mx + mw / 2 - 6 * u, my - mh / 2 + 6 * u]], 4 * u, "rgba(255,255,255,0.55)");
      } else {
        p.ell(mx, my, mw / 2, mh / 2 + 5 * u, "#e8a13a", 3 * u);
        p.ell(mx - mw * 0.18, my - 4 * u, mw * 0.2, mh * 0.3, "#f7c95e", 0);
        p.dot(mx + mw * 0.22, my + 2 * u, 5 * u, "#c2453a");
      }
      // paku nempel: berurutan dari kiri, kepala+batang miring acak deterministik
      const n = Math.max(0, Math.min(14, Math.round(prop[2])));
      for (let i = 0; i < n; i++) {
        const px = mx - mw / 2 + 7 * u + (i % 7) * (mw - 14 * u) / 6;
        const py = my + mh / 2 + 2 * u + Math.floor(i / 7) * 9 * u;
        const tilt = ((i * 47) % 50 - 25) * u * 0.55;
        p.stroke([[px, py], [px + tilt, py + 21 * u]], 5.2 * u, "#7d848c");
        p.stroke([[px - 6 * u, py - 2 * u], [px + 6 * u, py - 2 * u]], 4.6 * u, "#c9ccd2");
      }
      p.dot(hx, hy, 6 * u);
    } else if (Array.isArray(prop) && prop[0] === "parang") { // bilah parang panjang melengkung dari genggaman, ujung kena rumput saat k=1
      const k = clamp(prop[1], 0, 1);
      const ang = rad(-58 + 98 * k), dir: P2 = [Math.cos(ang), Math.sin(ang)], perp: P2 = [-dir[1], dir[0]];
      const L = 0.95 * HH, tip: P2 = [hx + dir[0] * L, hy + dir[1] * L]; // V4 bilah lebih besar
      const mid: P2 = [hx + dir[0] * L * 0.55 + perp[0] * 7 * u, hy + dir[1] * L * 0.55 + perp[1] * 7 * u];
      p.band([[hx - dir[0] * 13 * u, hy - dir[1] * 13 * u], [hx + dir[0] * 10 * u, hy + dir[1] * 10 * u]], "#6e4f36", 9 * u, 2 * u, "round"); // gagang kayu
      p.poly([[hx + perp[0] * 5 * u, hy + perp[1] * 5 * u],
        [mid[0] + perp[0] * 11 * u, mid[1] + perp[1] * 11 * u],
        [tip[0] + perp[0] * 3 * u, tip[1] + perp[1] * 3 * u], tip,
        [mid[0] - perp[0] * 4 * u, mid[1] - perp[1] * 4 * u],
        [hx - perp[0] * 5 * u, hy - perp[1] * 5 * u]], "#aeb8c0", 2.4 * u);
      p.stroke([[hx + dir[0] * 8 * u - perp[0] * 3 * u, hy + dir[1] * 8 * u - perp[1] * 3 * u],
        [mid[0] - perp[0] * 3 * u, mid[1] - perp[1] * 3 * u], tip], 3.2 * u, "#eef4f8"); // mata bilah terang
      p.dot(hx, hy, 6 * u);
    } else if (Array.isArray(prop) && prop[0] === "jala") {
      if (hx > tcx) { // jala terlipat di dua genggaman: bundel jaring + pemberat timah menjuntai
        const cx = tcx, cy = hy - 8 * u, k = clamp(prop[1], 0, 1);
        for (let i = 0; i < 7; i++) {
          const a = -0.9 + i * 0.3, len = (52 + (i % 3) * 13) * u * (1 - k * 0.25);
          p.stroke([[cx, cy - 16 * u], [cx + Math.sin(a) * 34 * u, cy + len * 0.55], [cx + Math.sin(a) * 44 * u, cy + len]], 3.4 * u, i % 2 ? "#5a6a5e" : "#77877a");
          p.dot(cx + Math.sin(a) * 44 * u, cy + len, 5 * u, "#4a4238");
        }
        for (let r = 0; r < 3; r++) p.arc(cx, cy - 14 * u, (26 + r * 13) * u, (20 + r * 15) * u, 18, 162, 3 * u, "rgba(90,106,94,0.8)");
        p.ell(cx, cy - 14 * u, 27 * u, 15 * u, "#8a9a8c", 3 * u);
        for (let i = -2; i <= 2; i++) p.stroke([[cx + i * 11 * u, cy - 27 * u], [cx + i * 13 * u, cy - 2 * u]], 2.6 * u, "rgba(60,74,64,0.75)");
        p.stroke([[cx - 26 * u, cy - 16 * u], [cx + 26 * u, cy - 16 * u]], 5 * u, "#8a6a44"); // tali genggaman
        p.dot(tcx - 26 * u, hy, 6 * u); p.dot(hx, hy, 6 * u);
      }
    } else if (prop === "ikanpegang") {
      if (hx > tcx) { // ikan semah besar melintang: badan torpedo, sisik, sirip oranye, ekor bercabang
        const cx = tcx, cy = hy - 12 * u;
        const body: P2[] = [];
        for (let i = 0; i <= 16; i++) { const t = i / 16; body.push([cx - 58 * u + t * 116 * u, cy - Math.sin(t * Math.PI) * 21 * u + t * 4 * u]); }
        for (let i = 16; i >= 0; i--) { const t = i / 16; body.push([cx - 58 * u + t * 116 * u, cy + Math.sin(t * Math.PI) * 19 * u + t * 4 * u]); }
        p.poly([[cx + 52 * u, cy + 2 * u], [cx + 82 * u, cy - 24 * u], [cx + 76 * u, cy + 2 * u], [cx + 84 * u, cy + 26 * u]], "#d97a3a", 3 * u); // ekor
        p.poly(body, "#a8b89a", 3.4 * u);
        p.clip(body, () => {
          p.poly([[cx - 58 * u, cy - 24 * u], [cx + 58 * u, cy - 24 * u], [cx + 58 * u, cy - 2 * u], [cx - 58 * u, cy + 2 * u]], "#6a7d5e", 0);
          for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++)
            p.arc(cx - 38 * u + i * 15 * u + (r % 2) * 7 * u, cy - 8 * u + r * 11 * u, 8 * u, 7 * u, 15, 165, 2.4 * u, "rgba(70,88,62,0.8)");
          p.ell(cx - 26 * u, cy - 9 * u, 30 * u, 8 * u, "rgba(255,255,240,0.4)", 0);
        });
        p.poly([[cx - 6 * u, cy - 19 * u], [cx + 16 * u, cy - 30 * u], [cx + 22 * u, cy - 15 * u]], "#d97a3a", 2.6 * u); // sirip punggung
        p.poly([[cx - 24 * u, cy + 12 * u], [cx - 8 * u, cy + 28 * u], [cx + 2 * u, cy + 13 * u]], "#e89a4a", 2.6 * u); // sirip dada
        p.arc(cx - 34 * u, cy, 13 * u, 16 * u, -62, 62, 3.4 * u, "#5a6d50"); // insang
        p.dot(cx - 46 * u, cy - 5 * u, 4.6 * u, "#241726"); p.dot(cx - 47.5 * u, cy - 6.5 * u, 1.6 * u, "#ffffff");
        p.arc(cx - 54 * u, cy + 5 * u, 6 * u, 4 * u, 8, 120, 2.8 * u, "#5a6d50"); // mulut
        p.dot(tcx - 34 * u, hy, 6 * u); p.dot(hx, hy, 6 * u);
      }
    } else if (prop === "amplop") { // amplop gaji coklat di ujung genggaman, segel merah
      p.poly([[hx - 4 * u, hy - 30 * u], [hx + 52 * u, hy - 24 * u], [hx + 50 * u, hy + 12 * u], [hx - 6 * u, hy + 6 * u]], "#e8d9b0", 3 * u);
      p.stroke([[hx - 4 * u, hy - 30 * u], [hx + 24 * u, hy - 6 * u], [hx + 52 * u, hy - 24 * u]], 3 * u, "#b89a5e");
      p.dot(hx + 24 * u, hy - 7 * u, 6 * u, "#c2453a");
      p.dot(hx, hy, 6 * u);
    } else if (prop === "buku") {
      if (hx > tcx) { // buku ngaji terbuka: dua halaman, baris simbol (tanpa tulisan terbaca), sampul hijau
        const cx = tcx, cy = hy - 16 * u;
        p.poly([[cx - 44 * u, cy - 30 * u], [cx, cy - 22 * u], [cx, cy + 22 * u], [cx - 44 * u, cy + 14 * u]], "#2e6a4a", 3 * u);
        p.poly([[cx + 44 * u, cy - 30 * u], [cx, cy - 22 * u], [cx, cy + 22 * u], [cx + 44 * u, cy + 14 * u]], "#2e6a4a", 3 * u);
        p.poly([[cx - 39 * u, cy - 26 * u], [cx - 2 * u, cy - 19 * u], [cx - 2 * u, cy + 18 * u], [cx - 39 * u, cy + 11 * u]], "#f7f0da", 2 * u);
        p.poly([[cx + 39 * u, cy - 26 * u], [cx + 2 * u, cy - 19 * u], [cx + 2 * u, cy + 18 * u], [cx + 39 * u, cy + 11 * u]], "#f7f0da", 2 * u);
        for (const sgn of [-1, 1]) for (let r = 0; r < 4; r++) {
          const yy = cy - 15 * u + r * 9 * u;
          const pts: P2[] = [];
          for (let i = 0; i <= 8; i++) pts.push([cx + sgn * (6 + i * 3.6) * u, yy + Math.sin(i * 1.9 + r) * 1.8 * u - i * 0.55 * u]);
          p.stroke(pts, 2.6 * u, "#4a4238");
        }
        p.dot(tcx - 38 * u, hy, 6 * u); p.dot(hx, hy, 6 * u);
      }
    } else if (Array.isArray(prop) && prop[0] === "makan") {
      if (hx < tcx + 20 * u) { // piring nasi+ikan di pangkuan (gambar dari tangan kiri)
        const cx = tcx - 6 * u, cy = chin + 1.04 * HH;
        p.ell(cx, cy, 36 * u, 11 * u, "#f4f1ea", 3 * u);
        p.ell(cx - 12 * u, cy - 6 * u, 17 * u, 9 * u, "#ffffff", 2.4 * u); // nasi
        p.poly([[cx + 2 * u, cy - 8 * u], [cx + 26 * u, cy - 12 * u], [cx + 32 * u, cy - 2 * u], [cx + 8 * u, cy + 2 * u]], "#c98a4a", 2.6 * u); // ikan goreng
        p.dot(cx + 8 * u, cy - 6 * u, 2.6 * u, "#241726");
      }
      p.stroke([[hx, hy], [hx - 7 * u, hy - 12 * u]], 4 * u, "#8d949c"); // sendok di genggaman kanan
      p.ell(hx - 9 * u, hy - 15 * u, 6 * u, 4 * u, "#c9ccd2", 2 * u);
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "piringikan") {
      if (hx > tcx) { // piring ikan utuh dua tangan, daun pisang di bawahnya
        const cx = tcx, cy = hy - 4 * u;
        p.ell(cx, cy + 3 * u, 44 * u, 12 * u, "#3f7a3a", 2.6 * u);
        p.ell(cx, cy, 38 * u, 11 * u, "#f4f1ea", 3 * u);
        p.poly([[cx - 30 * u, cy - 4 * u], [cx + 18 * u, cy - 13 * u], [cx + 30 * u, cy - 4 * u], [cx + 16 * u, cy + 3 * u], [cx - 24 * u, cy + 3 * u]], "#c98a4a", 2.8 * u);
        p.poly([[cx + 26 * u, cy - 5 * u], [cx + 42 * u, cy - 14 * u], [cx + 40 * u, cy - 2 * u], [cx + 44 * u, cy + 7 * u]], "#b87a3e", 2.4 * u);
        p.dot(cx - 22 * u, cy - 6 * u, 3 * u, "#241726");
        p.arc(cx - 14 * u, cy - 4 * u, 7 * u, 8 * u, -60, 60, 2.6 * u, "#8a5a2e");
        p.dot(tcx - 32 * u, hy, 6 * u); p.dot(hx, hy, 6 * u);
      }
    } else if (Array.isArray(prop) && prop[0] === "tarik") {
      if (hx > tcx + 20 * u) { // bundel rotan ASLI lewat dua genggaman:
        // banyak batang HIJAU segar TEBAL rapat bervolume (diameter
        // betis-paha kecil), ikatan serat terang melingkar berkala,
        // ujung batang menyebar sedikit. Bukan tali coklat/papan anyaman.
        const y0 = hy + 6 * u;
        p.band([[tcx + 16 * u, y0 + 27 * u], [hx + 88 * u, y0 - 9 * u]], ROTAN_CORE, 25 * u, 0, "round");
        for (let i = 0; i < 13; i++) {
          const off = (i / 12 - 0.5) * 21 * u, wob = Math.sin(i * 2.4) * 1.6 * u;
          p.stroke([[tcx + (14 + (i % 3) * 4) * u, y0 + 27 * u + off * 1.3], [tcx + 78 * u, y0 + 12 * u + off + wob],
            [hx + (84 + (i % 4) * 3) * u, y0 - 9 * u + off * 1.35]], 4.4 * u, ROTAN_COLS[i % 6]);
        }
        for (const bx of [44, 118]) for (let j = 0; j < 3; j++) { // ikatan serat terang melingkar
          const xx = tcx + (bx + j * 6) * u, yy = y0 + (27 - (bx + j * 6) * 0.19) * u;
          p.stroke([[xx - 5 * u, yy - 14 * u], [xx + 5 * u, yy + 14 * u]], 3.6 * u, j % 2 ? ROTAN_FIBER_D : ROTAN_FIBER);
        }
        // tangan = kulit (titik hitam besar terbaca lubang pipa bambu)
        p.dot(tcx + 1.28 * T.a + 12 * u - clamp(prop[1], 0, 1) * 10 * u, chin + 0.98 * HH, 5.5 * u, skin);
        p.dot(hx, hy, 5.5 * u, skin);
      }
    } else if (prop === "pikulrotan") {
      if (hx > tcx) { // bundel rotan ASLI di bahu: 13 batang COKLAT
        // TEBAL rapat bervolume melengkung ikut bahu, ujung menyebar +
        // panjang tak rata, ikatan serat terang melingkar berkala.
        for (let i = 0; i < 13; i++) {
          const oy = (i - 6) * 3.3 * u, sag = Math.sin(i * 1.7) * 2.6 * u;
          p.stroke([[tcx - (118 + (i % 3) * 5) * u, crown + (36 + (i - 6) * 2.0) * u + oy * 0.85],
            [tcx - 40 * u, crown + 19 * u + oy + sag], [tcx + 44 * u, crown + 2 * u + oy - sag],
            [tcx + (120 + (i % 4) * 3) * u, crown + (-14 + (6 - i) * 1.6) * u + oy * 0.85]], 4.8 * u, ROTAN_COLS[i % 6]);
        }
        for (const bx of [-72, -24, 58]) for (let j = 0; j < 3; j++)
          p.stroke([[tcx + (bx + j * 6 - 7) * u, crown + (11 - bx * 0.17) * u - 22 * u],
            [tcx + (bx + j * 6 + 7) * u, crown + (11 - bx * 0.17) * u + 22 * u]], 3.8 * u, j % 2 ? ROTAN_FIBER_D : ROTAN_FIBER);
        p.dot(hx, hy, 6.5 * u);
      }
    } else if (prop === "piagam") {
      if (hx > tcx) { // piagam berbingkai emas + medali, tanpa tulisan terbaca
        const cx = tcx, cy = hy - 26 * u;
        p.poly([[cx - 46 * u, cy - 36 * u], [cx + 46 * u, cy - 36 * u], [cx + 46 * u, cy + 38 * u], [cx - 46 * u, cy + 38 * u]], "#8a6a34", 2.6 * u);
        p.poly([[cx - 39 * u, cy - 29 * u], [cx + 39 * u, cy - 29 * u], [cx + 39 * u, cy + 31 * u], [cx - 39 * u, cy + 31 * u]], "#f7f0da", 1.8 * u);
        p.ell(cx, cy - 12 * u, 13 * u, 13 * u, "#e8c45a", 2.2 * u);
        p.poly([[cx - 7 * u, cy + 2 * u], [cx - 1 * u, cy + 2 * u], [cx - 4 * u, cy + 20 * u]], "#c2453a", 1.6 * u);
        p.poly([[cx + 1 * u, cy + 2 * u], [cx + 7 * u, cy + 2 * u], [cx + 4 * u, cy + 20 * u]], "#3a6a9a", 1.6 * u);
        for (let r = 0; r < 3; r++) p.stroke([[cx - 28 * u, cy + (12 + r * 8) * u], [cx + 28 * u, cy + (12 + r * 8) * u]], 3.4 * u, "#9a8a72");
        p.dot(cx - 42 * u, hy, 6 * u); p.dot(hx, hy, 6 * u);
      }
    } else if (Array.isArray(prop) && prop[0] === "kapata") {
      p.dot(hx, hy, 6 * u);
    } else if ((Array.isArray(prop) && (prop[0] === "lempar" || prop[0] === "anyam" || prop[0] === "tebar")) || prop === "ketupatpegang") {
      // ketupat kecil anyaman daun kelapa: belah ketupat hijau + pola anyam + ekor daun
      const drawKetupat = (cx: number, cy: number, s: number) => {
        p.stroke([[cx, cy - s * 0.92], [cx + s * 0.42, cy - s * 1.55]], 5 * u, "#7a9a3a");
        p.stroke([[cx, cy - s * 0.92], [cx - s * 0.46, cy - s * 1.45]], 5 * u, "#8fae44");
        const pts: P2[] = [];
        for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2;
          pts.push([cx + Math.sin(a) * s * 0.92, cy - Math.cos(a) * s * (0.88 - 0.3 * Math.abs(Math.sin(a)))]); }
        p.poly(pts, "#93b848", 3 * u);
        p.clip(pts, () => {
          const cell = s * 0.34;
          for (let gy = -3; gy < 3; gy++) for (let gx = -3; gx < 3; gx++) {
            if ((gx + gy) % 2) continue;
            const px = cx + gx * cell, py = cy + gy * cell;
            p.poly([[px, py - cell / 2], [px + cell / 2, py], [px, py + cell / 2], [px - cell / 2, py]], "#b9d36a", 0);
          }
          p.ell(cx - s * 0.3, cy - s * 0.34, s * 0.3, s * 0.46, "rgba(255,255,230,0.34)", 0);
        });
        p.poly(pts, "rgba(0,0,0,0)", 3 * u);
      };
      if (Array.isArray(prop) && prop[0] === "anyam") {
        if (hx > tcx) { // gambar sekali: selongsong anyaman + helai daun kelapa menjuntai
          const cx = tcx, cy = chin + 0.88 * HH;
          for (const sgn of [-1, 1]) { // helai daun lepas menyilang masuk anyaman
            p.stroke([[cx + sgn * 26 * u, cy + 34 * u], [cx - sgn * 6 * u, cy + 8 * u]], 7 * u, "#a8c254");
            p.stroke([[cx + sgn * 30 * u, cy + 20 * u], [cx - sgn * 10 * u, cy - 6 * u]], 6 * u, "#8fae44");
            p.stroke([[cx + sgn * 12 * u, cy + 20 * u], [cx + sgn * 32 * u, cy + 44 * u]], 7 * u, "#b9d36a");
          }
          drawKetupat(cx, cy, 30 * u);
          p.dot(arms[0].pts[2][0], arms[0].pts[2][1], 6 * u);
        }
      } else if (Array.isArray(prop) && prop[0] === "tebar") {
        drawKetupat(hx + 8 * u, hy - 6 * u, 21 * u);
        for (let i = 0; i < 5; i++) p.dot(hx + (26 + i * 15) * u, hy + (2 + (i % 3) * 13) * u, 4.5 * u, "#c9b86a");
      } else if (Array.isArray(prop) && prop[0] === "lempar") {
        if (prop[1] < 0.55) drawKetupat(hx + 6 * u, hy - 14 * u, 23 * u); // sesudah lepas, ketupat terbang digambar cast
      } else drawKetupat(hx + 4 * u, hy - 10 * u, 24 * u);
      p.dot(hx, hy, 6 * u);
    } else if (hoe) {
      if (hx > tcx) { // gambar sekali dari tangan kanan; tangan kiri di gagang
        const { dir, tip, butt } = hoe;
        const perp: P2 = [-dir[1], dir[0]];
        p.band([butt, tip], "#8a5a34", 6.5 * u, 1.8 * u, "round");
        p.stroke([[butt[0] + perp[0] * 2 * u, butt[1] + perp[1] * 2 * u], [tip[0] + perp[0] * 2 * u, tip[1] + perp[1] * 2 * u]], 2.2 * u, "rgba(255,226,180,0.55)");
        const bw = 20 * u, bd = 14 * u;
        const b0: P2 = [tip[0] - perp[0] * bw, tip[1] - perp[1] * bw];
        const b1: P2 = [tip[0] + perp[0] * bw, tip[1] + perp[1] * bw];
        const b2: P2 = [b1[0] + dir[0] * bd, b1[1] + dir[1] * bd];
        const b3: P2 = [b0[0] + dir[0] * bd, b0[1] + dir[1] * bd];
        p.poly([b0, b1, b2, b3], "#6e7680", 2.4 * u);
        p.stroke([b3, b2], 3.4 * u, "#c9d2da");
        p.dot(hoe.up[0], hoe.up[1], 6 * u); p.dot(hoe.low[0], hoe.low[1], 6 * u);
      }
    } else if (Array.isArray(prop)) {
      const ang = rad(-70 + 105 * clamp(prop[1], 0, 1));
      const Rh = (pts: P2[]) => rotPts(pts, ang, hx, hy);
      p.band(Rh([[hx, hy + 12 * u], [hx, hy - 44 * u]]), "#8a5a34", 5 * u, 1.5 * u, "round");
      p.poly(Rh([[hx - 12 * u, hy - 58 * u], [hx + 20 * u, hy - 58 * u], [hx + 20 * u, hy - 42 * u], [hx - 12 * u, hy - 42 * u]]), "#7d848c", 2.2 * u);
      p.dot(hx, hy, 5.5 * u);
    }
  }
  if (prop === "shako") { // carried by the left hand
    const [hx, hy] = arms[0].pts[2];
    p.poly([[hx - 14 * u, hy + 3 * u], [hx + 14 * u, hy + 3 * u], [hx + 16 * u, hy + 30 * u], [hx - 16 * u, hy + 30 * u]], "#3a3d47", 2.2 * u);
    p.ell(hx, hy + 31 * u, 3.5 * u, 3.5 * u, "#2b7a4b", 1.5 * u);
    p.dot(hx, hy, 5.5 * u);
  }
  // ---- head: rotates with the body, plus its own tilt about the chin ----
  const Ah = A + headTilt, [cpx, cpy] = rotAbout([300, chin], rad(A), [300, hipY]);
  p.rot = Ah ? [rad(Ah), 300, chin, cpx - 300, cpy - chin] : null;
  hatBehind(p, o, H, 300, hc, light, thick, ow, false);
  const hp = blobPts(300, hc, H);
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  hatOn(p, o, hp, H, 300, hc, light, seed, facing, false);
  const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
  faceFront(p, 300, hc, W, expr, facing, look, lid, brim, skin, o.moustache, o.build === "stout");
  p.rot = null;
};

export type SideOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stand" | "swing" | "push" | "tarik"; blink?: boolean | number; stomp?: number; pose?: number;
  /** step length as a multiple of 0.8 m (370 units): matches 1.6 m/s at 2 steps/s; scale by the view's foreshortening */
  stride?: number; light?: number; seed?: number;
  /** push mode: where the hands land at pose 1, in final canvas units (e.g. the swing kid's back) */
  hand?: [number, number];
};

/** two-bone leg, knee bending forward (+x) */
const ik = (hip: P2, ank: P2, l1: number, l2: number): P2 => {
  const dx = ank[0] - hip[0], dy = ank[1] - hip[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.atan2(dy, dx) - A;
  return [hip[0] + l1 * Math.cos(k), hip[1] + l1 * Math.sin(k)];
};

/** hip height of the seated kid in `swing` mode (design units); swingKid seats the torso bottom on the plank */
const SWING_HIP = 733;

/** side view facing screen-right; march footfalls land at phase 0 (near foot) and 0.5 (far foot), like the front view.
 *  The stance foot is planted: it slides back at exactly the walking speed while the hip rises and falls over it. */
export const bodySide = (p: Pen, o: Outfit, opts: SideOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", blink = false, stomp = 1, pose = 0, stride = 1, light = DEF_LIGHT, seed = 1 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
  const H: Blob = { ...headBlob(seed, Bd.a, 1), asym: 0.12, rot: rad(3 + 3 * (rnd(seed, 7) - 0.5)) };
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, ankY = sole - 4 * u;
  const thick = thickAngle(light), ow = 5 * u;
  const legLen = (Bd.legs + 0.12) * HH - 4 * u, l1 = legLen / 2, l2 = legLen / 2;
  const nearCol = mix(o.pants, INK, 0.18), farCol = mix(o.pants, INK, 0.38), footCol = o.boots;
  type LegS = { ank: P2; pitch: number; near: boolean };
  const legs: LegS[] = [];
  let hipY = ankY - legLen * 0.995, lean = 0, nearFwd = 0;
  if (mode === "march") {
    const S = 370 * stride, liftH = Math.max(22, 40 + 70 * (stomp - 1));
    const st = (ph: number) => {
      const c = (((phase + ph) % 1) + 1) % 1;
      if (c < 0.5) { const s = c / 0.5; return { x: S / 2 - S * s, h: 0, stance: true, s }; }
      const s = (c - 0.5) / 0.5; // swing: cycloid in world space, so the foot leaves and lands at zero ground speed
      return { x: -S / 2 + S * s - (S / Math.PI) * Math.sin(2 * Math.PI * s), h: liftH * Math.sin(Math.PI * s), stance: false, s };
    };
    const nL = st(0), fL = st(0.5), stance = nL.stance ? nL : fL;
    const Leff = legLen * (1 - 0.035 * Math.sin(Math.PI * stance.s));
    hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
    for (const [L, near] of [[fL, false], [nL, true]] as const)
      legs.push({ ank: [300 + L.x, ankY - L.h], pitch: L.stance ? 0 : rad(35 * Math.sin(Math.PI * L.s) * (1 - 1.6 * L.s)), near });
    lean = 4 + 3 * Math.cos(2 * two * phase); // 7 deg at contact, 1 deg at passing
    nearFwd = nL.x / (S / 2);
  } else if (mode === "tarik") {
    // TARIK TAMBANG profil (Rangga 23 Des): menghadap lawan (+x, ke
    // tengah tali), badan condong MENJAUH ke belakang, kaki kuda-kuda
    // depan menahan, belakang menjejak. pose = heave 0..1.
    hipY = ankY - 0.84 * legLen;
    legs.push({ ank: [300 - 0.54 * legLen, ankY], pitch: rad(-10), near: false }, { ank: [300 + 0.36 * legLen, ankY], pitch: 0, near: true });
    lean = -(13 + 16 * pose);
  } else if (mode === "push") {
    hipY = ankY - 0.87 * legLen;
    legs.push({ ank: [300 - 0.5 * legLen, ankY], pitch: rad(-8), near: false }, { ank: [300 + 0.32 * legLen, ankY], pitch: 0, near: true });
    lean = 14 * pose;
  } else if (mode === "swing") {
    hipY = SWING_HIP;
    const a = rad(60 * pose);
    for (const [dx, near] of [[-6, false], [0, true]] as const) {
      const knee: P2 = [300 + l1 * 0.98 + dx * u, hipY + 6 * u];
      legs.push({ ank: [knee[0] + l2 * Math.sin(a), knee[1] + l2 * Math.cos(a)], pitch: -a * 0.5, near });
    }
  } else {
    legs.push({ ank: [300 - 4 * u, ankY], pitch: 0, near: false }, { ank: [300 + 4 * u, ankY], pitch: 0, near: true });
  }
  const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hip: P2 = [300, hipY];
  p.rot = null;
  for (const L of legs) {
    const knee = mode === "swing" ? ([300 + l1 * 0.98 + (L.near ? 0 : -6 * u), hipY + 6 * u] as P2) : ik(hip, L.ank, l1, l2);
    const hp0: P2 = [300 + (L.near ? 0 : -5 * u), hipY];
    p.stroke([hp0, knee, L.ank], 30 * u, L.near ? nearCol : farCol);
    const c = Math.cos(L.pitch), s = Math.sin(L.pitch);
    footStroke(p, [L.ank[0] - 3 * u * c, L.ank[1] - 3 * u * s], [L.ank[0] + 13 * u * c, L.ank[1] + 13 * u * s + 0.5 * u],
      16 * u, L.near ? footCol : footCol === INK ? INK : shade(footCol, 0.82));
  }
  // ---- upper body leans about the hip ----
  p.rot = lean ? [rad(lean), 300, hipY] : null;
  const T: Blob = { a: (o.build === "stout" ? 0.52 : 0.46) * W, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.5, egg: 0.1, asym: 0.06,
    rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 2 * u, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const armCol = mix(o.jacket, INK, 0.12), farArm = mix(o.jacket, INK, 0.32);
  const S: P2 = [tcx + 0.05 * T.a, chin + 0.14 * HH], aLen = 0.95 * HH;
  const swingArm = (ang: number): [P2, P2, P2] => {
    const e: P2 = [S[0] + Math.sin(ang) * aLen * 0.5, S[1] + Math.cos(ang) * aLen * 0.5], a2 = ang + rad(16) * Math.sign(ang || 1);
    return [S, e, [e[0] + Math.sin(a2) * aLen * 0.5, e[1] + Math.cos(a2) * aLen * 0.5]];
  };
  const rifle = !!o.rifle && (mode === "march" || mode === "stand");
  const B0: P2 = [tcx + 0.72 * T.a, chin + 0.58 * HH], B1: P2 = [tcx - 0.95 * T.a - 22 * u, crown - 0.4 * HH];
  let near: [P2, P2, P2], far: [P2, P2, P2] | null;
  if (mode === "swing") { near = [S, [S[0] + 12 * u, S[1] - 0.16 * HH], [300 + 6 * u, chin - 0.3 * HH]]; far = [S, [S[0] + 8 * u, S[1] - 0.18 * HH], [300 + 2 * u, chin - 0.36 * HH]]; }
  else if (mode === "tarik") {
    // dua tangan menggenggam tali di depan perut/dada, siku menekuk
    // ke bawah; genggaman lebih jauh saat heave menguat
    const gx = tcx + (0.52 + 0.1 * pose) * HH;
    near = [S, [S[0] + 0.3 * HH, S[1] + 0.58 * HH], [gx, chin + 0.94 * HH]];
    far = [S, [S[0] + 0.24 * HH, S[1] + 0.5 * HH], [gx - 0.09 * HH, chin + 0.82 * HH]];
  }
  else if (mode === "push") {
    const reach = 0.55 * HH + 0.45 * HH * pose;
    let hN: P2 = [S[0] + reach, S[1] + 0.06 * HH];
    if (opts.hand) {
      // target is in final canvas units; the arm is drawn inside the lean rotation, so undo it
      const th = -rad(lean), dx = opts.hand[0] - 300, dy = opts.hand[1] - hipY;
      const tg: P2 = [300 + dx * Math.cos(th) - dy * Math.sin(th), hipY + dx * Math.sin(th) + dy * Math.cos(th)];
      hN = [hN[0] + (tg[0] - hN[0]) * pose, hN[1] + (tg[1] - hN[1]) * pose];
    }
    near = [S, [(S[0] + hN[0]) / 2, (S[1] + hN[1]) / 2 + 0.06 * HH], hN];
    far = [S, [(S[0] + hN[0]) / 2 - 4 * u, (S[1] + hN[1]) / 2 - 0.02 * HH], [hN[0] - 6 * u, hN[1] - 0.08 * HH]];
  } else if (rifle) { near = [S, [S[0] - 4 * u, S[1] + 0.42 * HH], B0]; far = mode === "march" ? swingArm(rad(30) * nearFwd) : swingArm(0); }
  else { near = swingArm(rad(-30) * nearFwd); far = mode === "march" ? swingArm(rad(30) * nearFwd) : null; }
  if (far) { p.stroke(curve(far[0], far[1], far[2]), 24 * u, farArm); p.dot(far[2][0], far[2][1], 10 * u, skin); }
  p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
  p.clip(tp, () => {
    if (o.belt) p.band([[tcx - 0.65 * T.a, chin - 0.05 * HH], [tcx + 0.75 * T.a, torsoBot - 0.1 * HH]], o.belt!, 5.5 * u, 1.8 * u);
    if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
    if (!o.dress) for (let i = 0; i < 3; i++) { const y = chin + 0.16 * HH + i * 0.24 * HH; p.dot(tcx + 0.8 * T.a, y, 3 * u, INK); p.dot(tcx + 0.8 * T.a, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7)); }
  });
  p.inkRing(tp, ow, thick);
  if (rifle) {
    p.band([B0, B1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(B0, B1, 0.6), B1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  p.stroke(curve(near[0], near[1], near[2]), 27 * u, armCol); p.dot(near[2][0], near[2][1], 11 * u, skin);
  // ---- head ----
  const hx = 300 + 4 * u;
  hatBehind(p, o, H, hx, hc, light, thick, ow, true);
  const hp = blobPts(hx, hc, H);
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  hatOn(p, o, hp, H, hx, hc, light, seed, 1, true);
  const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
  faceSide(p, hx, hc, W, expr, lid, brim, skin, o.moustache, o.build === "stout");
  p.rot = null;
};

/** rope + seat + seated kid on a 700 x 2300 canvas; the pivot is design (350, 20); kid drawn at 0.92 scale */
export const swingKid = (p: Pen, o: Outfit, kick: number, expr: Expr, light = DEF_LIGHT, blink: number = 0) => {
  const rope = 1830, k = 1.1, HH = 2 * headBlob(5, BUILD[o.build ?? "adult"].a, 1).b;
  // two ropes from the pivot to the ends of a wide plank, the kid framed between them: a single rope behind the kid
  // ended at the cap and read as a hanging. Far rope behind the kid, near rope drawn over (clear of the face).
  const seat = rope + 18, x0 = 150, x1 = 550;
  p.line([[350, 20], [x0 + 16, seat + 4]], "#a07a4c", 10);
  p.poly(rrect(x0, seat, x1, seat + 36, 10), "#b5653f", 9);
  const g = p.g;
  g.save();
  g.translate(350 - 300 * k, rope + 18 - (SWING_HIP + 0.12 * HH) * k);
  g.scale(k, k);
  bodySide(new Pen(g), o, { expr, mode: "swing", pose: kick, light, seed: 5, blink });
  g.restore();
  p.line([[350, 20], [x1 - 16, seat + 4]], "#a07a4c", 10);
};

// ---------------- effects ----------------
export const fxNote = (p: Pen, kind: number, col = "#1f2a44") => {
  p.ell(70, 200, 46, 34, col, 8, 0, 360, -20);
  p.stroke([[110, 190], [110, 40]], 14);
  if (kind === 0) p.poly([[110, 40], [170, 70], [170, 110], [110, 82]], col, 8);
  else {
    p.ell(150, 170, 40, 30, col, 8, 0, 360, -20);
    p.stroke([[186, 160], [186, 20]], 14);
    p.poly([[110, 40], [186, 20], [186, 50], [110, 70]], col, 8);
  }
};

/** spark / impact star on a 500 x 500 canvas; t in 0..1 */
export const fxBurst = (p: Pen, t: number, col = "#fff3b0", rays = 10, r0 = 40, r1 = 230) => {
  const c = 250, e = 1 - (1 - t) ** 3;
  for (let i = 0; i < rays; i++) {
    const a = rad((i * 360) / rays + 7 * (i % 2)), ra = r0 + (r1 - r0) * e * (0.75 + 0.25 * (i % 2));
    p.poly([[c + r0 * 0.5 * Math.cos(a + 0.18), c + r0 * 0.5 * Math.sin(a + 0.18)], [c + ra * Math.cos(a), c + ra * Math.sin(a)],
      [c + r0 * 0.5 * Math.cos(a - 0.18), c + r0 * 0.5 * Math.sin(a - 0.18)]], col, Math.max(3, 8 * (1 - t)));
  }
  if (t < 0.5) p.ell(c, c, r0 * (1.4 - t), r0 * (1.4 - t), WHITE, 8);
};

/** water splash crown on an 800 x 800 canvas; t in 0..1 */
export const fxSplash = (p: Pen, t: number) => {
  const c = 400, size = 800, rise = Math.sin(Math.min(1, t * 1.3) * Math.PI);
  const blue = "#bfe8ff", deep = "#6cc0f0";
  if (rise > 0.02) {
    const pts: P2[] = [];
    for (let i = 0; i < 19; i++) {
      const h = (i % 2 ? 260 : 130) * rise * (0.7 + 0.3 * Math.sin(i * 1.7));
      pts.push([c - 330 + (660 * i) / 18, size - 120 - h]);
    }
    p.poly([...pts, [c + 330, size - 90], [c - 330, size - 90]], blue, 10);
    p.ell(c, size - 100, 360, 46, deep, 10);
  }
  for (let i = 0; i < 8; i++) {
    const a = rad(200 + i * 18), d = 120 + 380 * t, y = size - 160 + d * Math.sin(a) + 520 * t * t, r = 26 * (1 - t) + 6;
    if (t > 0.08 && y < size - 40) p.ell(c + d * Math.cos(a), y, r, r * 1.25, blue, 7);
  }
};

/** dust puff on a 300 x 300 canvas; t in 0..1 */
export const fxPuff = (p: Pen, t: number) => {
  for (let i = 0; i < 5; i++) {
    const a = rad(160 + i * 55), d = 40 + 70 * t, r = (34 + 20 * (i % 2)) * (1 - 0.6 * t);
    p.ell(150 + d * Math.cos(a), 180 + d * 0.45 * Math.sin(a), r, r * 0.8, `rgba(238,225,205,${(1 - t).toFixed(3)})`, 0);
  }
};

/** circling stars on a 420 x 210 canvas */
export const fxStars = (p: Pen, t: number) => {
  for (let i = 0; i < 4; i++) {
    const a = t * Math.PI * 2 + (i * Math.PI) / 2, x = 210 + 150 * Math.cos(a), y = 110 + 40 * Math.sin(a), pts: P2[] = [];
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 14 : 34, b = rad(k * 36 - 90); pts.push([x + r * Math.cos(b), y + r * Math.sin(b)]); }
    p.poly(pts, "#ffd84a", 6);
  }
};

/** three jittering strain ticks on a 300 x 300 canvas */
export const fxCreak = (p: Pen, t: number) => {
  const j = 6 * Math.sin(t * 40);
  for (const a of [-30, 0, 30]) {
    const b = rad(a - 90);
    p.stroke([[150 + 70 * Math.cos(b) + j, 230 + 70 * Math.sin(b)], [150 + 100 * Math.cos(b) + 10 + j, 230 + 100 * Math.sin(b)],
      [150 + 130 * Math.cos(b) + j, 230 + 130 * Math.sin(b)]], 10);
  }
};

/** flat water ring (drawn top-down) on a 600 x 600 canvas; t in 0..1 */
export const fxRing = (p: Pen, t: number) => {
  // thin light water rings (white crest, pale blue trailing rings), thinning as they spread
  const g = p.g;
  for (let k = 0; k < 3; k++) {
    const u = t - k * 0.22;
    if (u <= 0 || u >= 1) continue;
    g.beginPath(); g.ellipse(300, 300, 60 + 230 * u, 60 + 230 * u, 0, 0, Math.PI * 2);
    g.strokeStyle = k === 0 ? "#f6fcff" : "#cfe8fa"; g.lineWidth = 9 * (1 - u) + 3; g.stroke();
  }
};

/** text-free sign on a 700 x 520 canvas: "no marching in step on the bridge". A bridge (deck + arch + piers), four
 *  identical pairs of marching legs in the same stride (in step), a bold red X over all of it. */
export const fxSign = (p: Pen) => {
  const g = p.g, RED = "#d42f2f";
  p.poly(rrect(14, 14, 686, 506, 40), "#f6ecd2", 0);
  p.poly(rrect(14, 14, 686, 506, 40), null, 14);
  // bridge: deck, stone arch underneath, two piers
  p.poly(rrect(70, 352, 630, 384, 8), "#8a5a3a", 9);
  g.beginPath(); g.moveTo(112, 470); g.quadraticCurveTo(350, 300, 588, 470);
  g.strokeStyle = INK; g.lineWidth = 16; g.lineCap = "round"; g.stroke();
  for (const x of [88, 612]) p.poly(rrect(x - 16, 384, x + 16, 470, 4), "#8a5a3a", 9);
  // four identical soldiers' legs mid-stride: same leg forward on every one = in step
  for (const x of [150, 278, 406, 534]) {
    p.poly(rrect(x - 30, 150, x + 30, 214, 14), "#357650", 9);                  // coat hem
    p.stroke([[x - 8, 210], [x + 34, 262], [x + 46, 338]], 15, INK);           // front leg
    p.stroke([[x + 6, 210], [x - 12, 274], [x - 36, 336]], 15, INK);           // back leg
    p.poly(rrect(x + 30, 330, x + 74, 350, 9), INK, 0);                          // boots point forward
    p.poly(rrect(x - 52, 328, x - 8, 348, 9), INK, 0);
  }
  // big red X
  for (const [a, b] of [[[96, 70], [604, 452]], [[604, 70], [96, 452]]] as [[number, number], [number, number]][]) {
    p.stroke([a, b], 58, "#ffffff");
    p.stroke([a, b], 42, RED);
  }
};

/** soft cartoon cloud on a 600 x 300 canvas */
export const fxCloud = (p: Pen, seed: number) => {
  const blobs: [number, number, number][] = [[150, 190, 80], [250, 150, 105], [360, 160, 95], [450, 195, 70], [300, 210, 90]];
  for (const [x, y, r] of blobs) p.ell(x + ((seed * 37) % 20) - 10, y, r, r * 0.8, "#ffffff", 0);
  p.ell(300, 235, 230, 40, "#ffffff", 0);
};

/** cast shadow on a 128 x 256 canvas: dark soft contact pool at the feet (y 205) and a softer tail that runs up the
 *  canvas = away from the sun, fading with distance; multiply colour (sRGB-encoded linear ratio), white = no change */
export const fxShadow = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 256);
  g.save(); g.filter = "blur(9px)";
  const lg = g.createLinearGradient(0, 205, 0, 22);
  lg.addColorStop(0, mix(col, WHITE, 0.08)); lg.addColorStop(0.55, mix(col, WHITE, 0.3)); lg.addColorStop(1, mix(col, WHITE, 0.85));
  g.fillStyle = lg;
  g.beginPath(); g.moveTo(40, 205); g.bezierCurveTo(36, 120, 46, 50, 64, 30); g.bezierCurveTo(82, 50, 92, 120, 88, 205); g.closePath(); g.fill();
  g.fillStyle = col; g.beginPath(); g.ellipse(64, 205, 30, 17, 0, 0, Math.PI * 2); g.fill();
  g.restore();
};

/** tight contact shadow right under the feet on a 128 x 128 canvas: dark core, short fall-off (multiply colour) */
export const fxContact = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.32, 0.02], [0.5, 0.22], [0.66, 0.58], [0.82, 0.88], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

/** floating wooden plank, side-on, on a 320 x 110 canvas */
export const fxPlank = (p: Pen) => {
  p.poly(rrect(14, 30, 306, 78, 10), "#a8744a", 9);
  p.line([[40, 46], [150, 44], [270, 50]], "#7d5234", 4);
  p.line([[60, 62], [200, 64], [284, 60]], "#7d5234", 4);
  p.dot(36, 54, 5, INK); p.dot(284, 54, 5, INK);
};

/** floating marching drum (no text) on a 260 x 240 canvas: white shell, red hoops, ink zig-zag cord */
export const fxDrum = (p: Pen) => {
  p.poly(rrect(40, 70, 220, 190, 16), "#f1ece0", 9);
  p.poly(rrect(32, 58, 228, 86, 12), "#c9373a", 8);
  p.poly(rrect(32, 176, 228, 204, 12), "#c9373a", 8);
  p.line([[52, 88], [82, 172], [112, 88], [142, 172], [172, 88], [202, 172]], INK, 6);
  p.ell(130, 58, 98, 18, "#f7f3ea", 8);
};

/** soft ground contact blob on a 128 x 128 canvas, multiply colour (sRGB-encoded linear ratio) in the centre */
export const fxBlob = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  // soft contact shadow: flat core, then a long smooth (roughly gaussian) fall-off to white = no change
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.5, 0.04], [0.64, 0.18], [0.76, 0.42], [0.87, 0.72], [0.95, 0.92], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};
