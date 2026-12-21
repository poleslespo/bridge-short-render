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

// ---------------- tokoh Ep.34 Penyapu Ranjau Paku Jakarta ----------------
// AUDIT TARGET: kawat magnet NEMPEL genggaman (prop kartu toon magnet/
// magnetkecil), magnet menyentuh aspal kanan-bawah tokoh, paku nempel
// berurutan (count naik), ember bertambah isi, ban bocor kena paku,
// ancaman motor lewat TEGAK jalan lurus (lean 0). Nol label atas.
const ROHMAN: Outfit = { jacket: "#3f6fb5", pants: "#37404d", boots: "#2b2b33", hat: "cap", cap: "#2f7a5a", skin: "#a8744e", belt: null };
const KONDEKTUR: Outfit = { jacket: "#e8a13a", pants: "#37404d", boots: "#2b2b33", hat: "cap", cap: "#c2453a", skin: "#c99067", belt: null };
const TAMBAL: Outfit = { jacket: "#5a6b5a", pants: "#4a4238", boots: "#2b2b33", hat: "cap", cap: "#37404d", skin: "#8a5f3f", belt: null };
const OKNUM: Outfit = { jacket: "#2e3438", pants: "#23272c", boots: "#1a1d20", hat: "cap", cap: "#1a1d20", skin: "#a8744e", belt: null };
const REKAN_O: Outfit[] = [
  { jacket: "#2f7a5a", pants: "#37404d", boots: "#2b2b33", hat: "cap", cap: "#e8a13a", skin: "#c99067", belt: null },
  { jacket: "#c2a24a", pants: "#5a4a2a", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#a8744e", belt: null },
  { jacket: "#5a6fb5", dress: "#6e84c9", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#b8d4e8", skin: "#c99067", gamis: true },
  { jacket: "#7a4a3a", pants: "#3b4530", boots: "#4a3426", hat: "cap", cap: "#2f7a5a", skin: "#8a5f3f", belt: null },
];
type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false) => {
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  blob(out, x, y, z, scale);
};
const rohman = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.98, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 91, o: ROHMAN, okey: "rohman34" }, x, y, z, fo, scale, mirror);
const kondektur = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.97, mirror = false) =>
  addPerson(out, cam, { i: 94, o: KONDEKTUR, okey: "kondektur34" }, x, 0, z, fo, scale, mirror);
const tambal = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.96, mirror = false) =>
  addPerson(out, cam, { i: 95, o: TAMBAL, okey: "tambal34" }, x, 0, z, fo, scale, mirror);
const oknum = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.97, mirror = false) =>
  addPerson(out, cam, { i: 96, o: OKNUM, okey: "oknum34" }, x, 0, z, fo, scale, mirror);
const rekan = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.96, mirror = false) =>
  addPerson(out, cam, { i: 100 + v, o: REKAN_O[v % REKAN_O.length], okey: "rekan34_" + (v % REKAN_O.length) }, x, 0, z, fo, scale, mirror);

// ---------------- properti fx Ep.34 ----------------
const sparkle = (out: Stage, x: number, y: number, z: number, s: number, ph = 0) => {
  const k = 0.65 + 0.35 * Math.sin(ph * Math.PI * 2);
  out.fx.push({ key: "spark34", cw: 120, ch: 120, draw: (p) => {
    p.poly([[60, 4], [70, 50], [116, 60], [70, 70], [60, 116], [50, 70], [4, 60], [50, 50]], "#ffe98a", 4);
    p.ell(60, 60, 11, 11, "#fff6c8", 0);
  }, x, y, z, w: s * k, h: s * k, soft: true });
};
/** paku bertebaran di aspal: count paku terbaca (kepala+batang berkilau),
 *  tersebar deterministik di area kartu; hilang saat count turun. */
const pakuScatter = (out: Stage, x: number, z: number, count: number, w = 2.6, seed = 3) => {
  const n = Math.max(0, Math.min(60, Math.round(count)));
  if (!n) return;
  out.fx.push({ key: `paku34_${seed}_${n}`, cw: 640, ch: 300, draw: (p) => {
    const rnd = (i: number, k: number) => { const v = Math.sin(i * 127.1 + seed * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < n; i++) {
      const px = 36 + rnd(i, 1) * 568, py = 60 + rnd(i, 2) * 205;
      const a = rnd(i, 3) * Math.PI, L = 34 + rnd(i, 4) * 22;
      const dx = Math.cos(a) * L, dy = Math.sin(a) * L * 0.42;
      p.stroke([[px, py], [px + dx, py + dy]], 7, "#7d848c");
      p.stroke([[px - dy * 0.32, py + dx * 0.14], [px + dy * 0.32, py - dx * 0.14]], 8, "#d8dde2");
      p.dot(px + dx * 0.55, py + dy * 0.55, 3.5, "#ffffff");
    }
  }, x, y: 0.16, z, w, h: w * 0.47 });
};
/** ember paku di tanah, isi naik sesuai fill 0..1 */
const emberPaku = (out: Stage, x: number, z: number, fill: number, s = 0.72, col = "#2f7fc4") => {
  const fk = Math.round(Math.max(0, Math.min(1, fill)) * 10);
  out.fx.push({ key: `ember34_${col}_${fk}`, cw: 320, ch: 360, draw: (p) => {
    const isiY = 150 - fk * 7.5;
    // pegangan lengkung
    const handle: [number, number][] = [];
    for (let i = 0; i <= 16; i++) { const a = Math.PI * (i / 16); handle.push([160 - Math.cos(a) * 104, 128 - Math.sin(a) * 92]); }
    p.stroke(handle, 11, "#37404d");
    // badan ember melengkung
    const body: [number, number][] = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; body.push([160 - 118 * (1 - 0.2 * t * t) - Math.sin(t * Math.PI) * 9, 128 + 202 * t]); }
    for (let i = 12; i >= 0; i--) { const t = i / 12; body.push([160 + 118 * (1 - 0.2 * t * t) + Math.sin(t * Math.PI) * 9, 128 + 202 * t]); }
    p.poly(body, col, 9);
    p.poly([[62, 196], [258, 196], [252, 252], [68, 252]], "rgba(255,255,255,0.24)", 0);
    // bibir + permukaan paku (gundukan baja + batang paku nongol)
    p.ell(160, 128, 118, 22, "#5a626c", 8);
    if (fk > 0) {
      p.ell(160, isiY, 104, 20 + fk * 2.2, "#8d949c", 6);
      for (let i = 0; i < fk * 3; i++) {
        const px = 82 + ((i * 53) % 156), py = isiY - 8 - ((i * 29) % 26);
        p.stroke([[px, py + 20], [px + ((i % 5) - 2) * 9, py - 16]], 7, "#c9ccd2");
        p.stroke([[px - 10, py - 18], [px + 10, py - 18]], 7, "#e8ecf0");
      }
    }
  }, x, y: s * 0.5, z, w: s * 0.89, h: s });
};
/** motor bebek + pengendara helm, hadap kanan (flip=kiri). Jalan lurus
 *  TEGAK lean 0 selalu; rot hanya progresif saat ban bocor/oleng berhenti.
 *  flat=true ban belakang kempes gepeng + paku nancap. */
