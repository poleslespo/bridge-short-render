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


// ---------------- tokoh Ep.26 (bean-head, outline plum #241726 dari toon.ts) ----------------
// AUDIT TARGET (aturan user): setiap aksi WAJIB mengenai subjek baris naskah
// yang sedang diucapkan dan subjek bereaksi (air kena api -> api mengecil +
// steam; berkas senter ujungnya di titik api; probe meter di retakan; lensa
// kaca pembesar tepat di atas residu; georadar di atas tanah retakan).
// Offset prop dari pusat kartu tokoh (skala 1, mirror membalik x):
// senter ujung (+0.40, 0.98) | meter probe (+0.42, 0.62) | antena loop
// (+0.42, 0.92) | kaca lensa (+0.28, 1.38) | tunjuk tangan (+0.40, 1.20) |
// siram corong (+0.42, 0.82) | ember pusat (0, bibir 0.88).
const SUAMI: Outfit = { jacket: "#1f7a72", pants: "#3b3f52", boots: "#4a3426", hat: "peci", skin: "#f5c9a0", belt: null };
const ISTRI: Outfit = { jacket: "#7b4a8c", dress: "#8c5aa0", gamis: true, hijab: "#e8d8f0", pants: "#5a3b6e", boots: "#4a3426", skin: "#ffe2c2" };
const PENELITI: Outfit = { jacket: "#3f6fb5", vest: "#f08a2c", pants: "#37404d", boots: "#2b2b33", hat: "cap", cap: "#e2453c", skin: "#c99067", belt: null };
const PENELITI_P: Outfit = { jacket: "#2f7a72", dress: "#3f8c82", gamis: true, hijab: "#f2e3c2", vest: "#f08a2c", pants: "#37404d", boots: "#2b2b33", skin: "#ffe2c2" };
const KETUA: Outfit = { jacket: "#e8e2d2", vest: "#f08a2c", pants: "#37404d", boots: "#2b2b33", hat: "cap", cap: "#3f6fb5", skin: "#f5c9a0", belt: null };
const BPBD: Outfit = { jacket: "#d96c1f", pants: "#37404d", boots: "#2b2b33", hat: "cap", cap: "#b84a12", skin: "#c99067", belt: null };
const TETANGGA_L: Outfit = { jacket: "#b5653f", pants: "#4a4a3a", boots: "#4a3426", hat: "peci", skin: "#c99067", belt: null };
const TETANGGA_P: Outfit = { jacket: "#a84a6e", dress: "#c25a7a", gamis: true, hijab: "#f7e8ee", pants: "#5a3b4a", boots: "#4a3426", skin: "#ffe2c2" };
const WARGA: Outfit = { jacket: "#5d7a3a", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#37404d", skin: "#f5c9a0", belt: null };

type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false) => {
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  blob(out, x, y, z, scale);
};
const suami = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 1, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 11, o: SUAMI, okey: "suami" }, x, y, z, fo, scale, mirror);
const istri = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.97, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 12, o: ISTRI, okey: "istri" }, x, y, z, fo, scale, mirror);
const peneliti = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 1, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 13, o: PENELITI, okey: "peneliti" }, x, y, z, fo, scale, mirror);
const penelitiP = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.96, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 14, o: PENELITI_P, okey: "penelitiP" }, x, y, z, fo, scale, mirror);
const ketua = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 1.02, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 15, o: KETUA, okey: "ketua" }, x, y, z, fo, scale, mirror);
const bpbd = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 1, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 16, o: BPBD, okey: "bpbd" }, x, y, z, fo, scale, mirror);
const tetanggaL = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.98, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 17, o: TETANGGA_L, okey: "tetanggaL" }, x, y, z, fo, scale, mirror);
const tetanggaP = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.95, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 18, o: TETANGGA_P, okey: "tetanggaP" }, x, y, z, fo, scale, mirror);
const warga = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.98, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 19, o: WARGA, okey: "warga" }, x, y, z, fo, scale, mirror);

/** api berlapis bergerak: 7 lidah (merah->oranye->kuning->putih-kuning),
 *  pangkal lebar, ujung bergoyang beda fase — bukan ikon lidah tunggal. */
