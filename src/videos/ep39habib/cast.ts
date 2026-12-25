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
const relawan = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.02, m = false) =>
  addPerson(o, c, { i: 514, o: RELAWAN, okey: "relawan39" }, x, 0, z, fo, s, m);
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

/** staging per beat Ep.39. Aksi mulai pada kata kunci (fraksi u).
 * Jenazah sopan: keranda tertutup saja. Prop nempel tangan, zona aman. */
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
    // HOOK tengah malam: telepon berdering di tangan, Habib bangkit berangkat
    const angkat = ramp(u, 0.18, 0.3), berangkat = ramp(u, 0.62, 0.36);
    kasurFx(out, -0.35, 5.15);
    habib(out, cam, -0.35 + berangkat * 0.95, 4.55 - berangkat * 0.35,
      berangkat > 0.05 ? stroll("stern", "pegang", 510, 1) : stand("shock", "ulur", 510, 1, 3, -4), 1.12);
    teleponFx(out, -0.02 + berangkat * 0.95, 1.18, 4.95, t * 2.2, 0.4);
    if (angkat < 0.9) selimutFx(out, -0.35, 0.4, 5.35, 1.85);
  } else if (id === 2) {
    // disebut aneh/gila: tetangga tertawa menunjuk, Habib lewat menunduk
    const ejek = ramp(u, 0.4, 0.35), jalan = ramp(u, 0.05, 0.9);
    tetangga(out, cam, 0, 0.62, 4.1, stand(ejek > 0.3 ? "laugh" : "neutral", ejek > 0.2 ? "tunjuk" : "pegang", 520, -1, -3, -ejek * 4), 1.08, true);
    tetangga(out, cam, 1, 0.84, 4.8, stand(ejek > 0.55 ? "laugh" : "neutral", "pegang", 521, -1, -2), 0.97, true);
    habib(out, cam, 0.55 - jalan * 1.25, 4.7, stroll(ejek > 0.4 ? "nervous" : "neutral", "pegang", 510, -1), 1.1, true);
  } else if (id === 3) {
    // pertanyaan hook: Habib + relawan mengusung keranda tertutup di makam
    const usung = ramp(u, 0.1, 0.85);
    kerandaFx(out, -0.55 + usung * 0.95, 0.92, 4.35, 1.85);
    habib(out, cam, -0.88 + usung * 0.95, 4.85, stroll("stern", "pegang", 510, 1), 1.08);
    relawan(out, cam, 0.28 + usung * 0.6, 4.85, stroll("stern", "pegang", 514, 1, 0.5), 1.02);
  } else if (id === 4) {
    // anak jalanan Malioboro: Habib muda jalan di trotoar lapak
    const jalan = ramp(u, 0.05, 0.9);
    muda(out, cam, -0.8 + jalan * 1.45, 4.55, stroll("neutral", "pegang", 511, 1), 1.1);
    anakJalan(out, cam, 0.82, 4.0, sit("grin", "pegang", 512, -1), 0.92, true);
    tetangga(out, cam, 2, -0.85, 3.9, stand("neutral", "pegang", 522, 1, 2, 5), 0.94);
  } else if (id === 5) {
    // dikejar razia: petugas peluit, Habib muda + anak lari, terjaring berhenti
    const lari = ramp(u, 0.25, 0.55), stop = ramp(u, 0.82, 0.16);
    petugas(out, cam, -0.82, 4.15, stand("stern", "tunjuk", 515, 1, 3), 1.1);
    if (u > 0.2 && u < 0.85) peluitFx(out, -0.42, 1.5, 4.55, t * 2.4);
    muda(out, cam, -0.25 + lari * 0.95, 4.7, stop > 0.5 ? stand("nervous", "pegang", 511, -1, -2, 8) : stroll("shock", "pegang", 511, 1), 1.08, stop > 0.5);
    anakJalan(out, cam, 0.05 + lari * 0.8, 5.15, stroll("shock", "pegang", 512, 1, 0.4), 0.94);
  } else if (id === 6) {
    // tidur tanpa rumah: karton emperan, selimut, lampu toko mati
    kasurFx(out, -0.1, 5.1);
    muda(out, cam, -0.42, 4.7, sit("nervous", "pegang", 511, 1), 1.06, false, 0.08);
    anakJalan(out, cam, 0.45, 4.85, sit("neutral", "pegang", 512, -1), 0.94, true, 0.08);
    selimutFx(out, -0.05, 0.42, 5.3, 1.95);
  } else if (id === 7) {
    // 17 Nov 2005 dirikan Hafara: Habib + relawan pasang papan kosong di rumah
    const pasang = ramp(u, 0.45, 0.45);
    habib(out, cam, -0.45, 4.2, stand("grin", pasang > 0.7 ? "pegang" : "ulur", 510, 1, 3, -4), 1.12);
    relawan(out, cam, 0.52, 4.2, stand("grin", pasang > 0.7 ? "pegang" : "ulur", 514, -1, -3, -4), 1.05, true);
    mejaFx(out, 0.02, 0.42, 4.7, 1.15);
    // papan nama polos terangkat ke dinding (tanpa tulisan)
    out.fx.push({ key: "papan39", cw: 640, ch: 300, draw: (p) => {
      p.poly([[30, 50], [610, 50], [610, 250], [30, 250]], "#2e6a4a", 12);
      p.poly([[62, 82], [578, 82], [578, 218], [62, 218]], "#f2ead8", 8);
      p.ell(320, 150, 62, 44, "#2e6a4a", 0);
      p.poly([[320, 112], [338, 140], [368, 142], [344, 162], [352, 192], [320, 174], [288, 192], [296, 162], [272, 142], [302, 140]], "#e8c45a", 6);
    }, x: 0.02, y: 1.05 + pasang * 0.55, z: 4.35, w: 1.25, h: 0.59 });
  } else if (id === 8) {
    // rumah singgah: anak jalanan masuk disambut Habib
    const masuk = ramp(u, 0.1, 0.85);
    habib(out, cam, 0.62, 4.15, stand("laugh", "ulur", 510, -1, -3, -3), 1.1, true);
    anakJalan(out, cam, -0.85 + masuk * 1.15, 4.4 - masuk * 0.3, stroll("grin", "pegang", 512, 1), 0.98 - masuk * 0.12);
    penghuni(out, cam, 2, 0.88, 4.85, stand("grin", "pegang", 532, -1, -2), 0.98, true);
    penghuni(out, cam, 3, -0.88 + masuk * 0.95, 5.05 - masuk * 0.35, stroll("laugh", "pegang", 533, 1, 0.4), 0.94 - masuk * 0.1);
  } else if (id === 9) {
    // telepon datang, jenazah di emperan: keranda tertutup jauh, Habib angkat telepon
    const datang = ramp(u, 0.45, 0.5);
    habib(out, cam, -0.62, 4.2, stand("stern", "ulur", 510, 1, 3, -3), 1.12);
    teleponFx(out, -0.28, 1.22, 4.6, t * 2.0, 0.38);
    kerandaFx(out, 0.55 - datang * 0.15, 0.62, 3.55, 1.35);
    relawan(out, cam, 0.85, 4.7, stand("stern", "pegang", 514, -1, -2, 5), 0.98, true);
  } else if (id === 10) {
    // pinggir kali + tempat sampah: Habib + relawan bawa keranda tertutup
    const jalan = ramp(u, 0.08, 0.88);
    kerandaFx(out, -0.5 + jalan * 0.9, 0.88, 4.3, 1.8);
    habib(out, cam, -0.85 + jalan * 0.9, 4.8, stroll("stern", "pegang", 510, 1), 1.07);
    relawan(out, cam, 0.32 + jalan * 0.55, 4.8, stroll("stern", "pegang", 514, 1, 0.5), 1.01);
  } else if (id === 11) {
    // orang menjauh, Habib datang ambulans masuk frame
    const masuk = ramp(u, 0.35, 0.6);
    tetangga(out, cam, 0, -0.8, 4.0, stand("shock", "pegang", 520, -1, -3, 6), 1.0, true);
    tetangga(out, cam, 1, -0.55, 4.85, stroll("nervous", "pegang", 521, -1), 0.95, true);
    ambulansFx(out, 0.95 - masuk * 0.75, 0.85, 4.15, t * 1.6, 2.15);
  } else if (id === 12) {
    // dimandikan hati-hati: gayung air ke keranda tertutup di meja
    kerandaFx(out, 0.18, 0.78, 4.05, 1.95);
    habib(out, cam, -0.72, 4.55, stand("stern", "ulur", 510, 1, 5, 9), 1.12);
    gayungAirFx(out, -0.28, 1.32, 4.75, t * 0.9, 1.05);
    relawan(out, cam, 0.85, 4.7, stand("stern", "emberhijau", 514, -1, -3, 8), 1.0, true);
  } else if (id === 13) {
    // disalatkan: Habib + relawan doa menghadap keranda, kursi kosong keluarga
    kerandaFx(out, 0.05, 0.72, 3.7, 1.8);
    habib(out, cam, -0.38, 4.85, stand("stern", "doa", 510, 1, 2, 10), 1.12);
    relawan(out, cam, 0.42, 4.9, stand("stern", "doa", 514, -1, -2, 10), 1.04, true);
    mejaFx(out, -0.85, 0.35, 4.35, 0.72);
  } else if (id === 14) {
    // dikuburkan pemakaman sosial samping masjid: cangkul gali lubang
    const gali = ramp(u, 0.25, 0.7);
    galianFx(out, 0.28, 0.32, 4.75, gali, 1.55);
    habib(out, cam, -0.38, 4.35, stand("stern", ["cangkul", (t * 0.55) % 1], 510, 1, 5, 9), 1.13);
    kerandaFx(out, -0.62, 0.55, 3.45, 1.25);
  } else if (id === 15) {
    // berdua tanpa pelayat: Habib + relawan doa di nisan, makam sepi
    nisanFx(out, 0.12, 0.62, 4.15, 1.0);
    habib(out, cam, -0.55, 4.7, stand("stern", "doa", 510, 1, 2, 11), 1.1);
    relawan(out, cam, 0.68, 4.75, stand("stern", "doa", 514, -1, -2, 11), 1.02, true);
  } else if (id === 16) {
    // nisan polos tanpa nama dirawat: Habib sapu + tabur bunga
    nisanFx(out, 0.3, 0.7, 4.2, 1.25);
    habib(out, cam, -0.55, 4.5, stand("grin", ["sapu", t * 0.8], 510, 1, 4, 7), 1.12);
  } else if (id === 17) {
    // kabar menyebar, dianggap tak masuk akal: tetangga bisik-bisik menunjuk
    const bisik = ramp(u, 0.35, 0.4);
    tetangga(out, cam, 0, -0.5, 4.15, stand("stern", bisik > 0.3 ? "tunjuk" : "pegang", 520, 1, 3, 4), 1.08);
    tetangga(out, cam, 1, 0.05, 4.0, stand("shock", "kepala", 521, -1, -2, 5), 1.02, true);
    tetangga(out, cam, 2, 0.62, 4.6, stand(bisik > 0.5 ? "laugh" : "neutral", "pegang", 522, -1, -3), 1.04, true);
    habib(out, cam, 0.88, 5.0, stroll("neutral", "pegang", 510, -1), 1.02, true);
  } else if (id === 18) {
    // untuk apa repot: tetangga geleng, Habib tetap usung keranda lewat
    const geleng = Math.sin(t * 5.5) * 7, jalan = ramp(u, 0.1, 0.85);
    tetangga(out, cam, 0, 0.72, 4.05, stand("stern", "pegang", 520, -1, -3, geleng), 1.08, true);
    kerandaFx(out, -0.62 + jalan * 0.85, 0.85, 4.45, 1.7);
    habib(out, cam, -0.92 + jalan * 0.85, 4.95, stroll("stern", "pegang", 510, 1), 1.06);
    relawan(out, cam, 0.18 + jalan * 0.55, 4.95, stroll("stern", "pegang", 514, 1, 0.5), 1.0);
  } else if (id === 19) {
    // yang hidup ditampung: penghuni makan di teras panti disambut
    habib(out, cam, -0.68, 4.2, stand("laugh", "ulur", 510, 1, 3, -3), 1.1);
    penghuni(out, cam, 0, 0.05, 4.7, sit("grin", "pegang", 530, -1), 1.0, true);
    penghuni(out, cam, 1, 0.62, 4.85, sit("grin", "pegang", 531, -1), 0.97, true);
    mejaFx(out, 0.32, 0.4, 5.15, 1.15);
    piringFx(out, 0.05, 0.78, 5.3, 0.5);
    piringFx(out, 0.62, 0.78, 5.35, 0.5);
  } else if (id === 20) {
    // anak, lansia, ODGJ dirawat: tiga penghuni beda, relawan dampingi
    penghuni(out, cam, 3, -0.72, 4.6, sit("grin", "pegang", 533, 1), 0.94);
    penghuni(out, cam, 0, -0.12, 4.85, sit("grin", "pegang", 530, 1), 1.0);
    penghuni(out, cam, 2, 0.48, 4.7, sit("neutral", "pegang", 532, -1), 0.99, true);
    relawan(out, cam, 0.85, 4.25, stand("grin", "ulur", 514, -1, -3, 5), 1.03, true);
    habib(out, cam, -0.85, 4.05, stand("grin", "pegang", 510, 1, 2, 4), 1.05);
  } else if (id === 21) {
    // makan, tempat tidur, pendampingan: suapi lansia, kasur belakang
    const suap = ramp(u, 0.15, 0.4);
    penghuni(out, cam, 0, 0.42, 4.75, sit("grin", "pegang", 530, -1), 1.03, true);
    habib(out, cam, -0.42, 4.45, stand("grin", "ulur", 510, 1, 4, 7), 1.1);
    piringFx(out, -0.05 + suap * 0.22, 0.92, 5.05, 0.56);
    penghuni(out, cam, 1, -0.85, 5.05, sit("relief", "pegang", 531, 1), 0.94, false, 0.05);
    selimutFx(out, -0.8, 0.38, 5.3, 1.15);
  } else if (id === 22) {
    // Satyalencana 2010: pejabat serahkan medali ke Habib
    const serah = ramp(u, 0.45, 0.45);
    pejabat(out, cam, -0.52, 4.15, stand("grin", serah > 0.8 ? "pegang" : "ulur", 516, 1, 3), 1.1);
    habib(out, cam, 0.5, 4.15, stand("laugh", serah > 0.8 ? "doa" : "ulur", 510, -1, -3, 5), 1.11, true);
    medaliFx(out, -0.24 + serah * 0.48, 1.08, 4.55, 0.5);
    relawan(out, cam, 0.88, 4.9, stand("laugh", "pegang", 514, -1, -2), 0.96, true);
  } else if (id === 23) {
    // 2013 tujuh puluh penghuni: antrean penghuni masuk panti
    const masuk = ramp(u, 0.05, 0.9);
    for (let i = 0; i < 8; i++) {
      const p = Math.max(0, Math.min(1, masuk * 1.25 - i * 0.1));
      penghuni(out, cam, i, -0.9 + p * 1.05, 4.95 - p * 0.85 - (i % 3) * 0.22,
        stroll(i % 2 ? "grin" : "laugh", "pegang", 540 + i, 1, i * 0.31), 0.99 - p * 0.2 - (i % 3) * 0.03);
    }
    habib(out, cam, 0.82, 4.35, stand("laugh", "ulur", 510, -1, -3), 1.08, true);
  } else if (id === 24) {
    // 2020 sembilan puluh empat: halaman penuh penghuni + relawan
    habib(out, cam, -0.72, 4.15, stand("laugh", "tunjuk", 510, 1, 3, -3), 1.1);
    for (let i = 0; i < 9; i++)
      penghuni(out, cam, i, -0.55 + (i % 5) * 0.36, 4.7 + Math.floor(i / 5) * 0.55,
        i % 3 === 0 ? sit("grin", "pegang", 550 + i, i < 5 ? 1 : -1) : stand(i % 2 ? "grin" : "laugh", "pegang", 550 + i, i < 5 ? 1 : -1, 2, 4),
        0.94 - Math.floor(i / 5) * 0.06, i >= 5);
    relawan(out, cam, 0.88, 4.1, stand("grin", "pegang", 514, -1, -2, 4), 1.02, true);
  } else if (id === 25) {
    // ratusan didampingi di luar: Habib antar makanan ke rumah warga gang
    const serah = ramp(u, 0.4, 0.45);
    habib(out, cam, -0.52, 4.2, stand("grin", serah > 0.8 ? "pegang" : "ulur", 510, 1, 3), 1.1);
    penghuni(out, cam, 1, 0.5, 4.2, stand("laugh", serah > 0.8 ? "pegang" : "ulur", 531, -1, -3, 5), 1.03, true);
    if (serah <= 0.92) piringFx(out, -0.26 + serah * 0.5, 0.98, 4.6, 0.54);
    relawan(out, cam, -0.88, 4.95, stand("grin", "kardus", 514, 1, 2, 5), 0.97);
  } else if (id === 26) {
    // flashback diburu razia Malioboro (golden)
    const lari = ramp(u, 0.2, 0.7);
    petugas(out, cam, -0.85, 4.1, stand("stern", "tunjuk", 515, 1, 3), 1.09);
    if (u > 0.15 && u < 0.9) peluitFx(out, -0.45, 1.5, 4.5, t * 2.4);
    muda(out, cam, -0.2 + lari * 1.0, 4.7, stroll("shock", "pegang", 511, 1), 1.08);
    anakJalan(out, cam, 0.12 + lari * 0.75, 5.15, stroll("shock", "pegang", 512, 1, 0.4), 0.94);
  } else if (id === 27) {
    // kini berburu kabar: motor tegak jalan lurus malam, tangan di stang
    const jalan = ramp(u, 0.05, 0.9);
    motorRiderFx(out, -0.62 + jalan * 0.85, 0.82, 4.5, t * 1.5, 2.15);
    relawan(out, cam, 0.85, 4.0, stand("stern", "tunjuk", 514, -1, -3), 0.96, true);
  } else if (id === 28) {
    // tak ingin mereka sendirian: doa di nisan golden
    nisanFx(out, 0.22, 0.68, 4.15, 1.15);
    habib(out, cam, -0.52, 4.65, stand("stern", "doa", 510, 1, 2, 11), 1.12);
  } else if (id === 29) {
    // pernah tak dianggap: flashback anak duduk emperan, orang lewat menjauh
    const lewat = ramp(u, 0.15, 0.8);
    kasurFx(out, -0.45, 5.1);
    anakJalan(out, cam, -0.5, 4.7, sit("nervous", "pegang", 512, 1), 0.98, false, 0.08);
    selimutFx(out, -0.42, 0.4, 5.3, 1.5);
    tetangga(out, cam, 0, 0.85 - lewat * 0.55, 4.25, stroll("neutral", "pegang", 520, -1), 1.04, true);
    tetangga(out, cam, 2, 0.9 - lewat * 0.4, 5.0, stroll("neutral", "pegang", 522, -1, 0.4), 0.96, true);
  } else if (id === 30) {
    // Nov 2025 Hafara masih jalan: halaman panti hidup, penghuni aktivitas
    habib(out, cam, -0.62, 4.25, stand("laugh", ["sapu", t * 0.8], 510, 1, 4, 6), 1.12);
    penghuni(out, cam, 2, 0.25, 4.7, stand("grin", "pegang", 532, -1, -2, 5), 1.0, true);
    penghuni(out, cam, 3, 0.72, 5.0, stroll("laugh", "pegang", 533, -1, 0.3), 0.94, true);
    relawan(out, cam, 0.85, 4.15, stand("grin", "emberhijau", 514, -1, -3, 6), 1.02, true);
  } else if (id === 31) {
    // puluhan ODGJ/lansia masih dirawat: ruang panti, relawan dampingi
    penghuni(out, cam, 0, -0.55, 4.8, sit("grin", "pegang", 530, 1), 1.01);
    penghuni(out, cam, 1, 0.15, 4.95, sit("relief", "pegang", 531, -1), 0.98, true);
    penghuni(out, cam, 2, 0.72, 4.75, sit("neutral", "pegang", 532, -1), 0.99, true);
    relawan(out, cam, -0.85, 4.2, stand("grin", "ulur", 514, 1, 3, 6), 1.04);
    habib(out, cam, 0.88, 4.1, stand("grin", "pegang", 510, -1, -2, 4), 1.05, true);
    piringFx(out, -0.5, 0.72, 5.25, 0.5);
  } else if (id === 32) {
    // telepon berikutnya siap berangkat: bangkit, ambil kunci, jalan keluar
    const bangkit = ramp(u, 0.3, 0.35), jalan = ramp(u, 0.62, 0.36);
    kasurFx(out, -0.4, 5.15);
    habib(out, cam, -0.4 + jalan * 1.05, 4.55 - jalan * 0.3,
      jalan > 0.05 ? stroll("stern", "pegang", 510, 1) : stand("stern", "ulur", 510, 1, 3, -3), 1.12);
    teleponFx(out, -0.06 + jalan * 1.05, 1.2, 4.95, t * 2.2, 0.4);
    if (bangkit < 0.85) selimutFx(out, -0.4, 0.4, 5.35, 1.8);
  } else if (id === 33) {
    // penutup: nisan polos + bunga, Habib doa lalu jalan pulang golden
    const pulang = ramp(u, 0.55, 0.42);
    nisanFx(out, -0.28, 0.66, 4.1, 1.2);
    habib(out, cam, 0.42 + pulang * 0.4, 4.65 - pulang * 0.55,
      pulang > 0.05 ? stroll("relief", "pegang", 510, 1) : stand("stern", "doa", 510, -1, -2, 11), 1.12 - pulang * 0.14, pulang <= 0.05);
    relawan(out, cam, 0.85, 5.05, stand("stern", "doa", 514, -1, -2, 10), 0.98, true);
  }
  for (const fx of out.fx) {
    if (fx.key.startsWith("blob|")) continue;
    fx.x = Math.max(-0.92, Math.min(0.92, fx.x));
  }
  return out;
};
export { FPS };
