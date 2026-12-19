// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact,
  Outfit, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, clamp01, beatLocal, ramp, V3 } from "./story";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};


// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};
export type Stage = { places: Place[]; fx: FxPlace[] };

// ---------------- tokoh Ep.29 Kopi Cibulao (bean-head, outline plum) -------
// AUDIT TARGET: bibit masuk lubang + tanah ditimbun ke akar; bundle daun
// pisang diserahkan/dibawa/naik angkot; buah kopi dipetik dari cabang ke
// keranjang; bibit diserahkan ke tetangga lalu ditanamnya; akar menahan
// tanah + hujan meresap di cross-section; piala diserahkan ke tangan Bu
// Partini. Nol barisan menghadap kamera, nol tangan ke atas seragam.
const PLANT: V3 = [0.3, 0, 2.6]; // titik tanam bekas longsor

const PARTINI: Outfit = { jacket: "#3f7a6e", dress: "#4c8a7a", gamis: true, hijab: "#f2e3c2", pants: "#37404d", boots: "#4a3426", skin: "#f5c9a0" };
const SUAMI: Outfit = { jacket: "#8a6a42", pants: "#4c463c", boots: "#3a2e22", hat: "cap", cap: "#5d6e4a", skin: "#c99067", belt: null };
const KERABAT: Outfit = { jacket: "#7a5a3a", pants: "#3e4a3a", boots: "#4a3426", hat: "peci", skin: "#c99067", belt: null };
const ANAK: Outfit = { jacket: "#d9a441", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#c2453a", skin: "#f5c9a0", build: "kid", belt: null };
const JURI: Outfit = { jacket: "#37404d", vest: "#2c333e", pants: "#2b2b33", boots: "#1d1d24", hat: "hair", hair: "#241a12", skin: "#ecd0b6", belt: null };
const JURI2: Outfit = { jacket: "#6e4a5e", dress: "#7d5a6e", gamis: true, hijab: "#e8dcc8", pants: "#4a3b44", boots: "#2b2b33", skin: "#ffe2c2" };
const WARGA_O: Outfit[] = [
  { jacket: "#5d7a3a", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#37404d", skin: "#f5c9a0", belt: null },
  { jacket: "#a84a6e", dress: "#c25a7a", gamis: true, hijab: "#f7e8ee", pants: "#5a3b4a", boots: "#4a3426", skin: "#ffe2c2" },
  { jacket: "#b5653f", pants: "#4a4a3a", boots: "#4a3426", hat: "peci", skin: "#c99067", belt: null },
  { jacket: "#3f6fb5", pants: "#37404d", boots: "#2b2b33", hat: "hair", hair: "#2a201a", skin: "#ecd0b6", belt: null },
  { jacket: "#8c6a3a", dress: "#a8845a", gamis: true, hijab: "#d9c8e8", pants: "#4a3b2a", boots: "#4a3426", skin: "#f5c9a0" },
  { jacket: "#d9a441", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#a84a3a", skin: "#c99067", belt: null },
  { jacket: "#7b5ac9", dress: "#8c6ad8", gamis: true, hijab: "#e8e2f5", pants: "#4a3b5e", boots: "#4a3426", skin: "#ffe2c2" },
  { jacket: "#8c3b4a", pants: "#37404d", boots: "#2b2b33", hat: "peci", skin: "#f5c9a0", belt: null },
];

type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false) => {
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  blob(out, x, y, z, scale);
};
const partini = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.96, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 31, o: PARTINI, okey: "partini" }, x, y, z, fo, scale, mirror);
const suami = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.99, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 32, o: SUAMI, okey: "suami" }, x, y, z, fo, scale, mirror);
const kerabat = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.98, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 33, o: KERABAT, okey: "kerabat" }, x, y, z, fo, scale, mirror);
const anak = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.78, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 34, o: ANAK, okey: "anak" }, x, y, z, fo, scale, mirror);
const juri = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.98, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 35, o: JURI, okey: "juri" }, x, y, z, fo, scale, mirror);
const juri2 = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.94, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 36, o: JURI2, okey: "juri2" }, x, y, z, fo, scale, mirror);
const warga = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.96, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 40 + v, o: WARGA_O[v % WARGA_O.length], okey: "warga" + (v % WARGA_O.length) }, x, y, z, fo, scale, mirror);

// ---------------- properti fx ----------------
const hole = (out: Stage, x: number, z: number, k = 1, y = 0.03, mound = 0) => {
  if (k <= 0.03) return;
  out.fx.push({ key: "hole29", cw: 400, ch: 400, draw: (p) => {
    p.ell(200, 200, 192, 192, "#5c4230", 0);
    p.ell(200, 200, 150, 150, "#33241a", 0);
    p.ell(200, 196, 104, 104, "#1f150f", 0);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2, d = 166 + (i % 3) * 14;
      p.ell(200 + Math.cos(a) * d, 200 + Math.sin(a) * d, 20 + (i % 4) * 6, 13 + (i % 3) * 5, i % 2 ? "#7d5c3e" : "#8f6d48", 0);
    }
  }, x, y, z, w: 1.35 * k, h: 0.9 * k, flat: true });
  if (mound > 0.03) out.fx.push({ key: "mound29", cw: 320, ch: 200, draw: (p) => {
    p.poly([[16, 190], [80, 92], [160, 54], [240, 92], [304, 190]], "#75502f", 6);
    for (let i = 0; i < 18; i++) p.ell(50 + (i * 53) % 220, 96 + (i * 37) % 80, 14 + (i % 3) * 6, 9 + (i % 2) * 5, i % 2 ? "#8f6d48" : "#5c4230", 0);
  }, x: x + 0.55 * k, y: y + 0.2 * mound, z: z + 0.28, w: 1.05 * k, h: 0.55 * mound });
};
/** bongkahan tanah muncrat SEKALI per hantaman: ph 0 = bilah kena tanah,
 *  ph 1 = bongkahan jatuh kembali di sekitar lubang. Bukan partikel loop. */
