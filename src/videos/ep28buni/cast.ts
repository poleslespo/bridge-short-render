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

// ---------------- tokoh Ep.28 Situs Buni (bean-head, outline plum) ----------------
// AUDIT TARGET: bilah cangkul menghantam titik gali DIG & benda keras di
// dalamnya; gali pelan -> tulang+gelang emas muncul dari lubang yang sama;
// kaca pembesar tepat di atas gerabah; highlight artefak berpindah sesuai
// urutan disebut; perahu bergerak menuju pantai; tidak ada barisan
// menghadap kamera / tangan ke atas seragam.
const DIG: V3 = [1.55, 0, 3.4]; // titik gali pematang kanan parit
const LAPAK: V3 = [4.2, 0, -2.6]; // lapak Pasar Emas tepi kampung

const PENGGALI: Outfit = { jacket: "#7a6a4a", pants: "#4a4234", boots: "#3a2e22", hat: "cap", cap: "#a8894f", skin: "#c99067", belt: null };
const ARKEOLOG: Outfit = { jacket: "#8a7a52", vest: "#6e5c3a", pants: "#4c463c", boots: "#2b2b33", hat: "cap", cap: "#c9b078", skin: "#f5c9a0", belt: null };
const ARKEOLOG2: Outfit = { jacket: "#5d6e7a", dress: "#6e8291", gamis: true, hijab: "#e8e0cc", pants: "#3e4a52", boots: "#2b2b33", skin: "#ffe2c2" };
const KUNO: Outfit = { jacket: "#9a6a42", pants: "#5c4630", boots: "#4a3426", hat: "hair", hair: "#241a12", skin: "#c99067", belt: null };
const KUNO2: Outfit = { jacket: "#7a5a6e", dress: "#8c6a7e", gamis: true, hijab: "#3a2a30", pants: "#4e3a44", boots: "#4a3426", skin: "#f5c9a0" };
const PEDAGANG: Outfit = { jacket: "#3f5a7a", pants: "#37404d", boots: "#2b2b33", hat: "peci", skin: "#ecd0b6", belt: null };
const WARGA_O: Outfit[] = [
  { jacket: "#5d7a3a", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#37404d", skin: "#f5c9a0", belt: null },
  { jacket: "#a84a6e", dress: "#c25a7a", gamis: true, hijab: "#f7e8ee", pants: "#5a3b4a", boots: "#4a3426", skin: "#ffe2c2" },
  { jacket: "#b5653f", pants: "#4a4a3a", boots: "#4a3426", hat: "peci", skin: "#c99067", belt: null },
  { jacket: "#3f6fb5", pants: "#37404d", boots: "#2b2b33", hat: "hair", hair: "#2a201a", skin: "#ecd0b6", belt: null },
  { jacket: "#2f7a72", dress: "#3f8c82", gamis: true, hijab: "#f2e3c2", pants: "#37404d", boots: "#4a3426", skin: "#f5c9a0" },
  { jacket: "#d9a441", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#a84a3a", skin: "#c99067", belt: null },
  { jacket: "#7b5ac9", dress: "#8c6ad8", gamis: true, hijab: "#e8e2f5", pants: "#4a3b5e", boots: "#4a3426", skin: "#ffe2c2" },
  { jacket: "#8c3b4a", pants: "#37404d", boots: "#2b2b33", hat: "peci", skin: "#f5c9a0", belt: null },
];

type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false) => {
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  blob(out, x, y, z, scale);
};
const penggali = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.99, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 11, o: PENGGALI, okey: "penggali" }, x, y, z, fo, scale, mirror);
const arkeolog = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.99, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 13, o: ARKEOLOG, okey: "arkeolog" }, x, y, z, fo, scale, mirror);
const arkeolog2 = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.95, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 14, o: ARKEOLOG2, okey: "arkeolog2" }, x, y, z, fo, scale, mirror);
const kuno = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.98, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 15, o: KUNO, okey: "kuno" }, x, y, z, fo, scale, mirror);
const kuno2 = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.94, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 16, o: KUNO2, okey: "kuno2" }, x, y, z, fo, scale, mirror);
const pedagang = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.98, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 17, o: PEDAGANG, okey: "pedagang" }, x, y, z, fo, scale, mirror);
const warga = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.96, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 20 + v, o: WARGA_O[v % WARGA_O.length], okey: "warga" + (v % WARGA_O.length) }, x, y, z, fo, scale, mirror);

// ---------------- lubang gali + tanah ----------------
const hole = (out: Stage, x: number, z: number, k = 1, moundSide = 1) => {
  if (k <= 0.03) return;
  out.fx.push({ key: "hole28", cw: 400, ch: 400, draw: (p) => {
    p.ell(200, 200, 192, 192, "#4a3626", 0);
    p.ell(200, 200, 158, 158, "#2e2118", 0);
    p.ell(200, 196, 112, 112, "#1d140e", 0);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2, d = 168 + (i % 3) * 14;
      p.ell(200 + Math.cos(a) * d, 200 + Math.sin(a) * d, 20 + (i % 4) * 6, 13 + (i % 3) * 5, i % 2 ? "#6e4f36" : "#7d5c3e", 0);
    }
  }, x, y: 0.03, z, w: 1.9 * k, h: 1.25 * k, flat: true });
  out.fx.push({ key: "mound28", cw: 300, ch: 200, draw: (p) => {
    p.poly([[18, 188], [78, 96], [150, 58], [224, 92], [284, 188]], "#6e4f36", 6);
    for (let i = 0; i < 16; i++) p.ell(52 + (i * 47) % 200, 92 + (i * 31) % 84, 13 + (i % 3) * 6, 9 + (i % 2) * 5, i % 2 ? "#7d5c3e" : "#543c28", 0);
  }, x: x + moundSide * 1.0 * k, y: 0.32 * k, z: z + 0.3, w: 1.2 * k, h: 0.64 * k });
};
const sparkle = (out: Stage, x: number, y: number, z: number, s: number, ph = 0) => {
  const k = 0.65 + 0.35 * Math.sin(ph * Math.PI * 2);
  out.fx.push({ key: "spark28", cw: 120, ch: 120, draw: (p) => {
    p.poly([[60, 4], [70, 50], [116, 60], [70, 70], [60, 116], [50, 70], [4, 60], [50, 50]], "#ffe98a", 4);
    p.ell(60, 60, 11, 11, "#fff6c8", 0);
  }, x, y, z, w: s * k, h: s * k, soft: true });
};
const impact = (out: Stage, x: number, y: number, z: number, s: number) => {
  out.fx.push({ key: "impact28", cw: 240, ch: 240, draw: (p) => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3;
      p.stroke([[120 + Math.cos(a) * 34, 120 + Math.sin(a) * 34], [120 + Math.cos(a) * 104, 120 + Math.sin(a) * 104]], 11, "#ffd23a");
    }
    p.ell(120, 120, 30, 30, "#fff3b0", 5);
  }, x, y, z, w: s, h: s, soft: true });
};
const ringHi = (out: Stage, x: number, y: number, z: number, w: number, t: number) => {
  const ph = q((t * 0.9) % 1, 16);
  out.fx.push({ key: `ring28_${ph}`, cw: 300, ch: 200, draw: (p) => {
    p.arc(150, 100, 118 + ph * 18, 72 + ph * 12, 0, 360, 8, `rgba(255,210,58,${(0.95 - ph * 0.55).toFixed(2)})`);
  }, x, y, z, w, h: w * 0.66, soft: true });
};

