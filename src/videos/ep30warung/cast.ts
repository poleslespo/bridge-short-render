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

// ---------------- tokoh Ep.30 Warung Kejujuran (bean-head, outline plum) --
// AUDIT TARGET: barang diambil DARI rak lalu dibawa pergi; beras dituang
// ke timbangan jarum bergerak lalu masuk kantong; uang MASUK stoples,
// kembalian DIAMBIL dari stoples; utang DICATAT di buku (garis muncul);
// cek stok malam menyentuh barang satu-satu; iuran masuk kaleng bergantian;
// sapi makan rumput dari tangan ibu; piknik makan bersama di tikar.
// Nol barisan menghadap kamera, nol tangan ke atas seragam, nol label.
const SUPRIATI: Outfit = { jacket: "#3f7a6e", dress: "#4c8a7a", gamis: true, hijab: "#f2e3c2", pants: "#37404d", boots: "#4a3426", skin: "#f5c9a0" };
const SARJIMAN: Outfit = { jacket: "#6e5a42", pants: "#4c463c", boots: "#3a2e22", hat: "peci", skin: "#c99067", belt: null };
const ANAK: Outfit = { jacket: "#d9a441", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#c2453a", skin: "#f5c9a0", build: "kid", belt: null };
const IBU_O: Outfit[] = [
  { jacket: "#a84a6e", dress: "#c25a7a", gamis: true, hijab: "#f7e8ee", pants: "#5a3b4a", boots: "#4a3426", skin: "#ffe2c2" },
  { jacket: "#8c6a3a", dress: "#a8845a", gamis: true, hijab: "#d9c8e8", pants: "#4a3b2a", boots: "#4a3426", skin: "#f5c9a0" },
  { jacket: "#7b5ac9", dress: "#8c6ad8", gamis: true, hijab: "#e8e2f5", pants: "#4a3b5e", boots: "#4a3426", skin: "#ffe2c2" },
  { jacket: "#3f6fb5", dress: "#5a8fc2", gamis: true, hijab: "#e8f0f8", pants: "#37404d", boots: "#4a3426", skin: "#ecd0b6" },
  { jacket: "#8c3b4a", dress: "#a84a5a", gamis: true, hijab: "#f2d8c8", pants: "#4a2b33", boots: "#4a3426", skin: "#f5c9a0" },
  { jacket: "#5d7a3a", dress: "#7a9a52", gamis: true, hijab: "#eef2d8", pants: "#3b4530", boots: "#4a3426", skin: "#c99067" },
];
const BAPAK_O: Outfit[] = [
  { jacket: "#5d7a3a", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#37404d", skin: "#f5c9a0", belt: null },
  { jacket: "#b5653f", pants: "#4a4a3a", boots: "#4a3426", hat: "peci", skin: "#c99067", belt: null },
  { jacket: "#3f6fb5", pants: "#37404d", boots: "#2b2b33", hat: "hair", hair: "#2a201a", skin: "#ecd0b6", belt: null },
  { jacket: "#d9a441", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#a84a3a", skin: "#c99067", belt: null },
];

type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false) => {
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  blob(out, x, y, z, scale);
};
const supriati = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.96, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 51, o: SUPRIATI, okey: "supriati" }, x, y, z, fo, scale, mirror);
const sarjiman = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.99, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 52, o: SARJIMAN, okey: "sarjiman" }, x, y, z, fo, scale, mirror);
const anak = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.78, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 54, o: ANAK, okey: "anak30" }, x, y, z, fo, scale, mirror);
const ibu = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.95, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 60 + v, o: IBU_O[v % IBU_O.length], okey: "ibu" + (v % IBU_O.length) }, x, y, z, fo, scale, mirror);
const bapak = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.97, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 80 + v, o: BAPAK_O[v % BAPAK_O.length], okey: "bapak" + (v % BAPAK_O.length) }, x, y, z, fo, scale, mirror);

