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

// ---------------- tokoh Ep.32 Sampah Jadi Emas Semarang ----------------
// AUDIT TARGET: karung/botol/kaleng/kardus NEMPEL tangan (prop kartu toon);
// timbangan jarum BERGERAK saat karung naik platform; petugas menulis di
// buku meja (pulpen menyentuh halaman, garis bertambah); serah karung dua
// tangan bertemu di mulut karung; pilah: botol tangan masuk wadah warna;
// emas batangan di telapak; nol label atas, tokoh tajam (DOF kecil).
const SUMARNI: Outfit = { jacket: "#2f7a6e", dress: "#3f8a7a", sash: "#e8c45a", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", hijab: "#f2e3c2", skin: "#a8744e", gamis: true };
const PETUGAS: Outfit = { jacket: "#3f6fb5", pants: "#37404d", boots: "#2b2b33", hat: "cap", cap: "#2f7a5a", skin: "#c99067", belt: null };
const ANAK32: Outfit = { jacket: "#d9a441", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#c2453a", skin: "#c99067", build: "kid", belt: null };
const IBU_O: Outfit[] = [
  { jacket: "#b5653f", dress: "#c97a52", sash: "#e8c45a", pants: "#4a3b2a", boots: "#4a3426", hat: "hair", hair: "#2a201a", hijab: "#e8b4c2", skin: "#c99067", gamis: true },
  { jacket: "#5a6fb5", dress: "#6e84c9", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#f5c9a0", gamis: true },
  { jacket: "#7a9a52", dress: "#8cab5e", sash: "#f7e8ee", pants: "#3b4530", boots: "#4a3426", hat: "hair", hair: "#2a201a", hijab: "#b8d4e8", skin: "#a8744e", gamis: true },
  { jacket: "#c2a24a", dress: "#d9b45e", pants: "#5a4a2a", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#c99067", gamis: true },
  { jacket: "#8c5a8a", dress: "#a06ea0", sash: "#e8c45a", pants: "#4a3b4e", boots: "#4a3426", hat: "hair", hair: "#2a201a", hijab: "#d9c2e8", skin: "#a8744e", gamis: true },
  { jacket: "#3f7a6e", dress: "#4c8a7a", sash: "#f2e3c2", pants: "#37404d", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#a8744e", gamis: true },
];
const BAPAK_O: Outfit[] = [
  { jacket: "#5d7a3a", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#37404d", skin: "#a8744e", belt: null },
  { jacket: "#b5653f", pants: "#4a4a3a", boots: "#4a3426", hat: "hair", hair: "#241a14", skin: "#c99067", belt: null },
  { jacket: "#3f6fb5", pants: "#37404d", boots: "#2b2b33", hat: "hair", hair: "#2a201a", skin: "#a8744e", belt: null },
  { jacket: "#8c6a3a", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#a84a3a", skin: "#c99067", belt: null },
];

type Who2 = { i: number; o: Outfit; okey: string };
const addPerson = (out: Stage, cam: CamInfo, who: Who2, x: number, y: number, z: number, fo: FrontOpts, scale = 1, mirror = false) => {
  out.places.push({ ...person(cam, who, x, y, z, { side: false, mirror: false }, fo, {}, scale), mirror });
  blob(out, x, y, z, scale);
};
const sumarni = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.96, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 71, o: SUMARNI, okey: "sumarni" }, x, y, z, fo, scale, mirror);
const petugas = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.98, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 72, o: PETUGAS, okey: "petugas32" }, x, y, z, fo, scale, mirror);
const anak = (out: Stage, cam: CamInfo, x: number, z: number, fo: FrontOpts, scale = 0.76, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 74, o: ANAK32, okey: "anak32" }, x, y, z, fo, scale, mirror);
const ibu = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.94, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 80 + v, o: IBU_O[v % IBU_O.length], okey: "ibu32_" + (v % IBU_O.length) }, x, y, z, fo, scale, mirror);
const bapak = (out: Stage, cam: CamInfo, v: number, x: number, z: number, fo: FrontOpts, scale = 0.97, mirror = false, y = 0) =>
  addPerson(out, cam, { i: 100 + v, o: BAPAK_O[v % BAPAK_O.length], okey: "bapak32_" + (v % BAPAK_O.length) }, x, y, z, fo, scale, mirror);

