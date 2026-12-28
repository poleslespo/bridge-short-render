// Ep.45 Mangrove Kendal — 3D sungguhan, aksi berfase sebab-akibat.
// v2 kamera (keluhan Rangga 28 Des: view/angle dimainkan): peta per beat di
// audit-ep45-v2.md. 3/4 kiri/kanan, OTS, low/high ringan, side profile,
// ECU bibit/tangan, CU maks ~65%, wide maks 3 (19/23/33), gerak bermakna
// (track/pan/tilt/arc/push/pull-back), hard cut batas kalimat, tanpa goyang.
// Framing sedang 45-60% untuk tokoh utama pada beat medium.
// Pendukung: mulut tertutup, tanpa osilasi/bounce/gasp. Hanya hero lip-sync.
import * as THREE from "three";
import { Person, Pose, lerp, seg, pulse, mat, mesh, V3, canvasTex, matTex, limbBetween, tube, clamp01, resetSeed, rnd } from "./people";
import { house, tree, bush, motor, certificate } from "./world";
import { beatLocal } from "./timing";
import { MOUTH as LIP_OPEN, MOUTH_W as LIP_W } from "./lipsync";

const LEAF = ["#2f7a34", "#3c8a3e", "#4c9a48", "#27682c", "#5cab52"];
function blob(r: number, color: string, x: number, y: number, z: number, sy = 0.85) {
  const b = mesh(new THREE.IcosahedronGeometry(r, 1), mat(color, 0.95, { flatShading: true }), x, y, z);
  b.scale.y = sy; return b;
}
function seedling(sc = 1, kind = 0) {
  const g = new THREE.Group();
  const stemM = mat("#5a6e3a", 0.9);
  if (kind === 3) {
    g.add(mesh(new THREE.CylinderGeometry(0.022, 0.035, 0.34, 8), mat("#7a5a3a", 0.95), 0, 0.17, 0));
    for (let i = 0; i < 4; i++)
      g.add(mesh(new THREE.ConeGeometry(0.20 - i * 0.038, 0.30, 10), mat(LEAF[i % 5], 0.95, { flatShading: true }), 0, 0.38 + i * 0.17, 0));
  } else {
    g.add(mesh(new THREE.CylinderGeometry(0.016, 0.038, 0.34, 8), mat(kind === 1 ? "#7a9a4a" : "#4c8a3e", 0.8), 0, 0.17, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.30, 7), stemM, 0, 0.46, 0));
    const pairs = kind === 2 ? 3 : 2;
    for (let i = 0; i < pairs; i++) for (const sx of [-1, 1]) {
      const lf = blob(0.11, LEAF[(i + (sx > 0 ? 1 : 0)) % 5], sx * 0.11, 0.56 + i * 0.13, 0, 0.32);
      lf.scale.x = 1.5; lf.rotation.z = sx * -0.45; g.add(lf);
    }
    g.add(blob(0.09, LEAF[2], 0, 0.62 + pairs * 0.13, 0, 0.5));
  }
  g.scale.setScalar(sc); return g;
}
function mangroveTree(sc = 1, seed = 1) {
  resetSeed(seed * 131 + 7);
  const g = new THREE.Group(); const trunkM = mat("#5d4630", 0.95);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rnd() * 0.4;
    const root = tube(0.035, trunkM);
    limbBetween(root, V3(Math.cos(a) * 0.55, 0.02, Math.sin(a) * 0.55), V3(Math.cos(a) * 0.10, 0.85, Math.sin(a) * 0.10));
    g.add(root);
    const root2 = tube(0.024, trunkM);
    limbBetween(root2, V3(Math.cos(a + 0.4) * 0.72, 0.02, Math.sin(a + 0.4) * 0.72), V3(Math.cos(a) * 0.42, 0.38, Math.sin(a) * 0.42));
    g.add(root2);
  }
  const trunk = mesh(new THREE.CylinderGeometry(0.11, 0.17, 1.7, 9), trunkM, 0, 1.55, 0);
  trunk.rotation.z = (rnd() - 0.5) * 0.12; g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const br = tube(0.045, trunkM);
    limbBetween(br, V3(0, 2.1 + rnd() * 0.4, 0), V3((rnd() - 0.5) * 1.8, 2.9 + rnd() * 0.6, (rnd() - 0.5) * 1.8));
    g.add(br);
  }
  for (let i = 0; i < 22; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 1.15;
    g.add(blob(0.36 + rnd() * 0.36, LEAF[i % 5], Math.cos(a) * r, 3.05 + rnd() * 1.0 - r * 0.25, Math.sin(a) * r, 0.82));
  }
  for (let i = 0; i < 6; i++) {
    const a = rnd() * Math.PI * 2;
    g.add(mesh(new THREE.CylinderGeometry(0.014, 0.032, 0.30, 7), mat("#4c8a3e", 0.8), Math.cos(a) * 0.95, 2.45 + rnd() * 0.4, Math.sin(a) * 0.95, false));
  }
  g.scale.setScalar(sc); return g;
}
function kelapaTree(sc = 1) {
  const g = new THREE.Group(); const trunkM = mat("#8a7355", 0.95);
  let x = 0, y = 0;
  for (let i = 0; i < 6; i++) {
    const s = mesh(new THREE.CylinderGeometry(0.10 - i * 0.008, 0.13 - i * 0.008, 0.8, 9), trunkM, x, y + 0.4, 0);
    s.rotation.z = -0.13; g.add(s); x += 0.11; y += 0.78;
  }
  for (let i = 0; i < 9; i++) {
    const fr = mesh(new THREE.SphereGeometry(0.95, 12, 8), mat(i % 2 ? "#3f8434" : "#4c9440", 0.9), 0, 0, 0);
    fr.scale.set(1.3, 0.08, 0.26);
    fr.position.set(x + Math.cos(i * 0.7) * 0.95, y + 0.32 - (i % 3) * 0.15, Math.sin(i * 0.7) * 0.95);
    fr.rotation.y = -i * 0.7; fr.rotation.z = -0.52; g.add(fr);
  }
  for (let i = 0; i < 5; i++) g.add(blob(0.13, i % 2 ? "#6a8a3a" : "#7a9a42", x + (i - 2) * 0.17, y - 0.08, 0.12, 1));
  g.scale.setScalar(sc); return g;
}
function basketProp(sc = 1) {
  const g = new THREE.Group(); const m = mat("#a8763e", 0.95);
  g.add(mesh(new THREE.CylinderGeometry(0.30, 0.22, 0.34, 14, 1, true), mat("#b08348", 0.95, { side: THREE.DoubleSide }), 0, 0.17, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 14), m, 0, 0.02, 0, false));
  for (let i = 0; i < 3; i++) {
    const ring = mesh(new THREE.TorusGeometry(0.30 - i * 0.028, 0.014, 6, 18), m, 0, 0.34 - i * 0.11, 0, false);
    ring.rotation.x = Math.PI / 2; g.add(ring);
  }
  g.add(mesh(new THREE.TorusGeometry(0.27, 0.018, 6, 18, Math.PI), m, 0, 0.34, 0, false));
  g.scale.setScalar(sc); return g;
}
function hoeProp() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.026, 0.03, 1.15, 8), mat("#8a6a42", 0.9), 0, 0.57, 0));
  const blade = mesh(new THREE.BoxGeometry(0.30, 0.20, 0.025), mat("#9aa2ac", 0.4, { metalness: 0.6 }), 0, 1.18, 0.09);
  blade.rotation.x = 0.5; g.add(blade);
  return g;
}
function boatProp(sc = 1) {
  const g = new THREE.Group();
  const hull = mesh(new THREE.CylinderGeometry(0.55, 0.30, 2.6, 10, 1, false, 0, Math.PI), mat("#2e6da4", 0.7, { side: THREE.DoubleSide }), 0, 0.35, 0);
  hull.rotation.z = Math.PI / 2; hull.rotation.y = Math.PI / 2; hull.scale.set(1, 1, 0.8); g.add(hull);
  g.add(mesh(new THREE.BoxGeometry(2.5, 0.08, 0.85), mat("#c0392b", 0.75), 0, 0.42, 0));
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.5, 0.7), mat("#f2e3c2", 0.85), -0.5, 0.68, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.9, 8), mat("#6b4a2e", 0.9), 0.55, 1.3, 0));
  g.add(mesh(new THREE.BoxGeometry(0.42, 0.26, 0.02), mat("#e8b13c", 0.85), 0.78, 2.05, 0, false));
  g.scale.setScalar(sc); return g;
}
function tableProp(w = 1.4) {
  const g = new THREE.Group(); const wood = mat("#966f42", 0.88);
  g.add(mesh(new THREE.BoxGeometry(w, 0.06, 0.72), wood, 0, 0.74, 0, true, true));
  for (const sx of [-1, 1]) for (const sz of [-0.29, 0.29])
    g.add(mesh(new THREE.BoxGeometry(0.07, 0.74, 0.07), mat("#6b4a2e", 0.9), sx * (w / 2 - 0.08), 0.37, sz));
  g.add(mesh(new THREE.BoxGeometry(w - 0.15, 0.05, 0.58), wood, 0, 0.22, 0));
  return g;
}
function trayProp(kind: number) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.045, 18), mat("#c8ccd2", 0.35, { metalness: 0.6 }), 0, 0.02, 0));
  if (kind === 0) for (let i = 0; i < 7; i++) {
    const d = mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.022, 14), mat(i % 2 ? "#f2d492" : "#eec27a", 0.85),
      Math.cos(i * 2.4) * 0.17, 0.06 + (i % 3) * 0.025, Math.sin(i * 2.4) * 0.17, false);
    d.rotation.set((i % 3 - 1) * 0.16, 0, (i % 2) * 0.18); g.add(d);
  } else if (kind === 1) for (let i = 0; i < 9; i++)
    g.add(blob(0.062, i % 3 ? "#3f9a4c" : "#57b368", Math.cos(i * 2.1) * 0.19, 0.09 + (i > 5 ? 0.09 : 0), Math.sin(i * 2.1) * 0.19, 0.9));
  else for (let i = 0; i < 5; i++) {
    const b = mesh(new THREE.BoxGeometry(0.20, 0.075, 0.14), mat(i % 2 ? "#8a5a33" : "#75502c", 0.7),
      (i % 3 - 1) * 0.17, 0.08 + Math.floor(i / 3) * 0.08, (Math.floor(i / 3) - 0.5) * 0.17, false);
    b.rotation.y = i * 0.35; g.add(b);
  }
  return g;
}
function trophyProp() {
  const g = new THREE.Group(); const gold = mat("#e8b13c", 0.3, { metalness: 0.75 });
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.09, 0.30, 16, 1, true), mat("#f0c94a", 0.3, { metalness: 0.75, side: THREE.DoubleSide }), 0, 0.42, 0));
  for (const sx of [-1, 1]) {
    const h = mesh(new THREE.TorusGeometry(0.10, 0.022, 8, 16, Math.PI), gold, sx * 0.17, 0.44, 0, false);
    h.rotation.z = sx * Math.PI / 2; g.add(h);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 10), gold, 0, 0.20, 0, false));
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.09, 14), mat("#5d4630", 0.8), 0, 0.045, 0));
  g.add(blob(0.075, "#3c8a3e", 0, 0.62, 0, 1.5));
  return g;
}
function fenceRun(n = 11, color = "#a8845a") {
  const g = new THREE.Group(); const m = mat(color, 0.95);
  for (let i = 0; i < n; i++) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.85, 8), m, (i - (n - 1) / 2) * 0.42, 0.42, 0));
  for (const y of [0.30, 0.62]) {
    const rail = mesh(new THREE.CylinderGeometry(0.028, 0.028, n * 0.42, 8), m, 0, y, 0.05, false);
    rail.rotation.z = Math.PI / 2; g.add(rail);
  }
  return g;
}
const ZX = [0, 16, 32, 48, 64, 80];
const SQUAT = { y: -0.58, legL: [-1.50, 2.85] as [number, number], legR: [-1.38, 2.72] as [number, number], lean: 0.42 };
const KNEEL = { y: -0.45, legL: [-1.35, 2.45] as [number, number], legR: [0.90, 0.67] as [number, number], lean: 0.34 };

