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

// ---------------- tokoh Ep.38 Sekolah Odong-Odong ----------------
// Pak Undan (juru parkir, topi), Bu Yanti (hijab), Undan kecil (cangkul),
// anak murid, tetangga/tokoh masyarakat, relawan, donatur, mertua.
// Tokoh berisi contoh3d dipertahankan (toon.ts). Zona aman x +-0.97,
// fx +-0.88, nol sparkle dekoratif.
const UNDAN: Outfit = { jacket: "#2e7a5a", pants: "#37404d", boots: "#2b2b33", hat: "cap", cap: "#c2453a", skin: "#a8744e", belt: null };
const YANTI: Outfit = { jacket: "#c25a7a", dress: "#7a3a52", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#a83a5e", skin: "#c99067", gamis: true };
const KECIL: Outfit = { jacket: "#e8c45a", pants: "#5a4a38", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#a8744e", build: "kid", belt: null };
const TOKOH: Outfit = { jacket: "#f2ead8", pants: "#5a4a38", boots: "#4a3426", hat: "peci", skin: "#a8744e", build: "stout", moustache: "#3a2a20", belt: null };
const TETANGGA: Outfit[] = [
  { jacket: "#3a6a9a", pants: "#4a4238", boots: "#2b2b33", hat: "hair", hair: "#241a14", skin: "#8a5f3f", belt: null },
  { jacket: "#5a8fc2", dress: "#3f6a8a", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#2e7a8a", skin: "#c99067", gamis: true },
  { jacket: "#c25a3a", pants: "#37404d", boots: "#4a3426", hat: "cap", cap: "#37404d", skin: "#a8744e", belt: null },
];
const RELAWAN: Outfit = { jacket: "#e8843a", pants: "#37404d", boots: "#f4f1ea", hat: "hair", hair: "#241a14", skin: "#c99067", belt: null };
const DONATUR: Outfit = { jacket: "#37404d", pants: "#2b2b33", boots: "#2b2b33", hat: "hair", hair: "#241a14", skin: "#c99067", belt: null };
const MERTUA: Outfit = { jacket: "#e8e2d2", pants: "#5a4a38", boots: "#2b2b33", hat: "peci", skin: "#8a5f3f", moustache: "#d8d4c8", belt: null };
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
const undan = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.05, m = false, y = 0) =>
  addPerson(o, c, { i: 410, o: UNDAN, okey: "undan38" }, x, y, z, fo, s, m, y >= -0.05);
const yanti = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.02, m = false, y = 0) =>
  addPerson(o, c, { i: 411, o: YANTI, okey: "yanti38" }, x, y, z, fo, s, m, y >= -0.05);
const kecil = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 0.95, m = false, y = 0) =>
  addPerson(o, c, { i: 412, o: KECIL, okey: "kecil38" }, x, y, z, fo, s, m, y >= -0.05);
const tokoh = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.05, m = false) =>
  addPerson(o, c, { i: 413, o: TOKOH, okey: "tokoh38" }, x, 0, z, fo, s, m);
const tetangga = (o: Stage, c: CamInfo, v: number, x: number, z: number, fo: FrontOpts, s = 1.0, m = false, y = 0) =>
  addPerson(o, c, { i: 420 + v, o: TETANGGA[v % 3], okey: "tetangga38_" + (v % 3) }, x, y, z, fo, s, m, y >= -0.05);
const relawan = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.0, m = false) =>
  addPerson(o, c, { i: 414, o: RELAWAN, okey: "relawan38" }, x, 0, z, fo, s, m);
const donatur = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.05, m = false) =>
  addPerson(o, c, { i: 415, o: DONATUR, okey: "donatur38" }, x, 0, z, fo, s, m);
const mertua = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.03, m = false) =>
  addPerson(o, c, { i: 416, o: MERTUA, okey: "mertua38" }, x, 0, z, fo, s, m);
const anak = (o: Stage, c: CamInfo, v: number, x: number, z: number, fo: FrontOpts, s = 0.95, m = false, y = 0) =>
  addPerson(o, c, { i: 430 + v, o: ANAK[v % 4], okey: "anak38_" + (v % 4) }, x, y, z, fo, s, m, y >= -0.05);