// ---------------- properti fx Ep.32 ----------------
const sparkle = (out: Stage, x: number, y: number, z: number, s: number, ph = 0) => {
  const k = 0.65 + 0.35 * Math.sin(ph * Math.PI * 2);
  out.fx.push({ key: "spark32", cw: 120, ch: 120, draw: (p) => {
    p.poly([[60, 4], [70, 50], [116, 60], [70, 70], [60, 116], [50, 70], [4, 60], [50, 50]], "#ffe98a", 4);
    p.ell(60, 60, 11, 11, "#fff6c8", 0);
  }, x, y, z, w: s * k, h: s * k, soft: true });
};
const heart = (out: Stage, x: number, y: number, z: number, s: number, ph = 0) => {
  const k = 1 + Math.sin(ph * Math.PI * 2) * 0.08;
  out.fx.push({ key: "heart32", cw: 160, ch: 150, draw: (p) => {
    p.poly([[80, 138], [22, 78], [14, 44], [34, 16], [62, 16], [80, 38], [98, 16], [126, 16], [146, 44], [138, 78]], "#c2453a", 7);
    p.ell(48, 44, 13, 9, "rgba(255,255,255,0.65)", 0, 0, 360, -28);
  }, x, y, z, w: s * k, h: s * 0.94 * k, soft: true });
};
/** karung di tanah/platform, isi nongol */
const karungFx = (out: Stage, x: number, y: number, z: number, s = 0.85, rot = 0) => {
  out.fx.push({ key: "karung32v2", cw: 320, ch: 380, draw: (p) => {
    // isi nongol miring dari mulut terbuka
    p.poly([[96, 44], [128, 36], [140, 118], [104, 122]], "rgba(170,220,248,0.92)", 7); // botol miring
    p.poly([[92, 26], [120, 20], [126, 40], [98, 46]], "#e2453c", 6);
    p.poly([[146, 52], [192, 64], [186, 126], [142, 120]], "#c9ccd2", 7); // kaleng miring
    p.stroke([[145, 86], [189, 96]], 10, "#e2453c");
    p.poly([[198, 74], [252, 52], [258, 122], [202, 126]], "#b98a5a", 7); // kardus nongol
    // badan GEMBUNG asimetris melorot ke kanan, dasar membulat (bukan kotak/apron)
    const body: [number, number][] = [[92, 116], [224, 108], [262, 156], [282, 228], [268, 308], [222, 356], [132, 362], [66, 338], [40, 272], [48, 190], [68, 140]];
    p.poly(body, "#ddd0ae", 9);
    p.clip(body, () => {
      for (let i = -3; i < 10; i++) p.stroke([[30 + i * 34, 104], [86 + i * 34, 368]], 6, "rgba(150,130,92,0.5)"); // anyaman miring
      for (let i = 0; i < 8; i++) p.stroke([[30, 138 + i * 32], [292, 104 + i * 32]], 6, "rgba(150,130,92,0.42)");
      p.poly([[30, 238], [292, 196], [292, 238], [30, 284]], "rgba(47,122,90,0.8)", 0); // strip hijau MIRING
      p.poly([[214, 112], [284, 190], [284, 320], [226, 362], [200, 240]], "rgba(120,100,64,0.35)", 0); // bayangan perut kanan
      p.ell(118, 226, 34, 78, "rgba(255,252,240,0.5)", 0, 0, 360, 10); // highlight gembung
      for (const dx of [-56, -20, 22, 62]) p.stroke([[158 + dx * 0.35, 120], [158 + dx, 216]], 6, "rgba(130,112,76,0.55)"); // kerutan dari mulut
    });
    p.poly(body, "rgba(0,0,0,0)", 9);
    // mulut karung terlipat + tali ikat
    p.poly([[84, 96], [232, 88], [226, 120], [90, 128]], "#c4b28a", 8);
    p.stroke([[88, 112], [228, 104]], 9, "#8a6a3a");
    p.poly([[220, 92], [258, 70], [264, 100], [230, 116]], "#c4b28a", 7); // ujung mulut melipat keluar
  }, x, y, z, w: s * 0.84, h: s, rot });
};
/** timbangan dial: platform + tiang + dial, jarum bergerak needle 0..1 */
const timbanganFx = (out: Stage, x: number, y: number, z: number, needle: number, s = 1.35) => {
  const nk = q(Math.max(0, Math.min(1, needle)), 40);
  out.fx.push({ key: "timbang32_" + nk, cw: 340, ch: 460, draw: (p) => {
    // platform
    p.poly([[36, 408], [304, 408], [322, 444], [18, 444]], "#5a626c", 8);
    p.poly([[36, 408], [304, 408], [312, 424], [28, 424]], "#8d949c", 0);
    // tiang
    p.poly([[156, 150], [184, 150], [190, 410], [150, 410]], "#37404d", 7);
    // dial
    p.ell(170, 118, 104, 104, "#f7f2e4", 10);
    p.ell(170, 118, 88, 88, "#fffaf0", 4);
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (0.78 + i * 0.144);
      p.stroke([[170 + Math.cos(a) * 66, 118 + Math.sin(a) * 66], [170 + Math.cos(a) * 80, 118 + Math.sin(a) * 80]], i % 5 ? 5 : 8, "#37404d");
    }
    const na = Math.PI * (0.78 + nk * 1.44);
    p.stroke([[170, 118], [170 + Math.cos(na) * 72, 118 + Math.sin(na) * 72]], 9, "#e2453c");
    p.ell(170, 118, 13, 13, "#37404d", 5);
    p.ell(170, 176, 30, 13, "#2f7a5a", 4);
  }, x, y, z, w: s * 0.74, h: s });
};
/** meja catat + buku terbuka, garis rows bertambah */
const mejaBukuFx = (out: Stage, x: number, y: number, z: number, rows: number, s = 1.5) => {
  const rk = Math.max(0, Math.min(6, Math.round(rows)));
  out.fx.push({ key: "mejabuku32_" + rk, cw: 520, ch: 380, draw: (p) => {
    for (const lx of [70, 430]) p.poly([[lx, 190], [lx + 26, 190], [lx + 20, 362], [lx + 4, 362]], "#6e4f36", 7);
    p.poly([[26, 150], [494, 150], [494, 192], [26, 192]], "#8a6a44", 8);
    p.poly([[26, 150], [494, 150], [494, 164], [26, 164]], "#a8845a", 0);
    // buku terbuka di atas meja
    p.poly([[150, 148], [260, 128], [260, 66], [150, 84]], "#f7f2e4", 7);
    p.poly([[370, 148], [260, 128], [260, 66], [370, 84]], "#fffaf0", 7);
    p.poly([[140, 152], [150, 148], [150, 84], [140, 88]], "#2f7a5a", 5);
    p.poly([[380, 152], [370, 148], [370, 84], [380, 88]], "#2f7a5a", 5);
    for (let i = 0; i < rk; i++) {
      p.stroke([[166, 100 + i * 11], [244, 92 + i * 11]], 5, "#5a6b7a");
      p.stroke([[276, 92 + i * 11], [354, 100 + i * 11]], 5, "#5a6b7a");
    }
    p.ell(322, 132, 17, 12, "#f2c94c", 5);
    // kalkulator + gelas
    p.poly([[404, 104], [466, 104], [466, 148], [404, 148]], "#37404d", 6);
    p.poly([[412, 112], [458, 112], [458, 126], [412, 126]], "#bfe3f5", 3);
    p.poly([[56, 102], [92, 102], [88, 148], [60, 148]], "#f2e3c2", 6);
    p.ell(74, 104, 17, 6, "#8a5f3a", 3);
  }, x, y, z, w: s, h: s * 0.73 });
};
/** wadah pilah warna + ikon isi (tanpa tulisan) */
const wadahFx = (out: Stage, x: number, y: number, z: number, col: string, kind: number, s = 0.72) => {
  out.fx.push({ key: "wadah32_" + col + kind, cw: 240, ch: 300, draw: (p) => {
    p.poly([[34, 84], [206, 84], [190, 282], [50, 282]], col, 9);
    p.poly([[34, 84], [206, 84], [202, 116], [38, 116]], "rgba(0,0,0,0.22)", 0);
    p.ell(120, 84, 86, 17, "rgba(0,0,0,0.35)", 6);
    p.poly([[52, 120], [78, 120], [70, 270], [56, 270]], "rgba(255,255,255,0.35)", 0);
    if (kind === 0) { // botol
      p.poly([[104, 150], [136, 150], [144, 176], [144, 238], [96, 238], [96, 176]], "rgba(255,255,255,0.9)", 6);
      p.poly([[108, 136], [132, 136], [132, 152], [108, 152]], "rgba(255,255,255,0.9)", 5);
    } else if (kind === 1) { // kertas
      p.poly([[88, 148], [152, 148], [152, 240], [88, 240]], "rgba(255,255,255,0.92)", 6);
      for (let i = 0; i < 3; i++) p.stroke([[100, 172 + i * 22], [140, 172 + i * 22]], 6, "rgba(90,107,122,0.8)");
    } else if (kind === 2) { // kaleng
      p.poly([[92, 152], [148, 152], [148, 240], [92, 240]], "rgba(255,255,255,0.92)", 6);
      p.ell(120, 152, 28, 9, "rgba(255,255,255,0.95)", 5);
      p.stroke([[92, 188], [148, 188]], 8, "rgba(226,69,60,0.9)");
    } else { // kardus
      p.poly([[84, 168], [156, 168], [156, 242], [84, 242]], "rgba(255,255,255,0.92)", 6);
      p.poly([[84, 168], [120, 148], [156, 168], [120, 186]], "rgba(255,255,255,0.75)", 5);
    }
  }, x, y, z, w: s * 0.8, h: s });
};
/** tumpukan batangan emas n batang */
const emasFx = (out: Stage, x: number, y: number, z: number, n: number, s = 0.9) => {
  const nk = Math.max(1, Math.min(10, Math.round(n)));
  out.fx.push({ key: "emas32v2_" + nk, cw: 460, ch: 340, draw: (p) => {
    // batangan BESAR memenuhi canvas (v1 mungil di strip bawah canvas kosong)
    const bar = (cx: number, cy: number) => {
      p.poly([[cx - 92, cy], [cx + 92, cy], [cx + 64, cy - 54], [cx - 64, cy - 54]], "#f2c94c", 8);
      p.poly([[cx - 64, cy - 54], [cx + 64, cy - 54], [cx + 42, cy - 80], [cx - 42, cy - 80]], "#ffe08a", 7);
      p.poly([[cx - 92, cy], [cx - 64, cy - 54], [cx - 42, cy - 80], [cx - 58, cy]], "rgba(255,246,200,0.55)", 0);
      p.poly([[cx + 92, cy], [cx + 64, cy - 54], [cx + 42, cy - 80], [cx + 60, cy]], "rgba(180,120,10,0.35)", 0);
      p.stroke([[cx - 40, cy - 26], [cx + 40, cy - 26]], 8, "#c9930a");
      p.ell(cx, cy - 67, 20, 9, "#fff3b0", 5);
    };
    const rows = [3, 2, 2, 1, 1, 1]; let left = nk;
    const usedRows = rows.filter((cnt) => { const t = Math.min(cnt, left); left -= t; return t > 0; }).length;
    left = nk;
    const baseY = 170 + ((usedRows - 1) * 74) / 2 + 40; // tumpukan di TENGAH canvas
    rows.forEach((cnt, r) => {
      const take = Math.min(cnt, left); left -= take;
      for (let i = 0; i < take; i++) bar(230 + (i - (take - 1) / 2) * 168, baseY - r * 74);
    });
    // kilau bintang di batangan teratas
    for (const [sx, sy, sr] of [[356, baseY - (usedRows - 1) * 74 - 92, 30], [104, baseY - 96, 20]] as const)
      p.poly([[sx, sy - sr], [sx + sr * 0.28, sy - sr * 0.28], [sx + sr, sy], [sx + sr * 0.28, sy + sr * 0.28], [sx, sy + sr], [sx - sr * 0.28, sy + sr * 0.28], [sx - sr, sy], [sx - sr * 0.28, sy - sr * 0.28]], "#fff0a0", 5);
  }, x, y, z, w: s, h: s * 0.74 });
};
/** pikap pengepul bak penuh karung */
const pikapFx = (out: Stage, x: number, y: number, z: number, s = 3.6) => {
  out.fx.push({ key: "pikap32", cw: 760, ch: 380, draw: (p) => {
    // karung di bak
    for (const [kx, ky] of [[120, 96], [220, 78], [320, 92]] as const) {
      p.poly([[kx - 34, ky - 34], [kx + 36, ky - 38], [kx + 54, ky + 6], [kx + 50, ky + 60], [kx - 48, ky + 60], [kx - 54, ky + 4]], "#ddd0ae", 8);
      p.poly([[kx - 54, ky + 22], [kx + 54, ky + 8], [kx + 52, ky + 30], [kx - 52, ky + 44]], "rgba(47,122,90,0.8)", 0);
      p.poly([[kx - 36, ky - 42], [kx + 38, ky - 46], [kx + 36, ky - 30], [kx - 34, ky - 26]], "#c4b28a", 6);
    }
    p.poly([[70, 150], [430, 150], [430, 252], [70, 252]], "#3f6fb5", 9);
    p.stroke([[70, 196], [430, 196]], 8, "rgba(255,255,255,0.5)");
    // kabin
    p.poly([[430, 252], [430, 128], [540, 128], [612, 196], [690, 212], [690, 252]], "#4c84c9", 9);
    p.poly([[452, 146], [532, 146], [586, 196], [452, 196]], "#bfe3f5", 7);
    p.ell(664, 228, 20, 13, "#ffe98a", 6);
    p.poly([[60, 252], [700, 252], [700, 282], [60, 282]], "#37404d", 7);
    for (const wx of [150, 560]) { p.ell(wx, 300, 46, 46, "#2b2b33", 8); p.ell(wx, 300, 20, 20, "#c9ccd2", 6); }
  }, x, y, z, w: s, h: s * 0.5 });
};
/** kalender dinding simbol (tanpa angka terbaca: kotak-kotak + lingkaran merah) */
const kalenderFx = (out: Stage, x: number, y: number, z: number, s = 0.85) => {
  out.fx.push({ key: "kalender32", cw: 300, ch: 360, draw: (p) => {
    p.poly([[36, 30], [264, 30], [264, 336], [36, 336]], "#f7f2e4", 8);
    p.poly([[36, 30], [264, 30], [264, 96], [36, 96]], "#c2453a", 7);
    p.ell(150, 63, 26, 20, "#ffe98a", 5);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++)
      p.poly([[56 + c * 40, 118 + r * 50], [86 + c * 40, 118 + r * 50], [86 + c * 40, 154 + r * 50], [56 + c * 40, 154 + r * 50]], "#e8e2d2", 4);
    p.arc(71 + 3 * 40, 136 + 2 * 50, 24, 24, 0, 360, 8, "#e2453c");
  }, x, y, z, w: s * 0.83, h: s });
};
/** papan bank sampah: rumah + daun + lingkaran emas (simbol, tanpa tulisan) */
const papanFx = (out: Stage, x: number, y: number, z: number, s = 2.2) => {
  out.fx.push({ key: "papan32", cw: 560, ch: 360, draw: (p) => {
    for (const lx of [90, 440]) p.poly([[lx, 240], [lx + 30, 240], [lx + 26, 348], [lx + 4, 348]], "#6e4f36", 7);
    p.poly([[30, 36], [530, 36], [530, 248], [30, 248]], "#2f7a5a", 10);
    p.poly([[30, 36], [530, 36], [530, 70], [30, 70]], "#3f9a72", 0);
    // daun mawar
    p.ell(140, 150, 52, 76, "#7ac74f", 8, 0, 360, -24);
    p.stroke([[108, 206], [172, 96]], 8, "#3f7a2e");
    p.ell(196, 104, 30, 30, "#e86e8a", 7);
    p.ell(196, 104, 15, 15, "#c2456e", 5);
    // karung -> panah -> emas
    p.poly([[272, 122], [318, 118], [336, 152], [330, 196], [262, 196], [254, 150]], "#ddd0ae", 8);
    p.poly([[256, 162], [334, 148], [333, 168], [258, 182]], "rgba(47,122,90,0.8)", 0);
    p.poly([[268, 110], [322, 106], [320, 124], [270, 128]], "#c4b28a", 6);
    p.stroke([[344, 158], [396, 158]], 13, "#ffe98a");
    p.poly([[392, 136], [428, 158], [392, 180]], "#ffe98a", 6);
    p.poly([[436, 196], [512, 196], [496, 162], [452, 162]], "#f2c94c", 8);
    p.poly([[452, 162], [496, 162], [486, 146], [462, 146]], "#ffe08a", 6);
  }, x, y, z, w: s, h: s * 0.64 });
};
/** amplop tunai + ketupat Lebaran */
const lebaranFx = (out: Stage, x: number, y: number, z: number, s = 1.1) => {
  out.fx.push({ key: "lebaran32", cw: 440, ch: 320, draw: (p) => {
    p.poly([[36, 110], [252, 110], [252, 268], [36, 268]], "#f7f2e4", 8);
    p.poly([[36, 110], [144, 196], [252, 110]], "#e8dcc2", 7);
    p.ell(144, 206, 30, 30, "#2f7a5a", 6);
    p.ell(144, 206, 15, 15, "#f2c94c", 4);
    // ketupat
    p.poly([[344, 84], [408, 150], [344, 236], [280, 150]], "#7ac74f", 8);
    p.clip([[344, 84], [408, 150], [344, 236], [280, 150]], () => {
      for (let i = -3; i < 4; i++) {
        p.stroke([[280 + i * 30, 80], [360 + i * 30, 240]], 8, "rgba(63,122,46,0.75)");
        p.stroke([[408 - i * 30, 80], [328 - i * 30, 240]], 8, "rgba(63,122,46,0.75)");
      }
    });
    p.stroke([[344, 84], [344, 36]], 9, "#3f7a2e");
    p.stroke([[344, 236], [330, 292]], 8, "#3f7a2e");
    p.stroke([[344, 236], [360, 292]], 8, "#3f7a2e");
  }, x, y, z, w: s, h: s * 0.73 });
};
/** tas sekolah + buku (biaya sekolah anak) */
const tasFx = (out: Stage, x: number, y: number, z: number, s = 0.8) => {
  out.fx.push({ key: "tas32", cw: 300, ch: 340, draw: (p) => {
    p.arc(150, 84, 44, 40, 180, 360, 13, "#37404d");
    p.poly([[56, 92], [244, 92], [256, 300], [44, 300]], "#c2453a", 9);
    p.poly([[86, 176], [214, 176], [220, 282], [80, 282]], "#a83a30", 8);
    p.poly([[86, 176], [214, 176], [214, 208], [86, 208]], "#e8c45a", 6);
    p.poly([[104, 108], [196, 108], [196, 150], [104, 150]], "#f7f2e4", 6);
    p.ell(150, 129, 17, 13, "#3f6fb5", 5);
  }, x, y, z, w: s * 0.88, h: s });
};
/** grafik saldo naik (simbol batang, tanpa angka) */
export const grafikFx = (out: Stage, x: number, y: number, z: number, k: number, s = 1.5) => {
  const kk = q(Math.max(0.15, Math.min(1, k)), 20);
  out.fx.push({ key: "grafik32_" + kk, cw: 460, ch: 340, draw: (p) => {
    p.poly([[40, 24], [420, 24], [420, 300], [40, 300]], "#f7f2e4", 8);
    p.stroke([[76, 272], [392, 272]], 8, "#9aa4ae");
    const hs = [0.28, 0.45, 0.62, 0.82, 1];
    hs.forEach((h, i) => {
      const bh = h * kk * 190;
      p.poly([[96 + i * 62, 272 - bh], [138 + i * 62, 272 - bh], [138 + i * 62, 272], [96 + i * 62, 272]], i === 4 ? "#f2c94c" : "#3f9a72", 6);
    });
    p.stroke([[96, 272 - 0.28 * kk * 190 - 22], [372, 272 - kk * 190 - 22]], 9, "#e2453c");
    p.poly([[356, 272 - kk * 190 - 40], [396, 272 - kk * 190 - 20], [352, 272 - kk * 190 - 6]], "#e2453c", 5);
  }, x, y, z, w: s, h: s * 0.74 });
};
const botolFx = (out: Stage, x: number, y: number, z: number, s = 0.5, rot = 0) => {
  out.fx.push({ key: "botol32", cw: 160, ch: 320, draw: (p) => {
    p.poly([[52, 62], [108, 62], [128, 116], [128, 292], [32, 292], [32, 116]], "rgba(190,228,248,0.88)", 8);
    p.poly([[40, 168], [120, 168], [120, 284], [40, 284]], "rgba(110,190,235,0.65)", 0);
    p.poly([[50, 30], [110, 30], [110, 64], [50, 64]], "#e2453c", 7);
    p.stroke([[52, 96], [52, 262]], 10, "rgba(255,255,255,0.85)");
  }, x, y, z, w: s * 0.5, h: s, rot });
};
const kardusFx = (out: Stage, x: number, y: number, z: number, s = 0.8) => {
  out.fx.push({ key: "kardus32", cw: 320, ch: 280, draw: (p) => {
    p.poly([[36, 84], [284, 84], [284, 252], [36, 252]], "#b98a5a", 9);
    p.poly([[36, 84], [160, 36], [284, 84], [160, 126]], "#cfa06e", 8);
    p.stroke([[160, 36], [160, 252]], 16, "rgba(230,221,200,0.8)");
    p.stroke([[36, 168], [284, 168]], 7, "rgba(120,84,48,0.6)");
  }, x, y, z, w: s, h: s * 0.88 });
};


