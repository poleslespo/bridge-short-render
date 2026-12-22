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

// ---------------- tokoh Ep.36 Lubuk Larangan Karak Apung ----------------
// Warga dusun Melayu Jambi: peci/kopiah, baju koko, ibu hijab gamis,
// pemuda penjaga, panitia (stout), guru agama, anak ngaji, perantau.
// Tokoh berisi contoh3d dipertahankan persis (toon.ts tw/lengan/kaki).
// Zona aman: pusat aktor x +-0.97 (CU +-0.6), fx x +-0.88, nol sparkle.
const WARGA: Outfit[] = [
  { jacket: "#3f7a5a", pants: "#4a4238", boots: "#2b2b33", hat: "peci", skin: "#a8744e", belt: null },
  { jacket: "#e8e2d2", pants: "#5a4a38", boots: "#2b2b33", hat: "peci", skin: "#c99067", belt: null },
  { jacket: "#c25a3a", pants: "#37404d", boots: "#4a3426", hat: "cap", cap: "#37404d", skin: "#8a5f3f", belt: null },
  { jacket: "#3a6a9a", pants: "#4a4238", boots: "#2b2b33", hat: "hair", hair: "#241a14", skin: "#a8744e", belt: null },
];
const IBU: Outfit[] = [
  { jacket: "#5a8fc2", dress: "#3f6a8a", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#2e7a8a", skin: "#c99067", gamis: true },
  { jacket: "#c25a7a", dress: "#7a3a52", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#a83a5e", skin: "#a8744e", gamis: true },
  { jacket: "#7a9a4a", dress: "#5a7a3a", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#e8dcc2", skin: "#8a5f3f", gamis: true },
];
const PEMUDA: Outfit = { jacket: "#e8843a", pants: "#37404d", boots: "#f4f1ea", hat: "cap", cap: "#c2453a", skin: "#c99067", belt: null };
const PANITIA: Outfit = { jacket: "#f2ead8", pants: "#5a4a38", boots: "#4a3426", hat: "peci", skin: "#a8744e", build: "stout", moustache: "#3a2a20", belt: null };
const GURU: Outfit = { jacket: "#f7f2e4", pants: "#37404d", boots: "#2b2b33", hat: "peci", skin: "#c99067", sash: "#2e7a5a", belt: null };
const PERANTAU: Outfit = { jacket: "#5a4a8a", pants: "#2b2b33", boots: "#f4f1ea", hat: "hair", hair: "#241a14", skin: "#c99067", belt: null };
const ANAK: Outfit[] = [
  { jacket: "#e2453c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "peci", skin: "#c99067", build: "kid", belt: null },
  { jacket: "#3fae6a", dress: "#2e7a5a", pants: "#37404d", boots: "#f4f1ea", hat: "hair", hair: "#241a14", hijab: "#f2c94c", skin: "#a8744e", build: "kid", gamis: true },
  { jacket: "#f2c94c", pants: "#5a4a38", boots: "#f4f1ea", hat: "cap", cap: "#3a6a9a", skin: "#8a5f3f", build: "kid", belt: null },
];
type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x0: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false, shadow = true) => {
  const x = Math.max(-0.97, Math.min(0.97, x0)); // zona aman badan utuh
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  if (shadow) blob(out, x, y, z, scale);
};
const warga = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 310 + v, o: WARGA[v % 4], okey: "warga36_" + (v % 4) }, x, y, z, fo, scale, mirror, y >= -0.05);
const ibu = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 330 + v, o: IBU[v % 3], okey: "ibu36_" + (v % 3) }, x, y, z, fo, scale, mirror, y >= -0.05);
const pemuda = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 340, o: PEMUDA, okey: "pemuda36" }, x, y, z, fo, scale, mirror, y >= -0.05);
const panitia = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false) =>
  addPerson(out, cam, { i: 341, o: PANITIA, okey: "panitia36" }, x, 0, z, fo, scale, mirror);
const guru = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false) =>
  addPerson(out, cam, { i: 342, o: GURU, okey: "guru36" }, x, 0, z, fo, scale, mirror);
const perantau = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false) =>
  addPerson(out, cam, { i: 343, o: PERANTAU, okey: "perantau36" }, x, 0, z, fo, scale, mirror);
const anak = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.95, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 350 + v, o: ANAK[v % 3], okey: "anak36_" + (v % 3) }, x, y, z, fo, scale, mirror, y >= -0.05);

