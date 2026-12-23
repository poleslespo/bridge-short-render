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

// ---------------- tokoh Ep.37 Hela Rotan Aboru ----------------
// Warga Negeri Aboru Maluku: peci + baju koko (Salam), kemeja +
// rambut (Sarane), ibu hijab gamis / kebaya rambut, tetua adat
// (stout + sash), pemuda perantau, anak. Tokoh berisi contoh3d
// dipertahankan persis. Zona aman x +-0.97 (CU +-0.6), nol sparkle.
const WARGA: Outfit[] = [
  { jacket: "#2e7a5a", pants: "#4a4238", boots: "#2b2b33", hat: "peci", skin: "#8a5f3f", belt: null },
  { jacket: "#e8e2d2", pants: "#37404d", boots: "#2b2b33", hat: "peci", skin: "#a8744e", belt: null },
  { jacket: "#c2453a", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#1e140e", skin: "#8a5f3f", belt: null },
  { jacket: "#3a6a9a", pants: "#4a4238", boots: "#2b2b33", hat: "hair", hair: "#241a14", skin: "#a8744e", belt: null },
  { jacket: "#e8843a", pants: "#37404d", boots: "#f4f1ea", hat: "cap", cap: "#2e7a5a", skin: "#c99067", belt: null },
  { jacket: "#f2c94c", pants: "#5a4a38", boots: "#4a3426", hat: "hair", hair: "#1e140e", skin: "#8a5f3f", belt: null },
];
const IBU: Outfit[] = [
  { jacket: "#5a8fc2", dress: "#3f6a8a", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#2e7a8a", skin: "#a8744e", gamis: true },
  { jacket: "#c25a7a", dress: "#a83a5e", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#1e140e", skin: "#8a5f3f", gamis: true },
  { jacket: "#7a9a4a", dress: "#5a7a3a", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#e8dcc2", skin: "#c99067", gamis: true },
];
const TETUA: Outfit = { jacket: "#f2ead8", pants: "#4a3426", boots: "#2b2b33", hat: "peci", skin: "#8a5f3f", build: "stout", moustache: "#d8d4c8", sash: "#c2453a", belt: null };
const TETUA2: Outfit = { jacket: "#37404d", pants: "#2b2b33", boots: "#4a3426", hat: "hair", hair: "#d8d4c8", skin: "#a8744e", build: "stout", moustache: "#d8d4c8", sash: "#e8c45a", belt: null };
const PERANTAU: Outfit = { jacket: "#5a4a8a", pants: "#2b2b33", boots: "#f4f1ea", hat: "cap", cap: "#c2453a", skin: "#c99067", belt: null };
const ANAK: Outfit[] = [
  { jacket: "#e2453c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "peci", skin: "#a8744e", build: "kid", belt: null },
  { jacket: "#3fae6a", dress: "#2e7a5a", pants: "#37404d", boots: "#f4f1ea", hat: "hair", hair: "#1e140e", skin: "#8a5f3f", build: "kid", gamis: true },
  { jacket: "#f2c94c", pants: "#5a4a38", boots: "#f4f1ea", hat: "cap", cap: "#3a6a9a", skin: "#c99067", build: "kid", belt: null },
];
type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x0: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false, shadow = true) => {
  const x = z > 1.5 ? Math.max(-0.98, Math.min(0.98, x0)) : x0; // zona aman foreground; barisan jauh di jalan boleh melebar
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  if (shadow) blob(out, x, y, z, scale);
};
const warga = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 410 + v, o: WARGA[v % 6], okey: "warga37_" + (v % 6) }, x, y, z, fo, scale, mirror, y >= -0.05);
const ibu = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 430 + v, o: IBU[v % 3], okey: "ibu37_" + (v % 3) }, x, y, z, fo, scale, mirror, y >= -0.05);
const tetua = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 440 + v, o: v % 2 ? TETUA2 : TETUA, okey: "tetua37_" + (v % 2) }, x, y, z, fo, scale, mirror, y >= -0.05);
const perantau = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 1.0, mirror = false) =>
  addPerson(out, cam, { i: 445, o: PERANTAU, okey: "perantau37" }, x, 0, z, fo, scale, mirror);
const anak = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.95, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 450 + v, o: ANAK[v % 3], okey: "anak37_" + (v % 3) }, x, y, z, fo, scale, mirror, y >= -0.05);

// ---------------- fx fisik Ep.37 (nol sparkle) ----------------
/** ECU anyaman: tali raksasa diagonal, urat-urat masuk menyilang,
 *  k = kemajuan anyam (urat baru melilit masuk dari kanan) */