// ---------------- properti fx ----------------
const sparkle = (out: Stage, x: number, y: number, z: number, s: number, ph = 0) => {
  const k = 0.65 + 0.35 * Math.sin(ph * Math.PI * 2);
  out.fx.push({ key: "spark30", cw: 120, ch: 120, draw: (p) => {
    p.poly([[60, 4], [70, 50], [116, 60], [70, 70], [60, 116], [50, 70], [4, 60], [50, 50]], "#ffe98a", 4);
    p.ell(60, 60, 11, 11, "#fff6c8", 0);
  }, x, y, z, w: s * k, h: s * k, soft: true });
};
const heart = (out: Stage, x: number, y: number, z: number, s: number, ph = 0) => {
  const k = 1 + Math.sin(ph * Math.PI * 2) * 0.08;
  out.fx.push({ key: "heart30", cw: 160, ch: 150, draw: (p) => {
    p.poly([[80, 138], [22, 78], [14, 44], [34, 16], [62, 16], [80, 38], [98, 16], [126, 16], [146, 44], [138, 78]], "#c2453a", 7);
    p.ell(48, 44, 13, 9, "rgba(255,255,255,0.65)", 0, 0, 360, -28);
  }, x, y, z, w: s * k, h: s * 0.94 * k, soft: true });
};
/** barang warung: minyak botol / gula kantong / teh kotak / kotak umum */
type ItemKind = "minyak" | "gula" | "teh" | "kotak" | "sabun";
const item = (out: Stage, kind: ItemKind, x: number, y: number, z: number, s = 0.42, rot = 0) => {
  out.fx.push({ key: "item30_" + kind, cw: 220, ch: 300, draw: (p) => {
    if (kind === "minyak") {
      p.poly([[88, 18], [132, 18], [132, 52], [158, 86], [158, 282], [62, 282], [62, 86], [88, 52]], "#d9a441", 8);
      p.poly([[84, 18], [136, 18], [136, 44], [84, 44]], "#a84a3a", 6);
      p.poly([[76, 120], [144, 120], [144, 216], [76, 216]], "#f4efe2", 6);
      p.ell(110, 168, 24, 24, "#c2453a", 5);
      p.poly([[72, 92], [90, 92], [90, 272], [72, 272]], "rgba(255,246,200,0.5)", 0);
    } else if (kind === "gula") {
      p.poly([[52, 78], [168, 78], [182, 282], [38, 282]], "#f0e8d8", 8);
      p.poly([[52, 78], [168, 78], [160, 116], [60, 116]], "#d8c8a8", 6);
      p.ell(110, 190, 40, 30, "#5a8fc2", 6);
      p.poly([[88, 190], [132, 190], [120, 214], [100, 214]], "#f4efe2", 0);
      for (let i = 0; i < 12; i++) p.ell(62 + (i * 29) % 96, 132 + (i * 37) % 128, 5, 4, "rgba(190,170,130,0.7)", 0);
    } else if (kind === "teh") {
      p.poly([[42, 58], [178, 58], [178, 282], [42, 282]], "#3f7a6e", 8);
      p.poly([[42, 58], [178, 58], [178, 104], [42, 104]], "#2f5f56", 6);
      p.ell(110, 186, 42, 34, "#f2e3c2", 6);
      p.ell(96, 182, 17, 10, "#5a8c52", 4, 0, 360, -30);
      p.ell(126, 196, 17, 10, "#7a9a62", 4, 0, 360, 26);
    } else if (kind === "sabun") {
      p.poly([[36, 108], [184, 108], [184, 252], [36, 252]], "#5a8fc2", 8);
      p.ell(110, 180, 46, 30, "#f4efe2", 6);
      for (const [cx, cy, r] of [[76, 140, 13], [146, 136, 10], [158, 222, 12], [64, 226, 9]] as const)
        p.ell(cx, cy, r, r, "rgba(255,255,255,0.85)", 4);
    } else {
      p.poly([[40, 72], [180, 72], [180, 282], [40, 282]], "#b5653f", 8);
      p.poly([[40, 72], [180, 72], [180, 118], [40, 118]], "#96522f", 6);
      p.ell(110, 196, 40, 32, "#f2e3c2", 6);
      p.poly([[86, 196], [134, 196], [122, 220], [98, 220]], "#c2453a", 0);
    }
  }, x, y, z, w: s, h: s * 1.36, rot });
};
/** timbangan duduk: jarum bergerak sesuai needleK 0..1, gundukan beras riceK */
const scaleFx = (out: Stage, x: number, y: number, z: number, needleK: number, riceK: number, s = 0.66) => {
  const nk = q(needleK, 40), rk = q(riceK, 20);
  out.fx.push({ key: `scale30_${nk}_${rk}`, cw: 340, ch: 420, draw: (p) => {
    // nampan atas + beras
    p.ell(170, 78, 112, 23, "#8d949c", 7);
    p.ell(170, 72, 96, 16, "#c9ccd2", 0);
    if (rk > 0.03) {
      p.poly([[100, 74], [134, 74 - 34 * rk], [170, 74 - 52 * rk], [208, 74 - 34 * rk], [240, 74]], "#f4efe2", 6);
      for (let i = 0; i < 14; i++) p.ell(118 + (i * 23) % 104, 52 - (i * 13) % Math.max(6, 30 * rk), 6, 3, "#e2d8c2", 0, 0, 360, (i % 5 - 2) * 24);
    }
    p.stroke([[170, 92], [170, 152]], 24, "#6e7278");
    // badan + dial
    p.poly([[76, 150], [264, 150], [282, 386], [58, 386]], "#3f7a6e", 9);
    p.poly([[76, 150], [118, 150], [104, 386], [58, 386]], "rgba(255,246,200,0.22)", 0);
    p.ell(170, 248, 82, 82, "#f7f2e2", 8);
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (0.78 + i * 0.144);
      p.stroke([[170 + Math.cos(a) * 62, 248 + Math.sin(a) * 62], [170 + Math.cos(a) * 76, 248 + Math.sin(a) * 76]], i % 5 ? 5 : 8, "#5a4a3a");
    }
    const na = Math.PI * (0.78 + nk * 1.44);
    p.stroke([[170, 248], [170 + Math.cos(na) * 66, 248 + Math.sin(na) * 66]], 9, "#c2453a");
    p.ell(170, 248, 13, 13, "#37404d", 5);
    p.poly([[58, 386], [282, 386], [292, 412], [48, 412]], "#2f5f56", 7);
  }, x, y, z, w: s, h: s * 1.24 });
};
/** stoples uang kaca: isi fillK, tutup terbuka miring bila lidOpen */
const jarFx = (out: Stage, x: number, y: number, z: number, fillK: number, lidOpen: boolean, s = 0.46) => {
  const fk = q(fillK, 16);
  out.fx.push({ key: `jar30_${fk}_${lidOpen ? 1 : 0}`, cw: 260, ch: 340, draw: (p) => {
    const body: [number, number][] = [[52, 92], [208, 92], [222, 150], [214, 316], [46, 316], [38, 150]];
    p.poly(body, "rgba(196,224,232,0.55)", 8);
    if (fk > 0.03) {
      const top = 316 - fk * 196;
      p.clip(body, () => {
        p.poly([[30, top + 16], [90, top - 8], [160, top + 10], [230, top - 4], [230, 330], [30, 330]], "#c9b06a", 0);
        for (let i = 0; i < 26; i++) {
          const cx = 58 + (i * 41) % 146, cy = top + 22 + (i * 29) % Math.max(18, 290 - top);
          if (cy > 306) continue;
          if (i % 4 === 3) p.poly([[cx - 26, cy - 13], [cx + 26, cy - 13], [cx + 26, cy + 13], [cx - 26, cy + 13]], i % 8 ? "#7a9a62" : "#a8845a", 4);
          else { p.ell(cx, cy, 15, 15, i % 3 ? "#e8c45a" : "#c9ccd2", 4); p.ell(cx - 5, cy - 5, 5, 5, "rgba(255,255,255,0.8)", 0); }
        }
      });
    }
    p.poly([[56, 108], [82, 108], [74, 300], [52, 300]], "rgba(255,255,255,0.45)", 0);
    p.poly([[44, 78], [216, 78], [216, 100], [44, 100]], "#8d949c", 7); // bibir stoples
    if (lidOpen) {
      p.poly([[196, 34], [258, 58], [246, 88], [188, 66]], "#c2453a", 7); // tutup miring terbuka
      p.ell(226, 44, 13, 10, "#a83a30", 5);
    } else {
      p.poly([[48, 44], [212, 44], [212, 80], [48, 80]], "#c2453a", 7);
      p.ell(130, 36, 17, 13, "#a83a30", 5);
    }
  }, x, y, z, w: s, h: s * 1.31 });
};
/** buku catatan terbuka: garis tulisan muncul linesK, centang ticks */
const bookFx = (out: Stage, x: number, y: number, z: number, linesK: number, ticks = 0, s = 0.7) => {
  const lk = q(linesK, 24);
  out.fx.push({ key: `book30_${lk}_${ticks}`, cw: 440, ch: 280, draw: (p) => {
    p.poly([[26, 52], [206, 30], [206, 248], [26, 268]], "#f7f2e2", 8);
    p.poly([[414, 52], [234, 30], [234, 248], [414, 268]], "#fffaf0", 8);
    p.poly([[206, 30], [234, 30], [234, 248], [206, 248]], "#e2d8c2", 6);
    p.poly([[14, 268], [426, 268], [414, 52], [426, 268]], "#8c3b4a", 0);
    const rows = 6;
    for (let r = 0; r < rows; r++) {
      const yy = 74 + r * 30;
      p.stroke([[48, yy], [182, yy - 4]], 5, "rgba(90,110,140,0.55)");
      p.stroke([[258, yy - 4], [392, yy]], 5, "rgba(90,110,140,0.55)");
      const fill = Math.max(0, Math.min(1, lk * rows - r));
      if (fill > 0.02) {
        // coretan tulisan tangan (bukan huruf terbaca)
        const pts: [number, number][] = [];
        for (let i = 0; i <= 10; i++) pts.push([258 + i * 13 * fill, yy - 10 + Math.sin(i * 2.4 + r) * 5]);
        p.stroke(pts, 6, "#37404d");
        const pts2: [number, number][] = [];
        for (let i = 0; i <= 6; i++) pts2.push([62 + i * 11 * fill, yy - 10 + Math.cos(i * 2.1 + r * 2) * 5]);
        p.stroke(pts2, 6, "#37404d");
      }
      if (r < ticks) p.stroke([[368, yy - 16], [380, yy - 4], [400, yy - 26]], 8, "#3f8c52");
    }
  }, x, y, z, w: s, h: s * 0.64 });
};
const pencilFx = (out: Stage, x: number, y: number, z: number, rot = -0.7, s = 0.34) => {
  out.fx.push({ key: "pencil30", cw: 200, ch: 60, draw: (p) => {
    p.poly([[18, 18], [150, 18], [150, 42], [18, 42]], "#d9a441", 6);
    p.poly([[150, 18], [188, 30], [150, 42]], "#e8d8b4", 6);
    p.poly([[174, 25], [188, 30], [174, 35]], "#37404d", 3);
    p.poly([[18, 18], [34, 18], [34, 42], [18, 42]], "#c25a7a", 5);
  }, x, y, z, w: s, h: s * 0.3, rot });
};
const coinFx = (out: Stage, x: number, y: number, z: number, s = 0.17, rot = 0) => {
  out.fx.push({ key: "coin30", cw: 110, ch: 110, draw: (p) => {
    p.ell(55, 55, 44, 44, "#e8c45a", 7);
    p.ell(55, 55, 31, 31, "#f2d47a", 5);
    p.ell(55, 55, 13, 13, "#d9a441", 4);
    p.ell(38, 36, 10, 7, "rgba(255,255,255,0.85)", 0, 0, 360, -30);
  }, x, y, z, w: s, h: s, rot });
};
const noteFx = (out: Stage, x: number, y: number, z: number, s = 0.4, rot = 0, col = "#7a9a62") => {
  out.fx.push({ key: "note30_" + col, cw: 260, ch: 140, draw: (p) => {
    p.poly([[12, 16], [248, 16], [248, 124], [12, 124]], col, 7);
    p.poly([[26, 30], [234, 30], [234, 110], [26, 110]], "rgba(255,255,255,0.28)", 4);
    p.ell(130, 70, 34, 34, "rgba(255,246,200,0.75)", 5);
    p.ell(52, 70, 18, 24, "rgba(255,246,200,0.5)", 4);
    p.ell(208, 70, 18, 24, "rgba(255,246,200,0.5)", 4);
  }, x, y, z, w: s, h: s * 0.54, rot });
};
const envelopeFx = (out: Stage, x: number, y: number, z: number, s = 0.42, rot = 0) => {
  out.fx.push({ key: "env30", cw: 260, ch: 170, draw: (p) => {
    p.poly([[14, 26], [246, 26], [246, 150], [14, 150]], "#f2e3c2", 7);
    p.poly([[14, 26], [130, 104], [246, 26]], "#e2d0a8", 6);
    p.ell(130, 100, 16, 16, "#c2453a", 5);
  }, x, y, z, w: s, h: s * 0.65, rot });
};
/** jam dinding jarum berputar cepat (24 jam) */
const clockFx = (out: Stage, x: number, y: number, z: number, ang: number, s = 0.66) => {
  const ak = q(ang % (Math.PI * 2), 48);
  out.fx.push({ key: `clock30_${ak}`, cw: 260, ch: 260, draw: (p) => {
    p.ell(130, 130, 118, 118, "#7a4b2a", 8);
    p.ell(130, 130, 102, 102, "#f7f2e2", 6);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      p.stroke([[130 + Math.cos(a) * 82, 130 + Math.sin(a) * 82], [130 + Math.cos(a) * 96, 130 + Math.sin(a) * 96]], i % 3 ? 5 : 9, "#5a4a3a");
    }
    p.stroke([[130, 130], [130 + Math.cos(ak - Math.PI / 2) * 58, 130 + Math.sin(ak - Math.PI / 2) * 58]], 11, "#37404d");
    p.stroke([[130, 130], [130 + Math.cos(ak * 12 - Math.PI / 2) * 84, 130 + Math.sin(ak * 12 - Math.PI / 2) * 84]], 7, "#c2453a");
    p.ell(130, 130, 11, 11, "#37404d", 4);
  }, x, y, z, w: s, h: s });
};
/** kalender dinding halaman berganti (grid titik, tanpa angka) */
const calendarFx = (out: Stage, x: number, y: number, z: number, pageK: number, s = 0.62) => {
  const pk = q(pageK, 20);
  out.fx.push({ key: `cal30_${pk}`, cw: 280, ch: 360, draw: (p) => {
    p.poly([[36, 30], [244, 30], [244, 336], [36, 336]], "#f7f2e2", 8);
    p.poly([[36, 30], [244, 30], [244, 92], [36, 92]], "#c2453a", 6);
    p.ell(140, 61, 26, 19, "#f2e3c2", 5);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++)
      p.ell(64 + c * 26, 128 + r * 40, 8, 8, (r * 7 + c) % 7 === 6 ? "#c2453a" : "#9aa4b2", 0);
    if (pk > 0.03 && pk < 0.97) {
      const skew = Math.sin(pk * Math.PI);
      p.poly([[36, 336], [244, 336], [244 - skew * 120, 336 - skew * 210], [36 + skew * 30, 336 - skew * 150]], "#fffaf0", 7);
      p.poly([[36, 336], [244, 336], [244 - skew * 120, 336 - skew * 210]], "rgba(190,175,150,0.55)", 0);
    }
    p.ell(140, 22, 10, 10, "#8d949c", 4);
  }, x, y, z, w: s, h: s * 1.29 });
};
/** kaleng iuran */
const tinFx = (out: Stage, x: number, y: number, z: number, fillK: number, s = 0.44) => {
  const fk = q(fillK, 12);
  out.fx.push({ key: `tin30_${fk}`, cw: 260, ch: 300, draw: (p) => {
    p.poly([[48, 74], [212, 74], [224, 282], [36, 282]], "#5a8fc2", 8);
    p.poly([[48, 74], [92, 74], [84, 282], [36, 282]], "rgba(255,255,255,0.3)", 0);
    p.ell(130, 74, 82, 20, "#37404d", 7);
    p.ell(130, 74, 58, 12, "#1d242e", 0);
    p.ell(130, 186, 44, 44, "#f2e3c2", 6);
    p.ell(130, 186, 24, 24, "#d9a441", 5);
    if (fk > 0.1) for (let i = 0; i < Math.round(fk * 7); i++)
      p.ell(88 + (i * 31) % 84, 66 - (i % 3) * 9, 15, 15, "#e8c45a", 4);
  }, x, y, z, w: s, h: s * 1.15 });
};
const crateFx = (out: Stage, x: number, y: number, z: number, filled: boolean, s = 0.78) => {
  out.fx.push({ key: `crate30_${filled ? 1 : 0}`, cw: 380, ch: 300, draw: (p) => {
    if (filled) {
      p.poly([[74, 96], [140, 96], [140, 168], [74, 168]], "#3f7a6e", 6);
      p.poly([[152, 78], [226, 78], [226, 168], [152, 168]], "#b5653f", 6);
      p.poly([[238, 102], [304, 102], [304, 168], [238, 168]], "#5a8fc2", 6);
      p.ell(189, 122, 22, 17, "#f2e3c2", 4);
    }
    const body: [number, number][] = [[30, 150], [350, 150], [326, 282], [54, 282]];
    p.poly(body, "#a8845a", 8);
    p.clip(body, () => {
      for (let i = 0; i < 4; i++) p.stroke([[24, 182 + i * 28], [356, 182 + i * 28]], 8, "rgba(110,80,44,0.65)");
      for (let i = 0; i < 8; i++) p.stroke([[58 + i * 40, 150], [70 + i * 36, 282]], 7, "rgba(140,106,60,0.55)");
    });
    p.ell(190, 150, 162, 20, "#c9a86a", 7);
  }, x, y, z, w: s, h: s * 0.79 });
};
/** karung beras terbuka + gayung */
const riceSackFx = (out: Stage, x: number, y: number, z: number, s = 0.72) => {
  out.fx.push({ key: "ricesack30", cw: 320, ch: 360, draw: (p) => {
    p.poly([[62, 108], [258, 108], [282, 332], [38, 332]], "#c9b18a", 8);
    p.ell(160, 108, 100, 30, "#8a6a44", 7);
    p.ell(160, 104, 84, 22, "#f4efe2", 5);
    for (let i = 0; i < 16; i++) p.ell(96 + (i * 29) % 128, 94 + (i * 11) % 20, 7, 4, "#e2d8c2", 0, 0, 360, (i % 5 - 2) * 24);
    p.poly([[62, 108], [104, 108], [92, 332], [38, 332]], "rgba(255,246,200,0.28)", 0);
    p.stroke([[52, 208], [268, 208]], 7, "rgba(140,110,70,0.6)");
    p.ell(160, 258, 36, 27, "#7a9a62", 5);
  }, x, y, z, w: s, h: s * 1.13 });
};
const scoopFx = (out: Stage, x: number, y: number, z: number, rot = -0.5, s = 0.4) => {
  out.fx.push({ key: "scoop30", cw: 260, ch: 170, draw: (p) => {
    p.stroke([[150, 96], [238, 40]], 17, "#8a6a44");
    p.ell(96, 104, 78, 44, "#c9ccd2", 7);
    p.ell(96, 96, 62, 30, "#f4efe2", 5);
    for (let i = 0; i < 10; i++) p.ell(58 + (i * 17) % 76, 84 + (i * 7) % 20, 6, 3, "#e2d8c2", 0, 0, 360, (i % 5 - 2) * 24);
  }, x, y, z, w: s, h: s * 0.65, rot });
};
/** kantong belanja terisi k */
const bagFx = (out: Stage, x: number, y: number, z: number, fillK = 1, s = 0.56, rot = 0) => {
  const fk = q(fillK, 10);
  out.fx.push({ key: `bag30_${fk}`, cw: 300, ch: 360, draw: (p) => {
    p.arc(150, 108, 62, 62, 180, 360, 13, "#8c3b4a");
    if (fk > 0.4) { p.poly([[92, 66], [150, 66], [150, 128], [92, 128]], "#3f7a6e", 6); p.poly([[158, 84], [212, 84], [212, 128], [158, 128]], "#d9a441", 6); }
    const body: [number, number][] = [[56, 118], [244, 118], [262, 330], [38, 330]];
    p.poly(body, "#c25a7a", 8);
    p.clip(body, () => {
      for (let i = 0; i < 5; i++) p.stroke([[48 + i * 52, 118], [58 + i * 48, 330]], 9, "rgba(140,52,84,0.5)");
      p.poly([[56, 118], [104, 118], [92, 330], [38, 330]], "rgba(255,240,246,0.3)", 0);
    });
    p.ell(150, 232, 42, 42, "#f7e8ee", 6);
    p.ell(150, 232, 22, 22, "#c2453a", 4);
  }, x, y, z, w: s, h: s * 1.2, rot });
};
const ketupatFx = (out: Stage, x: number, y: number, z: number, s = 0.4, sway = 0) => {
  out.fx.push({ key: "ketupat30", cw: 200, ch: 300, draw: (p) => {
    p.stroke([[100, 6], [100, 62]], 7, "#7a9a52");
    p.poly([[100, 58], [168, 140], [100, 238], [32, 140]], "#7a9a52", 7);
    p.clip([[100, 58], [168, 140], [100, 238], [32, 140]], () => {
      for (let i = -3; i < 5; i++) {
        p.stroke([[20 + i * 34, 52], [90 + i * 34, 244]], 9, "rgba(74,110,56,0.75)");
        p.stroke([[180 - i * 34, 52], [110 - i * 34, 244]], 9, "rgba(160,190,110,0.7)");
      }
    });
    p.stroke([[88, 238], [76, 288]], 8, "#7a9a52");
    p.stroke([[112, 238], [126, 288]], 8, "#8cab5e");
  }, x, y, z, w: s, h: s * 1.5, rot: sway });
};
const tentFx = (out: Stage, x: number, y: number, z: number, s = 2.4, col = "#7a94a8") => {
  out.fx.push({ key: "tent30_" + col, cw: 560, ch: 380, draw: (p) => {
    p.poly([[280, 36], [536, 344], [24, 344]], col, 9);
    p.poly([[280, 36], [536, 344], [280, 344]], "rgba(30,44,58,0.28)", 0);
    p.poly([[280, 168], [362, 344], [198, 344]], "#2e3a44", 7);
    p.poly([[280, 168], [362, 344], [280, 344]], "#46545e", 0);
    p.stroke([[280, 36], [280, 168]], 8, "rgba(30,44,58,0.6)");
    for (const [gx, gy] of [[70, 344], [490, 344]] as const) p.stroke([[gx, gy], [gx + (gx < 280 ? -44 : 44), gy + 26]], 6, "#5a4a3a");
  }, x, y, z, w: s, h: s * 0.68 });
};
const bundleFx = (out: Stage, x: number, y: number, z: number, s = 0.62, rot = 0) => {
  out.fx.push({ key: "bundle30", cw: 300, ch: 300, draw: (p) => {
    p.poly([[52, 96], [248, 96], [268, 262], [32, 262]], "#8c6a8a", 8);
    p.clip([[52, 96], [248, 96], [268, 262], [32, 262]], () => {
      for (let i = 0; i < 5; i++) p.stroke([[44 + i * 52, 96], [54 + i * 50, 262]], 10, "rgba(96,64,100,0.55)");
      for (let i = 0; i < 3; i++) p.stroke([[36, 142 + i * 44], [264, 142 + i * 44]], 9, "rgba(220,196,220,0.4)");
    });
    p.poly([[112, 96], [188, 96], [176, 52], [124, 52]], "#a884a8", 7);
    p.stroke([[52, 150], [248, 150]], 11, "#6e4f6e");
  }, x, y, z, w: s, h: s, rot });
};
const coinStackFx = (out: Stage, x: number, y: number, z: number, n: number, s = 0.34) => {
  const nn = Math.max(0, Math.min(12, Math.round(n)));
  out.fx.push({ key: `stack30_${nn}`, cw: 180, ch: 300, draw: (p) => {
    for (let i = 0; i < nn; i++) {
      const yy = 278 - i * 21;
      p.ell(90, yy, 62, 17, i % 2 ? "#e8c45a" : "#d9b04a", 6);
      p.ell(90, yy - 4, 44, 10, "#f2d47a", 0);
    }
  }, x, y, z, w: s, h: s * 1.67 });
};
const priceTagFx = (out: Stage, x: number, y: number, z: number, s = 0.34, rot = 0.16) => {
  out.fx.push({ key: "tag30", cw: 200, ch: 260, draw: (p) => {
    p.stroke([[100, 8], [100, 52]], 7, "#8a6a44");
    p.poly([[36, 52], [164, 52], [164, 240], [36, 240]], "#f7f2e2", 8);
    p.ell(100, 76, 11, 11, "#c2453a", 5);
    p.ell(100, 152, 36, 36, "#e8c45a", 6);
    p.ell(100, 152, 19, 19, "#f2d47a", 4);
    p.stroke([[58, 216], [142, 216]], 8, "rgba(90,110,140,0.6)");
  }, x, y, z, w: s, h: s * 1.3, rot });
};
const moonFx = (out: Stage, x: number, y: number, z: number, s = 0.9) => {
  out.fx.push({ key: "moon30", cw: 240, ch: 240, draw: (p) => {
    p.ell(120, 120, 86, 86, "#f2e8c8", 0);
    p.ell(162, 96, 74, 74, "rgba(26,42,76,0.92)", 0);
    for (const [sx, sy] of [[36, 44], [58, 196], [206, 188], [196, 36]] as const)
      p.poly([[sx, sy - 13], [sx + 4, sy - 4], [sx + 13, sy], [sx + 4, sy + 4], [sx, sy + 13], [sx - 4, sy + 4], [sx - 13, sy], [sx - 4, sy - 4]], "#ffeeb8", 0);
  }, x, y, z, w: s, h: s, soft: true });
};
const lampGlowFx = (out: Stage, x: number, y: number, z: number, s = 2.6) => {
  out.fx.push({ key: "glow30", cw: 300, ch: 300, draw: (p) => {
    for (const [r, a] of [[120, 0.018], [86, 0.026], [54, 0.04], [30, 0.07]] as const)
      p.ell(150, 150, r, r, `rgba(255,214,140,${a})`, 0);
  }, x, y, z, w: s, h: s, soft: true });
};
const hoeFx = (out: Stage, x: number, y: number, z: number, k: number, flip = false) => {
  const kk = q(k, 20);
  out.fx.push({ key: `hoe30_${kk}_${flip ? 1 : 0}`, cw: 360, ch: 560, draw: (p) => {
    const F = (px: number) => (flip ? 360 - px : px);
    const ang = -0.95 + kk * 1.35, hx = 150, hy = 90;
    const tx = hx + Math.sin(ang) * 390, ty = hy + Math.cos(ang) * 390;
    p.stroke([[F(hx - Math.sin(ang) * 55), hy - Math.cos(ang) * 55], [F(tx), ty]], 22, "#8a6a44");
    p.poly([[F(tx - 72), ty - 18], [F(tx + 58), ty + 26], [F(tx + 30), ty + 78], [F(tx - 88), ty + 34]], "#6e7278", 9);
    p.poly([[F(tx - 72), ty - 18], [F(tx + 58), ty + 26], [F(tx + 44), ty + 48], [F(tx - 80), ty + 8]], "#9aa0a8", 0);
  }, x, y, z, w: 0.78, h: 1.22 });
};
const hayFx = (out: Stage, x: number, y: number, z: number, s = 0.62, rot = 0) => {
  out.fx.push({ key: "hay30", cw: 320, ch: 260, draw: (p) => {
    for (let i = 0; i < 22; i++) {
      const a = -0.9 + (i / 21) * 1.8;
      p.stroke([[160, 238], [160 + Math.sin(a) * 118, 238 - Math.cos(a) * 196]], 9, i % 3 ? "#a8b86a" : "#c9c47a");
    }
    p.stroke([[118, 206], [202, 206]], 15, "#8a6a44");
  }, x, y, z, w: s, h: s * 0.81, rot });
};
const broomFx = (out: Stage, x: number, y: number, z: number, rot = 0.3, s = 0.95) => {
  out.fx.push({ key: "broom30", cw: 220, ch: 520, draw: (p) => {
    p.stroke([[110, 14], [110, 330]], 15, "#8a6a44");
    for (let i = 0; i < 13; i++) {
      const dx = -72 + i * 12;
      p.stroke([[110, 330], [110 + dx, 502]], 9, i % 2 ? "#c9b06a" : "#a8895e");
    }
    p.poly([[76, 318], [144, 318], [152, 366], [68, 366]], "#8c3b4a", 6);
  }, x, y, z, w: s * 0.42, h: s, rot });
};
const sprayerFx = (out: Stage, x: number, y: number, z: number, s = 0.62) => {
  out.fx.push({ key: "spray30", cw: 300, ch: 380, draw: (p) => {
    p.poly([[86, 96], [214, 96], [228, 348], [72, 348]], "#d9a441", 8);
    p.poly([[86, 96], [126, 96], [116, 348], [72, 348]], "rgba(255,246,200,0.4)", 0);
    p.ell(150, 84, 40, 18, "#37404d", 6);
    p.stroke([[196, 120], [258, 210]], 13, "#37404d");
    p.stroke([[258, 210], [282, 300]], 10, "#6e7278");
    p.ell(150, 226, 42, 42, "#f7f2e2", 6);
    p.ell(138, 218, 16, 10, "#5a8c52", 4, 0, 360, -28);
    p.ell(164, 236, 16, 10, "#7a9a62", 4, 0, 360, 24);
  }, x, y, z, w: s, h: s * 1.27 });
};
const fertSackFx = (out: Stage, x: number, y: number, z: number, s = 0.72) => {
  out.fx.push({ key: "fert30", cw: 320, ch: 380, draw: (p) => {
    p.poly([[58, 62], [262, 62], [282, 348], [38, 348]], "#e8e2d2", 8);
    p.poly([[58, 62], [262, 62], [266, 118], [54, 118]], "#3f7a6e", 6);
    p.ell(160, 224, 62, 62, "#3f7a6e", 6);
    p.ell(138, 210, 26, 16, "#a8c49a", 4, 0, 360, -28);
    p.ell(184, 240, 26, 16, "#7a9a62", 4, 0, 360, 24);
    p.stroke([[96, 316], [224, 316]], 9, "rgba(90,110,140,0.55)");
  }, x, y, z, w: s, h: s * 1.19 });
};
/** sapi samping: kepala turun makan headK, ekor kibas tailPh, flip arah */
const cowFx = (out: Stage, x: number, y: number, z: number, headK: number, tailPh: number, flip = false, s = 2.05) => {
  const hk = q(headK, 12), tp = q(tailPh % 1, 8);
  out.fx.push({ key: `cow30_${hk}_${tp}_${flip ? 1 : 0}`, cw: 720, ch: 520, draw: (p) => {
    const F = (px: number) => (flip ? 720 - px : px);
    const poly = (pts: [number, number][], fill: string, ol = 8) =>
      p.poly(pts.map(([px, py]) => [F(px), py] as [number, number]), fill, ol);
    const ell = (cx: number, cy: number, rx: number, ry: number, fill: string, ol = 7) => p.ell(F(cx), cy, rx, ry, fill, ol);
    const stroke = (pts: [number, number][], w: number, col: string) =>
      p.stroke(pts.map(([px, py]) => [F(px), py] as [number, number]), w, col);
    // ekor kibas
    const sway = Math.sin(tp * Math.PI * 2) * 34;
    stroke([[118, 168], [84 + sway * 0.4, 300], [92 + sway, 418]], 15, "#e8ddc8");
    ell(94 + sway, 438, 20, 34, "#5a4632");
    // kaki jauh
    for (const lx of [196, 520]) { poly([[lx, 330], [lx + 42, 330], [lx + 38, 492], [lx + 2, 492]], "#d8c8ae"); poly([[lx, 478], [lx + 42, 478], [lx + 44, 506], [lx - 2, 506]], "#5a4632", 5); }
    // badan
    poly([[116, 176], [190, 128], [520, 118], [592, 168], [588, 316], [520, 366], [210, 372], [128, 322]], "#f0e6d2", 9);
    ell(268, 218, 86, 58, "#a8744e", 0);
    ell(452, 282, 72, 48, "#b98a5e", 0);
    ell(168, 292, 46, 38, "#a8744e", 0);
    ell(520, 196, 44, 36, "#c9a06e", 0);
    // ambing
    ell(478, 378, 52, 34, "#e8b8a8");
    // kaki dekat
    for (const lx of [238, 548]) { poly([[lx, 344], [lx + 46, 344], [lx + 42, 494], [lx + 2, 494]], "#f0e6d2"); poly([[lx, 480], [lx + 46, 480], [lx + 48, 508], [lx - 2, 508]], "#5a4632", 5); }
    // leher + kepala turun makan
    const hx = 612 + hk * 34, hy = 196 + hk * 168;
    poly([[548, 150], [618, 168 + hk * 90], [646, 258 + hk * 120], [566, 330], [540, 240]], "#f0e6d2");
    ell(hx - 44, hy - 62, 30, 17, "#e8b8a8"); // telinga
    poly([[hx - 58, hy - 88], [hx - 20, hy - 122], [hx + 2, hy - 82]], "#d8c8ae", 6); // tanduk
    ell(hx, hy, 62, 74, "#f0e6d2", 9);
    ell(hx + 16, hy + 52, 46, 34, "#e8b8a8", 7); // moncong
    ell(hx + 2, hy + 50, 9, 12, "#8c5a52", 0);
    ell(hx + 32, hy + 50, 9, 12, "#8c5a52", 0);
    ell(hx - 18, hy - 22, 10, 13, "#2b2118", 0); // mata
    ell(hx - 21, hy - 27, 4, 5, "#ffffff", 0);
    ell(hx - 34, hy - 58, 34, 26, "#a8744e", 0); // bercak dahi
  }, x, y, z, w: s, h: s * 0.72 });
};
/** tikar piknik + makanan (perspektif datar) */
const picnicFx = (out: Stage, x: number, y: number, z: number, s = 3.4) => {
  out.fx.push({ key: "picnic30", cw: 720, ch: 340, draw: (p) => {
    const mat: [number, number][] = [[70, 300], [650, 300], [560, 92], [160, 92]];
    p.poly(mat, "#c2453a", 8);
    p.clip(mat, () => {
      for (let i = 0; i < 9; i++) p.stroke([[60 + i * 74, 306], [150 + i * 52, 86]], 15, "rgba(247,242,226,0.75)");
      for (let i = 0; i < 4; i++) p.stroke([[56, 118 + i * 52], [664, 118 + i * 52]], 13, "rgba(247,242,226,0.6)");
    });
    // piring nasi + lauk
    for (const [px, py, pr] of [[238, 218, 58], [402, 196, 64], [522, 238, 50]] as const) {
      p.ell(px, py, pr, pr * 0.42, "#f7f2e2", 6);
      p.ell(px - pr * 0.25, py - 8, pr * 0.42, pr * 0.3, "#ffffff", 4);
      p.ell(px + pr * 0.38, py + 2, pr * 0.3, pr * 0.2, "#b5653f", 4);
      p.ell(px + pr * 0.1, py + pr * 0.22, pr * 0.34, pr * 0.16, "#7a9a52", 3);
    }
    // termos + gelas + buah
    p.poly([[316, 108], [364, 108], [368, 196], [312, 196]], "#5a8fc2", 7);
    p.ell(340, 108, 26, 10, "#37404d", 5);
    for (const gx of [452, 492]) { p.poly([[gx, 138], [gx + 30, 138], [gx + 26, 178], [gx + 4, 178]], "#f2e3c2", 5); p.ell(gx + 15, 140, 15, 6, "#8a5f3a", 3); }
    for (const [fx, fy] of [[168, 168], [196, 182], [182, 148]] as const) { p.ell(fx, fy, 19, 19, "#e08a3a", 5); p.ell(fx - 6, fy - 7, 6, 6, "rgba(255,255,255,0.8)", 0); }
    // keranjang bekal
    p.poly([[560, 150], [656, 150], [642, 232], [574, 232]], "#a8845a", 7);
    p.arc(608, 150, 44, 36, 180, 360, 10, "#8a6a44");
  }, x, y, z, w: s, h: s * 0.47 });
};
const ballFx = (out: Stage, x: number, y: number, z: number, s = 0.42) => {
  out.fx.push({ key: "ball30", cw: 180, ch: 180, draw: (p) => {
    p.ell(90, 90, 80, 80, "#f7f2e2", 8);
    p.ell(90, 90, 30, 30, "#37404d", 6);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.5;
      p.ell(90 + Math.cos(a) * 58, 90 + Math.sin(a) * 58, 20, 20, "#37404d", 5);
    }
  }, x, y, z, w: s, h: s });
};
/** set counter tetap: timbangan kiri, stoples tengah-kanan, buku kanan.
 *  Parameter animasi per beat; posisi TIDAK berubah antar beat. */