const motorFx = (out: Stage, x: number, y: number, z: number, s: number,
  opts: { flip?: boolean; rider?: boolean; jacket?: string; helm?: string; rot?: number; parked?: boolean; flat?: boolean } = {}) => {
  const { flip = false, rider = true, jacket = "#3f6fb5", helm = "#c2453a", rot = 0, parked = false, flat = false } = opts;
  out.fx.push({ key: `motor34_${rider ? 1 : 0}_${parked ? 1 : 0}_${flat ? 1 : 0}_${jacket}_${helm}`, cw: 780, ch: 560, draw: (p) => {
    for (const wx of [196, 606]) {
      const isFlat = flat && wx === 196;
      p.ell(wx, isFlat ? 478 : 452, 80, isFlat ? 52 : 80, "#2b2b33", 10);
      p.ell(wx, isFlat ? 478 : 452, 46, isFlat ? 30 : 46, "#d8dde2", 7);
      p.ell(wx, isFlat ? 478 : 452, 15, 15, "#5a626c", 5);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; p.stroke([[wx, isFlat ? 478 : 452], [wx + Math.cos(a) * 42, (isFlat ? 478 : 452) + Math.sin(a) * (isFlat ? 26 : 42)]], 7, "#8d949c"); }
    }
    if (flat) { // paku nancap di ban belakang + garis kempes
      p.stroke([[150, 512], [118, 548]], 9, "#c9ccd2");
      p.stroke([[104, 540], [134, 556]], 9, "#e8ecf0");
    }
    p.poly([[196, 452], [300, 330], [452, 322], [540, 396], [606, 452]], "#37404d", 8);
    p.poly([[252, 336], [470, 318], [520, 368], [430, 408], [300, 396]], "#2f6fb5", 9);
    p.poly([[286, 296], [486, 296], [500, 330], [300, 336]], "#2b2b33", 8);
    if (parked) p.stroke([[392, 408], [348, 532]], 16, "#37404d");
    p.poly([[486, 288], [566, 238], [606, 452], [548, 452], [512, 340]], "#245a94", 8);
    p.stroke([[560, 262], [606, 452]], 17, "#5a626c");
    p.ell(574, 252, 30, 24, "#ffe98a", 7);
    p.stroke([[548, 238], [512, 196], [470, 202]], 15, "#37404d");
    p.ell(466, 202, 17, 17, "#2b2b33", 5);
    p.stroke([[300, 430], [470, 452]], 20, "#9aa4ae");
    p.poly([[196, 452], [252, 336], [300, 336], [262, 452]], "#245a94", 7);
    if (rider) {
      p.stroke([[392, 318], [486, 356], [442, 442]], 42, "#37404d");
      p.stroke([[442, 442], [492, 448]], 26, "#2b2b33");
      // torso TEGAK vertikal (jalan lurus)
      p.poly([[344, 322], [352, 172], [440, 164], [462, 306], [428, 340]], jacket, 10);
      p.poly([[352, 172], [440, 164], [448, 232], [364, 242]], "rgba(255,255,255,0.22)", 0);
      p.stroke([[430, 200], [512, 208], [472, 204]], 34, jacket);
      p.dot(470, 203, 17, "#a8744e");
      p.ell(408, 104, 60, 64, "#a8744e", 9);
      // helm + kaca
      p.arc(408, 108, 66, 68, 180, 360, 34, helm);
      p.poly([[442, 62], [486, 88], [478, 122], [440, 112]], "rgba(190,228,248,0.85)", 6);
      p.dot(442, 112, 7, "#241726");
      p.arc(438, 132, 17, 13, 15, 150, 7, "#5a1e28");
    }
  }, x, y, z, w: flip ? -s : s, h: s * 0.72, rot });
};
/** sepeda + pengendara mengayuh (phase pedal), hadap kanan */
const sepedaFx = (out: Stage, x: number, y: number, z: number, s: number, phase: number, jacket = "#3f6fb5") => {
  const pk = Math.round(((phase % 1) + 1) % 1 * 8);
  out.fx.push({ key: `sepeda34_${pk}_${jacket}`, cw: 780, ch: 560, draw: (p) => {
    for (const wx of [190, 600]) {
      p.arc(wx, 440, 92, 92, 0, 360, 13, "#2b2b33");
      p.arc(wx, 440, 78, 78, 0, 360, 5, "#9aa4ae");
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + pk * 0.4; p.stroke([[wx, 440], [wx + Math.cos(a) * 80, 440 + Math.sin(a) * 80]], 5, "#c9ccd2"); }
      p.dot(wx, 440, 13, "#5a626c");
    }
    // rangka sepeda
    p.stroke([[190, 440], [380, 300], [600, 440]], 15, "#c2453a");
    p.stroke([[380, 300], [420, 440], [190, 440]], 15, "#a83a30");
    p.stroke([[420, 440], [545, 292], [600, 440]], 15, "#c2453a");
    p.stroke([[545, 292], [585, 252], [630, 262]], 13, "#37404d"); // setang
    p.poly([[330, 282], [420, 276], [428, 300], [338, 306]], "#2b2b33", 7); // sadel
    p.arc(420, 440, 34, 34, 0, 360, 9, "#5a626c"); // gir
    // kaki mengayuh
    const a1 = pk / 8 * Math.PI * 2;
    const f1: [number, number] = [420 + Math.cos(a1) * 52, 440 + Math.sin(a1) * 52];
    const f2: [number, number] = [420 - Math.cos(a1) * 52, 440 - Math.sin(a1) * 52];
    p.stroke([[392, 312], [470, 372], f1], 38, "#37404d");
    p.stroke([[380, 318], [440, 392], f2], 38, "#2e3642");
    p.dot(f1[0], f1[1], 15, "#2b2b33"); p.dot(f2[0], f2[1], 15, "#2b2b33");
    // torso tegak + lengan ke setang + kepala topi
    p.poly([[338, 316], [348, 168], [436, 160], [458, 300], [422, 334]], jacket, 10);
    p.stroke([[426, 196], [540, 238], [592, 258]], 32, jacket);
    p.dot(594, 259, 16, "#a8744e");
    p.ell(402, 100, 59, 63, "#a8744e", 9);
    p.poly([[342, 84], [350, 40], [446, 32], [468, 78], [424, 92], [370, 94]], "#2f7a5a", 8);
    p.poly([[434, 74], [506, 88], [500, 108], [438, 100]], "#256348", 7);
    p.dot(436, 108, 7, "#241726");
    p.arc(432, 128, 17, 13, 15, 150, 7, "#5a1e28");
    // tas kerja di boncengan
    p.poly([[196, 330], [300, 322], [306, 404], [202, 412]], "#37404d", 8);
    p.poly([[196, 330], [300, 322], [302, 356], [198, 362]], "#e8a13a", 0);
  }, x, y, z, w: s, h: s * 0.72 });
};
/** mobil pribadi (sopir) hadap kanan */
const mobilFx = (out: Stage, x: number, y: number, z: number, s: number, col = "#d8dde2") => {
  out.fx.push({ key: "mobil34_" + col, cw: 900, ch: 460, draw: (p) => {
    for (const wx of [210, 690]) {
      p.ell(wx, 380, 74, 74, "#2b2b33", 10);
      p.ell(wx, 380, 42, 42, "#c9ccd2", 7);
      p.ell(wx, 380, 14, 14, "#5a626c", 5);
    }
    p.poly([[60, 380], [70, 268], [180, 248], [300, 140], [560, 132], [700, 240], [830, 262], [846, 380], [772, 380], [752, 322], [640, 322], [618, 380], [292, 380], [268, 322], [152, 322], [132, 380]], col, 10);
    p.poly([[322, 156], [430, 152], [430, 238], [262, 244]], "#9fd0e8", 7);
    p.poly([[452, 152], [548, 154], [648, 240], [452, 240]], "#9fd0e8", 7);
    p.stroke([[440, 150], [440, 372]], 9, "#8d949c");
    p.stroke([[470, 282], [536, 282]], 11, "#5a626c");
    p.ell(826, 300, 26, 18, "#ffe98a", 6);
    p.ell(78, 300, 20, 16, "#c2453a", 6);
    p.poly([[70, 340], [846, 340], [846, 366], [70, 366]], "rgba(90,98,108,0.35)", 0);
  }, x, y, z, w: s, h: s * 0.51 });
};
/** bus Kopaja hadap kanan, pintu terbuka (kondektur di pintu digambar tokoh) */
const busFx = (out: Stage, x: number, y: number, z: number, s: number) => {
  out.fx.push({ key: "bus34", cw: 980, ch: 560, draw: (p) => {
    for (const wx of [230, 760]) {
      p.ell(wx, 462, 82, 82, "#2b2b33", 10);
      p.ell(wx, 462, 46, 46, "#c9ccd2", 7);
      p.ell(wx, 462, 15, 15, "#5a626c", 5);
    }
    p.poly([[52, 462], [52, 120], [120, 74], [820, 74], [928, 150], [928, 462], [852, 462], [838, 398], [682, 398], [668, 462], [322, 462], [308, 398], [152, 398], [138, 462]], "#e8a13a", 11);
    p.poly([[52, 330], [928, 330], [928, 396], [52, 396]], "#2f7a72", 0);
    p.poly([[52, 120], [928, 120], [928, 152], [52, 152]], "#c2453a", 0);
    for (let i = 0; i < 5; i++) {
      const wx = 110 + i * 132;
      p.poly([[wx, 176], [wx + 104, 176], [wx + 104, 282], [wx, 282]], "#bfe3f5", 8);
      p.stroke([[wx + 14, 268], [wx + 52, 190]], 9, "rgba(255,255,255,0.7)");
    }
    p.poly([[800, 176], [896, 200], [896, 282], [800, 282]], "#bfe3f5", 8); // kaca depan
    // pintu terbuka gelap dekat belakang
    p.poly([[96, 176], [196, 176], [196, 452], [96, 452]], "#2e3438", 9);
    p.poly([[96, 176], [132, 176], [132, 452], [96, 452]], "#f2c94c", 0);
    p.ell(906, 356, 24, 20, "#ffe98a", 6);
    p.ell(66, 356, 16, 20, "#c2453a", 6);
  }, x, y, z, w: s, h: s * 0.57 });
};
/** magnet besar serah-terima di antara dua tangan */
const magnetBesarFx = (out: Stage, x: number, y: number, z: number, s: number, nails = 0) => {
  const nk = Math.round(Math.max(0, Math.min(10, nails)));
  out.fx.push({ key: "magnetbesar34_" + nk, cw: 420, ch: 300, draw: (p) => {
    p.arc(210, 62, 30, 30, 0, 360, 13, "#5a626c"); // mata kait + kawat
    p.stroke([[210, 92], [210, 118]], 13, "#37404d");
    p.poly([[56, 118], [364, 118], [364, 232], [56, 232]], "#c2453a", 11);
    p.poly([[56, 192], [150, 192], [150, 232], [56, 232]], "#ece6d4", 0);
    p.poly([[270, 192], [364, 192], [364, 232], [270, 232]], "#ece6d4", 0);
    p.stroke([[76, 140], [344, 140]], 11, "rgba(255,255,255,0.55)");
    for (let i = 0; i < nk; i++) {
      const px = 84 + i * 28;
      p.stroke([[px, 236], [px + ((i % 3) - 1) * 12, 282]], 9, "#8d949c");
      p.stroke([[px - 13, 234], [px + 13, 234]], 9, "#d8dde2");
    }
  }, x, y, z, w: s, h: s * 0.71 });
};
/** ponsel SMS teror: gelembung simbol (tanpa teks terbaca) */
const phoneSmsFx = (out: Stage, x: number, y: number, z: number, s: number, bubbles: number) => {
  const bk = Math.max(0, Math.min(4, Math.round(bubbles)));
  out.fx.push({ key: "sms34_" + bk, cw: 360, ch: 560, draw: (p) => {
    p.poly([[70, 30], [290, 30], [290, 530], [70, 530]], "#2b2b33", 11);
    p.poly([[92, 74], [268, 74], [268, 462], [92, 462]], "#dfeaf2", 0);
    p.ell(180, 500, 22, 22, "#5a626c", 6);
    for (let i = 0; i < bk; i++) {
      const by = 104 + i * 86;
      p.poly([[112, by], [248, by], [248, by + 62], [150, by + 62], [122, by + 84], [126, by + 62], [112, by + 62]], i % 2 ? "#f2c94c" : "#ffffff", 7);
      // simbol coretan marah: garis zigzag + tanda seru bentuk
      p.stroke([[132, by + 24], [162, by + 14], [188, by + 30], [222, by + 18]], 8, "#c2453a");
      p.stroke([[136, by + 44], [196, by + 44]], 8, "#8d949c");
      p.dot(232, by + 22, 8, "#c2453a"); p.stroke([[232, by + 34], [232, by + 50]], 8, "#c2453a");
    }
  }, x, y, z, w: s * 0.64, h: s });
};
/** timbangan duduk + ember di atasnya, jarum naik sesuai k */
const timbanganFx = (out: Stage, x: number, z: number, k: number, s = 1.5) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 10);
  out.fx.push({ key: "timbang34_" + kk, cw: 520, ch: 560, draw: (p) => {
    // alas + tiang + piringan
    p.poly([[110, 520], [410, 520], [386, 462], [134, 462]], "#37404d", 9);
    p.poly([[238, 462], [282, 462], [282, 250], [238, 250]], "#5a626c", 8);
    p.ell(260, 238, 196, 34, "#c9ccd2", 9);
    p.ell(260, 230, 178, 27, "#e8ecf0", 0);
    // ember paku di piringan
    const body: [number, number][] = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; body.push([260 - 118 * (1 - 0.2 * t * t), 62 + 150 * t]); }
    for (let i = 12; i >= 0; i--) { const t = i / 12; body.push([260 + 118 * (1 - 0.2 * t * t), 62 + 150 * t]); }
    p.poly(body, "#2f7fc4", 9);
    p.ell(260, 62, 118, 21, "#8d949c", 8);
    for (let i = 0; i < 14; i++) {
      const px = 178 + ((i * 47) % 164), py = 44 - ((i * 23) % 24);
      p.stroke([[px, py + 22], [px + ((i % 5) - 2) * 8, py - 14]], 7, "#c9ccd2");
      p.stroke([[px - 10, py - 16], [px + 10, py - 16]], 7, "#e8ecf0");
    }
    // dial jarum
    p.ell(260, 392, 86, 86, "#f7f2e4", 10);
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (0.78 + i * 0.18);
      p.stroke([[260 + Math.cos(a) * 62, 392 + Math.sin(a) * 62], [260 + Math.cos(a) * 76, 392 + Math.sin(a) * 76]], 7, "#37404d");
    }
    const na = Math.PI * (0.78 + kk / 10 * 1.44);
    p.stroke([[260, 392], [260 + Math.cos(na) * 66, 392 + Math.sin(na) * 66]], 11, "#c2453a");
    p.dot(260, 392, 13, "#37404d");
  }, x, y: s * 0.54, z, w: s * 0.93, h: s });
};
/** karung paku gembung */
const karungPaku = (out: Stage, x: number, z: number, s = 0.95) => {
  out.fx.push({ key: "karung34", cw: 340, ch: 400, draw: (p) => {
    for (let i = 0; i < 8; i++) {
      const px = 104 + i * 19;
      p.stroke([[px, 122], [px + ((i % 5) - 2) * 11, 52 + (i % 3) * 18]], 8, "#c9ccd2");
      p.stroke([[px - 11, 50 + (i % 3) * 18], [px + 11, 50 + (i % 3) * 18]], 8, "#e8ecf0");
    }
    const body: [number, number][] = [[98, 122], [238, 114], [282, 166], [300, 252], [284, 340], [232, 382], [128, 386], [66, 358], [44, 282], [54, 196], [72, 146]];
    p.poly(body, "#ddd0ae", 10);
    p.clip(body, () => {
      for (let i = -3; i < 10; i++) p.stroke([[34 + i * 36, 110], [92 + i * 36, 392]], 6, "rgba(150,130,92,0.5)");
      p.poly([[34, 254], [312, 212], [312, 256], [34, 300]], "rgba(47,122,90,0.8)", 0);
    });
    p.poly(body, "rgba(0,0,0,0)", 10);
    p.poly([[90, 100], [246, 92], [240, 126], [96, 134]], "#c4b28a", 9);
  }, x, y: s * 0.5, z, w: s * 0.85, h: s });
};
/** ledakan teriakan ancaman (simbol, tanpa teks) */
const teriakFx = (out: Stage, x: number, y: number, z: number, s: number, ph: number) => {
  const k = 0.82 + 0.18 * Math.sin(ph * Math.PI * 2);
  out.fx.push({ key: "teriak34", cw: 420, ch: 300, draw: (p) => {
    const pts: [number, number][] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, r = i % 2 ? 78 : 168;
      pts.push([210 + Math.cos(a) * r, 150 + Math.sin(a) * r * 0.68]);
    }
    p.poly(pts, "#f2c94c", 10);
    p.stroke([[150, 108], [196, 150], [150, 192]], 17, "#c2453a");
    p.stroke([[216, 108], [262, 150], [216, 192]], 17, "#c2453a");
    p.dot(292, 118, 13, "#c2453a"); p.stroke([[292, 140], [292, 196]], 15, "#c2453a");
  }, x, y, z, w: s * k, h: s * 0.71 * k, soft: true });
};
/** garis kecepatan motor ancaman lewat */
const speedFx = (out: Stage, x: number, y: number, z: number, s: number, flip = false) => {
  out.fx.push({ key: "speed34", cw: 560, ch: 300, draw: (p) => {
    for (let i = 0; i < 7; i++) {
      const ly = 44 + i * 36, len = 300 - (i % 3) * 72;
      p.stroke([[560 - len, ly], [548, ly]], 13, i % 2 ? "rgba(255,255,255,0.85)" : "rgba(190,228,248,0.9)");
    }
  }, x, y, z, w: flip ? -s : s, h: s * 0.54, soft: true });
};
/** desis ban bocor: semburan udara */
const desisFx = (out: Stage, x: number, y: number, z: number, k: number) => {
  if (k <= 0 || k >= 1) return;
  out.fx.push({ key: "desis34", cw: 360, ch: 300, draw: (p) => {
    for (let i = 0; i < 12; i++) {
      const bx = 60 + ((i * 67) % 250), by = 250 - ((i * 53) % 180);
      p.ell(bx, by, 17, 13, "rgba(232,246,250,0.92)", 4);
    }
    p.arc(180, 272, 132, 34, 180, 360, 11, "#cfe8f2");
  }, x, y: y + k * 0.3, z, w: 0.8 + k * 0.9, h: 0.66 + k * 0.75, soft: true });
};
const matahariFx = (out: Stage, x: number, y: number, z: number, s = 0.9) => {
  out.fx.push({ key: "matahari34", cw: 240, ch: 240, draw: (p) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      p.stroke([[120 + Math.cos(a) * 62, 120 + Math.sin(a) * 62], [120 + Math.cos(a) * 98, 120 + Math.sin(a) * 98]], 15, "#f2a83a");
    }
    p.ell(120, 120, 56, 56, "#ffd98a", 8);
    p.ell(102, 104, 20, 14, "#fff3c8", 0);
  }, x, y, z, w: s, h: s, soft: true });
};

