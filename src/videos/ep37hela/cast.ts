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
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: Math.max(-2.8, Math.min(2.8, x + ox * c)), y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: Math.max(-2.8, Math.min(2.8, x + ox * 0.03 * sc)), y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};
export type Stage = { places: Place[]; fx: FxPlace[] };

// ---------------- tokoh Ep.37 Hela Rotan Aboru ----------------
// Foto asli ref1/ref4/ref6: Aboru negeri Sarane (Kristen) — NOL
// peci, NOL hijab, NOL gamis di semua beat (tamu Salam beat 22 pun
// tanpa peci, lebih aman). Kaos warna-warni cerah, rambut terbuka /
// topi-ikat kepala merah sebagian, sandal / nyeker (boots = warna
// kulit); outfit system belum punya celana pendek. Ibu dress
// pendek cerah + rambut, tetua kemeja rapi + rambut putih.
// ZONA AMAN v3 (audit 23 Des): pusat aktor x +-0.78, pusat fx
// x +-0.88, nol kepotong tepi, nol sparkle, nol gelombang merah,
// nol stik foreground tanpa pemilik. Tangan penarik menggenggam
// BUNDEL UTAMA melintang (z=3,6, y=0,7 di world);
// pose bawaan menghadap subjek cerita, bukan kamera + tangan naik
// (tangan naik hanya aba-aba/kapata/lambai nama yang disebut).
const WARGA: Outfit[] = [
  { jacket: "#3fae6a", pants: "#4a4238", boots: "#4a3426", hat: "hair", hair: "#1e140e", skin: "#8a5f3f", belt: null },
  { jacket: "#f4f1ea", pants: "#3b5b9a", boots: "#2b2b33", hat: "cap", cap: "#c2453a", skin: "#a8744e", belt: null },
  { jacket: "#e2453c", pants: "#37404d", boots: "#8a5f3f", hat: "hair", hair: "#1e140e", skin: "#8a5f3f", belt: null },
  { jacket: "#2e7ac2", pants: "#5a4a38", boots: "#4a3426", hat: "cap", cap: "#f4f1ea", skin: "#a8744e", belt: null },
  { jacket: "#f07a1e", pants: "#3b5b9a", boots: "#2b2b33", hat: "cap", cap: "#c2453a", skin: "#c99067", belt: null },
  { jacket: "#f2c94c", pants: "#37404d", boots: "#a8744e", hat: "hair", hair: "#241a14", skin: "#a8744e", belt: null },
];
const IBU: Outfit[] = [
  { jacket: "#5a8fc2", dress: "#3f7ab8", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#a8744e", gamis: false },
  { jacket: "#e86a9a", dress: "#d84a7a", pants: "#37404d", boots: "#8a5f3f", hat: "hair", hair: "#1e140e", skin: "#8a5f3f", gamis: false },
  { jacket: "#7ac74a", dress: "#5aa83a", pants: "#37404d", boots: "#4a3426", hat: "cap", cap: "#c2453a", skin: "#c99067", gamis: false },
];
const TETUA: Outfit = { jacket: "#f2ead8", pants: "#4a3426", boots: "#2b2b33", hat: "hair", hair: "#e8e4da", skin: "#8a5f3f", build: "stout", moustache: "#d8d4c8", sash: "#c2453a", belt: null };
const TETUA2: Outfit = { jacket: "#b8c8d8", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#e8e4da", skin: "#a8744e", build: "stout", moustache: "#d8d4c8", sash: "#e8c45a", belt: null };
const PERANTAU: Outfit = { jacket: "#2e7ac2", pants: "#2b2b33", boots: "#f4f1ea", hat: "cap", cap: "#c2453a", skin: "#c99067", belt: null };
const ANAK: Outfit[] = [
  { jacket: "#e2453c", pants: "#3b5b9a", boots: "#a8744e", hat: "hair", hair: "#1e140e", skin: "#a8744e", build: "kid", belt: null },
  { jacket: "#3fae6a", dress: "#2e9a5a", pants: "#37404d", boots: "#8a5f3f", hat: "hair", hair: "#1e140e", skin: "#8a5f3f", build: "kid", gamis: false },
  { jacket: "#f2c94c", pants: "#5a4a38", boots: "#4a3426", hat: "cap", cap: "#c2453a", skin: "#c99067", build: "kid", belt: null },
];
type Who2 = { i: number; o: Outfit; okey: string };
const SAFE_X = 0.78, SAFE_FX = 0.88;
const clampX = (x: number, m = SAFE_X) => Math.max(-m, Math.min(m, x));
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x0: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false, shadow = true) => {
  const x = clampX(x0); // zona aman aktor +-0,78 di semua kedalaman
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  if (shadow) blob(out, x, y, z, scale);
};
/** penarik profil tarik tambang: badan menyamping menghadap lawan,
 *  condong menjauh, tangan menggenggam tali melintang (world set
 *  tarik, tali y=0,78 z=3,6). Tanpa clamp x sempit: kubu membentang
 *  kiri-kanan frame, posisi dihitung aman dari kamera story. */
const penarik = (out: Stage, cam: CamInfo, v: number, side: -1 | 1, x: number, z: number,
  expr: FrontOpts["expr"], pose: number, scale = 1.0, ibuMode = false) => {
  const who: Who2 = ibuMode
    ? { i: 430 + v, o: IBU[v % 3], okey: "ibu37_" + (v % 3) }
    : { i: 410 + v, o: WARGA[v % 6], okey: "warga37_" + (v % 6) };
  out.places.push(person(cam, who, x, 0, z, { side: true, mirror: side > 0 }, {},
    { mode: "tarik", pose, expr, blink: lidAt(0, 410 + v) }, scale));
  blob(out, x, 0, z, scale);
};
const wargaWide = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false) => {
  out.places.push({ ...person(cam, { i: 410 + v, o: WARGA[v % 6], okey: "warga37_" + (v % 6) }, x, 0, z,
    { side: false, mirror: false }, fo, {}, scale), mirror });
  blob(out, x, 0, z, scale);
};
const ibuWide = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false) => {
  out.places.push({ ...person(cam, { i: 430 + v, o: IBU[v % 3], okey: "ibu37_" + (v % 3) }, x, 0, z,
    { side: false, mirror: false }, fo, {}, scale), mirror });
  blob(out, x, 0, z, scale);
};
const anakWide = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.95, mirror = false) => {
  out.places.push({ ...person(cam, { i: 450 + v, o: ANAK[v % 3], okey: "anak37_" + (v % 3) }, x, 0, z,
    { side: false, mirror: false }, fo, {}, scale), mirror });
  blob(out, x, 0, z, scale);
};
const warga = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 410 + v, o: WARGA[v % 6], okey: "warga37_" + (v % 6) }, x, y, z, fo, scale, mirror, y >= -0.05);
const ibu = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 430 + v, o: IBU[v % 3], okey: "ibu37_" + (v % 3) }, x, y, z, fo, scale, mirror, y >= -0.05);
const tetua = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 440 + v, o: v % 2 ? TETUA2 : TETUA, okey: "tetua37_" + (v % 2) }, x, y, z, fo, scale, mirror, y >= -0.05);
const perantau = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 445, o: PERANTAU, okey: "perantau37" }, x, y, z, fo, scale, mirror);
const anak = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.95, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 450 + v, o: ANAK[v % 3], okey: "anak37_" + (v % 3) }, x, y, z, fo, scale, mirror, y >= -0.05);

// ---------------- fx fisik Ep.37 (nol sparkle, nol gelombang) ----------------
/** ECU anyaman: urat satu-satu melilit masuk, bundel menebal (k).
 *  Ditaruh rendah di tengah supaya wajah penganyam tak tertutup. */