// ---------------- ikan sungai: semah & belido (bukan hiu) ----------------
const drawIkan = (p: Pen, cx: number, cy: number, s: number, phase: number, kind: "semah" | "belido") => {
  const wig = Math.sin(phase * Math.PI * 2);
  if (kind === "belido") {
    // belido: badan panjang pipih seperti pisau, kepala kecil, sirip
    // anal panjang berumbai di bawah, bintik gelap di sisi
    const pts: [number, number][] = [];
    for (let i = 0; i <= 18; i++) { const t = i / 18;
      pts.push([cx - s + t * 2 * s, cy - Math.sin(t * Math.PI) * s * 0.16 - s * 0.05 + Math.sin(t * 5 + phase * 6.28) * s * 0.03]); }
    for (let i = 18; i >= 0; i--) { const t = i / 18;
      pts.push([cx - s + t * 2 * s, cy + Math.sin(t * Math.PI) * s * 0.13 + s * 0.04 + Math.sin(t * 5 + phase * 6.28) * s * 0.03]); }
    p.poly(pts, "#9a8a72", Math.max(3, s * 0.045));
    p.clip(pts, () => {
      p.poly([[cx - s, cy - s * 0.3], [cx + s, cy - s * 0.3], [cx + s, cy - s * 0.02], [cx - s, cy + s * 0.02]], "#6e5f4a", 0);
      for (let i = 0; i < 6; i++) p.dot(cx - s * 0.1 + i * s * 0.17, cy + s * 0.05, s * 0.045, "rgba(52,42,32,0.85)");
      p.ell(cx - s * 0.4, cy - s * 0.1, s * 0.42, s * 0.07, "rgba(255,252,238,0.4)", 0);
    });
    // sirip anal berumbai bergelombang (ciri belido)
    const fringe: [number, number][] = [];
    for (let i = 0; i <= 22; i++) { const t = i / 22;
      fringe.push([cx - s * 0.55 + t * s * 1.5, cy + s * 0.15 + Math.sin(t * 16 + phase * 6.28) * s * 0.045]); }
    for (let i = 22; i >= 0; i--) { const t = i / 22;
      fringe.push([cx - s * 0.55 + t * s * 1.5, cy + s * 0.3 + Math.sin(t * 16 + phase * 6.28 + 0.7) * s * 0.05]); }
    p.poly(fringe, "rgba(196,164,110,0.92)", Math.max(2.5, s * 0.035));
    p.poly([[cx - s * 0.62, cy + s * 0.1], [cx - s * 0.42, cy + s * 0.34], [cx - s * 0.34, cy + s * 0.12]], "#c4a46e", Math.max(2.5, s * 0.035));
    p.arc(cx - s * 0.66, cy, s * 0.17, s * 0.15, -64, 64, Math.max(3, s * 0.04), "#5d4f3c");
    p.dot(cx - s * 0.84, cy - s * 0.05, s * 0.055, "#241726");
    p.dot(cx - s * 0.86, cy - s * 0.07, s * 0.02, "#ffffff");
    p.arc(cx - s * 0.94, cy + s * 0.05, s * 0.07, s * 0.045, 6, 118, Math.max(2.5, s * 0.035), "#5d4f3c");
    return;
  }
  // semah: torpedo perak-zaitun, sisik besar, ekor bercabang oranye
  const tailY = cy + wig * s * 0.1;
  p.poly([[cx + s * 0.78, cy], [cx + s * 1.22, tailY - s * 0.34], [cx + s * 1.08, tailY], [cx + s * 1.24, tailY + s * 0.36]],
    "#d97a3a", Math.max(3, s * 0.05));
  const body: [number, number][] = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16;
    body.push([cx - s + t * 1.86 * s, cy - Math.sin(t * Math.PI) * s * 0.3 + Math.sin(t * 4 + phase * 6.28) * s * 0.025]); }
  for (let i = 16; i >= 0; i--) { const t = i / 16;
    body.push([cx - s + t * 1.86 * s, cy + Math.sin(t * Math.PI) * s * 0.27 + Math.sin(t * 4 + phase * 6.28) * s * 0.025]); }
  p.poly(body, "#aebfa2", Math.max(3.5, s * 0.05));
  p.clip(body, () => {
    p.poly([[cx - s, cy - s * 0.36], [cx + s, cy - s * 0.36], [cx + s, cy - s * 0.03], [cx - s, cy + s * 0.04]], "#65785a", 0);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++)
      p.arc(cx - s * 0.55 + i * s * 0.21 + (r % 2) * s * 0.1, cy - s * 0.12 + r * s * 0.15, s * 0.11, s * 0.1, 14, 166,
        Math.max(2.5, s * 0.032), "rgba(74,92,64,0.85)");
    p.ell(cx - s * 0.34, cy - s * 0.14, s * 0.44, s * 0.1, "rgba(255,255,240,0.42)", 0);
    p.poly([[cx - s, cy + s * 0.12], [cx + s, cy + s * 0.1], [cx + s, cy + s * 0.36], [cx - s, cy + s * 0.36]], "rgba(244,238,214,0.55)", 0);
  });
  p.poly([[cx - s * 0.05, cy - s * 0.27], [cx + s * 0.3, cy - s * 0.48], [cx + s * 0.42, cy - s * 0.22]], "#d97a3a", Math.max(3, s * 0.04));
  p.poly([[cx - s * 0.42, cy + s * 0.16], [cx - s * 0.16, cy + s * 0.42], [cx + s * 0.02, cy + s * 0.18]], "#e89a4a", Math.max(3, s * 0.04));
  p.arc(cx - s * 0.52, cy, s * 0.2, s * 0.24, -62, 62, Math.max(3, s * 0.045), "#55684c");
  p.dot(cx - s * 0.76, cy - s * 0.08, s * 0.065, "#241726");
  p.dot(cx - s * 0.78, cy - s * 0.1, s * 0.023, "#ffffff");
  p.arc(cx - s * 0.9, cy + s * 0.07, s * 0.09, s * 0.06, 8, 120, Math.max(2.5, s * 0.04), "#55684c");
};
const ikanFx = (out: Stage, x: number, y: number, z: number, w: number, phase: number, flip = false, kind: "semah" | "belido" = "semah", rot = 0) => {
  const pk = Math.round(((phase % 1) + 1) % 1 * 8);
  out.fx.push({ key: `ikan36_${kind}_${pk}`, cw: 680, ch: 320, draw: (p) => drawIkan(p, 330, 160, 250, pk / 8, kind),
    x, y, z, w: flip ? -w : w, h: w * 0.47, rot });
};
/** percik air fisik (bukan sparkle): tetes + mahkota cipratan */
const splashFx = (out: Stage, x: number, y: number, z: number, s: number, ph: number) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `splash36_${k}`, cw: 380, ch: 280, draw: (p) => {
    const t = k / 6;
    for (let i = 0; i < 17; i++) {
      const a = Math.PI * (0.08 + (i / 16) * 0.84), rr = (52 + (i % 4) * 26) * (0.45 + t * 0.75);
      const px = 190 + Math.cos(a) * rr * 1.25, py = 238 - Math.sin(a) * rr * (1.15 - t * 0.45);
      p.dot(px, py, 7 - t * 2.5, "rgba(214,244,250,0.95)");
      p.stroke([[px, py + 12], [px - Math.cos(a) * 9, py + 30]], 4.5, "rgba(168,220,236,0.8)");
    }
    p.ell(190, 244, 96 + t * 46, 17, "rgba(226,248,252,0.9)", 0);
    p.ell(190, 240, 58 + t * 30, 12, "rgba(255,255,255,0.95)", 0);
  }, x, y, z, w: s, h: s * 0.74, soft: true });
};
const riakFx = (out: Stage, x: number, y: number, z: number, ph: number, w = 1.6) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `riak36_${k}`, cw: 380, ch: 150, draw: (p) => {
    for (let i = 0; i < 3; i++) {
      const r = 36 + ((k / 6 + i / 3) % 1) * 118;
      p.arc(190, 75, r, r * 0.3, 12, 348, 6.5, "rgba(222,248,250,0.92)");
    }
  }, x, y, z, w, h: w * 0.4, soft: true });
};
/** ikan melompat parabola dari air, cipratan di titik keluar/masuk */
const ikanLompat = (out: Stage, x0: number, x1: number, yBase: number, z: number, k: number, w: number, kind: "semah" | "belido" = "semah") => {
  if (k < 0 || k > 1) return;
  const x = x0 + (x1 - x0) * k;
  const y = yBase + Math.sin(k * Math.PI) * 0.95;
  const rot = Math.atan2(Math.cos(k * Math.PI) * 0.95 * Math.PI, (x1 - x0) || 0.001) * (x1 >= x0 ? 1 : -1);
  ikanFx(out, x, y, z, w, k * 2.2, x1 < x0, kind, x1 >= x0 ? -rot * 0.55 : rot * 0.55);
  if (k < 0.3) splashFx(out, x0, yBase - 0.12, z, 0.95, k * 2.4);
  if (k > 0.72) splashFx(out, x1, yBase - 0.12, z, 1.05, (k - 0.72) * 2.6);
  riakFx(out, x0, yBase - 0.3, z + 0.15, k, 1.35);
};
/** gelembung naik bawah air (fisik) */
const gelembungFx = (out: Stage, x: number, y: number, z: number, ph: number) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `gelembung36_${k}`, cw: 240, ch: 420, draw: (p) => {
    for (let i = 0; i < 13; i++) {
      const px = 34 + ((i * 67) % 172), py = 400 - ((i * 89 + k * 46) % 380);
      p.arc(px, py, 6 + (i % 4) * 3.4, 6 + (i % 4) * 3.4, 0, 360, 3.2, "rgba(232,252,248,0.85)");
      p.dot(px - 3, py - 3, 2.2, "rgba(255,255,255,0.95)");
    }
  }, x, y, z, w: 0.85, h: 1.5, soft: true });
};
/** jala terbuka melayang dari tangan ke air (k=0 terlipat, 1 terbuka penuh) */
const jalaTerbangFx = (out: Stage, x: number, y: number, z: number, k: number, s = 1.7) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 8);
  out.fx.push({ key: `jalaTerbang36_${kk}`, cw: 560, ch: 380, draw: (p) => {
    const t = kk / 8, rx = 42 + t * 218, ry = 30 + t * 118;
    for (let r = 1; r <= 5; r++)
      p.arc(280, 190, (rx * r) / 5, (ry * r) / 5, 0, 360, 3.4, "rgba(84,102,90,0.9)");
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      p.stroke([[280, 190], [280 + Math.cos(a) * rx, 190 + Math.sin(a) * ry]], 3, "rgba(104,124,108,0.85)");
      p.dot(280 + Math.cos(a) * rx, 190 + Math.sin(a) * ry, 6.5, "#4a4238"); // pemberat timah
    }
    p.dot(280, 190, 10, "#8a6a44");
  }, x, y, z, w: s * (0.35 + k * 0.75), h: s * 0.68 * (0.35 + k * 0.75), soft: true });
};
/** jala ditarik di air: kerucut jaring + ikan kena menggelepar di dalam */
const jalaTarikFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 1.55) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `jalaTarik36_${k}`, cw: 560, ch: 440, draw: (p) => {
    const flop = Math.sin(k / 6 * Math.PI * 2);
    // ikan di dalam jala (terlihat lewat jaring)
    drawIkan(p, 252, 268 + flop * 12, 148, k / 6, "semah");
    drawIkan(p, 338, 330 - flop * 10, 104, k / 6 + 0.4, "belido");
    // kerucut jaring dari titik tarik atas ke mulut lebar bawah
    const cone: [number, number][] = [[280, 26], [96, 392], [464, 392]];
    p.poly(cone, "rgba(150,175,158,0.34)", 5);
    for (let r = 1; r <= 6; r++) {
      const t = r / 6, yy = 26 + t * 366, half = 8 + t * 176;
      p.arc(280, yy, half, 13 + t * 20, 8, 172, 3.4, "rgba(84,102,90,0.92)");
    }
    for (let i = 0; i <= 10; i++) {
      const bx = 96 + i * 36.8;
      p.stroke([[280, 26], [bx, 392]], 3, "rgba(104,124,108,0.85)");
      p.dot(bx, 396, 7, "#4a4238");
    }
    p.stroke([[280, 26], [280, -4]], 7, "#8a6a44"); // tali tarik ke tangan
  }, x, y, z, w: s, h: s * 0.79, soft: true });
};
/** jala terlipat di tanah */
const jalaTanahFx = (out: Stage, x: number, z: number, s = 1.05, y = 0.3) => {
  out.fx.push({ key: "jalaTanah36", cw: 460, ch: 300, draw: (p) => {
    for (let i = 0; i < 9; i++) {
      const a = -1.15 + i * 0.29;
      p.stroke([[230, 92], [230 + Math.sin(a) * 128, 196], [230 + Math.sin(a) * 172, 262]], 5, i % 2 ? "#5a6a5e" : "#77877a");
      p.dot(230 + Math.sin(a) * 172, 266, 8, "#4a4238");
    }
    for (let r = 0; r < 3; r++) p.arc(230, 96, 58 + r * 42, 34 + r * 30, 16, 164, 4.5, "rgba(90,106,94,0.85)");
    p.ell(230, 92, 62, 34, "#8a9a8c", 6);
    for (let i = -2; i <= 2; i++) p.stroke([[230 + i * 24, 64], [230 + i * 28, 118]], 4.5, "rgba(60,74,64,0.8)");
  }, x, y, z, w: s, h: s * 0.65 });
};
/** keranjang anyaman berisi ikan, ekor mencuat sesuai fill */
const keranjangIkanFx = (out: Stage, x: number, y: number, z: number, fill: number, s = 1.0, ph = 0) => {
  const fk = Math.round(Math.max(0, Math.min(1, fill)) * 8);
  const pk = Math.round(((ph % 1) + 1) % 1 * 4);
  out.fx.push({ key: `keranjangIkan36_${fk}_${pk}`, cw: 420, ch: 400, draw: (p) => {
    const handle: [number, number][] = [];
    for (let i = 0; i <= 16; i++) { const a = Math.PI * (i / 16); handle.push([210 - Math.cos(a) * 138, 150 - Math.sin(a) * 118]); }
    p.stroke(handle, 15, "#8a6a44");
    const body: [number, number][] = [[66, 150], [354, 150], [330, 372], [90, 372]];
    p.poly(body, "#c9a86a", 11);
    p.clip(body, () => {
      for (let i = 0; i < 7; i++) p.stroke([[60, 184 + i * 29], [360, 168 + i * 29]], 10, i % 2 ? "#a8845a" : "#dcbc82");
      for (let i = 0; i < 9; i++) p.stroke([[90 + i * 30, 146], [104 + i * 27, 376]], 9, "rgba(138,106,68,0.65)");
    });
    p.poly(body, "rgba(0,0,0,0)", 11);
    p.ell(210, 150, 144, 27, "#8a6d42", 9);
    for (let i = 0; i < fk; i++) {
      const px = 118 + (i % 4) * 62, py = 138 - Math.floor(i / 4) * 40 + Math.sin(pk / 4 * 6.28 + i) * 5;
      drawIkan(p, px, py, 52, pk / 4 + i * 0.2, i % 3 === 2 ? "belido" : "semah");
    }
  }, x, y, z, w: s, h: s * 0.95 });
};
/** wadah bagi hasil (ember/baskom) isi ikan naik */
const wadahFx = (out: Stage, x: number, y: number, z: number, fill: number, col: string, s = 0.78) => {
  const fk = Math.round(Math.max(0, Math.min(1, fill)) * 6);
  out.fx.push({ key: `wadah36_${col}_${fk}`, cw: 360, ch: 330, draw: (p) => {
    const body: [number, number][] = [[52, 118], [308, 118], [282, 306], [78, 306]];
    p.poly(body, col, 10);
    p.clip(body, () => {
      p.poly([[52, 118], [308, 118], [300, 196], [60, 196]], "rgba(255,255,255,0.22)", 0);
      for (let i = 0; i < 5; i++) p.stroke([[66 + i * 58, 122], [80 + i * 50, 302]], 7, "rgba(40,40,50,0.22)");
    });
    p.poly(body, "rgba(0,0,0,0)", 10);
    p.ell(180, 118, 128, 25, "#e8f2f2", 8);
    for (let i = 0; i < fk; i++) {
      const px = 104 + (i % 3) * 76, py = 106 - Math.floor(i / 3) * 36;
      drawIkan(p, px, py, 54, i * 0.23, i % 2 ? "belido" : "semah");
    }
  }, x, y, z, w: s, h: s * 0.92 });
};
/** timbangan meja panitia: jarum naik sesuai k, ikan besar di piringan */
const timbangFx = (out: Stage, x: number, y: number, z: number, k: number, s = 1.35) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 10);
  out.fx.push({ key: `timbang36_${kk}`, cw: 520, ch: 520, draw: (p) => {
    const t = kk / 10;
    // ikan besar di piringan atas, piringan turun sedikit saat berat
    const panY = 128 + t * 22;
    drawIkan(p, 260, panY - 34, 168, 0.12, "semah");
    p.ell(260, panY + 8, 196, 30, "#8d949c", 9);
    p.ell(260, panY + 2, 178, 24, "#c9ccd2", 0);
    // badan timbangan + dial lingkaran
    p.poly([[176, panY + 26], [344, panY + 26], [372, 478], [148, 478]], "#2e7a5a", 11);
    p.ell(260, 336, 104, 104, "#f7f2e2", 10);
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (0.78 + (i / 10) * 1.44);
      const r0 = i % 5 === 0 ? 74 : 84;
      p.stroke([[260 + Math.cos(a) * r0, 336 + Math.sin(a) * r0], [260 + Math.cos(a) * 96, 336 + Math.sin(a) * 96]],
        i % 5 === 0 ? 7 : 4.5, "#4a4238");
    }
    const na = Math.PI * (0.78 + t * 1.44);
    p.stroke([[260, 336], [260 + Math.cos(na) * 86, 336 + Math.sin(na) * 86]], 9, "#c23a30");
    p.dot(260, 336, 13, "#37404d");
    p.poly([[148, 478], [372, 478], [386, 506], [134, 506]], "#37404d", 8);
  }, x, y, z, w: s, h: s });
};
/** telur ikan di kerikil + anak ikan menetas (k=kemajuan menetas) */
const telurFx = (out: Stage, x: number, y: number, z: number, k: number, ph: number, s = 1.5) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 6);
  const pk = Math.round(((ph % 1) + 1) % 1 * 4);
  out.fx.push({ key: `telur36_${kk}_${pk}`, cw: 620, ch: 380, draw: (p) => {
    // kerikil dasar
    for (let i = 0; i < 16; i++) {
      const px = 44 + (i * 71) % 540, py = 316 + (i % 3) * 22;
      p.ell(px, py, 34 + (i % 4) * 9, 17 + (i % 3) * 5, i % 2 ? "#8d8474" : "#a89a80", 5);
    }
    // gumpalan telur bening kekuningan
    for (let i = 0; i < 30; i++) {
      const px = 170 + (i * 53) % 300, py = 252 + ((i * 37) % 62) - Math.sin((i % 7) / 7 * Math.PI) * 26;
      p.ell(px, py, 17, 15, "rgba(248,224,150,0.92)", 3.5);
      p.dot(px, py, 5.5, "#d98a3a");
    }
    // anak ikan menetas berenang keluar sesuai k
    const n = Math.round((kk / 6) * 8);
    for (let i = 0; i < n; i++) {
      const px = 150 + i * 52 + Math.sin(pk / 4 * 6.28 + i * 1.7) * 14;
      const py = 196 - (i % 3) * 42 + Math.cos(pk / 4 * 6.28 + i) * 9;
      drawIkan(p, px, py, 40, pk / 4 + i * 0.18, "semah");
    }
  }, x, y, z, w: s, h: s * 0.61 });
};
/** gerombolan anak ikan kecil */
const anakIkanFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 1.7) => {
  const pk = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `anakIkan36_${pk}`, cw: 640, ch: 360, draw: (p) => {
    for (let i = 0; i < 11; i++) {
      const px = 92 + (i % 4) * 138 + Math.sin(pk / 6 * 6.28 + i * 1.3) * 18;
      const py = 76 + Math.floor(i / 4) * 104 + Math.cos(pk / 6 * 6.28 + i) * 13;
      drawIkan(p, px, py, 56 - (i % 3) * 7, pk / 6 + i * 0.15, i % 4 === 3 ? "belido" : "semah");
    }
  }, x, y, z, w: s, h: s * 0.56 });
};
/** hujan musim: garis air jatuh + riak di permukaan (fisik) */
const hujanFx = (out: Stage, x: number, y: number, z: number, ph: number) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 5);
  out.fx.push({ key: `hujan36_${k}`, cw: 720, ch: 640, draw: (p) => {
    for (let i = 0; i < 64; i++) {
      const px = (i * 97 + k * 37) % 720, py = (i * 131 + k * 118) % 640;
      p.stroke([[px, py], [px - 13, py + 52]], 4.2, "rgba(196,228,244,0.75)");
    }
  }, x, y, z, w: 3.4, h: 3.0, soft: true });
};
const payungFx = (out: Stage, x: number, y: number, z: number, s = 1.25) => {
  out.fx.push({ key: "payung36", cw: 460, ch: 300, draw: (p) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 18; i++) { const a = Math.PI * (i / 18); pts.push([230 - Math.cos(a) * 206, 168 - Math.sin(a) * 132]); }
    for (let i = 6; i >= 0; i--) pts.push([24 + i * 69, 168 + (i % 2 ? 20 : 2)]);
    p.poly(pts, "#2e7a8a", 9);
    for (let i = 1; i < 6; i++) p.stroke([[230, 40], [24 + i * 69, 172]], 5, "rgba(20,70,84,0.8)");
    p.stroke([[230, 40], [230, 16]], 8, "#4a4238");
    p.stroke([[230, 168], [230, 282]], 9, "#4a4238");
    p.arc(216, 282, 15, 13, 0, 180, 8, "#4a4238");
  }, x, y, z, w: s, h: s * 0.65 });
};
/** gelombang suara toa masjid (busur fisik dari pengeras) */
const gelombangFx = (out: Stage, x: number, y: number, z: number, ph: number) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 5);
  out.fx.push({ key: `gelombang36_${k}`, cw: 360, ch: 360, draw: (p) => {
    for (let i = 0; i < 3; i++) {
      const r = 44 + ((k / 5 + i / 3) % 1) * 112;
      p.arc(70, 180, r, r, -52, 52, 9, `rgba(46,106,82,${0.85 - i * 0.2})`);
    }
  }, x, y, z, w: 1.25, h: 1.25, soft: true });
};
/** kotak aki kering di tepi (setrum ditolak: TIDAK ada kabel ke air) */
const akiFx = (out: Stage, x: number, y: number, z: number, s = 0.82) => {
  out.fx.push({ key: "aki36", cw: 380, ch: 340, draw: (p) => {
    // kabel tergulung rapi di atas kotak, tidak menjuntai ke air
    for (let r = 0; r < 3; r++) p.arc(190, 92, 74 - r * 17, 30 - r * 6, 0, 360, 9, "#37404d");
    p.poly([[74, 128], [306, 128], [292, 312], [88, 312]], "#2b2b33", 10);
    p.poly([[74, 128], [306, 128], [302, 176], [78, 176]], "#c2453a", 0);
    for (const px of [126, 254]) { p.ell(px, 112, 21, 14, "#8d949c", 6); }
    p.dot(126, 112, 8, "#c23a30"); p.dot(254, 112, 8, "#37404d");
    p.poly([[150, 216], [230, 216], [224, 272], [156, 272]], "#f2ead8", 6);
    p.stroke([[168, 244], [212, 244]], 8, "#c23a30");
  }, x, y, z, w: s, h: s * 0.89 });
};
/** wajan ikan goreng + uap (ikan dibalik sesuai phase) */
const wajanFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 1.3) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `wajan36_${k}`, cw: 560, ch: 440, draw: (p) => {
    const t = k / 6, flip = Math.sin(t * Math.PI * 2);
    for (let i = 0; i < 6; i++) {
      const px = 168 + (i % 3) * 96 + Math.sin(t * 6.28 + i * 1.4) * 17;
      p.ell(px, 122 - i * 14, 25 + i * 3, 16 + i * 2, "rgba(248,252,252,0.72)", 3);
    }
    // ikan di wajan, terangkat miring saat dibalik
    p.g.save();
    drawIkan(p, 272, 252 - Math.max(0, flip) * 44, 142, 0.1, "semah");
    p.g.restore();
    p.ell(280, 306, 212, 52, "#37404d", 10);
    p.ell(280, 296, 188, 42, "#5a626c", 0);
    p.ell(280, 292, 160, 34, "rgba(232,170,74,0.75)", 0); // minyak mendidih
    for (let i = 0; i < 12; i++) p.dot(150 + (i * 47) % 270, 282 + (i % 3) * 11, 5.5, "rgba(255,240,200,0.95)");
    p.stroke([[478, 292], [546, 262]], 17, "#2b2b33"); // gagang wajan
    p.poly([[196, 392], [364, 392], [332, 430], [228, 430]], "#e8843a", 7); // api tungku
  }, x, y, z, w: s, h: s * 0.79 });
};
/** hidangan di meja rendah: ikan utuh + nasi + sayur */
const hidanganFx = (out: Stage, x: number, y: number, z: number, s = 1.65) => {
  out.fx.push({ key: "hidangan36", cw: 640, ch: 320, draw: (p) => {
    p.ell(320, 218, 252, 58, "#3f7a3a", 8); // daun pisang alas
    p.ell(300, 204, 196, 50, "#f4f1ea", 9);
    drawIkan(p, 292, 182, 148, 0.08, "semah");
    p.ell(512, 196, 74, 40, "#f4f1ea", 8);
    p.ell(512, 172, 56, 36, "#ffffff", 6); // nasi
    p.ell(112, 206, 62, 34, "#f4f1ea", 8);
    for (let i = 0; i < 6; i++) p.ell(82 + (i % 3) * 32, 188 + Math.floor(i / 3) * 20, 21, 14, i % 2 ? "#5a9a52" : "#7ac74f", 4);
    for (let i = 0; i < 4; i++) p.dot(452 + i * 34, 238, 13, "#c23a30"); // sambal/cabai
  }, x, y, z, w: s, h: s * 0.5 });
};
/** berkas senter ke air (kerucut cahaya fisik) */
const senterFx = (out: Stage, x: number, y: number, z: number, s = 1.6) => {
  out.fx.push({ key: "senter36", cw: 520, ch: 320, draw: (p) => {
    const gr = p.g.createLinearGradient(30, 70, 500, 250);
    gr.addColorStop(0, "rgba(255,240,180,0.85)"); gr.addColorStop(1, "rgba(255,240,180,0.05)");
    p.g.fillStyle = gr;
    p.g.beginPath(); p.g.moveTo(34, 62); p.g.lineTo(502, 150); p.g.lineTo(502, 308); p.g.lineTo(34, 92); p.g.closePath(); p.g.fill();
    p.ell(492, 232, 30, 74, "rgba(255,246,200,0.5)", 0);
  }, x, y, z, w: s, h: s * 0.62, soft: true });
};
/** buku ngaji terbuka di rehal depan anak duduk */
const bukuLesehanFx = (out: Stage, x: number, y: number, z: number, s = 0.62) => {
  out.fx.push({ key: "bukuLesehan36", cw: 380, ch: 300, draw: (p) => {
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
/** papan kayu dibawa gotong royong */
const papanBawaFx = (out: Stage, x: number, y: number, z: number, s = 1.5) => {
  out.fx.push({ key: "papanBawa36", cw: 620, ch: 200, draw: (p) => {
    p.poly([[22, 62], [598, 40], [598, 118], [22, 142]], "#c9a86a", 9);
    for (let i = 0; i < 4; i++) p.stroke([[30, 78 + i * 17], [590, 56 + i * 17]], 5, "rgba(110,79,54,0.7)");
  }, x, y, z, w: s, h: s * 0.32 });
};
/** bidang cat hijau baru di dinding madrasah (tumbuh sesuai k) */
const catFx = (out: Stage, x: number, y: number, z: number, k: number, s = 1.7) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 8);
  out.fx.push({ key: `cat36_${kk}`, cw: 520, ch: 420, draw: (p) => {
    const w = 60 + (kk / 8) * 420;
    p.poly([[30, 36], [30 + w, 36], [30 + w, 384], [30, 384]], "rgba(46,122,90,0.92)", 0);
    for (let i = 0; i < 7; i++) p.stroke([[44, 66 + i * 48], [22 + w, 58 + i * 48]], 13, "rgba(64,148,108,0.8)");
  }, x, y, z, w: s, h: s * 0.81, soft: true });
};

/** staging per beat Ep.36. Zona aksi z~3,8; aksi mulai pada kata kunci
 *  (fraksi u) — pemetaan di ep36-lubuk/peta-visual.md. */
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

  if (id === 1) {
    // HOOK CU pagi: ikan besar melompat depan papan, warga menahan jala
    warga(out, cam, 0, 0.52, 3.85, stand(u > 0.62 ? "shock" : "nervous", ["jala", 0.18], 310, -1, -3, 4), 1.1, true);
    anak(out, cam, 0, -0.62, 4.35, stand("shock", "tunjuk", 350, 1, 3, -4), 0.98);
    ikanLompat(out, -0.22, 0.52, 0.42, 2.55, (u * 1.15) % 1, 1.55, "semah");
    riakFx(out, -0.35, 0.14, 2.75, t * 0.8, 1.7);
  } else if (id === 2) {
    // warga tergoda: jalan mendekati tepi sambil bawa jala, ikan lewat
    const maju = ramp(u, 0.05, 0.85);
    warga(out, cam, 2, -0.68 + maju * 1.38, 3.85, stroll(u > 0.6 ? "grin" : "nervous", ["jala", 0.3 + maju * 0.35], 312, 1), 1.04);
    warga(out, cam, 3, -0.9 + maju * 0.58, 4.55, stroll("grin", ["jala", 0.22], 313, 1, 0.4), 0.93);
    ikanFx(out, -0.55 + u * 1.15, 0.36, 2.35, 1.3, t * 0.6, false, "semah");
    riakFx(out, 0.15, 0.14, 2.6, t * 0.8, 1.6);
  } else if (id === 3) {
    // pemuda penjaga menegur (tangan stop), warga berhenti lalu mundur
    const mundur = ramp(u, 0.55, 0.4);
    pemuda(out, cam, 0.58, 3.8, stand("stern", "tunjuk", 340, -1, -3), 1.06, true);
    warga(out, cam, 0, -0.28 - mundur * 0.5, 3.9, stand(mundur > 0.3 ? "relief" : "nervous", ["jala", 0.55 - mundur * 0.45], 310, 1, 3, 5), 1.04);
    ibu(out, cam, 0, -0.8, 4.45, stand("neutral", "pegang", 330, 1, 2), 0.98);
  } else if (id === 4) {
    // CU: jala diturunkan ke tanah pas kata "diturunkan", lalu pulang
    const turun = ramp(u, 0.18, 0.4);
    const pulang = ramp(u, 0.8, 0.2);
    warga(out, cam, 1, -0.35 - pulang * 0.4, 3.85,
      pulang > 0.03 ? stroll("relief", null, 311, -1) : stand("relief", turun > 0.5 ? "jangkau" : ["jala", 0.4 - turun * 0.4], 311, 1, 3 + turun * 7, 4 + turun * 8), 1.1, pulang > 0.03);
    if (turun > 0.45) jalaTanahFx(out, 0.28, 4.35, 1.15);
    pemuda(out, cam, 0.68, 4.3, stand("grin", "pegang", 340, -1, -2), 0.98, true);
    riakFx(out, -0.2, 0.14, 2.7, t * 0.7, 1.45);
  } else if (id === 5) {
    // bawah air: ikan besar berkumpul di cekungan, berenang melingkar
    ikanFx(out, -0.4 + Math.sin(t * 0.55) * 0.28, 1.55, 3.1, 1.68, t * 0.7, false, "semah");
    ikanFx(out, 0.5 + Math.cos(t * 0.45) * 0.3, 0.95, 3.45, 1.6, t * 0.6 + 0.3, true, "belido");
    ikanFx(out, -0.3 + Math.sin(t * 0.4 + 2) * 0.35, 2.3, 2.7, 1.3, t * 0.65 + 0.55, false, "belido");
    ikanFx(out, 0.66, 2.25 + Math.sin(t * 0.8) * 0.1, 2.9, 1.15, t * 0.75 + 0.15, true, "semah");
    gelembungFx(out, -0.72, 1.35, 3.3, t * 0.35);
    gelembungFx(out, 0.78, 1.15, 3.5, t * 0.3 + 0.4);
  } else if (id === 6) {
    // ECU telur menetas, induk belido menjaga di atasnya
    telurFx(out, 0.05, 0.62, 3.95, ramp(u, 0.25, 0.65), t * 0.8, 1.75);
    ikanFx(out, -0.28 + Math.sin(t * 0.6) * 0.3, 1.72, 3.35, 1.7, t * 0.62, false, "belido");
    gelembungFx(out, 0.72, 1.2, 3.6, t * 0.32);
  } else if (id === 7) {
    // musim berganti: hujan, air naik, ikan lompat lebih besar
    hujanFx(out, 0, 2.0, 3.1, t * 0.9);
    warga(out, cam, 3, 0.55, 3.9, stand("grin", "tunjuk", 313, -1, -3, -5), 1.02, true);
    payungFx(out, 0.55, 2.02, 3.95, 1.3);
    anak(out, cam, 2, -0.55, 4.35, stand("laugh", "tunjuk", 352, 1, 3, -5), 0.95);
    ikanLompat(out, -0.8, 0.35, 0.5, 2.5, (u * 1.3 + 0.15) % 1, 1.8, "semah");
    riakFx(out, -0.3, 0.2, 2.75, t * 1.1, 1.9);
    riakFx(out, 0.62, 0.2, 3.0, t * 1.1 + 0.4, 1.3);
  } else if (id === 8) {
    // golden penantian: memandang ikan lewat, jala terlipat di tanah pos
    pemuda(out, cam, 0.45, 3.85, stand("neutral", "pegang", 340, -1, -2, 3), 1.04, true);
    ibu(out, cam, 1, -0.42, 3.95, stand("neutral", "doa", 331, 1, 2, 6), 1.0);
    jalaTanahFx(out, 0.78, 4.5, 0.95);
    ikanFx(out, -0.75 + u * 1.5, 0.4, 2.4, 1.45, t * 0.55, false, "semah");
    riakFx(out, 0.05, 0.16, 2.7, t * 0.65, 1.7);
  } else if (id === 9) {
    // pengumuman masjid: gelombang toa, warga dengar lalu semangat angkat jala
    gelombangFx(out, -0.84, 3.05, 2.6, t * 0.85);
    const semangat = ramp(u, 0.5, 0.4);
    warga(out, cam, 0, -0.55, 3.9, stand(semangat > 0.4 ? "laugh" : "neutral", semangat > 0.25 ? ["jala", 0.25 + semangat * 0.6] : "kepala", 310, -1, -3, -4), 1.04, true);
    ibu(out, cam, 0, 0.28, 4.05, stand(semangat > 0.4 ? "laugh" : "grin", semangat > 0.25 ? "doa" : "kepala", 330, -1, -2, -3), 1.0, true);
    anak(out, cam, 0, 0.82, 4.45, semangat > 0.3
      ? { mode: "stand", expr: "laugh", facing: 0, look: 0, tilt: 0, wave: Math.sin(t * 7), blink: lidAt(t, 350) }
      : stand("grin", "pegang", 350, -1, -2), 0.95, semangat <= 0.3);
  } else if (id === 10) {
    // perantau mudik bawa koper, anak menyambut di jalan dusun
    const jalan = ramp(u, 0.02, 0.92);
    perantau(out, cam, -0.55 + jalan * 1.35, 3.9, stroll("laugh", "koperansel", 343, 1), 1.05);
    anak(out, cam, 1, 0.72, 4.35, { mode: "stand", expr: "laugh", facing: -1, look: -1, tilt: -2, wave: Math.sin(t * 7.5), blink: lidAt(t, 351) }, 0.96, true);
    ibu(out, cam, 2, -0.88 + jalan * 0.38, 4.6, stroll("grin", "pegang", 332, 1, 0.45), 0.93);
  } else if (id === 11) {
    // sambutan di tangga rumah panggung: salaman, anak melambai
    const salaman = ramp(u, 0.3, 0.35);
    perantau(out, cam, -0.48, 3.95, stand("laugh", salaman > 0.2 ? "ulur" : "koperansel", 343, 1, 3), 1.05);
    ibu(out, cam, 0, 0.42, 3.9, stand("laugh", salaman > 0.2 ? "ulur" : "doa", 330, -1, -3), 1.03, true);
    anak(out, cam, 0, 0.8, 4.45, { mode: "stand", expr: "laugh", facing: -1, look: -1, tilt: -2, wave: Math.sin(t * 7), blink: lidAt(t, 350) }, 0.96, true);
  } else if (id === 12) {
    // hero wide pagi panen: warga berkumpul bawa jala, panitia memberi aba-aba
    const aba = ramp(u, 0.55, 0.35);
    panitia(out, cam, 0.02, 3.95, stand("laugh", aba > 0.3 ? "tunjuk" : "pegang", 341, 1, 2), 1.12);
    warga(out, cam, 0, -0.82, 3.8, stand("grin", ["jala", 0.35 + aba * 0.5], 310, 1, 3), 1.07);
    warga(out, cam, 2, 0.82, 3.8, stand("grin", ["jala", 0.3 + aba * 0.55], 312, -1, -3), 1.07, true);
    pemuda(out, cam, -0.64, 4.5, stand("laugh", ["jala", 0.4 + aba * 0.45], 340, 1, 2), 1.03);
    ibu(out, cam, 1, 0.64, 4.55, stand("grin", "pegang", 331, -1, -2), 1.0, true);
    ikanLompat(out, -0.65, 0.3, 0.55, 2.3, (u * 1.2 + 0.3) % 1, 1.25, "semah");
    keranjangIkanFx(out, -0.66, 0.42, 4.95, 0.06, 0.95);
    keranjangIkanFx(out, 0.68, 0.42, 4.95, 0.06, 0.95);
  } else if (id === 13) {
    // mencebur + jala dilempar membuka di atas air, cipratan kaki
    const lempar = ramp(u, 0.88, 0.12);
    const cebur = ramp(u, 0.5, 0.35);
    warga(out, cam, 0, -0.55 + cebur * 0.35, 3.85,
      stand("laugh", lempar > 0.85 ? "jangkau" : ["jala", 0.3 + lempar * 0.7], 310, 1, 4, 2), 1.04, false, -0.3 * cebur);
    pemuda(out, cam, 0.62, 3.95, stand("laugh", ["jala", 0.35 + ramp(u, 0.55, 0.3) * 0.6], 340, -1, -4, 2), 1.02, true, -0.3 * cebur);
    warga(out, cam, 3, -0.18, 4.65, stroll("grin", ["jala", 0.3], 313, 1, 0.3), 0.92, false, -0.18 * cebur);
    if (lempar > 0.55) {
      const k = Math.min(1, (lempar - 0.55) / 0.45);
      jalaTerbangFx(out, -0.25 - k * 0.3, 1.6 - k * 0.66, 4.7 + k * 0.5, k, 1.6);
      if (k > 0.75) splashFx(out, -0.55, 0.6, 5.25, 1.2, (k - 0.75) * 3);
    }
    splashFx(out, -0.35, 0.42, 4.15, 0.95, t * 1.6);
    splashFx(out, 0.68, 0.42, 4.25, 0.9, t * 1.6 + 0.45);
    ikanFx(out, 0.8, 0.55, 2.6, 1.0, t * 0.8, true, "belido");
  } else if (id === 14) {
    // CU jala ditarik: badan condong ke belakang, ikan kena menggelepar
    const tarik = ramp(u, 0.4, 0.55);
    warga(out, cam, 1, -0.64, 3.85, stand("grin", "jangkau", 311, 1, -6 - tarik * 5, 6), 1.1, false, -0.26);
    pemuda(out, cam, 0.66, 3.95, stand("laugh", "jangkau", 340, -1, 6 + tarik * 5, 6), 1.08, true, -0.26);
    jalaTarikFx(out, -0.12, 0.9 - tarik * 0.08, 4.45, t * 1.15, 1.8);
    splashFx(out, 0.0, 0.55, 4.55, 1.35, t * 1.9);
    splashFx(out, -0.62, 0.42, 4.2, 0.85, t * 1.7 + 0.3);
    splashFx(out, 0.68, 0.42, 4.25, 0.85, t * 1.7 + 0.7);
  } else if (id === 15) {
    // ikan besar melompat, dua warga menangkap, berakhir di genggaman
    const tangkap = ramp(u, 0.52, 0.28);
    warga(out, cam, 0, -0.52, 3.85, stand(tangkap > 0.5 ? "laugh" : "shock", tangkap > 0.5 ? "ikanpegang" : "jangkau", 310, 1, 4, -4), 1.1, false, -0.26 + tangkap * 0.4);
    pemuda(out, cam, 0.58, 3.95, stand("laugh", "jangkau", 340, -1, -4, -4), 1.06, true, -0.26);
    if (tangkap <= 0.5) ikanLompat(out, -0.42, 0.3, 0.62, 3.45, Math.min(1, u / 0.58), 1.7, "semah");
    splashFx(out, -0.1, 0.48, 3.9, 1.2, t * 1.8);
  } else if (id === 16) {
    // setrum DITOLAK: kotak aki diturunkan di tanah kering, panitia
    // menunjuk jala; tidak ada kabel ke air, tidak ada cara menyetrum.
    const tolak = ramp(u, 0.18, 0.35);
    const ambilJala = ramp(u, 0.72, 0.26);
    panitia(out, cam, 0.32, 4.05, stand(tolak > 0.3 ? "stern" : "neutral", tolak > 0.2 ? "tunjuk" : "pegang", 341, -1, -3), 1.05, true);
    warga(out, cam, 2, -0.5, 3.9, stand(ambilJala > 0.4 ? "grin" : "nervous",
      ambilJala > 0.35 ? ["jala", 0.45] : tolak > 0.55 ? "jangkau" : "pegang", 312, 1, 3, 4 + tolak * 5), 1.03);
    akiFx(out, -0.08, 0.98 - tolak * 0.62, 4.35, 0.8);
    if (ambilJala <= 0.35) jalaTanahFx(out, -0.82, 4.6, 0.9);
    pemuda(out, cam, 0.8, 4.65, stand("grin", ["jala", 0.4], 340, -1, -2), 0.95, true);
  } else if (id === 17) {
    // keranjang ikan penuh diangkat dua warga ke tepi, ekor bergerak
    const angkat = ramp(u, 0.08, 0.82);
    const gx = -0.62 + angkat * 1.05;
    warga(out, cam, 0, gx - 0.34, 3.9, stroll("grin", "jangkau", 310, 1), 1.03, false, -0.14 + angkat * 0.14);
    pemuda(out, cam, gx + 0.38, 3.95, stroll("laugh", "jangkau", 340, -1, 0.5), 1.01, true, -0.14 + angkat * 0.14);
    keranjangIkanFx(out, gx + 0.02, 0.78, 4.15, 0.95, 1.08, t * 1.3);
    splashFx(out, gx - 0.3, 0.42, 4.3, 0.8, t * 1.7);
  } else if (id === 18) {
    // ECU timbangan: ikan besar di piringan, jarum naik pas "ditimbang"
    const naik = ramp(u, 0.3, 0.5);
    timbangFx(out, 0.02, 1.28, 3.75, naik * 0.86, 1.42);
    panitia(out, cam, -0.62, 4.15, stand("grin", "jangkau", 341, 1, 4, 7), 1.04);
    warga(out, cam, 0, 0.66, 4.2, stand(naik > 0.7 ? "laugh" : "grin", "pegang", 310, -1, -3, 5), 1.01, true);
  } else if (id === 19) {
    // dibagi tiga wadah: ikan dimasukkan bergantian, isi wadah naik
    const bagi = ramp(u, 0.12, 0.8);
    panitia(out, cam, -0.05, 3.95, stand("grin", "jangkau", 341, 1, 4, 8), 1.04);
    warga(out, cam, 0, -0.78, 4.35, stand("grin", "pegang", 310, 1, 2, 5), 0.98);
    pemuda(out, cam, 0.78, 4.35, stand("laugh", "pegang", 340, -1, -2, 5), 0.97, true);
    const cols = ["#2e7a8a", "#c98a2e", "#2e7a5a"];
    for (let i = 0; i < 3; i++) {
      const fill = Math.max(0, Math.min(1, bagi * 3 - i * 0.95));
      wadahFx(out, -0.62 + i * 0.62, 0.52, 4.55, 0.15 + fill * 0.8, cols[i], 0.72);
    }
    if (bagi < 0.97) {
      const cyc = (bagi * 3) % 1, target = Math.min(2, Math.floor(bagi * 3));
      ikanFx(out, -0.05 + (-0.62 + target * 0.62 + 0.05) * cyc, 1.28 - cyc * 0.42, 4.3, 0.72, t * 1.2, false, target === 1 ? "belido" : "semah", -cyc * 0.5);
    }
    keranjangIkanFx(out, 0.82, 0.48, 3.6, 0.85 - bagi * 0.55, 0.9, t);
  } else if (id === 20) {
    // CU serah ikan ke ibu yang tidak ikut menangkap, tangan bertemu
    const serah = ramp(u, 0.4, 0.35);
    warga(out, cam, 1, -0.5, 3.9, stand("laugh", serah > 0.55 ? "ulur" : "ikanpegang", 311, 1, 3), 1.09);
    ibu(out, cam, 2, 0.5, 3.9, stand("laugh", serah > 0.55 ? "ikanpegang" : "ulur", 332, -1, -3), 1.07, true);
    anak(out, cam, 1, 0.8, 4.5, stand("grin", "pegang", 351, -1, -2), 0.94, true);
  } else if (id === 21) {
    // ECU amplop gaji guru berpindah tangan, nempel genggaman
    const serah = ramp(u, 0.5, 0.4);
    panitia(out, cam, -0.52, 3.9, stand("grin", serah > 0.55 ? "ulur" : "amplop", 341, 1, 3), 1.1);
    guru(out, cam, 0.52, 3.9, stand(serah > 0.55 ? "laugh" : "grin", serah > 0.55 ? "amplop" : "ulur", 342, -1, -3, 4), 1.1, true);
  } else if (id === 22) {
    // madrasah: guru mengajar, anak-anak ngaji buku terbuka
    guru(out, cam, -0.62, 3.9, stand("grin", "buku", 342, 1, 2, 6), 1.05);
    anak(out, cam, 0, 0.18, 4.15, { mode: "sit", expr: "grin", prop: "buku", facing: -1, look: -1, tilt: -2, headTilt: 8, blink: lidAt(t, 350) }, 0.98, true);
    anak(out, cam, 1, 0.78, 4.3, { mode: "sit", expr: "laugh", prop: "buku", facing: -1, look: -1, tilt: -2, headTilt: 8, blink: lidAt(t, 351) }, 0.95, true);
    anak(out, cam, 2, -0.78, 4.45, { mode: "sit", expr: "grin", prop: "buku", facing: 1, look: 1, tilt: 2, headTilt: 8, blink: lidAt(t, 352) }, 0.93);
    bukuLesehanFx(out, 0.18, 0.4, 4.62, 0.6);
    bukuLesehanFx(out, 0.78, 0.4, 4.78, 0.57);
    bukuLesehanFx(out, -0.78, 0.4, 4.92, 0.55);
  } else if (id === 23) {
    // ECU jari anak menunjuk baris buku, guru mengangguk
    const tunjuk = ramp(u, 0.2, 0.5);
    anak(out, cam, 0, -0.42, 3.95, stand("grin", tunjuk > 0.3 ? "tunjuk" : "buku", 350, 1, 3, 9), 1.12);
    guru(out, cam, 0.52, 3.95, stand("laugh", "buku", 342, -1, -3, 6 + Math.sin(t * 2.6) * 3.5), 1.1, true);
  } else if (id === 24) {
    // CU dapur malam lampu: ikan dibalik di wajan, uap naik
    ibu(out, cam, 0, -0.62, 3.95, stand("grin", "ulur", 330, 1, 5, 8), 1.1);
    wajanFx(out, 0.12, 1.18, 3.62, t * 0.55, 1.28);
    anak(out, cam, 2, 0.86, 4.5, stand("grin", "piringikan", 352, -1, -2, 4), 0.92, true);
  } else if (id === 25) {
    // makan bersama keluarga di tikar, suap nasi+ikan
    ibu(out, cam, 1, -0.78, 4.25, { mode: "sit", expr: "laugh", prop: ["makan", t * 0.42], facing: 1, look: 1, tilt: 2, headTilt: 5, blink: lidAt(t, 331) }, 1.0);
    warga(out, cam, 0, 0.78, 4.25, { mode: "sit", expr: "laugh", prop: ["makan", t * 0.42 + 0.45], facing: -1, look: -1, tilt: -2, headTilt: 5, blink: lidAt(t, 310) }, 1.02, true);
    anak(out, cam, 0, 0.02, 4.65, { mode: "sit", expr: "grin", prop: ["makan", t * 0.5 + 0.2], facing: 0, look: 0, tilt: 0, headTilt: 6, blink: lidAt(t, 350) }, 0.94);
    hidanganFx(out, 0.0, 0.52, 4.62, 1.75);
  } else if (id === 26) {
    // antar sepiring ikan ke tetangga, jalan malam lampu jalan
    const jalan = ramp(u, 0.02, 0.9);
    anak(out, cam, 1, -0.88 + jalan * 1.5, 3.95, stroll("grin", "piringikan", 351, 1), 0.99);
    ibu(out, cam, 2, 0.78, 4.3, stand(jalan > 0.75 ? "laugh" : "grin", jalan > 0.75 ? "ulur" : "doa", 332, -1, -2), 0.98, true);
  } else if (id === 27) {
    // L28 gotong royong: fase MASJID dulu (cat tumbuh di dinding
    // masjid kiri @memperbaiki/masjid), warga berjalan menyeberang,
    // lalu fase MADRASAH (cat tumbuh di dinding madrasah kanan).
    const catMasjid = ramp(u, 0.36, 0.24);
    const catMadrasah = ramp(u, 0.69, 0.26);
    const pindah = ramp(u, 0.6, 0.12);
    if (catMasjid > 0.02) catFx(out, -1.42, 1.55, -3.05, catMasjid, 2.3);
    if (catMadrasah > 0.02) catFx(out, 1.42, 1.5, -3.05, catMadrasah, 2.3);
    const wx = -0.72 + pindah * 1.44;
    if (pindah > 0.04 && pindah < 0.96)
      warga(out, cam, 3, wx, 4.05, stroll("grin", "pegang", 313, 1), 1.18);
    else
      warga(out, cam, 3, wx, 4.05, stand("grin", ["sikatatas", t * 0.85], 313, pindah > 0.5 ? -1 : 1, pindah > 0.5 ? -3 : 3, -6), 1.18, pindah > 0.5);
    pemuda(out, cam, 0.58, 4.5, stroll("grin", "pegang", 340, -1, 0.2), 1.14, true);
    papanBawaFx(out, 0.52, 1.0 + catMadrasah * 0.22, 4.6, 1.45);
    anak(out, cam, 2, -0.88 + pindah * 1.15, 4.55,
      pindah > 0.04 && pindah < 0.96 ? stroll("grin", "kaleng", 352, 1, 0.4) : stand("grin", "kaleng", 352, 1, 2, 4), 1.04);
  } else if (id === 28) {
    // L03 "tiga titik": tiga papan lubuk berurutan di set sungai3,
    // warga berjalan menyusuri ketiganya, pemuda menunjuk deretan papan
    const susur = ramp(u, 0.08, 0.84);
    warga(out, cam, 1, -0.82 + susur * 1.05, 4.15, stroll("grin", ["jala", 0.2], 311, 1), 1.06);
    pemuda(out, cam, 0.8, 4.45, stand("grin", "tunjuk", 340, -1, -3, -5), 1.04, true);
    anak(out, cam, 0, -0.88, 4.65, stand("shock", "tunjuk", 350, 1, 3, -5), 0.94);
    ikanLompat(out, -0.55, 0.35, 0.45, 2.45, (u * 1.1 + 0.25) % 1, 1.3, "semah");
    riakFx(out, -0.1, 0.15, 2.75, t * 0.7, 1.6);
  } else if (id === 29) {
    // patroli malam: senter menyapu air, ikan lewat di berkas cahaya
    const jalan = ramp(u, 0.02, 0.92);
    const gx = -0.75 + jalan * 1.2;
    pemuda(out, cam, gx, 3.95, stroll("neutral", "senter", 340, 1), 1.04);
    senterFx(out, gx + 0.72, 1.05, 3.7, 1.55);
    ikanFx(out, 0.72, 0.5, 2.65, 1.1, t * 0.6, true, "semah");
    riakFx(out, 0.45, 0.16, 2.9, t * 0.8, 1.4);
  } else if (id === 30) {
    // anak ikan baru berkumpul lagi, induk menjaga
    anakIkanFx(out, -0.12 + Math.sin(t * 0.5) * 0.22, 1.45, 3.35, t * 0.8, 1.85);
    ikanFx(out, 0.42 + Math.cos(t * 0.42) * 0.3, 0.78, 3.7, 1.45, t * 0.6, true, "belido");
    gelembungFx(out, -0.78, 1.25, 3.5, t * 0.34);
    gelembungFx(out, 0.8, 1.5, 3.2, t * 0.3 + 0.5);
  } else if (id === 31) {
    // warga melambai dari tepi, ikan lewat di permukaan
    ibu(out, cam, 0, -0.5, 3.9, { mode: "stand", expr: "laugh", facing: 1, look: 1, tilt: 2, wave: Math.sin(t * 6.5), blink: lidAt(t, 330) }, 1.04);
    anak(out, cam, 0, 0.08, 4.2, { mode: "stand", expr: "laugh", facing: 1, look: 1, tilt: 2, wave: Math.sin(t * 7.5 + 1), blink: lidAt(t, 350) }, 0.96);
    pemuda(out, cam, 0.68, 4.0, stand("grin", "pegang", 340, -1, -2), 1.0, true);
    ikanFx(out, -0.8 + u * 1.6, 0.4, 2.5, 1.4, t * 0.6, false, "semah");
    riakFx(out, 0.0, 0.16, 2.8, t * 0.75, 1.75);
  } else if (id === 32) {
    // penutup hero wide: sungai tenang, warga melambai, ikan melompat
    ibu(out, cam, 1, -0.55, 4.1, { mode: "stand", expr: "laugh", facing: 1, look: 1, tilt: 2, wave: Math.sin(t * 6), blink: lidAt(t, 331) }, 1.05);
    pemuda(out, cam, 0.02, 4.2, { mode: "stand", expr: "grin", facing: 0, look: 0, tilt: 0, wave: Math.sin(t * 6.8 + 0.8), blink: lidAt(t, 340) }, 1.06);
    anak(out, cam, 1, 0.58, 4.35, { mode: "stand", expr: "laugh", facing: -1, look: -1, tilt: -2, wave: Math.sin(t * 7.4 + 1.6), blink: lidAt(t, 351) }, 1.0, true);
    ikanLompat(out, -0.65, 0.5, 0.58, 2.35, (u * 1.1 + 0.2) % 1, 1.65, "belido");
    riakFx(out, -0.15, 0.18, 2.7, t * 0.65, 1.9);

  } else if (id === 33) {
    // L02 dusun: warga berjalan lewat tepi tanpa menyentuh air, pemuda menjaga
    const jalan = ramp(u, 0.05, 0.9);
    warga(out, cam, 0, -0.85 + jalan * 1.25, 3.9, stroll("grin", "pegang", 310, 1), 1.03);
    ibu(out, cam, 0, -0.92 + jalan * 1.05, 4.55, stroll("neutral", "pegang", 330, 1, 0.4), 0.95);
    pemuda(out, cam, 0.72, 4.25, stand("neutral", "tunjuk", 340, -1, -2), 0.98, true);
    ikanFx(out, -0.7 + u * 1.4, 0.38, 2.45, 1.35, t * 0.6, false, "semah");
    riakFx(out, 0.0, 0.15, 2.75, t * 0.7, 1.7);
  } else if (id === 34) {
    // L05 hukuman adat+sosial: tetua/panitia tegas, warga lain menjauh
    const jauh = ramp(u, 0.5, 0.45);
    panitia(out, cam, 0.35, 3.9, stand("stern", "tunjuk", 341, -1, -3), 1.06, true);
    warga(out, cam, 0, -0.35 - jauh * 0.45, 3.95, stand("nervous", ["jala", 0.4 - jauh * 0.3], 310, 1, 3, 6), 1.03);
    ibu(out, cam, 0, 0.72 + jauh * 0.08, 4.5, stand("neutral", "pegang", 330, 1, 2, 4), 0.94);
    pemuda(out, cam, -0.8, 4.55, stand("stern", "pegang", 340, 1, 2), 0.95);
  } else if (id === 35) {
    // L09 dialog: pemuda menunjuk ikan lalu menggeleng, jala berhenti
    const geleng = u > 0.6 ? Math.sin(t * 6) * 7 : 0;
    pemuda(out, cam, 0.55, 3.85, stand("stern", "tunjuk", 340, -1, -3, geleng), 1.08, true);
    warga(out, cam, 0, -0.45, 3.9, stand("nervous", ["jala", 0.55], 310, 1, 3, 5), 1.05);
    ikanFx(out, -0.05 + Math.sin(t * 0.7) * 0.25, 0.42, 2.5, 1.5, t * 0.65, false, "belido");
    riakFx(out, -0.05, 0.16, 2.8, t * 0.75, 1.6);
  } else if (id === 36) {
    // L11 lubuk dalam tenang: satu ikan besar lambat di cekungan
    ikanFx(out, -0.22 + Math.sin(t * 0.35) * 0.26, 1.35, 3.3, 1.72, t * 0.45, false, "semah");
    ikanFx(out, 0.55 + Math.cos(t * 0.3) * 0.22, 0.75, 3.7, 1.25, t * 0.4 + 0.3, true, "belido");
    gelembungFx(out, -0.75, 1.2, 3.5, t * 0.25);
    gelembungFx(out, 0.8, 1.05, 3.4, t * 0.22 + 0.5);
  } else if (id === 37) {
    // L13 diambil tiap hari: ikan besar pergi/hilang, tinggal ikan kecil
    const pergi = ramp(u, 0.1, 0.7);
    if (pergi < 0.92) ikanFx(out, -0.2 + pergi * 1.15, 1.75, 3.2, 1.7, t * 0.7, false, "semah");
    if (pergi < 0.7) ikanFx(out, 0.35 + pergi * 0.9, 1.05, 3.55, 1.45, t * 0.65 + 0.3, false, "belido");
    anakIkanFx(out, -0.25 + Math.sin(t * 0.5) * 0.18, 0.85, 3.6, t * 0.8, 1.6);
    gelembungFx(out, 0.78, 1.3, 3.4, t * 0.3);
  } else if (id === 38) {
    // L16 anak menyeberang jembatan kayu dusun (set "jembatan" di
    // world.ts: dek papan berbalok + tiang pancang + pagar bambu +
    // tangga dua tepi), ikan besar berenang di air DI BAWAH dek.
    // Kaki anak menapak permukaan dek y=0,78, bukan papan melayang.
    const jalan = ramp(u, 0.05, 0.88);
    anak(out, cam, 0, -0.4 + jalan * 1.22, 4.02, stroll("laugh", "tunjuk", 350, 1), 0.97, false, 0.78);
    anak(out, cam, 1, -0.95 + jalan * 1.28, 3.72, stroll("grin", "pegang", 351, 1, 0.45), 0.92, false, 0.78);
    ikanFx(out, 0.72 - u * 1.44, 0.3, 5.18, 1.5, t * 0.6, true, "semah");
    riakFx(out, 0.72 - u * 1.44, 0.1, 5.32, t * 0.7, 1.7);
  } else if (id === 39) {
    // L17 bapak pulang senja jala kosong, menoleh ke sungai
    const jalan = ramp(u, 0.05, 0.88);
    warga(out, cam, 0, 0.75 - jalan * 1.45, 3.9, stroll(u > 0.65 ? "neutral" : "relief", ["jala", 0.16], 310, -1), 1.04, true);
    pemuda(out, cam, 0.62, 4.5, stand("neutral", "pegang", 340, -1, -2, 3), 0.95, true);
    ikanFx(out, -0.65 + u * 1.2, 0.38, 2.45, 1.3, t * 0.55, false, "belido");
    riakFx(out, 0.05, 0.15, 2.75, t * 0.65, 1.6);
  } else if (id === 40) {
    // L21 perantau berdatangan, warga menyiapkan jala (jala naik @menyiapkan)
    const siap = ramp(u, 0.57, 0.38);
    const datang = ramp(u, 0.05, 0.7);
    perantau(out, cam, -0.95 + datang * 0.75, 4.0, stroll("laugh", "koperansel", 343, 1), 1.02);
    warga(out, cam, 0, 0.35, 3.9, stand("grin", ["jala", 0.25 + siap * 0.65], 310, -1, -3), 1.05, true);
    warga(out, cam, 2, 0.8, 4.45, stand("laugh", ["jala", 0.2 + siap * 0.6], 312, -1, -2), 0.97, true);
    if (siap > 0.55) jalaTerbangFx(out, 0.5, 1.16, 4.95, (siap - 0.55) * 1.4, 1.2);
  } else if (id === 41) {
    // L23 jala dilempar membuka, ikan melompat, air muncrat
    const lempar = ramp(u, 0.03, 0.3);
    warga(out, cam, 0, -0.58, 3.85, stand("laugh", lempar > 0.8 ? "jangkau" : ["jala", 0.35 + lempar * 0.65], 310, 1, 4, 2), 1.08, false, -0.26);
    pemuda(out, cam, 0.62, 3.95, stand("laugh", "jangkau", 340, -1, -4, 2), 1.04, true, -0.26);
    if (lempar > 0.35) {
      const k = Math.min(1, (lempar - 0.35) / 0.65);
      jalaTerbangFx(out, -0.48 + k * 0.22, 1.52 - k * 0.84, 4.5 + k * 0.6, k, 1.55);
      if (k > 0.82) splashFx(out, -0.26, 0.5, 5.15, 1.2, (k - 0.82) * 4);
    }
    ikanLompat(out, 0.55, -0.15, 0.42, 3.1, Math.max(0, Math.min(1, (u - 0.3) / 0.64)), 1.65, "semah");
    splashFx(out, -0.35, 0.5, 4.3, 1.25, t * 1.8);
    splashFx(out, 0.55, 0.48, 4.25, 1.05, t * 1.8 + 0.5);
  } else if (id === 42) {
    // L26 hasil dikumpulkan (keranjang) dan ditimbang (jarum naik @0.57)
    const naik = ramp(u, 0.52, 0.42);
    timbangFx(out, 0.05, 1.28, 3.75, naik * 0.86, 1.42);
    keranjangIkanFx(out, -0.6, 0.5, 4.35, 0.92, 0.92, t * 1.2);
    panitia(out, cam, -0.55, 4.2, stand("grin", "jangkau", 341, 1, 4, 7), 1.02);
    warga(out, cam, 0, 0.68, 4.2, stand(naik > 0.7 ? "laugh" : "grin", "pegang", 310, -1, -3, 5), 1.01, true);
  }
  // zona aman fx: pusat x +-0.88 (blob bayangan sudah di posisi tokoh;
  // hujan/gelombang lebar dibiarkan, pusatnya tetap di dalam zona)
  for (const fx of out.fx) {
    if (fx.key.startsWith("blob|") || fx.key.startsWith("cat36")) continue;
    fx.x = Math.max(-0.88, Math.min(0.88, fx.x));
  }
  return out;
};
export { FPS };
