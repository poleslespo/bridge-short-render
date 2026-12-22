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

// ---------------- tokoh Ep.35 Perang Topat Lingsar ----------------
// AUDIT TARGET: ketupat NEMPEL genggaman (prop kartu toon lempar/anyam/
// tebar/pegang), ketupat terbang parabola KENA kubu lawan lalu jatuh,
// dipungut masuk keranjang (isi naik), ditebar sawah, digantung pohon.
// Kerbau arak hidup saja, TANPA penyembelihan. Nol label atas.
const HINDU: Outfit[] = [
  { jacket: "#f2ead8", pants: "#7a4a6e", boots: "#4a3426", hat: "cap", cap: "#f7f2e4", sash: "#e8c45a", skin: "#a8744e", belt: null },
  { jacket: "#f2c94c", pants: "#5a3a5e", boots: "#4a3426", hat: "cap", cap: "#e8dcc2", sash: "#c2453a", skin: "#c99067", belt: null },
  { jacket: "#f7f2e4", dress: "#8a4a7a", pants: "#5a3a5e", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#c99067", belt: null },
  { jacket: "#e8843a", dress: "#6e3a5e", pants: "#5a3a5e", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#a8744e", belt: null },
];
const SASAK: Outfit[] = [
  { jacket: "#3f7a5a", pants: "#4a4238", boots: "#2b2b33", hat: "peci", skin: "#a8744e", belt: null },
  { jacket: "#e8e2d2", pants: "#37404d", boots: "#2b2b33", hat: "peci", skin: "#c99067", belt: null },
  { jacket: "#5a8fc2", dress: "#3f6a8a", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#2e7a8a", skin: "#c99067", gamis: true },
  { jacket: "#c25a7a", dress: "#7a3a52", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#a83a5e", skin: "#a8744e", gamis: true },
];
const SESEPUH: Outfit = { jacket: "#e8dcc2", pants: "#5a4a38", boots: "#4a3426", hat: "cap", cap: "#d8cbb0", moustache: "#d8d8d8", skin: "#8a5f3f", belt: null };
const ANAK: Outfit[] = [
  { jacket: "#e2453c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#f2c94c", skin: "#c99067", build: "kid", belt: null },
  { jacket: "#3fae6a", pants: "#5a4a38", boots: "#f4f1ea", hat: "hair", hair: "#241a14", skin: "#a8744e", build: "kid", belt: null },
];
type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x0: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false) => {
  const x = Math.max(-0.97, Math.min(0.97, x0 * 0.44)); // v3 zona aman: badan utuh di frame (setengah lebar frame +-1,55m, badan +-0,34m)
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  blob(out, x, y, z, scale);
};
const hindu = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.97, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 210 + v, o: HINDU[v % 4], okey: "hindu35_" + (v % 4) }, x, y, z, fo, scale, mirror);
const sasak = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.97, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 230 + v, o: SASAK[v % 4], okey: "sasak35_" + (v % 4) }, x, y, z, fo, scale, mirror);
const sesepuh = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.96, mirror = false) =>
  addPerson(out, cam, { i: 250, o: SESEPUH, okey: "sesepuh35" }, x, 0, z, fo, scale, mirror);
const anak = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.92, mirror = false) =>
  addPerson(out, cam, { i: 260 + v, o: ANAK[v % 2], okey: "anak35_" + (v % 2) }, x, 0, z, fo, scale, mirror);

