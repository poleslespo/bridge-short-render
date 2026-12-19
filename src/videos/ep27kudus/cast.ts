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



// ---------------- tokoh Ep.27 (bean-head, outline plum #241726) ----------------
// AUDIT TARGET: air dari celah fondasi SRC masuk TEPAT ke mulut wadah;
// cangkul menghujam tanah galian; kunci pas menyentuh sambungan pipa dan
// semburan berhenti; kerumunan bubar berjalan ke gerbang/jalan (tujuan jelas).
const SRC: V3 = [0.85, 0.58, 1.76]; // celah fondasi teras
const DIG: V3 = [2.95, 0, 2.5]; // galian samping fondasi kanan

const PEMILIK: Outfit = { jacket: "#1f7a72", pants: "#3b3f52", boots: "#4a3426", hat: "peci", skin: "#f5c9a0", belt: null };
const ISTRI: Outfit = { jacket: "#7b4a8c", dress: "#8c5aa0", gamis: true, hijab: "#e8d8f0", pants: "#5a3b6e", boots: "#4a3426", skin: "#ffe2c2" };
const SOFYAN: Outfit = { jacket: "#8a5a34", pants: "#37404d", boots: "#2b2b33", hat: "peci", skin: "#c99067", belt: null };
const PETUGAS: Outfit = { jacket: "#2f5f9e", vest: "#f08a2c", pants: "#37404d", boots: "#2b2b33", hat: "cap", cap: "#2f5f9e", skin: "#f5c9a0", belt: null };
const PEKERJA: Outfit = { jacket: "#d96c1f", pants: "#4a4a3a", boots: "#2b2b33", hat: "cap", cap: "#b84a12", skin: "#c99067", belt: null };
const WARGA_O: Outfit[] = [
  { jacket: "#5d7a3a", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#37404d", skin: "#f5c9a0", belt: null },
  { jacket: "#a84a6e", dress: "#c25a7a", gamis: true, hijab: "#f7e8ee", pants: "#5a3b4a", boots: "#4a3426", skin: "#ffe2c2" },
  { jacket: "#b5653f", pants: "#4a4a3a", boots: "#4a3426", hat: "peci", skin: "#c99067", belt: null },
  { jacket: "#3f6fb5", pants: "#37404d", boots: "#2b2b33", hat: "hair", hair: "#2a201a", skin: "#ecd0b6", belt: null },
  { jacket: "#2f7a72", dress: "#3f8c82", gamis: true, hijab: "#f2e3c2", pants: "#37404d", boots: "#4a3426", skin: "#f5c9a0" },
  { jacket: "#d9a441", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#a84a3a", skin: "#c99067", belt: null },
  { jacket: "#7b5ac9", dress: "#8c6ad8", gamis: true, hijab: "#e8e2f5", pants: "#4a3b5e", boots: "#4a3426", skin: "#ffe2c2" },
  { jacket: "#8c3b4a", pants: "#37404d", boots: "#2b2b33", hat: "peci", skin: "#f5c9a0", belt: null },
];

type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false) => {
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  blob(out, x, y, z, scale);
};
const pemilik = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.98, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 11, o: PEMILIK, okey: "pemilik" }, x, y, z, fo, scale, mirror);
const istri = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.95, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 12, o: ISTRI, okey: "istri" }, x, y, z, fo, scale, mirror);
const sofyan = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 15, o: SOFYAN, okey: "sofyan" }, x, y, z, fo, scale, mirror);
const petugas = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.99, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 13, o: PETUGAS, okey: "petugas" }, x, y, z, fo, scale, mirror);
const pekerja = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.98, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 16, o: PEKERJA, okey: "pekerja" }, x, y, z, fo, scale, mirror);
const warga = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.96, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 20 + v, o: WARGA_O[v % WARGA_O.length], okey: "warga" + (v % WARGA_O.length) }, x, y, z, fo, scale, mirror);