// ---------------- fx fisik Ep.38 (nol sparkle) ----------------
/** motor melaju tegak jalan lurus (roda berputar sesuai phase) */
const motorFx = (out: Stage, x: number, y: number, z: number, ph: number, col = "#c2453a", s = 1.55, flip = false) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `motor38_${col}_${k}`, cw: 620, ch: 380, draw: (p) => {
    const a = k / 6 * Math.PI * 2;
    for (const wx of [128, 492]) {
      p.ell(wx, 292, 74, 74, "#26262e", 10);
      p.ell(wx, 292, 34, 34, "#b8bcc2", 7);
      for (let i = 0; i < 3; i++) {
        const aa = a + i * Math.PI * 2 / 3;
        p.stroke([[wx, 292], [wx + Math.cos(aa) * 62, 292 + Math.sin(aa) * 62]], 9, "#8d949c");
      }
    }
    p.poly([[128, 292], [268, 168], [392, 168], [492, 292], [428, 292], [356, 214], [240, 214], [188, 292]], col, 11);
    p.poly([[196, 158], [368, 158], [392, 190], [210, 190]], "#26262e", 9); // jok
    p.stroke([[452, 128], [492, 292]], 17, "#37404d"); // fork depan tegak
    p.stroke([[404, 118], [468, 104]], 15, "#26262e"); // stang
    p.ell(478, 158, 30, 36, "#ffe9b8", 8); // lampu
    p.poly([[300, 214], [392, 214], [378, 292], [292, 292]], "#37404d", 8); // mesin
    p.ell(310, 132, 74, 30, col, 9); // tangki
  }, x, y, z, w: flip ? -s : s, h: s * 0.61 });
};
/** toples tabungan: koin/uang masuk, isi naik sesuai fill */
const toplesFx = (out: Stage, x: number, y: number, z: number, fill: number, s = 0.95) => {
  const fk = Math.round(Math.max(0, Math.min(1, fill)) * 8);
  out.fx.push({ key: `toples38_${fk}`, cw: 380, ch: 440, draw: (p) => {
    p.poly([[78, 92], [302, 92], [322, 408], [58, 408]], "rgba(196,228,236,0.55)", 10);
    const lvl = 392 - (fk / 8) * 250;
    p.poly([[66, lvl], [314, lvl], [322, 408], [58, 408]], "rgba(232,196,90,0.85)", 0);
    for (let i = 0; i < fk * 3; i++) {
      const px = 96 + (i * 61) % 190, py = 392 - Math.floor(i / 3) * 34 - (i % 3) * 8;
      if (py > lvl + 16) p.ell(px, py, 27, 17, "#e8c45a", 6);
    }
    p.poly([[64, 62], [316, 62], [316, 100], [64, 100]], "#c2453a", 9); // tutup
    p.ell(150, 190, 26, 92, "rgba(255,255,255,0.5)", 0);
  }, x, y, z, w: s, h: s * 1.16 });
};
const koinFx = (out: Stage, x: number, y: number, z: number, s = 0.34) => {
  out.fx.push({ key: "koin38", cw: 200, ch: 200, draw: (p) => {
    p.ell(100, 100, 78, 78, "#e8c45a", 10);
    p.ell(100, 100, 54, 54, "#f2d878", 7);
    p.dot(100, 100, 17, "#c9a83a");
  }, x, y, z, w: s, h: s });
};
/** tumpukan buku Al-Quran/Iqra + alat tulis, tumbuh sesuai k */
const bukuTumpukFx = (out: Stage, x: number, y: number, z: number, k: number, s = 1.05) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 6);
  out.fx.push({ key: `bukuTumpuk38_${kk}`, cw: 460, ch: 400, draw: (p) => {
    const cols = ["#2e6a4a", "#7a3a52", "#3a6a9a", "#c98a2e", "#2e7a8a", "#8a4a3a"];
    for (let i = 0; i < kk; i++) {
      const yy = 348 - i * 46, off = (i % 2 ? 16 : -12);
      p.poly([[72 + off, yy], [388 + off, yy], [372 + off, yy + 42], [88 + off, yy + 42]], cols[i], 9);
      p.poly([[88 + off, yy + 8], [372 + off, yy + 8], [368 + off, yy + 20], [92 + off, yy + 20]], "#f7f0da", 0);
      p.ell(230 + off, yy + 27, 34, 10, "rgba(232,196,90,0.9)", 0);
    }
    if (kk >= 5) { // pensil di atas tumpukan
      p.stroke([[150, 62], [330, 34]], 15, "#f2c94c");
      p.poly([[330, 34], [362, 28], [336, 48]], "#e8c9a2", 6);
    }
  }, x, y, z, w: s, h: s * 0.87 });
};
/** gerobak odong-odong mainan lewat (simbol julukan, bukan sekolahnya) */
const odongFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 1.9) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `odong38_${k}`, cw: 720, ch: 440, draw: (p) => {
    const bob = Math.sin(k / 6 * Math.PI * 2) * 7;
    for (const wx of [150, 570]) {
      p.ell(wx, 362, 56, 56, "#26262e", 10);
      p.ell(wx, 362, 24, 24, "#e8c45a", 7);
    }
    p.poly([[84, 356], [636, 356], [614, 300], [106, 300]], "#c2453a", 11); // bak gerobak tipis
    const cols = ["#f2c94c", "#3fae6a", "#3a6a9a", "#e8843a"];
    for (let i = 0; i < 4; i++) { // kuda-kudaan warna-warni naik-turun
      const hx = 168 + i * 128, hy = 218 + Math.sin(k / 6 * Math.PI * 2 + i * 1.7) * 17 + bob * 0.3;
      p.poly([[hx - 44, hy + 52], [hx + 40, hy + 52], [hx + 30, hy], [hx - 30, hy]], cols[i], 9);
      p.poly([[hx + 24, hy + 6], [hx + 66, hy - 38], [hx + 88, hy - 26], [hx + 52, hy + 22]], cols[i], 9); // kepala kuda
      p.dot(hx + 66, hy - 24, 7, "#241726");
      p.stroke([[hx, hy + 52], [hx, 300]], 11, "#8a6a44"); // tiang
    }
    // kanopi bergaris
    for (let i = 0; i < 6; i++)
      p.poly([[84 + i * 92, 96], [176 + i * 92, 96], [196 + i * 92, 150], [64 + i * 92, 150]], i % 2 ? "#f4f1ea" : "#c2453a", 8);
    for (const px of [104, 616]) p.stroke([[px, 150], [px, 300]], 13, "#6e4f36");
  }, x, y, z, w: s, h: s * 0.61 });
};
/** amplop donasi besar berpindah tangan */
const amplopFx = (out: Stage, x: number, y: number, z: number, s = 0.85) => {
  out.fx.push({ key: "amplop38", cw: 420, ch: 300, draw: (p) => {
    p.poly([[36, 62], [384, 62], [384, 252], [36, 252]], "#f2ead8", 11);
    p.poly([[36, 62], [210, 178], [384, 62]], "#e2d4ae", 9);
    p.ell(210, 178, 30, 30, "#c2453a", 8);
  }, x, y, z, w: s, h: s * 0.71 });
};
/** ijazah/sertifikat digulung pita */
const ijazahFx = (out: Stage, x: number, y: number, z: number, s = 0.8) => {
  out.fx.push({ key: "ijazah38", cw: 420, ch: 320, draw: (p) => {
    p.poly([[52, 52], [368, 52], [368, 268], [52, 268]], "#f7f0da", 11);
    p.poly([[52, 52], [368, 52], [368, 92], [52, 92]], "#2e6a4a", 0);
    for (let r = 0; r < 4; r++) p.stroke([[92, 132 + r * 34], [328 - (r % 2) * 56, 132 + r * 34]], 10, "#8a8272");
    p.ell(308, 228, 34, 34, "#e8c45a", 8);
    p.poly([[292, 252], [308, 306], [324, 252]], "#c2453a", 7);
  }, x, y, z, w: s, h: s * 0.76 });
};
/** busa sabun + cipratan air cuci mobil (fisik) */
const busaFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 1.5) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `busa38_${k}`, cw: 560, ch: 360, draw: (p) => {
    for (let i = 0; i < 26; i++) {
      const px = 60 + (i * 83 + k * 29) % 440, py = 70 + (i * 57) % 210;
      p.ell(px, py, 22 + (i % 4) * 9, 17 + (i % 3) * 7, "rgba(248,252,252,0.92)", 4);
    }
    for (let i = 0; i < 12; i++) {
      const px = 70 + (i * 97 + k * 41) % 430, py = 260 + (i % 3) * 26;
      p.dot(px, py, 8, "rgba(168,220,236,0.9)");
    }
  }, x, y, z, w: s, h: s * 0.64, soft: true });
};
/** bata diangkat pekerja (nempel di atas tangan jangkau) */
const bataFx = (out: Stage, x: number, y: number, z: number, s = 0.62) => {
  out.fx.push({ key: "bata38", cw: 340, ch: 220, draw: (p) => {
    p.poly([[36, 58], [304, 58], [304, 168], [36, 168]], "#b06248", 11);
    p.stroke([[36, 113], [304, 113]], 8, "rgba(90,50,36,0.8)");
    p.stroke([[170, 58], [170, 113]], 8, "rgba(90,50,36,0.8)");
    p.stroke([[104, 113], [104, 168]], 8, "rgba(90,50,36,0.8)");
    p.stroke([[236, 113], [236, 168]], 8, "rgba(90,50,36,0.8)");
  }, x, y, z, w: s, h: s * 0.65 });
};
/** air mata jatuh (fisik, bukan sparkle) */
const airMataFx = (out: Stage, x: number, y: number, z: number, ph: number) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 5);
  out.fx.push({ key: `airmata38_${k}`, cw: 240, ch: 360, draw: (p) => {
    for (let i = 0; i < 6; i++) {
      const px = 52 + (i % 2) * 128, py = 40 + ((i * 67 + k * 52) % 280);
      p.poly([[px, py], [px - 15, py + 42], [px + 15, py + 42]], "rgba(140,200,232,0.95)", 5);
      p.ell(px, py + 46, 16, 14, "rgba(140,200,232,0.95)", 5);
    }
  }, x, y, z, w: 0.62, h: 0.93, soft: true });
};
/** kunci rumah berpindah tangan */
const kunciFx = (out: Stage, x: number, y: number, z: number, s = 0.55) => {
  out.fx.push({ key: "kunci38", cw: 320, ch: 200, draw: (p) => {
    p.arc(92, 100, 56, 56, 0, 360, 17, "#c9a83a");
    p.stroke([[142, 100], [282, 100]], 19, "#c9a83a");
    p.stroke([[238, 100], [238, 148]], 17, "#c9a83a");
    p.stroke([[282, 100], [282, 160]], 17, "#c9a83a");
  }, x, y, z, w: s, h: s * 0.62 });
};
/** buku terbuka di rehal depan anak duduk */
const bukuLesehanFx = (out: Stage, x: number, y: number, z: number, s = 0.6) => {
  out.fx.push({ key: "bukuLesehan38", cw: 380, ch: 300, draw: (p) => {
    p.poly([[52, 84], [190, 62], [190, 218], [52, 240]], "#2e6a4a", 9);
    p.poly([[328, 84], [190, 62], [190, 218], [328, 240]], "#2e6a4a", 9);
    p.poly([[68, 92], [184, 74], [184, 208], [68, 226]], "#f7f0da", 6);
    p.poly([[312, 92], [196, 74], [196, 208], [312, 226]], "#f7f0da", 6);
    for (const sgn of [-1, 1]) for (let r = 0; r < 4; r++) {
      const pts: [number, number][] = [];
      for (let i = 0; i <= 8; i++) pts.push([190 + sgn * (18 + i * 13), 104 + r * 30 + Math.sin(i * 1.9 + r) * 4 - i * 1.6]);
      p.stroke(pts, 7, "#4a4238");
    }
    p.stroke([[96, 262], [284, 262]], 13, "#6e4f36");
    p.stroke([[120, 262], [96, 292]], 11, "#6e4f36");
    p.stroke([[260, 262], [284, 292]], 11, "#6e4f36");
  }, x, y, z, w: s, h: s * 0.79 });
};

