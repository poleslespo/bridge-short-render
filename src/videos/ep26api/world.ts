// Dunia Ep.26 sampel: interior kamar warga (shot 1-2, cahaya golden/api) +
// eksterior rumah warga berwarna (shot 3, siang). Material two-tone (shade.ts),
// tekstur cat Canvas2D (paint.ts), ink/DOF/bloom dari post chain Bridge.tsx.
// Matahari camera-relative dibekukan per shot (lights.ts), sama seperti bridge.
import * as THREE from "three";
import { Batch, boxGeo, quad, V, lam, Kit } from "./build";
import { ctex, rep, grassHD, roofHD, planksHD } from "./paint";
import { LIGHTS, LOOK } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { FPS, SHOTS, camAt, V3, clamp01, FIRE_LIGHT, EMBER_SRC } from "./story";

export type { Kit };
export const loadKit = async (): Promise<Kit> => ({}); // semua set prosedural, tanpa GLB

const M = (key: string, color: string) => lam(key, () => ({ color }));
const MT = (key: string, tex: THREE.Texture) => lam(key, () => ({ map: tex }));

const tileTex = () => rep(ctex("ep26tile", 512, 512, (g, r) => {
  g.fillStyle = "#e8dcc4"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    g.fillStyle = (x + y) % 2 ? "#dcc9a4" : "#efe3c8";
    g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
    g.fillStyle = "rgba(160,130,90,0.18)";
    for (let i = 0; i < 14; i++) g.fillRect(x * 128 + r() * 120, y * 128 + r() * 120, 5, 3);
  }
  g.strokeStyle = "#b39a72"; g.lineWidth = 5;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke(); }
}), 3, 3);
const wallTex = () => rep(ctex("ep26wall", 512, 512, (g, r) => {
  g.fillStyle = "#f2e3c2"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(190,160,110,${0.05 + r() * 0.08})`; g.fillRect(r() * 512, r() * 512, 8, 5); }
  g.fillStyle = "rgba(255,255,255,0.10)";
  for (let i = 0; i < 40; i++) g.fillRect(r() * 512, r() * 512, 26, 9);
}), 2, 1);
const blanketTex = () => ctex("ep26blanket", 512, 512, (g) => {
  const cols = ["#c2453a", "#e8a13a", "#f2e3c2", "#2f7a72", "#c2453a", "#e8a13a"];
  cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, (i * 512) / 6, 512, 512 / 6); });
  g.fillStyle = "rgba(40,20,20,0.55)"; // bekas hangus di satu sisi
  g.beginPath(); g.ellipse(120, 150, 150, 110, 0.4, 0, Math.PI * 2); g.fill();
});
const sofaTex = () => rep(ctex("ep26sofa", 512, 512, (g, r) => {
  g.fillStyle = "#3a6ea8"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(20,40,80,${0.06 + r() * 0.1})`; g.fillRect(r() * 512, r() * 512, 6, 3); }
  g.fillStyle = "rgba(255,255,255,0.10)";
  for (let i = 0; i < 300; i++) g.fillRect(r() * 512, r() * 512, 5, 2);
}), 2, 1);
const curtainTex = () => ctex("ep26curtain", 256, 512, (g) => {
  for (let x = 0; x < 8; x++) { g.fillStyle = x % 2 ? "#b5653f" : "#d98a52"; g.fillRect(x * 32, 0, 32, 512); }
  g.fillStyle = "rgba(30,18,14,0.8)"; // ujung bawah hangus
  g.beginPath(); g.moveTo(0, 512);
  for (let x = 0; x <= 256; x += 32) g.lineTo(x, 400 + ((x / 32) % 2) * 46);
  g.lineTo(256, 512); g.closePath(); g.fill();
});
const rugTex = () => ctex("ep26rug", 512, 384, (g) => {
  g.fillStyle = "#8c3b4a"; g.fillRect(0, 0, 512, 384);
  g.strokeStyle = "#e8c45a"; g.lineWidth = 10; g.strokeRect(24, 24, 464, 336);
  g.strokeStyle = "#f2e3c2"; g.lineWidth = 4; g.strokeRect(52, 52, 408, 280);
  g.fillStyle = "#e8a13a";
  for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) { g.save(); g.translate(96 + x * 80, 96 + y * 96); g.rotate(Math.PI / 4); g.fillRect(-17, -17, 34, 34); g.restore(); }
});
const facadeTex = () => rep(ctex("ep26facade", 512, 512, (g, r) => {
  g.fillStyle = "#f5e6c4"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 800; i++) { g.fillStyle = `rgba(200,170,120,${0.05 + r() * 0.07})`; g.fillRect(r() * 512, r() * 512, 9, 5); }
}), 2, 1);