export const drawFlame = (p: Pen, phase: number, seed = 0) => {
  const tongue = (cx: number, base: number, w: number, h: number, sway: number, col: string, ol = 4) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push([cx - w * Math.sin(Math.PI * Math.min(1, u * 1.12)) * (1 - u * 0.6) + sway * u * u, base - h * u]); }
    for (let i = 12; i >= 0; i--) { const u = i / 12; pts.push([cx + w * Math.sin(Math.PI * Math.min(1, u * 1.12)) * (1 - u * 0.6) + sway * u * u, base - h * u]); }
    p.poly(pts, col, ol);
  };
  const s = (k: number) => Math.sin(phase * Math.PI * 2 + seed * 1.7 + k) * 24;
  tongue(150, 296, 104, 262, s(0), "#d93a14");
  tongue(96, 296, 62, 196, s(2.1), "#e85d17");
  tongue(206, 296, 58, 182, s(4.2), "#e85d17");
  tongue(126, 296, 56, 214, s(1.1), "#f07a1f");
  tongue(178, 296, 50, 196, s(3.3), "#f59a1f");
  tongue(150, 296, 44, 158, s(0.6) * 0.8, "#f5b81f");
  tongue(150, 296, 22, 92, s(2.8) * 0.6, "#ffedb0", 3);
};
const drawGlow = (p: Pen) => {
  const g = p.g.createRadialGradient(150, 190, 8, 150, 190, 148);
  g.addColorStop(0, "rgba(255,166,60,0.55)");
  g.addColorStop(0.45, "rgba(255,110,40,0.28)");
  g.addColorStop(1, "rgba(255,90,30,0)");
  p.g.fillStyle = g;
  p.g.fillRect(0, 0, 300, 300);
};
/** hangus tak beraturan (billboard/flat): bercak bergerigi hitam-cokelat + abu */
const drawChar = (p: Pen, seed: number) => {
  const blobPts2: [number, number][] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const w = 0.5 + 0.62 * Math.abs(Math.sin(seed * 12.9 + i * 2.39));
    blobPts2.push([150 + Math.cos(a) * 132 * w, 150 + Math.sin(a) * 96 * w]);
  }
  p.poly(blobPts2, "#2b211b", 5);
  for (let i = 0; i < 9; i++) {
    const x = 80 + ((i * 53 + seed * 31) % 140), y = 95 + ((i * 37 + seed * 17) % 105);
    p.ell(x, y, 13 + (i % 3) * 7, 8 + (i % 2) * 5, i % 2 ? "#57453a" : "#17100c", 0);
  }
};
const flame = (out: Stage, t: number, x: number, y: number, z: number, w: number, k = 1, seed = 0, char = true) => {
  if (k <= 0.03) return;
  const ph = q((t * 2.7 + seed * 0.37) % 1, 24);
  // glow di belakang api (bloom emissive terbantu), hangus di pangkal
  out.fx.push({ key: "glow", cw: 300, ch: 300, draw: drawGlow, x, y: y + 0.42 * w * k, z: z - 0.04, w: w * 1.75 * k, h: w * 1.75 * k, soft: true });
  if (char) out.fx.push({ key: `char${seed}`, cw: 300, ch: 300, draw: (p) => drawChar(p, seed + 2), x, y: y + 0.02, z, w: w * 0.95, h: w * 0.62, flat: true, rot: seed * 0.7 });
  out.fx.push({ key: `flame${seed}|${ph}`, cw: 300, ch: 300, draw: (p) => drawFlame(p, ph, seed), x, y: y + 0.5 * w * k, z, w: w * (0.55 + 0.45 * k), h: w * k });
};
const drawSmoke = (p: Pen, t: number, steam = false) => {
  for (let i = 0; i < 7; i++) {
    const a = (150 + i * 52) * Math.PI / 180, d = 24 + 66 * t, r = (38 + 24 * (i % 2)) * (1 - 0.4 * t);
    p.ell(150 + d * Math.cos(a), 168 + d * 0.4 * Math.sin(a), r, r * 0.76,
      steam ? `rgba(245,250,252,${(0.5 * (1 - t)).toFixed(3)})` : `rgba(82,78,92,${(0.38 * (1 - t)).toFixed(3)})`, 0);
  }
};
const smoke = (out: Stage, t: number, x: number, y: number, z: number, n = 3, k = 1, steam = false) => {
  for (let i = 0; i < n; i++) {
    const u = (t * (steam ? 0.5 : 0.3) + i / n) % 1;
    const ph = q(u, 20);
    out.fx.push({ key: `${steam ? "steam" : "puff"}${ph}`, cw: 300, ch: 300, draw: (p) => drawSmoke(p, ph, steam),
      x: x + Math.sin(u * 5 + i) * 0.13, y: y + u * (steam ? 0.85 : 1.2), z, w: (0.45 + u * 0.95) * k, h: (0.45 + u * 0.95) * k, soft: true });
  }
};
/** berkas senter: segitiga gradasi dari ujung senter TEPAT ke subjek */
const drawBeam = (p: Pen) => {
  const g = p.g.createLinearGradient(0, 100, 400, 100);
  g.addColorStop(0, "rgba(255,240,170,0.85)");
  g.addColorStop(1, "rgba(255,230,150,0.16)");
  p.g.fillStyle = g;
  p.g.beginPath();
  p.g.moveTo(2, 100); p.g.lineTo(398, 26); p.g.lineTo(398, 174); p.g.closePath(); p.g.fill();
  p.ell(392, 100, 26, 72, "rgba(255,246,190,0.5)", 0);
};
const beam = (out: Stage, from: V3, to: V3) => {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  out.fx.push({ key: "beam", cw: 400, ch: 200, draw: drawBeam,
    x: (from[0] + to[0]) / 2, y: (from[1] + to[1]) / 2, z: (from[2] + to[2]) / 2 + 0.03,
    w: len, h: Math.min(0.85, 0.3 + len * 0.22), rot: Math.atan2(dy, dx), soft: true });
};
/** SIRAMAN ASLI (v3): aliran KONTINU dari bibir ember — tebal menyatu di
 *  dekat bibir, melengkung gravitasi (naik sedikit lalu jatuh makin curam),
 *  pecah jadi tetes menyebar di ujung, TEPAT kena titik api/tanaman.
 *  Di titik kena: percik mahkota + genangan beriak. Bukan kalung manik. */
const drawDrop = (p: Pen) => { p.ell(30, 30, 16, 24, "rgba(110,190,235,0.94)", 2); p.ell(24, 20, 6, 10, "rgba(255,255,255,0.9)", 0); };
const waterArc = (out: Stage, t: number, from: V3, to: V3, k = 1) => {
  if (k <= 0.03) return;
  const dist = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const arcH = 0.16 * k * Math.min(1, dist / 1.1);
  const n = 42;
  for (let i = 0; i < n; i++) {
    const u = (i / n + t * 1.5) % 1;
    // gravitasi: awal meluncur datar dari bibir, akhir jatuh curam ke api
    const fall = u * u * (3 - 2 * u);
    const spread = u * u * 0.045;
    const x = from[0] + (to[0] - from[0]) * u + Math.sin(i * 37.7) * spread;
    const y = from[1] + (to[1] - from[1]) * fall + arcH * Math.sin(Math.PI * Math.pow(u, 0.85)) + Math.cos(i * 53.3) * spread * 0.6;
    const z = from[2] + (to[2] - from[2]) * u;
    // tebal menyatu di bibir -> menipis & memanjang saat jatuh -> pecah di ujung
    const s = (0.088 * (1 - u) + 0.042 * u) * (0.5 + 0.5 * k);
    out.fx.push({ key: "drop", cw: 60, ch: 60, draw: drawDrop, x, y, z: z + 0.05, w: s, h: s * (1.35 + 1.15 * u), soft: true });
  }
  // percik mahkota dua lapis + genangan beriak di titik kena
  for (const off of [0, 0.5]) {
    const ph = q((t * 2.4 + off) % 1, 18);
    out.fx.push({ key: `splash${ph}`, cw: 340, ch: 220, draw: (p) => {
      for (let i = 0; i < 16; i++) {
        const a = Math.PI * (0.08 + (i / 15) * 0.84);
        const d = 26 + 118 * ph * (0.5 + 0.5 * Math.abs(Math.sin(i * 2.7)));
        const px = 170 + Math.cos(a) * d, py = 188 - Math.sin(a) * d * 0.78 + ph * ph * 34;
        p.ell(px, py, 8.5 - ph * 3.5, 12 - ph * 5, `rgba(150,214,245,${(0.95 - ph * 0.6).toFixed(2)})`, 2);
      }
      p.ell(170, 194, 58 + ph * 62, 14, "rgba(110,190,235,0.5)", 0);
      p.arc(170, 194, 34 + ph * 74, 10 + ph * 16, 0, 360, 4, `rgba(190,232,250,${(0.8 - ph * 0.65).toFixed(2)})`);
      p.arc(170, 194, 18 + ph * 44, 6 + ph * 10, 0, 360, 3, `rgba(230,248,255,${(0.9 - ph * 0.7).toFixed(2)})`);
    }, x: to[0], y: to[1] + 0.17, z: to[2] + 0.06, w: 0.95 * k, h: 0.61 * k, soft: true });
  }
};
/** v3 (perintah Rangga 19 Des): SEMUA label/tulisan atas in-scene DIHAPUS —
 *  caption karaoke bawah saja. Fungsi dipertahankan sebagai no-op supaya
 *  semua panggilan label(...) di beat tidak menggambar apa pun. */
