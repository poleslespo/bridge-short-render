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

// ---------------- tokoh Ep.31 Cuci Negeri Naku ----------------
// AUDIT TARGET: sapu menyentuh jalan + debu/daun berpindah; air ember
// mendarat DI jalan/batu/sumur (cipratan+busa+basah); timba naik dari
// parigi penuh air; kerok lumut -> lumut jatuh, dinding bersih; tifa
// dipukul tangan; nampan sirih-pinang di tangan ibu; lonceng berayun di
// menara; gelombang sirene keluar dari cerobong kapal; jabat tangan bertemu.
// Nol barisan menghadap kamera, nol label atas, penutup sesuai cerita.
const OPA: Outfit = { jacket: "#6e4a3a", pants: "#4a3b33", boots: "#3a2e22", hat: "hair", hair: "#d8d4cc", moustache: "#d8d4cc", skin: "#a8744e", belt: null, build: "stout" };
const DENI: Outfit = { jacket: "#2f7a72", pants: "#37404d", boots: "#f4f1ea", hat: "hair", hair: "#241a14", skin: "#c99067", belt: null };
const YOS: Outfit = { jacket: "#8c3b5a", dress: "#a84a6e", sash: "#e8c45a", pants: "#5a3b4a", boots: "#4a3426", hat: "hair", hair: "#2a201a", skin: "#c99067" };
const ANAK31: Outfit = { jacket: "#d9a441", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#c2453a", skin: "#c99067", build: "kid", belt: null };
const IBU_O: Outfit[] = [
  { jacket: "#3f7a6e", dress: "#4c8a7a", sash: "#f2e3c2", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#a8744e" },
  { jacket: "#b5653f", dress: "#c97a52", sash: "#e8c45a", pants: "#4a3b2a", boots: "#4a3426", hat: "hair", hair: "#2a201a", skin: "#c99067" },
  { jacket: "#5a6fb5", dress: "#6e84c9", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#f5c9a0" },
  { jacket: "#7a9a52", dress: "#8cab5e", sash: "#f7e8ee", pants: "#3b4530", boots: "#4a3426", hat: "hair", hair: "#2a201a", skin: "#a8744e" },
  { jacket: "#c2a24a", dress: "#d9b45e", pants: "#5a4a2a", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#c99067" },
  { jacket: "#8c5a8a", dress: "#a06ea0", sash: "#e8c45a", pants: "#4a3b4e", boots: "#4a3426", hat: "hair", hair: "#2a201a", skin: "#a8744e" },
];
const BAPAK_O: Outfit[] = [
  { jacket: "#5d7a3a", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#37404d", skin: "#a8744e", belt: null },
  { jacket: "#b5653f", pants: "#4a4a3a", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#c99067", belt: null },
  { jacket: "#3f6fb5", pants: "#37404d", boots: "#2b2b33", hat: "hair", hair: "#2a201a", skin: "#a8744e", belt: null },
  { jacket: "#8c6a3a", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#a84a3a", skin: "#c99067", belt: null },
];
const MUDA_O: Outfit[] = [
  { jacket: "#c2453a", pants: "#37404d", boots: "#f4f1ea", hat: "hair", hair: "#241a14", skin: "#a8744e", belt: null },
  { jacket: "#e8e2d2", dress: "#f2ead8", sash: "#c2453a", pants: "#5a4a3a", boots: "#4a3426", hat: "hair", hair: "#2a201a", skin: "#c99067" },
  { jacket: "#2f7a72", pants: "#2e3a44", boots: "#f4f1ea", hat: "cap", cap: "#e8c45a", skin: "#a8744e", belt: null },
  { jacket: "#d9a441", dress: "#e8b85e", sash: "#3f7a6e", pants: "#5a4a2a", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#c99067" },
];

type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false) => {
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  blob(out, x, y, z, scale);
};
const opa = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.97, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 71, o: OPA, okey: "opa" }, x, y, z, fo, scale, mirror);
const deni = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.98, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 72, o: DENI, okey: "deni" }, x, y, z, fo, scale, mirror);
const yos = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.95, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 73, o: YOS, okey: "yos" }, x, y, z, fo, scale, mirror);
const anak = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.76, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 74, o: ANAK31, okey: "anak31" }, x, y, z, fo, scale, mirror);
const ibu = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.94, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 80 + v, o: IBU_O[v % IBU_O.length], okey: "ibu31_" + (v % IBU_O.length) }, x, y, z, fo, scale, mirror);
const bapak = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.97, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 100 + v, o: BAPAK_O[v % BAPAK_O.length], okey: "bapak31_" + (v % BAPAK_O.length) }, x, y, z, fo, scale, mirror);
const muda = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.95, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 120 + v, o: MUDA_O[v % MUDA_O.length], okey: "muda31_" + (v % MUDA_O.length) }, x, y, z, fo, scale, mirror);