/** staging per beat 1:1 naskah Ep.34. Zona aksi z~3,6 di lajur dekat
 *  jalan raya lurus; motor lewat lajur z=1,35 (jauh) / 4,95 (dekat). */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const f = Math.round(t * FPS);
  const { u } = beatLocal(f);
  const sisir = (big: boolean, count: number, expr: FrontOpts["expr"] = "stern"): FrontOpts => ({
    mode: "stand", expr, prop: [big ? "magnet" : "magnetkecil", t * 0.55, count],
    facing: 1, look: 1, tilt: 4, headTilt: 7, blink: lidAt(t, 91),
  });
  const motorLewat = (z: number, speed: number, off: number, jacket = "#3f6fb5", helm = "#c2453a", flip = false) => {
    const cyc = ((u * speed + off) % 1.35) - 0.175;
    const mx = flip ? 4.6 - cyc * 9.2 : -4.6 + cyc * 9.2;
    motorFx(out, mx, 0.72, z, 2.45, { flip, jacket, helm });
  };

  if (id === 1) {
    // L01 HOOK CU: sopir menyapu jalanan Jakarta pakai magnet kulkas
    pakuScatter(out, 1.15, 4.15, 42 - u * 26, 3.0, 1);
    emberPaku(out, -1.05, 4.25, 0.25 + u * 0.4, 0.78);
    rohman(out, cam, 0.05, 3.6, sisir(false, 2 + u * 11), 1.04);
    motorLewat(1.35, 1.15, 0.55, "#5a6fb5", "#e8a13a");
    sparkle(out, 0.95, 0.42, 4.3, 0.4, t * 1.6);
  } else if (id === 2) {
    // L02 PUSH trotoar: bukan petugas/disuruh — kerja sendiri sepulang kerja
    pakuScatter(out, 1.0, 4.2, 34 - u * 18, 2.8, 2);
    emberPaku(out, -0.95, 4.3, 0.45 + u * 0.3, 0.74);
    rohman(out, cam, 0.15, 3.6, sisir(false, 5 + u * 8, "neutral"), 1.0);
    motorLewat(1.35, 1.3, 0.1, "#7a4a3a", "#2f7a5a");
  } else if (id === 3) {
    // L03 TRACK parkiran: Pak Rohman sopir pribadi, mobil + kunci di tangan
    mobilFx(out, -0.7, 0.78, 2.2, 4.6, "#d8dde2");
    mobilFx(out, 3.9, 0.72, 0.6, 3.9, "#8fb8d8");
    rohman(out, cam, 0.55 + u * 0.7, 3.9, { mode: u < 0.85 ? "stroll" : "stand", phase: (t * 1.7) % 1,
      expr: "grin", prop: "kunci", facing: 1, look: 1, tilt: 2, blink: lidAt(t, 91) }, 1.0);
  } else if (id === 4) {
    // L04 TRACK golden: awal 2010 pulang kerja naik sepeda menyusuri jalan raya
    matahariFx(out, -3.4 + u * 1.2, 3.1, -3.5, 1.0);
    const sx = -2.3 + ramp(u, 0, 0.96) * 4.3;
    sepedaFx(out, sx, 0.78, 3.9, 2.65, t * 1.15);
    motorLewat(1.35, 1.5, 0.75, "#3f6fb5", "#c2453a");
  } else if (id === 5) {
    // L05 TILT-DOWN POV: Daan Mogot ratusan paku bertebaran, sepeda berhenti
    sepedaFx(out, -1.85, 0.8, 3.55, 2.7, 0.12);
    pakuScatter(out, 0.75, 4.35, 18 + ramp(u, 0.15, 0.7) * 42, 3.6, 5);
    pakuScatter(out, -0.6, 3.15, 10 + ramp(u, 0.3, 0.6) * 24, 2.6, 6);
    sparkle(out, 0.7, 0.35, 4.5, 0.5, t * 1.8);
    sparkle(out, 1.7, 0.3, 4.1, 0.38, t * 1.8 + 0.4);
    motorLewat(1.2, 1.2, 0.3, "#5a6fb5", "#37404d");
  } else if (id === 6) {
    // L06 PAN pagi perempatan: besoknya paku muncul lagi (bertambah saat pan)
    sepedaFx(out, -2.15, 0.78, 3.8, 2.5, 0.3);
    rohman(out, cam, -0.95, 3.7, { mode: "stand", expr: "shock", prop: "kepala", facing: 1, look: 1,
      tilt: 3, headTilt: 8, blink: lidAt(t, 91) }, 0.98);
    pakuScatter(out, 0.35, 4.3, 16 + ramp(u, 0.25, 0.65) * 38, 3.2, 7);
    pakuScatter(out, 2.15, 3.7, ramp(u, 0.45, 0.5) * 34, 2.7, 8);
    motorLewat(1.35, 1.35, 0.6, "#2f7a5a", "#e8a13a");
  } else if (id === 7) {
    // L07 DIAM CU: memungut satu-satu tangan kosong, paku berkurang ke ember
    const ambil = Math.floor(ramp(u, 0.05, 0.9) * 6);
    pakuScatter(out, 1.05, 4.25, 30 - ambil * 4, 2.7, 9);
    emberPaku(out, -0.85, 4.3, 0.18 + ambil * 0.11, 0.8);
    rohman(out, cam, 0.0, 3.6, { mode: "stand", expr: "stern",
      prop: "jangkau", facing: 1, look: 1, tilt: 7 + Math.sin(t * 3.4) * 2.4, headTilt: 12, blink: lidAt(t, 91) }, 1.03);
    sparkle(out, 0.82, 0.3, 4.35, 0.36, t * 2.0);
  } else if (id === 8) {
    // L08 PUSH ECU trotoar: magnet kulkas diikat kawat, diseret menyisir
    pakuScatter(out, 1.2, 4.25, 36 - u * 20, 2.9, 10);
    emberPaku(out, -1.0, 4.35, 0.35 + u * 0.3, 0.72);
    rohman(out, cam, 0.0, 3.6, sisir(false, 1 + u * 10), 1.05);
  } else if (id === 9) {
    // L09 DIAM ECU: paku menempel berurutan di magnet (count 0 -> penuh)
    pakuScatter(out, 1.35, 4.3, 40 - u * 30, 2.8, 11);
    rohman(out, cam, -0.1, 3.6, sisir(false, ramp(u, 0.05, 0.9) * 14, "grin"), 1.06);
    sparkle(out, 0.85, 0.4, 4.35, 0.46, t * 2.2);
    sparkle(out, 1.35, 0.28, 4.2, 0.34, t * 2.2 + 0.5);
  } else if (id === 10) {
    // L10 DIAM halte: kondektur Kopaja memberi magnet besar (serah tangan bertemu)
    busFx(out, -1.15, 1.02, 0.9, 6.4);
    const serah = ramp(u, 0.18, 0.55);
    kondektur(out, cam, -1.25 + serah * 0.35, 3.75, { mode: "stand", expr: "grin",
      prop: serah < 0.92 ? "ulur" : "doa", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 94) }, 0.99);
    rohman(out, cam, 1.15 - serah * 0.3, 3.7, { mode: "stand", expr: serah > 0.7 ? "laugh" : "shock",
      prop: "ulur", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 91) }, 1.0, true);
    magnetBesarFx(out, -0.05, 0.78 + Math.sin(Math.min(1, serah) * Math.PI) * 0.22, 4.05, 1.05, 0);
    emberPaku(out, 1.85, 4.35, 0.55, 0.72);
    pakuScatter(out, 0.4, 4.55, 20, 2.4, 12);
  } else if (id === 11) {
    // L11 TRACK golden: rutinitas sepulang kerja, magnet besar, ember makin penuh
    matahariFx(out, 3.3 - u * 0.8, 2.9, -3.5, 0.95);
    const ax = -1.55 + ramp(u, 0, 0.94) * 2.9;
    pakuScatter(out, ax + 1.25, 4.3, 34 - (u % 0.34) * 55, 2.7, 13);
    rohman(out, cam, ax, 3.6, sisir(true, 4 + (u % 0.34) * 26, "neutral"), 1.0);
    emberPaku(out, -2.35, 4.35, 0.65 + u * 0.3, 0.78);
    motorLewat(1.35, 1.25, 0.2, "#3f6fb5", "#c2453a");
  } else if (id === 12) {
    // L12 PAN POV pengendara berhenti bertanya -> Rohman menyisir
    const mx = -2.55 + ramp(u, 0, 0.45) * 1.15;
    motorFx(out, mx, 0.76, 4.35, 2.6, { jacket: "#7a4a3a", helm: "#2f7a5a" });
    teriakFx(out, mx + 0.75, 1.95, 4.5, 0.85, t * 0.9);
    pakuScatter(out, 1.15, 4.3, 30 - u * 14, 2.7, 14);
    emberPaku(out, 0.15, 4.4, 0.7, 0.72);
    rohman(out, cam, 1.05, 3.6, sisir(true, 6 + u * 7, "neutral"), 1.0);
  } else if (id === 13) {
    // L13 PUSH CU perempatan: paku ditebar bukan sampah — pola paku + tangan oknum bayangan
    pakuScatter(out, 0.55, 4.35, 22 + ramp(u, 0.2, 0.7) * 30, 3.3, 15);
    oknum(out, cam, 2.35, 2.55, { mode: "stroll", phase: (t * 1.9) % 1, expr: "stern",
      prop: "jangkau", facing: -1, look: -1, tilt: -5, headTilt: 10, blink: lidAt(t, 96) }, 0.92, true);
    rohman(out, cam, -1.05, 3.7, { mode: "stand", expr: "stern", prop: "tunjuk", facing: 1, look: 1,
      tilt: 3, headTilt: 6, blink: lidAt(t, 91) }, 1.0);
    sparkle(out, 0.55, 0.32, 4.45, 0.42, t * 2.0);
  } else if (id === 14) {
    // L14 DIAM tambal: motor kena paku, ban bocor mendesis, berhenti oleng
    pakuScatter(out, -0.5, 4.45, 26, 2.6, 16);
    const jalan = ramp(u, 0, 0.42), bocor = ramp(u, 0.42, 0.3);
    const mx = -2.7 + jalan * 2.55;
    motorFx(out, mx, 0.74 - bocor * 0.07, 4.05, 2.65,
      { jacket: "#5a6fb5", helm: "#e8a13a", flat: bocor > 0.35, rot: bocor * 0.055 });
    desisFx(out, mx - 0.95, 0.32, 4.45, ramp(u, 0.42, 0.5));
    if (bocor > 0.6) {
      rohman(out, cam, 1.75, 3.65, sisir(true, 9, "nervous"), 0.98);
      emberPaku(out, 2.55, 4.35, 0.8, 0.72);
    }
    tambal(out, cam, -2.9, 2.9, { mode: "stand", expr: "neutral", prop: "ulur", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 95) }, 0.9);
  } else if (id === 15) {
    // L15 PAN deretan tambal: bukan semua tukang — tukang baik menyapa, oknum jauh menyelinap
    tambal(out, cam, -1.85, 3.55, { mode: "stand", expr: "grin", prop: "doa", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 95) }, 0.97);
    rohman(out, cam, -0.55, 3.65, { mode: "stand", expr: "grin", prop: "doa", facing: -1, look: -1,
      tilt: -2, blink: lidAt(t, 91) }, 0.99, true);
    emberPaku(out, 0.25, 4.35, 0.85, 0.74);
    oknum(out, cam, 2.75 - ramp(u, 0.3, 0.65) * 0.9, 2.5, { mode: "stroll", phase: (t * 2.0) % 1,
      expr: "stern", prop: "jangkau", facing: -1, look: -1, tilt: -6, headTilt: 12, blink: lidAt(t, 96) }, 0.9, true);
    pakuScatter(out, 2.0, 4.35, ramp(u, 0.45, 0.5) * 30, 2.5, 17);
  } else if (id === 16) {
    // L16 CRANE basecamp: mendirikan komunitas, rekan datang satu-satu
    const datang = ramp(u, 0.08, 0.8);
    rohman(out, cam, 0.0, 3.65, { mode: "stand", expr: "laugh", prop: "ulur", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 91) }, 1.0);
    magnetBesarFx(out, 0.85, 0.55, 4.2, 1.0, 6);
    emberPaku(out, -0.95, 4.35, 0.9, 0.78);
    rekan(out, cam, 0, -2.9 + datang * 1.15, 3.8, { mode: datang < 0.95 ? "stroll" : "stand", phase: (t * 1.8) % 1,
      expr: "grin", prop: "embermerah", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 100) }, 0.96);
    rekan(out, cam, 1, 3.0 - datang * 1.2, 3.85, { mode: datang < 0.95 ? "stroll" : "stand", phase: (t * 1.8 + 0.4) % 1,
      expr: "grin", prop: ["magnet", t * 0.55, 5], facing: -1, look: -1, tilt: -3, headTilt: 6, blink: lidAt(t, 101) }, 0.96, true);
    rekan(out, cam, 2, -1.55, 4.35, { mode: "stand", expr: "laugh", prop: "doa", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 102) }, 0.94);
    rekan(out, cam, 3, 1.95, 4.4, { mode: "stand", expr: "grin", prop: "emberhijau", facing: -1, look: -1,
      tilt: -2, blink: lidAt(t, 103) }, 0.94, true);
  } else if (id === 17) {
    // L17 PUSH CU basecamp: Komunitas Saber — grup angkat magnet+ember di bawah spanduk
    rohman(out, cam, 0.0, 3.6, { mode: "stand", expr: "laugh", prop: ["magnet", t * 0.4, 12],
      facing: 1, look: 1, tilt: 3, headTilt: 4, blink: lidAt(t, 91) }, 1.02);
    rekan(out, cam, 0, -1.5, 3.8, { mode: "stand", expr: "grin", prop: "embermerah", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 100) }, 0.97);
    rekan(out, cam, 2, 1.55, 3.85, { mode: "stand", expr: "laugh", prop: "doa", facing: -1, look: -1,
      tilt: -2, blink: lidAt(t, 102) }, 0.95, true);
    emberPaku(out, -2.35, 4.35, 1, 0.8, "#c2453a");
    emberPaku(out, 2.4, 4.35, 1, 0.8, "#3f9a72");
    sparkle(out, 0.0, 2.35, 4.1, 0.45, t * 1.5);
  } else if (id === 18) {
    // L18 AERIAL-TRACK: grup menyisir jalan raya lurus lebar, motor tegak lewat
    const geser = ramp(u, 0, 0.95) * 2.2;
    rohman(out, cam, -1.6 + geser, 3.6, sisir(true, 8 + u * 6), 0.92);
    rekan(out, cam, 0, -0.2 + geser, 2.35, { mode: "stand", expr: "stern", prop: ["magnet", t * 0.55 + 0.3, 7],
      facing: 1, look: 1, tilt: 4, headTilt: 7, blink: lidAt(t, 100) }, 0.88);
    rekan(out, cam, 1, 1.15 + geser, 4.55, { mode: "stand", expr: "neutral", prop: ["magnet", t * 0.55 + 0.6, 9],
      facing: 1, look: 1, tilt: 4, headTilt: 7, blink: lidAt(t, 101) }, 0.95);
    rekan(out, cam, 3, -2.9 + geser, 4.5, { mode: "stroll", phase: (t * 1.6) % 1, expr: "grin",
      prop: "emberhijau", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 103) }, 0.94);
    pakuScatter(out, 1.9 + geser * 0.6, 4.15, 36 - u * 24, 3.2, 18);
    emberPaku(out, -3.3 + geser, 4.4, 0.95, 0.8);
    motorLewat(1.3, 1.6, 0.15, "#3f6fb5", "#c2453a");
    motorLewat(-2.6, 1.4, 0.65, "#7a4a3a", "#37404d", true);
  } else if (id === 19) {
    // L19 DIAM flyover sore: relawan dimusuhi oknum motor lewat meneriaki
    rohman(out, cam, -0.75, 3.65, sisir(true, 8, "nervous"), 1.0);
    rekan(out, cam, 0, 0.65, 3.8, { mode: "stand", expr: "nervous", prop: ["magnet", t * 0.5, 6],
      facing: 1, look: 1, tilt: 4, headTilt: 8, blink: lidAt(t, 100) }, 0.96);
    emberPaku(out, -1.8, 4.35, 0.85, 0.76);
    const mx = -4.4 + ramp(u, 0.12, 0.8) * 8.6;
    motorFx(out, mx, 0.74, 1.45, 2.5, { jacket: "#2e3438", helm: "#1a1d20" });
    if (u > 0.3 && u < 0.88) teriakFx(out, mx + 0.8, 2.0, 1.9, 1.0, t * 1.1);
    pakuScatter(out, 1.5, 4.3, 28, 2.6, 19);
  } else if (id === 20) {
    // L20 DIAM CU POV: diteriaki ancaman bunuh, motor ancaman melintas depan
    rohman(out, cam, 0.1, 3.6, { mode: "stand", expr: u > 0.35 ? "shock" : "stern",
      prop: ["magnet", t * 0.3, 9], facing: 1, look: 1, tilt: 3 + ramp(u, 0.35, 0.3) * 3,
      headTilt: 6, blink: lidAt(t, 91) }, 1.05);
    emberPaku(out, -1.15, 4.35, 0.9, 0.76);
    const mx = -4.8 + ramp(u, 0.22, 0.62) * 9.4;
    if (u > 0.18) {
      speedFx(out, mx - 1.9, 1.15, 5.15, 2.4);
      motorFx(out, mx, 0.82, 5.05, 2.95, { jacket: "#2e3438", helm: "#1a1d20" });
      teriakFx(out, mx + 0.85, 2.25, 5.2, 1.05, t * 1.3);
    }
  } else if (id === 21) {
    // L21 PUSH CU malam teras: teror SMS + lampu motor nyaris menabrak lewat
    rohman(out, cam, -0.35, 3.75, { mode: "stand", expr: "nervous", prop: "pegang", facing: 1, look: 1,
      tilt: 3, headTilt: 9, blink: lidAt(t, 91) }, 1.02);
    phoneSmsFx(out, 0.72, 1.18, 4.25, 1.25, 1 + ramp(u, 0.15, 0.75) * 3);
    const mx = -4.6 + ramp(u, 0.3, 0.55) * 9.0;
    if (u > 0.26) {
      speedFx(out, mx - 1.8, 0.95, 5.6, 2.2);
      motorFx(out, mx, 0.78, 5.5, 2.8, { jacket: "#2e3438", helm: "#1a1d20" });
    }
    emberPaku(out, -1.65, 4.3, 0.9, 0.72);
  } else if (id === 22) {
    // L22 TRACK rendah: magnet besar tetap diseret menyusuri aspal
    const ax = -1.7 + ramp(u, 0, 0.94) * 3.1;
    pakuScatter(out, ax + 1.35, 4.3, 38 - (u % 0.3) * 70, 2.9, 22);
    rohman(out, cam, ax, 3.6, sisir(true, 3 + (u % 0.3) * 34, "stern"), 1.02);
    emberPaku(out, -2.7, 4.4, 1, 0.82);
    motorLewat(1.35, 1.45, 0.45, "#5a6fb5", "#e8a13a");
    sparkle(out, ax + 0.95, 0.38, 4.35, 0.42, t * 2.0);
  } else if (id === 23) {
    // L23 DIAM gudang: sehari seperempat–lima kilo, timbangan jarum naik
    timbanganFx(out, 0.55, 3.7, ramp(u, 0.12, 0.75), 1.75);
    rohman(out, cam, -1.25, 3.8, { mode: "stand", expr: "grin", prop: "embermerah", facing: 1, look: 1,
      tilt: 3, blink: lidAt(t, 91) }, 0.99);
    emberPaku(out, 2.15, 4.3, 1, 0.82, "#c2453a");
    karungPaku(out, -2.55, 4.15, 0.95);
    rekan(out, cam, 0, 2.95, 3.55, { mode: "stand", expr: "laugh", prop: "doa", facing: -1, look: -1,
      tilt: -2, blink: lidAt(t, 100) }, 0.94, true);
  } else if (id === 24) {
    // L24 CRANE gudangB: sampai 2018 total 3,8 ton — tumpukan bertambah
    const tumbuh = ramp(u, 0.1, 0.8);
    rohman(out, cam, -0.65, 3.9, { mode: "stand", expr: "laugh", prop: "ulur", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 91) }, 0.98);
    rekan(out, cam, 1, 0.85, 4.0, { mode: "stroll", phase: (t * 1.7) % 1, expr: "grin",
      prop: ["karung", 0.55], facing: 1, look: 1, tilt: 3, blink: lidAt(t, 101) }, 0.96);
    karungPaku(out, -2.2, 3.6, 1.05);
    karungPaku(out, 2.35, 3.7, 1.0);
    if (tumbuh > 0.35) karungPaku(out, -1.35, 2.7, 0.95);
    if (tumbuh > 0.65) karungPaku(out, 1.65, 2.65, 0.98);
    emberPaku(out, -3.15, 4.35, 1, 0.85, "#3f9a72");
    emberPaku(out, 3.3, 4.35, 1, 0.85, "#e8a13a");
    timbanganFx(out, 0.1, 2.45, 1, 1.35);
  } else if (id === 25) {
    // L25 AERIAL-PULL golden: yang disapu ranjau menunggu ban berikutnya — jalan bersih
    matahariFx(out, -3.6, 3.2, -3.5, 1.0);
    const mx = -3.4 + ramp(u, 0.08, 0.85) * 6.6;
    motorFx(out, mx, 0.74, 1.5, 2.5, { jacket: "#3f6fb5", helm: "#c2453a" });
    rohman(out, cam, -1.15, 3.65, { mode: "stand", expr: "laugh", prop: ["magnet", t * 0.45, 13],
      facing: 1, look: 1, tilt: 3, headTilt: 5, blink: lidAt(t, 91) }, 1.0);
    rekan(out, cam, 0, 0.35, 3.85, { mode: "stand", expr: "grin", prop: "embermerah", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 100) }, 0.96);
    rekan(out, cam, 2, 1.65, 4.0, { mode: "stand", expr: "laugh", prop: "doa", facing: -1, look: -1,
      tilt: -2, blink: lidAt(t, 102) }, 0.94, true);
    emberPaku(out, -2.25, 4.4, 1, 0.85);
    emberPaku(out, 2.6, 4.4, 1, 0.82, "#c2453a");
    sparkle(out, -0.2, 2.3, 4.2, 0.48, t * 1.4);
  }
  return out;
};
export { FPS };