const anyamCuFx = (out: Stage, x: number, y: number, z: number, k: number, s = 1.5) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 10);
  out.fx.push({ key: `anyamCu37v4_${kk}`, cw: 720, ch: 460, draw: (p) => {
    // Anyaman 500 urat asli: BANYAK utas tipis MEMANJANG searah tali,
    // saling menyelip bergelombang; pengikat pelating hanya lilitan
    // diagonal jarang. Pola silang X teratur DILARANG (terbaca tikar/
    // pipa bersegmen — keluhan Rangga "rotan ngawur" 23 Des).
    const t = kk / 10, thick = 96 + t * 38; // bundel menebal saat urat masuk
    const cols = ["#c9a86a", "#a8845a", "#8a6a44", "#b8935e", "#75552f"];
    p.band([[36, 376], [684, 100]], "#4e3820", thick, 0, "round"); // bayangan antar-urat
    for (let i = 0; i < 44; i++) {
      const f = i / 43, off = (f - 0.5) * thick * 0.94;
      const wob = Math.sin(i * 2.7) * 7, wob2 = Math.cos(i * 1.9) * 6;
      // urat tepi lebih gelap (silinder), tengah kena cahaya
      const edge = Math.abs(f - 0.5) * 2;
      p.stroke([[40 + (i % 5) * 3, 374 + off], [250, 290 + off * 0.96 + wob], [470, 190 + off * 0.9 + wob2], [680 - (i % 4) * 4, 102 + off * 0.84]],
        4.6 - edge * 1.1, edge > 0.82 ? "#6e543a" : cols[i % 5]);
    }
    // pelating: 4 kelompok lilitan diagonal miring searah, jarak acak
    for (const [gx, gy, gw] of [[150, 330, 54], [318, 256, 66], [472, 190, 48], [596, 138, 58]] as const)
      for (let j = 0; j < 4; j++)
        p.stroke([[gx + j * 11 - gw * 0.28, gy - thick * 0.42], [gx + j * 11 + gw * 0.3, gy + thick * 0.42]],
          5.5, j % 2 ? "#5d4226" : "#7d5a34");
    // urat lepas satu-satu masuk dari kanan-bawah, ujungnya menyelip
    // ke bundel makin dalam sesuai k (keadaan berubah, bukan loop)
    for (let i = 0; i < 9; i++) {
      const bend = t * (80 + i * 13), yy = 442 - i * 17;
      p.stroke([[694, yy], [570 - bend * 0.35, yy - 62 - i * 6], [486 - bend, 286 - i * 15]], 5.2 - i * 0.25, cols[i % 5]);
    }
    // ujung kiri: urat menyebar pendek (bundel hidup, bukan pipa potong)
    for (let i = 0; i < 8; i++) {
      const off = (i / 7 - 0.5) * thick * 0.8;
      p.stroke([[58, 368 + off * 0.9], [16, 392 + off * 1.25]], 4.2, cols[i % 5]);
    }
  }, x: clampX(x, SAFE_FX), y, z, w: s, h: s * 0.64 });
};
/** ECU simpul ikatan rotan melilit kayu penanda (k = mengencang) */
const simpulFx = (out: Stage, x: number, y: number, z: number, k: number, s = 1.35) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 8);
  out.fx.push({ key: `simpul37v4_${kk}`, cw: 640, ch: 520, draw: (p) => {
    const t = kk / 8;
    p.poly([[262, 10], [378, 10], [386, 510], [254, 510]], "#6e543a", 9);
    for (let i = 0; i < 5; i++) p.stroke([[282 + i * 22, 16], [278 + i * 22, 504]], 5, "rgba(70,48,28,0.55)");
    // tali dua sisi kayu = bundel urat memanjang (bukan band+ticks)
    const cols = ["#c9a86a", "#a8845a", "#8a6a44", "#b8935e"];
    p.band([[14, 268], [302, 246]], "#4e3820", 56, 0, "round");
    p.band([[626, 238], [338, 246]], "#4e3820", 56, 0, "round");
    for (let i = 0; i < 22; i++) {
      const off = (i / 21 - 0.5) * 50, wob = Math.sin(i * 2.3) * 4;
      p.stroke([[18, 268 + off], [160, 258 + off * 0.95 + wob], [300, 247 + off * 0.9]], 3.6, cols[i % 4]);
      p.stroke([[622, 238 + off], [480, 243 + off * 0.95 - wob], [342, 247 + off * 0.9]], 3.6, cols[(i + 2) % 4]);
    }
    const wraps = 2 + Math.round(t * 4);
    for (let i = 0; i < wraps; i++) {
      const yy = 188 + i * 34;
      p.band([[238, yy], [402, yy + 10]], i % 2 ? "#8a6a44" : "#b08a58", 24, 4, "round");
      p.stroke([[258, yy - 12], [300, yy + 22]], 9, "#7d5a34");
      p.stroke([[340, yy - 10], [382, yy + 24]], 9, "#7d5a34");
    }
    p.stroke([[392, 330], [516 + t * 66, 418]], 17, "#8a6a44");
    p.stroke([[392, 352], [496 + t * 56, 450]], 13, "#b08a58");
  }, x: clampX(x, SAFE_FX), y, z, w: s, h: s * 0.81 });
};
/** debu kecil di tumit penarik saja (bukan blob menutup tanah) */
const debuFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 0.9) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `debu37v3_${k}`, cw: 420, ch: 220, draw: (p) => {
    const t = k / 6;
    for (let i = 0; i < 9; i++) {
      const px = 80 + ((i * 61 + k * 29) % 260), py = 186 - ((i * 37 + k * 21) % 80) - t * 20;
      p.ell(px, py, 20 + (i % 4) * 8 + t * 14, 11 + (i % 3) * 5, `rgba(201,178,140,${0.3 - t * 0.12})`, 0);
    }
  }, x: clampX(x, SAFE_FX), y, z, w: s, h: s * 0.52, soft: true });
};
/** percik + riak air pantai (fisik) */
const splashFx = (out: Stage, x: number, y: number, z: number, s: number, ph: number) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `splash37_${k}`, cw: 380, ch: 280, draw: (p) => {
    const t = k / 6;
    for (let i = 0; i < 17; i++) {
      const a = Math.PI * (0.08 + (i / 16) * 0.84), rr = (52 + (i % 4) * 26) * (0.45 + t * 0.75);
      const px = 190 + Math.cos(a) * rr * 1.25, py = 238 - Math.sin(a) * rr * (1.15 - t * 0.45);
      p.dot(px, py, 7 - t * 2.5, "rgba(214,244,250,0.95)");
      p.stroke([[px, py + 12], [px - Math.cos(a) * 9, py + 30]], 4.5, "rgba(168,220,236,0.8)");
    }
    p.ell(190, 244, 96 + t * 46, 17, "rgba(226,248,252,0.9)", 0);
  }, x: clampX(x, SAFE_FX), y, z, w: s, h: s * 0.74, soft: true });
};
const riakFx = (out: Stage, x: number, y: number, z: number, ph: number, w = 1.6) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `riak37_${k}`, cw: 420, ch: 170, draw: (p) => {
    for (let i = 0; i < 3; i++) {
      const r = 40 + ((k / 6 + i / 3) % 1) * 140;
      p.arc(210, 85, r, r * 0.3, 12, 348, 7, "rgba(222,248,250,0.92)");
    }
  }, x: clampX(x, SAFE_FX), y, z, w, h: w * 0.4, soft: true });
};
/** gelembung tali tenggelam (s mengecil saat ujung terakhir hilang) */
const gelembungFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 1.0) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `gelembung37_${k}`, cw: 300, ch: 420, draw: (p) => {
    for (let i = 0; i < 14; i++) {
      const px = 40 + ((i * 67) % 220), py = 400 - ((i * 89 + k * 46) % 380);
      p.arc(px, py, 7 + (i % 4) * 4, 7 + (i % 4) * 4, 0, 360, 3.6, "rgba(232,252,248,0.9)");
      p.dot(px - 3, py - 3, 2.4, "rgba(255,255,255,0.95)");
    }
  }, x: clampX(x, SAFE_FX), y, z, w: s, h: s * 1.4, soft: true });
};
/** kerumunan latar berlapis kedalaman (titik-titik hanya lapisan jauh) */
const kerumunanFx = (out: Stage, x: number, y: number, z: number, w: number, seed: number) => {
  out.fx.push({ key: `kerumunan37_${seed}`, cw: 900, ch: 340, draw: (p) => {
    const cols = ["#e2453c", "#3fae6a", "#2e7ac2", "#f07a1e", "#f4f1ea", "#e86a9a", "#f2c94c"];
    const skins = ["#8a5f3f", "#a8744e", "#c99067"];
    for (let row = 0; row < 4; row++) {
      const n = 13 - row, yy = 292 - row * 68, sc = 1 - row * 0.16;
      for (let i = 0; i < n; i++) {
        const px = 60 + i * (780 / Math.max(1, n - 1)) + Math.sin(i * 7.3 + seed + row * 3) * 14;
        p.poly([[px - 30 * sc, yy + 48 * sc], [px + 30 * sc, yy + 48 * sc], [px + 24 * sc, yy + 6 * sc], [px - 24 * sc, yy + 6 * sc]],
          cols[(i + row * 2 + seed) % 7], 4);
        p.ell(px, yy - 18 * sc, 21 * sc, 24 * sc, skins[(i + row) % 3], 4);
        // rambut terbuka; sebagian topi/ikat kepala merah-putih (foto asli), nol peci
        p.arc(px, yy - 26 * sc, 21 * sc, 17 * sc, 180, 360, 9 * sc,
          (i + seed) % 5 === 0 ? "#c2453a" : (i + seed) % 7 === 0 ? "#f4f1ea" : "#1e140e");
      }
    }
  }, x: clampX(x, SAFE_FX), y, z, w, h: w * 0.38 });
};