const counterSet = (out: Stage, o: { needle?: number; rice?: number; jarFill?: number; lid?: boolean; bookLines?: number; bookTicks?: number } = {}) => {
  scaleFx(out, -1.32, 1.33, 1.02, o.needle ?? 0.12, o.rice ?? 0);
  jarFx(out, 0.8, 1.22, 1.05, o.jarFill ?? 0.55, o.lid ?? false);
  bookFx(out, 1.82, 1.1, 1.12, o.bookLines ?? 0.55, o.bookTicks ?? 0, 0.68);
};
const wallDecor = (out: Stage, clockAng = 2.2, calPage = 0) => {
  clockFx(out, 2.72, 3.22, -1.42, clockAng, 0.54);
  calendarFx(out, -2.78, 3.14, -1.42, calPage, 0.5);
};

/** staging per beat; peta 1:1 baris naskah -> adegan. */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const f = Math.round(t * FPS);
  const { u } = beatLocal(f);
  const sway = Math.sin(t * 1.7) * 1.3;

  if (id === 1) {
    // HOOK: warung buka, jam berputar cepat (24 jam), kursi penjaga KOSONG,
    // pembeli masuk menengok ke belakang counter yang kosong, heran.
    counterSet(out, { jarFill: 0.55 });
    wallDecor(out, u * Math.PI * 4);
    const enter = ramp(u, 0.05, 0.45);
    bapak(out, cam, 0, -2.9 + enter * 2.1, 3.4 - enter * 1.35, {
      mode: enter < 0.95 ? "stroll" : "stand", phase: (t * 1.8) % 1,
      expr: enter > 0.7 ? "shock" : "neutral", prop: enter > 0.75 ? "kepala" : null,
      facing: 1, look: 1, tilt: 3, headTilt: enter > 0.7 ? -6 : 0, blink: lidAt(t, 80),
    }, 0.97);
    sparkle(out, 0.45, 1.45, 0.4, 0.4, t * 1.1); // kursi kosong disorot kilau
  } else if (id === 2) {
    // Pembeli ambil barang DARI rak sendiri (melewati counter kosong),
    // masukkan tas, lalu pergi begitu saja. Tidak ada penjaga.
    counterSet(out, { jarFill: 0.55 });
    wallDecor(out);
    const take = ramp(u, 0.15, 0.42), leave = ramp(u, 0.66, 0.32);
    const bx = -1.05 + leave * 2.15, bz = 2.05 + leave * 1.35;
    ibu(out, cam, 0, bx, bz, {
      mode: leave > 0.04 && leave < 0.96 ? "stroll" : "stand", phase: (t * 1.85) % 1,
      expr: "neutral", prop: take < 0.9 ? "ulur" : "pegang",
      facing: 1, look: take < 0.6 ? 1 : 0, tilt: 4, blink: lidAt(t, 60),
    }, 0.96);
    const ix = -0.45 + take * 0.05 + leave * 2.15, iy = 1.42 - take * 0.26 + Math.sin(take * Math.PI) * 0.18;
    const iz = -0.95 + take * 2.75 + leave * 1.35;
    if (take < 0.94) item(out, "minyak", ix, iy, iz, 0.42, -take * 0.1);
    bagFx(out, bx - 0.55, 0.62, bz + 0.3, take > 0.88 ? 1 : 0.3, 0.54);
  } else if (id === 3) {
    // Belasan tahun tidak merugi: halaman kalender berganti berkali-kali,
    // Bu Supriati mengecek buku + stoples penuh, tersenyum lega.
    counterSet(out, { jarFill: 0.92, bookLines: 1, bookTicks: 4 });
    const page = (u * 3) % 1;
    wallDecor(out, 2.2 + u * 2.4, page);
    supriati(out, cam, 0.15, 0.05, { mode: "stand", expr: "relief", prop: "clipboard",
      facing: 1, look: 1, tilt: 3.5, headTilt: 4, blink: lidAt(t, 51) }, 0.96, false, 0.32);
    sparkle(out, 0.82, 1.72, 1.15, 0.42, t * 1.2);
    sparkle(out, -3.1, 2.9, -1.2, 0.36, t * 1.2 + 0.4);
  } else if (id === 4) {
    // Aerial Dukuh Mbangan lereng Merapi: kampung, warung, warga beraktivitas.
    const k = ramp(u, 0, 0.92);
    ibu(out, cam, 1, -2.6 + k * 2.2, 5.2 - k * 2.6, { mode: "stroll", phase: (t * 1.8) % 1,
      expr: "neutral", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 61) }, 0.92);
    bagFx(out, -3.12 + k * 2.2, 0.6, 5.5 - k * 2.6, 1, 0.52);
    bapak(out, cam, 1, 3.2 - k * 1.6, 1.8 + k * 1.8, { mode: "stroll", phase: (t * 1.7 + 0.4) % 1,
      expr: "neutral", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 81) }, 0.94, true);
    ibu(out, cam, 3, -5.6, 3.2, { mode: "stand", expr: "neutral", prop: "jangkau",
      facing: 1, look: 1, tilt: 7, headTilt: 5, blink: lidAt(t, 63) }, 0.9);
    anak(out, cam, 1.9, 6.4 - k * 1.4, { mode: "stroll", phase: (t * 2.1) % 1, expr: "grin",
      facing: -1, look: -1, tilt: -3, blink: lidAt(t, 54) }, 0.76, true);
    ballFx(out, 1.35, 0.24 + Math.abs(Math.sin(t * 3.2)) * 0.34, 6.7 - k * 1.4, 0.4);
  } else if (id === 5) {
    // 2010 sesudah pengungsian erupsi: tenda pengungsian dibongkar/ditinggal,
    // warga pulang membawa buntelan menuju rumah + warung.
    tentFx(out, -3.55, 0.95, 2.55, 2.75, "#7a94a8");
    tentFx(out, 3.55, 0.82, 1.75, 2.3, "#a8a06a");
    const walk = ramp(u, 0.05, 0.9);
    supriati(out, cam, -3.4 + walk * 3.1, 4.6 - walk * 2.4, { mode: "stroll", phase: (t * 1.75) % 1,
      expr: "relief", prop: "pegang", facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 51) }, 0.95);
    bundleFx(out, -3.32 + walk * 3.1, 0.92, 4.85 - walk * 2.4, 0.6);
    sarjiman(out, cam, -4.7 + walk * 3.4, 5.6 - walk * 2.7, { mode: "stroll", phase: (t * 1.7 + 0.5) % 1,
      expr: "neutral", prop: "pegang", facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 52) }, 0.97);
    bundleFx(out, -4.62 + walk * 3.4, 0.95, 5.85 - walk * 2.7, 0.64);
    ibu(out, cam, 4, 3.9 - walk * 2.6, 4.9 - walk * 2.2, { mode: "stroll", phase: (t * 1.8 + 0.25) % 1,
      expr: "neutral", facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 64) }, 0.93, true);
    bagFx(out, 4.42 - walk * 2.6, 0.6, 5.15 - walk * 2.2, 1, 0.52);
    anak(out, cam, -2.2 + walk * 2.7, 6.1 - walk * 2.5, { mode: "stroll", phase: (t * 2.0) % 1,
      expr: "grin", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 54) }, 0.76);
  } else if (id === 6) {
    // Modal awal sisa kas: Bu Supriati menghitung lembaran uang di meja,
    // tumpukan kecil, dua ibu memperhatikan.
    counterSet(out, { jarFill: 0.15, bookLines: 0.2 });
    wallDecor(out);
    const count = ramp(u, 0.15, 0.7);
    supriati(out, cam, -0.95, 2.0, { mode: "stand", expr: "stern", prop: "jangkau",
      facing: 1, look: 1, tilt: 7, headTilt: 7, blink: lidAt(t, 51) }, 0.97);
    // lembaran dihitung satu-satu: berpindah dari tumpukan kiri ke kanan
    for (let i = 0; i < 5; i++) {
      const moved = count * 5 > i + 0.5;
      const slide = Math.max(0, Math.min(1, count * 5 - i));
      noteFx(out, -0.15 + slide * 0.85, 1.04 + i * 0.014, 1.42, 0.44, (i % 3 - 1) * 0.07, i % 2 ? "#a8845a" : "#7a9a62");
      void moved;
    }
    tinFx(out, -1.55, 1.16, 1.25, 0.15, 0.4);
    ibu(out, cam, 0, 1.35, 2.25, { mode: "stand", expr: "neutral", facing: -1, look: -1,
      tilt: -3.5, headTilt: 5, blink: lidAt(t, 60) }, 0.94, true);
    ibu(out, cam, 2, -1.95, 2.5, { mode: "stand", expr: "neutral", facing: 1, look: 1,
      tilt: 3 + sway * 0.5, headTilt: 4, blink: lidAt(t, 62) }, 0.93);
  } else if (id === 7) {
    // Iuran lima ribu: ibu-ibu bergantian memasukkan uang ke kaleng,
    // kaleng makin penuh. Posisi menyebar, bukan barisan.
    counterSet(out, { jarFill: 0.3, bookLines: 0.4 });
    wallDecor(out);
    tinFx(out, -0.72, 1.18, 1.12, 0.2 + ramp(u, 0.1, 0.8) * 0.75, 0.48);
    const givers: [number, number, number, boolean][] = [
      [0, -0.95, 2.05, false], [1, 1.3, 2.2, true], [3, -2.15, 2.7, false], [4, 2.45, 2.75, true],
    ];
    givers.forEach(([v, gx, gz, mir], i) => {
      const turn = ramp(u, 0.08 + i * 0.2, 0.18);
      const active = turn > 0.02 && turn < 0.98;
      ibu(out, cam, v, gx, gz, { mode: "stand", expr: active ? "grin" : "neutral",
        prop: active || turn >= 0.98 ? "ulur" : "pegang",
        facing: mir ? -1 : 1, look: mir ? -1 : 1, tilt: (mir ? -3.5 : 3.5), headTilt: 3,
        blink: lidAt(t, 60 + v) }, 0.94, mir);
      if (active) noteFx(out, gx + (mir ? -0.62 : 0.62) + (-0.72 - (gx + (mir ? -0.62 : 0.62))) * turn,
        1.32 + Math.sin(turn * Math.PI) * 0.16 - turn * 0.02, 1.35, 0.34, (mir ? 1 : -1) * 0.2, "#a8845a");
      else if (turn <= 0.02) noteFx(out, gx + (mir ? -0.1 : 0.1), 0.98, gz + 0.3, 0.34, 0.1, "#a8845a");
    });
    supriati(out, cam, 1.05, 0.05, { mode: "stand", expr: "grin", prop: "clipboard",
      facing: -1, look: -1, tilt: -3.5, headTilt: 4, blink: lidAt(t, 51) }, 0.96, true, 0.32);
  } else if (id === 8) {
    // Uang dibelikan gula, teh, minyak: tiga barang ditaruh berurutan
    // dari peti ke counter/rak oleh Bu Supriati.
    counterSet(out, { jarFill: 0.35, bookLines: 0.4 });
    wallDecor(out);
    crateFx(out, -2.15, 0.42, 2.35, u < 0.75, 0.82);
    supriati(out, cam, -0.72, 2.0, { mode: "stand", expr: "grin", prop: "ulur",
      facing: 1, look: 1, tilt: 4.5, headTilt: 3, blink: lidAt(t, 51) }, 0.97);
    const kinds: ItemKind[] = ["gula", "teh", "minyak"];
    kinds.forEach((kind, i) => {
      const move = ramp(u, 0.1 + i * 0.27, 0.24);
      const x = -2.15 + move * (2.35 + i * 0.62);
      const y = 0.98 + Math.sin(move * Math.PI) * 0.42 + move * 0.18;
      const z = 2.2 - move * 1.05;
      item(out, kind, x, y, z, 0.44, Math.sin(move * Math.PI) * 0.1);
    });
    ibu(out, cam, 5, 2.5, 2.4, { mode: "stand", expr: "grin", prop: "pegang",
      facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 65) }, 0.93, true);
    bagFx(out, 2.42, 0.62, 2.68, 0.3, 0.52);
  } else if (id === 9) {
    // Ibu-ibu petani: mencangkul, memikul keranjang, menanam — sibuk di
    // ladang, tidak bisa menjaga warung (kursi kosong bukan di sini).
    const dig1 = Math.sin(t * 2.6) * 0.5 + 0.5, dig2 = Math.sin(t * 2.3 + 2) * 0.5 + 0.5;
    ibu(out, cam, 5, -1.15, 4.55, { mode: "stand", expr: "stern", prop: ["cangkul", q(0.18 + dig1 * 0.8, 40)],
      facing: 1, look: 1, tilt: 5 + dig1 * 7, headTilt: 5, blink: lidAt(t, 65) }, 1.04);
    hoeFx(out, -0.48, 0.78, 5.05, dig1);
    hoeFx(out, 1.55, 0.72, 3.85, dig2, true);
    if (dig1 > 0.82) for (let i = 0; i < 6; i++) {
      const fall = (t * 2.4 + i / 6) % 1;
      out.fx.push({ key: "clod30", cw: 44, ch: 44, draw: (p) => p.ell(22, 22, 13, 10, "#6e5136", 3),
        x: -0.42 + Math.sin(i * 9.1) * 0.22, y: 0.16 + Math.sin(fall * Math.PI) * 0.34, z: 4.95, w: 0.09, h: 0.08, soft: true });
    }
    ibu(out, cam, 1, 2.15, 3.35, { mode: "stand", expr: "stern", prop: ["cangkul", q(0.18 + dig2 * 0.8, 40)],
      facing: -1, look: -1, tilt: -5 - dig2 * 6, headTilt: 5, blink: lidAt(t, 61) }, 0.94, true);
    const carry = ramp(u, 0, 0.95);
    supriati(out, cam, -4.6 + carry * 3.4, 5.4 - carry * 1.2, { mode: "stroll", phase: (t * 1.7) % 1,
      expr: "stern", prop: "pegang", facing: 1, look: 1, tilt: 4.5, blink: lidAt(t, 51) }, 0.95);
    crateFx(out, -4.55 + carry * 3.4, 0.92, 5.68 - carry * 1.2, true, 0.7);
    ibu(out, cam, 3, 3.6, 3.1, { mode: "stand", expr: "neutral", prop: "jangkau",
      facing: -1, look: -1, tilt: -9, headTilt: 6, blink: lidAt(t, 63) }, 0.93, true);
    sparkle(out, 4.6, 3.1, -1.5, 0.8, t * 0.7); // matahari terik
  } else if (id === 10) {
    // Tanpa penjaga bermodal percaya: Bu Supriati pergi ke ladang,
    // pembeli tetap belanja sendiri di depan counter, hati kepercayaan.
    counterSet(out, { jarFill: 0.5 });
    wallDecor(out);
    const go = ramp(u, 0.05, 0.85);
    supriati(out, cam, 1.75 + go * 2.15, 2.6 + go * 1.7, { mode: "stroll", phase: (t * 1.75) % 1,
      expr: "relief", prop: "jangkau", facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 51) }, 0.95);
    broomFx(out, 2.27 + go * 2.15, 0.62, 2.85 + go * 1.7, 0.34, 0.9);
    const take = ramp(u, 0.3, 0.42);
    bapak(out, cam, 2, -1.25, 2.05, { mode: "stand", expr: "neutral", prop: "ulur",
      facing: 1, look: 1, tilt: 4, blink: lidAt(t, 82) }, 0.97);
    item(out, "teh", -0.62, 1.44 - take * 0.26 + Math.sin(take * Math.PI) * 0.16, -0.9 + take * 2.7, 0.42);
    heart(out, 0.3, 2.3 + Math.sin(t * 2.2) * 0.05, 0.9, 0.44, t * 0.9);
  } else if (id === 11) {
    // Timbang beras sendiri: gayung menuang beras ke nampan, jarum
    // bergerak lalu stabil, uang masuk stoples.
    const pour = ramp(u, 0.08, 0.42), pay = ramp(u, 0.62, 0.3);
    const needle = pour < 1 ? 0.1 + pour * 0.62 + Math.sin(t * 9) * 0.05 * pour * (1 - pour) * 4 : 0.72;
    counterSet(out, { needle, rice: pour, jarFill: 0.5 + pay * 0.12, lid: pay > 0.05 && pay < 0.95, bookLines: 0.55 });
    wallDecor(out);
    riceSackFx(out, -2.75, 0.62, 1.95, 0.78);
    bapak(out, cam, 0, -0.55, 2.05, { mode: "stand", expr: "stern",
      prop: pay > 0.05 ? "ulur" : "jangkau", facing: pay > 0.05 ? 1 : -1, look: pay > 0.05 ? 1 : -1,
      tilt: pay > 0.05 ? 3.5 : -6, headTilt: 6, blink: lidAt(t, 80) }, 0.97, pay <= 0.05);
    if (pour < 0.98) {
      const sx = -2.35 + pour * 0.72, sy = 1.32 + Math.sin(pour * Math.PI) * 0.3;
      scoopFx(out, sx, sy, 1.7, -0.25 - pour * 0.85, 0.42);
      if (pour > 0.45) for (let i = 0; i < 7; i++) {
        const fall = (t * 1.8 + i / 7) % 1;
        out.fx.push({ key: "grain30", cw: 40, ch: 40, draw: (p) => p.ell(20, 20, 9, 6, "#f4efe2", 2),
          x: -1.35 + Math.sin(i * 7.3) * 0.09, y: 1.86 - fall * 0.3, z: 1.28, w: 0.05, h: 0.04, soft: true });
      }
    }
    bagFx(out, -1.75, 0.55, 2.45, pour, 0.48);
    if (pay > 0.03 && pay < 0.97)
      noteFx(out, 0.02 + pay * 0.76, 1.5 + Math.sin(pay * Math.PI) * 0.26, 1.62, 0.4, -0.25 + pay * 0.5, "#7a9a62");
  } else if (id === 12) {
    // Kembalian diambil sendiri dari stoples, dihitung di telapak,
    // tidak ada yang mengawasi (belakang counter kosong).
    const grab = ramp(u, 0.12, 0.4), count = ramp(u, 0.58, 0.35);
    counterSet(out, { jarFill: 0.72 - grab * 0.14, lid: grab > 0.05 && grab < 0.9, bookLines: 0.55 });
    wallDecor(out);
    ibu(out, cam, 2, 0.32, 2.05, { mode: "stand", expr: count > 0.4 ? "grin" : "neutral",
      prop: "ulur", facing: 1, look: 1, tilt: 4, headTilt: 6, blink: lidAt(t, 62) }, 0.95);
    // koin keluar stoples -> telapak tangan
    for (let i = 0; i < 4; i++) {
      const k = Math.max(0, Math.min(1, grab * 1.5 - i * 0.16));
      if (k <= 0.02) continue;
      coinFx(out, 0.8 - k * 0.28 + (i % 2) * 0.09, 1.52 + Math.sin(k * Math.PI) * 0.24 - k * 0.3, 1.32, 0.15, k * 1.2);
    }
    if (count > 0.05) sparkle(out, 0.62, 1.42, 1.45, 0.34, t * 1.3);
    bagFx(out, -0.35, 0.58, 2.45, 1, 0.5);
  } else if (id === 13) {
    // Belum bisa bayar: warga mencatat utang sendiri di buku,
    // garis tulisan muncul, barang tetap dibawa.
    const write = ramp(u, 0.18, 0.62);
    counterSet(out, { jarFill: 0.5, bookLines: 0.35 + write * 0.4 });
    wallDecor(out);
    bapak(out, cam, 1, 0.95, 2.05, { mode: "stand", expr: "nervous", prop: "jangkau",
      facing: 1, look: 1, tilt: 6, headTilt: 8, blink: lidAt(t, 81) }, 0.97);
    pencilFx(out, 1.72 + Math.sin(t * 7) * 0.05 + write * 0.22, 1.3, 1.42, -0.72 + Math.sin(t * 7) * 0.08, 0.36);
    item(out, "gula", 0.62, 1.04, 1.38, 0.42);
    ibu(out, cam, 4, -1.5, 2.45, { mode: "stand", expr: "neutral", facing: 1, look: 1,
      tilt: 3 + sway * 0.5, blink: lidAt(t, 64) }, 0.93);
    bagFx(out, -2.02, 0.6, 2.7, 1, 0.52);
  }
  else if (id === 14) {
    // Malam: ibu pengelola mengecek catatan (centang muncul) lalu
    // menyentuh stok di rak satu-satu di bawah lampu.
    const check = ramp(u, 0.45, 0.5);
    counterSet(out, { jarFill: 0.78, bookLines: 0.85, bookTicks: Math.round(ramp(u, 0.1, 0.35) * 5) });
    wallDecor(out, 5.6);
    lampGlowFx(out, 0.4, 2.62, 1.15, 1.45);
    moonFx(out, -4.05, 3.05, 1.4, 0.72);
    supriati(out, cam, 0.95 - check * 1.7, 0.35 - check * 0.55, { mode: check > 0.04 && check < 0.96 ? "stroll" : "stand",
      phase: (t * 1.6) % 1, expr: "stern", prop: check > 0.1 ? "ulur" : "clipboard",
      facing: check > 0.1 ? -1 : 1, look: check > 0.1 ? -1 : 1, tilt: check > 0.1 ? -4 : 5,
      headTilt: 6, blink: lidAt(t, 51) }, 0.96, check > 0.1, 0.32);
    pencilFx(out, 1.78, 1.3, 1.42, -0.72, 0.34);
    if (check > 0.55) sparkle(out, -1.45, 1.95, -0.75, 0.36, t * 1.2);
  } else if (id === 15) {
    // 26 ibu mengelola bersama: kerja beda-beda menyebar (stok rak, hitung,
    // sapu, angkat peti, catat, layani) — bukan barisan.
    counterSet(out, { jarFill: 0.7, bookLines: 0.8, bookTicks: 3 });
    wallDecor(out);
    supriati(out, cam, 0.15, 0.05, { mode: "stand", expr: "grin", prop: "clipboard",
      facing: 1, look: 1, tilt: 3.5, headTilt: 4, blink: lidAt(t, 51) }, 0.96, false, 0.32);
    ibu(out, cam, 0, -2.2, -0.25, { mode: "stand", expr: "neutral", prop: "ulur",
      facing: -1, look: -1, tilt: -4, blink: lidAt(t, 60) }, 0.94, true, 0.32);
    item(out, "kotak", -2.82, 1.5 + Math.sin(t * 2.1) * 0.05, -0.8, 0.4);
    ibu(out, cam, 1, 2.35, -0.2, { mode: "stand", expr: "stern", prop: "jangkau",
      facing: 1, look: 1, tilt: 7, headTilt: 6, blink: lidAt(t, 61) }, 0.94, false, 0.32);
    crateFx(out, 2.95, 0.4, 0.55, true, 0.76);
    ibu(out, cam, 2, -2.75, 2.5, { mode: "stand", expr: "neutral", prop: "jangkau",
      facing: 1, look: 1, tilt: 6 + Math.sin(t * 2.4) * 2.5, headTilt: 5, blink: lidAt(t, 62) }, 0.93);
    broomFx(out, -2.22 + Math.sin(t * 2.4) * 0.16, 0.58, 2.85, 0.42 + Math.sin(t * 2.4) * 0.12, 0.95);
    const carry = (t * 0.14) % 1;
    ibu(out, cam, 3, -1.9 + carry * 3.4, 3.6, { mode: "stroll", phase: (t * 1.75) % 1,
      expr: "neutral", prop: "pegang", facing: 1, look: 1, tilt: 4, blink: lidAt(t, 63) }, 0.93);
    crateFx(out, -1.85 + carry * 3.4, 0.9, 3.88, true, 0.68);
    ibu(out, cam, 4, 2.85, 2.6, { mode: "stand", expr: "grin", prop: "pegang",
      facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 64) }, 0.93, true);
    bagFx(out, 2.78, 0.62, 2.9, 1, 0.52);
    ibu(out, cam, 5, -0.9, 2.3, { mode: "stand", expr: "neutral", prop: "ulur",
      facing: 1, look: 1, tilt: 4, headTilt: 4, blink: lidAt(t, 65) }, 0.94);
    ibu(out, cam, 1, 1.55, 2.5, { mode: "stand", expr: "grin", facing: -1, look: -1,
      tilt: -3 + sway * 0.5, blink: lidAt(t, 66) }, 0.92, true);
    ibu(out, cam, 0, -3.25, 0.9, { mode: "stand", expr: "neutral", facing: 1, look: 1,
      tilt: 3, blink: lidAt(t, 67) }, 0.9);
    ibu(out, cam, 4, 3.3, 1.0, { mode: "stand", expr: "neutral", prop: "jangkau",
      facing: -1, look: -1, tilt: -6, headTilt: 5, blink: lidAt(t, 68) }, 0.9, true);
  } else if (id === 16) {
    // Barang makin lengkap: kamera pan rak sembako -> kebutuhan tani
    // (karung pupuk, sprayer, cangkul) di sisi kanan.
    counterSet(out, { jarFill: 0.75, bookLines: 0.8 });
    wallDecor(out);
    fertSackFx(out, 2.35, 0.52, 2.35, 0.78);
    sprayerFx(out, 1.72, 0.5, 2.75, 0.64);
    riceSackFx(out, -2.55, 0.6, 2.2, 0.8);
    supriati(out, cam, -0.4, 2.15, { mode: "stand", expr: "grin", prop: "tunjuk",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 51) }, 0.96);
    bapak(out, cam, 3, 1.02, 2.5, { mode: "stand", expr: "neutral", prop: ["cangkul", 0.55],
      facing: -1, look: -1, tilt: -4, blink: lidAt(t, 83) }, 0.96, true);
    ibu(out, cam, 3, -1.95, 2.55, { mode: "stand", expr: "neutral", prop: "pegang",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 63) }, 0.93);
    bagFx(out, -2.08, 0.62, 2.82, 1, 0.54);
  } else if (id === 17) {
    // Harga lebih murah: barang sama, tumpukan koin di warung ini lebih
    // sedikit; pembeli membayar tumpukan kecil, tersenyum, satu koin kembali.
    counterSet(out, { jarFill: 0.6, bookLines: 0.6 });
    wallDecor(out);
    item(out, "minyak", -0.55, 1.22, 1.18, 0.46);
    priceTagFx(out, -0.95, 1.18, 1.38, 0.3);
    coinStackFx(out, 0.3, 1.18, 1.34, 3 + Math.round(ramp(u, 0.2, 0.4) * 2), 0.3);
    coinStackFx(out, -1.32, 1.62, 1.34, 9, 0.28); // tumpukan warung biasa (di atas timbangan sisi)
    const back = ramp(u, 0.62, 0.3);
    ibu(out, cam, 0, 0.55, 2.1, { mode: "stand", expr: back > 0.4 ? "grin" : "neutral",
      prop: "ulur", facing: -1, look: -1, tilt: -4, headTilt: 4, blink: lidAt(t, 60) }, 0.95, true);
    if (back > 0.03) coinFx(out, 0.3 + back * 0.3, 1.34 + Math.sin(back * Math.PI) * 0.18, 1.42, 0.16, back * 1.4);
    supriati(out, cam, -0.35, 0.05, { mode: "stand", expr: "grin", prop: "ulur",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 51) }, 0.96, false, 0.32);
  } else if (id === 18) {
    // Kata Pak Sarjiman milik keluarga besar: Pak bercerita di halaman,
    // warga duduk/berdiri menyebar mendengarkan, warung di belakang.
    sarjiman(out, cam, -0.7, 3.1, { mode: "stand", expr: "grin", prop: "ulur",
      facing: 1, look: 1, tilt: 3.5 + Math.sin(t * 2.0) * 1.4, blink: lidAt(t, 52) }, 0.98);
    heart(out, 0.05, 2.2 + Math.sin(t * 2.0) * 0.05, 3.0, 0.4, t * 0.9);
    ibu(out, cam, 0, 0.68, 3.9, { mode: "sit", expr: "grin", facing: -1, look: -1,
      tilt: -3, blink: lidAt(t, 60) }, 0.94, true);
    bapak(out, cam, 1, 1.78, 3.4, { mode: "stand", expr: "neutral", facing: -1, look: -1,
      tilt: -3 + sway * 0.5, blink: lidAt(t, 81) }, 0.96, true);
    ibu(out, cam, 4, -1.85, 3.8, { mode: "sit", expr: "neutral", facing: 1, look: 1,
      tilt: 3, blink: lidAt(t, 64) }, 0.93);
    anak(out, cam, 1.15, 4.9, { mode: "sit", expr: "grin", facing: -1, look: -1,
      tilt: -2.5, blink: lidAt(t, 54) }, 0.76, true);
    ibu(out, cam, 2, 2.45, 4.4, { mode: "stand", expr: "neutral", prop: "pegang",
      facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 62) }, 0.92, true);
    bagFx(out, 2.4, 0.62, 4.68, 1, 0.5);
  } else if (id === 19) {
    // Modal dari warga -> keuntungan kembali: fase 1 iuran masuk stoples,
    // fase 2 tas sembako diserahkan kembali ke keluarga warga.
    const give = ramp(u, 0.52, 0.4);
    counterSet(out, { jarFill: 0.45 + ramp(u, 0.1, 0.35) * 0.2, lid: u > 0.12 && u < 0.5, bookLines: 0.7, bookTicks: 2 });
    wallDecor(out);
    bapak(out, cam, 2, -0.15, 2.1, { mode: "stand", expr: give > 0.5 ? "grin" : "neutral",
      prop: give > 0.1 ? "pegang" : "ulur", facing: 1, look: 1, tilt: 4, headTilt: 3,
      blink: lidAt(t, 82) }, 0.97);
    if (u > 0.1 && u < 0.5) {
      const k = ramp(u, 0.1, 0.35);
      noteFx(out, 0.48 + k * 0.3, 1.4 + Math.sin(k * Math.PI) * 0.24, 1.4, 0.38, -0.3 + k * 0.6, "#a8845a");
    }
    supriati(out, cam, 1.15, 0.55, { mode: "stand", expr: "grin", prop: "ulur",
      facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 51) }, 0.96, true, 0.32);
    if (give > 0.03) bagFx(out, 0.62 - give * 0.5, 0.98, 1.75 + give * 0.35, 1, 0.56);
    ibu(out, cam, 5, -1.85, 2.6, { mode: "stand", expr: "neutral", facing: 1, look: 1,
      tilt: 3 + sway * 0.5, blink: lidAt(t, 65) }, 0.93);
    anak(out, cam, -1.05, 3.15, { mode: "stand", expr: "grin", facing: 1, look: 1,
      tilt: 2.5, blink: lidAt(t, 54) }, 0.76);
  } else if (id === 20) {
    // Lebaran: laba dibagikan — amplop diserahkan ke keluarga-keluarga,
    // ketupat tergantung, warga berpakaian rapi menyebar di halaman.
    for (const [kx, ky] of [[-2.6, 3.15], [-0.9, 3.4], [0.9, 3.4], [2.6, 3.15]] as const)
      ketupatFx(out, kx, ky, 0.9, 0.42, Math.sin(t * 1.8 + kx) * 0.07);
    supriati(out, cam, -0.55, 2.6, { mode: "stand", expr: "grin", prop: "ulur",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 51) }, 0.96);
    const hand = ramp(u, 0.15, 0.5);
    envelopeFx(out, 0.08 + hand * 0.62, 1.28, 2.95, 0.44, -0.08 + hand * 0.08);
    ibu(out, cam, 0, 1.35, 3.0, { mode: "stand", expr: hand > 0.55 ? "grin" : "neutral",
      prop: "pegang", facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 60) }, 0.94, true);
    sarjiman(out, cam, -2.15, 3.3, { mode: "stand", expr: "grin", prop: "ulur",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 52) }, 0.97);
    envelopeFx(out, -1.52, 1.3, 3.6, 0.42, 0.06);
    bapak(out, cam, 0, -2.65, 4.1, { mode: "stand", expr: "grin", prop: "pegang",
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 80) }, 0.95);
    ibu(out, cam, 3, 2.4, 3.7, { mode: "stand", expr: "grin", prop: "pegang",
      facing: -1, look: -1, tilt: -3, blink: lidAt(t, 63) }, 0.93, true);
    envelopeFx(out, 2.34, 1.02, 3.98, 0.4, -0.05);
    anak(out, cam, 0.55, 4.5, { mode: "stand", expr: "grin", facing: -1, look: -1,
      tilt: -2.5 + Math.sin(t * 3.4) * 1.6, blink: lidAt(t, 54) }, 0.76, true);
    ibu(out, cam, 5, -1.5, 4.7, { mode: "stand", expr: "grin", facing: 1, look: 1,
      tilt: 3 + sway * 0.5, blink: lidAt(t, 65) }, 0.92);
  } else if (id === 21) {
    // Piknik sekampung: tikar makanan, keluarga makan bersama di sisi
    // tikar, anak main bola di depan.
    picnicFx(out, 0.1, 0.6, 4.35, 3.6);
    supriati(out, cam, -2.05, 3.9, { mode: "sit", expr: "grin", prop: "ulur",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 51) }, 0.95);
    ibu(out, cam, 0, 2.25, 3.95, { mode: "sit", expr: "grin", facing: -1, look: -1,
      tilt: -3, blink: lidAt(t, 60) }, 0.94, true);
    sarjiman(out, cam, -1.15, 3.15, { mode: "sit", expr: "grin", facing: 1, look: 1,
      tilt: 3, blink: lidAt(t, 52) }, 0.96);
    ibu(out, cam, 4, 1.45, 3.2, { mode: "sit", expr: "neutral", prop: "jangkau",
      facing: -1, look: -1, tilt: -5, headTilt: 4, blink: lidAt(t, 64) }, 0.93, true);
    bapak(out, cam, 1, 2.55, 5.15, { mode: "stand", expr: "grin", prop: "jangkau",
      facing: -1, look: -1, tilt: -4, blink: lidAt(t, 81) }, 0.95, true);
    anak(out, cam, 0.82 + Math.sin(t * 1.1) * 0.35, 6.05, { mode: "stroll", phase: (t * 2.2) % 1, expr: "grin",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 54) }, 0.8);
    ballFx(out, 1.55 + Math.sin(t * 1.1) * 0.35, 0.26 + Math.abs(Math.sin(t * 4.4)) * 0.38, 6.35, 0.46);
    ibu(out, cam, 2, -2.95, 4.6, { mode: "stand", expr: "grin", prop: "pegang",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 62) }, 0.93);
    crateFx(out, -2.9, 0.92, 4.9, true, 0.66);
  } else if (id === 22) {
    // Aset >50 juta dari iuran lima ribu: rak penuh melimpah, stoples
    // menggunung, tumpukan koin tumbuh, karung + peti menumpuk.
    const grow = ramp(u, 0.08, 0.85);
    counterSet(out, { jarFill: 0.55 + grow * 0.45, lid: grow > 0.75, bookLines: 1, bookTicks: 6 });
    wallDecor(out);
    coinStackFx(out, -0.55, 1.28 + grow * 0.22, 1.25, 3 + grow * 9, 0.34);
    coinStackFx(out, 1.35, 1.24 + grow * 0.14, 1.28, 2 + grow * 7, 0.3);
    crateFx(out, -2.95, 0.42, 2.45, true, 0.84);
    crateFx(out, -2.88, 1.06, 2.5, true, 0.76);
    riceSackFx(out, 3.0, 0.62, 2.35, 0.82);
    fertSackFx(out, 2.3, 0.55, 2.95, 0.74);
    supriati(out, cam, 0.1, 0.05, { mode: "stand", expr: "grin", prop: "ulur",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 51) }, 0.97, false, 0.32);
    ibu(out, cam, 1, -1.85, 2.6, { mode: "stand", expr: "shock", prop: "kepala",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 61) }, 0.94);
    sparkle(out, 0.82, 1.85, 1.2, 0.5, t * 1.3);
    sparkle(out, -0.55, 1.95, 1.35, 0.4, t * 1.3 + 0.4);
  } else if (id === 23) {
    // Dua sapi hasil warung: ibu memberi rumput, sapi makan dari tangannya,
    // sapi kedua mengibas ekor di palung. Dua-duanya utuh dalam frame.
    const eat = ramp(u, 0.25, 0.45);
    cowFx(out, -1.5, 0.9, 0.7, 0.25 + eat * 0.55 + Math.sin(t * 2.4) * 0.05, t * 0.55, false, 2.0);
    cowFx(out, 1.62, 0.86, -0.55, 0.72 + Math.sin(t * 1.9 + 2) * 0.07, t * 0.45 + 0.4, true, 1.85);
    supriati(out, cam, 0.35, 2.15, { mode: "stand", expr: "grin", prop: "ulur",
      facing: -1, look: -1, tilt: -4, headTilt: 3, blink: lidAt(t, 51) }, 0.96, true);
    hayFx(out, -0.32, 1.05, 1.55, 0.62, 0.55);
    ibu(out, cam, 5, 2.85, 2.1, { mode: "stand", expr: "neutral", prop: "jangkau",
      facing: -1, look: -1, tilt: -6, headTilt: 5, blink: lidAt(t, 65) }, 0.93, true);
    hayFx(out, 2.42, 0.52, 2.55, 0.56, -0.2);
    anak(out, cam, -2.85, 2.7, { mode: "stand", expr: "grin", prop: "tunjuk",
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 54) }, 0.76);
  } else if (id === 24) {
    // Dikira habis dicuri, ternyata dijaga kejujuran: malam hari pembeli
    // tetap memasukkan uang ke stoples, warung utuh, lampu menyala.
    const pay = ramp(u, 0.25, 0.45);
    counterSet(out, { jarFill: 0.82, lid: pay > 0.05 && pay < 0.95, bookLines: 0.9, bookTicks: 5 });
    wallDecor(out, 5.9);
    lampGlowFx(out, 0.4, 2.62, 1.15, 1.5);
    moonFx(out, 4.15, 3.15, 1.6, 0.8);
    bapak(out, cam, 3, 0.0, 2.1, { mode: "stand", expr: "neutral", prop: "ulur",
      facing: 1, look: 1, tilt: 4, headTilt: 3, blink: lidAt(t, 83) }, 0.97);
    if (pay > 0.03 && pay < 0.97)
      noteFx(out, 0.62 + pay * 0.16, 1.44 + Math.sin(pay * Math.PI) * 0.2, 1.42, 0.38, -0.3 + pay * 0.55, "#7a9a62");
    bagFx(out, -0.55, 0.6, 2.45, 1, 0.54);
    heart(out, 0.8, 2.1 + Math.sin(t * 2.0) * 0.05, 1.0, 0.48, t * 0.9);
  } else if (id === 25) {
    // Slogan golden: warga menyebar beraktivitas di halaman warung,
    // Merapi di belakang, kamera glide mundur.
    supriati(out, cam, -0.85, 3.3, { mode: "stand", expr: "relief", prop: "pegang",
      facing: 1, look: 1, tilt: 2.5 + sway * 0.6, blink: lidAt(t, 51) }, 0.96);
    bagFx(out, -0.78, 0.92, 3.58, 1, 0.54);
    sarjiman(out, cam, 0.4, 3.7, { mode: "stand", expr: "relief", facing: 1, look: 1,
      tilt: 2.2 + sway * 0.6, blink: lidAt(t, 52) }, 0.97);
    ibu(out, cam, 0, -2.1, 4.1, { mode: "stand", expr: "grin", prop: "pegang",
      facing: 1, look: 1, tilt: 2.5 + sway * 0.6, blink: lidAt(t, 60) }, 0.93);
    bagFx(out, -2.02, 0.92, 4.38, 1, 0.5);
    ibu(out, cam, 4, 2.15, 3.5, { mode: "stroll", phase: (t * 1.7) % 1, expr: "neutral",
      facing: -1, look: -1, tilt: -3, blink: lidAt(t, 64) }, 0.93, true);
    anak(out, cam, 1.35, 4.7, { mode: "stand", expr: "grin", facing: -1, look: -1,
      tilt: -2.5, blink: lidAt(t, 54) }, 0.76, true);
    bapak(out, cam, 1, -3.3, 3.2, { mode: "stand", expr: "neutral", prop: "jangkau",
      facing: 1, look: 1, tilt: 5, headTilt: 4, blink: lidAt(t, 81) }, 0.94);
    heart(out, -0.2, 2.5 + Math.sin(t * 2.0) * 0.06, 2.6, 0.56, t * 0.9);
    sparkle(out, 1.6, 2.2, 1.8, 0.44, t * 1.1);
  }
  return out;
};
export { FPS };