const label = (out: Stage, text: string, x: number, y: number, z: number, w = 1.5, col = "#241726", bg = "#fff6da") => {
  void out; void text; void x; void y; void z; void w; void col; void bg;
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
/** gelembung gas naik dari titik asal (retakan/sampel) */
const bubbles = (out: Stage, t: number, x: number, y: number, z: number, n = 7, rise = 1.1, k = 1) => {
  for (let i = 0; i < n; i++) {
    const u = (t * 0.42 + i / n) % 1;
    const s = (0.09 + 0.1 * u) * k;
    out.fx.push({ key: "bubble", cw: 100, ch: 100, draw: (p) => {
      p.ell(50, 50, 38, 38, "rgba(168,220,245,0.4)", 5);
      p.ell(36, 34, 11, 8, "rgba(255,255,255,0.9)", 0);
    }, x: x + Math.sin(u * 7 + i * 2.1) * 0.12, y: y + u * rise, z, w: s, h: s, soft: true });
  }
};
/** cincin radius di tanah (aerial pemetaan) */
const ringFlat = (out: Stage, x: number, y: number, z: number, r: number, col = "#ffd23a") => {
  out.fx.push({ key: `ring${col}`, cw: 400, ch: 400, draw: (p) => {
    p.arc(200, 200, 182, 182, 0, 360, 13, col);
    p.arc(200, 200, 182, 182, 0, 360, 4, "#241726");
  }, x, y, z, w: r * 2, h: r * 2, flat: true, soft: true });
};
/** grafik FTIR tepat di layar mesin; puncak PVC / label hidrogen */
const ftirGraph = (out: Stage, mode: "scan" | "pvc" | "h2" | "cross", x: number, y: number, z: number, u: number) => {
  const ph = mode === "scan" ? q(u, 12) : 1;
  out.fx.push({ key: `ftir${mode}${ph}`, cw: 420, ch: 300, draw: (p) => {
    const g = p.g;
    g.fillStyle = "#16242f"; g.fillRect(0, 0, 420, 300);
    g.strokeStyle = "rgba(127,196,232,0.35)"; g.lineWidth = 2;
    for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(44, i * 52); g.lineTo(396, i * 52); g.stroke(); }
    g.strokeStyle = "#7fc4e8"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(44, 24); g.lineTo(44, 252); g.lineTo(396, 252); g.stroke();
    const peak = (cx: number, h: number, w: number, col: string) => {
      g.strokeStyle = col; g.lineWidth = 7; g.lineJoin = "round";
      g.beginPath(); g.moveTo(cx - w, 252); g.lineTo(cx, 252 - h); g.lineTo(cx + w, 252); g.stroke();
    };
    const reveal = mode === "scan" ? ph : 1;
    peak(120, 90 * reveal, 34, "#7fc4e8");
    peak(215, 205 * reveal, 40, mode === "pvc" || mode === "cross" ? "#ffd23a" : "#7fc4e8");
    peak(312, 130 * reveal, 36, "#7fc4e8");
    // v3: tanpa tulisan di layar mesin (FTIR/PVC/HIDROGEN dihapus) —
    // grafik puncak saja; puncak kuning = PVC, coretan merah = keliru baca.
    if (mode === "cross") {
      g.strokeStyle = "#e2453c"; g.lineWidth = 11; g.lineCap = "round";
      g.beginPath(); g.moveTo(105, 258); g.lineTo(325, 262); g.stroke();
    }
  }, x, y, z, w: 0.68, h: 0.49 });
};
/** georadar: badan + roda di atas tanah, gagang ke tangan peneliti pendorong */
const georadar = (out: Stage, x: number, z: number, dir: 1 | -1, t: number) => {
  const ph = q((t * 1.6) % 1, 12);
  out.fx.push({ key: `georadar${ph}`, cw: 520, ch: 340, draw: (p) => {
    // gagang miring ke kiri-atas (ke tangan), badan kotak, layar, roda
    p.band([[196, 128], [52, 36]], "#37404d", 13, 3, "round");
    p.band([[52, 36], [118, 30]], "#37404d", 13, 3, "round");
    p.poly([[190, 118], [392, 118], [412, 238], [176, 238]], "#f08a2c", 7);
    p.poly([[222, 136], [330, 136], [338, 196], [216, 196]], "#16242f", 5);
    // gelombang radar di layar + panah ke bawah (memindai tanah di bawahnya)
    for (let i = 0; i < 3; i++) p.arc(277, 150, 26 + i * 24 + ph * 14, 16 + i * 13 + ph * 8, 18, 162, 6, "#7fc4e8");
    p.poly([[258, 246], [296, 246], [277, 292]], "#ffd23a", 5);
    for (const wx of [222, 368]) {
      p.ell(wx, 272, 40, 40, "#2b2b33", 6);
      p.ell(wx, 272, 15, 15, "#c9ccd2", 4);
    }
    p.ell(295, 128, 9, 9, "#e2453c", 3);
  }, x, y: 0.52, z, w: 1.55 * dir, h: 1.02 });
};
/** sendok sampel: gagang dari tangan, ujung tepat di residu */
const spoon = (out: Stage, from: V3, to: V3) => {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  out.fx.push({ key: "spoon", cw: 400, ch: 120, draw: (p) => {
    p.band([[18, 60], [330, 60]], "#7d848c", 13, 3, "round");
    p.ell(362, 60, 34, 22, "#c9ccd2", 5);
    p.ell(362, 56, 22, 13, "#33261e", 0);
  }, x: (from[0] + to[0]) / 2, y: (from[1] + to[1]) / 2, z: (from[2] + to[2]) / 2 + 0.05,
    w: len, h: len * 0.3, rot: Math.atan2(dy, dx) });
};

