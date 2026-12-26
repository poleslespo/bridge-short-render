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

// ---------------- tokoh Ep.39 Pak Habib Bantul ----------------
// Pak Habib (peci, kemeja hijau), Habib muda/anak jalanan, relawan,
// tetangga pengejek, penghuni panti (lansia/ODGJ/anak), petugas razia,
// pejabat pemberi medali. Jenazah TIDAK PERNAH ditampilkan: hanya keranda
// tertutup kain hijau, tangan+air, shalat dari belakang, nisan polos.
const HABIB: Outfit = { jacket: "#2e6a4a", pants: "#37404d", boots: "#2b2b33", hat: "peci", skin: "#a8744e", moustache: "#3a2a20", belt: null };
const MUDA: Outfit = { jacket: "#c25a3a", pants: "#4a4238", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#a8744e", belt: null };
const ANAKJALAN: Outfit = { jacket: "#e8c45a", pants: "#5a4a38", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#8a5f3f", build: "kid", belt: null };
const RELAWAN: Outfit = { jacket: "#e8843a", pants: "#37404d", boots: "#f4f1ea", hat: "hair", hair: "#241a14", skin: "#c99067", belt: null };
const TETANGGA: Outfit[] = [
  { jacket: "#3a6a9a", pants: "#4a4238", boots: "#2b2b33", hat: "hair", hair: "#241a14", skin: "#8a5f3f", belt: null },
  { jacket: "#5a8fc2", dress: "#3f6a8a", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#2e7a8a", skin: "#c99067", gamis: true },
  { jacket: "#c25a3a", pants: "#37404d", boots: "#4a3426", hat: "cap", cap: "#37404d", skin: "#a8744e", belt: null },
];
const PENGHUNI: Outfit[] = [
  { jacket: "#e8e2d2", pants: "#5a4a38", boots: "#2b2b33", hat: "peci", skin: "#8a5f3f", moustache: "#d8d4c8", build: "stout", belt: null },
  { jacket: "#a83a5e", dress: "#7a3a52", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#d8d4c8", hijab: "#c9b8d4", skin: "#c99067", gamis: true },
  { jacket: "#7a9a72", pants: "#4a4238", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#a8744e", belt: null },
  { jacket: "#f2c94c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "peci", skin: "#c99067", build: "kid", belt: null },
];
const PETUGAS: Outfit = { jacket: "#4a5566", pants: "#37404d", boots: "#26262e", hat: "cap", cap: "#37404d", skin: "#a8744e", belt: null };
const PEJABAT: Outfit = { jacket: "#37404d", pants: "#2b2b33", boots: "#2b2b33", hat: "peci", skin: "#c99067", belt: null };
type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x0: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false, shadow = true) => {
  const x = Math.max(-0.97, Math.min(0.97, x0));
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  if (shadow) blob(out, x, y, z, scale);
};
const habib = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.08, m = false, y = 0) =>
  addPerson(o, c, { i: 510, o: HABIB, okey: "habib39" }, x, y, z, fo, s, m, y >= -0.05);
const muda = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.02, m = false, y = 0) =>
  addPerson(o, c, { i: 511, o: MUDA, okey: "muda39" }, x, y, z, fo, s, m, y >= -0.05);
const anakJalan = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 0.95, m = false, y = 0) =>
  addPerson(o, c, { i: 512, o: ANAKJALAN, okey: "anakjalan39" }, x, y, z, fo, s, m, y >= -0.05);
const relawan = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.02, m = false, y = 0) =>
  addPerson(o, c, { i: 514, o: RELAWAN, okey: "relawan39" }, x, y, z, fo, s, m, y >= -0.05);
const tetangga = (o: Stage, c: CamInfo, v: number, x: number, z: number, fo: FrontOpts, s = 1.0, m = false, y = 0) =>
  addPerson(o, c, { i: 520 + v, o: TETANGGA[v % 3], okey: "tetangga39_" + (v % 3) }, x, y, z, fo, s, m, y >= -0.05);
const penghuni = (o: Stage, c: CamInfo, v: number, x: number, z: number, fo: FrontOpts, s = 1.0, m = false, y = 0) =>
  addPerson(o, c, { i: 530 + v, o: PENGHUNI[v % 4], okey: "penghuni39_" + (v % 4) }, x, y, z, fo, s, m, y >= -0.05);
const petugas = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.05, m = false) =>
  addPerson(o, c, { i: 515, o: PETUGAS, okey: "petugas39" }, x, 0, z, fo, s, m);
const pejabat = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.06, m = false) =>
  addPerson(o, c, { i: 516, o: PEJABAT, okey: "pejabat39" }, x, 0, z, fo, s, m);

