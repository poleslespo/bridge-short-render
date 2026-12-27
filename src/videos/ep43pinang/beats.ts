// Ep.43 Pinang Gunung Lemongan — 3D sungguhan, aksi berfase sinkron kata kunci.
// Framing sedang 45-60%, CU sesekali maks ~65%, wide maks 3, nol kepotong,
// tangan IK sisi benar (target lokal se sisi bahu), berlutut kontak tanah.
import * as THREE from "three";
import { Person, Pose, ease, lerp, seg, pulse, mat, mesh, V3, canvasTex, matTex, limbBetween, tube } from "./people";
import { lipAt } from "./lipsync";
import { beatLocal, BEAT_START, BEAT_FRAMES } from "./timing";

// Pendukung DIAM natural (Rangga 27 Des 22.53: cewek hijau detik pertama
// mentul-mentul nggak jelas): mulut tertutup, tanpa bob/sway/geleng/tepuk
// osilasi. Satu-satunya gerak idle = kedip berkala, fase beda per tokoh.
const blinkAt = (frame: number, offset: number) => (((frame + offset) % 90) + 90) % 90 < 4 ? 1 : 0;
const LEAF = ["#3f8434", "#4c9440", "#5aa64a", "#35702c", "#67b356"];
function blob(r: number, color: string, x: number, y: number, z: number, sy = 0.85) {
  const b = mesh(new THREE.SphereGeometry(r, 16, 12), mat(color, 0.95), x, y, z);
  b.scale.y = sy; return b;
}
function prismRoof(w: number, h: number, d: number, m: THREE.Material) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(0, h); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  return mesh(geo, m);
}
function house2(wall: string, roof: string, porch = false) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(2.9, 2.15, 2.5), mat(wall, 0.92), 0, 1.075, 0, true, true));
  const rf = prismRoof(3.5, 1.0, 3.1, mat(roof, 0.9)); rf.position.y = 2.15; rf.rotation.y = Math.PI / 2; g.add(rf);
  const winM = mat("#2c4256", 0.25, { metalness: 0.25 }), frameM = mat("#f6efdc", 0.85);
  for (const sx of [-0.85, 0.85]) {
    g.add(mesh(new THREE.BoxGeometry(0.62, 0.78, 0.06), frameM, sx, 1.35, 1.26));
    g.add(mesh(new THREE.BoxGeometry(0.5, 0.66, 0.07), winM, sx, 1.35, 1.27, false));
  }
  g.add(mesh(new THREE.BoxGeometry(0.06, 0.66, 0.6), winM, 1.46, 1.35, 0, false));
  g.add(mesh(new THREE.BoxGeometry(0.66, 1.5, 0.07), mat("#6b4426", 0.85), 0, 0.75, 1.27));
  g.add(blob(0.035, "#c8a83c", 0.22, 0.78, 1.33, 1));
  if (porch) {
    const awn = mesh(new THREE.BoxGeometry(3.1, 0.06, 1.15), mat("#2e7d6b", 0.85), 0, 2.05, 1.75);
    awn.rotation.x = 0.28; g.add(awn);
    for (const sx of [-1.4, 1.4]) g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.85, 8), mat("#6b4a2e", 0.9), sx, 0.92, 2.2));
  }
  return g;
}
function treeRindang(sc = 1) {
  const g = new THREE.Group(); const trunkM = mat("#6b4a2e", 0.95);
  const trunk = mesh(new THREE.CylinderGeometry(0.13, 0.26, 2.4, 10), trunkM, 0, 1.2, 0);
  trunk.rotation.z = 0.05; g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const br = tube(0.05, trunkM);
    limbBetween(br, V3(0, 2.0, 0), V3(Math.cos(i * 1.7) * 0.95, 3.0 + (i % 2) * 0.35, Math.sin(i * 1.7) * 0.8));
    g.add(br);
  }
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4, r = 0.35 + ((i * 37) % 10) / 9;
    g.add(blob(0.48 + ((i * 29) % 10) / 28, LEAF[i % LEAF.length],
      Math.cos(a) * r * 1.15, 3.15 + ((i * 53) % 10) / 11 - r * 0.30, Math.sin(a) * r * 0.9));
  }
  g.add(blob(0.85, LEAF[1], 0, 3.85, 0));
  g.scale.setScalar(sc); return g;
}
function treePisang(sc = 1) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.15, 1.9, 9), mat("#7a9a4a", 0.9), 0, 0.95, 0));
  for (let i = 0; i < 7; i++) {
    const leaf = mesh(new THREE.SphereGeometry(0.85, 12, 8), mat(i % 2 ? "#4c9440" : "#5aa64a", 0.9), 0, 1.95, 0);
    leaf.scale.set(1.15, 0.10, 0.30);
    leaf.position.set(Math.cos(i * 0.9) * 0.75, 2.05 - (i % 3) * 0.16, Math.sin(i * 0.9) * 0.75);
    leaf.rotation.y = -i * 0.9; leaf.rotation.z = -0.42; g.add(leaf);
  }
  for (let i = 0; i < 6; i++) g.add(blob(0.075, "#f0c94a", 0.22 + (i % 3) * 0.09, 1.62 - Math.floor(i / 3) * 0.14, 0.12, 1.5));
  g.scale.setScalar(sc); return g;
}
function bush2(sc = 1, flower = false) {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++)
    g.add(blob(0.24 + ((i * 31) % 10) / 40, LEAF[i % LEAF.length], ((i * 47) % 10) / 12 - 0.42, 0.30 + ((i * 23) % 10) / 36, ((i * 59) % 10) / 16 - 0.3));
  if (flower) for (let i = 0; i < 8; i++)
    g.add(blob(0.045, ["#e87ab0", "#f0c94a", "#ffffff"][i % 3], ((i * 67) % 10) / 11 - 0.45, 0.48 + ((i * 41) % 10) / 40, 0.28, 1));
  g.scale.setScalar(sc); return g;
}
// Pinang sungguhan: batang ramping beruas, mahkota pelepah menyirip, tandan buah oranye.
function pinang(h = 4.2, nuts = true) {
  const g = new THREE.Group();
  const trunkM = mat("#9a8a72", 0.95);
  const trunk = mesh(new THREE.CylinderGeometry(0.075, 0.115, h, 10), trunkM, 0, h / 2, 0);
  g.add(trunk);
  for (let i = 1; i < Math.floor(h / 0.55); i++) {
    const ring = mesh(new THREE.TorusGeometry(0.095 - i * 0.002, 0.016, 6, 14), mat("#7d6f5a", 0.95), 0, i * 0.55, 0, false);
    ring.rotation.x = Math.PI / 2; g.add(ring);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.42, 10), mat("#5d8a44", 0.9), 0, h + 0.16, 0));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const fr = mesh(new THREE.SphereGeometry(1.0, 12, 8), mat(LEAF[i % LEAF.length], 0.92), 0, h + 0.38, 0);
    fr.scale.set(1.08, 0.07, 0.20);
    fr.position.x = Math.cos(a) * 1.05; fr.position.z = Math.sin(a) * 1.05;
    fr.position.y = h + 0.52 - (i % 3) * 0.18;
    fr.rotation.y = -a; fr.rotation.z = -0.48; g.add(fr);
    const fr2 = mesh(new THREE.SphereGeometry(0.7, 10, 8), mat(LEAF[(i + 2) % LEAF.length], 0.92), 0, h + 0.6, 0);
    fr2.scale.set(1.1, 0.07, 0.22);
    fr2.position.x = Math.cos(a + 0.35) * 0.72; fr2.position.z = Math.sin(a + 0.35) * 0.72;
    fr2.position.y = h + 0.78 - (i % 2) * 0.14;
    fr2.rotation.y = -(a + 0.35); fr2.rotation.z = -0.25; g.add(fr2);
  }
  if (nuts) for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    g.add(blob(0.075, i % 3 ? "#e88a2e" : "#c8b84a", Math.cos(a) * 0.20, h - 0.12 - (i % 4) * 0.13, Math.sin(a) * 0.20, 1.25));
  }
  return g;
}
function seedling(fruit = "#e88a2e", sc = 1) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.028, 0.04, 0.42, 8), mat("#6a8a4a", 0.9), 0, 0.21, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lf = mesh(new THREE.SphereGeometry(0.27, 10, 8), mat(LEAF[i % LEAF.length], 0.92), Math.cos(a) * 0.30, 0.52 - (i % 2) * 0.08, Math.sin(a) * 0.30);
    lf.scale.set(0.95, 0.09, 0.24); lf.rotation.y = -a; lf.rotation.z = -0.45; g.add(lf);
  }
  g.add(blob(0.055, fruit, 0.10, 0.34, 0.08, 1.2));
  g.add(blob(0.05, fruit, -0.09, 0.30, 0.10, 1.2));
  g.scale.setScalar(sc); return g;
}
function polybagSeed() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.105, 0.24, 12), mat("#26282c", 0.85), 0, 0.12, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.03, 12), mat("#4a3423", 0.98), 0, 0.245, 0, false));
  const s = seedling("#e88a2e", 0.8); s.position.y = 0.24; g.add(s);
  return g;
}
function bucketSeed() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.165, 0.37, 18, 1, true), mat("#31517d", 0.55, { side: THREE.DoubleSide }), 0, 0.185, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.03, 18), mat("#31517d", 0.6), 0, 0.015, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.03, 18), mat("#4a3423", 0.98), 0, 0.33, 0, false));
  const handle = mesh(new THREE.TorusGeometry(0.21, 0.018, 8, 22, Math.PI), mat("#22252a", 0.5, { metalness: 0.5 }), 0, 0.37, 0, false);
  g.add(handle);
  for (const [x, z, s] of [[-0.09, 0.03, 0.62], [0.08, -0.04, 0.72], [0.0, 0.10, 0.55]] as [number, number, number][]) {
    const sd = seedling("#e88a2e", s); sd.position.set(x, 0.33, z); g.add(sd);
  }
  return g;
}
function hoe() {
  const g = new THREE.Group();
  const stick = mesh(new THREE.CylinderGeometry(0.026, 0.03, 1.15, 8), mat("#8a6a42", 0.9), 0, 0.28, 0, false);
  g.add(stick);
  const blade = mesh(new THREE.BoxGeometry(0.32, 0.22, 0.04), mat("#5a6068", 0.45, { metalness: 0.55 }), 0, -0.34, 0.06, false);
  blade.rotation.x = 0.5; g.add(blade);
  return g;
}
function clusterProp(sc = 1) {
  const g = new THREE.Group();
  const stem = tube(0.025, mat("#6a8a4a", 0.9)); limbBetween(stem, V3(0, 0.22, 0), V3(0, 0.02, 0)); g.add(stem);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, r = 0.07 + (i % 3) * 0.055;
    g.add(blob(0.062, i % 3 ? "#e88a2e" : "#c8b84a", Math.cos(a) * r, -0.02 - Math.floor(i / 4) * 0.11, Math.sin(a) * r, 1.3));
  }
  g.scale.setScalar(sc); return g;
}
function sackProp(color = "#c8b088") {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.25, 0.31, 0.55, 16), mat(color, 0.95), 0, 0.275, 0);
  body.scale.z = 0.82; g.add(body);
  const sh = mesh(new THREE.SphereGeometry(0.25, 16, 10), mat(color, 0.95), 0, 0.55, 0);
  sh.scale.set(1, 0.45, 0.82); g.add(sh);
  const band = mesh(new THREE.CylinderGeometry(0.275, 0.29, 0.13, 16, 1, true), mat("#2e7d6b", 0.9), 0, 0.36, 0, false);
  band.scale.z = 0.83; g.add(band);
  for (let i = 0; i < 7; i++) g.add(blob(0.055, "#e88a2e", ((i * 37) % 10) / 28 - 0.16, 0.64, ((i * 53) % 10) / 36 - 0.12, 1.25));
  return g;
}
function coins(n: number) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const c = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.022, 16), mat("#e8c94a", 0.35, { metalness: 0.65 }),
      ((i * 41) % 10) / 22 - 0.2, 0.02 + Math.floor(i / 5) * 0.05, ((i * 67) % 10) / 26 - 0.17, false);
    g.add(c);
  }
  return g;
}
function stoneProp(sc = 1) {
  const s = mesh(new THREE.IcosahedronGeometry(0.30, 1), mat("#8a8578", 0.98, { flatShading: true }), 0, 0.16, 0);
  s.scale.set(1.25 * sc, 0.62 * sc, 1.0 * sc); return s;
}
function certificate() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.78, 0.58, 0.045), mat("#6b4426", 0.7), 0, 0, 0));
  const paper = mesh(new THREE.BoxGeometry(0.68, 0.48, 0.05), matTex(canvasTex("piagam43", 512, 360, (c, w, h) => {
    c.fillStyle = "#f8f2dc"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#b8862e"; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28);
    c.fillStyle = "#3c5a34"; c.beginPath(); c.arc(w / 2, 92, 44, 0, 7); c.fill();
    c.fillStyle = "#f0c94a"; c.beginPath(); c.arc(w / 2, 92, 32, 0, 7); c.fill();
    c.fillStyle = "#3c3a34";
    c.fillRect(120, 168, w - 240, 20); c.fillRect(90, 212, w - 180, 15); c.fillRect(150, 250, w - 300, 15);
    c.fillStyle = "#b8862e"; c.beginPath(); c.arc(w - 92, h - 70, 30, 0, 7); c.fill();
  })), 0, 0, 0.005, false);
  g.add(paper); return g;
}
function animal(kind: "kijang" | "kera" | "babi") {
  const g = new THREE.Group();
  const col = kind === "kijang" ? "#b87a44" : kind === "kera" ? "#7a6a5a" : "#4a423c";
  const m = mat(col, 0.95);
  const body = mesh(new THREE.CapsuleGeometry(0.24, 0.42, 6, 14), m, 0, 0.52, 0);
  body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 0.85); g.add(body);
  const headG = new THREE.Group(); headG.name = "head"; headG.position.set(0.42, 0.72, 0);
  const head = mesh(new THREE.SphereGeometry(0.17, 14, 12), m, 0.06, 0, 0);
  head.scale.set(1.15, 0.95, 0.85); headG.add(head);
  const snout = mesh(new THREE.CylinderGeometry(0.07, 0.10, 0.20, 10), mat(kind === "babi" ? "#c89a8a" : col, 0.95), 0.26, -0.05, 0);
  snout.rotation.z = Math.PI / 2; headG.add(snout);
  for (const sz of [-1, 1]) {
    headG.add(mesh(new THREE.SphereGeometry(0.028, 8, 8), mat("#241a14", 0.5), 0.16, 0.06, sz * 0.12, false));
    const ear = mesh(new THREE.ConeGeometry(0.055, 0.16, 8), m, -0.04, 0.16, sz * 0.10);
    ear.rotation.x = sz * 0.5; headG.add(ear);
  }
  if (kind === "kijang") for (const sz of [-1, 1]) {
    const ant = tube(0.018, mat("#e8dcc2", 0.9));
    limbBetween(ant, V3(-0.02, 0.14, sz * 0.07), V3(-0.16, 0.48, sz * 0.13)); headG.add(ant);
    const ant2 = tube(0.013, mat("#e8dcc2", 0.9));
    limbBetween(ant2, V3(-0.10, 0.34, sz * 0.10), V3(-0.02, 0.52, sz * 0.16)); headG.add(ant2);
  }
  g.add(headG);
  for (const [lx, lz] of [[0.26, 0.13], [0.26, -0.13], [-0.26, 0.13], [-0.26, -0.13]] as [number, number][]) {
    const leg = mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.52, 8), m, lx, 0.26, lz);
    g.add(leg);
  }
  const tail = tube(0.03, m);
  limbBetween(tail, V3(-0.45, 0.62, 0), kind === "kera" ? V3(-0.75, 1.05, 0.1) : V3(-0.62, 0.35, 0));
  g.add(tail);
  if (kind === "kijang") for (let i = 0; i < 6; i++)
    g.add(blob(0.035, "#f2e6d2", -0.25 + (i % 3) * 0.22, 0.62 - Math.floor(i / 3) * 0.16, 0.20, 1));
  return g;
}
function flameProp(sc = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const f = mesh(new THREE.ConeGeometry(0.16 - (i % 3) * 0.03, 0.62 + (i % 3) * 0.22, 10),
      mat(i % 2 ? "#e86a2a" : "#f0a83c", 0.6, { emissive: i % 2 ? 0xd95f26 : 0xe88a2e, emissiveIntensity: 1.1, transparent: true, opacity: 0.92 }),
      (i - 2) * 0.17, 0.34 + (i % 3) * 0.08, (i % 2) * 0.14 - 0.07, false);
    f.name = `fl${i}`; g.add(f);
  }
  g.scale.setScalar(sc); return g;
}

