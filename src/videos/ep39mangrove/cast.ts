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
import { FPS, SHOTS, clamp01, beatLocal, ramp } from "./story";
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
let LNAME: "day" | "golden" | "night" = "day";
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
const CONTACT: Record<"day" | "golden" | "night", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33], night: [0.16, 0.17, 0.3] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME !== "golden") {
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

// ---------------- tokoh Ep.39 Mangrove Brebes ----------------
// Pak Mashuri (topi, jaket teal), Bu Murti (hijab), Pak Rusdi (peci,
// mantan kades), warga pesisir, anak, mitra yayasan, pejabat istana.
// Zona aman x +-0.97, fx +-0.92, nol sparkle dekoratif.
const MASHURI: Outfit = { jacket: "#2e7a8a", pants: "#4a4238", boots: "#2b2b33", hat: "cap", cap: "#2e6a4a", skin: "#a8744e", belt: null };
const MURTI: Outfit = { jacket: "#3fae6a", dress: "#2e6a4a", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#e8c45a", skin: "#c99067", gamis: true };
const RUSDI: Outfit = { jacket: "#f2ead8", pants: "#5a4a38", boots: "#4a3426", hat: "peci", skin: "#8a5f3f", build: "stout", moustache: "#3a2a20", belt: null };
const WARGA: Outfit[] = [
  { jacket: "#3a6a9a", pants: "#4a4238", boots: "#2b2b33", hat: "hair", hair: "#241a14", skin: "#8a5f3f", belt: null },
  { jacket: "#c25a3a", dress: "#8a4a3a", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#3a6a9a", skin: "#c99067", gamis: true },
  { jacket: "#5a8a4a", pants: "#37404d", boots: "#2b2b33", hat: "cap", cap: "#37404d", skin: "#a8744e", belt: null },
];
const MITRA: Outfit = { jacket: "#e8843a", pants: "#37404d", boots: "#f4f1ea", hat: "hair", hair: "#241a14", skin: "#c99067", belt: null };
const PEJABAT: Outfit = { jacket: "#37404d", pants: "#2b2b33", boots: "#2b2b33", hat: "peci", skin: "#c99067", belt: null };
const ANAK: Outfit[] = [
  { jacket: "#e2453c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "peci", skin: "#c99067", build: "kid", belt: null },
  { jacket: "#3fae6a", dress: "#2e7a5a", pants: "#37404d", boots: "#f4f1ea", hat: "hair", hair: "#241a14", hijab: "#f2c94c", skin: "#a8744e", build: "kid", gamis: true },
  { jacket: "#f2c94c", pants: "#5a4a38", boots: "#f4f1ea", hat: "cap", cap: "#3a6a9a", skin: "#8a5f3f", build: "kid", belt: null },
  { jacket: "#f4f1ea", pants: "#3b5b9a", boots: "#f4f1ea", hat: "hair", hair: "#241a14", skin: "#c99067", build: "kid", belt: null },
];
type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x0: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false, shadow = true) => {
  const x = Math.max(-0.97, Math.min(0.97, x0));
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  if (shadow) blob(out, x, y, z, scale);
};
const mashuri = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.08, m = false, y = 0) =>
  addPerson(o, c, { i: 510, o: MASHURI, okey: "mashuri39" }, x, y, z, fo, s, m);
const murti = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.04, m = false, y = 0) =>
  addPerson(o, c, { i: 511, o: MURTI, okey: "murti39" }, x, y, z, fo, s, m);
const rusdi = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.06, m = false, y = 0) =>
  addPerson(o, c, { i: 512, o: RUSDI, okey: "rusdi39" }, x, y, z, fo, s, m);
const warga = (o: Stage, c: CamInfo, v: number, x: number, z: number, fo: FrontOpts, s = 1.0, m = false, y = 0) =>
  addPerson(o, c, { i: 520 + v, o: WARGA[v % 3], okey: "warga39_" + (v % 3) }, x, y, z, fo, s, m);
const mitra = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.04, m = false) =>
  addPerson(o, c, { i: 513, o: MITRA, okey: "mitra39" }, x, 0, z, fo, s, m);
const pejabat = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.06, m = false) =>
  addPerson(o, c, { i: 514, o: PEJABAT, okey: "pejabat39" }, x, 0, z, fo, s, m);
const anak = (o: Stage, c: CamInfo, v: number, x: number, z: number, fo: FrontOpts, s = 0.95, m = false, y = 0) =>
  addPerson(o, c, { i: 530 + v, o: ANAK[v % 4], okey: "anak39_" + (v % 4) }, x, y, z, fo, s, m);