// ---------------- fx fisik Ep.39 (nol sparkle, jenazah sopan) ----------------
/** keranda tertutup kain hijau di atas usungan kayu — TANPA tubuh jenazah */
const kerandaFx = (out: Stage, x: number, y: number, z: number, s = 1.9) => {
  out.fx.push({ key: "keranda39", cw: 900, ch: 520, draw: (p) => {
    p.ell(450, 488, 400, 30, "rgba(30,34,52,0.32)", 0);
    // kaki usungan + palang panjang dua sisi
    for (const px of [150, 750]) { p.stroke([[px, 330], [px - 28, 472]], 26, "#6e4f36"); p.stroke([[px, 330], [px + 28, 472]], 26, "#7a5c3e"); }
    p.stroke([[52, 352], [848, 352]], 30, "#6e4f36");
    p.stroke([[52, 392], [848, 392]], 20, "#7a5c3e");
    // peti keranda tertutup kain hijau berlipat + pita emas, ujung melengkung
    p.poly([[120, 340], [150, 190], [300, 128], [600, 128], [750, 190], [780, 340]], "#2e6a4a", 13);
    p.poly([[150, 190], [300, 128], [600, 128], [750, 190], [735, 235], [600, 178], [300, 178], [165, 235]], "#3a8560", 0);
    for (let i = 0; i < 6; i++) p.stroke([[210 + i * 96, 168], [200 + i * 96, 332]], 9, "rgba(20,60,40,0.55)");
    p.poly([[120, 300], [780, 300], [780, 340], [120, 340]], "#e8c45a", 8);
    p.ell(450, 232, 58, 40, "rgba(232,196,90,0.9)", 7); // ornamen tengah kain
  }, x, y, z, w: s, h: s * 0.58 });
};
/** ambulans putih profil, lampu sirene merah berkedip (fisik), tanpa tulisan */
const ambulansFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 2.3) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 4);
  out.fx.push({ key: `ambulans39_${k}`, cw: 980, ch: 620, draw: (p) => {
    const a = k / 4 * Math.PI * 2, blink = k % 2 === 0;
    p.ell(490, 580, 440, 28, "rgba(30,34,52,0.35)", 0);
    for (const wx of [215, 760]) {
      p.ell(wx, 495, 92, 92, "#26262e", 12); p.ell(wx, 495, 52, 52, "#454b54", 8); p.ell(wx, 495, 22, 22, "#b8bcc2", 7);
      for (let i = 0; i < 3; i++) { const aa = a + i * Math.PI * 2 / 3;
        p.stroke([[wx, 495], [wx + Math.cos(aa) * 78, 495 + Math.sin(aa) * 78]], 10, "#9aa2ac"); }
    }
    p.poly([[95, 500], [95, 190], [640, 190], [640, 500]], "#f4f1ea", 13); // boks belakang
    p.poly([[95, 360], [640, 360], [640, 425], [95, 425]], "#c2453a", 0); // garis merah
    p.poly([[640, 500], [640, 265], [770, 265], [875, 390], [885, 500]], "#eef0ea", 13); // kabin
    p.poly([[665, 292], [758, 292], [838, 385], [665, 385]], "#b8d4e2", 9); // kaca kabin
    p.ell(862, 440, 26, 34, "#ffe9b8", 8);
    // palang merah di boks (simbol medis, bukan tulisan)
    p.poly([[330, 235], [405, 235], [405, 275], [445, 275], [445, 350], [405, 350], [405, 390], [330, 390], [330, 350], [290, 350], [290, 275], [330, 275]], "#c2453a", 8);
    p.poly([[120, 215], [300, 215], [300, 245], [120, 245]], "#b8d4e2", 7); // jendela boks
    // sirene atap berkedip
    p.poly([[400, 190], [500, 190], [488, 142], [412, 142]], blink ? "#e2453c" : "#8a322a", 9);
    if (blink) { p.stroke([[380, 130], [330, 100]], 13, "rgba(226,69,60,0.85)"); p.stroke([[520, 130], [570, 100]], 13, "rgba(226,69,60,0.85)"); }
  }, x, y, z, w: s, h: s * 0.63 });
};
/** telepon genggam berdering: layar menyala + gelombang bunyi fisik */
const teleponFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 0.52) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 4);
  out.fx.push({ key: `telepon39_${k}`, cw: 360, ch: 560, draw: (p) => {
    const jig = k % 2 === 0 ? -5 : 5;
    p.poly([[105 + jig, 60], [255 + jig, 60], [255 + jig, 500], [105 + jig, 500]], "#26262e", 11);
    p.poly([[122 + jig, 92], [238 + jig, 92], [238 + jig, 452], [122 + jig, 452]], "#ffe9b8", 7);
    p.ell(180 + jig, 240, 52, 52, "#3fae6a", 9); // tombol terima
    p.stroke([[152 + jig, 222], [180 + jig, 262], [212 + jig, 222]], 15, "#f4f1ea");
    p.ell(180 + jig, 140, 30, 30, "#c9a86a", 7);
    for (let i = 0; i < 3; i++) {
      p.arc(180 + jig, 240, 78 + i * 34 + k * 6, 78 + i * 34 + k * 6, -55, 55, 10, "rgba(63,174,106,0.8)");
      p.arc(180 + jig, 240, 78 + i * 34 + k * 6, 78 + i * 34 + k * 6, 125, 235, 10, "rgba(63,174,106,0.8)");
    }
  }, x, y, z, w: s, h: s * 1.56 });
};
/** gayung + aliran air ke keranda tertutup (memandikan, sopan) */
const gayungAirFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 1.15) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 5);
  out.fx.push({ key: `gayung39_${k}`, cw: 560, ch: 520, draw: (p) => {
    // aliran air melengkung dari bibir gayung turun ke kain keranda
    for (let i = 0; i < 4; i++) {
      const off = (i * 37 + k * 29) % 90;
      const pts: [number, number][] = [];
      for (let j = 0; j <= 10; j++) { const t0 = j / 10; pts.push([300 + off * 0.35 + t0 * 130, 150 + t0 * t0 * 300]); }
      p.stroke(pts, 13 - i * 2, "rgba(140,200,232,0.9)");
    }
    for (let i = 0; i < 10; i++) p.dot(420 + (i * 53 + k * 31) % 110, 452 + (i % 3) * 16, 9, "rgba(168,220,236,0.95)");
    // gayung miring menuang, gagang ke arah tangan
    p.poly([[150, 120], [330, 90], [345, 215], [185, 255]], "#2e7a8a", 11);
    p.poly([[165, 128], [322, 102], [330, 150], [180, 180]], "#a8d8e2", 0);
    p.stroke([[185, 200], [70, 300]], 30, "#256a78");
    p.dot(62, 308, 24, "#a8744e"); // genggaman tangan di gagang
  }, x, y, z, w: s, h: s * 0.93, soft: true });
};
/** nisan polos tanpa nama + gundukan + bunga tabur */
const nisanFx = (out: Stage, x: number, y: number, z: number, s = 1.05) => {
  out.fx.push({ key: "nisan39", cw: 520, ch: 640, draw: (p) => {
    p.ell(260, 592, 235, 40, "rgba(30,34,52,0.3)", 0);
    p.ell(260, 545, 215, 82, "#8a6f4e", 10); // gundukan tanah
    p.ell(260, 528, 180, 62, "#9a7d58", 0);
    p.poly([[205, 545], [205, 165], [260, 105], [315, 165], [315, 545]], "#cfc8b8", 12); // nisan polos
    p.poly([[228, 500], [228, 195], [260, 155], [292, 195], [292, 500]], "#ddd6c6", 0);
    for (let i = 0; i < 16; i++) {
      const px = 105 + (i * 67) % 310, py = 520 + (i * 29) % 62;
      p.dot(px, py, 11, i % 3 === 0 ? "#f4f1ea" : i % 3 === 1 ? "#e8c45a" : "#c25a7a");
    }
  }, x, y, z, w: s, h: s * 1.23 });
};
/** medali penghargaan pita merah-putih */
const medaliFx = (out: Stage, x: number, y: number, z: number, s = 0.62) => {
  out.fx.push({ key: "medali39", cw: 360, ch: 520, draw: (p) => {
    p.poly([[120, 30], [180, 30], [205, 240], [150, 240]], "#c2453a", 9);
    p.poly([[180, 30], [240, 30], [215, 240], [205, 240]], "#f4f1ea", 9);
    p.ell(182, 355, 105, 105, "#e8c45a", 12);
    p.ell(182, 355, 76, 76, "#f2d878", 8);
    p.poly([[182, 300], [200, 340], [242, 342], [208, 368], [220, 410], [182, 384], [144, 410], [156, 368], [122, 342], [164, 340]], "#c9a83a", 7);
  }, x, y, z, w: s, h: s * 1.44 });
};
/** motor + pengendara satu kartu profil tegak (basis ep38 v3, warna Habib) */
const motorRiderFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 2.1) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `motorRider39_${k}`, cw: 980, ch: 700, draw: (p) => {
    const a = k / 6 * Math.PI * 2;
    p.ell(490, 668, 430, 26, "rgba(30,34,52,0.35)", 0);
    for (const wx of [215, 765]) {
      p.ell(wx, 555, 102, 102, "#26262e", 12); p.ell(wx, 555, 58, 58, "#454b54", 8); p.ell(wx, 555, 24, 24, "#b8bcc2", 7);
      for (let i = 0; i < 3; i++) { const aa = a + i * Math.PI * 2 / 3;
        p.stroke([[wx, 555], [wx + Math.cos(aa) * 88, 555 + Math.sin(aa) * 88]], 11, "#9aa2ac"); }
    }
    p.stroke([[215, 555], [420, 400]], 34, "#37404d");
    p.stroke([[765, 555], [690, 320]], 30, "#37404d");
    p.poly([[300, 430], [560, 400], [660, 470], [600, 565], [360, 565]], "#2e6a4a", 12);
    p.poly([[560, 400], [700, 330], [745, 420], [660, 470]], "#25603f", 11);
    p.poly([[215, 555], [330, 445], [430, 445], [360, 565]], "#1e4f34", 10);
    p.poly([[285, 392], [545, 378], [565, 418], [300, 432]], "#26262e", 10);
    p.ell(742, 372, 34, 42, "#ffe9b8", 9);
    p.stroke([[690, 320], [655, 282]], 20, "#26262e");
    p.stroke([[655, 282], [712, 276]], 18, "#26262e");
    p.stroke([[672, 288], [700, 222]], 11, "#37404d");
    p.ell(708, 212, 34, 24, "#b8d4e2", 8);
    p.poly([[430, 565], [560, 565], [545, 610], [445, 610]], "#454b54", 9);
    p.stroke([[425, 395], [545, 480]], 52, "#241726"); p.stroke([[425, 395], [545, 480]], 40, "#2e3542");
    p.stroke([[545, 480], [485, 575]], 46, "#241726"); p.stroke([[545, 480], [485, 575]], 35, "#37404d");
    p.stroke([[462, 582], [535, 582]], 26, "#26262e");
    p.poly([[375, 405], [500, 215], [600, 235], [520, 420]], "#2e6a4a", 12);
    p.poly([[500, 215], [600, 235], [565, 330], [470, 320]], "#3a8560", 0);
    p.stroke([[555, 255], [640, 330]], 46, "#241726"); p.stroke([[555, 255], [640, 330]], 35, "#2e6a4a");
    p.stroke([[640, 330], [700, 282]], 42, "#241726"); p.stroke([[640, 330], [700, 282]], 32, "#25603f");
    p.dot(702, 280, 21, "#a8744e");
    p.ell(585, 150, 80, 86, "#a8744e", 11);
    p.poly([[505, 150], [520, 72], [600, 42], [668, 82], [672, 150], [600, 128], [540, 132]], "#37404d", 11);
    p.poly([[520, 84], [600, 56], [652, 88], [600, 76], [545, 96]], "#4a5566", 0);
    p.stroke([[640, 140], [640, 205]], 13, "#26262e");
    p.dot(625, 158, 10, "#241726");
    p.stroke([[650, 185], [668, 192]], 9, "#7a4a30");
    p.ell(575, 175, 17, 22, "#96683f", 6);
  }, x, y, z, w: s, h: s * 0.714 });
};
/** peluit razia: gelombang bunyi dari petugas */
const peluitFx = (out: Stage, x: number, y: number, z: number, ph: number) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 4);
  out.fx.push({ key: `peluit39_${k}`, cw: 320, ch: 320, draw: (p) => {
    for (let i = 0; i < 3; i++) p.arc(90, 160, 55 + i * 42 + k * 8, 55 + i * 42 + k * 8, -50, 50, 12, "rgba(226,69,60,0.9)");
    p.ell(80, 160, 34, 28, "#e8c45a", 9);
    p.poly([[100, 140], [165, 128], [165, 152], [105, 168]], "#c9a83a", 8);
  }, x, y, z, w: 0.62, h: 0.62, soft: true });
};
/** piring makan + sendok untuk penghuni */
const piringFx = (out: Stage, x: number, y: number, z: number, s = 0.58) => {
  out.fx.push({ key: "piring39", cw: 420, ch: 260, draw: (p) => {
    p.ell(210, 150, 180, 72, "#f4f1ea", 11);
    p.ell(210, 142, 138, 52, "#e8e2d2", 7);
    p.ell(170, 132, 72, 38, "#ffffff", 6); // nasi
    p.ell(272, 138, 48, 30, "#a85a44", 6); // lauk
    p.ell(238, 118, 34, 22, "#3fae6a", 5); // sayur
    p.stroke([[330, 90], [392, 40]], 15, "#9aa2ac");
    p.ell(398, 34, 24, 17, "#b8bcc2", 7);
  }, x, y, z, w: s, h: s * 0.62 });
};
/** kasur hampar + selimut (tidur emperan/ruang) */
const kasurFx = (out: Stage, x: number, z: number) => {
  out.fx.push({ key: "kasur39", cw: 640, ch: 460, draw: (p) => {
    p.poly([[30, 30], [610, 30], [610, 430], [30, 430]], "#b89a6a", 12);
    for (let i = 0; i < 6; i++) p.poly([[30, 30 + i * 68], [610, 30 + i * 68], [610, 62 + i * 68], [30, 62 + i * 68]], i % 2 ? "#c9ac7c" : "#a8845a", 0);
    p.poly([[70, 52], [270, 52], [270, 132], [70, 132]], "#e8e2d2", 9);
    p.poly([[30, 280], [610, 280], [610, 430], [30, 430]], "rgba(90,106,154,0.65)", 0);
  }, x, y: 0.07, z, w: 2.2, h: 1.58, flat: true, rot: 0 });
};
const selimutFx = (out: Stage, x: number, y: number, z: number, s = 1.9) => {
  out.fx.push({ key: "selimut39", cw: 760, ch: 300, draw: (p) => {
    p.poly([[30, 90], [730, 70], [750, 270], [20, 285]], "#5a6a9a", 11);
    for (let i = 0; i < 5; i++) p.poly([[30, 110 + i * 36], [735, 92 + i * 36], [738, 118 + i * 36], [28, 136 + i * 36]], i % 2 ? "#6e7fb0" : "#4a5a88", 0);
    p.poly([[30, 90], [730, 70], [733, 105], [32, 125]], "#8a9ac2", 8);
  }, x, y, z, w: s, h: s * 0.4 });
};
const mejaFx = (out: Stage, x: number, y: number, z: number, s = 1.1) => {
  out.fx.push({ key: "meja39", cw: 520, ch: 300, draw: (p) => {
    p.poly([[30, 60], [490, 60], [460, 105], [60, 105]], "#a8845a", 10);
    for (const px of [80, 420]) p.poly([[px, 105], [px + 34, 105], [px + 26, 285], [px + 4, 285]], "#6e4f36", 8);
    p.poly([[70, 210], [450, 210], [450, 240], [70, 240]], "#7a5c3e", 7);
  }, x, y, z, w: s, h: s * 0.58 });
};
/** tanah galian tumbuh di samping lubang makam */
const galianFx = (out: Stage, x: number, y: number, z: number, k: number, s = 1.5) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 6);
  out.fx.push({ key: `galian39_${kk}`, cw: 700, ch: 420, draw: (p) => {
    p.ell(350, 372, 320, 42, "rgba(30,34,52,0.3)", 0);
    p.ell(215, 330, 175, 58, "#3a2c1e", 10); // lubang gelap
    p.ell(215, 322, 140, 42, "#2a1f14", 0);
    const h = 40 + kk * 34;
    p.poly([[430, 370], [520, 370 - h], [640, 370]], "#8a6f4e", 10); // gundukan hasil galian tumbuh
    p.poly([[475, 370], [520, 370 - h], [580, 370]], "#9a7d58", 0);
    for (let i = 0; i < kk * 3; i++) p.dot(455 + (i * 47) % 160, 352 - (i % 3) * 22, 10, "#7a5f42");
  }, x, y, z, w: s, h: s * 0.6 });
};

