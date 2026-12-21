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

// ---------------- tokoh Ep.33 Rumput Tikungan Seram ----------------
// AUDIT TARGET: parang NEMPEL genggaman (prop kartu toon ["parang",k]),
// bilah kena semak fx di kanan aktor + potongan beterbangan tiap tebasan;
// semak turun progresif, tumpukan tumbuh, patok/marka muncul; motor+sapi+
// ular+lebah bergerak ke target; nol label atas, tokoh tajam (DOF kecil).
const ASAN: Outfit = { jacket: "#2f7a5a", pants: "#37404d", boots: "#2b2b33", hat: "cap", cap: "#c2453a", skin: "#a8744e", belt: null };
const KEMBAR: Outfit = { jacket: "#b5653f", pants: "#3b3f52", boots: "#2b2b33", hat: "cap", cap: "#c2453a", skin: "#a8744e", belt: null };
const TETANGGA_I: Outfit = { jacket: "#8c5a8a", dress: "#a06ea0", sash: "#e8c45a", pants: "#4a3b4e", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#d9c2e8", skin: "#c99067", gamis: true };
const TEMAN_O: Outfit[] = [
  { jacket: "#3f6fb5", pants: "#37404d", boots: "#2b2b33", hat: "cap", cap: "#37404d", skin: "#c99067", belt: null },
  { jacket: "#c2a24a", pants: "#5a4a2a", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#a8744e", belt: null },
  { jacket: "#5a6fb5", dress: "#6e84c9", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#b8d4e8", skin: "#c99067", gamis: true },
  { jacket: "#7a4a3a", pants: "#3b4530", boots: "#4a3426", hat: "cap", cap: "#2f7a5a", skin: "#8a5f3f", belt: null },
];
type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false) => {
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  blob(out, x, y, z, scale);
};
const asan = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.98, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 91, o: ASAN, okey: "asan33" }, x, y, z, fo, scale, mirror);
const kembar = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.98, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 92, o: KEMBAR, okey: "kembar33" }, x, y, z, fo, scale, mirror);
const tetangga = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.95, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 93, o: TETANGGA_I, okey: "tetangga33" }, x, y, z, fo, scale, mirror);
const teman = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.96, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 100 + v, o: TEMAN_O[v % TEMAN_O.length], okey: "teman33_" + (v % TEMAN_O.length) }, x, y, z, fo, scale, mirror);

/** siklus tebas: angkat pelan -> tebas cepat -> tahan kena rumput */
const babatK = (t: number, off = 0) => {
  const c = ((t * 1.12 + off) % 1 + 1) % 1;
  if (c < 0.45) return 1 - (c / 0.45) * 0.92;
  if (c < 0.62) return 0.08 + ((c - 0.45) / 0.17) * 0.92;
  return 1;
};
const strikePhase = (t: number, off = 0) => (((t * 1.12 + off) % 1) + 1) % 1;