// ---------------- wadah + air ----------------
type Wadah = "botol" | "jeriken" | "ember" | "galon";
const MOUTH: Record<Wadah, number> = { botol: 0.36, jeriken: 0.46, ember: 0.34, galon: 0.52 };
const drawWadah = (p: Pen, kind: Wadah, fill: number) => {
  const f = clamp01(fill);
  if (kind === "botol") {
    p.poly([[132, 52], [168, 52], [192, 104], [192, 288], [108, 288], [108, 104]], "rgba(190,228,248,0.75)", 6);
    const y = 288 - f * 168;
    p.poly([[114, y], [186, y], [186, 282], [114, 282]], "rgba(96,176,232,0.85)", 0);
    p.poly([[128, 26], [172, 26], [172, 54], [128, 54]], "#e2453c", 5);
    p.stroke([[128, 110], [128, 270]], 9, "rgba(255,255,255,0.8)");
  } else if (kind === "jeriken") {
    p.arc(150, 66, 52, 34, 180, 360, 15, "#c9930a");
    p.poly([[58, 82], [242, 82], [254, 290], [46, 290]], "#f2b81f", 7);
    const y = 290 - f * 180;
    p.poly([[56, y], [244, y], [250, 284], [50, 284]], "rgba(214,150,20,0.6)", 0);
    p.stroke([[86, 100], [82, 270]], 11, "rgba(255,255,255,0.55)");
    p.ell(214, 74, 24, 17, "#e2453c", 5);
    p.stroke([[70, 150], [238, 150]], 6, "rgba(160,105,10,0.5)");
  } else if (kind === "ember") {
    p.arc(150, 92, 92, 62, 180, 360, 9, "#37404d");
    const body: [number, number][] = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; body.push([150 - 104 * (1 - 0.24 * t * t) - Math.sin(t * Math.PI) * 8, 92 + 196 * t]); }
    for (let i = 12; i >= 0; i--) { const t = i / 12; body.push([150 + 104 * (1 - 0.24 * t * t) + Math.sin(t * Math.PI) * 8, 92 + 196 * t]); }
    p.poly(body, "#2f7fc4", 7);
    p.ell(150, 92, 104, 24, "#a8dcf5", 6);
    p.ell(150, 92, 88 * (0.4 + 0.6 * f), 17, "#cdeffb", 0);
    p.arc(150, 190, 96, 20, 15, 165, 9, "#7fc4e8");
  } else {
    p.poly([[112, 44], [188, 44], [238, 116], [244, 290], [56, 290], [62, 116]], "rgba(170,218,245,0.85)", 7);
    const y = 290 - f * 160;
    p.poly([[64, y], [236, y], [240, 284], [60, 284]], "rgba(96,176,232,0.85)", 0);
    for (const ry of [140, 196, 248]) p.arc(150, ry, 88, 16, 12, 168, 8, "rgba(255,255,255,0.6)");
    p.poly([[108, 16], [192, 16], [192, 46], [108, 46]], "#2f7fc4", 6);
  }
};
/** wadah di tanah; (x,z) pusat, mulut di MOUTH[kind] */
const wadah = (out: Stage, kind: Wadah, x: number, z: number, fill: number, sc = 1) => {
  const h = (kind === "galon" ? 0.56 : kind === "jeriken" ? 0.5 : kind === "botol" ? 0.4 : 0.38) * sc;
  const fq = q(clamp01(fill), 20);
  out.fx.push({ key: `wadah${kind}${fq}`, cw: 300, ch: 300, draw: (p) => drawWadah(p, kind, fq),
    x, y: h / 2, z, w: h, h });
};
const drawDrop = (p: Pen) => { p.ell(30, 30, 15, 23, "rgba(110,190,235,0.9)", 0); p.ell(24, 20, 6, 10, "rgba(255,255,255,0.95)", 0); };
/** aliran kontinu dari celah fondasi TEPAT ke mulut wadah + percik kecil */
const stream = (out: Stage, t: number, from: V3, to: V3, k = 1, thick = 1) => {
  if (k <= 0.03) return;
  const n = 40;
  for (let i = 0; i < n; i++) {
    const u = (i / n + t * 1.7) % 1;
    const fall = u * u * (3 - 2 * u);
    const spread = u * u * 0.03;
    const x = from[0] + (to[0] - from[0]) * u + Math.sin(i * 37.7) * spread;
    const y = from[1] + (to[1] - from[1]) * fall + 0.05 * Math.sin(Math.PI * u);
    const z = from[2] + (to[2] - from[2]) * u;
    const s = (0.075 * (1 - u) + 0.04 * u) * thick * (0.45 + 0.55 * k);
    out.fx.push({ key: "drop", cw: 60, ch: 60, draw: drawDrop, x, y, z: z + 0.04, w: s, h: s * (1.3 + 1.1 * u), soft: true });
  }
  for (const off of [0, 0.5]) {
    const ph = q((t * 2.6 + off) % 1, 16);
    out.fx.push({ key: `splashS${ph}`, cw: 300, ch: 200, draw: (p) => {
      for (let i = 0; i < 12; i++) {
        const a = Math.PI * (0.1 + (i / 11) * 0.8);
        const d = 18 + 84 * ph * (0.5 + 0.5 * Math.abs(Math.sin(i * 2.7)));
        p.ell(150 + Math.cos(a) * d, 168 - Math.sin(a) * d * 0.72 + ph * ph * 26, 7 - ph * 2.5, 10 - ph * 4,
          `rgba(150,214,245,${(0.95 - ph * 0.6).toFixed(2)})`, 0);
      }
      p.arc(150, 174, 26 + ph * 56, 8 + ph * 12, 0, 360, 4, `rgba(190,232,250,${(0.8 - ph * 0.65).toFixed(2)})`);
    }, x: to[0], y: to[1] + 0.1, z: to[2] + 0.05, w: 0.62 * k * thick, h: 0.42 * k * thick, soft: true });
  }
};
/** tetes rembesan kecil jatuh dari celah ke genangan */
const drips = (out: Stage, t: number, from: V3, k = 1, n = 7) => {
  for (let i = 0; i < n; i++) {
    const u = (t * 0.9 + i / n) % 1;
    out.fx.push({ key: "drop", cw: 60, ch: 60, draw: drawDrop,
      x: from[0] + Math.sin(i * 41) * 0.02, y: from[1] - u * u * (from[1] - 0.05), z: from[2] + 0.22 * u,
      w: 0.045 * k, h: 0.07 * k, soft: true });
  }
};
/** genangan beriak di tanah */
const puddle = (out: Stage, t: number, x: number, z: number, r: number, y = 0.025) => {
  const ph = q((t * 0.8) % 1, 16);
  out.fx.push({ key: `puddle${ph}`, cw: 400, ch: 400, draw: (p) => {
    p.ell(200, 200, 188, 188, "rgba(96,160,205,0.55)", 0);
    p.ell(200, 200, 150, 150, "rgba(140,200,238,0.5)", 0);
    p.arc(200, 200, 40 + ph * 120, 40 + ph * 120, 0, 360, 7, `rgba(230,248,255,${(0.75 - ph * 0.6).toFixed(2)})`);
    p.arc(200, 200, 20 + ph * 70, 20 + ph * 70, 0, 360, 5, `rgba(255,255,255,${(0.7 - ph * 0.55).toFixed(2)})`);
  }, x, y, z, w: r * 2, h: r * 1.25, flat: true, soft: true });
};
/** semburan pipa bocor: air mancur bertekanan dari retak pipa */
const spray = (out: Stage, t: number, x: number, y: number, z: number, k = 1) => {
  if (k <= 0.03) return;
  const n = 46;
  for (let i = 0; i < n; i++) {
    const u = (i / n + t * 1.9) % 1;
    const ang = Math.sin(i * 53.3) * 0.5;
    const px = x + ang * u * 0.85;
    const py = y + (1.55 * u - 1.75 * u * u) * k;
    const s = (0.05 + 0.045 * u) * (0.5 + 0.5 * k);
    out.fx.push({ key: "drop", cw: 60, ch: 60, draw: drawDrop, x: px, y: Math.max(0.06, py), z: z + 0.16 + Math.cos(i * 31.7) * 0.1 * u,
      w: s, h: s * 1.5, soft: true });
  }
  puddle(out, t, x, z + 0.35, 0.75 * k + 0.2);
};
/** galian: lubang gelap + gundukan tanah + (opsional) pipa terekspos */
const hole = (out: Stage, x: number, z: number, k = 1, pipeK = 0, sprayK = 0, t = 0) => {
  if (k <= 0.03) return;
  out.fx.push({ key: "hole", cw: 400, ch: 400, draw: (p) => {
    p.ell(200, 200, 192, 192, "#4a3626", 0);
    p.ell(200, 200, 158, 158, "#2e2118", 0);
    p.ell(200, 196, 112, 112, "#1d140e", 0);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2, d = 168 + (i % 3) * 14;
      p.ell(200 + Math.cos(a) * d, 200 + Math.sin(a) * d, 20 + (i % 4) * 6, 13 + (i % 3) * 5, i % 2 ? "#6e4f36" : "#7d5c3e", 0);
    }
  }, x, y: 0.03, z, w: 1.9 * k, h: 1.25 * k, flat: true });
  // gundukan tanah galian di samping lubang
  out.fx.push({ key: "mound", cw: 300, ch: 200, draw: (p) => {
    p.poly([[18, 188], [78, 96], [150, 58], [224, 92], [284, 188]], "#6e4f36", 6);
    for (let i = 0; i < 16; i++) p.ell(52 + (i * 47) % 200, 92 + (i * 31) % 84, 13 + (i % 3) * 6, 9 + (i % 2) * 5, i % 2 ? "#7d5c3e" : "#543c28", 0);
  }, x: x + 1.05 * k, y: 0.34 * k, z: z + 0.25, w: 1.25 * k, h: 0.68 * k });
  if (pipeK > 0.03) {
    out.fx.push({ key: "pipeCard", cw: 520, ch: 220, draw: (p) => {
      p.poly([[8, 78], [512, 78], [512, 156], [8, 156]], "#5b7d94", 7);
      p.poly([[8, 78], [512, 78], [512, 104], [8, 104]], "#8fb4c9", 0);
      p.poly([[228, 62], [292, 62], [292, 172], [228, 172]], "#47657c", 6);
      for (const bx of [244, 276]) for (const by of [80, 154]) p.ell(bx, by, 9, 9, "#c9ccd2", 4);
      p.stroke([[248, 66], [262, 92], [254, 116], [270, 140]], 7, "#22303c"); // retak bocor
      p.poly([[8, 140], [512, 140], [512, 156], [8, 156]], "rgba(34,48,60,0.45)", 0);
    }, x, y: 0.3 * pipeK + 0.08, z: z + 0.1, w: 1.85 * pipeK, h: 0.78 * pipeK });
    if (sprayK > 0.03) spray(out, t, x, 0.52, z + 0.1, sprayK);
  }
};
/** partikel tanah beterbangan saat cangkul menghujam */
const dirt = (out: Stage, t: number, x: number, y: number, z: number, k = 1) => {
  for (let i = 0; i < 14; i++) {
    const u = (t * 1.4 + i / 14) % 1;
    out.fx.push({ key: "dirt", cw: 60, ch: 60, draw: (p) => p.ell(30, 30, 13, 10, "#6e4f36", 3),
      x: x + Math.sin(i * 47.3) * 0.55 * u, y: y + (0.75 * u - 0.95 * u * u) * k, z: z + 0.12,
      w: 0.07, h: 0.06, soft: true });
  }
};
/** air naik di cross-section: pipa -> jalur rembesan -> celah fondasi -> permukaan */
const riseWater = (out: Stage, t: number, k = 1) => {
  if (k <= 0.03) return;
  const n = 34;
  for (let i = 0; i < n; i++) {
    const u = (i / n + t * 0.55) % 1;
    const y = 0.45 + u * 2.25;
    const x = -0.25 + Math.sin(u * 9 + i) * 0.07;
    const s = 0.085 * (0.5 + 0.5 * k);
    out.fx.push({ key: "drop", cw: 60, ch: 60, draw: drawDrop, x, y, z: 0.42, w: s, h: s * 1.45, soft: true });
  }
  // semburan kecil di retak pipa + aliran keluar di permukaan
  spray(out, t, -0.25, 0.55, 0.3, 0.55 * k);
  stream(out, t, [-0.25, 2.62, 0.42], [0.55, 2.58, 0.5], k, 0.9);
  puddle(out, t, 0.85, 0.55, 0.8 * k + 0.15, 2.58);
};
const mark = (out: Stage, kind: "check" | "cross" | "q", x: number, y: number, z: number, s = 0.55) => {
  out.fx.push({ key: `mark${kind}`, cw: 200, ch: 200, draw: (p) => {
    if (kind === "check") {
      p.ell(100, 100, 84, 84, "#2f9e5f", 7);
      p.stroke([[52, 104], [86, 138], [150, 62]], 20, "#ffffff");
    } else if (kind === "cross") {
      p.ell(100, 100, 84, 84, "#e2453c", 7);
      p.stroke([[62, 62], [138, 138]], 20, "#ffffff");
      p.stroke([[138, 62], [62, 138]], 20, "#ffffff");
    } else {
      p.ell(100, 100, 84, 84, "#ffd23a", 7);
      const g = p.g; g.fillStyle = "#241726"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = "900 128px Poppins, Arial, sans-serif"; g.fillText("?", 100, 106);
    }
  }, x, y, z, w: s, h: s });
};
/** antrean warga menghadap fondasi, wadah di tangan, bergeser maju pelan */
const queue = (out: Stage, cam: CamInfo, t: number, u: number, n: number, z0 = 3.1, x0 = 0.85) => {
  const props = ["jeriken", "botol", "botol", "jeriken", "botol", "jeriken", "botol", "jeriken"] as const;
  for (let i = 0; i < n; i++) {
    const zz = z0 + i * 0.64 - u * 0.18;
    const xx = x0 + i * 0.4 + Math.sin(i * 2.3) * 0.18;
    warga(out, cam, i, xx, zz, { mode: "stand", expr: i === 0 ? "grin" : "neutral", prop: props[i % props.length],
      facing: -1, look: -1, tilt: -2 + Math.sin(t * 1.6 + i * 1.7) * 1.4, blink: lidAt(t, 20 + i) }, 0.94 - i * 0.012, i % 2 === 0);
  }
};