/** bunga tabur: jatuh dari tangan + terakumulasi di makam (k 0..1) */
const bungaFx = (out: Stage, x: number, y: number, z: number, k: number, s = 1.1) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 8);
  out.fx.push({ key: `bunga39_${kk}`, cw: 560, ch: 420, draw: (p) => {
    const n = kk * 4;
    for (let i = 0; i < n; i++) {
      const px = 90 + (i * 61) % 380, py = 330 + (i * 37) % 62;
      p.dot(px, py, 12, i % 3 === 0 ? "#f4f1ea" : i % 3 === 1 ? "#e8c45a" : "#c25a7a");
    }
    for (let i = 0; i < 7; i++) { // bunga sedang jatuh dari atas
      const fx0 = 150 + (i * 53 + kk * 29) % 260, fy = 40 + ((i * 71 + kk * 43) % 230);
      p.dot(fx0, fy, 10, i % 2 ? "#f4f1ea" : "#e8c45a");
    }
  }, x, y, z, w: s, h: s * 0.75, soft: true });
};
/** tumpukan daun hasil sapuan tumbuh (k 0..1) */
const daunFx = (out: Stage, x: number, y: number, z: number, k: number, s = 1.0) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 6);
  out.fx.push({ key: `daun39_${kk}`, cw: 520, ch: 300, draw: (p) => {
    const h = 26 + kk * 26;
    p.ell(260, 262, 215, 34, "rgba(30,34,52,0.28)", 0);
    p.poly([[70, 268], [260, 268 - h], [450, 268]], "#7a8a4a", 9);
    p.poly([[150, 268], [260, 268 - h], [370, 268]], "#8a9a58", 0);
    for (let i = 0; i < kk * 5; i++) p.dot(110 + (i * 47) % 300, 252 - (i % 4) * 20, 11, i % 2 ? "#a8843a" : "#6e7d42");
  }, x, y, z, w: s, h: s * 0.58 });
};
/** ember air: permukaan turun seiring dipakai (k terpakai 0..1) */
const emberFx = (out: Stage, x: number, y: number, z: number, k: number, s = 0.62) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 6);
  out.fx.push({ key: `ember39_${kk}`, cw: 360, ch: 380, draw: (p) => {
    p.poly([[60, 90], [300, 90], [272, 345], [88, 345]], "#2e7a8a", 11);
    const wy = 118 + kk * 30;
    p.poly([[76, wy], [284, wy], [276, 330], [92, 330]], "#7ab8d4", 0);
    p.ell(180, wy, 104, 20, "#a8d8e2", 6);
    p.arc(180, 92, 118, 62, 180, 360, 13, "#256a78");
  }, x, y, z, w: s, h: s * 1.06 });
};
/** tali penurunan keranda ke lubang */
const taliFx = (out: Stage, x: number, y: number, z: number, s = 1.7) => {
  out.fx.push({ key: "tali39", cw: 700, ch: 460, draw: (p) => {
    p.stroke([[90, 30], [150, 330]], 13, "#c9b48a");
    p.stroke([[610, 30], [550, 330]], 13, "#c9b48a");
    p.stroke([[350, 10], [350, 300]], 11, "#b8a278");
  }, x, y, z, w: s, h: s * 0.66, soft: true });
};
/** bola anak menggelinding */
const bolaFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 0.42) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `bola39_${k}`, cw: 300, ch: 300, draw: (p) => {
    p.ell(150, 150, 118, 118, "#c2453a", 11);
    p.ell(150, 150, 118, 44, "#f4f1ea", 7);
    const a = k / 6 * Math.PI * 2;
    p.dot(150 + Math.cos(a) * 78, 150 + Math.sin(a) * 78, 24, "#e8c45a");
    p.dot(150 - Math.cos(a) * 78, 150 - Math.sin(a) * 78, 24, "#2e6a9a");
  }, x, y, z, w: s, h: s });
};
/** jemuran selimut naik tali */
const jemurFx = (out: Stage, x: number, y: number, z: number, k: number, s = 1.5) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 6);
  out.fx.push({ key: `jemur39_${kk}`, cw: 700, ch: 460, draw: (p) => {
    p.stroke([[20, 60], [680, 40]], 9, "#6e5a42");
    const drop = 60 + kk * 46;
    p.poly([[120, 56], [580, 44], [580, 44 + drop], [120, 56 + drop]], "#5a6a9a", 10);
    for (let i = 0; i < 4; i++) p.poly([[120, 90 + i * 52], [580, 78 + i * 52], [580, 104 + i * 52], [120, 116 + i * 52]], i % 2 ? "#6e7fb0" : "#4a5a88", 0);
    p.dot(150, 52, 14, "#c9a86a"); p.dot(550, 42, 14, "#c9a86a");
  }, x, y, z, w: s, h: s * 0.66 });
};

