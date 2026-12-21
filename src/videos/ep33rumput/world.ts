// Dunia Ep.33 tikungan kampung Seram: jalan melengkung, got, semak tinggi
// progresif lebat->sedang->bersih, patok + chevron, rumah/palma, bukit.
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
const grassTex2 = () => rep(ctex("ep32grass2", 1024, 1024, (g, r) => {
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
const roofTex2 = () => rep(ctex("ep32roof2", 1024, 1024, (g, r) => {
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
const leafTex = () => rep(ctex("ep32leafT", 512, 512, (g, r) => {
  g.fillStyle = "#4d7a44"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = r() * 512, y = r() * 512, a = r() * Math.PI, l = 16 + r() * 26;
    g.strokeStyle = `rgba(${60 + r() * 60 | 0},${120 + r() * 70 | 0},${55 + r() * 40 | 0},0.75)`; g.lineWidth = 5 + r() * 5; g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5); g.stroke();
  }
}), 2, 2);
const barkTex = () => rep(ctex("ep32bark", 256, 512, (g, r) => {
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
const asphaltTex = () => rep(ctex("ep32asphalt", 512, 512, (g, r) => {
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
const sawahTex = () => rep(ctex("ep32sawah", 1024, 1024, (g, r) => {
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
const sandTex = () => rep(ctex("ep32sand", 512, 512, (g, r) => {
  g.fillStyle = "#c9b18a"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) { const v = 160 + r() * 70 | 0; g.fillStyle = `rgba(${v},${v - 22},${v - 58},${0.2 + r() * 0.25})`; g.fillRect(r() * 512, r() * 512, 3, 2); }
  for (let i = 0; i < 18; i++) { g.fillStyle = "rgba(140,116,80,0.16)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 24 + r() * 60, 10 + r() * 22, r() * 3, 0, 7); g.fill(); }
}), 4, 2);
const seaTex = () => rep(ctex("ep32sea", 1024, 512, (g, r) => {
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
const thatchTex = () => rep(ctex("ep32thatch", 512, 512, (g, r) => {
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
  private sets: Record<string, THREE.Group> = {};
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
    for (const n of ["kampung","jalan","gang","pasar","kebun","teras","taman","tikLebat","tikLebatB","tikSedang","tikBersih","tikGot"]) {
      this.sets[n] = new THREE.Group(); R.add(this.sets[n]);
    }
    this.buildJalan(); this.buildKampung(); this.buildLoc("gang"); this.buildLoc("pasar"); this.buildLoc("kebun"); this.buildLoc("teras"); this.buildLoc("taman");
    this.buildTikungan("tikLebat", 1.0);
    this.buildTikungan("tikLebatB", 0.92);
    this.buildTikungan("tikSedang", 0.55);
    this.buildTikungan("tikBersih", 0.15);
    this.buildTikungan("tikGot", 1.0, true);
  }

  private house(b: Batch, x: number, z: number, w: number, col: string, roofM: THREE.Material, yb = 0) {
    const facade = MT("ep32fac" + col, plasterTex("ep32facP" + col, col, "170,148,108"));
    const frame = M("ep32frame", "#7a4b2a"), teal = M("ep32teal", "#2f7a72");
    box(b, facade, x - w / 2, yb, z - 1.9, x + w / 2, yb + 2.9, z + 1.3);
    b.add(quad(V(x - w / 2 - 0.45, yb + 2.9, z + 1.75), V(x + w / 2 + 0.45, yb + 2.9, z + 1.75), V(x + w / 2 + 0.45, yb + 4.35, z - 0.3), V(x - w / 2 - 0.45, yb + 4.35, z - 0.3), 4.2, 1.35), roofM);
    b.add(quad(V(x + w / 2 + 0.45, yb + 2.9, z - 2.35), V(x - w / 2 - 0.45, yb + 2.9, z - 2.35), V(x - w / 2 - 0.45, yb + 4.35, z - 0.3), V(x + w / 2 + 0.45, yb + 4.35, z - 0.3), 4.2, 1.35), roofM);
    box(b, teal, x - 1.25, yb, z + 1.3, x - 0.45, yb + 2.1, z + 1.4);
    box(b, frame, x + 0.45, yb + 1.15, z + 1.3, x + 1.55, yb + 2.3, z + 1.38);
    box(b, MT("ep32glass", glassTex("ep32glassT", "#cfe6f2", "#7fb8d8")), x + 0.55, yb + 1.25, z + 1.36, x + 1.45, yb + 2.2, z + 1.42);
  }
  private banana(b: Batch, x: number, z: number, s: number) {
    const stem = new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 1.9 * s, 10);
    b.add(stem, M("ep32banana", "#7d9a5e"), new THREE.Matrix4().makeTranslation(x, 0.95 * s, z));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leafG = new THREE.PlaneGeometry(1.7 * s, 0.34 * s, 6, 1);
      const pos = leafG.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) { const lx = pos.getX(v); pos.setY(v, pos.getY(v) - Math.max(0, lx) * Math.max(0, lx) * 0.32); }
      leafG.computeVertexNormals();
      const m4 = new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(0.5));
      m4.setPosition(x + Math.cos(a) * 0.75 * s, 2.05 * s, z + Math.sin(a) * 0.75 * s);
      b.add(leafG, MT("ep32banleaf", leafTex()), m4);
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
    const leaf = lam("ep32hedge" + tint, () => ({ map: leafTex(), color: tint }));
    for (const [ox, oy, oz, orr] of [[0, 0.3, 0, 0.34], [0.38, 0.22, 0.1, 0.26], [-0.36, 0.24, -0.08, 0.28], [0.14, 0.46, -0.14, 0.24], [-0.16, 0.42, 0.16, 0.22]] as const) {
      const g = new THREE.SphereGeometry(orr * s, 10, 8);
      b.add(g, leaf, new THREE.Matrix4().compose(V(x + ox * s, y + oy * s, z + oz * s), new THREE.Quaternion(), V(1.35, 0.6, 0.95)));
    }
  }
  /** pohon keras tinggi: batang + tajuk berlapis pipih (agroforestri) */
  private tallTree(b: Batch, x: number, y: number, z: number, s: number) {
    const trunk = MT("ep32trunk", barkTex());
    const leaf = lam("ep32leaf", () => ({ map: leafTex(), color: "#ccd4be" })), leaf2 = M("ep32leaf2", "#71855f");
    const tg = new THREE.CylinderGeometry(0.1 * s, 0.17 * s, 3.4 * s, 9);
    b.add(tg, trunk, new THREE.Matrix4().makeTranslation(x, y + 1.7 * s, z));
    for (const [ox, oy, oz, orr] of [[0, 4.05, 0, 0.92], [0.78, 3.62, 0.26, 0.66], [-0.74, 3.7, -0.2, 0.7], [0.26, 4.55, -0.16, 0.62], [-0.38, 3.42, 0.4, 0.55], [0.55, 4.3, 0.34, 0.52]] as const) {
      const g = new THREE.SphereGeometry(orr * s, 12, 9);
      b.add(g, (ox + oy) % 2 ? leaf : leaf2, new THREE.Matrix4().compose(V(x + ox * s, y + oy * s, z + oz * s), new THREE.Quaternion(), V(1.25, 0.68, 1)));
    }
    const sh = M("ep32contact", "#4c5a3e");
    b.add(jaggedDisc(1.15 * s, x * 3 + z), sh, new THREE.Matrix4().compose(V(x + 0.4 * s, y + 0.015, z + 0.2 * s), new THREE.Quaternion(), V(1.3, 1, 0.8)));
  }
  private clutter(b: Batch, x: number, y: number, z: number) {
    // jemuran + kayu bakar + pot + pagar bambu (clutter kampung)
    const bamboo = M("ep32bamboo", "#b8a468");
    for (const jx of [x, x + 2.1]) box(b, bamboo, jx - 0.035, y, z - 0.035, jx + 0.035, y + 2.0, z + 0.035);
    box(b, M("ep32wire", "#2e2c2a"), x, y + 1.93, z - 0.02, x + 2.1, y + 1.96, z + 0.01);
    ["#c25a7a", "#5a8fc2", "#e8e2d2", "#3fae6a"].forEach((cc, i) => {
      const cx = x + 0.22 + i * 0.44, ch = 0.6 + (i % 3) * 0.13;
      box(b, MT("ep32cloth" + i, fabricTex("ep32clothF" + i, cc, "40,40,50")), cx, y + 1.93 - ch, z - 0.04, cx + 0.36, y + 1.93, z + 0.02);
    });
    const wood = MT("ep32wood", barkTex());
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - (r === 2 ? 1 : 0); i++) {
      const log = new THREE.CylinderGeometry(0.09, 0.09, 0.95, 8);
      b.add(log, wood, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x + 2.75 + i * 0.2, y + 0.1 + r * 0.17, z + 0.5));
    }
    for (const [px, pz, ps] of [[x + 0.3, z + 0.85, 1], [x + 0.85, z + 0.95, 0.75]] as const) {
      const pot = new THREE.CylinderGeometry(0.17 * ps, 0.23 * ps, 0.4 * ps, 12);
      b.add(pot, M("ep32pot", "#a85f3f"), new THREE.Matrix4().makeTranslation(px, y + 0.2 * ps, pz));
      this.bush(b, px, y + 0.32 * ps, pz, 0.55 * ps, "#7d9a6a");
    }
  }
  private fence(b: Batch, x0: number, x1: number, y: number, z: number) {
    const bamboo = M("ep32bamboo", "#b8a468");
    for (let x = x0; x <= x1; x += 0.85) box(b, bamboo, x - 0.04, y, z - 0.04, x + 0.04, y + 0.85, z + 0.04);
    box(b, bamboo, x0, y + 0.68, z - 0.03, x1, y + 0.74, z + 0.03);
    box(b, bamboo, x0, y + 0.34, z - 0.03, x1, y + 0.4, z + 0.03);
  }



  /** Gunungpati PEDALAMAN: bukit hijau berlapis + lembah kampung, NOL laut (v2) */
  private backdrop(b: Batch, _seaY = -0.4) {
    // lembah hijau jauh (pengganti bidang laut v1)
    b.add(quad(V(-110, -0.35, -30), V(110, -0.35, -30), V(110, -0.35, -140), V(-110, -0.35, -140), 8, 4),
      lam("ep32valley", () => ({ map: grassTex2(), color: "#7d9c66" })));
    // punggung bukit berlapis makin jauh makin pucat (lereng Gunungpati/Ungaran)
    for (const [hx, hz, hr, hc] of [
      [-30, -44, 20, "#5d7f52"], [28, -46, 22, "#55764e"], [0, -58, 30, "#64855c"],
      [-42, -70, 30, "#6f8f68"], [40, -74, 32, "#67855f"], [0, -92, 42, "#7c9a74"],
    ] as const) {
      const hill = new THREE.SphereGeometry(hr, 20, 12);
      b.add(hill, lam("ep32hill" + hc, () => ({ map: grassTex2(), color: hc })),
        new THREE.Matrix4().compose(V(hx, -hr * 0.58, hz), new THREE.Quaternion(), V(1.45, 0.66, 1)));
    }
    // gerombol pohon di lereng + atap kampung jauh di lembah
    for (let i = 0; i < 26; i++) {
      const tx = -34 + (i * 53 % 68), tz = -34 - (i * 29 % 26), ts = 1.6 + (i % 4) * 0.5;
      const g = new THREE.SphereGeometry(ts, 10, 8);
      b.add(g, lam("ep32slopeTree", () => ({ map: leafTex(), color: "#8aa678" })),
        new THREE.Matrix4().compose(V(tx, ts * 0.55, tz), new THREE.Quaternion(), V(1.3, 0.72, 1)));
    }
    const roofM = lam("ep32roofFar", () => ({ map: roofTex2(), color: "#c9b69c", side: THREE.DoubleSide }));
    for (let i = 0; i < 9; i++) {
      const hx2 = -26 + i * 6.4 + (i % 3) * 1.3, hz2 = -33 - (i % 4) * 3.2;
      if (Math.abs(hx2) < 5) continue; // jangan tutup jalan tengah
      this.house(b, hx2, hz2, 4.6, "#e0cca6", roofM, 0);
    }
  }
  /** pohon kelapa: batang miring beruas + pelepah melengkung + buah */
  private palm(b: Batch, x: number, z: number, s: number, lean = 0.14) {
    const trunk = MT("ep32trunk", barkTex());
    const tg = new THREE.CylinderGeometry(0.09 * s, 0.15 * s, 4.6 * s, 9);
    b.add(tg, trunk, new THREE.Matrix4().makeRotationZ(lean).setPosition(x + lean * 2.2 * s, 2.3 * s, z));
    const tx = x + lean * 4.4 * s, ty = 4.6 * s;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const leafG = new THREE.PlaneGeometry(2.3 * s, 0.3 * s, 6, 1);
      const pos = leafG.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) { const lx = pos.getX(v); pos.setY(v, pos.getY(v) - Math.max(0, lx) * Math.max(0, lx) * 0.34); }
      leafG.computeVertexNormals();
      const m4 = new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(0.42));
      m4.setPosition(tx + Math.cos(a) * 1.0 * s, ty + 0.15 * s, z + Math.sin(a) * 1.0 * s);
      b.add(leafG, lam("ep32palmleaf", () => ({ map: leafTex(), color: "#b9c8a2", side: THREE.DoubleSide })), m4);
    }
    for (let i = 0; i < 5; i++) {
      const g = new THREE.SphereGeometry(0.14 * s, 10, 8);
      b.add(g, M("ep32coco", "#7a8c4e"), new THREE.Matrix4().makeTranslation(tx + Math.cos(i * 2.4) * 0.22 * s, ty - 0.22 * s, z + Math.sin(i * 2.4) * 0.22 * s));
    }
    const sh = M("ep32contact", "#4c5a3e");
    b.add(jaggedDisc(1.2 * s, x * 3 + z), sh, new THREE.Matrix4().compose(V(x + 0.5 * s, 0.015, z + 0.25 * s), new THREE.Quaternion(), V(1.3, 1, 0.8)));
  }
  /** baileo: panggung kayu, tiang ukir, atap sirap sangat curam, tangga */
  private baileo(b: Batch, cx: number, cz: number, s = 1) {
    const wood = MT("ep32wood", barkTex()), woodDark = M("ep32woodDark", "#6e4f36");
    const thatch = lam("ep32thatch", () => ({ map: thatchTex(), color: "#c8b088", side: THREE.DoubleSide }));
    const pw = 8.6 * s, pd = 5.2 * s, py = 0.55 * s;
    box(b, wood, cx - pw / 2, py - 0.18 * s, cz - pd / 2, cx + pw / 2, py, cz + pd / 2);
    for (const px of [-pw / 2 + 0.4, -pw / 4, 0, pw / 4, pw / 2 - 0.4])
      for (const pz of [-pd / 2 + 0.4, pd / 2 - 0.4])
        box(b, woodDark, cx + px * s - 0.11 * s, 0, cz + pz * s - 0.11 * s, cx + px * s + 0.11 * s, py, cz + pz * s + 0.11 * s);
    // tiang utama depan/belakang + balok
    for (const px of [-3.6, -1.2, 1.2, 3.6]) for (const pz of [-2.1, 2.1]) {
      const post = new THREE.CylinderGeometry(0.13 * s, 0.16 * s, 3.1 * s, 10);
      b.add(post, wood, new THREE.Matrix4().makeTranslation(cx + px * s, py + 1.55 * s, cz + pz * s));
      box(b, M("ep32carve", "#8c3b2e"), cx + px * s - 0.17 * s, py + 0.5 * s, cz + pz * s - 0.17 * s, cx + px * s + 0.17 * s, py + 0.78 * s, cz + pz * s + 0.17 * s);
    }
    box(b, woodDark, cx - 4.0 * s, py + 3.0 * s, cz + 2.02 * s, cx + 4.0 * s, py + 3.22 * s, cz + 2.2 * s);
    box(b, woodDark, cx - 4.0 * s, py + 3.0 * s, cz - 2.2 * s, cx + 4.0 * s, py + 3.22 * s, cz - 2.02 * s);
    // dinding belakang papan + jendela kecil
    box(b, MT("ep32baileoWall", fabricTex("ep32baileoF", "#9a7c56", "70,52,34")), cx - 3.9 * s, py, cz - 2.35 * s, cx + 3.9 * s, py + 2.5 * s, cz - 2.15 * s);
    // atap curam dua bidang + bubungan
    const ry = py + 3.15 * s, top = py + 6.4 * s;
    b.add(quad(V(cx - 5.0 * s, ry, cz + 3.3 * s), V(cx + 5.0 * s, ry, cz + 3.3 * s), V(cx + 5.0 * s, top, cz), V(cx - 5.0 * s, top, cz), 5, 2.6), thatch);
    b.add(quad(V(cx + 5.0 * s, ry, cz - 3.3 * s), V(cx - 5.0 * s, ry, cz - 3.3 * s), V(cx - 5.0 * s, top, cz), V(cx + 5.0 * s, top, cz), 5, 2.6), thatch);
    box(b, woodDark, cx - 5.05 * s, top - 0.08 * s, cz - 0.14 * s, cx + 5.05 * s, top + 0.12 * s, cz + 0.14 * s);
    // tangga depan tengah
    for (let i = 0; i < 3; i++)
      box(b, wood, cx - 0.85 * s, (py / 3) * i, cz + pd / 2 + (2 - i) * 0.34 * s, cx + 0.85 * s, (py / 3) * (i + 1), cz + pd / 2 + (3 - i) * 0.34 * s);
    // lampu gantung + untaian lampu Natal di tepi atap depan (menyala malam)
    const bulbCols = ["#ffd98a", "#ff9a7a", "#a8e0a0", "#9ac8ff"];
    for (let i = 0; i < 13; i++) {
      const bx = cx - 4.5 * s + i * 0.75 * s, by = ry - 0.12 * s - Math.abs(Math.sin(i * 1.7)) * 0.16 * s;
      const g = new THREE.SphereGeometry(0.055 * s, 8, 6);
      b.add(g, M("ep32bulb" + (i % 4), bulbCols[i % 4]), new THREE.Matrix4().makeTranslation(bx, by, cz + 3.25 * s));
    }
  }
  /** deret batu teung: batu adat tegak tak beraturan di alas */
  // @ts-expect-error batu teung Ep31 tidak dipakai Ep32
  private batuTeung(b: Batch, cx: number, cz: number, n = 5, gap = 1.3) {
    const stone = lam("ep32stone", () => ({ map: soilTex("ep32stoneT", "#8d8578"), color: "#cfc8ba" }));
    const moss = M("ep32moss", "#5d7a4a");
    for (let i = 0; i < n; i++) {
      const x = cx + (i - (n - 1) / 2) * gap, h = 0.78 + ((i * 37) % 10) / 28;
      const g = new THREE.CylinderGeometry(0.3, 0.42, h, 9);
      const pos = g.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) {
        const px = pos.getX(v), py2 = pos.getY(v);
        pos.setX(v, px * (1 + Math.sin(py2 * 6 + i * 3) * 0.1));
      }
      g.computeVertexNormals();
      b.add(g, stone, new THREE.Matrix4().compose(V(x, h / 2, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 0.7, (i % 3 - 1) * 0.04)), V(1, 1, 0.78)));
      box(b, stone, x - 0.48, 0, cz - 0.4, x + 0.48, 0.12, cz + 0.4);
      const mg = new THREE.SphereGeometry(0.2, 9, 7);
      b.add(mg, moss, new THREE.Matrix4().compose(V(x - 0.24, h * 0.55, cz + 0.2), new THREE.Quaternion(), V(1, 0.7, 0.5)));
    }
  }
  /** gereja kampung: badan putih, menara lonceng, salib, jendela lengkung menyala */
  private church(b: Batch, cx: number, cz: number, s = 1) {
    const wall = MT("ep32churchWall", plasterTex("ep32churchP", "#ece2cc", "170,148,108"));
    const roofM = lam("ep32roof", () => ({ map: roofTex2(), color: "#b8a68e", side: THREE.DoubleSide }));
    const frame = M("ep32frame", "#7a4b2a");
    const glow = M("ep32winGlow", "#ffd98a");
    box(b, wall, cx - 2.6 * s, 0, cz - 2.4 * s, cx + 2.6 * s, 3.4 * s, cz + 1.6 * s);
    b.add(quad(V(cx - 3.1 * s, 3.4 * s, cz + 2.0 * s), V(cx + 3.1 * s, 3.4 * s, cz + 2.0 * s), V(cx + 3.1 * s, 5.2 * s, cz - 0.4 * s), V(cx - 3.1 * s, 5.2 * s, cz - 0.4 * s), 3.4, 1.4), roofM);
    b.add(quad(V(cx + 3.1 * s, 3.4 * s, cz - 2.8 * s), V(cx - 3.1 * s, 3.4 * s, cz - 2.8 * s), V(cx - 3.1 * s, 5.2 * s, cz - 0.4 * s), V(cx + 3.1 * s, 5.2 * s, cz - 0.4 * s), 3.4, 1.4), roofM);
    // pintu + jendela lengkung
    box(b, frame, cx - 0.55 * s, 0, cz + 1.6 * s, cx + 0.55 * s, 2.3 * s, cz + 1.72 * s);
    for (const wx of [-1.8, 1.8]) {
      box(b, frame, cx + wx * s - 0.42 * s, 1.3 * s, cz + 1.6 * s, cx + wx * s + 0.42 * s, 2.9 * s, cz + 1.7 * s);
      box(b, glow, cx + wx * s - 0.32 * s, 1.42 * s, cz + 1.66 * s, cx + wx * s + 0.32 * s, 2.78 * s, cz + 1.74 * s);
    }
    // menara lonceng kiri: bukaan lonceng gelap (lonceng fx berayun di cast)
    const tx = cx - 3.5 * s;
    box(b, wall, tx - 0.85 * s, 0, cz + 0.2 * s, tx + 0.85 * s, 5.6 * s, cz + 1.9 * s);
    box(b, M("ep32bellDark", "#2e2a33"), tx - 0.52 * s, 4.05 * s, cz + 1.86 * s, tx + 0.52 * s, 5.25 * s, cz + 1.98 * s);
    const spire = new THREE.ConeGeometry(1.25 * s, 1.9 * s, 4);
    b.add(spire, roofM, new THREE.Matrix4().makeRotationY(Math.PI / 4).setPosition(tx, 6.55 * s, cz + 1.05 * s));
    box(b, frame, tx - 0.05 * s, 7.45 * s, cz + 1.0 * s, tx + 0.05 * s, 8.15 * s, cz + 1.1 * s);
    box(b, frame, tx - 0.28 * s, 7.82 * s, cz + 1.0 * s, tx + 0.28 * s, 7.92 * s, cz + 1.1 * s);
    // untaian lampu di tepi atap depan
    const bulbCols = ["#ffd98a", "#ff9a7a", "#a8e0a0", "#9ac8ff"];
    for (let i = 0; i < 11; i++) {
      const g = new THREE.SphereGeometry(0.055 * s, 8, 6);
      b.add(g, M("ep32bulb" + (i % 4), bulbCols[i % 4]),
        new THREE.Matrix4().makeTranslation(cx - 2.8 * s + i * 0.56 * s, 3.32 * s - Math.abs(Math.sin(i * 1.9)) * 0.14 * s, cz + 2.02 * s));
    }
  }
  /** pohon Natal: cemara berlapis + lampu warna + bintang */
  private xmasTree(b: Batch, x: number, z: number, s = 1) {
    const leaf = lam("ep32xmas", () => ({ map: leafTex(), color: "#7d9a72" }));
    const trunk = MT("ep32trunk", barkTex());
    const tg = new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 0.8 * s, 8);
    b.add(tg, trunk, new THREE.Matrix4().makeTranslation(x, 0.4 * s, z));
    for (let i = 0; i < 4; i++) {
      const r = (1.25 - i * 0.26) * s, y = (1.05 + i * 0.78) * s;
      const cone = new THREE.ConeGeometry(r, 1.5 * s, 14);
      b.add(cone, leaf, new THREE.Matrix4().makeTranslation(x, y, z));
    }
    const cols = ["#ffd98a", "#ff8a7a", "#a8e0a0", "#9ac8ff", "#ffb8d8"];
    for (let i = 0; i < 34; i++) {
      const lvl = i / 34, a = i * 2.4, r = (1.18 - lvl * 0.85) * s, y = (0.75 + lvl * 3.1) * s;
      const g = new THREE.SphereGeometry(0.06 * s, 8, 6);
      b.add(g, M("ep32xbulb" + (i % 5), cols[i % 5]),
        new THREE.Matrix4().makeTranslation(x + Math.cos(a) * r, y, z + Math.sin(a) * r * 0.6 + 0.35 * s));
    }
    const star = new THREE.OctahedronGeometry(0.22 * s);
    b.add(star, M("ep32star", "#ffe98a"), new THREE.Matrix4().makeTranslation(x, 4.35 * s, z));
  }
  private ground(b: Batch, key: string) {
    b.add(quad(V(-60, -0.06, 42), V(60, -0.06, 42), V(60, -0.06, -48), V(-60, -0.06, -48), 20, 14),
      lam(key, () => ({ map: grassTex2() })));
  }
  private road(b: Batch, w = 2.2) {
    b.add(quad(V(-w, 0.0, 16), V(w, 0.0, 16), V(w, 0.0, -20), V(-w, 0.0, -20), 1.4, 10),
      lam("ep32asphalt", () => ({ map: asphaltTex() })));
    // garis tengah putus-putus pudar
    for (let z = 13; z > -18; z -= 2.4)
      box(b, M("ep32roadline", "#d8d2bc"), -0.07, 0.005, z - 0.7, 0.07, 0.02, z);
    // selokan dua sisi: parit beton + air
    for (const sx of [-1, 1]) {
      box(b, MT("ep32ditch", concreteTex("ep32ditchT", "#b2aa98")), sx * (w + 0.12) - 0.3, -0.16, -20, sx * (w + 0.12) + 0.3, 0.02, 16);
      b.add(quad(V(sx * (w + 0.12) - 0.22, -0.07, 16), V(sx * (w + 0.12) + 0.22, -0.07, 16), V(sx * (w + 0.12) + 0.22, -0.07, -20), V(sx * (w + 0.12) - 0.22, -0.07, -20), 1, 12),
        lam("ep32ditchwater", () => ({ map: seaTex(), color: "#9ab8a8" })));
    }
  }

  // ===== v4: lokasi BEDA tiap beat (user: jangan cuma zoom in/out) =====
  private locBox(b: Batch, col: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    box(b, M("v4" + col, col), x0, y0, z0, x1, y1, z1);
  }
  private interior(b: Batch, wallZ: number, wallCol: string, floorA: string, floorB: string, accent: string) {
    const floor = MT("v4floor" + floorA + floorB, ceramicTex("v4cer" + floorA, floorA, floorB));
    box(b, floor, -7, -0.06, wallZ - 0.2, 7, 0, wallZ + 10);
    box(b, MT("v4wall" + wallCol, plasterTex("v4pl" + wallCol, wallCol, "150,128,96")), -7, 0, wallZ - 0.25, 7, 3.55, wallZ);
    box(b, MT("v4wallS" + wallCol, plasterTex("v4plS" + wallCol, wallCol, "150,128,96")), -5.6, 0, wallZ, -5.35, 3.55, wallZ + 4.6);
    box(b, MT("v4wallS2" + wallCol, plasterTex("v4plS2" + wallCol, wallCol, "150,128,96")), 5.35, 0, wallZ, 5.6, 3.55, wallZ + 4.6);
    this.locBox(b, accent, -7, 3.32, wallZ - 0.1, 7, 3.55, wallZ + 0.12); // lis atas
    this.locBox(b, "#f2ead8", -7, 3.55, wallZ - 0.2, 7, 3.72, wallZ + 10.5); // plafon (nol langit di interior)
    for (let i = 0; i < 4; i++) this.locBox(b, "#d8cbb2", -7, 3.42, wallZ + 1.2 + i * 2.4, 7, 3.56, wallZ + 1.42 + i * 2.4);
    this.locBox(b, accent, -7, 0, wallZ, 7, 0.16, wallZ + 0.08); // skirting
    // jendela dua sisi + gorden
    for (const wx of [-3.9, 3.9]) {
      this.locBox(b, "#7a4b2a", wx - 0.75, 1.55, wallZ, wx + 0.75, 2.95, wallZ + 0.09);
      box(b, MT("ep32glass", glassTex("ep32glassT", "#cfe6f2", "#7fb8d8")), wx - 0.63, 1.67, wallZ + 0.06, wx + 0.63, 2.83, wallZ + 0.12);
      this.locBox(b, "#7a4b2a", wx - 0.04, 1.6, wallZ + 0.1, wx + 0.04, 2.9, wallZ + 0.14);
      this.locBox(b, accent, wx - 0.95, 1.5, wallZ + 0.1, wx - 0.68, 3.0, wallZ + 0.2);
      this.locBox(b, accent, wx + 0.68, 1.5, wallZ + 0.1, wx + 0.95, 3.0, wallZ + 0.2);
    }
    // lampu gantung tengah
    this.locBox(b, "#37404d", -0.03, 2.95, wallZ + 2.6, 0.03, 3.55, wallZ + 2.66);
    const lamp = new THREE.ConeGeometry(0.34, 0.3, 14);
    b.add(lamp, M("v4lamp" + accent, accent), new THREE.Matrix4().makeTranslation(0, 2.88, wallZ + 2.63));
    const bulb = new THREE.SphereGeometry(0.11, 10, 8);
    b.add(bulb, M("v4bulb", "#ffe9a8"), new THREE.Matrix4().makeTranslation(0, 2.72, wallZ + 2.63));
  }
  private shelf(b: Batch, x: number, z: number, w: number, rows: number, col: string, jars: string[]) {
    for (const sx of [x - w / 2, x + w / 2 - 0.08]) this.locBox(b, col, sx, 0, z, sx + 0.08, 0.45 + rows * 0.52, z + 0.42);
    for (let r = 0; r <= rows; r++) {
      const y = 0.42 + r * 0.52;
      this.locBox(b, col, x - w / 2, y, z, x + w / 2, y + 0.06, z + 0.44);
      if (r < rows) for (let i = 0; i < 5; i++) {
        const jx = x - w / 2 + 0.28 + i * (w - 0.5) / 4, jh = 0.26 + ((i + r) % 3) * 0.07;
        const jar = new THREE.CylinderGeometry(0.1, 0.11, jh, 10);
        b.add(jar, M("v4jar" + jars[(i + r) % jars.length], jars[(i + r) % jars.length]),
          new THREE.Matrix4().makeTranslation(jx, y + 0.06 + jh / 2, z + 0.22));
        this.locBox(b, "#8a6a44", jx - 0.1, y + 0.06 + jh, z + 0.12, jx + 0.1, y + 0.12 + jh, z + 0.32);
      }
    }
  }
  private sackStack(b: Batch, x: number, z: number, n: number) {
    for (let i = 0; i < n; i++) {
      const sx = x + (i % 3 - 1) * 0.62, sy = Math.floor(i / 3) * 0.52;
      const g = new THREE.SphereGeometry(0.42, 12, 9);
      b.add(g, MT("v4sack", fabricTex("v4sackF", "#ddd0ae", "140,120,84")),
        new THREE.Matrix4().compose(V(sx, sy + 0.3, z + (i % 2) * 0.18), new THREE.Quaternion(), V(0.95, 0.72, 0.8)));
      this.locBox(b, "#2f7a5a", sx - 0.36, sy + 0.3, z + 0.3 + (i % 2) * 0.18, sx + 0.36, sy + 0.42, z + 0.36 + (i % 2) * 0.18);
    }
  }
  private drum(b: Batch, x: number, z: number, col: string) {
    const g = new THREE.CylinderGeometry(0.34, 0.34, 0.95, 14);
    b.add(g, M("v4drum" + col, col), new THREE.Matrix4().makeTranslation(x, 0.48, z));
    const rim = new THREE.TorusGeometry(0.34, 0.035, 8, 20);
    b.add(rim, M("v4drumR" + col, col), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, 0.78, z));
  }
  private buildLoc(name: string) {
    const b = new Batch();
    const roofM = lam("ep32roof", () => ({ map: roofTex2(), color: "#c9b69c", side: THREE.DoubleSide }));
    if (name === "dapur") {
      this.interior(b, 1.35, "#e8e0cc", "#b8c8b0", "#e4e8d8", "#3f8a72");
      // backsplash keramik hijau + counter + kompor + wastafel
      this.locBox(b, "#7fb8a4", -4.6, 0.95, 1.36, 4.6, 1.85, 1.44);
      for (let i = 0; i < 12; i++) this.locBox(b, "#5d9a86", -4.6 + i * 0.78, 0.95, 1.44, -4.54 + i * 0.78, 1.85, 1.47);
      this.locBox(b, "#8a6a44", -4.6, 0, 1.4, 4.6, 0.92, 2.05);
      this.locBox(b, "#d8d2c2", -4.7, 0.92, 1.36, 4.7, 1.0, 2.12);
      for (const dx of [-3.4, -1.7, 0, 1.7, 3.4]) this.locBox(b, "#6e4f36", dx - 0.68, 0.14, 2.05, dx + 0.68, 0.8, 2.1);
      this.locBox(b, "#37404d", -3.3, 1.0, 1.5, -1.9, 1.1, 2.0); // kompor
      for (const [px, pz] of [[-3.0, 1.68], [-2.2, 1.68], [-3.0, 1.9], [-2.2, 1.9]] as const) {
        const ring = new THREE.CylinderGeometry(0.15, 0.15, 0.04, 14);
        b.add(ring, M("v4burner", "#1e2229"), new THREE.Matrix4().makeTranslation(px, 1.12, pz));
      }
      const pot = new THREE.CylinderGeometry(0.24, 0.2, 0.26, 14);
      b.add(pot, M("v4pot", "#c9ccd2"), new THREE.Matrix4().makeTranslation(-3.0, 1.27, 1.68));
      this.locBox(b, "#9aa4ae", 0.4, 0.94, 1.52, 1.9, 1.02, 2.0); // wastafel
      this.locBox(b, "#6b7680", 0.55, 0.96, 1.62, 1.75, 1.03, 1.92);
      this.locBox(b, "#c9ccd2", 1.08, 1.02, 1.5, 1.22, 1.42, 1.58);
      this.locBox(b, "#c9ccd2", 1.08, 1.36, 1.5, 1.22, 1.44, 1.86);
      this.shelf(b, 3.35, 1.42, 2.0, 3, "#8a6a44", ["#e8b4c2", "#f2c94c", "#7ac74f", "#bfe3f5"]);
      this.shelf(b, -3.9, 1.42, 1.5, 2, "#8a6a44", ["#f2e3c2", "#e86e8a", "#3f9a72"]);
      // kulkas kanan
      this.locBox(b, "#dfe6ea", 4.85, 0, 1.5, 5.6, 2.15, 2.2);
      this.locBox(b, "#b8c4cc", 4.85, 1.45, 2.2, 5.6, 1.52, 2.24);
      this.locBox(b, "#e2453c", 5.0, 1.7, 2.24, 5.18, 1.88, 2.27);
      this.locBox(b, "#3f9a72", 5.28, 1.62, 2.24, 5.44, 1.78, 2.27);
    } else if (name === "arisan") {
      this.interior(b, -1.5, "#f0e2d2", "#d8b8a8", "#e8d8c8", "#c25a7a");
      // sofa panjang + bantal
      this.locBox(b, "#8c5a8a", -3.6, 0.28, -1.45, 0.4, 0.78, -0.55);
      this.locBox(b, "#7a4a7a", -3.6, 0.78, -1.45, 0.4, 1.35, -1.1);
      this.locBox(b, "#8c5a8a", -3.85, 0.28, -1.45, -3.5, 1.05, -0.5);
      this.locBox(b, "#8c5a8a", 0.3, 0.28, -1.45, 0.65, 1.05, -0.5);
      for (const [px, cc] of [[-2.9, "#e8c45a"], [-1.8, "#3f8a72"], [-0.7, "#e86e8a"]] as const)
        this.locBox(b, cc, px - 0.32, 0.72, -1.08, px + 0.32, 1.28, -0.82);
      // TV di dinding + meja TV
      this.locBox(b, "#2b2b33", 1.6, 1.35, -1.48, 3.9, 2.65, -1.36);
      box(b, MT("v4tv", glassTex("v4tvT", "#9fd8e8", "#3f7a9a")), 1.72, 1.47, -1.38, 3.78, 2.53, -1.32);
      this.locBox(b, "#6e4f36", 1.5, 0, -1.45, 4.0, 0.62, -0.95);
      // tikar + meja rendah tengah
      b.add(quad(V(-2.6, 0.02, 2.6), V(2.6, 0.02, 2.6), V(2.6, 0.02, -0.6), V(-2.6, 0.02, -0.6), 3, 2),
        lam("ep32tikar", () => ({ map: fabricTex("ep32tikarF", "#c9a86a", "120,92,52") })));
      this.locBox(b, "#8a6a44", -0.85, 0.3, 0.55, 0.85, 0.38, 1.25);
      for (const [lx, lz] of [[-0.75, 0.65], [0.65, 0.65], [-0.75, 1.1], [0.65, 1.1]] as const)
        this.locBox(b, "#6e4f36", lx, 0, lz, lx + 0.1, 0.3, lz + 0.1);
      const bowl = new THREE.CylinderGeometry(0.3, 0.18, 0.16, 14);
      b.add(bowl, M("v4bowl", "#c2453a"), new THREE.Matrix4().makeTranslation(0, 0.46, 0.9));
      this.shelf(b, -4.6, -1.45, 1.4, 3, "#8a6a44", ["#e8b4c2", "#bfe3f5", "#f2c94c"]);
    } else if (name === "admin") {
      this.interior(b, 1.35, "#e2e8dc", "#c2cbc0", "#dde4d6", "#2f7a5a");
      // rak arsip buku warna-warni
      for (const rx of [-3.6, 3.6]) {
        this.locBox(b, "#5a6b5a", rx - 1.05, 0, 1.4, rx + 1.05, 2.7, 1.78);
        for (let r = 0; r < 4; r++) {
          const y = 0.32 + r * 0.6;
          this.locBox(b, "#44543f", rx - 0.95, y, 1.78, rx + 0.95, y + 0.06, 1.84);
          const cols = ["#c2453a", "#3f6fb5", "#f2c94c", "#3f9a72", "#e8e2d2", "#8c5a8a"];
          for (let i = 0; i < 9; i++) {
            const bx = rx - 0.88 + i * 0.2;
            this.locBox(b, cols[(i + r * 2) % 6], bx, y + 0.06, 1.8, bx + 0.15, y + 0.48, 1.86);
          }
        }
      }
      // papan grafik dinding tengah (simbol batang)
      this.locBox(b, "#f7f2e4", -1.15, 1.6, 1.38, 1.15, 3.0, 1.46);
      this.locBox(b, "#8a6a44", -1.22, 1.53, 1.36, 1.22, 1.62, 1.44);
      [0.35, 0.55, 0.72, 0.95].forEach((h, i) =>
        this.locBox(b, i === 3 ? "#f2c94c" : "#3f9a72", -0.85 + i * 0.48, 1.78, 1.46, -0.55 + i * 0.48, 1.78 + h, 1.52));
      // lemari arsip + jam dinding
      this.locBox(b, "#9aa4ae", -5.1, 0, 1.45, -4.35, 1.9, 1.95);
      for (let i = 0; i < 4; i++) this.locBox(b, "#6b7680", -4.95, 0.32 + i * 0.42, 1.95, -4.5, 0.38 + i * 0.42, 1.99);
      const clock = new THREE.CylinderGeometry(0.34, 0.34, 0.07, 20);
      b.add(clock, M("v4clock", "#f7f2e4"), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(2.05, 2.85, 1.45));
    } else if (name === "simpan") {
      this.interior(b, -1.3, "#e8ddc8", "#cbbfa4", "#e0d4bc", "#8a6a44");
      // brankas besar + lemari
      this.locBox(b, "#37404d", -3.3, 0, -1.25, -1.95, 1.95, -0.55);
      this.locBox(b, "#4a5566", -3.12, 0.18, -0.55, -2.13, 1.78, -0.48);
      const wheel = new THREE.TorusGeometry(0.3, 0.05, 8, 22);
      b.add(wheel, M("v4wheel", "#c9ccd2"), new THREE.Matrix4().makeTranslation(-2.62, 1.05, -0.42));
      this.locBox(b, "#c9ccd2", -2.66, 0.72, -0.46, -2.58, 1.38, -0.4);
      this.locBox(b, "#c9ccd2", -2.94, 1.01, -0.46, -2.3, 1.09, -0.4);
      this.locBox(b, "#6e4f36", 2.5, 0, -1.28, 4.3, 2.5, -0.75);
      this.locBox(b, "#8a6a44", 2.62, 0.15, -0.75, 3.32, 2.35, -0.68);
      this.locBox(b, "#8a6a44", 3.48, 0.15, -0.75, 4.18, 2.35, -0.68);
      this.sackStack(b, -4.7, -0.7, 6);
      this.shelf(b, 0.1, -1.28, 1.9, 3, "#8a6a44", ["#f2c94c", "#e8e2d2", "#3f9a72"]);
    } else if (name === "loket" || name === "loket2") {
      const acc = name === "loket" ? "#2f7a5a" : "#3f6fb5";
      const wz = name === "loket" ? 1.45 : -1.35;
      this.interior(b, wz, name === "loket" ? "#e4ecdf" : "#dfe8f2", "#c8d4c4", "#e2eadc", acc);
      // counter panjang + kaca partisi + lubang serah
      this.locBox(b, acc, -4.4, 0, wz + 0.35, 4.4, 1.08, wz + 0.95);
      this.locBox(b, "#f7f2e4", -4.5, 1.08, wz + 0.3, 4.5, 1.16, wz + 1.0);
      box(b, MT("v4glassP", glassTex("v4glassPT", "#d8eef5", "#a8c8d8")), -4.4, 1.16, wz + 0.62, 4.4, 2.55, wz + 0.7);
      for (const px of [-4.4, -2.2, 0, 2.2, 4.4]) this.locBox(b, "#37404d", px - 0.05, 1.1, wz + 0.58, px + 0.05, 2.6, wz + 0.74);
      this.locBox(b, "#37404d", -4.45, 2.55, wz + 0.58, 4.45, 2.65, wz + 0.74);
      this.locBox(b, "#2b2b33", -0.85, 1.1, wz + 0.55, 0.85, 1.34, wz + 0.78); // lubang serah gelap
      // tiang antrian + tali
      for (const qx of [-2.6, 2.6]) {
        const post = new THREE.CylinderGeometry(0.05, 0.07, 0.95, 10);
        b.add(post, M("v4qpost", "#c9a84c"), new THREE.Matrix4().makeTranslation(qx, 0.48, wz + 3.4));
        const ball = new THREE.SphereGeometry(0.09, 10, 8);
        b.add(ball, M("v4qball", "#f2c94c"), new THREE.Matrix4().makeTranslation(qx, 0.99, wz + 3.4));
      }
      this.locBox(b, acc, -2.6, 0.82, wz + 3.36, 2.6, 0.9, wz + 3.44);
      if (name === "loket2") { // poster sekolah simbol tas+buku
        this.locBox(b, "#f7f2e4", -3.6, 1.7, wz + 0.02, -2.5, 3.0, wz + 0.1);
        this.locBox(b, "#c2453a", -3.35, 1.95, wz + 0.1, -2.75, 2.65, wz + 0.16);
        this.locBox(b, "#e8c45a", -3.35, 2.3, wz + 0.16, -2.75, 2.45, wz + 0.2);
      }
    } else if (name === "gudang" || name === "gudang2") {
      const wz = name === "gudang" ? -1.6 : -1.8;
      this.interior(b, wz, "#d8d2c2", "#b8b0a0", "#ccc4b2", "#5a6b7a");
      // dinding seng bergelombang garis vertikal
      for (let i = 0; i < 18; i++) this.locBox(b, "#aeb6ba", -6.3 + i * 0.74, 0.2, wz + 0.02, -6.18 + i * 0.74, 3.3, wz + 0.08);
      // rak besi bertingkat karung/kardus
      for (const rx of [-3.9, 3.9]) {
        for (const sx of [rx - 1.5, rx + 1.42]) this.locBox(b, "#3f6fb5", sx, 0, wz + 0.15, sx + 0.1, 2.9, wz + 0.85);
        for (let r = 0; r < 3; r++) {
          const y = 0.35 + r * 0.85;
          this.locBox(b, "#5a84c9", rx - 1.5, y, wz + 0.15, rx + 1.52, y + 0.08, wz + 0.88);
          for (let i = 0; i < 3; i++) {
            const bx = rx - 1.05 + i * 1.0;
            if ((i + r) % 2) this.locBox(b, "#b98a5a", bx - 0.42, y + 0.08, wz + 0.25, bx + 0.42, y + 0.72, wz + 0.8);
            else {
              const g = new THREE.SphereGeometry(0.42, 12, 9);
              b.add(g, MT("v4sack", fabricTex("v4sackF", "#ddd0ae", "140,120,84")),
                new THREE.Matrix4().compose(V(bx, y + 0.38, wz + 0.52), new THREE.Quaternion(), V(0.95, 0.72, 0.8)));
            }
          }
        }
      }
      this.drum(b, -5.3, wz + 1.5, "#3f6fb5"); this.drum(b, 5.3, wz + 1.5, "#c2453a");
      this.drum(b, -4.55, wz + 1.7, "#3f9a72");
      if (name === "gudang2") { this.sackStack(b, -2.6, 1.6, 9); this.sackStack(b, 3.4, 1.2, 6); }
        } else if (name === "pasar") {
      // pasar pagi Seram: lapak sayur dua sisi, tenda warna, keranjang
      this.ground(b, "v4grassPasar"); this.backdrop(b);
      box(b, MT("v4concPasar", concreteTex("v4concPasarT", "#b8ac94")), -8, -0.02, -6, 8, 0.02, 14);
      const tcols = ["#c2453a", "#3f8a72", "#e8a13a", "#3f6fb5", "#c25a7a", "#5da244"];
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1, lx = side * 3.55, lz = 6.5 - Math.floor(i / 2) * 5.2;
        this.locBox(b, "#8a6a44", lx - 1.7, 0.55, lz - 1.1, lx + 1.7, 0.72, lz + 1.1);
        for (const px of [-1.55, 1.55]) for (const pz of [-1.0, 1.0])
          this.locBox(b, "#6e4f36", lx + px - 0.05, 0, lz + pz - 0.05, lx + px + 0.05, 2.5, lz + pz + 0.05);
        b.add(quad(V(lx - 2.0, 2.55, lz + 1.35), V(lx + 2.0, 2.55, lz + 1.35), V(lx + 2.0, 3.15, lz - 1.35), V(lx - 2.0, 3.15, lz - 1.35), 3, 1),
          lam("v4tenda" + tcols[i], () => ({ map: fabricTex("v4tendaF" + tcols[i], tcols[i], "60,50,44"), side: THREE.DoubleSide })));
        const vcols = ["#7ac74f", "#e8843a", "#e8b13a", "#c2453a", "#8fd45e"];
        for (let k = 0; k < 8; k++) {
          const g = new THREE.SphereGeometry(0.24, 10, 8);
          b.add(g, M("v4sayur" + vcols[k % 5], vcols[k % 5]),
            new THREE.Matrix4().compose(V(lx - 1.3 + (k % 4) * 0.85, 0.92, lz - 0.55 + Math.floor(k / 4) * 1.05), new THREE.Quaternion(), V(1.15, 0.62, 1)));
        }
        this.locBox(b, "#b98a5a", lx - side * 2.15, 0, lz + 0.7, lx - side * 1.55, 0.55, lz + 1.3);
      }
      this.house(b, -10.5, -8.5, 6.0, "#e8d8b4", roofM, 0);
      this.house(b, 10.8, -9.0, 6.0, "#dcc8a0", roofM, 0);
      this.palm(b, -7.6, 5.0, 1.1, 0.12); this.palm(b, 7.8, 1.0, 1.15, -0.13);
    } else if (name === "kebun") {
      // jalan lurus kebun kelapa/pisang: tanah, pagar, tumpukan kelapa
      this.ground(b, "v4grassKebun"); this.backdrop(b);
      box(b, MT("v4dirtKebun", soilTex("v4dirtKebunT", "#9a7f58")), -2.6, -0.02, -16, 2.6, 0.02, 16);
      for (let i = 0; i < 7; i++) {
        this.palm(b, -4.6 - (i % 2) * 1.4, 8 - i * 3.6, 1.05 + (i % 3) * 0.12, 0.12);
        this.palm(b, 4.9 + (i % 2) * 1.3, 6.2 - i * 3.6, 1.1 + (i % 2) * 0.14, -0.13);
        this.banana(b, -3.6, 5.4 - i * 3.6, 1.05);
        if (i % 2) this.banana(b, 3.8, 3.6 - i * 3.6, 1.0);
      }
      this.fence(b, -3.4, -2.7, 0, 7.6); this.fence(b, 2.7, 3.4, 0, 7.6);
      for (let i = 0; i < 9; i++) {
        const g = new THREE.SphereGeometry(0.21, 10, 8);
        b.add(g, M("v4kelapa", "#7a8c4e"), new THREE.Matrix4().makeTranslation(-3.1 + (i % 3) * 0.42, 0.2 + Math.floor(i / 3) * 0.3, 5.2 + (i % 2) * 0.3));
      }
      this.house(b, -9.8, -7.5, 5.8, "#e4d0ac", roofM, 0);
      this.clutter(b, 5.6, 0, -2.5);
    } else if (name === "gang") {
      this.ground(b, "v4grassGang");
      this.backdrop(b);
      // paving gang sempit
      box(b, MT("v4paving", concreteTex("v4pavingT", "#b8b0a0")), -1.9, -0.02, -14, 1.9, 0.02, 14);
      for (let z = -13; z < 14; z += 1.1) this.locBox(b, "#8d8578", -1.9, 0.02, z, 1.9, 0.045, z + 0.08);
      // dinding rumah rapat dua sisi + pagar + jemuran melintang
      const cols = ["#e8d8b4", "#dcc8a0", "#e4c8b4", "#d8e0c8"];
      for (let i = 0; i < 4; i++) {
        this.house(b, -5.6, 7.5 - i * 5.6, 5.2, cols[i % 4], roofM, 0);
        this.house(b, 5.6, 4.8 - i * 5.6, 5.2, cols[(i + 2) % 4], roofM, 0);
      }
      this.fence(b, -3.4, -2.0, 0, 6.2); this.fence(b, 2.0, 3.4, 0, 6.2);
      this.clutter(b, -3.3, 0, 1.2); this.clutter(b, 1.9, 0, -2.6);
      this.banana(b, -3.1, 4.6, 1.05); this.banana(b, 3.2, 0.4, 1.0);
      this.bush(b, -2.7, 0, 7.8, 0.95); this.bush(b, 2.8, 0, 5.4, 0.95, "#8b9a76");
      // gerbang hijau terbuka di ujung gang
      this.locBox(b, "#2f7a5a", -2.05, 0, -6.5, -1.9, 2.3, -6.35);
      this.locBox(b, "#2f7a5a", 1.9, 0, -6.5, 2.05, 2.3, -6.35);
      this.locBox(b, "#2f7a5a", -2.05, 2.15, -6.5, 2.05, 2.32, -6.35);
    } else if (name === "halaman" || name === "teras" || name === "teras2") {
      const wz = name === "halaman" ? 0.9 : -1.7;
      const wallCol = name === "halaman" ? "#f0dfbc" : name === "teras" ? "#e6dcc4" : "#dfe8d2";
      const acc = name === "halaman" ? "#c2453a" : name === "teras" ? "#3f8a72" : "#b5653f";
      this.ground(b, "v4grass" + name);
      this.backdrop(b);
      box(b, MT("v4yard" + name, soilTex("v4yardT" + name, "#b89a6e")), -7, -0.02, wz, 7, 0.02, wz + 11);
      // fasad rumah + atap genteng + teras berkanopi
      box(b, MT("v4fac" + name, plasterTex("v4facP" + name, wallCol, "170,148,108")), -6.4, 0, wz - 0.3, 6.4, 3.5, wz);
      b.add(quad(V(-7.0, 3.5, wz + 0.9), V(7.0, 3.5, wz + 0.9), V(7.0, 5.1, wz - 1.6), V(-7.0, 5.1, wz - 1.6), 5, 1.6), roofM);
      this.locBox(b, acc, -3.4, 0, wz, -2.5, 2.35, wz + 0.12); // pintu
      this.locBox(b, "#f2c94c", -2.68, 1.1, wz + 0.12, -2.56, 1.22, wz + 0.18);
      for (const wx of [-1.2, 1.6, 3.9]) {
        this.locBox(b, "#7a4b2a", wx - 0.7, 1.35, wz, wx + 0.7, 2.75, wz + 0.1);
        box(b, MT("ep32glass", glassTex("ep32glassT", "#cfe6f2", "#7fb8d8")), wx - 0.58, 1.47, wz + 0.07, wx + 0.58, 2.63, wz + 0.13);
        this.locBox(b, acc, wx - 0.92, 1.3, wz + 0.1, wx - 0.66, 2.85, wz + 0.2);
        this.locBox(b, acc, wx + 0.66, 1.3, wz + 0.1, wx + 0.92, 2.85, wz + 0.2);
      }
      // kanopi teras + tiang + bangku + pot
      b.add(quad(V(-4.6, 3.05, wz + 2.5), V(4.6, 3.05, wz + 2.5), V(4.6, 3.45, wz), V(-4.6, 3.45, wz), 5, 1.2),
        lam("v4canopy" + acc, () => ({ map: fabricTex("v4canF" + acc, acc, "40,50,44"), side: THREE.DoubleSide })));
      for (const px of [-4.3, 4.3]) {
        const post = new THREE.CylinderGeometry(0.08, 0.09, 3.05, 10);
        b.add(post, MT("ep32wood", barkTex()), new THREE.Matrix4().makeTranslation(px, 1.52, wz + 2.35));
      }
      this.locBox(b, "#8a6a44", -4.2, 0.42, wz + 0.5, -2.6, 0.55, wz + 1.05); // bangku
      this.locBox(b, "#6e4f36", -4.15, 0, wz + 0.55, -4.0, 0.42, wz + 1.0);
      this.locBox(b, "#6e4f36", -2.8, 0, wz + 0.55, -2.65, 0.42, wz + 1.0);
      this.clutter(b, 4.9, 0, wz + 1.6);
      this.bush(b, -5.2, 0, wz + 2.6, 1.15); this.bush(b, 5.3, 0, wz + 3.4, 1.1, "#8b9a76");
      this.tallTree(b, -6.6, 0, wz + 4.6, 1.25); this.banana(b, 6.4, wz + 5.2, 1.1);
      this.fence(b, -7, -4.6, 0, wz + 7.6); this.fence(b, 4.6, 7, 0, wz + 7.6);
    } else if (name === "pengepul") {
      this.ground(b, "v4grassPengepul");
      this.backdrop(b);
      box(b, MT("v4concP", concreteTex("v4concPT", "#b2aa98")), -8, -0.02, -2, 8, 0.02, 12);
      // gudang pengepul: fasad seng + pintu geser besar terbuka gelap
      box(b, MT("v4whWall", fabricTex("v4whF", "#a8b4ba", "90,104,112")), -7.2, 0, -2.2, 7.2, 4.3, -1.9);
      for (let i = 0; i < 20; i++) this.locBox(b, "#8d9aa2", -7.2 + i * 0.74, 0, -1.9, -7.08 + i * 0.74, 4.3, -1.84);
      this.locBox(b, "#2e3438", -2.6, 0, -1.92, 2.6, 3.3, -1.8);
      this.locBox(b, "#5a6b7a", -5.4, 0, -1.86, -2.6, 3.3, -1.74);
      this.locBox(b, "#5a6b7a", 2.6, 0, -1.86, 5.4, 3.3, -1.74);
      for (let i = 0; i < 6; i++) this.locBox(b, "#44525e", -5.4 + i * 0.48, 0, -1.74, -5.3 + i * 0.48, 3.3, -1.7);
      b.add(quad(V(-7.8, 4.3, 0.4), V(7.8, 4.3, 0.4), V(7.8, 5.4, -2.6), V(-7.8, 5.4, -2.6), 6, 1.4),
        lam("v4whRoof", () => ({ map: fabricTex("v4whRF", "#7a8a92", "70,84,92"), side: THREE.DoubleSide })));
      this.sackStack(b, -4.6, 0.6, 9); this.sackStack(b, 4.8, 0.2, 6);
      this.drum(b, -6.2, 1.6, "#c2453a"); this.drum(b, 6.3, 1.8, "#3f6fb5"); this.drum(b, 5.5, 2.4, "#3f9a72");
      // tumpukan kardus terikat
      for (let i = 0; i < 4; i++) this.locBox(b, "#b98a5a", -6.4, i * 0.34, 3.4, -5.2, i * 0.34 + 0.3, 4.3);
    } else if (name === "kantor") {
      this.ground(b, "v4grassKantor");
      this.backdrop(b);
      box(b, MT("v4concK", concreteTex("v4concKT", "#c2bcac")), -8, -0.02, 0, 8, 0.02, 12);
      // fasad kantor hijau + kaca + tangga
      box(b, MT("v4offWall", plasterTex("v4offP", "#eef0e4", "150,150,130")), -6.8, 0, 0.7, 6.8, 4.6, 1.1);
      this.locBox(b, "#2f7a5a", -6.8, 3.55, 1.1, 6.8, 4.6, 1.22);
      const coin = new THREE.CylinderGeometry(0.42, 0.42, 0.1, 22);
      b.add(coin, M("v4coin", "#f2c94c"), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 4.08, 1.28));
      for (const wx of [-4.6, -2.3, 2.3, 4.6]) {
        this.locBox(b, "#37404d", wx - 0.85, 1.15, 1.1, wx + 0.85, 3.2, 1.2);
        box(b, MT("v4offGlass", glassTex("v4offGT", "#cfe8f2", "#6fa8c8")), wx - 0.74, 1.27, 1.16, wx + 0.74, 3.08, 1.24);
      }
      this.locBox(b, "#37404d", -1.05, 0.35, 1.1, 1.05, 3.25, 1.2);
      box(b, MT("v4offGlass", glassTex("v4offGT", "#cfe8f2", "#6fa8c8")), -0.92, 0.48, 1.16, -0.08, 3.12, 1.24);
      box(b, MT("v4offGlass", glassTex("v4offGT", "#cfe8f2", "#6fa8c8")), 0.08, 0.48, 1.16, 0.92, 3.12, 1.24);
      for (let i = 0; i < 3; i++) this.locBox(b, "#b2aa98", -1.7 + i * 0.22, i * 0.12, 2.5 - i * 0.42, 1.7 - i * 0.22, i * 0.12 + 0.12, 2.92 - i * 0.42);
      this.bush(b, -5.6, 0, 2.6, 1.2); this.bush(b, 5.6, 0, 2.6, 1.2, "#8b9a76");
      this.tallTree(b, -7.4, 0, 4.2, 1.3); this.tallTree(b, 7.4, 0, 4.2, 1.28);
      // tiang bendera
      this.locBox(b, "#c9ccd2", 3.4, 0, 3.6, 3.48, 5.2, 3.68);
      this.locBox(b, "#c2453a", 3.48, 4.62, 3.6, 4.55, 4.92, 3.66);
      this.locBox(b, "#f7f2e4", 3.48, 4.32, 3.6, 4.55, 4.62, 3.66);
    } else if (name === "taman") {
      this.ground(b, "v4grassTaman");
      this.backdrop(b);
      // jalan setapak lengkung paving + bangku taman + lampu
      box(b, MT("v4path", concreteTex("v4pathT", "#c9bda6")), -1.5, -0.02, -8, 1.5, 0.02, 12);
      for (const [bx, bz] of [[-3.4, 2.2], [3.4, 2.2]] as const) {
        this.locBox(b, "#8a6a44", bx - 0.95, 0.45, bz - 0.28, bx + 0.95, 0.56, bz + 0.28);
        this.locBox(b, "#8a6a44", bx - 0.95, 0.72, bz - 0.42, bx + 0.95, 1.05, bz - 0.3);
        this.locBox(b, "#37404d", bx - 0.85, 0, bz - 0.2, bx - 0.72, 0.45, bz + 0.2);
        this.locBox(b, "#37404d", bx + 0.72, 0, bz - 0.2, bx + 0.85, 0.45, bz + 0.2);
      }
      for (const [lx, lz] of [[-2.6, 5.6], [2.6, 5.6], [-2.6, -1.6], [2.6, -1.6]] as const) {
        this.locBox(b, "#37404d", lx - 0.05, 0, lz - 0.05, lx + 0.05, 2.7, lz + 0.05);
        const g = new THREE.SphereGeometry(0.17, 12, 9);
        b.add(g, M("v4parklamp", "#ffe9a8"), new THREE.Matrix4().makeTranslation(lx, 2.82, lz));
      }
      this.tallTree(b, -5.2, 0, 0.6, 1.45); this.tallTree(b, 5.4, 0, 0.2, 1.4);
      this.tallTree(b, -4.6, 0, 6.8, 1.25); this.tallTree(b, 4.8, 0, 7.2, 1.3);
      this.bush(b, -3.2, 0, 4.4, 1.25); this.bush(b, 3.3, 0, 4.6, 1.2, "#8b9a76");
      this.bush(b, -3.4, 0, -0.4, 1.15, "#a8b494"); this.bush(b, 3.5, 0, -0.6, 1.18);
      // petak bunga warna
      for (const fx of [-3.3, 3.3]) {
        this.locBox(b, "#6e4f36", fx - 1.0, 0, 5.9, fx + 1.0, 0.22, 6.9);
        const cols = ["#e86e8a", "#f2c94c", "#c2453a", "#f7f2e4"];
        for (let i = 0; i < 14; i++) {
          const g = new THREE.SphereGeometry(0.1, 8, 6);
          b.add(g, M("v4flower" + cols[i % 4], cols[i % 4]),
            new THREE.Matrix4().makeTranslation(fx - 0.85 + (i % 7) * 0.28, 0.36, 6.1 + Math.floor(i / 7) * 0.45));
        }
      }
      this.house(b, -9.5, -5.5, 5.6, "#e8d8b4", roofM, 0);
      this.house(b, 9.8, -6.0, 5.8, "#dcc8a0", roofM, 0);
    } else if (name === "pos") {
      this.ground(b, "v4grassPos");
      this.backdrop(b);
      box(b, MT("v4concPos", concreteTex("v4concPosT", "#c0b8a6")), -6.5, -0.02, 0.4, 6.5, 0.03, 11);
      // dinding belakang rendah + spanduk simbol daun/emas
      box(b, MT("v4posWall", plasterTex("v4posP", "#e8e4d2", "150,140,110")), -5.4, 0, 0.55, 5.4, 3.6, 0.8);
      this.locBox(b, "#2f7a5a", -3.4, 2.15, 0.62, 3.4, 3.05, 0.78);
      const leafG = new THREE.SphereGeometry(0.34, 12, 9);
      b.add(leafG, M("v4posLeaf", "#7ac74f"), new THREE.Matrix4().compose(V(-2.2, 2.6, 0.85), new THREE.Quaternion(), V(0.75, 1.25, 0.3)));
      this.locBox(b, "#f2c94c", 1.55, 2.32, 0.8, 2.75, 2.62, 0.88);
      this.locBox(b, "#ffe08a", 1.8, 2.62, 0.8, 2.5, 2.82, 0.88);
      // atap seng hijau miring + tiang baja
      b.add(quad(V(-5.9, 3.55, 6.4), V(5.9, 3.55, 6.4), V(5.9, 4.25, 0.2), V(-5.9, 4.25, 0.2), 6, 2),
        lam("v4posRoof", () => ({ map: fabricTex("v4posRF", "#3f8a72", "36,80,64"), side: THREE.DoubleSide })));
      for (const [px, pz] of [[-5.2, 5.9], [5.2, 5.9], [-5.2, 1.1], [5.2, 1.1]] as const)
        this.locBox(b, "#5a6b7a", px - 0.07, 0, pz - 0.07, px + 0.07, pz > 3 ? 3.62 : 4.18, pz + 0.07);
      this.sackStack(b, -4.5, 1.9, 6); this.sackStack(b, 4.6, 1.7, 6);
      this.drum(b, -5.6, 4.6, "#3f9a72"); this.drum(b, 5.7, 4.8, "#e8a13a");
      this.tallTree(b, -8.2, 0, 3.4, 1.3); this.tallTree(b, 8.4, 0, 3.0, 1.28);
      this.house(b, -10.5, -3.5, 5.8, "#e8d8b4", roofM, 0);
      this.house(b, 10.8, -4.0, 6.0, "#dcc8a0", roofM, 0);
    }
    b.build(this.sets[name]);
    if (!["dapur", "arisan", "admin", "simpan", "loket", "loket2", "gudang", "gudang2"].includes(name)) this.clouds(this.sets[name]);
  }

  /** Ep.33 v3 tikungan kampung Seram — koreksi Rangga 21 Des 15.02:
   *  "mana ada jalan tikungan itu" (v1/v2 lengkung terlalu landai +
   *  kamera rendah = terbaca lurus). Sekarang TIKUNGAN TAJAM terlihat
   *  dalam frame: jalan masuk dari kiri-depan (xc~-2,5 di z~10),
   *  melengkung ke kanan melewati zona aksi (xc~-0,7 di z~3,5, tepi
   *  aspal kanan x~1,5), keluar ke kanan-belakang (xc~+2,5 di z~-6).
   *  Dinding rumput/semak TINGGI+RAPAT di sisi dalam tikungan (kanan)
   *  menutup pandangan ke kaki jalan keluar — itulah titik butanya.
   *  Level 1 lebat setinggi kepala+, 0,55 sedang, 0,15 bersih. */
  private buildTikungan(name: string, level: number, gotWide = false) {
    const b = new Batch();
    this.ground(b, "ep33grass" + name);
    this.backdrop(b);
    const xc = (z: number) => -3.1 + 6.2 / (1 + Math.exp((z - 2.2) / 1.55)); // V5 jalan raya: lengkung tajam terbaca
    const asphalt = lam("ep32asphalt", () => ({ map: asphaltTex() }));
    const lineM = M("ep33roadline", "#e3dcc4");
    const ditchM = MT("ep32ditch", concreteTex("ep32ditchT", "#b2aa98"));
    const waterM = lam("ep32ditchwater", () => ({ map: seaTex(), color: "#8fb0a0" }));
    const soilM = lam("ep33soil", () => ({ map: soilTex("ep33soilT", "#8a7350") }));
    // bahu tanah + aspal melengkung per segmen 1 m (lengkung tajam
    // butuh segmen rapat, kalau tidak patah-patah) + marka tengah/tepi
    for (let z = 16; z > -20; z -= 1) {
      const z2 = z - 1, c1 = xc(z), c2 = xc(z2);
      b.add(quad(V(c1 - 3.1, -0.015, z), V(c1 + 3.3, -0.015, z), V(c2 + 3.3, -0.015, z2), V(c2 - 3.1, -0.015, z2), 3, 1), soilM);
      b.add(quad(V(c1 - 2.2, 0.0, z), V(c1 + 2.2, 0.0, z), V(c2 + 2.2, 0.0, z2), V(c2 - 2.2, 0.0, z2), 1.4, 1), asphalt);
      // garis tepi kanan (muncul jelas saat bersih; tertutup semak saat lebat)
      b.add(quad(V(c1 + 2.02, 0.012, z), V(c1 + 2.16, 0.012, z), V(c2 + 2.16, 0.012, z2), V(c2 + 2.02, 0.012, z2), 1, 1), lineM);
      b.add(quad(V(c1 - 2.16, 0.012, z), V(c1 - 2.02, 0.012, z), V(c2 - 2.02, 0.012, z2), V(c2 - 2.16, 0.012, z2), 1, 1), lineM);
      if (((Math.floor(z) % 4) + 4) % 4 < 2)
        b.add(quad(V(c1 - 0.07, 0.014, z), V(c1 + 0.07, 0.014, z), V(c2 + 0.07, 0.014, z2), V(c2 - 0.07, 0.014, z2), 1, 1), lineM);
      // got kanan: dinding beton + air; kiri parit tanah dangkal
      const gw = gotWide ? 0.62 : 0.42;
      b.add(quad(V(c1 + 2.38, 0.02, z), V(c1 + 2.38 + gw, -0.2, z), V(c2 + 2.38 + gw, -0.2, z2), V(c2 + 2.38, 0.02, z2), 1, 1), ditchM);
      b.add(quad(V(c1 + 2.38 + gw, -0.2, z), V(c1 + 2.72 + gw, 0.03, z), V(c2 + 2.72 + gw, 0.03, z2), V(c2 + 2.38 + gw, -0.2, z2), 1, 1), ditchM);
      b.add(quad(V(c1 + 2.46, -0.1, z), V(c1 + 2.3 + gw, -0.1, z), V(c2 + 2.3 + gw, -0.1, z2), V(c2 + 2.46, -0.1, z2), 1, 2), waterM);
      b.add(quad(V(c1 - 2.72, 0.02, z), V(c1 - 2.38, -0.12, z), V(c2 - 2.38, -0.12, z2), V(c2 - 2.72, 0.02, z2), 1, 1), soilM);
    }
    // patok jalan putih-merah tepi kanan + rambu chevron tikungan kiri
    const postM = M("ep33patok", "#f2eee2"), redM = M("ep33patokRed", "#c2453a");
    for (const pz of [3.4, -0.8, -5, -9.5]) {
      const px = xc(pz) + 2.95;
      box(b, postM, px - 0.09, 0, pz - 0.09, px + 0.09, 0.78, pz + 0.09);
      box(b, redM, px - 0.095, 0.58, pz - 0.095, px + 0.095, 0.78, pz + 0.095);
    }
    // V4 rambu chevron KECIL jauh di latar (v3 raksasa berulang tiap
    // beat). Hanya set lebat/got yang membutuhkannya sebagai penanda
    // tikungan; set sedang/bersih tanpa rambu.
    if (level > 0.95) {
      const sx = xc(-7) - 3.0;
      box(b, M("ep32pole", "#8a8378"), sx - 0.05, 0, -7.05, sx + 0.05, 1.9, -6.95);
      box(b, M("ep33chevron", "#f2c94c"), sx - 0.42, 1.42, -7.04, sx + 0.42, 1.9, -6.94);
      for (const ox of [-0.28, 0.06]) {
        const g1 = new THREE.BoxGeometry(0.4, 0.11, 0.04);
        b.add(g1, M("ep33chevInk", "#2b2b33"), new THREE.Matrix4().makeRotationZ(-0.72).setPosition(sx + ox, 1.76, -6.92));
        const g2 = new THREE.BoxGeometry(0.4, 0.11, 0.04);
        b.add(g2, M("ep33chevInk", "#2b2b33"), new THREE.Matrix4().makeRotationZ(0.72).setPosition(sx + ox, 1.56, -6.92));
      }
    }
    // V5 JALAN RAYA (koreksi Rangga 21 Des 18.23: jalan tidak sesuai
    // jalan raya, cuma jalan kampung lurus di antara rumah): guardrail
    // baja sisi luar tikungan (kiri) mengikuti lengkung, patok delineator
    // dua sisi, seri rambu chevron di sisi dalam. Nol rumah menempel jalan.
    const railM = M("ep33rail", "#c9ccd2"), railPostM = M("ep33railPost", "#6b7078");
    for (let z = 13; z > -16; z -= 1) {
      const z2 = z - 1, x1 = xc(z) - 3.05, x2 = xc(z2) - 3.05;
      const len = Math.hypot(x2 - x1, z2 - z), ang = Math.atan2(x2 - x1, z2 - z);
      const g = new THREE.BoxGeometry(0.07, 0.3, len + 0.06);
      b.add(g, railM, new THREE.Matrix4().makeRotationY(ang).setPosition((x1 + x2) / 2, 0.62, (z + z2) / 2));
      if (Math.round(z) % 3 === 0) box(b, railPostM, x1 - 0.06, 0, z - 0.06, x1 + 0.06, 0.66, z + 0.06);
    }
    for (const pz of [8, 4.5, 1, -2.5, -6, -9.5, -13]) {
      for (const side of [-1, 1]) {
        const px = xc(pz) + side * 2.95;
        box(b, postM, px - 0.08, 0, pz - 0.08, px + 0.08, 0.82, pz + 0.08);
        box(b, redM, px - 0.085, 0.6, pz - 0.085, px + 0.085, 0.82, pz + 0.085);
      }
    }
    for (const cz of [-3.5, -6.5, -9.5]) {
      const sx = xc(cz) + 3.55;
      box(b, M("ep32pole", "#8a8378"), sx - 0.05, 0, cz - 0.05, sx + 0.05, 1.75, cz + 0.05);
      box(b, M("ep33chevron", "#f2c94c"), sx - 0.46, 1.28, cz - 0.05, sx + 0.46, 1.78, cz + 0.05);
      for (const ox of [-0.3, 0.08]) {
        const g1 = new THREE.BoxGeometry(0.42, 0.12, 0.04);
        b.add(g1, M("ep33chevInk", "#2b2b33"), new THREE.Matrix4().makeRotationZ(-0.72).setPosition(sx + ox, 1.64, cz + 0.07));
        const g2 = new THREE.BoxGeometry(0.42, 0.12, 0.04);
        b.add(g2, M("ep33chevInk", "#2b2b33"), new THREE.Matrix4().makeRotationZ(0.72).setPosition(sx + ox, 1.42, cz + 0.07));
      }
    }
    // semak/rumput: rumpun kerucut ramping bergerombol, tinggi = level.
    // Sedang: dekat zona aksi sudah rendah (progres), jauh masih tinggi.
    const greens = ["#3f7038", "#4c8140", "#5a9148", "#6aa354", "#54854a", "#7ab35e"];
    const gm = greens.map((c) => lam("ep33blade" + c, () => ({ color: c })));
    const rnd = (i: number, s: number) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
    const clump = (x: number, z: number, h: number, seed: number) => {
      // V4 rumpun daun: bola pipih tumpang-tindih hijau bervariasi,
      // bukan kerucut berduri abu-abu v3. Pucuk rumput tipis sedikit.
      for (let k = 0; k < 9; k++) {
        const a = rnd(seed, k) * Math.PI * 2, rr = rnd(seed, k + 9) * 0.34;
        const r = 0.13 + rnd(seed, k + 20) * 0.14;
        const g = new THREE.SphereGeometry(r, 10, 7);
        b.add(g, gm[(seed + k) % gm.length],
          new THREE.Matrix4().compose(
            V(x + Math.cos(a) * rr, h * (0.32 + rnd(seed, k + 30) * 0.42), z + Math.sin(a) * rr),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd(seed, k + 50) * 3, 0)),
            V(1.2, 0.62, 1)));
      }
      for (let k = 0; k < 3; k++) {
        const bh = h * (0.95 + rnd(seed, k + 60) * 0.35);
        const g = new THREE.ConeGeometry(0.045, bh, 5);
        const tilt = (rnd(seed, k + 70) - 0.5) * 0.5;
        b.add(g, gm[(seed + k + 2) % gm.length],
          new THREE.Matrix4().compose(
            V(x + (rnd(seed, k + 80) - 0.5) * 0.5, bh / 2, z + (rnd(seed, k + 90) - 0.5) * 0.5),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, tilt * 0.7)),
            V(1, 1, 1)));
      }
    };
    for (let i = 0; i < 260; i++) {
      const z = 11 - i * 0.12 + (rnd(i, 1) - 0.5) * 0.5;
      const side = i % 6 === 5 ? -1 : 1; // kanan dominan: dinding sisi dalam tikungan
      // kanan rapat menempel tepi (mulai tepat di luar got), kiri lebih jauh
      const off = side > 0 ? 2.95 + rnd(i, 2) * 2.3 : 3.5 + rnd(i, 2) * 2.4; // V4 mundur: foreground tidak menelan frame
      const x = xc(z) + side * off;
      let h = level * (1.15 + rnd(i, 3) * 0.8); // V4 lebat setinggi dada-kepala, titik buta terbaca tanpa dinding
      if (level > 0.3 && level < 0.8) { // sedang: progres dari dekat ke jauh
        const f = Math.max(0.22, Math.min(1, (2.0 - z) / 7 + 0.35));
        h *= f;
      }
      if (side < 0) h *= 0.16;
      if (z > 4.6) continue; // V4 foreground dekat kamera: kosong, jangan menelan frame
      if (side > 0 && z > 3.2) h *= 0.12;
      
      clump(x, z, Math.max(0.14, h), i + 7);
    }
    // gerombol semak daun di antara rumput (lebat/sedang), bunga kecil bersih
    if (level > 0.3) {
      for (let i = 0; i < 24; i++) {
        const z = 8.5 - i * 0.95, x = xc(z) + 3.0 + rnd(i, 60) * 1.7;
        let s = level * (1.15 + rnd(i, 61) * 0.6); if (z > 4.2) continue; if (z > 3.2) s *= 0.25;
        if (level < 0.8) s *= Math.max(0.3, Math.min(1, (2.0 - z) / 7 + 0.35));
        this.bush(b, x, 0, z, s, ["#5d8a48", "#4e7d3e", "#6d9a52"][i % 3]);
      }
    } else {
      const cols = ["#e86e8a", "#f2c94c", "#f7f2e4"];
      for (let i = 0; i < 26; i++) {
        const z = 8 - i * 0.75, x = xc(z) + 3.15 + rnd(i, 70) * 1.6;
        const g = new THREE.SphereGeometry(0.07, 8, 6);
        b.add(g, M("ep33flower" + cols[i % 3], cols[i % 3]), new THREE.Matrix4().makeTranslation(x, 0.3, z));
      }
    }
    // tumpukan potongan rumput (sedang/bersih): gundukan pipih hijau kering
    if (level < 0.8) {
      const pileM = lam("ep33pile", () => ({ map: leafTex(), color: "#9aa86e" }));
      for (const [pz, ps] of [[5.6, 1.1], [2.2, 1.3], [-1.4, 1.0], [-4.6, 1.2]] as const) {
        const g = new THREE.SphereGeometry(0.55 * ps, 12, 8);
        b.add(g, pileM, new THREE.Matrix4().compose(
          V(xc(pz) + 3.35, 0.1, pz), new THREE.Quaternion(), V(1.25, 0.42, 1)));
      }
    }
    // V5: tepi jalan raya = hutan/kebun + lereng, NOL rumah/pagar/
    // jemuran menempel jalan (itu yang membuat v4 terbaca jalan kampung).
    this.palm(b, -6.4, 6.4, 1.12, 0.12); this.palm(b, 7.4, 1.8, 1.18, -0.13);
    this.palm(b, -6.8, -3.2, 1.22, 0.1); this.palm(b, 8.2, -5.4, 1.08, -0.11);
    this.banana(b, -5.6, 0.4, 1.1); this.banana(b, 6.8, 5.6, 1.05);
    this.tallTree(b, -7.4, 0, -7.8, 1.35); this.tallTree(b, 9.2, 0, -1.8, 1.3);
    this.tallTree(b, -8.6, 0, 2.8, 1.28); this.tallTree(b, 9.8, 0, -9.5, 1.38);
    this.tallTree(b, -9.4, 0, -12.5, 1.42); this.bush(b, -5.2, 0, -9.8, 1.3);
    this.bush(b, 6.2, 0, -12.8, 1.35, "#8b9a76");
    b.build(this.sets[name]);
    this.clouds(this.sets[name]);
  }

  /** jalan kampung: rumah dua sisi, baileo jauh, kelapa, bukit+teluk */
  private buildJalan() {
    const b = new Batch();
    const roofM = lam("ep32roof", () => ({ map: roofTex2(), color: "#c9b69c", side: THREE.DoubleSide }));
    this.ground(b, "ep32grassJ");
    this.road(b);
    this.backdrop(b);
    this.baileo(b, 0, -17.5, 0.92);
    const cols = ["#e8d8b4", "#dcc8a0", "#e4d0ac", "#d8c4a8", "#e0cca6", "#d4c2a4"];
    for (let i = 0; i < 4; i++) {
      this.house(b, -6.9, 6.5 - i * 6.4, 5.8, cols[i % 6], roofM, 0);
      this.house(b, 6.9, 3.4 - i * 6.4, 5.8, cols[(i + 3) % 6], roofM, 0);
    }
    this.palm(b, -4.3, 5.2, 1.05, 0.12); this.palm(b, 4.5, 0.6, 1.15, -0.14);
    this.palm(b, -4.6, -4.4, 1.2, 0.1); this.palm(b, 4.7, -8.2, 1.05, -0.1);
    this.tallTree(b, -5.4, 0, -1.8, 1.25); this.tallTree(b, 5.6, 0, -5.6, 1.3);
    this.banana(b, -4.1, 2.2, 1.1); this.banana(b, 4.2, 6.4, 1.05);
    this.bush(b, -3.6, 0, 7.6, 1.1); this.bush(b, 3.7, 0, 4.4, 1.15);
    this.bush(b, -3.8, 0, -6.8, 1.05, "#8b9a76"); this.bush(b, 3.9, 0, -2.6, 1.1, "#8b9a76");
    this.clutter(b, -9.6, 0, 1.4); this.clutter(b, 5.4, 0, -3.4);
    this.fence(b, -9.4, -4.2, 0, 8.6); this.fence(b, 4.2, 9.4, 0, 8.6);
    // tiang listrik + kabel hint
    const pole = M("ep32pole", "#8a8378");
    for (const [px, pz] of [[-3.6, 9], [-3.6, -1], [-3.6, -11]] as const) {
      box(b, pole, px - 0.09, 0, pz - 0.09, px + 0.09, 6.4, pz + 0.09);
      box(b, pole, px - 0.8, 5.9, pz - 0.06, px + 0.8, 6.02, pz + 0.06);
    }
    b.build(this.sets.jalan);
    this.clouds(this.sets.jalan);
  }

  /** kampung aerial/wide: baileo tengah, gereja kanan, rumah lereng, teluk */
  private buildKampung() {
    const b = new Batch();
    const roofM = lam("ep32roof", () => ({ map: roofTex2(), color: "#c9b69c", side: THREE.DoubleSide }));
    this.ground(b, "ep32grassK");
    this.road(b, 2.0);
    this.backdrop(b);
    this.baileo(b, -1.2, -10.5, 1.0);
    this.house(b, 7.6, -11.5, 6.0, "#e4d0ac", roofM, 0.35);
    const cols = ["#e8d8b4", "#dcc8a0", "#e4d0ac", "#d8c4a8", "#e0cca6", "#d4c2a4"];
    for (let i = 0; i < 3; i++) {
      this.house(b, -7.0, 5.6 - i * 6.2, 5.9, cols[i % 6], roofM, i * 0.35);
      this.house(b, 7.1, 2.6 - i * 6.2, 5.9, cols[(i + 2) % 6], roofM, i * 0.35);
    }
    this.house(b, -12.5, -8.5, 6.2, cols[4], roofM, 0.7);
    this.house(b, 13.2, -6.5, 6.0, cols[1], roofM, 0.7);
    this.palm(b, -4.4, 4.6, 1.1, 0.13); this.palm(b, 4.5, 0.2, 1.18, -0.13);
    this.palm(b, -4.8, -4.8, 1.22, 0.1); this.palm(b, 5.0, -9.6, 1.05, -0.1);
    this.tallTree(b, -5.6, 0, -1.4, 1.3); this.tallTree(b, 5.8, 0, -4.2, 1.25);
    this.banana(b, -4.2, 1.6, 1.12); this.banana(b, 4.3, 6.0, 1.05);
    this.bush(b, -3.7, 0, 7.2, 1.12); this.bush(b, 3.8, 0, 4.0, 1.15);
    this.bush(b, -3.9, 0, -7.0, 1.05, "#8b9a76"); this.bush(b, 4.0, 0, -2.2, 1.1, "#8b9a76");
    this.clutter(b, -9.8, 0, 0.8); this.clutter(b, 5.6, 0, -1.2);
    this.fence(b, -9.6, -4.4, 0, 8.4); this.fence(b, 4.4, 9.6, 0, 8.4);
    b.build(this.sets.kampung);
    this.clouds(this.sets.kampung);
  }

  /** halaman baileo: panggung, batu teung, kelapa, rumah latar */
  // @ts-expect-error set Ep31/32 tidak dipakai Ep33
  private buildBaileo() {
    const b = new Batch();
    const roofM = lam("ep32roof", () => ({ map: roofTex2(), color: "#c9b69c", side: THREE.DoubleSide }));
    this.ground(b, "ep32grassB");
    this.backdrop(b);
    // halaman tanah padat depan baileo
    b.add(quad(V(-7.5, 0.012, 10), V(7.5, 0.012, 10), V(7.5, 0.012, -3.4), V(-7.5, 0.012, -3.4), 5, 4),
      lam("ep32yard", () => ({ map: soilTex("ep32yardT", "#a8895e") })));
    this.baileo(b, 0, -5.6, 1.05);
    // Ep32: halaman pendopo bank sampah (batu teung dibuang)
    this.house(b, -10.5, -6.5, 6.0, "#e8d8b4", roofM, 0);
    this.house(b, 10.8, -7.0, 6.2, "#dcc8a0", roofM, 0);
    this.palm(b, -5.6, -1.6, 1.18, 0.13); this.palm(b, 5.8, -2.2, 1.24, -0.14);
    this.palm(b, -6.4, 4.6, 1.02, 0.1); this.palm(b, 6.6, 5.0, 1.06, -0.1);
    this.tallTree(b, -7.8, 0, 1.8, 1.3); this.tallTree(b, 8.0, 0, 2.2, 1.28);
    this.banana(b, -5.0, 6.6, 1.1); this.banana(b, 5.2, 7.0, 1.05);
    this.bush(b, -4.6, 0, 2.8, 1.12); this.bush(b, 4.7, 0, 3.2, 1.15);
    this.clutter(b, -9.4, 0, 2.6); this.clutter(b, 6.2, 0, 0.6);
    this.fence(b, -9.2, -5.2, 0, 8.2); this.fence(b, 5.2, 9.2, 0, 8.2);
    b.build(this.sets.baileo);
    this.clouds(this.sets.baileo);
  }

  /** rumah soa: rumah tua terbuka, panggung, tikar, foto leluhur (tanpa tulisan) */
  // @ts-expect-error set Ep31/32 tidak dipakai Ep33
  private buildRumahSoa() {
    const b = new Batch();
    const roofM = lam("ep32roof", () => ({ map: roofTex2(), color: "#c9b69c", side: THREE.DoubleSide }));
    const wood = MT("ep32wood", barkTex()), woodDark = M("ep32woodDark", "#6e4f36");
    this.ground(b, "ep32grassR");
    this.backdrop(b);
    // panggung + lantai papan
    box(b, wood, -4.4, 0.12, -3.4, 4.4, 0.35, 3.1);
    for (const px of [-4.0, -1.4, 1.4, 4.0]) for (const pz of [-3.0, 2.7])
      box(b, woodDark, px - 0.11, 0, pz - 0.11, px + 0.11, 0.14, pz + 0.11);
    // dinding belakang plester + samping sebagian
    box(b, MT("ep32soaWall", plasterTex("ep32soaP", "#e2d2ae", "170,148,108")), -4.4, 0.35, -3.45, 4.4, 3.5, -3.2);
    box(b, MT("ep32soaWallL", plasterTex("ep32soaLP", "#dccaa6", "170,148,108")), -4.4, 0.35, -3.3, -4.16, 3.5, 1.6);
    box(b, MT("ep32soaWallR", plasterTex("ep32soaRP", "#e0cea8", "170,148,108")), 4.16, 0.35, -3.3, 4.4, 3.5, 1.6);
    // jendela belakang berbingkai + kaca
    for (const wx of [-2.7, 2.7]) {
      box(b, M("ep32frame", "#7a4b2a"), wx - 0.62, 1.55, -3.22, wx + 0.62, 2.85, -3.14);
      box(b, MT("ep32glass", glassTex("ep32glassT", "#cfe6f2", "#7fb8d8")), wx - 0.5, 1.66, -3.18, wx + 0.5, 2.74, -3.1);
      box(b, M("ep32frame", "#7a4b2a"), wx - 0.04, 1.6, -3.16, wx + 0.04, 2.8, -3.08);
    }
    // bingkai foto leluhur tengah (siluet, tanpa tulisan)
    box(b, woodDark, -0.55, 2.0, -3.2, 0.55, 3.05, -3.12);
    box(b, M("ep32photo", "#c9b18a"), -0.44, 2.11, -3.14, 0.44, 2.94, -3.08);
    // tikar pandan tengah + bantal duduk
    b.add(quad(V(-2.5, 0.37, 2.0), V(2.5, 0.37, 2.0), V(2.5, 0.37, -1.4), V(-2.5, 0.37, -1.4), 3, 2),
      lam("ep32tikar", () => ({ map: fabricTex("ep32tikarF", "#c9a86a", "120,92,52") })));
    for (const [px, pz, cc] of [[-1.9, -0.9, "#a84a5a"], [1.9, -0.9, "#3f7a6e"], [-1.9, 1.3, "#5a8fc2"], [1.9, 1.3, "#c2a24a"]] as const)
      box(b, MT("ep32cush" + cc, fabricTex("ep32cushF" + cc, cc, "40,40,50")), px - 0.34, 0.37, pz - 0.3, px + 0.34, 0.52, pz + 0.3);
    // plafon + atap overhang + tiang teras
    b.add(quad(V(-4.4, 3.48, 3.1), V(4.4, 3.48, 3.1), V(4.4, 3.48, -3.4), V(-4.4, 3.48, -3.4), 5, 3),
      lam("ep32ceiling", () => ({ map: barkTex(), color: "#d8c4a4", side: THREE.DoubleSide })));
    b.add(quad(V(-5.2, 3.62, 3.7), V(5.2, 3.62, 3.7), V(5.2, 4.7, -0.4), V(-5.2, 4.7, -0.4), 5.5, 2.4), roofM);
    b.add(quad(V(5.2, 3.62, -4.5), V(-5.2, 3.62, -4.5), V(-5.2, 4.7, -0.4), V(5.2, 4.7, -0.4), 5.5, 2.4), roofM);
    for (const px of [-3.9, 3.9]) {
      const post = new THREE.CylinderGeometry(0.09, 0.1, 3.6, 10);
      b.add(post, wood, new THREE.Matrix4().makeTranslation(px, 1.8, 2.85));
    }
    // tangga + halaman + clutter + pohon
    for (let i = 0; i < 2; i++) box(b, wood, -0.8, 0.06 + i * 0.13, 3.1 + (1 - i) * 0.36, 0.8, 0.18 + i * 0.13, 3.46 + (1 - i) * 0.36);
    this.house(b, -10.8, -5.5, 6.0, "#e8d8b4", roofM, 0);
    this.house(b, 11.0, -6.0, 6.2, "#dcc8a0", roofM, 0);
    this.palm(b, -5.8, 2.6, 1.12, 0.12); this.palm(b, 6.0, 2.2, 1.18, -0.13);
    this.tallTree(b, -7.4, 0, -1.2, 1.28); this.tallTree(b, 7.6, 0, -1.6, 1.3);
    this.banana(b, -5.2, 5.4, 1.1); this.banana(b, 5.4, 5.8, 1.05);
    this.bush(b, -4.9, 0, 4.2, 1.12); this.bush(b, 5.0, 0, 4.5, 1.15);
    this.clutter(b, -9.2, 0, 2.2); this.clutter(b, 6.0, 0, 0.2);
    b.build(this.sets.rumahsoa);
    this.clouds(this.sets.rumahsoa);
  }

  /** parigi: sumur tua batu berlumut, tiang+palang timba, kelapa, rumah latar */
  // @ts-expect-error set Ep31/32 tidak dipakai Ep33
  private buildParigi() {
    const b = new Batch();
    const roofM = lam("ep32roof", () => ({ map: roofTex2(), color: "#c9b69c", side: THREE.DoubleSide }));
    const wood = MT("ep32wood", barkTex()), woodDark = M("ep32woodDark", "#6e4f36");
    this.ground(b, "ep32grassP");
    this.backdrop(b);
    // pelataran batu basah keliling sumur
    const apron = new THREE.CylinderGeometry(2.5, 2.7, 0.14, 22);
    b.add(apron, MT("ep32apron", concreteTex("ep32apronT", "#a8a090")), new THREE.Matrix4().makeTranslation(0, 0.07, 0));
    // dinding sumur batu: silinder luar + bibir + lubang gelap + air jauh di bawah
    const stone = lam("ep32wellstone", () => ({ map: soilTex("ep32wellT", "#7d7668"), color: "#c4bcac" }));
    const wallG = new THREE.CylinderGeometry(1.18, 1.3, 0.98, 20, 1, true);
    b.add(wallG, lam("ep32wellwall", () => ({ map: soilTex("ep32wellWT", "#7d7668"), color: "#c4bcac", side: THREE.DoubleSide })),
      new THREE.Matrix4().makeTranslation(0, 0.62, 0));
    const rim = new THREE.TorusGeometry(1.14, 0.13, 10, 24);
    b.add(rim, stone, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 1.12, 0));
    const inner = new THREE.CylinderGeometry(1.02, 1.02, 0.9, 20, 1, true);
    b.add(inner, M("ep32welldark", "#3a3f3a"), new THREE.Matrix4().makeTranslation(0, 0.68, 0));
    const water = new THREE.CircleGeometry(1.0, 22);
    b.add(water, lam("ep32wellwater", () => ({ map: seaTex(), color: "#7fa8b8" })),
      new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 0.42, 0));
    // lumut hijau menempel dinding luar (dibersihkan di beat 13 via fx)
    const moss = M("ep32moss", "#5d7a4a");
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.3;
      const g = new THREE.SphereGeometry(0.17 + (i % 3) * 0.05, 9, 7);
      b.add(g, moss, new THREE.Matrix4().compose(
        V(Math.cos(a) * 1.24, 0.35 + (i % 4) * 0.2, Math.sin(a) * 1.24), new THREE.Quaternion(), V(1, 0.65, 0.45)));
    }
    // tiang + palang + katrol timba
    for (const px of [-1.45, 1.45]) {
      const post = new THREE.CylinderGeometry(0.09, 0.11, 2.7, 10);
      b.add(post, wood, new THREE.Matrix4().makeTranslation(px, 1.35, 0));
    }
    const beam = new THREE.CylinderGeometry(0.075, 0.075, 3.2, 10);
    b.add(beam, woodDark, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, 2.62, 0));
    const pulley = new THREE.TorusGeometry(0.14, 0.045, 8, 16);
    b.add(pulley, M("ep32pulley", "#6e7278"), new THREE.Matrix4().makeTranslation(0, 2.48, 0));
    // ember-ember cadangan + gayung di pelataran
    for (const [ex, ez, cc] of [[-2.0, 1.5, "#5a8fc2"], [2.05, 1.35, "#c2453a"], [1.75, -1.3, "#3f7a6e"]] as const) {
      const pail = new THREE.CylinderGeometry(0.26, 0.2, 0.44, 14, 1, true);
      b.add(pail, lam("ep32pail" + cc, () => ({ color: cc, side: THREE.DoubleSide })), new THREE.Matrix4().makeTranslation(ex, 0.36, ez));
    }
    this.house(b, -8.6, -6.0, 6.0, "#e8d8b4", roofM, 0);
    this.house(b, 8.8, -6.4, 6.2, "#dcc8a0", roofM, 0);
    this.baileo(b, 0, -14.5, 0.85);
    this.palm(b, -3.9, -2.4, 1.25, 0.14); this.palm(b, 4.1, -2.8, 1.18, -0.12);
    this.tallTree(b, -6.2, 0, 1.6, 1.3); this.tallTree(b, 6.4, 0, 1.2, 1.26);
    this.banana(b, -3.4, 3.4, 1.1); this.banana(b, 3.6, 3.8, 1.05);
    this.bush(b, -3.1, 0, 0.8, 1.05); this.bush(b, 3.2, 0, 0.4, 1.1);
    this.clutter(b, -8.4, 0, 1.8); this.clutter(b, 5.6, 0, -0.6);
    b.build(this.sets.parigi);
    this.clouds(this.sets.parigi);
  }

  /** gereja malam Natal: menara lonceng, pohon Natal, halaman, rumah latar */
  // @ts-expect-error set Ep31/32 tidak dipakai Ep33
  private buildGereja() {
    const b = new Batch();
    const roofM = lam("ep32roof", () => ({ map: roofTex2(), color: "#c9b69c", side: THREE.DoubleSide }));
    this.ground(b, "ep32grassG");
    this.backdrop(b);
    b.add(quad(V(-7.5, 0.012, 11), V(7.5, 0.012, 11), V(7.5, 0.012, -3.2), V(-7.5, 0.012, -3.2), 5, 4),
      lam("ep32yardG", () => ({ map: concreteTex("ep32yardGT", "#b8b0a0") })));
    this.church(b, 0.6, -5.2, 1.08);
    this.xmasTree(b, 4.3, -1.6, 1.05);
    this.xmasTree(b, -5.2, 1.8, 0.72);
    this.house(b, -10.6, -5.0, 6.0, "#e8d8b4", roofM, 0);
    this.house(b, 11.2, -5.6, 6.2, "#dcc8a0", roofM, 0);
    this.palm(b, -6.2, -2.6, 1.2, 0.12); this.palm(b, 6.8, -3.0, 1.15, -0.12);
    this.tallTree(b, -8.0, 0, 2.4, 1.28); this.tallTree(b, 8.4, 0, 2.0, 1.26);
    this.bush(b, -4.4, 0, 3.6, 1.1); this.bush(b, 4.6, 0, 4.0, 1.12);
    // lampu halaman
    for (const lx of [-3.4, 3.6]) {
      box(b, M("ep32pole", "#8a8378"), lx - 0.06, 0, 5.2, lx + 0.06, 3.1, 5.32);
      const g = new THREE.SphereGeometry(0.17, 12, 9);
      b.add(g, M("ep32lampbulb", "#ffe2a8"), new THREE.Matrix4().makeTranslation(lx, 3.25, 5.26));
    }
    b.build(this.sets.gereja);
    this.clouds(this.sets.gereja);
  }

  /** pelabuhan malam: dermaga, kapal besar bersirene, laut, lampu, bukit */
  // @ts-expect-error set Ep31/32 tidak dipakai Ep33
  private buildPelabuhan() {
    const b = new Batch();
    this.backdrop(b, -0.55);
    // laut depan-belakang
    b.add(quad(V(-70, -0.5, 4), V(70, -0.5, 4), V(70, -0.5, -70), V(-70, -0.5, -70), 8, 5),
      lam("ep32seaP", () => ({ map: seaTex() })));
    // dermaga beton + bollard + lampu
    box(b, MT("ep32dock", concreteTex("ep32dockT", "#a8a294")), -11, -0.3, 1.6, 11, 0.32, 10.5);
    for (let i = 0; i < 6; i++) {
      const bol = new THREE.CylinderGeometry(0.16, 0.2, 0.55, 12);
      b.add(bol, M("ep32bollard", "#37404d"), new THREE.Matrix4().makeTranslation(-8.5 + i * 3.4, 0.58, 2.1));
    }
    for (const lx of [-6.5, 0, 6.5]) {
      box(b, M("ep32pole", "#8a8378"), lx - 0.07, 0.3, 6.8, lx + 0.07, 4.3, 6.94);
      box(b, M("ep32pole", "#8a8378"), lx - 0.07, 4.2, 5.9, lx + 0.07, 4.34, 6.94);
      const g = new THREE.SphereGeometry(0.19, 12, 9);
      b.add(g, M("ep32lampbulb", "#ffe2a8"), new THREE.Matrix4().makeTranslation(lx, 4.12, 5.95));
    }
    // kapal penumpang besar: lambung, dek bertingkat jendela menyala, cerobong sirene
    const hull = M("ep32hull", "#2e4a66"), hullStripe = M("ep32hullStripe", "#c2453a");
    const deck = MT("ep32deck", plasterTex("ep32deckP", "#e8e2d2", "150,140,120"));
    const winGlow = M("ep32winGlow", "#ffd98a");
    box(b, hull, -8.6, -0.4, -19.5, 8.6, 2.1, -15.2);
    box(b, hullStripe, -8.65, 1.75, -19.55, 8.65, 2.15, -15.15);
    // haluan miring kanan
    b.add(quad(V(8.6, -0.4, -15.2), V(11.4, 0.9, -17.3), V(11.4, 2.1, -17.3), V(8.6, 2.1, -15.2), 1, 1), hull);
    b.add(quad(V(8.6, 2.1, -19.5), V(11.4, 2.1, -17.3), V(11.4, 0.9, -17.3), V(8.6, -0.4, -19.5), 1, 1), hull);
    for (let d = 0; d < 3; d++) {
      const w = 13.5 - d * 1.7, y = 2.15 + d * 1.35;
      box(b, deck, -w / 2 - 0.6, y, -18.9 + d * 0.35, w / 2 - 0.6, y + 1.28, -15.7 + d * 0.3);
      for (let i = 0; i < 11 - d; i++)
        box(b, winGlow, -w / 2 - 0.1 + i * 1.18, y + 0.42, -15.68 + d * 0.3, -w / 2 + 0.55 + i * 1.18, y + 0.92, -15.6 + d * 0.3);
    }
    // cerobong + tiang + lampu navigasi
    const funnel = new THREE.CylinderGeometry(0.85, 1.0, 2.6, 16);
    b.add(funnel, M("ep32funnel", "#37404d"), new THREE.Matrix4().makeTranslation(-2.6, 7.2, -17.2));
    box(b, hullStripe, -3.5, 7.9, -18.05, -1.7, 8.35, -16.35);
    box(b, M("ep32mast", "#5a5148"), 4.6, 6.2, -17.3, 4.78, 10.4, -17.12);
    const nav = new THREE.SphereGeometry(0.16, 10, 8);
    b.add(nav, M("ep32navlight", "#ffe98a"), new THREE.Matrix4().makeTranslation(4.69, 10.55, -17.2));
    const nav2 = new THREE.SphereGeometry(0.13, 10, 8);
    b.add(nav2, M("ep32navred", "#ff7a6a"), new THREE.Matrix4().makeTranslation(10.9, 2.6, -17.2));
    // perahu kecil + peti dermaga
    box(b, M("ep32boat", "#7a94a8"), -7.6, -0.25, -6.4, -4.4, 0.55, -4.9);
    box(b, MT("ep32wood", barkTex()), 5.4, 0.32, 4.4, 6.5, 1.15, 5.5);
    box(b, MT("ep32wood", barkTex()), 6.6, 0.32, 4.6, 7.5, 0.95, 5.5);
    b.build(this.sets.pelabuhan);
    this.clouds(this.sets.pelabuhan);
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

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
    scene.fog = this.fog;
    scene.background = null;
    for (const n of Object.keys(this.sets)) this.sets[n].visible = n === s.set;
    this.sky.visible = true;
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

void sawahTex; void sandTex; void ceramicTex; void asphaltTex;
