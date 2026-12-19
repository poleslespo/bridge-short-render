// Dunia Ep.28 Situs Buni Bekasi: sawah berpetak desaturasi + parit +
// kampung genteng lumut + lapak Pasar Emas; lab arkeologi; pesisir kuno
// (gubuk rumbia, kelapa, laut); penampang lapisan kubur. Tanpa label.
import * as THREE from "three";
import { Batch, boxGeo, quad, V, lam, Kit } from "./build";
import { ctex, rep } from "./paint";
import { LIGHTS, LOOK } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { FPS, SHOTS, camAt, clamp01 } from "./story";

export type { Kit };
export const loadKit = async (): Promise<Kit> => ({}); // semua set prosedural, tanpa GLB

const M = (key: string, color: string) => lam(key, () => ({ color }));
const MT = (key: string, tex: THREE.Texture) => lam(key, () => ({ map: tex }));


// Bahasa visual referensi (konon/Jadi Gini Ya/How Come/Lorong): latar 3D dimensional,
// warna natural redup, bayangan lembut, properti hidup (kalender, rak toples, signage),
// tekstur halus tidak berisik, tanpa garis tinta hitam tebal di latar.
/** cakram tak beraturan (bayangan kontak): tepi bergerigi acak deterministik */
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
const plasterTex = (key: string, base: string, stain: string) => rep(ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 34; i++) { // bercak lembab besar lembut
    const x = r() * 512, y = r() * 512, rad = 30 + r() * 90;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(${stain},${0.10 + r() * 0.10})`); gr.addColorStop(1, `rgba(${stain},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  for (let i = 0; i < 4200; i++) { g.fillStyle = `rgba(${stain},${0.05 + r() * 0.08})`; g.fillRect(r() * 512, r() * 512, 7, 4); }
  for (let i = 0; i < 42; i++) { const x = r() * 512; g.fillStyle = `rgba(${stain},${0.05 + r() * 0.05})`; g.fillRect(x, r() * 280, 3 + r() * 9, 50 + r() * 120); }
  g.strokeStyle = `rgba(${stain},0.28)`; g.lineWidth = 1.6; // retak rambut
  for (let i = 0; i < 7; i++) { let x = r() * 512, y = r() * 200; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += 14 - r() * 28; y += 22 + r() * 30; g.lineTo(x, y); } g.stroke(); }
  const gr = g.createLinearGradient(0, 380, 0, 512); gr.addColorStop(0, "rgba(88,68,46,0)"); gr.addColorStop(1, "rgba(88,68,46,0.34)");
  g.fillStyle = gr; g.fillRect(0, 380, 512, 132);
}), 2, 1);
/** rumput kampung desaturasi: patch kering/tanah, bukan hijau jenuh flat */
const grassTex2 = () => rep(ctex("ep28grass2", 1024, 1024, (g, r) => {
  g.fillStyle = "#77875c"; g.fillRect(0, 0, 1024, 1024);
  const patch = ["122,138,88", "96,116,70", "140,146,92", "112,104,66", "86,108,64"];
  for (let i = 0; i < 90; i++) {
    const x = r() * 1024, y = r() * 1024, rad = 40 + r() * 170;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const c = patch[i % patch.length];
    gr.addColorStop(0, `rgba(${c},${0.28 + r() * 0.3})`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rad, rad * 0.62, r() * 3, 0, 7); g.fill();
  }
  for (let i = 0; i < 14; i++) { // petak tanah gundul
    const x = r() * 1024, y = r() * 1024, rad = 18 + r() * 46;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(122,96,64,0.55)"); gr.addColorStop(1, "rgba(122,96,64,0)");
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rad, rad * 0.6, r() * 3, 0, 7); g.fill();
  }
  g.lineCap = "round";
  for (let i = 0; i < 5200; i++) {
    const x = r() * 1024, y = r() * 1024, h = 6 + r() * 13, lean = 4 - r() * 8;
    g.strokeStyle = r() < 0.35 ? `rgba(168,172,104,${0.3 + r() * 0.3})` : `rgba(70,92,50,${0.35 + r() * 0.35})`;
    g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + lean, y - h); g.stroke();
  }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(150,128,92,${0.15 + r() * 0.2})`; g.fillRect(r() * 1024, r() * 1024, 4, 3); }
}), 2, 2);
/** genteng tanah liat: baris+kolom tegas, variasi bakar, lumut tipis */
const roofTex2 = () => rep(ctex("ep28roof2", 1024, 1024, (g, r) => {
  g.fillStyle = "#8f4f34"; g.fillRect(0, 0, 1024, 1024);
  const RH = 92, TW = 86;
  for (let row = 0; row < 1024 / RH + 1; row++) {
    const y = row * RH, off = (row % 2) * TW / 2;
    for (let i = -1; i < 1024 / TW + 1; i++) {
      const x = i * TW - off, t = r();
      g.fillStyle = t < 0.18 ? "#7c422c" : t < 0.42 ? "#9c5a3a" : t < 0.72 ? "#a86640" : "#8a4c32";
      g.fillRect(x + 2, y, TW - 4, RH);
      const gr = g.createLinearGradient(x, 0, x + TW, 0);
      gr.addColorStop(0, "rgba(255,226,190,0.20)"); gr.addColorStop(0.45, "rgba(255,226,190,0)"); gr.addColorStop(1, "rgba(46,20,14,0.30)");
      g.fillStyle = gr; g.fillRect(x + 2, y, TW - 4, RH);
      g.fillStyle = "rgba(40,18,12,0.55)"; g.fillRect(x, y, 3, RH);
      if (r() < 0.22) { g.fillStyle = `rgba(96,112,66,${0.12 + r() * 0.16})`; g.beginPath(); g.ellipse(x + r() * TW, y + r() * RH, 12 + r() * 22, 7 + r() * 12, 0, 0, 7); g.fill(); }
    }
    g.fillStyle = "rgba(255,232,200,0.26)"; g.fillRect(0, y + RH - 13, 1024, 4);
    g.fillStyle = "rgba(38,17,11,0.52)"; g.fillRect(0, y + RH - 8, 1024, 8);
  }
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(50,26,18,${0.05 + r() * 0.09})`; g.fillRect(r() * 1024, r() * 1024, 5, 3); }
}), 1, 1);
const ceramicTex = (key: string, a: string, b: string) => rep(ctex(key, 512, 512, (g, r) => {
  g.fillStyle = "#a99a84"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
    g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * 256 + 4, y * 256 + 4, 248, 248);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(120,100,75,${0.03 + r() * 0.05})`; g.fillRect(x * 256 + r() * 248, y * 256 + r() * 248, 5, 3); }
    const gr = g.createLinearGradient(x * 256, y * 256, x * 256 + 256, y * 256 + 256);
    gr.addColorStop(0, "rgba(255,255,255,0.16)"); gr.addColorStop(0.5, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(80,65,45,0.10)");
    g.fillStyle = gr; g.fillRect(x * 256 + 4, y * 256 + 4, 248, 248);
  }
}), 3, 3);
const fabricTex = (key: string, base: string, dark: string) => rep(ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 4) { g.fillStyle = `rgba(${dark},${0.05 + (y % 8 ? 0.04 : 0)})`; g.fillRect(0, y, 512, 2); }
  for (let x = 0; x < 512; x += 4) { g.fillStyle = `rgba(255,255,255,0.035)`; g.fillRect(x, 0, 2, 512); }
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${dark},${0.04 + r() * 0.06})`; g.fillRect(r() * 512, r() * 512, 6, 3); }
}), 2, 1);
const leafTex = () => rep(ctex("ep28leafT", 512, 512, (g, r) => {
  g.fillStyle = "#4d7a44"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = r() * 512, y = r() * 512, a = r() * Math.PI, l = 16 + r() * 26;
    g.strokeStyle = `rgba(${60 + r() * 60 | 0},${120 + r() * 70 | 0},${55 + r() * 40 | 0},0.75)`; g.lineWidth = 5 + r() * 5; g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5); g.stroke();
  }
}), 2, 2);
const barkTex = () => rep(ctex("ep28bark", 256, 512, (g, r) => {
  g.fillStyle = "#6e4f36"; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 90; i++) { const x = r() * 256; g.strokeStyle = `rgba(${40 + r() * 40 | 0},28,16,${0.35 + r() * 0.3})`; g.lineWidth = 3 + r() * 6;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 14 - r() * 28, 170, x + 14 - r() * 28, 340, x + 10 - r() * 20, 512); g.stroke(); }
}), 1, 2);
const concreteTexUnused = (key: string, base = "#c9c2b2") => rep(ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) { const v = 130 + r() * 90 | 0; g.fillStyle = `rgba(${v},${v - 8},${v - 24},${0.12 + r() * 0.16})`; g.fillRect(r() * 512, r() * 512, 3, 3); }
  g.strokeStyle = "rgba(95,88,74,0.65)"; g.lineWidth = 6; g.strokeRect(3, 3, 506, 506);
  g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.stroke();
}), 2, 2);
const asphaltTexUnused = () => rep(ctex("ep28asphalt", 512, 512, (g, r) => {
  g.fillStyle = "#5d5c58"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7000; i++) { const v = 70 + r() * 110 | 0; g.fillStyle = `rgba(${v},${v},${v - 6},${0.2 + r() * 0.25})`; g.fillRect(r() * 512, r() * 512, 3, 2); }
  for (let i = 0; i < 22; i++) { g.fillStyle = "rgba(40,40,38,0.07)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 30 + r() * 70, 14 + r() * 30, r() * 3, 0, 7); g.fill(); }
}), 8, 1);
const soilTex = (key: string, base: string) => rep(ctex(key, 512, 256, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 2400; i++) { g.fillStyle = `rgba(${30 + r() * 70 | 0},${22 + r() * 48 | 0},14,${0.1 + r() * 0.18})`; g.fillRect(r() * 512, r() * 256, 6, 4); }
  for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(196,178,150,${0.25 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * 512, r() * 256, 4 + r() * 9, 3 + r() * 6, r() * 3, 0, 7); g.fill(); }
}), 4, 1);
const glassTex = (key: string, top: string, bot: string) => ctex(key, 256, 256, (g) => {
  const gr = g.createLinearGradient(0, 0, 256, 256); gr.addColorStop(0, top); gr.addColorStop(0.55, bot); gr.addColorStop(1, top);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "rgba(255,255,255,0.28)"; g.beginPath(); g.moveTo(30, 256); g.lineTo(120, 0); g.lineTo(175, 0); g.lineTo(85, 256); g.closePath(); g.fill();
  g.fillStyle = "rgba(255,255,255,0.14)"; g.beginPath(); g.moveTo(150, 256); g.lineTo(225, 0); g.lineTo(252, 0); g.lineTo(180, 256); g.closePath(); g.fill();
});