/** cakram hangus TAK BERATURAN (pengganti lingkaran cokelat sampel): tepi bergerigi acak deterministik */
const jaggedDisc = (r: number, seed: number) => {
  const pts: [number, number][] = [];
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const w = 0.55 + 0.6 * Math.abs(Math.sin(seed * 12.9 + i * 2.39)) * (0.6 + 0.4 * Math.sin(i * 5.1 + seed));
    pts.push([Math.cos(a) * r * w, Math.sin(a) * r * 0.72 * w]);
  }
  const pos: number[] = [], uv: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], c = pts[(i + 1) % n];
    pos.push(0, 0, 0, a[0], 0, a[1], c[0], 0, c[1]);
    uv.push(0.5, 0.5, 0.5 + a[0], 0.5 + a[1], 0.5 + c[0], 0.5 + c[1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
};
const tikarTex = () => rep(ctex("ep26tikar", 256, 256, (g) => {
  for (let y = 0; y < 16; y++) { g.fillStyle = y % 2 ? "#c9a45c" : "#b8934a"; g.fillRect(0, y * 16, 256, 16); }
  g.fillStyle = "rgba(90,60,20,0.25)";
  for (let x = 0; x < 256; x += 16) g.fillRect(x, 0, 2, 256);
  g.fillStyle = "#8c3b4a"; g.fillRect(0, 0, 256, 14); g.fillRect(0, 242, 256, 14);
}), 2, 2);
const clockTex2 = () => ctex("ep26clock", 256, 256, (g) => {
  g.fillStyle = "#f7f1e1"; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill();
  g.strokeStyle = "#37404d"; g.lineWidth = 10; g.stroke();
  g.lineCap = "round";
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; g.lineWidth = 7; g.beginPath(); g.moveTo(128 + 92 * Math.cos(a), 128 + 92 * Math.sin(a)); g.lineTo(128 + 106 * Math.cos(a), 128 + 106 * Math.sin(a)); g.stroke(); }
  g.lineWidth = 13; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 52, 128 - 30); g.stroke(); // ~10 malam
  g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 - 14, 128 - 82); g.stroke();
});
const box = (b: Batch, mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) =>
  b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile), mat);

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private fireLight: THREE.PointLight;
  private fireLight2: THREE.PointLight;
  private skyMat: THREE.ShaderMaterial;
  private sky: THREE.Mesh;
  private fog = new THREE.Fog("#b8d0ec", 25, 300);
  private interior = new THREE.Group();
  private exterior = new THREE.Group();
  private under = new THREE.Group();
  private lab = new THREE.Group();
  private embers: THREE.Points;
  private emberBase: Float32Array;
  private sunCache = new Map<number, THREE.Vector3>();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit) {
    const R = this.root;
    // langit gradasi (shader bridge, 5 stop)
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 0.55);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.fireLight = new THREE.PointLight("#ff8a3a", 0, 9, 1.8);
    this.fireLight2 = new THREE.PointLight("#ff7a2a", 0, 8, 1.8);
    R.add(this.hemi, this.sun, this.sun.target, this.fireLight, this.fireLight2);
    // bara beterbangan
    const N = 90;
    this.emberBase = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { this.emberBase[i * 3] = (Math.sin(i * 127.1) * 43758.5 % 1); this.emberBase[i * 3 + 1] = (i % 17) / 17; this.emberBase[i * 3 + 2] = (Math.sin(i * 311.7) * 12543.2 % 1); }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.embers = new THREE.Points(eg, new THREE.PointsMaterial({ color: "#ffb84d", size: 0.028, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.embers.frustumCulled = false;
    R.add(this.embers);
    this.buildInterior();
    this.buildExterior();
    this.buildUnder();
    this.buildLab();
    R.add(this.interior, this.exterior, this.under, this.lab);
  }

  private buildInterior() {
    const b = new Batch();
    const floor = MT("ep26floor", tileTex());
    const wall = MT("ep26wallM", wallTex());
    const teal = M("ep26teal", "#2f7a72"), wood = MT("ep26wood", planksHD());
    const darkWood = M("ep26darkwood", "#6e4a2f");
    // lantai + dinding belakang + dinding samping (kamera di z+, dinding depan tidak ada: set terbuka)
    b.add(quad(V(-3.6, 0, 3.2), V(3.6, 0, 3.2), V(3.6, 0, -2.6), V(-3.6, 0, -2.6), 3, 2.4), floor);
    box(b, wall, -3.6, 0, -2.75, 3.6, 4.4, -2.6);
    box(b, teal, -3.6, 0, -2.62, 3.6, 0.95, -2.58); // wainscot teal
    box(b, wall, -3.75, 0, -2.6, -3.6, 4.4, 3.2);
    box(b, wall, 3.6, 0, -2.6, 3.75, 4.4, 3.2);
    box(b, M("ep26ceil", "#e8dcc0"), -3.6, 4.35, -2.6, 3.6, 4.5, 3.2);
    // jendela belakang tengah-kiri + gorden (gorden kanan hangus)
    const frame = M("ep26frame", "#7a4b2a");
    box(b, frame, -0.15, 1.35, -2.62, 1.25, 2.75, -2.55);
    box(b, M("ep26glass", "#33507a"), -0.05, 1.45, -2.6, 1.15, 2.65, -2.53);
    box(b, frame, 0.5, 1.45, -2.58, 0.6, 2.65, -2.54);
    const curt = MT("ep26curt", curtainTex());
    box(b, curt, -0.28, 1.3, -2.5, 0.18, 2.85, -2.42);
    box(b, curt, 0.92, 1.3, -2.5, 1.38, 2.85, -2.42);
    box(b, darkWood, -0.4, 2.82, -2.52, 1.5, 2.9, -2.44); // rel gorden
    // kasur kiri: rangka kayu, kasur, selimut belang hangus, bantal
    box(b, darkWood, -2.9, 0.12, -1.75, -0.55, 0.34, -0.25);
    box(b, darkWood, -2.9, 0.12, -1.85, -2.72, 1.15, -0.15); // kepala ranjang
    box(b, M("ep26mattress", "#f2ead8"), -2.82, 0.34, -1.68, -0.62, 0.58, -0.32);
    box(b, MT("ep26blanketM", blanketTex()), -2.5, 0.58, -1.72, -0.58, 0.68, -0.28);
    box(b, M("ep26pillow", "#f7f2e4"), -2.78, 0.58, -1.55, -2.3, 0.76, -0.5);
    // sofa kanan: dudukan, sandaran, lengan, bantal
    const sofa = MT("ep26sofaM", sofaTex());
    box(b, sofa, 0.95, 0.18, -1.7, 2.85, 0.55, -0.75);
    box(b, sofa, 0.95, 0.55, -1.78, 2.85, 1.25, -1.45);
    box(b, sofa, 0.82, 0.18, -1.75, 1.08, 0.92, -0.7);
    box(b, sofa, 2.72, 0.18, -1.75, 2.98, 0.92, -0.7);
    box(b, M("ep26cushion", "#e8a13a"), 1.25, 0.55, -1.5, 1.75, 0.95, -1.28);
    box(b, M("ep26cushion2", "#c2453a"), 2.0, 0.55, -1.5, 2.5, 0.95, -1.28);
    box(b, M("ep26char", "#2e2622"), 1.35, 0.56, -1.35, 2.45, 0.62, -0.85); // bekas hangus dudukan
    // karpet tengah, meja kecil + gelas, lemari kanan, foto dinding, lampu gantung
    b.add(quad(V(-1.5, 0.015, 1.5), V(1.5, 0.015, 1.5), V(1.5, 0.015, -0.4), V(-1.5, 0.015, -0.4)), MT("ep26rugM", rugTex()));
    box(b, wood, -0.35, 0.42, -2.35, 0.35, 0.5, -1.9);
    for (const [x, z] of [[-0.3, -2.3], [0.3, -2.3], [-0.3, -1.95], [0.3, -1.95]] as const) box(b, darkWood, x - 0.03, 0, z - 0.03, x + 0.03, 0.42, z + 0.03);
    box(b, M("ep26wardrobe", "#8a5a34"), 2.95, 0, -2.55, 3.55, 2.3, -1.6);
    box(b, frame, -2.6, 1.9, -2.6, -1.7, 2.6, -2.53);
    box(b, M("ep26photo", "#a8c8e0"), -2.52, 1.98, -2.58, -1.78, 2.52, -2.51);
    box(b, M("ep26lampcord", "#37404d"), 1.87, 2.85, -1.2, 1.93, 4.35, -1.14);
    const shade = new THREE.ConeGeometry(0.34, 0.3, 20, 1, true);
    b.add(shade, M("ep26lampshade", "#e8a13a"), new THREE.Matrix4().makeTranslation(1.9, 2.72, -1.17));
    // tikar lantai kanan-depan + tikar gulung, kursi + tumpukan kain kiri-depan
    box(b, MT("ep26tikarM", tikarTex()), 1.15, 0.015, 0.55, 2.65, 0.055, 1.65);
    const roll = new THREE.CylinderGeometry(0.11, 0.11, 1.15, 14);
    roll.rotateZ(Math.PI / 2);
    b.add(roll, MT("ep26tikarM2", tikarTex()), new THREE.Matrix4().makeTranslation(2.95, 0.12, 0.75));
    box(b, darkWood, -2.75, 0.42, 0.72, -2.12, 0.5, 1.32);
    box(b, darkWood, -2.75, 0.5, 1.22, -2.12, 1.18, 1.32);
    for (const [x, z] of [[-2.7, 0.78], [-2.18, 0.78], [-2.7, 1.24], [-2.18, 1.24]] as const) box(b, darkWood, x - 0.03, 0, z - 0.03, x + 0.03, 0.44, z + 0.03);
    box(b, M("ep26kain1", "#c25a7a"), -2.68, 0.5, 0.8, -2.2, 0.64, 1.22);
    box(b, M("ep26kain2", "#5a8fc2"), -2.62, 0.64, 0.86, -2.26, 0.76, 1.18);
    box(b, M("ep26kain3", "#e8c45a"), -2.58, 0.76, 0.9, -2.3, 0.86, 1.14);
    // jam dinding + bekas hangus tak beraturan di lantai/dinding bawah
    const clock = new THREE.CircleGeometry(0.3, 28);
    b.add(clock, MT("ep26clockM", clockTex2()), new THREE.Matrix4().makeTranslation(2.35, 3.05, -2.56));
    const charM = M("ep26charIrr", "#2b211b"), ashM = M("ep26ashIrr", "#5c5044");
    b.add(jaggedDisc(0.62, 3), charM, new THREE.Matrix4().makeTranslation(-1.35, 0.02, 0.12));
    b.add(jaggedDisc(0.34, 7), ashM, new THREE.Matrix4().makeTranslation(-1.2, 0.03, 0.2));
    b.add(jaggedDisc(0.5, 11), charM, new THREE.Matrix4().makeTranslation(1.85, 0.02, -0.15));
    b.add(jaggedDisc(0.4, 17), charM, new THREE.Matrix4().makeTranslation(0.25, 0.02, -1.75));
    b.add(jaggedDisc(0.3, 23), ashM, new THREE.Matrix4().makeTranslation(-2.45, 0.02, -0.05));
    b.build(this.interior);
  }

  private buildExterior() {
    const b = new Batch();
    const grass = lam("ep26grass", () => ({ map: rep(grassHD(), 14, 14), color: "#96a68a" }));
    b.add(quad(V(-40, -0.02, 34), V(40, -0.02, 34), V(40, -0.02, -26), V(-40, -0.02, -26), 14, 10), grass);
    const facade = MT("ep26facadeM", facadeTex());
    const teal = M("ep26teal2", "#2f7a72"), cream = M("ep26cream", "#f5e6c4");
    const roofM = MT("ep26roof", roofHD("#9c5238"));
    const frame = M("ep26frame2", "#7a4b2a");
    // rumah utama: badan, atap pelana terakota, teras, pintu teal, jendela
    box(b, facade, -3.4, 0, -3.2, 3.4, 3.1, 0.4);
    box(b, teal, -3.4, 0, 0.4, 3.4, 0.55, 0.48); // plinth teal
    const roofGeo = new THREE.CylinderGeometry(0.01, 1, 1, 4, 1);
    // atap: dua bidang miring dari quad
    b.add(quad(V(-3.9, 3.1, 0.9), V(3.9, 3.1, 0.9), V(3.9, 4.7, -1.4), V(-3.9, 4.7, -1.4), 6, 2), roofM);
    b.add(quad(V(3.9, 3.1, -3.7), V(-3.9, 3.1, -3.7), V(-3.9, 4.7, -1.4), V(3.9, 4.7, -1.4), 6, 2), roofM);
    b.add(quad(V(-3.4, 3.1, 0.4), V(-3.4, 3.1, -3.2), V(-3.4, 4.55, -1.4), V(-3.4, 4.55, -1.4)), cream);
    b.add(quad(V(3.4, 3.1, -3.2), V(3.4, 3.1, 0.4), V(3.4, 4.55, -1.4), V(3.4, 4.55, -1.4)), cream);
    void roofGeo;
    box(b, M("ep26porch", "#dcc9a4"), -3.2, 0, 0.4, 0.6, 0.28, 1.7); // lantai teras
    for (const x of [-3.0, -0.2]) box(b, frame, x, 0.28, 1.5, x + 0.16, 2.6, 1.66);
    box(b, roofM, -3.4, 2.6, 0.3, 0.8, 2.78, 1.95); // atap teras
    box(b, teal, -1.95, 0.28, 0.4, -1.15, 2.35, 0.52); // pintu
    box(b, M("ep26glass2", "#7fb8d8"), 1.1, 1.25, 0.4, 2.5, 2.45, 0.5);
    box(b, frame, 1.02, 1.17, 0.42, 2.58, 2.53, 0.47);
    box(b, M("ep26glass3", "#7fb8d8"), -3.0, 1.35, 0.4, -2.35, 2.3, 0.5);
    // jalan setapak, bekas bakaran di halaman, pagar, pohon, rumah tetangga
    b.add(quad(V(-1.9, 0.01, 9), V(-0.9, 0.01, 9), V(-1.15, 0.01, 1.7), V(-1.95, 0.01, 1.7)), M("ep26path", "#d8c8a8"));
    // bekas bakaran halaman: hangus tak beraturan bergerigi, bukan lingkaran
    b.add(jaggedDisc(0.42, 5), M("ep26char2", "#33261e"), new THREE.Matrix4().makeTranslation(0.42, 0.02, 3.1));
    b.add(jaggedDisc(0.22, 9), M("ep26ash", "#6e6252"), new THREE.Matrix4().makeTranslation(0.36, 0.03, 3.02));
    b.add(jaggedDisc(0.18, 13), M("ep26char3", "#2b211b"), new THREE.Matrix4().makeTranslation(0.78, 0.025, 3.32));
    // retakan tanah halaman (zigzag gelap) — target meter/georadar
    const crackM = M("ep26crack", "#3a2c20");
    const crackPts: [number, number][] = [[-0.7, 3.55], [-0.15, 3.3], [0.42, 3.42], [0.95, 3.12], [1.55, 3.3], [2.1, 3.05]];
    for (let i = 0; i < crackPts.length - 1; i++) {
      const [x0, z0] = crackPts[i], [x1, z1] = crackPts[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0);
      const seg = new THREE.BoxGeometry(len + 0.06, 0.025, 0.09);
      b.add(seg, crackM, new THREE.Matrix4().makeRotationY(-ang).setPosition((x0 + x1) / 2, 0.018, (z0 + z1) / 2));
    }
    // meja periksa teras + nampan residu (target kaca pembesar beat 25)
    box(b, frame, 0.32, 1.08, 1.98, 1.12, 1.16, 2.55);
    for (const [x, z] of [[0.4, 2.06], [1.04, 2.06], [0.4, 2.47], [1.04, 2.47]] as const) box(b, frame, x - 0.035, 0, z - 0.035, x + 0.035, 1.1, z + 0.035);
    box(b, M("ep26tray", "#c9ccd2"), 0.45, 1.16, 2.08, 0.98, 1.2, 2.45);
    b.add(jaggedDisc(0.2, 29), M("ep26residue", "#2b211b"), new THREE.Matrix4().makeTranslation(0.72, 1.21, 2.27));
    for (let x = -6; x <= 6; x += 0.85) if (Math.abs(x + 1.5) > 0.8) box(b, M("ep26fence", "#f2ead8"), x, 0, 5.6, x + 0.12, 0.85, 5.72);
    box(b, M("ep26fence2", "#e8dcc0"), -6.2, 0.55, 5.62, 6.2, 0.68, 5.7);
    const trunk = M("ep26trunk", "#7a4b2a"), leaf = M("ep26leaf", "#6b8f5f"), leaf2 = M("ep26leaf2", "#7d9f6e");
    for (const [x, z, s] of [[-5.2, 1.5, 1.2], [6.4, 0.5, 1.4], [-7.5, -2, 1.6], [8, -3, 1.8], [4.8, 4.8, 0.7]] as const) {
      box(b, trunk, x - 0.13 * s, 0, z - 0.13 * s, x + 0.13 * s, 1.7 * s, z + 0.13 * s);
      const c1 = new THREE.SphereGeometry(1.15 * s, 14, 10);
      b.add(c1, leaf, new THREE.Matrix4().makeTranslation(x, 2.5 * s, z));
      const c2 = new THREE.SphereGeometry(0.8 * s, 12, 9);
      b.add(c2, leaf2, new THREE.Matrix4().makeTranslation(x + 0.7 * s, 2.0 * s, z + 0.3));
    }
    for (const [x, z, col] of [[-8.6, -3.2, "#d9a441"], [8.6, -3.6, "#c25a7a"]] as const) {
      box(b, M("ep26nb" + col, col), x - 2.6, 0, z - 2, x + 2.6, 2.7, z + 1.4);
      b.add(quad(V(x - 3, 2.7, z + 1.8), V(x + 3, 2.7, z + 1.8), V(x + 3, 4.0, z - 0.3), V(x - 3, 4.0, z - 0.3), 4, 1.6), roofM);
    }
    // kampung utk aerial: barisan rumah tetangga + jalan kampung
    const kampung: [number, number, string][] = [
      [-17, 1.5, "#d9a441"], [17, 0.5, "#7fae8c"], [-13, -11, "#c25a7a"], [0, -12.5, "#d8c8a8"],
      [13, -11, "#8fb8d8"], [-24, -6, "#e0b48c"], [24, -7, "#b8a8d8"], [-20, 9, "#a8c8a0"], [20, 9.5, "#e8d0a0"],
    ];
    for (const [x, z, col] of kampung) {
      box(b, M("ep26kg" + col, col), x - 2.7, 0, z - 2.1, x + 2.7, 2.8, z + 1.5);
      b.add(quad(V(x - 3.1, 2.8, z + 1.9), V(x + 3.1, 2.8, z + 1.9), V(x + 3.1, 4.15, z - 0.3), V(x - 3.1, 4.15, z - 0.3), 4, 1.6), roofM);
      b.add(quad(V(x + 3.1, 2.8, z - 2.5), V(x - 3.1, 2.8, z - 2.5), V(x - 3.1, 4.15, z - 0.3), V(x + 3.1, 4.15, z - 0.3), 4, 1.6), roofM);
      box(b, M("ep26kgwin", "#7fb8d8"), x - 1.6, 1.25, z + 1.5, x - 0.5, 2.25, z + 1.58);
      box(b, teal, x + 0.7, 0, z + 1.5, x + 1.5, 2.1, z + 1.58);
    }
    b.add(quad(V(-34, 0.005, 10.6), V(34, 0.005, 10.6), V(34, 0.005, 7.6), V(-34, 0.005, 7.6), 16, 1), M("ep26road", "#6e6a66"));
    for (let x = -30; x <= 30; x += 4) box(b, M("ep26dash", "#f2ead8"), x, 0.012, 9.02, x + 1.8, 0.02, 9.18);
    b.build(this.exterior);
    // awan kartun
    const cloudM = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.92, fog: false });
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      for (const [dx, dy, r] of [[0, 0, 2.2], [2.0, -0.3, 1.6], [-2.0, -0.4, 1.5]] as const) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), cloudM);
        m.position.set(dx, dy, 0); m.scale.y = 0.55; g.add(m);
      }
      g.position.set(-26 + i * 13, 15 + (i % 3) * 3, -38 - (i % 2) * 10);
      g.layers.set(NOINK);
      g.traverse((o) => o.layers.set(NOINK));
      this.exterior.add(g);
    }
  }

  /** penampang bawah tanah: lapisan tanah, rumah di permukaan, retakan belasan meter */
  private buildUnder() {
    const b = new Batch();
    const strata: [number, number, string][] = [
      [1.15, 2.4, "#6e4a2f"], [0.1, 1.15, "#a8763e"], [-1.15, 0.1, "#8a5f3a"], [-2.5, -1.15, "#6e6252"], [-3.6, -2.5, "#57504a"],
    ];
    for (const [y0, y1, col] of strata) box(b, M("ep26soil" + col, col), -8.5, y0, -0.7, 8.5, y1, 0);
    // bintik batu di lapisan
    const stone = M("ep26stone", "#9a8d7a");
    for (let i = 0; i < 26; i++) {
      const x = -7.8 + ((i * 3.71) % 15.6), y = 1.9 - ((i * 1.37) % 5.1), r = 0.09 + (i % 4) * 0.035;
      const g = new THREE.SphereGeometry(r, 10, 8);
      b.add(g, stone, new THREE.Matrix4().compose(V(x, y, 0.02), new THREE.Quaternion(), V(1.25, 0.8, 0.45)));
    }
    // permukaan: rumput desaturasi + rumah utama + rumah tetangga
    box(b, M("ep26surf", "#7d9470"), -8.5, 2.4, -0.7, 8.5, 2.56, 0.35);
    const facade = MT("ep26facadeU", facadeTex()), roofM = MT("ep26roofU", roofHD("#9c5238"));
    const frame = M("ep26frameU", "#7a4b2a"), teal = M("ep26tealU", "#2f7a72");
    box(b, facade, -3.4, 2.56, -0.55, 1.1, 5.15, 0.1);
    b.add(quad(V(-3.85, 5.15, 0.45), V(1.55, 5.15, 0.45), V(1.55, 6.35, -0.35), V(-3.85, 6.35, -0.35), 5, 1.6), roofM);
    box(b, teal, -2.5, 2.56, 0.1, -1.75, 4.35, 0.2);
    box(b, M("ep26glassU", "#f5b81f"), -0.7, 3.55, 0.1, 0.45, 4.65, 0.2); // jendela menyala api
    box(b, frame, -0.78, 3.47, 0.08, 0.53, 4.73, 0.14);
    box(b, M("ep26glassU2", "#7fb8d8"), -3.1, 3.6, 0.1, -2.85, 4.5, 0.18);
    // lantai rumah (garis tebal di permukaan tanah)
    box(b, M("ep26slab", "#c9bda6"), -3.5, 2.34, -0.2, 1.2, 2.5, 0.3);
    box(b, M("ep26nbU", "#d9a441"), 3.7, 2.56, -0.55, 7.0, 4.85, 0.1);
    b.add(quad(V(3.35, 4.85, 0.4), V(7.35, 4.85, 0.4), V(7.35, 5.9, -0.35), V(3.35, 5.9, -0.35), 4, 1.4), roofM);
    box(b, M("ep26glassU3", "#7fb8d8"), 4.5, 3.5, 0.1, 5.5, 4.4, 0.18);
    box(b, teal, 5.9, 2.56, 0.1, 6.6, 4.2, 0.18);
    // pohon permukaan
    const trunk = M("ep26trunkU", "#7a4b2a"), leaf = M("ep26leafU", "#5d8a52");
    for (const [x, sc] of [[-5.6, 1], [2.5, 0.8], [7.9, 1.1]] as const) {
      box(b, trunk, x - 0.11 * sc, 2.56, -0.15, x + 0.11 * sc, 4.0 * sc + 0.6, 0.05);
      const c = new THREE.SphereGeometry(0.95 * sc, 14, 10);
      b.add(c, leaf, new THREE.Matrix4().makeTranslation(x, 4.55 * sc + 0.55, -0.05));
    }
    // RETAKAN: garis zigzag tebal gelap dari bawah rumah turun miring belasan meter
    const crackM = M("ep26crackU", "#241a12");
    const pts: [number, number][] = [[-0.75, 2.42], [-0.25, 1.55], [0.45, 1.05], [0.7, 0.25], [1.45, -0.35], [1.9, -1.25], [2.75, -1.8], [3.35, -2.65]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
      const seg = new THREE.BoxGeometry(len + 0.1, 0.17, 0.12);
      b.add(seg, crackM, new THREE.Matrix4().makeRotationZ(ang).setPosition((x0 + x1) / 2, (y0 + y1) / 2, 0.06));
      const seg2 = new THREE.BoxGeometry(len * 0.55, 0.07, 0.13);
      b.add(seg2, M("ep26crackU2", "#4a3421"), new THREE.Matrix4().makeRotationZ(ang + 0.5).setPosition((x0 + x1) / 2 + 0.22, (y0 + y1) / 2 - 0.12, 0.06));
    }
    // kantong kosong di ujung retakan (tidak berisi gas)
    const pocket = new THREE.SphereGeometry(0.62, 18, 12);
    b.add(pocket, M("ep26pocket", "#3d332a"), new THREE.Matrix4().compose(V(3.7, -2.85, 0.02), new THREE.Quaternion(), V(1.35, 0.85, 0.4)));
    b.build(this.under);
  }

  /** laboratorium: meja bench, mesin FTIR berlaya, rak botol, nampan residu + strip PVC */
  private buildLab() {
    const b = new Batch();
    const floor = MT("ep26labfloor", tileTex());
    b.add(quad(V(-3.8, 0, 3.4), V(3.8, 0, 3.4), V(3.8, 0, -2.7), V(-3.8, 0, -2.7), 3, 2.4), floor);
    box(b, M("ep26labwall", "#dce8dd"), -3.8, 0, -2.85, 3.8, 4.5, -2.7);
    box(b, M("ep26labwall2", "#cfe0e8"), -3.95, 0, -2.7, -3.8, 4.5, 3.4);
    box(b, M("ep26labwall3", "#cfe0e8"), 3.8, 0, -2.7, 3.95, 4.5, 3.4);
    box(b, M("ep26labceil", "#eef2ee"), -3.8, 4.42, -2.7, 3.8, 4.56, 3.4);
    // jendela kiri + poster grafik
    box(b, M("ep26labglass", "#a8d4ec"), -3.05, 2.0, -2.72, -1.75, 3.6, -2.66);
    box(b, M("ep26labframe", "#5a6a72"), -3.13, 1.92, -2.74, -1.67, 3.68, -2.7);
    box(b, M("ep26labglass2", "#a8d4ec"), -2.98, 2.08, -2.7, -1.82, 3.52, -2.64);
    box(b, M("ep26poster", "#f7f2e4"), 2.15, 2.35, -2.72, 3.35, 3.75, -2.66);
    box(b, M("ep26posterbar", "#3f6fb5"), 2.3, 3.42, -2.68, 3.2, 3.6, -2.64);
    for (let i = 0; i < 5; i++) box(b, M("ep26posterline", "#9aa4ae"), 2.3, 3.15 - i * 0.17, -2.68, 3.2 - (i % 2) * 0.35, 3.2 - i * 0.17, -2.64);
    // rak botol reagen
    for (const y of [2.5, 3.15]) {
      box(b, M("ep26shelf", "#8a9aa2"), -1.35, y, -2.68, 1.55, y + 0.07, -2.32);
      const cols = ["#7fc4e8", "#f2b81f", "#c25a7a", "#3fae6a", "#e8e2d2", "#7b5ac9"];
      for (let i = 0; i < 7; i++) {
        const x = -1.15 + i * 0.4, h = 0.34 + (i % 3) * 0.09;
        const bot = new THREE.CylinderGeometry(0.085, 0.095, h, 12);
        b.add(bot, M("ep26bot" + cols[(i + (y > 3 ? 2 : 0)) % 6], cols[(i + (y > 3 ? 2 : 0)) % 6]),
          new THREE.Matrix4().makeTranslation(x, y + 0.07 + h / 2, -2.5));
        box(b, M("ep26botcap", "#37404d"), x - 0.045, y + 0.07 + h, -2.545, x + 0.045, y + 0.15 + h, -2.455);
      }
    }
    // bench + kabinet
    box(b, M("ep26bench", "#e8e2d2"), -2.9, 0.94, -1.78, 2.9, 1.04, -0.72);
    box(b, M("ep26cab", "#5a7a8c"), -2.85, 0.06, -1.72, 2.85, 0.94, -0.8);
    for (let i = 0; i < 4; i++) {
      box(b, M("ep26cabdoor", "#6b8c9e"), -2.7 + i * 1.42, 0.18, -0.82, -1.5 + i * 1.42, 0.82, -0.78);
      box(b, M("ep26handle", "#37404d"), -2.2 + i * 1.42, 0.72, -0.8, -1.95 + i * 1.42, 0.78, -0.75);
    }
    // MESIN FTIR: badan, layar gelap (grafik digambar cast.ts tepat di layar), slot sampel
    box(b, M("ep26ftir", "#eef0ea"), 0.42, 1.04, -1.72, 1.82, 1.98, -0.92);
    box(b, M("ep26ftirtop", "#d8dee2"), 0.42, 1.98, -1.72, 1.82, 2.08, -0.92);
    box(b, M("ep26ftirscreen", "#1c2b3a"), 0.98, 1.42, -0.94, 1.68, 1.9, -0.9);
    box(b, M("ep26ftirslot", "#2b2b33"), 0.52, 1.16, -0.94, 0.92, 1.4, -0.9);
    box(b, M("ep26ftirstrip", "#3f6fb5"), 0.42, 1.04, -0.94, 1.82, 1.13, -0.9);
    for (let i = 0; i < 3; i++) {
      const btn = new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12);
      btn.rotateX(Math.PI / 2);
      b.add(btn, M("ep26ftirbtn" + i, ["#e2453c", "#3fae6a", "#f2b81f"][i]), new THREE.Matrix4().makeTranslation(1.08 + i * 0.22, 1.24, -0.9));
    }
    // nampan residu + strip PVC di bench kiri
    box(b, M("ep26labtray", "#c9ccd2"), -1.25, 1.04, -1.5, -0.4, 1.09, -0.95);
    b.add(jaggedDisc(0.24, 31), M("ep26labres", "#2b211b"), new THREE.Matrix4().makeTranslation(-0.82, 1.1, -1.22));
    box(b, M("ep26pvc", "#f2f2ee"), -0.32, 1.05, -1.42, 0.28, 1.1, -1.28);
    box(b, M("ep26pvc2", "#d8d8d2"), -0.28, 1.1, -1.24, 0.24, 1.14, -1.12);
    // mikroskop kecil + stool + lampu gantung
    box(b, M("ep26micro", "#37404d"), -2.25, 1.04, -1.45, -1.85, 1.14, -1.1);
    const tube = new THREE.CylinderGeometry(0.05, 0.06, 0.55, 12);
    b.add(tube, M("ep26micro2", "#5a6a72"), new THREE.Matrix4().makeRotationZ(0.5).setPosition(-2.0, 1.42, -1.28));
    const stool = new THREE.CylinderGeometry(0.3, 0.3, 0.09, 18);
    b.add(stool, M("ep26stool", "#c2453a"), new THREE.Matrix4().makeTranslation(2.35, 0.68, 0.15));
    box(b, M("ep26stoolleg", "#37404d"), 2.3, 0, 0.1, 2.4, 0.66, 0.2);
    box(b, M("ep26labcord", "#37404d"), -0.03, 3.55, -1.23, 0.03, 4.42, -1.17);
    const shade = new THREE.ConeGeometry(0.42, 0.36, 20, 1, true);
    b.add(shade, M("ep26labshade", "#3f6fb5"), new THREE.Matrix4().makeTranslation(0, 3.42, -1.2));
    b.build(this.lab);
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  /** arah matahari camera-relative, dibekukan per shot (az/el dari lights.ts) */
  private shotSun(id: number, camPos: THREE.Vector3, look: THREE.Vector3) {
    const hit = this.sunCache.get(id);
    if (hit) return hit;
    const L = LIGHTS[SHOTS[id - 1].light];
    const fwd = look.clone().sub(camPos).setY(0).normalize();
    const az = (L.az * Math.PI) / 180, el = (L.el * Math.PI) / 180;
    const horiz = fwd.clone().applyAxisAngle(V(0, 1, 0), az);
    const dir = horiz.multiplyScalar(Math.cos(el)).add(V(0, Math.sin(el), 0)).normalize();
    this.sunCache.set(id, dir);
    return dir;
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 900; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // rig cahaya two-tone (persis bridge world.update)
    const sunDir = this.shotSun(id, cam.position, focus);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 60);
    this.sun.position.copy(focus).addScaledVector(sunDir, 120); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 300; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term;
    TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    const setName = s.set;
    scene.fog = setName === "ext" || setName === "under" ? this.fog : null;
    scene.background = null;
    this.interior.visible = setName === "int";
    this.exterior.visible = setName === "ext";
    this.under.visible = setName === "under";
    this.lab.visible = setName === "lab";
    this.sky.visible = setName === "ext" || setName === "under";
    // cahaya api berdenyut mengikuti konfigurasi beat (story.ts FIRE_LIGHT)
    const flick = 0.82 + 0.18 * Math.sin(t * 11) * Math.sin(t * 5.3 + 1);
    const fl = FIRE_LIGHT[id];
    if (fl) {
      this.fireLight.position.set(fl[0], fl[1], fl[2]);
      this.fireLight.intensity = fl[3] * flick;
      this.fireLight2.position.set(fl[0] + 0.7, fl[1] + 0.5, fl[2] - 0.6);
      this.fireLight2.intensity = fl[3] * 0.45 * flick;
    } else { this.fireLight.intensity = 0; this.fireLight2.intensity = 0; }
    // bara naik dari titik api aktif
    const ep = this.embers.geometry.attributes.position as THREE.BufferAttribute;
    const src: V3 = EMBER_SRC[id] ?? [0, -50, 0];
    for (let i = 0; i < ep.count; i++) {
      const u = (t * 0.45 + this.emberBase[i * 3 + 1]) % 1;
      ep.setXYZ(i, src[0] + this.emberBase[i * 3] * 0.55 + Math.sin(u * 9 + i) * 0.12, src[1] + u * 1.7, src[2] + this.emberBase[i * 3 + 2] * 0.5);
    }
    ep.needsUpdate = true;
    (this.embers.material as THREE.PointsMaterial).opacity = EMBER_SRC[id] ? 0.8 : 0;
    // cast + fx (pola bridge world.update)
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
export { clamp01 };