/** benda berpindah melengkung dari tangan ke target (k 0..1), bukan melayang diam */
const arcItem = (out: Stage, kind: string, x0: number, y0: number, x1: number, y1: number, z: number, k: number, sc = 0.5) => {
  if (k <= 0 || k >= 1.15) return;
  const kk = Math.min(1, k);
  const x = x0 + (x1 - x0) * kk;
  const y = y0 + (y1 - y0) * kk + Math.sin(kk * Math.PI) * 0.55;
  if (kind === "botol") botolFx(out, x, y, z, sc, (kk - 0.5) * 1.6);
  else if (kind === "kardus") kardusFx(out, x, y, z, sc * 1.5);
  else if (kind === "karung") karungFx(out, x, y, z, sc * 1.7, (kk - 0.5) * 0.5);
  else if (kind === "emas") emasFx(out, x, y, z, 1, sc * 1.6);
  else if (kind === "amplop") lebaranFx(out, x, y, z, sc * 1.7);
};
/** urutan benda masuk target satu-satu sepanjang beat */
const dropSeq = (out: Stage, kind: string, x0: number, y0: number, x1: number, y1: number, z: number, u: number, n = 3, sc = 0.5) => {
  for (let i = 0; i < n; i++) arcItem(out, kind, x0, y0, x1, y1, z, (u - i / n) * n * 0.92, sc);
};