/** daun pintu kayu: ajar (celah cahaya) atau tertutup rapat */
const pintuFx = (out: Stage, x: number, y: number, z: number, ajar: number, s = 1.15) => {
  const k = Math.round(Math.max(0, Math.min(1, ajar)) * 4);
  out.fx.push({ key: `pintu38_${k}`, cw: 420, ch: 760, draw: (p) => {
    p.poly([[58, 26], [362, 26], [362, 734], [58, 734]], "#5d4030", 12); // kusen
    const gap = k * 26;
    p.poly([[92, 58], [328 - gap, 58], [328 - gap, 706], [92, 706]], "#7a5638", 10); // daun
    for (const px of [140, 210, 280]) if (px < 320 - gap) p.stroke([[px, 70], [px, 694]], 9, "rgba(70,45,28,0.65)");
    p.poly([[118, 110], [302 - gap, 110], [302 - gap, 320], [118, 320]], "rgba(0,0,0,0.13)", 8);
    p.poly([[118, 400], [302 - gap, 400], [302 - gap, 640], [118, 640]], "rgba(0,0,0,0.13)", 8);
    if (gap > 4) p.poly([[330 - gap, 58], [330, 58], [330, 706], [330 - gap, 706]], "#ffe9b8", 0); // celah cahaya kelas
    p.ell(292 - gap, 392, 21, 21, "#e8c45a", 8); // gagang
  }, x, y, z, w: s, h: s * 1.81 });
};
/** kasur hampar malam (flat di lantai) + dua bantal */
const kasurFx = (out: Stage, x: number, z: number) => {
  out.fx.push({ key: "kasur38", cw: 640, ch: 460, draw: (p) => {
    p.poly([[30, 30], [610, 30], [610, 430], [30, 430]], "#5a8fc2", 12);
    for (let i = 0; i < 6; i++) p.poly([[30, 30 + i * 68], [610, 30 + i * 68], [610, 62 + i * 68], [30, 62 + i * 68]], i % 2 ? "#7aa8d4" : "#4a7ab0", 0);
    p.poly([[70, 52], [270, 52], [270, 132], [70, 132]], "#f4f1ea", 9);
    p.poly([[370, 52], [570, 52], [570, 132], [370, 132]], "#e8c45a", 9);
    p.poly([[30, 300], [610, 300], [610, 430], [30, 430]], "rgba(194,90,122,0.55)", 0); // selimut kaki
  }, x, y: 0.07, z, w: 2.3, h: 1.65, flat: true, rot: 0 });
};