// ---------------- artefak (kartu fx 300x300, pusat 150,150) ----------------
type Art = "gelangEmas" | "cincin" | "manikEmas" | "gerabah" | "shardIndia" | "beliung" | "perunggu" | "besi" | "gelangKaca" | "manikWarna" | "tulang" | "tengkorak";
const drawArt = (p: Pen, kind: Art) => {
  if (kind === "gelangEmas") {
    p.arc(150, 150, 92, 92, 0, 360, 34, "#e8b81f");
    p.arc(150, 150, 92, 92, 200, 320, 12, "#fff0a0");
    p.arc(150, 150, 108, 108, 0, 360, 6, "#8a6410");
    p.arc(150, 150, 76, 76, 0, 360, 6, "#8a6410");
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; p.ell(150 + Math.cos(a) * 92, 150 + Math.sin(a) * 92, 13, 13, "#f7d24a", 4); }
  } else if (kind === "cincin") {
    p.arc(150, 168, 66, 66, 0, 360, 26, "#e8b81f");
    p.arc(150, 168, 66, 66, 210, 310, 10, "#fff0a0");
    p.poly([[150, 34], [188, 78], [150, 116], [112, 78]], "#7fd4e8", 6);
    p.stroke([[112, 78], [188, 78]], 5, "#3a7a94");
  } else if (kind === "manikEmas" || kind === "manikWarna") {
    const cols = kind === "manikEmas" ? ["#e8b81f", "#f7d24a", "#d9a41a"] : ["#c2453a", "#2f7fc4", "#3fae6a", "#e8e2d2", "#7b5ac9"];
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (0.08 + (i / 10) * 0.84);
      const x = 150 - Math.cos(a) * 108, y = 66 + Math.sin(a) * 150;
      p.ell(x, y, 21, 21, cols[i % cols.length], 5);
      p.ell(x - 6, y - 6, 6, 6, "rgba(255,255,255,0.85)", 0);
    }
    p.arc(150, 66, 108, 150, 0, 180, 5, "#5c4630");
  } else if (kind === "gerabah") {
    const body: [number, number][] = [[104, 52], [196, 52], [206, 96], [244, 168], [228, 252], [176, 284], [124, 284], [72, 252], [56, 168], [94, 96]];
    p.poly(body, "#a85f3f", 7);
    p.ell(150, 52, 48, 15, "#6e3c26", 6);
    p.ell(150, 52, 36, 10, "#3c2416", 0);
    // motif geometris khas Buni: pita segitiga + garis zigzag
    p.clip(body, () => {
      p.poly([[40, 138], [260, 138], [260, 196], [40, 196]], "#8c4c30", 0);
      for (let i = 0; i < 6; i++) {
        const x = 58 + i * 34;
        p.poly([[x, 190], [x + 17, 144], [x + 34, 190]], "#e8c898", 4);
        p.poly([[x + 8, 190], [x + 17, 162], [x + 26, 190]], "#5c3420", 0);
      }
      const zz: [number, number][] = [];
      for (let i = 0; i <= 10; i++) zz.push([52 + i * 20, i % 2 ? 222 : 240]);
      p.stroke(zz, 7, "#e8c898");
      p.stroke([[52, 116], [248, 116]], 6, "#e8c898");
      p.poly([[86, 84], [112, 84], [100, 268], [76, 240]], "rgba(255,226,190,0.28)", 0);
    });
  } else if (kind === "shardIndia") {
    const shard: [number, number][] = [[62, 84], [150, 48], [240, 78], [252, 170], [196, 256], [104, 262], [52, 186]];
    p.poly(shard, "#7a4a34", 7);
    p.clip(shard, () => {
      // rouletted ware: deretan titik-titik kecil dicap melingkar
      for (let row = 0; row < 5; row++) for (let i = 0; i < 9; i++) {
        const x = 70 + i * 21 + (row % 2) * 10, y = 96 + row * 34;
        p.ell(x, y, 5.5, 5.5, "#3c2416", 0);
        p.arc(x, y, 9, 9, 0, 360, 3, "rgba(232,200,152,0.7)");
      }
      p.stroke([[52, 76], [252, 76]], 8, "#e8c898");
      p.poly([[78, 70], [104, 62], [92, 250], [66, 210]], "rgba(255,226,190,0.25)", 0);
    });
    p.stroke([[62, 84], [104, 262]], 6, "#c99872"); // tepi patahan terang
  } else if (kind === "beliung") {
    p.poly([[96, 44], [204, 44], [188, 196], [168, 262], [132, 262], [112, 196]], "#7d8478", 7);
    p.poly([[112, 196], [188, 196], [168, 262], [132, 262]], "#a8b09c", 0);
    p.stroke([[132, 262], [168, 262]], 10, "#e8ecdc");
    p.poly([[116, 60], [140, 60], [128, 190], [112, 180]], "rgba(255,255,255,0.35)", 0);
    p.stroke([[96, 92], [204, 92]], 6, "#565e50");
  } else if (kind === "perunggu") {
    // kapak corong perunggu
    p.poly([[104, 40], [196, 40], [186, 130], [228, 238], [72, 238], [114, 130]], "#9a7a3a", 7);
    p.ell(150, 42, 46, 14, "#5c4a22", 6);
    p.stroke([[80, 226], [220, 226]], 12, "#c9a45c");
    p.poly([[122, 58], [146, 58], [128, 210], [104, 196]], "rgba(255,240,190,0.4)", 0);
    p.ell(196, 150, 16, 26, "rgba(90,140,110,0.55)", 0); // patina kehijauan
    p.ell(104, 186, 13, 20, "rgba(90,140,110,0.45)", 0);
  } else if (kind === "besi") {
    p.poly([[150, 30], [186, 130], [168, 196], [132, 196], [114, 130]], "#4c5258", 7);
    p.poly([[150, 44], [168, 130], [156, 188], [144, 188], [134, 128]], "rgba(220,232,240,0.4)", 0);
    p.poly([[132, 196], [168, 196], [162, 272], [138, 272]], "#6e4f36", 6);
    p.stroke([[128, 216], [172, 216]], 8, "#8a6410");
    p.ell(120, 150, 10, 18, "rgba(150,84,44,0.6)", 0); // karat
  } else if (kind === "gelangKaca") {
    p.arc(150, 150, 94, 94, 0, 360, 30, "rgba(70,170,150,0.75)");
    p.arc(150, 150, 94, 94, 195, 315, 11, "rgba(230,255,248,0.9)");
    p.arc(150, 150, 110, 110, 0, 360, 5, "#2a5c4e");
    p.arc(150, 150, 78, 78, 0, 360, 5, "#2a5c4e");
  } else if (kind === "tulang") {
    p.line([[66, 226], [226, 82]], "#e8e0cc", 34);
    for (const [x, y] of [[52, 212], [80, 240], [212, 68], [240, 96]] as const) p.ell(x, y, 27, 27, "#efe6d2", 6);
    p.line([[96, 248], [240, 150]], "#ddd2b8", 24);
    for (const [x, y] of [[84, 238], [108, 262], [228, 138], [252, 162]] as const) p.ell(x, y, 20, 20, "#e8e0cc", 5);
  } else { // tengkorak sederhana, hormat, tanpa detail seram
    p.ell(150, 132, 88, 96, "#efe6d2", 7);
    p.poly([[104, 206], [196, 206], [188, 262], [112, 262]], "#e8e0cc", 6);
    p.ell(116, 140, 21, 25, "#3c3428", 0);
    p.ell(184, 140, 21, 25, "#3c3428", 0);
    p.poly([[150, 168], [164, 198], [136, 198]], "#3c3428", 0);
    for (let i = 0; i < 4; i++) p.stroke([[122 + i * 19, 222], [122 + i * 19, 254]], 5, "#b8ab8c");
    p.arc(150, 96, 70, 56, 200, 330, 8, "rgba(255,255,255,0.7)");
  }
};
const art = (out: Stage, kind: Art, x: number, y: number, z: number, s = 0.55, rot = 0) => {
  out.fx.push({ key: `art28_${kind}`, cw: 300, ch: 300, draw: (p) => drawArt(p, kind), x, y, z, w: s, h: s, rot });
};
/** perahu layar dagang kuno: lambung kayu, layar segitiga, muatan gerabah */
const perahu = (out: Stage, x: number, y: number, z: number, s: number, bob: number) => {
  out.fx.push({ key: "perahu28", cw: 600, ch: 420, draw: (p) => {
    p.stroke([[300, 36], [300, 300]], 13, "#5c4630"); // tiang
    p.poly([[312, 48], [312, 262], [478, 262]], "#e8e0cc", 7); // layar besar
    p.poly([[288, 74], [288, 262], [168, 262]], "#d9c8a4", 7); // layar kecil
    p.stroke([[312, 110], [420, 200]], 5, "rgba(140,110,70,0.6)");
    p.stroke([[312, 170], [452, 240]], 5, "rgba(140,110,70,0.6)");
    p.poly([[70, 300], [530, 300], [472, 372], [140, 372]], "#7a5232", 8); // lambung
    p.poly([[70, 300], [530, 300], [512, 326], [92, 326]], "#96683e", 0);
    p.stroke([[140, 372], [472, 372]], 9, "#4c3420");
    for (const gx of [196, 262, 372, 432]) { // gerabah muatan di geladak
      p.ell(gx, 282, 27, 24, "#a85f3f", 5);
      p.ell(gx, 260, 13, 7, "#6e3c26", 4);
    }
    p.poly([[300, 36], [356, 52], [300, 70]], "#c2453a", 5); // bendera kecil tanpa lambang
  }, x, y: y + bob, z, w: s, h: s * 0.7 });
};
const candi = (out: Stage, x: number, y: number, z: number, s: number, alpha: number) => {
  out.fx.push({ key: `candi28_${q(alpha, 10)}`, cw: 400, ch: 420, draw: (p) => {
    const col = `rgba(92,84,96,${alpha.toFixed(2)})`;
    p.poly([[60, 400], [340, 400], [316, 330], [84, 330]], col, 0);
    p.poly([[96, 330], [304, 330], [282, 262], [118, 262]], col, 0);
    p.poly([[130, 262], [270, 262], [252, 198], [148, 198]], col, 0);
    p.poly([[162, 198], [238, 198], [226, 140], [174, 140]], col, 0);
    p.poly([[186, 140], [214, 140], [200, 62]], col, 0);
    p.poly([[182, 400], [218, 400], [214, 344], [186, 344]], `rgba(40,36,48,${alpha.toFixed(2)})`, 0);
  }, x, y, z, w: s, h: s * 1.05, soft: true });
};
const kotak = (out: Stage, x: number, y: number, z: number, s: number, openK = 0) => {
  const ok = q(openK, 10);
  out.fx.push({ key: `kotak28_${ok}`, cw: 340, ch: 260, draw: (p) => {
    p.poly([[40, 110], [300, 110], [300, 236], [40, 236]], "#8a6a44", 7);
    p.poly([[40, 110], [300, 110], [300, 142], [40, 142]], "#a8845a", 0);
    p.stroke([[40, 186], [300, 186]], 6, "#6e5232");
    const lift = ok * 74;
    p.poly([[32, 110 - lift], [308, 110 - lift], [308, 82 - lift], [32, 82 - lift]], "#96683e", 7);
    if (ok > 0.15) { p.ell(120, 104 - lift * 0.4, 30, 20, "#a85f3f", 5); p.arc(226, 100 - lift * 0.4, 24, 24, 0, 360, 11, "#e8b81f"); }
  }, x, y, z, w: s, h: s * 0.76 });
};
const mark = (out: Stage, kind: "q" | "check", x: number, y: number, z: number, s = 0.5) => {
  out.fx.push({ key: `mark28${kind}`, cw: 200, ch: 200, draw: (p) => {
    if (kind === "check") {
      p.ell(100, 100, 84, 84, "#2f9e5f", 7);
      p.stroke([[52, 104], [86, 138], [150, 62]], 20, "#ffffff");
    } else {
      p.ell(100, 100, 84, 84, "#ffd23a", 7);
      const g = p.g; g.fillStyle = "#241726"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = "900 128px Poppins, Arial, sans-serif"; g.fillText("?", 100, 106);
    }
  }, x, y, z, w: s, h: s });
};
/** patok + tali pembatas situs; broken=true tali putus menjuntai */
const patokTali = (out: Stage, x: number, z: number, broken: boolean) => {
  out.fx.push({ key: `patok28_${broken ? 1 : 0}`, cw: 640, ch: 220, draw: (p) => {
    for (const px of [70, 320, 570]) {
      p.poly([[px - 13, 214], [px + 13, 214], [px + 9, 66], [px - 9, 66]], "#8a6a44", 6);
      p.poly([[px - 20, 66], [px + 20, 66], [px + 20, 44], [px - 20, 44]], "#c2453a", 5);
    }
    if (!broken) {
      p.stroke([[70, 58], [195, 104], [320, 58]], 9, "#e8e2d2");
      p.stroke([[320, 58], [445, 104], [570, 58]], 9, "#e8e2d2");
    } else {
      p.stroke([[70, 58], [195, 104], [320, 58]], 9, "#e8e2d2");
      p.stroke([[320, 58], [392, 128], [408, 196]], 9, "#e8e2d2"); // putus menjuntai
      p.stroke([[570, 58], [512, 120], [500, 184]], 9, "#e8e2d2");
    }
  }, x, y: 0.42, z, w: 3.4, h: 1.17 });
};
const pecahan = (out: Stage, x: number, y: number, z: number, s: number, seed: number) => {
  out.fx.push({ key: `pecah28_${seed % 3}`, cw: 300, ch: 200, draw: (p) => {
    const cols = ["#a85f3f", "#8c4c30", "#96683e"];
    for (let i = 0; i < 7; i++) {
      const px = 40 + ((i * 67 + seed * 31) % 220), py = 60 + ((i * 43 + seed * 17) % 100);
      p.poly([[px, py], [px + 44, py + 10], [px + 30, py + 38], [px - 8, py + 28]], cols[i % 3], 5);
      p.stroke([[px + 6, py + 16], [px + 34, py + 20]], 4, "#e8c898");
    }
  }, x, y, z, w: s, h: s * 0.66 });
};