export class Scene3d {
  root = new THREE.Group();
  hero: Person; woman: Person; man2: Person; elder: Person; kid: Person; official: Person;
  all: Person[];
  bucket = bucketSeed(); hoeP = hoe(); cluster = clusterProp(1.15); sack = sackProp();
  coinFew = coins(4); coinMany = coins(18); cert = certificate();
  seedA = seedling("#e88a2e", 1.25); seedB = seedling("#7ab648", 1.1);
  growPinang = pinang(4.4, true);
  kijang = animal("kijang"); kera = animal("kera"); babi = animal("babi");
  flame1 = flameProp(1.15); flame2 = flameProp(0.85);
  water: THREE.Mesh; stream: THREE.Mesh; pour: THREE.Mesh;
  stones: THREE.Mesh[] = []; fallLeaves: THREE.Mesh[] = []; rain: THREE.Mesh[] = [];
  mound: THREE.Mesh; ditch: THREE.Mesh; roots = new THREE.Group();
  setGroup = new THREE.Group(); zoneGroups: THREE.Group[] = [];
  sun: THREE.DirectionalLight;
  constructor() {
    this.sun = new THREE.DirectionalLight(0xfff2d8, 2.6);
    this.sun.position.set(7, 11, 6); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 2, far: 32 });
    this.sun.shadow.bias = -0.0004; this.sun.shadow.radius = 4;
    this.root.add(new THREE.HemisphereLight(0xbfe0f5, 0x8a7a56, 0.95), this.sun, this.sun.target);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 14), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x4a90d9) }, mid: { value: new THREE.Color(0x9ec9ec) }, bot: { value: new THREE.Color(0xe6f2f8) } },
      vertexShader: "varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c=h>0.25?mix(mid,top,smoothstep(0.25,0.75,h)):mix(bot,mid,smoothstep(-0.05,0.25,h)); gl_FragColor=vec4(c,1.0); }",
    }));
    this.root.add(sky);
    this.buildSet();
    this.hero = new Person({ hair: "rambut", hairColor: "#4a3a2c", shirt: "#4a7d3a", accent: "#e8c98a", cloth: "batik", pants: "#5a4a38", scale: 0.97 });
    this.woman = new Person({ hair: "kerudung", hairColor: "#3f7d5a", shirt: "#b84a6e", accent: "#ffffff", cloth: "dots", pants: "#5a3a5e", scale: 0.93 });
    this.man2 = new Person({ hair: "rambut", shirt: "#31517d", accent: "#f0c94a", cloth: "stripes", pants: "#3c3a34", scale: 0.98 });
    this.elder = new Person({ hair: "peci", shirt: "#7a5a34", accent: "#e8c98a", cloth: "batik", pants: "#4a4238", scale: 0.95, belly: 1.05, glasses: true });
    this.kid = new Person({ hair: "rambut", shirt: "#f0c94a", accent: "#c0392b", cloth: "stripes", pants: "#31517d", scale: 0.62 });
    this.official = new Person({ hair: "peci", shirt: "#5a6a7d", accent: "#f6f2e8", cloth: "stripes", pants: "#33373d", scale: 0.99 });
    this.all = [this.hero, this.woman, this.man2, this.elder, this.kid, this.official];
    for (const p of this.all) this.root.add(p.group);
    this.water = mesh(new THREE.BoxGeometry(7.5, 0.16, 2.6), mat("#3f8fd2", 0.25, { transparent: true, opacity: 0.88 }), 0, -5, 0.9, false, true);
    this.stream = mesh(new THREE.BoxGeometry(0.55, 0.06, 3.4), mat("#4a9ad2", 0.25, { transparent: true, opacity: 0.85 }), 0, -5, 0, false);
    this.pour = mesh(new THREE.CylinderGeometry(0.035, 0.055, 1, 10), mat("#5aa8dc", 0.3, { transparent: true, opacity: 0.8 }), 0, -5, 0, false);
    this.mound = mesh(new THREE.SphereGeometry(0.62, 18, 12), mat("#6a4a30", 0.98), 0, -5, 0, true, true);
    this.mound.scale.set(1.3, 0.38, 1.0);
    this.ditch = mesh(new THREE.BoxGeometry(3.6, 0.10, 1.05), mat("#3a2c1e", 1), 0, -5, 0, false, true);
    for (let i = 0; i < 6; i++) { const s = stoneProp(0.9 + (i % 3) * 0.18); this.stones.push(s); this.root.add(s); }
    for (let i = 0; i < 7; i++) {
      const lf = mesh(new THREE.SphereGeometry(0.55, 10, 8), mat(LEAF[i % LEAF.length], 0.92), 0, -5, 0, false);
      lf.scale.set(0.95, 0.07, 0.20); this.fallLeaves.push(lf); this.root.add(lf);
    }
    for (let i = 0; i < 26; i++) {
      const r = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 5), mat("#bcdcf2", 0.3, { transparent: true, opacity: 0.75 }), 0, -5, 0, false);
      r.rotation.z = 0.18; this.rain.push(r); this.root.add(r);
    }
    // akar pinang menyebar (beat 12)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rt = tube(0.028, mat("#7a5a3a", 0.95));
      limbBetween(rt, V3(0, 0.30, 0), V3(Math.cos(a) * 0.72, 0.03, Math.sin(a) * 0.55));
      this.roots.add(rt);
      const rt2 = tube(0.016, mat("#8a6a44", 0.95));
      limbBetween(rt2, V3(Math.cos(a) * 0.38, 0.16, Math.sin(a) * 0.30), V3(Math.cos(a + 0.5) * 0.85, 0.02, Math.sin(a + 0.5) * 0.62));
      this.roots.add(rt2);
    }
    this.root.add(this.bucket, this.hoeP, this.cluster, this.sack, this.coinFew, this.coinMany, this.cert,
      this.seedA, this.seedB, this.growPinang, this.kijang, this.kera, this.babi,
      this.flame1, this.flame2, this.water, this.stream, this.pour, this.mound, this.ditch, this.roots);
  }
  private buildSet() {
    const g = this.setGroup;
    const grass = mesh(new THREE.PlaneGeometry(110, 52), matTex(canvasTex("rumput43", 256, 256, (c, w, h) => {
      c.fillStyle = "#6da34e"; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { c.fillStyle = ["#5d9440", "#7db35c", "#8fae56", "#a8a86a"][(i * 7) % 4]; c.fillRect((i * 53) % w, (i * 97) % h, 3, 5); }
    }, 20, 10)), 16, -0.02, -7, false, true);
    grass.rotation.x = -Math.PI / 2; g.add(grass);
    // jalan tanah foreground memanjang semua zona
    const path = mesh(new THREE.PlaneGeometry(84, 1.95), matTex(canvasTex("tanah43", 256, 256, (c, w, h) => {
      c.fillStyle = "#a8835c"; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2200; i++) { c.fillStyle = ["#96754e", "#b89468", "#8a6c46", "#c2a274"][(i * 11) % 4]; c.fillRect((i * 41) % w, (i * 83) % h, 4, 3); }
    }, 26, 2)), 16, 0.0, 0.62, false, true);
    path.rotation.x = -Math.PI / 2; g.add(path);
    for (const [x, z, r, c] of [[-6, -28, 14, "#7fa8c8"], [12, -32, 18, "#8fb4d2"], [30, -27, 13, "#759fc4"], [44, -30, 16, "#84aed0"]] as [number, number, number, string][]) {
      const hill = mesh(new THREE.SphereGeometry(r, 20, 12), mat(c, 1), x, -r * 0.68, z, false);
      hill.scale.y = 0.58; g.add(hill);
    }
    for (const [x, y, z, sc] of [[-4, 7.8, -15, 1.3], [6, 8.8, -17, 1.7], [15, 7.6, -14, 1.2], [24, 9.0, -18, 1.8], [34, 8.0, -15, 1.4]] as [number, number, number, number][]) {
      const cl = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const b = blob(0.65 + (i % 3) * 0.3, "#f6fafc", (i - 2.5) * 0.72, (i % 2) * 0.24, (i % 3) * 0.2 - 0.2, 0.6);
        b.castShadow = false; cl.add(b);
      }
      cl.position.set(x, y, z); cl.scale.setScalar(sc); g.add(cl);
    }
    let zg = new THREE.Group(); g.add(zg); this.zoneGroups.push(zg);
    const newZone = () => { zg = new THREE.Group(); g.add(zg); this.zoneGroups.push(zg); };
    const put = (o: THREE.Object3D, x: number, z: number, ry = 0, y = 0) => { o.position.set(x, y, z); o.rotation.y = ry; zg.add(o); return o; };
    const fence = (cx: number, z: number, n = 11) => {
      for (let i = 0; i < n; i++)
        zg.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.95, 8), mat("#b89a62", 0.95), cx - (n - 1) * 0.21 + i * 0.42, 0.47, z + Math.sin(i * 1.3) * 0.03));
      for (const y of [0.45, 0.82]) {
        const rail = mesh(new THREE.CylinderGeometry(0.028, 0.028, n * 0.42, 8), mat("#a8895a", 0.95), cx, y, z);
        rail.rotation.z = Math.PI / 2; zg.add(rail);
      }
    };
    // lereng gunung miring di belakang (bidang bervolume miring + tekstur)
    const slope = (cx: number, color: string, texKey: string, spots: string[]) => {
      const s = mesh(new THREE.BoxGeometry(19, 0.35, 12), matTex(canvasTex(texKey, 256, 256, (c, w, h) => {
        c.fillStyle = color; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 2000; i++) { c.fillStyle = spots[i % spots.length]; c.fillRect((i * 47) % w, (i * 89) % h, 5, 4); }
      }, 6, 3)), cx, 1.35, -11.0, false, true);
      s.rotation.x = 0.30; zg.add(s);
      return s;
    };
    const ilalang = (cx: number, n: number, dry = true) => {
      for (let i = 0; i < n; i++) {
        const x = cx - 4.4 + ((i * 37) % 88) / 10, z = -2.5 - ((i * 53) % 30) / 10;
        const y = Math.max(0, (-z - 4.8) * 0.30);
        const tuft = new THREE.Group();
        for (let j = 0; j < 5; j++) {
          const blade = mesh(new THREE.ConeGeometry(0.035, 0.62 + (j % 3) * 0.14, 6),
            mat(dry ? ["#c2a85c", "#a8904a", "#d2bc74"][j % 3] : LEAF[j % LEAF.length], 0.95),
            (j - 2) * 0.07, 0.3, (j % 2) * 0.06, false);
          blade.rotation.z = (j - 2) * 0.22; tuft.add(blade);
        }
        tuft.position.set(x, y, z); zg.add(tuft);
      }
    };
    const pinangRow = (cx: number, n: number, hBase: number, zBase = -3.1) => {
      for (let i = 0; i < n; i++) {
        const x = cx - 4.6 + i * (9.2 / Math.max(1, n - 1)) + ((i * 29) % 10) / 22 - 0.22;
        const z = zBase - (i % 3) * 1.15;
        const y = Math.max(0, (-z - 4.8) * 0.30);
        put(pinang(hBase + ((i * 31) % 10) / 7, i % 2 === 0), x, z, i * 0.7, y);
      }
    };
    const stump = (x: number, z: number, burnt = false) => {
      const y = Math.max(0, (-z - 4.8) * 0.30);
      const st = mesh(new THREE.CylinderGeometry(0.20, 0.27, 0.55, 10), mat(burnt ? "#33291f" : "#7a5c3a", 0.98), x, y + 0.27, z);
      zg.add(st);
      zg.add(mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 10), mat(burnt ? "#1f1811" : "#c8a876", 0.95), x, y + 0.56, z, false));
    };

    // ZONA 0 — kampung kaki Lemongan: rumah, pagar, pisang, pembibitan
    slope(0, "#8a9a5c", "lereng0", ["#7a8a4e", "#9aa868", "#6d7f46"]);
    put(house2("#f2e3c2", "#a84a38", true), -3.1, -4.6, 0.30);
    put(house2("#cfe0ea", "#7a4a3a"), 0.5, -5.3, 0.08);
    put(house2("#f6dfc8", "#96503c"), 4.0, -4.8, -0.22);
    put(treeRindang(1.0), -1.9, -3.7); put(treePisang(1.05), -4.9, -3.1); put(treePisang(0.9), 5.7, -3.6);
    fence(-2.2, -2.35);
    for (let i = 0; i < 8; i++) put(polybagSeed(), -1.55 + (i % 4) * 0.42, 1.95 + Math.floor(i / 4) * 0.45);
    put(bush2(1.0, true), -3.6, 2.3); put(bush2(0.9, true), 3.7, 2.35);

    newZone();
    // ZONA 8 — lereng gundul gersang: tanah cokelat retak, tunggul, ilalang kering
    slope(8, "#a87f52", "lereng8", ["#96703f", "#bc9464", "#86653a", "#c8a876"]);
    ilalang(8, 26, true);
    stump(5.2, -3.4, true); stump(7.1, -4.6, true); stump(9.8, -3.8); stump(11.3, -5.2, true); stump(6.3, -6.0);
    for (let i = 0; i < 9; i++) {
      const rock = stoneProp(0.7 + (i % 3) * 0.3);
      rock.position.set(4.6 + ((i * 43) % 70) / 10, 0.05, -2.2 - ((i * 31) % 18) / 10); zg.add(rock);
    }
    for (const [x, z, h] of [[5.6, -4.2, 2.6], [7.4, -5.4, 3.2], [9.6, -4.6, 2.4], [11.0, -6.0, 3.0], [6.6, -6.6, 2.8]] as [number, number, number][]) {
      const y = Math.max(0, (-z - 4.8) * 0.30);
      const tr = mesh(new THREE.CylinderGeometry(0.07, 0.13, h, 8), mat("#3a2e22", 0.98), x, y + h / 2, z);
      tr.rotation.z = (x % 1) * 0.14 - 0.07; zg.add(tr);
      const br = tube(0.035, mat("#3a2e22", 0.98));
      limbBetween(br, V3(x, y + h * 0.78, z), V3(x + 0.55, y + h * 0.98, z - 0.1)); zg.add(br);
    }
    put(house2("#e8dcc2", "#8c5a34"), 12.6, -6.8, -0.3);
    put(bush2(0.8), 4.3, 2.4); put(treePisang(0.75), 11.9, 2.7);

    newZone();
    // ZONA 16 — lereng tanam: pinang muda berbaris + tanaman buah + jati/sengon
    slope(16, "#7d9455", "lereng16", ["#6d8448", "#8da463", "#5f7840"]);
    ilalang(16, 12, false);
    pinangRow(16, 7, 1.7, -3.6);
    for (let i = 0; i < 5; i++) put(seedling(["#7ab648", "#c0392b", "#5aa64a", "#e8a83c", "#7ab648"][i], 1.15), 13.4 + i * 0.85, -1.85);
    for (const [x, z] of [[20.3, -3.3], [21.2, -4.4], [19.6, -5.0]] as [number, number][]) {
      const y = Math.max(0, (-z - 4.8) * 0.30);
      const jt = new THREE.Group();
      jt.add(mesh(new THREE.CylinderGeometry(0.10, 0.15, 3.6, 9), mat("#8a7355", 0.95), 0, 1.8, 0));
      jt.add(blob(0.85, "#4c8f36", 0, 4.0, 0)); jt.add(blob(0.62, "#5da243", 0.55, 3.55, 0.2)); jt.add(blob(0.58, "#3e7d2e", -0.55, 3.6, -0.15));
      put(jt, x, z, 0, y);
    }
    put(bush2(0.95, true), 12.7, 2.4); put(treePisang(0.85), 20.4, 2.6);

    newZone();
    // ZONA 24 — hutan pinang dewasa: batang tinggi berbaris di lereng hijau
    slope(24, "#5d8a44", "lereng24", ["#4f7a38", "#6d9a52", "#44702f"]);
    pinangRow(24, 9, 4.3, -3.0);
    pinangRow(24.6, 6, 5.1, -5.6);
    put(pinang(4.8), 20.1, -2.2); put(pinang(4.1), 28.2, -2.4);
    ilalang(24, 10, false);
    put(bush2(1.0, true), 20.6, 2.4); put(bush2(0.9), 27.7, 2.45);

    newZone();
    // ZONA 32 — kampung hijau kini: rumah + pinang dewasa + pagar
    slope(32, "#5d8a44", "lereng32", ["#4f7a38", "#6d9a52", "#44702f"]);
    pinangRow(32, 7, 4.6, -5.4);
    put(house2("#f6e8cc", "#a84a38", true), 29.5, -4.7, 0.26);
    put(house2("#d2e4f0", "#96503c"), 33.1, -5.2, -0.08);
    put(house2("#f6d8d8", "#8c4a5a"), 36.5, -4.9, -0.28);
    put(treeRindang(1.05), 31.2, -3.6); put(treePisang(1.0), 35.1, -3.5);
    fence(30.8, -2.35, 9);
    put(bush2(1.0, true), 29.3, 2.4); put(bush2(0.95, true), 35.6, 2.4);
    this.root.add(g);
  }
  private hideAll() {
    for (const p of this.all) p.group.visible = false;
    for (const o of [this.bucket, this.hoeP, this.cluster, this.sack, this.coinFew, this.coinMany, this.cert,
      this.seedA, this.seedB, this.growPinang, this.kijang, this.kera, this.babi, this.flame1, this.flame2,
      this.water, this.stream, this.pour, this.mound, this.ditch, this.roots]) o.visible = false;
    for (const s of this.stones) s.visible = false;
    for (const l of this.fallLeaves) l.visible = false;
    for (const r of this.rain) r.visible = false;
  }
  private show(...ps: Person[]) { for (const p of ps) p.group.visible = true; }
  private attach(obj: THREE.Object3D, person: Person, side: "L" | "R", rx = 0, ry = 0, rz = 0, dy = 0) {
    obj.visible = true; person.group.updateMatrixWorld(true);
    (side === "R" ? person.handRObj : person.handLObj).getWorldPosition(obj.position);
    obj.position.y += dy; obj.rotation.set(rx, person.group.rotation.y + ry, rz);
  }
  private walk(person: Person, u: number, a: number, b: number, fx: number, fz: number, tx: number, tz: number, rotY: number, extra: Pose = {}) {
    this.show(person);
    const t = seg(u, a, b);
    const x = lerp(fx, tx, t), z = lerp(fz, tz, t);
    const phase = t * Math.hypot(tx - fx, tz - fz) * 8.5;
    const base: Pose = { x, z, rotY, expr: "serius", ...extra };
    const amp = Math.min(1, Math.sin(Math.PI * Math.max(0.015, Math.min(0.985, t))) * 2.4);
    person.pose(person.walkPose(base, phase, amp));
  }
  private kneel(person: Person, x: number, z: number, rotY: number, expr: Pose["expr"],
    handL: [number, number, number], handR: [number, number, number], lean = 0.42, y = -0.30,
    mouth = 0, mouthW = 0.5, blink = 0) {
    // BERLUTUT BETULAN: lutut kiri menapak, kaki kanan telapak rata di depan.
    this.show(person);
    person.pose({ x, z, y, rotY, lean, expr, mouth, mouthW, blink, headPitch: 0.42, legL: [0, 1.52], legR: [-1.45, 1.45],
      handLTarget: handL, handRTarget: handR });
  }
  // Warga mengejek: pose menunjuk STATIS, senyum mulut tertutup, hanya kedip.
  // (Dulu bob |sin| + headRoll sinus + mulut terbuka noise = mentul-mentul.)
  private laugh(person: Person, x: number, z: number, rotY: number, frame: number, pointSide: "L" | "R" = "R") {
    this.show(person);
    const pt: [number, number, number] = pointSide === "R" ? [0.52, 1.18, 0.30] : [-0.52, 1.18, 0.30];
    person.pose({ x, z, rotY, lean: -0.06, expr: "senyum", headRoll: 0.07,
      mouth: 0, blink: blinkAt(frame, Math.round((x + 2) * 37)), legL: [-0.12, 0.1], legR: [0.14, 0.06],
      ...(pointSide === "R" ? { handRTarget: pt, handLTarget: [-0.30, 0.78, 0.22] as [number, number, number] }
        : { handLTarget: pt, handRTarget: [0.30, 0.78, 0.22] as [number, number, number] }) });
  }
  // Tepuk tangan dibekukan jadi pose tangan bertemu di dada (osilasi tangan
  // sinus terbaca mentul); senyum mulut tertutup, hanya kedip.
  private clap(person: Person, x: number, z: number, rotY: number, frame: number) {
    this.show(person);
    person.pose({ x, z, rotY, expr: "senyum", mouth: 0, blink: blinkAt(frame, Math.round((x + 2) * 41)),
      handLTarget: [-0.07, 1.12, 0.38], handRTarget: [0.07, 1.12, 0.38] });
  }
  private snapList: THREE.Object3D[] | null = null;
  private snapshot() {
    if (!this.snapList) { this.snapList = []; this.root.traverse((o) => this.snapList!.push(o)); }
    return this.snapList.map((o) => ({ o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), v: o.visible }));
  }
  private slideSet: Set<THREE.Object3D> | null = null;
  update(frame: number, cam: THREE.PerspectiveCamera) {
    // JEMBATAN antar-beat: interpolasi pose/kamera; perpindahan jauh = cut bersih 2 frame.
    let B = -1;
    for (let i = 1; i < BEAT_START.length; i++) if (Math.abs(frame - BEAT_START[i]) <= 7) B = i;
    if (B < 0) {
      const { beat, u, lf } = beatLocal(frame);
      const c = this.updateBeat(frame, beat, u, lf);
      this.applyCam(cam, c); return;
    }
    const startPrev = BEAT_START[B - 1], startCurr = BEAT_START[B];
    const uPrev = (frame - startPrev) / Math.max(1, BEAT_FRAMES[B - 1] - 1);
    const uCurr = (frame - startCurr) / Math.max(1, BEAT_FRAMES[B] - 1);
    const cA = this.updateBeat(frame, B, uPrev, frame - startPrev);
    const A = this.snapshot();
    const cB = this.updateBeat(frame, B + 1, uCurr, frame - startCurr);
    const Bs = this.snapshot();
    const heroA = A[this.snapList!.indexOf(this.hero.group)], heroB = Bs[this.snapList!.indexOf(this.hero.group)];
    const disp = heroA.p.distanceTo(heroB.p);
    const half = disp > 1.5 ? 1 : 4;
    const w = ease(Math.max(0, Math.min(1, (frame - (startCurr - half)) / (2 * half))));
    if (!this.slideSet) this.slideSet = new Set(this.all.map((p) => p.group));
    for (let i = 0; i < A.length; i++) {
      const a = A[i], b = Bs[i], o = a.o;
      if (!a.v && !b.v) { o.visible = false; continue; }
      const slide = this.slideSet.has(o);
      if (!slide && o !== this.setGroup && a.v !== b.v) {
        o.visible = b.v ? w >= 0.5 : w < 0.5;
        const src = (w < 0.5 ? a : b);
        o.position.copy(src.p); o.quaternion.copy(src.q); o.scale.copy(src.s);
        continue;
      }
      o.visible = true;
      let pa = a.p, pb = b.p, sa = a.s, sb = b.s;
      if (!a.v) { if (slide) { pa = b.p.clone(); pa.x += (b.p.x >= 0 ? 2.1 : -2.1); } else { pa = b.p; sa = b.s; } }
      if (!b.v) { if (slide) { pb = a.p.clone(); pb.x += (a.p.x >= 0 ? 2.1 : -2.1); } else { pb = a.p; sb = a.s; } }
      if (o === this.setGroup) o.position.copy(w < 0.5 ? pa : pb);
      else o.position.lerpVectors(pa, pb, w);
      o.quaternion.slerpQuaternions(a.q, b.q, w);
      o.scale.set(lerp(sa.x, sb.x, w), lerp(sa.y, sb.y, w), lerp(sa.z, sb.z, w));
    }
    const c = { side: lerp(cA.side, cB.side, w), dist: lerp(cA.dist, cB.dist, w), camY: lerp(cA.camY, cB.camY, w),
      lookX: lerp(cA.lookX, cB.lookX, w), lookY: lerp(cA.lookY, cB.lookY, w), lookZ: lerp(cA.lookZ, cB.lookZ, w), drift: lerp(cA.drift, cB.drift, w) };
    this.applyCam(cam, c);
  }
  private applyCam(cam: THREE.PerspectiveCamera, c: { side: number; dist: number; camY: number; lookX: number; lookY: number; lookZ: number; drift: number }) {
    cam.position.set(c.lookX + c.side + c.drift, c.camY + 0.25, c.lookZ + c.dist + 0.85);
    cam.lookAt(c.lookX, c.lookY, c.lookZ);
    cam.fov = 46; cam.updateProjectionMatrix();
  }
  private updateBeat(frame: number, beat: number, u: number, lf: number) {
    this.hideAll();
    const blink = (frame % 78) < 4 ? 1 : 0;
    // Lip-sync hero dari envelope RMS narasi asli (lipsync.ts): jeda = tertutup.
    const { mouth, mouthW } = lipAt(frame);
    const kagetM = (a: number, b: number) => Math.max(mouth, 0.44 * pulse(u, a, b));
    let side = 1.15, dist = 3.70, camY = 1.72, lookX = 0, lookY = 0.92, lookZ = 0;
    const H = this.hero;
    const ZONE = [8,0,8,0,8,8,8,8,16,16,16,16,16,0,0,8,0,16,16,24,24,16,24,0,24,24,24,24,24,32,32,32,24];
    this.setGroup.position.x = -ZONE[beat - 1];
    this.zoneGroups.forEach((zg2, i) => { zg2.visible = i * 8 === ZONE[beat - 1]; });
    const digPose = (x: number, z: number, rotY: number, swing: number) => {
      // cangkul: dua tangan IK memegang gagang, mata cangkul menghantam tanah di depan
      this.show(H);
      const lift = Math.sin(swing * Math.PI);
      H.pose({ x, z, rotY, lean: 0.30 + lift * 0.16, expr: "serius", mouth, mouthW, headPitch: 0.42,
        legL: [-0.28, 0.30], legR: [0.22, 0.05],
        handLTarget: [-0.10, 0.86 + lift * 0.30, 0.42], handRTarget: [0.14, 0.62 + lift * 0.34, 0.50] });
      this.hoeP.visible = true;
      const fx = x + Math.sin(rotY) * 0.62, fz = z + Math.cos(rotY) * 0.62;
      this.hoeP.position.set(fx, 0.42 + lift * 0.38, fz);
      this.hoeP.rotation.set(0.55 - lift * 0.75, rotY, 0);
    };
    const carryBucket = (x: number, z: number, rotY: number, expr: Pose["expr"] = "serius") => {
      this.show(H);
      H.pose({ x, z, rotY, lean: 0.10, expr, mouth, mouthW, headPitch: 0.12,
        handRTarget: [0.42, 0.72, 0.10], handLTarget: [-0.34, 0.80, 0.16] });
      this.bucket.visible = true;
      this.bucket.position.set(x + Math.cos(rotY) * 0.48, 0.30, z - Math.sin(rotY) * 0.48);
      this.bucket.rotation.set(0, rotY, 0.04);
    };
    switch (beat) {
      case 1: { // HOOK: hero jalan bawa ember bibit, warga menunjuk tertawa
        this.walk(H, u, 0.05, 0.92, -1.12, 0.55, 0.38, 0.45, 1.35,
          { expr: "serius", mouth, mouthW, handRTarget: [0.42, 0.72, 0.10], armL: [0.1, 0.25, 0.5] });
        this.bucket.visible = true;
        const hx = lerp(-1.12, 0.38, seg(u, 0.05, 0.92));
        this.bucket.position.set(hx + 0.12, 0.30 + Math.abs(Math.sin(seg(u, 0.05, 0.92) * 18)) * 0.04, 0.05);
        this.laugh(this.man2, 1.02, -0.75, -0.7, frame, "L");
        this.laugh(this.woman, -0.92, -0.95, 0.75, frame + 9, "R");
        lookX = -0.2; break;
      }
      case 2: { // perkenalan di kampung, angkat bibit pinang
        this.show(H);
        const lift = seg(u, 0.25, 0.55);
        H.pose({ x: -0.25, z: 0.45, rotY: 0.25, expr: "senyum", mouth, mouthW, blink,
          handRTarget: [0.44, lerp(0.78, 1.18, lift), 0.42], handLTarget: [-0.34, 0.82, 0.18] });
        this.seedA.scale.setScalar(0.72); this.attach(this.seedA, H, "R", 0, 0, 0, 0.02);
        this.show(this.woman);
        this.woman.pose({ x: 0.95, z: -0.35, rotY: -0.55, expr: "senyum", mouth: 0, blink: blinkAt(frame, 31), armR: [-0.5, 0.5, 0.4], armL: [0.1, 0.2, 0.3] });
        dist = 3.25; lookX = -0.1; break;
      }
      case 3: { // tunjuk lereng gundul di belakang
        this.show(H);
        const pt = seg(u, 0.2, 0.5);
        H.pose({ x: -0.55, z: 0.65, rotY: 0.55, expr: "sedih", headYaw: 0.5 * pt, headPitch: -0.18 * pt, mouth, mouthW,
          handRTarget: [lerp(0.34, 0.55, pt), lerp(0.8, 1.35, pt), lerp(0.2, -0.15, pt)],
          handLTarget: [-0.34, 0.80, 0.15] });
        dist = 4.15; camY = 1.95; lookY = 1.0; break;
      }
      case 4: { // kilas balik: anak kecil + air banjir naik, lari ke batu tinggi
        const rise = seg(u, 0.1, 0.75);
        this.water.visible = true;
        this.water.position.set(lerp(-2.6, 0.0, rise), lerp(0.02, 0.24, rise), 1.05);
        this.water.scale.set(0.85, 1 + rise * 1.2, 0.85);
        this.stones[0].visible = true; this.stones[0].position.set(0.82, 0.18, 0.35); this.stones[0].scale.set(1.5, 0.95, 1.25);
        this.walk(this.kid, u, 0.15, 0.8, -0.85, 0.55, 0.72, 0.35, 1.35, { expr: "kaget",
          mouth: 0, blink: blinkAt(frame, 23), y: seg(u, 0.65, 0.85) * 0.52,
          armL: [-1.6, 0.7, 0.3], armR: [-1.6, 0.7, 0.3] });
        lookX = 0.1; break;
      }
      case 5: { // kemarau api kiri, hujan + aliran kanan
        this.flame1.visible = true; this.flame1.position.set(-1.65, 0.35, -0.85);
        this.flame1.scale.setScalar(1.15 + Math.sin(frame * 0.7) * 0.12);
        this.flame2.visible = true; this.flame2.position.set(-1.05, 0.18, -0.35);
        this.flame2.scale.setScalar(0.85 + Math.cos(frame * 0.8) * 0.10);
        for (let i = 0; i < this.rain.length; i++) {
          const r = this.rain[i]; r.visible = true;
          const ph = ((frame * 0.055) + i * 0.37) % 1;
          r.position.set(0.55 + ((i * 41) % 22) / 10, 3.1 - ph * 3.0, -0.9 + ((i * 29) % 14) / 10);
        }
        this.stream.visible = true;
        this.stream.position.set(1.45, 0.42, -1.15); this.stream.rotation.x = 0.42;
        this.stream.scale.set(1.25, 1, 0.75 + seg(u, 0.3, 0.9) * 0.45);
        this.show(H);
        H.pose({ x: -0.15, z: 0.75, rotY: 0.15, expr: "kaget", mouth: kagetM(0.02, 0.5), mouthW: 0.3, blink,
          handLTarget: [-0.42, 1.42, 0.25], handRTarget: [0.42, 1.42, 0.25], legL: [-0.2, 0.2], legR: [0.2, 0.1] });
        break;
      }
      case 6: { // tekad: kepalan tangan, tatap lereng lalu kamera
        this.show(H);
        const fist = seg(u, 0.3, 0.6);
        H.pose({ x: -0.15, z: 0.5, rotY: 0.2, expr: "serius", mouth, mouthW, blink, lean: 0.08,
          handRTarget: [0.40, lerp(0.8, 1.45, fist), 0.30], handLTarget: [-0.30, 0.95, 0.28] });
        dist = 3.15; lookX = -0.15; break;
      }
      case 7: { // mulai menanam sendiri: mencangkul lubang pertama
        digPose(-0.35, 0.55, 0.35, (u * 2.2) % 1);
        this.bucket.visible = true; this.bucket.position.set(0.75, 0, 0.95); this.bucket.rotation.set(0, 0.4, 0);
        this.mound.visible = true; this.mound.position.set(0.18, 0.02, 1.05);
        this.mound.scale.set(lerp(0.45, 1.25, seg(u, 0.15, 0.9)), 0.38, 0.9);
        break;
      }
      case 8: { // mendaki bawa ember + cangkul di bahu kiri
        this.walk(H, u, 0.04, 0.95, -1.22, 0.95, 0.78, -0.15, 1.15,
          { expr: "serius", mouth, mouthW, lean: 0.22, handRTarget: [0.42, 0.72, 0.10], handLTarget: [-0.38, 1.32, -0.05] });
        const t = seg(u, 0.04, 0.95);
        const hx = lerp(-1.22, 0.78, t), hz = lerp(0.95, -0.15, t);
        this.bucket.visible = true;
        this.bucket.position.set(hx + 0.18, 0.30 + t * 0.18, hz - 0.42);
        this.hoeP.visible = true;
        this.hoeP.position.set(hx - 0.30, 1.05 + t * 0.18, hz - 0.18);
        this.hoeP.rotation.set(0.2, 1.15, 1.05);
        for (let i = 0; i < 5; i++) {
          this.stones[i].visible = true;
          this.stones[i].position.set(-1.5 + i * 0.68, 0.02 + i * 0.05, 1.15 - i * 0.30);
          this.stones[i].scale.set(1.15, 0.5, 0.95);
        }
        lookX = -0.2; break;
      }
      case 9: { // coba sirsak/kopi/alpukat/nangka: berlutut tanam bibit buah
        this.kneel(H, -0.45, 0.55, 0.85, "serius",
          [-0.18, 0.42, 0.48], [0.22, 0.55 + Math.sin(u * 12) * 0.07, 0.52],
          0.42, -0.30, mouth, mouthW);
        this.seedA.visible = true; this.seedA.position.set(0.18, 0.02, 0.95); this.seedA.scale.setScalar(1.15);
        this.seedB.visible = true; this.seedB.position.set(0.85, 0.02, 0.55);
        this.mound.visible = true; this.mound.position.set(0.18, 0.0, 0.95); this.mound.scale.set(1.0, 0.32, 0.85);
        this.bucket.visible = true; this.bucket.position.set(-1.05, 0, 1.05);
        break;
      }
      case 10: { // hewan liar makan bibit, hero kaget pegang kepala
        this.seedA.visible = true; this.seedA.position.set(-0.55, 0.02, 0.75); this.seedA.rotation.z = seg(u, 0.4, 0.8) * 0.7;
        this.seedB.visible = true; this.seedB.position.set(0.75, 0.02, 0.95); this.seedB.rotation.z = -seg(u, 0.5, 0.9) * 0.6;
        const eat = (g: THREE.Group, x: number, z: number, ry: number, ph: number) => {
          g.visible = true; g.position.set(x, 0, z); g.rotation.y = ry;
          const head = g.getObjectByName("head"); if (head) head.rotation.z = -0.55 + Math.sin(frame * 0.35 + ph) * 0.22;
        };
        eat(this.kijang, -1.05, 0.35, 0.5, 0);
        eat(this.babi, 1.15, 0.65, -2.6, 2);
        eat(this.kera, 0.35, -0.65, 2.9, 4);
        this.show(H);
        H.pose({ x: 0.15, z: 1.15, rotY: -0.15, expr: "kaget", mouth: kagetM(0.08, 0.62), mouthW: 0.28,
          handLTarget: [-0.30, 1.62, 0.12], handRTarget: [0.30, 1.62, 0.12], legL: [-0.15, 0.15], legR: [0.15, 0.08] });
        break;
      }
      case 11: { // menemukan pinang: angkat bibit, hewan menjauh
        const lift = seg(u, 0.2, 0.55);
        this.show(H);
        H.pose({ x: -0.3, z: 0.6, rotY: 0.3, expr: "lega", mouth, mouthW, blink,
          handRTarget: [0.44, lerp(0.8, 1.20, lift), 0.42], handLTarget: [-0.32, 0.85, 0.2] });
        this.seedA.scale.setScalar(0.72); this.attach(this.seedA, H, "R", 0, 0, 0, 0.02); this.seedA.rotation.z = 0;
        const away = seg(u, 0.45, 0.95);
        this.kijang.visible = true; this.kijang.position.set(lerp(-1.3, -2.6, away), Math.abs(Math.sin(away * 14)) * 0.08, 0.2); this.kijang.rotation.y = 2.8;
        this.babi.visible = true; this.babi.position.set(lerp(1.4, 2.7, away), 0, 0.5); this.babi.rotation.y = -0.4;
        dist = 3.25; break;
      }
      case 12: { // akar mencengkeram: gundukan tanah + akar menyebar + air meresap
        this.kneel(H, -0.45, 0.75, 1.05, "serius",
          [-0.20, 0.45, 0.45], [0.30, 0.62, 0.42], 0.42, -0.30, mouth, mouthW);
        this.mound.visible = true; this.mound.position.set(0.38, 0.06, 0.75); this.mound.scale.set(1.55, 0.62, 1.25);
        this.seedA.visible = true; this.seedA.position.set(0.38, 0.38, 0.75); this.seedA.scale.setScalar(1.15); this.seedA.rotation.z = 0;
        this.roots.visible = true; this.roots.position.set(0.38, 0.10, 0.75);
        const rs = 0.35 + seg(u, 0.15, 0.8) * 0.85; this.roots.scale.set(rs, 1, rs);
        this.pour.visible = u > 0.45;
        this.pour.position.set(0.38, 0.85, 0.75); this.pour.scale.set(0.9, 0.75, 0.9);
        dist = 3.35; lookX = 0.0; break;
      }
      case 13: { // tetangga jati/sengon bangga, hero pinang kecil
        this.show(this.man2);
        this.man2.pose({ x: 0.82, z: 0.35, rotY: -0.45, expr: "senyum", mouth: 0, blink: blinkAt(frame, 17),
          handRTarget: [0.45, 1.35, 0.1], handLTarget: [-0.28, 0.95, 0.25] });
        this.coinMany.visible = true; this.coinMany.position.set(1.35, 0.02, 1.05);
        carryBucket(-0.55, 0.65, 0.55, "serius");
        break;
      }
      case 14: { // harga pinang murah: karung + koin sedikit, ibu geleng
        this.sack.visible = true; this.sack.position.set(0.15, 0, 0.85);
        this.coinFew.visible = true; this.coinFew.position.set(0.75, 0.02, 1.25);
        this.show(H);
        H.pose({ x: -0.52, z: 0.55, rotY: 0.6, expr: "sedih", headPitch: 0.3, mouth, mouthW,
          handRTarget: [0.35, 0.95, 0.35], handLTarget: [-0.32, 0.8, 0.15] });
        this.attach(this.cluster, H, "R", 0, 0, 0, -0.05);
        this.show(this.woman);
        this.woman.pose({ x: 0.98, z: 0.15, rotY: -0.7, expr: "serius", headYaw: 0.32, mouth: 0, blink: blinkAt(frame, 31),
          armR: [0.1, 0.55, 0.9], armL: [0.1, 0.55, 0.9] });
        break;
      }
      case 15: { // ditertawakan, hero menunduk lalu angkat ember
        this.laugh(this.man2, 1.05, -0.35, -0.8, frame, "L");
        this.laugh(this.woman, -1.25, -0.55, 0.85, frame + 7, "R");
        this.laugh(this.elder, 0.15, -1.15, 0.1, frame + 13, "R");
        const lift = seg(u, 0.55, 0.9);
        this.show(H);
        H.pose({ x: -0.15, z: 0.85, rotY: 0.25, y: -0.16 * (1 - lift), lean: 0.34 * (1 - lift) + 0.08,
          expr: lift > 0.5 ? "serius" : "sedih", mouth, mouthW, headPitch: 0.45 * (1 - lift),
          legL: [-0.3 * (1 - lift), 0.5 * (1 - lift) + 0.05], legR: [0.15, 0.08],
          handRTarget: [0.42, lerp(0.35, 0.72, lift), 0.18], handLTarget: [-0.32, 0.8, 0.15] });
        this.bucket.visible = true;
        this.bucket.position.set(0.42, lerp(0, 0.30, lift), 0.95);
        break;
      }
      case 16: { // tetap naik membawa bibit
        this.walk(H, u, 0.04, 0.95, -1.2, 0.9, 0.75, -0.2, 1.15,
          { expr: "serius", mouth, mouthW, lean: 0.2, handRTarget: [0.42, 0.72, 0.10], armL: [0.1, 0.25, 0.5] });
        const t = seg(u, 0.04, 0.95);
        this.bucket.visible = true;
        this.bucket.position.set(lerp(-1.2, 0.75, t) + 0.18, 0.30 + t * 0.16, lerp(0.9, -0.2, t) - 0.42);
        lookX = -0.2; break;
      }
      case 17: { // rawat bibit dekat rumah: siram polybag
        this.kneel(H, -0.35, 1.15, 0.9, "senyum",
          [-0.18, 0.5, 0.45], [0.34, 0.78, 0.45], 0.36, -0.30, mouth, mouthW);
        this.bucket.visible = true; this.bucket.position.set(0.28, 0.48, 1.30); this.bucket.rotation.set(0, 0, -0.65);
        this.pour.visible = true;
        this.pour.position.set(0.58, 0.42, 1.32); this.pour.scale.set(0.7, 0.62, 0.7); this.pour.rotation.z = 0.25;
        lookY = 0.75; break;
      }
      case 18: { // tanam di sekitar jurang
        this.ditch.visible = true; this.ditch.position.set(0.85, 0.015, 0.05); this.ditch.rotation.y = 0.35; this.ditch.scale.set(0.75, 1, 1);
        this.kneel(H, -0.5, 0.65, 0.95, "serius",
          [-0.16, 0.40, 0.48], [0.24, 0.52 + Math.sin(u * 13) * 0.08, 0.52],
          0.42, -0.30, mouth, mouthW);
        this.seedA.visible = true; this.seedA.position.set(0.22, 0.02, 0.95); this.seedA.scale.setScalar(1.1); this.seedA.rotation.z = 0;
        this.seedB.visible = true; this.seedB.position.set(0.95, 0.02, 0.45);
        this.bucket.visible = true; this.bucket.position.set(-1.1, 0, 1.15);
        break;
      }
      case 19: { // susun batu jalan setapak satu per satu
        const carry = seg(u, 0.05, 0.45), place = seg(u, 0.5, 0.85);
        this.show(H);
        H.pose({ x: lerp(-0.9, 0.15, carry), z: 0.75, rotY: 1.1, lean: lerp(0.12, 0.5, place), expr: "serius", mouth, mouthW, headPitch: 0.35,
          legL: [-0.25, 0.3], legR: [0.2, 0.08],
          handLTarget: [-0.24, lerp(0.72, 0.38, place), 0.42], handRTarget: [0.24, lerp(0.72, 0.38, place), 0.42] });
        this.stones[0].visible = true;
        this.stones[0].position.set(lerp(-0.35, 0.85, Math.max(carry, place)), lerp(0.40, 0.06, place), 1.15);
        this.stones[0].scale.set(1.15, 0.62, 0.95);
        for (let i = 1; i < 5; i++) {
          this.stones[i].visible = true;
          this.stones[i].position.set(0.85 + i * 0.55, 0.04 + i * 0.04, 1.15 - i * 0.24);
          this.stones[i].scale.set(1.15, 0.55, 0.95);
        }
        break;
      }
      case 20: { // pinang tumbuh makin tinggi (morph skala halus)
        const grow = seg(u, 0.08, 0.92);
        this.growPinang.visible = true;
        this.growPinang.position.set(0.38, 0, -0.35);
        const gs = lerp(0.16, 1.0, grow); this.growPinang.scale.set(gs, gs, gs);
        this.show(H);
        H.pose({ x: -0.38, z: 0.75, rotY: 0.65, expr: "lega", headPitch: lerp(0.25, -0.42, grow), mouth, mouthW, blink,
          handRTarget: [0.38, lerp(0.85, 1.30, grow), 0.25], handLTarget: [-0.32, 0.82, 0.15] });
        camY = lerp(1.85, 2.25, grow); lookY = lerp(0.85, 1.15, grow);
        break;
      }
      case 21: { // pelepah jatuh menahan air: daun melayang turun + aliran melambat
        this.growPinang.visible = true; this.growPinang.position.set(0.75, 0, -0.75); this.growPinang.scale.setScalar(1);
        for (let i = 0; i < this.fallLeaves.length; i++) {
          const lf = this.fallLeaves[i]; lf.visible = true;
          const ph = ((u * 1.15) + i / this.fallLeaves.length) % 1;
          lf.position.set(0.75 + Math.sin(ph * 7 + i * 2.1) * 0.75, lerp(3.6, 0.12, ph), -0.4 + Math.cos(i * 1.7) * 0.5);
          lf.rotation.set(ph * 2.2, i * 0.9, 0.4);
        }
        this.stream.visible = true;
        this.stream.position.set(-1.55, 0.30, -1.65); this.stream.rotation.x = 0.42;
        this.stream.scale.set(lerp(1.15, 0.45, seg(u, 0.3, 0.9)), 1, 0.8);
        this.show(H);
        H.pose({ x: -0.35, z: 0.85, rotY: 0.45, expr: "senyum", headPitch: -0.25, mouth, mouthW, blink,
          handRTarget: [0.40, 1.15, 0.3], handLTarget: [-0.32, 0.82, 0.15] });
        break;
      }
      case 22: { // jurang mendangkal: gundukan naik, hero injak uji
        this.ditch.visible = true; this.ditch.position.set(0.45, 0.015, 0.55); this.ditch.rotation.y = 0.2; this.ditch.scale.set(0.8, 1, 1);
        const fill = seg(u, 0.15, 0.8);
        this.mound.visible = true; this.mound.position.set(0.45, lerp(-0.18, 0.05, fill), 0.55);
        this.mound.scale.set(lerp(0.6, 2.5, fill), lerp(0.2, 0.55, fill), 1.15);
        this.seedA.visible = true; this.seedA.position.set(1.15, 0.18 * fill, 0.25); this.seedA.scale.setScalar(1.3); this.seedA.rotation.z = 0;
        this.show(H);
        const step = seg(u, 0.55, 0.9);
        H.pose({ x: lerp(-0.38, 0.10, step), z: 0.95, y: step * 0.22, rotY: 0.95, expr: "lega", mouth, mouthW, headPitch: 0.3,
          legL: [-0.35, 0.4], legR: [0.18, 0.08], armL: [-0.4, 0.6, 0.4], armR: [-0.4, 0.6, 0.4] });
        break;
      }
      case 23: { // WIDE sabuk hijau: hero rentang tangan di hutan pinang
        this.show(H);
        const open = seg(u, 0.25, 0.65);
        H.pose({ x: 0, z: 0.85, rotY: 0.1, expr: "lega", mouth, mouthW, blink, headPitch: -0.15,
          handLTarget: [lerp(-0.32, -0.62, open), lerp(0.82, 1.28, open), 0.22],
          handRTarget: [lerp(0.32, 0.62, open), lerp(0.82, 1.28, open), 0.22] });
        dist = 4.65; camY = 2.05; lookY = 1.05; break;
      }
      case 24: { // harga naik: karung + koin banyak, tetangga kaget
        this.sack.visible = true; this.sack.position.set(-0.15, 0, 0.9);
        this.coinMany.visible = true; this.coinMany.position.set(0.55, 0.02, 1.3);
        this.coinMany.scale.setScalar(0.4 + seg(u, 0.2, 0.75) * 0.85);
        this.show(H);
        H.pose({ x: -0.58, z: 0.6, rotY: 0.6, expr: "senyum", mouth, mouthW, blink,
          handRTarget: [0.38, 1.05, 0.35], handLTarget: [-0.32, 0.82, 0.15] });
        this.attach(this.cluster, H, "R", 0, 0, 0, -0.05);
        this.show(this.man2);
        this.man2.pose({ x: 0.92, z: 0.3, rotY: -0.65, expr: "kaget", mouth: 0, blink: blinkAt(frame, 17),
          handLTarget: [-0.42, 1.5, 0.25], handRTarget: [0.42, 1.5, 0.25] });
        break;
      }
      case 25: { // warga ikut menanam bersama
        this.kneel(H, -0.82, 0.75, 0.9, "senyum", [-0.16, 0.42, 0.48],
          [0.24, 0.55 + Math.sin(u * 12) * 0.07, 0.52],
          0.42, -0.30, mouth, mouthW);
        this.kneel(this.man2, 0.05, 0.55, 0.75, "serius", [-0.16, 0.42, 0.48], [0.24, 0.55 + Math.cos(u * 12) * 0.07, 0.52], 0.42, -0.30, 0, 0.5, blinkAt(frame, 17));
        this.kneel(this.woman, 0.88, 0.95, 0.55, "senyum", [-0.16, 0.42, 0.48], [0.24, 0.55 + Math.sin(u * 12 + 2) * 0.07, 0.52], 0.42, -0.30, 0, 0.5, blinkAt(frame, 31));
        this.seedA.visible = true; this.seedA.position.set(-0.2, 0.02, 1.05); this.seedA.scale.setScalar(1.05); this.seedA.rotation.z = 0;
        this.seedB.visible = true; this.seedB.position.set(0.62, 0.02, 0.9);
        this.bucket.visible = true; this.bucket.position.set(-1.5, 0, 1.25);
        dist = 4.05; break;
      }
      case 26: { // panen: karung dipikul, tandan diserahkan
        this.walk(this.man2, u, 0.05, 0.9, 1.28, 0.35, 0.05, 0.75, -1.25,
          { expr: "senyum", lean: 0.16, handRTarget: [0.34, 1.38, -0.1], armL: [0.1, 0.25, 0.5] });
        const t = seg(u, 0.05, 0.9);
        this.sack.visible = true;
        this.sack.position.set(lerp(1.28, 0.05, t) + 0.05, 1.18, lerp(0.35, 0.75, t) - 0.28);
        this.sack.rotation.z = 0.18;
        this.show(H);
        H.pose({ x: -0.72, z: 0.65, rotY: 0.85, expr: "senyum", mouth, mouthW, blink,
          handRTarget: [0.42, 1.05, 0.32], handLTarget: [-0.32, 0.82, 0.15] });
        this.attach(this.cluster, H, "R", 0, 0, 0, -0.05);
        this.show(this.woman);
        this.woman.pose({ x: 1.08, z: -0.65, rotY: -0.5, expr: "senyum", mouth: 0, blink: blinkAt(frame, 31),
          handLTarget: [-0.3, 0.95, 0.35], handRTarget: [0.3, 0.95, 0.35] });
        break;
      }
      case 27: { // dipertanyakan petugas: tangan stop, hero pegang cangkul
        this.show(this.official);
        const stop = seg(u, 0.2, 0.5);
        this.official.pose({ x: 0.72, z: 0.35, rotY: -0.75, expr: "serius", mouth: 0, blink: blinkAt(frame, 43),
          handRTarget: [lerp(0.34, 0.30, stop), lerp(0.82, 1.32, stop), lerp(0.18, 0.48, stop)],
          handLTarget: [-0.32, 0.82, 0.15] });
        this.show(H);
        H.pose({ x: -0.48, z: 0.65, rotY: 0.8, expr: "kaget", mouth: kagetM(0.05, 0.55), mouthW: 0.3, headPitch: 0.12,
          handLTarget: [-0.14, 0.95, 0.35], handRTarget: [0.18, 0.70, 0.40], legL: [-0.15, 0.15], legR: [0.15, 0.08] });
        this.hoeP.visible = true; this.hoeP.position.set(-0.12, 0.66, 1.0); this.hoeP.rotation.set(0.1, 0.8, 0.12);
        break;
      }
      case 28: { // jawaban sederhana: tangan di dada, tunjuk gunung, petugas angguk
        this.show(H);
        const pt = seg(u, 0.45, 0.75);
        H.pose({ x: -0.45, z: 0.65, rotY: 0.55, expr: "serius", mouth, mouthW, blink,
          handRTarget: [lerp(0.10, 0.52, pt), lerp(1.08, 1.38, pt), lerp(0.34, 0.05, pt)],
          handLTarget: [-0.10, 1.05, 0.32] });
        this.show(this.official);
        this.official.pose({ x: 0.72, z: 0.35, rotY: -0.75, expr: "lega", mouth: 0, blink: blinkAt(frame, 43),
          headPitch: 0.16 * pulse(u, 0.5, 0.95),
          armR: [0.1, 0.2, 0.35], armL: [0.1, 0.2, 0.35] });
        dist = 3.35; break;
      }
      case 29: { // WIDE hutan pinang: hero jalan di antara batang
        this.walk(H, u, 0.04, 0.95, -1.18, 0.9, 0.88, 0.55, 1.35,
          { expr: "lega", mouth, mouthW, headPitch: -0.2, armL: [0.1, 0.3, 0.45], armR: [0.1, 0.3, 0.45] });
        dist = 4.65; camY = 2.1; lookY = 1.1; lookX = -0.15; break;
      }
      case 30: { // Kalpataru: piagam diserahkan, warga tepuk tangan
        const give = seg(u, 0.25, 0.6);
        this.show(this.official);
        this.official.pose({ x: 0.85, z: 0.4, rotY: -0.8, expr: "senyum", mouth: 0, blink: blinkAt(frame, 43),
          handLTarget: [-0.28, 1.05, 0.42], handRTarget: [0.28, 1.05, 0.42] });
        this.show(H);
        H.pose({ x: -0.6, z: 0.7, rotY: 0.8, expr: "lega", mouth, mouthW, blink, headPitch: 0.18 * (1 - give),
          handLTarget: [-0.30, 1.02, 0.42], handRTarget: [0.30, 1.02, 0.42] });
        this.cert.visible = true;
        this.cert.position.set(lerp(0.42, -0.08, give), 1.08, lerp(0.78, 1.08, give));
        this.cert.rotation.set(0, lerp(-0.5, 0.35, give), 0);
        this.clap(this.woman, -1.45, -0.35, 0.65, frame);
        this.clap(this.man2, 1.55, -0.45, -0.6, frame + 5);
        dist = 4.05; break;
      }
      case 31: { // CU piagam di tangan hero
        this.show(H);
        H.pose({ x: -0.2, z: 0.65, rotY: 0.22, expr: "senyum", mouth, mouthW, blink,
          handLTarget: [-0.32, 0.98, 0.42], handRTarget: [0.32, 0.98, 0.42] });
        this.cert.visible = true;
        this.cert.position.set(-0.08, 0.96, 1.12); this.cert.rotation.set(0, 0.22, 0);
        this.cert.scale.setScalar(0.95);
        this.clap(this.woman, 0.9, -0.3, -0.55, frame);
        dist = 3.05; lookX = -0.15; break;
      }
      case 32: { // kampung kini dijaga pohon: warga tatap lereng hijau
        this.show(H);
        H.pose({ x: -0.42, z: 0.8, rotY: 0.5, expr: "lega", headPitch: -0.22, mouth, mouthW, blink,
          handRTarget: [0.45, 1.30, 0.05], handLTarget: [-0.32, 0.82, 0.15] });
        this.show(this.woman);
        this.woman.pose({ x: 0.42, z: 0.55, rotY: 0.35, expr: "senyum", headPitch: -0.2, mouth: 0, blink: blinkAt(frame, 31),
          handLTarget: [-0.3, 0.95, 0.3], handRTarget: [0.3, 0.95, 0.3] });
        this.show(this.kid);
        this.kid.pose({ x: 1.02, z: 0.95, rotY: 0.2, expr: "senyum", headPitch: -0.3, mouth: 0, blink: blinkAt(frame, 23),
          armR: [-1.7, 0.5, 0.2], armL: [0.1, 0.25, 0.4] });
        this.stream.visible = true;
        this.stream.position.set(-1.85, 0.28, -1.35); this.stream.rotation.x = 0.42; this.stream.scale.set(0.4, 1, 0.75);
        dist = 4.1; camY = 1.95; break;
      }
      case 33: { // penutup: tanam bibit lagi bersama anak, senyum ke kamera
        this.kneel(H, -0.55, 0.75, 0.75, "senyum",
          [-0.16, 0.42, 0.48], [0.24, 0.55 + Math.sin(u * 11) * 0.06, 0.52],
          0.42, -0.30, mouth, mouthW);
        this.kneel(this.kid, 0.65, 0.95, -0.7, "senyum",
          [-0.16, 0.42, 0.48], [0.24, 0.52, 0.52], 0.42, -0.30, 0, 0.5, blinkAt(frame, 23));
        this.seedA.visible = true; this.seedA.position.set(0.12, 0.02, 1.12); this.seedA.scale.setScalar(1.2); this.seedA.rotation.z = 0;
        this.growPinang.visible = true; this.growPinang.position.set(1.35, 0, -0.9); this.growPinang.scale.setScalar(0.95);
        this.bucket.visible = true; this.bucket.position.set(-1.25, 0, 1.2);
        dist = 3.85; lookY = 0.85; break;
      }
      default: { this.show(H); H.pose({ x: 0, z: 0.6, expr: "netral", mouth, mouthW, blink }); }
    }
    return { side, dist, camY, lookX, lookY, lookZ, drift: Math.sin(frame * 0.006) * 0.10 };
  }
}