const anyamCuFx = (out: Stage, x: number, y: number, z: number, k: number, s = 2.1) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 10);
  out.fx.push({ key: `anyamCu37v2_${kk}`, cw: 720, ch: 460, draw: (p) => {
    const t = kk / 10;
    // badan tali diagonal: alas gelap lalu puluhan urat tipis
    p.band([[30, 380], [690, 90]], "#6e543a", 124, 7, "round");
    // urat memanjang sepanjang tali (serat rotan)
    for (let i = 0; i < 15; i++) {
      const off = -52 + i * 7.5;
      p.stroke([[36, 380 + off], [360, 235 + off * 0.92], [686, 92 + off * 0.85]], 5.5,
        i % 3 === 0 ? "#c9a86a" : i % 3 === 1 ? "#a8845a" : "#8a6a44");
    }
    // anyaman diagonal tipis dua arah menyilang rapat (over-under)
    for (let i = 0; i < 26; i++) {
      const cx = 52 + i * 25, cy = 372 - i * 11;
      p.stroke([[cx - 15, cy - 56], [cx + 17, cy + 56]], 8, i % 2 ? "#7d5a34" : "#b08a58");
      p.stroke([[cx - 17, cy + 52], [cx + 15, cy - 52]], 6, i % 2 ? "rgba(201,168,106,0.9)" : "rgba(109,82,50,0.9)");
    }
    // urat lepas masuk dari kanan-bawah, makin melilit sesuai k
    for (let i = 0; i < 7; i++) {
      const bend = t * (70 + i * 14);
      p.stroke([[700, 438 - i * 20], [560 - bend * 0.4, 366 - i * 24], [470 - bend, 272 - i * 18]], 9 - i * 0.7, i % 2 ? "#8a6a44" : "#b08a58");
    }
    for (let i = 0; i < 6; i++)
      p.stroke([[44, 366 + i * 9], [8, 412 + i * 11]], 6.5, i % 2 ? "#8a6a44" : "#b08a58");
  }, x, y, z, w: s, h: s * 0.64 });
};
/** ECU simpul ikatan rotan melilit kayu penanda */
const simpulFx = (out: Stage, x: number, y: number, z: number, k: number, s = 1.9) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 8);
  out.fx.push({ key: `simpul37_${kk}`, cw: 640, ch: 520, draw: (p) => {
    const t = kk / 8;
    // kayu penanda vertikal
    p.poly([[262, 10], [378, 10], [386, 510], [254, 510]], "#6e543a", 9);
    for (let i = 0; i < 5; i++) p.stroke([[282 + i * 22, 16], [278 + i * 22, 504]], 5, "rgba(70,48,28,0.55)");
    // tali horizontal masuk dua sisi
    p.band([[6, 268], [300, 246]], "#a87c4a", 62, 6, "round");
    p.band([[634, 238], [340, 246]], "#a87c4a", 62, 6, "round");
    for (let i = 0; i < 12; i++) {
      p.stroke([[24 + i * 23, 220], [44 + i * 23, 294]], 8, i % 2 ? "#7d5a34" : "#c9a86a");
      p.stroke([[616 - i * 23, 194], [596 - i * 23, 268]], 8, i % 2 ? "#c9a86a" : "#7d5a34");
      p.stroke([[24 + i * 23, 292], [44 + i * 23, 222]], 5, "rgba(138,106,68,0.85)");
      p.stroke([[616 - i * 23, 266], [596 - i * 23, 196]], 5, "rgba(138,106,68,0.85)");
    }
    // lilitan simpul mengencang sesuai k
    const wraps = 2 + Math.round(t * 4);
    for (let i = 0; i < wraps; i++) {
      const yy = 188 + i * 34;
      p.band([[238, yy], [402, yy + 10]], i % 2 ? "#8a6a44" : "#b08a58", 24, 4, "round");
      p.stroke([[258, yy - 12], [300, yy + 22]], 9, "#7d5a34");
      p.stroke([[340, yy - 10], [382, yy + 24]], 9, "#7d5a34");
    }
    // ujung urat ditarik kencang ke kanan-bawah
    p.stroke([[392, 330], [520 + t * 70, 420]], 17, "#8a6a44");
    p.stroke([[392, 352], [500 + t * 60, 452]], 13, "#b08a58");
  }, x, y, z, w: s, h: s * 0.81 });
};
/** debu fisik di kaki penarik / jalan */
const debuFx = (out: Stage, x: number, y: number, z: number, ph: number, s = 1.2) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `debu37_${k}`, cw: 420, ch: 220, draw: (p) => {
    const t = k / 6;
    for (let i = 0; i < 12; i++) {
      const px = 60 + ((i * 61 + k * 29) % 300), py = 178 - ((i * 37 + k * 21) % 110) - t * 26;
      p.ell(px, py, 26 + (i % 4) * 11 + t * 18, 15 + (i % 3) * 7, `rgba(201,178,140,${0.34 - t * 0.14})`, 0);
    }
  }, x, y, z, w: s, h: s * 0.52, soft: true });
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
  }, x, y, z, w: s, h: s * 0.74, soft: true });
};
const riakFx = (out: Stage, x: number, y: number, z: number, ph: number, w = 1.7) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `riak37_${k}`, cw: 420, ch: 170, draw: (p) => {
    for (let i = 0; i < 3; i++) {
      const r = 40 + ((k / 6 + i / 3) % 1) * 140;
      p.arc(210, 85, r, r * 0.3, 12, 348, 7, "rgba(222,248,250,0.92)");
    }
  }, x, y, z, w, h: w * 0.4, soft: true });
};
/** gelombang suara kapata dari mulut pemimpin (busur fisik) */
const kapataFx = (out: Stage, x: number, y: number, z: number, ph: number, flip = false) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 5);
  out.fx.push({ key: `kapata37_${k}`, cw: 360, ch: 360, draw: (p) => {
    for (let i = 0; i < 3; i++) {
      const r = 46 + ((k / 5 + i / 3) % 1) * 118;
      p.arc(66, 180, r, r, -54, 54, 10, `rgba(194,69,58,${0.85 - i * 0.22})`);
    }
  }, x, y, z, w: flip ? -1.3 : 1.3, h: 1.3, soft: true });
};
/** matahari melintasi langit pagi->senja (k=0 pagi, 1 malam) */
const matahariFx = (out: Stage, k: number) => {
  const kk = Math.round(Math.max(0, Math.min(1, k)) * 10);
  const t = kk / 10;
  const x = -1.05 + t * 2.1, y = 3.0 + Math.sin(t * Math.PI) * 1.35;
  out.fx.push({ key: `matahari37_${kk}`, cw: 300, ch: 300, draw: (p) => {
    const col = t > 0.8 ? "#e8763a" : t < 0.15 ? "#ffb36b" : "#ffd98a";
    p.ell(150, 150, 86, 86, "rgba(255,214,130,0.35)", 0);
    p.ell(150, 150, 58, 58, col, 6);
    p.ell(128, 126, 20, 15, "rgba(255,255,240,0.75)", 0);
  }, x, y, z: -9, w: 2.3, h: 2.3, soft: true });
};
/** bundel urat rotan di tanah / dipikul (fx nempel tangan via posisi) */
const bundelFx = (out: Stage, x: number, y: number, z: number, s = 1.5, rot = 0) => {
  out.fx.push({ key: "bundel37", cw: 640, ch: 260, draw: (p) => {
    for (let i = 0; i < 7; i++) {
      const oy = 62 + i * 20;
      p.band([[24, oy + 40], [616, oy - 18]], i % 2 ? "#8a6a44" : "#b08a58", 14, 3, "round");
    }
    for (const bx of [170, 330, 480]) p.stroke([[bx, 44], [bx + 14, 214]], 9, "#5d4630");
  }, x, y, z, w: s, h: s * 0.41, rot });
};
/** gelembung tali tenggelam */
const gelembungFx = (out: Stage, x: number, y: number, z: number, ph: number) => {
  const k = Math.round(((ph % 1) + 1) % 1 * 6);
  out.fx.push({ key: `gelembung37_${k}`, cw: 300, ch: 420, draw: (p) => {
    for (let i = 0; i < 14; i++) {
      const px = 40 + ((i * 67) % 220), py = 400 - ((i * 89 + k * 46) % 380);
      p.arc(px, py, 7 + (i % 4) * 4, 7 + (i % 4) * 4, 0, 360, 3.6, "rgba(232,252,248,0.9)");
      p.dot(px - 3, py - 3, 2.4, "rgba(255,255,255,0.95)");
    }
  }, x, y, z, w: 1.0, h: 1.4, soft: true });
};
/** kerumunan latar: deretan kepala+ bahu berlapis (10 ribu hadir) */
const kerumunanFx = (out: Stage, x: number, y: number, z: number, w: number, seed: number) => {
  out.fx.push({ key: `kerumunan37_${seed}`, cw: 900, ch: 340, draw: (p) => {
    const cols = ["#c2453a", "#2e7a5a", "#3a6a9a", "#e8843a", "#e8e2d2", "#7a4a8a", "#f2c94c"];
    const skins = ["#8a5f3f", "#a8744e", "#c99067"];
    for (let row = 0; row < 4; row++) {
      const n = 13 - row, yy = 292 - row * 68, sc = 1 - row * 0.16;
      for (let i = 0; i < n; i++) {
        const px = 60 + i * (780 / Math.max(1, n - 1)) + Math.sin(i * 7.3 + seed + row * 3) * 14;
        p.poly([[px - 30 * sc, yy + 48 * sc], [px + 30 * sc, yy + 48 * sc], [px + 24 * sc, yy + 6 * sc], [px - 24 * sc, yy + 6 * sc]],
          cols[(i + row * 2 + seed) % 7], 4);
        p.ell(px, yy - 18 * sc, 21 * sc, 24 * sc, skins[(i + row) % 3], 4);
        p.arc(px, yy - 26 * sc, 21 * sc, 17 * sc, 180, 360, 9 * sc, (i + seed) % 4 === 0 ? "#2b2b33" : "#1e140e");
      }
    }
  }, x, y, z, w, h: w * 0.38 });
};