/** cangkul besar di pundak (gagang diagonal + bilah jelas) */
const cangkulFx = (out: Stage, x: number, y: number, z: number, s = 1.05) => {
  out.fx.push({ key: "cangkul38", cw: 520, ch: 520, draw: (p) => {
    p.stroke([[120, 470], [400, 130]], 34, "#8a6a44");
    p.stroke([[120, 470], [400, 130]], 16, "#a8845a");
    p.poly([[392, 92], [492, 150], [448, 238], [356, 176]], "#5d6a72", 11); // bilah
    p.poly([[392, 92], [492, 150], [470, 196], [376, 140]], "#8d949c", 0);
  }, x, y, z, w: s, h: s });
};
/** panel warna-warni + rak hidroponik kelas (beat 28) */
const kelasWarnaFx = (out: Stage, x: number, y: number, z: number) => {
  out.fx.push({ key: "kelaswarna38", cw: 640, ch: 560, draw: (p) => {
    const cols = ["#e2453c", "#f2c94c", "#3a6a9a", "#3fae6a", "#e8843a", "#7a4a8a"];
    cols.forEach((c, i) => p.poly([[36 + i * 96, 30], [118 + i * 96, 30], [118 + i * 96, 150], [36 + i * 96, 150]], c, 8));
    for (let lvl = 0; lvl < 3; lvl++) {
      const yy = 250 + lvl * 105;
      p.poly([[70, yy], [570, yy], [570, yy + 42], [70, yy + 42]], "#f0f0ea", 9); // pipa
      for (let i = 0; i < 6; i++) {
        const px = 115 + i * 82;
        p.ell(px - 18, yy - 26, 24, 30, "#3fae6a", 6);
        p.ell(px + 18, yy - 30, 24, 34, "#2e7a5a", 6);
        p.ell(px, yy - 48, 22, 30, "#5fbf7a", 6);
      }
    }
    for (const px of [84, 556]) p.stroke([[px, 210], [px, 540]], 16, "#6e4f36");
  }, x, y, z, w: 1.55, h: 1.36 });
};