/** staging per beat; peta 1:1 baris naskah -> adegan (lihat laporan).
 *  Tokoh selalu samping/3-4 menghadap subjek baris itu, bukan barisan ke kamera. */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const f = Math.round(t * FPS);
  const { lf, u } = beatLocal(f);
  const flick = 0.82 + 0.18 * Math.sin(t * 7.3) * Math.sin(t * 3.1);
  void lf;

  if (id === 1) {
    // Baris 1 HOOK: api kasur; suami kiri-depan senter->api, istri masuk kanan
    // bawa ember lalu MENYIRAM api kasur: air kena api, api mengecil + steam.
    const pour = ramp(u, 0.5, 0.22) * (1 - ramp(u, 0.9, 0.1));
    const douse = ramp(u, 0.62, 0.3);
    flame(out, t, -1.42, 0.66, -0.85, 1.2, flick * (1 - 0.72 * douse), 1);
    flame(out, t, -0.95, 0.66, -0.68, 0.82, flick * (1 - 0.82 * douse), 2);
    smoke(out, t, -1.35, 1.55, -0.9, 3, 0.85 * (1 - 0.5 * douse));
    if (pour > 0.05 || douse > 0.15) smoke(out, t, -1.3, 0.95, -0.75, 4, 0.85, true);
    suami(out, cam, -1.7, 0.35, { mode: "stand", expr: u < 0.6 ? "shock" : "nervous", prop: "senter", facing: 1, look: 1, tilt: 4 + Math.sin(t * 2.4) * 1.1, headTilt: 2, blink: lidAt(t, 11) }, 0.98);
    beam(out, [-1.3, 0.96, 0.35], [-1.42, 0.82, -0.8]);
    const enter = ramp(u, 0.1, 0.34);
    const ix = 0.85 - 0.6 * enter;
    const walking = u > 0.1 && u < 0.46;
    istri(out, cam, ix, 0.12, { mode: walking ? "stroll" : "stand", phase: (t * 1.9) % 1, expr: pour > 0.1 ? "stern" : "nervous",
      prop: ["ember", q(pour, 48)], facing: -1, look: -1, tilt: walking ? -3 : -6 * pour, blink: lidAt(t, 12) }, 0.98);
    if (pour > 0.03) waterArc(out, t, [ix - 0.2, 0.88, 0.16], [-1.32, 0.72, -0.78], pour);
  } else if (id === 2) {
    // Baris 2: sofa menyala lalu gorden hangus; senter suami -> sofa, istri
    // ember turun menatap gorden saat api berpindah ke gorden.
    const sofaK = 0.55 + 0.45 * ramp(u, 0, 0.3);
    const curtainK = ramp(u, 0.48, 0.26);
    flame(out, t, 1.45, 0.56, -1.12, 0.98, sofaK * flick * (1 - 0.3 * curtainK), 3);
    flame(out, t, 1.95, 0.56, -1.0, 0.76, sofaK * 0.85 * flick, 4);
    flame(out, t, 1.14, 1.38, -2.38, 0.82, curtainK * flick, 5, false);
    smoke(out, t, 1.8, 1.55, -1.15, 3, 1);
    if (curtainK > 0.1) smoke(out, t, 1.14, 2.35, -2.4, 2, 0.7);
    const back = ramp(u, 0.45, 0.4) * 0.3;
    suami(out, cam, 0.0 - back, 0.42, { mode: "stand", expr: "shock", prop: "senter", facing: 1, look: 1, tilt: 3.5 + Math.sin(t * 2.6) * 1.2, blink: lidAt(t, 11) }, 1.0);
    beam(out, [0.4 - back, 0.98, 0.42], [1.5, 0.78, -1.05]);
    istri(out, cam, -0.65 - back * 0.6, 0.6, { mode: "stand", expr: "nervous", prop: ["ember", 0], facing: 1, look: 1, tilt: 2.5, headTilt: -4 * curtainK, blink: lidAt(t, 12) }, 0.96);
  } else if (id === 3) {
    // Baris 3: wide rumah warga Seyegan; peneliti jalan masuk gerbang menuju
    // rumah, suami-istri di teras menghadap peneliti; papan SEYEGAN.
    const walk = ramp(u, 0.05, 0.8);
    const px = 2.6 - 1.4 * walk, pz = 5.2 - 1.8 * walk;
    peneliti(out, cam, px, pz, { mode: "stroll", phase: (t * 1.8) % 1, expr: "neutral", prop: "sampel", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 13) }, 0.98, true);
    suami(out, cam, -0.8, 1.15, { mode: "stand", expr: "nervous", facing: 1, look: 1, tilt: 2 + Math.sin(t * 1.5), blink: lidAt(t, 11) }, 0.97, false, 0.28);
    istri(out, cam, -1.35, 1.2, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 1.5 + Math.sin(t * 1.3 + 1), blink: lidAt(t, 12) }, 0.94, false, 0.28);
    label(out, "SEYEGAN, SLEMAN", -1.7, 1.5, 5.3, 1.6);
    smoke(out, t, 1.8, 2.7, 0.2, 2, 0.55);
  } else if (id === 4) {
    // Baris 4: Jumat malam api pertama; suami duduk tepi kasur terbangun
    // menatap api kecil yang membesar, istri masuk bawa ember, jam dinding.
    const grow = 0.3 + 0.7 * ramp(u, 0.15, 0.55);
    flame(out, t, -1.72, 0.66, -0.92, 1.05, grow * flick, 6);
    smoke(out, t, -1.72, 1.45, -0.95, 3, 0.8);
    suami(out, cam, -0.78, -0.15, { mode: "sit", expr: u < 0.45 ? "dazed" : "shock", facing: -1, look: -1, tilt: -5 - 3 * ramp(u, 0.4, 0.3), headTilt: -3, blink: lidAt(t, 11) }, 0.98, true, 0.52);
    const enter = ramp(u, 0.35, 0.4);
    const ix = 0.8 - 0.35 * enter;
    istri(out, cam, ix, 0.35, { mode: u > 0.35 && u < 0.78 ? "stroll" : "stand", phase: (t * 1.9) % 1, expr: "shock",
      prop: ["ember", 0], facing: -1, look: -1, tilt: -3, blink: lidAt(t, 12) }, 0.97);
    label(out, "JUMAT MALAM • 22 MEI", -0.55, 2.72, -1.85, 1.55);
  } else if (id === 5) {
    // Baris 5: titik api berpindah kasur -> tikar -> sofa -> gorden; suami
    // berputar, berkas senter SELALU tepat di titik api yang sedang menyala.
    const spots: V3[] = [[-1.5, 0.78, -0.85], [1.55, 0.22, 1.0], [1.6, 0.72, -1.1], [1.14, 1.62, -2.38]];
    const idx = Math.min(3, Math.floor(u * 4 + 0.18));
    const local = u * 4 + 0.18 - idx;
    const k = ramp(local, 0, 0.22) * (1 - ramp(local, 0.82, 0.18) * 0.75);
    const sp = spots[idx];
    flame(out, t, sp[0], sp[1] - 0.12, sp[2], idx === 1 ? 0.72 : 0.9, k * flick, 7 + idx, idx !== 3);
    smoke(out, t, sp[0], sp[1] + 0.75, sp[2], 2, 0.75);
    const dir = sp[0] < 0 ? -1 : 1;
    suami(out, cam, -0.15, 0.55, { mode: "stand", expr: "shock", prop: "senter", facing: dir as -1 | 1, look: dir as -1 | 1,
      tilt: dir * 4 + Math.sin(t * 3) * 1.2, blink: lidAt(t, 11) }, 1.0, dir < 0);
    beam(out, [-0.15 + dir * 0.4, 0.98, 0.55], sp);
    istri(out, cam, -0.75, 0.8, { mode: "stand", expr: "nervous", prop: ["ember", 0], facing: dir as -1 | 1, look: dir as -1 | 1, tilt: dir * 2.5, blink: lidAt(t, 12) }, 0.95);
  } else if (id === 6) {
    // Baris 6: 57 titik — bekas hangus bermunculan di dinding/lantai, suami
    // menghitung dgn clipboard menunjuk bekas, label 57 TITIK API.
    const n = 2 + Math.floor(ramp(u, 0.05, 0.8) * 6);
    const patches: [number, number, number][] = [
      [-2.3, 1.7, -2.5], [-1.2, 2.3, -2.5], [0.1, 1.55, -2.5], [2.2, 1.9, -2.5],
      [-1.9, 0.03, 0.45], [0.35, 0.03, -1.7], [1.95, 0.03, 0.1], [-0.5, 2.75, -2.5],
    ];
    patches.slice(0, n).forEach(([x, y, z], i) => {
      const flat = y < 0.1;
      out.fx.push({ key: `charpatch${i}`, cw: 300, ch: 300, draw: (p) => drawChar(p, i + 4),
        x, y: flat ? y : y, z, w: 0.62, h: flat ? 0.45 : 0.5, flat, rot: i * 0.8 });
    });
    flame(out, t, -1.45, 0.66, -0.85, 0.62, 0.55 * flick, 12);
    suami(out, cam, 0.05, 0.1, { mode: "stand", expr: "stern", prop: "clipboard", facing: -1, look: -1, tilt: -3, headTilt: -2 + Math.sin(t * 2.2) * 1.6, blink: lidAt(t, 11) }, 1.0, true);
    istri(out, cam, 0.62, 0.45, { mode: "stand", expr: "nervous", prop: "tunjuk", facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 12) }, 0.95, true);
    const count = Math.round(9 + ramp(u, 0.1, 0.75) * 48);
    label(out, `${count} TITIK API`, -0.75, 2.78, -1.85, 1.45, "#b82a14");
  } else if (id === 7) {
    // Baris 7: kain/tikar/kasur terbakar — istri menyiram api TIKAR (air kena
    // api tikar, mengecil+steam), kamera pan ke kasur hangus + kain kursi.
    const pour = ramp(u, 0.06, 0.22) * (1 - ramp(u, 0.52, 0.14));
    const douse = ramp(u, 0.2, 0.34);
    flame(out, t, 1.75, 0.06, 1.08, 0.78, flick * (1 - 0.8 * douse), 13);
    flame(out, t, -2.44, 0.82, 1.0, 0.55, 0.7 * flick * ramp(u, 0.45, 0.3), 14, false);
    flame(out, t, -1.5, 0.66, -0.85, 0.7, 0.6 * flick * ramp(u, 0.55, 0.3), 15);
    smoke(out, t, 1.75, 0.75, 1.05, 2, 0.7);
    if (pour > 0.05 || douse > 0.15) smoke(out, t, 1.75, 0.35, 1.08, 4, 0.8, true);
    smoke(out, t, -1.6, 1.4, -0.9, 2, 0.7);
    istri(out, cam, 0.35, 0.95, { mode: "stand", expr: "stern", prop: ["ember", q(pour, 48)], facing: 1, look: 1, tilt: 6 * pour + 2, blink: lidAt(t, 12) }, 0.98, true);
    if (pour > 0.03) waterArc(out, t, [0.55, 0.88, 0.92], [1.75, 0.14, 1.08], pour);
    suami(out, cam, -0.55, 0.7, { mode: "stand", expr: "nervous", prop: "senter", facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 11) }, 0.98, true);
    beam(out, [-0.95, 0.96, 0.7], [-1.5, 0.8, -0.8]);
  } else if (id === 8) {
    // Baris 8: rumah tetangga bersih — asap hanya dari rumah utama; tetangga
    // beraktivitas normal (menyiram tanaman, air kena tanaman).
    smoke(out, t, 1.8, 2.75, 0.2, 3, 0.8);
    flame(out, t, 1.8, 1.72, 0.55, 0.5, 0.65 * flick, 16, false);
    tetanggaL(out, cam, -2.9, 2.6, { mode: "stand", expr: "smile", prop: "siram", facing: 1, look: 1, tilt: 3 + Math.sin(t * 1.8) * 1.4, blink: lidAt(t, 17) }, 0.98);
    waterArc(out, t, [-2.48, 0.84, 2.6], [-2.25, 0.3, 2.8], 0.85);
    // tanaman yang disiram
    out.fx.push({ key: "plant", cw: 200, ch: 200, draw: (p) => {
      p.poly([[62, 196], [138, 196], [126, 138], [74, 138]], "#b5653f", 6);
      for (const [x, y, r] of [[100, 92, 44], [66, 116, 30], [134, 116, 30], [100, 58, 30]] as const) p.ell(x, y, r, r * 0.85, "#5d8a52", 5);
    }, x: -2.25, y: 0.32, z: 2.8, w: 0.66, h: 0.66 });
    tetanggaP(out, cam, 2.7, 2.4, { mode: "stroll", phase: (t * 1.6) % 1, expr: "smile", facing: -1, look: -1, tilt: -2.5, blink: lidAt(t, 18) }, 0.95);
    suami(out, cam, -0.8, 1.15, { mode: "stand", expr: "nervous", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 11) }, 0.95, false, 0.28);
    istri(out, cam, -1.35, 1.2, { mode: "stand", expr: "nervous", facing: 1, look: 1, tilt: 1.5, blink: lidAt(t, 12) }, 0.92, false, 0.28);
    mark(out, "check", -3.6, 3.5, -1.5, 0.85);
    mark(out, "check", 3.6, 3.5, -1.5, 0.85);
  } else if (id === 9) {
    // Baris 9: warga bertanya gas bawah tanah? — warga menunjuk retakan tanah,
    // gelembung tanda tanya naik dari retakan yang ditunjuk.
    warga(out, cam, -0.7, 3.3, { mode: "stand", expr: "nervous", prop: "tunjuk", facing: 1, look: 1, tilt: 4, headTilt: 3, blink: lidAt(t, 19) }, 1.0);
    tetanggaL(out, cam, 1.05, 3.55, { mode: "stand", expr: "nervous", facing: -1, look: -1, tilt: -3 + Math.sin(t * 1.7), blink: lidAt(t, 17) }, 0.97, true);
    tetanggaP(out, cam, 1.45, 3.0, { mode: "stand", expr: "nervous", facing: -1, look: -1, tilt: -2.5, blink: lidAt(t, 18) }, 0.94, true);
    suami(out, cam, -1.25, 2.5, { mode: "stand", expr: "nervous", facing: 1, look: 1, tilt: 2.5, blink: lidAt(t, 11) }, 0.96);
    bubbles(out, t, 0.42, 0.12, 3.35, 6, 0.95, 0.9);
    mark(out, "q", 0.42, 1.62 + Math.sin(t * 2.4) * 0.06, 3.35, 0.62);
    label(out, "GAS DARI TANAH?", 0.05, 2.55, 3.3, 1.65, "#7a4a12");
  } else if (id === 10) {
    // Baris 10: dugaan rembesan gas — penampang: gelembung naik lewat retakan
    // menembus lantai ke jendela api rumah (visual dugaan, label DUGAAN).
    bubbles(out, t, 0.75, -0.7, 0.25, 8, 2.9, 1.15);
    bubbles(out, t, -0.35, 1.5, 0.25, 5, 1.5, 0.95);
    flame(out, t, -0.12, 3.85, 0.35, 0.72, 0.85 * flick, 17, false);
    smoke(out, t, -0.12, 4.75, 0.3, 2, 0.6);
    label(out, "DUGAAN: GAS NAIK", -1.15, 0.1, 0.4, 1.6, "#7a4a12");
    mark(out, "q", 2.6, 3.55, 0.3, 0.65);
  } else if (id === 11) {
    // Baris 11: tim UGM memeriksa berminggu-minggu — 3 peneliti beraksi beda:
    // georadar di tanah, meter di retakan, clipboard mencatat; kalender label.
    const gx = -1.15 + ramp(u, 0, 0.9) * 0.85;
    peneliti(out, cam, gx, 3.15, { mode: "stroll", phase: (t * 1.7) % 1, expr: "stern", prop: "dorong", facing: 1, look: 1, tilt: 5, blink: lidAt(t, 13) }, 0.98);
    georadar(out, gx + 0.85, 3.15, 1, t);
    penelitiP(out, cam, 1.05, 2.75, { mode: "stand", expr: "stern", prop: "meter", facing: -1, look: -1, tilt: -6, headTilt: -4, blink: lidAt(t, 14) }, 0.96, true);
    ketua(out, cam, 1.7, 3.2, { mode: "stand", expr: "neutral", prop: "clipboard", facing: -1, look: -1, tilt: -2.5, headTilt: Math.sin(t * 1.9) * 2, blink: lidAt(t, 15) }, 1.0, true);
    suami(out, cam, -0.8, 1.15, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 11) }, 0.94, false, 0.28);
    istri(out, cam, -1.35, 1.2, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 1.5, blink: lidAt(t, 12) }, 0.91, false, 0.28);
    label(out, "TIM UGM • BERMINGGU-MINGGU", 0.1, 3.6, 1.8, 1.8, "#1f4a7a");
  } else if (id === 12) {
    // Baris 12: ukur gas (probe meter tepat di retakan), medan EM (loop antena
    // mengarah dinding rumah), georadar memindai tanah di atas retakan.
    penelitiP(out, cam, 0.95, 3.0, { mode: "stand", expr: "stern", prop: "meter", facing: -1, look: -1, tilt: -7, headTilt: -5, blink: lidAt(t, 14) }, 0.98, true);
    // probe di (1.35-0.42, 0.62) -> sorot titik retakan di bawahnya
    mark(out, "q", 0.53, 0.3, 3.3, 0.32);
    peneliti(out, cam, -1.05, 2.5, { mode: "stand", expr: "stern", prop: "antena", facing: -1, look: -1, tilt: -4, blink: lidAt(t, 13) }, 0.98, true);
    // gelombang EM dari loop antena ke dinding rumah
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.9 + i / 3) % 1;
      out.fx.push({ key: `emwave${q(ph, 12)}`, cw: 200, ch: 200, draw: (p) => {
        p.arc(100, 100, 34 + ph * 52, 34 + ph * 52, 130, 230, 7, `rgba(63,111,181,${(0.85 - ph * 0.6).toFixed(2)})`);
      }, x: -1.62 - ph * 0.45, y: 0.95, z: 2.15, w: 0.75, h: 0.75, soft: true });
    }
    const gx = 1.8 - ramp(u, 0, 0.9) * 0.85;
    ketua(out, cam, gx, 3.85, { mode: "stroll", phase: (t * 1.7) % 1, expr: "stern", prop: "dorong", facing: -1, look: -1, tilt: -5, blink: lidAt(t, 15) }, 0.98, true);
    georadar(out, gx - 0.85, 3.85, -1, t);
    label(out, "GAS • ELEKTROMAGNETIK • GEORADAR", 0, 3.65, 1.8, 1.85, "#1f4a7a");
  } else if (id === 13) {
    // Baris 13: pemetaan radius 200 m — aerial kampung, cincin radius membesar
    // dari rumah utama, titik ukur peneliti di jalan, label RADIUS 200 m.
    const r = 3.5 + ramp(u, 0.05, 0.8) * 10.5;
    ringFlat(out, 0, 0.06, -0.8, r);
    ringFlat(out, 0, 0.05, -0.8, r * 0.62, "#7fc4e8");
    peneliti(out, cam, -5.0, 7.5, { mode: "stand", expr: "stern", prop: "meter", facing: 1, look: 1, tilt: 5, blink: lidAt(t, 13) }, 0.95);
    penelitiP(out, cam, 5.2, 7.2, { mode: "stand", expr: "stern", prop: "clipboard", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 14) }, 0.92, true);
    ketua(out, cam, 0.6, 4.6, { mode: "stand", expr: "stern", prop: "tunjuk", facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 15) }, 0.95, true);
    smoke(out, t, 1.8, 3.0, 0.2, 2, 0.7);
    label(out, "RADIUS 200 METER", 0, 5.9, -6.5, 3.6, "#1f4a7a");
  }
  else if (id === 14) {
    // Baris 14: api hanya di rumah itu — titik api+asap rumah utama, tanda cek
    // bersih di rumah tetangga, ketua menunjuk rumah utama.
    flame(out, t, 1.8, 1.72, 0.55, 0.62, 0.8 * flick, 18, false);
    smoke(out, t, 1.8, 2.85, 0.2, 3, 0.85);
    mark(out, "check", -3.6, 3.5, -1.5, 0.85);
    mark(out, "check", 3.6, 3.5, -1.5, 0.85);
    mark(out, "check", -6.5, 4.2, -6.5, 0.9);
    mark(out, "check", 6.5, 4.2, -6.5, 0.9);
    ketua(out, cam, 1.45, 4.4, { mode: "stand", expr: "stern", prop: "tunjuk", facing: -1, look: -1, tilt: -4, blink: lidAt(t, 15) }, 0.97, true);
    penelitiP(out, cam, 2.25, 4.8, { mode: "stand", expr: "neutral", prop: "clipboard", facing: -1, look: -1, tilt: -2.5, blink: lidAt(t, 14) }, 0.93, true);
    label(out, "TETANGGA BERSIH", -2.3, 3.55, 2.2, 1.7, "#1e6e42");
  } else if (id === 15) {
    // Baris 15: retakan belasan meter tapi TIDAK berisi gas — garis ukur
    // sepanjang retakan, kantong kosong diberi silang, nol gelembung.
    const pts: [number, number][] = [[-0.75, 2.42], [-0.25, 1.55], [0.45, 1.05], [0.7, 0.25], [1.45, -0.35], [1.9, -1.25], [2.75, -1.8], [3.35, -2.65]];
    const reveal = ramp(u, 0.05, 0.75);
    pts.forEach(([x, y], i) => {
      if (i / (pts.length - 1) > reveal) return;
      out.fx.push({ key: "measuredot", cw: 80, ch: 80, draw: (p) => p.ell(40, 40, 26, 26, "#ffd23a", 6),
        x: x + 0.42, y: y + 0.3, z: 0.3, w: 0.3, h: 0.3 });
    });
    mark(out, "cross", 2.3, -2.3, 0.45, 0.75);
    label(out, "RETAKAN BELASAN METER", -1.05, -0.35, 0.4, 1.65, "#5a3a12");
    label(out, "TIDAK ADA GAS", 1.8, -1.5, 0.45, 1.4, "#b82a14");
  } else if (id === 16) {
    // Baris 16: gas tak menyala suhu ruang — probe meter tepat di bekas hangus
    // lantai, layar nol, tanda silang di gelembung, label 0 / SUHU RUANG.
    penelitiP(out, cam, 0.45, 0.05, { mode: "stand", expr: "stern", prop: "meter", facing: -1, look: -1, tilt: -8, headTilt: -6, blink: lidAt(t, 14) }, 1.0, true);
    // probe di (0.63, 0.62) mengarah bekas hangus lantai (0.35,-1.7)-> titik ukur dekat
    out.fx.push({ key: "charpatch16", cw: 300, ch: 300, draw: (p) => drawChar(p, 8),
      x: 0.05, y: 0.03, z: -0.45, w: 0.85, h: 0.6, flat: true, rot: 0.5 });
    label(out, "0", -0.05, 1.32, -0.35, 0.55, "#b82a14");
    bubbles(out, t, 0.05, 0.15, -0.4, 4, 0.55, 0.7);
    mark(out, "cross", 0.05, 0.92, -0.35, 0.4);
    ketua(out, cam, 1.1, 0.65, { mode: "stand", expr: "neutral", prop: "clipboard", facing: -1, look: -1, tilt: -2.5, blink: lidAt(t, 15) }, 0.94, true);
    label(out, "SUHU RUANG: TIDAK MENYALA", -0.35, 2.6, -1.85, 1.55, "#1f4a7a");
  } else if (id === 17) {
    // Baris 17: ketua tim Pak Alvin memastikan bukan gas — ketua bicara
    // menghadap suami-istri, gelembung gas dicoret silang di sampingnya.
    ketua(out, cam, 0.05, 2.6, { mode: "stand", expr: "stern", prop: "clipboard", facing: -1, look: -1,
      tilt: -3 + Math.sin(t * 2.1) * 1.3, headTilt: Math.sin(t * 2.1) * 2.2, blink: lidAt(t, 15) }, 1.03, true);
    suami(out, cam, -1.05, 2.1, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2.5, headTilt: Math.sin(t * 1.6) * 1.6, blink: lidAt(t, 11) }, 0.98);
    istri(out, cam, -1.65, 2.35, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 12) }, 0.94);
    bubbles(out, t, 1.25, 0.55, 2.5, 5, 1.15, 0.95);
    mark(out, "cross", 1.25, 1.75, 2.55, 0.62);
    label(out, "BUKAN REMBESAN GAS ALAM", -0.3, 3.35, 1.9, 1.75, "#b82a14");
  } else if (id === 18) {
    // Baris 18: residu dibawa ke lab — sendok tepat menyendok residu hangus
    // kasur ke wadah sampel, lalu peneliti jalan membawa wadah keluar frame.
    const scoop = ramp(u, 0.08, 0.34);
    const carry = ramp(u, 0.55, 0.4);
    out.fx.push({ key: "charpatch18", cw: 300, ch: 300, draw: (p) => drawChar(p, 3),
      x: -1.42, y: 0.7, z: -0.8, w: 0.95, h: 0.5, flat: true, rot: 0.4 });
    smoke(out, t, -1.42, 1.05, -0.85, 2, 0.45);
    if (carry < 0.05) {
      peneliti(out, cam, -0.35, 0.25, { mode: "stand", expr: "stern", prop: "tunjuk", facing: -1, look: -1,
        tilt: -7 * scoop - 2, headTilt: -5 * scoop, blink: lidAt(t, 13) }, 1.0, true);
      // tangan tunjuk di (-0.68,1.2); sendok dari tangan ke residu kasur
      spoon(out, [-0.81, 1.18, 0.25], [-1.42 + 0.25 * (1 - scoop), 0.78 + 0.3 * scoop, -0.72]);
      penelitiP(out, cam, 0.45, 0.55, { mode: "stand", expr: "neutral", prop: "sampel", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 14) }, 0.95, true);
    } else {
      const px = -0.35 + carry * 0.9, pz = 0.25 + carry * 0.5;
      peneliti(out, cam, px, pz, { mode: "stroll", phase: (t * 1.9) % 1, expr: "stern", prop: "sampel", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 13) }, 1.0);
      penelitiP(out, cam, 0.45 + carry * 0.55, 0.55 + carry * 0.4, { mode: "stroll", phase: (t * 1.8) % 1, expr: "neutral", facing: 1, look: 1, tilt: 2.5, blink: lidAt(t, 14) }, 0.95);
    }
    label(out, "RESIDU BEKAS BAKARAN", -0.7, 2.45, -1.6, 1.55, "#5a3a12");
  } else if (id === 19) {
    // Baris 19: FTIR ketemu resin PVC — nampan residu masuk slot FTIR, layar
    // memindai lalu puncak PVC menyala; peneliti menunjuk layar.
    const insert = ramp(u, 0.08, 0.34);
    const trayX = 0.05 + insert * 0.62;
    out.fx.push({ key: "tray19", cw: 300, ch: 160, draw: (p) => {
      p.poly([[24, 104], [276, 104], [252, 142], [48, 142]], "#c9ccd2", 6);
      p.ell(150, 96, 74, 30, "#2b211b", 5);
      p.ell(118, 88, 26, 15, "#57453a", 0);
    }, x: trayX, y: 1.24, z: -0.78, w: 0.62, h: 0.33 });
    ftirGraph(out, u < 0.55 ? "scan" : "pvc", 1.33, 1.66, -0.86, ramp(u, 0.3, 0.35));
    peneliti(out, cam, -0.75, 0.1, { mode: "stand", expr: "stern", prop: u < 0.5 ? "tunjuk" : "tunjuk", facing: 1, look: 1,
      tilt: 5 - 2 * insert, headTilt: 2, blink: lidAt(t, 13) }, 1.0);
    penelitiP(out, cam, 1.55, 0.2, { mode: "stand", expr: u > 0.6 ? "shock" : "neutral", prop: "clipboard", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 14) }, 0.94, true);
    label(out, "FTIR", 1.12, 2.32, -1.35, 0.85, "#1f4a7a");
  } else if (id === 20) {
    // Baris 20: PVC mudah terbakar — strip PVC di nampan menyala saat disentuh
    // api kecil, peneliti kaca pembesar tepat di atas residu nampan.
    const ignite = ramp(u, 0.3, 0.22);
    flame(out, t, -1.0, 1.12, -1.18, 0.5, ignite * flick, 19, false);
    smoke(out, t, -1.0, 1.62, -1.2, 2, 0.5);
    // korek/api sumber kecil menyentuh ujung strip PVC sebelum menyala
    if (u < 0.42) flame(out, t, -0.28, 1.1, -1.3, 0.3, (1 - ramp(u, 0.34, 0.08)) * flick, 20, false);
    peneliti(out, cam, -0.48, -0.55, { mode: "stand", expr: "stern", prop: "kaca", facing: -1, look: -1,
      tilt: -6, headTilt: -5, blink: lidAt(t, 13) }, 1.0, true);
    // lensa di (0.62-0.28, 1.38)=(0.34,1.38); residu diperbesar di dalam lensa
    out.fx.push({ key: "lensres", cw: 160, ch: 160, draw: (p) => {
      p.ell(80, 84, 52, 40, "#2b211b", 5);
      p.ell(62, 72, 17, 12, "#57453a", 0);
      p.ell(98, 94, 13, 10, "#6e5a4a", 0);
    }, x: -0.82, y: 1.09, z: -0.5, w: 0.2, h: 0.2, soft: true });
    penelitiP(out, cam, -1.5, -0.1, { mode: "stand", expr: "nervous", prop: "clipboard", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 14) }, 0.92);
    label(out, "RESIN PVC MUDAH TERBAKAR", -0.35, 2.62, -1.7, 1.6, "#b82a14");
  } else if (id === 21) {
    // Baris 21: gas PVC terbaca hidrogen — gelembung dari sampel menyala naik
    // ke sensor FTIR, layar menampilkan HIDROGEN?, peneliti menunjuk layar.
    flame(out, t, -0.05, 1.12, -1.25, 0.5, 0.85 * flick, 21, false);
    bubbles(out, t, 0.12, 1.45, -1.1, 7, 0.85, 0.9);
    ftirGraph(out, u < 0.35 ? "scan" : "h2", 1.33, 1.66, -0.86, ramp(u, 0.05, 0.3));
    peneliti(out, cam, 0.05, 0.2, { mode: "stand", expr: "shock", prop: "tunjuk", facing: 1, look: 1, tilt: 4, headTilt: 2, blink: lidAt(t, 13) }, 1.0);
    ketua(out, cam, 1.45, 0.4, { mode: "stand", expr: "stern", prop: "clipboard", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 15) }, 0.95, true);
    label(out, "TERBACA: HIDROGEN?", 0.35, 2.55, -1.7, 1.55, "#b85a14");
  } else if (id === 22) {
    // Baris 22: keliru baca alat — label hidrogen di layar dicoret, puncak PVC
    // yang benar; ketua geleng menunjuk grafik PVC.
    ftirGraph(out, "cross", 1.33, 1.66, -0.86, 1);
    ketua(out, cam, 0.0, 0.25, { mode: "stand", expr: "stern", prop: "tunjuk", facing: 1, look: 1,
      tilt: 4, headTilt: Math.sin(t * 3.4) * 4.5, blink: lidAt(t, 15) }, 1.02);
    peneliti(out, cam, -0.85, 0.5, { mode: "stand", expr: "relief", prop: "clipboard", facing: 1, look: 1, tilt: 2.5, blink: lidAt(t, 13) }, 0.96);
    mark(out, "cross", 1.8, 2.12, -1.3, 0.5);
    label(out, "KELIRU BACA ALAT UKUR", 0.3, 2.7, -1.7, 1.6, "#b82a14");
  } else if (id === 23) {
    // Baris 23: pemantik belum ketemu — interior senyap, senter menyorot bekas
    // hangus KOSONG (nol api), tanda tanya, ember turun.
    out.fx.push({ key: "charpatch23", cw: 300, ch: 300, draw: (p) => drawChar(p, 6),
      x: -1.42, y: 0.7, z: -0.8, w: 1.0, h: 0.52, flat: true, rot: 0.3 });
    smoke(out, t, -1.42, 0.95, -0.85, 2, 0.4);
    suami(out, cam, -0.25, 0.45, { mode: "stand", expr: "nervous", prop: "senter", facing: -1, look: -1, tilt: -4, headTilt: -3, blink: lidAt(t, 11) }, 1.0, true);
    beam(out, [-0.65, 0.96, 0.45], [-1.42, 0.76, -0.78]);
    istri(out, cam, 0.45, 0.7, { mode: "stand", expr: "nervous", prop: ["ember", 0], facing: -1, look: -1, tilt: -2.5, blink: lidAt(t, 12) }, 0.96);
    mark(out, "q", -1.42, 1.85 + Math.sin(t * 2.2) * 0.05, -0.9, 0.6);
    label(out, "PEMANTIKNYA BELUM KETEMU", -0.6, 2.75, -1.85, 1.6, "#5a3a6e");
  } else if (id === 24) {
    // Baris 24: serah terima ke BPBD — ketua menyerahkan map+wadah sampel,
    // tangan petugas BPBD menerima tepat di map; keluarga menyaksikan samping.
    const hand = ramp(u, 0.18, 0.3);
    const done = ramp(u, 0.82, 0.12);
    // ketua & BPBD mendekat sampai tangan bertemu di map (offset tangan serah +-0,46 m)
    ketua(out, cam, -0.66 + 0.24 * hand, 3.05, { mode: "stand", expr: done > 0.5 ? "relief" : "neutral",
      prop: hand < 0.55 ? "clipboard" : done > 0.5 ? "tunjuk" : "serah", facing: 1, look: 1,
      tilt: 3 + 2 * hand, blink: lidAt(t, 15) }, 1.02);
    bpbd(out, cam, 0.66 - 0.24 * hand, 3.05, { mode: "stand", expr: "neutral",
      prop: done > 0.5 ? "sampel" : "tunjuk", facing: -1, look: -1,
      tilt: -3.5, blink: lidAt(t, 16) }, 1.0, true);
    suami(out, cam, -1.0, 2.75, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2.5, blink: lidAt(t, 11) }, 0.96);
    istri(out, cam, -1.55, 2.95, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 12) }, 0.93);
    label(out, "DISERAHKAN KE BPBD SLEMAN", -0.25, 3.4, 2.1, 1.8, "#b84a12");
  } else if (id === 25) {
    // Baris 25 penutup: wide rumah sore -> glide ke peneliti kaca pembesar
    // tepat di atas nampan residu meja teras; keluarga menghadap peneliti.
    peneliti(out, cam, 1.06, 2.6, { mode: "stand", expr: "stern", prop: "kaca", facing: -1, look: -1,
      tilt: -7, headTilt: -6, blink: lidAt(t, 13) }, 0.98, true);
    // lensa di (1.55-0.28*0.98, 1.38*0.98)=(1.28,1.35); nampan residu meja di
    // (0.72,1.21) — residu diperbesar digambar di dalam lensa, garis pandang
    // peneliti->lensa->nampan segaris di layar saat kamera mendekat.
    out.fx.push({ key: "lensres25", cw: 160, ch: 160, draw: (p) => {
      p.ell(80, 84, 52, 40, "#2b211b", 5);
      p.ell(62, 72, 17, 12, "#57453a", 0);
      p.ell(98, 94, 13, 10, "#6e5a4a", 0);
    }, x: 0.72, y: 1.08, z: 2.66, w: 0.2, h: 0.2, soft: true });
    suami(out, cam, -0.8, 1.15, { mode: "stand", expr: "relief", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 11) }, 0.96, false, 0.28);
    istri(out, cam, -1.35, 1.2, { mode: "stand", expr: "relief", facing: 1, look: 1, tilt: 1.5, blink: lidAt(t, 12) }, 0.93, false, 0.28);
    smoke(out, t, 1.8, 2.8, 0.2, 2, 0.4);
    if (u > 0.55) label(out, "JEJAKNYA DI RESIDU BAKARAN", 0.0, 3.0, 2.0, 1.8, "#5a3a12");
  }
  return out;
};
export { FPS };