/** staging 33 beat = 33 baris; aksi mulai pada kata kunci (fraksi u).
 *  Peta lengkap: ep37-hela/peta-kamera-aksi.md */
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
  /** satu kubu penarik: foreground + barisan menyempit ke belakang
   *  sepanjang tali (heave = ayunan tarik serentak 0..1) */
  const kubu = (side: -1 | 1, heave: number, expr: FrontOpts["expr"], rows = 4, baseV = 0) => {
    const lean = side * (7 + heave * 9);
    warga(out, cam, baseV, side * 0.66, 4.15, stand(expr, ["tarik", heave], 410 + baseV, side < 0 ? 1 : -1, lean, side * 3), 1.08, side > 0);
    if (rows > 1) warga(out, cam, baseV + 2, side * 0.78, 3.15, stand(expr, ["tarik", heave], 412 + baseV, side < 0 ? 1 : -1, lean, side * 3), 0.94, side > 0);
    if (rows > 2) warga(out, cam, baseV + 3, side * 0.72, 1.2, stand(expr, ["tarik", heave], 413 + baseV, side < 0 ? 1 : -1, lean, side * 3), 0.76, side > 0);
    if (rows > 3) warga(out, cam, baseV + 4, side * 0.62, -1.6, stand(expr, ["tarik", heave], 414 + baseV, side < 0 ? 1 : -1, lean, side * 3), 0.6, side > 0);
    if (rows > 4) warga(out, cam, baseV + 5, side * 0.52, -5.2, stand(expr, ["tarik", heave], 415 + baseV, side < 0 ? 1 : -1, lean, side * 3), 0.47, side > 0);
    if (rows > 5) warga(out, cam, baseV + 1, side * 0.44, -10.5, stand(expr, ["tarik", heave], 411 + baseV, side < 0 ? 1 : -1, lean, side * 3), 0.36, side > 0);
  };
  const heaveAt = (speed = 0.55) => 0.5 - 0.5 * Math.cos(t * Math.PI * 2 * speed);

  if (id === 1) {
    // HOOK malam 31 Des: tali digelar memanjang, warga menarik
    // gulungan terbuka sepanjang jalan (kata "menyiapkan" u~0,35)
    const gelar = ramp(u, 0.12, 0.8);
    warga(out, cam, 0, -0.62 + gelar * 0.35, 4.2, stroll("grin", ["tarik", gelar * 0.7], 410, 1), 1.08);
    warga(out, cam, 2, 0.66 - gelar * 0.3, 4.35, stroll("grin", ["tarik", gelar * 0.7], 412, -1, 0.4), 1.04, true);
    warga(out, cam, 3, -0.55, 1.4, stand("smile", ["tarik", 0.4], 413, 1, -6), 0.8);
    warga(out, cam, 4, 0.58, 0.6, stand("smile", ["tarik", 0.4], 414, -1, 6), 0.74, true);
    anak(out, cam, 0, -0.78, 5.0, stand("shock", "tunjuk", 450, 1, 3, -5), 0.92);
    debuFx(out, 0, 0.35, 4.6, t * 0.7, 1.5);
  } else if (id === 2) {
    // ECU 500 urat: tangan menganyam urat masuk ke tali raksasa
    anyamCuFx(out, 0.0, 0.92, 4.35, ramp(u, 0.25, 0.7), 1.55);
    warga(out, cam, 1, -0.68, 4.55, stand("smile", ["tarik", heaveAt(0.7)], 411, 1, 5 + Math.sin(t * 4.4) * 2.5, 6), 1.05);
    ibu(out, cam, 0, 0.68, 4.6, stand("smile_closed", ["tarik", heaveAt(0.7)], 430, -1, -5 - Math.sin(t * 4.4) * 2.5, 6), 1.0, true);
  } else if (id === 3) {
    // Negeri Aboru: warga menyambut, anak melambai, pantai+gunung
    const masuk = ramp(u, 0.1, 0.75);
    tetua(out, cam, 0, -0.48, 4.55, stand("grin", "tunjuk", 440, 1, 2, -3), 1.18);
    ibu(out, cam, 1, 0.44, 4.7, stand("grin", null, 431, -1, -2), 1.12, true);
    anak(out, cam, 1, -0.72 + masuk * 0.25, 4.9, { ...stand("laugh", null, 451, 1, 3), wave: Math.sin(t * 6) }, 0.95);
    warga(out, cam, 5, 0.72 - masuk * 0.2, 3.4, stroll("grin", "pikulrotan", 415, -1), 0.92, true);
  } else if (id === 4) {
    // naik Gunung Hatuasa: barisan pikul kosong naik jalur diagonal
    const naik = ramp(u, 0.05, 0.9);
    warga(out, cam, 2, -0.7 + naik * 1.15, 4.15, stroll("smile", ["parang", 0.15], 412, 1), 1.05);
    warga(out, cam, 3, -0.8 + naik * 0.95, 4.85, stroll("neutral", null, 413, 1, 0.35), 0.96);
    warga(out, cam, 0, -0.45 + naik * 0.9, 2.6, stroll("smile", null, 410, 1, 0.6), 0.82);
    anak(out, cam, 2, 0.72 - naik * 0.35, 5.0, stand("grin", "tunjuk", 452, -1, -3, -6), 0.92, true);
  } else if (id === 5) {
    // fase kata: "dipotong" parang menebas sulur -> "dibersihkan"
    // urat ditarik lurus -> "dipikul turun" pikul bundel jalan turun
    if (u < 0.42) {
      const k = (u / 0.42) % 1;
      warga(out, cam, 2, -0.35, 4.0, stand("stern", ["parang", k < 0.5 ? k * 2 : 2 - k * 2], 412, 1, 6, 5), 1.1);
      warga(out, cam, 3, 0.55, 4.35, stand("smile", "pegang", 413, -1, -4, 4), 1.0, true);
      bundelFx(out, 0.45, 0.3, 4.7, 1.0, -0.08);
    } else if (u < 0.68) {
      warga(out, cam, 2, -0.5, 4.1, stand("smile", ["tarik", heaveAt(0.7)], 412, 1, -6, 4), 1.06);
      warga(out, cam, 3, 0.52, 4.2, stand("grin", ["tarik", heaveAt(0.7)], 413, -1, 6, 4), 1.02, true);
      bundelFx(out, 0, 0.3, 4.85, 1.35, 0);
    } else {
      const turun = ramp(u, 0.68, 0.3);
      warga(out, cam, 2, 0.7 - turun * 1.3, 4.15, stroll("grin", "pikulrotan", 412, -1), 1.08, true);
      warga(out, cam, 3, 0.75 - turun * 0.95, 4.85, stroll("smile", "pikulrotan", 413, -1, 0.4), 0.97, true);
      warga(out, cam, 0, -0.75 + turun * 0.4, 3.2, stroll("smile", "pikulrotan", 410, 1, 0.7), 0.88);
    }
  } else if (id === 6) {
    // anyam di jalan utama: barisan penganyam sepanjang tali
    warga(out, cam, 1, -0.68, 4.2, stand("smile", "pegang", 411, 1, 6, 7), 1.06);
    ibu(out, cam, 2, 0.7, 4.35, stand("smile_closed", "pegang", 432, -1, -6, 7), 1.0, true);
    warga(out, cam, 4, -0.6, 2.2, stand("smile", "pegang", 414, 1, 6, 7), 0.84);
    ibu(out, cam, 0, 0.62, 1.5, stand("smile", "pegang", 430, -1, -6, 7), 0.78, true);
    warga(out, cam, 5, -0.5, -0.6, stand("neutral", "pegang", 415, 1, 6, 7), 0.64);
    bundelFx(out, -0.55, 0.26, 5.0, 0.95, 0.06);
    bundelFx(out, 0.58, 0.26, 5.05, 0.92, -0.06);
  } else if (id === 7) {
    // kayu besar penanda dipasang tegak di tengah (gotong -> tegak)
    const tegak = ramp(u, 0.18, 0.55);
    warga(out, cam, 0, -0.62, 4.2, stand("pained", "dorong", 410, 1, 4 + tegak * 6, 4), 1.06);
    warga(out, cam, 2, 0.64, 4.25, stand("pained", "dorong", 412, -1, -4 - tegak * 6, 4), 1.04, true);
    tetua(out, cam, 0, -0.74, 4.9, stand(tegak > 0.8 ? "grin" : "stern", "tunjuk", 440, 1, 2), 0.98);
    anak(out, cam, 0, 0.74, 5.0, stand("shock", "pegang", 450, -1, -3), 0.92, true);
    debuFx(out, 0, 0.3, 4.5, t * 0.6, 1.3);
  } else if (id === 8) {
    // malam: tali digelar menunggu pagi, warga pulang, penjaga duduk
    const pulang = ramp(u, 0.15, 0.8);
    warga(out, cam, 3, -0.75 + pulang * 1.25, 4.6, stroll("relief", null, 413, 1), 1.0);
    ibu(out, cam, 1, 0.78 - pulang * 1.2, 4.9, stroll("smile_closed", null, 431, -1, 0.4), 0.96, true);
    warga(out, cam, 1, 0.62, 3.3, { ...stand("smile", "pegang", 411, -1, -2), mode: "sit" }, 0.95, true);
    anak(out, cam, 1, -0.62, 3.6, { ...stand("neutral", null, 451, 1, 2), mode: "sit" }, 0.9);
  } else if (id === 9) {
    // perantau pulang memeriksa ikatan: jongkok tarik simpul, tetua awasi
    const periksa = ramp(u, 0.48, 0.42); // "memeriksa ikatan" frac 0,57
    if (u < 0.45) perantau(out, cam, -0.78 + ramp(u, 0.05, 0.38) * 0.45, 4.3, stroll("grin", null, 445, 1), 1.08);
    else perantau(out, cam, -0.33, 4.05, stand("smile", ["tarik", 0.3 + periksa * 0.6], 445, 1, 8, 8), 1.1);
    tetua(out, cam, 1, 0.58, 4.35, stand("grin", "tunjuk", 441, -1, -3, 3), 1.02, true);
    ibu(out, cam, 0, -0.76, 4.6, stand("grin", "pegang", 430, 1, 3), 0.92);
    simpulFx(out, 0.12, 0.78, 4.55, periksa, 0.9);
  } else if (id === 10) {
    // dua kubu sama besar kiri-kanan, siap di sepanjang tali
    kubu(-1, 0.15 + heaveAt(0.5) * 0.3, "smile", 6, 0);
    kubu(1, 0.15 + heaveAt(0.5) * 0.3, "smile", 6, 1);
    tetua(out, cam, 0, 0, 2.2, stand("stern", "tunjuk", 440, 0, 0, -2), 0.82);
  } else if (id === 11) {
    // aba-aba: tangan meraih rotan bersamaan pas kata "meraih"
    const raih = ramp(u, 0.55, 0.22); // "meraih rotan" frac 0,63
    warga(out, cam, 0, -0.6, 4.1, stand(raih > 0.5 ? "stern" : "smile", raih > 0.05 ? ["tarik", raih * 0.55] : "jangkau", 410, 1, -3 - raih * 6, 3), 1.12);
    warga(out, cam, 2, 0.62, 4.2, stand(raih > 0.5 ? "stern" : "smile", raih > 0.05 ? ["tarik", raih * 0.55] : "jangkau", 412, -1, 3 + raih * 6, 3), 1.08, true);
    tetua(out, cam, 0, 0, 2.4, stand("stern", ["kapata", t * 0.9], 440, 0, 0, -3), 0.85);
    if (raih > 0.6) kapataFx(out, 0.35, 1.85, 4.9, t * 1.2);
  } else if (id === 12) {
    // tarik berlawanan sekuat tenaga, debu kaki
    const h = heaveAt(0.6);
    kubu(-1, h, "pained", 5, 0);
    kubu(1, h, "pained", 5, 1);
    debuFx(out, -0.65, 0.3, 4.6, t * 0.9, 1.25);
    debuFx(out, 0.68, 0.3, 4.7, t * 0.9 + 0.5, 1.25);
  } else if (id === 13) {
    // kapata sambil menarik: pemimpin chant, tarikan kompak seirama
    const h = heaveAt(0.5);
    tetua(out, cam, 0, 0, 4.35, stand("laugh", ["kapata", t * 0.5], 440, 0, 0, -4), 1.12);
    warga(out, cam, 0, -0.72, 4.5, stand("pained", ["tarik", h], 410, 1, -7 - h * 8, 3), 1.02);
    warga(out, cam, 2, 0.74, 4.55, stand("pained", ["tarik", h], 412, -1, 7 + h * 8, 3), 1.0, true);
    kapataFx(out, 0.42, 2.0, 4.2, t * 1.0);
    kapataFx(out, -0.42, 2.0, 4.2, t * 1.0 + 0.4, true);
  } else if (id === 14) {
    // kapata nyanyian adat: tifa dipukul, ibu+anak ikut chant
    warga(out, cam, 4, -0.55, 4.15, stand("laugh", ["tifa", t * 1.1], 414, 1, 4, -3), 1.08);
    ibu(out, cam, 1, 0.5, 4.3, stand("laugh", ["kapata", t * 0.55], 431, -1, -3, -4), 1.02, true);
    anak(out, cam, 2, -0.76, 4.95, stand("grin", ["kapata", t * 0.55 + 0.3], 452, 1, 3, -4), 0.94);
    tetua(out, cam, 1, 0.76, 4.7, stand("grin", "pegang", 441, -1, -2), 0.96, true);
    kapataFx(out, 0.55, 1.95, 4.15, t * 1.0);
  } else if (id === 15) {
    // pagi sampai malam: matahari melintas, tarik terus bergantian
    matahariFx(out, ramp(u, 0.08, 0.85));
    const h = heaveAt(0.45);
    kubu(-1, h, u > 0.75 ? "pained" : "smile", 4, 0);
    kubu(1, h, u > 0.75 ? "pained" : "smile", 4, 1);
  } else if (id === 16) {
    // ~10.000 hadir: kerumunan bertingkat dua sisi + penarik tengah
    kerumunanFx(out, -1.6, 1.7, -0.5, 3.0, 1);
    kerumunanFx(out, 1.6, 1.7, -0.5, 3.0, 2);
    kerumunanFx(out, -1.9, 2.45, -7.5, 3.9, 3);
    kerumunanFx(out, 1.9, 2.45, -7.5, 3.9, 4);
    const h = heaveAt(0.55);
    kubu(-1, h, "pained", 4, 0);
    kubu(1, h, "pained", 4, 1);
    anak(out, cam, 0, -0.76, 5.05, { ...stand("laugh", null, 450, 1, 3), wave: Math.sin(t * 7) }, 0.95);
    anak(out, cam, 1, 0.76, 5.05, { ...stand("laugh", null, 451, -1, -3), wave: Math.cos(t * 7) }, 0.93, true);
  } else if (id === 17) {
    // piagam MURI diserahkan, penarik tetap pegang tali
    const serah = ramp(u, 0.42, 0.4); // "piagam rekor muri" frac 0,50
    tetua(out, cam, 0, -0.36, 4.45, stand("grin", serah > 0.6 ? "serah" : "piagam", 440, 1, 2, -2), 1.12);
    warga(out, cam, 1, 0.48, 4.5, stand("grin", serah > 0.6 ? "piagam" : "jangkau", 411, -1, -3, -2), 1.05, true);
    ibu(out, cam, 2, -0.78, 3.7, stand("laugh", null, 432, 1, 3), 0.9);
    anak(out, cam, 2, 0.76, 4.95, { ...stand("laugh", null, 452, -1, -3), wave: Math.sin(t * 6) }, 0.92, true);
  } else if (id === 18) {
    // bukan adu kuat: lepas tali, dua kubu salaman + tertawa
    const lepas = ramp(u, 0.34, 0.4);
    warga(out, cam, 0, -0.68 + lepas * 0.22, 4.6, stand("laugh", lepas > 0.4 ? "salaman" : ["tarik", 0.6 - lepas * 0.6], 410, 1, -6 + lepas * 8, -2), 1.1);
    warga(out, cam, 2, 0.68 - lepas * 0.22, 4.65, stand("laugh", lepas > 0.4 ? "salaman" : ["tarik", 0.6 - lepas * 0.6], 412, -1, 6 - lepas * 8, -2), 1.06, true);
    tetua(out, cam, 1, 0, 3.55, stand("grin", "doa", 441, 0, 0, -2), 0.94);
  } else if (id === 19) {
    // tetua bercerita akar 1627, anak-anak mendengar di teras
    tetua(out, cam, 0, -0.35, 4.0, stand("smile", "tunjuk", 440, 1, 2, -3), 1.12);
    anak(out, cam, 0, 0.42, 4.45, { ...stand("shock", "pegang", 450, -1, -3, -6), mode: "sit" }, 0.98, true);
    anak(out, cam, 1, 0.74, 4.85, { ...stand("smile", null, 451, -1, -2, -5), mode: "sit" }, 0.94, true);
    ibu(out, cam, 0, -0.78, 4.55, stand("smile_closed", "pegang", 430, 1, 3, 2), 0.94);
  } else if (id === 20) {
    // empat petuanan disatukan: empat kelompok bertemu di tengah
    const temu = ramp(u, 0.2, 0.3);
    warga(out, cam, 0, -0.9 + temu * 0.55, 4.3, stroll("grin", null, 410, 1), 1.04);
    warga(out, cam, 2, 0.9 - temu * 0.55, 4.35, stroll("grin", null, 412, -1, 0.3), 1.02, true);
    ibu(out, cam, 1, -0.55 + temu * 0.3, 2.9, stroll("smile", null, 431, 1, 0.5), 0.86);
    ibu(out, cam, 2, 0.58 - temu * 0.3, 2.75, stroll("smile", null, 432, -1, 0.7), 0.84, true);
    tetua(out, cam, 0, -0.47, 4.95, stand("grin", "salaman", 440, 1, 2), 1.04);
    tetua(out, cam, 1, 0.47, 5.0, stand("grin", "salaman", 441, -1, -2), 1.04, true);
  } else if (id === 21) {
    // Aboru Pelauw Oma Rohomoni: empat kelompok lambai bergilir
    const gilir = u < 0.24 ? 0 : u < 0.38 ? 1 : u < 0.49 ? 2 : 3; // nama frac 0,03/0,24/0,38/0,49
    const pos: [number, number, number][] = [[-0.78, 4.2, 1.05], [-0.27, 4.35, 1.02], [0.27, 4.35, 1.02], [0.78, 4.2, 1.05]];
    pos.forEach(([x, z, sc], i) => {
      const aktif = i === gilir;
      warga(out, cam, i, x, z, aktif
        ? { ...stand("laugh", null, 410 + i, x < 0 ? 1 : -1, x < 0 ? 3 : -3, -4), wave: Math.sin(t * 7 + i) }
        : stand("smile", "pegang", 410 + i, x < 0 ? 1 : -1, x < 0 ? 2 : -2), sc, x > 0);
    });
    anak(out, cam, 0, -0.52, 5.05, stand("grin", null, 450, 1, 3), 0.92);
    anak(out, cam, 1, 0.54, 5.05, stand("grin", null, 451, -1, -3), 0.9, true);
  } else if (id === 22) {
    // Salam-Sarane: dua tetua jalan bersama di antara masjid-gereja
    const jalan = ramp(u, 0.1, 0.8);
    tetua(out, cam, 0, -0.42, 4.6 - jalan * 0.7, stroll("grin", "pegang", 440, 1), 1.06);
    tetua(out, cam, 1, 0.44, 4.65 - jalan * 0.7, stroll("grin", "pegang", 441, -1, 0.4), 1.04, true);
    ibu(out, cam, 0, -0.76, 4.95, stroll("smile", null, 430, 1, 0.2), 0.96);
    ibu(out, cam, 1, 0.76, 5.0, stroll("smile", null, 431, -1, 0.6), 0.94, true);
  } else if (id === 23) {
    // ECU simpul ikatan mengencang, tangan dua sisi menarik ujung
    simpulFx(out, 0.0, 0.95, 4.5, ramp(u, 0.4, 0.5), 1.45); // "satu ikatan" frac 0,76
    warga(out, cam, 1, -0.74, 4.55, stand("smile", ["tarik", heaveAt(0.6)], 411, 1, -6, 5), 1.0);
    warga(out, cam, 3, 0.76, 4.6, stand("smile", ["tarik", heaveAt(0.6)], 413, -1, 6, 5), 0.98, true);
  } else if (id === 24) {
    // kubu berhadapan merayakan persatuan: tarik sambil tertawa,
    // akhir beat angkat tangan bersama
    if (u < 0.72) {
      const h = heaveAt(0.55);
      kubu(-1, h, "laugh", 4, 0);
      kubu(1, h, "laugh", 4, 1);
    } else {
      warga(out, cam, 0, -0.62, 4.15, { ...stand("laugh", null, 410, 1, 3, -5), wave: Math.sin(t * 7) }, 1.08);
      warga(out, cam, 2, 0.64, 4.2, { ...stand("laugh", null, 412, -1, -3, -5), wave: Math.cos(t * 7) }, 1.05, true);
      ibu(out, cam, 1, -0.76, 4.9, { ...stand("laugh", null, 431, 1, 3, -4), wave: Math.sin(t * 6 + 1) }, 0.97);
      anak(out, cam, 0, 0.76, 5.0, { ...stand("laugh", null, 450, -1, -3, -5), wave: Math.cos(t * 8) }, 0.93, true);
      tetua(out, cam, 0, 0, 5.1, stand("grin", ["kapata", t * 0.6], 440, 0, 0, -4), 1.0);
    }
  } else if (id === 25) {
    // esoknya belum bubar: meja patita disiapkan, nampan dibawa ke meja
    // (set patitasiap: meja+daun kelapa TANPA hidangan; makanan datang
    // bersama warga, bukan sudah penuh sebelum patita disebut)
    const siap = ramp(u, 0.3, 0.6);
    warga(out, cam, 0, -0.78 + siap * 0.28, 4.35, stroll("grin", "nampan", 410, 1), 1.02);
    ibu(out, cam, 1, 0.78 - siap * 0.28, 4.5, stroll("smile", "nampan", 431, -1, 0.4), 0.98, true);
    warga(out, cam, 4, -0.62, 2.7, stand("smile", "jangkau", 414, 1, 7, 7), 0.84);
    ibu(out, cam, 2, 0.64, 2.55, stand("smile", "jangkau", 432, -1, -7, 7), 0.82, true);
    anak(out, cam, 2, 0.74, 5.0, stand("grin", "pegang", 452, -1, -3), 0.9, true);
  } else if (id === 26) {
    // makan patita: duduk DI BANGKU dua sisi meja (x=+-1,02 di world,
    // aktor x=+-0,98 y=0,3 seat), piring x=+-0,4 sejajar z aktor,
    // tangan menyuap piring->mulut (sit+makan), fase "patita" u~0,21
    const duduk = (v: number, x: number, z: number, sc: number, ph: number) =>
      warga(out, cam, v, x, z, { ...stand("grin", ["makan", t * 0.65 + ph], 410 + v, x < 0 ? 1 : -1, x < 0 ? 4 : -4, 6), mode: "sit" }, sc, x > 0, 0.3);
    duduk(1, -0.98, 3.95, 1.04, 0);
    ibu(out, cam, 0, 0.98, 3.95, { ...stand("smile_closed", ["makan", t * 0.65 + 0.5], 430, -1, -4, 6), mode: "sit" }, 1.0, true, 0.3);
    tetua(out, cam, 0, -0.95, 1.9, { ...stand("grin", ["makan", t * 0.65 + 0.25], 440, 1, 4, 6), mode: "sit" }, 0.88, false, 0.28);
    ibu(out, cam, 2, 0.95, 1.9, { ...stand("grin", ["makan", t * 0.65 + 0.75], 432, -1, -4, 6), mode: "sit" }, 0.85, true, 0.28);
    anak(out, cam, 0, -0.9, -0.15, { ...stand("laugh", ["makan", t * 0.75], 450, 1, 4, 6), mode: "sit" }, 0.74, false, 0.24);
    anak(out, cam, 1, 0.9, -0.15, { ...stand("grin", ["makan", t * 0.75 + 0.4], 451, -1, -4, 6), mode: "sit" }, 0.72, true, 0.24);
  } else if (id === 27) {
    // selesai makan, aba-aba berkumpul (u~0,34): warga bangkit dari
    // bangku MENJAUH dari meja lalu berbaris, tetua di ujung meja
    const bangkit = ramp(u, 0.32, 0.45);
    tetua(out, cam, 0, 0, 5.55, stand("stern", ["kapata", t * 0.9], 440, 0, 0, -3), 1.04);
    const bangun = (side: -1 | 1, v: number, ph: number) => {
      if (bangkit < 0.35) warga(out, cam, v, side * 0.98, 3.95, { ...stand("shock", "pegang", 410 + v, side < 0 ? 1 : -1, side * -3, -5), mode: "sit" }, 1.0, side > 0, 0.3);
      else warga(out, cam, v, side * (0.98 + bangkit * 0.1), 3.95 + bangkit * 1.0, stroll("smile", null, 410 + v, side < 0 ? 1 : -1, ph), 1.0, side > 0);
    };
    bangun(-1, 1, 0); bangun(1, 2, 0.4);
    ibu(out, cam, 0, -0.95, 1.9, bangkit < 0.5
      ? { ...stand("shock", "pegang", 430, 1, 3, -5), mode: "sit" } : stand("smile", "pegang", 430, 1, 3, -2), 0.86, false, bangkit < 0.5 ? 0.28 : 0);
    if (bangkit > 0.1) kapataFx(out, 0.38, 1.95, 5.3, t * 1.2);
  } else if (id === 28) {
    // arak sisa rotan MENUJU pantai: barisan pikul berjalan ke laut
    // (set pantaibersih, z mengecil ke air), fase "diarak" u~0,47
    const arak = ramp(u, 0.3, 0.65);
    warga(out, cam, 0, -0.55, 4.9 - arak * 1.7, stroll("grin", "pikulrotan", 410, 1), 1.06);
    warga(out, cam, 2, 0.45, 5.15 - arak * 1.55, stroll("smile", "pikulrotan", 412, 1, 0.35), 1.0);
    ibu(out, cam, 1, -0.78, 4.4 - arak * 1.2, stroll("smile", "pegang", 431, 1, 0.6), 0.94);
    anak(out, cam, 0, 0.76, 4.7 - arak * 1.1, stroll("laugh", null, 450, -1, 0.2), 0.92, true);
  } else if (id === 29) {
    // CU pikul tinggi di bahu: celah rotan-tanah terlihat, tetua awasi
    warga(out, cam, 2, -0.36, 4.05, stroll("stern", "pikulrotan", 412, 1), 1.12);
    warga(out, cam, 3, 0.44, 4.4, stroll("smile", "pikulrotan", 413, 1, 0.45), 1.02);
    tetua(out, cam, 1, -0.76, 4.85, stand("stern", "tunjuk", 441, 1, 2, 6), 0.92);
    anak(out, cam, 0, 0.76, 5.0, stand("shock", "tunjuk", 450, -1, -3, 6), 0.9, true);
    debuFx(out, 0, 0.2, 4.85, t * 0.8, 1.2);
  } else if (id === 30) {
    // pantai: batu besar diikatkan ke ujung rotan
    const ikat = ramp(u, 0.25, 0.6); // "batu besar" frac 0,29
    warga(out, cam, 0, -0.55, 4.1, stand("pained", ["tarik", 0.35 + ikat * 0.55], 410, 1, 7, 8), 1.1);
    warga(out, cam, 2, 0.62, 4.3, stand("smile", "jangkau", 412, -1, -7, 8), 1.04, true);
    tetua(out, cam, 0, -0.76, 4.9, stand("stern", "tunjuk", 440, 1, 2, 4), 0.95);
    riakFx(out, 0.3, 0.16, 3.1, t * 0.8, 1.9);
  } else if (id === 31) {
    // tali hilang ke dasar laut: warga dorong ujung, gelembung naik
    const tenggelam = ramp(u, 0.12, 0.8);
    warga(out, cam, 0, -0.6, 4.2, stand("smile", "dorong", 410, 1, 6 + tenggelam * 5, 6), 1.06);
    warga(out, cam, 2, 0.64, 4.3, stand("smile", "dorong", 412, -1, -6 - tenggelam * 5, 6), 1.03, true);
    ibu(out, cam, 1, -0.76, 4.95, stand("smile_closed", "doa", 431, 1, 3, 4), 0.94);
    gelembungFx(out, 0.35, 0.55, 3.2, t * 0.7);
    splashFx(out, 0.35, 0.22, 3.25, 1.25, t * 0.9);
    riakFx(out, 0.35, 0.14, 3.4, t * 0.75, 2.1);
  } else if (id === 32) {
    // periksa daratan: menyisir pantai, TIDAK ada potongan tertinggal
    // (jangan tampilkan potongan ditemukan — narasi bilang tak sepotong pun)
    const sisir = ramp(u, 0.1, 0.8);
    warga(out, cam, 3, -0.72 + sisir * 1.3, 4.35, stroll("stern", "jangkau", 413, 1), 1.04);
    anak(out, cam, 0, 0.72 - sisir * 1.15, 4.75, stroll("smile", "tunjuk", 450, -1, 0.3), 0.95, true);
    ibu(out, cam, 2, -0.62, 3.4, stand(u > 0.7 ? "grin" : "smile", u > 0.7 ? "serah" : "pegang", 432, 1, 3, 3), 0.92);
    riakFx(out, -0.2, 0.14, 3.2, t * 0.7, 1.7);
  } else if (id === 33) {
    // penutup: lepas dendam, ikatan dijaga — lambai + doa di pantai
    tetua(out, cam, 0, -0.34, 4.6, stand("grin", u > 0.55 ? "serah" : "doa", 440, 1, 2, -2), 1.1);
    ibu(out, cam, 0, 0.38, 4.7, stand("smile_closed", u > 0.55 ? "serah" : "doa", 430, -1, -2, -2), 1.05, true);
    anak(out, cam, 1, -0.76, 4.95, { ...stand("laugh", null, 451, 1, 3, -5), wave: Math.sin(t * 6) }, 0.95);
    warga(out, cam, 5, 0.76, 4.85, { ...stand("grin", null, 415, -1, -3, -4), wave: Math.cos(t * 6) }, 0.98, true);
    riakFx(out, 0.2, 0.14, 3.1, t * 0.65, 2.0);
  }
  return out;
};
export { FPS };
