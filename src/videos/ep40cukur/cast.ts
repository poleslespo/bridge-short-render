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

// ---------------- tokoh Ep.38 Sekolah Odong-Odong ----------------
// Pak Undan (juru parkir, topi), Bu Yanti (hijab), Undan kecil (cangkul),
// anak murid, tetangga/tokoh masyarakat, relawan, donatur, mertua.
// Tokoh berisi contoh3d dipertahankan (toon.ts). Zona aman x +-0.97,
// fx +-0.88, nol sparkle dekoratif.
const SISWANTO: Outfit = { jacket: "#2e7a8a", pants: "#37404d", boots: "#2b2b33", hat: "hair", hair: "#241a14", skin: "#a8744e", belt: null };
const PELANGGAN: Outfit = { jacket: "#e8843a", pants: "#4a4238", boots: "#2b2b33", hat: "hair", hair: "#241a14", skin: "#c99067", belt: null };
const LANSIA: Outfit = { jacket: "#e8e2d2", pants: "#5a4a38", boots: "#2b2b33", hat: "peci", skin: "#8a5f3f", build: "stout", moustache: "#d8d4c8", belt: null };
const DIFABEL: Outfit = { jacket: "#3a6a9a", pants: "#37404d", boots: "#f4f1ea", hat: "hair", hair: "#241a14", skin: "#a8744e", belt: null };
const ODGJ: Outfit = { jacket: "#8a7a5a", pants: "#5a4a38", boots: "#4a3426", hat: "hair", hair: "#3a2a20", skin: "#8a5f3f", moustache: "#3a2a20", belt: null };
const PETUGAS: Outfit = { jacket: "#37404d", pants: "#2b2b33", boots: "#2b2b33", hat: "cap", cap: "#37404d", skin: "#a8744e", vest: "#e8843a", belt: null };
const PEJABAT: Outfit = { jacket: "#2f4a6a", pants: "#2b2b33", boots: "#2b2b33", hat: "hair", hair: "#241a14", skin: "#c99067", belt: null };
const TETANGGA: Outfit[] = [
  { jacket: "#3a6a9a", pants: "#4a4238", boots: "#2b2b33", hat: "hair", hair: "#241a14", skin: "#8a5f3f", belt: null },
  { jacket: "#5a8fc2", dress: "#3f6a8a", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#2e7a8a", skin: "#c99067", gamis: true },
  { jacket: "#c25a3a", pants: "#37404d", boots: "#4a3426", hat: "cap", cap: "#37404d", skin: "#a8744e", belt: null },
];
const ANAK: Outfit[] = [
  { jacket: "#e2453c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "peci", skin: "#c99067", build: "kid", belt: null },
  { jacket: "#3fae6a", dress: "#2e7a5a", pants: "#37404d", boots: "#f4f1ea", hat: "hair", hair: "#241a14", hijab: "#f2c94c", skin: "#a8744e", build: "kid", gamis: true },
  { jacket: "#f2c94c", pants: "#5a4a38", boots: "#f4f1ea", hat: "cap", cap: "#3a6a9a", skin: "#8a5f3f", build: "kid", belt: null },
  { jacket: "#f4f1ea", pants: "#3b5b9a", boots: "#f4f1ea", hat: "hair", hair: "#241a14", skin: "#c99067", build: "kid", belt: null },
];
type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x0: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false, shadow = true) => {
  const x = Math.max(-0.74, Math.min(0.74, x0 * 0.78)); // v4: zona aman framing sedang, tokoh utuh
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  if (shadow) blob(out, x, y, z, scale);
};
const siswanto = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.08, m = false, y = 0) =>
  addPerson(o, c, { i: 510, o: SISWANTO, okey: "siswanto40" }, x, y, z, fo, s, m, y >= -0.05);
const pelanggan = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.02, m = false, y = 0) =>
  addPerson(o, c, { i: 511, o: PELANGGAN, okey: "pelanggan40" }, x, y, z, fo, s, m, y >= -0.05);
const lansia = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.02, m = false, y = 0) =>
  addPerson(o, c, { i: 512, o: LANSIA, okey: "lansia40" }, x, y, z, fo, s, m, y >= -0.05);
const difabel = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.0, m = false, y = 0) =>
  addPerson(o, c, { i: 513, o: DIFABEL, okey: "difabel40" }, x, y, z, fo, s, m, y >= -0.05);
const odgj = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.04, m = false, y = 0) =>
  addPerson(o, c, { i: 514, o: ODGJ, okey: "odgj40" }, x, y, z, fo, s, m, y >= -0.05);
const petugas = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.06, m = false, y = 0) =>
  addPerson(o, c, { i: 515, o: PETUGAS, okey: "petugas40" }, x, y, z, fo, s, m, y >= -0.05);
const pejabat = (o: Stage, c: CamInfo, x: number, z: number, fo: FrontOpts, s = 1.06, m = false, y = 0) =>
  addPerson(o, c, { i: 516, o: PEJABAT, okey: "pejabat40" }, x, y, z, fo, s, m, y >= -0.05);
const tetangga = (o: Stage, c: CamInfo, v: number, x: number, z: number, fo: FrontOpts, s = 1.0, m = false, y = 0) =>
  addPerson(o, c, { i: 520 + v, o: TETANGGA[v % 3], okey: "tetangga40_" + (v % 3) }, x, y, z, fo, s, m, y >= -0.05);
const anak = (o: Stage, c: CamInfo, v: number, x: number, z: number, fo: FrontOpts, s = 0.95, m = false, y = 0) =>
  addPerson(o, c, { i: 530 + v, o: ANAK[v % 4], okey: "anak40_" + (v % 4) }, x, y, z, fo, s, m, y >= -0.05);

// ---------------- fx fisik Ep.38 (nol sparkle) ----------------
/** motor + pengendara SATU kartu profil (v3): duduk di jok, tangan di
 * stang, kaki menekuk ke pijakan, motor tegak jalan lurus. Kartu tokoh
 * depan terpisah di atas motor fx kecil = ngaco (keluhan user 23 Des). */
const motorRiderFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 2.1) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `motorRider38_${k}`, cw: 980, ch: 700, draw: (p) => {
    const a = k / 6 * Math.PI * 2;
    // bayangan kontak
    p.ell(490, 668, 430, 26, "rgba(30,34,52,0.35)", 0);
    // roda besar tegak
    for (const wx of [215, 765]) {
      p.ell(wx, 555, 102, 102, "#26262e", 12);
      p.ell(wx, 555, 58, 58, "#454b54", 8);
      p.ell(wx, 555, 24, 24, "#b8bcc2", 7);
      for (let i = 0; i < 3; i++) {
        const aa = a + i * Math.PI * 2 / 3;
        p.stroke([[wx, 555], [wx + Math.cos(aa) * 88, 555 + Math.sin(aa) * 88]], 11, "#9aa2ac");
      }
    }
    // rangka + bodi bebek/matic kampus
    p.stroke([[215, 555], [420, 400]], 34, "#37404d");
    p.stroke([[765, 555], [690, 320]], 30, "#37404d"); // fork tegak
    p.poly([[300, 430], [560, 400], [660, 470], [600, 565], [360, 565]], "#c2453a", 12); // bodi tengah
    p.poly([[560, 400], [700, 330], [745, 420], [660, 470]], "#a83a30", 11); // leg shield depan
    p.poly([[215, 555], [330, 445], [430, 445], [360, 565]], "#8a322a", 10); // cover belakang
    p.poly([[285, 392], [545, 378], [565, 418], [300, 432]], "#26262e", 10); // jok panjang
    p.ell(742, 372, 34, 42, "#ffe9b8", 9); // lampu depan
    p.stroke([[690, 320], [655, 282]], 20, "#26262e"); // stang naik
    p.stroke([[655, 282], [712, 276]], 18, "#26262e"); // grip stang
    p.stroke([[672, 288], [700, 222]], 11, "#37404d"); // tangkai spion
    p.ell(708, 212, 34, 24, "#b8d4e2", 8); // spion
    p.poly([[430, 565], [560, 565], [545, 610], [445, 610]], "#454b54", 9); // mesin/pijakan
    // kaki jauh (gelap) lalu kaki dekat: paha miring turun, betis ke pijakan
    p.stroke([[425, 395], [545, 480]], 52, "#241726");
    p.stroke([[425, 395], [545, 480]], 40, "#2e3542");
    p.stroke([[545, 480], [485, 575]], 46, "#241726");
    p.stroke([[545, 480], [485, 575]], 35, "#37404d");
    p.stroke([[462, 582], [535, 582]], 26, "#26262e"); // sepatu di pijakan
    // torso condong wajar ke stang (bukan miring jatuh)
    p.poly([[375, 405], [500, 215], [600, 235], [520, 420]], "#c25a3a", 12);
    p.poly([[500, 215], [600, 235], [565, 330], [470, 320]], "#d96f47", 0);
    // lengan: bahu -> siku -> genggaman PERSIS di grip stang
    p.stroke([[555, 255], [640, 330]], 46, "#241726");
    p.stroke([[555, 255], [640, 330]], 35, "#c25a3a");
    p.stroke([[640, 330], [700, 282]], 42, "#241726");
    p.stroke([[640, 330], [700, 282]], 32, "#b8502f");
    p.dot(702, 280, 21, "#a8744e");
    // kepala profil + helm
    p.ell(585, 150, 80, 86, "#a8744e", 11);
    p.poly([[505, 150], [520, 72], [600, 42], [668, 82], [672, 150], [600, 128], [540, 132]], "#37404d", 11); // helm
    p.poly([[520, 84], [600, 56], [652, 88], [600, 76], [545, 96]], "#4a5566", 0);
    p.stroke([[640, 140], [640, 205]], 13, "#26262e"); // tali helm
    p.dot(625, 158, 10, "#241726"); // mata menghadap jalan
    p.stroke([[650, 185], [668, 192]], 9, "#7a4a30"); // hidung/mulut profil
    p.ell(575, 175, 17, 22, "#96683f", 6); // telinga
  }, x, y, z, w: s, h: s * 0.714 });
};
/** toples tabungan: koin/uang masuk, isi naik sesuai fill */
const toplesFx = (out: Stage, x: number, y: number, z: number, fill: number, s = 0.95) => {
  const fk = Math.round(Math.max(0, Math.min(1, fill)) * 8);
  out.fx.push({ key: `toples38_${fk}`, cw: 380, ch: 440, draw: (p) => {
    p.poly([[78, 92], [302, 92], [322, 408], [58, 408]], "rgba(196,228,236,0.55)", 10);
    const lvl = 392 - (fk / 8) * 250;
    p.poly([[66, lvl], [314, lvl], [322, 408], [58, 408]], "rgba(232,196,90,0.85)", 0);
    for (let i = 0; i < fk * 3; i++) {
      const px = 96 + (i * 61) % 190, py = 392 - Math.floor(i / 3) * 34 - (i % 3) * 8;
      if (py > lvl + 16) p.ell(px, py, 27, 17, "#e8c45a", 6);
    }
    p.poly([[64, 62], [150, 62], [150, 100], [64, 100]], "#c2453a", 9); // tutup kiri
    p.poly([[230, 62], [316, 62], [316, 100], [230, 100]], "#c2453a", 9); // tutup kanan, celah slot tengah terbuka
    p.poly([[150, 70], [230, 70], [230, 98], [150, 98]], "#3a2e22", 0); // mulut slot gelap
    p.ell(150, 190, 26, 92, "rgba(255,255,255,0.5)", 0);
  }, x, y, z, w: s, h: s * 1.16 });
};
const koinFx = (out: Stage, x: number, y: number, z: number, s = 0.34) => {
  out.fx.push({ key: "koin38", cw: 200, ch: 200, draw: (p) => {
    p.ell(100, 100, 78, 78, "#e8c45a", 10);
    p.ell(100, 100, 54, 54, "#f2d878", 7);
    p.dot(100, 100, 17, "#c9a83a");
  }, x, y, z, w: s, h: s });
};
/** tumpukan buku Al-Quran/Iqra + alat tulis, tumbuh sesuai k */
const bukuTumpukFx = (out: Stage, x: number, y: number, z: number, k: number, s = 1.05) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 6);
  out.fx.push({ key: `bukuTumpuk38_${kk}`, cw: 460, ch: 400, draw: (p) => {
    const cols = ["#2e6a4a", "#7a3a52", "#3a6a9a", "#c98a2e", "#2e7a8a", "#8a4a3a"];
    for (let i = 0; i < kk; i++) {
      const yy = 348 - i * 46, off = (i % 2 ? 16 : -12);
      p.poly([[72 + off, yy], [388 + off, yy], [372 + off, yy + 42], [88 + off, yy + 42]], cols[i], 9);
      p.poly([[88 + off, yy + 8], [372 + off, yy + 8], [368 + off, yy + 20], [92 + off, yy + 20]], "#f7f0da", 0);
      p.ell(230 + off, yy + 27, 34, 10, "rgba(232,196,90,0.9)", 0);
    }
  }, x, y, z, w: s, h: s * 0.87 });
};
/** gerobak odong-odong mainan lewat (simbol julukan, bukan sekolahnya) */
const odongFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 1.9) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 8);
  out.fx.push({ key: `odong38v3_${k}`, cw: 780, ch: 660, draw: (p) => {
    const rot = k / 8 * Math.PI * 2;
    p.ell(390, 612, 340, 42, "rgba(30,34,52,0.3)", 0);
    // platform melingkar wahana
    p.ell(390, 560, 330, 72, "#8a4a3a", 11);
    p.ell(390, 545, 330, 66, "#c98a5a", 9);
    for (let i = 0; i < 8; i++) { const a = rot + i * Math.PI / 4;
      p.dot(390 + Math.cos(a) * 295, 545 + Math.sin(a) * 52, 13, i % 2 ? "#f2c94c" : "#e2453c"); }
    // tiang tengah + kanopi kerucut bergaris di atas kepala
    p.stroke([[390, 545], [390, 150]], 30, "#6e4f36");
    for (let i = 0; i < 6; i++) {
      const x0 = 70 + i * 107;
      p.poly([[390, 38], [x0, 178], [x0 + 107, 178]], i % 2 ? "#f4f1ea" : "#c2453a", 8);
    }
    p.dot(390, 34, 22, "#e8c45a");
    for (const px of [92, 688]) p.stroke([[px, 178], [px, 545]], 15, "#6e4f36");
    // 3 kuda profil besar berputar (kedalaman: skala + y ikut sin)
    const cols = ["#f2c94c", "#3fae6a", "#3a6a9a"];
    const horses = [0, 1, 2].map((i) => {
      const a = rot + i * Math.PI * 2 / 3;
      return { i, a, hx: 390 + Math.cos(a) * 225, hy: 400 + Math.sin(a) * 62, sc: 0.78 + (Math.sin(a) + 1) * 0.17, front: Math.sin(a) > 0.25 };
    }).sort((m, n) => m.hy - n.hy);
    for (const H of horses) {
      const { hx, hy, sc } = H, c = cols[H.i];
      p.stroke([[hx, hy + 70 * sc], [hx, 548]], 13, "#8a6a44"); // tiang kuda
      // kaki kuda gallop
      for (const [dx, dy] of [[-58, 92], [-30, 100], [38, 100], [64, 88]] as const)
        p.stroke([[hx + dx * 0.55 * sc, hy + 42 * sc], [hx + dx * sc, hy + dy * sc]], 17 * sc, c);
      p.ell(hx, hy, 86 * sc, 44 * sc, c, 10); // badan
      p.poly([[hx + 52 * sc, hy - 28 * sc], [hx + 108 * sc, hy - 96 * sc], [hx + 140 * sc, hy - 78 * sc], [hx + 92 * sc, hy - 8 * sc]], c, 10); // leher+kepala
      p.poly([[hx + 48 * sc, hy - 34 * sc], [hx + 96 * sc, hy - 104 * sc], [hx + 112 * sc, hy - 92 * sc], [hx + 70 * sc, hy - 20 * sc]], "#7a3a52", 7); // surai
      p.dot(hx + 118 * sc, hy - 80 * sc, 7 * sc, "#241726");
      p.poly([[hx - 80 * sc, hy - 18 * sc], [hx - 128 * sc, hy + 42 * sc], [hx - 92 * sc, hy + 48 * sc], [hx - 62 * sc, hy + 8 * sc]], "#7a3a52", 8); // ekor
      p.poly([[hx - 34 * sc, hy - 46 * sc], [hx + 34 * sc, hy - 46 * sc], [hx + 28 * sc, hy - 14 * sc], [hx - 28 * sc, hy - 14 * sc]], "#c2453a", 8); // pelana
      if (H.front) { // anak menunggang kuda depan: duduk di pelana, tangan di tiang
        p.stroke([[hx - 6 * sc, hy - 52 * sc], [hx + 26 * sc, hy - 6 * sc]], 30 * sc, "#37404d"); // kaki anak
        p.poly([[hx - 34 * sc, hy - 52 * sc], [hx - 18 * sc, hy - 128 * sc], [hx + 30 * sc, hy - 122 * sc], [hx + 24 * sc, hy - 50 * sc]], "#e2453c", 9); // badan anak
        p.stroke([[hx + 14 * sc, hy - 108 * sc], [hx + 2 * sc, hy - 58 * sc]], 24 * sc, "#c93a32"); // lengan ke tiang
        p.ell(hx + 4 * sc, hy - 158 * sc, 36 * sc, 39 * sc, "#c99067", 9); // kepala
        p.poly([[hx - 32 * sc, hy - 172 * sc], [hx + 40 * sc, hy - 172 * sc], [hx + 34 * sc, hy - 196 * sc], [hx - 26 * sc, hy - 196 * sc]], "#26262e", 8); // peci
        p.dot(hx + 18 * sc, hy - 156 * sc, 5 * sc, "#241726");
      }
    }
  }, x, y, z, w: s, h: s * 0.85 });
};
/** amplop donasi besar berpindah tangan */
const amplopFx = (out: Stage, x: number, y: number, z: number, s = 0.85) => {
  out.fx.push({ key: "amplop38", cw: 420, ch: 300, draw: (p) => {
    p.poly([[36, 62], [384, 62], [384, 252], [36, 252]], "#f2ead8", 11);
    p.poly([[36, 62], [210, 178], [384, 62]], "#e2d4ae", 9);
    p.ell(210, 178, 30, 30, "#c2453a", 8);
  }, x, y, z, w: s, h: s * 0.71 });
};
/** ijazah/sertifikat digulung pita */
const ijazahFx = (out: Stage, x: number, y: number, z: number, s = 0.8) => {
  out.fx.push({ key: "ijazah38", cw: 420, ch: 320, draw: (p) => {
    p.poly([[52, 52], [368, 52], [368, 268], [52, 268]], "#f7f0da", 11);
    p.poly([[52, 52], [368, 52], [368, 92], [52, 92]], "#2e6a4a", 0);
    for (let r = 0; r < 4; r++) p.stroke([[92, 132 + r * 34], [328 - (r % 2) * 56, 132 + r * 34]], 10, "#8a8272");
    p.ell(308, 228, 34, 34, "#e8c45a", 8);
    p.poly([[292, 252], [308, 306], [324, 252]], "#c2453a", 7);
  }, x, y, z, w: s, h: s * 0.76 });
};
/** busa sabun + cipratan air cuci mobil (fisik) */
const busaFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 1.5) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `busa38_${k}`, cw: 560, ch: 360, draw: (p) => {
    for (let i = 0; i < 30; i++) {
      const px = 150 + (i * 61 + k * 23) % 260, py = 90 + (i * 47) % 170;
      p.ell(px, py, 22 + (i % 4) * 9, 17 + (i % 3) * 7, "rgba(248,252,252,0.92)", 4);
    }
    for (let i = 0; i < 12; i++) {
      const px = 70 + (i * 97 + k * 41) % 430, py = 260 + (i % 3) * 26;
      p.dot(px, py, 8, "rgba(168,220,236,0.9)");
    }
  }, x, y, z, w: s, h: s * 0.64, soft: true });
};
/** bata diangkat pekerja (nempel di atas tangan jangkau) */
const bataFx = (out: Stage, x: number, y: number, z: number, s = 0.62) => {
  out.fx.push({ key: "bata38", cw: 340, ch: 220, draw: (p) => {
    p.poly([[36, 58], [304, 58], [304, 168], [36, 168]], "#b06248", 11);
    p.stroke([[36, 113], [304, 113]], 8, "rgba(90,50,36,0.8)");
    p.stroke([[170, 58], [170, 113]], 8, "rgba(90,50,36,0.8)");
    p.stroke([[104, 113], [104, 168]], 8, "rgba(90,50,36,0.8)");
    p.stroke([[236, 113], [236, 168]], 8, "rgba(90,50,36,0.8)");
  }, x, y, z, w: s, h: s * 0.65 });
};
/** air mata jatuh (fisik, bukan sparkle) */
const airMataFx = (out: Stage, x: number, y: number, z: number, ph: number) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 5);
  out.fx.push({ key: `airmata38v3_${k}`, cw: 240, ch: 360, draw: (p) => {
    for (const sx of [78, 162]) {
      p.stroke([[sx, 30], [sx - 4, 150]], 9, "rgba(120,190,232,0.75)"); // aliran di pipi
      for (let i = 0; i < 3; i++) {
        const py = 60 + ((i * 83 + k * 55) % 240);
        p.poly([[sx, py], [sx - 11, py + 30], [sx + 11, py + 30]], "rgba(140,200,232,0.95)", 4);
        p.ell(sx, py + 34, 12, 10, "rgba(140,200,232,0.95)", 4);
      }
    }
  }, x, y, z, w: 0.34, h: 0.51, soft: true });
};
/** kunci rumah berpindah tangan */
const kunciFx = (out: Stage, x: number, y: number, z: number, s = 0.55) => {
  out.fx.push({ key: "kunci38", cw: 320, ch: 200, draw: (p) => {
    p.arc(92, 100, 56, 56, 0, 360, 17, "#c9a83a");
    p.stroke([[142, 100], [282, 100]], 19, "#c9a83a");
    p.stroke([[238, 100], [238, 148]], 17, "#c9a83a");
    p.stroke([[282, 100], [282, 160]], 17, "#c9a83a");
  }, x, y, z, w: s, h: s * 0.62 });
};
/** buku terbuka di rehal depan anak duduk */
const bukuLesehanFx = (out: Stage, x: number, y: number, z: number, s = 0.6) => {
  out.fx.push({ key: "bukuLesehan38", cw: 380, ch: 300, draw: (p) => {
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

/** meja/lapak kecil tempat toples & tumpukan buku (prop tidak melayang) */
const mejaFx = (out: Stage, x: number, y: number, z: number, s = 1.1) => {
  out.fx.push({ key: "meja38", cw: 520, ch: 300, draw: (p) => {
    p.poly([[30, 60], [490, 60], [460, 105], [60, 105]], "#a8845a", 10);
    for (const px of [80, 420]) p.poly([[px, 105], [px + 34, 105], [px + 26, 285], [px + 4, 285]], "#6e4f36", 8);
    p.poly([[70, 210], [450, 210], [450, 240], [70, 240]], "#7a5c3e", 7);
  }, x, y, z, w: s, h: s * 0.58 });
};
/** selimut menutup kaki keluarga tidur + bantal di kepala */
const selimutFx = (out: Stage, x: number, y: number, z: number, s = 1.9) => {
  out.fx.push({ key: "selimut38", cw: 760, ch: 300, draw: (p) => {
    p.poly([[30, 90], [730, 70], [750, 270], [20, 285]], "#c25a7a", 11);
    for (let i = 0; i < 5; i++) p.poly([[30, 110 + i * 36], [735, 92 + i * 36], [738, 118 + i * 36], [28, 136 + i * 36]], i % 2 ? "#d47a96" : "#a84a68", 0);
    p.poly([[30, 90], [730, 70], [733, 105], [32, 125]], "#e8a8bc", 8);
  }, x, y, z, w: s, h: s * 0.4 });
};
const bantalFx = (out: Stage, x: number, y: number, z: number, s = 0.62) => {
  out.fx.push({ key: "bantal38", cw: 380, ch: 240, draw: (p) => {
    p.poly([[40, 50], [340, 40], [355, 190], [30, 200]], "#f4f1ea", 10);
    p.poly([[70, 75], [315, 68], [325, 165], [62, 172]], "#e2d8c2", 0);
  }, x, y, z, w: s, h: s * 0.63 });
};
/** daun pintu kayu: ajar (celah cahaya) atau tertutup rapat */
const pintuFx = (out: Stage, x: number, y: number, z: number, ajar: number, s = 1.0) => {
  const k = Math.round(Math.max(0, Math.min(1, ajar)) * 6);
  out.fx.push({ key: `pintu38v3_${k}`, cw: 420, ch: 760, draw: (p) => {
    const f = k / 6; // 0 tertutup .. 1 terbuka lebar
    p.poly([[46, 18], [374, 18], [374, 742], [46, 742]], "#4e3428", 12); // kusen nempel dinding
    p.poly([[82, 52], [338, 52], [338, 712], [82, 712]], "#2e2118", 0); // ruang gelap di balik pintu
    if (f > 0.05) p.poly([[82 + (1 - f) * 200, 52], [338, 52], [338, 712], [82 + (1 - f) * 200, 712]], "rgba(255,233,184,0.85)", 0); // cahaya kelas dari celah
    const leafW = 256 * (1 - f * 0.78), skew = f * 46;
    p.poly([[82, 52], [82 + leafW, 52 + skew], [82 + leafW, 712 - skew], [82, 712]], "#7a5638", 10); // daun berengsel kiri
    for (const fx of [0.3, 0.55, 0.8]) {
      const px = 82 + leafW * fx;
      p.stroke([[px, 66 + skew * fx], [px, 698 - skew * fx]], 8, "rgba(70,45,28,0.65)");
    }
    p.poly([[100, 110], [82 + leafW - 22, 110 + skew * 0.8], [82 + leafW - 22, 320], [100, 320]], "rgba(0,0,0,0.14)", 7);
    p.poly([[100, 400], [82 + leafW - 22, 400], [82 + leafW - 22, 640 - skew * 0.8], [100, 640]], "rgba(0,0,0,0.14)", 7);
    p.ell(82 + leafW - 34, 392, 20, 20, "#e8c45a", 8); // gagang di tepi daun
  }, x, y, z, w: s, h: s * 1.81 });
};
/** kasur hampar malam (flat di lantai) + dua bantal */
const kasurFx = (out: Stage, x: number, z: number) => {
  out.fx.push({ key: "kasur38", cw: 640, ch: 460, draw: (p) => {
    p.poly([[30, 30], [610, 30], [610, 430], [30, 430]], "#5a8fc2", 12);
    for (let i = 0; i < 6; i++) p.poly([[30, 30 + i * 68], [610, 30 + i * 68], [610, 62 + i * 68], [30, 62 + i * 68]], i % 2 ? "#7aa8d4" : "#4a7ab0", 0);
    p.poly([[70, 52], [270, 52], [270, 132], [70, 132]], "#f4f1ea", 9);
    p.poly([[370, 52], [570, 52], [570, 132], [370, 132]], "#e8c45a", 9);
    p.poly([[30, 300], [610, 300], [610, 430], [30, 430]], "rgba(194,90,122,0.55)", 0); // selimut kaki
  }, x, y: 0.07, z, w: 2.3, h: 1.65, flat: true, rot: 0 });
};


/** kereta api profil: lokomotif + gerbong, roda di rel, bergerak melintasi frame */
const keretaFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 3.4) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 8);
  out.fx.push({ key: `kereta40_${k}`, cw: 1100, ch: 380, draw: (p) => {
    // gerbong belakang
    for (const gx of [30, 330]) {
      p.poly([[gx, 90], [gx + 280, 90], [gx + 280, 270], [gx, 270]], "#c8ccd2", 9);
      p.poly([[gx, 90], [gx + 280, 90], [gx + 280, 140], [gx, 140]], "#2f5aa8", 0);
      for (let i = 0; i < 4; i++) p.poly([[gx + 24 + i * 66, 158], [gx + 72 + i * 66, 158], [gx + 72 + i * 66, 222], [gx + 24 + i * 66, 222]], "#5d7d94", 6);
      p.poly([[gx, 238], [gx + 280, 238], [gx + 280, 270], [gx, 270]], "#e8843a", 0);
    }
    // lokomotif depan kanan
    p.poly([[630, 70], [1010, 70], [1060, 150], [1060, 270], [630, 270]], "#e8e4da", 9);
    p.poly([[630, 70], [1010, 70], [1040, 130], [630, 130]], "#c2453a", 0);
    p.poly([[880, 145], [1000, 145], [1022, 205], [880, 205]], "#37404d", 7);
    p.poly([[660, 150], [800, 150], [800, 220], [660, 220]], "#5d7d94", 6);
    p.poly([[630, 238], [1060, 238], [1060, 270], [630, 270]], "#37404d", 0);
    p.ell(1042, 228, 17, 17, "#ffe9b8", 6);
    // roda + bogie menyentuh rel bawah kartu
    for (const wx of [110, 240, 410, 540, 720, 860, 980]) {
      p.ell(wx, 308, 34, 34, "#26262e", 7);
      p.ell(wx, 308, 13, 13, "#9aa0a8", 4);
      const ra = k / 8 * Math.PI * 2; p.stroke([[wx - Math.cos(ra) * 27, 308 - Math.sin(ra) * 27], [wx + Math.cos(ra) * 27, 308 + Math.sin(ra) * 27]], 7, "#4a4a52"); p.stroke([[wx - Math.cos(ra + 1.57) * 27, 308 - Math.sin(ra + 1.57) * 27], [wx + Math.cos(ra + 1.57) * 27, 308 + Math.sin(ra + 1.57) * 27]], 6, "#4a4a52");
    }
    p.stroke([[40, 344], [1060, 344]], 8, "#6e7680");
  }, x, y, z, w: s, h: s * 0.345 });
};
/** angkot profil kuning */
const angkotFx = (out: Stage, x: number, y: number, z: number, s = 2.0, rot = 0) => {
  out.fx.push({ key: "angkot40", cw: 760, ch: 420, draw: (p) => {
    p.poly([[60, 110], [560, 110], [700, 210], [700, 330], [60, 330]], "#f2c94c", 10);
    p.poly([[60, 110], [560, 110], [620, 170], [60, 170]], "#e8a83a", 0);
    for (let i = 0; i < 3; i++) p.poly([[92 + i * 140, 188], [205 + i * 140, 188], [205 + i * 140, 262], [92 + i * 140, 262]], "#5d7d94", 7);
    p.poly([[540, 188], [640, 188], [682, 262], [540, 262]], "#5d7d94", 7);
    p.poly([[60, 292], [700, 292], [700, 330], [60, 330]], "#c2453a", 0);
    for (const wx of [170, 570]) { p.ell(wx, 345, 52, 52, "#26262e", 8); p.ell(wx, 345, 20, 20, "#b8bcc2", 5); }
    p.ell(688, 282, 16, 13, "#ffe9b8", 6);
  }, x, y, z, w: s, h: s * 0.55, rot });
};
/** mobil profil */
const mobilFx = (out: Stage, x: number, y: number, z: number, s = 2.1) => {
  out.fx.push({ key: "mobil40", cw: 820, ch: 360, draw: (p) => {
    p.poly([[40, 220], [120, 130], [300, 95], [560, 95], [700, 150], [780, 220], [780, 300], [40, 300]], "#3a6a9a", 10);
    p.poly([[190, 140], [320, 112], [430, 112], [430, 185], [190, 185]], "#cfe8f2", 7);
    p.poly([[452, 112], [545, 112], [640, 160], [452, 185]], "#cfe8f2", 7);
    for (const wx of [190, 620]) { p.ell(wx, 305, 54, 54, "#26262e", 8); p.ell(wx, 305, 21, 21, "#b8bcc2", 5); }
    p.ell(766, 240, 17, 13, "#ffe9b8", 6);
    p.stroke([[440, 200], [440, 290]], 7, "rgba(30,50,70,0.6)");
  }, x, y, z, w: s, h: s * 0.44 });
};
/** sertifikat penghargaan (simbol bintang medali kecil di kertas, bukan sparkle melayang) */
const sertifikatFx = (out: Stage, x: number, y: number, z: number, s = 0.85) => {
  out.fx.push({ key: "sertifikat40", cw: 520, ch: 380, draw: (p) => {
    p.poly([[30, 30], [490, 30], [490, 350], [30, 350]], "#f7f1de", 10);
    p.poly([[58, 58], [462, 58], [462, 322], [58, 322]], "#efe3c2", 5);
    for (let i = 0; i < 3; i++) p.stroke([[110, 120 + i * 42], [410, 120 + i * 42]], 13, "#b8a888");
    p.ell(260, 272, 34, 34, "#e8c45a", 7);
    p.poly([[238, 296], [260, 344], [282, 296]], "#c2453a", 6);
  }, x, y, z, w: s, h: s * 0.73 });
};
/** potongan rambut jatuh dari gunting ke lantai */
const rambutFx = (out: Stage, x: number, y: number, z: number, ph: number) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 10);
  out.fx.push({ key: `rambut40_${k}`, cw: 220, ch: 300, draw: (p) => {
    const f = k / 10;
    for (let i = 0; i < 9; i++) {
      const dx = (i - 4) * 20, dy = ((f + i * 0.13) % 1) * 240;
      p.stroke([[110 + dx, 20 + dy], [118 + dx, 44 + dy]], 7, "#3a2a20");
    }
  }, x, y, z, w: 0.4, h: 0.55 });
};
/** tas alat cukur dibawa */
const tasFx = (out: Stage, x: number, y: number, z: number, s = 0.62) => {
  out.fx.push({ key: "tas40", cw: 380, ch: 300, draw: (p) => {
    p.poly([[50, 90], [330, 90], [350, 270], [30, 270]], "#37404d", 10);
    p.poly([[50, 90], [330, 90], [338, 150], [42, 150]], "#2e7a8a", 0);
    p.arc(190, 92, 62, 46, 180, 360, 13, "#241a14");
    p.ell(190, 205, 30, 30, "#e8c45a", 7);
  }, x, y, z, w: s, h: s * 0.79 });
};