export class Scene3d {
  root = new THREE.Group();
  hero: Person; ibu: Person; bapak: Person; warga1: Person; warga2: Person;
  pemuda: Person; mahasiswa: Person; petani: Person; anak: Person; anak2: Person; pejabat: Person;
  all: Person[]; zones: THREE.Group[] = [];
  motorA = motor("#2e7d6b");
  seed1 = seedling(0.78, 0); seed2 = seedling(0.74, 1); seed3 = seedling(0.78, 2); seed4 = seedling(0.72, 3);
  seedBasket = basketProp(1.05); basket2 = basketProp(0.95); hoe = hoeProp(); hoe2 = hoeProp();
  table = tableProp(1.6); trayK = trayProp(0); trayKl = trayProp(1); trayJ = trayProp(2);
  cert = certificate(); trophy = trophyProp();
  bagP = new THREE.Group();
  waveSlab = new THREE.Group(); robSlab = new THREE.Group(); frameB = new THREE.Group();
  chunks: THREE.Mesh[] = []; growTrees: THREE.Group[] = []; foam: THREE.Mesh[] = [];
  props: THREE.Object3D[] = [];
  constructor() {
    const sun = new THREE.DirectionalLight(0xfff2d8, 2.6);
    sun.position.set(7, 11, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 2, far: 34 });
    sun.shadow.bias = -0.0004; sun.shadow.radius = 4;
    this.root.add(new THREE.HemisphereLight(0xbfe0f5, 0x8a7a56, 0.95), sun, sun.target);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 14), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x4a90d9) }, mid: { value: new THREE.Color(0x9ec9ec) }, bot: { value: new THREE.Color(0xe6f2f8) } },
      vertexShader: "varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c=h>0.25?mix(mid,top,smoothstep(0.25,0.75,h)):mix(bot,mid,smoothstep(-0.05,0.25,h)); gl_FragColor=vec4(c,1.0); }",
    }));
    sky.position.x = 40; this.root.add(sky);
    this.buildZones();
    this.hero = new Person({ hair: "topi", hairColor: "#8a5a33", shirt: "#2e7d6b", accent: "#f0c94a", cloth: "stripes", pants: "#4a4238" });
    this.ibu = new Person({ hair: "kerudung", hairColor: "#7d4a9e", shirt: "#b84a6e", accent: "#ffffff", cloth: "dots", pants: "#5a3a5e", scale: 0.94 });
    this.bapak = new Person({ hair: "peci", shirt: "#7a5a34", accent: "#e8c98a", cloth: "batik", pants: "#4a4238", scale: 0.96, belly: 1.06 });
    this.warga1 = new Person({ hair: "topi", hairColor: "#c0392b", shirt: "#31517d", accent: "#f0c94a", cloth: "stripes", pants: "#3c3a34", scale: 0.98 });
    this.warga2 = new Person({ hair: "rambut", shirt: "#e8b13c", accent: "#31517d", cloth: "plaid", pants: "#4a4238", scale: 0.97 });
    this.pemuda = new Person({ hair: "rambut", shirt: "#d96c27", accent: "#ffffff", cloth: "stripes", pants: "#31435c", scale: 0.98 });
    this.mahasiswa = new Person({ hair: "rambut", shirt: "#f2ede2", accent: "#2e6da4", cloth: "plaid", pants: "#2b2e33", scale: 0.97, glasses: true });
    this.petani = new Person({ hair: "topi", hairColor: "#c9b06a", shirt: "#5a7a3a", accent: "#e8c98a", cloth: "batik", pants: "#4a4238", scale: 0.96 });
    this.anak = new Person({ hair: "rambut", shirt: "#e87ab0", accent: "#ffffff", cloth: "dots", pants: "#31517d", scale: 0.72 });
    this.anak2 = new Person({ hair: "kuncir", shirt: "#2e6da4", accent: "#f0c94a", cloth: "stripes", pants: "#5a3a5e", scale: 0.68 });
    this.pejabat = new Person({ hair: "peci", shirt: "#31517d", accent: "#e8c98a", cloth: "batik", pants: "#2b2e33", scale: 0.98, belly: 1.04 });
    this.all = [this.hero, this.ibu, this.bapak, this.warga1, this.warga2, this.pemuda, this.mahasiswa, this.petani, this.anak, this.anak2, this.pejabat];
    for (const p of this.all) this.root.add(p.group);
    this.bagP.add(mesh(new THREE.BoxGeometry(0.42, 0.34, 0.16), mat("#5d4630", 0.8), 0, -0.24, 0));
    this.bagP.add(mesh(new THREE.TorusGeometry(0.12, 0.02, 6, 16, Math.PI), mat("#33373d", 0.7), 0, -0.06, 0, false));
    this.bagP.add(mesh(new THREE.BoxGeometry(0.44, 0.08, 0.18), mat("#8a6a42", 0.8), 0, -0.12, 0, false));
    const seaM = mat("#2e8ab8", 0.35, { transparent: true, opacity: 0.92 });
    this.waveSlab.add(mesh(new THREE.BoxGeometry(9, 0.30, 1.5), seaM, 0, 0.15, -0.75, false));
    for (let i = 0; i < 9; i++) this.waveSlab.add(blob(0.17, "#f6fafc", -3.6 + i * 0.9, 0.30, 0.05, 0.55));
    this.robSlab.add(mesh(new THREE.BoxGeometry(11, 0.16, 3.6), mat("#4a90b8", 0.3, { transparent: true, opacity: 0.88 }), 0, 0.08, 0, false));
    for (let i = 0; i < 7; i++) this.robSlab.add(blob(0.13, "#e8f4fa", -3.3 + i * 1.1, 0.17, (i % 3 - 1) * 1.1, 0.4));
    for (let i = 0; i < 5; i++) this.chunks.push(blob(0.20 - i * 0.02, i % 2 ? "#7a6248" : "#8a7355", 0, 0, 0, 0.8));
    { // rangka bangunan alih fungsi (beat 29)
      const cm = mat("#b8b0a0", 0.9);
      for (const sx of [-1.1, 0, 1.1]) for (const sz of [-0.55, 0.55])
        this.frameB.add(mesh(new THREE.BoxGeometry(0.16, 2.3, 0.16), cm, sx, 1.15, sz));
      for (const y of [1.15, 2.3]) {
        this.frameB.add(mesh(new THREE.BoxGeometry(2.5, 0.16, 0.16), cm, 0, y, -0.55));
        this.frameB.add(mesh(new THREE.BoxGeometry(2.5, 0.16, 0.16), cm, 0, y, 0.55));
        this.frameB.add(mesh(new THREE.BoxGeometry(0.16, 0.16, 1.25), cm, -1.1, y, 0));
        this.frameB.add(mesh(new THREE.BoxGeometry(0.16, 0.16, 1.25), cm, 1.1, y, 0));
      }
      this.frameB.add(mesh(new THREE.BoxGeometry(2.5, 0.1, 1.25), mat("#c9c0ae", 0.9), 0, 1.22, 0, false, true));
    }
    this.props = [this.motorA.group, this.seed1, this.seed2, this.seed3, this.seed4,
      this.seedBasket, this.basket2, this.hoe, this.hoe2, this.table, this.trayK, this.trayKl, this.trayJ,
      this.cert, this.trophy, this.bagP, this.waveSlab, this.robSlab, this.frameB, ...this.chunks];
    for (const p of this.props) this.root.add(p);
  }
  private clouds(zg: THREE.Group) {
    for (const [x, y, z, sc] of [[-4, 7.6, -15, 1.25], [5, 8.6, -17, 1.6], [11, 7.4, -14, 1.1]] as [number, number, number, number][]) {
      const cl = new THREE.Group();
      for (let i = 0; i < 6; i++) { const b = blob(0.65 + (i % 3) * 0.3, "#f6fafc", (i - 2.5) * 0.72, (i % 2) * 0.24, (i % 3) * 0.2 - 0.2, 0.6); b.castShadow = false; cl.add(b); }
      cl.position.set(x, y, z); cl.scale.setScalar(sc); zg.add(cl);
    }
  }
  private groundTex(color: string, accent: string[], key: string) {
    return matTex(canvasTex(key, 256, 256, (c, w, h) => {
      c.fillStyle = color; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { c.fillStyle = accent[(i * 7) % accent.length]; c.fillRect((i * 53) % w, (i * 97) % h, 3, 5); }
    }, 12, 12));
  }
  private sea(zg: THREE.Group, zEdge = -2.7) {
    const sea = mesh(new THREE.PlaneGeometry(34, 20), mat("#2e8ab8", 0.32), 0, -0.04, zEdge - 10, false, true);
    sea.rotation.x = -Math.PI / 2; zg.add(sea);
    const deep = mesh(new THREE.PlaneGeometry(34, 7), mat("#22709e", 0.35), 0, -0.03, zEdge - 15.5, false);
    deep.rotation.x = -Math.PI / 2; zg.add(deep);
    for (let i = 0; i < 3; i++) {
      const f = mesh(new THREE.BoxGeometry(15, 0.035, 0.20), mat("#f6fafc", 0.6, { transparent: true, opacity: 0.85 - i * 0.2 }), 0, 0.005, zEdge - 0.25 - i * 0.85, false);
      f.userData.baseZ = zEdge - 0.25 - i * 0.85; f.userData.ph = i * 1.7;
      zg.add(f); this.foam.push(f);
    }
  }
  private buildZones() {
    const mk = (i: number) => { const zg = new THREE.Group(); zg.position.x = ZX[i]; this.root.add(zg); this.zones.push(zg); return zg; };
    const put = (zg: THREE.Group, o: THREE.Object3D, x: number, z: number, ry = 0) => { o.position.set(x, 0, z); o.rotation.y = ry; zg.add(o); return o; };
    { const zg = mk(0);
      const mud = mesh(new THREE.PlaneGeometry(30, 16), this.groundTex("#8a7355", ["#7a6248", "#9a8464", "#6e5a42"], "lumpur45"), 0, -0.02, 2.2, false, true);
      mud.rotation.x = -Math.PI / 2; zg.add(mud);
      this.sea(zg, -2.7); this.clouds(zg);
      for (const [x, z, s] of [[-2.3, 1.5, 1.1], [2.5, 1.9, 0.9], [-1.2, -1.4, 0.8], [1.8, -1.8, 1.0]] as [number, number, number][]) {
        const pud = mesh(new THREE.CylinderGeometry(0.55 * s, 0.55 * s, 0.015, 18), mat("#5a9ec4", 0.25), x, 0.0, z, false);
        pud.scale.z = 0.62; zg.add(pud);
      }
      for (const [x, z, ry, wall, roof] of [[-3.6, -2.2, 0.35, "#f2e3c2", "#b84a3a"], [3.8, -2.5, -0.3, "#cfe0ea", "#31517d"]] as [number, number, number, string, string][]) {
        const h = house(2.7, 2.1, 2.5, wall, roof); h.position.set(x, 0.55, z); h.rotation.y = ry; zg.add(h);
        for (const sx of [-1, 1]) for (const sz of [-1, 1])
          zg.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.6, 8), mat("#6b4a2e", 0.95), x + sx * 1.05, 0.27, z + sz * 0.95));
      }
      put(zg, kelapaTree(0.95), -2.9, -1.2); put(zg, kelapaTree(0.8), 3.1, -0.9);
      put(zg, mangroveTree(0.85, 3), -2.2, -2.3); put(zg, mangroveTree(0.75, 5), 2.4, -2.4);
      put(zg, boatProp(0.9), 3.4, -5.6, 0.5); put(zg, boatProp(0.7), -4.6, -7.2, -0.4);
      for (let i = 0; i < 7; i++) put(zg, seedling(0.85 + (i % 3) * 0.12, i % 3), -2.7 + i * 0.9, -1.55 - (i % 2) * 0.35);
      for (let i = 0; i < 5; i++) put(zg, seedling(0.52, (i + 1) % 3), -2.6 + i * 1.3 + 0.65, 2.05 + (i % 2) * 0.3);
      for (const sx of [-1.9, 1.9]) zg.add(mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.5, 8), mat("#a8845a", 0.95), sx, 0.75, -2.0));
      zg.add(mesh(new THREE.BoxGeometry(3.8, 0.05, 0.05), mat("#a8845a", 0.95), 0, 1.42, -2.0, false));
    }
    { const zg = mk(1);
      const gnd = mesh(new THREE.PlaneGeometry(30, 20), this.groundTex("#77a854", ["#679a46", "#86b862", "#97b45e"], "kampung45"), 0, -0.02, -3, false, true);
      gnd.rotation.x = -Math.PI / 2; zg.add(gnd);
      zg.add(mesh(new THREE.BoxGeometry(30, 0.04, 3.2), mat("#9a8a6e", 0.98), 0, 0.0, 0.55, false, true));
      for (let i = -6; i <= 6; i++) zg.add(mesh(new THREE.BoxGeometry(0.7, 0.015, 0.14), mat("#e8e2cc", 0.85), i * 1.6, 0.03, 0.55, false));
      this.clouds(zg);
      put(zg, house(3.3, 2.6, 2.9, "#f2e3c2", "#b84a3a"), -2.5, -3.6, 0.22);
      put(zg, house(3.0, 2.4, 2.7, "#cfe0ea", "#31517d"), 0.5, -4.0, -0.08);
      put(zg, house(3.2, 2.5, 2.8, "#f6d8b8", "#2e7d6b"), 3.3, -3.7, -0.3);
      put(zg, tree(1.0), -3.6, -1.8); put(zg, kelapaTree(0.9), 3.9, -1.7);
      put(zg, bush(1.05), -1.7, -2.1); put(zg, bush(0.9), 2.1, -2.2);
      put(zg, fenceRun(12), 0, -2.15);
      const warung = new THREE.Group();
      warung.add(mesh(new THREE.BoxGeometry(1.9, 1.05, 0.8), mat("#966f42", 0.9), 0, 0.55, 0, true, true));
      const awn = mesh(new THREE.BoxGeometry(2.2, 0.06, 1.25), mat("#d96c27", 0.85), 0, 1.72, 0.18); awn.rotation.x = 0.28; warung.add(awn);
      for (const sx of [-0.95, 0.95]) warung.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.75, 8), mat("#6b4a2e", 0.9), sx, 0.87, 0.45, false));
      for (let i = 0; i < 8; i++) warung.add(blob(0.11, ["#e86a2a", "#f0c94a", "#d63a2e", "#5aa64a"][i % 4], -0.7 + (i % 4) * 0.45, 1.16 + Math.floor(i / 4) * 0.16, 0.18, 0.9));
      put(zg, warung, 2.55, -1.55, -0.12);
      for (let i = 0; i < 8; i++) zg.add(blob(0.08, LEAF[i % 5], -3.0 + i * 0.85, 0.07, 2.5 + (i % 2) * 0.3, 0.7));
    }
    { const zg = mk(2);
      const gnd = mesh(new THREE.PlaneGeometry(30, 20), this.groundTex("#6e8a52", ["#5d7a44", "#7d9a5e", "#8a9a62"], "tambak45"), 0, -0.03, -3, false, true);
      gnd.rotation.x = -Math.PI / 2; zg.add(gnd);
      this.clouds(zg);
      for (let r = 0; r < 3; r++) {
        zg.add(mesh(new THREE.BoxGeometry(9.5, 0.06, 1.55), mat(r % 2 ? "#3a8ab8" : "#2e7fa8", 0.28), 0, 0.02, -2.6 + r * 1.95, false, true));
        zg.add(mesh(new THREE.BoxGeometry(9.5, 0.22, 0.42), mat("#8a7355", 0.98), 0, 0.10, -1.68 + r * 1.95, false, true));
      }
      for (let i = 0; i < 6; i++) put(zg, mangroveTree(0.62 + (i % 3) * 0.1, 11 + i), -3.4 + i * 1.35, -3.9 - (i % 2) * 0.4);
      const hut = new THREE.Group();
      for (const sx of [-0.55, 0.55]) for (const sz of [-0.45, 0.45])
        hut.add(mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.5, 8), mat("#6b4a2e", 0.95), sx, 0.75, sz));
      hut.add(mesh(new THREE.BoxGeometry(1.5, 0.08, 1.2), mat("#a8845a", 0.95), 0, 1.52, 0));
      const hroof = mesh(new THREE.ConeGeometry(1.25, 0.7, 4), mat("#b84a3a", 0.9, { flatShading: true }), 0, 1.95, 0);
      hroof.rotation.y = Math.PI / 4; hut.add(hroof);
      put(zg, hut, 2.9, -1.1, -0.2);
      put(zg, kelapaTree(0.9), -3.9, -1.6); put(zg, tree(0.9), 4.2, -2.6);
      for (let i = 0; i < 7; i++) put(zg, seedling(0.75, i % 3), -3.0 + i * 1.0, 1.85 + (i % 2) * 0.3);
    }
    { const zg = mk(3);
      const gnd = mesh(new THREE.PlaneGeometry(30, 20), this.groundTex("#7a9a52", ["#6a8a44", "#8aaa5e", "#97b45e"], "bibit45"), 0, -0.02, -3, false, true);
      gnd.rotation.x = -Math.PI / 2; zg.add(gnd);
      this.clouds(zg);
      put(zg, house(3.4, 2.6, 3.0, "#e8f0d8", "#2e6da4"), -2.8, -4.2, 0.25);
      put(zg, house(2.9, 2.3, 2.6, "#f6d8b8", "#b84a3a"), 3.4, -4.3, -0.3);
      put(zg, tree(1.05), 4.3, -2.2); put(zg, kelapaTree(0.9), -4.4, -2.0);
      for (let r = 0; r < 3; r++) {
        zg.add(mesh(new THREE.BoxGeometry(8.6, 0.14, 0.8), mat("#6e5a42", 0.98), 0, 0.07, -2.3 + r * 1.25, false, true));
        for (let i = 0; i < 10; i++) {
          const x = -3.8 + i * 0.84 + (r % 2) * 0.3, z = -2.3 + r * 1.25;
          zg.add(mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.24, 10), mat("#2b2e33", 0.9), x, 0.24, z, false));
          put(zg, seedling(0.62, (i + r) % 3), x, z).position.y = 0.34;
        }
      }
      for (const sx of [-3.4, 3.4]) for (const sz of [-2.9, 0.6])
        zg.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.5, 8), mat("#6b4a2e", 0.95), sx, 1.25, sz));
      zg.add(mesh(new THREE.BoxGeometry(7.4, 0.04, 4.0), mat("#2e4a3a", 0.95, { transparent: true, opacity: 0.32 }), 0, 2.78, -1.15, false));
      put(zg, fenceRun(13, "#7a9a5a"), 0, -3.35);
    }
    { const zg = mk(4);
      const mud = mesh(new THREE.PlaneGeometry(30, 16), this.groundTex("#7d6a4e", ["#6e5a42", "#8a7858", "#5d7a44"], "hutan45"), 0, -0.02, 2.2, false, true);
      mud.rotation.x = -Math.PI / 2; zg.add(mud);
      this.sea(zg, -3.4); this.clouds(zg);
      zg.add(mesh(new THREE.BoxGeometry(1.5, 0.04, 9), mat("#9a8464", 0.98), 0, 0.0, 0.4, false, true));
      for (let i = 0; i < 5; i++) {
        put(zg, mangroveTree(0.95 + (i % 3) * 0.14, 21 + i), -3.6 + i * 1.8, -2.9 - (i % 2) * 0.5);
        put(zg, mangroveTree(0.8 + (i % 2) * 0.16, 31 + i), -3.2 + i * 1.7, -1.35 - (i % 3) * 0.35);
      }
      put(zg, mangroveTree(1.0, 41), -2.75, 0.55); put(zg, mangroveTree(0.92, 43), 2.85, 0.35);
      put(zg, boatProp(0.8), -3.8, -6.4, 0.4);
      for (let i = 0; i < 4; i++) {
        const t = mangroveTree(0.55, 51 + i);
        t.position.set(-1.65 + i * 1.1, 0, -0.55 - (i % 2) * 0.4);
        zg.add(t); this.growTrees.push(t);
      }
      for (let i = 0; i < 6; i++) put(zg, seedling(0.55, i % 3), -2.9 + i * 1.15 + 0.55, 2.0 + (i % 2) * 0.35);
    }
    { const zg = mk(5);
      const gnd = mesh(new THREE.PlaneGeometry(30, 20), this.groundTex("#6da34e", ["#5d9440", "#7db35c", "#a8a86a"], "halaman45"), 0, -0.02, -3, false, true);
      gnd.rotation.x = -Math.PI / 2; zg.add(gnd);
      this.clouds(zg);
      put(zg, house(4.5, 2.9, 3.4, "#f2e3c2", "#a85a3a"), 0, -4.0, 0.05);
      put(zg, house(2.7, 2.2, 2.5, "#cfe0ea", "#31517d"), -3.9, -3.6, 0.4);
      put(zg, house(2.7, 2.2, 2.5, "#f6d8b8", "#2e7d6b"), 4.0, -3.8, -0.4);
      zg.add(mesh(new THREE.BoxGeometry(4.8, 0.14, 1.8), mat("#c9b088", 0.95), 0, 0.07, -1.7, false, true));
      for (const sx of [-2.15, 2.15]) zg.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.4, 10), mat("#8a6a42", 0.9), sx, 1.2, -1.05));
      const proof = mesh(new THREE.BoxGeometry(5.1, 0.09, 2.1), mat("#a85a3a", 0.9), 0, 2.48, -1.6); proof.rotation.x = 0.16; zg.add(proof);
      zg.add(mesh(new THREE.BoxGeometry(3.4, 0.55, 0.04), mat("#2e7d6b", 0.9), 0, 2.02, -1.02, false));
      zg.add(mesh(new THREE.BoxGeometry(3.4, 0.13, 0.045), mat("#f0c94a", 0.9), 0, 1.83, -1.02, false));
      put(zg, tree(1.05), -3.1, -1.5); put(zg, kelapaTree(0.9), 3.3, -1.7);
      put(zg, bush(1.1), -2.6, -0.6); put(zg, bush(0.95), 2.7, -0.5);
      const stove = new THREE.Group();
      stove.add(mesh(new THREE.CylinderGeometry(0.34, 0.40, 0.5, 14), mat("#8a8178", 0.95), 0, 0.25, 0));
      stove.add(mesh(new THREE.CylinderGeometry(0.42, 0.30, 0.14, 16, 1, true), mat("#33373d", 0.5, { metalness: 0.5, side: THREE.DoubleSide }), 0, 0.56, 0));
      for (let i = 0; i < 4; i++) stove.add(blob(0.09, "#f2d492", Math.cos(i * 1.7) * 0.18, 0.62, Math.sin(i * 1.7) * 0.18, 0.35));
      put(zg, stove, 1.85, 0.15);
      for (let i = 0; i < 8; i++) zg.add(blob(0.07, ["#e87ab0", "#f0c94a", "#ffffff"][i % 3], -2.4 + i * 0.68, 0.16, 2.2 + (i % 2) * 0.25, 1));
    }
  }
  update(frame: number, cam: THREE.PerspectiveCamera) {
    const { beat, u, lf } = beatLocal(frame);
    const f = frame;
    const mouth = LIP_OPEN[f] ?? 0;
    const mouthW = LIP_W[f] ?? 1;
    const blink = f % 97 < 4 ? 1 : 0;
    for (const p of this.all) p.group.visible = false;
    for (const p of this.props) p.visible = false;
    for (const z of this.zones) z.visible = false;
    for (const fm of this.foam) fm.position.z = fm.userData.baseZ + Math.sin(f * 0.045 + fm.userData.ph) * 0.16;
    const grow = beat < 16 ? 0.32 : beat === 16 ? lerp(0.32, 1.0, seg(u, 0.1, 0.9)) : 1.0;
    for (const t of this.growTrees) t.scale.setScalar(0.55 * grow + 0.28);
    const show = (...ps: Person[]) => { for (const p of ps) p.group.visible = true; };
    const prop = (o: THREE.Object3D, zone: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => {
      o.visible = true; o.position.set(ZX[zone] + x * 0.72, y, z); o.rotation.set(rx, ry, rz); return o;
    };
    const P = (p: Person, zone: number, pose: Pose) => {
      const isHero = p === this.hero;
      p.pose({ mouth: isHero ? mouth : 0, mouthW: isHero ? mouthW : 1, blink, ...pose, x: ZX[zone] + (pose.x ?? 0) * 0.68 });
    };
    const walk = (p: Person, zone: number, pose: Pose, phase: number, amp = 1) => P(p, zone, p.walkPose(pose, phase, amp));
    const camTo = (zone: number, dist: number, xoff = 0, y = 1.66, lookY = 0.98, lookX = 0) => {
      cam.position.set(ZX[zone] + xoff, y + 0.05, dist + 0.55);
      cam.lookAt(ZX[zone] + lookX, lookY + 0.13, 0);
    };
    // Shot v2: [camX,camY,camZ, lookX,lookY,lookZ] offset dunia dari zona
    // (aktor x terkompres x0,68 di P(), jadi lookX sudah koordinat dunia).
    // Interpolasi smoothstep seg() = gerak mulai/berhenti lembut, tanpa goyang.
    type Shot = [number, number, number, number, number, number];
    const camShot = (zone: number, a: Shot, b: Shot, t = seg(u, 0.04, 0.96)) => {
      cam.position.set(ZX[zone] + lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
      cam.lookAt(ZX[zone] + lerp(a[3], b[3], t), lerp(a[4], b[4], t), lerp(a[5], b[5], t));
    };
    const zoneOf: Record<number, number> = { 1: 0, 2: 1, 3: 1, 4: 1, 5: 0, 6: 2, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 3, 14: 3, 15: 0, 16: 4, 17: 4, 18: 2, 19: 4, 20: 0, 21: 5, 22: 5, 23: 4, 24: 4, 25: 5, 26: 0, 27: 3, 28: 1, 29: 0, 30: 0, 31: 0, 32: 4, 33: 4 };
    const zone = zoneOf[beat] ?? 0;
    this.zones[zone].visible = true;
    const ph = lf * 0.30;
    const plantHands = (t: number): Partial<Pose> => {
      const hy = lerp(0.94, 0.74, t);
      return { handLTarget: [-0.13, hy, 0.44], handRTarget: [0.13, hy, 0.44], headPitch: 0.42 };
    };
    switch (beat) {
      case 1: {
        show(this.hero, this.warga1, this.warga2);
        const t = seg(u, 0.08, 0.55), pat = seg(u, 0.6, 0.95);
        P(this.hero, 0, { x: -0.45, z: 0.25, rotY: 0.28, expr: "serius", ...SQUAT, ...plantHands(t),
          ...(pat > 0 ? { handLTarget: [-0.24, 0.72, 0.46] as [number, number, number], handRTarget: [0.24, 0.72, 0.46] as [number, number, number] } : {}) });
        prop(this.seed1, 0, -0.32, lerp(0.18, 0.02, t), 0.72, 0.1);
        prop(this.seedBasket, 0, -1.05, 0, 0.75);
        P(this.warga1, 0, { x: 0.85, z: -0.35, rotY: -0.55, expr: "senyum", armL: [-0.35, 1.25, 0.05], armR: [0.2, 0.35, 1.1], headYaw: -0.3 });
        P(this.warga2, 0, { x: 1.12, z: 0.15, rotY: -0.7, expr: "senyum", armL: [-1.2, 0.2, 0.15], armR: [0.2, 0.35, 1.1], headYaw: -0.35 });
        camShot(0, [1.35, 1.36, 4.58, 0.08, 0.82, 0.30], [0.95, 1.50, 4.18, 0.05, 0.84, 0.30]);
        break; }
      case 2: {
        show(this.hero, this.ibu);
        const x = lerp(-1.7, -0.35, seg(u, 0, 0.6));
        if (u < 0.6) walk(this.hero, 1, { x, z: 0.35, rotY: 1.25, expr: "senyum" }, ph);
        else P(this.hero, 1, { x, z: 0.35, rotY: 0.15, expr: "senyum", armR: [-2.55, 0.4, 0.3 + Math.sin(f * 0.35) * 0.28], armL: [0.15, 0.22, 0.3], headYaw: Math.sin(f * 0.05) * 0.08 });
        P(this.ibu, 1, { x: 0.95, z: -0.75, rotY: -0.4, expr: "senyum", handLTarget: [-0.2, 0.82, 0.34], handRTarget: [0.2, 0.82, 0.34] });
        prop(this.basket2, 1, 0.82, 0.48, -0.42);
        camShot(1, [-0.30, 1.54, 4.38, -0.62, 0.98, 0.35], [0.58, 1.62, 4.28, 0.05, 1.00, 0.35]);
        break; }
      case 3: {
        show(this.hero, this.bapak);
        const x = lerp(-1.55, 0.15, seg(u, 0.05, 0.85));
        walk(this.hero, 1, { x, z: 0.45, rotY: 1.3, expr: "netral", armR: [0.25, 0.3, 0.35] }, ph);
        prop(this.bagP, 1, x + 0.12, 0.86, 0.78, 0.2);
        prop(this.motorA.group, 1, 0.92, 0, 0.45, 0);
        P(this.bapak, 1, { x: -1.15, z: -0.95, rotY: 0.45, expr: "senyum", armR: [-2.4, 0.35, 0.3], armL: [0.15, 0.22, 0.3], headYaw: 0.3 });
        camShot(1, [1.72, 2.04, 4.86, -0.02, 0.96, 0.35], [1.32, 1.88, 4.62, 0.06, 0.98, 0.35]);
        break; }
      case 4: {
        show(this.hero, this.ibu, this.warga1);
        const rise = seg(u, 0.05, 0.6);
        prop(this.robSlab, 1, 0, lerp(-0.14, 0.0, rise), 0.55);
        const x = lerp(-1.25, 0.45, seg(u, 0.15, 0.95));
        walk(this.hero, 1, { x, z: 0.55, rotY: 1.2, expr: "serius",
          handLTarget: [-0.22, 1.05, 0.36], handRTarget: [0.22, 1.05, 0.36], lean: 0.12 }, ph * 0.75, 0.8);
        prop(this.seedBasket, 1, x + 0.34, 0.78, 0.62);
        P(this.ibu, 1, { x: 1.35, z: -0.55, y: 0.14, rotY: -0.5, expr: "kaget", armL: [-0.9, 0.35, 0.5], armR: [-0.9, 0.35, 0.5], headYaw: -0.3 });
        P(this.warga1, 1, { x: -1.5, z: -0.7, y: 0.14, rotY: 0.5, expr: "serius", handLTarget: [-0.2, 1.0, 0.34], handRTarget: [0.2, 1.0, 0.34] });
        prop(this.basket2, 1, -1.38, 0.72, -0.38);
        camShot(1, [0.28, 1.08, 4.78, -0.42, 0.88, 0.45], [1.58, 1.20, 4.58, 0.40, 0.92, 0.45]);
        break; }
      case 5: {
        show(this.hero);
        P(this.hero, 0, { x: -0.55, z: -0.55, rotY: 0.55, expr: "sedih", ...KNEEL,
          handRTarget: [0.30, 0.62, 0.48], handLTarget: [-0.28, 0.78, 0.30], headPitch: 0.45, headYaw: 0.25 });
        for (let i = 0; i < this.chunks.length; i++) {
          const t = seg(u, 0.15 + i * 0.14, 0.45 + i * 0.14);
          prop(this.chunks[i], 0, 0.35 + i * 0.42, lerp(0.32, -0.05, t * t), lerp(-1.85, -2.75, t), i * 0.8, t * 2.2, t * 1.4);
        }
        prop(this.waveSlab, 0, 0.4, -0.05, lerp(-3.6, -2.55, seg(u, 0.1, 0.8)));
        camShot(0, [1.08, 2.08, 3.30, -0.30, 0.78, -0.30], [0.88, 1.92, 3.18, 0.24, 0.50, -1.02]);
        break; }
      case 6: {
        show(this.hero, this.petani);
        const t = seg(u, 0.1, 0.85);
        prop(this.robSlab, 2, -0.6, lerp(-0.16, -0.02, t), -0.65);
        P(this.hero, 2, { x: -0.75, z: 0.75, rotY: 0.35, expr: "sedih", armR: [-1.3, 0.2, 0.15], armL: [0.15, 0.22, 0.3], headPitch: 0.18 });
        P(this.petani, 2, { x: 0.55, z: 0.65, rotY: -0.3, expr: "sedih", armL: [-0.8, 0.3, 0.7], armR: [-0.8, 0.3, 0.7], headPitch: 0.3, headYaw: -0.2 });
        prop(this.hoe, 2, 1.15, 0, 0.85, 0.3, 0, 0.28);
        camShot(2, [1.56, 1.74, 4.06, -0.16, 0.96, 0.55], [1.30, 1.64, 3.86, -0.18, 0.96, 0.55]);
        break; }
      case 7: {
        show(this.hero);
        const x = lerp(-1.8, -0.4, seg(u, 0.02, 0.72));
        if (u < 0.72) {
          walk(this.hero, 0, { x, z: 0.4, rotY: 1.25, expr: "serius",
            handLTarget: [-0.22, 0.88, 0.36], handRTarget: [0.22, 0.88, 0.36] }, ph);
          prop(this.seedBasket, 0, x + 0.36, 0.58, 0.48);
        } else {
          const k = seg(u, 0.72, 0.95);
          P(this.hero, 0, { x, z: 0.4, rotY: lerp(1.25, 0.3, k), expr: "serius",
            y: lerp(0, SQUAT.y, k), legL: [lerp(0, -1.5, k), lerp(0.04, 2.85, k)], legR: [lerp(0, -1.38, k), lerp(0.04, 2.72, k)],
            lean: lerp(0.1, 0.42, k), handLTarget: [-0.22, lerp(0.88, 0.95, k), 0.40], handRTarget: [0.22, lerp(0.88, 0.95, k), 0.40], headPitch: 0.35 * k });
          prop(this.seedBasket, 0, x + 0.55, Math.max(0, 0.58 - k * 1.5), 0.75);
          prop(this.seed1, 0, x + 0.18, lerp(0.55, 0.30, k), 0.85, 0.1);
        }
        camShot(0, [0.52, 1.54, 4.32, -0.72, 0.98, 0.40], [1.00, 1.36, 4.02, -0.08, 0.82, 0.40]);
        break; }
      case 8: {
        show(this.hero);
        const t1 = seg(u, 0.05, 0.42), t2 = seg(u, 0.55, 0.92);
        P(this.hero, 0, { x: -0.35, z: 0.3, rotY: 0.32, expr: "serius", ...SQUAT, ...plantHands(Math.max(t1, t2)) });
        prop(this.seed1, 0, -0.20, lerp(0.20, 0.02, t1), 0.78, 0.1);
        prop(this.seed2, 0, 0.42, lerp(0.20, 0.02, t2), 0.62, -0.15);
        prop(this.seedBasket, 0, -0.82, 0, 0.8);
        prop(this.seed3, 0, -1.0, 0.30, 0.8, 0.4, 0, 0.25);
        camShot(0, [1.12, 0.72, 3.36, -0.28, 0.66, 0.60], [0.72, 0.86, 3.18, -0.18, 0.70, 0.60]);
        break; }
      case 9: {
        show(this.hero, this.warga1, this.bapak);
        const t = seg(u, 0.1, 0.8);
        P(this.hero, 0, { x: -0.7, z: 0.3, rotY: 0.3, expr: "serius", ...KNEEL, ...plantHands(t) });
        prop(this.seed1, 0, -0.52, lerp(0.18, 0.02, t), 0.82, 0.1);
        prop(this.seedBasket, 0, -1.35, 0, 0.85);
        P(this.warga1, 0, { x: 0.55, z: -0.5, rotY: -0.6, expr: "senyum", armL: [-0.35, 1.25, 0.05], armR: [0.2, 0.4, 1.2], headYaw: -0.3 });
        P(this.bapak, 0, { x: 1.3, z: 0.05, rotY: -0.75, expr: "netral", armL: [-0.5, 0.3, 1.3], armR: [-0.5, 0.3, 1.3], headYaw: -0.35 });
        camShot(0, [-1.84, 1.80, 4.34, 0.16, 0.90, 0.10], [-1.56, 1.70, 4.12, 0.12, 0.90, 0.10]);
        break; }
      case 10: {
        show(this.hero);
        const adv = seg(u, 0.08, 0.5), rec = seg(u, 0.58, 0.95);
        prop(this.waveSlab, 0, 0, -0.04, lerp(-3.9, -1.55, adv) + rec * 1.5);
        P(this.hero, 0, { x: -0.85, z: 0.55, rotY: 0.4, expr: u > 0.6 ? "lega" : "serius",
          armR: [-1.15, 0.25, 0.2], armL: [0.15, 0.22, 0.3], headPitch: 0.15, lean: 0.08 });
        prop(this.seed1, 0, 0.1, 0.02, -0.75, 0.1, 0, Math.sin(f * 0.12) * 0.04 * adv * (1 - rec));
        prop(this.seed2, 0, 0.85, 0.02, -0.95, -0.1, 0, Math.sin(f * 0.12 + 1) * 0.04 * adv * (1 - rec));
        prop(this.seedBasket, 0, -1.45, 0, 0.85);
        camShot(0, [-1.46, 1.48, 4.46, -0.44, 0.96, 0.30], [-0.66, 1.32, 4.36, 0.16, 0.66, -0.55]);
        break; }
      case 11: {
        show(this.hero, this.warga2);
        const x = lerp(1.75, 0.35, seg(u, 0.02, 0.62));
        if (u < 0.62) {
          walk(this.hero, 0, { x, z: 0.45, rotY: -1.25, expr: "serius",
            handLTarget: [-0.22, 0.88, 0.36], handRTarget: [0.22, 0.88, 0.36] }, ph);
          prop(this.seedBasket, 0, x - 0.36, 0.58, 0.53);
        } else {
          const t = seg(u, 0.68, 0.97);
          P(this.hero, 0, { x, z: 0.45, rotY: -0.25, expr: "serius", ...SQUAT, ...plantHands(t) });
          prop(this.seed1, 0, x - 0.05, lerp(0.18, 0.02, t), 0.92, 0.1);
          prop(this.seedBasket, 0, x + 0.72, 0, 0.85);
        }
        P(this.warga2, 0, { x: -1.35, z: -0.55, rotY: 0.65, expr: "kaget", armL: [-0.7, 0.3, 0.4], armR: [-0.7, 0.3, 0.4], headYaw: 0.35 });
        camShot(0, [-0.54, 1.54, 4.52, 0.82, 0.96, 0.45], [-1.12, 1.40, 4.28, 0.16, 0.82, 0.45]);
        break; }
      case 12: {
        show(this.hero, this.ibu, this.anak);
        const t = seg(u, 0.1, 0.85);
        P(this.hero, 0, { x: -0.95, z: 0.3, rotY: 0.3, expr: "senyum", ...SQUAT, ...plantHands(t) });
        prop(this.seed1, 0, -0.80, lerp(0.18, 0.02, t), 0.78, 0.1);
        P(this.ibu, 0, { x: 0.15, z: 0.35, rotY: 0.15, expr: "senyum", ...KNEEL,
          handLTarget: [-0.13, lerp(1.0, 0.8, t), 0.44], handRTarget: [0.13, lerp(1.0, 0.8, t), 0.44], headPitch: 0.4 });
        prop(this.seed2, 0, 0.30, lerp(0.18, 0.02, t), 0.85, -0.1);
        P(this.anak, 0, { x: 1.15, z: 0.55, rotY: -0.35, expr: "senyum",
          handLTarget: [-0.2, 0.8, 0.34], handRTarget: [0.2, 0.8, 0.34], headYaw: -0.2 });
        prop(this.basket2, 0, 1.02, 0.30, 0.88);
        prop(this.seed3, 0, 1.02, 0.68, 0.88, 0.3, 0, 0.2);
        camShot(0, [1.86, 1.68, 4.68, 0.06, 0.82, 0.40], [1.32, 1.52, 4.46, 0.08, 0.82, 0.40]);
        break; }
      case 13: {
        show(this.hero, this.pemuda, this.warga1);
        const x1 = lerp(2.1, 0.85, seg(u, 0.02, 0.7));
        walk(this.pemuda, 3, { x: x1, z: 0.95, rotY: -1.25, expr: "senyum",
          handLTarget: [-0.22, 0.88, 0.36], handRTarget: [0.22, 0.88, 0.36] }, ph);
        prop(this.seedBasket, 3, x1 - 0.36, 0.58, 1.03);
        const x2 = lerp(2.7, 1.55, seg(u, 0.1, 0.85));
        walk(this.warga1, 3, { x: x2, z: 0.35, rotY: -1.3, expr: "netral", armR: [-0.9, 0.35, 0.5] }, ph + 2.1, 0.9);
        prop(this.hoe, 3, x2 - 0.30, 0.55, 0.55, 0, 0, 0.85);
        P(this.hero, 3, { x: -0.75, z: 0.75, rotY: 0.65, expr: "senyum", armR: [-1.5, 0.3, 0.2], armL: [0.15, 0.22, 0.3], headYaw: 0.35 });
        camShot(3, [1.40, 1.74, 4.92, 0.22, 0.96, 0.60], [0.40, 1.62, 4.72, -0.08, 0.94, 0.60]);
        break; }
      case 14: {
        show(this.hero, this.mahasiswa, this.pemuda);
        const t = seg(u, 0.25, 0.7);
        P(this.hero, 3, { x: -0.7, z: 0.7, rotY: 0.7, expr: "senyum",
          handRTarget: [0.34, 1.02, 0.42], handLTarget: [-0.3, 0.8, 0.3], headYaw: 0.3 });
        P(this.mahasiswa, 3, { x: 0.55, z: 0.7, rotY: -0.7, expr: "senyum",
          handLTarget: [-0.34, 1.0, 0.42], handRTarget: [0.3, 0.8, 0.3], headYaw: -0.3 });
        prop(this.seed1, 3, lerp(-0.28, 0.14, t), 0.52, 1.02, 0.1, 0, lerp(0.15, -0.1, t));
        const x = lerp(-2.0, -1.45, seg(u, 0.05, 0.8));
        walk(this.pemuda, 3, { x, z: 0.15, rotY: 1.25, expr: "senyum",
          handLTarget: [-0.22, 0.88, 0.36], handRTarget: [0.22, 0.88, 0.36] }, ph, 0.9);
        prop(this.basket2, 3, x + 0.36, 0.58, 0.23);
        camShot(3, [1.46, 1.68, 3.86, -0.12, 0.96, 0.70], [1.20, 1.62, 3.64, -0.08, 0.96, 0.70]);
        break; }
      case 15: {
        show(this.hero, this.ibu, this.pemuda, this.mahasiswa);
        const t = seg(u, 0.12, 0.88);
        const planters: [Person, number, THREE.Group][] = [
          [this.hero, -1.35, this.seed1], [this.ibu, -0.45, this.seed2],
          [this.pemuda, 0.45, this.seed3], [this.mahasiswa, 1.35, this.seed4]];
        for (const [p, x, sd] of planters) {
          P(p, 0, { x, z: 0.35, rotY: 0.18, expr: p === this.hero ? "serius" : "senyum", ...SQUAT, ...plantHands(t) });
          prop(sd, 0, x + 0.13, lerp(0.18, 0.02, t), 0.82, 0.1);
        }
        camShot(0, [-2.52, 1.50, 4.46, -0.30, 0.78, 0.35], [-1.70, 1.66, 4.92, -0.08, 0.82, 0.35]);
        break; }
      case 16: {
        show(this.hero, this.anak);
        const reach = seg(u, 0.2, 0.65);
        P(this.hero, 4, { x: -0.55, z: 0.55, rotY: 0.5, expr: "senyum",
          handRTarget: [lerp(0.3, 0.42, reach), lerp(0.85, 1.28, reach), 0.42], armL: [0.15, 0.22, 0.3], headPitch: -0.08, headYaw: 0.25 });
        P(this.anak, 4, { x: 0.75, z: 0.75, rotY: -0.4, expr: "kaget", armR: [-1.6, 0.3, 0.2], armL: [0.15, 0.22, 0.3], headPitch: -0.15 });
        prop(this.seedBasket, 4, -1.25, 0, 0.95);
        camShot(4, [-1.14, 0.96, 4.00, 0.02, 0.96, 0.40], [-0.70, 1.08, 3.74, 0.06, 1.14, 0.40]);
        break; }
      case 17: {
        show(this.hero);
        const adv = seg(u, 0.08, 0.55);
        prop(this.waveSlab, 4, 0.55, -0.05, lerp(-4.2, -1.75, adv));
        P(this.hero, 4, { x: -0.95, z: 0.35, rotY: 0.55, expr: "serius", ...KNEEL,
          handRTarget: [0.34, 0.72, 0.44], handLTarget: [-0.28, 0.82, 0.3], headPitch: 0.3, headYaw: 0.3 });
        camShot(4, [1.02, 1.06, 4.10, -0.48, 0.76, -0.05], [0.78, 1.16, 4.26, -0.16, 0.68, -0.55]);
        break; }
      case 18: {
        show(this.hero, this.petani, this.ibu);
        const lift = seg(u, 0.2, 0.75);
        P(this.petani, 2, { x: 0.35, z: 0.85, rotY: -0.25, expr: "senyum",
          handLTarget: [-0.24, lerp(0.62, 1.02, lift), 0.38], handRTarget: [0.24, lerp(0.62, 1.02, lift), 0.38], lean: lerp(0.3, 0.08, lift), headPitch: lerp(0.35, 0.05, lift) });
        prop(this.basket2, 2, 0.28, lerp(0.28, 0.72, lift), 1.22);
        P(this.hero, 2, { x: -0.85, z: 0.8, rotY: 0.45, expr: "senyum", armR: [-1.7, 0.3, 0.9], armL: [0.15, 0.22, 0.3], headYaw: 0.25 });
        P(this.ibu, 2, { x: 1.35, z: 0.55, rotY: -0.5, expr: "senyum", armL: [-0.8, 0.3, 0.5], armR: [-0.8, 0.3, 0.5] });
        camShot(2, [-1.62, 1.78, 4.66, 0.08, 0.96, 0.60], [-1.30, 1.66, 4.46, 0.06, 0.96, 0.60]);
        break; }
      case 19: {
        show(this.hero, this.ibu, this.pemuda, this.mahasiswa, this.warga1, this.petani);
        const x = lerp(-1.9, 1.6, seg(u, 0.05, 0.95));
        walk(this.hero, 4, { x, z: 1.15, rotY: 1.3, expr: "senyum",
          handLTarget: [-0.22, 0.88, 0.36], handRTarget: [0.22, 0.88, 0.36] }, ph);
        prop(this.seedBasket, 4, x + 0.36, 0.58, 1.23);
        const others: [Person, number, number][] = [[this.ibu, -1.95, 0.1], [this.pemuda, -1.0, -0.25], [this.mahasiswa, 0.1, 0.05], [this.warga1, 1.1, -0.2], [this.petani, 2.0, 0.1]];
        for (const [p, px, pz] of others)
          P(p, 4, { x: px, z: pz, rotY: 0.2, expr: "senyum", ...SQUAT, ...plantHands(seg(u, 0.1, 0.9)) });
        camShot(4, [-1.65, 2.38, 6.05, -0.55, 0.96, 0.55], [1.35, 2.26, 5.88, 0.58, 0.96, 0.55]);
        break; }
      case 20: {
        show(this.hero, this.mahasiswa, this.pemuda, this.anak2);
        P(this.hero, 0, { x: -1.15, z: 0.5, rotY: 0.7, expr: "senyum", armR: [-2.55, 0.4, 0.3], armL: [0.15, 0.22, 0.3], headYaw: 0.3 });
        const x1 = lerp(2.4, 0.75, seg(u, 0.02, 0.85));
        walk(this.mahasiswa, 0, { x: x1, z: 0.75, rotY: -1.25, expr: "senyum",
          handLTarget: [-0.22, 0.88, 0.36], handRTarget: [0.22, 0.88, 0.36] }, ph);
        prop(this.seedBasket, 0, x1 - 0.36, 0.58, 0.83);
        const x2 = lerp(2.9, 1.55, seg(u, 0.12, 0.95));
        walk(this.pemuda, 0, { x: x2, z: 0.05, rotY: -1.3, expr: "senyum", armR: [-0.9, 0.35, 0.5] }, ph + 2.4, 0.9);
        prop(this.hoe, 0, x2 - 0.3, 0.55, 0.25, 0, 0, 0.85);
        const x3 = lerp(2.2, 0.35, seg(u, 0.2, 0.95));
        walk(this.anak2, 0, { x: x3, z: 1.25, rotY: -1.2, expr: "senyum" }, ph + 1.2, 0.85);
        camShot(0, [1.86, 1.58, 4.36, -0.22, 0.96, 0.50], [1.52, 1.52, 4.16, -0.18, 0.96, 0.50]);
        break; }
      case 21: {
        show(this.hero, this.ibu, this.anak);
        prop(this.table, 5, 0.25, 0, 0.15, 0.05);
        const flip = pulse(u, 0.3, 0.75);
        P(this.ibu, 5, { x: 1.15, z: -0.25, rotY: -0.35, expr: "senyum",
          handRTarget: [0.3, 0.95 + flip * 0.18, 0.42], handLTarget: [-0.28, 0.88, 0.4], headPitch: 0.3 });
        prop(this.trayK, 5, 0.95, 0.78, 0.28);
        const lift = seg(u, 0.15, 0.6);
        P(this.hero, 5, { x: -0.85, z: 0.45, rotY: 0.35, expr: "senyum",
          handLTarget: [-0.26, lerp(0.8, 1.05, lift), 0.4], handRTarget: [0.26, lerp(0.8, 1.05, lift), 0.4] });
        prop(this.trayKl, 5, -0.68, lerp(0.5, 0.78, lift), 0.88);
        P(this.anak, 5, { x: 0.15, z: 1.05, rotY: -0.15, expr: "kaget", armR: [-1.1, 0.25, 0.3], armL: [0.15, 0.22, 0.3], headPitch: 0.1 });
        camShot(5, [-1.22, 1.90, 4.24, -0.14, 0.88, 0.35], [-0.92, 1.68, 3.98, 0.08, 0.86, 0.32]);
        break; }
      case 22: {
        show(this.hero, this.ibu, this.anak2);
        prop(this.table, 5, 0, 0, 0.25, 0);
        prop(this.trayKl, 5, -0.42, 0.78, 0.32);
        prop(this.trayJ, 5, 0.45, 0.78, 0.30);
        const roll = Math.sin(seg(u, 0.1, 0.9) * Math.PI * 4) * 0.07;
        P(this.ibu, 5, { x: 0.85, z: -0.35, rotY: -0.3, expr: "senyum",
          handLTarget: [-0.16 + roll, 0.92, 0.44], handRTarget: [0.16 - roll, 0.92, 0.44], headPitch: 0.35 });
        P(this.hero, 5, { x: -0.95, z: 0.55, rotY: 0.45, expr: "senyum", armR: [-1.25, 0.25, 0.25], armL: [0.15, 0.22, 0.3], headYaw: 0.2 });
        const take = seg(u, 0.45, 0.85);
        P(this.anak2, 5, { x: 0.05, z: 1.15, rotY: 0, expr: "senyum",
          handRTarget: [0.22, lerp(0.75, 1.02, take), lerp(0.3, 0.42, take)], armL: [0.15, 0.22, 0.3], headPitch: 0.15 });
        camShot(5, [1.42, 1.74, 4.14, -0.08, 0.88, 0.35], [1.12, 1.58, 3.92, -0.04, 0.88, 0.35]);
        break; }
      case 23: {
        show(this.hero, this.anak);
        const z = lerp(-1.6, 1.5, seg(u, 0.05, 0.95));
        walk(this.hero, 4, { x: -0.25, z, rotY: 0.18, expr: "senyum" }, ph, 0.92);
        walk(this.anak, 4, { x: 0.55, z: z - 0.55, rotY: 0.1, expr: "senyum" }, ph + 1.6, 0.85);
        camShot(4, [-2.02, 2.46, 5.08, 0.06, 0.96, 0.15], [-1.36, 2.22, 5.52, 0.10, 0.98, 0.35]);
        break; }
      case 24: {
        show(this.hero, this.pemuda, this.mahasiswa);
        const sweep = seg(u, 0.15, 0.8);
        P(this.hero, 4, { x: -0.6, z: 0.85, rotY: 0.35, expr: "senyum",
          armR: [-1.45, lerp(0.15, 1.15, sweep), 0.1], armL: [0.15, 0.22, 0.3], headYaw: lerp(-0.2, 0.45, sweep), headPitch: -0.05 });
        P(this.pemuda, 4, { x: 0.85, z: 0.25, rotY: 0.2, expr: "senyum", ...SQUAT, ...plantHands(seg(u, 0.1, 0.9)) });
        prop(this.seed1, 4, 0.98, lerp(0.18, 0.02, seg(u, 0.1, 0.9)), 0.72, 0.1);
        P(this.mahasiswa, 4, { x: 1.42, z: 0.75, rotY: -0.3, expr: "senyum",
          handLTarget: [-0.22, 0.88, 0.36], handRTarget: [0.22, 0.88, 0.36] });
        prop(this.seedBasket, 4, 1.58, 0.58, 1.12);
        camShot(4, [-1.36, 1.28, 3.86, -0.14, 1.00, 0.55], [-1.00, 1.44, 3.64, -0.08, 1.02, 0.55]);
        break; }
      case 25: {
        show(this.hero, this.pejabat, this.ibu, this.warga1);
        prop(this.table, 5, 0.1, 0, -0.55, 0);
        prop(this.trophy, 5, -0.25, 0.78, -0.55);
        const t = seg(u, 0.2, 0.65);
        P(this.pejabat, 5, { x: 0.75, z: 0.35, rotY: -0.65, expr: "senyum",
          handLTarget: [-0.32, 1.05, 0.42], handRTarget: [0.32, 1.05, 0.42], headYaw: -0.25 });
        P(this.hero, 5, { x: -0.65, z: 0.4, rotY: 0.6, expr: "senyum",
          handLTarget: [-0.3, 1.02, 0.42], handRTarget: [0.3, 1.02, 0.42], headYaw: 0.25, lean: 0.06 + pulse(u, 0.65, 0.95) * 0.1 });
        prop(this.cert, 5, lerp(0.42, -0.05, t), 1.12, 0.78, lerp(-0.5, 0.35, t));
        P(this.ibu, 5, { x: -1.28, z: -0.35, rotY: 0.5, expr: "senyum", armL: [-2.3, 0.45, 0.35], armR: [-2.3, 0.45, 0.35] });
        P(this.warga1, 5, { x: 1.38, z: -0.4, rotY: -0.5, expr: "senyum", armL: [-2.3, 0.45, 0.35], armR: [-2.3, 0.45, 0.35] });
        camShot(5, [1.78, 1.78, 3.88, -0.08, 1.00, 0.45], [1.42, 1.68, 3.58, -0.04, 1.00, 0.45]);
        break; }
      case 26: {
        show(this.hero, this.anak);
        const t = seg(u, 0.1, 0.85);
        P(this.hero, 0, { x: -0.4, z: 0.35, rotY: 0.3, expr: "senyum", ...SQUAT, ...plantHands(t) });
        prop(this.seed1, 0, -0.25, lerp(0.18, 0.02, t), 0.82, 0.1);
        prop(this.seedBasket, 0, -1.05, 0, 0.85);
        P(this.anak, 0, { x: 0.75, z: 0.6, rotY: -0.4, expr: "senyum",
          handLTarget: [-0.2, 0.8, 0.34], handRTarget: [0.2, 0.8, 0.34], headYaw: -0.2 });
        prop(this.basket2, 0, 0.63, 0.30, 0.92);
        camShot(0, [1.06, 0.84, 3.82, -0.12, 0.70, 0.55], [0.62, 0.98, 3.62, -0.04, 0.74, 0.55]);
        break; }
      case 27: {
        show(this.hero, this.anak, this.anak2, this.mahasiswa);
        const t = seg(u, 0.15, 0.8);
        P(this.hero, 3, { x: -0.85, z: 0.85, rotY: 0.55, expr: "senyum", ...KNEEL, ...plantHands(t) });
        prop(this.seed1, 3, -0.62, lerp(0.20, 0.10, t), 1.28, 0.1);
        P(this.anak, 3, { x: 0.35, z: 0.95, rotY: -0.45, expr: "senyum", ...SQUAT,
          handLTarget: [-0.13, lerp(1.0, 0.82, t), 0.42], handRTarget: [0.13, lerp(1.0, 0.82, t), 0.42], headPitch: 0.4 });
        prop(this.seed2, 3, 0.48, lerp(0.20, 0.10, t), 1.38, -0.1);
        P(this.anak2, 3, { x: 1.25, z: 0.7, rotY: -0.6, expr: "senyum",
          handLTarget: [-0.2, 0.82, 0.34], handRTarget: [0.2, 0.82, 0.34], headYaw: -0.25 });
        prop(this.basket2, 3, 1.14, 0.45, 1.02);
        P(this.mahasiswa, 3, { x: -1.48, z: 0.25, rotY: 0.7, expr: "senyum", armR: [-1.3, 0.25, 0.2], armL: [0.15, 0.22, 0.3], headYaw: 0.3 });
        camShot(3, [1.82, 2.26, 4.82, 0.00, 0.84, 0.65], [1.26, 2.06, 4.62, 0.02, 0.84, 0.65]);
        break; }
      case 28: {
        show(this.hero, this.ibu, this.bapak);
        prop(this.robSlab, 1, 0, 0.0, 0.55);
        const x = lerp(1.3, -0.35, seg(u, 0.05, 0.9));
        walk(this.hero, 1, { x, z: 0.55, rotY: -1.2, expr: "serius",
          handLTarget: [-0.22, 1.05, 0.36], handRTarget: [0.22, 1.05, 0.36], lean: 0.12 }, ph * 0.75, 0.8);
        prop(this.seedBasket, 1, x - 0.34, 0.78, 0.62);
        P(this.ibu, 1, { x: -1.45, z: -0.5, y: 0.14, rotY: 0.55, expr: "sedih", armL: [-0.9, 0.35, 0.5], armR: [-0.9, 0.35, 0.5] });
        P(this.bapak, 1, { x: 1.5, z: -0.65, y: 0.14, rotY: -0.55, expr: "serius",
          handLTarget: [-0.2, 1.0, 0.34], handRTarget: [0.2, 1.0, 0.34] });
        prop(this.basket2, 1, 1.38, 0.72, -0.32);
        camShot(1, [-1.72, 1.12, 4.72, 0.52, 0.92, 0.50], [-1.20, 1.24, 4.52, -0.08, 0.90, 0.50]);
        break; }
      case 29: {
        show(this.hero, this.warga1);
        for (let i = 0; i < this.chunks.length; i++)
          prop(this.chunks[i], 0, -2.1 + i * 0.85, 0.10, -1.7 - (i % 2) * 0.4, i * 0.7);
        prop(this.frameB, 0, 1.55, 0, -2.35, -0.18);
        P(this.hero, 0, { x: -0.8, z: 0.6, rotY: 0.45, expr: "sedih", armR: [-1.25, 0.2, 0.15], armL: [0.15, 0.22, 0.3], headPitch: 0.12, headYaw: 0.2 });
        const x = lerp(0.4, 1.85, seg(u, 0.05, 0.92));
        walk(this.warga1, 0, { x, z: -0.35, rotY: 1.3, expr: "netral", armR: [-2.2, 0.5, 0.4] }, ph, 0.9);
        prop(this.hoe, 0, x + 0.18, 1.05, -0.42, 0, 0, 1.35);
        camShot(0, [-1.54, 1.68, 4.44, -0.32, 0.96, 0.30], [-0.78, 1.84, 4.60, 0.52, 1.06, -0.62]);
        break; }
      case 30: {
        show(this.hero, this.ibu, this.bapak, this.pemuda);
        const open = seg(u, 0.15, 0.6);
        P(this.hero, 0, { x: -0.85, z: 0.45, rotY: 0.65, expr: "serius",
          armL: [lerp(0.15, -0.85, open), lerp(0.22, 0.75, open), 0.35],
          armR: [lerp(0.15, -0.85, open), lerp(0.22, 0.75, open), 0.35], headYaw: 0.3 });
        P(this.ibu, 0, { x: 0.55, z: 0.15, rotY: -0.65, expr: "netral", armL: [-0.5, 0.3, 1.2], armR: [-0.5, 0.3, 1.2], headYaw: -0.3 });
        P(this.bapak, 0, { x: 1.35, z: 0.6, rotY: -0.8, expr: "netral", armL: [0.15, 0.22, 0.3], armR: [0.15, 0.22, 0.3], headYaw: -0.35 });
        P(this.pemuda, 0, { x: 0.75, z: -0.75, rotY: -0.5, expr: "serius", armL: [-0.5, 0.3, 1.2], armR: [-0.5, 0.3, 1.2], headYaw: -0.25 });
        camShot(0, [1.96, 1.74, 4.10, -0.26, 0.98, 0.40], [1.60, 1.64, 3.84, -0.22, 0.98, 0.40]);
        break; }
      case 31: {
        show(this.hero, this.ibu, this.pemuda, this.anak);
        const t = seg(u, 0.1, 0.9);
        const row: [Person, number, THREE.Group][] = [[this.hero, -1.2, this.seed1], [this.ibu, -0.4, this.seed2], [this.pemuda, 0.45, this.seed3]];
        for (const [p, x, sd] of row) {
          P(p, 0, { x, z: 0.4, rotY: 0.2, expr: "senyum", ...SQUAT, ...plantHands(t) });
          prop(sd, 0, x + 0.13, lerp(0.18, 0.02, t), 0.87, 0.1);
        }
        P(this.anak, 0, { x: 1.3, z: 0.7, rotY: -0.4, expr: "senyum",
          handLTarget: [-0.2, 0.8, 0.34], handRTarget: [0.2, 0.8, 0.34] });
        prop(this.basket2, 0, 1.18, 0.30, 1.02);
        camShot(0, [2.56, 1.56, 4.52, -0.18, 0.82, 0.40], [1.80, 1.70, 4.92, -0.10, 0.86, 0.40]);
        break; }
      case 32: {
        show(this.hero, this.anak);
        const adv = seg(u, 0.08, 0.6);
        prop(this.waveSlab, 4, 0.7, -0.05, lerp(-4.3, -2.0, adv));
        const touch = seg(u, 0.15, 0.55);
        P(this.hero, 4, { x: -0.65, z: 0.65, rotY: 0.5, expr: "senyum",
          handRTarget: [lerp(0.3, 0.44, touch), lerp(0.85, 1.18, touch), 0.4], armL: [0.15, 0.22, 0.3], headPitch: -0.06, headYaw: 0.25 });
        P(this.anak, 4, { x: 0.65, z: 0.9, rotY: -0.45, expr: "senyum", armR: [-1.5, 0.3, 0.2], armL: [0.15, 0.22, 0.3], headPitch: -0.1 });
        camShot(4, [1.34, 0.98, 3.96, -0.04, 0.92, 0.55], [1.00, 1.12, 3.74, 0.00, 1.10, 0.55]);
        break; }
      case 33: {
        show(this.hero, this.ibu, this.pemuda, this.anak, this.mahasiswa);
        const t = seg(u, 0.08, 0.5), stand = seg(u, 0.55, 0.85);
        P(this.hero, 4, { x: -0.3, z: 1.05, rotY: 0.25, expr: "senyum",
          y: lerp(SQUAT.y, 0, stand),
          legL: [lerp(-1.5, 0, stand), lerp(2.85, 0.04, stand)], legR: [lerp(-1.38, 0, stand), lerp(2.72, 0.04, stand)],
          lean: lerp(0.42, 0.04, stand),
          handRTarget: [lerp(0.13, 0.48, stand), lerp(lerp(0.94, 0.74, t), 1.78, stand), lerp(0.44, 0.28, stand)] as [number, number, number],
          handLTarget: [lerp(-0.13, -0.32, stand), lerp(lerp(0.94, 0.74, t), 0.78, stand), lerp(0.44, 0.30, stand)] as [number, number, number],
          headPitch: lerp(0.42, -0.03, stand) });
        prop(this.seed1, 4, -0.16, lerp(0.18, 0.02, t), 1.52, 0.1);
        prop(this.seedBasket, 4, -0.95, 0, 1.35);
        P(this.ibu, 4, { x: 0.85, z: 0.75, rotY: -0.35, expr: "senyum", armL: [-2.3, 0.45, 0.35], armR: [-2.3, 0.45, 0.35] });
        P(this.pemuda, 4, { x: 1.65, z: 0.25, rotY: -0.45, expr: "senyum", ...SQUAT, ...plantHands(seg(u, 0.1, 0.85)) });
        prop(this.seed2, 4, 1.78, lerp(0.18, 0.02, seg(u, 0.1, 0.85)), 0.72, -0.1);
        P(this.anak, 4, { x: 0.35, z: 1.45, rotY: -0.2, expr: "senyum", armR: [-2.4, 0.4, 0.3], armL: [0.15, 0.22, 0.3] });
        P(this.mahasiswa, 4, { x: -1.42, z: 0.45, rotY: 0.5, expr: "senyum", armL: [-2.3, 0.45, 0.35], armR: [-2.3, 0.45, 0.35] });
        camShot(4, [-2.52, 2.16, 5.92, 0.02, 0.96, 0.65], [0.58, 1.96, 5.62, 0.10, 0.98, 0.65]);
        break; }
      default: camTo(zone, 4.3);
    }
  }
}
export { clamp01 };