// ---------------- properti fx Ep.33 ----------------
const sparkle = (out: Stage, x: number, y: number, z: number, s: number, ph = 0) => {
  const k = 0.65 + 0.35 * Math.sin(ph * Math.PI * 2);
  out.fx.push({ key: "spark33", cw: 120, ch: 120, draw: (p) => {
    p.poly([[60, 4], [70, 50], [116, 60], [70, 70], [60, 116], [50, 70], [4, 60], [50, 50]], "#ffe98a", 4);
    p.ell(60, 60, 11, 11, "#fff6c8", 0);
  }, x, y, z, w: s * k, h: s * k, soft: true });
};
/** rumpun semak/rumput tinggi kartu; tinggi place = keadaan (turun saat dibabat) */
const semakFx = (out: Stage, x0: number, z: number, h: number, w = 1.5, seed = 3) => { const x = x0 + 0.32; // geser kanan: jangan tutup aktor
  if (h < 0.12) return;
  // V4: rumpun DAUN hijau bervariasi (gerombol elips tumpang-tindih),
  // bukan bilah abu-abu berduri v3. Sedikit pucuk rumput tipis di atas.
  out.fx.push({ key: "semak33v4_" + seed, cw: 440, ch: 560, draw: (p) => {
    const greens = ["#3f7038", "#4c8140", "#5a9148", "#6aa354", "#7ab35e", "#54854a"];
    const rnd = (i: number, k: number) => { const v = Math.sin(i * 127.1 + seed * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
    // batang bawah gelap
    for (let i = 0; i < 7; i++) {
      const bx = 60 + rnd(i, 1) * 320;
      p.stroke([[bx, 556], [bx + (rnd(i, 2) - 0.5) * 60, 380]], 13, "#4a5a38");
    }
    // gerombol daun: elips besar berlapis bawah gelap -> atas terang
    for (let i = 0; i < 46; i++) {
      const bx = 45 + rnd(i, 3) * 350;
      const by = 120 + rnd(i, 4) * 400;
      const rx = 28 + rnd(i, 5) * 30, ry = 38 + rnd(i, 6) * 36;
      const gi = Math.min(greens.length - 1, Math.floor((560 - by) / 560 * greens.length + rnd(i, 7)));
      p.ell(bx, by, rx, ry, greens[gi], 2, 0, 360, (rnd(i, 8) - 0.5) * 50);
    }
    // daun kecil terang + bunga liar sesekali
    for (let i = 0; i < 26; i++) {
      const bx = 40 + rnd(i, 9) * 360, by = 90 + rnd(i, 10) * 380;
      p.ell(bx, by, 11 + rnd(i, 11) * 9, 17 + rnd(i, 12) * 13, i % 5 === 0 ? "#c9d878" : "#8ac46e", 3, 0, 360, (rnd(i, 13) - 0.5) * 70);
    }
    for (let i = 0; i < 6; i++) {
      const bx = 60 + rnd(i, 14) * 320, by = 140 + rnd(i, 15) * 300;
      p.dot(bx, by, 7, i % 2 ? "#f2c94c" : "#f7f2e4");
    }
    // pucuk rumput tipis menjulang (sedikit saja, bukan dinding paku)
    for (let i = 0; i < 12; i++) {
      const bx = 50 + rnd(i, 16) * 340, top = 16 + rnd(i, 17) * 90;
      p.stroke([[bx, 300], [bx + (rnd(i, 18) - 0.5) * 70, top]], 8, greens[i % greens.length]);
    }
  }, x, y: h / 2, z, w, h });
};
/** potongan rumput beterbangan dari titik tebasan */
const potonganFx = (out: Stage, x: number, y: number, z: number, t: number, off = 0) => {
  const c = strikePhase(t, off);
  if (c < 0.55 || c > 0.98) return;
  const k = (c - 0.55) / 0.43;
  for (let i = 0; i < 10; i++) {
    const vx = 0.35 + (i % 3) * 0.3, vy = 0.75 - (i % 4) * 0.16;
    out.fx.push({ key: "potong33", cw: 90, ch: 90, draw: (p) => {
      p.stroke([[18, 72], [46, 30], [74, 16]], 11, i % 2 ? "#6d8f52" : "#8a9a62");
      p.ell(66, 22, 17, 9, "#7d9a5a", 4, 0, 360, -32);
    }, x: x + vx * k, y: y + vy * k - 0.85 * k * k, z, w: 0.52, h: 0.52, rot: k * (2 + i * 0.5) });
  }
};
/** tumpukan potongan rumput di tanah, membesar seiring kerja */
const tumpukanFx = (out: Stage, x: number, z: number, s: number) => {
  if (s < 0.15) return;
  out.fx.push({ key: "tumpuk33", cw: 420, ch: 240, draw: (p) => {
    p.poly([[26, 224], [90, 128], [190, 74], [300, 96], [372, 168], [398, 224]], "#8a9a62", 9);
    p.poly([[90, 128], [190, 74], [252, 104], [150, 168], [70, 190]], "#a8b878", 0);
    for (let i = 0; i < 16; i++) {
      const bx = 60 + ((i * 67) % 300), by = 190 - ((i * 41) % 95);
      p.stroke([[bx, by + 26], [bx + 22, by - 8]], 9, i % 2 ? "#5d7f46" : "#c2cc8e");
    }
  }, x, y: s * 0.29, z, w: s, h: s * 0.57 });
};
/** patok jalan putih-merah + sisa rumput di kaki (grass 1 tertutup .. 0 bersih) */
const patokFx = (out: Stage, x: number, z: number, s = 1.05, grass = 0) => {
  const gk = Math.round(Math.max(0, Math.min(1, grass)) * 4);
  out.fx.push({ key: "patok33_" + gk, cw: 260, ch: 460, draw: (p) => {
    p.poly([[96, 120], [164, 120], [164, 442], [96, 442]], "#f2eee2", 9);
    p.poly([[96, 120], [164, 120], [164, 216], [96, 216]], "#c2453a", 8);
    p.ell(130, 168, 17, 17, "#f7f2e4", 5);
    p.poly([[164, 120], [188, 142], [188, 442], [164, 442]], "#d8d2c2", 7);
    if (gk > 0) for (let i = 0; i < gk * 5; i++) {
      const bx = 36 + ((i * 53) % 190), top = 442 - gk * 62 - ((i * 37) % 70);
      p.stroke([[bx, 456], [bx + ((i % 5) - 2) * 13, top]], 12, i % 2 ? "#5d7f46" : "#7d9a5a");
    }
  }, x, y: s / 2, z, w: s * 0.57, h: s });
};
/** motor bebek + pengendara + keranjang sayur (sayur=true), hadap kanan;
 *  flip=true hadap kiri. rider=false untuk motor roboh/parkir.
 *  FISIKA MIRING (koreksi Rangga 21 Des, skill Ep.33): jalan lurus motor
 *  TEGAK (leanDeg=0, torso pengendara vertikal, roda sejajar); miring
 *  HANYA di tikungan ke arah belokan (leanDeg kecil, kampung 10-20°,
 *  ease masuk/keluar) atau rot progresif saat jatuh. parked=true:
 *  tegak di standar samping, pengendara turun. */
const motorFx = (out: Stage, x: number, y: number, z: number, s: number,
  opts: { flip?: boolean; sayur?: boolean; rider?: boolean; jacket?: string; rot?: number; leanDeg?: number; parked?: boolean } = {}) => {
  const { flip = false, sayur = true, rider = true, jacket = "#2f7a5a", rot = 0, leanDeg = 0, parked = false } = opts;
  const leanRot = rot + (leanDeg * Math.PI) / 180 * (flip ? -1 : 1);
  out.fx.push({ key: `motor33_${sayur ? 1 : 0}_${rider ? 1 : 0}_${parked ? 1 : 0}_${jacket}`, cw: 780, ch: 560, draw: (p) => {
    // keranjang sayur belakang
    if (sayur) {
      for (const [vx, vy, vc] of [[86, 128, "#7ac74f"], [150, 108, "#5da244"], [214, 126, "#8fd45e"], [118, 158, "#e8843a"], [188, 156, "#e8b13a"]] as const) {
        p.ell(vx, vy, 44, 34, vc, 7);
        p.stroke([[vx - 18, vy + 16], [vx + 4, vy - 22]], 8, "#3f7a2e");
      }
      p.poly([[34, 168], [268, 168], [246, 322], [58, 322]], "#8a6a44", 9);
      for (let i = 0; i < 4; i++) p.stroke([[44 + i * 4, 206 + i * 34], [258 - i * 4, 206 + i * 34]], 10, "#6e4f36");
      for (let i = 0; i < 5; i++) p.stroke([[78 + i * 42, 172], [70 + i * 42, 318]], 9, "#6e4f36");
    }
    // roda
    for (const wx of [196, 606]) {
      p.ell(wx, 452, 80, 80, "#2b2b33", 10);
      p.ell(wx, 452, 46, 46, "#d8dde2", 7);
      p.ell(wx, 452, 15, 15, "#5a626c", 5);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; p.stroke([[wx, 452], [wx + Math.cos(a) * 42, 452 + Math.sin(a) * 42]], 7, "#8d949c"); }
    }
    // bodi motor bebek
    p.poly([[196, 452], [300, 330], [452, 322], [540, 396], [606, 452]], "#37404d", 8); // rangka bawah
    p.poly([[252, 336], [470, 318], [520, 368], [430, 408], [300, 396]], "#c2453a", 9); // bodi tengah
    p.poly([[286, 296], [486, 296], [500, 330], [300, 336]], "#2b2b33", 8); // jok rata (jalan lurus tegak)
    if (parked) p.stroke([[392, 408], [348, 532]], 16, "#37404d"); // standar samping menyentuh tanah
    p.poly([[486, 288], [566, 238], [606, 452], [548, 452], [512, 340]], "#a83a30", 8); // leg shield
    p.stroke([[560, 262], [606, 452]], 17, "#5a626c"); // garpu depan
    p.ell(574, 252, 30, 24, "#ffe98a", 7); // lampu
    p.stroke([[548, 238], [512, 196], [470, 202]], 15, "#37404d"); // setang
    p.ell(466, 202, 17, 17, "#2b2b33", 5);
    p.stroke([[300, 430], [470, 452]], 20, "#9aa4ae"); // knalpot
    p.poly([[196, 452], [252, 336], [300, 336], [262, 452]], "#8c3b2e", 7); // spatbor belakang
    if (rider) {
      // kaki: paha ke lutut, betis ke pijakan
      p.stroke([[392, 318], [486, 356], [442, 442]], 42, "#37404d");
      p.stroke([[442, 442], [492, 448]], 26, "#2b2b33");
      // torso TEGAK vertikal (jalan lurus; miring hanya dari leanDeg
      // tikungan yang memutar seluruh kartu, bukan badan menunduk)
      p.poly([[344, 322], [352, 172], [440, 164], [462, 306], [428, 340]], jacket, 10);
      p.poly([[352, 172], [440, 164], [448, 232], [364, 242]], "rgba(255,255,255,0.22)", 0);
      // lengan ke setang, tangan nempel grip
      p.stroke([[430, 200], [512, 208], [472, 204]], 34, jacket);
      p.dot(470, 203, 17, "#a8744e");
      // kepala + topi merah
      p.ell(408, 104, 60, 64, "#a8744e", 9);
      p.poly([[348, 88], [356, 44], [452, 36], [474, 82], [430, 96], [376, 98]], "#c2453a", 8);
      p.poly([[440, 78], [512, 92], [506, 112], [444, 104]], "#a83a30", 7); // lidah topi
      p.dot(442, 112, 7, "#241726");
      p.arc(438, 132, 17, 13, 15, 150, 7, "#5a1e28");
    }
  }, x, y, z, w: flip ? -s : s, h: s * 0.72, rot: leanRot });
};
/** sapi kampung hadap kiri (kepala kiri), flip untuk hadap kanan */
const sapiFx = (out: Stage, x: number, z: number, s: number, flip = false, headDown = 0) => {
  const hk = Math.round(headDown * 4);
  out.fx.push({ key: "sapi33_" + hk, cw: 680, ch: 500, draw: (p) => {
    const hy = 168 + hk * 22;
    // ekor
    p.stroke([[596, 168], [636, 300], [622, 392]], 17, "#8a6a52");
    p.ell(620, 402, 20, 34, "#5a4232", 6);
    // kaki belakang + depan
    for (const lx of [512, 566, 196, 252]) {
      p.poly([[lx - 21, 300], [lx + 21, 300], [lx + 16, 462], [lx - 16, 462]], "#c9a888", 8);
      p.poly([[lx - 18, 436], [lx + 18, 436], [lx + 18, 468], [lx - 18, 468]], "#5a4232", 6);
    }
    // badan + punuk + bercak
    p.poly([[150, 208], [220, 122], [330, 104], [392, 132], [560, 138], [618, 196], [606, 318], [520, 356], [240, 356], [158, 316]], "#d8b896", 10);
    p.ell(330, 118, 62, 38, "#c9a888", 7);
    p.ell(452, 224, 74, 52, "#a87c5a", 0, 0, 360, -14);
    p.ell(262, 272, 54, 40, "#b58a64", 0, 0, 360, 18);
    p.ell(548, 282, 40, 30, "#a87c5a", 0);
    p.ell(392, 356, 44, 26, "#e8c8a8", 7); // ambing
    // leher gelambir + kepala
    p.poly([[196, 170], [128, hy + 6], [150, hy + 150], [226, 322], [268, 240]], "#c9a888", 9);
    p.ell(112, hy + 34, 76, 62, "#d8b896", 10);
    p.ell(58, hy + 76, 42, 34, "#e8c8b0", 8); // moncong
    p.dot(44, hy + 70, 8, "#8a5f4a"); p.dot(76, hy + 84, 8, "#8a5f4a");
    p.arc(58, hy + 92, 22, 14, 20, 160, 7, "#8a5f4a");
    p.dot(122, hy + 18, 10, "#241726"); // mata
    p.ell(178, hy - 6, 36, 17, "#c9a888", 7, 0, 360, -28); // telinga
    // tanduk melengkung
    p.arc(128, hy - 34, 58, 44, 180, 330, 15, "#e8dcc2");
    p.arc(168, hy - 22, 40, 32, 200, 340, 12, "#d8c8a8");
  }, x, y: s * 0.37, z, w: flip ? -s : s, h: s * 0.74 });
};
/** ular meluncur: badan bergelombang + kepala + lidah */
const ularFx = (out: Stage, x: number, y: number, z: number, s: number, ph: number) => {
  const pk = Math.round(((ph % 1) + 1) % 1 * 8);
  out.fx.push({ key: "ular33_" + pk, cw: 560, ch: 240, draw: (p) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 24; i++) pts.push([36 + i * 19, 150 + Math.sin(i * 0.85 + pk * 0.8) * 42 - i * 1.6]);
    p.stroke(pts, 44, "#5a7a3a");
    p.stroke(pts, 20, "#7a9a52");
    for (let i = 2; i < 24; i += 3) p.dot(pts[i][0], pts[i][1] - 6, 11, "#3f5a2a");
    const [hx, hy] = pts[24];
    p.ell(hx + 22, hy - 8, 40, 27, "#5a7a3a", 8);
    p.dot(hx + 34, hy - 18, 7, "#241726");
    p.stroke([[hx + 58, hy - 2], [hx + 88, hy + 4]], 7, "#c2453a");
    p.stroke([[hx + 88, hy + 4], [hx + 104, hy - 8]], 6, "#c2453a");
    p.stroke([[hx + 88, hy + 4], [hx + 106, hy + 14]], 6, "#c2453a");
  }, x, y, z, w: s, h: s * 0.43 });
};
/** sarang lebah di semak + kawanan lebah beterbangan */
const lebahFx = (out: Stage, x: number, y: number, z: number, t: number, spread: number) => {
  const pk = Math.round(((t * 2) % 1) * 6);
  out.fx.push({ key: "sarang33", cw: 220, ch: 280, draw: (p) => {
    p.poly([[110, 18], [168, 84], [178, 172], [140, 252], [80, 252], [42, 172], [52, 84]], "#c9a86a", 9);
    for (let i = 0; i < 5; i++) p.arc(110, 78 + i * 38, 58 - Math.abs(i - 2) * 9, 26, 15, 165, 9, "#a8845a");
    p.ell(110, 226, 20, 15, "#5a4232", 6);
  }, x, y, z, w: 0.62, h: 0.79 });
  out.fx.push({ key: "lebah33_" + pk, cw: 520, ch: 420, draw: (p) => {
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + pk * 0.9, r = 70 + (i % 4) * 42;
      const bx = 260 + Math.cos(a) * r, by = 210 + Math.sin(a * 1.3) * r * 0.72;
      p.ell(bx - 13, by - 17, 17, 10, "rgba(220,240,250,0.9)", 4, 0, 360, -28);
      p.ell(bx + 13, by - 17, 17, 10, "rgba(220,240,250,0.9)", 4, 0, 360, 28);
      p.ell(bx, by, 21, 15, "#f2c94c", 6);
      p.stroke([[bx - 4, by - 14], [bx - 4, by + 14]], 8, "#37404d");
      p.stroke([[bx + 9, by - 12], [bx + 9, by + 12]], 7, "#37404d");
    }
  }, x, y: y + 0.25 + spread * 0.5, z: z + 0.25, w: 1.1 + spread * 1.1, h: 0.9 + spread * 0.9, soft: true });
};
/** karung potongan rumput (isi nongol hijau) */
const karungRumputFx = (out: Stage, x: number, y: number, z: number, s = 0.85, rot = 0) => {
  out.fx.push({ key: "karungrumput33", cw: 320, ch: 380, draw: (p) => {
    for (let i = 0; i < 9; i++) {
      const bx = 92 + i * 18;
      p.stroke([[bx, 118], [bx + ((i % 5) - 2) * 16, 30 + (i % 3) * 22]], 12, i % 2 ? "#5d7f46" : "#7d9a5a");
    }
    const body: [number, number][] = [[92, 116], [224, 108], [262, 156], [282, 228], [268, 308], [222, 356], [132, 362], [66, 338], [40, 272], [48, 190], [68, 140]];
    p.poly(body, "#ddd0ae", 9);
    p.clip(body, () => {
      for (let i = -3; i < 10; i++) p.stroke([[30 + i * 34, 104], [86 + i * 34, 368]], 6, "rgba(150,130,92,0.5)");
      p.poly([[30, 238], [292, 196], [292, 238], [30, 284]], "rgba(47,122,90,0.8)", 0);
    });
    p.poly(body, "rgba(0,0,0,0)", 9);
    p.poly([[84, 96], [232, 88], [226, 120], [90, 128]], "#c4b28a", 8);
  }, x, y, z, w: s * 0.84, h: s, rot });
};
/** keranjang sayur tumpah di tanah */
const sayurTumpahFx = (out: Stage, x: number, z: number, s = 1.15) => {
  out.fx.push({ key: "sayurtumpah33", cw: 520, ch: 300, draw: (p) => {
    for (const [vx, vy, vc] of [[330, 238, "#7ac74f"], [404, 252, "#5da244"], [462, 232, "#8fd45e"], [368, 196, "#e8843a"], [438, 200, "#e8b13a"], [300, 262, "#7ac74f"]] as const) {
      p.ell(vx, vy, 42, 30, vc, 7);
      p.stroke([[vx - 16, vy + 14], [vx + 4, vy - 20]], 8, "#3f7a2e");
    }
    p.poly([[52, 108], [292, 148], [262, 272], [76, 238]], "#8a6a44", 9);
    for (let i = 0; i < 3; i++) p.stroke([[64 + i * 6, 148 + i * 38], [282 - i * 4, 184 + i * 34]], 10, "#6e4f36");
    p.ell(150, 104, 46, 32, "#7ac74f", 7); p.ell(222, 122, 40, 28, "#e8843a", 7);
  }, x, y: s * 0.29, z, w: s, h: s * 0.58 });
};
/** matahari simbol hari berganti */
const matahariFx = (out: Stage, x: number, y: number, z: number, s = 0.85) => {
  out.fx.push({ key: "matahari33", cw: 240, ch: 240, draw: (p) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      p.stroke([[120 + Math.cos(a) * 62, 120 + Math.sin(a) * 62], [120 + Math.cos(a) * 98, 120 + Math.sin(a) * 98]], 15, "#f2a83a");
    }
    p.ell(120, 120, 56, 56, "#ffd98a", 8);
    p.ell(102, 104, 20, 14, "#fff3c8", 0);
  }, x, y, z, w: s, h: s, soft: true });
};
/** cipratan air/lumpur got */
const cipratFx = (out: Stage, x: number, y: number, z: number, k: number) => {
  if (k <= 0 || k >= 1) return;
  out.fx.push({ key: "ciprat33", cw: 320, ch: 220, draw: (p) => {
    for (let i = 0; i < 12; i++) {
      const bx = 36 + ((i * 67) % 250), by = 196 - ((i * 43) % 130);
      p.ell(bx, by, 13, 19, i % 3 ? "#9ac8d8" : "#a8895e", 5);
    }
    p.arc(160, 204, 128, 30, 180, 360, 11, "#9ac8d8");
  }, x, y: y + k * 0.35, z, w: 0.7 + k * 0.9, h: 0.5 + k * 0.6, soft: true });
};