/** ayunan cangkul natural: angkat pelan (0-.4), hujam cepat ease-in
 * (.4-.58), diam di tanah (.58-.72), cungkil/angkat (.72-1). k=0 overhead,
 * k=1 bilah di tanah. Tanah muncrat TEPAT sesudah s=0.58 (dirtBurst). */
const swingK = (t: number, speed = 0.85) => {
  const s = ((t * speed) % 1 + 1) % 1;
  if (s < 0.4) return 0.55 * (1 - ramp(s, 0, 0.4));
  if (s < 0.58) { const u = (s - 0.4) / 0.18; return u * u; }
  if (s < 0.72) return 1;
  return 1 - ramp(s, 0.72, 0.28) * 0.45;
};
const dirtBurst = (out: Stage, t: number, speed: number, x: number, z: number, k = 1) => {
  const s = ((t * speed) % 1 + 1) % 1;
  const age = (s - 0.58) / speed; // detik sejak bilah kena tanah
  if (age < 0 || age > 0.6) return;
  for (let i = 0; i < 16; i++) {
    const a = i * 2.39996, sp = (0.35 + ((i * 37) % 10) / 14) * k;
    const vx = Math.cos(a) * sp * 0.55, vz = Math.sin(a) * sp * 0.3, vy = (1.5 + ((i * 53) % 10) / 6) * k;
    const px = x + vx * age, py = 0.06 + vy * age - 3.4 * age * age, pz = z + vz * age;
    if (py < 0.02) continue;
    const sz = (0.045 + ((i * 29) % 5) * 0.014) * k;
    out.fx.push({ key: "dirt28", cw: 60, ch: 60, draw: (p) => p.ell(30, 30, 14, 10, i % 3 ? "#6e4f36" : "#4a3626", 3),
      x: px, y: py, z: pz, w: sz, h: sz * 0.8, soft: true });
  }
  // debu tanah membubung di titik kena
  const dk = Math.min(1, age / 0.35);
  out.fx.push({ key: "dust28", cw: 200, ch: 120, draw: (p) => {
    p.ell(100, 78, 72, 34, "rgba(150,122,88,0.5)", 0); p.ell(66, 62, 42, 26, "rgba(170,142,104,0.45)", 0); p.ell(136, 64, 46, 28, "rgba(140,112,80,0.45)", 0);
  }, x, y: 0.16 + dk * 0.22, z: z + 0.05, w: (0.55 + dk * 0.75) * k, h: (0.34 + dk * 0.4) * k, soft: true });
};