/** staging per beat Ep.38. Aksi mulai pada kata kunci (fraksi u). */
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

  if (id === 1) {
    // HOOK gang: Undan + anak buku di depan rumah-sekolah; tetangga
    // menunjuk sambil tertawa pas "odong-odong" (u~0.78)
    const ejek = ramp(u, 0.62, 0.3);
    undan(out, cam, -0.35, 3.9, stand(ejek > 0.4 ? "nervous" : "grin", "pegang", 410, 1, 2, ejek * 5), 1.1);
    anak(out, cam, 1, -0.78, 4.45, stand("grin", "buku", 431, 1, 2, 5), 0.95);
    tetangga(out, cam, 0, 0.5, 3.95, stand(ejek > 0.3 ? "laugh" : "neutral", ejek > 0.2 ? "tunjuk" : "pegang", 420, -1, -3, -ejek * 4), 1.06, true);
    tetangga(out, cam, 1, 0.8, 4.55, stand(ejek > 0.5 ? "laugh" : "neutral", "pegang", 421, -1, -2), 0.97, true);
  } else if (id === 2) {
    // parkiran kampus: motor masuk tegak, Undan mengarahkan (tunjuk)
    const masuk = ramp(u, 0.05, 0.88);
    undan(out, cam, 0.74, 3.95, stand("grin", "tunjuk", 410, -1, -3, -3), 1.08, true);
    const mx = -0.58 + masuk * 0.72;
    motorFx(out, mx, 0.5, 4.45, t * 1.4, "#c2453a", 1.55);
    tetangga(out, cam, 2, mx - 0.12, 4.62, sit("neutral", "pegang", 422, 1), 0.98, false, 0.38);
  } else if (id === 3) {
    // tamat SD: Undan kecil terima ijazah di depan sekolah desa
    const terima = ramp(u, 0.28, 0.5);
    kecil(out, cam, -0.42, 3.95, stand(terima > 0.4 ? "grin" : "neutral", terima > 0.4 ? "pegang" : "ulur", 412, 1, 2 + Math.sin(t * 2.1) * 2, 4 + Math.sin(t * 2.1) * 3), 1.02);
    tetangga(out, cam, 0, 0.48, 3.9, stand("grin", terima > 0.4 ? "pegang" : "ulur", 420, -1, -3, Math.sin(t * 1.8) * 3), 1.05, true);
    if (terima > 0.15) ijazahFx(out, -0.22 + (1 - terima) * 0.34, 1.0, 4.35, 0.7);
  } else if (id === 4) {
    // kecil bawa cangkul lewat depan sekolah menuju sawah (track)
    const jalan = ramp(u, 0.03, 0.92);
    const kx4 = -0.72 + jalan * 1.15;
    kecil(out, cam, kx4, 4.25, stroll("neutral", "pegang", 412, 1), 1.04);
    cangkulFx(out, kx4 + 0.52, 1.38, 4.42, 1.0);
    anak(out, cam, 3, 0.8, 3.75, stand("grin", "buku", 433, -1, -2, 5), 0.92, true);
  } else if (id === 5) {
    // mengintip dari balik pintu: kecil menempel pintu, anak belajar di jendela
    const intip = ramp(u, 0.18, 0.45);
    pintuFx(out, 0.02, 1.06, 4.05, 0.35 + intip * 0.65, 1.12);
    kecil(out, cam, -0.58 + intip * 0.14, 3.85, stand("nervous", "pegang", 412, 1, 5 + intip * 5, 7), 1.08);
    cangkulFx(out, -0.24 + intip * 0.14, 1.3, 3.92, 0.95);
    anak(out, cam, 0, 0.58, 4.35, sit("grin", "buku", 430, -1), 0.9, true);
    anak(out, cam, 1, 0.86, 4.7, sit("laugh", "buku", 431, -1), 0.86, true);
  } else if (id === 6) {
    // pintu tertutup: kecil berbalik jalan ke sawah, cangkul di pundak
    const jalan = ramp(u, 0.35, 0.6);
    pintuFx(out, -0.28, 1.06, 3.9, 0, 1.12);
    const kx6 = -0.62 + jalan * 1.42;
    kecil(out, cam, kx6, 4.35,
      jalan > 0.05 ? stroll("nervous", "pegang", 412, 1) : stand("nervous", "pegang", 412, 1, 3, 8), 1.04);
    cangkulFx(out, kx6 + 0.52, 1.38, 4.52, 1.0);
  } else if (id === 7) {
    // ECU toples: koin masuk pas "menabung", isi naik
    const isi = ramp(u, 0.15, 0.8);
    undan(out, cam, -0.55, 3.95, stand("grin", "jangkau", 410, 1, 4, 8), 1.1);
    toplesFx(out, 0.3, 0.72, 4.15, 0.25 + isi * 0.7, 0.92);
    const kp = (isi * 2.6) % 1;
    if (isi < 0.97) koinFx(out, -0.12 + kp * 0.42, 1.42 + Math.sin(kp * Math.PI) * 0.34 - kp * kp * 0.22, 4.35, 0.28);
  } else if (id === 8) {
    // cuci mobil: Undan gosok bodi mobil, busa + ember
    undan(out, cam, -0.12, 4.4, stand("grin", ["sikat", t * 1.6], 410, 1, 5 + Math.sin(t * 5.2) * 3.5, 7), 1.12);
    busaFx(out, 0.38, 0.95, 4.2, t * 0.8, 1.2);
    tetangga(out, cam, 2, 0.82, 4.55, stand("neutral", "emberhijau", 422, -1, -2, 5), 0.96, true);
  } else if (id === 9) {
    // 2012 terpuruk: keluarga sempit malam, Undan hitung uang, 4 anak
    undan(out, cam, -0.5, 3.95, stand("nervous", "pegang", 410, 1, 3, 9), 1.06);
    yanti(out, cam, 0.48, 4.0, stand("nervous", "doa", 411, -1, -2, 7), 1.02, true);
    anak(out, cam, 0, -0.78, 4.75, sit("neutral", "buku", 430, 1), 0.92);
    anak(out, cam, 1, 0.8, 4.8, sit("neutral", "pegang", 431, -1), 0.9, true);
    anak(out, cam, 2, -0.28, 5.0, sit("neutral", "pegang", 432, 1), 0.86);
    anak(out, cam, 3, 0.3, 5.05, sit("neutral", "buku", 433, -1), 0.86, true);
    toplesFx(out, 0.0, 0.42, 4.6, 0.18, 0.55);
  } else if (id === 10) {
    // modal 300rb beli buku: serah uang, tumpukan buku tumbuh
    const beli = ramp(u, 0.32, 0.63);
    undan(out, cam, -0.55, 3.95, stand("grin", beli > 0.5 ? "pegang" : "ulur", 410, 1, 3), 1.07);
    tetangga(out, cam, 0, 0.62, 3.95, stand("grin", beli > 0.5 ? "ulur" : "pegang", 420, -1, -3), 1.04, true);
    bukuTumpukFx(out, 0.05, 0.55, 4.5, 0.2 + beli * 0.8, 1.0);
    if (beli < 0.55) amplopFx(out, -0.02, 0.98, 4.35, 0.55);
  } else if (id === 11) {
    // buka TPA gratis: anak-anak masuk rumah, Undan menyambut di pintu
    const masuk = ramp(u, 0.12, 0.8);
    undan(out, cam, 0.6, 3.9, stand("laugh", "ulur", 410, -1, -3, -3), 1.08, true);
    anak(out, cam, 0, -0.85 + masuk * 1.05, 4.15, stroll("laugh", "buku", 430, 1), 0.96);
    anak(out, cam, 1, -0.9 + masuk * 0.95, 4.7, stroll("grin", "pegang", 431, 1, 0.4), 0.92);
    yanti(out, cam, 0.86, 4.55, stand("laugh", "doa", 411, -1, -2), 0.98, true);
  } else if (id === 12) {
    // Bu Yanti mengajar murid pertama di kelas
    yanti(out, cam, -0.6, 3.95, stand("grin", "buku", 411, 1, 2 + Math.sin(t * 2.2) * 2, 6 + Math.sin(t * 2.2) * 3.5), 1.08);
    anak(out, cam, 0, -0.05, 4.6, sit("grin", "buku", 430, -1), 0.98, true, Math.sin(t * 2.6) * 0.035);
    anak(out, cam, 1, 0.52, 4.75, sit("laugh", "buku", 431, -1), 0.95, true, Math.sin(t * 2.6 + 1.4) * 0.035);
    anak(out, cam, 2, -0.8, 4.85, sit("grin", "buku", 432, 1), 0.92, false, Math.sin(t * 2.6 + 2.8) * 0.035);
    anak(out, cam, 3, 0.86, 4.5, sit("grin", "buku", 433, -1), 0.92, true, Math.sin(t * 2.6 + 4.2) * 0.035);
    bukuLesehanFx(out, -0.05, 0.34, 5.05, 0.56);
    bukuLesehanFx(out, 0.52, 0.34, 5.18, 0.54);
  } else if (id === 13) {
    // cibiran gang: tokoh+tetangga bisik menunjuk, Undan lewat menunduk
    const jalan = ramp(u, 0.05, 0.9);
    undan(out, cam, 0.78 - jalan * 0.55, 4.4, stroll("nervous", "pegang", 410, -1), 1.04, true);
    tokoh(out, cam, -0.35, 3.85, stand("stern", "tunjuk", 413, 1, 3), 1.05);
    tetangga(out, cam, 1, -0.8, 3.75, stand("neutral", "kepala", 421, 1, 2, 4), 0.9);
  } else if (id === 14) {
    // belum berlegalitas: tokoh menggeleng, Undan menunduk pegang kertas
    const geleng = u > 0.55 ? Math.sin(t * 6) * 7 : 0;
    tokoh(out, cam, 0.52, 3.9, stand("stern", "tunjuk", 413, -1, -3, geleng), 1.09, true);
    undan(out, cam, -0.5, 3.95, stand("nervous", "pegang", 410, 1, 3, 9), 1.06);
    ijazahFx(out, -0.24, 0.98, 4.4, 0.62);
  } else if (id === 15) {
    // disebut odong-odong: gerobak odong lewat gang, tetangga tertawa
    const lewat = ramp(u, 0.1, 0.85);
    odongFx(out, -0.55 + lewat * 0.68, 0.78, 4.7, t * 1.1, 1.45);
    tetangga(out, cam, 0, 0.8, 4.45, stand("laugh", "tunjuk", 420, -1, -3, -4), 1.05, true);
    undan(out, cam, -0.72, 4.0, stand("nervous", "pegang", 410, 1, 2, 7), 1.05);
  } else if (id === 16) {
    // Yanti pulang menangis jalan gang, air mata jatuh
    const jalan = ramp(u, 0.03, 0.92);
    const gx = -0.72 + jalan * 1.05;
    yanti(out, cam, gx, 3.95, stroll("nervous", "kepala", 411, 1), 1.04);
    airMataFx(out, gx + 0.18, 1.35, 4.25, t * 0.9);
    tetangga(out, cam, 1, 0.78, 3.8, stand("neutral", "pegang", 421, -1, -2), 0.9, true);
  } else if (id === 17) {
    // Undan menenangkan Yanti di teras rumah
    const tenang = ramp(u, 0.22, 0.6);
    undan(out, cam, -0.48, 3.95, stand("grin", tenang > 0.3 ? "ulur" : "pegang", 410, 1, 3, tenang * -3), 1.08);
    yanti(out, cam, 0.45, 3.95, stand(tenang > 0.55 ? "relief" : "nervous", tenang > 0.55 ? "doa" : "kepala", 411, -1, -2 + Math.sin(t * 3.1) * (1 - tenang) * 2, 8 - tenang * 6 + Math.sin(t * 3.1) * (1 - tenang) * 3), 1.04, true);
  } else if (id === 18) {
    // murid bertambah + dua relawan membantu mengajar
    const masuk = ramp(u, 0.1, 0.8);
    yanti(out, cam, -0.62, 3.95, stand("laugh", "buku", 411, 1, 2, 5), 1.06);
    relawan(out, cam, 0.42, 3.95, stand("grin", "buku", 414, -1, -2, 5), 1.02, true);
    tetangga(out, cam, 0, 0.82, 4.3, stand("grin", "buku", 420, -1, -2, 5), 0.98, true);
    anak(out, cam, 0, -0.7 + masuk * 0.55, 4.65, stroll("laugh", "buku", 430, 1), 0.95);
    anak(out, cam, 2, 0.18, 4.8, sit("grin", "buku", 432, -1), 0.94, true);
    anak(out, cam, 1, -0.55, 4.95, sit("laugh", "buku", 431, 1), 0.92);
  } else if (id === 19) {
    // legalitas yayasan: ijazah diserahkan ke lulusan
    const serah = ramp(u, 0.55, 0.4);
    undan(out, cam, -0.52, 3.95, stand("laugh", serah > 0.5 ? "pegang" : "ulur", 410, 1, 3, -3), 1.08);
    anak(out, cam, 3, 0.38, 4.0, stand("laugh", serah > 0.5 ? "pegang" : "ulur", 433, -1, -3, -3), 1.0, true);
    ijazahFx(out, -0.08 + serah * 0.12, 1.12, 4.4, 0.7);
    yanti(out, cam, 0.8, 4.45, stand("laugh", "doa", 411, -1, -2), 0.98, true);
  } else if (id === 20) {
    // pindah dari rumah sewa samping masjid: angkat kardus keluar
    const jalan = ramp(u, 0.08, 0.86);
    undan(out, cam, 0.62 - jalan * 1.3, 4.3, stroll("nervous", "kardus", 410, -1), 1.05, true);
    yanti(out, cam, 0.88 - jalan * 1.1, 3.85, stroll("nervous", "kardus", 411, -1, 0.4), 0.99, true);
    anak(out, cam, 0, -0.78, 4.5, stand("neutral", "buku", 430, 1, 2, 5), 0.93);
  } else if (id === 21) {
    // mertua meminjamkan rumah: kunci berpindah tangan
    const serah = ramp(u, 0.4, 0.4);
    mertua(out, cam, -0.52, 3.95, stand("grin", serah > 0.5 ? "pegang" : "ulur", 416, 1, 3), 1.06);
    undan(out, cam, 0.5, 3.95, stand("laugh", serah > 0.5 ? "pegang" : "ulur", 410, -1, -3, 4), 1.07, true);
    kunciFx(out, -0.2 + serah * 0.42, 1.14, 4.4, 0.44);
  } else if (id === 22) {
    // ruang tamu jadi kelas + perpustakaan
    yanti(out, cam, -0.62, 3.95, stand("grin", "buku", 411, 1, 2, 6), 1.06);
    anak(out, cam, 0, -0.08, 4.65, sit("grin", "buku", 430, -1), 0.97, true);
    anak(out, cam, 1, 0.45, 4.85, sit("laugh", "buku", 431, -1), 0.94, true);
    undan(out, cam, 0.8, 4.05, stand("grin", "pegang", 410, -1, -2), 1.02, true);
    bukuLesehanFx(out, -0.08, 0.34, 5.08, 0.56);
  } else if (id === 23) {
    // malam ruangan sama jadi tempat tidur: keluarga di kasur
    kasurFx(out, 0, 5.05);
    undan(out, cam, -0.62, 4.7, sit("relief", "doa", 410, 1), 1.04, false, 0.14);
    yanti(out, cam, 0.55, 4.75, sit("relief", "pegang", 411, -1), 1.02, true, 0.14);
    anak(out, cam, 0, 0.05, 5.0, sit("neutral", "pegang", 430, -1), 0.92, true, 0.14);
    anak(out, cam, 1, -0.85, 5.05, sit("neutral", "buku", 431, 1), 0.9, false, 0.14);
  } else if (id === 24) {
    // sempit: anak antre masuk, sebagian menunggu
    const antre = ramp(u, 0.1, 0.85);
    yanti(out, cam, 0.72, 3.95, stand("grin", "tunjuk", 411, -1, -3), 1.05, true);
    anak(out, cam, 0, -0.05 + antre * 0.4, 4.25, stroll("grin", "buku", 430, 1), 0.96);
    anak(out, cam, 1, -0.45 + antre * 0.4, 4.65, stroll("neutral", "pegang", 431, 1, 0.4), 0.93);
    anak(out, cam, 2, -0.82 + antre * 0.38, 5.0, stroll("grin", "buku", 432, 1, 0.7), 0.9);
    anak(out, cam, 3, 0.32, 4.85, sit("grin", "buku", 433, -1), 0.92, true);
  } else if (id === 25) {
    // donasi berdatangan: donatur serah amplop besar
    const serah = ramp(u, 0.5, 0.42);
    donatur(out, cam, -0.52, 3.95, stand("grin", "ulur", 415, 1, 3), 1.08);
    undan(out, cam, 0.5, 3.95, stand("laugh", "ulur", 410, -1, -3, 5), 1.07, true);
    amplopFx(out, -0.06 + serah * 0.12, 1.1, 4.4, 0.62);
  } else if (id === 26) {
    // tanah dibeli gedung dibangun: pekerja angkat bata ke dinding
    const angkat = ramp(u, 0.35, 0.6);
    undan(out, cam, -0.58, 4.1, stand("grin", "jangkau", 410, 1, 5, -4), 1.08);
    bataFx(out, -0.14, 0.88 + angkat * 0.42, 4.45, 0.72);
    relawan(out, cam, 0.6, 4.15, stand("grin", "jangkau", 414, -1, -5, -4), 1.05, true);
    bataFx(out, 0.22, 0.82, 4.6, 0.62);
  } else if (id === 27) {
    // hero gedung 3 lantai: Undan menyapu halaman (liputan Feb 2020)
    undan(out, cam, -0.42, 4.85, stand("grin", ["sapu", t * 0.85], 410, 1, 4, 7), 1.14);
    anak(out, cam, 1, 0.42, 5.05, stand("laugh", "buku", 431, -1, -2, 4), 1.0, true);
    yanti(out, cam, 0.82, 4.75, stand("grin", "doa", 411, -1, -2), 1.04, true);
  } else if (id === 28) {
    // kelas warna-warni + perpustakaan + hidroponik
    yanti(out, cam, -0.62, 3.95, stand("grin", "buku", 411, 1, 2, 6), 1.06);
    anak(out, cam, 0, -0.08, 4.65, sit("laugh", "buku", 430, -1), 0.97, true);
    anak(out, cam, 2, 0.45, 4.85, sit("grin", "buku", 432, -1), 0.94, true);
    anak(out, cam, 1, -0.82, 4.9, sit("grin", "buku", 431, 1), 0.92);
    bukuLesehanFx(out, -0.08, 0.34, 5.08, 0.56);
    kelasWarnaFx(out, 0.42, 1.72, 3.55);
  } else if (id === 29) {
    // 60 RA + 220 TPA: rombongan anak masuk gedung
    const masuk = ramp(u, 0.05, 0.9);
    anak(out, cam, 0, -0.85 + masuk * 1.0, 4.3, stroll("laugh", "buku", 430, 1), 0.98);
    anak(out, cam, 1, -0.9 + masuk * 0.9, 4.8, stroll("grin", "pegang", 431, 1, 0.4), 0.94);
    anak(out, cam, 2, -0.35 + masuk * 0.55, 4.55, stroll("laugh", "buku", 432, 1, 0.2), 0.96);
    undan(out, cam, 0.78, 4.1, stand("laugh", "ulur", 410, -1, -3), 1.06, true);
  } else if (id === 30) {
    // TPA gratis, yang mampu membayar: satu ibu serah amplop, anak lain lewat
    const jalan = ramp(u, 0.1, 0.85);
    tetangga(out, cam, 1, -0.5, 3.95, stand("grin", "ulur", 421, 1, 3), 1.04);
    yanti(out, cam, 0.45, 3.95, stand("grin", "ulur", 411, -1, -3, 4), 1.05, true);
    amplopFx(out, -0.08 + jalan * 0.1, 1.1, 4.4, 0.55);
    anak(out, cam, 0, -0.85 + jalan * 0.8, 4.9, stroll("laugh", "buku", 430, 1), 0.94);
  } else if (id === 31) {
    // membina anak yatim: Undan serah buku ke remaja
    const serah = ramp(u, 0.45, 0.42);
    undan(out, cam, -0.52, 3.95, stand("grin", serah > 0.5 ? "pegang" : "ulur", 410, 1, 3), 1.08);
    tetangga(out, cam, 2, 0.5, 3.95, stand("laugh", serah > 0.5 ? "buku" : "ulur", 422, -1, -3, 4), 1.02, true);
    if (serah <= 0.6) bukuTumpukFx(out, -0.02, 1.02, 4.4, 0.55, 0.66);
    anak(out, cam, 3, 0.82, 4.6, stand("grin", "buku", 433, -1, -2, 5), 0.94, true);
  } else if (id === 32) {
    // cibiran masih ada: tetangga bisik, Undan tetap menyapu senyum
    undan(out, cam, -0.35, 4.05, stand("grin", ["sapu", t * 0.8], 410, 1, 4, 6), 1.08);
    tetangga(out, cam, 0, 0.55, 3.95, stand("neutral", "kepala", 420, -1, -3, 4), 1.03, true);
    tetangga(out, cam, 1, 0.8, 4.6, stand("neutral", "pegang", 421, -1, -2), 0.95, true);
  } else if (id === 33) {
    // penutup: Undan membukakan pintu, anak-anak masuk gedung
    const masuk = ramp(u, 0.25, 0.7);
    pintuFx(out, 0.05, 1.08, 3.95, 0.25 + masuk * 0.75, 1.14);
    undan(out, cam, 0.7, 4.4, stand("laugh", "ulur", 410, -1, -3, -3), 1.1, true);
    anak(out, cam, 0, -0.85 + masuk * 1.2, 4.5, stroll("laugh", "buku", 430, 1), 0.98);
    anak(out, cam, 1, -0.9 + masuk * 1.05, 5.0, stroll("grin", "pegang", 431, 1, 0.4), 0.94);
    yanti(out, cam, 0.84, 4.85, stand("laugh", "doa", 411, -1, -2), 1.0, true);
  }
  for (const fx of out.fx) {
    if (fx.key.startsWith("blob|")) continue;
    fx.x = Math.max(-0.88, Math.min(0.88, fx.x));
  }
  return out;
};
export { FPS };