/** tumpukan potongan rambut di lantai, tumbuh sesuai k (hasil cukur terbawa) */
const pileRambutFx = (out: Stage, x: number, y: number, z: number, k: number) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 8);
  out.fx.push({ key: `pileRambut40_${kk}`, cw: 360, ch: 200, draw: (p) => {
    const w = 30 + kk * 22, h = 12 + kk * 10;
    p.ell(180, 168, w, h, "#3a2a20", 6);
    p.ell(150, 158 - kk * 4, w * 0.62, h * 0.72, "#4a3628", 0);
    for (let i = 0; i < kk * 3; i++) p.stroke([[180 - w + (i * 47) % Math.max(30, w * 2), 150 - (i % 4) * 9], [196 - w + (i * 47) % Math.max(30, w * 2), 138 - (i % 4) * 9]], 6, "#241a14");
  }, x, y, z, w: 0.55, h: 0.3 });
};
/** bendera merah penahan di tangan (tiang nempel genggaman kanan tokoh di x) */
const benderaFx = (out: Stage, x: number, y: number, z: number, angkat: number) => {
  const k = Math.round(Math.max(0, Math.min(1, angkat)) * 6);
  out.fx.push({ key: `bendera40_${k}`, cw: 320, ch: 520, draw: (p) => {
    const f = k / 6, topY = 470 - f * 330;
    p.stroke([[70, 505], [70, topY]], 15, "#6e4f36");
    p.poly([[70, topY], [292, topY + 34 + (1-f)*60], [70, topY + 118]], "#c2453a", 9);
    p.poly([[70, topY], [200, topY + 22 + (1-f)*40], [70, topY + 70]], "#e05a4a", 0);
  }, x, y, z, w: 0.78, h: 1.26 });
};
/** lembar uang kertas */
const uangFx = (out: Stage, x: number, y: number, z: number, s = 0.44) => {
  out.fx.push({ key: "uang40", cw: 380, ch: 220, draw: (p) => {
    p.poly([[24, 44], [356, 44], [356, 180], [24, 180]], "#7ab08a", 9);
    p.poly([[48, 64], [332, 64], [332, 160], [48, 160]], "#a8d0b2", 5);
    p.ell(190, 112, 42, 34, "#e8e4c8", 6);
  }, x, y, z, w: s, h: s * 0.58 });
};
/** speaker sirene corong + rotary berputar (k fase putar, nyala) */
const speakerFx = (out: Stage, x: number, y: number, z: number, ph: number, nyala: boolean, s = 0.8) => {
  const k = nyala ? Math.round(((ph % 1) + 1) % 1 * 8) : 0;
  out.fx.push({ key: `speaker40_${nyala ? k : "off"}`, cw: 460, ch: 420, draw: (p) => {
    for (const dx of [-105, 105]) {
      p.poly([[230 + dx - 88, 70], [230 + dx + 88, 70], [230 + dx + 34, 215], [230 + dx - 34, 215]], "#d8d4c8", 10);
      p.ell(230 + dx, 72, 88, 30, "#8a8f96", 8);
      p.ell(230 + dx, 72, 44, 16, "#454b54", 5);
    }
    p.poly([[120, 215], [340, 215], [340, 258], [120, 258]], "#37404d", 8);
    // rotary: kubah oranye + sorot berputar
    if (nyala) { const a = k / 8 * Math.PI * 2;
      p.poly([[230, 330], [230 + Math.cos(a) * 205, 330 + Math.sin(a) * 52 - 26], [230 + Math.cos(a) * 205, 330 + Math.sin(a) * 52 + 26]], "rgba(255,190,80,0.55)", 0); }
    p.ell(230, 322, 58, 52, nyala ? "#ffb03c" : "#c98a4a", 9);
    p.poly([[172, 368], [288, 368], [288, 398], [172, 398]], "#26262e", 7);
  }, x, y, z, w: s, h: s * 0.91 });
};
/** tiang speaker terpasang: tinggi naik sesuai k, kabel menjuntai */
const tiangSpeakerFx = (out: Stage, x: number, y: number, z: number, k: number, ph: number) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 8);
  out.fx.push({ key: `tiangSpk40_${kk}`, cw: 300, ch: 760, draw: (p) => {
    const top = 730 - (kk / 8) * 560;
    p.stroke([[150, 740], [150, top]], 34, "#4a4a52");
    p.stroke([[150, top + 60], [238, 740]], 9, "#26262e"); // kabel turun ke tanah
    p.poly([[96, 716], [204, 716], [220, 748], [80, 748]], "#6e7680", 7);
  }, x, y, z, w: 0.58, h: 1.46 });
  if (k > 0.55) speakerFx(out, x, y + 0.62 + k * 0.55, z + 0.06, ph, k > 0.9, 1.05);
};
/** gelombang bunyi sirene/kereta fisik dari speaker */
const bunyiFx = (out: Stage, x: number, y: number, z: number, ph: number) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `bunyi40_${k}`, cw: 420, ch: 300, draw: (p) => {
    for (let i = 0; i < 3; i++) { const r = 42 + ((i + k / 6) % 3) * 52;
      p.arc(60, 150, r, r * 0.72, -52, 52, 11, "rgba(90,140,190,0.75)"); }
  }, x, y, z, w: 0.85, h: 0.61, soft: true });
};