// ---------------- properti fx Ep.31 ----------------
const sparkle = (out: Stage, x: number, y: number, z: number, s: number, ph = 0) => {
  const k = 0.65 + 0.35 * Math.sin(ph * Math.PI * 2);
  out.fx.push({ key: "spark31", cw: 120, ch: 120, draw: (p) => {
    p.poly([[60, 4], [70, 50], [116, 60], [70, 70], [60, 116], [50, 70], [4, 60], [50, 50]], "#ffe98a", 4);
    p.ell(60, 60, 11, 11, "#fff6c8", 0);
  }, x, y, z, w: s * k, h: s * k, soft: true });
};
const heart = (out: Stage, x: number, y: number, z: number, s: number, ph = 0) => {
  const k = 1 + Math.sin(ph * Math.PI * 2) * 0.08;
  out.fx.push({ key: "heart31", cw: 160, ch: 150, draw: (p) => {
    p.poly([[80, 138], [22, 78], [14, 44], [34, 16], [62, 16], [80, 38], [98, 16], [126, 16], [146, 44], [138, 78]], "#c2453a", 7);
    p.ell(48, 44, 13, 9, "rgba(255,255,255,0.65)", 0, 0, 360, -28);
  }, x, y, z, w: s * k, h: s * 0.94 * k, soft: true });
};
const hoeFx = (out: Stage, x: number, y: number, z: number, k: number, flip = false) => {
  const kk = q(k, 20);
  out.fx.push({ key: `hoe31_${kk}_${flip ? 1 : 0}`, cw: 360, ch: 560, draw: (p) => {
    const F = (px: number) => (flip ? 360 - px : px);
    const ang = -0.95 + kk * 1.35, hx = 150, hy = 90;
    const tx = hx + Math.sin(ang) * 390, ty = hy + Math.cos(ang) * 390;
    p.stroke([[F(hx - Math.sin(ang) * 55), hy - Math.cos(ang) * 55], [F(tx), ty]], 22, "#8a6a44");
    p.poly([[F(tx - 72), ty - 18], [F(tx + 58), ty + 26], [F(tx + 31), ty + 78], [F(tx - 88), ty + 34]], "#6e7278", 9);
    p.poly([[F(tx - 72), ty - 18], [F(tx + 58), ty + 26], [F(tx + 44), ty + 48], [F(tx - 80), ty + 8]], "#9aa0a8", 0);
  }, x, y, z, w: 0.78, h: 1.22 });
};
const broomFx = (out: Stage, x: number, y: number, z: number, rot = 0.3, s = 0.95) => {
  out.fx.push({ key: "broom31", cw: 220, ch: 520, draw: (p) => {
    p.stroke([[110, 14], [110, 331]], 15, "#8a6a44");
    for (let i = 0; i < 13; i++) {
      const dx = -72 + i * 12;
      p.stroke([[110, 331], [110 + dx, 502]], 9, i % 2 ? "#c9b06a" : "#a8895e");
    }
    p.poly([[76, 318], [144, 318], [152, 366], [68, 366]], "#8c3b4a", 6);
  }, x, y, z, w: s * 0.42, h: s, rot });
};
const picnicFx = (out: Stage, x: number, y: number, z: number, s = 3.4) => {
  out.fx.push({ key: "picnic31", cw: 720, ch: 340, draw: (p) => {
    const mat: [number, number][] = [[70, 310], [650, 310], [560, 92], [160, 92]];
    p.poly(mat, "#c2453a", 8);
    p.clip(mat, () => {
      for (let i = 0; i < 9; i++) p.stroke([[60 + i * 74, 316], [150 + i * 52, 86]], 15, "rgba(247,242,226,0.75)");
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
    for (const gx of [452, 492]) { p.poly([[gx, 138], [gx + 31, 138], [gx + 26, 178], [gx + 4, 178]], "#f2e3c2", 5); p.ell(gx + 15, 140, 15, 6, "#8a5f3a", 3); }
    for (const [fx, fy] of [[168, 168], [196, 182], [182, 148]] as const) { p.ell(fx, fy, 19, 19, "#e08a3a", 5); p.ell(fx - 6, fy - 7, 6, 6, "rgba(255,255,255,0.8)", 0); }
    // keranjang bekal
    p.poly([[560, 150], [656, 150], [642, 232], [574, 232]], "#a8845a", 7);
    p.arc(608, 150, 44, 36, 180, 360, 10, "#8a6a44");
  }, x, y, z, w: s, h: s * 0.47 });
};
const moonFx = (out: Stage, x: number, y: number, z: number, s = 0.9) => {
  out.fx.push({ key: "moon31", cw: 240, ch: 240, draw: (p) => {
    p.ell(120, 120, 86, 86, "#f2e8c8", 0);
    p.ell(162, 96, 74, 74, "rgba(26,42,76,0.92)", 0);
    for (const [sx, sy] of [[36, 44], [58, 196], [206, 188], [196, 36]] as const)
      p.poly([[sx, sy - 13], [sx + 4, sy - 4], [sx + 13, sy], [sx + 4, sy + 4], [sx, sy + 13], [sx - 4, sy + 4], [sx - 13, sy], [sx - 4, sy - 4]], "#ffeeb8", 0);
  }, x, y, z, w: s, h: s, soft: true });
};
const lampGlowFx = (out: Stage, x: number, y: number, z: number, s = 2.6) => {
  out.fx.push({ key: "glow31", cw: 310, ch: 310, draw: (p) => {
    for (const [r, a] of [[120, 0.018], [86, 0.026], [54, 0.04], [31, 0.07]] as const)
      p.ell(150, 150, r, r, `rgba(255,214,140,${a})`, 0);
  }, x, y, z, w: s, h: s, soft: true });
};

/** ember berdiri sendiri (di tanah / di tangan jauh): air terlihat */
const bucketFx = (out: Stage, x: number, y: number, z: number, col = "#2f7fc4", s = 0.46, rot = 0) => {
  out.fx.push({ key: "bucket31_" + col, cw: 220, ch: 260, draw: (p) => {
    p.arc(110, 92, 78, 62, 180, 360, 10, "#37404d");
    p.poly([[34, 88], [186, 88], [168, 238], [52, 238]], col, 9);
    p.ell(110, 88, 76, 18, "#a8dcf5", 7);
    p.ell(110, 88, 58, 12, "#cdeffb", 0);
    p.poly([[52, 104], [78, 104], [70, 226], [54, 226]], "rgba(255,255,255,0.4)", 0);
    p.stroke([[42, 150], [178, 150]], 8, "rgba(255,255,255,0.35)");
  }, x, y, z, w: s, h: s * 1.18, rot });
};
/** timba parigi: ember kayu tali, air penuh tumpah di bibir bila full */
const timbaFx = (out: Stage, x: number, y: number, z: number, full: boolean, s = 0.52) => {
  out.fx.push({ key: "timba31_" + (full ? 1 : 0), cw: 240, ch: 320, draw: (p) => {
    p.stroke([[120, 6], [52, 108]], 8, "#8a6a44");
    p.stroke([[120, 6], [188, 108]], 8, "#8a6a44");
    p.poly([[44, 104], [196, 104], [178, 292], [62, 292]], "#8a6a44", 9);
    p.clip([[44, 104], [196, 104], [178, 292], [62, 292]], () => {
      for (let i = 0; i < 6; i++) p.stroke([[62 + i * 24, 100], [72 + i * 20, 296]], 7, "rgba(90,64,36,0.6)");
    });
    p.stroke([[48, 150], [192, 150]], 11, "#5a4632");
    p.stroke([[56, 248], [184, 248]], 11, "#5a4632");
    p.ell(120, 104, 76, 18, full ? "#a8dcf5" : "#4a4238", 7);
    if (full) {
      p.ell(120, 102, 58, 12, "#cdeffb", 0);
      p.stroke([[52, 112], [44, 168]], 9, "rgba(168,220,245,0.9)");
      p.stroke([[188, 112], [196, 158]], 9, "rgba(168,220,245,0.9)");
    }
  }, x, y, z, w: s, h: s * 1.33 });
};
/** tali vertikal tipis (tali timba dari palang ke timba) */
const ropeFx = (out: Stage, x: number, yTop: number, yBot: number, z: number) => {
  const h = Math.max(0.1, yTop - yBot);
  out.fx.push({ key: "rope31", cw: 40, ch: 400, draw: (p) => {
    p.stroke([[20, 0], [20, 400]], 9, "#8a6a44");
    for (let i = 0; i < 12; i++) p.stroke([[12, i * 34], [28, i * 34 + 16]], 5, "rgba(90,64,36,0.7)");
  }, x, y: (yTop + yBot) / 2, z, w: 0.045, h });
};
/** tifa: drum panjang Maluku, kulit atas, ukiran badan */
const tifaFx = (out: Stage, x: number, y: number, z: number, hitK = 0, s = 0.78, rot = 0) => {
  const hk = q(hitK, 10);
  out.fx.push({ key: "tifa31_" + hk, cw: 260, ch: 520, draw: (p) => {
    p.poly([[62, 78], [198, 78], [172, 430], [88, 430]], "#8c5a34", 9);
    p.clip([[62, 78], [198, 78], [172, 430], [88, 430]], () => {
      for (let i = 0; i < 4; i++) {
        p.poly([[70, 150 + i * 72], [130, 118 + i * 72], [190, 150 + i * 72], [130, 182 + i * 72]], i % 2 ? "rgba(232,196,90,0.75)" : "rgba(140,59,46,0.7)", 5);
      }
      p.poly([[76, 84], [104, 84], [94, 424], [82, 424]], "rgba(255,240,210,0.3)", 0);
    });
    p.ell(130, 76, 70, 24, "#e8d8b4", 8);
    p.ell(130, 74, 48, 15, hk > 0.5 ? "#d8c49a" : "#f2e6c8", 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      p.stroke([[130 + Math.cos(a) * 62, 84], [130 + Math.cos(a) * 52, 132]], 7, "#5a4632");
    }
    p.poly([[84, 430], [176, 430], [188, 486], [72, 486]], "#6e4a2a", 8);
    if (hk > 0.45) for (const dx of [-86, 86])
      p.arc(130 + dx * 0.72, 66, 34, 26, dx < 0 ? 120 : -60, dx < 0 ? 240 : 60, 8, "rgba(255,233,138,0.9)");
  }, x, y, z, w: s * 0.52, h: s * 1.04, rot });
};
/** nampan seserahan: daun sirih hijau + buah pinang oranye + kapur */
const trayFx = (out: Stage, x: number, y: number, z: number, s = 0.72, rot = 0) => {
  out.fx.push({ key: "tray31", cw: 420, ch: 300, draw: (p) => {
    // daun sirih bertumpuk
    for (const [lx, ly, a] of [[128, 118, -28], [196, 96, -6], [262, 112, 22], [164, 140, -14], [232, 138, 12]] as const) {
      p.ell(lx, ly, 52, 30, "#3f7a3a", 6, 0, 360, a);
      p.ell(lx - 10, ly - 8, 30, 15, "#5a9a52", 0, 0, 360, a);
    }
    // buah pinang
    for (const [fx, fy] of [[308, 128], [342, 152], [296, 162]] as const) {
      p.ell(fx, fy, 27, 34, "#d97a3a", 6);
      p.ell(fx - 8, fy - 12, 9, 13, "rgba(255,240,210,0.8)", 0);
      p.stroke([[fx, fy - 34], [fx + 6, fy - 48]], 7, "#5a7a3a");
    }
    // wadah kapur kecil
    p.poly([[76, 148], [128, 148], [120, 196], [84, 196]], "#b8b0a0", 6);
    p.ell(102, 148, 26, 9, "#f7f2e2", 5);
    // nampan anyaman
    p.poly([[26, 196], [394, 196], [356, 268], [64, 268]], "#c9a86a", 9);
    p.clip([[26, 196], [394, 196], [356, 268], [64, 268]], () => {
      for (let i = 0; i < 9; i++) p.stroke([[40 + i * 42, 192], [66 + i * 36, 272]], 8, "rgba(140,106,60,0.6)");
      p.stroke([[22, 228], [398, 228]], 8, "rgba(140,106,60,0.55)");
    });
    p.ell(210, 196, 186, 22, "#e2c98e", 7);
  }, x, y, z, w: s, h: s * 0.71, rot });
};
const suitcaseFx = (out: Stage, x: number, y: number, z: number, s = 0.62, rot = 0) => {
  out.fx.push({ key: "koper31", cw: 300, ch: 360, draw: (p) => {
    p.stroke([[104, 78], [104, 40], [196, 40], [196, 78]], 15, "#37404d");
    p.poly([[42, 78], [258, 78], [258, 332], [42, 332]], "#3f6fb5", 9);
    p.clip([[42, 78], [258, 78], [258, 332], [42, 332]], () => {
      for (let i = 0; i < 5; i++) p.stroke([[72 + i * 42, 74], [72 + i * 42, 336]], 9, "rgba(40,70,120,0.6)");
      p.poly([[42, 78], [92, 78], [92, 332], [42, 332]], "rgba(255,255,255,0.22)", 0);
    });
    p.stroke([[42, 196], [258, 196]], 10, "#2e4a72");
    p.ell(196, 140, 30, 22, "#e8c45a", 6);
    p.ell(96, 262, 26, 19, "#c2453a", 6);
    for (const wx of [76, 224]) p.ell(wx, 344, 17, 17, "#2b2b33", 5);
  }, x, y, z, w: s, h: s * 1.2, rot });
};
const backpackFx = (out: Stage, x: number, y: number, z: number, s = 0.58) => {
  out.fx.push({ key: "ransel31", cw: 280, ch: 340, draw: (p) => {
    p.arc(140, 62, 44, 34, 180, 360, 13, "#8c3b2e");
    p.poly([[52, 84], [228, 84], [240, 312], [40, 312]], "#c2453a", 9);
    p.poly([[84, 190], [196, 190], [202, 292], [78, 292]], "#a83a30", 7);
    p.stroke([[84, 226], [196, 226]], 8, "#e8c45a");
    p.poly([[52, 84], [96, 84], [90, 312], [44, 312]], "rgba(255,255,255,0.25)", 0);
  }, x, y, z, w: s, h: s * 1.21 });
};
const noteMusicFx = (out: Stage, x: number, y: number, z: number, s: number, ph = 0) => {
  const bob = Math.sin(ph * Math.PI * 2) * 0.06;
  out.fx.push({ key: "music31", cw: 160, ch: 220, draw: (p) => {
    p.ell(52, 178, 34, 25, "#37404d", 6, 0, 360, -18);
    p.stroke([[82, 172], [82, 42]], 11, "#37404d");
    p.poly([[82, 42], [136, 66], [136, 112], [82, 88]], "#c2453a", 6);
    p.ell(112, 196, 28, 21, "#37404d", 6, 0, 360, -18);
    p.stroke([[136, 190], [136, 66]], 10, "#37404d");
  }, x, y: y + bob, z, w: s, h: s * 1.38, soft: true });
};
/** lonceng gereja berayun (rot = sudut ayun) */
const bellFx = (out: Stage, x: number, y: number, z: number, rot: number, s = 0.95) => {
  out.fx.push({ key: "bell31", cw: 300, ch: 360, draw: (p) => {
    p.stroke([[150, 8], [150, 58]], 16, "#5a4632");
    p.poly([[104, 58], [196, 58], [210, 150], [226, 262], [74, 262], [90, 150]], "#c9a84a", 9);
    p.poly([[104, 58], [138, 58], [128, 262], [84, 262], [96, 150]], "rgba(255,246,200,0.5)", 0);
    p.stroke([[80, 226], [220, 226]], 10, "#a8843a");
    p.ell(150, 262, 78, 20, "#8a6a2e", 7);
    p.ell(150, 302, 24, 24, "#6e7278", 6);
  }, x, y, z, w: s, h: s * 1.2, rot });
};
/** gelombang suara sirene: busur membesar memudar */
const soundWaveFx = (out: Stage, x: number, y: number, z: number, k: number, s = 2.6) => {
  const kk = q(k % 1, 16);
  out.fx.push({ key: "wave31_" + kk, cw: 420, ch: 420, draw: (p) => {
    for (let i = 0; i < 3; i++) {
      const r = 46 + ((kk + i / 3) % 1) * 150;
      const a = 0.85 - ((kk + i / 3) % 1) * 0.7;
      p.arc(210, 210, r, r, -52, 52, 13, `rgba(255,233,138,${a})`);
      p.arc(210, 210, r, r, 128, 232, 13, `rgba(255,233,138,${a})`);
    }
  }, x, y, z, w: s, h: s, soft: true });
};
const trashBagFx = (out: Stage, x: number, y: number, z: number, s = 0.66, rot = 0) => {
  out.fx.push({ key: "sampah31", cw: 300, ch: 340, draw: (p) => {
    p.poly([[118, 66], [182, 66], [196, 118], [238, 210], [224, 308], [76, 308], [62, 210], [104, 118]], "#3a3f45", 9);
    p.poly([[104, 118], [150, 118], [138, 308], [84, 308], [70, 210]], "rgba(255,255,255,0.2)", 0);
    p.poly([[116, 44], [184, 44], [188, 74], [112, 74]], "#2b2f35", 7);
    p.ell(196, 180, 20, 15, "rgba(255,255,255,0.35)", 0);
  }, x, y, z, w: s, h: s * 1.13, rot });
};
/** sikat gosok di tangan / di dinding */
const brushFx = (out: Stage, x: number, y: number, z: number, rot = 0.4, s = 0.4) => {
  out.fx.push({ key: "sikat31", cw: 260, ch: 160, draw: (p) => {
    p.poly([[36, 52], [224, 52], [224, 96], [36, 96]], "#c2453a", 8);
    for (let i = 0; i < 11; i++) p.stroke([[52 + i * 16, 96], [48 + i * 16, 140]], 9, "#e8d8a8");
    p.poly([[96, 22], [164, 22], [176, 52], [84, 52]], "#a83a30", 7);
  }, x, y, z, w: s, h: s * 0.62, rot });
};
const scraperFx = (out: Stage, x: number, y: number, z: number, rot = -0.5, s = 0.42) => {
  out.fx.push({ key: "kerok31", cw: 280, ch: 160, draw: (p) => {
    p.stroke([[196, 44], [258, 24]], 20, "#8a6a44");
    p.poly([[30, 34], [200, 34], [216, 118], [46, 118]], "#9aa0a8", 8);
    p.poly([[30, 34], [200, 34], [206, 66], [38, 66]], "rgba(255,255,255,0.5)", 0);
    p.ell(84, 92, 26, 15, "#5d7a4a", 0);
    p.ell(140, 100, 20, 12, "#6e8c56", 0);
  }, x, y, z, w: s, h: s * 0.57, rot });
};
/** air dituang: tetes melengkung dari bibir ember ke titik target + cipratan.
 *  from=(x0,y0) bibir ember, to=(x1,y1) titik mendarat (jalan/batu/sumur). */
const pourFx = (out: Stage, x0: number, y0: number, x1: number, y1: number, z: number, t: number, n = 9) => {
  for (let i = 0; i < n; i++) {
    const k = (t * 1.6 + i / n) % 1;
    const x = x0 + (x1 - x0) * k;
    const y = y0 + (y1 - y0) * k * k + Math.sin(k * Math.PI) * 0.12;
    out.fx.push({ key: "drop31", cw: 44, ch: 64, draw: (p) => p.ell(22, 32, 11, 22, "rgba(140,205,245,0.95)", 2),
      x, y, z, w: 0.075, h: 0.12, soft: true });
  }
  // cipratan mahkota di titik mendarat
  const sp = 0.5 + 0.5 * Math.sin(t * 11);
  out.fx.push({ key: "splash31", cw: 220, ch: 130, draw: (p) => {
    p.ell(110, 104, 86, 20, "rgba(190,230,250,0.85)", 0);
    for (const [dx, dy] of [[-64, -34], [-34, -52], [0, -62], [36, -50], [66, -32]] as const) {
      p.stroke([[110, 100], [110 + dx, 100 + dy]], 10, "rgba(168,220,245,0.95)");
      p.ell(110 + dx, 98 + dy, 10, 13, "rgba(190,230,250,0.95)", 0);
    }
  }, x: x1, y: y1 + 0.1, z, w: 0.62 + sp * 0.16, h: 0.38 + sp * 0.1, soft: true });
};
/** genangan basah + busa sabun di tanah (flat) */
const wetFx = (out: Stage, x: number, z: number, s = 1.5, foamK = 1) => {
  const fk = q(foamK, 8);
  out.fx.push({ key: "wet31_" + fk, cw: 340, ch: 240, draw: (p) => {
    p.ell(170, 120, 158, 104, "rgba(70,110,140,0.5)", 0);
    p.ell(140, 100, 100, 62, "rgba(120,175,210,0.45)", 0);
    if (fk > 0.05) for (let i = 0; i < Math.round(fk * 16); i++) {
      const cx = 56 + (i * 53) % 232, cy = 52 + (i * 37) % 140, r = 13 + (i % 4) * 6;
      p.ell(cx, cy, r, r * 0.72, "rgba(255,255,255,0.92)", 3);
    }
  }, x, y: 0.03, z, w: s, h: s * 0.71, flat: true, soft: true });
};
/** tumpukan daun/sampah yang tersapu berpindah */
const leafPileFx = (out: Stage, x: number, y: number, z: number, s = 0.8) => {
  out.fx.push({ key: "daun31", cw: 340, ch: 200, draw: (p) => {
    for (let i = 0; i < 18; i++) {
      const cx = 60 + (i * 47) % 220, cy = 130 - Math.abs(i - 9) * 7 + (i % 3) * 12;
      p.ell(cx, cy, 30, 15, i % 3 ? "#8c9a52" : "#b8a05e", 4, 0, 360, (i % 5 - 2) * 22);
    }
    p.ell(170, 168, 130, 24, "rgba(90,80,50,0.5)", 0);
  }, x, y, z, w: s, h: s * 0.59 });
};
const starFx = (out: Stage, x: number, y: number, z: number, s: number, ph = 0) => {
  const k = 0.7 + 0.3 * Math.sin(ph * Math.PI * 2);
  out.fx.push({ key: "star31", cw: 90, ch: 90, draw: (p) => {
    p.poly([[45, 4], [53, 37], [86, 45], [53, 53], [45, 86], [37, 53], [4, 45], [37, 37]], "#ffeeb8", 0);
  }, x, y, z, w: s * k, h: s * k, soft: true });
};
/** sapu lidi menyapu: gagang miring + lidi menyentuh tanah, ayun k */
const sweepBroom = (out: Stage, x: number, z: number, k: number, flip = false, s = 1.05) => {
  broomFx(out, x + Math.sin(k * Math.PI * 2) * 0.17 * (flip ? -1 : 1), 0.55, z + 0.32,
    (flip ? -1 : 1) * (0.38 + Math.sin(k * Math.PI * 2) * 0.14), s);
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
    // HOOK: seluruh warga turun mencuci kampung — sapu, siram ember,
    // gosok jalan berbusa, anak bawa ember kecil. Jalan basah mengkilap.
    wetFx(out, -0.7, 3.6, 2.6, 0.9); wetFx(out, 1.3, 2.4, 2.0, 0.7);
    ibu(out, cam, 0, -1.7, 3.4, { mode: "stand", expr: "neutral", prop: "jangkau", facing: 1, look: 1,
      tilt: 7 + Math.sin(t * 2.6) * 3, headTilt: 6, blink: lidAt(t, 80) }, 0.98);
    sweepBroom(out, -1.15, 3.4, t * 0.42);
    leafPileFx(out, -0.35 + Math.sin(t * 2.6) * 0.1, 0.22, 3.95, 0.85);
    const pourK = 0.35 + 0.65 * ramp(u, 0.08, 0.4);
    bapak(out, cam, 0, 0.55, 2.7, { mode: "stand", expr: "neutral", prop: ["ember", pourK], facing: 1, look: 1,
      tilt: 5, headTilt: 6, blink: lidAt(t, 100) }, 1.0);
    pourFx(out, 0.95, 1.02, 1.55, 0.06, 3.05, t);
    ibu(out, cam, 2, 1.95, 4.3, { mode: "stand", expr: "neutral", prop: "jangkau", facing: -1, look: -1,
      tilt: -7 + Math.sin(t * 2.3 + 2) * 3, headTilt: 6, blink: lidAt(t, 82) }, 0.95, true);
    sweepBroom(out, 1.42, 4.3, t * 0.38 + 0.4, true);
    bapak(out, cam, 2, -2.6, 4.9, { mode: "stroll", phase: (t * 1.8) % 1, expr: "neutral", prop: "pegang",
      facing: 1, look: 1, tilt: 4, blink: lidAt(t, 102) }, 0.95);
    bucketFx(out, -2.15, 0.62, 5.2, "#c2453a", 0.44);
    anak(out, cam, -0.5, 5.3, { mode: "stroll", phase: (t * 2.1) % 1, expr: "grin", prop: "pegang",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 74) }, 0.78);
    bucketFx(out, -0.08, 0.5, 5.55, "#3f7a6e", 0.36);
    sparkle(out, 1.5, 0.5, 3.1, 0.42, t * 1.2);
  } else if (id === 2) {
    // Namanya cuci negeri di Naku Ambon: aerial kampung, rombongan kecil
    // bergerak di jalan menuju baileo, teluk+bukit latar.
    const k = ramp(u, 0, 0.95);
    for (let i = 0; i < 5; i++) {
      const wx = -0.9 + (i % 2) * 1.5, wz = 6.5 - i * 1.5 - k * 3.2;
      if (i % 2) ibu(out, cam, i, wx, wz, { mode: "stroll", phase: (t * 1.8 + i * 0.3) % 1, expr: "grin",
        facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 80 + i) }, 0.92);
      else bapak(out, cam, i, wx, wz, { mode: "stroll", phase: (t * 1.75 + i * 0.3) % 1, expr: "neutral",
        prop: "pegang", facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 100 + i) }, 0.94);
      if (i % 2 === 0) bucketFx(out, wx + 0.48, 0.6, wz + 0.28, i ? "#c2453a" : "#2f7fc4", 0.42);
    }
    opa(out, cam, 0.1, 1.2 - k * 2.6, { mode: "stroll", phase: (t * 1.6) % 1, expr: "grin", prop: "tunjuk",
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 71) }, 0.95);
    sparkle(out, -1.2, 3.4, -8.5, 0.8, t * 0.9);
  } else if (id === 3) {
    // Deni pulang merantau (koper+ransel) heran: tetangga lewat bawa
    // ember dan sapu, Deni berhenti menengok, tangan di kepala.
    const walk = ramp(u, 0.05, 0.55);
    deni(out, cam, -2.3 + walk * 1.7, 4.6 - walk * 0.7, { mode: walk < 0.95 ? "stroll" : "stand",
      phase: (t * 1.85) % 1, expr: walk > 0.6 ? "shock" : "neutral", prop: walk > 0.75 ? "kepala" : "pegang",
      facing: 1, look: 1, tilt: 3.5, headTilt: walk > 0.6 ? -6 : 0, blink: lidAt(t, 72) }, 1.0);
    suitcaseFx(out, -1.78 + walk * 1.7, 0.55, 4.95 - walk * 0.7, 0.6);
    backpackFx(out, -2.72 + walk * 1.7, 1.15, 4.35 - walk * 0.7, 0.52);
    const pass = ramp(u, 0.15, 0.8);
    ibu(out, cam, 1, 2.7 - pass * 3.4, 3.1, { mode: "stroll", phase: (t * 1.8) % 1, expr: "grin", prop: "pegang",
      facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 81) }, 0.96, true);
    bucketFx(out, 2.22 - pass * 3.4, 0.62, 3.42, "#2f7fc4", 0.46);
    bapak(out, cam, 1, 3.3 - pass * 3.2, 4.15, { mode: "stroll", phase: (t * 1.75 + 0.4) % 1, expr: "neutral",
      prop: "pegang", facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 101) }, 0.97, true);
    broomFx(out, 2.82 - pass * 3.2, 0.78, 4.45, -0.3, 1.0);
    ibu(out, cam, 4, -2.9, 2.5, { mode: "stand", expr: "neutral", prop: "jangkau", facing: 1, look: 1,
      tilt: 7 + Math.sin(t * 2.5) * 3, headTilt: 6, blink: lidAt(t, 84) }, 0.93);
    sweepBroom(out, -2.35, 2.5, t * 0.4 + 0.2);
    wetFx(out, -1.6, 3.2, 1.9, 0.6);
  } else if (id === 4) {
    // Kata Opa Nus: kampung kotor tak pantas menyambut hari besar —
    // Opa menunjuk selokan penuh daun/sampah, Deni mendengar, lalu
    // Opa menunjuk ke arah baileo/gereja (hari besar).
    const point2 = ramp(u, 0.55, 0.3);
    opa(out, cam, -1.05, 3.2, { mode: "stand", expr: "neutral", prop: "tunjuk", facing: 1, look: 1,
      tilt: 3.5 + Math.sin(t * 2.2) * 1.5, headTilt: point2 > 0.5 ? -4 : 5, blink: lidAt(t, 71) }, 1.02);
    deni(out, cam, 0.75, 3.75, { mode: "stand", expr: point2 > 0.5 ? "relief" : "neutral", facing: -1, look: -1,
      tilt: -3.5, headTilt: 4, blink: lidAt(t, 72) }, 1.0, true);
    suitcaseFx(out, 1.45, 0.55, 4.05, 0.58);
    leafPileFx(out, 1.95, 0.2, 2.75, 0.95);
    trashBagFx(out, 2.35, 0.42, 3.55, 0.6);
    bucketFx(out, -1.95, 0.3, 3.7, "#2f7fc4", 0.46);
    broomFx(out, -1.62, 0.62, 3.95, 0.42, 0.95);
    if (point2 > 0.3) sparkle(out, -0.2, 2.6, 0.6, 0.55, t * 1.1);
  } else if (id === 5) {
    // Pagi: tiap keluarga berkumpul di rumah soa — duduk melingkar di
    // tikar panggung, Opa di tengah, ember/sapu menunggu di tangga.
    opa(out, cam, -0.15, -0.55, { mode: "sit", expr: "grin", prop: "ulur", facing: 1, look: 1,
      tilt: 3 + Math.sin(t * 2.0) * 1.2, blink: lidAt(t, 71) }, 0.97, false, 0.37);
    yos(out, cam, 1.35, 0.35, { mode: "sit", expr: "grin", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 73) }, 0.94, true, 0.37);
    ibu(out, cam, 0, -1.75, 0.5, { mode: "sit", expr: "neutral", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 80) }, 0.93, false, 0.37);
    bapak(out, cam, 0, 2.25, 1.35, { mode: "sit", expr: "neutral", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 100) }, 0.95, true, 0.37);
    ibu(out, cam, 3, -2.35, 1.55, { mode: "sit", expr: "grin", facing: 1, look: 1, tilt: 2.5 + sway * 0.5, blink: lidAt(t, 83) }, 0.92, false, 0.37);
    deni(out, cam, 0.65, 1.75, { mode: "sit", expr: "neutral", facing: -1, look: -1, tilt: -2.5, blink: lidAt(t, 72) }, 0.96, true, 0.37);
    anak(out, cam, -0.95, 1.95, { mode: "sit", expr: "grin", facing: 1, look: 1, tilt: 2.5, blink: lidAt(t, 74) }, 0.74, false, 0.37);
    const arrive = ramp(u, 0.1, 0.7);
    bapak(out, cam, 3, -3.6 + arrive * 1.1, 4.6 - arrive * 1.5, { mode: arrive < 0.95 ? "stroll" : "stand",
      phase: (t * 1.75) % 1, expr: "neutral", prop: "pegang", facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 103) }, 0.94);
    bucketFx(out, -3.12 + arrive * 1.1, 0.62, 4.9 - arrive * 1.5, "#c2453a", 0.44);
    bucketFx(out, 2.95, 0.62, 3.3, "#2f7fc4", 0.46);
    broomFx(out, 3.35, 0.72, 3.55, 0.36, 0.98);
  } else if (id === 6) {
    // Berdoa (telapak bertemu, kepala menunduk) lalu berunding siapa
    // membersihkan apa: Opa menunjuk ember, sapu, arah parigi bergantian.
    const pray = ramp(u, 0.05, 0.3), discuss = ramp(u, 0.48, 0.42);
    const praying = pray > 0.1 && discuss < 0.15;
    opa(out, cam, -0.2, -0.35, { mode: "sit", expr: praying ? "relief" : "grin",
      prop: praying ? "doa" : "tunjuk", facing: 1, look: 1,
      tilt: praying ? 5 : 3 + Math.sin(t * 2.4) * 2, headTilt: praying ? 10 : 2, blink: lidAt(t, 71) }, 1.0, false, 0.37);
    const folks: [number, number, boolean][] = [[1.3, 0.45, true], [-1.7, 0.55, false], [2.15, 1.5, true], [-2.3, 1.65, false]];
    folks.forEach(([fx, fz, mir], i) => {
      if (i % 2) bapak(out, cam, i, fx, fz, { mode: "sit", expr: praying ? "relief" : "grin",
        prop: praying ? "doa" : undefined, facing: mir ? -1 : 1, look: mir ? -1 : 1,
        tilt: (mir ? -3 : 3) + (praying ? (mir ? -2 : 2) : 0), headTilt: praying ? 10 : 2, blink: lidAt(t, 100 + i) }, 0.94, mir, 0.37);
      else ibu(out, cam, i, fx, fz, { mode: "sit", expr: praying ? "relief" : "grin",
        prop: praying ? "doa" : undefined, facing: mir ? -1 : 1, look: mir ? -1 : 1,
        tilt: (mir ? -3 : 3) + (praying ? (mir ? -2 : 2) : 0), headTilt: praying ? 10 : 2, blink: lidAt(t, 80 + i) }, 0.93, mir, 0.37);
    });
    deni(out, cam, 0.75, 1.85, { mode: "sit", expr: praying ? "relief" : "neutral",
      prop: praying ? "doa" : undefined, facing: -1, look: -1, tilt: -3, headTilt: praying ? 10 : 3, blink: lidAt(t, 72) }, 0.96, true, 0.37);
    // alat tugas di tengah tikar: ember, sapu, sikat — disorot bergantian
    bucketFx(out, -0.75, 0.68, 0.85, "#2f7fc4", 0.46);
    broomFx(out, 0.15, 0.78, 1.05, 0.5, 0.92);
    brushFx(out, 0.85, 0.55, 0.95, 0.3, 0.42);
    if (discuss > 0.05) {
      const targets: [number, number][] = [[-0.75, 1.25], [0.15, 1.35], [0.85, 0.85]];
      const ti = Math.min(2, Math.floor(discuss * 3));
      sparkle(out, targets[ti][0], targets[ti][1], 1.0, 0.42, t * 1.4);
    }
  } else if (id === 7) {
    // Warga berjalan beramai-ramai menuju baileo: rombongan di jalan
    // kampung mengarah ke baileo belakang, bawa ember/sapu/nampan.
    const k = ramp(u, 0, 0.95);
    opa(out, cam, -0.4, 4.8 - k * 4.6, { mode: "stroll", phase: (t * 1.65) % 1, expr: "grin", prop: "tunjuk",
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 71) }, 0.97);
    const crowd: [number, number, number][] = [[-1.6, 6.2, 0], [0.9, 6.6, 1], [-0.7, 7.8, 2], [1.7, 8.2, 3], [-1.9, 9.2, 4], [0.4, 9.6, 5]];
    crowd.forEach(([cx, cz, v], i) => {
      const z = cz - k * 4.8, x = cx + Math.sin(t * 1.4 + i * 2) * 0.08;
      if (i % 2) ibu(out, cam, v, x, z, { mode: "stroll", phase: (t * 1.85 + i * 0.25) % 1, expr: "grin",
        prop: "pegang", facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 80 + v) }, 0.94);
      else bapak(out, cam, v, x, z, { mode: "stroll", phase: (t * 1.8 + i * 0.25) % 1, expr: "neutral",
        prop: "pegang", facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 100 + v) }, 0.96);
      if (i % 3 === 0) bucketFx(out, x + 0.5, 0.62, z + 0.3, i ? "#c2453a" : "#2f7fc4", 0.44);
      if (i % 3 === 1) broomFx(out, x + 0.52, 0.8, z + 0.32, 0.3, 0.98);
    });
    yos(out, cam, 1.15, 5.4 - k * 4.6, { mode: "stroll", phase: (t * 1.8 + 0.2) % 1, expr: "grin", prop: "pegang",
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 73) }, 0.95);
    trayFx(out, 1.2, 1.12, 5.75 - k * 4.6, 0.66);
    deni(out, cam, -1.5, 5.6 - k * 4.4, { mode: "stroll", phase: (t * 1.85 + 0.5) % 1, expr: "grin", prop: "pegang",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 72) }, 0.97);
    bucketFx(out, -1.0, 0.62, 5.9 - k * 4.4, "#3f7a6e", 0.44);
  } else if (id === 8) {
    // Sepanjang jalan bernyanyi lagu bahasa setempat: mulut terbuka,
    // kepala bergoyang seirama, not musik melayang dari rombongan.
    const k = ramp(u, 0, 0.95);
    const singers: [number, number, number][] = [[-1.9, 4.4, 0], [-0.55, 3.7, 1], [0.85, 4.5, 2], [2.05, 3.9, 3], [-1.25, 5.9, 4], [0.35, 6.3, 5]];
    singers.forEach(([cx, cz, v], i) => {
      const x = cx + k * 0.9, bob = Math.abs(Math.sin(t * 3.4 + i * 1.3)) * 0.05;
      if (i % 2) ibu(out, cam, v, x, cz, { mode: "stroll", phase: (t * 1.9 + i * 0.2) % 1,
        expr: i % 4 === 1 ? "laugh" : "grin", facing: 1, look: 1,
        tilt: 3 + Math.sin(t * 3.4 + i * 1.3) * 2.4, headTilt: Math.sin(t * 3.4 + i) * 5, blink: lidAt(t, 80 + v) }, 0.97, false, bob);
      else muda(out, cam, v, x, cz, { mode: "stroll", phase: (t * 1.9 + i * 0.2) % 1,
        expr: i % 4 === 0 ? "whistle" : "laugh", facing: 1, look: 1,
        tilt: 3 + Math.sin(t * 3.4 + i * 1.3) * 2.4, headTilt: Math.sin(t * 3.4 + i) * 5, blink: lidAt(t, 120 + v) }, 0.97, false, bob);
      if (i % 2 === 0) noteMusicFx(out, x + 0.55, 2.15 + (i % 3) * 0.22, cz + 0.2, 0.34, t * 0.8 + i * 0.3);
    });
    opa(out, cam, -2.6 + k * 0.9, 5.2, { mode: "stroll", phase: (t * 1.7) % 1, expr: "laugh", prop: "ulur",
      facing: 1, look: 1, tilt: 3 + Math.sin(t * 3.4) * 2, blink: lidAt(t, 71) }, 0.95);
    noteMusicFx(out, -1.9 + k * 0.9, 2.45, 5.4, 0.4, t * 0.8 + 0.15);
  } else if (id === 9) {
    // Anak muda menari diiringi tabuhan tifa: penari berputar melangkah,
    // pemain tifa memukul kulit drum bergantian, kilau di tiap pukulan.
    const hit = Math.abs(Math.sin(t * 5.2));
    muda(out, cam, 0, -1.15, 3.6, { mode: "stand", expr: "grin", prop: "jangkau", facing: 1, look: 1,
      tilt: 6 + Math.sin(t * 5.2) * 4, headTilt: 5, blink: lidAt(t, 120) }, 1.0);
    tifaFx(out, -0.45, 0.62, 3.95, hit, 0.92, 0.06);
    muda(out, cam, 2, 0.85, 3.3, { mode: "stand", expr: "laugh", prop: "ulur", facing: -1, look: -1,
      tilt: -6 + Math.sin(t * 5.2 + 2) * 4, headTilt: 4, blink: lidAt(t, 122) }, 0.97, true);
    tifaFx(out, 0.32, 0.58, 3.7, Math.abs(Math.sin(t * 5.2 + 2)), 0.84, -0.06);
    // penari: langkah menyamping + tangan terangkat bergantian (wave)
    const dancers: [number, number, number][] = [[-2.15, 4.9, 1], [1.95, 4.8, 3], [-0.15, 5.6, 0]];
    dancers.forEach(([cx, cz, v], i) => {
      const step = Math.sin(t * 3.6 + i * 2.1);
      muda(out, cam, v, cx + step * 0.34, cz, { mode: "stroll", phase: (t * 2.2 + i * 0.33) % 1,
        expr: "laugh", prop: "ulur", facing: step > 0 ? 1 : -1, look: step > 0 ? 1 : -1,
        tilt: step * 5, headTilt: step * 4, wave: Math.sin(t * 3.6 + i * 2.1), blink: lidAt(t, 120 + v) },
        0.96, step <= 0, Math.abs(Math.cos(t * 3.6 + i * 2.1)) * 0.06);
    });
    noteMusicFx(out, -0.5, 2.2, 3.6, 0.36, t * 0.9);
    noteMusicFx(out, 1.3, 2.45, 4.2, 0.3, t * 0.9 + 0.4);
  } else if (id === 10) {
    // Ibu-ibu membawa sirih dan pinang seserahan adat: nampan di tangan
    // depan dada, berjalan beriringan, daun+pinang terlihat jelas.
    const k = ramp(u, 0, 0.95);
    yos(out, cam, -1.35 + k * 2.2, 3.9, { mode: "stroll", phase: (t * 1.75) % 1, expr: "grin", prop: "pegang",
      facing: 1, look: 1, tilt: 2.5, headTilt: 3, blink: lidAt(t, 73) }, 1.0);
    trayFx(out, -1.3 + k * 2.2, 1.18, 4.28, 0.78);
    ibu(out, cam, 1, -2.5 + k * 2.2, 4.9, { mode: "stroll", phase: (t * 1.8 + 0.3) % 1, expr: "grin", prop: "pegang",
      facing: 1, look: 1, tilt: 2.5, blink: lidAt(t, 81) }, 0.95);
    trayFx(out, -2.45 + k * 2.2, 1.14, 5.28, 0.7);
    ibu(out, cam, 4, 0.15 + k * 2.0, 5.15, { mode: "stroll", phase: (t * 1.8 + 0.6) % 1, expr: "neutral", prop: "pegang",
      facing: 1, look: 1, tilt: 2.5, blink: lidAt(t, 84) }, 0.93);
    trayFx(out, 0.2 + k * 2.0, 1.12, 5.52, 0.66);
    opa(out, cam, 2.3, 3.3, { mode: "stand", expr: "grin", prop: "ulur", facing: -1, look: -1,
      tilt: -3, blink: lidAt(t, 71) }, 0.94, true);
    sparkle(out, -1.0 + k * 2.2, 1.75, 4.4, 0.4, t * 1.2);
  } else if (id === 11) {
    // Sampai di baileo, pekerjaan dimulai: rombongan tiba di halaman,
    // Opa menunjuk arah tugas, warga menyebar bawa alat ke segala arah.
    const spread = ramp(u, 0.25, 0.65);
    opa(out, cam, -0.2, 1.9, { mode: "stand", expr: "grin", prop: "tunjuk", facing: 1, look: 1,
      tilt: 3.5 + Math.sin(t * 2.2) * 1.6, blink: lidAt(t, 71) }, 0.98);
    const workers: [number, number, number, number][] = [
      [-1.3, 3.1, -3.1, 0], [1.1, 3.3, 3.2, 1], [-0.5, 4.3, -2.2, 2], [0.7, 4.6, 2.4, 3], [-1.9, 4.9, -3.4, 4], [1.9, 5.2, 3.5, 5],
    ];
    workers.forEach(([sx, sz, tx, v], i) => {
      const x = sx + (tx - sx) * spread, z = sz + spread * (i % 2 ? 0.9 : -0.6);
      const mir = tx < sx;
      if (i % 2) ibu(out, cam, v, x, z, { mode: spread > 0.03 && spread < 0.97 ? "stroll" : "stand",
        phase: (t * 1.85 + i * 0.2) % 1, expr: "grin", prop: "pegang", facing: mir ? -1 : 1, look: mir ? -1 : 1,
        tilt: mir ? -3.5 : 3.5, blink: lidAt(t, 80 + v) }, 0.94, mir);
      else bapak(out, cam, v, x, z, { mode: spread > 0.03 && spread < 0.97 ? "stroll" : "stand",
        phase: (t * 1.8 + i * 0.2) % 1, expr: "neutral", prop: "pegang", facing: mir ? -1 : 1, look: mir ? -1 : 1,
        tilt: mir ? -3.5 : 3.5, blink: lidAt(t, 100 + v) }, 0.96, mir);
      if (i % 3 === 0) bucketFx(out, x + (mir ? -0.5 : 0.5), 0.62, z + 0.3, i ? "#c2453a" : "#2f7fc4", 0.44);
      if (i % 3 === 1) broomFx(out, x + (mir ? -0.52 : 0.52), 0.8, z + 0.32, mir ? -0.3 : 0.3, 0.98);
      if (i % 3 === 2) brushFx(out, x + (mir ? -0.45 : 0.45), 0.85, z + 0.3, 0.4, 0.4);
    });
    yos(out, cam, 0.95, 2.35, { mode: "stand", expr: "grin", prop: "pegang", facing: -1, look: -1,
      tilt: -2.5, blink: lidAt(t, 73) }, 0.94, true);
    trayFx(out, 0.9, 1.14, 2.72, 0.68);
    deni(out, cam, -1.35, 2.5, { mode: "stand", expr: "grin", prop: "pegang", facing: 1, look: 1,
      tilt: 3, blink: lidAt(t, 72) }, 0.96);
    bucketFx(out, -0.85, 0.62, 2.8, "#3f7a6e", 0.44);
  } else if (id === 12) {
    // Warga membersihkan parigi sumur tua leluhur: sikat dinding luar,
    // timba diangkat, ember berjejer, air tumpah membasahi pelataran.
    wetFx(out, 0.4, 2.1, 2.4, 0.55);
    const lift = ramp(u, 0.15, 0.6);
    bapak(out, cam, 0, -1.95, 1.55, { mode: "stand", expr: "neutral", prop: "ulur", facing: 1, look: 1,
      tilt: 5, headTilt: 5, blink: lidAt(t, 100) }, 0.98);
    ropeFx(out, 0, 2.48, 1.35 + lift * 0.75, 0.15);
    timbaFx(out, 0, 0.95 + lift * 0.75, 0.15, lift > 0.35, 0.52);
    ibu(out, cam, 0, 1.85, 1.7, { mode: "stand", expr: "neutral", prop: "jangkau", facing: -1, look: -1,
      tilt: -7 + Math.sin(t * 3.0) * 3, headTilt: 6, blink: lidAt(t, 80) }, 0.96, true);
    brushFx(out, 1.28 + Math.sin(t * 3.0) * 0.09, 0.82, 1.35, -0.5 + Math.sin(t * 3.0) * 0.16, 0.44);
    ibu(out, cam, 3, -2.55, 3.1, { mode: "stand", expr: "neutral", prop: "jangkau", facing: 1, look: 1,
      tilt: 7 + Math.sin(t * 2.6 + 1) * 3, headTilt: 6, blink: lidAt(t, 83) }, 0.93);
    sweepBroom(out, -2.0, 3.1, t * 0.4 + 0.3);
    deni(out, cam, 2.65, 3.3, { mode: "stroll", phase: (t * 1.85) % 1, expr: "grin", prop: "pegang",
      facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 72) }, 0.96, true);
    bucketFx(out, 2.15, 0.62, 3.6, "#2f7fc4", 0.46);
    opa(out, cam, -0.85, 3.9, { mode: "stand", expr: "grin", prop: "tunjuk", facing: 1, look: 1,
      tilt: 3.5, blink: lidAt(t, 71) }, 0.94);
  } else if (id === 13) {
    // Air ditimba (timba naik penuh, tumpah), lumut dinding dikerok:
    // kerokan bergerak, gumpalan lumut jatuh, petak dinding bersih muncul.
    const lift = ramp(u, 0.05, 0.5), scrape = ramp(u, 0.2, 0.7);
    bapak(out, cam, 1, -1.75, 1.35, { mode: "stand", expr: "neutral", prop: "ulur", facing: 1, look: 1,
      tilt: 5, headTilt: 4, blink: lidAt(t, 101) }, 1.0);
    ropeFx(out, 0, 2.48, 1.5 + lift * 0.62, 0.2);
    timbaFx(out, 0, 1.08 + lift * 0.62, 0.2, lift > 0.3, 0.56);
    if (lift > 0.55) pourFx(out, 0.32, 1.55 + lift * 0.62, 0.95, 0.35, 0.75, t, 7);
    ibu(out, cam, 2, 1.95, 1.85, { mode: "stand", expr: "neutral", prop: "jangkau", facing: -1, look: -1,
      tilt: -8 + Math.sin(t * 3.4) * 3.5, headTilt: 7, blink: lidAt(t, 82) }, 1.0, true);
    scraperFx(out, 1.32 + Math.sin(t * 3.4) * 0.1, 0.72 + Math.cos(t * 3.4) * 0.07, 1.42, -0.55 + Math.sin(t * 3.4) * 0.14, 0.46);
    // lumut jatuh dari titik kerok
    for (let i = 0; i < 6; i++) {
      const fall = (t * 1.5 + i / 6) % 1;
      out.fx.push({ key: "mossfall31", cw: 60, ch: 50, draw: (p) => p.ell(30, 25, 22, 15, "#5d7a4a", 4),
        x: 1.3 + Math.sin(i * 7.7) * 0.16, y: 0.78 - fall * 0.62, z: 1.5, w: 0.13, h: 0.1, soft: true });
    }
    // petak bersih terang membesar di dinding sumur sisi kanan
    const cleanS = 0.3 + scrape * 0.75;
    out.fx.push({ key: "clean31_" + q(scrape, 12), cw: 260, ch: 300, draw: (p) => {
      p.ell(130, 150, 112, 132, "rgba(232,224,204,0.92)", 0);
      p.ell(105, 120, 66, 84, "rgba(247,242,226,0.95)", 0);
    }, x: 1.08, y: 0.66, z: 0.92, w: cleanS, h: cleanS * 1.15, soft: true });
    if (scrape > 0.6) sparkle(out, 1.15, 1.05, 1.25, 0.42, t * 1.3);
    deni(out, cam, -2.5, 3.2, { mode: "stand", expr: "grin", prop: ["ember", 0.12], facing: 1, look: 1,
      tilt: 4, headTilt: 4, blink: lidAt(t, 72) }, 0.95);
    wetFx(out, 0.9, 2.3, 2.0, 0.4);
  } else if (id === 14) {
    // Rumah-rumah tua tiap soa disapu dan dirapikan: sapu halaman,
    // lap jendela, angkat pot, tumpukan daun diangkut.
    wetFx(out, -1.4, 3.4, 2.0, 0.5);
    ibu(out, cam, 4, -2.15, 3.2, { mode: "stand", expr: "neutral", prop: "jangkau", facing: 1, look: 1,
      tilt: 7 + Math.sin(t * 2.6) * 3, headTilt: 6, blink: lidAt(t, 84) }, 0.97);
    sweepBroom(out, -1.6, 3.2, t * 0.42);
    leafPileFx(out, -0.75, 0.22, 3.75, 0.85);
    bapak(out, cam, 2, 1.55, 2.35, { mode: "stand", expr: "neutral", prop: "ulur", facing: -1, look: -1,
      tilt: -4 + Math.sin(t * 3.1) * 2.5, headTilt: -3, blink: lidAt(t, 102) }, 0.97, true);
    brushFx(out, 0.98 + Math.sin(t * 3.1) * 0.1, 1.85 + Math.cos(t * 3.1) * 0.09, 2.0, -0.4, 0.42);
    sparkle(out, 0.95, 2.15, 1.8, 0.4, t * 1.2);
    const carry = ramp(u, 0.15, 0.75);
    deni(out, cam, -0.4 + carry * 2.3, 4.9 - carry * 0.6, { mode: "stroll", phase: (t * 1.85) % 1, expr: "grin",
      prop: "pegang", facing: 1, look: 1, tilt: 4, blink: lidAt(t, 72) }, 0.96);
    trashBagFx(out, 0.12 + carry * 2.3, 0.72, 5.2 - carry * 0.6, 0.62);
    ibu(out, cam, 1, 2.85, 4.2, { mode: "stand", expr: "grin", prop: "pegang", facing: -1, look: -1,
      tilt: -3.5, blink: lidAt(t, 81) }, 0.93, true);
    bucketFx(out, 2.35, 0.62, 4.5, "#2f7fc4", 0.44);
    anak(out, cam, -3.15, 4.7, { mode: "stroll", phase: (t * 2.1) % 1, expr: "grin", prop: "pegang",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 74) }, 0.76);
    bucketFx(out, -2.68, 0.5, 5.0, "#3f7a6e", 0.36);
  } else if (id === 15) {
    // Batu teung dibersihkan satu per satu: siram ember ke batu tengah,
    // sikat batu kiri, batu kanan sudah bersih berkilau. Kamera pan deret.
    const pourK = 0.3 + 0.7 * ramp(u, 0.05, 0.35);
    deni(out, cam, -0.55, 2.15, { mode: "stand", expr: "neutral", prop: ["ember", pourK], facing: 1, look: 1,
      tilt: 6, headTilt: 7, blink: lidAt(t, 72) }, 1.0);
    pourFx(out, -0.08, 1.02, 0.42, 0.55, 1.45, t);
    wetFx(out, 0.45, 1.55, 1.7, 0.75);
    ibu(out, cam, 0, -2.15, 1.95, { mode: "stand", expr: "neutral", prop: "jangkau", facing: 1, look: 1,
      tilt: 8 + Math.sin(t * 3.2) * 3, headTilt: 7, blink: lidAt(t, 80) }, 0.96);
    brushFx(out, -1.55 + Math.sin(t * 3.2) * 0.09, 0.68 + Math.cos(t * 3.2) * 0.06, 1.45, 0.45, 0.44);
    opa(out, cam, 1.95, 2.3, { mode: "stand", expr: "grin", prop: "ulur", facing: -1, look: -1,
      tilt: -3.5, headTilt: 4, blink: lidAt(t, 71) }, 0.95, true);
    bucketFx(out, 1.45, 0.3, 2.65, "#2f7fc4", 0.46);
    sparkle(out, 1.35, 1.05, 0.95, 0.46, t * 1.3);
    sparkle(out, 2.7, 0.95, 0.9, 0.38, t * 1.3 + 0.4);
    yos(out, cam, -3.05, 2.9, { mode: "stand", expr: "grin", prop: "pegang", facing: 1, look: 1,
      tilt: 2.5, blink: lidAt(t, 73) }, 0.92);
    trayFx(out, -3.0, 1.12, 3.28, 0.62);
  } else if (id === 16) {
    // Jalan disapu, selokan dikeruk, sampah diangkut bersama — tiga
    // pekerjaan sekaligus dalam satu pan lebar.
    wetFx(out, -1.8, 3.8, 2.4, 0.8); wetFx(out, 0.6, 2.6, 1.9, 0.5);
    ibu(out, cam, 2, -2.5, 3.5, { mode: "stand", expr: "neutral", prop: "jangkau", facing: 1, look: 1,
      tilt: 7 + Math.sin(t * 2.6) * 3, headTilt: 6, blink: lidAt(t, 82) }, 0.96);
    sweepBroom(out, -1.95, 3.5, t * 0.42);
    leafPileFx(out, -1.15, 0.22, 4.05, 0.9);
    const dig = Math.sin(t * 2.7) * 0.5 + 0.5;
    bapak(out, cam, 0, 0.95, 2.9, { mode: "stand", expr: "neutral", prop: ["cangkul", q(0.18 + dig * 0.8, 40)],
      facing: 1, look: 1, tilt: 5 + dig * 7, headTilt: 6, blink: lidAt(t, 100) }, 1.0);
    hoeFx(out, 1.62, 0.72, 3.35, dig);
    if (dig > 0.8) for (let i = 0; i < 6; i++) {
      const fall = (t * 2.4 + i / 6) % 1;
      out.fx.push({ key: "clod31", cw: 44, ch: 44, draw: (p) => p.ell(22, 22, 13, 10, "#5a4a36", 3),
        x: 2.05 + Math.sin(i * 9.1) * 0.2, y: 0.18 + Math.sin(fall * Math.PI) * 0.36, z: 3.4, w: 0.1, h: 0.09, soft: true });
    }
    const haul = ramp(u, 0.05, 0.9);
    deni(out, cam, 2.9 - haul * 1.6, 5.0 - haul * 1.1, { mode: "stroll", phase: (t * 1.8) % 1, expr: "grin",
      prop: "pegang", facing: -1, look: -1, tilt: -4, blink: lidAt(t, 72) }, 0.96, true);
    trashBagFx(out, 2.38 - haul * 1.6, 0.72, 5.3 - haul * 1.1, 0.64);
    ibu(out, cam, 5, -0.55, 5.1, { mode: "stand", expr: "neutral", prop: "jangkau", facing: 1, look: 1,
      tilt: 7 + Math.sin(t * 2.4 + 2) * 3, headTilt: 6, blink: lidAt(t, 85) }, 0.93);
    sweepBroom(out, 0.0, 5.1, t * 0.4 + 0.5);
    anak(out, cam, -3.3, 5.4, { mode: "stroll", phase: (t * 2.1) % 1, expr: "grin", prop: "pegang",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 74) }, 0.76);
    bucketFx(out, -2.85, 0.5, 5.7, "#c2453a", 0.38);
  } else if (id === 17) {
    // Tidak ada yang dibayar, semua turun: anak-ibu-bapak-opa kerja
    // bareng, tangan kosong dari upah, senyum, angkat karung bersama.
    wetFx(out, -0.4, 3.9, 2.6, 0.7);
    const liftK = 0.5 + Math.sin(t * 2.2) * 0.5;
    bapak(out, cam, 1, -1.35, 3.6, { mode: "stand", expr: "grin", prop: "pegang", facing: 1, look: 1,
      tilt: 5 + liftK * 3, headTilt: 4, blink: lidAt(t, 101) }, 0.98);
    deni(out, cam, 0.15, 3.75, { mode: "stand", expr: "grin", prop: "pegang", facing: -1, look: -1,
      tilt: -5 - liftK * 3, headTilt: 4, blink: lidAt(t, 72) }, 0.98, true);
    trashBagFx(out, -0.6, 0.55 + liftK * 0.3, 4.05, 0.78);
    ibu(out, cam, 0, 1.75, 3.1, { mode: "stand", expr: "neutral", prop: "jangkau", facing: -1, look: -1,
      tilt: -7 + Math.sin(t * 2.6) * 3, headTilt: 6, blink: lidAt(t, 80) }, 0.95, true);
    sweepBroom(out, 1.2, 3.1, t * 0.42 + 0.2, true);
    opa(out, cam, -2.65, 4.6, { mode: "stand", expr: "grin", prop: ["ember", 0.15], facing: 1, look: 1,
      tilt: 4, headTilt: 4, blink: lidAt(t, 71) }, 0.94);
    anak(out, cam, 2.55, 4.7, { mode: "stroll", phase: (t * 2.1) % 1, expr: "grin", prop: "pegang",
      facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 74) }, 0.76, true);
    bucketFx(out, 2.1, 0.5, 5.0, "#3f7a6e", 0.38);
    yos(out, cam, -0.35, 5.5, { mode: "stand", expr: "grin", prop: "pegang", facing: 1, look: 1,
      tilt: 2.5 + sway * 0.5, blink: lidAt(t, 73) }, 0.92);
    trayFx(out, -0.3, 1.12, 5.88, 0.62);
    heart(out, -0.6, 2.35 + Math.sin(t * 2.0) * 0.05, 3.4, 0.44, t * 0.9);
  } else if (id === 18) {
    // Kata Opa: yang dicuci bukan cuma sumur dan jalan — Opa bicara di
    // halaman baileo bersih, Deni+warga mendengar, batu teung berkilau.
    opa(out, cam, -0.85, 2.7, { mode: "stand", expr: "grin", prop: "ulur", facing: 1, look: 1,
      tilt: 3.5 + Math.sin(t * 2.0) * 1.5, blink: lidAt(t, 71) }, 1.02);
    deni(out, cam, 0.75, 3.15, { mode: "stand", expr: "neutral", facing: -1, look: -1,
      tilt: -3.5, headTilt: 4, blink: lidAt(t, 72) }, 1.0, true);
    yos(out, cam, 1.85, 3.7, { mode: "stand", expr: "grin", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 73) }, 0.93, true);
    ibu(out, cam, 3, -2.15, 3.6, { mode: "stand", expr: "neutral", facing: 1, look: 1,
      tilt: 3 + sway * 0.5, blink: lidAt(t, 83) }, 0.92);
    bapak(out, cam, 2, 2.65, 2.7, { mode: "stand", expr: "neutral", facing: -1, look: -1,
      tilt: -3 + sway * 0.5, blink: lidAt(t, 102) }, 0.94, true);
    sparkle(out, -1.35, 1.0, 0.95, 0.42, t * 1.2);
    sparkle(out, 1.35, 1.05, 0.95, 0.42, t * 1.2 + 0.4);
    heart(out, -0.05, 2.4 + Math.sin(t * 2.0) * 0.05, 2.5, 0.42, t * 0.9);
  } else if (id === 19) {
    // Hati dibersihkan dari dendam: dua warga berjabat tangan erat,
    // yang lain tersenyum, Opa merangkul bahu, hati kecil melayang.
    const shake = ramp(u, 0.18, 0.4);
    bapak(out, cam, 0, -0.95 + shake * 0.22, 3.6, { mode: "stand", expr: shake > 0.5 ? "grin" : "neutral",
      prop: "ulur", facing: 1, look: 1, tilt: 4, headTilt: 3, blink: lidAt(t, 100) }, 1.0);
    bapak(out, cam, 3, 0.95 - shake * 0.22, 3.75, { mode: "stand", expr: shake > 0.5 ? "grin" : "neutral",
      prop: "ulur", facing: -1, look: -1, tilt: -4, headTilt: 3, blink: lidAt(t, 103) }, 1.0, true);
    if (shake > 0.55) {
      heart(out, 0, 2.25 + Math.sin(t * 2.2) * 0.06, 3.55, 0.52, t * 0.9);
      sparkle(out, 0, 1.55, 3.85, 0.4, t * 1.3);
    }
    opa(out, cam, -2.15, 4.3, { mode: "stand", expr: "grin", prop: "ulur", facing: 1, look: 1,
      tilt: 3.5, blink: lidAt(t, 71) }, 0.95);
    yos(out, cam, 2.2, 4.45, { mode: "stand", expr: "grin", prop: "pegang", facing: -1, look: -1,
      tilt: -3, blink: lidAt(t, 73) }, 0.93, true);
    trayFx(out, 2.15, 1.12, 4.83, 0.62);
    deni(out, cam, 0.1, 5.35, { mode: "stand", expr: "grin", facing: 1, look: 1,
      tilt: 2.5 + sway * 0.5, blink: lidAt(t, 72) }, 0.95);
    ibu(out, cam, 1, -1.7, 5.5, { mode: "stand", expr: "grin", facing: 1, look: 1,
      tilt: 3 + sway * 0.5, blink: lidAt(t, 81) }, 0.92);
    anak(out, cam, 1.55, 5.7, { mode: "stand", expr: "grin", facing: -1, look: -1,
      tilt: -2.5 + Math.sin(t * 3.2) * 1.5, blink: lidAt(t, 74) }, 0.76, true);
  } else if (id === 20) {
    // Sore: makan bersama di depan baileo — tikar panjang, warga duduk
    // dua sisi menyantap, Opa menuang minuman, anak mengambil lauk.
    picnicFx(out, 0, 0.55, 3.6, 4.0);
    opa(out, cam, -2.35, 2.9, { mode: "sit", expr: "grin", prop: "ulur", facing: 1, look: 1,
      tilt: 3.5, blink: lidAt(t, 71) }, 0.96, false, 0.05);
    yos(out, cam, 2.4, 3.0, { mode: "sit", expr: "grin", prop: "jangkau", facing: -1, look: -1,
      tilt: -5, headTilt: 4, blink: lidAt(t, 73) }, 0.94, true, 0.05);
    deni(out, cam, -1.25, 2.55, { mode: "sit", expr: "grin", prop: "jangkau", facing: 1, look: 1,
      tilt: 5, headTilt: 4, blink: lidAt(t, 72) }, 0.95, false, 0.05);
    ibu(out, cam, 0, 1.3, 2.6, { mode: "sit", expr: "grin", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 80) }, 0.93, true, 0.05);
    bapak(out, cam, 1, -2.9, 4.35, { mode: "sit", expr: "grin", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 101) }, 0.94, false, 0.05);
    ibu(out, cam, 4, 2.95, 4.45, { mode: "sit", expr: "neutral", prop: "jangkau", facing: -1, look: -1,
      tilt: -5, headTilt: 4, blink: lidAt(t, 84) }, 0.92, true, 0.05);
    anak(out, cam, 0.15, 4.95, { mode: "sit", expr: "laugh", prop: "jangkau", facing: 1, look: 1,
      tilt: 4, headTilt: 4, blink: lidAt(t, 74) }, 0.76, false, 0.05);
    muda(out, cam, 1, -0.85, 5.35, { mode: "sit", expr: "grin", facing: 1, look: 1, tilt: 2.5, blink: lidAt(t, 121) }, 0.92, false, 0.05);
    lampGlowFx(out, 0, 2.9, 0.4, 2.2);
  } else if (id === 21) {
    // Kampung tadinya kotor sekarang bersih terang: aerial golden,
    // jalan basah berkilau, lampu Natal menyala, warga berjalan santai.
    wetFx(out, 0, 3.5, 3.2, 0.25); wetFx(out, -0.5, -1.5, 2.6, 0.15);
    const k = ramp(u, 0, 0.95);
    opa(out, cam, -0.8 + k * 1.4, 3.4, { mode: "stroll", phase: (t * 1.65) % 1, expr: "grin", prop: "ulur",
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 71) }, 0.95);
    deni(out, cam, 0.6 + k * 1.2, 4.4, { mode: "stroll", phase: (t * 1.8 + 0.3) % 1, expr: "grin",
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 72) }, 0.96);
    ibu(out, cam, 2, -1.9, 1.8 - k * 1.6, { mode: "stroll", phase: (t * 1.8) % 1, expr: "grin", prop: "pegang",
      facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 82) }, 0.93);
    anak(out, cam, 1.8 - k * 1.8, 6.0, { mode: "stroll", phase: (t * 2.15) % 1, expr: "laugh",
      facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 74) }, 0.76, true);
    sparkle(out, -2.6, 2.6, -4.5, 0.7, t * 1.0);
    sparkle(out, 2.8, 3.0, -6.5, 0.7, t * 1.0 + 0.4);
    sparkle(out, 0.2, 0.6, 2.2, 0.6, t * 1.2);
    lampGlowFx(out, -3.4, 3.2, -7.5, 2.4);
    lampGlowFx(out, 4.6, 3.4, -6.2, 2.4);
  } else if (id === 22) {
    // Malam Natal: lonceng gereja berayun berbunyi, warga berdatangan
    // ke halaman gereja, pohon Natal menyala, bintang+bulan.
    const swing = Math.sin(t * 3.6) * 0.42;
    bellFx(out, -2.9, 4.72, -3.15, swing, 0.92);
    soundWaveFx(out, -2.9, 4.72, -2.7, t * 0.55, 2.0);
    moonFx(out, 5.6, 6.4, -9, 1.15);
    for (let i = 0; i < 7; i++) starFx(out, -6 + i * 1.9, 6.8 + (i % 3) * 0.9, -11, 0.34, t * 0.7 + i * 0.23);
    const arrive = ramp(u, 0.05, 0.85);
    opa(out, cam, -1.6 + arrive * 1.1, 5.6 - arrive * 2.2, { mode: "stroll", phase: (t * 1.65) % 1, expr: "grin",
      prop: "ulur", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 71) }, 0.96);
    yos(out, cam, 0.3 + arrive * 0.8, 6.2 - arrive * 2.4, { mode: "stroll", phase: (t * 1.75 + 0.2) % 1, expr: "grin",
      prop: "pegang", facing: 1, look: 1, tilt: 2.5, blink: lidAt(t, 73) }, 0.94);
    trayFx(out, 0.35 + arrive * 0.8, 1.12, 6.58 - arrive * 2.4, 0.62);
    deni(out, cam, 1.9 - arrive * 0.7, 5.4 - arrive * 1.9, { mode: "stroll", phase: (t * 1.85 + 0.4) % 1, expr: "grin",
      facing: -1, look: -1, tilt: -3, blink: lidAt(t, 72) }, 0.96, true);
    ibu(out, cam, 1, -2.9 + arrive * 1.3, 6.8 - arrive * 2.0, { mode: "stroll", phase: (t * 1.8) % 1, expr: "grin",
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 81) }, 0.92);
    anak(out, cam, 2.9 - arrive * 1.2, 6.6 - arrive * 2.1, { mode: "stroll", phase: (t * 2.15) % 1, expr: "laugh",
      facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 74) }, 0.76, true);
    lampGlowFx(out, 4.3, 2.6, -1.2, 2.6);
    lampGlowFx(out, 0.6, 2.6, -3.2, 2.2);
  } else if (id === 23) {
    // Dari pelabuhan sirene kapal dibunyikan serempak: gelombang suara
    // keluar dari cerobong kapal, warga di dermaga menengok ke kapal.
    soundWaveFx(out, -2.6, 8.6, -16.4, t * 0.6, 4.6);
    soundWaveFx(out, 4.69, 10.55, -16.6, t * 0.6 + 0.5, 2.6);
    moonFx(out, -7.5, 7.6, -14, 1.2);
    for (let i = 0; i < 7; i++) starFx(out, -7 + i * 2.3, 8.6 + (i % 3) * 1.0, -16, 0.36, t * 0.7 + i * 0.21);
    deni(out, cam, -1.1, 5.6, { mode: "stand", expr: "shock", prop: "tunjuk", facing: 1, look: 1,
      tilt: 3.5, headTilt: -5, blink: lidAt(t, 72) }, 0.98, false, 0.32);
    opa(out, cam, 0.35, 6.1, { mode: "stand", expr: "grin", prop: "ulur", facing: -1, look: -1,
      tilt: -3, headTilt: -4, blink: lidAt(t, 71) }, 0.96, true, 0.32);
    ibu(out, cam, 2, 1.85, 5.5, { mode: "stand", expr: "grin", facing: -1, look: -1,
      tilt: -3, headTilt: -4, blink: lidAt(t, 82) }, 0.93, true, 0.32);
    anak(out, cam, -2.35, 6.3, { mode: "stand", expr: "laugh", prop: "tunjuk", facing: 1, look: 1,
      tilt: 3.5 + Math.sin(t * 3.4) * 1.8, headTilt: -5, blink: lidAt(t, 74) }, 0.76, false, 0.32);
    bapak(out, cam, 1, 3.15, 6.4, { mode: "stand", expr: "neutral", facing: -1, look: -1,
      tilt: -3 + sway * 0.5, headTilt: -4, blink: lidAt(t, 101) }, 0.94, true, 0.32);
    lampGlowFx(out, 0, 4.1, 5.9, 2.4);
    lampGlowFx(out, -6.5, 4.1, 5.9, 2.0);
  } else if (id === 24) {
    // Deni baru paham: Natal disambut bukan cuma lampu — Deni tersenyum
    // menatap kampung bersih berlampu, Opa di samping, hati melayang.
    deni(out, cam, -0.55, 3.3, { mode: "stand", expr: "relief", prop: "pegang", facing: 1, look: 1,
      tilt: 2.5 + sway * 0.5, headTilt: -3, blink: lidAt(t, 72) }, 1.04);
    opa(out, cam, 0.95, 3.7, { mode: "stand", expr: "grin", prop: "ulur", facing: -1, look: -1,
      tilt: -3, blink: lidAt(t, 71) }, 0.98, true);
    yos(out, cam, -2.05, 4.2, { mode: "stand", expr: "grin", prop: "pegang", facing: 1, look: 1,
      tilt: 2.5, blink: lidAt(t, 73) }, 0.93);
    trayFx(out, -2.0, 1.12, 4.58, 0.62);
    anak(out, cam, 2.05, 4.5, { mode: "stand", expr: "grin", facing: -1, look: -1,
      tilt: -2.5 + Math.sin(t * 3.2) * 1.5, blink: lidAt(t, 74) }, 0.76, true);
    heart(out, 0.2, 2.55 + Math.sin(t * 2.0) * 0.06, 3.1, 0.5, t * 0.9);
    sparkle(out, -1.6, 2.3, 1.6, 0.5, t * 1.1);
    sparkle(out, 1.9, 2.7, 1.2, 0.46, t * 1.1 + 0.4);
    lampGlowFx(out, 4.3, 2.6, -1.2, 2.8);
    moonFx(out, 4.9, 5.6, -8, 0.95);
    for (let i = 0; i < 5; i++) starFx(out, -4.5 + i * 2.0, 5.9 + (i % 2) * 0.8, -10, 0.32, t * 0.7 + i * 0.27);
  } else if (id === 25) {
    // Penutup sesuai cerita: kampung dicuci bersih luar dan dalam —
    // warga berkumpul di halaman baileo berlampu, batu teung berkilau,
    // Deni+Opa+Yos di tengah, kamera mundur-naik. Tanpa slogan tetap.
    opa(out, cam, -0.75, 3.1, { mode: "stand", expr: "relief", prop: "ulur", facing: 1, look: 1,
      tilt: 2.5 + sway * 0.6, blink: lidAt(t, 71) }, 0.98);
    deni(out, cam, 0.45, 3.45, { mode: "stand", expr: "relief", facing: 1, look: 1,
      tilt: 2.2 + sway * 0.6, blink: lidAt(t, 72) }, 0.98);
    yos(out, cam, 1.55, 3.15, { mode: "stand", expr: "grin", prop: "pegang", facing: -1, look: -1,
      tilt: -2.5 + sway * 0.6, blink: lidAt(t, 73) }, 0.94, true);
    trayFx(out, 1.5, 1.12, 3.53, 0.64);
    ibu(out, cam, 0, -2.2, 3.9, { mode: "stand", expr: "grin", prop: "pegang", facing: 1, look: 1,
      tilt: 2.5 + sway * 0.6, blink: lidAt(t, 80) }, 0.93);
    bucketFx(out, -1.72, 0.62, 4.2, "#2f7fc4", 0.44);
    bapak(out, cam, 1, 2.7, 4.1, { mode: "stand", expr: "grin", facing: -1, look: -1,
      tilt: -2.5 + sway * 0.6, blink: lidAt(t, 101) }, 0.94, true);
    anak(out, cam, -1.55, 4.9, { mode: "stand", expr: "laugh", facing: 1, look: 1,
      tilt: 2.5 + Math.sin(t * 3.2) * 1.6, blink: lidAt(t, 74) }, 0.76);
    muda(out, cam, 1, 1.15, 5.15, { mode: "stand", expr: "grin", facing: -1, look: -1,
      tilt: -2.5 + sway * 0.6, blink: lidAt(t, 121) }, 0.92, true);
    ibu(out, cam, 4, -3.3, 3.2, { mode: "stroll", phase: (t * 1.75) % 1, expr: "grin", prop: "pegang",
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 84) }, 0.92);
    heart(out, -0.15, 2.65 + Math.sin(t * 2.0) * 0.06, 2.7, 0.56, t * 0.9);
    sparkle(out, -1.35, 1.05, 0.95, 0.46, t * 1.2);
    sparkle(out, 1.35, 1.1, 0.95, 0.46, t * 1.2 + 0.4);
    lampGlowFx(out, 0, 3.4, -2.2, 3.0);
    moonFx(out, 6.2, 6.8, -11, 1.1);
    for (let i = 0; i < 8; i++) starFx(out, -7 + i * 2.0, 7.4 + (i % 3) * 0.9, -13, 0.36, t * 0.7 + i * 0.19);
    wetFx(out, 0, 4.6, 3.0, 0.2);
  }
  return out;
};
export { FPS };
