// Dunia Ep.27 Air Berkah Kudus: eksterior rumah kampung Kudus (genteng lumut,
// plaster stain, jemuran, pot, semak bergerombol, rumput desaturasi) +
// penampang bawah tanah (pipa PDAM bocor -> celah fondasi). Tanpa label.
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
const grassTex2 = () => rep(ctex("ep27grass2", 1024, 1024, (g, r) => {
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
const roofTex2 = () => rep(ctex("ep27roof2", 1024, 1024, (g, r) => {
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
const leafTex = () => rep(ctex("ep27leafT", 512, 512, (g, r) => {
  g.fillStyle = "#4d7a44"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = r() * 512, y = r() * 512, a = r() * Math.PI, l = 16 + r() * 26;
    g.strokeStyle = `rgba(${60 + r() * 60 | 0},${120 + r() * 70 | 0},${55 + r() * 40 | 0},0.75)`; g.lineWidth = 5 + r() * 5; g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5); g.stroke();
  }
}), 2, 2);
const barkTex = () => rep(ctex("ep27bark", 256, 512, (g, r) => {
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
const asphaltTex = () => rep(ctex("ep27asphalt", 512, 512, (g, r) => {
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
    R.add(this.hemi, this.sun, this.sun.target);
    this.buildExterior();
    this.buildUnder();
    R.add(this.exterior, this.under);
  }

  private buildExterior() {
    const b = new Batch();
    const grass = lam("ep27grass", () => ({ map: grassTex2() }));
    b.add(quad(V(-40, -0.02, 34), V(40, -0.02, 34), V(40, -0.02, -26), V(-40, -0.02, -26), 14, 10), grass);
    const facade = MT("ep27facadeM", plasterTex("ep27facadeP", "#f0e2c0", "190,160,112"));
    const teal = M("ep27teal2", "#2f7a72"), cream = M("ep27cream", "#f5e6c4");
    const roofM = MT("ep27roof", roofTex2());
    const frame = M("ep27frame2", "#7a4b2a");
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
    box(b, MT("ep27porch", ceramicTex("ep27porchT", "#d9c8a4", "#cdbb96")), -3.2, 0, 0.4, 2.4, 0.28, 1.7); // lantai teras keramik
    for (const x of [-3.0, 2.15]) box(b, frame, x, 0.28, 1.5, x + 0.16, 2.6, 1.66);
    box(b, roofM, -3.4, 2.6, 0.3, 2.65, 2.78, 1.95); // atap teras
    // FONDASI teras: batu belah + plinth, noda basah + celah rembesan di x=0.85
    box(b, MT("ep27found", soilTex("ep27foundT", "#8d8272")), -3.2, 0, 1.58, 2.4, 0.3, 1.72);
    box(b, M("ep27plinth", "#7a7264"), -3.2, 0.3, 1.6, 2.4, 0.62, 1.7);
    box(b, M("ep27wet", "#4e5a52"), 0.58, 0.02, 1.7, 1.14, 0.6, 1.735); // stain basah rembesan
    box(b, M("ep27wet2", "#5d6d60"), 0.68, 0.3, 1.72, 1.02, 0.62, 1.74);
    box(b, M("ep27crackF", "#2e2a24"), 0.82, 0.34, 1.73, 0.88, 0.62, 1.745); // celah fondasi (sumber air)
    box(b, M("ep27crackF2", "#2e2a24"), 0.88, 0.44, 1.73, 1.0, 0.49, 1.745);
    box(b, teal, -1.95, 0.28, 0.4, -1.15, 2.35, 0.52); // pintu
    box(b, MT("ep27glass2", glassTex("ep27glassT2", "#cfe6f2", "#7fb8d8")), 1.1, 1.25, 0.4, 2.5, 2.45, 0.5);
    box(b, frame, 1.02, 1.17, 0.42, 2.58, 2.53, 0.47);
    box(b, MT("ep27glass3", glassTex("ep27glassT2", "#cfe6f2", "#7fb8d8")), -3.0, 1.35, 0.4, -2.35, 2.3, 0.5);
    // jalan setapak, bekas bakaran di halaman, pagar, pohon, rumah tetangga
    b.add(quad(V(-1.9, 0.01, 9), V(-0.9, 0.01, 9), V(-1.15, 0.01, 1.7), V(-1.95, 0.01, 1.7), 1, 4), MT("ep27path", concreteTex("ep27conc")));
    for (let x = -6; x <= 6; x += 0.85) if (Math.abs(x + 1.5) > 0.8) box(b, M("ep27fence", "#c9a86a"), x, 0, 5.6, x + 0.12, 0.72, 5.72);
    box(b, M("ep27fence2", "#b8935a"), -6.2, 0.46, 5.62, 6.2, 0.58, 5.7);
    const trunk = MT("ep27trunk", barkTex()), leaf = lam("ep27leaf", () => ({ map: leafTex(), color: "#93a184" })), leaf2 = M("ep27leaf2", "#66875a");
    for (const [x, z, s] of [[-5.2, 1.5, 1.2], [6.4, 0.5, 1.4], [-7.5, -2, 1.6], [8, -3, 1.8], [6.6, 5.4, 0.75]] as const) {
      box(b, trunk, x - 0.13 * s, 0, z - 0.13 * s, x + 0.13 * s, 1.7 * s, z + 0.13 * s);
      for (const [ox, oy, oz, orr] of [[0, 2.55, 0, 1.05], [0.75, 2.15, 0.25, 0.72], [-0.7, 2.25, -0.2, 0.78], [0.25, 3.05, -0.15, 0.7], [-0.35, 1.95, 0.4, 0.6]] as const) {
        const c1 = new THREE.SphereGeometry(orr * s, 12, 9);
        b.add(c1, (ox + oy) % 2 ? leaf : leaf2, new THREE.Matrix4().compose(V(x + ox * s, oy * s, z + oz * s), new THREE.Quaternion(), V(1.18, 0.82, 1)));
      }
    }
    for (const [x, z, col] of [[-8.6, -3.2, "#d9a441"], [8.6, -3.6, "#c25a7a"]] as const) {
      box(b, M("ep27nb" + col, col), x - 2.6, 0, z - 2, x + 2.6, 2.7, z + 1.4);
      b.add(quad(V(x - 3, 2.7, z + 1.8), V(x + 3, 2.7, z + 1.8), V(x + 3, 4.0, z - 0.3), V(x - 3, 4.0, z - 0.3), 4, 1.6), roofM);
    }
    // kampung utk aerial: barisan rumah tetangga + jalan kampung
    const kampung: [number, number, string][] = [
      [-17, 1.5, "#d9a441"], [17, 0.5, "#7fae8c"], [-13, -11, "#c25a7a"], [0, -12.5, "#d8c8a8"],
      [13, -11, "#8fb8d8"], [-24, -6, "#e0b48c"], [24, -7, "#b8a8d8"], [-20, 9, "#a8c8a0"], [20, 9.5, "#e8d0a0"],
    ];
    for (const [x, z, col] of kampung) {
      box(b, M("ep27kg" + col, col), x - 2.7, 0, z - 2.1, x + 2.7, 2.8, z + 1.5);
      b.add(quad(V(x - 3.1, 2.8, z + 1.9), V(x + 3.1, 2.8, z + 1.9), V(x + 3.1, 4.15, z - 0.3), V(x - 3.1, 4.15, z - 0.3), 4, 1.6), roofM);
      b.add(quad(V(x + 3.1, 2.8, z - 2.5), V(x - 3.1, 2.8, z - 2.5), V(x - 3.1, 4.15, z - 0.3), V(x + 3.1, 4.15, z - 0.3), 4, 1.6), roofM);
      box(b, MT("ep27kgwin", glassTex("ep27glassT2", "#cfe6f2", "#7fb8d8")), x - 1.6, 1.25, z + 1.5, x - 0.5, 2.25, z + 1.58);
      box(b, teal, x + 0.7, 0, z + 1.5, x + 1.5, 2.1, z + 1.58);
    }
    b.add(quad(V(-34, 0.005, 10.6), V(34, 0.005, 10.6), V(34, 0.005, 7.6), V(-34, 0.005, 7.6), 16, 1), MT("ep27road", asphaltTex()));
    for (let x = -30; x <= 30; x += 4) box(b, M("ep27dash", "#f2ead8"), x, 0.012, 9.02, x + 1.8, 0.02, 9.18);
    // detail kampung ala Jadi Gini Ya/How Come: tiang listrik + kabel melengkung,
    // pohon pisang, pot tanaman teras, talang+lisplang, bukit jauh, lampu jalan
    const pole = M("ep27pole", "#8a8378");
    for (const px of [-9.5, 9.5]) {
      box(b, pole, px - 0.09, 0, 7.0, px + 0.09, 6.4, 7.18);
      box(b, pole, px - 0.85, 5.9, 7.04, px + 0.85, 6.02, 7.14);
    }
    const wireM = M("ep27wire", "#2e2c2a");
    for (const wy of [6.0, 5.72]) for (let i = 0; i < 16; i++) {
      const x0 = -9.5 + i * (19 / 16), x1 = -9.5 + (i + 1) * (19 / 16);
      const y0 = wy - Math.sin((i / 16) * Math.PI) * 0.55, y1 = wy - Math.sin(((i + 1) / 16) * Math.PI) * 0.55;
      const len = Math.hypot(x1 - x0, y1 - y0);
      const seg = new THREE.CylinderGeometry(0.009, 0.009, len, 5);
      seg.rotateZ(Math.PI / 2 - Math.atan2(y1 - y0, x1 - x0));
      b.add(seg, wireM, new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, 7.09));
    }
    for (const [bx, bz, bs] of [[-5.6, 3.6, 1], [5.9, 3.2, 1.15], [-6.8, -0.5, 1.3]] as const) {
      const stem = new THREE.CylinderGeometry(0.09 * bs, 0.13 * bs, 1.9 * bs, 10);
      b.add(stem, M("ep27banana", "#7d9a5e"), new THREE.Matrix4().makeTranslation(bx, 0.95 * bs, bz));
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const leafG = new THREE.PlaneGeometry(1.7 * bs, 0.34 * bs, 6, 1);
        const pos = leafG.attributes.position as THREE.BufferAttribute;
        for (let v = 0; v < pos.count; v++) { const lx = pos.getX(v); pos.setY(v, pos.getY(v) - Math.max(0, lx) * Math.max(0, lx) * 0.32); }
        leafG.computeVertexNormals();
        const m4 = new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(0.5));
        m4.setPosition(bx + Math.cos(a) * 0.75 * bs, 2.05 * bs, bz + Math.sin(a) * 0.75 * bs);
        b.add(leafG, MT("ep27banleaf", leafTex()), m4);
      }
    }
    for (const [px2, pz2] of [[-3.0, 1.95], [-0.65, 1.95], [2.9, 1.1]] as const) {
      const pot = new THREE.CylinderGeometry(0.17, 0.13, 0.3, 12);
      b.add(pot, M("ep27pot", "#a85f3f"), new THREE.Matrix4().makeTranslation(px2, 0.15, pz2));
      for (const [ox, oy, oz, orr] of [[0, 0.52, 0, 0.24], [0.16, 0.44, 0.08, 0.17], [-0.15, 0.46, -0.05, 0.18], [0.05, 0.66, -0.04, 0.16]] as const) {
        const bush = new THREE.SphereGeometry(orr, 10, 8);
        b.add(bush, lam("ep27bush", () => ({ map: leafTex(), color: "#8f9a80" })), new THREE.Matrix4().compose(V(px2 + ox, oy, pz2 + oz), new THREE.Quaternion(), V(1.15, 0.78, 0.95)));
      }
    }
    box(b, M("ep27gutter", "#7d848c"), -3.95, 3.02, 0.86, 3.95, 3.14, 0.98);
    const down = new THREE.CylinderGeometry(0.045, 0.045, 3.0, 8);
    b.add(down, M("ep27downpipe", "#8a929a"), new THREE.Matrix4().makeTranslation(3.7, 1.5, 0.92));
    box(b, frame, -3.95, 3.08, 0.8, 3.95, 3.2, 0.9);
    box(b, teal, -1.9, 0.35, 0.52, -1.2, 1.15, 0.56);
    box(b, teal, -1.9, 1.3, 0.52, -1.2, 2.25, 0.56);
    const knob = new THREE.SphereGeometry(0.045, 10, 8);
    b.add(knob, M("ep27knob", "#c9a45c"), new THREE.Matrix4().makeTranslation(-1.28, 1.22, 0.58));
    for (const [hx, hz, hr, hc] of [[-26, -34, 17, "#7d9a72"], [8, -40, 22, "#6e8f68"], [34, -32, 15, "#84a37a"]] as const) {
      const hill = new THREE.SphereGeometry(hr, 20, 12);
      b.add(hill, M("ep27hill" + hc, hc), new THREE.Matrix4().compose(V(hx, -hr * 0.62, hz), new THREE.Quaternion(), V(1.35, 0.62, 1)));
    }
    box(b, pole, 5.6, 0, 6.6, 5.72, 4.4, 6.72);
    box(b, pole, 5.66, 4.32, 6.66, 4.9, 4.42, 6.76);
    const lampBall = new THREE.SphereGeometry(0.13, 12, 10);
    b.add(lampBall, M("ep27streetlamp", "#fff2c8"), new THREE.Matrix4().makeTranslation(4.92, 4.28, 6.71));
    // --- clutter kampung v2.1: jemuran, kayu bakar, ember, semak, bayangan kontak ---
    const shadowM = M("ep27contact", "#4c5a3e");
    for (const [sx, sz, sr] of [[-5.2, 1.9, 1.5], [6.4, 0.9, 1.7], [4.8, 5.1, 0.9], [-3.0, 2.1, 0.4], [0.45, 2.1, 0.4], [2.9, 1.25, 0.4], [-5.6, 3.9, 0.8], [5.9, 3.5, 0.9]] as const)
      b.add(jaggedDisc(sr, sx * 3 + sz), shadowM, new THREE.Matrix4().compose(V(sx + 0.35, 0.012, sz + 0.18), new THREE.Quaternion(), V(1.25, 1, 0.8)));
    // jemuran samping rumah kiri: 2 tiang bambu + tali + baju warna-warni
    for (const jx of [-5.9, -3.7]) box(b, M("ep27bamboo", "#b8a468"), jx - 0.035, 0, 2.9, jx + 0.035, 2.05, 2.97);
    box(b, wireM, -5.9, 1.98, 2.92, -3.7, 2.01, 2.95);
    const clothCols = ["#c25a7a", "#5a8fc2", "#e8e2d2", "#3fae6a", "#e8a13a"];
    clothCols.forEach((cc, i) => {
      const cx = -5.62 + i * 0.42, ch = 0.62 + (i % 3) * 0.14;
      box(b, MT("ep27cloth" + i, fabricTex("ep27clothF" + i, cc, "40,40,50")), cx, 1.98 - ch, 2.9, cx + 0.34, 1.98, 2.96);
    });
    // tumpukan kayu bakar + ember + gayung dekat teras kanan
    for (let i = 0; i < 7; i++) {
      const log = new THREE.CylinderGeometry(0.055, 0.06, 0.85, 9); log.rotateZ(Math.PI / 2);
      b.add(log, MT("ep27log", barkTex()), new THREE.Matrix4().makeTranslation(3.35, 0.07 + Math.floor(i / 3) * 0.11, 1.55 + (i % 3) * 0.13));
    }
    const ember = new THREE.CylinderGeometry(0.19, 0.15, 0.3, 14);
    b.add(ember, M("ep27ember", "#3f7a9e"), new THREE.Matrix4().makeTranslation(2.55, 0.15, 2.15));
    const ember2 = new THREE.CylinderGeometry(0.15, 0.12, 0.24, 14);
    b.add(ember2, M("ep27ember2", "#b84a3e"), new THREE.Matrix4().makeTranslation(-3.35, 0.12, 2.3));
    // semak pagar + pot tambahan berderet di tepi teras
    for (let i = 0; i < 9; i++) {
      const sx = -5.6 + i * 1.35; if (Math.abs(sx + 1.5) < 0.9) continue;
      for (const [ox, oy, orr] of [[0, 0.3, 0.3], [0.34, 0.22, 0.22], [-0.32, 0.24, 0.24], [0.12, 0.48, 0.2]] as const) {
        const bush = new THREE.SphereGeometry(orr + (i % 3) * 0.03, 10, 8);
        b.add(bush, lam("ep27hedge", () => ({ map: leafTex(), color: "#87937a" })), new THREE.Matrix4().compose(V(sx + ox, oy, 5.35 + (i % 2) * 0.12 - 0.06), new THREE.Quaternion(), V(1.25, 0.8, 0.9)));
      }
    }
    for (const [px2, pz2] of [[-2.2, 1.95], [2.35, 1.95], [-3.35, 1.0]] as const) {
      const pot = new THREE.CylinderGeometry(0.15, 0.11, 0.27, 12);
      b.add(pot, M("ep27pot2", "#96603f"), new THREE.Matrix4().makeTranslation(px2, 0.14, pz2));
      for (const [ox, oy, orr] of [[0, 0.46, 0.22], [0.15, 0.38, 0.16], [-0.14, 0.4, 0.17]] as const) {
        const bush = new THREE.SphereGeometry(orr, 10, 8);
        b.add(bush, lam("ep27bush2", () => ({ map: leafTex(), color: "#8f9a80" })), new THREE.Matrix4().compose(V(px2 + ox, oy, pz2), new THREE.Quaternion(), V(1.15, 0.8, 0.95)));
      }
    }
    b.build(this.exterior);
    // awan kartun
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
      this.exterior.add(g);
    }
  }

  /** penampang bawah tanah: lapisan tanah, rumah di permukaan, retakan belasan meter */
  private buildUnder() {
    const b = new Batch();
    const strata: [number, number, string][] = [
      [1.15, 2.4, "#6e4a2f"], [0.1, 1.15, "#a8763e"], [-1.15, 0.1, "#8a5f3a"], [-2.5, -1.15, "#6e6252"], [-3.6, -2.5, "#57504a"],
    ];
    for (const [y0, y1, col] of strata) box(b, MT("ep27soil" + col, soilTex("ep27soilT" + col, col)), -8.5, y0, -0.7, 8.5, y1, 0);
    // bintik batu di lapisan
    const stone = M("ep27stone", "#9a8d7a");
    for (let i = 0; i < 26; i++) {
      const x = -7.8 + ((i * 3.71) % 15.6), y = 1.9 - ((i * 1.37) % 5.1), r = 0.09 + (i % 4) * 0.035;
      const g = new THREE.SphereGeometry(r, 10, 8);
      b.add(g, stone, new THREE.Matrix4().compose(V(x, y, 0.02), new THREE.Quaternion(), V(1.25, 0.8, 0.45)));
    }
    // permukaan: rumput desaturasi + rumah utama + rumah tetangga
    box(b, M("ep27surf", "#7d9470"), -8.5, 2.4, -0.7, 8.5, 2.56, 0.35);
    const facade = MT("ep27facadeU", plasterTex("ep27facadeP", "#f0e2c0", "190,160,112")), roofM = MT("ep27roofU", roofTex2());
    const frame = M("ep27frameU", "#7a4b2a"), teal = M("ep27tealU", "#2f7a72");
    box(b, facade, -3.4, 2.56, -0.55, 1.1, 5.15, 0.1);
    b.add(quad(V(-3.85, 5.15, 0.45), V(1.55, 5.15, 0.45), V(1.55, 6.35, -0.35), V(-3.85, 6.35, -0.35), 5, 1.6), roofM);
    box(b, teal, -2.5, 2.56, 0.1, -1.75, 4.35, 0.2);
    box(b, M("ep27glassU", "#7fb8d8"), -0.7, 3.55, 0.1, 0.45, 4.65, 0.2); // jendela
    box(b, frame, -0.78, 3.47, 0.08, 0.53, 4.73, 0.14);
    box(b, M("ep27glassU2", "#7fb8d8"), -3.1, 3.6, 0.1, -2.85, 4.5, 0.18);
    // lantai rumah (garis tebal di permukaan tanah)
    box(b, M("ep27slab", "#c9bda6"), -3.5, 2.34, -0.2, 1.2, 2.5, 0.3);
    box(b, M("ep27nbU", "#d9a441"), 3.7, 2.56, -0.55, 7.0, 4.85, 0.1);
    b.add(quad(V(3.35, 4.85, 0.4), V(7.35, 4.85, 0.4), V(7.35, 5.9, -0.35), V(3.35, 5.9, -0.35), 4, 1.4), roofM);
    box(b, M("ep27glassU3", "#7fb8d8"), 4.5, 3.5, 0.1, 5.5, 4.4, 0.18);
    box(b, teal, 5.9, 2.56, 0.1, 6.6, 4.2, 0.18);
    // pohon permukaan
    const trunk = M("ep27trunkU", "#7a4b2a"), leaf = M("ep27leafU", "#5d8a52");
    for (const [x, sc] of [[-5.6, 1], [2.5, 0.8], [7.9, 1.1]] as const) {
      box(b, trunk, x - 0.11 * sc, 2.56, -0.15, x + 0.11 * sc, 4.0 * sc + 0.6, 0.05);
      for (const [ox, oy, orr] of [[0, 0, 0.9], [0.55, -0.35, 0.62], [-0.52, -0.28, 0.66]] as const) {
        const c = new THREE.SphereGeometry(orr * sc, 12, 9);
        b.add(c, leaf, new THREE.Matrix4().compose(V(x + ox * sc, 4.55 * sc + 0.55 + oy * sc, -0.05), new THREE.Quaternion(), V(1.18, 0.82, 1)));
      }
    }
    // PIPA PDAM bawah tanah: badan biru-abu memanjang, sambungan + retak bocor
    // di x=-0.25; celah fondasi di atasnya = jalan pintas air ke permukaan.
    const pipeM = M("ep27pipe", "#4a6d84"), pipeHi = M("ep27pipeHi", "#8fb4c9");
    const pipe = new THREE.CylinderGeometry(0.34, 0.34, 15.5, 20); pipe.rotateZ(Math.PI / 2);
    b.add(pipe, pipeM, new THREE.Matrix4().makeTranslation(0, 0.15, 0.12));
    const pipeTop = new THREE.CylinderGeometry(0.345, 0.345, 15.5, 20, 1, false, 0, Math.PI); pipeTop.rotateZ(Math.PI / 2); pipeTop.rotateY(0.5);
    b.add(pipeTop, pipeHi, new THREE.Matrix4().makeTranslation(0, 0.16, 0.13));
    for (const jx of [-4.6, -0.25, 4.2]) {
      const joint = new THREE.CylinderGeometry(0.42, 0.42, 0.42, 20); joint.rotateZ(Math.PI / 2);
      b.add(joint, M("ep27joint", "#47657c"), new THREE.Matrix4().makeTranslation(jx, 0.15, 0.12));
    }
    box(b, M("ep27pipeCrack", "#22303c"), -0.36, 0.42, 0.3, -0.14, 0.56, 0.46); // retak bocor di atas pipa
    // fondasi teras di permukaan + celah vertikal sejajar retak pipa
    box(b, MT("ep27foundU", soilTex("ep27foundT", "#8d8272")), -3.5, 1.95, -0.1, 1.2, 2.56, 0.32);
    box(b, M("ep27crackU", "#2e2a24"), -0.31, 1.95, 0.3, -0.19, 2.56, 0.36);
    box(b, M("ep27wetU", "#4e5a52"), -0.55, 2.3, 0.3, 0.05, 2.56, 0.345);
    // jalur rembesan tanah basah dari pipa ke fondasi (noda gelap miring)
    const wetPath = new THREE.BoxGeometry(0.34, 1.55, 0.06);
    b.add(wetPath, M("ep27wetPath", "#54432e"), new THREE.Matrix4().makeRotationZ(0.06).setPosition(-0.25, 1.22, 0.08));
    b.build(this.under);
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
