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
const grassTex2 = () => rep(ctex("ep29grass2", 1024, 1024, (g, r) => {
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
const roofTex2 = () => rep(ctex("ep29roof2", 1024, 1024, (g, r) => {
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
const leafTex = () => rep(ctex("ep29leafT", 512, 512, (g, r) => {
  g.fillStyle = "#4d7a44"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = r() * 512, y = r() * 512, a = r() * Math.PI, l = 16 + r() * 26;
    g.strokeStyle = `rgba(${60 + r() * 60 | 0},${120 + r() * 70 | 0},${55 + r() * 40 | 0},0.75)`; g.lineWidth = 5 + r() * 5; g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5); g.stroke();
  }
}), 2, 2);
const barkTex = () => rep(ctex("ep29bark", 256, 512, (g, r) => {
  g.fillStyle = "#6e4f36"; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 90; i++) { const x = r() * 256; g.strokeStyle = `rgba(${40 + r() * 40 | 0},28,16,${0.35 + r() * 0.3})`; g.lineWidth = 3 + r() * 6;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 14 - r() * 28, 170, x + 14 - r() * 28, 340, x + 10 - r() * 20, 512); g.stroke(); }
}), 1, 2);
const concreteTex = (key: string, base = "#c9c2b2") => rep(ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) { const v = 130 + r() * 90 | 0; g.fillStyle = `rgba(${v},${v - 8},${v - 24},${0.12 + r() * 0.16})`; g.fillRect(r() * 512, r() * 512, 3, 3); }
  g.strokeStyle = "rgba(95,88,74,0.65)"; g.lineWidth = 6; g.strokeRect(3, 3, 506, 506);
  g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.stroke();
}), 2, 2);
const asphaltTex = () => rep(ctex("ep29asphalt", 512, 512, (g, r) => {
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
const sawahTex = () => rep(ctex("ep29sawah", 1024, 1024, (g, r) => {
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
const sandTex = () => rep(ctex("ep29sand", 512, 512, (g, r) => {
  g.fillStyle = "#c9b18a"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) { const v = 160 + r() * 70 | 0; g.fillStyle = `rgba(${v},${v - 22},${v - 58},${0.2 + r() * 0.25})`; g.fillRect(r() * 512, r() * 512, 3, 2); }
  for (let i = 0; i < 18; i++) { g.fillStyle = "rgba(140,116,80,0.16)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 24 + r() * 60, 10 + r() * 22, r() * 3, 0, 7); g.fill(); }
}), 4, 2);
const seaTex = () => rep(ctex("ep29sea", 1024, 512, (g, r) => {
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
const thatchTex = () => rep(ctex("ep29thatch", 512, 512, (g, r) => {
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
  private temang = new THREE.Group();
  private road = new THREE.Group();
  private under = new THREE.Group();
  private hall = new THREE.Group();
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
    this.buildTemang();
    this.buildRoad();
    this.buildUnder();
    this.buildHall();
    R.add(this.exterior, this.temang, this.road, this.under, this.hall);
  }

  private house(b: Batch, x: number, z: number, w: number, col: string, roofM: THREE.Material, yb = 0) {
    const facade = MT("ep29fac" + col, plasterTex("ep29facP" + col, col, "170,148,108"));
    const frame = M("ep29frame", "#7a4b2a"), teal = M("ep29teal", "#2f7a72");
    box(b, facade, x - w / 2, yb, z - 1.9, x + w / 2, yb + 2.9, z + 1.3);
    b.add(quad(V(x - w / 2 - 0.45, yb + 2.9, z + 1.75), V(x + w / 2 + 0.45, yb + 2.9, z + 1.75), V(x + w / 2 + 0.45, yb + 4.35, z - 0.3), V(x - w / 2 - 0.45, yb + 4.35, z - 0.3), 4.2, 1.35), roofM);
    b.add(quad(V(x + w / 2 + 0.45, yb + 2.9, z - 2.35), V(x - w / 2 - 0.45, yb + 2.9, z - 2.35), V(x - w / 2 - 0.45, yb + 4.35, z - 0.3), V(x + w / 2 + 0.45, yb + 4.35, z - 0.3), 4.2, 1.35), roofM);
    box(b, teal, x - 1.25, yb, z + 1.3, x - 0.45, yb + 2.1, z + 1.4);
    box(b, frame, x + 0.45, yb + 1.15, z + 1.3, x + 1.55, yb + 2.3, z + 1.38);
    box(b, MT("ep29glass", glassTex("ep29glassT", "#cfe6f2", "#7fb8d8")), x + 0.55, yb + 1.25, z + 1.36, x + 1.45, yb + 2.2, z + 1.42);
  }
  private tree(b: Batch, x: number, z: number, s: number) {
    const trunk = MT("ep29trunk", barkTex()), leaf = lam("ep29leaf", () => ({ map: leafTex(), color: "#93a184" })), leaf2 = M("ep29leaf2", "#66875a");
    box(b, trunk, x - 0.13 * s, 0, z - 0.13 * s, x + 0.13 * s, 1.8 * s, z + 0.13 * s);
    for (const [ox, oy, oz, orr] of [[0, 2.7, 0, 1.05], [0.75, 2.3, 0.25, 0.72], [-0.7, 2.4, -0.2, 0.78], [0.25, 3.2, -0.15, 0.7], [-0.35, 2.1, 0.4, 0.6]] as const) {
      const c1 = new THREE.SphereGeometry(orr * s * 0.8, 12, 9);
      b.add(c1, (ox + oy) % 2 ? leaf : leaf2, new THREE.Matrix4().compose(V(x + ox * s, oy * s, z + oz * s), new THREE.Quaternion(), V(1.18, 0.82, 1)));
    }
  }
  private banana(b: Batch, x: number, z: number, s: number) {
    const stem = new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 1.9 * s, 10);
    b.add(stem, M("ep29banana", "#7d9a5e"), new THREE.Matrix4().makeTranslation(x, 0.95 * s, z));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leafG = new THREE.PlaneGeometry(1.7 * s, 0.34 * s, 6, 1);
      const pos = leafG.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) { const lx = pos.getX(v); pos.setY(v, pos.getY(v) - Math.max(0, lx) * Math.max(0, lx) * 0.32); }
      leafG.computeVertexNormals();
      const m4 = new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(0.5));
      m4.setPosition(x + Math.cos(a) * 0.75 * s, 2.05 * s, z + Math.sin(a) * 0.75 * s);
      b.add(leafG, MT("ep29banleaf", leafTex()), m4);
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

  /** semak bergerombol pipih bertekstur daun — BUKAN bola hijau */
  private bush(b: Batch, x: number, y: number, z: number, s: number, tint = "#a3ad94") {
    const leaf = lam("ep29hedge" + tint, () => ({ map: leafTex(), color: tint }));
    for (const [ox, oy, oz, orr] of [[0, 0.3, 0, 0.34], [0.38, 0.22, 0.1, 0.26], [-0.36, 0.24, -0.08, 0.28], [0.14, 0.46, -0.14, 0.24], [-0.16, 0.42, 0.16, 0.22]] as const) {
      const g = new THREE.SphereGeometry(orr * s, 10, 8);
      b.add(g, leaf, new THREE.Matrix4().compose(V(x + ox * s, y + oy * s, z + oz * s), new THREE.Quaternion(), V(1.35, 0.6, 0.95)));
    }
  }
  /** pohon keras tinggi: batang + tajuk berlapis pipih (agroforestri) */
  private tallTree(b: Batch, x: number, y: number, z: number, s: number) {
    const trunk = MT("ep29trunk", barkTex());
    const leaf = lam("ep29leaf", () => ({ map: leafTex(), color: "#ccd4be" })), leaf2 = M("ep29leaf2", "#71855f");
    const tg = new THREE.CylinderGeometry(0.1 * s, 0.17 * s, 3.4 * s, 9);
    b.add(tg, trunk, new THREE.Matrix4().makeTranslation(x, y + 1.7 * s, z));
    for (const [ox, oy, oz, orr] of [[0, 4.05, 0, 0.92], [0.78, 3.62, 0.26, 0.66], [-0.74, 3.7, -0.2, 0.7], [0.26, 4.55, -0.16, 0.62], [-0.38, 3.42, 0.4, 0.55], [0.55, 4.3, 0.34, 0.52]] as const) {
      const g = new THREE.SphereGeometry(orr * s, 12, 9);
      b.add(g, (ox + oy) % 2 ? leaf : leaf2, new THREE.Matrix4().compose(V(x + ox * s, y + oy * s, z + oz * s), new THREE.Quaternion(), V(1.25, 0.68, 1)));
    }
    const sh = M("ep29contact", "#4c5a3e");
    b.add(jaggedDisc(1.15 * s, x * 3 + z), sh, new THREE.Matrix4().compose(V(x + 0.4 * s, y + 0.015, z + 0.2 * s), new THREE.Quaternion(), V(1.3, 1, 0.8)));
  }
  /** tanaman kopi 3D latar: batang pendek, cabang, daun pipih, buah merah */
  private coffee3d(b: Batch, x: number, y: number, z: number, s: number, fruit = true) {
    const trunk = MT("ep29trunk", barkTex());
    const leaf = lam("ep29coffeeLeaf", () => ({ map: leafTex(), color: "#a9bc96" }));
    const tg = new THREE.CylinderGeometry(0.035 * s, 0.055 * s, 0.72 * s, 7);
    b.add(tg, trunk, new THREE.Matrix4().makeTranslation(x, y + 0.36 * s, z));
    for (const [ox, oy, oz, orr] of [[0, 0.92, 0, 0.5], [0.42, 0.72, 0.14, 0.38], [-0.42, 0.76, -0.1, 0.4], [0.14, 1.16, -0.08, 0.38], [-0.2, 0.58, 0.2, 0.32]] as const) {
      const g = new THREE.SphereGeometry(orr * s, 10, 8);
      b.add(g, leaf, new THREE.Matrix4().compose(V(x + ox * s, y + oy * s, z + oz * s), new THREE.Quaternion(), V(1.45, 0.52, 1)));
    }
    if (fruit) {
      const red = M("ep29cherry", "#b03a30"), green = M("ep29cherryG", "#7d9a4a");
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4, g = new THREE.SphereGeometry(0.045 * s, 8, 6);
        b.add(g, i % 3 ? red : green, new THREE.Matrix4().makeTranslation(x + Math.cos(a) * 0.4 * s, y + (0.78 + (i % 3) * 0.2) * s, z + 0.3 * s + Math.sin(a) * 0.12 * s));
      }
    }
  }
  /** baris teh: punggungan daun pipih memanjang */
  private teaRow(b: Batch, x0: number, x1: number, y: number, z: number) {
    const leaf = lam("ep29tea", () => ({ map: leafTex(), color: "#aebc9c" }));
    for (let x = x0; x <= x1; x += 0.54) {
      const g = new THREE.SphereGeometry(0.37 + Math.abs(Math.sin(x * 5.7)) * 0.06, 10, 8);
      b.add(g, leaf, new THREE.Matrix4().compose(V(x, y + 0.27, z + Math.sin(x * 3.1) * 0.09), new THREE.Quaternion(), V(1.3, 0.58, 1)));
    }
  }
  private clutter(b: Batch, x: number, y: number, z: number) {
    // jemuran + kayu bakar + pot + pagar bambu (clutter kampung)
    const bamboo = M("ep29bamboo", "#b8a468");
    for (const jx of [x, x + 2.1]) box(b, bamboo, jx - 0.035, y, z - 0.035, jx + 0.035, y + 2.0, z + 0.035);
    box(b, M("ep29wire", "#2e2c2a"), x, y + 1.93, z - 0.02, x + 2.1, y + 1.96, z + 0.01);
    ["#c25a7a", "#5a8fc2", "#e8e2d2", "#3fae6a"].forEach((cc, i) => {
      const cx = x + 0.22 + i * 0.44, ch = 0.6 + (i % 3) * 0.13;
      box(b, MT("ep29cloth" + i, fabricTex("ep29clothF" + i, cc, "40,40,50")), cx, y + 1.93 - ch, z - 0.04, cx + 0.36, y + 1.93, z + 0.02);
    });
    const wood = MT("ep29wood", barkTex());
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - (r === 2 ? 1 : 0); i++) {
      const log = new THREE.CylinderGeometry(0.09, 0.09, 0.95, 8);
      b.add(log, wood, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x + 2.75 + i * 0.2, y + 0.1 + r * 0.17, z + 0.5));
    }
    for (const [px, pz, ps] of [[x + 0.3, z + 0.85, 1], [x + 0.85, z + 0.95, 0.75]] as const) {
      const pot = new THREE.CylinderGeometry(0.17 * ps, 0.23 * ps, 0.4 * ps, 12);
      b.add(pot, M("ep29pot", "#a85f3f"), new THREE.Matrix4().makeTranslation(px, y + 0.2 * ps, pz));
      this.bush(b, px, y + 0.32 * ps, pz, 0.55 * ps, "#7d9a6a");
    }
  }
  private fence(b: Batch, x0: number, x1: number, y: number, z: number) {
    const bamboo = M("ep29bamboo", "#b8a468");
    for (let x = x0; x <= x1; x += 0.85) box(b, bamboo, x - 0.04, y, z - 0.04, x + 0.04, y + 0.85, z + 0.04);
    box(b, bamboo, x0, y + 0.68, z - 0.03, x1, y + 0.74, z + 0.03);
    box(b, bamboo, x0, y + 0.34, z - 0.03, x1, y + 0.4, z + 0.03);
  }

  /** lereng Cibulao: bekas longsor tengah, sayur kiri, teh kanan, teras
   *  naik ke rumah genteng, pohon keras, sungai Ciliwung di depan */
  private buildExterior() {
    const b = new Batch();
    const roofM = lam("ep29roof", () => ({ map: roofTex2(), color: "#e2d2bc" }));
    b.add(quad(V(-46, -0.05, 30), V(46, -0.05, 30), V(46, -0.05, -30), V(-46, -0.05, -30), 16, 12),
      lam("ep29grass", () => ({ map: grassTex2() })));
    // bekas longsor: tanah cokelat menganga tengah + alur meluncur ke sungai
    const scar = lam("ep29scar", () => ({ map: soilTex("ep29scarT", "#75502f") }));
    const scarDisc = (r: number, mat: THREE.Material, x: number, y: number, z: number, sx: number, sz: number) => {
      const g = new THREE.CircleGeometry(r, 26);
      b.add(g, mat, new THREE.Matrix4().compose(V(x, y, z),
        new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2), V(sx, sz, 1)));
    };
    scarDisc(2.35, scar, 0.3, 0.02, 2.4, 1.5, 1.08);
    scarDisc(1.55, lam("ep29scar2", () => ({ map: soilTex("ep29scarT2", "#65482c") })), 0.12, 0.035, 2.15, 1.32, 0.98);
    scarDisc(0.95, scar, -1.7, 0.018, 4.3, 1.25, 0.9);
    scarDisc(0.8, scar, 2.15, 0.018, 4.7, 1.15, 0.85);
    for (let i = 0; i < 4; i++) { // alur lumpur gelap berbelok ke sungai
      const x0 = -0.8 + i * 0.6, bend = (i % 2 ? 0.22 : -0.18);
      const mud = lam("ep29mudchan", () => ({ map: soilTex("ep29mudchanT", "#5c4230") }));
      b.add(quad(V(x0, 0.028, 5.9), V(x0 + 0.13, 0.028, 5.9), V(x0 + bend + 0.13, 0.028, 4.15), V(x0 + bend, 0.028, 4.15), 1, 2), mud);
      b.add(quad(V(x0 + bend - 0.04, 0.028, 7.5), V(x0 + bend + 0.09, 0.028, 7.5), V(x0 + 0.13, 0.028, 5.9), V(x0, 0.028, 5.9), 1, 2), mud);
    }
    for (let i = 0; i < 16; i++) { // bongkahan tanah + batu di bekas longsor
      const x = -1.9 + ((i * 1.37) % 4.4), z = 0.9 + ((i * 0.91) % 3.4), r = 0.07 + (i % 4) * 0.03;
      const g = new THREE.SphereGeometry(r, 9, 7);
      b.add(g, M("ep29clod", i % 2 ? "#65482c" : "#755a3e"), new THREE.Matrix4().compose(V(x, 0.04, z), new THREE.Quaternion(), V(1.35, 0.55, 1)));
    }
    // teras naik ke belakang (lereng) + dinding penahan tanah
    const terrace = lam("ep29terrace", () => ({ map: grassTex2(), color: "#c2c8a8" }));
    const retain = lam("ep29retain", () => ({ map: soilTex("ep29retainT", "#7a5c3c") }));
    const steps: [number, number, number][] = [[0.45, -3.0, -1.0], [0.9, -5.6, -3.0], [1.35, -8.2, -5.6], [1.8, -11.5, -8.2]];
    for (const [y, z0, z1] of steps) {
      box(b, terrace, -20, 0, z0, 20, y, z1);
      box(b, retain, -20, y - 0.3, z1 - 0.04, 20, y, z1 + 0.06);
    }
    // tegakan pohon + semak di teras (hutan di atas lahan)
    const treeSpots: [number, number, number, number][] = [
      [-6.5, 0.45, -2.0, 1.0], [5.8, 0.45, -2.2, 1.1], [-3.2, 0.9, -4.4, 1.15], [3.4, 0.9, -4.6, 1.05],
      [-8.6, 0.9, -4.2, 1.25], [8.8, 0.9, -4.4, 1.2], [-5.4, 1.35, -6.8, 1.2], [6.2, 1.35, -7.0, 1.3],
      [0.4, 1.35, -7.2, 1.1], [-11, 1.35, -6.6, 1.35], [11.4, 1.35, -6.8, 1.4],
    ];
    for (const [x, y, z, s] of treeSpots) this.tallTree(b, x, y, z, s);
    for (let i = 0; i < 14; i++) {
      const x = -9.5 + i * 1.5, y = i % 3 === 0 ? 0.9 : 0.45, z = i % 3 === 0 ? -3.6 : -1.7;
      if (Math.abs(x) < 1.6 && z > -2) continue;
      this.bush(b, x, y, z, 0.9 + (i % 3) * 0.18);
    }
    // rumah genteng lumut di teras atas + clutter
    this.house(b, -6.8, -9.6, 5.8, "#e8d8b4", roofM, 1.8);
    this.house(b, -0.6, -10.0, 6.4, "#dcc8a0", roofM, 1.8);
    this.house(b, 5.8, -9.7, 6.0, "#e4d0ac", roofM, 1.8);
    this.house(b, 12.2, -10.2, 6.2, "#d8c4a8", roofM, 1.8);
    this.house(b, -13.2, -10.1, 6.2, "#e0cca6", roofM, 1.8);
    this.tree(b, -10.2, -7.6, 1.3);
    this.tree(b, 9.4, -7.8, 1.4);
    this.clutter(b, -4.6, 1.8, -7.9);
    this.clutter(b, 7.6, 1.8, -8.0);
    this.fence(b, -7.5, -2.2, 0.45, -1.15);
    this.fence(b, 2.4, 7.8, 0.45, -1.15);
    // pohon keras besar dekat titik tanam (naungan bibit beat 10/16)
    this.tallTree(b, -2.1, 0, 0.2, 1.25);
    this.tallTree(b, 3.1, 0, -0.4, 1.05);
    this.banana(b, -4.9, -0.3, 1.1);
    this.banana(b, 6.9, 0.2, 1.2);
    // bedeng sayur rapi kiri
    const bedSoil = lam("ep29bed", () => ({ map: soilTex("ep29bedT", "#5f4630") }));
    const crop = lam("ep29crop", () => ({ map: leafTex(), color: "#9ab87a" }));
    for (let r = 0; r < 3; r++) {
      const z = 1.2 + r * 1.55;
      box(b, bedSoil, -5.6, 0, z, -2.9, 0.22, z + 1.05);
      for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) {
        const g = new THREE.SphereGeometry(0.16, 9, 7);
        b.add(g, crop, new THREE.Matrix4().compose(V(-5.35 + i * 0.3, 0.34, z + 0.28 + j * 0.5), new THREE.Quaternion(), V(1.2, 0.75, 1)));
      }
    }
    // kebun teh kanan: baris punggungan daun
    for (let r = 0; r < 4; r++) this.teaRow(b, 3.0, 6.6, 0, 0.9 + r * 1.35);
    // jalan tanah turun tengah-kiri
    b.add(quad(V(-2.55, 0.012, 8.4), V(-1.85, 0.012, 8.4), V(-2.3, 0.012, -1.0), V(-3.0, 0.012, -1.0), 1, 5),
      lam("ep29path", () => ({ map: soilTex("ep29pathT", "#a8895e") })));
    // sungai Ciliwung depan: air jernih kehijauan + batu + buih tepi
    b.add(quad(V(-30, 0.0, 14.5), V(30, 0.0, 14.5), V(30, 0.0, 8.7), V(-30, 0.0, 8.7), 6, 2),
      lam("ep29river", () => ({ map: seaTex(), color: "#9fc4b8" })));
    b.add(quad(V(-30, 0.02, 8.92), V(30, 0.02, 8.92), V(30, 0.02, 8.68), V(-30, 0.02, 8.68), 12, 1), M("ep29foam", "#dfeae6"));
    for (let i = 0; i < 18; i++) {
      const x = -13 + ((i * 2.63) % 26), z = 8.9 + ((i * 1.13) % 3.6), r = 0.22 + (i % 4) * 0.13;
      const g = new THREE.SphereGeometry(r, 10, 8);
      b.add(g, M("ep29rock", i % 2 ? "#8d8a80" : "#7a766c"), new THREE.Matrix4().compose(V(x, -0.05, z), new THREE.Quaternion(), V(1.3, 0.7, 1)));
    }
    for (const [hx, hz, hr, hc] of [[-30, -36, 19, "#6e8f68"], [4, -42, 24, "#64846a"], [34, -34, 17, "#779a70"]] as const) {
      const hill = new THREE.SphereGeometry(hr, 20, 12);
      b.add(hill, M("ep29hill" + hc, hc), new THREE.Matrix4().compose(V(hx, -hr * 0.6, hz), new THREE.Quaternion(), V(1.35, 0.62, 1)));
    }
    b.build(this.exterior);
    this.clouds(this.exterior);
  }

  /** lereng Temanggung: teras hijau kopi berbaris berbuah, rumah kerabat */
  private buildTemang() {
    const b = new Batch();
    const roofM = lam("ep29roof", () => ({ map: roofTex2(), color: "#e2d2bc" }));
    b.add(quad(V(-46, -0.05, 30), V(46, -0.05, 30), V(46, -0.05, -30), V(-46, -0.05, -30), 16, 12),
      lam("ep29grassT", () => ({ map: grassTex2(), color: "#b8c49a" })));
    const terrace = lam("ep29terraceT", () => ({ map: grassTex2(), color: "#aebc92" }));
    const retain = lam("ep29retain", () => ({ map: soilTex("ep29retainT", "#7a5c3c") }));
    const steps: [number, number, number][] = [[0.5, -2.6, -0.6], [1.0, -5.2, -2.6], [1.5, -7.8, -5.2], [2.0, -11.0, -7.8]];
    for (const [y, z0, z1] of steps) {
      box(b, terrace, -20, 0, z0, 20, y, z1);
      box(b, retain, -20, y - 0.32, z1 - 0.04, 20, y, z1 + 0.06);
    }
    // baris kopi berbuah di tiap teras + pohon naungan jarang
    const rows: [number, number][] = [[0.5, -1.6], [1.0, -3.9], [1.5, -6.5], [2.0, -9.2]];
    for (const [y, z] of rows)
      for (let x = -9.6; x <= 9.6; x += 1.6) {
        if (Math.abs(x - 4.8) < 1.2 && z > -5) continue; // celah rumah
        this.coffee3d(b, x + Math.sin(x * 2.7 + z) * 0.14, y, z, 1.05 + ((x * 7) % 3) * 0.08);
      }
    for (const [x, y, z, s] of [[-7.4, 1.0, -4.6, 1.15], [7.8, 1.5, -6.9, 1.25], [-2.6, 1.5, -7.1, 1.05], [1.8, 0.5, -2.2, 0.95]] as const)
      this.tallTree(b, x, y, z, s);
    this.house(b, 5.6, -4.4, 5.6, "#e8d8b4", roofM, 1.0);
    this.house(b, -8.8, -9.8, 6.0, "#dcc8a0", roofM, 2.0);
    this.clutter(b, 2.6, 0, 4.6);
    this.banana(b, -4.6, 0.4, 1.15);
    this.banana(b, 7.4, 0.8, 1.05);
    this.fence(b, -6.5, -1.5, 0, 5.6);
    for (const [hx, hz, hr, hc] of [[-28, -34, 18, "#64846a"], [8, -40, 23, "#5d7f62"], [36, -32, 16, "#6e8f68"]] as const) {
      const hill = new THREE.SphereGeometry(hr, 20, 12);
      b.add(hill, M("ep29hillT" + hc, hc), new THREE.Matrix4().compose(V(hx, -hr * 0.6, hz), new THREE.Quaternion(), V(1.35, 0.62, 1)));
    }
    b.build(this.temang);
    this.clouds(this.temang);
  }

  /** jalan angkutan: aspal + trotoar + warung + rumah latar */
  private buildRoad() {
    const b = new Batch();
    const roofM = lam("ep29roof", () => ({ map: roofTex2(), color: "#e2d2bc" }));
    b.add(quad(V(-46, -0.05, 30), V(46, -0.05, 30), V(46, -0.05, -30), V(-46, -0.05, -30), 16, 12),
      lam("ep29grassR", () => ({ map: grassTex2() })));
    b.add(quad(V(-24, 0.0, 4.3), V(24, 0.0, 4.3), V(24, 0.0, 0.7), V(-24, 0.0, 0.7), 14, 2),
      lam("ep29asphaltM", () => ({ map: asphaltTex() })));
    for (let x = -22; x <= 22; x += 2.4) box(b, M("ep29dash", "#e8e2d2"), x, 0.005, 2.42, x + 1.15, 0.03, 2.58);
    box(b, MT("ep29sidewalk", concreteTex("ep29sidewalkT")), -24, 0, 4.3, 24, 0.14, 6.2);
    box(b, MT("ep29sidewalk2", concreteTex("ep29sidewalkT")), -24, 0, -0.9, 24, 0.14, 0.7);
    this.house(b, -7.8, -3.4, 6.0, "#e8d8b4", roofM, 0.14);
    this.house(b, -0.8, -3.8, 6.4, "#dcc8a0", roofM, 0.14);
    this.house(b, 6.4, -3.5, 6.0, "#e4d0ac", roofM, 0.14);
    this.house(b, 13.4, -3.9, 6.2, "#d8c4a8", roofM, 0.14);
    this.house(b, -14.6, -3.9, 6.2, "#e0cca6", roofM, 0.14);
    // warung tepi jalan kiri: meja + terpal + peti (tanpa tulisan)
    const wood = MT("ep29wood", barkTex());
    box(b, wood, -6.2, 0.14, 0.1, -4.1, 1.0, 0.75);
    for (const [lx, lz] of [[-6.35, -0.05], [-3.95, -0.05], [-6.35, 0.85], [-3.95, 0.85]] as const)
      box(b, M("ep29bamboo", "#b8a468"), lx, 0, lz, lx + 0.07, 2.5, lz + 0.07);
    b.add(quad(V(-6.55, 2.68, 1.05), V(-3.75, 2.68, 1.05), V(-3.75, 2.34, -0.25), V(-6.55, 2.34, -0.25), 2, 1),
      MT("ep29terpal", fabricTex("ep29terpalF", "#7a94a8", "40,60,80")));
    box(b, wood, -3.7, 0.14, 0.15, -3.15, 0.68, 0.7);
    this.tallTree(b, -10.6, 0, -0.6, 1.15);
    this.tallTree(b, 10.8, 0, -0.7, 1.25);
    this.banana(b, 4.2, -0.5, 1.1);
    const pole = M("ep29pole", "#8a8378");
    for (const px of [-11.5, 12.5]) {
      box(b, pole, px - 0.09, 0, -1.4, px + 0.09, 6.4, -1.22);
      box(b, pole, px - 0.85, 5.9, -1.36, px + 0.85, 6.02, -1.26);
    }
    for (const [hx, hz, hr, hc] of [[-26, -32, 17, "#6e8f68"], [18, -38, 21, "#64846a"]] as const) {
      const hill = new THREE.SphereGeometry(hr, 20, 12);
      b.add(hill, M("ep29hillR" + hc, hc), new THREE.Matrix4().compose(V(hx, -hr * 0.62, hz), new THREE.Quaternion(), V(1.35, 0.62, 1)));
    }
    b.build(this.road);
    this.clouds(this.road);
  }

  /** penampang tanah: lapisan, permukaan berdaun, batu — akar di cast fx */
  private buildUnder() {
    const b = new Batch();
    const strata: [number, number, string][] = [
      [1.15, 2.2, "#6e4a2f"], [0.15, 1.15, "#8a5f3a"], [-0.95, 0.15, "#75502f"], [-2.15, -0.95, "#63503a"], [-3.2, -2.15, "#52463a"],
    ];
    for (const [y0, y1, col] of strata) box(b, MT("ep29soil" + col, soilTex("ep29soilT" + col, col)), -8.5, y0, -0.7, 8.5, y1, 0);
    const stone = M("ep29stone", "#9a8d7a");
    for (let i = 0; i < 34; i++) {
      const x = -7.9 + ((i * 3.71) % 15.8), y = 1.9 - ((i * 1.37) % 4.8), r = 0.09 + (i % 4) * 0.035;
      if (Math.abs(x) < 1.7 && y > 0.2) continue; // jangan tabrak zona akar
      const g = new THREE.SphereGeometry(r, 10, 8);
      b.add(g, stone, new THREE.Matrix4().compose(V(x, y, 0.02), new THREE.Quaternion(), V(1.25, 0.8, 0.45)));
    }
    // permukaan: rumput + serasah daun menutup tanah
    box(b, lam("ep29surf", () => ({ map: grassTex2() })), -8.5, 2.2, -0.7, 8.5, 2.34, 0.4);
    for (let i = 0; i < 26; i++) {
      const x = -7.6 + ((i * 1.93) % 15.2), g = new THREE.SphereGeometry(0.17 + (i % 3) * 0.05, 9, 7);
      b.add(g, M("ep29litter" + (i % 3), ["#8a7a4a", "#7d8c52", "#9a8652"][i % 3]),
        new THREE.Matrix4().compose(V(x, 2.38, 0.12), new THREE.Quaternion(), V(1.4, 0.42, 0.8)));
    }
    this.coffee3d(b, -4.6, 2.34, -0.1, 1.25);
    this.coffee3d(b, 4.8, 2.34, -0.1, 1.35);
    this.tallTree(b, -6.8, 2.34, -0.35, 0.95);
    this.tallTree(b, 7.0, 2.34, -0.35, 1.0);
    b.build(this.under);
  }

  /** aula kontes: dinding, bunting, meja cangkir, lampu (tanpa tulisan) */
  private buildHall() {
    const b = new Batch();
    b.add(quad(V(-8, 0, 10), V(8, 0, 10), V(8, 0, -1.8), V(-8, 0, -1.8), 5, 3),
      MT("ep29hallFloor", ceramicTex("ep29hallFloorT", "#d8cdb4", "#c6b898")));
    box(b, MT("ep29hallWall", plasterTex("ep29hallWallP", "#e9dfc6", "176,160,128")), -8, 0, -1.95, 8, 5.0, -1.7);
    box(b, MT("ep29hallWallL", plasterTex("ep29hallWallLP", "#ded0b2", "176,160,128")), -5.2, 0, -1.8, -4.95, 5.0, 8);
    // backdrop panggung polos krem + bingkai kayu (simbol saja, nol tulisan)
    box(b, M("ep29backdropF", "#7a4b2a"), -3.4, 1.55, -1.68, 3.4, 4.15, -1.6);
    box(b, MT("ep29backdrop", fabricTex("ep29backdropF2", "#f2e8d2", "170,150,110")), -3.22, 1.72, -1.62, 3.22, 3.98, -1.56);
    // lingkaran lambang kopi di backdrop: biji kopi oval bergaris tengah
    const bean = new THREE.SphereGeometry(0.52, 20, 14);
    b.add(bean, M("ep29bean", "#6e4630"), new THREE.Matrix4().compose(V(0, 2.95, -1.5), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.5), V(0.78, 1.1, 0.22)));
    box(b, M("ep29beanLine", "#3c2416"), -0.028, 2.48, -1.42, 0.028, 3.42, -1.38);
    // bunting segitiga warna-warni melengkung di atas
    const flagCols = ["#c2453a", "#d9a441", "#3f8c82", "#5a8fc2", "#c25a7a"];
    for (let i = 0; i < 13; i++) {
      const x = -4.8 + i * 0.8, y = 4.55 - Math.sin((i / 12) * Math.PI) * 0.42;
      const tri = new THREE.ConeGeometry(0.3, 0.55, 3);
      b.add(tri, M("ep29flag" + (i % 5), flagCols[i % 5]),
        new THREE.Matrix4().compose(V(x, y - 0.3, -1.45), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI), V(1, 1, 0.18)));
    }
    // meja kontes panjang + taplak + kursi juri
    const wood = MT("ep29hallWood", barkTex());
    box(b, wood, -2.9, 0.84, 0.42, 2.9, 0.95, 1.25);
    for (const [lx, lz] of [[-2.72, 0.52], [2.56, 0.52], [-2.72, 1.06], [2.56, 1.06]] as const)
      box(b, wood, lx, 0, lz, lx + 0.15, 0.86, lz + 0.15);
    box(b, MT("ep29cloth", fabricTex("ep29clothHallF", "#f4efe2", "170,158,130")), -2.95, 0.62, 0.38, 2.95, 0.97, 1.3);
    for (const cx of [-1.7, 0, 1.7]) {
      box(b, wood, cx - 0.3, 0.48, -0.15, cx + 0.3, 0.56, 0.35);
      box(b, wood, cx - 0.3, 0.56, -0.22, cx + 0.3, 1.25, -0.12);
      for (const [lx, lz] of [[cx - 0.26, -0.08], [cx + 0.16, -0.08], [cx - 0.26, 0.24], [cx + 0.16, 0.24]] as const)
        box(b, wood, lx, 0, lz, lx + 0.1, 0.5, lz + 0.1);
    }
    // jendela kanan cahaya + lampu gantung
    box(b, M("ep29hallFrame", "#7a4b2a"), 4.55, 1.8, -1.66, 6.1, 3.6, -1.58);
    box(b, MT("ep29hallGlass", glassTex("ep29hallGlassT", "#e8f2f8", "#a8c8dc")), 4.68, 1.93, -1.6, 5.97, 3.47, -1.54);
    const cord = new THREE.CylinderGeometry(0.015, 0.015, 1.1, 6);
    b.add(cord, M("ep29cord", "#3a3a3a"), new THREE.Matrix4().makeTranslation(0, 4.45, 0.85));
    const shade = new THREE.ConeGeometry(0.44, 0.36, 18, 1, true);
    b.add(shade, M("ep29shade", "#4c6e5c"), new THREE.Matrix4().makeTranslation(0, 3.82, 0.85));
    const bulb = new THREE.SphereGeometry(0.09, 12, 10);
    b.add(bulb, M("ep29bulb", "#fff2c8"), new THREE.Matrix4().makeTranslation(0, 3.7, 0.85));
    b.build(this.hall);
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
    this.temang.visible = setName === "temang";
    this.road.visible = setName === "road";
    this.under.visible = setName === "under";
    this.hall.visible = setName === "hall";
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

void sawahTex; void sandTex; void thatchTex;