/** kereta melintas linear: selalu sebagian terlihat, loco masuk dari kiri */
const keretaLewat = (out: Stage, u: number, t: number, u0 = 0.02, u1 = 0.99) => {
  const k = Math.max(0, Math.min(1, (u - u0) / (u1 - u0)));
  keretaFx(out, -3.3 + k * 6.6, 0.84, 2.05, t * 2.6, 4.5);
};
/** staging per beat Ep.40. Aksi mulai pada kata kunci (fraksi u).
 * Prop nempel tangan (gunting di toon), kereta/angkot/mobil fx bergerak
 * kena jalurnya, nol sparkle. */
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
    ({ mode: "stroll", phase: (t * 2.1 + ph) % 1, expr, prop, facing, look: facing, tilt: facing * 5, blink: lidAt(t, i) });
  const sit = (expr: FrontOpts["expr"], prop: FrontOpts["prop"], i: number, facing: -1 | 0 | 1 = 1): FrontOpts =>
    ({ mode: "sit", expr, prop, facing, look: facing, tilt: facing * 2, headTilt: 8, blink: lidAt(t, i) });
  // cukur NYATA: tukang mengorbit kursi pelanggan (x+z berubah), gunting buka-tutup cepat
  const cukurAt = (cx: number, cz: number, k: number, sc = 1.12) => {
    const ox = -0.88 + k * 0.62, oz = cz + 0.38 - Math.sin(k * Math.PI) * 0.18;
    siswanto(out, cam, cx + ox, oz, stand("grin", ["gunting", t * 2.6], 510, 1, 6, 8), sc);
    rambutFx(out, cx + 0.05, 1.42, cz + 0.42, t * 1.3);
    pileRambutFx(out, cx + 0.12, 0.22, cz + 0.62, 0.15 + k * 0.8);
  };

  if (id === 1) {
    const dengar = ramp(u, 0.5, 0.1), lari = ramp(u, 0.58, 0.3);
    pelanggan(out, cam, 0.58, 4.15, sit(lari > 0.15 ? "shock" : "grin", "pegang", 511, -1), 1.06, true, 0.45);
    mejaFx(out, -0.62, 0.4, 4.75, 0.72);
    if (lari < 0.04) cukurAt(0.58, 4.15, ramp(u, 0, 0.55) * (1 - dengar * 0.2));
    else siswanto(out, cam, -0.05 + lari * 0.85, 4.5 + lari * 0.75, stroll("shock", "pegang", 510, 1), 1.14);
    if (dengar > 0.3 && lari < 0.9) bunyiFx(out, 0.55, 1.75, 4.3, t * 1.4);
  } else if (id === 2) {
    const masuk = ramp(u, 0.05, 0.35), kerja = ramp(u, 0.42, 0.55);
    pelanggan(out, cam, 0.45, 4.1, sit("grin", "pegang", 511, -1), 1.08, true, 0.45);
    if (kerja < 0.04) siswanto(out, cam, -0.85 + masuk * 0.45, 4.55 - masuk * 0.2, stroll("laugh", ["gunting", 0.2], 510, 1), 1.18);
    else cukurAt(0.45, 4.1, kerja, 1.18);
  } else if (id === 3) {
    const jalan = ramp(u, 0.06, 0.88);
    siswanto(out, cam, -0.85 + jalan * 1.55, 4.9 - jalan * 0.5, stroll("grin", "pegang", 510, 1), 1.08);
    tetangga(out, cam, 0, 0.85 - jalan * 1.5, 5.15, stroll("neutral", "pegang", 520, -1, 0.4), 0.98, true);
    keretaFx(out, -4.6 + jalan * 5.2, 0.8, 1.9, t * 2.2, 3.6);
  } else if (id === 4) {
    const lewat = ramp(u, 0.04, 0.92);
    tetangga(out, cam, 1, -0.9 + lewat * 1.8, 4.75, stroll("grin", "pegang", 521, 1), 1.02);
    anak(out, cam, 2, -0.9 + Math.max(0, lewat - 0.18) * 1.9, 5.2, stroll("laugh", "pegang", 532, 1, 0.4), 0.94);
    motorRiderFx(out, 1.05 - lewat * 2.1, 0.6, 5.5, t * 2.0, 1.5);
  } else if (id === 5) {
    const dengar = ramp(u, 0.5, 0.12), kePintu = ramp(u, 0.64, 0.34);
    pelanggan(out, cam, 0.45, 4.1, sit(kePintu > 0.2 ? "shock" : "grin", "pegang", 511, -1), 1.08, true, 0.45);
    if (kePintu < 0.04) cukurAt(0.45, 4.1, ramp(u, 0, 0.52), 1.18);
    else siswanto(out, cam, 0.05 + kePintu * 0.8, 4.45 + kePintu * 0.6, stroll("shock", "pegang", 510, 1), 1.16);
    if (dengar > 0.3) bunyiFx(out, 0.6, 1.8, 4.25, t * 1.4);
  } else if (id === 6) {
    const maju = ramp(u, 0.1, 0.4), rem = ramp(u, 0.35, 0.5);
    const ax = 1.15 - (rem * rem * (3 - 2 * rem)) * 0.75;
    angkotFx(out, ax, 0.58, 4.0, 1.5);
    if (maju < 0.96) siswanto(out, cam, -0.8 + maju * 0.55, 4.75, stroll("nervous", "pegang", 510, 1), 1.13);
    else { siswanto(out, cam, -0.25, 4.75, stand("stern", "tahanstop", 510, 1, 0, -4), 1.14); benderaFx(out, -0.02, 0.95, 5.0, ramp(u, 0.5, 0.3)); }
    keretaLewat(out, u, t, 0.45, 0.99);
  } else if (id === 7) {
    const masuk = ramp(u, 0.05, 0.45), tabrak = ramp(u, 0.56, 0.22), lari = ramp(u, 0.6, 0.38);
    angkotFx(out, 0.95 - masuk * 0.75 + tabrak * 0.5, 0.6 + tabrak * 0.14, 4.9, 1.55, -tabrak * 0.2);
    keretaFx(out, -6.4 + Math.max(0, Math.min(1, (u - 0.18) / 0.7)) * 7.4, 0.9, 2.3, t * 2.8, 4.9);
    if (lari < 0.04) siswanto(out, cam, -0.85, 4.8, stand("nervous", "pegang", 510, 1, 3, -5), 1.1);
    else siswanto(out, cam, -0.85 + lari * 0.45, 4.8 + lari * 0.25, stroll("shock", "pegang", 510, 1), 1.12);
    tetangga(out, cam, 0, 0.42 + tabrak * 0.22, 5.0, tabrak > 0.3 ? stand("shock", "kepala", 520, -1, -4) : stand("neutral", "pegang", 520, -1, -2), 0.98, true);
  } else if (id === 8) {
    const stop = ramp(u, 0.4, 0.12), lari = ramp(u, 0.52, 0.36);
    pelanggan(out, cam, 0.45, 4.1, sit(lari > 0.15 ? "shock" : "grin", "pegang", 511, -1), 1.06, true, 0.45);
    mejaFx(out, -0.62, 0.4, 4.75, 0.72);
    if (lari < 0.04) cukurAt(0.45, 4.1, ramp(u, 0, 0.45) * (1 - stop * 0.15));
    else siswanto(out, cam, -0.02 + lari * 0.88, 4.5 + lari * 0.75, stroll("stern", "pegang", 510, 1), 1.14);
  } else if (id === 9) {
    const masuk = ramp(u, 0.04, 0.36), jalanLagi = ramp(u, 0.84, 0.16);
    const mx = -1.15 + ramp(u, 0.15, 0.35) * 0.72 + jalanLagi * 1.7;
    motorRiderFx(out, mx, 0.58, 5.15, jalanLagi > 0.02 || u < 0.5 ? t * 2.0 : 0, 1.4);
    if (masuk < 0.96) siswanto(out, cam, -0.9 + masuk * 0.72, 4.7, stroll("stern", "pegang", 510, 1), 1.13);
    else { siswanto(out, cam, -0.18, 4.7, stand("stern", jalanLagi > 0.4 ? "pegang" : "tahanstop", 510, 1, 0, -3), 1.14); benderaFx(out, 0.05, 0.95, 4.95, 1 - jalanLagi); }
    keretaLewat(out, u, t, 0.38, 0.86);
  } else if (id === 10) {
    const datang = ramp(u, 0.05, 0.4), jalanLagi = ramp(u, 0.82, 0.18);
    const ease = datang * datang * (3 - 2 * datang);
    motorRiderFx(out, -1.45 + ease * 0.8 + jalanLagi * 1.9, 0.56, 5.45, u < 0.45 || jalanLagi > 0.02 ? t * 2.0 : 0, 1.3);
    mobilFx(out, 1.35 - ease * 0.8 - jalanLagi * 1.9, 0.45, 3.8, 1.7);
    tetangga(out, cam, 1, -0.85 + ease * 0.35 + jalanLagi * 0.9, 4.35, jalanLagi > 0.05 || u < 0.4 ? stroll("neutral", "pegang", 521, 1) : stand("neutral", "pegang", 521, 1, 2, 4), 0.94);
    siswanto(out, cam, 0, 4.85, stand("stern", jalanLagi > 0.4 ? "pegang" : "tahanstop", 510, 1, 0, -3), 1.15);
    benderaFx(out, 0.24, 0.98, 5.1, 1 - jalanLagi);
    keretaLewat(out, u, t, 0.42, 0.84);
  } else if (id === 11) {
    const mundur = ramp(u, 0.3, 0.35), ambil = ramp(u, 0.68, 0.3);
    tetangga(out, cam, 0, 0.56 - ambil * 0.10, 5.35, stand("shock", "tunjuk", 520, -1, -3, -4), 1.12, true);
    tetangga(out, cam, 2, 0.28, 4.85, stroll("neutral", "pegang", 522, -1), 0.92, true);
    if (ambil < 0.04) siswanto(out, cam, -0.15 - mundur * 0.35, 4.4, stand("grin", "pegang", 510, 1, 2, -mundur * 9), 1.13);
    else siswanto(out, cam, -0.5 + ambil * 0.42, 4.55 + ambil * 0.3, stroll("stern", "pegang", 510, 1), 1.13);
    if (ambil > 0.8) benderaFx(out, 0.16, 0.95, 5.1, ramp(u, 0.9, 0.1));
  } else if (id === 12) {
    const patroli = ramp(u, 0.05, 0.55), seberang = ramp(u, 0.82, 0.18);
    const sx = -0.65 + patroli * 1.15;
    if (patroli < 0.97) siswanto(out, cam, sx, 4.8, stroll("stern", "pegang", 510, 1), 1.13);
    else siswanto(out, cam, 0.5, 4.8, stand("stern", seberang > 0.4 ? "pegang" : "tahanstop", 510, -1, 0, -3), 1.14, true);
    benderaFx(out, sx + 0.24, 0.95, 5.05, ramp(u, 0.55, 0.25) * (1 - seberang));
    tetangga(out, cam, 1, -0.58 + seberang * 1.15, 5.15, seberang > 0.03 ? stroll("grin", "pegang", 521, 1) : stand("grin", "pegang", 521, 1, 2, 4), 0.95);
    anak(out, cam, 0, -0.60 + seberang * 1.15, 5.45, seberang > 0.03 ? stroll("grin", "pegang", 530, 1, 0.4) : stand("grin", "pegang", 530, 1, 2, 4), 0.92);
    keretaLewat(out, u, t, 0.5, 0.84);
  } else if (id === 13) {
    const isi = ramp(u, 0.1, 0.85);
    mejaFx(out, 0.3, 0.42, 4.55, 1.3);
    toplesFx(out, 0.38, 0.98, 4.6, 0.12 + isi * 0.85, 0.62);
    siswanto(out, cam, -0.62 + isi * 0.22, 4.2, stand("grin", "ulur", 510, 1, 5, 9), 1.16);
    const kp = (isi * 3) % 1;
    if (isi < 0.98) uangFx(out, -0.34 + kp * 0.58, 0.94 + Math.sin(kp * Math.PI) * 0.10, 4.8, 0.5);
    uangFx(out, -0.5, 0.78, 4.8, 0.48); uangFx(out, -0.42, 0.87, 4.82, 0.48);
  } else if (id === 14) {
    const serah = ramp(u, 0.18, 0.4), turun = ramp(u, 0.58, 0.38);
    siswanto(out, cam, -0.58, 4.2, stand("grin", serah > 0.9 ? "tunjuk" : "ulur", 510, 1, 3, -4), 1.13);
    tetangga(out, cam, 0, 0.66, 4.95, stand("grin", turun > 0.05 && turun < 0.95 ? "ulur" : "pegang", 520, -1, -3), 1.1, true);
    mejaFx(out, 0.05, 0.4, 4.65, 1.0);
    if (serah < 0.92) uangFx(out, -0.32 + serah * 0.62, 1.05, 4.75, 0.52);
    speakerFx(out, 0.3, 1.4 - turun * 0.55, 4.65, t, false, 0.8);
  } else if (id === 15) {
    const angkat = ramp(u, 0.15, 0.65), nyala = ramp(u, 0.82, 0.18);
    tiangSpeakerFx(out, -0.58, 0.15, 4.5, angkat, t * 1.6);
    siswanto(out, cam, -0.12 + angkat * 0.15, 4.6, stand("grin", angkat < 0.95 ? "ulur" : "tunjuk", 510, 1, 4, -8), 1.12);
    tetangga(out, cam, 0, 0.66, 4.65, stand("grin", angkat < 0.95 ? "ulur" : "doa", 520, -1, -4, -6), 1.04, true);
    tasFx(out, -0.72, 0.32, 4.95, 0.54);
    if (nyala > 0.2) bunyiFx(out, 0.45, 2.15, 4.6, t * 1.6);
  } else if (id === 16) {
    const keTiang = ramp(u, 0.08, 0.4), seberang = ramp(u, 0.78, 0.22);
    if (keTiang < 0.96) siswanto(out, cam, -0.68 + keTiang * 0.42, 4.7, stroll("grin", "pegang", 510, 1), 1.12);
    else siswanto(out, cam, -0.3, 4.7, stand("stern", seberang > 0.4 ? "pegang" : "tahanstop", 510, 1, 0, -6), 1.13);
    bunyiFx(out, -0.55, 2.2, 4.35, t * 1.6);
    tetangga(out, cam, 1, -0.62 + seberang * 1.3, 5.2, seberang > 0.03 ? stroll("grin", "pegang", 521, 1) : stand("grin", "pegang", 521, 1, 2, 4), 0.96);
    keretaLewat(out, u, t, 0.45, 0.8);
  } else if (id === 17) {
    const kumpul = ramp(u, 0.08, 0.7);
    siswanto(out, cam, 0, 4.75, stand("laugh", "doa", 510, 1, 2, -3), 1.14);
    tetangga(out, cam, 0, -1.0 + kumpul * 0.42, 4.95, kumpul < 0.97 ? stroll("laugh", "pegang", 520, 1) : stand("laugh", "doa", 520, 1, 2, 4), 1.0);
    tetangga(out, cam, 1, 1.0 - kumpul * 0.42, 4.95, kumpul < 0.97 ? stroll("laugh", "pegang", 521, -1, 0.3) : stand("laugh", "doa", 521, -1, -2, 4), 1.0, true);
    anak(out, cam, 2, -1.05 + kumpul * 0.45, 5.4, stroll("laugh", "pegang", 532, 1, 0.5), 0.92);
    anak(out, cam, 3, 1.05 - kumpul * 0.45, 5.4, stroll("laugh", "pegang", 533, -1, 0.2), 0.92, true);
    keretaLewat(out, u, t, 0.55, 0.99);
  } else if (id === 18) {
    const ambil = ramp(u, 0.08, 0.45), jalanLagi = ramp(u, 0.84, 0.16);
    if (ambil < 0.96) petugas(out, cam, -0.9 + ambil * 0.75, 4.7, stroll("stern", "pegang", 515, 1), 1.12);
    else petugas(out, cam, -0.15, 4.7, stand("stern", jalanLagi > 0.4 ? "pegang" : "tahanstop", 515, 1, 0, -3), 1.13);
    siswanto(out, cam, 0.25 + ambil * 0.45, 4.95, ambil < 0.96 ? stroll("grin", "pegang", 510, 1, 0.4) : stand("grin", "doa", 510, -1, -2, 3), 1.06, ambil > 0.9);
    motorRiderFx(out, -0.55 + jalanLagi * 1.8, 0.56, 5.3, jalanLagi > 0.02 ? t * 2.0 : 0, 1.25);
    keretaLewat(out, u, t, 0.45, 0.86);
  } else if (id === 19) {
    const jalan = ramp(u, 0.06, 0.88);
    petugas(out, cam, -0.56, 4.45, stand("stern", "tahanstop", 515, 1, 0, -3), 1.07);
    siswanto(out, cam, -0.45 + jalan * 1.15, 4.85, stroll("grin", "pegang", 510, 1), 1.11);
    tasFx(out, -0.45 + jalan * 1.15 + 0.2, 0.52, 5.1, 0.54);
    lansia(out, cam, 0.85 - jalan * 0.18, 4.6, stand("laugh", "doa", 512, -1, -2, 4), 0.98, true);
  } else if (id === 20) {
    const selesai = ramp(u, 0.6, 0.22);
    if (selesai < 0.5) { lansia(out, cam, 0.45, 4.1, sit("grin", "pegang", 512, -1), 1.05, true, 0.45); cukurAt(0.45, 4.1, ramp(u, 0, 0.78), 1.18); }
    else { lansia(out, cam, 0.45, 4.35, stand("laugh", "doa", 512, -1, -2, 4), 1.06, true); siswanto(out, cam, -0.35, 4.4, stand("laugh", "pegang", 510, 1, 2, 4), 1.15); pileRambutFx(out, 0.57, 0.22, 4.72, 0.95); }
  } else if (id === 21) {
    const ganti = ramp(u, 0.45, 0.45);
    siswanto(out, cam, -0.35 + ganti * 0.15, 4.5, stand("grin", ["gunting", t * 2.6], 510, 1, 6, 8), 1.12);
    if (ganti < 0.5) { anak(out, cam, 0, 0.5, 4.15, sit("laugh", "pegang", 530, -1), 1.0, true, 0.3); rambutFx(out, 0.55, 1.32, 4.55, t * 1.3); }
    else anak(out, cam, 0, 0.5 + (ganti - 0.5) * 1.5, 4.7, stroll("laugh", "pegang", 530, 1), 0.98);
    lansia(out, cam, -0.88 + ganti * 1.3, 3.75 + ganti * 0.6, ganti < 0.92 ? stroll("grin", "pegang", 512, 1) : sit("grin", "pegang", 512, -1), 1.0, ganti > 0.9, ganti > 0.92 ? 0.45 : 0);
    difabel(out, cam, 0.85 - ganti * 0.3, 3.7, sit("grin", "pegang", 513, -1), 0.88, true, 0.05);
    odgj(out, cam, -0.5 + ganti * 0.3, 3.55, ganti > 0.05 ? stroll("neutral", "pegang", 514, 1, 0.4) : stand("neutral", "pegang", 514, 1, 2, 6), 0.94);
    pileRambutFx(out, 0.62, 0.22, 4.75, 0.4 + ganti * 0.5);
  } else if (id === 22) {
    const masuk = ramp(u, 0.06, 0.72), letak = ramp(u, 0.8, 0.2);
    siswanto(out, cam, -0.9 + masuk * 1.05, 4.7, letak > 0.5 ? stand("laugh", "doa", 510, 1, 2, 5) : stroll("laugh", "pegang", 510, 1), 1.11);
    tasFx(out, -0.9 + masuk * 1.05 + 0.2, 0.52 - letak * 0.22, 4.95, 0.54);
    anak(out, cam, 1, 0.82 - masuk * 0.18, 5.05, masuk < 0.95 ? stroll("laugh", "pegang", 531, -1, 0.3) : stand("laugh", "doa", 531, -1, -2, 4), 0.9, true);
    anak(out, cam, 3, 0.88 - masuk * 0.2, 5.35, stroll("laugh", "pegang", 533, -1, 0.6), 0.88, true);
    lansia(out, cam, -0.7, 4.3, stand("grin", "pegang", 512, 1, 2, 5), 0.96);
  } else if (id === 23) {
    const datang = ramp(u, 0.04, 0.38), kerja = ramp(u, 0.46, 0.52);
    difabel(out, cam, -0.45, 4.1, sit("laugh", "pegang", 513, 1), 1.04, false, 0.3);
    tasFx(out, 0.62, 0.3, 4.9, 0.54);
    if (kerja < 0.04) siswanto(out, cam, 0.9 - datang * 0.75, 4.65, stroll("grin", "pegang", 510, -1), 1.11, true);
    else { const ox = 0.78 - kerja * 0.42; siswanto(out, cam, -0.45 + ox, 4.3 + Math.sin(kerja * Math.PI) * 0.3, stand("grin", ["gunting", t * 2.6], 510, -1, -6, 8), 1.12, true);
      rambutFx(out, -0.5, 1.4, 4.55, t * 1.3); pileRambutFx(out, -0.35, 0.22, 4.72, 0.15 + kerja * 0.8); }
  } else if (id === 24) {
    const hitung = ramp(u, 0.08, 0.5), beri = ramp(u, 0.62, 0.36);
    mejaFx(out, 0.05, 0.42, 4.55, 1.05);
    siswanto(out, cam, -0.62 + beri * 0.3, 4.25, stand("grin", "ulur", 510, 1, 4, 8), 1.14);
    lansia(out, cam, 0.70, 4.95, stand("laugh", beri > 0.6 ? "doa" : "pegang", 512, -1, -2, 4), 1.06, true);
    const n = Math.floor(hitung * 4);
    for (let i = 0; i <= n; i++) uangFx(out, -0.16 + i * 0.13 + beri * 0.22, 0.84 + i * 0.05, 4.9, 0.5);
    toplesFx(out, -0.42, 0.96, 4.7, 0.85, 0.55);
  } else if (id === 25) {
    const selesai = ramp(u, 0.58, 0.24);
    if (selesai < 0.5) { lansia(out, cam, 0.45, 4.15, sit("laugh", "pegang", 512, -1), 1.05, true, 0.45); cukurAt(0.45, 4.15, ramp(u, 0, 0.75), 1.18); }
    else { lansia(out, cam, 0.42, 4.45, stand("laugh", "ulur", 512, -1, -3, 4), 1.07, true);
      siswanto(out, cam, -0.28, 4.45, stand("laugh", "ulur", 510, 1, 3, 4), 1.15); pileRambutFx(out, 0.57, 0.22, 4.77, 0.95); }
  } else if (id === 26) {
    const selesai = ramp(u, 0.55, 0.4);
    if (selesai < 0.45) { anak(out, cam, 3, 0.45, 4.15, sit("laugh", "pegang", 533, -1), 1.0, true, 0.3); cukurAt(0.45, 4.15, ramp(u, 0, 0.55), 1.14); }
    else { anak(out, cam, 3, 0.45, 4.5, stand("laugh", "doa", 533, -1, -2, 5), 1.0, true);
      siswanto(out, cam, -0.4, 4.45, stand("laugh", "tunjuk", 510, 1, 2, 3), 1.13); pileRambutFx(out, 0.57, 0.22, 4.77, 0.9); }
    lansia(out, cam, 0.72 - selesai * 0.1, 4.95, stand("laugh", "doa", 512, -1, -2, 4), 1.04, true);
  } else if (id === 27) {
    const lewat = ramp(u, 0.04, 0.42), balik = ramp(u, 0.52, 0.42);
    const ox = -0.9 + lewat * 1.05 - balik * 0.55;
    if (balik > 0.92) odgj(out, cam, 0.42, 4.15, sit("grin", "pegang", 514, -1), 1.05, true, 0.45);
    else odgj(out, cam, ox, 4.85 - balik * 0.4, stroll(balik > 0.2 ? "grin" : "neutral", "pegang", 514, balik > 0.2 ? -1 : 1), 1.06, balik > 0.2);
    siswanto(out, cam, 0.74 - balik * 0.2, 5.3, stand("grin", balik > 0.15 ? "ulur" : "pegang", 510, -1, -3, 3), 1.14, true);
    if (balik > 0.92) rambutFx(out, 0.47, 1.45, 4.55, t * 1.3);
  } else if (id === 28) {
    const bawa = ramp(u, 0.06, 0.6);
    lansia(out, cam, 0.45, 4.15, sit("grin", "pegang", 512, -1), 1.03, true, 0.45);
    cukurAt(0.45, 4.15, ramp(u, 0, 0.95), 1.1);
    anak(out, cam, 2, -0.95 + bawa * 0.55, 5.0, stroll("laugh", "pegang", 532, 1), 0.93);
    tasFx(out, -0.95 + bawa * 0.55 + 0.18, 0.48, 5.22, 0.5);
    anak(out, cam, 3, 0.88 - bawa * 0.14, 5.15, bawa < 0.95 ? stroll("laugh", "pegang", 533, -1, 0.4) : stand("laugh", "ulur", 533, -1, -2, 4), 0.93, true);
  } else if (id === 29) {
    const serah = ramp(u, 0.3, 0.45), salaman = ramp(u, 0.78, 0.2);
    pejabat(out, cam, -0.52 + salaman * 0.15, 4.25, stand("grin", serah > 0.85 ? "ulur" : "ulur", 516, 1, 3), 1.1);
    siswanto(out, cam, 0.52 - salaman * 0.16, 4.25, stand("laugh", "ulur", 510, -1, -3, 4), 1.13, true);
    sertifikatFx(out, -0.24 + serah * 0.48, 1.02, 4.7, 0.78);
  } else if (id === 30) {
    const letak = ramp(u, 0.1, 0.35), kerja = ramp(u, 0.5, 0.48);
    mejaFx(out, -0.6, 0.42, 4.7, 0.85);
    sertifikatFx(out, -0.25 - letak * 0.35, 1.05 - letak * 0.32, 4.75, 0.62);
    lansia(out, cam, 0.48, 4.15, sit("laugh", "pegang", 512, -1), 1.03, true, 0.45);
    if (kerja < 0.04) siswanto(out, cam, -0.15 + letak * 0.1, 4.45, stand("laugh", letak < 0.9 ? "ulur" : "pegang", 510, 1, 2, 5), 1.13);
    else cukurAt(0.48, 4.15, kerja, 1.13);
    anak(out, cam, 0, 0.88 - kerja * 0.12, 5.15, stroll("laugh", "pegang", 530, -1, 0.3), 0.9, true);
  } else if (id === 31) {
    const datang = ramp(u, 0.05, 0.4), jalanLagi = ramp(u, 0.82, 0.18);
    const ease = datang * datang * (3 - 2 * datang);
    motorRiderFx(out, -1.15 + ease * 0.68 + jalanLagi * 1.85, 0.56, 5.25, u < 0.45 || jalanLagi > 0.02 ? t * 2.0 : 0, 1.35);
    siswanto(out, cam, 0.15, 4.85, stand("stern", jalanLagi > 0.4 ? "pegang" : "tahanstop", 510, 1, 0, -3), 1.15);
    benderaFx(out, 0.4, 0.98, 5.1, 1 - jalanLagi);
    tetangga(out, cam, 1, -0.72 + jalanLagi * 1.15, 4.45, jalanLagi > 0.03 ? stroll("grin", "pegang", 521, 1) : stand("grin", "pegang", 521, 1, 2, 4), 0.94);
    keretaLewat(out, u, t, 0.42, 0.84);
  } else if (id === 32) {
    const selesai = ramp(u, 0.56, 0.26);
    if (selesai < 0.5) { odgj(out, cam, 0.45, 4.15, sit("laugh", "pegang", 514, -1), 1.06, true, 0.45); cukurAt(0.45, 4.15, ramp(u, 0, 0.72), 1.18); }
    else { odgj(out, cam, 0.42, 4.45, stand("laugh", "ulur", 514, -1, -3, 4), 1.07, true);
      siswanto(out, cam, -0.28, 4.45, stand("laugh", "ulur", 510, 1, 3, 4), 1.15); pileRambutFx(out, 0.57, 0.22, 4.77, 0.95); }
  } else if (id === 33) {
    const seberang = ramp(u, 0.08, 0.7), pulang = ramp(u, 0.55, 0.42);
    tetangga(out, cam, 1, -0.95 + seberang * 1.7, 4.7, stroll("laugh", "pegang", 521, 1), 1.0);
    anak(out, cam, 0, -0.95 + Math.max(0, seberang - 0.15) * 1.75, 5.15, stroll("laugh", "pegang", 530, 1, 0.4), 0.94);
    lansia(out, cam, 0.82 - seberang * 0.3, 4.2, seberang < 0.9 ? stroll("laugh", "pegang", 512, -1, 0.2) : stand("laugh", "doa", 512, -1, -2, 4), 0.98, true);
    if (pulang < 0.96) { siswanto(out, cam, 0.55 - pulang * 0.85, 4.95 - pulang * 0.35, stroll("laugh", "pegang", 510, -1), 1.12, true);
      tasFx(out, 0.55 - pulang * 0.85 - 0.2, 0.52, 5.18 - pulang * 0.35, 0.52); }
    else siswanto(out, cam, -0.3, 4.6, stand("laugh", "doa", 510, 1, 2, -3), 1.14);
  }
  for (const fx of out.fx) {
    if (fx.key.startsWith("blob|") || fx.key.startsWith("kereta40") || fx.key.startsWith("angkot40") || fx.key.startsWith("mobil40") || fx.key.startsWith("motorRider")) continue;
    fx.x = Math.max(-0.80, Math.min(0.80, fx.x * 0.88)); // v4 selaras kompres tokoh
  }
  return out;
};
export { FPS };