/** staging per beat; peta 1:1 baris naskah -> adegan. */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const f = Math.round(t * FPS);
  const { u } = beatLocal(f);
  const sway = 0; // v5 anti kental-kentul: gerak dari aksi nyata, bukan goyang idle

  if (id === 1) {
    // HOOK close: botol bekas di tangan Sumarni -> batangan emas di tangan
    // ibu sebelah, sparkle; karung + timbangan latar pendopo.
    karungFx(out, 2.35, 0.46, 2.9, 0.95);
    botolFx(out, -2.55, 1.32, 1.95, 0.55, 0.15);
    wadahFx(out, -1.9, 0.38, 3.1, "#2f9e5f", 0, 0.78);
    sumarni(out, cam, -0.85, 3.35, { mode: "stand", expr: "grin", prop: "botol", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 71) }, 1.02);
    ibu(out, cam, 0, 0.55, 3.3, { mode: "stand", expr: "grin", prop: "batangan", facing: -1, look: -1,
      tilt: -2, blink: lidAt(t, 80) }, 1.0);
    dropSeq(out, "botol", -0.45, 1.05, -1.9, 0.85, 3.35, u, 3, 0.42);
    sparkle(out, 0.62, 1.05, 3.85, 0.36, t * 1.3);
    sparkle(out, -0.72, 1.05, 3.8, 0.3, t * 1.1 + 0.4);
  } else if (id === 2) {
    // ibu-ibu jalan bawa karung/kardus/kaleng nempel tangan
    const k = ramp(u, 0, 0.9);
    ibu(out, cam, 1, -2.1 + k * 1.5, 3.9, { mode: "stroll", phase: (t * 1.7) % 1, expr: "grin", prop: ["karung", 0.25],
      facing: 1, look: 1, tilt: 3, blink: lidAt(t, 81) }, 0.98);
    ibu(out, cam, 2, -0.5 + k * 1.4, 3.3, { mode: "stroll", phase: (t * 1.7 + 0.4) % 1, expr: "neutral", prop: "kardus",
      facing: 1, look: 1, tilt: 2.5, blink: lidAt(t, 82) }, 0.96);
    ibu(out, cam, 3, 2.1 - k * 1.1, 4.3, { mode: "stroll", phase: (t * 1.8 + 0.7) % 1, expr: "grin", prop: "kaleng",
      facing: -1, look: -1, tilt: -2.5, blink: lidAt(t, 83) }, 0.94, true);
    karungFx(out, -1.45, 0.44, 2.7, 0.9);
    kardusFx(out, 2.1, 0.36, 3.0, 0.85);
  } else if (id === 3) {
    // ditimbang (jarum bergerak) + dicatat buku meja
    const lift = ramp(u, 0.05, 0.45);
    timbanganFx(out, -0.55, 0.72, 3.1, 0.12 + lift * 0.62 + Math.sin(t * 5) * 0.02 * (1 - lift), 1.5);
    karungFx(out, -0.55, 0.62 + lift * 0.34, 3.35, 0.92);
    ibu(out, cam, 0, -1.28, 3.7, { mode: "stand", expr: "neutral", prop: "ulur", facing: 1, look: 1,
      tilt: 4, headTilt: 5, blink: lidAt(t, 80) }, 0.97);
    mejaBukuFx(out, 1.35, 0.62, 3.15, 2 + u * 4, 1.5);
    petugas(out, cam, 1.4, 2.95, { mode: "stand", expr: "neutral", prop: ["tulis", t * 0.9], facing: -1, look: -1,
      tilt: -3, headTilt: 7, blink: lidAt(t, 72) }, 0.98, true);
  } else if (id === 4) {
    // aerial kampung Patemon + papan bank sampah + warga bergerak ke pendopo
    papanFx(out, -2.7, 1.15, 6.0, 2.3);
    const k = ramp(u, 0, 0.95);
    for (let i = 0; i < 6; i++) {
      const wx = -1.1 + (i % 2) * 1.7, wz = 6.8 - i * 1.6 - k * 3.0;
      ibu(out, cam, i, wx, wz, { mode: "stroll", phase: (t * 1.8 + i * 0.3) % 1, expr: "grin",
        prop: i % 2 ? ["karung", 0.2] : "kardus", facing: 1, look: 1, tilt: 3, blink: lidAt(t, 80 + i) }, 0.92);
    }
  } else if (id === 5) {
    // 2019: kalender di dinding teras, Sumarni + ibu mulai kumpul
    kalenderFx(out, 0.2, 2.0, -1.55, 0.95);
    sumarni(out, cam, -0.9, 0.9, { mode: "stand", expr: "grin", prop: "bukutab", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 71) }, 0.97, false, 0);
    ibu(out, cam, 1, 2.6 - ramp(u, 0.1, 0.5) * 2.05, 0.75, { mode: "stand", expr: "neutral", prop: "botol", facing: -1, look: -1,
      tilt: -2, blink: lidAt(t, 81) }, 0.95, true, 0);
    ibu(out, cam, 3, 3.4 - ramp(u, 0.35, 0.5) * 1.65, 1.25, { mode: "stand", expr: "neutral", prop: "kaleng", facing: -1, look: -1,
      tilt: -2, blink: lidAt(t, 83) }, 0.93, true, 0);
    karungFx(out, -2.0, 0.46, 1.1, 0.85);
  } else if (id === 6) {
    // arisan: ibu duduk melingkar di tikar, mangkok arisan tengah
    const spots: [number, number][] = [[-1.7, 1.15], [-0.55, 1.5], [0.65, 1.5], [1.8, 1.1], [-1.15, 0.1], [1.2, 0.05]];
    spots.forEach(([x, z], i) => {
      ibu(out, cam, i, x, z, { mode: "sit", expr: i === 2 ? "laugh" : "grin",
        prop: i === 1 ? "bukutab" : i === 4 ? "botol" : null, facing: x < 0 ? 1 : -1, look: x < 0 ? 1 : -1,
        tilt: sway * (i % 2 ? 1 : -1), blink: lidAt(t, 80 + i) }, 0.94, x > 0, 0);
    });
    karungFx(out, -2.35, 0.42, 1.9, 0.75);
    arcItem(out, "amplop", -0.7 + (u * 3 % 1) * 1.4, 0.62, 0.7 - (u * 3 % 1) * 0.2, 0.62, 1.15, (u * 3) % 1, 0.34);
    sparkle(out, 0.05, 1.35, 1.0, 0.3, t);
  } else if (id === 7) {
    // Bu Sumarni ajak tetangga: tunjuk karung + wadah, tetangga bawa botol
    sumarni(out, cam, -0.95, 3.7, { mode: "stand", expr: "grin", prop: "tunjuk", facing: 1, look: 1,
      tilt: 2.5, blink: lidAt(t, 71) }, 1.0);
    karungFx(out, -0.05, 0.42 + u * 0.1, 3.45, 0.82 + u * 0.28);
    wadahFx(out, 0.85, 0.38, 3.2, "#2f9e5f", 0, 0.78);
    dropSeq(out, "botol", 1.25, 1.0, 0.85, 0.85, 3.55, u, 3, 0.4);
    ibu(out, cam, 2, 1.6, 3.8, { mode: "stand", expr: "neutral", prop: "botol", facing: -1, look: -1,
      tilt: -2.5, headTilt: 4, blink: lidAt(t, 82) }, 0.96, true);
    ibu(out, cam, 4, -1.6, 4.0, { mode: "stand", expr: "grin", prop: "kaleng", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 84) }, 0.93);
  } else if (id === 8) {
    // pilah 4 wadah: plastik/kertas/kaleng/kardus, tangan masuk wadah
    wadahFx(out, -2.0, 0.4, 1.05, "#3f6fb5", 1, 0.98);
    wadahFx(out, -0.68, 0.4, 1.15, "#2f9e5f", 0, 0.98);
    wadahFx(out, 0.65, 0.4, 1.15, "#e8a13a", 2, 0.98);
    wadahFx(out, 1.95, 0.4, 1.05, "#b5653f", 3, 0.98);
    arcItem(out, "botol", -1.08, 1.05, -0.68, 0.9, 0.85, (u - 0.02) * 4, 0.4);
    arcItem(out, "kardus", 0.05, 1.05, -2.0, 0.9, 0.85, (u - 0.27) * 4, 0.42);
    arcItem(out, "botol", 0.05, 1.05, 0.65, 0.9, 0.85, (u - 0.52) * 4, 0.38);
    arcItem(out, "kardus", 1.85, 1.05, 1.95, 0.9, 0.85, (u - 0.74) * 4, 0.46);
    ibu(out, cam, 0, -1.08, 0.35, { mode: "stand", expr: "neutral", prop: ["pilah", t * 0.55], facing: 1, look: 1,
      tilt: 4, headTilt: 6, blink: lidAt(t, 80) }, 0.96, false, 0);
    ibu(out, cam, 3, 0.05, 0.3, { mode: "stand", expr: "neutral", prop: "kaleng", facing: 1, look: 1,
      tilt: 3.5, headTilt: 6, blink: lidAt(t, 83) }, 0.94, false, 0);
    ibu(out, cam, 5, 1.85, 0.4, { mode: "stand", expr: "grin", prop: "kardus", facing: -1, look: -1,
      tilt: -3, headTilt: 5, blink: lidAt(t, 85) }, 0.94, true, 0);
  } else if (id === 9) {
    // Minggu pagi: rombongan warga bawa karung menuju pendopo
    const k = ramp(u, 0, 0.9);
    for (let i = 0; i < 6; i++) {
      const wx = -1.6 + (i % 3) * 1.55, wz = 5.6 - Math.floor(i / 3) * 2.1 - k * 1.6;
      if (i === 4) bapak(out, cam, 1, wx, wz, { mode: "stroll", phase: (t * 1.7 + i * 0.3) % 1, expr: "neutral",
        prop: ["karung", 0.2], facing: 1, look: 1, tilt: 3, blink: lidAt(t, 101) }, 0.96);
      else ibu(out, cam, i, wx, wz, { mode: "stroll", phase: (t * 1.75 + i * 0.28) % 1, expr: "grin",
        prop: i % 2 ? "kardus" : ["karung", 0.2], facing: 1, look: 1, tilt: 3, blink: lidAt(t, 80 + i) }, 0.94);
    }
    sparkle(out, 2.4, 2.6, 1.5, 0.45, t * 0.8);
  } else if (id === 10) {
    // antrian timbang satu-satu: karung naik platform, jarum bergerak
    const cyc = (u * 2) % 1, lift = cyc < 0.5 ? ramp(cyc, 0, 0.5) : 1 - ramp(cyc, 0.5, 0.5);
    timbanganFx(out, -0.35, 0.72, 3.0, 0.1 + lift * 0.65, 1.5);
    karungFx(out, -0.35, 0.6 + lift * 0.36, 3.3, 0.92);
    ibu(out, cam, 1, -1.2, 3.65, { mode: "stand", expr: "neutral", prop: "ulur", facing: 1, look: 1,
      tilt: 4.5, headTilt: 5, blink: lidAt(t, 81) }, 0.97);
    ibu(out, cam, 3, 1.0 - Math.floor(u * 2) * 0.35, 4.15 - Math.floor(u * 2) * 0.25, { mode: "stand", expr: "neutral", prop: ["karung", 0.15], facing: -1, look: -1,
      tilt: -3, blink: lidAt(t, 83) }, 0.94, true);
    ibu(out, cam, 5, 1.6 - Math.floor(u * 2) * 0.35, 4.55 - Math.floor(u * 2) * 0.25, { mode: "stand", expr: "grin", prop: "kardus", facing: -1, look: -1,
      tilt: -2.5, blink: lidAt(t, 85) }, 0.92, true);
    petugas(out, cam, 0.55, 2.7, { mode: "stand", expr: "neutral", prop: "tunjuk", facing: -1, look: -1,
      tilt: -2, headTilt: 4, blink: lidAt(t, 72) }, 0.97, true);
  } else if (id === 11) {
    // dicatat atas nama penyetor: close meja buku, ibu tunjuk nama, petugas tulis
    mejaBukuFx(out, 0.25, 0.62, 3.35, 3 + u * 3, 1.7);
    petugas(out, cam, -0.45, 3.05, { mode: "stand", expr: "neutral", prop: ["tulis", t * 0.95], facing: 1, look: 1,
      tilt: 3, headTilt: 8, blink: lidAt(t, 72) }, 1.0);
    ibu(out, cam, 0, 1.35, 3.6, { mode: "stand", expr: "grin", prop: "tunjuk", facing: -1, look: -1,
      tilt: -3, headTilt: 6, blink: lidAt(t, 80) }, 0.97, true);
    emasFx(out, 0.95, 0.78, 3.55, 1 + u * 3, 0.85);
    karungFx(out, 2.05, 0.46, 3.1, 0.9);
  } else if (id === 12) {
    // dijual pengepul: pikap bak karung, serah karung tangan bertemu
    pikapFx(out, 0.85, 0.95, 1.9, 3.9);
    const serah = ramp(u, 0.15, 0.5);
    ibu(out, cam, 2, -1.85 + serah * 0.3, 4.0, { mode: "stand", expr: "neutral", prop: ["karung", 0.45 + serah * 0.4],
      facing: 1, look: 1, tilt: 4, blink: lidAt(t, 82) }, 0.97);
    bapak(out, cam, 0, -0.7, 3.85, { mode: "stand", expr: "grin", prop: "ulur",
      facing: -1, look: -1, tilt: -4, blink: lidAt(t, 100) }, 0.98, true);
    dropSeq(out, "karung", -1.55, 0.75, 0.35, 1.65, 3.15, u, 3, 0.52);
    karungFx(out, -2.2, 0.46, 3.3, 0.92);
    karungFx(out, -1.95, 0.44, 2.75, 0.85);
  } else if (id === 13) {
    // uang tidak langsung dibelanjakan: amplop dimasukkan celengan/buku
    mejaBukuFx(out, 0.35, 0.62, 1.0, 5, 1.45);
    sumarni(out, cam, -1.15, 0.55, { mode: "stand", expr: "neutral", prop: "bukutab", facing: 1, look: 1,
      tilt: 2.5, headTilt: 4, blink: lidAt(t, 71) }, 0.96, false, 0);
    ibu(out, cam, 4, 1.45, 0.7, { mode: "stand", expr: "neutral", prop: "serah", facing: -1, look: -1,
      tilt: -3, blink: lidAt(t, 84) }, 0.94, true, 0);
    arcItem(out, "amplop", 1.05, 1.05, -2.55, 1.15, 0.35, ramp(u, 0.15, 0.7), 0.5);
  } else if (id === 14) {
    // pilih tunai / Lebaran: dua pilihan di meja, ibu menimbang pilihan
    lebaranFx(out, -1.35, 1.02, 0.9, 1.25);
    emasFx(out, 1.45, 0.68, 0.95, 1 + u * 4, 1.7);
    sparkle(out, 2.15, 1.3, 1.15, 0.42, t * 1.4);
    sparkle(out, 0.85, 1.2, 1.15, 0.3, t * 1.1 + 0.5);
    ibu(out, cam, 1, -0.85 + ramp(u, 0.25, 0.55) * 1.55, 0.55, { mode: "stand", expr: "neutral", prop: "kepala", facing: 0, look: 0,
      tilt: sway * 0.7, blink: lidAt(t, 81) }, 0.97, false, 0.35);
    sumarni(out, cam, -1.95, 0.8, { mode: "stand", expr: "grin", prop: "tunjuk", facing: 1, look: 1,
      tilt: 2.5, blink: lidAt(t, 71) }, 0.95, false, 0.35);
    ibu(out, cam, 3, 2.05, 0.85, { mode: "stand", expr: "grin", prop: "bukutab", facing: -1, look: -1,
      tilt: -2.5, blink: lidAt(t, 83) }, 0.93, true, 0.35);
  } else if (id === 15) {
    // konversi emas: karung di timbangan -> batangan di tangan petugas
    timbanganFx(out, -1.55, 0.72, 3.0, 0.72, 1.45);
    karungFx(out, -1.55, 0.98, 3.3, 0.9);
    petugas(out, cam, 0.2, 3.55, { mode: "stand", expr: "grin", prop: "batangan", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 72) }, 1.0);
    ibu(out, cam, 0, 1.05, 3.65, { mode: "stand", expr: "laugh", prop: "bukutab", facing: -1, look: -1,
      tilt: -2.5, blink: lidAt(t, 80) }, 0.97, true);
    arcItem(out, "emas", 0.55, 1.15, 1.05, 1.1, 3.8, ramp(u, 0.3, 0.5), 0.42);
    sparkle(out, 0.78, 1.42, 3.85, 0.42, t * 1.4);
    sparkle(out, 1.35, 1.15, 3.9, 0.3, t * 1.2 + 0.5);
  } else if (id === 16) {
    // kerja sama Pegadaian: jabat tangan Sumarni-petugas, buku + emas di meja
    mejaBukuFx(out, -0.15, 0.6, 3.5, 6, 1.6);
    emasFx(out, 1.4, 0.72, 3.35, 4, 1.65);
    sparkle(out, 2.05, 1.35, 3.6, 0.4, t * 1.4);
    sumarni(out, cam, -0.72, 3.65, { mode: "stand", expr: "grin", prop: "ulur", facing: 1, look: 1,
      tilt: 3, blink: lidAt(t, 71) }, 0.98);
    petugas(out, cam, 0.18, 3.6, { mode: "stand", expr: "grin", prop: "ulur", facing: -1, look: -1,
      tilt: -3, blink: lidAt(t, 72) }, 0.99, true);
  } else if (id === 17) {
    // saldo bertambah: di ruang admin, ibu serah buku, petugas catat,
    // papan grafik dinding + emas di meja (aksi beda dari timbang pos)
    mejaBukuFx(out, 0.1, 0.62, 3.35, 2 + u * 4, 1.6);
    emasFx(out, 1.55, 0.72, 3.3, 2 + u * 4, 1.5);
    petugas(out, cam, -0.55, 3.1, { mode: "stand", expr: "grin", prop: ["tulis", t * 0.95], facing: 1, look: 1,
      tilt: 3, headTilt: 8, blink: lidAt(t, 72) }, 0.99);
    ibu(out, cam, 3, 0.85, 3.7, { mode: "stand", expr: "laugh", prop: "bukutab", facing: -1, look: -1,
      tilt: -2.5, blink: lidAt(t, 83) }, 0.96, true);
    ibu(out, cam, 5, -1.32, 3.85, { mode: "stand", expr: "grin", prop: ["karung", 0.3], facing: 1, look: 1,
      tilt: 3, blink: lidAt(t, 85) }, 0.94);
    sparkle(out, 2.2, 1.45, 3.55, 0.38, t * 1.3);
  } else if (id === 18) {
    // 200 nasabah: aerial antrian panjang warga bawa karung
    const k = ramp(u, 0, 0.9);
    for (let i = 0; i < 12; i++) {
      const wx = -1.5 + (i % 2) * 1.9 + Math.sin(i * 2.1) * 0.25, wz = 7.6 - i * 1.35 - k * 1.8;
      if (i % 4 === 3) bapak(out, cam, i, wx, wz, { mode: "stroll", phase: (t * 1.7 + i * 0.3) % 1, expr: "neutral",
        prop: ["karung", 0.2], facing: 1, look: 1, tilt: 3, blink: lidAt(t, 100 + i) }, 0.94);
      else ibu(out, cam, i, wx, wz, { mode: "stroll", phase: (t * 1.75 + i * 0.27) % 1, expr: "grin",
        prop: i % 2 ? "kardus" : ["karung", 0.2], facing: 1, look: 1, tilt: 3, blink: lidAt(t, 80 + i) }, 0.92);
    }
    papanFx(out, 2.0, 1.15, 4.6, 2.0);
  } else if (id === 19) {
    // 35 rutin emas: kelompok ibu pegang buku tabungan + batangan
    for (let i = 0; i < 5; i++) {
      const x = -2.3 + i * 1.18, z = 3.9 - Math.abs(i - 2) * 0.35;
      ibu(out, cam, i, x, z, { mode: "stand", expr: "grin",
        prop: i === 2 ? "batangan" : "bukutab", facing: i < 2 ? 1 : -1, look: i < 2 ? 1 : -1,
        tilt: (i - 2) * 1.2 + sway * 0.4, blink: lidAt(t, 80 + i) }, 0.95, i > 2);
    }
    emasFx(out, 0.05, 0.52, 4.55, 1 + u * 7, 1.8);
    sparkle(out, 0.85, 1.15, 4.7, 0.36, t * 1.2 + 0.4);
    sparkle(out, 0.05, 1.5, 4.3, 0.4, t * 1.3);
  } else if (id === 20) {
    // 1,5-2 ton sebulan: aerial tumpukan karung + pikap penuh
    const shown = Math.floor(2 + u * 8);
    for (let i = 0; i < Math.min(8, shown); i++) {
      const x = -3.1 + (i % 4) * 1.05, z = 3.6 - Math.floor(i / 4) * 1.15;
      karungFx(out, x, 0.46, z, 0.95);
    }
    if (shown > 8) karungFx(out, -2.55, 1.28, 3.05, 0.9);
    if (shown > 9) karungFx(out, -1.5, 1.26, 3.1, 0.88);
    dropSeq(out, "karung", 0.55, 0.8, -1.6, 1.15, 3.9, u, 4, 0.5);
    bapak(out, cam, 2, 0.55, 4.3, { mode: "stand", expr: "grin", prop: ["karung", 0.55], facing: 1, look: 1,
      tilt: 4, blink: lidAt(t, 102) }, 0.96);
    ibu(out, cam, 1, -0.75, 4.55, { mode: "stand", expr: "neutral", prop: "kardus", facing: 1, look: 1,
      tilt: 3, blink: lidAt(t, 81) }, 0.94);
  } else if (id === 21) {
    // terkumpul 25 gram: tumpukan emas besar di meja, warga kagum
    mejaBukuFx(out, -1.1, 0.6, 3.2, 6, 1.3);
    emasFx(out, 0.35, 0.85, 3.45, 4 + u * 6, 1.85);
    ibu(out, cam, 0, 1.4, 3.7, { mode: "stand", expr: "laugh", prop: "batangan", facing: -1, look: -1,
      tilt: -2.5, blink: lidAt(t, 80) }, 0.98);
    sumarni(out, cam, -0.85, 4.15, { mode: "stand", expr: "grin", prop: "bukutab", facing: 1, look: 1,
      tilt: 2.5, blink: lidAt(t, 71) }, 0.96);
    sparkle(out, 0.55, 1.65, 3.75, 0.5, t * 1.5);
    sparkle(out, 1.35, 1.25, 3.8, 0.34, t * 1.2 + 0.4);
    sparkle(out, -0.1, 1.35, 3.8, 0.3, t * 1.1 + 0.8);
  } else if (id === 22) {
    // warga saldo 5 gram: ibu pegang buku + batangan, anak lihat
    ibu(out, cam, 2, -0.85, 0.75, { mode: "stand", expr: "laugh", prop: "batangan", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 82) }, 1.0, false, 0);
    emasFx(out, 0.75, 0.72, 0.95, 5, 1.6);
    sparkle(out, 1.45, 1.7, 1.15, 0.4, t * 1.3 + 0.3);
    anak(out, cam, 1.55, 1.15, { mode: "stand", expr: "grin", prop: "tunjuk", facing: -1, look: -1,
      tilt: -3, blink: lidAt(t, 74) }, 0.78, true, 0);
    sparkle(out, -0.35, 1.85, 1.05, 0.38, t * 1.4);
  } else if (id === 23) {
    // digadai sekolah anak: serah batangan ke petugas, anak bawa tas
    mejaBukuFx(out, 0.3, 0.62, 0.95, 4, 1.4);
    ibu(out, cam, 0, -0.75, 1.25, { mode: "stand", expr: "grin", prop: "batangan", facing: 1, look: 1,
      tilt: 3, blink: lidAt(t, 80) }, 0.97, false, 0);
    petugas(out, cam, 0.55, 0.55, { mode: "stand", expr: "grin", prop: "ulur", facing: -1, look: -1,
      tilt: -3, blink: lidAt(t, 72) }, 0.97, true, 0);
    anak(out, cam, 1.7, 1.15, { mode: "stand", expr: "laugh", prop: "botol", facing: -1, look: -1,
      tilt: -2.5, blink: lidAt(t, 74) }, 0.78, true, 0);
    arcItem(out, "emas", -0.4, 1.1, 0.55, 1.05, 1.05, ramp(u, 0.1, 0.4), 0.4);
    arcItem(out, "amplop", 0.55, 1.05, -0.4, 1.05, 1.1, ramp(u, 0.55, 0.4), 0.44);
    tasFx(out, -1.95 + ramp(u, 0.6, 0.35) * 3.1, 0.45 + Math.sin(ramp(u, 0.6, 0.35) * Math.PI) * 0.35, 1.0, 0.85);
    heart(out, 0.1, 2.05, 0.95, 0.42, t);
  } else if (id === 24) {
    // sampah jadi simpanan: golden, keluarga + karung + emas + buku
    karungFx(out, -1.85, 0.46, 3.2, 0.95);
    wadahFx(out, -1.15, 0.38, 3.55, "#2f9e5f", 0, 0.78);
    ibu(out, cam, 1, -1.6 + ramp(u, 0, 0.7) * 1.45, 3.8, { mode: "stand", expr: "grin", prop: "bukutab", facing: 1, look: 1,
      tilt: 2, blink: lidAt(t, 81) }, 0.97);
    bapak(out, cam, 0, 1.05, 3.7, { mode: "stand", expr: "grin", prop: "batangan", facing: -1, look: -1,
      tilt: -2, blink: lidAt(t, 100) }, 0.98);
    anak(out, cam, 3.1 - ramp(u, 0.15, 0.7) * 1.15, 4.15, { mode: "stand", expr: "laugh", prop: "botol", facing: -1, look: -1,
      tilt: -2.5, blink: lidAt(t, 74) }, 0.78, true);
    emasFx(out, 0.45, 0.52, 4.6, 1 + u * 6, 1.75);
    sparkle(out, 1.25, 1.1, 4.75, 0.34, t * 1.2 + 0.6);
    sparkle(out, 0.85, 1.35, 4.0, 0.38, t * 1.3);
  } else if (id === 25) {
    // penutup variatif TANPA slogan: aerial pull-back, warga + karung + papan,
    // emas berkilau di pendopo — dari karung lahir tabungan emas sekampung.
    papanFx(out, -1.7, 1.2, 2.4, 1.9);
    emasFx(out, 0.15, 0.62, 4.9, 1 + u * 8, 1.9);
    for (let i = 0; i < 8; i++) {
      const gx = -2.0 + (i % 4) * 1.32, x = gx + (gx < 0 ? -1 : 1) * (1 - ramp(u, i * 0.06, 0.55)) * 1.6, z = 3.4 + Math.floor(i / 4) * 1.7;
      ibu(out, cam, i, x, z, { mode: "stand", expr: "grin",
        prop: i === 5 ? "batangan" : i % 2 ? "bukutab" : ["karung", 0.25],
        facing: x < 0 ? 1 : -1, look: x < 0 ? 1 : -1, tilt: sway * 0.5, blink: lidAt(t, 80 + i) }, 0.94, x > 0.5);
    }
    karungFx(out, 2.45, 0.46, 3.3, 0.95);
    karungFx(out, -2.85, 0.44, 4.3, 0.9);
    sparkle(out, 0.15, 1.7, 5.1, 0.55, t * 1.4);
    sparkle(out, -1.6, 2.1, 4.6, 0.36, t * 1.1 + 0.5);
    heart(out, 1.7, 2.2, 4.4, 0.45, t);
  }
  return out;
};
export { FPS };