// ---------------- fx fisik Ep.39 (nol sparkle) ----------------
/** bibit bakau polibag di genggaman (prop pegang, fx nempel tangan) */
const bibitFx = (out: Stage, x: number, y: number, z: number, s = 0.55) => {
  out.fx.push({ key: "bibit39", cw: 300, ch: 440, draw: (p) => {
    p.poly([[92, 300], [208, 300], [196, 420], [104, 420]], "#2b2b33", 10);
    p.poly([[92, 300], [208, 300], [204, 336], [96, 336]], "#4a4238", 7);
    p.stroke([[150, 300], [150, 150]], 17, "#5d4630");
    for (const [dx, dy, r] of [[-52, 128, 46], [52, 118, 50], [0, 76, 56], [-34, 168, 38], [38, 164, 40]] as const)
      p.ell(150 + dx, dy, r, r * 0.72, "#3f7a44", 8);
    p.ell(150, 108, 34, 26, "#5da355", 6);
  }, x, y, z, w: s, h: s * 1.47 });
};
/** bibit tertanam di lumpur, tumbuh sesuai k (target aksi menancap) */
const bibitTanamFx = (out: Stage, x: number, y: number, z: number, k: number, s = 0.8) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 6);
  out.fx.push({ key: `bibitTanam39_${kk}`, cw: 360, ch: 460, draw: (p) => {
    const g = kk / 6;
    p.ell(180, 428, 150, 30, "rgba(90,72,50,0.85)", 7);
    p.ell(180, 418, 104, 22, "#6b563c", 6);
    const top = 400 - g * 250;
    p.stroke([[180, 410], [184, top + 60]], 20, "#5d4630");
    const r = 26 + g * 52;
    for (const [dx, dy] of [[-0.8, 0.25], [0.8, 0.18], [0, -0.35], [-0.45, 0.62], [0.5, 0.58]] as const)
      p.ell(182 + dx * r, top + dy * r, r * 0.72, r * 0.52, "#3f7a44", 8);
    p.ell(182, top + 8, r * 0.5, r * 0.38, "#5da355", 6);
  }, x, y, z, w: s, h: s * 1.28 });
};
/** ombak pasang: gulungan air + buih, bergerak mendekat */
const ombakFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 2.3) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `ombak39_${k}`, cw: 860, ch: 400, draw: (p) => {
    const lift = Math.sin(k / 6 * Math.PI * 2) * 14;
    // badan ombak: punggung melengkung, bukan trapesium
    p.poly([[6, 392], [30, 300], [110, 208 - lift], [250, 142 - lift], [430, 112 - lift], [610, 132 - lift], [740, 196 - lift], [820, 300], [854, 392]],
      "rgba(64,146,178,0.94)", 12);
    p.poly([[40, 392], [80, 312], [190, 238 - lift], [360, 196 - lift], [560, 204 - lift], [700, 262 - lift], [790, 392]],
      "rgba(104,182,204,0.88)", 0);
    p.poly([[90, 392], [150, 330], [300, 286 - lift], [500, 292 - lift], [660, 336 - lift], [720, 392]],
      "rgba(150,208,220,0.75)", 0);
    // buih di puncak gulungan
    for (let i = 0; i < 13; i++) {
      const px = 90 + i * 58 + (k % 3) * 10;
      const py = 150 - lift + Math.abs(i - 6) * 13 + Math.sin(i * 1.6 + k) * 12;
      p.ell(px, py, 44, 27, "rgba(246,251,249,0.96)", 6);
    }
    for (let i = 0; i < 12; i++) {
      const px = 80 + (i * 61 + k * 31) % 720, py = 322 + (i % 3) * 26;
      p.ell(px, py, 34, 14, "rgba(240,249,247,0.75)", 4);
    }
  }, x, y, z, w: s, h: s * 0.465, soft: true });
};
/** lilin menyala di genggaman (kutipan Mashadi) */
const lilinFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 0.5) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 4);
  out.fx.push({ key: `lilin39_${k}`, cw: 260, ch: 440, draw: (p) => {
    const sway = Math.sin(k / 4 * Math.PI * 2) * 10;
    p.ell(130, 128, 74, 92, "rgba(255,196,80,0.35)", 0);
    p.poly([[130 + sway, 36], [104, 118], [130, 152], [156, 118]], "#ffb84a", 7);
    p.poly([[130 + sway * 0.6, 76], [116, 122], [130, 144], [144, 122]], "#ffe9a8", 5);
    p.stroke([[130, 152], [130, 176]], 8, "#3a2e22");
    p.poly([[92, 176], [168, 176], [168, 410], [92, 410]], "#f4ead2", 10);
    p.poly([[92, 176], [168, 176], [168, 214], [92, 214]], "#e8d8ae", 6);
    p.ell(130, 418, 66, 16, "#8a6a44", 7);
  }, x, y, z, w: s, h: s * 1.69 });
};
/** layar film: gambar bakau + akar + ombak (tanpa tulisan) */
const layarFilmFx = (out: Stage, x: number, y: number, z: number, s = 2.5) => {
  out.fx.push({ key: "layarFilm39", cw: 760, ch: 470, draw: (p) => {
    p.poly([[16, 16], [744, 16], [744, 454], [16, 454]], "#bfe0ea", 12);
    p.poly([[16, 330], [744, 300], [744, 454], [16, 454]], "#5d9db8", 0);
    for (let i = 0; i < 8; i++) p.ell(80 + i * 88, 348 + (i % 2) * 34, 38, 15, "rgba(244,250,248,0.9)", 5);
    for (const tx of [180, 380, 580]) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI + 0.2;
        p.stroke([[tx, 300], [tx + Math.cos(a) * 86, 392]], 13, "#5d4630");
      }
      p.stroke([[tx, 300], [tx, 168]], 24, "#5d4630");
      for (const [dx, dy, r] of [[-62, 138, 58], [62, 128, 62], [0, 88, 70]] as const)
        p.ell(tx + dx, dy, r, r * 0.72, "#3f7a44", 9);
    }
  }, x, y, z, w: s, h: s * 0.62 });
};
/** akar tunjang bakau besar + ombak pecah di depannya */
const akarFx = (out: Stage, x: number, y: number, z: number, s = 1.7) => {
  out.fx.push({ key: "akar39", cw: 700, ch: 560, draw: (p) => {
    p.ell(350, 528, 320, 34, "rgba(90,72,50,0.8)", 7);
    p.stroke([[350, 470], [350, 120]], 44, "#5d4630");
    for (let i = 0; i < 9; i++) {
      const dx = -300 + i * 75;
      p.stroke([[350, 330 - Math.abs(dx) * 0.25], [350 + dx, 520]], 24, "#6b5238");
      p.stroke([[350 + dx * 0.55, 430], [350 + dx * 1.12, 528]], 16, "#5d4630");
    }
    for (const [dx, dy, r] of [[-150, 104, 104], [150, 92, 112], [0, 48, 124], [-80, 168, 82], [88, 162, 86]] as const)
      p.ell(350 + dx, dy, r, r * 0.7, "#3f7a44", 10);
    p.ell(350, 96, 72, 52, "#5da355", 7);
  }, x, y, z, w: s, h: s * 0.8 });
};
const burungFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 0.85) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 4);
  out.fx.push({ key: `burung39_${k}`, cw: 520, ch: 300, draw: (p) => {
    const flap = Math.sin(k / 4 * Math.PI * 2) * 44;
    for (const [bx, by, sc] of [[140, 140, 1], [330, 92, 0.8], [430, 180, 0.66]] as const) {
      p.ell(bx, by, 62 * sc, 34 * sc, "#f4f1ea", 8);
      p.poly([[bx - 12 * sc, by - 8 * sc], [bx - 96 * sc, by - 62 * sc - flap * sc], [bx - 30 * sc, by + 16 * sc]], "#d8d4c8", 8);
      p.poly([[bx + 14 * sc, by - 10 * sc], [bx + 92 * sc, by - 70 * sc - flap * sc], [bx + 34 * sc, by + 14 * sc]], "#e8e2d2", 8);
      p.ell(bx + 66 * sc, by - 18 * sc, 26 * sc, 24 * sc, "#f4f1ea", 7);
      p.poly([[bx + 88 * sc, by - 20 * sc], [bx + 128 * sc, by - 8 * sc], [bx + 88 * sc, by + 2 * sc]], "#e8843a", 6);
      p.dot(bx + 72 * sc, by - 22 * sc, 6 * sc, "#241726");
    }
  }, x, y, z, w: s, h: s * 0.58 });
};
const kuraFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 0.95) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 4);
  out.fx.push({ key: `kura39_${k}`, cw: 560, ch: 320, draw: (p) => {
    const step = Math.sin(k / 4 * Math.PI * 2) * 14;
    for (const [lx, ph2] of [[150, 0], [240, 1], [380, 1], [460, 0]] as const)
      p.stroke([[lx, 238], [lx + (ph2 ? step : -step), 292]], 34, "#5a7a4a");
    p.ell(300, 196, 196, 104, "#4a6a3e", 12);
    p.ell(300, 176, 158, 82, "#5d8448", 9);
    for (const [hx, hy] of [[220, 150], [310, 132], [396, 156], [262, 204], [356, 208]] as const)
      p.ell(hx, hy, 42, 32, "#3f5c34", 7);
    p.ell(512, 206, 40, 34, "#6a9455", 9);
    p.dot(528, 196, 7, "#241726");
    p.stroke([[520, 222], [544, 218]], 7, "#3a4a30");
  }, x, y, z, w: s, h: s * 0.57 });
};
/** karung bibit berpindah tangan */
const karungBibitFx = (out: Stage, x: number, y: number, z: number, s = 0.85) => {
  out.fx.push({ key: "karungBibit39", cw: 440, ch: 460, draw: (p) => {
    p.poly([[86, 150], [354, 150], [384, 420], [56, 420]], "#c9b078", 11);
    p.poly([[86, 150], [354, 150], [362, 212], [78, 212]], "#a8845a", 8);
    for (const px of [140, 220, 300]) {
      p.stroke([[px, 150], [px, 84]], 13, "#5d4630");
      p.ell(px, 66, 40, 30, "#3f7a44", 8);
    }
  }, x, y, z, w: s, h: s * 1.05 });
};
/** tumpukan polibag bibit tumbuh sesuai k */
const tumpukBibitFx = (out: Stage, x: number, y: number, z: number, k: number, s = 1.5) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 8);
  out.fx.push({ key: `tumpukBibit39_${kk}`, cw: 760, ch: 420, draw: (p) => {
    for (let i = 0; i < kk * 2; i++) {
      const px = 90 + (i % 6) * 116, py = 340 - Math.floor(i / 6) * 118;
      p.poly([[px - 42, py], [px + 42, py], [px + 34, py + 74], [px - 34, py + 74]], "#2b2b33", 8);
      p.stroke([[px, py], [px, py - 52]], 11, "#5d4630");
      p.ell(px, py - 72, 38, 28, "#3f7a44", 7);
    }
  }, x, y, z, w: s, h: s * 0.55 });
};
/** batang bakau tumbang ditebang */
const kayuFx = (out: Stage, x: number, y: number, z: number, rot: number, s = 1.6) => {
  out.fx.push({ key: "kayu39", cw: 720, ch: 300, draw: (p) => {
    p.poly([[40, 128], [620, 96], [640, 168], [60, 204]], "#6b5238", 11);
    p.ell(640, 132, 42, 40, "#c9a86a", 9);
    p.ell(640, 132, 24, 22, "#a8845a", 6);
    for (const [dx, dy, r] of [[120, 84, 62], [220, 62, 72], [330, 78, 58]] as const)
      p.ell(dx, dy, r, r * 0.68, "#3f7a44", 9);
    for (let i = 0; i < 5; i++) p.stroke([[80 + i * 40, 190], [50 + i * 46, 262]], 15, "#5d4630");
  }, x, y, z, w: s, h: s * 0.42, rot });
};
/** piagam Kalpataru berpindah tangan */
const piagamFx = (out: Stage, x: number, y: number, z: number, s = 0.8) => {
  out.fx.push({ key: "piagam39", cw: 420, ch: 320, draw: (p) => {
    p.poly([[52, 52], [368, 52], [368, 268], [52, 268]], "#f7f0da", 11);
    p.poly([[52, 52], [368, 52], [368, 92], [52, 92]], "#2e6a4a", 0);
    for (let r = 0; r < 4; r++) p.stroke([[92, 132 + r * 34], [328 - (r % 2) * 56, 132 + r * 34]], 10, "#8a8272");
    p.ell(308, 228, 34, 34, "#e8c45a", 8);
    p.poly([[292, 252], [308, 306], [324, 252]], "#c2453a", 7);
  }, x, y, z, w: s, h: s * 0.76 });
};
/** meja lapak + botol sirup/dodol mangrove */
const lapakFx = (out: Stage, x: number, y: number, z: number, s = 1.35) => {
  out.fx.push({ key: "lapak39", cw: 640, ch: 420, draw: (p) => {
    p.poly([[30, 190], [610, 190], [580, 238], [60, 238]], "#a8845a", 10);
    for (const px of [90, 510]) p.poly([[px, 238], [px + 36, 238], [px + 28, 404], [px + 6, 404]], "#6e4f36", 8);
    const cols = ["#c2453a", "#e8843a", "#3fae6a", "#f2c94c"];
    cols.forEach((col, i) => {
      const px = 120 + i * 92;
      p.poly([[px - 28, 96], [px + 28, 96], [px + 34, 190], [px - 34, 190]], col, 8);
      p.poly([[px - 13, 62], [px + 13, 62], [px + 13, 96], [px - 13, 96]], "#e8c45a", 6);
    });
    for (let i = 0; i < 3; i++) p.ell(500 + (i % 2) * 44, 168 - Math.floor(i / 2) * 40, 34, 26, "#7a4a2e", 8);
  }, x, y, z, w: s, h: s * 0.66 });
};
/** jala + udang hasil tambak terlindung */
const jalaUdangFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 1.25) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 4);
  out.fx.push({ key: `jalaUdang39_${k}`, cw: 620, ch: 440, draw: (p) => {
    const sway = Math.sin(k / 4 * Math.PI * 2) * 12;
    p.poly([[90, 70], [530, 70], [440, 390], [180, 390]], "rgba(190,220,228,0.5)", 10);
    for (let i = 0; i < 7; i++) p.stroke([[120 + i * 64, 76], [200 + i * 38 + sway, 384]], 6, "rgba(90,120,130,0.85)");
    for (let r = 0; r < 5; r++) p.stroke([[104 + r * 18, 120 + r * 58], [516 - r * 18, 120 + r * 58]], 6, "rgba(90,120,130,0.85)");
    for (const [ux, uy] of [[240, 300], [330, 336], [410, 292], [286, 246], [380, 220]] as const) {
      p.arc(ux, uy, 34, 26, 200, 520, 15, "#e8846a");
      p.stroke([[ux + 30, uy - 18], [ux + 62, uy - 44]], 7, "#c96a4a");
      p.dot(ux - 26, uy - 12, 6, "#241726");
    }
  }, x, y, z, w: s, h: s * 0.71 });
};
/** staging per beat Ep.39. Aksi mulai pada kata kunci (fraksi u).
 * Prop serah-terima mulai di tangan pemberi lalu pindah; bibit nempel
 * genggaman / tertanam di target lumpur; ombak kena bibit/tanggul. */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const f = Math.round(t * FPS);
  const { u } = beatLocal(f);
  const stand = (expr: FrontOpts["expr"], prop: FrontOpts["prop"], i: number, facing: -1 | 0 | 1 = 1, tilt = 2, headTilt = 0): FrontOpts =>
    ({ mode: "stand", expr, prop, facing, look: facing, tilt, headTilt, blink: lidAt(t, i) });
  const stroll = (expr: FrontOpts["expr"], prop: FrontOpts["prop"], i: number, facing: -1 | 0 | 1 = 1, ph = 0): FrontOpts =>
    ({ mode: "stroll", phase: (t * 1.65 + ph) % 1, expr, prop, facing, look: facing, tilt: 2, blink: lidAt(t, i) });
  const sit = (expr: FrontOpts["expr"], prop: FrontOpts["prop"], i: number, facing: -1 | 0 | 1 = 1): FrontOpts =>
    ({ mode: "sit", expr, prop, facing, look: facing, tilt: facing * 2, headTilt: 8, blink: lidAt(t, i) });
  const tanam = (expr: FrontOpts["expr"], i: number, facing: -1 | 0 | 1 = 1): FrontOpts =>
    ({ mode: "stand", expr, prop: "jangkau", facing, look: facing, tilt: 7 + Math.sin(t * 3.1 + i) * 2.5, headTilt: 11, blink: lidAt(t, i) });

  if (id === 1) {
    // HOOK: Mashuri menancapkan bibit di lumpur, warga tertawa @dianggap gila
    const ejek = ramp(u, 0.12, 0.3), tumbuh = ramp(u, 0.3, 0.45);
    mashuri(out, cam, -0.42, 4.35, tanam(ejek > 0.4 ? "nervous" : "grin", 510, 1), 1.14);
    bibitTanamFx(out, -0.02, 0.46, 4.75, 0.35 + tumbuh * 0.6, 1.02);
    ombakFx(out, 0.1, 0.62, 3.05, t * 0.5, 2.0);
    warga(out, cam, 0, 0.62, 4.6, stand(ejek > 0.3 ? "laugh" : "neutral", ejek > 0.2 ? "tunjuk" : "pegang", 520, -1, -3, -ejek * 4), 1.06, true);
    warga(out, cam, 2, 0.86, 4.05, stand(ejek > 0.55 ? "laugh" : "neutral", "pegang", 522, -1, -2), 0.96, true);
  } else if (id === 2) {
    // perkenalan: Mashuri jalan bawa bibit lewat gang kampung Pagejugan
    const jalan = ramp(u, 0.05, 0.9);
    const gx = -0.8 + jalan * 1.35;
    mashuri(out, cam, gx, 4.5, stroll("grin", "pegang", 510, 1), 1.12);
    bibitFx(out, gx + 0.02, 0.86, 4.9, 0.52);
    warga(out, cam, 1, 0.84, 4.0, stand("grin", "pegang", 521, -1, -2, 4), 0.96, true);
  } else if (id === 3) {
    // tambak udang hancur: ombak jebol tanggul, Mashuri pegang jala kosong
    const ombak = ramp(u, 0.35, 0.55);
    mashuri(out, cam, -0.55, 4.35, stand(ombak > 0.4 ? "nervous" : "neutral", ["jala", 0.35], 510, 1, 4, 8), 1.12);
    ombakFx(out, 0.45 - ombak * 0.25, 0.78, 3.6, t * 0.7, 2.3);
    warga(out, cam, 0, 0.72, 4.7, stand("nervous", "emberhijau", 520, -1, -3, 7), 1.0, true);
  } else if (id === 4) {
    // 1997 mencari penyebab: Mashuri jongkok periksa tunggul + lumpur
    const periksa = ramp(u, 0.4, 0.45);
    mashuri(out, cam, -0.45, 4.3, stand("neutral", periksa > 0.3 ? "jangkau" : "kepala", 510, 1, 3 + periksa * 5, 6 + periksa * 6), 1.12);
    kayuFx(out, 0.35, 0.38, 4.7, -0.06, 1.35);
    warga(out, cam, 2, 0.8, 4.0, stand("neutral", "pegang", 522, -1, -2, 6), 0.95, true);
  } else if (id === 5) {
    // bakau ditebang habis: warga tebas batang, kayu tumbang @ditebang
    const tebas = ramp(u, 0.3, 0.6);
    warga(out, cam, 0, -0.55, 4.3, stand("neutral", ["parang", (t * 0.9) % 1], 520, 1, 5), 1.1);
    kayuFx(out, 0.32, 0.55 - tebas * 0.18, 4.65, -tebas * 0.16, 1.55);
    warga(out, cam, 2, 0.82, 4.0, stand("grin", "pegang", 522, -1, -2), 0.95, true);
    mashuri(out, cam, -0.88, 4.85, stand("nervous", "pegang", 510, 1, 2, 7), 1.0);
  } else if (id === 6) {
    // tanpa bakau ombak menggerus kampung: warga lari bawa kardus
    const lari = ramp(u, 0.15, 0.8);
    ombakFx(out, 0.15, 0.85, 3.4, t * 0.8, 2.5);
    warga(out, cam, 1, 0.75 - lari * 1.1, 4.65, stroll("nervous", "kardus", 521, -1), 1.02, true);
    anak(out, cam, 0, 0.9 - lari * 0.95, 5.05, stroll("nervous", "pegang", 530, -1, 0.4), 0.92, true);
    mashuri(out, cam, -0.82, 4.3, stand("nervous", "tunjuk", 510, 1, 4, 4), 1.08);
  } else if (id === 7) {
    // 2004 pindah Pandansari: Mashuri+Murti bawa kardus masuk kampung
    const jalan = ramp(u, 0.08, 0.85);
    mashuri(out, cam, -0.85 + jalan * 1.05, 4.5, stroll("grin", "kardus", 510, 1), 1.1);
    murti(out, cam, -0.95 + jalan * 0.95, 5.05, stroll("grin", "pegang", 511, 1, 0.4), 1.02);
    bibitFx(out, -0.93 + jalan * 0.95, 0.84, 5.42, 0.48);
    warga(out, cam, 0, 0.84, 4.05, stand("grin", "ulur", 520, -1, -3, 3), 1.0, true);
  } else if (id === 8) {
    // 1.900 ha tambak jadi lautan: Mashuri tunjuk hamparan air + tiang tenggelam
    const tunjuk = ramp(u, 0.45, 0.4);
    mashuri(out, cam, -0.6, 4.6, stand("nervous", tunjuk > 0.3 ? "tunjuk" : "pegang", 510, 1, 3, 5), 1.14);
    ombakFx(out, 0.35, 0.66, 3.2, t * 0.45, 2.2);
    murti(out, cam, 0.55, 4.85, stand("nervous", "doa", 511, -1, -2, 7), 1.02, true);
  } else if (id === 9) {
    // mengajak menanam: Mashuri serahkan bibit ke warga @mengajak
    const serah = ramp(u, 0.35, 0.5);
    mashuri(out, cam, -0.55, 4.3, stand("grin", serah > 0.8 ? "pegang" : "ulur", 510, 1, 3), 1.12);
    warga(out, cam, 0, 0.5, 4.3, stand("neutral", serah > 0.8 ? "pegang" : "ulur", 520, -1, -3, 4), 1.04, true);
    bibitFx(out, -0.28 + serah * 0.52, 0.88, 4.68, 0.52);
    warga(out, cam, 1, 0.86, 4.9, stand("neutral", "pegang", 521, -1, -2, 5), 0.95, true);
  } else if (id === 10) {
    // dianggap tidak waras: warga tertawa, bibit kecil di tangan Mashuri
    const ejek = ramp(u, 0.25, 0.4);
    mashuri(out, cam, -0.5, 4.35, stand("nervous", "pegang", 510, 1, 3, ejek * 6), 1.12);
    bibitFx(out, -0.48, 0.86, 4.72, 0.5);
    warga(out, cam, 0, 0.45, 4.35, stand(ejek > 0.3 ? "laugh" : "neutral", ejek > 0.2 ? "tunjuk" : "pegang", 520, -1, -3, -ejek * 5), 1.06, true);
    warga(out, cam, 2, 0.85, 4.85, stand(ejek > 0.5 ? "laugh" : "neutral", "pegang", 522, -1, -2), 0.96, true);
    ombakFx(out, 0.05, 0.6, 3.0, t * 0.5, 1.9);
  } else if (id === 11) {
    // lilin: Mashuri pegang lilin menyala senja, Murti mendengar
    const nyala = ramp(u, 0.4, 0.35);
    mashuri(out, cam, -0.42, 4.3, stand("grin", "pegang", 510, 1, 3, -2), 1.14);
    if (nyala > 0.15) lilinFx(out, -0.4, 1.02, 4.68, t * 1.2, 0.46);
    murti(out, cam, 0.42, 4.4, stand("grin", "doa", 511, -1, -2, 4), 1.04, true);
    warga(out, cam, 1, 0.85, 4.95, stand("neutral", "pegang", 521, -1, -2, 5), 0.94, true);
  } else if (id === 12) {
    // 2005 dua puluh lima orang: barisan warga menanam bersama
    const mulai = ramp(u, 0.45, 0.45);
    mashuri(out, cam, -0.72, 4.7, tanam("grin", 510, 1), 1.08);
    bibitTanamFx(out, -0.36, 0.4, 5.05, 0.3 + mulai * 0.55, 0.78);
    for (let i = 0; i < 6; i++) {
      const x = -0.35 + i * 0.27, z = 4.15 + (i % 2) * 0.55;
      warga(out, cam, i, x, z, tanam(i % 2 ? "grin" : "laugh", 520 + i, i < 3 ? 1 : -1), 0.98 - (i % 2) * 0.06, i >= 3);
      bibitTanamFx(out, x + (i < 3 ? 0.3 : -0.3), 0.36, z + 0.38, 0.2 + mulai * 0.6, 0.62);
    }
  } else if (id === 13) {
    // berkubang lumpur menancapkan bibit satu demi satu (ECU aksi)
    const tancap = ramp(u, 0.35, 0.55);
    mashuri(out, cam, -0.5, 4.25, tanam("grin", 510, 1), 1.18);
    bibitTanamFx(out, -0.05, 0.44, 4.7, 0.15 + tancap * 0.8, 0.95);
    warga(out, cam, 1, 0.62, 4.6, tanam("grin", 521, -1), 1.02, true);
    bibitTanamFx(out, 0.28, 0.4, 4.95, 0.1 + tancap * 0.65, 0.72);
  } else if (id === 14) {
    // ombak pasang hanyutkan bibit: ombak kena bibit, bibit miring hanyut
    const datang = ramp(u, 0.2, 0.65);
    ombakFx(out, -0.55 + datang * 0.75, 0.8, 3.9, t * 0.85, 2.45);
    mashuri(out, cam, -0.78, 4.75, stand("nervous", "tunjuk", 510, 1, 4, 6), 1.08);
    bibitTanamFx(out, 0.05 + datang * 0.42, 0.42 - datang * 0.1, 4.85, 0.55, 0.8);
    warga(out, cam, 0, 0.78, 4.35, stand("nervous", "kepala", 520, -1, -3, 8), 1.02, true);
  } else if (id === 15) {
    // menanam lagi tinggal sebelas: Mashuri + dua warga senja
    const lagi = ramp(u, 0.15, 0.5);
    mashuri(out, cam, -0.55, 4.4, tanam("grin", 510, 1), 1.12);
    bibitTanamFx(out, -0.14, 0.42, 4.8, 0.2 + lagi * 0.65, 0.85);
    warga(out, cam, 2, 0.48, 4.55, tanam("neutral", 522, -1), 1.0, true);
    bibitTanamFx(out, 0.16, 0.4, 4.9, 0.15 + lagi * 0.55, 0.7);
    warga(out, cam, 1, 0.86, 5.0, stand("neutral", "pegang", 521, -1, -2, 6), 0.94, true);
    bibitFx(out, 0.84, 0.82, 5.36, 0.46);
  } else if (id === 16) {
    // tidak berhenti, ajak belajar: Mashuri tunjuk layar, warga duduk
    mashuri(out, cam, -0.68, 4.1, stand("grin", "tunjuk", 510, 1, 3, 2), 1.1);
    layarFilmFx(out, 0.18, 2.15, 1.6, 2.15);
    for (let i = 0; i < 4; i++)
      warga(out, cam, i, -0.55 + i * 0.42, 4.95 + (i % 2) * 0.3, sit(i % 2 ? "grin" : "neutral", "pegang", 520 + i, 1), 0.94, false, Math.sin(t * 2.4 + i * 1.7) * 0.025);
  } else if (id === 17) {
    // film dokumenter bakau menahan ombak: layar besar, warga menonton
    layarFilmFx(out, 0, 2.3, 1.7, 2.6);
    mashuri(out, cam, -0.82, 4.35, stand("grin", "tunjuk", 510, 1, 3, -3), 1.04);
    for (let i = 0; i < 5; i++)
      warga(out, cam, i, -0.62 + i * 0.34, 5.0 + (i % 2) * 0.32, sit(i % 2 ? "laugh" : "grin", "pegang", 520 + i, 1), 0.92, false, Math.sin(t * 2.6 + i * 1.4) * 0.025);
  } else if (id === 18) {
    // Pak Rusdi gerakkan warga: Rusdi ajak, warga ikut jalan bawa bibit
    const ikut = ramp(u, 0.4, 0.55);
    rusdi(out, cam, -0.62, 4.35, stand("grin", "tunjuk", 512, 1, 3, 2), 1.1);
    warga(out, cam, 0, 0.15 + ikut * 0.3, 4.55, ikut > 0.25 ? stroll("grin", "pegang", 520, 1) : stand("neutral", "pegang", 520, 1, 2, 5), 1.02);
    bibitFx(out, 0.17 + ikut * 0.3, 0.84, 4.92, 0.48);
    warga(out, cam, 1, 0.72, 4.95, ikut > 0.45 ? stroll("grin", "pegang", 521, 1, 0.4) : stand("neutral", "pegang", 521, 1, 2, 5), 0.96);
    mashuri(out, cam, -0.9, 4.95, stand("laugh", "doa", 510, 1, 2, 4), 1.0);
  } else if (id === 19) {
    // 2008 Yayasan Kehati bermitra: mitra serah karung bibit ke Mashuri
    const serah = ramp(u, 0.45, 0.45);
    mitra(out, cam, -0.55, 4.3, stand("grin", serah > 0.8 ? "pegang" : "ulur", 513, 1, 3), 1.08);
    mashuri(out, cam, 0.5, 4.3, stand("laugh", serah > 0.8 ? "pegang" : "ulur", 510, -1, -3, 4), 1.1, true);
    karungBibitFx(out, -0.26 + serah * 0.5, 0.72, 4.68, 0.8);
    warga(out, cam, 2, 0.88, 4.95, stand("grin", "pegang", 522, -1, -2), 0.94, true);
  } else if (id === 20) {
    // kelompok terbentuk: warga + Mashuri + Rusdi tanam serempak beda fase
    mashuri(out, cam, -0.68, 4.65, tanam("laugh", 510, 1), 1.08);
    rusdi(out, cam, 0.72, 4.5, tanam("grin", 512, -1), 1.04, true);
    for (let i = 0; i < 5; i++) {
      const x = -0.42 + i * 0.26, z = 4.1 + (i % 2) * 0.5;
      warga(out, cam, i, x, z, tanam(i % 2 ? "grin" : "laugh", 520 + i, i < 3 ? 1 : -1), 0.97, i >= 3);
      bibitTanamFx(out, x + (i < 3 ? 0.28 : -0.28), 0.36, z + 0.36, 0.35 + u * 0.55, 0.6);
    }
    bibitTanamFx(out, -0.32, 0.4, 5.0, 0.3 + u * 0.6, 0.75);
  } else if (id === 21) {
    // bibit berdatangan: tumpukan polibag tumbuh, warga angkut karung
    const datang = ramp(u, 0.25, 0.7);
    tumpukBibitFx(out, 0.05, 0.52, 4.55, 0.2 + datang * 0.8, 1.55);
    warga(out, cam, 0, -0.82 + datang * 0.35, 4.85, stroll("grin", "pegang", 520, 1), 1.0);
    karungBibitFx(out, -0.8 + datang * 0.35, 0.7, 5.2, 0.72);
    mashuri(out, cam, 0.8, 4.35, stand("laugh", "tunjuk", 510, -1, -3, 3), 1.06, true);
  } else if (id === 22) {
    // akar rapat menahan lumpur memecah ombak: akar besar + ombak pecah
    const pecah = ramp(u, 0.45, 0.45);
    akarFx(out, 0.05, 0.95, 3.9, 1.85);
    ombakFx(out, -0.15, 0.52, 4.85, t * 0.7, 1.5 - pecah * 0.35);
    mashuri(out, cam, -0.82, 4.8, stand("grin", "tunjuk", 510, 1, 3, 4), 1.04);
    anak(out, cam, 1, 0.82, 4.9, stand("laugh", "pegang", 531, -1, -2, 4), 0.92, true);
  } else if (id === 23) {
    // sedimen terkumpul daratan muncul: bibit alami tumbuh di lumpur baru
    const muncul = ramp(u, 0.35, 0.6);
    mashuri(out, cam, -0.62, 4.55, stand("grin", "tunjuk", 510, 1, 4, 7), 1.1);
    bibitTanamFx(out, -0.1, 0.4, 4.85, 0.2 + muncul * 0.75, 0.9);
    bibitTanamFx(out, 0.48, 0.38, 5.1, 0.1 + muncul * 0.6, 0.72);
    warga(out, cam, 1, 0.84, 4.5, tanam("grin", 521, -1), 0.98, true);
    ombakFx(out, 0.1, 0.55, 3.1, t * 0.45, 1.85);
  } else if (id === 24) {
    // burung migran + kura-kura kembali di hutan bakau (boardwalk)
    const terbang = ramp(u, 0.1, 0.85);
    burungFx(out, -0.75 + terbang * 1.35, 2.15, 3.6, t * 1.6, 1.05);
    kuraFx(out, -0.45 + terbang * 0.85, 0.32, 5.15, t * 0.9, 1.0);
    mashuri(out, cam, 0.68, 4.6, stand("laugh", "tunjuk", 510, -1, -3, -4), 1.06, true, 0.55);
    anak(out, cam, 0, -0.8, 4.85, stand("laugh", "pegang", 530, 1, 2, -4), 0.94, false, 0.55);
  } else if (id === 25) {
    // 4,35 juta bibit: tanam massal pelajar + warga
    const massal = ramp(u, 0.4, 0.55);
    mashuri(out, cam, -0.78, 4.8, tanam("grin", 510, 1), 1.06);
    for (let i = 0; i < 7; i++) {
      const x = -0.55 + i * 0.24, z = 4.05 + (i % 3) * 0.42;
      if (i % 2) anak(out, cam, i, x, z, tanam("grin", 530 + i, i < 4 ? 1 : -1), 0.92, i >= 4);
      else warga(out, cam, i, x, z, tanam("laugh", 520 + i, i < 4 ? 1 : -1), 0.97, i >= 4);
      bibitTanamFx(out, x + (i < 4 ? 0.26 : -0.26), 0.34, z + 0.34, 0.25 + massal * 0.65, 0.58);
    }
  } else if (id === 26) {
    // 250 + 373 hektare: Mashuri tunjuk hamparan hutan dari boardwalk
    const tunjuk = ramp(u, 0.3, 0.5);
    mashuri(out, cam, -0.45, 4.75, stand("laugh", tunjuk > 0.3 ? "tunjuk" : "pegang", 510, 1, 3, -2), 1.14, false, 0.55);
    murti(out, cam, 0.42, 4.9, stand("laugh", "doa", 511, -1, -2, 3), 1.04, true, 0.55);
    anak(out, cam, 2, 0.84, 5.25, stand("grin", "pegang", 532, -1, -2, 4), 0.92, true, 0.55);
    burungFx(out, 0.25, 2.3, 3.4, t * 1.3, 0.9);
  } else if (id === 27) {
    // 623 hektare diselamatkan: kelompok di boardwalk, sabuk hijau
    mashuri(out, cam, -0.55, 4.8, stand("laugh", "ulur", 510, 1, 3, 2), 1.12, false, 0.55);
    rusdi(out, cam, 0.5, 4.7, stand("laugh", "ulur", 512, -1, -3, 2), 1.06, true, 0.55);
    warga(out, cam, 0, -0.9, 5.2, stand("grin", "pegang", 520, 1, 2, 3), 0.98, false, 0.55);
    warga(out, cam, 1, 0.9, 5.25, stand("grin", "pegang", 521, -1, -2, 3), 0.96, true, 0.55);
    anak(out, cam, 1, 0.02, 5.45, stand("laugh", "pegang", 531, 1, 2, 3), 0.92, false, 0.55);
  } else if (id === 28) {
    // Kalpataru Istana: pejabat serah piagam ke Mashuri @menerima
    const serah = ramp(u, 0.55, 0.4);
    pejabat(out, cam, -0.55, 4.3, stand("grin", serah > 0.8 ? "pegang" : "ulur", 514, 1, 3), 1.1);
    mashuri(out, cam, 0.5, 4.3, stand("laugh", serah > 0.8 ? "pegang" : "ulur", 510, -1, -3, 5), 1.12, true);
    piagamFx(out, -0.26 + serah * 0.5, 0.98, 4.68, 0.62);
    murti(out, cam, 0.88, 4.95, stand("laugh", "doa", 511, -1, -2, 4), 0.98, true);
  } else if (id === 29) {
    // desa wisata mangrove: pengunjung masuk gerbang boardwalk
    const masuk = ramp(u, 0.35, 0.6);
    mashuri(out, cam, 0.78, 4.6, stand("laugh", "ulur", 510, -1, -3, 2), 1.08, true, 0.55);
    warga(out, cam, 0, -0.85 + masuk * 0.95, 5.1 - masuk * 0.7, stroll("laugh", "pegang", 520, 1), 1.0 - masuk * 0.12, false, 0.55);
    anak(out, cam, 1, -0.9 + Math.max(0, masuk - 0.25) * 1.0, 5.45 - Math.max(0, masuk - 0.25) * 0.65, stroll("grin", "pegang", 531, 1, 0.4), 0.94, false, 0.55);
    warga(out, cam, 1, 0.35, 4.15, stand("grin", "pegang", 521, -1, -2, 4), 0.95, true, 0.55);
  } else if (id === 30) {
    // menyusuri jembatan kayu bawah bakau: pengunjung jalan boardwalk
    const jalan = ramp(u, 0.05, 0.9);
    warga(out, cam, 2, -0.8 + jalan * 1.35, 4.9 - jalan * 0.55, stroll("laugh", "pegang", 522, 1), 1.02 - jalan * 0.14, false, 0.55);
    anak(out, cam, 3, -0.88 + Math.max(0, jalan - 0.2) * 1.25, 5.35 - Math.max(0, jalan - 0.2) * 0.5, stroll("grin", "pegang", 533, 1, 0.4), 0.94, false, 0.55);
    mashuri(out, cam, 0.82, 4.35, stand("grin", "tunjuk", 510, -1, -3, -3), 1.04, true, 0.55);
    burungFx(out, 0.15, 2.35, 3.5, t * 1.4, 0.85);
  } else if (id === 31) {
    // warung sirup/dodol mangrove: Murti jualan, pembeli serah uang
    const serah = ramp(u, 0.5, 0.42);
    murti(out, cam, -0.58, 4.25, stand("laugh", serah > 0.8 ? "pegang" : "ulur", 511, 1, 3, 3), 1.08);
    lapakFx(out, 0.02, 0.62, 4.85, 1.3);
    warga(out, cam, 1, 0.68, 4.55, stand("grin", serah > 0.8 ? "pegang" : "ulur", 521, -1, -3, 4), 1.02, true);
    anak(out, cam, 0, -0.9, 4.95, stand("grin", "pegang", 530, 1, 2, 4), 0.92);
  } else if (id === 32) {
    // tambak terlindung sabuk hijau: panen udang jala, ombak kecil jauh
    const angkat = ramp(u, 0.4, 0.5);
    mashuri(out, cam, -0.55, 4.4, stand("laugh", ["jala", 0.3 + angkat * 0.6], 510, 1, 4, 6), 1.12);
    jalaUdangFx(out, 0.22, 0.72 + angkat * 0.22, 4.8, t * 0.8, 1.2);
    warga(out, cam, 0, 0.82, 4.7, stand("grin", "emberhijau", 520, -1, -3, 5), 1.0, true);
    ombakFx(out, 0.1, 0.55, 3.0, t * 0.4, 1.7);
  } else if (id === 33) {
    // penutup senja: tanam bibit terakhir, akar menjaga laut
    const tumbuh = ramp(u, 0.45, 0.5);
    mashuri(out, cam, -0.48, 4.55, tanam("laugh", 510, 1), 1.16);
    bibitTanamFx(out, -0.05, 0.44, 4.95, 0.3 + tumbuh * 0.7, 0.95);
    murti(out, cam, 0.55, 4.75, stand("laugh", "doa", 511, -1, -2, 3), 1.04, true);
    anak(out, cam, 1, 0.88, 5.2, stand("grin", "pegang", 531, -1, -2, 4), 0.92, true);
    ombakFx(out, 0.05, 0.58, 3.15, t * 0.4, 1.8);
    burungFx(out, 0.3, 2.25, 3.5, t * 1.2, 0.85);
  }
  for (const fx of out.fx) {
    if (fx.key.startsWith("blob|")) continue;
    fx.x = Math.max(-0.92, Math.min(0.92, fx.x));
  }
  return out;
};
export { FPS };