const box = (b: Batch, mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) =>
  b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile), mat);


/** tekstur sawah: hijau desaturasi, baris rumpun padi, genangan + lumpur */
const sawahTex = () => rep(ctex("ep28sawah", 1024, 1024, (g, r) => {
  g.fillStyle = "#6d7f4e"; g.fillRect(0, 0, 1024, 1024);
  const patch = ["110,128,78", "92,112,64", "128,138,84", "104,96,60", "80,104,58"];
  for (let i = 0; i < 70; i++) {
    const x = r() * 1024, y = r() * 1024, rad = 50 + r() * 180;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const c = patch[i % patch.length];
    gr.addColorStop(0, `rgba(${c},${0.3 + r() * 0.3})`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rad, rad * 0.6, r() * 3, 0, 7); g.fill();
  }
  for (let i = 0; i < 16; i++) { // genangan air sawah memantulkan langit
    const x = r() * 1024, y = r() * 1024, rad = 26 + r() * 70;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(168,200,216,0.5)"); gr.addColorStop(1, "rgba(168,200,216,0)");
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rad, rad * 0.45, r() * 3, 0, 7); g.fill();
  }
  g.lineCap = "round";
  for (let row = 0; row < 16; row++) for (let i = 0; i < 220; i++) {
    const x = r() * 1024, y = row * 64 + r() * 40, h = 12 + r() * 20, lean = 5 - r() * 10;
    g.strokeStyle = r() < 0.4 ? `rgba(172,180,110,${0.35 + r() * 0.3})` : `rgba(66,92,46,${0.4 + r() * 0.35})`;
    g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + lean, y - h); g.stroke();
  }
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(110,88,58,${0.15 + r() * 0.2})`; g.fillRect(r() * 1024, r() * 1024, 5, 3); }
}), 3, 3);
const sandTex = () => rep(ctex("ep28sand", 512, 512, (g, r) => {
  g.fillStyle = "#c9b18a"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) { const v = 160 + r() * 70 | 0; g.fillStyle = `rgba(${v},${v - 22},${v - 58},${0.2 + r() * 0.25})`; g.fillRect(r() * 512, r() * 512, 3, 2); }
  for (let i = 0; i < 18; i++) { g.fillStyle = "rgba(140,116,80,0.16)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 24 + r() * 60, 10 + r() * 22, r() * 3, 0, 7); g.fill(); }
}), 4, 2);
const seaTex = () => rep(ctex("ep28sea", 1024, 512, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#4a7d94"); gr.addColorStop(0.6, "#5d94a8"); gr.addColorStop(1, "#7fb2ba");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.lineCap = "round";
  for (let i = 0; i < 260; i++) {
    const x = r() * 1024, y = r() * 512, len = 26 + r() * 90;
    g.strokeStyle = `rgba(232,246,250,${0.14 + r() * 0.3})`; g.lineWidth = 2.5 + r() * 3;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len / 2, y - 5 + r() * 10, x + len, y); g.stroke();
  }
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(40,84,104,${0.1 + r() * 0.16})`; g.beginPath(); g.ellipse(r() * 1024, r() * 512, 30 + r() * 80, 7 + r() * 14, 0, 0, 7); g.fill(); }
}), 3, 2);
const thatchTex = () => rep(ctex("ep28thatch", 512, 512, (g, r) => {
  g.fillStyle = "#9a7c4c"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1500; i++) {
    const x = r() * 512, y = r() * 512, len = 26 + r() * 54;
    g.strokeStyle = r() < 0.5 ? `rgba(120,94,52,${0.4 + r() * 0.35})` : `rgba(196,168,110,${0.35 + r() * 0.3})`;
    g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4 - r() * 8, y + len); g.stroke();
  }
  for (let y = 64; y < 512; y += 86) { g.fillStyle = "rgba(84,64,36,0.4)"; g.fillRect(0, y, 512, 7); }
}), 2, 1);

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private skyMat: THREE.ShaderMaterial;
  private sky: THREE.Mesh;
  private fog = new THREE.Fog("#b8d0ec", 25, 300);
  private exterior = new THREE.Group();
  private under = new THREE.Group();
  private lab = new THREE.Group();
  private sea = new THREE.Group();
  private sunCache = new Map<number, THREE.Vector3>();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit) {
    const R = this.root;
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
    R.add(this.hemi, this.sun, this.sun.target);
    this.buildExterior();
    this.buildUnder();
    this.buildLab();
    this.buildSea();
    R.add(this.exterior, this.under, this.lab, this.sea);
  }

  private house(b: Batch, x: number, z: number, w: number, col: string, roofM: THREE.Material) {
    const facade = MT("ep28fac" + col, plasterTex("ep28facP" + col, col, "170,148,108"));
    const frame = M("ep28frame", "#7a4b2a"), teal = M("ep28teal", "#2f7a72");
    box(b, facade, x - w / 2, 0, z - 1.9, x + w / 2, 2.9, z + 1.3);
    b.add(quad(V(x - w / 2 - 0.45, 2.9, z + 1.75), V(x + w / 2 + 0.45, 2.9, z + 1.75), V(x + w / 2 + 0.45, 4.35, z - 0.3), V(x - w / 2 - 0.45, 4.35, z - 0.3), 8, 2.6), roofM);
    b.add(quad(V(x + w / 2 + 0.45, 2.9, z - 2.35), V(x - w / 2 - 0.45, 2.9, z - 2.35), V(x - w / 2 - 0.45, 4.35, z - 0.3), V(x + w / 2 + 0.45, 4.35, z - 0.3), 8, 2.6), roofM);
    box(b, teal, x - 1.25, 0, z + 1.3, x - 0.45, 2.1, z + 1.4);
    box(b, frame, x + 0.45, 1.15, z + 1.3, x + 1.55, 2.3, z + 1.38);
    box(b, MT("ep28glass", glassTex("ep28glassT", "#cfe6f2", "#7fb8d8")), x + 0.55, 1.25, z + 1.36, x + 1.45, 2.2, z + 1.42);
  }
  private tree(b: Batch, x: number, z: number, s: number) {
    const trunk = MT("ep28trunk", barkTex()), leaf = lam("ep28leaf", () => ({ map: leafTex(), color: "#93a184" })), leaf2 = M("ep28leaf2", "#66875a");
    box(b, trunk, x - 0.13 * s, 0, z - 0.13 * s, x + 0.13 * s, 1.8 * s, z + 0.13 * s);
    for (const [ox, oy, oz, orr] of [[0, 2.7, 0, 1.05], [0.75, 2.3, 0.25, 0.72], [-0.7, 2.4, -0.2, 0.78], [0.25, 3.2, -0.15, 0.7], [-0.35, 2.1, 0.4, 0.6]] as const) {
      const c1 = new THREE.SphereGeometry(orr * s, 12, 9);
      b.add(c1, (ox + oy) % 2 ? leaf : leaf2, new THREE.Matrix4().compose(V(x + ox * s, oy * s, z + oz * s), new THREE.Quaternion(), V(1.18, 0.82, 1)));
    }
  }
  private banana(b: Batch, x: number, z: number, s: number) {
    const stem = new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 1.9 * s, 10);
    b.add(stem, M("ep28banana", "#7d9a5e"), new THREE.Matrix4().makeTranslation(x, 0.95 * s, z));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leafG = new THREE.PlaneGeometry(1.7 * s, 0.34 * s, 6, 1);
      const pos = leafG.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) { const lx = pos.getX(v); pos.setY(v, pos.getY(v) - Math.max(0, lx) * Math.max(0, lx) * 0.32); }
      leafG.computeVertexNormals();
      const m4 = new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(0.5));
      m4.setPosition(x + Math.cos(a) * 0.75 * s, 2.05 * s, z + Math.sin(a) * 0.75 * s);
      b.add(leafG, MT("ep28banleaf", leafTex()), m4);
    }
  }
  private clouds(group: THREE.Group) {
    const cloudM = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.58, fog: false });
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      for (const [dx, dy, r] of [[0, 0, 2.2], [2.0, -0.3, 1.6], [-2.0, -0.4, 1.5]] as const) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), cloudM);
        m.position.set(dx, dy, 0); m.scale.y = 0.38; g.add(m);
      }
      g.position.set(-26 + i * 13, 15 + (i % 3) * 3, -38 - (i % 2) * 10);
      g.layers.set(NOINK);
      g.traverse((o) => o.layers.set(NOINK));
      group.add(g);
    }
  }

  /** sawah Babelan: petak + pematang + parit tengah, kampung latar, lapak */
  private buildExterior() {
    const b = new Batch();
    const roofM = MT("ep28roof", roofTex2());
    // dasar tanah kampung
    b.add(quad(V(-42, -0.04, 36), V(42, -0.04, 36), V(42, -0.04, -28), V(-42, -0.04, -28), 14, 10),
      lam("ep28grass", () => ({ map: grassTex2() })));
    // petak sawah kiri & kanan parit (desaturasi, genangan)
    const sawah = lam("ep28sawahM", () => ({ map: sawahTex() }));
    b.add(quad(V(-16, 0.0, 12), V(-1.15, 0.0, 12), V(-1.15, 0.0, -3.4), V(-16, 0.0, -3.4), 4, 4), sawah);
    b.add(quad(V(1.15, 0.0, 12), V(16, 0.0, 12), V(16, 0.0, -3.4), V(1.15, 0.0, -3.4), 4, 4), sawah);
    b.add(quad(V(-16, -0.01, -3.4), V(16, -0.01, -3.4), V(16, -0.01, -5.2), V(-16, -0.01, -5.2), 6, 1), sawah);
    // pematang: punggungan tanah coklat mengelilingi petak + jalur tengah
    const bund = lam("ep28bund", () => ({ map: grassTex2(), color: "#b09a72" }));
    box(b, bund, -1.15, 0, -3.4, -0.42, 0.16, 12);
    box(b, bund, 0.42, 0, -3.4, 1.15, 0.16, 12);
    box(b, bund, -16, 0, -3.55, 16, 0.16, -3.25);
    for (const zz of [0.2, 6.8]) {
      box(b, bund, -16, 0, zz, -1.15, 0.14, zz + 0.3);
      box(b, bund, 1.15, 0, zz, 16, 0.14, zz + 0.3);
    }
    for (const xx of [-8.5, -4.6, 4.9, 9.2]) box(b, bund, xx, 0, -3.4, xx + 0.3, 0.14, 12);
    // parit: air coklat-biru mengalir di tengah, tepi lumpur
    const parit = lam("ep28parit", () => ({ map: seaTex(), color: "#7d9a8c" }));
    b.add(quad(V(-0.42, 0.05, 12), V(0.42, 0.05, 12), V(0.42, 0.05, -3.4), V(-0.42, 0.05, -3.4), 1, 6), parit);
    // rumpun padi: bilah daun melengkung berumpun (bukan kerucut geometris),
    // baris tanam teratur di petak dekat, tinggi/warna bervariasi
    const rice = lam("ep28rice", () => ({ map: leafTex(), color: "#8fa36a", side: THREE.DoubleSide }));
    const rice2 = lam("ep28rice2", () => ({ color: "#5f7a48", side: THREE.DoubleSide }));
    const rice3 = lam("ep28rice3", () => ({ color: "#7c9459", side: THREE.DoubleSide }));
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const blade = (h: number, bend: number) => {
      const g = new THREE.PlaneGeometry(0.055, h, 1, 4);
      const pos = g.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) {
        const y = pos.getY(v), u = (y + h / 2) / h;
        pos.setX(v, pos.getX(v) * (1 - u * 0.85) + bend * u * u);
        pos.setY(v, y + h / 2);
      }
      g.computeVertexNormals();
      return g;
    };
    for (let i = 0; i < 340; i++) {
      const side = i % 2 ? 1 : -1;
      const row = Math.floor(rnd() * 14);
      const x = side * (1.55 + row * 0.62 + (rnd() - 0.5) * 0.22), z = -2.9 + rnd() * 10.6;
      if (Math.abs(z - 0.35) < 0.42 || Math.abs(z - 6.95) < 0.42) continue;
      const h = 0.34 + rnd() * 0.22;
      for (let bl = 0; bl < 5; bl++) {
        const yaw = (bl / 5) * Math.PI * 2 + rnd() * 0.9;
        const lean = 0.1 + rnd() * 0.22;
        const m4 = new THREE.Matrix4().makeRotationY(yaw)
          .multiply(new THREE.Matrix4().makeRotationZ(lean));
        m4.setPosition(x + (rnd() - 0.5) * 0.09, 0.01, z + (rnd() - 0.5) * 0.09);
        b.add(blade(h * (0.8 + rnd() * 0.45), 0.1 + rnd() * 0.14), bl % 3 === 0 ? rice2 : bl % 3 === 1 ? rice : rice3, m4);
      }
    }
    // pagar bambu kampung + gerobak kayu + tumpukan karung (detail nyata latar)
    const bamboo = M("ep28bambooF", "#a8945e");
    for (let fx = -9.5; fx < 10; fx += 0.55) {
      if (fx > 2.6 && fx < 6.0) continue;
      box(b, bamboo, fx, 0, -4.32, fx + 0.07, 0.92 + ((fx * 7) % 3) * 0.05, -4.25);
    }
    box(b, bamboo, -9.5, 0.62, -4.3, 2.6, 0.7, -4.24);
    box(b, bamboo, 6.0, 0.62, -4.3, 10, 0.7, -4.24);
    const cartWood = MT("ep28cart", barkTex());
    box(b, cartWood, -4.9, 0.62, -3.7, -3.5, 0.78, -2.9);
    for (const wx of [-4.65, -3.75]) {
      const wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.09, 16);
      b.add(wheel, cartWood, new THREE.Matrix4().compose(V(wx, 0.34, -2.86), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), V(1, 1, 1)));
    }
    box(b, cartWood, -3.55, 0.72, -3.35, -2.75, 0.8, -3.25);
    for (const [sx2, sz2, sy2] of [[-4.55, -3.3, 0.98], [-3.95, -3.25, 1.0], [-4.25, -3.28, 1.32]] as const) {
      const sack = new THREE.SphereGeometry(0.34, 12, 9);
      b.add(sack, MT("ep28sack", fabricTex("ep28sackF", "#c9b48a", "120,100,64")),
        new THREE.Matrix4().compose(V(sx2, sy2, sz2), new THREE.Quaternion(), V(1.15, 0.72, 0.9)));
    }
    // kampung latar: rumah genteng lumut berderet + rumah jauh
    this.house(b, -7.6, -7.4, 5.6, "#e8d8b4", roofM);
    this.house(b, -1.6, -8.0, 6.2, "#dcc8a0", roofM);
    this.house(b, 4.6, -7.6, 5.8, "#e4d0ac", roofM);
    this.house(b, 10.4, -8.2, 6.0, "#d8c4a8", roofM);
    this.house(b, -13.5, -9.5, 6.4, "#e0cca6", roofM);
    this.house(b, 16.5, -9.8, 6.4, "#dcc0a0", roofM);
    // lapak Pasar Emas tepi kampung kanan: meja kayu + terpal + peti
    const wood = MT("ep28wood", barkTex());
    box(b, wood, 3.15, 0.82, -3.05, 5.3, 0.94, -2.15);
    for (const [lx, lz] of [[3.3, -2.95], [5.05, -2.95], [3.3, -2.3], [5.05, -2.3]] as const)
      box(b, wood, lx, 0, lz, lx + 0.12, 0.84, lz + 0.12);
    for (const [lx, lz] of [[3.05, -3.15], [5.4, -3.15], [3.05, -2.0], [5.4, -2.0]] as const)
      box(b, M("ep28bamboo", "#b8a468"), lx, 0, lz, lx + 0.07, 2.45, lz + 0.07);
    b.add(quad(V(2.85, 2.62, -1.85), V(5.65, 2.62, -1.85), V(5.65, 2.3, -3.35), V(2.85, 2.3, -3.35), 2, 1),
      MT("ep28terpal", fabricTex("ep28terpalF", "#7a94a8", "40,60,80")));
    box(b, wood, 5.55, 0, -2.9, 6.15, 0.55, -2.3);
    box(b, wood, 2.5, 0, -2.2, 3.0, 0.45, -1.75);
    // pohon, pisang, semak pagar, jemuran, tiang listrik, bukit jauh
    this.tree(b, -5.6, -4.6, 1.25); this.tree(b, 7.2, -4.8, 1.4); this.tree(b, -11, -5.5, 1.55);
    this.tree(b, 13, -5.2, 1.6); this.tree(b, -3.4, -11.5, 1.8); this.tree(b, 8.6, -12, 1.9);
    this.banana(b, -4.4, -3.9, 1.05); this.banana(b, 6.6, -3.8, 1.15); this.banana(b, -9.8, -4.2, 1.25);
    const shadowM = M("ep28contact", "#4c5a3e");
    for (const [sx, sz, sr] of [[-5.6, -4.2, 1.6], [7.2, -4.4, 1.8], [-4.4, -3.6, 0.85], [6.6, -3.5, 0.9], [4.2, -2.4, 1.3]] as const)
      b.add(jaggedDisc(sr, sx * 3 + sz), shadowM, new THREE.Matrix4().compose(V(sx + 0.35, 0.012, sz + 0.18), new THREE.Quaternion(), V(1.25, 1, 0.8)));
    for (let i = 0; i < 9; i++) {
      const sx = -6.4 + i * 1.55; if (sx > 2.4 && sx < 6.2) continue;
      for (const [ox, oy, orr] of [[0, 0.3, 0.3], [0.34, 0.22, 0.22], [-0.32, 0.24, 0.24], [0.12, 0.48, 0.2]] as const) {
        const bush = new THREE.SphereGeometry(orr + (i % 3) * 0.03, 10, 8);
        b.add(bush, lam("ep28hedge", () => ({ map: leafTex(), color: "#87937a" })),
          new THREE.Matrix4().compose(V(sx + ox, oy, -4.55 + (i % 2) * 0.12), new THREE.Quaternion(), V(1.25, 0.8, 0.9)));
      }
    }
    for (const jx of [-6.9, -4.8]) box(b, M("ep28bamboo2", "#b8a468"), jx - 0.035, 0, -5.1, jx + 0.035, 2.0, -5.03);
    box(b, M("ep28wire", "#2e2c2a"), -6.9, 1.93, -5.08, -4.8, 1.96, -5.05);
    ["#c25a7a", "#5a8fc2", "#e8e2d2", "#3fae6a"].forEach((cc, i) => {
      const cx = -6.68 + i * 0.44, ch = 0.6 + (i % 3) * 0.13;
      box(b, MT("ep28cloth" + i, fabricTex("ep28clothF" + i, cc, "40,40,50")), cx, 1.93 - ch, -5.1, cx + 0.36, 1.93, -5.04);
    });
    const pole = M("ep28pole", "#8a8378");
    for (const px of [-10.5, 11.5]) {
      box(b, pole, px - 0.09, 0, -5.6, px + 0.09, 6.4, -5.42);
      box(b, pole, px - 0.85, 5.9, -5.56, px + 0.85, 6.02, -5.46);
    }
    for (const [hx, hz, hr, hc] of [[-28, -38, 18, "#7d9a72"], [6, -44, 23, "#6e8f68"], [36, -36, 16, "#84a37a"]] as const) {
      const hill = new THREE.SphereGeometry(hr, 20, 12);
      b.add(hill, M("ep28hill" + hc, hc), new THREE.Matrix4().compose(V(hx, -hr * 0.62, hz), new THREE.Quaternion(), V(1.35, 0.62, 1)));
    }
    b.build(this.exterior);
    this.clouds(this.exterior);
  }

  /** penampang bawah tanah: lapisan tanah, sawah+kp di permukaan, kubur */
  private buildUnder() {
    const b = new Batch();
    const strata: [number, number, string][] = [
      [1.15, 2.4, "#6e4a2f"], [0.1, 1.15, "#a8763e"], [-1.15, 0.1, "#8a5f3a"], [-2.5, -1.15, "#6e6252"], [-3.6, -2.5, "#57504a"],
    ];
    for (const [y0, y1, col] of strata) box(b, MT("ep28soil" + col, soilTex("ep28soilT" + col, col)), -8.5, y0, -0.7, 8.5, y1, 0);
    const stone = M("ep28stone", "#9a8d7a");
    for (let i = 0; i < 30; i++) {
      const x = -7.8 + ((i * 3.71) % 15.6), y = 2.0 - ((i * 1.37) % 5.3), r = 0.09 + (i % 4) * 0.035;
      if (Math.abs(x) < 2.6 && y > 0 && y < 1.3) continue; // jangan tabrak kubur
      const g = new THREE.SphereGeometry(r, 10, 8);
      b.add(g, stone, new THREE.Matrix4().compose(V(x, y, 0.02), new THREE.Quaternion(), V(1.25, 0.8, 0.45)));
    }
    // rongga kubur gelap di lapisan bekal (y 0.1..1.15)
    const grave = new THREE.SphereGeometry(1, 24, 14);
    b.add(grave, M("ep28grave", "#3c2a1a"), new THREE.Matrix4().compose(V(0, 0.66, 0.06), new THREE.Quaternion(), V(2.55, 0.62, 0.3)));
    const graveIn = new THREE.SphereGeometry(1, 24, 14);
    b.add(graveIn, M("ep28graveIn", "#2a1d12"), new THREE.Matrix4().compose(V(0, 0.66, 0.14), new THREE.Quaternion(), V(2.35, 0.5, 0.3)));
    // permukaan: sawah + pematang + kampung kecil + pohon
    box(b, lam("ep28surfSawah", () => ({ map: sawahTex() })), -8.5, 2.4, -0.7, 8.5, 2.56, 0.35);
    box(b, MT("ep28bundU", soilTex("ep28bundT", "#7a5c3c")), -0.5, 2.56, -0.2, 0.5, 2.68, 0.35);
    const facade = MT("ep28facU", plasterTex("ep28facP#e8d8b4", "#e8d8b4", "170,148,108")), roofM = MT("ep28roofU", roofTex2());
    const teal = M("ep28tealU", "#2f7a72");
    box(b, facade, -4.6, 2.56, -0.55, -1.4, 4.9, 0.1);
    b.add(quad(V(-5.0, 4.9, 0.45), V(-1.0, 4.9, 0.45), V(-1.0, 6.0, -0.35), V(-5.0, 6.0, -0.35), 4, 1.5), roofM);
    box(b, teal, -3.7, 2.56, 0.1, -3.0, 4.2, 0.2);
    box(b, M("ep28glassU", "#7fb8d8"), -2.5, 3.5, 0.1, -1.8, 4.4, 0.18);
    box(b, MT("ep28facU2", plasterTex("ep28facP#dcc8a0", "#dcc8a0", "170,148,108")), 2.2, 2.56, -0.55, 5.4, 4.7, 0.1);
    b.add(quad(V(1.85, 4.7, 0.45), V(5.75, 4.7, 0.45), V(5.75, 5.75, -0.35), V(1.85, 5.75, -0.35), 4, 1.5), roofM);
    box(b, teal, 4.3, 2.56, 0.1, 5.0, 4.1, 0.18);
    const trunk = M("ep28trunkU", "#7a4b2a"), leaf = M("ep28leafU", "#5d8a52");
    for (const [x, sc] of [[-6.4, 1], [0.9, 0.8], [7.2, 1.1]] as const) {
      box(b, trunk, x - 0.11 * sc, 2.56, -0.15, x + 0.11 * sc, 4.0 * sc + 0.6, 0.05);
      for (const [ox, oy, orr] of [[0, 0, 0.9], [0.55, -0.35, 0.62], [-0.52, -0.28, 0.66]] as const) {
        const c = new THREE.SphereGeometry(orr * sc, 12, 9);
        b.add(c, leaf, new THREE.Matrix4().compose(V(x + ox * sc, 4.55 * sc + 0.55 + oy * sc, -0.05), new THREE.Quaternion(), V(1.18, 0.82, 1)));
      }
    }
    b.build(this.under);
  }

  /** lab arkeologi: dinding plaster, jendela cahaya, meja artefak, rak arsip */
  private buildLab() {
    const b = new Batch();
    b.add(quad(V(-7, 0, 9), V(7, 0, 9), V(7, 0, -1.7), V(-7, 0, -1.7), 4, 3),
      MT("ep28labFloor", ceramicTex("ep28labFloorT", "#cfc4ae", "#bfb298")));
    box(b, MT("ep28labWall", plasterTex("ep28labWallP", "#e6dcc4", "176,160,128")), -7, 0, -1.85, 7, 4.6, -1.6);
    box(b, MT("ep28labWallL", plasterTex("ep28labWallLP", "#ddd0b4", "176,160,128")), -4.6, 0, -1.7, -4.35, 4.6, 7);
    // jendela kiri: cahaya masuk, kusen kayu (tanpa tulisan)
    box(b, M("ep28labFrame", "#7a4b2a"), -4.42, 1.7, 0.2, -4.3, 3.5, 2.6);
    box(b, MT("ep28labGlass", glassTex("ep28labGlassT", "#e8f2f8", "#a8c8dc")), -4.38, 1.82, 0.34, -4.3, 3.38, 2.46);
    box(b, M("ep28labFrame2", "#7a4b2a"), -4.4, 2.52, 0.2, -4.3, 2.66, 2.6);
    // meja artefak panjang: permukaan y=0.95, z 0.5..1.3
    const wood = MT("ep28labWood", barkTex());
    box(b, wood, -2.7, 0.86, 0.5, 2.7, 0.95, 1.3);
    for (const [lx, lz] of [[-2.55, 0.6], [2.4, 0.6], [-2.55, 1.12], [2.4, 1.12]] as const)
      box(b, wood, lx, 0, lz, lx + 0.14, 0.88, lz + 0.14);
    box(b, M("ep28labCloth", "#d8cdb2"), -2.6, 0.95, 0.56, 2.6, 0.985, 1.24); // alas kain meja
    // rak arsip belakang: 2 tingkat + kotak-kotak + gerabah simpanan
    for (const ry of [1.55, 2.35]) box(b, wood, -3.1, ry, -1.45, 3.1, ry + 0.09, -0.95);
    for (const rx of [-3.05, 0, 3.0]) box(b, wood, rx, 0.9, -1.42, rx + 0.1, 3.1, -0.98);
    const boxCols = ["#a8845a", "#96683e", "#b89468", "#8a6a44"];
    let bi = 0;
    for (const ry of [1.64, 2.44]) for (let i = 0; i < 7; i++) {
      if ((i + (ry > 2 ? 1 : 0)) % 3 === 2) { // gerabah di rak
        const pot = new THREE.CylinderGeometry(0.17, 0.23, 0.42, 14);
        b.add(pot, M("ep28labPot", "#a85f3f"), new THREE.Matrix4().makeTranslation(-2.65 + i * 0.88, ry + 0.21, -1.2));
      } else {
        box(b, M("ep28labBox" + (bi % 4), boxCols[bi++ % 4]), -2.9 + i * 0.88, ry, -1.42, -2.28 + i * 0.88, ry + 0.46, -0.98);
      }
    }
    // lampu gantung + papan tanpa tulisan (simbol grafik saja: garis-garis)
    const cord = new THREE.CylinderGeometry(0.015, 0.015, 1.1, 6);
    b.add(cord, M("ep28cord", "#3a3a3a"), new THREE.Matrix4().makeTranslation(0, 4.05, 0.9));
    const shade = new THREE.ConeGeometry(0.42, 0.34, 18, 1, true);
    b.add(shade, M("ep28shade", "#4c6e5c"), new THREE.Matrix4().makeTranslation(0, 3.42, 0.9));
    const bulb = new THREE.SphereGeometry(0.09, 12, 10);
    b.add(bulb, M("ep28bulb", "#fff2c8"), new THREE.Matrix4().makeTranslation(0, 3.3, 0.9));
    box(b, M("ep28board", "#f2ecdc"), 3.35, 2.0, -1.58, 4.7, 3.15, -1.5);
    box(b, M("ep28boardF", "#7a4b2a"), 3.3, 1.95, -1.6, 4.75, 3.2, -1.56);
    for (let i = 0; i < 4; i++) box(b, M("ep28boardLine", "#9aa4ae"), 3.5, 2.85 - i * 0.22, -1.49, 4.5 - (i % 2) * 0.5, 2.9 - i * 0.22, -1.48);
    b.build(this.lab);
  }

  /** pesisir kuno: pasir, laut, gubuk rumbia, kelapa, tumpukan gerabah */
  private buildSea() {
    const b = new Batch();
    b.add(quad(V(-30, 0.0, 14), V(30, 0.0, 14), V(30, 0.0, 0.9), V(-30, 0.0, 0.9), 6, 2),
      lam("ep28sandM", () => ({ map: sandTex() })));
    b.add(quad(V(-46, -0.06, 1.1), V(46, -0.06, 1.1), V(46, -0.06, -46), V(-46, -0.06, -46), 4, 3),
      lam("ep28seaM", () => ({ map: seaTex() })));
    // buih tepi pantai
    b.add(quad(V(-30, 0.015, 1.35), V(30, 0.015, 1.35), V(30, 0.015, 0.75), V(-30, 0.015, 0.75), 10, 1),
      M("ep28foam", "#eef4f2"));
    // gubuk pesisir kiri: tiang kayu + dinding anyaman + atap rumbia
    const wood = MT("ep28seaWood", barkTex());
    box(b, MT("ep28gubukWall", fabricTex("ep28gubukF", "#c9a86a", "120,94,52")), -6.3, 0, 1.7, -3.5, 2.15, 4.1);
    const roofCone = new THREE.ConeGeometry(2.5, 1.5, 4);
    b.add(roofCone, MT("ep28thatchM", thatchTex()),
      new THREE.Matrix4().compose(V(-4.9, 2.9, 2.9), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 4), V(1.15, 1, 0.95)));
    box(b, M("ep28gubukDoor", "#4c3420"), -5.35, 0, 4.08, -4.55, 1.7, 4.16);
    for (const [px, pz] of [[-6.5, 4.3], [-3.3, 4.3]] as const) box(b, wood, px, 0, pz, px + 0.11, 2.2, pz + 0.11);
    // gubuk kedua lebih jauh kanan
    box(b, MT("ep28gubukWall2", fabricTex("ep28gubukF", "#c9a86a", "120,94,52")), 5.6, 0, 2.4, 8.0, 1.9, 4.4);
    const roof2 = new THREE.ConeGeometry(2.15, 1.3, 4);
    b.add(roof2, MT("ep28thatchM2", thatchTex()),
      new THREE.Matrix4().compose(V(6.8, 2.55, 3.4), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 4), V(1.12, 1, 0.95)));
    // kelapa miring + pisang + semak pantai (bergerombol, bukan bola)
    for (const [cx, cz, lean] of [[-7.6, 3.4, 0.16], [4.4, 3.0, -0.13], [9.6, 4.6, -0.18]] as const) {
      const trunk = new THREE.CylinderGeometry(0.11, 0.17, 4.4, 10);
      b.add(trunk, MT("ep28palmTrunk", barkTex()),
        new THREE.Matrix4().makeRotationZ(lean).setPosition(cx, 2.15, cz));
      const topX = cx - Math.sin(lean) * 4.3, topY = 4.35;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const leafG = new THREE.PlaneGeometry(2.3, 0.4, 6, 1);
        const pos = leafG.attributes.position as THREE.BufferAttribute;
        for (let v = 0; v < pos.count; v++) { const lx = pos.getX(v); pos.setY(v, pos.getY(v) - Math.max(0, lx) * Math.max(0, lx) * 0.3); }
        leafG.computeVertexNormals();
        const m4 = new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(0.42));
        m4.setPosition(topX + Math.cos(a) * 1.0, topY, cz + Math.sin(a) * 1.0);
        b.add(leafG, MT("ep28palmLeaf", leafTex()), m4);
      }
      for (let i = 0; i < 3; i++) {
        const nut = new THREE.SphereGeometry(0.14, 10, 8);
        b.add(nut, M("ep28nut", "#7a8c4a"), new THREE.Matrix4().makeTranslation(topX + (i - 1) * 0.2, topY - 0.22, cz + (i % 2) * 0.14));
      }
    }
    this.banana(b, -5.2, 5.6, 0.9);
    for (let i = 0; i < 7; i++) {
      const sx = -8.5 + i * 2.9; if (sx > -3.4 && sx < 3.4) continue;
      for (const [ox, oy, orr] of [[0, 0.32, 0.34], [0.38, 0.24, 0.25], [-0.36, 0.26, 0.27]] as const) {
        const bush = new THREE.SphereGeometry(orr, 10, 8);
        b.add(bush, lam("ep28seaBush", () => ({ map: leafTex(), color: "#8a9878" })),
          new THREE.Matrix4().compose(V(sx + ox, oy, 5.6 + (i % 2) * 0.5), new THREE.Quaternion(), V(1.3, 0.78, 0.95)));
      }
    }
    // tumpukan gerabah + karung dagangan di pasir dekat gubuk
    for (const [gx, gz, gs] of [[-3.1, 4.5, 1], [-2.55, 4.75, 0.8], [-2.85, 4.15, 0.7]] as const) {
      const pot = new THREE.CylinderGeometry(0.2 * gs, 0.27 * gs, 0.5 * gs, 14);
      b.add(pot, M("ep28seaPot", "#a85f3f"), new THREE.Matrix4().makeTranslation(gx, 0.25 * gs, gz));
    }
    for (const [sx, sz] of [[3.3, 4.8], [3.85, 5.05]] as const) {
      const sack = new THREE.SphereGeometry(0.34, 12, 9);
      b.add(sack, MT("ep28sack", fabricTex("ep28sackF", "#c9b18a", "120,100,64")),
        new THREE.Matrix4().compose(V(sx, 0.26, sz), new THREE.Quaternion(), V(1, 0.82, 1)));
    }
    const shadowM = M("ep28seaContact", "#8a764f");
    for (const [sx, sz, sr] of [[-4.9, 3.2, 2.0], [6.8, 3.7, 1.7], [-7.6, 3.7, 0.9], [4.4, 3.3, 0.9]] as const)
      b.add(jaggedDisc(sr, sx * 3 + sz), shadowM, new THREE.Matrix4().compose(V(sx + 0.35, 0.012, sz + 0.18), new THREE.Quaternion(), V(1.25, 1, 0.8)));
    for (const [hx, hz, hr, hc] of [[-34, -30, 16, "#6e8f7a"], [38, -34, 19, "#64846e"]] as const) {
      const hill = new THREE.SphereGeometry(hr, 20, 12);
      b.add(hill, M("ep28seaHill" + hc, hc), new THREE.Matrix4().compose(V(hx, -hr * 0.66, hz), new THREE.Quaternion(), V(1.35, 0.6, 1)));
    }
    b.build(this.sea);
    this.clouds(this.sea);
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
    scene.fog = this.fog;
    scene.background = null;
    this.exterior.visible = setName === "ext";
    this.under.visible = setName === "under";
    this.lab.visible = setName === "lab";
    this.sea.visible = setName === "sea";
    this.sky.visible = true;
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

void concreteTexUnused; void asphaltTexUnused;
