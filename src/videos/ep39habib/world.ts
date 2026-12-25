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
const sandTex = () => rep(ctex("ep36sand", 512, 512, (g, r) => {
  g.fillStyle = "#c9b088"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) { const v = 150 + r() * 80 | 0; g.fillStyle = `rgba(${v},${v - 22},${v - 62},${0.16 + r() * 0.2})`; g.fillRect(r() * 512, r() * 512, 4, 3); }
  for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(120,104,80,${0.3 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 3 + r() * 6, 2 + r() * 4, r() * 3, 0, 7); g.fill(); }
}), 6, 2);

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
    for (const n of ["gang","malioboro","makam","emperan","shalat","rumah","masjid","ruang","kali","panti","ruangPanti"]) {
      this.sets[n] = new THREE.Group(); R.add(this.sets[n]);
    }
    this.buildGang(); this.buildMalioboro(); this.buildMakam(); this.buildEmperan();
    this.buildShalat(); this.buildRuangPanti(); this.buildRuang();
    this.buildRumah(); this.buildMasjid(); this.buildKali(); this.buildPanti();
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

  // ===== Ep.38 sets =====
  private rumahTembok(b: Batch, x: number, z: number, s: number, wall = "#e6d7b8", roof = "#8a4a3a") {
    const wood = M("ep38wood", "#6e4f36");
    box(b, MT("ep38wall" + wall, plasterTex("ep38wallP" + wall, wall)), x - 2.3 * s, 0, z - 1.6 * s, x + 2.3 * s, 2.9 * s, z + 1.6 * s);
    box(b, M("ep38door", "#4e3428"), x - 0.45 * s, 0, z + 1.58 * s, x + 0.45 * s, 2.15 * s, z + 1.72 * s);
    for (const wx of [-1.55, 1.55]) {
      box(b, wood, x + (wx - 0.55) * s, 1.15 * s, z + 1.58 * s, x + (wx + 0.55) * s, 2.3 * s, z + 1.72 * s);
      box(b, MT("ep38glass", glassTex("ep38glassT", "#ffe9b8", "#8ab0c2")), x + (wx - 0.44) * s, 1.26 * s, z + 1.66 * s, x + (wx + 0.44) * s, 2.19 * s, z + 1.76 * s);
    }
    for (const sd of [-1, 1]) {
      box(b, wood, x + sd * 2.3 * s - 0.07, 1.15 * s, z - 0.55 * s, x + sd * 2.3 * s + 0.07, 2.3 * s, z + 0.55 * s);
      box(b, MT("ep38glass", glassTex("ep38glassT", "#ffe9b8", "#8ab0c2")), x + sd * 2.34 * s - 0.05, 1.26 * s, z - 0.44 * s, x + sd * 2.34 * s + 0.05, 2.19 * s, z + 0.44 * s);
    }
    // teras: tiang + atap miring kecil
    for (const px of [-2.0, 2.0]) box(b, wood, x + px * s - 0.08, 0, z + 2.55 * s, x + px * s + 0.08, 2.45 * s, z + 2.71 * s);
    b.add(quad(V(x - 2.5 * s, 2.62 * s, z + 2.95 * s), V(x + 2.5 * s, 2.62 * s, z + 2.95 * s), V(x + 2.5 * s, 3.05 * s, z + 1.5 * s), V(x - 2.5 * s, 3.05 * s, z + 1.5 * s), 4, 1.2),
      lam("ep38teras" + roof, () => ({ map: fabricTex("ep38terasF" + roof, roof), side: THREE.DoubleSide })));
    this.atapLimas(b, x, 2.9 * s, z, 5.6 * s, 4.3 * s, 1.55 * s, roof);
    this.shadowBlob(b, x + 0.4 * s, 0.03, z + 0.6 * s, 3.0 * s, 2.3 * s);
  }
  private motorParkir(b: Batch, x: number, z: number, col: string, yaw = 0) {
    const body = M("ep38motor" + col, col); const dark = M("ep38tire", "#26262e");
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    const P = (dx: number, dz: number): [number, number] => [x + dx * c - dz * sn, z + dx * sn + dz * c];
    for (const dx of [-0.62, 0.62]) {
      const [wx, wz] = P(dx, 0);
      const wheel = new THREE.CylinderGeometry(0.3, 0.3, 0.12, 16);
      b.add(wheel, dark, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 2, 0, -yaw)).setPosition(wx, 0.3, wz));
      const hub = new THREE.CylinderGeometry(0.13, 0.13, 0.14, 12);
      b.add(hub, M("ep38hub", "#b8bcc2"), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 2, 0, -yaw)).setPosition(wx, 0.3, wz));
    }
    const [bx, bz] = P(0, 0);
    const bg = new THREE.BoxGeometry(1.25, 0.34, 0.34);
    b.add(bg, body, new THREE.Matrix4().makeRotationY(-yaw).setPosition(bx, 0.58, bz));
    const [sx, sz] = P(-0.18, 0);
    const seat = new THREE.BoxGeometry(0.78, 0.14, 0.3);
    b.add(seat, dark, new THREE.Matrix4().makeRotationY(-yaw).setPosition(sx, 0.82, sz));
    const [hx, hz] = P(0.58, 0);
    this.limb(b, M("ep38chrome", "#9aa0a8"), hx, 0.55, hz, hx + 0.12 * c, 1.08, hz + 0.12 * sn, 0.04);
    const [lx, lz] = P(0.72, 0);
    const lamp = new THREE.SphereGeometry(0.11, 10, 8);
    b.add(lamp, M("ep38lampM", "#ffe9b8"), new THREE.Matrix4().makeTranslation(lx, 0.92, lz));
    this.shadowBlob(b, x + 0.15, 0.025, z + 0.15, 0.95, 0.42);
  }
  private mobil(b: Batch, x: number, z: number, col = "#3a6a9a") {
    const body = M("ep38car" + col, col); const dark = M("ep38tire", "#26262e");
    box(b, body, x - 1.85, 0.42, z - 0.78, x + 1.85, 1.02, z + 0.78);
    box(b, body, x - 1.05, 1.02, z - 0.7, x + 0.85, 1.62, z + 0.7);
    box(b, MT("ep38glass", glassTex("ep38glassT", "#cfe8f2", "#5d7d94")), x - 0.95, 1.12, z + 0.68, x + 0.75, 1.52, z + 0.74);
    box(b, MT("ep38glass", glassTex("ep38glassT", "#cfe8f2", "#5d7d94")), x - 0.95, 1.12, z - 0.74, x + 0.75, 1.52, z - 0.68);
    box(b, MT("ep38glass", glassTex("ep38glassT", "#cfe8f2", "#5d7d94")), x + 0.83, 1.12, z - 0.6, x + 0.89, 1.52, z + 0.6);
    for (const [wx, wz] of [[-1.25, 0.78], [1.25, 0.78], [-1.25, -0.78], [1.25, -0.78]] as const) {
      const wheel = new THREE.CylinderGeometry(0.37, 0.37, 0.2, 18);
      b.add(wheel, dark, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x + wx, 0.37, z + wz));
      const hub = new THREE.CylinderGeometry(0.17, 0.17, 0.22, 12);
      b.add(hub, M("ep38hub", "#b8bcc2"), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x + wx, 0.37, z + wz));
    }
    box(b, M("ep38lampM", "#ffe9b8"), x + 1.83, 0.68, z + 0.42, x + 1.9, 0.88, z + 0.68);
    box(b, M("ep38lampM", "#ffe9b8"), x + 1.83, 0.68, z - 0.68, x + 1.9, 0.88, z - 0.42);
    this.shadowBlob(b, x + 0.2, 0.03, z + 0.2, 2.2, 1.05);
  }
  private gedungBesar(b: Batch, x: number, z: number, lantai: number, wall = "#efe3c2", trim = "#2e7a5a") {
    const H = lantai * 1.85;
    box(b, MT("ep38gedung" + wall, plasterTex("ep38gedungP" + wall, wall)), x - 3.6, 0, z - 2.0, x + 3.6, H, z + 2.0);
    const cols = ["#e2453c", "#f2c94c", "#3a6a9a", "#3fae6a", "#e8843a"];
    for (let f = 0; f < lantai; f++) {
      box(b, M("ep38trim" + trim, trim), x - 3.72, f * 1.85 + 1.68, z - 2.12, x + 3.72, f * 1.85 + 1.85, z + 2.12);
      for (let i = 0; i < 5; i++) {
        const wx = x - 2.75 + i * 1.38;
        if (f === 0 && i === 2) continue;
        box(b, M("ep38winF" + cols[(i + f) % 5], cols[(i + f) % 5]), wx - 0.42, f * 1.85 + 0.55, z + 1.98, wx + 0.42, f * 1.85 + 1.5, z + 2.1);
        box(b, MT("ep38glass", glassTex("ep38glassT", "#cfe8f2", "#7d9ab0")), wx - 0.33, f * 1.85 + 0.64, z + 2.06, wx + 0.33, f * 1.85 + 1.41, z + 2.14);
      }
      for (const sd of [-1, 1]) for (const wz of [-1.1, 0.7]) {
        box(b, M("ep38winF" + cols[(f + 2) % 5], cols[(f + 2) % 5]), x + sd * 3.6 - 0.07, f * 1.85 + 0.55, z + wz - 0.42, x + sd * 3.6 + 0.07, f * 1.85 + 1.5, z + wz + 0.42);
        box(b, MT("ep38glass", glassTex("ep38glassT", "#cfe8f2", "#7d9ab0")), x + sd * 3.64 - 0.05, f * 1.85 + 0.64, z + wz - 0.33, x + sd * 3.64 + 0.05, f * 1.85 + 1.41, z + wz + 0.33);
      }
    }
    box(b, M("ep38door", "#4e3428"), x - 0.62, 0, z + 1.98, x + 0.62, 1.68, z + 2.12);
    box(b, M("ep38doorLeaf", "#7a5638"), x - 0.52, 0.06, z + 2.1, x + 0.52, 1.6, z + 2.18);
    box(b, M("ep38doorLeaf", "#6b4a30"), x - 0.05, 0.06, z + 2.16, x + 0.05, 1.6, z + 2.2);
    const knob = new THREE.SphereGeometry(0.07, 10, 8);
    b.add(knob, M("ep38gold", "#e8c45a"), new THREE.Matrix4().makeTranslation(x + 0.38, 0.85, z + 2.24));
    this.atapLimas(b, x, H, z, 8.6, 5.6, 1.5, "#7a4a3a");
    this.shadowBlob(b, x + 0.5, 0.03, z + 0.7, 4.4, 2.9);
  }
  private buildGang() {
    const b = new Batch();
    this.groundKampung(b, true);
    // gang sempit diagonal: rumah padat dua sisi receding (3 lapis z)
    b.add(quad(V(-1.5, 0.02, 11), V(1.5, 0.02, 11), V(1.1, 0.02, -15), V(-1.1, 0.02, -15), 2, 9), MT("ep38gangTanah", sandTex()));
    this.rumahTembok(b, -4.4, 0.6, 0.92, "#e6d7b8", "#8a4a3a");
    this.rumahTembok(b, 4.6, -1.2, 0.88, "#cfe0d2", "#5d6a72");
    this.rumahTembok(b, -5.2, -6.2, 0.85, "#e8cdb0", "#6b543a");
    this.rumahTembok(b, 5.4, -7.6, 0.82, "#d8d0e4", "#7a4a3a");
    this.rumahTembok(b, -6.2, -12.5, 0.9, "#e6d7b8", "#5d6a72");
    // jemuran + pot + pagar foreground sudut
    const wood = M("ep38wood", "#6e4f36");
    for (const px of [-3.4, 3.4]) box(b, wood, px - 0.06, 0, 0.9, px + 0.06, 2.9, 1.02);
    this.limb(b, wood, -3.4, 2.82, 0.96, 3.4, 2.82, 0.96, 0.025);
    const jemurCols = ["#c2453a", "#3a6a9a", "#f2c94c", "#3fae6a"];
    jemurCols.forEach((col, i) => box(b, lam("ep38jemur" + col, () => ({ map: fabricTex("ep38jemurF" + col, col) })), -2.6 + i * 1.25, 2.25, 0.9, -1.95 + i * 1.25, 2.8, 1.0));
    for (const [px, pz] of [[-2.5, 5.2], [2.6, 5.4], [-2.7, 1.2]] as const) {
      const pot = new THREE.CylinderGeometry(0.3, 0.22, 0.5, 12);
      b.add(pot, M("ep38pot", "#a85a44"), new THREE.Matrix4().makeTranslation(px, 0.25, pz));
      this.bush(b, px, 0.42, pz, 0.62);
    }
    this.tree(b, -7.6, 3.6, 1.25); this.tree(b, 8.0, 2.8, 1.2);
    b.build(this.sets.gang); this.clouds(this.sets.gang);
  }
  private buildMalioboro() {
    const b = new Batch();
    this.groundKampung(b, true);
    // Jalan Malioboro: aspal + trotoar lebar, deretan toko, lapak PKL, lampu hias khas
    b.add(quad(V(-14, 0.015, 8), V(14, 0.015, 8), V(14, 0.015, -7), V(-14, 0.015, -7), 8, 4),
      lam("ep39aspal", () => ({ map: sandTex(), color: "#6d7278" })));
    b.add(quad(V(-14, 0.04, 3.4), V(14, 0.04, 3.4), V(14, 0.04, -0.8), V(-14, 0.04, -0.8), 10, 2),
      lam("ep39trotoar", () => ({ map: sandTex(), color: "#b8a888" })));
    for (let i = 0; i < 12; i++)
      b.add(quad(V(-8.8 + i * 1.6, 0.045, 3.35), V(-8.72 + i * 1.6, 0.045, 3.35), V(-8.72 + i * 1.6, 0.045, -0.75), V(-8.8 + i * 1.6, 0.045, -0.75), 1, 1), M("ep39paving", "#9a8a6e"));
    this.gedungBesar(b, -0.8, -6.4, 3, "#e8dcc0", "#8a4a3a");
    this.rumahTembok(b, -8.6, -5.4, 0.95, "#d8c8a8", "#5d6a72");
    this.rumahTembok(b, 8.8, -5.8, 0.92, "#cfe0d2", "#7a4a3a");
    // lapak PKL tenda dua sisi trotoar (barang dagangan warna-warni, tanpa tulisan)
    const wood = M("ep39wood", "#6e4f36");
    const lapakCols = ["#c2453a", "#2e7a8a", "#e8c45a", "#3fae6a"];
    [-5.6, -3.4, 3.6, 5.8].forEach((lx, i) => {
      box(b, wood, lx - 0.85, 0.45, 0.2, lx + 0.85, 0.95, 1.5);
      for (const px of [-0.8, 0.8]) box(b, wood, lx + px - 0.05, 0, 0.3, lx + px + 0.05, 2.15, 0.4);
      b.add(quad(V(lx - 1.05, 2.35, 1.75), V(lx + 1.05, 2.35, 1.75), V(lx + 1.05, 2.7, 0.05), V(lx - 1.05, 2.7, 0.05), 3, 1),
        lam("ep39tenda" + i, () => ({ map: fabricTex("ep39tendaF" + i, lapakCols[i]), side: THREE.DoubleSide })));
      for (let gI = 0; gI < 6; gI++)
        box(b, M("ep39dagang" + lapakCols[(i + gI) % 4], lapakCols[(i + gI) % 4]), lx - 0.7 + gI * 0.24, 0.95, 0.55, lx - 0.52 + gI * 0.24, 1.22 + (gI % 3) * 0.08, 1.25);
    });
    // lampu jalan hias Malioboro: tiang hijau + lengkung + bola lampu
    for (const lx of [-4.6, 4.8]) {
      box(b, M("ep39tiangLampu", "#2e5244"), lx - 0.07, 0, 2.9, lx + 0.07, 3.6, 3.04);
      this.limb(b, M("ep39tiangLampu", "#2e5244"), lx, 3.6, 2.97, lx + (lx < 0 ? 0.85 : -0.85), 4.05, 2.97, 0.055);
      const bola = new THREE.SphereGeometry(0.3, 14, 10);
      b.add(bola, lam("ep39bolaLampu", () => ({ color: "#ffe9b8", emissive: "#ffdf9e", emissiveIntensity: 0.55 })),
        new THREE.Matrix4().makeTranslation(lx + (lx < 0 ? 0.92 : -0.92), 3.92, 2.97));
    }
    this.tree(b, -7.8, 3.4, 1.35); this.tree(b, 8.4, 2.6, 1.3); this.tree(b, -9.5, -2.5, 1.45);
    for (const [fx, fz] of [[-4.9, 6.0], [5.1, 6.1]] as const) this.bush(b, fx, 0, fz, 1.0);
    b.build(this.sets.malioboro); this.clouds(this.sets.malioboro);
  }
  private buildMakam() {
    const b = new Batch();
    this.groundKampung(b);
    // pemakaman sosial: rumput, setapak tanah menyempit, barisan nisan polos
    // + gundukan tanah berlapis z, pohon kamboja, pagar bambu belakang
    const rumput = lam("ep39rumputMakam", () => ({ map: leafTex(), color: "#7aa85e" }));
    const rumput2 = lam("ep39rumputMakam2", () => ({ map: leafTex(), color: "#8fbf72" }));
    for (const sd of [-1, 1]) for (let r = 0; r < 4; r++) {
      const z0 = 6.5 - r * 3.4;
      b.add(quad(V(Math.min(sd * 1.15, sd * 11), 0.02 + r * 0.04, z0), V(Math.max(sd * 1.15, sd * 11), 0.02 + r * 0.04, z0),
        V(Math.max(sd * 1.15, sd * 11), 0.02 + r * 0.04, z0 - 3.1), V(Math.min(sd * 1.15, sd * 11), 0.02 + r * 0.04, z0 - 3.1), 5, 2), r % 2 ? rumput : rumput2);
    }
    b.add(quad(V(-1.15, 0.03, 11), V(1.15, 0.03, 11), V(0.85, 0.03, -14), V(-0.85, 0.03, -14), 2, 9), MT("ep39setapak", sandTex()));
    const nisanM = M("ep39nisan", "#cfc8b8"), nisanM2 = M("ep39nisan2", "#b8b0a0"), tanahM = MT("ep39gundukan", sandTex());
    for (const sd of [-1, 1]) for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) {
      const nx = sd * (2.1 + i * 1.85 + (r % 2) * 0.5), nz = 4.6 - r * 3.3 - (i % 2) * 0.7, sc = 1 - r * 0.1;
      const gun = new THREE.SphereGeometry(0.85 * sc, 12, 8);
      b.add(gun, tanahM, new THREE.Matrix4().compose(V(nx, -0.28 * sc, nz + 0.55), new THREE.Quaternion(), V(0.62, 0.5, 1.15)));
      box(b, (i + r) % 2 ? nisanM : nisanM2, nx - 0.21 * sc, 0, nz - 0.55, nx + 0.21 * sc, 0.78 * sc, nz - 0.4);
      box(b, (i + r) % 2 ? nisanM2 : nisanM, nx - 0.16 * sc, 0, nz + 1.35, nx + 0.16 * sc, 0.52 * sc, nz + 1.48);
      this.shadowBlob(b, nx + 0.25, 0.035, nz + 0.5, 0.85 * sc, 1.3 * sc);
    }
    // pohon kamboja: batang bercabang pendek + tajuk jarang
    for (const [tx, tz, ts] of [[-5.6, -2.2, 1.0], [6.0, -3.4, 1.1], [-7.4, -8.5, 1.25], [7.8, -9.5, 1.2]] as const) {
      this.limb(b, M("ep39batangKamboja", "#8a7a62"), tx, 0, tz, tx + 0.35 * ts, 1.7 * ts, tz, 0.17 * ts);
      this.limb(b, M("ep39batangKamboja", "#8a7a62"), tx + 0.3 * ts, 1.5 * ts, tz, tx - 0.8 * ts, 2.5 * ts, tz + 0.3, 0.11 * ts);
      this.limb(b, M("ep39batangKamboja", "#8a7a62"), tx + 0.35 * ts, 1.65 * ts, tz, tx + 1.25 * ts, 2.7 * ts, tz - 0.2, 0.11 * ts);
      this.bush(b, tx - 0.7 * ts, 2.45 * ts, tz + 0.3, 0.95 * ts);
      this.bush(b, tx + 1.15 * ts, 2.65 * ts, tz - 0.2, 1.0 * ts);
      this.bush(b, tx + 0.25 * ts, 2.95 * ts, tz, 0.85 * ts);
    }
    this.fenceRun(b, -9.5, -11.5, 9.5, -12.5, 0, 1.0);
    this.tree(b, -10.5, -6.5, 1.5); this.tree(b, 10.8, -7.5, 1.45);
    for (const [fx, fz] of [[-3.4, 6.2], [3.6, 6.3]] as const) this.bush(b, fx, 0, fz, 0.9);
    b.build(this.sets.makam); this.clouds(this.sets.makam);
  }
  private buildEmperan() {
    const b = new Batch();
    this.groundKampung(b, true);
    // emperan toko malam: trotoar, rolling door tertutup, kanopi toko, karton tidur
    b.add(quad(V(-14, 0.015, 8), V(14, 0.015, 8), V(14, 0.015, -7), V(-14, 0.015, -7), 8, 4),
      lam("ep39trotoarMalam", () => ({ map: sandTex(), color: "#8a8272" })));
    b.add(quad(V(-14, 0.03, 7.5), V(14, 0.03, 7.5), V(14, 0.03, 4.6), V(-14, 0.03, 4.6), 8, 2),
      lam("ep39aspalMalam", () => ({ map: sandTex(), color: "#565b62" })));
    const wood = M("ep39wood", "#6e4f36");
    // deretan toko: dinding + rolling door bergaris + kanopi miring
    for (let i = 0; i < 3; i++) {
      const tx = -5.6 + i * 5.6, tz = -3.4;
      box(b, MT("ep39tokoW" + i, plasterTex("ep39tokoP" + i, ["#e0cfa8", "#cfe0d2", "#e8cdb0"][i])), tx - 2.6, 0, tz - 1.6, tx + 2.6, 3.6, tz + 1.6);
      box(b, M("ep39rolling", "#9aa2ac"), tx - 1.7, 0, tz + 1.58, tx + 1.7, 2.7, tz + 1.72);
      for (let r = 0; r < 9; r++) box(b, M("ep39rollingGaris", "#7d858e"), tx - 1.7, 0.25 + r * 0.28, tz + 1.7, tx + 1.7, 0.33 + r * 0.28, tz + 1.76);
      b.add(quad(V(tx - 2.9, 3.15, tz + 2.9), V(tx + 2.9, 3.15, tz + 2.9), V(tx + 2.9, 3.75, tz + 1.4), V(tx - 2.9, 3.75, tz + 1.4), 4, 1),
        lam("ep39kanopiToko" + i, () => ({ map: fabricTex("ep39kanopiTokoF" + i, ["#2e7a8a", "#c2453a", "#3a6a9a"][i]), side: THREE.DoubleSide })));
      for (const px of [-2.7, 2.7]) box(b, wood, tx + px - 0.07, 0, tz + 2.75, tx + px + 0.07, 3.15, tz + 2.89);
      this.atapLimas(b, tx, 3.6, tz, 6.2, 4.2, 1.1, "#7a4a3a");
    }
    // karton alas tidur + karung di emperan (tanpa tubuh jenazah)
    box(b, MT("ep39karton", plankTex("ep39kartonT", "#b89a6a")), -1.9, 0.03, 0.6, 0.4, 0.14, 2.2);
    box(b, MT("ep39karton", plankTex("ep39kartonT", "#a8845a")), 2.6, 0.03, 1.4, 4.4, 0.13, 2.7);
    const karung = new THREE.SphereGeometry(0.55, 12, 9);
    b.add(karung, lam("ep39karung", () => ({ map: fabricTex("ep39karungF", "#8a9a6a") })),
      new THREE.Matrix4().compose(V(-2.9, 0.42, 1.6), new THREE.Quaternion(), V(1, 0.85, 0.9)));
    // lampu jalan menyala
    box(b, M("ep39tiangLampu", "#2e5244"), 4.75, 0, 3.9, 4.89, 3.7, 4.04);
    const bola = new THREE.SphereGeometry(0.3, 14, 10);
    b.add(bola, lam("ep39bolaLampu", () => ({ color: "#ffe9b8", emissive: "#ffdf9e", emissiveIntensity: 0.8 })),
      new THREE.Matrix4().makeTranslation(4.82, 3.95, 3.97));
    this.tree(b, -8.6, 2.8, 1.3); this.tree(b, 8.8, 3.2, 1.25);
    b.build(this.sets.emperan); this.clouds(this.sets.emperan);
  }
  private kelasIsi(b: Batch, warna: boolean) {
    // papan tulis + rak buku + meja-kursi anak berderet beda z
    box(b, M("ep38frame", "#4a4238"), -1.95, 2.25, 0.14, 1.95, 3.75, 0.26);
    box(b, M("ep38papan", "#2e5244"), -1.8, 2.38, 0.24, 1.8, 3.62, 0.3);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++)
      box(b, M("ep38kapur", "#cfd8c8"), -1.45 + i * 0.62, 3.3 - r * 0.27, 0.3, -1.08 + i * 0.62, 3.36 - r * 0.27, 0.33);
    const wood = M("ep38wood", "#6e4f36");
    const cols = ["#c2453a", "#2e7a5a", "#3a6a9a", "#e8c45a", "#7a4a8a"];
    if (warna) {
      for (let i = 0; i < 6; i++) {
        const px = i < 3 ? -2.75 + (i % 3) * 0.62 : 1.35 + (i % 3) * 0.62;
        box(b, M("ep38panel" + cols[i % 5], cols[i % 5]), px, 1.15, 0.16, px + 0.52, 2.05, 0.24);
        box(b, M("ep38panel" + cols[(i + 2) % 5], cols[(i + 2) % 5]), px, 2.2, 0.16, px + 0.52, 3.1, 0.24);
      }
      // rak hidroponik pipa putih + tanaman hijau dekat jendela kanan
      for (let lvl = 0; lvl < 3; lvl++) {
        const pipe = new THREE.CylinderGeometry(0.09, 0.09, 1.7, 10);
        b.add(pipe, M("ep38pipa", "#f0f0ea"), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(1.95, 0.75 + lvl * 0.52, 2.2));
        for (let i = 0; i < 5; i++) this.tuft(b, 1.35 + i * 0.3, 0.82 + lvl * 0.52, 2.2, 0.55);
      }
      for (const px of [1.2, 2.7]) box(b, wood, px - 0.05, 0, 2.12, px + 0.05, 1.95, 2.28);
    }
    // rak buku kiri
    box(b, wood, -3.86, 0.85, 0.35, -2.75, 1.0, 0.95);
    box(b, wood, -3.86, 1.75, 0.35, -2.75, 1.9, 0.95);
    for (let i = 0; i < 9; i++)
      box(b, M("ep38buku" + cols[i % 5], cols[i % 5]), -3.78 + i * 0.115, 1.0, 0.45, -3.68 + i * 0.115, 1.55 + (i % 3) * 0.09, 0.85);
    for (let i = 0; i < 7; i++)
      box(b, M("ep38buku" + cols[(i + 2) % 5], cols[(i + 2) % 5]), -3.7 + i * 0.13, 1.9, 0.45, -3.59 + i * 0.13, 2.42, 0.85);
    // tikar + meja rendah anak
    b.add(quad(V(-3.7, 0.02, 6.0), V(3.7, 0.02, 6.0), V(3.7, 0.02, 2.1), V(-3.7, 0.02, 2.1), 6, 2.6),
      lam("ep38tikar", () => ({ map: fabricTex("ep38tikarF", "#c9b078"), side: THREE.DoubleSide })));
    for (const [mx, mz] of [[-1.9, 2.9], [0, 3.05], [1.9, 2.9], [-1.0, 1.95], [1.05, 1.9]] as const) {
      box(b, MT("ep38mejaT", plankTex("ep38mejaTT", "#b89a6a")), mx - 0.55, 0.42, mz - 0.34, mx + 0.55, 0.54, mz + 0.34);
      for (const px of [-0.45, 0.45]) box(b, wood, mx + px - 0.06, 0, mz - 0.06, mx + px + 0.06, 0.42, mz + 0.06);
    }
  }
  private buildShalat() {
    const b = new Batch();
    this.interior(b, "#e6dcc0", "#9a7a4e", ["#ffe9b8", "#8ab0c2"]);
    // ruang pemulasaran/shalat: tikar panjang, meja keranda kosong di belakang,
    // kaligrafi simbol (tanpa tulisan), rak kain kafan terlipat, ember+gayung
    const wood = M("ep39wood", "#6e4f36");
    b.add(quad(V(-3.7, 0.02, 6.2), V(3.7, 0.02, 6.2), V(3.7, 0.02, 1.6), V(-3.7, 0.02, 1.6), 6, 3),
      lam("ep39tikarShalat", () => ({ map: fabricTex("ep39tikarShalatF", "#7a9a72"), side: THREE.DoubleSide })));
    box(b, M("ep39frame", "#4a4238"), -0.95, 2.6, 0.14, 0.95, 3.8, 0.26);
    box(b, M("ep39kalig", "#2e5244"), -0.82, 2.73, 0.24, 0.82, 3.67, 0.3);
    // rak kain putih terlipat kiri
    for (const sy of [0.55, 1.3, 2.05]) box(b, wood, -3.8, sy, 0.35, -2.5, sy + 0.12, 0.95);
    for (const px of [-3.8, -2.62]) box(b, wood, px, 0.4, 0.35, px + 0.12, 2.2, 0.95);
    for (let lvl = 0; lvl < 3; lvl++) for (let i = 0; i < 3; i++)
      box(b, M("ep39kainPutih", "#f4f1ea"), -3.62 + i * 0.4, 0.67 + lvl * 0.75, 0.45, -3.3 + i * 0.4, 1.02 + lvl * 0.75, 0.88);
    // meja panjang pemulasaran kanan belakang (kosong, keranda fx di cast)
    box(b, MT("ep39mejaPanjang", plankTex("ep39mejaPanjangT", "#a8845a")), 1.2, 0.78, 0.5, 3.8, 0.92, 1.35);
    for (const px of [1.35, 3.55]) box(b, wood, px, 0, 0.6, px + 0.16, 0.78, 1.25);
    const ember = new THREE.CylinderGeometry(0.34, 0.27, 0.52, 14);
    b.add(ember, M("ep39ember", "#2e7a8a"), new THREE.Matrix4().makeTranslation(2.9, 0.26, 2.5));
    b.build(this.sets.shalat);
  }
  private buildRuangPanti() {
    const b = new Batch();
    this.interior(b, "#e2d4b2", "#9a7a4e", ["#cfe8f2", "#8ab0c2"]);
    // ruang tidur panti: kasur berjejer dua sisi + bantal + selimut lipat,
    // tikar tengah, lemari pakaian belakang (sudut ruangan, beda z)
    const wood = M("ep39wood", "#6e4f36");
    b.add(quad(V(-1.6, 0.02, 6.2), V(1.6, 0.02, 6.2), V(1.6, 0.02, 1.8), V(-1.6, 0.02, 1.8), 3, 3),
      lam("ep39tikarPanti", () => ({ map: fabricTex("ep39tikarPantiF", "#c9b078"), side: THREE.DoubleSide })));
    const kasurCols = ["#5a8fc2", "#c25a7a", "#3fae6a", "#e8c45a"];
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
      const kx = sd * 2.85, kz = 2.0 + i * 1.55;
      box(b, wood, kx - 0.85, 0.08, kz - 0.62, kx + 0.85, 0.3, kz + 0.62);
      box(b, lam("ep39kasurPanti" + kasurCols[(i + (sd > 0 ? 2 : 0)) % 4], () => ({ map: fabricTex("ep39kasurPantiF" + kasurCols[(i + (sd > 0 ? 2 : 0)) % 4], kasurCols[(i + (sd > 0 ? 2 : 0)) % 4]) })),
        kx - 0.8, 0.3, kz - 0.58, kx + 0.8, 0.52, kz + 0.58);
      box(b, M("ep39bantal", "#f4f1ea"), kx - 0.78, 0.52, kz - 0.5, kx - 0.25, 0.72, kz + 0.05);
      box(b, lam("ep39selimutPanti", () => ({ map: fabricTex("ep39selimutPantiF", "#8a6a9a") })), kx + 0.15, 0.52, kz - 0.55, kx + 0.78, 0.66, kz + 0.55);
    }
    box(b, wood, -1.5, 0, 0.35, 1.5, 2.6, 0.95);
    for (const px of [-0.5, 0.5]) box(b, M("ep39lemariGaris", "#54382a"), px - 0.04, 0.15, 0.93, px + 0.04, 2.45, 0.99);
    box(b, M("ep39frame", "#4a4238"), -0.8, 2.95, 0.14, 0.8, 3.95, 0.26);
    box(b, M("ep39kalig", "#2e5244"), -0.68, 3.07, 0.24, 0.68, 3.83, 0.3);
    b.build(this.sets.ruangPanti);
  }
  private buildRuang() {
    const b = new Batch();
    this.interior(b, "#e0cda4", "#9a7a4e", ["#ffe9b8", "#8ab0c2"]);
    // ruang tamu 16 m2: sofa + rak buku perpustakaan + tikar (bukan kelas)
    const woodR = M("ep38wood", "#6e4f36");
    const colsR = ["#c2453a", "#2e7a5a", "#3a6a9a", "#e8c45a", "#7a4a8a"];
    b.add(quad(V(-3.7, 0.02, 6.0), V(3.7, 0.02, 6.0), V(3.7, 0.02, 2.1), V(-3.7, 0.02, 2.1), 6, 2.6),
      lam("ep38tikar", () => ({ map: fabricTex("ep38tikarF", "#c9b078"), side: THREE.DoubleSide })));
    // sofa lipat kiri belakang
    box(b, lam("ep38sofa", () => ({ map: fabricTex("ep38sofaF", "#7a5a8a") })), -3.6, 0.35, 0.7, -1.7, 0.85, 1.55);
    box(b, lam("ep38sofa", () => ({ map: fabricTex("ep38sofaF", "#7a5a8a") })), -3.6, 0.85, 0.55, -1.7, 1.75, 0.85);
    for (const px of [-3.55, -1.85]) box(b, woodR, px, 0, 0.8, px + 0.18, 1.15, 1.5);
    // rak buku besar kanan utuh (perpustakaan)
    for (const sy of [0.55, 1.35, 2.15, 2.95]) box(b, woodR, 1.55, sy, 0.35, 3.75, sy + 0.13, 0.95);
    for (const px of [1.55, 3.62]) box(b, woodR, px, 0.4, 0.35, px + 0.13, 3.1, 0.95);
    for (let lvl = 0; lvl < 3; lvl++) for (let i = 0; i < 11; i++)
      box(b, M("ep38buku" + colsR[(i + lvl) % 5], colsR[(i + lvl) % 5]), 1.72 + i * 0.17, 0.68 + lvl * 0.8, 0.45, 1.85 + i * 0.17, 1.28 + lvl * 0.8, 0.85);
    // kaligrafi simbol dinding tengah (tanpa tulisan terbaca) + jam dinding
    box(b, M("ep38frame", "#4a4238"), -0.85, 2.5, 0.14, 0.85, 3.6, 0.26);
    box(b, M("ep38kalig", "#2e5244"), -0.72, 2.63, 0.24, 0.72, 3.47, 0.3);
    const jam = new THREE.CylinderGeometry(0.34, 0.34, 0.08, 20);
    b.add(jam, M("ep38jam", "#f4f1ea"), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 4.05, 0.3));
    this.limb(b, woodR, 0, 4.05, 0.36, 0.16, 4.22, 0.36, 0.025);
    this.limb(b, woodR, 0, 4.05, 0.36, -0.2, 3.95, 0.36, 0.025);
    // kasur lipat + bantal di sudut (ruang tamu = tempat tidur malam)
    box(b, lam("ep38kasur", () => ({ map: fabricTex("ep38kasurF", "#5a8fc2") })), -3.85, 0.04, 3.6, -3.05, 0.34, 5.3);
    box(b, lam("ep38kasur2", () => ({ map: fabricTex("ep38kasur2F", "#c25a7a") })), -3.8, 0.34, 3.75, -3.1, 0.6, 5.15);
    box(b, M("ep38bantal", "#f4f1ea"), -3.75, 0.6, 4.6, -3.2, 0.82, 5.1);
    b.build(this.sets.ruang);
  }
  private buildRumah() {
    const b = new Batch();
    this.groundKampung(b, true);
    this.rumahTembok(b, -0.5, -3.2, 1.02, "#e6d7b8", "#8a4a3a");
    this.rumahTembok(b, 7.9, -6.0, 0.82, "#cfe0d2", "#5d6a72");
    this.rumahTembok(b, -8.4, -6.8, 0.8, "#e8cdb0", "#6b543a");
    this.tree(b, -6.9, 1.2, 1.3); this.tree(b, 7.2, 1.8, 1.22);
    for (const [fx, fz] of [[-4.7, 5.8], [4.9, 5.9]] as const) this.bush(b, fx, 0, fz, 1.0);
    this.fenceRun(b, -5.0, 7.2, -3.0, 5.6, 0, 0.85);
    this.fenceRun(b, 5.2, 7.3, 3.2, 5.7, 0, 0.85);
    b.build(this.sets.rumah); this.clouds(this.sets.rumah);
  }
  private buildMasjid() {
    const b = new Batch();
    this.groundKampung(b, true);
    // masjid kiri + rumah sewa kanan berdampingan, keduanya utuh
    const x = -2.7, z = -4.4;
    box(b, MT("ep38masjidW", plasterTex("ep38masjidP", "#e8e2cc")), x - 2.3, 0, z - 1.7, x + 2.3, 2.8, z + 1.7);
    box(b, M("ep38trimM", "#2e7a5a"), x - 2.42, 2.66, z - 1.82, x + 2.42, 2.92, z + 1.82);
    box(b, M("ep38door", "#4e3428"), x - 0.52, 0, z + 1.68, x + 0.52, 2.1, z + 1.82);
    const arch = new THREE.CylinderGeometry(0.52, 0.52, 0.14, 18, 1, false, 0, Math.PI);
    b.add(arch, M("ep38door", "#4e3428"), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, 2.1, z + 1.75));
    for (const wx of [-1.55, 1.55]) {
      box(b, M("ep38trimM", "#2e7a5a"), x + wx - 0.46, 1.0, z + 1.68, x + wx + 0.46, 2.25, z + 1.82);
      box(b, MT("ep38glass", glassTex("ep38glassT", "#ffe9b8", "#8ab0c2")), x + wx - 0.36, 1.1, z + 1.76, x + wx + 0.36, 2.15, z + 1.86);
    }
    this.atapLimas(b, x, 2.92, z, 5.8, 4.4, 1.25, "#2e6a52");
    this.atapLimas(b, x, 3.95, z, 4.0, 3.1, 1.0, "#35785c");
    const dome = new THREE.SphereGeometry(0.55, 16, 12);
    b.add(dome, M("ep38gold", "#e8c45a"), new THREE.Matrix4().compose(V(x, 5.05, z), new THREE.Quaternion(), V(1, 0.82, 1)));
    const cres = new THREE.TorusGeometry(0.27, 0.06, 8, 20, Math.PI * 1.45);
    b.add(cres, M("ep38gold", "#e8c45a"), new THREE.Matrix4().makeRotationZ(Math.PI * 0.78).setPosition(x, 5.85, z));
    this.rumahTembok(b, 2.75, -3.6, 0.88, "#dcc9a4", "#7a4a3a");
    this.tree(b, -8.2, 0.8, 1.3); this.tree(b, 8.4, 0.4, 1.25);
    for (const [fx, fz] of [[-5.0, 5.8], [5.2, 5.9]] as const) this.bush(b, fx, 0, fz, 1.0);
    b.build(this.sets.masjid); this.clouds(this.sets.masjid);
  }
  private buildKali() {
    const b = new Batch();
    this.groundKampung(b);
    // pinggir kali: air mengalir diagonal, lereng pasir, batu, pohon, jembatan kecil
    const air = lam("ep39airKali", () => ({ color: "#7ab8c8", transparent: true, opacity: 0.88 }));
    b.add(quad(V(-11, 0.05, 5.5), V(3.5, 0.05, 7.5), V(11, 0.05, -6), V(-3.5, 0.05, -8), 8, 3), air);
    for (let i = 0; i < 7; i++) {
      const t0 = i / 7;
      b.add(quad(V(-8 + t0 * 13, 0.08, 4.6 - t0 * 9.5), V(-5.6 + t0 * 13, 0.08, 5.1 - t0 * 9.5),
        V(-5.2 + t0 * 13, 0.08, 4.5 - t0 * 9.5), V(-7.6 + t0 * 13, 0.08, 4.0 - t0 * 9.5), 1, 1),
        lam("ep39riak", () => ({ color: "#cfeef4", transparent: true, opacity: 0.75 })));
    }
    // lereng bank dua sisi (bidang miring + bibir pasir + batu)
    b.add(quad(V(-11, 0.75, 2.2), V(2.2, 0.75, 4.6), V(3.5, 0.06, 7.5), V(-11, 0.06, 5.5), 6, 1), MT("ep39lereng", sandTex()));
    b.add(quad(V(-3.5, 0.06, -8), V(11, 0.06, -6), V(9.8, 0.8, -9.2), V(-4.5, 0.8, -11), 6, 1), MT("ep39lereng", sandTex()));
    const batuM = M("ep39batu", "#8a8f94");
    for (const [bx, bz, bs] of [[-4.6, 4.4, 0.55], [2.6, 4.6, 0.5], [5.2, -1.8, 0.6], [-2.2, -4.6, 0.65], [7.4, 1.2, 0.5]] as const) {
      const batu = new THREE.SphereGeometry(bs, 11, 8);
      b.add(batu, batuM, new THREE.Matrix4().compose(V(bx, bs * 0.32, bz), new THREE.Quaternion(), V(1.15, 0.62, 0.95)));
      this.shadowBlob(b, bx + 0.3, 0.06, bz + 0.3, bs * 1.25, bs);
    }
    // jembatan beton kecil menyeberang di belakang + pagar besi
    box(b, M("ep39beton", "#b0aa9c"), -1.4, 0.85, -5.6, 1.6, 1.12, -4.2);
    for (const pz of [-5.45, -4.35]) {
      box(b, M("ep39pagarBesi", "#4a5566"), -1.4, 1.62, pz, 1.6, 1.74, pz + 0.09);
      for (let i = 0; i < 7; i++) box(b, M("ep39pagarBesi", "#4a5566"), -1.3 + i * 0.46, 1.12, pz, -1.22 + i * 0.46, 1.66, pz + 0.09);
    }
    for (const px of [-1.0, 1.2]) box(b, M("ep39beton", "#9a948a"), px - 0.22, -0.2, -5.15, px + 0.22, 0.9, -4.65);
    // tempat sampah beton pinggir jalan foreground kanan
    box(b, M("ep39bakSampah", "#7a8a72"), 3.1, 0, 3.4, 4.3, 1.05, 4.35);
    box(b, M("ep39bakSampahDalam", "#4a5244"), 3.28, 0.92, 3.56, 4.12, 1.12, 4.19);
    this.tree(b, -7.6, -3.4, 1.4); this.tree(b, 8.2, -5.2, 1.35); this.tree(b, -8.8, 3.8, 1.25);
    for (const [fx, fz] of [[-4.4, 6.1], [5.4, 6.2]] as const) this.bush(b, fx, 0, fz, 0.95);
    b.build(this.sets.kali); this.clouds(this.sets.kali);
  }
  private buildPanti() {
    const b = new Batch();
    this.groundKampung(b, true);
    this.gedungBesar(b, -0.6, -4.9, 3, "#f2e6c4", "#2e7a5a");
    // pot tanaman halaman + pagar + pohon
    for (const [px, pz] of [[-3.6, 1.8], [2.8, 1.9], [-2.2, 3.4], [3.9, 3.6]] as const) {
      const pot = new THREE.CylinderGeometry(0.34, 0.25, 0.55, 12);
      b.add(pot, M("ep38pot", "#a85a44"), new THREE.Matrix4().makeTranslation(px, 0.27, pz));
      this.bush(b, px, 0.46, pz, 0.68);
    }
    this.fenceRun(b, -5.4, 6.8, -3.2, 5.3, 0, 0.9);
    this.fenceRun(b, 5.6, 6.9, 3.4, 5.4, 0, 0.9);
    this.rumahTembok(b, -8.8, -5.6, 0.8, "#e8cdb0", "#6b543a");
    this.rumahTembok(b, 8.6, -5.2, 0.78, "#d8d0e4", "#5d6a72");
    this.tree(b, -7.2, 1.6, 1.3); this.tree(b, 7.6, 2.2, 1.25);
    b.build(this.sets.panti); this.clouds(this.sets.panti);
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
