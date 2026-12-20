// Dunia Ep.30 Warung Kejujuran lereng Merapi: interior warung rak+counter,
// kampung genteng lumut + kerucut Merapi, ladang teras, kandang sapi.
// Background 3D nyata desaturasi, clutter kampung, tanpa label/tulisan.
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
const grassTex2 = () => rep(ctex("ep30grass2", 1024, 1024, (g, r) => {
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
const roofTex2 = () => rep(ctex("ep30roof2", 1024, 1024, (g, r) => {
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
const leafTex = () => rep(ctex("ep30leafT", 512, 512, (g, r) => {
  g.fillStyle = "#4d7a44"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = r() * 512, y = r() * 512, a = r() * Math.PI, l = 16 + r() * 26;
    g.strokeStyle = `rgba(${60 + r() * 60 | 0},${120 + r() * 70 | 0},${55 + r() * 40 | 0},0.75)`; g.lineWidth = 5 + r() * 5; g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5); g.stroke();
  }
}), 2, 2);
const barkTex = () => rep(ctex("ep30bark", 256, 512, (g, r) => {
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
const asphaltTex = () => rep(ctex("ep30asphalt", 512, 512, (g, r) => {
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
const sawahTex = () => rep(ctex("ep30sawah", 1024, 1024, (g, r) => {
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
const sandTex = () => rep(ctex("ep30sand", 512, 512, (g, r) => {
  g.fillStyle = "#c9b18a"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) { const v = 160 + r() * 70 | 0; g.fillStyle = `rgba(${v},${v - 22},${v - 58},${0.2 + r() * 0.25})`; g.fillRect(r() * 512, r() * 512, 3, 2); }
  for (let i = 0; i < 18; i++) { g.fillStyle = "rgba(140,116,80,0.16)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 24 + r() * 60, 10 + r() * 22, r() * 3, 0, 7); g.fill(); }
}), 4, 2);
const seaTex = () => rep(ctex("ep30sea", 1024, 512, (g, r) => {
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
const thatchTex = () => rep(ctex("ep30thatch", 512, 512, (g, r) => {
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
  private warung = new THREE.Group();
  private kampung = new THREE.Group();
  private ladang = new THREE.Group();
  private kandang = new THREE.Group();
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
    this.buildWarung();
    this.buildKampung();
    this.buildLadang();
    this.buildKandang();
    R.add(this.warung, this.kampung, this.ladang, this.kandang);
  }

  private house(b: Batch, x: number, z: number, w: number, col: string, roofM: THREE.Material, yb = 0) {
    const facade = MT("ep30fac" + col, plasterTex("ep30facP" + col, col, "170,148,108"));
    const frame = M("ep30frame", "#7a4b2a"), teal = M("ep30teal", "#2f7a72");
    box(b, facade, x - w / 2, yb, z - 1.9, x + w / 2, yb + 2.9, z + 1.3);
    b.add(quad(V(x - w / 2 - 0.45, yb + 2.9, z + 1.75), V(x + w / 2 + 0.45, yb + 2.9, z + 1.75), V(x + w / 2 + 0.45, yb + 4.35, z - 0.3), V(x - w / 2 - 0.45, yb + 4.35, z - 0.3), 4.2, 1.35), roofM);
    b.add(quad(V(x + w / 2 + 0.45, yb + 2.9, z - 2.35), V(x - w / 2 - 0.45, yb + 2.9, z - 2.35), V(x - w / 2 - 0.45, yb + 4.35, z - 0.3), V(x + w / 2 + 0.45, yb + 4.35, z - 0.3), 4.2, 1.35), roofM);
    box(b, teal, x - 1.25, yb, z + 1.3, x - 0.45, yb + 2.1, z + 1.4);
    box(b, frame, x + 0.45, yb + 1.15, z + 1.3, x + 1.55, yb + 2.3, z + 1.38);
    box(b, MT("ep30glass", glassTex("ep30glassT", "#cfe6f2", "#7fb8d8")), x + 0.55, yb + 1.25, z + 1.36, x + 1.45, yb + 2.2, z + 1.42);
  }
  private banana(b: Batch, x: number, z: number, s: number) {
    const stem = new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 1.9 * s, 10);
    b.add(stem, M("ep30banana", "#7d9a5e"), new THREE.Matrix4().makeTranslation(x, 0.95 * s, z));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leafG = new THREE.PlaneGeometry(1.7 * s, 0.34 * s, 6, 1);
      const pos = leafG.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) { const lx = pos.getX(v); pos.setY(v, pos.getY(v) - Math.max(0, lx) * Math.max(0, lx) * 0.32); }
      leafG.computeVertexNormals();
      const m4 = new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(0.5));
      m4.setPosition(x + Math.cos(a) * 0.75 * s, 2.05 * s, z + Math.sin(a) * 0.75 * s);
      b.add(leafG, MT("ep30banleaf", leafTex()), m4);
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
    const leaf = lam("ep30hedge" + tint, () => ({ map: leafTex(), color: tint }));
    for (const [ox, oy, oz, orr] of [[0, 0.3, 0, 0.34], [0.38, 0.22, 0.1, 0.26], [-0.36, 0.24, -0.08, 0.28], [0.14, 0.46, -0.14, 0.24], [-0.16, 0.42, 0.16, 0.22]] as const) {
      const g = new THREE.SphereGeometry(orr * s, 10, 8);
      b.add(g, leaf, new THREE.Matrix4().compose(V(x + ox * s, y + oy * s, z + oz * s), new THREE.Quaternion(), V(1.35, 0.6, 0.95)));
    }
  }
  /** pohon keras tinggi: batang + tajuk berlapis pipih (agroforestri) */
  private tallTree(b: Batch, x: number, y: number, z: number, s: number) {
    const trunk = MT("ep30trunk", barkTex());
    const leaf = lam("ep30leaf", () => ({ map: leafTex(), color: "#ccd4be" })), leaf2 = M("ep30leaf2", "#71855f");
    const tg = new THREE.CylinderGeometry(0.1 * s, 0.17 * s, 3.4 * s, 9);
    b.add(tg, trunk, new THREE.Matrix4().makeTranslation(x, y + 1.7 * s, z));
    for (const [ox, oy, oz, orr] of [[0, 4.05, 0, 0.92], [0.78, 3.62, 0.26, 0.66], [-0.74, 3.7, -0.2, 0.7], [0.26, 4.55, -0.16, 0.62], [-0.38, 3.42, 0.4, 0.55], [0.55, 4.3, 0.34, 0.52]] as const) {
      const g = new THREE.SphereGeometry(orr * s, 12, 9);
      b.add(g, (ox + oy) % 2 ? leaf : leaf2, new THREE.Matrix4().compose(V(x + ox * s, y + oy * s, z + oz * s), new THREE.Quaternion(), V(1.25, 0.68, 1)));
    }
    const sh = M("ep30contact", "#4c5a3e");
    b.add(jaggedDisc(1.15 * s, x * 3 + z), sh, new THREE.Matrix4().compose(V(x + 0.4 * s, y + 0.015, z + 0.2 * s), new THREE.Quaternion(), V(1.3, 1, 0.8)));
  }
  private clutter(b: Batch, x: number, y: number, z: number) {
    // jemuran + kayu bakar + pot + pagar bambu (clutter kampung)
    const bamboo = M("ep30bamboo", "#b8a468");
    for (const jx of [x, x + 2.1]) box(b, bamboo, jx - 0.035, y, z - 0.035, jx + 0.035, y + 2.0, z + 0.035);
    box(b, M("ep30wire", "#2e2c2a"), x, y + 1.93, z - 0.02, x + 2.1, y + 1.96, z + 0.01);
    ["#c25a7a", "#5a8fc2", "#e8e2d2", "#3fae6a"].forEach((cc, i) => {
      const cx = x + 0.22 + i * 0.44, ch = 0.6 + (i % 3) * 0.13;
      box(b, MT("ep30cloth" + i, fabricTex("ep30clothF" + i, cc, "40,40,50")), cx, y + 1.93 - ch, z - 0.04, cx + 0.36, y + 1.93, z + 0.02);
    });
    const wood = MT("ep30wood", barkTex());
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - (r === 2 ? 1 : 0); i++) {
      const log = new THREE.CylinderGeometry(0.09, 0.09, 0.95, 8);
      b.add(log, wood, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x + 2.75 + i * 0.2, y + 0.1 + r * 0.17, z + 0.5));
    }
    for (const [px, pz, ps] of [[x + 0.3, z + 0.85, 1], [x + 0.85, z + 0.95, 0.75]] as const) {
      const pot = new THREE.CylinderGeometry(0.17 * ps, 0.23 * ps, 0.4 * ps, 12);
      b.add(pot, M("ep30pot", "#a85f3f"), new THREE.Matrix4().makeTranslation(px, y + 0.2 * ps, pz));
      this.bush(b, px, y + 0.32 * ps, pz, 0.55 * ps, "#7d9a6a");
    }
  }
  private fence(b: Batch, x0: number, x1: number, y: number, z: number) {
    const bamboo = M("ep30bamboo", "#b8a468");
    for (let x = x0; x <= x1; x += 0.85) box(b, bamboo, x - 0.04, y, z - 0.04, x + 0.04, y + 0.85, z + 0.04);
    box(b, bamboo, x0, y + 0.68, z - 0.03, x1, y + 0.74, z + 0.03);
    box(b, bamboo, x0, y + 0.34, z - 0.03, x1, y + 0.4, z + 0.03);
  }

  /** kerucut Merapi latar: lereng abu-cokelat beralur, kawah, asap tipis */
  private merapi(b: Batch, x: number, z: number, r: number, h: number) {
    const slope = lam("ep30merapi", () => ({ map: soilTex("ep30merapiT", "#7d7468"), color: "#b9b2a4" }));
    const cone = new THREE.ConeGeometry(r, h, 36, 6, true);
    const pos = cone.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      const a = Math.atan2(pz, px), k = 1 + Math.sin(a * 9 + py * 0.14) * 0.035 + Math.sin(a * 23) * 0.018;
      pos.setX(i, px * k); pos.setZ(i, pz * k);
    }
    cone.computeVertexNormals();
    b.add(cone, slope, new THREE.Matrix4().makeTranslation(x, h / 2 - 1.2, z));
    const crater = new THREE.CylinderGeometry(r * 0.13, r * 0.2, h * 0.07, 20, 1, true);
    b.add(crater, M("ep30crater", "#6b6156"), new THREE.Matrix4().makeTranslation(x, h - 1.25, z));
    // vegetasi hijau di kaki gunung
    const skirt = new THREE.ConeGeometry(r * 1.04, h * 0.34, 36, 1, true);
    b.add(skirt, lam("ep30skirt", () => ({ map: grassTex2(), color: "#8b9a76" })),
      new THREE.Matrix4().makeTranslation(x, h * 0.17 - 1.2, z));
  }

  /** barang rak warung 3D: kotak/kaleng/botol warna redup berderet rapat.
   *  Slot tertentu dikosongkan (gapX) supaya barang fx yang diambil tidak dobel. */
  private shelfGoods(b: Batch, y: number, z: number, seed: number) {
    const cols = ["#b5653f", "#5d7a3a", "#c2a24a", "#7a94a8", "#a84a5a", "#e2d8c2", "#3f7a6e", "#d9c8a8", "#8c6a3a", "#5a8fc2"];
    let x = -3.55;
    let i = 0;
    while (x < 3.4) {
      const w = 0.24 + ((i * 37 + seed * 13) % 10) / 55;
      const h = 0.3 + ((i * 53 + seed * 7) % 10) / 38;
      const col = cols[(i + seed) % cols.length];
      if ((i + seed) % 4 === 3) {
        const cyl = new THREE.CylinderGeometry(w * 0.42, w * 0.42, h, 12);
        b.add(cyl, M("ep30good" + col, col), new THREE.Matrix4().makeTranslation(x + w / 2, y + h / 2, z));
        const lid = new THREE.CylinderGeometry(w * 0.44, w * 0.44, 0.035, 12);
        b.add(lid, M("ep30lid", "#c9ccd2"), new THREE.Matrix4().makeTranslation(x + w / 2, y + h + 0.018, z));
      } else if ((i + seed) % 4 === 1) {
        const bot = new THREE.CylinderGeometry(w * 0.4, w * 0.44, h * 0.78, 12);
        b.add(bot, M("ep30good" + col, col), new THREE.Matrix4().makeTranslation(x + w / 2, y + h * 0.39, z));
        const neck = new THREE.CylinderGeometry(w * 0.16, w * 0.3, h * 0.26, 10);
        b.add(neck, M("ep30good" + col, col), new THREE.Matrix4().makeTranslation(x + w / 2, y + h * 0.9, z));
        const cap = new THREE.CylinderGeometry(w * 0.18, w * 0.18, 0.045, 10);
        b.add(cap, M("ep30cap", "#a84a3a"), new THREE.Matrix4().makeTranslation(x + w / 2, y + h * 1.04, z));
      } else {
        box(b, M("ep30good" + col, col), x, y, z - 0.14, x + w, y + h, z + 0.14);
        if ((i + seed) % 3) box(b, M("ep30goodBand", "#f0e8d8"), x + w * 0.22, y + h * 0.3, z + 0.135, x + w * 0.78, y + h * 0.68, z + 0.15);
      }
      x += w + 0.045;
      i++;
    }
  }

  /** interior warung terbuka: rak penuh, counter, lantai keramik, teras,
   *  halaman depan. Kursi kosong di belakang counter = tidak ada penjaga. */
  private buildWarung() {
    const b = new Batch();
    const roofM = lam("ep30roof", () => ({ map: roofTex2(), color: "#c9b69c", side: THREE.DoubleSide }));
    const wood = MT("ep30wood", barkTex());
    const woodDark = M("ep30woodDark", "#6e4f36");
    // halaman + path depan warung
    b.add(quad(V(-46, -0.06, 34), V(46, -0.06, 34), V(46, -0.06, -30), V(-46, -0.06, -30), 16, 12),
      lam("ep30grass", () => ({ map: grassTex2() })));
    b.add(quad(V(-0.8, 0.0, 9.0), V(0.8, 0.0, 9.0), V(1.05, 0.0, 3.1), V(-1.05, 0.0, 3.1), 1, 4),
      lam("ep30path", () => ({ map: soilTex("ep30pathT", "#a8895e") })));
    // lantai keramik warung + teras beton
    b.add(quad(V(-4.7, 0.02, 3.3), V(4.7, 0.02, 3.3), V(4.7, 0.02, -1.7), V(-4.7, 0.02, -1.7), 4, 2),
      MT("ep30floor", ceramicTex("ep30floorT", "#d8cdb4", "#b8c0b2")));
    box(b, MT("ep30terrace", concreteTex("ep30terraceT")), -4.7, -0.04, 3.3, 4.7, 0.02, 4.1);
    // dinding belakang plester bercak + dinding samping sebagian
    box(b, MT("ep30wall", plasterTex("ep30wallP", "#e6d9bc", "170,148,108")), -4.7, 0, -1.85, 4.7, 3.55, -1.6);
    box(b, MT("ep30wallL", plasterTex("ep30wallLP", "#ddd0b2", "170,148,108")), -4.7, 0, -1.7, -4.45, 3.55, 2.4);
    box(b, MT("ep30wallR", plasterTex("ep30wallRP", "#e0d2ae", "170,148,108")), 4.45, 0, -1.7, 4.7, 3.55, 2.4);
    // jendela samping kiri berbingkai kayu + kaca
    box(b, M("ep30frame", "#7a4b2a"), -4.48, 1.5, 0.5, -4.42, 2.6, 1.7);
    box(b, MT("ep30glass", glassTex("ep30glassT", "#cfe6f2", "#7fb8d8")), -4.46, 1.62, 0.62, -4.4, 2.48, 1.58);
    // rak kayu 3 tingkat menempel dinding belakang + barang penuh
    for (const [ry, seed] of [[1.08, 1], [1.72, 4], [2.36, 7]] as const) {
      box(b, wood, -3.75, ry, -1.42, 3.75, ry + 0.07, -0.92);
      this.shelfGoods(b, ry + 0.07, -1.16, seed);
    }
    for (const sx of [-3.75, -1.28, 1.28, 3.68]) box(b, woodDark, sx, 0.35, -1.4, sx + 0.09, 2.95, -0.96);
    box(b, wood, -3.75, 2.95, -1.42, 3.75, 3.03, -0.92);
    // karung beras/gula di bawah rak + peti
    for (const [sx, col] of [[-3.2, "#c9b18a"], [-2.45, "#d8c8a8"], [2.6, "#c9b18a"], [3.3, "#b8c4a8"]] as const) {
      const sackG = new THREE.SphereGeometry(0.42, 14, 11);
      b.add(sackG, M("ep30sack" + col, col), new THREE.Matrix4().compose(V(sx, 0.34, -1.12), new THREE.Quaternion(), V(0.82, 0.92, 0.7)));
      const neck = new THREE.CylinderGeometry(0.13, 0.2, 0.22, 10);
      b.add(neck, M("ep30sackNeck", "#a8895e"), new THREE.Matrix4().makeTranslation(sx, 0.78, -1.12));
    }
    // meja counter kayu: permukaan y0.92, panel depan papan vertikal
    box(b, wood, -2.65, 0.84, 0.5, 2.65, 0.92, 1.3);
    box(b, MT("ep30counterFront", fabricTex("ep30counterF", "#8a6a48", "52,36,22")), -2.6, 0.06, 1.18, 2.6, 0.84, 1.3);
    for (const lx of [-2.55, 2.4]) box(b, woodDark, lx, 0, 0.56, lx + 0.16, 0.86, 1.24);
    for (let px = -2.35; px <= 2.35; px += 0.59) box(b, woodDark, px, 0.1, 1.29, px + 0.07, 0.8, 1.34);
    box(b, woodDark, -2.62, 0.78, 1.28, 2.62, 0.86, 1.35);
    // kursi kosong belakang counter (penjaga tidak ada)
    box(b, wood, 0.15, 0.46, -0.28, 0.75, 0.54, 0.22);
    box(b, wood, 0.15, 0.54, -0.34, 0.75, 1.42, -0.24);
    box(b, woodDark, 0.15, 1.3, -0.35, 0.75, 1.42, -0.23);
    for (const [lx, lz] of [[0.2, -0.2], [0.58, -0.2], [0.2, 0.1], [0.58, 0.1]] as const)
      box(b, woodDark, lx, 0, lz, lx + 0.09, 0.48, lz + 0.09);
    // plafon papan kayu (sisi bawah atap bukan genteng)
    b.add(quad(V(-4.7, 3.52, 3.0), V(4.7, 3.52, 3.0), V(4.7, 3.52, -1.7), V(-4.7, 3.52, -1.7), 5, 2.5),
      lam("ep30ceiling", () => ({ map: barkTex(), color: "#d8c4a4", side: THREE.DoubleSide })));
    // balok atap + genteng overhang depan + tiang teras
    for (const bx of [-3.4, -1.15, 1.15, 3.4]) box(b, woodDark, bx - 0.07, 3.34, -1.6, bx + 0.07, 3.48, 2.55);
    b.add(quad(V(-5.3, 3.62, 3.25), V(5.3, 3.62, 3.25), V(5.3, 4.55, -0.6), V(-5.3, 4.55, -0.6), 5.5, 2.2), roofM);
    b.add(quad(V(5.3, 3.62, -3.4), V(-5.3, 3.62, -3.4), V(-5.3, 4.55, -0.6), V(5.3, 4.55, -0.6), 5.5, 2.2), roofM);
    for (const px of [-3.4, 3.4]) {
      const post = new THREE.CylinderGeometry(0.085, 0.095, 3.62, 10);
      b.add(post, wood, new THREE.Matrix4().makeTranslation(px, 1.81, 2.75));
    }
    // lampu gantung tengah (menyala malam: glow fx di cast)
    const cord = new THREE.CylinderGeometry(0.014, 0.014, 0.75, 6);
    b.add(cord, M("ep30cord", "#3a3a3a"), new THREE.Matrix4().makeTranslation(0.4, 3.2, 0.9));
    const shade = new THREE.ConeGeometry(0.34, 0.28, 18, 1, true);
    b.add(shade, M("ep30shade", "#4c6e5c"), new THREE.Matrix4().makeTranslation(0.4, 2.78, 0.9));
    const bulb = new THREE.SphereGeometry(0.075, 12, 10);
    b.add(bulb, M("ep30bulb", "#fff2c8"), new THREE.Matrix4().makeTranslation(0.4, 2.68, 0.9));
    // clutter: peti, galon, sapu, pot tanaman, jemuran samping
    box(b, wood, -3.9, 0, 1.9, -3.15, 0.62, 2.6);
    box(b, wood, -3.8, 0.62, 2.0, -3.25, 1.08, 2.5);
    for (const gx of [3.55, 4.05]) {
      const galon = new THREE.CylinderGeometry(0.17, 0.19, 0.52, 14);
      b.add(galon, M("ep30galon", "#9fc4d8"), new THREE.Matrix4().makeTranslation(gx, 0.26, 2.15));
      const neck = new THREE.CylinderGeometry(0.055, 0.09, 0.14, 10);
      b.add(neck, M("ep30galon", "#9fc4d8"), new THREE.Matrix4().makeTranslation(gx, 0.59, 2.15));
    }
    this.clutter(b, 5.6, 0, 1.2);
    this.clutter(b, -8.6, 0, 0.6);
    this.bush(b, -5.3, 0, 3.6, 1.25);
    this.bush(b, 5.4, 0, 3.8, 1.35);
    this.bush(b, -4.9, 0, 5.6, 1.0, "#8b9a76");
    this.bush(b, 5.0, 0, 5.9, 1.05, "#8b9a76");
    this.fence(b, -8.5, -4.9, 0, 4.6);
    this.fence(b, 4.9, 8.5, 0, 4.6);
    this.tallTree(b, -7.2, 0, -0.5, 1.25);
    this.tallTree(b, 7.6, 0, -0.8, 1.35);
    this.banana(b, -6.1, 2.2, 1.1);
    this.banana(b, 6.4, 2.5, 1.15);
    // rumah tetangga genteng lumut jauh samping-belakang + Merapi mengintip
    this.house(b, -11.5, -6.5, 6.2, "#e8d8b4", roofM, 0);
    this.house(b, 11.8, -6.8, 6.4, "#dcc8a0", roofM, 0);
    this.merapi(b, -20, -82, 36, 29);
    b.build(this.warung);
    this.clouds(this.warung);
  }

  /** kampung lereng Merapi: warung terbuka tengah, rumah genteng lumut,
   *  path, halaman rumput desaturasi, kerucut Merapi besar latar */
  private buildKampung() {
    const b = new Batch();
    const roofM = lam("ep30roof", () => ({ map: roofTex2(), color: "#c9b69c", side: THREE.DoubleSide }));
    const wood = MT("ep30wood", barkTex());
    b.add(quad(V(-60, -0.06, 40), V(60, -0.06, 40), V(60, -0.06, -46), V(-60, -0.06, -46), 20, 14),
      lam("ep30grassK", () => ({ map: grassTex2() })));
    // teras lereng naik ke belakang
    const terrace = lam("ep30terrace", () => ({ map: grassTex2(), color: "#c2c8a8" }));
    const retain = lam("ep30retain", () => ({ map: soilTex("ep30retainT", "#7a5c3c") }));
    const steps: [number, number, number][] = [[0.5, -7.5, -5.0], [1.05, -11, -7.5], [1.6, -15, -11]];
    for (const [y, z0, z1] of steps) {
      box(b, terrace, -34, 0, z0, 34, y, z1);
      box(b, retain, -34, y - 0.34, z1 - 0.04, 34, y, z1 + 0.06);
    }
    this.merapi(b, -15, -88, 40, 32);
    for (const [hx, hz, hr, hc] of [[-34, -38, 18, "#6e8f68"], [30, -36, 17, "#64846a"]] as const) {
      const hill = new THREE.SphereGeometry(hr, 20, 12);
      b.add(hill, M("ep30hill" + hc, hc), new THREE.Matrix4().compose(V(hx, -hr * 0.6, hz), new THREE.Quaternion(), V(1.35, 0.62, 1)));
    }
    // warung terbuka tengah: dinding belakang, rak hint, counter, atap genteng
    box(b, MT("ep30wallK", plasterTex("ep30wallKP", "#e6d9bc", "170,148,108")), -3.4, 0, -4.6, 3.4, 3.1, -4.35);
    box(b, MT("ep30wallKL", plasterTex("ep30wallKLP", "#ddd0b2", "170,148,108")), -3.4, 0, -4.5, -3.18, 3.1, -1.6);
    box(b, MT("ep30wallKR", plasterTex("ep30wallKRP", "#e0d2ae", "170,148,108")), 3.18, 0, -4.5, 3.4, 3.1, -1.6);
    for (const [ry, seed] of [[1.15, 2], [1.78, 5], [2.41, 8]] as const) {
      box(b, wood, -3.0, ry, -4.32, 3.0, ry + 0.07, -3.95);
      this.shelfGoods(b, ry + 0.07, -4.14, seed);
    }
    box(b, wood, -2.5, 0.8, -2.35, 2.5, 0.88, -1.7);
    box(b, MT("ep30counterFrontK", fabricTex("ep30counterFK", "#8a6a48", "52,36,22")), -2.45, 0.05, -1.82, 2.45, 0.8, -1.7);
    b.add(quad(V(-4.1, 3.3, -1.15), V(4.1, 3.3, -1.15), V(4.1, 4.35, -3.6), V(-4.1, 4.35, -3.6), 4.5, 1.7), roofM);
    b.add(quad(V(4.1, 3.3, -6.0), V(-4.1, 3.3, -6.0), V(-4.1, 4.35, -3.6), V(4.1, 4.35, -3.6), 4.5, 1.7), roofM);
    for (const px of [-3.05, 3.05]) {
      const post = new THREE.CylinderGeometry(0.08, 0.09, 3.3, 10);
      b.add(post, wood, new THREE.Matrix4().makeTranslation(px, 1.65, -1.45));
    }
    b.add(quad(V(-3.6, 0.02, 0.6), V(3.6, 0.02, 0.6), V(3.6, 0.02, -4.6), V(-3.6, 0.02, -4.6), 3, 2),
      MT("ep30floorK", ceramicTex("ep30floorKT", "#d8cdb4", "#b8c0b2")));
    // rumah tetangga + clutter + pohon
    this.house(b, -8.6, -5.6, 6.0, "#e8d8b4", roofM, 0.5);
    this.house(b, 8.8, -5.9, 6.2, "#dcc8a0", roofM, 0.5);
    this.house(b, -14.5, -9.5, 6.4, "#e4d0ac", roofM, 1.05);
    this.house(b, 14.8, -9.8, 6.2, "#d8c4a8", roofM, 1.05);
    this.house(b, -5.5, -13.5, 6.0, "#e0cca6", roofM, 1.6);
    this.house(b, 6.5, -13.8, 6.4, "#e8d8b4", roofM, 1.6);
    this.clutter(b, -7.4, 0, -0.8);
    this.clutter(b, 5.2, 0, -0.6);
    this.tallTree(b, -5.9, 0, -2.6, 1.2);
    this.tallTree(b, 6.3, 0, -2.9, 1.3);
    this.tallTree(b, -11.5, 0.5, -4.2, 1.35);
    this.tallTree(b, 12.2, 0.5, -4.5, 1.4);
    this.banana(b, -4.7, 1.8, 1.1);
    this.banana(b, 4.9, 2.1, 1.15);
    this.bush(b, -4.3, 0, 0.9, 1.2);
    this.bush(b, 4.4, 0, 1.1, 1.25);
    this.bush(b, -6.8, 0, 3.4, 1.05, "#8b9a76");
    this.bush(b, 7.0, 0, 3.7, 1.1, "#8b9a76");
    this.fence(b, -9.5, -4.6, 0, 2.6);
    this.fence(b, 4.6, 9.5, 0, 2.6);
    // path tanah ke warung + petak kebun samping
    b.add(quad(V(-0.85, 0.012, 15), V(0.85, 0.012, 15), V(0.95, 0.012, 0.4), V(-0.95, 0.012, 0.4), 1, 6),
      lam("ep30pathK", () => ({ map: soilTex("ep30pathKT", "#a8895e") })));
    const bedSoil = lam("ep30bed", () => ({ map: soilTex("ep30bedT", "#5f4630") }));
    const crop = lam("ep30crop", () => ({ map: leafTex(), color: "#9ab87a" }));
    for (const side of [-1, 1]) for (let r = 0; r < 3; r++) {
      const z = 3.6 + r * 1.7, x0 = side < 0 ? -8.6 : 5.4, x1 = side < 0 ? -5.4 : 8.6;
      box(b, bedSoil, x0, 0, z, x1, 0.2, z + 1.15);
      for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) {
        const g = new THREE.SphereGeometry(0.17, 9, 7);
        b.add(g, crop, new THREE.Matrix4().compose(V(x0 + 0.35 + i * 0.34, 0.32, z + 0.32 + j * 0.52), new THREE.Quaternion(), V(1.2, 0.75, 1)));
      }
    }
    const pole = M("ep30pole", "#8a8378");
    for (const px of [-10.5, 11.5]) {
      box(b, pole, px - 0.09, 0, -2.2, px + 0.09, 6.2, -2.02);
      box(b, pole, px - 0.8, 5.7, -2.16, px + 0.8, 5.82, -2.06);
    }
    b.build(this.kampung);
    this.clouds(this.kampung);
  }

  /** ladang lereng: teras kebun, baris tanaman, gubuk, Merapi latar */
  private buildLadang() {
    const b = new Batch();
    const roofM = lam("ep30roof", () => ({ map: roofTex2(), color: "#c9b69c", side: THREE.DoubleSide }));
    b.add(quad(V(-56, -0.06, 38), V(56, -0.06, 38), V(56, -0.06, -42), V(-56, -0.06, -42), 18, 13),
      lam("ep30grassL", () => ({ map: grassTex2(), color: "#c8d0ac" })));
    const terrace = lam("ep30terraceL", () => ({ map: grassTex2(), color: "#b4c096" }));
    const retain = lam("ep30retain", () => ({ map: soilTex("ep30retainT", "#7a5c3c") }));
    const steps: [number, number, number][] = [[0.5, -3.2, -1.0], [1.0, -6.2, -3.2], [1.5, -9.4, -6.2], [2.0, -13, -9.4]];
    for (const [y, z0, z1] of steps) {
      box(b, terrace, -30, 0, z0, 30, y, z1);
      box(b, retain, -30, y - 0.34, z1 - 0.04, 30, y, z1 + 0.06);
    }
    this.merapi(b, 16, -84, 38, 30);
    // baris tanaman kebun di lahan depan + teras
    const bedSoil = lam("ep30bed", () => ({ map: soilTex("ep30bedT", "#5f4630") }));
    const crop = lam("ep30crop", () => ({ map: leafTex(), color: "#9ab87a" }));
    const crop2 = lam("ep30crop2", () => ({ map: leafTex(), color: "#7d9a62" }));
    const bedRow = (x0: number, x1: number, y: number, z: number) => {
      box(b, bedSoil, x0, y, z, x1, y + 0.2, z + 1.05);
      for (let x = x0 + 0.3; x < x1 - 0.1; x += 0.42) for (let j = 0; j < 2; j++) {
        const g = new THREE.SphereGeometry(0.18, 9, 7);
        b.add(g, (Math.round(x * 10) + j) % 2 ? crop : crop2,
          new THREE.Matrix4().compose(V(x, y + 0.34, z + 0.3 + j * 0.48), new THREE.Quaternion(), V(1.25, 0.78, 1)));
      }
    };
    bedRow(-7.5, -2.2, 0, 2.6); bedRow(1.6, 7.2, 0, 2.6);
    bedRow(-8.5, -1.5, 0.5, -2.5); bedRow(1.2, 8.2, 0.5, -2.5);
    bedRow(-9.5, 0.5, 1.0, -5.4); bedRow(2.2, 9.5, 1.0, -5.4);
    bedRow(-10, 10, 1.5, -8.6);
    // gubuk ladang + rumah jauh + pohon
    this.house(b, -6.8, -8.2, 5.2, "#dcc8a0", roofM, 1.0);
    this.house(b, 8.2, -11.5, 6.0, "#e8d8b4", roofM, 1.5);
    this.tallTree(b, -4.6, 0, 0.4, 1.2);
    this.tallTree(b, 5.4, 0.5, -2.0, 1.3);
    this.tallTree(b, -9.8, 1.0, -5.8, 1.35);
    this.banana(b, 3.8, 0.8, 1.15);
    this.banana(b, -3.2, 4.6, 1.05);
    this.bush(b, -6.4, 0, 5.2, 1.15);
    this.bush(b, 6.6, 0, 5.5, 1.2, "#8b9a76");
    this.fence(b, -8, -3.4, 0, 5.8);
    this.fence(b, 3.6, 8.2, 0, 5.8);
    b.add(quad(V(-1.1, 0.012, 14), V(1.1, 0.012, 14), V(0.85, 0.012, -0.8), V(-0.85, 0.012, -0.8), 1, 6),
      lam("ep30pathL", () => ({ map: soilTex("ep30pathLT", "#a8895e") })));
    b.build(this.ladang);
    this.clouds(this.ladang);
  }

  /** kandang sapi: atap genteng tiang kayu, pagar bambu, jerami, rumput */
  private buildKandang() {
    const b = new Batch();
    const roofM = lam("ep30roof", () => ({ map: roofTex2(), color: "#c9b69c", side: THREE.DoubleSide }));
    const wood = MT("ep30wood", barkTex());
    const woodDark = M("ep30woodDark", "#6e4f36");
    b.add(quad(V(-52, -0.06, 38), V(52, -0.06, 38), V(52, -0.06, -40), V(-52, -0.06, -40), 18, 13),
      lam("ep30grassS", () => ({ map: grassTex2() })));
    this.merapi(b, -24, -82, 36, 28);
    // lantai tanah kandang
    b.add(quad(V(-4.6, 0.015, 2.6), V(3.4, 0.015, 2.6), V(3.4, 0.015, -2.8), V(-4.6, 0.015, -2.8), 3, 2),
      lam("ep30dirtS", () => ({ map: soilTex("ep30dirtST", "#8a7050") })));
    // tiang + atap kandang miring
    for (const [px, pz] of [[-4.3, -2.4], [-0.6, -2.4], [3.1, -2.4], [-4.3, 2.2], [-0.6, 2.2], [3.1, 2.2]] as const) {
      const post = new THREE.CylinderGeometry(0.09, 0.1, 3.1, 10);
      b.add(post, wood, new THREE.Matrix4().makeTranslation(px, 1.55, pz));
    }
    b.add(quad(V(-5.1, 3.35, 3.0), V(3.9, 3.35, 3.0), V(3.9, 4.15, -1.2), V(-5.1, 4.15, -1.2), 5, 2.4), roofM);
    b.add(quad(V(3.9, 3.35, -3.4), V(-5.1, 3.35, -3.4), V(-5.1, 4.15, -1.2), V(3.9, 4.15, -1.2), 5, 2.4), roofM);
    // dinding belakang papan + palung pakan
    box(b, MT("ep30shedWall", fabricTex("ep30shedF", "#9a7c56", "70,52,34")), -4.5, 0, -2.75, 3.3, 2.5, -2.55);
    box(b, wood, -3.9, 0.42, -2.1, 2.7, 0.62, -1.55);
    for (const lx of [-3.7, 2.4]) box(b, woodDark, lx, 0, -2.05, lx + 0.14, 0.44, -1.6);
    // jerami di palung + tumpukan jerami samping
    const hay = M("ep30hay", "#c9b06a");
    for (let i = 0; i < 9; i++) {
      const g = new THREE.SphereGeometry(0.34, 10, 8);
      b.add(g, hay, new THREE.Matrix4().compose(V(-3.5 + i * 0.72, 0.66, -1.82), new THREE.Quaternion(), V(1.25, 0.5, 0.8)));
    }
    for (const [hx, hz, hs] of [[4.6, -0.6, 1.15], [5.5, 0.7, 0.9]] as const) {
      const g = new THREE.ConeGeometry(0.95 * hs, 1.5 * hs, 14);
      b.add(g, lam("ep30haystack", () => ({ map: thatchTex(), color: "#d8c090" })), new THREE.Matrix4().makeTranslation(hx, 0.75 * hs, hz));
    }
    // pagar bambu keliling depan/samping (celah gerbang tengah)
    this.fence(b, -5.2, -1.4, 0, 3.1);
    this.fence(b, 1.6, 5.6, 0, 3.1);
    this.fence(b, -5.2, -5.2, 0, 3.1);
    // ember + karung pakan
    const pail = new THREE.CylinderGeometry(0.24, 0.19, 0.42, 14, 1, true);
    b.add(pail, M("ep30pail", "#5a8fc2"), new THREE.Matrix4().makeTranslation(3.9, 0.21, 2.5));
    const sackG = new THREE.SphereGeometry(0.42, 14, 11);
    b.add(sackG, M("ep30sackFeed", "#b8c4a8"), new THREE.Matrix4().compose(V(-4.9, 0.34, 1.4), new THREE.Quaternion(), V(0.82, 0.92, 0.7)));
    this.house(b, 9.5, -7.5, 6.0, "#e8d8b4", roofM, 0);
    this.house(b, -11, -8.5, 6.2, "#dcc8a0", roofM, 0);
    this.tallTree(b, -7.4, 0, -1.5, 1.3);
    this.tallTree(b, 7.8, 0, -2.2, 1.25);
    this.banana(b, 6.2, 2.4, 1.1);
    this.bush(b, -6.2, 0, 3.8, 1.2);
    this.bush(b, 6.8, 0, 4.2, 1.15, "#8b9a76");
    this.clutter(b, -9.8, 0, 0.8);
    b.build(this.kandang);
    this.clouds(this.kandang);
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
    this.warung.visible = setName === "warung";
    this.kampung.visible = setName === "kampung";
    this.ladang.visible = setName === "ladang";
    this.kandang.visible = setName === "kandang";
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

void sawahTex; void sandTex; void asphaltTex; void seaTex;