/** staging v2 per beat Ep.39: pekerjaan nyata berfase, keadaan berubah
 * progresif mulai kata kunci, tokoh melintasi/berpindah. v3: staging
 * digeser untuk kamera dekat 2-3 m (story.ts SHOTS3) — prop lebar
 * (keranda/ambulans/motor) dikecilkan supaya utuh di frame, aktor
 * two-shot didekatkan, tokoh foreground over-shoulder besar di tepi
 * frame sengaja kepotong (bukan tokoh utama), reaksi wajah CU.
 * Jenazah sopan: keranda tertutup saja. Prop nempel tangan, zona aman. */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const f = Math.round(t * FPS);
  const { u } = beatLocal(f);
  const seg = (a: number, b: number) => ramp(u, a, Math.max(0.01, b - a));
  const stand = (expr: FrontOpts["expr"], prop: FrontOpts["prop"], i: number, facing: -1 | 0 | 1 = 1, tilt = 2, headTilt = 0): FrontOpts =>
    ({ mode: "stand", expr, prop, facing, look: facing, tilt, headTilt, blink: lidAt(t, i) });
  const stroll = (expr: FrontOpts["expr"], prop: FrontOpts["prop"], i: number, facing: -1 | 0 | 1 = 1, ph = 0): FrontOpts =>
    ({ mode: "stroll", phase: (t * 1.9 + ph) % 1, expr, prop, facing, look: facing, tilt: 2, blink: lidAt(t, i) });
  const sit = (expr: FrontOpts["expr"], prop: FrontOpts["prop"], i: number, facing: -1 | 0 | 1 = 1): FrontOpts =>
    ({ mode: "sit", expr, prop, facing, look: facing, tilt: facing * 2, headTilt: 8, blink: lidAt(t, i) });

  if (id === 1) {
    // telepon di kasur berdering -> diraih -> bangkit -> jalan keluar kanan
    const raih = seg(0.12, 0.32), bangkit = seg(0.32, 0.55), keluar = seg(0.55, 1.0);
    kasurFx(out, -0.45, 5.15);
    selimutFx(out, -0.45 - bangkit * 0.35, 0.28 - bangkit * 0.12, 5.3, 1.5 - bangkit * 0.3);
    habib(out, cam, -0.45 + keluar * 1.35, 4.6 - keluar * 0.5,
      keluar > 0.03 ? stroll("stern", "pegang", 510, 1)
        : bangkit > 0.03 ? stand("shock", "ulur", 510, 1, 6, -4)
        : sit("shock", "jangkau", 510, 1), 1.14, false, bangkit > 0.03 ? 0 : -0.12);
    teleponFx(out, 0.02 + raih * -0.12 + keluar * 1.35, 0.55 + raih * 0.62, 4.95 - keluar * 0.5, t * 2.2, 0.58);
  } else if (id === 2) {
    // Habib melintas penuh kiri->kanan; tetangga mundur, tunjuk, tertawa
    const jalan = seg(0.02, 0.98), ejek = seg(0.45, 0.8);
    tetangga(out, cam, 0, 0.58 + ejek * 0.14, 5.85, stand(ejek > 0.3 ? "laugh" : "neutral", ejek > 0.2 ? "tunjuk" : "pegang", 520, -1, -4, -ejek * 5), 1.14, true);
    tetangga(out, cam, 1, 0.42 + ejek * 0.12, 4.35, stand(ejek > 0.6 ? "laugh" : "neutral", ejek > 0.5 ? "tunjuk" : "pegang", 521, -1, -3), 1.02, true);
    habib(out, cam, -0.92 + jalan * 1.55, 5.35, stroll(ejek > 0.4 ? "nervous" : "neutral", "pegang", 510, 1), 1.12);
  } else if (id === 3) {
    // usung keranda melintas + mendekat kamera melewati nisan
    const usung = seg(0.02, 0.98);
    nisanFx(out, -0.8, 0.5, 3.9, 0.8);
    kerandaFx(out, -0.68 + usung * 1.15, 0.78, 5.1 - usung * 0.4, 1.42 + usung * 0.18);
    habib(out, cam, -0.88 + usung * 1.15, 4.9 - usung * 0.4, stroll("stern", "dorong", 510, 1), 1.1 + usung * 0.08);
    relawan(out, cam, -0.02 + usung * 0.72, 4.9 - usung * 0.4, stroll("stern", "dorong", 514, 1, 0.5), 1.04 + usung * 0.06);
  } else if (id === 4) {
    // muda jalan melintas -> berhenti -> duduk di karton emperan
    const jalan = seg(0.02, 0.55), duduk = seg(0.55, 0.8);
    kasurFx(out, 0.35, 5.15);
    muda(out, cam, -0.9 + jalan * 1.15, 4.7, duduk > 0.4 ? sit("neutral", "pegang", 511, 1) : stroll("neutral", "pegang", 511, 1), 1.12, false, duduk > 0.4 ? -0.1 : 0);
    anakJalan(out, cam, 0.66, 5.65, sit("grin", "pegang", 512, -1), 1.0, true, -0.08);
    tetangga(out, cam, 2, -0.8 + jalan * 0.25, 4.0, stroll("neutral", "pegang", 522, 1, 0.3), 0.98);
  } else if (id === 5) {
    // gulung karton -> lari -> petugas mengejar -> tertangkap berhenti
    const lari = seg(0.3, 0.8), tangkap = seg(0.8, 0.95);
    petugas(out, cam, -0.95 + lari * 0.95, 4.35, tangkap > 0.5 ? stand("stern", "jangkau", 515, 1, 5) : stroll("stern", "tunjuk", 515, 1), 1.12);
    if (u > 0.22 && u < 0.82) peluitFx(out, -0.55 + lari * 0.95, 1.55, 4.75, t * 2.4);
    muda(out, cam, -0.35 + lari * 1.05, 4.85, tangkap > 0.5 ? stand("nervous", "kepala", 511, -1, -3, 9) : stroll("shock", "kardus", 511, 1), 1.1, tangkap > 0.5);
    anakJalan(out, cam, -0.05 + lari * 0.95, 5.3, stroll("shock", "pegang", 512, 1, 0.4), 0.95);
  } else if (id === 6) {
    // duduk -> rebah, selimut ditarik menutup; orang lewat mengabaikan
    const rebah = seg(0.25, 0.7), lewat = seg(0.55, 1.0);
    kasurFx(out, -0.35, 5.15);
    muda(out, cam, -0.5, 4.75, sit("nervous", "pegang", 511, 1), 1.08, false, -0.06 - rebah * 0.08);
    selimutFx(out, -0.3, 0.14 + rebah * 0.2, 5.4 - rebah * 0.15, 1.3 + rebah * 0.35);
    tetangga(out, cam, 0, 0.98 - lewat * 1.95, 5.3, stroll("neutral", "pegang", 520, -1), 1.08, true);
  } else if (id === 7) {
    // papan diangkat berdua -> dipaku -> terpasang; anak mengintip pintu
    const angkat = seg(0.05, 0.55), paku = seg(0.55, 0.95);
    habib(out, cam, -0.36, 4.4, stand("grin", paku > 0.1 && paku < 0.95 ? ["hammer", (t * 1.4) % 1] : "ulur", 510, 1, 3, -5), 1.14);
    relawan(out, cam, 0.46, 4.4, stand("grin", "ulur", 514, -1, -3, -5), 1.08, true);
    out.fx.push({ key: "papan39", cw: 640, ch: 300, draw: (p) => {
      p.poly([[30, 50], [610, 50], [610, 250], [30, 250]], "#2e6a4a", 12);
      p.poly([[62, 82], [578, 82], [578, 218], [62, 218]], "#f2ead8", 8);
      p.ell(320, 150, 70, 48, "#2e6a4a", 0);
      p.ell(320, 150, 44, 29, "#e8c45a", 0);
    }, x: 0.01, y: 0.78 + angkat * 0.82, z: 4.5, w: 1.08, h: 0.5 });
    anakJalan(out, cam, -0.6, 5.6, stand("grin", "pegang", 512, 1, 2, -4), 0.98);
  } else if (id === 8) {
    // 3 anak masuk satu-satu, duduk di meja, piring muncul bertahap
    const masuk = seg(0.05, 0.9);
    habib(out, cam, 0.52, 5.6, stand("laugh", "ulur", 510, -1, -3, -3), 1.12, true);
    mejaFx(out, -0.12, 0.38, 5.15, 1.05);
    for (let i = 0; i < 3; i++) {
      const p = Math.max(0, Math.min(1, masuk * 1.6 - i * 0.32));
      const duduk = p > 0.92;
      penghuni(out, cam, 3 - i, -0.92 + p * (0.78 + i * 0.26), 4.55 + i * 0.26,
        duduk ? sit("grin", ["makan", (t * 0.9 + i * 0.33) % 1], 533 - i, 1) : stroll("grin", "pegang", 533 - i, 1, i * 0.3),
        0.96, false, duduk ? -0.08 : 0);
      if (duduk) piringFx(out, -0.42 + i * 0.28, 0.76, 5.35, 0.5);
    }
  } else if (id === 9) {
    // telepon -> Habib jalan ke keranda emperan -> angkat berdua
    const jalan = seg(0.3, 0.65), angkat = seg(0.65, 0.95);
    habib(out, cam, -0.8 + jalan * 0.55, 4.45, jalan > 0.03 && jalan < 0.97 ? stroll("stern", "pegang", 510, 1) : stand("stern", angkat > 0.1 ? "dorong" : "ulur", 510, 1, 5, 6), 1.14);
    teleponFx(out, -0.48 + jalan * 0.55, 1.25, 4.85, t * 2.0, 0.44);
    kerandaFx(out, 0.28, 0.42 + angkat * 0.42, 4.6, 1.4);
    relawan(out, cam, 0.62, 5.55, stand("stern", angkat > 0.1 ? "dorong" : "pegang", 514, -1, -4, 7), 1.06, true);
  } else if (id === 10) {
    // usung keranda melintas pinggir kali + bak sampah
    const jalan = seg(0.02, 0.98);
    kerandaFx(out, -0.66 + jalan * 1.18, 0.78, 5.05, 1.48);
    habib(out, cam, -0.86 + jalan * 1.18, 4.85, stroll("stern", "dorong", 510, 1), 1.11);
    relawan(out, cam, 0.0 + jalan * 0.74, 4.85, stroll("stern", "dorong", 514, 1, 0.5), 1.04);
  } else if (id === 11) {
    // warga mundur keluar, ambulans masuk, keranda dimuat ke boks
    const mundur = seg(0.02, 0.35), masuk = seg(0.3, 0.65), muat = seg(0.65, 0.98);
    tetangga(out, cam, 0, -0.22 - mundur * 0.78, 5.6, stroll("shock", "pegang", 520, -1), 1.06, true);
    tetangga(out, cam, 1, -0.05 - mundur * 0.7, 4.7, stroll("nervous", "pegang", 521, -1, 0.4), 1.0, true);
    ambulansFx(out, 0.85 - masuk * 0.55, 0.8, 4.5, t * 1.6, 1.62);
    if (muat < 0.97) kerandaFx(out, -0.5 + muat * 0.8, 0.55 + muat * 0.35, 5.15 - muat * 0.35, 1.34 - muat * 0.48);
    habib(out, cam, -0.72 + muat * 0.66, 5.25, muat > 0.03 ? stroll("stern", "dorong", 510, 1) : stand("stern", "tunjuk", 510, 1, 3), 1.08);
  } else if (id === 12) {
    // mandikan: gayung celup-siram 3 siklus, ember turun, kain basah
    const cyc = (u * 3) % 1, siram = Math.sin(cyc * Math.PI);
    kerandaFx(out, 0.26, 0.7, 4.95, 1.5);
    emberFx(out, -0.66, 0.4, 5.35, u, 0.62);
    habib(out, cam, -0.48, 4.8, stand("stern", "siram", 510, 1, 7, 10), 1.15);
    gayungAirFx(out, -0.4 + siram * 0.34, 1.02 + siram * 0.28, 5.2, t * 1.2, 0.8);
    relawan(out, cam, 0.82, 5.35, stand("stern", "dorong", 514, -1, -4, 9), 1.04, true);
  } else if (id === 13) {
    // salat sinkron: berdiri -> rukuk -> sujud -> berdiri
    const rukuk = seg(0.08, 0.3) - seg(0.42, 0.55), sujud = seg(0.55, 0.72) - seg(0.85, 0.98);
    const tilt = rukuk * 40 + sujud * 55, drop = sujud * 0.16;
    kerandaFx(out, 0.02, 0.5, 4.0, 1.38);
    habib(out, cam, -0.48, 4.95, sujud > 0.5 ? sit("stern", "doa", 510, 1) : stand("stern", "doa", 510, 1, 2 + tilt, 10 + tilt * 0.4), 1.14, false, -drop);
    relawan(out, cam, 0.04, 5.0, sujud > 0.5 ? sit("stern", "doa", 514, 1) : stand("stern", "doa", 514, 1, 2 + tilt, 10 + tilt * 0.4), 1.06, false, -drop);
    penghuni(out, cam, 0, 0.56, 5.05, sujud > 0.5 ? sit("stern", "doa", 530, 1) : stand("stern", "doa", 530, 1, 2 + tilt, 10 + tilt * 0.4), 1.0, false, -drop);
  } else if (id === 14) {
    // gali -> lubang/gundukan tumbuh -> keranda turun tali -> timbun
    const gali = seg(0.05, 0.55), turun = seg(0.58, 0.8), timbun = seg(0.8, 1.0);
    galianFx(out, 0.26, 0.34, 5.05, gali * (1 - timbun * 0.75), 1.62);
    if (turun > 0.02 && timbun < 0.6) {
      taliFx(out, 0.05, 1.15 - turun * 0.55, 4.7, 1.55);
      kerandaFx(out, 0.05, 1.05 - turun * 0.72, 4.75, 1.32);
    }
    habib(out, cam, -0.55 + timbun * 0.35, 4.5, timbun > 0.05 ? stand("stern", ["cangkul", (t * 0.9) % 1], 510, 1, 8, 11)
      : turun > 0.05 ? stand("stern", "dorong", 510, 1, 9, 12)
      : stand("stern", ["cangkul", (t * 0.85) % 1], 510, 1, 7, 10), 1.14);
    relawan(out, cam, 0.66, 5.5, stand("stern", turun > 0.05 ? "dorong" : "pegang", 514, -1, -7, 11), 1.07, true);
    if (timbun > 0.4) nisanFx(out, 0.3, 0.35 + (timbun - 0.4) * 0.5, 4.35, 0.85);
  } else if (id === 15) {
    // tabur bunga terakumulasi -> berdua pergi berlawanan, makam sepi
    const tabur = seg(0.02, 0.5), pergi = seg(0.5, 0.98);
    nisanFx(out, 0.05, 0.6, 4.3, 1.05);
    bungaFx(out, 0.05, 0.55, 4.85, tabur, 1.05);
    habib(out, cam, -0.45 - pergi * 0.5, 4.85, pergi > 0.03 ? stroll("stern", "pegang", 510, -1) : stand("stern", "ulur", 510, 1, 5, 11), 1.12, pergi > 0.03);
    relawan(out, cam, 0.55 + pergi * 0.42, 4.9, pergi > 0.03 ? stroll("stern", "pegang", 514, 1, 0.4) : stand("stern", "doa", 514, -1, -3, 11), 1.04, pergi <= 0.03);
  } else if (id === 16) {
    // sapu daun: tumpukan tumbuh -> karung -> tabur bunga nisan bersih
    const sapu = seg(0.05, 0.6), karung = seg(0.6, 0.8), tabur = seg(0.8, 1.0);
    nisanFx(out, 0.55, 0.66, 4.25, 1.15);
    if (karung < 0.9) daunFx(out, -0.15 + sapu * 0.25, 0.32, 5.15, sapu * (1 - karung), 0.95);
    habib(out, cam, -0.6 + sapu * 0.55 + tabur * 0.3, 4.7,
      tabur > 0.05 ? stand("grin", "ulur", 510, 1, 5, 9)
      : karung > 0.05 ? stand("grin", ["karung", karung], 510, 1, 6, 9)
      : stand("grin", ["sapu", t * 1.1], 510, 1, 6, 9), 1.14);
    if (tabur > 0.05) bungaFx(out, 0.5, 0.55, 4.8, tabur, 0.95);
  } else if (id === 17) {
    // kabar berantai A->B->C, Habib lewat latar
    const bJalan = seg(0.35, 0.65), cReaksi = seg(0.65, 0.9), lewat = seg(0.05, 0.95);
    tetangga(out, cam, 0, -0.66, 4.55, stand("stern", "tunjuk", 520, 1, 5, 4), 1.08);
    tetangga(out, cam, 1, -0.25 + bJalan * 0.55, 4.75, bJalan > 0.03 && bJalan < 0.97 ? stroll("shock", "pegang", 521, 1) : stand("shock", "kepala", 521, 1, 4, 6), 1.03);
    tetangga(out, cam, 2, 0.52, 5.55, stand(cReaksi > 0.3 ? "laugh" : "neutral", cReaksi > 0.2 ? "tunjuk" : "pegang", 522, -1, -4), 1.13, true);
    habib(out, cam, 0.9 - lewat * 1.4, 3.85, stroll("neutral", "pegang", 510, -1), 0.9, true);
  } else if (id === 18) {
    // usung keranda melintas, tetangga geleng menyingkir
    const jalan = seg(0.02, 0.98), singkir = seg(0.4, 0.7);
    tetangga(out, cam, 0, 0.46 + singkir * 0.24, 5.7, stand("stern", "pegang", 520, -1, -4, Math.sin(t * 6) * 8), 1.13, true);
    kerandaFx(out, -0.66 + jalan * 1.16, 0.78, 5.1 - jalan * 0.3, 1.42 + jalan * 0.16);
    habib(out, cam, -0.88 + jalan * 1.16, 4.9 - jalan * 0.3, stroll("stern", "dorong", 510, 1), 1.09);
    relawan(out, cam, 0.0 + jalan * 0.74, 4.9 - jalan * 0.3, stroll("stern", "dorong", 514, 1, 0.5), 1.02);
  } else if (id === 19) {
    // penghuni masuk, duduk, disajikan, makan
    const masuk = seg(0.05, 0.5), sajikan = seg(0.5, 0.75);
    habib(out, cam, -0.46, 4.6, stand("laugh", sajikan > 0.1 && sajikan < 0.95 ? "ulur" : "pegang", 510, 1, 4, 5), 1.12);
    mejaFx(out, 0.18, 0.38, 5.25, 1.02);
    for (let i = 0; i < 2; i++) {
      const p = Math.max(0, Math.min(1, masuk * 1.5 - i * 0.35));
      const duduk = p > 0.92;
      penghuni(out, cam, i, 0.92 - p * (0.75 - i * 0.42), 4.7 + i * 0.3,
        duduk ? sit("grin", sajikan > 0.6 ? ["makan", (t * 0.9 + i * 0.4) % 1] : "pegang", 530 + i, -1) : stroll("grin", "pegang", 530 + i, -1, i * 0.3),
        1.0, true, duduk ? -0.08 : 0);
      if (sajikan > i * 0.4) piringFx(out, -0.3 + sajikan * (0.45 + i * 0.32), 0.62, 5.25, 0.44);
    }
  } else if (id === 20) {
    // relawan berpindah melayani 3 penghuni berurutan
    const pindah = seg(0.1, 0.9);
    const rx = -0.75 + pindah * 1.5;
    penghuni(out, cam, 3, -0.68, 4.85, sit("grin", pindah > 0.25 ? ["makan", (t * 0.9) % 1] : "pegang", 533, 1), 0.95, false, -0.08);
    penghuni(out, cam, 0, -0.05, 5.0, sit("grin", pindah > 0.6 ? ["makan", (t * 0.85 + 0.3) % 1] : "pegang", 530, 1), 1.0, false, -0.08);
    penghuni(out, cam, 2, 0.62, 4.85, sit("neutral", "pegang", 532, -1), 0.99, true, -0.08);
    if (pindah > 0.75) selimutFx(out, 0.62, 0.3, 5.3, 0.95);
    relawan(out, cam, rx, 5.45, stroll("grin", "nampan", 514, 1), 1.08);
    habib(out, cam, -0.88, 4.1, stand("grin", "pegang", 510, 1, 2, 4), 1.04);
  } else if (id === 21) {
    // suapi -> selimut menutup -> dampingi pegang tangan
    const suap = seg(0.05, 0.4), tutup = seg(0.45, 0.75), damping = seg(0.75, 0.95);
    penghuni(out, cam, 0, 0.38, 4.95, sit("grin", "pegang", 530, -1), 1.06, true, -0.08);
    habib(out, cam, -0.38 + damping * 0.3, 4.6, damping > 0.4 ? sit("grin", "jangkau", 510, 1) : stand("grin", "ulur", 510, 1, 5, 8), 1.12, false, damping > 0.4 ? -0.08 : 0);
    piringFx(out, -0.08 + Math.sin(Math.min(1, suap) * Math.PI * 3) * 0.12 + suap * 0.16, 0.76, 5.25, 0.56);
    selimutFx(out, 0.45, 0.14 + tutup * 0.18, 5.45 - tutup * 0.15, 0.95 + tutup * 0.15);
  } else if (id === 22) {
    // pejabat masuk -> medali terpasang di dada -> jabat tangan
    const masuk = seg(0.05, 0.4), pasang = seg(0.45, 0.75), jabat = seg(0.75, 0.95);
    pejabat(out, cam, -0.85 + masuk * 0.45, 4.45, masuk < 0.97 ? stroll("grin", "pegang", 516, 1) : stand("grin", jabat > 0.2 ? "jangkau" : "ulur", 516, 1, 4), 1.12);
    habib(out, cam, 0.4, 4.45, stand("laugh", jabat > 0.2 ? "jangkau" : "doa", 510, -1, -3, 6), 1.14, true);
    medaliFx(out, -0.16 + pasang * 0.5, 0.92, 4.9, 0.44);
    relawan(out, cam, 0.74, 5.15, stand("laugh", "pegang", 514, -1, -2), 1.02, true);
  } else if (id === 23) {
    // antrean masuk akumulasi duduk berbaris
    const masuk = seg(0.02, 0.95);
    habib(out, cam, 0.5, 5.65, stand("laugh", "ulur", 510, -1, -3), 1.13, true);
    for (let i = 0; i < 8; i++) {
      const p = Math.max(0, Math.min(1, masuk * 1.7 - i * 0.11));
      if (p <= 0.01) continue;
      const duduk = p > 0.94;
      penghuni(out, cam, i, -0.88 + p * (0.72 + (i % 4) * 0.3), 4.55 + Math.floor(i / 4) * 0.55,
        duduk ? sit(i % 2 ? "grin" : "laugh", "pegang", 540 + i, 1) : stroll(i % 2 ? "grin" : "laugh", "pegang", 540 + i, 1, i * 0.27),
        0.97 - Math.floor(i / 4) * 0.05, false, duduk ? -0.08 : 0);
    }
  } else if (id === 24) {
    // halaman terisi dari dua sisi, Habib menghitung menunjuk
    const isi = seg(0.02, 0.95);
    habib(out, cam, -0.82, 5.1, stand("laugh", "tunjuk", 510, 1, 3, -3), 1.14);
    for (let i = 0; i < 10; i++) {
      const p = Math.max(0, Math.min(1, isi * 1.8 - i * 0.1));
      if (p <= 0.01) continue;
      const dariKanan = i % 2 === 1;
      const tx = -0.55 + (i % 5) * 0.34, tz = 4.65 + Math.floor(i / 5) * 0.6;
      penghuni(out, cam, i, (dariKanan ? 0.95 : -0.95) + p * (tx - (dariKanan ? 0.95 : -0.95)), tz,
        p > 0.94 ? (i % 3 === 0 ? sit("grin", "pegang", 550 + i, 1) : stand(i % 2 ? "grin" : "laugh", "pegang", 550 + i, 1, 2, 4))
          : stroll("grin", "pegang", 550 + i, dariKanan ? -1 : 1, i * 0.23),
        0.95 - Math.floor(i / 5) * 0.06, dariKanan && p <= 0.94, p > 0.94 && i % 3 === 0 ? -0.08 : 0);
    }
  } else if (id === 25) {
    // antar bantuan ke 2 rumah berurutan sepanjang gang
    const jalan = seg(0.05, 0.9);
    const hx = -0.85 + jalan * 1.45;
    habib(out, cam, hx, 4.6, stroll("grin", "kardus", 510, 1), 1.12);
    relawan(out, cam, hx - 0.45, 5.05, stroll("grin", "nampan", 514, 1, 0.4), 1.02);
    penghuni(out, cam, 1, -0.62, 5.5, stand("laugh", jalan > 0.35 ? "pegang" : "ulur", 531, -1, -3, 5), 1.0, true);
    if (jalan > 0.3 && jalan < 0.55) piringFx(out, -0.42 + (jalan - 0.3) * 1.6, 0.98, 4.65, 0.52);
    penghuni(out, cam, 0, 0.68, 5.45, stand("grin", jalan > 0.85 ? "pegang" : "ulur", 530, -1, -3, 5), 1.02, true);
    if (jalan > 0.78) piringFx(out, 0.35 + (jalan - 0.78) * 1.8, 0.98, 4.7, 0.52);
  } else if (id === 26) {
    // flashback kejar razia melintas, karton jatuh, tertangkap
    const lari = seg(0.1, 0.8), tangkap = seg(0.8, 0.96);
    petugas(out, cam, -0.95 + lari * 1.15, 4.6, tangkap > 0.5 ? stand("stern", "jangkau", 515, 1, 5) : stroll("stern", "tunjuk", 515, 1), 1.14);
    if (u > 0.08 && u < 0.85) peluitFx(out, -0.55 + lari * 1.15, 1.6, 5.0, t * 2.4);
    muda(out, cam, -0.3 + lari * 1.0, 5.05, tangkap > 0.5 ? stand("nervous", "kepala", 511, -1, -3, 9) : stroll("shock", "pegang", 511, 1), 1.14, tangkap > 0.5);
    anakJalan(out, cam, 0.05 + lari * 0.85, 5.5, stroll("shock", "pegang", 512, 1, 0.4), 0.98);
    if (lari > 0.4) kasurFx(out, -0.55, 5.3);
  } else if (id === 27) {
    // motor tegak melintas, berhenti di keranda, Habib turun
    const jalan = seg(0.02, 0.72), turun = seg(0.75, 0.95);
    kerandaFx(out, 0.66, 0.45, 4.3, 1.22);
    if (turun < 0.6) motorRiderFx(out, -0.82 + jalan * 1.08, 0.82, 5.1, t * 1.8, 1.95);
    else {
      motorRiderFx(out, 0.26, 0.82, 5.1, 0, 1.95);
      habib(out, cam, 0.78, 5.35, stroll("stern", "pegang", 510, 1), 1.1);
    }
    relawan(out, cam, -0.72, 5.85, stand("stern", "tunjuk", 514, 1, 3), 1.08);
  } else if (id === 28) {
    // datang jalan -> tabur bunga terakumulasi -> doa
    const datang = seg(0.02, 0.4), tabur = seg(0.4, 0.75), doa = seg(0.75, 0.92);
    nisanFx(out, 0.38, 0.64, 4.35, 1.15);
    habib(out, cam, -0.9 + datang * 0.95, 4.85, datang < 0.97 ? stroll("stern", "pegang", 510, 1)
      : stand("stern", doa > 0.3 ? "doa" : "ulur", 510, 1, 5, 11), 1.14);
    if (tabur > 0.03) bungaFx(out, 0.36, 0.58, 4.9, tabur, 0.95);
  } else if (id === 29) {
    // anak mengulurkan tangan, dilewati diabaikan, tangan turun
    const lewat = seg(0.7, 1.0), ulur = seg(0.3, 0.5) - seg(0.75, 0.92);
    kasurFx(out, -0.5, 5.15);
    anakJalan(out, cam, -0.45, 4.85, sit("nervous", ulur > 0.4 ? "jangkau" : "pegang", 512, 1), 1.06, false, -0.1);
    selimutFx(out, -0.5, 0.26, 5.35, 1.3);
    tetangga(out, cam, 0, 0.95 - lewat * 1.8, 5.25, stroll("neutral", "pegang", 520, -1), 1.06, true);
    tetangga(out, cam, 2, 0.98 - Math.max(0, lewat - 0.3) * 1.7, 5.0, stroll("neutral", "pegang", 522, -1, 0.4), 1.0, true);
  } else if (id === 30) {
    // aktivitas panti: sapu daun, bola gelinding, jemur selimut
    const jemur = seg(0.35, 0.8), bola = seg(0.05, 0.95);
    habib(out, cam, -0.68, 4.6, stand("laugh", ["sapu", t * 1.1], 510, 1, 6, 7), 1.13);
    daunFx(out, -0.25, 0.32, 5.2, seg(0.05, 0.9), 0.9);
    penghuni(out, cam, 3, -0.85 + bola * 1.5, 5.45, stroll("laugh", "pegang", 533, 1), 0.94);
    bolaFx(out, -0.55 + bola * 1.5, 0.3, 5.65, t * 1.6, 0.4);
    jemurFx(out, 0.36, 1.22, 4.9, jemur, 1.1);
    relawan(out, cam, 0.7, 5.45, stand("grin", jemur < 0.95 ? "ulur" : "pegang", 514, -1, -4, -6), 1.03, true);
  } else if (id === 31) {
    // suapi + bantu lansia berdiri jalan pelan melintas
    const suap = seg(0.05, 0.4), berdiri = seg(0.45, 0.65), jalan = seg(0.65, 0.98);
    penghuni(out, cam, 1, -0.62, 4.95, sit("relief", suap > 0.5 ? ["makan", (t * 0.85) % 1] : "pegang", 531, 1), 0.99, false, -0.08);
    relawan(out, cam, -0.72, 5.8, stand("grin", "ulur", 514, 1, 5, 8), 1.1);
    if (suap < 0.95) piringFx(out, -0.55 + Math.sin(suap * Math.PI * 3) * 0.1, 0.92, 5.2, 0.5);
    penghuni(out, cam, 0, 0.15 + jalan * 0.55, 4.9, jalan > 0.03 ? stroll("grin", "pegang", 530, 1, 0.2)
      : berdiri > 0.4 ? stand("grin", "pegang", 530, 1, 3, 5) : sit("grin", "pegang", 530, 1), 1.02, false, berdiri > 0.4 ? 0 : -0.08);
    habib(out, cam, 0.62 + jalan * 0.3, 4.65, jalan > 0.03 ? stroll("grin", "jangkau", 510, -1) : stand("grin", "jangkau", 510, -1, -4, 6), 1.1, true);
  } else if (id === 32) {
    // telepon -> bangkit ambil kunci -> jalan keluar, kasur kosong
    const bangkit = seg(0.3, 0.55), keluar = seg(0.55, 1.0);
    kasurFx(out, -0.45, 5.15);
    selimutFx(out, -0.45 - bangkit * 0.35, 0.28 - bangkit * 0.12, 5.3, 1.5 - bangkit * 0.3);
    habib(out, cam, -0.45 + keluar * 1.4, 4.6 - keluar * 0.5,
      keluar > 0.03 ? stroll("stern", "kunci", 510, 1)
        : bangkit > 0.03 ? stand("stern", "ulur", 510, 1, 5, -3)
        : sit("stern", "jangkau", 510, 1), 1.14, false, bangkit > 0.03 ? 0 : -0.12);
    teleponFx(out, 0.05 + keluar * 1.4, 0.6 + bangkit * 0.6, 4.95 - keluar * 0.5, t * 2.2, 0.58);
  } else if (id === 33) {
    // pasang nisan polos + tabur + doa -> jalan pulang mendekat kamera
    const pasang = seg(0.05, 0.4), tabur = seg(0.4, 0.65), pulang = seg(0.7, 1.0);
    nisanFx(out, -0.42, 0.3 + pasang * 0.5, 4.85, 1.3);
    if (tabur > 0.03) bungaFx(out, -0.32, 0.55, 5.05, tabur, 1.05);
    habib(out, cam, 0.32 + pulang * 0.42, 4.95 + pulang * 1.05,
      pulang > 0.03 ? stroll("relief", "pegang", 510, 1)
        : stand("stern", tabur > 0.05 && tabur < 0.95 ? "ulur" : "doa", 510, -1, -4, 11),
      1.12 + pulang * 0.18, pulang <= 0.03);
    relawan(out, cam, 0.74, 5.6, pulang > 0.03 ? stroll("stern", "pegang", 514, 1, 0.4) : stand("stern", "doa", 514, -1, -3, 10), 1.0, pulang <= 0.03);
  }
  for (const fx of out.fx) {
    if (fx.key.startsWith("blob|")) continue;
    fx.x = Math.max(-0.92, Math.min(0.92, fx.x));
  }
  return out;
};
export { FPS };