const dirt = (out: Stage, ph: number, x: number, y: number, z: number, k = 1) => {
  if (ph <= 0 || ph >= 1) return;
  for (let i = 0; i < 12; i++) {
    const a = Math.sin(i * 47.3), b = Math.cos(i * 31.7);
    out.fx.push({ key: "dirt29", cw: 60, ch: 60, draw: (p) => p.ell(30, 30, 13, 10, i % 2 ? "#75502f" : "#8f6d48", 3),
      x: x + a * 0.42 * ph * k, y: y + (0.85 * ph - 0.95 * ph * ph) * (0.55 + Math.abs(b) * 0.6) * k,
      z: z + 0.08 + b * 0.16 * ph, w: 0.075, h: 0.062, soft: true });
  }
};
const sparkle = (out: Stage, x: number, y: number, z: number, s: number, ph = 0) => {
  const k = 0.65 + 0.35 * Math.sin(ph * Math.PI * 2);
  out.fx.push({ key: "spark29", cw: 120, ch: 120, draw: (p) => {
    p.poly([[60, 4], [70, 50], [116, 60], [70, 70], [60, 116], [50, 70], [4, 60], [50, 50]], "#ffe98a", 4);
    p.ell(60, 60, 11, 11, "#fff6c8", 0);
  }, x, y, z, w: s * k, h: s * k, soft: true });
};
/** bibit kopi: batang, daun lebar, gumpalan akar tanah di bawah */
const seedling = (out: Stage, x: number, y: number, z: number, s = 0.62, rot = 0) => {
  out.fx.push({ key: "seed29", cw: 300, ch: 380, draw: (p) => {
    p.stroke([[150, 300], [150, 150]], 13, "#5c4630");
    p.stroke([[150, 210], [92, 158]], 9, "#5c4630");
    p.stroke([[150, 188], [210, 132]], 9, "#5c4630");
    for (const [lx, ly, lr, a] of [[92, 140, 52, -32], [212, 116, 56, 30], [150, 92, 58, 0], [108, 196, 42, -42], [196, 178, 44, 40]] as const)
      p.ell(lx, ly, lr, lr * 0.42, "#5a7a52", 6, 0, 360, a);
    for (const [lx, ly, lr, a] of [[96, 136, 34, -32], [208, 112, 36, 30], [150, 88, 38, 0]] as const)
      p.ell(lx, ly, lr, lr * 0.4, "#7d9470", 0, 0, 360, a);
    p.ell(150, 326, 62, 44, "#4c3626", 7); // root ball
    for (let i = 0; i < 8; i++) p.ell(112 + (i * 37) % 78, 306 + (i * 23) % 40, 11, 8, "#6e5238", 0);
    p.stroke([[128, 348], [118, 372]], 6, "#c9b18a");
    p.stroke([[152, 354], [150, 376]], 6, "#c9b18a");
    p.stroke([[176, 348], [188, 370]], 6, "#c9b18a");
  }, x, y, z, w: s, h: s * 1.27, rot });
};
/** ikatan bibit dibungkus daun pisang: gulungan hijau, pucuk bibit di atas */
const bundle = (out: Stage, x: number, y: number, z: number, s = 0.78, rot = 0) => {
  out.fx.push({ key: "bundle29", cw: 340, ch: 420, draw: (p) => {
    for (const [lx, ly, a] of [[118, 66, -28], [170, 44, 0], [224, 66, 28], [142, 92, -14], [202, 92, 14]] as const)
      p.ell(lx, ly, 46, 19, "#5a7a52", 6, 0, 360, a);
    p.stroke([[150, 150], [138, 84]], 9, "#5c4630");
    p.stroke([[176, 150], [182, 72]], 9, "#5c4630");
    p.stroke([[202, 150], [216, 88]], 9, "#5c4630");
    const wrap: [number, number][] = [[96, 138], [244, 138], [228, 356], [196, 398], [144, 398], [112, 356]];
    p.poly(wrap, "#5d8c4e", 8);
    p.clip(wrap, () => {
      for (let i = 0; i < 7; i++) p.stroke([[104 + i * 22, 142], [120 + i * 18, 392]], 7, i % 2 ? "rgba(46,84,40,0.55)" : "rgba(150,190,110,0.5)");
      p.poly([[96, 138], [150, 138], [138, 398], [112, 356]], "rgba(255,246,200,0.20)", 0);
      p.poly([[214, 138], [244, 138], [228, 356], [204, 398]], "rgba(30,58,28,0.30)", 0);
    });
    p.stroke([[100, 196], [240, 196]], 13, "#a8895e"); // tali pengikat
    p.stroke([[106, 300], [234, 300]], 11, "#96784e");
    p.ell(170, 196, 17, 13, "#c9a86a", 5);
  }, x, y, z, w: s, h: s * 1.24, rot });
};
/** tanaman kopi fx: batang bercabang, daun pipih berlapis, buah opsional */
const coffeePlant = (out: Stage, x: number, y: number, z: number, s: number, fruit = 0) => {
  const fk = q(fruit, 4);
  out.fx.push({ key: `coffee29_${fk}`, cw: 420, ch: 460, draw: (p) => {
    p.stroke([[210, 448], [210, 250]], 17, "#5c4630");
    p.stroke([[210, 330], [118, 238]], 12, "#5c4630");
    p.stroke([[210, 306], [306, 212]], 12, "#5c4630");
    p.stroke([[210, 268], [150, 168]], 10, "#5c4630");
    p.stroke([[210, 258], [276, 158]], 10, "#5c4630");
    const leaves: [number, number, number, number][] = [
      [104, 218, 72, -30], [318, 194, 76, 28], [142, 142, 70, -22], [284, 132, 72, 22], [210, 96, 80, 0],
      [128, 292, 60, -38], [300, 272, 62, 36], [176, 196, 62, -10], [250, 190, 62, 12],
    ];
    for (const [lx, ly, lr, a] of leaves) p.ell(lx, ly, lr, lr * 0.4, "#55704c", 7, 0, 360, a);
    for (const [lx, ly, lr, a] of leaves) p.ell(lx - 6, ly - 7, lr * 0.62, lr * 0.26, "#71855f", 0, 0, 360, a);
    if (fk > 0) {
      const n = Math.round(6 + fk * 16);
      for (let i = 0; i < n; i++) {
        const cx = 96 + ((i * 67) % 232), cy = 150 + ((i * 53) % 190);
        p.ell(cx, cy, 15, 15, i % 4 === 3 ? "#8aa84e" : "#b03a30", 5);
        p.ell(cx - 5, cy - 5, 5, 5, "rgba(255,255,255,0.8)", 0);
      }
    }
  }, x, y, z, w: s, h: s * 1.1 });
};
/** cabang kopi close: buah merah bergerombol, satu buah target petik */
const branch = (out: Stage, x: number, y: number, z: number, s: number, picked: boolean) => {
  out.fx.push({ key: `branch29_${picked ? 1 : 0}`, cw: 560, ch: 420, draw: (p) => {
    p.stroke([[26, 356], [210, 268], [400, 168], [536, 84]], 26, "#5c4630");
    p.stroke([[210, 268], [168, 156]], 15, "#5c4630");
    p.stroke([[330, 206], [356, 96]], 14, "#5c4630");
    const leaves: [number, number, number, number][] = [
      [150, 128, 88, -34], [368, 74, 92, 24], [492, 128, 84, 38], [96, 252, 76, -44], [268, 176, 80, -12], [438, 216, 74, 30],
    ];
    for (const [lx, ly, lr, a] of leaves) p.ell(lx, ly, lr, lr * 0.4, "#55704c", 8, 0, 360, a);
    for (const [lx, ly, lr, a] of leaves) p.ell(lx - 8, ly - 9, lr * 0.6, lr * 0.25, "#7d9470", 0, 0, 360, a);
    const cherries: [number, number][] = [[196, 292], [238, 272], [282, 244], [322, 222], [366, 196], [150, 318], [412, 172], [252, 300]];
    cherries.forEach(([cx, cy], i) => {
      if (picked && i === 2) return; // buah target sudah dipetik
      p.ell(cx, cy, 27, 27, i % 4 === 3 ? "#8aa84e" : "#b03a30", 7);
      p.ell(cx - 9, cy - 9, 8, 8, "rgba(255,255,255,0.85)", 0);
    });
  }, x, y, z, w: s, h: s * 0.75 });
};
const cherry = (out: Stage, x: number, y: number, z: number, s = 0.17) => {
  out.fx.push({ key: "cherry29", cw: 100, ch: 100, draw: (p) => {
    p.ell(50, 56, 36, 36, "#b03a30", 7);
    p.ell(38, 42, 11, 11, "rgba(255,255,255,0.85)", 0);
    p.stroke([[50, 24], [62, 6]], 8, "#5c4630");
  }, x, y, z, w: s, h: s });
};
/** keranjang anyaman (panen/petik teh) */
const basket = (out: Stage, x: number, y: number, z: number, s = 0.62, fill: "tea" | "cherry" | "empty" = "empty") => {
  out.fx.push({ key: `basket29_${fill}`, cw: 320, ch: 260, draw: (p) => {
    if (fill !== "empty") for (let i = 0; i < 9; i++) {
      const cx = 70 + (i % 5) * 45, cy = 58 - Math.floor(i / 5) * 22;
      if (fill === "tea") p.ell(cx, cy, 30, 13, i % 2 ? "#7d9470" : "#5a7a52", 5, 0, 360, (i % 3 - 1) * 24);
      else { p.ell(cx, cy, 19, 19, i % 4 === 3 ? "#8aa84e" : "#b03a30", 5); p.ell(cx - 6, cy - 6, 6, 6, "rgba(255,255,255,0.8)", 0); }
    }
    const body: [number, number][] = [[36, 84], [284, 84], [252, 238], [68, 238]];
    p.poly(body, "#a8845a", 8);
    p.clip(body, () => {
      for (let i = 0; i < 6; i++) p.stroke([[30, 112 + i * 24], [290, 112 + i * 24]], 7, "rgba(110,80,44,0.6)");
      for (let i = 0; i < 9; i++) p.stroke([[56 + i * 27, 84], [72 + i * 22, 238]], 6, "rgba(140,106,60,0.55)");
    });
    p.ell(160, 84, 126, 20, "#c9a86a", 7);
    p.arc(160, 84, 104, 74, 180, 360, 11, "#8a6a44");
  }, x, y, z, w: s, h: s * 0.81 });
};
const sack = (out: Stage, x: number, y: number, z: number, s = 0.72) => {
  out.fx.push({ key: "sack29", cw: 300, ch: 340, draw: (p) => {
    p.poly([[92, 62], [208, 62], [246, 190], [232, 316], [68, 316], [54, 190]], "#c9b18a", 8);
    p.ell(150, 62, 60, 20, "#8a6a44", 7);
    for (let i = 0; i < 12; i++) p.ell(104 + (i * 41) % 96, 46 + (i * 17) % 26, 13, 9, "#6e4630", 4, 0, 360, (i % 3 - 1) * 30);
    p.stroke([[66, 150], [234, 150]], 7, "rgba(140,110,70,0.6)");
    p.stroke([[62, 232], [238, 232]], 7, "rgba(140,110,70,0.6)");
    p.ell(150, 192, 34, 25, "#6e4630", 5, 0, 360, 24); // lambang biji kopi, bukan tulisan
    p.stroke([[138, 172], [162, 212]], 6, "#3c2416");
  }, x, y, z, w: s, h: s * 1.13 });
};
/** tampah biji kopi sangrai */
const tampah = (out: Stage, x: number, y: number, z: number, s = 0.95) => {
  out.fx.push({ key: "tampah29", cw: 440, ch: 240, draw: (p) => {
    p.ell(220, 140, 206, 78, "#c9a86a", 8);
    p.ell(220, 132, 178, 60, "#a8845a", 0);
    for (let i = 0; i < 42; i++) {
      const cx = 76 + ((i * 61) % 290), cy = 96 + ((i * 37) % 74);
      p.ell(cx, cy, 17, 12, i % 3 ? "#6e4630" : "#7d543a", 4, 0, 360, (i % 5 - 2) * 22);
      p.stroke([[cx - 8, cy - 6], [cx + 8, cy + 6]], 4, "#3c2416");
    }
  }, x, y, z, w: s, h: s * 0.55 });
};
/** piala emas kontes (tanpa tulisan) */
const trophy = (out: Stage, x: number, y: number, z: number, s = 0.62, rot = 0) => {
  out.fx.push({ key: "trophy29", cw: 340, ch: 420, draw: (p) => {
    p.arc(66, 128, 44, 58, 90, 270, 17, "#d9a41a");
    p.arc(274, 128, 44, 58, 270, 90, 17, "#d9a41a");
    p.poly([[82, 44], [258, 44], [244, 168], [196, 224], [144, 224], [96, 168]], "#e8b81f", 8);
    p.ell(170, 44, 90, 19, "#f7d24a", 7);
    p.poly([[104, 60], [140, 60], [128, 196], [104, 158]], "rgba(255,240,170,0.65)", 0);
    p.ell(170, 128, 33, 25, "#8a5a2a", 5, 0, 360, 24); // lambang biji kopi
    p.stroke([[158, 108], [182, 148]], 6, "#5c3a1a");
    p.poly([[146, 224], [194, 224], [188, 292], [152, 292]], "#d9a41a", 7);
    p.poly([[104, 292], [236, 292], [248, 344], [92, 344]], "#8a6410", 8);
    p.poly([[92, 344], [248, 344], [248, 374], [92, 374]], "#6e4f0e", 7);
  }, x, y, z, w: s, h: s * 1.24, rot });
};
const cup = (out: Stage, x: number, y: number, z: number, s = 0.34, steam = 0) => {
  const sk = q(steam, 8);
  out.fx.push({ key: `cup29_${sk}`, cw: 240, ch: 240, draw: (p) => {
    if (sk > 0) for (const dx of [-26, 22]) {
      const ph = sk * 40;
      p.stroke([[120 + dx, 78], [104 + dx, 48 - ph * 0.3], [126 + dx, 20 - ph * 0.4]], 9, "rgba(240,246,250,0.85)");
    }
    p.arc(186, 132, 34, 34, 270, 90, 13, "#e8e2d2");
    p.poly([[52, 92], [188, 92], [176, 184], [64, 184]], "#f4efe2", 8);
    p.ell(120, 92, 69, 16, "#4c2e1c", 6);
    p.ell(104, 90, 26, 7, "#8a5f3a", 0);
    p.ell(120, 204, 88, 15, "#e8e2d2", 6);
  }, x, y, z, w: s, h: s });
};
/** angkot tampak samping, pintu geser terbuka opsional */
const angkot = (out: Stage, x: number, y: number, z: number, s: number, doorOpen: boolean) => {
  out.fx.push({ key: `angkot29_${doorOpen ? 1 : 0}`, cw: 760, ch: 420, draw: (p) => {
    p.poly([[36, 300], [36, 150], [120, 84], [560, 84], [672, 150], [724, 210], [724, 300]], "#3f8c82", 9);
    p.poly([[36, 252], [724, 252], [724, 300], [36, 300]], "#2f6e66", 0);
    p.poly([[36, 150], [120, 84], [560, 84], [672, 150]], "#57a89c", 0);
    // jendela penumpang + kaca depan
    for (const wx of [86, 206, 446, 556]) {
      p.poly([[wx, 116], [wx + 92, 116], [wx + 92, 196], [wx, 196]], "#b8d8e4", 7);
      p.poly([[wx + 10, 196], [wx + 44, 116], [wx + 66, 116], [wx + 32, 196]], "rgba(255,255,255,0.5)", 0);
    }
    p.poly([[640, 150], [700, 204], [640, 204]], "#b8d8e4", 7);
    // pintu geser tengah
    if (doorOpen) {
      p.poly([[322, 108], [428, 108], [428, 300], [322, 300]], "#24302e", 8);
      p.poly([[428, 108], [470, 108], [470, 300], [428, 300]], "#357a70", 7);
      p.poly([[436, 122], [462, 122], [462, 196], [436, 196]], "#9fc4d4", 5);
    } else {
      p.poly([[322, 108], [428, 108], [428, 300], [322, 300]], "#47988c", 8);
      p.poly([[338, 122], [412, 122], [412, 196], [338, 196]], "#b8d8e4", 6);
      p.stroke([[398, 224], [398, 252]], 10, "#24302e");
    }
    p.ell(706, 238, 17, 13, "#ffe98a", 6); // lampu depan
    p.poly([[724, 282], [744, 282], [744, 312], [724, 312]], "#37404d", 6);
    p.poly([[16, 282], [38, 282], [38, 312], [16, 312]], "#37404d", 6);
    for (const wx of [150, 596]) {
      p.ell(wx, 318, 56, 56, "#2b2b33", 8);
      p.ell(wx, 318, 26, 26, "#c9ccd2", 6);
      p.ell(wx, 318, 9, 9, "#6e7278", 0);
    }
  }, x, y, z, w: s, h: s * 0.55 });
};
const rain = (out: Stage, t: number, x: number, y: number, z: number, w: number, h: number) => {
  const ph = q((t * 1.6) % 1, 12);
  out.fx.push({ key: `rain29_${ph}`, cw: 700, ch: 700, draw: (p) => {
    for (let i = 0; i < 110; i++) {
      const rx = (i * 67) % 700, ry = ((i * 113 + ph * 700) % 700);
      p.stroke([[rx, ry], [rx - 9, ry + 38]], 3.5, "rgba(196,224,240,0.55)");
    }
  }, x, y, z, w, h, soft: true });
};
const mist = (out: Stage, x: number, y: number, z: number, w: number, ph = 0) => {
  out.fx.push({ key: "mist29", cw: 600, ch: 200, draw: (p) => {
    for (const [mx, my, mr] of [[150, 110, 130], [300, 92, 160], [452, 112, 128]] as const)
      p.ell(mx + Math.sin(ph) * 18, my, mr, 42, "rgba(244,248,250,0.16)", 0);
  }, x, y, z, w, h: w * 0.33, soft: true });
};
/** gelembung pikiran: ikon akar mengikat gumpalan tanah (tanpa tulisan) */
const thought = (out: Stage, x: number, y: number, z: number, s = 1.05) => {
  out.fx.push({ key: "thought29", cw: 420, ch: 360, draw: (p) => {
    for (const [cx, cy, r] of [[120, 150, 92], [230, 108, 108], [322, 156, 84], [210, 196, 104]] as const)
      p.ell(cx, cy, r, r * 0.82, "#ffffff", 0);
    p.arc(210, 150, 168, 118, 0, 360, 7, "rgba(36,23,38,0.55)");
    p.ell(96, 300, 26, 21, "#ffffff", 6);
    p.ell(58, 338, 15, 12, "#ffffff", 5);
    // bibit + akar mencengkeram tanah di dalam gelembung
    p.stroke([[210, 168], [210, 92]], 11, "#5c4630");
    p.ell(168, 78, 48, 20, "#5a7a52", 6, 0, 360, -28);
    p.ell(254, 74, 50, 21, "#71855f", 6, 0, 360, 26);
    p.ell(210, 206, 86, 52, "#75502f", 7);
    for (const [rx, ry] of [[150, 238], [182, 254], [216, 258], [250, 248], [276, 226]] as const)
      p.stroke([[210, 168], [(210 + rx) / 2, 204], [rx, ry]], 8, "#c9b18a");
    for (let i = 0; i < 7; i++) p.ell(156 + (i * 31) % 112, 188 + (i * 23) % 44, 12, 9, "#8f6d48", 0);
  }, x, y, z, w: s, h: s * 0.86 });
};
/** cross-section: akar kopi menahan tanah + tetes hujan meresap pelan */
const rootCross = (out: Stage, t: number, x: number, y: number, z: number, s: number) => {
  const ph = q((t * 0.55) % 1, 16);
  out.fx.push({ key: `roots29_${ph}`, cw: 560, ch: 620, draw: (p) => {
    // tanaman di permukaan (atas kartu)
    p.stroke([[280, 150], [280, 58]], 15, "#5c4630");
    for (const [lx, ly, lr, a] of [[196, 62, 76, -28], [366, 58, 78, 26], [280, 30, 80, 0], [222, 108, 60, -36], [342, 106, 62, 34]] as const)
      p.ell(lx, ly, lr, lr * 0.4, "#55704c", 7, 0, 360, a);
    // akar utama + cabang mencengkeram bongkahan tanah
    const roots: [number, number][] = [[120, 330], [172, 430], [238, 520], [322, 526], [392, 436], [448, 336], [280, 420]];
    for (const [rx, ry] of roots) {
      p.stroke([[280, 150], [(280 + rx) / 2 + (rx < 280 ? -24 : 24), (150 + ry) / 2], [rx, ry]], 13, "#a8895e");
      p.stroke([[280, 150], [(280 + rx) / 2 + (rx < 280 ? -24 : 24), (150 + ry) / 2], [rx, ry]], 6, "#c9b18a");
    }
    for (const [cx, cy, r] of [[150, 352, 44], [238, 452, 52], [348, 458, 50], [430, 356, 42], [280, 338, 46]] as const) {
      p.ell(cx, cy, r * 1.08, r * 0.68, "#63482e", 6);
      p.ell(cx - r * 0.35, cy - r * 0.18, r * 0.55, r * 0.24, "#7d5c3e", 0);
      p.ell(cx + r * 0.5, cy + r * 0.22, r * 0.42, r * 0.2, "#543c26", 0);
    }
    // tetes hujan: jatuh ke permukaan lalu meresap pelan ke dalam tanah
    for (let i = 0; i < 9; i++) {
      const dx = 66 + i * 54, fall = (ph + i / 9) % 1;
      if (fall < 0.45) { // di udara menuju daun/tanah
        const dy = 8 + fall * 300;
        p.stroke([[dx, dy], [dx - 7, dy + 34]], 7, "rgba(150,200,232,0.9)");
      } else { // meresap: titik biru turun pelan di sela akar
        const dy = 168 + (fall - 0.45) * 560;
        p.ell(dx, dy, 10, 14, "rgba(110,180,224,0.85)", 0);
      }
    }
  }, x, y, z, w: s, h: s * 1.11 });
};
const stump = (out: Stage, x: number, y: number, z: number, s = 0.55) => {
  out.fx.push({ key: "stump29", cw: 240, ch: 200, draw: (p) => {
    p.poly([[66, 196], [80, 74], [160, 74], [176, 196]], "#7d5c3e", 8);
    p.ell(120, 74, 42, 16, "#d9bd8f", 7);
    p.arc(120, 74, 26, 10, 0, 360, 5, "#a8845a");
    p.arc(120, 74, 13, 5, 0, 360, 4, "#a8845a");
    p.stroke([[84, 120], [78, 186]], 7, "#5c4630");
    p.stroke([[156, 118], [164, 184]], 7, "#5c4630");
  }, x, y, z, w: s, h: s * 0.83 });
};
const cracks = (out: Stage, x: number, y: number, z: number, s: number) => {
  out.fx.push({ key: "cracks29", cw: 500, ch: 300, draw: (p) => {
    const lines: [number, number][][] = [
      [[30, 60], [140, 96], [220, 82], [330, 130], [470, 112]],
      [[90, 210], [190, 168], [300, 206], [420, 176]],
      [[160, 30], [196, 110], [176, 200], [230, 272]],
      [[340, 40], [322, 128], [368, 216], [340, 282]],
    ];
    for (const l of lines) p.stroke(l, 9, "rgba(52,36,24,0.85)");
  }, x, y, z, w: s, h: s * 0.6, flat: true });
};
const mudflow = (out: Stage, t: number, x: number, y: number, z: number, s: number) => {
  const ph = q((t * 0.8) % 1, 12);
  out.fx.push({ key: `mud29_${ph}`, cw: 420, ch: 620, draw: (p) => {
    for (let i = 0; i < 9; i++) {
      const mx = 44 + (i % 5) * 84, my = ((i * 131 + ph * 620) % 620);
      p.ell(mx, my, 17, 105, i % 2 ? "rgba(101,72,44,0.6)" : "rgba(84,58,36,0.6)", 0);
      p.ell(mx - 5, my - 34, 8, 52, "rgba(150,116,78,0.5)", 0);
    }
  }, x, y, z, w: s, h: s * 1.45, flat: true, soft: true });
};
const sunRays = (out: Stage, x: number, y: number, z: number, s: number, ph = 0) => {
  out.fx.push({ key: "rays29", cw: 600, ch: 600, draw: (p) => {
    for (let i = 0; i < 5; i++) {
      const rx = 90 + i * 112 + Math.sin(ph + i) * 8;
      p.poly([[rx, 0], [rx + 44, 0], [rx - 90, 600], [rx - 150, 600]], "rgba(255,238,180,0.09)", 0);
    }
  }, x, y, z, w: s, h: s, soft: true });
};
/** Urutan menggali BERTUJUAN (bukan loop mukul-mukul): sejumlah hantaman
 *  terhitung di jendela [a,b] progres beat — angkat pelan, hujam cepat,
 *  diam mencungkil, angkat tanah — lalu BERHENTI, cangkul istirahat.
 *  depth = lubang terbentuk bertahap SESUDAH tiap hantaman (sebab-akibat);
 *  burst = fase muncrat tanah tepat sesudah bilah kena titik gali. */