// ---------------- properti fx Ep.35 ----------------
// v3: sparkle bintang kuning DIHAPUS (Rangga 22 Des: "ada bintang di
// setiap frame" — fx dekoratif tanpa makna cerita, terbaca rating).
// Fungsi dipertahankan sebagai no-op agar 10 call site tidak berubah.
const sparkle = (_out: Stage, _x: number, _y: number, _z: number, _s: number, _ph = 0) => {};
const drawKetupatShape = (p: Pen, cx: number, cy: number, s: number) => {
  // kantong ketupat bervolume: belah membulat, anyaman kotak selang-
  // seling terang/gelap, highlight kiri, ekor daun panjang menjuntai
  p.stroke([[cx, cy - s * 0.92], [cx + s * 0.42, cy - s * 1.55]], s * 0.15, "#7a9a3a");
  p.stroke([[cx, cy - s * 0.92], [cx - s * 0.46, cy - s * 1.45]], s * 0.15, "#8fae44");
  p.stroke([[cx, cy - s * 0.92], [cx + s * 0.08, cy - s * 1.62]], s * 0.11, "#a8c254");
  const pts: [number, number][] = [];
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2;
    const rx = Math.sin(a) * s * 0.92, ry = -Math.cos(a) * s * (0.88 - 0.3 * Math.abs(Math.sin(a)));
    pts.push([cx + rx, cy + ry]); }
  p.poly(pts, "#93b848", Math.max(3, s * 0.09));
  p.clip(pts, () => {
    const cell = s * 0.34;
    for (let gy = -3; gy < 3; gy++) for (let gx = -3; gx < 3; gx++) {
      if ((gx + gy) % 2) continue;
      const px = cx + gx * cell, py = cy + gy * cell;
      p.poly([[px, py - cell / 2], [px + cell / 2, py], [px, py + cell / 2], [px - cell / 2, py]], "#b9d36a", 0);
    }
    for (let i = -3; i <= 3; i++) {
      p.stroke([[cx - s, cy + i * cell], [cx + s, cy + i * cell - s * 0.5]], s * 0.055, "rgba(90,120,40,0.8)");
      p.stroke([[cx - s, cy + i * cell], [cx + s, cy + i * cell + s * 0.5]], s * 0.055, "rgba(90,120,40,0.8)");
    }
    p.ell(cx - s * 0.3, cy - s * 0.34, s * 0.3, s * 0.46, "rgba(255,255,230,0.34)", 0);
  });
  p.poly(pts, "rgba(0,0,0,0)", Math.max(3, s * 0.09));
};
const ketupatFx = (out: Stage, x: number, y: number, z: number, s: number, rot = 0) => {
  out.fx.push({ key: "ketupat35", cw: 160, ch: 220, draw: (p) => drawKetupatShape(p, 80, 118, 58),
    x, y, z, w: s, h: s * 1.375, rot });
};
/** ketupat berserakan di tanah (count terbaca), hilang saat dipungut */
const ketupatScatter = (out: Stage, x: number, z: number, count: number, w = 3.0, seed = 3) => {
  const n = Math.max(0, Math.min(42, Math.round(count)));
  if (!n) return;
  out.fx.push({ key: `kscat35_${seed}_${n}`, cw: 680, ch: 320, draw: (p) => {
    const rnd = (i: number, k: number) => { const v = Math.sin(i * 127.1 + seed * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < n; i++) {
      const px = 44 + rnd(i, 1) * 592, py = 66 + rnd(i, 2) * 218;
      drawKetupatShape(p, px, py, 13 + rnd(i, 3) * 6);
    }
  }, x, y: 0.3, z, w, h: w * 0.47 });
};
/** keranjang anyaman isi ketupat naik sesuai fill */
const keranjangFx = (out: Stage, x: number, z: number, fill: number, s = 0.85) => {
  const fk = Math.round(Math.max(0, Math.min(1, fill)) * 10);
  out.fx.push({ key: `keranjang35_${fk}`, cw: 360, ch: 360, draw: (p) => {
    const handle: [number, number][] = [];
    for (let i = 0; i <= 16; i++) { const a = Math.PI * (i / 16); handle.push([180 - Math.cos(a) * 118, 132 - Math.sin(a) * 104]); }
    p.stroke(handle, 13, "#8a6a44");
    const body: [number, number][] = [[58, 132], [302, 132], [282, 322], [78, 322]];
    p.poly(body, "#c9a86a", 10);
    p.clip(body, () => {
      for (let i = 0; i < 7; i++) p.stroke([[52, 162 + i * 27], [308, 148 + i * 27]], 9, i % 2 ? "#a8845a" : "#dcbc82");
      for (let i = 0; i < 8; i++) p.stroke([[78 + i * 30, 128], [92 + i * 27, 326]], 8, "rgba(138,106,68,0.65)");
    });
    p.poly(body, "rgba(0,0,0,0)", 10);
    p.ell(180, 132, 122, 24, "#a8845a", 8);
    for (let i = 0; i < fk; i++) {
      const px = 96 + (i % 4) * 56, py = 116 - Math.floor(i / 4) * 34;
      drawKetupatShape(p, px, py, 30);
    }
  }, x, y: s * 0.5, z, w: s, h: s });
};
/** kerbau arak hidup hadap kanan (flip=kiri): tanduk melengkung, kalung
 *  bunga, kaki melangkah phase. TANPA penyembelihan. */
const kerbauFx = (out: Stage, x: number, y: number, z: number, s: number, phase: number, flip = false) => {
  const pk = Math.round(((phase % 1) + 1) % 1 * 8);
  out.fx.push({ key: `kerbau35_${pk}`, cw: 900, ch: 620, draw: (p) => {
    const sw = Math.sin(pk / 8 * Math.PI * 2);
    // kaki melangkah bergantian
    for (const [lx, ph] of [[268, 0], [348, 1], [612, 1], [688, 0]] as const) {
      const off = (ph ? sw : -sw) * 30;
      p.stroke([[lx, 398], [lx + off * 0.5, 488], [lx + off, 566]], 44, "#4a4448");
      p.poly([[lx + off - 30, 552], [lx + off + 38, 552], [lx + off + 38, 582], [lx + off - 30, 582]], "#2e2a2c", 7);
    }
    // ekor
    p.stroke([[196, 268], [140, 380], [152, 486]], 20, "#4a4448");
    p.poly([[128, 470], [178, 470], [166, 540], [140, 540]], "#2e2a2c", 7);
    // badan gembung + punuk
    p.poly([[196, 300], [252, 208], [430, 168], [660, 182], [756, 248], [752, 392], [668, 448], [300, 452], [212, 404]], "#5d565c", 12);
    p.poly([[300, 206], [430, 168], [540, 178], [470, 238], [340, 244]], "rgba(255,255,255,0.18)", 0);
    p.ell(468, 196, 92, 40, "#6b646c", 8); // punuk
    // kepala + moncong + tanduk melengkung besar
    p.poly([[716, 216], [824, 252], [846, 368], [788, 446], [706, 420], [682, 300]], "#554e54", 12);
    p.ell(800, 404, 52, 42, "#7d747c", 9);
    p.dot(782, 402, 10, "#2e2a2c"); p.dot(822, 402, 10, "#2e2a2c");
    p.dot(752, 308, 13, "#241726"); p.dot(757, 303, 4, "#ffffff");
    p.ell(700, 262, 44, 24, "#6b646c", 8); // telinga
    const horn: [number, number][] = [];
    for (let i = 0; i <= 14; i++) { const a = Math.PI * (0.15 + i / 14 * 1.05); horn.push([742 + Math.cos(a) * 118, 238 - Math.sin(a) * 104]); }
    p.stroke(horn, 30, "#d8cbb0");
    p.stroke(horn, 12, "#b8a888");
    // kalung bunga + kain punggung warna
    p.poly([[330, 196], [600, 186], [636, 300], [360, 316]], "#c2453a", 9);
    p.poly([[330, 196], [600, 186], [610, 236], [346, 248]], "#f2c94c", 0);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.15 + i * 0.13);
      p.dot(724 + Math.cos(a) * 66, 330 + Math.sin(a) * 78, 15, ["#f28a4a", "#f2c94c", "#e86a8a"][i % 3]);
    }
    // tali tuntun dari hidung ke kiri (dipegang pengarak di cast)
    p.stroke([[806, 430], [880, 486]], 9, "#8a6a44");
  }, x, y, z, w: flip ? -s : s, h: s * 0.69 });
};
/** tumpukan daun kelapa panjang untuk anyaman */
const daunFx = (out: Stage, x: number, z: number, s = 1.15) => {
  out.fx.push({ key: "daun35", cw: 520, ch: 300, draw: (p) => {
    for (let i = 0; i < 11; i++) {
      const a = -0.5 + i * 0.1, bx = 260 + Math.sin(a) * 60;
      p.stroke([[bx, 282], [bx + Math.sin(a) * 230, 282 - Math.cos(a) * 238]], 17, i % 2 ? "#a8c254" : "#8fae44");
      p.stroke([[bx, 282], [bx + Math.sin(a) * 230, 282 - Math.cos(a) * 238]], 6, "#c2d878");
    }
    p.poly([[196, 252], [326, 252], [312, 296], [210, 296]], "#8a6a44", 8);
  }, x, y: s * 0.29, z, w: s, h: s * 0.58 });
};
/** riak air kolam mata air (fisik, bukan sparkle) */
const riakFx = (out: Stage, x: number, y: number, z: number, ph: number) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `riak35_${k}`, cw: 360, ch: 140, draw: (p) => {
    for (let i = 0; i < 3; i++) {
      const r = 34 + ((k / 6 + i / 3) % 1) * 96;
      p.arc(180, 70, r, r * 0.3, 15, 345, 6, "rgba(220,245,252,0.9)");
    }
  }, x, y, z, w: 1.5, h: 0.58, soft: true });
};
/** beras dituang dari mangkuk ke ketupat (L12 fase diisi beras) */
const berasFx = (out: Stage, x: number, y: number, z: number, ph: number) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 5);
  out.fx.push({ key: `beras35_${k}`, cw: 300, ch: 360, draw: (p) => {
    p.poly([[52, 62], [196, 40], [182, 104], [70, 116]], "#8a6a44", 8); // mangkuk miring
    p.ell(124, 62, 66, 20, "#f4ecd8", 6); // beras di mangkuk
    for (let i = 0; i < 16; i++) {
      const yy = 118 + ((i * 37 + k * 29) % 150);
      p.dot(196 + Math.sin(i * 2.4) * 13, yy, 5.5, "#f8f2e0");
    }
    drawKetupatShape(p, 198, 312, 42); // ketupat di bawah aliran
  }, x, y, z, w: 0.95, h: 1.14 });
};
/** panci rebus beruap dengan ketupat di dalamnya (L12 fase direbus) */
const panciFx = (out: Stage, x: number, y: number, z: number, ph: number) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 5);
  out.fx.push({ key: `panci35_${k}`, cw: 360, ch: 420, draw: (p) => {
    for (let i = 0; i < 6; i++) {
      const px = 96 + (i % 3) * 78 + Math.sin((k / 5 + i * 0.35) * Math.PI * 2) * 14;
      p.ell(px, 92 - i * 13, 30 + i * 3, 20 + i * 2, "rgba(248,252,252,0.85)", 4);
    }
    drawKetupatShape(p, 138, 196, 34); drawKetupatShape(p, 224, 188, 34);
    p.poly([[52, 208], [308, 208], [284, 392], [76, 392]], "#5a626c", 10);
    p.ell(180, 208, 128, 26, "#8d949c", 8);
    p.poly([[120, 392], [240, 392], [216, 414], [144, 414]], "#e8843a", 6); // api tungku
  }, x, y, z, w: 1.15, h: 1.34 });
};
/** plakat warisan budaya: papan simbol ketupat, tanpa tulisan (L24) */
const plakatFx = (out: Stage, x: number, y: number, z: number) => {
  out.fx.push({ key: "plakat35", cw: 320, ch: 420, draw: (p) => {
    p.stroke([[160, 300], [160, 410]], 18, "#6e4f36");
    p.stroke([[96, 410], [224, 410]], 16, "#6e4f36");
    p.poly([[42, 36], [278, 36], [278, 300], [42, 300]], "#7a4a34", 12);
    p.poly([[62, 56], [258, 56], [258, 280], [62, 280]], "#e8dcc2", 7);
    drawKetupatShape(p, 160, 142, 52);
    for (let i = 0; i < 3; i++) p.stroke([[96, 222 + i * 24], [224, 222 + i * 24]], 9, "#8a6a44");
  }, x, y, z, w: 0.95, h: 1.25 });
};
/** ketupat tergantung tali dari dahan (L23), tali menyambung ke atas */
const gantungFx = (out: Stage, x: number, y: number, z: number, sway: number) => {
  out.fx.push({ key: "gantung35", cw: 160, ch: 340, draw: (p) => {
    p.stroke([[80, 6], [80, 128]], 7, "#8a6a44");
    drawKetupatShape(p, 80, 196, 56);
  }, x, y, z, w: 0.42, h: 0.9, rot: sway });
};
/** ketupat terbang parabola dari pelempar ke sasaran + jejak gerak */
const terbang = (out: Stage, x0: number, y0: number, x1: number, y1: number, z: number, k: number, s = 0.34) => {
  if (k < 0 || k > 1) return;
  const x = x0 + (x1 - x0) * k;
  const y = y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * 1.05;
  ketupatFx(out, x, y, z, s, (k - 0.5) * 1.6);
  if (k > 0.12) {
    const kx = Math.max(0, k - 0.14);
    ketupatFx(out, x0 + (x1 - x0) * kx, y0 + (y1 - y0) * kx + Math.sin(kx * Math.PI) * 1.05, z - 0.06, s * 0.72, (kx - 0.5) * 1.6);
  }
};
const lemparK = (u: number, off: number) => {
  const c = (u * 2.6 + off) % 1;
  return c < 0.32 ? c / 0.32 * 0.55 : 0.55 + (c - 0.32) / 0.68 * 0.45;
};
const terbangK = (u: number, off: number) => {
  const c = (u * 2.6 + off) % 1;
  return c < 0.32 ? -1 : (c - 0.32) / 0.68;
};