/** staging 33 beat = 33 baris; aksi mulai pada kata kunci (fraksi u
 *  dari audit 23 Des). Dua kubu = dua sisi tali utama (x=0). */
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
  const sit = (expr: FrontOpts["expr"], prop: FrontOpts["prop"], i: number, facing: -1 | 0 | 1 = 1, tilt = 2, headTilt = 0): FrontOpts =>
    ({ mode: "sit", expr, prop, facing, look: facing, tilt, headTilt, blink: lidAt(t, i) });
  /** MODEL TARIK TAMBANG + KERUMUNAN PADAT (foto ref4/ref5):
   *  satu kubu di satu UJUNG bundel melintang, profil dua sisi
   *  dipertahankan. Tiga lapis rapat beda z/skala: barisan depan
   *  menggenggam bundel utama setinggi pinggang (z~3,6 = tali
   *  world), barisan belakang + jauh ikut condong menggenggam
   *  bundel sejajar di belakangnya. Semua menghadap lawan,
   *  condong MENJAUH berlawanan dua kubu, jumlah+skala identik
   *  (sama besar terbaca). spread<1 utk kamera dekat (beat 11/13/14)
   *  supaya tokoh utama tidak kepotong tepi. */
  const kubu = (side: -1 | 1, heave: number, expr: FrontOpts["expr"], rows = 4, baseV = 0,
    mode: "tarik" | "pegang" | "jangkau" = "tarik", spread = 1) => {
    const pose = mode === "tarik" ? 0.35 + heave * 0.65 : mode === "pegang" ? 0.12 : 0.3;
    // [|x|, z, skala, poseK] — depan 4, belakang 4, jauh 3
    const defs: [number, number, number, number][] = [
      [0.38, 3.82, 1.04, 1], [0.7, 3.42, 0.99, 1], [1.02, 3.84, 0.95, 1], [1.32, 3.46, 0.9, 1],
      [0.54, 2.62, 0.87, 0.88], [0.88, 2.38, 0.83, 0.88], [1.2, 2.66, 0.79, 0.85], [1.5, 2.42, 0.75, 0.82],
      [0.72, 1.55, 0.71, 0.72], [1.08, 1.38, 0.67, 0.72], [1.44, 1.6, 0.63, 0.68],
    ];
    defs.slice(0, rows).forEach(([ax, z, sc, pk], r) =>
      penarik(out, cam, baseV + r, side, side * ax * spread, z, expr, pose * pk, sc, (r + baseV) % 3 === 2));
  };
  /** penonton tepi jalan di belakang barisan (foto: penonton di
   *  teras/tepi), menghadap bundel/kayu tengah, bukan kamera diam:
   *  tangan pegang/jangkau menyemangati. Jauh di z kecil supaya
   *  utuh di frame, tidak menutupi penarik utama. */
  const tepi = (expr: FrontOpts["expr"], spread = 1) => {
    wargaWide(out, cam, 5, -1.78 * spread, 2.05, stand(expr, "jangkau", 415, 1, 4, -2), 0.8);
    ibuWide(out, cam, 2, 1.78 * spread, 2.1, stand(expr, "jangkau", 432, -1, -4, -2), 0.78, true);
    anakWide(out, cam, 2, -2.02 * spread, 1.15, stand("laugh", "tunjuk", 452, 1, 3, -3), 0.68);
    wargaWide(out, cam, 3, 2.02 * spread, 1.2, stand(expr, "pegang", 413, -1, -3, -2), 0.7, true);
  };
  const heaveAt = (speed = 0.55) => 0.5 - 0.5 * Math.cos(t * Math.PI * 2 * speed);
  /** KERUMUNAN GARIS PANTAI (ref6): dua lapis warga kaos warna-
   *  warni + ikat kepala merah sebagian (outfit WARGA/IBU/ANAK,
   *  nol peci/hijab) di strip pantai sempit z2,5-3,1, semua
   *  menghadap bundel/laut di tengah (facing ke pusat), tangan
   *  pegang/jangkau menyemangati — bukan 3 aktor menghadap kamera
   *  di pasir kosong. Posisi x lebar aman: lapis belakang lebih
   *  jauh = frame lebih lebar, nol kepotong tepi. */
  const kerumunanPantai = (expr: FrontOpts["expr"], seed = 0) => {
    const back: [number, number, number][] = [
      [-1.72, 2.5, 0.8], [-1.18, 2.62, 0.83], [-0.66, 2.48, 0.8],
      [0.82, 2.55, 0.82], [1.34, 2.66, 0.84], [1.84, 2.52, 0.79],
    ];
    back.forEach(([x, z, sc], i) => {
      const facing = x < 0.1 ? 1 : -1;
      const fo = stand(expr, i % 3 === 1 ? "jangkau" : "pegang", 410 + seed + i, facing as -1 | 1, facing * 4, 3);
      if (i % 3 === 2) ibuWide(out, cam, seed + i, x, z, fo, sc, x > 0);
      else wargaWide(out, cam, seed + i, x, z, fo, sc, x > 0);
    });
    const mid: [number, number, number][] = [[-1.5, 3.15, 0.9], [-0.98, 3.3, 0.93], [1.08, 3.25, 0.92], [1.58, 3.1, 0.88]];
    mid.forEach(([x, z, sc], i) => {
      const facing = x < 0.1 ? 1 : -1;
      const fo = stand(expr, i % 2 ? "pegang" : "jangkau", 420 + seed + i, facing as -1 | 1, facing * 5, 4);
      if (i === 1) anakWide(out, cam, seed + i, x, z, fo, sc * 0.92, x > 0);
      else if (i === 2) ibuWide(out, cam, seed + i, x, z, fo, sc, x > 0);
      else wargaWide(out, cam, seed + i, x, z, fo, sc, x > 0);
    });
  };
  /** PENGAWAL DI AIR (ref6): badan tenggelam sebatas pinggang di
   *  dalam pelampung oranye (ring world, posisi sama), tangan
   *  memegang/menjangkau garis bundel hijau, menghadap bundel. */
  const pengawal = (n = 4) => {
    const defs: [number, number, number, number][] = [
      // [x, z, skala, varian outfit] — varian 1/4 = topi merah
      [-0.78, 0.75, 0.88, 1], [0.95, -0.7, 0.82, 4], [-0.68, -2.5, 0.74, 2], [1.0, -4.1, 0.66, 1],
    ];
    defs.slice(0, n).forEach(([x, z, sc, v]) => {
      const facing = x < 0.2 ? 1 : -1;
      out.places.push({
        ...person(cam, { i: 410 + v, o: WARGA[v % 6], okey: "warga37_" + (v % 6) },
          x, -0.8 * sc, z, { side: false, mirror: false },
          stand("smile", "pegang", 410 + v, facing as -1 | 1, facing * 6, 6), {}, sc),
        mirror: x > 0.2,
      });
    });
  };

  if (id === 1) {
    // HOOK malam tahun baru: warga menggelar tali utama memanjang
    // jalan (tangan di tali), anak menunjuk tali yang menjauh.
    const gelar = ramp(u, 0.12, 0.68); // "tiga ratus meter" u0,74
    warga(out, cam, 0, -0.62 + gelar * 0.3, 4.2, stroll("grin", ["tarik", 0.35 + gelar * 0.45], 410, 1), 1.06);
    warga(out, cam, 2, 0.64 - gelar * 0.28, 4.35, stroll("grin", ["tarik", 0.35 + gelar * 0.45], 412, -1, 0.4), 1.02, true);
    warga(out, cam, 3, -0.58, 1.4, stand("smile", ["tarik", 0.45], 413, 1, -7, 4), 0.8);
    warga(out, cam, 4, 0.6, 0.6, stand("smile", ["tarik", 0.45], 414, -1, 7, 4), 0.74, true);
    ibu(out, cam, 2, -0.62, -0.5, stand("smile", ["tarik", 0.4], 432, 1, -7, 4), 0.66);
    warga(out, cam, 5, 0.64, -1.3, stand("smile", ["tarik", 0.4], 415, -1, 7, 4), 0.58, true);
    anak(out, cam, 0, -0.78, 5.0, stand("shock", "tunjuk", 450, 1, 3, 4), 0.9);
  } else if (id === 2) {
    // ECU "lima ratus urat" u0,56: urat masuk melilit bundel yang
    // menebal di tengah-rendah, wajah penganyam utuh dua sisi.
    anyamCuFx(out, 0, 0.72, 4.3, ramp(u, 0.2, 0.55), 1.5);
    warga(out, cam, 1, -0.72, 4.55, stand("smile", ["tarik", heaveAt(0.7)], 411, 1, 5 + Math.sin(t * 4.4) * 2.5, 7), 1.04);
    ibu(out, cam, 0, 0.72, 4.6, stand("smile_closed", ["tarik", heaveAt(0.7)], 430, -1, -5 - Math.sin(t * 4.4) * 2.5, 7), 1.0, true);
  } else if (id === 3) {
    // Wide negeri pesisir: warga BERAKTIVITAS menyiapkan (pikul
    // rotan, bawa nampan, gelar tali), tetua menunjuk negeri.
    const masuk = ramp(u, 0.1, 0.7);
    tetua(out, cam, 0, -0.5, 4.55, stand("grin", "tunjuk", 440, 1, 2, -2), 1.14);
    ibu(out, cam, 1, 0.72 - masuk * 0.3, 4.7, stroll("smile", "nampan", 431, -1), 1.0, true);
    warga(out, cam, 5, -0.72 + masuk * 0.35, 3.6, stroll("grin", "pikulrotan", 415, 1), 0.92);
    warga(out, cam, 3, 0.58, 2.6, stand("smile", ["tarik", 0.4], 413, -1, 6, 5), 0.82, true);
    warga(out, cam, 2, -0.66 + masuk * 0.3, 1.5, stroll("smile", "pikulrotan", 412, 1, 0.5), 0.74);
    ibu(out, cam, 2, 0.68, 0.7, stand("smile", ["tarik", 0.4], 432, -1, 6, 5), 0.68, true);
    anak(out, cam, 1, -0.78, 5.0, stroll("grin", "tunjuk", 451, 1, 0.3), 0.9);
  } else if (id === 4) {
    // Naik Gunung Hatuasa: rombongan berurutan menanjak diagonal
    // (x+y naik, z menjauh), pemilik parang menunjuk sulur u0,55.
    const naik = ramp(u, 0.05, 0.85);
    const tunjukSulur = u > 0.5;
    warga(out, cam, 2, -0.7 + naik * 1.25, 4.15, tunjukSulur
      ? stand("grin", "tunjuk", 412, 1, 3, -7) : stroll("smile", ["parang", 0.15], 412, 1), 1.04, false, naik * 0.32);
    warga(out, cam, 3, -0.78 + naik * 1.05, 4.85, stroll("neutral", "pegang", 413, 1, 0.35), 0.96, false, naik * 0.22);
    warga(out, cam, 0, -0.5 + naik * 0.95, 2.6, stroll("smile", "pegang", 410, 1, 0.6), 0.82, false, 0.18 + naik * 0.3);
    ibu(out, cam, 1, -0.72 + naik * 0.85, 3.4, stroll("smile", "pegang", 431, 1, 0.8), 0.88, false, naik * 0.16);
    anak(out, cam, 2, 0.72, 5.0, stand("grin", "tunjuk", 452, -1, -3, -7), 0.9, true);
  } else if (id === 5) {
    // Tiga fase: "dipotong" u0,15 parang menebas sulur yang
    // dipegang teman MENJAUH dari badan -> dibersihkan daun ditarik
    // lepas -> "dipikul turun" u0,64 bundel dipikul bahu turun jalur.
    if (u < 0.38) {
      const k = (u / 0.38) % 1;
      warga(out, cam, 2, -0.42, 4.0, stand("stern", ["parang", k < 0.5 ? k * 2 : 2 - k * 2], 412, 1, 6, 6), 1.08);
      warga(out, cam, 3, 0.62, 4.35, stand("smile", "pegang", 413, -1, -5, 5), 1.0, true);
      anak(out, cam, 0, -0.78, 4.9, stand("shock", "tunjuk", 450, 1, 3, 5), 0.9);
      anyamCuFx(out, 0.08, 0.82, 4.25, 0.25, 0.85); // sulur/bundel yg ditebas, di antara parang & pemegang
    } else if (u < 0.62) {
      warga(out, cam, 2, -0.52, 4.1, stand("smile", ["tarik", heaveAt(0.7)], 412, 1, -7, 6), 1.04);
      warga(out, cam, 3, 0.54, 4.2, stand("grin", ["tarik", heaveAt(0.7)], 413, -1, 7, 6), 1.0, true);
      ibu(out, cam, 2, 0.76, 4.85, stand("smile", "jangkau", 432, -1, -6, 7), 0.92, true);
    } else {
      const turun = ramp(u, 0.62, 0.33);
      warga(out, cam, 2, 0.68 - turun * 1.3, 4.15, stroll("grin", "pikulrotan", 412, -1), 1.06, true, 0.25 - turun * 0.25);
      warga(out, cam, 3, 0.74 - turun * 0.95, 4.85, stroll("smile", "pikulrotan", 413, -1, 0.4), 0.96, true, 0.18 - turun * 0.18);
      warga(out, cam, 0, -0.72 + turun * 0.35, 3.2, stroll("smile", "pikulrotan", 410, 1, 0.7), 0.86, false, 0.12 - turun * 0.12);
    }
  } else if (id === 6) {
    // Anyam DUDUK berjajar di sepanjang tali utama, tangan tiap
    // orang melilit urat ke tali (kontak), "tali raksasa" u0,75.
    const dudukAnyam = (side: -1 | 1, v: number, z: number, sc: number, ph: number) =>
      warga(out, cam, v, side * 0.58, z, sit("smile", ["tarik", heaveAt(0.65) * 0.7 + ph * 0.2], 410 + v, side < 0 ? 1 : -1, side * -4, 8), sc, side > 0, 0.05);
    dudukAnyam(-1, 1, 4.2, 1.02, 0);
    ibu(out, cam, 2, 0.58, 4.35, sit("smile_closed", ["tarik", heaveAt(0.65) * 0.7], 432, -1, 4, 8), 0.98, true, 0.05);
    dudukAnyam(-1, 4, 2.2, 0.84, 0.3);
    ibu(out, cam, 0, 0.56, 1.5, sit("smile", ["tarik", heaveAt(0.65) * 0.7], 430, -1, 4, 8), 0.78, true, 0.05);
    dudukAnyam(-1, 5, -0.6, 0.64, 0.6);
    dudukAnyam(1, 3, -1.4, 0.56, 0.15);
    dudukAnyam(-1, 0, -2.3, 0.48, 0.45);
    ibu(out, cam, 1, 0.54, -3.1, sit("smile", ["tarik", heaveAt(0.65) * 0.7], 431, -1, 4, 8), 0.42, true, 0.05);
  } else if (id === 7) {
    // Kayu besar penanda di tengah: dua warga mendorong/mengangkat
    // tegak pas "kayu besar" u0,04, tali terbentang dua sisi kayu.
    const tegak = ramp(u, 0.1, 0.5);
    warga(out, cam, 0, -0.58, 4.2, stand("pained", "dorong", 410, 1, 4 + tegak * 6, 3), 1.04);
    warga(out, cam, 2, 0.6, 4.25, stand("pained", "dorong", 412, -1, -4 - tegak * 6, 3), 1.02, true);
    tetua(out, cam, 0, -0.78, 4.9, stand(tegak > 0.8 ? "grin" : "stern", "tunjuk", 440, 1, 2, -2), 0.96);
    warga(out, cam, 4, -0.66, 2.5, stand("smile", ["tarik", 0.35 + tegak * 0.3], 414, 1, -6, 5), 0.8);
    ibu(out, cam, 2, 0.68, 2.3, stand("smile", ["tarik", 0.35 + tegak * 0.3], 432, -1, 6, 5), 0.78, true);
    anak(out, cam, 0, 0.78, 5.0, stand("shock", "tunjuk", 450, -1, -3, 4), 0.9, true);
  } else if (id === 8) {
    // Malam menunggu "satu Januari" u0,77: warga pulang MENJAUHI
    // tali (z mengecil), penjaga duduk di samping tali.
    const pulang = ramp(u, 0.1, 0.75);
    warga(out, cam, 3, -0.45 - pulang * 0.3, 4.6 - pulang * 2.2, stroll("relief", null, 413, -1), 1.0 - pulang * 0.18, true);
    ibu(out, cam, 1, 0.48 + pulang * 0.28, 4.9 - pulang * 2.0, stroll("smile_closed", null, 431, 1, 0.4), 0.96 - pulang * 0.16);
    warga(out, cam, 1, 0.6, 3.3, sit("smile", "pegang", 411, -1, -3, 5), 0.94, true, 0.05);
    anak(out, cam, 1, -0.6, 3.6, sit("neutral", "tunjuk", 451, 1, 3, -6), 0.88, false, 0.05);
  } else if (id === 9) {
    // "pulang merantau" u0,24 masuk bawa tas disambut salaman ->
    // "memeriksa ikatan" u0,57 jongkok menarik simpul sampai kencang.
    if (u < 0.48) {
      const masuk = ramp(u, 0.08, 0.36);
      perantau(out, cam, -0.78 + masuk * 0.42, 4.3, masuk > 0.85 ? stand("grin", "salaman", 445, 1, 2) : stroll("grin", "pegang", 445, 1), 1.06);
      ibu(out, cam, 0, 0.1, 4.55, stand("grin", masuk > 0.85 ? "salaman" : "jangkau", 430, -1, -3), 0.98, true);
      tetua(out, cam, 1, 0.66, 4.7, stand("grin", "tunjuk", 441, -1, -3), 0.98, true);
    } else {
      const periksa = ramp(u, 0.48, 0.45);
      perantau(out, cam, -0.42, 4.05, sit("smile", ["tarik", 0.35 + periksa * 0.6], 445, 1, -6, 8), 1.06, false, 0.08);
      simpulFx(out, 0.22, 0.68, 4.45, periksa, 0.85);
      tetua(out, cam, 1, 0.72, 4.55, stand("grin", "tunjuk", 441, -1, -3, 5), 0.98, true);
      ibu(out, cam, 0, -0.78, 4.7, stand("smile", "pegang", 430, 1, 3, 5), 0.92);
    }
  } else if (id === 10) {
    // Dua kubu sama besar DUA SISI bundel, kerumunan padat dua
    // lapis + penonton tepi, koordinator di tengah membagi
    // kiri-kanan (tunjuk bergilir), aba-aba BELUM naik.
    kubu(-1, 0.2, "smile", 8, 0, "pegang");
    kubu(1, 0.2, "smile", 8, 1, "pegang");
    tepi("smile");
    const keKiri = (u % 0.5) < 0.25;
    tetua(out, cam, 0, 0, 2.85, stand("stern", "tunjuk", 440, keKiri ? -1 : 1, keKiri ? -3 : 3, -2), 0.88, keKiri);
  } else if (id === 11) {
    // "aba-aba" u0,04 koordinator tangan naik -> "meraih rotan"
    // u0,63 BANYAK tangan serentak menggenggam bundel utama,
    // kuda-kuda. Kamera paling dekat: spread 0,72 anti-kepotong,
    // kepadatan dari barisan belakang, bukan melebar keluar frame.
    const raih = ramp(u, 0.52, 0.2);
    const mode = raih > 0.25 ? "tarik" : "jangkau";
    kubu(-1, 0.25 + raih * 0.4, raih > 0.5 ? "stern" : "smile", 8, 0, mode, 0.72);
    kubu(1, 0.25 + raih * 0.4, raih > 0.5 ? "stern" : "smile", 8, 1, mode, 0.72);
    tetua(out, cam, 0, 0, 2.85, stand("stern", ["kapata", t * 0.9], 440, 0, 0, -3), 0.9);
  } else if (id === 12) {
    // Menarik BERLAWANAN "sekuat tenaga" u0,74: kerumunan padat
    // tiga lapis dua kubu condong menjauh berlawanan, tangan di
    // bundel utama menegang, penonton tepi, debu tumit.
    const h = heaveAt(0.6);
    kubu(-1, h, "pained", 11, 0);
    kubu(1, h, "pained", 11, 1);
    tepi("grin");
    debuFx(out, -0.62, 0.2, 4.35, t * 0.9, 0.9);
    debuFx(out, 0.64, 0.2, 4.4, t * 0.9 + 0.5, 0.9);
  } else if (id === 13) {
    // Kapata u0,31: pemimpin di sisi jalan mulut terbuka + tepuk
    // (prop kapata), dua kubu heave SERENTAK mengikuti irama u0,87.
    const h = heaveAt(0.5);
    tetua(out, cam, 0, -0.78, 5.15, stand("laugh", ["kapata", t * 0.5], 440, 1, 3, -4), 1.02);
    kubu(-1, h, "pained", 8, 0, "tarik", 0.88);
    kubu(1, h, "pained", 8, 1, "tarik", 0.88);
    ibu(out, cam, 1, 0.78, 5.2, stand("laugh", ["kapata", t * 0.5 + 0.5], 431, -1, -3, -4), 0.96, true);
  } else if (id === 14) {
    // Nyanyian adat u0,34 + persaudaraan u0,71: tifa dipukul
    // (kontak tangan), penarik dua kubu tetap menggenggam tali
    // sambil saling menyemangati tertawa antar kubu.
    wargaWide(out, cam, 4, -1.0, 5.25, stand("laugh", ["tifa", t * 1.1], 414, 1, 4, -3), 1.0);
    ibuWide(out, cam, 1, 1.0, 5.3, stand("laugh", ["kapata", t * 0.55], 431, -1, -3, -4), 0.98, true);
    kubu(-1, heaveAt(0.5), "laugh", 8, 0, "tarik", 0.9);
    kubu(1, heaveAt(0.5), "laugh", 8, 1, "tarik", 0.9);
    anakWide(out, cam, 2, -0.55, 5.35, stand("grin", "jangkau", 452, 1, 3, -3), 0.9);
  } else if (id === 15) {
    // "pagi sampai malam" u0,57: cahaya berubah nyata (story
    // lightPhaseAt: day->golden->night, TANPA ikon matahari),
    // penarik BERGANTI orang di tengah beat, tarikan berlanjut.
    const h = heaveAt(0.45);
    const ganti = u > 0.5 ? 2 : 0;
    kubu(-1, h, u > 0.78 ? "pained" : "smile", 9, ganti);
    kubu(1, h, u > 0.78 ? "pained" : "smile", 9, ganti + 1);
    tepi(u > 0.78 ? "grin" : "smile");
    if (u > 0.42 && u < 0.62) // penarik pengganti masuk dari sisi
      warga(out, cam, 5, -0.78 + ramp(u, 0.42, 0.18) * 0.16, 5.0, stroll("grin", "jangkau", 415, 1), 0.96);
  } else if (id === 16) {
    // "sepuluh ribu orang" u0,34: kerumunan bertingkat DUA SISI
    // jalan dengan kedalaman, penarik dua kubu di tengah, anak
    // menunjuk tali (bukan melambai ke kamera).
    kerumunanFx(out, -0.82, 1.35, 0.7, 2.0, 1);
    kerumunanFx(out, 0.82, 1.35, 0.7, 2.0, 2);
    kerumunanFx(out, -0.86, 2.05, -1.9, 2.5, 3);
    kerumunanFx(out, 0.86, 2.05, -1.9, 2.5, 4);
    const h = heaveAt(0.55);
    kubu(-1, h, "pained", 11, 0);
    kubu(1, h, "pained", 11, 1);
    tepi("laugh");
    anakWide(out, cam, 0, -1.18, 5.3, stand("laugh", "tunjuk", 450, 1, 3, -3), 0.92);
    anakWide(out, cam, 1, 1.18, 5.35, stand("laugh", "tunjuk", 451, -1, -3, -3), 0.9, true);
  } else if (id === 17) {
    // "piagam rekor MURI" u0,50: serah-terima piagam tangan-ke-
    // tangan terlihat, tarikan berlanjut di latar, semua utuh.
    const serah = ramp(u, 0.38, 0.4);
    tetua(out, cam, 0, -0.38, 4.45, stand("grin", serah > 0.6 ? "serah" : "piagam", 440, 1, 2, -2), 1.1);
    warga(out, cam, 1, 0.42, 4.5, stand("grin", serah > 0.6 ? "piagam" : "jangkau", 411, -1, -3, -2), 1.02, true);
    warga(out, cam, 3, -0.7, 2.6, stand("pained", ["tarik", heaveAt(0.55)], 413, 1, -9, 3), 0.8);
    warga(out, cam, 5, 0.72, 2.45, stand("pained", ["tarik", heaveAt(0.55)], 415, -1, 9, 3), 0.78, true);
    ibu(out, cam, 2, -0.78, 4.85, stand("laugh", "jangkau", 432, 1, 3, -2), 0.94);
    anak(out, cam, 2, 0.78, 4.95, stand("laugh", "tunjuk", 452, -1, -3, -3), 0.9, true);
  } else if (id === 18) {
    // "bukan menentukan" u0,36 / "paling kuat" u0,78: beberapa
    // pasang ANTAR KUBU lepas tali lalu salaman+tertawa, tali
    // mengendur, nol pose menang.
    const lepas = ramp(u, 0.3, 0.4);
    const pasangan = (z: number, sc: number, v: number) => {
      warga(out, cam, v, -0.66 + lepas * 0.24, z, stand("laugh", lepas > 0.4 ? "salaman" : ["tarik", 0.6 - lepas * 0.6], 410 + v, 1, -6 + lepas * 8, -2), sc);
      warga(out, cam, v + 2, 0.66 - lepas * 0.24, z + 0.05, stand("laugh", lepas > 0.4 ? "salaman" : ["tarik", 0.6 - lepas * 0.6], 412 + v, -1, 6 - lepas * 8, -2), sc * 0.97, true);
    };
    pasangan(4.55, 1.08, 0);
    pasangan(3.95, 0.92, 3);
    // kerumunan belakang dua kubu tetap menggenggam bundel sambil
    // tertawa (pose kendur, bukan condong menang), penonton tepi
    for (const side of [-1, 1] as const)
      ([[0.54, 2.62, 0.87], [0.88, 2.38, 0.83], [1.2, 2.66, 0.79], [1.5, 2.42, 0.75],
        [0.72, 1.55, 0.71], [1.08, 1.38, 0.67]] as const).forEach(([ax, z, sc], r) =>
        penarik(out, cam, (side > 0 ? 1 : 0) + r, side, side * ax * 0.92, z, "laugh", 0.16, sc, r % 3 === 2));
    tepi("laugh", 0.92);
    tetua(out, cam, 1, 0, 2.4, stand("grin", lepas > 0.5 ? "serah" : "jangkau", 441, 0, 0, -2), 0.82);
  } else if (id === 19) {
    // "tetua adat" u0,16 / "1627" u0,57: tetua + anak muda DUDUK
    // BERHADAPAN di beranda, gestur bercerita ke pendengar;
    // flashback kampung lama via story lightPhaseAt pas 1627.
    tetua(out, cam, 0, -0.45, 4.1, sit("smile", "tunjuk", 440, 1, 3, -3), 1.08, false, 0.28);
    warga(out, cam, 4, 0.42, 4.35, sit(u > 0.57 ? "shock" : "smile", "pegang", 414, -1, -3, -5), 1.0, true, 0.28);
    anak(out, cam, 0, 0.76, 4.8, sit("shock", "pegang", 450, -1, -2, -6), 0.92, true, 0.24);
    warga(out, cam, 2, 0.68, 3.55, sit(u > 0.57 ? "shock" : "smile", "pegang", 412, -1, -3, -5), 0.86, true, 0.24);
    ibu(out, cam, 0, -0.78 + ramp(u, 0.1, 0.6) * 0.18, 4.7, stroll("smile_closed", "nampan", 430, 1), 0.94);
  } else if (id === 20) {
    // "empat petuanan" u0,25 / "disatukan" u0,48: empat rombongan
    // masuk dari EMPAT ARAH tiap kelompok memikul bundel urat,
    // bertemu tengah, salaman antar tetua.
    const temu = ramp(u, 0.15, 0.38);
    warga(out, cam, 0, -0.78 + temu * 0.36, 5.0 - temu * 0.5, stroll("grin", "pikulrotan", 410, 1), 1.02);
    warga(out, cam, 2, 0.78 - temu * 0.36, 5.05 - temu * 0.5, stroll("grin", "pikulrotan", 412, -1, 0.3), 1.0, true);
    ibu(out, cam, 1, -0.62 + temu * 0.28, 1.2 + temu * 1.6, stroll("smile", "pikulrotan", 431, 1, 0.5), 0.84);
    ibu(out, cam, 2, 0.64 - temu * 0.3, 1.0 + temu * 1.7, stroll("smile", "pikulrotan", 432, -1, 0.7), 0.82, true);
    tetua(out, cam, 0, -0.4, 4.95, stand("grin", temu > 0.7 ? "salaman" : "jangkau", 440, 1, 2), 1.02);
    tetua(out, cam, 1, 0.4, 5.0, stand("grin", temu > 0.7 ? "salaman" : "jangkau", 441, -1, -2), 1.02, true);
  } else if (id === 21) {
    // Empat nama bergilir: Aboru u0,03 Pelauw u0,24 Oma u0,38
    // Rohomoni u0,49 — kelompok yang namanya disebut melambai +
    // maju selangkah, yang lain memegang rotan menghadap kelompok
    // aktif. Kamera track antar kelompok (story camAt beat 21).
    const gilir = u < 0.24 ? 0 : u < 0.38 ? 1 : u < 0.49 ? 2 : 3;
    const pos: [number, number][] = [[-0.72, 4.2], [-0.25, 4.35], [0.25, 4.35], [0.72, 4.2]];
    pos.forEach(([x, z], i) => {
      const aktif = i === gilir;
      warga(out, cam, i, x, z + (aktif ? 0.35 : 0), aktif
        ? { ...stand("laugh", null, 410 + i, x < 0 ? 1 : -1, x < 0 ? 3 : -3, -4), wave: Math.sin(t * 7 + i) }
        : stand("smile", "pikulrotan", 410 + i, i < gilir ? 1 : -1, x < 0 ? 2 : -2), aktif ? 1.08 : 1.0, x > 0);
      ibu(out, cam, i, x + (x < 0 ? 0.14 : -0.14), z - 0.85, stand(aktif ? "grin" : "smile", aktif ? "jangkau" : "pegang", 430 + i, i < gilir ? 1 : -1, x < 0 ? 2 : -2), 0.86, x > 0);
      // barisan belakang tiap negeri, menghadap kelompok aktif
      warga(out, cam, i + 2, x * 0.92, z - 1.75, stand(aktif ? "grin" : "smile", aktif ? "jangkau" : "pikulrotan",
        412 + i, i < gilir ? 1 : -1, x < 0 ? 2 : -2), 0.74, x > 0);
    });
  } else if (id === 22) {
    // Salam u0,30 Sarane u0,63 "beda agama" u0,77: dua tetua +
    // warga BERSALAMAN di tengah jalan (bangunan utuh = world).
    const temu = ramp(u, 0.35, 0.35);
    tetua(out, cam, 0, -0.62 + temu * 0.22, 4.6, temu > 0.7 ? stand("grin", "salaman", 440, 1, 2) : stroll("grin", "pegang", 440, 1), 1.06);
    tetua(out, cam, 1, 0.64 - temu * 0.24, 4.65, temu > 0.7 ? stand("grin", "salaman", 441, -1, -2) : stroll("grin", "pegang", 441, -1, 0.4), 1.04, true);
    ibu(out, cam, 0, -0.78, 4.95, stroll("smile", "pegang", 430, 1, 0.2), 0.96);
    ibu(out, cam, 1, 0.78, 5.0, stroll("smile", "pegang", 431, -1, 0.6), 0.94, true);
    warga(out, cam, 3, -0.55 + temu * 0.18, 3.2, stroll("smile", temu > 0.7 ? "salaman" : "pegang", 413, 1, 0.5), 0.84);
    warga(out, cam, 5, 0.57 - temu * 0.18, 3.1, stroll("smile", temu > 0.7 ? "salaman" : "pegang", 415, -1, 0.8), 0.82, true);
    anak(out, cam, 0, -0.72, 3.9, stroll("grin", "pegang", 450, 1, 0.3), 0.84);
    anak(out, cam, 2, 0.74, 3.85, stroll("grin", "pegang", 452, -1, 0.7), 0.82, true);
  } else if (id === 23) {
    // ECU "satu ikatan" u0,76: simpul di kayu penanda tengah,
    // EMPAT tangan berbeda mengencangkan ikatan yang sama,
    // wajah tidak tertutup prop.
    simpulFx(out, 0, 0.88, 4.4, ramp(u, 0.35, 0.5), 1.35);
    warga(out, cam, 1, -0.72, 4.65, stand("smile", ["tarik", heaveAt(0.6)], 411, 1, -6, 6), 1.0);
    warga(out, cam, 3, 0.72, 4.7, stand("smile", ["tarik", heaveAt(0.6)], 413, -1, 6, 6), 0.98, true);
    ibu(out, cam, 0, -0.58, 3.5, stand("smile_closed", ["tarik", heaveAt(0.6)], 430, 1, -6, 6), 0.86);
    tetua(out, cam, 1, 0.58, 3.45, stand("grin", ["tarik", heaveAt(0.6)], 441, -1, 6, 6), 0.86, true);
  } else if (id === 24) {
    // "berhadapan" u0,32 / "merayakan persatuan" u0,70: dua kubu
    // berhadapan menarik sambil tertawa antar kubu SEPANJANG beat,
    // nol pose kemenangan/tangan naik di akhir.
    const h = heaveAt(0.5);
    kubu(-1, h, "laugh", 11, 0);
    kubu(1, h, "laugh", 11, 1);
    tepi("laugh");
    tetua(out, cam, 0, 0, 2.85, stand("grin", "tunjuk", 440, (u % 0.5) < 0.25 ? -1 : 1, 0, -3), 0.88);
  } else if (id === 25) {
    // "esoknya" u0,04 PAGI TERANG (story light day), "belum bubar"
    // u0,72: fase MENYIAPKAN — bawa nampan/tikar, gelar daun di
    // meja kosong, BELUM ada yang makan/duduk makan. Kamera dekat:
    // aktor depan besar, meja diagonal terbaca utuh.
    const siap = ramp(u, 0.15, 0.65);
    // datang bawa nampan dari dua sisi -> sampai meja: letakkan,
    // tangan jangkau menggelar daun kelapa (keadaan berubah)
    warga(out, cam, 0, -0.78 + siap * 0.16, 3.8, siap > 0.65
      ? stand("grin", "jangkau", 410, 1, 7, 8) : stroll("grin", "nampan", 410, 1), 1.06);
    ibu(out, cam, 1, 0.78 - siap * 0.16, 3.95, siap > 0.65
      ? stand("smile", "jangkau", 431, -1, -7, 8) : stroll("smile", "nampan", 431, -1, 0.4), 1.04, true);
    warga(out, cam, 4, -0.72, 2.3, stand("smile", "jangkau", 414, 1, 7, 8), 0.98);
    ibu(out, cam, 2, 0.72, 2.15, stand("smile", "jangkau", 432, -1, -7, 8), 0.96, true);
    anak(out, cam, 2, -0.18 + siap * 0.12, 4.35, stroll("grin", "pegang", 452, 1, 0.3), 0.9);
    warga(out, cam, 5, 0.72, 0.95, stroll("smile", "nampan", 415, -1, 0.6), 0.9, true);
    ibu(out, cam, 0, -0.72, 0.35, stroll("smile", "nampan", 430, 1, 0.8), 0.86);
  } else if (id === 26) {
    // "patita" u0,21 / "daun kelapa" u0,78: DUDUK BERHADAPAN dua
    // sisi meja, badan DI ATAS bangku (pinggul y=0,46 = seat bangku
    // world, x=+-0,78 sejajar bangku x=+-0,80), torso+ kepala jelas
    // di atas meja (dagu y~0,99 vs meja 0,74), kaki tertutup bangku,
    // tangan menyuap piring->mulut bergilir. Skala besar krn kamera
    // dekat: aktor depan 40-50% tinggi frame.
    const dudukMakan = (side: -1 | 1, v: number, z: number, sc: number, ph: number) =>
      warga(out, cam, v, side * 0.78, z, sit("grin", ["makan", t * 0.85 + ph], 410 + v, side < 0 ? 1 : -1, side * -4, 6), sc, side > 0, 0.46 - 0.149 * sc);
    dudukMakan(-1, 1, 3.35, 1.24, 0);
    ibu(out, cam, 0, 0.78, 3.35, sit("smile_closed", ["makan", t * 0.85 + 0.5], 430, -1, 4, 6), 1.2, true, 0.46 - 0.149 * 1.2);
    tetua(out, cam, 0, -0.78, 1.75, sit("grin", ["makan", t * 0.85 + 0.25], 440, 1, -4, 6), 1.1, false, 0.46 - 0.149 * 1.1);
    ibu(out, cam, 2, 0.78, 1.75, sit("grin", ["makan", t * 0.85 + 0.75], 432, -1, 4, 6), 1.07, true, 0.46 - 0.149 * 1.07);
    anak(out, cam, 0, -0.74, 0.55, sit("laugh", ["makan", t * 0.75], 450, 1, -4, 6), 0.94, false, 0.46 - 0.136 * 0.94);
    anak(out, cam, 1, 0.74, 0.55, sit("grin", ["makan", t * 0.75 + 0.4], 451, -1, 4, 6), 0.92, true, 0.46 - 0.136 * 0.92);
    // pasangan ujung jauh: meja penuh dua sisi, semua menyuap
    // bergilir (fase beda), meja tidak menutupi torso/kepala
    dudukMakan(-1, 5, -0.3, 0.92, 0.35);
    ibu(out, cam, 1, 0.78, -0.3, sit("smile_closed", ["makan", t * 0.85 + 0.15], 431, -1, 4, 6), 0.9, true, 0.46 - 0.149 * 0.9);
  } else if (id === 27) {
    // "aba-aba berkumpul" u0,34: NOL duduk makan di beat ini —
    // tetua ujung jauh meja tangan naik memberi aba-aba, SEMUA
    // yang tadi makan (warga/ibu/anak, kontinuitas beat 26)
    // BANGKIT dari bangku lalu BERBARIS satu baris di sepanjang
    // rotan tergeletak sisi kamera (tali x=1,3 world, barisan
    // x=0,74 di sampingnya, tangan menggenggam ke arah rotan).
    const bangkit = ramp(u, 0.1, 0.3);
    const baris = ramp(u, 0.4, 0.45);
    tetua(out, cam, 0, -0.88, -0.55, stand("stern", ["kapata", t * 0.9], 440, 1, 0, -3), 1.02);
    const bangun = (kind: "warga" | "ibu" | "anak", v: number, side: -1 | 1, z: number, lineZ: number, sc: number, ph: number) => {
      const put = kind === "ibu" ? ibu : kind === "anak" ? anak : warga;
      const seed = (kind === "ibu" ? 430 : kind === "anak" ? 450 : 410) + v;
      if (bangkit < 0.4)
        put(out, cam, v, side * 0.78, z, sit("shock", "pegang", seed, side < 0 ? 1 : -1, side * -3, -5),
          sc, side > 0, 0.46 - (kind === "anak" ? 0.136 : 0.149) * sc);
      else if (baris < 0.45) {
        const k = baris / 0.45;
        put(out, cam, v, side * 0.78 + (0.74 - side * 0.78) * k, z + (lineZ - z) * k,
          stroll("smile", "jangkau", seed, 1, ph), sc, false);
      } else
        put(out, cam, v, 0.74, lineZ, stand("smile", ["tarik", 0.3], seed, 1, -3, 4), sc, false);
    };
    bangun("ibu", 0, 1, 3.35, 3.55, 0.94, 0.4); bangun("warga", 1, -1, 3.35, 2.9, 0.92, 0);
    bangun("ibu", 2, 1, 1.75, 2.25, 0.88, 0.6); bangun("warga", 4, -1, 1.75, 1.6, 0.86, 0.2);
    bangun("anak", 1, 1, 0.55, 0.95, 0.8, 0.5); bangun("anak", 0, -1, 0.55, 0.3, 0.78, 0.1);
  } else if (id === 28) {
    // "diarak" u0,47 / "pantai Aboru" u0,71: iring-iringan panjang
    // memikul rotan menuju garis pantai yang SUDAH dipenuhi
    // kerumunan, pengawal pelampung oranye menunggu di air,
    // garis bundel hijau mulai masuk laut (set pantaibersih).
    const arak = ramp(u, 0.15, 0.75);
    kerumunanPantai("grin", 0);
    pengawal(3);
    const file: [number, number, number, number][] = [
      [-0.38, 5.15, 1.06, 0], [0.36, 4.55, 1.0, 0.35], [-0.34, 3.95, 0.94, 0.6],
      [0.32, 3.4, 0.88, 0.15], [-0.3, 2.9, 0.82, 0.45], [0.28, 2.45, 0.76, 0.7],
      [-0.26, 2.0, 0.7, 0.25], [0.24, 1.6, 0.64, 0.55],
    ];
    file.forEach(([x, z, sc, ph], i) =>
      warga(out, cam, i, x, z - arak * 0.85, stroll(i % 2 ? "smile" : "grin", "pikulrotan", 410 + i, 1, ph), sc));
    ibu(out, cam, 1, -0.68, 4.75 - arak * 0.8, stroll("smile", "pikulrotan", 431, 1, 0.5), 0.96);
    anak(out, cam, 0, 0.66, 5.0 - arak * 0.8, stroll("laugh", "tunjuk", 450, -1, 0.2), 0.9, true);
  } else if (id === 29) {
    // "tidak boleh menyentuh tanah" u0,43: CU rotan terangkat di
    // bahu, anak menunjuk CELAH rotan-tanah, kaki berjalan, tanah
    // bersih (nol debu/stik menutup celah).
    warga(out, cam, 2, -0.36, 4.05, stroll("stern", "pikulrotan", 412, 1), 1.1);
    warga(out, cam, 3, 0.42, 4.4, stroll("smile", "pikulrotan", 413, 1, 0.45), 1.0);
    ibu(out, cam, 2, -0.5, 3.1, stroll("smile", "pikulrotan", 432, 1, 0.7), 0.88);
    warga(out, cam, 5, 0.55, 2.5, stroll("smile", "pikulrotan", 415, 1, 0.2), 0.8);
    tetua(out, cam, 1, -0.78, 4.85, stand("stern", "tunjuk", 441, 1, 2, 7), 0.92);
    anak(out, cam, 0, 0.78, 5.0, stand("shock", "tunjuk", 450, -1, -3, 9), 0.9, true);
  } else if (id === 30) {
    // "batu besar" u0,29: warga MENGELILINGI batu abu tunggal di
    // tengah (x0,05 z3,15 world) MENGIKAT urat hijau ke bundel,
    // semua menghadap batu/bundel bukan kamera; kerumunan garis
    // pantai + pengawal pelampung oranye di air. -> "tenggelam"
    // u0,82 MENDORONG batu+bundel masuk air beriak.
    kerumunanPantai("smile", 2);
    pengawal(4);
    if (u < 0.62) {
      const ikat = ramp(u, 0.15, 0.45);
      warga(out, cam, 0, -0.58, 4.05, sit("pained", ["tarik", 0.35 + ikat * 0.55], 410, 1, -7, 10), 1.06, false, 0.08);
      warga(out, cam, 2, 0.66, 4.15, sit("smile", "jangkau", 412, -1, 7, 10), 1.02, true, 0.08);
      ibu(out, cam, 2, 0.64, 3.3, sit("smile", ["tarik", 0.3 + ikat * 0.5], 432, -1, 7, 10), 0.9, true, 0.08);
      warga(out, cam, 4, -0.6, 3.25, sit("smile", "jangkau", 414, 1, -7, 10), 0.9, false, 0.08);
      tetua(out, cam, 0, -0.7, 4.85, stand("stern", "tunjuk", 440, 1, 3, 7), 0.96);
    } else {
      const dorong = ramp(u, 0.62, 0.32);
      warga(out, cam, 0, -0.52, 4.05 - dorong * 0.95, stroll("pained", "dorong", 410, 1), 1.06);
      warga(out, cam, 2, 0.62, 4.15 - dorong * 0.95, stroll("pained", "dorong", 412, -1, 0.4), 1.02, true);
      ibu(out, cam, 2, 0.64, 3.3 - dorong * 0.7, stroll("smile", "dorong", 432, -1, 0.7), 0.9, true);
      tetua(out, cam, 0, -0.7, 4.85 - dorong * 0.55, stroll("stern", "tunjuk", 440, 1, 0.2), 0.96);
      if (u > 0.78) splashFx(out, 0.08, 0.2, 2.55, 1.15, t * 0.9);
      riakFx(out, 0.1, 0.14, 2.65, t * 0.8, 1.7);
    }
  } else if (id === 31) {
    // "tiga ratus meter" u0,31 / "dasar laut" u0,77: bundel+batu
    // tenggelam PERLAHAN (swap set u0,58), gelembung naik lalu
    // mengecil, permukaan kembali TENANG; kerumunan garis pantai
    // + pengawal pelampung oranye mengawal garis bundel hijau,
    // semua menghadap titik tenggelam/laut, bukan kamera.
    const tenggelam = ramp(u, 0.1, 0.75);
    kerumunanPantai("smile", 4);
    pengawal(4);
    warga(out, cam, 0, -0.56, 4.35, stand("smile", "tunjuk", 410, 1, 4, 6), 1.05);
    warga(out, cam, 2, 0.64, 4.45, stand("smile", "tunjuk", 412, -1, -4, 6), 1.01, true);
    ibu(out, cam, 1, -0.7, 4.95, stand("smile_closed", "doa", 431, 1, 3, 5), 0.95);
    anak(out, cam, 0, 0.7, 5.0, stand("shock", "tunjuk", 450, -1, -3, 7), 0.9, true);
    if (tenggelam < 0.92)
      gelembungFx(out, 0.12, 0.48, 2.7, t * 0.7, 1.05 - tenggelam * 0.6);
    if (tenggelam < 0.35)
      splashFx(out, 0.1, 0.18, 2.65, 1.05 - tenggelam * 0.9, t * 0.9);
    // riak melebar + melambat = permukaan tenang di akhir
    riakFx(out, 0.12, 0.14, 2.8, t * (0.75 - tenggelam * 0.35), 1.6 + tenggelam * 0.7);
  } else if (id === 32) {
    // "sepotong pun" u0,27 / "daratan" u0,70: menyisir jalan
    // kampung (sapu + mata ke tanah), jalan bersih, ibu angkat
    // tangan tanda KOSONG di akhir. Nol potongan ditampilkan.
    const sisir = ramp(u, 0.08, 0.75);
    warga(out, cam, 3, -0.72 + sisir * 1.35, 4.35, stroll("stern", ["sapu", t * 0.9], 413, 1), 1.02);
    anak(out, cam, 0, 0.72 - sisir * 1.2, 4.8, stroll("smile", "tunjuk", 450, -1, 0.3), 0.92, true);
    ibu(out, cam, 2, -0.66, 3.4, stand(u > 0.7 ? "grin" : "smile", u > 0.7 ? "serah" : "jangkau", 432, 1, 3, u > 0.7 ? -3 : 7), 0.9);
    warga(out, cam, 5, 0.62, 2.6, stroll("smile", "jangkau", 415, -1, 0.6), 0.82, true);
  } else if (id === 33) {
    // "melepas dendam" u0,35 / "ikatannya tetap dijaga" u0,62:
    // warga berjalan PULANG beriringan sambil BERSALAMAN menuju
    // kampung, kerumunan garis pantai ikut bubar, pengawal
    // pelampung oranye masih di air, laut biru tenang + garis
    // bundel hijau jauh + bukit hutan di belakang.
    const pulang = ramp(u, 0.1, 0.8);
    kerumunanPantai("grin", 6);
    pengawal(3);
    tetua(out, cam, 0, -0.42, 4.9 - pulang * 0.8, stroll("grin", "salaman", 440, 1), 1.06);
    ibu(out, cam, 0, 0.4, 4.95 - pulang * 0.8, stroll("smile_closed", "salaman", 430, -1, 0.4), 1.0, true);
    warga(out, cam, 5, -0.74, 4.5 - pulang * 0.9, stroll("grin", "pegang", 415, 1, 0.2), 0.96);
    anak(out, cam, 1, 0.76, 4.6 - pulang * 0.9, stroll("laugh", "pegang", 451, -1, 0.6), 0.92, true);
    warga(out, cam, 3, -0.5, 3.2 - pulang * 0.7, stroll("smile", "salaman", 413, 1, 0.5), 0.84);
    ibu(out, cam, 2, 0.55, 3.1 - pulang * 0.7, stroll("smile", "salaman", 432, -1, 0.8), 0.82, true);
    warga(out, cam, 1, -0.62, 2.2 - pulang * 0.6, stroll("grin", "pegang", 411, 1, 0.3), 0.74);
    anak(out, cam, 2, 0.64, 2.3 - pulang * 0.6, stroll("laugh", "pegang", 452, -1, 0.9), 0.72, true);
    riakFx(out, 0.15, 0.14, 2.75, t * 0.45, 1.9); // permukaan tenang
  }
  return out;
};
export { FPS };
