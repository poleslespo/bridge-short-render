// Dunia Ep.34 Jakarta: jalan raya kota LEBAR LURUS (Daan Mogot) melintang
// frame — aspal multi-lajur, median tanaman, jalur lawan, trotoar, ruko/
// gedung, halte, deretan tambal ban, flyover, basecamp, gudang.
// BUKAN jalan kampung/tikungan: nol lengkung, nol rumah menempel aspal
// sempit, nol chevron. Tanpa label/tulisan (simbol saja).
import * as THREE from "three";
import { Batch, boxGeo, quad, V, lam, Kit } from "./build";
import { ctex, rep } from "./paint";
import { LIGHTS, LOOK } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { FPS, SHOTS, camAt } from "./story";

export type { Kit };
export const loadKit = async (): Promise<Kit> => ({});

const M = (key: string, color: string) => lam(key, () => ({ color }));
const MT = (key: string, tex: THREE.Texture) => lam(key, () => ({ map: tex }));
const box = (b: Batch, mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) =>
  b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile), mat);

const asphaltTex = () => rep(ctex("ep34asphalt", 512, 512, (g, r) => {
  g.fillStyle = "#55534f"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7000; i++) { const v = 66 + r() * 112 | 0; g.fillStyle = `rgba(${v},${v},${v - 6},${0.2 + r() * 0.25})`; g.fillRect(r() * 512, r() * 512, 3, 2); }
  for (let i = 0; i < 26; i++) { g.fillStyle = "rgba(36,36,34,0.09)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 34 + r() * 80, 15 + r() * 32, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 12; i++) { g.strokeStyle = "rgba(40,40,38,0.35)"; g.lineWidth = 2; const x = r() * 512, y = r() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 - r() * 80, y + 26 - r() * 52); g.stroke(); }
}), 10, 2);
const concreteTex = (key: string, base = "#b8b0a0") => rep(ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) { const v = 126 + r() * 92 | 0; g.fillStyle = `rgba(${v},${v - 8},${v - 24},${0.12 + r() * 0.16})`; g.fillRect(r() * 512, r() * 512, 3, 3); }
  g.strokeStyle = "rgba(92,84,70,0.65)"; g.lineWidth = 6; g.strokeRect(3, 3, 506, 506);
  g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.stroke();
}), 6, 2);
const plasterTex = (key: string, base: string) => rep(ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 30; i++) { const x = r() * 512, y = r() * 512, rad = 34 + r() * 96;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(120,104,80,${0.08 + r() * 0.1})`); gr.addColorStop(1, "rgba(120,104,80,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
  for (let i = 0; i < 3600; i++) { g.fillStyle = `rgba(110,96,74,${0.04 + r() * 0.07})`; g.fillRect(r() * 512, r() * 512, 6, 4); }
  const gr = g.createLinearGradient(0, 392, 0, 512); gr.addColorStop(0, "rgba(80,66,48,0)"); gr.addColorStop(1, "rgba(80,66,48,0.32)");
  g.fillStyle = gr; g.fillRect(0, 392, 512, 120);
}), 2, 1);
const glassTex = (key: string, top: string, bot: string) => ctex(key, 256, 256, (g) => {
  const gr = g.createLinearGradient(0, 0, 256, 256); gr.addColorStop(0, top); gr.addColorStop(0.55, bot); gr.addColorStop(1, top);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "rgba(255,255,255,0.3)"; g.beginPath(); g.moveTo(30, 256); g.lineTo(120, 0); g.lineTo(175, 0); g.lineTo(85, 256); g.closePath(); g.fill();
  g.fillStyle = "rgba(255,255,255,0.15)"; g.beginPath(); g.moveTo(150, 256); g.lineTo(225, 0); g.lineTo(252, 0); g.lineTo(180, 256); g.closePath(); g.fill();
});
const leafTex = () => rep(ctex("ep34leaf", 512, 512, (g, r) => {
  g.fillStyle = "#4d7a44"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { const x = r() * 512, y = r() * 512, a = r() * Math.PI, l = 16 + r() * 26;
    g.strokeStyle = `rgba(${58 + r() * 62 | 0},${118 + r() * 72 | 0},${52 + r() * 42 | 0},0.75)`; g.lineWidth = 5 + r() * 5; g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5); g.stroke(); }
}), 2, 2);
const fabricTex = (key: string, base: string) => rep(ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 4) { g.fillStyle = `rgba(40,40,50,${0.04 + (y % 8 ? 0.04 : 0)})`; g.fillRect(0, y, 512, 2); }
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(40,40,50,${0.03 + r() * 0.06})`; g.fillRect(r() * 512, r() * 512, 6, 3); }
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
    for (const n of ["daan","daanB","trotoar","parkir","sepeda","perempatan","halte","tambal","basecamp","flyover","terasMalam","gudang","gudangB"]) {
      this.sets[n] = new THREE.Group(); R.add(this.sets[n]);
    }
    this.buildAvenue("daan", 0); this.buildAvenue("daanB", 1); this.buildAvenue("sepeda", 2);
    this.buildTrotoar(); this.buildParkir(); this.buildPerempatan(); this.buildHalte();
    this.buildTambal(); this.buildBasecamp(); this.buildFlyover(); this.buildTeras();
    this.buildGudang("gudang", false); this.buildGudang("gudangB", true);
  }

  private actor(i: number): Actor {
    if (!this.actors[i]) this.actors[i] = new Actor(this.root);
    return this.actors[i];
  }
  private fx(i: number): Fx {
    if (!this.fxs[i]) this.fxs[i] = new Fx(this.root);
    return this.fxs[i];
  }
  private shotSun(id: number, camPos: THREE.Vector3, focus: THREE.Vector3): THREE.Vector3 {
    const hit = this.sunCache.get(id);
    if (hit) return hit;
    const L = LIGHTS[SHOTS[id - 1].light];
    const fwd = focus.clone().sub(camPos); fwd.y = 0; fwd.normalize();
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const az = THREE.MathUtils.degToRad(L.az), el = THREE.MathUtils.degToRad(L.el);
    const dir = fwd.multiplyScalar(Math.cos(az)).addScaledVector(right, Math.sin(az));
    dir.y = Math.tan(el); dir.normalize();
    this.sunCache.set(id, dir);
    return dir;
  }
  private clouds(group: THREE.Group) {
    const cloudM = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.5, fog: false });
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      for (const [dx, dy, r] of [[0, 0, 2.4], [2.2, -0.3, 1.7], [-2.2, -0.4, 1.6]] as const) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), cloudM);
        m.position.set(dx, dy, 0); m.scale.y = 0.36; g.add(m);
      }
      g.position.set(-30 + i * 15, 17 + (i % 3) * 3.5, -46 - (i % 2) * 12);
      g.traverse((o) => o.layers.set(NOINK));
      group.add(g);
    }
  }
  private tree(b: Batch, x: number, z: number, s: number) {
    const trunk = M("ep34trunk", "#6e4f36");
    const tg = new THREE.CylinderGeometry(0.09 * s, 0.15 * s, 2.6 * s, 9);
    b.add(tg, trunk, new THREE.Matrix4().makeTranslation(x, 1.3 * s, z));
    const leaf = lam("ep34leafM", () => ({ map: leafTex(), color: "#c2ceb2" }));
    const leaf2 = M("ep34leaf2", "#5d7f4c");
    for (const [ox, oy, oz, orr] of [[0, 3.3, 0, 0.95], [0.8, 2.9, 0.24, 0.68], [-0.76, 3.0, -0.2, 0.72], [0.24, 3.85, -0.14, 0.64], [-0.4, 2.72, 0.36, 0.56]] as const) {
      const g = new THREE.SphereGeometry(orr * s, 12, 9);
      b.add(g, (ox + oy) % 2 ? leaf : leaf2, new THREE.Matrix4().compose(V(x + ox * s, oy * s, z + oz * s), new THREE.Quaternion(), V(1.25, 0.7, 1)));
    }
  }
  private bush(b: Batch, x: number, y: number, z: number, s: number) {
    const leaf = lam("ep34bush", () => ({ map: leafTex(), color: "#a8b494" }));
    for (const [ox, oy, oz, orr] of [[0, 0.3, 0, 0.36], [0.4, 0.22, 0.1, 0.27], [-0.38, 0.24, -0.08, 0.29], [0.14, 0.46, -0.12, 0.25]] as const) {
      const g = new THREE.SphereGeometry(orr * s, 10, 8);
      b.add(g, leaf, new THREE.Matrix4().compose(V(x + ox * s, y + oy * s, z + oz * s), new THREE.Quaternion(), V(1.35, 0.62, 0.95)));
    }
  }
  /** ruko/gedung Jakarta: fasad plester, jendela grid, papan warna tanpa teks, AC */
  private building(b: Batch, x: number, z: number, w: number, h: number, col: string, sign: string, floors = 3) {
    box(b, MT("ep34fac" + col, plasterTex("ep34facP" + col, col)), x - w / 2, 0, z - 2.2, x + w / 2, h, z);
    box(b, M("ep34roofSlab", "#8d8578"), x - w / 2 - 0.18, h, z - 2.35, x + w / 2 + 0.18, h + 0.28, z + 0.18);
    box(b, M("ep34sign" + sign, sign), x - w / 2 + 0.25, h - 1.05, z, x + w / 2 - 0.25, h - 0.3, z + 0.14);
    const glass = MT("ep34glass", glassTex("ep34glassT", "#cfe6f2", "#6fa8c8"));
    const frame = M("ep34frame", "#4a4238");
    const cols = Math.max(2, Math.floor(w / 1.5));
    for (let f = 0; f < floors; f++) {
      const y = 0.55 + f * ((h - 1.5) / Math.max(1, floors));
      for (let i = 0; i < cols; i++) {
        const wx = x - w / 2 + (i + 0.5) * (w / cols);
        if (f === 0 && i === Math.floor(cols / 2)) { // pintu toko kaca lebar
          box(b, frame, wx - 0.62, 0, z, wx + 0.62, 2.25, z + 0.1);
          box(b, glass, wx - 0.52, 0.12, z + 0.06, wx + 0.52, 2.14, z + 0.13);
          continue;
        }
        box(b, frame, wx - 0.44, y, z, wx + 0.44, y + 1.05, z + 0.08);
        box(b, glass, wx - 0.36, y + 0.08, z + 0.05, wx + 0.36, y + 0.97, z + 0.11);
      }
      if (f > 0) { // unit AC
        const ax = x + w / 2 - 0.75;
        box(b, M("ep34ac", "#d8dde2"), ax - 0.34, y + 0.1, z + 0.05, ax + 0.34, y + 0.62, z + 0.34);
      }
    }
    // kanopi toko lantai dasar
    b.add(quad(V(x - w / 2 + 0.15, 2.5, z + 1.05), V(x + w / 2 - 0.15, 2.5, z + 1.05), V(x + w / 2 - 0.15, 2.78, z), V(x - w / 2 + 0.15, 2.78, z), 3, 1),
      lam("ep34canopy" + sign, () => ({ map: fabricTex("ep34canF" + sign, sign), side: THREE.DoubleSide })));
  }
  private skyline(b: Batch) {
    const cols = ["#9fb2c4", "#8aa2b8", "#aebfd0", "#93a8bc"];
    for (let i = 0; i < 11; i++) {
      const x = -42 + i * 8.4 + (i % 3) * 1.6, h = 11 + ((i * 37) % 13), w = 5.5 + (i % 3);
      box(b, M("ep34sky" + cols[i % 4], cols[i % 4]), x - w / 2, 0, -30 - (i % 2) * 6, x + w / 2, h, -26 - (i % 2) * 6);
      for (let f = 0; f < Math.floor(h / 2); f++) for (let cix = 0; cix < 3; cix++)
        if ((f + cix + i) % 3) box(b, M("ep34skyWin", "#d8e8f2"), x - w / 2 + 0.7 + cix * (w - 1.4) / 2 - 0.32, 1.2 + f * 1.9, -25.95 - (i % 2) * 6, x - w / 2 + 0.7 + cix * (w - 1.4) / 2 + 0.32, 2.1 + f * 1.9, -25.9 - (i % 2) * 6);
    }
  }
  /** jalan raya lebar lurus: aspal 2 arah + median + trotoar + marka */
  private avenue(b: Batch) {
    // tanah dasar kota
    b.add(quad(V(-46, -0.08, 16), V(46, -0.08, 16), V(46, -0.08, -34), V(-46, -0.08, -34), 16, 8),
      MT("ep34ground", concreteTex("ep34groundT", "#a89c88")));
    // aspal utama z -4,6..5,6 (lebar 10,2 m terbaca jalan raya)
    b.add(quad(V(-34, 0, 5.6), V(34, 0, 5.6), V(34, 0, -4.6), V(-34, 0, -4.6), 18, 3),
      lam("ep34asphaltM", () => ({ map: asphaltTex() })));
    const lineM = M("ep34line", "#e6dfc8"), yellowM = M("ep34lineY", "#e8c45a");
    // marka lajur putus-putus searah jalan (sumbu X) — lurus tanpa lengkung
    for (const lz of [-2.7, 2.75]) for (let x = -30; x < 30; x += 3.2)
      box(b, lineM, x, 0.008, lz - 0.07, x + 1.7, 0.022, lz + 0.07);
    // garis tepi
    box(b, lineM, -34, 0.008, 5.32, 34, 0.022, 5.46);
    box(b, lineM, -34, 0.008, -4.46, 34, 0.022, -4.32);
    // median tengah tanaman + kerb hitam-putih
    box(b, MT("ep34median", concreteTex("ep34medianT", "#b2aa98")), -34, 0, -0.35, 34, 0.22, 0.55);
    for (let x = -30; x < 30; x += 2.4) {
      box(b, M("ep34kerbB", "#2e2c2a"), x, 0.02, 0.55, x + 1.2, 0.24, 0.68);
      box(b, M("ep34kerbW", "#ece6d4"), x + 1.2, 0.02, 0.55, x + 2.4, 0.24, 0.68);
    }
    for (let x = -26; x <= 26; x += 6.5) { this.bush(b, x + 1.4, 0.2, 0.1, 1.15); }
    for (const tx of [-19.5, -6.5, 6.5, 19.5]) this.tree(b, tx, 0.1, 1.05);
    // trotoar jauh + trotoar depan (foreground bawah frame)
    box(b, MT("ep34walk", concreteTex("ep34walkT", "#c2b8a4")), -34, 0, -6.6, 34, 0.16, -4.6);
    box(b, MT("ep34walkF", concreteTex("ep34walkFT", "#bcb09a")), -34, 0, 5.6, 34, 0.16, 9.5);
    for (let x = -30; x < 30; x += 2.4) {
      box(b, M("ep34kerbB", "#2e2c2a"), x, 0.02, 5.6, x + 1.2, 0.2, 5.74);
      box(b, M("ep34kerbW", "#ece6d4"), x + 1.2, 0.02, 5.6, x + 2.4, 0.2, 5.74);
    }
    // lampu jalan dua sisi
    const pole = M("ep34pole", "#5a626c");
    for (const px of [-21, -10.5, 0, 10.5, 21]) {
      for (const [pz, dir] of [[-5.9, 1], [6.3, -1]] as const) {
        box(b, pole, px - 0.07, 0, pz - 0.07, px + 0.07, 5.6, pz + 0.07);
        box(b, pole, px - 0.05, 5.45, Math.min(pz, pz + dir * 1.7), px + 0.05, 5.58, Math.max(pz, pz + dir * 1.7));
        const lamp = new THREE.SphereGeometry(0.17, 10, 8);
        b.add(lamp, M("ep34lamp", "#ffe9a8"), new THREE.Matrix4().makeTranslation(px, 5.38, pz + dir * 1.7));
      }
    }
    // tiang listrik + kabel hint sisi jauh
    for (const px of [-16, -5.5, 5.5, 16]) {
      box(b, M("ep34power", "#6e6258"), px - 0.09, 0, -6.25, px + 0.09, 7.2, -6.07);
      box(b, M("ep34power", "#6e6258"), px - 0.95, 6.75, -6.2, px + 0.95, 6.88, -6.12);
    }
    void yellowM;
  }
  private rukoRow(b: Batch, variant: number) {
    const palettes = [
      [["#e8dcc2", "#c2453a"], ["#d8e2e8", "#2f7a72"], ["#f0e2c8", "#e8a13a"], ["#e4d4c2", "#3f6fb5"], ["#dce8d2", "#5da244"], ["#e8d2d8", "#c25a7a"]],
      [["#d8e2e8", "#3f6fb5"], ["#e8dcc2", "#5da244"], ["#f0e2c8", "#c2453a"], ["#dce8d2", "#e8a13a"], ["#e4d4c2", "#2f7a72"], ["#e8d2d8", "#8c5a8a"]],
      [["#f0e2c8", "#2f7a72"], ["#e4d4c2", "#c25a7a"], ["#d8e2e8", "#e8a13a"], ["#e8dcc2", "#3f6fb5"], ["#e8d2d8", "#5da244"], ["#dce8d2", "#c2453a"]],
    ][variant % 3];
    for (let i = 0; i < 6; i++) {
      const x = -17.5 + i * 7.0, h = 6.4 + ((i + variant) % 3) * 1.5;
      this.building(b, x, -6.7, 6.7, h, palettes[i][0], palettes[i][1], 3);
    }
    // pohon trotoar jauh di antara ruko dan jalan
    for (const tx of [-14, -3.5, 3.5, 14]) this.tree(b, tx, -5.7, 1.12);
    // papan iklan besar simbol lingkaran (tanpa teks) kanan jauh
    box(b, M("ep34pole", "#5a626c"), 11.8, 0, -8.6, 12.0, 6.4, -8.4);
    box(b, M("ep34bill", "#2f6fb5"), 9.4, 6.4, -8.62, 14.4, 9.3, -8.42);
    const disc = new THREE.CylinderGeometry(0.95, 0.95, 0.1, 24);
    b.add(disc, M("ep34billDisc", "#f2c94c"), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(11.9, 7.85, -8.36));
    this.skyline(b);
  }
  private buildAvenue(name: string, variant: number) {
    const b = new Batch();
    this.avenue(b); this.rukoRow(b, variant);
    if (variant === 0) { // flyover jauh melintang latar kanan
      const conc = MT("ep34flyConc", concreteTex("ep34flyConcT", "#b8b0a0"));
      for (const px of [15.5, 22.5]) box(b, conc, px - 0.55, 0, -13.5, px + 0.55, 5.4, -12.4);
      box(b, conc, 12.5, 5.4, -14.2, 26, 6.3, -11.7);
      box(b, M("ep34rail", "#c9ccd2"), 12.5, 6.3, -11.85, 26, 6.95, -11.7);
    }
    if (variant === 1) { // gedung kaca tinggi kiri
      box(b, MT("ep34tower", glassTex("ep34towerT", "#a8cfe8", "#4a7a9e")), -16.5, 0, -12.5, -10.5, 15.5, -8.5);
      box(b, M("ep34roofSlab", "#8d8578"), -16.8, 15.5, -12.8, -10.2, 15.9, -8.2);
    }
    b.build(this.sets[name]); this.clouds(this.sets[name]);
  }
  private buildTrotoar() {
    const b = new Batch();
    this.avenue(b); this.rukoRow(b, 1);
    // warung tenda trotoar depan kiri + gerobak + pot tanaman
    const tcols = ["#c2453a", "#3f8a72"];
    for (let i = 0; i < 2; i++) {
      const lx = -6.4 + i * 12.6, lz = 6.9;
      box(b, M("ep34stallWood", "#8a6a44"), lx - 1.6, 0.55, lz - 0.9, lx + 1.6, 0.72, lz + 0.9);
      for (const px of [-1.45, 1.45]) for (const pz of [-0.8, 0.8])
        box(b, M("ep34stallPost", "#6e4f36"), lx + px - 0.05, 0, lz + pz - 0.05, lx + px + 0.05, 2.45, lz + pz + 0.05);
      b.add(quad(V(lx - 1.95, 2.5, lz + 1.2), V(lx + 1.95, 2.5, lz + 1.2), V(lx + 1.95, 3.05, lz - 1.2), V(lx - 1.95, 3.05, lz - 1.2), 3, 1),
        lam("ep34tenda" + tcols[i], () => ({ map: fabricTex("ep34tendaF" + tcols[i], tcols[i]), side: THREE.DoubleSide })));
      for (let k = 0; k < 6; k++) {
        const g = new THREE.SphereGeometry(0.22, 10, 8);
        b.add(g, M("ep34food" + k, ["#e8843a", "#7ac74f", "#e8b13a"][k % 3]),
          new THREE.Matrix4().compose(V(lx - 1.15 + (k % 3) * 1.1, 0.9, lz - 0.42 + Math.floor(k / 3) * 0.85), new THREE.Quaternion(), V(1.15, 0.62, 1)));
      }
    }
    this.tree(b, -3.9, 6.6, 1.25); this.tree(b, 4.4, 6.7, 1.2);
    for (const px of [-2.2, 2.6]) {
      const pot = new THREE.CylinderGeometry(0.3, 0.38, 0.55, 12);
      b.add(pot, M("ep34pot", "#a85f3f"), new THREE.Matrix4().makeTranslation(px, 0.28, 6.35));
      this.bush(b, px, 0.45, 6.35, 0.85);
    }
    b.build(this.sets.trotoar); this.clouds(this.sets.trotoar);
  }
  private buildParkir() {
    const b = new Batch();
    b.add(quad(V(-34, -0.06, 14), V(34, -0.06, 14), V(34, -0.06, -24), V(-34, -0.06, -24), 14, 8),
      MT("ep34lot", concreteTex("ep34lotT", "#b0a694")));
    // garis parkir
    for (let x = -12; x <= 12; x += 3.4) box(b, M("ep34line", "#e6dfc8"), x, 0.01, -1.6, x + 0.14, 0.03, 2.6);
    box(b, M("ep34lineY", "#e8c45a"), -14, 0.01, 3.1, 14, 0.03, 3.26);
    // gedung kantor kaca belakang
    box(b, MT("ep34office", glassTex("ep34officeT", "#b8dcee", "#5a8ab0")), -11, 0, -8.6, 11, 9.5, -5.6);
    for (let f = 0; f < 4; f++) box(b, M("ep34offBand", "#e8e2d2"), -11, 1.9 + f * 2.1, -5.62, 11, 2.15 + f * 2.1, -5.5);
    box(b, M("ep34roofSlab", "#8d8578"), -11.4, 9.5, -8.9, 11.4, 9.95, -5.3);
    box(b, M("ep34signTeal", "#2f7a72"), -3.2, 7.6, -5.55, 3.2, 8.6, -5.42);
    // pos satpam + palang parkir
    box(b, MT("ep34posWall", plasterTex("ep34posP", "#ece2cc")), 6.2, 0, 1.2, 8.6, 2.7, 3.4);
    box(b, MT("ep34glass", glassTex("ep34glassT", "#cfe6f2", "#6fa8c8")), 6.45, 1.15, 3.4, 8.35, 2.25, 3.5);
    b.add(quad(V(5.9, 2.85, 3.75), V(8.9, 2.85, 3.75), V(8.9, 3.35, 0.9), V(5.9, 3.35, 0.9), 2, 1),
      lam("ep34posRoof", () => ({ map: fabricTex("ep34posRoofF", "#c2453a"), side: THREE.DoubleSide })));
    box(b, M("ep34pole", "#5a626c"), 5.7, 0, 3.9, 5.95, 1.05, 4.15);
    for (let i = 0; i < 6; i++) box(b, M(i % 2 ? "ep34kerbW" : "ep34kerbR", i % 2 ? "#ece6d4" : "#c2453a"), 2.2 + i * 0.58, 1.02, 3.96, 2.78 + i * 0.58, 1.16, 4.1);
    this.tree(b, -8.6, 4.6, 1.25); this.tree(b, 10.8, -2.5, 1.2); this.tree(b, -12.5, -2.8, 1.15);
    this.skyline(b);
    b.build(this.sets.parkir); this.clouds(this.sets.parkir);
  }
  private buildPerempatan() {
    const b = new Batch();
    this.avenue(b); this.rukoRow(b, 2);
    // zebra cross melintasi lajur dekat di kanan + garis stop
    for (let i = 0; i < 6; i++) box(b, M("ep34zebra", "#ece6d4"), 3.9, 0.012, 0.95 + i * 0.78, 5.6, 0.028, 1.38 + i * 0.78);
    box(b, M("ep34line", "#e6dfc8"), 3.35, 0.012, 0.8, 3.6, 0.028, 5.4);
    // lampu lalu lintas tiang lengkung kanan
    const pole = M("ep34pole", "#37404d");
    box(b, pole, 6.3, 0, 6.1, 6.46, 4.9, 6.26);
    box(b, pole, 3.6, 4.72, 6.1, 6.46, 4.9, 6.26);
    box(b, M("ep34tlBox", "#2b2b33"), 3.85, 3.55, 6.02, 4.35, 4.72, 6.34);
    for (const [ly, lc] of [[4.42, "#c2453a"], [4.05, "#f2c94c"], [3.68, "#3fae6a"]] as const) {
      const g = new THREE.CylinderGeometry(0.13, 0.13, 0.08, 16);
      b.add(g, M("ep34tl" + lc, lc), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(4.1, ly, 6.38));
    }
    // rambu bundar simbol panah (tanpa teks) kiri
    box(b, pole, -5.6, 0, 6.0, -5.46, 3.1, 6.14);
    const disc = new THREE.CylinderGeometry(0.48, 0.48, 0.08, 24);
    b.add(disc, M("ep34signBlue", "#2f6fb5"), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(-5.53, 3.45, 6.07));
    box(b, M("ep34kerbW", "#ece6d4"), -5.85, 3.36, 6.13, -5.2, 3.54, 6.2);
    b.build(this.sets.perempatan); this.clouds(this.sets.perempatan);
  }
  private buildHalte() {
    const b = new Batch();
    this.avenue(b); this.rukoRow(b, 0);
    // halte bus: platform, tiang, atap lengkung, bangku, pagar, papan simbol bus
    box(b, MT("ep34haltePlat", concreteTex("ep34haltePlatT", "#c2b8a4")), -4.6, 0.16, -6.5, 4.6, 0.42, -4.7);
    const steel = M("ep34steel", "#5a6b7a");
    for (const px of [-4.3, -1.45, 1.45, 4.3]) box(b, steel, px - 0.07, 0.42, -6.25, px + 0.07, 3.15, -6.11);
    b.add(quad(V(-5.0, 3.2, -4.35), V(5.0, 3.2, -4.35), V(5.0, 3.75, -6.7), V(-5.0, 3.75, -6.7), 5, 1.2),
      lam("ep34halteRoof", () => ({ map: fabricTex("ep34halteRoofF", "#2f7a72"), side: THREE.DoubleSide })));
    box(b, M("ep34halteBand", "#e8a13a"), -5.0, 2.92, -4.42, 5.0, 3.22, -4.3);
    // bangku panjang + sandaran
    box(b, M("ep34bench", "#8a6a44"), -3.6, 0.78, -6.15, 3.6, 0.9, -5.55);
    box(b, M("ep34bench", "#8a6a44"), -3.6, 1.25, -6.3, 3.6, 1.62, -6.16);
    for (const px of [-3.2, 0, 3.2]) box(b, steel, px - 0.06, 0.42, -5.95, px + 0.06, 0.78, -5.8);
    // pagar pembatas platform
    for (let x = -4.5; x <= 4.5; x += 0.9) box(b, steel, x - 0.035, 0.42, -4.78, x + 0.035, 1.28, -4.7);
    box(b, steel, -4.6, 1.2, -4.8, 4.6, 1.3, -4.68);
    // papan simbol bus (kotak + roda, tanpa teks)
    box(b, steel, 5.35, 0, -5.6, 5.49, 3.3, -5.46);
    box(b, M("ep34busSign", "#2f6fb5"), 4.85, 2.5, -5.62, 6.0, 3.55, -5.44);
    box(b, M("ep34kerbW", "#ece6d4"), 5.02, 2.95, -5.43, 5.82, 3.32, -5.38);
    for (const wx of [5.18, 5.66]) {
      const g = new THREE.CylinderGeometry(0.11, 0.11, 0.07, 14);
      b.add(g, M("ep34tlBox", "#2b2b33"), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(wx, 2.72, -5.4));
    }
    b.build(this.sets.halte); this.clouds(this.sets.halte);
  }
  private buildTambal() {
    const b = new Batch();
    this.avenue(b);
    // deretan lapak tambal ban sisi jauh: tenda, ban tumpuk, kompresor, papan ban
    const tcols = ["#c2453a", "#e8a13a", "#3f6fb5", "#3f8a72"];
    for (let i = 0; i < 4; i++) {
      const lx = -10.5 + i * 7.0, lz = -6.1;
      box(b, MT("ep34tambalWall" + i, plasterTex("ep34tambalP" + i, ["#e8dcc2", "#d8e2e8", "#f0e2c8", "#dce8d2"][i])), lx - 3.1, 0, lz - 2.0, lx + 3.1, 3.6, lz - 0.6);
      b.add(quad(V(lx - 3.4, 2.75, lz + 1.15), V(lx + 3.4, 2.75, lz + 1.15), V(lx + 3.4, 3.35, lz - 0.75), V(lx - 3.4, 3.35, lz - 0.75), 4, 1),
        lam("ep34tambalTenda" + tcols[i], () => ({ map: fabricTex("ep34tambalTendaF" + tcols[i], tcols[i]), side: THREE.DoubleSide })));
      for (const px of [-3.15, 3.15]) box(b, M("ep34stallPost", "#6e4f36"), lx + px - 0.06, 0, lz + 0.95, lx + px + 0.06, 2.8, lz + 1.07);
      // papan simbol ban bundar
      box(b, M("ep34signBoard", "#f2ead8"), lx - 1.15, 3.45, lz - 0.72, lx + 1.15, 4.55, lz - 0.58);
      const tire = new THREE.TorusGeometry(0.38, 0.15, 10, 24);
      b.add(tire, M("ep34tire", "#2b2b33"), new THREE.Matrix4().makeTranslation(lx, 4.0, lz - 0.5));
      const hub = new THREE.CylinderGeometry(0.17, 0.17, 0.1, 16);
      b.add(hub, M("ep34hub", "#c9ccd2"), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(lx, 4.0, lz - 0.5));
      // tumpukan ban bekas + kompresor + ember air
      for (let k = 0; k < 3; k++) {
        const t2 = new THREE.TorusGeometry(0.42, 0.17, 10, 22);
        b.add(t2, M("ep34tire", "#2b2b33"), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(lx - 2.35, 0.2 + k * 0.34, lz + 0.55));
      }
      box(b, M("ep34comp" + tcols[i], tcols[i]), lx + 1.85, 0.12, lz + 0.15, lx + 2.85, 0.95, lz + 0.85);
      const tank = new THREE.CylinderGeometry(0.3, 0.3, 0.95, 14);
      b.add(tank, M("ep34comp" + tcols[i], tcols[i]), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(lx + 2.35, 1.12, lz + 0.5));
      const ember = new THREE.CylinderGeometry(0.3, 0.24, 0.5, 14);
      b.add(ember, M("ep34emberBlue", "#2f7fc4"), new THREE.Matrix4().makeTranslation(lx + 0.9, 0.25, lz + 0.75));
    }
    this.tree(b, -14.5, -5.7, 1.15); this.tree(b, 14.5, -5.7, 1.12);
    this.skyline(b);
    b.build(this.sets.tambal); this.clouds(this.sets.tambal);
  }
  private buildBasecamp() {
    const b = new Batch();
    this.avenue(b);
    // pos komunitas sisi jauh: bangunan kecil + spanduk simbol magnet U
    box(b, MT("ep34baseWall", plasterTex("ep34baseP", "#eef0e0")), -5.6, 0, -8.4, 5.6, 3.9, -5.9);
    b.add(quad(V(-6.2, 3.9, -5.35), V(6.2, 3.9, -5.35), V(6.2, 5.0, -8.7), V(-6.2, 5.0, -8.7), 5, 1.4),
      lam("ep34baseRoof", () => ({ map: fabricTex("ep34baseRoofF", "#2f7a5a"), side: THREE.DoubleSide })));
    box(b, M("ep34frame", "#4a4238"), -0.75, 0, -5.92, 0.75, 2.5, -5.8);
    box(b, MT("ep34glass", glassTex("ep34glassT", "#cfe6f2", "#6fa8c8")), -0.62, 0.15, -5.86, 0.62, 2.36, -5.76);
    for (const wx of [-3.6, 3.6]) {
      box(b, M("ep34frame", "#4a4238"), wx - 0.85, 1.35, -5.92, wx + 0.85, 2.75, -5.8);
      box(b, MT("ep34glass", glassTex("ep34glassT", "#cfe6f2", "#6fa8c8")), wx - 0.74, 1.46, -5.86, wx + 0.74, 2.64, -5.76);
    }
    // spanduk hijau simbol magnet U merah-putih + ember (tanpa teks)
    box(b, M("ep34banner", "#2f7a5a"), -3.9, 2.95, -5.78, 3.9, 4.15, -5.66);
    box(b, M("ep34magRed", "#c2453a"), -0.95, 3.18, -5.64, -0.45, 3.95, -5.56);
    box(b, M("ep34magRed", "#c2453a"), 0.45, 3.18, -5.64, 0.95, 3.95, -5.56);
    box(b, M("ep34magRed", "#c2453a"), -0.95, 3.72, -5.64, 0.95, 3.95, -5.56);
    box(b, M("ep34kerbW", "#ece6d4"), -0.95, 3.18, -5.64, -0.45, 3.42, -5.55);
    box(b, M("ep34kerbW", "#ece6d4"), 0.45, 3.18, -5.64, 0.95, 3.42, -5.55);
    for (const px of [-2.6, 2.6]) { // simbol ember di spanduk
      const g = new THREE.CylinderGeometry(0.3, 0.23, 0.52, 14);
      b.add(g, M("ep34emberBlue", "#2f7fc4"), new THREE.Matrix4().makeTranslation(px, 3.55, -5.6));
    }
    // meja + deret ember paku depan pos
    box(b, M("ep34bench", "#8a6a44"), -3.4, 0.72, -5.15, 3.4, 0.84, -4.55);
    for (const px of [-3.1, 3.1]) box(b, M("ep34stallPost", "#6e4f36"), px - 0.07, 0, -4.95, px + 0.07, 0.72, -4.8);
    for (let i = 0; i < 5; i++) {
      const g = new THREE.CylinderGeometry(0.34, 0.27, 0.58, 14);
      b.add(g, M("ep34ember" + i, ["#2f7fc4", "#c2453a", "#3f9a72", "#e8a13a", "#2f7fc4"][i]),
        new THREE.Matrix4().makeTranslation(-4.9 + i * 0.95, 0.29, -4.15));
      const isi = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 14);
      b.add(isi, M("ep34pakuIsi", "#6b7078"), new THREE.Matrix4().makeTranslation(-4.9 + i * 0.95, 0.6, -4.15));
    }
    this.tree(b, -8.4, -5.6, 1.25); this.tree(b, 8.6, -5.6, 1.2);
    this.building(b, -12.5, -6.7, 6.4, 7.2, "#d8e2e8", "#3f6fb5", 3);
    this.building(b, 12.5, -6.7, 6.4, 8.4, "#e8dcc2", "#c2453a", 3);
    this.skyline(b);
    b.build(this.sets.basecamp); this.clouds(this.sets.basecamp);
  }
  private buildFlyover() {
    const b = new Batch();
    this.avenue(b); this.rukoRow(b, 1);
    // kolong flyover: pilar besar + dek melintang di atas frame
    const conc = MT("ep34flyConc", concreteTex("ep34flyConcT", "#b0a894"));
    for (const px of [-7.5, 7.5]) {
      box(b, conc, px - 0.85, 0, -2.6, px + 0.85, 5.6, -1.1);
      box(b, conc, px - 1.25, 5.0, -2.9, px + 1.25, 5.75, -0.8);
      for (let i = 0; i < 4; i++) box(b, M(i % 2 ? "ep34kerbW" : "ep34kerbB", i % 2 ? "#ece6d4" : "#2e2c2a"), px - 0.87, i * 0.55, -1.08, px + 0.87, i * 0.55 + 0.55, -0.98);
    }
    box(b, conc, -15, 5.75, -3.4, 15, 6.85, -0.3);
    box(b, M("ep34rail", "#c9ccd2"), -15, 6.85, -0.48, 15, 7.5, -0.32);
    for (let x = -14; x <= 14; x += 2) box(b, M("ep34pole", "#5a626c"), x - 0.05, 6.85, -0.46, x + 0.05, 7.5, -0.34);
    // bayangan kolong di aspal (bidang gelap tembus pandang diganti strip aspal gelap)
    b.add(quad(V(-15, 0.006, 1.4), V(15, 0.006, 1.4), V(15, 0.006, -3.6), V(-15, 0.006, -3.6), 8, 2),
      lam("ep34underShade", () => ({ color: "#45433f" })));
    b.build(this.sets.flyover); this.clouds(this.sets.flyover);
  }
  private buildTeras() {
    const b = new Batch();
    // jalan depan rumah malam + teras menyala
    b.add(quad(V(-30, -0.05, 14), V(30, -0.05, 14), V(30, -0.05, -20), V(-30, -0.05, -20), 12, 6),
      MT("ep34groundN", concreteTex("ep34groundNT", "#8d8474")));
    b.add(quad(V(-30, 0, 7.6), V(30, 0, 7.6), V(30, 0, 1.8), V(-30, 0, 1.8), 14, 2),
      lam("ep34asphaltM", () => ({ map: asphaltTex() })));
    for (let x = -24; x < 24; x += 3.2) box(b, M("ep34line", "#e6dfc8"), x, 0.01, 4.62, x + 1.7, 0.025, 4.76);
    box(b, MT("ep34walk", concreteTex("ep34walkT", "#c2b8a4")), -30, 0, 0.4, 30, 0.15, 1.8);
    // fasad rumah + atap genteng + teras
    box(b, MT("ep34homeWall", plasterTex("ep34homeP", "#e6dcc4")), -7.5, 0, -2.6, 7.5, 3.7, -0.4);
    b.add(quad(V(-8.2, 3.7, 0.6), V(8.2, 3.7, 0.6), V(8.2, 5.4, -2.2), V(-8.2, 5.4, -2.2), 5, 1.4),
      lam("ep34homeRoof", () => ({ map: fabricTex("ep34homeRoofF", "#9a5638"), side: THREE.DoubleSide })));
    box(b, M("ep34door", "#6e4f36"), -0.65, 0, -0.42, 0.65, 2.5, -0.3);
    const glow = M("ep34winGlow", "#ffd98a");
    for (const wx of [-4.4, -2.2, 2.4, 4.6]) {
      box(b, M("ep34frame", "#4a4238"), wx - 0.72, 1.3, -0.42, wx + 0.72, 2.8, -0.3);
      box(b, glow, wx - 0.6, 1.42, -0.34, wx + 0.6, 2.68, -0.26);
      box(b, M("ep34frame", "#4a4238"), wx - 0.05, 1.35, -0.28, wx + 0.05, 2.75, -0.22);
    }
    // kanopi teras + tiang + lampu teras
    b.add(quad(V(-5.2, 3.05, 1.5), V(5.2, 3.05, 1.5), V(5.2, 3.45, -0.4), V(-5.2, 3.45, -0.4), 5, 1.1),
      lam("ep34terasCan", () => ({ map: fabricTex("ep34terasCanF", "#3f8a72"), side: THREE.DoubleSide })));
    for (const px of [-4.9, 4.9]) box(b, M("ep34stallPost", "#6e4f36"), px - 0.08, 0, 1.32, px + 0.08, 3.05, 1.48);
    const lamp = new THREE.SphereGeometry(0.17, 12, 9);
    b.add(lamp, glow, new THREE.Matrix4().makeTranslation(0, 2.95, 0.7));
    // pagar besi + gerbang
    const iron = M("ep34iron", "#37404d");
    for (let x = -7.4; x <= 7.4; x += 0.55) { if (Math.abs(x) < 1.1) continue; box(b, iron, x - 0.03, 0.15, 1.62, x + 0.03, 1.35, 1.7); }
    box(b, iron, -7.5, 1.28, 1.6, -1.1, 1.38, 1.72); box(b, iron, 1.1, 1.28, 1.6, 7.5, 1.38, 1.72);
    this.tree(b, -8.8, 0.6, 1.3); this.tree(b, 9.0, 0.4, 1.25);
    this.building(b, -13.5, -3.2, 6.2, 6.8, "#d8d2c2", "#5a6b7a", 3);
    this.building(b, 13.5, -3.2, 6.2, 7.6, "#cfd8dc", "#37404d", 3);
    b.build(this.sets.terasMalam);
  }
  private buildGudang(name: string, big: boolean) {
    const b = new Batch();
    // interior gudang: dinding seng, lantai beton, rak karung/ember
    box(b, MT("ep34gudFloor", concreteTex("ep34gudFloorT", "#b2aa98")), -9, -0.06, -2.2, 9, 0, 11);
    box(b, MT("ep34gudWall", plasterTex("ep34gudP", "#d8d2c2")), -9, 0, -2.45, 9, 4.4, -2.2);
    for (let i = 0; i < 22; i++) box(b, M("ep34seng", "#aeb6ba"), -8.6 + i * 0.82, 0.15, -2.18, -8.48 + i * 0.82, 4.25, -2.1);
    box(b, MT("ep34gudWallS", plasterTex("ep34gudPS", "#ccc4b2")), -7.2, 0, -2.2, -6.95, 4.4, 5.5);
    box(b, MT("ep34gudWallS2", plasterTex("ep34gudPS2", "#ccc4b2")), 6.95, 0, -2.2, 7.2, 4.4, 5.5);
    box(b, M("ep34gudCeil", "#e8e2d2"), -9, 4.4, -2.4, 9, 4.6, 11);
    for (let i = 0; i < 4; i++) box(b, M("ep34gudBeam", "#8d8578"), -9, 4.18, -0.8 + i * 2.6, 9, 4.4, -0.55 + i * 2.6);
    const lamp = new THREE.ConeGeometry(0.4, 0.34, 14);
    b.add(lamp, M("ep34gudLamp", "#37404d"), new THREE.Matrix4().makeTranslation(0, 3.72, 2.4));
    const bulb = new THREE.SphereGeometry(0.13, 10, 8);
    b.add(bulb, M("ep34winGlow", "#ffd98a"), new THREE.Matrix4().makeTranslation(0, 3.52, 2.4));
    // rak besi dua sisi berisi karung + ember
    for (const rx of [-4.9, 4.9]) {
      for (const sx of [rx - 1.7, rx + 1.6]) box(b, M("ep34rack", "#3f6fb5"), sx, 0, -2.0, sx + 0.12, 3.3, -1.05);
      for (let r = 0; r < 3; r++) {
        const y = 0.4 + r * 0.95;
        box(b, M("ep34rackShelf", "#5a84c9"), rx - 1.7, y, -2.0, rx + 1.72, y + 0.09, -1.0);
        for (let i = 0; i < 3; i++) {
          const bx = rx - 1.1 + i * 1.1;
          if ((i + r) % 2) {
            const g = new THREE.CylinderGeometry(0.36, 0.29, 0.62, 14);
            b.add(g, M("ep34ember" + ((i + r) % 5), ["#2f7fc4", "#c2453a", "#3f9a72", "#e8a13a", "#2f7fc4"][(i + r) % 5]),
              new THREE.Matrix4().makeTranslation(bx, y + 0.4, -1.5));
          } else {
            const g = new THREE.SphereGeometry(0.46, 12, 9);
            b.add(g, MT("ep34sack", fabricTex("ep34sackF", "#ddd0ae")),
              new THREE.Matrix4().compose(V(bx, y + 0.42, -1.5), new THREE.Quaternion(), V(0.95, 0.74, 0.82)));
          }
        }
      }
    }
    if (big) { // tumpukan karung lantai lebih banyak (tonase bertahun-tahun)
      for (const [sx, sz, n] of [[-3.4, 1.4, 9], [3.6, 1.1, 9], [-5.6, 3.4, 6], [5.8, 3.6, 6]] as const)
        for (let i = 0; i < n; i++) {
          const g = new THREE.SphereGeometry(0.48, 12, 9);
          b.add(g, MT("ep34sack", fabricTex("ep34sackF", "#ddd0ae")),
            new THREE.Matrix4().compose(V(sx + (i % 3 - 1) * 0.68, 0.34 + Math.floor(i / 3) * 0.56, sz + (i % 2) * 0.2), new THREE.Quaternion(), V(0.98, 0.74, 0.85)));
        }
    }
    b.build(this.sets[name]);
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