/** staging per beat 1:1 naskah Ep.35. Zona aksi z~3,6. */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const f = Math.round(t * FPS);
  const { u } = beatLocal(f);
  const doa = (expr: FrontOpts["expr"] = "neutral", i = 210): FrontOpts => ({
    mode: "stand", expr, prop: "doa", facing: 0, look: 0, tilt: 2, headTilt: 6, blink: lidAt(t, i),
  });
  const lempar = (off: number, expr: FrontOpts["expr"] = "laugh", i = 210): FrontOpts => ({
    mode: "stand", expr, prop: ["lempar", lemparK(u, off)], facing: 1, look: 1, tilt: 3, blink: lidAt(t, i),
  });

  if (id === 1) {
    // L01 HOOK CU diam: dua kubu perang ketupat, beterbangan kena lawan
    hindu(out, cam, 0, -1.2, 3.9, lempar(0, "laugh", 210), 1.04);
    hindu(out, cam, 2, -2.05, 4.45, lempar(0.45, "grin", 212), 0.98);
    sasak(out, cam, 0, 1.3, 3.9, lempar(0.25, "laugh", 230), 1.04, true);
    sasak(out, cam, 2, 2.15, 4.45, lempar(0.7, "grin", 232), 0.98, true);
    terbang(out, -0.95, 1.85, 1.45, 1.35, 4.0, terbangK(u, 0));
    terbang(out, 1.05, 1.85, -1.35, 1.3, 4.05, terbangK(u, 0.25));
    terbang(out, -1.95, 1.7, 2.4, 1.25, 4.4, terbangK(u, 0.45), 0.3);
    terbang(out, 2.05, 1.7, -2.3, 1.2, 4.45, terbangK(u, 0.7), 0.3);
    ketupatScatter(out, 0.1, 4.8, 10 + u * 16, 2.6, 1);
  } else if (id === 2) {
    // L02 v4: "bukan perang beneran" salaman tertawa, pas "pulang"
    // (u~0.55) dua umat jalan pulang berdampingan, tanpa dendam.
    const pulang = ramp(u, 0.52, 0.42);
    const geser = pulang * 1.5;
    const jalan = pulang > 0.03;
    hindu(out, cam, 1, -0.85 + geser, 3.65, { mode: jalan ? "stroll" : "stand", phase: (t * 1.6) % 1, expr: "laugh", prop: jalan ? "ketupatpegang" : "ulur", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 211) }, 1.02);
    sasak(out, cam, 1, 0.55 + geser, 3.8, { mode: jalan ? "stroll" : "stand", phase: (t * 1.6 + 0.4) % 1, expr: "laugh", prop: jalan ? "ketupatpegang" : "ulur", facing: jalan ? 1 : -1, look: jalan ? 1 : -1, tilt: -2, blink: lidAt(t, 231) }, 1.02, !jalan);
    hindu(out, cam, 3, -2.15 + geser, 4.25, { mode: jalan ? "stroll" : "stand", phase: (t * 1.6 + 0.2) % 1, expr: "grin", prop: "ketupatpegang", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 213) }, 0.97);
    sasak(out, cam, 3, 1.9 + geser * 0.7, 4.3, { mode: jalan ? "stroll" : "stand", phase: (t * 1.6 + 0.6) % 1, expr: "grin", prop: "ketupatpegang", facing: jalan ? 1 : -1, look: jalan ? 1 : -1, tilt: -2, blink: lidAt(t, 233) }, 0.97, !jalan);
    ketupatScatter(out, -0.6, 4.9, 22, 2.7, 2);
  } else if (id === 3) {
    // L03 v4 PAN: "Ini Perang Topat di Lingsar" — kompleks utuh dua
    // bangunan, warga dua umat masuk bawa keranjang ketupat.
    const masuk = ramp(u, 0.05, 0.8);
    hindu(out, cam, 0, -2.6 + masuk * 0.9, 4.15, { mode: "stroll", phase: (t * 1.6) % 1, expr: "grin", prop: "ketupatpegang", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 210) }, 0.94);
    sasak(out, cam, 0, 2.7 - masuk * 0.9, 4.15, { mode: "stroll", phase: (t * 1.6 + 0.4) % 1, expr: "grin", prop: "ketupatpegang", facing: -1, look: -1, tilt: -2, blink: lidAt(t, 230) }, 0.94, true);
    hindu(out, cam, 2, -0.85, 4.45, doa("grin", 212), 0.9);
    sasak(out, cam, 2, 0.95, 4.45, doa("grin", 232), 0.9);
    keranjangFx(out, -3.2 + masuk * 0.9, 4.55, 0.95, 0.82);
    keranjangFx(out, 3.3 - masuk * 0.9, 4.55, 0.95, 0.82);
  } else if (id === 4) {
    // L04 v4 CRANE: satu kompleks dua tempat ibadah sekaligus — kelompok
    // Hindu di sisi Pura Gaduh (kiri), Sasak di sisi Kemaliq (kanan).
    hindu(out, cam, 0, -2.2, 4.15, doa("neutral", 210), 0.94);
    hindu(out, cam, 2, -1.5, 4.4, doa("neutral", 212), 0.92);
    sasak(out, cam, 0, 2.25, 4.15, doa("neutral", 230), 0.94);
    sasak(out, cam, 2, 1.55, 4.4, doa("neutral", 232), 0.92);
    sesepuh(out, cam, 0.05, 4.55, { mode: "stand", expr: "grin", prop: "ulur", facing: 0, look: 0, tilt: 0, blink: lidAt(t, 250) }, 0.94);
  } else if (id === 5) {
    // L05 DIAM Pura Gaduh: umat Hindu berdoa membawa sesaji nampan
    hindu(out, cam, 2, -0.7, 3.65, { mode: "stand", expr: "neutral", prop: "nampan", facing: 1, look: 1, tilt: 3, headTilt: 8, blink: lidAt(t, 212) }, 1.03);
    hindu(out, cam, 0, 0.75, 3.8, doa("neutral", 210), 1.0);
    hindu(out, cam, 1, 2.1, 4.25, doa("neutral", 211), 0.96);
    hindu(out, cam, 3, -2.15, 4.25, { mode: "stand", expr: "neutral", prop: "nampan", facing: 1, look: 1, tilt: 3, headTilt: 8, blink: lidAt(t, 213) }, 0.96);
    sparkle(out, -0.7, 1.65, 4.15, 0.36, t * 1.6);
  } else if (id === 6) {
    // L06 v4 PUSH Kemaliq: masyarakat Muslim Sasak berdoa, tokoh besar.
    sasak(out, cam, 0, -0.8, 3.6, doa("neutral", 230), 1.06);
    sasak(out, cam, 2, 0.75, 3.75, doa("neutral", 232), 1.03);
    sasak(out, cam, 1, 2.1, 4.25, doa("neutral", 231), 0.98);
    sasak(out, cam, 3, -2.15, 4.25, doa("neutral", 233), 0.98);
  } else if (id === 7) {
    // L07 v4 TILT CU mata air: dua umat menjangkau kolam yang sama di
    // tengah, riak air pas kata "mata air" (u~0.3), dijaga bersama.
    const ciduk = ramp(u, 0.25, 0.5);
    hindu(out, cam, 0, -1.55, 3.95, { mode: "stand", expr: "grin", prop: "jangkau", facing: 1, look: 1, tilt: 4 + ciduk * 6, headTilt: 6 + ciduk * 7, blink: lidAt(t, 210) }, 1.04);
    sasak(out, cam, 0, 1.65, 3.95, { mode: "stand", expr: "grin", prop: "jangkau", facing: -1, look: -1, tilt: -4 - ciduk * 6, headTilt: 6 + ciduk * 7, blink: lidAt(t, 230) }, 1.04, true);
    if (ciduk > 0.15) riakFx(out, 0.1, 0.72, 2.6, t * 0.7);
    hindu(out, cam, 2, -2.7, 4.5, doa("grin", 212), 0.94);
    sasak(out, cam, 2, 2.85, 4.5, doa("grin", 232), 0.94);
  } else if (id === 8) {
    // L08 v4 PAN flashback: sesepuh bercerita (tuturan sesepuh), pura
    // setengah jadi + perancah + bata di belakang, penentang menunjuk
    // pas kata "ditentang" (u~0.8).
    const tolak = ramp(u, 0.68, 0.25);
    sesepuh(out, cam, -1.75, 3.75, { mode: "stand", expr: "neutral", prop: "tunjuk", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 250) }, 1.03);
    hindu(out, cam, 0, -0.35, 4.1, { mode: "stand", expr: tolak > 0.4 ? "nervous" : "neutral", prop: "pegang", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 210) }, 1.0);
    sasak(out, cam, 0, 1.55, 3.95, { mode: "stand", expr: tolak > 0.2 ? "stern" : "neutral", prop: tolak > 0.2 ? "tunjuk" : "pegang", facing: -1, look: -1, tilt: -3 - tolak * 2, blink: lidAt(t, 230) }, 1.02, true);
    sasak(out, cam, 1, 2.65, 4.45, { mode: "stand", expr: tolak > 0.2 ? "stern" : "neutral", prop: "pegang", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 231) }, 0.95, true);
  } else if (id === 9) {
    // L09 v4 flashback: dua kubu MAJU mendekat nyaris berperang
    // sungguhan, berhenti berhadapan tegang (tidak bentrok).
    const maju = ramp(u, 0.12, 0.62);
    hindu(out, cam, 0, -2.3 + maju * 0.95, 3.95, { mode: maju < 0.98 ? "stroll" : "stand", phase: (t * 1.7) % 1, expr: "stern", prop: "tunjuk", facing: 1, look: 1, tilt: 4, blink: lidAt(t, 210) }, 1.03);
    hindu(out, cam, 1, -3.1 + maju * 0.8, 4.5, { mode: maju < 0.98 ? "stroll" : "stand", phase: (t * 1.7 + 0.3) % 1, expr: "stern", prop: "pegang", facing: 1, look: 1, tilt: 4, blink: lidAt(t, 211) }, 0.97);
    sasak(out, cam, 0, 2.35 - maju * 0.95, 3.95, { mode: maju < 0.98 ? "stroll" : "stand", phase: (t * 1.7 + 0.5) % 1, expr: "stern", prop: "tunjuk", facing: -1, look: -1, tilt: -4, blink: lidAt(t, 230) }, 1.03, true);
    sasak(out, cam, 1, 3.15 - maju * 0.8, 4.5, { mode: maju < 0.98 ? "stroll" : "stand", phase: (t * 1.7 + 0.8) % 1, expr: "stern", prop: "pegang", facing: -1, look: -1, tilt: -4, blink: lidAt(t, 231) }, 0.97, true);
  } else if (id === 10) {
    // L10 v4: sesepuh angkat ketupat pas "mengubah" (u~0.4), kubu
    // melunak, lemparan pertama pas "lempar ketupat" (u~0.8).
    const angkat = ramp(u, 0.32, 0.34);
    sesepuh(out, cam, 0.05, 3.85, { mode: "stand", expr: "grin", prop: angkat > 0.25 ? "ketupatpegang" : "ulur", facing: 0, look: 0, tilt: 0, blink: lidAt(t, 250) }, 1.06);
    if (angkat > 0.25) ketupatFx(out, 0.95, 1.75 + angkat * 0.55, 4.05, 0.52, Math.sin(t * 2.2) * 0.12);
    hindu(out, cam, 0, -1.7, 4.2, { mode: "stand", expr: angkat > 0.65 ? "grin" : "stern", prop: angkat > 0.65 ? "ketupatpegang" : "tunjuk", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 210) }, 1.0);
    sasak(out, cam, 0, 1.8, 4.2, { mode: "stand", expr: angkat > 0.65 ? "grin" : "stern", prop: angkat > 0.65 ? "ketupatpegang" : "tunjuk", facing: -1, look: -1, tilt: -2, blink: lidAt(t, 230) }, 1.0, true);
    if (u > 0.78) terbang(out, 0.45, 2.25, -1.55, 1.45, 4.1, (u - 0.78) / 0.22, 0.36);
  } else if (id === 11) {
    // L11 DIAM CU dapur pagi: ibu-ibu menganyam ketupat daun kelapa
    hindu(out, cam, 2, -0.35, 3.95, { mode: "stand", expr: "grin", prop: ["anyam", t * 0.85], facing: 1, look: 1, tilt: 4, headTilt: 10, blink: lidAt(t, 212) }, 1.05);
    sasak(out, cam, 2, 1.05, 4.2, { mode: "stand", expr: "grin", prop: ["anyam", t * 0.85 + 0.4], facing: -1, look: -1, tilt: -4, headTilt: 10, blink: lidAt(t, 232) }, 0.99, true);
    daunFx(out, -1.7, 4.15, 0.95);
    keranjangFx(out, 2.5, 4.35, 0.35 + u * 0.45, 0.88);
    ketupatScatter(out, -1.15, 4.6, 6 + u * 10, 2.2, 11);
  } else if (id === 12) {
    // L12 v4 fase kata: sekepalan tangan (u<0.42) -> diisi beras
    // (0.42-0.74) -> direbus di panci beruap (u>0.74).
    hindu(out, cam, 3, -1.55, 3.7, { mode: "stand", expr: "grin", prop: u < 0.42 ? "ketupatpegang" : "jangkau", facing: 1, look: 1, tilt: 3, headTilt: 7, blink: lidAt(t, 213) }, 1.06);
    sasak(out, cam, 3, 1.75, 3.9, { mode: "stand", expr: "grin", prop: u < 0.42 ? ["anyam", t * 0.8] : "jangkau", facing: -1, look: -1, tilt: -4, headTilt: 9, blink: lidAt(t, 233) }, 1.0, true);
    if (u >= 0.42 && u < 0.74) berasFx(out, 0.15, 1.35, 4.15, t * 0.9);
    if (u >= 0.74) panciFx(out, 0.25, 0.85, 4.2, t * 0.8);
    if (u < 0.42) ketupatFx(out, 0.35, 1.5, 4.15, 0.5, 0.1);
    keranjangFx(out, -2.9, 4.45, 0.85, 0.88);
  } else if (id === 13) {
    // L13 v4 TRACK: kerbau diarak bergerak, pengarak di sampingnya,
    // pemain gamelan DEPAN kiri-kanan terlihat memukul pas "gamelan".
    const kx = -0.95 + ramp(u, 0, 0.95) * 1.85;
    kerbauFx(out, kx, 0.98, 3.55, 2.05, t * 0.85);
    sasak(out, cam, 0, kx - 2.15, 4.2, { mode: "stroll", phase: (t * 1.7) % 1, expr: "grin", prop: "ulur", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 230) }, 0.99);
    hindu(out, cam, 1, -2.75, 4.65, { mode: "stand", expr: "grin", prop: ["tifa", t * 1.5], facing: 1, look: 1, tilt: 2, blink: lidAt(t, 211) }, 0.96);
    sasak(out, cam, 1, 2.85, 4.65, { mode: "stand", expr: "grin", prop: ["tifa", t * 1.5 + 0.5], facing: -1, look: -1, tilt: -2, blink: lidAt(t, 231) }, 0.96, true);
  } else if (id === 14) {
    // L14 DIAM Pura Gaduh: berdoa sesaji, gamelan di belakang
    hindu(out, cam, 0, -0.9, 3.65, doa("neutral", 210), 1.03);
    hindu(out, cam, 2, 0.55, 3.85, { mode: "stand", expr: "neutral", prop: "nampan", facing: 1, look: 1, tilt: 3, headTilt: 8, blink: lidAt(t, 212) }, 1.0);
    hindu(out, cam, 1, 2.35, 4.3, { mode: "stand", expr: "grin", prop: ["tifa", t * 1.3], facing: 1, look: 1, tilt: 2, blink: lidAt(t, 211) }, 0.95);
    hindu(out, cam, 3, -2.4, 4.3, doa("neutral", 213), 0.95);
  } else if (id === 15) {
    // L15 v4 PAN Kemaliq: warga Sasak berdoa, tokoh besar di depan bale.
    sasak(out, cam, 0, -1.85, 3.65, doa("neutral", 230), 1.05);
    sasak(out, cam, 2, -0.4, 3.9, doa("neutral", 232), 1.02);
    sasak(out, cam, 1, 1.1, 3.65, doa("neutral", 231), 1.05);
    sasak(out, cam, 3, 2.5, 4.0, doa("neutral", 233), 1.0);
  } else if (id === 16) {
    // L16 v4: selesai berdoa, dua kubu MASUK dari dua sisi taman lalu
    // berhadapan siap — belum ada lemparan (itu L17).
    const masuk = ramp(u, 0.08, 0.72);
    hindu(out, cam, 0, -3.2 + masuk * 1.5, 3.65, { mode: masuk < 0.98 ? "stroll" : "stand", phase: (t * 1.6) % 1, expr: "grin", prop: "ketupatpegang", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 210) }, 1.0);
    hindu(out, cam, 2, -3.8 + masuk * 1.25, 4.45, { mode: masuk < 0.98 ? "stroll" : "stand", phase: (t * 1.6 + 0.3) % 1, expr: "laugh", prop: "ketupatpegang", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 212) }, 0.96);
    sasak(out, cam, 0, 3.25 - masuk * 1.5, 3.65, { mode: masuk < 0.98 ? "stroll" : "stand", phase: (t * 1.6 + 0.5) % 1, expr: "grin", prop: "ketupatpegang", facing: -1, look: -1, tilt: -2, blink: lidAt(t, 230) }, 1.0, true);
    sasak(out, cam, 2, 3.85 - masuk * 1.25, 4.45, { mode: masuk < 0.98 ? "stroll" : "stand", phase: (t * 1.6 + 0.8) % 1, expr: "laugh", prop: "ketupatpegang", facing: -1, look: -1, tilt: -2, blink: lidAt(t, 232) }, 0.96, true);
    keranjangFx(out, -3.7, 5.05, 1, 0.78);
    keranjangFx(out, 3.75, 5.05, 1, 0.78);
  } else if (id === 17) {
    // L17 v4: pegang dulu, ketupat beterbangan mulai pas kata
    // "beterbangan" (u~0.35) ke segala arah, jatuh bertambah.
    const aktif = u > 0.3;
    const uu = Math.max(0, (u - 0.3) / 0.7);
    const siap = (off: number, expr: "laugh" | "grin", i: number): FrontOpts =>
      aktif ? lempar(off, expr, i) : { mode: "stand", expr, prop: "ketupatpegang", facing: 1, look: 1, tilt: 2, blink: lidAt(t, i) };
    hindu(out, cam, 0, -2.0, 3.65, siap(0.1, "laugh", 210), 1.0);
    hindu(out, cam, 3, -3.15, 4.35, siap(0.55, "grin", 213), 0.95);
    sasak(out, cam, 0, 2.05, 3.65, siap(0.35, "laugh", 230), 1.0, true);
    sasak(out, cam, 3, 3.2, 4.35, siap(0.8, "grin", 233), 0.95, true);
    anak(out, cam, 0, -0.85, 4.55, siap(0.65, "laugh", 260), 0.92);
    anak(out, cam, 1, 0.95, 4.55, siap(0.9, "laugh", 261), 0.92, true);
    if (aktif) {
      terbang(out, -1.4, 1.85, 1.8, 1.3, 4.0, terbangK(uu, 0.1));
      terbang(out, 1.45, 1.85, -1.75, 1.3, 4.05, terbangK(uu, 0.35));
      terbang(out, -2.55, 1.7, 2.9, 1.2, 4.55, terbangK(uu, 0.55), 0.3);
      terbang(out, 2.6, 1.7, -2.85, 1.2, 4.6, terbangK(uu, 0.8), 0.3);
      terbang(out, -0.35, 1.45, 0.75, 1.1, 4.8, terbangK(uu, 0.65), 0.28);
    }
    ketupatScatter(out, 0.05, 4.9, 6 + uu * 28, 3.1, 17);
  } else if (id === 18) {
    // L18 v4 CU: ketupat KENA bahu di awal baris, kaget sebentar lalu
    // tertawa pas "malah tertawa" — tidak ada wajah marah.
    const kenaK = Math.min(1, u / 0.3);
    const exprKena = u < 0.32 ? "shock" : u < 0.55 ? "relief" : "laugh";
    hindu(out, cam, 2, -0.55, 3.65, { mode: "stand", expr: exprKena, prop: u < 0.32 ? "kepala" : "ketupatpegang", facing: 1, look: 1, tilt: 4, headTilt: u < 0.32 ? 9 : 3, blink: lidAt(t, 212) }, 1.07);
    sasak(out, cam, 0, 1.75, 4.1, { mode: "stand", expr: "laugh", prop: u < 0.3 ? ["lempar", lemparK(u * 3, 0.15)] : "ketupatpegang", facing: -1, look: -1, tilt: -2, blink: lidAt(t, 230) }, 1.0, true);
    if (u < 0.3) terbang(out, 1.45, 1.9, -0.25, 1.62, 4.0, kenaK, 0.38);
    else ketupatFx(out, 0.15, Math.max(0.42, 1.55 - (u - 0.3) * 2.6), 4.35, 0.38, (u - 0.3) * 2.2);
    anak(out, cam, 0, -2.25, 4.35, { mode: "stand", expr: "laugh", prop: "ketupatpegang", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 260) }, 0.92);
    ketupatScatter(out, -0.7, 4.9, 24, 2.3, 18);
  } else if (id === 19) {
    // L19 v4 TRACK fase: anak-anak melempar dulu, orang tua (sesepuh)
    // menyusul membalas pas kata "orang tua" (u~0.45).
    const geser = ramp(u, 0, 0.95) * 2.2;
    anak(out, cam, 0, -2.6 + geser, 4.1, lempar(0.2, "laugh", 260), 0.94);
    sesepuh(out, cam, -1.15 + geser, 3.7, u > 0.42 ? lempar(0.5, "laugh", 250) : { mode: "stand", expr: "grin", prop: "ketupatpegang", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 250) }, 1.0);
    sasak(out, cam, 2, 1.5 + geser * 0.5, 3.85, lempar(0.75, "grin", 232), 0.98, true);
    anak(out, cam, 1, 2.85, 4.4, lempar(0.05, "laugh", 261), 0.92, true);
    terbang(out, -0.55 + geser, 1.85, 1.3 + geser * 0.5, 1.3, 4.1, terbangK(u, 0.5));
    if (u > 0.42) terbang(out, -0.5 + geser, 1.95, 2.2, 1.25, 4.3, terbangK((u - 0.42) / 0.58, 0.2), 0.32);
    ketupatScatter(out, 0.3 + geser * 0.5, 4.95, 30, 3.0, 19);
  } else if (id === 20) {
    // L20 v4: perang selesai (tidak melempar lagi), sisa di tanah
    // DIPEREBUTKAN — semua membungkuk ke tumpukan tengah, keranjang
    // terisi bertahap pas kata "diperebutkan" (u~0.7).
    const rebut = ramp(u, 0.35, 0.55);
    hindu(out, cam, 0, -1.35, 3.8, { mode: "stand", expr: "grin", prop: "jangkau", facing: 1, look: 1, tilt: 5 + rebut * 7 + Math.sin(t * 3.4) * 2, headTilt: 8 + rebut * 6, blink: lidAt(t, 210) }, 1.02);
    sasak(out, cam, 0, 0.55, 3.9, { mode: "stand", expr: "laugh", prop: "jangkau", facing: -1, look: -1, tilt: -5 - rebut * 7 + Math.sin(t * 3.4 + 1.4) * 2, headTilt: 8 + rebut * 6, blink: lidAt(t, 230) }, 1.02, true);
    anak(out, cam, 0, 1.95, 4.3, { mode: "stand", expr: "laugh", prop: "jangkau", facing: -1, look: -1, tilt: -5 - rebut * 6, headTilt: 12, blink: lidAt(t, 260) }, 0.92, true);
    hindu(out, cam, 2, -2.75, 4.35, { mode: "stand", expr: "grin", prop: "jangkau", facing: 1, look: 1, tilt: 6 + rebut * 5, headTilt: 11, blink: lidAt(t, 212) }, 0.96);
    ketupatScatter(out, 0.1, 4.9, 40 - rebut * 27, 3.0, 20);
    keranjangFx(out, -2.5, 4.75, 0.15 + rebut * 0.75, 0.88);
    keranjangFx(out, 2.9, 4.75, 0.1 + rebut * 0.7, 0.85);
  } else if (id === 21) {
    // L21 v4 TILT CU taman: memungut dari tanah masuk keranjang, lalu
    // jalan pulang bawa keranjang pas "dibawa pulang" (u~0.7).
    const pungut = ramp(u, 0.05, 0.6);
    const pulang = ramp(u, 0.68, 0.3);
    sasak(out, cam, 2, -0.75 + pulang * 1.3, 4.0, { mode: pulang > 0.03 ? "stroll" : "stand", phase: (t * 1.6) % 1, expr: "grin", prop: pulang > 0.03 ? "ketupatpegang" : "jangkau", facing: 1, look: 1, tilt: pulang > 0.03 ? 2 : 8 + Math.sin(t * 3.4) * 2.4, headTilt: pulang > 0.03 ? 2 : 13, blink: lidAt(t, 232) }, 1.05);
    hindu(out, cam, 2, 1.6 + pulang * 0.9, 4.05, { mode: pulang > 0.03 ? "stroll" : "stand", phase: (t * 1.6 + 0.4) % 1, expr: "grin", prop: "ketupatpegang", facing: pulang > 0.03 ? 1 : -1, look: pulang > 0.03 ? 1 : -1, tilt: -3, blink: lidAt(t, 212) }, 0.99, pulang <= 0.03);
    ketupatScatter(out, -0.2, 4.9, 30 - pungut * 23, 2.5, 21);
    keranjangFx(out, 0.75 + pulang * 1.5, 4.65, 0.3 + pungut * 0.7, 0.95);
    if (pulang <= 0.03) ketupatFx(out, -0.1, 0.62 + Math.max(0, Math.sin(t * 3.4)) * 0.42, 4.55, 0.4, Math.sin(t * 3.4) * 0.3);
  } else if (id === 22) {
    // L22 v4 TRACK: sisa ditebar di SAWAH sambil jalan, lalu menebar ke
    // tanaman KEBUN di sisi kanan pas kata "kebun" (u~0.72).
    const ax = -2.4 + ramp(u, 0, 0.95) * 4.2;
    sasak(out, cam, 0, ax, 3.85, { mode: "stroll", phase: (t * 1.65) % 1, expr: "grin", prop: ["tebar", t * 0.9], facing: 1, look: 1, tilt: 4, headTilt: 7, blink: lidAt(t, 230) }, 1.0);
    hindu(out, cam, 0, ax - 1.9, 4.4, { mode: "stroll", phase: (t * 1.65 + 0.5) % 1, expr: "grin", prop: "ketupatpegang", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 210) }, 0.96);
    keranjangFx(out, -3.4, 4.6, 0.9 - u * 0.45, 0.85);
    ketupatScatter(out, ax + 1.0, 4.95, 6 + u * 24, 2.4, 22);
    if (u > 0.62) ketupatScatter(out, 2.9, 5.1, 4 + (u - 0.62) * 30, 1.7, 24);
  } else if (id === 23) {
    // L23 v4 CRANE kebun: ketupat DIGANTUNG bertali di dahan pohon satu
    // per satu pas kata "digantung di pohon", tokoh menjangkau ke dahan.
    const gantung = ramp(u, 0.15, 0.7);
    hindu(out, cam, 2, 0.55, 4.05, { mode: "stand", expr: "grin", prop: "ulur", facing: 1, look: 1, tilt: 2, headTilt: -8, blink: lidAt(t, 212) }, 1.02);
    sasak(out, cam, 2, -1.35, 4.15, { mode: "stand", expr: "grin", prop: "ketupatpegang", facing: 1, look: 1, tilt: 2, headTilt: -6, blink: lidAt(t, 232) }, 0.98);
    const spots: [number, number][] = [[1.15, 3.05], [1.75, 3.22], [2.35, 3.38], [1.45, 2.72], [2.05, 2.88]];
    spots.forEach(([kx, ky], i) => {
      if (gantung > i / spots.length) gantungFx(out, kx, ky, 2.0, Math.sin(t * 1.8 + i) * 0.07);
    });
    keranjangFx(out, -2.5, 4.55, 0.8 - gantung * 0.35, 0.85);
  } else if (id === 24) {
    // L24 v4 aerial kompleks golden: dua bangunan + plakat warisan di
    // depan, generasi tua-muda dua umat berkumpul (Warisan Takbenda).
    plakatFx(out, 0.05, 1.05, 4.9);
    hindu(out, cam, 0, -2.3, 4.0, { mode: "stand", expr: "laugh", prop: "ketupatpegang", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 210) }, 0.95);
    sasak(out, cam, 0, 2.4, 4.0, { mode: "stand", expr: "laugh", prop: "ketupatpegang", facing: -1, look: -1, tilt: -2, blink: lidAt(t, 230) }, 0.95, true);
    sesepuh(out, cam, -1.15, 4.45, doa("grin", 250), 0.93);
    sasak(out, cam, 2, 1.25, 4.45, doa("grin", 232), 0.93);
    anak(out, cam, 0, 0.05, 5.15, { mode: "stand", expr: "laugh", prop: "ketupatpegang", facing: 0, look: 0, tilt: 0, blink: lidAt(t, 260) }, 0.88);
  } else if (id === 25) {
    // L25 v4 golden sawah: salaman pas "tidak meninggalkan dendam",
    // lalu jalan bawa keranjang sisa ke sawah + tebar penutup.
    const jalan = ramp(u, 0.45, 0.5);
    const geser = jalan * 1.35;
    hindu(out, cam, 0, -0.95 + geser, 4.0, { mode: jalan > 0.03 ? "stroll" : "stand", phase: (t * 1.6) % 1, expr: "laugh", prop: jalan > 0.03 ? ["tebar", t * 0.8] : "ulur", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 210) }, 1.0);
    sasak(out, cam, 0, 0.65 + geser, 3.9, { mode: jalan > 0.03 ? "stroll" : "stand", phase: (t * 1.6 + 0.4) % 1, expr: "laugh", prop: jalan > 0.03 ? "ketupatpegang" : "ulur", facing: jalan > 0.03 ? 1 : -1, look: jalan > 0.03 ? 1 : -1, tilt: -2, blink: lidAt(t, 230) }, 1.0, jalan <= 0.03);
    anak(out, cam, 1, 2.2 + geser * 0.6, 4.4, { mode: jalan > 0.03 ? "stroll" : "stand", phase: (t * 1.6 + 0.7) % 1, expr: "laugh", prop: "ketupatpegang", facing: jalan > 0.03 ? 1 : -1, look: jalan > 0.03 ? 1 : -1, tilt: -2, blink: lidAt(t, 261) }, 0.92, jalan <= 0.03);
    keranjangFx(out, -2.35 + geser, 4.65, 0.6 - jalan * 0.25, 0.88);
    ketupatScatter(out, 0.5 + geser, 5.05, 8 + jalan * 22, 2.7, 25);
  }
  // v3: semua prop fx (ketupat terbang/keranjang/daun/uap/sparkle)
  // dikompres ke zona aman yang sama dengan tokoh; blob bayangan
  // sudah di posisi tokoh, scatter tanah dipersempit.
  for (const fx of out.fx) {
    if (fx.key.startsWith("blob|")) continue;
    if (fx.key.startsWith("kscat")) { fx.x *= 0.5; fx.w = Math.min(fx.w, 2.2); fx.h = fx.w * 0.47; continue; }
    fx.x = Math.max(-0.88, Math.min(0.88, fx.x * 0.48));
  }
  return out;
};
export { FPS };