/** staging per beat; peta 1:1 baris naskah -> adegan. Tokoh menghadap subjek
 *  baris itu (fondasi/wadah/galian/pipa), bukan barisan ke kamera. */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const f = Math.round(t * FPS);
  const { u } = beatLocal(f);
  const sway = Math.sin(t * 1.7) * 1.3;

  if (id === 1) {
    // HOOK: antre botol/jeriken di fondasi, jeriken depan terisi aliran.
    wadah(out, "jeriken", SRC[0], 2.18, 0.25 + u * 0.65);
    stream(out, t, SRC, [SRC[0], MOUTH.jeriken, 2.18], 1, 1.1);
    puddle(out, t, SRC[0], 2.35, 0.85);
    queue(out, cam, t, u, 4, 3.05, 1.6);
    pemilik(out, cam, -0.85, 2.7, { mode: "stand", expr: "nervous", facing: 1, look: 1, tilt: 2.5 + sway, blink: lidAt(t, 11) }, 0.96);
  } else if (id === 2) {
    // Air jernih mengalir terus (golden/siang-malam), tidak ada sumur: aliran
    // tetap deras ke jeriken, warga tetap antre, halaman tanpa sumur.
    wadah(out, "jeriken", SRC[0], 2.18, 0.35 + u * 0.6);
    stream(out, t, SRC, [SRC[0], MOUTH.jeriken, 2.18], 1.15, 1.2);
    puddle(out, t, SRC[0], 2.4, 1.0);
    warga(out, cam, 0, 1.95, 3.7, { mode: "stand", expr: "grin", prop: "botol", facing: 1, look: 1, tilt: 3 + sway, blink: lidAt(t, 20) }, 0.96);
  } else if (id === 3) {
    // Wide dukuh: rumah + tetangga + jalan, antre kecil di halaman.
    stream(out, t, SRC, [SRC[0], 0.1, 2.3], 0.9, 1);
    puddle(out, t, SRC[0], 2.45, 0.9);
    queue(out, cam, t, u, 4, 3.2);
    pemilik(out, cam, -1.7, 1.35, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2 + sway, blink: lidAt(t, 11) }, 0.95, false, 0.28);
    istri(out, cam, -2.25, 1.4, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 1.5 + sway, blink: lidAt(t, 12) }, 0.92, false, 0.28);
    warga(out, cam, 3, 4.6, 6.4, { mode: "stroll", phase: (t * 1.8) % 1, expr: "neutral", prop: "jeriken", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 23) }, 0.94, true);
  } else if (id === 4) {
    // Rembesan kecil: tetes pelan dari celah, genangan mungil, pemilik menunjuk.
    drips(out, t, SRC, 1, 6);
    puddle(out, t, SRC[0], 2.15, 0.34 + u * 0.18);
    pemilik(out, cam, -0.2, 3.3, { mode: "stand", expr: "nervous", prop: "tunjuk", facing: 1, look: 1, tilt: 4, headTilt: 3, blink: lidAt(t, 11) }, 0.97);
  } else if (id === 5) {
    // Aliran makin deras: semburan fondasi membesar, genangan meluas.
    const k = 0.45 + u * 0.85;
    stream(out, t, SRC, [SRC[0] + 0.15, 0.08, 2.55], k, 1.25);
    puddle(out, t, SRC[0] + 0.1, 2.6, 0.55 + u * 0.75);
    pemilik(out, cam, -1.15, 2.9, { mode: "stand", expr: "shock", prop: "tunjuk", facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 11) }, 0.97);
    istri(out, cam, -1.5, 3.35, { mode: "stand", expr: "shock", facing: 1, look: 1, tilt: 2.5 + sway, blink: lidAt(t, 12) }, 0.94);
    warga(out, cam, 2, 1.85, 3.75, { mode: "stand", expr: "shock", prop: "botol", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 22) }, 0.94, true);
  } else if (id === 6) {
    // Warga berbondong-bondong masuk gerbang bawa wadah menuju fondasi.
    stream(out, t, SRC, [SRC[0], MOUTH.jeriken, 2.18], 1, 1.1);
    wadah(out, "jeriken", SRC[0], 2.18, 0.4 + u * 0.5);
    puddle(out, t, SRC[0], 2.45, 0.95);
    const props = ["jeriken", "botol", "galon", "botol", "jeriken", "botol"] as const;
    for (let i = 0; i < 6; i++) {
      const k = ramp(u, i * 0.07, 0.75);
      const x = -2.6 + i * 1.05 + (0.85 - (-2.6 + i * 1.05)) * k * 0.55;
      const z = 7.6 - k * (4.1 - i * 0.32);
      warga(out, cam, i, x, z, { mode: "stroll", phase: (t * 1.9 + i * 0.17) % 1, expr: "grin", prop: props[i],
        facing: x < 0.85 ? 1 : -1, look: x < 0.85 ? 1 : -1, tilt: (x < 0.85 ? 3 : -3), blink: lidAt(t, 20 + i) }, 0.95, x >= 0.85);
    }
  } else if (id === 7) {
    // Botol/jeriken/ember/galon antre bergantian: aliran berpindah tepat ke
    // mulut wadah yang gilirannya, isi wadah itu naik.
    const kinds: Wadah[] = ["botol", "jeriken", "ember", "galon"];
    const xs = [-0.85, -0.15, 0.55, 1.25];
    const idx = Math.min(3, Math.floor(u * 4));
    const local = u * 4 - idx;
    kinds.forEach((kind, i) => {
      const fill = i < idx ? 0.92 : i === idx ? 0.15 + local * 0.75 : 0.08;
      wadah(out, kind, xs[i], 2.2, fill, kind === "galon" ? 1.05 : 1);
      const fwd = i === idx ? 0.3 : 0;
      warga(out, cam, i, xs[i] + 0.88, 2.9 - fwd * 0.5, { mode: "stand", expr: i === idx ? "grin" : "neutral",
        facing: i % 2 ? -1 : 1, look: i % 2 ? -1 : 1, tilt: (i % 2 ? -3 : 3) + sway * 0.6, blink: lidAt(t, 20 + i) }, 0.94, i % 2 === 1);
    });
    stream(out, t, SRC, [xs[idx], MOUTH[kinds[idx]], 2.2], 1.05, 1.1);
    puddle(out, t, 0.9, 2.55, 1.05);
  } else if (id === 8) {
    // Dipercaya berkah: warga berdoa secukupnya menghadap aliran (tanpa ejekan).
    wadah(out, "jeriken", SRC[0], 2.18, 0.85);
    stream(out, t, SRC, [SRC[0], MOUTH.jeriken, 2.18], 0.95, 1);
    puddle(out, t, SRC[0], 2.45, 0.9);
    for (let i = 0; i < 3; i++) {
      warga(out, cam, i * 2, -0.55 + i * 0.95, 3.35 + (i % 2) * 0.35, { mode: "stand", expr: "smile_closed", prop: "doa",
        facing: i === 0 ? 1 : -1, look: i === 0 ? 1 : -1, tilt: (i === 0 ? 2 : -2), headTilt: 4, blink: lidAt(t, 20 + i * 2) }, 0.95, i > 0);
    }
    warga(out, cam, 1, 2.75, 4.35, { mode: "stand", expr: "neutral", prop: "botol", facing: -1, look: -1, tilt: -2.5 + sway, blink: lidAt(t, 21) }, 0.93, true);
  } else if (id === 9) {
    // Kerumunan berhari-hari: aerial halaman penuh antrean.
    stream(out, t, SRC, [SRC[0], 0.1, 2.35], 1, 1.1);
    puddle(out, t, SRC[0], 2.55, 1.15);
    queue(out, cam, t, u, 6, 3.1);
    for (let i = 0; i < 8; i++) {
      const x = -3.1 + (i % 4) * 1.85 + Math.sin(i * 3.1) * 0.3;
      const z = 3.6 + Math.floor(i / 4) * 1.5 + (i % 2) * 0.4;
      warga(out, cam, i, x, z, { mode: "stand", expr: "neutral", prop: i % 3 === 0 ? "jeriken" : "botol",
        facing: x < 0.85 ? 1 : -1, look: x < 0.85 ? 1 : -1, tilt: (x < 0.85 ? 2 : -2) + Math.sin(t * 1.5 + i) * 1.2, blink: lidAt(t, 20 + i) }, 0.92, x >= 0.85);
    }
    wadah(out, "galon", 2.6, 3.1, 0.7); wadah(out, "ember", -2.2, 3.3, 0.5); wadah(out, "jeriken", -1.4, 4.6, 0.9);
  } else if (id === 10) {
    // Pemilik bingung: tanda tanya, menatap aliran deras di sampingnya.
    stream(out, t, SRC, [SRC[0], MOUTH.jeriken, 2.18], 1.1, 1.15);
    wadah(out, "jeriken", SRC[0], 2.18, 0.55 + u * 0.4);
    puddle(out, t, SRC[0], 2.45, 0.95);
    pemilik(out, cam, -0.85, 2.65, { mode: "stand", expr: "nervous", facing: 1, look: 1, tilt: 3 + sway, headTilt: -4 + Math.sin(t * 2.2) * 2, blink: lidAt(t, 11) }, 0.99);
    mark(out, "q", -0.85, 2.45, 2.65, 0.5);
    istri(out, cam, -1.65, 3.0, { mode: "stand", expr: "nervous", facing: 1, look: 1, tilt: 2.5 + sway, blink: lidAt(t, 12) }, 0.94);
    queue(out, cam, t, u, 3, 3.7, 1.25);
  } else if (id === 11) {
    // Pak Sofyan + petugas datang memeriksa, warga memberi jalan.
    stream(out, t, SRC, [SRC[0], 0.1, 2.35], 1, 1.1);
    puddle(out, t, SRC[0], 2.5, 0.95);
    const k = ramp(u, 0.05, 0.7);
    const sx = 3.4 - k * 2.5, sz = 6.2 - k * 2.7;
    sofyan(out, cam, sx, sz, { mode: k < 0.95 ? "stroll" : "stand", phase: (t * 1.8) % 1, expr: "stern", prop: "clipboard",
      facing: -1, look: -1, tilt: -3, blink: lidAt(t, 15) }, 1.0, true);
    petugas(out, cam, sx + 0.68, sz + 0.5, { mode: k < 0.95 ? "stroll" : "stand", phase: (t * 1.8 + 0.3) % 1, expr: "neutral",
      facing: -1, look: -1, tilt: -3, blink: lidAt(t, 13) }, 0.98, true);
    pemilik(out, cam, -1.3, 2.7, { mode: "stand", expr: "nervous", facing: 1, look: 1, tilt: 2.5 + sway, blink: lidAt(t, 11) }, 0.96);
    queue(out, cam, t, u, 3, 3.7, -0.2);
  } else if (id === 12) {
    // Menelusuri rembesan: petugas menunjuk mengikuti noda basah fondasi ke tanah.
    stream(out, t, SRC, [SRC[0], 0.08, 2.45], 1.05, 1.1);
    puddle(out, t, SRC[0], 2.55, 0.9);
    const trace = ramp(u, 0.15, 0.65);
    petugas(out, cam, 1.95, 2.85, { mode: "stand", expr: "stern", prop: "tunjuk", facing: -1, look: -1,
      tilt: -4 - trace * 5, headTilt: trace * 6, blink: lidAt(t, 13) }, 0.99, true);
    sofyan(out, cam, 2.5, 3.85, { mode: "stand", expr: "stern", prop: "clipboard", facing: -1, look: -1, tilt: -2.5 + sway * 0.6, blink: lidAt(t, 15) }, 0.98, true);
    pemilik(out, cam, 0.05, 3.2, { mode: "stand", expr: "nervous", facing: 1, look: 1, tilt: 2.5 + sway, blink: lidAt(t, 11) }, 0.95);
  } else if (id === 13) {
    // Gali tanah samping fondasi: cangkul menghujam tanah, lubang membesar.
    stream(out, t, SRC, [SRC[0], 0.08, 2.45], 0.95, 1);
    puddle(out, t, SRC[0], 2.55, 0.85);
    const swing = (t * 0.85) % 1;
    const k = swing < 0.55 ? ramp(swing, 0, 0.55) * 0.25 : ramp(swing, 0.55, 0.22);
    const holeK = 0.45 + u * 0.55;
    hole(out, DIG[0], DIG[2], holeK);
    if (k > 0.75) dirt(out, t, DIG[0] - 0.35, 0.18, DIG[2], 1);
    pekerja(out, cam, DIG[0] - 0.95, DIG[2] + 0.55, { mode: "stand", expr: "stern", prop: ["cangkul", q(k, 40)],
      facing: 1, look: 1, tilt: 5 + k * 7, blink: lidAt(t, 16) }, 0.99);
    petugas(out, cam, DIG[0] + 1.25, DIG[2] + 0.75, { mode: "stand", expr: "neutral", facing: -1, look: -1, tilt: -3 + sway * 0.6, blink: lidAt(t, 13) }, 0.96, true);
    sofyan(out, cam, 1.35, 4.1, { mode: "stand", expr: "stern", prop: "clipboard", facing: 1, look: 1, tilt: 2.5, blink: lidAt(t, 15) }, 0.96);
  } else if (id === 14) {
    // Jawaban ketemu di galian: pipa mulai terlihat, semua menunjuk lubang.
    hole(out, DIG[0], DIG[2], 1, ramp(u, 0.1, 0.5), 0, t);
    stream(out, t, SRC, [SRC[0], 0.08, 2.45], 0.9, 1);
    puddle(out, t, SRC[0], 2.55, 0.8);
    sofyan(out, cam, DIG[0] - 1.35, DIG[2] + 0.7, { mode: "stand", expr: "shock", prop: "tunjuk", facing: 1, look: 1, tilt: 4.5, blink: lidAt(t, 15) }, 0.99);
    petugas(out, cam, DIG[0] + 1.05, DIG[2] + 0.75, { mode: "stand", expr: "shock", prop: "tunjuk", facing: -1, look: -1, tilt: -4.5, blink: lidAt(t, 13) }, 0.97, true);
    pekerja(out, cam, DIG[0] + 0.35, DIG[2] + 1.25, { mode: "stand", expr: "shock", prop: ["cangkul", 0.15], facing: -1, look: -1, tilt: -3, blink: lidAt(t, 16) }, 0.95, true);
  } else if (id === 15) {
    // Pipa PDAM bocor menyembur dari galian.
    hole(out, DIG[0], DIG[2], 1, 1, 0.65 + u * 0.5, t);
    petugas(out, cam, DIG[0] + 1.45, DIG[2] + 0.85, { mode: "stand", expr: "shock", prop: "tunjuk", facing: -1, look: -1, tilt: -4, blink: lidAt(t, 13) }, 0.97, true);
    pekerja(out, cam, DIG[0] - 1.2, DIG[2] + 0.95, { mode: "stand", expr: "shock", facing: 1, look: 1, tilt: 3.5 + sway, blink: lidAt(t, 16) }, 0.96);
  } else if (id === 16) {
    // Cross-section: air bertekanan naik dari pipa mencari jalan keluar.
    riseWater(out, t, 0.55 + u * 0.55);
  } else if (id === 17) {
    // Cross-section dekat: celah fondasi jadi jalan pintas, tampak mata air.
    riseWater(out, t, 1.1);
  } else if (id === 18) {
    // Air PDAM biasa: jeriken terisi aliran, petugas menunjuk jeriken.
    wadah(out, "jeriken", SRC[0], 2.18, 0.3 + u * 0.65);
    stream(out, t, SRC, [SRC[0], MOUTH.jeriken, 2.18], 1, 1.1);
    puddle(out, t, SRC[0], 2.45, 0.9);
    petugas(out, cam, 2.05, 2.9, { mode: "stand", expr: "neutral", prop: "tunjuk", facing: -1, look: -1, tilt: -4, blink: lidAt(t, 13) }, 0.98, true);
    warga(out, cam, 0, -0.35, 3.0, { mode: "stand", expr: "neutral", prop: "botol", facing: 1, look: 1, tilt: 2.5 + sway, blink: lidAt(t, 20) }, 0.95);
    sofyan(out, cam, 2.2, 4.3, { mode: "stand", expr: "stern", prop: "clipboard", facing: -1, look: -1, tilt: -2.5, blink: lidAt(t, 15) }, 0.95, true);
  } else if (id === 19) {
    // Perbaiki pipa: kunci pas di sambungan pipa, semburan berhenti bertahap.
    const sprayK = (1 - ramp(u, 0.25, 0.55)) * 1.05;
    hole(out, DIG[0], DIG[2], 1, 1, sprayK, t);
    const turn = Math.sin(t * 3.2) * 0.5 + 0.5;
    pekerja(out, cam, DIG[0] + 0.95, DIG[2] + 0.62, { mode: "stand", expr: "stern", prop: "kunci", facing: -1, look: -1,
      tilt: -6 - turn * 3, headTilt: 5, blink: lidAt(t, 16) }, 0.99, true);
    petugas(out, cam, DIG[0] - 1.45, DIG[2] + 0.8, { mode: "stand", expr: sprayK < 0.2 ? "relief" : "stern", facing: 1, look: 1, tilt: 3 + sway * 0.6, blink: lidAt(t, 13) }, 0.96);
    if (sprayK < 0.25) mark(out, "check", DIG[0], 1.55, DIG[2] + 0.3, 0.5);
    stream(out, t, SRC, [SRC[0], 0.08, 2.45], sprayK, 1);
  } else if (id === 20) {
    // Aliran berhenti, kerumunan bubar jalan pulang ke gerbang/jalan.
    drips(out, t, SRC, 1 - ramp(u, 0.05, 0.4), 5);
    puddle(out, t, SRC[0], 2.5, 0.95 - u * 0.35);
    wadah(out, "jeriken", SRC[0], 2.18, 0.9);
    const props = ["jeriken", "botol", "galon", "botol", "jeriken", "botol", "jeriken"] as const;
    for (let i = 0; i < 7; i++) {
      const k = ramp(u, i * 0.05, 0.8);
      const x0 = -2.4 + i * 0.85, z0 = 3.4 + (i % 3) * 0.55;
      const x = x0 + ((-1.5 + (i % 3) * 0.7) - x0) * k;
      const z = z0 + k * (3.9 + (i % 2) * 0.9);
      warga(out, cam, i, x, z, { mode: "stroll", phase: (t * 1.9 + i * 0.21) % 1, expr: "neutral", prop: props[i],
        facing: x < -0.5 ? -1 : 1, look: x < -0.5 ? -1 : 1, tilt: x < -0.5 ? -3 : 3, blink: lidAt(t, 20 + i) }, 0.94, x < -0.5);
    }
    pemilik(out, cam, -1.6, 2.6, { mode: "stand", expr: "relief", facing: 1, look: 1, tilt: 2 + sway, blink: lidAt(t, 11) }, 0.96);
  } else if (id === 21) {
    // Pak Sofyan mengimbau warga yang berkumpul mendengarkan.
    sofyan(out, cam, -0.95, 3.05, { mode: "stand", expr: "stern", prop: "tunjuk", facing: 1, look: 1, tilt: 2.5 + Math.sin(t * 2.4) * 1.2, blink: lidAt(t, 15) }, 1.0);
    for (let i = 0; i < 5; i++) {
      const x = -1.7 + i * 0.85;
      warga(out, cam, i, x, 4.75 + (i % 2) * 0.4, { mode: "stand", expr: "neutral", prop: i % 2 ? "botol" : null,
        facing: x < 0 ? 1 : -1, look: x < 0 ? 1 : -1, tilt: (x < 0 ? 2 : -2) + Math.sin(t * 1.5 + i) * 1.1, blink: lidAt(t, 20 + i) }, 0.94, x >= 0);
    }
    petugas(out, cam, 1.4, 3.55, { mode: "stand", expr: "neutral", prop: "clipboard", facing: 1, look: 1, tilt: 2 + sway * 0.6, blink: lidAt(t, 13) }, 0.96);
    puddle(out, t, SRC[0], 2.5, 0.7);
  } else if (id === 22) {
    // Jeriken disilang: jangan minum langsung; Sofyan menahan warga berbotol.
    wadah(out, "jeriken", 0.55, 2.35, 0.9, 1.15);
    mark(out, "cross", 0.55, 1.05, 2.45, 0.62);
    sofyan(out, cam, 1.75, 3.0, { mode: "stand", expr: "stern", prop: "tunjuk", facing: -1, look: -1, tilt: -4, blink: lidAt(t, 15) }, 0.99, true);
    warga(out, cam, 3, -0.35, 3.2, { mode: "stand", expr: "nervous", prop: "botol", facing: 1, look: 1, tilt: 2.5 + sway, blink: lidAt(t, 23) }, 0.95);
    petugas(out, cam, 2.05, 4.3, { mode: "stand", expr: "neutral", facing: -1, look: -1, tilt: -2.5 + sway * 0.6, blink: lidAt(t, 13) }, 0.94, true);
  } else if (id === 23) {
    // Cross-section kering: pipa utuh di bawah fondasi, tidak ada aliran naik.
    puddle(out, t, 0.85, 0.55, 0.35, 2.58);
  } else if (id === 24) {
    // Digali sedikit ketemu fakta: galian kecil + pipa terlihat, pemilik lega.
    hole(out, DIG[0], DIG[2], 0.85, 0.9, 0, t);
    pemilik(out, cam, 0.55, 3.35, { mode: "stand", expr: "relief", prop: "tunjuk", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 11) }, 0.97);
    sofyan(out, cam, 1.45, 3.85, { mode: "stand", expr: "relief", prop: "clipboard", facing: 1, look: 1, tilt: 2.5 + sway * 0.6, blink: lidAt(t, 15) }, 0.96);
    pekerja(out, cam, DIG[0] + 0.95, DIG[2] + 0.95, { mode: "stand", expr: "neutral", prop: ["cangkul", 0.1], facing: -1, look: -1, tilt: -3, blink: lidAt(t, 16) }, 0.95, true);
    puddle(out, t, SRC[0], 2.5, 0.6);
  } else if (id === 25) {
    // Slogan: warga + pemilik + Sofyan tenang di halaman, rumah golden.
    pemilik(out, cam, -0.9, 2.9, { mode: "stand", expr: "relief", facing: 1, look: 1, tilt: 2 + sway * 0.7, blink: lidAt(t, 11) }, 0.97);
    istri(out, cam, -1.65, 3.15, { mode: "stand", expr: "smile_closed", facing: 1, look: 1, tilt: 1.8 + sway * 0.7, blink: lidAt(t, 12) }, 0.94);
    sofyan(out, cam, 0.35, 3.25, { mode: "stand", expr: "relief", prop: "clipboard", facing: 1, look: 1, tilt: 2.2, blink: lidAt(t, 15) }, 0.97);
    warga(out, cam, 0, 1.55, 3.7, { mode: "stand", expr: "neutral", prop: "jeriken", facing: -1, look: -1, tilt: -2.2 + sway * 0.7, blink: lidAt(t, 20) }, 0.94, true);
    warga(out, cam, 1, 2.45, 4.15, { mode: "stand", expr: "neutral", prop: "botol", facing: -1, look: -1, tilt: -2 + sway * 0.7, blink: lidAt(t, 21) }, 0.92, true);
    puddle(out, t, SRC[0], 2.5, 0.55);
  }
  return out;
};
export { FPS };