/** staging per beat 1:1 naskah final Ep.33 (L01-L25).
 *  Zona aksi tikungan z~3,5: Asan x 0,6..1,4 babat semak kanan x~2,1. */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const f = Math.round(t * FPS);
  const { u } = beatLocal(f);
  const babat = (x: number, z: number, off = 0) => ({
    mode: "stand" as const, expr: "stern" as const, prop: ["parang", babatK(t, off)] as ["parang", number],
    facing: 1 as const, look: 1 as const, tilt: 3 + babatK(t, off) * 4, headTilt: 5, blink: lidAt(t, 91),
  });

  if (id === 1) {
    // L01 HOOK DIAM: pedagang sayur membabat tikungan kampung orang lain
    semakFx(out, 2.2, 3.15, 1.95 - u * 1.0, 1.6, 1);
    semakFx(out, 2.9, 2.1, 1.85, 1.45, 2);
    motorFx(out, -0.3, 0.68, 4.7, 2.05, { sayur: true, rider: false, parked: true });
    asan(out, cam, 1.5, 3.6, babat(1.5, 3.6), 1.02);
    potonganFx(out, 2.3, 0.8, 3.85, t);
    tumpukanFx(out, 1.7, 4.5, 0.45 + u * 0.95);
    patokFx(out, 2.28, 2.45, 0.9, 1);
  } else if (id === 2) {
    // L02 PUSH: bukan petugas/disuruh — kerja sendiri, motor sayur parkir
    semakFx(out, 2.35, 3.0, 1.85 - u * 0.85, 1.55, 4);
    motorFx(out, -1.5, 0.7, 3.9, 2.3, { sayur: true, rider: false, parked: true });
    karungRumputFx(out, -0.35, 0.42, 4.45, 0.8);
    asan(out, cam, 1.45, 3.6, babat(1.45, 3.6), 1.0);
    potonganFx(out, 2.28, 0.75, 3.85, t);
    karungRumputFx(out, 1.5, 0.42, 4.4, 0.82);
  } else if (id === 3) {
    // L03 TRACK: Pak Asan pedagang sayur Pulau Seram lewat bawa sayur
    const mx = -1.6 + ramp(u, 0, 0.95) * 2.95;
    motorFx(out, mx, 0.72, 4.05, 2.5, { sayur: true, jacket: "#2f7a5a" });
  } else if (id === 4) {
    // L04 DIAM: sejak awal 2026 parangnya tak pernah diam (matahari geser)
    matahariFx(out, -2.2 + u * 4.4, 3.35 + Math.sin(u * Math.PI) * 0.7, -2.5, 0.9);
    semakFx(out, 2.25, 3.05, 1.8 - u * 1.0, 1.55, 3);
    asan(out, cam, 1.48, 3.6, babat(1.48, 3.6), 1.02);
    potonganFx(out, 2.3, 0.75, 3.85, t);
    tumpukanFx(out, 1.72, 4.5, 0.55 + u * 1.0);
    patokFx(out, 2.35, 2.5, 0.95, 1 - u * 0.7);
  } else if (id === 5) {
    // L05 TRACK: motor datang, berhenti di tikungan semak, turun membabat
    semakFx(out, 2.45, 2.9, 1.95, 1.65, 5);
    if (u < 0.45) {
      const mx = -2.2 + ramp(u, 0, 0.45) * 2.5;
      motorFx(out, mx, 0.74, 4.15, 2.55, { sayur: true, jacket: "#2f7a5a" });
    } else {
      motorFx(out, 0.3, 0.72, 4.25, 2.5, { sayur: true, rider: false, parked: true });
      asan(out, cam, 1.55, 3.65, babat(1.55, 3.65), 1.0);
      potonganFx(out, 2.35, 0.72, 3.9, t);
    }
  } else if (id === 6) {
    // L06 PAN pengendara lewat menoleh -> Asan membabat
    semakFx(out, 2.4, 2.95, 1.85, 1.6, 6);
    const mx = -2.5 + ramp(u, 0, 1) * 3.0;
    motorFx(out, mx, 0.74, 4.65, 2.45, { sayur: false, jacket: "#3f6fb5" });
    asan(out, cam, 1.5, 3.55, babat(1.5, 3.55), 1.0);
    potonganFx(out, 2.32, 0.7, 3.8, t);
  } else if (id === 7) {
    // L07 DIAM tetangga bertanya kenapa membersihkan bukan tugasnya
    semakFx(out, 1.45, 3.1, 1.55, 1.25, 7);
    tetangga(out, cam, -0.78, 3.95, { mode: "stand", expr: "nervous", prop: "kepala", facing: 1, look: 1,
      tilt: 2, headTilt: -4, blink: lidAt(t, 93) }, 0.96);
    asan(out, cam, 0.72, 3.7, { mode: "stand", expr: "neutral", prop: ["parang", 0.85], facing: -1, look: -1,
      tilt: -2, blink: lidAt(t, 91) }, 0.99, true);
    karungRumputFx(out, 1.28, 0.42, 4.4, 0.8);
  } else if (id === 8) {
    // L08 AERIAL-PAN tikungan jauh dari rumah: motor menyusuri kampung
    semakFx(out, 2.5, 1.6, 2.1, 2.0, 8);
    semakFx(out, 3.3, 0.2, 2.3, 1.9, 9);
    const mx = -2.3 + ramp(u, 0, 0.95) * 3.1;
    motorFx(out, mx, 0.72, 5.4 - u * 1.7, 2.15, { sayur: true, jacket: "#2f7a5a" });
    teman(out, cam, 1, -2.5, 3.2, { mode: "stroll", phase: (t * 1.6) % 1, expr: "neutral", facing: 1, look: 1,
      tilt: 2.5, blink: lidAt(t, 101) }, 0.88);
  } else if (id === 9) {
    // L09 PUSH jawaban pendek soal dendam: wajah tegas parang terangkat
    semakFx(out, 2.35, 2.95, 1.95, 1.7, 10);
    tetangga(out, cam, -0.55, 3.95, { mode: "stand", expr: "nervous", prop: "kepala", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 93) }, 0.93);
    asan(out, cam, 0.95, 3.65, { mode: "stand", expr: "stern",
      prop: ["parang", 0.12 + Math.sin(Math.min(1, u * 1.4) * Math.PI) * 0.25],
      facing: 1, look: 1, tilt: 3, headTilt: 4, blink: lidAt(t, 91) }, 1.0);
  } else if (id === 10) {
    // L10 TRACK dendam pada rumput liar: babat menyusuri tikungan
    const ax = -0.75 + ramp(u, 0, 0.92) * 2.15;
    semakFx(out, ax + 1.15, 3.05, 1.55 - (u % 0.34) * 1.4, 1.45, 11);
    semakFx(out, 2.75, 2.0, 1.75, 1.4, 12);
    asan(out, cam, ax, 3.6, babat(ax, 3.6), 0.99);
    potonganFx(out, ax + 0.92, 0.68, 3.85, t);
    tumpukanFx(out, -1.5, 4.4, 1.05);
    karungRumputFx(out, -2.0, 0.44, 4.05, 0.85);
  } else if (id === 11) {
    // L11 DIAM flashback terperosok parit, sayur tumpah
    semakFx(out, 2.45, 2.9, 1.95, 1.7, 13);
    const fall = ramp(u, 0.12, 0.4);
    motorFx(out, 0.95, 0.72 - fall * 0.22, 3.75, 2.65, { sayur: false, rider: false, rot: fall * 0.42 });
    if (fall > 0.55) sayurTumpahFx(out, 0.3, 4.5, 1.2);
    cipratFx(out, 1.65, 0.25, 4.15, ramp(u, 0.4, 0.45));
    asan(out, cam, -0.85 + fall * 0.25, 4.05, { mode: fall > 0.5 ? "sit" : "stand",
      expr: fall > 0.5 ? "dazed" : "shock", prop: fall > 0.5 ? "kepala" : "ulur",
      facing: 1, look: 1, tilt: fall * 6, blink: lidAt(t, 91) }, 0.97);
  } else if (id === 12) {
    // L12 PUSH semak tinggi, parit tak terlihat: tangan menyibak
    const sibak = ramp(u, 0.3, 0.55);
    semakFx(out, 2.05 + sibak * 0.55, 3.05, 1.95 - sibak * 0.35, 1.7, 14);
    semakFx(out, 2.95, 2.0, 2.05, 1.55, 15);
    asan(out, cam, 1.15, 3.65, { mode: "stand", expr: "nervous", prop: "ulur", facing: 1, look: 1,
      tilt: 5, headTilt: 7, blink: lidAt(t, 91) }, 0.99);
    cipratFx(out, 1.8, 0.18, 3.95, sibak * 0.8);
    patokFx(out, 2.45, 2.4, 0.92, 1 - sibak * 0.5);
  } else if (id === 13) {
    // L13 TILT-DOWN roda motor terperosok parit
    semakFx(out, 2.5, 2.85, 1.9, 1.65, 16);
    const masuk = ramp(u, 0.15, 0.55);
    motorFx(out, -0.35 + masuk * 0.75, 0.74 - masuk * 0.2, 4.0, 2.6,
      { sayur: true, rider: false, rot: masuk * 0.3 });
    cipratFx(out, 1.55, 0.2, 4.35, ramp(u, 0.5, 0.45));
    if (masuk > 0.6) sayurTumpahFx(out, 0.15, 4.65, 1.05);
  } else if (id === 14) {
    // L14 TRACK yang lebih parah: motor kembaran melaju ke tikungan
    semakFx(out, 2.45, 2.75, 2.0, 1.75, 17);
    semakFx(out, -2.55, 2.6, 1.7, 1.45, 18);
    const mx = 2.15 - ramp(u, 0, 0.92) * 2.9;
    motorFx(out, mx, 0.74, 4.1, 2.7,
      { flip: true, sayur: false, jacket: "#b5653f" });
  } else if (id === 15) {
    // L15 DIAM kembaran jatuh dari motor di tikungan bersemak
    semakFx(out, 2.5, 2.8, 1.95, 1.65, 19);
    semakFx(out, -2.5, 2.7, 1.65, 1.4, 20);
    const roboh = ramp(u, 0.1, 0.4);
    motorFx(out, 0.45, 0.72 - roboh * 0.2, 3.95, 2.6, { sayur: false, rider: false, flip: true, rot: -roboh * 0.42 });
    cipratFx(out, 1.35, 0.2, 4.35, ramp(u, 0.4, 0.4));
    kembar(out, cam, -1.35, 4.15, { mode: roboh > 0.5 ? "sit" : "stand",
      expr: roboh > 0.5 ? "dazed" : "shock", prop: roboh > 0.5 ? "kepala" : "ulur",
      facing: 1, look: 1, tilt: roboh * 5, blink: lidAt(t, 92) }, 0.97);
  } else if (id === 16) {
    // L16 PUSH sapi di belakang rumput tak terlihat: kepala muncul
    semakFx(out, 2.45, 2.95, 1.9 - u * 0.4, 1.6, 21);
    semakFx(out, 2.95, 2.1, 2.0, 1.45, 22);
    sapiFx(out, 1.95 - u * 0.55, 3.55, 2.0, false, 0.25 + u * 0.3);
    semakFx(out, 2.15, 3.95, 1.55 - u * 0.7, 1.55, 37);
    patokFx(out, 2.5, 2.35, 0.9, 1);
  } else if (id === 17) {
    // L17 DIAM motor menabrak sapi, kembaran terjatuh
    semakFx(out, 2.75, 2.55, 1.95, 1.6, 23);
    const keluar = ramp(u, 0.05, 0.5);
    sapiFx(out, 2.35 - keluar * 0.85, 3.35, 2.05, false, keluar * 0.4);
    const roboh = ramp(u, 0.35, 0.35);
    motorFx(out, -0.3, 0.7 - roboh * 0.2, 3.9, 2.5, { sayur: false, rider: false, flip: true, rot: -roboh * 0.36 });
    kembar(out, cam, -1.32, 4.15, { mode: roboh > 0.5 ? "sit" : "stand",
      expr: roboh > 0.5 ? "dazed" : "shock", prop: roboh > 0.5 ? "kepala" : "ulur",
      facing: 1, look: 1, tilt: roboh * 5, blink: lidAt(t, 92) }, 0.97);
  } else if (id === 18) {
    // L18 TRACK semak tinggi jadi musuhnya: babat maju tekad
    const ax = -0.65 + ramp(u, 0, 0.92) * 2.1;
    semakFx(out, ax + 1.18, 3.05, 1.6 - (u % 0.34) * 1.5, 1.5, 24);
    semakFx(out, 2.8, 2.0, 1.8, 1.4, 25);
    asan(out, cam, ax, 3.6, babat(ax, 3.6), 0.99);
    potonganFx(out, ax + 0.95, 0.68, 3.85, t);
    tumpukanFx(out, -1.55, 4.4, 1.1);
    sapiFx(out, 2.85, 1.85, 1.45, false, 0.8);
  } else if (id === 19) {
    // L19 PAN target tikungan tajam tertutup -> sisi terbuka kendaraan terlihat
    semakFx(out, 2.55, 2.45, 1.9, 1.6, 26);
    semakFx(out, 1.55, 3.2, 0.62, 1.15, 27);
    asan(out, cam, 0.72, 3.65, { mode: "stand", expr: "grin", prop: ["parang", 0.85], facing: -1, look: -1,
      tilt: -2, blink: lidAt(t, 91) }, 0.97, true);
    const mx = -2.45 + ramp(u, 0.15, 0.8) * 2.5;
    motorFx(out, mx, 0.76, 4.35, 2.55, { sayur: false, jacket: "#3f6fb5" });
    patokFx(out, 2.05, 2.9, 0.95, 0.25);
  } else if (id === 20) {
    // L20 AERIAL-PAN Kampung Solea jalan tujuh kilometer
    semakFx(out, 2.5, 1.6, 1.5, 1.8, 28);
    const mx = -2.3 + ramp(u, 0, 0.95) * 3.4;
    motorFx(out, mx, 0.72, 5.4 - u * 2.0, 2.15, { sayur: true, jacket: "#2f7a5a" });
    teman(out, cam, 0, 1.9, 3.4, { mode: "stand", expr: "grin", prop: ["parang", babatK(t, 0.4)],
      facing: 1, look: 1, tilt: 3, headTilt: 4, blink: lidAt(t, 100) }, 0.9);
    tetangga(out, cam, -2.45, 3.3, { mode: "stand", expr: "grin", prop: "ulur", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 93) }, 0.88);
  } else if (id === 21) {
    // L21 CRANE dua minggu kerja bareng teman sampai bersih
    semakFx(out, 2.5, 2.6, 0.9 - u * 0.5, 1.35, 29);
    semakFx(out, -2.55, 2.8, 0.8 - u * 0.4, 1.25, 30);
    asan(out, cam, 1.35, 3.6, babat(1.35, 3.6), 0.98);
    potonganFx(out, 2.15, 0.65, 3.85, t);
    teman(out, cam, 0, -1.35, 3.8, { mode: "stand", expr: "neutral", prop: ["parang", babatK(t, 0.5)],
      facing: -1, look: -1, tilt: -3, headTilt: 4, blink: lidAt(t, 100) }, 0.94, true);
    teman(out, cam, 2, 1.85, 4.4, { mode: "stand", expr: "grin", prop: ["sapu", t * 0.7],
      facing: -1, look: -1, tilt: -3, headTilt: 6, blink: lidAt(t, 102) }, 0.9, true);
    teman(out, cam, 1, -0.25 + u * 0.5, 4.45, { mode: "stroll", phase: (t * 1.7) % 1, expr: "grin",
      prop: ["karung", 0.55], facing: 1, look: 1, tilt: 3, blink: lidAt(t, 101) }, 0.92);
    tumpukanFx(out, 1.45, 4.6, 1.15);
    patokFx(out, 2.35, 2.85, 0.95, 0);
  } else if (id === 22) {
    // L22 DIAM semua manual parang tanpa obat rumput: tebasan close
    semakFx(out, 2.2, 3.1, 1.6 - u * 1.05, 1.55, 31);
    semakFx(out, 2.85, 2.05, 1.6 - u * 0.25, 1.4, 32);
    asan(out, cam, 1.45, 3.6, babat(1.45, 3.6), 1.02);
    potonganFx(out, 2.28, 0.72, 3.85, t);
    teman(out, cam, 0, -0.32, 3.85, { mode: "stand", expr: "stern", prop: ["parang", babatK(t, 0.45)],
      facing: -1, look: -1, tilt: -3, headTilt: 4, blink: lidAt(t, 100) }, 0.94, true);
    semakFx(out, -1.3, 3.25, 1.15 - u * 0.5, 1.15, 33);
    tumpukanFx(out, 1.7, 4.55, 0.6 + u * 1.05);
    patokFx(out, 2.4, 2.5, 0.98, 0.4 - u * 0.4);
  } else if (id === 23) {
    // L23 TILT-UP ular berbisa di bawah + lebah beterbangan naik
    semakFx(out, 2.4, 2.95, 1.85, 1.65, 34);
    const jauh = ramp(u, 0.2, 0.6);
    asan(out, cam, 0.85 - jauh * 1.0, 3.85, { mode: jauh > 0.15 && jauh < 0.9 ? "stroll" : "stand",
      phase: (t * 2.1) % 1, expr: "nervous", prop: "kepala", facing: -1, look: -1,
      tilt: -6, headTilt: 10, blink: lidAt(t, 91) }, 0.98, true);
    ularFx(out, 2.35 - ramp(u, 0.05, 0.85) * 1.35, 0.34, 4.3, 1.6, t * 1.4);
    lebahFx(out, 2.02, 1.35, 3.45, t, ramp(u, 0.05, 0.8) * 0.75);
    karungRumputFx(out, 1.45, 0.42, 4.5, 0.8);
  } else if (id === 24) {
    // L24 PAN kini pengendara bisa melihat lawan arahnya: papasan aman
    semakFx(out, 2.7, 2.45, 0.4, 1.2, 35);
    const ax = -2.5 + ramp(u, 0, 0.95) * 4.6;
    const bx = 2.5 - ramp(u, 0, 0.95) * 4.6;
    motorFx(out, ax, 0.76, 4.45, 2.5, { sayur: true, jacket: "#2f7a5a" });
    motorFx(out, bx, 0.76, 3.35, 2.35, { flip: true, sayur: false, jacket: "#3f6fb5" });
    patokFx(out, 2.35, 2.85, 0.95, 0);
  } else if (id === 25) {
    // L25 AERIAL-PULL yang dibabat titik buta: tikungan bersih golden
    semakFx(out, 2.8, 2.3, 0.4, 1.2, 36);
    const mx = -2.3 + ramp(u, 0.1, 0.85) * 4.0;
    motorFx(out, mx, 0.74, 4.5, 2.45, { sayur: true, jacket: "#2f7a5a" });
    asan(out, cam, -1.25, 3.7, { mode: "stand", expr: "laugh", prop: "ulur", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 91) }, 0.96);
    teman(out, cam, 0, 0.15, 3.85, { mode: "stand", expr: "grin", prop: ["parang", 0.85], facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 100) }, 0.94);
    tetangga(out, cam, 1.08, 4.0, { mode: "stand", expr: "laugh", prop: "doa", facing: -1, look: -1,
      tilt: -2, blink: lidAt(t, 93) }, 0.92, true);
    sapiFx(out, 2.35, 1.9, 1.5, false, 0.8);
    patokFx(out, 2.35, 2.95, 1.0, 0);
    sparkle(out, 0.2, 2.2, 4.3, 0.45, t * 1.3);
  }
  return out;
};
export { FPS };