/** staging per beat; peta 1:1 baris naskah -> adegan. Tokoh menghadap
 *  subjek baris itu (titik gali/lapak/meja/perahu), bukan ke kamera. */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const f = Math.round(t * FPS);
  const { u } = beatLocal(f);
  const sway = Math.sin(t * 1.7) * 1.3;

  if (id === 1) {
    // HOOK: cangkul kena emas di sawah — bilah menghujam titik gali,
    // gelang emas berkilau muncul di tanah, penggali kaget.
    hole(out, DIG[0], DIG[2], 0.85);
    const k = swingK(t + 0.42, 0.7);
    penggali(out, cam, DIG[0] - 0.85, DIG[2] + 0.35, { mode: "stand", expr: k > 0.8 ? "shock" : "stern", prop: ["cangkul", k],
      facing: 1, look: 1, tilt: -3 + k * 15, blink: lidAt(t, 11) }, 1.0);
    const rev = ramp(u, 0.25, 0.5);
    if (rev > 0.05) {
      art(out, "gelangEmas", DIG[0] + 0.18, 0.16 + rev * 0.3, DIG[2] + 0.42, 0.52 + rev * 0.48, -0.25);
      sparkle(out, DIG[0] + 0.18, 0.78, DIG[2] + 0.5, 0.58, t * 1.3);
      sparkle(out, DIG[0] - 0.25, 0.4, DIG[2] + 0.55, 0.3, t * 1.3 + 0.5);
    }
    dirtBurst(out, t + 0.42, 0.7, DIG[0] + 0.05, DIG[2] + 0.35, 1.15);
  } else if (id === 2) {
    // Aerial Babelan Bekasi 1958: kampung + petak sawah + parit, warga
    // berjalan di pematang menuju sawahnya.
    const k = ramp(u, 0, 0.9);
    penggali(out, cam, -1.9 + k * 1.6, 5.6 - k * 1.4, { mode: "stroll", phase: (t * 1.8) % 1, expr: "neutral", prop: ["cangkul", 0.12],
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 11) }, 0.95);
    warga(out, cam, 1, 2.8 - k * 0.9, 1.2 + k * 0.8, { mode: "stroll", phase: (t * 1.7 + 0.4) % 1, expr: "neutral",
      facing: -1, look: -1, tilt: -3, blink: lidAt(t, 21) }, 0.92, true);
    warga(out, cam, 4, -3.4, 0.6, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2 + sway, blink: lidAt(t, 24) }, 0.9);
  } else if (id === 3) {
    // Menggali parit seperti biasa: cangkul berayun ritmis ke tanah
    // pematang, tanah beterbangan tiap hujaman, air parit mengalir.
    hole(out, DIG[0], DIG[2], 0.4 + u * 0.4);
    const k = swingK(t + 0.3, 0.9);
    penggali(out, cam, DIG[0] - 0.85, DIG[2] + 0.35, { mode: "stand", expr: "stern", prop: ["cangkul", k],
      facing: 1, look: 1, tilt: -3 + k * 15, blink: lidAt(t, 11) }, 1.0);
    dirtBurst(out, t + 0.3, 0.9, DIG[0] + 0.05, DIG[2] + 0.35, 1);
    warga(out, cam, 0, -2.3, 5.2, { mode: "stroll", phase: (t * 1.8) % 1, expr: "neutral", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 20) }, 0.92);
  } else if (id === 4) {
    // Cangkul menghantam benda keras: ayunan berhenti mendadak di titik
    // gali, burst benturan + getar, penggali terkejut mundur sedikit.
    hole(out, DIG[0], DIG[2], 0.8);
    const hit = ramp(u, 0.3, 0.14);
    const k = u < 0.3 ? ramp(u, 0.05, 0.25) : 1 - ramp(u, 0.44, 0.3) * 0.45;
    penggali(out, cam, DIG[0] - 0.85 - hit * 0.14, DIG[2] + 0.35, { mode: "stand", expr: hit > 0.4 ? "shock" : "stern", prop: ["cangkul", k],
      facing: 1, look: 1, tilt: -3 + k * 15 - hit * 4, blink: lidAt(t, 11) }, 1.0);
    if (u > 0.3 && u < 0.78) impact(out, DIG[0] - 0.05, 0.34, DIG[2] + 0.45, 0.85 - ramp(u, 0.5, 0.28) * 0.35);
    // benda keras samar di dalam tanah: tepi gerabah/emas mengintip
    art(out, "gelangEmas", DIG[0] + 0.12, 0.2, DIG[2] + 0.4, 0.4, -0.3);
    if (hit > 0.5) mark(out, "q", DIG[0] - 1.0, 2.35, DIG[2] + 0.35, 0.44);
  } else if (id === 5) {
    // Digali pelan-pelan: cangkul kecil-kecil, tulang + gelang emas
    // muncul bertahap dari lubang yang sama.
    hole(out, DIG[0], DIG[2], 0.95);
    const k = 0.35 + swingK(t, 0.62) * 0.6;
    penggali(out, cam, DIG[0] - 0.8, DIG[2] + 0.4, { mode: "stand", expr: "shock", prop: ["cangkul", k],
      facing: 1, look: 1, tilt: 9, headTilt: 5, blink: lidAt(t, 11) }, 1.0);
    const rev = ramp(u, 0.15, 0.7);
    art(out, "tulang", DIG[0] - 0.28, 0.14 + rev * 0.3, DIG[2] + 0.48, 0.55 + rev * 0.35, 0.15);
    art(out, "gelangEmas", DIG[0] + 0.42, 0.16 + rev * 0.34, DIG[2] + 0.5, 0.42 + rev * 0.3, -0.2);
    if (rev > 0.5) sparkle(out, DIG[0] + 0.42, 0.78, DIG[2] + 0.58, 0.36, t * 1.2);
    dirtBurst(out, t, 0.62, DIG[0] + 0.05, DIG[2] + 0.4, 0.6);
  } else if (id === 6) {
    // Kabar menyebar: warga dari berbagai arah datang bawa cangkul
    // menuju titik gali.
    hole(out, DIG[0], DIG[2], 1);
    art(out, "gelangEmas", DIG[0] + 0.2, 0.42, DIG[2] + 0.45, 0.55, -0.2);
    sparkle(out, DIG[0] + 0.2, 0.85, DIG[2] + 0.52, 0.4, t * 1.2);
    penggali(out, cam, DIG[0] - 0.95, DIG[2] + 0.5, { mode: "stand", expr: "nervous", prop: ["cangkul", 0.15], facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 11) }, 0.97);
    const starts: [number, number][] = [[-3.6, 6.4], [3.9, 6.0], [-3.0, 1.2], [3.6, 1.4], [0.2, 7.8], [-4.0, 3.8]];
    starts.forEach(([sx, sz], i) => {
      const k = ramp(u, i * 0.06, 0.8);
      const targets: [number, number][] = [[-0.7, 4.7], [2.7, 4.9], [-1.5, 3.3], [3.3, 3.5], [2.0, 5.7], [-2.5, 5.0]];
      const [tx, tz] = targets[i];
      const x = sx + (tx - sx) * k, z = sz + (tz - sz) * k;
      warga(out, cam, i, x, z, { mode: k < 0.97 ? "stroll" : "stand", phase: (t * 1.9 + i * 0.19) % 1, expr: "grin",
        prop: i % 2 ? ["cangkul", 0.12] : null, facing: x < DIG[0] ? 1 : -1, look: x < DIG[0] ? 1 : -1,
        tilt: x < DIG[0] ? 3 : -3, blink: lidAt(t, 20 + i) }, 0.94, x >= DIG[0]);
    });
  } else if (id === 7) {
    // Cincin, gelang, manik emas bermunculan: tiga lubang, temuan pop
    // bergantian sesuai urutan disebut + kilau.
    const spots: [number, number, Art][] = [[1.5, 2.1, "cincin"], [1.75, 3.6, "gelangEmas"], [1.45, 5.1, "manikEmas"]];
    spots.forEach(([x, z, kind], i) => {
      hole(out, x, z, 0.8, i === 1 ? 1 : -1);
      const rev = ramp(u, 0.12 + i * 0.26, 0.3);
      if (rev > 0.04) {
        art(out, kind, x + 0.15, 0.18 + rev * 0.42, z + 0.45, 0.4 + rev * 0.34, i === 1 ? -0.2 : 0.1);
        if (rev > 0.6) sparkle(out, x + 0.15, 0.95, z + 0.52, 0.36, t * 1.3 + i * 0.4);
      }
      const k = swingK(t + i * 0.33, 0.8);
      warga(out, cam, i * 2, x - 0.85, z + 0.55, { mode: "stand", expr: rev > 0.6 ? "grin" : "stern", prop: ["cangkul", k],
        facing: 1, look: 1, tilt: -3 + k * 14, blink: lidAt(t, 20 + i * 2) }, 0.95);
      dirtBurst(out, t + i * 0.33, 0.8, x + 0.05, z + 0.4, 0.85);
    });
  } else if (id === 8) {
    // Pasar Emas: lapak tepi kampung, jual beli temuan — gelang emas
    // berpindah dari penjual ke pembeli, koin/kain sebagai penukar.
    art(out, "gelangEmas", LAPAK[0] - 0.55, 1.12, LAPAK[2] + 0.55, 0.5, -0.15);
    art(out, "cincin", LAPAK[0] + 0.05, 1.08, LAPAK[2] + 0.55, 0.42, 0.1);
    art(out, "manikEmas", LAPAK[0] + 0.62, 1.1, LAPAK[2] + 0.55, 0.48, 0);
    sparkle(out, LAPAK[0] - 0.55, 1.55, LAPAK[2] + 0.62, 0.34, t * 1.2);
    const hand = ramp(u, 0.3, 0.45);
    warga(out, cam, 2, LAPAK[0] - 0.35, LAPAK[2] - 0.75, { mode: "stand", expr: "grin", prop: "serah", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 22) }, 0.96);
    warga(out, cam, 5, LAPAK[0] + 0.85, LAPAK[2] + 1.15, { mode: "stand", expr: "grin", prop: hand > 0.5 ? "serah" : null, facing: -1, look: -1, tilt: -3, blink: lidAt(t, 25) }, 0.95, true);
    if (hand > 0.05) art(out, "gelangEmas", LAPAK[0] + 0.25 + hand * 0.35, 1.32, LAPAK[2] + 0.35, 0.36, -0.2);
    warga(out, cam, 1, LAPAK[0] - 1.55, LAPAK[2] + 1.3, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2.5 + sway, blink: lidAt(t, 21) }, 0.93);
    warga(out, cam, 6, LAPAK[0] + 1.55, LAPAK[2] + 0.7, { mode: "stroll", phase: (t * 1.7) % 1, expr: "neutral", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 26) }, 0.92, true);
  } else if (id === 9) {
    // Arkeolog kaget BUKAN karena emas: emas berkilau di kiri diabaikan,
    // arkeolog menatap gerabah geometris di tanah galian.
    hole(out, DIG[0], DIG[2], 0.95);
    art(out, "gelangEmas", DIG[0] - 1.15, 0.4, DIG[2] + 0.55, 0.52, -0.2);
    sparkle(out, DIG[0] - 1.15, 0.85, DIG[2] + 0.62, 0.36, t * 1.2);
    art(out, "gerabah", DIG[0] + 0.35, 0.48, DIG[2] + 0.5, 0.78, 0.06);
    ringHi(out, DIG[0] + 0.35, 0.52, DIG[2] + 0.62, 1.15, t);
    arkeolog(out, cam, DIG[0] + 0.9, DIG[2] + 0.75, { mode: "stand", expr: "shock", prop: "tunjuk", facing: -1, look: -1, tilt: -4.5, blink: lidAt(t, 13) }, 0.99, true);
    penggali(out, cam, DIG[0] - 1.1, DIG[2] + 0.8, { mode: "stand", expr: "nervous", prop: ["cangkul", 0.12], facing: 1, look: 1, tilt: 3, blink: lidAt(t, 11) }, 0.95);
  } else if (id === 10) {
    // Lab: gerabah geometris di meja, kaca pembesar tepat di atas motif
    // segitiganya, arkeolog kedua mencatat.
    art(out, "gerabah", 0.45, 1.42, 0.95, 1.05, 0.04);
    ringHi(out, 0.45, 1.42, 1.08, 1.35, t);
    arkeolog(out, cam, -0.4, 1.55, { mode: "stand", expr: "shock", prop: "kaca", facing: 1, look: 1, tilt: 4, headTilt: 4, blink: lidAt(t, 13) }, 0.99);
    arkeolog2(out, cam, 1.05, 1.7, { mode: "stand", expr: "neutral", prop: "clipboard", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 14) }, 0.94, true);
  } else if (id === 11) {
    // Meja artefak: beliung, perunggu, besi, gelang kaca, manik-manik
    // berjejer; highlight berpindah sesuai urutan disebut.
    const items: [Art, number][] = [["beliung", -1.16], ["perunggu", -0.58], ["besi", 0], ["gelangKaca", 0.58], ["manikWarna", 1.16]];
    const idx = Math.min(4, Math.floor(u * 5));
    items.forEach(([kind, x], i) => {
      const lift = i === idx ? 0.14 : 0;
      art(out, kind, x, 1.32 + lift, 0.95, i === idx ? 0.72 : 0.6, i % 2 ? 0.05 : -0.05);
      if (i === idx) ringHi(out, x, 1.4, 1.08, 0.95, t);
    });
    arkeolog(out, cam, -1.38, 1.6, { mode: "stand", expr: "neutral", prop: "tunjuk", facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 13) }, 0.96);
    arkeolog2(out, cam, 1.42, 1.75, { mode: "stand", expr: "neutral", prop: "clipboard", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 14) }, 0.93, true);
  } else if (id === 12) {
    // Pecahan tembikar India (rouletted ware) close di meja lab,
    // arkeolog kaget — jauh sekali dari Bekasi.
    art(out, "shardIndia", 0.3, 1.45, 0.95, 1.15, -0.06);
    ringHi(out, 0.3, 1.45, 1.08, 1.45, t);
    sparkle(out, 0.85, 1.95, 1.05, 0.3, t * 1.1);
    arkeolog(out, cam, -0.65, 1.6, { mode: "stand", expr: "shock", prop: "kaca", facing: 1, look: 1, tilt: 4, headTilt: 3, blink: lidAt(t, 13) }, 0.99);
    arkeolog2(out, cam, 1.2, 1.8, { mode: "stand", expr: "shock", facing: -1, look: -1, tilt: -3.5, blink: lidAt(t, 14) }, 0.94, true);
  } else if (id === 13) {
    // Berdagang seberang lautan: perahu layar bermuatan gerabah
    // mendekati pantai, warga pesisir menyambut bawa manik/gerabah.
    const k = ramp(u, 0, 0.92);
    const bx = 5.2 - k * 4.4;
    perahu(out, bx, 1.28, -4.6 + k * 1.5, 4.6, Math.sin(t * 1.4) * 0.09);
    kuno(out, cam, -1.7, 3.4, { mode: "stand", expr: "grin", prop: "tunjuk", facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 15) }, 0.97);
    kuno2(out, cam, -0.7, 3.9, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2.5 + sway, blink: lidAt(t, 16) }, 0.93);
    art(out, "gerabah", -2.35, 0.42, 3.55, 0.72, 0.05);
    art(out, "manikWarna", -0.1, 0.3, 3.7, 0.55, 0);
  } else if (id === 14) {
    // Kebudayaan Buni ±400 SM: kampung pesisir kuno golden — gubuk,
    // aktivitas warga kuno, gerabah dijemur/dibuat.
    kuno(out, cam, -1.25, 3.2, { mode: "stand", expr: "neutral", prop: "dorong", facing: 1, look: 1, tilt: 4, blink: lidAt(t, 15) }, 0.98);
    art(out, "gerabah", -0.4, 0.44, 3.35, 0.8, 0.05);
    art(out, "gerabah", 0.35, 0.38, 3.5, 0.66, -0.06);
    kuno2(out, cam, 1.0, 3.7, { mode: "stroll", phase: (t * 1.6) % 1, expr: "neutral", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 16) }, 0.93, true);
    warga(out, cam, 3, 1.72, 4.4, { mode: "stand", expr: "neutral", facing: -1, look: -1, tilt: -2.5 + sway, blink: lidAt(t, 23) }, 0.9, true);
    perahu(out, -4.2, 1.15, -5.4, 3.6, Math.sin(t * 1.3) * 0.08);
  } else if (id === 15) {
    // Jauh sebelum Tarumanegara: kampung kuno hidup di depan, siluet
    // candi kerajaan baru muncul samar jauh di horizon belakangan.
    kuno(out, cam, -1.6, 3.3, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2.5 + sway, blink: lidAt(t, 15) }, 0.96);
    kuno2(out, cam, -0.6, 3.8, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2 + sway, blink: lidAt(t, 16) }, 0.92);
    art(out, "gerabah", -2.35, 0.42, 3.45, 0.74, 0.05);
    perahu(out, -3.2, 1.18, -5.0, 3.8, Math.sin(t * 1.3) * 0.08);
    const ck = ramp(u, 0.35, 0.55);
    if (ck > 0.04) candi(out, 6.8, 2.1, -13, 4.6, 0.14 + ck * 0.4);
  } else if (id === 16) {
    // Cross-section bekal kubur: lapisan tanah, kubur berisi tulang +
    // gerabah + perhiasan emas di sampingnya (hormat, skematis).
    const rev = ramp(u, 0.1, 0.7);
    art(out, "tengkorak", -1.55, 0.78, 0.5, 0.72, 0.1);
    art(out, "tulang", -0.45, 0.62, 0.5, 0.95, 0.12);
    art(out, "gerabah", 0.75, 0.72, 0.5, 0.78, 0.04);
    art(out, "gelangEmas", 1.65, 0.66, 0.52, 0.55, -0.15);
    art(out, "manikWarna", 0.05, 1.12, 0.52, 0.6, 0);
    if (rev > 0.4) ringHi(out, 0.1, 0.78, 0.66, 4.4, t);
  } else if (id === 17) {
    // Emas berdekatan tulang: close lapisan — gelang emas persis di
    // samping tulang, kilau menghubungkan keduanya.
    art(out, "tulang", -0.95, 0.72, 0.5, 1.15, 0.12);
    art(out, "gelangEmas", 0.35, 0.7, 0.52, 0.78, -0.15);
    art(out, "cincin", 0.82, 0.62, 0.52, 0.58, 0.1);
    sparkle(out, 0.35, 1.3, 0.62, 0.4, t * 1.2);
    ringHi(out, -0.25, 0.74, 0.66, 3.1, t);
  } else if (id === 18) {
    // Penggalian liar merusak situs: lubang acak di mana-mana, tanah
    // berantakan, gerabah pecah — ditampilkan sebagai kerusakan.
    const spots: [number, number, number][] = [[-2.6, 2.6, 0.9], [-0.7, 3.6, 1.05], [1.3, 2.8, 0.85], [3.1, 3.8, 1.0], [0.2, 5.2, 0.9], [2.6, 5.6, 0.8], [-2.2, 5.4, 0.85]];
    spots.forEach(([x, z, k], i) => {
      hole(out, x, z, k, i % 2 ? 1 : -1);
      if (i % 3 === 0) pecahan(out, x + 0.7, 0.22, z + 0.55, 0.85, i);
    });
    for (let i = 0; i < 4; i++) {
      const [x, z] = spots[i * 2 % spots.length];
      const k = swingK(t + i * 0.27, 1.0);
      warga(out, cam, i, x - 0.85, z + 0.55, { mode: "stand", expr: "stern", prop: ["cangkul", k],
        facing: 1, look: 1, tilt: -3 + k * 14, blink: lidAt(t, 20 + i) }, 0.93);
      dirtBurst(out, t + i * 0.27, 1.0, x + 0.05, z + 0.4, 0.9);
    }
    arkeolog(out, cam, -2.65, 4.6, { mode: "stand", expr: "nervous", prop: "tunjuk", facing: 1, look: 1, tilt: 3.5, blink: lidAt(t, 13) }, 0.95);
  } else if (id === 19) {
    // Temuan dijual dan hilang: kotak temuan diangkut pergi dari lapak,
    // artefak di meja berkurang, pecahan tercerai di tanah.
    const gone = ramp(u, 0.25, 0.6);
    if (gone < 0.55) art(out, "gelangEmas", LAPAK[0] - 0.55, 1.12, LAPAK[2] + 0.55, 0.5, -0.15);
    if (gone < 0.8) art(out, "gerabah", LAPAK[0] + 0.1, 1.18, LAPAK[2] + 0.55, 0.58, 0.05);
    art(out, "manikWarna", LAPAK[0] + 0.68, 1.1, LAPAK[2] + 0.55, 0.46, 0);
    kotak(out, LAPAK[0] + 0.4 + gone * 0.95, 0.42, LAPAK[2] + 1.15 + gone * 0.55, 0.95, 0.25);
    warga(out, cam, 5, LAPAK[0] + 1.05 + gone * 0.95, LAPAK[2] + 1.3 + gone * 0.55,
      { mode: "stroll", phase: (t * 1.8) % 1, expr: "neutral", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 25) }, 0.94);
    warga(out, cam, 2, LAPAK[0] - 0.35, LAPAK[2] - 0.75, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2.5 + sway, blink: lidAt(t, 22) }, 0.95);
    pecahan(out, LAPAK[0] - 1.3, 0.2, LAPAK[2] + 1.5, 0.95, 2);
    pecahan(out, LAPAK[0] + 0.6, 0.18, LAPAK[2] + 2.1, 0.8, 5);
  } else if (id === 20) {
    // Sisa temuan disimpan & diteliti: kotak arsip terbuka di meja lab,
    // gerabah diteliti kaca pembesar, rak rapi di belakang (world).
    kotak(out, -1.15, 1.18, 0.95, 1.0, ramp(u, 0.1, 0.5));
    art(out, "gerabah", 0.35, 1.4, 0.95, 0.95, 0.04);
    art(out, "gelangKaca", 1.3, 1.3, 0.95, 0.58, 0);
    art(out, "beliung", 1.95, 1.32, 0.95, 0.6, 0.05);
    arkeolog(out, cam, -0.55, 1.6, { mode: "stand", expr: "neutral", prop: "kaca", facing: 1, look: 1, tilt: 4, headTilt: 4, blink: lidAt(t, 13) }, 0.98);
    arkeolog2(out, cam, 1.15, 1.85, { mode: "stand", expr: "neutral", prop: "clipboard", facing: -1, look: -1, tilt: -3, blink: lidAt(t, 14) }, 0.93, true);
  } else if (id === 21) {
    // Kampung sawah biasa menyimpan bab awal sejarah: wide golden,
    // warga jalan pematang, kilau kecil samar di titik gali.
    const k = ramp(u, 0, 0.9);
    penggali(out, cam, -2.4 + k * 2.2, 5.8 - k * 1.6, { mode: "stroll", phase: (t * 1.7) % 1, expr: "neutral", prop: ["cangkul", 0.12],
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 11) }, 0.94);
    warga(out, cam, 1, 2.6, 2.2, { mode: "stand", expr: "neutral", facing: -1, look: -1, tilt: -2.5 + sway, blink: lidAt(t, 21) }, 0.92, true);
    warga(out, cam, 4, -2.9, 1.4, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2 + sway, blink: lidAt(t, 24) }, 0.9);
    hole(out, DIG[0], DIG[2], 0.7);
    sparkle(out, DIG[0] + 0.15, 0.5, DIG[2] + 0.45, 0.34, t * 0.9);
  } else if (id === 22) {
    // Komunitas pesisir terhubung dunia: tukar barang di pantai —
    // gerabah/manik lokal bertukar pecahan tembikar dari perahu.
    perahu(out, 0.55, 1.22, -4.6, 4.2, Math.sin(t * 1.35) * 0.09);
    const hand = ramp(u, 0.25, 0.5);
    kuno(out, cam, -0.85, 3.3, { mode: "stand", expr: "grin", prop: "serah", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 15) }, 0.97);
    pedagang(out, cam, 0.75, 3.55, { mode: "stand", expr: "grin", prop: hand > 0.45 ? "serah" : null, facing: -1, look: -1, tilt: -3, blink: lidAt(t, 17) }, 0.96, true);
    art(out, "manikWarna", -0.35 + hand * 0.5, 1.28, 3.62, 0.44, 0);
    art(out, "shardIndia", 0.35 - hand * 0.45, 1.22, 3.66, 0.5, -0.05);
    art(out, "gerabah", -1.85, 0.42, 3.5, 0.74, 0.05);
    kuno2(out, cam, -2.5, 4.1, { mode: "stand", expr: "neutral", facing: 1, look: 1, tilt: 2.5 + sway, blink: lidAt(t, 16) }, 0.92);
  } else if (id === 23) {
    // Dikira harta karun, ternyata bukti perdagangan: emas kecil di
    // tanah, gerabah + pecahan India lebih menonjol dengan highlight.
    hole(out, DIG[0], DIG[2], 0.9);
    art(out, "gelangEmas", DIG[0] - 0.55, 0.34, DIG[2] + 0.5, 0.46, -0.2);
    sparkle(out, DIG[0] - 0.55, 0.72, DIG[2] + 0.57, 0.3, t * 1.1);
    art(out, "gerabah", DIG[0] + 0.35, 0.48, DIG[2] + 0.52, 0.85, 0.05);
    art(out, "shardIndia", DIG[0] + 1.0, 0.42, DIG[2] + 0.55, 0.66, -0.06);
    ringHi(out, DIG[0] + 0.65, 0.55, DIG[2] + 0.66, 1.45, t);
    arkeolog(out, cam, DIG[0] - 1.35, DIG[2] + 0.55, { mode: "stand", expr: "grin", prop: "tunjuk", facing: 1, look: 1, tilt: 4, blink: lidAt(t, 13) }, 0.98);
  } else if (id === 24) {
    // Situs menunggu perlindungan resmi: lubang-lubang tersisa, patok
    // tali pembatas putus, arkeolog + warga menatap sawah golden.
    hole(out, DIG[0], DIG[2], 0.95);
    hole(out, -1.6, 4.4, 0.8, -1);
    hole(out, 2.9, 4.7, 0.85, 1);
    pecahan(out, 0.1, 0.2, 4.9, 0.9, 3);
    patokTali(out, 0.35, 2.35, true);
    arkeolog(out, cam, -1.15, 3.6, { mode: "stand", expr: "nervous", prop: "clipboard", facing: 1, look: 1, tilt: 3, headTilt: 3, blink: lidAt(t, 13) }, 0.97);
    penggali(out, cam, 1.95, 3.9, { mode: "stand", expr: "nervous", prop: ["cangkul", 0.1], facing: -1, look: -1, tilt: -3, blink: lidAt(t, 11) }, 0.95, true);
  } else if (id === 25) {
    // Slogan: kampung + sawah golden, warga & arkeolog tenang menghadap
    // sawah/titik gali (bukan barisan ke kamera), kilau emas kecil.
    hole(out, DIG[0], DIG[2], 0.75);
    art(out, "gelangEmas", DIG[0] + 0.15, 0.4, DIG[2] + 0.45, 0.5, -0.2);
    sparkle(out, DIG[0] + 0.15, 0.82, DIG[2] + 0.52, 0.38, t * 1.1);
    penggali(out, cam, -0.75, 4.3, { mode: "stand", expr: "relief", prop: ["cangkul", 0.1], facing: 1, look: 1, tilt: 2.5 + sway * 0.7, blink: lidAt(t, 11) }, 0.97);
    arkeolog(out, cam, 0.35, 4.65, { mode: "stand", expr: "relief", prop: "clipboard", facing: 1, look: 1, tilt: 2.2, blink: lidAt(t, 13) }, 0.96);
    warga(out, cam, 1, 1.6, 5.0, { mode: "stand", expr: "neutral", facing: -1, look: -1, tilt: -2.2 + sway * 0.7, blink: lidAt(t, 21) }, 0.93, true);
    warga(out, cam, 4, -1.95, 4.9, { mode: "stand", expr: "smile_closed", facing: 1, look: 1, tilt: 2 + sway * 0.7, blink: lidAt(t, 24) }, 0.92);
  }
  return out;
};
export { FPS };