const digSeq = (u: number, a: number, b: number, strikes = 3) => {
  if (u <= a) return { k: 0.3, depth: 0, burst: 0, done: 0 };
  if (u >= b) return { k: 0.55, depth: 1, burst: 0, done: ramp(u, b, 0.08) };
  const cyc = (u - a) / (b - a) * strikes;
  const i = Math.min(strikes - 1, Math.floor(cyc)), ph = cyc - i;
  let k: number;
  if (ph < 0.42) k = 0.3 - ramp(ph, 0, 0.42) * 0.3;          // angkat overhead pelan
  else if (ph < 0.58) { const q = (ph - 0.42) / 0.16; k = q * q; } // hujam cepat ease-in
  else if (ph < 0.74) k = 1 - ramp(ph, 0.58, 0.16) * 0.1;    // diam di tanah, cungkil
  else k = 0.9 - ramp(ph, 0.74, 0.26) * 0.6;                 // angkat tanah keluar lubang
  const depth = (i + ramp(ph, 0.58, 0.3)) / strikes;
  const burst = ph > 0.58 && ph < 0.95 ? (ph - 0.58) / 0.37 : 0;
  return { k, depth, burst, done: 0 };
};
/** Menyapu/menimbun tanah ke pangkal bibit: bilah rendah menyeret tanah
 *  (bukan menghantam), gundukan tumbuh selama sapuan. */
