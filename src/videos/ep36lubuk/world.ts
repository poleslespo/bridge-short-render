// Dunia Ep.36 Lubuk Larangan Karak Apung, Bungo, Jambi: Sungai Batang
// Bungo lubuk dalam (air jernih kehijauan, cekungan, hutan Jambi di
// seberang), papan lubuk larangan (simbol ikan + lingkaran larang, tanpa
// tulisan), pos penjaga pemuda, bawah air, masjid dusun, jalan mudik,
// rumah panggung Melayu Jambi, sungai panen, meja timbang panitia,
// madrasah, dapur + ruang makan rumah panggung. Nol label/tulisan.
import * as THREE from "three";
import { Batch, boxGeo, quad, tri, V, lam, Kit } from "./build";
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
});
const leafTex = () => rep(ctex("ep36leaf", 512, 512, (g, r) => {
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
const plankTex = (key: string, base: string) => rep(ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 64) {
    g.fillStyle = `rgba(60,40,24,${0.1 + r() * 0.14})`; g.fillRect(x, 0, 64, 512);
    g.strokeStyle = "rgba(46,32,20,0.85)"; g.lineWidth = 5;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke();
    for (let i = 0; i < 9; i++) { g.strokeStyle = `rgba(70,48,28,${0.18 + r() * 0.2})`; g.lineWidth = 2.5;
      g.beginPath(); const gx = x + 8 + r() * 48; g.moveTo(gx, 0); g.bezierCurveTo(gx + 6, 170, gx - 6, 340, gx + 3, 512); g.stroke(); }
  }
}), 3, 1);
const waterTex = () => rep(ctex("ep36water", 512, 512, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#55b3a2"); gr.addColorStop(0.55, "#3d9184"); gr.addColorStop(1, "#2f756e");
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 130; i++) { const x = r() * 512, y = r() * 512, l = 26 + r() * 80;
    g.strokeStyle = `rgba(210,245,235,${0.05 + r() * 0.13})`; g.lineWidth = 2.5 + r() * 3; g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 5 - r() * 7, x + l, y); g.stroke(); }
  for (let i = 0; i < 60; i++) { const x = r() * 512, y = r() * 512, l = 20 + r() * 56;
    g.strokeStyle = `rgba(18,64,62,${0.07 + r() * 0.1})`; g.lineWidth = 3 + r() * 4; g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + 6, x + l, y); g.stroke(); }
}), 5, 2.5);
const sandTex = () => rep(ctex("ep36sand", 512, 512, (g, r) => {
  g.fillStyle = "#c9b088"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) { const v = 150 + r() * 80 | 0; g.fillStyle = `rgba(${v},${v - 22},${v - 62},${0.16 + r() * 0.2})`; g.fillRect(r() * 512, r() * 512, 4, 3); }
  for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(120,104,80,${0.3 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 3 + r() * 6, 2 + r() * 4, r() * 3, 0, 7); g.fill(); }
}), 6, 2);
const papanTex = () => ctex("ep36papan", 512, 384, (g) => {
  // papan lubuk larangan: simbol ikan besar + lingkaran larang merah,
  // garis-garis di bawahnya (tanpa tulisan terbaca)
  g.fillStyle = "#f2ead2"; g.fillRect(0, 0, 512, 384);
  g.strokeStyle = "#2e6a4a"; g.lineWidth = 22; g.strokeRect(14, 14, 484, 356);
  // ikan semah
  g.fillStyle = "#5d7d5e";
  g.beginPath(); g.moveTo(96, 168);
  g.quadraticCurveTo(210, 92, 356, 150); g.quadraticCurveTo(392, 166, 356, 184);
  g.quadraticCurveTo(210, 244, 96, 168); g.fill();
  g.beginPath(); g.moveTo(348, 152); g.lineTo(430, 104); g.lineTo(416, 168); g.lineTo(432, 232); g.lineTo(348, 186); g.closePath(); g.fill();
  g.fillStyle = "#d97a3a";
  g.beginPath(); g.moveTo(216, 118); g.lineTo(262, 84); g.lineTo(282, 122); g.closePath(); g.fill();
  g.fillStyle = "#241726"; g.beginPath(); g.arc(142, 156, 11, 0, 7); g.fill();
  g.strokeStyle = "rgba(40,60,44,0.8)"; g.lineWidth = 6;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(196 + i * 42, 150 + (i % 2) * 26, 24, 0.4, 2.6); g.stroke(); }
  // lingkaran larang + garis diagonal
  g.strokeStyle = "#c23a30"; g.lineWidth = 30;
  g.beginPath(); g.arc(256, 168, 138, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(158, 266); g.lineTo(354, 70); g.stroke();
  // garis keterangan simbol
  g.fillStyle = "#4a5a4e";
  g.fillRect(126, 322, 260, 13); g.fillRect(166, 348, 180, 11);
});
const bawahTex = () => ctex("ep36bawah", 512, 512, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#8fd0ba"); gr.addColorStop(0.4, "#479a86"); gr.addColorStop(1, "#256a64");
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) { const x = r() * 512;
    g.fillStyle = `rgba(220,250,238,${0.05 + r() * 0.09})`;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 34 + r() * 50, 0); g.lineTo(x + 90 + r() * 70, 512); g.lineTo(x + 20, 512); g.closePath(); g.fill(); }
  for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(235,255,248,${0.12 + r() * 0.3})`; g.beginPath(); g.arc(r() * 512, r() * 512, 1 + r() * 3.2, 0, 7); g.fill(); }
});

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
    for (const n of ["sungai","pos","bawahair","masjid","jalan","rumah","panen","meja","madrasah","dapur","makan","madrasahLuar","posMalam","jembatan","sungai3"]) {
      this.sets[n] = new THREE.Group(); R.add(this.sets[n]);
    }
    this.buildSungai(); this.buildJembatan(); this.buildPos(false); this.buildPos(true);
    this.buildBawahair(); this.buildMasjid(); this.buildJalan();
    this.buildRumah(); this.buildPanen(); this.buildMeja();
    this.buildMadrasah(); this.buildDapur(); this.buildMakan();
    this.buildMadrasahLuar(); this.buildSungai3();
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
  private tree(b: Batch, x: number, z: number, s: number, y = 0) {
    // Pohon bukan lollipop (dikunci 22 Des): batang miring + cabang,
    // tajuk asimetris bervariasi deterministik dari posisi x/z.
    const trunk = M("ep36trunk", "#6e4f36");
    const j = Math.sin(x * 12.9898 + z * 78.233) * 0.5; // jitter -0.5..0.5
    const lean = j * 0.14;
    const tg = new THREE.CylinderGeometry(0.1 * s, 0.19 * s, 2.25 * s, 9);
    b.add(tg, trunk, new THREE.Matrix4().makeRotationZ(lean).setPosition(x + lean * 1.2 * s, y + 1.12 * s, z));
    for (const [bx, by, ba] of [[0.55, 2.1, -0.75], [-0.5, 2.35, 0.8], [0.3, 2.65, -0.45]] as const) {
      const bg = new THREE.CylinderGeometry(0.035 * s, 0.07 * s, 1.15 * s, 7);
      b.add(bg, trunk, new THREE.Matrix4().makeRotationZ(ba + j * 0.3)
        .setPosition(x + bx * s, y + by * s, z + bx * 0.22 * s));
    }
    const leaf = lam("ep36leafM", () => ({ map: leafTex(), color: "#cbd9b4" }));
    const leaf2 = M("ep36leaf2", "#557c46");
    const leaf3 = M("ep36leaf3", "#6d9455");
    const blobs: [number, number, number, number][] = [
      [j * 0.5, 3.13 + j * 0.4, 0, 1.02], [0.92 + j * 0.3, 2.63, 0.3, 0.68],
      [-0.85, 2.83 - j * 0.3, -0.28, 0.76], [0.3, 3.73 + j * 0.35, -0.2, 0.64],
      [-0.45 - j * 0.3, 2.4, 0.42, 0.56], [0.62, 3.3, -0.44, 0.52],
      [1.18, 3.2, -0.12, 0.46], [-1.12, 3.4, 0.16, 0.49], [0.05, 2.2, 0.58, 0.5],
    ];
    // sisi bawah tajuk lebih gelap + bayangan kontak: pohon menempel tanah
    const under = new THREE.SphereGeometry(0.78 * s, 12, 9);
    b.add(under, M("ep36leafDark", "#3f6638"),
      new THREE.Matrix4().compose(V(x + j * 0.3 * s, y + 2.3 * s, z + 0.1 * s), new THREE.Quaternion(), V(1.15, 0.72, 1)));
    this.shadowBlob(b, x + 0.35 * s, y + 0.03, z + 0.2 * s, 1.25 * s, 0.8 * s);
    blobs.forEach(([ox, oy, oz, orr], i) => {
      const g = new THREE.SphereGeometry(orr * s, 12, 9);
      b.add(g, i % 3 === 0 ? leaf : i % 3 === 1 ? leaf2 : leaf3,
        new THREE.Matrix4().compose(V(x + ox * s, y + oy * s, z + oz * s),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, j * 2 + i, 0)), V(1.12, 0.92, 1.0)));
    });
  }
  private bush(b: Batch, x: number, y: number, z: number, s: number) {
    const leaf = lam("ep36bush", () => ({ map: leafTex(), color: "#a4b28e" }));
    const dark = M("ep36leafDark", "#3f6638");
    for (const sx of [-0.22, 0, 0.22]) // batang semak terlihat di bawah daun
      this.limb(b, M("ep36trunk", "#6e4f36"), x + sx * s, y, z, x + sx * 1.7 * s, y + 0.34 * s, z + sx * 0.4 * s, 0.035 * s);
    for (const [ox, oy, oz, orr] of [[0, 0.34, 0, 0.37], [0.42, 0.26, 0.12, 0.28], [-0.4, 0.28, -0.1, 0.3], [0.14, 0.52, -0.14, 0.26], [-0.16, 0.2, 0.3, 0.24]] as const) {
      const g = new THREE.SphereGeometry(orr * s, 10, 8);
      b.add(g, oy < 0.3 ? dark : leaf, new THREE.Matrix4().compose(V(x + ox * s, y + oy * s, z + oz * s), new THREE.Quaternion(), V(1.18, 0.84, 0.98)));
    }
    this.shadowBlob(b, x + 0.12 * s, y + 0.025, z + 0.08 * s, 0.62 * s, 0.42 * s);
  }
  /** silinder antara dua titik: cabang, pengaku diagonal, palang pagar */
  private limb(b: Batch, mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number) {
    const a = V(x0, y0, z0), c = V(x1, y1, z1), d = c.clone().sub(a), len = d.length();
    const g = new THREE.CylinderGeometry(r * 0.78, r, len, 8);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
    b.add(g, mat, new THREE.Matrix4().compose(a.add(c).multiplyScalar(0.5), q, V(1, 1, 1)));
  }
  /** bayangan kontak elips: bangunan/pohon/prop menempel tanah */
  private shadowBlob(b: Batch, x: number, y: number, z: number, rx: number, rz: number) {
    const g = new THREE.CircleGeometry(1, 22);
    b.add(g, lam("ep36contact", () => ({ color: "#22301e", transparent: true, opacity: 0.14, depthWrite: false })),
      new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), V(rx, rz, 1)));
  }
  /** rumpun rumput: bilah miring berlapis, bukan bola hijau */
  private tuft(b: Batch, x: number, y: number, z: number, s: number) {
    const m1 = lam("ep36tuft", () => ({ color: "#4c7a3c", side: THREE.DoubleSide }));
    const m2 = lam("ep36tuft2", () => ({ color: "#63924c", side: THREE.DoubleSide }));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + x, lean = 0.22 * s;
      const tx = x + Math.cos(a) * lean, tz = z + Math.sin(a) * lean * 0.7;
      b.add(tri(V(x - 0.045 * s, y, z), V(x + 0.045 * s, y, z), V(tx, y + (0.34 + (i % 3) * 0.1) * s, tz)), i % 2 ? m1 : m2);
    }
  }
  /** pagar kayu/bambu sepanjang garis (foreground/diagonal = kedalaman) */
  private fenceRun(b: Batch, x0: number, z0: number, x1: number, z1: number, y = 0, h = 0.95) {
    const wood = M("ep36wood", "#6e4f36");
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.15));
    for (let i = 0; i <= n; i++) {
      const px = x0 + ((x1 - x0) * i) / n, pz = z0 + ((z1 - z0) * i) / n;
      box(b, wood, px - 0.055, y, pz - 0.055, px + 0.055, y + h, pz + 0.055);
    }
    for (const fy of [0.88, 0.52])
      this.limb(b, M("ep36bamboo", "#c9b86a"), x0, y + h * fy, z0, x1, y + h * fy, z1, 0.04);
  }
  /** punggungan bukit berlapis: gumpalan tumpang-tindih, BUKAN kerucut segitiga */
  private ridge(b: Batch, cx: number, cz: number, wdt: number, hgt: number, col: string) {
    const mat = M("ep36ridge" + col, col);
    for (const [ox, oz, ow, oh] of [[-0.32, 0, 0.62, 0.72], [0.05, -0.1, 0.72, 1], [0.38, 0.05, 0.55, 0.8], [-0.05, 0.22, 0.5, 0.55]] as const) {
      const g = new THREE.SphereGeometry(1, 18, 12);
      b.add(g, mat, new THREE.Matrix4().compose(
        V(cx + ox * wdt, oh * hgt - hgt * 0.55, cz + oz * wdt * 0.3),
        new THREE.Quaternion(), V(ow * wdt, oh * hgt, wdt * 0.34)));
    }
  }
  private rock(b: Batch, x: number, y: number, z: number, s: number) {
    const g = new THREE.SphereGeometry(s, 11, 8);
    b.add(g, M("ep36rock", "#8d8474"),
      new THREE.Matrix4().compose(V(x, y + s * 0.4, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, x * 1.7 + z, 0.12)), V(1.25, 0.68, 0.95)));
    const g2 = new THREE.SphereGeometry(s * 0.55, 10, 8);
    b.add(g2, M("ep36rock2", "#7a7264"),
      new THREE.Matrix4().compose(V(x + s * 0.8, y + s * 0.22, z + s * 0.3), new THREE.Quaternion(), V(1.15, 0.62, 0.9)));
  }
  private atapLimas(b: Batch, x: number, y: number, z: number, w: number, d: number, h: number, col = "#7a4a3a") {
    const mat = lam("ep36atap" + col, () => ({ map: fabricTex("ep36atapF" + col, col), side: THREE.DoubleSide }));
    b.add(quad(V(x - w / 2, y, z + d / 2), V(x + w / 2, y, z + d / 2), V(x + w * 0.18, y + h, z), V(x - w * 0.18, y + h, z), 4, 1.4), mat);
    b.add(quad(V(x + w / 2, y, z - d / 2), V(x - w / 2, y, z - d / 2), V(x - w * 0.18, y + h, z), V(x + w * 0.18, y + h, z), 4, 1.4), mat);
    b.add(tri(V(x - w / 2, y, z - d / 2), V(x - w / 2, y, z + d / 2), V(x - w * 0.18, y + h, z)), mat);
    b.add(tri(V(x + w / 2, y, z + d / 2), V(x + w / 2, y, z - d / 2), V(x + w * 0.18, y + h, z)), mat);
    box(b, M("ep36ridge", "#4e3428"), x - w * 0.2, y + h - 0.06, z - 0.14, x + w * 0.2, y + h + 0.14, z + 0.14);
    // lisplang: slab tepi atap berketebalan, terbaca dari sudut miring
    box(b, M("ep36eave", "#4e3a2c"), x - w / 2 - 0.05, y - 0.13, z - d / 2 - 0.05, x + w / 2 + 0.05, y - 0.01, z + d / 2 + 0.05);
  }
  /** hutan Jambi seberang sungai: bantaran bertingkat + 3 lapis pohon
   *  + punggungan bukit tumpang-tindih (bukan kerucut segitiga) */
  private hutan(b: Batch, zFar = -11) {
    const tanah = lam("ep36hutanTanah", () => ({ map: leafTex(), color: "#7d9c62" }));
    const tanah2 = lam("ep36hutanTanah2", () => ({ map: leafTex(), color: "#6d8a58" }));
    // tiga undakan bantaran naik ke hutan: riser terlihat dari kamera
    box(b, tanah, -42, -0.2, zFar - 2.2, 42, 0.38, zFar + 2.9);
    box(b, tanah2, -42, -0.2, zFar - 6.4, 42, 0.82, zFar - 2.2);
    box(b, tanah, -42, -0.2, zFar - 14, 42, 1.3, zFar - 6.4);
    const rows: [number, number, number, number, number][] = [
      // [z offset, skala, jarak x, jumlah, y undakan]
      [-0.6, 1.18, 4.6, 11, 0.38], [-4.2, 1.5, 5.4, 10, 0.82], [-8.6, 1.95, 6.8, 8, 1.3],
    ];
    rows.forEach(([zo, sc, step, n, ry], r) => {
      for (let i = 0; i < n; i++) {
        const jx = Math.sin(i * 7.31 + r * 3.7) * 1.15;
        const x = -((n - 1) * step) / 2 + i * step + jx + r * 1.7;
        const z = zFar + zo - Math.abs(Math.sin(i * 3.13 + r)) * 1.6;
        this.tree(b, x, z, sc * (0.86 + ((i * 37 + r * 11) % 5) * 0.09), ry);
      }
    });
    for (let i = 0; i < 9; i++) this.bush(b, -18 + i * 4.4 + Math.sin(i * 5.1) * 1.2, 0.38, zFar + 2.1, 1.05);
    this.ridge(b, -30, -52, 30, 7.5, "#5d7a58");
    this.ridge(b, 8, -58, 38, 9, "#64805e");
    this.ridge(b, 38, -50, 26, 6.4, "#577252");
    this.ridge(b, -12, -40, 24, 4.6, "#6d8a60");
  }
  /** badan sungai: garis tepi air MELENGKUNG + diagonal (bukan garis
   *  lurus horizontal membelah frame), lereng pasir turun ke air,
   *  jalur tanah diagonal, undakan bank samping, foreground pagar/
   *  rumpun di sudut frame. Tengah datar untuk kaki tokoh. */
  private sungaiBase(b: Batch, waterFrontZ = 2.45, waterY = 0.05) {
    this.hutan(b);
    const shore = (x: number) => waterFrontZ + 0.38 * Math.sin(x * 0.16 + 1.2) + x * 0.04;
    const water = MT("ep36waterM", waterTex());
    const sand = MT("ep36sandM", sandTex());
    const grass = lam("ep36bankGrass", () => ({ map: leafTex(), color: "#9db877" }));
    // strip-strip mengikuti lengkung tepi: air, bibir pasir miring, rumput
    const SEG = 16;
    for (let i = 0; i < SEG; i++) {
      const x0 = -32 + (64 * i) / SEG, x1 = -32 + (64 * (i + 1)) / SEG;
      const s0 = shore(x0), s1 = shore(x1);
      b.add(quad(V(x0, waterY, s0 - 0.15), V(x1, waterY, s1 - 0.15), V(x1, waterY, -11.5), V(x0, waterY, -11.5), 1.4, 1.6), water);
      b.add(quad(V(x0, 0.05, s0 + 1.0), V(x1, 0.05, s1 + 1.0), V(x1, waterY - 0.07, s1 - 0.8), V(x0, waterY - 0.07, s0 - 0.8), 1.4, 1), sand);
      b.add(quad(V(x0, 0.045, 17), V(x1, 0.045, 17), V(x1, 0.045, s1 + 0.85), V(x0, 0.045, s0 + 0.85), 1.4, 4), grass);
    }
    // cekungan lubuk lebih gelap di tengah
    const deep = new THREE.CircleGeometry(4.6, 26);
    b.add(deep, lam("ep36deep", () => ({ color: "#1e5a56", transparent: true, opacity: 0.55 })),
      new THREE.Matrix4().compose(V(0.4, waterY + 0.015, -1.6), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), V(1.5, 1, 1)));
    // garis arus diagonal memanjang ke kamera
    const arus = lam("ep36arus", () => ({ color: "#d8f2e6", transparent: true, opacity: 0.26 }));
    for (let i = 0; i < 26; i++) {
      const ax = -13 + ((i * 4.37) % 26), az = waterFrontZ - 1.1 - ((i * 1.93) % 8.5);
      const len = 1.1 + (i % 4) * 0.45;
      const g = new THREE.BoxGeometry(0.055, 0.012, len);
      b.add(g, arus, new THREE.Matrix4().makeRotationY(0.16 * Math.sin(i * 2.7))
        .setPosition(ax, waterY + 0.02, az));
    }
    for (const [rx, rz, rs] of [[-3.4, 2.7, 0.42], [3.8, 2.5, 0.5], [-5.6, 2.2, 0.34], [6.2, 2.9, 0.38], [1.9, 2.15, 0.26]] as const)
      this.rock(b, rx, 0, rz, rs);
    for (const gx of [-4.6, -2.4, 2.9, 5.1, 7.3]) this.bush(b, gx, 0.04, 3.3, 0.72);
    // undakan tanah bank di sisi-sisi (tengah datar buat kaki tokoh)
    for (const s of [-1, 1]) {
      box(b, grass, s < 0 ? -16 : 3.0, 0, waterFrontZ + 1.7, s < 0 ? -3.0 : 16, 0.2, 9.5);
      this.bush(b, s * 3.6, 0.2, 4.7, 0.95);
      this.tree(b, s * 6.6, 5.5, 1.28, 0.2);
      this.tuft(b, s * 2.7, 0.05, 4.1, 1.0);
    }
    if (waterFrontZ < 4) {
      // jalur tanah diagonal dari foreground ke tepi air (garis pandu 3D)
      b.add(quad(V(-5.9, 0.065, 8.7), V(-4.9, 0.065, 9.05), V(1.55, 0.065, 3.2), V(2.45, 0.065, 2.9), 1.4, 5), sand);
      // pagar foreground diagonal dua sudut + rumpun/batu sudut frame
      this.fenceRun(b, -4.6, 7.6, -2.7, 6.1, 0.14, 0.85);
      this.fenceRun(b, 4.7, 7.7, 2.8, 6.2, 0.14, 0.85);
      this.bush(b, -3.3, 0.2, 6.8, 0.95);
      this.bush(b, 3.4, 0.2, 6.9, 0.9);
      this.rock(b, -2.2, 0.05, 5.6, 0.4);
      this.rock(b, 2.35, 0.05, 5.7, 0.36);
      for (const [tx, tz] of [[-1.8, 5.2], [1.7, 5.3], [-3.8, 4.4], [4.0, 4.5], [0.4, 6.4]] as const)
        this.tuft(b, tx, 0.05, tz, 0.8);
    }
  }
  private papan(b: Batch, x: number, z: number, s = 1, lift = 0) {
    const wood = M("ep36wood", "#6e4f36");
    for (const px of [-0.62, 0.62]) box(b, wood, x + px * s - 0.07 * s, 0, z - 0.07 * s, x + px * s + 0.07 * s, 1.62 * s + lift, z + 0.07 * s);
    box(b, wood, x - 0.95 * s, 1.02 * s + lift, z - 0.06 * s, x + 0.95 * s, 2.42 * s + lift, z + 0.06 * s);
    b.add(quad(V(x - 0.88 * s, 1.09 * s + lift, z + 0.075 * s), V(x + 0.88 * s, 1.09 * s + lift, z + 0.075 * s),
      V(x + 0.88 * s, 2.35 * s + lift, z + 0.075 * s), V(x - 0.88 * s, 2.35 * s + lift, z + 0.075 * s), 1, 1),
      lam("ep36papanM", () => ({ map: papanTex() })));
    this.atapLimas(b, x, 2.46 * s + lift, z, 2.3 * s, 0.85 * s, 0.42 * s, "#5d4a32");
  }
  /** L03 "tiga titik": TIGA papan lubuk larangan berurutan sepanjang
   *  tepi sungai, ketiganya utuh dalam frame (simbol ikan+larang
   *  terbaca, tiang tinggi supaya tidak tertutup kepala tokoh). */
  private buildSungai3() {
    const b = new Batch();
    this.sungaiBase(b);
    for (const px of [-1.52, 0, 1.52]) this.papan(b, px, 2.85, 0.66, 0.52);
    this.taliPenanda(b, 0.9);
    this.tree(b, -6.4, 3.4, 1.3); this.tree(b, 6.8, 3.2, 1.28); this.tree(b, 10.2, 1.0, 1.4);
    b.build(this.sets.sungai3); this.clouds(this.sets.sungai3);
  }
  /** tali penanda melintang sungai + pelampung bambu */
  private taliPenanda(b: Batch, z = 0.9) {
    const rope = M("ep36rope", "#8a6a44");
    for (const px of [-7.5, 7.5]) box(b, M("ep36wood", "#6e4f36"), px - 0.09, 0, z - 0.09, px + 0.09, 1.5, z + 0.09);
    for (let i = 0; i < 22; i++) {
      const x0 = -7.5 + i * (15 / 22), x1 = -7.5 + (i + 1) * (15 / 22);
      const sag = (x: number) => 1.42 - 0.34 * (1 - (x / 7.5) ** 2);
      const len = Math.hypot(x1 - x0, sag(x1) - sag(x0));
      const g = new THREE.CylinderGeometry(0.028, 0.028, len, 6);
      const ang = Math.atan2(x1 - x0, sag(x1) - sag(x0));
      b.add(g, rope, new THREE.Matrix4().makeRotationZ(-ang).setPosition((x0 + x1) / 2, (sag(x0) + sag(x1)) / 2, z));
      if (i % 3 === 1) { // pelampung bambu kecil
        const f = new THREE.CylinderGeometry(0.09, 0.09, 0.42, 8);
        b.add(f, M("ep36bamboo", "#c9b86a"), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(x0, sag(x0) - 0.16, z));
      }
    }
  }

  private buildSungai() {
    const b = new Batch();
    this.sungaiBase(b);
    this.papan(b, -2.25, 2.1, 0.84);
    this.taliPenanda(b, 0.9);
    this.tree(b, -6.8, 3.6, 1.35); this.tree(b, 7.2, 3.4, 1.3); this.tree(b, 10.5, 1.2, 1.45);
    // perahu kecil tertambat tepi kanan (bukan dipakai melanggar)
    const hull = M("ep36perahu", "#7a5a3a");
    box(b, hull, 4.4, 0.1, 1.55, 7.0, 0.42, 2.25);
    box(b, M("ep36perahuIn", "#5d4630"), 4.62, 0.4, 1.72, 6.78, 0.5, 2.08);
    // haluan meruncing + dayung bersandar: perahu terbaca 3D dari miring
    b.add(tri(V(7.0, 0.1, 1.55), V(7.0, 0.1, 2.25), V(7.85, 0.34, 1.9)), hull);
    b.add(tri(V(7.0, 0.42, 2.25), V(7.0, 0.42, 1.55), V(7.85, 0.34, 1.9)), hull);
    this.limb(b, M("ep36wood", "#6e4f36"), 5.2, 0.45, 2.3, 6.3, 0.95, 2.75, 0.045);
    b.build(this.sets.sungai); this.clouds(this.sets.sungai);
  }
  /** Jembatan kayu dusun menyeberangi lubuk (L16): dek papan melintang
   *  di atas dua balok memanjang, tiang pancang berpasangan masuk air,
   *  pagar bambu dua sisi, tangga tanah di kedua tepi. BUKAN satu papan
   *  melayang (cacat v1 yang ditolak Rangga 22 Des: "Jembatany mok gt
   *  sih"). Alur sungai mengalir ke kamera (sumbu z), jembatan
   *  membentang kiri-kanan (sumbu x) di z=3,9, permukaan dek y=0,78 —
   *  kaki anak di cast.ts menapak persis di situ, ikan fx lewat di
   *  air depan dek (z=5,18) supaya terlihat di bawah jembatan. */
  private buildJembatan() {
    const b = new Batch();
    this.hutan(b, -7);
    // air lubuk: dari latar sampai foreground bawah frame
    b.add(quad(V(-30, 0.03, 12.5), V(30, 0.03, 12.5), V(30, 0.03, -5.4), V(-30, 0.03, -5.4), 9, 6),
      MT("ep36waterM", waterTex()));
    const deep = new THREE.CircleGeometry(3.4, 26);
    b.add(deep, lam("ep36deep", () => ({ color: "#1e5a56", transparent: true, opacity: 0.5 })),
      new THREE.Matrix4().compose(V(0, 0.045, 4.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), V(1.35, 1, 1)));
    // dua tepi sungai: tanah rumput + bibir pasir, jalur setapak ke dek
    const grass = lam("ep36bankGrass", () => ({ map: leafTex(), color: "#9db877" }));
    const sand = MT("ep36sandM", sandTex());
    for (const s of [-1, 1]) {
      const xIn = s * 1.55, xOut = s * 14;
      box(b, grass, Math.min(xIn, xOut), -0.15, 0.4, Math.max(xIn, xOut), 0.46, 10.5);
      box(b, sand, Math.min(xIn, s * 1.78), -0.15, 0.4, Math.max(xIn, s * 1.78), 0.3, 10.5);
      // setapak tanah dari tepi menuju tangga jembatan
      box(b, sand, Math.min(s * 1.55, s * 7.5), 0.46, 3.32, Math.max(s * 1.55, s * 7.5), 0.52, 4.48);
      this.tree(b, s * 4.7, 0.7, 1.15, 0.46);
      this.bush(b, s * 2.6, 0.46, 5.6, 0.85);
      this.bush(b, s * 5.8, 0.46, 5.1, 0.7);
    }
    const woodDark = M("ep36woodDark", "#54382a");
    const bamboo = M("ep36bamboo", "#c9b86a");
    const stone = M("ep36rock", "#8d8474");
    // pangkal batu di kedua ujung dek
    for (const s of [-1, 1]) box(b, stone, s * 1.82 - 0.3, -0.1, 3.3, s * 1.82 + 0.3, 0.66, 4.5);
    // tangga kayu turun ke setapak, 3 anak tangga tiap sisi
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x0 = s * (1.92 + i * 0.34);
      box(b, MT("ep36deckT", plankTex("ep36deckTex", "#a8845a")),
        Math.min(x0, x0 + s * 0.36), 0.6 - i * 0.08, 3.42, Math.max(x0, x0 + s * 0.36), 0.7 - i * 0.08, 4.38);
    }
    // tiang pancang berpasangan masuk air + palang silang antar pasangan
    for (const px of [-1.05, 0, 1.05]) {
      for (const pz of [3.48, 4.32]) {
        const g = new THREE.CylinderGeometry(0.11, 0.13, 1.15, 9);
        b.add(g, woodDark, new THREE.Matrix4().makeTranslation(px, 0.12, pz));
      }
      box(b, woodDark, px - 0.09, 0.34, 3.4, px + 0.09, 0.48, 4.4);
    }
    // pengaku diagonal X antar tiang pancang (depan+belakang) dan
    // pengaku miring dari tiang ke balok: struktur terbaca dari miring
    for (const pz of [3.48, 4.32]) {
      this.limb(b, woodDark, -1.05, 0.08, pz, 0, 0.58, pz, 0.055);
      this.limb(b, woodDark, -1.05, 0.58, pz, 0, 0.08, pz, 0.055);
      this.limb(b, woodDark, 0, 0.08, pz, 1.05, 0.58, pz, 0.055);
      this.limb(b, woodDark, 0, 0.58, pz, 1.05, 0.08, pz, 0.055);
    }
    for (const px of [-1.05, 0, 1.05]) this.limb(b, woodDark, px, 0.1, 3.48, px, 0.56, 4.32, 0.05);
    // bayangan dek+tiang di permukaan air: jembatan menempel di atas air
    this.shadowBlob(b, 0.15, 0.055, 4.35, 2.1, 0.95);
    // balok memanjang penopang dek
    for (const pz of [3.48, 4.32]) box(b, woodDark, -1.98, 0.56, pz - 0.1, 1.98, 0.7, pz + 0.1);
    // dek: papan melintang berjejer dengan celah tipis, warna selang-seling
    const deckA = M("ep36deckA", "#b08a58");
    const deckB = M("ep36deckB", "#96754a");
    const deckC = M("ep36deckC", "#a37c4e");
    for (let i = 0; i < 12; i++) {
      const x = -1.87 + i * 0.34;
      box(b, i % 3 === 0 ? deckC : i % 2 ? deckB : deckA, x, 0.7, 3.3, x + 0.29, 0.78, 4.5);
    }
    // pagar bambu dua sisi: tiang + dua palang memanjang
    for (const pz of [3.36, 4.44]) {
      for (let i = 0; i <= 6; i++) {
        const px = -1.8 + i * 0.6;
        const g = new THREE.CylinderGeometry(0.045, 0.05, 0.72, 8);
        b.add(g, bamboo, new THREE.Matrix4().makeTranslation(px, 1.14, pz));
      }
      for (const py of [1.48, 1.16]) {
        const g = new THREE.CylinderGeometry(0.04, 0.04, 3.75, 8);
        b.add(g, bamboo, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, py, pz));
      }
    }
    // pengaku diagonal pagar di kedua ujung + tiang sudut lebih tinggi
    for (const pz of [3.36, 4.44]) for (const s of [-1, 1])
      this.limb(b, bamboo, s * 1.8, 0.8, pz, s * 1.2, 1.46, pz, 0.038);
    // batu + rumpun di garis air kedua tepi, pagar setapak menuju tangga
    for (const s of [-1, 1]) {
      this.rock(b, s * 1.72, -0.05, 5.3, 0.42);
      this.rock(b, s * 1.85, -0.05, 2.3, 0.36);
      this.tuft(b, s * 2.15, 0.5, 5.0, 1.2);
      this.tuft(b, s * 2.3, 0.5, 2.75, 1.0);
      this.fenceRun(b, s * 4.6, 4.95, s * 2.75, 4.72, 0.5, 0.8);
      this.bush(b, s * 3.1, 0.46, 6.3, 0.9);
    }
    // siluet ikan besar + riak di air belakang dek (lubuk di bawah jembatan)
    const sil = lam("ep36fishSil", () => ({ color: "#1e4a48", transparent: true, opacity: 0.55 }));
    const fg = new THREE.SphereGeometry(0.55, 14, 10);
    b.add(fg, sil, new THREE.Matrix4().compose(V(-0.55, 0.05, 2.35),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.5, 0)), V(1.9, 0.16, 0.5)));
    for (const [rx, rz, rr] of [[0.75, 2.1, 0.5], [-1.15, 5.9, 0.62], [1.2, 6.3, 0.45]] as const) {
      const ring = new THREE.TorusGeometry(rr, 0.022, 6, 28);
      b.add(ring, lam("ep36riak", () => ({ color: "#d8f2e6", transparent: true, opacity: 0.5 })),
        new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(rx, 0.06, rz));
    }
    b.build(this.sets.jembatan); this.clouds(this.sets.jembatan);
  }
  private posHut(b: Batch, x: number, z: number, lampu: boolean) {
    const wood = M("ep36wood", "#6e4f36");
    for (const [px, pz] of [[-1.25, -0.95], [1.25, -0.95], [-1.25, 0.95], [1.25, 0.95]] as const)
      box(b, wood, x + px - 0.1, 0, z + pz - 0.1, x + px + 0.1, 2.55, z + pz + 0.1);
    box(b, MT("ep36posFloor", plankTex("ep36posFloorT", "#a8845a")), x - 1.5, 0.55, z - 1.2, x + 1.5, 0.72, z + 1.2);
    box(b, MT("ep36posWall", plankTex("ep36posWallT", "#b89a6a")), x - 1.5, 0.72, z - 1.2, x + 1.5, 2.2, z - 0.95);
    box(b, wood, x - 1.5, 1.45, z + 1.05, x + 1.5, 1.58, z + 1.2); // pagar depan
    // dinding samping separuh + pagar samping: pos bervolume dari miring
    for (const s of [-1, 1]) {
      box(b, MT("ep36posWall", plankTex("ep36posWallT", "#b89a6a")),
        x + s * 1.38 - 0.07, 0.72, z - 1.2, x + s * 1.38 + 0.07, 2.2, z - 0.1);
      box(b, wood, x + s * 1.38 - 0.06, 1.45, z - 0.1, x + s * 1.38 + 0.06, 1.58, z + 1.2);
      this.limb(b, wood, x + s * 1.25, 0.05, z + 0.95, x + s * 1.25, 0.6, z + 0.2, 0.06);
    }
    for (let i = 0; i < 3; i++) // tangga naik ke lantai pos
      box(b, wood, x - 0.45, 0.12 + i * 0.17, z + 1.95 - i * 0.28, x + 0.45, 0.24 + i * 0.17, z + 2.2 - i * 0.28);
    this.shadowBlob(b, x + 0.3, 0.06, z + 0.3, 1.9, 1.5);
    box(b, wood, x - 1.15, 0.72, z - 0.55, x + 1.15, 1.02, z - 0.15); // bangku panjang
    this.atapLimas(b, x, 2.55, z, 3.9, 3.1, 1.15, "#6b543a");
    if (lampu) {
      box(b, wood, x - 0.05, 1.9, z + 0.9, x + 0.05, 2.5, z + 1.0);
      const bulb = new THREE.SphereGeometry(0.17, 12, 10);
      b.add(bulb, lam("ep36lampuM", () => ({ color: "#ffd98a", emissive: "#ffbe4a", emissiveIntensity: 1.6 })),
        new THREE.Matrix4().makeTranslation(x, 1.78, z + 0.95));
    }
  }
  private buildPos(malam: boolean) {
    const b = new Batch();
    this.sungaiBase(b);
    this.papan(b, -2.4, 2.05, 0.84);
    this.taliPenanda(b, 0.9);
    this.posHut(b, 2.7, 1.7, malam);
    this.tree(b, -7.4, 3.4, 1.4); this.tree(b, 8.6, 3.8, 1.25);
    if (malam) { // tiang lampu tepi sungai
      box(b, M("ep36wood", "#6e4f36"), -4.3, 0, 3.5, -4.16, 2.7, 3.64);
      const bulb = new THREE.SphereGeometry(0.16, 12, 10);
      b.add(bulb, lam("ep36lampuM", () => ({ color: "#ffd98a", emissive: "#ffbe4a", emissiveIntensity: 1.6 })),
        new THREE.Matrix4().makeTranslation(-4.23, 2.82, 3.57));
    }
    b.build(malam ? this.sets.posMalam : this.sets.pos);
    if (!malam) this.clouds(this.sets.pos);
  }
  private buildBawahair() {
    const b = new Batch();
    // latar air teal + dasar cekungan berkerikil
    b.add(quad(V(-24, -2.5, -7), V(24, -2.5, -7), V(24, 11, -7), V(-24, 11, -7), 1, 1),
      lam("ep36bawahM", () => ({ map: bawahTex() })));
    b.add(quad(V(-24, -0.55, 6.5), V(24, -0.55, 6.5), V(24, -0.55, -7), V(-24, -0.55, -7), 9, 4),
      lam("ep36bedM", () => ({ map: sandTex(), color: "#8aa88a" })));
    // gundukan cekungan + batu besar berlumut
    for (const [rx, rz, rs] of [[-3.6, 1.4, 0.85], [3.9, 1.1, 1.0], [-5.8, 3.2, 0.6], [6.1, 3.4, 0.66], [0.6, -0.6, 0.55], [-1.8, -1.4, 0.48]] as const) {
      const g = new THREE.SphereGeometry(rs, 12, 9);
      b.add(g, lam("ep36rockWet", () => ({ map: leafTex(), color: "#7d8a72" })),
        new THREE.Matrix4().compose(V(rx, -0.55 + rs * 0.42, rz), new THREE.Quaternion(), V(1.3, 0.66, 1)));
    }
    // tanaman air: bilah hijau melengkung + akar pohon tenggelam
    const blade = lam("ep36blade", () => ({ color: "#3f8a52", side: THREE.DoubleSide }));
    const blade2 = lam("ep36blade2", () => ({ color: "#5aa862", side: THREE.DoubleSide }));
    for (let i = 0; i < 34; i++) {
      const x = -8.5 + (i * 0.53) % 17, z = 0.6 + (i % 5) * 0.85, h = 0.72 + (i % 4) * 0.3, lean = ((i % 3) - 1) * 0.5;
      b.add(tri(V(x - 0.14, -0.55, z), V(x + 0.14, -0.55, z), V(x + lean, -0.55 + h, z)), i % 2 ? blade : blade2);
    }
    const root = M("ep36root", "#4e3d2c");
    for (const [x0, x1, y1] of [[-7.5, -4.6, 1.5], [-7.5, -5.2, 0.7], [7.6, 4.9, 1.35], [7.6, 5.6, 0.55]] as const) {
      const len = Math.hypot(x1 - x0, y1 + 0.4);
      const g = new THREE.CylinderGeometry(0.09, 0.2, len, 8);
      const ang = Math.atan2(x1 - x0, y1 + 0.4);
      b.add(g, root, new THREE.Matrix4().makeRotationZ(-ang).setPosition((x0 + x1) / 2, (y1 - 0.4) / 2, 0.4));
    }
    // batu foreground tepi frame + siluet batu jauh (3 lapis z)
    for (const [rx, rz, rs] of [[-4.9, 6.2, 1.15], [5.2, 6.4, 1.3], [-6.5, -3.6, 1.7], [6.8, -4.2, 1.9], [0.5, -5.2, 1.4]] as const) {
      const g = new THREE.SphereGeometry(rs, 12, 9);
      b.add(g, lam("ep36rockWet", () => ({ map: leafTex(), color: "#7d8a72" })),
        new THREE.Matrix4().compose(V(rx, -0.55 + rs * 0.4, rz), new THREE.Quaternion(), V(1.35, 0.68, 1)));
    }
    // tanaman foreground besar di sudut + klaster midground: 3 lapis z
    for (const [cx, cz, cs] of [[-3.4, 5.6, 1.0], [3.6, 5.8, 0.95], [-2.6, 2.6, 0.95], [2.8, 2.4, 0.9], [-4.6, -1.8, 1.15], [4.8, -2.2, 1.2]] as const)
      for (let i = 0; i < 9; i++) {
        const x = cx + Math.sin(i * 2.39 + cx) * 0.42 * cs, h = (0.62 + (i % 4) * 0.24) * cs;
        b.add(tri(V(x - 0.085 * cs, -0.55, cz + (i % 3) * 0.16), V(x + 0.085 * cs, -0.55, cz + (i % 3) * 0.16),
          V(x + Math.sin(i * 1.7) * 0.4 * cs, -0.55 + h, cz + (i % 3) * 0.16)), i % 2 ? blade : blade2);
      }
    // batang pohon tumbang diagonal di dasar + kerikil berpetak
    this.limb(b, root, -4.6, -0.36, 5.9, 0.4, -0.46, 3.2, 0.14);
    this.limb(b, root, -1.2, -0.34, 2.6, -2.6, 0.25, 1.7, 0.09);
    for (let i = 0; i < 22; i++) {
      const px = -6 + ((i * 2.71) % 12), pz = 0.4 + ((i * 1.37) % 5.4);
      const g = new THREE.SphereGeometry(0.14 + (i % 3) * 0.07, 9, 7);
      b.add(g, M("ep36pebble", i % 2 ? "#8d9a80" : "#75866c"),
        new THREE.Matrix4().compose(V(px, -0.5, pz), new THREE.Quaternion(), V(1.25, 0.55, 1)));
    }
    b.build(this.sets.bawahair);
  }
  private rumahPanggung(b: Batch, x: number, z: number, s: number, wallCol = "#c9a86a", roofCol = "#8a4a3a") {
    const wood = M("ep36wood", "#6e4f36");
    // tiang kolong + lantai + dinding papan + jendela + atap limas seng
    for (const px of [-2.1, -0.7, 0.7, 2.1]) for (const pz of [-1.35, 1.35])
      box(b, wood, x + (px - 0.11) * s, 0, z + (pz - 0.11) * s, x + (px + 0.11) * s, 1.55 * s, z + (pz + 0.11) * s);
    box(b, MT("ep36lantai" + wallCol, plankTex("ep36lantaiT" + wallCol, "#a8845a")), x - 2.55 * s, 1.5 * s, z - 1.7 * s, x + 2.55 * s, 1.68 * s, z + 1.7 * s);
    box(b, MT("ep36dinding" + wallCol, plankTex("ep36dindingT" + wallCol, wallCol)), x - 2.4 * s, 1.68 * s, z - 1.55 * s, x + 2.4 * s, 3.85 * s, z + 1.35 * s);
    // pintu + jendela depan
    box(b, M("ep36door", "#4e3428"), x - 0.42 * s, 1.68 * s, z + 1.33 * s, x + 0.42 * s, 3.35 * s, z + 1.45 * s);
    for (const wx of [-1.65, 1.65]) {
      box(b, wood, x + (wx - 0.52) * s, 2.35 * s, z + 1.33 * s, x + (wx + 0.52) * s, 3.4 * s, z + 1.45 * s);
      box(b, MT("ep36glass", glassTex("ep36glassT", "#ffe9b8", "#8ab0c2")), x + (wx - 0.42) * s, 2.45 * s, z + 1.4 * s, x + (wx + 0.42) * s, 3.3 * s, z + 1.48 * s);
    }
    // jendela dinding samping (terbaca saat kamera miring) + pengaku kolong
    for (const sd of [-1, 1]) {
      box(b, wood, x + sd * 2.38 * s - 0.07, 2.35 * s, z - 0.55 * s, x + sd * 2.38 * s + 0.07, 3.4 * s, z + 0.55 * s);
      box(b, MT("ep36glass", glassTex("ep36glassT", "#ffe9b8", "#8ab0c2")),
        x + sd * 2.42 * s - 0.05, 2.45 * s, z - 0.45 * s, x + sd * 2.42 * s + 0.05, 3.3 * s, z + 0.45 * s);
      this.limb(b, wood, x + sd * 2.1 * s, 0.08, z + 1.35 * s, x + sd * 0.7 * s, 1.45 * s, z + 1.35 * s, 0.055 * s);
    }
    this.shadowBlob(b, x + 0.4 * s, 0.03, z + 0.5 * s, 3.1 * s, 2.2 * s);
    // serambi + pagar + tangga
    box(b, MT("ep36lantai" + wallCol, plankTex("ep36lantaiT" + wallCol, "#a8845a")), x - 2.55 * s, 1.5 * s, z + 1.35 * s, x + 2.55 * s, 1.66 * s, z + 2.35 * s);
    for (const px of [-2.45, -1.2, 1.2, 2.45]) box(b, wood, x + (px - 0.06) * s, 1.66 * s, z + 2.22 * s, x + (px + 0.06) * s, 2.35 * s, z + 2.34 * s);
    box(b, wood, x - 2.55 * s, 2.28 * s, z + 2.2 * s, x - 0.55 * s, 2.4 * s, z + 2.36 * s);
    box(b, wood, x + 0.55 * s, 2.28 * s, z + 2.2 * s, x + 2.55 * s, 2.4 * s, z + 2.36 * s);
    for (let i = 0; i < 6; i++)
      box(b, wood, x - 0.52 * s, (0.22 + i * 0.24) * s, z + (3.55 - i * 0.24) * s, x + 0.52 * s, (0.34 + i * 0.24) * s, z + (3.8 - i * 0.24) * s);
    // atap limas + gunungan ukir segitiga (motif Melayu Jambi)
    this.atapLimas(b, x, 3.85 * s, z - 0.1 * s, 6.1 * s, 4.6 * s, 1.9 * s, roofCol);
    b.add(tri(V(x - 1.15 * s, 3.9 * s, z + 1.52 * s), V(x + 1.15 * s, 3.9 * s, z + 1.52 * s), V(x, 4.95 * s, z + 1.52 * s)),
      lam("ep36gunungan", () => ({ map: fabricTex("ep36gununganF", "#c2453a"), side: THREE.DoubleSide })));
    const fin = new THREE.ConeGeometry(0.13 * s, 0.5 * s, 8);
    b.add(fin, M("ep36gold", "#e8c45a"), new THREE.Matrix4().makeTranslation(x, 5.95 * s, z - 0.1 * s));
  }
  private groundKampung(b: Batch, pave = false) {
    b.add(quad(V(-40, -0.06, 15), V(40, -0.06, 15), V(40, -0.06, -30), V(-40, -0.06, -30), 13, 7),
      lam("ep36kampungGrass", () => ({ map: leafTex(), color: "#7fa055" })));
    if (pave) b.add(quad(V(-13, 0.0, 6.2), V(13, 0.0, 6.2), V(13, 0.0, -6.5), V(-13, 0.0, -6.5), 7, 4),
      MT("ep36halaman", sandTex()));
    this.ridge(b, -26, -46, 34, 8.5, "#5d7a58");
    this.ridge(b, 14, -50, 40, 10, "#64805e");
    this.ridge(b, -4, -38, 26, 5.2, "#6d8a60");
    if (pave) {
      // jalur setapak diagonal membelah halaman + petak rumput pemecah karpet pasir
      b.add(quad(V(-5.6, 0.02, 8.8), V(-4.2, 0.02, 9.3), V(0.6, 0.02, 1.2), V(1.7, 0.02, 0.8), 1.6, 5),
        lam("ep36pathK", () => ({ map: sandTex(), color: "#bfae8e" })));
      b.add(quad(V(6.2, 0.02, 8.6), V(4.9, 0.02, 9.1), V(-0.4, 0.02, 1.6), V(-1.4, 0.02, 1.2), 1.6, 5),
        lam("ep36pathK2", () => ({ map: sandTex(), color: "#c8b898" })));
      for (const [gx, gz, gw] of [[-6.5, 4.6, 2.6], [6.8, 4.2, 2.4], [-5.4, 0.6, 2.0], [5.8, 0.2, 2.2]] as const)
        b.add(quad(V(gx - gw, 0.015, gz + 1.1), V(gx + gw, 0.015, gz + 1.1), V(gx + gw * 0.8, 0.015, gz - 1.1), V(gx - gw * 0.8, 0.015, gz - 1.1), 2, 1),
          lam("ep36kampungGrass", () => ({ map: leafTex(), color: "#7fa055" })));
      this.fenceRun(b, -5.2, 7.4, -3.1, 5.7, 0, 0.9);
      this.fenceRun(b, 5.4, 7.5, 3.3, 5.8, 0, 0.9);
      this.bush(b, -3.6, 0, 6.5, 1.0);
      this.bush(b, 3.8, 0, 6.6, 0.95);
      for (const [tx, tz] of [[-2.4, 5.4], [2.5, 5.5], [-4.4, 3.4], [4.6, 3.2]] as const) this.tuft(b, tx, 0, tz, 1.1);
    }
    // lapis hutan belakang kampung (kedalaman, bukan horizon kosong)
    for (let i = 0; i < 9; i++) {
      const x = -20 + i * 5.1 + Math.sin(i * 6.3) * 1.4;
      this.tree(b, x, -15.5 - (i % 3) * 2.6, 1.55 + (i % 4) * 0.22);
    }
    for (let i = 0; i < 7; i++) {
      const x = -17 + i * 5.8 + Math.cos(i * 4.9) * 1.2;
      this.tree(b, x, -22 - (i % 2) * 3.5, 2.0 + (i % 3) * 0.3);
    }
  }
  private buildMasjid() {
    const b = new Batch();
    this.groundKampung(b, true);
    const x = -0.6, z = -4.6;
    box(b, MT("ep36masjidWall", plasterTex("ep36masjidP", "#e8e2cc")), x - 3.4, 0, z - 2.2, x + 3.4, 3.1, z + 2.2);
    box(b, M("ep36masjidTrim", "#2e7a5a"), x - 3.55, 2.95, z - 2.35, x + 3.55, 3.25, z + 2.35);
    // pintu lengkung + jendela lengkung
    box(b, M("ep36door", "#4e3428"), x - 0.62, 0, z + 2.18, x + 0.62, 2.35, z + 2.32);
    const arch = new THREE.CylinderGeometry(0.62, 0.62, 0.14, 18, 1, false, 0, Math.PI);
    b.add(arch, M("ep36door", "#4e3428"), new THREE.Matrix4().makeRotationX(Math.PI / 2).makeRotationY(0).setPosition(x, 2.35, z + 2.25));
    for (const wx of [-2.35, 2.35]) {
      box(b, M("ep36masjidTrim", "#2e7a5a"), x + wx - 0.55, 1.05, z + 2.18, x + wx + 0.55, 2.5, z + 2.32);
      box(b, MT("ep36glass", glassTex("ep36glassT", "#ffe9b8", "#8ab0c2")), x + wx - 0.44, 1.16, z + 2.26, x + wx + 0.44, 2.4, z + 2.34);
    }
    // atap tumpang tiga + kubah kecil + bulan sabit simbol
    this.atapLimas(b, x, 3.25, z, 8.4, 5.9, 1.5, "#2e6a52");
    this.atapLimas(b, x, 4.55, z, 6.0, 4.2, 1.3, "#35785c");
    this.atapLimas(b, x, 5.65, z, 3.7, 2.7, 1.15, "#2e6a52");
    const dome = new THREE.SphereGeometry(0.62, 16, 12);
    b.add(dome, M("ep36gold", "#e8c45a"), new THREE.Matrix4().compose(V(x, 6.95, z), new THREE.Quaternion(), V(1, 0.82, 1)));
    const cres = new THREE.TorusGeometry(0.3, 0.07, 8, 20, Math.PI * 1.45);
    b.add(cres, M("ep36gold", "#e8c45a"), new THREE.Matrix4().makeRotationZ(Math.PI * 0.78).setPosition(x, 7.85, z));
    // menara + toa pengeras suara (sumber pengumuman)
    const mx = x - 4.35, mz = z + 0.6;
    box(b, MT("ep36masjidWall", plasterTex("ep36masjidP", "#e8e2cc")), mx - 0.62, 0, mz - 0.62, mx + 0.62, 6.4, mz + 0.62);
    box(b, M("ep36masjidTrim", "#2e7a5a"), mx - 0.85, 6.4, mz - 0.85, mx + 0.85, 6.68, mz + 0.85);
    this.atapLimas(b, mx, 6.68, mz, 2.2, 2.2, 1.1, "#2e6a52");
    for (const sgn of [-1, 1]) {
      const cone = new THREE.ConeGeometry(0.34, 0.62, 14);
      b.add(cone, M("ep36toa", "#d8d4c8"), new THREE.Matrix4()
        .makeRotationFromEuler(new THREE.Euler(Math.PI / 2.25, 0, sgn * 0.5))
        .setPosition(mx + sgn * 0.72, 6.05, mz + 0.55));
    }
    // serambi depan + tiang
    const wood = M("ep36wood", "#6e4f36");
    for (const px of [-3.1, -1.05, 1.05, 3.1]) box(b, wood, x + px - 0.1, 0, z + 3.6, x + px + 0.1, 2.7, z + 3.8);
    this.atapLimas(b, x, 2.7, z + 3.0, 7.6, 2.6, 0.85, "#35785c");
    // jendela dinding samping masjid + menara: sisi bangunan terbaca miring
    for (const sd of [-1, 1]) for (const wz of [-1.2, 0.9]) {
      box(b, M("ep36masjidTrim", "#2e7a5a"), x + sd * 3.4 - 0.07, 1.05, z + wz - 0.55, x + sd * 3.4 + 0.07, 2.5, z + wz + 0.55);
      box(b, MT("ep36glass", glassTex("ep36glassT", "#ffe9b8", "#8ab0c2")),
        x + sd * 3.44 - 0.05, 1.16, z + wz - 0.44, x + sd * 3.44 + 0.05, 2.4, z + wz + 0.44);
    }
    box(b, MT("ep36glass", glassTex("ep36glassT", "#ffe9b8", "#8ab0c2")), mx + 0.6, 4.6, mz - 0.3, mx + 0.68, 5.6, mz + 0.3);
    this.shadowBlob(b, x + 0.5, 0.025, z + 0.6, 4.3, 3.1);
    this.shadowBlob(b, mx + 0.3, 0.025, mz + 0.3, 1.1, 1.1);
    this.tree(b, -9.8, 0.4, 1.35); this.tree(b, 8.9, -0.6, 1.3); this.tree(b, 11.5, 2.6, 1.2);
    for (const [fx, fz] of [[-5.2, 5.6], [5.4, 5.7]] as const) this.bush(b, fx, 0, fz, 1.05);
    b.build(this.sets.masjid); this.clouds(this.sets.masjid);
  }
  private buildJalan() {
    const b = new Batch();
    this.groundKampung(b);
    // jalan tanah dusun membujur ke latar
    b.add(quad(V(-1.95, 0.015, 10), V(1.95, 0.015, 10), V(1.35, 0.015, -16), V(-1.35, 0.015, -16), 2, 9),
      MT("ep36jalanTanah", sandTex()));
    this.rumahPanggung(b, -4.7, -2.7, 0.85, "#c9a86a", "#8a4a3a");
    this.rumahPanggung(b, 5.0, -4.6, 0.8, "#b8c4a8", "#5d6a72");
    this.rumahPanggung(b, -7.6, -9.5, 0.8, "#d8b88a", "#6b543a");
    this.tree(b, -4.4, 2.6, 1.25); this.tree(b, 4.8, 1.4, 1.35); this.tree(b, 5.6, -10.5, 1.45);
    for (const [fx, fz] of [[-3.6, 5.8], [3.8, 6.0], [-4.2, -0.8]] as const) this.bush(b, fx, 0, fz, 1.0);
    // pagar halaman receding mengikuti jalan + batu tepi: koridor 3D
    this.fenceRun(b, -3.1, 6.4, -2.75, -5.5, 0, 0.9);
    this.fenceRun(b, 3.15, 6.4, 2.8, -5.5, 0, 0.9);
    for (let i = 0; i < 7; i++) {
      this.rock(b, -2.55 + Math.sin(i * 3.1) * 0.14, 0, 5.2 - i * 1.9, 0.24);
      this.rock(b, 2.6 + Math.cos(i * 2.7) * 0.14, 0, 4.4 - i * 1.9, 0.22);
      this.tuft(b, -2.9, 0, 4.6 - i * 1.9, 1.0);
      this.tuft(b, 2.95, 0, 5.4 - i * 1.9, 1.0);
    }
    // tiang lampu jalan (beat antar piring malam)
    box(b, M("ep36wood", "#6e4f36"), 2.55, 0, 2.7, 2.69, 2.9, 2.84);
    const bulb = new THREE.SphereGeometry(0.16, 12, 10);
    b.add(bulb, lam("ep36lampuM", () => ({ color: "#ffd98a", emissive: "#ffbe4a", emissiveIntensity: 1.6 })),
      new THREE.Matrix4().makeTranslation(2.62, 3.02, 2.77));
    b.build(this.sets.jalan); this.clouds(this.sets.jalan);
  }
  private buildRumah() {
    const b = new Batch();
    this.groundKampung(b, true);
    this.rumahPanggung(b, -0.4, -2.9, 1.06, "#c9a86a", "#8a4a3a");
    this.rumahPanggung(b, 8.2, -6.4, 0.82, "#b8c4a8", "#5d6a72");
    this.tree(b, -7.8, 0.8, 1.4); this.tree(b, 7.4, 1.8, 1.25);
    for (const [fx, fz] of [[-4.8, 5.7], [4.9, 5.8]] as const) this.bush(b, fx, 0, fz, 1.05);
    // kayu bakar + tempayan di kolong
    for (let i = 0; i < 7; i++) {
      const log = new THREE.CylinderGeometry(0.11, 0.11, 1.15, 8);
      b.add(log, M("ep36wood", "#6e4f36"), new THREE.Matrix4().makeRotationZ(Math.PI / 2)
        .setPosition(-3.6 + (i % 3) * 0.26, 0.16 + Math.floor(i / 3) * 0.24, 1.3));
    }
    const jar = new THREE.CylinderGeometry(0.34, 0.26, 0.72, 14);
    b.add(jar, M("ep36tempayan", "#8a5a44"), new THREE.Matrix4().makeTranslation(2.9, 0.36, 1.5));
    b.build(this.sets.rumah); this.clouds(this.sets.rumah);
  }
  private buildPanen() {
    const b = new Batch();
    // air sampai foreground: tokoh mencebur (kaki di bawah permukaan)
    this.sungaiBase(b, 6.9, 0.34);
    this.papan(b, -3.3, 2.4, 0.84);
    this.tree(b, -8.4, 4.6, 1.4); this.tree(b, 8.8, 4.2, 1.3);
    b.build(this.sets.panen); this.clouds(this.sets.panen);
  }
  private buildMeja() {
    const b = new Batch();
    this.sungaiBase(b);
    this.papan(b, 2.75, 1.95, 0.84);
    this.taliPenanda(b, 0.7);
    const wood = M("ep36wood", "#6e4f36");
    // meja panjang panitia di tepi (timbangan + wadah digambar cast fx)
    box(b, MT("ep36mejaTop", plankTex("ep36mejaTopT", "#b89a6a")), -2.5, 0.74, 2.95, 2.5, 0.88, 3.85);
    for (const px of [-2.25, 2.25]) for (const pz of [3.12, 3.68])
      box(b, wood, px - 0.09, 0, pz - 0.09, px + 0.09, 0.74, pz + 0.09);
    // tenda terpal panitia di belakang meja
    for (const px of [-3.1, 3.1]) box(b, wood, px - 0.08, 0, 1.55, px + 0.08, 3.55, 1.71);
    b.add(quad(V(-3.6, 3.6, 3.9), V(3.6, 3.6, 3.9), V(3.6, 4.0, 1.35), V(-3.6, 4.0, 1.35), 5, 2),
      lam("ep36terpal", () => ({ map: fabricTex("ep36terpalF", "#2e7a8a"), side: THREE.DoubleSide })));
    // tiang belakang + flap samping terpal: tenda bervolume
    for (const px of [-3.1, 3.1]) box(b, wood, px - 0.08, 0, 3.68, px + 0.08, 3.62, 3.84);
    for (const sd of [-1, 1])
      b.add(tri(V(sd * 3.6, 3.6, 3.9), V(sd * 3.6, 4.0, 1.35), V(sd * 3.6, 2.9, 2.7)),
        lam("ep36terpal", () => ({ map: fabricTex("ep36terpalF", "#2e7a8a"), side: THREE.DoubleSide })));
    box(b, wood, -3.6, 3.53, 3.82, 3.6, 3.67, 3.96);
    this.shadowBlob(b, 0.3, 0.06, 3.5, 3.0, 1.15);
    this.tree(b, -7.6, 3.6, 1.35); this.tree(b, 8.2, 3.2, 1.3);
    b.build(this.sets.meja); this.clouds(this.sets.meja);
  }
  private interior(b: Batch, wallCol: string, floorCol: string, winCol: [string, string]) {
    // lantai papan + garis papan membujur ke latar (perspektif lantai)
    b.add(quad(V(-8, -0.04, 12), V(8, -0.04, 12), V(8, -0.04, -0.6), V(-8, -0.04, -0.6), 6, 5),
      MT("ep36floor" + floorCol, plankTex("ep36floorT" + floorCol, floorCol)));
    const seam = M("ep36floorSeam", "#5d4630");
    for (let i = -4; i <= 4; i++) box(b, seam, i * 0.92 - 0.025, -0.02, -0.4, i * 0.92 + 0.025, 0.005, 9.5);
    // dinding belakang + lis vertikal + skirting
    box(b, MT("ep36wall" + wallCol, plankTex("ep36wallT" + wallCol, wallCol)), -4.1, 0, -0.6, 4.1, 5.6, 0.1);
    for (let i = -3; i <= 3; i++)
      box(b, M("ep36frame", "#6a5a44"), i * 1.18 - 0.05, 0, 0.1, i * 1.18 + 0.05, 5.6, 0.17);
    box(b, M("ep36frame", "#4a4238"), -4.1, 0, 0.1, 4.1, 0.28, 0.19);
    // dinding samping kiri+kanan MENUJU kamera (x +-3,95: masuk frame
    // miring, ruangan terbaca bervolume bukan satu dinding datar)
    for (const s of [-1, 1]) {
      box(b, MT("ep36wallSide" + wallCol, plankTex("ep36wallSideT" + wallCol, wallCol)),
        s < 0 ? -4.13 : 3.95, 0, -0.4, s < 0 ? -3.95 : 4.13, 5.6, 9.0);
      // jendela berbingkai menonjol di dinding samping
      box(b, M("ep36frame", "#4a4238"), s * 3.95 - 0.09, 2.05, 1.7, s * 3.95 + 0.09, 4.05, 3.7);
      box(b, MT("ep36winSide" + winCol[0], glassTex("ep36winSideT" + winCol[0], winCol[0], winCol[1])),
        s * 3.93 - 0.07, 2.2, 1.88, s * 3.93 + 0.07, 3.9, 3.52);
      box(b, M("ep36frame", "#4a4238"), s * 3.92 - 0.06, 2.95, 1.82, s * 3.92 + 0.06, 3.08, 3.58);
      box(b, M("ep36frame", "#4a4238"), s * 3.92 - 0.06, 2.12, 2.64, s * 3.92 + 0.06, 3.98, 2.76);
      // wainscot + skirting dinding samping
      box(b, M("ep36wains" + wallCol, "#8a7350"), s * 3.94 - 0.05, 0, -0.4, s * 3.94 + 0.05, 1.05, 9.0);
    }
    // jendela dinding belakang (satu terbaca tiap sisi kamera)
    for (const wx of [-2.95, 2.95]) {
      box(b, M("ep36frame", "#4a4238"), wx - 0.82, 2.0, 0.08, wx + 0.82, 4.1, 0.24);
      box(b, MT("ep36win" + winCol[0], glassTex("ep36winT" + winCol[0], winCol[0], winCol[1])), wx - 0.7, 2.12, 0.16, wx + 0.7, 3.98, 0.26);
      box(b, M("ep36frame", "#4a4238"), wx - 0.05, 2.05, 0.2, wx + 0.05, 4.05, 0.28);
      box(b, M("ep36frame", "#4a4238"), wx - 0.78, 2.98, 0.2, wx + 0.78, 3.08, 0.28);
      // tirai samping jendela
      box(b, lam("ep36tirai", () => ({ map: fabricTex("ep36tiraiF", "#a8574a") })), wx - 0.98, 1.95, 0.18, wx - 0.72, 4.2, 0.3);
      box(b, lam("ep36tirai", () => ({ map: fabricTex("ep36tiraiF", "#a8574a") })), wx + 0.72, 1.95, 0.18, wx + 0.98, 4.2, 0.3);
    }
    // plafon + balok membujur ke latar + balok melintang
    const wood = M("ep36wood", "#6e4f36");
    b.add(quad(V(-4.1, 5.6, 9.0), V(4.1, 5.6, 9.0), V(4.1, 5.6, -0.6), V(-4.1, 5.6, -0.6), 5, 6),
      lam("ep36plafon", () => ({ map: plankTex("ep36plafonT", "#cbb590") })));
    for (const bx of [-2.6, 0, 2.6]) box(b, wood, bx - 0.11, 5.18, -0.4, bx + 0.11, 5.6, 9.0);
    for (const bz of [1.2, 3.6, 6.0]) box(b, wood, -4.0, 5.28, bz - 0.1, 4.0, 5.6, bz + 0.1);
    // lampu gantung dari balok tengah
    box(b, wood, -0.04, 4.35, 2.6, 0.04, 5.2, 2.68);
    const bulb = new THREE.SphereGeometry(0.19, 12, 10);
    b.add(bulb, lam("ep36lampuM", () => ({ color: "#ffd98a", emissive: "#ffbe4a", emissiveIntensity: 1.6 })),
      new THREE.Matrix4().makeTranslation(0, 4.22, 2.64));
    const shade = new THREE.ConeGeometry(0.42, 0.34, 16, 1, true);
    b.add(shade, lam("ep36kapLampu", () => ({ color: "#2e6a52", side: THREE.DoubleSide })),
      new THREE.Matrix4().makeTranslation(0, 4.48, 2.64));
  }
  private buildMadrasah() {
    const b = new Batch();
    this.interior(b, "#d8c9a2", "#a8845a", ["#cfe8f2", "#8ab0c2"]);
    // papan tulis hijau simbol baris + rak buku
    box(b, M("ep36frame", "#4a4238"), -1.95, 2.25, 0.14, 1.95, 3.75, 0.26);
    box(b, M("ep36papantulis", "#2e5244"), -1.8, 2.38, 0.24, 1.8, 3.62, 0.3);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++)
      box(b, M("ep36kapur", "#cfd8c8"), -1.45 + i * 0.62, 3.3 - r * 0.27, 0.3, -1.08 + i * 0.62, 3.36 - r * 0.27, 0.33);
    const wood = M("ep36wood", "#6e4f36");
    box(b, wood, 2.72, 0.9, 0.35, 3.86, 1.05, 0.95);
    const cols = ["#c2453a", "#2e7a5a", "#3a6a9a", "#e8c45a", "#7a4a8a"];
    for (let i = 0; i < 9; i++)
      box(b, M("ep36bukuRak" + cols[i % 5], cols[i % 5]), 2.8 + i * 0.115, 1.05, 0.45, 2.9 + i * 0.115, 1.62 + (i % 3) * 0.09, 0.85);
    // tikar + rehal kecil berderet
    b.add(quad(V(-3.7, 0.02, 5.6), V(3.7, 0.02, 5.6), V(3.7, 0.02, 2.2), V(-3.7, 0.02, 2.2), 6, 2.4),
      lam("ep36tikar", () => ({ map: fabricTex("ep36tikarF", "#c9b078"), side: THREE.DoubleSide })));
    for (const rx of [-2.6, -0.9, 0.9, 2.6]) {
      box(b, wood, rx - 0.34, 0.32, 3.05, rx + 0.34, 0.42, 3.55);
      box(b, wood, rx - 0.3, 0.02, 3.42, rx - 0.18, 0.34, 3.54);
      box(b, wood, rx + 0.18, 0.02, 3.42, rx + 0.3, 0.34, 3.54);
    }
    b.build(this.sets.madrasah);
  }
  private buildDapur() {
    const b = new Batch();
    this.interior(b, "#d0aa72", "#9a7a4e", ["#2c3f63", "#16264e"]);
    const wood = M("ep36wood", "#6e4f36");
    // tungku tanah + kayu bakar kanan
    box(b, M("ep36tungku", "#9a6a52"), 1.7, 0, 1.1, 3.6, 0.82, 2.7);
    box(b, M("ep36tungkuMulut", "#2e2118"), 2.25, 0.12, 2.68, 3.05, 0.62, 2.76);
    const fire = new THREE.ConeGeometry(0.3, 0.55, 10);
    b.add(fire, lam("ep36api", () => ({ color: "#e8843a", emissive: "#d95f1e", emissiveIntensity: 1.2 })),
      new THREE.Matrix4().makeTranslation(2.65, 0.34, 2.82));
    for (let i = 0; i < 6; i++) {
      const log = new THREE.CylinderGeometry(0.09, 0.09, 0.95, 8);
      b.add(log, wood, new THREE.Matrix4().makeRotationZ(Math.PI / 2)
        .setPosition(4.35 + (i % 2) * 0.22, 0.14 + Math.floor(i / 2) * 0.2, 2.2));
    }
    // rak piring + tempayan + keranjang sayur kiri
    box(b, wood, -3.86, 1.7, 0.35, -2.3, 1.85, 0.95);
    for (let i = 0; i < 5; i++) {
      const plate = new THREE.CylinderGeometry(0.24, 0.17, 0.07, 14);
      b.add(plate, M("ep36piring", "#f4f1ea"), new THREE.Matrix4()
        .makeRotationFromEuler(new THREE.Euler(1.25, 0, 0)).setPosition(-3.62 + i * 0.34, 2.08, 0.62));
    }
    const jar = new THREE.CylinderGeometry(0.4, 0.3, 0.85, 14);
    b.add(jar, M("ep36tempayan", "#8a5a44"), new THREE.Matrix4().makeTranslation(-3.25, 0.43, 2.0));
    const bas = new THREE.CylinderGeometry(0.55, 0.42, 0.5, 14);
    b.add(bas, lam("ep36basket", () => ({ map: fabricTex("ep36basketF", "#b89a5e") })),
      new THREE.Matrix4().makeTranslation(-2.55, 0.25, 2.9));
    for (let i = 0; i < 5; i++) {
      const veg = new THREE.SphereGeometry(0.17, 9, 7);
      b.add(veg, M("ep36sayur", i % 2 ? "#5a9a52" : "#7ac74f"),
        new THREE.Matrix4().makeTranslation(-2.8 + (i % 3) * 0.26, 0.56 + Math.floor(i / 3) * 0.16, 2.9));
    }
    // meja dapur tengah-kiri
    box(b, MT("ep36mejaTop", plankTex("ep36mejaTopT", "#b89a6a")), -2.3, 0.72, 2.6, 0.6, 0.86, 3.7);
    for (const px of [-2.05, 0.35]) box(b, wood, px - 0.09, 0, 3.1, px + 0.09, 0.72, 3.3);
    b.build(this.sets.dapur);
  }
  private buildMakan() {
    const b = new Batch();
    this.interior(b, "#dcbc8e", "#9a7a4e", ["#2c3f63", "#16264e"]);
    // tikar besar + meja rendah (hidangan digambar cast fx)
    b.add(quad(V(-3.7, 0.02, 6.0), V(3.7, 0.02, 6.0), V(3.7, 0.02, 2.0), V(-3.7, 0.02, 2.0), 6, 2.6),
      lam("ep36tikar", () => ({ map: fabricTex("ep36tikarF", "#c9b078"), side: THREE.DoubleSide })));
    const wood = M("ep36wood", "#6e4f36");
    box(b, MT("ep36mejaTop", plankTex("ep36mejaTopT", "#b89a6a")), -1.35, 0.16, 4.15, 1.35, 0.26, 4.95);
    for (const px of [-1.2, 1.2]) box(b, wood, px - 0.09, 0, 4.5, px + 0.09, 0.16, 4.7);
    // lemari + foto keluarga simbol di dinding
    box(b, wood, 2.85, 0, 0.3, 3.86, 2.9, 1.0);
    box(b, M("ep36frame", "#4a4238"), -3.86, 2.7, 0.14, -2.75, 4.0, 0.24);
    box(b, MT("ep36glass", glassTex("ep36glassT", "#ffe9b8", "#8ab0c2")), -3.72, 2.85, 0.22, -2.9, 3.85, 0.26);
    b.build(this.sets.makan);
  }
  /** L28 "memperbaiki masjid dan madrasah": DUA bangunan utuh dalam
   *  satu frame — masjid dusun kiri (atap tumpang + kubah + menara
   *  toa), madrasah kanan — perancah bambu di depan keduanya.
   *  Fase cat di cast.ts: masjid dulu, lalu madrasah. */
  private buildMadrasahLuar() {
    const b = new Batch();
    this.groundKampung(b, true);
    const bamboo = M("ep36bamboo", "#c9b86a");
    const z = -4.9;
    const scaffold = (cx: number) => {
      for (const px of [-1.95, -0.65, 0.65, 1.95])
        box(b, bamboo, cx + px - 0.06, 0, z + 2.05, cx + px + 0.06, 3.05, z + 2.17);
      for (const py of [1.55, 2.9]) box(b, bamboo, cx - 2.1, py, z + 2.06, cx + 2.1, py + 0.12, z + 2.16);
      box(b, MT("ep36lantaiC", plankTex("ep36lantaiCT", "#a8845a")), cx - 2.1, 1.67, z + 1.78, cx + 2.1, 1.78, z + 2.32);
    };
    // --- masjid kiri ---
    const mx = -2.15;
    box(b, MT("ep36masjidWall", plasterTex("ep36masjidP", "#e8e2cc")), mx - 2.15, 0, z - 1.6, mx + 2.15, 2.7, z + 1.6);
    box(b, M("ep36masjidTrim", "#2e7a5a"), mx - 2.28, 2.58, z - 1.72, mx + 2.28, 2.84, z + 1.72);
    box(b, M("ep36door", "#4e3428"), mx - 0.5, 0, z + 1.58, mx + 0.5, 2.05, z + 1.7);
    const arch = new THREE.CylinderGeometry(0.5, 0.5, 0.12, 18, 1, false, 0, Math.PI);
    b.add(arch, M("ep36door", "#4e3428"), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(mx, 2.05, z + 1.64));
    for (const wx of [-1.45, 1.45]) {
      box(b, M("ep36masjidTrim", "#2e7a5a"), mx + wx - 0.44, 0.95, z + 1.58, mx + wx + 0.44, 2.2, z + 1.7);
      box(b, MT("ep36glass", glassTex("ep36glassT", "#ffe9b8", "#8ab0c2")), mx + wx - 0.35, 1.05, z + 1.64, mx + wx + 0.35, 2.1, z + 1.72);
    }
    this.atapLimas(b, mx, 2.84, z, 5.3, 4.1, 1.15, "#2e6a52");
    this.atapLimas(b, mx, 3.82, z, 3.7, 3.0, 0.95, "#35785c");
    const dome = new THREE.SphereGeometry(0.52, 16, 12);
    b.add(dome, M("ep36gold", "#e8c45a"), new THREE.Matrix4().compose(V(mx, 4.88, z), new THREE.Quaternion(), V(1, 0.82, 1)));
    const cres = new THREE.TorusGeometry(0.26, 0.06, 8, 20, Math.PI * 1.45);
    b.add(cres, M("ep36gold", "#e8c45a"), new THREE.Matrix4().makeRotationZ(Math.PI * 0.78).setPosition(mx, 5.62, z));
    // menara toa di sudut kiri masjid, tetap di dalam rentang bangunan
    const tx = mx - 1.72, tz = z - 0.55;
    box(b, MT("ep36masjidWall", plasterTex("ep36masjidP", "#e8e2cc")), tx - 0.42, 0, tz - 0.42, tx + 0.42, 5.1, tz + 0.42);
    box(b, M("ep36masjidTrim", "#2e7a5a"), tx - 0.58, 5.1, tz - 0.58, tx + 0.58, 5.34, tz + 0.58);
    this.atapLimas(b, tx, 5.34, tz, 1.55, 1.55, 0.85, "#2e6a52");
    for (const sgn of [-1, 1]) {
      const cone = new THREE.ConeGeometry(0.26, 0.5, 14);
      b.add(cone, M("ep36toa", "#d8d4c8"), new THREE.Matrix4()
        .makeRotationFromEuler(new THREE.Euler(Math.PI / 2.25, 0, sgn * 0.5))
        .setPosition(tx + sgn * 0.55, 4.82, tz + 0.42));
    }
    scaffold(mx);
    // --- madrasah kanan ---
    const dx = 2.15;
    box(b, MT("ep36madrasahWall", plasterTex("ep36madrasahP", "#e2d4ae")), dx - 2.15, 0, z - 1.6, dx + 2.15, 2.6, z + 1.6);
    box(b, M("ep36masjidTrim", "#2e7a5a"), dx - 2.28, 2.48, z - 1.72, dx + 2.28, 2.74, z + 1.72);
    box(b, M("ep36door", "#4e3428"), dx - 0.48, 0, z + 1.58, dx + 0.48, 2.05, z + 1.7);
    for (const wx of [-1.45, 1.45]) {
      box(b, M("ep36frame", "#4a4238"), dx + wx - 0.5, 1.0, z + 1.58, dx + wx + 0.5, 2.25, z + 1.7);
      box(b, MT("ep36glass", glassTex("ep36glassT", "#ffe9b8", "#8ab0c2")), dx + wx - 0.4, 1.1, z + 1.64, dx + wx + 0.4, 2.15, z + 1.72);
    }
    this.atapLimas(b, dx, 2.74, z, 5.3, 4.2, 1.55, "#7a4a3a");
    scaffold(dx);
    // tumpukan papan + kaleng cat di halaman tengah
    for (let i = 0; i < 5; i++)
      box(b, MT("ep36papanBaru", plankTex("ep36papanBaruT", "#c9a86a")), 0.85, 0.1 + i * 0.15, 0.75, 2.45, 0.23 + i * 0.15, 1.25);
    for (const [cx, col] of [[-1.5, "#2e7a5a"], [-0.95, "#f2ead8"], [0.55, "#2e7a5a"]] as const) {
      const can = new THREE.CylinderGeometry(0.26, 0.26, 0.5, 14);
      b.add(can, M("ep36cat" + col, col), new THREE.Matrix4().makeTranslation(cx, 0.25, 2.15));
    }
    this.shadowBlob(b, mx + 0.4, 0.025, z + 0.7, 2.9, 2.2);
    this.shadowBlob(b, dx + 0.4, 0.025, z + 0.7, 2.9, 2.2);
    this.tree(b, -7.6, 0.4, 1.32); this.tree(b, 7.5, -0.2, 1.28);
    b.build(this.sets.madrasahLuar); this.clouds(this.sets.madrasahLuar);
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
    this.sky.visible = s.set !== "bawahair";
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