const backfillK = (u: number, a: number, b: number) => {
  const q = ramp(u, a, b - a);
  const sweep = Math.sin(q * Math.PI * 3) * 0.5 + 0.5;
  return { k: u < a ? 0.55 : u > b ? 0.55 : 0.82 + sweep * 0.16, fill: q };
};
/** baris tanaman kopi fx di lahan/teras (skala tumbuh g) */
const coffeeRows = (out: Stage, g: number, fruit: number, rows: [number, number, number, number, number][]) => {
  for (const [x0, x1, y, z, s] of rows)
    for (let x = x0; x <= x1; x += 1.55)
      coffeePlant(out, x + Math.sin(x * 2.3 + z) * 0.12, y + s * g * 0.55, z, s * g, fruit);
};

/** staging per beat; peta 1:1 baris naskah -> adegan rencana visual. */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const f = Math.round(t * FPS);
  const { u } = beatLocal(f);
  const sway = Math.sin(t * 1.7) * 1.3;

  if (id === 1) {
    // HOOK: tanam bibit di tanah longsor cokelat, tetangga menunjuk +
    // menggeleng (dianggap gila). Bibit turun MASUK lubang, tanah ditimbun.
    hole(out, PLANT[0], PLANT[2], 1, 0.03, ramp(u, 0.55, 0.4));
    const ins = ramp(u, 0.12, 0.5);
    seedling(out, PLANT[0] - 0.12 + ins * 0.12, 0.78 - ins * 0.42, PLANT[2] + 0.32, 0.66);
    partini(out, cam, PLANT[0] - 0.78, PLANT[2] + 0.42, { mode: "stand", expr: "stern", prop: "jangkau",
      facing: 1, look: 1, tilt: 7 + ins * 4, headTilt: 5, blink: lidAt(t, 31) }, 0.97);
    // suami menggali lubang berikutnya: 3 hantaman terhitung, lubang
    // terbentuk sesudah tiap hantaman, lalu cangkul berhenti istirahat.
    const dig = digSeq(u, 0.04, 0.78, 3);
    hole(out, PLANT[0] + 1.15, PLANT[2] - 0.15, 0.25 + dig.depth * 0.7, 0.03, dig.depth * 0.55);
    suami(out, cam, PLANT[0] + 1.38, PLANT[2] + 0.42, { mode: "stand", expr: "stern", prop: ["cangkul", q(dig.k, 60)],
      facing: -1, look: -1, tilt: -4 - dig.k * 7 + dig.done * 3, blink: lidAt(t, 32) }, 0.99, true);
    dirt(out, dig.burst, PLANT[0] + 1.18, 0.1, PLANT[2] - 0.05, 0.9);
    warga(out, cam, 0, PLANT[0] - 1.62, PLANT[2] + 1.15, { mode: "stand", expr: "laugh", prop: "tunjuk",
      facing: 1, look: 1, tilt: 3 + Math.sin(t * 5.2) * 2.6, headTilt: Math.sin(t * 5.2) * 6, blink: lidAt(t, 40) }, 0.95);
    warga(out, cam, 2, PLANT[0] + 2.05, PLANT[2] + 1.5, { mode: "stand", expr: "nervous",
      facing: -1, look: -1, tilt: -3 + Math.sin(t * 4.4 + 1) * 2.2, headTilt: Math.sin(t * 4.4 + 1) * 5, blink: lidAt(t, 42) }, 0.93, true);
  } else if (id === 2) {
    // Aerial Kampung Cibulao: rumah genteng lereng, lahan, sungai di bawah.
    const k = ramp(u, 0, 0.92);
    partini(out, cam, -2.2 + k * 1.7, 6.4 - k * 2.2, { mode: "stroll", phase: (t * 1.8) % 1, expr: "neutral",
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 31) }, 0.92);
    suami(out, cam, 2.9 - k * 1.1, 1.4 + k * 1.2, { mode: "stroll", phase: (t * 1.7 + 0.4) % 1, expr: "neutral",
      prop: ["cangkul", 0.12], facing: -1, look: -1, tilt: -3, blink: lidAt(t, 32) }, 0.94, true);
    warga(out, cam, 4, -2.9, 1.1, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2 + sway, blink: lidAt(t, 44) }, 0.9);
    sparkle(out, -1.6, 0.35, 9.6, 0.5, t * 0.9);
    sparkle(out, 2.4, 0.3, 10.4, 0.42, t * 0.9 + 0.5);
  } else if (id === 3) {
    // Hutan dirambah (tunggul), hujan -> tanah meluncur longsor; lalu
    // kemarau: retak kering. Dua fase dalam satu beat.
    stump(out, -3.4, 0.85, -1.9, 0.7); stump(out, 2.6, 1.3, -4.2, 0.8); stump(out, -1.2, 0.4, 0.6, 0.6);
    stump(out, 4.6, 0.85, -2.1, 0.66); stump(out, -5.8, 1.3, -4.5, 0.85);
    if (u < 0.58) {
      rain(out, t, 0, 3.4, 1.2, 13, 7.5);
      mudflow(out, t, 0.3, 0.07, 3.4, 3.2);
      mudflow(out, t + 0.4, -2.2, 0.06, 1.6, 2.3);
    } else {
      cracks(out, 0.3, 0.06, 2.5, 4.6);
      cracks(out, -2.8, 0.05, 4.6, 3.2);
      sparkle(out, 2.8, 2.6, -1.5, 0.7, t * 0.7);
    }
    warga(out, cam, 3, -4.4, 3.4, { mode: "stroll", phase: (t * 1.9) % 1, expr: "nervous",
      facing: 1, look: 1, tilt: 4, blink: lidAt(t, 43) }, 0.92);
  } else if (id === 4) {
    // Buruh kebun teh: petik pucuk teh, keranjang punggung terisi.
    const pick1 = Math.sin(t * 3.1) * 0.5 + 0.5, pick2 = Math.sin(t * 2.7 + 2) * 0.5 + 0.5;
    partini(out, cam, 3.55, 3.3, { mode: "stand", expr: "neutral", prop: "ulur", facing: 1, look: 1,
      tilt: 4 + pick1 * 2.5, headTilt: 4, blink: lidAt(t, 31) }, 0.97);
    basket(out, 2.9, 0.52, 4.05, 0.58, "tea");
    suami(out, cam, 4.95, 2.15, { mode: "stand", expr: "neutral", prop: "jangkau", facing: -1, look: -1,
      tilt: -4 - pick2 * 2.5, headTilt: 4, blink: lidAt(t, 32) }, 0.99, true);
    basket(out, 5.5, 0.52, 2.95, 0.6, "tea");
    warga(out, cam, 1, 4.72, 4.05, { mode: "stand", expr: "neutral", prop: "ulur", facing: -1, look: -1,
      tilt: -3.5, headTilt: 4, blink: lidAt(t, 41) }, 0.93, true);
    basket(out, 5.95, 0.5, 4.45, 0.55, "tea");
  } else if (id === 5) {
    // Lereng Temanggung hijau kopi berbaris; Bu Partini memandang kagum.
    partini(out, cam, -1.15, 3.1, { mode: "stand", expr: "shock", prop: "tunjuk", facing: 1, look: 1,
      tilt: 3, blink: lidAt(t, 31) }, 0.97);
    suami(out, cam, -2.15, 3.55, { mode: "stand", expr: "neutral", facing: 1, look: 1,
      tilt: 2.5 + sway, blink: lidAt(t, 32) }, 0.98);
    kerabat(out, cam, 0.15, 3.7, { mode: "stand", expr: "grin", facing: -1, look: -1,
      tilt: -3, blink: lidAt(t, 33) }, 0.96, true);
    sparkle(out, 1.8, 1.9, -1.4, 0.45, t * 1.0);
  } else if (id === 6) {
    // Kepikiran: jongkok pegang tanah/akar, gelembung pikiran akar kopi.
    partini(out, cam, -0.15, 2.75, { mode: "stand", expr: "neutral", prop: "jangkau", facing: 1, look: 1,
      tilt: 10, headTilt: 7, blink: lidAt(t, 31) }, 0.97);
    seedling(out, 0.62, 0.42, 2.85, 0.58);
    hole(out, 0.72, 2.7, 0.72, 0.03, 0.35);
    const th = ramp(u, 0.18, 0.35);
    if (th > 0.04) thought(out, -0.35, 2.15 + Math.sin(t * 1.6) * 0.05, 2.7, 0.55 + th * 0.62);
    suami(out, cam, 0.95, 3.55, { mode: "stand", expr: "neutral", facing: -1, look: -1,
      tilt: -3 + sway, blink: lidAt(t, 32) }, 0.95, true);
  } else if (id === 7) {
    // Minta 50 bibit: kerabat menyerahkan ikatan bibit, suami heran
    // (satu tangan di kepala — hanya dia).
    const hand = ramp(u, 0.25, 0.5);
    kerabat(out, cam, -1.05, 2.8, { mode: "stand", expr: "grin", prop: "ulur", facing: 1, look: 1,
      tilt: 3.5, blink: lidAt(t, 33) }, 0.98);
    partini(out, cam, 0.55, 3.0, { mode: "stand", expr: "grin", prop: "pegang", facing: -1, look: -1,
      tilt: -3.5, blink: lidAt(t, 31) }, 0.97, true);
    bundle(out, -0.42 + hand * 0.72, 1.12, 3.05, 0.72, -0.06 + hand * 0.06);
    suami(out, cam, 1.52, 3.5, { mode: "stand", expr: "shock", prop: "kepala",
      facing: -1, look: -1, tilt: -4, headTilt: -5, blink: lidAt(t, 32) }, 0.98, true);
  } else if (id === 8) {
    // Bibit dibungkus daun pisang (close), lalu dibawa pulang (medium).
    const lift = ramp(u, 0.45, 0.4);
    partini(out, cam, -0.35 + lift * 0.5, 3.0, { mode: lift > 0.6 ? "stroll" : "stand",
      phase: (t * 1.8) % 1, expr: "stern", prop: lift > 0.25 ? "pegang" : "jangkau",
      facing: 1, look: 1, tilt: 8 - lift * 5, headTilt: 5 - lift * 4, blink: lidAt(t, 31) }, 0.98);
    bundle(out, -0.27 + lift * 0.5, 0.52 + lift * 0.62, 3.18, 0.8, -0.1 + lift * 0.1);
    suami(out, cam, -1.65 + lift * 0.55, 3.5, { mode: lift > 0.6 ? "stroll" : "stand",
      phase: (t * 1.8 + 0.5) % 1, expr: "neutral", facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 32) }, 0.97);
    seedling(out, -1.15, 0.34, 2.55, 0.55);
    seedling(out, 1.35, 0.34, 2.45, 0.5);
  } else if (id === 9) {
    // Belasan jam, 7x naik-turun angkutan: angkot berhenti, naik bawa
    // bundle, angkot jalan lagi bundle terlihat di jendela.
    const arrive = ramp(u, 0.02, 0.3), board = ramp(u, 0.38, 0.26), depart = ramp(u, 0.68, 0.3);
    const ax = -7.5 + arrive * 7.1 + depart * 8.5;
    angkot(out, ax, 0.78, 2.55, 5.6, board > 0.02 && depart < 0.25);
    if (board < 0.92) {
      const bx = 1.28 - board * 0.92, by = 0.14 + board * 0.34;
      partini(out, cam, bx, 4.85 - board * 0.9, { mode: board > 0.05 && board < 0.9 ? "stroll" : "stand",
        phase: (t * 1.9) % 1, expr: "stern", prop: "pegang", facing: -1, look: -1, tilt: -3.5,
        blink: lidAt(t, 31) }, 0.96, true, by);
      bundle(out, bx - 0.05, by + 1.05, 4.95 - board * 0.9, 0.66);
      suami(out, cam, 2.12 - board * 1.28, 5.15 - board * 0.85, { mode: board > 0.05 && board < 0.9 ? "stroll" : "stand",
        phase: (t * 1.9 + 0.5) % 1, expr: "neutral", facing: -1, look: -1, tilt: -3,
        blink: lidAt(t, 32) }, 0.97, true, by);
    } else {
      bundle(out, ax - 0.85, 1.32, 2.72, 0.5); // bundle di pangkuan, terlihat jendela
    }
    warga(out, cam, 5, -3.4, 5.0, { mode: "stand", expr: "neutral", facing: 1, look: 1,
      tilt: 2.5 + sway, blink: lidAt(t, 45) }, 0.92, false, 0.14);
  } else if (id === 10) {
    // Sampai rumah: bibit ditanam satu-satu di bawah pohon keras,
    // cangkul kena lubang, tanah ditimbun ke akar.
    // Urutan tanam sebab-akibat: (1) suami menggali lubang sampai
    // terbentuk, (2) Partini menurunkan bibit MASUK lubang itu,
    // (3) suami menyapu tanah menimbun pangkal bibit, gundukan tumbuh.
    const dig = digSeq(u, 0.03, 0.42, 3);
    const ins = ramp(u, 0.46, 0.22);
    const bf = backfillK(u, 0.7, 0.97);
    hole(out, -0.9, 1.7, 0.9, 0.03, 0.8); seedling(out, -0.9, 0.36, 2.0, 0.64); // sudah tertanam
    hole(out, 0.3, 2.6, 0.2 + dig.depth * 0.75, 0.03, dig.depth * 0.5 + bf.fill * 0.45);
    if (u > 0.4) seedling(out, 0.3, 0.78 - ins * 0.42, 2.9, 0.64);
    hole(out, 1.5, 1.9, 0.9, 0.03, 0.8); seedling(out, 1.5, 0.36, 2.2, 0.64); // sudah tertanam
    partini(out, cam, -0.5, 3.05, { mode: "stand", expr: "stern", prop: "jangkau", facing: 1, look: 1,
      tilt: 6 + ins * 5, headTilt: 6, blink: lidAt(t, 31) }, 0.97);
    const hoeK = u < 0.46 ? dig.k : u < 0.7 ? 0.55 : bf.k;
    suami(out, cam, 1.05, 3.0, { mode: "stand", expr: "stern", prop: ["cangkul", q(hoeK, 60)],
      facing: -1, look: -1, tilt: -4 - hoeK * 7, blink: lidAt(t, 32) }, 0.99, true);
    dirt(out, dig.burst, 0.42, 0.1, 2.55, 0.9);
    bundle(out, -1.55, 0.48, 3.2, 0.7, 0.12);
  } else if (id === 11) {
    // Tetangga sayur: bedeng rapi vs keluarga tanam kopi — ditertawakan.
    warga(out, cam, 0, -2.0, 3.75, { mode: "stand", expr: "laugh", prop: "tunjuk", facing: 1, look: 1,
      tilt: 3 + Math.sin(t * 5) * 2.4, headTilt: Math.sin(t * 5) * 6, blink: lidAt(t, 40) }, 0.95);
    warga(out, cam, 4, -2.42, 2.75, { mode: "stand", expr: "laugh", facing: 1, look: 1,
      tilt: 2.5 + Math.sin(t * 4.6 + 2) * 2.2, headTilt: Math.sin(t * 4.6 + 2) * 5, blink: lidAt(t, 44) }, 0.92);
    seedling(out, PLANT[0], 0.38, PLANT[2] + 0.3, 0.68);
    partini(out, cam, PLANT[0] - 0.8, PLANT[2] + 0.45, { mode: "stand", expr: "stern", prop: "jangkau",
      facing: 1, look: 1, tilt: 8, headTilt: 5, blink: lidAt(t, 31) }, 0.97);
    // suami menyapu tanah menimbun pangkal bibit di lubang tanam;
    // gundukan di pangkal tumbuh selama sapuan, lalu cangkul istirahat.
    const bf = backfillK(u, 0.06, 0.72);
    hole(out, PLANT[0], PLANT[2], 1, 0.03, 0.35 + bf.fill * 0.6);
    suami(out, cam, 1.12, 3.05, { mode: "stand", expr: "stern", prop: ["cangkul", q(bf.k, 60)],
      facing: -1, look: -1, tilt: -4 - bf.k * 6, blink: lidAt(t, 32) }, 0.98, true);
  } else if (id === 12) {
    // Kopi tumbuh subur di 1.300 mdpl+: tanaman muda membesar, kabut lereng.
    const g = 0.55 + ramp(u, 0, 0.9) * 0.55;
    coffeeRows(out, g, 0, [[-1.6, 2.2, 0, 1.6, 1.5], [-2.2, 2.8, 0, 3.1, 1.7]]);
    mist(out, -1.2 + Math.sin(t * 0.5) * 0.7, 2.05, -0.4, 6.5, t * 0.7);
    mist(out, 2.4 + Math.cos(t * 0.4) * 0.6, 2.8, -1.8, 7.5, t * 0.6 + 2);
    partini(out, cam, -0.45, 4.05, { mode: "stand", expr: "grin", facing: 1, look: 1,
      tilt: 3, blink: lidAt(t, 31) }, 0.95);
  } else if (id === 13) {
    // 2,5 tahun berbuah: close cabang, tangan memetik buah matang ke keranjang.
    branch(out, 1.14, 1.3, 2.62, 2.05, u > 0.42);
    const drop = ramp(u, 0.56, 0.3);
    if (u <= 0.88) cherry(out,
      0.66 - drop * 0.34, 1.36 - drop * 0.64, 2.95, 0.19);
    basket(out, 0.28, 0.42, 3.25, 0.66, "cherry");
    partini(out, cam, 0.24, 3.05, { mode: "stand", expr: "grin", prop: "ulur", facing: 1, look: 1,
      tilt: 4.5, headTilt: 3, blink: lidAt(t, 31) }, 0.98);
    coffeePlant(out, 2.15, 0.85, 1.7, 1.55, 0.8);
  } else if (id === 14) {
    // Beli ratusan bibit, dibagi ke tetangga: serah satu-satu, tetangga
    // menerima lalu menanam di lahannya.
    const h1 = ramp(u, 0.08, 0.3), h2 = ramp(u, 0.52, 0.3);
    partini(out, cam, -0.55, 3.0, { mode: "stand", expr: "grin", prop: "ulur", facing: 1, look: 1,
      tilt: 3.5, blink: lidAt(t, 31) }, 0.97);
    bundle(out, -1.35, 0.5, 3.35, 0.74, 0.1);
    bundle(out, -1.95, 0.46, 2.8, 0.68, -0.14);
    warga(out, cam, 0, 0.85, 3.15, { mode: "stand", expr: h1 > 0.5 ? "grin" : "neutral",
      prop: h1 > 0.45 ? "pegang" : null, facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 40) }, 0.95, true);
    if (h1 > 0.03 && h1 < 0.98) seedling(out, 0.05 + h1 * 0.62, 1.02, 3.2, 0.58);
    if (h1 >= 0.98) seedling(out, 0.72, 1.02, 3.22, 0.58);
    warga(out, cam, 4, 2.35, 2.45, { mode: "stand", expr: h2 > 0.5 ? "grin" : "neutral",
      prop: h2 > 0.6 ? "jangkau" : null, facing: -1, look: -1, tilt: -3 - h2 * 6, headTilt: h2 * 5,
      blink: lidAt(t, 44) }, 0.93, true);
    hole(out, 1.85, 2.2, 0.8, 0.03, h2 * 0.7);
    if (h2 > 0.55) seedling(out, 1.85, 0.36, 2.48, 0.6);
    suami(out, cam, -1.55, 3.85, { mode: "stroll", phase: (t * 1.7) % 1, expr: "neutral",
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 32) }, 0.95);
  } else if (id === 15) {
    // Anak ikut menanam, kelompok tani hutan terbentuk: aksi beda-beda
    // tersebar di lereng, bukan barisan.
    const dig1 = digSeq(u, 0.03, 0.62, 3), dig2 = digSeq(u, 0.18, 0.8, 3);
    partini(out, cam, -0.7, 3.1, { mode: "stand", expr: "grin", prop: "jangkau", facing: 1, look: 1,
      tilt: 8, headTilt: 5, blink: lidAt(t, 31) }, 0.96);
    hole(out, 0.15, 2.7, 0.9, 0.03, 0.6); seedling(out, 0.15, 0.38, 2.98, 0.62);
    anak(out, cam, 1.15, 3.5, { mode: "stand", expr: "grin", prop: "jangkau", facing: -1, look: -1,
      tilt: -8, headTilt: 5, blink: lidAt(t, 34) }, 0.8, true);
    hole(out, 0.72, 3.15, 0.7, 0.03, 0.5); seedling(out, 0.72, 0.34, 3.4, 0.54);
    // tiap penggali punya titik gali + bibit menunggu di sampingnya;
    // lubang terbentuk sesudah hantaman, lalu cangkul berhenti.
    hole(out, 1.72, 2.05, 0.2 + dig1.depth * 0.7, 0.03, dig1.depth * 0.5);
    seedling(out, 1.95, 0.34, 2.75, 0.56);
    suami(out, cam, 2.28, 2.35, { mode: "stand", expr: "stern", prop: ["cangkul", q(dig1.k, 60)],
      facing: -1, look: -1, tilt: -4 - dig1.k * 7, blink: lidAt(t, 32) }, 0.97, true);
    dirt(out, dig1.burst, 1.78, 0.1, 2.1, 0.85);
    hole(out, -1.62, 1.7, 0.2 + dig2.depth * 0.7, 0.03, dig2.depth * 0.5);
    seedling(out, -1.95, 0.34, 2.4, 0.56);
    warga(out, cam, 0, -2.15, 1.95, { mode: "stand", expr: "stern", prop: ["cangkul", q(dig2.k, 60)],
      facing: 1, look: 1, tilt: 4 + dig2.k * 7, blink: lidAt(t, 40) }, 0.94);
    dirt(out, dig2.burst, -1.58, 0.1, 1.75, 0.85);
    warga(out, cam, 1, -1.42, 4.35, { mode: "stroll", phase: (t * 1.8) % 1, expr: "neutral", prop: "pegang",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 41) }, 0.92);
    bundle(out, -1.44, 1.02, 4.5, 0.62);
    warga(out, cam, 4, 3.05, 3.95, { mode: "stand", expr: "neutral", prop: "siram", facing: -1, look: -1,
      tilt: -4, headTilt: 4, blink: lidAt(t, 44) }, 0.92, true);
    seedling(out, 2.5, 0.36, 3.75, 0.6);
    warga(out, cam, 6, -3.05, 0.95, { mode: "stand", expr: "neutral", prop: "jangkau", facing: 1, look: 1,
      tilt: 7, headTilt: 5, blink: lidAt(t, 46) }, 0.9, false, 0.45);
    seedling(out, -2.45, 0.8, 1.2, 0.56);
  } else if (id === 16) {
    // Agroforestri: kopi di bawah tegakan pohon keras, sinar tembus daun.
    coffeeRows(out, 1, 0.35, [[-2.6, 3.4, 0, 1.5, 1.6], [-3.2, 4.0, 0.45, -1.9, 1.5]]);
    sunRays(out, 0.4, 2.6, 0.9, 6.5, t * 0.8);
    partini(out, cam, -0.95, 3.6, { mode: "stand", expr: "grin", prop: "tunjuk", facing: 1, look: 1,
      tilt: 3.5, blink: lidAt(t, 31) }, 0.96);
    suami(out, cam, 1.42, 3.95, { mode: "stand", expr: "neutral", facing: -1, look: -1,
      tilt: -3 + sway, blink: lidAt(t, 32) }, 0.97, true);
  } else if (id === 17) {
    // Cross-section: akar menahan tanah, daun menutup permukaan,
    // air hujan meresap pelan (tetes masuk tanah, bukan meluncur).
    rain(out, t, 0, 4.6, 0.7, 11, 3.6);
    rootCross(out, t, 0, 1.3, 0.45, 3.1);
  } else if (id === 18) {
    // Lereng menganga pelan-pelan hijau lagi: tanaman membesar menutup
    // tanah cokelat.
    const g = 0.35 + ramp(u, 0.05, 0.85) * 0.85;
    coffeeRows(out, g, 0.25, [[-3.4, 3.6, 0, 1.4, 1.7], [-4.2, 4.4, 0, 3.0, 1.85], [-4.6, 4.8, 0.45, -1.9, 1.6]]);
    partini(out, cam, -2.1, 4.6, { mode: "stand", expr: "relief", facing: 1, look: 1,
      tilt: 2.5 + sway * 0.6, blink: lidAt(t, 31) }, 0.94);
    suami(out, cam, 2.5, 4.8, { mode: "stand", expr: "relief", facing: -1, look: -1,
      tilt: -2.5 + sway * 0.6, blink: lidAt(t, 32) }, 0.95, true);
  } else if (id === 19) {
    // Kontes 2016: juri mencicipi, piala diserahkan ke Bu Partini kaget
    // senang. Meja cangkir, tanpa tulisan/banner.
    cup(out, -1.55, 1.14, 0.95, 0.36, t * 0.8);
    cup(out, -0.55, 1.14, 0.9, 0.36, t * 0.8 + 0.4);
    cup(out, 0.5, 1.14, 0.95, 0.36, t * 0.8 + 0.7);
    tampah(out, 1.55, 1.1, 0.92, 0.85);
    juri2(out, cam, -1.12, 0.05, { mode: "stand", expr: "neutral", prop: "ulur", facing: 1, look: 1,
      tilt: 3, headTilt: 4, blink: lidAt(t, 36) }, 0.94);
    cup(out, -0.86, 1.44 + Math.sin(t * 2.2) * 0.03, 0.32, 0.3, t * 0.8);
    const hand = ramp(u, 0.35, 0.45);
    juri(out, cam, 0.15, 0.05, { mode: "stand", expr: "grin", prop: "ulur", facing: 1, look: 1,
      tilt: 3.5, blink: lidAt(t, 35) }, 0.98);
    partini(out, cam, 1.32, 1.95, { mode: "stand", expr: hand > 0.55 ? "grin" : "shock",
      prop: "pegang", facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 31) }, 0.97, true);
    trophy(out, 0.72 + hand * 0.52, 1.24, 1.15 + hand * 0.75, 0.58, -0.08 + hand * 0.08);
    if (hand > 0.7) sparkle(out, 1.45, 1.95, 2.0, 0.42, t * 1.3);
  } else if (id === 20) {
    // Close piala di tangan Bu Partini + biji sangrai di tampah.
    partini(out, cam, 0.1, 2.05, { mode: "stand", expr: "grin", prop: "pegang", facing: 1, look: 1,
      tilt: 2.5, blink: lidAt(t, 31) }, 1.0);
    trophy(out, 0.16, 0.96, 2.22, 0.64, 0.03);
    sparkle(out, 0.55, 1.78, 2.3, 0.44, t * 1.25);
    sparkle(out, -0.28, 1.55, 2.3, 0.32, t * 1.25 + 0.5);
    suami(out, cam, 1.22, 2.4, { mode: "stand", expr: "grin", prop: "jangkau", facing: -1, look: -1,
      tilt: -3.5, blink: lidAt(t, 32) }, 0.97, true);
    tampah(out, 0.88, 0.7, 2.55, 0.9);
    cup(out, -0.95, 1.14, 0.95, 0.36, t * 0.8);
    cup(out, -1.75, 1.14, 0.9, 0.36, t * 0.8 + 0.5);
  } else if (id === 21) {
    // Aerial ratusan hektare agroforestri: petak kopi di bawah pohon.
    coffeeRows(out, 1, 0.4, [[-6.5, 6.5, 0, 2.2, 1.6], [-7.5, 7.5, 0.45, -1.9, 1.55], [-8, 8, 0.9, -4.4, 1.5], [-8.5, 8.5, 1.35, -6.9, 1.45]]);
    const k = ramp(u, 0, 0.92);
    warga(out, cam, 0, -2.4 + k * 2.0, 5.6 - k * 1.8, { mode: "stroll", phase: (t * 1.8) % 1, expr: "neutral",
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 40) }, 0.9);
    warga(out, cam, 4, 3.1 - k * 1.4, 0.6 + k * 1.1, { mode: "stroll", phase: (t * 1.7 + 0.4) % 1, expr: "neutral",
      facing: -1, look: -1, tilt: -3, blink: lidAt(t, 44) }, 0.88, true);
  } else if (id === 22) {
    // Hulu Ciliwung: sungai jernih, kopi + pohon keras rapat.
    coffeeRows(out, 1.05, 0.5, [[-5.5, 5.5, 0, 2.6, 1.75], [-6.5, 6.5, 0.45, -1.9, 1.6]]);
    sparkle(out, -2.2, 0.32, 9.8, 0.55, t * 0.9);
    sparkle(out, 1.8, 0.28, 10.6, 0.46, t * 0.9 + 0.4);
    sparkle(out, 4.6, 0.34, 9.5, 0.4, t * 0.9 + 0.7);
    partini(out, cam, -1.6, 5.2, { mode: "stand", expr: "relief", facing: 1, look: 1,
      tilt: 2.5 + sway * 0.6, blink: lidAt(t, 31) }, 0.93);
    anak(out, cam, -0.55, 5.6, { mode: "stand", expr: "grin", facing: 1, look: 1,
      tilt: 2.5, blink: lidAt(t, 34) }, 0.78);
  } else if (id === 23) {
    // Warga panen kopi + karung biji, lereng hijau stabil di belakang.
    coffeeRows(out, 1, 0.65, [[-3.8, 3.8, 0.45, -1.9, 1.6]]);
    branch(out, 0.95, 1.3, 2.5, 2.3, u > 0.45);
    partini(out, cam, -0.55, 3.0, { mode: "stand", expr: "grin", prop: "ulur", facing: 1, look: 1,
      tilt: 4, headTilt: 3, blink: lidAt(t, 31) }, 0.97);
    basket(out, -0.15, 0.42, 3.25, 0.68, "cherry");
    const carry = ramp(u, 0.1, 0.75);
    suami(out, cam, 2.35 - carry * 1.05, 3.7, { mode: "stroll", phase: (t * 1.7) % 1, expr: "neutral",
      prop: "pegang", facing: -1, look: -1, tilt: -4, blink: lidAt(t, 32) }, 0.97, true);
    sack(out, 2.3 - carry * 1.05, 0.85, 3.85, 0.66);
    sack(out, 0.95, 0.42, 4.35, 0.72);
    sack(out, 1.68, 0.42, 4.55, 0.68);
    warga(out, cam, 2, -1.85, 3.65, { mode: "stand", expr: "neutral", prop: "jangkau", facing: 1, look: 1,
      tilt: 4, headTilt: 4, blink: lidAt(t, 42) }, 0.93);
    tampah(out, -1.28, 0.72, 3.9, 0.92);
  } else if (id === 24) {
    // Callback: bundle daun pisang bibit di tangan, latar lereng hijau.
    coffeeRows(out, 1, 0.45, [[-3.6, 3.6, 0, 1.3, 1.65], [-4.2, 4.2, 0.45, -1.9, 1.55]]);
    partini(out, cam, -0.1, 3.05, { mode: "stand", expr: "relief", prop: "pegang", facing: 1, look: 1,
      tilt: 3, blink: lidAt(t, 31) }, 0.99);
    bundle(out, 0.02, 0.9, 3.22, 0.78, -0.04);
    sparkle(out, 0.62, 1.85, 3.3, 0.36, t * 1.1);
    suami(out, cam, 0.72, 3.65, { mode: "stand", expr: "smile_closed", facing: -1, look: -1,
      tilt: -2.5 + sway * 0.6, blink: lidAt(t, 32) }, 0.96, true);
  } else if (id === 25) {
    // Slogan golden: keluarga + warga di lereng hijau memandang sungai,
    // kamera glide mundur. Tersebar, menghadap sungai/lereng.
    coffeeRows(out, 1, 0.5, [[-5.5, 5.5, 0, 1.6, 1.7], [-6.5, 6.5, 0.45, -1.9, 1.6]]);
    partini(out, cam, -0.85, 4.5, { mode: "stand", expr: "relief", prop: "pegang", facing: 1, look: 1,
      tilt: 2.5 + sway * 0.6, blink: lidAt(t, 31) }, 0.96);
    bundle(out, -0.78, 0.9, 4.66, 0.62);
    suami(out, cam, 0.35, 4.85, { mode: "stand", expr: "relief", facing: 1, look: 1,
      tilt: 2.2 + sway * 0.6, blink: lidAt(t, 32) }, 0.97);
    anak(out, cam, 1.25, 5.15, { mode: "stand", expr: "grin", facing: -1, look: -1,
      tilt: -2.5, blink: lidAt(t, 34) }, 0.78, true);
    warga(out, cam, 1, -1.26, 5.2, { mode: "stand", expr: "smile_closed", facing: 1, look: 1,
      tilt: 2.2 + sway * 0.6, blink: lidAt(t, 41) }, 0.92);
    warga(out, cam, 0, 2.6, 4.4, { mode: "stand", expr: "neutral", facing: -1, look: -1,
      tilt: -2.2 + sway * 0.6, blink: lidAt(t, 40) }, 0.93, true);
    sparkle(out, -1.8, 0.35, 9.8, 0.5, t * 0.9);
  }
  return out;
};
export { FPS };
